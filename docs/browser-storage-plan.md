# Browser-owned pets and breed packages

**Status:** the storage-only local library, ZIP backup/atomic merge restore,
storage usage/persistence controls and legacy recovery downloads are implemented;
hosting, migration and integrated gameplay-state backups below
are still a plan. This does not
establish complete native save compatibility or the final hosted privacy contract.

## Decision and privacy contract

Use **IndexedDB for custom file bytes and their metadata**, with asynchronous
browser-side parsing in a dedicated worker. Keep the deployment's game assets
static and explicitly allowlisted. Do not create a server-side custom-pet library,
upload directory, user-save database, or derived custom-asset cache.

Among `.pet` files, only verified, shipped base-game samples may be hosted.
A shipped sample becomes a browser-owned instance when adopted or changed:
its new state, edited bytes, exports, and descendants must not be saved back to
the server. Likewise, custom `.cat` and `.dog` packages remain browser-owned.
Static, verified base-game breed/shared resources may be published separately
where redistribution is permitted; inclusion in a local installation is not
evidence that a file is shipped or publishable.

The final hosted contract should be stronger than “we do not save uploads”:

- No custom file bytes, extracted LNZ, names, embedded paths, state, or derived
  custom textures/models are sent to the server.
- Hosting serves application code and approved static base assets only. Static
  request/access logs can still reveal IP addresses and which base resources
  were requested; do not describe the whole website as anonymous.
- No analytics, error reporting, service worker, proxy, or CDN may collect custom
  data. Do not put it in URLs, query strings, logs, or diagnostic payloads.
- “Stored in this browser” is not encryption, an account vault, or a backup.
  Other code executing with this origin's authority can access its data.

**Transitional exception, not the target:** the existing preview sends extracted
definitions to Python. Keeping it temporarily would mean custom data leaves the
browser even if no file is written. It would require explicit disclosure and
opt-in, and auditing the full request path for body logging, proxy buffering to
disk, crash dumps, tracing, response caches, and backups. An in-memory Python
handler alone cannot guarantee no persistent custom server data. Prefer keeping
this bridge in the local-development build and disabling it on the public host;
until client processing is ready, offer local import/storage/export without
claiming unsupported files are playable. Never silently fall back to an upload.

## Implemented first milestone: local file library

The contained **Local files** control in either playroom now imports, lists,
downloads and removes browser-owned `.pet`, `.cat` and `.dog` files. It is
separate from the active playable pet and the two legacy save slots.

- [`browser-file-library.js`](../web/browser-file-library.js) stores immutable
  Blobs and metadata in IndexedDB, using SHA-256 content identity. Identical
  bytes retain the first entry; different bytes with the same filename coexist.
- Local validation uses the existing 16 MiB pet and 64 MiB PE-file bounds.
  Breed-file classification follows the extension after PE validation; this
  does not prove species compatibility or custom-breed playability.
- Successful writes resolve after transaction completion. Reads for download
  verify stored shape and content digest. Quota, blocked/version-change,
  aborted-operation and closed-library failures are explicit; there is no
  silent memory or localStorage fallback.
- Downloads preserve the imported bytes, and confirmed deletion removes only
  the library copy. Library operations do not upload custom data or replace
  the active pet. Exporting an original file does not export later gameplay
  progress from the separate legacy save slots.
- The overlay shares contained modal behavior: keyboard focus, inert background,
  gameplay freeze and audio suspension/restoration. It is checked at
  320/375/1280px.

Validation includes 13 isolated real-IndexedDB groups and UI workflows using
actual pet, cat and dog files: reopen persistence, byte-exact downloads,
duplicates, removal, failures and unchanged playable slots/source files.
The full registered browser suite passes 3,363 groups; original UI, audio and
carry/timing regressions also pass.

## Implemented second milestone: file-library ZIP backups

The user-selected container is **standard ZIP**. The contained library dialog
exports every stored file and its metadata, and restores a selected archive by
merging into IndexedDB. This version does **not** include the two legacy save
slots, active-pet progress, future instances/roster or dependency resolution.

[`browser-file-backup.js`](../web/browser-file-backup.js) defines version 1:

