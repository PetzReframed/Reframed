# Game assets as named files (`resources/petz/`)

[Documentation](../README.md) | [Formats](README.md)

`resources/petz/` holds every asset the game ships as a file a person can open and view with ordinary tools:
pictures (as lossless JPEG XL, see [Pictures](#pictures)), sounds (uncompressed ones as FLAC, see
[Sounds](#sounds)), text and data, in folders named for what they
are, with the speech engines for voice commands in `resources/petz/voice/`. The original containers (the resource DLLs, the `.env`, `.toy`, `.clo`, `.cat` and `.dog`
modules, the resources of `Petz 5.exe`), the `*-resources.bin` packets and the content-addressed application
bundle are made from this tree by a build, byte for byte, into one generated place, `build/resources/petz/`, so what the
runtime receives does not change. Nothing generated lives under `resources/petz/`.

```powershell
python -m tools.petz.assets extract --game-dir $env:PETZ_GAME_DIR   # installation (+ project additions) -> resources/petz/
python -m tools.petz.assets build                                   # resources/petz/ -> build/resources/petz/ (the built files, git-ignored)
python -m tools.petz.assets verify --game-dir $env:PETZ_GAME_DIR    # every built byte against its record and the installation
python -m tools.petz.assets pictures                                # bitmaps the tree still holds as .bmp files -> .jxl + recipe
                                                               # (and the help's and the Petz 4 rows' pictures)
```

`build --no-bundle` skips the application bundle; `build --media` also makes the viewer's `audio/` and
`textures/` conversions. The build needs Node.js, which decodes the tree's pictures with the game's own decoder
([Pictures](#pictures)). Extract, `accept` of a picture, `pictures` and adding a legacy download with pictures also
use libjxl's `cjxl` and `djxl`, a development tool that is not part of the repository: `--jxl-tools DIR` or
`PETZ_JXL_TOOLS` names its folder. Without it they store no picture: they stop and say how to name the folder. The game's own encoder is
never taken in its place; only a test packs with it, by asking for it (`PETZ_JXL_ENCODER=vendored`).
Extract reads the installation and, for files the installation does not have (the
legacy toys, clothes and textures, the bunny sounds, the Petz 4 rows and the font packets) and the import's records,
the existing tree (`--tree DIR`, default the tree it writes, `--out`), made in memory before anything is written.
The nine packets of `Petz 5.exe`'s data it makes from the installation in memory
(`server.petz.import_assets.installation_packets`) to derive their recipes. Extract writes the tree again: an edit made in
`resources/petz/` is replaced and a file its previous index listed that the tree no longer has is removed (nothing else
there is touched, `resources/petz/voice/` included), so it is for the first import and for re-imports, not for
day-to-day use.

## Top level

| Folder | Contents | Installation path |
| --- | --- | --- |
| `program/` | Resources of `Petz 5.exe`: dialogs, menus, strings, cursors, icons, bitmaps, palettes, state-name tables; `tables/` holds its script-command descriptors and texture shade tables as JSON | `Petz 5.exe` |
| `common/` | Art and data the whole game shares: sprites, textures, animations, scripts, the Case, the mouse and the mini-games | `Resource/Petz 5 Rez.dll` |
| `species/catz/`, `species/dogz/` | What every cat or dog breed shares: animations, behaviour scripts, base looks | `Resource/Catz 5 Rez.dll`, `Resource/Dogz 5 Rez.dll` |
| `breeds/catz/<breed>/`, `breeds/dogz/<breed>/` | One folder per breed | `Resource/Catz/*.cat`, `Resource/Dogz/*.dog` |
| `breeds/pigz/Pig/`, `breeds/bunnyz/Bunny/` | The pig and the bunny: original modules of the Dogz and Catz engines that the port makes adoptable | `Resource/Dogz/Pig.dog`, `Resource/Catz/Bunny.cat` |
| `species/horsez/`, `sounds/horsez/`, `breeds/horsez/Mustang/` | Port-added Horsez (`.horse`) animations, binary script, master definition, CC0 equine sounds and lossless JXL textures/palettes for `Mustang.horse` (see [Horses](../petz/pets/horses.md)) | port addition |
| `sounds/common/`, `sounds/catz/`, `sounds/dogz/` | The three sound libraries | `Resource/Petz 5 Snd.dll`, `Resource/Catz 5 Snd.dll`, `Resource/Dogz 5 Snd.dll` |
| `sounds/editor/` | The Playscene Editor's loose sounds | `Resource/Playscene Editor/*.wav` |
| `sounds/bunnyz/` | The bunny's own sounds: the project's CC0 rabbit clips and their `LICENSE.md` | port addition |
| `intro/` | The intro sequence | `Resource/Intro Retail.dll` |
| `rooms/<room>/` | The fifteen rooms | `Resource/Area/*.env` |
| `editor/` | The Playscene Editor's area | `Resource/Area/Editor.env` |
| `toys/<toy>/` | Toys, including the twelve legacy ones | `Resource/Toyz/*.toy` |
| `clothes/<garment>/` | Clothes, including the nine legacy ones | `Resource/Clothes/*.clo` |
| `textures/` | Loose textures of the legacy Elf and Winter garments | `Resource/Downloaded_Textures/*.bmp` |
| `songs/` | Music box songs | `Resource/Songz/*.wav` |
| `wallpaper/` | Wallpapers | `Resource/Wallpaper/*.bmp` |
| `skins/` | The Case skin | `Skinz/Default.bmp` |
| `help/` | The WinHelp file and its contents file; `pictures/`, the help's four pictures (`bm0.jxl` to `bm3.jxl`) | `Petz5.hlp`, `Petz5.cnt` |
| `text/` | Splash quotes and the translation kit | `Resource/*.txt` |
| `links/` | The Online menu's internet shortcuts | `Resource/Online/*.url` |
| `fonts/` | The project's converted fonts, one file per font | port addition |
| `breeds/pigz/restored-rows.json`, `breeds/bunnyz/restored-rows.json`, each with a `restored-rows/` folder | The Petz 4 rows the project restored to the pig and to the bunny, one file per species; their bitmaps (`1050.jxl` for each, `COTTONGREY.jxl` for the bunny) | port addition |
| `voice/` | The speech engines and models for voice commands (Vosk and the pronouncing dictionary tracked; the optional Moonshine engine fetched); not part of the index | project files |

The mini-games' art and data are resources of `Petz 5 Rez.dll`, so they are in `common/`.
`README.md` explains the layout in a few lines. `index.json` lists every module folder and plain file with
its installation path and origin (`installation`, `legacy download` or `port addition`), every module file
with its kind, resources, label, size and SHA-256, the font files, the provenance the source manifest
keeps and the colour tables of the pictures (`pictures`); `index.md` shows the same as tables. Extract writes
both. The installation path of every module is also in its `module.json`, so nothing depends on folder names.

### Species folders

Every species has the same three folders, named after it: `species/<name>/` (what its breeds share),
`sounds/<name>/` (its sounds) and `breeds/<name>/<breed>/` (one module folder per breed file). One table places
them, `SPECIES` in `tools/petz/assets/tree.py`, with one row per species: the
installation folder of its breed files and their ending, its shared module and its sound library when it has them,
its breed files when the installation keeps them in another species' folder, and the project's folder of loose
sounds of its own. No file is placed by a rule that names it outside that table.

| Species | Breed files in the installation | `species/<name>/` | `sounds/<name>/` |
| --- | --- | --- | --- |
| `catz` | `Resource/Catz/*.cat` | `Catz 5 Rez.dll` | `Catz 5 Snd.dll` |
| `dogz` | `Resource/Dogz/*.dog` | `Dogz 5 Rez.dll` | `Dogz 5 Snd.dll` |
| `pigz` | `Resource/Dogz/Pig.dog` | none: the pig is a breed file of the Dogz engine and uses its two libraries | none |
| `bunnyz` | `Resource/Catz/Bunny.cat` | none: the bunny is a breed file of the Catz engine | the project's 25 rabbit clips and their notice |

A species added later is one row of the table and its folders. This is the stored tree only: the built
installation keeps the original program's paths, which the server and the browser read. The game's code has a
species table of its own for its run-time folders ([below](#the-games-species-table)); the game's lists of the
original program's two engines (`Resource/Catz`, `Resource/Dogz`, the two `Rez` and `Snd` libraries) are made from
neither.

#### The game's species table

The game's code names the species in one table: `PETZ_SPECIES` in
`web/petz/species.js`, with the server's copy `SPECIES` in `server/petz/species.py`. Until then each list named
the four species one by one. `tests/petz/test_species_table.py` holds the two copies and the asset tool's `SPECIES`
to the same species in the same order (the asset tool's installation folder and ending are those of the row's
engine, and its `breeds` the row's breed).

| `key` | `folder` | `extension` | `animal` | `engine` | `breed` |
| --- | --- | --- | --- | --- | --- |
| `catz` | `Catz` | `.cat` | `cat` | `cat` | |
| `dogz` | `Dogz` | `.dog` | `dog` | `dog` | |
| `pigz` | `Pigz` | `.pig` | `pig` | `dog` | `Pig` |
| `bunnyz` | `Bunnyz` | `.bunny` | `bunny` | `cat` | `Bunny` |

- `key`: the species' name: its Local Files folder and its asset folders (`species/<key>`, `sounds/<key>`,
  `breeds/<key>`).
- `folder`, `extension`: its run-time folder `\Resource\<folder>` and the ending of its breed files there.
- `animal`: what one pet of it is in the port's own code and text keys (`localFiles.unsupported.breed-<animal>`,
  the pig's and the bunny's switch).
- `engine`: the engine of the original program its breeds run on. The original has two, the cat's and the dog's
  (number 0 and 1: LoadInfo `+310`, `DownloadInfo::LoadAll`'s ELoadType); a species whose animal is its engine is
  that engine's own. Ported routines that test "cat or dog" test the engine and are not made from the table.
- `breed`: only for a species the original keeps as one hidden breed file in its engine's folder
  (`Resource\Dogz\Pig.dog`, `Resource\Catz\Bunny.cat`): that breed's name. While its animal is on, the file is
  `\Resource\<folder>\<breed><extension>` (`Pigz\Pig.pig`, `Bunnyz\Bunny.bunny`); `PETZ_HOSTED_SPECIES` gives both
  paths.

Read from the table: the folders and endings a shared or imported pet's breed path may have
(`server/petz/pet_file.py`, `browser-rehoming-pet-file.js`), the animal a pet file is (`browser-local-pet-files.js`),
the species' rows of the Local Files folders, the kinds a breed folder takes and the endings refused as another
species' breed (`browser-local-files-types.js`), where the window finds the pig and the bunny while they are off and
which folders' boxes say "breed" (`browser-local-files-panel.js`), the folders whose switched-off files are breeds
(`native-content-switch.js`), the two files that move and their animals (`native-pigs-bunnies.js`) and the scan of
each such species' folder after its engine's (`native-runtime-initialization.js`, `4bbb70`). The order of the rows
is the order of the Local Files folders; the breed catalog scans the dog engine's folders first, as the original
does.

Not read from the table, because each is the original program's rule for its two engines or one feature's own
record: the engine libraries and the two installation folders (`server/petz/assets.py`,
`native_application_resources.py`, `native_texture_resources.py`), the breed files a player may add, which are
modules of the two engines (`custom-breed-file.js`, and the `.cat`/`.dog` tests and `catz`/`dogz` folders of the
Local Files store, window and backup that hand files to it), the ported routines that rebuild a breed path from a
species number (`native-pet-registry-offspring.js`, `native-import-legacy-petz.js`, the dependent newborn's path in
`browser-rehoming-pet-file.js`), the pinned restored rows (`server/petz/native_restored_breed_rows.py`), the code
that knows the pig's and the bunny's own classes by `Pig.dog` and `Bunny.cat` (`native-breed-*.js`), and the
switch itself, whose value is `{pig, bunny}` (`native-pigs-bunnies.js`, the settings and the cheat and Local Files
messages).

To add a species:

1. A row in `web/petz/species.js`, the same row in `server/petz/species.py` and a row in `SPECIES` of
   `tools/petz/assets/tree.py`; `tests/petz/test_species_table.py` says when they differ.
2. Its asset folders (`breeds/<key>/<breed>/`, and `species/<key>/` and `sounds/<key>/` when it has files of its
   own), by an extract.
3. Engine-side code: a species rides on the cat or the dog engine, so what the original does per breed class
   (construction, sounds, mating, life-stage names, the icon) needs its code as the pig and the bunny have theirs,
   and a switch of its own if it is to be optional (`native-pigs-bunnies.js` knows two animals).
4. Text: `localFiles.folder.<key>`, `localFiles.unsupported.breed-<animal>` and the messages of its switch in
   `web/content/ui-en.json`, and a player changelog line.

A species also owns the rows the project restored to it (no folder or file named after
an older game): `breeds/<name>/restored-rows.json` with its bitmaps in `breeds/<name>/restored-rows/`, built as
`restored-breed-rows/<name>.json` among the game's files (`server/petz/native_restored_breed_rows.py`). The pig has
two rows (its life-stage names and its icon, RT_BITMAP 1050) and the bunny three (the same two and its texture
COTTONGREY). The two icons are equal bytes, so `1050.jxl` is stored once in each species' folder. Before the split
the five rows were one file, `breeds/petz4-breed-resources.json` (SHA-256 `e646...13b3`); the split changed that
file's own record into two (2,543 and 5,625 bytes) and nothing else: every row keeps its fields, so the packets and
the application bundle that carry them are the same bytes.

Files the game writes while it runs (`Resource/Keys/*.lkv`) and the installer, DirectX, manual, Publisher and
PetzPlayer files are not game assets and are not in the tree.

## Module folders

Every PE module becomes a folder named after its installation file without the extension. For rooms, toys
and clothes that is the module's own display name (its string 1000 and LoadInfo record agree with the file
name for every such module of the installation); for breeds it is the breed name. Names stay as the game spells
them, for example `clothes/Coyboy Hat/`.

Six bitmaps of `program/` are also shown by Oddballz, the second game (the Photo window's camera
picture and the Postcards pictures are shared; "Move to shared folder"): `program/bitmaps/234.jxl`, `233.jxl`,
`230.jxl`, `229.jxl`, `227.jxl` and `228.jxl`. They are still the program's files, under those module paths in
`module.json` and `index.json`, but the files themselves are kept once outside this tree, in
`resources/shared/photo/<number>.jxl` (`tools/petz/assets/tree.py` `OUTSIDE`: module path to the place, relative to
the tree). The records name the place with the fields the tree already has for a file stored elsewhere:
`program/module.json` maps `bitmaps/227.jxl` to `../shared/photo/227.jxl` under `shared`, and the file's `index.json`
row has `storedAt` (see [Duplicates](#duplicates)). Every command reads and writes a module file where those
records say (`tools/petz/assets/build.py` `place`): extract writes the six there and nothing under
`program/bitmaps/` for them, the build and verify rebuild the program's resources from them, accept takes
`resources/shared/photo/227.jxl` (or a BMP saved beside it) as that program file, and the tree signature that makes
the server build again covers them. Beside the files the tool writes `resources/shared/photo/index.json`
(`petz-outside-files-v1`): for each file its module, module path, resource type, name, language, size and SHA-256, and
the full recipe of its picture. It is what a reader without this tree needs, the Oddballz bundle tool
(`tools/oddballz/assets/bundle.py` `PHOTO_PICTURES`;
[Postcards and the pictures both games share](../oddballz/camera-and-pop-box.md#postcards-and-the-pictures-both-games-share)); it is written by extract and accept, never by
hand, and a test compares it with `module.json` (`tests/petz/test_assets_pipeline.py` `OutsideFileTests`). A checkout
that builds this tree needs `resources/shared` too. `extract --out DIR` writes these files to `DIR/../shared/photo/`.

`python -m tools.petz.assets extract` alone is not a fixed point of the tracked tree: it does not store the help's four
pictures (`help/pictures/bm0.jxl` to `bm3.jxl`) and removes them with their row's `pictures`; `python -m
tools.petz.assets pictures` after it stores them again, and the two together give the tracked tree back file for file
(compared on a scratch copy: 11,907 tracked files, none missing, none different).

A module folder contains `module.json`, a `pe/` folder and one folder (or one `<kind>.json`) per kind of
asset. `pe/` holds the parts that are not assets, as opaque files named for what they are: `headers.bin`
(everything before the first section), one file per section by its name (`.text.bin`, `.rdata.bin`,
`.data.bin`, `.reloc.bin`) and `debug.bin` (the COFF symbols and PDB reference the linker appended after the
last section; every module of the game except the legacy ones has it). This is the only place opaque binaries
live.

`program/` has no `pe/`: the project keeps no executable code of `Petz 5.exe`. Its resources and the two
data tables in `program/tables/` are what the runtime's packets need; the executable itself is never rebuilt.

### `module.json`

```json
{
  "format": "petz-module-v1",
  "install": "Resource/Clothes/Antlers.clo",
  "origin": "installation",
  "size": 77958,
  "sha256": "...",
  "manifest": {"source": "Resource/Clothes/Antlers.clo"},
  "pe": {
    "headers": "pe/headers.bin",
    "sections": [
      {"name": ".text", "offset": 4096, "size": 4096, "file": "pe/.text.bin"},
      {"name": ".rsrc", "offset": 20480, "size": 12288, "resources": true}
    ],
    "debug": {"offset": 36864, "file": "pe/debug.bin"},
    "resources": {"rva": 20480, "size": 9000},
    "sha256": {"pe/headers.bin": "...", "pe/.text.bin": "..."}
  },
  "shared": {"pe/.text.bin": "clothes/Admiral Hat SouthHost/pe/.text.bin"},
  "entries": [
    {"type": "CLZ", "name": "CLOT_HATANTLERS", "language": 1033, "codepage": 0, "rva": 21280, "size": 4202,
     "sha256": "...", "kind": "lnz", "file": "lnz/CLOT_HATANTLERS.clz"}
  ]
}
```

- `origin` is `installation` when the bytes came from the Petz 5 installation, `legacy download` for the
  legacy toys, clothes and textures and `port addition` for the project's own files; `manifest` is the record
  the source manifest keeps for the file (for legacy modules also their `provenance`, `compatibility` and
  `loadIdentity`).
- `type` and `name` are numbers for numeric ids and strings for names, exactly as in the PE resource directory
  (`2` is RT_BITMAP, `"WAV"` a named type); `language` is the LANGID (1033 for every resource of the game).
  `kind` is the kind that wrote the entry's file and reads it back; `note` (when present) is that kind's record.
  `picture` (when present) is the recipe that rebuilds the bitmap a `.jxl` file stands for ([Pictures](#pictures));
  the entry's `size` and `sha256` stay the resource's.
- `entries` are in resource-directory order. The build regenerates the resource section with the MSVC
  (cvtres) layout that every module of the game uses: directory tables breadth first, then the data entries,
  then the name strings in first-use order (by data address), then each resource's bytes at its `rva`.
  `resources.patch` lists the bytes this layout does not reproduce as `[offset in the section, hex]`: three
  legacy modules have one nonzero padding byte each.
- `gaps` (when present) holds bytes between sections; `shared` maps a path of this module to an identical file
  stored by an earlier module (see Duplicates).
- `program/module.json` has `"pe": null` and `tables`: each table's file, its place in `Petz 5.exe`
  (`offset`, and `rva` for the texture tables), size and SHA-256.

## Kinds

A kind converts one family of resources to files and back: `tools/petz/assets/kinds/<name>.py`, listed in
`KIND_MODULES` of `tools/petz/assets/kinds/__init__.py`, with

- `KIND`: the plain-word folder it writes in a module folder (or the file `KIND.json`); nothing outside it.
- `TYPES`: the resource types it claims, numbers or names. A type claimed twice, or a folder used twice, is an
  error.
- `to_files(entries)`: returns `{module-relative path: bytes}`; sets `entry.file` on every entry and may set
  `entry.note` (JSON values, saved in `module.json`).
- `from_files(files, entries)`: returns `{entry: resource bytes}`, the exact inverse, from the kind's files.
- A kind writes and reads Windows bitmaps as `.bmp` bytes. The pipeline stores each such file as `<stem>.jxl`
  and hands `from_files` the rebuilt bitmap under that name ([Pictures](#pictures)); no kind knows JPEG XL.
- `prepare(entries)` (optional): called once by extract with every entry of every module, for names that
  another module's lists give (sounds use the game's sound lists). The build never calls it.
- `README` (optional): a few lines on the format, copied into `resources/petz/README.md`.

`Entry` carries `type`, `name`, `language`, `codepage`, `data` (only in `to_files`), `file`, `note`, `module`
(tree path), `install` (installation path), `size`, `sha256`, `rva` (the pipeline's) and `module_entries` (every
entry of the same module). Types no kind claims go to the raw fallback `data/<TYPE>/<name>.bin` (`data/WAV/`,
`data/RT_RCDATA/`), so the pipeline works with any subset of kinds; every type of the game is claimed. The
build reads each entry back with the kind recorded in `module.json` and checks every resource against its size
and SHA-256; a newly registered kind takes effect at the next extract.

Every kind round-trips exactly: resource bytes, to file, to the same bytes. When a readable format cannot carry
a resource exactly, that resource keeps its bytes as `<stem>.raw` next to a readable copy and its note says why;
original data is never corrected. No resource of the game needs a raw copy. `tools.petz.assets.kinds.roundtrip(kind,
entries)` runs a kind both ways as the pipeline does; `tests/petz/test_assets_<kind>.py` runs it over every module of
the installation (`PETZ_GAME_DIR`, skipped without it) and the legacy modules.

### Pictures

| Folder | Types | Files | Conversion |
| --- | --- | --- | --- |
| `bitmaps/` | RT_BITMAP (2), BMP | `<id>[ <caption>].jxl`, `<NAME>.jxl` | Each is a .bmp file stored as a JPEG XL picture (below). An RT_BITMAP resource is a packed DIB: its .bmp adds the 14-byte BITMAPFILEHEADER, which the build takes off again. A BMP resource already is a .bmp file. |
| `icons/` | RT_GROUP_ICON (14) + RT_ICON (3) | `<id>[ <caption>].ico` | One .ico per group: the group's directory with file offsets instead of resource ids, then the RT_ICON images unchanged. The group's note keeps the image ids. |
| `cursors/` | RT_GROUP_CURSOR (12) + RT_CURSOR (1) | `<id>.cur` | One .cur per group: each RT_CURSOR's hotspot moves into the directory entry, its bitmap follows unchanged; the group entry comes back from the bitmap header. |
| `palettes/` | ACT | `<NAME>.json` | Adobe colour tables (`reframed-act-palette-v1`, [`palettes.py`](../../tools/petz/assets/kinds/palettes.py)): 256 `#rrggbb` strings in palette order, plus `colorCount` and `transparentIndex` for 772-byte tables. |
| `sprites/` | SPR | `<NAME>.spr` (+ `<NAME>.preview.png`, not tracked) | The .spr is the source, byte for byte. The preview is a contact sheet (one row per sequence; all frames up to one megapixel, else the first frame of each sequence; 8-bit frames in the game palette) and is never read back. |
| `filmstrips/` | FLH + FLM (legacy toys and clothes) | `<NAME>.json` + `<NAME>.jxl` | The FLH frame table is stored as structured JSON (`reframed-flh-v1`, [`filmstrips.py`](../../tools/petz/assets/kinds/filmstrips.py)) with `headerWords` and per-frame `name`, `bounds`, `origin`, `flags` and `offset`. The FLM frames become an 8-bit sheet in the game palette, distinct frames stacked top to bottom with their padded rows, stored as a JPEG XL picture (below). The build reconstructs the binary FLH and cuts the sheet back into FLM. |

- **Bitmaps are stored as JPEG XL.** Every Windows bitmap of the tree, 441 files (314 in `bitmaps/`, 60 filmstrip
  sheets, 61 wallpapers, the five legacy textures and the Case skin), is a `<stem>.jxl` file: a lossless picture
  of the bitmap's pixels that image viewers and paint programs open, a palette bitmap as its palette colours. The
  game's code reads Windows bitmaps, so the record that describes the file also holds a recipe, `picture`, with
  everything else of the bitmap: its headers, padding and trailing bytes, which palette entry a repeated colour
  stands for, and the bitmap's size and SHA-256. The record is the resource's row in `module.json` or, for a plain
  file, its row in `index.json` (`files`), whose `size`, `sha256` and `target` stay the bitmap's. The colour table
  of a palette bitmap is not in its recipe: `index.json` keeps each different table once (`pictures.palettes`, 25
  tables for 379 palette bitmaps) under a key the recipe names (`palette`). The build rebuilds every bitmap with
  the game's own decoder, checks it against the recipe's SHA-256 and then against the resource's or file's record,
  before it is used. Format, encoder and measurements: [JPEG XL pictures](jpeg-xl-pictures.md#the-asset-tree).
  A bitmap the recipe cannot describe (run-length coding, 16 or 32 bits, more than 4,194,304 pixels) would stay a
  `.bmp` file; the game has none. The Kitchen's room icon and its day picture in `rooms/Kitchen/module.json`:

  ```json
  {"type": "BMP", "name": "ICON_KITCHEN", "language": 1033, "codepage": 0, "rva": 42368, "size": 1776,
   "sha256": "4d8c...", "kind": "bitmaps", "file": "bitmaps/ICON_KITCHEN.jxl",
   "picture": {"sha256": "4d8c...", "size": 1776, "width": 25, "height": 25, "bits": 8,
               "head": "424df006...ff000000", "palette": "72747ae474b7", "tail": "0000"}},
  {"type": "BMP", "name": "KITCHEN", "language": 1033, "codepage": 0, "rva": 44144, "size": 2359352,
   "sha256": "8b0b...", "kind": "bitmaps", "file": "bitmaps/KITCHEN.jxl",
   "picture": {"sha256": "8b0b...", "size": 2359352, "width": 1024, "height": 768, "bits": 24,
               "head": "424d3800...00000000", "tail": "0000"}}
  ```
- Every picture resource of the game converts this way: none is kept raw. A resource that could not (a bitmap
  without a Windows bitmap header, an icon group whose sizes do not match its images, frames their table does not
  cover) would keep its bytes as `<stem>.raw` (`<id>.group.raw` / `<id>.image.raw` for icon and cursor groups
  and images) with `note.raw` saying why.
- SPR frames are drawn the way the game's frame routine (`FUN_0043a970`, called by
  `Petz5Filmstrip::DrawFilmstripImage`) reads them: encoding 1 = 8-bit palette indices with transparent runs,
  2 = 24-bit colours with transparent runs, 3 = 24-bit colours at 1/3, 2/3 or full opacity, 4 = 8-bit with index
  253 transparent, 5 = empty frame. No standard image format keeps their run coding, shared frames and unused
  bytes byte for byte, which is why the .spr stays the source.
- Sprite previews (`*.preview.png`, about 27 MB) are made for viewing only: extract writes them and
  `python -m tools.petz.assets previews` writes them again in a fresh checkout. Git does not track them, they are not in
  the Docker build context, and the build never reads them.
- The game palette is `\Art\palette.bmp`, the BMP resource PALETTE of `Petz 5.exe`
  (`program/bitmaps/PALETTE.jxl`; `XAbstractDraw::CreatePetzPalette` loads it for every 8-bit sprite). The
  `prepare` hook of sprites and filmstrips takes it from the extract's entries; it changes how previews and
  sheets look, never the rebuilt bytes.
- Labels (`note.label`, and in the file name of numeric ids): an RT_BITMAP or icon group shown by exactly one
  dialog (a Static control with SS_BITMAP/SS_ICON and the picture's id) gets that dialog's caption; a sprite or
  filmstrip named by a LoadInfo record (RCDATA 1003, sprite class `Sprite_<NAME>`) gets the item's display name
  (`TREA_H1` is "Candy Heart"). Cursors keep their ids.
- Loose pictures (wallpapers, the Case skin, the legacy textures) are standard .bmp files in the installation
  and are stored the same way, as `<name>.jxl` with the recipe in their `index.json` row.
- Two plain files carry pictures inside them; the tree keeps each of those as a picture of its own, recorded under
  `pictures` in the file's `index.json` row (`{"name", "file", "size", "sha256", "picture"}`, size and SHA-256 of
  the bitmap). The help converter (`server/shared/help_resources.py`) makes four BMPs of `Petz5.hlp`'s pictures:
  they are `help/pictures/bm0.jxl` to `bm3.jxl`, and the build sends the help viewer these pictures, never the BMPs
  ([shipped pictures](jpeg-xl-pictures.md#shipped-pictures)). The restored rows (`breeds/<species>/restored-rows.json`)
  carry RT_BITMAP 1050 (a packed DIB, the same for the pig and the bunny) and the bunny's BMP COTTONGREY: they are
  `breeds/<species>/restored-rows/1050.jxl` and the bunny's `COTTONGREY.jxl`, and the file in the tree leaves those rows' `encoded` out;
  the build puts the rebuilt bitmaps back and checks the whole file against its row's size and SHA-256.
  `python -m tools.petz.assets pictures` stores either kind the tree does not hold yet; extract stores the Petz 4 file this
  way. With them the tree holds 447 `.jxl` files.
- Icons, cursors and sprites stay in their own formats (`.ico`, `.cur`, `.spr`).

### Sounds

Every WAV resource of the game is a RIFF/WAVE file: IMA ADPCM (3,046), Microsoft ADPCM (660) or 8/16-bit PCM
(596, 13 of them stereo), almost all at 22,050 Hz. Each is stored as `sounds/<NAME>.wav`. Of the installation's
4,302 WAV resources, 1,589 are valid RIFF/WAVE files and are stored unchanged. The other 2,713 carry header
defects left by the tool that packed the modules: 2,681 have a RIFF size 7 or 8 bytes too large (the file length
instead of the length minus 8); in 2,463 of those, IMA ADPCM sounds, the data size also counts only the sample
nibbles (`fact // 2`), so the block headers and the last part of the audio lie outside the data chunk. The other
32 end in an odd-sized chunk without its pad byte. Their `.wav` has the sizes corrected (and the pad byte
added); the audio bytes are untouched. The entry's `note.shipped` keeps the values the file replaced
(`riffSize`, `dataSize`, `padAdded`) and the build writes them back; `note.wavSha256` identifies the stored
file. A resource this could not express would keep its bytes as `<NAME>.raw` next to a decoded
`<NAME>.preview.wav`; none of the game's needs it.

**PCM sounds are FLAC files** (`tools/petz/assets/sounds_flac.py`, the counterpart of
`pictures.py`). An uncompressed sound, a module's `sounds/<NAME>.wav` or a loose `.wav` file, is stored as
`<NAME>.flac`: a standard FLAC file of its samples that any audio player or editor opens, written by the reference
encoder (`flac -8 --no-padding --no-seektable`, FLAC 1.5.0), and a recipe that rebuilds the `.wav` file's exact
bytes. ADPCM sounds stay `.wav` files, untouched: they are already 4 bits a sample and cannot be re-coded exactly.

- **The recipe** is the value `sound` in the resource's row of `module.json` or, for a loose file, in its row of
  `index.json` `files`: the `petz-sound-flac-v1` recipe of `web/shared/browser-sound-flac.js`
  ([Converted formats](converted-formats.md)) without `format`, which `index.json` states once (`sounds.format`):
  `sha256` and `size` of the `.wav` file, `head` (hex of every byte before the first sample) and, when there are
  any, `tail` (hex of the bytes after the last whole sample frame).
- **What the records keep.** The module row keeps the resource's size and SHA-256 and the loose file's row the
  `.wav` file's (`target` still names `.wav`: the game asks for the same names and gets the same bytes); the
  `assets` row describes the stored `.flac` (path, size, SHA-256), as a picture's does; `sounds.json` names the
  `.flac`. Equal sounds are equal files (`sameAs`).
- **Order with the header corrections.** The recipe rebuilds the tree's corrected `.wav` (its SHA-256 is
  `note.wavSha256`); the kind then writes the shipped header values back (`note.shipped`) exactly as before, and
  the build checks the result against the resource's recorded size and SHA-256. Nine PCM resources carry such a
  note (RIFF size and a missing pad byte).
- **Which sounds.** A `.wav` the packer takes (PCM of 8 or 16 bits, one or two channels) whose stream rebuilds it
  exactly and is smaller than the file. Any other stays a `.wav` file, and `extract` and `add` follow the same
  rule, so a new extract gives the same tree.
- **Decoder.** The build, `verify` and every other reader rebuild the `.wav` files with the project's own decoder
  through Node (`tools/petz/sound_flac.mjs`, which imports `web/shared/browser-sound-flac.js`); each is checked
  against its recipe's SHA-256 by the unpacker and then against its record by the build. A build needs Node.js and
  no other tool; there is no FLAC code in Python.
- **Encoder.** The reference `flac` program is a development tool on the machine that extracts, converts or
  accepts (`PETZ_FLAC_TOOLS` or `--flac-tools DIR` names its folder;
  [Browser dependencies](../setup/browser-dependencies.md)); the repository does not hold it and no build or CI job runs
  it. Each stream is unpacked by the project's decoder and compared with the `.wav` before anything is written.
  Without it nothing is stored: extract, `sounds`, `accept` of a sound and adding a legacy download with PCM
  sounds stop and say how to name the folder. The project's own encoder packs only for a test that asks for it
  (`PETZ_FLAC_ENCODER=own`).
- **Converting a tree.** `python -m tools.petz.assets sounds [--dry-run] [--flac-tools DIR]` stores every PCM `.wav`
  the tree still holds as its `.flac` and recipe and removes the `.wav`; a sound whose stream is not smaller or does
  not rebuild it stays and is listed. `--dry-run` encodes and checks everything and prints the totals without
  writing. A second run converts nothing; an interrupted run is finished by running it again (a `.wav` left beside
  the `.flac` that rebuilds exactly it is removed).
- **The bundle** ships the tree's stream for such a sound ([Converted formats](converted-formats.md)).

Measured before the conversion: 4,449 `.wav` files in the tree, 693 of them PCM that the packer takes
(621 in modules, 72 loose; 55,272,551 bytes), 518 different ones (45.10 MB), whose reference streams are 21.83 MB
together and each rebuild their `.wav` with the project's decoder (`tools/petz/sound_flac_reference.mjs`); 3,756
are ADPCM.

Checked over the installation: every `.wav` is a valid RIFF/WAVE file; Windows' own RIFF reader (mmio) finds
its fmt and data chunks, and Windows' ACM codecs decode the IMA and Microsoft ADPCM data to the same samples
`server.petz.audio.decode_wave` makes from the shipped bytes (ACM leaves out a final partial IMA block, as it does for
every IMA file); Python's `wave` module reads the PCM ones to the same samples. Browsers' built-in players decode
only PCM; the generated `audio/` conversion serves those.

Labels and folders come from the game's sound lists: the TXT resources that start with `Sounds root path=`.
Their zero-based rows are the sound ids scripts play, and the game finds a row's sound by its file stem. A
sound's label is its spelling in the first list that names it (`CaseButt01` for `CASEBUTT01`). The three sound
libraries have no list of their own; their sounds are grouped in sub-folders named after the original folders of
the lists that name them: `sounds/common/sounds/` (the global set) with `case/`, `door/`, `kennel/` and
`minigames/`; `sounds/catz/sounds/` `all/`, `kitten/`, `mouse/`; `sounds/dogz/sounds/` `all/`, `high/`, `low/`,
`med/`, `puppy/`. Rooms, toys and breeds keep their sounds in one folder. `sounds.json` in each module folder
lists every sound on one line: file, label, format, and the list rows that name it (list module, list, ids).
Clothes have no sounds (their lists say `NONE`).

The loose sounds (`songs/`, `sounds/editor/`, `sounds/bunnyz/`) are plain files: the PCM ones `.flac` files whose
recipe rebuilds the shipped `.wav` byte for byte (header quirks included, in the recipe's `head` and `tail`), the
others `.wav` files kept as shipped. Nine of
the installation's loose 8-bit PCM files have header quirks every player accepts: Calypso (both copies), Dance
and Spy count no pad byte in the RIFF size; Country, Lullaby, Rap, Ocean3 and Ocean5 end in an odd data chunk
without its pad byte.

### Text and data

| Folder or file | Types | Stored as |
| --- | --- | --- |
| `strings.json` | RT_STRING (6) | JSON: `{"<string id>": "text"}` |
| `dialogs/<id> <caption>.json` | RT_DIALOG (5) | JSON: every template field |
| `menus/<id>.json` | RT_MENU (4) | JSON: item tree |
| `accelerators/<id>.json` | RT_ACCELERATOR (9) | JSON: key, command id, flags |
| `version.json` | RT_VERSION (16) | JSON: fixed info, version strings |
| `load info.json` | RT_RCDATA (10) 1003 | JSON: the module's LoadInfo records |
| `state names/<id>.json` | STBL | JSON: names in state order |
| `surface maps/<NAME>.json` | SRF | JSON: material grid, horizons |
| `scripts/<NAME>.json` | SCP | JSON: `reframed-scp-v1` action table and tokenized script pool ([`scripts.py`](../../tools/petz/assets/kinds/scripts.py)) |
| `text/<NAME>.txt`, `.log`, `.out` | TXT, LOG, OUT | the resource bytes |
| `lnz/<NAME>.lnz`, `.clz` | LNZ, CLZ | the resource bytes |
| `animations/<NAME>.bhd`, `.bdt` | BHD, BDT | the resource bytes |

The game looks its own named resources up as files called `NAME.TYPE` (`XMemory::XFindNamedResource` splits off
the extension as the resource type), so the byte-for-byte kinds store each resource under that name:
`CATMASTER.lnz`, `CAT.bhd` with its frame files `CAT0.bdt`, `CAT1.bdt`, ..., `SOUNDS_AREA_CIRCUS.txt`. Every
shipped TXT, LOG, OUT, LNZ and CLZ resource is plain ASCII text with CR LF line endings; the files keep every
byte. TXT resources are the behaviour event tables (`BEVENT_*`), the sound lists (`SOUNDS_*` and the breeds'
`*SND` lists), the rooms' "About" texts and a few other tables; LOG resources are assertion and exception logs
left in three modules; OUT `PAL` is a text palette listing in `Petz 5.exe`. BHD/BDT (ballz animation headers and
frames, read by `XBallzData` and `server/petz/assets.py`) are binary and stay as shipped. SCP behaviour script
libraries are stored as `scripts/<NAME>.json` (`reframed-scp-v1`) across Petz, Babyz (32-bit V2.001 words) and
Oddballz (16-bit V1 words) and rebuild their original binary `SCP` bytes during asset and bundle builds, recalculating
pool word offsets automatically when script token arrays are edited.

The JSON kinds rebuild the exact resource bytes:
- `strings.json` lists every non-empty string by id (block N holds ids (N-1)*16 to N*16-1). Every string in the
  game's modules is Windows-1252 text, so the JSON text is what `LoadStringA` gives the game. A module with string
  tables in several languages would get `strings/<language>.json`; a block with fewer than 16 entries or bytes
  after them keeps that in its note. A string id without a block in the module is an error, not a silent drop.
- A dialog is decoded field by field (DIALOG or DIALOGEX): caption, position and size, styles as hex, menu,
  window class, font, and each control with its class (a predefined class by name: `Button`, `Static`, ...), text
  or resource ordinal, styles and creation data. Non-zero alignment padding (`padBefore`) and bytes after the last
  control (`trailing`) would be kept; none of the game's 88 templates has either. The caption, when there is one,
  labels the file (`129 About Petz 5.json`).
- A menu is an item tree; end-of-list and popup bits follow from the tree, the other option bits are listed by
  their resource-script names (`GRAYED`, `CHECKED`, `HELP`, ...). MENUEX templates keep type, state and help ids.
- Accelerator keys are written as in a resource script: `"^A"` for Ctrl+A (`Petz 5.exe`'s table uses only
  these), `VK_F1` for virtual keys.
- `version.json` holds VS_FIXEDFILEINFO (versions as `a.b.c.d`), the version strings and the translations.
- `load info.json` is RCDATA 1003, which `XDownload::GetDefaultLoadInfoFromDLL` reads: per item the module adds,
  its sprite class name, display name, id and LoadInfo flags (a treat box and its treat are two items).
- `state names/<id>.json` lists the state names of STBL 1000, 2000, 3000 and 4000; table 1000 ends with a line
  break after its closing NUL, kept as `trailing`.
- `surface maps/<NAME>.json` is a room's SurfaceMap: the cell size (8 pixels), the material grid as one line per
  row with one hex digit per cell (96 rows of 128 cells: a text picture of the room's surfaces), and the
  per-column `horizon` and `lowest` arrays.

Names: the kinds share helpers that give the game's own name for a module or resource
(`tools.petz.assets.kinds.strings.display_name`). A breed, toy, garment or room module names itself in string 1001
(the breed or item name, which its shipped file is named after) and string 1000 (the name in its LoadInfo
record: a breed's default pet name, otherwise the item name again); the helper accepts 1001 only when 1000
matches the LoadInfo record, so the same ids in other modules are not taken for names. A dialog's name is its
caption.

Help: `Petz5.hlp` (WinHelp) and `Petz5.cnt` stay plain files in `help/`; the help viewer's packet is built from
them, with its pictures from `help/pictures/` ([Pictures](#pictures)).

### Program tables

`program/tables/script commands.json` lists the 100 script (SCP) command descriptors of `Petz 5.exe` in opcode
order: name, argument count and argument type letters. `program/tables/texture remap.json` holds its two 10x10
texture shade tables. Both rebuild their bytes exactly (`tools/petz/assets/tables.py`).

## File names

- Named resources: `<NAME>.<ext>`, the name kept exactly; the extension is the type in lower case unless the
  file is in a standard format (`.wav`, `.flac`, `.jxl`, `.json`, `.txt`).
- Numeric ids: `<id>.<ext>`, or `<id> <label>.<ext>` when a plain-word label comes from the game's own data (a
  dialog caption, a string table, a sound list). Labels are never guessed.
- A language suffix, ` (<LANGID>)`, only when a module has the same type and name in more than one language
  (never in this game).
- Forbidden Windows characters become spaces; names are unique within a module folder, ignoring case.

## Duplicates

Every asset file is stored in its own module's folder, under the name and in the sub-folder its kind gives
it, even when another file has the same bytes: a person looking in a room, a toy or a sound group finds every
sound and picture there. `index.json` marks such a file with `sameAs` (the first file, in the order of the table
above, with the same kind and bytes); about 13 MB of the tree are such copies.

Only the opaque `pe/` parts are stored once: the resource-only modules share most of their code and data
sections. A later module's `module.json` maps its own `pe/` path to the stored copy (`shared`) and `index.json`
marks it `storedAt`. The order is the table above: program, common, species, sounds, intro, rooms, editor, toys,
clothes, breeds. Kinds never see this: `from_files` receives every file under the module's own paths.
The same two fields name the place of a module file kept outside the tree (the six pictures Petz 5 and Oddballz show,
`../shared/photo/`); such a row is not a copy of another row and takes no part in `sameAs`.

## Fonts

The three font packets the game reads (`native-fonts.json`, `native-splash-fonts.json`,
`native-application-fonts.json`) are not game resources: `server.petz.native_font_resources` makes them on Windows by
rendering the fonts the game requests. The two smaller packets hold exact copies of fonts of the application
packet, so `fonts/` stores each font once (`MS Sans Serif size 1 bold.json`, `System (stock 13).json`, ...)
with `shared tables.json` and `packets.json`; the build joins the three packets byte for byte
(`tools/petz/assets/fonts.py`).

The packets hold the glyphs of a Windows-1252 (English) system, the code page of the game's text: they record
`codePage` 1252, and glyph n of every font is the character Windows-1252 gives byte n (the five bytes it leaves
unassigned, 0x81, 0x8D, 0x8F, 0x90 and 0x9D, draw nothing and have no width). `complexBytes` lists the one byte the
browser font platform refuses in a run: 0xAD, the soft hyphen.

The fonts are the ones an English Windows selects for the game's requests:

| Request | Selected face | Kind |
| --- | --- | --- |
| `SmallFonts` (no such face is installed) | Arial | TrueType, GDI's replacement |
| `MS Sans Serif` (the game's sizes, splash -12, the More Scenes dialog font) | MS Sans Serif | raster, `sserife.fon` |
| `Times New Roman` | Times New Roman | TrueType |
| SYSTEM_FONT (stock 13) | System | raster, `vgasys.fon` |
| DEFAULT_GUI_FONT (stock 17, measurement only) | MS Shell Dlg (Microsoft Sans Serif) | TrueType |

The raster files hold fewer characters than the TrueType fonts. MS Sans Serif has the euro sign, the two single
curly quotes and all of 0xA0-0xFF (every accented letter of Western European languages); for the other 24 assigned
bytes of 0x80-0x9F (double curly quotes, ellipsis, dashes, bullet, trade mark, S and Z with caron, OE, Y with
diaeresis) it draws its default glyph, a narrow bar. System has only the two single quotes there. This is what an
English Windows draws with these fonts; Arial and Times New Roman have all 27.

The converter (`server.petz.native_font_resources`, Windows GDI) does not depend on the converting machine's ANSI code
page. It selects every font through its LOGFONT with ANSI_CHARSET (the game's own request, or the LOGFONT of the
stock object or of USER32's dialog font with that charset) and requires the device context to report ANSI_CHARSET;
it draws byte n as its Windows-1252 character through the Unicode calls and checks that the ANSI calls give the
same pixels and, for printing bytes, the same advance. The advance kept is the ANSI call's, which the game makes
(for control bytes the two calls differ). A Windows of another locale registers other files for the raster faces:
a Hebrew system has `FontSubstitutes` "MS Sans Serif,0" = "MS Sans Serif,177" with `SSEE1255.FON`, `vgas1255.fon`
as System, and charset 177 in the stock and dialog fonts. There the converter copies the Western file of
`%WINDIR%\Fonts` to a temporary folder with its face name replaced by a private one (`Pz Sans Serif`, `Pzstem`),
loads it for its own process (`AddFontResourceEx`, `FR_PRIVATE`), selects that face and removes it afterwards;
nothing is installed. The recorded dialog LOGFONT is USER32's with lfCharSet ANSI_CHARSET.

Converting again and taking the packets into the tree (Windows; then the usual build):

```powershell
python -m server.petz.native_font_resources --full --banner --output local\fonts\native-fonts.json
python -m server.petz.native_font_resources --splash-only --output local\fonts\native-splash-fonts.json
python -m server.petz.native_font_resources --full --banner --splash --system --default-gui --goto-dialog-exe "$env:PETZ_GAME_DIR\Petz 5.exe" --output local\fonts\native-application-fonts.json
python -m tools.petz.assets fonts --packets local\fonts    # fonts/ and the index records
python -m tools.petz.assets build
```

Evidence (converted on a Windows with ANSI code page 1255):

- Every glyph of the raster fonts for bytes 0x20-0xFF (but 0x7F and the five unassigned bytes) equals the bitmap
  read straight from `sserife.fon` and `vgasys.fon` (`tests/petz/test_native_font_code_page.py` parses the files).
- No text the game ships contains a changed byte: of the 2,071 text files of the tree, only `(c)` 0xA9 (five
  times) and `(R)` 0xAE (once) are outside ASCII, and `<` and `>` occur only as the captions of two dialog buttons,
  which the browser draws. So only text a player types draws differently.
- That an English Windows replaces the unknown face `SmallFonts` by Arial is taken from this machine (where the
  replacement has ANSI_CHARSET); it was not tried on an English Windows.

## Packets made from `program/`

The nine packets of `Petz 5.exe` data (`cursor-resources.bin`, `palette-resources.bin`,
`state-name-resources.bin`, `shell-media-resources.bin`, `application-icon-resources.bin`,
`application-splash-resources.bin`, `application-ui-resources.bin`, `scp-commands.bin`, `texture-remap.bin`) are
built from recipes in `tools/petz/assets/packets.json`: each packet as literal header bytes, `program/` resources,
`program/tables/` tables and `text/` splash files, in order. Extract derives the recipes from the packets the
installation makes (`server.petz.import_assets.installation_packets`: the runtime's own extractors over `Petz 5.exe`'s
resources and tables, in memory), and the build checks every packet it makes with the runtime's own decoder
(`check_project_file`). When the code changes a packet's format, its extractor changes with it, and an extract
from the installation derives the recipes anew.

## Generated output and serving

`python -m tools.petz.assets build` writes the asset directory (`build/resources/petz/`, or `--out DIR`); Git ignores all of
it. The game's own files (the modules, the plain files and the nine packets, 597 files) are not among them: the
build makes each in memory from the tree ([The source tree read in memory](#the-source-tree-read-in-memory)),
checks it against its record (a packet, the Case skin and the Petz 4 rows also with the runtime's own decoder,
`server.petz.import_assets.check_project_file`) and makes the files below from them:

| Path | Made from |
| --- | --- |
| `help/petz5-help.json` | `help/` (the help viewer's converted packet; its pictures as JPEG XL packages from `help/pictures/`) |
| `native-fonts.json`, `native-splash-fonts.json`, `native-application-fonts.json` | `fonts/` |
| `native-application/` | the application bundle, as `python -m server.petz.native_application_bundle` makes it from the game's files |
| `voice-vocabulary.json` | the voice commands' vocabulary (the two TXT resources of `Petz 5 Rez.dll` and `Milk Bottle.toy`), as the runtime export serves it |
| `notices/bunny-sounds-LICENSE.md` | `sounds/bunnyz/LICENSE.md`, the bunny recordings' notice, which the runtime export serves when the bundle carries them |
| `audio/`, `textures/` (with `--media`) | the viewer conversions |
| `voice/` | a copy of `resources/petz/voice/` (copied when changed), so the directory is complete for `python -m server.petz.runtime_assets`; the server itself reads `resources/petz/voice/` |
| `accepted-edits.json` | only when the tree records accepted edits (see Editing an asset): each edited container, file, `program/` resource, font packet and table with its original and new size and SHA-256 |
| `build.json` | format `petz-build-v2`: the SHA-256 of every file above and a signature of the tree |

The bundle keeps its SHA-256 file names: they are the content addresses the browser loader and the HTTP caches
rely on. Its resource bytes are in one byte file per module (a room, a toy, a garment, a breed, the resources taken
from one DLL), named in the manifest; see
[Native application resource bundle](../setup/assets-and-running.md#native-application-resource-bundle).

The build owns `help/`, `notices/` and `native-application/` in its asset directory: after writing each, it
removes every file there it did not make in this build (packets of an earlier bundle that the new manifest no
longer lists, files the tree no longer has, leftovers of interrupted writes) and lists them in the log and in
`build.json` (`removed`). It never removes anything else: the tree, `voice/`, the viewer's `audio/` and
`textures/`, other tools' files and the `source/` folder of the game's files that earlier builds wrote
(nothing reads it any more; delete it by hand) stay as they are. A page still loading a bundle from before the
rebuild may need a reload.

The asset directory the server, the packager, the viewer caches and the checks use (`ASSET_ROOT` in
`server/petz/asset_root.py`, re-exported by `server/petz/import_assets.py`) is `build/resources/petz/`, or `PETZ_ASSETS_DIR` when set.
The game's files come from the tree whatever the directory: `server.petz.import_assets.load_project_assets()` gives the
store over them. Checks and candidate tools that name a game file by path take it from
`tools.petz.assets.source.game_file("Resource/Toyz/Ball.toy")` (Python) or `gameFile`/`gameFiles` of
`tests/petz/game-files.mjs` (Node, through one Python process for all the files asked at once), and the bundle from
`build/resources/petz/native-application/...`.

At startup the server (re)makes its asset directory from `resources/petz/` (`tools.petz.assets.build.ensure_built`) when it
has no build record of the current format yet (a fresh clone, or a directory an earlier build wrote, whose
`build.json` is format `petz-build-v1`), or when a file the tree's `index.json` lists changed since; a start with an
unchanged tree only compares that signature. A code change to a packet or bundle layout needs an explicit build,
as the packager did before.

CI builds the tree the same way before exporting the runtime files (`game-container.yml`).

### The source tree read in memory

The game's files (the installation's tree as the runtime's readers take it: `Resource/` modules and plain files,
`Skinz/`, the help, the bunny sounds, the Petz 4 rows, the nine packets and `manifest.json`) are not kept on disk:
`tools/petz/assets/source.py` makes them from `resources/petz/` in memory. `Source(tree)` lists them by their path under
`source/` (`names()`: 597 files) and makes one when it is first read (`read`): a module put together from its parts
(its `module.json` must agree with its `index.json` row), a plain file as the tree holds it, a picture as the bitmap
its `.jxl` rebuilds (through Node, as in a build), a packet by its recipe, `manifest.json` from the records. Each is
checked against its record as the build checks it, and what was read stays in memory for the process; nothing is
stored on disk but the picture decoder's temporary files, which go when the decode ends. `store(tree)` gives a
`server.petz.assets.AssetStore` over these files (the build and `python -m server.petz.native_application_bundle` take it over the
tree they are given); `load_project_assets()` gives it over `resources/petz/` (the server and the checks), and
`game_file(name)` names one file (or folder, or with no name
the whole tree) from one `Source` the process shares, for checks and tools that read a game file by path; without
the tree it names nothing (`is_file()` is false). Its paths are `SourcePath` values, which answer the part of
`pathlib.Path` the store's readers use (`/`, `joinpath`, `name`, `stem`, `suffix`, `parent`, `glob`, `rglob`,
`iterdir`, `is_file`, `is_dir`, `exists`, `resolve`, `relative_to`, `is_relative_to`, `read_bytes`, `read_text`,
`stat().st_size`) and sort as real paths of the system sort (on Windows whatever the case), so a reader's lists keep
the order they have over a directory. A `SourcePath` names no file on disk and has no `os.fspath`: a reader that
needs a file name (`open`, `os.path`, `pathlib.Path(...)`, a library that takes a path string such as `pefile.PE`)
takes `read_bytes()` instead (`pefile.PE(data=...)`), and a tool that hands a file to another program writes a
temporary copy.

Measured on the development machine, two Node processes, while a build's `source/` was still on disk:
all 597 files identical to `build/resources/petz/source` byte for byte; 534 of them are also the installation's own files
(the other 63 are the 21 legacy downloads, five loose textures, 26 bunny-sound files, the nine packets,
the restored rows' file (now two files) and `manifest.json`). With every picture unpacked first (`pictures.warm`, 18 s) the 420
modules take 5.9 s together (median 7 ms; `Petz 5 Rez.dll` 0.31 s). Read one at a time in a fresh process, a module
without pictures takes about 10 ms, one with pictures 0.3 to 0.8 s (a Node start and its decodes), `Petz 5 Rez.dll`
1.8 s.

Measured on the same machine without that folder: a build (pictures unpacked in up to six Node processes first) makes the 597 files
in 6.3 s and the bundle's whole input (`application_startup_payload`, 45 keys) from them in 15.6 s, against 21.8 s
from the old `source/` folder; peak working set 1.9 GB. Each picture-decode run costs about 0.25 s of Node start
besides its decodes. The input of a saved-pet world (`tests/petz/native_saved_pet_world_inputs.py`, two breeds and the
mouse, as the "original" Node tests build it: 143 files, 153 pictures in 23 decode runs) takes 22.1 s against
4.6 s from the folder.

## Adding a legacy download

`python -m server.petz.additional_assets --plan <plan.json>` takes reviewed downloads (`Resource/Toyz/*.toy`,
`Resource/Clothes/*.clo`, `Resource/Downloaded_Textures/*.bmp`). Each row of the plan names the source file, its
destination, SHA-256 and provenance, and the reviewed identity conflicts, reason and effective ID when the download
collides with a module already there. The checks are those it always made, against the game's files as the tree
makes them. The asset directory must be one a build made (`build.json`, the default `build/resources/petz/`). The files
then go into the tree: `tools/petz/assets/add.py` puts each one where extract would (`toys/<toy>/`, `clothes/<garment>/`,
`textures/<file>.jxl`), with origin "legacy download", the plan's provenance, source and identity in its
`module.json` (`manifest`) or index row, and its index rows in extract's order. It then builds the directory again.
A build that fails puts the tree back and builds again. Stop the server first.

The game only uses a module its runtime inventories list (`server/petz/native_*_inventory.py` and the
`web/petz/native-*-resource-inventory.js` copies). A new download is among the game's files and in their manifest, and
becomes part of the game when that code lists it, as the 21 earlier downloads are.

`tests/petz/legacy_downloads.py` reads the record of the legacy downloads from the tree (`index.json` rows with origin
"legacy download": install path, and the imported size and SHA-256 even after an edit). The tests that check every
imported legacy toy or garment read it, not the untracked copy of the plan
(`resources/petz/imports/legacy-petz/inventory.json`).

## Editing an asset

1. Change the file in `resources/petz/` with any program: a picture (`.jxl`) in a paint program that saves JPEG XL, a
   sound in an audio editor, text and JSON in a text editor. Keep its name. A picture can also be given as a
   Windows bitmap: save the `.bmp` beside its `.jxl` with the same name (`bitmaps/KITCHEN.bmp` for
   `bitmaps/KITCHEN.jxl`) and accept the `.bmp`. Accept converts it on the spot: it stores only the `.jxl` and its
   recipe, after checking that they rebuild the bitmap exactly, and removes the `.bmp`. A FLAC sound is edited the
   same two ways: save the `.flac` from an audio editor, or save a `.wav` beside it with the same name
   (`sounds/BARK.wav` for `sounds/BARK.flac`) and accept the `.wav`.
2. `python -m tools.petz.assets accept <file> [<file> ...]`. Name every file you changed: a changed file that is not
   named stops accept. Accepting a picture needs libjxl's `cjxl` and `djxl` (`--jxl-tools DIR` or `PETZ_JXL_TOOLS`);
   without them accept stops and says so. Accepting a FLAC sound needs the reference `flac` program
   (`--flac-tools DIR` or `PETZ_FLAC_TOOLS`) in the same way.
3. `python -m tools.petz.assets build`. The server also builds at startup when the tree changed.
4. `python -m tools.petz.assets verify --game-dir <installation>`. It lists the edits and ends with `identical, except N
   accepted edits (listed)`.

To undo an edit, put the original file back (from Git, or `python -m tools.petz.assets extract`) and accept it. When every
edited file of a module is back to its original bytes, accept restores the module's original records: the module
is the original file again and `pe/edited/` is removed.

What accept checks, before it writes anything:

- The kind that wrote the file reads it back into resource bytes. The kind then writes the file again from those
  bytes and reads the same bytes back. The file is saved in the kind's own form: a picture becomes the tree's
  own stream again, `sounds.json` gets its new format line. A dialog file is renamed after its new caption, as extract would name
  it.
- Pictures: a `.jxl` that no longer rebuilds its recorded bitmap was changed. `djxl`, the exact decoder, reads
  it whatever form the paint program saved (the container format, an ICC profile, 16-bit samples, an alpha
  channel as long as every pixel is opaque): its samples as 8-bit sRGB, taken as stored when the file's colour
  space is sRGB in all but rounding and converted otherwise. They are put into the recorded bitmap's layout: the
  same headers, colour depth, colour table and trailing bytes, the header sizes following a new width or height
  (allowed, and reported). A palette picture must keep to its palette: each colour becomes the entry the recipe
  gives that colour, and a colour outside the table is refused with its position. The game's drawing code reads
  that layout, so the bitmap is then checked as before (uncompressed, 40-byte BITMAPINFOHEADER, the original's
  depth and palette size; clothing textures in `textures/` 8-bit, as the texture loader requires). The picture is
  stored again as the tree's own lossless stream with a new recipe, whatever encoder the paint program used.
  At the recorded size, row padding and the palette entries of untouched pixels are kept, so the original picture
  put back gives the original bitmap and the original records.
- Sounds must be what the game's own decoder plays (`server.petz.audio.decode_wave`: PCM, IMA or Microsoft ADPCM, mono or
  stereo, 4 to 192 kHz). A change of format is reported.
- FLAC sounds: a `.wav` saved in a `.flac` sound's place is that sound's new `.wav` file, byte for byte; it is
  stored as the `.flac` and a new recipe once they rebuild it exactly, and the `.wav` is removed (a `.wav` with no
  `.flac` of its name is refused). A `.flac` that no longer rebuilds its recorded `.wav` was changed: the project's
  decoder reads it (any FLAC file of 8 or 16 bits and one or two channels; metadata is skipped), and the sound is
  its samples in a plain `.wav` file, the 44-byte header and the samples, with a new recipe computed from that
  file. The stream is then written again by the reference encoder, so the same sound is always the same file.
  The original `.flac` put back gives the original `.wav` and the original records. A place keeps its form: a
  `.flac` stays a `.flac` whatever its size and a `.wav` stays a `.wav`; a new sound the FLAC form does not take
  (ADPCM, another depth) turns a module's place into a `.wav` and is refused for a loose file.
- Pins: when the game's code checks the original bytes of the module, resource or file, accept refuses and names
  the files that check them. Those checks are SHA-256 values in `server/petz/` or `web/`, found by `tools/petz/assets/pins.py`.
  `--force` accepts anyway, for a scratch tree; the build then stops at the first such check.
- Code and headers (`pe/`) are not assets and are refused. A table (`program/tables/`) must keep its size: the
  game reads it at a fixed place in `Petz 5.exe`.
- What an edit replaces is the module or file as its records describe it, made from the tree in memory (there is
  no built copy to compare with): a BMP saved beside its picture leaves the picture in place, so the new bitmap is
  compared with the original's depth, palette and size; a file changed in place no longer makes the original, so
  accept checks it by itself (a picture keeps its recipe's depth and palette in any case, and a change of size or
  of a sound's format is then not reported).

What accept records:

- The module is put together again by `pe.relayout`:
  - when the resource section is last, growing past the mapped image extends `SizeOfImage` to the next section-aligned boundary. The authored test grows one resource past another and checks the retained resource address, image size and trailing file bytes. [PE optional header fields](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format#optional-header-windows-specific-fields-image-only)
  - a resource that still fits before the next one stays where it is;
  - one that grew goes after the last resource, 8-byte aligned;
  - the resource section grows to the file alignment, and `.reloc` and the linker's debug data after it move. The
    section table, `SizeOfImage`, the data directories, the COFF symbol pointer and the debug directory entries
    follow them.
  - The code and data sections never move, so every table address the game's code uses stays valid.
  - The parts that change (the headers, the section that holds the debug directory) are written to `pe/edited/`;
    the original parts stay as they are.
  - With unchanged resources it gives the original module byte for byte.
- `module.json`: each changed resource's new place, size and SHA-256, the module's new size and SHA-256, and under
  `edited` its original records (size, SHA-256, pe description, entries).
- `index.json`: the new size and SHA-256 of the module and of each changed file, and `edited` with the original
  ones (and the original path of a renamed file).
- The build writes `accepted-edits.json`, which lists every edited container with its original and new size and
  SHA-256, and each resource whose offset, size or bytes changed (file offsets, as the game's inventories give
  them). It is what the game's code needs in order to follow edits (below).

What reaches the game (`python -m tools.petz.assets pins` lists it per file):

| Pinned by | Assets |
| --- | --- |
| nothing | `species/catz/`, `species/dogz/` (Catz 5 Rez.dll and Dogz 5 Rez.dll) except their strings and three textures; 60 of the 61 wallpapers (the Playpen and General Options draw them, but no code checks their bytes); 4 of the 5 legacy textures; `links/`; `text/TranslationKit*.txt`; the two `restored-rows.json` files |
| the game's code | every room, toy, garment and breed module; `common/` (Petz 5 Rez.dll); the three sound libraries; `intro/`; `editor/`; `program/`, whose resources reach the game through packets whose decoders check every resource; `songs/`; the bunny's sounds; the Case skin; the splash texts; one legacy texture |
| tests only | `help/`, `wallpaper/Autumn.jxl`, the Catz 5 Rez.dll and Dogz 5 Rez.dll containers. An edit there reaches the game, and the fidelity tests that pin them fail, as they should on an edited tree |

The proof with pictures as JPEG XL (on a scratch copy of the tree; `cjxl`/`djxl` 0.12.0):

- `rooms/Kitchen/bitmaps/KITCHEN.jxl` was replaced by a picture with a red square, saved by another encoder
  setting in the container format, and `KITCHENN.jxl` by one 128 pixels wider (1152 x 768); the first row of the
  coat texture `species/catz/bitmaps/CALI2.jxl` and of `wallpaper/Autumn.jxl` (palette pictures) was painted in a
  colour of their palette.
- accept refused the Kitchen picture and named the code that checks it; with `--force` it accepted all four
  (15 s), reported `size 1024x768 -> 1152x768`, and each file in the tree was a bare codestream of the tree's own
  form again. A pixel of a colour outside the palette (#010203) was refused with its position.
- `build --no-bundle` made the edited modules and `verify --game-dir` gave no problem and six accepted edits (two
  modules, the wallpaper, three module files); the runtime's PE reader reads a red pixel and the 1152 x 768
  picture from the built Kitchen.env.
- The original four `.jxl` files put back and accepted gave a tree identical to the one extract writes (all
  11,878 files).

The proof before that, when the tree held `.bmp` files (on a scratch copy of the tree):

- KITCHEN.bmp was edited at the same size and KITCHENN.bmp made wider (1024x768 to 1152x768, so the module grows
  from 6,809,774 to 9,463,982 bytes). BBDROP1.wav of the Beach Ball became a PCM tone, string 100 of `program/` was
  changed, and the caption of dialog 129 (About Petz 5) was changed.
- accept refused each one and named the code that checks it. With `--force` it accepted them.
- `build --no-bundle` made the edited modules, and `verify --game-dir` gave "identical, except 6 accepted edits".
  The runtime's PE reader reads the edited pictures from the built Kitchen.env.
- The full build stopped, as expected, at `server/petz/native_fixed_resources.py` ("Kitchen resource module identity
  mismatch"), and for the `program/` edits at the application UI packet decoder.
- Putting the original files back and accepting them gave a tree identical to `resources/petz/` (all 11,878 files).
- An unpinned edit (`species/catz/bitmaps/CALI2.bmp`, a coat texture) was accepted without `--force`, and the full
  build, with the application bundle, passed. The bundle the browser loads carries the edited texture. The game
  started and the Adoption Center flow adopted an Alley Cat on the main-thread and worker runtimes. Whether the
  cat's coat shows the edit was not settled: Petz 5 Rez.dll, which is pinned, keeps its own unchanged CALI2.
- The tracked tree still verifies identical.

What the game's code needs in order to follow accepted edits (after bundle v2; nothing below is done):

1. Module identity: the runtime finds its code tables by a module's whole-file SHA-256
   (`web/petz/native-alpo-sprite-tables.js`, the `NATIVE_*_MODULE_SHA256` constants,
   `web/petz/native-goal-target-class-queries.js`, the containers of the inventories). For an edited container it
   should take the original SHA-256 from `accepted-edits.json`; relayout never moves the sections those tables
   point into.
2. Python checks: `server/petz/native_fixed_resources.py` (rooms, toys, garments and most packets) and the other checkers
   should compare with `accepted-edits.json` wherever its `original` equals the pinned value. The other checkers
   are `server/petz/native_case_resources.py`, `native_enchanted_box_resources.py`, `native_editor_sound_inventory.py`,
   `native_restored_breed_rows.py`, `native_palette_resources.py`, `native_shell_media_resources.py`,
   `native_state_name_resources.py`, `native_application_ui_resources.py`, `native_application_icon_resources.py`,
   `native_application_splash_resources.py` and `server/petz/cursor.py`.
3. Packets from `program/`: the decoders take each resource's size and SHA-256 from the same file. The recipes
   already splice the edited bytes in; it is the decoders that refuse them.
4. Transport: the application bundle (bundle v2's builder and loader) carries `accepted-edits.json` as one small
   packet, and the loader hands it to the providers.
5. Browser checks: these files should apply it to their inventory before comparing:
   - `web/petz/native-fixed-resources.js`
   - `web/petz/native-area-module-platform.js`
   - `web/petz/native-texture-resources.js`
   - `web/petz/native-state-name-resources.js`
   - `web/petz/native-palette-resources.js`
   - `web/petz/native-clothing-resources.js`
   - `web/petz/native-live-raw-resources.js`
   - `web/petz/native-application-ui-resources.js`
6. Tests: the fidelity tests keep comparing an untouched tree with the original; the overlay path is tested on a
   scratch tree.

Limits of editing:

- Kinds kept as original bytes have no editor format: sprites (`.spr`, with a preview that is never read back),
  animations (`.bdt`, `.bhd`) and the raw fallback (`data/<TYPE>/*.bin`). They can be replaced only by another file
  of the same format.
- `Petz 5.exe` is not rebuilt. Its edited resources reach the game only through the packets, and its tables keep
  their size.
- When a dialog's caption changes, a bitmap named after that caption keeps its old file name until a new extract.
- A picture is edited as its `.jxl`, or replaced by a `.bmp` saved in its place (step 1). A `.bmp` with no `.jxl` of
  the same name beside it is refused. The help's and the Petz 4 rows' pictures are not edited: they are made from
  their files. A filmstrip sheet keeps its size.
- Accepting files of several modules that name each other's sounds in one run can refuse a rename; accept them one
  module at a time.

## Verification

`verify` checks every file of the asset directory against the SHA-256 its `build.json` records and unpacks
every picture of the tree, which must rebuild the bitmap its recipe records (`"pictures": 441` in its counts); with
`--game-dir`, every module and plain file as the tree makes them in memory against the installation and every
`Petz 5.exe` resource and table against the executable; with `--reference DIR`, the bundle's manifest and every
file it lists, the help and font packets file by file against another asset directory.

It ends with `identical` when nothing differs and the tree records no accepted edit. With accepted edits it lists
them (`EDITED <path> (<original> -> <new> bytes)`) and ends with `identical, except N accepted edits (listed)`:
with `--game-dir` an edited module is compared resource by resource, every resource but the edited ones byte
for byte with the installation, and the installation file must be the original the edit records.

Before the switch to built files, the build of the tree, with every kind registered, was compared
with the files the runtime then read from Git:

- `source/`: 597 of 597 files identical (420 modules, 167 plain files, 9 packets, `manifest.json`); the help
  packet and the three font packets identical; 978 items identical to the installation.
- The bundle (then format v1: one byte table in eight parts): identical to what
  `python -m server.petz.native_application_bundle` made from the committed `resources/petz/` (all 54 files). The committed bundle itself differed only in the `ui` packet and the shared strings table: it
  had been made before the committed `application-ui-resources.bin`, so its `ui` packet was format v23 (77
  resources) where that packet and the code give v24 (78, adding dialog 175, Confirm Web Connection, shown by
  Web > Go To www.petz.com). The built bundle has v24.
- `tests/petz/test_assets_pipeline.py` checks the interface and, with `PETZ_GAME_DIR`, that every module comes apart
  and back together exactly and that the tree rebuilds every module and `Petz 5.exe` resource.
- `tests/petz/test_import_assets.py` with `PETZ_ASSETS_DIR` set to the built directory loads every breed, scene,
  animation and script from it with file access outside it denied.
- Browser checks served from the built tree, main and worker runtimes: startup
  (`check_browser_startup_memory.py`), a room change (`check_browser_native_scene_travel.py`), toys
  (`check_browser_native_kitchen_cabinet_toys.py --only "Beach Ball.toy" "Bone.toy"`), clothes (a pet adopted,
  Go To the Salon, its closet and a garment worn: `check_browser_clothes_cabinet_filter.py`), a Bunny adopted and
  its sounds (`check_browser_native_bunny_sounds.py`), the Editor (`check_browser_native_editor.py`) and the Help
  menu (`check_browser_native_help_menu.py`, which also needs `PETZ_GAME_DIR`) pass.

After the switch to built files the tree moved from `resources/petz/game/` to `resources/petz/` itself and the
built files from `resources/petz/` to `build/resources/petz/`. The build from the moved tree is identical to the files served
before (all 597 source files and 54 bundle files, the help and font packets), `verify --game-dir` matches the
installation, `server.petz.runtime_assets` exports it (107 files, 651,163,800 bytes) and the export passes
`load_runtime_assets`. The server starts from `build/resources/petz/` without rebuilding (about 8 s), and the startup,
room change, Help menu, Editor and Case-toy checks pass on both runtimes.

The bundle is format v2 (one byte file per module). It is a different set of files by design, so
`verify --reference` against a v1 directory reports the bundle as different; what the runtime obtains from it is the
same: `tests/petz/test_native_application_bundle_equivalence.py` walks a kept v1 bundle and the built v2 bundle packet by
packet and compares every string and every resource's bytes (26,146 byte references identical). `source/`, the help
packet and the font packets are unchanged.

The font packets are the Windows-1252 ones (see Fonts): `python -m tools.petz.assets fonts` changed 19
tree files (15 MS Sans Serif fonts, System, DEFAULT_GUI_FONT, `shared tables.json` and `index.json`), and against a
directory the same builder made from the tree before, `verify --reference` reports the three font packets and, in the
bundle, the `fonts` packet, the shared `strings` table and the manifest as different, and everything else identical:
`source/` (597 files), the help packet and 200 bundle files. `verify --game-dir` still ends with `identical` (978
items): fonts are port additions, not installation files. Converting twice gave the same three packets byte for byte.

The tree's bitmaps are JPEG XL (see Pictures): `python -m tools.petz.assets pictures` replaced the 441
`.bmp` files by 441 `.jxl` files and changed 173 `module.json` files, `index.json`, `index.md` and `README.md`.
What the tree builds did not change, compared by SHA-256 lists of whole directories:

- A full build (with the bundle) from a scratch copy of the tree before the change and one from the same copy
  converted: 855 of 855 files identical (`source/` with its manifest, the bundle, the help and font packets, the
  voice copy). The runtime export of each (`python -m server.petz.runtime_assets`): 256 of 256 files identical.
- `build/resources/petz` before the change and after the build from the converted tree in place: 1,143 of 1,143 files
  identical (the 803 built files and the viewer's `audio/` and `textures/`, which the build leaves alone); its
  export again identical to the first one.
- `verify --game-dir --reference <the build of the .bmp tree>` ends with `identical`: 978 installation items, 803
  built files, 441 pictures.
- A new `extract` from the installation into an empty folder wrote the same tree as the conversion in place: all
  11,878 files identical, and `tools/petz/assets/packets.json` unchanged.
- The startup check (`tests/petz/check_browser_application_startup.py`) reaches the initialized application in the
  Adoption Center on the main-thread and the worker runtime from the directory built from the converted tree.

## Limits

- The build needs Node.js: it decodes the tree's pictures with the game's own decoder
  (`tools/petz/picture_jxl.mjs`). Extract, `pictures` and `accept` of a picture need `cjxl` and `djxl` of libjxl as
  well; without them they refuse with a message naming `--jxl-tools DIR` and `PETZ_JXL_TOOLS`, and nothing is
  stored. Only a test packs with the vendored encoder, by asking for it (`PETZ_JXL_ENCODER=vendored`).

- The build makes the recorded bytes only: a file whose bytes differ from its record stops the build until
  `python -m tools.petz.assets accept` records it (see Editing an asset). Most assets are still pinned by the game's code
  to their original bytes; an edit there reaches the built files but not the game yet.
- `Petz 5.exe` itself cannot be rebuilt (its code is not kept); nothing the runtime reads needs it.
- Recipes describe the current packet formats; a format change needs a new extract from the installation.
- The game's `manifest.json` keeps the import's figures byte for byte (`index.json`, `sourceManifest`). Its
  `audioCount` (4,364) was recorded before the legacy toys and clothes were added, which bring their own sounds;
  `build --media` reports the difference instead of failing. The runtime does not read these figures.
- The font packets are made on Windows only (see Fonts); the tree keeps what the converter made.

## Bugs

- [Font packets made with the Hebrew code page stopped the game on accented names](bugs/port/font-packets-made-with-the-hebrew-code-page.md) (port): Font packets carried the Hebrew code page.
