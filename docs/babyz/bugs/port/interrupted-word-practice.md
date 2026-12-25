# A baby could abandon a word lesson for a new request

A baby could stop answering **No**, repeating a word or [practicing with a toy](../../voice-recognition.md#teaching-with-a-toy) to ask for the player or soil a diaper. The same thing could interrupt a baby putting down a toy before the frame that released it.

## Which actions wait

The original clears byte `+0x15f` when it creates a goal (`0x5aa29f`). The first execution sets this byte for a drop (`0x544468`), a reply to **No** (`0x54cb52`), word repetition (`0x54cbef`), a slide (`0x54d80b`) and a teaching conversation (`0x54f0be`). [Entry playback](../../../../web/babyz/entry-playback.mjs) had checked a shorter list of activities.

Both the [diaper goal](../../autonomous-play.md#poop-on-the-pages) and a [new request](../../autonomous-play.md#asking-for-the-player-or-looking-for-a-toy) test this byte and return zero weight while it is set (`0x54bbc9`, `0x550ace`). Otherwise either can take priority 99, enough to replace the reply. A playmate's [invitation to answer a gift](../../autonomous-play.md#bringing-a-toy-to-a-playmate) also checks the byte (`0x531aa5`).

The diaper countdown continues. A later search can choose the overdue activity. The player can still pick up the baby and can give feedback during a lesson.

[Generated room tests](../../../../tests/babyz/idle-goal.test.mjs) cover a search before the first listening step, an expired countdown during each reply and a drop, a new request after a bark, a pickup and a word strengthened by praise. [Installed checks](../../../../tests/babyz/test_installed_goal_manager.py) compare the original instructions. The timing of simultaneous input and care events has not been compared with a running original game.
