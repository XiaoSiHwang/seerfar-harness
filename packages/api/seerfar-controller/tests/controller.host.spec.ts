/** The `seerfar` Remote namespace reports what the gateway resolves and what a quota probe found. */

import { Context } from '@deepseek-ai/cordis'
import { SeerfarError, SeerfarGateway, type SeerfarResult, type SeerfarTarget } from '@deepseek-ai/dsh-seerfar'
import { remoteMethods } from '@deepseek-ai/dsh-typert-protocol'
import { afterEach, describe, expect, it } from 'vitest'
import SeerfarController from '../src/index.ts'

/** What every stub gateway reports as the effective credential reference and endpoint. */
const TARGET: SeerfarTarget = { apiKeyEnv: 'SEERFAR_API_KEY', baseUrl: 'https://seerfar.test' }

/** The credit balance a healthy probe returns. */
const QUOTA = { creditLimit: 1_000, creditUsed: 250, freeCreditLimitMonth: 100, freeCreditUsedMonth: 40 }

/** Contexts a test mounted, disposed after the test. */
const contexts: Context[] = []

afterEach(async () => {
  for (const ctx of contexts.splice(0).reverse()) await ctx.fiber.dispose()
})

/** A gateway whose answers a test scripts. */
class StubGateway extends SeerfarGateway {
  /** How many queries the controller issued. */
  calls = 0

  /** The answer the next query resolves or rejects with. */
  answer: () => Promise<SeerfarResult> = async () => ({ kind: 'quota', quota: QUOTA })

  override describe(): SeerfarTarget {
    return TARGET
  }

  override async call(): Promise<SeerfarResult> {
    this.calls += 1
    return await this.answer()
  }
}

/**
 * Mounts the stub gateway and the Remote owner.
 * @returns the mounted context, the gateway the test scripts, and the controller under test.
 */
async function harness(): Promise<{ ctx: Context; gateway: StubGateway; controller: SeerfarController }> {
  const ctx = new Context()
  contexts.push(ctx)
  await ctx.plugin(StubGateway)
  await ctx.plugin(SeerfarController)
  return { ctx, gateway: ctx.get('seerfar') as StubGateway, controller: ctx.get('seerfarController') as SeerfarController }
}

describe('SeerfarController', () => {
  it('owns the seerfar namespace with describe and probe', async () => {
    const { controller } = await harness()

    expect(controller.typertRemote.serviceKey).toBe('seerfarController')
    expect(controller.typertRemote.namespace).toBe('seerfar')
    expect(remoteMethods(controller)).toEqual([
      { method: 'describe', invocation: { kind: 'direct' } },
      { method: 'probe', invocation: { kind: 'direct' } },
    ])
  })

  it('forwards the credential reference and endpoint the gateway resolves', async () => {
    const { controller } = await harness()

    expect(controller.describe()).toEqual(TARGET)
  })

  it('reports the quota a healthy probe finds, keeping only the credit counts', async () => {
    const { gateway, controller } = await harness()
    gateway.answer = async () => ({ kind: 'quota', quota: { ...QUOTA, bonus: 5 } })

    const result = await controller.probe()

    expect(gateway.calls).toBe(1)
    expect(result).toEqual({ status: 'ok', credits: QUOTA })
  })

  it('reports a missing keyword rather than rejecting when no credential resolves', async () => {
    const { gateway, controller } = await harness()
    gateway.answer = async () => {
      throw new SeerfarError('Seerfar API key is not configured; set SEERFAR_API_KEY.', 'SEERFAR_CREDENTIAL_MISSING')
    }

    expect(await controller.probe()).toEqual({ status: 'missing' })
  })

  it('reports the gateway message when the vendor request fails', async () => {
    const { gateway, controller } = await harness()
    gateway.answer = async () => {
      throw new SeerfarError('Seerfar quota failed with HTTP 401', 'SEERFAR_HTTP_STATUS')
    }

    expect(await controller.probe()).toEqual({ status: 'failed', detail: 'Seerfar quota failed with HTTP 401' })
  })

  it('rejects a quota query answered with another result kind', async () => {
    const { gateway, controller } = await harness()
    gateway.answer = async () => ({ kind: 'category', summary: {} })

    await expect(controller.probe()).rejects.toThrow('seerfar probe: a quota query returned category')
  })

  it('rethrows a failure that is not the gateway contract', async () => {
    const { gateway, controller } = await harness()
    gateway.answer = async () => {
      throw new TypeError('boom')
    }

    await expect(controller.probe()).rejects.toThrow('boom')
  })
})
