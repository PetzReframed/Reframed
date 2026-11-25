# A thrown Mouse stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A Mouse picked up and thrown in the Family Room stopped the game, because the port had no route for a physics slot that only a falling Mouse reaches. This page gives the failure and its cause.

A Mouse picked up and thrown in the Family Room stopped the game with "Native
toy update requires invokeUnknownNativeToyUpdateVirtual (slot0x1d4,
EXE:0x5b7124)" (worker runtime, update 1103).

Before the fix the first fall of `tests/petz/native-mouse-throw-original.test.mjs` stopped at the reported
error.
