# A catch attachment stopped the game at an unimplemented hook

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The fetch catch's attachment test on a pet target asked an unimplemented host hook instead of reading the target's state, which stopped a production-page run. This page gives the failure, its cause and the test of the fix.

It had asked an unimplemented host hook
instead, which stopped a production-page run once with "Native pickup
attachment requires invokeNativePickupAttachmentStateVirtual" (fixed;
`native-pet-pickup-attachment.test.mjs`).

That fix still read the target's state machine through the execution record's `+3d00` slot, which on a pet built in
the runtime's memory holds the machine's table, so a running game could reach the same stop. It now reads the
embedded machine; see [Two dogs playing catch stopped the game](two-dogs-playing-catch-stopped-the-game.md).
