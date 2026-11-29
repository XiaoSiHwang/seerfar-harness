---
description: "The Seerfar market tools (seerfar_quota, seerfar_category, seerfar_hot_products, seerfar_market_keywords, seerfar_product, seerfar_sales_trend) over ctx.seerfar."
kind: "package-reference"
---

# @deepseek-ai/dsh-tool-seerfar

English | [中文](README.zh.md)

## Summary

`dsh-tool-seerfar` gives the model six read-only tools for Ozon and Wildberries: credit balance, category demand, ranked products, market keywords, one product, and its monthly sales trend. Each result projects the vendor's rows onto the columns a selection decision cites, and closes with the platform, the query, and a reminder that Seerfar estimates marketplace demand rather than auditing sales. Choose it when an agent should judge whether a market is worth entering before recommending products.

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

Mount a provider before the tools; the plugin waits for `ctx.seerfar` and registers nothing until it exists.

```yaml
- name: '@deepseek-ai/dsh-seerfar-open-api'
  config:
    apiKeyEnv: SEERFAR_API_KEY
- name: '@deepseek-ai/dsh-tool-seerfar'
```

### Tools

| Tool | Required arguments | Optional arguments |
|---|---|---|
| `seerfar_quota` | none | none |
| `seerfar_category` | `platform`, `categoryId` | `date`, `limit` |
| `seerfar_hot_products` | `platform` | `categoryIds`, `keywords`, `searchDate`, `sortBy`, `limit`, `page` |
| `seerfar_market_keywords` | `platform` | `categories`, `keywords`, `matchType`, `searchDate`, `sortBy`, `limit`, `page` |
| `seerfar_product` | `platform`, `sku` | `dateRange`, `includeFbs` |
| `seerfar_sales_trend` | `platform`, `sku` | none |

`platform` is `wb` or `ozon`. `limit` defaults to 20 and the vendor caps it at 100; `page` is 1-based. Omitted optional arguments are not sent with defaults, so the vendor's own default month, sort, and window apply.

### Reading a result

Every result is one text block: a header line `seerfar · <operation> · <platform>`, the query the tool ran, an optional `Page N of M, X of Y rows.` line, a markdown table of the projected columns, and a source line asking the model to cite the platform, query, and observation window. An empty page renders `No rows matched the query.` instead of a header-only table. `seerfar_sales_trend` renders one row per month and keeps `null` for months the vendor has no data for, so a gap is visibly missing rather than zero.

### Failures

A provider failure (missing key, transport error, vendor code, exhausted credits) becomes an error tool result with the `SeerfarError` message, so the model can report it or retry. Schema validation rejects a wrong platform before the call is dispatched.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

### Design philosophy

The tools own the model-facing contract: names, argument names, defaults, projected columns, table layout, and the source line live here, while `ctx.seerfar` owns the vendor mapping. Projection keeps only the columns each tool advertises, which bounds tokens per row and prevents a vendor field that was never documented from quietly appearing in a report. The rendered table and the structured `output.rows` are produced from the same projection, so a UI that reads the rows and a model that reads the text cite identical numbers.

### Source map

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | Registration, argument mapping, field projection, table rendering |

-----

<a id="further-exploration"></a>
## Further Exploration

- [dsh-seerfar](../seerfar/README.md) — the query and result interface the tools call.
- [dsh-seerfar-open-api](../seerfar-open-api/README.md) — the provider that maps queries onto the Open API.
- [dsh-seerfar-app](../../bundle/seerfar-app/README.md) — the profile that pairs these tools with the analyst persona.
- [Generated tool catalog](../../../docs/tool-catalog.md#deepseek-aidsh-tool-seerfar) — the exact schemas, defaults, and descriptions.

## Model Experience

### Tool schemas

#### What the model sees

The model sees the six schemas in the [generated tool catalog](../../../docs/tool-catalog.md#deepseek-aidsh-tool-seerfar). Descriptions name when to reach for a tool, such as judging a market before ranking products; `sortBy` enumerates the vendor keys each tool accepts, and `limit` states its 20-row default and 100-row cap. The result text frame (`seerfar · hot-products · wb`, `Page 1 of 2, 1 of 40 rows.`, a markdown table, and `Source: Seerfar estimates of marketplace demand, not audited sales facts.`) is fixed by the renderer, not by configuration.

#### Token effect

Schema cost is fixed by the six definitions. Result cost grows with rows times projected columns: product rankings carry 19 columns per row, market keywords 13, category summaries 13, and the sales trend 3. Because `limit` defaults to 20, one ranking call stays near 20 rows unless the model asks for more.

#### KV Cache effect

Prefix-stable while the six definitions and their descriptions are unchanged; this package registers no prompt section, so prompt reuse does not depend on its state. Adding, removing, or editing a tool changes the declared tools and prevents reuse from the first changed declaration.

## Known Limitations and Deferred Work

- The tools are read-only. Collecting a product, editing a listing, and changing prices stay out of scope until an approval path exists.
- The tool arguments expose category ids, keywords, sort keys, and pages, but not the vendor's numeric range filters; a caller that needs `price >= X` must use the provider directly.
- `seerfar_product` takes the SKU as a string while `seerfar_sales_trend` takes it as a number, because the vendor's two endpoints declare it differently; a model must pass each in its declared type.
- The source line says Seerfar estimates; the tools cannot verify a vendor figure against the marketplace itself.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

The projected column lists are the compatibility surface: renaming a column changes what a saved report cited. Regenerate `docs/tool-catalog.md` after editing a description or parameter, or the documentation gates fail on a stale catalog.

</details>
