# A plain adoption stopped the renderer

Choosing a new look without an adoption code left the default baby's eyelid
colors in the house. The page had no seed attribute. Converting the missing
value to a number gave `NaN`, which reached a frame lookup as though it were
a projection table.

[The live renderer](../../../../web/babyz/live-models.mjs) now uses an absent
projection for both a missing and a zero seed. The form keeps its prepared
positions. [The appearance test](../../../../tests/babyz/house-appearance.test.mjs)
checks both inputs with projection choices present. [The house check](../../../../tests/babyz/check_built_house.py)
switches between stock looks with distinct eyelid colors.
