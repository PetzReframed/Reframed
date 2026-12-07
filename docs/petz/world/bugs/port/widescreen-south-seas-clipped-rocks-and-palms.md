# Clipped stones and a palm seam in the widescreen South Seas Island

The restored South Seas Island cut two small stones at the original room's side
edges and showed a straight break through the palm foliage on the right. This page
describes the local artwork repairs and the limits of their verification.

## Cause

The original picture begins at x448 in the 1920 by 1080 widescreen backdrop and
ends at x1471. A shallow stone crossed its left edge near y324, a rounded pebble
crossed its right edge near y484, and foreground leaves ended against that same
right edge. The extension did not continue those shapes. They are painted into
the backdrop, so changing sprite bounds or activity regions would not repair them.

## Repair

Small generated edits close both stone outlines and connect the palm fronds.
Each edit is integrated through a local mask, retaining the remainder of the
daytime, night and overcast artwork. The original room center remains intact
except for at most two columns at these joins and the existing
[outer-border repair](widescreen-south-seas-frame-outline.md). Classic retains
the original picture.

The [packer](../../../../../tools/petz/pack_widescreen_art.py) permits the following
additional original-image coordinates in the daytime alpha mask:

| Join | Native columns | Native rows |
| --- | --- | --- |
| Left stone | 1 | 321 to 327 |
| Right pebble | 1022 to 1023 | 480 to 488 |
| Palm foliage | 1023 | 18 to 156 |

Column 0 at the left stone is already included in the border repair. Every
changed daytime native pixel is marked with alpha, and the
[room compositor](../../../../../web/petz/native-wide-room.js) keeps the original
at unmarked pixels. Night and overcast use their complete relit backdrops. The
geometry and activity regions are unchanged.

## Verification

Visual review of all three decoded full scenes and enlarged boundary crops found
closed stone ends and connected foliage without a new rectangular patch. The
night and overcast edits follow the surrounding lighting. Lossless JPEG XL
round-trips preserve every RGBA channel, and the native compositor reproduces
the reviewed scenes exactly. The edits change 171 pixels inside the original
frame in each variant and leave every pixel outside the repair masks unchanged.

The focused [compositor case](../../../../../tests/petz/browser-wide-room.test.mjs)
covers marked pixels of both stones and the foliage strip, unmarked neighboring
pixels, original-center preservation, complete relit pictures and older opaque
packs. All 33 checks in that test file pass. A separate check against the prepared
daytime scene confirms that the packer produces the same visible pixels and
alpha mask and rejects changes at eight protected neighboring positions.
Browser gameplay acceptance has not been run for these repairs.
