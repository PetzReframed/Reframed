# Repeated rain and snow in the Petz 4 Family Room window

[Weather](../../weather.md#weather-in-the-petz-4-room-set)

The Petz 5 weather film has two strips of precipitation separated by
a gap for the window rail. The Petz 4 window has different proportions.
Reusing the upper strip in both widescreen panes duplicated the pattern
and made the flakes stand out as large dark spots.

The [window renderer](../../../../../web/petz/native-family-room-background-phases.js)
now draws drifting flakes or slanted rain along continuous paths behind
the Petz 4 sash. Each path uses the game tick, so redrawing a small part
of the window reproduces the same motion without consuming random numbers
from the simulation. Petz 5 still plays its original films.

The [drawing tests](../../../../../tests/petz/native-family-room-background-phases.test.mjs)
check both layouts, open and closed panes, lighting, partial redraws
and turning the effect off.
