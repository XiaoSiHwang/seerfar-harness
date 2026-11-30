/** The Seerfar tools project vendor rows and render the source line the model cites. */
import { Context } from '@deepseek-ai/cordis'
import { SeerfarError, SeerfarGateway, type SeerfarQuery, type SeerfarResult, type SeerfarTarget } from '@deepseek-ai/dsh-seerfar'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import { executeModelToolFixture } from '@deepseek-ai/dsh-tool-testkit'
import * as NativeRoot from '@deepseek-ai/dsh-tool-registry-native'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { afterEach, describe, expect, it } from 'vitest'
import { inject, name, apply } from '../src/index.ts'

/** Cancellation signal every fixture call carries. */
const signal = new AbortController().signal

/** The tool names the suite registers. */
const TOOL_NAMES = [
  'seerfar_category',
  'seerfar_hot_products',
  'seerfar_market_keywords',
  'seerfar_product',
  'seerfar_quota',
  'seerfar_sales_trend',
]

/** Gateway double that records queries and answers with one fixed result. */
class StubGateway extends SeerfarGateway {
  readonly queries: SeerfarQuery[] = []
  /** Answer used by the next call; tests replace it per case. */
  reply: (query: SeerfarQuery) => Promise<SeerfarResult> = async () => {
    throw new Error('stub has no reply')
  }

  /**
   * Records one query and answers it with the current reply.
   * @param query - the query the tool built.
   * @returns the stub's answer.
   */
  call(query: SeerfarQuery): Promise<SeerfarResult> {
    this.queries.push(query)
    return this.reply(query)
  }

  /**
   * Reports the target the tool descriptions never read.
   * @returns a fixed reference and endpoint.
   */
  describe(): SeerfarTarget {
    return { apiKeyEnv: 'SEERFAR_API_KEY', baseUrl: 'https://seerfar.test' }
  }
}

/** Every context a test mounted, disposed after the test. */
const contexts: Context[] = []

afterEach(async () => {
  for (const ctx of contexts.splice(0)) await ctx.fiber.dispose()
})

/**
 * Mounts the tool suite over a stub gateway.
 * @returns the mounted context and the gateway double.
 */
async function mount(): Promise<{ ctx: Context; gateway: StubGateway }> {
  const ctx = new Context()
  contexts.push(ctx)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(NativeRoot)
  const gateway = new StubGateway(ctx)
  await ctx.plugin({ name, inject, apply })
  return { ctx, gateway }
}

/**
 * Runs one model tool call.
 * @param ctx - the mounted context.
 * @param name - tool name.
 * @param args - raw model arguments.
 * @returns the settled result.
 */
function call(ctx: Context, name: string, args: Record<string, unknown>) {
  return executeModelToolFixture(ctx, { callId: 'call-1' as never, name, arguments: args, signal })
}

/**
 * Reads the rendered text of a successful result.
 * @param result - the settled tool result.
 * @returns the concatenated text blocks.
 */
function textOf(result: Awaited<ReturnType<typeof call>>): string {
  if (result.isError) throw new Error(`expected success, got ${result.error.message}`)
  return result.content.flatMap(block => block.type === 'text' ? [block.text] : []).join('\n')
}

const PAGE = {
  kind: 'page' as const,
  records: [{ sku: '100', title: 'Tea|Cup', revenue: 900, sellerName: 'ACME', imageUrl: 'https://img' }],
  total: 40,
  pageNumber: 1,
  pageSize: 20,
  pageCount: 2,
  returned: 1,
}

describe('registration', () => {
  it('registers the six market-radar tools', async () => {
    const { ctx } = await mount()
    expect(ctx.tools.getAll().map(tool => tool.name).sort()).toEqual(TOOL_NAMES)
  })
})

