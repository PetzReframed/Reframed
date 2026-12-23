# A baby missed a chance to play with a toy in the hand

A baby can notice a toy the player holds still. When that glance led to play, the house dropped the choice because it had no record of the grip. Waving the same toy could work.

In the original game the glance at the hand and a wave share the play priority check (`0x54a646`, `0x54a65e`). The approach checks for a strong container and the pickup checks the holder and container (`0x54aeaa`, `0x56fb29`, `0x56fb4f`). A toy can stay in the room while the cursor holds it.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now keeps that grip with the play goal. A fresh grab cancels the old offer. A Spoon in a bite or a Milk Bottle in use stays with the player. A swat between feeds makes the [utensil's sound](../../../../web/babyz/kitchen-fridge.mjs) while the player keeps hold.

[Generated babies](../../../../tests/babyz/idle-goal.test.mjs) try a pickup, another grab and a feed. [Kitchen tests](../../../../tests/babyz/kitchen-spoon.test.mjs) check both tools during a swat and a transfer. The [original filters](../../../../tests/babyz/test_installed_event_search.py) establish the play choice. The exact timing of a reach during feeding still needs a comparison in the running original.
