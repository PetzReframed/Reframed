# Putting an item into a Kitchen cabinet stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

Putting a Surprise present or a Paint Can into a Kitchen cabinet stopped the game, because the dropped toy's GetMoreRoom was not on the cabinet's list of routes. This page gives the failure, its cause, the fix and the checks that verify it.

**Fixed (found on the worker runtime, Kitchen, tick
1650).** Putting an item into the Kitchen cabinet stopped the game with "Native
Kitchen cabinet requires invokeUnknownNativeKitchenCabinetChildVirtual." The
toy was a Surprise present or a Paint Can. These are the only two classes with
a `+3674` "takes" key (present 25 at `4a0b93`, can 19 at `49e2b0`). The other
stacking key, `+3670` ("goes into"), is set only on the Paint Brush (20 at
`49d472`) and the Surprise lid (24 at `4a0a09`); AlpoSprite `4a69a2` leaves
both keys at -1 on every other toy. MoveAlpoInside `4dfc00` then asked the
dropped toy's own `+1a8` (GetMoreRoom: `4a0bd0` for the present, `49e300` for
the can), and these two were not on the cabinet's list. The same gap stopped a
brush or a lid dropped on a cabinet that already held a can or a present.
Three more stops on the same path, found by the browser check, have pages of
their own: [the fridge's drop sound](fridge-drop-sound-stopped-the-game.md),
[a Paint Brush over a Paint Can](paint-brush-over-a-paint-can-stopped-the-game.md) and
[a Coal Bag taken back out of a cabinet](coal-bag-out-of-a-cabinet-stopped-the-game.md).

Tests: `tests/petz/native-kitchen-cabinet-children.test.mjs` (real modules; the
reported game stop before the fix) and
`tests/petz/test_native_kitchen_cabinet_children.py`. Browser check:
`tests/petz/check_browser_native_kitchen_cabinet_toys.py` (see
[Every Case toy into a Kitchen cabinet](../../../testing/rooms-kitchen-and-family-room.md#every-case-toy-into-a-kitchen-cabinet)).
