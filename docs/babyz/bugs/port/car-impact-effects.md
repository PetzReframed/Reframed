# A car hit missed the toy's own action

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../toys.md#bugs)

Drive a [Red Toy Car](../../toys.md#the-red-toy-car) into the Stuffed Man from the Attic. The car could push it across the room without a squeak or a squeeze. In the Back Yard the car could move a rooted flower.

## Cause and fix

The [driver](../../../../web/babyz/toy-car.mjs) finds the first sprite in the way. A free toy smaller than 100 gets a hit. The [toy controls](../../../../web/babyz/intercom.mjs) used a ball roll and a speed check to decide how it reacted. Crackers and cookies had no size on the page, so they missed the push entirely.

In `Red Toy Car.toy`, `BumpLove` checks the roots at RVA `0x30a2`. Only unrooted toys get extra velocity. Both paths call slot `+0x354`, the toy's own action. The controls now do the same. A second impact adds to any movement already underway. `Sprite_Chew::SetUsed` waits for a free filmstrip before another squeeze (VA `0x69749c`). A loose snack qualifies even at its largest size of 10. A toy in a crib, tub or high chair can react in place.

## Checks

[Toy actions](../../../../tests/babyz/toy-used.test.mjs) cover the Ducky, Stuffed Man, Rag, treats, both kinds of hand and repeated impacts. [Garden play](../../../../tests/babyz/garden.test.mjs) checks the leaves and position after a hit. The [original comparison](../../../../tests/babyz/test_installed_toy_car.py) checks the car's branch, the seed's live flag, the sizes and the routines on the toys. These checks do not exercise a browser.
