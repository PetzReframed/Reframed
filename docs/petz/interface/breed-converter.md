# Breed Converter

Choose **Tools > Breed Converter** below the game cards to move a pet between breeds or package a pet's look into a standalone adoptable breed file.
The [converter](../../../web/petz/converter/index.html) at `/tools/breed-converter/` reads Reframed, Petz 4 and Petz 5 `.pet` saves locally in the browser.

## What you can make

- **Moved pet save** (`.pet` or `.pet.json`): moves a pet's adult and juvenile definitions, colors, proportions, markings and identity onto a chosen target breed template.
- **Standalone breed archive** (`reframed-breed-v1`, `.zip` or `.json`): packages the pet's look into an adoptable breed file with its own breed ID, breed name, default pet name and listed name.

## How it works

1. Open or drop a source `.pet` save in the browser. The page keeps everything local and never uploads your pet file.
2. Pick the target breed template, output mode and identity fields.
3. Inspect the live rotatable preview in the workspace before exporting.
4. Bundle custom textures inside a standalone breed ZIP when the pet references them. If the pet references an external palette file, the converter records a note so you can keep that palette alongside the exported file in File Manager.
5. Download the converted `.pet` or breed archive and place it into the matching folder in File Manager.

## Design and privacy

- The page matches the Windows XP tool frame shared with [Petz Player](petz-player.md) and [Image Maker](petz-image.md).
- All parsing, conversion and preview rendering run inside the browser (`web/petz/converter/convert.js`, `app.js` and `worker.js`), with no inline scripts or styles under the strict Content Security Policy.
- Conversion modules live under [`web/petz/converter/`](../../../web/petz/converter/convert.js). Tests live in [`tests/petz/breed-converter.test.mjs`](../../../tests/petz/breed-converter.test.mjs).
