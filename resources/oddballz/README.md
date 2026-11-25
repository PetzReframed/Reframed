# Oddballz assets

Every file of the original Oddballz (PF.Magic, 1996) that the port uses, as files you can open: pictures, sounds,
text and data, in folders named for what they are. `python -m tools.oddballz.assets build` makes the original files
from them again, byte for byte, in `build/resources/oddballz/` (which Git ignores); `python -m tools.oddballz.assets
verify` proves it. Full description: Petz5Reframed-Docs `oddballz.md`.

| Folder | What it holds |
| --- | --- |
| `program/` | The resources of `ODDBALLZ.WAD`, the program: dialogs, the menu, strings, cursors, icons, bitmaps, palettes, state names |
| `loader/` | The resources of `ODDBALLZ.EXE`, which loads the program |
| `startup/starter/`, `startup/retail/` | The startup screens' dialogs (`ODDZITRO.DLL`, `ODDZITRX.DLL`) |
| `common/base/`, `common/retail/` | Art, animations, scripts and texts all creatures share (`ODDZREZ.DLL`, `ODDZREZX.DLL`) |
| `sounds/base/`, `sounds/retail/` | The sound libraries (`ODDZSND.DLL`, `ODDZSNDX.DLL`) |
| `eggs/<NAME>/odd/`, `eggs/<NAME>/odx/` | One creature: its egg (`.ODD`) and the egg's extension (`.ODX`); seven from the disk, six from downloadable eggs |
| `eggs/<NAME>/espinfo.inf` | A downloadable egg's package line, byte for byte |
| `playpens/`, `textures/`, `songs/`, `help/`, `text/` | Plain files: playpen backgrounds, textures, songs, the help file (its pictures in `help/pictures/`), the README |

A folder with a `module.json` is one original module: its resources are in one folder per kind, `ne/` holds the
parts that are not resources (headers, the small code and data segments of a resource library) and `module.json`
says how they go back together. Resources are padded to 512 bytes in the modules; a file here holds a resource's
true bytes and `module.json` records the padded length. `program/` and `loader/` have no `ne/`: the project keeps no
program code, and those two files are not rebuilt. `index.json` lists every file of the disk and of the downloadable
eggs' cabinets: where it is in this tree, its size and SHA-256, or why it was not imported; each cabinet with its size
and SHA-256 (its files are rebuilt, the cabinet is not); and the creatures (`creatures`: each egg's code, name, tray and
slot from its TAG, and whether it came on the disk, `retail`, or as a download). `index.md` shows the same as tables.

Pictures are JPEG XL files (`.jxl`), lossless. The build rebuilds each Windows bitmap byte for byte from its picture
and the recipe kept in the record that describes the file (`"picture"` in `module.json`, or in `index.json` for a
plain file) and checks it against the recorded SHA-256.

`python -m tools.oddballz.assets extract --disk-dir <disk folder> --esp-dir <folder of .esp files>` writes this tree
again from the disk and the downloadable eggs.

## File formats

- `sounds`: sounds/<NAME>.wav: the module's sounds (WAV resources), RIFF/WAVE PCM files, byte for byte.
- `strings`: strings.json: the module's string tables (RT_STRING, 16-bit form), {"<string id>": "text"} in id order.
- `dialogs`: dialogs/<id> <caption>.json: dialog templates (RT_DIALOG, 16-bit form): position, style, font and every control; the caption is the dialog's own title, absent when it has none.
- `menus`: menus/<id>.json: menu templates (RT_MENU, 16-bit form) as item trees; flags as stored (hex).
- `version`: version/<id>.json: version information (RT_VERSION, 16-bit form) as its block tree; version strings as text, the fixed file info as hex.
- `names`: names/<id>.json: the NAMETABLE resource: type name and resource name of each numbered custom resource.
- `state names`: state names/<id>.json: state-name tables of the state machines (STBL), names in state order.
- `text`: text/<NAME>.tag, .inf, .def, .stb, .txt, .sdb, .rdb, .out: text resources byte for byte (egg tags, info pages and forms, tip strings, sound lists, brain tables, the palette listing).
- `lnz`: lnz/<NAME>.lnz, .clz: ballz/linez definitions of pets and hosts (LNZ) and garments (CLZ), text byte for byte.
- `scripts`: scripts/<NAME>.scp: compiled behaviour script libraries (SCP), binary, byte for byte (decoder: server/petz/scp.py).
- `animations`: animations/<NAME>.bhd, .bdt: ballz animation headers (BHD) and frame data (BDT), binary, byte for byte.
- `palettes`: palettes/<id>.json: the program's palettes (PALT), colours as #rrggbb in palette order.
- `bitmaps`: bitmaps/<NAME>.jxl, <id>.jxl: bitmaps, each stored as a JPEG XL picture that rebuilds its .bmp file. A BMP resource is that .bmp; an RT_BITMAP resource is the .bmp without the 14-byte file header.
- `icons`: icons/<id>.ico: icon groups (RT_GROUP_ICON) with their images (RT_ICON); the .ico holds the images unchanged.
- `cursors`: cursors/<id>.cur: mouse cursors (RT_GROUP_CURSOR with their RT_CURSOR images); the .cur holds each image's hotspot and its bitmap unchanged.
- `filmstrips`: filmstrips/<NAME>.flh + <NAME>.jxl: filmstrips (FLH frame table, byte for byte; FLM frames as an 8-bit sheet, frames stacked top to bottom, stored as a JPEG XL picture and cut back into FLM by the .flh).
- `data`: data/<TYPE>/<name>.bin: resources of a type no kind converts yet, byte for byte.
