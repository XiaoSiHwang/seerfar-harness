// @vitest-environment jsdom
/** The section renders the resolved reference, the stored key, and every connection outcome. */

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { bindSnapshotSelector } from '@deepseek-ai/dsh-client-test-runtime'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { SeerfarSection, type SeerfarSectionProps } from '../src/client/SeerfarSection.tsx'
import type { SeerfarKeyState, SeerfarSectionState } from '../src/client/seerfar-section-controller.ts'
import type { SeerfarTargetView } from '@deepseek-ai/dsh-api-seerfar-controller'
import { en } from '../src/client/locales.ts'

afterEach(() => { cleanup() })

const TARGET = { apiKeyEnv: 'SEERFAR_API_KEY', baseUrl: 'https://seerfar.test' }
const CREDITS = { creditLimit: 1_000, creditUsed: 250, freeCreditLimitMonth: 100, freeCreditUsedMonth: 40 }
const STORED_KEY: SeerfarKeyState = { configured: true, source: 'file', masked: 'SEER…1234' }

/** Substitute `{name}` placeholders the way the locale runtime does. */
function copy(key: string, params: Record<string, unknown> = {}): string {
  return (en as Record<string, string>)[key]!.replace(/\{(\w+)\}/g, (_match, name: string) => String(params[name]))
}

/** One rendered state; `null` clears a field the host has not answered yet. */
type SectionView = Omit<Partial<SeerfarSectionState>, 'target' | 'key'> & {
  target?: SeerfarTargetView | null
  key?: SeerfarKeyState | null
}

/** Render one section state and return its actions. */
function view(state: SectionView = {}) {
  const { target = TARGET, key = STORED_KEY, ...rest } = state
  const initial: SeerfarSectionState = {
    ...rest,
    connection: rest.connection ?? { kind: 'idle' },
    writing: rest.writing ?? false,
  }
  if (target !== null) initial.target = target
  if (key !== null) initial.key = key
  const store = createSnapshotStore<SeerfarSectionState>(initial)
  const actions = {
    save: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    probe: vi.fn(async () => {}),
    reload: vi.fn(async () => {}),
  }
  const props: SeerfarSectionProps = {
    ...actions,
    useSnapshot: bindSnapshotSelector(store),
    t: (key, params) => copy(key, params),
  }
  render(<SeerfarSection {...props} />)
  return { ...actions, store }
}

it('reloads once when the page mounts', () => {
  const actions = view()

  expect(actions.reload).toHaveBeenCalledTimes(1)
})

it('states a host read failure and offers a retry', () => {
  const actions = view({ target: null, key: null, failure: 'load' })

  expect(screen.getByText(copy('loadFailed'))).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: copy('retry') }))
  expect(actions.reload).toHaveBeenCalledTimes(2)
})

it('shows nothing but the header before the host answers', () => {
  view({ target: null, key: null })

  expect(screen.queryByText(copy('keySection'))).toBeNull()
})

it('shows the stored key masked, with a removal action', () => {
  const actions = view()

  expect(screen.getByText(copy('keyConfigured'))).toBeTruthy()
  expect(screen.getByText('SEER…1234')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: copy('remove') }))
  expect(actions.remove).toHaveBeenCalledTimes(1)
})

it('marks a missing key and hides the stored row', () => {
  view({ key: { configured: false, source: undefined, masked: undefined } })

  expect(screen.getByText(copy('keyMissing'))).toBeTruthy()
  expect(screen.queryByText(copy('keyStored'))).toBeNull()
})

it('names the environment reference when the key comes from the launch environment', () => {
  view({ key: { configured: true, source: 'env', masked: undefined } })

  expect(screen.getByText(copy('keyFromEnvironment', { ref: TARGET.apiKeyEnv }))).toBeTruthy()
  expect(screen.queryByText(copy('keyStored'))).toBeNull()
})