```json
{
  "format": "petz-file-library",
  "version": 1,
  "files": [{"id": "<sha256>", "name": "example.pet", "kind": "pet", "size": 123, "importedAt": "2026-01-01T00:00:00.000Z"}]
}
```

The archive contains `manifest.json` and binary `files/<sha256>` members.
Original filenames remain metadata rather than archive paths. `importedAt`
is a canonical ISO timestamp. Individual downloads and restored files preserve
the imported bytes.

- Export captures a consistent library snapshot and verifies its bytes before
  publishing the ZIP. There is no silent omission of oversized or invalid files.
- Restore validates the complete archive, metadata, paths, sizes, CRCs,
  SHA-256 identities and supported file contents before one atomic readwrite
  transaction. Duplicate contents are checked against existing bytes; existing
  valid metadata wins. Same-name files with different content coexist.
- Restore never deletes existing entries. Quota/constraint errors, closure,
  version changes and aborted transactions report failure and preserve the
  pre-restore library. Intentional closure/version-change reasons are not hidden
  by secondary request-abort errors.
- Inclusive limits are 256 MiB for the ZIP itself, 256 MiB for the sum of
  expanded **file entries**, and a separate 4 MiB manifest (up to 260 MiB combined
  expansion). There are at most 4,096 files with names up to 1,024 UTF-8 bytes;
  each pet is at most 16 MiB and each cat/dog package at most 64 MiB.
- Streaming inflation enforces actual output limits, not just declared sizes,
  using compressed chunks of at most 1 KiB and a 128 KiB no-progress input limit.
  These are safety bounds, not a guarantee of sufficient browser memory/quota.
- ZIP processing stays in the browser with checked-in MIT-licensed
  [fflate 0.8.2](../web/vendor/README.md). There is no runtime CDN, Node.js
  requirement, server archive processing or custom-data upload.

Validation adds 23 real-browser ZIP groups, including actual over-limit
decompression, corruption, duplicates, aborts and lifecycle failures. UI checks
extract the download using a standard ZIP reader, restore into a clean library,
compare exact bytes/metadata, merge duplicates and same-name files, and verify
error recovery, containment, audio state and unchanged legacy slots.

Legacy migration, roster linkage, worker parsing, integrated gameplay-state backup
and custom-breed playback remain unimplemented.

## Implemented migration prerequisite: legacy recovery downloads

**Local files -> Legacy save recovery** downloads each existing localStorage slot
separately, without parsing or validating its contents:

- Original-copy: `petz-online.original-copy.v1`, downloaded as
  `petz-original-copy-recovery.json`.
- Prototype: `petz-online.prototype.v1`, downloaded as
  `petz-prototype-recovery.json`.

The versioned UTF-8 JSON envelope has exactly these fields:

```json
{
  "format": "petz-legacy-save-recovery",
  "version": 1,
  "slot": "petz-online.original-copy.v1",
  "raw": "<exact localStorage string>"
}
```

JSON escaping retains the original string, including whitespace, malformed JSON,
NUL characters and lone UTF-16 surrogates. An empty stored string is exported;
an absent key, denied read or failed download produces an explicit error.
Nothing is written, cleared, normalized, migrated or uploaded. The snapshot is
the saved slot at click time, not a forced save of potentially newer runtime state.

Recovery is independent of the file library's IndexedDB connection and catalog
validation. If application code loads but catalog/playroom assets fail, Local
files remains usable and closing it does not re-enable unloaded gameplay.
This does not promise access when the application itself cannot load.

These envelopes are **not native `.pet` files** and are separate from the
file-library ZIP. There is no recovery-envelope importer yet, no roster record,
and no migration marker. Keep original files, library ZIPs and recovery JSONs
outside the browser; downloading does not prove they were saved safely.

Real-browser checks verify exact decoded strings, malformed/empty/missing slots,
read/download failures, unavailable IndexedDB/catalog/model assets, original
audio freeze/resume and unchanged slot contents. Shared replacement-confirmation
checks retain focus, cancellation, async exclusion and rollback.

## Existing integration boundaries

These links describe the inspected checkout; the implementation is still moving.
Function names are included so the boundaries remain findable as line numbers move.

