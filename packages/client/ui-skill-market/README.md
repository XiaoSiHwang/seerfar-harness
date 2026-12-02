---
description: "The local Seerfar skill marketplace for Ozon and Wildberries."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-skill-market

English | [中文](README.zh.md)

## Summary

Open **Skill marketplace** in the Seerfar sidebar to find Ozon and Wildberries skills. Filter by platform or search by title or use case. Open a skill’s details and select a question under **Try it** to fill an editable draft in a new conversation. Select **Use** to write your own question for that skill.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

<a id="use-this-package"></a>
## Use this package

[The Seerfar bundle](../../bundle/seerfar-app/README.md) mounts the marketplace in Web and Desktop. The page reads its catalog locally. Selecting a skill uses the current Workspace, or the most recent Workspace when there is no current one.

<a id="understand-the-implementation"></a>
## Understand the implementation

Open **Experts** to start a Wildberries listing task, or use **Prepare listing** beside a Wildberries candidate. Both entries open a new Session and wait for the seller to send their records. **View draft** opens the saved fields in the right sidebar. The [Host expert service](../../seerfar/listing-expert/README.md) owns the version check and recovery.

The marketplace checks the new Session’s skill catalog to confirm the selected skill resolves to a Seerfar provider. If the skill is unavailable or a workspace skill takes precedence, the marketplace keeps the current view open and shows the reason. The new conversation’s draft starts with the slash invocation and includes the selected question when the user picks an example. The skill loads when the user sends the draft.

<a id="model-experience"></a>
## Model Experience

None, as this browser plugin prepares a draft for the existing skill invocation handler.

#### KV Cache effect

The marketplace does not assemble model requests.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- The catalog contains only the skills distributed in the Seerfar bundle.

<a id="dev-note"></a>
### Dev Note

The artifact build checks the catalog IDs against the packaged `SKILL.md` files. The Web replay test covers the composer handoff and same-name workspace skills.
