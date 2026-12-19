# A backup of rooms could erase a saved baby's belongings

A ZIP with a code adoption and no native saves replaces room settings. Those settings also hold each baby's clothes, words and other care that can live outside the save file. Restore used to keep a native save while removing its belongings.

[Restore](../../../../web/babyz/backup.mjs) now keeps the settings of each retained baby alongside its record. Room settings still come from the backup. [The storage test](../../../../tests/babyz/babyz-storage.test.mjs) restores an adoption in a browser with a dressed baby that has learned words. It checks both babies and the selected room.
