/**
 * The Connectors tab lists the official connectors, opens and switches an installed one, and installs a missing one in
 * the page's dialog.
 */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser } from 'playwright'
import { expect, it, onTestFinished } from 'vitest'
import { captureStableAria, compareOrRefreshGolden, launchWebScaffold, webSnapshotMode, type WebScaffold } from './scaffold.ts'
import { connectFreshWorkspaceZh, ZH_BROWSER_LOCALE } from './support.ts'

const BUNDLE = '@deepseek-ai/dsh-client-ui-connectors'
const FEISHU = '@deepseek-ai/dsh-feishu'
const WECOM = '@deepseek-ai/dsh-wecom'
const EXPECTED = fileURLToPath(new URL('./expected/connectors-tab/connectors-tab.expected.md', import.meta.url))

/**
 * A stand-in connector bundle: its patch inserts its own row, an empty plugin. The workspace's connector package of the
 * same name resolves first as the bundle layer and inserts the same row, which imports this entry.
 */
const connectorFiles = (name: string, id: string, version: string) => ({
  'package.json': JSON.stringify({ name, version, type: 'module', main: 'index.js', dsh: { bundle: { patch: './cordis.patch.yml' } } }),
  'cordis.patch.yml': `- insert:\n    - id: ${id}\n      name: '${name}'\n`,
  'index.js': 'export function apply() {}\n',
})

