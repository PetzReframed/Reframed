# A baby ignored a playmate's hit

During [Play Together](../../storage.md#play-together), a toy could rebound off another baby and the thrower could remember the hit while the other baby went on playing. A splash of food had the same problem on the floor.

## The original reaction

The toy and food collision handlers tell the baby who threw the object and which object hit it (`0x649695`, `0x6496af`, `0x626bc6`, `0x626be6`). On the baby's next update, `RunUpdate` checks the thrower, a priority below 100, wakefulness, a goal other than 11 and `GetShouldIDoHorizon` (`0x587dc9–0x587e90`). The last check requires byte `+0x51ec`, which [stays clear after pickup](../original/a-lifted-baby-stops-keeping-to-the-floor.md). This explains why an otherwise identical hit can leave a baby alone after the player has moved it.

For a qualifying hit the game clears the goals and adds [goal 37](../../autonomous-play.md#throwing-a-toy-at-a-playmate) at priority 100 with value 1 (`0x587e96–0x587f65`). The value selects plan 41, step 36, skipping the usual pickup and throw (`0x54f89a–0x54f8e1`, `0x5788cd–0x5788f0`).

- If the baby has a toy in hand, `DetachSprites(50, 666)` releases it at speed 50 with a random heading from −128 through 127 (`0x579340–0x579358`, `0x5d8238–0x5d82df`).
- Emotion 2 takes priority 75. The duration is drawn first, `rand2(3, 10) × 14` updates, then the strength, `rand2(1, 75)` (`0x57935e–0x579416`). The emotion has its own timer and can last past the recovery.
- Only a food blob, type 28, draws a percent. At 50 or higher the baby looks toward the thrower and takes the nearest resting action after the current one. For every other hit the game clears the animation queue, suppresses the transition, looks forward and plays action 672 (`0x5794bf–0x57960c`).

## The house

[Entry playback](../../../../web/babyz/entry-playback.mjs) passes the collision to the baby on the floor for one update. A splash is enough to identify the food path. The [Kitchen](../../../../web/babyz/kitchen-fridge.mjs) still handles the serving and its disappearance. The thrower's hit record and the reactions in a high chair and a food fight are independent.

The [action converter](../../../../tools/babyz/entry_animation.py) reads the reaction when the house includes both playmates and standing. Action 673 uses the same 16 poses, 455 through 470, as one standing fall. It starts in state 1 and ends in state 48. Its first frame aligns the motion and gives cue 24. Action 674 layers one of seven scripts there, three playing 111 and one each playing 118, 108, 109 and 110. The scuffle sounds before frame 457. Action 672 can then wait on the ground for action 470, gives cue 5 to follow the thrower, plays 471 to rise and plays action 3 zero to two times. The house reuses the existing poses, sound groups and recovery actions.

## Checks

[Generated pairs](../../../../tests/babyz/idle-goal.test.mjs) exercise a toy collision, a second hit during recovery, a toy knocked out of the hand, the 49 and 50 percent food draws and a splash after a lift. The [instruction comparison](../../../../tests/babyz/test_installed_goal_manager.py) checks the gates, draws and animation calls. The [rebuilt action check](../../../../tests/babyz/test_installed_crawl.py) compares the converted poses, cues and programs. The [house check](../../../../tests/babyz/check_built_house.py) looks for those frames and gesture layers in the page. The evidence comes from the original instructions and scripts. Timing has not been compared against a running original game.
