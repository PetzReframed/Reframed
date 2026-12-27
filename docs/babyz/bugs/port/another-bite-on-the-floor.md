# A second snack went unnoticed

A baby on the floor could eat a cookie or cracker from the hand, then ignore another snack at its mouth until the feeding ended. [Entry playback](../../../../web/babyz/entry-playback.mjs) discarded glances at the hand throughout the feeding.

In the original, biting a treat makes the cursor the target of the eating goal and its plan (`0x5a084f`, `0x5a0a21`). On the next glance at food in the hand, event 20 can replace the cursor in both places (`0x544e2b–0x544fc7`). State 23 reads the new target and checks whether it is a Spoon (`0x59ebac–0x59eecc`).

The page now keeps the same [floor feeding](../../feeding.md#a-treat-from-the-hand) active. A new offer still has to pass the usual checks. The first bite keeps its own flavor and chew count until the baby swallows.

The [floor tests](../../../../tests/babyz/idle-goal.test.mjs) offer a cracker or a full Spoon after a cookie. They check the order of the bites, one meal per serving and the continuation of the original goal. The [installed comparison](../../../../tests/babyz/test_installed_event_search.py) checks the original instructions.
