/** The listing-draft tool through the model tool registry. */
import { Context } from '@deepseek-ai/cordis'
import type { AttachmentId } from '@deepseek-ai/dsh-attachment/types'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { mountAgentLoopTestDependencies, mountAgentLoopTestHarness } from '@deepseek-ai/dsh-agent-loop-testkit'
import { createToolResultMessage, createUserMessage, type ToolCallId } from '@deepseek-ai/dsh-llm'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import ListingExpert from '@deepseek-ai/dsh-seerfar-listing-expert'
import type { ToolExecutionToken } from '@deepseek-ai/dsh-tools'
import { expect, it, onTestFinished } from 'vitest'
import * as ListingTool from '../src/index.ts'

const signal = new AbortController().signal
const toolName = ListingTool.LISTING_TOOL_NAME

async function setup() {
  const ctx = new Context()
  onTestFinished(async () => { await ctx.fiber.dispose() })
  await mountAgentLoopTestDependencies(ctx)
  const harness = await mountAgentLoopTestHarness(ctx)
  await ctx.plugin(ListingExpert)
  await ctx.plugin(ListingTool)
  const create = (id: string) => harness.create(id as SessionId)
  const run = async (agent: Agent, id: string, params: Record<string, unknown>) => {
    const batch = await ctx.tools.execute({
      agent, signal, calls: [{ type: 'tool-call', id: id as ToolCallId, name: toolName, arguments: JSON.stringify(params) }],
    })
    const [first] = batch.results
    if (first === undefined) throw new Error('the tool batch returned no result')
    return first.result
  }
  return { ctx, create, run, service: ctx.seerfarListingExpert }
}

it('discloses the tool only in Sessions that own a listing task', async () => {
  const { ctx, create } = await setup()
  const plain = await create('plain')
  const task = await create('task')
  expect(ctx.tools.get(toolName, plain)).toBeUndefined()
  expect(await ctx.seerfarListingExpert.start(task, signal)).toBe(true)
  expect(ctx.tools.get(toolName, task)?.name).toBe(toolName)
  expect(ctx.tools.get(toolName, plain)).toBeUndefined()
})

it('reads, imports seller evidence, stages copy, and reports a stale revision', async () => {
  const { ctx, create, run, service } = await setup()
  const agent = await create('draft')
  expect(await service.start(agent, signal)).toBe(true)

  const read = await run(agent, 'read-1', { mode: 'read' })
  expect(read.content).toEqual([{ type: 'text', text: JSON.stringify({ status: 'ok', draft: {
    expert: 'wb-listing', revision: 1, reference: null, fields: [],
  }, images: [] }) }])

  const imported = await run(agent, 'import-1', { mode: 'import', revision: 1, fields: [
    { sku: 'SELLER-A', key: 'packageWeight', label: 'Package weight', value: '500', unit: 'g', source: 'supplier.csv row 2' },
  ] })
  expect(imported.isError).toBe(false)
  expect(JSON.parse(imported.content[0]?.type === 'text' ? imported.content[0].text : '')).toMatchObject({
    status: 'saved', draft: { revision: 2, fields: [{ sku: 'SELLER-A', confirmed: false, saved: { value: '500' } }] },
  })

  const stale = await run(agent, 'import-2', { mode: 'import', revision: 1, fields: [
    { sku: 'SELLER-A', key: 'packageWeight', label: 'Package weight', value: '350', unit: 'g', source: 'quote.csv row 4' },
  ] })
  expect(JSON.parse(stale.content[0]?.type === 'text' ? stale.content[0].text : '')).toMatchObject({ status: 'conflict' })

  const suggested = await run(agent, 'suggest-1', { mode: 'suggest', revision: 2, fields: [
    { sku: null, key: 'titleRu', label: 'Russian title', value: 'Контейнер для хранения', unit: '', source: 'model' },
  ] })
  expect(JSON.parse(suggested.content[0]?.type === 'text' ? suggested.content[0].text : '')).toMatchObject({
    status: 'saved', draft: { revision: 3, fields: [
      { sku: 'SELLER-A', key: 'packageWeight', saved: { value: '500' } },
      { sku: null, key: 'titleRu', saved: null, proposed: { value: 'Контейнер для хранения' } },
    ] },
  })
  expect(ctx.sessionProjections.snapshot(agent.session).values.seerfarListing).toMatchObject({ draft: { revision: 3 } })
})

