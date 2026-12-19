# The Red Toy Car stayed in the air

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Release the [Red Toy Car](../../toys.md#the-red-toy-car) above the floor and it should fall. The browser left it in midair until its next drive. A hand throw lost its speed as well. The same mistake let a thrown [Rattle](../../toys.md#the-rattle) spin past the point where it should begin turning onto its side.

## Cause

The port treated `AlpoSprite::GetDropped` as always false. This routine checks that the current holder is empty and the previous holder at field `0x44f0` is set (VA `0x4100a0`). Searching for instructions that name that field directly missed the [write through the Host part](../../toys.md#the-hand-and-a-toy). `Oberon::Run` calls the room's `RunClicks`, `RunAlways` and `RunUpdate` in order (`0x5f32b4–0x5f32e7`). The host visits the toy at `0x5e3919` and `0x5e3a87`. The previous holder survives through the release update.

## Fix

The [movable toy module](../../../../web/babyz/intercom.mjs) starts the car's physics on a moving release or when its bottom is at or above the room's smooth horizon. [The driver](../../../../web/babyz/toy-car.mjs) takes each physics step before advancing the car's goals. A bump alone still cannot start a resting car's fall. The Rattle sets its aim rate to 2000 and chooses a side after showing the release frame.

## Checks

[Car checks](../../../../tests/babyz/toy-car.test.mjs) cover a drop exactly on the smooth horizon, one a pixel below it, a throw, a hidden room, a floor contact and a bump. [Rattle checks](../../../../tests/babyz/rattle.test.mjs) cover both directions of the turn. The original comparisons trace [the holder link](../../../../tests/babyz/test_installed_event_search.py), [the car's physics](../../../../tests/babyz/test_installed_toy_car.py) and [the Rattle's roll](../../../../tests/babyz/test_installed_toys.py) from the installed code. How the release looks in a running original game has not been compared.
