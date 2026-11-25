# Earning the Happy Pet Certificate stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Before the Happy Pet Certificate dialog was ported, a pet that earned the certificate stopped the game, because the world had no route for the adopted-index query of the pet update. This page gives the failure and its cause; the ported dialog is described in [The Happy Pet Certificate](../../adoption.md#the-happy-pet-certificate).

Before the
dialog was ported, the world had no `getMyAdoptedPetIndex`: a pet earning the
certificate stopped the game with "Native pet update
requires getMyAdoptedPetIndex."
