# AGENTS.md

Project documentation lives in `docs/`.
Read its `README.md`, `project/implementation-status.md` and
`project/completion-plan.md` for project context; its `AGENTS.md` says where
each kind of page goes. A comment names a docs page by its path in that
folder (`oddballz/several-creatures-out.md`, `petz/pets/bugs/port/<bug>.md`).
Update documentation there. A bug gets its own page in its category's
`bugs/original/` (a defect of the original game) or `bugs/port/` (a defect of
this port), linked from the `## Bugs` section of the page about that subject.
A page links code by its relative path; the wiki workflow (`docs/setup/wiki.md`)
fails on a link that resolves to nothing, so a change that moves or deletes a
linked file updates the links to it.
Keep external research as attributed written findings with verification limits.
Do not store imported spreadsheets, their cell exports, or outside reference
images in the documentation. Native analysis inventories are separate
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
- Before creating a file, check whether its path already exists. An Add File
  patch can replace an existing untracked file; use unique test names and
  coordinate shared-file ownership before editing another agent's work.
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

## Writing for a public repository

This project is public. Everything tracked here (comments, test names and notes,
documentation, workflow files) is read by people who never saw the conversation
that produced it.

- A comment or a document says what the code does and the technical reason: the
  game rule, the original routine's address, the case a test reproduces, a design
  choice with its trade-off, the limits of what was verified.
- Do not record who asked for something or when. Do not quote chat, and do not
  mention requesters, agents, sessions or reviewers. "Port addition" is a useful
  label; a person and a request date are not.
- State a design choice as the project's, with its reason.
- No dates: not on a result ("as of ...", "measured on ..."), not on a fix, not on
  a request. A date belongs only to a fact about the original game or to a change
  of a data format that tests refer to. The word "owner" never names a person.
- No private details: personal names, user names, e-mail addresses, private
  host names.
- Describe a test pet by its role, species and sex, not by a saved pet's name.
- Do not cite a crash or bug report by its ID (`RF-…`): the reports are not kept
  where a reader could look them up. Describe the failure instead: what failed,
  where, and under which conditions.
- Request history belongs in the pull request conversation, not in the tree.
- Text files use LF line endings (`.gitattributes`); write new files with LF.

## No machine paths

- Never write a path of one machine in tracked code, tests, tools, workflows or
  documentation: an original-game installation, a tool folder, a user folder, a
  scratch or hand-over folder, this repository's absolute location.
- A location outside the repository comes from an environment variable or a
  command-line option (`PETZ_GAME_DIR` is the original Petz 5 installation).
  Without it a tool stops with one sentence that names the variable, and a test
  that needs it skips with that sentence.
- A location inside the repository is derived from the file's own location.
- Paths of the emulated game world (`C:\Petz\...`) are the game's data, not
  machine paths.

## Game and test conventions

- Game logic runs at the original update rate. Smooth presentation is added on
  top of it; nothing may delay input to buy smoothness.
- Original file formats exist only at import and export (Local Files). Inside the
  game every asset has a converted form; pictures are JPEG XL.
- Menus and windows of the port do not pause the game. The one exception is the
  pet editor (Tools > Editor...): it works on the saved pet, so it saves and
  pauses the game while it is open and resumes it on Back to the game.
- Oddballz reuses Petz 5's systems through `web/shared`; do not build a second
  look-alike implementation.
- Behaviour of outside projects may be reproduced; their code is not copied.
- Do not name folders or files after another game version; organise by this
  project's own structure.
- Tests build their own pets through the port's code and never depend on saved
  pet files.
- A test never writes a pet's name. It refers to its pets by role; the one
  fixture that builds them gives each its name, and every name, file name and
  path a test expects is taken from the pet it built, never typed again.
- Do not commit, push or rewrite history unless the maintainer asks for it.

## Deployment and CI

- The game runs in the browser. Docker serves game files and optional bounded
  crash reports; it does not run a simulation per player.
- Compose contains the app only. HTTPS and reverse proxying belong to an external
  Nginx deployment; do not add a bundled proxy. Preserve the loopback port default,
  non-root process and persistent data/log volumes.
- The published production image includes only the validated `server.petz.runtime_assets`
  export and its offline HTTP compression sidecars through a named build context.
  Original installation/source trees, player files and `.env` remain excluded.
  Keep `.pet`, `.dog` and `.cat` compatibility intact. The canonical engine
  artifact and intermediate `runtime` image used by source CI remain asset-free.
