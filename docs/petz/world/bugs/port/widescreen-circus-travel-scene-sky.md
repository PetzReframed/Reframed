# The widescreen Gypsy Circus travel scene's sky was streaked and stepped at the old edges

In the widescreen Gypsy Circus travel scene the night sky on both sides of the original
room rectangle showed light vertical streaks, and its brightness changed in a step at
the rectangle's left and right edges. This page gives the cause, the fix and its checks.

The earlier artwork built both side skies from one strip, the first 64 sky columns of
the original picture, repeated every 64 pixels. The strip's stars and brightness
changes came back with every copy and showed as streaks. At each old edge the copied
sky had the brightness of that strip and not of the sky it joined, a step of about one
level between the eight columns on each side of the edge.

The [installed artwork](../../../../../resources/shared/widescreen/wide-p4-circustrn.jxl)
paints the side skies anew. Next to each old edge the sky takes, row by row, the colour
that the original sky has at that edge. Within 120 pixels it gives way to the colour of
the original's left edge in the same row, which lies farthest from the lamps, so the
glow of the right lamp fades out into the right side. This smooth picture is reduced to
the four colours of the original sky's dither by error diffusion, and its stars are the
original's own star pixels. The
[widescreen artwork notes](../../extended-rooms.md#artwork-and-lighting) describe the
scene's other extensions.

The room compositor was run on the installed artwork and the original picture. In its
output the repeat is gone. On both sides 30 percent of the sky pixels equal the pixel 64
columns away, the same share as at neighbouring distances, where the earlier artwork had
every pixel equal. The four dither colours make up more than 99.8 percent of each side
sky, and the rest are stars. In the eight columns on each side of the old left edge the
sky's mean brightness is 48.3 against 48.2, and at the old right edge 49.4 against 49.2.
The assembled picture was reviewed at native resolution and enlarged across both joins.
These are artwork checks. The scene has not been checked in browser gameplay.
