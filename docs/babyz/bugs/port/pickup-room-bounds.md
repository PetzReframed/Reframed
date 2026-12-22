# Dragging outside the room could lose the baby

A captured pointer can travel well beyond the room. The hands followed it all the way out, then started lowering the baby from there on release. Cancelling a touch could have the same effect.

In the original game, `BabyStateHeld` calls `DoHandCursorsHoldingBaby(false, false)` at `0x53bd31–0x53bd3d`. It corrects the drawing rectangle and cursor in order at the top, left, right and bottom (`0x53e389–0x53e587`). The top margin is 100 pixels. The others are 75.

[Pickup and release](../../../../web/babyz/entry-playback.mjs) keep the browser pointer free. The hands and baby use the limits for the pose currently on screen, even if it changes under a still finger. The last drawn position supplies the start of the descent if capture ends.

[Generated poses](../../../../tests/babyz/nursery-entry-playback.test.mjs) cover a shifted room, a changing hold point, release outside the window, cancellation and lost capture. The [installation check](../../../../tests/babyz/test_installed_crib.py) checks the four corrections in the executable. It does not compare a running Windows game.
