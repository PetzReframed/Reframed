# Bath water slowed after a lift

Lifting a baby out of the bath used to slow the slosh and falling drip. The empty tub also had fewer chances to make bubbles. Its 30 ms timer limited these steps to 14 per second.

The original tub draws for a bubble before checking whether it holds a sprite (BathTub module RVAs `0x1d88–0x1dd6`). The [room clock](../../autonomous-play.md#update-timing) requests one update every 30 ms throughout the bath.

The [bubble module](../../../../web/babyz/bubbles.mjs) now advances the water every visible room update while the tub is empty. A baby getting in takes over those steps, including when a different baby just got out. Leaving the room pauses the water.

The [bubble tests](../../../../tests/babyz/bubbles.test.mjs) check the chances, the first tick after a lift and the hidden room. A [two-baby bath](../../../../tests/babyz/nursery-crib.test.mjs) checks that the same slosh and drip continue once per update. The [installation comparison](../../../../tests/babyz/test_installed_bath.py) checks the original draw order.
