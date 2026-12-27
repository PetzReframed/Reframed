# Babies waiting at home missed launch days

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Opening the house on two different days with one baby in play gave that baby two age increases. A baby waiting at home received only one when invited back. The house used to check the launch day only when a baby joined the room.

The original shell compares local days of the year (`0x4cc982–0x4cc9d0`). After reading the adoption files, `LoadAdoptedPets` walks the whole loaded list (`0x5fe7a9–0x5fe7dc`, `0x5fef38`). On a new day it [raises age](../../feeding.md#care-fields-in-the-save) and clears the minutes played today for each entry (`0x5fee09–0x5fef31`). A visit counts separately when the baby enters play.

[The house](../../../../web/babyz/storage-page.mjs) checks babies waiting at home when it opens. The active baby and selected playmates keep their own checks as they join. Visitors at Grandma's House stay out of the list. Several days away still give one increase on the next launch. A baby without a known launch day keeps its current age and minutes.

Waiting at home preserves skills, days of practice, visits, care and the last save time. A supported imported file keeps the new age and minutes in the file. When its layout is unknown, the browser keeps growth separately. If writing the file fails, the old launch day remains available for another attempt.

Adding a `.baby` through File Manager records the local day of the import with the file and roster entry. This also works if the tab stays open across midnight. Previously a baby added without starting a visit could miss its first new day and keep yesterday's practice minutes. A backup made immediately after import carries the same day. If storage refuses the day, the entire addition rolls back.

Some imported files have a readable age but unrecognized skill levels. Restoring one after midnight used to advance the restored age immediately on reload. **Restore** now dates the age to the day of the restore and keeps the browser's skill levels and play time. If the file carries neither age nor development, the browser keeps the earlier launch day. The next launch then advances age once and clears only the daily minutes.

## Checks

[Generated household tests](../../../../tests/babyz/babyz-storage.test.mjs) cover repeated openings, skipped days, a returning playmate, Grandma's House, two imported layouts and a refused save. [The installation check](../../../../tests/babyz/test_installed_locomotion.py) follows the original loop and its day check. [The feeding check](../../../../tests/babyz/test_installed_feeding.py) covers the age calculation.
