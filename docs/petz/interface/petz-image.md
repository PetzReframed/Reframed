# Image Maker

[Documentation](../../README.md) | [Interface](README.md)

Choose **Tools > Image Maker** below the game cards to make animated GIFs, PNGs or JPEG XL pictures combining characters, Toyz, clothes and rooms from Petz, Oddballz and Babyz on one shared canvas.
The [tool](../../../web/petz/image/index.html) at `/tools/image-maker/` reads up to 200 local `.pet`, `.baby`, `.ini` or `.toy` files or built-in stock characters and toys in the browser, plays a live preview and downloads `.gif`, `.png` or `.jxl` files.
The page is also available directly at `/tools/image-maker/` for Petz saves, stock breeds, clothes and Toyz when the game chooser is disabled.

## Make a picture or animation

1. Choose or drop up to 200 `.pet` saves (Petz 4, Petz 5 or Reframed), `.baby` saves (Babyz), `.ini` creature profiles (Oddballz) or `.toy` files (Petz), or open **Add stock character or toy** to pick any stock Petz breed, Oddballz creature (including **Little one** variants), Babyz character or bundled Toyz from all three games. Each loaded item appears as a compact numbered tab.
2. Click any tab (or directly on a character or toy in the preview) to edit its options, press **Duplicate** to clone the selected item with all of its appearance, paint, clothing, palette and pose settings, or use **↓** and **↑** to change layer order.
3. Under **Body & look** (shown for Petz, Oddballz and Babyz characters, and hidden on Toyz), adjust **Age** (`0` to `100`, interpolating juvenile and adult definitions or infant proportions), **Weight** (`0` thin to `100` fat), **Body size** (`50%` to `180%` native 3D scale) and **Plumpness** (`50%` to `175%` ball fullness).
   Open **Proportions & fuzz** to sculpt **Head**, **Ears**, **Paws** (or **Feet** on Babyz), **Length**, **Snout**, **Legs**, **3D depth** (Oddballz Z-scale) and **Fuzz**, or press **Reset body** to restore the character's saved or stock appearance.
   On Petz and Oddballz characters, open **Body paint** directly beneath **Body & look** to color individual body parts or all parts at once: Petz characters can also switch their whole-pet **Palette** across uploaded 256-color `.bmp` palettes or palettes installed in Local Files alongside Reframed's Paint Can system (all 18 classic 10-shade bands plus **Custom color…** 10-shade RGB ramps preserving fur shading and textures), while Oddballz creatures use Oddballz's 16 color ramps and 24 Flavorizer patterned paints (with **Alternate pattern orientation**).
4. For Petz pets and stock breeds, open **Clothes** to dress the selected pet in any of Reframed's bundled clothes or add local `.clo` files for the session, add 256-color `.bmp` palettes (or reuse palettes installed in Local Files) to assign independent **Palette** and **Addballz** overrides per worn garment, and open **Hex options** to attach custom breed, palette or texture files. For Babyz characters, open **Babyz clothes** to dress the selected baby in **Default / Diaper** or any of the 123 bundled Babyz outfits. For Toyz from Petz, Oddballz or Babyz, open **Item palette** to assign a `.bmp` palette (and **Addballz** palette on 3D Petz `.toy` items) per toy.
5. Under **Animation**, choose **Presets** for curated loops (including creature-specific Oddballz presets such as Honker playing music and honking his nose, Skorch breathing dragon fire, Jester juggling, Norvil crying tears or spinning his propeller beanie and Grinnz rocking his Mohawk), **2-pet link** on Petz dogs and cats to play a two-pet interaction (such as **Cat fight**, **Fight / Wrestle**, **Play nip & takedown**, **Groom & lick**, **Lick noses** or **Sniff & greet**) either synchronized with a chosen **Partner** (with **Action**, **Spacing**, **Swap roles**, **Re-align** and **Unlink**) or solo using **Alone (no partner)** with **Swap roles** to switch between initiator and responder clips, or **All clips** to browse every named animation clip or sprite sequence across Petz (all 493 Cat and 445 Dog clips plus 3D Toyz), Oddballz (all 340 creature clips plus 3D Toyz) and Babyz (all 422 Baby clips plus 3D Toyz). Pressing **Unlink** or switching a linked pet to **All clips** keeps each pet's current clip and frame range intact so either sprite can be played or edited on its own.
   In **All clips**, filter by clip number or animation name, check **Standing loops only** on 3D characters to list smooth standing animations, or set **Frames** (`Start frame` to `End frame`) to trim a sub-range of the selected clip.
   Open **Cut frames** on any preset or clip to click individual frame numbers (or Shift-click a range), type frame numbers or ranges such as `1-4, 9, 18-22`, or press **Set start here**, **Set end here**, **Cut current** or **Restore all**.
   Check **Keep in place** on 3D characters to remove horizontal torso travel on walking or moving clips.
