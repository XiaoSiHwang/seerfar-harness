---
description: "按 Seerfar 积分预算筛选 Wildberries 和 Ozon 商品，返回证据和卢布采购价上限。"
kind: "package-reference"
---

# @deepseek-ai/dsh-tool-product-selection

[English](README.md) | 中文

## 概述

`seerfar_select_products` 从一页 Seerfar 商品排名中筛选候选，并在卖家批准的积分与请求数预算内查询商品详情和月销量。卖家提供成本与目标利润率时，工具计算单件商品的卢布采购价上限。

## 目录

- [执行选品](#run-a-selection)
- [阅读候选清单](#read-the-shortlist)
- [模型体验](#model-experience)
- [已知限制与延期工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

<a id="run-a-selection"></a>
## 执行选品

[Seerfar bundle](../../bundle/seerfar-app/README.zh.md) 默认挂载工具。自定义 profile 可将其与 `ctx.seerfar` 提供方一起挂载。必填参数包括平台 `wb` 或 `ozon`、类目或关键词，以及 `maxCredits`。可选条件包括观测月份、履约方式、价格、销量和评价数。评价数可用于筛选已有评价量符合要求的商品。Seerfar 数值是市场估算。

默认预留排名请求 10 积分、每次详情请求 3 积分、每次趋势请求 1 积分。工具最多扫描 30 条排名记录，默认最多核验 5 个候选，时限为 45 秒。[配置目录](../../../docs/config-catalog.zh.md)列出积分价格、扫描条数与时限的部署配置。积分价格应与部署账户一致。请求一旦发出，即使失败也计入配置的预留积分。

<a id="read-the-shortlist"></a>
## 阅读候选清单

工具优先保留厂商返回的观测区间，其余情况标出请求的区间。每个候选都带状态。`ready-for-quote` 表示商品有正数估算销量和售价、匹配的详情、至少两个月有销量记录，且采购价上限为正。`needs-costs` 表示证据符合上述要求，但缺少卖家的成本假设。`needs-evidence` 表示数据缺失、预算不足，或排名成功后提供方调用失败。初始排名调用失败时，工具返回错误。

采购价上限 = 售价 ×（1 − 比例费用率 − 目标利润率）− 单件其他费用，以卢布计算并向下取整到戈比。一次选品共用卖家提供的成本和利润率。证据未齐的候选仍可给出基于假设的上限。会话记录包含输入、已尝试的查询、预留积分和请求结果。

<a id="model-experience"></a>
## 模型体验

### 工具 schema

#### 模型看到的内容

[工具目录](../../../docs/tool-catalog.zh.md#deepseek-aidsh-tool-product-selection)给出输入 schema。模型看到的结果为 JSON 文本，包含平台、观测区间、候选状态和请求明细。模型可据此引用观测值和计算结果，并在用户要求的 CSV 中保留待补资料的状态。

#### Token 影响

Schema 的请求开销固定。结果大小随候选与请求次数增长，每个候选最多包含十二个月度趋势点。

#### KV Cache effect

积分价格、扫描条数与时限的配置变更影响执行。工具声明在 schema 或描述变更时更新。

<a id="known-limitations-and-deferred-work"></a>
## 已知限制与延期工作

- 积分与请求数预算按次执行。多次运行共享厂商账户的余额和限流额度。
- 采购价上限依赖排名售价和同一套单件成本假设。下单前获取供应商报价与商品的实际成本。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

无密钥会话样本验证排名、详情和趋势请求符合预算，并在回放时保留待补证据的候选。调整模型可见字段或积分计算时同步更新样本。

</details>
