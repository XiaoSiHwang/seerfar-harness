/**
 * Model-facing Ozon and Wildberries market-radar tools over `ctx.seerfar`.
 * Each tool turns one call into a single vendor query, projects the vendor rows
 * onto the columns a ranking decision needs, and renders a comparable table
 * whose header carries the platform, the query, and the observation window so
 * the model can cite what it saw. Seerfar data is an estimate of marketplace
 * demand, never an audited sales fact; the rendered header says so.
 *
 * @module @deepseek-ai/dsh-tool-seerfar
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'
import type {
  SeerfarPage,
  SeerfarPlatform,
  SeerfarQuery,
  SeerfarRecord,
  SeerfarResult,
  SeerfarValue,
} from '@deepseek-ai/dsh-seerfar'

/** Cordis plugin name used by loader diagnostics. */
export const name = 'tool-seerfar'

/** Services the tool suite reads. */
export const inject = ['tools', 'seerfar']

/** Default rows per page; the vendor accepts at most 100. */
const DEFAULT_PAGE_SIZE = 20

/** Columns of a ranked product row. */
const PRODUCT_FIELDS = [
  'sku', 'title', 'brandName', 'sellerName', 'price', 'sales', 'revenue',
  'salesRate', 'grossMargin', 'reviewCount', 'reviewRating', 'reviewIncr',
  'sellers', 'upDays', 'weight', 'volume', 'variants', 'fulfillment', 'productUrl',
] as const

/** Columns of one product's sales history and listing facts. */
const PRODUCT_DETAIL_FIELDS = [
  'sku', 'title', 'brandName', 'sellerName', 'price', 'sales', 'revenue',
  'salesRate', 'revenueRate', 'reviewCount', 'reviewRating', 'sellers',
  'fulfillment', 'weight', 'volume', 'imageUrls', 'productUrl',
] as const

/** Columns of a search-demand row. */
const KEYWORD_FIELDS = [
  'query', 'queryCn', 'searchVolume', 'count30GrowthRate', 'avgPrice',
  'competingProducts', 'sellers', 'sales', 'revenue', 'reviews', 'ratings',
  'conversionSharing', 'marketSpace',
] as const

/** Columns of one category's demand aggregate. */
const CATEGORY_FIELDS = [
  'id', 'rating', 'totalRevenue', 'avgPrice', 'totalSales', 'products',
  'sellerType', 'seasonalityAmplitude', 'seasonalityCoef', 'startDate', 'endDate',
  'hasNextPage', 'categoryInfo',
] as const

/** Columns of one monthly sales point. */
const TREND_FIELDS = ['date', 'sale', 'revenue'] as const

/** Columns of the credit balance. */
const QUOTA_FIELDS = ['creditLimit', 'creditUsed', 'freeCreditLimitMonth', 'freeCreditUsedMonth'] as const

/** Where a paged result sits in the vendor's full result set, as the model sees it. */
interface SeerfarToolPage {
  total: number
  pageNumber: number
  pageSize: number
  pageCount: number
  returned: number
}

/** What every tool returns: the projected rows plus the query that produced them. */
interface SeerfarToolOutput {
  platform: string
  operation: string
  query: string
  rows: SeerfarRecord[]
  page?: SeerfarToolPage
}

/** Output schema shared by every tool in this suite. */
const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    platform: { type: 'string', required: true },
    operation: { type: 'string', required: true },
    query: { type: 'string', required: true },
    rows: { type: 'array', required: true, items: { type: 'object', additionalProperties: true } },
    page: {
      type: 'object',
      additionalProperties: false,
      properties: {
        total: { type: 'number', required: true },
        pageNumber: { type: 'number', required: true },
        pageSize: { type: 'number', required: true },
        pageCount: { type: 'number', required: true },
        returned: { type: 'number', required: true },
      },
    },
  },
} as const

/** Model-facing platform argument shared by every tool. */
const PLATFORM_PARAMETER = {
  type: 'string',
  enum: ['wb', 'ozon'],
  required: true,
  description: 'Marketplace to query: "wb" for Wildberries or "ozon" for Ozon.',
} as const

/**
 * Narrows the model-supplied platform argument.
 * @param value - the raw argument.
 * @returns the platform the seam accepts.
 */
