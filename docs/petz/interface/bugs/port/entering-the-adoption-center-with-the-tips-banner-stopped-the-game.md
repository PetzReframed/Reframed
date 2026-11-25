# Entering the Adoption Center with the tips Banner stopped the game

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

Entering the Adoption Center while the on-screen tips Banner was in the scene stopped the game, because the port had no answer for the Banner's `+208`, which the scene-entry finalize calls. This page gives the failure and its cause.

Before, entering the Adoption Center with
the Banner present stopped the game.
