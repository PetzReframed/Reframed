# An unreadable selection could change the wrong baby and block downloads

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

When a selected import was missing or unreadable, the house treated the first baby as the one in play. A visit could change that baby's care and room even during a stay at Grandma's House. The browser still pointed to the broken import. The checks for a change in another tab then blocked switching and File Manager downloads.

The [house](../../../../web/babyz/storage-page.mjs) keeps an unsaved preview while the selection is unavailable. Save and adoption are disabled. The player can switch to a baby at home, bring back a visitor or restore a ZIP. The house checks the selection, the chosen baby's name and location, and the previous group before [selecting the baby](../../../../web/babyz/house-playmates.mjs). A new household still starts with the first baby.

[Back Up](../../../../web/babyz/backup.mjs) still requires every import to have a readable native save. When the [browser](../../../../web/babyz/storage.mjs) finds an unreadable import outside the current selection, the message points to [individual downloads](../../storage.md#back-up). Choosing a healthy baby leaves the damaged record intact.

The [storage tests](../../../../tests/babyz/babyz-storage.test.mjs) cover a first baby at home and at Grandma's, a refused switch, a repair in another tab, a missing save restored from a ZIP and individual downloads while Back Up is blocked.
