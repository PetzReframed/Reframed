# A baby missed the player's voice during care

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Try **Yes** while a baby sits on the couch. It can giggle and stay in its seat. Praise during a slide ride leaves a queued cheer in place. On the changing table or asleep on the floor a baby can hear **Shh** without turning to look.

The [house](../../../../web/babyz/entry-playback.mjs) used to ignore the player's words and loud sounds in all four situations. The [original voice events](../../voice-recognition.md#where-a-baby-hears-the-player) reach babies whose host is the room. The couch, changing table, slide and floor sleep keep the baby in that room. The high chair and tub take the baby inside their own containers.

The house now accepts voice feedback in those four states. A correction leaves the current activity in place. [Generated checks](../../../../tests/babyz/nursery-crib.test.mjs) follow the responses and the two exclusions. The [installation comparison](../../../../tests/babyz/test_installed_event_search.py) checks the host, goal flags, automatic looks and pending sounds.
