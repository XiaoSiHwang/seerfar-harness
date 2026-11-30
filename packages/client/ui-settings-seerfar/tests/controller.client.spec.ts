/** Page state: what a load publishes, what a write reports, and that late host answers are dropped. */

import { Context } from '@deepseek-ai/cordis'
import { RemoteError, TestRemote } from '@deepseek-ai/dsh-client-test-runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SeerfarSectionController } from '../src/client/seerfar-section-controller.ts'

/** What the host reports as the effective reference and endpoint. */
const TARGET = { apiKeyEnv: 'SEERFAR_API_KEY', baseUrl: 'https://seerfar.test' }

/** The credit balance a healthy probe returns. */
const CREDITS = { creditLimit: 1_000, creditUsed: 250, freeCreditLimitMonth: 100, freeCreditUsedMonth: 40 }

/** A stored key as the credentials namespace describes it. */
const STORED_KEY = { configured: true, source: 'file', masked: 'SEER…1234', writable: true }

/** Contexts a test mounted, disposed after the test. */
const contexts: Context[] = []

afterEach(async () => {
  for (const ctx of contexts.splice(0).reverse()) await ctx.fiber.dispose()
})

/** A promise a test settles by hand. */
function deferred<T>(): { promise: Promise<T>; settle: (value: T) => void } {
  let settle!: (value: T) => void
  const promise = new Promise<T>((resolve) => { settle = resolve })
  return { promise, settle }
}

/** One scripted bench: the controller plus the namespace methods it called. */
function bench(overrides: {
  describe?: () => Promise<unknown>
  credentials?: () => Promise<unknown>
  probe?: () => Promise<unknown>
} = {}) {
  const ctx = new Context()
  contexts.push(ctx)
  const describe = vi.fn(overrides.describe ?? (async () => ({ ok: true, value: TARGET })))
  const credential = vi.fn(overrides.credentials ?? (async () => ({
    ok: true,
    value: { SEERFAR_API_KEY: STORED_KEY },
  })))
  const probe = vi.fn(overrides.probe ?? (async () => ({ ok: true, value: { status: 'ok', credits: CREDITS } })))
  const set = vi.fn(async (_ref: string, _value: string): Promise<unknown> => ({ ok: true, value: undefined }))
  const unset = vi.fn(async (_ref: string): Promise<unknown> => ({ ok: true, value: undefined }))
  new TestRemote(ctx, {
    seerfar: { describe, probe },
    credentials: { describe: credential, set, unset },
  })
  return { controller: new SeerfarSectionController(ctx), describe, credential, probe, set, unset }
}

