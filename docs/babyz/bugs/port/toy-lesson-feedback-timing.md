# Toy lessons asked for feedback too early

Start [Teach with toy](../../voice-recognition.md#teaching-with-a-toy) beside a matching toy and reply as soon as the baby tries the word. The prompt invited a reply before the baby could use it. The first **Yes** or **No** could disappear without any change to the pronunciation.

The [original plan](../../../../tests/babyz/test_installed_goal_manager.py) waits 28 updates after asking for a sound. A phrase already 14 frames old is too late when that wait ends (`0x578500–0x5785bf`). [Entry playback](../../../../web/babyz/entry-playback.mjs) reports when the plan can use a reply, the answer it took and the end of the lesson. The [Say panel](../../../../web/babyz/voice.mjs) uses each listener's own turn. Other listeners can still receive ordinary praise or correction.

The [generated lesson](../../../../tests/babyz/idle-goal.test.mjs) gives one reply on the first available turn, checks the pronunciation change in both directions and leaves the room. The [panel checks](../../../../tests/babyz/babyz-voice.test.mjs) switch learners and close and reopen Say during a lesson.
