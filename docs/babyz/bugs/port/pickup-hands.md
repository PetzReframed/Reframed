# A baby floated without hands during pickup

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Picking up a baby moved its pose beneath a browser cursor. The [house preparer](../../../../tools/babyz/house_browser.py) carried the separate walking aid, but left out the moving hands from the `HAND_X1` filmstrip.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now keeps two hand drawings next to the baby in the same layer. They follow [the turn in the hand](../../autonomous-play.md#the-turn-in-the-hand) without becoming pickup targets. They also carry [a returning visitor](visitor-landing.md). Cancelling, leaving the room or lifting again removes the old pair. Reduced motion skips the animation.

The [installation check](../../../../tests/babyz/test_installed_crib.py) compares both directions of the filmstrip and the original attachment and draw calls. [Playback tests](../../../../tests/babyz/nursery-entry-playback.test.mjs) follow the two hands through a turn, a brief pickup, lowering the baby from a height and a release. The [rebuilt phone check](../../../../tests/babyz/check_built_house.py) checks that the drawings let touches through.