it('lists the official connectors, opens and switches an installed one, and installs a missing one at the running DSH version', async () => {
  const root = await mkdtemp(join(tmpdir(), 'connectors-tab-web-'))
  const owned: { scaffold?: WebScaffold; browser?: Browser } = {}
  onTestFinished(async () => {
    try { await owned.browser?.close() } finally {
      try { await owned.scaffold?.close() } finally { await rm(root, { recursive: true, force: true }) }
    }
  })
  const { version } = JSON.parse(await readFile(new URL('../../../package.json', import.meta.url), 'utf8')) as { version: string }
  const feishuDir = join(root, 'feishu')
  await mkdir(feishuDir)
  for (const [file, text] of Object.entries(connectorFiles(FEISHU, 'feishu', '1.0.0'))) await writeFile(join(feishuDir, file), text)
  const overlay = join(root, 'cordis.patch.yml')
  await writeFile(overlay, `- id: plugin-manager\n  config: ${JSON.stringify({ pnpmCommand: process.execPath })}\n`)
  const scaffold = owned.scaffold = await launchWebScaffold({
    profile: { packages: [{ dir: feishuDir, enabled: true }], bundles: [BUNDLE] }, extraOverlayPath: overlay,
  })
  // Node stands in for pnpm and runs the profile directory's file named after the subcommand: `config` names the
  // registry, `view` answers with the WeCom bundle at the asked version, and `add` records its arguments and installs it.
  const profile = join(scaffold.harnessHome, 'profiles', 'scaffold')
  const wecom = connectorFiles(WECOM, 'wecom', version)
  await writeFile(join(profile, 'config'), 'console.log("https://registry.npmjs.org/")\n')
  await writeFile(join(profile, 'view'), `console.log(${JSON.stringify(wecom['package.json'])})\n`)
  await writeFile(join(profile, 'add'), `
    const fs = require('node:fs')
    fs.writeFileSync('.added', JSON.stringify(process.argv.slice(2)))
    fs.mkdirSync('node_modules/${WECOM}', { recursive: true })
    for (const [file, text] of Object.entries(${JSON.stringify(wecom)})) fs.writeFileSync('node_modules/${WECOM}/' + file, text)
    const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'))
    fs.writeFileSync('package.json', JSON.stringify({ ...manifest, dependencies: { ...manifest.dependencies, '${WECOM}': '${version}' } }))
  `)
  scaffold.ctx.effect(() => scaffold.ctx.connectorAccounts.register({
    key: FEISHU,
    packageName: FEISHU,
    source: {
      snapshot: () => ({ account: 'connected' }),
      observe: () => () => {},
      refresh: () => {},
      start: () => { throw new Error('The fixture has no account operations') },
      cancel: () => Promise.resolve(),
    },
    operations: [],
    copy: { title: '飞书账号', hint: '飞书账号已连接', activation: { title: '连接飞书', body: '连接飞书账号', connect: '连接' } },
    present: () => ({ phase: 'connected', status: '已连接', buttons: [], notes: [] }),
  }), 'connectors-tab: connected Feishu fixture')
  const browser = owned.browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: ZH_BROWSER_LOCALE, reducedMotion: 'reduce' })
  await page.goto(scaffold.authenticatedUrl)
  await connectFreshWorkspaceZh(page, scaffold.workspaceCwd)
  const composer = page.locator('[data-composer-input]:visible')
  const selected = page.locator('[data-row-key^="session:"][aria-selected="true"]')
  const oldKey = await selected.getAttribute('data-row-key')
  expect(oldKey).toBeTruthy()
  await composer.fill('保留这份草稿')
  const plugins = page.getByRole('navigation', { name: '全局面板' }).getByRole('button', { name: '插件', exact: true })
  await plugins.click()
  const panel = page.locator('[data-plugin-panel]')
  const tab = panel.getByRole('tab', { name: '连接器', exact: true })
  await tab.waitFor()
  // An installed connector keeps its card on Installed.
  await panel.locator(`[data-plugin-package="${FEISHU}"]`).waitFor()

  await tab.click()
  const feishu = panel.locator('[data-connector="feishu"]')
  await feishu.getByRole('button', { name: '打开 飞书', exact: true }).waitFor()
  const wecomRow = panel.locator('[data-connector="wecom"]')
  await wecomRow.getByRole('button', { name: '安装 企业微信', exact: true }).waitFor()
  await compareOrRefreshGolden(EXPECTED, await captureStableAria(page, '[data-connectors]', scaffold.workspaceCwd), webSnapshotMode())
  const search = panel.getByRole('searchbox', { name: '搜索连接器' })
  await search.fill('飞书')
  await wecomRow.waitFor({ state: 'detached' })
  await search.clear()
  // The name button covers the card's description and opens the connector details.
  const description = (await feishu.getByText('在对话中使用飞书文档、消息及其他已授权的功能。').boundingBox())!
  const rowBox = (await feishu.boundingBox())!
  const position = { x: description.x - rowBox.x + description.width / 2, y: description.y - rowBox.y + description.height / 2 }
  await feishu.click({ position })
  await page.getByRole('dialog', { name: '飞书', exact: true }).getByRole('button', { name: '插件详情' }).click()
  await panel.locator(`[data-plugin-detail="${FEISHU}"]`).waitFor()
  await panel.getByRole('button', { name: '返回插件', exact: true }).click()
  await feishu.waitFor()

  // Install hands the page's dialog the connector at the running DSH version; the dialog names it by the tab's title.
  await wecomRow.getByRole('button', { name: '安装 企业微信', exact: true }).click()
  const details = page.getByRole('dialog', { name: '企业微信', exact: true })
  await details.getByRole('button', { name: '安装', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const enableNow = dialog.getByRole('button', { name: '立即启用', exact: true })
  await enableNow.waitFor({ timeout: 20_000 })
  await dialog.getByText('企业微信', { exact: true }).waitFor()
  expect(JSON.parse(await readFile(join(profile, '.added'), 'utf8'))).toContain(`${WECOM}@${version}`)
  await enableNow.click()
  await wecomRow.getByRole('button', { name: '打开 企业微信', exact: true }).waitFor()
  await wecomRow.getByRole('button', { name: '打开 企业微信', exact: true }).click()
  await details.getByRole('button', { name: '插件详情' }).waitFor()
  await details.getByRole('button', { name: '关闭', exact: true }).click()

  await feishu.getByRole('button', { name: '打开 飞书', exact: true }).click()
  const feishuDetail = page.getByRole('dialog', { name: '飞书', exact: true })
  await feishuDetail.getByRole('button', { name: '去试试', exact: true }).click()
  await expect.poll(() => composer.innerText()).toBe('帮我在飞书中查找最近一次项目复盘的文档，并总结行动项。')
  await expect.poll(() => composer.evaluate(element => element === document.activeElement)).toBe(true)
  expect(await selected.getAttribute('data-row-key')).not.toBe(oldKey)
  expect(await page.locator('[data-chat-flow-kind="user"]').count()).toBe(0)
  await page.locator(`[data-row-key="${oldKey}"]`).click()
  await expect.poll(() => composer.innerText()).toBe('保留这份草稿')
  await plugins.click()

  // Switching the bundle off removes only the tab: the connectors stay installed and listed.
  await panel.getByRole('tab', { name: '已安装', exact: true }).click()
  await panel.locator(`[data-plugin-package="${BUNDLE}"]`).getByRole('switch').click()
  await tab.waitFor({ state: 'detached' })
  expect(await panel.locator(`[data-plugin-package="${FEISHU}"]`).count()).toBe(1)
  expect(await panel.locator(`[data-plugin-package="${WECOM}"]`).count()).toBe(1)
})
