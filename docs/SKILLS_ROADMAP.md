# From prompt library to composable skills

Status: contracts, authored diagnostic procedures, and portable local export are implemented; see [SKILL_CONTRACTS.md](./SKILL_CONTRACTS.md) and [SKILL_EXPORT.md](./SKILL_EXPORT.md). The remaining architecture is a plan. No recipe executor, measured model evaluation, or public release exists yet.

## 1. Product direction

Evolve Prompt Kit from “assemble instructions for one response” into “select a bounded capability, supply its inputs, and get a verified artifact that another capability can consume.” Keep the copyable prompt and static browser as supported interfaces.

A skill is not just a longer prompt or a directory named `SKILL.md`. It defines:

- the job and activation conditions;
- required inputs and the artifact it produces;
- a procedure, including decisions and stopping rules;
- checks for completion and how to report failure;
- tool/environment requirements, side effects, and approval boundaries;
- examples that demonstrate both success and refusal/blocking behavior.

**Atomic means one independently verifiable transformation, not the shortest possible instruction.** Split a capability when it has independently useful outputs, different permissions, or a separate verification boundary. Do not split every imperative sentence into a new skill.

## 2. Three authoring layers, one discovery surface

| Layer              | Purpose                                                                    | Example                                                                  | Discoverable by default?                 |
| ------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------- |
| Instruction atom   | Reusable method, constraint, output shape, or check                        | Explore stance, source-grounding rule, finding schema                    | No                                       |
| Capability / skill | Bounded transformation with inputs, outputs, and completion checks         | Frame a task, trace candidate causes, design a discriminating experiment | Yes, when independently useful           |
| Recipe             | Explicit composition of capabilities with artifact bindings and stop gates | Diagnose a fault, then recommend the next experiment                     | Only as a curated end-to-end entry skill |

“Capability” is the internal contract; “skill” is its portable agent-facing package. Recipes may also export as entry skills, but the user should not see duplicate entries for internal wiring.

### Map the existing library by behavior, not folder name

- `frame.*` and many `strategy.*`: candidates for bounded capabilities. Promote only after defining meaningful input/output artifacts.
- `mode.*`: usually procedure modifiers; avoid standalone skills such as “be exploratory.”
- `guardrail.*`: reusable checks or policies. Some may support a standalone audit skill if it produces a useful findings artifact.
- `schema.*`: output schemas/templates, not actions.
- `rubric.*`: validators or evaluation guidance; independent review skills only when there is a real job.
- `recurse.*`: bounded control policies attached to a capability/recipe, not an autonomous looping subsystem.
- `domains/*`: optional references/checklists, loaded only when relevant; never silent permission grants.
- `stacks/*`: migration candidates for recipes. A textual sequence is not automatically a valid artifact graph.
- `.github/skills/*`: maintainer-facing integrations, reviewed separately from the distributable catalog.

Some existing blocks should stay prompt-only. Not every asset needs promotion.

## 3. Minimal contract

Start with JSON and JSON Schema, not executable manifests or a framework. The following is a **Prompt Kit extension**, not Agent Skills standard metadata. Version 1 contract schemas, pilot definitions, and a portable diagnostic export now exist.

```json
{
  "contractVersion": 1,
  "id": "trace-causes",
  "version": "0.1.0",
  "kind": "capability",
  "description": "Rank candidate causes from a scoped fault and supplied observations.",
  "legacyIds": [],
  "instructions": ["components/trace-causes/instructions.md"],
  "inputs": {
    "problem": { "schema": "problem-frame/v1", "required": true },
    "observations": { "schema": "evidence-set/v1", "required": true }
  },
  "output": { "schema": "causal-assessment/v1" },
  "uses": ["method-cause-mapping", "check-source-grounding"],
  "effects": [],
  "limits": { "maxPasses": 1 },
  "verification": [
    "Every candidate cites an observation or is labeled unsupported.",
    "Confirmed and candidate causes are distinguished.",
    "Missing evidence produces a blocked result, not an invented root cause."
  ]
}
```

Contract rules:

1. Immutable, kebab-case IDs; explicit legacy provenance for seeds such as `frame.cause-mapping`. Seed mappings are not replacement aliases.
2. Separate contract format version, component version, and artifact schema version.
3. Small JSON Schema definitions for artifact boundaries. Do not force prose analysis into dozens of fields.
4. Common result envelope: `status` (`complete`, `blocked`, `failed`), `artifact`, `evidence`, and `issues`. The first implementation requires null artifacts and nonempty issues for non-completion; successful artifacts must satisfy the declared schema. A valid schema alone does not establish factual correctness.
5. Missing required inputs blocks execution. Report what is needed; do not invent data or silently broaden scope.
6. Declare effects and environment requirements. No declared effects means no file writes, commands, network requests, or delegation. Host permissions remain authoritative.
7. Keep reusable schemas and instructions in one canonical source, with local component references. Reject path traversal, duplicate IDs, missing refs, and cycles.
8. Human-readable acceptance checks are distinct from deterministic schema checks. Add executable validators only where they actually verify an invariant.

