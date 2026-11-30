#!/usr/bin/env node
/**
 * Ozon 卖家帮助中心 → Markdown 语料同步器（本土 CIS / 跨境 Global 两套严格分开）。
 *
 * 两个站点都是 Vue SPA，正文来自 `document-manager-api` 的 ProseMirror JSON，
 * 因此不走 DOM 抓取，而是复用浏览器的会话直接请求接口：
 *   tree?path=/<section>            → 该分类下的文档树
 *   document/public/by-path?path=…  → 单篇文档正文（contentJson）
 *
 * 站点对机房 IP 与自动化浏览器返回反爬页，所以必须用真实 Chrome profile：
 * 先打开一次站点拿到挑战 cookie，再请求接口。默认读 `seerfar-kb/.browser/ozon-cookie.txt`，
 * 也可用 `--profile=<dir>` 指向浏览器 profile 副本。
 *
 * 用法：
 *   node seerfar-kb/tools/ozon-sync.mjs --store=all
 *   node seerfar-kb/tools/ozon-sync.mjs --store=ozon-crossborder --limit=5 --dry-run
 *   node seerfar-kb/tools/ozon-sync.mjs --store=ozon-local --only=/products/upload
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = dirname(ROOT)

/** 两套卖家体系互不覆盖：站点、接口、目录、manifest、技能全部独立。 */
const STORES = {
  'ozon-local': {
    label: 'Ozon 本土卖家（CIS）',
    site: 'https://cishelp.ozon.com',
    api: 'https://cishelp.ozon.com/document-manager-api/cishelp/api/v3',
    lang: 'ru',
    apiLang: null,
    region: 'ARM',
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
    skill: 'ozon-local',
    articleDir: join(ROOT, 'articles', 'ozon-local'),
    manifest: join(ROOT, 'manifest.ozon-local.jsonl'),
  },
  'ozon-crossborder': {
    label: 'Ozon 跨境卖家（Seller Global）',
    site: 'https://global-help.ozon.com',
    api: 'https://global-help.ozon.com/document-manager-api/global-help/api/v3',
    lang: 'zh',
    apiLang: 'zh',
    region: 'CHN',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    skill: 'ozon-crossborder',
    articleDir: join(ROOT, 'articles', 'ozon-crossborder'),
    manifest: join(ROOT, 'manifest.ozon-crossborder.jsonl'),
  },
}

/** 数值会变、按月改的文档：引用时必须带官方更新日期。 */
const VOLATILE_HINTS = [
  'tarif', 'komiss', 'shtraf', 'usloviy', 'schet', 'vyplat', 'logistik',
  'komissii', 'stoimost', 'ceny', 'skidk', 'akci',
  '佣金', '费率', '罚款', '结算', '价格', '促销', '折扣',
]

const MAX_DEPTH = 4
const options = parseArgs(process.argv.slice(2))

function usage() {
  console.log(`Ozon 帮助中心同步器

  --store=<id>      ${Object.keys(STORES).join(' | ')} | all（默认 all）
  --limit=<n>       每套最多写入 n 篇
  --only=<path>     只同步指定文档路径（如 /products/upload）
  --dry-run         只解析并打印，不落盘
  --profile=<dir>   浏览器 profile 副本（默认 seerfar-kb/.browser/<store>）
  --cookie=<path>   Cookie 头文件（默认 seerfar-kb/.browser/ozon-cookie.txt 或 $OZON_COOKIE）
  --timeout=<ms>    单页等待上限（默认 90000）
`)
}

function parseArgs(argv) {
  const parsed = { store: 'all', limit: Number.POSITIVE_INFINITY, dryRun: false, timeout: 90000 }
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') {
      usage()
      process.exit(0)
    } else if (arg === '--dry-run') parsed.dryRun = true
    else if (arg.startsWith('--store=')) parsed.store = arg.slice(8)
    else if (arg.startsWith('--limit=')) parsed.limit = Number(arg.slice(8))
    else if (arg.startsWith('--only=')) parsed.only = arg.slice(7)
    else if (arg.startsWith('--profile=')) parsed.profile = expandHome(arg.slice(10))
    else if (arg.startsWith('--cookie=')) parsed.cookie = expandHome(arg.slice(9))
    else if (arg.startsWith('--timeout=')) parsed.timeout = Number(arg.slice(10))
    else throw new Error(`未知参数：${arg}（--help 查看用法）`)
  }
  return parsed
}

function expandHome(value) {
  return value.startsWith('~/') ? join(process.env.HOME ?? '.', value.slice(2)) : value
}

function selectedStores() {
  if (options.store === 'all') return Object.keys(STORES)
  if (!STORES[options.store]) throw new Error(`未知 store：${options.store}（可选 ${Object.keys(STORES).join(', ')}）`)
  return [options.store]
}

