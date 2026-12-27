# A hidden eye could stop play when a baby cried

An imported appearance can omit a ball or shrink it to zero. When the
ball was an eye, the port tried to place a tear at a missing hit circle.
The Blue Brush and Thermometer also lost the height of the baby's head.

[The live model](../../../../web/babyz/live-models.mjs) keeps points 35
and 36 relative to the current frame even when neither makes a hit circle.
[Playback](../../../../web/babyz/entry-playback.mjs) places tears at these
points and uses point 35 for head care. Older prepared frames use their
visible circles. When an older frame has no anchor for one side, that
tear dries without changing the chance draw for the other side.

The tests cover [omitted and zero-sized eyes](../../../../tests/babyz/live-models.test.mjs),
[both tears behind a high chair](../../../../tests/babyz/bottle-cry.test.mjs)
and [head care](../../../../tests/babyz/tickling.test.mjs).
