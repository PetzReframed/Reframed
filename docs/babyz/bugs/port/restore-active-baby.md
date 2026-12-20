# Restoring room settings could switch babies

Restoring a ZIP of room settings could bring out the first baby even when the player was caring for another baby. Both babies kept their care records, but Restore removed the selection along with the old room settings.

[Restore](../../../../web/babyz/backup.mjs) keeps the selection when the ZIP supplies only room settings. A stock house backup can still select the first baby by including its record without a selection key. If the first baby is visiting Grandma, Restore checks that the baby who would come out to play is still at home before replacing any records.

[The storage tests](../../../../tests/babyz/babyz-storage.test.mjs) restore rooms with a second adoption or an imported baby in play, then restore the original house. A separate case checks that a partial backup cannot leave both babies at Grandma's House.
