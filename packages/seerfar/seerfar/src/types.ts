/**
 * Values exchanged across the Seerfar seam: platform-neutral queries for
 * Ozon and Wildberries marketplace data, the results those queries produce,
 * and the error every failure surfaces as.
 *
 * @module @deepseek-ai/dsh-seerfar/types
 */

import { HarnessError } from '@deepseek-ai/dsh-error'

/** Marketplace a query targets. */
export type SeerfarPlatform = 'wb' | 'ozon'

/**
 * JSON value returned by Seerfar. Records keep the vendor's own field names:
 * the seam forwards data it does not interpret instead of restating dozens of
 * platform-specific columns.
 */
export type SeerfarValue =
  | string
  | number
  | boolean
  | null
  | SeerfarValue[]
  | { [field: string]: SeerfarValue }

/** One vendor row or nested vendor object, keyed by the vendor's field names. */
export type SeerfarRecord = { [field: string]: SeerfarValue }

/** Bounds of one numeric filter axis; an omitted bound is unbounded or vendor-defaulted. */
export interface SeerfarRange {
  readonly min?: number
  readonly max?: number
}

/** Filter axes shared by category, product-report, and keyword queries. */
export interface SeerfarFilters {
  /** Review count. */
  readonly reviewCount?: SeerfarRange
  /** Average review rating. */
  readonly reviewRating?: SeerfarRange
  /** Question and answer count. */
  readonly questionsAndAnswers?: SeerfarRange
  /** Unit price in rubles. */
  readonly price?: SeerfarRange
  /** Monthly revenue in rubles. */
  readonly monthlyRevenue?: SeerfarRange
  /** Monthly sales in units. */
  readonly monthlySales?: SeerfarRange
  /** Monthly sales growth as a percentage. */
  readonly monthlySalesRate?: SeerfarRange
  /** Package weight in grams. */
  readonly weight?: SeerfarRange
  /** Package volume in liters. */
  readonly volume?: SeerfarRange
  /** Gross margin as a percentage. */
  readonly grossMargin?: SeerfarRange
  /** Variant count. */
  readonly variants?: SeerfarRange
  /** Competing sellers; the product-report endpoint only. */
  readonly sellers?: SeerfarRange
  /** Rating change; the product-report endpoint only. */
  readonly ratingsRate?: SeerfarRange
}

/** Filter axes of the keyword-market endpoint, on top of the shared ones. */
export interface SeerfarMarketFilters extends SeerfarFilters {
  /** Review count across the query's products. */
  readonly reviews?: SeerfarRange
  /** Average rating across the query's products. */
  readonly ratings?: SeerfarRange
  /** Monthly search volume. */
  readonly searchVolume?: SeerfarRange
  /** Monthly search-volume growth as a percentage. */
  readonly searchChange30?: SeerfarRange
  /** Sellers with sales. */
  readonly sellers?: SeerfarRange
  /** Products with sales. */
  readonly products?: SeerfarRange
  /** Conversion concentration as a percentage. */
  readonly conversionSharing?: SeerfarRange
  /** Unsold demand the query still leaves open. */
  readonly marketSpace?: SeerfarRange
}

/** Sort order of one page request. */
export interface SeerfarOrder {
  /** Vendor sort key, such as `revenue`, `sales`, or `searchVolume`. */
  readonly field: string
  /** Sort direction. */
  readonly direction: 'ASC' | 'DESC'
}

/** Page window; `pageSize` is capped at 100 by the vendor. */
export interface SeerfarPage {
  /** One-based page number. */
  readonly pageNumber: number
  /** Rows per page, at most 100. */
  readonly pageSize: number
  /** Sort order applied by the vendor. */
  readonly orders?: readonly SeerfarOrder[]
}

/** Brand restriction applied by the vendor rather than after the fact. */
export interface SeerfarBrandFilter {
  /** `0` includes the listed brands, `1` excludes them, `2` keeps unbranded products only. */
  readonly type: 0 | 1 | 2
  /** Brand names the type refers to; empty for `2`. */
  readonly brandName: readonly string[]
}

