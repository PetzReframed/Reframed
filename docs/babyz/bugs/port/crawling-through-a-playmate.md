# Crawling through a playmate

A baby going for a toy could crawl straight through another baby. The house checked toys and the toy chest for [obstacles](../../autonomous-play.md#toys-in-the-way) and missed other babies.

## How contact stops a stride

The `BabySprite` constructor clears the bump and use flags, then sets byte `+0x3dd9` (`0x580e44–0x580e64`). `HandleDodging` searches the room with `DodgeMatch` (`0x557e93–0x557ed9`). Its test at `0x411cd0` calls slot `+0x22c`, which reads that byte. The loop skips the crawler itself, anyone the player holds and sprites whose immediate host is outside the room's own list (`0x557f31–0x558060`).

The leading hand must be strictly between the other baby's left and right edges. Crossing into the bottom quarter of the drawing can put the crawler back at its previous draw point (`0x5580b6–0x558286`, `0x558631`). The other baby gets no push. On the next update of state 33, the stop can divert a walk to a toy or end the final approach to an instrument (`0x561c39–0x561c79`, `0x5620ac–0x56265d`).

## Which baby appears in front

Even an overlap without a stop can change which baby the player can pick up at the point where the drawings meet. The base sprite sets byte `+0x3dda` (`0x63f16a`). The baby's `GetDodgeZFixable` reads it at `0x40f11a`. With the byte set, `HandleDodging` uses the side of the first stop until contact ends. Side 1 puts the crawler in front and side 2 behind. Before a stop, a leading hand above the other baby's bottom edge puts the crawler behind (`0x558cda–0x558d72`).

The link at `+0x4414` names the other baby. Mode 0 of `+0x4418` requests a place behind it and mode 3 a place in front. Both set byte `+0x4404` on the crawler, allowing the normal sort even on overlap (`0x558e8c–0x558ec0`, `0x558fd9–0x55900d`). After sorting, `Host::FixZFixes` moves a sprite on the wrong side to the requested side (`0x5e6bc0`).

## In the house

[Entry playback](../../../../web/babyz/entry-playback.mjs) checks the current rectangles of visible playmates after the toys and chest. A baby in the hand, a high chair or the tub leaves the path clear. The house uses the last obstacle's size for the detour and reports a single link to the [draw order module](../../../../web/babyz/draw-order.mjs). A lift breaks the link. A toy in the baby's hands moves with its drawing.

When every baby in a cycle requests the same side, the house leaves those links to the ordinary depth sort. This port choice prevents babies at equal depths trading places every update. The original order of simultaneous contacts and the appearance of overlapping babies have not been compared in the running game.

The [room tests](../../../../tests/babyz/idle-goal.test.mjs) cover a direct stop, an edge miss, a departing playmate, a lift, a high chair, a detour toward the same toy and both directions of contact. The [draw order tests](../../../../tests/babyz/draw-order.test.mjs) cover a held toy, pickup of either baby and cycles of two and three. The [installed comparison](../../../../tests/babyz/test_installed_crawl.py) checks the flags, match, exclusions, movement and push tests, and both drawing modes.
