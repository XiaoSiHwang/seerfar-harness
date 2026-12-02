/** Exercise the packaged Seerfar catalog and its handoff to the real composer. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from 'playwright'
import { expect, it, onTestFinished } from 'vitest'
import { launchWebScaffold, seedSession, type WebScaffold } from './scaffold.ts'
import { connectFreshWorkspace, expandTurnProcesses, newEnglishPage, revealNavigationDrawer } from './support.ts'

const overlay = fileURLToPath(new URL('../../../packages/bundle/seerfar-app/cordis.patch.yml', import.meta.url))
const replay = fileURLToPath(new URL('../../../snapshots/session/text-turn/session.jsonl', import.meta.url))
const shortlistReplay = fileURLToPath(new URL('../../../snapshots/session/seerfar-product-selection/session.v4.jsonl', import.meta.url))
const pricing = 'Pricing and promotion'
const skillId = 'wb-promotion-and-pricing'
const question = 'What price and discount conditions should I check before signing up for a Wildberries promotion?'
const exampleDraft = `/${skillId} ${question}`

async function openMarket(scaffold: WebScaffold): Promise<Page> {
  onTestFinished(() => scaffold.close())
  const browser = await chromium.launch()
  onTestFinished(() => browser.close())
  const page = await newEnglishPage(browser)
  await page.route('**/*', (route) => {
    return new URL(route.request().url()).origin === new URL(scaffold.authenticatedUrl).origin
      ? route.continue()
      : route.abort()
  })
  await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
  return page
}

it('starts an expert draft without a model turn and restores a saved field in its original conversation', async () => {
  const scaffold = await launchWebScaffold({ extraOverlayPath: overlay })
  const page = await openMarket(scaffold)
  await connectFreshWorkspace(page, scaffold.workspaceCwd)
  const selected = page.locator('[data-row-key^="session:"][aria-selected="true"]')
  const previous = await selected.getAttribute('data-row-key')
  await page.getByRole('button', { name: 'Experts', exact: true }).click()
  await page.getByRole('heading', { name: 'Product listing expert' }).waitFor()
  await page.getByRole('button', { name: 'Start listing task' }).click()
  await page.getByRole('button', { name: 'View draft' }).click()
  const draft = page.getByRole('region', { name: 'Listing draft', exact: true })
  await draft.getByRole('button', { name: 'Add field' }).click()
  await draft.getByRole('textbox', { name: 'Value', exact: true }).fill('Контейнер для хранения')
  await draft.getByRole('button', { name: 'Save', exact: true }).click()
  await draft.getByRole('textbox', { name: 'Value', exact: true }).waitFor({ state: 'hidden' })
  const saved = draft.getByRole('listitem').getByText('Контейнер для хранения', { exact: false })
  await saved.waitFor()
  expect(await page.locator('[data-chat-flow-kind="user"]').count()).toBe(0)

  const current = await selected.getAttribute('data-row-key')
  expect(current).not.toBe(previous)
  await page.reload({ waitUntil: 'load' })
  await page.locator(`[data-row-key="${current}"]`).click()
  if (await draft.isHidden()) await page.getByRole('button', { name: 'View draft' }).click()
  await saved.waitFor()
})

it('opens the selected competitor from a recorded Wildberries shortlist without rerunning selection', async () => {
  const scaffold = await launchWebScaffold({ extraOverlayPath: overlay })
  const source = await seedSession(scaffold, await readFile(shortlistReplay, 'utf8'), 'recorded-shortlist')
  const workspace = await scaffold.ctx.workspaceRegistry.create(scaffold.workspaceCwd, 'Recorded selection')
  await workspace.attachSession(source)
  const page = await openMarket(scaffold)
  await page.locator('[role="treeitem"]').first().click()
  await page.locator(`[data-row-key="session:${source}"]`).click()
  await expandTurnProcesses(page)
  const shortlist = page.getByRole('region', { name: 'Product selection' })
  const item = shortlist.getByRole('listitem').filter({ hasText: '102' })
  await item.getByRole('button', { name: 'Prepare listing' }).click()
  const checklist = page.getByRole('region', { name: 'Product listing expert' })
  await checklist.getByText(/Competitor reference.*102/).waitFor()
  await expect.poll(() => checklist.textContent()).not.toContain('101')
  expect(await page.locator('[data-chat-flow-kind="user"]').count()).toBe(0)
})

