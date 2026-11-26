# The window's Maximize box stopped the game

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The window's Maximize box stopped the game in both runtimes, because the port's message handler had no route to the Oberon::FixSpritesOffscreen call that a size message runs. This page gives the failure and its cause.

When the message handler had no
route to Oberon::FixSpritesOffscreen (`4ce3a0`), the window's Maximize box stopped the game in both runtimes
("Native application messages require nativeApplicationMessage4ce3a0").
