# Beach ambience starts at the old frame

In widescreen rooms, Beach clouds and planes appeared at the edge of the
original picture, inside the expanded sky. Restored Beach waves also chose
horizontal positions from zero instead of the expanded room's left edge.

The cloud and plane launch routines in
[native-beach-props.js](../../../../../web/petz/native-beach-props.js) read
the authored sky region. Its horizontal extent remains 0 to 1024 while the
widescreen client extends from -448 to 1472 in native room coordinates.
The launch routines now use the live client's left and right edges when
widescreen is active, retaining the selected sky rectangle's vertical bounds.
The stored region stays unchanged because pet behavior also reads it.

Restored waves add the client's left coordinate to their random horizontal
offset. The changes consume no additional random numbers and retain sprite
speed, launch timing and Classic placement. Cloud and plane retirement already
uses the live client bounds.

[The component regression](../../../../../tests/petz/native-beach-wide-ambience.test.mjs)
exercises authored sprites through the native launch and update paths in both
directions, across stock and restored Beach and Classic and widescreen bounds.
It checks entry, movement, retirement, random draws and preservation of the sky
region. These component checks do not establish browser gameplay acceptance.
