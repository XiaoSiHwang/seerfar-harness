/** Exercises the selection tool through the model tool registry. */
import { Context } from '@deepseek-ai/cordis'
import { SeerfarError, SeerfarGateway, type SeerfarQuery, type SeerfarResult } from '@deepseek-ai/dsh-seerfar'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as NativeRoot from '@deepseek-ai/dsh-tool-registry-native'
import { executeModelToolFixture } from '@deepseek-ai/dsh-tool-testkit'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { afterEach, expect, it, vi } from 'vitest'
import * as Selection from '../src/index.ts'

const tool = 'seerfar_select_products'
const args = { platform: 'wb', keyword: 'чашка', maxCredits: 14 }
const costs = { targetMarginBps: 2000, variableCostBps: 1500, fixedCostRub: 150 }
const row = { sku: '101', title: 'Чашка', price: 1000.03, sales: 30, reviewCount: 4, fulfillment: ['FBS'] }
const nextRow = { ...row, sku: '102', title: 'Чашка 2' }
const contexts: Context[] = []

afterEach(async () => {
  vi.restoreAllMocks()
  for (const ctx of contexts.splice(0)) await ctx.fiber.dispose()
})

class FixtureGateway extends SeerfarGateway {
  readonly queries: SeerfarQuery[] = []

  reply = (query: SeerfarQuery, _signal?: AbortSignal): Promise<SeerfarResult> => {
    switch (query.operation) {
      case 'hot-products':
        return Promise.resolve({
          kind: 'page', total: 6, pageNumber: 1, pageSize: 30, pageCount: 1, returned: 6,
          observationWindow: { start: '2026-05-01', end: '2026-05-31' },
          records: [row, row, { ...row, sku: '103', price: 200 }, { ...row, sku: '104', fulfillment: [] },
            { ...row, sku: '105', reviewCount: 30 }, nextRow],
        })
      case 'product': return Promise.resolve({ kind: 'product', product: { sku: query.sku, weight: 120 } })
      case 'sales-trend': return Promise.resolve({ kind: 'trend', points: [
        { date: '2026-06', sale: 99 }, { date: '2026-05', sale: 30 }, { date: '2026-04', sale: null },
        { date: '2026-03', sale: 21 }, { date: '2026-05', sale: 900 },
      ] })
      default: throw new Error(`unexpected fixture query ${query.operation}`)
    }
  }

  /** Records the attempted request. */
  call(query: SeerfarQuery, signal?: AbortSignal): Promise<SeerfarResult> {
    this.queries.push(query)
    return this.reply(query, signal)
  }

  /** Identifies the fixture provider. */
  describe() { return { apiKeyEnv: 'SEERFAR_API_KEY', baseUrl: 'https://seerfar.test' } }
}

async function mount(config?: Selection.Config) {
  const ctx = new Context()
  contexts.push(ctx)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(NativeRoot)
  const gateway = new FixtureGateway(ctx)
  const fiber = await ctx.plugin(Selection, config)
  const run = (params: Record<string, unknown>, signal = new AbortController().signal) =>
    executeModelToolFixture(ctx, { callId: 'call-1' as never, name: tool, arguments: params, signal })
  return { ctx, gateway, fiber, run }
}

function valueOf(result: Awaited<ReturnType<Awaited<ReturnType<typeof mount>>['run']>>) {
  if (result.isError) throw new Error(result.error.message)
  return result.value
}

