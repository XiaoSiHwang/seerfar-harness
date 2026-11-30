---
title: "什么是 WB API 以及如何使用"
source_url: https://seller.wildberries.ru/instructions/cn/ch/material/what-is-wb-api-and-how-to-work-with-it-china
platform: wb
locale: ch
skill: wb-account-and-support
category: integration
subcategory: api-integration
official_updated_at: 2026-07-28
fetched_at: 2026-11-30
volatile: false
content_hash: 931fecc00b995812
---
您不仅可以通过网页版卖家后台管理自己的店铺，还可以使用第三方服务或自有程序来管理店铺。这些程序可以通过 WB API 与您的店铺连接。

## 什么是WB API

WB API（应用程序编程接口）是一种程序接口，它允许第三方服务和卖家自有程序与 Wildberries 店铺交换信息。通过 WB API 集成，您可以实现店铺管理流程的自动化，提高工作效率，并实现业务的规模化扩展。

## WB API 对卖家的用途

使用 WB API，您不仅可以通过个人账户手动管理 Wildberries 店铺和获取数据，还可以借助第三方或自有解决方案实现以下功能：

- 简化并加快日常操作；
- 自动化商品和广告管理；
- 在新订单生成时及时获知，并快速发送至配货，然后分析销售数据；
- 与内部会计或管理系统交换数据；
- 简化处理买家评论和问题的流程（例如，使用快速生成标准回复的解决方案）。

## 哪些系统可用于集成

- 成品解决方案目录 — 经验证的第三方服务，已与 WB API 集成，支持快速接入。如果您不希望或无法自行开发集成，可以通过这些服务开始自动化操作。目录可 通过链接访问 。
- 其他已与 WB Partners 兼容但尚未加入目录的成品解决方案。
- 您自己的信息系统，可自行开发与 WB Partners 店铺的集成。

## 如何通过 API 连接店铺

有两种方式可以将第三方成品服务或自有信息系统连接到 WB Partners 的卖家店铺：

### 通过令牌连接

此方式适用于自有开发或不支持 OAuth 2.0 的第三方解决方案。连接时，您需要手动创建一个特殊的令牌，用于在与第三方服务或自有信息系统交换数据时访问您的店铺。

> 关于该连接方法的详细说明，请[参阅相关指南](https://seller.wildberries.ru/instructions/ch/ch/material/how-to-connect-via-api-with-token-china)。

### 通过 OAuth 2.0 连接

这是一种更安全、更便捷的第三方服务连接方式，适用于成品解决方案目录中的服务。它可以可靠地保护您的数据，无需管理令牌。

> 如果服务支持 OAuth 2.0，我们建议使用此方式进行集成，因为它是操作最简单、最方便且最安全的 WB API 使用方式。

如果服务不支持 OAuth 2.0，或者您使用自有开发系统，则请选择通过令牌连接。

> 关于该连接方法的详细说明，请[参阅相关指南](http://seller.wildberries.ru/instructions/ch/ch/material/A-1333)。
