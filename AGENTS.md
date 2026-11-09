# AGENTS.md

Project documentation lives in the sibling `../Petz5Reframed-Docs` repository
(`C:\GitHub\Petz5Reframed-Docs` in this workspace). Read its `README.md`,
`implementation-status.md` and `completion-plan.md` for project context.
Update documentation there, including the original-game bug-fix record;
do not recreate a `docs` directory in this code repository.
Keep external research as attributed written findings with verification limits.
Do not store imported spreadsheets, their cell exports, or outside reference
images in the documentation repository. Native analysis inventories are separate
from community reference data and must not embed imported workbook values.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

## Deployment and CI

- The game runs in the browser. Docker serves game files and optional bounded
  crash reports; it does not run a simulation per player.
- Compose contains the app only. HTTPS and reverse proxying belong to an external
  Nginx deployment; do not add a bundled proxy. Preserve the loopback port default,
  read-only asset mount, non-root process and persistent report volume.
- Original assets, player files and `.env` are not image or engine-artifact inputs.
  Keep `.pet`, `.dog` and `.cat` compatibility intact.
- `.github/workflows/game-build.yml` owns source checks and GHCR publishing.
  Registry writes require successful checks and a trusted default-branch or
  version-tag run; PR jobs must not publish. Keep token permissions job-scoped.
- Declare Python test dependencies in the workflow. Its diagnostics tests use
  the real Playwright Error class, requiring the pinned Python package but no
  browser download. Verify dependency changes in a clean virtual environment;
  the existing development environment can conceal missing CI dependencies.
- Source unit gates must import without an original installation or assets.
  Reusable browser helpers must not eagerly read original files at import time;
  validate these gates in a sparse, asset-free checkout.
- Local unit tests, YAML parsing and shell checks do not establish that a Docker
  image built, a hosted workflow passed, or a package was published. Record those
  outcomes only from the corresponding container or GitHub run.
