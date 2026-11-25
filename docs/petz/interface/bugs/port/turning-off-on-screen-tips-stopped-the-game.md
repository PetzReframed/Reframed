# Turning off on-screen tips stopped the game

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

Turning Show On-screen Tips off with the Banner in the current scene stopped the game at the next update, because the port asked the host for the bodies that find the Crib and move the Banner there, which no host provides. This page gives the failure and its cause.

Asking the host for them stopped the
game at the first update after the option was turned off ("Native Area update
requires findNativeArea"; worker runtime, production page).
