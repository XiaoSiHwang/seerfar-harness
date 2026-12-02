---
description: "Seerfar 市场情报家族的包映射：查询 seam、Open API 提供方与面向模型的市场工具。"
kind: "package-group"
---

# seerfar/ —— 市场情报家族

[English](README.md) | 中文

## 概述

`seerfar/` 包让模型经由 Seerfar 提出 Ozon 与 Wildberries 市场问题：类目需求、商品排名、市场热词、单个商品、其月销趋势，以及为这些调用付费的积分余额。该家族分为查询 seam、一个 Open API 提供方，以及市场研究和选品工具包；负责组合它们并加入分析人设的 bundle 位于 `bundle/`。把它用于只读市场研究，而不是编辑 listing、改价或改库存，并把每个数字都视为厂商估算而非审计销量。

## 目录

- [包](#packages)
- [相关文档](#related-documentation)
- [开发备注](#dev-note)

-----

<a id="packages"></a>
## 包

[Seerfar bundle](../bundle/seerfar-app/README.zh.md) 组合这些包。

| 包 | 角色 | ctx 键 |
|---|---|---|
| [`seerfar/`](seerfar/README.zh.md) | 市场查询服务：在查询与结果联合之上提供一个 `call()`，以及 `SeerfarError` | `ctx.seerfar` |
| [`seerfar-open-api/`](seerfar-open-api/README.zh.md) | 以每次调用解析的凭据引用实现 Seerfar Open API 服务 | 提供 `ctx.seerfar` |
| [`tool-seerfar/`](tool-seerfar/README.zh.md) | 暴露六个只读市场工具，带投影列与来源行 | 注册到 `ctx.tools` |
| [`listing-expert/`](listing-expert/README.zh.md) | 管理专家会话的版本化草稿及所选竞品参考 | 提供 `ctx.seerfarListingExpert` |
| [`tool-product-selection/`](tool-product-selection/README.zh.md) | 按积分预算筛选采购候选并计算卢布采购价上限 | 注册到 `ctx.tools` |

-----

<a id="related-documentation"></a>
## 相关文档

先读 seam，再读模型看到的工具 schema。

- [Seerfar seam README](seerfar/README.zh.md)——每个查询字段、结果种类与错误码。
- [工具子系统](../../docs/subsystems/tools.zh.md)——工具注册、执行和会话结果。
- [生成工具目录](../../docs/tool-catalog.zh.md#deepseek-aidsh-tool-seerfar)——精确的工具 schema、默认值与描述。
- [Seerfar Open API 文档](http://doc.seerfar.cn)——厂商的请求与响应字段。

<a id="dev-note"></a>
## 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

厂商按调用扣除积分。测试套件不得访问网络；提供方测试应 stub `fetch` 并断言请求体，而不是消耗积分。

</details>