6. Under **Camera & pose**, 3D ballz characters and 3D toys can use **Portrait (Head Shot)** or **Front**, **Three-quarter**, **Left**, **Right** or **Back**, **Motion** (**Still**, **Gentle sway** or **360° spin** over whole animation cycles), **Fine angles** (with **Units** switchable between **Degrees (°)** across `-180°` to `180°` and exact **1/256 turn** steps across `-128` to `128`, 4-axis **Body rotation** for **Turn**, **Pitch**, **Roll** and **Tilt**, and 3-axis **Head rotation** for **Turn**, **Pitch** and **Roll** in any view), eye expressions, **Gaze** modes (**Default**, **Look at camera**, **Animation** or **Custom offset** with **Gaze X** and **Gaze Y**), **Fine eyelids** (**Left lid**, **Right lid**, **Left slant** and **Right slant**) and **Blink**.
   Press **Export pose JSON** to save the selected Petz, Babyz, Oddballz or Toy item's full pose and preset settings (animation clip, trim and cut frames, 1/256-turn body and head rotations, gaze and eyelids, body proportions, body paint, worn stock clothes or Babyz outfit, item palettes and placement) as a `.json` file, or **Import pose JSON…** (or drop a `.json` file) to load a saved preset onto the selected item.
   For every loaded character or toy (including 2D sprite and filmstrip toys), drag the Paint-style handles on the selected box directly in the preview to scale corners proportionally (from **0.1×** to **6×**), extend or squish width and height independently from the edge handles, spin the top handle through all **360°** (hold **Shift** while rotating to snap in 15° steps, or use **Pet size**, **Rotation** and **Reset size & angle**), or check **Flip horizontal** to mirror the item on the canvas.
   In Playscene, My picture or multi-item scenes, drag characters and toys across the canvas or use **Position X**, **Position Y** and **Center pet** to place them.
7. Under **Background & timing**, choose a background:
   - **Transparent** or **Solid color**
   - **Playpen wallpaper** (any bundled Petz Playpen wallpaper tiled behind the scene)
   - **Playscene** (all 15 classic 1024 × 768 Petz 5 rooms with Day, Night and Rain variants where shipped, all 17 restored 1024 × 768 Petz 4 rooms including travel intros with room props, windows and foreground fixtures restored, and when the game chooser is enabled, Logo plus all 33 Oddballz playpen backgrounds and all 7 classic 1024 × 768 Babyz house rooms)
   - **My picture** (a local PNG, JPEG, WebP, BMP or JPEG XL picture up to 64 MB, fitted within 8192 × 8192 pixels)
   In **Circus** (both Petz 5 and Petz 4), choose **Props** to switch between **One-Man Band & Cannon**, **Balloon Machine & Cannon**, **One-Man Band only**, **Balloon Machine only**, **Cannon only** or **None**.
   On transparent, solid or wallpaper backgrounds, choose an output pixel scale from **1×** (default) to **4×**.
   Adjust playback speed (default 20 fps, the original game rate) and toggle **Ground shadow**.
8. Use **Pause**, **Previous frame**, **Next frame** and the frame scrubber to step through the selected item's frames, press **Cut frame** (with **Undo cut** and **Restore all**) to cut unwanted frames directly from the preview, or use **Pause all** / **Play all** when several items are loaded.
9. Under **Download**, choose **GIF (animated)**, **PNG (still)** or **JPEG XL (still)** and press **Download**.

## Hex options

Open **Hex options** on any Petz `.pet` save or stock Petz breed tab to attach companion files:

