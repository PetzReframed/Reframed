# A baby missed a wanted toy in a playmate's hand

A baby asking for milk could keep searching while a playmate held a Milk Bottle nearby. A learner could also finish a [lesson](learning-from-a-playmate.md) about a doll and immediately lose sight of it.

The original calls `GenericFindDesktopConceptMatch` during a request (`0x57a67f`) and after a lesson (`0x54f108`). It considers room toys before the possessions of characters (`0x5d721d–0x5d73c5`). A nearer match replaces the current choice, and a tie keeps it. The check for a container at `0x594e58` exempts a character holding the toy (`0x5d655b–0x5d6569`). Play and pickup use the same check at `0x54af1c` and `0x56fb4f`.

[Entry playback](../../../../web/babyz/entry-playback.mjs) follows the chosen copy during the approach. If the playmate puts it down, the baby can pick it up. The house ends the attempt if the toy is still held at contact. This protects the holder's grip. Whether the running original ever transfers a toy directly between babies remains unverified.

The [room tests](../../../../tests/babyz/idle-goal.test.mjs) cover a held bottle, a release on the way, a tie with a loose copy and play after a lesson. The [installed checks](../../../../tests/babyz/test_installed_goal_manager.py) cover both searches and the container checks.
