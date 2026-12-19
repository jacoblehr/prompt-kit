# Prompt Kit

Prompts that work are structured. Prompt Kit gives you the building blocks — ready to copy, combine, and tailor — so you stop writing prompts from scratch and start composing strong one-shot prompts.

Open `index.html` in your browser. No install, no config, no friction.

## Getting Started

1. **Open in browser** — Just open `index.html`, no setup needed
2. **Search for a block** — Press `/` to focus search, type to filter by name or task
3. **Start with a stack** — Search for `debug`, `decide`, `feature-design`, or any job you need
4. **Build your own** — Pick blocks and assemble one prompt tuned to your task

**Start with a stack for common tasks:**

```bash
# From this checkout, using Node 22.22.2+ (22.x), 24.15+ (24.x), or 26+
npm ci
node bin/cli.js search "debug"
```

The browser needs no Node installation. For an installed `prompt-kit` command, run `npm link` after `npm ci`. Registry publication is not assumed.

## What Is Prompt Kit?

Most prompt problems are the same few problems: unclear task framing, no output structure, no check against failure, no criteria for success. Prompt Kit solves this with a two-layer system:

- **Blocks** — Reusable prompt components, each with a clear job: frame the task, set a reasoning mode, define success criteria, guard against failure, shape the output, evaluate the result.
- **Stacks** — Pre-built sequences of blocks for recurring jobs — debugging, decision-making, proposals, incident response, and more.

You copy a block or stack into your prompt, fill in your context, and get a structurally stronger one-shot prompt in seconds. Stacks are composition recipes, not automation pipelines.

## Pre-Built Stacks

| Stack                        | Use for                                                                                  |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| `frame-problem`              | Clarify a vague request before choosing a direction                                      |
| `debug`                      | Systematic bug or incident diagnosis                                                     |
| `decide`                     | Traceable high-stakes decision-making                                                    |
| `research`                   | Evidence gathering before deciding or writing                                            |
| `experiment-design`          | Design a useful test before acting on a hypothesis                                       |
| `weird-prototype`            | Test a strange idea before normalizing or discarding it                                  |
| `assumption-inversion`       | Generate non-obvious options by inverting fixed-looking assumptions                      |
| `counterfactual-roadmap`     | Plan backward from alternate futures and trigger signals                                 |
| `customer-insight-synthesis` | Turn feedback or interviews into decision-useful insight                                 |
| `requirements-from-feedback` | Convert feedback or research notes into grounded requirements                            |
| `feature-design`             | Requirements, success criteria, and execution planning                                   |
| `rollout-plan`               | Stage a launch, change, or policy update with adoption and rollback explicit             |
| `agentic-coding`             | Autonomous repo changes with discovery, implementation slices, verification, and handoff |
| `implement-change`           | Bounded code changes with acceptance criteria and verification                           |
| `test-strategy`              | Risk-based test planning for features, fixes, refactors, and system changes              |
| `refactor-plan`              | Behavior-preserving refactors with invariants and rollback checkpoints explicit          |
| `api-contract-design`        | API contracts with consumers, compatibility, errors, and validation explicit             |
| `safe-migration`             | Risk-managed schema or API migration                                                     |
| `review-code`                | Correctness, contracts, and blast-radius review                                          |
| `negative-space-critique`    | Find what an artifact omits, avoids, or silently assumes                                 |
| `ethical-review`             | Identify concrete harms, affected parties, and mitigation tradeoffs                      |
| `usability-review`           | Evaluate whether a workflow or interface lets users complete the job                     |
| `turn-notes-into-draft`      | Convert messy source material into an audience-fit draft                                 |
| `creative-brief`             | Shape a creative request into usable concept direction                                   |
| `make-playbook`              | Turn repeated work or lessons into a reusable procedure                                  |
| `build-system-prompt`        | Persistent prompt and instruction-set design                                             |

## Build Your Own Composition

**Default sequence** (works for most tasks):

1. `frame.task` or `frame.success-criteria` — Define the target and boundary
2. one `mode`, `strategy`, or targeted `guardrail` — Add the reasoning move that matters here
3. one `schema` or `rubric` — Shape the output or quality check

Add one file from `domains/` when subject matter changes the vocabulary, evidence needs, or failure modes. For example: `domains/code.md`, `domains/product.md`, `domains/accessibility.md`, `domains/privacy.md`, or `domains/security-abuse.md`.

Saved stacks follow the same bias: the `Blocks` list is the concise default to copy, roughly 100-150 words on average, while `Optional add-ons` names deeper checks for higher-stakes or more ambiguous work.

**Common patterns:**

