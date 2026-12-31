# A baby ignored speech on a pillow

Put an awake baby down on a [White or Blue Pillow](../../toys.md#the-white-and-blue-pillow). Once the baby sat down, **Yes**, **No**, **Shh** and words to practice used to have no effect until the sit ended. The house checked for a baby playing on the floor or in one of the other places where a baby hears the player. It missed the pillow.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now lets praise and **Shh** soothe the baby during the sit. **No** and a word to practice can interrupt it. The baby can go back to sitting after the reply without another landing. A baby put down asleep follows the [sleep rules](../../voice-recognition.md#where-a-baby-hears-the-player).

In the original, the awake landing gives goal 18 priority 99 (`0x5ca8a9`). The goal keeps both voice flags and allows a return (`0x54783f–0x547880`). A response inherits 99 (`0x599d74–0x599d8d`). At that priority the new goal comes first and the sit waits (`0x5ab83f–0x5ab860`, `0x5ab921`, `0x5aba02`).

[Generated care tests](../../../../tests/babyz/nursery-crib.test.mjs) cover a giggle, soothing, a correction, movement of the pillow during and after the reply, and a gain in word strength. [Installed checks](../../../../tests/babyz/test_installed_pillows.py) compare the goal and voice instructions with the original executable. The timing of a spoken reply was not compared with the running original game.