function loadPlaywright() {
  const resolve = createRequire(join(REPO, 'apps/web/package.json'))
  try {
    return resolve('playwright')
  } catch (error) {
    throw new Error(`需要 Playwright：仓库里只有 apps/web 装了它（${error.message}）`)
  }
}

/** 打开一次站点让反爬挑战自行通过，之后复用同一会话请求接口。 */
async function openSession(store) {
  const { chromium } = loadPlaywright()
  const spec = STORES[store]
  const profile = options.profile ?? join(ROOT, '.browser', store)
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chrome',
    headless: false,
    locale: spec.locale,
    timezoneId: spec.timezoneId,
    viewport: { width: 1280, height: 860 },
  })
  await applyCookies(context)
  const page = context.pages()[0] ?? (await context.newPage())
  const seed = spec.lang === 'zh' ? `${spec.site}/zh/?region=${spec.region}` : `${spec.site}/?region=${spec.region}`
  const response = await page.goto(seed, { waitUntil: 'commit', timeout: options.timeout })
  await page.waitForFunction(() => (document.body?.innerText.length ?? 0) > 400, null, { timeout: options.timeout }).catch(() => {})
  const blocked = await page.evaluate(() => document.title === 'Antibot Challenge Page' || (document.body?.innerText ?? '').includes('Инцидент:'))
  if (blocked || response?.status() === 403) {
    throw new Error(`${spec.label}：反爬未通过（${response?.status()}）。请确认 --profile 指向已登录的真实 Chrome profile，或换一个出口网络`)
  }
  return { context, request: context.request }
}

async function applyCookies(context) {
  const header = await readCookieHeader()
  if (!header) return
  const cookies = header
    .replace(/^Cookie:\s*/i, '')
    .split(';')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const separator = pair.indexOf('=')
      return { name: pair.slice(0, separator).trim(), value: pair.slice(separator + 1).trim() }
    })
    .filter((cookie) => cookie.name && cookie.value)
    .map((cookie) => ({ ...cookie, domain: '.ozon.com', path: '/', secure: true }))
  if (cookies.length > 0) await context.addCookies(cookies)
}

async function readCookieHeader() {
  const source = options.cookie
  if (!source) {
    try {
      return (await readFile(join(ROOT, '.browser', 'ozon-cookie.txt'), 'utf8')).trim()
    } catch (error) {
      if (error.code === 'ENOENT') return process.env.OZON_COOKIE ?? ''
      throw error
    }
  }
  try {
    return (await readFile(source, 'utf8')).trim()
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return source
  }
}

/** 单篇请求失败只跳过该路径：全量抓取几万次请求里必有偶发超时与风控抖动。 */
async function apiDocument(request, store, path) {
  const spec = STORES[store]
  const query = new URLSearchParams({ path, childDocsRegion: spec.region })
  // CIS 站点拒绝显式的 lang=ru（400），只有跨境站需要 lang=zh。
  if (spec.apiLang) query.set('lang', spec.apiLang)
  const url = `${spec.api}/document/public/by-path?${query}`
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await request.get(url)
      if (!response.ok()) {
        console.warn(`  跳过 ${path}：HTTP ${response.status()}`)
        return null
      }
      return (await response.json()).document ?? null
    } catch (error) {
      if (attempt === 3) {
        console.warn(`  跳过 ${path}：${String(error.message).split('\n')[0]}`)
        return null
      }
      await new Promise((done) => setTimeout(done, 500 * attempt))
    }
  }
  return null
}

async function apiTree(request, store, path) {
  const spec = STORES[store]
  // 参数名包含点号，URLSearchParams 会把它们编码成下划线，因此手工拼接。
  const query = `path=${encodeURIComponent(path)}&filter.documentType=TREE_DOCUMENTS_UNSPECIFIED&filter.region=${spec.region}&language=${spec.lang}`
  const response = await request.get(`${spec.api}/tree?${query}`)
  if (!response.ok()) throw new Error(`${path}：HTTP ${response.status()}`)
  const payload = await response.json()
  return payload.tree ?? []
}

async function rootSections(request, store) {
  const sections = await apiTree(request, store, '/')
  return sections.filter((section) => section.url && section.hasChildren).map((section) => section.url)
}

/** 递归遍历：有子文档的是分类，没有子文档且有正文的是文章。 */
async function walk(request, store, path, depth, visit) {
  const document = await apiDocument(request, store, path)
  if (!document) {
    console.warn(`  跳过 ${path}：接口无 document`)
    return
  }
  const children = (document.child ?? []).map((child) => `/${child.parentPaths ?? child.path}`)
  if (children.length === 0) {
    await visit(document, path)
    return
  }
  if (depth >= MAX_DEPTH) return
  for (const child of children) {
    try {
      await walk(request, store, child, depth + 1, visit)
    } catch (error) {
      console.warn(`  跳过 ${child}：${String(error.message).split('\n')[0]}`)
    }
  }
}

