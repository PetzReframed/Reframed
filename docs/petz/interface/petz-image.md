# Petz Image Maker

[Documentation](../../README.md) | [Interface](README.md)

Choose **Tools > Petz Image Maker** below the game cards to make animated GIFs, PNGs or JPEG XL (`.jxl`) pictures of one or more saved pets.
The [tool](../../../web/petz/image/index.html) at `/tools/petz-image/` reads up to 10 Reframed, Petz 4 or Petz 5
`.pet` files locally in the browser, plays a live preview and downloads `.gif`, `.png` or `.jxl` files.
The page is also available directly at `/tools/petz-image/` when the game chooser is disabled.

## Make a picture or animation

1. Choose or drop up to 10 `.pet` saves in the browser. Each loaded pet appears as a compact numbered tab above **Hex options**.
2. Click any pet tab (or directly on a pet in the preview) to edit its **Animation**, **Camera & pose**, **Placement** and **Hex options**, or use the **↓** and **↑** buttons to change which pet appears in front.
3. Under **Animation**, choose **Presets** for curated loops or **All clips** to browse every animation clip of the selected pet's species skeleton.
   In **All clips**, filter by clip number or check **Standing loops only** to list smooth standing animations.
   Check **Keep in place** to remove horizontal torso travel on walking or moving clips so the pet animates on the spot.
4. Under **Camera & pose**, choose **Portrait (Head Shot)** for the pet's saved portrait pose or pick **Front**, **Three-quarter**, **Left**, **Right** or **Back**.
   Open **Fine angles** to adjust Turn, Pitch and Roll directly.
   Choose **Motion** for a **Still** camera, a **Gentle sway** or a **360° spin** timed to loop seamlessly over whole animation cycles.
   Choose an eye expression and toggle **Blink**.
5. Under **Background & timing**, choose a background:
   - **Transparent** or **Solid color**
   - **Playpen wallpaper** (any bundled Petz Playpen wallpaper tiled seamlessly behind the pets)
   - **Playscene** (all 15 classic 1024 × 768 Petz 5 playscenes with Day, Night and Rain variants where shipped, plus all 17 restored 1024 × 768 Petz 4 playscenes)
   - **My picture** (a local PNG, JPEG, WebP, BMP or JPEG XL picture up to 16 MB, fitted within 1024 × 1024 pixels)
   In Playscene, My picture or multi-pet scenes, drag pets directly on the preview canvas or use **Pet size**, **Position X**, **Position Y** and **Center pet** to place them.
   On transparent, solid or wallpaper backgrounds, choose an output pixel scale from **1×** to **4×**.
   Adjust playback speed (default 20 fps, the original game rate) and toggle **Ground shadow**.
6. Use **Pause**, **Previous frame** and **Next frame** to inspect or pick an exact frame.
7. Under **Download**, choose **GIF (animated)**, **PNG (still)** or **JPEG XL (.jxl, still)** and press **Download** to save locally.

## Hex options

Open **Hex options** to attach companion files to the selected pet tab:

