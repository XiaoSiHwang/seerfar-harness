/** Durable Seerfar expert task and listing draft data. */
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment/types'
import type { ToolCallId } from '@deepseek-ai/dsh-llm/types'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { SessionProjectionSummaryExcluded } from '@deepseek-ai/dsh-session-projection/types'

/** One recorded selection result and the seller's chosen competitor. */
export type ExpertSelection = {
  readonly callId: ToolCallId
  readonly sku: string
}

/** Marketplace evidence copied from the selected tool result. */
export type ExpertReference = ExpertSelection & {
  readonly sessionId: SessionId
  readonly title: string
  readonly source: string
  readonly window: string
}

/** A field value with its unit and the source identified by the seller or model. */
export type ListingValue = {
  readonly value: string
  readonly unit: string
  readonly source: string
}

/** Address of one listing-level or seller-SKU field. */
export type ListingFieldKey = {
  readonly sku: string | null
  readonly key: string
}

/** A saved field and any alternate value awaiting the operator's review. */
export type ListingField = ListingFieldKey & {
  readonly label: string
  readonly saved: ListingValue | null
  readonly confirmed: boolean
  readonly proposed: ListingValue | null
}

/** The expert task and its current revision, with a single draft per Session. */
export type ListingDraft = {
  readonly expert: 'wb-listing'
  readonly revision: number
  readonly reference: ExpertReference | null
  readonly fields: readonly ListingField[]
}

/** A field replacement, or an explicit decision about its current proposal. */
export type ListingEdit = ListingFieldKey & (
  | { readonly action: 'set'; readonly label: string; readonly value: string; readonly unit: string }
  | { readonly action: 'accept' | 'dismiss' }
)

/** Versioned outcome used by both the browser and the expert tool. */
export type ListingSaveResult =
  | { readonly status: 'saved' | 'conflict'; readonly revision: number }
  | { readonly status: 'unavailable' | 'invalid' }

/** A valid listing candidate from the recorded tool output. */
export interface ShortlistCandidate {
  readonly sku: string
  readonly title: string
}

/** Minimal data retained per recorded shortlist for historical handoffs. */
export interface RecordedShortlist {
  readonly platform: 'wb' | 'ozon'
  readonly source: string
  readonly window: string
  readonly candidates: readonly ShortlistCandidate[]
}

/** The saved draft and the images submitted in its owning Session. */
export type ListingView = {
  readonly draft: ListingDraft
  readonly images: readonly ImageAttachmentRef[]
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    /** Current saved draft in an expert Session. */
    seerfarListing: SessionProjectionSummaryExcluded<ListingView> | null
  }
}
