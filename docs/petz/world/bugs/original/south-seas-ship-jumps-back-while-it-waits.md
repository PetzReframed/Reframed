# The South Seas ship jumps back while it waits

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

While the original South Seas pirate ship waits, it replays its waiting group from the first frame, so about once a second it jumps back by its whole turn. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The pirate ship on the South Seas water (`Sprite_Ship` of `South Seas.env`,
strip `PirateShip.spr`) sails in on "OnscreenA" (frames 0 to 50), waits on
"WaitA" (51 to 60) and sails out on "OffscreenA" (61 to 100). The three groups
are one continuous film: frame 51 carries on from frame 50, and frame 61 from
frame 60 (the same rectangle, 11 silhouette pixels apart). "WaitA" is ten
frames of one slow turn in a single direction. Measured on the decoded frames,
neighbouring frames differ by 119 to 337 silhouette pixels, and the distance
from frame 51 only grows: 119 pixels at frame 52, 826 at frame 55 and 1178 at
frame 60. The group's ends do not meet.

The ship's Host RunUpdate (`10001350`) tests, after `AlpoSprite::RunUpdate`,
whether the strip has played out (its Stack's `+90 <= +98`,
`1000136e..1000137c`). While the ship waits (state `+3c60` = 1) it then asks
`percentChance(15)` (`+2b8`, `420b90`; `10001409..1000140b`). A draw that
fails (`je 1000142d`) pushes the state's own group again:
`PushGroup("WaitA")` (`1000142d..10001454`, `4351a0`), frames 51 to 60 from the
first. The strip is stepped on every even Shell tick (`+1f8`,
`UpdateFilmstripAndRect` `4a7f70`, `1000145a..1000147d`), so a frame lasts two
updates and a pass twenty. Every repeated pass therefore shows frame 51 right
after frame 60: about once a second, for as long as it waits, the ship jumps
back by its whole turn (1178 silhouette pixels in one step, against at most 337
between neighbours). The original game was not run for this; the jump follows
from the routine and the art. The port reproduced the routine exactly, and in
the real room both runtimes showed `51 .. 60, 51 .. 60, ...`, each frame for
two updates, as the frame the strip held and as the picture on the canvas.

Reframed turns the ship back instead (play the
animation backwards at its end). On a failed draw, `waitTurn` in
[the ship](../../../../../web/petz/native-south-seas-props.js)
queues as many frames of the group as `PushGroup` would, as a turn back and out
again: `59 58 57 56 55 56 57 58 59 60` (for a group of n frames, the k-th is
`last - min(k + 1, n - 1 - k)`). Each frame is the neighbour of the one shown
before it, and the last one is the group's last frame. The shown frames are now
`51 .. 60, 59 58 57 56 55 56 57 58 59 60, 59 58 ...`: no step is larger than
one frame.

The turn goes back half way and not to frame 51 because of what the room's
logic reads. The play-out test, the 15% draw and the change to sailing out all
happen when a pass ends, and "OffscreenA" continues frame 60. A turn all the
way back would have the ship on frame 51 at every second draw; leaving from
there would jump from 51 to 61, unless the ship waited a pass longer or the
draws moved. With ten frames queued that end on frame 60, everything the logic
sees is as in the original on every update:

- the strip plays out on the same updates, so `percentChance` is asked on the
  same updates and makes the same `rand` calls;
- the states change on the same updates, and the ship leaves from frame 60;
- the first pass after sailing in is still frames 51 to 60, and a ship sent
  away by its first draw shows exactly the original's frames;
- each frame is still drawn in its own rectangle and for two updates. The ten
  rectangles differ by one pixel at most (left edge 214 or 215, right edge 310
  or 311), so during a repeated pass the ship's rectangle is within one pixel
  of the original's on the same update.

Only this push of this sprite changed; `PushGroup` and every other strip are
untouched. The ship is not saved, so no saved layout is affected.

`tests/petz/native-south-seas-ship-wait.test.mjs` plays the port's routine and the
original's rule side by side from Start, with the play-out test before the
even-tick step. It checks the frames of both, that the state, the number of
frames still queued and the updates on which a draw is asked are equal on every
update, that the original's run has three jumps of nine frames and the
corrected one none, that a first draw sending the ship away gives identical
runs, and that a waiting group of 1, 2, 3, 4, 9 or 10 frames keeps its length
and ends on its last frame; with the original files it plays the real
`PirateShip.spr`. `tests/petz/test_native_south_seas_area.py` pins the failed-draw
branch, its single `PushGroup` call and the `+1f8` and `+2b8` targets. The
real-room records are described in
[testing](../../../testing/rooms-general.md#south-seas-ship-waiting-frames).
