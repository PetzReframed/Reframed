# Changing the play group could restart care timers

Keep a baby in play and add a friend in [Play Together](../../storage.md#play-together). Applying the choice rebuilds the house. A baby in a dirty diaper could get a new countdown each time, and a sick baby's condition could change on the first update after every switch.

The original counts babies already present before inviting new ones (`0x60e6ad`). Each baby's [illness](../../illness.md) check runs once per 141 active updates (`0x55a524–0x55a5a8`). [Playback](../../../../web/babyz/entry-playback.mjs) keeps the remaining updates until that check and the time already spent hungry, dirty or without attention. It also keeps the update count for aging during a long visit. Time spent rebuilding the room does not count as play.

[Storage](../../../../web/babyz/storage-page.mjs) passes these counters through the same one-use tab record as the visit count. They apply only to the same baby, save time, visit and launch day. A new visit uses the normal load rules. The counters stay out of backups and exported babies.

[Household checks](../../../../tests/babyz/babyz-storage.test.mjs) change the group twice, move a guest into the lead and reject an outdated record. [Playback checks](../../../../tests/babyz/idle-goal.test.mjs) count updates until the next illness and age changes.
