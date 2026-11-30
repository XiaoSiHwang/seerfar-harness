---
description: "The local Seerfar skill marketplace for Ozon and Wildberries."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-skill-market

English | [中文](README.zh.md)

## Summary

Open **Skill marketplace** in the Seerfar sidebar to find Ozon and Wildberries skills. Filter by platform or search by title or use case. Open a card for an example question, or select **Use** to prefill an editable skill invocation in a new conversation.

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

The browser registers the sidebar entry and main panel. It uses the new Session’s skill catalog to verify the selected skill resolves to a Seerfar provider. A missing or conflicting skill leaves the user on the market with an error. A match opens a new composer with the slash invocation ready for editing and sending.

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
