// @vitest-environment jsdom
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ToolCallId } from '@deepseek-ai/dsh-llm/types'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { AttachmentId } from '@deepseek-ai/dsh-attachment/types'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { ListingDraft, ListingView } from '@deepseek-ai/dsh-seerfar-listing-expert/types'
import { en } from '../src/client/expert-locales.ts'
import { ExpertChecklist, ListingDraftTab, type DraftActions, type DraftReader } from '../src/client/ListingDraftTab.tsx'

afterEach(cleanup)

const t = makeTranslate(en)

function draft(fields: ListingDraft['fields'], revision = 2): ListingDraft {
  return { expert: 'wb-listing', revision, reference: null, fields }
}

function view(): ListingView {
  return { draft: draft([]), images: [] }
}

type ChecklistProps = Parameters<typeof ExpertChecklist>[0]

function showTab(value: ListingView | null | undefined, actions: DraftActions): HTMLElement {
  const useProjection: DraftReader = key => (key === 'seerfarListing' ? value : undefined)
  render(<ListingDraftTab t={t} useProjection={useProjection} saveField={actions.saveField} />)
  return screen.getByRole('region', { name: en.draft })
}

const saveField = vi.fn<DraftActions['saveField']>()

it('shows the loading and unavailable states before a draft exists', () => {
  const useProjection: DraftReader = () => undefined
  const { unmount } = render(<ListingDraftTab t={t} useProjection={useProjection} saveField={saveField} />)
  expect(screen.getByRole('status').textContent).toBe(en.loading)
  unmount()
  const nullProjection: DraftReader = () => null
  render(<ListingDraftTab t={t} useProjection={nullProjection} saveField={saveField} />)
  expect(screen.getByRole('status').textContent).toBe(en.noDraft)
})

it('lists saved fields by seller SKU with their source and review state', () => {
  const tab = showTab({
    ...view(),
    draft: draft([
      { sku: null, key: 'titleRu', label: 'Russian title', saved: { value: 'Контейнер', unit: '', source: 'model' }, confirmed: false, proposed: null },
      { sku: 'A', key: 'packageWeight', label: 'Package weight', saved: { value: '500', unit: 'g', source: 'quote.csv' }, confirmed: true, proposed: null },
      { sku: 'A', key: 'image-1', label: 'Photo', saved: { value: 'img-1', unit: '', source: 'operator' }, confirmed: false, proposed: { value: 'img-2', unit: '', source: 'sheet 2' } },
      { sku: 'A', key: 'custom', label: 'Custom attribute', saved: null, confirmed: false, proposed: null },
    ]),
    images: [{ attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1, name: 'front.png' }],
  }, { saveField })
  expect(within(tab).getByText(en.shared)).toBeTruthy()
  expect(within(tab).getByText('Seller SKU A')).toBeTruthy()
  expect(within(tab).getByText(en.confirmed)).toBeTruthy()
  expect(within(tab).getByText(en.pending)).toBeTruthy()
  expect(within(tab).getByText(/front\.png/)).toBeTruthy()
  expect(within(tab).getByText(en.missing)).toBeTruthy()
  expect(within(tab).getByText('Custom attribute')).toBeTruthy()
  expect(within(tab).getByText(/Operator/)).toBeTruthy()
  expect(within(tab).getByText(/Model/)).toBeTruthy()
})

it('adds a field for a seller SKU and saves it at the shown revision', async () => {
  saveField.mockResolvedValueOnce({ status: 'saved', revision: 3 })
  const tab = showTab(view(), { saveField })
  fireEvent.click(within(tab).getByRole('button', { name: en.add }))
  fireEvent.change(within(tab).getByRole('textbox', { name: en.sellerSku }).closest('label')!.querySelector('input')!, { target: { value: ' SELLER-A ' } })
  fireEvent.change(within(tab).getByRole('combobox', { name: en.field }), { target: { value: 'packageWeight' } })
  fireEvent.change(within(tab).getByRole('textbox', { name: en.value }), { target: { value: '620' } })
  fireEvent.change(within(tab).getByRole('textbox', { name: en.unit }), { target: { value: 'g' } })
  await act(async () => { fireEvent.click(within(tab).getByRole('button', { name: en.save })) })
  expect(saveField).toHaveBeenCalledExactlyOnceWith(2, {
    action: 'set', sku: 'SELLER-A', key: 'packageWeight', label: en.packageWeight, value: '620', unit: 'g',
  })
  expect(within(screen.getByRole('region', { name: en.draft })).queryByRole('textbox', { name: en.value })).toBeNull()
})

