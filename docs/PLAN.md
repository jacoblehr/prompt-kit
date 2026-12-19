# Plan

## Current state

The active catalog contains 52 blocks, 48 stacks, and 10 featured stack recipes. Twelve domain/lens overlays live under `domains/`; they are separate from the generated browser catalog. Blocks live under `prompts/blocks/`, stacks under `stacks/`, and the browser catalog is generated into `site-data.js`.

The quality pipeline is the source of truth for contribution readiness:

- `npm run validate` checks source asset structure and skill contracts.
- `npm run build:check` confirms the browser catalog and portable skill bundle are current without rewriting them.
- `npm run lint` checks JavaScript, including the generators and flat ESLint configuration.
- `npm run format:check` checks Prettier formatting for code, contract JSON, and workflows. Browser scripts stay excluded until their `innerHTML` rendering is audited.
- `npm run typecheck` checks browser JavaScript with TypeScript.
- `npm test` covers catalog contracts, CLI behavior, generators, prompt assembly, deterministic generation, and browser smoke behavior.
- `npm run test:coverage` uses Node's built-in coverage; `npm run test:coverage:skills` enforces minimum line, branch, and function coverage for `scripts/skills/`.
- GitHub Actions runs verification, the skills coverage threshold, and dependency audit on Node 22 and 24.

See [the repository review](./REVIEW.md) for findings and maintenance changes.

## Architecture direction

The current product stays a no-bundler static app. `index.html` loads classic scripts in this order: `site-data.js`, `site.js`, `site-builder.js`, and `site-init.js`.

Catalog rules live in `scripts/catalog/config.mjs`; catalog generation is exposed through `buildCatalog({ root })` in `scripts/catalog/build-catalog.mjs`; shared prompt assembly and analysis live in `scripts/catalog/prompt-utils.mjs`.

`prompts/snippets/` and `prompts/concepts/` remain inactive extension paths.

The evolution is a library of atomic capabilities with explicit artifact contracts, composed into skills and bounded recipes. The contract layer and portable diagnostic export are implemented: three diagnostic capabilities, two atoms, six artifact schemas, one recipe, validation, preliminary inventory, and a self-contained generated skill with provenance. See [SKILL_CONTRACTS.md](./SKILL_CONTRACTS.md) and [SKILL_EXPORT.md](./SKILL_EXPORT.md). No executor or model evaluation is implemented yet. This deliberately extends the manual-only direction in `FOUNDATION.md`; the static app and copyable prompts remain supported.

## Next work

Follow [the composable skills roadmap](./SKILLS_ROADMAP.md):

1. Build an opt-in evaluation harness that records comparable debug-prompt and skill trials without requiring model access for ordinary tests.
2. Run and independently review the six authored behavioral scenarios; their current expectations are not measured results. Agree thresholds and budgets first.
3. Implement bounded result propagation only if needed; current recipes and generated instructions record stop gates but do not enforce them.
4. Add discovery/export UI only after the pilot demonstrates value. Continue per-asset semantic review before promoting other inventory candidates.

Do not bulk-convert every block into a discoverable skill or introduce a general-purpose agent runtime.

## Maintenance rule

Keep content small, composable, validated, and tested. New metadata or packaging must solve a demonstrated contract, reuse, or portability problem; avoid adding a framework before the pilot needs it.
