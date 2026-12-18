# Toys and the baby were drawn in a fixed order

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The baby covered toys that lay nearer to the player than it did, and a toy from a closet covered a baby that stood before it. This page gives the failure, its cause, the fix and the checks.

The toys of a room's first fill were drawn under the baby. A toy that the hand carried across the baby went behind it, a toy let go at its feet was cut off by its legs, and a toy in the baby's hands lay behind its arms and its body. The toys that a closet gave and the Kitchen's foods were drawn over the baby instead, also where the baby stood nearer to the player. Among themselves the toys kept the order of their first places.

**Cause.** The pages drew the scene in the order of the document: the room's picture, the toys of the first fill, the baby, then what was added later. The original sorts the sprites of a room in every update by the bottoms of their rectangles and their depth offsets ([the draw order on the pages](../../rooms.md#the-draw-order-on-the-pages)), and draws a toy in the baby's hands within the baby.

**Fix.** The [draw order module](../../../../web/babyz/draw-order.mjs) runs that sort over the toys and the baby and gives each drawing its level. The [live drawing](../../../../web/babyz/live-models.mjs) parts the frame of a baby that holds a toy at the ball that holds it, and the [playback](../../../../web/babyz/entry-playback.mjs) shows the toy between the parts. Photos and the Clothes Closet's mirror follow the same order.

**Check.** `node --test tests/babyz/draw-order.test.mjs` runs the sort and the module on a model of a room. [`idle-goal.test.mjs`](../../../../tests/babyz/idle-goal.test.mjs) follows a toy that the baby picks up, plays with and lets go, and [`baby-drawing.test.mjs`](../../../../tests/babyz/baby-drawing.test.mjs) reads the parts of a frame. The order was not compared with the running original game.
