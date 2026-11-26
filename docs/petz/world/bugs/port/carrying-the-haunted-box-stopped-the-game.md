# A pet carrying the Haunted Box stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A pet carrying the Haunted Box in the Haunted Mansion stopped the game, because the port's `+70` drawing router, the ShiftSprite update and the user-tugging virtuals each accepted only listed kinds of sprite. It was reported from play; this page gives the fix and its tests.

**Port defect: a carried Haunted Box, and carrying in general
(fixed).** A reported game stop: in the Haunted Mansion (worker
runtime, tick 14,812) a pet carrying the Haunted Box stopped the game with
"Native Ballz drawing requires invokeNativeBallzDrawingVirtual for
Toyz/Haunted Box.toy table 696c slot 70". The `+70` router, the ShiftSprite
update and the user-tugging virtuals each accepted only listed kinds. They now
accept every verified sprite table (see
[a sprite a pet holds](../../toy-interactions.md#a-sprite-a-pet-holds-drawing-carrying-and-tugging)). The Enchanted Box's, Night Lights',
Bird Feeder's and Nest Bed's own `+40`, which a carried toy reaches through
`+10c`, are routed too. `tests/petz/native-ballz-held-toy-drawing.test.mjs` fails
before the change and passes after; `tests/petz/test_native_held_sprite_drawing.py`
pins the audit.
