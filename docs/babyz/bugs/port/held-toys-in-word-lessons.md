# A word lesson could skip a toy in hand

Hold a doll across the room from a baby on the floor and [teach its name](../../voice-recognition.md#teaching-with-a-toy). The baby could miss the doll until you brought it close. If the baby was playing with a doll, naming it could start a lesson about a second doll farther away.

## How the baby chooses

An [offer](../../toys.md#the-offer-test) with the right word wins. Otherwise the baby looks for the nearest match. Setting the doll down in the room keeps the lesson going. Putting it away ends the lesson even if another doll is nearby.

- `ReactToVoiceInterpretation` checks the offer at `+0x5430`, then calls `GenericFindDesktopConceptMatch` if needed (`0x59a46a–0x59a4bc`). The search compares distances between drawing centers and keeps the first match on a tie (`0x594b40–0x594eb6`).
- `RunClicks` sets the cursor as grabber. An ordinary movable toy stays in the current Area or moves there (`0x640643–0x640745`). `GetAllToys` also checks the possessions of characters in the Area, including the learner (`0x5d721d–0x5d73c5`).
- Only after the search does the baby check the object of goal 23. If the baby is playing with the chosen copy, it can repeat the word through goal 29 (`0x59a520–0x59a591`, `0x59a811–0x59a895`). A lesson that starts checks whether the toy has gone into a container (`0x5782b7–0x57830f`).

[Entry playback](../../../../web/babyz/entry-playback.mjs) includes those held copies when starting a lesson. A [bottle or food in hand](teaching-with-food-in-hand.md) can also start a lesson from across the room. [Generated room tests](../../../../tests/babyz/idle-goal.test.mjs) cover the microphone setting, **Teach with toy**, a close offer, putting a doll down or away and choosing between two dolls during play. [Installed checks](../../../../tests/babyz/test_installed_goal_manager.py) compare the original instructions. The exact sequence in a running original room has not been compared.
