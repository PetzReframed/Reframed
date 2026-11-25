# A Paint Brush put into a Wicker Basket stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

Putting a Paint Brush into a Wicker Basket stopped the game, because the port had no dispatch for the Basket's inherited `+68` deleted-byte getter, which Brush Added queries. It was reported from play; this page gives the fix.

A reported game stop exposed a missing port dispatch for the Basket's inherited
`+68` deleted-byte getter (`420c90`). Brush Added queries this getter before
its adjective predicate. The restored dispatch returns the actual `+1c8`
byte; the existing `+18c` adjective lookup then rejects Basket type 2 against
the Paint Can discriminator 20, preserving the Brush's colour.
