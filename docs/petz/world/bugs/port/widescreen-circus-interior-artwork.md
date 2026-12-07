# Seams and repeated buildings in the widescreen Circus interior

The restored Petz 4 Circus interior showed discontinuities in its tent stripes and
ground around the original room rectangle. Repeated building facades also made the
extended town skyline look tiled. This page covers the replacement backdrop and
its verification limits.

The side extensions and added floor did not continue the center's stripe geometry,
texture and lighting consistently. Restoring the native 1024 by 768 bitmap over
the extended picture preserved those boundaries. The separate
[darker first-column defect](widescreen-circus-frame-outline.md) explains a thin
line at the old left edge, but does not account for the broader rectangular seams.

The complete 1920 by 1080 [daytime backdrop](../../../../../resources/shared/widescreen/wide-p4-circus.jxl)
and [night backdrop](../../../../../resources/shared/widescreen/wide-p4-circusn.jxl)
use continuous tent stripes and ground, with varied buildings across the town
skyline. The [compositor](../../../../../web/petz/native-wide-room.js) draws the
entire prepared image, including its center. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) preserves every prepared
pixel without native-center masking. Native fixtures retain their positions and
interactions. Classic retains the original bitmap, and the Circus travel scene
keeps its separate artwork and restoration rules.

A small artwork repair removes the notch in the lower yellow fabric hem above
the city. It preserves the hem's diagonal angle and the separate thin rope below
it. Only the damaged edge changes, with matching repairs in both lighting states.

Both final JPEG XL files were decoded and compared with their prepared images,
with zero differing RGB pixels. Drawing each decoded image through the actual
compositor also produced zero differing pixels. Static visual inspection covered
both complete scenes and native-resolution crops across the former center
boundaries, including the stripe joins, skyline, ground and bottom corners.

Focused [compositor regressions](../../../../../tests/petz/browser-wide-room.test.mjs)
and [packing regressions](../../../../../tests/petz/test_pack_widescreen_circus.py)
pass. The packing regressions substitute codec calls, so the actual-file codec
checks above are separate evidence. Browser gameplay acceptance remains pending.
