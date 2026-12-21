# A correction during a lesson could make the baby cry

Start [Teach with toy](../../voice-recognition.md#teaching-with-a-toy) with the matching toy nearby. After the baby attempts the word, press **No**. The house used to count the correction as a scolding as well as a suggestion to try a different pronunciation. Repeated corrections could start a cry. **Yes** also soothed the baby during the lesson.

The [player's words](../../../../web/babyz/entry-playback.mjs) now stay available to the teaching plan through the baby's phrase history. During a lesson or while the baby is responding to **No**, the ordinary reactions to praise, scolding, **Shh** and loud speech stay off. Once the baby returns to play it can respond normally again.

The [original instructions](../../../../tests/babyz/test_installed_goal_manager.py) check goal 36 and plan 31 (`0x59ba48–0x59ba5d`). A recognized phrase skips the ordinary reaction and is marked handled (`0x599bc7–0x599c25`). The loud-sound path skips the same reaction (`0x599c53–0x599c72`). [Generated tests](../../../../tests/babyz/idle-goal.test.mjs) check both pronunciation scores after praise and correction, the response to a repeated **No**, and loud sounds during and outside the response.
