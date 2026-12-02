/** The listing projection folds drafts, recorded shortlists, and submitted images. */
import { expect, it } from 'vitest'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { AttachmentId } from '@deepseek-ai/dsh-attachment/types'
import { createUserMessage, createToolResultMessage, type ToolCallId } from '@deepseek-ai/dsh-llm'
import { expertProjection } from '../src/expert-projection.ts'
import type { ListingDraft } from '../src/types.ts'

const callId = 'call-1' as ToolCallId
const draft: ListingDraft = { expert: 'wb-listing', revision: 1, reference: null, fields: [] }
const shortlist = { platform: 'wb', source: 'Seerfar', rankingWindow: '2026-05', candidates: [{ sku: '12', title: 'Box' }] }

function event(type: string, data: unknown) {
  return { type, data, seq: 0, time: 0 } as never
}

function result(id: ToolCallId, text: string, isError = false) {
  return event('tool/result', { turn: 1, step: 1, message: createToolResultMessage({
    callId: id, isError, content: [{ type: 'text', text }],
  }) })
}

const initial = expertProjection.init()

it('starts empty and ignores events owned by other subsystems', () => {
  expect(initial).toEqual({ view: null, pending: [], shortlists: {}, turnsStarted: 0 })
  expect(expertProjection.apply(initial, event('session/title', { title: 'x' }))).toBe(initial)
  expect(expertProjection.apply(initial, event('session/engaged', { reason: 'operator-work' }))).toBe(initial)
})

it('counts opened turns and stops admitting a task afterwards', () => {
  const once = expertProjection.apply(initial, event('turn/start', { turn: 1 }))
  expect(once.turnsStarted).toBe(1)
})

