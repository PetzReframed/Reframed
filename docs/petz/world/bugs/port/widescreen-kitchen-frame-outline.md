# A greyer last column outlined the old frame in the widescreen restored Kitchen

The widescreen restored Kitchen showed a thin grey line down the floor and through the
stove along the right edge of the original room rectangle. This page gives the cause,
the fix and its checks.

The last column of the original 1024 by 768 picture differs from the column beside it
in 663 of its 768 rows. On the floor its white tiles have a mean brightness of about
220 against 255 and its black tiles about 28 against 0. At the edge of the Classic
view this goes unnoticed. In the wider room the column lies inside the floor, the
stove and the wall, so it drew the old frame whatever artwork surrounded it.

The [room compositor](../../../../../web/petz/native-wide-room.js) restores only the
first 1023 columns of the original picture for this room, as it does for the restored
Family Room and its dark right edge. The
[daytime widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-kitchen.jxl)
supplies the last column, drawn like the rest of the
[added room](../../extended-rooms.md#artwork-and-lighting). The
[packer](../../../../../tools/petz/pack_widescreen_art.py) keeps that column of a
prepared Kitchen picture and requires the other 1023 to equal the original. The night
picture is a complete painting and replaces the same column. Classic keeps the
original picture.

Sixteen pixels of the original's first column and four of its last row lack the grey
transition that the floor's tile edges and the dishwasher's lines have beside them.
They are single pixels on thin lines and do not form a line of their own. The daytime
room keeps them.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks
that the restored Kitchen keeps 1023 original columns and takes the last one from the
artwork, while the Petz 5 Kitchen keeps all 1024. The compositor was also run on the
installed artwork and the original picture. In the resulting room 669 original pixels
differ, all in the last column. These are component checks. The room has not been
checked in browser gameplay.
