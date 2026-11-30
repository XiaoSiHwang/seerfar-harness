---
description: "Seerfar 市场数据 seam：Seerfar 提供方实现、Seerfar 工具消费的类型化查询与结果接口。"
kind: "package-reference"
---

# @deepseek-ai/dsh-seerfar

[English](README.md) | 中文

## 概述

`dsh-seerfar` 定义 Seerfar 工具背后的市场数据服务。它拥有一个 `call()` 方法、覆盖额度、类目详情、热销商品、市场热词、商品详情与月销趋势的查询联合、以 `kind` 区分的结果联合，以及提供方报告错误时使用的 `SeerfarError` 错误码。当需要把提供方与工具组合起来，或为同一组查询编写另一种后端时选择它。它用单个 `platform` 字段把 Ozon 与 Wildberries 统一起来，调用方无需按市场分支。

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

在任何消费者调用该服务之前挂载恰好一个提供方；挂载第二个提供方会使服务产生歧义并导致加载失败。

```yaml
- name: '@deepseek-ai/dsh-seerfar-open-api'
  config:
    apiKeyEnv: SEERFAR_API_KEY
- name: '@deepseek-ai/dsh-tool-seerfar'
```

### Seam 接口

`ctx.seerfar.call(query, signal?)` 解析出 `kind` 与查询 `operation` 对应的结果；`signal` 会取消挂起的提供方请求。

| 操作 | 查询字段 | 结果 |
|---|---|---|
| `quota` | 无 | `{ kind: 'quota', quota }` |
| `category` | `platform`、`categoryId`、filters、`page` | `{ kind: 'category', summary }` |
| `hot-products` | `platform`、filters、`page` | `{ kind: 'page', records, total, pageNumber, pageSize, pageCount, returned }` |
| `market-keywords` | `platform`、`keywords`、filters、`page` | `{ kind: 'page', records, total, pageNumber, pageSize, pageCount, returned }` |
| `product` | `platform`、`sku`、`dateRange` | `{ kind: 'product', product }` |
| `sales-trend` | `platform`、`sku` | `{ kind: 'trend', points }` |

分页和详情结果可带 `observationWindow`，其中 `start` 和 `end` 为 `YYYY-MM-DD` 字符串，记录提供方返回的实际观测日期。

### 平台、筛选与分页

`SeerfarPlatform` 为 `'wb' | 'ozon'`；`quota` 不接受平台，因为 Open API 按密钥报告一份余额。`filters` 把厂商筛选字段映射为 `{ min?, max? }` 并原样透传而不改名，因此字段名就是厂商的字段名。分页默认值由提供方决定，而非 seam；查询省略时，Open API 提供方发送 `pageNumber: 1` 与 `pageSize: 100`。

### 失败

`SeerfarError extends HarnessError`，错误码为 `SEERFAR_CREDENTIAL_MISSING`、`SEERFAR_TRANSPORT`、`SEERFAR_HTTP_STATUS`、`SEERFAR_API_ERROR`、`SEERFAR_INSUFFICIENT_CREDITS` 与 `SEERFAR_MALFORMED_RESPONSE` 之一。消费者展示消息并可按错误码分支；`SEERFAR_INSUFFICIENT_CREDITS` 是唯一无法通过在同一调用中投入更多积分解决的失败。

-----

<a id="understand-the-implementation"></a>
## 理解实现

### 设计理念

用一个带判别联合的 `call()` 取代每个操作一个抽象方法。厂商按查询族各暴露一个 POST，请求体几乎相同，因此六个方法会重复同一套分发逻辑；单一方法还让提供方能用一条代码路径拒绝它未实现的操作。结果保留厂商字段名，而不是投影出规范化的市场 schema，因为工具会挑选决策所需的列，而有损规范化会隐藏工具可能需要引用的字段。

### 源码映射

| 文件 | 角色 |
|---|---|
| [`src/types.ts`](src/types.ts) | 查询、结果、平台、值与错误码类型 |
| [`src/index.ts`](src/index.ts) | `SeerfarGateway` 服务定义与 `ctx.seerfar` 声明 |

-----

<a id="further-exploration"></a>
## 进一步探索

- [dsh-seerfar-open-api](../seerfar-open-api/README.zh.md)——Open API 提供方，及其端点、凭据引用与错误映射。
- [dsh-tool-seerfar](../tool-seerfar/README.zh.md)——构建在此服务之上的六个面向模型的工具。
- [dsh-seerfar-app](../../bundle/seerfar-app/README.zh.md)——组合提供方、工具与分析人设的 profile 包。
- [生成工具目录](../../../docs/tool-catalog.zh.md#deepseek-aidsh-tool-seerfar)——工具暴露的精确 schema。

<a id="model-experience"></a>
## 模型体验

无，因为该 seam 只声明服务与值类型；消费者包拥有模型读取的每个工具 schema、结果渲染与提示语句。

#### KV Cache effect

无：seam 不贡献任何提示、schema 或工具声明，因此只有其消费者的变化会影响缓存复用。

<a id="known-limitations-and-deferred-work"></a>
## 已知限制与延期工作

- 目前只有一个提供方实现；第二个实现需要 seam 尚未定义的选择规则。
- 查询联合覆盖六个只读操作。店铺、评论、变体与关键词挖掘端点暂不纳入，直到有工具需要其成本与结果结构。
- 筛选只校验 `min`/`max` 数字，字段名原样透传，因此不存在的厂商筛选名会在厂商侧失败，而不是在这里失败。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

seam 没有自己的实现。新增操作时，应同时扩展查询与结果联合以及每个提供方；忽略新操作的提供方会悄悄拉大 seam 与工具承诺之间的差距。

</details>