it('saves the trimmed draft and clears the field', async () => {
  const actions = view()
  const input = screen.getByPlaceholderText(copy('keyPlaceholder')) as HTMLInputElement

  expect(screen.getByRole<HTMLButtonElement>('button', { name: copy('save') }).disabled).toBe(true)
  fireEvent.change(input, { target: { value: '  fresh-key  ' } })
  fireEvent.click(screen.getByRole('button', { name: copy('save') }))

  expect(actions.save).toHaveBeenCalledWith('fresh-key')
  await vi.waitFor(() => { expect(input.value).toBe('') })
})

it('leaves the key untouched when the draft holds only whitespace', () => {
  const actions = view()
  const form = screen.getByRole('button', { name: copy('save') }).closest('form')

  fireEvent.change(screen.getByPlaceholderText(copy('keyPlaceholder')), { target: { value: '   ' } })
  fireEvent.submit(form as HTMLFormElement)

  expect(actions.save).not.toHaveBeenCalled()
})

it('disables both mutations while a write is in flight', () => {
  const actions = view({ writing: true })

  expect(screen.getByRole<HTMLButtonElement>('button', { name: copy('saving') }).disabled).toBe(true)
  expect(screen.getByRole<HTMLButtonElement>('button', { name: copy('removing') }).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: copy('removing') }))
  expect(actions.remove).not.toHaveBeenCalled()
})

it('states a rejected write', () => {
  view({ failure: 'write' })

  expect(screen.getByText(copy('saveFailed'))).toBeTruthy()
})

it('runs the connection test from the button', () => {
  const actions = view()

  fireEvent.click(screen.getByRole('button', { name: copy('test') }))

  expect(actions.probe).toHaveBeenCalledTimes(1)
  expect(screen.getByText(copy('endpoint'))).toBeTruthy()
  expect(screen.getByText(TARGET.baseUrl)).toBeTruthy()
})

it('keeps the test button busy while the probe runs', () => {
  view({ connection: { kind: 'running' } })

  expect(screen.getAllByRole<HTMLButtonElement>('button', { name: copy('testing') }).every(button => button.disabled)).toBe(true)
})

it('reports a probe that found no key', () => {
  view({ connection: { kind: 'missing' } })

  expect(screen.getAllByText(copy('testMissing')).length).toBeGreaterThan(0)
})

it('reports a probe failure with and without a host detail', () => {
  view({ connection: { kind: 'failed', detail: '' } })
  expect(screen.getByText(copy('testFailed'))).toBeTruthy()

  cleanup()
  view({ connection: { kind: 'failed', detail: 'HTTP 401: invalid key' } })
  expect(screen.getByText(`${copy('testFailed')} HTTP 401: invalid key`)).toBeTruthy()
})

it('reports paid credit totals and refreshes them without showing deprecated free credits', () => {
  const actions = view({ connection: { kind: 'quota', credits: CREDITS } })

  expect(screen.getByText(copy('quotaTotal')).nextElementSibling?.textContent).toBe('1,000')
  expect(screen.getByText(copy('quotaUsed')).nextElementSibling?.textContent).toBe('250')
  expect(screen.getByText(copy('quotaRemaining')).nextElementSibling?.textContent).toBe('750')
  expect(screen.queryByText('40')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: copy('quotaRefresh') }))
  expect(actions.probe).toHaveBeenCalledTimes(1)
})

it('disables quota refresh without a key and offers it after a failed request', () => {
  view({ key: { configured: false, source: undefined, masked: undefined } })
  expect(screen.getByRole<HTMLButtonElement>('button', { name: copy('quotaRefresh') }).disabled).toBe(true)
  cleanup()
  const actions = view({ connection: { kind: 'failed', detail: 'offline' } })
  expect(screen.getByText(copy('quotaFailed'))).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: copy('quotaRefresh') }))
  expect(actions.probe).toHaveBeenCalledTimes(1)
})

it('links the vendor documentation in a new tab', () => {
  view()

  const link = screen.getByRole('link', { name: copy('guideLink') })
  expect(link.getAttribute('href')).toBe('http://doc.seerfar.cn')
  expect(link.getAttribute('rel')).toBe('noreferrer')
})
