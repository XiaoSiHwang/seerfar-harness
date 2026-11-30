---
description: "seerfar Remote 命名空间的宿主所有者：已挂载 Seerfar 网关解析的凭据引用与端点，以及设置页用来验证 Key 的配额探测。"
kind: "package-reference"
---

# @deepseek-ai/dsh-api-seerfar-controller

[English](README.md) | 中文

## 概述

客户端调用 `seerfar/describe` 获取下一次 Seerfar 请求将解析到的凭据引用与端点，调用 `seerfar/probe` 验证这些设置所持有的 Key。探测发出厂商最廉价的请求——配额读取——并返回 seam 声明的四项额度计数，或指出失败的阶段。两个方法都从已挂载的 `ctx.seerfar` 网关作答，因此设置页陈述的正是 Seerfar 工具将使用的配置，而无需自行解析凭据；两个方法都不会让 Key 跨越网络边界。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [进一步探索](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与延期工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

在提供 Key 输入框之前调用 `describe`：它返回 `apiKeyEnv`（设置页写入的凭据引用）与 `baseUrl`（下一次调用到达的端点）。该引用是部署配置的值，因此设置页无需知道 profile 选择了哪个引用名。`probe` 以三种结果之一作答。

- `ok` 携带 `credits`，即厂商报告的限额月额度与免费月额度计数。
- `missing` 表示该引用下解析不到凭据；设置页据此陈述 Key 未配置，而不是报告请求失败。
- `failed` 携带网关的消息。被拒绝的 Key、不可达的端点，以及缺少配额字段的 `200` 都在这里报告。

探测是计入账户的真实厂商请求，因此调用方只在用户操作或凭据变化时测试，从不按定时器测试。

### Remote 做什么、不做什么

Remote 是唯一入口：该服务不声明同进程 `Context` 合并，其服务的设置页也不自带凭据解析逻辑。它不能写入 Key——设置页通过 `credentials` 命名空间、以 `describe` 返回的引用写入——只通过该命名空间报告掩码预览。探测既不缓存答案，也不验证配置引用之外的内容；存储在另一个引用下的 Key 在这里不可见。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节——点击展开</summary>

`SeerfarController` 继承 `TypertRemoteService` 并注册 `seerfar` Remote 命名空间。`describe` 原样转发 `ctx.seerfar.describe()`，让网关保持凭据引用与端点解析的唯一所有者：`apiKeyEnv` 配置字段与启动环境只在一处读取，提供方与服务也永远不会给出不一致的答案。

`probe` 调用 `ctx.seerfar.call({ operation: 'quota' })` 并检查结果种类。seam 为每个查询固定一种结果种类，因此用其他种类回答配额查询的提供方无法支持连接测试，调用会以 `seerfar probe: a quota query returned <kind>` 拒绝。携带 `SEERFAR_CREDENTIAL_MISSING` 的 `SeerfarError` 变为 `missing`；其他 `SeerfarError` 变为带消息的 `failed`；不是 `SeerfarError` 的错误向外传播——调用方请求的是探测，意外失败属于缺陷而非可报告的结果。

`creditsOf` 只复制 `SeerfarCreditsView` 的四项计数，因此附加了额外厂商字段的提供方也无法把它们序列化到浏览器。

### 探测结果

| 结果 | 原因 | 页面行为 |
|---|---|---|
| `ok` | 配额读取返回了额度字段 | 陈述余额与免费月额度 |
| `missing` | `apiKeyEnv` 下解析不到凭据 | 陈述未配置 Key |
| `failed` | 其他任何 `SeerfarError` | 陈述网关消息 |

### 源码地图

| 文件 | 职责 |
|---|---|
| [`src/index.ts`](src/index.ts) | `SeerfarController`：`seerfar` Remote 命名空间、`describe` 与 `probe` |
| [`src/types.ts`](src/types.ts) | 公共 payload 类型：`SeerfarTargetView`、`SeerfarCreditsView`、`SeerfarProbeResult` |

Typert 生成由 `./typert` 与 `./remote` 导出的 Host 和 Client Remote 产物。

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [seerfar](../../seerfar/seerfar/README.zh.md) —— 本命名空间转发的网关服务及其映射的错误码。
- [seerfar-open-api](../../seerfar/seerfar-open-api/README.zh.md) —— 提供方，解析 `describe` 报告的 Key 与端点。
- [ui-settings-seerfar](../../client/ui-settings-seerfar/README.zh.md) —— 写入 Key 并调用探测的设置分区。
- [credentials](../../credentials/README.zh.md) —— 设置页写入所经的凭据引用 seam。

-----

<a id="model-experience"></a>
## 模型体验

无，因为这一配置面 API 不注册提示词、工具或会话事件。

#### KV Cache 影响

无；本包既不组装也不发送 provider 请求。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>


这些限制源于通过 seam 作答而非直接访问厂商。它们是当前的包约束，不是任务清单。

- **单一引用** —— 命名空间只报告部署配置的引用，从不列举宿主可能读取的其他名字。
- **只读配额** —— 探测以最廉价的请求验证 Key，不检查任何工具的端点或载荷。
- **不写 Key** —— 设置页经 `credentials` 写入；本包不能存储、移除或显示 Key。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

测试挂载一个桩网关，因此每种结果都无需真实厂商请求即可覆盖：describe 转发、四项计数投影、`missing`、`failed`、种类不符的拒绝，以及意外错误的传播。

</details>
