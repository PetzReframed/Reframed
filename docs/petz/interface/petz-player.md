# Petz Player

Choose **Tools > Petz Player** below the game cards to put a pet on a website.
The [generator](../../../web/petz/player/index.html) at `/tools/petz-player/` turns one Reframed, Petz 4 or Petz 5
`.pet` into an interactive HTML player. Visitors can call the pet, stroke it, throw a rubber star ball,
roll a yarn ball or offer milk.

## Make a player

1. Choose or drop a save in the browser. The page needs a connection to load Reframed's game resources.
2. Pick a 400, 500 or 600 pixel square. The player shrinks to fit narrower pages.
   An optional JPEG, PNG or WebP wallpaper is cropped to a square and included in the player.
3. Try the live preview. Tap the ground to call the pet. Tap the pet or rub back and forth to stroke it.
   Right-drag to pick it up, or press and hold still for half a second before dragging. Let go to set it down.
   Tap a toy or drag it into the scene.
   With keyboard focus on the scene, use arrow keys to move and Space or Enter to pet. Tab reaches the toys and pause button.
4. **Copy HTML** gives one block to paste into a custom HTML area. **View HTML** lets you select it yourself.
   The site must allow a sandboxed iframe with `srcdoc` and scripts. Editors with length limits may truncate the block.
5. **Download HTML** saves a complete page that opens offline. You can also host that file on your site and link to it.

## Hexed pets

Open **Hex options** to supply extra files before or after choosing a save. The preview redraws after each change.
Remove a selection with its **×** button. **Reset hex options** clears all selections and switches in this group.

* **Breed** reads the embedded bitmaps and palette name of a compatible Petz 4 or 5 breed
  (`.cat`, `.dog`, `.bunny` or `.pig`, up to 4 MB). The pet keeps its own shape and markings.
  The [reader](../../../web/petz/player/hex.js) checks the stock parent and species. It never runs or installs a breed program.
* **Palette** takes one 8-bit Windows BMP with 256 colors, up to 8 MB. A selection applies to this pet only.
  Without one, the preview uses default colors and reports any palette named in the save or breed.
* **Textures** takes one or more uncompressed 8-bit indexed or 24-bit Windows BMPs up to 1024 × 1024.
  Choose them together. A filename matches a Texture List entry regardless of folder or letter case.
  A selected file takes priority over a breed bitmap, then the shared game libraries are searched.
  The renderer samples at most the bottom-left 256 × 256 pixels of a texture.
* **Textured irises** uses each iris ball's texture. **Make color 253 transparent** lets the layer underneath
  show through at that palette index. Both switches start off.

The combined limit is 64 companion files and 32 MB. The selection stays active when you switch pets.
The tool uses the definitions inside the save. It applies color, texture, fuzz, outline and added ball
position overrides before [saved paint and eyelid colors](../../../web/petz/player/saved-colors.js).

## What visitors receive

The original Publisher created a separate `.ply` package containing a pet file for an ActiveX control.
The [new packager](../../../web/petz/player/package.js) includes only the [player](../../../web/petz/player/player.js),
rendered pictures and numeric playback cues such as frame sizes, stride distances and grip positions.
The HTML has no original save, breed definitions, genealogy, personality, pet name or source filenames.
Visitors can still copy the displayed pictures, wallpaper or whole widget. Only publish pictures you want others to see.

The [generator](../../../web/petz/player/generator.js) reads the local selection in a
[worker](../../../web/petz/player/draw-worker.js). The server serves code and ordinary game resources, including the
stock breed and species resources used to draw the pet. The save, breed, palette, textures and wallpaper stay on the device.
The exported player has no server connection or persistent game state. Its reactions do not affect the original save.

## Appearance and movement

The [save reader](../../../web/petz/pet-save.js) checks both checksums. The generator opts into the older
17-slot appearance layout for Petz 4. Its [renderer](../../../web/petz/player/render.js) uses the
[editor preview](../../../web/petz/editor/preview-model.js) with the saved definitions, age and fatness.
It draws both directions independently so markings stay on the correct side.
The widget plays the species animations at 20 updates per second. A turn passes through the front or back
view. Walks face one of four directions and repeat the middle stride between the start and stop.
The distance between poses comes from the movement of the chest and hips. A ball moves at the paw
contact frame, and the bottle follows the mouth. The [carry sequences](../pets/carrying-calling-feeding.md)
repeat the dangling poses while the hand holds the scruff. A short lift reverses on release.

The player uses its own small set of behavior rules. A pet can look toward a moving pointer or approach it,
explore the scene, stretch or wag its tail. It is more likely to rest after chasing a ball and explore after milk.
These choices last only until the page closes. Generate a fresh block or file to update an existing player.

Clothes and sound are omitted. Salon dye groups and texture changes can look different. An unknown breed uses the
stock Calico or Scottie resources for its species, and a missing coat texture leaves the underlying color visible.
The preview warns about substitutions. Some nonstandard definitions cannot be drawn by the editor.

[Save layout checks](../../../tests/petz/browser-export-target.test.mjs) cover both versions and damaged checksums.
[Player checks](../../../tests/petz/petz-player.test.mjs) cover companion files, the shared document, markup escaping,
exclusion of extra data, walks, strokes and picking up.