- **Breed** reads embedded bitmaps, stock parent and palette name from a compatible Petz 4 or 5 breed (`.cat`, `.dog`, `.bunny` or `.pig`, up to 4 MB) without installing or running breed code.
- **Palette** takes one 8-bit Windows BMP with 256 colors, up to 8 MB.
- **Textures** takes one or more uncompressed 8-bit indexed or 24-bit Windows BMPs up to 1024 × 1024, matched by filename against `[Texture List]`. Picking additional BMP files adds to the selected list with individual removable chips, and loaded textures are shared across tabs, uploaded `.clo` garments and 3D `.toy` items alongside textures installed in Local Files (`Resource\Textures`).
- **Use iris textures** and **Make color 253 transparent** match [Petz Player](petz-player.md#hexed-pets) through the shared [hex reader](../../../web/petz/player/hex.js).

The combined limit is 64 companion files and 32 MB per pet.

## Clothes

For Petz pets and stock breeds, the [Petz clothing module](../../../web/petz/image/clothes.js) loads all 196 garments bundled in Petz Reframed (187 Petz 5 items and 9 imported earlier-game items) and accepts uploaded `.clo` files up to 8 MB for the active browser session.
Each `.clo` file is read as a PE32 resource container without executing code or requiring stock code-section hashes.
Worn items follow Petz 5's 17 clothing slots (including `Pant_Long` conflicts with pants and hind socks) and apply flat clothing overrides, added clothing geometry, per-breed `[Adjust Clothing]` offsets, per-garment 256-color `.bmp` **Palette** and **Addballz** tables (via [paint-palettes.js](../../../web/petz/image/paint-palettes.js), matching Reframed's [native-pet-palettes.js](../../../web/petz/native-pet-palettes.js)) and garment textures directly to the pet's post-age-anatomy preview model.

For Babyz characters, the [Babyz adapter](../../../web/petz/image/babyz-actors.js) loads all 123 outfits from the Babyz asset bundle and swaps outfits in place.

## Rendering, room props, cross-game compositing and export

The [page controller](../../../web/petz/image/app.js) checks `/api/runtime-config` so Oddballz and Babyz catalogs and rooms appear only when the game chooser is enabled, and runs a persistent [worker](../../../web/petz/image/worker.js) that holds shared bundle handles for Petz (`/api/native-application/`), [Oddballz](../../../web/oddballz/bundle.js) (`/api/oddballz/bundle/`) and [Babyz](../../../web/babyz/bundle.mjs) (`/api/babyz/bundle/`) across up to 200 tabs.
Render updates coalesce while the worker is busy so rapid angle or control changes never queue stale renders.
Each local `.pet`, `.baby`, `.ini`, `.toy` or `.clo` file and its hex files cross into the worker once over a private message port that closes before reading, where the worker detects the file format automatically.
The [workspace renderer](../../../web/petz/image/render.js), [Petz catalog](../../../web/petz/image/petz-catalog.js), [Oddballz adapter](../../../web/petz/image/oddballz-actors.js), [Babyz adapter](../../../web/petz/image/babyz-actors.js), [presets catalog](../../../web/petz/image/presets.js) and [animation clip names catalog](../../../web/petz/image/clip-names.js) fetch only the needed palettes, stock models, clothes, toy sprites or 3D models, animation clips, wallpapers and chosen playscenes on demand.

Every 3D character, 3D ballz toy and 2D sprite or filmstrip toy produces cropped transparent RGBA per-frame shots with union bounds and optional ground shadow metadata.
The [room prop compositor](../../../web/petz/image/room-props.js) decodes Petz 5 and Petz 4 room SPR sprites (including the Circus Cannon alongside One-Man Band and Balloon Machine fixtures) onto classic 1024 × 768 backdrops, while the [Babyz adapter](../../../web/petz/image/babyz-actors.js) composites Babyz room FLH/FLM filmstrip props (windows, closed cabinet and closet doors, fireplace, standing mirror reflection, mobile, Dino slide and foreground crib bars), keeping foreground layers such as Salon's bathtub front and Nursery's front crib bars separate so characters and toys can stand behind them.
The [scene compositor](../../../web/petz/image/scene.js) combines all loaded Petz, Oddballz and Babyz characters and toys, their independent positions, horizontal and vertical scales, 360° 2D rotations, frame offsets, paused states, layer order, ground shadows and room foreground overlays onto the chosen background.

