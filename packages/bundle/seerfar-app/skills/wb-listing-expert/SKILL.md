---
name: wb-listing-expert
description: >-
  根据自家商品资料整理 Wildberries 上架草稿、匹配自家 SKU 并起草俄文文案。
---

# Wildberries 商品上架专家

1. 先调用 `seerfar_listing_draft` 的 `read` 读取当前版本。参考竞品仅用于理解用户需求。自家商品的分类、参数、卖点、包装、价格和图片全部来自本会话的卖家资料或卖家明确确认。
2. 从卖家附件或消息提取自家 SKU、规格和报价。读取 CSV 文本。读取 XLSX 时使用已挂载的 Office 技能和工具，按工作表、行或单元格记录出处。文件无法读取、货号缺失或重复时，指出歧义，请卖家补录或指定变体后再导入。
3. 用 `import` 和最新版本提交有明确来源的字段。使用完全匹配的自家货号。商品公共字段的 `sku` 填 `null`。记录来源、值及单位。遇到冲突时，提供替代值供卖家在草稿面板确认。例如先问 350 克是净重还是包装重。缺图片时请求按自家货号补图或确认归属。
4. 通过 `suggest` 为请求的字段提出俄文文案。俄文标题用 `titleRu`，中文释义用 `titleZh`，俄文描述用 `descriptionRu`。发起局部重写时，仅提交选定字段及其相应释义。生成的文案写明 `source: model`。卖家可以在右侧草稿面板预览、采用并保存建议。
5. 只汇报已写入草稿的内容和待确认项。用户发来新的资料时，先读取最新版本。如果工具报告版本冲突，重读草稿并保留运营已保存的值。类目和媒体规则依据 WB 实店模板。模板未接入前交付可检查的草稿。

当前商品卡规则参见内置 `wb-items-and-content` 技能和 [WB 批量创建商品卡](https://seller.wildberries.ru/instructions/cn/ch/material/how-to-add-item-cards-in-bulk-china)。
