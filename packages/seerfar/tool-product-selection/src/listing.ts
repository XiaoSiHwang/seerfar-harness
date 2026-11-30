import Big from 'big.js'
import type { SeerfarHotProductsQuery, SeerfarRecord, SeerfarValue } from '@deepseek-ai/dsh-seerfar'
import type { SelectionRequest } from './request.ts'

/**
 * Builds the vendor ranking request for the seller's search and hard filters.
 * @param request - validated seller selection criteria.
 * @param pageSize - number of ranked rows to examine.
 * @returns the initial ranking query.
 */
export function rankingQuery(request: SelectionRequest, pageSize: number): SeerfarHotProductsQuery {
  const { platform, categoryId, keyword, observationMonth, minPriceRub, maxPriceRub, minSales, maxReviews, fulfillment } = request
  const searchDate = observationMonth === undefined ? undefined
    : new Date(Date.UTC(Number(observationMonth.slice(0, 4)), Number(observationMonth.slice(5)), 1)).toISOString().slice(0, 10)
  return {
    operation: 'hot-products', platform,
    ...(categoryId === undefined ? {} : { categoryIds: [categoryId] }),
    ...(keyword === undefined ? {} : { keywords: [keyword] }),
    ...(searchDate === undefined ? {} : { searchDate }),
    ...(fulfillment === undefined ? {} : { fulfillment: [fulfillment] }),
    filters: {
      price: { ...(minPriceRub === undefined ? {} : { min: minPriceRub }), ...(maxPriceRub === undefined ? {} : { max: maxPriceRub }) },
      ...(minSales === undefined ? {} : { monthlySales: { min: minSales } }),
      ...(maxReviews === undefined ? {} : { reviewCount: { max: maxReviews } }),
    },
    page: { pageNumber: 1, pageSize, orders: [{ field: 'sales', direction: 'DESC' }] },
  }
}

/**
 * Reads a finite non-negative vendor number, keeping missing values distinct from zero.
 * @param value - value in a vendor row.
 * @returns a number suitable for display or calculation, or null.
 */
export function metric(value: SeerfarValue | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

interface RankedListing {
  sku: string
  title: string
  priceRub: number | null
  sales: number | null
  reviewCount: number | null
  fulfillment: string[]
  productUrl: string | null
}

/**
 * Checks the seller's hard numeric constraints and projects the observable listing facts.
 * @param row - one vendor ranking row.
 * @param request - validated constraints and optional seller costs.
 * @returns listing evidence eligible for review, or undefined when it fails a hard constraint.
 */
export function rankedListing(row: SeerfarRecord, request: SelectionRequest): RankedListing | undefined {
  const sku = typeof row.sku === 'string' ? row.sku
    : typeof row.sku === 'number' && Number.isSafeInteger(row.sku) ? String(row.sku) : ''
  const title = typeof row.title === 'string' ? row.title.trim().slice(0, 240) : ''
  if (!/^[1-9]\d{0,19}$/u.test(sku) || title === '') return undefined
  const priceRub = metric(row.price)
  const sales = metric(row.sales)
  const reviewCount = metric(row.reviewCount)
  const fulfillment = Array.isArray(row.fulfillment)
    ? row.fulfillment.filter((value): value is string => typeof value === 'string' && value.length <= 32).slice(0, 10) : []
  if ((request.minPriceRub !== undefined && (priceRub === null || priceRub < request.minPriceRub))
    || (request.maxPriceRub !== undefined && (priceRub === null || priceRub > request.maxPriceRub))
    || (request.minSales !== undefined && (sales === null || sales < request.minSales))
    || (request.maxReviews !== undefined && (reviewCount === null || reviewCount > request.maxReviews))
    || (request.fulfillment !== undefined && !fulfillment.includes(request.fulfillment))) return undefined
  const productUrl = typeof row.productUrl === 'string' && row.productUrl.length <= 400 && /^https?:\/\//u.test(row.productUrl)
    ? row.productUrl : null
  return { sku, title, priceRub, sales, reviewCount, fulfillment, productUrl }
}

/**
 * Floors the seller's purchase-price ceiling to kopecks for a conservative quote.
 * @param priceRub - the observed ranking price.
 * @param costs - seller-provided per-unit assumptions, if available.
 * @returns the RUB ceiling, which may be zero or negative, or null without inputs.
 */
export function purchaseCeiling(priceRub: number | null, costs: SelectionRequest['costs']): number | null {
  if (priceRub === null || priceRub <= 0 || priceRub > 1e9 || costs === undefined) return null
  const residual = new Big(10_000 - costs.variableCostBps - costs.targetMarginBps).times('0.0001')
  const ceiling = residual.times(priceRub).minus(costs.fixedCostRub)
  return ceiling.round(2, ceiling.lt(0) ? Big.roundUp : Big.roundDown).toNumber()
}
