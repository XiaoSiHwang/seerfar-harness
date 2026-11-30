import { setTimeout as delay } from 'node:timers/promises'
import { SeerfarError, type SeerfarGateway, type SeerfarQuery, type SeerfarResult } from '@deepseek-ai/dsh-seerfar'
import { deadline, timeoutOf } from '@deepseek-ai/dsh-timeout'
import { metric, purchaseCeiling, rankedListing, rankingQuery } from './listing.ts'
import type { SelectionRequest } from './request.ts'

/** Deployment settings used by one selection run. */
export interface SelectionPolicy {
  /** Credits reserved for one ranking request. */
  readonly rankingCredits: number
  /** Credits reserved for one product detail request. */
  readonly detailCredits: number
  /** Credits reserved for one monthly trend request. */
  readonly trendCredits: number
  /** Maximum rows to examine from the first ranking page. */
  readonly pageSize: number
  /** Wall-clock limit in milliseconds for the complete selection run. */
  readonly timeoutMs: number
}

type SelectionQuery = Extract<SeerfarQuery, { operation: 'hot-products' | 'product' | 'sales-trend' }>
type Attempt = { query: string; reservedCredits: number; status: string }

type Candidate = ReturnType<typeof shortlist>[number] & {
  detail: ReturnType<typeof productEvidence> | null
  trend: ReturnType<typeof monthlyEvidence>
  evidenceIssue: string | null
  status: 'ready-for-quote' | 'needs-costs' | 'needs-evidence'
}

interface SelectionResult {
  source: string
  currency: 'RUB'
  platform: SelectionRequest['platform']
  rankingWindow: string | { start: string; end: string }
  rankingScope: { scanned: number; totalMatches: number }
  costs: NonNullable<SelectionRequest['costs']> | null
  budget: { maxCredits: number; maxCalls: number; reservedCredits: number; timeoutMs: number }
  stopReason: string | null
  candidates: Candidate[]
  attempts: Attempt[]
}

const TIMEOUT = 'SEERFAR_SELECTION_TIMEOUT'
const RANKING_MISMATCH = 'SEERFAR_MALFORMED_RESPONSE'

/**
 * Filters a single ranking page and verifies a bounded shortlist with product and monthly data.
 * @param gateway - the configured Seerfar data service.
 * @param request - validated seller criteria and budgets.
 * @param policy - configured credit prices, page size, and deadline.
 * @param signal - cancellation of the enclosing tool call.
 * @returns candidates, their evidence, and the attempted queries within the stated budget.
 */
export async function selectProducts(
  gateway: SeerfarGateway, request: SelectionRequest, policy: SelectionPolicy, signal: AbortSignal,
): Promise<SelectionResult> {
  using task = deadline(signal, policy.timeoutMs, TIMEOUT)
  const budget = createBudget(gateway, request, policy, task.signal)
  const query = rankingQuery(request, policy.pageSize)
  const ranking = await budget.read(query, policy.rankingCredits).catch((error: unknown) => {
    signal.throwIfAborted()
    if (timeoutOf(task.signal, TIMEOUT) !== undefined) {
      throw new SeerfarError('The selection deadline elapsed before the ranking was available. The ranking request may have used credits.', TIMEOUT)
    }
    throw error
  })
  if (ranking.kind !== 'page') throw new SeerfarError('Seerfar did not return a ranking page.', RANKING_MISMATCH)
  const listings = shortlist(ranking.records.slice(0, query.page.pageSize), request)
  const candidates: Candidate[] = []
  let stopReason: string | null = null
  for (const listing of listings) {
    const { sku } = listing
    const verification: Awaited<ReturnType<typeof verifyCandidate>> = stopReason === null
      ? await verifyCandidate(sku, request, policy, budget, signal, task.signal)
      : stopVerification(stopReason)
    const { stopReason: _stopReason, ...evidence } = verification
    stopReason = verification.stopReason
    const priceAvailable = listing.priceRub !== null && listing.priceRub > 0 && listing.priceRub <= 1e9
    const evidenceIssue = evidence.evidenceIssue ?? (listing.sales ? null : 'no-positive-sales-in-ranking')
      ?? (priceAvailable ? null : 'ranking-price-unavailable')
    const status = evidenceIssue !== null ? 'needs-evidence'
      : listing.maxPurchasePriceRub === null ? 'needs-costs' : 'ready-for-quote'
    candidates.push({ ...listing, ...evidence, evidenceIssue, status })
  }
  signal.throwIfAborted()
  const requestedWindow = request.observationMonth === undefined
    ? 'latest 30 days (vendor default)' : `${request.observationMonth} (requested)`
  return {
    source: 'Seerfar marketplace estimates', currency: 'RUB', platform: request.platform,
    rankingWindow: ranking.observationWindow ?? requestedWindow,
    rankingScope: { scanned: Math.min(ranking.records.length, query.page.pageSize), totalMatches: ranking.total },
    costs: request.costs ?? null,
    budget: { maxCredits: request.maxCredits, maxCalls: request.maxCalls, reservedCredits: budget.spent(), timeoutMs: policy.timeoutMs },
    stopReason, candidates, attempts: budget.attempts,
  }
}

