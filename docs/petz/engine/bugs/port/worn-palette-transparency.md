# Worn clothes lost transparency after a palette change

With Enable Transparency on, a pet's clothes could show solid patches where
colour 253 should have left the pixels underneath visible. The patches appeared
on a flat garment or its added balls when they used a different palette from
the pet.

The renderer checked colour 253 against the pet's initial colour table. When
it switched to a garment's table for a ball or line, the transparency check
still referred to the previous table.

[Palette selection](../../../../../web/petz/native-palette-spans.js) now changes
the active transparency key at each palette switch for the dressed pet.
[Held sprites](../../../../../web/petz/native-ballz-drawing-core.js) draw
separately, even when their colours come from the same table as the garment.
A carried pet uses its own settings.

[The drawing test](../../../../../tests/petz/native-ballz-drawing.test.mjs)
checks solid and textured pixels on the pet, a flat garment and an added
accessory. It also checks that the game palette stays opaque on a held sprite
and that turning transparency off draws colour 253 normally.
