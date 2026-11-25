# Releasing a cat over a ledge or a basket stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

States 49 and 17 had no port, so a cat released over a ledge or a basket stopped the game. This page gives the failure, its cause and the fix.

- States 49 (`StateDroppedOntoLedge`) and 17 (`StateDroppedInBasket`) had no
  port, so a cat released over a ledge or a basket stopped the game at
  `executeNativeStateVirtual`. Both are ported.
