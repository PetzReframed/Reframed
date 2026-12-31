# Food splats and the Sponge ran slowly

Flick a loaded Spoon against a wall, then hold the Sponge over the mark. In rooms that could show stains, the food moved slowly, drips took too long and the Sponge got fewer chances to wipe the mark away.

The original [room timer](../../autonomous-play.md#update-timing) requests an update every 30 ms. The port used 14 updates per second for these effects, taking a conversion used for elapsed counters as the animation rate.

- A baby spitting out food sets the collision delay to four (`0x5a130a`). [Each update](../../feeding.md#the-food-splat) subtracts one before testing for a hit (`0x62682d`). Once a loose serving stops, its five remaining frames also advance with the room (`0x626613–0x6267b5`).
- The [Sponge](../../toys.md#the-sponge) checks visible marks on each update in the hand. Its own filmstrip can delay the next wipe sound while each mark still gets a 25 percent chance of disappearing (module RVAs `0x137f–0x152e`).

The [toy controls](../../../../web/babyz/intercom.mjs) and [Kitchen](../../../../web/babyz/kitchen-fridge.mjs) now request 30 ms between updates in every room. The [food tests](../../../../tests/babyz/kitchen-fridge.test.mjs) follow a serving into a drip on the fourth update. The [Sponge test](../../../../tests/babyz/room-toys.test.mjs) clears two marks on successive updates. These checks cover requested delays. Actual playback speed can vary.
