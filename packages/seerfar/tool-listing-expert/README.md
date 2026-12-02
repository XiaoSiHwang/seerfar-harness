---
description: "Read and update the Wildberries listing draft of a Seerfar expert Session."
kind: "package-reference"
---

# @deepseek-ai/dsh-tool-listing-expert

English | [中文](README.zh.md)

## Summary

Use `seerfar_listing_draft` in a Seerfar listing task to read the saved draft, import seller facts by seller SKU, and stage Russian copy for operator review. The tool is disclosed only in Sessions that own a listing task, so other Seerfar Sessions never see it.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)

-----

<a id="use-this-package"></a>
## Use this package

The [Seerfar bundle](../../bundle/seerfar-app/README.md) mounts this package after [its draft owner](../listing-expert/README.md). Mount it in a composition that already provides `ctx.tools`, `ctx.agents`, `ctx.sessions`, and `ctx.seerfarListingExpert`.

```yaml
- name: '@deepseek-ai/dsh-tool-listing-expert'
```

The plugin registers no configuration.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Disclosure and validation</summary>

The plugin registers the tool in its own `AgentToolRegistry` and includes that registry in `ctx.tools`. An Agent receives the tool only once its Session records a listing task, and the check reruns for Agents created after startup. Argument parsing requires the seller SKU, field key, label, value, unit, and source for every observation. Revision conflicts and rejected edits return a tool result instead of throwing; malformed arguments and a missing task throw `ToolArgsError` and `ToolContextUnavailableError`.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Draft owner](../listing-expert/README.md) — task admission, revisions, and recovery.
- [Seerfar bundle](../../bundle/seerfar-app/README.md) — the profile that mounts both packages.

<a id="model-experience"></a>
## Model Experience

### Tool schemas

#### What the model sees

The [tool catalog](../../../docs/tool-catalog.md#deepseek-aidsh-tool-listing-expert) gives the `seerfar_listing_draft` input schema: a mode, an optional expected revision, and an array of attributed field observations. A result is JSON text carrying the saved draft and submitted image identities.

#### Token effect

The schema contributes a fixed request cost in Sessions that disclose it. A result grows with the saved fields, staged proposals, and submitted images.

#### KV Cache effect

The schema carries no configuration. The disclosure changes once per Session, when the task is admitted; later revisions keep the same declaration.

## Known Limitations and Deferred Work

- The tool cannot validate a category or export a Wildberries workbook. Those steps need the pilot store template.
- A Session admits one draft. Starting a second task requires a new expert Session.

<a id="dev-note"></a>
### Dev Note

None.
