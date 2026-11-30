---
name: ozon-local
description: >-
  Use when a question is about Ozon 本土卖家（俄罗斯与独联体注册卖家）的官方规则：商品卡片与审核、FBO/FBS 履约、佣金与费率、结算与对账、促销活动、评价与违规处罚. Triggers: Ozon 本土, Ozon 俄罗斯店, Ozon карточка, FBO, 佣金, 结算, 促销, 处罚, 本土卖家.
---

# Ozon 本土卖家文档

## 什么时候用

问的是 Ozon **本土卖家**体系（在俄罗斯/独联体注册、用本地仓与本地结算）的规则。

跨境卖家（Seller Global、中国主体）的问题一律转到 `ozon-crossborder`：两套体系的地址、履约与结算规则不同，
不能互相套用。

## 怎么查

1. 先读本目录的 `INDEX.md`；表格里的链接是仓库根相对路径（`seerfar-kb/articles/ozon-local/...`）。
2. 索引不足时用 `grep -ri` 在 `seerfar-kb/articles/ozon-local` 全文检索俄文关键词，常见词：
   `карточка`（商品卡片）、`комиссия`（佣金）、`тариф`、`штраф`（罚款）、`поставка`（供货）、`возврат`（退货）、
   `блокировка`（封禁）、`акция`（活动）、`выплата`（打款）。
3. `INDEX.md` 不存在或为空，说明语料尚未同步：直说本地没有 Ozon 本土镜像，并提示运行
   `node seerfar-kb/tools/ozon-sync.mjs --store=ozon-local --profile=<Chrome profile 副本>`。

## 回答规则

- 每条结论附 `source_url` 与 `official_updated_at`；该站点常不标更新日期，缺失时写「官方未标注更新日期」。
- 俄文原文是真源。中文回答保留关键俄文原词（如 `карточка товара`、`комиссия`、`FBO`），便于卖家在后台对照。
- 标题中文只是索引提示，可能只是词级替换；引用标题时以俄文原文为准。
- 费率、佣金、罚则、结算周期等 `volatile: true` 的文章，一律按「截至 <official_updated_at>」表述。
- 语料未覆盖的类目或工具，直说未覆盖，不要用跨境经验补全。

## 高频问题路由

| 问题 | 文章 |
| --- | --- |
| 开店注册、激活账户、被拒原因 | `seerfar-kb/articles/ozon-local/launch/steps/step-1.md`、`rejection-reasons.md` |
| 商品卡片怎么建（手动 / 在线表格 / 模板） | `seerfar-kb/articles/ozon-local/products/upload/upload-types/` 下的 `creating-product-cards.md`、`online-sheets.md`、`xls.md` |
| 卡片审核、报错怎么改 | `seerfar-kb/articles/ozon-local/products/upload/moderation/intro.md`、`errors-with-pdps.md` |
| 商品状态与可售数量 | `seerfar-kb/articles/ozon-local/products/upload/created-pdp/status.md` |
| 图片 / 视频 / 富内容要求 | `seerfar-kb/articles/ozon-local/products/upload/adding-content/images.md`、`video.md`、`rich-content.md` |
| FBO 怎么发货（货位、预约、单据） | `seerfar-kb/articles/ozon-local/fulfillment/fbo/fbo-scheme.md`、`process-details/fill-in-application-form.md` |
| FBS 组装时限与发货 | `seerfar-kb/articles/ozon-local/fulfillment/fbs/fbs-scheme.md`、`ozon-logistics/assembly-time.md` |
| FBS 取消、纠纷、缺货赔偿 | `seerfar-kb/articles/ozon-local/fulfillment/fbs/orders-cancellations-returns/cancel-shipment.md`、`disputed-orders.md` |
| 退货、销毁、核销 | `seerfar-kb/articles/ozon-local/fulfillment/returns-utilization-fbs-fbo/customer-returns.md`、`utilizatsiya.md` |
| 佣金与费率全表 ⚠️ | `seerfar-kb/articles/ozon-local/commissions/legal/full-commissions-tariffs.md` |
| 其他服务费与罚款 ⚠️ | `seerfar-kb/articles/ozon-local/commissions/ozon-fees/extra-services.md` |
| 结算、提现、账户财务 | `seerfar-kb/articles/ozon-local/accounting/receiving-payments/finance-management.md`、`conversion-rate.md` |
| 价格管理与价格指数 | `seerfar-kb/articles/ozon-local/prices/price-control.md`、`prices/price-index/about-price-index.md` |
| 大促与站内活动（怎么报名、怎么定价） | `seerfar-kb/articles/ozon-local/promotion/promotions/promo-ozon/promo.md`、`promotion/promotions/promo-ozon/manage-products.md` |
| 评价收集与加速收集 | `seerfar-kb/articles/ozon-local/work-with-customers/collecting-reviews/accelerated-reviews/points-algorithm.md` |
| 违规、封店原因 ⚠️ | `seerfar-kb/articles/ozon-local/policies/reasons-for-blocking.md` |
| 投诉率、FBS 错误指数 | `seerfar-kb/articles/ozon-local/rating/customer-complaints.md`、`rating/error-index-fbs-rfbs.md` |
| API 与 ERP 接入 | `seerfar-kb/articles/ozon-local/api/intro.md`、`api/perfomance-api.md` |
| 合同、税务居民证明 | `seerfar-kb/articles/ozon-local/contracts-for-sellers/dogovor.md`、`certificate-of-residence.md` |

## 怎么更新

```sh
node seerfar-kb/tools/ozon-sync.mjs --store=ozon-local --profile=<Chrome profile 副本>   # 增量，按 content_hash 判断变更
node seerfar-kb/tools/ozon-sync.mjs --store=ozon-local --only=/commissions --dry-run       # 只预览某个分区
```

同步会重写 `INDEX.md`，并把「新增 / 更新 / 未变」逐篇打到 stdout；`manifest.ozon-local.jsonl` 是机器可读的版本台账，
回答时以它记录的 `official_updated_at` 为准。费率与罚则类文章更新后再回答，先读变化的那几篇。
