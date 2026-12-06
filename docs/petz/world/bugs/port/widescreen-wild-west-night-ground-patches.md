# Lavender patches in the added ground of the widescreen Wild West at night

At night the widescreen restored Wild West showed faint lavender patches in the added
ground below the original picture's bottom edge, mostly below its left half. This page
gives the cause, the fix and its checks.

The room's night picture darkens the sky, the building and the far ground. From row 512
down its ground has the daytime colours. In the original picture's rows 512 to 767 the
night picture differs from the daytime picture in 36 of 262,144 pixels, all of them
replaced pixels of the last row and the first column.

The added parts of the night picture were relit colour by colour. That changed ground
colours which the original keeps in its lower ground at night. The daytime colour with
red 213, green 147 and blue 144 became red 157, green 111 and blue 141 in the added
ground, while all 500 pixels of that colour in the original's rows 512 to 767 keep it at
night. Below the old bottom edge 31,343 of 599,040 pixels differed from their daytime
colour, 8,927 of them by more than 30 summed over the three channels. In one block of
64 by 32 pixels 351 pixels did, and such blocks showed as lavender patches at native
size and at half size.

In the installed
[night artwork](../../../../../resources/shared/widescreen/wide-p4-wildwestn.jxl) every
pixel outside the original picture from row 512 down has its daytime colour. This
changed 31,547 pixels, 31,343 below the old bottom edge, 15 left of the old left edge
and 189 right of the old right edge. The original picture's area and every row above
row 512 keep their pixels. The daytime picture is unchanged.

Review covered the night backdrop at half size, its lower half at native resolution
across the whole width, crops at three times that size of the two places that had the
most recoloured pixels, and a smoothed, contrast-stretched view of its blue to yellow
balance. No patch shows in them. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) was run on both pictures and
gave the daytime file byte for byte as before. The
[room compositor](../../../../../web/petz/native-wide-room.js) was run on the installed
night artwork and gave the prepared picture. These are component checks. The page on
[widescreen playrooms](../../extended-rooms.md#preparing-artwork) gives the comparison
of the room in a desktop browser by day and at night.
