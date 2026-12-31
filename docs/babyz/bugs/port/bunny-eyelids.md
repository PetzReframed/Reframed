# The Back Yard bunny was missing its eyelids

[Babyz](../../README.md) | [The bunny](../../toys.md#the-bunny)

The visitor could look at a baby or follow the hand, but the whole iris stayed
visible even when the bunny turned away. The [room preparer](../../../../tools/babyz/bunny.py)
now keeps the colors from the bunny's appearance. Eyes 15 and 14 take irises 28
and 27. The upper lids use palette entry 62 and the lower and side lids take
entry 64 from head ball 24.

The [visitor](../../../../web/babyz/bunny.mjs) starts with the level lids of
`InitScriptSprite` (30 percent closure at `0x4d1646` and `0x4d16a5`). Its first
hop frame precedes `RunUpdate`. On every update, `EyesNormal(0)` sets the
targets before the check for nearby sprites (`0x622420–0x622446`).
`PopScript` steps the [lid channels](../../../../web/babyz/eyes.mjs) through
slot +0x198 (`0x4e4dfc`), even when it reaches the end of an action.
A hop can end and the next one start within one update (`0x622c85` and
`0x622ec4`). The bunny is a toy, so it skips the blink and its random draws
in `CharacterSprite::HandleBlinkingHiccupingBurping`.

The [renderer](../../../../web/babyz/live-models.mjs) draws the iris and lids
together on the visible pixels of each eye, using the same clipping as a
baby's portrait. This leaves no second circle over the lids.

The [visitor tests](../../../../tests/babyz/bunny.test.mjs) hold one pose
through the first updates. The [room tests](../../../../tests/babyz/test_back_yard.py)
cover appearances with and without eyes. The
[installed comparison](../../../../tests/babyz/test_installed_bunny.py)
reads the stock eye pairs, colors and calls. These checks do not compare
a recording of a visit in the original game.
