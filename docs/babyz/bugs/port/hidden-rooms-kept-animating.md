# Hidden rooms kept animating

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Travel](../../travel.md)

Start the Nursery mobile and leave for the Playroom before the first spin finishes. The mobile used to complete both spins while the player was away. A dropped toy could also hit the floor and make a sound in an empty room.

## Cause

The house hides a room by hiding its section. The browser still runs timers that the room scheduled. In the original, `Oberon::Run` updates the current area (VA `0x5f32a3–0x5f32e9`). The [crib list](../../sleep.md#the-crib-and-travel) belongs to the cursor and continues to track the baby.

## What changed

[House travel](../../../../web/babyz/house-travel.mjs) cancels the outgoing room's timeouts and keeps the remaining delays. A callback queued in a hidden room waits until entry. Returning restores each delay once. A [toy](../../../../web/babyz/intercom.mjs) taken from the chest can resume in its new room without waking the other toys.

A baby left in its crib has no active pose in the player's new room. The blink countdown waits and Play entry stays disabled. The Intercom can still report a change in the baby's status. Returning resumes the crib's own update.

## Checks

- [House travel](../../../../tests/babyz/house-travel.test.mjs) covers interrupted delays, cancellation and repeated visits. The [browser check](../../../../tests/babyz/check_browser_authored_nursery.py) follows the mobile across two moves.
- [Rolling balls](../../../../tests/babyz/ball-roll.test.mjs) compares an interrupted roll with an uninterrupted one and checks the saved resting place on close. The [Cuckoo Clock](../../../../tests/babyz/cuckoo-clock.test.mjs) moves to another wall through the chest and keeps its destination on reload.
- [Kitchen](../../../../tests/babyz/kitchen-fridge.test.mjs), [records](../../../../tests/babyz/records.test.mjs) and [closets](../../../../tests/babyz/closets.test.mjs) check which actions resume and which are discarded.
- [Crib travel](../../../../tests/babyz/nursery-crib.test.mjs) and [live drawing](../../../../tests/babyz/live-models.test.mjs) exercise the pose controls and blink timer while the baby stays behind.