describe('query mapping', () => {
  it('defaults the page window and sort key', async () => {
    const { ctx, gateway } = await mount()
    gateway.reply = async () => PAGE
    await call(ctx, 'seerfar_hot_products', { platform: 'wb' })
    expect(gateway.queries).toEqual([{
      operation: 'hot-products',
      platform: 'wb',
      page: { pageNumber: 1, pageSize: 20, orders: [{ field: 'revenue', direction: 'DESC' }] },
    }])
  })

  it('passes page, limit, and sort through', async () => {
    const { ctx, gateway } = await mount()
    gateway.reply = async () => PAGE
    await call(ctx, 'seerfar_market_keywords', { platform: 'ozon', keywords: ['tea'], page: 3, limit: 50, sortBy: 'searchVolume' })
    expect(gateway.queries[0]).toEqual({
      operation: 'market-keywords',
      platform: 'ozon',
      keywords: ['tea'],
      page: { pageNumber: 3, pageSize: 50, orders: [{ field: 'searchVolume', direction: 'DESC' }] },
    })
  })

  it('keeps optional arguments absent rather than sending defaults', async () => {
    const { ctx, gateway } = await mount()
    gateway.reply = async () => ({ kind: 'product', product: { sku: '7' } })
    await call(ctx, 'seerfar_product', { platform: 'ozon', sku: '7' })
    expect(gateway.queries[0]).toEqual({ operation: 'product', platform: 'ozon', sku: '7' })

    gateway.reply = async () => ({ kind: 'trend', points: [] })
    await call(ctx, 'seerfar_sales_trend', { platform: 'ozon', sku: 7 })
    expect(gateway.queries[1]).toEqual({ operation: 'sales-trend', platform: 'ozon', sku: 7 })
  })

  it('rejects a platform the seam does not serve', async () => {
    const { ctx } = await mount()
    const rejected = await call(ctx, 'seerfar_hot_products', { platform: 'amazon' })
    expect(rejected.isError).toBe(true)
    expect(rejected.isError ? rejected.error.message : '').toContain('"platform" must be one of ["wb","ozon"]')
  })
})

describe('rendering', () => {
  it('projects ranked rows onto decision columns and names the source', async () => {
    const { ctx, gateway } = await mount()
    gateway.reply = async () => PAGE
    const result = await call(ctx, 'seerfar_hot_products', { platform: 'wb', limit: 20 })
    const text = textOf(result)
    expect(text).toContain('seerfar · hot-products · wb')
    expect(text).toContain('Page 1 of 2, 1 of 40 rows.')
    expect(text).toContain('| sku | title | sellerName | revenue |')
    expect(text).toContain('| 100 | Tea\\|Cup | ACME | 900 |')
    expect(text).not.toContain('imageUrl')
    expect(text).toContain('not audited sales facts')
    expect(result.isError ? [] : result.value).toMatchObject({ rows: [{ sku: '100', revenue: 900 }] })
  })

  it('renders the credit balance without a page window', async () => {
    const { ctx, gateway } = await mount()
    gateway.reply = async () => ({
      kind: 'quota',
      quota: { creditLimit: 500, creditUsed: 12, freeCreditLimitMonth: 100, freeCreditUsedMonth: 0 },
    })
    const text = textOf(await call(ctx, 'seerfar_quota', {}))
    expect(text).toContain('seerfar · quota · all')
    expect(text).toContain('Query: current credit balance')
    expect(text).not.toContain('Page 1 of')
    expect(text).toContain('| creditLimit | creditUsed | freeCreditLimitMonth | freeCreditUsedMonth |')
  })

  it('says so when a query matched nothing', async () => {
    const { ctx, gateway } = await mount()
    gateway.reply = async () => ({ ...PAGE, records: [], total: 0, pageCount: 0, returned: 0 })
    const text = textOf(await call(ctx, 'seerfar_hot_products', { platform: 'wb' }))
    expect(text).toContain('No rows matched the query.')
  })

  it('surfaces a gateway failure as a tool failure', async () => {
    const { ctx, gateway } = await mount()
    gateway.reply = async () => { throw new SeerfarError('out of credits', 'SEERFAR_INSUFFICIENT_CREDITS') }
    const result = await call(ctx, 'seerfar_hot_products', { platform: 'wb' })
    expect(result.isError).toBe(true)
    expect(result.isError ? result.error.message : '').toContain('out of credits')
  })
})
