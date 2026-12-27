# A sleeping baby drifted on the wrong update

A baby can shift away from the middle of its crib as its sleeping pose changes. The house used to start counting from the drop into the crib, so it could move the baby back up to 13 updates early or late.

The original checks the position of ball 70 every 14th shell update. A rounded distance over 10 pixels from the seat starts a 25-update glide (`0x5c8ddf–0x5c90e1`). The [crib list](../../sleep.md#the-crib-and-travel) also uses the shell count for the cursor's checks while the player is away (`0x5dcf39–0x5dcff7`).

[Entry playback](../../../../web/babyz/entry-playback.mjs) uses the baby's running frame count for both checks. Time in the hand, room entry and cursor updates in another room all count. Only the active baby updates advance development. The [generated cases](../../../../tests/babyz/nursery-crib.test.mjs) vary the time in the hand and return to a sleeping baby on either side of update 42. The [installation comparison](../../../../tests/babyz/test_installed_crib.py) checks the original instructions.
