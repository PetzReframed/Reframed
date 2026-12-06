# Seams and repeated terrain in the widescreen Snow room and intro

The restored Petz 4 Snow room and its travel intro showed side and bottom seams
around the original room rectangle. Mirrored terrain and repeated trees also made
the extensions visibly repetitive. This page describes the complete-backdrop
integration and its verification limits.

The added snow, mountains and sky did not consistently match the original center's
texture, geometry and lighting. Restoring the native 1024 by 768 image over the
extended picture preserved the rectangular joins. The room's separate
[short sky line](widescreen-snow-scene-sky-line.md) accounted for only 30 pixels of
its old right edge, so replacing that strip did not address the broader seams.

The [room compositor](../../../../../web/petz/native-wide-room.js) accepts complete
1920 by 1080 pictures for the restored [daytime room](../../../../../resources/shared/widescreen/wide-p4-snowscene.jxl),
[nighttime room](../../../../../resources/shared/widescreen/wide-p4-snowscenen.jxl)
and [travel intro](../../../../../resources/shared/widescreen/wide-p4-snowscenetrn.jxl).
It uses each picture's center as well as its sides and foreground. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) supplies these three states
without a native-center input or mask. Native actor positions and interactions are
unchanged. Classic retains the original room and intro. The stock Petz 5 Snow Scene
still restores its native center through row 765 and uses the artwork for the two
black bottom rows.

The intro retains two separate foreground vehicle paths. The narrower right-hand
path has closely spaced wheel grooves following its existing bend and diagonal.
An authored transparent groove layer supplies the companion shadow without moving
the broad left path or repainting the surrounding snow. Visual checks cover the
full scene, the bend and the foreground edge. Lossless codec and native-compositor
checks preserve the prepared pixels, including every pixel outside the layer.

The broad fir tree beside the snowman's left arm had disconnected branch sections
painted into both complete backdrops. A local artwork repair gives it continuous
snow-covered branches in daylight and at night. The repair is confined to the
tree's footprint and retains the foreground arm. Codec and compositor checks
preserve every prepared pixel, and visual inspection covers the silhouette,
branch structure, arm crossing and ground join in both lighting states.

The [fixture adapter](../../../../../web/petz/native-wide-snow-fixtures.js) retains
the four stationary tree masks and their draw depth ahead of flying geese. It
samples the installed backdrop at each actor's actual position, so these masks
occlude birds without repainting pieces of the original trees and sky. The native
sprite files and Classic drawing remain unchanged.

The restored smoke also contained opaque sky pixels. A shared 24-frame transparent
[JPEG XL sheet](../../../../../resources/shared/widescreen/wide-p4-snowscene-smoke.jxl)
replaces its visible pixels in both widescreen lighting states.
The [browser loader](../../../../../web/petz/browser-wide-room.js) installs the
192 by 320 daytime sheet atomically with the room. Native frame dimensions, chimney
position and animation timing remain intact. Partially transparent pixels blend
with the installed backdrop, and fully transparent pixels leave earlier sprites
visible. The sheet does not apply to the travel intro or stock Snow Scene.

The geese have no native night sequences and previously kept their bright daytime
colours over the restored night sky. The 192 by 322
[night fixture sheet](../../../../../resources/shared/widescreen/wide-p4-snowscenen-fixtures.jxl)
contains the same smoke pixels followed by an authored 256-colour goose palette.
The room and this sheet install together. The existing
[indexed fixture converter](../../../../../web/petz/native-wide-beach-lighting.js)
applies those colours to both goose flight directions only in restored widescreen
night. Native frame geometry, transparent runs and playback remain unchanged.
Daylight, Classic and stock Snow keep their native goose colours.

The [compositor regression](../../../../../tests/petz/browser-wide-room.test.mjs)
covers all three complete backdrops, missing-art fallback, the unchanged source
bitmap and stock Snow's bottom-row rule. The
[packer regression](../../../../../tests/petz/test_pack_widescreen_snow.py) checks
input selection for the three restored states and both stock Snow lighting states.
The [fixture regressions](../../../../../tests/petz/native-wide-snow-fixtures.test.mjs)
exercise the native pixel blitter, all 24 smoke cells, tree coverage, lighting
changes, both goose directions and Classic fallback without changing the source
sprite data. Actual-file native drawing checks cover all 172 goose frames in
daylight and at night, including unchanged frame data and the byte-exact smoke
prefix in the night fixture sheet.
The focused compositor, packer, fixture, browser-loading and runtime-export checks
pass. Browser-codec round trips preserve every RGBA channel of the three backdrops
and smoke sheet. The assembled backgrounds also match their prepared pixels
exactly. Visual inspection covers all three full scenes, side and bottom joins,
bottom corners, the four native tree patches and all 24 smoke frames in both
lighting states. Separate checks load the actual native sprite files and draw
through the native pixel blitter, confirming unchanged backdrop pixels under the
tree masks, exact smoke alpha composition and no visible alpha outside native
frame bounds. The registered Snow actor draw route also reaches the backdrop
sampler for all four actual tree frames in daylight and at night, with zero
changed backdrop pixels when no bird is behind them. Browser gameplay acceptance
remains pending.
