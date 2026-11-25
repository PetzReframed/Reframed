# Part of the Case panel was drawn outside its sliding layer

[Documentation](../../../../README.md) | [Performance](../../README.md) | [Bugs](../../README.md#bugs)

At 40 and 60 FPS part of the Case panel was left outside its sliding layer, because motion capture clipped the actor rectangle without adding the native surface origin first. This page gives the failure and its cause.

Omitting the native surface origin (+c/+10) in motion capture left
part of the Case panel outside its sliding layer at 40/60 FPS.
