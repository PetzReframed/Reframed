# A spilled Red Toy Car stayed above the floor

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Change to a smaller [travelling toy chest](../../rooms.md#the-travelling-toy-chest) with a [Red Toy Car](../../toys.md#the-red-toy-car) among the toys that no longer fit. Where the floor lay below the middle of the room, the car could start driving in midair. Leaving the page before it drove saved the airborne position.

## Cause

The [chest](../../../../web/babyz/chest.mjs) returns excess toys to the active room. The [movable toy module](../../../../web/babyz/intercom.mjs) places the bottom of each toy halfway down the room and asks it to fall. The car needs a release to start its physics so that a bump alone cannot set a parked car falling. The spill omitted that release.

## Fix

A spill now gives the car the same height check as a still hand release. When the car's bottom is at or above the destination room's smooth horizon, the [driver](../../../../web/babyz/toy-car.mjs) steps the fall before advancing its driving goals. Leaving the page finishes the fall before saving.

## Checks

The [car check](../../../../tests/babyz/toy-car.test.mjs) stows the car in the Playroom and spills it in the Family Room. With 70 pixels to the floor and the car's bottom exactly on the smooth horizon, gravity takes six pixels off the gap in the first update. The saved position reaches the floor. With the bottom one pixel below the smooth horizon, the car stays put. The [original chest comparison](../../../../tests/babyz/test_installed_chest.py) traces the transfer of excess toys to the room. The original spill positions remain unverified.
