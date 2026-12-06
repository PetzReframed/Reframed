# Items fell from widescreen ledges after room travel

Items placed on added or extended Petz 4 ledges fell when the room was revisited.
The Back Yard, Wild West and Adoption Center used temporary native supports,
but ordinary room travel preserves the toys resting on them.

The [region helper](../../../../../web/petz/native-wide-room-regions.js)
removed those supports on exit and cleared each toy's raw mount pointer before
freeing its Boundary. That cleanup safely prevented dangling pointers, but
also changed resting toys to their falling state.

Travel now retains the supports in their owning Area and reuses them on
return. Temporary activity vectors, floor profiles and Snow ground bounds
still reset on exit. Turning widescreen off and final application disposal
release retained supports. A room-set change releases them before shared
toys are rebound to the other edition's Areas. Traveling through a narrow
intro or another unsupported room only ends the wide presentation.

Native entry can clip actors before the large backdrop finishes loading.
The [draw-point clip](../../../../../web/petz/native-alpo-draw-point.js)
leaves an existing wide-ledge mount in place during that interval. Held and
unmounted items retain ordinary clipping behavior. The native physics
offscreen-recovery step uses the same guard while the backdrop loads.
Disabling widescreen also clears dormant supports when the current room is
already narrow. A failed backdrop removes supports for its Classic fallback.

Component regressions in
[the ledge geometry checks](../../../../../tests/petz/native-wide-room-wild-west.test.mjs)
and [the Adoption Center checks](../../../../../tests/petz/native-wide-room-regions.test.mjs)
cover support reuse, unchanged mounted toys, detached items, repeated travel
without allocation growth, and cleanup of active and dormant rooms.
[The stage regression](../../../../../tests/petz/native-wide-room-ledge-travel.test.mjs)
checks room callbacks, native clipping and mounted physics ticks during
asynchronous backdrop installation. These focused source checks pass.
Browser gameplay acceptance remains pending. Save-file reload
is separate from this in-session travel fix.
