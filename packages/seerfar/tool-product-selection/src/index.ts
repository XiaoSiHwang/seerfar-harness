/** Registers the Seerfar sourcing shortlist tool for Wildberries and Ozon. */
import type { Context } from '@deepseek-ai/cordis'
import { MAX_TIMER_DELAY_MS } from '@deepseek-ai/dsh-timeout'
import { defineTool } from '@deepseek-ai/dsh-tools'
import z from '@deepseek-ai/schemastery'
import { parameters, resolveSelection } from './request.ts'
import { selectProducts, type SelectionPolicy } from './selection.ts'

/** Deployment inputs for the selection tool. */
export interface Config {
  /** Credits to reserve for one Seerfar ranking request. */
  rankingCredits?: number
  /** Credits to reserve for one Seerfar listing-detail request. */
  detailCredits?: number
  /** Credits to reserve for one Seerfar monthly-sales request. */
  trendCredits?: number
  /** Rows to examine in the first vendor ranking page. */
  pageSize?: number
  /** Wall-clock limit for a selection run, in milliseconds. */
  timeoutMs?: number
}

const creditCost = z.number().step(1).min(0).max(Number.MAX_SAFE_INTEGER)

/** Validates the deployment's per-request credit prices and work limits. */
export const Config: z<Config, SelectionPolicy> = z.object({
  rankingCredits: creditCost.default(10),
  detailCredits: creditCost.default(3),
  trendCredits: creditCost.default(1),
  pageSize: z.number().step(1).min(1).max(100).default(30),
  timeoutMs: z.number().step(1).min(1).max(MAX_TIMER_DELAY_MS).default(45_000),
})

/** Cordis plugin name used by loader diagnostics. */
export const name = 'tool-product-selection'

/** Tool registry and Seerfar marketplace provider required by the plugin. */
export const inject = ['tools', 'seerfar']

const outputSchema = {
  type: 'object', additionalProperties: false,
  properties: {
    source: { type: 'string', required: true },
    currency: { type: 'string', required: true },
    platform: { type: 'string', required: true },
    rankingWindow: { type: 'json', required: true },
    rankingScope: { type: 'json', required: true },
    costs: { type: 'json', required: true },
    budget: { type: 'json', required: true },
    stopReason: { oneOf: [{ type: 'string' }, { type: 'null' }], required: true },
    candidates: { type: 'array', items: { type: 'object', additionalProperties: true }, required: true },
    attempts: { type: 'array', items: { type: 'object', additionalProperties: true }, required: true },
  },
} as const

/**
 * Registers a bounded research tool in the calling scope.
 * @param ctx - context providing the tool registry and Seerfar service.
 * @param config - validated deployment policy.
 */
export function apply(ctx: Context, config: SelectionPolicy): void {
  ctx.tools.register(defineTool({
    name: 'seerfar_select_products',
    description: 'Shortlist sourcing candidates on Ozon or Wildberries. Returns estimated demand, verification gaps, and a maximum RUB purchase price when seller costs are supplied.',
    parameters,
    output: {
      schema: outputSchema,
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    execute: (args, exec) => selectProducts(ctx.seerfar, resolveSelection(args, config.rankingCredits), config, exec.signal),
  }))
}
