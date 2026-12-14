# Leaving the widescreen Circus could stop the game

The last complete frame stays on screen while the next room loads. The Circus
machine mask could still look up its handle and two dials in the incoming
room. In the Family Room, the first lookup at offset `0xc8c` was already
past the end of the [room record](../../../../../web/petz/native-area-construction.js).

The [widescreen renderer](../../../../../web/petz/native-wide-room.js) stops
using the outgoing fixtures when travel starts. After bitmap selection, the
active room must still match the installed backdrop before the renderer reads
fixture fields. A late Circus backdrop can also arrive when the incoming
room is already active. Before reading the three controls, the renderer
checks that the active room uses the registered Circus table.

A lighting change within one room keeps the installed fixtures
until the replacement is ready.

The [travel regression](../../../../../tests/petz/native-wide-circus-fixtures.test.mjs)
draws sprites during the switch to a native Family Room record, checks that
the previous backdrop stays visible and verifies the machine mask on return.
It also installs a late Circus backdrop with the smaller room already active.
