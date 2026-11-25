# A cat swatting the Bird Feeder stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A cat swatting the Bird Feeder lying on the Wild West's floor stopped the game, because the toy update dispatcher had no `+274` for the clocks, picture frames, dirt and More garments. This page gives the failure and its cause.

The dispatcher had no `+274`
for these classes (BumpNearbyToys reaches them through BounceDock's
table-driven route instead), so a cat swatting the Bird Feeder that lies on the
Wild West's floor stopped the game with "Native toy update requires
invokeUnknownNativeToyUpdateVirtual (slot0x274, Toyz/Bird Feeder.toy:rva0x38b0)".
