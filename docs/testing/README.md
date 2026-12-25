# Testing and fidelity validation

[Documentation](../README.md)

The project checks the port against original game files, tests individual routines and exercises gameplay in a browser. Run the commands below from the repository root.

## Kinds of test

| Kind | Where | Run | What it checks | Limits |
| --- | --- | --- | --- | --- |
| Original-evidence tests (Python) | `tests/petz/test_*.py`, `tests/oddballz`, `tests/babyz`, `tests/shared` | `python -m unittest discover -s tests -v` | Compare assumptions about routine bodies, call order, tables and resource layouts against the original bytes. With `PETZ_GAME_DIR` (or `ODDBALLZ_DISK_DIR` / `BABYZ_GAME_DIR`) set, tests also read installed resources. | Gameplay requires separate checks. |
| Component tests (Node) | `tests/petz/*.test.mjs`, `tests/oddballz/*.test.mjs`, `tests/babyz/*.test.mjs`, `tests/shared/*.test.mjs` | `node --test <files>` | Compare a routine’s results with the original for specific inputs. Tests often supply the clock, random values and host bindings. | Browser timers, real input, audio, storage and runtime integration require browser checks. |
| Browser checks | `tests/petz/check_*.py`, `tests/oddballz/check_*.py`, `tests/babyz/check_*.py`, `tests/shared/check_*.py` | For example, `python -m tests.petz.check_<name>` against a local server | Exercise the game page in Edge or Chromium through Playwright unless the check specifies another browser. Most Petz checks cover both the `main` and `worker` runtimes. | Results apply to the browsers, devices and runtimes exercised. |
| Soaks | Long browser sessions | See [Soaks and long sessions](../petz/testing/soaks-and-long-sessions.md) | Check that the game keeps running and memory stays bounded over many updates. | Individual pet behaviours need their own fidelity checks. |
| Hosted gates | `.github/workflows/` | GitHub Actions | Build the asset-free source, run the selected component tests, build the image, serve it and start the game in a browser. | Results apply to the runner used for the build. |

## Running the tests

- Install `capstone` and `pefile` for the Python tests and the pinned `playwright` version for browser checks. Node tests that build pets use the Python interpreter from `PETZ_TEST_PYTHON`, falling back to the project’s `.venv`.
- Tests that read original files skip when the variable for the installation path is missing. The repository keeps original binaries out of its test fixtures. See [environment variables](../setup/environment.md).
- The source build runs [generated fixtures](../../tests/shared/required-component-suites.txt) without skips and [component suites](../../tests/shared/component-suites.txt) with optional asset comparisons. The [browser tests](../../.github/workflows/browser-tests.yml) run selected comparisons with the tracked assets. See [GitHub component checks](environment.md#github-component-checks).
- Browser checks launch through `tests/shared/browser_launch_guard.py`. For launch options, the WebAssembly build check and harness troubleshooting, see [Test environment](environment.md).
- Tests create their own pets through the port’s adoption code in `tests/petz/build-test-pets.mjs` and `tests/petz/native-built-pet-fixture.js`. They identify each pet by role, species and sex.
- Use decompiler output to interpret a routine. Python tests verify the instructions and data the port relies on against the original bytes.

## What the per-area pages contain

Each page identifies the check, the behaviour it verifies, the runtime or browser it used and any gaps in coverage. It also records counts, hashes and addresses used by tests or other pages.

## Pages

The table covers shared systems. For checks specific to a game, see [Petz 5 testing](../petz/testing/README.md), [Oddballz testing](../oddballz/testing/README.md) and [Babyz testing](../babyz/testing/README.md).

| Page | Contents |
| --- | --- |
| [Test environment](environment.md) | Python and Node setup, browser launch options, WebAssembly build checks, the cat-pair check and harness troubleshooting. |
| [Install-free PR tests](fixture-migration.md) | Authored asset-free PR fixtures, required component suites and local retail comparisons across the three games. |
| [Game chooser tests](game-chooser.md) | Server routing, `/games/` chooser cards, desktop download links, cross-game storage isolation and browser checks. |
| [Backup and restore checks](backup-and-restore.md) | Player backups, restoration, file transfers, files for another game, icons, backup reminders, and storage failures and recovery. |
| [Crash and bug report checks](crash-and-bug-reports.md) | Crash-report storage and upload, the crash window and Help > Report a Bug. |
| [Local Files checks](local-files.md) | The Local Files window. |
| [Localization checks](localization.md) | The English catalog, resource labels and the Language preference. |
| [Picture and converted format checks](pictures-and-converted-formats.md) | JPEG XL packages, player and shipped pictures, PNG handling and converted sound and container formats. |
