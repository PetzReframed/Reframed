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
| Check | **Check: Browser tests** | [browser-tests.yml](../../.github/workflows/browser-tests.yml) | PR (path-filtered), manual | Section-scoped asset-free browser checks (`fixtures`), Petz/Oddballz asset browser checks, manual stock Babyz house and Mods room checks |
| Check | **Check: Desktop tests** | [desktop-tests.yml](../../.github/workflows/desktop-tests.yml) | PR (path-filtered), manual | Section-scoped desktop JS/AI Asset Editor tests and bundle, patched GLib check, Linux Rust `cargo test` |
| Check | **Check: Windows compatibility** | [windows-tests.yml](../../.github/workflows/windows-tests.yml) | PR (path-filtered), manual | Windows ACM audio, font metrics and photo encoding checks |
| Check | **Check: Wiki** | [wiki.yml](../../.github/workflows/wiki.yml) | PR (path-filtered), `main` push, manual | Documentation link validation and GitHub Wiki publication |
| Manual | **Manual: Performance benchmarks** | [performance.yml](../../.github/workflows/performance.yml) | Manual, `verify/petz-room-performance` push | Petz room performance/ABBA/fixed-replay benchmarks and Oddballz Toy Shelf zoom/moving benchmarks |
| Manual | **Manual: Reviewed mod room** | [reviewed-mod-room.yml](../../.github/workflows/reviewed-mod-room.yml) | Manual (default branch) | Cross-repository check against a pinned `Reframed-Mods` commit |
| Manual | **Manual: Private original-assets smoke** | [game-runtime-private.yml](../../.github/workflows/game-runtime-private.yml) | Manual (default branch) | Optional self-hosted runner smoke check with local approved assets |

The source job first checks out the changelogs, Compose file and the scripts that classify changes. PRs limited to documentation, wiki tooling, repository metadata, resources outside the source checkout, or Rust/editor desktop files outside the source checkout skip the engine checkout and source unit tests; scheduled runs with no unpublished image or release changes finish at the same point. Other PRs expand the checkout and run only the affected unit test sections (shared, Petz, Oddballz, Babyz, WASM verification, vendored fflate verification, release compilation and engine packaging). Tag pushes, manual runs, and scheduled runs with unpublished changes expand the checkout and run every check so the engine artifact and release are verified in full for the exact commit.

