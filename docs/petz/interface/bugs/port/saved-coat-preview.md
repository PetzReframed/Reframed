# Saved pet pictures could show the wrong body size or coat

A saved pet could look wider in the Basic Petz Editor and in a Rehome picture than in the room.
A coat that used a different breed's textures could also lose its markings in a picture.

## Body size

The saved Fatness need went straight into the `[Thin/Fat]` offsets. In play the
[body calculation](../../../../../web/petz/native-fatness-offsets.js) uses Metabolism to set the
thresholds for thin and fat. A need between them leaves the body at its normal size.
The [save reader](../../../../../web/petz/pet-save.js) uses the stored trait for a preview,
without advancing its clock. A file with readable appearance but unrecognisable behaviour
records keeps the previous preview calculation. The need shown in the editor stays as saved.

[Rebuilding the live body](../../../../../web/petz/native-geometry-rebuild.js) after growth
or dressing a pet used to clear size offsets. The game now reapplies them before the next
draw or portrait. The Test Pen uses the live body. A profile or family tree can still show
a portrait taken before the change.

## Coat and depth

The [picture tool](../../../../../tools/petz/pet_picture/render.mjs) reads the earlier 17-slot
appearance and the later 18-slot appearance directly. It checks the original checksums and leaves
the file alone. The [bundle reader](../../../../../tools/petz/pet_picture/bundle.mjs) registers the
common bitmap library once, from a clothing packet. The stock breed alone lists only the
textures its own definitions use. Breed and species resources still take precedence over
the common library, and loose textures still come last.

The [live tile loader](../../../../../web/petz/native-texture-drawing.js) used to invert
indexed coat rows. The original bitmap and the drawing surface both store the bottom row
first. Reversing only one side put the pattern upside down on the pet. The pet's texture
list now aligns the first bitmap row with the first tile row, including partial repeats.
The [cache](../../../../../web/petz/native-texture-sources.js) distinguishes coats from
garments even when both use the same bitmap name and dimensions. Ordinary room bitmap
drawing and garment tiling keep their prior behaviour.

When depth shading is on, the [preview](../../../../../web/petz/editor/preview-model.js)
takes `[Z Shade Slope]` from the pet or its species master. It previously forced zero.
The [texture rotation trace](../../../../../web/shared/texture-orientation.js) also follows
the live pen's vertical angle through a half turn when relative Y is zero and Z is negative.

The Basic Petz Editor, desktop and MCP views, and Rehome stills and animations now apply saved
paint, dye groups and eyelid colour to copies of the definitions. A flat line with a painted
endpoint inherits its second ball's coat. They use the saved variation seed, native
depth order, shading and whisker pixels. A fixed texture stays centred. A painted marking follows
its parent's change in angle, so holding a pose no longer adds the same motion on every frame.

A growing pet also needs the younger coat. Saved previews used to keep adult fur on
base balls and adult markings throughout growth. They now follow the [live blend](../../../../../web/petz/native-lnz-average.js)
for base fur and for the size, fuzz and direction of marks. Marks pair in order on each
parent. A different count on a parent keeps that parent's adult marks. When opposite
directions cancel exactly, the preview keeps the adult direction to avoid division by zero.

A textured line wider or taller than the tile used to stop the entire picture. The
[preview](../../../../../web/petz/texture-body.js) now skips just that line, as the
[live line pass](../../../../../web/petz/native-surface-line.js) does.

Existing photos, complete picture sets and earlier bot posts are preserved.

## Comparison limits

For one adult dog in a fixed pose, the original breed, skeleton, animation, master and
three coat textures gave the same rendered pixels as the game's bundle. The preview still
differs from the original game's picture. A different fur seed changes the outline, and
the earlier poses in a clip can move the texture sampling window. The chest and back
matched the pattern of the source textures at different offsets. The [drawing code](../../../../../web/petz/native-ballz-draw-kernel.js)
keeps angles between frames, and [shading](../../../../../web/petz/native-ballz-draw-order.js)
uses the last depth that caused a shade change. A saved pet does not capture those values.
These checks establish neither the original session's random state nor the cause of
every remaining difference.

[Circle tests](../../../../../tests/petz/native-filled-circle.test.mjs) compare an asymmetric
pattern through the live pet texture list and the picture renderer. [Tile tests](../../../../../tests/petz/native-texture-loading.test.mjs)
cover a partial repeat and the garment cache. A comparison with a Petz 4 picture found
the same orientation on multiple body parts, with differences in position and shading.

[Save and bundle tests](../../../../../tests/petz/rehoming-bundle.test.mjs) cover both save
layouts, a broken checksum and common textures on the first breed loaded.
[Picture tests](../../../../../tests/petz/pet-picture-render.test.mjs) check that the
shade slope reaches the renderer, the coat changes with age and an oversized line
leaves the rest of the picture visible.
