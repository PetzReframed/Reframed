# A toy lesson could scold another baby

[Play together](../../storage.md#play-together) with two babies. Leave **Say to** on **All babies**, start [Teach with toy](../../voice-recognition.md#teaching-with-a-toy) and wait for one baby to try the word. After that baby takes the first reply, a later **No** used to scold the other baby too. Even with a name selected, an unrecognized loud sound could make both babies react.

The first learner to use a group reply now becomes the selection in **Say to**. The first reply itself can still reach the group. To teach one baby from the start, choose that baby before speaking. Choose **All babies** to speak to the group again.

The [original instructions](../../../../tests/babyz/test_installed_goal_manager.py) set a listener before checking the lesson answer (`0x59b04a–0x59b0e7`) and skip ordinary reactions in other babies except for their own names (`0x599ef5–0x599ff4`). [Entry playback](../../../../web/babyz/entry-playback.mjs) uses the shared selector for that listener. [Generated tests](../../../../tests/babyz/idle-goal.test.mjs) cover the next correction, a manual choice while a reply is pending, and a sustained sound after the group is selected again.