it('keeps the operator input when the revision moved on and offers the latest value', async () => {
  saveField.mockResolvedValueOnce({ status: 'conflict', revision: 5 })
  let latest: ListingView = view()
  const useProjection: DraftReader = key => (key === 'seerfarListing' ? latest : undefined)
  const { rerender } = render(<ListingDraftTab t={t} useProjection={useProjection} saveField={saveField} />)
  const tab = screen.getByRole('region', { name: en.draft })
  fireEvent.click(within(tab).getByRole('button', { name: en.add }))
  fireEvent.change(within(tab).getByRole('textbox', { name: en.value }), { target: { value: '620' } })
  await act(async () => { fireEvent.click(within(tab).getByRole('button', { name: en.save })) })
  expect(within(tab).getByRole('alert').textContent).toContain(en.conflict)
  expect(within(tab).getByRole('textbox', { name: en.value })).toHaveProperty('value', '620')
  expect(within(tab).getByRole('button', { name: en.save })).toHaveProperty('disabled', true)
  latest = { ...view(), draft: draft([], 5) }
  await act(async () => { rerender(<ListingDraftTab t={t} useProjection={useProjection} saveField={saveField} />) })
  fireEvent.click(within(tab).getByRole('button', { name: en.conflictChoice }))
  expect(within(tab).queryByRole('alert')).toBeNull()
})

it('reports a refused and a failed save beside the input', async () => {
  saveField.mockResolvedValueOnce({ status: 'invalid' })
  const tab = showTab(view(), { saveField })
  fireEvent.click(within(tab).getByRole('button', { name: en.add }))
  fireEvent.change(within(tab).getByRole('textbox', { name: en.value }), { target: { value: '1' } })
  await act(async () => { fireEvent.click(within(tab).getByRole('button', { name: en.save })) })
  expect(within(tab).getByRole('alert').textContent).toBe(en.invalid)
  saveField.mockResolvedValueOnce({ status: 'failed' })
  await act(async () => { fireEvent.click(within(tab).getByRole('button', { name: en.save })) })
  expect(within(tab).getByRole('alert').textContent).toBe(en.failure)
  fireEvent.click(within(tab).getByRole('button', { name: en.cancel }))
  expect(within(tab).queryByRole('textbox', { name: en.value })).toBeNull()
})

it('accepts or dismisses a staged value for the open field', async () => {
  saveField.mockResolvedValue({ status: 'saved', revision: 4 })
  const staged = {
    ...view(),
    draft: draft([
      { sku: 'A', key: 'packageWeight', label: 'Package weight',
        saved: { value: '500', unit: 'g', source: 'quote.csv' }, confirmed: true,
        proposed: { value: '450', unit: 'g', source: 'sheet 2' } },
    ]),
  }
  const tab = showTab(staged, { saveField })
  fireEvent.click(within(tab).getByRole('button', { name: en.edit }))
  expect(within(tab).getByText(/450/)).toBeTruthy()
  await act(async () => { fireEvent.click(within(tab).getByRole('button', { name: en.accept })) })
  expect(saveField).toHaveBeenCalledWith(2, { sku: 'A', key: 'packageWeight', action: 'accept' })
  fireEvent.click(within(tab).getByRole('button', { name: en.edit }))
  await act(async () => { fireEvent.click(within(tab).getByRole('button', { name: en.dismiss })) })
  expect(saveField).toHaveBeenCalledWith(2, { sku: 'A', key: 'packageWeight', action: 'dismiss' })
})

