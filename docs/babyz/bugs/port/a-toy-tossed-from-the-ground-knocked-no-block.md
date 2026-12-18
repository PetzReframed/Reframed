# A toy tossed from the ground knocked no block

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A toy thrown upward from the floor flew through a structure of blocks without knocking a block out of it, where the original knocks the blocks it meets in the air. This page gives the failure, its cause, the fix and the check that verifies it.

On a page that carries the Block Bucket, the Playroom's and the house page, a toy that the hand let go on the floor while moving it upward rose and fell through a structure, and every block that it crossed above the structure's floor line stayed in place. Only its roll along the floor afterwards moved the blocks on that line.

**Cause.** `Sprite_Block_X1::RunUpdate` (VA `0x6168d0`) answers every sprite of the room that moves at 1 or faster unless its physics mode, which `AlpoSprite::GetPhysicsMode` reads from field `0x44a0` (slot `+0x21c`), is 3, the mode of a toy that falls in front of the still sprites behind it ([what a falling toy meets](../../nursery.md#what-a-falling-toy-meets)). A sprite in mode 1 rolls and moves a block on the floor line, and a sprite in any other mode moves a block above it (VA `0x616ef8–0x616fbc`). A toss from the floor flies in mode 0 (`AlpoSprite::DoDefaultPhysics`, VA `0x645d34`), as any toy in the air does. The [movable toy module](../../../../web/babyz/intercom.mjs) took the toss for mode 3 and told the structures nothing while it flew, also after its bounces.

**Fix.** The module leaves out only a toy that falls in front of the still sprites behind it, so a toss knocks the blocks it meets in the air as any thrown toy does.

**Check.** [`falling-toy.test.mjs`](../../../../tests/babyz/falling-toy.test.mjs) throws an authored toy up from the floor of a room with a block structure and checks that its first update tells the structure, and that a toy falling in front of a still sprite tells it nothing. Run it with `node --test tests/babyz/falling-toy.test.mjs`. With `BABYZ_GAME_DIR` set, [`test_installed_rooms.py`](../../../../tests/babyz/test_installed_rooms.py) compares the instruction that gives the toss mode 0 and the block's tests of the mode. Run it with `python -m unittest tests.babyz.test_installed_rooms`.

**Limits.** No browser check throws a toy into a structure.
