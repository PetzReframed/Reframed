# A butterfly choosing the cursor, a hole or the Enchanted Box stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A butterfly that chose the cursor, a dug hole or the Enchanted Box as its target stopped the game, because the port had no route for the target's `+18c` and `+3c`; the port also read the hold point from the wrong fields, so a resting butterfly never lifted off a moving target. This page records both failures.

In an earlier port
the cursor, a hole and the Enchanted Box had no `+18c`/`+3c` route (a butterfly
choosing one stopped the game), and the port read the hold point from the
wrong fields, so a resting butterfly never lifted off a moving target.
