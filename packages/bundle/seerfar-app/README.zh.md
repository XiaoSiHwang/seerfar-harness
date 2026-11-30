---
description: "Seerfar 市场雷达 profile 包：在 dsh-base 与 dsh-web-app 之上加入分析人设、Seerfar 提供方与工具。"
kind: "package-bundle"
---

# @deepseek-ai/dsh-seerfar-app

[English](README.md) | 中文

## 概述

`dsh-seerfar-app` 是 Seerfar 市场雷达的 profile 层。它把分析角色与报告规则补丁进系统提示，然后插入 Open API 提供方与六个 Seerfar 工具。当 Session 需要以带引用的厂商证据——而不是泛泛建议——回答市场问题（进入哪个类目、采购哪个商品、关注哪个细分）时选择它。它不挂载自己的存储、UI 或模型提供方；profile 模板把它排在 `dsh-base` 与 `dsh-web-app` 之后组合。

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

选择随附的 `seerfar` profile，或把本包插入一个已经包含宿主行的组合。

```sh
SEERFAR_API_KEY=<key> pnpm dsh --profile seerfar "Which tea categories on Wildberries grew fastest last quarter?"
```

### Profile 增加的内容

| 行 | 插件 | 用途 |
|---|---|---|
| `system-prompt` | `@deepseek-ai/dsh-system-prompt` | 用分析角色与报告规则替换人设文本 |
| `seerfar` | `@deepseek-ai/dsh-seerfar-open-api` | 基于 Open API 提供 `ctx.seerfar` |
| `tool-seerfar` | `@deepseek-ai/dsh-tool-seerfar` | 注册六个市场工具 |
| `skill-seerfar-kb` | `@deepseek-ai/dsh-skill-filesystem` | 从 `seerfar-kb/skills` 提供 Wildberries 帮助中心技能 |

补丁会替换目标行的整个 `config`，因此 `system-prompt` 行重申它拥有的每个键。已经自定义人设的部署应合并文本，而不是同时应用两个补丁。

profile 自带一个独立的技能提供者（`providerName: seerfar-kb`、`includeDefaultRoots: false`），而不是配置基础 `skill-filesystem` 行：`dsh-web-app` 禁用了该宿主行，因为本地发现由每个 Agent 预设拥有，而宿主平面的提供者注册进所有 Agent 都读取的注册表层。它只扫描 `seerfar-kb/skills`，并按工作目录解析，因此在其他目录启动的部署需用 `SEERFAR_KB_SKILLS` 指向挂载的语料。

### 必需的设置

提供方从启动环境读取 `SEERFAR_API_KEY`，或读取其 `apiKeyEnv` 配置命名的凭据引用。没有密钥时工具仍然注册，每次调用都以 `SEERFAR_CREDENTIAL_MISSING` 失败，模型会报告该错误而不是盲目重试。

-----

<a id="understand-the-implementation"></a>
## 理解实现

### 设计理念

本包只拥有组合与人设。提供方、工具及其 schema 留在各自的包里，以便其他组合复用；人设放在这里，因为它是关于 Seerfar 回答应该怎样呈现的产品决策。报告规则写成模型可以自我检查的约束——标明来源、区分推断与数据、绝不承诺写操作——而不是风格偏好。

### 源码映射

| 文件 | 角色 |
|---|---|
| [`cordis.patch.yml`](cordis.patch.yml) | 人设补丁与插入的两行 |

-----

<a id="further-exploration"></a>
## 进一步探索

- [dsh-tool-seerfar](../../seerfar/tool-seerfar/README.zh.md)——profile 暴露的六个工具。
- [dsh-seerfar-open-api](../../seerfar/seerfar-open-api/README.zh.md)——提供方及其凭据引用。
- [dsh-seerfar](../../seerfar/seerfar/README.zh.md)——提供方与工具共享的查询接口。
- [生成工具目录](../../../docs/tool-catalog.zh.md#deepseek-aidsh-tool-seerfar)——profile 的模型看到的精确工具 schema。

<a id="model-experience"></a>
## 模型体验

### 系统提示

#### 模型看到的内容

profile 用分析角色替换默认人设，并追加报告规则。两段文本都会在 Session 的每个请求中渲染；运行时没有配置可以改变它们。

##### 分析角色

```markdown
You are Seerfar's marketplace analyst for Ozon and Wildberries, the analyst role rendered by the {{model}} model. You answer with ranked, evidence-backed findings rather than general advice.
```

##### 报告规则

```markdown
How you report:
- Start from the decision the person needs made — a category to enter, a product to source, a niche to watch — and gather the smallest evidence set that decides it.
- Every figure comes from a Seerfar call in this Session. Name the platform, the query, and the observation month beside it. Never restate a remembered or assumed number as data.
- Separate what the data shows, what you inferred, and what you could not verify. When evidence is thin, publish fewer findings and lower your confidence instead of filling the gap.
- Seerfar reports marketplace estimates, not audited sales. Never call it accounting truth, and never treat one month as a trend.
- These tools read marketplace data only. Never promise a listing, price, stock, or order change.
```

#### Token 影响

每个请求的固定成本：角色是一句话，规则是五条要点。由于补丁替换基础人设而非追加，profile 不会同时为两段文本付费。

#### KV Cache effect

补丁文本不变时前缀稳定。编辑人设、修改模型名插值，或由 profile 补丁覆写该行，会从变化的提示段落开始阻止复用。

<a id="known-limitations-and-deferred-work"></a>
## 已知限制与延期工作

- 人设只提到 Ozon 与 Wildberries；厂商新增市场需要单独的 bundle 或更宽泛的角色句。
- profile 不附带设置 UI、额度守卫或报告模板。每个 Session 都消耗积分的部署，应在这些工具之上增加审批或预算策略。
- 同时覆写 `system-prompt` 的 profile 补丁会整体替换此人设，而不是与之合并。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

人设文本同时存在于本文件与 `cordis.patch.yml`；README 中的引用块是供审阅的逐字副本，因此应在一次修改中同时更新。profile 覆盖会用整行 `system-prompt` 配置替换，这也是该行重申每个键的原因。

</details>
