# Water footprints appeared on dry sand in the wide South Seas room

Petz left splashes on dry sand in the widescreen South Seas Island room.
The original surface map marked a fixed area as water. Its last row and
outer columns also supplied materials for the extra floor. The wide
room has a moving shoreline that can recede completely.

[Footsteps](../../../../../web/petz/native-download-area-footstep.js)
now distinguish sand and water at the paw position using the
[wave's projected coverage](../../../../../web/petz/native-wide-south-seas-water.js).
The test uses the current simulation frame and skips transparent gaps.
It reads a single column without drawing the wave, changing its schedule
or building a full crest. A covered paw gets the water print and sound.
An uncovered paw gets the sand equivalents.

The [room](../../../../../web/petz/native-wide-room.js) supplies this
answer only for the active widescreen shore. The shore starts dry while
the room loads. When rain or a change of light replaces the backdrop,
the display holds the previous picture while pets keep moving. Their
footsteps still use the wave at the current simulation tick. Falling back
to the original surface during that interval could leave a splash on
dry sand or a sand print in the wash.

Classic and other rooms keep the original surface lookup. Digging and toy
physics still read the original map.

The [wave tests](../../../../../tests/petz/native-wide-south-seas-water.test.mjs)
check the curved shore and gaps in the wash. The
[room tests](../../../../../tests/petz/native-wide-south-seas-water-integration.test.mjs)
check the chosen footprint and sound before, during and after a wave,
while a backdrop loads, with waves disabled and on return to Classic. See
[South Seas shore wash](../../beach-and-south-seas.md#restored-widescreen-shore-wash)
for the animation and pet contact rules.