- **Breed** reads embedded bitmaps, stock parent and palette name from a compatible Petz 4 or 5 breed (`.cat`, `.dog`, `.bunny` or `.pig`, up to 4 MB) without installing or running breed code.
- **Palette** takes one 8-bit Windows BMP with 256 colors, up to 8 MB.
- **Textures** takes one or more uncompressed 8-bit indexed or 24-bit Windows BMPs up to 1024 × 1024, matched by filename against `[Texture List]`.
- **Use iris textures** and **Make color 253 transparent** match [Petz Player](petz-player.md#hexed-pets) through the shared [hex reader](../../../web/petz/player/hex.js).

The combined limit is 64 companion files and 32 MB per pet.

## Rendering, multi-pet compositing and export

The [page controller](../../../web/petz/image/app.js) runs a persistent [worker](../../../web/petz/image/worker.js) that holds one native application bundle handle and caches species libraries, wallpapers and recently viewed playscenes across up to 10 pets.
Each local `.pet` save and its hex files cross into the worker once over a private message port that closes before reading.
The [renderer](../../../web/petz/image/render.js) fetches only the needed palette, stock breeds, missing textures, species libraries, wallpapers and chosen playscene files from `/api/native-application/` and `/petz/restored-rooms/`.

Each pet renders raw transparent per-frame shots using Reframed's native ballz geometry, coat texture rotation, depth order, depth shading, head rotation, native whiskers and eyelids (`BaseTexturePreview` via `GifPixels`).
The [scene compositor](../../../web/petz/image/scene.js) combines all loaded pets, their independent positions, scales, layer order and ground shadows onto the chosen background at interactive frame rates without re-rendering pets during drag operations.

- **GIF (`.gif`):** encoded off-thread by the shared [animated GIF encoder](../../../web/shared/animated-gif.js) as looping GIF89a (`NETSCAPE2.0`), streaming frames through a reusable RGBA buffer and encoding opaque dirty rectangles after frame 0 so 1024 × 768 playscene animations stay compact and low-memory. On transparent backgrounds, a **Ground shadow** uses a 1-bit checkerboard stipple for GIF89a 1-bit transparency. On solid colors, wallpapers, playscenes and custom pictures it blends smoothly over the background. Frames within 255/256 colors stay lossless and wider palettes fall back to deterministic weighted median-cut quantization.
- **PNG (`.png`):** encoded from the current preview frame by the shared [photo encoder](../../../web/shared/browser-photo-encoding.js) (`encodePhotoRgbaPng`) with full lossless 8-bit RGBA alpha, including smooth translucent ground shadows on transparent backgrounds.
- **JPEG XL (`.jxl`):** encoded losslessly from the current preview frame in the shared [picture codec worker](../../../web/shared/browser-picture-keep.js) (`browserPictureJxlPhotoTurns`) with full alpha support up to 1 MP (1024 × 1024, which includes all 1024 × 768 classic playscenes).

## Privacy and limits

- Your `.pet` files, family trees, personalities, hex files and custom pictures never leave your browser and are never used in request URLs or cache keys.
- Clothes and sound are not included.
- Drawing bounds cap each native pet at 512 × 512 pixels and 2,000,000 composed pixels per frame, up to 10 pets per scene, 180 frames per GIF, uploaded pictures up to 16 MB (fitted within 1024 × 1024 pixels), 1024 × 768 classic playscenes, 1280 pixels on a side for scaled GIF/PNG output and 1,048,576 pixels (1 MP) for JPEG XL export.

## Checks

- [Animated GIF encoder checks](../../../tests/shared/animated-gif.test.mjs): GIF89a round-trip decoding, streaming frame providers, opaque dirty-rectangle sub-frames, exact palettes, transparent and opaque disposal, deterministic quantization, integer scaling and LZW dictionary resets.
- [Preset, playscene, bitmap, scene compositing and export checks](../../../tests/petz/petz-image-render.test.mjs): curated clip lists, Petz 4 and Petz 5 playscene catalogs, 8-bit and 24-bit BMP decoding, `[Head Shot]` parsing and fallbacks, sway and 360° spin schedules, pixel-budget limits, multi-pet compositing, wallpapers, playscenes, hit testing, and PNG and JPEG XL round-trip encoding.
- [Page and route checks](../../../tests/petz/petz-image-page.test.mjs), [game chooser checks](../../../tests/shared/game-chooser.test.mjs) and [server route checks](../../../tests/shared/test_game_chooser.py): CSP compliance, local-only assets, `/tools/petz-image/` redirects, caching and chooser links.
- [Browser end-to-end check](../../../tests/petz/check_browser_petz_image.py): builds test pets by role, drives `/tools/petz-image/` in Chromium, verifies `.gif`, `.png` and `.jxl` downloads, tests Playpen wallpapers, Petz 4 and Petz 5 playscenes, custom picture upload, multi-pet tabs and canvas drag placement.
