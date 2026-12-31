# Walking to the funnel blocked coat strokes

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

An Oddball walking back to the Incubator ignored a stroke on its exposed coat. The return request at `10d8:0000` targets the funnel and starts local 24. The creature then walks in local 25. The native pickup and input gate at `10c0:2676` calls `10d8:10d5`, which considers the creature out during both phases. The free-hand coat receiver at `10e0:0000` can therefore interrupt the walk. Reaching the funnel changes the local to 85 at `10f0:2e92` and closes that input window.

The port now accepts a coat stroke during both walking phases. The authored regression covers the start of the approach, the gait and the jump with the player's hand free and occupied. [Coat receiver](../../../../web/oddballz/cat-petting-input.js) · [Regression](../../../../tests/oddballz/oddballz-petting-input.test.mjs)
