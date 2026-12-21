# Carrying a baby paused care

Holding a sick baby used to freeze recovery and the spread or fading of spots. The diaper countdown also stopped. The baby's energy could still change, leaving different parts of the same saved visit at different points.

In the original, `BabySprite::RunUpdate` calls `HandleBiorhythms` between vocalization and state dispatch, with no branch around it for a held or dropped baby (`0x5880d4–0x5881df`). The countdown that can skip these calls is the delay on entering a room (`0x58e934`, `0x587aaf`, `0x587c5a`). Each active update counts toward age and ticks the diaper clock. The first update and every 141st thereafter run the illness check.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now counts held, falling and landing updates alongside the baby's floor and seated updates. A press or release can show a frame immediately without adding an update. The [crib cursor](../../sleep.md) has its own checks while the player is away. It advances neither the diaper nor the illness. Care resumes on the next active update, with no extra steps for time away. Goal searches stay paused during carrying and descent.

[Generated cases](../../../../tests/babyz/nursery-crib.test.mjs) check the count requested by storage, the age threshold, recovery and spots, the transition into a crib and the interval away. The [installation comparison](../../../../tests/babyz/test_installed_sickness.py) checks the calls and countdowns in the original executable.
