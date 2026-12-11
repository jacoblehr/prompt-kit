const fs = require('node:fs')
const path = require('node:path')

const validName = (value) => /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value) || 'Use kebab-case.'
const required = (value) => Boolean(value && value.trim()) || 'Required.'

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
    description: 'Create a stack recipe (then register it in scripts/catalog/config.mjs)',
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
      ]
    },
  })
}