it('offers the submitted photos when the open field is an image reference', async () => {
  saveField.mockResolvedValueOnce({ status: 'saved', revision: 3 })
  const tab = showTab({
    ...view(),
    draft: draft([{ sku: 'A', key: 'images', label: 'Product images', saved: null, confirmed: false, proposed: null }]),
    images: [
      { attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1, name: 'front.png' },
      { attachmentId: brandString<AttachmentId>('img-2'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 },
    ],
  }, { saveField })
  fireEvent.click(within(tab).getByRole('button', { name: en.edit }))
  const select = within(tab).getByRole('combobox', { name: en.images })
  expect(within(select).getByText(en.uploadedImage)).toBeTruthy()
  fireEvent.change(select, { target: { value: 'img-1' } })
  await act(async () => { fireEvent.click(within(tab).getByRole('button', { name: en.save })) })
  expect(saveField).toHaveBeenCalledWith(2, {
    action: 'set', sku: 'A', key: 'images', label: en.images, value: 'img-1', unit: '',
  })
})

it('requires a label for a custom attribute before saving', async () => {
  const tab = showTab(view(), { saveField })
  fireEvent.click(within(tab).getByRole('button', { name: en.add }))
  fireEvent.change(within(tab).getByRole('combobox', { name: en.field }), { target: { value: 'custom' } })
  expect(within(tab).getByRole('button', { name: en.save })).toHaveProperty('disabled', true)
  fireEvent.change(within(tab).getByRole('textbox', { name: en.label }), { target: { value: 'Material' } })
  fireEvent.change(within(tab).getByRole('textbox', { name: en.value }), { target: { value: 'Plastic' } })
  saveField.mockResolvedValueOnce({ status: 'saved', revision: 3 })
  await act(async () => { fireEvent.click(within(tab).getByRole('button', { name: en.save })) })
  expect(saveField).toHaveBeenCalledWith(2, expect.objectContaining({ label: 'Material', value: 'Plastic' }))
})

it('shows the checklist only inside a listing task and opens the saved draft', () => {
  const openDraft = vi.fn()
  const withReference: ChecklistProps['useProjection'] = () => ({
    draft: { ...draft([]), reference: {
      sessionId: brandString<SessionId>('s'), callId: brandString<ToolCallId>('c'), sku: '12',
      title: 'Container', source: 'Seerfar', window: '2026-05',
    } },
    images: [],
  })
  const { unmount } = render(<ExpertChecklist t={t} useProjection={() => null} openDraft={openDraft} />)
  expect(screen.queryByRole('region', { name: en.listing })).toBeNull()
  unmount()
  render(<ExpertChecklist t={t} useProjection={withReference} openDraft={openDraft} />)
  const checklist = screen.getByRole('region', { name: en.listing })
  expect(within(checklist).getByText(/Container/)).toBeTruthy()
  expect(within(checklist).getByText(en.checklist)).toBeTruthy()
  fireEvent.click(within(checklist).getByRole('button', { name: en.view }))
  expect(openDraft).toHaveBeenCalledOnce()
})

it('adds a new image field under a generated key and ignores a blocked submit', async () => {
  saveField.mockResolvedValue({ status: 'saved', revision: 3 })
  const tab = showTab({
    ...view(),
    images: [{ attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 }],
  }, { saveField })
  fireEvent.click(within(tab).getByRole('button', { name: en.add }))
  fireEvent.change(within(tab).getByRole('combobox', { name: en.field }), { target: { value: 'images' } })
  fireEvent.change(within(tab).getByRole('combobox', { name: en.images }), { target: { value: 'img-1' } })
  await act(async () => { fireEvent.click(within(tab).getByRole('button', { name: en.save })) })
  const [revision, edit] = saveField.mock.calls.at(-1)!
  expect(revision).toBe(2)
  expect(edit.key.startsWith('image-')).toBe(true)
  expect(edit).toMatchObject({ action: 'set', sku: null, label: en.images, value: 'img-1', unit: '' })

  saveField.mockClear()
  fireEvent.click(within(tab).getByRole('button', { name: en.add }))
  fireEvent.change(within(tab).getByRole('combobox', { name: en.field }), { target: { value: 'custom' } })
  const form = within(tab).getByRole('button', { name: en.save }).closest('form')!
  await act(async () => { fireEvent.submit(form) })
  expect(saveField).not.toHaveBeenCalled()
})

it('shows proposals and conflicts on an image field', () => {
  const tab = showTab({
    ...view(),
    draft: draft([{ sku: 'A', key: 'image-1', label: 'Photo',
      saved: { value: 'img-1', unit: '', source: 'operator' }, confirmed: true,
      proposed: { value: 'img-2', unit: '', source: 'sheet 2' } }]),
    images: [{ attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 }],
  }, { saveField })
  expect(within(tab).getByText(en.uploadedImage)).toBeTruthy()
  fireEvent.click(within(tab).getByRole('button', { name: en.edit }))
  expect(within(tab).getByText(/sheet 2/)).toBeTruthy()
})

it('tells the seller to supply details once a task has fields', () => {
  const checklist = render(<ExpertChecklist t={t} useProjection={() => ({
    draft: draft([{ sku: 'A', key: 'packageWeight', label: 'Package weight', saved: null, confirmed: false, proposed: null }]),
    images: [],
  })} openDraft={vi.fn()} />)
  expect(checklist.container.textContent).toContain(en.ownFacts)
})

it('compares saved and proposed values on an image field after a conflict', async () => {
  saveField.mockResolvedValueOnce({ status: 'conflict', revision: 6 })
  const tab = showTab({
    ...view(),
    draft: draft([{ sku: 'A', key: 'images', label: 'Product images',
      saved: { value: 'img-1', unit: '', source: 'operator' }, confirmed: true, proposed: null }], 5),
    images: [
      { attachmentId: brandString<AttachmentId>('img-1'), mediaType: 'image/png', bytes: 1, width: 1, height: 1, name: 'front.png' },
      { attachmentId: brandString<AttachmentId>('img-2'), mediaType: 'image/png', bytes: 1, width: 1, height: 1 },
    ],
  }, { saveField })
  fireEvent.click(within(tab).getByRole('button', { name: en.edit }))
  await act(async () => { fireEvent.click(within(tab).getByRole('button', { name: en.save })) })
  expect(within(tab).getByRole('alert').textContent).toContain(en.conflict)
  expect(within(tab).getAllByText(/front\.png/)).toHaveLength(3)
})
