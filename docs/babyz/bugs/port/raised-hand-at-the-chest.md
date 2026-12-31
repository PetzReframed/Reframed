# A raised hand could stop a crawl at the toy chest

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The crawl used both hands to test the depth of an obstacle even while one
was waving above it. A hand passing over the chest could stop the baby.
A foot crossing the same line could pass straight through it.

In `BabySprite::GetHandBorderPoint` at `0x559114`, a baby near the chest
checks the two raised-hand flags separately. Flag 8 replaces universal
ball 6 with ball 8. Flag 16 replaces ball 7 with ball 9. After those
substitutions the baby's turn decides which point leads.

[Playback](../../../../web/babyz/entry-playback.mjs) uses the current
chest bounds. The original proximity test at `0x5d636d` accepts a baby whose
left or right edge is between the sides and whose bottom is above the
chest bottom and less than half a baby height above its top. A baby whose
centre is below the chest centre also qualifies.

The [crawl check](../../../../tests/babyz/idle-goal.test.mjs) moves
one point at a time across the depth line, once for each hand. The
[installation comparison](../../../../tests/babyz/test_installed_chest.py)
checks the edge tests, flags and ball choices.
