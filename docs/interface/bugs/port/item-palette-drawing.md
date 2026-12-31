# Drawing toys and clothing with palette swaps

[Documentation](../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

Choosing a palette for any item could stop the game when taking a Tug Toy
or a garment such as Antlers out of the closet. Even an unmodified toy
could trigger the failure.

The [palette renderer](../../../../web/petz/native-pet-palettes.js) looked
for a pet's clothing records on every Ballz sprite. Loose items have no
storage for that field. Only a registered pet now supplies clothing records.
A loose item supplies its own file name and the range of extra balls in its
model.

A flat garment such as the Gray Sweater can replace balls without defining
new lines. When a line inherits a ball's color, the renderer also uses that
ball's palette. A garment's explicit line assignments take precedence.

The [palette tests](../../../../tests/petz/native-pet-palettes.test.mjs)
cover loose items with and without their own overrides, inherited line
colors and a separately colored accessory. The
[drawing tests](../../../../tests/petz/native-ballz-drawing.test.mjs)
check the colors used while drawing a dressed pet.

See [File Manager](../../local-files.md) for palette choices.
