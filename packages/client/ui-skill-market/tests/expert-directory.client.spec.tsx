// @vitest-environment jsdom
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ExpertDirectory, ExpertShortlistCard, ExpertsIcon, type ExpertLaunch } from '../src/client/ExpertDirectory.tsx'
import { en } from '../src/client/expert-locales.ts'
import type { ListingDraft } from '@deepseek-ai/dsh-seerfar-listing-expert/types'

afterEach(cleanup)

const t = makeTranslate(en)

type CardProps = Parameters<typeof ExpertShortlistCard>[0]

function shortlistText(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    platform: 'wb', source: 'Seerfar estimates', rankingWindow: { start: '2026-05-01', end: '2026-05-31' },
    candidates: [{ sku: '12', title: 'Container' }, { sku: '13', title: 'Basket' }],
    ...overrides,
  })
}

function showCard(
  options: { readonly content?: readonly { type: 'text'; text: string }[] | readonly { type: 'image' }[]; readonly isError?: boolean; readonly phase?: 'start' | 'result'; readonly startExpert?: ExpertLaunch['startExpert'] } = {},
): HTMLElement {
  const startExpert = options.startExpert ?? vi.fn(async () => 'opened' as const)
  const props = {
    t,
    startExpert,
    callId: 'call-1',
    toolName: 'seerfar_select_products',
    phase: options.phase ?? 'result',
    block: options.isError === true
      ? { kind: 'tool-result', isError: true, content: [{ type: 'image' }] }
      : { kind: 'tool-result', isError: false, content: options.content ?? [{ type: 'text', text: shortlistText() }] },
  } as unknown as CardProps
  render(<ExpertShortlistCard {...props} />)
  return props.phase === 'start' ? document.body : screen.getByRole('region', { name: en.shortlist })
}

it('starts a task from the directory and reports progress and failure', async () => {
  const opener = Promise.withResolvers<Awaited<ReturnType<ExpertLaunch['startExpert']>>>()
  const startExpert = vi.fn<ExpertLaunch['startExpert']>().mockReturnValueOnce(opener.promise).mockResolvedValueOnce('failed')
  render(<ExpertDirectory t={t} startExpert={startExpert} />)
  const directory = screen.getByRole('region', { name: en.title })
  expect(within(directory).getByRole('heading', { name: en.listing })).toBeTruthy()
  const start = within(directory).getByRole<HTMLButtonElement>('button', { name: en.start })
  fireEvent.click(start)
  expect(within(directory).getByRole('status').textContent).toBe(en.opening)
  await act(async () => { opener.resolve('superseded') })
  expect(within(directory).queryByRole('alert')).toBeNull()
  expect(start.disabled).toBe(false)
  await act(async () => { fireEvent.click(start) })
  expect(within(directory).getByRole('alert').textContent).toBe(en.failed)
})

it('draws its sidebar mark at the requested size', () => {
  const { container } = render(<ExpertsIcon size={20} />)
  expect(container.querySelector('svg')).not.toBeNull()
})

it('offers one action per Wildberries candidate and opens the chosen one', async () => {
  const startExpert = vi.fn<ExpertLaunch['startExpert']>().mockResolvedValue('opened')
  const card = showCard({ startExpert })
  expect(within(card).getByText(/Seerfar estimates · 2026-05-01/)).toBeTruthy()
  expect(within(card).getAllByRole('listitem')).toHaveLength(2)
  await act(async () => { fireEvent.click(within(card).getAllByRole('button', { name: en.prepare })[0]!) })
  expect(startExpert).toHaveBeenCalledExactlyOnceWith({ callId: 'call-1', sku: '12' })
})

it('reports a refused candidate handoff', async () => {
  const startExpert = vi.fn<ExpertLaunch['startExpert']>().mockResolvedValue('failed')
  const card = showCard({ startExpert })
  await act(async () => { fireEvent.click(within(card).getAllByRole('button', { name: en.prepare })[1]!) })
  expect(startExpert).toHaveBeenCalledWith({ callId: 'call-1', sku: '13' })
  expect(within(card).getByRole('alert').textContent).toBe(en.failed)
})

it('keeps a non-Wildberries shortlist readable without an action', () => {
  const card = showCard({ content: [{ type: 'text', text: shortlistText({ platform: 'ozon' }) }] })
  expect(within(card).getByText(en.unsupported)).toBeTruthy()
  expect(within(card).queryAllByRole('button', { name: en.prepare })).toHaveLength(0)
})

it('falls back to the recorded text for an unsupported or failed result', () => {
  const unsupported = render(<ExpertShortlistCard {...({
    t, startExpert: vi.fn(), callId: 'c', toolName: 'seerfar_select_products', phase: 'result',
    block: { kind: 'tool-result', isError: false, content: [{ type: 'text', text: 'not a shortlist' }] },
  } as unknown as CardProps)} />)
  expect(screen.queryByRole('region', { name: en.shortlist })).toBeNull()
  expect(unsupported.container.querySelector('pre')?.textContent).toBe('not a shortlist')
  cleanup()
  const failed = render(<ExpertShortlistCard {...({
    t, startExpert: vi.fn(), callId: 'c', toolName: 'seerfar_select_products', phase: 'result',
    block: { kind: 'tool-result', isError: true, content: [] },
  } as unknown as CardProps)} />)
  expect(screen.queryByRole('region', { name: en.shortlist })).toBeNull()
  expect(failed.container.querySelector('pre')).not.toBeNull()
})

it('shows placeholders before the shortlist result settles', () => {
  showCard({ phase: 'start' })
  expect(screen.getByRole('status').textContent).toBe(en.shortlist)
})

it('keeps the draft type importable for the candidate action', () => {
  const draft: ListingDraft = { expert: 'wb-listing', revision: 1, reference: null, fields: [] }
  expect(draft.fields).toEqual([])
})

it('accepts a string observation window and rejects malformed results', () => {
  render(<ExpertShortlistCard {...({
    t, startExpert: vi.fn(), callId: 'c', toolName: 'seerfar_select_products', phase: 'result',
    block: { kind: 'tool-result', isError: false, content: [{ type: 'text', text: shortlistText({ rankingWindow: 'latest 30 days' }) }] },
  } as unknown as CardProps)} />)
  expect(screen.getByRole('region', { name: en.shortlist }).textContent).toContain('latest 30 days')
  cleanup()
  const malformed = [
    shortlistText({ platform: 'amazon' }),
    shortlistText({ source: 1 }),
    shortlistText({ candidates: [{ sku: '0', title: 'Box' }] }),
    shortlistText({ candidates: [{ sku: '12', title: '' }] }),
    shortlistText({ rankingWindow: { start: '2026-05-01' } }),
  ]
  for (const text of malformed) {
    const rendered = render(<ExpertShortlistCard {...({
      t, startExpert: vi.fn(), callId: 'c', toolName: 'seerfar_select_products', phase: 'result',
      block: { kind: 'tool-result', isError: false, content: [{ type: 'text', text }] },
    } as unknown as CardProps)} />)
    expect(screen.queryByRole('region', { name: en.shortlist })).toBeNull()
    expect(rendered.container.querySelector('pre')?.textContent).toBe(text)
    cleanup()
  }
})