The [browser workflow](../../.github/workflows/browser-tests.yml) uses [the browser selector](../../tools/shared/browser_test_scope.py) to choose both which authored fixture slices run in `fixtures` (Petz, shared chooser/storage, Babyz Nursery, Oddballz Playpen) and which converted-asset jobs (`petz`, `oddballz`) run for a pull request. Resource-only or editor-only PRs skip `fixtures` entirely when no authored browser check is affected. Changes confined to one game's code run only that game's browser checks, while changes to shared runtime, server or asset tools run every affected suite. A missing comparison runs all suites. A [manual Babyz run](../babyz/assets.md#check-the-rebuilt-house) uses a separate `babyz-rebuilt-house` job with the stock resource tree to check the rebuilt house on its own. A failed scenario leaves independent checks running and fails the job.

The [desktop workflow](../../.github/workflows/desktop-tests.yml) uses [the desktop selector](../../tools/shared/desktop_test_scope.py) to run only the JS AI Asset Editor tests and bundle on editor-only PRs and only the patched GLib and Linux Rust `cargo test` checks on Rust/Tauri-only PRs. Both run on shared desktop changes or manual dispatch. The [Windows compatibility workflow](../../.github/workflows/windows-tests.yml) checks out `web/content/ui-en.json` for runtime imports without triggering on UI copy changes alone. The [wiki workflow](../../.github/workflows/wiki.yml) triggers on PRs changing `docs/`, `.github/wiki/` or `wiki.yml`, and the source job validates documentation links whenever a PR deletes or renames tracked files without touching documentation.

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

Game Build runs the Babyz inventory, pose, resting prop, sound, save-reader, care-field and page-module tests with generated fixtures, alongside the JavaScript component suites, which include the Babyz storage and backup suites. Its installation comparisons of the resting props and of the feeding rules record a skip because the workflow has no `BABYZ_GAME_DIR`. The Babyz browser workflow prepares an authored Nursery and mounts it through the production HTTP handler. Its sparse checkout includes `web/shared/`, `web/vendor/` and the English language catalog, which the page's Back Up and Restore import, the tool that makes the page's gzip and brotli ([Compression](../babyz/prepared-pages.md#compression)) and the FLAC choice with its Node bridge, and changes to them trigger it. It installs Ubuntu's `flac` package and sets `PETZ_FLAC_TOOLS` to its folder, so a page made from recordings carries them as FLAC ([the pages' sounds](../babyz/prepared-pages.md#sounds-of-the-prepared-pages)). Before browser installation, it fetches the page, its hashed resources and the module files it lists and reopens a JavaScript-renamed save with the Python format reader. Chromium then exercises pickup and release, downloads a renamed copy through the Nursery form and opens that copy again under the production content security policy. It keeps the baby and a window across a reload, backs them up, restores the backup and refuses another game's backup ([Babyz browser storage](../babyz/storage.md#checks)). It also throws the Back Yard's balls, carries the Sponge and a food out of an authored food closet and follows the baby's voice ([authored browser checks](../babyz/testing/authored-browser-checks.md)).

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
**Help > Check for Updates** (in Petz and Oddballz) or **Options > Check for Updates** (in Babyz) checks the saved server on demand, even with automatic checks off.
Both paths use the same verification and save steps. Only one check or installation can run at a time.
The default server is GitHub Releases. An offline game
starts normally. A newer native package version offers **Update** or **Later**. Choosing **Update** downloads the
package in the background and then offers **Restart** or **Later**. Choosing **Later** keeps the game running and
adds a **Restart** button to the menu bar so the player can install the update when ready. Choosing **Check for Updates**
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

[game-build.yml](../../.github/workflows/game-build.yml) runs on an eight-hour schedule on `main`, `v*` tag pushes, pull requests and manual dispatch. Merging a pull request to `main` does not immediately start publication. The Linux job uses Python 3.15 (the project's version, the same as the image's base) and the npm lockfile. Its Node version is the one the workflow file names. Before the Python gates it installs pinned `playwright==1.65.2` and `pefile==2024.8.26`. Diagnostic unit tests use the real Playwright error type, and source helpers import the PE parser without requiring original binaries. These source-only checks require neither an installed original game nor prepared game assets, and do not download or launch a browser. `tests.shared.test_asset_free_imports` reads every `python -m unittest` command in the workflow and loads its module, class and method selections in a fresh subprocess without executing the tests. Import failures remain fatal. The subprocess rejects reads of original game files and the exact `.env` basename, including attempted reads caught by imported code. It proves these restrictions before loading the workflow selections. The source job rebuilds both WASM variants and verifies their bytes against the committed binaries, checks the vendored fflate source and license, runs selected asset-independent unit tests, including music-pack storage, schema consistency, archive bounds and unchanged player backups, and compiles the optional release copy. When Docker checks are needed, the source job validates the Compose configuration. The container job builds and smoke-tests the asset-free `runtime` target before adding game assets. See [image scope](#image-checks-on-pull-requests).

### What the two lists hold

The source job runs its JavaScript and Python suites from tracked manifest lists so every asset-free check runs within the job budget without original installations or asset trees:

- **JavaScript component suites:** [required suites](../../tests/shared/required-component-suites.txt) (must pass with zero skips or unfinished cases) and [mixed suites](../../tests/shared/component-suites.txt) (may skip individual original-asset comparison cases when assets are absent), run through `node --test --test-concurrency=2` after the asset-free fixture preparation step. The held-form cancellation check synchronizes on actual cache-write entry rather than fixed event-loop turns ([evidence](../petz/testing/resource-lifetime.md#loader-cache-write-synchronization)), and `tests/petz/browser-photo-encoding.test.mjs` runs its independent Windows `System.Drawing` decoder only on Windows while keeping portable PNG/GIF checks on Linux.
- **Python unit suites:** loaded via `tools/shared/ci_unittest.py --manifest` from [shared](../../tests/shared/python-suites.txt), [Petz](../../tests/petz/python-suites.txt), [Oddballz](../../tests/oddballz/python-suites.txt) and [Babyz](../../tests/babyz/python-suites.txt). That includes `tests.shared.test_asset_free_imports`, `tests.shared.test_production_image_inputs`, `tests.shared.test_game_chooser`, `tests.shared.test_publish_changelog_discord`, `tests.petz.test_world_services_baseline` (`tools/petz/world_services.py` against `tools/petz/world_services_baseline.json`; see [Host services no host provides](../petz/testing/petz-photo.md#host-services-no-host-provides)), and the asset-free Oddballz and Babyz format/pipeline suites.
- **Oddballz container checks:** every Oddballz bundle built by the workflows carries all thirteen eggs (`python -m tools.oddballz.assets bundle --include-food`), and `deploy.check_oddballz_image` verifies the routes, compression, manifest, served hashes and hatching in both Chromium and Firefox (each with its own three-minute process timeout and evidence folder).

What stays outside the source-job lists, and why:

- **`tests/petz/browser-frame-producer.test.mjs`** measures real time against a drawing budget and can flake under concurrent CI load.
- **Suites that skip every case without original files or committed asset trees** (such as `tests/petz/browser-ballz-pose-replica-changes-original.test.mjs`, `tests/petz/native-cleanup-mouse-held-toy-original.test.mjs`, `tests.petz.test_assets_source`, `tests.oddballz.test_oddballz_tree` and the `BABYZ_GAME_DIR` comparisons): asset-tree comparisons run in the asset jobs of `browser-tests.yml` and `game-container.yml`.
- **Long-running component suites** that exceed the source job's 20-minute budget when run sequentially on a hosted runner.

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

`python -m tools.shared.check_changelog` validates Petz 5 and Oddballz's folders (`--directory`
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

## Image checks on pull requests

Changes reach `main` through pull requests. When a pull request changes an image input or check, it builds the
production image and tries it in browsers. A trusted run builds and tests its own image before publishing.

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

**When Docker runs.** The source step `tools/shared/pr_image_scope.py` sets the scope for the source test sections,
the asset-free Docker Compose check in `source`, and the `image` and `publish` jobs. The container job builds the standalone runtime and runs its server entry point offline. It then supplies the prepared assets and builds the production image on the same runner, using the same commit and BuildKit cache for the shared runtime layers. On pull requests (`publish: false`), `game-container.yml` runs only the affected game sections (`check_petz`, `check_oddballz`, `check_babyz`, `check_pet_picture`); trusted publication (`publish: true`) always forces every game and renderer check on regardless of caller inputs. Source tests still run for affected test or code changes when Docker is skipped. A PR limited to documentation, wiki tooling, repository metadata or Rust/editor desktop files outside the source checkout runs the changelog check and reports the merge gate without running unrelated game tests or building the container.
Keeping the scope within the workflow lets `pr-gate` report on every pull request ready for review.

For a pull request the step compares the merge base with the head (`<base sha>...<head sha>`). For a branch push
it compares the before and after trees from the event (`<before sha>..<after sha>`), including all commits in the
push. For a scheduled run on `main`, it finds the newest `desktop-<sha>` release tag merged into `HEAD` and compares
that published commit with `HEAD` (`<published sha>..HEAD`). When `HEAD` is already published or only unrelated files
changed since that tag, the scheduled run skips tests, packaging and publication. The checkout fetches full history
and tags with blob filtering (`fetch-depth: 0`, `fetch-tags: true`, `filter: blob:none`). Git lists changed
paths without rename detection, so a file move contributes both paths. A successful empty comparison skips Docker.
Manual runs, version tags and unavailable or invalid comparisons require full Docker checks. Docker is also needed when
at least one changed path falls outside these exceptions.

- Unit tests under `deploy/test_*.py` run in the source job. Changes to those suites or files under `tests/` trigger Docker only when an image check uses them. The scope check follows imports under both `deploy/` and `tests/`, starting from the scripts and modules named in `game-container.yml`. For JavaScript probes it follows literal local imports, CommonJS file and index helpers, and fixture URLs relative to the module. A changed or deleted fixture reached through these references triggers Docker.
- `.github/dependabot.yml`, `.gitignore`, `.env.example`, `AGENTS.md`, `CONTRIBUTING.md`, `README.md`, `start.ps1`, and CI/local helper scripts under `tools/` that are not used by `Dockerfile` or `game-container.yml`.
- A file under `docs/`, `.github/wiki/`, or `.github/ISSUE_TEMPLATE/`. All are outside the image's build context.
- `browser-tests.yml`, `desktop-tests.yml`, `game-runtime-private.yml`, `performance.yml`,
  `reviewed-mod-room.yml`, `wiki.yml` and `windows-tests.yml` under `.github/workflows/`.
- Release-only inputs (`desktop/**`, `resources/petz/voice/**`, `.github/workflows/desktop-release.yml`, desktop packaging tools, and `tools/shared/publish_changelog_discord.py`): these skip the PR container job because `game-container.yml` does not read them, while still triggering scheduled `main` publication so updated desktop installers and announcements ship.

Other changes require Docker checks. This includes `web/`, `server/`, `deploy/`, container `tools/`, `resources/` (other than `resources/petz/voice/`), `wasm/`,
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
See [image checks on pull requests](#image-checks-on-pull-requests). The production build runs on
GitHub-hosted `ubuntu-24.04`. Its checkout includes the tracked `resources/petz/`, `resources/oddballz/` and `resources/babyz/` trees (the voice
files under `resources/petz/voice/` are not copied into the image: [Voice files](docker.md#voice-files)). Before the export the job builds Petz 5's runtime files (`python -m tools.petz.assets build --out DIR`), Oddballz's bundle (`python -m tools.oddballz.assets bundle --include-food`) and Babyz's stock house (`python -m tools.babyz.assets build --out DIR`), then exports all three into the `runtime_assets` Docker context ([asset layout](../formats/asset-layout.md)). Normal publication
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

Byte-preservation checks cover the committed asset inventories (`resources/petz/**`, `resources/oddballz/**`, `resources/babyz/**`) and fresh checkouts, not just local working trees. See [deployment commands](docker.md#published-image).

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
tree and the project Python and runs in no workflow.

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

[game-runtime-private.yml](../../.github/workflows/game-runtime-private.yml) is an optional independent smoke check, not a prerequisite for normal production publication. It is manual-only and restricted to the repository's default branch. It uses the `original-assets-validation` environment and a dedicated runner labelled `self-hosted`, `linux`, and `petz-original-assets`. The Oddballz bundle needs Node.js when it is built (it packs its PCM sounds through `tools/petz/bundle_formats.mjs`; [Oddballz, the bundle](../oddballz/formats-and-bundle.md#the-bundle)), so this workflow sets up Node 26 before its export step instead of only for the packed-breed check; `game-container.yml` and `browser-tests.yml` already set Node up before they build the bundle.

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

Asset attributes disable text normalization (`-text` and `-whitespace`) for
`resources/petz/**`, `resources/oddballz/**` and `resources/babyz/**` so
committed blobs match fresh Linux checkouts byte for byte. An isolated clone
reproduced earlier CRLF normalization on `Petz5.cnt` under `core.autocrlf=false`
and verified that committed blobs pass the runtime export once restored.

Local Python and Node checks, YAML checks and compose parsing do not establish
that a Docker image built, a hosted workflow passed, or a package or desktop
installer was published. Those outcomes are established only by the
corresponding container or GitHub Actions run.

GitHub documents [checkout options](https://github.com/actions/checkout), [immutable uploaded artifacts and digests](https://github.com/actions/upload-artifact), and [workflow security hardening](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions).

## Local component checks and hosted acceptance

Keep full source suites, asset encoding/builds, Docker builds and native-game
browser acceptance on the CI runner or a dedicated test machine. Development
checks use one small component group at a time, run serially, never two at once,
with CPU/memory caps and an owned-process deadline. Preserve failure evidence;
do not increase limits or retry a heavy job when the machine is under pressure.
A focused pass establishes that component's result, not publication readiness.
A hosted passing build applies to its exact commit, not later uncommitted changes.

## The tree's FLAC sounds and CI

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

Pinned workflow and runtime dependency versions:

| Dependency | Version | Note |
| --- | --- | --- |
| `actions/checkout` | v7.0.1 | pinned by commit; v7 refuses fork checkouts on `pull_request_target`/`workflow_run`, which no workflow here uses |
| `actions/setup-node` | v7.2.0 | pinned by commit |
| `actions/setup-python` | v7.1.0 | pinned by commit |
| `actions/upload-artifact` | v7.0.2 | pinned by commit |
| Playwright (Python package and test image) | 1.65.2 | the image tag and digest are changed together with the package |
| Node.js in workflows | 26 | current LTS |
| Node.js in the Docker build stage | `node:26-bookworm-slim` | build stage only; nothing of Node is in the published image |
| fflate (vendored) | 0.8.4 | exact deflate output is pinned by photo, backup, archive and mod tests |
| Acorn, esbuild, AssemblyScript, pefile, `@jsquash/jxl` | `8.19.2`, `0.28.2`, `0.28.21`, `2024.8.26`, `1.3.0` | pinned in `package-lock.json` and workflow files |
| Python | 3.15 | matches the `Dockerfile` base image and every workflow `python-version` |

The retail Oddballz interaction and profile step took 192–258 seconds over three runs before batching (median 223 seconds) and 130–202 seconds over three runs after batching (median 162 seconds). The runs used different commits and runners. [Earlier run](https://github.com/PetzReframed/Reframed/actions/runs/45911388370) · [Batched run](https://github.com/PetzReframed/Reframed/actions/runs/46010826187) · [Workflow measurement issue](https://github.com/PetzReframed/Reframed/issues/29)

## Bugs

- [Discord could hide later dates in an announcement](bugs/port/discord-changelog-embeds.md)
