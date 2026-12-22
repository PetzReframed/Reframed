# Crawling after a lift

A baby that had been picked up once could crawl above the back edge of the floor, pass through furniture and stop nudging toys for the rest of the room visit. A playmate's throw could still count as a hit, but the baby on the floor would ignore it.

## The original update

`BabyStateHeld` and `BabyStateDropped` clear byte `+0x51ec` on each call (`0x539ca7`, `0x53bde5`). So do the active drops at a food bowl, book, block structure, high chair or tub, and musical instrument (`0x533002`, `0x5bbcb9`, `0x5bef96`, `0x5c3d52`, `0x604ea5`). A search for stores at that displacement found the initial values in `InitBabySprite` and `ResetCharacter` but missed the store at the end of every full update.

`RunUpdate` executes the state at `0x5881df`, then calls `HandleDodging` and `HandleCollisions` (`0x5881fa`, `0x588218`). It subtracts `0x3b50` from its incoming `AlpoSprite` pointer to get the baby. On returning it sets byte `+0x169c` from that incoming pointer to 1 (`0x5885bf–0x5885cb`). That is the same byte at `+0x51ec` from the baby.

The last landing update can start another action with the check still off. The next update can [keep the baby on the floor](../../autonomous-play.md#the-crawl), [react to a hit](playmate-hit.md) and [meet toys or furniture](../../autonomous-play.md#toys-in-the-way). A ledge such as the couch, table or crib at `+0x5454`, or a high chair or tub at `+0x5444`, independently prevents the floor check (`0x58cc15`).

## The house

[Entry playback](../../../../web/babyz/entry-playback.mjs) resumes floor checks at the start of the first update on the floor after a landing. It takes the last draw point from the landing. Even when the original skips a stop, `HandleDodging` saves that point (`0x557c86–0x557c9a`). A first step into furniture can therefore put the baby back where it landed.

The [room tests](../../../../tests/babyz/idle-goal.test.mjs) cover the landing and first crawl frames, a ball the baby nudges and uses, a chest that blocks the first step and a food splash from a playmate. The [installed comparison](../../../../tests/babyz/test_installed_crawl.py) checks the two pointer offsets, the order of calls and the checks for the ledge and container. The timing has not been compared with the running original.
