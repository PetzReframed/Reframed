# Browser-owned pets and breed packages

[Documentation](../README.md) | [Project](README.md)

**Status:** the game page stores imported and saved `.pet` files in IndexedDB
through an immutable, SHA-256-verified file library, which also has a tested ZIP
backup and restore module. The page has one Back up / Restore pair for
stored pets and playscenes (below); list, download, delete and storage-usage
controls, per-pet records beyond the filename, client-only processing and
hosting are still a plan. This does not establish complete native save compatibility or
the final hosted privacy contract.
[Browser pet storage](../petz/interface/file-storage.md) describes what players see.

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

## Implemented: native pet storage

Starting a game reads and verifies at most two saved pet files concurrently. The original storage order determines the mounted roster even when the second read finishes first. If a read fails, the store starts no further pet reads and waits for its active sibling before releasing the shared lock. The next start can retry the full roster. Size-limited report and backup reads still check their budgets one file at a time.

[`browser-native-pet-storage.js`](../../web/petz/browser-native-pet-storage.js) keeps
the game's pet files. Its `petz-native.pet-heads.v1` database maps each
lowercased filename to its current content ID, display name and signed 32-bit
file times; the bytes live in the file library below
(`petz-native.pet-heads.v1.blobs`).

- A commit first stores the new bytes, then publishes the new head in a separate
  transaction only if the head still names the expected prior content ID. A
  failed or conflicting commit never replaces the prior head, and two pages
  cannot silently overwrite each other's newer copy.
- Filenames must be bounded ANSI `.pet` names that Windows would accept, because
  the original code sees them as `C:\Petz\Adopted Petz\<name>`.
- At startup [`browser-native-pet-persistence.js`](../../web/petz/browser-native-pet-persistence.js)
  mounts every stored pet in that folder. The original save routine's writes are
  committed through the store, keeping each file's creation time; a failed write
  goes to the original retry dialog.
- The Petz 5 import of File > Local Files' Petz folder (File > Import From >
  Petz 5..., a port addition, where that window cannot be opened) commits a
  picked file under its own name. An existing name is rejected and left
  unchanged.

`tests/petz/check_browser_native_pet_storage.py` covers exact bytes, versioned
commits, conflicts, an injected quota failure, reopening and two concurrent
owners against real IndexedDB.

## Implemented module: file library and ZIP backup

These modules back the pet storage above. Their download, deletion and backup
operations are not yet reachable from the game page.

- [`browser-file-library.js`](../../web/petz/browser-file-library.js) stores immutable
  Blobs and metadata in IndexedDB, using SHA-256 content identity. Identical
  bytes retain the first entry; different bytes with the same filename coexist.
- Local validation uses the existing 16 MiB pet and 64 MiB PE-file bounds.
  Breed-file classification follows the extension after PE validation; this
  does not prove species compatibility or custom-breed playability.
- Successful writes resolve after transaction completion. Reads verify stored
  shape and content digest. Quota, blocked/version-change, aborted-operation and
  closed-library failures are explicit; there is no silent memory or
  localStorage fallback.

[`browser-file-backup.js`](../../web/shared/browser-file-backup.js) defines a
**standard ZIP** backup, version 1:

```json
{
  "format": "petz-file-library",
  "version": 1,
  "files": [{"id": "<sha256>", "name": "example.pet", "kind": "pet", "size": 123, "importedAt": "2026-01-01T00:00:00.000Z"}]
}
```

The archive contains `manifest.json` and binary `files/<sha256>` members.
Original filenames remain metadata rather than archive paths. `importedAt`
is a canonical ISO timestamp. Restored files preserve the stored bytes.

- Export captures a consistent library snapshot and verifies its bytes before
  publishing the ZIP. There is no silent omission of oversized or invalid files.
- Restore validates the complete archive, metadata, paths, sizes, CRCs,
  SHA-256 identities and supported file contents before one atomic readwrite
  transaction. Duplicate contents are checked against existing bytes; existing
  valid metadata wins. Same-name files with different content coexist.
- Restore never deletes existing entries. Quota/constraint errors, closure,
  version changes and aborted transactions report failure and preserve the
  pre-restore library.
