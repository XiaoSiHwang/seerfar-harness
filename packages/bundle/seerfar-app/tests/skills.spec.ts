import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Context } from '@deepseek-ai/cordis'
import { SkillRegistry } from '@deepseek-ai/dsh-skill'
import { expect, it, onTestFinished, vi } from 'vitest'
import { apply, inject } from '../src/index.ts'

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>()
  return { ...fs, statSync: vi.fn(fs.statSync) }
})

it('loads a bundled Seerfar skill for a workspace outside the package', async () => {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  await ctx.plugin(SkillRegistry).await()
  const fiber = ctx.plugin({ inject, apply })
  await fiber.await()

  const cwd = fileURLToPath(new URL('../../base/', import.meta.url))
  const catalog = await ctx.skills.list({ cwd })
  expect(catalog).toHaveLength(10)
  expect(catalog).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: 'ozon-local', provider: 'seerfar-built-in' }),
    expect.objectContaining({ name: 'wb-listing-expert', provider: 'seerfar-built-in' }),
  ]))
  await fiber.dispose()
  expect(await ctx.skills.list({ cwd })).toEqual([])
})

it('reports a missing skills directory before registering a provider', async () => {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  await ctx.plugin(SkillRegistry).await()
  vi.mocked(statSync).mockReturnValueOnce(undefined)
  await expect(ctx.plugin({ inject, apply }).await()).rejects.toThrow('Reinstall the Seerfar profile package.')
})
