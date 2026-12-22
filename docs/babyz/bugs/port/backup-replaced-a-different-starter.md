# A backup could replace another house's first baby

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Every stock house starts with the same model and uses its identifier to store the first baby. A ZIP from a different house could silently replace that baby. Checking the identity on export still left babies at risk when neither house had exported an original file.

The stock house now assigns a separate identity on the first successful **Save**, even for the default appearance. Opening a new house and playing with the starter leave that choice open. A refused Save keeps the previous name and identity together.

Restore compares the two known identities before replacing local records or adding photographs. If they differ, the page asks before replacing the baby and its progress. Cancel leaves the records in place so the current house can be backed up. An earlier name for the same baby is safe to restore. An older backup without an identity cannot distinguish the first babies.

The [storage tests](../../../../tests/babyz/babyz-storage.test.mjs) use two generated starters with the same name. They check cancellation, acceptance and restoring a previous name before and after export. They also check a refused Save, an older record and the identifier in a later export.
