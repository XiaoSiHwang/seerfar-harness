/** The searchable local catalog and skill details. */
import { useState } from 'react'
import {
  Button, IconSearchOutlineRegular, IconSparkleRegular, Input, Modal,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { CATEGORIES, EXAMPLE_NUMBERS, SKILLS, type Category, type MarketSkill } from './catalog.ts'
import type { MarketOpenResult } from './index.ts'
import css from './SkillMarketPage.module.css'

/** Actions the marketplace can take on a skill in its catalog. */
export interface SkillMarketInjected {
  /** Open a new conversation with a skill invocation and an optional example question in its draft. */
  readonly onUseSkill: (skill: MarketSkill, question?: string) => Promise<MarketOpenResult>
}

/** Framework inputs for the main marketplace panel. */
export type SkillMarketPageProps = PropsLocale<'skillMarket'> & InjectFace<SkillMarketInjected>
type Text = SkillMarketPageProps['t']
type Refusal = Exclude<MarketOpenResult, 'opened' | 'superseded'>

/**
 * Render the decorative sidebar entry glyph.
 * @param props - sidebar-supplied icon size.
 * @returns the skill icon at the sidebar's size.
 */
export function SkillMarketIcon({ size }: Pick<PropsRuntime<'sidebar.panellist'>, 'size'>) {
  return <IconSparkleRegular size={size} />
}

function SkillCard({ skill, t, busy, onDetails, onUse }: {
  readonly skill: MarketSkill
  readonly t: Text
  readonly busy: boolean
  readonly onDetails: () => void
  readonly onUse: () => void
}) {
  const name = t(`${skill.id}.title`)
  return (
    <li className={css.card}>
      <button type="button" className={css.cardDetails} aria-label={t('details', { name })} onClick={onDetails}>
        <span className={css.platform}>{t(skill.platform)}</span>
        <span className={css.cardTitle}>{name}</span>
        <span className={css.cardDescription}>{t(`${skill.id}.description`)}</span>
      </button>
      <Button variant="outline" size="sm" aria-label={t('useSkill', { name })} disabled={busy} onClick={onUse}>{t('use')}</Button>
    </li>
  )
}

/**
 * Browse platform skills and prefill a new conversation with an explicit choice.
 * @param props - localized catalog and the conversation action.
 * @returns the marketplace panel.
 */
export function SkillMarketPage({ t, onUseSkill }: SkillMarketPageProps) {
  const [category, setCategory] = useState<Category>('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<MarketSkill>()
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Refusal>()
  const query = search.trim().toLowerCase()
  const visible = SKILLS.filter(skill => (category === 'all' || skill.platform === category)
    && [skill.id, t(skill.platform), t(`${skill.id}.title`), t(`${skill.id}.description`)]
      .some(value => value.toLowerCase().includes(query)))

  const useSkill = async (skill: MarketSkill, question?: string): Promise<void> => {
    setFailure(undefined)
    setPending(true)
    const result = await onUseSkill(skill, question)
    if (result !== 'opened' && result !== 'superseded') setFailure(result)
    setPending(false)
  }
  const feedback = failure === undefined
    ? pending && <p className={css.feedback} role="status">{t('opening')}</p>
    : <p className={css.feedback} role="alert">{t(failure)}</p>

  return (
    <section className={css.page} aria-label={t('title')}>
      <div className={css.content}>
        <header className={css.header}>
          <div><h1>{t('title')}</h1><p>{t('description')}</p></div>
          <div className={css.search}>
            <Input type="search" icon={<IconSearchOutlineRegular />} aria-label={t('search')}
              placeholder={t('search')} value={search} onChange={(event) => { setSearch(event.target.value) }} />
          </div>
        </header>
        <div role="group" aria-label={t('category')} className={css.filters}>
          {CATEGORIES.map(value => <Button key={value} variant="ghost" size="sm" aria-pressed={category === value}
            onClick={() => { setCategory(value) }}>{t(value)}</Button>)}
        </div>
        {selected === undefined && feedback}
        {visible.length === 0
          ? <p className={css.empty} role="status">{t('noMatches')}</p>
          : <ul className={css.grid}>{visible.map(skill => <SkillCard key={skill.id} skill={skill} t={t} busy={pending}
            onDetails={() => { setFailure(undefined); setSelected(skill) }} onUse={() => { void useSkill(skill) }} />)}</ul>}
        {selected !== undefined && <Modal open title={t(`${selected.id}.title`)} closeLabel={t('close')}
          description={t(`${selected.id}.description`)} onClose={() => { setSelected(undefined) }}
          className={css.details ?? ''} contentClassName={css.detailsContent ?? ''}
          footer={<Button variant="primary" disabled={pending} onClick={() => { void useSkill(selected) }}>{t('use')}</Button>}>
          <p className={css.platform}>{t(selected.platform)}</p>
          <h3 className={css.exampleTitle}>{t('examples')}</h3>
          <ul className={css.examples}>
            {EXAMPLE_NUMBERS.map((number) => {
              const question = t(`${selected.id}.example.${number}`)
              return <li key={number}><Button variant="outline" className={css.exampleButton} disabled={pending}
                onClick={() => { void useSkill(selected, question) }}>{question}</Button></li>
            })}
          </ul>
          {feedback}
        </Modal>}
      </div>
    </section>
  )
}
