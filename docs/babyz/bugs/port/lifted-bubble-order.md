# Bubbles always covered a lifted baby

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Raising a baby in a cloud of bubbles left every bubble in front of the baby, even ones higher in the room. All the bubbles shared a single foreground drawing. A bubble could never move behind the baby or behind a younger bubble.

`Sprite_Bubble::InitBubble` at `0x659f2d` and `BabyStateHeld` at `0x539c4c` give them both an offset of 20,000. The [bubble module](../../../../web/babyz/bubbles.mjs) now keeps the hidden frames on the shared layer and gives each copy its own drawing. The [room sort](../../../../web/babyz/draw-order.mjs) reads the bottom of its current frame. As two drawings cross, an overlap keeps their last order until they separate or one is grabbed.

The [depth checks](../../../../tests/babyz/draw-order.test.mjs) lift a baby between two bubbles and follow one bubble across the baby. The [bubble checks](../../../../tests/babyz/bubbles.test.mjs) follow the copy through a pop and removal. The [house check](../../../../tests/babyz/check_built_house.py) looks for the reflection of a bath bubble while the tub moves. The browser uses a separate timer for the bubbles, so the exact update on which they cross a moving baby can differ from the original.
