---
description: "Seerfar 设置分区：Seerfar 插件所解析的 Open API 密钥、该密钥的来源，以及报告厂商额度的连接测试。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-settings-seerfar

[English](README.md) | 中文

## 概述

打开 **设置** 并选择 **Seerfar**，即可保存已挂载 Seerfar 插件所解析的 Seerfar Open API 密钥、查看该密钥来自凭据文件还是启动环境，并用厂商额度接口测试它。页面通过凭据域保存密钥，并将厂商报告的额度与已用额度并列显示；密钥本身不会进入浏览器。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [进一步探索](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)
- [开发者说明](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

**Seerfar** 分区包含密钥卡片、连接卡片和付费积分额度摘要。密钥卡片显示 **已配置** 或 **未配置**，展示已保存密钥的掩码预览及其旁的 **移除**，并提供一个密码输入框和 **保存**。从启动环境继承的密钥显示为来源说明而非已保存行，且没有 **移除**，因为没有已保存的内容可移除。已保存的密钥优先于启动环境，因此移除它会回落到环境变量而不是“没有密钥”。回车与按钮执行同一次保存；只有宿主接受写入后输入框才清空，被拒绝的写入会保留草稿并说明失败原因。

连接卡片列出端点并提供 **测试连接**。额度摘要展示当前密钥的付费积分总量、已用量和剩余量；剩余量等于总量减去已用量。打开分区时查询厂商额度接口，点击 **刷新** 可再次查询。未配置密钥或查询失败时页面会显示提示；已弃用的月免费积分字段不展示。

标题下的链接打开厂商文档，其中包含账号与密钥页面；本页面不会自行编造密钥。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节 — 点击展开</summary>

宿主半部是空的 `apply`，其存在只为让该包持有 Loader 行，由客户端模块系统为其提供浏览器半部。浏览器半部把 `SeerfarSection` 注册到设置外壳的 `settings.section` 插槽，顺序排在模型与智能体预设之后。

`SeerfarSectionController` 通过 `remote.seerfar.describe` 读取生效的凭据引用与端点，通过 `remote.credentials.describe` 读取该引用的状态，并通过 `remote.seerfar.probe` 执行连接测试。每次读取都写入同一个 `createSnapshotStore` 状态；已销毁页面的迟到结果会被丢弃，而目标或密钥读取失败会显示为带 **重试** 的加载失败。

`seerfar` 命名空间属于 `@deepseek-ai/dsh-api-seerfar-controller`，由它转发到 `ctx.seerfar` 网关。网关负责凭据解析、端点解析与错误码，因此页面陈述的是工具实际会使用的值，而不是自行解析。探测结果为带额度的 `ok`、无可用凭据的 `missing`，或带网关信息的 `failed`；返回 `200` 但缺少额度字段按失败处理。

页面由 `dsh-seerfar-app` 捆绑包挂载，该捆绑包同时挂载网关、工具与命名空间所有者；未启用该捆绑包的部署不会出现此分区。

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [seerfar](../../seerfar/seerfar/README.zh.md) — 密钥所服务的网关服务及其页面陈述的错误码。
- [seerfar-open-api](../../seerfar/seerfar-open-api/README.zh.md) — 解析页面所报告密钥与端点的提供方。
- [api-seerfar-controller](../../api/seerfar-controller/README.zh.md) — 浏览器半部所读取的 `seerfar` Remote 命名空间所有者。
- [credentials](../../credentials/README.zh.md) — 密钥写入所用的凭据引用接缝。
- [ui-settings](../ui-settings/README.zh.md) — 页面注册其 `settings.section` 插槽的设置外壳。

-----

<a id="model-experience"></a>
## 模型体验

无，因为这一浏览器侧设置界面不注册任何面向模型的表面；它保存的密钥只通过 Seerfar 工具的结果影响模型，而这些结果在描述读取内容时不包含密钥。

#### KV Cache 影响

无；本包既不组装也不发送 provider 请求。

## 已知限制与后续工作

<a id="known-limitations-and-deferred-work"></a>

- 页面只管理一个凭据引用，不会列出部署以其他名称读取的密钥。
- 端点覆盖仍属于配置；页面报告解析后的端点，但无法修改它。
- 额度探测只报告余额；单次请求的计费仍以厂商控制台为准。

-----

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

控制器测试针对桩 Remote 覆盖加载、保存、移除与探测结果；分区测试渲染每一种状态。`pnpm run test:coverage` 要求本包 `src` 全覆盖。

</details>
