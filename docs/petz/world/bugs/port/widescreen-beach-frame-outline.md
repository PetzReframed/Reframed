# A darker strip of the last column marked the old right edge in the widescreen Beach

The widescreen restored Beach showed a short, thin darker line in the sunlit far dune
at the right edge of the original room rectangle, between the dune's fold and the
crest of the near dune. This page gives the cause, the fix and its checks.

From row 173 to row 203 the last column of the original 1024 by 768 picture holds
darker sand colours than the sunlit dune beside it. Its mean brightness there is 188
against 201 to 205 in the five columns to its left. At the edge of the Classic view
this goes unnoticed. In the wider room the same pixels lie inside the dune, so they
drew the old edge whatever artwork surrounded them.

The [daytime widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-beach.jxl)
carries replacements for those 31 pixels and marks the ones that change with alpha.
The [room compositor](../../../../../web/petz/native-wide-room.js) draws marked pixels
over the original picture for this room, as it does for the rope, and keeps every
unmarked pixel of the original. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses a Beach picture that
differs from the original anywhere else: only the rope area right of the leaning post
(columns 992 to 1023 from row 110 to row 144, columns 986 to 1023 from row 145 to row
167) and column 1023 from row 173 to row 203 may change. Each replacement is the
dune's own pixel of the same row two columns to the left. The night and overcast
pictures are complete paintings and replace the same pixels. Classic keeps the
original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks
that marked pixels of the rope area and of that strip replace the original, that every
unmarked pixel keeps it, that the night and overcast pictures are used whole, and that
a file without marks changes nothing. The packer accepted the installed pictures and
refused a daytime picture with one more changed pixel beside the strip, below it or in
the first column. The compositor was also run on the installed artwork and the
original picture. In the resulting daytime room 250 original pixels differ, 230 in the
rope area and 20 in the strip, and the last column's mean brightness from row 173 to
row 203 is 205, like the dune on both sides of it. These are component checks. The
room has not been checked in browser gameplay.
