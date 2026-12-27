# A lesson ended when the baby saw the Spoon

With the microphone on, hold a Spoon carrying banana food near a baby playing on the floor and say “banana”. The baby could start the [lesson](../../autonomous-play.md#a-heard-word) and immediately abandon it. The approach looked for an ordinary room toy, while the Kitchen draws the Spoon separately.

The [original instructions](../../../../tests/babyz/test_installed_goal_manager.py) copy the food's word concept to the Spoon (`0x63cad9`, `0x63e251–0x63e25d`). A matching offer takes precedence over the room search (`0x59a46a–0x59a4bc`). The teaching plan checks for a container (`0x5782b7–0x57830f`). A loose Spoon held by the cursor still belongs to the room.

[Entry playback](../../../../web/babyz/entry-playback.mjs) keeps the offered Spoon available during the walk and the lesson. The house limits this to the same Spoon held by the player with the same food. It leaves the bite and tray rules unchanged. [Generated cases](../../../../tests/babyz/idle-goal.test.mjs) cover learning from praise and ending the lesson on release, replacement or a different food.
