/** MCP management dialog for profile rows and the manager's live inventory. */
import { useEffect, useState, type ReactNode } from 'react'
import { Button, IconPlusOutlineRegular, IconSearchOutlineRegular, IconSettingsOutlineRegular, Input, Modal, PluginArtworkDefault, RiskConfirmation, StateDot, Switch, Tooltip, type StateDotState } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRenderFactories, PropsRuntime, Translate } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-connector-account/client'
import type { ManagedServer } from '../types.ts'
import type { CustomServer, CustomServersFace } from './custom-servers-store.ts'
import type { ConnectorsLocaleKey } from './locales.ts'
import { CONNECTORS } from './connectors.ts'
import { ServerDetail } from './ServerDetail.tsx'
import { draftFromEntry, emptyDraft, type ServerDraft } from '../server-form.ts'
import css from './CustomServers.module.css'

/** A management inventory, a new server, or an existing editable row. */
export type CustomServersView =
  | { readonly kind: 'list' }
  | { readonly kind: 'new' }
  | { readonly kind: 'server'; readonly id: string }

/** Controls provided by the catalog that owns the dialog. */
export interface CustomServersOwnerProps {
  readonly view: CustomServersView
  readonly setView: (view: CustomServersView) => void
  readonly close: () => void
  readonly openPackage: (packageName: string) => void
}

/** The dialog's view, account Factory renderer, dictionary, and injected actions. */
export type CustomServersSectionProps = PropsRuntime<'connectors.custom'> & PropsRenderFactories & PropsLocale<'connectors'> & InjectFace<CustomServersFace>

type T = Translate<ConnectorsLocaleKey>
type ServerStatus = ManagedServer['status']

const DOT: Record<ServerStatus, StateDotState> = {
  connected: 'done', disabled: 'idle', connecting: 'ongoing', reconnecting: 'ongoing',
  'waiting-authorization': 'warning', 'waiting-credentials': 'warning', failed: 'error',
}

function summary(server: CustomServer, t: T): string {
  if (server.raw === undefined) return t('custom.unreadable')
  const target = server.raw.transport === 'stdio' ? server.raw.command : server.raw.url
  return typeof target === 'string' ? target : ''
}

function Status({ status, count, t }: { status: ServerStatus; count?: number | undefined; t: T }): ReactNode {
  return <span className={css.status}>
    <StateDot state={DOT[status]} size={8} />
    {count === undefined ? t(`status.${status}`) : t('custom.tools', { count: String(count) })}
  </span>
}

/**
 * Show profile-owned rows and MCP servers managed by Settings or a plugin. Editing and enabling local commands reuse
 * the profile form and its confirmation. A connection failure stays visible on the saved row.
 * @param props - Dialog controls, live inventory, dictionary, and account Factory renderer.
 * @returns The management dialog or a custom-server form.
 */
export function CustomServersSection(props: CustomServersSectionProps): ReactNode {
  const { t, view, setView, close, ensure, retry, dismissFailure } = props
  const state = props.useCustomServers(snapshot => snapshot)
  useEffect(() => { ensure() }, [ensure])
  const back = (): void => { dismissFailure(); setView({ kind: 'list' }) }
  const open = view.kind === 'server' ? state.servers.find(server => server.id === view.id) : undefined
  const form = view.kind !== 'list'
  const closeDialog = (): void => {
    if (state.saving) return
    dismissFailure()
    close()
  }
  return (
    <Modal open title={t('custom.title')} closeLabel={t('close')} onClose={closeDialog} className={css.dialog ?? ''}
      contentClassName={css.dialogContent ?? ''} description={t('custom.scope')}>
      <section className={css.page} data-custom-servers>
        {state.status === 'unavailable' ? <p className={css.notice} role="status">{t('custom.unavailable')}</p> : null}
        {state.status === 'loading' || state.status === 'idle' ? <p className={css.notice} role="status">{t('custom.loading')}</p> : null}
        {state.status === 'error' ? <p className={css.notice} role="alert">
          {t('custom.loadFailed')} <Button variant="ghost" size="sm" onClick={retry}>{t('retry')}</Button>
        </p> : null}
        {state.failure === undefined ? null : <p className={css.notice} role="alert">
          {state.failure.kind === 'conflict' ? t('custom.conflict') : t('custom.refused', { message: state.failure.message })}
          <Button variant="ghost" size="sm" onClick={dismissFailure}>{t('close')}</Button>
        </p>}
        {form ? <>
          <Button className={css.back} variant="ghost" size="sm" disabled={state.saving} onClick={back}>{t('custom.back')}</Button>
          {view.kind === 'server' && open?.raw === undefined
            ? state.status === 'ready' ? <p className={css.notice} role="alert">{t('custom.gone')}</p> : null
            : <CustomServerForm {...props} state={state} server={open} back={back} />}
        </> : <ServerInventory {...props} state={state} />}
      </section>
    </Modal>
  )
}