| Existing boundary | Evidence and consequence |
| --- | --- |
| Two JSON browser slots | [`web/app.js`](../web/app.js), `SAVE_KEY`, `save`, `readSave`, and [`web/original-pet.js`](../web/original-pet.js) use `petz-online.prototype.v1` and `petz-online.original-copy.v1` in `localStorage`. The original-copy record retains adult/juvenile LNZ and nine brain values, not the original complete file. It validates against the server catalog. This is not a file library or multiple-pet roster. |
| Original-copy import | [`web/app.js`](../web/app.js), `importOriginal`/`replaceOriginal`, reads a selected `.pet`, validates whole-file appearance, builds a model, then replaces the single slot. It does not retain the selected `File` in persistent storage. A storage failure is reported separately; the future design must not equate a visible pet with a committed library entry. |
| Local `.pet` inspection | [`web/pet-save.js`](../web/pet-save.js), `inspectPetHeader`, `inspectPetAppearance`, and `readPetWhole`, reads `Blob` bytes locally. It has a 16 MiB whole-file cap and reconstructed header/payload checks. The header exposes species, breed name, character ID, and definition path; these are useful hints, not unique storage IDs. |
| Local breed/data editing primitives | [`web/breed-file.js`](../web/breed-file.js), `inspectBreedFile` and its PE layout reader, supports bounded PE32 resource inspection/copy editing with a 64 MiB cap. [`web/pet-document.js`](../web/pet-document.js), `PetDocument`, retains original/current bytes with validated revisions and bounded in-memory undo. Neither establishes persistent breed-library registration or complete game import support. |
| Current definition-request boundary | [`web/individual-model.js`](../web/individual-model.js), `loadDefinition`, posts adult/juvenile LNZ and animation/frame selection to `/api/individual-preview/{breedId}`. Both original-copy rendering and the optional [`web/pet-preview.js`](../web/pet-preview.js) inspector use this loader. Import-time file inspection is local; rendering is not yet entirely local processing. |
| Python response generation | [`petz/server.py`](../petz/server.py), `do_POST`, bounds individual requests to 1 MiB and calls `AssetStore.individual_model`, `TextureLibrary.individual`, and optionally `individual_raw_resources`. [`petz/textures.py`](../petz/textures.py), `individual`, generates response textures without the persistent `clip`/`save` path. This inspected handler has no custom-file write step; that is not a hosted infrastructure audit. |
| Breed and shared resource lookup | [`web/individual-model.js`](../web/individual-model.js), `resourceBreed`, requires a unique case-insensitive breed-name/species catalog match and rejects stock fallback. [`petz/assets.py`](../petz/assets.py), `AssetStore`, derives catalog IDs from species and a truncated hash of lowercase filenames, not content. Those IDs cannot identify different custom packages with the same filename. |
| Data parsing, not native execution | [`petz/assets.py`](../petz/assets.py), `PeFile`, reads x86 PE32 resource directories as bytes. `_definition_model` uses breed palettes plus species BHD/BDT/master LNZ; `individual_model` currently requires resolved embedded definitions and rejects file inheritance. Raw frame directories/groups already have browser consumers in [`web/native-individual-resources.js`](../web/native-individual-resources.js). Moving storage alone does not replace Python's geometry, texture, and resource work. |
| Local installation bundle is not a deployment allowlist | [`petz/import_assets.py`](../petz/import_assets.py), `import_assets`, copies an installation's resource inventory, adds extracted command/remap data, and checks a manifest. An installation can contain custom resources. [`petz/server.py`](../petz/server.py), `PET_SAMPLES`, also exposes locally supplied Chip/Jester copies. Their names alone do not establish shipped provenance; do not publish `local/pet-samples` wholesale. |

## Browser storage choice and limits

### Simple default: one IndexedDB database

Store immutable `Blob` payloads and small structured records in one database.
IndexedDB provides asynchronous reads/writes, browser-managed binary storage,
indexes, and transactions spanning file records and roster metadata. It avoids
base64 inflation and synchronous `localStorage` serialization on the render path.
Use `localStorage` only for existing-data migration and optional tiny preferences,
not new pet bytes, backups, or authoritative roster state.

Do not implement IndexedDB and OPFS simultaneously. The current 16/64 MiB file
limits do not, by themselves, justify two storage systems. Budget aggregate
library size, concurrent reads, retained revisions, and decoded resources too;
a collection can exceed memory or quota while each file is individually valid.

