# A Paint Brush dropped on an empty cabinet cell stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

Dropping a loose Paint Brush on an empty Kitchen cabinet cell stopped the game, because the toy update dispatcher had no route for the `+68` that Brush Added asks of its new Host. This page records the failure; the tests that cover the route are in [Paint Brush carried by a pet](../../../testing/toys.md#paint-brush-carried-by-a-pet).

Without the route, dropping a loose Brush
on an empty cabinet cell in the Kitchen stopped the game with "Native toy update requires
invokeUnknownNativeToyUpdateVirtual (slot0x68, Area/Kitchen.env:rva0x61c0)"; with it the Brush is stored there
and the game runs on (observed on the worker with page input only; no tracked check repeats this drop).
