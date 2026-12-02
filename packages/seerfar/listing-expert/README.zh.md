---
description: "启动 Wildberries 上架任务，带入所选竞品，并按版本编辑已保存的草稿。"
kind: "package-reference"
---

# @deepseek-ai/dsh-seerfar-listing-expert

[English](README.md) | 中文

## 概述

使用 Seerfar 专家会话收集自家 SKU 资料并核对 Wildberries 上架草稿。从专家目录开始，或从已有选品结果带入一个竞品。回到原会话可恢复已保存字段、图片关联和修改建议。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)

-----

<a id="use-this-package"></a>
## 使用本包

[Seerfar bundle](../../bundle/seerfar-app/README.zh.md) 配置 Host 服务和[专家界面](../../client/ui-skill-market/README.zh.md)。启动专家会话，通过现有附件入口发送自家商品资料，再打开「查看草稿」核对或编辑字段。选择已提交的图片即可关联到自家货号。每次修改需显式保存。若保存前已有新版本，编辑器保留本次输入供核对。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>启动任务与恢复草稿</summary>

Remote 方法经过会话或 Agent 授权查找。选品入口按调用标识查找已有 `seerfar_select_products` 结果，并匹配所选货号。任务将一条 WB 竞品参考与全部自家字段分别保存。启动时记录草稿，并在首轮模型调用前保留会话。投影保存最新修订、已提交图片和精简的选品引用。运营编辑和模型更新在追加新草稿前检查预期版本。拒绝写入时保留已有版本。

</details>

-----

<a id="model-experience"></a>
## 模型体验

### 工具 schema

#### 模型看到的内容

[工具目录](../../../docs/tool-catalog.zh.md#deepseek-aidsh-tool-listing-expert)列出[工具包](../tool-listing-expert/README.zh.md)注册的 `seerfar_listing_draft` 输入 schema。读取操作返回已保存的竞品、带出处的字段及已提交图片标识。导入操作使用卖家资料补空，并将不同值留待确认。文案建议操作供运营复核俄文文案或中文释义。该工具仅在已记录上架任务的会话中声明。

#### Token 影响

schema 在上架会话中增加固定请求成本。结果随已保存字段、待确认建议和已提交图片增长。

#### KV Cache 影响

schema 不含配置。工具声明仅在任务建立时变化一次，后续修订沿用同一声明。

<a id="known-limitations-and-deferred-work"></a>
## 已知限制与后续工作

- 校验类目和生成 Wildberries 导入工作簿需要试点店铺模板。接入映射前，草稿仍可检查和编辑。[实现方案](../../../Seerfar专家功能实现方案.md)列出试点验收证据。

<a id="dev-note"></a>
### 开发备注

无。
