/** Register the skills shipped in the Seerfar profile package. */
import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import { apply as applyFileSystem } from '@deepseek-ai/dsh-skill-filesystem'

/** The global skill registry owns discovery for every Agent preset. */
export const inject = ['skills']

/**
 * Load the packaged Seerfar instructions independently of the launch directory.
 * @param ctx - Host context with the global skill registry.
 */
export function apply(ctx: Context): void {
  const bundledSkillDir = fileURLToPath(new URL('../skills/', import.meta.url))
  if (!statSync(bundledSkillDir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`Seerfar skill directory is missing: ${bundledSkillDir}. Reinstall the Seerfar profile package.`)
  }
  applyFileSystem(ctx, { providerName: 'seerfar-built-in', includeDefaultRoots: false, bundledSkillDir, watch: false })
}
