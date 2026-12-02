---
description: "提供 Ozon 和 Wildberries 技能的 Seerfar 本地技能市场。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-skill-market

[English](README.md) | 中文

## 概述

从 Seerfar 侧栏打开**技能市场**，即可查找 Ozon 和 Wildberries 技能。可按平台筛选，也可搜索名称或用途。打开技能详情，在**试试这样用**中点击问句，即可在新对话中编辑预填的草稿。点击**使用**可用该技能自由提问。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

<a id="use-this-package"></a>
## 使用本包

[Seerfar bundle](../../bundle/seerfar-app/README.zh.md) 在 Web 与 Desktop 挂载技能市场。页面在本地读取目录。使用技能时，优先选择当前工作区，否则使用最近使用的工作区。

<a id="understand-the-implementation"></a>
## 理解实现

打开「专家」启动 Wildberries 上架任务，或在 WB 候选旁选择「准备上架」。两个入口都打开新会话，等待运营发送资料。「查看草稿」在右侧栏显示已保存的字段。[Host 专家服务](../../seerfar/listing-expert/README.zh.md)负责版本检查和恢复。

技能市场通过新会话的技能目录确认所选技能来自 Seerfar 提供方。技能不可用或工作区同名技能优先时，当前页面保留并显示原因。新对话的草稿以斜杠调用开头，选择案例时会附上对应问句。用户发送草稿后，系统加载相应技能。

<a id="model-experience"></a>
## 模型体验

无。该浏览器插件为现有技能调用处理逻辑准备草稿。

#### KV Cache 影响

技能市场不组装模型请求。

## 已知限制与后续工作

<a id="known-limitations-and-deferred-work"></a>

- 目录仅包含 Seerfar 捆绑包随附的技能。

<a id="dev-note"></a>
### 开发备注

构建产物时会比对目录 ID 与包内的 `SKILL.md` 文件。Web 回放测试覆盖输入框交接与工作区同名技能。
