/**
 * Settings section for the Seerfar Open API key: the key the mounted Seerfar
 * plugins resolve, whether it comes from the credential file or the launch
 * environment, and a connection test that reports the vendor credit quota.
 * The page states a status and never shows the stored key itself.
 */

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Button, IconTrashOutlineRegular, Input, Tag } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SeerfarCreditsView, SeerfarTargetView } from '@deepseek-ai/dsh-api-seerfar-controller/types'
import { assertNever } from '@deepseek-ai/dsh-util-values'
import type {
  SeerfarConnection,
  SeerfarKeyState,
  SeerfarSectionInjected,
} from './seerfar-section-controller.ts'
import styles from './SeerfarSection.module.css'

/** Seerfar Open API documentation; the vendor page that issues keys links from there. */
const DOCS_URL = 'http://doc.seerfar.cn'

/** Composed props of the Seerfar settings section. */
export type SeerfarSectionProps =
  PropsLocale<'settings.seerfar'> & InjectFace<SeerfarSectionInjected>

/** Section copy, shared by the cards below. */
type SectionText = SeerfarSectionProps['t']

/**
 * The Seerfar settings page.
 * @param props - slot runtime share plus the controller's state hook and actions.
 * @returns the page, or the retry card when the host could not be read.
 */
export function SeerfarSection(props: SeerfarSectionProps): ReactNode {
  const { t, useSnapshot, save, remove, probe, reload } = props
  const state = useSnapshot(value => value)
  const [draft, setDraft] = useState('')

  useEffect(() => { void reload() }, [reload])

  const submit = (): void => {
    const value = draft.trim()
    if (value === '') return
    void save(value).then(() => { setDraft('') })
  }

  return (
    <div className={styles.section}>
      <header className={styles.header}>
        <h2 className={styles.title}>{t('title')}</h2>
        <p className={styles.intro}>{t('intro')}</p>
        <a className={styles.link} href={DOCS_URL} target="_blank" rel="noreferrer">{t('guideLink')}</a>
      </header>
      {state.failure === 'load'
        ? (
          <div className={styles.card}>
            <p className={styles.error}>{t('loadFailed')}</p>
            <Button variant="outline" size="sm" onClick={() => { void reload() }}>{t('retry')}</Button>
          </div>
        )
        : state.target !== undefined && state.key !== undefined && (
          <>
            <KeyCard
              t={t}
              target={state.target}
              keyState={state.key}
              draft={draft}
              writing={state.writing}
              failed={state.failure === 'write'}
              onDraft={setDraft}
              onSubmit={submit}
              onRemove={() => { void remove() }}
            />
            <ConnectionCard t={t} target={state.target} connection={state.connection} onProbe={() => { void probe() }} />
            <QuotaCard t={t} connection={state.connection} configured={state.key.configured} onProbe={() => { void probe() }} />
          </>
        )}
    </div>
  )
}

/** Key card props: the resolved reference, the stored state, and the draft actions. */
interface KeyCardProps {
  readonly t: SectionText
  readonly target: SeerfarTargetView
  readonly keyState: SeerfarKeyState
  readonly draft: string
  readonly writing: boolean
  readonly failed: boolean
  readonly onDraft: (value: string) => void
  readonly onSubmit: () => void
  readonly onRemove: () => void
}

/**
 * The key card: status, stored-key row with removal, and the draft input.
 * @param props - key card props.
 * @returns the card.
 */
function KeyCard({ t, target, keyState, draft, writing, failed, onDraft, onSubmit, onRemove }: KeyCardProps): ReactNode {
  return (
    <section className={styles.group}>
      <div className={styles.groupHeader}>
        <h3 className={styles.groupTitle}>{t('keySection')}</h3>
        <Tag tone={keyState.configured ? 'success' : 'quiet'}>
          {keyState.configured ? t('keyConfigured') : t('keyMissing')}
        </Tag>
      </div>
      <div className={styles.card}>
        {keyState.masked !== undefined && (
          <div className={styles.stored}>
            <span className={styles.label}>{t('keyStored')}</span>
            <code className={styles.value}>{keyState.masked}</code>
            <Button variant="ghost" size="sm" icon={<IconTrashOutlineRegular />} disabled={writing} onClick={onRemove}>
              {writing ? t('removing') : t('remove')}
            </Button>
          </div>
        )}
        {keyState.source === 'env' && (
          <p className={styles.note}>{t('keyFromEnvironment', { ref: target.apiKeyEnv })}</p>
        )}
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <Input
            type="password"
            value={draft}
            autoComplete="new-password"
            placeholder={t('keyPlaceholder')}
            onChange={(event) => { onDraft(event.target.value) }}
          />
          <Button type="submit" variant="primary" disabled={writing || draft.trim() === ''}>
            {writing ? t('saving') : t('save')}
          </Button>
        </form>
        {failed && <p className={styles.error}>{t('saveFailed')}</p>}
        <p className={styles.hint}>{t('keyHint', { ref: target.apiKeyEnv })}</p>
      </div>
    </section>
  )
}

