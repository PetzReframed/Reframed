# Mixed-breed pets could lose their Rehome pictures

A pet could play normally and still show only the small saved portrait in a Rehome post.
The [picture renderer](../../pet-picture-renderer.md) stopped before writing the still or any GIFs.

A ball can inherit outline colour `-1` from a parent without an outline and keep an outline mode
that draws an edge. The [game's colour table](../../../engine/bugs/port/a-colour-outside-the-colour-table-stopped-the-game.md)
reads palette entry zero for this value. The [preview model](../../../../../web/petz/editor/preview-model.js)
passed a missing colour to the rasterizer. It now uses the same palette entry on both ordinary
and added balls. Unoutlined balls and highlights keep their own drawing rules.

The [picture service](../../../../../tools/petz/pet_picture/service.mjs) tries earlier `draw-failed` records
once more for pets still in the store. A successful set replaces the marker. A new drawing failure records
the renderer revision so it does not cause a loop. The bot can then update a waiting pet's existing post
when it finds a complete set.

The [drawing test](../../../../../tests/petz/pet-picture-render.test.mjs) checks both types of ball in an
animation. The [service test](../../../../../tests/petz/pet-picture-service.test.mjs) checks a recovered set,
a second failure across a restart and an unrelated limit failure.
