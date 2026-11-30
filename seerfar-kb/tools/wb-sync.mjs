#!/usr/bin/env node
/**
 * Wildberries 卖家帮助中心（中文版）→ Markdown 语料同步器。
 *
 * 无第三方依赖：只用 fetch 与 node: 内置模块。
 * 用法：
 *   node seerfar-kb/tools/wb-sync.mjs               # 增量同步并重写 INDEX.md
 *   node seerfar-kb/tools/wb-sync.mjs --dry-run     # 只报告变更，不落盘
 *   node seerfar-kb/tools/wb-sync.mjs --limit=5     # 冒烟：只处理前 5 篇
 *   node seerfar-kb/tools/wb-sync.mjs --only=slug   # 只重建指定文章
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ORIGIN = 'https://seller.wildberries.ru'
const LOCALE = '/instructions/cn/ch'
const CONCURRENCY = 4
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'

/** 帮助中心一级分类 → 域技能目录名。未列出的分类落到兜底技能。 */
const SKILL_BY_CATEGORY = {
  'get-started-on-wildberries': 'wb-getting-started',
  'what-to-sell': 'wb-getting-started',
  'how-to-add-items-in-your-store': 'wb-items-and-content',
  'orders-management-with-fbs-model': 'wb-fbs-logistics',
  'large-scale-items': 'wb-fbs-logistics',
  'items-promotion': 'wb-promotion-and-pricing',
  'how-to-get-more-sales': 'wb-finance-and-tariffs',
  'store-balance-and-documents': 'wb-finance-and-tariffs',
  analytics: 'wb-analytics',
  'communication-with-customers': 'wb-account-and-support',
  'account-settings': 'wb-account-and-support',
  integration: 'wb-account-and-support',
  'problem-solutions': 'wb-account-and-support',
}
const FALLBACK_SKILL = 'wb-account-and-support'

/** 单篇文章级别的例外：分类归属与主题域不一致时按主题域归类。 */
const SKILL_BY_SLUG = {
  'tariffs-blank-china': 'wb-finance-and-tariffs',
  'profit-calculator-china': 'wb-finance-and-tariffs',
}

/** 子类级别的例外：价格类文章归营销，不跟随一级分类。 */
const SKILL_BY_SUBCATEGORY = {
  'prices-and-discounts-on-your-goods': 'wb-promotion-and-pricing',
}

/** 数值会变、镜像数字不能当现值讲的子类。 */
const VOLATILE_SUBCATEGORIES = new Set([
  'prices-and-discounts-on-your-goods',
  'tariff-constructor',
  'terms-and-conditions',
  'store-balance',
  'financial-reports',
  'introduction-to-sellers-portal',
  'wb-promotion',
  'events-and-discounts',
])

const args = new Set(process.argv.slice(2))
const dryRun = args.has('--dry-run')
const reindexOnly = args.has('--reindex')
const limit = Number(readFlag('--limit') ?? 0)
const only = readFlag('--only')

/** 读取 `--name=value` 形式的参数值。 */
function readFlag(name) {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith(`${name}=`)) return arg.slice(name.length + 1)
  }
  return undefined
}

/** 带重试与超时的文本抓取。 */
async function fetchText(url, attempts = 3) {
  let lastError
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': USER_AGENT, 'accept-language': 'zh-CN,zh;q=0.9' },
        redirect: 'follow',
        signal: AbortSignal.timeout(30_000),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return await response.text()
    } catch (error) {
      lastError = error
      if (attempt < attempts) await sleep(800 * attempt)
    }
  }
  throw new Error(`${url} 抓取失败：${lastError?.message ?? lastError}`)
}

/** 以固定并发跑一批异步任务。 */
async function mapPool(items, worker, concurrency = CONCURRENCY) {
  const results = new Array(items.length)
  let cursor = 0
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(runners)
  return results
}

/** 取出去重后的匹配链接路径。 */
function uniqueLinks(html, pattern) {
  return [...new Set([...html.matchAll(pattern)].map(match => match[1]))]
}

