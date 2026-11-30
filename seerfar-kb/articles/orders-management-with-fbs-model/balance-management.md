---
title: "按FBS模式管理库存"
source_url: https://seller.wildberries.ru/instructions/cn/ch/material/balance-management
platform: wb
locale: ch
skill: wb-fbs-logistics
category: orders-management-with-fbs-model
subcategory: fbs-order-management
official_updated_at: 2026-08-05
fetched_at: 2026-11-30
volatile: false
content_hash: b17f1c3e5cc9c7ca
---
## 库存管理

在创建商品页面并添加仓库后，需要填写商品库存信息。可前往“供货与订单→库存管理”页面操作。在此页面中，您还可以查看和编辑已上传的库存信息。

![image.png](https://static-basket-02.wbbasket.ru/vol20/article-static/72e16861-efdb-479f-98ba-e252060afbb9.png.webp)

> 请注意，如果您的商品存在一些重要问题，页面上会出现“可以改进”小部件。点击它后，右侧会打开一个面板，显示所有需要编辑的商品页面，例如添加图片或设置正确的价格。此外，在总清单中，这些有问题的商品页面会出现红色的可点击提示。点击提示同样会打开一个面板，汇总所有存在错误的商品页面。您也可以从这里快速跳转到卖家后台的相关版块，例如在商品页面中添加图片或设定正确的价格。

除了尺码、仓库、条形码和数量外，商品行中还会显示商品类型：超大型商品或大型商品。将鼠标悬停在商品类型上可查看提示说明。

## 手动上传库存

进入该页面后，点击“手动添加商品”按钮。

![image.png](https://static-basket-02.wbbasket.ru/vol20/article-static/cfea70a7-e276-4980-88f7-54a4c5226b45.png.webp)

接下来，在左侧选择仓库，并勾选想要添加的商品。然后在右侧的栏位中填写库存数量。

![image.png](https://static-basket-02.wbbasket.ru/vol20/article-static/4e6138ce-43eb-406c-ae73-0f61ab093b98.png.webp)

每个仓库将根据您为其设置的库存信息接收订单。请在为特定仓库上传库存时务必谨慎。如果商品缺货而您无法完成发货，将会因未履行订单而被处以罚款。

## 通过 XLSX 模板上传库存

在“库存管理”页面，点击“Excel 操作”按钮，并从下拉菜单中选择“下载模板”。

![image.png](https://static-basket-02.wbbasket.ru/vol20/article-static/f291d623-7f6c-40c6-aff6-7be685d4302b.png.webp)

模板为包含两列的表格：“条形码”和“数量”。

![image.png](https://static-basket-02.wbbasket.ru/vol20/article-static/ded71605-fbcc-495a-a6c6-d6eff31e2664.png.webp)

可前往“商品与价格→[商品详情页](https://seller.wildberries.ru/new-goods/all-goods)”下载商品条形码信息。

为确保模板正常运行，请勿更改表格结构。仅填写所需的数字信息，不能包含空格或其他符号。

保存填写完成的表格后，点击“Excel 操作”按钮，并选择“上传商品文件”。

![image.png](https://static-basket-02.wbbasket.ru/vol20/article-static/d0f9bf99-b956-4f2f-903a-34116e775fe4.png.webp)

在弹出的窗口中选择库存所在的仓库并上传文件，然后点击“保存”。

买家端网站和应用中的信息将在上传变更后的 15 分钟内更新。当买家下单后，库存数量将自动减少。

## 限制说明

部分商品[禁止销售](https://seller.wildberries.ru/instructions/ch/ch/material/prohibited-or-partially-restricted-goods-china)。

通过 XLSX 模板添加库存时，商品数量必须大于 0。手动添加则不受此限制。

## 编辑库存

已上传的库存可随时编辑。可手动修改“数量”一栏中的数值，并点击对勾图标保存。

![image.png](https://static-basket-02.wbbasket.ru/vol20/article-static/a5bab596-967a-45c6-a3c4-e6bfef9e3a6c.png.webp)

也可以上传更新后的 XLSX 文件，具体步骤见上文“通过 XLSX 模板上传库存”。

### 查看库存变动记录

您可以查看任意商品最近3个月的库存变动记录。操作步骤如下：  

1. 进入 “卖家仓库”→“供货与订单”→“库存管理” 。
2. 点击商品旁的三个点“...”图标。
3. 点击“下载历史记录”，系统会将XLSX文件导出至您的设备。

![img-16_9-b.png](https://static-basket-02.wbbasket.ru/vol20/article-static/40c40d9b-5cc7-4fe5-84db-3b4a6cd436ac.png.webp)

4. 在Excel或Google表格中打开文件。在“事件”列中显示：

- 新订单，
- 库存调整，
- 在个人账户或移动应用中上传商品文件，
- 在个人账户或移动应用中修改或删除商品，
- 通过API修改或删除商品。

![img-16_9-b (1).png](https://static-basket-02.wbbasket.ru/vol20/article-static/b1b5c652-c023-46c5-a77a-8f23a7514384.png.webp)

报告中每项事件均包含以下信息：

- 日期和时间；
- 订单号；
- 供货编号；
- 在个人账户或移动应用中进行操作的用户；
- 事件发生后的库存数量；
- 虚拟仓库编号；
- 商品信息——条形码、Wildberries商品编号和卖家商品编号、尺码、颜色。

> 重要提示：您只能导出自2026年4月30日起的库存记录。系统中不包含更早时间段的数据。

## 导出XLSX格式库存文件

如需导出某个仓库的库存信息，请点击“Excel 操作”→“导出商品文件”。

![image.png](https://static-basket-02.wbbasket.ru/vol20/article-static/2fd00838-df79-4f43-b127-7a04af22cad3.png.webp)

在弹窗中选择仓库并点击“下载 Excel”。

![image.png](https://static-basket-02.wbbasket.ru/vol20/article-static/6313b006-d1d1-4b1a-9b49-94ab783e32eb.png.webp)

每次导出的库存列表最多包含 25,000 行。如商品数量超过此限制，请使用 API 接口。
