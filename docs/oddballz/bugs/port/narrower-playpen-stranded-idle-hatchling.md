# A narrower playpen stranded an idle hatchling

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The playpen keeps the creature's position when the player narrows the window. The original idle handler at `10e8:1925` checks the creature's position before advancing the animation. If the entire creature is beyond the playable margin, Cat virtual `+3fc` picks a point back on the floor and starts navigation. For a creature outside the right edge, the target is the new width minus 25 pixels and the creature's captured body width.

The compact playpen's idle handler advanced the pose without checking the new bounds. It now uses the same margin and walking destination as the complete stage. The authored regression hatches Alder on the right side of a 700-pixel floor, waits for idle, narrows the playpen to 375 pixels and checks the first navigation state and its target. [Idle handler](../../../../web/oddballz/states.js) · [Resize regression](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)
