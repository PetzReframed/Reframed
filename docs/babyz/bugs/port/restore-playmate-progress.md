# Restoring a baby lost a playmate’s progress

Restoring a single `.baby` file reloads the house. Visiting babies lost the care changes they would normally save on leaving the page. These could include the time left before a diaper change or a meal the browser had failed to save earlier.

After confirmation, the [restore command](../../../../web/babyz/storage-page.mjs) saves the [playmates](../../../../web/babyz/house-playmates.mjs) before changing the selected baby. If a save fails, the house stays open and the player can try again. A whole-house ZIP still replaces the sections it contains.

The [storage test](../../../../tests/babyz/babyz-storage.test.mjs) creates two babies, feeds both and restores one. It checks the visitor’s meal and countdown after a successful restore and after a refused write followed by a retry.
