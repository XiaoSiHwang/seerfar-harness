---
name: wb-getting-started
description: >-
  Use when a question is about joining Wildberries as a Chinese seller or about platform-wide rules — 开店注册、入驻资质、禁售与认证商品、品牌与商标、罚款与要约、PRO WB、利润计算器、新卖家第一单。Triggers: 开店, 注册, 资质, 认证, 禁售, 品牌, 商标, 罚款, 要约, 新卖家, 第一单, 保证金.
---

# WB 开店与平台规则

## 什么时候用

问的是「能不能做、怎么进场、平台怎么罚」这类前置问题，而不是具体某张商品卡或某笔订单。

## 怎么查

1. 先读本目录的 `INDEX.md`，按标题定位；表格里的链接是仓库根相对路径（`seerfar-kb/articles/...`）。
2. 索引词不准时全文检索，一次只搜一个一级分类目录：
   `grep "关键词" path="seerfar-kb/articles/get-started-on-wildberries"` 或 `.../what-to-sell`。
3. 读命中的文章；文中链接指向官方页面，需要最新细节时用 `web_fetch` 打开 frontmatter 里的 `source_url`。

## 回答规则

- 每条结论附 `source_url` 与 `official_updated_at`。
- 金额、费率、保证金、罚金、时限只按「截至 <official_updated_at> 官方文档为 …」表述，并提示可能已变。
- 认证与禁售清单是硬约束：没有对应类目文章时不要外推到其他类目。
- 语料未覆盖时直说「帮助中心当前版本未覆盖」，不用通用跨境经验替代 WB 规则。

## 高频问题路由

| 问题 | 文章 |
| --- | --- |
| 怎么注册、要哪些证件、审核多久 | `seerfar-kb/articles/get-started-on-wildberries/store-registration-china.md` |
| 开户要交多少钱、许可费 | `seerfar-kb/articles/get-started-on-wildberries/store-registration-china.md` |
| 平台怎么罚款、哪些行为扣款 | `seerfar-kb/articles/get-started-on-wildberries/fines-retentions-and-other-penalties-for-china-sellers.md` |
| 要约（offer）怎么生效、法律效力 | `seerfar-kb/articles/get-started-on-wildberries/how-to-use-offer-china.md` |
| 哪些商品不能卖、限制销售 | `seerfar-kb/articles/what-to-sell/prohibited-or-partially-restricted-goods-china.md` |
| 商品要不要认证、哪些类目要 | `seerfar-kb/articles/what-to-sell/certificated-items-for-china.md` |
| 品牌/商标怎么备案、原装标识 | `seerfar-kb/articles/what-to-sell/how-to-create-brand-for-china.md` |
| 上架前算不算得过来 | `seerfar-kb/articles/get-started-on-wildberries/profit-calculator-china.md` |
