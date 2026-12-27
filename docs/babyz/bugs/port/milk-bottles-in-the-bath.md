# Milk Bottles fell through the bath

A [Milk Bottle](../../feeding.md#taking-milk-to-another-room) carried to the Clothes Closet fell to the floor even on a gentle drop into an empty tub. The bottle had its own release handler that skipped the [floating toy rules](../../toys.md#floating-toys-in-the-bath).

`Sprite_BathTub_X1::GetDropTest` at BathTub RVA `0x21f0` checks the held draw point, two flags and a size below 100. `Sprite_Milk` sets `GetBaskable` and `GetTubbable` at `0x69ff46` and `0x69ff6e`. Milk Bottle RVA `0x1177` draws a size of 55 to 65. A Spoon, jar or bowl keeps the tub flag clear.

The [bottle controls](../../../../web/babyz/milk-bottle.mjs) now use the [tub's](../../../../web/babyz/intercom.mjs) nearest place and bobbing motion. The [Kitchen inventory](../../../../web/babyz/kitchen-fridge.mjs) or the Nursery bottle's own record remembers the side. On reload an occupied place leaves the later bottle loose at its saved position. Keeping the side is a port choice. The original game's storage of floating toys is unverified.

The [bath checks](../../../../tests/babyz/test_installed_bath.py) compare the original flags, sizes and tub code. The [feeding tests](../../../../tests/babyz/kitchen-spoon.test.mjs) cover a Ducky sharing the tub, moving the tub, cancelling a lift, travel, reload and rejected drops. The [idle tests](../../../../tests/babyz/idle-goal.test.mjs) check that a baby looking for a loose toy skips the floating bottle.
