# Changing playmates could change a baby's favorite food

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Adding a playmate or changing which baby you controlled could make a baby already in the room ask for something on arrival again. If at least a day had passed since the baby chose a favorite toy, it could also pick or forget a favorite food. This mattered at the next [meal](../../feeding.md#hunger-and-fatness-over-time) and could change the favorite in a [download](../../storage.md#download-the-current-baby).

In the original house, `CheckForAdoptedBabyz` counts the babies in the room and adds those sleeping or playing in the crib when outside the Nursery (`0x60efbc–0x60f012`). Its loop starts at that count and calls `InitBabySprite` for the remaining arrivals (`0x60f44b–0x60f6be`). That routine owns the 20 percent chance of an [initial request](../../autonomous-play.md#what-the-baby-wants) and the 30 percent chance to reconsider a favorite food after a day (`0x585450–0x58547f`, `0x585c86–0x585cfb`).

[House storage](../../../../web/babyz/storage-page.mjs) identifies babies [continuing a visit](extra-visit-on-switch.md). [Entry playback](../../../../web/babyz/entry-playback.mjs) skips both draws for them. A new visit, including a return from Grandma's, still gives the baby both chances when eligible. The house keeps favorites across page changes. A request in progress stays on the old page.

[Generated house tests](../../../../tests/babyz/babyz-storage.test.mjs) follow a resident and a guest through a switch and a fresh visit. The [play tests](../../../../tests/babyz/idle-goal.test.mjs) check that a continuing baby keeps its favorites and can make another request during play. The [original comparison](../../../../tests/babyz/test_installed_event_search.py) covers the arrival loop and both draws.
