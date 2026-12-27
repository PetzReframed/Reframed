# A ZIP could count playtime as time away

A baby could return after three hours and spend another minute playing without a care change. Restoring a new backup straight away could then raise energy to 100 and wear off medicine. The same thing could happen when restoring rooms while that baby stayed in the house.

The [ZIP writer](../../../../web/babyz/backup.mjs) used the time of the last saved care change. At 181 whole minutes the house applies the [rules for a long absence](../../storage.md#saving-what-a-meal-changes). Back Up now dates the selected house baby and playing guests in the archive. The local care time, last meal and unopened babies keep their original timestamps. Restore also dates playing house babies left in place by the ZIP. A baby supplied by the archive keeps the time from that archive.

The [storage regressions](../../../../tests/babyz/babyz-storage.test.mjs) exercise a native import, a playing adoption and an inactive sibling. They check each timestamp, reopen the house and compare energy and medicine after a full backup and after a restore of rooms alone.
