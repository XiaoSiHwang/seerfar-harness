---
description: "Seerfar Open API 提供方：ctx.seerfar 的端点、凭据引用、请求映射与错误码。"
kind: "package-reference"
---

# @deepseek-ai/dsh-seerfar-open-api

[English](README.md) | 中文

## 概述

`dsh-seerfar-open-api` 基于 `https://api.seerfar.cn/open-api` 上的 Seerfar Open API 实现 `ctx.seerfar`。它把一个 `SeerfarQuery` 映射为一个厂商 POST（或额度 GET），发送 bearer 密钥，并把厂商外层结构与状态码映射为 `SeerfarError`。当 Seerfar 工具需要读取实时市场数据时选择它。每个请求都在超时预算内运行，并拒绝 HTTP 重定向，使密钥不会流向部署方未配置的主机。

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

把提供方挂载在工具旁边；同一服务的第二个提供方会导致加载失败。

```yaml
- name: '@deepseek-ai/dsh-seerfar-open-api'
  config:
    apiKeyEnv: SEERFAR_API_KEY
    timeoutMs: 30000
- name: '@deepseek-ai/dsh-tool-seerfar'
```

### 配置

| 字段 | 默认值 | 含义 |
|---|---|---|
| `baseUrl` | `$SEERFAR_BASE_URL`，其次 `https://api.seerfar.cn` | 端点基地址；显式配置优先于环境变量 |
| `apiKeyEnv` | `SEERFAR_API_KEY` | 每次调用时解析的凭据引用 |
| `timeoutMs` | `30000` | 单个请求的上限，含厂商处理时间 |

密钥每次调用都经凭据存储读取，因此已存储的凭据或轮换后的环境变量会对下一次请求生效，无需重启。提供方从不保存密钥，也不把它写进日志。

### 端点

| 操作 | 方法与路径 |
|---|---|
| `quota` | `GET /open-api/quota` |
| `category` | `POST /open-api/category/detail/search/{platform}` |
| `hot-products` | `POST /open-api/productReport/search/{platform}` |
| `market-keywords` | `POST /open-api/market/search/{platform}` |
| `product` | `POST /open-api/product/detail/search/{platform}` |
| `sales-trend` | `POST /open-api/product/monthlySalesTrend/{platform}` |

POST 请求体携带该操作支持的每个字段，查询未设置的字段用 `null`、`[]` 或 `''` 占位，因为厂商对筛选条件中缺省字段与空字段的处理不同。`page` 默认为 `{ pageNumber: 1, pageSize: 100 }`；厂商把 `pageSize` 限制在 100 以内。

分页和商品详情结果在厂商提供完整起止日期时带观测区间。Wildberries 的紧凑日期会统一转为 `YYYY-MM-DD`。

### 失败

| 错误码 | 原因 |
|---|---|
| `SEERFAR_CREDENTIAL_MISSING` | 凭据引用解析不到值；不会发出请求 |
| `SEERFAR_HTTP_STATUS` | 非 2xx 响应，报告状态码与响应体前 200 个字符 |
| `SEERFAR_API_ERROR` | 外层 `code` 既不是 `200` 也不是 `6102` |
| `SEERFAR_INSUFFICIENT_CREDITS` | 外层 `code` 为 `6102` |
| `SEERFAR_MALFORMED_RESPONSE` | 响应体不是 JSON、外层不是对象，或载荷与操作不匹配 |
| `SEERFAR_TRANSPORT` | 响应到达前请求失败；调用方取消会原样抛出 |

每次厂商调用都会消耗积分。[Seam README](../seerfar/README.zh.md) 中的查询列表列出了本提供方服务的六个操作；商品采集、相似商品、变体与评论分析在厂商价目表中分别按每次调用 3、15、1–3、200 积分计费，不纳入本提供方。

-----

<a id="understand-the-implementation"></a>
## 理解实现

### 设计理念

提供方只在两处校验：厂商外层结构（外部数据），以及每个操作预期返回的载荷。查询值来自进程内的类型化调用方，因此不重复校验。结果映射按操作分别实现而非通用实现，因为每种载荷的 JSON 结构不同；共享的"解包 `data`"步骤仍会留下六份投影。

### 源码映射

| 文件 | 角色 |
|---|---|
| [`src/wire.ts`](src/wire.ts) | 纯请求构造、筛选展开、外层校验与结果投影 |
| [`src/index.ts`](src/index.ts) | 插件配置、凭据解析、传输与错误映射 |

-----

<a id="further-exploration"></a>
## 进一步探索

- [dsh-seerfar](../seerfar/README.zh.md)——本提供方实现的服务接口。
- [dsh-tool-seerfar](../tool-seerfar/README.zh.md)——消费投影结果的工具。
- [Seerfar Open API 文档](http://doc.seerfar.cn)——厂商权威的请求与响应字段。
- [生成配置目录](../../../docs/config-catalog.zh.md#deepseek-aidsh-seerfar-open-api)——每个受支持的配置字段。

<a id="model-experience"></a>
## 模型体验

间接地，经由消费该服务的工具：提供方本身不添加提示段落、工具 schema 或任何模型可见文本。

#### KV Cache effect

无：提供方不贡献提示或工具声明，因此只有消费它的工具变化才会影响缓存复用。

<a id="known-limitations-and-deferred-work"></a>
## 已知限制与延期工作

- 提供方每次调用只发送一个请求，没有批量或重试。传输失败会作为错误到达模型，由模型决定是否重试。
- 积分余额只由 `seerfar_quota` 读取；提供方不会在付费查询前预检余额。
- 额度 GET 不发送 `Content-Type`；厂商接受，但要求该头的代理需要在这里调整。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

厂商样例来自文档中的 curl 示例，而不是真实积分调用。厂商改动字段时，应同时更新 `src/wire.ts` 与样例；当载荷不再匹配时，投影测试会明确失败。

</details>
