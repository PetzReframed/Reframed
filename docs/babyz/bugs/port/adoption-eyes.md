# The adoption certificate could show bare eye circles

The sitting portrait drew lashes and then added plain iris circles over
the picture. It skipped the eyelids and the clipping used for eyes in the room.

[The portrait](../../../../web/babyz/live-models.mjs) now uses the game's
[eye drawing](../../live-drawing.md) with the irises centered and the lids
in their starting position. Both twins use their own colors. A page without
lid colors keeps the simple overlay.

[Generated portraits](../../../../tests/babyz/eyelashes.test.mjs) check
the lid edge, the iris, the lashes and both certificate pictures during a
blink. The [stock appearance checks](../../../../tests/babyz/test_installed_adoption.py)
compare an adoption with the same appearance read back from its file.
