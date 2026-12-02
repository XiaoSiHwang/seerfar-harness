/** Draft write rules: attributed fills, staged conflicts, and operator decisions. */
import { expect, it } from 'vitest'
import { applyListingEdits, mergeListingObservations } from '../src/listing-draft.ts'
import type { ListingDraft, ListingField } from '../src/types.ts'

const empty: ListingDraft = { expert: 'wb-listing', revision: 1, reference: null, fields: [] }
const weight: ListingField = {
  sku: 'A', key: 'packageWeight', label: 'Package weight',
  saved: { value: '500', unit: 'g', source: 'quote.csv' }, confirmed: true, proposed: null,
}

it('fills an empty field and stages a differing value instead of overwriting it', () => {
  const observed = { sku: 'A', key: 'packageWeight', label: 'Package weight', unit: 'g' }
  expect(mergeListingObservations(empty, [{ ...observed, value: '450', source: 'sheet 1' }], false)).toEqual([
    { sku: 'A', key: 'packageWeight', label: 'Package weight',
      saved: { value: '450', unit: 'g', source: 'sheet 1' }, confirmed: false, proposed: null },
  ])
  const held = mergeListingObservations({ ...empty, fields: [weight] },
    [{ ...observed, value: '450', source: 'sheet 2' }], false)
  expect(held).toEqual([{ ...weight, proposed: { value: '450', unit: 'g', source: 'sheet 2' } }])
  expect(mergeListingObservations({ ...empty, fields: [weight] },
    [{ ...observed, value: '500', source: 'quote.csv' }], false)).toEqual([weight])
})

it('never fills a field directly when the batch is generated copy', () => {
  expect(mergeListingObservations(empty, [
    { sku: null, key: 'titleRu', label: 'Russian title', value: 'Контейнер', unit: '', source: 'model' },
  ], true)).toEqual([{ sku: null, key: 'titleRu', label: 'Russian title',
    saved: null, confirmed: false, proposed: { value: 'Контейнер', unit: '', source: 'model' } }])
})

it('keeps an existing proposal until the operator decides', () => {
  const staged = mergeListingObservations({ ...empty, fields: [weight] },
    [{ sku: 'A', key: 'packageWeight', label: 'Package weight', value: '450', unit: 'g', source: 'sheet 2' }], false)
  expect(mergeListingObservations({ ...empty, fields: staged },
    [{ sku: 'A', key: 'packageWeight', label: 'Package weight', value: '400', unit: 'g', source: 'sheet 3' }], false))
    .toEqual([{ ...weight, proposed: { value: '400', unit: 'g', source: 'sheet 3' } }])
})

it('applies operator replacements and proposal decisions', () => {
  expect(applyListingEdits(empty, [
    { sku: 'A', key: 'packageWeight', action: 'set', label: 'Package weight', value: ' 500 ', unit: ' g ' },
  ])).toEqual([{ sku: 'A', key: 'packageWeight', label: 'Package weight',
    saved: { value: '500', unit: 'g', source: 'operator' }, confirmed: true, proposed: null }])

  expect(applyListingEdits({ ...empty, fields: [weight] }, [
    { sku: 'A', key: 'packageWeight', action: 'set', label: 'Package weight', value: '620', unit: 'g' },
  ])).toEqual([{ ...weight, saved: { value: '620', unit: 'g', source: 'operator' }, confirmed: true }])

  const staged: ListingDraft = { ...empty, fields: [{ ...weight, proposed: { value: '450', unit: 'g', source: 'x' } }] }
  expect(applyListingEdits(staged, [{ sku: 'A', key: 'packageWeight', action: 'accept' }]))
    .toEqual([{ ...weight, saved: { value: '450', unit: 'g', source: 'x' }, confirmed: true, proposed: null }])
  expect(applyListingEdits(staged, [{ sku: 'A', key: 'packageWeight', action: 'dismiss' }]))
    .toEqual([{ ...weight, confirmed: true, proposed: null }])
})

it('refuses a batch it cannot apply completely', () => {
  expect(applyListingEdits(empty, [])).toBeUndefined()
  expect(applyListingEdits(empty, [
    { sku: 'A', key: 'Not A Key', action: 'set', label: 'Label', value: '1', unit: '' },
  ])).toBeUndefined()
  expect(applyListingEdits(empty, [{ sku: 'A', key: 'packageWeight', action: 'accept' }])).toBeUndefined()
})
