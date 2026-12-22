# Stroking a baby could never wake it from a floor nap

Pressing beside a baby and moving onto its head could start a tickle while it played. As soon as the baby started settling down for a [floor nap](../../sleep.md#sleeping-on-the-floor), the [house](../../../../web/babyz/entry-playback.mjs) stopped tracking that gesture and skipped the tickle check.

The original keeps goal processing on in state 43, including after a sleeping landing. `HandleTickling` runs before the state update (`0x58812e`). It checks the tug count, goal processing, the [touch locks](../../autonomous-play.md#tickling) and whether the hand touches a ball. `AmITickling` tests states 49, 30, 1 and 53 (`0x5cef82`). The bare hand also skips state 46 (`0x55b7c7`). Goal 32 runs below the priority cutoff of 100.

A successful stroke keeps the rest of the current action and switches to state 49 (`0x55ba08–0x55ba2b`, `0x5cebb2`). On leaving state 43, the baby loses the sleeping expression and regains its automatic gaze and voice (`0x564c50–0x564c73`). `AreWeAsleep` only recognizes states 26 and 43 (`0x58e202`). The sleep goal sets byte `+0x15c` (`0x54d737`), so `CleanUpAfterTickling` deletes it and updates the goals (`0x5cedaa–0x5cedf4`).

The [room tests](../../../../tests/babyz/nursery-crib.test.mjs) stroke a baby during a yawn, asleep on its back and after landing on its tummy. They check for a return to ordinary play and cover pickup, crib sleep, the landing and the [touch lock during a press](tickling-after-helping-a-baby.md). The [installed comparison](../../../../tests/babyz/test_installed_tickling.py) checks the instructions in the executable. The gesture in the running original remains unverified.
