# A baby could miss the toy in your hand after asking for it

Hold a ball near the floor when a baby [asks for one](../../autonomous-play.md#asking-for-the-player-or-looking-for-a-toy). The baby could keep searching or walk toward another ball farther away. A baby could also finish a [word lesson](../../voice-recognition.md#teaching-with-a-toy) about a doll in your hand and immediately miss the same doll when looking for something to play with.

## Finding the toy

The request checks every tenth shell update during the search. A completed lesson checks again and can choose a different copy. Both use `GenericFindDesktopConceptMatch` (`0x57a67f`, `0x54f108`). An [ordinary toy in the cursor's grip](held-toys-in-word-lessons.md) stays in the room. It can win on distance and lead to play at priority 98 (`0x55140f–0x551411`, `0x54f190–0x54f192`). Finding a toy after the lesson also starts the [wait before repeating a word](repeating-a-word-after-a-toy-lesson.md).

Plan 23 checks the holder and whether the toy is in a container (`0x56fb29–0x56fb72`). The pickup calls `AttachSprite` (`0x55ca87`), which sets the baby as grabber (`0x5d8096`). `SetGrabbing` clears the cursor's hold (`0x642b6c–0x642bfe`).

[Entry playback](../../../../web/babyz/entry-playback.mjs) keeps the [current grip](../../../../web/babyz/intercom.mjs) with the chosen toy. The baby can take or swat the toy while you hold it or play with it after you let go. The house treats grabbing it again as a new choice by the player. A previous search cannot take it from that grip. A playmate's [hold](playing-with-a-playmates-toy.md) follows its own rules.

The [Milk Bottle](../../../../web/babyz/milk-bottle.mjs) and [Spoon](../../../../web/babyz/spoon.mjs) use separate feeding controls. A baby could recognize one in a lesson, then fail to find it on the next search. Both searches now include the utensils in the hand. The baby can take the same grip for play until a bite or drink starts.

A [cry for a particular toy](../../autonomous-play.md#crying-on-the-pages) also uses the word search (`0x5517bf`). Without a new wave from the player, the search used to skip the hand and could send the baby to a farther toy. The winning copy now carries its current grip into play. A later grab still belongs to the player and a bottle already in use stays with the feeding baby.

The [generated room cases](../../../../tests/babyz/idle-goal.test.mjs) cover two balls, putting one away, a new grab, release, ongoing feeds and play after a lesson about milk or banana. The [drag cases](../../../../tests/babyz/room-toys.test.mjs) cover still and moving grips. [Installed checks](../../../../tests/babyz/test_installed_goal_manager.py) compare the original instructions. The sequence has not been compared in a running original room.