it('checks hard filters, deduplicates listings, and stops at the credit budget', async () => {
  const { run, gateway } = await mount()
  const result = await run({ ...args, costs, observationMonth: '2026-05', minPriceRub: 300, maxReviews: 10, minSales: 1, fulfillment: 'FBS' })
  expect(valueOf(result)).toMatchObject({
    platform: 'wb', rankingWindow: { start: '2026-05-01', end: '2026-05-31' },
    stopReason: 'budget-exhausted', budget: { maxCredits: 14, reservedCredits: 14 }, costs,
    candidates: [
      { sku: '101', status: 'ready-for-quote', maxPurchasePriceRub: 500.01, detail: { weightGrams: 120 }, trend: [
        { month: '2026-05', unitsSold: 30 }, { month: '2026-04', unitsSold: null }, { month: '2026-03', unitsSold: 21 },
      ] },
      { sku: '102', status: 'needs-evidence', evidenceIssue: 'budget-exhausted', detail: null },
    ],
  })
  expect(gateway.queries).toMatchObject([
    { operation: 'hot-products', platform: 'wb', keywords: ['чашка'], searchDate: '2026-06-01', fulfillment: ['FBS'],
      filters: { price: { min: 300 }, monthlySales: { min: 1 }, reviewCount: { max: 10 } } },
    { operation: 'product', sku: '101', dateRange: 'past_30_days', includeFbs: true },
    { operation: 'sales-trend', sku: 101 },
  ])
  expect(result.content).toEqual([{ type: 'text', text: JSON.stringify(valueOf(result)) }])
})

it('preserves every shortlisted listing when the budget covers only the ranking', async () => {
  const { run, gateway } = await mount()
  const result = await run({ ...args, maxCredits: 10, limit: 2, fulfillment: 'FBS', maxReviews: 10, minPriceRub: 300 })
  expect(valueOf(result)).toMatchObject({ stopReason: 'budget-exhausted', candidates: [
    { sku: '101', evidenceIssue: 'budget-exhausted' }, { sku: '102', evidenceIssue: 'budget-exhausted' },
  ] })
  expect(gateway.queries.map(query => query.operation)).toEqual(['hot-products'])
})

it('uses the configured price and excludes candidates with no room for a positive quote', async () => {
  const { run, gateway } = await mount({ rankingCredits: 12 })
  const rejected = await run({ ...args, maxCredits: 11 })
  expect(rejected.isError && rejected.error.info).toMatchObject({ code: 'INVALID_ARGS' })
  expect(gateway.queries).toHaveLength(0)
  const result = await run({ ...args, maxCredits: 12, costs: { ...costs, fixedCostRub: 800 } })
  expect(valueOf(result)).toMatchObject({ candidates: [], budget: { reservedCredits: 12 } })
  expect(gateway.queries).toHaveLength(1)
})

it('reports a missing cost scenario and respects the request count', async () => {
  const { run, gateway } = await mount()
  const result = await run({ ...args, platform: 'ozon', maxCredits: 100, maxCalls: 3, minPriceRub: 300, maxReviews: 10, fulfillment: 'FBS' })
  expect(valueOf(result)).toMatchObject({
    costs: null, stopReason: 'budget-exhausted', budget: { maxCalls: 3, reservedCredits: 14 },
    candidates: [{ sku: '101', status: 'needs-costs', maxPurchasePriceRub: null }, { sku: '102', status: 'needs-evidence' }],
  })
  expect(gateway.queries[1]).not.toHaveProperty('includeFbs')
  expect(gateway.queries).toHaveLength(3)
})

it('preserves the initial provider error and contains a failure after ranking', async () => {
  const { run, gateway } = await mount()
  const fixture = gateway.reply
  const unavailable = new SeerfarError('out of credits', 'SEERFAR_INSUFFICIENT_CREDITS')
  gateway.reply = () => Promise.reject(unavailable)
  const rejected = await run(args)
  expect(rejected.isError && rejected.error.info).toMatchObject({ code: unavailable.code })
  gateway.reply = query => query.operation === 'sales-trend' ? Promise.reject(unavailable) : fixture(query)
  const result = await run({ ...args, costs, maxCredits: 100, limit: 1 })
  expect(valueOf(result)).toMatchObject({
    stopReason: unavailable.code,
    candidates: [{ sku: '101', detail: { weightGrams: 120 }, status: 'needs-evidence' }],
    attempts: [{ status: 'ok' }, { status: 'ok' }, { status: unavailable.code }],
    budget: { reservedCredits: 14 },
  })
  expect(gateway.queries).toHaveLength(4)
})

