/** What the browser half registers, when, which credential it watches, and that it all leaves with the fiber. */

import { Context } from '@deepseek-ai/cordis'
import { describe, expect, it, vi } from 'vitest'
import { resolveSlotLabel } from '@deepseek-ai/dsh-client-ui-slots/client'
import { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import { TestRemote } from '@deepseek-ai/dsh-client-test-runtime'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { apply, inject, NS } from '../src/client/index.ts'
import type { SeerfarSectionInjected } from '../src/client/index.ts'
import { apply as hostApply } from '../src/index.ts'

/** What the host reports as the effective reference and endpoint. */
const TARGET = { apiKeyEnv: 'SEERFAR_API_KEY', baseUrl: 'https://seerfar.test' }

/** The credit balance a healthy probe returns. */
const CREDITS = { creditLimit: 1_000, creditUsed: 250, freeCreditLimitMonth: 100, freeCreditUsedMonth: 40 }

/** One mounted bench: the context, the slot registry, and the host answers the page read. */
async function bench(configured = true) {
  const ctx = new Context()
  await ctx.plugin(SlotRegistry).await()
  const locale = new LocaleRuntime(ctx)
  locale.setLocale('zh')
  ctx.provide('locale', locale)
  const describeCredentials = vi.fn(async () => ({
    ok: true,
    value: { SEERFAR_API_KEY: configured ? { configured: true, source: 'file', masked: 'SEER…1234', writable: true } : { configured: false, writable: true } },
  }))
  const describeSeerfar = vi.fn(async () => ({ ok: true, value: TARGET }))
  const probe = vi.fn(async () => ({ ok: true, value: { status: 'ok', credits: CREDITS } }))
  const remote = new TestRemote(ctx, {
    credentials: { describe: describeCredentials, set: vi.fn() },
    seerfar: { describe: describeSeerfar, probe },
  })
  return { ctx, slots: ctx.get('slots') as SlotRegistry, describeCredentials, describeSeerfar, probe, remote }
}

/** The page face the registration hands the renderer. */
function faceOf(slots: SlotRegistry): SeerfarSectionInjected {
  const entry = slots.entries('settings.section')[0]!
  const resolve = entry.inject as (() => SeerfarSectionInjected) & NonNullable<typeof entry.inject>
  return resolve()
}

/** The settings shell's declaration of the section slot. */
function declareRoot(slots: SlotRegistry): () => void {
  return slots.register({
    name: 'root',
    children: { 'settings.section': { kind: 'list', scope: 'root' } },
  } as never, () => null)
}

describe('ui-settings-seerfar apply', () => {
  it('keeps the host Loader entry inert', () => {
    expect(hostApply).not.toThrow()
  })

  it('declares the services it uses', () => {
    expect(inject).toEqual(['slots', 'locale', 'remote', 'remote.credentials', 'remote.seerfar'])
  })

  it('registers the page in the declared slot, titled in the active locale', async () => {
    const { ctx, slots } = await bench()
    declareRoot(slots)

    await ctx.plugin({ inject: [...inject], apply }).await()

    await vi.waitFor(() => { expect(slots.entries('settings.section')).toHaveLength(1) })
    const entry = slots.entries('settings.section')[0]!
    expect(entry.options).toMatchObject({ id: 'seerfar', order: 30 })
    expect(resolveSlotLabel(entry.options.label)).toBe('Seerfar')
    expect(entry.locale).toBe(NS)
    const face = (entry.inject as () => Pick<SeerfarSectionInjected, 'hooks'>)()
    expect(Object.keys(face.hooks)).toEqual(['snapshot'])
  })

  it('waits for the settings shell to declare the slot', async () => {
    const { ctx, slots } = await bench()

    await ctx.plugin({ inject: [...inject], apply }).await()
    await Promise.resolve()
    expect(slots.entries('settings.section')).toHaveLength(0)

    declareRoot(slots)
    await vi.waitFor(() => { expect(slots.entries('settings.section')).toHaveLength(1) })
  })

  it('re-reads the credential only when the Host reports the reference it shows', async () => {
    const { ctx, slots, describeCredentials, remote } = await bench()
    declareRoot(slots)
    await ctx.plugin({ inject: [...inject], apply }).await()
    await vi.waitFor(() => { expect(slots.entries('settings.section')).toHaveLength(1) })
    await faceOf(slots).reload()
    describeCredentials.mockClear()

    remote.emit('credentials/reference-updated', ['OPENAI_API_KEY'])
    await Promise.resolve()
    expect(describeCredentials).not.toHaveBeenCalled()

    remote.emit('credentials/reference-updated', ['SEERFAR_API_KEY'])
    await vi.waitFor(() => { expect(describeCredentials).toHaveBeenCalledTimes(1) })
  })

  it('re-reads the page after the host connection resets', async () => {
    const { ctx, slots, describeSeerfar } = await bench()
    declareRoot(slots)
    await ctx.plugin({ inject: [...inject], apply }).await()
    await vi.waitFor(() => { expect(slots.entries('settings.section')).toHaveLength(1) })
    await faceOf(slots).reload()
    expect(describeSeerfar).toHaveBeenCalledTimes(1)

    ctx.emit('connection/reset')

    await vi.waitFor(() => { expect(describeSeerfar).toHaveBeenCalledTimes(2) })
  })

  it('does not probe while the page has no key to test', async () => {
    const { ctx, slots, probe } = await bench(false)
    declareRoot(slots)

    await ctx.plugin({ inject: [...inject], apply }).await()
    await vi.waitFor(() => { expect(slots.entries('settings.section')).toHaveLength(1) })
    await faceOf(slots).reload()

    expect(probe).not.toHaveBeenCalled()
  })

  it('leaves the slot when the fiber that applied it is disposed', async () => {
    const { ctx, slots } = await bench()
    declareRoot(slots)
    const fiber = ctx.plugin({ inject: [...inject], apply })
    await fiber.await()
    await vi.waitFor(() => { expect(slots.entries('settings.section')).toHaveLength(1) })

    await fiber.dispose()

    expect(slots.entries('settings.section')).toHaveLength(0)
  })
})