/** 把 RSC flight 数据拼成可检索的字符串。 */
function flightPayload(html) {
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)]
  return chunks.map(match => JSON.parse(`"${match[1]}"`)).join('')
}

/** 从花括号位置切出完整 JSON 对象文本。 */
function sliceObject(text, start) {
  let depth = 0
  let inString = false
  let escaped = false
  for (let index = start; index < text.length; index += 1) {
    const char = text[index]
    if (escaped) {
      escaped = false
      continue
    }
    if (char === '\\') {
      escaped = true
      continue
    }
    if (char === '"') {
      inString = !inString
      continue
    }
    if (inString) continue
    if (char === '{') depth += 1
    if (char === '}') {
      depth -= 1
      if (depth === 0) return text.slice(start, index + 1)
    }
  }
  throw new Error('material 对象未闭合')
}

/** 解析文章页里的 material 元数据。 */
function readMaterialMeta(payload) {
  const start = payload.indexOf('"material":{')
  if (start < 0) throw new Error('页面缺少 material 元数据')
  const raw = sliceObject(payload, payload.indexOf('{', start)).replaceAll('"$undefined"', 'null')
  const meta = JSON.parse(raw)
  if (!meta.contentUrl) throw new Error('material 缺少 contentUrl')
  return meta
}

/** 解析 Lexical 编辑器状态为 Markdown 正文。 */
function renderMarkdown(state) {
  const blocks = state?.root?.children ?? []
  return blocks
    .map(node => renderBlock(node, 0))
    .filter(Boolean)
    .join('\n\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** 渲染单个块级节点。 */
function renderBlock(node, depth) {
  if (!node || typeof node !== 'object') return ''
  switch (node.type) {
    case 'paragraph':
      return renderInline(node.children)
    case 'heading': {
      const level = Number(node.tag?.slice(1) ?? 2)
      return `${'#'.repeat(Math.min(level, 6))} ${renderInline(node.children)}`
    }
    case 'list':
      return renderList(node, depth)
    case 'listitem':
      return renderList({ ...node, type: 'list' }, depth)
    case 'table':
      return renderTable(node)
    case 'image':
      return renderImage(node)
    case 'block':
      return renderCallout(node, depth)
    case 'collapsible-container':
      return renderCollapsible(node, depth)
    case 'quote':
      return renderInline(node.children).split('\n').map(line => `> ${line}`).join('\n')
    case 'linebreak':
      return '\n'
    case 'text':
      return renderInline([node])
    default:
      return renderInline(node.children, depth)
  }
}

/** 渲染列表，按缩进保留嵌套结构。 */
function renderList(node, depth) {
  const ordered = node.listType === 'number'
  const items = (node.children ?? []).filter(child => child?.type === 'listitem')
  const lines = items.map((item, index) => {
    const bullet = ordered ? `${item.value ?? index + 1}.` : '-'
    const body = (item.children ?? [])
      .filter(child => child?.type !== 'list')
      .map(child => renderBlock(child, depth + 1))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    const nested = (item.children ?? [])
      .filter(child => child?.type === 'list')
      .map(child => renderList(child, depth + 1).split('\n').map(line => `  ${line}`).join('\n'))
      .join('\n')
    return [`${'  '.repeat(depth)}${bullet} ${body}`, nested].filter(Boolean).join('\n')
  })
  return lines.join('\n')
}

/** 渲染表格；首行作为表头。 */
function renderTable(node) {
  const rows = (node.children ?? []).map(row =>
    (row.children ?? []).map(cell =>
      (cell.children ?? [])
        .map(child => renderBlock(child, 0))
        .join(' ')
        .replace(/\s+/g, ' ')
        .replaceAll('|', '\\|')
        .trim()))
  if (rows.length === 0) return ''
  const width = Math.max(...rows.map(row => row.length))
  const pad = row => [...row, ...Array(width - row.length).fill('')]
  const [header, ...body] = rows.map(pad)
  return [header, Array(width).fill('---'), ...body].map(row => `| ${row.join(' | ')} |`).join('\n')
}

/** 渲染图片：保留官方地址与替代文本。 */
function renderImage(node) {
  const alt = (node.altText ?? '图片').replace(/[\r\n]/g, ' ').trim()
  const caption = (node.caption?.editorState?.root?.children ?? [])
    .map(child => renderBlock(child, 0))
    .join(' ')
    .trim()
  const image = `![${alt}](${node.src})`
  return caption ? `${image}\n\n${caption}` : image
}

/** 把 alert 类块渲染为引用块。 */
function renderCallout(node, depth) {
  const body = (node.children ?? []).map(child => renderBlock(child, depth + 1)).join('\n\n').trim()
  return body.split('\n').map(line => `> ${line}`).join('\n')
}

/** 折叠块渲染为 details，保留标题与正文。 */
function renderCollapsible(node, depth) {
  const parts = (node.children ?? []).map(child => {
    if (child?.type === 'collapsible-title') return `**${renderInline(child.children)}**`
    return (child?.children ?? []).map(item => renderBlock(item, depth + 1)).join('\n\n')
  })
  return parts.filter(Boolean).join('\n\n')
}

/** 渲染行内节点，处理粗体、斜体、代码与链接。 */
function renderInline(children = [], depth = 0) {
  return (children ?? []).map(node => {
    if (!node || typeof node !== 'object') return ''
    switch (node.type) {
      case 'text': {
        const raw = node.text ?? ''
        const format = Number(node.format ?? 0)
        const bold = (format & 1) === 1 && raw.trim() === raw && raw.length > 0
        const italic = (format & 2) === 2 && raw.trim() === raw && raw.length > 0
        const code = (format & 16) === 16 && raw.length > 0
        if (code) return `\`${raw}\``
        const emphasis = `${bold ? '**' : ''}${italic ? '*' : ''}${raw}${italic ? '*' : ''}${bold ? '**' : ''}`
        return emphasis
      }
      case 'link':
        return `[${renderInline(node.children, depth)}](${node.url})`
      case 'linebreak':
        return '\n'
      case 'image':
        return `\n${renderImage(node)}\n`
      default:
        return renderInline(node.children ?? [], depth)
    }
  }).join('')
}

/** 生成文章文件的 frontmatter 与正文。 */
function composeDocument(record, body) {
  const header = [
    '---',
    `title: ${quoteYaml(record.title)}`,
    `source_url: ${record.url}`,
    'platform: wb',
    `locale: ${record.language}`,
    `skill: ${record.skill}`,
    `category: ${record.category}`,
    `subcategory: ${record.subcategory}`,
    `official_updated_at: ${record.official_updated_at}`,
    `fetched_at: ${record.fetched_at}`,
    `volatile: ${record.volatile}`,
    `content_hash: ${record.content_hash}`,
    '---',
    '',
  ].join('\n')
  return `${header}${body}\n`
}

/** YAML 双引号字符串，转义反斜杠与引号。 */
function quoteYaml(value) {
  return `"${String(value ?? '').replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`
}

/** 截取 ISO 日期部分。 */
function isoDate(value) {
  const parsed = new Date(String(value ?? ''))
  return Number.isNaN(parsed.valueOf()) ? 'unknown' : parsed.toISOString().slice(0, 10)
}

/** 当前日期，YYYY-MM-DD。 */
function today() {
  return new Date().toISOString().slice(0, 10)
}

/** 内容哈希。 */
function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

/** 读取 manifest.jsonl 为 slug → 记录 的映射。 */
async function loadManifest() {
  const path = join(ROOT, 'manifest.jsonl')
  let raw = ''
  try {
    raw = await readFile(path, 'utf8')
  } catch {
    return new Map()
  }
  const entries = raw.split('\n').filter(line => line.trim()).map(line => JSON.parse(line))
  return new Map(entries.map(entry => [entry.slug, entry]))
}

/** 写出排序后的 manifest.jsonl。 */
async function saveManifest(records) {
  const lines = [...records.values()].sort((a, b) => a.slug.localeCompare(b.slug)).map(record => JSON.stringify(record))
  await writeFile(join(ROOT, 'manifest.jsonl'), `${lines.join('\n')}\n`)
}

/** 发现全部文章：分类 → 子类 → 文章。 */
async function discover() {
  const categoriesHtml = await fetchText(`${ORIGIN}${LOCALE}/categories`)
  const categories = uniqueLinks(categoriesHtml, /href="(\/instructions\/cn\/ch\/category\/[^"]+)"/g)
  const entries = []
  for (const categoryPath of categories) {
    const categorySlug = categoryPath.split('/').pop()
    const categoryHtml = await fetchText(`${ORIGIN}${categoryPath}`)
    const subcategories = uniqueLinks(categoryHtml, /href="(\/instructions\/cn\/ch\/subcategory\/[^"]+)"/g)
    for (const subcategoryPath of subcategories) {
      const subcategorySlug = subcategoryPath.split('/').pop()
      const subcategoryHtml = await fetchText(`${ORIGIN}${subcategoryPath}`)
      const slugs = uniqueLinks(subcategoryHtml, /href="\/instructions\/cn\/ch\/material\/([^"?]+)/g)
      for (const slug of slugs) {
        entries.push({
          slug,
          categorySlug,
          subcategorySlug,
          skill: resolveSkill(categorySlug, subcategorySlug, slug),
          volatile: VOLATILE_SUBCATEGORIES.has(subcategorySlug),
          url: `${ORIGIN}${LOCALE}/material/${slug}`,
          pageUrl: `${ORIGIN}${LOCALE}/material/${slug}?categoryId=${subcategorySlug}&goBackOption=prevRoute`,
        })
      }
    }
  }
  const bySlug = new Map(entries.map(entry => [entry.slug, entry]))
  return [...bySlug.values()]
}

