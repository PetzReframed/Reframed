# A learner missed a toy held by a playmate

Choose a learner in [Say](../../voice-recognition.md#teaching-with-a-toy) and teach the word for a doll another baby is carrying. The learner used to react to the sound without starting a lesson. The house had searched only the toys the learner could take.

In the original, `ReactToVoiceInterpretation` searches for a matching concept at `0x59a4bc`. `GetAllToys` collects toys in the room and then on its characters (`0x5d721d–0x5d73c5`). The container check in teaching plan 40 exempts a toy held by a character (`0x5d655b–0x5d6569`). The [installed checks](../../../../tests/babyz/test_installed_goal_manager.py) identify the two searches and the exemption.

The [house](../../../../web/babyz/entry-playback.mjs) includes the visible object a playmate holds when choosing the nearest teaching example. A direct offer still comes first. If the holder leaves with the object, the lesson loses its target. The [search after the lesson](wanted-toy-with-playmate.md) can also find a toy the playmate holds.

[Group tests](../../../../tests/babyz/idle-goal.test.mjs) follow the lesson and feedback for a doll and a Milk Bottle. They check that the holder keeps the object and that hiding the holder ends a turn.
