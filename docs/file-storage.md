# Browser file storage and recovery

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Browser-owned local file library

Use **Local files** inside either playroom to store `.pet`, `.cat` and `.dog`
files in this browser's IndexedDB. You can import, list, download the original
bytes, and confirm removal of a library copy without changing your active pet.
The dialog stays inside the game and preserves pause/audio state.

Library operations do not upload custom files or metadata. Identical content
is deduplicated; different files with the same name remain separate. Downloads
are integrity-checked against SHA-256, and failed storage operations report an
error rather than pretending the file was saved.

Use **Export ZIP** to back up all library files and their metadata, or select
a backup ZIP and restore it into this browser. Restore is an atomic merge:
existing files are not deleted, identical content retains existing metadata,
and failures leave the library unchanged. Both operations run locally inside
the contained dialog, without uploading custom data.

This version backs up **imported file bytes and metadata only**, not active-pet
progress, the legacy save slots or a future roster. ZIP archives and combined
expanded file bytes are each limited to 256 MiB; the manifest has a separate
4 MiB limit. Backups support up to 4,096 files, 1,024-byte UTF-8 names, and the
existing per-file limits (16 MiB for pets, 64 MiB for breed files). Oversized
libraries fail explicitly rather than producing incomplete backups.

**Storage usage and protection** shows approximate usage/quota for the whole
site in this browser profile, not just library files. Refresh it on demand or
request persistent storage to reduce automatic eviction. The dialog reports
the actual grant/denial, unavailable APIs and failures without blocking file
operations. Persistence does not prevent manual clearing or device loss; keep
ZIP backups outside the browser. Changing origin or browser profile does not
automatically transfer your library.

**Legacy save recovery** separately downloads the original-copy or prototype
gameplay slot as a versioned JSON envelope containing its exact stored text.
Even malformed slots can be recovered without parsing, changing or clearing them.
This remains available if IndexedDB is unavailable, or if the application loads
but the catalog/playroom assets fail; gameplay stays disabled after failed startup.
These downloads are not complete `.pet` files, are not included in the library
ZIP, and do not yet have an import/migration workflow. Keep both kinds of backup.

This is **storage, not a multi-pet roster or custom-breed playback**. Parsing
remains on the main thread; `.cat`/`.dog` extension classification after PE
validation is not a species/playability guarantee. Keep downloaded backups:
browser storage can be cleared, evicted or unavailable. Gameplay-state backups,
legacy-save migration and client-only rendering remain in the
[storage plan](browser-storage-plan.md).

The file-library ZIP validation passes **3,363 browser groups**, including
**13 IndexedDB library groups and 23 ZIP groups**, plus real-file library
workflows at 320/375/1280px, standard ZIP extraction/clean restore/atomic merge,
full original UI/audio/carry regressions and two static-server checks.
Storage-protection UI checks additionally cover actual browser estimates/status,
grant/denial, unsupported APIs, failures, user activation, and late permission
results after closure while retaining files, legacy slots and ZIP access.
Legacy recovery checks cover valid, malformed and empty slots, lone UTF-16
surrogates, absent/denied reads, failed downloads, unavailable IndexedDB/assets,
unchanged slots and shared confirmation-modal behavior.
Native reference growth also passes 173 focused Node checks and two
original-executable evidence checks.