type State = ReturnType<CustomServersFace['hooks']['customServers']['getSnapshot']>

function CustomServerForm({ t, save, remove, probe, renderFactorySlot, state, server, back }: CustomServersSectionProps & {
  state: State
  server: CustomServer | undefined
  back: () => void
}): ReactNode {
  const raw = server?.raw
  const running = server?.state === 'on' ? server : undefined
  const taken = [...state.servers.filter(other => other !== server).map(other => other.name),
    ...state.managed.filter(item => item.source !== 'removed' && (server === undefined || item.source !== 'row' || item.entryId !== server.id)).map(item => item.name)]
  const onSave = (draft: ServerDraft): void => {
    void save(draft, server?.id).then((saved) => { if (saved) back() })
  }
  return (
    <ServerDetail key={server?.id ?? ''} initial={server === undefined || raw === undefined ? emptyDraft() : draftFromEntry(server.name, raw)}
      status={server} entry={raw} taken={taken} saving={state.saving} t={t}
      account={running === undefined || raw?.oauth === undefined ? null : renderFactorySlot('connector.account', { account: `mcp:${running.name}`, presentation: 'section' })}
      probe={running === undefined ? undefined : state.probes[running.name]}
      onProbe={running === undefined ? undefined : () => { probe(running.name) }}
      onDelete={server === undefined || server.inherited ? undefined : () => { remove(server.id); back() }}
      onSave={onSave} />
  )
}

function ServerInventory(
  { t, setView, setEnabled, restart, openPackage, renderFactorySlot, state }: CustomServersSectionProps & { state: State },
): ReactNode {
  const [query, setQuery] = useState('')
  const [localAction, setLocalAction] = useState<{ readonly server: CustomServer; readonly action: 'enable' | 'restart'; readonly revision: string }>()
  const [acknowledged, setAcknowledged] = useState(false)
  const rows = new Map(state.managed.flatMap(item => item.source === 'row' && item.entryId !== undefined ? [[item.entryId, item] as const] : []))
  const ownIds = new Set(state.servers.map(server => server.id))
  const external = state.managed.filter(item => item.source !== 'row' || item.entryId === undefined || !ownIds.has(item.entryId))
  const search = query.trim().toLowerCase()
  const custom = state.servers.filter(server => server.name.toLowerCase().includes(search))
  const other = external.filter(server => server.name.toLowerCase().includes(search))
  const total = state.servers.length + external.length
  const enabled = state.servers.filter(server => server.state !== 'off').length
    + external.filter(server => server.source !== 'removed' && server.status !== 'disabled').length
  const start = (server: CustomServer, action: 'enable' | 'restart'): void => {
    if (server.raw?.transport === 'stdio') {
      setAcknowledged(false)
      setLocalAction({ server, action, revision: state.revision })
    } else if (action === 'enable') setEnabled(server.id, true)
    else restart(server.name)
  }
  const confirm = (): void => {
    if (localAction === undefined) return
    setLocalAction(undefined)
    const { server, action, revision } = localAction
    if (revision !== state.revision) return
    if (action === 'enable') setEnabled(server.id, true)
    else restart(server.name)
  }
  return (
    <>
      <div className={css.toolbar}>
        <Input type="search" icon={<IconSearchOutlineRegular />} aria-label={t('custom.search')} placeholder={t('custom.search')}
          value={query} onChange={(event) => { setQuery(event.target.value) }} data-modal-autofocus />
        <Button variant="primary" size="sm" icon={<IconPlusOutlineRegular size={14} />} disabled={state.status !== 'ready'}
          onClick={() => { setView({ kind: 'new' }) }}>{t('custom.add')}</Button>
      </div>
      <div className={css.toolbar}>
        <h3 className={css.heading}>{t('custom.mine', { count: String(total) })}</h3>
        <span className={css.summary}>{t('custom.enabledCount', { count: String(enabled) })}</span>
      </div>
      {state.status === 'ready' && custom.length + other.length === 0 ? <p className={css.empty}>
        {t(total === 0 ? 'custom.empty' : 'catalog.noResults')}
      </p> : null}
      <ul className={css.list} aria-busy={state.status === 'loading'}>
        {custom.map(server => <CustomServerRow key={server.id} server={server} runtime={rows.get(server.id)} t={t}
          onEdit={() => { setView({ kind: 'server', id: server.id }) }}
          onToggle={(next) => { if (next) start(server, 'enable'); else setEnabled(server.id, false) }}
          onRetry={() => { start(server, 'restart') }} account={server.raw?.oauth === undefined || server.state !== 'on' ? null
            : renderFactorySlot('connector.account', { account: `mcp:${server.name}`, presentation: 'status' })} />)}
        {other.map(server => <ExternalServerRow key={server.name} server={server} t={t} openPackage={openPackage} />)}
      </ul>
      {localAction === undefined ? null : <RiskConfirmation open title={t('stdio.title')}
        description={t(localAction.action === 'enable' ? 'stdio.enableBody' : 'stdio.runBody', {
          command: summary(localAction.server, t),
          host: t('dshDesktop' in globalThis ? 'stdio.desktop' : 'stdio.web'),
        })}
        acknowledgeLabel={t('stdio.acknowledge')} cancelLabel={t('form.cancel')} closeLabel={t('close')}
        confirmLabel={t(localAction.action === 'enable' ? 'stdio.enableConfirm' : 'retry')}
        acknowledged={acknowledged && localAction.revision === state.revision} onAcknowledgedChange={setAcknowledged}
        onCancel={() => { setLocalAction(undefined) }} onConfirm={confirm} />}
    </>
  )
}

