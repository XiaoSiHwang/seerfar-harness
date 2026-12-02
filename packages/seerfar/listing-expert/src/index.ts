/** Wildberries listing task admissions and versioned draft writes. */
import { Service, type Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { Session } from '@deepseek-ai/dsh-session'
import type { ProjectionHandle } from '@deepseek-ai/dsh-session-projection'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { expertProjection, type ExpertProjectionState } from './expert-projection.ts'
import { applyListingEdits, mergeListingObservations, type ObservedField } from './listing-draft.ts'
import type { ExpertReference, ExpertSelection, ListingDraft, ListingEdit, ListingSaveResult, ListingView } from './types.ts'

const copyKeys = new Set(['titleRu', 'titleZh', 'descriptionRu'])

export type * from './types.ts'

export { observedFieldSchema } from './listing-draft.ts'
export type { ObservedField } from './listing-draft.ts'

/** Outcome of one model-driven draft update. */
export type ListingMergeResult =
  | { readonly status: 'saved'; readonly draft: ListingDraft }
  | { readonly status: 'conflict' | 'unavailable' | 'invalid' }

/** A submitted image as the model sees it. */
export type ListingImageView = {
  readonly id: string
  readonly name: string | null
}

/** The draft as the model-facing tool reports it. */
export type ListingReadResult = {
  readonly draft: ListingDraft
  readonly images: readonly ListingImageView[]
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Draft state behind the expert entry actions and the listing tool. */
    seerfarListingExpert: ListingExpert
  }
}

/** The Seerfar-only Host service that owns the listing draft. */
export default class ListingExpert extends TypertRemoteService {
  static inject = ['sessions', 'sessionProjections']
  private projection!: ProjectionHandle<ExpertProjectionState>

  /** @param ctx - Host capability context. */
  constructor(ctx: Context) {
    super(ctx, 'seerfarListingExpert', { namespace: 'seerfarExpert' })
  }

  protected async [Service.init](): Promise<void> {
    this.projection = await this.ctx.sessionProjections.register(expertProjection)
  }

  /**
   * Read the task this Agent owns.
   * @param session - Session whose committed log is folded.
   * @returns the saved draft and its submitted images, or `null` outside an expert task.
   */
  viewOf(session: Session): ListingView | null {
    return this.projection.stateOf(session).view
  }

  /**
   * Read the draft as the listing tool reports it.
   * @param agent - Agent whose Session is read.
   * @returns the saved draft and image identities.
   * @throws {@link Error} when the Agent owns no listing task.
   */
  read(agent: Agent): ListingReadResult {
    const view = this.requireView(agent)
    return {
      draft: { ...view.draft, fields: [...view.draft.fields] },
      images: view.images.map(image => ({ id: image.attachmentId, name: image.name ?? null })),
    }
  }

  /**
   * Merge supplier evidence, or stage generated copy for review.
   * @param agent - Agent whose Session receives the revision.
   * @param revision - revision the model read before editing.
   * @param mode - `import` fills seller facts; `suggest` stages copy only.
   * @param fields - attributed observations matched by seller SKU and field key.
   * @returns the new saved draft, or a refusal that leaves the prior revision in place.
   */
  merge(agent: Agent, revision: number, mode: 'import' | 'suggest', fields: readonly ObservedField[]): ListingMergeResult {
    const view = this.requireView(agent)
    const { draft } = view
    if (draft.revision !== revision) return { status: 'conflict' }
    if (mode === 'suggest' && fields.some(field => !copyKeys.has(field.key))) return { status: 'invalid' }
    if (mode === 'import' && fields.some(field => copyKeys.has(field.key) && field.source === 'model')) return { status: 'invalid' }
    if (fields.some(field => !imageValueIsValid(view, field.key, field.value))) return { status: 'invalid' }
    const updated = this.commit(agent.session, {
      ...draft, revision: draft.revision + 1, fields: mergeListingObservations(draft, fields, mode === 'suggest'),
    })
    return { status: 'saved', draft: updated }
  }

  /**
   * Open a listing task without a competitor or model request.
   * @param agent - newly created target Agent.
   * @param signal - caller cancellation before task admission.
   * @returns whether the task was initialized.
   */
  @Remote('start')
  async start(agent: Agent, signal: AbortSignal): Promise<boolean> {
    signal.throwIfAborted()
    return this.initialize(agent, null)
  }

  /**
   * Start a task with the exact chosen candidate from an authorized source Session.
   * @param agent - newly created target Agent.
   * @param session - authorized source Session.
   * @param selected - completed tool call and seller selection.
   * @param signal - caller cancellation before task admission.
   * @returns whether the source matched a Wildberries candidate and the target was initialized.
   */
  @Remote('startFromSelection')
  async startFromSelection(agent: Agent, session: Session, selected: ExpertSelection, signal: AbortSignal): Promise<boolean> {
    signal.throwIfAborted()
    if (agent.session === session) return false
    const result = this.projection.stateOf(session).shortlists[selected.callId]
    if (result?.platform !== 'wb') return false
    const candidate = result.candidates.find(item => item.sku === selected.sku)
    if (candidate === undefined) return false
    return this.initialize(agent, {
      ...candidate, callId: selected.callId, sessionId: session.id, source: result.source, window: result.window,
    })
  }

  /**
   * Save one operator edit at the stated revision.
   * @param agent - authorized Agent owning the expert draft.
   * @param revision - exact version edited in the UI.
   * @param edit - targeted field change.
   * @returns the write result after the Session flush. A refusal leaves the prior revision in place.
   * @throws when the accepted revision cannot be confirmed durable.
   */
  @Remote('save')
  async save(agent: Agent, revision: number, edit: ListingEdit): Promise<ListingSaveResult> {
    const view = this.viewOf(agent.session)
    if (view === null) return { status: 'unavailable' }
    const { draft } = view
    if (draft.revision !== revision) return { status: 'conflict', revision: draft.revision }
    if (edit.action === 'set' && !imageValueIsValid(view, edit.key, edit.value)) return { status: 'invalid' }
    const fields = applyListingEdits(draft, [edit])
    if (fields === undefined) return { status: 'invalid' }
    const updated = this.commit(agent.session, { ...draft, revision: draft.revision + 1, fields })
    await this.ctx.sessions.flush(agent.session)
    return { status: 'saved', revision: updated.revision }
  }

  private requireView(agent: Agent): ListingView {
    const view = this.viewOf(agent.session)
    if (view === null) throw new Error('Open this task from the Seerfar expert directory or a WB selection result.')
    return view
  }

  private async initialize(agent: Agent, reference: ExpertReference | null): Promise<boolean> {
    const state = this.projection.stateOf(agent.session)
    if (state.view !== null || state.turnsStarted > 0) return false
    const draft: ListingDraft = { expert: 'wb-listing', revision: 1, reference, fields: [] }
    agent.session.append([
      ['session/engaged', { reason: 'operator-work' }],
      ['seerfar/listing-draft', { draft }],
    ])
    await this.ctx.sessions.flush(agent.session)
    return true
  }

  private commit(session: Session, draft: ListingDraft): ListingDraft {
    return session.append('seerfar/listing-draft', { draft }).data.draft
  }
}

function imageValueIsValid(view: ListingView, key: string, value: string): boolean {
  return (key !== 'images' && !key.startsWith('image-')) || value.trim() === ''
    || view.images.some(image => image.attachmentId === value.trim())
}
