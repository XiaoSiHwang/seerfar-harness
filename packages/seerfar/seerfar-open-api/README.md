---
description: "The Seerfar Open API provider: endpoint, credential reference, request mapping, and error codes for ctx.seerfar."
kind: "package-reference"
---

# @deepseek-ai/dsh-seerfar-open-api

English | [中文](README.zh.md)

## Summary

`dsh-seerfar-open-api` implements `ctx.seerfar` over the Seerfar Open API at `https://api.seerfar.cn/open-api`. It maps one `SeerfarQuery` onto one vendor POST (or the quota GET), sends the bearer key, and maps the vendor envelope and status codes onto `SeerfarError`. Choose it when the Seerfar tools should read live marketplace data. Every request runs under a timeout budget and refuses HTTP redirects so the key cannot travel to a host the deployment did not configure.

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

Mount the provider beside the tools; a second provider for the same service fails loading.

```yaml
- name: '@deepseek-ai/dsh-seerfar-open-api'
  config:
    apiKeyEnv: SEERFAR_API_KEY
    timeoutMs: 30000
- name: '@deepseek-ai/dsh-tool-seerfar'
```

### Configuration

| Field | Default | Meaning |
|---|---|---|
| `baseUrl` | `$SEERFAR_BASE_URL`, then `https://api.seerfar.cn` | Endpoint base; an explicit config wins over the environment |
| `apiKeyEnv` | `SEERFAR_API_KEY` | Credential reference resolved on every call |
| `timeoutMs` | `30000` | Upper bound on one request, including vendor processing time |

The key is read through the credential store on every call, so a stored credential or a rotated environment value applies to the next request without a restart. The provider never stores the key or writes it to a log.

### Endpoints

| Operation | Method and path |
|---|---|
| `quota` | `GET /open-api/quota` |
| `category` | `POST /open-api/category/detail/search/{platform}` |
| `hot-products` | `POST /open-api/productReport/search/{platform}` |
| `market-keywords` | `POST /open-api/market/search/{platform}` |
| `product` | `POST /open-api/product/detail/search/{platform}` |
| `sales-trend` | `POST /open-api/product/monthlySalesTrend/{platform}` |

A POST body carries every field the vendor accepts for that operation, with `null`, `[]`, or `''` for the ones the query did not set, because the vendor treats an absent field and an empty one differently for filters. `page` defaults to `{ pageNumber: 1, pageSize: 100 }`; the vendor caps `pageSize` at 100.

Page and product results carry an observation window when the vendor returns both dates. Compact Wildberries dates are normalized to `YYYY-MM-DD`.

### Failures

| Code | Cause |
|---|---|
| `SEERFAR_CREDENTIAL_MISSING` | The credential reference resolves to no value; no request is sent |
| `SEERFAR_HTTP_STATUS` | A non-2xx response, reported with the status and the first 200 characters of the body |
| `SEERFAR_API_ERROR` | The envelope `code` is neither `200` nor `6102` |
| `SEERFAR_INSUFFICIENT_CREDITS` | The envelope `code` is `6102` |
| `SEERFAR_MALFORMED_RESPONSE` | The body is not JSON, the envelope is not an object, or the payload does not match the operation |
| `SEERFAR_TRANSPORT` | The request failed before a response arrived; caller cancellation is rethrown unchanged |

Every vendor call spends credits. The query list in the [Seam README](../seerfar/README.md) names the six operations this provider serves; collecting a product, similar products, variants, and review analysis cost 3, 15, 1–3, and 200 credits per call respectively in the vendor's price list and stay out of this provider.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

### Design philosophy

The provider validates at exactly two places: the vendor envelope, which is external data, and the payload each operation is expected to return. Query values come from a typed caller inside the process, so they are not re-validated. Result mapping is per operation rather than generic because each payload has a different JSON structure; a shared "unwrap `data`" step would still leave six projections.

### Source map

| File | Role |
|---|---|
| [`src/wire.ts`](src/wire.ts) | Pure request building, filter expansion, envelope validation, and result projection |
| [`src/index.ts`](src/index.ts) | Plugin config, credential resolution, transport, and error mapping |

-----

<a id="further-exploration"></a>
## Further Exploration

- [dsh-seerfar](../seerfar/README.md) — the service interface this provider implements.
- [dsh-tool-seerfar](../tool-seerfar/README.md) — the tools that consume the projected results.
- [Seerfar Open API documentation](http://doc.seerfar.cn) — the vendor's authoritative request and response fields.
- [Generated configuration catalog](../../../docs/config-catalog.md#deepseek-aidsh-seerfar-open-api) — every accepted config field.

## Model Experience

Indirectly, through the tools that consume the service: the provider adds no prompt section, tool schema, or model-visible text of its own.

#### KV Cache effect

None: the provider contributes no prompt or tool declaration, so only the consuming tools' changes move cache reuse.

## Known Limitations and Deferred Work

- The provider sends one request per call; there is no batching or retry. A transport failure reaches the model as an error it can retry.
- Credit balances are read only by `seerfar_quota`; the provider does not pre-check the balance before a paid query.
- The quota GET sends no `Content-Type`; the vendor accepts it, but a proxy that requires one would need a change here.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

Vendor fixtures are recorded from the documented curl examples, not from live credits. When the vendor changes a field, update `src/wire.ts` and a fixture together; the projection tests fail loudly if a payload stops matching.

</details>
