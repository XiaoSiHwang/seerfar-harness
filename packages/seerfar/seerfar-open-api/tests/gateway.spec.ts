/** The Open API provider maps seam queries onto vendor requests and vendor envelopes back onto results. */
import { Context } from '@deepseek-ai/cordis'
import { createLaunchEnvironmentSnapshot, DSH_LAUNCH_ENVIRONMENT_KEY } from '@deepseek-ai/dsh-launch-environment'
import { SeerfarError, type SeerfarQuery } from '@deepseek-ai/dsh-seerfar'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SeerfarOpenApiGateway from '../src/index.ts'

const KEY = 'test-seerfar-key'
const BASE = 'https://seerfar.test'

/** Every context a test mounted, disposed after the test. */
const contexts: Context[] = []

afterEach(async () => {
  vi.unstubAllGlobals()
  for (const ctx of contexts.splice(0)) await ctx.fiber.dispose()
})

/**
 * Mounts the provider with a key in the launch environment.
 * @param env - launch environment values the provider may read.
 * @returns the mounted context and the gateway it serves.
 */
async function mount(env: Record<string, string> = { SEERFAR_API_KEY: KEY }): Promise<{ ctx: Context; gateway: SeerfarOpenApiGateway }> {
  const ctx = new Context()
  contexts.push(ctx)
  ctx.provide(DSH_LAUNCH_ENVIRONMENT_KEY, createLaunchEnvironmentSnapshot([
    { source: 'process', values: env },
  ]))
  const gateway = new SeerfarOpenApiGateway(ctx, {
    baseUrl: BASE,
    apiKeyEnv: 'SEERFAR_API_KEY',
    timeoutMs: 5_000,
  })
  return { ctx, gateway }
}

/**
 * Builds a vendor envelope the way the Open API wraps every payload.
 * @param data - the payload.
 * @param code - envelope code; `200` is success.
 * @param msg - envelope message.
 * @returns the HTTP response carrying the envelope.
 */
