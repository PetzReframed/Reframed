# Rooms stopped advancing when all babies visited Grandma

On the house page, [`entry-playback.mjs`](../../../../web/babyz/entry-playback.mjs) drives the shared 30 ms `babyz-room-frame` clock that updates Back Yard outdoor visitors ([`bunny.mjs`](../../../../web/babyz/bunny.mjs), [`butterflies.mjs`](../../../../web/babyz/butterflies.mjs)) and room listeners. When every baby in the household was away at Grandma's House (`data-baby-absent="true"`), no active baby pose ran `step`, leaving the shared room clock stopped and preventing the Back Yard rabbit from arriving in an empty house.

[`entry-playback.mjs`](../../../../web/babyz/entry-playback.mjs) now runs an empty-house 30 ms room-frame timer whenever the visible room has no active baby present and stops that fallback clock as soon as a baby enters or returns.

[`nursery-entry-playback.test.mjs`](../../../../tests/babyz/nursery-entry-playback.test.mjs) checks that `babyz-room-frame` advances in an empty house and hands back cleanly when a baby arrives.
