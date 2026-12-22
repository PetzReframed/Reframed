# Playing with a baby left the old contact time in the save

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby could spend a visit being tickled and playing along with the player, yet its downloaded file dated the last contact to a much earlier visit. The original uses that time when it checks for neglect.

[The room](../../../../web/babyz/entry-playback.mjs) sends a play event for the baby receiving a tickle (`0x55b978`) or a supported toy event with the cursor second (`0x53100b–0x531030`). Showing a toy, dropping it or playing the Drum can count. A crying touch which starts no tickle, event 19 during an ordinary glance and the Record Player starting by itself do not count.

In files with a known care layout, [the writer](../../../../web/babyz/care-fields.mjs) follows `GotPlayedWith` (`0x560c66`). It dates fields `+0x38` and `+0x4c` in seconds. When at least 86,400 seconds have passed since `+0x38`, it subtracts one step from brain 7, stopping at zero. The step comes from field `+0x20`. A shorter gap renews the clocks without a decrease.

[The storage page](../../../../web/babyz/storage-page.mjs) combines contacts within one second. An earlier download can be restored when the difference is possible over that time span in whole steps. The writer leaves unfamiliar clocks and out-of-range values alone. The browser does not add neglect for time away or remove babies. New code adoptions still start with a zero score on their first export.

## Checks

[Generated files](../../../../tests/babyz/babyz-storage.test.mjs) cover both sides of the day boundary, a dependent, repeated play, backups, earlier downloads and invalid changes. [The installation check](../../../../tests/babyz/test_installed_sickness.py) covers the cursor and tickle paths and both clock writes. [The transfer comparison](../../../../tests/babyz/test_adoption_transfer.py) checks both times at offsets counted independently from the original stream order.
