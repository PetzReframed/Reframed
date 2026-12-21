# Reloading after leaving a baby in the crib opened the wrong room

Leave the baby in the Nursery crib, go to the Kitchen and reload the stock house. The house used to open the Nursery. [Travel](../../../../web/babyz/house-travel.mjs) had saved the Kitchen under `babyz:area`, but the house starts in the selected baby's saved room. That record only changed when the baby went along.

The original [keeps the player's last room](../../travel.md#the-start-room) and [starts with an empty crib list](../../sleep.md#the-crib-and-travel). The [storage panel](../../../../web/babyz/storage-page.mjs) now records the player's destination for the selected baby's next entry, including a return to the Nursery. Moving between rooms while the baby stays in the crib leaves the care clock alone. The current visit continues with the baby in its crib. A fresh visit starts with the baby awake.

The [crib checks](../../../../tests/babyz/nursery-crib.test.mjs) follow the separate room announcements on departure and return. The [storage checks](../../../../tests/babyz/babyz-storage.test.mjs) cover the first house baby, an adoption from a code and a generated import. They check the saved room and care across a second room change, a ZIP restore and a trip to Grandma's House.
