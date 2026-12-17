# Mods catalog and resource packs

[Documentation](../../README.md) | [Interface](README.md)

**The Mods window can install Case skins, Music Box tracks and rooms made with the Playscene Editor.** The feature is off by default. With
`PETZ_MODS_ENABLED=true` the game has Options → Mods..., installs packs from a
deployment-chosen catalog or a local package file into its own browser store,
and uses enabled packs from the next start, on both runtimes; this is verified
with synthetic packs only ([what is implemented](#implemented-in-the-game),
[tests](../testing/music-box-and-mods.md#mods-installer-window-and-adapters)). The
[catalog repository](https://github.com/PetzReframed/Reframed-Mods) contains
the catalog schemas, validation tools, an offline feed generator and CI definitions. The generator can offer reviewed packages for their tested game revision. Publication of a hosted feed is still pending.
Back Up records the selected pack versions, and Restore can request a missing archive. A short-lived worker checks the archive hash and reads its members. The page validates the manifest and content before staging. Cancelling during activation leaves the previous selection in place. Already verified packages stay installed and disabled unless they were active before the operation. A pack room has been verified through catalog installation and a fresh runtime mount. A separate deployment setting enables local breed packs. Hosted catalog delivery for breeds, visiting a pack room in a hosted game, publishing the catalog, and adding toys and other content types remain open.

Opening the Mods window twice while the installer is starting creates one window. Closing it during startup also cancels the pending open. The Installed tab releases a preview image on departure and requests it again on return. An older read for the same pack cannot replace the current image. Component coverage exercises these transitions with delayed reads.

When a player confirms an installation in Browse, the installer checks the reviewed selection, replacements and download identities again. If another tab changes the selection or a refreshed catalog supplies different bytes under the same version, the player can review it again before any package downloads start. Component tests cover both changes and installation after a fresh review. Hosted catalog acceptance is still pending.

Catalog package downloads copy incoming chunks directly into a buffer sized from the release record. A chunk that exceeds the allowed size stops the transfer, and a short download fails the length check. Failed requests abort their response before the next retry. The installer still checks the complete archive’s hash before accepting the pack.

## Product scope

Add **Options → Mods...** as a classic dialog contained in the game window,
with Browse, Installed and Updates views. Players can search and filter the
catalog, inspect a pack, install it, enable or disable it, update it, and remove
unused versions. An explicit local package import supports offline sharing.
Installation and gameplay are browser-owned; the game server does not run a
simulation or retain a separate mod collection for each player.

Supported content categories are Breeds, Toyz, Playscenes, Skins and Music, with
registered extensions for Clothes, Textures, Sounds, Hosts, Translations and
Themes. A pack may contain several categories. Collections can reference other
packs without duplicating their assets. Categories describe discovery; an
unknown category or file extension does not grant permission to mount arbitrary
files. Each content type needs its own validator and runtime adapter.

The first package format is for assets and declarative data. New programmable
mod behavior requires a separate versioned API and sandbox design. JavaScript,
WebAssembly, native code, install scripts and arbitrary HTML/CSS are not pack
entry points.

## Resource-pack model

Use a Reframed-specific ZIP package, **`.petzmod`**, containing a root
`manifest.json`, a preview, notices and explicitly listed assets. Pack identity,
version, engine compatibility and dependencies follow the established
resource-pack pattern. Minecraft's manifest separates identity, modules,
dependencies and metadata; Reframed adopts those concepts, not Minecraft's file
format or scripts. [Minecraft manifest reference](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/addonsreference/packmanifest)

Separate a mod project from its released versions. A catalog entry describes
the project; each release describes exact files, hashes and dependencies. This
also follows the distinction used by mod catalogs such as Modrinth.
[Modrinth version API](https://docs.modrinth.com/api/operations/getversion/)

## Catalog repository

Repository: `PetzReframed/Reframed-Mods`. It is separate from the
engine and documentation repositories. Organize by publisher and stable project
ID, rather than making duplicate copies of a multi-category pack in several
category folders.

```text
Reframed-Mods/
  README.md
  CONTRIBUTING.md
  catalog/v1/
    index.json                      # generated small discovery index
    projects/<publisher>.<slug>.json # generated version/detail records
  schemas/
    project-v1.schema.json
    manifest-v1.schema.json
    catalog-v1.schema.json
  mods/<publisher>/<slug>/
    project.json                    # title, authors, categories, links
    src/
      assets/breeds/
      assets/toyz/
      assets/playscenes/
      assets/skins/
      assets/music/
      assets/clothes/                # only registered types are accepted
    preview.png
    notices/                        # applicable notices and permissions
    versions/1.0.0/manifest.json
  tooling/                          # trusted validator and reproducible builder
  .github/
    ISSUE_TEMPLATE/mod-submission.yml
    workflows/validate.yml
    workflows/publish.yml
```

Creators submit a pull request with metadata, authored assets and notices. An
issue template can help creators who cannot prepare a pull request; maintainers
turn an accepted submission into the same reviewed structure. Build tooling
comes from the trusted repository, never from a submitted pack.

After review and merge, CI builds a versioned package from a recorded commit,
validates it, computes hashes and generates the catalog. Store packaged downloads
as release assets or on an approved static mirror; avoid repeatedly committing
ZIP copies into Git history. Large source assets may use LFS when necessary,
but the builder must resolve them and reject unresolved pointer files. The game
downloads ordinary complete package files, not Git or LFS repositories.
GitHub Releases supports downloadable versioned assets.
[GitHub release documentation](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)

Published `(pack ID, version, package hash)` tuples never change. A correction
gets a new version. Keep previous versions available for pinned installations
and rollback. Branch names and tags alone are not content integrity checks.

## Metadata and package contract

`project.json` supplies the stable ID, default English title and summary,
authors, categories, tags, preview, source/homepage/issues links and licence
information. Optional localized titles/descriptions use language-keyed JSON
objects. English remains required initially. Installation state and download
counts are not author-supplied compatibility evidence.

Each version manifest contains:

| Field | Contract |
| --- | --- |
| `manifestVersion` | Integer schema version; unsupported versions are rejected. |
| `id`, `version` | Stable publisher-qualified ID and SemVer release. Renaming the display title does not change identity. |
| `name`, `description`, `authors` | Display metadata; treated as text or constrained Markdown. |
| `license`, `notices` | Licence identifier or documented custom terms, notice paths and provenance. Asset licences can differ. |
| `compatibility` | Engine version range, asset-API version and required supported behavior/data capabilities. |
| `categories` | One or more discovery categories from the registry. |
| `dependencies` | Required/optional pack IDs and version constraints. Resolution produces exact versions and hashes in the install lockfile. |
| `conflicts` | Incompatible packs or explicit target conflicts. |
| `files` | Every packaged file except `manifest.json`: relative path, byte count, SHA-256 and registered type. Runtime assets also declare a namespaced target and adapter-specific data. |
| `overrides` | Explicit permitted replacement targets; absent by default. Never an unrestricted filesystem override. |
| `preview`, `links` | Bounded image and approved HTTPS links; not executable content or remote runtime asset dependencies. |

Preview and notice files appear in the same hash/size inventory with metadata
types `preview` and `notice`; they have no runtime mount target. Only the root
manifest itself is exempt from this inventory, avoiding a self-referential hash.
The package hash covers it. Files referenced by metadata must also be listed.

Illustrative manifest; hash placeholders and API/version ranges must be replaced
by values produced and supported by the eventual builder:

```json
{
  "manifestVersion": 1,
  "id": "example.rainy-day",
  "version": "1.0.0",
  "name": {"en": "Rainy Day"},
  "description": {"en": "A rain recording for the Music Box."},
  "authors": [{"name": "Example Creator"}],
  "license": "CC-BY-4.0",
  "notices": ["notices/LICENSE.txt", "notices/credits.json"],
  "compatibility": {"engine": ">=1.0.0 <2.0.0", "assetApi": 1},
  "categories": ["music"],
  "dependencies": [],
  "conflicts": [],
  "overrides": [],
  "preview": "preview.png",
  "files": [
    {"path": "assets/music/rain.wav", "bytes": 123456, "sha256": "<generated-sha256>", "type": "music", "target": "example.rainy-day:rain"},
    {"path": "preview.png", "bytes": 12345, "sha256": "<generated-sha256>", "type": "preview"},
    {"path": "notices/LICENSE.txt", "bytes": 1234, "sha256": "<generated-sha256>", "type": "notice"},
    {"path": "notices/credits.json", "bytes": 456, "sha256": "<generated-sha256>", "type": "notice"}
  ]
}
```

The catalog's version record adds the immutable package URL, compressed and
expanded sizes, package SHA-256, source commit, publication date, changelog,
compatibility summary and review/yank state. The index carries summary metadata
for browsing; large file lists and version histories are loaded on demand.
JSON schemas and semantic validation must agree, with examples tested by CI.

## Loading the GitHub catalog

The game fetches a generated index and selected project/version records. It does
not crawl the repository tree or make one GitHub API request per asset. GitHub's
unauthenticated REST limit is currently 60 requests per hour per originating IP;
shared networks and repeated refreshes make API-based browsing a poor default.
Use cache validators, bounded retry/backoff and a last-known-good catalog.
[GitHub API rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)

A public catalog can be published from the repository as static JSON and package
downloads. Test the chosen hosts' CORS behavior with Reframed's cross-origin
isolation and worker setup. Where a download origin cannot support browser
fetch, use a deployment-time static mirror or a tightly scoped server cache for
configured catalog assets. Do not introduce an arbitrary URL proxy.

The engine repository can remain private. A private catalog requires an
authenticated deployment/build process that publishes an approved snapshot to
the game host; GitHub credentials never go in the browser or pack files. Access
control for a private hosted game remains a deployment responsibility. Publishing
assets to a public mirror makes those assets public even if their source repo
is private.

Environment controls (implemented for the browser installer; defaults and ranges in
[deployment settings](../../setup/deployment-settings.md#mods)):

- `PETZ_MODS_ENABLED`: expose or disable the feature.
- `PETZ_MODS_CATALOG_URL`: approved generated catalog, not a user-entered URL.
- `PETZ_MODS_ALLOWED_ORIGINS`: bounded catalog/package download origin list.
- `PETZ_MODS_ALLOW_LOCAL_IMPORT`: enable the local package picker.
- `PETZ_MODS_MAX_DOWNLOAD_BYTES`, `PETZ_MODS_MAX_EXPANDED_BYTES`,
  `PETZ_MODS_MAX_FILES`: enforce deployment ceilings in addition to per-type
  decoder limits.

Existing UI availability rules also hide or disable `menu.options.mods` (the
window's individual actions have no keys of their own yet). Enabling the feature
never enables arbitrary code loading.
Final size defaults require measurement against representative room/music packs
and phone storage; author metadata cannot raise the limits.

## Existing loaders and required adapters

| Content | Integration and boundaries |
| --- | --- |
| Breeds | Reuse bounds-checked `.cat`/`.dog` resource parsing and original compatible bytes. Add a browser-owned breed registry and tested adoption/resource binding. A `.pet` file is an individual animal save, not a breed pack. |
| Toyz | Bind an explicit recovered behavior family/API and register the Case entry, resource descriptors, selector and supported native path. Existing factories validate inventory identity; mounting a random `.toy` DLL is not enough. Unknown behavior remains visibly unsupported. |
| Playscenes | Distinguish editor `.env` serialized data from native PE scene modules using the same suffix. Reuse browser playscene storage rules for authored scenes and referenced assets; native rooms need separately supported factories, stock inventory and spawn conditions. |
| Skins/themes | Extend validated Case skins and registered visual tokens. Bound images and layout data; do not accept arbitrary CSS, HTML or replacement application scripts. |
| Music/sounds | Fully validate/convert supported audio before activation; RIFF signature alone is insufficient. Register tracks in the Music Box catalog and existing mixer categories/volume controls, with bounded decoded duration and memory. Separate namespaced track identity, display label and bounded native path alias. |
| Clothes/textures | Resolve named resources through explicit adapters and verified native behavior; preserve original file compatibility where applicable. |
| Hosts | Declarative host definitions bind supported species/behaviors and explicit room IDs. Enable Modded hosts choices only when usable host packs exist; preserve each room's original-host settings. Open follow-up: hosts of the player's own. File > File Manager' Hosts folder lists the game's twelve hosts and switches each one's visits on or off ([Local Files](../../interface/local-files.md#file--file-manager)); it takes no files, because a host is an LnZ look and a banner-event text inside its room's playscene file plus an installed breed, and no file format for one exists. Adding one needs a format decision first (a `.pet` file, an LnZ look with a breed and a room, or a pack) and a loader that feeds CreateHostCharacter 4b0e20 its breed, LnZ and banner arguments. |
| Translations | Register validated language JSON in the localization system; no asset executable replacement. |
| Other categories | Add a versioned schema, validator, runtime adapter and tests before declaring support. |

The Music Box currently derives labels from filenames and identifies romance
songs using the native `love*` filename rule. Pack track metadata must declare
its supported role/classification explicitly, with the adapter preserving the
intended behavior. A display rename or namespace alias must not accidentally
turn ordinary music into a romance song, or remove that behavior from one.
Original tracks keep their existing semantics.

Original `.pet`, `.dog` and `.cat` bytes and identifiers retain their compatibility
contract. Namespaced pack IDs do not automatically solve collisions in original
numeric breed/toy IDs or ANSI resource paths. Detect these before activation;
reject incompatible combinations or provide an explicit supported replacement.
Do not silently renumber exported pets or rewrite breed files to make a pack fit.
A compatible export may still require the corresponding breed assets in the
original game.

## Installation, activation and removal

Keep installed pack blobs, validated manifests and active-set metadata in a
separate browser store from player saves. Existing pet/photo/playscene stores
have their own transactions; they are not a cross-store atomic transaction.
Reuse verified byte/hash helpers without allowing pet-library garbage collection
to delete installed mod resources.

1. Resolve compatible dependencies and conflicts. Show the full download size,
   additional required packs and any original-content overrides before install.
2. Download in bounded chunks, verify the package hash, and parse it in a worker.
   Validate schema, every listed file, paths and actual decoded resources.
3. Stage all required immutable blobs and manifests. Cancellation, quota failure,
   network interruption or validation failure leaves the current active set intact.
4. Publish one atomic active-set generation/lockfile only after the entire set is
   ready. Use an expected-generation check and browser locking to prevent two
   tabs from replacing each other's selection.
5. Activate at a clean runtime restart after a successful normal game save and
   shutdown. Do not replace live owners, films, mixers or references mid-tick.
   Failed startup retains an explicit rollback path to the last working set.

The lockfile records catalog identity/revision, exact pack versions/hashes,
dependency resolutions, override order and asset-API compatibility. Prefer
conflict rejection to a hidden last-writer-wins rule. Resource overrides that
are deliberately supported use an explicit, deterministic order shown to the
player; structural breed/toy conflicts cannot be fixed by moving a row upward.

Disabling, updating or uninstalling a pack first checks dependent packs and
saved content: pet breed paths, pregnancies/offspring, room checkpoints including
nested toys, custom scene assets and host references. Missing resources must
never make a valid pet disappear or a room save be overwritten with an empty
one. Retain the required version, block activation of the incompatible set, or
use a separately implemented explicit migration; no automatic deletion.

A missing pack on another device produces a recovery view naming the required
ID/version, with reinstall/import or return-to-previous-set actions before the
native world starts. Back Up includes the mod lockfile. An optional portable
backup includes permitted package bytes, with size shown first; private local
packs need an explicit portable path rather than assumed public redownload.
Restore stages and validates required assets before committing dependent saved
state. Retention/garbage collection must account for installed sets, save
references and the running runtime. Exported backup files are self-contained
or state their external dependencies; the browser cannot track copies exported
to other devices.

## Validation and catalog trust

### Browser music storage component

The game repository contains a bounded, separately tested music-pack storage
component (`web/petz/browser-mod-music-storage.js`). It validates exact manifest/file
hashes, the pinned Mods v1 schema, portable paths and canonical PCM16 WAV data,
then commits immutable versions and a revision counter atomically to a separate
IndexedDB database. Its first subset accepts music and UTF-8 notices; it rejects
unsupported dependencies, conflicts, overrides and capabilities. Its own store
(`petz-mods.music-candidate.v1`) is not wired to the Mods window, startup mounting
or backups; the general store of the installer uses its backend with another
profile and database ([implemented](#implemented-in-the-game)).
`supportedAssetTypes` remains empty; stored bytes do not establish gameplay
compatibility, and store-only removal is not a runtime uninstall operation.

The PCM admission profile allows mono/stereo at 8–48 kHz, up to 64 MiB, 600 seconds
and 128 MiB decoded bytes per track. At 48 kHz stereo the file ceiling permits
about 349.5 seconds. A pack has at most 32 files/eight tracks, 128 MiB input and
256 MiB decoded data; the installed-store quota is 256 MiB. These are component
admission limits, not peak-memory bounds or proof of native playback at every
limit. One admitted operation per module realm bounds concurrent snapshots;
separate tabs can still consume additional memory.

Focused tests cover validation, immutable input, failure rollback and limits.
An isolated real-browser IndexedDB check proves request-success-then-abort
rollback, application-quota rejection, sequential cross-tab stale-revision
rejection, close/reopen hash retention and exact pending-close abort. It does not
simulate physical browser storage exhaustion; simultaneous selection races are
covered by the separate active-selection check below.
The schema consistency test checks the pinned normalized v1 schema and compares
it with the sibling Mods checkout when available. The browser installer, active selection and current player-backup support are described below. Portable backups that include original package archives and full-track music policy remain open.

The archive-to-store entry point accepts a bounded STORE `.petzmod` File
under one admission gate from before the single File read through the atomic
IndexedDB commit. It checks the supplied exact archive byte count/SHA-256,
raw embedded manifest SHA-256 and release ID/version, then every declared
member's path, size and hash. Existing backup decoding defaults are unchanged.
This is a caller-supplied trusted identity contract, not a catalog downloader,
activation service or proof that arbitrary submitted content is safe to run.
The archive ceiling is 129 MiB; expanded bytes including the manifest remain
limited to 128 MiB. Digest/IndexedDB temporaries and the member snapshots are
additional memory, not a zero-copy or peak-memory guarantee.

The isolated real-browser archive proof passed in 6.937 seconds with eight
unchanged pins and no page/cleanup errors; its database was deleted. It verifies
archive installation with request-success-then-transaction-abort rollback,
application-quota rejection, sequential cross-tab stale revisions, exact content
hashes after reopen and deletion preserving the other version. No game runtime
or native music playback is involved. Runtime capabilities remain empty.

The release producer and storage component have also been checked together with
an authored synthetic PCM pack built from committed source. The browser consumes
the exact generated archive and flat `release-v1` tuple, preserving the raw
manifest and every declared member hash through IndexedDB reopen. Same-size
archive tampering and a mismatched release ID are rejected without changing the
stored version. The fixture's tuple is explicitly trusted by the test: this does
not establish remote catalog authenticity or enable music in the game. Release
metadata remains `installable: false` and `validation: structure-only`.

The storage API also atomically selects immutable installed versions and returns
an owned snapshot validated against the caller's current engine build. Aggregate
limits are checked before pack records are read; publication uses revision
compare-and-swap. Selection, previous-selection and retention metadata commit
together. Retention is monotonic: a selected version remains protected from
removal after deselection. Save-aware reference release and garbage collection
are not implemented.

A real two-page IndexedDB check verifies one winner from a shared revision,
rollback after all four metadata puts succeed, and unchanged state after a
concurrent removal invalidates publication. The returned snapshot's exact bytes
survive deselection, aborted publication and backend closure. Database version 2
preserves old records and metadata while closing the version-1 writer; old-writer
reopening fails with `VersionError`. Legacy packs without summaries remain
readable/removable when unreferenced, but selection fails until explicit migration
is available. Inconsistent active/retained metadata also fails without resetting
the database. This storage selection does not enable public activation, native
mounting, Jukebox tracks, saved-game binding or runtime capabilities. Packs are
mounted by the [runtime adapters](#runtime-adapters) (`browser-mod-runtime.js`).

### Current foundation boundary

The Mods repository provides `tooling/catalog.py`, `tooling/engine_check.py`,
versioned schemas and an intentionally empty `catalog/v1/index.json`. Python
3.11+ standard-library checks cover the schema keywords used, paths, hashes,
sizes, exact dependency availability/cycles and deterministic STORE ZIP output.
They do not decode or certify arbitrary audio, images or native resource files.

Current dependency declarations pin **exact versions**. Current engine constraints
are `*` or an exact `git-<40-hex-commit>`; broad SemVer ranges in the illustrative
future manifest above are not accepted yet. `assetApi: 1` identifies the validation
interface, not a released runtime adapter. Capabilities and overrides must be
empty. The current compatible fragment is:

```json
{"compatibility":{"engine":"*","assetApi":1,"capabilities":[]},"dependencies":[],"overrides":[]}
```

A complete structurally valid authored fixture is generated by `fixture()` in
[`tests/test_catalog.py`](https://github.com/PetzReframed/Reframed-Mods/blob/main/tests/test_catalog.py).
It computes actual hashes/sizes and lists its notices. Runtime content has a
namespaced target; preview/notice metadata must not have runtime targets. The
fixture uses inert synthetic bytes, not playable music or redistributed game
assets. Tests build and independently inspect its package.

Limits are 1,024 listed files, 64 MiB per file, 4 MiB manifest and 256 MiB package
bytes. Declared totals are checked before payload reads. Repository metadata,
entry counts and dependency depth have separate finite bounds. Source-directory
symlinks/junctions, case aliases, disguised nested ZIPs, modified hashes and
unknown schema keywords are rejected. Local verification passed 22 tests; one
symlink-creation test awaits Linux CI because the local Windows account lacks
that privilege. Hosted workflows have not been executed for this foundation.

PR CI uses trusted base-revision tooling against submitted data, without running
submitted scripts or exposing publishing secrets. The separate manual engine
check is restricted to the default branch and verifies a trusted expected commit,
contract SHA-256 and artifact size/hash. The source-only engine contract declares
`supportedAssetTypes: []` and `no-runtime-adapters`; the consumer returns explicit
unsupported status even when structural validation passes. Publication, decoded
asset validation and real install/use/save/reload acceptance remain pending.

Catalog review and hashes are complementary: a hash detects changed bytes but
does not establish that a malicious pack is safe. Downloads are data only, and
all parser boundaries remain enforced even for reviewed packs.

Reject absolute/traversal/drive paths, symlinks, duplicate or case-alias paths,
encrypted or nested archives, unlisted files and executable entry points.
Check compressed and expanded byte budgets, file count, image dimensions,
audio decode cost, native resource counts and dependency depth before allocating
unbounded memory. No remote subresource URLs inside an installed pack.

Treat metadata as untrusted text. Use safe Markdown and decoded raster previews;
no scriptable SVG/HTML previews. Reject redirects outside approved download
origins. Validation runs in a worker with cancellation/time budgets. CI validates
contributed data with trusted tooling and does not run submitter-provided scripts
or expose publishing secrets to unreviewed contributions.

Preserve creator notices and provenance; engine MIT does not relicense packs.
The in-game Licence view can list installed packs with short credit/licence links,
while full required notices stay inside their packages. Catalog maintainers can
yank a version to prevent new installs and mark known unsafe versions for recovery.
A catalog removal does not silently erase installed files or player saves.

## Menu behavior and offline operation

Browse shows category/search filters, compatibility, installed/update state and
clear unsupported reasons. Details show previews, author, version, contents,
licence, dependencies, conflicts and size. Installed distinguishes Downloaded,
Enabled, Pending restart, Missing dependency and Failed validation. Updates are
opt-in; do not change a running game's content automatically.

All dialogs, progress, confirmations and errors remain inside the game window,
with keyboard and full touch access. Failures provide a stable error code and
copyable local report with the relevant pack version and validation failure.
Local/private pack IDs, names, paths and hashes can themselves be sensitive. Do
not enumerate installed packs to the catalog, telemetry or a remote report
automatically. Redact local paths; disclose and explicitly select any private
pack details before sending. Extending player backups must not silently add
pack bytes to crash-report saved-data attachments: portable pack inclusion
remains a separate opt-in with its size shown.
Offline users can inspect installed packs and use cached compatible assets;
network failure never blocks ordinary gameplay with a complete installed set.
Lazy-load catalog previews and download only selected packs/dependencies. Share
immutable bytes and bound caches so a large catalog does not become startup cost.

## Implemented in the game

This section describes what the game does now. The sections above remain the
design for everything else.

### Scope

| Part | State |
| --- | --- |
| Options > Mods... window | Browse, Installed and Updates views, search, categories, details, install plan, progress with Cancel, errors with codes and a copyable report, Import Package..., keyboard and touch use. [Game interface](#options--mods). |
| Browser installer | Own store, bounded download and decoding, hash verification, dependency and conflict resolution, staging, one atomic publication of the enabled set with its lockfile, use at the next start, per-pack failure isolation, return to the previous set. |
| Content adapters | Case skins, Music Box tracks, [Editor playscenes](#editor-playscenes-in-packs) and [local breed packs](#local-breed-packs). |
| Deployment | `PETZ_MODS_*` settings and the `menu.options.mods` control key. [Deployment settings](../../setup/deployment-settings.md#mods). Off by default. |
| Not implemented | Catalog publication, reviewed packs and catalog distribution of breeds; adapters for toys, clothes, textures, sounds, hosts, translations and themes; embedding redistributable packages in backups; catalog-hosted previews; overrides and capabilities; SemVer ranges. |

### Editor playscenes in packs

The local `.petzmod` installer accepts Editor playscenes. A package test imports an archive, reopens the selected pack from browser storage, checks its exact scene bytes in the native Area folder, and confirms that an attempted overwrite is refused. A room takes the suffix of its manifest target as its filename under `Resource\Area`. The suffix must satisfy the Editor's 49-character ASCII name rules. Native startup uses the room name for Go To and for the room's toy records.

- The runtime mounts a pack's scene read-only. A shipped file, player file or earlier pack occupying the same path stops the mount. A failed mount releases the names it reserved.
- Editor Save checks ownership before opening an output stream. The Editor and Local Files check the names Go To can resolve before saving, adding, replacing or renaming a room. For example, while a pack owns `Garden.env`, `GardenTrn` is unavailable. The player can save a copy under an unused name or rename a conflicting player room to a free name. Removing the pack frees its reserved names. Pack rooms stay out of the player playscene and uploads stores.
- The Mods window asks the running game which mounted rooms are current, pending, open in the Editor or holding toys. If the runtime cannot answer, the affected rooms remain protected. For a stopped game, the effective checkpoint's `Oberon's Area`, Host toy records and tree state identify rooms that must stay available.
- File > Restore checks incoming player files against rooms selected for the next start. When a backup selects packs, Restore also checks the player store's filename index. It reports collisions before closing the game or writing player files. The check follows native lookup up to the first dot in a filename.

Installation validates embedded pictures, sounds and the native room filename. The icon, backdrop, animation frames and decoded audio count toward the package’s shared decoded-byte limit. Selection checks player, stock and other selected pack names during install, enable, rollback and Restore. A prepared-browser visit through Go To and publication from a validated catalog remain open.

To check both the worker and main runtimes, run the [browser tests](../../../.github/workflows/browser-tests.yml) manually on the default branch with `pack_room` enabled. It makes a room in the Editor, downloads it, imports a package containing the room under a new name and visits both copies through Go To. It checks the backdrop, embedded sounds, Music Box location after Restore, saved player files and the surviving player scene after disabling the pack. A hosted result is still pending. For both the active pack room and a pack room containing a saved toy, the browser check requires the refusal to identify that specific room. An unrelated failure caused by a running pack cannot satisfy the check.

At install time the prepared manifest supplies built-in room names and stock translation keys. Older manifests without the translation index cannot enable a room pack. At startup the runtime checks the actual Area directory again, including names added since selection. Go To tries `gardenTrn` before `garden`. A pack or backup that supplies either filename therefore conflicts with an existing room using the other name. Selection and startup check both names, including when the two rooms are in the same pack. Startup leaves all rooms in a conflicting pack unmounted. Restore checks incoming player files and an incoming pack selection before it closes the game or writes any player files.

### Validating a submitted archive

The game build includes `game-validator-contract.json` and an offline Node entry point in the engine archive. The Mods repository’s manual engine check accepts an independent validator-contract SHA-256 alongside the game contract pin and engine commit. It validates the same music, skin and Editor room bytes the browser accepts, checks the archive and manifest hashes, and can produce a receipt bound to the Mods source commit. The release builder checks that receipt against the rebuilt package before writing a release record. A release record with successful content validation still requires catalog publication.

### Modules

| Module (`web/`) | Role |
| --- | --- |
| `browser-mod-content-types.js` | The registered file types and their validators; stable error codes. |
| `browser-mod-pack.js` | Validation of one pack and bounded decoding of a `.petzmod` archive. |
| `browser-mod-resolver.js` | Pure dependency, conflict and mount-order resolution. |
| `browser-mod-store.js` | The installed-pack store on the music storage component's backend. |
| `browser-mod-catalog.js` | The catalog client: index, project records, package download, last good index. |
| `browser-mod-service.js` | The installer: plan, install, import, enable, disable, remove, update check, rollback. |
| `browser-mod-runtime.js` | The adapters: mounts the enabled packs' files as a game starts. |
| `browser-mod-boot.js` | What the page does about mods at each start; saved-reference scan. |
| `browser-mods-panel.js` | The window. |

`server/petz/mods.py` reads the deployment settings. The installer, the store and the
window load when the window is first opened; the runtime adapter loads only when a
pack is enabled. `browser-mod-boot.js` is the only module a start without packs
loads.

### Pack validation

`validateModPack` checks, in this order and before any bulk copy of pack bytes: the
manifest's size (1 MiB), strict UTF-8 and JSON with no duplicate members, the pinned
v1 schema, `assetApi` 1 with no capabilities or overrides, an engine constraint of
`*` or this build's exact identity, and every listed file: a portable path that is
unique without regard to case, a registered type, the type's filename ending, no
executable, scriptable or archive ending, its size against the type's and the
deployment's ceilings, the per-type count, a target inside the pack's namespace for
content and none for metadata, the notices and preview being listed. The files
supplied must be exactly the files listed. Each file's header is then checked by its
type's validator, the caller's bytes are copied once, every SHA-256 is verified on
the copies and the headers are checked again. A file that begins as a ZIP archive or
a Git LFS pointer is refused whatever its name. One validation runs at a time.

| Type | Accepted content | Per pack |
| --- | --- | --- |
| `skins` | `.bmp`: uncompressed, bottom-up, 800 × 600, 24-bit, 54-byte header: exactly what the Case skin loader accepts, plus at most 1,024 trailing bytes | 16 |
| `music` | `.wav`: the canonical PCM16 admission profile of the music component (mono or stereo, 8–48 kHz, 64 MiB, 600 seconds) | 8 |
| `preview` | `.png`: signature, IHDR first, at most 1,024 × 1,024 pixels and 1 MiB, a bounded chunk walk ending in IEND, not animated | 1 |
| `notice` | `.txt`, `.md` or `.json`: UTF-8 text without NUL, at most 256 KiB | 16 |

Hard ceilings: 64 files, 64 MiB per file, 128 MiB unpacked, a 129 MiB archive and
256 MiB of decoded audio per pack; 64 installed packs and 256 MiB in the store; 32
enabled packs. The deployment's three settings can lower the first three.

A `.petzmod` archive is decoded with the bounded archive policy of
`browser-file-backup.js`: STORE members only, portable paths, no path that differs
only by case, declared sizes checked before extraction, no ZIP64, encryption,
gaps, overlaps or prefixed data, CRC-32 of every member, optional exact archive
SHA-256.

The published image records the checked-out Git commit in its immutable browser bundle. The Mods installer and game runtime use `git-` followed by that full commit to check an exact engine requirement. A tab that remains open across a deployment keeps the identity of its own engine. Unstamped local builds use the existing forty-zero development identifier. A local build can set `PETZ_BUILD_COMMIT` to the full lowercase commit SHA at build time. This requires no change to the deployment `.env`.

After an engine update, startup skips packs pinned to another build. Mods > Installed lets the player review those packs and any enabled packs which require them. Confirming disables the listed group in one transaction and retains its files. Optional dependents can stay active. A changed selection or saved reference can prevent confirmation. Help > Licence can still display the full verified notices for a pack built against an older engine. Component checks cover two incompatible packs, a surviving pack, stale confirmation, the installed notices and the selection after cancellation. The `fixtures` job in the [browser tests](../../../.github/workflows/browser-tests.yml) checks this recovery without a game installation. It exercises the actual Installed dialog with four small authored audio packs, two engine revisions and browser IndexedDB. Its first hosted Chromium result is pending.

### Store, enabled set and lockfile

The store is the IndexedDB database `petz-mods.packs.v1`, opened through
`openMusicPackBackend` with a general profile. It therefore keeps that component's
properties: immutable versions, one revision counter that every write compares and
swaps, the enabled set published in a single transaction together with the previous
set and the retention list, and rollback of the whole transaction on any failure.
The music component's own behaviour and tests are unchanged; its backend gained a
profile (quota, selection size, the summary kept beside each pack), a listing that
reads no pack bytes, an optional lock stored with the enabled set, and the release
of a deselected version's retention on removal.

The enabled set carries a lockfile: lock version, asset API, engine identity, the
mount order, an empty override list and, for each pack, its key, manifest hash,
package hash and size, where it came from (the catalog address and the index hash
at install time, or a local file) and its resolved dependencies.

A selected pack can depend on another through at most 16 links. A shared dependency counts along every path that uses it. Installation and backup restore apply the same rule, including optional dependencies when both packs are selected.

Installing stages each needed version (validated and stored, not enabled) and then
publishes the new set once. A failure at any earlier point leaves the enabled set
unchanged; versions already staged stay as Downloaded. Changes are serialized across
tabs with a Web Lock, and the revision check rejects a tab that worked from an old
state. A version that was ever enabled stays retained until it is removed through
the window's checks.

### Converted forms in the store

A stored version keeps a PCM track as its sound package and a Case skin as its JPEG XL package
where the package is smaller than the file ([browser storage](file-storage.md#sounds-kept-as-sound-packages),
[converted formats](../../formats/converted-formats.md#player-sounds-and-mod-packs)). The manifest, the summaries, the quota and
the lockfile count and name the files themselves, as before, and a backup carries no pack bytes.

- `openMusicPackBackend` has `keep(record)`, `restore(record)` and `convert()`. `commitPack` stores `keep(pack)`:
  each packable file goes through the picture keeper, which answers a package only after rebuilding and comparing
  it. The record's `packed` lists `[path, SHA-256 of the package]`; an empty list means nothing was smaller.
- `verify` calls `restore` before `validateModPack`: each package is checked against its SHA-256 and unpacked, and
  the validator then checks the rebuilt bytes against the manifest's sizes and hashes as it always did. A package
  that fails either step is `file-hash` with the file's path, for that pack only.
- A version stored before has no `packed` list and is read as it is; `convert()` packs such versions in the
  background after a start, replacing a record only while it is still the one that was read.
- The music-only store (`createMusicPackStore`), which nothing in the game uses, stores records as they are.
- **Breed files and playscenes** (a pack's playscene passed its Node test on the development PC, a breed file in a pack has no test;
  not run in a browser or on GitHub). `keep` tells them by their manifest row's type
  (`breeds`, `playscenes`) and stores each as its form (`PZJF`: the file with its bitmaps and PCM sounds as
  packages) where that is at most seven eighths of the file and at least 4,096 bytes smaller
  ([converted formats](../../formats/converted-formats.md#containers-breed-files-and-playscenes-as-forms),
  [browser storage](file-storage.md#containers-kept-as-forms)). The form's entry in `packed` is its SHA-256;
  `restore` checks it, rebuilds the file to the manifest row's size and hands it to the validator, which checks its
  hash as for every file. A form that fails is `file-hash` with the file's path.
- A record whose containers were tried carries `forms: 1`. A version kept before containers had forms has a `packed`
  list and no mark: `convert()` keeps it once more, leaving the files its list already names as they are and trying
  only the others, and then marks it. A version with neither is packed whole, as before.

**Open: the start decodes every packed file of the selected packs.** Each start verifies the selected packs in
full, so their tracks and skins are rebuilt then, in the keeper's worker. The cost was not measured in a browser
(from Node figures, very roughly a second for 40 to 50 MB of tracks); measure before changing anything. The plan,
should it be needed: (1) `validateModPack` accepts a file at rest for a packed file, comparing the recipe's SHA-256
and size with the manifest row in place of the header check and the hash; (2) `verify` and `activeSnapshot` take
`decodedBytes` from the stored summary for such files; (3) the backend gets a restore that checks the package sums
and hands packages through; (4) `mountModPacks` mounts tracks and skins with `load`, which unpacks at the game's
first open, checks the manifest hash and reports a failure, with a decision on how a late `file-hash` reaches the
start's report, which is frozen by then; (5) tests for each. Playscenes and breed files in packs would still be
rebuilt at the start.

### Catalog contract the game reads

If Refresh cannot reach the catalog, the window shows the last verified index with an offline indicator. It can use the copy from the current game session when the catalog cache is unavailable. Opening the Mods window still needs access to the browser’s installed-pack database. A later refresh takes precedence over an earlier request, including when the earlier request eventually fails. An older project record finishing after Refresh cannot replace the current release listing.

The index is the repository's `catalog-v1` shape, except that `supportedAssetTypes`
may list types. A project record is `project-record-v1` whose release rows may also
carry `dependencies`, `conflicts` and `compatibility` (as in the manifest), `types`
(the asset types contained), `yanked`, `published` and `changelog`; `installable`
may be `true` and `validation` may be `engine-adapters`. A release is installable
here only when `installable` is `true`, it is not yanked, those four fields are
present, every type is supported by this build and listed by the index, and its
sizes fit the ceilings. `tooling/reviewed_feed.py` takes committed pack sources and independently pinned review receipts and emits the index, project records, archives and per-archive evidence into a new directory. The game checks the validation marker, archive and manifest digests, contained types, expanded size and engine compatibility before activation. A locally installed copy must match the reviewed archive and manifest to satisfy a catalog install. Custom breed startup now checks each original `.cat` or `.dog` once and uses the verified result to prepare its startup packet. A focused Calico fixture preserves the original packet, identity and bytes, rejects a modified program on its next load, and detects an ID clash before packet construction. The local import path has this coverage.

### Local breed packs

Startup binding tests also mount independent breed packs using original Calico data. A failure during the second native binding rolls back the pack’s registrations. The startup reader rechecks the active selection while holding the mounted-pack lock. The internal package validator accepts independent breeds derived from a known original module. A store test checks two Calico-derived members and rejects a shared native ID, a conflicting Local Files import and a stale selection revision. A separate restore test blocks removal of a breed needed by an incoming pet both during preview and at confirmation.

With `PETZ_MODS_ENABLED=true`, `PETZ_MODS_ALLOW_LOCAL_IMPORT=true` and `PETZ_MODS_BREEDS_ENABLED=true`, local breed archives can be tested through Import Package. The breed switch defaults off. With Mods enabled, closing breed intake preserves an already-selected local provider so its saved pets can reopen. A backup can retain that selected provider while adding or removing an unrelated music pack. Both the restore preview and confirmation reject a backup that would re-enable a deselected breed. The Installed panel can still display its verified preview. The closed switch prevents importing another breed pack or re-enabling a deselected one. Local Files continues to reject breeds that would shadow the selected provider. A Calico-derived archive has passed import, installer close, startup file binding and a later refusal to disable its provider while a saved pet needs it. Failed migration of a legacy local breed preserves its source database for retry. A name already present in Local Files counts as migrated only when the destination’s verified content ID matches the source bytes.

Restore checks effective incoming Local Files breed names and numeric IDs before closing the game and before writing other player files. A real Calico-derived fixture covers unchanged and changed pack selections, files-only restore and a selection change while the game closes. File > Restore also reads breed references from a dependent saved inside its mother’s `.pet`.

The private workflow’s `packed_breed` check covers a Calico-derived cat (Hexcat, ID 21001) and a Poodle-derived dog (Dexdog, ID 21002). Each scenario adopts and names the pet, checks its saved `.pet` breed path and ID, reopens the game, then uses File > Back Up and Restore in a second Chromium profile with the same pack installed. The backup records the build commit. After cold reopen and Restore, the hosted check locates the named pet and compares its draw area with two samples of the empty room, excluding the Case, Door and the pet’s earlier position. The archive, pixel-comparison and runtime-configuration fixtures passed locally. Hosted browser execution remains open.

An offline build can emit a separate breed-validator contract with `--with-breed-validator`. Its `--allow-breeds` validator reports the package, manifest and breed-member hashes, and the native breed ID, listed name, filename and species. A Poodle-based package verifies all four identity fields and the rejection of a changed member. Public catalog validation continues to accept music, skins and playscenes.

The default catalog is empty. A catalog install requires a reviewed release for each required dependency, even if that version is already on the device. The Installed tab can still enable independently imported packs offline. Catalog installation checks the installed-store revision used to plan the selection before staging each download and before activation. If another tab changes the selection during a download, its choice is preserved and the player can retry the installation.

The opt-in cross-repository test `python -B tests/petz/check_reviewed_room_feed.py` uses a temporary committed Editor room and the actual engine validator. It generates a review receipt and a catalog feed, installs the pack through the game’s catalog service, closes the service and mounts the room from storage. The local test verified the archive digest, identical room bytes and write protection using a modeled browser store. A different engine revision refused the reviewed release before downloading any package. The Mods engine-check job retains its receipt for 30 days and includes its artifact name, package and receipt hashes and both revisions in the job summary. The manual **Check reviewed mod room across pinned checkouts** workflow runs that fixture on the selected Mods `main` commit. A private sibling checkout uses the `MODS_CONTENTS_READ_TOKEN` repository secret with contents-read access. A hosted run and public feed publication are pending.

After a download the installer requires the package's SHA-256 to equal the record's,
the manifest's identity, dependencies and conflicts to equal the record's, and the
manifest's hash to equal the record's. The index's SHA-256 is the catalog revision
kept in the lockfile. A project record is read again at each refresh: a record can
gain a release without the index changing. An installed version whose catalog
record now names other bytes is refused (`catalog-changed`) and reported by Check
for Updates; it is never replaced silently.

### Runtime adapters

As a game starts with a pack enabled, the Application (on the page or in its
worker) opens the store, verifies each enabled pack again in full, mounts the
content into the virtual filesystem before native startup and closes the store:

- a track becomes `<root>\Resource\Songz\mod_<digest>.wav`, where the Music Box
  enumerates `*.wav`. The Music Box and the Jukebox show the track's label, the
  part of its target after the pack ID. The file name never begins with `love`, so
  a pack track is never a romance song; the manifest has no field to declare one;
- a skin becomes `<root>\Skinz\mod_<digest>.bmp` and is listed, by its name from the
  pack and marked "From a mod", in the Skinz folder of File > File Manager...
  ([game interface](../../interface/local-files.md#file--file-manager)). Ticking it there runs the
  original's Select Skinz command and its skin loader on that path. (Where a
  deployment hides Local Files, the File > Select Skinz... picker lists it instead.)

The digest is the SHA-256 of the pack version, the target and the file hash. A
pack is mounted completely or not at all, in
dependency order, and never over an existing file or directory. A pack that fails
is reported and left out with its dependents; the others load. Each mounted version
is held with a shared Web Lock until the game closes, so no tab can remove it under
a running game.

### Starting, failing and rolling back

A start with packs writes a "starting" note for the enabled set's generation and
turns it into "ok" once the game has run two updates. A start that finds
"starting" for the same generation loads no mods, shows a notice and lets the
window return to the previous set or try again. Confirmation starts counting from the first available game tick. If the player opens Exit before the second update and then cancels, the same session continues counting from that first tick. Waiting in the confirmation dialog cannot put an otherwise healthy set of mods into safe mode on the following start. A delayed worker snapshot or a confirmation timer from an older session can otherwise send a healthy game into safe mode or hide a failed retry. A startup report that finds no packs clears the saved selection hint only if the selection generation still matches the one used to start that game. This also triggers when a player
closes the tab during a start with mods; Try Again clears it.

### Saves

The game records the chosen Case skin in the “Case SkinName” option when it closes. The startup room and saved room contents also identify playscenes that must remain available. The window refuses to
disable, update or remove a pack whose mounted file is named by any saved option
value or was chosen in the running game. If the file is nevertheless missing (the
store was cleared, a backup was restored in another browser, the feature was turned
off), the original behaviour applies: the Case loads its default skin. Pets, rooms
and toys hold no reference to a skin or a track. The Music Box does not save a
track: it lists the files present at each start.

Back Up includes the selection lockfile and leaves the package archives out. Restore can re-enable installed versions and request missing archives. See [Backing up the selected mod versions](#backing-up-the-selected-mod-versions).

Enabling the same set a second time from another Installed panel verifies the pack again and preserves the last distinct selection for rollback. Changing the engine or publishing the first explicit empty selection still creates a new selection record.

Return to Previous Set compares the current and previous selections before publishing a rollback. If the running game or its saved options name content from a version the rollback would drop, the Mods window reports it as in use. References to versions present in both sets allow recovery to proceed. The service regression checks a version-specific Case skin, case-insensitive paths, and the selection and generation after refusal. The browser acceptance scenario saves an enabled skin, opens the game in safe mode, tries Return to Previous Set, and checks that the selection survives refusal and reloads with Try Again. Execution of this scenario with a referenced skin remains pending.

### Restoring a selected pack Case skin

File > Restore checks a version 1 backup’s selected Case skin before it closes the running game or writes player files. If the player accepts restored settings, it resolves the Case SkinName from the incoming registry and room checkpoint, including overrides and deletions. For a pack skin, it checks whether the destination will load mods at its next start, matches the version-specific path against the enabled selection, and verifies the owning pack and its required dependencies. An unavailable skin offers two choices: restore the files while keeping the destination settings, or cancel and leave the game open. Ordinary skins and backups without settings use the existing restore flow.

When a backup leaves the destination’s mod selection in place, Restore checks incoming player room names before closing the game and again after Close, before the first player-store write. This covers older backups and files-only recovery. On deployments with Mods enabled, both checks read the selected room paths from IndexedDB so a stale startup hint cannot hide a pack enabled by another tab. A collision or a failed read stops the import. The checks cover a selection change during Close; the browser stores for mods and player files have separate transactions.

The ZIP does not carry the mod package. Enabling the same verified version before restoring can make the saved skin available again. Another tab can change the selection after preflight. Component checks cover a changed pack version, corruption in a required or unrelated pack, safe mode, and the order of the restore prompts and writes. The hosted Mods checker’s `--restore-skin-only` scenario exports the selected Day skin in one browser context, then cancels and retries files-only in another. It checks the original photo bytes and the destination Case’s frame payload and header hashes after reload. With local import enabled, the checker rejects a wrong archive, supplies both exact packages through the Restore panel and cancels native Close. It then checks that a second restore can activate the installed dependency and compare the re-enabled Case artwork with the source. Browser execution is pending.

### Backing up the selected mod versions

File > Back Up and the quick backup button include `Mods/lock.json` when the Mods store has a saved selection. The version 1 lock records package IDs and versions, original archive sizes and hashes, manifest hashes, provenance, resolved dependencies and mount order. An older backup with no Mods section preserves the destination selection. A lock with an empty selection requires confirmation before it disables any active packs. Crash report attachments exclude the lockfile and package bytes.

File > Restore validates the archive and lock, checks the installed package bytes against the saved identities and verifies dependencies and compatibility with the current engine. A missing or mismatched pack is identified before the running game closes. If the same backup contains a missing package and an installed package whose bytes conflict with its recorded version, Restore explains both. The player can cancel or restore files only without staging an archive that would leave the conflict unresolved. With local imports enabled, Restore lists the missing pack IDs and versions and accepts an original `.petzmod` file for each. A wrong file leaves the backup ZIP selected for another try. Supplying a file verifies its original archive size and SHA-256, manifest digest, ID, version and current engine compatibility. An accepted file stays installed if the player cancels. Activation waits for the final selection confirmation and successful native Close. A player can also cancel or restore only the files while keeping current settings and mods. Deployments that disable local imports omit the package picker. Installed packages may be re-enabled after confirmation. The selection write checks the same store revision and current references, then updates the next-start marker. A pack needed by the saved or running game cannot be removed through this route.

### Including package files in a portable backup

The current store keeps verified manifest and member bytes alongside the
original package SHA-256 and size. ZIP layout is part of that digest. An
exact portable archive therefore needs the original package, supplied by
the player or retained at installation. A ZIP member in a player backup
has a 64 MiB ceiling. An admitted package can reach 129 MiB under the hard
limits, so a larger package would need bounded members. Deployment limits
can be lower. A licence label alone does not grant permission to redistribute.

Focused restore checks passed for archive integrity, corrupt and missing dependencies, revival of the installer after native Close, explicit empty selection, stale revisions, Mods-only completion, files-only recovery and retry after a photo-store write fails. The broad player-backup test file also exercises native construction of a saved pet. That case reached the workstation's 512 MiB test limit. The narrower restore checks passed within the limit; the complete file and hosted browser fixture remain external acceptance checks.

An export that offers permitted package files still needs a size and redistribution check. Importing package bytes directly from a backup would require capacity checks and staging under the destination's catalog and local-import policy. Ordinary per-file imports can enable a pack immediately. In the current lock-only flow, player files and settings are separate stores. If a file write fails after a selection is published, the player can retry the same archive. Files already restored are handled by the existing duplicate rules.

### Decisions left open by the design

- The catalog fields described above.
- `PETZ_MODS_ENABLED` and `PETZ_MODS_ALLOW_LOCAL_IMPORT` default to `false`; the
  package ceilings default to 64 MiB, 64 MiB and 64 files.
- The catalog address may be a path on the game's own origin as well as an address
  on an approved origin; plain `http` is accepted only for this machine.
- An optional dependency is never installed automatically.
- Enabling another version of an enabled pack replaces it; any other version clash
  is refused.
- An imported package is enabled at once when its dependencies are installed.
- A track's and a skin's display name is its target's local part.
- Published builds carry the source commit. Unstamped builds use the development identifier.
- Local import, catalog installation and recovery of missing archives use a short-lived module worker to check the package hash, ZIP entries, manifest and contents. It transfers only the verified manifest and compact member buffers to the page for staging. Cancelling or reaching the ten-minute validation deadline terminates the worker. If the browser cannot create a worker, one archive at a time is validated on the page. An expired fallback read can finish, but its result is discarded.
- The "starting" note is conservative (see above).

## Delivery milestones and acceptance

- [ ] **Contract and repository:** review schema examples, supported-type registry,
  publisher/project naming, repository layout, contribution process and notices.
  The catalog repository exists; its contract and tooling still require validation.
- [ ] **Builder and CI:** deterministic package build, immutable version/hash
  records, generated index, semantic validation and reviewed publication.
- [ ] **Browser installer:** separate store, hash verification, bounded decoding,
  dependency/conflict resolver, staging, runtime activation and rollback.
  *Done and tested:* all of these, on the music storage component's backend
  ([implemented](#implemented-in-the-game)). Worker and fallback tests cover manifest, hash and content validation, transfer of compact buffers, deadlines and rejection of late results. Stored content is checked again before activation. Opening the Mods database and staging a pack have regression coverage for browser quota errors, rollback and retry. Physical storage exhaustion and the browser check of worker creation and termination on all three installation paths remain open. The published image builds the page and worker
  with the same source commit. A two-release fixture verifies that the first
  release still identifies itself correctly after the second is built.
- [ ] **Mods menu:** Browse/Installed/Updates, search/categories/details, progress,
  local import, errors, keyboard/touch, localization and deployment controls.
  *Done and tested:* all of these; strings are in `ui-en.json` (English, the only
  shipped language). *Not done:* previews in Browse (the catalog contract has no
  preview field; an installed pack shows its own) and checks on real phones (touch
  is checked in desktop Edge at phone sizes). With Mods enabled, Help > Licence
  lists installed versions, including disabled versions, from the browser store.
  Selecting a version verifies the local pack and shows its full author list,
  licence and individual notice files. The dialog presents each notice as plain
  text. Selecting a pack requires no catalog connection. Focused dialog and
  local-import tests cover switching packs during a read, closing the dialog,
  a failed store, and full notice text beyond the Mods details preview limit.
  Credits remain readable after an engine upgrade for packs pinned to an older
  build. The ordinary content reader still enforces the running engine version.
  The offline stage of the MAIN/WORKER Mods browser check includes Help > Licence;
  execution with these controls is pending.
- [ ] **Content adapters:** implement and test skins/music/editor scenes first,
  then supported breeds, toys, clothes, hosts and remaining registered types.
  This order does not remove the other categories from the final scope.
  *Done and tested on both runtimes:* Case skins and Music Box tracks, each
  through install, restart, use, the game's own save and close, reload and
  removal. [Editor playscenes](#editor-playscenes-in-packs) mount read-only after
  filename and content validation. [Local breed packs](#local-breed-packs) can
  supply an independent breed when breed imports are enabled. Both adapters have
  local integration tests. Their prepared browser workflows still need hosted
  results. Pack-provided toys, clothes and hosts remain open. Pack tracks are
  ordinary music because the manifest has no romance-song role.
- [ ] **Save lifecycle:** exact lockfile backup/restore, missing-pack recovery,
  uninstall checks and save-aware version release. Storage-level monotonic retention
  and two-page selection compare-and-swap are tested. *Done and tested:* uninstall
  checks (required by another pack, named by a saved option or chosen in the
  running game, enabled, mounted by a running game in any tab) and release of a
  version after them. Player backups include an exact selection lockfile. Restore
  can reuse installed versions or ask the player for a missing `.petzmod` when
  local import is enabled. Including redistributable package bytes directly in
  the ZIP and running the cross-device browser acceptance remain open.
- [ ] **Release gates:** MAIN and WORKER public install→restart→use→save→reload,
  update/rollback and safe removal for every supported category. Verify original
  `.pet/.dog/.cat` round trips, room stock/spawn behavior and zero-owner shutdown.
  Toy coverage includes Case discovery → construction → use → save/reload →
  retirement, with selector and case-insensitive native-path identity intact.
  Exercise malicious archives, corrupt hashes, cycles/conflicts, storage quota,
  interrupted downloads, rate limits, offline startup and changed catalog content.
  Test iPhone Safari and Android Chrome touch/storage constraints and measure
  startup, runtime memory and frame-time impact with representative pack sets.
  *Exercised for skins and music with synthetic packs:* the MAIN and WORKER
  install → restart → use → save → reload → update → safe removal cycle, malicious
  archives, corrupt hashes, cycles and conflicts, the store's own quota, interrupted
  and cancelled downloads, rate limits, a failing or absent catalog, changed catalog
  content, a damaged stored pack and an unfinished start. *Not exercised:* a
  published catalog, real phones, physical storage exhaustion, and measurements
  of startup, memory and frame time with large packs.

Repository URL/visibility, publication host and initial reviewed packs are
release setup decisions; they do not block implementing the schemas and local
installer. Default recommendation is one curated catalog, no account requirement
for public browsing, and no arbitrary user-entered remote catalog URLs in v1.

## Options > Mods

**Mods...** (a port addition, command 61205, control key `menu.options.mods`) opens a
classic window inside the game area. It exists only when the deployment turns the
feature on ([deployment settings](../../setup/deployment-settings.md#mods)); otherwise the
Options menu is as before. The design, the package format and what remains to be
built are in [Mods catalog and resource packs](mods.md).

A mod here is a resource pack: data only. Two kinds of content are supported:
**Case skins** and **Music Box tracks**. A pack of any other kind is listed as not
supported and cannot be installed.

The window has three views, chosen with the buttons at the top (Left and Right move
between them):

- **Browse** lists the deployment's catalog. The search box filters by name, the
  list beside it by category, and Refresh reads the catalog again. Choosing a mod
  shows its details: author, licence, categories, version (a list when several are
  published), size, what it requires and what it cannot be used with. **Install**
  first shows what would happen (every pack that would be downloaded, the total
  download size and the packs that would be enabled or replaced) and installs only
  after **Install Now**. A version this game cannot use says so with a code and has
  no Install button. Without a catalog, or when it cannot be reached, the view says
  so; an unreachable catalog shows the list saved at the last successful read.
- **Installed** lists what this browser holds, each with one of the states
  Enabled, Downloaded, Pending restart, Missing dependency or Failed validation.
  The details offer **Disable** for an enabled mod and **Enable** and **Remove**
  for the others. **Import Package...** (when the deployment allows it) adds a
  `.petzmod` file from this device; it is checked exactly like a download and
  enabled when the mods it requires are installed.
- **Updates** does nothing until **Check for Updates** is pressed. It then asks the
  catalog about the catalog mods installed here and lists newer versions; **Update**
  installs the chosen one in place of the enabled version. A mod withdrawn from the
  catalog, or one whose published bytes changed under the same version, is reported
  and left as it is. Nothing is ever updated without the player.

Installing, enabling, disabling and updating never change the running game. The
window shows "Changes are used the next time the game starts" with **Restart Now**,
which runs the game's own close (its quit question, the save of pets and options)
and then starts the page again. A reload or the next visit has the same effect.

While something is downloaded or checked, the window shows the step, a meter for
downloads and **Cancel**. A failure shows a sentence, a stable code and a report
(the code, the pack and version, the detail and the build) with **Copy Report**; the
report stays on this device and holds no local file paths. Whatever fails before the
last step leaves the enabled set exactly as it was.

What the game does with an enabled pack:

- **Music Box tracks** join the box's song list under the track's name from the
  pack (the last part of its target, such as `chime`), in the lid's menu and in the
  [Jukebox](../../interface/music-box-jukebox.md#music-box-jukebox). A pack track is ordinary music: it is never one of
  the romance songs, whatever its name.
- **Case skins** are offered by [File > Select Skinz](menus.md#file--select-skinz): the
  picker gains a list, "Skin from an enabled mod", above its file input. Choosing
  one applies it as an imported bitmap is applied; the choice is saved with the game
  options when the game closes.

A pack that cannot be loaded when the game starts (its stored bytes no longer match
their hashes, a pack it requires failed, or one of its file names is already taken)
is left out, together with every pack that requires it. The game starts, a notice
over the game area names the packs, and Installed shows them as Failed validation.
If a start with mods never reached a running game, the next start leaves all mods
out and says so; the window then offers **Return to Previous Set** (the set enabled
before the last change) and **Try Again**.

Removal protects what the game still needs:

- a mod another enabled mod requires cannot be disabled first;
- a mod whose skin the Case uses (the saved choice, or one chosen in the running
  game) cannot be disabled, updated or removed: choose another skin, restart, then
  try again. Without this the original fallback would apply (a missing skin file
  makes the Case use its default skin), but the window refuses instead of relying
  on it. Music Box tracks are not referenced by any save: the box lists the files
  present at each start;
- an enabled mod cannot be removed, and a disabled one cannot be removed while a
  running game (in any tab) still has it loaded: restart, then remove it.

The window can be used with the keyboard alone (Tab stays inside it, Up and Down
move through a list, Escape closes) and by touch; on a small screen it is reflowed
like the other port panels, with 44-pixel controls. Mod names, descriptions and
catalog text are untrusted and shown only as plain text; an installed pack's
preview is a checked PNG.

With no pack enabled, a start reads two settings keys and nothing else: no mods
code is fetched and no store is opened, on either runtime.

## Refresh and update behaviour

Two behaviours of the Mods window's refresh and update steps, each with its check.

- **A failed refresh beside a successful Browse.** A failed Mods refresh can overlap the first successful Browse
  request. After its cache read finishes, Refresh compares the result with the live verified catalog, so the older
  result does not replace it. Tests cover an empty cache and an older catalog in storage. Browse also checks
  archive and manifest identity when an installed pack has the catalog ID and version: a different local archive
  stays in Installed and is marked unavailable for that catalog release.
- **The update preview.** Selecting a release in **Mods → Updates** previews the full download, dependencies and
  replacements before the player presses Update. Switching rows cancels the earlier preview, and the button
  submits the exact plan shown for that release. A component test delays one catalog response until after the
  newer selection completed. The hosted browser check inspects the preview before installation; no run of it is
  recorded here.
- **Repeated opens.** The Mods dialog handles repeated opens during installer start-up and restores the selected
  preview after a tab switch. Component tests cover both, including an older image read that completes after its
  replacement.
