# Blue speck beside the widescreen Family Room curtain

The widescreen Petz 4 Family Room had an isolated blue speck on the wall beside
the lower right corner of its curtain. It appeared with the window open or closed
in daylight, at night and during daytime rain.

The speck was embedded in the separate window sheets for
[daylight](../../../../../resources/shared/widescreen/wide-p4-familyroom-window.jxl),
[night](../../../../../resources/shared/widescreen/wide-p4-familyroomn-window.jxl) and
[overcast weather](../../../../../resources/shared/widescreen/wide-p4-familyroomr-window.jxl).
The [room compositor](../../../../../web/petz/native-wide-room.js) copies these
over the backdrop, so repairing the backdrop alone would leave the speck visible.

An image-tool repair replaces only a 7 by 7 pixel patch in each window state.
The curtain, sill and pixels outside those patches remain unchanged. Lossless
JPEG XL round trips and visual inspection of all six assembled states verified
this narrow repair. Browser gameplay acceptance was not run, and other room
texture seams remain outside this fix.
