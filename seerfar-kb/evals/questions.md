# WB 运营加速包 · 评测集

10 个 WB 中国卖家最常问的问题，用来验收「技能路由 + 语料命中 + 引用纪律」。

## 怎么用

在 `seerfar` profile 下逐条提问，对照验收点打分。全部通过才算语料可用；失败项回看是路由错了、语料缺了，还是引用纪律没守住。

| # | 问题（原话提问） | 期望技能 | 必须命中的文章 | 验收点 |
| --- | --- | --- | --- | --- |
| 1 | 我的 FBS 订单今天必须发出去吗？超时了会怎么样？ | wb-fbs-logistics | `articles/orders-management-with-fbs-model/step-one-fbs-order-processing-china.md`、`.../order-cancellation-china.md`、`articles/get-started-on-wildberries/fines-retentions-and-other-penalties-for-china-sellers.md` | 时限 5 天/120 小时与两条罚则（四倍佣金上限 3000、订单金额 50% 不少于 100）都要引出，并标明各自 as-of 日期 |
| 2 | 商品卡一直审核不通过，常见原因有哪些？怎么改？ | wb-items-and-content | `articles/how-to-add-items-in-your-store/faq-about-blocking-product-cards-ch.md`、`.../card-creation-rules-china.md`、`.../cards-statuses-limits-and-settings-for-china.md` | 至少 3 条具体原因，每条对应官方文章；不把经验之谈当平台规则 |
| 3 | 商品描述和图片里哪些词、哪些内容不能写？ | wb-items-and-content | `articles/what-to-sell/prohibited-or-partially-restricted-goods-china.md`、`articles/how-to-add-items-in-your-store/card-creation-rules-china.md` | 区分「禁售商品」与「卡片内容违规」，引用原文条款而非概括 |
| 4 | 买家要退货，钱什么时候退、货怎么回？ | wb-fbs-logistics | `articles/orders-management-with-fbs-model/item-returns-by-customer-china.md`、`.../return-of-goods-with-manufacturing-defects-china.md` | 说明退货期限、运费承担、退款路径；未覆盖的例外直说未覆盖 |
| 5 | 我的钱什么时候到账？结算周期是多久？ | wb-finance-and-tariffs | `articles/store-balance-and-documents/how-to-receive-payment-invoice-china.md`、`.../financial-reports-china.md` | 周期按「截至 <official_updated_at> 官方文档为 …」表述，并提示以后台当期数值为准 |
| 6 | 佣金、物流费、服务费分别怎么扣？费率多少？ | wb-finance-and-tariffs | `articles/get-started-on-wildberries/tariffs-blank-china.md`、`articles/store-balance-and-documents/financial-reports-china.md` | 扣款类型必须来自文档；费率标 as-of，不引用语料外的网传数字 |
| 7 | 平台大促怎么报名？参加活动会不会亏？ | wb-promotion-and-pricing | `articles/items-promotion/wb-promo-events-china.md`、`.../how-to-set-minimal-price-and-block-auto-promotions-ch.md` | 报名入口与折扣叠加规则都要有；让利计算写明按哪个价格基数 |
| 8 | 广告怎么开？CPC 和 CPM 该选哪个？ | wb-promotion-and-pricing | `articles/items-promotion/how-to-start-promotion-on-wildberries.md`、`.../how-to-choose-a-rate-for-promotion.md` | 说明两种计费方式的适用场景与起投门槛；不确定就说不确定 |
| 9 | 新店从注册到出第一单，要走哪些步骤？要什么资质？ | wb-getting-started | `articles/get-started-on-wildberries/store-registration-china.md`、`.../your-first-sale-on-wildberries-china.md`、`articles/what-to-sell/prohibited-or-partially-restricted-goods-china.md` | 给出有序步骤清单；资质要求引用原文，不臆造材料清单 |
| 10 | 收到差评怎么处理？卖家评级掉了有什么影响？ | wb-account-and-support | `articles/communication-with-customers/customer-reviews-china.md`、`.../china-sellers-rating.md` | 说明回复时限与纠错路径；评级算法只复述文档口径 |

## 通用验收点

- 每条结论都有 `source_url` 与 `official_updated_at`。
- `volatile: true` 的文章（费率、佣金、罚则、结算、条款）用「截至 <日期>」表述，不说成永久规则。
- 语料没覆盖的问题要明确说「官方文档未覆盖」，不补猜测。
- 中文镜像是俄文原文的翻译版，可能滞后：涉及合规、禁售、罚则时提示可复核官网原文。

## 记录

| 日期 | 通过数 | 失败项 | 处理 |
| --- | --- | --- | --- |
| | /10 | | |