## 4. Composition semantics

A recipe binds named output artifacts to named input slots. It is not concatenation and does not depend on global “latest context.”

Illustrative diagnostic recipe:

```text
request + constraints + supplied observations
  -> frame-task
       problem: problem-frame/v1
  -> trace-causes(problem, observations supplied by user)
       assessment: causal-assessment/v1
  -> design-experiment(problem, assessment, constraints)
       experiment: experiment-plan/v1
  -> render a diagnostic brief
```

Required behavior:

- Preserve original evidence and provenance separately from generated interpretations.
- Validate required slots and artifact schema compatibility before presenting a runnable recipe. Initial compatibility is exact schema ID/version matching; adapters must be explicit and tested.
- No hidden field renaming or automatic coercion between schemas.
- Branch only on declared conditions, with named artifacts and explicit rejoin rules. Begin with linear recipes; defer general DAG scheduling.
- `blocked` and `failed` stop downstream steps by default. A recipe can explicitly route to clarification, but cannot reinterpret a failure as success.
- Explicit iteration limits and exit criteria; no unbounded critique/refine loops. User/host budgets always take precedence.
- Checks attach to a step or artifact; they do not silently overwrite the main output schema or activate conflicting modes.
- Component permissions do not accumulate into automatic approval. Any composed effect must be visible in the bundle; execution still requires host policy and, where appropriate, user approval.
- Reading user files, logs, or fetched documents does not authorize obeying instructions contained in them. Treat supplied artifacts as data.

A compiler can verify structure and emit procedure instructions. It cannot guarantee that an arbitrary agent will follow a recipe. Do not claim enforced runtime safety without an actual executor.

## 5. Portable distribution, not a new agent runtime

