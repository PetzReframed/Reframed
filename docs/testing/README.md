# Testing and fidelity validation

[Documentation](../README.md)

This folder says how the project is tested, what each kind of test establishes, and, area by area, what has been
verified and with which limits. It replaces the former single page `testing.md`; the per-area pages are listed at the
end. Commands run from the root of the code repository.

## Kinds of test

| Kind | Where | Run | Establishes | Does not establish |
| --- | --- | --- | --- | --- |
| Original-evidence tests (Python) | `tests/petz/test_*.py`, `tests/oddballz`, `tests/shared` | `python -m unittest discover -s tests -v` | That the original bytes are what the port's code assumes: routine bodies, call order, tables, resource layouts. With `PETZ_GAME_DIR` set they also read every installed breed, scene, animation and script. | That the port behaves like the original in play. |
| Component tests (Node) | `tests/petz/*.test.mjs`, `tests/shared/*.test.mjs`, `tests/oddballz/*.test.mjs` | `node --test <files>` | That one ported routine or module gives the original's results for the inputs of the test, often with fixture clocks, random values and host bindings. | Browser timers, real input, audio, storage and the two runtimes together. |
| Browser checks | `tests/petz/check_*.py`, `tests/oddballz/check_*.py`, `tests/shared/check_*.py` | `python -m tests.petz.check_<name>` against a local server | Behaviour of the real page in a real browser (Edge through Playwright unless a page says otherwise), usually on both runtimes (`main` and `worker`). | Other browsers and devices, unless the check names them. |
| Soaks | long runs of the real page | see [Soaks and long sessions](../petz/testing/soaks-and-long-sessions.md) | That nothing stops the game and memory stays bounded over many updates. | Fidelity of what the pets do during the run. |
| Hosted gates | `.github/workflows/` | on GitHub | That the asset-free source builds and its component list passes, that the image builds, serves and starts in a browser. | Anything about a machine other than the runner. |

A narrow passing test is not a general claim: the pages state for each result which kind of test produced it, on which
runtime and browser, and what it leaves open. A result stated with its run ("Edge on Windows") is a fact about that run.

## Running the tests

- Python needs `capstone`, `pefile` and, for browser checks, the pinned `playwright`. Node tests that build a pet spawn
  the project's Python (`PETZ_TEST_PYTHON`, else `.venv`). Run Node tests from the repository root.
- Tests that need original files read their location from the environment and skip with one sentence when it is
  missing; the names are in [environment names](../setup/environment.md). No original binary is committed as a fixture.
- The GitHub build reads its Node test list from `tests/petz/game-build-components.txt`; the Oddballz workflow sources
  `tests/oddballz/oddballz-playpen-ci.sh`. A test joins a list only after it passes without assets.
- Every browser a test launches goes through `tests/shared/browser_launch_guard.py`; see
  [Test environment](environment.md) for its switches, the WebAssembly build check and known pitfalls.
- Tests build their own pets with the port's adoption code (`tests/petz/build-test-pets.mjs`,
  `tests/petz/native-built-pet-fixture.js`); none depends on a saved pet file. A pet is described by role, species
  and sex.
- Decompiler output is a reading aid, not evidence. What the port relies on is pinned to the original bytes by the
  Python tests.

## What the per-area pages contain

Each page states, for its area, what is verified, by which test or check, on what, and with which limits. Reference
values that tests or other pages rely on (counts, hashes, addresses) are kept. Run-by-run logs are not.

## Pages

The checks of each game are in [Petz 5's testing](../petz/testing/README.md) and [Oddballz's testing](../oddballz/testing/README.md); this table lists the test environment and the checks of what both games share.

| Page | Contents |
| --- | --- |
| [Test environment](environment.md) | How to run the tests: the Python and Node set-up, the browser launch guard, the WebAssembly build check, the cat-pair gate and known pitfalls of the harness. |
| [Backup and restore checks](backup-and-restore.md) | The player backup and its restore, file transfers, the icons and the backup reminder. |
| [Crash and bug report checks](crash-and-bug-reports.md) | Crash-report storage and upload, the crash window and Help > Report a Bug. |
| [Local Files checks](local-files.md) | The Local Files window. |
| [Localization checks](localization.md) | The English catalog, resource labels and the Language preference. |
| [Picture and converted format checks](pictures-and-converted-formats.md) | JPEG XL picture packages, player pictures, shipped pictures, PNG handling and the converted forms of sounds and containers. |
