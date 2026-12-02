/** Registers the Wildberries listing-draft tool for Seerfar expert Sessions. */
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { defineTool, ToolArgsError, ToolContextUnavailableError } from '@deepseek-ai/dsh-tools'
import { AgentToolRegistry } from '@deepseek-ai/dsh-tools/pipeline'
import { z } from 'zod'
import { observedFieldSchema } from '@deepseek-ai/dsh-seerfar-listing-expert'
import type { ListingDraft, ListingImageView } from '@deepseek-ai/dsh-seerfar-listing-expert'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'

/** The model-facing tool name the listing expert discloses. */
export const LISTING_TOOL_NAME = 'seerfar_listing_draft'

const modelFieldsSchema = z.array(observedFieldSchema).min(1)

/** Cordis plugin name used by loader diagnostics. */
export const name = 'tool-listing-expert'

/** Tool registry, Agent registry, and the draft owner required by the plugin. */
export const inject = ['agents', 'tools', 'seerfarListingExpert']


/** The declared tool result: an outcome, the saved draft, and submitted images. */
type ListingToolResult = { status: 'ok' | 'saved' | 'conflict'; draft: JsonValue; images: JsonValue }

/**
 * Copy one draft into the JSON payload the tool returns.
 * @param status - outcome the draft belongs to.
 * @param draft - saved draft to report.
 * @param images - submitted images to report.
 * @returns a losslessly serializable payload.
 */
function payload(status: ListingToolResult['status'], draft: ListingDraft, images: readonly ListingImageView[]): ListingToolResult {
  const value = (item: { value: string; unit: string; source: string } | null): JsonValue => item === null
    ? null
    : { value: item.value, unit: item.unit, source: item.source }
  return {
    status,
    draft: {
      expert: draft.expert,
      revision: draft.revision,
      reference: draft.reference === null ? null : {
        callId: draft.reference.callId,
        sessionId: draft.reference.sessionId,
        sku: draft.reference.sku,
        title: draft.reference.title,
        source: draft.reference.source,
        window: draft.reference.window,
      },
      fields: draft.fields.map(field => ({
        sku: field.sku,
        key: field.key,
        label: field.label,
        confirmed: field.confirmed,
        saved: value(field.saved),
        proposed: value(field.proposed),
      })),
    },
    images: images.map(image => ({ id: image.id, name: image.name })),
  }
}

const outputSchema = {
  type: 'object', additionalProperties: false,
  properties: {
    status: { type: 'string', required: true, enum: ['ok', 'saved', 'conflict'] },
    draft: { type: 'json', required: true },
    images: { type: 'json', required: true },
  },
} as const

/**
 * Register the draft tool and disclose it only in Sessions that own a listing task.
 * @param ctx - context providing the tool registry, Agent registry, and draft owner.
 */
export function apply(ctx: Context): void {
  const expertTools = new AgentToolRegistry()
  const offer = (agent: Agent): void => {
    if (ctx.seerfarListingExpert.viewOf(agent.session) !== null) expertTools.set(agent, [LISTING_TOOL_NAME])
  }
  ctx.effect(() => ctx.tools.include(expertTools), 'tool-listing-expert: scoped tools')
  ctx.effect(() => expertTools.register(defineTool({
    name: LISTING_TOOL_NAME,
    description: 'Read or update the active Wildberries listing draft. Read the latest revision before editing. '
      + 'Import seller facts keyed by the exact seller SKU, using null for shared product fields, and keep competing sources visible for review. '
      + 'Stage rewritten Russian copy as a suggestion instead of saving it. The recorded competitor is reference only. '
      + 'This tool does not validate or export a Wildberries workbook.',
    parameters: {
      mode: {
        type: 'string', enum: ['read', 'import', 'suggest'], required: true,
        description: 'read the current draft, import seller evidence, or suggest replacement copy.',
      },
      revision: { type: 'integer', description: 'Expected draft revision for an import or suggestion.' },
      fields: {
        type: 'json',
        description: 'Array of {sku, key, label, value, unit, source}. Use exact unique seller SKUs and name the source location (file, sheet, row). For copy use titleRu, titleZh, or descriptionRu. For a submitted image use its attachment id as the value.',
      },
    },
    output: { schema: outputSchema, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
    execute: (args, { agent, signal }) => {
      signal.throwIfAborted()
      if (agent === undefined) throw new ToolContextUnavailableError('The listing expert needs an active Session.')
      if (ctx.seerfarListingExpert.viewOf(agent.session) === null) {
        throw new ToolContextUnavailableError('Open this task from the Seerfar expert directory or a Wildberries selection result.')
      }
      if (args.mode === 'read') {
        const { draft, images } = ctx.seerfarListingExpert.read(agent)
        return Promise.resolve(payload('ok', draft, images))
      }
      const fields = modelFieldsSchema.safeParse(args.fields)
      if (!fields.success) {
        throw new ToolArgsError(['Supply sku, key, label, value, unit, and source for every field.'])
      }
      if (args.revision === undefined) throw new ToolArgsError(['Supply the revision you read before this edit.'])
      const result = ctx.seerfarListingExpert.merge(agent, args.revision, args.mode, fields.data)
      if (result.status === 'saved') return Promise.resolve(payload('saved', result.draft, []))
      if (result.status === 'conflict') {
        return Promise.resolve(payload('conflict', ctx.seerfarListingExpert.read(agent).draft, []))
      }
      throw new ToolArgsError(['This edit cannot be applied. Re-read the draft, then import seller facts or suggest copy.'])
    },
  })), 'tool-listing-expert: draft tool')
  ctx.on('agent/created', ({ agent }) => { offer(agent) }, { global: true })
  ctx.on('session/event', (session) => {
    const agent = ctx.agents.get(session.id)
    if (agent !== undefined && expertTools.get(LISTING_TOOL_NAME, agent) === undefined) offer(agent)
  }, { global: true })
  for (const agent of ctx.agents.list()) offer(agent)
}
