/** Seerfar expert directory and the actions on recorded shortlist candidates. */
import { useState } from 'react'
import { Button, IconPersonalizationOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ToolCallId } from '@deepseek-ai/dsh-llm/types'
import type { ExpertSelection, RecordedShortlist, ShortlistCandidate } from '@deepseek-ai/dsh-seerfar-listing-expert/types'
import type {} from '@deepseek-ai/dsh-client-ui-tool/client'
import css from './SkillMarketPage.module.css'
import expert from './ListingExpert.module.css'

/** Caller for either entry point; the Host verifies any supplied competitor selection. */
export interface ExpertLaunch {
  readonly startExpert: (selection?: ExpertSelection) => Promise<'opened' | 'superseded' | 'failed'>
}

type ExpertCopy = PropsLocale<'seerfarExpert'>
type LaunchProps = ExpertCopy & InjectFace<ExpertLaunch>

/**
 * Display the sidebar mark for the expert directory.
 * @param props - sidebar icon dimensions.
 * @returns the styled navigation icon.
 */
export function ExpertsIcon({ size }: Pick<PropsRuntime<'sidebar.panellist'>, 'size'>) {
  return <IconPersonalizationOutlineRegular size={size} />
}

/**
 * Display the shipped expert's supported work and start a new Session.
 * @param props - localized expert copy and launch action.
 * @returns the expert directory.
 */
export function ExpertDirectory({ t, startExpert }: LaunchProps) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function start() {
    setBusy(true)
    setFailed(false)
    setFailed(await startExpert() === 'failed')
    setBusy(false)
  }
  return (
    <section className={css.page} aria-label={t('title')}>
      <div className={css.content}>
        <header className={css.header}><h1>{t('title')}</h1></header>
        <article className={css.card}>
          <h2 className={css.cardTitle}>{t('listing')}</h2>
          <p>{t('description')}</p>
          <ul className={expert.details}><li>{t('inputs')}</li><li>{t('delivery')}</li></ul>
          <Button variant="primary" disabled={busy} onClick={() => { void start() }}>{t('start')}</Button>
          {busy && <p role="status">{t('opening')}</p>}
          {failed && <p role="alert">{t('failed')}</p>}
        </article>
      </div>
    </section>
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function candidate(value: unknown): value is ShortlistCandidate {
  return isRecord(value) && typeof value.sku === 'string' && /^[1-9]\d{0,19}$/.test(value.sku)
    && typeof value.title === 'string' && value.title.length > 0
}

function shortlist(text: string): RecordedShortlist | undefined {
  let value: unknown
  try { value = JSON.parse(text) }
  catch (_invalidJson) { return undefined }
  if (!isRecord(value) || (value.platform !== 'wb' && value.platform !== 'ozon')
    || typeof value.source !== 'string' || !Array.isArray(value.candidates) || !value.candidates.every(candidate)) return undefined
  const rawWindow = value.rankingWindow
  const window = typeof rawWindow === 'string' ? rawWindow
    : isRecord(rawWindow) && typeof rawWindow.start === 'string' && typeof rawWindow.end === 'string'
      ? `${rawWindow.start} – ${rawWindow.end}` : undefined
  if (window === undefined) return undefined
  return { platform: value.platform, source: value.source, window, candidates: value.candidates }
}

/**
 * Render the shortlist from the raw tool event and preserve its original text in Details.
 * @param props - recorded Tool state and scoped launch action.
 * @returns the candidate action list, or recorded text for unsupported results.
 */
export function ExpertShortlistCard(props: PropsRuntime<'tool.call.toolview'> & LaunchProps) {
  const { t, startExpert } = props
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function start(sku: string) {
    setBusy(true)
    setFailed(false)
    setFailed(await startExpert({ callId: props.callId as ToolCallId, sku }) === 'failed')
    setBusy(false)
  }
  if (props.phase !== 'result') return <p role="status">{t('shortlist')}</p>
  const text = props.block.content.filter(part => part.type === 'text').map(part => part.text).join('\n')
  const result = props.block.isError ? undefined : shortlist(text)
  if (result === undefined) return <pre className={expert.raw}>{text}</pre>
  return (
    <section className={expert.shortlist} aria-label={t('shortlist')}>
      <div className={expert.source}>{result.source} · {result.window}</div>
      {result.platform === 'ozon' && <p>{t('unsupported')}</p>}
      <ul className={expert.candidates}>{result.candidates.map(({ sku, title }) => (
        <li key={sku}><span>{title} <small>{sku}</small></span>
          {result.platform === 'wb' && <Button variant="outline" size="sm" disabled={busy}
            onClick={() => { void start(sku) }}>{t('prepare')}</Button>}
        </li>
      ))}</ul>
      {busy && <p role="status">{t('opening')}</p>}
      {failed && <p role="alert">{t('failed')}</p>}
      <details><summary>{t('shortlist')}</summary><pre className={expert.raw}>{text}</pre></details>
    </section>
  )
}
