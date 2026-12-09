# Cropping a room moved mounted items

Shrinking a room applied the offscreen correction to wall decorations and ledge
occupants as well as loose toys. A hidden mounted item could be moved into the
visible crop and remain displaced when the window grew again.

The [stage service](../../../../../web/petz/browser-native-stage.js) records when
the room client is cropped. In that mode, [sprite clipping](../../../../../web/petz/native-alpo-draw-point.js)
preserves unheld items with disabled physics, including hanging clocks and
picture frames, and items attached to a support. [Physics recovery](../../../../../web/petz/native-alpo-physics.js)
also preserves offscreen supported items on later updates. Their room coordinates
and support references remain intact. Loose and held items retain ordinary
clipping behavior. Playpen and Desktop modes clear the crop state.

[Stage tests](../../../../../tests/petz/browser-native-stage.test.mjs) cover
resize and subsequent clipping, held items, loose toys and mode changes.
[Native physics tests](../../../../../tests/petz/native-wide-room-ledge-travel.test.mjs)
verify that multiple offscreen updates preserve coordinates, supports and zero
velocity, while ordinary uncropped recovery still works.
