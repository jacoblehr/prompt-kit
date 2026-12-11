import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  ROOT,
  loadSkillLibrary,
  resourcePath,
  validateArtifact,
  validateInputs,
  validateResult,
  validateSkillLibrary,
} from '../scripts/skills/library.mjs'
import { buildSkillInventory } from '../scripts/skills/inventory.mjs'

const library = loadSkillLibrary()
const fixture = JSON.parse(
  fs.readFileSync(new URL('../fixtures/skills/diagnostic-contracts.json', import.meta.url), 'utf8')
)
const component = (copy, id) => copy.components.find((item) => item.id === id)
const recipe = (copy) => copy.recipes[0]

test('pilot contracts load without modifying the legacy catalog', () => {
  assert.deepEqual(validateSkillLibrary(library), {
    components: 5,
    capabilities: 3,
    recipes: 1,
    schemas: 6,
  })
  const before = JSON.stringify(library)
  validateSkillLibrary(library)
  assert.equal(JSON.stringify(library), before)
  assert.ok(
    library.components
      .filter((item) => item.kind === 'capability')
      .every((item) => item.effects.length === 0)
  )
})

const invalidLibraries = [
  [
    'duplicate component IDs',
    (copy) => copy.components.push(structuredClone(copy.components[0])),
    /Duplicate ID/,
  ],
  [
    'duplicate recipe IDs',
    (copy) => copy.recipes.push(structuredClone(copy.recipes[0])),
    /Duplicate ID/,
  ],
  [
    'component/recipe ID collision',
    (copy) => {
      recipe(copy).id = 'frame-task'
    },
    /Duplicate ID/,
  ],
  [
    'duplicate artifact schemas',
    (copy) => copy.schemas.push(structuredClone(copy.schemas[0])),
    /Duplicate artifact/,
  ],
  [
    'unsupported contract version',
    (copy) => {
      component(copy, 'frame-task').contractVersion = 2
    },
    /contractVersion/,
  ],
  [
    'invalid component version',
    (copy) => {
      component(copy, 'frame-task').version = 'latest'
    },
    /version/,
  ],
  [
    'invalid artifact version',
    (copy) => {
      copy.schemas[0].$id = 'request/v0'
    },
    /Invalid artifact schema ID/,
  ],
  [
    'unknown schema version',
    (copy) => {
      component(copy, 'frame-task').output.schema = 'problem-frame/v2'
    },
    /unknown schema/,
  ],
  [
    'unknown input schema',
    (copy) => {
      component(copy, 'frame-task').inputs.request.schema = 'missing/v1'
    },
    /unknown schema/,
  ],
  [
    'unbounded recursion',
    (copy) => {
      component(copy, 'frame-task').limits.maxPasses = 0
    },
    /maxPasses/,
  ],
  [
    'excessive recursion',
    (copy) => {
      component(copy, 'frame-task').limits.maxPasses = 11
    },
    /maxPasses/,
  ],
  [
    'fractional bounds',
    (copy) => {
      component(copy, 'frame-task').limits.maxPasses = 1.5
    },
    /integer/,
  ],
  [
    'unknown dependency',
    (copy) => {
      component(copy, 'trace-causes').uses = ['missing']
    },
    /known atom/,
  ],
  [
    'hidden capability invocation',
    (copy) => {
      component(copy, 'trace-causes').uses = ['frame-task']
    },
    /known atom/,
  ],
  [
    'atom cycles',
    (copy) => {
      component(copy, 'method-cause-mapping').uses = ['check-source-grounding']
      component(copy, 'check-source-grounding').uses = ['method-cause-mapping']
    },
    /cycle/,
  ],
  [
    'missing instructions',
    (copy) => {
      component(copy, 'frame-task').instructions = []
    },
    /no instruction source/,
  ],
  [
    'path traversal',
    (copy) => {
      component(copy, 'frame-task').instructions = ['../README.md']
    },
    /Unsafe resource/,
  ],
  [
    'absolute paths',
    (copy) => {
      component(copy, 'frame-task').instructions = ['/etc/passwd']
    },
    /Unsafe resource/,
  ],
  [
    'remote instruction URLs',
    (copy) => {
      component(copy, 'frame-task').instructions = ['https://example.com/prompt.md']
    },
    /Unsafe resource/,
  ],
  [
    'missing instruction files',
    (copy) => {
      component(copy, 'frame-task').instructions = ['components/missing.md']
    },
    /ENOENT/,
  ],
  [
    'non-Markdown instruction files',
    (copy) => {
      component(copy, 'frame-task').instructions = ['package.json']
    },
    /Markdown/,
  ],
  [
    'duplicate legacy mapping',
    (copy) => {
      component(copy, 'trace-causes').legacyIds = ['frame.task']
    },
    /Duplicate legacy/,
  ],
  [
    'unknown legacy mapping',
    (copy) => {
      component(copy, 'frame-task').legacyIds = ['frame.missing']
    },
    /invalid legacy source/,
  ],
  [
    'unknown recipe capability',
    (copy) => {
      recipe(copy).steps[0].capability = 'missing'
    },
    /unknown capability/,
  ],
  [
    'atom used as a capability',
    (copy) => {
      recipe(copy).steps[0].capability = 'check-source-grounding'
    },
    /unknown capability/,
  ],
  [
    'missing required binding',
    (copy) => {
      delete recipe(copy).steps[0].bindings.request
    },
    /missing required input/,
  ],
  [
    'unknown input slot',
    (copy) => {
      recipe(copy).steps[0].bindings.extra = { input: 'request' }
    },
    /unknown input slot/,
  ],
  [
    'incompatible handoff',
    (copy) => {
      recipe(copy).steps[1].bindings.problem = { input: 'request' }
    },
    /incompatible handoff/,
  ],
  [
    'missing recipe input',
    (copy) => {
      recipe(copy).steps[0].bindings.request = { input: 'missing' }
    },
    /unknown input/,
  ],
  [
    'optional source for required input',
    (copy) => {
      recipe(copy).inputs.request.required = false
    },
    /optional source/,
  ],
  [
    'forward/cyclic step reference',
    (copy) => {
      recipe(copy).steps[0].bindings.request = { step: 'experiment' }
    },
    /forward\/cyclic/,
  ],
  [
    'self-reference',
    (copy) => {
      recipe(copy).steps[0].bindings.request = { step: 'frame' }
    },
    /forward\/cyclic/,
  ],
  [
    'ambiguous binding',
    (copy) => {
      recipe(copy).steps[0].bindings.request = { input: 'request', step: 'frame' }
    },
    /recipe/,
  ],
  [
    'duplicate steps',
    (copy) => {
      recipe(copy).steps[1].id = 'frame'
    },
    /duplicate step/,
  ],
  [
    'unknown output step',
    (copy) => {
      recipe(copy).output.step = 'missing'
    },
    /unknown output step/,
  ],
  [
    'missing stop gate',
    (copy) => {
      recipe(copy).stopOn = ['failed']
    },
    /stopOn/,
  ],
  [
    'undisclosed effects',
    (copy) => {
      component(copy, 'frame-task').effects = ['command']
    },
    /effects must exactly/,
  ],
  [
    'spurious effect grant',
    (copy) => {
      recipe(copy).effects = ['network']
    },
    /effects must exactly/,
  ],
  [
    'unknown fields',
    (copy) => {
      component(copy, 'frame-task').execute = 'rm -rf /'
    },
    /additional properties/,
  ],
  [
    'remote schema references',
    (copy) => {
      copy.schemas[0].properties.text = { $ref: 'https://example.com/schema' }
    },
    /document-local/,
  ],
  [
    'async schemas',
    (copy) => {
      copy.schemas[0].$async = true
    },
    /Async schemas/,
  ],
]
for (const [label, mutate, expected] of invalidLibraries) {
  test(`contracts reject ${label}`, () => {
    const copy = structuredClone(library)
    mutate(copy)
    assert.throws(() => validateSkillLibrary(copy), expected)
  })
}

