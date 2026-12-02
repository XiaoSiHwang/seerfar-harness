/** Connect the expert directory, shortlist actions, and Session editor to the Host service. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ExpertSelection } from '@deepseek-ai/dsh-seerfar-listing-expert/types'
import { EXPERT_SKILL } from './catalog.ts'
import { ExpertDirectory, ExpertShortlistCard, ExpertsIcon, type ExpertLaunch } from './ExpertDirectory.tsx'
import { ExpertChecklist, ListingDraftTab, type DraftActions } from './ListingDraftTab.tsx'
import { expertLocales, type ExpertKey } from './expert-locales.ts'

const panelId = 'seerfar-experts' as MainPanelId
const namespace = 'seerfarExpert'
const addressPrefix = 'dsh-resource://seerfar-listing/'
const draftTab = 'seerfar-listing-draft'
const expert = { skill: EXPERT_SKILL, provider: 'seerfar-built-in', selectionTool: 'seerfar_select_products' } as const

interface SelectionOrigin {
  readonly sessionId: SessionId
  readonly selected: ExpertSelection
}

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Seerfar expert directory, checklist, and editor. */
    seerfarExpert: ExpertKey
  }
}

/**
 * Mount the expert surfaces when the Host namespace and sidebar are available.
 * @param ctx - Seerfar browser plugin context.
 */
export function mountExperts(ctx: Context): void {
  const t = ctx.locale.bind(namespace)
  let launching = false
  const start = async (origin?: SelectionOrigin): ReturnType<ExpertLaunch['startExpert']> => {
    if (launching) return 'superseded'
    launching = true
    let refusal: 'failed' | undefined
    try {
      const opened = await ctx.uiWorkspace.startFreshSession({
        prompt: `/${expert.skill} ${t('kickoff')}\n\n`,
        canOpen: async (target, signal) => {
          const skills = await ctx.remote.skills.list({ sessionId: target }, signal)
          if (!skills.ok) throw skills.error
          const effective = skills.value.skills.find(item => item.name === expert.skill)
          if (effective?.provider !== expert.provider) { refusal = 'failed'; return false }
          signal.throwIfAborted()
          const result = origin === undefined
            ? await ctx.remote.seerfarExpert.start(target, signal)
            : await ctx.remote.seerfarExpert.startFromSelection(target, origin.sessionId, origin.selected, signal)
          if (!result.ok) throw result.error
          if (!result.value) refusal = 'failed'
          return result.value
        },
      })
      return opened ? 'opened' : refusal ?? 'superseded'
    } catch (error) {
      console.warn('Could not start a Seerfar listing task', error)
      return 'failed'
    } finally {
      launching = false
    }
  }

  ctx.effect(() => ctx.locale.register(namespace, expertLocales), 'seerfar expert: dictionaries')
  ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main', key: panelId, locale: namespace, inject: (): ExpertLaunch => ({ startExpert: () => start() }),
  }, ExpertDirectory)), 'seerfar expert: directory')
  ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: panelId, order: 9, locale: namespace, label: () => t('title'),
  }, ExpertsIcon)), 'seerfar expert: sidebar entry')
  ctx.effect(() => ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
    name: 'tool.call.toolview', key: expert.selectionTool, locale: namespace,
    inject: (sessionId): ExpertLaunch => ({ startExpert: selected => selected === undefined ? start() : start({ sessionId, selected }) }),
  }, ExpertShortlistCard)), 'seerfar expert: shortlist actions')
  ctx.effect(() => ctx.sidebarRightTabs.register({
    id: draftTab, kind: draftTab, patterns: [`${addressPrefix}**`], priority: 'builtin',
    canOpen: address => address.startsWith(addressPrefix) && address.length > addressPrefix.length,
    title: () => t('draft'),
  }), 'seerfar expert: draft tab type')
  ctx.effect(() => ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
    name: 'conversation.input.dock', id: draftTab, locale: namespace,
    inject: sessionId => ({ openDraft: () => { ctx.sidebarRight.openResource(`${addressPrefix}${encodeURIComponent(sessionId)}`) } }),
  }, ExpertChecklist)), 'seerfar expert: conversation checklist')
  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
    name: 'sidebar.right.pane.tab', key: draftTab, locale: namespace,
    inject: (sessionId): DraftActions => ({
      saveField: async (revision, edit) => {
        try {
          const result = await ctx.remote.seerfarExpert.save(sessionId, revision, edit)
          if (result.ok) return result.value
          console.warn('Could not save a Seerfar listing field', result.error)
        } catch (error) {
          console.warn('Could not save a Seerfar listing field', error)
        }
        return { status: 'failed' }
      },
    }),
  }, ListingDraftTab)), 'seerfar expert: draft editor')
}