/** 按分类/子类/文章重新解析域技能。 */
function resolveSkill(category, subcategory, slug) {
  return SKILL_BY_SLUG[slug]
    ?? SKILL_BY_SUBCATEGORY[subcategory]
    ?? SKILL_BY_CATEGORY[category]
    ?? FALLBACK_SKILL
}

/** 同步一篇文档，返回状态、记录与正文。 */
async function syncArticle(entry, previous) {
  const html = await fetchText(entry.pageUrl)
  const meta = readMaterialMeta(flightPayload(html))
  const content = JSON.parse(await fetchText(meta.contentUrl))
  const body = renderMarkdown(content.reachEditorState)
  const record = buildRecord(entry, meta, body)
  const document = composeDocument(record, body)
  record.bytes = Buffer.byteLength(document)
  const status = previous === undefined ? 'added' : previous.content_hash === record.content_hash ? 'unchanged' : 'changed'
  if (!dryRun) await writeArticle(record, document)
  return { status, record, previous }
}

/** 从抓取结果组装 manifest 记录。 */
function buildRecord(entry, meta, body) {
  return {
    slug: entry.slug,
    title: meta.title,
    url: entry.url,
    skill: entry.skill,
    category: entry.categorySlug,
    subcategory: entry.subcategorySlug,
    language: meta.language ?? 'zh',
    official_updated_at: isoDate(meta.updatedAt),
    fetched_at: today(),
    volatile: entry.volatile,
    content_hash: sha256(body).slice(0, 16),
    bytes: 0,
    path: `articles/${entry.categorySlug}/${entry.slug}.md`,
  }
}

