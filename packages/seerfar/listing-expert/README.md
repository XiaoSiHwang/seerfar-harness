---
description: "Open a Wildberries listing task, carry over one competitor, and edit the saved draft with revision checks."
kind: "package-reference"
---

# @deepseek-ai/dsh-seerfar-listing-expert

English | [中文](README.zh.md)

## Summary

Use a Seerfar expert Session to gather seller SKU data and review a Wildberries listing draft. Start from the expert directory or carry one competitor from an existing selection result. The same Session restores saved fields, image associations, and proposed changes.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)

-----

<a id="use-this-package"></a>
## Use this package

The [Seerfar bundle](../../bundle/seerfar-app/README.md) mounts the Host service alongside the [expert UI](../../client/ui-skill-market/README.md). Start an expert Session, send product records through its existing attachments, and open **View draft** to check or edit fields. Select a submitted photo to associate it with a seller SKU. Save each change explicitly. If a newer revision arrives before saving, the editor keeps the input for comparison.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Task admission and recovery</summary>

The Remote methods use authorized Session or Agent lookups. A candidate launch resolves the recorded `seerfar_select_products` result by call id and matches the selected SKU. The durable task keeps one WB competitor separate from all seller values. Launch records the draft and retains the Session before the first model turn. The projection keeps the latest revision, submitted images, and compact references to recorded shortlists. Operator edits and model updates check the expected revision before appending the next draft. A refusal leaves the existing version in place.

</details>

-----

<a id="model-experience"></a>
## Model Experience

### Tool schemas

#### What the model sees

The [tool catalog](../../../docs/tool-catalog.md#deepseek-aidsh-tool-listing-expert) gives the `seerfar_listing_draft` input schema the [tool package](../tool-listing-expert/README.md) registers. Read mode returns the saved competitor, attributed fields and submitted image identities. Import mode fills empty fields from seller evidence and stages differing values. Suggest mode stages Russian copy or its Chinese explanation for operator review. The tool is disclosed only in Sessions that recorded a listing task.

#### Token effect

The schema adds a fixed request cost in listing Sessions. A result grows with the saved fields, staged proposals and submitted images.

#### KV Cache effect

The schema carries no configuration. Tool disclosure changes once, when the task is admitted; later revisions keep the same declaration.

## Known Limitations and Deferred Work

- The pilot store template is required to validate a category and export a Wildberries import workbook. Until the mapping is installed, the draft remains available for editing and review. See the [implementation plan](../../../Seerfar专家功能实现方案.md) for pilot evidence.

<a id="dev-note"></a>
### Dev Note

None.
