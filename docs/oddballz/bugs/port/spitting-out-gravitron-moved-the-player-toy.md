# Spitting out a Gravitron could move the player’s toy

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

If a creature swallowed one Gravitron and the player took another from the Shelf, the creature could spit out an empty space. Its swallowed toy stayed hidden, and the playpen moved and pushed the Gravitron held by the player.

The original spit at `1138:10e8` uses the same type-18 sprite for clearing its holder, moving it to ball 7, giving it velocity, and showing it. In the browser, the Cat resolves a swallowed copy by its owner. Clearing the holder changes that lookup, which can then pick the nearer Gravitron. The spit now retains the physical owner selected at the cue for all four operations.

The install-free regression takes and moves the second Gravitron with sampled pointer input, advances the spit cue through the script interpreter, then releases the toy in the player’s hand. [Spit action](../../../../web/oddballz/magnet-reaction.js) · [Regression](../../../../tests/oddballz/oddballz-playing.test.mjs)
