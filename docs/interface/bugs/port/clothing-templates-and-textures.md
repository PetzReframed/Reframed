# Petz 4 clothing could fail to import or lose its pattern

[File Manager](../../local-files.md) | [Interface bugs](../../README.md#bugs)

Some custom collars and shirts failed to import even though they worked
in Petz 4. A garment could also appear in the Clothes Closet but lose
its pattern when worn.

## Identifying the original garment

Several original garments share identical program bytes. A custom item
can change its ID, name and resource keys together. When those keys
no longer identify the original, the
[item reader](../../../../web/petz/browser-item-file.js) checks the
module name in the export directory. It must identify exactly one
Petz 4 garment among the program matches. This fallback requires a
non-stock ID and a matching clothing definition inside the file.

## Reading the shape

The reader expected a single size row before the attachment. A Petz 4
shirt can select different sizes and attachments for cats and dogs
with one closing marker. The reader checks both sizes and their
matching anchors. Numeric rows can end with a comma. Missing values
between commas and references to missing balls still fail.

## Reading the pattern

Import originally visited only the resources present in the stock
garment. An added BMP named in the clothing definition never reached
the [resource registry](../../../../web/petz/native-texture-resources.js).
The reader now validates each referenced extra indexed bitmap and
keeps it with the garment. The texture cache compares paths, so the
runtime path includes a digest of the picture. Two garments can use
the same filename for different patterns. Downloading the garment
still returns the original file.

The [texture loader](../../../../web/petz/native-texture-loading.js)
treats a fully transparent pattern as unavailable. Cropping that
pattern leaves a bitmap with no area to tile.

The [import tests](../../../../tests/petz/browser-item-file.test.mjs)
cover template selection, both species and embedded bitmaps. The
[resource tests](../../../../tests/petz/native-custom-items.test.mjs)
check isolation during previews, removal and rollback.
