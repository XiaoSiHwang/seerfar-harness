/**
 * Wire mapping for the Seerfar Open API: typed seam queries become request
 * paths and bodies, and vendor envelopes become seam results. Everything here
 * is pure; the plugin owns credentials, transport, and timeouts.
 *
 * @module @deepseek-ai/dsh-seerfar-open-api/wire
 */

import {
  SeerfarError,
  type SeerfarCategoryResult,
  type SeerfarFilters,
  type SeerfarMarketFilters,
  type SeerfarPageResult,
  type SeerfarProductResult,
  type SeerfarQuery,
  type SeerfarRecord,
  type SeerfarResult,
  type SeerfarTrendResult,
  type SeerfarValue,
} from '@deepseek-ai/dsh-seerfar'

/** One HTTP request the Open API accepts. */
export interface SeerfarRequestSpec {
  /** HTTP method. */
  readonly method: 'GET' | 'POST'
  /** Path below the configured base URL, starting with `/open-api/`. */
  readonly path: string
  /** JSON body of a `POST`, stringified verbatim; `GET` requests carry none. */
  readonly body?: { readonly [field: string]: unknown }
}

/** Filter axes of the category endpoint. */
const CATEGORY_AXES = [
  'reviewCount',
  'reviewRating',
  'questionsAndAnswers',
  'price',
  'monthlyRevenue',
  'monthlySales',
  'monthlySalesRate',
  'weight',
  'volume',
  'grossMargin',
  'variants',
] as const

/** Filter axes of the product-report endpoint, on top of the category axes. */
const REPORT_AXES = [...CATEGORY_AXES, 'sellers', 'ratingsRate'] as const

/** Filter axes of the keyword-market endpoint. */
const MARKET_AXES = [
  'price',
  'monthlySales',
  'monthlyRevenue',
  'weight',
  'volume',
  'reviews',
  'ratings',
  'searchVolume',
  'searchChange30',
  'sellers',
  'products',
  'conversionSharing',
  'marketSpace',
] as const

/**
 * Fills every documented axis of one endpoint, so an unset bound reaches the
 * vendor as the `null` its request examples show.
 * @param filters - filter values the caller set.
 * @param axes - axes the endpoint documents.
 * @returns one `{ min, max }` object per axis.
 */
function filterBody(
  filters: Partial<Record<keyof SeerfarMarketFilters, SeerfarFilters[keyof SeerfarFilters]>> | undefined,
  axes: readonly (keyof SeerfarMarketFilters)[],
): { readonly [axis: string]: SeerfarValue } {
  const body: { [axis: string]: SeerfarValue } = {}
  for (const axis of axes) {
    const range = filters?.[axis]
    body[axis] = { min: range?.min ?? null, max: range?.max ?? null }
  }
  return body
}

/**
 * Maps one seam query to the request that answers it.
 * @param query - the query to translate.
 * @returns the method, path, and body to send.
 */
export function requestFor(query: SeerfarQuery): SeerfarRequestSpec {
  switch (query.operation) {
    case 'quota':
      return { method: 'GET', path: '/open-api/quota' }
    case 'category':
      return {
        method: 'POST',
        path: `/open-api/category/detail/search/${query.platform}`,
        body: {
          categoryId: query.categoryId,
          date: query.date ?? null,
          ...filterBody(query.filters, CATEGORY_AXES),
          keywords: query.keywords ?? [],
          creationDate: query.createdWithinMonths ?? null,
          fulfillment: query.fulfillment ?? null,
          skus: query.skus ?? [],
          sellerName: query.sellerName ?? [],
          brand: query.brand ?? { type: 0, brandName: [] },
          page: { ...query.page },
        },
      }
    case 'hot-products':
      return {
        method: 'POST',
        path: `/open-api/productReport/search/${query.platform}`,
        body: {
          ...filterBody(query.filters, REPORT_AXES),
          keywords: query.keywords ?? [],
          categoryIds: query.categoryIds ?? null,
          fulfillment: query.fulfillment ?? [],
          skus: query.skus ?? [],
          sellerName: query.sellerName ?? [],
          brand: query.brand ?? { type: 0, brandName: [] },
          variationsMerge: query.variationsMerge ?? 0,
          searchDate: query.searchDate ?? '',
          page: { ...query.page },
        },
      }
    case 'market-keywords':
      return {
        method: 'POST',
        path: `/open-api/market/search/${query.platform}`,
        body: {
          ...filterBody(query.filters, MARKET_AXES),
          categories: query.categories ?? null,
          keywords: query.keywords ?? [],
          matchType: query.matchType ?? 0,
          searchDate: query.searchDate ?? '',
          page: { ...query.page },
        },
      }
    case 'product':
      return {
        method: 'POST',
        path: `/open-api/product/detail/search/${query.platform}`,
        body: {
          sku: query.sku,
          dateRange: query.dateRange ?? null,
          ...query.platform === 'wb' ? { includeFbs: query.includeFbs ?? false } : {},
        },
      }
    case 'sales-trend':
      return {
        method: 'POST',
        path: `/open-api/product/monthlySalesTrend/${query.platform}`,
        body: { sku: query.sku },
      }
  }
}

