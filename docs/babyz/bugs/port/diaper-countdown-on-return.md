# A short return reset the diaper countdown

Reopening a room with a clean diaper used to give the baby a fresh countdown, even if the baby was about to soil it. The page could also restore energy and advance an illness up to 59 seconds early.

The original `LoadBabyBiorhythms` divides the elapsed seconds by 60 and truncates before comparing with 180 (`0x58c413–0x58c433`). An ordinary short return skips the new countdown (`0x58c48f`). A dirty diaper still calls `SetDiaperStatus(1)`, which resets its time and draws a longer countdown (`0x58cbd5`, `0x590bdc–0x590c03`).

[Browser storage](../../storage.md#saving-what-a-meal-changes) keeps the countdown at saves and on a normal page exit. [Entry playback](../../../../web/babyz/entry-playback.mjs) resumes a clean diaper's count, including zero. At 181 whole minutes away the page starts a new count and runs the rest and illness rules together.

[Storage tests](../../../../tests/babyz/babyz-storage.test.mjs) cover the last second before the threshold, the first second after it, a stale tab and restoring earlier progress. [Playback tests](../../../../tests/babyz/idle-goal.test.mjs) check the clean and dirty draws. The [installation comparison](../../../../tests/babyz/test_installed_sickness.py) reads the timer fields and both branches from the original executable.