- Quick sense-check: `mode.critique` + `guardrail.uncertainty`
- Fast framing: `frame.task` + `mode.explore`
- Creative draft: `frame.audience` + `mode.create` + `schema.content-draft`
- Synthesis: `frame.extract-insights` + `mode.synthesize` + `schema.findings-brief`
- Option comparison: `frame.success-criteria` + `strategy.tradeoff-matrix` + `schema.option-map`
- Assumption inversion: `mode.create` + `strategy.constraint-relaxation` + `schema.option-map`
- Counterfactual planning: `strategy.scenario-planning` + `guardrail.uncertainty` + `schema.option-map`
- Usability review: `strategy.journey-map` + `rubric.usability-quality` + `schema.findings-brief`
- Rollout planning: `frame.stakeholders` + `strategy.premortem` + `schema.rollout-plan`
- Deep research: `mode.explore` + `frame.extract-insights` + `guardrail.disconfirming-evidence`

## Block Types

| Type        | Job                                                              |
| ----------- | ---------------------------------------------------------------- |
| `frame`     | Define the task, objective, scope, or success criteria           |
| `mode`      | Set the overarching cognitive stance                             |
| `strategy`  | Control the reasoning mechanic or method of thought              |
| `recurse`   | Bound decomposition, branch selection, evaluation, or refinement |
| `guardrail` | Prevent common failure modes and reasoning errors                |
| `schema`    | Shape the output format or structure                             |
| `rubric`    | Define what "good" looks like for evaluation                     |

## Stack Families

- **Thinking & Framing** — Problem definition and exploration
- **Deciding & Prioritising** — Choice, tradeoffs, and commitment
- **Research & Analysis** — Investigation and synthesis
- **Writing & Communication** — Crafting and sharing outputs
- **Planning & Execution** — Implementation and delivery
- **Critique & Review** — Assessment and improvement
- **Prompt Craft** — Prompt engineering and refinement
- **Developer Workflows** — Engineering and delivery practices

## Quick Reference

| Action             | Method                                             |
| ------------------ | -------------------------------------------------- |
| Search everything  | `/` in browser or `node bin/cli.js search <query>` |
| List blocks        | `node bin/cli.js list blocks`                      |
| List stacks        | `node bin/cli.js list stacks`                      |
| Show stats         | `node bin/cli.js stats`                            |
| Add domain context | paste a file from `domains/` after a stack         |
| Validate assets    | `npm run validate`                                 |
| Build site data    | `npm run build`                                    |

## Developer Commands

- `npm run new:block` / `npm run new:stack` — Generate active assets; the stack generator also registers the stack's metadata and order in `scripts/catalog/config.mjs`. Rebuild afterwards
- `npm run build` — Rebuild the browser catalog and portable diagnostic skill
- `npm run validate` — Check asset integrity and skill contracts
- `npm run skills:validate` — Validate component schemas, references, and recipe handoffs
- `npm run skills:inventory` — Inspect classification and pilot seed mapping
- `npm run skills:build` / `npm run skills:check` — Export or check `skills/diagnose-fault/`
- `npm run build:check` — Confirm generated browser catalog and skill bundle are current
- `npm run lint` — Lint JavaScript files
- `npm run typecheck` — Type-check browser JavaScript with `tsc`
- `npm run format` — Format with Prettier
- `npm run format:check` — Check formatting of code, contract JSON, and workflows (browser scripts and prompt Markdown are excluded for now)
- `npm test` — Run tests
- `npm run test:coverage` — Run tests with Node's built-in coverage
- `npm run test:coverage:skills` — Run tests and enforce minimum coverage for `scripts/skills/`
- `npm run verify` — Run validate + generated-data check + lint + format check + typecheck + tests

## Contributing

Use the generators to add new blocks or stacks, then run `npm run build` and `npm run verify` before publishing changes. CI verifies Node 22 and 24, the skills coverage threshold, and dependency advisories.

## Evolution toward skills

The current product remains a static prompt composer. The next step is a library of bounded, testable capabilities with explicit inputs, outputs, verification, and safe composition—not one `SKILL.md` per existing block.

- [Repository review](docs/REVIEW.md) — Findings, maintenance changes, and remaining gaps
- [Composable skills roadmap](docs/SKILLS_ROADMAP.md) — Architecture, pilot, and migration gates
- [Implemented skill contracts](docs/SKILL_CONTRACTS.md) — Definitions, validation API, inventory, and current limits
- [Portable skill export](docs/SKILL_EXPORT.md) — Build, inspect, and copy the standalone diagnostic skill

The first contract layer defines three diagnostic capabilities, two shared atoms, six artifact schemas, and one explicitly bound recipe. A deterministic exporter now produces [`skills/diagnose-fault/SKILL.md`](skills/diagnose-fault/SKILL.md) with self-contained references and provenance. Copy the whole directory, not just that file. Existing prompts and stacks remain supported and unchanged. There is no executor or measured model-quality result yet.

## Documentation

- `docs/GETTING_STARTED.md` — Step-by-step tutorial
- `docs/CHEATSHEET.md` — One-page quick reference
- `docs/ONTOLOGY.md` — Asset taxonomy and rules
- `docs/COMPOSITION.md` — Assembly rules and patterns
- `docs/examples/` — Real task walkthroughs

(Open `index.html` to browse the full catalog interactively.)
