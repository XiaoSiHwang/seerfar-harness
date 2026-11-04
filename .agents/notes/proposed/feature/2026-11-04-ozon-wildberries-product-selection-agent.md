# Agent Note: Ozon and Wildberries product-selection operations agent

Status: proposed

English | [中文](2026-11-04-ozon-wildberries-product-selection-agent.zh.md)

## Problem

The Ozon and Wildberries seller stack is split between market intelligence, store operations, and agent workflow. The [Seerfar API](http://doc.seerfar.cn/api-docs.html?lang=zh-CN) observes external markets, products, shops, keywords, and reviews; the official [Wildberries API](https://dev.wildberries.ru/en) and [Ozon Seller API](https://docs.ozon.ru/api/seller/) expose a seller's own catalog and permitted write operations. Neither source alone supports a closed product-selection and operations loop.

Existing products each solve a slice. Analytics SaaS helps users compare products but has weak execution, ERP and listing tools execute but provide limited decision support, and open-source agent skills are customizable but do not ship stable marketplace data, approvals, and operational traceability. Sellers still export data, compare it manually, and copy conclusions into operational tools.

The product question is therefore not another data dashboard and not a fully autonomous seller. The opportunity is an agent workspace that connects evidence, decisions, human approval, official API execution, and post-action review across both Russian marketplaces.

## Proposal

Build a dual-marketplace product-selection and operations agent workbench. It should expose one normalized product and competitor model over four layers:

- A Seerfar adapter for external market estimates, competitor observations, keywords, variants, and review analysis.
- Wildberries and Ozon official adapters for the seller's own catalog, prices, stock, orders, analytics, reviews, questions, and approved write operations.
- A provenance layer that records the source, platform, observation time, query parameters, credit cost, and whether a value is an external estimate or an official seller fact.
- Agent workflows that create reviewable recommendations, request approval before a side effect, execute through the official API, and retain a receipt for later review.

The target loop is market opportunity to competitor validation, product decision, listing preparation, pricing and stock, promotion, and review learning. The first release should be read-only outside an explicit approval step; it should not automatically change prices, stock, listings, or advertising.

## Market landscape

The category is not yet a mature "selection Harness" market. It is a set of adjacent products with different strengths:

| Segment | Representative products | Observed strengths | Main gap for this proposal |
|---|---|---|---|
| Global selection SaaS | [Jungle Scout](https://www.junglescout.com/), [Helium 10](https://www.helium10.com/), [SellerSprite](https://www.sellersprite.com/), [SmartScout](https://www.smartscout.com/) | Mature product databases, sales estimates, keywords, competitor intelligence, and broad operating suites. | Usually Amazon-first and read-heavy; not a unified Ozon plus Wildberries execution layer. |
| Content-commerce intelligence | [Kalodata](https://www.kalodata.com/), [EchoTik](https://echotik.live/), [Chanmama](https://www.chanmama.com/) | Strong TikTok Shop, Douyin, livestream, short-video, creator, and product discovery data. | Platform scope is content commerce; not seller operations on Ozon and Wildberries. |
| Russian marketplace analytics | MPSTATS, Moneyplace, Mayak, SalesFinder, Stat4Market, SellerFox | Local demand, niche, competitor, keyword, price, and historical sales intelligence for Ozon and Wildberries; see the [2025 service survey](https://www.unisender.com/ru/blog/servisy-dlya-otslezhivaniya-pozicij-tovarov-na-marketplejsah/) and [Yandex Practicum overview](https://practicum.yandex.ru/blog/servisy-analitiki-marketpleysov/). | These are the closest data competitors. Their public positioning is mostly analytics and monitoring, with less emphasis on agent orchestration, approval, and a shared execution trail. |
| Cross-border ERP and listing tools | Keyouyun, Zhixia, Dianxiaomi, Mango | Product collection, listing, orders, inventory, fulfillment, and multi-store execution. | Execution is strong, but cross-platform opportunity discovery and explainable product decisions are secondary. |
| Open-source agent skills and workflows | [SeaLeap ecommerce skills](https://github.com/xjli360/sealeap-ecommerce-skills), [OpenClaw ecommerce multi-agent](https://github.com/cogine-ai/awesome-openclaw-zh/blob/main/usecases/productivity/14-ecommerce-multi-agent-ops.md), [ecommerce-helper](https://github.com/Jiaranbb/ecommerce-helper), [cross-border LangGraph projects](https://github.com/anlan-dev/cross-border-ai) | Customizable prompts, tools, multi-agent coordination, local deployment, and rapid workflow experiments. | They rarely own a stable commercial data source, permission model, billing, approvals, or end-to-end productization. |

SeaLeap is especially relevant because its public skill catalog includes Ozon workflows, but those workflows depend on another analytics provider. This confirms demand for Ozon selection expertise while leaving room for a product that owns the data connection and the operating loop.

The gap is not data volume alone. Russian analytics products set a high bar for marketplace coverage, so differentiation must come from combining external market evidence with the seller's private facts, then turning recommendations into reviewable actions with traceability.

## Independent capabilities

The following capabilities can ship independently and then compose into the full loop:

| Priority | Capability | User outcome | Primary data | Side effect |
|---|---|---|---|---|
| P0 | Market opportunity radar | Find categories with demand, growth, concentration, price-band, seasonality, and risk signals. | Seerfar category, hot-list, product, and trend data. | None; produces a ranked report and watchlist. |
| P0 | Bestseller and potential-product mining | Shortlist fast-growing, high-demand, low-competition products for deeper validation. | Seerfar hot lists, product detail, similar products, and monthly trend. | None; produces a candidate pool. |
| P0 | Competitor monitoring center | Track selected products for price, sales trend, rank, variants, category, and shop changes. | Seerfar product, shop, variant, and trend snapshots. | None; produces alerts and periodic reports. |
| P0 | Review insight | Extract pain points, unmet needs, quality complaints, and differentiation opportunities. | Seerfar review tasks, reports, word frequency, and raw reviews; later the seller's own official reviews. | None; produces product hypotheses and listing evidence. |
| P1 | Keyword and listing optimization | Find demand-bearing keywords and propose titles, attributes, and copy improvements. | Seerfar keyword mining and reverse lookup; official product cards. | Drafts content; an approved official update requires verified permission. |
| P1 | Variant opportunity analysis | Compare color, size, bundle, and other variant performance to identify missing or weak offers. | Seerfar variant characteristics, top variants, all variants, and monthly trend. | None initially; produces a variant recommendation. |
| P1 | Price and profit simulation | Model competitor price bands, commissions, logistics, taxes, discounts, and advertising cost. | Seerfar competitor prices; official prices, orders, finance, and fee data. | Scenario only; an approved price change remains gated. |
| P1 | Shop benchmarking | Compare the seller's catalog and share of shelf with selected shops and brands. | Official seller catalog plus Seerfar shop, brand, and category data. | None; produces gap analysis. |
| P2 | Smart product onboarding | Generate category attributes, listing copy, media requirements, and validation checks from product facts. | Official category schemas and seller-provided product data. | Creates a draft; publishing requires explicit approval. |
| P2 | Inventory and replenishment advisor | Forecast demand and flag stockout or overstock risk by warehouse and FBO/FBS mode. | Official stock, orders, and analytics plus market trend. | Suggestion only; approved stock updates come later. |
| P2 | Promotion and advertising assistant | Recommend participating products, discounts, bids, and budgets from product role and observed response. | Official promotion and advertising data plus sales outcomes. | Creates a proposal; approved campaign changes come later. |
| P2 | Automated operating workflows | Run scheduled scans, rules, approvals, execution, and outcome checks as one reusable workflow. | All approved adapters and prior workflow receipts. | Always human-in-the-loop for write operations. |

## API capability map

The current integration boundary is asymmetric: Seerfar is the external observation layer, while the official APIs are authoritative for a seller's own account.

| Source | Verified or publicly described capability | Product use |
|---|---|---|
| Seerfar Open API | The reviewed documentation exposes 43 operations under `/open-api`, uses `Authorization: Bearer <API Key>`, and returns `code`, `msg`, and `data`. Coverage includes shop, brand, category, product, similar product, variants, monthly sales trend, hot lists, market keywords, keyword mining and reverse lookup, collection tasks, and asynchronous review analysis for Ozon and Wildberries. | Market opportunity, competitor intelligence, keyword discovery, variant comparison, and review-mining input. |
| Wildberries official API | Public documentation covers products and media, prices and discounts, warehouses and stock, FBS and FBW supply flows, analytics and reports, reviews and questions, promotions, and finance. | Authoritative seller data and approved execution; endpoint permissions, limits, sandbox behavior, and event-notification support still require implementation-time verification. |
| Ozon Seller API | Public documentation covers product import and attributes, prices and stock, FBS and FBO postings, delivery and returns, finance, analytics, reviews, questions, customer messages, and some advertising operations. | Authoritative seller data and approved execution; product, Premium, and regional permissions still require implementation-time verification. |

The official capability table is a product-planning boundary, not a claim that every endpoint has been exercised. No seller API keys were available during this review, and both official documentation sites constrained automated retrieval. Each connector must record verified endpoints, required roles, limits, unsupported methods, and test evidence before the corresponding product feature is marked available.

### Seerfar credit constraints

Seerfar pricing is part of the product design because an agent can multiply queries. The reviewed documentation lists these representative charges:

| Operation | Credit charge |
|---|---|
| Similar products | 15 per request |
| Variant characteristics | 1 per request |
| Top variants | 3 per request |
| All variants | 3 per request |
| Monthly sales trend | 1 per request |
| Product collection | 3 per SKU |
| Collection-box query | 3 per request |
| Review analysis task | 200 per SKU |
| Review report and detail queries | 0 per request |

These values must be treated as platform configuration that can change. Review analysis is asynchronous, and concurrent task creation for the same account and platform can return error `6102` without creating a task or charging credits. Product behavior therefore requires explicit cost estimates, budget guards, cached observations, task status, idempotency keys, and a clear distinction between "request accepted" and "analysis complete."

## Trust and execution model

The agent must never blur market estimates with seller facts:

- Label every observation as `market-estimate`, `seller-official`, or `derived`, and retain its platform, source, timestamp, and query.
- Show an evidence chain for each recommendation: data points, comparison baseline, assumptions, confidence, and disconfirming signals.
- Use a fixed action lifecycle: recommendation, human approval, official API request, receipt, and outcome review.
- Make write actions idempotent where the official API permits it, and show partial or unknown outcomes instead of retrying blindly.
- Enforce tenant isolation for API keys and seller data, redact secrets from logs and model context, and retain an audit trail.
- Cache expensive immutable observations and allow users to cap the number of credits or SKUs in one workflow.

## Open questions

- Is the primary buyer a China-based cross-border seller, a locally registered Russian seller, or an agency managing multiple seller accounts?
- Which official account types and permission tiers must be supported first for each marketplace?
- Should Seerfar credit usage be included in a subscription, sold as a pass-through budget, or billed per workflow?
- Which single write action, if any, is safe enough for the first approved execution path: listing draft, price update, or stock update?

## Alternatives considered

**Clone a global Amazon selection SaaS.** This is well-understood, but Ozon and Wildberries have different category schemas, fulfillment modes, data vendors, and operating rules. A generic copy would spend effort on a crowded dashboard market while missing local execution and evidence provenance.

**Build only a Russian-market analytics dashboard.** This would compete directly with established Ozon and Wildberries analytics providers. It could be viable, but it gives up the product's distinctive combination of external intelligence, private seller data, agent recommendations, approvals, and official API execution.

**Use only the official marketplace APIs.** This gives authoritative store data and write access, but it cannot reveal competitor sales, market share, external keyword demand, or product discovery signals. An agent with only first-party data can optimize the existing catalog but cannot validate new opportunities.

**Use only the Seerfar API.** This enables fast market research but cannot verify the seller's actual cost, stock, orders, listing state, or post-change outcome. It would remain a research assistant rather than an operating Harness.

**Deliver an open-source skill pack only.** A skill pack can demonstrate workflows and be easy to customize, but it would not own stable connectors, credential isolation, billing controls, approvals, monitoring, or product support. The product can expose skills later without making them the whole business.

**Automate listings, prices, stock, and promotions immediately.** This maximizes the apparent capability but creates platform-policy, data-quality, and financial risk before connector permissions and action guarantees are proven. The proposal deliberately starts with recommendations and human approval.

## Acceptance criteria

- A user can select Ozon or Wildberries, run the P0 opportunity workflow, and receive a ranked result with source, timestamp, assumptions, and confidence.
- Every displayed item is identifiable as an external market estimate, an official seller fact, or a derived metric; the interface never presents an estimate as an official value.
- Each recommendation can open an evidence view containing the underlying observations, comparison baseline, and disconfirming signals.
- A user can create, pause, and review competitor watches, and a watch produces a deduplicated change alert with before and after evidence.
- Review analysis exposes task state, estimated and consumed credits, cache status, partial failures, retry policy, and the documented `6102` outcome.
- No official write request occurs without an explicit approval record, and every attempt stores the request, response or unknown state, idempotency key, and observed outcome.
- The connector status page lists verified endpoints, required permissions, rate limits, unsupported capabilities, and test evidence separately for Wildberries and Ozon.

## Risks

- Seerfar and other third-party analytics are estimates. Coverage, historical depth, attribution, and error rates can differ by category and marketplace, so the product must not present them as audited sales facts.
- Official API behavior was not exercised in this review. Some documented capabilities may depend on seller country, account type, subscription tier, token role, sandbox availability, or limits not visible in public summaries.
- Credit-heavy workflows, especially review analysis, can become economically unattractive without batching, caching, and user-visible budget controls.
- Ozon and Wildberries differ in category attributes, fulfillment, fee models, review semantics, and write contracts. A premature shared schema can hide material differences and produce unsafe recommendations.
- Automatic write operations can create direct financial and policy consequences. A stale observation, wrong tenant, duplicate retry, or partial success can change prices, stock, or listings incorrectly.
- Model-generated product conclusions can sound more certain than the evidence supports. Recommendations therefore need calibrated confidence, citations, and a clear "insufficient evidence" outcome.
- Marketplace APIs and commercial data terms can change. Connector contracts, data retention, resale rights, and cost assumptions need periodic review.

## Out of scope

The first proposal does not cover a standalone warehouse system, payments, tax filing, full accounting, a general-purpose BI platform, or fully autonomous advertising. It also does not promise every capability exposed by official APIs; only the features with verified permissions and a supported seller workflow become product commitments.
