# Petz Player

Choose **Tools > Petz Player** below the game cards to put a pet on a website.
The [generator](../../../web/petz/player/index.html) at `/tools/petz-player/` turns one Reframed, Petz 4 or Petz 5
`.pet` into an interactive HTML player. Visitors can call the pet, stroke it, throw a rubber star ball,
roll a yarn ball or offer milk.

## Make a player

1. Choose or drop a save in the browser. The page needs a connection to load Reframed's game resources.
2. Pick a 400, 500 or 600 pixel square. The player shrinks to fit narrower pages.
   An optional JPEG, PNG or WebP wallpaper is cropped to a square and included in the player.
3. Try the live preview. Tap the ground to call the pet and the pet to stroke it. Tap a toy or drag it into the scene.
   With keyboard focus on the scene, use arrow keys to move and Space or Enter to pet. Tab reaches the toys and pause button.
4. **Copy HTML** gives one block to paste into a custom HTML area. **View HTML** lets you select it yourself.
   The site must allow a sandboxed iframe with `srcdoc` and scripts. Editors with length limits may truncate the block.
5. **Download HTML** saves a complete page that opens offline. You can also host that file on your site and link to it.

## What visitors receive

The original Publisher created a separate `.ply` package containing a pet file for an ActiveX control.
The [new packager](../../../web/petz/player/package.js) includes only the [player](../../../web/petz/player/player.js),
rendered pictures and the dimensions and frame counts needed to play them.
The HTML has no original save, breed definitions, genealogy, personality, pet name or source filenames.
Visitors can still copy the displayed pictures, wallpaper or whole widget. Only publish pictures you want others to see.

The [generator](../../../web/petz/player/generator.js) reads the local selection in a
[worker](../../../web/petz/player/draw-worker.js). The server serves code and ordinary game resources, including the
stock breed and species resources used to draw the pet. It receives no pet or wallpaper upload.
The exported player has no server connection or persistent game state. Its reactions do not affect the original save.

## Appearance and movement

The [save reader](../../../web/petz/pet-save.js) checks both checksums. The generator opts into the older
17-slot appearance layout for Petz 4. Its [renderer](../../../web/petz/player/render.js) uses the
[editor preview](../../../web/petz/editor/preview-model.js) with the saved definitions, age and fatness.
It draws both directions independently so markings stay on the correct side.
The walking, petting, pouncing and drinking clips come from the species animation library.
The widget plays these frames at 20 updates per second and supplies its own roaming and toy behavior.

Clothes and sound are omitted. Missing custom resources can affect the result. An unknown breed uses the
stock Calico or Scottie resources for its species, and a missing coat texture leaves the underlying color visible.
The preview warns about substitutions. Some nonstandard definitions cannot be drawn by the editor.

[Save layout checks](../../../tests/petz/browser-export-target.test.mjs) cover both versions and damaged checksums.
[Package checks](../../../tests/petz/petz-player.test.mjs) cover the shared document, markup escaping and exclusion of extra data.