/** 写入一篇文章（frontmatter 始终以 manifest 记录为准）。 */
async function writeArticle(record, document) {
  const target = join(ROOT, record.path)
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, document)
}

/** 取回已落盘文章的正文。 */
async function readArticleBody(record) {
  const text = await readFile(join(ROOT, record.path), 'utf8')
  const end = text.indexOf('\n---\n', 4)
  return text.slice(end + 5).replace(/\n$/, '')
}

/** 用 manifest 重写全部 frontmatter，不联网。 */
async function reindex(records) {
  const rewritten = []
  for (const record of records.values()) {
    record.skill = resolveSkill(record.category, record.subcategory, record.slug)
    record.volatile = VOLATILE_SUBCATEGORIES.has(record.subcategory)
    const body = await readArticleBody(record)
    const document = composeDocument(record, body)
    record.bytes = Buffer.byteLength(document)
    if (!dryRun) await writeArticle(record, document)
    rewritten.push(record.slug)
  }
  return rewritten
}

/** 重新生成每个域技能的 INDEX.md 导航。 */
async function writeIndexes(records) {
  const bySkill = new Map()
  for (const record of records) {
    if (!bySkill.has(record.skill)) bySkill.set(record.skill, [])
    bySkill.get(record.skill).push(record)
  }
  for (const [skill, entries] of bySkill) {
    const rows = entries
      .sort((a, b) => a.category.localeCompare(b.category) || a.subcategory.localeCompare(b.subcategory) || a.title.localeCompare(b.title))
      .map(record => `| [${record.title}](${relativePath(skill, record.path)}) | ${record.subcategory} | ${record.official_updated_at}${record.volatile ? ' ⚠️' : ''} |`)
    const table = ['| 文章 | 子类 | 官方更新 |', '| --- | --- | --- |', ...rows].join('\n')
    const body = [
      '<!-- 由 tools/wb-sync.mjs 生成，勿手改。 -->',
      '',
      '# 文章索引',
      '',
      '⚠️ 标记的文章包含会变动的数值（费率、佣金、罚则、结算），回答前必须核验或标注 as-of。',
      '',
      table,
      '',
    ].join('\n')
    if (dryRun) continue
    const directory = join(ROOT, 'skills', skill)
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, 'INDEX.md'), body)
  }
  return bySkill
}

