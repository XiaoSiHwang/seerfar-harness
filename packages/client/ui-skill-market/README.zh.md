---
description: "提供 Ozon 和 Wildberries 技能的 Seerfar 本地技能市场。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-skill-market

[English](README.md) | 中文

## 概述

从 Seerfar 侧栏打开**技能市场**，即可查找 Ozon 和 Wildberries 技能。可按平台筛选，也可搜索名称或用途。点击卡片查看示例问题，或点击**使用**，在新会话中填入可编辑的技能调用。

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

浏览器注册侧栏入口与主页面，并通过新会话的技能目录确认所选技能来自 Seerfar 提供方。技能缺失或同名冲突时，用户留在市场页并看到提示。检查通过后，打开预填斜杠调用的新会话，由用户编辑和发送。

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
