# Petz Player

Choose **Tools > Petz Player** below the game cards to put a pet on a website.
The [generator](../../../web/petz/player/index.html) at `/tools/petz-player/` turns one Reframed, Petz 4 or Petz 5
`.pet` into an interactive HTML player. Visitors can call the pet, stroke it and play with up to nine toys.

## Make a player

1. Choose or drop a save in the browser. The page needs a connection to load Reframed's game resources.
2. Choose a square player of 200, 300, 400, 500 or 600 pixels. The default is 400 pixels.
   The preview and exported player shrink to fit narrower spaces.
   Under **Visitors can**, uncheck **Stroke your pet** or **Pick up your pet** to disable either action in the
   preview and exported player. Both start enabled. Visitors can still call the pet and play with toys.
   Under **Toyz**, choose any combination of toys. The star ball, yarn ball and milk bottle
   start selected. Clear all the boxes for an empty pen. Only selected toys add pictures to the HTML.
   Under [**Appearance**](#frames-and-backgrounds), choose a frame, caption and background.
   Choose where the [website button](#website-link) leads and whether to show the pause button.
   Under [**Pet label**](#pet-label), add a name or credit to the pen.
3. Try the live preview. Tap the ground to call the pet. Tap the pet or rub back and forth to stroke it.
   Right-drag to pick it up, or press and hold still for half a second before dragging. Let go to set it down.
   Tap a ball to send it rolling. Drag and release to throw it, or hold it still before letting go to place it.
   Tap or flick the flying disk to send it past the edge. You can catch it on its way back.
   Hold the milk bottle near the pet's mouth to feed it. Pull the bottle away to stop.
   Over the pen, the mouse uses the game's [pointing hand](menus.md#the-pointer).
   The hand beckons when you call, strokes or scratches as you rub, and closes around a pet or toy.
   With keyboard focus on the scene, use arrow keys to move. Space or Enter strokes the pet if **Stroke your pet** is enabled.
   Tab reaches the toys and any buttons you include.
4. **Copy HTML** gives one block to paste into a custom HTML area. **Show HTML** lets you select it yourself.
   The site must allow a sandboxed iframe with `srcdoc`, inline scripts and JavaScript modules loaded from `blob:` URLs.
   Editors with length limits may truncate the block.
5. **Download for offline play** saves a complete HTML page. You can also host that file on your site and link to it.

## Frames and backgrounds

Leave the pen plain, add a thin border or choose a [Windows frame](../../../web/petz/player/frame.js).
Windows 3.1 centers the caption. Windows 95 starts with a solid navy title bar and Windows 98 fades
from navy to blue. You can pick a color for each end of either bar. Windows XP has rounded blue
buttons. Windows Vista and Windows 7 have dark and light glass title bars, respectively.

Each Windows frame adds a 28-pixel title bar above the square pen. A blank title bar reads **Petz Player**.
With either plain style, a caption appears over the pen only if you enter one. Pick the text and outline
colors beside **Caption**. The colors you choose stay in place when you switch frames.

* **Playpen wallpaper** repeats one of the game's [61 wallpapers](../../../web/petz/player/wallpapers.js).
* **New wallpaper each day** includes all 61 in the HTML. The wallpaper changes at the visitor's local
  midnight, even if the page stays open. The same pet keeps playing. Pick one wallpaper for a smaller file.
* **Transparent** lets your website show through. The checkerboard appears only in the preview.
* **My picture** takes the center square of a JPEG, PNG or WebP image from your device.
* **Solid color** uses the color you choose. **Sky blue** is the default.

The frame, color and daily wallpaper options draw on [Petz Park](https://skissors.github.io/PetzPark/).
The generator calculates the pet's build from Fatness and Metabolism before export.
The player keeps the coat's texture rotation settings, depth shading slope, saved paint and fur seed.
It turns the head before scaling the body. It also carries the draw order and coat movement
between poses so overlapping parts and markings stay in place during a turn.
The recipient gets the visible result without the pet's needs or behaviour records.

Petz Player uses Reframed's Playpen artwork and keeps the chosen backgrounds in the offline player.

## Website link

The website button opens a new tab. It sits beside Pause in the Windows title bar or in the upper-right
corner of a plain pen. Tapping the ground still calls the pet.

* **Petz Player** opens the [generator](https://reframed.petzonline.party/tools/petz-player/). This is the default.
* **Reframed** opens the [Reframed homepage](https://reframed.petzonline.party/).
* **Custom site** requires a full HTTP or HTTPS address. Enter it or choose **No link** to enable both exports.
* **No link** removes the website button.

Under **Appearance**, clear **Show pause button** to hide Pause. If the preview is paused, it resumes.
Choose **No link** as well to hide both buttons.

Only players with a link request permission to open a new tab from the embedded frame.
The destination receives no referrer or access to the player window. Selecting **No link**
leaves the address out of both exports.

## Pet label

Enter a name, a credit or both. The credit goes below the name. Leave either field blank to hide that line.
The label starts at the bottom center of the pen in bold white text with a black outline.
Choose a size and color beside each line. Under **Text options**, choose a font, turn bold or italic
on or off, change the outline color and width, or move the label. The frame caption stays separate.

Long lines shrink to fit the pen and wrap if they still need more room at 8 pixels.
The label lets clicks and touches through to the pen. Visitors see the text in both HTML formats.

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
* **Use iris textures** applies each iris ball's texture. **Make color 253 transparent** lets the layer underneath
  show through at that palette index. Both switches start off.

The combined limit is 64 companion files and 32 MB. The selection stays active when you switch pets.
The tool uses the definitions inside the save. It applies color, texture, fuzz, outline and added ball
position overrides before [saved paint and eyelid colors](../../../web/petz/editor/saved-appearance.js).

## What visitors receive

The original Publisher created a separate `.ply` package containing a pet file for an ActiveX control.
The [HTML packager](../../../web/petz/player/package.js) includes a small [player](../../../web/petz/player/player.js)
and the [Reframed modules it imports](../../../web/petz/player/modules.js). The browser unpacks the code and
drawing data locally. The [appearance data](../../../web/petz/player/appearance.js) describes the pet's
shape at its current age, markings, palette, sampled texture tiles and poses for the selected actions.
The player includes the hand, caption, pet label, chosen background and pictures of the selected toys.
The preview and exported player are silent. The HTML contains no audio clips.

The HTML leaves out the original files, breed definitions, genealogy, personality and source filenames.
The pet's name only appears if you type it in the caption or label.
Visitors can copy the player, inspect its appearance data or recreate a similar pet. Only publish a look and
wallpaper you are comfortable sharing.

The [generator](../../../web/petz/player/generator.js) reads the local selection in a
[worker](../../../web/petz/player/draw-worker.js). Each preview gets a private message port for one file selection.
The worker closes the port before reading the save. Changing the selection cancels the previous worker.
The server serves code and ordinary game resources, including the
stock breed and species resources used to draw the pet. The save, breed, palette, textures and wallpaper stay on the device.
The player runs offline and has no persistent game state. Only following an optional website link needs a connection.
The pet's reactions do not affect the original save.

## Appearance and movement

The [save reader](../../../web/petz/pet-save.js) checks both checksums. The generator opts into the older
17-slot appearance layout for Petz 4. Its [renderer](../../../web/petz/player/render.js) uses the
[editor preview](../../../web/petz/editor/preview-model.js) with the saved definitions, age and fatness.
The [live renderer](../../../web/petz/player/scene.js) rotates the head and body, orders the parts by depth
and draws shading, fur, markings and eyes for the current pose. Preview and exported HTML use the same code.
The player [combines the layers](../../../web/petz/player/pixels.js) in draw order and sends the finished
pose to the canvas once. Clicks use the same pixels to tell the pet apart from the background.
The widget plays the species animations at 20 updates per second. The [turn controller](../../../web/petz/player/heading.js)
aims toward the destination. The pet steers during small corrections and steps around a rear paw on larger turns.
Walks repeat the middle stride between the start and stop.
The distance between poses comes from the movement of the chest and hips. A ball moves at the paw
contact frame, and the bottle follows the mouth. The [carry sequences](../pets/carrying-calling-feeding.md)
repeat the dangling poses while the pet swings. The hand follows the scruff in each pose, including at the
edge of the player. If the head covers the scruff, the fingertips rest on the visible fur above it.
A short lift reverses on release.

The [hand](../../../web/petz/player/hand.js) plays the game's [cursor sequences](../../../web/petz/native-cursor-commands.js)
at one frame per update. Each picture has its own contact point. The petting motion depends on
the body part under the pointer at the start of each stroke. The player uses the game's initial
petting mode throughout. A new press interrupts the previous gesture.

The [head and eye controller](../../../web/petz/player/look.js) keeps fractional angles between updates.
Eyes lead the head toward the pointer. Some short glances move just the eyes.
Blinking closes and opens the lids over the current expression.
During a stepping turn the controller accounts for the head rotation already in the animation.

## Play in the pen

Each selected toy starts on the ground and stays in the pen between activities.

| Toy | How it plays |
| --- | --- |
| Star ball | Bounces high. Dogs can fetch it. |
| Yarn ball | Rolls with a trailing strand and stays down on landing. |
| Milk bottle | Hold the nipple near the pet's mouth or tap to offer a drink. |
| Bone | Spins through the air. Cats investigate it and dogs shake it and bring it back. |
| Tennis ball | Bounces less than the star ball. Dogs can fetch it. |
| Soccer ball | Rolls after a low bounce. Both species can bat it away. |
| Flying disk | Flies off the edge, returns and lands. Dogs can retrieve it. |
| Red feather | Flutters when tapped, dropped or batted. It can also stir on its own. |
| Wool chew doll | Squashes and springs back. Cats investigate it and dogs chew it and bring it back. |

The [toys](../../../web/petz/player/ball.js) use Reframed's [Playpen](../world/playpen.md)
[2D movement](../../../web/petz/native-alpo-physics-motion.js) and individual ground drag values.
The widget separates flight from ground drag and adds gravity, rebounds and speed loss on impact
to keep throws short in the small pen. Pets follow held toys and aim for the predicted landing point.

The disk shares Reframed's [flight calculations](../../../web/petz/native-disk-flight.js) for
[Sprite_Toss](../world/sprite-bases-clocks-pillows-and-throwables.md#traced-engine-base-sprite_toss).
It leaves the pen completely and waits 14 updates before returning through the same side on a horizontal throw.
The widget estimates throw strength from the pointer's recent speed. A stronger flick can send the disk
across the pen several times. The final return leaves room to finish a flight strip before landing.

The [rolling sequences](../../../web/petz/native-ball-filmstrip.js) depend on speed and direction.
The [yarn strand](../../../web/petz/native-yarn-strand.js) follows the ball's last ten movements.
The generator draws the [bone and bottle](../../../web/petz/player/milk.js) from the game's models and
keeps the bottle's nipple and grip positions. The bone and doll share one optional animation per species.
The [mouth distance](../../../web/petz/native-toy-mouth-distance.js) controls feeding.
Cats can finish a drink on their own after you let go.

The player uses Reframed's [weighted goal selection](../../../web/petz/goal-selection.js) with a small set of
choices for one pet. A pet can approach the pointer, explore, rest or return to a ball without a click.
The full game's plans, saved traits and relationships are omitted. The pen resets when the page reloads.
Generate a fresh block or file to update an existing player.

Clothes are omitted. Salon dye groups and texture changes can look different. An unknown breed uses the
stock Calico or Scottie resources for its species, and a missing coat texture leaves the underlying color visible.
The preview warns about substitutions. Some nonstandard definitions cannot be drawn by the editor.

[Save layout checks](../../../tests/petz/browser-export-target.test.mjs) cover both versions and damaged checksums.
[Player checks](../../../tests/petz/petz-player.test.mjs) cover companion files, frame sizes, daily wallpaper changes, caption escaping,
exclusion of extra data, walks, strokes, picking up, toy selection, ball movement and feeding. Other tests check the
[drawing data](../../../tests/petz/petz-player-appearance.test.mjs),
[head movement](../../../tests/petz/petz-player-look.test.mjs), [turns](../../../tests/petz/petz-player-heading.test.mjs)
and [offline modules](../../../tests/petz/petz-player-modules.test.mjs).

## Bugs

- [Custom texture surface dimensions shifted motifs off balls in previews](../engine/bugs/port/custom-texture-surface-dimensions.md)
- [Bred and hexed pets failed to load or draw in Petz Player](bugs/port/player-bred-and-hexed-pets.md)
- [A blank custom link blocked both exports without an error](bugs/port/player-custom-link.md)
- [Thick outlines formed spikes on Petz Player labels](bugs/port/player-label-outline.md)
- [Toyz drifted across the pen after a throw](bugs/port/player-toy-motion.md)
