# An import could exceed the backup limit

Two tabs could each offer the last place for a saved baby. Accepting both imports could leave the browser with 17 native saves. [Back Up](../../storage.md#back-up) could no longer carry the whole household.

The [importer](../../../../web/babyz/house-import.mjs) checks for space before asking. The [storage panel](../../../../web/babyz/storage-page.mjs) checks again after confirmation and before adding the baby. If the other tab has taken the last place, the import stops and the selected baby stays in play. This protects against a change during the prompt. Separate tabs still cannot make a single atomic write to browser storage.

The [storage test](../../../../tests/babyz/babyz-storage.test.mjs) fills 15 places with generated imports and adds the last save during confirmation. It checks that the rejected import leaves every record intact and the household still fits in a backup.
