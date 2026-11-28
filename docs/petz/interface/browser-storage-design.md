# Browser storage for Petz files and breeds

Petz keeps the player’s files in the browser profile for the current origin. The native game sees Windows filenames and folders. The browser adapter translates their reads, writes and moves into IndexedDB records. File > Local Files lists adopted pets, downloads the last saved file and removes an eligible pet through the game’s own removal routine. File > Back Up and Restore transfer a collection between profiles or origins. [Player storage](file-storage.md) · [Local Files](../../interface/local-files.md) · [Backup and restore](../../interface/backup-and-restore.md)

## File identity and publication

An immutable blob has a SHA-256 content ID. A pet’s mutable head has its current content ID, filename, folder and native file times. Distinct pets can share identical bytes. A save writes and verifies the bytes before publishing a new head. The head transaction compares the previous ID with the one the writer read. If another tab has saved a new revision or quota runs out, the earlier committed head remains readable. Preserve the native filename limits and folder semantics when adding metadata. [File library](../../../web/petz/browser-file-library.js) · [Native pet storage](../../../web/petz/browser-native-pet-storage.js)

Startup mounts the verified `.pet` files under their saved native folder. It reads up to two files concurrently and preserves the stored roster order. On failure, it waits for active reads before releasing the lock. Size-limited backup and report reads account for each file against their own budgets. [Native pet persistence](../../../web/petz/browser-native-pet-persistence.js)

## Archives and recovery

The file library’s version 1 archive stores `manifest.json` and binary `files/<sha256>` members. Each manifest entry records the ID, original display name, kind, size and import timestamp. Restore checks member names, sizes, CRCs, digests and file contents before committing the merged library. An existing entry with identical bytes keeps its metadata. The bounded library format allows 4,096 files, 256 MiB of expanded file entries, a 4 MiB manifest and a 256 MiB ZIP. [Library archive implementation](../../../web/shared/browser-file-backup.js)

The **player backup** carries the records the game needs to put pets back in their folders. It includes playscenes, photographs, frame pictures, uploads, Local Files, game settings and room inventory. Restore verifies the archive before publishing changes. Individual stores recheck existing names when another tab changes the collection during restore. Exporting a backup creates a copy that the player can keep outside browser storage. [Player backup implementation](../../../web/petz/browser-player-backup.js) · [Archive contents and restore behavior](../../interface/backup-and-restore.md)

## Breed packages and private inputs

The game loads supported `.cat` and `.dog` packages from Local Files. Keep an individual pet’s saved LNZ and its original bytes. The breed package supplies additional resources, which can include textures, palettes and animations. A path embedded in a pet file is a private lookup hint. Package resolution should use a verified local dependency or an approved shipped resource. Multiple candidates need an explicit choice, and a missing breed must leave the saved pet recoverable. Durable hash bindings, package changes and backup compatibility are tracked together. [Supported player breeds](file-storage.md#players-breed-files) · [Dependency tracking](https://github.com/PetzReframed/Reframed/issues/37)

Ordinary local import and gameplay use the browser’s own storage. Rehoming and diagnostic attachments have separate player controls. The development inspector’s optional individual preview sends extracted LNZ to its Python endpoint. That endpoint is excluded from the production game. A local inspector must keep names, embedded paths, custom model data and textures on the device throughout rendering. [Individual preview loader](../../../web/petz/individual-model.js) · [Local preview work](https://github.com/PetzReframed/Reframed/issues/49)

## Capacity and retention

Browser quota applies to the entire origin. It can change with available disk space or browser policy. Private profiles, clearing site data and moving between origins affect whether a collection is available on the next visit. IndexedDB holds file bytes and metadata. Consider moving large files to another storage API only after measuring actual roster sizes, peak memory and recovery costs. Player-facing usage and persistence controls, and recovery tests across browsers, are tracked in [storage usage and recovery](https://github.com/PetzReframed/Reframed/issues/46).
