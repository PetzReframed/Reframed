# Water reached a seated baby through the furniture

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../toys.md#bugs)

Bring the [Watering Can](../../toys.md#the-watering-can) into the Kitchen. An empty high chair could leave the can dry. With two babies in the stream, a baby in a high chair or the bathtub could take the tickle from a playmate on the floor.

## Cause and fix

`Sprite_WCan::RunUpdate` asks for the room's sprites with flags zero (VA `0x6aab31–0x6aab52`). `Host::GetHostList` walks the room without entering the furniture (`0x5e41ef–0x5e43cb`). The high chair and bathtub move the baby into their own host through `Host::MoveAlpoInside` (VA `0x62d6c4` and `BathTub.toy` RVA `0x25ba`).

The [room](../../../../web/babyz/entry-playback.mjs) reports whether each baby is in a high chair or the bathtub. The [can](../../../../web/babyz/intercom.mjs) checks the visible chairs at their current positions and the tub's back frame. It skips their occupants when choosing a baby for the stream. Direct contact still works. If the can's target differs, `CheckForScrubbingOrTickling` can ask `WhichBallBeingPet` to test the pointer against the baby (`0x5cb28c`, `0x5ce732`, `0x5ce8a7`).

## Checks

The [garden cases](../../../../tests/babyz/garden.test.mjs) cover a hidden second chair, a moved chair, the tub and overlapping playmates. The [installation comparison](../../../../tests/babyz/test_installed_garden.py) checks the toy flags, room search, seat transfers and direct contact path. These checks use rectangles and game instructions. They do not exercise the pointer in a browser.
