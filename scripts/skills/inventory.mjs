import path from 'node:path'
import fs from 'node:fs'
import { buildCatalog } from '../catalog/build-catalog.mjs'
import { ROOT } from './library.mjs'

const roles = {
  frame: 'capability-candidate',
  strategy: 'capability-candidate',
  mode: 'modifier',
  guardrail: 'check',
  schema: 'output-template',
  rubric: 'validator',
  recurse: 'control-policy',
}

// Classification is a review aid, not a migration or replacement guarantee.
export function buildSkillInventory(library, { root = ROOT } = {}) {
  const catalog = buildCatalog({ root })
  const seeds = new Map(
    library.components.flatMap((component) => component.legacyIds.map((id) => [id, component.id]))
  )
  const blocks = catalog.blocks
    .map((block) => {
      const id = path.basename(path.dirname(block.sourcePath))
      return {
        id,
        role: roles[block.blockType],
        source: block.sourcePath,
        pilotComponent: seeds.get(id) || null,
        state: seeds.has(id) ? 'pilot-seed' : 'unmigrated',
      }
    })
    .sort((a, b) => a.id.localeCompare(b.id))
  const recipes = catalog.stacks.map((stack) => ({
    id: stack.job,
    role: 'recipe-candidate',
    source: stack.sourcePath,
    state: 'unmigrated',
  }))
  const overlays = fs
    .readdirSync(path.join(root, 'domains'))
    .sort()
    .filter((name) => name.endsWith('.md') && name !== 'README.md')
    .map((name) => ({
      id: name.slice(0, -3),
      role: 'reference',
      source: `domains/${name}`,
      state: 'unmigrated',
    }))
  return { blocks, recipes, overlays }
}
