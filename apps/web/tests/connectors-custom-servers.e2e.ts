/** Exercise custom server management with a real MCP endpoint and the Seerfar bundle. */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import yaml from 'js-yaml'
import { chromium, type Browser } from 'playwright'
import { expect, it, onTestFinished } from 'vitest'
import { startHttpMcpFixture, type HttpMcpFixture } from '../../../packages/mcp/mcp-client/tests/http-fixture.ts'
import { launchWebScaffold, type WebScaffold } from './scaffold.ts'
import { connectFreshWorkspaceZh, revealNavigationDrawer, ZH_BROWSER_LOCALE } from './support.ts'

const SEERFAR = '@deepseek-ai/dsh-seerfar-app'
const ROW = 'mcp-server-fixture'

/** A profile patch item that declares or changes a server row. */
interface PatchItem {
  readonly id?: string
  readonly insert?: readonly { readonly id: string }[]
}

it('adds, reconnects, switches, probes, and deletes a remote MCP server from the default Seerfar catalog', async () => {
  const owned: { scaffold?: WebScaffold; browser?: Browser; fixture?: HttpMcpFixture } = {}
  onTestFinished(async () => {
    try { await owned.browser?.close() } finally {
      try { await owned.scaffold?.close() } finally { await owned.fixture?.close() }
    }
  })
  const fixture = owned.fixture = await startHttpMcpFixture()
  const scaffold = owned.scaffold = await launchWebScaffold({ profile: { packages: [], bundles: [SEERFAR] } })
  const home = (...path: string[]): Promise<string> => readFile(join(scaffold.harnessHome, ...path), 'utf8')
  const patched = async (): Promise<unknown[]> => (yaml.load(await home('profiles', 'scaffold', 'cordis.patch.yml')) as PatchItem[])
    .flatMap(item => item.insert?.filter(row => row.id === ROW) ?? (item.id === ROW ? [item] : []))
  const browser = owned.browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: ZH_BROWSER_LOCALE, reducedMotion: 'reduce' })
  await page.goto(scaffold.authenticatedUrl)
  await connectFreshWorkspaceZh(page, scaffold.workspaceCwd)
  await page.getByRole('navigation', { name: '全局面板' }).getByRole('button', { name: '插件', exact: true }).click()
  const panel = page.locator('[data-plugin-panel]')
  await panel.getByRole('tab', { name: '连接器', exact: true }).click()
  await panel.getByRole('button', { name: '自定义连接器', exact: true }).click()
  const section = page.getByRole('dialog', { name: 'MCP 服务管理' })
  await section.getByText('还没有 MCP 服务。').waitFor()
  const add = section.getByRole('button', { name: '添加 MCP 服务器', exact: true })
  const form = section.locator('[data-custom-server-page]')
  const name = form.getByRole('textbox', { name: '名称', exact: true })
  const url = form.getByRole('textbox', { name: 'URL', exact: true })
  const save = form.getByRole('button', { name: '保存', exact: true })
  await add.click()
  await name.fill('started')
  await section.getByRole('button', { name: '返回 MCP 列表' }).click()
  await form.waitFor({ state: 'detached' })
  await section.getByText('还没有 MCP 服务。').waitFor()

  const brokenUrl = 'http://127.0.0.1:0/mcp'
  await add.click()
  await name.fill('fixture')
  await url.fill(brokenUrl)
  await form.getByRole('tab', { name: 'Bearer 令牌', exact: true }).click()
  await form.getByLabel('令牌', { exact: true }).fill('fixture-token')
  await save.click()
  await form.waitFor({ state: 'detached' })
  const row = section.locator('[data-custom-server="fixture"]')
  await row.getByRole('button', { name: '重试', exact: true }).waitFor()
  await row.getByRole('button', { name: '重试', exact: true }).click()
  const settings = row.getByRole('button', { name: 'fixture 的设置', exact: true })
  await expect.poll(() => patched()).toMatchObject([{ id: ROW, config: { url: brokenUrl } }])
  await settings.click()
  expect(await url.inputValue()).toBe(brokenUrl)
  await url.fill(fixture.url)
  await save.click()
  const connected = row.getByText('已连接 · 1 个工具可用', { exact: true })
  await connected.waitFor()
  expect(await section.locator('[data-managed-server="fixture"]').count()).toBe(0)
  const config = { serverName: 'fixture', transport: 'streamable-http', url: fixture.url, headers: { Authorization: 'Bearer ${credential:MCP_FIXTURE_TOKEN}' } }
  const added = { id: ROW, name: '@deepseek-ai/dsh-mcp-manager/server', config: { ...config, url: brokenUrl } }
  // The edit appends an override for the row the insert declared, so the row keeps its plugin name.
  const edited = { id: ROW, name: '@deepseek-ai/dsh-mcp-manager/server', config }
  expect(await patched()).toEqual([added, edited])
  expect(await home('.credentials.yaml')).toContain('MCP_FIXTURE_TOKEN: fixture-token')

  const enabled = (checked: boolean) => row.getByRole('switch', { name: '启用 fixture', exact: true, checked })
  // A switch records the state it sets, so switching back on writes the explicit false.
  await enabled(true).click()
  await enabled(false).waitFor()
  expect(await patched()).toEqual([added, { ...edited, disabled: true }])
  await enabled(false).click()
  await enabled(true).waitFor()
  await connected.waitFor()
  expect(await patched()).toEqual([added, { ...edited, disabled: false }])

  await settings.click()
  await form.getByRole('button', { name: '测试连接', exact: true }).click()
  await form.getByText('连接成功，共 1 个工具').waitFor()
  expect(fixture.authorization).toContain('Bearer fixture-token')
  await form.getByRole('button', { name: '删除', exact: true }).click()
  await page.getByRole('dialog', { name: '删除 fixture？' }).getByRole('button', { name: '删除', exact: true }).click()
  await section.getByText('还没有 MCP 服务。').waitFor()
  expect(await patched()).toEqual([])
  await expect.poll(() => home('.credentials.yaml'), { timeout: 10_000 }).not.toContain('MCP_FIXTURE_TOKEN')

  await section.getByRole('button', { name: '关闭', exact: true }).click()
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 390, height: 740 })
  await revealNavigationDrawer(page, 'zh')
  await page.getByRole('navigation', { name: '全局面板' }).getByRole('button', { name: '插件', exact: true }).click()
  await panel.getByRole('tab', { name: '连接器', exact: true }).click()
  await panel.getByRole('button', { name: '自定义连接器', exact: true }).click()
  await section.waitFor()
  await expect.poll(() => section.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0)
  await add.click()
  await name.fill('local-fixture')
  await form.getByRole('tab', { name: '本地命令', exact: true }).click()
  await form.getByRole('textbox', { name: '启动命令', exact: true }).fill('test-local-command')
  await save.click()
  const confirmation = page.getByRole('dialog', { name: '运行本地命令？' })
  await confirmation.getByText(/在 Harness 主机运行/).waitFor()
  await confirmation.getByRole('button', { name: '取消', exact: true }).click()
  expect(await name.inputValue()).toBe('local-fixture')
  expect(await patched()).toEqual([])
})
