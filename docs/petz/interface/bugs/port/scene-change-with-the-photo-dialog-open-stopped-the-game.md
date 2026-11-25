# A scene change with the Petz Photo dialog open stopped the game

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

Every scene entry with the Petz Photo dialog open stopped the game, because the port asked for IsWindow under a name that no host provides. This page gives the failure and its cause.

IsWindow has to be one of those services: asked for under a name
no host provides, every scene entry with the dialog open (also with the
Postcards dialog over it) stopped the game with "Native Area activation
requires nativeAreaIsWindow", whatever the scene (all six from-to
pairs tried, in both runtimes).
