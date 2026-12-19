import { loadSkillLibrary, validateSkillLibrary } from './library.mjs'
import { buildSkillInventory } from './inventory.mjs'
import { exportSkillBundle } from './distribution.mjs'

try {
  const [command = 'validate', recipeId, destination, ...extra] = process.argv.slice(2)
  if (
    extra.length ||
    !['validate', 'inventory', 'export', 'check'].includes(command) ||
    (['validate', 'inventory'].includes(command) && recipeId) ||
    (command === 'check' && destination) ||
    (command === 'export' && !recipeId)
  ) {
    throw new Error(
      'Usage: node scripts/skills/cli.mjs validate|inventory|check [recipe]|export <recipe> [destination]'
    )
  }
  if (command === 'export' || command === 'check') {
    const options = { recipeId: recipeId || 'diagnose-fault', check: command === 'check' }
    if (destination) options.destination = destination
    const result = exportSkillBundle(options)
    let label = result.changed ? 'Exported' : 'Unchanged'
    if (command === 'check') label = 'Current'
    console.log(`${label}: ${result.directory} (${result.files} files)`)
  } else {
    const library = loadSkillLibrary()
    if (command === 'inventory') console.log(JSON.stringify(buildSkillInventory(library), null, 2))
    else {
      const counts = validateSkillLibrary(library)
      console.log(
        `Skill contracts valid: ${counts.capabilities} capabilities, ${counts.components - counts.capabilities} atoms, ${counts.recipes} recipe${counts.recipes === 1 ? '' : 's'}, ${counts.schemas} artifact schemas.`
      )
      console.log('Validation only: no agent invocation, tool execution, or skill export.')
    }
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
