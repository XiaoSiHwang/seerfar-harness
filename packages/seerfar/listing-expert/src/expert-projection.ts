/** Fold the current listing draft and the recorded shortlist references used at launch. */
import type {} from '@deepseek-ai/dsh-tool-registry-ptc/types'
import type { AttachmentId, ImageAttachmentRef } from '@deepseek-ai/dsh-attachment/types'
import type { ContentBlock, ToolCallId } from '@deepseek-ai/dsh-llm/types'
import type { SessionEvent, SessionId } from '@deepseek-ai/dsh-session/types'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import { z } from 'zod'
import { listingFieldSchema } from './listing-draft.ts'
import type { ListingDraft, ListingView, RecordedShortlist } from './types.ts'

const selectionTool = 'seerfar_select_products'
const candidateSchema = z.object({ sku: z.string().regex(/^[1-9]\d{0,19}$/), title: z.string().min(1) })
const shortlistSchema = z.object({
  platform: z.enum(['wb', 'ozon']), source: z.string().min(1), window: z.string().min(1), candidates: z.array(candidateSchema),
})
const outputSchema = shortlistSchema.omit({ window: true }).extend({
  rankingWindow: z.union([z.string().min(1), z.object({ start: z.string().min(1), end: z.string().min(1) })]),
})
const isIdentifier = (value: unknown): boolean => typeof value === 'string' && value.length > 0
const callIdSchema = z.custom<ToolCallId>(isIdentifier)
const referenceSchema = candidateSchema.extend({
  callId: callIdSchema, sessionId: z.custom<SessionId>(isIdentifier), source: z.string().min(1), window: z.string().min(1),
})
const draftSchema = z.object({
  expert: z.literal('wb-listing'), revision: z.number().int().positive(), reference: referenceSchema.nullable(),
  fields: z.array(listingFieldSchema),
})
const dimensions = { width: z.number().int().positive(), height: z.number().int().positive() }
const imageSchema = z.object({
  attachmentId: z.custom<AttachmentId>(isIdentifier),
  mediaType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  bytes: z.number().int().nonnegative(), name: z.string().optional(), ...dimensions,
  originalDimensions: z.object(dimensions).optional(),
}).transform(({ name, originalDimensions, ...required }): ImageAttachmentRef => ({
  ...required,
  // The durable reference omits absent optional fields rather than storing them as undefined.
  ...(name === undefined ? {} : { name }),
  ...(originalDimensions === undefined ? {} : { originalDimensions }),
}))
const viewSchema = z.object({ draft: draftSchema, images: z.array(imageSchema) }).nullable()
const stateSchema: z.ZodType<ExpertState> = z.object({
  view: viewSchema, pending: z.array(callIdSchema), shortlists: z.record(z.string(), shortlistSchema),
  turnsStarted: z.number().int().nonnegative(),
})

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /** Complete task revision committed by a seller or a scoped expert tool. */
    'seerfar/listing-draft': { readonly draft: ListingDraft }
  }
}

interface ExpertState {
  readonly view: ListingView | null
  /** Turns this Session opened, which close task admission. */
  readonly turnsStarted: number
  readonly pending: readonly ToolCallId[]
  readonly shortlists: Readonly<Record<string, RecordedShortlist>>
}

function readResult(content: readonly ContentBlock[]): RecordedShortlist | undefined {
  const [first] = content
  if (first?.type !== 'text') return undefined
  let value: unknown
  try { value = JSON.parse(first.text) }
  catch (_invalidResult) { return undefined }
  const decoded = outputSchema.safeParse(value)
  if (!decoded.success) return undefined
  const { platform, source, rankingWindow, candidates } = decoded.data
  const window = typeof rankingWindow === 'string' ? rankingWindow : `${rankingWindow.start} – ${rankingWindow.end}`
  return { platform, source, window, candidates }
}

function applyExpertEvent(state: ExpertState, event: SessionEvent): ExpertState {
  switch (event.type) {
    case 'seerfar/listing-draft':
      return { ...state, view: { draft: draftSchema.parse(event.data.draft), images: state.view?.images ?? [] } }
    case 'user/message': {
      if (state.view === null || event.data.source.kind !== 'user') return state
      const known = new Set(state.view.images.map(image => image.attachmentId))
      const added: ImageAttachmentRef[] = []
      for (const part of event.data.content) {
        if (part.type !== 'image' || known.has(part.attachment.attachmentId)) continue
        known.add(part.attachment.attachmentId)
        added.push(part.attachment)
      }
      return added.length === 0 ? state : { ...state, view: { ...state.view, images: [...state.view.images, ...added] } }
    }
    case 'tool/call':
      return event.data.name === selectionTool ? { ...state, pending: [...state.pending, event.data.callId] } : state
    case 'tool/result': {
      const { toolCallId, isError, content } = event.data.message
      if (!state.pending.includes(toolCallId)) return state
      const pending = state.pending.filter(id => id !== toolCallId)
      const result = isError ? undefined : readResult(content)
      const shortlists = result === undefined ? state.shortlists : { ...state.shortlists, [toolCallId]: result }
      return { ...state, pending, shortlists }
    }
    case 'tool/ptc-dispatch': {
      const { name, subCallId, isError, content } = event.data
      if (name !== selectionTool || isError) return state
      const result = readResult(content)
      return result === undefined ? state : { ...state, shortlists: { ...state.shortlists, [subCallId]: result } }
    }
    case 'turn/start':
      return { ...state, turnsStarted: state.turnsStarted + 1 }
    default:
      // Other Session event owners leave the draft and selection references intact.
      return state
  }
}

/** Session-level listing state with a private, compact lookup for historical selection results. */
export const expertProjection = {
  key: 'seerfarListing', stateVersion: 1, stateSchema,
  init: (): ExpertState => ({ view: null, pending: [], shortlists: {}, turnsStarted: 0 }),
  apply: applyExpertEvent,
  wire: { viewSchema, view: state => state.view, summary: false },
} satisfies ProjectionDefinition<'seerfarListing', ExpertState>

/** Private checkpoint state of the listing projection. */
export type ExpertProjectionState = ExpertState
