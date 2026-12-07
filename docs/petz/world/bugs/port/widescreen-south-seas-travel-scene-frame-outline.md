# The original frame remained visible in the widescreen South Seas Island travel scene

The restored South Seas Island travel scene showed the edges of its original
1024 by 768 rectangle inside the wider ocean. This page describes the complete
backdrop composition that removes those boundaries and the limits of its checks.

The original's dark outer pixels drew thin lines inside the extended sea. Replacing
only those edge pixels still left differences in water texture and palette between
the native center and its extensions. Restoring the center at canvas columns 448
through 1471 and rows 0 through 767 preserved those differences across the image.

The [widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-southseastrn.jxl)
is one complete 1920 by 1080 painting. The
[room compositor](../../../../../web/petz/native-wide-room.js) uses it throughout
the sky, ocean, island and ship, including the former center. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) preserves the complete
painting without a native-center input or repair mask. Classic still uses the
original bitmap.

This intro has one daytime picture. The ship, its reflection and the water are
part of that static backdrop, with no separate sprite animation to align. The
[travel lifecycle](../../../../../web/petz/native-restored-area-lifecycle.js)
plays ambience and advances to the South Seas room. The room's animated shore
wash does not run in the intro.

Verification covers the lossless codec round trip, the complete decoded image
assembled through the native compositor, and native-resolution crops across both
former side boundaries, the bottom boundary and both bottom corners. Visual
inspection checks the horizon, wave scale, palette continuity, island, ship and
reflection together. The
[compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) covers
replacement of the complete center and retention of the original when wide
artwork is absent. These are artwork and component checks. The complete painting
has no current browser gameplay acceptance result.