describe('SeerfarSectionController', () => {
  it('loads the resolved target and key, then probes the configured key', async () => {
    const b = bench()

    await b.controller.load()

    expect(b.controller.state.getSnapshot()).toEqual({
      target: TARGET,
      key: { configured: true, source: 'file', masked: 'SEER…1234' },
      connection: { kind: 'quota', credits: CREDITS },
      writing: false,
      failure: undefined,
    })
    expect(b.credential).toHaveBeenCalledWith(['SEERFAR_API_KEY'])
  })

  it('skips the probe while no key resolves', async () => {
    const b = bench({
      credentials: async () => ({ ok: true, value: { SEERFAR_API_KEY: { configured: false, writable: true } } }),
    })

    await b.controller.load()

    expect(b.probe).not.toHaveBeenCalled()
    expect(b.controller.state.getSnapshot().connection).toEqual({ kind: 'idle' })
  })

  it('states a read failure instead of half a page', async () => {
    const b = bench({ describe: async () => ({ ok: false, error: new RemoteError('gateway/internal', 'offline', {}) }) })

    await b.controller.load()

    expect(b.controller.state.getSnapshot().failure).toBe('load')
    expect(b.controller.state.getSnapshot().target).toBeUndefined()
  })

  it('states a credential read failure the same way', async () => {
    const b = bench({ credentials: async () => ({ ok: false, error: new RemoteError('gateway/internal', 'offline', {}) }) })

    await b.controller.load()

    expect(b.controller.state.getSnapshot().failure).toBe('load')
  })

  it('treats a reference the host did not answer as unconfigured', async () => {
    const b = bench({ credentials: async () => ({ ok: true, value: {} }) })

    await b.controller.load()

    expect(b.controller.state.getSnapshot().key).toEqual({ configured: false, source: undefined, masked: undefined })
    expect(b.probe).not.toHaveBeenCalled()
  })

  it('saves the draft under the resolved reference and reloads', async () => {
    const b = bench()
    await b.controller.load()

    await b.controller.save('fresh-key')

    expect(b.set).toHaveBeenCalledWith('SEERFAR_API_KEY', 'fresh-key')
    expect(b.credential).toHaveBeenCalledTimes(2)
    expect(b.controller.state.getSnapshot().writing).toBe(false)
    expect(b.controller.state.getSnapshot().failure).toBeUndefined()
  })

  it('reports a rejected save and keeps the reference', async () => {
    const b = bench()
    await b.controller.load()
    b.set.mockResolvedValueOnce({ ok: false, error: new RemoteError('gateway/internal', 'locked', {}) })

    await b.controller.save('fresh-key')

    expect(b.controller.state.getSnapshot().failure).toBe('write')
    expect(b.controller.state.getSnapshot().target).toEqual(TARGET)
  })

  it('ignores a write before the reference is known', async () => {
    const b = bench()

    await b.controller.save('fresh-key')
    await b.controller.remove()

    expect(b.set).not.toHaveBeenCalled()
    expect(b.unset).not.toHaveBeenCalled()
  })

  it('removes the stored key and reloads', async () => {
    const b = bench()
    await b.controller.load()

    await b.controller.remove()

    expect(b.unset).toHaveBeenCalledWith('SEERFAR_API_KEY')
    expect(b.credential).toHaveBeenCalledTimes(2)
  })

  it('reports a rejected removal', async () => {
    const b = bench()
    await b.controller.load()
    b.unset.mockResolvedValueOnce({ ok: false, error: new RemoteError('gateway/internal', 'locked', {}) })

    await b.controller.remove()

    expect(b.controller.state.getSnapshot().failure).toBe('write')
  })

  it('reports the quota a single probe finds without touching the credentials', async () => {
    const b = bench()
    await b.controller.load()
    b.credential.mockClear()

    await b.controller.probe()

    expect(b.credential).not.toHaveBeenCalled()
    expect(b.controller.state.getSnapshot().connection).toEqual({ kind: 'quota', credits: CREDITS })
  })

  it('shows the running state while the probe is in flight', async () => {
    const answer = deferred<unknown>()
    const b = bench()
    await b.controller.load()
    b.probe.mockReturnValueOnce(answer.promise)

    const probing = b.controller.probe()
    expect(b.controller.state.getSnapshot().connection).toEqual({ kind: 'running' })

    answer.settle({ ok: true, value: { status: 'ok', credits: CREDITS } })
    await probing
  })

  it('maps a missing keyword onto its own outcome', async () => {
    const b = bench({
      probe: async () => ({ ok: true, value: { status: 'missing' } }),
    })

    await b.controller.load()

    expect(b.controller.state.getSnapshot().connection).toEqual({ kind: 'missing' })
  })

  it('maps an answer without credits onto a failure with its detail', async () => {
    const b = bench({
      probe: async () => ({ ok: true, value: { status: 'failed', detail: 'HTTP 401' } }),
    })

    await b.controller.load()

    expect(b.controller.state.getSnapshot().connection).toEqual({ kind: 'failed', detail: 'HTTP 401' })
  })

  it('reports a failure that carries no detail as an empty detail', async () => {
    const b = bench({
      probe: async () => ({ ok: true, value: { status: 'failed' } }),
    })

    await b.controller.load()

    expect(b.controller.state.getSnapshot().connection).toEqual({ kind: 'failed', detail: '' })
  })

  it('exposes the store and actions the section renders from', async () => {
    const b = bench()
    await b.controller.load()
    const face = b.controller.inject()

    expect(Object.keys(face.hooks)).toEqual(['snapshot'])
    await face.save('next-key')
    expect(b.set).toHaveBeenCalledWith('SEERFAR_API_KEY', 'next-key')
    const reads = b.describe.mock.calls.length
    await face.reload()
    expect(b.describe).toHaveBeenCalledTimes(reads + 1)
    const probes = b.probe.mock.calls.length
    await face.probe()
    expect(b.probe).toHaveBeenCalledTimes(probes + 1)
    await face.remove()
    expect(b.unset).toHaveBeenCalledWith('SEERFAR_API_KEY')
  })

  it('reports a probe the host refused', async () => {
    const b = bench({
      probe: async () => ({ ok: false, error: new RemoteError('gateway/internal', 'no host', {}) }),
    })

    await b.controller.load()

    expect(b.controller.state.getSnapshot().connection).toEqual({ kind: 'failed', detail: 'no host' })
  })

  it('drops an old quota response when the key is removed', async () => {
    const answer = deferred<unknown>()
    const b = bench()
    await b.controller.load()
    b.probe.mockReturnValueOnce(answer.promise)
    const probing = b.controller.probe()
    b.credential.mockResolvedValueOnce({ ok: true, value: { SEERFAR_API_KEY: { configured: false } } })
    await b.controller.load()
    answer.settle({ ok: true, value: { status: 'ok', credits: CREDITS } })
    await probing
    expect(b.controller.state.getSnapshot().connection).toEqual({ kind: 'idle' })
  })

  it('drops an answer that arrives after the page is disposed', async () => {
    const answer = deferred<unknown>()
    const b = bench({ describe: () => answer.promise })
    const loading = b.controller.load()

    b.controller.dispose()
    answer.settle({ ok: true, value: TARGET })
    await loading

    expect(b.controller.state.getSnapshot().target).toBeUndefined()
  })

  it('drops a credential answer that arrives after disposal', async () => {
    const answer = deferred<unknown>()
    const b = bench()
    b.credential.mockReturnValueOnce(answer.promise)
    const loading = b.controller.load()
    await vi.waitFor(() => { expect(b.credential).toHaveBeenCalledTimes(1) })

    b.controller.dispose()
    answer.settle({ ok: true, value: { SEERFAR_API_KEY: STORED_KEY } })
    await loading

    expect(b.controller.state.getSnapshot().target).toBeUndefined()
    expect(b.controller.state.getSnapshot().key).toBeUndefined()
  })

  it('drops a probe answer that arrives after disposal', async () => {
    const answer = deferred<unknown>()
    const b = bench()
    await b.controller.load()
    b.probe.mockReturnValueOnce(answer.promise)
    const probing = b.controller.probe()

    b.controller.dispose()
    answer.settle({ ok: true, value: { status: 'ok', credits: CREDITS } })
    await probing

    expect(b.controller.state.getSnapshot().connection).toEqual({ kind: 'running' })
  })

  it('drops a write answer that arrives after disposal without publishing', async () => {
    const b = bench()
    await b.controller.load()
    const pending = deferred<unknown>()
    b.set.mockReturnValueOnce(pending.promise)
    const saving = b.controller.save('fresh-key')
    expect(b.controller.state.getSnapshot().writing).toBe(true)

    b.controller.dispose()
    pending.settle({ ok: true, value: undefined })
    await saving

    expect(b.controller.state.getSnapshot().writing).toBe(true)
  })

  it('watches its own reference and every reference before the first load', async () => {
    const b = bench()

    expect(b.controller.watches('ANY_KEY')).toBe(true)
    await b.controller.load()
    expect(b.controller.watches('SEERFAR_API_KEY')).toBe(true)
    expect(b.controller.watches('OPENAI_API_KEY')).toBe(false)
  })
})