- Imported assets are byte-exact inputs: keep `resources/petz/** -text` in Git attributes.
  Validate packaging from committed blobs or a fresh checkout; a Windows working
  copy can hide newline conversion. Do not rewrite manifest hashes to accept it.
- Oddballz, the second game, has its own readers (`server/oddballz/`), asset tool
  (`tools/oddballz/assets`) and tracked tree (`resources/oddballz/**`, also `-text`,
  under the same byte-exact rule; docs `oddballz/README.md`). No Petz 5 path moves for it.
- `.github/workflows/game-build.yml` owns source gates and invokes the reusable
  `game-container.yml` publisher after they pass. Publish the same repository
  GHCR package with assets included, without a separate prepared-image channel.
  The GitHub-hosted publisher checks out the committed assets and exports only
  runtime inputs. Publication requires actual image HTTP/browser
  checks and verification that the registry package is private.
  Registry writes require successful checks and a trusted default-branch or
  version-tag run; PR jobs must not publish. Keep token permissions job-scoped.
- Declare Python test dependencies in the workflow. Its diagnostics tests use
  the real Playwright Error class, requiring the pinned Python package but no
  browser download. Verify dependency changes in a clean virtual environment;
  the existing development environment can conceal missing CI dependencies.
- Source unit gates must import without an original installation or assets.
  Reusable browser helpers must not eagerly read original files at import time;
  validate these gates in a sparse, asset-free checkout.
- When adding browser modules, register their source-server routes in `server/shared/server.py`
  and run `python -m unittest tests.petz.test_server.ServerTests.test_native_startup_import_dependencies_are_served`.
  Filesystem imports and a generic static HTTP server do not verify these routes.
- Validate generated image files as the non-root serving user. Temporary release
  directories and compression files need public read/traverse permissions before
  publication; retain startup diagnostics before CI container cleanup.
- Local unit tests, YAML parsing and shell checks do not establish that a Docker
  image built, a hosted workflow passed, or a package was published. Record those
  outcomes only from the corresponding container or GitHub run.

## Player changelog

- Write player-facing notes in `web/content/changelog/YYYY-MM-DD.json`; append
  to the day's changes when needed. Each game combines its own files on request.
  Do not recreate a pending file, version numbers, a tracked combined changelog,
  or an automation that rewrites notes or pushes release commits.
- Changelogs describe visible gameplay or interface changes. Keep CI, Docker,
  server logging, tests and internal refactoring in technical documentation.
- Oddballz has its own changelog, shown on its own Welcome page:
  `web/oddballz/content/changelog/YYYY-MM-DD.json`, same form. A change Oddballz
  players see (`web/oddballz/`, `resources/oddballz/`) gets a line there. Petz changes
  and shared chooser/UI changes go to Petz's files; when Oddballz players see a
  shared change too, add an Oddballz line as well. Neither game's page shows the other's.
- Run `python -m tools.shared.check_changelog`. It validates both games' dated files. A push
  that changes gameplay/UI or assets without a dated note in that game's folder is not refused: the run
  prints a notice instead. Still add a note for every player-visible change; a
  commit trailer `Changelog: none - <reason>` silences the notice for internal work.
- Discord announcements run after successful production publication, one run of the
  tool for each game (`--game`), each with its own receipt artifacts. Track
  confirmed message IDs and their exact entries in cumulative Actions receipt
  artifacts, including partial successes. A skipped or successful workflow step
  alone is not proof of delivery. Keep repository permissions read-only and
  preserve receipts on failed attempts; known missing tracking must not reset
  history. With no delivery record, the first post includes the full history.

## Local validation workload

Keep full source suites, asset rebuilds, Docker builds and gameplay browser
acceptance on GitHub or an explicitly approved test machine. Do not rerun them
locally after a hosted build passes. Focused regression checks establish a fix,
not a complete build; preserve that distinction when reporting readiness.

Only the coordinating agent may run tests on this PC, one small group at a time,
with CPU and memory limits and an owned-process deadline. Other agents may
inspect code and prepare changes and tests, but must not start their own
validation processes. Stop on resource pressure rather than raising limits or
retrying heavy jobs. Preserve failure logs and state any unrun acceptance checks.
