# Repository review

Maintenance-review snapshot. Follow-up: the structural contract foundation is now implemented and covered by the test suite; see [SKILL_CONTRACTS.md](./SKILL_CONTRACTS.md). The legacy catalog remains textual; a pilot `diagnose-fault` bundle export exists (see [SKILL_EXPORT.md](./SKILL_EXPORT.md)), but behavioral evaluation is still pending. The findings and maintenance-stage counts below preserve the original review baseline.

## Scope and baseline

Reviewed the active catalog, catalog compiler, browser wiring, CLI, generators, package/dependency configuration, tests, and architectural documentation. This is a source/tooling review, not an empirical evaluation of every prompt or a visual browser audit.

Baseline: 52 blocks, 48 stacks, 10 featured recipes, 12 domain/lens overlays, and 43 passing tests. The repository already has useful primitives: concise blocks, optional add-ons, deterministic generation, explicit mode handoff guidance, and a no-build browser experience. Preserve these strengths.

## Findings and disposition

| Priority | Finding                                                                                                                                                                                                | Action                                                                                                                                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High     | Dependency audit reported 16 advisories, including 2 critical and 4 high, in the development toolchain.                                                                                                | Updated dependencies and lockfile. Replaced `c8` with Node coverage rather than retain its vulnerable transitive dependency chain. Audit reports zero advisories after maintenance; this is a point-in-time result.                                     |
| High     | `plopfile.cjs` used unsupported `prompting`/`writing` hooks instead of generator `prompts`/`actions`, referenced missing templates, called `fs.ensureDirSync` on native `fs`, and omitted `prompt.md`. | Rebuilt active block/stack generators using supported APIs. Correct type-prefixed paths, valid templates, copyable instructions, and duplicate protection now have integration tests. Removed inactive snippet generation from the generator interface. |
| Medium   | README promised `npx prompt-kit`, but `package.json` had no `bin`; publication was not established.                                                                                                    | Added executable mapping and documented checkout-local commands plus optional `npm link`. Package publication remains a separate decision.                                                                                                              |
| Medium   | Declared Node >=18 conflicted with Commander >=20 even before updates.                                                                                                                                 | Aligned Node support with updated dependencies: 22.22.2+ on 22.x, 24.15+ on 24.x, or 26+. Browser-only use still needs no Node.                                                                                                                         |
| Medium   | Local verification existed, but no CI workflow enforced it.                                                                                                                                            | Added Node 22/24 CI for verification, coverage execution, and moderate-or-higher advisory rejection. Hosted execution remains to be observed.                                                                                                           |
| Medium   | ESLint 8 was obsolete; `.cjs` generator files were excluded by the old command.                                                                                                                        | Migrated to ESLint 10 flat configuration, including `.cjs`. Updated incremental browser namespace typing for TypeScript 7.                                                                                                                              |
| Low      | `docs/PLAN.md` reported 50 rather than 52 blocks and omitted overlays and the new direction.                                                                                                           | Updated current-state documentation and linked the skills roadmap.                                                                                                                                                                                      |

## Architectural gaps still open

### 1. Composition is textual, not contractual

`context:` and `artifact:` are useful conventions, but current contracts are prose. `makeCompositionProfile` derives phase hints from block IDs; it does not verify typed artifact handoffs. A stack's displayed order is not proof that its outputs satisfy the next step's inputs.

**Consequence:** a successful build verifies catalog integrity, not successful task execution. Add narrow, machine-checkable contracts in the pilot rather than pretend existing prose is typed.

### 2. The taxonomy mixes capabilities and modifiers

`frame.task` describes a bounded transformation; `mode.explore` describes a stance; `schema.execution-brief` describes presentation. All are useful, but they should not become interchangeable auto-discovered skills.

**Consequence:** one-to-one conversion would flood agent discovery with incomplete tasks and increase context cost. Keep stances, checks, schemas, and overlays as internal components unless they independently produce a useful artifact.

### 3. Tests establish structure, not reasoning quality

Tests cover data shape, reference integrity, determinism, assembly, browser behavior, and tooling. They do not demonstrate that a diagnosis is evidence-backed, uncertainty is preserved, or a skill refuses unsafe actions. Node coverage also includes generated data and is not a quality score or an enforced coverage threshold.

**Next:** fixture-based contract tests plus a small, reviewed evaluation set; distinguish model-mediated evaluations from deterministic tests.

### 4. Metadata has multiple maintenance surfaces

Block documentation, `prompt.md`, stack Markdown, and catalog configuration repeat related information. The stack generator now registers new stacks in `STACK_META` and `STACK_ORDER` (`scripts/catalog/config.mjs`), and unused legacy templates have been removed, but stack metadata still lives apart from the stack file.

**Next:** introduce one authoritative definition per migrated component, generate consumer views, and keep legacy adapters until parity is proven.

### 5. Existing “skills” are separate authoring helpers

The two `.github/skills/` directories provide prompt-building and safety-review guidance; they are not the active catalog and are not validated as a skill distribution by `npm run verify`. The prompt-builder helper references examples and platform-specific tool conventions outside the active catalog.

**Next:** they are now labeled as maintainer integrations (`.github/skills/README.md`); audit their instructions before reuse, and keep them separate from distributable capability packages.

### 6. Previous architecture explicitly rejected manifests and evaluations

`docs/FOUNDATION.md` deliberately favors manual composition and lists manifests, packaging, and per-asset evaluation scaffolding among removed features. Skills require reconsidering some of those decisions, not silently reversing them.

**Next:** permit only metadata needed to validate contracts, produce portable bundles, or measure the pilot. Do not restore a framework-sized ontology.

### 7. Distribution policy is unresolved

No root license or release workflow was found. Adding a CLI executable mapping does not establish package ownership, publishing permission, or content redistribution terms.

**Next:** choose licensing, namespace, and release ownership before publishing skill bundles. Do not infer a license from imported helper content.

## Verification

After maintenance, `npm run verify` passes 45 tests, including two new maintenance integration tests. `npm run test:coverage` passes using native Node coverage. Dependency audit reports zero advisories. Local execution used Node 24; the checked-in matrix will verify Node 22 and 24 on CI. No hosted CI result or model-quality improvement is claimed.

## Recommendation

Proceed with the bounded diagnostic pilot in [SKILLS_ROADMAP.md](./SKILLS_ROADMAP.md). Treat prompts as supported renderings of capabilities, not as waste to delete. Require evidence of better reuse, handoff reliability, and task outcomes before expanding the abstraction.
