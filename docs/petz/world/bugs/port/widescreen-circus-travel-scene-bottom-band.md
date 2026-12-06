# A band below the old frame in the widescreen Gypsy Circus travel scene

In the widescreen Gypsy Circus travel scene a band ran along the bottom edge of the
original room rectangle. Below that edge the gate posts, the booth and the tents were
darker, and the canvas of the booth and the tents changed its colours and grain down to
its base. This page gives the cause, the fix and its checks.

The earlier artwork continued the picture downwards from the original's last row, which
is darker than the rows above it. Its four rows below the old edge had a mean brightness
of 59.7 against 66.5 in the rows just above the edge. The canvas below the edge was not
the original's canvas. On a blue stripe of a tent its mean colour was (56, 53, 84)
against (61, 44, 93) above the edge, greyer and less blue. A red stripe of the booth had
a brightness of 53.6 against 62.4.

The [installed artwork](../../../../../resources/shared/widescreen/wide-p4-circustrn.jxl)
lays the canvas of the tents and the booth below the old edge from the original's own
canvas in the rows above it, each stripe continued along its own direction. It is laid in
small blocks taken from different heights, so no strip of the rows above repeats. Poles,
ropes, pegs and their shadows keep their own pixels and run on as before. Each stripe
keeps the brightness it has just above the edge and darkens gradually towards its base,
starting a few rows below the edge. The other rows below the edge are brightened to the
brightness of the original's rows just above it, fading out downwards. The
[frame outline page](widescreen-circus-travel-scene-frame-outline.md) covers the
original's darker last row itself.

The room compositor was run on the installed artwork and the original picture. In its
output the four rows below the old edge have a mean brightness of 67.4 against 66.5 in
the rows just above it. On the blue stripe the twelve rows from the original's last row
down have a mean colour of (61, 44, 94) against (61, 44, 93) in the eleven rows above
them. On the red stripe of the booth they have a brightness of 61.2 against 62.4.
Enlarged views across the edge on the booth and on each tent show no line or band. Near
its base the canvas is grainier than above the edge, and the tents' yellow carries darker
specks in its last rows above the ground. Both show only when enlarged. These are artwork
checks. The scene has not been checked in browser gameplay.
