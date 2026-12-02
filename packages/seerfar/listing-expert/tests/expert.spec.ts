/** Listing expert startup, evidence merging, and recovery over live Sessions. */
import { Context } from '@deepseek-ai/cordis'
import type { AttachmentId } from '@deepseek-ai/dsh-attachment/types'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { mountAgentLoopTestDependencies, mountAgentLoopTestHarness } from '@deepseek-ai/dsh-agent-loop-testkit'
import { createToolResultMessage, createUserMessage, type ToolCallId } from '@deepseek-ai/dsh-llm'
import type { SessionEvent, SessionId } from '@deepseek-ai/dsh-session/types'
import TypertRegistry from '@deepseek-ai/dsh-typert-registry'
import { expect, it, onTestFinished } from 'vitest'
import ListingExpert from '../src/index.ts'

const signal = new AbortController().signal
const selection = 'selection-1' as ToolCallId

async function setup() {
  const ctx = new Context()
  onTestFinished(async () => { await ctx.fiber.dispose() })
  await ctx.plugin(TypertRegistry)
  await mountAgentLoopTestDependencies(ctx)
  const harness = await mountAgentLoopTestHarness(ctx)
  await ctx.plugin(ListingExpert)
  const service = ctx.get('seerfarListingExpert')
  if (service === undefined) throw new Error('The listing expert service did not activate.')
  return {
    ctx, service, create: (id: string) => harness.create(id as SessionId),
    view: (agent: Agent) => ctx.sessionProjections.snapshot(agent.session).values.seerfarListing,
  }
}

function seedSelection(agent: Agent, platform: 'wb' | 'ozon'): void {
  const data = JSON.stringify({ platform, source: 'Seerfar', rankingWindow: { start: '2026-05-01', end: '2026-05-31' },
    candidates: [{ sku: '12', title: 'Container' }, { sku: '13', title: 'Other item' }] })
  const call = agent.session.append('tool/call', { turn: 1, step: 1, callId: selection, name: 'seerfar_select_products', arguments: '{}' })
  agent.session.append('tool/result', { turn: 1, step: 1, message: createToolResultMessage({
    callId: selection, isError: false, content: [{ type: 'text', text: data }],
  }) }, { surfaceOp: 'append', sourceEventSeqs: [call.seq] })
}

it('copies one recorded Wildberries candidate into a fresh task and leaves unrelated Agents alone', async () => {
  const { ctx, service, create, view } = await setup()
  const source = await create('source')
  const ozon = await create('ozon')
  const target = await create('target')
  seedSelection(source, 'wb')
  seedSelection(ozon, 'ozon')
  expect(await service.startFromSelection(target, target.session, { callId: selection, sku: '12' }, signal)).toBe(false)
  expect(await service.startFromSelection(target, ozon.session, { callId: selection, sku: '12' }, signal)).toBe(false)
  expect(await service.startFromSelection(target, source.session, { callId: selection, sku: '99' }, signal)).toBe(false)
  expect(await service.startFromSelection(target, source.session, { callId: 'unknown-call' as ToolCallId, sku: '12' }, signal)).toBe(false)
  expect(await service.startFromSelection(target, source.session, { callId: selection, sku: '12' }, signal)).toBe(true)
  expect(await service.start(target, signal)).toBe(false)
  expect(view(target)).toEqual({ draft: { expert: 'wb-listing', revision: 1,
    reference: { sessionId: source.id, callId: selection, sku: '12', title: 'Container', source: 'Seerfar', window: '2026-05-01 – 2026-05-31' },
    fields: [] }, images: [] })
  expect(ctx.agents.turnBoundaryOf(target.session).lastTurn).toBe(0)
})

it('refuses a second task, a late admission, and a read outside a task', async () => {
  const { service, create } = await setup()
  const agent = await create('late')
  agent.session.append('turn/start', { turn: 1 })
  expect(await service.start(agent, signal)).toBe(false)
  expect(() => service.read(agent)).toThrow('Open this task from the Seerfar expert directory')

  const task = await create('task')
  expect(await service.start(task, signal)).toBe(true)
  expect(service.viewOf(task.session)).not.toBeNull()
  const aborted = new AbortController()
  aborted.abort()
  await expect(service.start(await create('aborted'), aborted.signal)).rejects.toThrow()
})

