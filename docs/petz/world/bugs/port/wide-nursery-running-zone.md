# The widescreen Nursery kept the Classic running area

The Nursery shared by both room sets showed a wider floor, but Petz
still ran within the original center. The floor horizon also treated
open space on both sides as if the furniture extended to the edges.

[Run Around](../../../../../web/petz/native-plan-run-around.js) picks
one rectangle from region 4 and alternates between its ends. Adding
separate strips along the sides would confine each run to a single
strip or to the old center.

The [widescreen regions](../../../../../web/petz/native-wide-room-regions.js)
use one temporary rectangle across the clear floor starting at row 512.
It keeps the original stopping distances of 75 pixels on the left, 74
on the right and 118 at the bottom where space allows. A resize fits
the rectangle to the visible floor. A crop above that floor leaves no
running destination.

The floor reaches row 440 along the baseboard and steps around the
furniture and lamp. The two ledges and night-light outlet keep their
original coordinates. Leaving widescreen restores the original region
and removes the temporary floor heights.

The [region tests](../../../../../tests/petz/native-wide-room-regions.test.mjs)
check the running plan, floor queries, resize behavior, debug overlay
and return to Classic. See [Widescreen playrooms](../../extended-rooms.md#activity-regions)
for the other rooms.
