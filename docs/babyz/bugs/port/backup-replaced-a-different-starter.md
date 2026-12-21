# A backup could replace another house's first baby

Every stock house starts with the same model and uses its identifier to store the first baby. A restore could overwrite the first baby of a different house, even after each baby had received its own identity on export.

Restore compares the two known identities before replacing local records or adding photographs. If they differ, the page asks before replacing the baby and its progress. Cancel leaves the records in place so the current house can be backed up. An earlier name for the same baby is safe to restore. Older backups without an export identity keep their existing restore behavior.

The [storage tests](../../../../tests/babyz/babyz-storage.test.mjs) use two generated starters with the same name. They check cancellation, acceptance and restoring a previous name.
