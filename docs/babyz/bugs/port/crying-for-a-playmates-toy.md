# Crying for a playmate's toy

A baby [crying for milk](../../autonomous-play.md#crying-on-the-pages) could ignore a playmate carrying a Milk Bottle and go after a bottle farther away. With no loose copy, the baby missed the chance to play with a bottle the playmate was about to put down.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now includes the visible playmate's toy in the search. A loose copy wins a tie. The baby can [approach the toy](../../autonomous-play.md#asking-for-the-player-or-looking-for-a-toy) and pick it up if the playmate lets go on the way. The house protects the other baby's grip. Seeing a bottle alone leaves the cry open. A successful pickup can settle it without a drink.

In the original, `FilterCryingForIt` fills an empty target from the cry's concept (`0x5517a0–0x551871`). The search checks room toys before the possessions of characters (`0x594bba–0x594bcc`, `0x5d721d–0x5d73c5`). A character's grip passes both container checks (`0x5d655b–0x5d6569`, `0x5d6660–0x5d6685`). Play gets priority 98 and weight 200 plus the toy bonus (`0x54ac26–0x54ac43`).

[Generated room tests](../../../../tests/babyz/idle-goal.test.mjs) cover a nearer bottle, a tie, a hidden holder and a release during the approach. [Installed checks](../../../../tests/babyz/test_installed_event_search.py) compare the original search and container checks. Whether a baby ever takes a toy straight from a playmate's hand in the running original game remains unverified.
