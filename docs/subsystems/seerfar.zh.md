# Seerfar 市场

[English](seerfar.md) | 中文

Seerfar 回答 Ozon 与 Wildberries 的市场问题，并把一个所选竞品带入 Wildberries 上架任务。家族由四个角色组成：[查询 seam](../../packages/seerfar/seerfar/README.zh.md)声明每个请求与结果种类；[Open API 提供方](../../packages/seerfar/seerfar-open-api/README.zh.md)以每次调用解析的凭据引用实现它；[市场工具](../../packages/seerfar/tool-seerfar/README.zh.md)与[选品候选](../../packages/seerfar/tool-product-selection/README.zh.md)是消费方；[上架草稿所有者](../../packages/seerfar/listing-expert/README.zh.md)保存运营的任务。

## 市场查询 seam

`SeerfarQuery` 通过 `operation` 判别字段选择一个操作——配额、类目、关键词、热销商品、单个商品或月销趋势——除 `platform` 外，平台相关字段均为可选。`SeerfarTarget` 给出调用解析到的凭据引用与基础地址。`SeerfarResult` 是对应的判别联合：`quota`、`page`、`product` 或 `trend`，每项都带厂商报告的观察窗口。结构定义在[seam README](../../packages/seerfar/seerfar/README.zh.md)。

每个结果都是厂商估算。报告数字的调用方需同时说明查询、平台和观察窗口。

## Remote 命名空间

`SeerfarController` 拥有 `seerfar` Remote 命名空间，使设置页能准确说明工具将使用的配置，而无需自行解析凭据。`SeerfarTargetView` 报告下一次调用的凭据引用与端点。`SeerfarProbeResult` 报告最廉价读取得到的四项额度计数，或失败的阶段。两个方法都不让 Key 跨越网络边界。

## 上架草稿

`ctx.seerfarListingExpert` 为每个会话保有一项 Wildberries 任务。`ListingDraft` 包含专家标识、正数修订号、可选的 `ExpertReference` 以及带出处的 `ListingField` 值。`ExpertSelection` 指定一次已记录的选品调用与所选候选；参考还复制平台、来源和观察窗口，因此后续会话不读取其他会话的日志。

`ListingView` 把草稿与在同一会话提交的 `ImageAttachmentRef` 配对，`ListingImageView` 是这些图片面向模型的投影。`ObservedField` 是一条带出处的观察：自家货号或用于商品公共字段的 `null`、字段键、名称，以及带单位和来源的值。`ListingEdit` 是一次运营修改，要么替换字段，要么对待确认建议作出决定。`ListingSaveResult` 与 `ListingMergeResult` 报告结果：已保存的修订、与当前修订的冲突，或保留原修订的拒绝。

写入在追加下一版草稿前检查预期修订，因此过期修改不会覆盖较新版本。`session/engaged` 保留在首轮模型调用前已记录运营工作的任务。投影保存最新视图和已记录 `seerfar_select_products` 结果的精简引用。准入、恢复与运营流程见[草稿所有者 README](../../packages/seerfar/listing-expert/README.zh.md)。

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.zh.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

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

Types: [Agent](core.zh.md) · [Session](session.zh.md)

Source: [`packages/seerfar/listing-expert/src/index.ts`](../../packages/seerfar/listing-expert/src/index.ts)
<!-- END GENERATED cordis-surface -->
