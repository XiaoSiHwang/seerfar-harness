---
description: "Host owner of the seerfar Remote namespace: the credential reference and endpoint the mounted Seerfar gateway resolves, plus a quota probe a settings page calls to verify the key."
kind: "package-reference"
---

# @deepseek-ai/dsh-api-seerfar-controller

English | [中文](README.zh.md)

## Summary

Clients call `seerfar/describe` to learn which credential reference and endpoint the next Seerfar request resolves, and `seerfar/probe` to verify the key those settings hold. The probe issues the vendor's cheapest request, the quota read, and returns the four credit counts the seam declares, or names the stage that failed. Both methods answer from the mounted `ctx.seerfar` gateway, so a settings page states exactly what the Seerfar tools would use without resolving credentials itself; neither method carries the key across the wire.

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

Call `describe` before offering a key field: it returns `apiKeyEnv`, the credential reference the page writes, and `baseUrl`, the endpoint the next call reaches. The reference is the deployment's configured value, so a page never needs to know which reference name the profile chose. `probe` answers with one of three outcomes.

- `ok` carries `credits`, the limited and free monthly counts the vendor reported.
- `missing` means no credential resolves under the reference; the page states that the key is not configured rather than reporting a failed request.
- `failed` carries the gateway's message. A rejected key, an unreachable endpoint, and a `200` without the quota fields all report here.

A probe is a real vendor request that counts against the account, so a caller tests on user action or on a credential change, never on a timer.

### What the Remote does and does not do

The Remote is the only entry point: the service declares no same-process `Context` merge, and the page it serves holds no credential resolution logic of its own. It cannot write a key — the settings page writes through the `credentials` namespace under the reference `describe` returned — and it reports a masked preview only through that namespace. The probe neither caches its answer nor verifies anything beyond the configured reference; a key stored under another reference is invisible here.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

`SeerfarController` extends `TypertRemoteService` and registers the `seerfar` Remote namespace. `describe` forwards `ctx.seerfar.describe()` unchanged, so the gateway remains the single owner of credential-reference and endpoint resolution: the `apiKeyEnv` config field and the launch environment are read in one place, and a provider can never disagree with a service.

`probe` calls `ctx.seerfar.call({ operation: 'quota' })` and checks the result kind. The seam fixes one result kind per query, so a provider answering a quota query with another kind cannot support a connection test and the call rejects with `seerfar probe: a quota query returned <kind>`. A `SeerfarError` with `SEERFAR_CREDENTIAL_MISSING` becomes `missing`; any other `SeerfarError` becomes `failed` with its message; an error that is not a `SeerfarError` propagates, because the caller asked for a probe and an unexpected failure is a defect rather than a reportable outcome.

`creditsOf` copies exactly the four counts of `SeerfarCreditsView`, so a provider that attached extra vendor fields cannot serialize them to the browser.

### Probe outcomes

| Outcome | Cause | Page behavior |
|---|---|---|
| `ok` | The quota read returned the credit fields | States the balance and the free monthly allowance |
| `missing` | No credential resolves under `apiKeyEnv` | States that no key is configured |
| `failed` | Any other `SeerfarError` | States the gateway message |

### Source map

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | `SeerfarController`: the `seerfar` Remote namespace, `describe`, and `probe` |
| [`src/types.ts`](src/types.ts) | Public payload types: `SeerfarTargetView`, `SeerfarCreditsView`, `SeerfarProbeResult` |

Typert generates the Host and Client Remote artifacts exposed by `./typert` and `./remote`.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [seerfar](../../seerfar/seerfar/README.md) — the gateway service this namespace forwards to and the error codes it maps.
- [seerfar-open-api](../../seerfar/seerfar-open-api/README.md) — the provider that resolves the key and endpoint `describe` reports.
- [ui-settings-seerfar](../../client/ui-settings-seerfar/README.md) — the settings section that writes the key and calls the probe.
- [credentials](../../credentials/README.md) — the credential-reference seam the page writes through.

-----

<a id="model-experience"></a>
## Model Experience

None, as this configuration-surface API registers no prompt, tool, or session event.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>


These limits follow from answering through the seam rather than reaching the vendor directly. They are current package constraints, not a task backlog.

- **One reference** — the namespace reports the reference the deployment configured and never lists the other names a host may read.
- **Quota read only** — a probe verifies the key by its cheapest request; it does not check any tool's endpoint or payload.
- **No key write** — the page writes through `credentials`; this package cannot store, remove, or reveal a key.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

The tests mount a stub gateway, so every outcome is exercised without a vendor request: describe forwarding, the four-count projection, `missing`, `failed`, the wrong-kind rejection, and an unexpected error propagating.

</details>
