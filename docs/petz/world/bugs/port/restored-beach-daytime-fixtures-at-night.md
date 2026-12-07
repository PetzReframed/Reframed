# Restored Beach ambience kept daytime colours at night

The widescreen restored Beach changed its backdrop for night and overcast weather,
but its moving clouds, planes and waves kept their daytime colours. Bright cloud
and foam pixels therefore stood out against the darker scene.

## Cause and correction

The fixture-lighting hook did not include Beach ambience. Waves also used a
separate drawing path that widened the native frame before drawing it, bypassing
the hook used by other sprites.

The [Beach lighting lookup](../../../../../web/petz/native-wide-beach-lighting.js)
maps the original palette indices through an authored night or overcast palette.
It retains the native frame bounds, animation sequence and transparent runs.
The [wave drawing path](../../../../../web/petz/native-wide-beach-wave-drawing.js)
applies this lighting before widening the frame and invalidates its cached frame
when the lighting changes.

The [browser loader](../../../../../web/petz/browser-wide-room.js) loads the
matching 256-colour lookup with the backdrop. The
[room integration](../../../../../web/petz/native-wide-room.js) installs them
together, so a pending lighting change retains the previously installed pair.
Daylight uses the original palette. Classic rooms and unrelated props keep their
existing rendering.

## Verification

[Palette tests](../../../../../tests/petz/native-wide-beach-lighting.test.mjs)
cover native indexed runs, transparency, negative frame origins, heap vectors and
cache invalidation. [Room tests](../../../../../tests/petz/native-wide-room-beach-lighting.test.mjs)
cover night, overcast and daylight transitions and Classic isolation.
[Wave tests](../../../../../tests/petz/native-wide-beach-wave-drawing.test.mjs)
cover shading before resizing, frame changes, clipping and native coverage modes.
The [browser loader tests](../../../../../tests/petz/browser-wide-room.test.mjs)
check matching lookup loading and invalid dimensions.

Native-rendered reviews cover all 70 cloud frames, four plane frames and 71 wave
frames in each lighting state, with whole-room and boundary crops. The original
transparent water dither still exposes the sand beneath it. This check does not
establish browser gameplay acceptance.
