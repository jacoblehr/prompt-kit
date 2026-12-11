import js from '@eslint/js'
import globals from 'globals'

const unusedArgs = {
  args: 'after-used',
  argsIgnorePattern: '^_',
  caughtErrors: 'none',
  ignoreRestSiblings: true,
}
const classicBrowser = {
  languageOptions: {
    sourceType: 'script',
    globals: { ...globals.browser },
  },
  rules: {
    'no-unused-vars': ['error', { ...unusedArgs, vars: 'local' }],
    'no-empty': ['error', { allowEmptyCatch: true }],
  },
}
const readonly = (names) => Object.fromEntries(names.split(' ').map((name) => [name, 'readonly']))

export default [
  { ignores: ['node_modules/**', 'coverage/**', 'test-results/**', 'site-data.js'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: { ecmaVersion: 'latest', globals: globals.node },
    rules: { 'no-unused-vars': ['error', unusedArgs] },
  },
  {
    files: ['site.js', 'site-builder.js', 'site-init.js'],
    ...classicBrowser,
  },
  {
    files: ['site.js'],
    languageOptions: {
      globals: readonly('closeBuilder openBuilder renderBuilder showBuilderToast syncAddButtons'),
    },
  },
  {
    files: ['site-builder.js'],
    languageOptions: {
      globals: {
        ...readonly(
          'applyFilters blocks blockTypeLabel BLOCK_TYPE_RANK builderItemKey BUILDER_SECTION_ORDER builderState defaultBuilderSectionForItem ensureDefaultInstruction escHtml extractPlaceholders fillPromptTemplate filterState getBuilderSection getExistingBuilderItem humanizeBlockTitle isValidBuilderSection matchesFuzzySearch normalizeBuilderInputLabel renderRecentItems resolveRef stacks summarizeBuilderSection'
        ),
        loadedStackKey: 'writable',
      },
    },
  },
  {
    files: ['site-init.js'],
    languageOptions: {
      globals: readonly(
        'applyFilters builderState openBuilder renderBuilder renderCards renderFilterGroups renderRecentItems syncAddButtons updateNavCounts'
      ),
    },
  },
]
