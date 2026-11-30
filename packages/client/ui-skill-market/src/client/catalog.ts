/** Skill IDs and platform categories for the Seerfar profile's shipped catalog. */
export const SKILLS = [
  { id: 'ozon-crossborder', platform: 'ozon' },
  { id: 'ozon-local', platform: 'ozon' },
  { id: 'wb-getting-started', platform: 'wildberries' },
  { id: 'wb-items-and-content', platform: 'wildberries' },
  { id: 'wb-fbs-logistics', platform: 'wildberries' },
  { id: 'wb-promotion-and-pricing', platform: 'wildberries' },
  { id: 'wb-finance-and-tariffs', platform: 'wildberries' },
  { id: 'wb-analytics', platform: 'wildberries' },
  { id: 'wb-account-and-support', platform: 'wildberries' },
] as const

/** Entry accepted by the market's new-conversation action. */
export type MarketSkill = typeof SKILLS[number]

/** Platform filters in display order. */
export const CATEGORIES = ['all', 'ozon', 'wildberries'] as const

/** Visible subset of the local catalog. */
export type Category = typeof CATEGORIES[number]
