# A crying baby refused the requested toy

A baby crying for a ball could play the refusal action for the very ball the player held out. The same refusal could play for the Milk Bottle during a cry for milk.

[The crying plan](../../autonomous-play.md#crying-on-the-pages) tests two things separately. While its whole-second counter is at most three, it looks at the object in the player's hand if the word for it matches the cry. The object can still be across the room. Every 28 updates it checks a nearby offer for a refusal. The original takes its 80 percent draw before it compares the words. A match skips the refusal even after the early looks end.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now compares those words in both places. Seeing the right toy does not end the cry. [Taking the toy](../../toys.md#the-offer-test) or [drinking the milk](../../feeding.md#the-bottle-and-the-cry) has its own checks.

The [goal manager test](../../../../tests/babyz/goal-manager.test.mjs) covers updates 55 and 56, matching and unrelated toys, a cry without a word and both sides of the refusal draw. The [floor test](../../../../tests/babyz/idle-goal.test.mjs) moves the bottle into the hand at a distance. The [original comparison](../../../../tests/babyz/test_installed_goal_manager.py) checks the look and the offer in `BabyPlanCry::Execute` at `0x56a131–0x56a194` and `0x56a28f–0x56a369`.
