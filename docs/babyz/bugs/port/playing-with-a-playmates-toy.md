# A baby ignored the toy in a playmate's hand during ordinary play

A baby could ask for a toy in a playmate's hand but would overlook the same toy when choosing what to play with. Even a favorite disappeared from the choice. A baby who had just [answered a gift](../../autonomous-play.md#bringing-a-toy-to-a-playmate) could give up before the giver finished saying the word.

The original calls `GetAllToys` with a null host for ordinary play, both favorite draws and the check on a personality favorite (`0x59461b`, `0x58ff43`, `0x59049b`, `0x57eaea`). It searches the room, then lists the toys held by each character (`0x5d721d–0x5d73c5`). Event 26 queues goals 35 and 23 for the same toy before the giver drops it (`0x569338–0x569348`, `0x531b4f–0x531dcb`). Goal 23 and the pickup plan check for containers, but both checks exempt character hosts (`0x54aeaa`, `0x54af1c`, `0x56fb4f`, `0x5d655b`, `0x5d6679`).

[Entry playback](../../../../web/babyz/entry-playback.mjs) keeps the chosen copy in view during the approach. The baby can pick it up or swat it once it is free. If the playmate keeps it, the baby stops. The original checks establish that the baby can approach. A direct transfer between hands remains unverified.

The [room tests](../../../../tests/babyz/idle-goal.test.mjs) cover a gift, two Spoons, an unfamiliar class, two copies with the same word and a playmate leaving with the toy. The [installation checks](../../../../tests/babyz/test_installed_event_search.py) compare the three searches, the container checks and the two goals in the reply.
