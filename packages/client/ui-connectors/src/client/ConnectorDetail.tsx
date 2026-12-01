/** Connector details, account actions, and example prompts. */
import { useState, type ReactNode } from 'react'
import { Button, Modal, StateDot } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ConnectorAccountPhase } from '@deepseek-ai/dsh-client-ui-connector-account/types'
import type {} from '@deepseek-ai/dsh-client-ui-connector-account/client'
import type { PluginTabProps } from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type { PropsRenderFactories, Translate } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { Connector } from './connectors.ts'
import type { ConnectorStatus } from './connectors-store.ts'
import type { ConnectorsLocaleKey } from './locales.ts'
import css from './ConnectorsTab.module.css'

type DetailProps = PropsRenderFactories & {
  readonly connector: Connector
  readonly artwork: string
  readonly status: ConnectorStatus | undefined
  readonly phase: ConnectorAccountPhase | undefined
  readonly busy: boolean
  readonly failed: boolean
  readonly version: string | undefined
  readonly t: Translate<ConnectorsLocaleKey>
  readonly onClose: () => void
  readonly onEnable: () => void
  readonly install: PluginTabProps['install']
  readonly openPackage: PluginTabProps['openPackage']
  readonly tryPrompt: (packageName: string, prompt: string) => Promise<boolean>
}

/**
 * Show one connector and prepare a fresh conversation for a selected example after its account connects.
 * @param props - Installation and account state, catalog copy, and the Plugins page actions.
 * @returns The connector dialog.
 */
export function ConnectorDetail(props: DetailProps): ReactNode {
  const {
    connector: { id, packageName }, artwork, status, phase, busy, failed, version, t,
    onClose, onEnable, install, openPackage, tryPrompt, renderFactorySlot,
  } = props
  const [opening, setOpening] = useState(false)
  const [promptFailed, setPromptFailed] = useState(false)
  const title = t(`${id}.title`)
  const connected = status === 'enabled' && phase === 'connected'
  const examples = [t(`${id}.example1`), t(`${id}.example2`)] as const
  const usePrompt = async (prompt: string): Promise<void> => {
    setOpening(true)
    setPromptFailed(false)
    if (await tryPrompt(packageName, prompt)) onClose()
    else { setPromptFailed(true); setOpening(false) }
  }
  return (
    <Modal open title={title} closeLabel={t('close')} onClose={onClose} className={css.dialog ?? ''}>
      <div className={css.detail}>
        <div className={css.detailIntro}>
          <img src={artwork} width={56} height={56} alt="" />
          <p>{t(`${id}.description`)}</p>
          {status === 'enabled' && (connected || phase === 'disconnected') ? <span className={css.detailStatus}>
            <StateDot state={connected ? 'done' : 'idle'} size={8} />
            {t(connected ? 'catalog.connected' : 'catalog.disconnected')}
          </span> : null}
        </div>
        <div className={css.detailActions}>
          {connected ? <Button variant="primary" disabled={opening} onClick={() => { void usePrompt(examples[0]) }}>{t('catalog.try')}</Button> : null}
          {status === 'missing' ? <Button variant="primary" disabled={version === undefined}
            onClick={() => { if (version !== undefined) install({ spec: `${packageName}@${version}`, title, version }) }}>{t('install')}</Button> : null}
          {status === 'installed' ? <Button variant="primary" disabled={busy} onClick={onEnable}>{t('catalog.enable')}</Button> : null}
          {status === 'enabled' || status === 'installed' ? <Button variant="ghost" onClick={() => { openPackage(packageName) }}>{t('managePlugin')}</Button> : null}
        </div>
        {failed ? <p className={css.notice} role="alert">{t('switchFailed', { name: title })}</p> : null}
        {status === 'enabled' ? renderFactorySlot('connector.account', { packageName, presentation: 'section' }) : null}
        <section className={css.examples}>
          <h3>{t('catalog.examples')}</h3>
          {examples.map(prompt => <Button key={prompt} className={css.example} variant="ghost"
            disabled={!connected || opening} onClick={() => { void usePrompt(prompt) }}>{prompt}</Button>)}
          {promptFailed ? <p className={css.notice} role="alert">{t('catalog.tryFailed')}</p> : null}
        </section>
      </div>
    </Modal>
  )
}
