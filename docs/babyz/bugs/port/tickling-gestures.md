# Tickling always used the same sitting pose

A baby sitting in the alternate pose would switch to the usual gestures as soon as the player [tickled](../../autonomous-play.md#tickling) it on the floor. Try stroking the baby's body with the Rag. A short stroke and a movement of ten pixels or more can each get a different gesture, depending on how the baby was sitting.

In the original, state 49 calls `GetNearestActionForCorePose(0)` and keeps action 1 or 2 at `+0x7614`, using 2 for any other result (`0x5ccfa1–0x5ccfd5`). Action 1 comes from script states 2, 10, 22, 29 and 37 to 39. Leaving the petting regions plays the stored pose. The head, diaper and feet retain their own 80 percent chance of a response.

For the general response, a draw below 10 plays the pose. Otherwise a movement under ten pixels gives action 43 for pose 1 or 46 for pose 2. A longer movement gives 60 or 64 respectively. The game records this choice at `+0x5420` and pushes it **before** a 5 percent chance to choose the next pose. A draw below 50 gives pose 2, otherwise pose 1 (`0x5cdbe3–0x5cdccc`). When the hand stops, state 30 still uses that pose (`0x5ce16a–0x5ce1cf`).

[Playback](../../../../web/babyz/entry-playback.mjs) now uses the [existing sitting and music scripts](../../../../tools/babyz/entry_animation.py). A preview missing the alternate pose or its gestures still uses pose 2 and keeps both draws. [Generated tests](../../../../tests/babyz/tickling.test.mjs) exercise the two gesture speeds, settling back down, the redraw boundary and a limited preview. The [installation comparison](../../../../tests/babyz/test_installed_tickling.py) checks the instructions and the ending state's dispatch table. These checks do not compare a live session with the original game.
