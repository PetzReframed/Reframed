# A press on the Haunted Mansion's clock stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A press on the Haunted Mansion's clock stopped the game, because the port had not routed the props' grab slots. This page gives the failure and its cause.

Before this, a press on the clock stopped the game at `+180`
(see
[Pressing and dragging scene props](../../../testing/rooms-general.md#pressing-and-dragging-scene-props)).
