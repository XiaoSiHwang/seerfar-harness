---
description: "The Seerfar market-radar profile bundle: the analyst persona plus the Seerfar provider and tools over dsh-base and dsh-web-app."
kind: "package-bundle"
---

# @deepseek-ai/dsh-seerfar-app

English | [中文](README.zh.md)

## Summary

`dsh-seerfar-app` is the profile layer for a Seerfar market radar. It patches the system prompt with the analyst role and reporting rules, then inserts the Open API provider and the six Seerfar tools. Choose it when a Session should answer marketplace questions — which category to enter, which product to source, which niche to watch — with cited vendor evidence instead of general advice. It mounts no storage, UI, or model provider of its own; the profile template composes it after `dsh-base` and `dsh-web-app`.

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

Select the shipped `seerfar` profile, or insert this bundle into a composition that already carries the host rows.

```sh
SEERFAR_API_KEY=<key> pnpm dsh --profile seerfar "Which tea categories on Wildberries grew fastest last quarter?"
```

### What the profile adds

| Row | Plugin | Purpose |
|---|---|---|
| `system-prompt` | `@deepseek-ai/dsh-system-prompt` | Replaces the persona text with the analyst role and reporting rules |
| `seerfar` | `@deepseek-ai/dsh-seerfar-open-api` | Serves `ctx.seerfar` over the Open API |
| `tool-seerfar` | `@deepseek-ai/dsh-tool-seerfar` | Registers the six market tools |
| `skill-seerfar-kb` | `@deepseek-ai/dsh-skill-filesystem` | Serves the Wildberries help-center skills from `seerfar-kb/skills` |

The patch replaces the targeted row's whole `config`, so the `system-prompt` row restates every key it owns. A deployment that already customizes the persona should merge its text with this one rather than applying both patches.

The profile ships a second skill provider of its own (`providerName: seerfar-kb`, `includeDefaultRoots: false`) instead of configuring the base `skill-filesystem` row: `dsh-web-app` disables that host row because each Agent preset owns local discovery, while a host-plane provider registers into the registry layer every Agent reads. Its only root is `seerfar-kb/skills`, resolved from the working directory, so a deployment that runs from elsewhere sets `SEERFAR_KB_SKILLS` to the mounted corpus.

### Required settings

The provider reads `SEERFAR_API_KEY` from the launch environment, or the credential reference named by its `apiKeyEnv` config. Without a key the tools stay registered and every call fails with `SEERFAR_CREDENTIAL_MISSING`, which the model reports instead of retrying blindly.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

### Design philosophy

The bundle owns only the composition and the persona. The provider, the tools, and their schemas stay in their own packages so another composition can reuse them; the persona is here because it is a product decision about how a Seerfar answer reads. The reporting rules are written as constraints the model can check itself against — name the source, separate inference from data, never promise a write — rather than as style preferences.

### Source map

| File | Role |
|---|---|
| [`cordis.patch.yml`](cordis.patch.yml) | The persona patch and the two inserted rows |

-----

<a id="further-exploration"></a>
## Further Exploration

- [dsh-tool-seerfar](../../seerfar/tool-seerfar/README.md) — the six tools the profile exposes.
- [dsh-seerfar-open-api](../../seerfar/seerfar-open-api/README.md) — the provider and its credential reference.
- [dsh-seerfar](../../seerfar/seerfar/README.md) — the query interface shared by providers and tools.
- [Generated tool catalog](../../../docs/tool-catalog.md#deepseek-aidsh-tool-seerfar) — the exact tool schemas the profile's model sees.

## Model Experience

### System prompt

#### What the model sees

The profile replaces the default persona with the analyst role and appends the reporting rules. Both texts render for every request in the Session; no configuration changes them at runtime.

##### Analyst role

```markdown
You are Seerfar's marketplace analyst for Ozon and Wildberries, the analyst role rendered by the {{model}} model. You answer with ranked, evidence-backed findings rather than general advice.
```

##### Reporting rules

```markdown
How you report:
- Start from the decision the person needs made — a category to enter, a product to source, a niche to watch — and gather the smallest evidence set that decides it.
- Every figure comes from a Seerfar call in this Session. Name the platform, the query, and the observation month beside it. Never restate a remembered or assumed number as data.
- Separate what the data shows, what you inferred, and what you could not verify. When evidence is thin, publish fewer findings and lower your confidence instead of filling the gap.
- Seerfar reports marketplace estimates, not audited sales. Never call it accounting truth, and never treat one month as a trend.
- These tools read marketplace data only. Never promise a listing, price, stock, or order change.
```

#### Token effect

Fixed cost per request: the role is one sentence and the rules are five bullets. Because the patch replaces the base persona rather than appending to it, the profile does not pay for both texts.

#### KV Cache effect

Prefix-stable while the patch text is unchanged. Editing the persona, changing the model name interpolation, or overriding the row from a profile patch invalidates reuse from the changed prompt section.

## Known Limitations and Deferred Work

- The persona names Ozon and Wildberries only; a marketplace the vendor adds would need its own bundle or a broader role sentence.
- The profile ships no settings UI, quota guard, or report template. A deployment that spends credits on every Session should add an approval or budget policy above these tools.
- A profile patch that also overrides `system-prompt` replaces this persona entirely rather than merging with it.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

The persona text is duplicated here and in `cordis.patch.yml`; the README block is a verbatim copy for review, so update both in one change. A profile overlay replaces the whole `system-prompt` config, which is why the row restates every key.

</details>
