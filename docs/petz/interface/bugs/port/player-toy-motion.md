# Toyz drifted across the pen after a throw

[Petz Player](../../petz-player.md)

The small pen applied Playpen drag on a flat surface. A single tap could send the star ball
farther than the width of the player. An upward flick moved the ball toward the back wall,
with no visible fall. A quick drag followed by a pause could still launch a toy.

The [player](../../../../../web/petz/player/player.js) measures the final part of a drag
and lets the throw lose momentum when the hand stops. Each [physics step](../../../../../web/petz/player/ball.js)
keeps the landing position separate from the height above the shadow. The pet predicts the
same path the player draws. The star ball rebounds on landing and loses speed on each bounce.
Yarn and the milk bottle stay down once they land.

The [player tests](../../../../../tests/petz/petz-player.test.mjs) check travel after a tap,
drops, edge impacts, placing a toy and interrupting a dog carrying the star ball.
