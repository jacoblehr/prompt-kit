import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import nodePlop from 'node-plop'

const root = fileURLToPath(new URL('../', import.meta.url))

test('package exposes the documented CLI executable', async () => {
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.bin['prompt-kit'], 'bin/cli.js')
  const output = execFileSync(process.execPath, [path.join(root, pkg.bin['prompt-kit']), 'stats'], {
    encoding: 'utf8',
  })
  assert.match(output, /Blocks: 52/)
})

test('generators produce active assets without overwriting existing files', async (t) => {
  const dest = await mkdtemp(path.join(tmpdir(), 'prompt-kit-generators-'))
  t.after(() => rm(dest, { recursive: true, force: true }))
  const plop = await nodePlop(path.join(root, 'plopfile.cjs'), { destBasePath: dest })
  const answers = {
    name: 'maintenance-example',
    purpose: 'Check a bounded artifact.',
    useWhen: 'An artifact needs a check.',
    expects: 'An artifact.',
    adds: 'A checked artifact.',
    returns: 'verdict and evidence',
    instructions: 'Check the artifact against the supplied criteria.',
  }

  for (const type of ['frame', 'mode', 'strategy', 'recurse', 'guardrail', 'schema', 'rubric']) {
    const result = await plop.getGenerator('block').runActions({ ...answers, type })
    assert.deepEqual(result.failures, [])
    const dir = path.join(dest, 'prompts/blocks', `${type}.${answers.name}`)
    const readme = await readFile(path.join(dir, 'README.md'), 'utf8')
    assert.match(readme, new RegExp(`type: ${type}`))
    assert.ok(readme.includes('## Expects'))
    if (type === 'rubric') assert.ok(readme.includes('Questions:'))
    const prompt = await readFile(path.join(dir, 'prompt.md'), 'utf8')
    assert.ok(prompt.includes(answers.instructions))
    assert.ok(prompt.includes('Return:\nverdict and evidence'))
    const duplicate = await plop.getGenerator('block').runActions({ ...answers, type })
    assert.ok(duplicate.failures.length > 0)
    assert.equal(await readFile(path.join(dir, 'prompt.md'), 'utf8'), prompt)
  }

  const configPath = path.join(dest, 'scripts/catalog/config.mjs')
  await mkdir(path.dirname(configPath), { recursive: true })
  await copyFile(path.join(root, 'scripts/catalog/config.mjs'), configPath)
  const stackAnswers = {
    name: 'maintenance-example',
    job: 'Check an artifact.',
    blocks: 'frame.task, schema.execution-brief',
    output: 'A checked brief.',
    notes: 'Frame before formatting.',
    family: 'Thinking & Framing',
    stage: 'critique',
    outputKind: 'critique',
    stakes: 'medium',
  }
  const stack = await plop.getGenerator('stack').runActions(stackAnswers)
  assert.deepEqual(stack.failures, [])
  const config = await import(`${pathToFileURL(configPath).href}?registered`)
  assert.deepEqual(config.STACK_META['maintenance-example'], {
    family: 'Thinking & Framing',
    stage: 'critique',
    outputKind: 'critique',
    stakes: 'medium',
  })
  assert.equal(config.STACK_ORDER.at(-1), 'maintenance-example.md')
  const registered = await readFile(configPath, 'utf8')
  const duplicate = await plop.getGenerator('stack').runActions(stackAnswers)
  assert.ok(duplicate.failures.length > 0)
  assert.equal(await readFile(configPath, 'utf8'), registered)
  const recipe = await readFile(path.join(dest, 'stacks/maintenance-example.md'), 'utf8')
  assert.ok(recipe.includes('1. `frame.task`\n2. `schema.execution-brief`'))
  assert.ok(recipe.includes('**Minimum blocks:** `frame.task` + `schema.execution-brief`'))
})
