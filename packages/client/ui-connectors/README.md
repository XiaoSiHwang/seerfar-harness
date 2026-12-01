---
description: "Enable the Connectors tab of the Plugins page to list, install, and open the official connectors and manage custom MCP servers."
kind: "package-bundle"
---

# @deepseek-ai/dsh-client-ui-connectors

English | [中文](README.zh.md)

## Summary

In Seerfar Web and Desktop, open **Plugins → Connectors** to browse official connectors and manage the profile’s MCP servers. The catalog and management dialog share the same installed plugins and MCP configuration as the rest of the profile.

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

Seerfar enables the tab by default. On other Web-based profiles, switch on **Connectors** on the plugin manager's installed list, or add `@deepseek-ai/dsh-client-ui-connectors` to `dsh.profile.bundles` in the target [profile](../../boot/app-boot/README.md#profiles).

Search for a connector by name or description and open its card. **Install** opens the Plugins install dialog at the running DSH version. After installation, enable the connector and use its account actions to connect or sign out. Signing out keeps the connector installed. **Try it** opens a new conversation with the first example as an editable draft. Selecting an example uses that example’s text. The original conversation keeps its draft.

Open **Custom connectors** to see all MCP servers in the current profile. The list shows each server’s source, connection state, and connected tool count. Profile server rows offer edit and enable controls. For entries provided by a plugin or by the manager’s Settings or YAML configuration, the list shows where to manage them.

**Add MCP server** opens a form for a Streamable HTTP URL with optional headers and no authentication, a bearer token, or OAuth. A local stdio server takes a command, arguments, environment variables, and an optional working directory. A new server is saved as `mcp-server-<name>` in the profile patch and is shared by all workspaces and conversations using that profile. Tokens and fields marked as secret are stored in the credential provider as references in the patch.

Desktop runs local commands on this computer. Web runs them on the Harness host. Confirm before starting a local command by saving, enabling, retrying, or testing its server. If the configuration is valid and the server cannot connect, the saved entry stays in the list. Open **Settings** to edit the entry or select **Retry** to restart the connection. The form retains its input after a refused save.

**Test connection** probes the saved server and reports the result and tool count. It is available on enabled entries with a clean form. Enabled OAuth rows also show their account controls in the form.

**Delete** removes a row declared by the profile patch and releases its grant and secrets when no other row uses them. An inherited editable row can be edited or disabled. A row with an unsupported configuration points to its YAML instead.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

The Web app declares `client-ui-connectors` as disabled. Seerfar and the optional Connectors bundle enable the same row. The Host entry provides the `connectors` service and the browser entry registers the catalog in `plugins.tab`. The catalog reads `pluginManager.listBundles` and uses the connector account store for account state. **Try it** uses `uiWorkspace.startFreshSession` to prepare the composer draft.

`connectors.actions` contributes the management button and `connectors.custom` renders the dialog. Both consume one `CustomServersController`, which opens `watchServers` on first use. `saveServer(draft, revision, id?)`, `removeServer(id, revision)`, and `setServerEnabled(id, enabled, revision)` use the revision of the configuration rows.

The Host reads editable configuration from [`ctx.configEditor.configuration()`](../../boot/config-editor/README.md) and runtime inventory from the [MCP manager](../../mcp/mcp-manager/README.md). `watchServers` publishes changes to either. The revision covers only configuration rows, so runtime status updates leave an open form’s revision valid.

The Host service runs one change at a time. It refuses a stale revision with `connectors/conflict`, which the section reports before it reopens the stream, and answers the first refused step with `connectors/refused`. A save validates the draft with the form's own rules and with the row plugin's `Config`, removes a dropped OAuth grant, writes the row with the editor's `insert()` or `editRow()`, stores the secrets, and deletes the secrets the row stopped using. A refused write stores nothing, and the manager connects the written row again once a secret it references is stored. A removal removes the grant, calls the editor's `remove()`, and deletes the server's secrets. A switch calls `pluginManager.setPluginEnabled`, which writes it to the profile patch, and any answer other than `applied` is a refusal. The grant of a server that is on is removed with `mcpManager.signOut`. For a server that is off or did not start, the service deletes the record its `oauth.credentialKey` names from credentials, unless another server row names the same record or the name of a server the manager holds forms its key: a connector's server keeps its grant under `mcp-client/<name>`.

