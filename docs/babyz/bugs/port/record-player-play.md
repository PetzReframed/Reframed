# Babies ignored the Record Player between dances

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Music events carried a rectangle and playback state. The baby could dance to a song, but the search for a toy in the room could never find the player. Even choosing to play with it left the baby with no target.

[The player](../../../../tools/babyz/record_player.py) now exposes the module's class number, the toy's size and the adjectives from `InitToyExtraCode` at `0x639d9b`. The [baby](../../../../web/babyz/entry-playback.mjs) uses the moving body's room coordinates. Adding its filmstrip translation a second time would put the target outside its picture. The disc and needle are attachments.

A size of 100 sends a baby to the swat plan. A hit can release an offered player through `SetGrabbing` at `0x638fcc`. A nudge alone cannot take it from the hand. [The record controller](../../../../web/babyz/records.mjs) keeps the song, needle and disc with the moving body.

The first note of a song and a later beat have different effects. For an unfamiliar toy the original game queues an investigation first (`0x530ecf`). Starting a song then clears that queue for an awake baby below priority 100 (`0x530f37`, `0x5326c3–0x5326f8`). Otherwise the baby could stop to examine the player before swatting it. A later beat can still introduce it.

The bathtub takes over from the room as soon as the baby starts to settle in. Like babies in high chairs, [babies in the bath](../../../../tests/babyz/nursery-crib.test.mjs) no longer turn toward a song or beat broadcast to the room. The original [event list](../../../../tests/babyz/test_installed_event_search.py) checks for a direct room host at `0x5a39ac`.

The [goal checks](../../../../tests/babyz/idle-goal.test.mjs) generate a baby, send a music event and follow the investigation, memory and swat. [Record tests](../../../../tests/babyz/records.test.mjs) follow both attachments and verify release. [Original instructions](../../../../tests/babyz/test_installed_music_goal.py) establish the size and holder change. The timing of a hit in a running original game remains unverified.
