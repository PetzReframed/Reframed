# Leaving a scene with a held toy stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A pet holding something when its scene was left stopped the game, because the port's pet Area exit did not run the ported DetachSprites for the held branch. This page gives the failure and its cause.

Before the port ran DetachSprites there, the held branch
stopped the game at `resumeNativePetAreaExitDrop4b6f0d`.