/**
 * Names a query in diagnostics as `<operation>/<platform>`, or `quota`.
 * @param query - the query to name.
 * @returns the label used in error messages.
 */
export function labelOf(query: SeerfarQuery): string {
  return query.operation === 'quota' ? 'quota' : `${query.operation}/${query.platform}`
}

/**
 * Narrows a parsed JSON body to the value type the seam forwards.
 * @param value - the value to check.
 * @returns whether the value is JSON-representable as {@link SeerfarValue}.
 */
export function isSeerfarValue(value: unknown): value is SeerfarValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number') return true
  if (Array.isArray(value)) return value.every(isSeerfarValue)
  if (typeof value !== 'object') return false
  return Object.values(value).every(isSeerfarValue)
}

/**
 * Narrows a forwarded value to an object record.
 * @param value - the value to check.
 * @returns the record, or `undefined` when the value is not an object.
 */
function asObject(value: SeerfarValue): SeerfarRecord | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : undefined
}

/**
 * Reads the credit balance the vendor reports.
 * @param data - the envelope's `data` value.
 * @param label - query label used in the error message.
 * @returns the quota fields the vendor returned.
 */
function quotaOf(data: SeerfarValue, label: string): SeerfarResult {
  const record = asObject(data)
  if (record === undefined) throw malformed(label, 'data')
  return {
    kind: 'quota',
    quota: {
      creditLimit: requiredNumber(record, 'creditLimit', label),
      creditUsed: requiredNumber(record, 'creditUsed', label),
      freeCreditLimitMonth: requiredNumber(record, 'freeCreditLimitMonth', label),
      freeCreditUsedMonth: requiredNumber(record, 'freeCreditUsedMonth', label),
    },
  }
}

/** Keeps only complete observation dates from the vendor's two date formats. */
function observationWindow(start: SeerfarValue | undefined, end: SeerfarValue | undefined) {
  const date = /^(?:\d{4}-\d{2}-\d{2}|\d{8})$/u
  if (typeof start !== 'string' || typeof end !== 'string' || !date.test(start) || !date.test(end)) return {}
  const iso = (value: string) => value.length === 8
    ? value.replace(/^(\d{4})(\d{2})(\d{2})$/u, '$1-$2-$3')
    : value
  return { observationWindow: { start: iso(start), end: iso(end) } }
}

/**
 * Reads one page of vendor rows together with its window.
 * @param data - the envelope's `data` value.
 * @param label - query label used in the error message.
 * @returns the page result.
 */
function pageOf(data: SeerfarValue, label: string): SeerfarPageResult {
  const record = asObject(data)
  if (record === undefined) throw malformed(label, 'data')
  const listed = record.records
  if (!Array.isArray(listed)) throw malformed(label, 'data.records')
  const records: SeerfarRecord[] = []
  for (const row of listed) {
    const entry = asObject(row)
    if (entry === undefined) throw malformed(label, 'data.records[]')
    records.push(entry)
  }
  const interval = asObject(record.timeInterval ?? null)
  return {
    kind: 'page',
    records,
    ...observationWindow(interval?.min, interval?.max),
    total: requiredNumber(record, 'total', label),
    pageNumber: requiredNumber(record, 'current', label),
    pageSize: requiredNumber(record, 'size', label),
    pageCount: requiredNumber(record, 'totalPages', label),
    returned: requiredNumber(record, 'currentSize', label),
  }
}

