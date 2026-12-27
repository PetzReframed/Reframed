# The car drove through high chairs and the bathtub

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../toys.md#bugs)

Bring a [Red Toy Car](../../toys.md#the-red-toy-car) to the Kitchen in the travelling Toy Chest. It could sound a bottle's drop on hitting the middle of the high chair, or drive through an empty chair without a crash. A car in the Clothes Closet could also pass through the bathtub.

## Cause and fix

The [driver](../../../../web/babyz/toy-car.mjs) checked the tray toys but missed the chair. The [toy controls](../../../../web/babyz/intercom.mjs) excluded the tub from collision checks.

In the original, `BumpLove` takes the first overlapping sprite in drawing order (`Red Toy Car.toy` RVA `0x2f7b`). `Host::GetHostList` with flag 8 adds a host before visiting its contents (VA `0x5e3f88–0x5e40e7`). Both high chairs and the tub have size 100. Each can make the car crash and turn back without moving the furniture. The driver now checks each visible chair's current rectangle and the tub reports its moving back frame. A toy can still take a hit where it extends beyond the furniture.

## Checks

The [car tests](../../../../tests/babyz/toy-car.test.mjs) cover moving the chair, showing the second chair, driving with the arrow keys and reaching a toy at the tray edge. The [room tests](../../../../tests/babyz/room-toys.test.mjs) check the tub before, during and after a drag. The [installation comparison](../../../../tests/babyz/test_installed_toy_car.py) checks the original modules' draw rectangles, sizes and host modes. These checks do not exercise a browser.