function shortlist(records: Parameters<typeof rankedListing>[0][], request: SelectionRequest) {
  const seen = new Set<string>()
  const listings = []
  for (const row of records) {
    const listing = rankedListing(row, request)
    if (listing === undefined || seen.has(listing.sku)) continue
    const maxPurchasePriceRub = purchaseCeiling(listing.priceRub, request.costs)
    if (maxPurchasePriceRub !== null && maxPurchasePriceRub <= 0) continue
    seen.add(listing.sku)
    listings.push({ ...listing, maxPurchasePriceRub })
    if (listings.length === request.limit) break
  }
  return listings
}

function createBudget(gateway: SeerfarGateway, request: SelectionRequest, policy: SelectionPolicy, signal: AbortSignal) {
  let reservedCredits = 0
  const attempts: Attempt[] = []
  const recent = new Map<SelectionQuery['operation'], number[]>()
  return {
    attempts,
    spent: () => reservedCredits,
    canVerify: () => request.maxCalls - attempts.length >= 2
      && request.maxCredits - reservedCredits - policy.detailCredits >= policy.trendCredits,
    async read(query: SelectionQuery, cost: number): Promise<SeerfarResult> {
      signal.throwIfAborted()
      // Seerfar allows three calls per endpoint in a three-second window.
      const sent = recent.get(query.operation) ?? []
      recent.set(query.operation, sent)
      const oldest = sent.length === 3 ? sent.shift() : undefined
      if (oldest !== undefined) {
        const waitMs = oldest + 3000 - performance.now()
        if (waitMs > 0) await delay(Math.ceil(waitMs), undefined, { signal })
      }
      signal.throwIfAborted()
      sent.push(performance.now())
      reservedCredits += cost
      const attempt: Attempt = { query: JSON.stringify(query), reservedCredits: cost, status: 'ok' }
      attempts.push(attempt)
      try {
        const result = await gateway.call(query, signal)
        signal.throwIfAborted()
        return result
      } catch (error) {
        attempt.status = timeoutOf(signal, TIMEOUT) === undefined
          ? error instanceof SeerfarError ? error.code : 'failed'
          : TIMEOUT
        throw error
      }
    },
  }
}

function stopVerification(stopReason: string, detail: ReturnType<typeof productEvidence> | null = null) {
  return { stopReason, detail, trend: [], evidenceIssue: stopReason }
}

async function verifyCandidate(
  sku: string, request: SelectionRequest, policy: SelectionPolicy, budget: ReturnType<typeof createBudget>,
  upstream: AbortSignal, signal: AbortSignal,
) {
  const skuNumber = Number(sku)
  if (!Number.isSafeInteger(skuNumber)) {
    return { ...stopVerification('sku-outside-trend-range'), stopReason: null }
  }
  if (!budget.canVerify()) return stopVerification('budget-exhausted')
  const { platform } = request
  let detail: ReturnType<typeof productEvidence> | null = null
  try {
    const product = await budget.read({
      operation: 'product', platform, sku, dateRange: 'past_30_days',
      ...(platform === 'wb' && request.fulfillment?.startsWith('FBS') ? { includeFbs: true } : {}),
    }, policy.detailCredits)
    if (product.kind !== 'product' || (product.product.sku !== sku && product.product.sku !== skuNumber)) {
      return { ...stopVerification('product-detail-mismatch'), stopReason: null }
    }
    detail = productEvidence(product)
    const history = await budget.read({ operation: 'sales-trend', platform, sku: skuNumber }, policy.trendCredits)
    if (history.kind !== 'trend') throw new SeerfarError('Seerfar did not return monthly sales.', RANKING_MISMATCH)
    const trend = monthlyEvidence(history, request.observationMonth)
    const usableMonths = trend.filter(point => point.unitsSold !== null).length
    return { stopReason: null, detail, trend, evidenceIssue: usableMonths >= 2 ? null : 'insufficient-monthly-sales' }
  } catch (error) {
    upstream.throwIfAborted()
    if (timeoutOf(signal, TIMEOUT) !== undefined) return stopVerification(TIMEOUT, detail)
    if (error instanceof SeerfarError) return stopVerification(error.code, detail)
    throw error
  }
}

function productEvidence(result: Extract<SeerfarResult, { kind: 'product' }>) {
  const { product } = result
  return {
    window: result.observationWindow === undefined ? 'past 30 days (requested)' : { ...result.observationWindow },
    weightGrams: metric(product.weight), volumeLiters: metric(product.volume),
    reviewRating: metric(product.reviewRating),
  }
}

function monthlyEvidence(result: Extract<SeerfarResult, { kind: 'trend' }>, through: string | undefined) {
  const months = new Map<string, { month: string; unitsSold: number | null }>()
  for (const point of result.points) {
    const month = point.date
    if (typeof month !== 'string' || !/^\d{4}-(?:0[1-9]|1[0-2])$/u.test(month) || (through !== undefined && month > through)) continue
    if (!months.has(month)) months.set(month, { month, unitsSold: metric(point.sale) })
  }
  return [...months.values()].sort((left, right) => right.month.localeCompare(left.month)).slice(0, 12)
}
