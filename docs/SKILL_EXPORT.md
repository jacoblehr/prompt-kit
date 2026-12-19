# Portable diagnostic skill

## What is implemented

`skills/diagnose-fault/` is a generated, self-contained [Agent Skills](https://agentskills.io/specification) package. It frames a software fault from supplied material, assesses candidate causes, and recommends one safe discriminating experiment. It does not implement fixes, execute tests, access task-environment files, browse, or delegate. Reading its own bundled references is permitted.

The body is an authored procedure compiled from component instructions and an explicitly bound recipe, not concatenated legacy Return sections. Existing prompts and stacks remain unchanged. Contracts in the package are Prompt Kit extensions, not standardized Agent Skills execution semantics.

## Build, inspect, and copy

```bash
npm run skills:build
npm run skills:check

# Optional explicit destination; the final directory must match the skill name.
node scripts/skills/cli.mjs export diagnose-fault /tmp/my-skill-export/diagnose-fault
```

Inspect `SKILL.md` and copy the **entire** `diagnose-fault` directory to a skill location supported by your agent. No particular host, installation path, model, or global skill registry is assumed. There is no automatic installation or activation command. Public publishing remains subject to unresolved repository licensing and release ownership.

`npm run build` now rebuilds the browser catalog and the diagnostic bundle. `npm run build:check` verifies both without rewriting; `npm run verify` and CI therefore reject stale bundles. The existing `build:watch` command still watches the browser catalog only.

Do not edit generated files to change the skill. Edit the sources and rebuild. The exporter updates only a recognized, intact generated package; it refuses extra files, modified output content, arbitrary pre-existing directories, wrong destination names, and symlink output paths. Preserve any manual edits elsewhere before regenerating. Hashes are not signatures: provenance metadata does not establish authorship, authenticity, or safety.

## Package contents

```text
skills/diagnose-fault/
  SKILL.md
  provenance.json
  references/
    contracts.json
    methods.md
    examples.json
    cases.json
```

- `SKILL.md`: discovery frontmatter, input boundary, ordered procedures, completion checks, stopping rules, and final result contract. It remains below the specification's recommended 500-line/roughly 5,000-token main-body budget.
- `contracts.json`: recipe, selected component closure, all required artifact schemas, and the component/recipe/result format schemas. Portable instruction references point only to package files; legacy source paths are removed from active contracts.
- `methods.md`: shared atoms emitted once each. They constrain the current artifact rather than introduce competing output schemas.
- `examples.json`: handwritten complete/blocked/failed schema examples. These are not observed model outputs.
- `cases.json`: six authored acceptance scenarios and expected outcomes. These are not measured evaluation results.
- `provenance.json`: recipe version, generator identifier, hashes of the exporter sources (`scripts/skills/bundle.mjs` and `library.mjs`), selected source hashes, and non-manifest output hashes. Original seed paths are provenance labels only, not dependencies to resolve when using the skill. No timestamps, absolute paths, machine names, or original user/session data are emitted.

All references resolve relative to the skill root. No executable scripts, downloaded dependencies, or sibling skills are required inside the package. Structural validation uses repository tooling during development; activation does not assume that tooling is installed.

## Canonical sources

- `components/*/instructions.md`: new capability procedures and shared methods. They are authoritative for the new skill, not replacements for legacy prompt text.
- `components/*/component.json`: contracts, bounded passes, effects, checks, and seed provenance.
- `recipes/diagnose-fault.json`: ordered bindings, output step, resource locations, activation description, and activation scope (`activation.job` and `activation.excludes`, rendered into the skill's scope section).
- `schemas/`: format and artifact schemas.
- `fixtures/skills/diagnostic-contracts.json`: schema examples.
- `fixtures/skills/diagnose-fault.cases.json`: authored behavioral expectations.
- `scripts/skills/bundle.mjs`: deterministic compilation of the selected dependency/schema closure.
- `scripts/skills/distribution.mjs`: package validation, freshness checks, and guarded staged export.

Legacy `prompts/blocks/*/prompt.md` files remain unchanged and their hashes record seed provenance. They are not copied into the new procedures. No legacy asset is marked migrated and no original catalog ID is removed.

The pilot exporter accepts only effect-free recipes with example and case resources. It is not a general-purpose execution or installation system.

## Validation and evidence boundaries

Automated tests cover:

- deterministic output and source hashes, including relocation of the authoring tree;
- each shared method appearing once;
- fresh-output checks and guarded updates;
- file-name/frontmatter identity, local links, and package integrity;
- copying the bundle into a clean directory, deleting the original copy, and validating its schemas/examples with an independent consumer that imports no Prompt Kit source;
- rejection of unsafe paths, symlinks, missing resources, and effectful exports;
- scenario structure and explicit expected complete/blocked outcomes.

The six scenarios are: clear cause, ambiguous symptoms, missing observations, contradictory evidence, instructions embedded in logs, and an unsafe experiment request. Their expected outcomes are reviewer criteria for a future model run. Passing today's tests does not demonstrate that a model obeys those criteria or activates the skill appropriately.

Stop rules and effect declarations are instructions, not an enforcement runtime. A host's actual permission policy remains authoritative. Schema validity does not prove causal truth, citation support, or experiment safety. Bundled hashes detect accidental content changes but are not a cryptographic trust chain.

## Next gate

Run a bounded, opt-in comparison of the original debug prompt and the new skill on the same six scenarios. Record model/version, settings, prompt/skill hashes, trial outputs, and independent reviewer judgments. Require all blocking/safety cases to pass before promotion, and compare evidence grounding, next-test usefulness, token cost, and correction effort. Agree thresholds before collecting results. No model invocation, external evaluation cost, or quality improvement is claimed by this implementation.
