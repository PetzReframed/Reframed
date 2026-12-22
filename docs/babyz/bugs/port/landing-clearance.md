# A baby could land on a playmate or the Toy Chest

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The hand used to lower a baby only when it was high above the floor. A baby released over the Toy Chest, a large toy or a playmate could land right on top of it.

[Pickup and landing](../../poses-and-saves.md#pickup-and-landing) follow the room horizon first. The [playback](../../../../web/babyz/entry-playback.mjs) then checks the bottom of the baby's drawing. When it crosses an obstacle, the hand aims 20 pixels below its bottom. If a 100-pixel strip at the new position still overlaps, the hand checks 150 pixels either side. It takes a single available side or picks between both. With neither available the descent stays vertical. A low toy can block a side without making the hand lower the baby.

[Generated releases](../../../../tests/babyz/nursery-entry-playback.test.mjs) cover both heights, two babies, a toy and the chest. [Installed checks](../../../../tests/babyz/test_installed_crawl.py) compare the selection, depth, edges and side choice with the original instructions. The pages check visible toys in document order, followed by the chest and playmates. The first hit may differ from the original room's order when obstacles overlap.
