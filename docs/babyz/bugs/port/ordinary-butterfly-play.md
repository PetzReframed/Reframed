# Babies skipped ordinary play with a butterfly

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A butterfly can invite a chase or ordinary play. When the draw selected ordinary play, the page looked for the butterfly among movable room toys. The visitor has a rectangle for the current frame and no entry in that list, so the baby ignored it.

[Playback](../../../../web/babyz/entry-playback.mjs) follows the [visitor](../../../../web/babyz/butterflies.mjs) through the normal approach and uses its moving rectangle at contact. When the butterfly leaves, the baby stops following it before the next frame tries to turn toward its position.

The original checks for a strong container at `0x54aeaa`. A butterfly passes that check. At pickup the baby tries to attach it with the last flag set (`0x55ca5d`). The target refuses. The baby still checks for comfort and a matching want, then can retry because the hand is empty (`0x55ce63`). A swat keeps the contact and direction draws. The page leaves the visitor's flight to its own updates. It skips the generic velocity write and the empty use handler in Flowers (`0x100012e0`). The effect of velocity on flight has not been compared with the running original.

[Generated play tests](../../../../tests/babyz/idle-goal.test.mjs) check both choices, the empty hand and departure during a walk, pickup and swat. The [installed comparison](../../../../tests/babyz/test_installed_event_search.py) checks the visitor's methods, the attachment flag and the transition after a failed pickup.
