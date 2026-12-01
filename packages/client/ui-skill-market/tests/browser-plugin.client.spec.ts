import { Context } from '@deepseek-ai/cordis'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { RemoteError, TestRemote } from '@deepseek-ai/dsh-client-test-runtime'
import { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { FreshSessionOptions } from '@deepseek-ai/dsh-client-ui-workspace/client'
import { expect, it, onTestFinished, vi } from 'vitest'
import { apply, inject } from '../src/client/index.ts'
import type { SkillMarketInjected } from '../src/client/SkillMarketPage.tsx'
import { apply as applyHost } from '../src/index.ts'

const marketSkill = { id: 'ozon-local', platform: 'ozon' } as const

it('registers its panel and checks the effective skill before opening a draft', async () => {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  await ctx.plugin(SlotRegistry).await()
  const locale = new LocaleRuntime(ctx)
  ctx.provide('locale', locale)
  const list = vi.fn<typeof ctx.remote.skills.list>()
  new TestRemote(ctx, { skills: { list } })
  const signal = new AbortController().signal
  const sessionId = 'fresh-market-session' as Parameters<FreshSessionOptions['canOpen']>[0]
  const startFreshSession = vi.fn(async (options: FreshSessionOptions) => options.canOpen(sessionId, signal))
  ctx.provide('uiWorkspace', { startFreshSession } as never)
  await ctx.plugin({ apply: applyHost }).await()
  await ctx.plugin({ inject: [...inject], apply }).await()
  const Empty = () => null
  ctx.slots.register({ name: 'root', children: {
    main: { kind: 'keyed', scope: 'root' },
    'sidebar.panellist': { kind: 'list', scope: 'root' },
  } } as never, Empty)
  const panel = ctx.slots.entries('main').find(entry => entry.options.key === 'skill-market')
  const menu = ctx.slots.entries('sidebar.panellist').find(entry => entry.options.id === 'skill-market')
  expect(menu?.options.id).toBe('skill-market')
  if (typeof menu?.options.label !== 'function') throw new Error('Marketplace sidebar label is missing')
  locale.setLocale('en')
  expect(menu.options.label()).toBe('Skill marketplace')
  locale.setLocale('zh')
  expect(menu.options.label()).toBe('技能市场')
  const face = panel?.inject?.() as (Record<string, unknown> & SkillMarketInjected) | undefined
  if (face === undefined) throw new Error('Marketplace page action is missing')
  const { onUseSkill } = face
  const question = 'Ozon 本土店在选择 FBO 或 FBS 时，要核对哪些条件？'

  for (const provider of ['seerfar-built-in', 'seerfar-kb', 'workspace']) {
    list.mockResolvedValueOnce({ ok: true, value: { skills: [{
      name: marketSkill.id, provider, description: 'Local seller instructions', modelInvocable: true,
    }] } })
    expect(await onUseSkill(marketSkill, question)).toBe(provider === 'workspace' ? 'shadowed' : 'opened')
  }
  list.mockResolvedValueOnce({ ok: true, value: { skills: [] } })
  expect(await onUseSkill(marketSkill)).toBe('unavailable')
  startFreshSession.mockResolvedValueOnce(false)
  expect(await onUseSkill(marketSkill)).toBe('superseded')
  list.mockResolvedValueOnce({ ok: false, error: new RemoteError('gateway/internal', 'Unavailable', {}) })
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
  onTestFinished(() => { log.mockRestore() })
  expect(await onUseSkill(marketSkill)).toBe('failed')
  expect(list).toHaveBeenCalledWith({ sessionId }, signal)
  expect(startFreshSession.mock.calls.map(([options]) => options.prompt)).toEqual([
    ...Array.from({ length: 3 }, () => `/ozon-local ${question}`),
    ...Array.from({ length: 3 }, () => '/ozon-local '),
  ])
})
