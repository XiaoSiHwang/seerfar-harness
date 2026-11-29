---
description: "基于 ctx.seerfar 的 Seerfar 市场工具（seerfar_quota、seerfar_category、seerfar_hot_products、seerfar_market_keywords、seerfar_product、seerfar_sales_trend）。"
kind: "package-reference"
---

# @deepseek-ai/dsh-tool-seerfar

[English](README.md) | 中文

## 概述

`dsh-tool-seerfar` 为模型提供六个面向 Ozon 与 Wildberries 的只读工具：积分余额、类目需求、热销商品排名、市场热词、单个商品及其月销趋势。每个结果把厂商的行投影到选品决策会引用的列，并在末尾给出平台、查询，以及 Seerfar 只是估算市场需求而非审计销量的提醒。当 agent（智能体）需要在推荐商品之前判断某个市场是否值得进入时选择它。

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

在工具之前挂载提供方；插件会等待 `ctx.seerfar`，在它出现之前不注册任何内容。

```yaml
- name: '@deepseek-ai/dsh-seerfar-open-api'
  config:
    apiKeyEnv: SEERFAR_API_KEY
- name: '@deepseek-ai/dsh-tool-seerfar'
```

### 工具

| 工具 | 必填参数 | 可选参数 |
|---|---|---|
| `seerfar_quota` | 无 | 无 |
| `seerfar_category` | `platform`、`categoryId` | `date`、`limit` |
| `seerfar_hot_products` | `platform` | `categoryIds`、`keywords`、`searchDate`、`sortBy`、`limit`、`page` |
| `seerfar_market_keywords` | `platform` | `categories`、`keywords`、`matchType`、`searchDate`、`sortBy`、`limit`、`page` |
| `seerfar_product` | `platform`、`sku` | `dateRange`、`includeFbs` |
| `seerfar_sales_trend` | `platform`、`sku` | 无 |

`platform` 为 `wb` 或 `ozon`。`limit` 默认 20，厂商上限为 100；`page` 从 1 开始。省略的可选参数不会连同默认值一起发送，因此厂商自己的默认月份、排序与窗口生效。

### 读取结果

每个结果是一个文本块：表头行 `seerfar · <operation> · <platform>`、工具执行的查询、可选的 `Page N of M, X of Y rows.` 行、投影列的 markdown 表格，以及要求模型引用平台、查询与观测窗口的来源行。空页渲染为 `No rows matched the query.`，而不是只有表头的表格。`seerfar_sales_trend` 每月一行，厂商没有数据的月份保留 `null`，缺口因此可见而不是记为零。

### 失败

提供方失败（缺少密钥、传输错误、厂商错误码、积分耗尽）会成为错误工具结果并带有 `SeerfarError` 消息，模型可以报告或重试。schema 校验会在调用派发前拒绝错误的平台。

-----

<a id="understand-the-implementation"></a>
## 理解实现

### 设计理念

工具拥有面向模型的契约：名称、参数名、默认值、投影列、表格布局与来源行都在这里，而 `ctx.seerfar` 拥有厂商映射。投影只保留每个工具声明的列，从而限制每行的 token 量，并防止从未记录过的厂商字段悄悄出现在报告里。渲染的表格与结构化的 `output.rows` 来自同一次投影，因此读取行的 UI 与读取文本的模型引用相同的数字。

### 源码映射

| 文件 | 角色 |
|---|---|
| [`src/index.ts`](src/index.ts) | 注册、参数映射、字段投影、表格渲染 |

-----

<a id="further-exploration"></a>
## 进一步探索

- [dsh-seerfar](../seerfar/README.zh.md)——工具调用的查询与结果接口。
- [dsh-seerfar-open-api](../seerfar-open-api/README.zh.md)——把查询映射到 Open API 的提供方。
- [dsh-seerfar-app](../../bundle/seerfar-app/README.zh.md)——把这些工具与分析人设组合起来的 profile。
- [生成工具目录](../../../docs/tool-catalog.zh.md#deepseek-aidsh-tool-seerfar)——精确的 schema、默认值与描述。

<a id="model-experience"></a>
## 模型体验

### 工具 schema

#### 模型看到的内容

模型看到[生成工具目录](../../../docs/tool-catalog.zh.md#deepseek-aidsh-tool-seerfar)中的六个 schema。描述说明何时该用某个工具，例如在给商品排名之前先判断市场；`sortBy` 枚举每个工具接受的厂商键，`limit` 说明其 20 行默认值与 100 行上限。结果文本框架（`seerfar · hot-products · wb`、`Page 1 of 2, 1 of 40 rows.`、markdown 表格，以及 `Source: Seerfar estimates of marketplace demand, not audited sales facts.`）由渲染器固定，不受配置影响。

#### Token 影响

schema 成本由六个定义固定。结果成本随行数乘以投影列数增长：商品排名每行 19 列，市场热词 13 列，类目摘要 13 列，月销趋势 3 列。由于 `limit` 默认为 20，一次排名调用通常保持在 20 行上下，除非模型要求更多。

#### KV Cache effect

六个定义及其描述不变时前缀稳定；本包不注册提示段落，因此提示复用不依赖其状态。新增、移除或修改工具会改变声明的工具集，并从第一个变化的声明开始阻止复用。

<a id="known-limitations-and-deferred-work"></a>
## 已知限制与延期工作

- 这些工具只读。商品采集、编辑 listing 与改价在存在审批路径之前不纳入范围。
- 工具参数暴露类目 id、关键词、排序键与分页，但不暴露厂商的数值区间筛选；需要 `price >= X` 的调用方必须直接使用提供方。
- `seerfar_product` 以字符串接收 SKU，而 `seerfar_sales_trend` 以数字接收，因为厂商两个端点这样声明；模型必须按各自声明的类型传参。
- 来源行说明 Seerfar 是估算；工具无法把厂商数字与市场本身交叉验证。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

投影列清单就是兼容面：重命名列会改变已保存报告所引用的内容。修改描述或参数后要重新生成 `docs/tool-catalog.md`，否则文档门禁会因目录过期而失败。

</details>