function envelope(data: unknown, code = 200, msg = 'SUCCESS'): Response {
  return new Response(JSON.stringify({ code, msg, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

/**
 * Stubs `fetch` with one canned response and returns the mock.
 * @param response - response every call resolves to.
 * @returns the fetch mock.
 */
function stubFetch(response: Response): ReturnType<typeof vi.fn> {
  // Each call needs an unread body; cloning keeps one canned envelope reusable.
  const mock = vi.fn(async () => response.clone())
  vi.stubGlobal('fetch', mock)
  return mock
}

/**
 * Reads the request a stubbed `fetch` received.
 * @param mock - the fetch mock.
 * @param index - which call to read.
 * @returns the URL and init of that call.
 */
function callOf(mock: ReturnType<typeof vi.fn>, index = 0): { url: string; init: RequestInit } {
  const [url, init] = mock.mock.calls[index] as [string, RequestInit]
  return { url, init }
}

/**
 * Reads the JSON request body a stubbed `fetch` received.
 * @param init - the init of that call.
 * @returns the serialized body.
 */
function bodyOf(init: RequestInit): string {
  if (typeof init.body !== 'string') throw new Error('stubbed fetch received a non-string body')
  return init.body
}

const PAGE = { records: [{ sku: '100', title: 'Tea' }], total: 1, size: 100, current: 1, currentSize: 1, totalPages: 1 }

describe('credential and transport handling', () => {
  it('sends the bearer key and refuses redirects', async () => {
    const fetchMock = stubFetch(envelope({ creditLimit: 500, creditUsed: 12, freeCreditLimitMonth: 100, freeCreditUsedMonth: 0 }))
    const { gateway } = await mount()
    await expect(gateway.call({ operation: 'quota' })).resolves.toEqual({
      kind: 'quota',
      quota: { creditLimit: 500, creditUsed: 12, freeCreditLimitMonth: 100, freeCreditUsedMonth: 0 },
    })
    const { url, init } = callOf(fetchMock)
    expect(url).toBe(`${BASE}/open-api/quota`)
    expect(init.method).toBe('GET')
    expect(init.headers).toEqual({ Authorization: `Bearer ${KEY}` })
    expect(init.redirect).toBe('error')
  })

  it('reports the reference and endpoint the next call resolves', async () => {
    const { gateway } = await mount()
    expect(gateway.describe()).toEqual({ apiKeyEnv: 'SEERFAR_API_KEY', baseUrl: BASE })
  })

  it('reports the launch-environment endpoint when the config leaves it unset', async () => {
    const ctx = new Context()
    contexts.push(ctx)
    ctx.provide(DSH_LAUNCH_ENVIRONMENT_KEY, createLaunchEnvironmentSnapshot([
      { source: 'process', values: { SEERFAR_API_KEY: KEY, SEERFAR_BASE_URL: 'https://seerfar.env' } },
    ]))
    const gateway = new SeerfarOpenApiGateway(ctx, {
      baseUrl: undefined,
      apiKeyEnv: 'SEERFAR_API_KEY',
      timeoutMs: 5_000,
    })
    expect(gateway.describe()).toEqual({ apiKeyEnv: 'SEERFAR_API_KEY', baseUrl: 'https://seerfar.env' })
  })

  it('falls back to the default endpoint when nothing names one', async () => {
    const ctx = new Context()
    contexts.push(ctx)
    ctx.provide(DSH_LAUNCH_ENVIRONMENT_KEY, createLaunchEnvironmentSnapshot([
      { source: 'process', values: { SEERFAR_API_KEY: KEY } },
    ]))
    const gateway = new SeerfarOpenApiGateway(ctx, {
      baseUrl: undefined,
      apiKeyEnv: 'SEERFAR_API_KEY',
      timeoutMs: 5_000,
    })
    expect(gateway.describe()).toEqual({ apiKeyEnv: 'SEERFAR_API_KEY', baseUrl: 'https://api.seerfar.cn' })
  })

  it('fails before the request when no reference is configured', async () => {
    const fetchMock = stubFetch(envelope({}))
    const { gateway } = await mount({})
    await expect(gateway.call({ operation: 'quota' })).rejects.toMatchObject({
      code: 'SEERFAR_CREDENTIAL_MISSING',
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('reports a rejected status with the vendor detail', async () => {
    stubFetch(new Response('invalid key', { status: 401 }))
    const { gateway } = await mount()
    const failure = await gateway.call({ operation: 'quota' }).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(SeerfarError)
    expect(failure).toMatchObject({ code: 'SEERFAR_HTTP_STATUS' })
    expect((failure as SeerfarError).message).toContain('HTTP 401: invalid key')
  })

  it('separates an exhausted credit balance from other vendor failures', async () => {
    stubFetch(envelope(null, 6102, 'Insufficient credits'))
    const { gateway } = await mount()
    await expect(gateway.call({ operation: 'quota' })).rejects.toMatchObject({
      code: 'SEERFAR_INSUFFICIENT_CREDITS',
      message: 'Seerfar quota failed: Insufficient credits (code 6102)',
    })

    stubFetch(envelope(null, 400, 'bad request'))
    await expect(gateway.call({ operation: 'quota' })).rejects.toMatchObject({ code: 'SEERFAR_API_ERROR' })
  })

  it('forwards a live caller signal into the request', async () => {
    stubFetch(envelope({ creditLimit: 1_000, creditUsed: 250, freeCreditLimitMonth: 100, freeCreditUsedMonth: 40 }))
    const { gateway } = await mount()
    const controller = new AbortController()

    await expect(gateway.call({ operation: 'quota' }, controller.signal)).resolves.toMatchObject({ kind: 'quota' })
  })

  it('names a rejected request that is not an Error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw 'offline' }))
    const { gateway } = await mount()
    const failure = await gateway.call({ operation: 'quota' }).catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(SeerfarError)
    expect((failure as SeerfarError).message).toContain('request failed')
  })

  it('names an empty rejection detail without a trailing colon', async () => {
    stubFetch(new Response('', { status: 401 }))
    const { gateway } = await mount()
    const failure = await gateway.call({ operation: 'quota' }).catch((error: unknown) => error)

    expect(failure).toMatchObject({ code: 'SEERFAR_HTTP_STATUS' })
    expect((failure as SeerfarError).message).toBe('Seerfar quota failed with HTTP 401')
  })

  it('reports a request the timeout aborted', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => await new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => { reject(new DOMException('timeout', 'TimeoutError')) })
    })))
    const ctx = new Context()
    contexts.push(ctx)
    ctx.provide(DSH_LAUNCH_ENVIRONMENT_KEY, createLaunchEnvironmentSnapshot([
      { source: 'process', values: { SEERFAR_API_KEY: KEY } },
    ]))
    const gateway = new SeerfarOpenApiGateway(ctx, {
      baseUrl: BASE,
      apiKeyEnv: 'SEERFAR_API_KEY',
      timeoutMs: 5,
    })
    const failure = await gateway.call({ operation: 'quota' }).catch((error: unknown) => error)

    expect(failure).toMatchObject({ code: 'SEERFAR_TRANSPORT' })
    expect((failure as SeerfarError).message).toContain('timed out after 5 ms')
  })

  it('wraps transport failures and keeps the caller cancellation', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('socket closed') }))
    const { gateway } = await mount()
    const failure = await gateway.call({ operation: 'quota' }).catch((error: unknown) => error)
    expect(failure).toMatchObject({ code: 'SEERFAR_TRANSPORT' })
    expect((failure as SeerfarError).message).toContain('socket closed')

    const aborted = new AbortController()
    aborted.abort()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new DOMException('aborted', 'AbortError') }))
    await expect(gateway.call({ operation: 'quota' }, aborted.signal)).rejects.not.toBeInstanceOf(SeerfarError)
  })
})

