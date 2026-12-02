/** Session-scoped listing checklist and versioned editor in the existing right sidebar. */
import { useState } from 'react'
import { randomUUID } from '@deepseek-ai/dsh-util-crypto'
import { Button, Input } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ListingDraft, ListingEdit, ListingField, ListingSaveResult, ListingValue, ListingView } from '@deepseek-ai/dsh-seerfar-listing-expert/types'
import css from './ListingExpert.module.css'

type Copy = PropsLocale<'seerfarExpert'>
type Translate = Copy['t']

/** The one projection this surface reads; the renderer supplies it for the Session. */
export type DraftReader = (key: 'seerfarListing') => ListingView | null | undefined

/** Action opening the existing Session's persisted right-sidebar tab. */
export interface ExpertNavigation {
  readonly openDraft: () => void
}

/** Versioned draft mutation used by the Session sidebar. */
export interface DraftActions {
  readonly saveField: (revision: number, edit: ListingEdit) => Promise<ListingSaveResult | { status: 'failed' }>
}

/**
 * Show expert instructions before the seller submits the first message.
 * @param props - Session draft projection and sidebar action.
 * @returns the current task's checklist, reference, and editor entry.
 */
/** Props of the conversation checklist entry. */
export type ExpertChecklistProps = Copy & InjectFace<ExpertNavigation> & { readonly useProjection: DraftReader }

export function ExpertChecklist({ useProjection, t, openDraft }: ExpertChecklistProps) {
  const view = useProjection('seerfarListing')
  if (view == null) return null
  const { draft } = view
  return (
    <section className={css.checklist} aria-label={t('listing')}>
      {draft.reference && <p><strong>{t('reference')}</strong> {draft.reference.title} · {draft.reference.sku}
        {' · '}{draft.reference.source} · {draft.reference.window}</p>}
      <p>{draft.fields.length === 0 ? t('checklist') : t('ownFacts')}</p>
      <Button variant="outline" size="sm" onClick={openDraft}>{t('view')}</Button>
    </section>
  )
}

const knownFields = ['titleRu', 'titleZh', 'descriptionRu', 'packageWeight', 'images', 'quote', 'category'] as const

type KnownField = (typeof knownFields)[number]
type SaveStatus = Awaited<ReturnType<DraftActions['saveField']>>['status']

function knownField(key: string): key is KnownField {
  return knownFields.some(field => field === key)
}

function isImageField(key: string): boolean {
  return key === 'images' || key.startsWith('image-')
}

function fieldLabel(t: Translate, field: ListingField): string {
  if (isImageField(field.key)) return t('images')
  return knownField(field.key) ? t(field.key) : field.label
}

function imageLabel(t: Translate, images: ListingView['images'], value: string): string {
  return images.find(image => image.attachmentId === value)?.name ?? t('uploadedImage')
}

function ValueLine({ t, data, images }: { t: Translate; data: ListingValue | null; images?: ListingView['images'] | undefined }) {
  if (!data?.value) return <span className={css.source}>{t('missing')}</span>
  const source = data.source === 'operator' || data.source === 'model' ? t(data.source) : data.source
  const shown = images === undefined ? data.value : imageLabel(t, images, data.value)
  return <span>{shown} {data.unit}<span className={css.source}> · {source}</span></span>
}

interface FieldEditorProps extends DraftActions {
  readonly draft: ListingDraft
  readonly images: ListingView['images']
  readonly t: Translate
  readonly field?: ListingField | undefined
  readonly close: () => void
}

