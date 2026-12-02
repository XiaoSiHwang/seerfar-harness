/** Draft validation and deterministic merges shared by the expert's tools and operator edits. */
import { z } from 'zod'
import type { ListingDraft, ListingEdit, ListingField, ListingFieldKey, ListingValue } from './types.ts'

const fieldKey = { sku: z.string().trim().min(1).nullable(), key: z.string().regex(/^[a-z][a-zA-Z0-9_-]*$/) }
const valueSchema = z.object({ value: z.string(), unit: z.string(), source: z.string().min(1) })

/** The canonical shape of an attributed model or supplier field observation. */
export const observedFieldSchema = z.object({ ...fieldKey, label: z.string().trim().min(1), ...valueSchema.shape })

/** One model or supplier observation for a known field or seller SKU. */
export type ObservedField = z.infer<typeof observedFieldSchema>

/** Persisted draft fields, including unresolved alternative values. */
export const listingFieldSchema = z.object({
  ...fieldKey,
  label: z.string().min(1),
  saved: valueSchema.nullable(),
  confirmed: z.boolean(),
  proposed: valueSchema.nullable(),
})

const sameField = (a: ListingFieldKey, b: ListingFieldKey): boolean => a.sku === b.sku && a.key === b.key

/**
 * Apply explicit operator edits in one transaction. Proposal decisions require a current proposal.
 * @param draft - current saved version.
 * @param edits - field replacements or decisions to apply.
 * @returns updated fields, or undefined when the entire batch must be refused.
 */
export function applyListingEdits(draft: ListingDraft, edits: readonly ListingEdit[]): ListingField[] | undefined {
  const fields = [...draft.fields]
  for (const edit of edits) {
    const index = fields.findIndex(field => sameField(field, edit))
    const field = fields[index]
    if (edit.action === 'set') {
      const candidate = listingFieldSchema.safeParse({
        sku: edit.sku, key: edit.key, label: edit.label.trim(),
        saved: { value: edit.value.trim(), unit: edit.unit.trim(), source: 'operator' },
        confirmed: true, proposed: null,
      })
      if (!candidate.success) return undefined
      const replacement = candidate.data
      if (index < 0) fields.push(replacement)
      else fields[index] = replacement
    } else {
      if (field?.proposed == null) return undefined
      fields[index] = {
        ...field,
        saved: edit.action === 'accept' ? field.proposed : field.saved,
        confirmed: edit.action === 'accept' || field.confirmed,
        proposed: null,
      }
    }
  }
  return edits.length === 0 ? undefined : fields
}

/**
 * Fill empty fields from evidence and stage changes to existing values. Generated copy always requires acceptance.
 * @param draft - current saved version.
 * @param observations - values mapped to known seller SKUs or listing-level fields.
 * @param suggest - whether this batch contains rewritten copy.
 * @returns updated fields with alternate values retained for operator review.
 */
export function mergeListingObservations(
  draft: ListingDraft, observations: readonly ObservedField[], suggest: boolean,
): ListingField[] {
  const fields = [...draft.fields]
  for (const observation of observations) {
    const { sku, key, label, value, unit, source } = observation
    const next: ListingValue = { value, unit, source }
    const index = fields.findIndex(field => sameField(field, observation))
    const current = fields[index] ?? { sku, key, label, saved: null, confirmed: false, proposed: null }
    if (current.saved?.value === value && current.saved.unit === unit) continue
    const canFill = !suggest && !current.saved?.value && current.proposed === null
    const updated = canFill ? { ...current, saved: next, confirmed: false } : { ...current, proposed: next }
    if (index < 0) fields.push(updated)
    else fields[index] = updated
  }
  return fields
}
