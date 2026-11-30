---
name: wb-items-and-content
description: >-
  Use when a question is about creating or fixing a Wildberries 商品详情页（карточка）: 建卡与批量建卡、必填字段与类目规则、图片视频规范、卡片评分与封禁、合并与批量编辑、尺码表、富媒体、搜索排名与卡片分析. Triggers: 建卡, 上架, 详情页, 商品卡, 主图, 图片, 视频, 尺码, 审核, 封禁, 卡片评分, 排名, 类目.
---

# WB 商品卡与内容

## 什么时候用

问的是「这张卡怎么写、为什么被拒、怎么改才能进流量」，或商品维度（单卡/批量）的操作。

价格与折扣本身属于 `wb-promotion-and-pricing`；卡片带来的销售数据属于 `wb-analytics`。

## 怎么查

1. 先读本目录的 `INDEX.md`，按标题定位；表格里的链接是仓库根相对路径（`seerfar-kb/articles/...`）。
2. 索引不够细时全文检索：
   `grep "关键词" path="seerfar-kb/articles/how-to-add-items-in-your-store"`（卡片规则、优化、类目专用规则都在这里）。
3. 类目专用规则只在命中对应类目文章时引用，不要把一个类目的规则套到另一个类目。

## 回答规则

- 每条结论附 `source_url` 与 `official_updated_at`。
- 「卡片评分」「封禁原因」「必填字段」这类会被平台随时调整的内容，写成「截至 <official_updated_at> 官方文档为 …」。
- 中文镜像可能滞后于俄文原文；涉及近 30 天新规，先 `web_fetch` 打开 `source_url` 复核再回答。
- 语料未覆盖的类目或字段，直说未覆盖，不要按经验补字段名。

## 高频问题路由

| 问题 | 文章 |
| --- | --- |
| 新商品怎么建、必填哪些字段 | `seerfar-kb/articles/how-to-add-items-in-your-store/how-to-add-item-cards-china.md` |
| 一次建很多张卡（批量/表格） | `seerfar-kb/articles/how-to-add-items-in-your-store/how-to-add-item-cards-in-bulk-china.md` |
| 标题、描述、属性怎么写才合规 | `seerfar-kb/articles/how-to-add-items-in-your-store/card-creation-rules-china.md` |
| 主图和视频的规范、常见错误 | `seerfar-kb/articles/how-to-add-items-in-your-store/item-photo-rules-and-common-mistakes-china.md` |
| 卡片评分怎么算、怎么提分 | `seerfar-kb/articles/how-to-add-items-in-your-store/card-quality-rating-china.md` |
| 卡被封禁/隐藏了怎么办 | `seerfar-kb/articles/how-to-add-items-in-your-store/faq-about-blocking-product-cards-ch.md` |
| 为什么搜不到、排名怎么来 | `seerfar-kb/articles/how-to-add-items-in-your-store/search-results-and-ranking-blank-china.md` |
| 尺码表、富媒体、卖家推荐位 | `seerfar-kb/articles/how-to-add-items-in-your-store/size-chart-in-the-product-card-china.md` |
| 多张卡合并成一个 | `seerfar-kb/articles/how-to-add-items-in-your-store/merge-item-cards-china.md` |
| 商品状态与限制（草稿、审核、封禁） | `seerfar-kb/articles/how-to-add-items-in-your-store/cards-statuses-limits-and-settings-for-china.md` |
| 包装尺寸怎么量（影响物流费） | `seerfar-kb/articles/how-to-add-items-in-your-store/item-dimensions-measuring-china.md` |