- Inclusive limits are 256 MiB for the ZIP itself, 256 MiB for the sum of
  expanded **file entries**, and a separate 4 MiB manifest (up to 260 MiB combined
  expansion). There are at most 4,096 files with names up to 1,024 UTF-8 bytes;
  each pet is at most 16 MiB and each cat/dog package at most 64 MiB.
- Streaming inflation enforces actual output limits, not just declared sizes,
  using compressed chunks of at most 1 KiB and a 128 KiB no-progress input limit.
  These are safety bounds, not a guarantee of sufficient browser memory/quota.
- ZIP processing stays in the browser with checked-in MIT-licensed
  [fflate 0.8.2](../setup/browser-dependencies.md). There is no runtime CDN, Node.js
  requirement, server archive processing or custom-data upload.

The library and backup suites (`tests/petz/browser-file-library.test.js`,
`tests/petz/browser-file-backup.test.js`) run in the browser script suite at
`/tests/scripts`. The backup does not include the pet-storage heads, so a
restored library does not by itself bring pets back into the game.

## Implemented: Editor playscene storage

[`browser-native-playscene-storage.js`](../../web/petz/browser-native-playscene-storage.js)
keeps playscenes the Editor saves (`C:\Petz\Resource\Area\<name>.env`) in
`petz-native.playscenes.v1`, separate from the pet databases.

- Each record holds the bytes, SHA-256 content ID, display name and signed
  32-bit file times in one transaction.
- Names follow the pet store's bounded ANSI rules, `.env` only.
- Content must start with the Playscene Editor header that
  `UserAreaFindFiles::Accept` checks.
- A commit replaces a record only while it still names the content its writer
  started from.
- Files are committed when the native ofstream closes, and restored before
  startup (about 1 ms with an empty store, 1.5 ms with five playscenes).

The store's ZIP backup reuses the container above:

- manifest `{"format":"petz-playscenes","version":1,"playscenes":[{"id","path","size","ctime","mtime"}]}`;
- each `path` must be `Resource\Area\<name>.env`, with exactly one filename
  component;
- restore validates the whole archive, each playscene with the
  [strict reader](../petz/interface/file-storage.md#playscenes), then adds new names in one
  transaction;
- a stored playscene with the same name is kept.

`python -m tests.petz.check_browser_native_playscene_storage` checks the store
against real IndexedDB: exact bytes and times after reopening, conflicts and
quota failures that keep the prior record, compare-and-swap across two
connections, name and header validation, the restore order, and the backup's
round trip and rejections.

This archive is separate from the file-library backup. The page uses the
combined player backup below instead. **Privacy:**
playscenes that embed imported pictures or sounds will carry custom player
bytes. The custom-data rules above then apply to the Editor's Browse import,
the store, this backup and error reports.

## Implemented: player backup on the game page

Photo and upload restores check the filenames in the archive through their IndexedDB indexes. Another tab can add or remove files while pictures are being encoded. Before publishing a batch, Restore checks for any newly missing names and prepares those files too. The final transaction keeps any name that is already present. Each photo or upload is counted as imported, already present with the same contents, kept with different contents, or skipped. Frame pictures are restored individually by content ID. When another tab adds the same picture during preparation, Restore keeps that tab’s record, including its label and favorite star.

Local Files restores Case skins and palettes under the same name-preservation rule. It packs each missing picture outside IndexedDB and rechecks the current names after packing. A skin deleted during that work is restored, and a same-name replacement survives. Restore checks the current file-count and byte limits before committing all new metadata and file bytes together.

The page's **Back up** and **Restore** buttons (port additions) move every
stored pet, Editor playscene and photo through one ZIP,
[`browser-player-backup.js`](../../web/petz/browser-player-backup.js),
loaded only when a button is used. It uses the file library's bounded STORE
container (`encodeBackupArchive` / `decodeBackupArchive` in
`browser-file-backup.js`) with named members instead of `files/<sha256>`:

- `Pets/<name>.pet`: an Adopted Petz pet's exact stored bytes, under its stored
  file name (UTF-8 member names, ZIP flag bit 11 for non-ASCII).
- `Pets/<folder>/<name>.pet`: a pet in RunAway Petz, Returned Petz, Invalid
  Petz II Petz or Petz Missing Breedz.
- `Playscenes/<name>.env`: an Editor playscene's exact bytes.
- `Photos/<name>.bmp`: a stored Petz Photo or postcard's exact bytes
  (`petz-native.photos.v1`, `browser-native-photo-storage.js`).
- `Settings/storage.json`: the game's `localStorage` keys (native options and
  option files, the room checkpoint with the Case's toys, and the `petz-port.`
  settings) as `{"format":"petz-browser-settings","version":1,"entries":[[key,value],…]}`
  in key order. Present only when the browser holds such keys.
