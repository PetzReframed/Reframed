# Petz 5 assets

This directory holds the pictures, sounds, text and data used by Petz 5. Run these commands from the repository root to rebuild the original containers, packets and application bundle, then check that the files match byte for byte.

```sh
python -m tools.petz.assets build
python -m tools.petz.assets verify
```

The build writes to `build/resources/petz/`, which Git ignores. The server rebuilds these files at startup if the source assets have changed. See the [asset layout](../../docs/formats/asset-layout.md) for the full build and editing workflow.

## Where to find an asset

| Folder | Contents |
| --- | --- |
| `program/` | Dialogs, menus, strings, cursors, icons, bitmaps and palettes from `Petz 5.exe`, plus `tables/` |
| `common/` | Sprites, textures, animations, scripts and mini-games shared across the game, from `Petz 5 Rez.dll` |
| `species/catz/`, `species/dogz/` | Animations, behaviour scripts and base looks shared by breeds of the same species |
| `breeds/catz/<breed>/`, `breeds/dogz/<breed>/` | Assets for individual cat and dog breeds |
| `breeds/pigz/Pig/`, `breeds/bunnyz/Bunny/` | Breeds the port makes adoptable. Each species folder has a `restored-rows.json` file for the restored Petz 4 rows and a `restored-rows/` folder for their bitmaps. |
| `sounds/` | The common, catz and dogz sound libraries, loose Editor sounds and the bunny sounds added by the port in `bunnyz/` |
| `intro/`, `editor/` | The game introduction and the Playscene Editor area |
| `rooms/<room>/`, `toys/<toy>/`, `clothes/<garment>/` | One folder per room, toy or garment |
| `songs/`, `wallpaper/`, `textures/`, `skins/`, `help/`, `text/`, `links/` | Standalone files the game reads directly |
| `fonts/` | One converted file per font. The build combines them into font packets. |
| `voice/` | Speech engines and models for voice commands, maintained outside the asset index |

## Modules and indexes

Each `module.json` describes how to rebuild one original module (`.dll`, `.env`, `.toy`, `.clo`, `.cat` or `.dog`). Its folder groups assets by type. The `pe/` subfolder holds code, headers and linker data.

Use [index.md](index.md) to look up a file by its installation path, resource or origin. Origins distinguish installed files, legacy downloads and port additions. [index.json](index.json) contains the same information in machine-readable form. A `sameAs` entry identifies an earlier file with identical bytes. Each module keeps its own asset files, with a few shared pictures described below.

Modules with identical `pe/` parts share a single copy. The `shared` field in `module.json` and the `storedAt` field in the index give its location. The same fields locate the program's postcards and camera picture in [resources/shared/photo/](../shared/photo/), where other games can use them. The [photo index](../shared/photo/index.json) describes each picture.

## Pictures and sounds

Pictures use lossless JPEG XL (`.jxl`). To rebuild a Windows bitmap, the build reads the image and its `picture` record from `module.json`, or from `index.json` for a standalone file. Help illustrations and restored Petz 4 bitmaps use the `pictures` field in the corresponding file record. The build checks each reconstructed bitmap against its recorded SHA-256. When editing a 256-colour bitmap, use only colours from its palette.

Most PCM sounds use FLAC (`.flac`). The build reconstructs each original RIFF/WAVE file from the audio stream and the `sound` record in `module.json` or `index.json`, then checks its SHA-256. ADPCM sounds and PCM sounds that are smaller or the same size as WAV stay in `.wav` format.

Run `python -m tools.petz.assets previews` to generate `*.preview.png` images for browsing. Git ignores them and the build reads the source assets directly.

## Editing and importing

After editing an asset, run `python -m tools.petz.assets accept <file>`. The command checks whether the game can read the file and the port can use the change. It refuses edits to assets whose original bytes the game code checks. For accepted edits, `index.json` and `module.json` keep the original values under `edited`. The next build uses the edited asset. Run `python -m tools.petz.assets verify --game-dir <installation>` to list accepted edits against an original installation.

Use `python -m server.petz.additional_assets --plan <plan.json>` to import legacy downloads. To recreate this entire tree from an original installation, run `python -m tools.petz.assets extract`. Extraction replaces local asset edits.

## File formats

| Files | Contents |
| --- | --- |
| `sounds/<NAME>.flac`, `sounds/<NAME>.wav` | Module WAV resources. FLAC stores PCM audio with a reconstruction recipe. WAV covers IMA or Microsoft ADPCM and PCM that gains nothing from FLAC. The three libraries retain the game's sound subfolders. Most shipped WAV headers have incorrect sizes. The editable files use corrected sizes and the build restores the shipped values from `module.json`. |
| `sounds.json` | One row per sound with its label as spelled in the game, its format and each reference by list module, list and sound ID |
| `strings.json`, `strings/<language>.json` | RT_STRING text keyed by string ID, in ID order. Multilingual modules have one file per language. |
| `dialogs/<id> <caption>.json` | RT_DIALOG templates with position, font, all controls and styles in hex. The filename includes the dialog title when it has one. |
| `menus/<id>.json` | RT_MENU item trees with command IDs, text and option flags |
| `accelerators/<id>.json` | RT_ACCELERATOR keyboard shortcuts with key, command ID and flags |
| `version.json`, `version/<id>.json` | RT_VERSION fixed file information and version strings. Modules with multiple version records have one file per ID. |
| `load info.json` | LoadInfo records (RCDATA 1003) with the sprite class, display name, ID and flags for each item the module adds |
| `state names/<id>.json` | STBL tables listing the states of each state machine in order |
| `text/<NAME>.txt`, `.log`, `.out` | Original text bytes for TXT tables, sound lists, other texts, assertion logs and the text palette |
| `lnz/<NAME>.lnz`, `.clz` | Original ballz and linez definition text for pets and hosts (LNZ) or garments (CLZ) |
| `scripts/<NAME>.json` | Structured behaviour script libraries (`reframed-scp-v1`), reconstructed byte for byte by the build. See the [Petz/Babyz SCP decoder](../../server/petz/scp.py) and [Oddballz SCP decoder](../../server/oddballz/scp.py). |
| `animations/<NAME>.bhd`, `.bdt` | Original ballz animation headers (BHD) and frame data (BDT) |
| `surface maps/<NAME>.json` | SRF cell size, surface material grid (one row per line and one hex digit per cell), and per-column horizon and lowest arrays |
| `bitmaps/<NAME>.jxl`, `bitmaps/<id>[ <dialog caption>].jxl` | JPEG XL sources for Windows bitmaps. A BMP resource includes the 14-byte file header. An RT_BITMAP resource starts immediately after it. |
| `icons/<id>[ <dialog caption>].ico` | RT_GROUP_ICON groups containing their original RT_ICON images |
| `cursors/<id>.cur` | RT_GROUP_CURSOR groups retaining the hotspot and bitmap of each RT_CURSOR image |
| `palettes/<NAME>.json` | Adobe colour tables (`ACT`) in palette order, written as `#rrggbb` |
| `sprites/<NAME>.spr` | Original sprite animation data. A neighbouring `<NAME>.preview.png` contact sheet shows one row per sequence. |
| `filmstrips/<NAME>.json`, `<NAME>.jxl` | Structured FLH frame table (`reframed-flh-v1`) and an 8-bit JPEG XL sheet of FLM frames stacked vertically. The build reconstructs the binary FLH and FLM bytes. |
