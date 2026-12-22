# A baby gathering toys missed the one in the hand

Babies at [grasp stage 7](../../autonomous-play.md#the-development-stages) can [gather toys](../../autonomous-play.md#gathering-toys) into a pile. The house left a toy out of this search while the player held it. The goal also stopped if it found that toy in the hand.

In the original, `GetHoardingSprite` asks the current room for toys of kind 6 and size 99 or smaller. It keeps those whose rounded distance from the pile exceeds 100 pixels (`0x58eb1d–0x58ec75`). A toy grabbed by the cursor stays in that room (`0x640643–0x640745`). Goal 13 chooses pickup plan 23 when the baby is empty-handed (`0x546a3a–0x546a84`). The container check lets that approach continue (`0x56fb29–0x56fb5c`, `0x5d6528`). At the pickup cue, state 36 measures the reach and can take the toy from the cursor (`0x55ca87`, `0x5d8096`, `0x642b6c–0x642bfe`).

[Playback](../../../../web/babyz/entry-playback.mjs) remembers the player's grip on the chosen toy. The [hand](../../../../web/babyz/intercom.mjs) releases it on a successful pickup. If the player puts the toy down within reach, the baby can still take it. A later grab gets a separate grip, which protects it from that earlier reach. This rule applies to movable toys with a grip. Feeding tools still have to be put down before collection.

[Generated babies](../../../../tests/babyz/idle-goal.test.mjs) exercise both sides of the stage, size and distance limits, a successful trip, a toy moved away before the reach, a release and a second grab. The [installation check](../../../../tests/babyz/test_installed_goal_manager.py) compares the room search, filters and pickup calls.