describe('request mapping', () => {
  it('fills every unset category axis and defaults the page window', async () => {
    const fetchMock = stubFetch(envelope({ rating: 4.5 }))
    const { gateway } = await mount()
    await expect(gateway.call({ operation: 'category', platform: 'wb', categoryId: '123', page: { pageNumber: 1, pageSize: 50 } }))
      .resolves.toEqual({ kind: 'category', summary: { rating: 4.5 } })

    const { url, init } = callOf(fetchMock)
    expect(url).toBe(`${BASE}/open-api/category/detail/search/wb`)
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' })
    const body = JSON.parse(bodyOf(init)) as Record<string, unknown>
    expect(body).toMatchObject({
      categoryId: '123',
      date: null,
      keywords: [],
      fulfillment: null,
      skus: [],
      sellerName: [],
      brand: { type: 0, brandName: [] },
      page: { pageNumber: 1, pageSize: 50 },
    })
    expect(body.reviewCount).toEqual({ min: null, max: null })
    expect(body.creationDate).toBeNull()
  })

  it('sends only the fields each report accepts', async () => {
    const fetchMock = vi.fn(async (url: string) => url.includes('/product/detail/')
      ? envelope({ product: { sku: '42' } })
      : url.includes('/monthlySalesTrend/') ? envelope([{ date: '2026-09', sale: 1, revenue: 2 }]) : envelope(PAGE))
    vi.stubGlobal('fetch', fetchMock)
    const { gateway } = await mount()
    await gateway.call({ operation: 'hot-products', platform: 'ozon', page: { pageNumber: 2, pageSize: 10 } })
    expect(JSON.parse(bodyOf(callOf(fetchMock).init))).toMatchObject({
      fulfillment: [],
      variationsMerge: 0,
      searchDate: '',
      page: { pageNumber: 2, pageSize: 10 },
    })
    expect(JSON.parse(bodyOf(callOf(fetchMock).init))).not.toHaveProperty('includeFbs')

    await gateway.call({ operation: 'product', platform: 'wb', sku: '42' })
    expect(JSON.parse(bodyOf(callOf(fetchMock, 1).init))).toEqual({ sku: '42', dateRange: null, includeFbs: false })

    await gateway.call({ operation: 'sales-trend', platform: 'ozon', sku: 42 })
    expect(callOf(fetchMock, 2).url).toBe(`${BASE}/open-api/product/monthlySalesTrend/ozon`)
    expect(JSON.parse(bodyOf(callOf(fetchMock, 2).init))).toEqual({ sku: 42 })
  })

  it('names the report endpoint per platform and passes filters through', async () => {
    const fetchMock = stubFetch(envelope(PAGE))
    const { gateway } = await mount()
    const query: SeerfarQuery = {
      operation: 'market-keywords',
      platform: 'wb',
      keywords: ['tea'],
      filters: { monthlySales: { min: 100 } },
      page: { pageNumber: 1, pageSize: 100, orders: [{ field: 'monthlySales', direction: 'DESC' }] },
    }
    await expect(gateway.call(query)).resolves.toEqual({
      kind: 'page',
      records: [{ sku: '100', title: 'Tea' }],
      total: 1,
      pageNumber: 1,
      pageSize: 100,
      pageCount: 1,
      returned: 1,
    })
    const { url, init } = callOf(fetchMock)
    expect(url).toBe(`${BASE}/open-api/market/search/wb`)
    expect(JSON.parse(bodyOf(init))).toMatchObject({
      keywords: ['tea'],
      matchType: 0,
      categories: null,
      searchDate: '',
      monthlySales: { min: 100, max: null },
      searchVolume: { min: null, max: null },
    })
  })
})