function CustomServerRow({ server, runtime, account, t, onEdit, onToggle, onRetry }: {
  server: CustomServer
  runtime: ManagedServer | undefined
  account: ReactNode
  t: T
  onEdit: () => void
  onToggle: (next: boolean) => void
  onRetry: () => void
}): ReactNode {
  const status = server.state === 'off' ? 'disabled' : server.state === 'failed' ? 'failed' : runtime?.status ?? 'connecting'
  return (
    <li className={css.server} data-custom-server={server.name}>
      <span className={css.icon} aria-hidden="true"><PluginArtworkDefault size={30} /></span>
      <div className={css.main}>
        <span className={css.name}>{server.name}</span>
        <span className={css.summary}>{t(server.inherited ? 'custom.sourceYaml' : 'custom.sourceCustom')} · {summary(server, t)}</span>
        <Status status={status} count={status === 'connected' ? runtime?.toolCount : undefined} t={t} />
        {server.state === 'failed' ? <span className={css.reason}>{t('custom.failed', { message: server.error })}</span> : null}
        {server.inherited || server.raw === undefined ? <span className={css.help}>{t('custom.yamlHelp')}</span> : null}
      </div>
      <div className={css.actions}>
        {account}
        {server.raw !== undefined && server.state === 'on' && (status === 'failed' || status === 'reconnecting')
          ? <Button variant="ghost" size="sm" onClick={onRetry}>{t('retry')}</Button> : null}
        <Tooltip label={t('custom.settings')} side="bottom" portal delayMs={300} disabled={server.raw === undefined}>
          <Button variant="ghost" size="sm" icon={<IconSettingsOutlineRegular size={14} />}
            aria-label={t('custom.settingsLabel', { name: server.name })} disabled={server.raw === undefined} onClick={onEdit} />
        </Tooltip>
        <Switch checked={server.state !== 'off'} disabled={server.raw === undefined} label={t('custom.enableLabel', { name: server.name })} onChange={onToggle} />
      </div>
    </li>
  )
}

function ExternalServerRow({ server, t, openPackage }: {
  server: ManagedServer
  t: T
  openPackage: (name: string) => void
}): ReactNode {
  const connector = CONNECTORS.find(item => item.packageName === server.plugin)
  const source = server.source === 'settings' ? t('custom.sourceSettings') : server.source === 'row' ? t('custom.sourceYaml')
    : server.source === 'removed' ? t('custom.sourceRemoved') : t('custom.sourcePlugin', { name: connector === undefined ? server.plugin ?? server.name : t(`${connector.id}.title`) })
  const help = server.source === 'removed' ? 'custom.removedHelp' : server.source === 'settings' ? 'custom.settingsHelp'
    : server.source === 'row' ? 'custom.yamlHelp' : 'custom.pluginHelp'
  return (
    <li className={css.server} data-managed-server={server.name}>
      <span className={css.icon} aria-hidden="true"><PluginArtworkDefault size={30} /></span>
      <div className={css.main}>
        <span className={css.name}>{server.name}</span>
        <span className={css.summary}>{source}</span>
        <Status status={server.status} count={server.toolCount} t={t} />
        {connector === undefined ? <span className={css.help}>{t(help, { id: server.entryId ?? 'mcp-manager' })}</span> : null}
      </div>
      <div className={css.actions}>
        {connector === undefined ? null
          : <Button variant="ghost" size="sm" onClick={() => { openPackage(connector.packageName) }}>{t('managePlugin')}</Button>}
      </div>
    </li>
  )
}