/** Connection card props: the resolved endpoint and the last probe outcome. */
interface ConnectionCardProps {
  readonly t: SectionText
  readonly target: SeerfarTargetView
  readonly connection: SeerfarConnection
  readonly onProbe: () => void
}

/**
 * The connection card: endpoint, test action, and the quota the probe returned.
 * @param props - connection card props.
 * @returns the card.
 */
function ConnectionCard({ t, target, connection, onProbe }: ConnectionCardProps): ReactNode {
  return (
    <section className={styles.group}>
      <h3 className={styles.groupTitle}>{t('connectionSection')}</h3>
      <div className={styles.card}>
        <div className={styles.stored}>
          <span className={styles.label}>{t('endpoint')}</span>
          <code className={styles.value}>{target.baseUrl}</code>
        </div>
        <Button variant="outline" size="sm" disabled={connection.kind === 'running'} onClick={onProbe}>
          {connection.kind === 'running' ? t('testing') : t('test')}
        </Button>
        <ConnectionStatus t={t} connection={connection} />
      </div>
    </section>
  )
}

/**
 * The probe outcome as one status line.
 * @param props - section copy and the last outcome.
 * @returns the status line, or null while no outcome is known.
 */
function ConnectionStatus({ t, connection }: { readonly t: SectionText; readonly connection: SeerfarConnection }): ReactNode {
  switch (connection.kind) {
    case 'idle':
    case 'running':
      return null
    case 'missing':
      return <p className={styles.note}>{t('testMissing')}</p>
    case 'failed':
      return (
        <p className={styles.error}>
          {connection.detail === '' ? t('testFailed') : `${t('testFailed')} ${connection.detail}`}
        </p>
      )
    case 'quota':
      return <p className={styles.success}>{t('testSucceeded')}</p>
    /* v8 ignore next -- SeerfarConnection is a closed union; every kind is handled above. */
    default:
      return assertNever(connection)
  }
}

/** Paid credits for the configured key; refreshed by the same quota request as the connection test. */
function QuotaCard({ t, connection, configured, onProbe }: {
  readonly t: SectionText
  readonly connection: SeerfarConnection
  readonly configured: boolean
  readonly onProbe: () => void
}): ReactNode {
  return (
    <section className={styles.group}>
      <div className={styles.quotaHeader}>
        <h3 className={styles.groupTitle}>{t('quotaSection')}</h3>
        <Button variant="outline" size="sm" disabled={!configured || connection.kind === 'running'} onClick={onProbe}>
          {connection.kind === 'running' ? t('testing') : t('quotaRefresh')}
        </Button>
      </div>
      <div className={styles.card} aria-live="polite">
        {connection.kind === 'quota' ? <QuotaValues t={t} credits={connection.credits} />
          : connection.kind === 'failed' ? <p className={styles.error}>{t('quotaFailed')}</p>
            : connection.kind === 'running' ? <p className={styles.note}>{t('testing')}</p>
              : <p className={styles.note}>{t('testMissing')}</p>}
      </div>
    </section>
  )
}

/** Display the paid quota fields without the deprecated monthly free-credit fields. */
function QuotaValues({ t, credits }: { readonly t: SectionText; readonly credits: SeerfarCreditsView }): ReactNode {
  return (
    <dl className={styles.quotaValues}>
      <div><dt>{t('quotaTotal')}</dt><dd>{credits.creditLimit.toLocaleString()}</dd></div>
      <div><dt>{t('quotaUsed')}</dt><dd>{credits.creditUsed.toLocaleString()}</dd></div>
      <div><dt>{t('quotaRemaining')}</dt><dd>{(credits.creditLimit - credits.creditUsed).toLocaleString()}</dd></div>
    </dl>
  )
}
