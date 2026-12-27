# A backup could replace another house's first baby

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Every stock house starts with the same model and uses its identifier to store the first baby. A ZIP from a different house could silently replace that baby. Checking the identity on export still left babies at risk when neither house had exported an original file.

The stock house now assigns a separate identity on the first successful **Save**, even for the default appearance. Opening a new house and playing with the starter leave that choice open. A refused Save keeps the previous name and identity together.

[Restore](../../../../web/babyz/backup.mjs) checks the incoming first baby against the saved local identity before changing records or adding photographs. The page asks before replacing the baby and its progress if the identities differ or the backup lacks one. Even a new backup can lack an identity if nobody has pressed **Save** yet. Cancel leaves the household in place. A matching identity still allows an earlier name to be restored without a prompt.

The [storage tests](../../../../tests/babyz/babyz-storage.test.mjs) use two generated starters with the same name. They check cancellation, acceptance and restoring a previous name before and after export. They also check a refused Save, an older record and the identifier in a later export. A backup made before Save goes into a fresh house without a prompt and needs confirmation to replace a saved first baby.
