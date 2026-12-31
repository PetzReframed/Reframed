# Drawing an iris without a ring could stop a portrait

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A saved iris can have no ring. A ring wide enough to fill the iris also
becomes a solid circle in the original drawing. In both cases the
[eye renderer](../../../../web/babyz/ball-model-drawing.mjs) left out the
ring colour, then passed an undefined colour to the shared drawing routine.
That routine accepts an explicit empty outline or a colour.

The renderer now asks for an empty outline whenever the iris has no
separate ring. The [eye check](../../../../tests/babyz/eyes.test.mjs) checks
the fill at the centre. The [download check](../../../../tests/babyz/babyz-storage.test.mjs)
draws a portrait from an imported baby with plain irises and a visible outfit.
