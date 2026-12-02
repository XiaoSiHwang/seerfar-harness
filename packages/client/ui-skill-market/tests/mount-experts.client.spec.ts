import { Context } from '@deepseek-ai/cordis'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { RemoteError, TestRemote } from '@deepseek-ai/dsh-client-test-runtime'
import { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { FreshSessionOptions } from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { ExpertSelection } from '@deepseek-ai/dsh-seerfar-listing-expert/types'
import { expect, it, onTestFinished, vi } from 'vitest'
import { mountExperts } from '../src/client/mount-experts.ts'

const sessionId = 'expert-session' as Parameters<FreshSessionOptions['canOpen']>[0]
const signal = new AbortController().signal
type Admission = { ok: true; value: boolean } | { ok: false; error: RemoteError }
const opened = (): Admission => ({ ok: true, value: true })

async function setup() {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  await ctx.plugin(SlotRegistry)
  ctx.provide('locale', new LocaleRuntime(ctx))
  type SkillList = { ok: true; value: { skills: { name: string; provider: string; description: string; modelInvocable: boolean }[] } }
    | { ok: false; error: RemoteError }
  const skills = vi.fn(async (): Promise<SkillList> => ({ ok: true, value: { skills: [
    { name: 'wb-listing-expert', provider: 'seerfar-built-in', description: 'Listing', modelInvocable: true },
  ] } }))
  const start = vi.fn(async (): Promise<Admission> => opened())
  const startFromSelection = vi.fn(async (): Promise<Admission> => opened())
  const save = vi.fn(async (): Promise<{ ok: true; value: { status: 'saved'; revision: number } } | { ok: false; error: RemoteError }> => (
    { ok: true, value: { status: 'saved', revision: 3 } }))
  new TestRemote(ctx, {
    skills: { list: skills },
    seerfarExpert: { start, startFromSelection, save },
  })
  const startFreshSession = vi.fn(async (options: FreshSessionOptions) => options.canOpen(sessionId, signal))
  const openResource = vi.fn()
  ctx.provide('uiWorkspace', { startFreshSession } as never)
  ctx.provide('sidebarRight', { openResource } as never)
  const tabs: { definition?: { title: () => string; canOpen: (address: string) => boolean } } = {}
  ctx.provide('sidebarRightTabs', {
    register: (definition: { title: () => string; canOpen: (address: string) => boolean }) => {
      tabs.definition = definition
      return () => {}
    },
  } as never)
  await ctx.plugin({ inject: ['slots', 'locale', 'remote', 'remote.skills', 'uiWorkspace', 'remote.seerfarExpert', 'sidebarRight', 'sidebarRightTabs'], apply: mountExperts })
  ctx.slots.register({ name: 'root', children: {
    main: { kind: 'keyed', scope: 'root' },
    'sidebar.panellist': { kind: 'list', scope: 'root' },
    'tool.call.toolview': { kind: 'keyed', scope: 'session' },
    'conversation.input.dock': { kind: 'list', scope: 'session' },
    'sidebar.right.pane.tab': { kind: 'keyed', scope: 'session' },
  } } as never, () => null)
  return { ctx, skills, start, startFromSelection, save, startFreshSession, openResource, tabs }
}

it('registers the expert directory, its sidebar mark, and the session surfaces', async () => {
  const { ctx } = await setup()
  expect(ctx.slots.entries('main').some(entry => entry.options.key === 'seerfar-experts')).toBe(true)
  expect(ctx.slots.entries('sidebar.panellist').some(entry => entry.options.id === 'seerfar-experts')).toBe(true)
  expect(ctx.slots.entries('tool.call.toolview').some(entry => entry.options.key === 'seerfar_select_products')).toBe(true)
  expect(ctx.slots.entries('conversation.input.dock').some(entry => entry.options.id === 'seerfar-listing-draft')).toBe(true)
  expect(ctx.slots.entries('sidebar.right.pane.tab').some(entry => entry.options.key === 'seerfar-listing-draft')).toBe(true)
})

it('opens a task from the directory after confirming the skill and the Host admission', async () => {
  const { ctx, skills, start, startFromSelection } = await setup()
  const face = ctx.slots.entries('main').find(entry => entry.options.key === 'seerfar-experts')?.inject?.() as {
    startExpert: () => Promise<string>
  }
  expect(await face.startExpert()).toBe('opened')
  expect(skills).toHaveBeenCalledWith({ sessionId }, signal)
  expect(start).toHaveBeenCalledWith(sessionId, signal)
  expect(startFromSelection).not.toHaveBeenCalled()
})

it('carries the chosen candidate from the shortlist action', async () => {
  const { ctx, startFromSelection } = await setup()
  const inject = ctx.slots.entries('tool.call.toolview').find(entry => entry.options.key === 'seerfar_select_products')?.inject as unknown as
    (sessionId: string) => { startExpert: (selection?: ExpertSelection) => Promise<string> }
  const face = inject('source-session')
  const selection = { callId: 'call-1' as ExpertSelection['callId'], sku: '12' }
  expect(await face.startExpert(selection)).toBe('opened')
  expect(startFromSelection).toHaveBeenCalledWith(sessionId, 'source-session', selection, signal)
})

it('refuses while another launch runs and reports a failed start', async () => {
  const { ctx, startFreshSession, start } = await setup()
  const face = ctx.slots.entries('main').find(entry => entry.options.key === 'seerfar-experts')?.inject?.() as {
    startExpert: () => Promise<string>
  }
  const pending = Promise.withResolvers<boolean>()
  startFreshSession.mockReturnValueOnce(pending.promise)
  const first = face.startExpert()
  expect(await face.startExpert()).toBe('superseded')
  pending.resolve(false)
  expect(await first).toBe('superseded')

  startFreshSession.mockResolvedValueOnce(false)
  expect(await face.startExpert()).toBe('superseded')
  start.mockResolvedValueOnce({ ok: false, error: new RemoteError('gateway/internal', 'Unavailable', {}) })
  expect(await face.startExpert()).toBe('failed')
  start.mockRejectedValueOnce(new RemoteError('gateway/internal', 'Unavailable', {}))
  expect(await face.startExpert()).toBe('failed')
  startFreshSession.mockRejectedValueOnce(new Error('workspace unavailable'))
  expect(await face.startExpert()).toBe('failed')
})

it('refuses when the effective skill comes from a workspace provider or fails to load', async () => {
  const { ctx, skills } = await setup()
  const face = ctx.slots.entries('main').find(entry => entry.options.key === 'seerfar-experts')?.inject?.() as {
    startExpert: () => Promise<string>
  }
  skills.mockResolvedValueOnce({ ok: true, value: { skills: [
    { name: 'wb-listing-expert', provider: 'workspace', description: 'Local', modelInvocable: true },
  ] } })
  expect(await face.startExpert()).toBe('failed')
  skills.mockResolvedValueOnce({ ok: false, error: new RemoteError('gateway/internal', 'Unavailable', {}) })
  expect(await face.startExpert()).toBe('failed')
})

it('opens the saved draft in the right sidebar and saves one field version', async () => {
  const { ctx, openResource, save } = await setup()
  const checklist = ctx.slots.entries('conversation.input.dock').find(entry => entry.options.id === 'seerfar-listing-draft')?.inject as unknown as
    (sessionId: string) => { openDraft: () => void }
  checklist('session-a').openDraft()
  expect(openResource).toHaveBeenCalledWith('dsh-resource://seerfar-listing/session-a')

  const tab = ctx.slots.entries('sidebar.right.pane.tab').find(entry => entry.options.key === 'seerfar-listing-draft')?.inject as unknown as
    (sessionId: string) => { saveField: (revision: number, edit: never) => Promise<{ status: string }> }
  const edit = { sku: 'A', key: 'packageWeight', action: 'set', label: 'Package weight', value: '500', unit: 'g' }
  expect(await tab('session-a').saveField(2, edit as never)).toEqual({ status: 'saved', revision: 3 })
  expect(save).toHaveBeenCalledWith('session-a', 2, edit)
})

it('reports a refused and a thrown save as a visible failure', async () => {
  const { ctx, save } = await setup()
  const tab = ctx.slots.entries('sidebar.right.pane.tab').find(entry => entry.options.key === 'seerfar-listing-draft')?.inject as unknown as
    (sessionId: string) => { saveField: (revision: number, edit: never) => Promise<{ status: string }> }
  const edit = { sku: 'A', key: 'packageWeight', action: 'set', label: 'Package weight', value: '500', unit: 'g' }
  save.mockResolvedValueOnce({ ok: false, error: new RemoteError('gateway/internal', 'Unavailable', {}) })
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
  onTestFinished(() => { log.mockRestore() })
  expect(await tab('session-a').saveField(2, edit as never)).toEqual({ status: 'failed' })
  save.mockRejectedValueOnce(new Error('carrier stopped'))
  expect(await tab('session-a').saveField(2, edit as never)).toEqual({ status: 'failed' })
})

it('labels the sidebar entry and describes its draft tab type', async () => {
  const { ctx, tabs } = await setup()
  const entry = ctx.slots.entries('sidebar.panellist').find(item => item.options.id === 'seerfar-experts')
  const label = entry?.options.label as unknown as (() => string) | undefined
  expect(label?.()).toBe('Experts')
  expect(tabs.definition?.title()).toBe('Listing draft')
  expect(tabs.definition?.canOpen('dsh-resource://seerfar-listing/session-a')).toBe(true)
  expect(tabs.definition?.canOpen('dsh-resource://seerfar-listing/')).toBe(false)
  expect(tabs.definition?.canOpen('dsh-resource://plan/session-a/call-1')).toBe(false)
})

it('opens the directory from the shortlist card when no candidate is chosen', async () => {
  const { ctx, start } = await setup()
  const inject = ctx.slots.entries('tool.call.toolview').find(entry => entry.options.key === 'seerfar_select_products')?.inject as unknown as
    (sessionId: string) => { startExpert: (selection?: ExpertSelection) => Promise<string> }
  expect(await inject('source-session').startExpert()).toBe('opened')
  expect(start).toHaveBeenCalledWith(sessionId, signal)
})

it('reports a refused candidate admission', async () => {
  const { ctx, startFromSelection } = await setup()
  startFromSelection.mockResolvedValueOnce({ ok: true, value: false })
  const inject = ctx.slots.entries('tool.call.toolview').find(entry => entry.options.key === 'seerfar_select_products')?.inject as unknown as
    (sessionId: string) => { startExpert: (selection?: ExpertSelection) => Promise<string> }
  const selection = { callId: 'call-2' as ExpertSelection['callId'], sku: '99' }
  expect(await inject('source-session').startExpert(selection)).toBe('failed')
})