**OPFS is a later optimization** if measurement shows that large package streaming,
frequent range writes, or worker-side synchronous file access is necessary.
It is origin-private storage, not a user-visible folder or an automatic backup.
Metadata would still need indexing, and file writes plus IndexedDB commits are
not one atomic transaction. An OPFS variant needs immutable staged files,
verified publication through an IndexedDB pointer, and orphan cleanup after a
crash. Avoid this complexity until a measured requirement warrants it.
User-picked File System Access handles may later improve explicit export, but
permissions and browser support make them unsuitable as the mandatory default.

### Honest user-visible behavior

**Implemented:** the contained Local files dialog shows approximate origin-wide
usage/quota from `navigator.storage.estimate()` and queries
`navigator.storage.persisted()`. **Refresh storage info** repeats these read-only
checks; only **Request persistent storage** calls `navigator.storage.persist()`
from a user action. The actual boolean result is reported, never assumed.
Unsupported APIs, missing/invalid estimates and API errors remain visible without
blocking import, export or the file list. Pending checks/requests can be left by
closing the dialog; late results cannot overwrite a newly opened session.
Closing does not cancel a browser permission request already in progress.

The panel explains that estimates cover all site data, are not reserved space,
and do not transfer between origins/profiles. Persistence reduces eviction risk,
not the need for external ZIP backups. Real-browser UI tests exercise native
estimate/status queries at 320/375/1280px, plus injected grant/denial, unsupported
APIs, malformed estimates, permission/query errors, retained user activation and
late completions. Stored file metadata, original bytes, legacy slots and
pause/audio behavior remain unchanged.

The remaining requirements below continue to govern later storage phases:

- Storage belongs to an **origin and browser profile**, not an account or the
  website's name. HTTP/HTTPS, hostname, or port changes create different stores;
  localhost data does not move to the hosted domain. Other devices/profiles
  cannot see it automatically. Plan domain changes with export/import.
- Quotas and eviction policies vary. Use `navigator.storage.estimate()` for
  approximate guidance, not a reservation; every write must handle failure.
  Offer `navigator.storage.persist()` where available, report its actual result,
  and explain that a denied request does not prevent best-effort storage.
- Persistence permission reduces some eviction risks; it does not survive all
  user clearing, profile deletion, browser removal, device loss, or corruption.
  Browser storage is **never the only recommended copy**.
- Private browsing may reject storage or provide a session-limited store which
  disappears later. Do not depend on unreliable private-mode detection. Probe
  actual capabilities, explain limitations, and always expose export.
- If storage is unavailable/full, retain the last committed state and offer
  clearly labelled memory-only use plus immediate export. Never report “saved”
  until the database transaction completes. Do not require destructive clearing
  of the whole library as the recovery path.
- A file picker grants access to selected files, not an installation folder or
  adjacent files. A `.pet` containing a Windows path does not let the site read
  that path. Ask the user to select missing packages explicitly.

## Records, identity, and dependency resolution

Use a small explicit schema rather than turning filenames into paths:

| Record | Minimum contents |
| --- | --- |
| Content blob | SHA-256 of exact bytes, byte length, immutable `Blob`, file-format classification. Hashes support deduplication/integrity, not authenticity. |
| Imported document/package | Generated ID, original display filename, original blob hash, current validated blob hash, revision, parser version/status, species when verified. Preserve unknown bytes. |
| Pet instance | Generated pet ID, source document ID or approved base-sample ID/hash, resource-package bindings, separate versioned browser gameplay state, current revision. Multiple instances may share immutable source bytes. |
| Roster | Ordered pet IDs, active selection (later an explicit set), roster revision. Do not key pets by name, filename, or native character ID. |
| Dependency metadata | Requested resource identities, resolved custom package hashes or base-manifest version/hashes, and unresolved/ambiguous status. |
| Derived cache, if needed | Rebuildable output keyed by source hashes, dependency hashes, parser version, and relevant variation inputs. Not a substitute for originals. |

Keep the IndexedDB schema version, parser version, and gameplay/save-format
version separate. Do not persist live renderer objects, native-memory graphs,
audio nodes, or a `PetDocument` class instance; reconstruct runtime objects from
validated bytes and explicitly supported state.