test('resource containment rejects symlink escapes', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-kit-paths-'))
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
  const root = path.join(temp, 'root')
  fs.mkdirSync(root)
  fs.writeFileSync(path.join(temp, 'outside.md'), 'not a library instruction')
  fs.symlinkSync(path.join(temp, 'outside.md'), path.join(root, 'escape.md'))
  assert.throws(() => resourcePath(root, 'escape.md'), /escapes root/)
  for (const ref of ['a/../b', './README.md', 'a\\b', 'a//b', 'file:///etc/passwd', 'a\u0000b']) {
    assert.throws(() => resourcePath(root, ref), /Unsafe resource/)
  }
})

test('fixture inputs and all complete/blocked/failed result envelopes validate', () => {
  assert.equal(validateInputs(library, 'diagnose-fault', fixture.inputs), fixture.inputs)
  validateInputs(library, 'frame-task', fixture.inputs)
  // Standalone framing also accepts omission of its optional observations.
  validateInputs(library, 'frame-task', {
    request: fixture.inputs.request,
    constraints: fixture.inputs.constraints,
  })
  for (const [id, result] of Object.entries(fixture.results)) {
    assert.equal(validateResult(library, id, result), result)
    validateResult(library, id, fixture.blocked)
    validateResult(library, id, fixture.failed)
  }
})

