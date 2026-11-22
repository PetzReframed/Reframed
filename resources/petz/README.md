# Game assets

Every asset of the game as a file you can open: pictures, sounds, text and data, in folders named for what
they are. `python -m tools.petz.assets build` makes the files the game reads from them (the original containers,
packets and the application bundle, byte for byte) in `build/resources/petz/`, which Git ignores; the server does it at
startup when this tree changed. `python -m tools.petz.assets verify` proves it. Full description: Petz5Reframed-Docs
`asset-layout.md`.

| Folder | What it holds |
| --- | --- |
| `program/` | Petz 5.exe's resources: dialogs, menus, strings, cursors, icons, bitmaps, palettes; `tables/` |
| `common/` | Art and data the whole game shares (Petz 5 Rez.dll): sprites, textures, animations, scripts, mini-games |
| `species/catz/`, `species/dogz/` | What every cat or dog breed shares: animations, behaviour scripts, base looks |
| `breeds/catz/<breed>/`, `breeds/dogz/<breed>/` | One folder per breed |
| `breeds/pigz/Pig/`, `breeds/bunnyz/Bunny/` | The pig and the bunny (port addition: the port makes them adoptable); `restored-rows.json` in each one's species folder restores its Petz 4 rows (their bitmaps: `restored-rows/`) |
| `sounds/` | The sound libraries (`common`, `catz`, `dogz`), the Editor's loose sounds, the bunny's own sounds (`bunnyz/`, port addition) |
| `intro/`, `editor/` | The intro; the Playscene Editor's area |
| `rooms/<room>/`, `toys/<toy>/`, `clothes/<garment>/` | One folder per room, toy and garment |
| `songs/`, `wallpaper/`, `textures/`, `skins/`, `help/`, `text/`, `links/` | Plain files as the game reads them |
| `fonts/` | The project's converted fonts, one file per font; the build joins them into the font packets |
| `voice/` | The speech engines and their models for voice commands (not part of this index) |

A folder with a `module.json` is one original module (a .dll, .env, .toy, .clo, .cat or .dog file): its
assets are in one folder per kind, `pe/` holds the parts that are not assets (code, headers, linker data) and
`module.json` says how they go back together. `index.json` lists every file with its original installation
path, resource and origin (the installation, a legacy download, or a port addition); `index.md` is the same as
tables. Every asset file is in its own module's folder; one with the same bytes as an earlier file is marked
`sameAs` in the index. The modules' identical `pe/` parts are stored once: `module.json` (`shared`) and the index
(`storedAt`) point to the stored copy. In the same way they point to the few module files kept outside this tree, in
`resources/shared/`, because another game of the project shows them too (the program's postcards and camera
picture, `../shared/photo/`; the `index.json` there records what each file is). `*.preview.png` files are pictures
made for viewing (`python -m tools.petz.assets previews` writes them); Git does not track them and the build never
reads them.

Pictures are JPEG XL files (`.jxl`), lossless, which image viewers and paint programs open. The game reads
Windows bitmaps: the build rebuilds each one byte for byte from its picture and the recipe kept in the record that
describes the file (`"picture"` in `module.json`, or in `index.json` for a plain file; the help's pictures and the
Petz 4 rows' bitmaps under `"pictures"` in their file's row), and checks it against the recorded SHA-256. A picture
of a 256-colour bitmap shows its palette colours and must keep to them.

Uncompressed (PCM) sounds are FLAC files (`.flac`), which audio players and editors open. The game reads RIFF/WAVE
files: the build rebuilds each `.wav` byte for byte from the stream and the recipe kept in the record that describes
the file (`"sound"` in `module.json`, or in `index.json` for a plain file), and checks it against the recorded SHA-256.
ADPCM sounds, and the few PCM ones FLAC does not make smaller, are `.wav` files.