it('hands cancellation to Seerfar and starts no more requests', async () => {
  const { run, gateway } = await mount()
  const controller = new AbortController()
  gateway.reply = (_query, signal) => {
    controller.abort()
    signal?.throwIfAborted()
    throw new Error('provider did not receive cancellation')
  }
  const result = await run(args, controller.signal)
  expect(result.isError && result.error.info).toMatchObject({ code: 'ABORTED' })
  expect(gateway.queries).toHaveLength(1)
})

function ranking(records: Extract<SeerfarResult, { kind: 'page' }>['records']): SeerfarResult {
  return { kind: 'page', records, total: records.length, pageNumber: 1, pageSize: 30, pageCount: 1, returned: records.length }
}

it.each([
  [{ keyword: '' }, 'Supply categoryId or keyword'],
  [{ categoryId: 'a'.repeat(129) }, 'categoryId and keyword'],
  [{ keyword: 'a'.repeat(257) }, 'categoryId and keyword'],
  [{ observationMonth: '2026-13' }, 'observationMonth'],
  [{ fulfillment: 'FBO' }, 'fulfillment code'],
  [{ limit: 11 }, 'limit must be'],
  [{ maxPriceRub: 1, minPriceRub: 2 }, 'RUB amounts'],
  [{ minSales: -1 }, 'non-negative safe integers'],
  [{ costs: { ...costs, targetMarginBps: 9000 } }, 'total less than'],
])('rejects selection criteria %j without querying the provider', async (params, message) => {
  const { run, gateway } = await mount()
  const result = await run({ ...args, ...params })
  expect(result.isError && result.error.message).toContain(message)
  expect(gateway.queries).toEqual([])
})

it('handles missing fields and filters invalid, unprofitable and out-of-range listings', async () => {
  const { run, gateway } = await mount()
  gateway.reply = async query => query.operation === 'hot-products' ? ranking([
    { ...row, sku: null }, { ...row, title: null }, { ...row, sku: 1e20 },
    { ...row, sku: 103, price: 200 }, { ...row, sku: '104', price: null },
    { ...row, sku: '105', price: 1500 }, { ...row, sku: 101, fulfillment: null, productUrl: 'https://example.test/101' },
    { ...row, sku: '9007199254740992' },
  ]) : { kind: 'product', product: { sku: 'another SKU' } }
  const result = await run({ platform: 'wb', categoryId: '4', maxCredits: 40, maxPriceRub: 1100, costs })
  expect(valueOf(result)).toMatchObject({ rankingWindow: 'latest 30 days (vendor default)', candidates: [
    { sku: '101', evidenceIssue: 'product-detail-mismatch', productUrl: 'https://example.test/101' },
    { sku: '9007199254740992', evidenceIssue: 'sku-outside-trend-range' },
  ] })
  expect(gateway.queries[0]).toMatchObject({ categoryIds: ['4'], filters: { price: { max: 1100 } } })
  expect(gateway.queries).toHaveLength(2)
})

