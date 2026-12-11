import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv from 'ajv/dist/2020.js'

export const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
// Conditional requirements refer to properties declared on the parent schema.
const contracts = new Ajv({ strict: true, strictRequired: false })
contracts.addSchema(
  readJson(new URL('../../schemas/contracts/component.json', import.meta.url)),
  'component.json'
)
const validateComponent = contracts.getSchema('component.json')
const validateRecipe = contracts.compile(
  readJson(new URL('../../schemas/contracts/recipe.json', import.meta.url))
)
const validateEnvelope = contracts.compile(
  readJson(new URL('../../schemas/contracts/result.json', import.meta.url))
)
const schemaIdPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\/v[1-9][0-9]*$/

// Resources are repository-relative data. Resolve symlinks before enforcing containment.
export function resourcePath(root, ref) {
  if (
    typeof ref !== 'string' ||
    !/^[a-zA-Z0-9._/-]+$/.test(ref) ||
    ref.split('/').some((segment) => !segment || segment === '.' || segment === '..')
  ) {
    throw new Error(`Unsafe resource path: ${ref}`)
  }
  const base = fs.realpathSync(root)
  const resolved = fs.realpathSync(path.resolve(base, ref))
  const relative = path.relative(base, resolved)
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error(`Resource escapes root: ${ref}`)
  }
  return resolved
}

function documents(root, dir, nested = false) {
  const names = fs.readdirSync(resourcePath(root, dir)).sort()
  return names
    .filter((name) => nested || name.endsWith('.json'))
    .map((name) => {
      const ref = nested ? `${dir}/${name}/component.json` : `${dir}/${name}`
      const doc = readJson(resourcePath(root, ref))
      if (nested && doc.id !== name) throw new Error(`Component directory/id mismatch: ${ref}`)
      if (!nested && dir === 'recipes' && `${doc.id}.json` !== name)
        throw new Error(`Recipe filename/id mismatch: ${ref}`)
      return doc
    })
}

export function loadSkillLibrary({ root = ROOT } = {}) {
  const library = {
    components: documents(root, 'components', true),
    recipes: documents(root, 'recipes'),
    schemas: documents(root, 'schemas/artifacts'),
  }
  validateSkillLibrary(library, { root })
  return library
}

function assertValid(errors) {
  if (errors.length) throw new Error(`Skill contracts invalid:\n- ${errors.join('\n- ')}`)
}

// No network schema resolution, executable metadata, coercion, defaults, or mutation.
function checkLocalRefs(value) {
  if (!value || typeof value !== 'object') return
  for (const [key, entry] of Object.entries(value)) {
    if (
      ['$ref', '$dynamicRef'].includes(key) &&
      (typeof entry !== 'string' || !entry.startsWith('#'))
    ) {
      throw new Error(`Only document-local schema references are supported: ${entry}`)
    }
    if (key === '$async') throw new Error('Async schemas are not supported')
    checkLocalRefs(entry)
  }
}

function schemaValidators(schemas) {
  const ajv = new Ajv({ strict: true })
  const validators = new Map()
  for (const schema of schemas) {
    if (!schema || !schemaIdPattern.test(schema.$id))
      throw new Error(`Invalid artifact schema ID: ${schema?.$id}`)
    if (validators.has(schema.$id)) throw new Error(`Duplicate artifact schema: ${schema.$id}`)
    if (schema.$schema !== 'https://json-schema.org/draft/2020-12/schema')
      throw new Error(`Unsupported schema dialect: ${schema.$id}`)
    checkLocalRefs(schema)
    validators.set(schema.$id, ajv.compile(schema))
  }
  return validators
}

