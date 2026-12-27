# Switching toy chests ignored the pointer

Changing chests could put the first toy on the left even when the hand
was over a free slot on the right. The original calls `Sprite_Case::SetRects`
at `0x6821b8` for each toy it transfers.

[The chest](../../../../web/babyz/chest.mjs) converts the pointer position
to room coordinates and uses the normal drop calculation against the new
chest's position and lid. Each toy takes a free slot before the next one
is considered. Keyboard confirmation starts at the first free slot. The
browser transfers toys in their previous slot order, so it can pick
different surplus toys from the original game's sorted list.

[Chest tests](../../../../tests/babyz/chest.test.mjs) include a scaled view,
both lid positions, ties, a keyboard change and a smaller chest.