function platformOf(value: string): SeerfarPlatform {
  if (value === 'wb' || value === 'ozon') return value
  throw new ToolArgsError([`platform must be "wb" or "ozon", not "${value}"`])
}

/**
 * Builds the page window one call reads.
 * @param pageNumber - one-based page number.
 * @param limit - requested rows per page.
 * @param sortBy - vendor sort key.
 * @returns the page window handed to the seam.
 */
function pageOf(pageNumber: number | undefined, limit: number | undefined, sortBy: string): SeerfarPage {
  return {
    pageNumber: pageNumber ?? 1,
    pageSize: limit ?? DEFAULT_PAGE_SIZE,
    orders: [{ field: sortBy, direction: 'DESC' }],
  }
}

/**
 * Keeps only the columns a ranking decision reads, preserving vendor values.
 * @param record - one vendor record.
 * @param fields - columns to keep.
 * @returns the projected record; absent vendor fields stay absent.
 */
function project(record: SeerfarRecord, fields: readonly string[]): SeerfarRecord {
  const projected: SeerfarRecord = {}
  for (const field of fields) {
    const value = record[field]
    if (value !== undefined) projected[field] = value
  }
  return projected
}

/**
 * Renders one cell of a projected record.
 * @param value - the cell value.
 * @returns the cell's display text.
 */
function cell(value: SeerfarValue): string {
  if (value === null) return ''
  if (typeof value === 'string') return value.replaceAll('|', '\\|')
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(cell).join(', ')
  return JSON.stringify(value).replaceAll('|', '\\|')
}

/**
 * Renders projected rows as a markdown table.
 * @param rows - projected vendor rows.
 * @returns the table, or a sentence when no row carries a value.
 */
function renderTable(rows: readonly SeerfarRecord[]): string {
  const columns = [...new Set(rows.flatMap(row => Object.keys(row)))]
  if (columns.length === 0) return 'No rows matched the query.'
  const header = `| ${columns.join(' | ')} |`
  const divider = `| ${columns.map(() => '---').join(' | ')} |`
  const body = rows.map(row => `| ${columns.map(column => cell(row[column] ?? null)).join(' | ')} |`)
  return [header, divider, ...body].join('\n')
}

/**
 * Renders the model-visible result of one call.
 * @param value - the tool output.
 * @returns the rendered text.
 */
function renderOutput(value: SeerfarToolOutput): string {
  const lines = [
    `seerfar · ${value.operation} · ${value.platform}`,
    `Query: ${value.query}`,
    ...value.page === undefined
      ? []
      : [`Page ${value.page.pageNumber} of ${value.page.pageCount}, ${value.page.returned} of ${value.page.total} rows.`],
    '',
    renderTable(value.rows),
    '',
    'Source: Seerfar estimates of marketplace demand, not audited sales facts. Cite the platform, the query, and the observation window when you report a figure.',
  ]
  return lines.join('\n')
}

/**
 * Describes the query one call ran, for the header the model cites.
 * @param query - the seam query.
 * @returns a compact, human-readable description.
 */
function describeQuery(query: SeerfarQuery): string {
  const parts: string[] = []
  for (const [key, value] of Object.entries(query)) {
    if (key === 'operation' || key === 'platform' || value === undefined) continue
    parts.push(`${key}=${Array.isArray(value) ? `[${value.join(', ')}]` : JSON.stringify(value)}`)
  }
  return parts.length === 0 ? 'current credit balance' : parts.join(' ')
}

/**
 * Shapes one seam result for the tool output, projecting each row.
 * @param query - the seam query that produced the result.
 * @param result - the seam result.
 * @param fields - columns to keep.
 * @returns the tool output.
 */
function toOutput(query: SeerfarQuery, result: SeerfarResult, fields: readonly string[]): SeerfarToolOutput {
  const base = {
    platform: query.operation === 'quota' ? 'all' : query.platform,
    operation: query.operation,
    query: describeQuery(query),
  }
  switch (result.kind) {
    case 'page':
      return {
        ...base,
        rows: result.records.map(record => project(record, fields)),
        page: {
          total: result.total,
          pageNumber: result.pageNumber,
          pageSize: result.pageSize,
          pageCount: result.pageCount,
          returned: result.returned,
        },
      }
    case 'category':
      return { ...base, rows: [project(result.summary, fields)] }
    case 'product':
      return { ...base, rows: [project(result.product, fields)] }
    case 'trend':
      return { ...base, rows: result.points.map(point => project(point, fields)) }
    case 'quota':
      return { ...base, rows: [project(result.quota, fields)] }
  }
}