it('keeps the latest draft revision and its submitted images', () => {
  const withDraft = expertProjection.apply(initial, event('seerfar/listing-draft', { draft }))
  expect(expertProjection.wire?.view(withDraft)).toEqual({ draft, images: [] })
  const withImage = expertProjection.apply(withDraft, event('user/message', createUserMessage({
    content: [{ type: 'image', attachment: { attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 } }],
    source: { kind: 'user' },
  })))
  expect(expertProjection.wire?.view(withImage)).toEqual({ draft, images: [
    { attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 },
  ] })
  expect(expertProjection.apply(withImage, event('user/message', createUserMessage({
    content: [{ type: 'image', attachment: { attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 } }],
    source: { kind: 'user' },
  })))).toBe(withImage)
  expect(expertProjection.apply(withImage, event('user/message', createUserMessage({
    content: [{ type: 'text', text: 'no image' }], source: { kind: 'user' },
  })))).toBe(withImage)
  expect(expertProjection.apply(initial, event('user/message', createUserMessage({
    content: [{ type: 'image', attachment: { attachmentId: brandString<AttachmentId>('img-2'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 } }],
    source: { kind: 'user' },
  })))).toBe(initial)
  const named = expertProjection.apply(withDraft, event('user/message', createUserMessage({
    content: [{ type: 'image', attachment: {
      attachmentId: brandString<AttachmentId>('img-3'), mediaType: 'image/jpeg', bytes: 2, width: 4, height: 2,
      name: 'detail.jpg', originalDimensions: { width: 8, height: 4 },
    } }],
    source: { kind: 'user' },
  })))
  expect(expertProjection.wire?.view(named)?.images).toContainEqual({
    attachmentId: brandString<AttachmentId>('img-3'), mediaType: 'image/jpeg', bytes: 2, width: 4, height: 2,
    name: 'detail.jpg', originalDimensions: { width: 8, height: 4 },
  })
})

it('treats a non-text result body as unusable', () => {
  const pending = expertProjection.apply(initial, event('tool/call', {
    turn: 1, step: 1, callId, name: 'seerfar_select_products', arguments: '{}',
  }))
  const state = expertProjection.apply(pending, event('tool/result', { turn: 1, step: 1, message: createToolResultMessage({
    callId, isError: false, content: [{ type: 'image', attachment: { attachmentId: brandString<AttachmentId>('img'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 } }],
  }) }))
  expect(state.pending).toEqual([])
  expect(state.shortlists).toEqual({})
})

it('restores a checkpoint with and without the optional image fields', () => {
  const image = { attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 }
  const withOptional = expertProjection.stateSchema.parse({
    view: { draft, images: [{ ...image, name: 'front.png', originalDimensions: { width: 2, height: 2 } }] },
    pending: [], shortlists: {}, turnsStarted: 0,
  })
  expect(expertProjection.wire?.view(withOptional)?.images[0]).toEqual({
    ...image, name: 'front.png', originalDimensions: { width: 2, height: 2 },
  })
  const plain = expertProjection.stateSchema.parse({
    view: { draft, images: [image] }, pending: [], shortlists: {}, turnsStarted: 0,
  })
  expect(expertProjection.wire?.view(plain)?.images[0]).toEqual(image)
})

it('records a shortlist result for the call that requested it', () => {
  const pending = expertProjection.apply(initial, event('tool/call', {
    turn: 1, step: 1, callId, name: 'seerfar_select_products', arguments: '{}',
  }))
  expect(pending.pending).toEqual([callId])
  const done = expertProjection.apply(pending, result(callId, JSON.stringify(shortlist)))
  expect(done.pending).toEqual([])
  expect(done.shortlists[callId]).toEqual({ platform: 'wb', source: 'Seerfar', window: '2026-05', candidates: shortlist.candidates })
  expect(expertProjection.apply(done, result(callId, JSON.stringify(shortlist)))).toBe(done)
  expect(expertProjection.apply(initial, event('tool/call', {
    turn: 1, step: 1, callId, name: 'other_tool', arguments: '{}',
  }))).toBe(initial)
})

it('drops unusable results without losing the request list', () => {
  const pending = expertProjection.apply(initial, event('tool/call', {
    turn: 1, step: 1, callId, name: 'seerfar_select_products', arguments: '{}',
  }))
  for (const text of ['not json', JSON.stringify({ platform: 'wb' }), JSON.stringify({ ...shortlist, platform: 'ozon', candidates: [{ sku: 0 }] })]) {
    const state = expertProjection.apply(pending, result(callId, text))
    expect(state.pending).toEqual([])
    expect(state.shortlists).toEqual({})
  }
  expect(expertProjection.apply(pending, result(callId, JSON.stringify(shortlist), true)).shortlists).toEqual({})
  const windowed = expertProjection.apply(pending, result(callId, JSON.stringify({
    ...shortlist, rankingWindow: { start: '2026-05-01', end: '2026-05-31' },
  })))
  expect(windowed.shortlists[callId]?.window).toBe('2026-05-01 – 2026-05-31')
})

it('records a shortlist dispatched from a PTC program', () => {
  const done = expertProjection.apply(initial, event('tool/ptc-dispatch', {
    rootCallId: callId, parentCallId: callId, subCallId: 'sub-1', name: 'seerfar_select_products',
    arguments: {}, isError: false, content: [{ type: 'text', text: JSON.stringify(shortlist) }],
  }))
  expect(done.shortlists['sub-1']).toBeDefined()
  const unusable = expertProjection.apply(initial, event('tool/ptc-dispatch', {
    rootCallId: callId, parentCallId: callId, subCallId: 'sub-3', name: 'seerfar_select_products',
    arguments: {}, isError: false, content: [{ type: 'text', text: 'not json' }],
  }))
  expect(unusable).toBe(initial)
  const other = expertProjection.apply(initial, event('tool/ptc-dispatch', {
    rootCallId: callId, parentCallId: callId, subCallId: 'sub-4', name: 'other_tool',
    arguments: {}, isError: false, content: [],
  }))
  expect(other).toBe(initial)
  const failed = expertProjection.apply(initial, event('tool/ptc-dispatch', {
    rootCallId: callId, parentCallId: callId, subCallId: 'sub-2', name: 'seerfar_select_products',
    arguments: {}, isError: true, content: [],
  }))
  expect(failed).toBe(initial)
})
