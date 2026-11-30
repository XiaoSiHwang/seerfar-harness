---
name: ozon-crossborder
description: >-
  Use when a question is about Ozon 跨境卖家（Seller Global，中国主体）的官方规则：注册与入驻、跨境履约与 rFBS、佣金与结算、中文后台操作、禁售与资质、促销与评价. Triggers: Ozon 跨境, Ozon Global, Seller Global, 中国卖家, rFBS, 入驻, 结算, 佣金, 禁售.
---

# Ozon 跨境卖家文档（Seller Global）

## 什么时候用

问的是 Ozon **跨境卖家**体系（中国或香港主体、Seller Global 后台、跨境履约与结算）的规则。

本土卖家（俄罗斯/独联体注册、本地仓与本地结算）的问题一律转到 `ozon-local`：两套体系的地址、履约与结算规则
不同，不能互相套用。

## 怎么查

1. 先读本目录的 `INDEX.md`；表格里的链接是仓库根相对路径（`seerfar-kb/articles/ozon-crossborder/...`）。
2. `INDEX.md` 不存在或为空，说明语料尚未同步：直说本地没有 Ozon 跨境镜像，并提示运行
   `node seerfar-kb/tools/ozon-sync.mjs --store=ozon-crossborder --profile=<Chrome profile 副本>`。
3. 索引不足时用 `grep` 在 `seerfar-kb/articles/ozon-crossborder` 全文检索。

## 回答规则

- 每条结论附 `source_url` 与 `official_updated_at`；官方未标注时写「官方未标注更新日期」。
- 跨境页面有官方中文，直接引用官方措辞，不要回译成另一套说法。
- 费率、佣金、禁运清单、结算周期等 `volatile: true` 的文章，一律按「截至 <official_updated_at>」表述。
- 涉及主体、收款与合规资格时，先确认卖家是跨境主体还是本土主体；不确定就先问，不要默认。
- 语料未覆盖的线路或工具，直说未覆盖，不要用本土经验补全。

## 高频问题路由

| 问题 | 文章 |
| --- | --- |
| 入驻四步（注册、邀约、上品、设快递） | `seerfar-kb/articles/ozon-crossborder/launch/steps/step-1.md` 起 step-1 ~ step-4 |
| 商品卡片怎么上传（模板 / 在线表格 / 手动） | `seerfar-kb/articles/ozon-crossborder/products/upload/upload-types/xls.md`、`online-sheets.md`、`creating-product-cards.md` |
| 卡片审核、报错怎么改 | `seerfar-kb/articles/ozon-crossborder/products/upload/moderation/intro.md`、`errors-with-pdps.md` |
| 标题、描述、特性、类目要求 | `seerfar-kb/articles/ozon-crossborder/products/requirements/product-info/naming-requirements.md`、`product-description.md`、`product-characteristics.md`、`category.md` |
| 图片 / 视频 / 富内容要求 | `seerfar-kb/articles/ozon-crossborder/products/requirements/media/image-requirements.md`、`video-requirements.md`、`upload/adding-content/rich-content.md` |
| 商品状态、可售数量与限额 | `seerfar-kb/articles/ozon-crossborder/products/upload/created-pdp/status.md`、`upload-limit.md` |
| FBP 半托管（仓库、揽收、库存） | `seerfar-kb/articles/ozon-crossborder/fulfillment/fbp/fulfilment-by-partner.md`、`supplies/pick-up.md`、`supplies/stock-report.md` |
| WHD / CEL / RETS 等仓库差异 | `seerfar-kb/articles/ozon-crossborder/fulfillment/fbp/warehouse/` 下的 `cel-warehouse.md`、`ets-warehouse.md`、`bonded-warehouse.md` |
| realFBS 配送与时效 | `seerfar-kb/articles/ozon-crossborder/fulfillment/rfbs/fulfillment-by-seller.md`、`logistic-settings/packaging-time.md` |
| 退货、取消、去向 | `seerfar-kb/articles/ozon-crossborder/fulfillment/fbp-rfbs-returns-cancellations/customer-returns/` 与 `order-cancellation.md`、`where-send-returns.md` |
| 各类目佣金 ⚠️ | `seerfar-kb/articles/ozon-crossborder/commissions/ozon-fees/commissions.md` |
| FBP 模式费用 ⚠️ | `seerfar-kb/articles/ozon-crossborder/commissions/ozon-fees/fbp-rates.md` |
| 其他服务开支 ⚠️ | `seerfar-kb/articles/ozon-crossborder/commissions/ozon-fees/commissions-for-other-services.md` |
| 海关税费 ⚠️ | `seerfar-kb/articles/ozon-crossborder/prices/customs-duties.md` |
| 价格管理与价格锁定 | `seerfar-kb/articles/ozon-crossborder/prices/price-control.md`、`price-quarantine.md` |
| 大促怎么报名与准备 | `seerfar-kb/articles/ozon-crossborder/promotion/big-promotions/rasprodazha.md`、`tips-for-big-sales.md` |
| 站内营销与 Media kit | `seerfar-kb/articles/ozon-crossborder/promotion/marketing-requests/marketing-request.md`、`media-kit.md` |
| 投诉率、取消率指数、屏蔽 ⚠️ | `seerfar-kb/articles/ozon-crossborder/ratings/complaint-rate.md`、`cancellation-percentage.md`、`ban.md` |
| 结算、兑换率、折扣积分 | `seerfar-kb/articles/ozon-crossborder/accounting/receiving-payments/conversion-rate.md`、`discounts-for-customers/discount-points.md` |
| 品牌个人中心与橱窗 | `seerfar-kb/articles/ozon-crossborder/brand-account/brand-account-tool.md`、`brand-storefront.md` |
| 技术合作伙伴（ERP / 服务商） | `seerfar-kb/articles/ozon-crossborder/techpartners/list-of-tech-partners.md`、`how-to-become-tech-partner.md` |
| API 与 Performance API | `seerfar-kb/articles/ozon-crossborder/api/intro.md`、`api/perfomance-api.md` |
| 平台内容政策、沟通规则 | `seerfar-kb/articles/ozon-crossborder/policies/content-policy.md`、`policies/communication.md` |

## 怎么更新

```sh
node seerfar-kb/tools/ozon-sync.mjs --store=ozon-crossborder --profile=<Chrome profile 副本>  # 增量，按 content_hash 判断变更
node seerfar-kb/tools/ozon-sync.mjs --store=ozon-crossborder --only=/commissions --dry-run     # 只预览某个分区
```

同步会重写 `INDEX.md`，并把「新增 / 更新 / 未变」逐篇打到 stdout；`manifest.ozon-crossborder.jsonl` 是机器可读的
版本台账。跨境文档的 `official_updated_at` 多数为真实更新时间，佣金与费用类更新后再回答。
