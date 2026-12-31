# Loose eyes headed for the Shelf

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

A popped-out eye could choose its Oddball and then walk toward the Shelf.
In `web/oddballz/food.js`, `chooseFoodTarget` replaced the creature's sprite
type (8) with the Shelf's (1) for both eyes. It now keeps type 8, which
follows the eye's current Oddball even when several creatures are out.

An eye can still wander toward toys. When it is time to return to its socket,
it follows the separate meeting point (7).

`tests/oddballz/oddballz-food-owner.test.mjs` ejects each eye with both
creature choices and a toy choice. It also checks the return points and
what happens when the Oddball goes back into its egg.
