# The hand stayed stiff during a reach

A baby reaching for an offered toy aimed the arm but missed the small
movement of the fingers. The house left action 277 out of its animation
data, and the playback had no separate layer for the hand.

The [live drawing](../../live-drawing.md#reaching-for-a-toy) now adds the
hand's movement to the reach before turning the arm. On the floor and in
the high chair the baby can flex the hand while speaking. A pickup lets
that movement finish. A room change clears it.

The [layer comparisons](../../../../tests/babyz/test_installed_face_layers.py)
check the original chance and reset, all 21 frames, and the 11 balls that
move. The [offer tests](../../../../tests/babyz/toy-offer.test.mjs) cover
the chance boundary, overlapping speech, pickup and leaving the room.

[Documentation](../../../README.md) · [Babyz](../../README.md)
