# Darker carpet edges outlined the old frame in the widescreen Toy Closet

The widescreen restored Toy Closet showed a thin darker line in the carpet around
the original room rectangle, along its left, right and bottom edges. The line was
faint at full size and plainer when the room was scaled down.

The original 1024 by 768 picture is darker along its outside. Its two leftmost
carpet columns, its three rightmost carpet columns and its five bottom rows are up
to a tenth darker than the carpet beside them. At the edge of the Classic view this
goes unnoticed. In the wider room the same pixels lie inside the carpet, so they
drew the old frame whatever artwork surrounded it.

The [widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-toycloset.jxl)
carries replacements for those pixels and marks them with alpha. The
[room compositor](../../../../../web/petz/native-wide-room.js) draws marked pixels
over the original picture for this room, as it does for the Kitchen appliances and
the restored Beach rope, and keeps every unmarked pixel of the original. An artwork
file without marks leaves the whole original picture in place. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses a Toy Closet
picture that differs from the original anywhere else: only columns 0 to 1 and 1021
to 1023 from row 356 down, and rows 763 to 767, may change. The replacements are
carpet from the original picture, like the rest of the
[added floor](../../extended-rooms.md#artwork-and-lighting). Classic keeps the
original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks
that a marked pixel on each of the three edges replaces the original, that unmarked
pixels and the Clothes Closet keep it, and that a file without marks changes
nothing. The compositor was also run on the installed artwork and the original
picture. In the resulting room 6,020 original pixels differ, all within those
columns and rows, and the mean brightness of the edge columns and rows matches the
carpet beside them. These are component checks. The room has not been checked in
browser gameplay.
