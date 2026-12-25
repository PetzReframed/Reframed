# Petz GIF Maker

[Documentation](../../README.md) | [Interface](README.md)

Choose **Tools > Petz GIF Maker** below the game cards to turn a saved pet into an animated GIF.
The [tool](../../../web/petz/gif/index.html) at `/tools/petz-gif/` reads one Reframed, Petz 4 or Petz 5
`.pet` file locally in the browser, plays a live pixel-art preview and downloads an animated `.gif`.
The page is also available directly at `/tools/petz-gif/` when the game chooser is disabled.

## Make a GIF

1. Choose or drop a `.pet` save in the browser. The page loads Reframed's stock species resources over the network while keeping your pet and any hex files on your device.
2. Under **Animation**, choose **Presets** for curated loops or **All clips** to browse every animation clip of your pet's species skeleton.
   In **All clips**, filter by clip number or check **Standing loops only** to list smooth standing animations.
   Check **Keep in place** to remove horizontal torso travel on walking or moving clips so the pet animates on the spot.
3. Under **Camera & pose**, choose **Portrait (Head Shot)** for the pet's saved portrait pose or pick **Front**, **Three-quarter**, **Left**, **Right** or **Back**.
   Open **Fine angles** to adjust Turn, Pitch and Roll directly.
   Choose **Motion** for a **Still** camera, a **Gentle sway** or a **360° spin** timed to loop seamlessly over whole animation cycles.
   Choose an eye expression and toggle **Blink**.
4. Under **Appearance & timing**, choose a **Transparent** or **Solid color** background, a pixel scale from **1×** to **4×**, a playback speed (default 20 fps, the original game rate) and whether to include a **Ground shadow**.
5. Use **Pause**, **Previous frame** and **Next frame** to inspect individual frames, then click **Download GIF** to save the animation locally.

## Hex options

Open **Hex options** to attach companion files before or after choosing a save:

- **Breed** reads embedded bitmaps, stock parent and palette name from a compatible Petz 4 or 5 breed (`.cat`, `.dog`, `.bunny` or `.pig`, up to 4 MB) without installing or running breed code.
- **Palette** takes one 8-bit Windows BMP with 256 colors, up to 8 MB.
- **Textures** takes one or more uncompressed 8-bit indexed or 24-bit Windows BMPs up to 1024 × 1024, matched by filename against `[Texture List]`.
- **Use iris textures** and **Make color 253 transparent** match [Petz Player](petz-player.md#hexed-pets) through the shared [hex reader](../../../web/petz/player/hex.js).

The combined limit is 64 companion files and 32 MB.

## Rendering, shadows and GIF encoding

The [page controller](../../../web/petz/gif/app.js) runs a dedicated [worker](../../../web/petz/gif/worker.js) per file selection, passing the local save and hex files once over a private message port that closes before reading.
The [renderer](../../../web/petz/gif/render.js) fetches only the needed palette, stock breed, missing textures and single species library byte file from `/api/native-application/`, making all 493 cat/bunny clips or 445 dog/pig clips available locally in memory for instant clip switching.

Each frame uses Reframed's native ballz geometry, coat texture rotation, depth order, depth shading, head rotation, native whiskers and eyelids (`BaseTexturePreview` composed into unit-scale RGBA buffers via `GifPixels`).
Every frame in a sequence shares one unified bounding box in native pet coordinates so the pet does not jump between frames.
Because GIF89a supports 1-bit transparency, a **Ground shadow** on a **Solid color** background blends the game's translucent oval shadow (`#24331f30`) onto the chosen color, while a **Ground shadow** on a **Transparent** background draws a 1-bit checkerboard-stippled oval shadow at native 1× resolution before integer scaling.

The shared [animated GIF encoder](../../../web/shared/animated-gif.js) writes standard looping GIF89a files (`NETSCAPE2.0`), expanding pixels by the chosen integer scale during encoding.
Frames with up to 255 opaque colors on a transparent background (or 256 on a solid background) keep exact lossless colors.
Wider color sets (such as 24-bit custom textures) fall back to deterministic weighted median-cut quantization and note the reduction beside the download status.

## Privacy and limits

- Your `.pet` file, family tree, personality and original hex files never leave your browser and are never used in request URLs or cache keys.
- Clothes and sound are not included.
- Drawing bounds cap a single pet at 512 × 512 native pixels, 2,000,000 composed pixels per frame, 180 frames per GIF and 1280 pixels on a side after scaling.

## Checks

- [Animated GIF encoder checks](../../../tests/shared/animated-gif.test.mjs): GIF89a round-trip decoding, exact palettes, transparent and opaque disposal, deterministic quantization, integer scaling and LZW dictionary resets.
- [Preset, camera and compositing checks](../../../tests/petz/petz-gif-render.test.mjs): curated clip lists, `[Head Shot]` parsing and fallbacks, sway and 360° spin schedules, pixel-budget limits and stippled versus blended shadows.
- [Page and route checks](../../../tests/petz/petz-gif-page.test.mjs), [game chooser checks](../../../tests/shared/game-chooser.test.mjs) and [server route checks](../../../tests/shared/test_game_chooser.py): CSP compliance, local-only assets, `/tools/petz-gif/` redirects, caching and chooser links.
- [Browser end-to-end check](../../../tests/petz/check_browser_petz_gif.py): builds a pet by role, drives `/tools/petz-gif/` in Chromium, exercises presets, all-clips filtering, camera motion, backgrounds and shadows, and verifies the downloaded `.gif`.