describe('response mapping', () => {
  it('reads product detail and monthly trend payloads', async () => {
    const fetchMock = stubFetch(envelope({ product: { sku: '7', title: 'Cup' } }))
    const { gateway } = await mount()
    await expect(gateway.call({ operation: 'product', platform: 'ozon', sku: '7' }))
      .resolves.toEqual({ kind: 'product', product: { sku: '7', title: 'Cup' } })

    stubFetch(envelope([{ date: '2026-09', sale: 3, revenue: 12.5 }, { date: '2026-10', sale: null, revenue: null }]))
    await expect(gateway.call({ operation: 'sales-trend', platform: 'ozon', sku: 7 })).resolves.toEqual({
      kind: 'trend',
      points: [{ date: '2026-09', sale: 3, revenue: 12.5 }, { date: '2026-10', sale: null, revenue: null }],
    })
    expect(callOf(fetchMock, 0).url).toBe(`${BASE}/open-api/product/detail/search/ozon`)
  })

  it('keeps ranking and detail dates that the vendor reports', async () => {
    const { gateway } = await mount()
    stubFetch(envelope({ ...PAGE, timeInterval: { min: '2026-05-01', max: '2026-05-31' } }))
    await expect(gateway.call({ operation: 'hot-products', platform: 'wb', page: { pageNumber: 1, pageSize: 10 } }))
      .resolves.toMatchObject({ observationWindow: { start: '2026-05-01', end: '2026-05-31' } })
    stubFetch(envelope({ product: { sku: '7' }, startDate: '20260601', endDate: '20260630' }))
    await expect(gateway.call({ operation: 'product', platform: 'wb', sku: '7' }))
      .resolves.toMatchObject({ observationWindow: { start: '2026-06-01', end: '2026-06-30' } })
  })

  it.each([
    ['a body that is not JSON', new Response('nope', { status: 200 })],
    ['a payload without records', envelope({ total: 1 })],
    ['a record that is not an object', envelope({ ...PAGE, records: [1] })],
    ['a page window that is not numeric', envelope({ ...PAGE, total: '1' })],
  ])('rejects %s', async (_label, response) => {
    stubFetch(response)
    const { gateway } = await mount()
    await expect(gateway.call({ operation: 'hot-products', platform: 'wb', page: { pageNumber: 1, pageSize: 10 } }))
      .rejects.toMatchObject({ code: 'SEERFAR_MALFORMED_RESPONSE' })
  })
})
