/** The Seerfar workspace entry and its conversation handoff. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { MarketSkill } from './catalog.ts'
import { mountExperts } from './mount-experts.ts'
import { en, zh, type SkillMarketKey } from './locales.ts'
import { SkillMarketIcon, SkillMarketPage, type SkillMarketInjected } from './SkillMarketPage.tsx'

const PANEL_ID = 'skill-market' as MainPanelId
const NS = 'skillMarket'

/** Result reported after checking the skill in the conversation that would use it. */
export type MarketOpenResult = 'opened' | 'superseded' | 'unavailable' | 'shadowed' | 'failed'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** User-facing Seerfar skill marketplace copy. */
    skillMarket: SkillMarketKey
  }
}

/** Cordis services required by the marketplace panel. */
export const inject = ['slots', 'locale', 'remote', 'remote.skills', 'uiWorkspace']

async function openSkill(ctx: Context, skill: MarketSkill, question?: string): Promise<MarketOpenResult> {
  let refusal: 'unavailable' | 'shadowed' | undefined
  try {
    const opened = await ctx.uiWorkspace.startFreshSession({
      prompt: `/${skill.id} ${question ?? ''}`,
      canOpen: async (sessionId, signal) => {
        const result = await ctx.remote.skills.list({ sessionId }, signal)
        if (!result.ok) throw result.error
        const entry = result.value.skills.find(item => item.name === skill.id)
        if (entry === undefined) refusal = 'unavailable'
        else if (entry.provider !== 'seerfar-built-in' && entry.provider !== 'seerfar-kb') refusal = 'shadowed'
        return refusal === undefined
      },
    })
    return opened ? 'opened' : refusal ?? 'superseded'
  } catch (error) {
    console.warn('Could not start a Seerfar skill conversation', error)
    return 'failed'
  }
}

/**
 * Add the marketplace to the left sidebar and main content area.
 * @param ctx - Client plugin context.
 */
export function apply(ctx: Context): void {
  const t = ctx.locale.bind(NS)
  ctx.inject(['remote.seerfarExpert', 'sidebarRight', 'sidebarRightTabs'], mountExperts)
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'skill-market: dictionaries')
  ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main', key: PANEL_ID, locale: NS,
    inject: (): SkillMarketInjected => ({ onUseSkill: (skill, question) => openSkill(ctx, skill, question) }),
  }, SkillMarketPage)), 'skill-market: page')
  ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: PANEL_ID, order: 8, locale: NS, label: () => t('title'),
  }, SkillMarketIcon)), 'skill-market: sidebar entry')
}