/** Page-size argument shared by the two paged tools. */
const LIMIT_PARAMETER = {
  type: 'number',
  description: `Rows per page, at most 100; defaults to ${DEFAULT_PAGE_SIZE}.`,
} as const

/** Page-number argument shared by the two paged tools. */
const PAGE_PARAMETER = {
  type: 'number',
  description: 'One-based page number; defaults to 1.',
} as const

/**
 * Registers the market-radar tools.
 * @param ctx - context providing the tool registry and the Seerfar gateway.
 */
export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'seerfar_quota',
    description: 'Read the remaining Seerfar credit balance before and after credit-consuming analyses.',
    parameters: {},
    output: {
      schema: OUTPUT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: renderOutput(value) }],
    },
    async execute(_args, exec) {
      const query: SeerfarQuery = { operation: 'quota' }
      return toOutput(query, await ctx.seerfar.call(query, exec.signal), QUOTA_FIELDS)
    },
    presentCall: args => ({ card: 'generic', title: 'seerfar_quota', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'seerfar_category',
    description: 'Measure one Seerfar category: demand, revenue, price level, seller concentration, and seasonality for a month, plus a sample of its products. Use it to judge whether a market is worth entering before ranking individual products.',
    parameters: {
      platform: PLATFORM_PARAMETER,
      categoryId: {
        type: 'string',
        required: true,
        description: 'Seerfar category id, such as "1687"; use seerfar_market_keywords to discover category ids from a search query.',
      },
      date: { type: 'string', description: 'Observation month as yyyy-MM within the last year; defaults to the last 30 days.' },
      limit: LIMIT_PARAMETER,
    },
    output: {
      schema: OUTPUT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: renderOutput(value) }],
    },
    async execute(args, exec) {
      const query: SeerfarQuery = {
        operation: 'category',
        platform: platformOf(args.platform),
        categoryId: args.categoryId,
        ...args.date === undefined ? {} : { date: args.date },
        page: pageOf(undefined, args.limit, 'revenue'),
      }
      return toOutput(query, await ctx.seerfar.call(query, exec.signal), CATEGORY_FIELDS)
    },
    presentCall: args => ({ card: 'generic', title: 'seerfar_category', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'seerfar_hot_products',
    description: 'Rank products by revenue, sales, price, margin, reviews, or listing age for a category or keyword selection and a month. Each row reports the product, brand, seller count, price, sales, revenue, margin, and reviews, so opportunities and over-crowded niches are both visible.',
    parameters: {
      platform: PLATFORM_PARAMETER,
      categoryIds: { type: 'array', items: { type: 'string' }, description: 'Category ids to rank within.' },
      keywords: { type: 'array', items: { type: 'string' }, description: 'Keywords the ranked products must match.' },
      searchDate: { type: 'string', description: 'Observation month as yyyy-MM within the last year; defaults to the last 30 days.' },
      sortBy: {
        type: 'string',
        enum: ['revenue', 'sales', 'price', 'grossMargin', 'reviewCount', 'reviewRating', 'upTime', 'weight', 'volume'],
        description: 'Ranking key, descending; defaults to revenue.',
      },
      limit: LIMIT_PARAMETER,
      page: PAGE_PARAMETER,
    },
    output: {
      schema: OUTPUT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: renderOutput(value) }],
    },
    async execute(args, exec) {
      const query: SeerfarQuery = {
        operation: 'hot-products',
        platform: platformOf(args.platform),
        ...args.categoryIds === undefined ? {} : { categoryIds: args.categoryIds },
        ...args.keywords === undefined ? {} : { keywords: args.keywords },
        ...args.searchDate === undefined ? {} : { searchDate: args.searchDate },
        page: pageOf(args.page, args.limit, args.sortBy ?? 'revenue'),
      }
      return toOutput(query, await ctx.seerfar.call(query, exec.signal), PRODUCT_FIELDS)
    },
    presentCall: args => ({ card: 'generic', title: 'seerfar_hot_products', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'seerfar_market_keywords',
    description: 'Report search demand for marketplace queries: monthly search volume, growth, average price, competing products and sellers, conversion concentration, and the demand still unserved. Use it to find niches whose demand is rising before their competition is.',
    parameters: {
      platform: PLATFORM_PARAMETER,
      categories: { type: 'array', items: { type: 'string' }, description: 'Category ids the queries are limited to.' },
      keywords: { type: 'array', items: { type: 'string' }, description: 'Query strings to look up.' },
      matchType: { type: 'number', description: '0 matches the query exactly, 1 matches it fuzzily; defaults to 0.' },
      searchDate: { type: 'string', description: 'Observation month as yyyy-MM within the last year; defaults to the last 30 days.' },
      sortBy: {
        type: 'string',
        enum: ['searchVolume', 'count30GrowthRate', 'avgPrice', 'sellers', 'competingProducts', 'reviews', 'ratings', 'marketSpace', 'conversionSharing'],
        description: 'Ranking key, descending; defaults to searchVolume.',
      },
      limit: LIMIT_PARAMETER,
      page: PAGE_PARAMETER,
    },
    output: {
      schema: OUTPUT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: renderOutput(value) }],
    },
    async execute(args, exec) {
      const query: SeerfarQuery = {
        operation: 'market-keywords',
        platform: platformOf(args.platform),
        ...args.categories === undefined ? {} : { categories: args.categories },
        ...args.keywords === undefined ? {} : { keywords: args.keywords },
        ...args.matchType === undefined ? {} : { matchType: args.matchType === 1 ? 1 : 0 },
        ...args.searchDate === undefined ? {} : { searchDate: args.searchDate },
        page: pageOf(args.page, args.limit, args.sortBy ?? 'searchVolume'),
      }
      return toOutput(query, await ctx.seerfar.call(query, exec.signal), KEYWORD_FIELDS)
    },
    presentCall: args => ({ card: 'generic', title: 'seerfar_market_keywords', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'seerfar_product',
    description: 'Read one product listing: brand, seller, price, sales, revenue, growth rates, reviews, fulfilment, weight, and images. Use it to check a candidate from a ranking before recommending it.',
    parameters: {
      platform: PLATFORM_PARAMETER,
      sku: { type: 'string', required: true, description: 'Marketplace product identifier, such as "228911894".' },
      dateRange: {
        type: 'string',
        enum: ['past_7_days', 'past_30_days', 'past_60_days', 'past_90_days', 'past_180_days', 'past_365_days'],
        description: 'Observation window; defaults to the last 30 days.',
      },
      includeFbs: { type: 'boolean', description: 'Include first-party-seller offers; Wildberries only, defaults to false.' },
    },
    output: {
      schema: OUTPUT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: renderOutput(value) }],
    },
    async execute(args, exec) {
      const query: SeerfarQuery = {
        operation: 'product',
        platform: platformOf(args.platform),
        sku: args.sku,
        ...args.dateRange === undefined ? {} : { dateRange: args.dateRange },
        ...args.includeFbs === undefined ? {} : { includeFbs: args.includeFbs },
      }
      return toOutput(query, await ctx.seerfar.call(query, exec.signal), PRODUCT_DETAIL_FIELDS)
    },
    presentCall: args => ({ card: 'generic', title: 'seerfar_product', rawInput: args }),
  }))

  ctx.tools.register(defineTool({
    name: 'seerfar_sales_trend',
    description: 'Read a product\'s monthly sales and revenue for up to the last year, with null for months the vendor has no data for. Use it to separate a genuinely growing product from a single lucky month.',
    parameters: {
      platform: PLATFORM_PARAMETER,
      sku: { type: 'number', required: true, description: 'Numeric marketplace product identifier.' },
    },
    output: {
      schema: OUTPUT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: renderOutput(value) }],
    },
    async execute(args, exec) {
      const query: SeerfarQuery = {
        operation: 'sales-trend',
        platform: platformOf(args.platform),
        sku: args.sku,
      }
      return toOutput(query, await ctx.seerfar.call(query, exec.signal), TREND_FIELDS)
    },
    presentCall: args => ({ card: 'generic', title: 'seerfar_sales_trend', rawInput: args }),
  }))
}
