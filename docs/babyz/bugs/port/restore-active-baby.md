# Restoring room settings could switch babies

Restoring a ZIP of room settings or an adoption from a separately prepared house could bring out the first baby even when the player was caring for another baby. Both babies kept their care records, but Restore removed the selection along with the old room settings.

The first house baby and a separately prepared adoption both lack the `house` flag. Either ZIP can omit the selection. The [preparer](../../../../tools/babyz/nursery_browser.py) puts the first house baby's stable ID in `data-house-first` on every Restore file input so a private page can also tell those cases apart.

[Restore](../../../../web/babyz/backup.mjs) keeps the selection when the ZIP supplies only room settings or an unrelated adoption. A stock house backup can still select the first baby by including its record without a selection key. If the first baby is visiting Grandma, Restore checks that the baby who would come out to play is still at home before replacing any records.

[The storage tests](../../../../tests/babyz/babyz-storage.test.mjs) restore a private adoption with a stock code adoption or an imported baby in play. A restore of the original household from the private page then selects the first baby. The tests also cover room settings alone and the count of house babies visiting Grandma. A separate case checks that a partial backup cannot leave both babies at Grandma's House.
