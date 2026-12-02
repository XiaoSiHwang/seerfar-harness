/** Verify that the Seerfar marketplace and the distributed skill instructions agree. */
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { load } from 'js-yaml'
import { EXPERT_SKILL, SKILLS } from '../packages/client/ui-skill-market/src/client/catalog.ts'

const skillIds = [...SKILLS.map(skill => skill.id), EXPERT_SKILL]

/**
 * Check the packaged directories and their user-invocable skill metadata.
 * @param directory - The Seerfar bundle's skills directory.
 * @throws If the catalog and skill directories differ or an instruction file is invalid.
 */
export function verifySeerfarSkills(directory: string): void {
  const expected = [...skillIds].sort()
  const packaged = readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort()
  if (new Set(expected).size !== expected.length || expected.join('/') !== packaged.join('/')) {
    throw new Error(`Seerfar skill directories must match the marketplace and expert entry. Expected ${expected.join(', ')}. Found ${packaged.join(', ')}.`)
  }
  for (const id of expected) {
    const path = join(directory, id, 'SKILL.md')
    const source = readFileSync(path, 'utf8')
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/u.exec(source)
    const metadata = frontmatter?.[1] === undefined ? undefined : load(frontmatter[1])
    if (frontmatter === null || source.slice(frontmatter[0].length).trim() === ''
      || typeof metadata !== 'object' || metadata === null || !('name' in metadata) || metadata.name !== id
      || !('description' in metadata) || typeof metadata.description !== 'string' || metadata.description.trim() === ''
      || ('user-invocable' in metadata && metadata['user-invocable'] !== true)) {
      throw new Error(`${path} must contain instructions and user-invocable metadata for ${id}.`)
    }
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === import.meta.filename) {
  verifySeerfarSkills(resolve(import.meta.dirname, '../packages/bundle/seerfar-app/skills'))
  console.log(`Verified ${skillIds.length} Seerfar skills.`)
}
