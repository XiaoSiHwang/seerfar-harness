# Seerfar marketplace

English | [中文](seerfar.zh.md)

Seerfar answers marketplace questions for Ozon and Wildberries, and carries one selected competitor into a Wildberries listing task. Four roles make up the family: the [query seam](../../packages/seerfar/seerfar/README.md) declares every request and result kind, the [Open API provider](../../packages/seerfar/seerfar-open-api/README.md) serves it with a per-call credential reference, the [market tools](../../packages/seerfar/tool-seerfar/README.md) and [sourcing shortlist](../../packages/seerfar/tool-product-selection/README.md) are consumers, and the [listing draft owner](../../packages/seerfar/listing-expert/README.md) keeps the operator's task.

## Marketplace query seam

`SeerfarQuery` selects one operation — quota, category, keyword, hot products, one product, or a monthly sales trend — through a discriminated `operation` field, and every platform-specific field is optional except `platform`. `SeerfarTarget` names the credential reference and base URL a call resolves. `SeerfarResult` is the matching discriminated union: `quota`, `page`, `product`, or `trend`, each carrying the observation window the vendor reported. Structures live in [the seam README](../../packages/seerfar/seerfar/README.md).

Every result is a vendor estimate. A caller that reports a figure states the query, the platform, and the observation window beside it.

## Remote namespace

`SeerfarController` owns the `seerfar` Remote namespace so a settings page states exactly what the tools will use without resolving credentials itself. `SeerfarTargetView` reports the credential reference and endpoint of the next call. `SeerfarProbeResult` reports either the four credit counts from the cheapest read or the stage that failed. Neither method carries the key across the wire.

## Listing draft

`ctx.seerfarListingExpert` owns one Wildberries task per Session. `ListingDraft` carries the expert identity, a positive revision, an optional `ExpertReference`, and the attributed `ListingField` values. `ExpertSelection` names a recorded sourcing call and the chosen candidate; the reference also copies the platform, source, and observation window, so a later Session reads no other Session's log.

`ListingView` pairs the draft with `ImageAttachmentRef` values submitted in the same Session, and `ListingImageView` is the model-facing projection of those images. `ObservedField` is one attributed observation: a seller SKU or `null` for shared product fields, a field key, a label, and a value with its unit and source. `ListingEdit` is one operator change, either a replacement or a decision about a staged proposal. `ListingSaveResult` and `ListingMergeResult` report the outcome: a saved revision, a conflict with the current one, or a refusal that left the prior revision in place.

Writes check the expected revision before appending the next draft, so a stale edit never overwrites a newer one. `session/engaged` retains a task that recorded operator work before its first model turn. The projection keeps the latest view and compact references to recorded `seerfar_select_products` results. See [the draft owner README](../../packages/seerfar/listing-expert/README.md) for admission, recovery, and the operator flow.

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

<a id="ctxseerfar--seerfargateway-abstract-seam"></a>

### `ctx.seerfar` — `SeerfarGateway` (abstract seam)

Marketplace data for Ozon and Wildberries. A query names the platform and the operation; the result keeps the vendor's field names so a consumer can cite exact observations. Every failure is a SeerfarError whose SeerfarErrorCode names the stage that failed and whose message is safe to show the user.

```ts cordis-catalog
/**
 * Runs one marketplace query.
 * @param query - the typed query naming the operation and platform.
 * @param signal - cancels the pending request; an aborted call rejects instead of returning partial data.
 * @returns the vendor data shaped for the query's operation.
 */
abstract call(query: SeerfarQuery, signal?: AbortSignal): Promise<SeerfarResult>

/**
 * Reports the credential reference and endpoint the next call resolves. A
 * settings surface addresses the key it writes with this reference, so it
 * never restates a deployment's credential naming.
 * @returns the credential reference and endpoint currently in force.
 */
abstract describe(): SeerfarTarget
```

Source: [`packages/seerfar/seerfar/src/index.ts`](../../packages/seerfar/seerfar/src/index.ts)

<a id="ctxseerfarcontroller--seerfarcontroller"></a>

### `ctx.seerfarController` — `SeerfarController`

Host service backing the generated `ctx.remote.seerfar` namespace.

```ts cordis-catalog
/**
 * Report the credential reference and endpoint the next call resolves.
 * @returns the reference a settings surface stores the key under, and the endpoint it reaches.
 */
@Remote('describe') describe(): SeerfarTargetView

/**
 * Verify the configured key with the vendor's cheapest request, the quota
 * read. A missing key and a failed request are outcomes the page reports
 * inline, so they return instead of rejecting the call.
 * @returns the reported credits, or which stage failed.
 */
@Remote('probe') async probe(): Promise<SeerfarProbeResult>
```

Source: [`packages/api/seerfar-controller/src/index.ts`](../../packages/api/seerfar-controller/src/index.ts)

<a id="ctxseerfarlistingexpert--listingexpert"></a>

### `ctx.seerfarListingExpert` — `ListingExpert`

The Seerfar-only Host service that owns the listing draft.

```ts cordis-catalog
/**
 * Read the task this Agent owns.
 * @param session - Session whose committed log is folded.
 * @returns the saved draft and its submitted images, or `null` outside an expert task.
 */
viewOf(session: Session): ListingView | null

/**
 * Read the draft as the listing tool reports it.
 * @param agent - Agent whose Session is read.
 * @returns the saved draft and image identities.
 * @throws {@link Error} when the Agent owns no listing task.
 */
read(agent: Agent): ListingReadResult

/**
 * Merge supplier evidence, or stage generated copy for review.
 * @param agent - Agent whose Session receives the revision.
 * @param revision - revision the model read before editing.
 * @param mode - `import` fills seller facts; `suggest` stages copy only.
 * @param fields - attributed observations matched by seller SKU and field key.
 * @returns the new saved draft, or a refusal that leaves the prior revision in place.
 */
merge(agent: Agent, revision: number, mode: 'import' | 'suggest', fields: readonly ObservedField[]): ListingMergeResult

/**
 * Open a listing task without a competitor or model request.
 * @param agent - newly created target Agent.
 * @param signal - caller cancellation before task admission.
 * @returns whether the task was initialized.
 */
@Remote('start') async start(agent: Agent, signal: AbortSignal): Promise<boolean>

/**
 * Start a task with the exact chosen candidate from an authorized source Session.
 * @param agent - newly created target Agent.
 * @param session - authorized source Session.
 * @param selected - completed tool call and seller selection.
 * @param signal - caller cancellation before task admission.
 * @returns whether the source matched a Wildberries candidate and the target was initialized.
 */
@Remote('startFromSelection') async startFromSelection(agent: Agent, session: Session, selected: ExpertSelection, signal: AbortSignal): Promise<boolean>

/**
 * Save one operator edit at the stated revision.
 * @param agent - authorized Agent owning the expert draft.
 * @param revision - exact version edited in the UI.
 * @param edit - targeted field change.
 * @returns the write result after the Session flush. A refusal leaves the prior revision in place.
 * @throws when the accepted revision cannot be confirmed durable.
 */
@Remote('save') async save(agent: Agent, revision: number, edit: ListingEdit): Promise<ListingSaveResult>
```

Types: [Agent](core.md) · [Session](session.md)

Source: [`packages/seerfar/listing-expert/src/index.ts`](../../packages/seerfar/listing-expert/src/index.ts)
<!-- END GENERATED cordis-surface -->