For `.pet` -> `.cat`/`.dog` lookup:

1. Inspect species, breed-name/path hints and embedded adult/juvenile LNZ.
   Preserve the path as private metadata only; never resolve it as a URL or
   filesystem path, and never fetch arbitrary resources named inside a file.
2. Use exact stored dependency bindings first. For a new import, present
   species-compatible local and approved base candidates using normalized
   filename/breed-name hints. A matching name is only a candidate; conflicting
   content, multiple matches, or inconsistent species require resolution.
3. Bind to the chosen package's immutable content hash and resource identities,
   not its display name. Duplicate bytes can share storage; same-named different
   bytes must coexist without replacement. Explicit package upgrades create a
   new revision and do not silently rebind every pet.
4. Retain saved individual LNZ instead of replacing it with stock breed LNZ.
   Embedded appearance is not necessarily self-contained: palettes, referenced
   BMP textures, master definitions, animation data, and scripts may still be
   needed from a breed or shared species/base package.
5. Resolve only within the bound package and its approved dependency set.
   Mirror and test the current lookup semantics first:
   [`TextureLibrary._resource_named`](../petz/textures.py) searches breed,
   species Rez, then shared Petz Rez, but rejects differing duplicate BMP
   matches rather than simply accepting the first. Preserve type, name/ordinal,
   and language identity; do not invent a universal “custom always wins” rule.
6. If dependencies are missing, retain a useful “stored, needs resources” entry
   and allow export/removal. Show the missing/ambiguous requirement in-game,
   never silently choose a stock lookalike. Unsupported inherited definitions,
   external textures, or extra animation formats remain unsupported until
   their resolution semantics are verified.

Deletion must check references: removing a roster entry is not deleting a breed
package used by other pets. Offer explicit deletion of unreferenced originals
and revisions; do not silently evict user sources. Evict rebuildable caches first.

## Import, commit, recovery, and migration

**Import pipeline:** select files -> bounded worker validation/hash/dependency
inspection -> stage a candidate -> commit bytes, records, and roster membership
in one IndexedDB transaction -> publish the new selection to the UI.
Perform expensive work before opening the short transaction; unrelated async
work can let an IndexedDB transaction become inactive. Missing dependencies may
be committed as an explicit incomplete state, but malformed bytes must not
replace a valid current document.

For edits, retain original bytes and write a new immutable current revision
before switching the document pointer in the same transaction. Preserve the
last known-good revision through failure/recovery. Bound optional undo/history
separately from source retention; [`PetDocument`](../web/pet-document.js) already
demonstrates revision checks and bounded in-memory undo, not disk atomicity.
Game-state autosaves update small state records, not a rewritten complete breed
blob every frame. Suspend, pause, and tab close must not be the only save triggers.

Use transaction completion as the visible save boundary, with revision checks
to reject stale edits from another tab. A tab notification mechanism may prompt
reload, but the database revision comparison is authoritative. Coordinate schema
upgrades through IndexedDB version-change/blocked events; do not delete a
database because another tab has it open.

On read/import, validate record shape, byte length, dependency references and
applicable content/native checksums. Rebuild corrupt derived caches. Isolate a
corrupt source/record from the roster without overwriting other pets; offer raw
recovery export clearly labelled unvalidated, re-import, and last-good revision.
Checksums detect inconsistency, not malicious authenticity. Transaction atomicity
does not make storage immune to browser/device failure.

For existing `petz-online.original-copy.v1` data:

- Recovery-envelope export before migration is implemented above. Migration must
  parse without modifying the slot and retain invalid or unsupported content for
  recovery rather than clearing it.
- Import a valid slot once as a **legacy appearance/state-only pet**, using a
  deterministic migration marker in the same transaction to prevent duplicates.
  Match known base resources explicitly; unavailable catalog data leaves a
  recoverable unresolved entry rather than causing deletion.
- The old record has no full `.pet` bytes. Do not fabricate a lossless original
  or claim compatible `.pet` export; invite re-selection of the source file.
- Leave the prototype slot separate. Do not confuse its approximate state with
  native `.pet` fields. Retain the legacy key until migration has been verified
  and the user deliberately approves cleanup.

