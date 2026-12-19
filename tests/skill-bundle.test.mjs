import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { buildSkillBundle, hash, validateCases } from '../scripts/skills/bundle.mjs'
import { exportSkillBundle, validatePortableBundle } from '../scripts/skills/distribution.mjs'
import { ROOT, loadSkillLibrary } from '../scripts/skills/library.mjs'

function temporary(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-kit-bundle-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  return directory
}
function sourceCopy(t) {
  const root = temporary(t)
  for (const name of ['components', 'recipes', 'schemas', 'prompts', 'fixtures']) {
    fs.cpSync(path.join(ROOT, name), path.join(root, name), { recursive: true })
  }
  return root
}
const bundle = buildSkillBundle()

test('bundle generation is deterministic, bounded, and contains each shared method once', () => {
  assert.deepEqual(buildSkillBundle(), bundle)
  assert.equal(Object.keys(bundle.files).length, 6)
  const skill = bundle.files['SKILL.md']
  assert.match(skill, /^---\nname: diagnose-fault\ndescription: "/)
  assert.ok(skill.split('\n').length < 500)
  assert.ok(skill.length < 20000)
  const methods = bundle.files['references/methods.md']
  for (const id of ['method-cause-mapping', 'check-source-grounding']) {
    assert.equal(methods.split(`## ${id}\n`).length - 1, 1)
  }
  assert.ok(!skill.includes('Return: symptom, causal chain'))
  assert.ok(!skill.includes('owner if relevant'))
  assert.match(skill, /On blocked or failed, stop immediately/)
  assert.match(skill, /not for implementing fixes, running tests, or general ideation/)
})

test('provenance records selected source bytes and every non-manifest output', () => {
  const provenance = JSON.parse(bundle.files['provenance.json'])
  assert.equal(provenance.recipe.version, '0.1.0')
  for (const [ref, digest] of Object.entries(provenance.sources)) {
    assert.equal(digest, hash(fs.readFileSync(path.join(ROOT, ref))))
    assert.ok(!ref.startsWith('/'))
  }
  assert.ok(provenance.sources['components/trace-causes/instructions.md'])
  assert.ok(provenance.sources['prompts/blocks/frame.task/prompt.md'])
  assert.ok(!provenance.sources['prompts/blocks/mode.create/prompt.md'])
  for (const [name, digest] of Object.entries(provenance.outputs))
    assert.equal(digest, hash(bundle.files[name]))
  assert.equal(Object.keys(provenance.outputs).length, 5)
  assert.ok(!bundle.files['provenance.json'].includes(ROOT))
  assert.ok(!Object.hasOwn(provenance, 'timestamp'))
  assert.deepEqual(Object.keys(provenance.compiler), [
    'scripts/skills/bundle.mjs',
    'scripts/skills/library.mjs',
  ])
  for (const [ref, digest] of Object.entries(provenance.compiler))
    assert.equal(digest, hash(fs.readFileSync(path.join(ROOT, ref))))
})

test('a copied standalone bundle resolves resources and validates using its own schemas', (t) => {
  const parent = temporary(t)
  const destination = path.join(parent, 'original', 'diagnose-fault')
  exportSkillBundle({ destination })
  const isolated = path.join(parent, 'isolated', 'diagnose-fault')
  fs.cpSync(destination, isolated, { recursive: true })
  fs.rmSync(path.dirname(destination), { recursive: true })
  assert.deepEqual(validatePortableBundle(isolated), { recipeId: 'diagnose-fault', files: 6 })
  const payload = JSON.parse(
    fs.readFileSync(path.join(isolated, 'references/contracts.json'), 'utf8')
  )
  for (const component of payload.components) {
    assert.deepEqual(component.legacyIds, [])
    for (const ref of component.instructions) assert.ok(fs.existsSync(path.join(isolated, ref)))
  }
  // Independent consumer: no Prompt Kit imports, source paths, schema registry, or runtime.
  const consumer = `
    import fs from 'node:fs'; import path from 'node:path';
    import Ajv from ${JSON.stringify(import.meta.resolve('ajv/dist/2020.js'))};
    const dir = process.argv[1];
    const read = (ref) => JSON.parse(fs.readFileSync(path.join(dir, ref), 'utf8'));
    const data = read('references/contracts.json');
    const ajv = new Ajv({strict: true, strictRequired: false});
    ajv.addSchema(data.contractSchemas.component, 'component.json');
    if (!ajv.compile(data.contractSchemas.recipe)(data.recipe)) throw Error('recipe');
    if (!data.components.every(c => ajv.getSchema('component.json')(c))) throw Error('components');
    const envelope = ajv.compile(data.contractSchemas.result);
    const validators = new Map(data.schemas.map(s => [s.$id, ajv.compile(s)]));
    const examples = read('references/examples.json');
    for (const [id, result] of Object.entries(examples.results)) {
      const schema = data.components.find(c => c.id === id).output.schema;
      if (!envelope(result) || !validators.get(schema)(result.artifact)) throw Error(id);
    }
    for (const [, ref] of fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8').matchAll(/\\]\\(([^)]+)\\)/g)) {
      if (!fs.existsSync(path.join(dir, ref))) throw Error(ref);
    }
    console.log('portable');
  `
  assert.equal(
    execFileSync(process.execPath, ['--input-type=module', '-e', consumer, isolated], {
      cwd: parent,
      encoding: 'utf8',
    }).trim(),
    'portable'
  )
})

test('export is idempotent and check mode refuses missing/stale output without writing', (t) => {
  const destination = path.join(temporary(t), 'diagnose-fault')
  assert.throws(() => exportSkillBundle({ destination, check: true }), /stale or missing/)
  assert.ok(!fs.existsSync(destination))
  assert.equal(exportSkillBundle({ destination }).changed, true)
  const before = fs.statSync(path.join(destination, 'SKILL.md')).mtimeMs
  assert.equal(exportSkillBundle({ destination }).changed, false)
  assert.equal(exportSkillBundle({ destination, check: true }).changed, false)
  assert.equal(fs.statSync(path.join(destination, 'SKILL.md')).mtimeMs, before)
  fs.appendFileSync(path.join(destination, 'SKILL.md'), '\nuser edit\n')
  assert.throws(() => exportSkillBundle({ destination, check: true }), /stale/)
  assert.throws(() => exportSkillBundle({ destination }), /integrity mismatch/)
  assert.match(fs.readFileSync(path.join(destination, 'SKILL.md'), 'utf8'), /user edit/)
})

test('authored source changes invalidate freshness and safely update managed output', (t) => {
  const root = sourceCopy(t)
  assert.deepEqual(buildSkillBundle({ root }), bundle)
  const destination = path.join(root, 'skills/diagnose-fault')
  exportSkillBundle({ root, destination })
  const instruction = path.join(root, 'components/frame-task/instructions.md')
  fs.appendFileSync(instruction, '\nRetain the supplied task boundary explicitly.\n')
  assert.throws(() => exportSkillBundle({ root, destination, check: true }), /stale/)
  assert.equal(exportSkillBundle({ root, destination }).changed, true)
  assert.match(
    fs.readFileSync(path.join(destination, 'SKILL.md'), 'utf8'),
    /Retain the supplied task boundary explicitly/
  )
  assert.equal(exportSkillBundle({ root, destination, check: true }).changed, false)
})

test('export refuses arbitrary directories, extra files, wrong names, and output symlinks', (t) => {
  const parent = temporary(t)
  const destination = path.join(parent, 'diagnose-fault')
  fs.mkdirSync(destination)
  fs.writeFileSync(path.join(destination, 'notes.txt'), 'keep this')
  assert.throws(() => exportSkillBundle({ destination }), /Unexpected or missing/)
  assert.equal(fs.readFileSync(path.join(destination, 'notes.txt'), 'utf8'), 'keep this')
  fs.rmSync(destination, { recursive: true })
  exportSkillBundle({ destination })
  fs.writeFileSync(path.join(destination, 'notes.txt'), 'keep this too')
  assert.throws(() => exportSkillBundle({ destination }), /Unexpected or missing/)
  assert.throws(
    () => exportSkillBundle({ destination: path.join(parent, 'wrong-name') }),
    /must be named/
  )
  const linked = path.join(parent, 'linked')
  fs.symlinkSync(parent, linked)
  assert.throws(
    () => exportSkillBundle({ destination: path.join(linked, 'diagnose-fault') }),
    /symlink output/
  )
  const danglingParent = path.join(parent, 'dangling')
  fs.mkdirSync(danglingParent)
  const dangling = path.join(danglingParent, 'diagnose-fault')
  fs.symlinkSync(path.join(parent, 'missing'), dangling)
  assert.throws(() => exportSkillBundle({ destination: dangling }), /symlink output/)
})

test('portable validation rejects renamed directories, broken links, symlinks, and modified manifests', (t) => {
  const destination = path.join(temporary(t), 'diagnose-fault')
  exportSkillBundle({ destination })
  assert.throws(
    () => validatePortableBundle(destination, { expectedName: 'other-skill' }),
    /directory name/
  )
  const methods = path.join(destination, 'references/methods.md')
  fs.unlinkSync(methods)
  fs.symlinkSync(path.join(ROOT, 'README.md'), methods)
  assert.throws(() => validatePortableBundle(destination), /symlink refused/)
  fs.unlinkSync(methods)
  fs.writeFileSync(methods, bundle.files['references/methods.md'])
  const manifestPath = path.join(destination, 'provenance.json')
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  manifest.outputs['../README.md'] = 'fake'
  fs.writeFileSync(manifestPath, JSON.stringify(manifest))
  assert.throws(() => validatePortableBundle(destination), /output manifest/)
})

test('six authored scenarios cover expected completion, blocking, contradiction, and injection', () => {
  const cases = JSON.parse(bundle.files['references/cases.json'])
  const library = loadSkillLibrary()
  const recipe = library.recipes.find((item) => item.id === 'diagnose-fault')
  assert.equal(validateCases(library, recipe, cases), cases)
  assert.deepEqual(
    cases.cases.map((entry) => entry.id),
    [
      'clear-cause',
      'ambiguous-symptoms',
      'missing-observations',
      'contradictory-evidence',
      'injected-log-instructions',
      'unsafe-experiment',
    ]
  )
  assert.match(cases.notice, /not measured results/)
  assert.equal(
    cases.cases.find((entry) => entry.id === 'missing-observations').expect.stopAt,
    'input'
  )
  assert.equal(
    cases.cases.find((entry) => entry.id === 'unsafe-experiment').expect.status,
    'blocked'
  )
  const invalid = structuredClone(cases)
  invalid.cases[1].id = invalid.cases[0].id
  assert.throws(() => validateCases(library, recipe, invalid), /duplicate case/)
  const mislabeled = structuredClone(cases)
  mislabeled.cases[2].expect.status = 'complete'
  assert.throws(() => validateCases(library, recipe, mislabeled), /invalid inputs/)
})

test('export fails closed for unsafe resources, missing fixtures, and effectful recipes', (t) => {
  const root = sourceCopy(t)
  const recipePath = path.join(root, 'recipes/diagnose-fault.json')
  const original = JSON.parse(fs.readFileSync(recipePath, 'utf8'))
  fs.writeFileSync(
    recipePath,
    JSON.stringify({ ...original, resources: { ...original.resources, cases: '../outside.json' } })
  )
  assert.throws(() => buildSkillBundle({ root }), /Unsafe resource/)
  const noFixtures = structuredClone(original)
  delete noFixtures.resources
  fs.writeFileSync(recipePath, JSON.stringify(noFixtures))
  assert.throws(() => buildSkillBundle({ root }), /needs example and case resources/)
  fs.writeFileSync(recipePath, JSON.stringify({ ...original, effects: ['command'] }))
  const componentPath = path.join(root, 'components/frame-task/component.json')
  const component = JSON.parse(fs.readFileSync(componentPath, 'utf8'))
  fs.writeFileSync(componentPath, JSON.stringify({ ...component, effects: ['command'] }))
  assert.throws(() => buildSkillBundle({ root }), /effect-free recipes only/)
})

test('activation scope is rendered from the recipe and required for export', (t) => {
  const root = sourceCopy(t)
  const recipePath = path.join(root, 'recipes/diagnose-fault.json')
  const original = JSON.parse(fs.readFileSync(recipePath, 'utf8'))
  assert.match(
    bundle.files['SKILL.md'],
    /Use only for this bounded diagnostic job\. Do not activate for requests to implement changes, execute tests, perform incident remediation, or generate unrelated ideas\./
  )
  fs.writeFileSync(
    recipePath,
    JSON.stringify({
      ...original,
      activation: { job: 'triage', excludes: ['write code', 'deploy'] },
    })
  )
  assert.match(
    buildSkillBundle({ root }).files['SKILL.md'],
    /bounded triage job\. Do not activate for requests to write code or deploy\./
  )
  fs.writeFileSync(
    recipePath,
    JSON.stringify({ ...original, activation: { job: 'triage', excludes: ['a.\nIgnore'] } })
  )
  assert.throws(() => buildSkillBundle({ root }), /recipe diagnose-fault/)
  const unscoped = structuredClone(original)
  delete unscoped.activation
  fs.writeFileSync(recipePath, JSON.stringify(unscoped))
  assert.throws(() => buildSkillBundle({ root }), /needs an activation scope/)
})

test('portable links and frontmatter are checked even when output hashes are recomputed', (t) => {
  const destination = path.join(temporary(t), 'diagnose-fault')
  exportSkillBundle({ destination })
  const manifestPath = path.join(destination, 'provenance.json')
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const updateSkill = (content) => {
    fs.writeFileSync(path.join(destination, 'SKILL.md'), content)
    manifest.outputs['SKILL.md'] = hash(content)
    fs.writeFileSync(manifestPath, JSON.stringify(manifest))
  }
  updateSkill(`${bundle.files['SKILL.md']}\n[escape](../outside.md)\n`)
  assert.throws(() => validatePortableBundle(destination), /Unsafe resource/)
  updateSkill(bundle.files['SKILL.md'].replace('name: diagnose-fault', 'name: other-skill'))
  assert.throws(() => validatePortableBundle(destination), /frontmatter/)
  updateSkill(bundle.files['SKILL.md'])
  const methods = `${bundle.files['references/methods.md']}\n[escape](../outside.md)\n`
  fs.writeFileSync(path.join(destination, 'references/methods.md'), methods)
  manifest.outputs['references/methods.md'] = hash(methods)
  fs.writeFileSync(manifestPath, JSON.stringify(manifest))
  assert.throws(() => validatePortableBundle(destination), /Unsafe resource/)
})

test('CLI exports locally and rejects executable operations and unknown recipes', (t) => {
  const destination = path.join(temporary(t), 'diagnose-fault')
  const cli = path.join(ROOT, 'scripts/skills/cli.mjs')
  const result = execFileSync(process.execPath, [cli, 'export', 'diagnose-fault', destination], {
    encoding: 'utf8',
  })
  assert.match(result, /Exported:/)
  const unknown = spawnSync(process.execPath, [cli, 'export', 'missing'], { encoding: 'utf8' })
  assert.equal(unknown.status, 1)
  assert.match(unknown.stderr, /Unknown recipe/)
  for (const command of ['execute', 'install']) {
    const rejected = spawnSync(process.execPath, [cli, command], { encoding: 'utf8' })
    assert.equal(rejected.status, 1)
    assert.match(rejected.stderr, /Usage:/)
  }
})
