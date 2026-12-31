# A baby looked past a bottle, a visitor or a playmate's toy

A baby could look at an empty spot while a Milk Bottle was lying on the floor. The [look around the room](../../autonomous-play.md#lookaroundattoys) used only the movable toy layer. It missed separate feeding objects, visiting animals and a playmate's possessions.

State 28 calls `GetAllToys` with no host and all optional filters off (`0x53d292–0x53d2ac`). The original tests for kind 6 and excludes type 31, then lists the area's toys before the toys on its characters (`0x5d70e7–0x5d73c5`). At the end of the look it chooses a toy from the entire list for event 21 (`0x53d611–0x53d714`).

[Entry playback](../../../../web/babyz/entry-playback.mjs) follows each object's current position. A loose bottle can prompt a pickup. A visible [bunny](../../../../web/babyz/bunny.mjs) or [butterfly](../../../../web/babyz/butterflies.mjs) can prompt a chase. The baby leaves a toy in a playmate's grip alone. A stored or tray bottle stays out of the search.

[Room tests](../../../../tests/babyz/idle-goal.test.mjs) cover the pickup, a moving doll and a visitor that leaves before the next update. The [installed checks](../../../../tests/babyz/test_installed_event_search.py) compare the list and event instructions. The house groups items by how it draws them. The exact order among room sprites in the original remains unverified.