it('validates image references against the images the Session submitted', async () => {
  const { service, create, view } = await setup()
  const agent = await create('images')
  expect(await service.start(agent, signal)).toBe(true)
  agent.session.append('turn/start', { turn: 1 })
  agent.session.append('step/start', { turn: 1, step: 1 })
  agent.session.append('user/message', createUserMessage({
    content: [{ type: 'image', attachment: { attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 } }],
    source: { kind: 'user' },
  }), { surfaceOp: 'append' })
  expect(service.merge(agent, 1, 'import', [
    { sku: 'A', key: 'images', label: 'Product images', value: 'missing', unit: '', source: 'sheet 1' },
  ])).toEqual({ status: 'invalid' })
  expect(service.merge(agent, 1, 'import', [
    { sku: 'A', key: 'images', label: 'Product images', value: 'img-1', unit: '', source: 'sheet 1' },
  ]).status).toBe('saved')
  expect(service.read(agent).images).toEqual([{ id: 'img-1', name: null }])
  expect(service.merge(agent, 2, 'suggest', [
    { sku: 'A', key: 'titleRu', label: 'Russian title', value: 'Контейнер', unit: '', source: 'model' },
  ]).status).toBe('saved')
  expect(await service.save(agent, 3, {
    sku: 'A', key: 'images', action: 'set', label: 'Product images', value: 'missing', unit: '',
  })).toEqual({ status: 'invalid' })
  expect(view(agent)?.draft.fields.find(field => field.key === 'titleRu')?.proposed).toBeDefined()
})

it('reports an unavailable draft and an unusable operator edit', async () => {
  const { service, create } = await setup()
  const plain = await create('plain')
  const edit = { sku: 'A', key: 'packageWeight', action: 'set', label: 'Package weight', value: '1', unit: 'g' } as const
  expect(await service.save(plain, 1, edit)).toEqual({ status: 'unavailable' })
  const task = await create('task')
  expect(await service.start(task, signal)).toBe(true)
  expect(await service.save(task, 1, { ...edit, key: 'Not A Key' })).toEqual({ status: 'invalid' })
})

it('preserves confirmed fields, stages conflicts, and restores the draft in a fresh projection', async () => {
  const { ctx, service, create, view } = await setup()
  const agent = await create('draft')
  const seed: SessionEvent[] = []
  ctx.on('session/event', (session, event) => { if (session === agent.session) seed.push(event) }, { global: true })
  expect(await service.start(agent, signal)).toBe(true)
  const edit = { action: 'set', sku: 'SELLER-A', key: 'packageWeight', label: 'Package weight', value: '500', unit: 'g' } as const
  expect(await service.save(agent, 1, edit)).toEqual({ status: 'saved', revision: 2 })
  expect(await service.save(agent, 1, { ...edit, value: '350' })).toEqual({ status: 'conflict', revision: 2 })
  const merged = service.merge(agent, 2, 'import', [
    { sku: 'SELLER-A', key: 'packageWeight', label: 'Package weight', value: '350', unit: 'g', source: 'supplier.csv row 2' },
    { sku: 'SELLER-B', key: 'packageWeight', label: 'Package weight', value: '450', unit: 'g', source: 'supplier.csv row 3' },
  ])
  expect(merged.status).toBe('saved')
  expect(service.merge(agent, 2, 'import', [
    { sku: 'SELLER-A', key: 'packageWeight', label: 'Package weight', value: '1', unit: 'g', source: 'stale.csv' },
  ])).toEqual({ status: 'conflict' })
  expect(service.merge(agent, 3, 'import', [
    { sku: 'SELLER-A', key: 'titleRu', label: 'Russian title', value: 'Контейнер', unit: '', source: 'model' },
  ])).toEqual({ status: 'invalid' })
  expect(service.merge(agent, 3, 'suggest', [
    { sku: 'SELLER-A', key: 'packageWeight', label: 'Package weight', value: '1', unit: 'g', source: 'model' },
  ])).toEqual({ status: 'invalid' })
  expect(view(agent)?.draft).toMatchObject({ revision: 3, fields: [
    { sku: 'SELLER-A', confirmed: true, saved: { value: '500' }, proposed: { value: '350', source: 'supplier.csv row 2' } },
    { sku: 'SELLER-B', confirmed: false, saved: { value: '450' }, proposed: null },
  ] })
  expect(await service.save(agent, 3, { sku: 'SELLER-A', key: 'packageWeight', action: 'accept' })).toEqual({ status: 'saved', revision: 4 })
  const restored = ctx.sessions.create('restored' as SessionId, { seed })
  expect(ctx.sessionProjections.snapshot(restored).values.seerfarListing).toEqual(view(agent))
})
