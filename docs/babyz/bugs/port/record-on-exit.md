# A record could keep playing outside the Family Room

The navigation bar stops the room sound bank on exit. A record has its own music player, so the song could follow the player into another room.

[The record player](../../../../web/babyz/records.mjs) now stops the music and rests the needle when the Family Room becomes hidden. This also works when the baby stays behind in the crib. On return, the record spins silently until the player right-clicks to replay it or picks it up.

[The record tests](../../../../tests/babyz/records.test.mjs) check playback and the events heard by the baby across a room change.