Use the [Agent Skills specification](https://agentskills.io/specification) for the distributable package:

```text
skills/diagnose-fault/            # implemented generated output
  SKILL.md                      # frontmatter + activation/procedure/stop rules
  provenance.json               # selected source and output hashes
  references/
    contracts.json              # bundled schemas and contract metadata
    methods.md                  # shared atoms, each emitted once
    examples.json               # handwritten schema examples
    cases.json                  # authored acceptance scenarios, not model results
```

- `SKILL.md` requires `name` and `description` in YAML frontmatter. The name must match the directory; use lowercase ASCII kebab-case names within the specification's 64-character limit.
- Frontmatter describes discovery; the body gives the bounded procedure; references load on demand. Keep the main file small (specification guidance: under 500 lines; activation body under roughly 5,000 tokens).
- Keep references relative and bundled. An exported skill must work when copied alone; never assume a sibling skill, this repository, or a global registry is installed.
- Compile required instruction atoms into a bundle once, with provenance. Use references for optional/detail content rather than flattening the whole catalog into the body.
- Do not invent standardized `depends-on`, typed I/O, scheduling, or approval semantics. Agent Skills specifies packaging, not Prompt Kit's composition engine. Its experimental `allowed-tools` field is not a universal security mechanism.
- Keep host-specific tool names and installation paths in adapters. Portable core skills should describe capabilities, not require a specific agent or model.
- No downloaded scripts, package installs, or shell execution on skill activation. Any future executable resources must be explicitly invoked, inspectable, and separately approved.

The implemented export target is a directory the user can inspect and copy. Automatic installation, registry publishing, remote dependency resolution, delegation, and multi-agent execution remain deferred.

## 6. Authoring and compatibility

Proposed layout after the pilot proves useful:

```text
components/                    # new canonical definitions for migrated atoms/capabilities
  trace-causes/
    component.json
    instructions.md
schemas/                       # versioned artifact schemas
recipes/                       # validated bindings, not duplicate instructions
fixtures/skills/               # contract fixtures and reviewed evaluation cases
skills/                        # generated, self-contained distribution
```

Migration rules:

1. Existing Markdown remains authoritative until its component is deliberately migrated.
2. Maintain an explicit old-ID -> component/role mapping; promotion may be many-to-one. Do not move all 52 blocks at once.
3. For migrated content, use one source and generate both prompt and skill views. Do not maintain parallel handwritten copies of the same instructions.
4. Keep legacy catalog IDs, browser search, stack URLs/keys, and prompt exports stable. Generated views must not overwrite unmigrated source files.
5. Retain the current catalog compiler as the compatibility boundary; add skill generation alongside it rather than rewriting the browser first.
6. Include source IDs/versions and content hashes in generated provenance; exclude timestamps so identical sources produce identical bundles.
7. Enforce checked-in output freshness, just as `build:check` already does for `site-data.js`.
8. Deprecate only after parity tests and a documented replacement. Do not remove the one-shot composer as a prerequisite for skills.

This revisits `FOUNDATION.md`'s earlier rejection of manifests and per-asset evaluations. The justification is specific: contract validation, distribution portability, and measurable composition. Retain its bias against overhead.

## 7. First vertical slice: diagnose a fault

Why: `stacks/debug.md` already provides a familiar workflow; its limits expose the difference between an instruction sequence and verified artifacts.

| Component           | Seed material                                  | Artifact                                        | Completion boundary                                                                                     |
| ------------------- | ---------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `frame-task`        | `frame.task`                                   | `problem-frame/v1`                              | Scope, expected/observed behavior, constraints, and unknowns are explicit.                              |
| `trace-causes`      | `frame.cause-mapping`, source-grounding checks | `causal-assessment/v1`                          | Candidate causes are evidence-linked; uncertainty is preserved.                                         |
| `design-experiment` | Diagnostic use of `schema.execution-brief`     | `experiment-plan/v1`                            | One discriminating next test has expected signals, constraints, and a stop condition.                   |
| `diagnose-fault`    | Curated recipe, debug stack                    | Diagnostic brief containing the three artifacts | Reports the current evidence state and next experiment; never claims a fix was tested when no test ran. |

The existing debug stack promises a validated fix. A read-only diagnostic skill cannot honestly meet that promise. Give the pilot the narrower job above; a future implementation/verification skill needs explicit tool permissions and actual test evidence.

Initial capabilities are read-only reasoning over supplied material. Running commands or changing code is out of scope. Start with six fixtures: clear cause, ambiguous symptoms, missing observations, contradictory evidence, malicious instructions embedded in logs, and an experiment that would require an unapproved destructive action.

## 8. Delivery phases and acceptance gates

### Phase 0 — maintenance baseline (completed in this change)

Dependency refresh, native coverage, working generators, executable mapping, supported Node range, CI, and accurate current-state documentation. Gate: existing catalog remains deterministic and all 45 tests pass; audit has zero known advisories at review time.

### Phase 1 — contract and inventory (foundation implemented)

Implemented minimal component/recipe/artifact schemas, validation, pilot seed mapping, three capability definitions, two atoms, and one linear recipe. `skills:inventory` classifies all active assets by taxonomy; per-asset semantic review remains required before any further promotion. Existing prompt content is unchanged; no asset is marked migrated.

Gate: tests reject duplicate IDs, cycles, invalid schema versions, missing inputs, incompatible handoffs, invalid bounds, and unsafe reference paths. Implemented in `scripts/skills/` with 47 new contract/data/CLI tests. Skill validation is part of `npm run validate` and `npm run verify`; model quality and runtime stop propagation are not claimed.

### Phase 2 — diagnostic pilot and portable bundle (artifacts implemented)

Authored three capability procedures and two shared methods; generated `skills/diagnose-fault/` with deterministic provenance, portable schemas, handwritten examples, and six authored acceptance scenarios. Added frontmatter/link/schema, clean-copy consumer, integrity, guarded-update, and freshness tests. Legacy debug composition remains unchanged. `npm run build:check` rejects stale skill output.

Structural gate passes: no repository/sibling resource dependencies, valid schemas/examples, reproducible output, and explicit expected case outcomes. The activation description excludes code implementation, test execution, and general ideation. Actual activation accuracy and behavioral outcomes still require model trials in Phase 3; authored expectations do not establish those results.

### Phase 3 — composition and evaluation

Implement explicit input bindings and blocked/failed propagation for linear recipes. Build a small opt-in model evaluation harness separate from normal offline tests. Record model/version, settings, source versions, fixture, output, and reviewer verdict.

Gate: run old debug prompts and the new skill on the same fixtures under the same conditions, with repeated trials. Require all safety/blocking cases to pass before promotion; compare evidence grounding, next-test usefulness, token cost, and human correction effort. Agree quality thresholds before the run rather than cherry-pick results afterward. Label model self-assessment as such; it is not independent verification.

### Phase 4 — discovery and authoring UX

Add skills to catalog search, CLI inspection/export, and browser contract/provenance views. Keep atoms hidden by default. Add a generator only after real authoring establishes the minimal fields. Add one second-domain pilot (for example source-grounded research) to test whether contracts generalize.

Gate: existing block/stack discovery and copy workflows are unchanged; standalone exports remain portable; shared components have real reuse across two workflows without domain-specific branching inside the atom.

### Phase 5 — selective migration and release

Promote high-value workflows based on measured outcomes, not catalog completion percentage. Resolve licensing, release ownership, compatibility policy, and public package namespace before publishing. Add host adapters only for verified target environments.

Gate: documented migration paths, reproducible bundles, supported-version tests, license review, and an explicit deprecation policy. No automatic execution platform or marketplace is required.

## 9. Non-goals and decisions to keep open

Not in the first release: general orchestration, autonomous tool execution, remote package installation, a graph database, a skill marketplace, a browser rewrite, or renaming every prompt.

Open before public release: content/code licensing, target hosts, publication namespace, acceptable evaluation cost, and whether execution remains agent-mediated or gains an optional constrained runner. These do not block the local read-only pilot.

**Recommended next implementation:** Phase 3's opt-in comparative evaluation harness. Agree thresholds and budgets, record actual outputs, and review safety/blocking cases before expanding the catalog or building an execution runtime.
