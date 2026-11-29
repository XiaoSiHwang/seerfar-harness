/**
 * The Seerfar marketplace-data seam. One provider resolves `ctx.seerfar` and
 * serves Ozon and Wildberries market intelligence through Seerfar's Open API;
 * consumers such as the market-radar tools read it without knowing the wire
 * protocol, the credential source, or the credit accounting.
 *
 * @module @deepseek-ai/dsh-seerfar
 */

import { Service, type Context } from '@deepseek-ai/cordis'
import type { SeerfarQuery, SeerfarResult } from './types.ts'

export { SeerfarError } from './types.ts'
export type {
  SeerfarBrandFilter,
  SeerfarCategoryQuery,
  SeerfarCategoryResult,
  SeerfarCreatedWithin,
  SeerfarDateRange,
  SeerfarErrorCode,
  SeerfarFilters,
  SeerfarHotProductsQuery,
  SeerfarMarketFilters,
  SeerfarMarketKeywordsQuery,
  SeerfarOrder,
  SeerfarPage,
  SeerfarPageInfo,
  SeerfarPageResult,
  SeerfarPlatform,
  SeerfarProductQuery,
  SeerfarProductResult,
  SeerfarQuota,
  SeerfarQuotaQuery,
  SeerfarQuotaResult,
  SeerfarQuery,
  SeerfarRange,
  SeerfarRecord,
  SeerfarResult,
  SeerfarSalesTrendQuery,
  SeerfarTrendResult,
  SeerfarValue,
} from './types.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    seerfar: SeerfarGateway
  }
}

/**
 * Marketplace data for Ozon and Wildberries. A query names the platform and
 * the operation; the result keeps the vendor's field names so a consumer can
 * cite exact observations. Every failure is a {@link SeerfarError} whose
 * {@link SeerfarErrorCode} names the stage that failed and whose message is
 * safe to show the user.
 */
export abstract class SeerfarGateway extends Service {
  constructor(ctx: Context) {
    super(ctx, 'seerfar')
  }

  /**
   * Runs one marketplace query.
   * @param query - the typed query naming the operation and platform.
   * @param signal - cancels the pending request; an aborted call rejects instead of returning partial data.
   * @returns the vendor data shaped for the query's operation.
   */
  abstract call(query: SeerfarQuery, signal?: AbortSignal): Promise<SeerfarResult>
}

export default SeerfarGateway