/** 分类页只有占位空段落，据此区分「有正文」与「只是目录」。 */
function hasBody(json) {
  const doc = parseContentJson(json)
  return (doc.content ?? []).some((node) => textOf(node).trim().length > 0 || node.type !== 'paragraph')
}

function parseContentJson(json) {
  if (!json) return {}
  try {
    return JSON.parse(json)
  } catch {
    return {}
  }
}

/** ProseMirror 文档 → Markdown。只处理帮助文档实际出现的节点类型。 */
function renderContent(json, title) {
  const doc = parseContentJson(json)
  const blocks = (doc.content ?? []).map((node) => renderNode(node, 0)).map((block) => block.trim()).filter(Boolean)
  const body = blocks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim()
  return title ? `## ${title}\n\n${body}` : body
}

function renderNode(node, depth) {
  const type = node.type
  if (type === 'heading') return `${'#'.repeat((node.attrs?.level ?? 2) + 1)} ${inline(node)}`
  if (type === 'paragraph') return inline(node)
  if (type === 'bulletList' || type === 'orderedList') return renderList(node)
  if (type === 'blockquote') return quote((node.content ?? []).map((child) => renderNode(child, depth)).join('\n\n').trim())
  if (type === 'codeBlock') return fence(textOf(node))
  if (type === 'horizontalRule') return '---'
  if (type === 'table') return renderTable(node)
  if (type === 'image') return image(node)
  return inline(node)
}

function renderList(node) {
  const ordered = node.type === 'orderedList'
  return (node.content ?? [])
    .map((item, index) => {
      const text = (item.content ?? []).map((child) => renderNode(child, 0)).join(' ').trim()
      return `${ordered ? `${index + 1}.` : '-'} ${text.replace(/\n+/g, ' ')}`
    })
    .join('\n')
}

function renderTable(node) {
  const rows = (node.content ?? []).map((row) =>
    (row.content ?? []).map((cell) => inline(cell).replace(/\n+/g, ' ').trim()),
  )
  if (rows.length === 0) return ''
  const width = Math.max(...rows.map((row) => row.length))
  const pad = (row) => Array.from({ length: width }, (_, index) => row[index] ?? '')
  return [pad(rows[0]), pad(rows[0]).map(() => '---'), ...rows.slice(1).map(pad)]
    .map((row) => `| ${row.join(' | ')} |`)
    .join('\n')
}

function image(node) {
  const { src = '', alt = '' } = node.attrs ?? {}
  return src ? `![${alt}](${src})` : ''
}

function quote(text) {
  return text
    .split('\n')
    .map((line) => (line ? `> ${line}` : '>'))
    .join('\n')
}

function fence(code) {
  return `\`\`\`\n${code.replace(/```/g, '`` ').trim()}\n\`\`\``
}

function inline(node) {
  return (node.content ?? []).map(renderInlineNode).join('').trim()
}

function renderInlineNode(node) {
  if (node.type === 'hardBreak') return '\n'
  if (node.type === 'text') return applyMarks(node.text ?? '', node.marks ?? [])
  if (node.type === 'image') return image(node)
  if (node.type === 'paragraph' || node.type === 'heading') return inline(node)
  return inline(node)
}

function applyMarks(text, marks) {
  return marks.reduce((value, mark) => {
    if (mark.type === 'bold' || mark.type === 'strong') return `**${value}**`
    if (mark.type === 'italic' || mark.type === 'em') return `*${value}*`
    if (mark.type === 'code') return `\`${value}\``
    if (mark.type === 'link' && mark.attrs?.href) return `[${value}](${mark.attrs.href})`
    return value
  }, text)
}

function textOf(node) {
  if (node.type === 'text') return node.text ?? ''
  return (node.content ?? []).map(textOf).join('')
}

function isVolatile(path) {
  const lower = path.toLowerCase()
  return VOLATILE_HINTS.some((hint) => lower.includes(hint))
}

function buildRecord(store, path, document) {
  const spec = STORES[store]
  const title = (document.title ?? '').trim()
  const body = normalizeBody(renderContent(document.contentJson, title))
  const segments = path.split('/').filter(Boolean)
  const section = segments[0] ?? 'general'
  const slug = segments[segments.length - 1]
  // 保留完整路径层级：同分区里 `moderation/intro` 与 `merging-products/intro` 这类重名 slug 不能压平。
  const filePath = join(STORES[store].articleDir, ...segments.slice(0, -1), `${slug}.md`)
  return {
    record: {
      title,
      description: (document.description ?? '').trim(),
      store,
      skill: spec.skill,
      lang: spec.lang,
      section,
      official_updated_at: document.updated ?? null,
      fetched_at: new Date().toISOString(),
      volatile: isVolatile(path),
      content_hash: createHash('sha256').update(body).digest('hex').slice(0, 16),
      bytes: Buffer.byteLength(body),
      path: relative(REPO, filePath),
      slug,
      url: `${spec.site}${spec.lang === 'zh' ? '/zh' : ''}${path}`,
      source_path: path,
    },
    body,
  }
}