While the MCP account service and the configuration editor run, the Host service registers each OAuth server row that is on with `ctx.mcpAccounts` under the key `mcp:<name>`, with copy that names the server, and follows the same changes as the stream. Each such row renders the `connector.account` Factory of [`ui-connector-account`](../../client/ui-connector-account/README.md) in its `status` presentation, and its page renders the `section` presentation. Server names that differ only in case, `-`, or `_` would share a credential reference and are refused, as are header or environment names of one server that map to one reference. A save is also refused when two of its secret rows would store their values under one reference, when another row uses one of its own `MCP_<NAME>_` references, when its draft keeps a stored secret under a reference the saved row does not use, or when a header or environment row is named `__jsExpr`, which the Loader would evaluate as a `!!js` expression.

- [Bundle patch](cordis.patch.yml)
- [Host source](src/index.ts)
- [Browser source](src/client/index.ts)
- [Tests](tests/)

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Plugins page](../../client/ui-plugin-manager/README.md) — page tabs and the install dialog.
- [MCP manager](../../mcp/mcp-manager/README.md) — the server rows the custom section writes and the probe it runs.
- [Configuration editor](../../boot/config-editor/README.md) — the row operations that write the profile patch.
- [Plugin manager](../../boot/plugin-manager/README.md) — the switch of a row and how a profile applies it.
- [MCP accounts](../../mcp/mcp-account/README.md) — the account of a server that authorizes with OAuth.
- [Connector account surfaces](../../client/ui-connector-account/README.md) — the Factory that shows an account's section or status.

-----

<a id="model-experience"></a>
## Model Experience

Indirectly, through the connector bundles its Install adds, the ones its switches enable or disable, and the custom MCP servers it saves: each connector owns its model-facing contributions, each enabled custom server contributes its tools through the MCP manager, and the tab adds no tools or prompt content.

#### KV Cache effect

The tab adds no model context. Installing a connector, or switching it on or off, changes later requests as that connector documents. Adding, switching, or removing a custom server changes the tools of later requests as the manager documents.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- The list names only connectors that DSH releases; a new connector adds its package name, copy, and icon here. A row's title and description are this package's copy and must follow the connector's own display title; no check compares the two.
- Rows show no account connection state; the connector's page shows it. The account guidance a connector offers after **Enable now** appears on the Installed tab.
- Installing needs the connector package published at the running DSH version; a development build installs connectors with `dsh plugin add` instead.
- A custom server cannot share its name with a server that a loaded connector registers, because the manager refuses the second registration of a name: a save under that name is refused, and when such a connector loads beside an existing custom server, whichever of the two registers second does not start. Both would keep their OAuth grant under `mcp-client/<name>`.
- The section shows a row's config as written, so a secret that a composition file holds as a plain value, instead of a credential reference, appears in the form.
- A row whose config a home patch or a command-line overlay overrides cannot be saved, and a switch that such a layer decides does not change.
- A server's page keeps the values it opened with: when the row changes elsewhere while the page is open, a save replaces the fields the form edits with the page's values.
- When a change made outside the tab, such as a hand edit of the profile patch, introduces a row that does not start, the Host applies the change but sends no list, because `app-boot/config-reload` follows only a reload that introduces no failed row. An open tab shows the change with its next list.
- An OAuth server whose row names no credential key needs a name of lowercase letters, digits, and `-` that starts with a letter, because the name then forms the credential key of its grant.
- A local command runs on the Host with the person's permissions, outside the sandbox.

-----

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
