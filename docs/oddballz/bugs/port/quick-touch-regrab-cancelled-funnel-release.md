# A replacement touch could cancel a creature’s funnel release

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

After a two-finger carry, the player could lift the second finger over the funnel, move the first finger away and tap a new second finger before the playpen updated. The first update sampled the release at the funnel. The next update sampled the new press and kept the creature in the hand. The original dangling handler at `10e0:623e`–`6259` requires the current and previous right-button samples to be up before entering the funnel or floor-release state.

The input adapter now lets a creature finish those two updates before delivering a replacement gesture. The stock replay hatches Walret, carries it to the funnel, queues a replacement tap and checks that the funnel receives both release samples. It then checks the new press at its own position and follows Walret’s return to its tray slot. [Input sampler](../../../../web/oddballz/input.js) · [Stock replay](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs)
