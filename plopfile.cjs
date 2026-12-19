const fs = require('node:fs')
const path = require('node:path')

const validName = (value) => /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value) || 'Use kebab-case.'
const required = (value) => Boolean(value && value.trim()) || 'Required.'
// Catalog vocabularies are the single source for stack classification choices.
const catalog = require('./scripts/catalog/config.mjs')
const CATALOG_CONFIG = 'scripts/catalog/config.mjs'
const classification = [
  ['family', 'Stack family:', catalog.STACK_FAMILY_ORDER],
  ['stage', 'Stage:', catalog.STACK_STAGE_ORDER],
  ['outputKind', 'Output kind:', catalog.STACK_OUTPUT_KIND_ORDER],
  ['stakes', 'Stakes:', catalog.STACK_STAKES_ORDER],
]

module.exports = function (plop) {
  plop.setHelper('eq', (left, right) => left === right)
  plop.setGenerator('block', {
    description: 'Create an active block with documentation and copyable instructions',
    prompts: [
      {
        type: 'list',
        name: 'type',
        message: 'Block type:',
        choices: ['frame', 'mode', 'strategy', 'recurse', 'guardrail', 'schema', 'rubric'],
      },
      { type: 'input', name: 'name', message: 'Block name (kebab-case):', validate: validName },
      { type: 'input', name: 'purpose', message: 'Purpose:', validate: required },
      { type: 'input', name: 'useWhen', message: 'Use when:', validate: required },
      { type: 'input', name: 'expects', message: 'Expects:', validate: required },
      { type: 'input', name: 'adds', message: 'Adds:', validate: required },
      { type: 'input', name: 'returns', message: 'Return fields:', validate: required },
      { type: 'input', name: 'instructions', message: 'Instructions:', validate: required },
    ],
    actions: [
      {
        type: 'add',
        path: 'prompts/blocks/{{type}}.{{name}}/README.md',
        templateFile: 'plop-templates/blocks/prompt-block.hbs',
      },
      {
        type: 'add',
        path: 'prompts/blocks/{{type}}.{{name}}/prompt.md',
        templateFile: 'plop-templates/blocks/prompt.hbs',
      },
    ],
  })

  plop.setGenerator('stack', {
    description: 'Create a stack recipe and register it in scripts/catalog/config.mjs',
    prompts: [
      { type: 'input', name: 'name', message: 'Stack name (kebab-case):', validate: validName },
      { type: 'input', name: 'job', message: 'Job description:', validate: required },
      {
        type: 'input',
        name: 'blocks',
        message: 'Block IDs (comma-separated):',
        validate(value) {
          const refs = value.split(',').map((ref) => ref.trim())
          return (
            (refs.length > 0 &&
              refs.every(
                (ref) =>
                  /^[a-z]+\.[a-z0-9-]+$/.test(ref) &&
                  fs.existsSync(path.join(__dirname, 'prompts/blocks', ref, 'prompt.md'))
              )) ||
            'Provide existing block IDs, comma-separated.'
          )
        },
      },
      { type: 'input', name: 'output', message: 'Expected output:', validate: required },
      {
        type: 'input',
        name: 'notes',
        message: 'Composition notes (include any mode handoff):',
        validate: required,
      },
      ...classification.map(([name, message, choices]) => ({
        type: 'list',
        name,
        message,
        choices,
      })),
    ],
    actions(data) {
      const refs = data.blocks.split(',').map((ref) => ref.trim())
      return [
        {
          type: 'add',
          path: 'stacks/{{name}}.md',
          templateFile: 'plop-templates/stack.hbs',
          data: {
            sequence: refs.map((ref, index) => `${index + 1}. \`${ref}\``).join('\n'),
            minimum: refs.map((ref) => `\`${ref}\``).join(' + '),
          },
        },
        // Runs only if the stack file was created, so duplicates never touch the registry.
        {
          type: 'modify',
          path: CATALOG_CONFIG,
          pattern: /(const STACK_META = \{\n)/,
          template:
            "$1  '{{name}}': {\n    family: '{{{family}}}',\n    stage: '{{stage}}',\n    outputKind: '{{outputKind}}',\n    stakes: '{{stakes}}',\n  },\n",
        },
        {
          type: 'modify',
          path: CATALOG_CONFIG,
          pattern: /(const STACK_ORDER = \[[^\]]*?)(\n\])/,
          template: "$1\n  '{{name}}.md',$2",
        },
      ]
    },
  })
}
