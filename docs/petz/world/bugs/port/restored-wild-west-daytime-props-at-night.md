# Restored Wild West props kept daytime colours at night

The widescreen Petz 4 Wild West changed its background at night while its pump,
trough, saloon doors and wanted poster retained their daytime palette.

## Cause and correction

The [fixture renderer](../../../../../web/petz/native-wide-room.js) now installs
an authored night palette together with the background. The
[palette shader](../../../../../web/petz/native-wide-beach-lighting.js) preserves
each original sprite frame, transparent run and position. It covers the pump,
handle, water, trough fill levels, doors and poster frame.

The poster portrait is a separate 24-bit bitmap. Its drawing path applies the
same lighting through interpolated palette colour differences, preserving the
picture's colour variation and leaving its source untouched. The cached result
is replaced when the portrait bitmap is rebuilt. Daylight, Classic and other
room sets retain their existing rendering.

## Verification

[Room integration tests](../../../../../tests/petz/native-wide-room-wild-west-lighting.test.mjs)
cover the stationary prop kinds, day and night transitions, Classic and stock-room
isolation. [Palette tests](../../../../../tests/petz/native-wide-beach-lighting.test.mjs)
cover indexed coverage, 24-bit portrait rendering and cache invalidation.
[Picture drawing tests](../../../../../tests/petz/native-family-room-toy-phases.test.mjs)
verify that the separate portrait passes through the lighting hook without moving.
Native-rendered visual review covers 350 frames across 21 sprite groups, the
full night composition and a populated poster. The authored lookup survives a
lossless JPEG XL round trip. These checks do not establish browser gameplay
acceptance.