function FieldEditor({ draft, images, t, field, saveField, close }: FieldEditorProps) {
  const [revision, setRevision] = useState(draft.revision)
  const [sku, setSku] = useState(field?.sku ?? '')
  const [key, setKey] = useState(field?.key ?? 'titleRu')
  const [label, setLabel] = useState(field?.label ?? '')
  const [value, setValue] = useState(field?.saved?.value ?? '')
  const [unit, setUnit] = useState(field?.saved?.unit ?? '')
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<SaveStatus>()
  const currentSku = sku.trim() || null
  const current = draft.fields.filter(item => item.sku === currentSku).find(item => item.key === key)
  const savedValue = current === undefined ? null : current.saved
  const conflict = !pending && (status === 'conflict' || draft.revision !== revision)
  const image = isImageField(key)
  const option = image ? t('images') : knownField(key) ? t(key) : label.trim()

  async function submit(action: ListingEdit['action']) {
    if (pending || conflict || option === '') return
    const fieldKey = field === undefined && image ? `image-${randomUUID()}`
      : key === 'custom' ? `field-${randomUUID()}` : key
    const coordinates = { sku: sku.trim() || null, key: fieldKey }
    const edit: ListingEdit = action === 'set' ? { ...coordinates, action, label: option, value, unit } : { ...coordinates, action }
    setPending(true)
    const result = await saveField(revision, edit)
    setPending(false)
    if (result.status === 'saved') { close(); return }
    setStatus(result.status)
  }

  return (
    <form className={css.form} onSubmit={(event) => { event.preventDefault(); void submit('set') }}>
      {field === undefined && <>
        <label>{t('sellerSku')}<Input value={sku} placeholder={t('skuPlaceholder')} onChange={(event) => { setSku(event.target.value) }} /></label>
        <label>{t('field')}
          <select value={key} onChange={(event) => { setKey(event.target.value) }}>
            {knownFields.map(item => <option value={item} key={item}>{t(item)}</option>)}
            <option value="custom">{t('attribute')}</option>
          </select>
        </label>
      </>}
      {!image && !knownField(key) && <label>{t('label')}<Input value={label} onChange={(event) => { setLabel(event.target.value) }} required /></label>}
      {field !== undefined && <p><strong>{fieldLabel(t, field)}</strong></p>}
      {image ? <label>{t('images')}
        <select value={value} onChange={(event) => { setValue(event.target.value) }}>
          <option value="">{t('selectImage')}</option>
          {images.map(item => <option key={item.attachmentId} value={item.attachmentId}>{item.name ?? t('uploadedImage')}</option>)}
        </select>
      </label> : <>
        <label>{t('value')}<textarea value={value} onChange={(event) => { setValue(event.target.value) }} /></label>
        <label>{t('unit')}<Input value={unit} onChange={(event) => { setUnit(event.target.value) }} /></label>
      </>}
      {current?.proposed && <div className={css.proposal}>
        <p>{t('proposed')} <ValueLine t={t} data={current.proposed} images={image ? images : undefined} /></p>
        <div className={css.actions}>
          <Button type="button" variant="outline" size="sm" disabled={pending || conflict} onClick={() => { void submit('accept') }}>{t('accept')}</Button>
          <Button type="button" variant="ghost" size="sm" disabled={pending || conflict} onClick={() => { void submit('dismiss') }}>{t('dismiss')}</Button>
        </div>
      </div>}
      {conflict && <div className={css.proposal} role="alert">
        <p>{t('conflict')}</p><p>{t('current')} <ValueLine t={t} data={savedValue} images={image ? images : undefined} /></p>
        <Button type="button" variant="outline" size="sm" disabled={pending}
          onClick={() => { setRevision(draft.revision); setStatus(undefined) }}>{t('conflictChoice')}</Button>
      </div>}
      {status !== undefined && status !== 'conflict' && status !== 'saved' && <p role="alert">{t(status === 'invalid' ? 'invalid' : 'failure')}</p>}
      <div className={css.actions}>
        <Button type="submit" variant="primary" size="sm" disabled={pending || conflict || option === ''}>{t(pending ? 'saving' : 'save')}</Button>
        <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={close}>{t('cancel')}</Button>
      </div>
    </form>
  )
}

function DraftFields({ view: { draft, images }, t, saveField }: { view: ListingView; t: Translate } & DraftActions) {
  const [editing, setEditing] = useState<ListingField | 'new'>()
  const close = () => { setEditing(undefined) }
  const groups = Map.groupBy(draft.fields, field => field.sku)
  return (
    <section className={css.draft} aria-label={t('draft')}>
      <header><h2>{t('draft')}</h2><p className={css.source}>{t('templatePending')}</p></header>
      {draft.fields.length === 0 && <p>{t('empty')}</p>}
      {[...groups].map(([sku, fields]) => <section className={css.group} key={sku === null ? 'product' : `sku:${sku}`}>
        <h3>{sku === null ? t('shared') : `${t('sellerSku')} ${sku}`}</h3>
        <ul>{fields.map(field => <li className={css.field} key={field.key}>
          <div className={css.fieldHeader}><strong>{fieldLabel(t, field)}</strong>
            <Button variant="ghost" size="sm" disabled={editing !== undefined} onClick={() => { setEditing(field) }}>{t('edit')}</Button>
          </div>
          <ValueLine t={t} data={field.saved} images={isImageField(field.key) ? images : undefined} />
          {field.proposed !== null ? <span className={css.source}>{t('pending')}</span>
            : field.confirmed && field.saved?.value && <span className={css.source}>{t('confirmed')}</span>}
          {editing !== undefined && editing !== 'new' && editing.key === field.key && editing.sku === sku
            && <FieldEditor draft={draft} images={images} t={t} field={editing} close={close} saveField={saveField} />}
        </li>)}</ul>
      </section>)}
      {editing === 'new' && <FieldEditor draft={draft} images={images} t={t} close={close} saveField={saveField} />}
      {editing === undefined && <Button variant="outline" size="sm" onClick={() => { setEditing('new') }}>{t('add')}</Button>}
    </section>
  )
}

/**
 * Render the saved Session projection and keep in-progress edits local to the tab.
 * @param props - scoped projection reader, mutation callback, and localized labels.
 * @returns the draft editor or its loading/unavailable state.
 */
/** Props of the right-sidebar draft tab. */
export type ListingDraftTabProps = Copy & InjectFace<DraftActions> & { readonly useProjection: DraftReader }

export function ListingDraftTab({ useProjection, t, saveField }: ListingDraftTabProps) {
  const view = useProjection('seerfarListing')
  if (view == null) return <p className={css.draft} role="status">{t(view === null ? 'noDraft' : 'loading')}</p>
  return <DraftFields view={view} t={t} saveField={saveField} />
}
