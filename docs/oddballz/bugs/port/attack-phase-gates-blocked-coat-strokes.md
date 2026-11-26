# Some attacking phases blocked coat strokes

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The port admitted a free-hand stroke in attacking only for listed animation phases and target types. This could leave an Oddball ignoring a valid stroke beside the Grub Jar or while hanging from a toy the player had already released.

The native Cat update at `10c0:2ddc` checks the three Grubs for targets 9–11, then calls the coat receiver at `10e0:0000`. That receiver applies the same exposed-coat and physical hand checks throughout attacking. The port now uses that shared rule for global state 1. The live-Grub check still runs before the receiver, and each local handler owns its attachment and animation cleanup.

An install-free regression checks the free-hand and occupied-hand branches across attacking phases. Stock replays verify the two bare-hand snag phases, the released Slime Tube and a stroke after Dynaroo has swallowed its Jar Grub. [Coat receiver](../../../../web/oddballz/cat-petting-input.js) · [Install-free regression](../../../../tests/oddballz/oddballz-petting-input.test.mjs) · [Bare-hand snag](bare-hand-snags-blocked-coat-strokes.md) · [Released Slime Tube](released-slime-tube-blocked-coat-strokes.md)
