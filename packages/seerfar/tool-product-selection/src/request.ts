import { ToolArgsError, type InferArgs } from '@deepseek-ai/dsh-tools'

/** Inputs for a single marketplace and one shared seller cost scenario. */
export const parameters = {
  platform: { type: 'string', enum: ['wb', 'ozon'], required: true },
  categoryId: { type: 'string', description: 'Seerfar category ID for this marketplace. Supply a category ID, a keyword, or both.' },
  keyword: { type: 'string', description: 'Marketplace search term, preferably in Russian.' },
  observationMonth: { type: 'string', description: 'Calendar month as YYYY-MM. Omit for the latest 30 days.' },
  fulfillment: { type: 'string', description: 'Required listing fulfillment code. Ozon supports FBO, FBS, RFBS, FBP, OZON. WB supports FBW, FBS, FBS_DOMESTIC, FBS_OVERSEAS, WB.' },
  minPriceRub: { type: 'number', description: 'Minimum observed selling price in RUB.' },
  maxPriceRub: { type: 'number', description: 'Maximum observed selling price in RUB.' },
  minSales: { type: 'integer', description: 'Minimum estimated units sold in the ranking window.' },
  maxReviews: { type: 'integer', description: 'Maximum review count for the ranked listing.' },
  limit: { type: 'integer', description: 'Maximum shortlisted products, from 1 to 10. Defaults to 5.' },
  maxCredits: { type: 'integer', required: true, description: 'Seller-approved Seerfar credits for this run, using configured per-request prices.' },
  maxCalls: { type: 'integer', description: 'Maximum vendor requests, including failed attempts. Defaults to one ranking request plus two requests per shortlisted product.' },
  costs: {
    type: 'object', additionalProperties: false,
    description: 'Seller-provided assumptions per sold unit. Omit if unknown to get a research shortlist without a purchase-price ceiling.',
    properties: {
      targetMarginBps: { type: 'integer', required: true, description: 'Target contribution profit as basis points of selling price, e.g. 2000 for 20%.' },
      variableCostBps: { type: 'integer', required: true, description: 'Total commission, advertising, taxes, and other costs proportional to selling price in basis points, e.g. 1500 for 15%.' },
      fixedCostRub: { type: 'number', required: true, description: 'Other cost per sold unit in RUB, including shipping, packing and expected returns. Exclude the purchase price and costs already in variableCostBps.' },
    },
  },
} as const

type SelectionArgs = InferArgs<typeof parameters>

/** Validated selection inputs with defaults applied and blank search terms removed. */
export type SelectionRequest = Omit<SelectionArgs, 'categoryId' | 'keyword' | 'limit' | 'maxCalls'> & {
  categoryId: string | undefined
  keyword: string | undefined
  limit: number
  maxCalls: number
}

const fulfillmentCodes = {
  ozon: ['FBO', 'FBS', 'RFBS', 'FBP', 'OZON'],
  wb: ['FBW', 'FBS', 'FBS_DOMESTIC', 'FBS_OVERSEAS', 'WB'],
}

/**
 * Validates conditions that depend on other arguments or the deployment.
 * @param args - schema-validated model arguments.
 * @param rankingCredits - configured credit charge for the initial ranking request.
 * @returns the normalized request used by the selection task.
 */
export function resolveSelection(args: SelectionArgs, rankingCredits: number): SelectionRequest {
  const categoryId = args.categoryId?.trim()
  const keyword = args.keyword?.trim()
  const limit = args.limit ?? 5
  const maxCalls = args.maxCalls ?? 1 + 2 * limit
  if (!categoryId && !keyword) throw new ToolArgsError(['Supply categoryId or keyword.'])
  if ((categoryId?.length ?? 0) > 128 || (keyword?.length ?? 0) > 256) {
    throw new ToolArgsError(['categoryId and keyword must be at most 128 and 256 characters, respectively.'])
  }
  if (args.observationMonth !== undefined && !/^20\d{2}-(?:0[1-9]|1[0-2])$/u.test(args.observationMonth)) {
    throw new ToolArgsError(['observationMonth must use YYYY-MM.'])
  }
  if (args.fulfillment !== undefined && !fulfillmentCodes[args.platform].includes(args.fulfillment)) {
    throw new ToolArgsError(['Use a fulfillment code supported by the selected platform.'])
  }
  if (limit < 1 || limit > 10 || !Number.isSafeInteger(maxCalls) || maxCalls < 1) {
    throw new ToolArgsError(['limit must be 1–10 and maxCalls must be a positive safe integer.'])
  }
  if (!Number.isSafeInteger(args.maxCredits) || args.maxCredits < rankingCredits) {
    throw new ToolArgsError([
      `maxCredits must be a safe integer and cover the ${rankingCredits}-credit ranking request.`,
    ])
  }
  const amounts = [args.minPriceRub, args.maxPriceRub, args.costs?.fixedCostRub]
  if (amounts.some(amount => amount !== undefined && (amount < 0 || amount > 1e9))
    || (args.minPriceRub ?? 0) > (args.maxPriceRub ?? Infinity)) {
    throw new ToolArgsError(['RUB amounts must be between 0 and 1,000,000,000, and minPriceRub must not exceed maxPriceRub.'])
  }
  if ([args.minSales, args.maxReviews].some(count => count !== undefined && (!Number.isSafeInteger(count) || count < 0))) {
    throw new ToolArgsError(['minSales and maxReviews must be non-negative safe integers.'])
  }
  const { costs } = args
  if (costs !== undefined && (costs.targetMarginBps < 0 || costs.variableCostBps < 0
    || costs.targetMarginBps + costs.variableCostBps >= 10_000)) {
    throw new ToolArgsError(['Cost and target margin basis points must be non-negative and total less than 10000.'])
  }
  return { ...args, categoryId: categoryId || undefined, keyword: keyword || undefined, limit, maxCalls }
}
