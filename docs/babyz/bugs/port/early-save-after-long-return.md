# Saving during entry could bring back an old diaper countdown

After 181 whole minutes away, a baby could return rested and still soil a clean diaper within seconds. Reopening the room or making a backup during the entry animation kept the old countdown alongside the new save time.

The house saved the rest and illness changes at load but waited for the first care update to draw a countdown. An immediate reload then counted as a short return and resumed the old timer.

The original `LoadBabyBiorhythms` draws a fresh countdown before checking illness (`0x58c5dc–0x58c657`). For a dirty diaper it then calls `SetDiaperStatus(1)` (`0x58cbd5`), which records the return time and draws 30 to 90 minutes (`0x590bdc–0x590c03`).

[House storage](../../../../web/babyz/storage-page.mjs) follows that order and keeps the final timer with the recovery. It uses the [saved fields](../../save-layout.md#illness-in-an-existing-file) when available. For code adoptions and house imports without a writable timer, it saves browser progress and the dated baby together. The [first update](../../../../web/babyz/entry-playback.mjs) can run its illness check immediately without drawing a second dirty timer.

[Storage tests](../../../../tests/babyz/babyz-storage.test.mjs) use generated babies to check the cutoff, an immediate reload, an offline download, a refused write, two guests in a backup and a room rebuild during entry. The [playback test](../../../../tests/babyz/idle-goal.test.mjs) checks the first update's countdown and random draws.
