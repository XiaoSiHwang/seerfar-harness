---
kind: upgrade-guide
description: "Declare the Connectors plugin row when composing a profile without the Web app bundle."
---

# Connectors enables a row declared by the Web app

English | [中文](guide.zh.md)

## Change

The Connectors bundle enables the `client-ui-connectors` row declared by `@deepseek-ai/dsh-web-app`. A custom composition that selects the Connectors bundle without the Web app must supply that row. Web app profiles keep their saved configuration and bundle selections.

## Migration

1. In a custom composition without the Web app, remove `@deepseek-ai/dsh-client-ui-connectors` from `dsh.profile.bundles` and insert the plugin in the profile’s `cordis.patch.yml`.

   ```yaml
   - insert:
       - id: client-ui-connectors
         name: '@deepseek-ai/dsh-client-ui-connectors'
   ```

2. Restart the profile and open **Plugins → Connectors**.
