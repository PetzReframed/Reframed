# The compact Incubator gave no refusal sound

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The Shelf's click handler at `1150:3349` requests its refusal sound, ID 85, for a press inside the crate that cannot issue an egg. The compact creature playpen can load this recording independently of the optional shelf toys. It previously skipped the check for that layout. It now checks the twelve egg cells against the displayed tray and the number of eggs already out. The compact layout derives those same rectangles from its Shelf filmstrip.

The base sound library supplies `MUTATE18.WAV` for both the Incubator and the Gravitron. A compact export previously included it only when all Gravitron recordings were installed. The exporter now includes the available base recording on its own, and the browser verifies its library, name and ODDSND slot before playback.

The authored test presses an empty cell, takes the first egg onto the floor and tries to take a second with the Incubator at capacity. It verifies that the two refused presses play the bundled PCM sample mapped to `MUTATE18.WAV`, the successful pickup adds no refusal sound, and the first egg retains its slot. [Shelf click handler](../../../../web/oddballz/shelf-contents.js) · [Authored test](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)
