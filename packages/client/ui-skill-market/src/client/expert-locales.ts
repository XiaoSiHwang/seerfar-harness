/** Localized directory, candidate handoff, and listing editor copy. */
export const en = {
  title: 'Experts', listing: 'Product listing expert', description: 'Prepare a Wildberries product listing from your own supplier records.',
  inputs: 'Supplier XLSX or CSV, product photos, or details entered by hand', delivery: 'Editable listing draft and a WB import workbook for the pilot category',
  start: 'Start listing task', opening: 'Opening listing task…', failed: 'Could not open the listing task. Try again.',
  kickoff: 'Prepare a listing draft using the product information I send in this conversation.',
  prepare: 'Prepare listing', unsupported: 'The listing expert currently supports Wildberries.', shortlist: 'Product selection',
  reference: 'Competitor reference', window: 'Observation window', ownFacts: 'Use your own product records for the listing.',
  checklist: 'Upload a supplier spreadsheet and product photos, or enter your seller SKUs and specifications. Send the message when you are ready.',
  view: 'View draft', draft: 'Listing draft', loading: 'Loading listing draft…', empty: 'Send your product details or add a field to start the draft.',
  shared: 'Product fields', sellerSku: 'Seller SKU', skuPlaceholder: 'Leave blank for a product field', add: 'Add field', field: 'Field',
  label: 'Field label', value: 'Value', unit: 'Unit', source: 'Source', operator: 'Operator', model: 'Model',
  save: 'Save', saving: 'Saving…', cancel: 'Cancel', edit: 'Edit', accept: 'Use proposed value', dismiss: 'Keep saved value',
  current: 'Saved value', proposed: 'Proposed value', pending: 'Needs review', confirmed: 'Confirmed', missing: 'Missing value',
  conflict: 'This draft changed after you opened the field. Compare the saved value and your input before saving again.',
  conflictChoice: 'Review the latest draft', failure: 'Could not save the change. Your input is still available.',
  invalid: 'Verify the field and seller SKU, then save again.', noDraft: 'This conversation has no listing draft.',
  templatePending: 'WB export and category checks require the pilot store template.',
  titleRu: 'Russian title', titleZh: 'Chinese explanation', descriptionRu: 'Russian description', packageWeight: 'Package weight',
  images: 'Product images', uploadedImage: 'Uploaded image', selectImage: 'Select a photo from this conversation', quote: 'Supplier quote', category: 'Product category', attribute: 'Other attribute',
  needsDetails: 'Draft details', noCompetitor: 'No competitor selected',
}

/** Locale keys for Seerfar expert UI. */
export type ExpertKey = keyof typeof en

/** Simplified Chinese expert surfaces. */
export const zh: Record<ExpertKey, string> = {
  title: '专家', listing: '商品上架专家', description: '用自家供应商资料准备 Wildberries 商品上架草稿。',
  inputs: '供应商 XLSX 或 CSV、商品图片，或手工录入的资料', delivery: '可编辑的上架草稿，以及 WB 试点类目导入文件',
  start: '开始上架任务', opening: '正在打开上架任务…', failed: '无法打开上架任务，请重试',
  kickoff: '请根据我在本会话提交的自家商品资料准备上架草稿。',
  prepare: '准备上架', unsupported: '商品上架专家目前支持 Wildberries', shortlist: '选品结果',
  reference: '竞品参考', window: '观察窗口', ownFacts: '请用自家商品资料填写草稿。',
  checklist: '上传供应商表格和商品图片，或填写自家货号及规格。准备好后发送消息。',
  view: '查看草稿', draft: '上架草稿', loading: '正在加载上架草稿…', empty: '发送自家商品资料或添加字段，开始填写草稿。',
  shared: '商品公共字段', sellerSku: '自家货号', skuPlaceholder: '留空表示商品公共字段', add: '添加字段', field: '字段',
  label: '字段名称', value: '值', unit: '单位', source: '来源', operator: '运营', model: '模型',
  save: '保存', saving: '正在保存…', cancel: '取消', edit: '编辑', accept: '采用建议值', dismiss: '保留已保存值',
  current: '已保存值', proposed: '建议值', pending: '待确认', confirmed: '已确认', missing: '缺少值',
  conflict: '打开字段后，草稿已有更新。请对照已保存值和本次输入，再决定是否保存。',
  conflictChoice: '查看最新草稿', failure: '保存失败，已保留本次输入',
  invalid: '请检查字段和货号后重新保存', noDraft: '此会话没有上架草稿',
  templatePending: 'WB 导出和类目校验需要试点店铺模板。',
  titleRu: '俄文标题', titleZh: '中文释义', descriptionRu: '俄文描述', packageWeight: '包装重量',
  images: '商品图片', uploadedImage: '已上传的图片', selectImage: '选择本会话已上传的图片', quote: '供应商报价', category: '商品类目', attribute: '其他属性',
  needsDetails: '草稿资料', noCompetitor: '未选择竞品',
}

/** Dictionaries loaded as a Cordis effect with the expert surface. */
export const expertLocales = { en, zh }
