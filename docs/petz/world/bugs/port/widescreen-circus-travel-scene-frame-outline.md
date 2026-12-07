# Visible frame edges in the widescreen Gypsy Circus travel scene

The restored Gypsy Circus travel scene showed the edges of its original 1024 by
768 picture inside the wider view. Its extensions also had uneven fence heights,
malformed ring and rail joins, and a disconnected continuation of the main tent.
This page describes the complete backdrop composition and its verification limits.

The original's darker last row and first column drew lines inside the expanded
scene. Replacing those outer pixels could remove the thin outline but could not
repair the geometry or the differences in texture across the restored center at
canvas columns 448 through 1471 and rows 0 through 767.

The [widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-circustrn.jxl)
is one complete 1920 by 1080 painting. Matching iron fences connect to both gate
posts and continue to the frame edges, with intact rings and rails and consistent
height along each run. The blue and yellow tent has one continuous roof and wall.
The gate, lamps, ticket booth, flags and tent retain the recognizable composition
of the original scene.

The [room compositor](../../../../../web/petz/native-wide-room.js) uses the
painting throughout the image, including its center. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) preserves it without
a native-center input or repair mask. Classic keeps the original bitmap.

The intro has one night-looking picture, with no separate day, night or weather
variant. Its scenery and lights are baked into that static backdrop. There are
no room-specific sprite fixtures to align with the new painting. The
[travel lifecycle](../../../../../web/petz/native-restored-area-lifecycle.js)
plays ambience and advances to the Circus room.

The lossless JPEG XL round trip and decoded native-compositor output preserve
every prepared color channel. Visual inspection covered the complete composite
at 1440 by 810 and native-resolution crops of both fences, the tent, the former
side boundaries, the bottom edge and both bottom corners. No visible frame seam
or disconnected geometry remained in those views. The
[compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) covers
complete-center replacement and the original-picture fallback. The
[focused packing checks](../../../../../tests/petz/test_pack_widescreen_circus.py)
passed for whole-image packing without a native-center mask. These are artwork,
codec and component checks. Browser gameplay acceptance has not been run for
the complete painting.
