# A baby floated without hands during pickup

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Picking up a baby moved its pose beneath a browser cursor. The [house preparer](../../../../tools/babyz/house_browser.py) carried the separate walking aid, but left out the moving hands from the `HAND_X1` filmstrip.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now keeps two hand drawings next to the baby in the same layer. They follow [the turn in the hand](../../autonomous-play.md#the-turn-in-the-hand) without becoming pickup targets. They also carry [a returning visitor](visitor-landing.md). Cancelling, leaving the room or lifting again removes the old pair. Reduced motion skips the animation.

During a trip to Grandma the hands used to cross over as the baby turned. `DoHandCursorsHoldingBaby` overrides the rotation in states 21 and 22 (`0x53e0e9–0x53e126`). The left hand supports the seat on the way out and the head on the way back. An ordinary pickup uses the current turn again.

The [installation check](../../../../tests/babyz/test_installed_crib.py) compares both directions of the filmstrip and the original attachment and draw calls. [Playback tests](../../../../tests/babyz/nursery-entry-playback.test.mjs) follow the two hands through a turn, a brief pickup, lowering the baby from a height and a release. The [rebuilt phone check](../../../../tests/babyz/check_built_house.py) checks that the drawings let touches through.
