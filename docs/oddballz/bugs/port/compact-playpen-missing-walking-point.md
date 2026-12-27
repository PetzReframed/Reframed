# The walk back to the Incubator lacked a destination

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The original stage creates an invisible Utility sprite of type 6 during startup at `11a0:2118`. Response 99 requests a return to the Incubator at `1110:0830`. The egg activity at `10d8:0000` selects a point above the funnel and starts local 24. The approach places the Utility at that point so the creature can look and walk toward it.

A compact playpen loaded the creature, egg, Shelf and hand without the full set of shelf toys. Its first creature had no Utility to receive those coordinates, and starting the return walk could stop the game. The compact playpen now keeps a hidden walking point for the first creature, just as it already did for additional creatures.

The authored regression assigns response 99 to Alder's whistle event, hatches Alder on the floor and double-clicks the playpen. It checks the destination and strokes the creature during the approach, while its Incubator slot is still out. [Stage setup](../../../../web/oddballz/world.js) · [Authored scenario](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)
