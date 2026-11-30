---
description: "Budgeted Wildberries and Ozon sourcing shortlists with Seerfar evidence and RUB purchase-price ceilings."
kind: "package-reference"
---

# @deepseek-ai/dsh-tool-product-selection

English | [中文](README.zh.md)

## Summary

The `seerfar_select_products` tool shortlists products from one Seerfar ranking page and retrieves product details and monthly sales within a seller-approved credit and request budget. When the seller supplies costs and a target margin, it calculates the maximum RUB purchase price per unit.

## Table of Contents

- [Run a selection](#run-a-selection)
- [Read the shortlist](#read-the-shortlist)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

<a id="run-a-selection"></a>
## Run a selection

The [Seerfar bundle](../../bundle/seerfar-app/README.md) mounts this tool. For a custom profile, mount it with a provider of `ctx.seerfar`. Supply `wb` or `ozon`, a category or keyword, and `maxCredits`. Optional criteria include the observation month, fulfillment, price, sales and review count. Review count can screen listings by existing review volume. Seerfar figures are marketplace estimates.

Defaults reserve 10 credits for the ranking, 3 per detail request and 1 per trend request. The tool scans up to 30 ranked rows, verifies up to five candidates by default and has a 45-second deadline. The [configuration catalog](../../../docs/config-catalog.md) lists the deployment overrides for prices, scan size and deadline. Use credit prices for the deployed account. A started request reserves its configured price even if it fails.

<a id="read-the-shortlist"></a>
## Read the shortlist

The tool preserves vendor windows when returned and labels requested windows otherwise. Each candidate has a status. `ready-for-quote` means the listing has positive estimated demand and price, matched detail, at least two populated monthly sales values, and a positive purchase-price ceiling. `needs-costs` means those evidence checks passed and the seller cost scenario is missing. `needs-evidence` identifies missing data, a budget stop, or a provider failure after ranking. If the initial ranking fails, the tool returns an error.

The ceiling is selling price × (1 − proportional costs − target margin) − other per-unit costs in RUB, rounded down to the kopeck. The seller supplies the costs and margin for the whole run. A shortlist entry can carry a conditional ceiling while its evidence is incomplete. The logged result includes the inputs and attempted queries, their reserved credits and their outcomes.

<a id="model-experience"></a>
## Model Experience

### Tool schemas

#### What the model sees

The [tool catalog](../../../docs/tool-catalog.md#deepseek-aidsh-tool-product-selection) gives the input schema. The result is JSON text with the marketplace, windows, candidate statuses and request ledger. The model can use it to cite observed and calculated figures and to retain provisional statuses in a requested CSV.

#### Token effect

The schema contributes a fixed request cost. Result size grows with the shortlisted candidates and attempts. Each candidate carries at most twelve monthly trend points.

#### KV Cache effect

Configuration changes to credit prices, scan size or deadline affect execution. The tool declaration stays stable until the schema or description changes.

## Known Limitations and Deferred Work

- The credit and call limits apply to one selection. Separate runs share the account's vendor balance and rate limits.
- The estimate uses the ranking price and one per-unit cost scenario for the shortlist. Obtain supplier quotes and listing-specific costs before ordering.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

The keyless Session fixture asserts that the ranking, detail, and trend requests fit the budget and that provisional candidates survive replay. Update the fixture when changing model-visible fields or credit accounting.

</details>
