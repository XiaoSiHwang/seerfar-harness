---
description: "启用插件页的“连接器”标签，用来列出、安装和打开官方连接器，并管理自定义 MCP 服务器。"
kind: "package-bundle"
---

# @deepseek-ai/dsh-client-ui-connectors

[English](README.md) | 中文

## 概述

在 Seerfar Web 和 Desktop 中，打开**插件 → 连接器**即可浏览官方连接器并管理当前 profile 的 MCP 服务。目录和管理弹窗读取该 profile 的已安装插件和 MCP 配置。

## 目录

- [使用本包](#use-this-package)
- [实现原理](#understand-the-implementation)
- [延伸阅读](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

Seerfar 默认启用此标签。在其他使用 Web 客户端的 profile 中，可在插件管理器的已安装列表开启**连接器**，或将 `@deepseek-ai/dsh-client-ui-connectors` 加入目标 [profile](../../boot/app-boot/README.zh.md#profiles) 的 `dsh.profile.bundles`。

按名称或简介搜索连接器，然后打开卡片。**安装**在插件安装弹窗中选择与当前 DSH 版本一致的包。安装并启用后，可在详情中连接账号或退出登录。退出登录会保留已安装的连接器。**去试试**新建对话，并将第一条示例填入可编辑的输入框。点选示例会填入该条示例。原对话保留自己的草稿。

打开**自定义连接器**可查看当前 profile 的 MCP 服务。列表显示服务来源、连接状态和连接后的工具数量。profile 服务器行提供编辑和启用开关。插件注册的服务，以及通过管理器 Settings 或 YAML 配置的服务，在列表中显示各自的管理位置。

**添加 MCP 服务器**支持 Streamable HTTP，可填写 URL 和请求头，并选择无认证、Bearer 令牌或 OAuth。本地 stdio 接收命令、参数、环境变量和可选工作目录。新服务以 `mcp-server-<名称>` 写入 profile 补丁，供此 profile 下的所有工作区和对话使用。令牌和标记为密钥的字段保存在凭据服务中，补丁只保存引用。

Desktop 在此电脑运行本地命令，Web 在 Harness 主机运行。保存、启用、重试或测试服务时，如果会启动本地命令，需要先确认。配置有效但连接失败时，保留已保存的条目。可打开**设置**编辑，或点**重试**重新连接。保存被拒绝时，表单保留已输入的内容。

**测试连接**对已保存的服务器运行探测并显示结果和工具数量。服务已启用且表单没有未保存的修改时，可以测试连接。已启用的 OAuth 行还会在表单中显示账号操作。

**删除**移除由 profile 补丁声明的行，并清理其他行未使用的授权与密钥。可编辑的继承行支持修改和停用。配置无法由表单识别的行指向其 YAML。

-----

<a id="understand-the-implementation"></a>
## 实现原理

<details>
<summary>实现细节 — 点击展开</summary>

Web app 声明默认关闭的 `client-ui-connectors`。Seerfar 和可选的连接器 bundle 启用同一行。Host 入口提供 `connectors` 服务，浏览器入口向 `plugins.tab` 注册目录。目录通过 `pluginManager.listBundles` 读取已安装状态，通过连接器账号的 store 读取账号状态。**去试试**用 `uiWorkspace.startFreshSession` 准备对话草稿。

`connectors.actions` 提供管理入口，`connectors.custom` 渲染弹窗。两者共用一个 `CustomServersController`，首次使用时打开 `watchServers`。`saveServer(draft, revision, id?)`、`removeServer(id, revision)` 和 `setServerEnabled(id, enabled, revision)` 使用配置行的 revision。

Host 从 [`ctx.configEditor.configuration()`](../../boot/config-editor/README.zh.md) 读取可编辑配置，从 [MCP 管理器](../../mcp/mcp-manager/README.zh.md) 读取运行状态。`watchServers` 在两者发生变化时推送。revision 只跟踪配置行，因此运行状态变化不会使已打开的表单 revision 失效。

Host 服务一次只执行一个修改。它对过期的 revision 返回 `connectors/conflict`，区块报告冲突后重新打开流；遇到第一个被拒绝的步骤时返回 `connectors/refused`。保存时，服务用表单自己的规则和行插件的 `Config` 校验草稿，删除被去掉的 OAuth 授权，用编辑器的 `insert()` 或 `editRow()` 写入行，保存密钥，再删除这一行不再使用的密钥。写入被拒绝时不保存任何密钥；行引用的密钥保存之后，管理器会重新连接已写入的行。删除时，服务删除授权，调用编辑器的 `remove()`，再删除服务器的密钥。开关调用 `pluginManager.setPluginEnabled`，由它把开关写入 profile 补丁；`applied` 之外的任何结果都是拒绝。已开启的服务器的授权通过 `mcpManager.signOut` 删除。对于关闭或未能启动的服务器，服务从凭据服务中删除它的 `oauth.credentialKey` 所指的记录，除非另一个服务器行指向同一条记录，或者管理器中某个服务器的名称构成了这条记录的键：连接器的服务器把授权保存在 `mcp-client/<名称>` 下。

MCP 账号服务和配置编辑器运行期间，Host 服务把每个已开启的 OAuth 服务器行以键 `mcp:<名称>` 登记到 `ctx.mcpAccounts`，文案中写出服务器名，并跟随与流相同的变化。每个这样的行以 `status` 形式渲染 [`ui-connector-account`](../../client/ui-connector-account/README.zh.md) 的 `connector.account` 组件工厂，它的页面以 `section` 形式渲染。只在大小写、`-` 和 `_` 上不同的服务器名会共用同一个凭据引用，因此会被拒绝；同一个服务器中对应到同一个引用的请求头名或环境变量名同样会被拒绝。以下情况的保存也会被拒绝：其中两个密钥行会把值存到同一个引用下；另一个行使用了它自身的某个 `MCP_<名称>_` 引用；草稿把一个已保存的密钥留在保存后的行不使用的引用下；或者某个请求头或环境变量行名为 `__jsExpr`，Loader 会把它当作 `!!js` 表达式求值。

- [bundle 补丁](cordis.patch.yml)
- [Host 源码](src/index.ts)
- [浏览器源码](src/client/index.ts)
- [测试](tests/)

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [插件页](../../client/ui-plugin-manager/README.zh.md) — 页面标签和安装对话框。
- [MCP 管理器](../../mcp/mcp-manager/README.zh.md) — 自定义区块写入的服务器行和它运行的探测。
- [配置编辑器](../../boot/config-editor/README.zh.md) — 写入 profile 补丁的行操作。
- [插件管理器](../../boot/plugin-manager/README.zh.md) — 行的开关，以及 profile 如何应用它。
- [MCP 账号](../../mcp/mcp-account/README.zh.md) — 使用 OAuth 授权的服务器的账号。
- [连接器账号界面](../../client/ui-connector-account/README.zh.md) — 显示账号区块或状态的组件工厂。

-----

<a id="model-experience"></a>
## 模型体验

间接影响来自“安装”添加的连接器 bundle、开关启用或停用的连接器 bundle，以及保存的自定义 MCP 服务器：每个连接器负责自己面向模型的内容，每个已启用的自定义服务器通过 MCP 管理器提供工具，标签本身不增加工具或提示词。

#### KV Cache 效果

标签不增加模型上下文。安装连接器，或者开启、关闭连接器，会按该连接器的说明改变后续请求。添加、开关或删除自定义服务器会按管理器的说明改变后续请求的工具。

## 已知限制与后续工作

<a id="known-limitations-and-deferred-work"></a>

- 名单只包含 DSH 发布的连接器；新增连接器时，要在这里加上它的包名、文案和图标。每一行的名称和简介是本包的文案，须跟随连接器自身的显示名称，没有检查比对两者。
- 每一行不显示账号连接状态，连接状态在连接器的详情页查看。选择**立即启用**后，连接器提供的账号引导显示在“已安装”标签中。
- 安装要求连接器包已按当前 DSH 版本发布；开发构建改用 `dsh plugin add` 安装连接器。
- 自定义服务器不能与已加载连接器注册的服务器同名，因为管理器拒绝同一个名称的第二次注册：以这个名称保存会被拒绝；这样的连接器与已有的自定义服务器一同加载时，两者中后注册的那个无法启动。两者的 OAuth 授权也都会保存在 `mcp-client/<名称>` 下。
- 区块按原样显示行的配置，所以组合文件中以明文而不是凭据引用保存的密钥会出现在表单中。
- 配置被 home 补丁或命令行覆盖文件覆盖的行无法保存；由这类组合层决定的开关也不会改变。
- 服务器页面保留打开时的值：页面打开期间这一行在别处发生变化时，保存会用页面上的值替换表单所编辑的字段。
- 在标签之外做出的修改（例如手工编辑 profile 补丁）引入了无法启动的行时，Host 会应用这次修改，但不发送列表，因为 `app-boot/config-reload` 只在没有引入失败行的重新组合之后发出。已打开的标签要到下一次列表才显示这次修改。
- 行没有写凭据键的 OAuth 服务器，名称只能包含小写字母、数字和 `-`，并以字母开头，因为这时名称构成其授权的凭据键。
- 本地命令以用户权限在 Host 上运行，不经过沙箱。

-----

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文 — 点击展开</summary>

无。

</details>
