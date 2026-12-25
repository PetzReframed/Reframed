# Crying and other responses ran on a shorter clock

A crying baby could keep looking for a bottle past the end of the third second. Picking the baby up or leaving the room could also put off the next refusal or keep a previous reaction to clothes recent for too long.

The original counts the house clock at shell offset `+0x67c` in fourteen frames per second. The plan and its current step measure seconds against their start frames (`0x5adeff`). A cry checks an offer every 28 frames (`0x56a282`) and searches for care every 70 (`0x5572f3`). A recent event drops out of the drama manager's history at the end of its period (`0x45374a`).

[Entry playback](../../../../web/babyz/entry-playback.mjs) now reads that clock for plans, spoken phrases and recent cries, lessons, sounds and clothing reactions. Time in the hand and time in another room count even when the plan cannot run. Returning to the room doesn't replay missed steps.

[Generated play checks](../../../../tests/babyz/idle-goal.test.mjs) cover the last look at the bottle, a care search on a pillow the end of the clothing window and the first new sound after 29 house frames (`HandleVoiceRec` at `0x611ac9`). [Plan checks](../../../../tests/babyz/goal-manager.test.mjs) cover an offer after time away. The [original plan](../../../../tests/babyz/test_installed_goal_manager.py) and [event history](../../../../tests/babyz/test_installed_locomotion.py) checks read the instructions in the supplied game.