Future migrations should be small and transactional for metadata. For expensive
payload transformations, retain originals and stage validated replacements
before atomically switching references. Refuse writes from an older application
that does not understand a newer schema/state; provide a recoverable message,
not an automatic reset.

## Export/import backup is part of the first usable release

Individual original downloads and versioned **file-library ZIP backups** are
implemented above. Extend the backup to include manifest, hashes, complete custom dependency bytes,
pet instances, roster, and supported gameplay state. Deduplicate shared package
payloads. Include base-manifest IDs/hashes; disclose any dependence on future
availability of approved base assets rather than promising a fully standalone
backup. Do not require a server to assemble, store, or restore the archive.

Retain the documented ZIP container with a manifest and binary entries to avoid
base64 expansion; version the schema when adding gameplay state. Restore must
validate versions, hashes, entry counts, per-entry/total expanded sizes, duplicate
identities, and unsafe paths before publication; reject archive traversal and
decompression bombs. Plan capacity for old and staged data.

Restore should stage a complete manifest and commit the new library references
atomically. A larger chunked restore must keep staged blobs unreachable until
one final metadata publication, with cleanup on abort. Default to a merge
preview, not replacing the existing roster; explicit replacement must preserve
the prior state until commit. Report unresolved base dependencies honestly.

Do not conflate a Reframed library backup with native `.pet` write-back.
Originals must download byte-for-byte; current native files are exportable only
through supported, validated writers preserving unknown fields. Browser-only
gameplay state belongs in the backup even when native fields remain unknown.

Place backup/export actions and reminders in the game UI, especially before
deletion, upgrades, origin moves, and after substantial changes. A download
being requested is not proof that the user saved it safely. Encourage keeping
copies outside browser storage and periodically testing restore. Cross-device
transfer is manual export/import; no automatic synchronization is promised.

## Client processing and static hosting

Keep Python as an offline reference/conversion tool for approved base assets,
not a processor that receives custom files in the final hosted build.

1. Introduce a narrow resource-provider boundary for content lookup and model
   loading. Separate immutable approved base resources from browser custom
   records, while preserving existing renderer/resource ownership and disposal.
2. Reuse the browser `.pet` and PE inspection primitives; port remaining required
   LNZ/model/palette/texture parsing from Python into tested client code.
   [`petz/assets.py`](../petz/assets.py) and
   [`petz/textures.py`](../petz/textures.py) are parity references, not proof that
   all custom package variants are supported. The current raw frame browser
   materialization is a starting point, not complete elimination of Python.
3. Run parsing in a dedicated worker using bytes as data. Never load a PE/DLL,
   invoke native exports, evaluate embedded script text as JavaScript, or execute
   the original executable. Bound sections, entries, recursion, text/bitmap
   sizes, decompression, work time, and total memory. Use request/revision IDs
   and cancellation so old parse results cannot overwrite a newly selected pet.
   Workers prevent UI stalls; they are not a security boundary by themselves.
4. Publish a content-hashed static base manifest for necessary model, raw frame,
   palette/remap, texture, script-data, scene, and sound resources. Move remaining
   dynamic endpoints needed by this workflow to static data plus client
   processing; simply deleting the individual POST is insufficient.
5. Remove the custom-definition POST dependency in both playroom and inspector.
   Disable custom upload endpoints on the hosted deployment. Pin dependencies
   so a base-asset update does not silently alter existing saved pets.

A curated deployment manifest must reject unexpected local/custom files,
including installation additions, private demo copies, and generated custom
derivatives. Cache only approved base assets through hosting/CDN mechanisms.
Browser caches may hold derived custom resources locally, but should use a
separate, disposable namespace and never be treated as backups. Offline custom
library access is feasible; full offline play additionally requires cached base
dependencies and is a separate, explicitly tested capability.

## Multiple-pet integration

Replace “import means replace the one slot” with “import adds a library entry.”
Start with many stored pets and one active pet; simultaneous on-scene pets and
native social/life simulation remain independent implementation work.