export function validateSkillLibrary(library, { root = ROOT } = {}) {
  const errors = []
  const { components, recipes, schemas } = library
  for (const [items, validate, label] of [
    [components, validateComponent, 'component'],
    [recipes, validateRecipe, 'recipe'],
  ]) {
    for (const item of items) {
      if (!validate(item))
        errors.push(`${label} ${item.id}: ${contracts.errorsText(validate.errors)}`)
    }
  }
  assertValid(errors)
  const validators = schemaValidators(schemas)
  const byId = new Map()
  const aliases = new Set()
  for (const item of [...components, ...recipes]) {
    if (byId.has(item.id)) errors.push(`Duplicate ID: ${item.id}`)
    byId.set(item.id, item)
  }
  const requireSchema = (id, label) => {
    if (!validators.has(id)) errors.push(`${label}: unknown schema ${id}`)
  }
  for (const component of components) {
    for (const legacyId of component.legacyIds) {
      if (aliases.has(legacyId)) errors.push(`Duplicate legacy ID: ${legacyId}`)
      aliases.add(legacyId)
      try {
        resourcePath(root, `prompts/blocks/${legacyId}/prompt.md`)
      } catch (error) {
        errors.push(`${component.id}: invalid legacy source ${legacyId}: ${error.message}`)
      }
    }
    for (const ref of component.instructions) {
      try {
        const file = resourcePath(root, ref)
        if (
          !file.endsWith('.md') ||
          !fs.statSync(file).isFile() ||
          !fs.readFileSync(file, 'utf8').trim()
        ) {
          errors.push(`${component.id}: instructions must be a nonempty Markdown file: ${ref}`)
        }
      } catch (error) {
        errors.push(`${component.id}: ${error.message}`)
      }
    }
    if (!component.instructions.length && !component.uses.length)
      errors.push(`${component.id}: no instruction source`)
    for (const dependency of component.uses) {
      if (byId.get(dependency)?.kind !== 'atom')
        errors.push(`${component.id}: uses must reference a known atom: ${dependency}`)
    }
    if (component.kind === 'capability') {
      for (const slot of Object.values(component.inputs)) requireSchema(slot.schema, component.id)
      requireSchema(component.output.schema, component.id)
    }
  }
  const visiting = new Set()
  const visited = new Set()
  function visit(id) {
    if (visiting.has(id)) {
      errors.push(`Component cycle at ${id}`)
      return
    }
    if (visited.has(id)) return
    visiting.add(id)
    for (const dependency of byId.get(id)?.uses || []) visit(dependency)
    visiting.delete(id)
    visited.add(id)
  }
  for (const component of components) visit(component.id)

  for (const recipe of recipes) {
    for (const ref of Object.values(recipe.resources || {})) {
      try {
        const file = resourcePath(root, ref)
        if (!file.endsWith('.json') || !fs.statSync(file).isFile())
          throw new Error('Resources must be JSON files')
        readJson(file)
      } catch (error) {
        errors.push(`${recipe.id}: invalid resource ${ref}: ${error.message}`)
      }
    }
    for (const slot of Object.values(recipe.inputs)) requireSchema(slot.schema, recipe.id)
    const previous = new Map()
    const effects = new Set()
    for (const step of recipe.steps) {
      if (previous.has(step.id)) errors.push(`${recipe.id}: duplicate step ${step.id}`)
      const capability = byId.get(step.capability)
      if (capability?.kind !== 'capability') {
        errors.push(`${recipe.id}/${step.id}: unknown capability ${step.capability}`)
        continue
      }
      for (const effect of capability.effects) effects.add(effect)
      for (const [name, slot] of Object.entries(capability.inputs)) {
        if (slot.required && !Object.hasOwn(step.bindings, name))
          errors.push(`${recipe.id}/${step.id}: missing required input ${name}`)
      }
      for (const [name, binding] of Object.entries(step.bindings)) {
        const target = capability.inputs[name]
        if (!target) {
          errors.push(`${recipe.id}/${step.id}: unknown input slot ${name}`)
          continue
        }
        const source = Object.hasOwn(binding, 'input')
          ? recipe.inputs[binding.input]
          : previous.get(binding.step)
        if (!source)
          errors.push(
            `${recipe.id}/${step.id}: unknown input or forward/cyclic step binding ${JSON.stringify(binding)}`
          )
        else {
          if (source.schema !== target.schema)
            errors.push(
              `${recipe.id}/${step.id}: incompatible handoff ${source.schema} -> ${target.schema}`
            )
          if (target.required && source.required === false)
            errors.push(
              `${recipe.id}/${step.id}: optional source cannot satisfy required input ${name}`
            )
        }
      }
      previous.set(step.id, { schema: capability.output.schema, required: true })
    }
    if (!previous.has(recipe.output.step))
      errors.push(`${recipe.id}: unknown output step ${recipe.output.step}`)
    if ([...effects].sort().join(',') !== [...recipe.effects].sort().join(','))
      errors.push(`${recipe.id}: effects must exactly disclose composed capability effects`)
  }
  assertValid(errors)
  return {
    components: components.length,
    capabilities: components.filter((c) => c.kind === 'capability').length,
    recipes: recipes.length,
    schemas: schemas.length,
  }
}

export function validateArtifact(library, schemaId, artifact) {
  const validate = schemaValidators(library.schemas).get(schemaId)
  if (!validate) throw new Error(`Unknown schema: ${schemaId}`)
  if (!validate(artifact))
    throw new Error(`Invalid ${schemaId}: ${contracts.errorsText(validate.errors)}`)
  return artifact
}

// This validates supplied data only; it does not invoke a model or execute a recipe.
export function validateInputs(library, id, inputs) {
  const target = [
    ...library.components.filter((c) => c.kind === 'capability'),
    ...library.recipes,
  ].find((item) => item.id === id)
  if (!target) throw new Error(`Unknown capability or recipe: ${id}`)
  if (!inputs || typeof inputs !== 'object' || Array.isArray(inputs))
    throw new Error('Inputs must be an object')
  for (const name of Object.keys(inputs)) {
    if (!Object.hasOwn(target.inputs, name)) throw new Error(`Unknown input: ${name}`)
  }
  for (const [name, slot] of Object.entries(target.inputs)) {
    if (!Object.hasOwn(inputs, name)) {
      if (slot.required) throw new Error(`Missing required input: ${name}`)
    } else validateArtifact(library, slot.schema, inputs[name])
  }
  return inputs
}

export function validateResult(library, capabilityId, result) {
  const capability = library.components.find(
    (item) => item.id === capabilityId && item.kind === 'capability'
  )
  if (!capability) throw new Error(`Unknown capability: ${capabilityId}`)
  if (!validateEnvelope(result))
    throw new Error(`Invalid result envelope: ${contracts.errorsText(validateEnvelope.errors)}`)
  if (result.status === 'complete')
    validateArtifact(library, capability.output.schema, result.artifact)
  return result
}
