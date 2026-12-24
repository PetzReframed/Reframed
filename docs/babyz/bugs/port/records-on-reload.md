# Records returned to the cabinet after a reload

The Family Room saved each record's colour but opened every song in the cabinet. Reloading the house cleared the floor and the Record Player.

The [record controls](../../../../web/babyz/records.mjs) now remember the song on the player and the position of each loose record once it settles. The filename identifies the song even if the cabinet order changes. In older saves without [separate copies](record-cabinet-travel.md), the player takes precedence over duplicate floor entries. Missing songs and invalid coordinates are ignored.

The [Family Room tests](../../../../tests/babyz/records.test.mjs) check that a restored record spins quietly until the player chooses to play it. They also cover putting it away, cleaning up loose records and closing the house while one is falling.
