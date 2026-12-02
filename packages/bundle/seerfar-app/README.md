---
description: "The Seerfar market-radar profile bundle: the analyst persona plus the Seerfar provider and tools over dsh-base and dsh-web-app."
kind: "package-bundle"
---

# @deepseek-ai/dsh-seerfar-app

English | [中文](README.zh.md)

## Summary

`dsh-seerfar-app` is the profile layer for a Seerfar market radar. It patches the system prompt with the analyst role and reporting rules, then inserts the Open API provider, market tools, and budgeted sourcing shortlist. Choose it when a Session should answer marketplace questions — which category to enter, which product to source, which niche to watch — with cited vendor evidence instead of general advice. The profile template composes it after `dsh-base` and `dsh-web-app`.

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
pnpm dsh --profile seerfar
```

Open **Skill marketplace** in the sidebar to browse two Ozon skills and seven Wildberries skills. Filter by platform or search by name and use case. **Use** starts a new conversation with an editable slash invocation. The catalog and built-in instructions are available without access to an external marketplace.

In the chat, ask for a shortlist with a marketplace and credit budget. For example, ask to research FBS mugs on Wildberries with 14 Seerfar credits, a target margin of 20%, proportional fees of 15%, and other costs of 150 RUB per unit.

### What the profile adds

| Row | Plugin | Purpose |
|---|---|---|
| `system-prompt` | `@deepseek-ai/dsh-system-prompt` | Replaces the persona text with the analyst role and reporting rules |
| `seerfar` | `@deepseek-ai/dsh-seerfar-open-api` | Serves `ctx.seerfar` over the Open API |
| `tool-seerfar` | `@deepseek-ai/dsh-tool-seerfar` | Registers the six market tools |
| `tool-product-selection` | `@deepseek-ai/dsh-tool-product-selection` | Registers the budgeted sourcing shortlist |
| `skill-seerfar-built-in` | `@deepseek-ai/dsh-seerfar-app` | Loads nine marketplace skills and the listing expert instructions |
| `seerfar-listing-expert` | `@deepseek-ai/dsh-seerfar-listing-expert` | Starts and updates saved Wildberries listing drafts |
| `ui-skill-market` | `@deepseek-ai/dsh-client-ui-skill-market` | Adds the skill marketplace and expert directory to Seerfar Web and Desktop |
| `skill-seerfar-kb` | `@deepseek-ai/dsh-skill-filesystem` | Loads optional Ozon and Wildberries instructions for internal deployments |

The patch replaces the targeted row's whole `config`, so the `system-prompt` row restates every key it owns. A deployment that already customizes the persona should merge its text with this one rather than applying both patches.

The built-in provider reads `skills/` relative to the installed package. Its Seerfar workflows link to official seller references. Internal deployments can set `SEERFAR_KB_SKILLS` to the mounted corpus skills directory. Repository launches can also use the default `seerfar-kb/skills` path from the working directory. When the internal provider supplies a matching ID, it takes precedence over the built-in instructions.

### Required settings

The provider reads `SEERFAR_API_KEY` from the launch environment, or the credential reference named by its `apiKeyEnv` config. Without a key the tools stay registered and every call fails with `SEERFAR_CREDENTIAL_MISSING`, which the model reports instead of retrying blindly.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

### Design philosophy

The bundle owns the composition, persona, and Seerfar skill instructions. The Seerfar gateway, its tools and schemas, and the marketplace UI live in reusable packages. Both Seerfar skill providers register on the Host so every Agent preset can discover them through its scope chain.

### Source map

| File | Role |
|---|---|
| [`cordis.patch.yml`](cordis.patch.yml) | The persona patch and Seerfar plugin registrations |
| [`src/index.ts`](src/index.ts) | Built-in skill provider registration |
| [`skills/`](skills/) | Seerfar skill instructions distributed with the bundle |

-----

<a id="further-exploration"></a>
## Further Exploration

- [dsh-tool-seerfar](../../seerfar/tool-seerfar/README.md) — the six market tools.
- [dsh-tool-product-selection](../../seerfar/tool-product-selection/README.md) — the sourcing shortlist and purchase-price ceiling.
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
- Use seerfar_select_products for a sourcing shortlist. Obtain the seller's Seerfar credit budget and allocate it across all shortlist calls. Report any budget stop.
- Cite the platform, query, and observation window for Seerfar figures from this Session. Name the seller's inputs and calculations separately.
- For a requested selection CSV, create it from the shortlist result and use present to share the file with source windows and provisional statuses.
- Separate what the data shows, what you inferred, and what you could not verify. When evidence is thin, publish fewer findings and lower your confidence instead of filling the gap.
- Seerfar reports marketplace estimates, not audited sales. Never call it accounting truth, and never treat one month as a trend.
- These tools read marketplace data only. Never promise a listing, price, stock, or order change.
```

#### Token effect

Fixed cost per request: the role is one sentence and the rules are seven bullets. Because the patch replaces the base persona rather than appending to it, the profile does not pay for both texts.

#### KV Cache effect

Prefix-stable while the patch text is unchanged. Editing the persona, changing the model name interpolation, or overriding the row from a profile patch invalidates reuse from the changed prompt section.

## Known Limitations and Deferred Work

- The persona names Ozon and Wildberries only; a marketplace the vendor adds would need its own bundle or a broader role sentence.
- The selection budget applies to a single call to `seerfar_select_products`.
- A profile patch that also overrides `system-prompt` replaces this persona entirely rather than merging with it.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

The persona text is duplicated here and in `cordis.patch.yml`; the README block is a verbatim copy for review, so update both in one change. A profile overlay replaces the whole `system-prompt` config, which is why the row restates every key.

</details>