/** 文章链接取仓库根相对路径，便于 fs 工具直接读取。 */
function relativePath(skill, articlePath) {
  return `seerfar-kb/${articlePath}`
}

/** 清理已无文章的旧域技能索引，保留手写的 SKILL.md。 */
async function pruneIndexes(activeSkills) {
  let entries = []
  try {
    entries = await readdir(join(ROOT, 'skills'))
  } catch {
    return []
  }
  const stale = entries.filter(entry => !activeSkills.has(entry))
  if (!dryRun) {
    for (const entry of stale) await rm(join(ROOT, 'skills', entry, 'INDEX.md'), { force: true })
  }
  return stale
}

/** 校验 SKILL.md frontmatter 约定：name 与目录同名，description 用块标量以避开冒号。 */
async function checkSkillFrontmatter() {
  const problems = []
  for (const skill of await readdir(join(ROOT, 'skills'))) {
    let text
    try {
      text = await readFile(join(ROOT, 'skills', skill, 'SKILL.md'), 'utf8')
    } catch {
      continue
    }
    const end = text.indexOf('\n---', 4)
    const lines = end === -1 ? [] : text.slice(4, end).split('\n')
    if (!lines.includes(`name: ${skill}`)) problems.push(`${skill}: name 缺失或与目录名不一致`)
    const declared = lines.find(line => line.startsWith('description:'))
    if (declared === undefined) problems.push(`${skill}: 缺少 description`)
    else if (!/^description: (?:>-?|\|-?|["'])/.test(declared)) problems.push(`${skill}: description 必须用块标量（>-）`)
  }
  return problems
}

/** 校验 SKILL.md 路由表中的文章链接是否仍然存在。 */
async function checkSkillLinks(records) {
  const known = new Set(records.map(record => record.path))
  const missing = []
  const directories = await readdir(join(ROOT, 'skills'))
  for (const skill of directories) {
    let body = ''
    try {
      body = await readFile(join(ROOT, 'skills', skill, 'SKILL.md'), 'utf8')
    } catch {
      continue
    }
    for (const match of body.matchAll(/\]\((seerfar-kb\/articles\/[^)]+\.md)\)/g)) {
      if (!known.has(match[1].replace('seerfar-kb/', ''))) missing.push(`${skill}: ${match[1]}`)
    }
  }
  return missing
}

/** 清理官方已下线的文章文件。 */
async function prune(removed) {
  for (const record of removed) {
    if (!dryRun) await rm(join(ROOT, record.path), { force: true })
  }
}

/** 打印本次同步报告。 */
function report({ counts, changed, added, removed, skipped, staleIndexes, missingLinks, frontmatterProblems }) {
  const lines = [
    `同步完成：新增 ${counts.added} · 变更 ${counts.changed} · 未变 ${counts.unchanged} · 下线 ${removed.length}`,
  ]
  if (added.length) lines.push(`新增：${added.join(', ')}`)
  if (changed.length) lines.push(`变更：${changed.join(', ')}`)
  if (removed.length) lines.push(`下线：${removed.map(record => record.slug).join(', ')}`)
  if (skipped.length) lines.push(`跳过：${skipped.join(', ')}`)
  if (staleIndexes.length) lines.push(`清理旧索引：${staleIndexes.join(', ')}`)
  if (missingLinks.length) lines.push(`SKILL.md 链接失效：\n  ${missingLinks.join('\n  ')}`)
  if (frontmatterProblems.length) lines.push(`SKILL.md frontmatter 问题：\n  ${frontmatterProblems.join('\n  ')}`)
  if (dryRun) lines.push('（dry-run：未写入磁盘）')
  console.log(lines.join('\n'))
}

/** 睡眠。 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function main() {
  const previous = await loadManifest()
  if (reindexOnly) {
    const rewritten = await reindex(previous)
    if (!dryRun) {
      await saveManifest(previous)
      await writeIndexes([...previous.values()])
    }
    const staleIndexes = await pruneIndexes(new Set([...previous.values()].map(record => record.skill)))
    const missingLinks = await checkSkillLinks([...previous.values()])
    const frontmatterProblems = await checkSkillFrontmatter()
    console.log(`重建 frontmatter：${rewritten.length} 篇`)
    if (staleIndexes.length) console.log(`清理旧索引：${staleIndexes.join(', ')}`)
    if (missingLinks.length) console.log(`SKILL.md 链接失效：\n  ${missingLinks.join('\n  ')}`)
    if (frontmatterProblems.length) console.log(`SKILL.md frontmatter 问题：\n  ${frontmatterProblems.join('\n  ')}`)
    return
  }
  const discovered = await discover()
  const selected = discovered
    .filter(entry => (only ? entry.slug === only : true))
    .slice(0, limit > 0 ? limit : undefined)
  console.log(`发现 ${discovered.length} 篇，本次处理 ${selected.length} 篇`)
  const skipped = []
  const results = await mapPool(selected, async entry => {
    try {
      return await syncArticle(entry, previous.get(entry.slug))
    } catch (error) {
      skipped.push(`${entry.slug}（${error.message}）`)
      return undefined
    }
  })
  const settled = results.filter(Boolean)
  const records = new Map(previous)
  for (const { record } of settled) records.set(record.slug, record)
  const removed = only
    ? []
    : [...previous.values()].filter(record => !discovered.some(entry => entry.slug === record.slug))
  if (!only) for (const record of removed) records.delete(record.slug)
  await prune(removed)
  const counts = settled.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1
    return acc
  }, { added: 0, changed: 0, unchanged: 0 })
  if (!dryRun) {
    await saveManifest(records)
    await writeIndexes([...records.values()])
  }
  const active = new Set([...records.values()].map(record => record.skill))
  const staleIndexes = await pruneIndexes(active)
  const missingLinks = await checkSkillLinks([...records.values()])
  const frontmatterProblems = await checkSkillFrontmatter()
  report({
    counts,
    added: settled.filter(item => item.status === 'added').map(item => item.record.slug),
    changed: settled.filter(item => item.status === 'changed').map(item => item.record.slug),
    removed,
    skipped,
    staleIndexes,
    missingLinks,
    frontmatterProblems,
  })
}

await main()
