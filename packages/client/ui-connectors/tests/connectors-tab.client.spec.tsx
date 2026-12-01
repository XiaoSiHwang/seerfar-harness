// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { bindSnapshotSelector } from '@deepseek-ai/dsh-client-test-runtime'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ConnectorAccountsState } from '@deepseek-ai/dsh-client-ui-connector-account/client'
import type { ConnectorAccountEntry } from '@deepseek-ai/dsh-client-ui-connector-account/types'
import { ConnectorsTab, type ConnectorsActionOwnerProps, type ConnectorsTabProps } from '../src/client/ConnectorsTab.tsx'
import type { ConnectorsState } from '../src/client/connectors-store.ts'
import { en, type ConnectorsLocaleKey } from '../src/client/locales.ts'

afterEach(cleanup)

const t = ((key: ConnectorsLocaleKey, params?: Record<string, string>): string =>
  Object.entries(params ?? {}).reduce<string>((text, [name, value]) => text.replaceAll(`{${name}}`, value), en[key])) as ConnectorsTabProps['t']

type TabState = Pick<ConnectorsState, 'status' | 'connectors'> & Partial<ConnectorsState>

function renderTab(state: TabState, version: string | undefined = '1.2.3') {
  const full = (next: TabState): ConnectorsState => ({ busy: [], failed: null, ...next })
  const store = createSnapshotStore<ConnectorsState>(full(state))
  const accounts = createSnapshotStore<ConnectorAccountsState>({ accounts: new Map(), linked: true, notice: undefined })
  const renderSlot = vi.fn((name: string, owner: ConnectorsActionOwnerProps) => name === 'connectors.actions'
    ? <button type="button" onClick={() => { owner.setView({ kind: 'list' }) }}>manage</button> : null)
  const actions = {
    ensure: vi.fn(), retry: vi.fn(), install: vi.fn(), openPackage: vi.fn(), setEnabled: vi.fn(), renderSlot,
    tryPrompt: vi.fn(async () => true), renderFactorySlot: vi.fn(() => null),
  }
  const props = {
    t, version, ...actions, useConnectors: bindSnapshotSelector(store), useCatalogAccounts: bindSnapshotSelector(accounts),
  } as ConnectorsTabProps
  render(<ConnectorsTab {...props} />)
  const set = (next: TabState): void => { act(() => { store.set(full(next)) }) }
  const setAccount = (entry: ConnectorAccountEntry): void => {
    act(() => { accounts.set({ ...accounts.getSnapshot(), accounts: new Map([[entry.key, entry]]) }) })
  }
  return { actions, set, setAccount }
}

const row = (id: string): HTMLElement => document.querySelector(`[data-connector="${id}"]`) as HTMLElement

it('searches the official connector catalog and opens MCP management on request', () => {
  const { actions } = renderTab({ status: 'loading', connectors: {} })
  expect(actions.ensure).toHaveBeenCalledOnce()
  expect(actions.renderSlot.mock.calls.every(([name]) => name === 'connectors.actions')).toBe(true)
  expect([...document.querySelectorAll('[data-connector]')].map(item => item.getAttribute('data-connector')))
    .toEqual(['feishu', 'wecom', 'dingtalk', 'tencent-meeting', 'notion', 'tencent-docs', 'linear'])
  expect(new Set([...document.querySelectorAll('[data-connector] img')].map(img => img.getAttribute('src'))).size).toBe(7)
  const search = screen.getByRole('searchbox', { name: en['catalog.search'] })
  fireEvent.change(search, { target: { value: 'LiNeAr' } })
  expect(document.querySelectorAll('[data-connector]')).toHaveLength(1)
  expect(row('linear')).toBeTruthy()
  fireEvent.change(search, { target: { value: 'no service named this' } })
  expect(screen.getByText(en['catalog.noResults'])).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'manage' }))
  expect(actions.renderSlot).toHaveBeenLastCalledWith('connectors.custom', expect.objectContaining({ view: { kind: 'list' } }))
})

it('opens a missing connector’s details before passing its pinned package to the installer', () => {
  const { actions } = renderTab({ status: 'ready', connectors: { '@deepseek-ai/dsh-linear': 'missing' } })
  fireEvent.click(within(row('linear')).getByRole('button', { name: 'Install Linear' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Linear' }))
  expect(actions.install).not.toHaveBeenCalled()
  fireEvent.click(dialog.getByRole('button', { name: en.install }))
  expect(actions.install).toHaveBeenCalledExactlyOnceWith({ spec: '@deepseek-ai/dsh-linear@1.2.3', title: 'Linear', version: '1.2.3' })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('opens an installed connector and enables it from the details', () => {
  const packageName = '@deepseek-ai/dsh-notion'
  const connectors = { [packageName]: 'installed' } as const
  const { actions, set } = renderTab({ status: 'ready', connectors })
  fireEvent.click(within(row('notion')).getByRole('button', { name: 'Open Notion' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Notion' }))
  fireEvent.click(dialog.getByRole('button', { name: en['catalog.enable'] }))
  expect(actions.setEnabled).toHaveBeenCalledExactlyOnceWith(packageName, true)
  set({ status: 'ready', connectors, busy: [packageName] })
  expect(dialog.getByRole('button', { name: en['catalog.enable'] })).toHaveProperty('disabled', true)
  set({ status: 'ready', connectors, failed: packageName })
  expect(dialog.getByRole('alert').textContent).toBe('Couldn’t switch Notion on or off.')
  fireEvent.click(dialog.getByRole('button', { name: en.managePlugin }))
  expect(actions.openPackage).toHaveBeenCalledExactlyOnceWith(packageName)
})

it('uses the first or selected example only while the connector is connected', async () => {
  const packageName = '@deepseek-ai/dsh-notion'
  const { actions, setAccount } = renderTab({ status: 'ready', connectors: { [packageName]: 'enabled' } })
  const open = () => { fireEvent.click(within(row('notion')).getByRole('button', { name: 'Open Notion' })) }
  const dialog = () => within(screen.getByRole('dialog', { name: 'Notion' }))
  open()
  expect(actions.renderFactorySlot).toHaveBeenCalledWith('connector.account', { packageName, presentation: 'section' })
  expect(dialog().getByRole('button', { name: en['notion.example1'] })).toHaveProperty('disabled', true)
  setAccount({ key: 'mcp:notion', packageName, display: { phase: 'connected' } } as ConnectorAccountEntry)
  await act(async () => { fireEvent.click(dialog().getByRole('button', { name: en['catalog.try'] })) })
  open()
  await act(async () => { fireEvent.click(dialog().getByRole('button', { name: en['notion.example2'] })) })
  expect(actions.tryPrompt.mock.calls).toEqual([[packageName, en['notion.example1']], [packageName, en['notion.example2']]])
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('reports a failed read with a retry and clears it once the state arrives', () => {
  const { actions, set } = renderTab({ status: 'error', connectors: {} })
  expect(screen.getByRole('alert').textContent).toContain(en.loadFailed)
  fireEvent.click(screen.getByRole('button', { name: en.retry }))
  expect(actions.retry).toHaveBeenCalledOnce()
  set({ status: 'ready', connectors: {} })
  expect(screen.queryByRole('alert')).toBeNull()
})
