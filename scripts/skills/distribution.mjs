import fs from 'node:fs'
import path from 'node:path'
import Ajv from 'ajv/dist/2020.js'
import { buildSkillBundle, GENERATOR, hash, validateCases, validateExamples } from './bundle.mjs'
import { ROOT, resourcePath, validateSkillLibrary } from './library.mjs'

const outputNames = [
  'SKILL.md',
  'references/cases.json',
  'references/contracts.json',
  'references/examples.json',
  'references/methods.md',
]

function tree(directory, prefix = '') {
  const stat = fs.lstatSync(directory)
  if (!stat.isDirectory() || stat.isSymbolicLink())
    throw new Error('Bundle directories must not be symlinks or special files')
  return fs
    .readdirSync(directory)
    .sort()
    .flatMap((name) => {
      const file = path.join(directory, name)
      const ref = `${prefix}${name}`
      const info = fs.lstatSync(file)
      if (info.isSymbolicLink()) throw new Error(`Bundle symlink refused: ${ref}`)
      if (info.isDirectory()) return tree(file, `${ref}/`)
      if (!info.isFile()) throw new Error(`Bundle special file refused: ${ref}`)
      return [ref]
    })
    .sort()
}

function readJson(directory, ref) {
  return JSON.parse(fs.readFileSync(resourcePath(directory, ref), 'utf8'))
}

// Requires only bundle resources at call time; hashes are integrity metadata, not signatures.
export function validatePortableBundle(
  directory,
  { expectedName = path.basename(directory) } = {}
) {
  const names = tree(directory)
  if (names.join('\n') !== [...outputNames, 'provenance.json'].sort().join('\n'))
    throw new Error('Unexpected or missing bundle files')
  const provenance = readJson(directory, 'provenance.json')
  if (
    provenance.formatVersion !== 1 ||
    provenance.generator !== GENERATOR ||
    provenance.recipe?.id !== expectedName
  )
    throw new Error('Invalid bundle provenance or directory name')
  if (
    Object.keys(provenance.outputs || {})
      .sort()
      .join('\n') !== outputNames.join('\n')
  )
    throw new Error('Invalid bundle output manifest')
  for (const name of outputNames) {
    if (hash(fs.readFileSync(resourcePath(directory, name))) !== provenance.outputs[name])
      throw new Error(`Bundle integrity mismatch: ${name}`)
  }
  const skill = fs.readFileSync(resourcePath(directory, 'SKILL.md'), 'utf8')
  const frontmatter = skill.match(
    /^---\nname: ([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\ndescription: ("[^\n]*")\n---\n/
  )
  if (!frontmatter || frontmatter[1] !== expectedName || expectedName.length > 64)
    throw new Error('Invalid skill frontmatter or directory name')
  const description = JSON.parse(frontmatter[2])
  if (
    !description.trim() ||
    description.length > 1024 ||
    skill.split('\n').length >= 500 ||
    skill.length > 20000
  )
    throw new Error('Skill metadata/body exceeds limits')
  for (const name of outputNames.filter((ref) => ref.endsWith('.md'))) {
    const markdown = fs.readFileSync(resourcePath(directory, name), 'utf8')
    for (const [, ref] of markdown.matchAll(/\]\(([^)]+)\)/g)) resourcePath(directory, ref)
  }
  const payload = readJson(directory, 'references/contracts.json')
  if (
    payload.formatVersion !== 1 ||
    payload.recipe.id !== expectedName ||
    payload.recipe.description !== description ||
    payload.recipe.version !== provenance.recipe.version
  )
    throw new Error('Bundle contract identity mismatch')
  // Compile the packaged format schemas as well as checking semantic graph invariants.
  const ajv = new Ajv({ strict: true, strictRequired: false })
  ajv.addSchema(payload.contractSchemas.component, 'component.json')
  const checkComponent = ajv.getSchema('component.json')
  const checkRecipe = ajv.compile(payload.contractSchemas.recipe)
  if (
    !checkRecipe(payload.recipe) ||
    !payload.components.every((component) => checkComponent(component))
  )
    throw new Error('Invalid packaged contract definitions')
  const library = {
    components: payload.components,
    recipes: [payload.recipe],
    schemas: payload.schemas,
  }
  validateSkillLibrary(library, { root: directory })
  if (
    payload.recipe.effects.length ||
    payload.components.some((component) => component.legacyIds.length)
  )
    throw new Error('Bundle contains unsupported effects or repository dependencies')
  const examples = readJson(directory, 'references/examples.json')
  validateExamples(library, payload.recipe, payload.components, examples)
  const checkEnvelope = ajv.compile(payload.contractSchemas.result)
  for (const result of Object.values(examples.results)) {
    for (const example of [result, examples.blocked, examples.failed]) {
      if (!checkEnvelope(example)) throw new Error('Invalid packaged result example')
    }
  }
  validateCases(library, payload.recipe, readJson(directory, 'references/cases.json'))
  return { recipeId: expectedName, files: names.length }
}

function sameFiles(directory, files) {
  if (!fs.existsSync(directory)) return false
  const names = tree(directory)
  return (
    names.join('\n') === Object.keys(files).sort().join('\n') &&
    names.every((name) => fs.readFileSync(path.join(directory, name), 'utf8') === files[name])
  )
}

function assertNoSymlinkAncestors(directory) {
  for (let current = directory; ; current = path.dirname(current)) {
    if (fs.lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink())
      throw new Error(`Refusing symlink output path: ${current}`)
    if (path.dirname(current) === current) return
  }
}

export function exportSkillBundle({
  root = ROOT,
  recipeId = 'diagnose-fault',
  destination = path.join(root, 'skills', recipeId),
  check = false,
} = {}) {
  const bundle = buildSkillBundle({ root, recipeId })
  const directory = path.resolve(destination)
  if (path.basename(directory) !== recipeId)
    throw new Error(`Destination directory must be named ${recipeId}`)
  assertNoSymlinkAncestors(directory)
  if (sameFiles(directory, bundle.files)) {
    validatePortableBundle(directory)
    return { directory, changed: false, files: Object.keys(bundle.files).length }
  }
  if (check) throw new Error(`Skill bundle is stale or missing: ${directory}`)
  // Never overwrite arbitrary, modified, or partially generated content.
  if (fs.existsSync(directory)) validatePortableBundle(directory)
  fs.mkdirSync(path.dirname(directory), { recursive: true })
  const staging = fs.mkdtempSync(path.join(path.dirname(directory), `.${recipeId}-`))
  const backup = `${staging}-previous`
  try {
    for (const [name, content] of Object.entries(bundle.files)) {
      const file = path.join(staging, name)
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, content, { flag: 'wx' })
    }
    validatePortableBundle(staging, { expectedName: recipeId })
    if (fs.existsSync(directory)) fs.renameSync(directory, backup)
    try {
      fs.renameSync(staging, directory)
    } catch (error) {
      if (fs.existsSync(backup)) fs.renameSync(backup, directory)
      throw error
    }
    if (fs.existsSync(backup)) fs.rmSync(backup, { recursive: true })
  } finally {
    if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true })
  }
  return { directory, changed: true, files: Object.keys(bundle.files).length }
}
