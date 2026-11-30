---
description: "The Seerfar marketplace-data seam: the typed query and result interface that Seerfar providers implement and the Seerfar tools consume."
kind: "package-reference"
---

# @deepseek-ai/dsh-seerfar

English | [中文](README.zh.md)

## Summary

`dsh-seerfar` defines the marketplace-data service behind the Seerfar tools. It owns one `call()` method, the query union for quota, category detail, hot products, market keywords, product detail, and monthly sales trend, the result union keyed by `kind`, and the `SeerfarError` codes a provider reports. Choose it when composing a provider with the tools, or when writing another backend for the same queries. It unions Ozon and Wildberries behind one `platform` field so callers never branch on the marketplace.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

Mount exactly one provider before any consumer calls the service; a second provider makes the service ambiguous and loading fails.

```yaml
- name: '@deepseek-ai/dsh-seerfar-open-api'
  config:
    apiKeyEnv: SEERFAR_API_KEY
- name: '@deepseek-ai/dsh-tool-seerfar'
```

### Seam surface

`ctx.seerfar.call(query, signal?)` resolves with the result whose `kind` matches the query `operation`; `signal` cancels the pending vendor request.

| Operation | Query fields | Result |
|---|---|---|
| `quota` | none | `{ kind: 'quota', quota }` |
| `category` | `platform`, `categoryId`, filters, `page` | `{ kind: 'category', summary }` |
| `hot-products` | `platform`, filters, `page` | `{ kind: 'page', records, total, pageNumber, pageSize, pageCount, returned }` |
| `market-keywords` | `platform`, `keywords`, filters, `page` | `{ kind: 'page', records, total, pageNumber, pageSize, pageCount, returned }` |
| `product` | `platform`, `sku`, `dateRange` | `{ kind: 'product', product }` |
| `sales-trend` | `platform`, `sku` | `{ kind: 'trend', points }` |

Page and product results may include `observationWindow` with `start` and `end` as `YYYY-MM-DD` strings. The window identifies the dates the provider reported.

### Platform, filters, and pages

`SeerfarPlatform` is `'wb' | 'ozon'`; `quota` takes no platform because the Open API reports one balance per key. `filters` maps a vendor filter field to `{ min?, max? }` and is passed through without renaming, so the field names are the vendor's. `page` defaults are the provider's decision, not the seam's; the Open API provider sends `pageNumber: 1` and `pageSize: 100` when a query omits them.

### Failures

`SeerfarError extends HarnessError` with one of `SEERFAR_CREDENTIAL_MISSING`, `SEERFAR_TRANSPORT`, `SEERFAR_HTTP_STATUS`, `SEERFAR_API_ERROR`, `SEERFAR_INSUFFICIENT_CREDITS`, and `SEERFAR_MALFORMED_RESPONSE`. Consumers surface the message and may branch on the code; `SEERFAR_INSUFFICIENT_CREDITS` is the one failure that spending more credits cannot fix within the same call.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

### Design philosophy

One `call()` with discriminated unions replaces one abstract method per operation. The vendor exposes a POST per query family with near-identical request bodies, so six methods would duplicate the same dispatch logic; a single method also lets a provider reject an operation it does not implement with one code path. Results keep the vendor's field names rather than projecting a normalized marketplace schema, because the tools select the columns a decision needs and a lossy normalization would hide fields the tools might cite.

### Source map

| File | Role |
|---|---|
| [`src/types.ts`](src/types.ts) | Query, result, platform, value, and error-code types |
| [`src/index.ts`](src/index.ts) | `SeerfarGateway` service definition and the `ctx.seerfar` declaration |

-----

<a id="further-exploration"></a>
## Further Exploration

- [dsh-seerfar-open-api](../seerfar-open-api/README.md) — the Open API provider, its endpoint, credential reference, and error mapping.
- [dsh-tool-seerfar](../tool-seerfar/README.md) — the six model-facing tools over this service.
- [dsh-seerfar-app](../../bundle/seerfar-app/README.md) — the profile bundle that composes the provider, the tools, and the analyst persona.
- [Generated tool catalog](../../../docs/tool-catalog.md#deepseek-aidsh-tool-seerfar) — the exact schemas the tools expose.

## Model Experience

None, as the seam only declares a service and value types; the consumer package owns every tool schema, result rendering, and prompt sentence the model reads.

#### KV Cache effect

None: the seam contributes no prompt, schema, or tool declaration, so only its consumers' changes move cache reuse.

## Known Limitations and Deferred Work

- One provider implementation exists; a second would need a selection rule the seam does not define.
- The query union covers six read-only operations. Seller, review, variant, and keyword-mining endpoints stay out until a tool needs their cost and result shape.
- Filters are passed through unvalidated beyond their `min`/`max` numbers, so a vendor-side filter name that does not exist fails at the vendor rather than here.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

The seam has no implementation of its own. When adding an operation, extend the query and result unions and every provider together; a provider that ignores a new operation silently widens the gap between the seam and what the tools promise.

</details>
