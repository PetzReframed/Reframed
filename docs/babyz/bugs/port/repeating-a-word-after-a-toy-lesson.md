# Repeating a word interrupted play just after a lesson

After a [toy lesson](../../voice-recognition.md#teaching-with-a-toy), the baby can look for a toy with the name it just learned. Saying the word again could immediately replace that play with another repetition.

The original starts a 42-update wait only when the search finds a toy (`0x54f108–0x54f438`). The counter belongs to the learner. It drops by one on each update of the baby (`0x5876d8–0x58770b`). The check in `ReactToVoiceInterpretation` comes after the chance to teach with a matching toy and before the fallback to goal 29 (`0x59a811–0x59a895`).

[Entry playback](../../../../web/babyz/entry-playback.mjs) keeps the first update on which that baby can repeat a word again. Removing the toy leaves the wait in place. A request during the wait does not train the word or queue a reply. The player can still give praise and teach with another toy.

The [generated lessons](../../../../tests/babyz/idle-goal.test.mjs) cover the last blocked update, the first allowed one, a second toy, a second listener and a toy removed before the search. The [installation checks](../../../../tests/babyz/test_installed_goal_manager.py) compare the instructions that start, lower and test the counter. The timing in the running original remains unverified.
