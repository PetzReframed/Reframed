# A narrow window stopped the game every hour in the Haunted Mansion

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

In a window narrower than about 835 pixels the Haunted Mansion's minute hand lies off the screen, and AlpoSprite physics asks it `+34`, which the port had not routed, so the game stopped every hour. This page gives the failure, its cause and the fix.

Before this was routed,
a window narrower than about 835 pixels stopped the game every hour.