To change an asset, edit its file here and run `python -m tools.petz.assets accept <file>`: it checks the file is
something the game reads, records it (index.json and module.json keep the original values under "edited") and the
next build makes the game's files from it; `python -m tools.petz.assets verify --game-dir <installation>` lists the
accepted edits. Many assets are still checked against their original bytes by the game's code; accept says so and
refuses them (asset-layout.md, Editing an asset). Legacy downloads are added with `python -m server.petz.additional_assets
--plan <plan.json>`. `python -m tools.petz.assets extract` writes this tree again from the original installation,
replacing edits made here.

## File formats

- `sounds`: sounds/<NAME>.flac: an uncompressed (PCM) sound of the module (a WAV resource) as a FLAC file, with the recipe that rebuilds its .wav byte for byte in module.json ("sound"); sounds/<NAME>.wav: the other sounds as RIFF/WAVE files (IMA or Microsoft ADPCM, and a PCM sound FLAC does not make smaller) that desktop players open; in the three sound libraries, in sub-folders named after the game's own sound folders. Most shipped sounds had wrong header sizes; their .wav has them corrected and the note in module.json keeps the shipped values, which the build writes back. sounds.json, one line per sound: its label (its spelling in the game's sound lists), format and the sound-list rows that name it (list module, list, sound id).
- `strings`: strings.json: the module's string tables (RT_STRING), {"<string id>": "text"} in id order (strings/<language>.json when a module has several languages).
- `dialogs`: dialogs/<id> <caption>.json: dialog templates (RT_DIALOG): styles, position, font and every control, styles as hex; the caption is the dialog's own title, absent when it has none.
- `menus`: menus/<id>.json: menus (RT_MENU) as an item tree: command ids, texts and option flags.
- `accelerators`: accelerators/<id>.json: keyboard shortcut tables (RT_ACCELERATOR): key, command id and flags.
- `version`: version.json: the module's version information (RT_VERSION): fixed file info and version strings (version/<id>.json when a module has several).
- `load info`: load info.json: the module's LoadInfo records (RCDATA 1003): sprite class, display name, id and flags of each item it adds.
- `state names`: state names/<id>.json: state-name tables of the state machines (STBL), names in state order.
- `text`: text/<NAME>.txt: text resources byte for byte (TXT tables, sound lists and texts; .log assertion logs; .out text palette).
- `lnz`: lnz/<NAME>.lnz, .clz: ballz/linez definitions of pets and hosts (LNZ) and garments (CLZ), text byte for byte.
- `scripts`: scripts/<NAME>.scp: compiled behaviour script libraries (SCP), binary, byte for byte (decoder: server/petz/scp.py).
- `animations`: animations/<NAME>.bhd, .bdt: ballz animation headers (BHD) and frame data (BDT), binary, byte for byte.
- `surface maps`: surface maps/<NAME>.json: room surface maps (SRF): cell size, a row-per-line grid of surface materials (one hex digit per cell), and the per-column horizon and lowest arrays.
- `bitmaps`: bitmaps/<NAME>.jxl, <id>[ <dialog caption>].jxl: bitmaps, each stored as a JPEG XL picture that rebuilds its .bmp file. A BMP resource is that .bmp; an RT_BITMAP resource is the .bmp without the 14-byte file header.
- `icons`: icons/<id>[ <dialog caption>].ico: icon groups (RT_GROUP_ICON) with their images (RT_ICON); the .ico holds the images unchanged.
- `cursors`: cursors/<id>.cur: mouse cursors (RT_GROUP_CURSOR with their RT_CURSOR images); the .cur holds each image's hotspot and its bitmap unchanged.
- `palettes`: palettes/<NAME>.act: Adobe colour tables (ACT), byte for byte.
- `sprites`: sprites/<NAME>.spr: sprite animations (SPR), the source, byte for byte. <NAME>.preview.png next to it is a contact sheet of the frames (one row per sequence) for looking only; it is never read back.
- `filmstrips`: filmstrips/<NAME>.flh + <NAME>.jxl: legacy filmstrips (FLH frame table, byte for byte; FLM frames as an 8-bit sheet, frames stacked top to bottom, stored as a JPEG XL picture and cut back into FLM by the .flh).