- `backup.json`, the list Restore uses:

```json
{"format":"petz-player-backup","version":1,
 "pets":[{"id","path","size","ctime","mtime"}],"playscenes":[{"id","path","size","ctime","mtime"}],
 "photos":[{"id","path","size","ctime","mtime"}],
 "uploads":[{"id","path","size","ctime","mtime"}],
 "settings":{"id","size","keys"}}
```

- `Local Files/Skinz/<name>.bmp` and `Local Files/Songz/<name>.wav`: the player's own skins and songs
  (File > Local Files..., store `petz-local-files.v1`), listed in an optional `localFiles` section of
  `backup.json` with the same entry shape, paths `Skinz\<name>.bmp` and `Resource\Songz\<name>.wav`.
  The section is written only when the store holds files; see
  [local files](../interface/local-files.md#how-local-files-are-stored).
- `uploads` and `settings` are optional sections; a backup made before either
  existed still restores. Restore writes files only where the name is not stored
  yet, but a settings section replaces this browser's game keys as one set, and
  only after the player confirms it; see
  [Backing up and restoring](../interface/backup-and-restore.md#backing-up-and-restoring).

- Paths in `backup.json` are relative to `C:\Petz`. A pet path is one of the
  five stored pet folders (Adopted Petz, RunAway Petz, Returned Petz, Invalid
  Petz II Petz, Petz Missing Breedz) plus one `.pet` name; a playscene path is
  `Resource\Area\<name>.env`. A photo path is
  `PetzPix\<name>.bmp`. `id` is the SHA-256 of the bytes. Stored names
  are unique within a folder (as Windows compares them), so two members cannot
  share a name; Back up stops if they ever would. Two pets with equal bytes are
  two members.
- Restore checks the whole archive first: container limits and CRCs, member
  names (only `backup.json`, `Pets/[<folder>/]<name>`, `Playscenes/<name>`
  and `Photos/<name>`), the list, every size and SHA-256, pet contents
  (`inspectPetAppearance`), the playscene header, that each photo is a whole
  saved bitmap (`BM` and a size field equal to its length), file times and
  duplicate names, and that each member is exactly the file its list entry
  names (no extra, missing, renamed or replaced member). Nothing is written if
  any check fails. Then pets (library bytes, then one head transaction),
  playscenes (one transaction) and photos add only names not stored yet, in
  that order; a stored item with the same name is kept in each store. The three
  stores are separate databases: a failure after the pets (or the playscenes)
  commit leaves the later stores unrestored, and repeating the restore
  completes it.
- Restore is available only while no game runs (before Run, or after Close
  game). The original reads these folders only at startup, and a running game's
  later save under a restored name would conflict; for a playscene that
  conflict fails the application.
- The older single-kind archives (`petz-file-library`, `petz-playscenes`) and
  the earlier unreleased content-addressed player layout (`manifest.json` with
  `files/<sha256>`) are not accepted; none of them was ever released.
- Not included: stored pictures, imported breed files and unsaved pet changes.

**Privacy:** the archive is built and read in the browser and downloaded
through a blob URL. It holds filenames, file times and full bytes, including
custom pictures or sounds embedded in playscenes; the custom-data rules above
apply to it.

## Existing integration boundaries

These links describe the inspected checkout; the implementation is still moving.
Function names are included so the boundaries remain findable as line numbers move.

| Existing boundary | Evidence and consequence |
| --- | --- |
| Game pet storage | [`web/petz/browser-native-pet-storage.js`](../../web/petz/browser-native-pet-storage.js), `commit` and `loadFiles`, keys pets by filename only. There are no per-pet records, dependency bindings or gameplay-state records beyond the `.pet` bytes the original save routine writes. |
| Local `.pet` inspection | [`web/petz/pet-save.js`](../../web/petz/pet-save.js), `inspectPetHeader`, `inspectPetAppearance`, and `readPetWhole`, reads `Blob` bytes locally. It has a 16 MiB whole-file cap and reconstructed header/payload checks. The header exposes species, breed name, character ID, and definition path; these are useful hints, not unique storage IDs. |
| Local breed/data editing primitives | [`web/petz/breed-file.js`](../../web/petz/breed-file.js), `inspectBreedFile` and its PE layout reader, supports bounded PE32 resource inspection/copy editing with a 64 MiB cap. [`web/petz/pet-document.js`](../../web/petz/pet-document.js), `PetDocument`, retains original/current bytes with validated revisions and bounded in-memory undo. Neither establishes persistent breed-library registration or complete game import support. |
| Current definition-request boundary | [`web/petz/individual-model.js`](../../web/petz/individual-model.js), `loadDefinition`, posts adult/juvenile LNZ and animation/frame selection to `/api/individual-preview/{breedId}`. The optional preview in the `/pets` inspector ([`web/petz/pet-preview.js`](../../web/petz/pet-preview.js)) uses this loader. Import-time file inspection is local; rendering is not yet entirely local processing. |
| Python response generation | [`server/shared/server.py`](../../server/shared/server.py), `do_POST`, bounds individual requests to 1 MiB and calls `AssetStore.individual_model`, `TextureLibrary.individual`, and optionally `individual_raw_resources`. [`server/petz/textures.py`](../../server/petz/textures.py), `individual`, generates response textures without the persistent `clip`/`save` path. This inspected handler has no custom-file write step; that is not a hosted infrastructure audit. |
| Breed and shared resource lookup | [`web/petz/individual-model.js`](../../web/petz/individual-model.js), `resourceBreed`, requires a unique case-insensitive breed-name/species catalog match and rejects stock fallback. [`server/petz/assets.py`](../../server/petz/assets.py), `AssetStore`, derives catalog IDs from species and a truncated hash of lowercase filenames, not content. Those IDs cannot identify different custom packages with the same filename. |
| Data parsing, not native execution | [`server/petz/assets.py`](../../server/petz/assets.py), `PeFile`, reads x86 PE32 resource directories as bytes. `_definition_model` uses breed palettes plus species BHD/BDT/master LNZ; `individual_model` currently requires resolved embedded definitions and rejects file inheritance. Raw frame directories/groups already have browser consumers in [`web/petz/native-individual-resources.js`](../../web/petz/native-individual-resources.js). Moving storage alone does not replace Python's geometry, texture, and resource work. |
| Local installation bundle is not a deployment allowlist | [`server/petz/import_assets.py`](../../server/petz/import_assets.py), `import_assets`, copies an installation's resource inventory, adds extracted command/remap data, and checks a manifest. An installation can contain custom resources. [`server/shared/server.py`](../../server/shared/server.py), `PET_SAMPLES`, also exposes locally supplied sample copies (a male dog and a female cat). Their names alone do not establish shipped provenance; do not publish `local/pet-samples` wholesale. |

## Browser storage choice and limits

### Simple default: one IndexedDB database

Store immutable `Blob` payloads and small structured records in one database.
IndexedDB provides asynchronous reads/writes, browser-managed binary storage,
indexes, and transactions spanning file records and roster metadata. It avoids
base64 inflation and synchronous `localStorage` serialization on the render path.
Use `localStorage` only for small settings, such as the game's option files and
the frame-rate choice, not pet bytes, backups, or authoritative roster state.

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

The game page shows no storage status yet. Storage UI added to it must meet
these requirements:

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
   [`TextureLibrary._resource_named`](../../server/petz/textures.py) searches breed,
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
separately from source retention; [`PetDocument`](../../web/petz/pet-document.js) already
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

Future migrations should be small and transactional for metadata. For expensive
payload transformations, retain originals and stage validated replacements
before atomically switching references. Refuse writes from an older application
that does not understand a newer schema/state; provide a recoverable message,
not an automatic reset.

## Export/import backup is part of the first usable release

The file library already provides original downloads and versioned **ZIP
backups** (above); the page offers the combined player backup, but the library backup itself is not on the page. Extend the backup to include manifest, hashes, complete custom dependency bytes,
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

Done differently: the hourly dark-blue tip that pointed to
**File > Back Up...** was replaced by a
[backup reminder window](../interface/backup-and-restore.md#the-backup-reminder) with its own
Download, a choice of when to be reminded again and "Don't show this again";
the enabled-by-default **Backup reminders** checkbox in General Options stays
and turns the reminders on again.

## Client processing and static hosting

Keep Python as an offline reference/conversion tool for approved base assets,
not a processor that receives custom files in the final hosted build.

1. Introduce a narrow resource-provider boundary for content lookup and model
   loading. Separate immutable approved base resources from browser custom
   records, while preserving existing renderer/resource ownership and disposal.
2. Reuse the browser `.pet` and PE inspection primitives; port remaining required
   LNZ/model/palette/texture parsing from Python into tested client code.
   [`server/petz/assets.py`](../../server/petz/assets.py) and
   [`server/petz/textures.py`](../../server/petz/textures.py) are parity references, not proof that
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
5. Remove the custom-definition POST dependency from the inspector.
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

Import already adds a stored file rather than replacing a slot, and the original
code decides which stored pets come out, as it does with its Adopted Petz
folder. Per-pet records, resource bindings and gameplay state beyond the `.pet`
bytes remain open; see the phases below.

## Phased implementation and acceptance gates

These are end-to-end acceptance gates, not a list of wholly unstarted phases.
Phase 1 already has the game's native pet storage and the tested file library
with ZIP backup and restore described above; their export, backup and storage
controls are not yet in the game UI. Gameplay-state/roster backup and the
remaining phases are still open; passing file-library tests does not establish
those broader guarantees.

| Phase | Scope | Acceptance gate |
| --- | --- | --- |
| 1. Storage contract and recovery | IndexedDB records, original-byte retention, single-file import/export, library backup/restore, capability/error UI. No public custom rendering through the Python bridge. | Reload preserves exact bytes and stable IDs. Original export hashes match import. Restored backup reconstructs roster/dependencies/state in a clean origin. |
| 2. Local package library and roster | Multiple stored pets, one active selection, explicit dependency binding, duplicate/conflict handling, safe deletion and revisioned saves. | Same name/different bytes coexist; duplicate bytes deduplicate without merging pet identity. Missing breeds stay recoverable, no stock fallback occurs, deleting a shared breed is blocked/warned, and two tabs cannot overwrite newer revisions silently. |
| 3. Worker parsing and client resource provider | Port remaining required Python processing; use approved static resources; preserve current supported-format constraints. | Local fixtures match current Python outputs for supported `.pet`/`.cat`/`.dog` models, textures, seeded LNZ, and raw frame selections. Malformed/cyclic/oversized PE resources and stale/cancelled jobs fail safely with responsive UI and no replacement of valid state. |
| 4. Hosted cutover | Curated static build, approved shipped `.pet` sample provenance, remove custom-definition requests, verify remaining gameplay resource paths. | Import, inspect, preview, switch, edit, save, export, and restore produce no network request containing custom bytes/definitions/metadata. The game and the inspector work within documented support without custom POSTs. Server/CDN inventories contain only approved static assets; no custom request bodies or derivatives appear in logs/caches/backups. |
| 5. Failure and scale hardening | Measured storage/memory budgets, cross-browser recovery, optional OPFS only after evidence. | Quota exhaustion, denied persistence, unavailable/private storage, aborted transaction, worker failure, schema upgrade blocked by another tab, corrupt blob/cache, interrupted restore, and origin change all retain recoverability and truthful status. Test large shared-package rosters and bounded history without render-loop serialization stalls. |

Use existing parser/document regression tests as the starting evidence:
[`tests/petz/pet-save.test.js`](../../tests/petz/pet-save.test.js),
[`tests/petz/breed-file.test.js`](../../tests/petz/breed-file.test.js),
[`tests/petz/test_assets.py`](../../tests/petz/test_assets.py),
[`tests/petz/test_textures.py`](../../tests/petz/test_textures.py), and
[`tests/petz/test_server.py`](../../tests/petz/test_server.py).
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