/** Listing age window in months. */
export type SeerfarCreatedWithin = 1 | 3 | 6 | 12 | 24

/** Observation window of a product query. */
export type SeerfarDateRange =
  | 'past_7_days'
  | 'past_30_days'
  | 'past_60_days'
  | 'past_90_days'
  | 'past_180_days'
  | 'past_365_days'

/** Credit balance of the configured Seerfar key. */
export interface SeerfarQuotaQuery {
  readonly operation: 'quota'
}

/** Category-level demand, concentration, and seasonality of one category. */
export interface SeerfarCategoryQuery {
  readonly operation: 'category'
  /** Marketplace the category belongs to. */
  readonly platform: SeerfarPlatform
  /** Seerfar category id, as returned by the vendor's category catalogue. */
  readonly categoryId: string
  /** Observation month (`yyyy-MM`); the vendor defaults to the last 30 days and accepts the last year only. */
  readonly date?: string
  /** Filter axes applied before aggregation. */
  readonly filters?: SeerfarFilters
  /** Keywords the sampled products must match. */
  readonly keywords?: readonly string[]
  /** Listing age window. */
  readonly createdWithinMonths?: SeerfarCreatedWithin
  /** Fulfilment scheme; the category endpoint accepts one value. */
  readonly fulfillment?: string
  /** Product identifiers to restrict the aggregation to. */
  readonly skus?: readonly string[]
  /** Seller names to restrict the aggregation to. */
  readonly sellerName?: readonly string[]
  /** Brand restriction. */
  readonly brand?: SeerfarBrandFilter
  /** Page of the sampled product list. */
  readonly page: SeerfarPage
}

/** Ranked product report for a category or keyword selection. */
export interface SeerfarHotProductsQuery {
  readonly operation: 'hot-products'
  /** Marketplace the report ranks. */
  readonly platform: SeerfarPlatform
  /** Category ids the report is limited to. */
  readonly categoryIds?: readonly string[]
  /** Keywords the ranked products must match. */
  readonly keywords?: readonly string[]
  /** Observation month (`yyyy-MM`); the vendor defaults to the last 30 days and accepts the last year only. */
  readonly searchDate?: string
  /** Filter axes applied before ranking. */
  readonly filters?: SeerfarFilters
  /** Fulfilment schemes the ranked products may use. */
  readonly fulfillment?: readonly string[]
  /** Product identifiers to restrict the ranking to. */
  readonly skus?: readonly string[]
  /** Seller names to restrict the ranking to. */
  readonly sellerName?: readonly string[]
  /** Brand restriction. */
  readonly brand?: SeerfarBrandFilter
  /** `0` ranks variants separately, `1` merges them into their parent; Wildberries only. */
  readonly variationsMerge?: 0 | 1
  /** Page of the ranking. */
  readonly page: SeerfarPage
}

/** Search-demand rows for marketplace queries. */
export interface SeerfarMarketKeywordsQuery {
  readonly operation: 'market-keywords'
  /** Marketplace whose search demand is reported. */
  readonly platform: SeerfarPlatform
  /** Categories the queries are limited to. */
  readonly categories?: readonly string[]
  /** Query strings to look up. */
  readonly keywords?: readonly string[]
  /** `0` matches the query exactly, `1` matches it fuzzily. */
  readonly matchType?: 0 | 1
  /** Observation month (`yyyy-MM`); the vendor defaults to the last 30 days. */
  readonly searchDate?: string
  /** Market filter axes. */
  readonly filters?: SeerfarMarketFilters
  /** Page of the result. */
  readonly page: SeerfarPage
}

/** Sales history and listing facts of one product. */
export interface SeerfarProductQuery {
  readonly operation: 'product'
  /** Marketplace the product belongs to. */
  readonly platform: SeerfarPlatform
  /** Marketplace product identifier. */
  readonly sku: string
  /** Observation window; the vendor defaults to the last 30 days. */
  readonly dateRange?: SeerfarDateRange
  /** Whether first-party-seller offers are included; required by Wildberries. */
  readonly includeFbs?: boolean
}