test('data validation rejects missing inputs, empty evidence, coercion, and unknown fields', () => {
  assert.throws(() => validateInputs(library, 'diagnose-fault', {}), /Missing required/)
  assert.throws(() => validateInputs(library, 'missing', {}), /Unknown capability/)
  assert.throws(() => validateInputs(library, 'diagnose-fault', []), /object/)
  assert.throws(
    () => validateInputs(library, 'diagnose-fault', { ...fixture.inputs, extra: 1 }),
    /Unknown input/
  )
  assert.throws(
    () => validateInputs(library, 'diagnose-fault', { ...fixture.inputs, observations: [] }),
    /Invalid evidence-set/
  )
  assert.throws(() => validateArtifact(library, 'request/v1', { text: 42 }), /Invalid request/)
  assert.throws(() => validateArtifact(library, 'missing/v1', {}), /Unknown schema/)
  assert.throws(() => validateResult(library, 'missing', fixture.blocked), /Unknown capability/)
  assert.throws(
    () => validateResult(library, 'frame-task', { ...fixture.results['frame-task'], artifact: {} }),
    /Invalid problem-frame/
  )
  assert.throws(
    () => validateResult(library, 'frame-task', { ...fixture.blocked, issues: [] }),
    /Invalid result envelope/
  )
  assert.throws(
    () => validateResult(library, 'frame-task', { ...fixture.blocked, artifact: {} }),
    /Invalid result envelope/
  )
  assert.throws(
    () => validateResult(library, 'frame-task', { ...fixture.blocked, status: 'complete' }),
    /Invalid result envelope/
  )
})

test('inventory classifies all active assets without claiming they are migrated', () => {
  const inventory = buildSkillInventory(library)
  assert.equal(inventory.blocks.length, 52)
  assert.equal(inventory.recipes.length, 48)
  assert.equal(inventory.overlays.length, 12)
  assert.equal(inventory.blocks.filter((block) => block.state === 'pilot-seed').length, 4)
  assert.ok(inventory.blocks.every((block) => Boolean(block.id && block.role)))
  assert.equal(inventory.blocks.find((block) => block.id === 'mode.explore').role, 'modifier')
  assert.equal(
    inventory.blocks.find((block) => block.id === 'schema.execution-brief').role,
    'output-template'
  )
  assert.deepEqual(buildSkillInventory(library), inventory)
})

test('skills CLI validates, inventories, and rejects unknown commands', () => {
  const cli = path.join(ROOT, 'scripts/skills/cli.mjs')
  const run = (args) => execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8' })
  assert.match(run(['validate']), /3 capabilities, 2 atoms, 1 recipe, 6 artifact schemas/)
  assert.equal(JSON.parse(run(['inventory'])).blocks.length, 52)
  const invalid = spawnSync(process.execPath, [cli, 'execute'], { encoding: 'utf8' })
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /Usage:/)
})