it('reports submitted images, a conflict, an unusable edit, and cancellation', async () => {
  const { ctx, create, run, service } = await setup()
  const agent = await create('draft')
  expect(await service.start(agent, signal)).toBe(true)
  agent.session.append('turn/start', { turn: 1 })
  agent.session.append('step/start', { turn: 1, step: 1 })
  agent.session.append('user/message', createUserMessage({
    content: [{ type: 'image', attachment: { attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1, name: 'detail.png' } }],
    source: { kind: 'user' },
  }), { surfaceOp: 'append' })
  const read = await run(agent, 'read-images', { mode: 'read' })
  expect(JSON.parse(read.content[0]?.type === 'text' ? read.content[0].text : '')).toMatchObject({
    images: [{ id: 'img-1', name: 'detail.png' }],
  })

  const conflict = await run(agent, 'conflict', { mode: 'import', revision: 99, fields: [
    { sku: 'A', key: 'packageWeight', label: 'Package weight', value: '1', unit: 'g', source: 'x' },
  ] })
  expect(JSON.parse(conflict.content[0]?.type === 'text' ? conflict.content[0].text : '')).toMatchObject({ status: 'conflict' })

  const unusable = await run(agent, 'suggest-bad', { mode: 'suggest', revision: 1, fields: [
    { sku: 'A', key: 'packageWeight', label: 'Package weight', value: '1', unit: 'g', source: 'model' },
  ] })
  expect(unusable.isError && unusable.error.info).toMatchObject({ code: 'INVALID_ARGS' })

  const missingRevision = await run(agent, 'no-revision', { mode: 'import', fields: [
    { sku: 'A', key: 'packageWeight', label: 'Package weight', value: '1', unit: 'g', source: 'x' },
  ] })
  expect(missingRevision.isError && missingRevision.error.info).toMatchObject({ code: 'INVALID_ARGS' })

  const cancelled = new AbortController()
  cancelled.abort()
  const aborted = await ctx.tools.execute({
    agent, signal: cancelled.signal,
    calls: [{ type: 'tool-call', id: 'aborted' as ToolCallId, name: toolName, arguments: JSON.stringify({ mode: 'read' }) }],
  })
  expect(aborted.results[0]?.result.isError).toBe(true)
})

it('refuses a direct body call without an owning Agent', async () => {
  const { ctx, create } = await setup()
  await create('plain')
  const definition = ctx.tools.get(toolName)
  if (definition === undefined) throw new Error('the tool is not registered')
  const exec = {
    callId: 'no-agent' as ToolCallId, rootCallId: 'no-agent' as ToolCallId, name: toolName,
    arguments: { mode: 'read' }, signal, token: Symbol('test-execution') as ToolExecutionToken,
    deferContext: () => {}, concludeTurn: () => {},
  }
  await expect(definition.execute({ mode: 'read' }, exec)).rejects.toThrow('needs an active Session')
  const plain = ctx.agents.list()[0]
  if (plain === undefined) throw new Error('the harness created no Agent')
  await expect(definition.execute({ mode: 'read' }, { ...exec, agent: plain }))
    .rejects.toThrow('Open this task from the Seerfar expert directory')
})

it('reports the competitor a task carried over from a selection result', async () => {
  const { create, run, service } = await setup()
  const source = await create('source')
  const selection = 'sel-1' as ToolCallId
  const call = source.session.append('tool/call', {
    turn: 1, step: 1, callId: selection, name: 'seerfar_select_products', arguments: '{}',
  })
  source.session.append('tool/result', { turn: 1, step: 1, message: createToolResultMessage({
    callId: selection, isError: false,
    content: [{ type: 'text', text: JSON.stringify({
      platform: 'wb', source: 'Seerfar', rankingWindow: { start: '2026-05-01', end: '2026-05-31' },
      candidates: [{ sku: '12', title: 'Container' }],
    }) }],
  }) }, { surfaceOp: 'append', sourceEventSeqs: [call.seq] })
  const target = await create('target')
  expect(await service.startFromSelection(target, source.session, { callId: selection, sku: '12' }, signal)).toBe(true)
  const read = await run(target, 'read-reference', { mode: 'read' })
  expect(JSON.parse(read.content[0]?.type === 'text' ? read.content[0].text : '')).toMatchObject({
    draft: { reference: { sku: '12', title: 'Container', source: 'Seerfar', window: '2026-05-01 – 2026-05-31' } },
  })
  expect(await run(source, 'read-source', { mode: 'read' }).then(result => result.isError)).toBe(true)
})

it('offers the tool to Agents that existed before it mounted', async () => {
  const ctx = new Context()
  onTestFinished(async () => { await ctx.fiber.dispose() })
  await mountAgentLoopTestDependencies(ctx)
  const harness = await mountAgentLoopTestHarness(ctx)
  await ctx.plugin(ListingExpert)
  const agent = await harness.create('pre-existing' as SessionId)
  expect(await ctx.seerfarListingExpert.start(agent, signal)).toBe(true)
  expect(ctx.tools.get(toolName, agent)).toBeUndefined()
  await ctx.plugin(ListingTool)
  expect(ctx.tools.get(toolName, agent)?.name).toBe(toolName)
})

it('rejects a malformed field batch and refuses a Session without a task', async () => {
  const { create, run, service } = await setup()
  const agent = await create('draft')
  expect(await service.start(agent, signal)).toBe(true)
  const malformed = await run(agent, 'bad-1', { mode: 'import', revision: 1, fields: [{ sku: 'SELLER-A' }] })
  expect(malformed.isError && malformed.error.info).toMatchObject({ code: 'INVALID_ARGS' })

  const plain = await create('plain')
  const undisclosed = await run(plain, 'read-2', { mode: 'read' })
  expect(undisclosed.isError && undisclosed.error.info).toMatchObject({ code: 'UNKNOWN_TOOL' })
})
