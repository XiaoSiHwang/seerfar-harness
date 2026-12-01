/** Searchable official connector catalog and entry into MCP management. */
import { useEffect, useState, type ReactNode } from 'react'
import { Button, IconPlusOutlineRegular, IconSearchOutlineRegular, Input } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRenderFactories, PropsRenderSlots, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type { ConnectorAccountFace } from '@deepseek-ai/dsh-client-ui-connector-account/client'
import dingtalk from './assets/dingtalk.svg'
import feishu from './assets/feishu.svg'
import linear from './assets/linear.svg'
import notion from './assets/notion.svg'
import tencentDocs from './assets/tencent-docs.svg'
import tencentMeeting from './assets/tencent-meeting.svg'
import wecom from './assets/wecom.svg'
import { CONNECTORS, type Connector, type ConnectorId } from './connectors.ts'
import type { ConnectorsFace } from './connectors-store.ts'
import type { CustomServersView } from './CustomServersSection.tsx'
import { ConnectorDetail } from './ConnectorDetail.tsx'
import css from './ConnectorsTab.module.css'

const ICONS: Readonly<Record<ConnectorId, string>> = {
  feishu, wecom, dingtalk, 'tencent-meeting': tencentMeeting, notion, 'tencent-docs': tencentDocs, linear,
}

/** What the Connectors tab passes to the MCP management action. */
export interface ConnectorsActionOwnerProps {
  readonly setView: (view: CustomServersView) => void
}

/** Catalog callbacks, slots, locale, and installation state injected by the Plugins page. */
export type ConnectorsTabProps = PropsRuntime<'plugins.tab'> & PropsRenderSlots<'connectors.actions' | 'connectors.custom'>
  & PropsRenderFactories & PropsLocale<'connectors'> & InjectFace<ConnectorsFace & {
    hooks: { catalogAccounts: ConnectorAccountFace['hooks']['connectorAccounts'] }
    readonly tryPrompt: (packageName: string, prompt: string) => Promise<boolean>
  }>

/**
 * Browse the official connectors and open a connector or the MCP service manager.
 * @param props - The Plugins page callbacks, slot renderers, dictionary, and catalog state.
 * @returns The connector catalog and the active dialog.
 */
export function ConnectorsTab(props: ConnectorsTabProps): ReactNode {
  const { t, install, openPackage, ensure, retry, setEnabled, version, tryPrompt, renderSlot, renderFactorySlot } = props
  const state = props.useConnectors(snapshot => snapshot)
  const [query, setQuery] = useState('')
  const [selected, select] = useState<Connector>()
  const phase = props.useCatalogAccounts((snapshot) => {
    if (selected === undefined) return undefined
    for (const entry of snapshot.accounts.values()) if (entry.packageName === selected.packageName) return entry.display.phase
    return undefined
  })
  const [servers, setView] = useState<CustomServersView>()
  useEffect(() => { ensure() }, [ensure])
  const search = query.trim().toLowerCase()
  const connectors = CONNECTORS.filter(({ id }) => [id, t(`${id}.title`), t(`${id}.description`)]
    .some(value => value.toLowerCase().includes(search)))
  const openPlugin = (packageName: string): void => {
    setView(undefined)
    select(undefined)
    openPackage(packageName)
  }
  return (
    <section className={css.section} data-connectors>
      <div className={css.headingRow}>
        <h3 className={css.heading}>{t('official')}</h3>
        <div className={css.actions}>
          <Input type="search" icon={<IconSearchOutlineRegular />} aria-label={t('catalog.search')} placeholder={t('catalog.search')}
            value={query} onChange={(event) => { setQuery(event.target.value) }} />
          {renderSlot('connectors.actions', { setView })}
        </div>
      </div>
      {state.status === 'error' ? <p className={css.notice} role="alert">
        {t('loadFailed')} <Button variant="ghost" size="sm" onClick={retry}>{t('retry')}</Button>
      </p> : null}
      {connectors.length === 0 ? <p className={css.notice}>{t('catalog.noResults')}</p> : null}
      <ul className={css.list} aria-busy={state.status === 'loading'}>
        {connectors.map((connector) => {
          const { id, packageName } = connector
          const status = state.connectors[packageName]
          const title = t(`${id}.title`)
          return (
            <li key={id} className={css.card} data-connector={id}>
              <img src={ICONS[id]} width={40} height={40} alt="" />
              <div className={css.main}>
                <button type="button" className={css.open} aria-label={t('openTitle', { name: title })} onClick={() => { select(connector) }}>
                  {title}
                </button>
                <span className={css.description}>{t(`${id}.description`)}</span>
              </div>
              {status === 'missing' ? <Button variant="ghost" size="sm" className={css.add}
                icon={<IconPlusOutlineRegular size={16} />} aria-label={t('installTitle', { name: title })}
                onClick={() => { select(connector) }} /> : null}
            </li>
          )
        })}
      </ul>
      {servers === undefined ? null : renderSlot('connectors.custom', {
        view: servers, setView, close: () => { setView(undefined) }, openPackage: openPlugin,
      })}
      {selected === undefined ? null : <ConnectorDetail key={selected.id} connector={selected} artwork={ICONS[selected.id]} t={t}
        status={state.connectors[selected.packageName]} failed={state.failed === selected.packageName}
        busy={state.busy.includes(selected.packageName)}
        phase={phase} version={version} install={(target) => { select(undefined); install(target) }} openPackage={openPlugin}
        onEnable={() => { setEnabled(selected.packageName, true) }} onClose={() => { select(undefined) }}
        tryPrompt={tryPrompt} renderFactorySlot={renderFactorySlot} />}
    </section>
  )
}
