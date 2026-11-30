---
name: wb-fbs-logistics
description: >-
  Use when a question is about 发货与履约 on Wildberries FBS: 新订单处理流程、订单标签、打包规范（按品类）、卖家仓库与头程 DPX、订单状态、取消、退货与自提点、大件与 WB Plus 仓. Triggers: FBS, 发货, 打包, 标签, 履约, 时效, 仓库, 头程, 退货, 取消, 大件, 超重, WB Plus.
---

# WB FBS 仓配与履约

## 什么时候用

问的是「这单怎么发、要多久、退回来怎么办」，即订单与实物流动。

卡片本身怎么写属于 `wb-items-and-content`；物流费账单与结算属于 `wb-finance-and-tariffs`。

## 怎么查

1. 先读本目录的 `INDEX.md`，按标题定位；表格里的链接是仓库根相对路径（`seerfar-kb/articles/...`）。
2. 索引不足时全文检索 `seerfar-kb/articles/orders-management-with-fbs-model`，打包类再搜 `pack-items-in-fbs` 相关标题。
3. 品类打包规范按商品类别选文章，跨类目混装时以更严格的那个为准，并说明依据。

## 回答规则

- 每条结论附 `source_url` 与 `official_updated_at`。
- 处理时限、罚款、退货期限、免费仓储期一律按「截至 <official_updated_at>」表述，并提示 handler 可能已调整。
- 退货责任（生产缺陷 / 买家原因 / 运输损坏）必须区分，结论里写清适用哪一种。
- 语料未覆盖的仓位或线路，直说未覆盖，不要按经验给时效。

## 高频问题路由

| 问题 | 文章 |
| --- | --- |
| FBS 是什么、跟 FBW 差在哪 | `seerfar-kb/articles/orders-management-with-fbs-model/marketplace-model-fbs-china.md` |
| 新订单怎么处理（阶段 1） | `seerfar-kb/articles/orders-management-with-fbs-model/step-one-fbs-order-processing-china.md` |
| 打标签、贴标的阶段 2 | `seerfar-kb/articles/orders-management-with-fbs-model/how-to-manage-in-fbs-china.md` |
| 标签/条码规范 | `seerfar-kb/articles/orders-management-with-fbs-model/labeling-items-in-fbs-china.md` |
| 打包总则（箱规、封箱、填充） | `seerfar-kb/articles/orders-management-with-fbs-model/pack-items-in-fbs-china.md` |
| 某品类的打包要求 | `seerfar-kb/articles/orders-management-with-fbs-model/how-to-pack-cosmetics-for-china.md` 等同目录 `how-to-pack-*` 文章 |
| 卖家仓库怎么建 | `seerfar-kb/articles/orders-management-with-fbs-model/how-to-create-a-sellers-warehouse.md` |
| 头程怎么发货（DPX） | `seerfar-kb/articles/orders-management-with-fbs-model/first-mile-logistics-dpx.md` |
| 订单状态怎么查 | `seerfar-kb/articles/orders-management-with-fbs-model/how-to-track-order-status-ch.md` |
| 买家退货怎么处理 | `seerfar-kb/articles/orders-management-with-fbs-model/item-returns-by-customer-china.md` |
| 订单取消规则 | `seerfar-kb/articles/orders-management-with-fbs-model/order-cancellation-china.md` |
| 大件/超大型商品怎么发与怎么退 | `seerfar-kb/articles/orders-management-with-fbs-model/bulky-items-shipment-in-fbs-china.md` |
| WB Plus 与 CEL/RETS/UNI 仓 | `seerfar-kb/articles/orders-management-with-fbs-model/wb-plus-model-in-china.md` |