/** Monthly sales and revenue of one product. */
export interface SeerfarSalesTrendQuery {
  readonly operation: 'sales-trend'
  /** Marketplace the product belongs to. */
  readonly platform: SeerfarPlatform
  /** Numeric marketplace product identifier. */
  readonly sku: number
}

/** Everything a consumer can ask the seam for. */
export type SeerfarQuery =
  | SeerfarQuotaQuery
  | SeerfarCategoryQuery
  | SeerfarHotProductsQuery
  | SeerfarMarketKeywordsQuery
  | SeerfarProductQuery
  | SeerfarSalesTrendQuery

/** Where the mounted provider sends calls and which credential reference holds the key. */
export interface SeerfarTarget {
  /** Credential reference every call resolves; a settings surface stores the key under that name. */
  readonly apiKeyEnv: string
  /** Endpoint base URL every call targets. */
  readonly baseUrl: string
}

/** Credit balance of the configured key. */
export type SeerfarQuota = {
  /** Credits the plan grants. */
  creditLimit: number
  /** Credits spent so far. */
  creditUsed: number
  /** Free monthly credits granted. */
  freeCreditLimitMonth: number
  /** Free monthly credits spent. */
  freeCreditUsedMonth: number
}

/** Observation dates reported for a Seerfar response. */
export interface SeerfarObservationWindow {
  readonly start: string
  readonly end: string
}

/** Where a page sits in the vendor's full result set. */
export interface SeerfarPageInfo {
  /** Rows matching the query across all pages. */
  readonly total: number
  /** One-based page number this result is. */
  readonly pageNumber: number
  /** Rows requested per page. */
  readonly pageSize: number
  /** Pages the result set has. */
  readonly pageCount: number
  /** Rows this page returned. */
  readonly returned: number
}

/** Result of a query whose vendor data is one page of rows. */
export interface SeerfarPageResult extends SeerfarPageInfo {
  readonly kind: 'page'
  /** Vendor rows, keyed by the vendor's field names. */
  readonly records: readonly SeerfarRecord[]
  /** Observation dates when the vendor supplies them. */
  readonly observationWindow?: SeerfarObservationWindow
}

/** Result of a query whose vendor data is one aggregate object. */
export interface SeerfarCategoryResult {
  readonly kind: 'category'
  /** Demand, concentration, seasonality, and the sampled products of one category. */
  readonly summary: SeerfarRecord
}

/** Result of a query whose vendor data wraps one product object. */
export interface SeerfarProductResult {
  readonly kind: 'product'
  /** Listing and sales facts of the product. */
  readonly product: SeerfarRecord
  /** Observation dates when the vendor supplies them. */
  readonly observationWindow?: SeerfarObservationWindow
}

/** Result of a query whose vendor data is a list of rows without paging. */
export interface SeerfarTrendResult {
  readonly kind: 'trend'
  /** Monthly points, oldest or newest first as the vendor returns them. */
  readonly points: readonly SeerfarRecord[]
}

/** Result of a quota query. */
export interface SeerfarQuotaResult {
  readonly kind: 'quota'
  /** Credit balance of the configured key. */
  readonly quota: SeerfarQuota
}

/** Everything the seam returns. */
export type SeerfarResult =
  | SeerfarPageResult
  | SeerfarCategoryResult
  | SeerfarProductResult
  | SeerfarTrendResult
  | SeerfarQuotaResult

/** Error codes every Seerfar failure carries. */
export type SeerfarErrorCode =
  | 'SEERFAR_CREDENTIAL_MISSING'
  | 'SEERFAR_TRANSPORT'
  | 'SEERFAR_HTTP_STATUS'
  | 'SEERFAR_API_ERROR'
  | 'SEERFAR_INSUFFICIENT_CREDITS'
  | 'SEERFAR_MALFORMED_RESPONSE'

/** A Seerfar request that could not produce data; `code` names which stage failed. */
export class SeerfarError extends HarnessError {}
