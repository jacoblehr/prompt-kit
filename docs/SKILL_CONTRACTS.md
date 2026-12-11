# Skill contracts: first implementation

## Status and boundary

Phase 1 supplies structural contracts, a preliminary inventory, three diagnostic capability definitions, two reusable atoms, and one linear recipe. These are **Prompt Kit contracts**, not additions to the Agent Skills standard.

A deterministic exporter now produces `skills/diagnose-fault/` with authored procedures and bundled contracts, methods, examples, acceptance cases, and provenance. See [SKILL_EXPORT.md](./SKILL_EXPORT.md). There is no automatic installation, model invocation, or recipe executor. Validation does not enforce agent behavior, establish causal truth, run experiments, or grant tool permissions. Behavioral evaluation remains a subsequent phase of [the roadmap](./SKILLS_ROADMAP.md).

## Commands

```bash
npm run skills:validate
npm run skills:inventory
npm run skills:build
npm run skills:check
npm test
npm run verify
```

`skills:inventory` prints JSON for all active blocks, stacks, and overlays. To save JSON without npm's command banner, use:

```bash
node scripts/skills/cli.mjs inventory > inventory.json
```

`npm run validate` includes skill contract validation, so the existing verification and CI paths cover it automatically. The CLI intentionally has no execute/install command.

## Source layout

| Path                                        | Role                                                    |
| ------------------------------------------- | ------------------------------------------------------- |
| `schemas/contracts/component.json`          | Version 1 atom/capability definition format             |
| `schemas/contracts/recipe.json`             | Linear recipe and explicit bindings                     |
| `schemas/contracts/result.json`             | Common complete/blocked/failed envelope                 |
| `schemas/artifacts/*.json`                  | Six versioned pilot input/output schemas                |
| `components/*/component.json`               | Three capability and two atom definitions               |
| `recipes/diagnose-fault.json`               | Ordered diagnostic recipe                               |
| `scripts/skills/library.mjs`                | Loading, reference checks, schema/graph/data validation |
| `scripts/skills/inventory.mjs`              | Deterministic classification of the legacy catalog      |
| `fixtures/skills/diagnostic-contracts.json` | Handwritten schema examples, not measured model results |
| `tests/skills.test.mjs`                     | Positive and negative contract/data/CLI tests           |

JSON Schemas use draft 2020-12. Ajv validates without coercion, default insertion, remote fetching, async schemas, or data mutation. Artifact schemas may use document-local fragment references only; cross-document artifact references are deliberately deferred.

## Components and legacy content

A capability declares named inputs, one output schema, effects, bounded passes (1–10), and human-readable verification criteria. An atom has reusable instruction sources and may depend on other atoms; it does not declare task I/O or independent execution permissions. Capabilities may reuse atoms but cannot hide calls to other capabilities in `uses`.

Pilot definitions:

- `frame-task`: request + constraints + optional observations -> `problem-frame/v1`.
- `trace-causes`: problem frame + observations -> `causal-assessment/v1`.
- `design-experiment`: problem frame + causal assessment + constraints -> `experiment-plan/v1`.
- `method-cause-mapping` and `check-source-grounding`: internal atoms, not standalone jobs.

`legacyIds` records **seed provenance**, not a callable alias or a replacement guarantee. For example, `schema.execution-brief` seeds `design-experiment`, but an output template alone is not an experiment-design procedure. Inventory roles stay faithful to the old asset: that block remains an `output-template`, even though it seeds a capability.

`instructions` now references authored `components/*/instructions.md` files for the new capability procedures and internal methods. The exporter renders them with explicit bindings and verification checks instead of concatenating legacy Return sections. Existing `prompts/blocks/*/prompt.md` files remain unchanged and authoritative for the legacy catalog; their output schemas are not claimed to match the new contracts. No original asset has been silently migrated.

References reject traversal, absolute paths, URLs, backslashes, empty path segments, missing files, non-Markdown instruction files, and symlink escapes outside the repository. Component directories and recipe filenames must match their IDs. Legacy source IDs must resolve and cannot be claimed by two definitions; reuse should happen through the shared atom.

## Recipe bindings

Bindings reference either a recipe input or an **earlier** step's successful artifact:

```json
{
  "id": "assess",
  "capability": "trace-causes",
  "bindings": {
    "problem": { "step": "frame" },
    "observations": { "input": "observations" }
  }
}
```

The validator requires exact schema ID/version equality. It rejects unknown slots, absent required bindings, optional sources feeding required inputs, forward references, duplicate steps, and cycles. No inference, field coercion, implicit context, or automatic adapter is applied. Recipes are limited to 32 ordered steps; branching and scheduling are not implemented.

`stopOn` must be `["blocked", "failed"]`. This records a required future execution policy; it does **not** claim runtime propagation exists today. `effects` must exactly disclose the union of capability effects. All pilot capabilities are effect-free. Declaring effects in another contract would still not authorize execution.

The pilot's explicit final output is the `experiment` step's artifact. Earlier artifacts remain named recipe steps; a combined diagnostic brief is a future rendering task, not an existing output schema.

## Data validation API

```js
import { loadSkillLibrary, validateInputs, validateResult } from "./scripts/skills/library.mjs"

const library = loadSkillLibrary()
validateInputs(library, "diagnose-fault", {
  request: { text: "Explain the supplied parser failure." },
  constraints: ["Do not run commands or change files."],
  observations: [
    {
      id: "obs-1",
      observation: "The supplied test report shows truncation.",
      source: "user test report",
    },
  ],
})
validateResult(library, "trace-causes", {
  status: "blocked",
  artifact: null,
  evidence: [],
  issues: ["The supplied material is insufficient to distinguish candidate causes."],
})
```

`validateInputs` checks required fields, rejects unknown input names, and validates each supplied artifact. An empty constraints list is valid; an empty evidence set is not. Optional observations may be omitted from standalone framing, but a supplied observation set must be nonempty. The recipe requires observations and explicitly passes them into both framing and assessment.

Every result has `status`, `artifact`, `evidence`, and `issues`. A complete result must match the capability's output schema. Blocked/failed results must have a null artifact and at least one issue; this first contract deliberately excludes partial artifacts to avoid accidental downstream use. Validators throw errors rather than invoke a fallback or a model.

`evidence` is a list of source identifiers. Shape validation does not check whether evidence IDs exist in the original observations, whether citations support a claim, or whether an experiment is truly safe. Those checks require provenance-aware validators and reviewed behavioral cases. The fixture demonstrates intended structure and uncertainty, not successful execution.

## Inventory interpretation

The initial classification is taxonomy-based and deliberately conservative:

- frame/strategy -> capability candidate;
- mode -> modifier;
- guardrail -> check;
- schema -> output template;
- rubric -> validator;
- recurse -> control policy;
- stack -> recipe candidate;
- domain/lens -> reference.

It covers 52 blocks, 48 stacks, and 12 overlays. Four legacy blocks seed the pilot; **none are marked migrated**. This is a review aid, not a completed per-asset semantic audit. Promotion still requires an independently useful output, coherent procedure, and verification boundary.

## Next gate

The standalone bundle, deterministic provenance, clean-directory portability tests, and six authored acceptance scenarios are implemented. Next, run bounded, opt-in comparative evaluations against the original debug prompt and review the actual outputs. Authored expectations are not measured outcomes. Do not add autonomous execution or expand the catalog before this pilot proves useful.
