# Restore could lose a saved baby after a refused write

Restore used to clear the browser records before writing the contents of a backup. A browser that kept refusing the same key could lose the previous baby even though Restore reported a failure.

[The shared settings store](../../../../web/shared/browser-backup-core.js) now replaces each changed value in place. A failed write leaves its original value intact. Restore undoes completed changes in reverse order. Old keys stay until the new records fit, so a backup with different babies may need space for both sets during Restore.

[Babyz Restore](../../../../web/babyz/backup.mjs) checks for progress saved during ZIP validation. It also keeps later changes if the gallery transaction fails after the browser records were written. Restoring care from a single file uses the baby's latest saved room.

[Backup tests](../../../../tests/babyz/babyz-backup.test.mjs) restore generated babies and adoptions under a persistent write refusal. [Gallery tests](../../../../tests/babyz/babyz-photos.test.mjs) cover a second save between the browser writes and a failed photo commit.
