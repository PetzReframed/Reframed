# Petz Image Maker

[Documentation](../../README.md) | [Interface](README.md)

Choose **Tools > Petz Image Maker** below the game cards to make animated GIFs, PNGs or JPEG XL pictures of one or more saved pets.
The [tool](../../../web/petz/image/index.html) at `/tools/petz-image/` reads up to 50 Reframed, Petz 4 or Petz 5
`.pet` files in the browser, plays a live preview and downloads `.gif`, `.png` or `.jxl` files.
The page is also available directly at `/tools/petz-image/` when the game chooser is disabled.

## Make a picture or animation

1. Choose or drop up to 50 `.pet` saves. Each loaded pet appears as a numbered tab above **Hex options**.
2. Click any pet tab (or directly on a pet in the preview) to edit its **Hex options**, **Clothes**, **Animation**, **Camera & pose** and **Placement**, or use **↓** and **↑** to change layer order.
3. Open **Clothes** to dress the selected pet in any of Reframed's bundled clothes or add local `.clo` files for the session. Filter by category or search by name, and click items to put them on or take them off.
4. Under **Animation**, choose **Presets** for curated loops or **All clips** to browse every animation clip of the selected pet's species skeleton.
   In **All clips**, filter by clip number or check **Standing loops only** to list smooth standing animations.
   Check **Keep in place** to remove horizontal torso travel on moving clips.
5. Under **Camera & pose**, choose **Portrait (Head Shot)** for the pet's saved portrait pose or pick **Front**, **Three-quarter**, **Left**, **Right** or **Back**.
   Open **Fine angles** to adjust Turn, Pitch and Roll directly.
   Choose **Motion** for a **Still** camera, a **Gentle sway** or a **360° spin** over whole animation cycles.
   Choose an eye expression and toggle **Blink**.
6. Under **Background & timing**, choose a background:
   - **Transparent** or **Solid color**
   - **Playpen wallpaper** (any bundled Playpen wallpaper tiled behind the pets)
   - **Playscene** (all 15 classic 1024 × 768 Petz 5 rooms with Day, Night and Rain variants where shipped, plus all 17 restored 1024 × 768 Petz 4 rooms including travel intros, with room props, windows and foreground fixtures restored)
   - **My picture** (a local PNG, JPEG, WebP, BMP or JPEG XL picture up to 16 MB, fitted within 1024 × 1024 pixels)
   In **Circus** (both Petz 5 and Petz 4), choose **Props** to switch between the **One-Man Band**, **Balloon Machine** or **None**.
   In Playscene, My picture or multi-pet scenes, drag pets directly on the preview canvas or use **Pet size**, **Position X**, **Position Y** and **Center pet** to place them.
   On transparent, solid or wallpaper backgrounds, choose an output pixel scale from **1×** to **4×**.
   Adjust playback speed (default 20 fps, the original game rate) and toggle **Ground shadow**.
7. Use **Pause**, **Previous frame** and **Next frame** to control the selected pet's frame independently (or **Pause all** / **Play all** when several pets are loaded).
8. Under **Download**, choose **GIF (animated)**, **PNG (still)** or **JPEG XL (still)** and press **Download**.

## Hex options

Open **Hex options** to attach companion files to the selected pet tab:

