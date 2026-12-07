# Bright block beside the nighttime Family Room window latch

The closed window in the widescreen Petz 4 Family Room showed a bright blue
block immediately above and left of its latch at night. The diagonal glass
reflection changed brightness abruptly at that small patch.

The defect was embedded in the closed half of the
[nighttime window sheet](../../../../../resources/shared/widescreen/wide-p4-familyroomn-window.jxl).
The [room compositor](../../../../../web/petz/native-wide-room.js) copies this
sheet over the room backdrop. The curved latch is part of the original artwork.

An image-tool repair changes 141 reflection pixels within a 23 by 13 pixel
area. The latch hardware, horizontal rail and open-window state retain their
previous pixels. Fresh JPEG XL decoding and both native window composites
verified the repair footprint. Visual inspection covered the enlarged detail,
complete window sheet and assembled nighttime room.

The three focused checks in
[native-restored-family-room-runtime.test.mjs](../../../../../tests/petz/native-restored-family-room-runtime.test.mjs)
cover window switching, foreground suppression and weather clipping. Browser
gameplay acceptance remains pending.
