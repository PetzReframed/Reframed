# A word lesson could skip the baby's own Milk Bottle or Spoon

Say “milk” while a baby plays with a Milk Bottle and a playmate holds another one farther away. The baby could start a [lesson](../../voice-recognition.md#teaching-with-a-toy) about the playmate's bottle. The same thing could happen with two Spoons carrying the same food word.

The Kitchen draws these objects separately from ordinary toys. Picking one up removes it from the list of loose Kitchen objects. [The lesson search](../../../../web/babyz/entry-playback.mjs) now counts the learner's visible utensil among the babies' possessions. A matching offer from the player wins first. Otherwise, if the nearest match is the very object the baby is playing with, the baby can repeat the word. A closer copy can still start a lesson.

[Original instruction checks](../../../../tests/babyz/test_installed_goal_manager.py) cover the search through characters' possessions (`0x594bcc`, `0x5d721d–0x5d73c5`) and the check against the current play target after that search (`0x59a520–0x59a591`). [Generated room tests](../../../../tests/babyz/idle-goal.test.mjs) place a second Spoon on the floor or a second bottle in a playmate's hand and move it closer and farther away. They also check that withdrawing an offered bottle ends its lesson even with another bottle in reach.