- **GIF (`.gif`):** encoded off-thread by the shared [animated GIF encoder](../../../web/shared/animated-gif.js) as looping GIF89a (`NETSCAPE2.0`), streaming frames through a reusable RGBA buffer and encoding opaque dirty rectangles after frame 0. On transparent backgrounds, a **Ground shadow** uses a 1-bit checkerboard stipple for GIF89a 1-bit transparency. On solid colors, wallpapers, playscenes and custom pictures it blends over the background. Frames within 255/256 colors stay lossless and wider palettes fall back to deterministic weighted median-cut quantization.
- **PNG (`.png`):** encoded from the current preview frame by the shared [photo encoder](../../../web/shared/browser-photo-encoding.js) (`encodePhotoRgbaPng`) with full lossless 8-bit RGBA alpha.
- **JPEG XL (`.jxl`):** encoded losslessly from the current preview frame in the shared [picture codec worker](../../../web/shared/browser-picture-keep.js) (`browserPictureJxlPhotoTurns`) with full alpha support up to 4 MP (4,194,304 pixels and up to 4096 pixels per side).
- **Export provenance:** exported GIF, PNG and JPEG XL files carry a dual-layer marker from [image-provenance.js](../../../web/shared/image-provenance.js) (a nonce-masked binary container record and a 32 × 32 blue-channel LSB pixel pattern) that can be verified offline with [Reframed Image Checker](../../../tools/shared/image_checker/README.md).

## Privacy and limits

- Uploaded `.pet`, `.baby`, `.ini`, `.toy` and `.clo` files, hex files and pictures stay in the browser and are never sent to the server or included in request URLs.
- Sound is not included.
- Drawing bounds cap each native actor or sprite at 8192 × 8192 pixels and 128,000,000 drawn pixels per frame, up to 200 characters or toys per scene, 180 frames per GIF, uploaded `.toy` files up to 64 MB, uploaded `.clo` files up to 8 MB, uploaded pictures up to 64 MB (fitted within 8192 × 8192 pixels), 1024 × 768 classic playscenes, 16,384 pixels on a side and 64 MP (67,108,864 pixels) for scaled GIF/PNG output, and 4,194,304 pixels (4 MP, up to 4096 pixels per side) for JPEG XL export.

## Checks

- [Animated GIF encoder checks](../../../tests/shared/animated-gif.test.mjs): GIF89a round-trip decoding, streaming frame providers, opaque dirty-rectangle sub-frames, exact palettes, transparent and opaque disposal, deterministic quantization, integer scaling and LZW dictionary resets.
- [Export provenance checks](../../../tests/shared/image-provenance.test.mjs): masked binary container records for GIF, PNG and JPEG XL, libjxl ISOBMFF container decoding, 32 × 32 pixel watermark survival under stripping, cropping and integer scaling, and false-positive rejection on unwatermarked scenes and repeating wallpapers.
- [Animation clip name checks](../../../tests/petz/petz-image-clip-names.test.mjs): complete unique label coverage across all Petz Cat and Dog clips, Oddballz creature clips and overrides, Babyz clips and bundled 3D Toyz across all three games, plus clip search wiring.
- [Preset, playscene, clothes, room props, scene compositing and export checks](../../../tests/petz/petz-image-render.test.mjs), [Petz catalog and toy checks](../../../tests/petz/petz-image-petz-catalog.test.mjs), [Oddballz adapter checks](../../../tests/petz/petz-image-oddballz.test.mjs) and [Babyz adapter checks](../../../tests/petz/petz-image-babyz.test.mjs): curated clip lists, Petz 4, Petz 5, Oddballz and Babyz playscene catalogs and naming, 8-bit and 24-bit BMP decoding, SPR decoding, room prop and Circus fixture composition, CLZ clothing parsing, slot conflicts, `[Adjust Clothing]` blending, stock characters and 2D/3D Toyz across all three games, `[Head Shot]` parsing, sway and 360° spin schedules, mixed-canvas compositing, foreground overlays, per-item frame offsets, hit testing, and PNG and JPEG XL round-trip encoding.
- [Page and route checks](../../../tests/petz/petz-image-page.test.mjs), [game chooser checks](../../../tests/shared/game-chooser.test.mjs) and [server route checks](../../../tests/shared/test_game_chooser.py): CSP compliance, local-only assets, cross-game catalog and clothes controls, left-docked tool layout, `/tools/image-maker/` redirects, caching and chooser links.
- [Browser end-to-end check](../../../tests/petz/check_browser_petz_image.py): builds test pets by role, drives `/tools/image-maker/` in Chromium, verifies `.gif`, `.png` and `.jxl` downloads and provenance markers, tests bundled Petz and Babyz clothes, Playpen wallpapers, Petz 4 and Petz 5 playscene props and Circus fixture switching, Oddballz and Babyz rooms, mixed-canvas stock characters and Toyz, 422-clip Babyz browsing, rapid Camera & pose angle updates, per-item frame controls and canvas drag placement.

## Bugs

- [Custom texture surface dimensions shifted motifs off balls in previews](../engine/bugs/port/custom-texture-surface-dimensions.md)
