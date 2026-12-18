# The crawl meets fewer toys after a pillow or the Floor Piano

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

When a crawling baby's collisions come to a White or Blue Pillow or to the Floor Piano among the room's toys, they cut the box of the baby's paws to its lowest 25 rows for that toy, and the cut stays for every toy after it in the same update. A toy later in the room's list whose rectangle meets only the upper part of the box is then neither nudged nor used. This page gives what the code does, its evidence and what the port does.

**Defect.** `BabySprite::HandleCollisions` (VA `0x55946a`) works out the box about the paws and universal ball 2 once, before its loop over the room's toys: it stores the box's left, top, right and bottom at VA `0x5598bb`, `0x55997e`, `0x559a41` and `0x559b04`, and the loop starts at VA `0x559b07`. For a toy whose type, adjective 2 (`GetAdjValue`, slot `+0x238`), is 37 or 40, it sets the box's top to its bottom less 25 (VA `0x559e5d`–`0x559ea8`) in the same local that the overlap test of each later toy reads (VA `0x559eb3`). Nothing sets the top back during the loop. The White and Blue Pillow are type 40 and the Floor Piano type 37 ([the White and Blue Pillow](../../toys.md#the-white-and-blue-pillow), [the Floor Piano](../../toys.md#the-floor-piano)).

**Effect.** The cut comes after the test of the horizon and before the overlap test, so a pillow or the Floor Piano below the horizon cuts the box whether or not the box meets it. By this reading, in such an update a toy that comes after it in the list and lies in the box's upper part is passed over, where without the pillow or the piano it would be nudged and, four times in five, used ([toys in the way](../../autonomous-play.md#toys-in-the-way)).

**Port.** [Entry playback](../../../../web/babyz/entry-playback.mjs) keeps the cut for the rest of the update, as the original does. The pages take the room's toys in their order on the page, so which toys come after a pillow or the piano may differ from the original's list.

**Check.** [`idle-goal.test.mjs`](../../../../tests/babyz/idle-goal.test.mjs) checks that a ball after a White Pillow in the list, with its rectangle in the upper part of the box, is passed over, and that the same ball alone is nudged and used. Run it with `node --test tests/babyz/idle-goal.test.mjs`.

**Limits.** Whether the cut was meant for the pillow and the piano alone is not known. The order in which `GetAllToys` gives the room's toys was not read, and the behaviour was not confirmed in the running original game.
