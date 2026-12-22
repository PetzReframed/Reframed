# A baby missed a name during a lesson

Start [Teach with toy](../../voice-recognition.md#teaching-with-a-toy) with two babies in the room. When the learner is ready for feedback, say the other baby's name on its own. The microphone could switch **Say to** while the first baby kept waiting for a reply.

[Entry playback](../../../../web/babyz/entry-playback.mjs) kept only dictionary words for the listening plans. It now keeps the time and concept of a recognized name too. During the feedback turn the learner can answer its own name. Another baby's name ends the lesson without scoring the attempt. A name followed by a word in the same recognition still [directs the word](../../voice-recognition.md#speaking-to-one-baby) to the named baby.

The [original dictionary](../../../../tests/babyz/test_installed_media.py) maps name indices from 1000 through 9999 to concept 1 for the listener and 2 for another baby (`0x44e3cd`). The browser supplies the name vocabulary. The original game's name vocabulary setup returns zero.

- In a toy lesson, `ReactToUserTeaching` returns false for concept 2 before setting the listener or changing pronunciation strength (`0x59b042–0x59b06a`). The plan then goes to step 8 (`0x5785bf–0x5785f9`).
- During ordinary word repetition, goal 29's plan checks the newest phrase. For concepts up to 30 it replaces the pending reply with a general vocalization at `+0x7598` (`0x575404–0x575408`, `0x575670–0x57568a`). The earlier word keeps its practice credit.

[Installed checks](../../../../tests/babyz/test_installed_goal_manager.py) cover these branches. [Generated cases](../../../../tests/babyz/idle-goal.test.mjs) send the name concepts directly and check the lesson turn, selected listener, voice and pronunciation scores. They do not exercise a physical microphone.