/**
 * Reads the aggregate object one category query returns.
 * @param data - the envelope's `data` value.
 * @param label - query label used in the error message.
 * @returns the category result.
 */
function categoryOf(data: SeerfarValue, label: string): SeerfarCategoryResult {
  const summary = asObject(data)
  if (summary === undefined) throw malformed(label, 'data')
  return { kind: 'category', summary }
}

/**
 * Reads the product object one product query returns.
 * @param data - the envelope's `data` value.
 * @param label - query label used in the error message.
 * @returns the product result.
 */
function productOf(data: SeerfarValue, label: string): SeerfarProductResult {
  const record = asObject(data)
  const product = asObject(record?.product ?? null)
  if (product === undefined) throw malformed(label, 'data.product')
  return { kind: 'product', product, ...observationWindow(record?.startDate, record?.endDate) }
}

/**
 * Reads the monthly points one trend query returns.
 * @param data - the envelope's `data` value.
 * @param label - query label used in the error message.
 * @returns the trend result.
 */
function trendOf(data: SeerfarValue, label: string): SeerfarTrendResult {
  if (!Array.isArray(data)) throw malformed(label, 'data')
  const points: SeerfarRecord[] = []
  for (const row of data) {
    const point = asObject(row)
    if (point === undefined) throw malformed(label, 'data[]')
    points.push(point)
  }
  return { kind: 'trend', points }
}

/**
 * Reads one required numeric field.
 * @param record - the vendor record holding the field.
 * @param field - the field name.
 * @param label - query label used in the error message.
 * @returns the field's value.
 */
function requiredNumber(record: SeerfarRecord, field: string, label: string): number {
  const value = record[field]
  if (typeof value !== 'number') throw malformed(label, field)
  return value
}

/**
 * Builds the failure for a vendor payload the seam cannot interpret.
 * @param label - query label.
 * @param field - the field that carried an unexpected value.
 * @returns the error to throw.
 */
/**
 * Renders the envelope's `code` for an error message.
 * @param code - the envelope code, possibly absent or not a scalar.
 * @returns the code text, or `missing` when the vendor sent none.
 */
function codeText(code: SeerfarValue | undefined): string {
  return typeof code === 'number' || typeof code === 'string' ? String(code) : 'missing'
}

function malformed(label: string, field: string): SeerfarError {
  return new SeerfarError(`Seerfar ${label} returned an unexpected ${field}`, 'SEERFAR_MALFORMED_RESPONSE')
}

/**
 * Reads the `{ code, msg, data }` envelope every endpoint wraps its payload in.
 * @param body - the parsed response body.
 * @param label - query label used in the error message.
 * @returns the envelope's `data` value.
 */
export function envelopeData(body: unknown, label: string): SeerfarValue {
  if (!isSeerfarValue(body)) throw malformed(label, 'response body')
  const envelope = asObject(body)
  if (envelope === undefined) throw malformed(label, 'response body')
  const code = envelope.code
  if (code !== 200) {
    const message = typeof envelope.msg === 'string' ? envelope.msg : 'request rejected'
    throw new SeerfarError(
      `Seerfar ${label} failed: ${message} (code ${codeText(code)})`,
      code === 6102 ? 'SEERFAR_INSUFFICIENT_CREDITS' : 'SEERFAR_API_ERROR',
    )
  }
  if (!('data' in envelope)) throw malformed(label, 'data')
  return envelope.data
}

/**
 * Shapes one envelope payload for the query that requested it.
 * @param query - the query whose operation names the expected payload.
 * @param data - the envelope's `data` value.
 * @returns the seam result.
 */
export function resultOf(query: SeerfarQuery, data: SeerfarValue): SeerfarResult {
  const label = labelOf(query)
  switch (query.operation) {
    case 'quota':
      return quotaOf(data, label)
    case 'category':
      return categoryOf(data, label)
    case 'product':
      return productOf(data, label)
    case 'sales-trend':
      return trendOf(data, label)
    case 'hot-products':
    case 'market-keywords':
      return pageOf(data, label)
  }
}
