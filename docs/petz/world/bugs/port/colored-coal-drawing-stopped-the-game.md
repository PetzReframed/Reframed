# Drawing recolored coal stopped the game

Changing the Coal Bag colour could stop the game when a recolored piece was
drawn. The renderer rejected the private filmstrip's sprite list before it could
select a frame.

The [colour remapper](../../../../../web/petz/native-filmstrip-color-remap.js)
copied the sprite pointers into a native allocation but stored the raw byte
buffer as the list. The normal loader exposes that allocation through a pointer
array view, which the [sprite renderer](../../../../../web/petz/native-texture-sprite.js)
uses for bounds and frame selection. Private recolored strips now expose the
same view while retaining their independent pixel data and cache reference.

The [regression](../../../../../tests/petz/native-filmstrip-isolated-colors.test.mjs)
reproduces the failure through frame selection and draws both frame ranges with
the native indexed-pixel blitter. It verifies repeated colour changes, unchanged
transparent pixels and other pieces, and drawing after another owner is
destroyed. Allocation-failure, reset and destruction checks also cover private
storage cleanup. Browser gameplay acceptance remains pending.