it('keeps missing demand or price and a short trend provisional', async () => {
  const { run, gateway } = await mount()
  gateway.reply = async (query) => {
    if (query.operation === 'hot-products') return ranking([
      { ...row, sales: 0 }, { ...nextRow, price: null }, { ...row, sku: '103' },
    ])
    if (query.operation === 'product') return {
      kind: 'product', product: { sku: Number(query.sku) }, observationWindow: { start: '2026-06-01', end: '2026-06-30' },
    }
    return { kind: 'trend', points: query.operation === 'sales-trend' && query.sku === 103
      ? [{ date: 'bad' }, { date: '2026-05', sale: 30 }]
      : [{ date: '2026-05', sale: 30 }, { date: '2026-04', sale: 20 }] }
  }
  const result = await run({ ...args, observationMonth: '2026-05', costs, maxCredits: 25 })
  expect(valueOf(result)).toMatchObject({ rankingWindow: '2026-05 (requested)', candidates: [
    { sku: '101', evidenceIssue: 'no-positive-sales-in-ranking', detail: { window: { start: '2026-06-01', end: '2026-06-30' } } },
    { sku: '102', evidenceIssue: 'ranking-price-unavailable', maxPurchasePriceRub: null },
    { sku: '103', evidenceIssue: 'insufficient-monthly-sales' },
  ] })
})

it('rejects a non-ranking result and preserves detail when the trend response has the wrong kind', async () => {
  const { run, gateway } = await mount()
  const fixture = gateway.reply
  gateway.reply = async () => ({ kind: 'product', product: {} })
  const result = await run(args)
  expect(result.isError && result.error.info).toMatchObject({ code: 'SEERFAR_MALFORMED_RESPONSE' })
  gateway.reply = query => query.operation === 'sales-trend' ? Promise.resolve({ kind: 'product', product: {} }) : fixture(query)
  expect(valueOf(await run({ ...args, limit: 1 }))).toMatchObject({
    stopReason: 'SEERFAR_MALFORMED_RESPONSE', candidates: [{ detail: { weightGrams: 120 } }],
  })
})

function waitForAbort(signal?: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => { reject(new Error('fixture request aborted')) }, { once: true })
  })
}

it('stops at the deadline before ranking and retains evidence after ranking', async () => {
  const { run, gateway } = await mount({ timeoutMs: 25 })
  const fixture = gateway.reply
  gateway.reply = (_query, signal) => waitForAbort(signal)
  const result = await run(args)
  expect(result.isError && result.error.info).toMatchObject({ code: 'SEERFAR_SELECTION_TIMEOUT' })
  gateway.reply = (query, signal) => query.operation === 'sales-trend' ? waitForAbort(signal) : fixture(query)
  expect(valueOf(await run({ ...args, limit: 1 }))).toMatchObject({
    stopReason: 'SEERFAR_SELECTION_TIMEOUT', attempts: [{ status: 'ok' }, { status: 'ok' }, { status: 'SEERFAR_SELECTION_TIMEOUT' }],
    candidates: [{ detail: { weightGrams: 120 } }],
  })
})

it('does not convert an unexpected provider error into a successful shortlist', async () => {
  const { run, gateway } = await mount()
  const fixture = gateway.reply
  gateway.reply = query => query.operation === 'product' ? Promise.reject(new Error('fixture defect')) : fixture(query)
  expect((await run(args)).isError).toBe(true)
})

it('paces the fourth request to an endpoint until its oldest request is outside the window', async () => {
  const { run, gateway } = await mount()
  const fixture = gateway.reply
  const now = vi.spyOn(performance, 'now').mockReturnValue(0)
  gateway.reply = async (query) => {
    if (query.operation === 'hot-products') return ranking(['101', '102', '103', '104'].map(sku => ({ ...row, sku })))
    if (query.operation === 'sales-trend' && query.sku === 103) now.mockReturnValue(2999)
    if (query.operation === 'product' && query.sku === '104') now.mockReturnValue(3000)
    return fixture(query)
  }
  const result = await run({ ...args, maxCredits: 26 })
  expect(valueOf(result)).toMatchObject({ stopReason: null, budget: { reservedCredits: 26 } })
  expect(gateway.queries).toHaveLength(9)
})

it('removes the tool when the plugin disposes', async () => {
  const { ctx, fiber } = await mount()
  expect(ctx.tools.getAll().map(definition => definition.name)).toContain(tool)
  await fiber.dispose()
  expect(ctx.tools.getAll().map(definition => definition.name)).not.toContain(tool)
})