it('browses locally and sends the built-in skill from a fresh conversation', async () => {
  const scaffold = await launchWebScaffold({ extraOverlayPath: overlay, replayFixture: replay, compareReplaySession: false })
  const page = await openMarket(scaffold)
  await connectFreshWorkspace(page, scaffold.workspaceCwd)
  const composer = page.locator('[data-composer-input]:visible')
  const selected = page.locator('[data-row-key^="session:"][aria-selected="true"]')
  const oldKey = await selected.getAttribute('data-row-key')
  await composer.fill('Keep this draft')
  await page.locator('input[type="file"]').setInputFiles({
    name: 'market-draft.txt', mimeType: 'text/plain', buffer: Buffer.from('Keep this attachment'),
  })
  await page.getByText('market-draft.txt', { exact: true }).waitFor()

  await page.getByRole('button', { name: 'Skill marketplace', exact: true }).click()
  const market = page.getByRole('region', { name: 'Skill marketplace' })
  const cards = market.getByRole('listitem')
  await expect.poll(() => cards.count()).toBe(9)
  await expect.poll(() => market.evaluate(element => getComputedStyle(element).colorScheme)).not.toBe('dark')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.waitForFunction(() => document.body.hasAttribute('data-ds-dark-theme'))
  await page.setViewportSize({ width: 390, height: 844 })
  await revealNavigationDrawer(page, 'en')
  await page.getByRole('button', { name: 'Skill marketplace', exact: true }).click()
  await expect.poll(() => market.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0)
  await market.getByRole('button', { name: 'Ozon', exact: true }).click()
  await expect.poll(() => cards.count()).toBe(2)
  await market.getByRole('button', { name: 'Wildberries', exact: true }).click()
  await expect.poll(() => cards.count()).toBe(7)
  const search = market.getByRole('searchbox', { name: 'Search skills' })
  await search.fill('Ozon')
  await market.getByText('No matching skills').waitFor()
  await search.fill('promo codes')
  await market.getByRole('button', { name: `View details for ${pricing}` }).click()
  const details = page.getByRole('dialog', { name: pricing })
  await details.getByRole('heading', { name: 'Try it', exact: true }).waitFor()
  const example = details.getByRole('button', { name: question, exact: true })
  await expect.poll(() => example.evaluate((element) => {
    const text = document.createRange()
    text.selectNodeContents(element)
    return text.getClientRects().length
  })).toBeGreaterThan(1)
  await page.setViewportSize({ width: 390, height: 300 })
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect.poll(() => example.evaluate(element => element === document.activeElement)).toBe(true)
  await example.click({ trial: true })
  await page.setViewportSize({ width: 1680, height: 1000 })
  await expect.poll(() => example.evaluate(element => element === document.activeElement)).toBe(true)
  await page.keyboard.press('Enter')

  await expect.poll(() => composer.innerText()).toBe(exampleDraft)
  const userMessages = page.locator('[data-chat-flow-kind="user"]')
  expect(await userMessages.count()).toBe(0)
  await expect.poll(() => composer.evaluate(element => element === document.activeElement)).toBe(true)
  const newKey = await selected.getAttribute('data-row-key')
  expect(newKey).not.toBe(oldKey)
  await page.locator(`[data-row-key="${oldKey}"]`).click()
  await expect.poll(() => composer.innerText()).toBe('Keep this draft')
  await page.getByText('market-draft.txt', { exact: true }).waitFor()
  await page.locator(`[data-row-key="${newKey}"]`).click()
  await expect.poll(() => composer.innerText()).toBe(exampleDraft)

  await composer.press('End')
  await composer.pressSequentially(' Please include a checklist.')
  const editedDraft = `${exampleDraft} Please include a checklist.`
  await expect.poll(() => composer.innerText()).toBe(editedDraft)
  const [id] = await Promise.all([scaffold.whenTurnSettled(), composer.press('Enter')])
  await expect.poll(() => userMessages.first().textContent()).toContain(`${question} Please include a checklist.`)
  const messages = scaffold.ctx.agents.get(id)?.session.snapshotEvents().filter(event => event.type === 'user/message')
  expect(messages?.map(event => event.data.source)).toContainEqual({
    kind: 'skill-invocation', name: skillId, form: 'instructions',
  })
})

it('reports a same-name workspace skill without opening it', async () => {
  const scaffold = await launchWebScaffold({ extraOverlayPath: overlay })
  const directory = join(scaffold.workspaceCwd, 'workspace', '.dsh', 'skills', skillId)
  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, 'SKILL.md'), `---\nname: ${skillId}\ndescription: Local promotion instructions\n---\n\nUse the local promotion checklist.\n`)
  const page = await openMarket(scaffold)
  await connectFreshWorkspace(page, scaffold.workspaceCwd)
  await page.getByRole('button', { name: 'Skill marketplace', exact: true }).click()
  const market = page.getByRole('region', { name: 'Skill marketplace' })
  await market.getByRole('button', { name: `View details for ${pricing}` }).click()
  const details = page.getByRole('dialog', { name: pricing })
  await details.getByRole('button', { name: question, exact: true }).click()
  await expect.poll(() => details.getByRole('alert').innerText()).toContain('A workspace skill uses the same name')
  expect(await details.isVisible()).toBe(true)
})