/**
 * 统一正文空白：官方 ProseMirror 里大量行尾空格与连排空行会触发仓库的 `git diff --check`，
 * 这里一次性规范化，保证生成的 Markdown 能通过预提交钩子。
 *
 * @param {string} markdown 渲染出的正文
 * @returns {string} 去行尾空白、合并空行、以单个换行结尾的正文
 */
function normalizeBody(markdown) {
  const lines = markdown.split('\n').map((line) => line.replace(/[ \t]+$/, ''))
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`
}

function composeDocument(record, body) {
  const header = [
    '---',
    `title: ${JSON.stringify(record.title)}`,
    `store: ${record.store}`,
    `lang: ${record.lang}`,
    `source_url: ${record.url}`,
    `section: ${record.section}`,
    `official_updated_at: ${record.official_updated_at ?? 'null'}`,
    `fetched_at: ${record.fetched_at}`,
    `volatile: ${record.volatile}`,
    `content_hash: ${record.content_hash}`,
    '---',
    '',
  ].join('\n')
  return `${header}${body}`
}

async function saveManifest(store, records) {
  if (options.dryRun) return
  const lines = [...records.values()]
    .sort((a, b) => a.source_path.localeCompare(b.source_path))
    .map((record) => JSON.stringify(record))
  await writeFile(STORES[store].manifest, `${lines.join('\n')}\n`)
}

async function loadManifest(store) {
  try {
    const text = await readFile(STORES[store].manifest, 'utf8')
    return new Map(
      text
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line))
        .map((record) => [record.source_path, record]),
    )
  } catch (error) {
    if (error.code === 'ENOENT') return new Map()
    throw error
  }
}

async function persist(store, { record, body }, records) {
  const previous = records.get(record.source_path)
  const changed = previous?.content_hash !== record.content_hash
  if (!options.dryRun) {
    const target = join(REPO, record.path)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, composeDocument(record, body))
  }
  records.set(record.source_path, record)
  const state = previous ? (changed ? '更新' : '未变') : '新增'
  console.log(`  [${state}] ${record.source_path} · ${record.bytes}B${options.dryRun ? '（dry-run 未落盘）' : ''}`)
}

async function writeIndex(store, records) {
  const spec = STORES[store]
  const bySection = new Map()
  for (const record of records.values()) {
    if (!bySection.has(record.section)) bySection.set(record.section, [])
    bySection.get(record.section).push(record)
  }
  const blocks = []
  for (const [section, items] of [...bySection.entries()].sort()) {
    const rows = items
      .sort((a, b) => a.source_path.localeCompare(b.source_path))
      .map((record) => {
        const update = record.official_updated_at?.slice(0, 10) ?? '未标注'
        const mark = record.volatile ? ' ⚠️' : ''
        return `| [${record.title}](${record.path}) | ${record.description || '—'} | ${update}${mark} |`
      })
    blocks.push(['### ' + section, '', '| 标题 | 说明 | 官方更新 |', '| --- | --- | --- |', ...rows, ''].join('\n'))
  }
  const document = [
    `# ${spec.label}文档索引`,
    '',
    `来源：${spec.site}　共 ${records.size} 篇。⚠️ 表示费率、佣金、罚则等数值会随平台调整，引用时必须带「官方更新日期」。`,
    '',
    ...blocks,
  ].join('\n')
  await mkdir(join(ROOT, 'skills', spec.skill), { recursive: true })
  await writeFile(join(ROOT, 'skills', spec.skill, 'INDEX.md'), document)
}

async function syncStore(store) {
  const spec = STORES[store]
  const { context, request } = await openSession(store)
  try {
    const records = await loadManifest(store)
    const targets = options.only ? [options.only] : await rootSections(request, store)
    let written = 0
    for (const target of targets) {
      await walk(request, store, target, 1, async (document, path) => {
        if (written >= options.limit) return
        if (!hasBody(document.contentJson)) return
        await persist(store, buildRecord(store, path, document), records)
        written += 1
        // 长任务中途崩掉也要保住已抓到的记录。
        if (written % 20 === 0) await saveManifest(store, records)
      })
      await saveManifest(store, records)
    }
    if (!options.dryRun) {
      await saveManifest(store, records)
      await writeIndex(store, records)
    }
    console.log(`${spec.label}：本次写入 ${written} 篇，manifest 共 ${records.size} 篇`)
  } finally {
    await context.close()
  }
}

async function main() {
  for (const store of selectedStores()) await syncStore(store)
}

await main()
