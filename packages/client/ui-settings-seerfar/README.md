---
description: "The Seerfar settings section: the Open API key the Seerfar plugins resolve, where that key comes from, and a connection test that reports the vendor credit quota."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-settings-seerfar

English | [中文](README.zh.md)

## Summary

Open **Settings** and select **Seerfar** to store the Seerfar Open API key the mounted Seerfar plugins resolve, see whether that key comes from the credential file or the launch environment, and test it against the vendor quota endpoint. The page writes the key through the credentials domain and compares credits with the quota the vendor reports; the key itself never reaches the browser.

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

The **Seerfar** section holds a key card, a connection card, and a paid credit quota summary. The key card states **Configured** or **Not configured**, shows a masked preview of the stored key with **Remove** beside it, and holds a password field with **Save**. A key inherited from the launch environment appears as a stated source instead of a stored row, and **Remove** is absent because nothing is stored to remove. A stored key overrides the launch environment, so removing it falls back to the environment variable rather than to no key. Enter submits the same save as the button; the field clears only after the Host accepts the write, and a refused write keeps the draft and states the failure.

The connection card lists the endpoint and offers **Test connection**. The quota summary shows total, used, and remaining paid credits for the configured key; remaining credits are total minus used. Opening the section queries the vendor quota endpoint, and **Refresh** repeats the query. Missing keys and failures are reported in place. Deprecated monthly free-credit fields are not displayed.

A link under the title opens the vendor documentation, which holds the account and key pages; this page never invents a key.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

The Host half is an empty `apply`, present only so the package holds a Loader row the client module system serves the browser half for. The browser half registers `SeerfarSection` into the settings shell's `settings.section` slot, ordered after Models and Agent presets.

`SeerfarSectionController` reads `remote.seerfar.describe` for the credential reference and endpoint in force, `remote.credentials.describe` for that reference, and `remote.seerfar.probe` for the connection test. Each read publishes into one `createSnapshotStore` state; a late answer from a disposed page is dropped, and a target or key read failure surfaces as a load failure with **Retry**.

The `seerfar` namespace belongs to `@deepseek-ai/dsh-api-seerfar-controller`, which forwards to the `ctx.seerfar` gateway. The gateway owns credential resolution, endpoint resolution, and error codes, so the page states what the tools would use rather than resolving anything itself. A probe reports `ok` with credits, `missing` when no credential resolves, or `failed` with the gateway message; a `200` without the quota fields counts as failed.

The page is mounted by the `dsh-seerfar-app` bundle, which also mounts the gateway, the tools, and the namespace owner; a deployment that omits the bundle gets the section nowhere.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [seerfar](../../seerfar/seerfar/README.md) — the gateway service the key feeds and the error codes the page states.
- [seerfar-open-api](../../seerfar/seerfar-open-api/README.md) — the provider that resolves the key and endpoint the page reports.
- [api-seerfar-controller](../../api/seerfar-controller/README.md) — the `seerfar` Remote namespace owner the browser half reads.
- [credentials](../../credentials/README.md) — the credential-reference seam the key writes through.
- [ui-settings](../ui-settings/README.md) — the settings shell whose `settings.section` slot the page registers into.

-----

<a id="model-experience"></a>
## Model Experience

None, as this browser-side settings surface registers nothing model-facing; the key it stores reaches a model only through the Seerfar tools' results, which name their reads without the key.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- The page manages one reference and never lists keys the deployment also reads under other names.
- Endpoint overrides stay in configuration; the page reports the resolved endpoint and cannot change it.
- A quota probe reports the balance only; per-request charges remain in the vendor console.

-----

<a id="dev-note"></a>
### Dev Note

The controller tests cover load, save, remove, and probe outcomes against a stub Remote; the section tests render each state. `pnpm run test:coverage` holds this package to full coverage of `src`.
