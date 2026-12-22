# Picking up the car ended a chase

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Pick up the [Red Toy Car](../../toys.md#the-red-toy-car) while a baby follows it. The car stops driving. The port also made the car vanish from the baby's [chase](../../autonomous-play.md#chasing-a-flying-sprite), so moving it in the hand lost the baby's attention.

## Cause

Plan 4 asks whether its target is in a container (`0x569a6b–0x569a91`). The port confused the sprite holding the toy with the host that contains it. A cursor holding the car fails the character test (`0x5d6542–0x5d6565`). The next test reads the car's host at `+0x43f0` (`0x5d6571–0x5d65b6`). A car picked up in the room still belongs to the room. That host fails the cast to `AlpoSprite`, so the result depends on `GetRooted` (`0x5d661e–0x5d662d`). The car inherits the answer false.

## Fix

[The car](../../../../web/babyz/toy-car.mjs) keeps reporting the position of its current frame while the player holds it. Putting the car away or hiding it removes that target. [The car tests](../../../../tests/babyz/toy-car.test.mjs) move the grabbed frame and [the chase test](../../../../tests/babyz/idle-goal.test.mjs) checks where the baby looks before and after pickup. The original comparisons cover the [chase and container checks](../../../../tests/babyz/test_installed_event_search.py), the [host casts](../../../../tests/babyz/test_installed_toys.py) and [the car's inherited methods](../../../../tests/babyz/test_installed_toy_car.py). The interaction has not been compared in a running original game.