- **Breed** reads embedded bitmaps, stock parent and palette name from a compatible Petz 4 or 5 breed (`.cat`, `.dog`, `.bunny` or `.pig`, up to 4 MB) without installing or running breed code.
- **Palette** takes one 8-bit Windows BMP with 256 colors, up to 8 MB.
- **Textures** takes one or more uncompressed 8-bit indexed or 24-bit Windows BMPs up to 1024 × 1024, matched by filename against `[Texture List]`.
- **Use iris textures** and **Make color 253 transparent** match [Petz Player](petz-player.md#hexed-pets) through the shared [hex reader](../../../web/petz/player/hex.js).

The combined limit is 64 companion files and 32 MB per pet.

## Clothes

The [clothing module](../../../web/petz/image/clothes.js) loads all 196 garments bundled in Petz Reframed (187 Petz 5 items and 9 imported earlier-game items) and accepts uploaded `.clo` files up to 8 MB for the active browser session.
Each `.clo` file is read as a PE32 resource container without executing code or requiring stock code-section hashes.
Worn items follow Petz 5's 17 clothing slots (including `Pant_Long` conflicts with pants and hind socks) and apply flat clothing overrides, added clothing geometry, per-breed `[Adjust Clothing]` offsets and garment textures directly to the pet's post-age-anatomy preview model.

## Rendering, room props and export

The [page controller](../../../web/petz/image/app.js) runs a persistent [worker](../../../web/petz/image/worker.js) that holds one native application bundle handle and caches species libraries, wallpapers, clothes and recently viewed playscenes across up to 50 pets.
Render updates coalesce while the worker is busy so rapid angle or control changes never queue stale renders.
Each local `.pet`, `.clo` and hex file crosses into the worker once over a private message port that closes before reading.
The [renderer](../../../web/petz/image/render.js) fetches only the needed palette, stock breeds, missing textures, species libraries, clothes, wallpapers and chosen playscene files from `/api/native-application/` and `/petz/restored-rooms/`.

Each pet renders raw transparent per-frame shots using Reframed's native ballz geometry, coat texture rotation, depth order, depth shading, head rotation, native whiskers and eyelids (`BaseTexturePreview` via `GifPixels`).
The [room prop compositor](../../../web/petz/image/room-props.js) decodes Petz 5 and Petz 4 room SPR sprites (8-bit indexed and 24-bit BGR with 2-bit alpha) onto classic 1024 × 768 backdrops, keeping foreground layers such as Salon's bathtub front separate so pets can stand behind them.
The [scene compositor](../../../web/petz/image/scene.js) combines all loaded pets, their independent positions, scales, layer order, ground shadows and room foreground overlays onto the chosen background.

- **GIF (`.gif`):** encoded off-thread by the shared [animated GIF encoder](../../../web/shared/animated-gif.js) as looping GIF89a (`NETSCAPE2.0`), streaming frames through a reusable RGBA buffer and encoding opaque dirty rectangles after frame 0. On transparent backgrounds, a **Ground shadow** uses a 1-bit checkerboard stipple for GIF89a 1-bit transparency. On solid colors, wallpapers, playscenes and custom pictures it blends over the background. Frames within 255/256 colors stay lossless and wider palettes fall back to deterministic weighted median-cut quantization.
- **PNG (`.png`):** encoded from the current preview frame by the shared [photo encoder](../../../web/shared/browser-photo-encoding.js) (`encodePhotoRgbaPng`) with full lossless 8-bit RGBA alpha.
- **JPEG XL (`.jxl`):** encoded losslessly from the current preview frame in the shared [picture codec worker](../../../web/shared/browser-picture-keep.js) (`browserPictureJxlPhotoTurns`) with full alpha support up to 1 MP (1024 × 1024, which includes all 1024 × 768 classic playscenes).
- **Export provenance:** exported GIF, PNG and JPEG XL files carry a dual-layer marker from [image-provenance.js](../../../web/shared/image-provenance.js) (a nonce-masked binary container record and a 32 × 32 blue-channel LSB pixel pattern) that can be verified offline with [Reframed Image Checker](../../../tools/shared/image_checker/README.md).

## Privacy and limits

- Uploaded `.pet` files, `.clo` files, hex files and pictures stay in the browser and are never sent to the server or included in request URLs.
- Sound is not included.
- Drawing bounds cap each native pet at 512 × 512 pixels and 2,000,000 composed pixels per frame, up to 50 pets per scene, 180 frames per GIF, uploaded `.clo` files up to 8 MB, uploaded pictures up to 16 MB (fitted within 1024 × 1024 pixels), 1024 × 768 classic playscenes, 1280 pixels on a side for scaled GIF/PNG output and 1,048,576 pixels (1 MP) for JPEG XL export.

## Checks

- [Animated GIF encoder checks](../../../tests/shared/animated-gif.test.mjs): GIF89a round-trip decoding, streaming frame providers, opaque dirty-rectangle sub-frames, exact palettes, transparent and opaque disposal, deterministic quantization, integer scaling and LZW dictionary resets.
- [Export provenance checks](../../../tests/shared/image-provenance.test.mjs): masked binary container records for GIF, PNG and JPEG XL, libjxl ISOBMFF container decoding, 32 × 32 pixel watermark survival under stripping, cropping and integer scaling, and false-positive rejection on unwatermarked scenes and repeating wallpapers.
- [Preset, playscene, clothes, room props, scene compositing and export checks](../../../tests/petz/petz-image-render.test.mjs): curated clip lists, Petz 4 and Petz 5 playscene catalogs and naming, 8-bit and 24-bit BMP decoding, SPR decoding, room prop and Circus fixture composition, CLZ clothing parsing, slot conflicts, `[Adjust Clothing]` blending, `[Head Shot]` parsing, sway and 360° spin schedules, multi-pet compositing, foreground overlays, hit testing, and PNG and JPEG XL round-trip encoding.
- [Page and route checks](../../../tests/petz/petz-image-page.test.mjs), [game chooser checks](../../../tests/shared/game-chooser.test.mjs) and [server route checks](../../../tests/shared/test_game_chooser.py): CSP compliance, local-only assets, `/tools/petz-image/` redirects, caching and chooser links.
- [Browser end-to-end check](../../../tests/petz/check_browser_petz_image.py): builds test pets by role, drives `/tools/petz-image/` in Chromium, verifies `.gif`, `.png` and `.jxl` downloads, tests bundled clothes and `.clo` uploads, Playpen wallpapers, Petz 4 and Petz 5 playscene props, Circus fixture switching, rapid Camera & pose angle updates, multi-pet tabs and canvas drag placement.
