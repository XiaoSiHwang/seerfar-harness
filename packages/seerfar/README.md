---
description: "Package map for the Seerfar marketplace family: the query seam, the Open API provider, and the model-facing market tools."
kind: "package-group"
---

# seerfar/ — marketplace intelligence family

English | [中文](README.zh.md)

## Summary

The `seerfar/` packages let models ask Ozon and Wildberries marketplace questions through Seerfar: category demand, ranked products, market keywords, one product, its monthly sales trend, and the credit balance that pays for the calls. The family splits into a query seam, one Open API provider, and packages for market research and sourcing; the bundle in `bundle/seerfar-app` composes them with the analyst persona. Use it for read-only market research, not for listing, pricing, or stock changes, and treat every figure as a vendor estimate rather than audited sales.

## Table of Contents

- [Packages](#packages)
- [Related documentation](#related-documentation)
- [Dev Note](#dev-note)

-----

<a id="packages"></a>
## Packages

The [Seerfar bundle](../bundle/seerfar-app/README.md) composes these packages.

| Package | Role | ctx key |
|---|---|---|
| [`seerfar/`](seerfar/README.md) | Marketplace-query service: one `call()` over the query and result unions, plus `SeerfarError` | `ctx.seerfar` |
| [`seerfar-open-api/`](seerfar-open-api/README.md) | Serves the service over the Seerfar Open API with a per-call credential reference | provides `ctx.seerfar` |
| [`tool-seerfar/`](tool-seerfar/README.md) | Exposes six read-only market tools with projected columns and a source line | registers on `ctx.tools` |
| [`listing-expert/`](listing-expert/README.md) | Owns one versioned listing draft and a competitor handoff per expert Session | provides `ctx.seerfarListingExpert` |
| [`tool-product-selection/`](tool-product-selection/README.md) | Builds a sourcing shortlist within a credit budget and calculates RUB purchase-price ceilings | registers on `ctx.tools` |

-----

<a id="related-documentation"></a>
## Related documentation

Start with the seam, then the tool schemas the model sees.

- [Seerfar seam README](seerfar/README.md) — every query field, result kind, and error code.
- [Tools subsystem](../../docs/subsystems/tools.md) — tool registration, execution, and Session results.
- [Generated tool catalog](../../docs/tool-catalog.md#deepseek-aidsh-tool-seerfar) — the exact tool schemas, defaults, and descriptions.
- [Seerfar Open API documentation](http://doc.seerfar.cn) — the vendor's request and response fields.

<a id="dev-note"></a>
## Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

The vendor charges credits per call. A test suite must not reach the network; provider tests stub `fetch` and assert the request body rather than spending credits.

</details>
