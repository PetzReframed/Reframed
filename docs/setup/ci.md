# Game builds and Mods validation

[Documentation](../README.md) | [Set-up and deployment](README.md)

The main game repository separates asset-free source checks from the trusted
production container build. **Build: Game build and release** runs source gates.
When the image is needed, it calls `game-container.yml` to build and validate a
private image with approved prepared runtime assets. Trusted runs publish that
image, build desktop installers, and [post unannounced changelog entries to Discord](#changelog-on-discord).
**Manual: Private original-assets smoke**
remains an optional independent manual deployment check. None deploys a public site.

## Workflow catalog

Workflows are grouped by role in Actions:

| Group | Workflow | File | Triggers | Role |
| --- | --- | --- | --- | --- |
| Build | **Build: Game build and release** | [game-build.yml](../../.github/workflows/game-build.yml) | PR, 8-hour schedule, `v*` tags, manual | Source unit tests, engine artifact, `pr-gate`, container validation/publish, desktop release, Discord changelog |
| Build | **Build: Game container** | [game-container.yml](../../.github/workflows/game-container.yml) | Reusable (`workflow_call`) | Container build, browser validation, pet picture renderer check, optional GHCR push |
| Build | **Build: Desktop installers** | [desktop-release.yml](../../.github/workflows/desktop-release.yml) | Reusable (`workflow_call`), manual | Export game payloads from a published image, build and smoke-test nine Tauri installers, publish GitHub Releases |
| Check | **Check: Browser tests** | [browser-tests.yml](../../.github/workflows/browser-tests.yml) | PR (path-filtered), manual | Asset-free browser checks (`fixtures`), Petz/Oddballz asset browser checks, manual stock Babyz house and Mods room checks |
| Check | **Check: Desktop tests** | [desktop-tests.yml](../../.github/workflows/desktop-tests.yml) | PR (path-filtered), manual | Desktop JS integration, AI Asset Editor bundle, patched GLib check, Linux Rust `cargo test` |
| Check | **Check: Windows compatibility** | [windows-tests.yml](../../.github/workflows/windows-tests.yml) | PR (path-filtered), manual | Windows ACM audio, font metrics and photo encoding checks |
| Check | **Check: Wiki** | [wiki.yml](../../.github/workflows/wiki.yml) | PR, `main` push, manual | Documentation link validation and GitHub Wiki publication |
| Manual | **Manual: Performance benchmarks** | [performance.yml](../../.github/workflows/performance.yml) | Manual, `verify/petz-room-performance` push | Petz room performance/ABBA/fixed-replay benchmarks and Oddballz Toy Shelf zoom/moving benchmarks |
| Manual | **Manual: Reviewed mod room** | [reviewed-mod-room.yml](../../.github/workflows/reviewed-mod-room.yml) | Manual (default branch) | Cross-repository check against a pinned `Reframed-Mods` commit |
| Manual | **Manual: Private original-assets smoke** | [game-runtime-private.yml](../../.github/workflows/game-runtime-private.yml) | Manual (default branch) | Optional self-hosted runner smoke check with local approved assets |

The source job first checks out the changelogs and the scripts that classify changes. Documentation-only PRs and scheduled runs with no unpublished image changes finish at that point. Other PRs expand the checkout for game checks. Tag pushes, manual runs, and scheduled runs with unpublished image changes also expand it so the engine artifact and release can be produced for the exact commit.

The [browser workflow](../../.github/workflows/browser-tests.yml) installs Chromium once for the generated Petz, Oddballz, Babyz and Mods scenarios. The default job checks out source and tests without game assets. A [manual Babyz run](../babyz/assets.md#check-the-rebuilt-house) uses a separate `babyz-rebuilt-house` job with the stock resource tree to check the rebuilt house on its own. A failed scenario leaves independent checks running and fails the job.

The [asset selector](../../tools/shared/browser_test_scope.py) reads both sides of a pull request diff. Changes to shared code and the asset tools run both integration jobs. Changes confined to one game's code select only its assets. A missing comparison runs both. The Petz job checks room files, weather, live switching and shutdown. The Oddballz job checks the original data, profile recovery and browser input with Chromium and WebKit.

The source job runs independent test groups after dependency installation. A failure blocks packaging while still reporting other groups. Python unit tests are listed by area in [shared](../../tests/shared/python-suites.txt), [Petz](../../tests/petz/python-suites.txt), [Oddballz](../../tests/oddballz/python-suites.txt) and [Babyz](../../tests/babyz/python-suites.txt) manifests loaded through `tools/shared/ci_unittest.py --manifest`. [Required suites](../../tests/shared/required-component-suites.txt) must each pass without skips or unfinished cases. [Mixed suites](../../tests/shared/component-suites.txt) can also compare against optional game files. The container job tests the built bundle with the File Manager, Rehome, picture and help readers before publishing.

The container job checks out the Petz and shared browser probes. Its Oddballz acceptance probe lives in `deploy/`. The source job checks that the container checkout covers the probes and their imported test helpers.

The [Petz](../../tests/petz/asset-suites.txt) and [Oddballz](../../tests/oddballz/asset-suites.txt)
checks run whole files after building each game's bundle. They use the converted
asset trees on the runner. Each listed file must report a passing case and
no skipped or unfinished cases. A skip in the source job alone tells you
which inputs were absent there. Check the asset job for the comparison result.

For example, the state-name check verifies the application packet against
the original executable's resource hashes. The Windows job compares decoded
audio samples with Windows ACM using both generated inputs and the tracked
recordings. These checks need no game installation. A direct comparison with
a different release or a captured play session still needs the corresponding
local reference. Keep installation files and private captures out of Git and
workflow artifacts.

During Petz runtime export, shared scene references are checked against one
hash per source payload. The exporter verifies the copied files against the
digests approved by the asset build before passing the tree to Docker. Each physical Oddballz bundle payload is hashed once at the source and once after copying, even when several entries share it.

The offline gzip and Brotli steps compress identical file contents once per
format. Each URL still has its own manifest entry and source integrity check.
A shared Brotli stream is copied once and decoded once during image verification.
A cached gzip member must decode to the current source bytes before reuse.

Desktop packaging uploads each game's static files as a separate Actions artifact. Web release verification uses the same filesystem metadata to check for links and validate file sizes, then hashes the bytes read. Each installer job checks out the native app, packaging tools and icon folders. Its game scripts come from the verified payload.
The Windows, macOS and Linux jobs download their game's artifact directly into
the Tauri payload directory and check for its entry page and runtime configuration
before compiling. The release job collects the installers after their launch checks. It submits missing files in one upload command, checks each remote digest, and publishes the draft only after all files match.
All three games share a Cargo registry download cache keyed by operating system, architecture and `desktop/Cargo.lock`. Each package job compiles against its own payload and verifies its installer.

Game Build runs the Babyz inventory, pose, resting prop, sound, save-reader, care-field and page-module tests with generated fixtures, alongside the JavaScript component suites, which include the Babyz storage and backup suites. Its installation comparisons of the resting props and of the feeding rules record a skip because the workflow has no `BABYZ_GAME_DIR`. The Babyz browser workflow prepares an authored Nursery and mounts it through the production HTTP handler. Its sparse checkout includes `web/shared/`, `web/vendor/` and the English language catalog, which the page's Back Up and Restore import, the tool that makes the page's gzip and brotli ([Compression](../babyz/README.md#compression)) and the FLAC choice with its Node bridge, and changes to them trigger it. It installs Ubuntu's `flac` package and sets `PETZ_FLAC_TOOLS` to its folder, so a page made from recordings carries them as FLAC ([the pages' sounds](../babyz/README.md#sounds-of-the-prepared-pages)). Before browser installation, it fetches the page, its hashed resources and the module files it lists and reopens a JavaScript-renamed save with the Python format reader. Chromium then exercises pickup and release, downloads a renamed copy through the Nursery form and opens that copy again under the production content security policy. It keeps the baby and a window across a reload, backs them up, restores the backup and refuses another game's backup ([Babyz browser storage](../babyz/storage.md#checks)). It also throws the Back Yard's balls, carries the Sponge and a food out of an authored food closet and follows the baby's voice ([authored browser checks](../babyz/README.md#authored-browser-checks)).

The source job checks additional Petz toy and clothing-texture imports with temporary asset trees. A generated toy exercises the PE resource reader, load identity records, whole-file checksum and malformed record counts. Import-plan tests cover duplicate data and reviewed identity collisions. Retail compatibility still needs the original asset.

The browser job checks Mods recovery with generated music packs and a temporary server store. The source job runs the complete Mods configuration module.

The source job runs the HTTP cache, compression negotiation and web release tests against synthetic inputs. Both container jobs require that result. Container acceptance checks the WebKit packet cache before packaging, then runs browser startup against the resulting image.

The Mods engine archive reads committed Git blobs from the web and server trees and the individual build files on its allowlist. Paths with identical contents share one Git read and retain separate archive entries. An authored Git repository tests this selection with duplicate blobs, an empty file, excluded resources and a dirty worktree.

Node reads browser sources as ES modules using `web/package.json`. Changes under `web/` trigger the browser workflow.

## Desktop installers

After a production Docker image passes its checks and publishes, the desktop workflow reads that exact image by
digest. It packages Petz, Oddballz and Babyz separately with Tauri 2. Each installer includes its game's browser code
and data. The desktop application serves those files on loopback and keeps saves in its own WebView profile.
The packaging tools run inside the published image with its filesystem read-only. A production release packages the browser code and game assets from that image. A verification run uses its game assets and builds the browser code, help pages and menus from the selected branch. The preparation job validates the shared web release once and writes all three game folders directly to a temporary output directory on the runner before uploading each archive.
After the export, the runner builds the [AI Asset Editor](../petz/interface/asset-editor.md) into the Petz payload with [the desktop build script](../../tools/shared/build_desktop_editor.mjs). The game image and the Oddballz and Babyz payloads do not contain that bundle.
Use the game's backup and restore controls to transfer saves from a browser.

The Petz payload includes its runtime settings, native application resources and Adoption Center locally. Shared Rehome listings and transfers use the desktop loopback API when the player enables sharing. The packager embeds no placeholder listings and requires no connection to the sharing service. Oddballz and Babyz packages omit the Petz Rehome settings.
The Babyz payload copies the verified stock house with its shared, vendor and desktop voice files and omits the desktop resources directory because Babyz keeps saves and photos in its WebView profile.
Crash and bug reports go the same way: the payload's runtime settings name no report server, and the desktop application forwards a report window's request for the chosen server's settings, and its Send, to the server chosen in Online Options (`desktop/src/reports.rs`, the public site by default), in Petz and Oddballz. The Petz package jobs run the forwarder's Rust tests (`desktop_reports_`) beside Rehome's (`desktop_rehoming_`).

To verify installer changes, run **Build: Desktop installers** from Actions, select the branch to test and enter a previously published image as `ghcr.io/petzreframed/reframed@sha256:<digest>`. This builds and opens all nine installers using that image's game data. The run keeps the installers as workflow artifacts and verifies each update package with its temporary signing key. **Build: Game build and release** publishes the production release.

| Platform | Installer for each game |
| --- | --- |
| Windows x64 | NSIS executable using WebView2 |
| macOS, Apple silicon and Intel | Universal application in a DMG |
| Debian and Ubuntu x64 | Debian package using WebKitGTK 4.1 |

All three games use the [Intel macOS runner](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
because GitHub repeatedly cancelled jobs waiting for an Apple silicon runner. The build targets both architectures.
The installer check verifies both slices with `lipo` and runs the packaged app on Intel.

Each native runner opens the packaged application before publication. The release job waits for all nine installers
and verifies their uploaded SHA-256 digests. A version-tag build uses the corresponding GitHub release. A main
build uses `desktop-<commit SHA>`. The workflow uses the repository's Actions token. The packages have no Windows
publisher signature or Apple Developer ID notarization. [Download desktop releases](https://github.com/PetzReframed/Reframed/releases)
Petz installers and update archives use the `Petz-Reframed` filename prefix. New releases do not publish
duplicate files under the former `Petz-5-Reframed` name.

### Desktop failure diagnostics

Compilation, installer creation and the installed application's smoke check are separate stages.
A smoke-check failure does not mean that Rust compilation failed. Keep the platform log and identify
the first failing stage before changing or repeating the build.

The pinned Tauri DMG script retries a busy detach but makes only one `hdiutil create` attempt.
The [disk-image wrapper](../../tools/shared/retry_hdiutil.py) retries only `create` failures that report
`Resource busy`, at most four attempts separated by 2, 4 and 8 seconds. Each invocation has a three-minute
deadline. A retry replaces a partial image from that operation. Other operations and errors retain their
normal failure behavior, and compilation is not repeated. The
[focused tests](../../tests/shared/test_hdiutil_retry.py) check the retry limit, error filtering and wrapper
arguments. They do not establish that macOS can build or mount the resulting image.
The upstream [pinned bundler script](https://github.com/tauri-apps/tauri/blob/tauri-cli-v2.12.6/crates/tauri-bundler/src/bundle/macos/dmg/bundle_dmg)
establishes the missing create retry. An operating-system `Resource busy` message does not identify
which process caused the contention.

On Linux, `SharedBuffer::tryCreateArrayBuffer Unable to create buffer` during startup means WebKit
failed to allocate an asset response buffer. The JPEG XL loader limits concurrent transfers using both
the compressed packet and its reconstructed file, which coexist during decoding. Counting only the
reconstructed size understates that working set. This budget excludes already resident assets and
codec scratch memory, so it is not a ceiling on the whole application's memory. The
[loader tests](../../tests/petz/native-application-loader.test.mjs) check admission with compressed
packets and unchanged concurrency for small plain files. Native Linux smoke checks remain necessary
to establish that the installed game starts under WebKitGTK.

### Desktop updates

Automatic checks default to on. The desktop app checks its game's feed once in the background at launch,
even with **Skip The Intro** selected. Turning off automatic checks stops that startup request.
**Help > Check for Updates** checks the saved server on demand, even with automatic checks off.
Both paths use the same verification and save steps. Only one check or installation can run at a time.
The default server is GitHub Releases. An offline game
starts normally. A newer native package version offers **Update** or **Later**. Choosing **Update** downloads the
package in the background and then offers **Restart** or **Later**. Choosing **Later** keeps the game running and
adds a **Restart** button to the menu bar so the player can install the update when ready. Choosing **Help > Check for Updates**
while a downloaded update is waiting offers **Restart** or **Later** again without downloading it again unless update settings
changed. Exiting the game normally does not install a deferred update. Choosing **Restart** saves the session directly without
opening the game's quit confirmation, installs the update, and restarts. A failed save keeps the downloaded update available
for another **Restart** attempt.
Windows runs the NSIS installer in quiet mode. macOS installs the universal application from the
update archive. Debian and Ubuntu use the Debian package installer. Approve an operating-system permission prompt
if one appears. Players on an older build that offers **Open release** must install the newer build manually once.
Older Petz builds that require the former package filename also need one manual installation of the current release.
The application's identifier and save origin stay the same after installation. Versions are compared as SemVer.
A tagged 1.x installation, for example, waits for a newer release than 1.x when main is publishing 0.x builds.
Desktop preparation validates the version before downloading game data and passes it to all nine packaging jobs.
Tag `v1.2.3-rc.1` produces package version `1.2.3-rc.1`. On main, run `65534` produces
`0.0.65534` and run `65535` produces `0.1.0`.

The desktop app reads the public release feed anonymously. When the feed is unavailable, the game starts normally and checks again on its next launch.

Installations with an embedded updater key verify the package signature. For an installation built without that key,
one-click updates require the default public GitHub Releases endpoint. The client checks the game-specific feed's
SHA-256 digest against the digest GitHub reports for that feed on its tagged release. Only then does it trust the
platform public key from the feed. Tauri uses that key to verify the downloaded package's signature before installation.

A custom update server is an HTTPS directory containing `petz-update.json`, `oddballz-update.json` or `babyz-update.json`. Clearing the field restores `https://github.com/PetzReframed/Reframed/releases/latest/download`. One-click installation from a mirror requires a client with the matching embedded public key and a signed update. The mirror can link to the original GitHub release artifact or host the correctly named package on its own origin.

To use a permanent signing key, generate and back up a Tauri updater key with `tauri signer generate`.
Set the repository Actions variable `DESKTOP_UPDATER_PUBLIC_KEY` to the generated public file's content, the
secret `DESKTOP_UPDATER_PRIVATE_KEY` to the contents of the private key file, and the optional secret
`DESKTOP_UPDATER_KEY_PASSWORD` to its password. Keep the private key outside source control. The public key is
embedded at build time. Keep using the same key for releases that must update these installations.
With both keys unset, the platform jobs generate temporary signing keys for the release, sign the Windows executable,
macOS universal application archive and Debian package, and pass the corresponding public keys to the per-game feeds.
The DMG remains available for first-time macOS installs.
If only one key is configured, release preparation stops before building the nine installers.
[Tauri updater signing and bundles](https://v2.tauri.app/plugin/updater/)

In each package job the installed application verifies the exact update payload against the package signing key
and its own version before it opens the game for the smoke test. The Debian executable also checks its native package type.
Tagged releases require the version in each game's update feed to match the tag, including any prerelease suffix.
The jobs then collect each signed installer or update archive and check the signature's key ID and version.
Publication stages all three feeds and all referenced artifacts on the release draft before publishing. The updater
verifies the package signature and signed version before installation. To verify the full upgrade,
start with an older installation of each game, publish a newer release, and check the prompt, installation,
restart and saved games on each native platform. Exercise both the signed path and the official GitHub digest path.

## Source build artifact

The held-form cancellation test synchronizes with actual cache-write entry and
uses timeout cleanup; its former fixed event-loop turn count failed on hosted
Linux. The 142-case loader/store component group passes locally on Node 24.22.3,
including a deliberately delayed checksum. This is a fixture correction, not a
hosted build result. See [evidence](../petz/testing/resource-lifetime.md#loader-cache-write-synchronization).
Oddballz player notes remain deferred until completion; its isolated web/asset
paths are exempt from note coverage, while shared chooser and Petz paths remain
gated. Component checks and incomplete integration remain in technical docs.

The import guard passes locally with both workflow commands.
It previously failed before importing anything because it required exactly one
command. Both committed SIMD/scalar WASM binaries also reproduce byte for byte;
13 focused kernel/loader tests pass, including the JavaScript fallback. These
checks do not establish a hosted workflow or Docker publication result.

[game-build.yml](../../.github/workflows/game-build.yml) runs on an eight-hour schedule on `main`, `v*` tag pushes, pull requests and manual dispatch. Merging a pull request to `main` does not immediately start publication. The Linux job uses Python 3.15 (the project's version, the same as the image's base) and the npm lockfile. Its Node version is the one the workflow file names. Before the Python gates it installs pinned `playwright==1.65.2` and `pefile==2024.8.26`. Diagnostic unit tests use the real Playwright error type, and source helpers import the PE parser without requiring original binaries. These source-only checks require neither an installed original game nor prepared game assets, and do not download or launch a browser. `tests.shared.test_asset_free_imports` reads every `python -m unittest` command in the workflow and loads its module, class and method selections in a fresh subprocess without executing the tests. Import failures remain fatal. The subprocess rejects reads of original game files and the exact `.env` basename, including attempted reads caught by imported code. It proves these restrictions before loading the workflow selections. The source job rebuilds both WASM variants and verifies their bytes against the committed binaries, checks the vendored fflate source and license, runs selected asset-independent unit tests, including music-pack storage, schema consistency, archive bounds and unchanged player backups, and compiles the optional release copy. When Docker checks are needed, the source job validates the Compose configuration. The container job builds and smoke-tests the asset-free `runtime` target before adding game assets. See [image scope](#image-checks-on-pull-requests-not-yet-run-on-github).

A hosted source gate exposed three failures, repaired locally:
`tests/petz/browser-photo-encoding.test.mjs` now runs its independent Windows
PowerShell/System.Drawing decoder only on Windows, while a new portable test
retains PNG/GIF DIB orientation, deterministic encoding, odd-stride,
full-palette and truecolour coverage on every platform. The Windows decoder
remains the independent pixel oracle; the portable case does not replace that
proof. `tests/petz/native-application-jxl.test.mjs` now waits for the observable
asynchronous event instead of assuming a fixed number of event-loop turns;
the focused JXL-related run passes 67 tests. Game Speed's early-timer clock
drift is fixed and its component tests pass 30 cases, including a deterministic
integer-delay regression and a real-timer elapsed-time budget (see
[Game speed](../petz/performance/presentation.md#game-speed)). The five affected suites then passed
104 tests, with no skips or failures, using portable Node 24.22.3 and the same
two-file concurrency in an asset-free Windows snapshot. The release compiler,
its current-build check and 19 release/changelog tests also passed.

The exact 408-file Node gate was attempted in that snapshot but reached its
20-minute limit under heavy host contention: 1,075 passing assertion lines,
four asset-dependent skips and no reported failures before termination. This
is incomplete validation, not a full gate pass. No test subprocesses remained.
These local results do not establish a successful Linux hosted gate, Docker
build or image publication.

A Node test joins that list only after it passes in a copy of what the job checks out (`web`, `petz`, `tools`, `tests`, `wasm`, `deploy`, `oddballz`, `.github` and the root files, with `node_modules`), without `resources/petz/`, `build/` or an original installation, with `PETZ_GAME_DIR` unset as in CI and every file read or import outside the copy refused. The whole list, at 84 files after `native-pig-rooting-natural-prepare.mjs`, ran there under Node 26 with 673 tests: 652 passed and 21 skipped (they need the original game), with no refused access. Tests that skip every case without the original game are left out of the list. Then `tests/petz/native-plan-ss-bring-prop.test.mjs` (9 tests) and `tests/petz/browser-picture-backup.test.mjs` (8) passed there the same way, with no refused access, and joined the list; the second took 350 s on a busy Windows machine, 327 of them in its case of 1,000 pictures, each packed as it is restored. Next `tests/petz/browser-intro-pages.test.mjs` (15 tests, the Welcome page's changelog, buttons and history box) passed there too and joined it (87 files). Then the four asset-free tests of the [pose drawing worker](../petz/engine/worker-runtime.md#pose-drawing-worker) (`tests/petz/browser-ballz-pose-link.test.mjs`, `tests/petz/browser-ballz-pose-drawer.test.mjs`, `tests/petz/browser-frame-presenter-poses.test.mjs` and `tests/petz/native-runtime-memory-replica-options.test.mjs`, 21 tests) passed there with no refused access and joined it, and the whole list as it then stood, 89 files, ran there with 730 tests: 709 passed and 21 skipped, with no refused access. The Python unit list is checked the same way, with an audit hook refusing file access outside the copy: its 50 modules ran 324 tests there, 316 passing and 8 skipped, once the synthetic web root of `tests.shared.test_production_image_inputs` also held the picture keeper's worker and the JPEG XL codec files that the release compiler now takes. On Windows its brotli step failed now and then (`EPERM` renaming a temporary file) because the fixture's four WebAssembly stubs are equal files and were written to one name at once; `tools/shared/http_brotli.mjs` now writes such a representation once. `tests.test_release_changelog` (8 tests, [changelog release](#dated-player-changelog)) joined the Python list: it passes in a copy holding only the script, the `tests` package, the two changelog files and the workflow files. A test of that list that provokes a failure on purpose takes the lines the failure writes (`assertLogs` for the server's warnings and errors, the standard output for a script's result line) and asserts them, so that the run prints its dots and what really failed: the catalog that cannot be materialized, the refused packet and help requests of `deploy.test_cache` and `deploy.test_http_compression`, the reports a folder refuses, the watchdog's result line and the Arabia diagnostics' fallback report. The 51 modules then ran 341 tests in one process on Windows with the assets present (334 passing, 7 skipped), printing nothing else but six progress lines of the Node brotli tool in `tests.shared.test_prepare_http_compression`; this was not run in the asset-free copy, and no hosted run is recorded. After the pose drawing worker, the voice delivery, the Picture Gallery and their test repairs, both lists as the workflow held them ran again in such a copy of the working tree, made twice (the second time with the pending changelog released in the copy, as the job's first step does): the Node list, 89 files after the prepare step, 730 tests, 709 passing and 21 skipped, in 140 s and 137 s under Node 26 on Windows; the Python list, its 51 modules in one process, 352 tests, 344 passing and 8 skipped, in 299 s and 363 s under Python 3.11. No access outside the copy was refused in either; the Python guard lets through the installed packages of the virtual environment, which stand for the workflow's `pip install`. No hosted run was made, and the workflow uses Node 24 and Python 3.12 on Linux. Every test file outside the two lists was also run alone in that copy with a 30 s limit, three at a time on a machine at full load. Of 1,698 other Node files, 1,352 pass there in under 10 s with no refused access, 83 pass but take longer, 139 skip every case, 123 fail (87 for the game's files, 27 for the sibling editor checkout, 9 for local scratch files), and one, `tests/petz/browser-frame-producer.test.mjs`, passes alone but failed once in a run with the others because it measures real time against a drawing budget. Of 1,182 other Python modules, 123 pass in under 10 s, 11 pass but take longer, 844 skip every case and 204 fail (174 for the game's files, 15 start a program from the checkout's own `.venv`, 9 import a sibling test file by its bare name, 1 needs a local scratch file, and 5 failed in the working tree with the game's files too). `tests.petz.test_assets_source` and `tests.petz.test_native_pet_food_selection` are among those that skip every case, so they would test nothing in the job. None was added to the workflow by that survey. Fitting is per file: the job has a 20-minute limit, a hosted runner runs one to three test files at a time, and the 1,352 Node files took about 6,070 s one after another on that machine. As a trial, in the copy only, the lists were lengthened by 303 of the fitting Node files (those that had gone stale unnoticed, the ones under 1 s and the other `browser-*` ones) and by the 123 Python modules: 392 Node files ran 2,801 tests, 2,749 passing and 52 skipped, in 184 s and 190 s four at a time, and 174 Python modules ran 1,672 tests, 1,117 passing and 555 skipped, in 307 s, with `tests.shared.test_asset_free_imports` passing for the longer list. `tests/petz/browser-voice-engine-store.test.mjs` (14 tests: the browser's store of the Voice Commands Engine and the voice controller, with a stand-in Cache Storage, server and worker) passed in such a copy with no refused access and joined the Node list; the Python modules its change touched that are on the list (`deploy.test_http_compression`, `deploy.test_compression`, `tests.shared.test_prepare_http_compression`, `tests.petz.test_runtime_assets`, `tests.petz.test_server_runtime_assets`, `tests.shared.test_production_image_inputs`, with `deploy.test_server`, `deploy.test_cache`, `deploy.test_web_releases`, `deploy.test_container_readiness` and `tests.shared.test_asset_free_imports`) ran 124 tests there, 122 passing and 2 skipped, with no refused access.

### What the two lists hold

The Node line runs `node --test --test-concurrency=2` over 404 files after the prepare step: two files at a time, whatever the runner's processors. The Python line runs 66 modules in one `python -m unittest`. The job's sparse checkout also takes `oddballz`, the Oddballz package. The lists grew in three steps:

1. First, by the tests the survey showed to cost next to nothing (8 Node files and 5 Python modules, below).
2. Then by the 296 Node files the survey's trial had held for time (`browser-*` tests and tests under 1 s), with `--test-concurrency=2` added to the Node line, and by the four Oddballz modules `tests.oddballz.test_oddballz_installshield`, `tests.oddballz.test_oddballz_ne`, `tests.oddballz.test_oddballz_formats` and `tests.oddballz.test_oddballz_assets_pipeline`, with `oddballz` added to the sparse checkout. `tests.oddballz.test_oddballz_assets_pipeline` now also holds two tests of the extra eggs that were downloads.
3. Last, by 5 Node files and 5 Python modules: `tests/shared/game-chooser.test.mjs`, `tests/oddballz/oddballz-shell.test.mjs`, `tests/oddballz/oddballz-playpen.test.mjs` (5 of its 16 tests skip without the Oddballz bundle), `tests/petz/browser-local-files-reopen.test.mjs` and `tests/petz/browser-frame-producer-pose-worker.test.mjs` (its waits no longer depend on real time); `tests.shared.test_game_chooser`, `tests.oddballz.test_oddballz_bundle` (its one asset-free case, a folder that is not an asset tree refused; its five others need `resources/oddballz/` and skip), `tests.oddballz.test_oddballz_site_icons` (its comparison with the asset tree skips), `tests.oddballz.test_oddballz_cabinet` (synthetic cabinets only) and `tests.shared.test_publish_changelog_discord` (the [Discord announcement](#changelog-on-discord)).

`tests.petz.test_world_services_baseline` then joined the Python list (66 modules). It runs `tools/petz/world_services.py`, which reads every `web/*.js` and lists each name a module reachable from `app.js` requires and no game module defines, and compares that with the reviewed baseline `tools/petz/world_services_baseline.json` (653 entries): a new such name, a module newly requiring a reviewed one, an entry whose name or requester is gone, or an entry without a review fails the test. How to update the baseline after a change is in [Host services no host provides](../petz/testing/petz-photo.md#host-services-no-host-provides). Proof, in an asset-free copy of the working tree made with the same copying script (no `resources/petz/`, `build/`, `local/` or installation; `PETZ_*` unset but `PETZ_CRASH_REPORTS_ENABLED=false`; every file access outside the copy refused) under Python 3.11.9 on a busy Windows machine: its 6 tests passed in 43 s with no refused access; in that copy, a request for a new name added to a module and a request removed from another made `python tools/petz/world_services.py` report `new: ...` and `gone: ...` and exit 1. The module alone took 15 s in the working tree.

Four asset-free Oddballz tests then joined the Node list: `tests/oddballz/oddballz-ballz.test.mjs`, `tests/oddballz/oddballz-shape.test.mjs`, `tests/oddballz/oddballz-draw.test.mjs` and `tests/oddballz/oddballz-raster.test.mjs`. They import only `web/oddballz/` and four `web/native-raw-*.js` modules; their cases that read the Oddballz asset tree skip without it ("no resources/oddballz/ tree"). Each ran alone in an asset-free copy of the working tree made with the same copying script (the pending changelog released in the copy, its workflow file byte for byte the repository's, `PETZ_*` unset but `PETZ_CRASH_REPORTS_ENABLED=false`, every file access outside the copy refused) under Node 26.13.1: 33 tests, 24 passing and 9 skipped, 0.2 to 5.9 s a file, no refused access. In a fresh copy that also took `oddballz`, as the job's sparse checkout does, both lists then ran as the job runs them: the prepare step and one `node --test --test-concurrency=2` over the 404 Node files, 2,929 tests, 2,861 passing and 68 skipped, in 326 s, at most 3.1 GB of memory; the 66 Python modules in one process, 477 tests, 461 passing and 16 skipped, in 295 s, `tests.shared.test_asset_free_imports` and `tests.petz.test_world_services_baseline` among them. No access outside the copy was refused. A copy without `oddballz` fails the six Oddballz modules and the import test.

`tests/oddballz/oddballz-welcome-page.test.mjs` (Oddballz's Welcome page and its own changelog address)
was added to `tests/shared/component-suites.txt`. It needs no assets: it reads `web/` only. It was written without
being run, like the edits made with it to `tests.shared.test_changelog`, `tests.shared.test_publish_changelog_discord`,
`tests.shared.test_game_chooser` and `deploy.test_check_oddballz_image`; a local run and a hosted run are still to be made.
The announcement job's sparse checkout gained `web/oddballz/content` for Oddballz's dated files.

**Oddballz: the egg packs went and Firefox came (written without being run; no hosted run yet).**

- Every Oddballz bundle the workflows build holds all thirteen eggs: `python -m tools.oddballz.assets bundle --include-food`
  has no `--install-egg` any more (`game-container.yml`, `game-runtime-private.yml`), and
  `deploy.check_oddballz_image` has no `--expect-optional-eggs`: it requires all thirteen eggs, each in its tray slot,
  hatchable and with its voice, and refuses a manifest that still has a `downloads` list.
- The Oddballz browser test hatches all six added eggs with `--include-food`. The retail checks run
  `oddballz-egg-pack-removal.test.mjs` to verify that no separate egg packs are required.
- The enabled-image probe verifies the Oddballz routes, compression, manifest and served resource hashes once.
  Chromium and Firefox then each start the game and hatch Walret against the same running container.
  Each browser has its own three-minute process timeout and evidence folder under `/out/oddballz-<browser>`.
  Both run even if the first browser fails. Both must pass before the workflow restarts the image with the chooser disabled.
- **Expect the first hosted run to fail there.** Oddballz has never been started in Firefox by any check, and the
  live site shows "The playpen could not be drawn." in Firefox. The step exists to say why. What it prints on a
  failure, and why nothing is uploaded, is in [Oddballz](../oddballz/README.md), "Browsers". The check's 85-second deadline
  and the 3-minute limit were kept: Petz 5's recorded Firefox starts are 26 to 50 seconds, and no measurement of an
  Oddballz start in Firefox exists to justify more. If the first run fails on time alone, raise the deadline from
  that run's evidence.
- `tests.shared.test_production_image_inputs` pins the Firefox line between the Chromium line and the disabled-mode
  check, and the absence of both removed flags; `deploy.test_check_oddballz_image` covers the option, the launch
  selection and the failure report. None of these ran.

The first additions (step 1 above):

- Node, 8 files: the seven tests of the port's own windows and transports that had gone stale unnoticed (`tests/petz/browser-language-transport-reset.test.mjs`, `browser-photo-format-transport`, `browser-mobile-arrows`, `browser-music-box-integration`, `browser-runtime-failure-entry`, `browser-crash-dialog`, `browser-picture-gallery-two-tabs`) and `tests/petz/native-script-sprite-attachment.test.mjs`.
- Python, 5 modules: `tests.petz.test_native_application_bundle`, `tests.petz.test_native_application_bundle_equivalence`, `tests.petz.test_native_application_bundle_ranges` (it starts `node`, which the job sets up before this step), `tests.petz.test_native_application_nursery_resources`, and `tests.oddballz.test_oddballz_checkout_bytes`, which, like `tests.petz.test_asset_checkout_bytes`, makes its own repositories in a temporary folder and reads only the root `.gitattributes`, so the depth of the job's checkout does not matter to it.

Proof of those, in asset-free copies of the working tree made as above (no `resources/petz/`, `resources/oddballz/`, `build/`, `oddballz/` or installation; `PETZ_*` unset but `PETZ_CRASH_REPORTS_ENABLED=false`; the pending changelog released in the copy; file access outside the copy refused), under Node 26.13.1 and Python 3.11.9 on a Windows machine busy with other work: the Node list ran twice as the job runs it (the prepare step, then one `node --test`) in a copy whose workflow file is byte for byte the repository's: 790 tests, 769 passing and 21 skipped, in 100 s and 94 s; one file at a time (`--test-concurrency=1`) it took 337 s. The Python list ran in three copies, in one `python -m unittest` each: 375 tests, 366 passing and 9 skipped, in 565 s, 344 s and 378 s. No access outside a copy was refused in any run, and the only installed packages a process loaded were Playwright and pefile with what they bring, which the workflow installs. `tests.shared.test_asset_free_imports`, `tests.shared.test_production_image_inputs` and `tests.test_release_changelog` are the tests that read the workflow file; they pass in the copies and in the working tree with the lists as they are. `tests.petz.test_native_application_bundle` took 52 s the first time it ran in a new copy and 4 to 12 s afterwards, and it prints eight lines of the server's refusals among the dots: it does not yet take those lines as the other tests of the list do.

The 296 Node files of the second step had passed with the list in a trial of the longer list: 394 files ran 2,827 tests, 2,775 passing and 52 skipped, three times eleven at a time and once one at a time (855 s), with no refused access; the four Oddballz modules passed in a copy with `oddballz` added (42 tests, 1 to 9 s a module, no refused access). They were held for time at first: `node --test` starts one file fewer at a time than the machine has processors, the repository is not public (its origin refuses a read without credentials), the standard hosted Linux runner of such a repository has two processors, and one file at a time the gate step would have taken 20 to 24 minutes at that machine's speed against the job's limit of 20; `--test-concurrency=2` runs two at a time on any runner.

Proof of the third step's additions and of the lists as they then stood, in a fresh asset-free copy of the working tree made the same way but with `oddballz` (no `resources/petz/`, `resources/oddballz/`, `build/`, `local/` or installation; `PETZ_*` unset but `PETZ_CRASH_REPORTS_ENABLED=false`; the pending changelog released in the copy, as the job's first step does, then `--check`; every file access outside the copy refused), under Node 26.13.1 and Python 3.11.9 on a Windows machine busy with other work. Each new file or module ran alone first, with no failure and no refused access. Then both lists ran as the job runs them, the copy's workflow file being byte for byte what the repository's now is: the Node list, the prepare step and one `node --test --test-concurrency=2` over the 399 files, 2,883 tests, 2,826 passing and 57 skipped, in 327 s, at most 3.1 GB of memory for the two files at a time (the first run of the whole list at two at a time); the Python list, its 65 modules in one process, 470 tests, 455 passing and 15 skipped, in 351 s, `tests.shared.test_asset_free_imports` passing for that list. No test's access outside the copy was refused. Together about 11 minutes at that machine's speed, against the job's limit of 20; the hosted runner's time for the step has not been measured.

What stays outside the lists, and why:

- **`tests/petz/browser-frame-producer.test.mjs`** passes alone but failed once in a run with the others: it measures real time against a drawing budget.
- **`tests/petz/browser-ballz-pose-replica-changes-original.test.mjs`** and **`tests/petz/native-cleanup-mouse-held-toy-original.test.mjs`** skip every case without the game's files, and `tests.oddballz.test_oddballz_tree` its one case without the Oddballz tree.
- **The third Node block of the survey (1,049 files) and its other 119 Python modules**, for the time they take, as above.

Limits of this proof: no hosted run was made; the workflow uses Node 24 and Python 3.12 on Linux, and a search of the added tests and of `web/*.js` and `web/oddballz/*.js` for the newer JavaScript calls known (`Uint8Array.fromBase64`, `toBase64`, `toHex`, `Math.sumPrecise`, `Iterator.concat`, `getOrInsert`, `Temporal`) found none, which is not a proof. No YAML parser was at hand: the edited workflow was checked structurally (the night's list edit kept its 191 lines and their line ends, two lines changed, each by names appended inside the step's literal block) and by the tests that read it. The workflow names files that must be committed with it; when the lists were extended, these were not yet tracked: the `oddballz/` package, `server/shared/game_chooser.py` and `web/oddballz/` that the Oddballz and chooser tests import, `tools/shared/publish_changelog_discord.py` and `.github/workflows/changelog-discord.yml`, the Node tests `tests/petz/browser-voice-engine-store.test.mjs`, `tests/petz/browser-picture-gallery-two-tabs.test.mjs`, `tests/shared/game-chooser.test.mjs`, `tests/oddballz/oddballz-shell.test.mjs`, `tests/oddballz/oddballz-playpen.test.mjs`, `tests/petz/browser-local-files-reopen.test.mjs` and `tests/petz/browser-frame-producer-pose-worker.test.mjs`, and the Python tests `tests/oddballz/test_oddballz_checkout_bytes.py`, `tests/oddballz/test_oddballz_installshield.py`, `tests/oddballz/test_oddballz_ne.py`, `tests/oddballz/test_oddballz_formats.py`, `tests/oddballz/test_oddballz_assets_pipeline.py`, `tests/shared/test_game_chooser.py`, `tests/oddballz/test_oddballz_bundle.py`, `tests/oddballz/test_oddballz_site_icons.py`, `tests/oddballz/test_oddballz_cabinet.py`, `tests/shared/test_publish_changelog_discord.py` and `tests/petz/test_world_services_baseline.py`, with `tools/petz/world_services.py` and `tools/petz/world_services_baseline.json`.

The artifact contains the canonical checked runtime, not the optional transformed release copy. It includes Python server code, browser modules and catalogs, WASM, required build inputs, Docker configuration, the `.env.example` template and notices. Original resources, imported application bundles, player files, local configuration and test fixtures are excluded. The original assets remain necessary to run the game: the production container build adds an approved runtime export through a named build context; source/engine artifacts remain asset-free.

Trusted scheduled, tag and manual runs upload `game-build-<full-source-commit>` containing:

- `game-build-contract.json`: versioned engine identity, validation capabilities and artifact size/hash.
- `petz5reframed-engine.zip`: engine files with an internal `engine-files.json` inventory of their paths, sizes and SHA-256 hashes.

The ZIP is built from committed Git blobs, with sorted names, fixed timestamps and permissions, and uncompressed entries for byte reproducibility across compression-library versions. Uncommitted edits do not enter the archive. A fresh output directory is required:

```sh
python tools/shared/build_game_artifact.py --out build/game-artifact
```

Pull-request jobs have no private assets or secrets and do not publish a trusted engine artifact. Checkout credentials are not persisted. Changelog processing never pushes commits. Action dependencies are pinned to immutable commits. The workflow summary records the source commit, workflow run ID and SHA-256 of `game-build-contract.json`; use those values when connecting the Mods repository. An artifact hash proves the selected bytes, so obtain the expected hash and commit from a trusted build rather than from a submitted pack.

## Dated player changelog

Dated JSON files under `web/content/changelog/` (`YYYY-MM-DD-pr-<number>.json` for pull requests and existing `YYYY-MM-DD.json` history) are the only changelog source of Petz 5.
The date is in the filename, and each file holds typed player-facing
changes. See [the format](deployment-settings.md#changelog-on-the-welcome-page).
The server groups files by calendar date (existing `YYYY-MM-DD.json` entries first, then pull request files in ascending numeric PR order) and serves the combined list newest date first at `/content/changelog.json`, without
writing a combined file.

**Each game has its own changelog.** Oddballz's dated files live in
`web/oddballz/content/changelog/` (`YYYY-MM-DD.json` and `YYYY-MM-DD-pr-<number>.json`), in the same form, combined at
`/oddballz/content/changelog.json` (answered only with the game chooser on, as the
Oddballz page is). `server/shared/changelog.py` names both folders and addresses
(`GAME_FOLDERS`, `GAME_ROUTES`). Petz 5's files and address did not move. Each game's
Welcome page shows its own history only. Oddballz's dated files are the one part of
`web/oddballz/` without a route of their own: they are served combined. The engine artifact and production image contain the
same committed dated files. Workflows never rewrite notes, clear a pending file,
or push changelog commits. No write access to repository contents is required.

`python -m tools.shared.check_changelog` validates both games' folders (`--directory`
validates one folder only): all dates, pull request numbers, JSON structure, required
messages, allowed types, duplicate keys, duplicate pull request numbers and duplicate lines within the same date. Messages
are limited to 1,000 characters. Missing or malformed sources fail the build.
The source workflow also passes `--event "$GITHUB_EVENT_PATH"`: on pull requests, any newly added changelog file must include that pull request's number (`YYYY-MM-DD-pr-<number>.json`), or the check fails. Push and pull-request
diffs that change Petz or shared player-facing files under `web/` or `resources/` produce a notice if a dated Petz entry (matching the pull request's number on pull requests) is missing. Oddballz changes are exempt while its release notes are deferred. The source checkout fetches commit history with blob filtering, so this
check can compare the event's base and head without downloading the asset blobs.
The changelog check compares only `web/` and `resources/`. A pull request uses its merge base, so player changes made independently on main cannot trigger a notice on a documentation PR. A push compares its before and after commits. Changed paths use `git diff --name-status --no-renames`; the message comes directly
from `git cat-file commit HEAD_SHA`, after the commit headers. `git show -s` is not
safe for this check: Git 2.56 can still run rename detection for added/deleted files
and lazily fetch their blobs, which fails after checkout removes authentication.
Direct object reading avoids that diff machinery and preserves the existing
`Changelog: none - <reason>` check. Checkout credentials remain unpersisted.

The regression uses a tiny local `blob:none` clone with missing file contents and
an unavailable remote. It reproduces the former `git show -s` failure, then checks
push and PR events, the internal-only trailer, unchanged missing-object inventory
and a Git trace containing no fetch. This is local Git behavior, not a hosted CI run.

A push that changes a guarded path without a dated note is not refused: the check prints a `No changelog note` notice in the run and passes. It still fails on a malformed changelog file.

Only changes a player can see or use belong in these files. Tests, CI, Docker,
server logging and refactoring belong in technical documentation. An internal-only
change to a guarded path can explain the exception in the head commit message:

```text
Changelog: none - Internal refactor; gameplay and the interface are unchanged.
```

This is a path-based completeness check, not a substitute for reviewing the text.
Documentation, test, server and workflow-only changes do not require player notes.
Manual builds and the container workflow validate the source files without a diff.

## Changelog on Discord

`announce-changelog` is the final job of `game-build.yml`, after the source gates,
production image publication and the desktop installer release succeed. A failed
desktop build therefore holds the announcement back. It runs for successful scheduled, manual and
tagged production builds. PR builds never publish an image and cannot announce.
There is no separate Discord dry-run workflow. Announcement jobs share a concurrency
group so receipt checks and posting do not race across branches or tags.

Repository settings under Settings > Secrets and variables > Actions:

- Secret `CHANGELOG_DISCORD_WEBHOOK`: the regular Discord webhook URL, without
  `/github` or `/slack`. A missing or invalid secret fails the announcement job
  visibly and marks no entry delivered.
- Variable `GAME_PUBLIC_URL` (optional): the full game URL linked from card titles.

Production announces Petz 5 releases on Discord. Oddballz publication is deferred until the game is complete. Its existing dated entries and delivery records belong to the Oddballz history.

`tools/shared/publish_changelog_discord.py` reads the dated notes from the image's source
commit. With no delivery receipts, it posts the full existing history, oldest date
first. Each card is titled `Petz Reframed YYYY-MM-DD`, with its summary and typed
marks (🆕 add, 🐛 fix, ⚒️ tweak, ❌ remove). Mentions are disabled. Later builds post
only unrecorded `(date, type, message)` entries, including additions to an existing
date. A changed message is a distinct entry. Only the first titled card in
each message links to the game. Discord hides later cards with the same URL.

**Delivery record.** A successful or skipped workflow step is not evidence that a
message was sent. Discord must return a message ID from a request using
[`wait=true`](https://github.com/discord/discord-api-docs/blob/main/developers/resources/webhook.mdx).
Each confirmation writes the message ID, UTC timestamp, source commit, run ID and
exact entries to `changelog-delivery-receipt.json`. The always-run upload step keeps
this cumulative file as `changelog-delivery-receipt-<run-id>-<attempt>`, including
when a later message fails. Subsequent attempts resume from those confirmed entries.
Builds with nothing new carry the existing record forward without sending messages.

The script reads receipt artifacts through the
[GitHub Actions API](https://docs.github.com/en/rest/actions/artifacts) with
`contents: read` and `actions: read`. Only receipts from this repository's
`game-build.yml` push, scheduled and manual runs are accepted; PR/fork and other-workflow artifacts
are ignored. GitHub authentication is removed when a signed artifact download
redirects to another host. Archive size and contents are checked; files are read
in memory without extraction. No repository branch or changelog file is written.

Receipt artifacts have 90-day retention, refreshed whenever a build carries the
record forward. Keep a downloaded copy before deleting build artifacts or taking
a long break from builds. An expired receipt, malformed tracking, or a successful
receipt-upload step whose artifact is missing stops posting rather than resetting
known history. Lookup is bounded to 1,000 recent artifacts and, when no receipt is
found, 100 recent build runs. Deleting all receipts and the corresponding build
history removes the evidence used to distinguish an initial run from lost tracking.

Messages stay within Discord's embed limits: 4,096 characters per description,
6,000 per message and 10 embeds, counted conservatively in UTF-16 units. HTTP 429
responses retry at most five times with waits capped at 30 seconds. Other failures
stop the job. A response lost after Discord accepts a message, or failure to save
or upload its receipt, can leave delivery uncertain; inspect the channel and the
run's confirmed IDs before retrying in those cases.

Focused tests use fake network responses for full-history backfill, confirmed IDs,
same-day additions, reruns, partial failures, missing secrets, invalid or missing
receipts, untrusted artifacts and bounded retries. They do not establish actual
Discord delivery or a successful hosted build.

## Image checks on pull requests (not yet run on GitHub)

Changes reach `main` through pull requests. When a pull request changes an image input or check, it builds the
production image and tries it in browsers. A trusted run builds and tests its own image before publishing.
The updated scope rules still need verification on GitHub.

**Jobs of `game-build.yml`.**

| Job | Runs when | Token |
|---|---|---|
| `source` | on every supported event except a draft pull request | `contents: read` |
| `image` | after `source`, when a pull request needs image checks or a manual run uses a branch that cannot publish | `contents: read`, no secrets |
| `publish` | after `source`, for a scheduled default-branch run with unpublished image changes, a version tag, or a manual run on a trusted ref | `contents: read`, `packages: write` |
| `pr-gate` | on every pull request ready for review, including when an earlier job fails, is cancelled or is skipped | `checks: read` |
| `announce-changelog` | after a successful `publish` and `desktop-release` | `contents: read`, `actions: read` |

`image` and `publish` both call the reusable `game-container.yml`, with `publish: false` and `publish: true`; in any one
run at most one of them executes. The called workflow has one job, `prepared`: it builds the image and runs every check
on it, and only then, in the same job on the same runner, pushes it. So the image `main` publishes is the image that
job checked, as before; nothing is rebuilt and nothing travels between jobs (the prepared assets are never an artifact).

**Three locks keep a pull request from publishing**, each enough alone:

1. The caller: `image` passes `publish: false` and grants `contents: read` only. The called workflow asks for no token
   rights itself, so it has the calling job's and never more; it reads no secret (`github.token` in the publishing step).
2. The called workflow decides again: its `PUBLISH` value is true only for `inputs.publish` on an event that is not
   `pull_request` and on a scheduled run, the default branch or a `v` tag. The two publishing steps (select the packages and channel;
   log in, tag and push the checked images) have `if: env.PUBLISH == 'true'`, and the first still refuses
   any other ref in its own shell test. No other step logs in to a registry, pushes, calls the packages API or reads a
   token.
3. The token: for pull requests from forks and from Dependabot GitHub gives a read-only token and no secrets, whatever
   a workflow file asks for.

The publishing step has no status function, so the implied `success()` still requires every check before it.
`packages: write` occurs once in all workflow files, on `publish`. The publication's concurrency group
(`approved-original-assets-runtime`, never cancelled) moved from the called workflow to that job; a pull request's jobs
belong to the run's own group (`game-source-<ref>`), so a new commit on the pull request cancels the earlier run.
No workflow uses `pull_request_target` or `workflow_run`. `tests.shared.test_production_image_inputs` and
`deploy.test_browser` pin all of this as text of the workflow files; they do not show what GitHub does with them.

A pull request runs the workflow files as the pull request has them. From a fork or from Dependabot that gains
nothing (lock 3). Someone with write access to the repository could change them in a branch, as they could add any
other workflow there; the maintainer is the only such person. With a second one, the push belongs behind a GitHub
environment limited to `main` and `v*` tags.

**When Docker runs.** The source step `tools/shared/pr_image_scope.py` sets the scope for the asset-free Docker
Compose check in `source` and for the `image` and `publish` jobs. The container job builds the standalone runtime and runs its server entry point offline. It then supplies the prepared assets and builds the production image on the same runner, using the same commit and BuildKit cache for the shared runtime layers. Source tests still run for test or code changes when Docker is skipped. A PR limited to the root README or Markdown under `docs/` runs the changelog check and reports the merge gate.
Keeping the scope within the workflow lets `pr-gate` report on every pull request ready for review.

For a pull request the step compares the merge base with the head (`<base sha>...<head sha>`). For a branch push
it compares the before and after trees from the event (`<before sha>..<after sha>`), including all commits in the
push. For a scheduled run on `main`, it finds the newest `desktop-<sha>` release tag merged into `HEAD` and compares
that published commit with `HEAD` (`<published sha>..HEAD`). When `HEAD` is already published or only unrelated files
changed since that tag, the scheduled run skips tests, packaging and publication. The checkout fetches full history
and tags with blob filtering (`fetch-depth: 0`, `fetch-tags: true`, `filter: blob:none`). Git lists changed
paths without rename detection, so a file move contributes both paths. A successful empty comparison skips Docker.
Manual runs, version tags and unavailable or invalid comparisons require Docker checks. Docker is also needed when
at least one changed path falls outside these exceptions.

- Unit tests under `deploy/test_*.py` run in the source job. Changes to those suites or files under `tests/` trigger Docker only when an image check uses them. The scope check follows imports under both `deploy/` and `tests/`, starting from the scripts and modules named in `game-container.yml`. For JavaScript probes it follows literal local imports, CommonJS file and index helpers, and fixture URLs relative to the module. A changed or deleted fixture reached through these references triggers Docker.
- `.github/dependabot.yml`, `.gitignore`, `.env.example`, `AGENTS.md`, `README.md`, `start.ps1`.
- A file under `docs/` or `.github/wiki/`. Both are outside the image's build context.
- The offline Babyz Nursery preview and its pose, materials, inventory, picture frame and page-module helpers under `tools/babyz/`. Their Python and Node tests run on PRs. The image scope names the individual files, so adding a Babyz runtime or packaging tool triggers image checks.
- `browser-tests.yml`, `desktop-tests.yml`, `game-runtime-private.yml`, `performance.yml`,
  `reviewed-mod-room.yml`, `wiki.yml` and `windows-tests.yml` under `.github/workflows/`.

Other changes require Docker checks. This includes `web/`, `server/`, `deploy/`, `tools/`, `resources/`, `wasm/`,
`Dockerfile`, `.dockerignore`, `.gitattributes`, `compose.yaml`, `package.json`, `package-lock.json`, `LICENSE`,
`game-build.yml`, `game-container.yml`, and any new root file or workflow outside the exceptions.

**The required check is `pr-gate`**, and only it. Its first step is green when `source` succeeded and `image` either
succeeded or was skipped because the scope step answered no. A failed, cancelled or unexpectedly skipped `image` makes
it red. Its second step reads every other check of the pull request's head commit from the checks API every 30 seconds.
It reports the pending checks, elapsed time and current limit every five minutes. The limit is 70 minutes unless
the only pending check is CodeQL's `Analyze (javascript-typescript)`. In that case the gate can wait up to 355 minutes
from the start of polling, leaving five minutes before the [hosted job limit](https://docs.github.com/en/actions/reference/limits).
The gate fails as soon as any completed check has a result other than success, skipped or neutral.
That covers browser checks, platform tests, the wiki and code scanning.
Those workflows have path filters, so they do not report on every pull request and cannot be required checks
themselves. Without the second step a pull request set to merge automatically merged as soon as `pr-gate` passed,
with another workflow's check still red.

When a failed check of another workflow is run again and passes,
run `pr-gate` again too, or push a new commit. The check list holds the latest run of each check, so the new result
counts.

Set the `main` branch rule after the first run, when the check name appears in GitHub's list. Require a pull request
and the `pr-gate` status check. Allow branches behind `main` to avoid restarting the other runs after each merged
Dependabot pull request. Every image-changing `main` run checks the image before it pushes. Require no approvals
with one maintainer, and disable force pushes and deletion. Checks of workflows with path filters must not be
required in the rule. The gate covers them.

**Python version.** The image's base (`FROM python:<version>` in the `Dockerfile`) and every workflow's
`python-version` must be the same version; `tests.shared.test_production_image_inputs` fails and names each file with
its version when they differ. Dependabot can raise the base image but not the workflows' value, so such a pull request
is red until the workflows are changed in it by hand (as when Dependabot moved the image alone to 3.15).

For a pull request that changes the image, verify that the engine and container checks pass and that registry login and publication stay skipped. Manual runs and version tags produce the engine archive and publish after container checks pass. Scheduled runs skip both when nothing image-affecting changed since the last published release. An image change on the default branch must pass container checks before publication.

## Publishing the app image

After source checks pass, `game-build.yml` calls the reusable
[game-container.yml](../../.github/workflows/game-container.yml)
with `publish: true` for scheduled default-branch runs with unpublished image changes, `vX.Y.Z` release tags (optionally with a
prerelease suffix), and manual runs on trusted refs. An image-changing pull request calls it with `publish: false`.
See [image checks on pull requests](#image-checks-on-pull-requests-not-yet-run-on-github). The production build runs on
GitHub-hosted `ubuntu-24.04`. Its checkout includes the tracked `resources/petz/` directory: the named asset tree and the voice
files (which the image does not take: [Voice files](docker.md#voice-files)). Before the export the job builds the runtime files from the tree into a temporary asset directory
(`python -m tools.petz.assets build --out DIR`): the application bundle, the help and font packets, the voice
vocabulary and the bunny sounds' notice, from the game's files the build makes in memory ([asset layout](../formats/asset-layout.md)). Normal publication
requires no self-hosted runner, protected asset environment or
`PETZ_APPROVED_ASSETS_DIR`. Source-only PR gates remain asset-free.

Imported files must retain their exact manifest bytes across Git commits and
checkouts, even when Git recognizes them as text. Line-ending normalization can
change a source file's SHA-256 without a visible content change. Validation must
check committed blobs and a fresh checkout with `python -m tools.petz.assets build`, which checks every module,
resource and plain file against its `module.json` and `index.json` record;
a passing Windows working tree with restored CRLF bytes does not establish that
the Linux checkout contains the same bytes. Asset attributes must disable text
normalization for `resources/petz/**`, and any previously normalized blobs must be
restored from verified source bytes rather than changing manifest hashes to
accept the altered files.

The host asset tools use Node's built-in modules and the codecs in the checkout. The source job installs the npm toolchain for WASM verification, and Docker installs it in the web build stage.

The workflow builds the runtime files from those tracked assets (`tools.petz.assets build`, which writes the bundle's
byte files that hold pictures only as their JPEG XL forms and checks each one by rebuilding it in Node,
[JPEG XL pictures](../formats/jpeg-xl-pictures.md#shipped-pictures)), exports the minimal runtime inventory, prepares native
packet and help-packet gzip and brotli (`tools.shared.prepare_http_compression --kind bundle` and `--kind help`,
both `--brotli node`: Node's zlib makes the brotli files, about a quarter of an hour for the whole
bundle on a runner; the job's time limit is 90 minutes) and supplies the `runtime_assets` named Docker context containing
`resources/petz/` and `http-compression/`; neither holds a plain copy of a byte file with pictures. Nothing is kept between
runs, so every file is compressed again each time. The default Docker target includes these
files. Its intermediate `runtime` target remains asset-free for source CI only.
Actual image validation checks public HTTP behavior, including query-preserving redirects to `/petz/`, and Chromium MAIN/WORKER gameplay
and Firefox WORKER gameplay with public Close before publication. The publisher installs
both browsers through the pinned Playwright package; `deploy/check_browser.py --browser firefox`
selects Firefox, while Chromium remains the default. A Firefox startup failure blocks publication.
The Ubuntu browser runner installs and starts PulseAudio, creates the stereo
`petz_ci_output` null sink at 48 kHz, selects it as the default, and checks the
server connection before browser acceptance. This supplies the browser's OS audio
output; it adds no audio service to the game image or production deployment.
[Mozilla documents that headless AudioContexts stay suspended without an audio server](https://github.com/mozilla-firefox/firefox/blob/main/dom/media/docs/SpeechRecognition.md);
[PulseAudio's null sink](https://wiki.freedesktop.org/www/Software/PulseAudio/Documentation/User/Modules/#module-null-sink)
processes audio on the system clock without physical speakers. Setup failures fail
the job. The game must still reach actual running audio through its public Start
button, complete gameplay checks and close cleanly; no runtime or autoplay bypass
is used. Startup timeout diagnostics include the phase and public Start result.
Checker unit tests cover setup ordering and preserved failure evidence; those
checks do not replace the Linux image's required browser acceptance run.
The Licence check waits for its asynchronously loaded
content rather than treating modal visibility as content readiness. Failure
cleanup dismisses the Licence modal through its public OK button before
File > Exit; missing content and incomplete shutdown still fail acceptance. Browser-check failures print a bounded original traceback, failure stage and
compact session snapshot before temporary evidence is removed. The exit status
and required acceptance checks remain unchanged. Container readiness checks fail promptly
for stopped or unhealthy processes and print state, exit status, health-probe
output and the last 80 container log lines before cleanup; environment variables
are excluded from inspection. No prepared assets, player data, container
exports or runtime logs are uploaded as Actions artifacts.

The workflow publishes the game to `ghcr.io/petzreframed/reframed` with the repository's
`GITHUB_TOKEN` and `packages: write` permission. It also publishes the
[pet picture renderer](#the-pet-picture-renderer-image).

Every published image receives `sha-<full-source-commit>-assets-<descriptor-hash>`;
default-branch builds also receive `main`, while release builds receive their
version tag. There is no `latest` tag. Use the registry digest in the workflow
summary to pin exact image bytes. Publishing is serialized and does not change
DNS, Nginx or a running site.

The workflow pushes both source tags and checks their digests before it updates the
renderer channel and then the game channel. The registry updates these separately.
GHCR can accept more layers on each push and still report a missing blob. For that
error the job retries the same checked image and tag after delays of 5, 15, 30 and
60 seconds. Other errors stop the job immediately.

The first push creates a missing package. For an existing package, grant this repository write access
under **Manage Actions access**. The workflow preserves each package's visibility.

Byte-preservation checks must cover the committed asset inventory and fresh
checkout, not just the local source files. A successful Docker build, publication
and deployment of this image remain unverified. The previously deployed image still requires its asset mount until
the new image is published and deployed; remove that mount during rollout so it
does not hide the included files. See [deployment commands](docker.md#published-image).

## The pet picture renderer image

`game-container.yml` also builds the Dockerfile's `pet-picture` target, the rehoming bot's
[pet picture renderer](../petz/interface/pet-picture-renderer.md) ([its image](docker.md#the-pet-picture-renderer)),
and checks it in the same job:

- After the standalone runtime, before the assets are built: the image builds, its user is `10001:10001`, it holds no
  `resources/`, `assets/`, `server/` or `build/` folder, and without `BUNDLE_URL` the service stops with the sentence
  that names it.
- After the browser checks of the production image, against that running container: the job builds a male cat and a
  male dog by role (`tests/petz/build-test-pets.mjs`, with the asset build's Python), lays their files out as the
  rehoming store keeps its pets and starts the renderer as it is deployed (a read-only root, no capabilities, the store
  read only, the pictures on a volume of their own), its `BUNDLE_URL` the production container's bundle. It waits for
  both pets' `set.json`; a `.failed` file or an ended service stops the wait and fails the step. It requires a
  heartbeat at most 30 seconds old (the bot gives up on one of two minutes), stops the service with SIGTERM and
  requires exit code 0, prints the service's log, then checks each `set.json` against the form the bot reads
  (`service.mjs` `contractValid`), every file it names by its size and bytes, the PNG signature with its first chunk
  and the GIF signature, and the skeleton's default clip first.

The workflow publishes `ghcr.io/petzreframed/reframed-pet-picture` with the same tags as the game.
Before tagging it, the workflow checks that its local image ID matches the renderer that drew the test pets.
The job summary gives the digest for each image. Use the same release tag for both when deploying the bot.

The asset-free tests of the renderer, `tests/petz/pet-picture-render.test.mjs` and
`tests/petz/pet-picture-service.test.mjs`, are in `tests/shared/required-component-suites.txt`: the source job runs
them and requires every test in them to pass, none skipped. `tests/petz/pet-picture-original.test.mjs` needs the asset
tree and the project Python and runs in no workflow. None of the workflow's steps for the renderer, its image or its
publication has run on GitHub yet.

## Versioned engine and prepared assets

The normal Docker build compiles the four browser entrypoints with locked
esbuild/Acorn dependencies, audits their imports and publishes a hashed release
inventory. The web build stage (Node) makes brotli sidecars of those final files and decodes each one back
(`tools/shared/http_brotli.mjs`); a separate Python build stage prepares deterministic gzip sidecars and lists both.
Before the final image takes the supplied bundle's sidecars, a Node stage decodes every brotli file of the
context and compares it with its raw file. Source gates cover loader retries/cache corruption,
release integrity/retention, representation-specific ETags, prepared runtime
inventory and Docker input boundaries. No original installation is needed by
these gates. The trusted container workflow additionally supplies prepared
runtime assets and packet gzip and brotli; they are included in the single production image.

Docker/GitHub execution remains a separate acceptance boundary from local
Python/Node and browser tests. See [local image preparation](docker.md#optional-local-image-build).

## Connecting the Mods repository

The [Mods repository](https://github.com/PetzReframed/Reframed-Mods) has a manually dispatched engine check. Supply the trusted main-game workflow run ID, full source commit and contract SHA-256, together with the reviewed pack manifest. If the game repository is private, its existing `ENGINE_ARTIFACT_READ_TOKEN` remains the narrowly scoped credential for downloading the engine ZIP in the trusted manual workflow; never provide it to pull-request code. This is separate from container access. To let the Mods repository pull a private GHCR image using its own `GITHUB_TOKEN`, grant that repository **Read** under the package's **Manage Actions access** settings; no new shared secret is needed for that package access.

The consumer verifies the exact contract, repository, commit, API version, ZIP size and SHA-256 before considering the pack. Contract version 1 uses `engineVersion: git-<commit>` and `assetApi: 1`. This API version describes the validation interface, not implemented runtime adapters.

The current contract declares `supportedAssetTypes: []` and `validationStatus: no-runtime-adapters`. A pack may pass structural validation while the engine check reports unsupported with a nonzero result. That is the expected current outcome: neither valid JSON nor a matching engine hash establishes that a toy can be constructed, a music track registered, or assets safely saved and restored. Runtime compatibility gates will be added with the corresponding game adapters.

A local producer-to-storage integration separately exercises the Mods release
producer's exact committed-source output against the browser archive validator
and real IndexedDB. It checks the flat release tuple, exact member readback,
same-size archive tamper rejection and release-ID binding. This uses an authored
synthetic PCM fixture and explicitly trusted local metadata; it is not a hosted
workflow, publication, remote-origin trust or native music playback result.
See [the storage verification scope](../petz/testing/music-box-and-mods.md#music-pack-storage-component).

## Approved-assets deployment check

[game-runtime-private.yml](../../.github/workflows/game-runtime-private.yml) is an optional independent smoke check, not a prerequisite for normal production publication. It is manual-only and restricted to the repository's default branch. It uses the `original-assets-validation` environment and a dedicated runner labelled `self-hosted`, `linux`, and `petz-original-assets`. The Oddballz bundle needs Node.js when it is built (it packs its PCM sounds through `tools/petz/bundle_formats.mjs`; [Oddballz, the bundle](../oddballz/formats-and-bundle.md#the-bundle)), so this workflow sets up Node 26 before its export step instead of only for the packed-breed check; `game-container.yml` and `browser-tests.yml` already set Node up before they build the bundle. No hosted run has built the bundle this way yet.

Configure required reviewers for that environment, keep this runner isolated from untrusted pull requests, and set `PETZ_APPROVED_ASSETS_DIR` to an absolute path containing an asset directory built with `python -m tools.petz.assets build --out DIR`. The workflow rejects empty or newline-containing paths and requires both the build record (`build.json`) and native application directory; a directory built by an older build (with `source/`, without `voice-vocabulary.json`) must be built again, since the export now copies the vocabulary and the bunny sounds' notice from it. The job exports runtime-only assets, prepares packet gzip, and builds the default production image through Compose `additional_contexts` with the same `runtime_assets` named context. Compose does not bind-mount the original asset directory.

The workflow serializes approved-assets runs with the `approved-original-assets-runtime` concurrency group and does not cancel a running check. Each run uses an isolated Compose project and port 18080. The HTTP check verifies readiness, isolation headers, both WASM endpoints, a content-addressed resource payload, and rejection of private/research routes.

A test-only override enables synthetic text reports in a dedicated `reports_ci` volume with attachments disabled. `deploy/check_report_persistence.py` verifies the exact project and volume before uploading, checks the app runs as UID 10001, recreates only that app, and requires the saved report's bytes to remain unchanged. Distinct later submissions must hit both byte and file quotas. Existing report data is rejected; the check does not use a production report volume.

The `browser_acceptance` input defaults to true. A fresh environment installs Playwright 1.65.2 and Chromium, then `deploy/check_browser.py` checks WORKER and MAIN against one captured build ID. Each must start, continue for 60 ordinary updates, open Licence and exit through the public menu with zero native owners. Page errors, failed resource responses, test-route requests and cleanup failures fail the check. Setting this input false retains the HTTP and report-storage gates but skips browser acceptance. These bounded checks do not establish complete gameplay or Mods compatibility.

Prepare the trusted Linux runner with Python's `venv` support, Docker Compose 2.24 or newer, Buildx with named-context and Linux AMD64 support, and Chromium's operating-system dependencies. Install those dependencies during runner provisioning with the pinned Playwright environment's `python -m playwright install-deps chromium`; the workflow does not invoke sudo or install system packages. The test override makes startup and Exit controls available without modifying a deployment's `.env`.

Cleanup removes this run's containers and named volumes; the approved source bundle is untouched. No asset bundle, player data, container export, screenshot or runtime log is uploaded.

## Code scanning

GitHub runs CodeQL through its default setup. Check the JavaScript analysis job for the commit under review.
CodeQL can classify scripts as minified and skip them, so a successful scan alone does not establish coverage for
every file.

A line that says `Evaluation done` identifies a query that finished. The next result can take hours to appear.
In [one successful incremental scan](https://github.com/PetzReframed/Reframed/actions/runs/51055899154/job/157639529380),
87 of 89 queries finished in about 16 minutes. The last two, `PrototypePollutingAssignment` and
`UnvalidatedDynamicMethodCall`, took about 240 and 343 minutes respectively. Their evaluations overlapped.
The longer wait in `pr-gate` lets CodeQL report its result without changing which queries run.

Earlier scans timed out on the prototype-polluting assignment and unvalidated dynamic method call queries when
analysing [the browser runtime](../../web/petz/browser-native-application.js). Both queries completed in
[the hosted analysis with CodeQL 2.27.7](https://github.com/PetzReframed/Reframed/actions/runs/50395419404/job/155484025791).
Check whether the job computed diff ranges before comparing timings. With
[280 changed files](https://github.com/PetzReframed/Reframed/actions/runs/50416006236/job/155554085164),
the scan used incremental analysis. With
[304 changed files](https://github.com/PetzReframed/Reframed/actions/runs/50417756461/job/155560063160),
the action reported a 300-file limit and fell back to a full scan. Both
extracted the browser runtime and ran the same 89 queries. The last two
queries accounted for most of the extra time in the full scan.

## Verification limits

The asset-byte audit checked 623 source/native manifest entries and identified
nine source files altered by Git CRLF normalization. Restoring their original
bytes preserves the existing manifest hashes; `resources/petz/** -text` prevents further
normalization, while `resources/petz/** -whitespace` suppresses inappropriate text
whitespace checks. An isolated clone reproduced the original `Petz5.cnt` export
failure using a fresh checkout with `core.autocrlf=false` and `core.eol=lf`.
After staging the attribute and byte corrections in that temporary repository,
a fresh checkout passed the real runtime export with 77 files, including the
Vosk dictionary. Synthetic coverage checks four add/checkout configurations;
the targeted run had 16 passes and one Windows symlink-permission skip across
17 tests. This verifies Git checkout and export behavior, not a successful
Docker build, registry publication or hosted deployment.

Local validation passed all 119 Python artifact/configuration/report/deployment/watchdog, import-checkpoint, Back Yard Leaf, natural Pig classification and controlled Arabia/South Seas regressions, and 176 JavaScript localization, music-controller, mod-storage/archive/active-selection/planner, recovered music enumeration/PCM, Leaf/Pig/Arabia observer, paused-Close and runtime-ownership tests (zero skips). Ownership suites cover host-gift argument forwarding, canonical retained-row lifetime, heap-backed BallState assignment, ScriptSprite clone/restore and consumed GoalToken arguments. Observer tests cover all six original Arabia gift selections, reject mismatched gift names and indices, and verify exact checkpoint restoration and local diagnostic serialization. Separate MAIN and WORKER checks verify all six controlled Arabia gifts’ retirement, refresh and zero-owner Close; a separate controlled ScarabA WORKER episode verifies the native offer and public pickup, while MAIN selected the original departure branch and remains incomplete for delivery. All seven controlled South Seas gifts also pass attachment, public room exit, exact checkpoint restoration and zero-owner Close in both runtimes; both consumed GoalToken arguments have reference-ring regressions. Natural gift frequency, other gift deliveries and completed autonomous host departure remain unverified. The Python gate uses the workflow setting `PETZ_CRASH_REPORTS_ENABLED=false`. The artifact tests cover deterministic output, exact inventory hashes, excluded private/original paths, missing-source and deployment-entrypoint rejection, and committed bytes remaining independent of a dirty worktree. A cross-repository synthetic integration also passed: the actual game producer generated a contract accepted by the Mods consumer, a synthetic music pack remained explicitly unsupported at runtime, and a same-size tampered engine archive was rejected. Hosted CI exposed a missing Playwright package. A clean Windows Python 3.11 environment reproduced that import failure; after installing only `playwright==1.63.0`, the exact Python test command passed all 105 tests with no skips, without downloading a browser. The updated workflow passed YAML parsing, syntax checks for 22 shell and three Python blocks, and eight actual tag-selection cases. A subsequent stale release-transform guard was corrected to match the current pointer-slot reader and preserve getter/setter pointer membership and cached-layout behavior. The complete local gate then passed 114 Python and 176 JavaScript tests with no skips, including nine release-build Python tests. The final expanded setter observation separately passed focused storage parity, and deliberately restoring the old lookup was rejected for both getter and setter paths. The exact release build and current-source check also passed; these results do not establish whole-game lockstep or a hosted build. The hosted environment uses Linux and Python 3.12; its corrected run remains unverified. These checks validate the workflow configuration without running Docker or publishing an image; earlier proxy-topology evidence remains separate. Hosted publication and full Docker startup still require execution in their intended environment; these local checks do not claim an image was published or a container deployment started.

GitHub documents [checkout options](https://github.com/actions/checkout), [immutable uploaded artifacts and digests](https://github.com/actions/upload-artifact), and [workflow security hardening](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions).

The local-folder deployment extension passes five production logging tests:
real bounded rotation and reopen, console output, invalid settings and unwritable
paths, privacy-safe loopback HTTP logging, and startup failure logging/cleanup.
The complete local gate including these tests passed 119 Python and 176
JavaScript tests with no skips. Both Compose files and workflow scripts passed
offline parsing; host bind permissions and container startup still require a
Docker host. Default named storage is retained; the local-folder override is
packaged with the engine artifact.

## Local component checks and hosted acceptance

Keep full source suites, asset encoding/builds, Docker builds and native-game
browser acceptance on the CI runner or a dedicated test machine. Development
checks use one small component group at a time, run serially, never two at once,
with CPU/memory caps and an owned-process deadline. Preserve failure evidence;
do not increase limits or retry a heavy job when the machine is under pressure.
A focused pass establishes that component's result, not publication readiness.
A hosted passing build applies to its exact commit, not later uncommitted changes.

## The tree's FLAC sounds and CI (not yet run on GitHub)

The asset tree holds its PCM sounds as `.flac` files ([asset layout](../formats/asset-layout.md#sounds)). No job needs the
reference `flac` program and none installs it: the publisher's build decodes the tree's streams with the project's
decoder through Node (`tools/petz/sound_flac.mjs`), which the Docker build stage already has for the pictures, and
the bundle ships those streams. `resources/petz/** -text` in `.gitattributes` covers the `.flac` files. The source
gates stay asset-free: `tools/petz/assets/sounds_flac.py` reads nothing at import time.

The source job runs `HeaderTests` and `TreeFormTests` from `tests/petz/test_assets_sounds_flac.py` through
`tests.petz.authored_fixtures`. Both classes use generated WAV samples. The tree tests use Node and the project's
encoder to round-trip the samples through FLAC. A skipped required fixture fails the job.

The local comparisons cover additional inputs. `ReferenceEncoderTests` uses the encoder in `PETZ_FLAC_TOOLS`.
`CommittedTreeTests` decodes the FLAC sounds in `resources/petz`, and `tests/petz/formats-assets-roundtrip.test.mjs`
reads the stored streams through their asset records.

## Petz desktop window

The installed Petz app starts with a 1024 × 742 client area and expands for widescreen rooms within the monitor's
available work area. Classic mode scales and centers the original framed view. Widescreen mode reveals more of
the room before shrinking its center to fit smaller windows. Touch controls use the touch layout while displayed.
The installer smoke check waits for advancing gameplay and the complete wide backdrop, then verifies the frame's
size and centering against the active layout. Its regression checks cover Classic scaling, cropped and scaled wide
rooms, and rejection of misplaced or oversized frames. Native packaging and visual acceptance run on the platform runners.

## Dependency versions

Versions were read from the registries themselves (GitHub tags, PyPI, npm, the Microsoft and Docker registries, nodejs.org). The hosted workflow had not run with them when this was written.

| Dependency | Was | Now | Note |
| --- | --- | --- | --- |
| `actions/checkout` | v6.1.0 | v7.0.1 | pinned by commit; v7 refuses fork checkouts on `pull_request_target`/`workflow_run`, which no workflow here uses |
| `actions/setup-node` | v6.5.0 | v7.1.0 | pinned by commit |
| `actions/setup-python` | v6.3.0 | v7.1.0 | pinned by commit; the removed `pip-install` input was not used |
| `actions/upload-artifact` | v4 | v7.0.2 | pinned by commit; v5 to v7 moved to Node.js 24 and ESM |
| Playwright (Python package and test image) | 1.63.0 | 1.65.2 | the image tag and digest are changed together with the package |
| Node.js in workflows | 24 | 26 | 26 is the current LTS; the Node suites were run locally on 26.13.1 |
| Node.js in the Docker build stage | `node:22-bookworm-slim` | `node:26-bookworm-slim` | build stage only; nothing of Node is in the published image |
| fflate (vendored) | 0.8.2 | 0.8.3 | the photo, backup, archive and mod tests give the same bytes |
| acorn, esbuild, AssemblyScript, pefile, @jsquash/jxl | | unchanged | already the newest release |
| Python | 3.12 | 3.15 (image base by Dependabot PR #2; workflows, the image check's expected text and the licence page followed) | Not run locally: this PC has Python 3.11. Proven only by hosted runs. |

## November 2026 hosted timing samples

The November 2026 rehoming and desktop packaging changes provide baselines for image-producing runs. Wall time includes queueing. Summed job time includes parallel jobs and uses unweighted runner seconds.

| Run | Wall time | Summed job time | Source | Container |
| --- | ---: | ---: | ---: | ---: |
| [Rehoming PR 11](https://github.com/PetzReframed/Reframed/actions/runs/45911388558) | 22m 34s | 22m 24s | 7m 59s | 14m 21s |
| [PR 13](https://github.com/PetzReframed/Reframed/actions/runs/45915843981) | 25m 05s | 24m 56s | 9m 59s | 14m 53s |
| [Main at 72ce2735](https://github.com/PetzReframed/Reframed/actions/runs/45915886422) | 53m 31s | 63m 07s | 11m 26s | 16m 13s |

The retail Oddballz interaction and profile step took 192–258 seconds over three runs before batching (median 223 seconds) and 130–202 seconds over three runs after batching (median 162 seconds). The runs used different commits and runners. [Earlier run](https://github.com/PetzReframed/Reframed/actions/runs/45911388370) · [Batched run](https://github.com/PetzReframed/Reframed/actions/runs/46010826187) · [Workflow measurement issue](https://github.com/PetzReframed/Reframed/issues/29)

## Bugs

- [Discord could hide later dates in an announcement](bugs/port/discord-changelog-embeds.md)
