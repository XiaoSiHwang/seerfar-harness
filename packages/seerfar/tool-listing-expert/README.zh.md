---
description: "读取并更新 Seerfar 专家会话中的 Wildberries 上架草稿。"
kind: "package-reference"
---

# @deepseek-ai/dsh-tool-listing-expert

[English](README.md) | 中文

## 概述

在 Seerfar 上架任务中使用 `seerfar_listing_draft` 读取已保存草稿、按自家货号导入卖家资料，并把俄文文案提交为运营待确认的建议。该工具只在已记录上架任务的会话中声明，其他 Seerfar 会话看不到它。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [进一步探索](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)

-----

<a id="use-this-package"></a>
## 使用本包

[Seerfar bundle](../../bundle/seerfar-app/README.zh.md) 在[草稿所有者](../listing-expert/README.zh.md)之后挂载本包。组合中需已提供 `ctx.tools`、`ctx.agents`、`ctx.sessions` 和 `ctx.seerfarListingExpert`。

```yaml
- name: '@deepseek-ai/dsh-tool-listing-expert'
```

该插件不注册配置。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>声明与校验</summary>

插件把工具注册在自有的 `AgentToolRegistry` 中，并把该注册表纳入 `ctx.tools`。只有会话记录上架任务后，Agent 才会获得该工具；启动后新建的 Agent 也会重新检查。参数解析要求每条观察都给出自家货号、字段、名称、值、单位和来源。版本冲突和被拒绝的修改以工具结果返回；参数格式错误或缺少任务时抛出 `ToolArgsError` 与 `ToolContextUnavailableError`。

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [草稿所有者](../listing-expert/README.zh.md)——任务建立、修订和恢复。
- [Seerfar bundle](../../bundle/seerfar-app/README.zh.md)——挂载两个包的 profile。

<a id="model-experience"></a>
## 模型体验

### 工具 schema

#### 模型看到的内容

[工具目录](../../../docs/tool-catalog.zh.md#deepseek-aidsh-tool-listing-expert)列出 `seerfar_listing_draft` 的输入 schema：操作模式、可选的预期修订号和带出处的字段数组。结果为 JSON 文本，包含已保存草稿和已提交图片标识。

#### Token 影响

在声明该工具的会话中，schema 增加固定请求成本。结果随已保存字段、待确认建议和已提交图片增长。

#### KV Cache 影响

schema 不含配置。声明在每个会话中仅随任务建立变化一次，后续修订沿用同一声明。

<a id="known-limitations-and-deferred-work"></a>
## 已知限制与后续工作

- 工具不校验类目，也不生成 Wildberries 导入工作簿。这两步需要试点店铺模板。
- 每个会话只允许一份草稿。开始第二个任务需新建专家会话。

<a id="dev-note"></a>
### 开发备注

无。
