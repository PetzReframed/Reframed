# A baby missed the chance to ask for a clean diaper

A baby could dirty the diaper and sit through the [diaper routine](../../autonomous-play.md#poop-on-the-pages) without trying to say `poop`. The house remembered the topic and counted down the wait, then started another wait without asking the baby to speak.

In `BabyPlanPoop::Execute`, step 12 starts metascript 362, sets concept 33 and looks up a pronunciation in the baby's memory. This lookup allows a random choice even when one pronunciation is stronger than the others. The plan keeps the result in tone 0 (`0x572f62–0x573019`). A [touch on the diaper](diaper-tickle.md) uses the strongest pronunciation instead.

Step 13 asks for that same word after 42 updates and again every 70, 84 or 98 updates while the script runs (`0x5730c8–0x57310c`). The request uses drama variable 1. If the voice is busy, the waiting sound keeps its place and the plan still draws a new wait. Otherwise the baby adjusts the word to its current speech stage (`0x43530f–0x43535e`). A missing word leaves this request silent. Saying it does not train it.

[Playback](../../../../web/babyz/entry-playback.mjs) uses the baby's [speech memory and voice rules](../../../../web/babyz/speech.mjs). [Generated cases](../../../../tests/babyz/idle-goal.test.mjs) cover the first and later requests, two pronunciations, speech stages, a busy voice and a missing word. The [installation check](../../../../tests/babyz/test_installed_goal_manager.py) compares the original lookup, saved pronunciation, speech request and wait instructions.