Keep selection separate from storage, with per-pet state and resource bindings.
Commit a pet's pending state before switching; if it cannot be saved, keep it
active or offer an explicit unsaved/export choice. Stage the next renderer before
replacing the current one; cancel stale loads, release old resources/audio, and
preserve the library when rendering fails. Shared immutable packages may be
cached once, but mutable animation/state objects must not leak between pets.
Preserve existing pause/import and in-game dialog behavior.

## Phased implementation and acceptance gates

These are end-to-end acceptance gates, not a list of wholly unstarted phases.
Phase 1 already has the tested file library, original-byte import/export, ZIP
backup/atomic merge restore, storage usage/persistence UI and separate legacy
recovery exports described above.
Legacy migration, gameplay-state/roster backup and the remaining phases are still
open; passing file-library tests does not establish those broader guarantees.

| Phase | Scope | Acceptance gate |
| --- | --- | --- |
| 1. Storage contract and recovery | IndexedDB records, original-byte retention, single-file import/export, library backup/restore, capability/error UI; legacy migration. No public custom rendering through the Python bridge. | Reload preserves exact bytes and stable IDs. Original export hashes match import. Restored backup reconstructs roster/dependencies/state in a clean origin. Legacy migration runs once, retains original JSON, and never claims recovered full `.pet` bytes. |
| 2. Local package library and roster | Multiple stored pets, one active selection, explicit dependency binding, duplicate/conflict handling, safe deletion and revisioned saves. | Same name/different bytes coexist; duplicate bytes deduplicate without merging pet identity. Missing breeds stay recoverable, no stock fallback occurs, deleting a shared breed is blocked/warned, and two tabs cannot overwrite newer revisions silently. |
| 3. Worker parsing and client resource provider | Port remaining required Python processing; use approved static resources; preserve current supported-format constraints. | Local fixtures match current Python outputs for supported `.pet`/`.cat`/`.dog` models, textures, seeded LNZ, and raw frame selections. Malformed/cyclic/oversized PE resources and stale/cancelled jobs fail safely with responsive UI and no replacement of valid state. |
| 4. Hosted cutover | Curated static build, approved shipped `.pet` sample provenance, remove custom-definition requests, verify remaining gameplay resource paths. | Import, inspect, preview, switch, edit, save, export, and restore produce no network request containing custom bytes/definitions/metadata. Both playroom and inspector work within documented support without custom POSTs. Server/CDN inventories contain only approved static assets; no custom request bodies or derivatives appear in logs/caches/backups. |
| 5. Failure and scale hardening | Measured storage/memory budgets, cross-browser recovery, optional OPFS only after evidence. | Quota exhaustion, denied persistence, unavailable/private storage, aborted transaction, worker failure, schema upgrade blocked by another tab, corrupt blob/cache, interrupted restore, and origin change all retain recoverability and truthful status. Test large shared-package rosters and bounded history without render-loop serialization stalls. |

Use existing parser/document regression tests as the starting evidence:
[`tests/pet-save.test.js`](../tests/pet-save.test.js),
[`tests/breed-file.test.js`](../tests/breed-file.test.js),
[`tests/original-pet.test.js`](../tests/original-pet.test.js),
[`tests/test_assets.py`](../tests/test_assets.py),
[`tests/test_textures.py`](../tests/test_textures.py), and
[`tests/test_server.py`](../tests/test_server.py).
Add targeted storage/worker tests and, during implementation, focused real-browser
checks for IndexedDB lifecycle/quota and network privacy; mocks alone cannot
establish browser persistence behavior. Do not use real private files in public
fixtures, external services, or diagnostics.

## Open decisions and non-promises

- Confirm which exact shipped `.pet` samples and base resources may be publicly
  distributed. Current local paths and demo names are not sufficient provenance.
- Establish target browsers/devices and realistic library sizes before setting
  aggregate budgets or deciding whether OPFS earns its complexity.
- Define gameplay-state backup evolution and supported native write-back scope.
  Lossless original retention does not mean complete gameplay save compatibility.
- Verify custom resource precedence, languages, inheritance, external texture,
  and additional animation/script variants before promising broad breed support.
- Determine the remaining static data needed for faithful browser-only playback.
  This plan removes server storage/processing dependencies, not unresolved native
  gameplay or rendering work.
- Browser storage cannot promise permanent retention, automatic cross-device
  sync, or recovery after all local copies and exported backups are lost.
