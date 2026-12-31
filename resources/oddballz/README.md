# Oddballz assets

This directory holds the pictures, sounds, text and data the port uses from PF.Magic's Oddballz (1996), including its downloadable eggs. From the repository root, rebuild the game files and check them against the originals with these commands.

```sh
python -m tools.oddballz.assets build
python -m tools.oddballz.assets verify
```

The build writes to `build/resources/oddballz/`, which Git ignores. See the [Oddballz documentation](../../docs/oddballz/README.md) for details about the original game and the port.

## Where to find an asset

| Folder | Contents |
| --- | --- |
| `program/` | Dialogs, menu, strings, cursors, icons, bitmaps, palettes and state names from the main program, `ODDBALLZ.WAD` |
| `loader/` | Resources from the program loader, `ODDBALLZ.EXE` |
| `startup/starter/`, `startup/retail/` | Startup dialogs from `ODDZITRO.DLL` and `ODDZITRX.DLL` |
| `common/base/`, `common/retail/` | Art, animations, scripts and text shared by all creatures, from `ODDZREZ.DLL` and `ODDZREZX.DLL` |
| `sounds/base/`, `sounds/retail/` | Sound libraries from `ODDZSND.DLL` and `ODDZSNDX.DLL` |
| `eggs/<NAME>/odd/`, `eggs/<NAME>/odx/` | Each creature's egg (`.ODD`) and extension (`.ODX`). Seven eggs came on the disk and six were available as downloads. |
| `eggs/<NAME>/espinfo.inf` | The original package line for a downloadable egg |
| `playpens/`, `textures/`, `songs/`, `help/`, `text/` | Playpen backgrounds, textures, songs, the help file and the original README. Help illustrations are in `help/pictures/`. |

## Modules and indexes

Each `module.json` describes one original module and groups its resources by type. The original modules pad resources to 512-byte boundaries. Extracted files contain the resource bytes, and the manifest records the padded length. For a resource library, `ne/` holds the headers and small code and data segments needed to reconstruct the library. The `program/` and `loader/` folders contain only extracted resources. The build omits both executables because the project excludes their program code.

The [asset index](index.md) lists files from the disk, the downloadable egg cabinets and the extra Playpen backgrounds from the re-release when included. The [JSON index](index.json) records each file's location, size and SHA-256, or the reason extraction skipped it. It also records the size and SHA-256 of each original `.esp` cabinet. The build reconstructs the files inside each cabinet. Under `creatures`, the index records the code, name, tray and slot from each egg's TAG and whether the egg came from the disk (`retail`) or a download.

Bitmaps use lossless JPEG XL (`.jxl`). The build reads the image and its `picture` record to reconstruct the Windows bitmap byte for byte, then checks the recorded SHA-256. Module resources keep this record in `module.json`. Standalone files keep it in `index.json`.

To recreate this tree from the disk and downloadable eggs, run the following command with the paths to both source folders.

```sh
python -m tools.oddballz.assets extract --disk-dir "<disk folder>" --esp-dir "<folder of .esp files>"
```

## File formats

| Files | Contents |
| --- | --- |
| `sounds/<NAME>.wav` | Original RIFF/WAVE PCM audio from module WAV resources |
| `strings.json` | 16-bit RT_STRING text keyed by string ID, in ID order |
| `dialogs/<id> <caption>.json` | 16-bit RT_DIALOG templates with position, style, font and all controls. The filename includes the dialog title when it has one. |
| `menus/<id>.json` | 16-bit RT_MENU item trees with the original flags in hex |
| `version/<id>.json` | 16-bit RT_VERSION blocks in their original hierarchy, with version strings as text and fixed file information in hex |
| `names/<id>.json` | NAMETABLE entries giving the type name and resource name of each numbered custom resource |
| `state names/<id>.json` | STBL tables listing the states of each state machine in order |
| `text/<NAME>.tag`, `.inf`, `.def`, `.stb`, `.txt`, `.sdb`, `.rdb`, `.out` | Original text bytes for egg tags, information pages and forms, tips, sound lists, brain tables and the palette listing |
| `lnz/<NAME>.lnz`, `.clz` | Original ballz and linez definition text for pets and hosts (LNZ) or garments (CLZ) |
| `scripts/<NAME>.json` | Structured behaviour script libraries (`reframed-scp-v1`), reconstructed byte for byte by the build. See the [Petz/Babyz SCP decoder](../../server/petz/scp.py) and [Oddballz SCP decoder](../../server/oddballz/scp.py). |
| `animations/<NAME>.bhd`, `.bdt` | Original ballz animation headers (BHD) and frame data (BDT) |
| `palettes/<id>.json` | PALT colours in original palette order, written as `#rrggbb` |
| `bitmaps/<NAME>.jxl`, `bitmaps/<id>.jxl` | JPEG XL sources for Windows bitmaps. A BMP resource includes the 14-byte file header. An RT_BITMAP resource starts immediately after it. |
| `icons/<id>.ico` | RT_GROUP_ICON groups containing their original RT_ICON images |
| `cursors/<id>.cur` | RT_GROUP_CURSOR groups retaining the hotspot and bitmap of each RT_CURSOR image |
| `filmstrips/<NAME>.json`, `<NAME>.jxl` | Structured FLH frame table (`reframed-flh-v1`) and an 8-bit JPEG XL sheet of FLM frames stacked vertically. The build reconstructs the binary FLH and FLM bytes. |
| `data/<TYPE>/<name>.bin` | Original bytes for resource types without a converter |
