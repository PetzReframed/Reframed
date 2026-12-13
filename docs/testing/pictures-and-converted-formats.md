# Picture and converted format checks

[Documentation](../README.md) | [Testing](README.md)

What is verified about pictures and the converted forms of player files: the picture pickers and their storage,
interlaced PNG, the JPEG XL package module and the asset tools, the asset tree read in memory, player pictures and
shipped pictures kept as JPEG XL, player sounds, mod pack files, breed files and playscenes kept as converted forms,
and the tree's FLAC sounds. The formats are described in [JPEG XL pictures](../formats/jpeg-xl-pictures.md) and
[converted formats](../formats/converted-formats.md). Unless a section says otherwise the browser checks run in
headless Edge with the GPU off and their own server; no other browser and no phone has been used.

## Starting Petz with saved pictures

The `startup converts mounted legacy` tests use the actual camera, upload and frame stores with an in-memory IndexedDB model. Camera photos and uploads previously required two full reads to find and migrate older pictures. Each now needs one full read at mount. A second mount schedules no migration when all files are current. The tests also cover original frame uploads and rebuilding missing camera and frame thumbnails. Separate interrupted-conversion and missing-decoder tests check that the original files remain accessible or report their read failure. These checks count storage operations rather than measuring startup time on a device.

## Browser picture selection and refresh storage

The picture command retains the native automatic frame and reference while the
browser picker is open. A successful selection commits its BMP to a separate
local IndexedDB database, mounts the immutable SHA-256 path, then resumes native
loading. Cancellation returns no path. Main/worker transport sends only the
picker intent and owned bytes; native pointers stay in their runtime.

The picker accepts BMP files up to 16 MiB, with dimensions at most 4096 pixels
per side and 4,194,304 pixels total. Browser decoding produces bottom-up 24-bit
BMP data; widths are rounded to four pixels by repeating the final column.
Picture files are preserved by both reset scopes. They do not alter pet save
formats or the browser pet library.

`python -m tests.petz.check_browser_picture_storage` runs in Edge with generated BMP input and verifies exact
normalisation pixels, independent byte ownership, content deduplication, reopen and readback, quota rollback,
rejection of a corrupt record, Cancel and Escape, focus restoration and a retry after an invalid file. Node
regressions cover the continuation, the task driver and both resets.

The world checkpoint also captures the native `PictFile` options, so a browser refresh does not need a room exit
(whose destructor writes them in the original). The checkpoint and storage regressions include a fresh native
option reader, signed actor IDs, writes of an empty file name, the original eligibility gates, unchanged actor
ownership and atomic recovery from a storage failure.

`python -m tests.petz.check_browser_native_picture_selection --runtime main|worker` passes on both runtimes. Real
input on the Wild West's Wanted Poster opens the picker; Cancel and Escape preserve the earlier picture. Selecting
a generated BMP reaches native decoding and rendering. An immediate browser refresh before any room exit restores
its exact immutable path and native pixel hash, as does a later return to the room. The game's Close leaves every
tracked owner at zero. Node cases cover the native command, the picture frame and scene membership, with seven
original-source cases.

## Interlaced PNG pictures

What it is: [the picture pickers](../petz/interface/petz-photo.md#petz-photo-the-case-camera) read an
interlaced (Adam7) PNG; before, they refused one. The reader is
`web/shared/browser-picture-png.js`.

`tests/petz/browser-picture-png.test.mjs` (`node --test`, in the asset-free CI list) makes its interlaced
pictures itself, pass by pass:

- every accepted kind (grey of 1, 2, 4, 8 and 16 bits, RGB of 8 and 16, palettes of
  1, 2, 4 and 8, grey with alpha and RGBA of 8 and 16) at every width and height
  from 1 to 9, with all five filter types and, for half of the sizes, a colour key
  or palette alpha: 1,215 interlaced pictures each give the BMP, byte for byte, of
  the same picture not interlaced; eleven 8-bit RGB sizes up to 100 pixels on a side
  also equal the pixels they were made from; six kinds at 131 × 67; image data cut
  into three `IDAT` chunks;
- a 5 × 5 picture written out by hand, pass by pass, and the same with its last
  pass filtered against that pass's own previous row;
- the pictures made by the test follow the specification's 8 × 8 pass figure, and
  their data has the specification's sizes (4 bytes for 1 × 1 RGB, 33 for 3 × 3,
  none for a pass without pixels);
- refused as damaged: image data one byte short or long, empty, absent, laid out as
  a non-interlaced picture, a file cut at four places, a filter type 5 in the first
  row of each of the seven passes, a palette index past the palette in the last
  pass, interlace method 2, and image data that inflates to 128 MiB for a 2 × 2
  picture (refused in under half a second, interlaced or not: the inflater is
  stopped at the first byte past the picture; before, such data was inflated to its
  end, about 10 to 50 ms per MiB); refused for their size before any image data is
  read: 4097 × 1, 2049 × 2049 and 2,147,483,647 squared; an animated interlaced PNG
  is still refused as animated;
- the largest pictures decode: 2048 × 2048 at one bit, and 4096 × 1024 at 16-bit
  RGBA (33.6 MB of image data);
- the pickers' converter and File > File Manager (an 800 × 600 Case skin) take an
  interlaced PNG and give the same bytes as for the same picture not interlaced.

`python -m tests.petz.check_browser_interlaced_png --runtime main|worker --out <new folder>`:

1. Without a game, 739 interlaced PNGs made by the check (8-bit RGB, grey of 1, 2, 4
   and 8 bits, palettes of 1, 2, 4 and 8 bits; every width and height from 1 to 9,
   and 33 × 17 and 100 × 75) are converted by the reader and decoded by the browser
   itself (`createImageBitmap`, a canvas): all 58,530 pixels are equal. The browser's
   decoder is independent of the reader and of the pictures' maker. Opaque pictures
   without colour chunks only, where the two must agree exactly.
2. In the game, the Family Room's Yellow Picture Frame is given a 32 × 24 interlaced
   PNG in Select a Picture: Use picture becomes available, the frame holds the
   pixels of the same picture chosen as a BMP, and the one stored picture is that
   BMP, byte for byte.

Both runtimes passed both stages and stored the same BMP. The two checks that use an unusable file,
`tests/petz/check_browser_native_picture_frames.py` and `tests/petz/check_browser_native_photo_formats.py`, give the
picker an interlaced PNG with too little image data and expect "This file is not a BMP or PNG picture the game can
use."; both passed on both runtimes.

The photo formats check ends itself after 600 seconds, which is less than its steps' own time limits together, and
a run ended that way leaves no record of the step it was in. On a heavily loaded machine it can end so without a
fault of the game.

Not covered: interlaced PNGs with 16-bit samples or alpha against the browser's
decoder (it rounds where the reader keeps the high byte and mixes with white);
Postcards' Browse For Picture and File > File Manager with an interlaced file in a
browser (the same converter; Node only); mobile WebKit.

## JPEG XL picture packages

What it is: [JPEG XL pictures](../formats/jpeg-xl-pictures.md), the module `web/shared/browser-picture-jxl.js` and the vendored codec
([Browser dependencies](../setup/browser-dependencies.md#jpeg-xl-codec)). The asset tree holds its bitmaps in this form
and the build rebuilds them ([the asset tree](../formats/jpeg-xl-pictures.md#the-asset-tree)). These checks cover the module,
the codec and the asset tools; the game's own use, the player's pictures and the Intro pages' images, is in
[Player pictures kept as JPEG XL](#player-pictures-kept-as-jpeg-xl).

`tests/petz/browser-picture-jxl.test.mjs` (`node --test`; no installation or asset tree is read, and the
CI's asset-free gate runs it) makes its bitmaps and photos itself:

- before loading, packing and unpacking say the codec is not loaded; three loads at once load it once;
- 24 bits: a 13 × 7 bottom-up BMP file with a non-zero padding byte on every row, two bytes after the pixels and
  odd `bfSize` and reserved fields; 5 × 3 top-down packed DIBs with 40-, 108- and 124-byte headers; a width without
  padding (no `pad` in its recipe). Each comes back byte for byte through the package blob, the recipe has the
  original's SHA-256 and the fields in order, and the stored picture shows the bitmap's colours;
- 8 bits: a 256-entry palette whose colours repeat every 64 entries: entry 133, used most, becomes the default for
  its colour (`defaults` `[133]`) and the pixels of entries 5 and 69 are listed (`indices`); every pixel of the
  stored picture has its entry's colour; a 16-entry palette with indices 200 and 255 past it (stored black, both
  listed); a gap between palette and pixels with a 108-byte header and top-down rows;
- 4 and 1 bits: a last partial byte's unused bits and the padding come back (`pad` checked byte for byte); two
  entries of one colour tied at four pixels each (the lowest stays the default); a 1-bit palette whose two entries
  are both white, the second used most (`defaults` `[1]`, three pixels in `indices`); every depth at 1 × 1 as a
  file and as a DIB, in both row orders;
- fixes: 01ff01 and 0afb12, which the decoder gives back one level of red darker, are listed with their own colours
  while 00ff00 and 0a0b12 are not; in a palette holding both 01ff01 and 00ff01 (the decoder gives both as 00ff01)
  the fixes keep the two entries apart; without its fixes either package fails its checksum;
- packing gives null, and the layout names the reason, for run-length coding (1 and 2), bit fields (3) on 24 bits,
  bit fields without masks on 32 bits, 2 bits, 12- and 64-byte headers, two planes, a zero width or height, pixels
  starting inside the palette, 300 entries for 8 bits, a cut file, 4097 pixels a side either way, 2049 × 2049, and
  16 MiB plus one byte;
- unpacking refuses: a wrong checksum; another picture's codestream of the same size (`checksum`) and of another
  size (`dimensions`, read from the header before decoding); nine hand-made codestream headers that are not what
  packing writes (`codestream`: all-default metadata, extra fields, float samples, 10-bit samples, two extra
  channels, a non-default extra channel, XYB, an ICC profile, grey), while that header's own form, with no alpha or
  with its colour fields written out, reaches the decoder and fails there (`corrupt`); a container file, one byte
  and a bare signature (`codestream`); recipes with an unknown key, another format, bad or odd hex, a head one byte
  short or long, a size or tail that does not add up, padding of the wrong length, another depth or width, sizes
  past the bounds, a bad SHA-256 string, palette fields on a 24-bit picture, `__proto__`; entries past the palette,
  unordered, repeated, empty, negative or fractional defaults; odd, unordered, repeated, out-of-range, empty or
  non-array indices and fixes; without its indices a package fails its checksum;
- the asset tree's options: an 8 × 4100 bitmap is refused for its size by the layout, the packer (null) and the
  unpacker, and comes back byte for byte with `{trusted: true}`, while 4096 × 1025 (over the pixel bound) is
  refused either way; a codestream given to the packer (`{jxl}`) yields the same recipe, fixes included, and the
  same stream object, and one of another size (`dimensions`), with an XYB header or not a byte array
  (`codestream`) is refused;
- the blob: its 12-byte header and recipe, and refusals for another signature, version 2, a reserved byte, a
  length past the end or over 1 MiB, bad UTF-8, bad JSON, a cut header, a codestream over 16 MiB, and a recipe over
  1 MiB when writing;
- the vendored files have the sizes and SHA-256 values that `web/vendor/jxl-third-party.LICENSE` lists, which also
  holds the registry integrity and every licence title;
- 16 and 32 bits: 5-5-5 bitmaps whose top bit is always 0 (no `alpha`), varies (`alpha`) and is always 1 (`rest`
  1); a 5-6-5 bitmap with its masks and a byte after its pixels, whose picture shows each channel widened by
  repeating its bits; 32-bit bitmaps whose fourth byte is 0, always 0x7f (`rest`) and varies (`alpha`, top-down
  rows), and masks in a 108-byte header that leave the low byte; each comes back byte for byte, and a 10-bit channel,
  a channel that is not one run of bits and two channels that share bits are refused (`bits`);
- PNG photos: the photo writer's PNG (`browser-photo-encoding.js`) of five sizes from 1 × 1 to 300 × 200 comes back
  byte for byte with a recipe of `format`, `sha256`, `size`, `width`, `height`, `head` (and `fixes`), its picture
  showing the photo's colours; the same image data in three IDAT chunks keeps their sizes (`idat`); a PNG deflated
  at another level, with a row filter, with another chunk or of another colour type is not packed; a recipe with a
  cut or changed head, wrong or empty `idat`, an unknown key, `bits` or another width is refused (`recipe`), and
  `idat` sizes that add up otherwise or another size fail the checksum;
- the vendored fflate still deflates a 64 × 48 photo to the PNG bytes whose SHA-256 the test pins;
- GIF photos: the writer's GIF of five sizes, with up to 256 colours and quantized beyond, comes back byte for byte;
  the same LZW data in two sub-blocks, a graphic control extension and an interlaced image are not packed; a recipe
  with a cut or changed head, an unusable `defaults` or `indices`, `bits`, `pad` or another height is refused
  (`recipe`);
- bands: a 320-pixel-wide picture of 3,426 rows is packed as two bands, of 3,276 rows and of 150, each its own
  codestream, with its fixes counted from the top left across the bands, and comes back byte for byte, also through
  the versions that turn the event loop, which give the same recipe and codestreams; a band of no rows or of the
  whole height, codestream lengths that do not add up or are missing are refused (`recipe`), a band one row taller
  (`dimensions`), shifted codestream boundaries (`codestream` or `corrupt`), and the codestreams without the bands
  (`dimensions`); with `{trusted: true}` the same picture is one codestream;
- thumbnails: a 200 × 100 photo gives a 160 × 80 opaque thumbnail whose first and last pixels keep their colours, a
  20 × 10 one is not enlarged, the thumbnail made later from the stored package is the same bytes, a PNG and a GIF
  photo give one too, and the recipe holds nothing of it.

`tests/petz/browser-picture-jxl-assets.test.mjs` (skipped without `resources/petz/`) rebuilds every picture of the tree as the
build does, with the module and the vendored decoder in Node: each `.jxl` a `module.json` row or an `index.json`
`files` row records, its recipe completed with the colour table `index.json` keeps. The bitmap must have the
size and SHA-256 of the file's row or of the BMP resource, an RT_BITMAP resource those of the bitmap without its
14-byte file header; a filmstrip sheet is checked by its recipe. It yields to the event loop after each decode.
Result: 441 pictures, 346 different, 110,250,728 bytes of bitmaps from 37,213,542 bytes of JPEG XL, 25
colour tables. While the tree still held `.bmp` files the same file packed and unpacked each one with the vendored
encoder (465 of 471 exact, the six tall filmstrip sheets refused for their size); its first run failed on the
Beach's BEACH.bmp, which led to the [fixes](../formats/jpeg-xl-pictures.md#recipe).

`tests/petz/test_assets_pictures.py` (`tests.petz.test_assets_pictures` is in the CI's asset-free gate) covers
`tools/petz/assets/pictures.py` with bitmaps it makes itself (24-bit with padding and trailing bytes, top-down, 8-bit
with a repeated colour, 256 greys, 4-bit, 1-bit, and 8 × 5000):

- without Node: the layout reader and its refusals (compression, 16 bits, a 12-byte header, two
  planes, a cut file, over 4,194,304 pixels); the colours a viewer shows for every depth; `rebuild`, which puts
  an edited picture into the recorded layout: every depth byte for byte from its own colours, repeated colours
  to the lowest entry or the one `defaults` names, a listed pixel (`indices`) kept while it has its entry's
  colour and following the colour when repainted, another size with the header sizes updated and zero padding,
  and a colour outside the palette refused with its count and position; `compact`/`expand`, which move a colour
  table into the tree's table once for two pictures and back;
- with Node and the vendored codec, which these cases ask for (`PETZ_JXL_ENCODER=vendored`; skipped
  without Node): without libjxl's tools nothing is packed and extract stops before it writes; every depth packed and
  unpacked byte for byte, `fixes` for the green picture, equal bitmaps one stream; a picture with another picture's stream, a wrong
  SHA-256 or a cut stream refused (`dimensions`, `checksum`, `corrupt`); the bitmaps kind's files renamed to
  `.jxl`, stored, and read back through `pictures.bitmaps` into the same resources (a raw fallback file left
  alone, a damaged picture reported with its module); `add` of two equal wallpapers and a sound into an empty
  tree (`.jxl` files, the bitmap's size and SHA-256 in the row, `sameAs`, one colour table, no `.bmp`),
  `pictures.plain` and `pictures.check` on it, a swapped picture found by the check and refused by `accept`
  because `djxl` is not there; `pictures.convert` on a hand-made tree with a module bitmap, two equal plain
  bitmaps, a raw file and a file that is no bitmap (three converted, the records, the index's `pictures` section,
  the second run converting nothing); a `.bmp` saved in a picture's place taken by `accept` as that picture (only the
  `.jxl` and its recipe stored, which rebuild it exactly, and the `.bmp` removed; one with no picture of its name
  refused, and without the tools refused with the `.bmp` left where it was); `convert` storing the
  help's pictures (the converter's BMPs given by the test) under `help/pictures/`, and the Petz 4 rows' bitmaps of a
  file the test writes as the importer does (a DIB in two rows and a BMP): the file without them, its row's records,
  `plain` giving the file back byte for byte, `check`, `tree_pictures` with the DIB at its own size, the pictures among
  the index's files, `accept` finding the file unchanged, `add` storing the importer's file the same way, a swapped
  picture refused;
- with `PETZ_JXL_TOOLS` (skipped without it, so not in CI): `cjxl` packs every sample exactly and gives
  the same stream twice; `djxl` reads the same pixels saved at another effort, in the container format, with an
  opaque alpha channel and as 16-bit samples, a picture with a transparent pixel is refused; `accept` of an edited
  plain picture (container format) records the edit and stores the tree's own stream, takes another size,
  refuses a colour outside the palette, and the original pixels saved by another encoder setting bring back the
  original `index.json` and the original file byte for byte.

In a checkout without `resources/petz/` and `build/`, `tests.petz.test_assets_pipeline`,
`tests.petz.test_assets_pictures` and the two Node files pass, with the tree cases skipped. With `PETZ_GAME_DIR`,
`tests.petz.test_assets_pipeline` rebuilds every module and `Petz 5.exe` resource of the installation from the tree.
The comparisons of whole built directories are in [asset layout](../formats/asset-layout.md#verification).

`tests/petz/test_browser_picture_jxl_routes.py`: the module, the keeper of the player's pictures and its worker, the
four codec files and the two notices have their STATIC routes, and the server sends them with their types
(`application/wasm` for the modules), the page's `script-src 'self' 'wasm-unsafe-eval'` and
`Cross-Origin-Embedder-Policy: require-corp`.

The measurements in [JPEG XL pictures](../formats/jpeg-xl-pictures.md#measurements) were made with scripts that are
not tracked.

Not covered: Firefox, Safari and mobile WebKit; the bridge under Node 24 on Linux; a `.jxl` saved by an actual paint
program.

## The source tree read in memory

`tests/petz/test_assets_source.py` covers `tools/petz/assets/source.py`
([asset layout](../formats/asset-layout.md#the-source-tree-read-in-memory)): the names are the files the index targets under
`source/` with the packets and `manifest.json`; a module without pictures and a plain file come back as their
records, a module is made once, and a name the tree does not make (`Petz 5.exe` among them) is a
`FileNotFoundError`; with Node, a packet, a plain picture and a module with pictures come back as their recorded
bitmaps and `manifest.json` lists every file but the bunny sounds; a `SourcePath` answers what the store's readers
ask of a path (`rglob` with a folder in the pattern as pathlib does) and refuses a path that leaves the tree; the
store over the tree lists 32 breeds and 16 rooms and reads the voice vocabulary; `Source.warm` unpacks the pictures
of four files in one decode run, after which reading them needs none; `game_file` names files of one shared
`Source`, and nothing without the tree. It needs `resources/petz/index.json` and skips without it; two cases need Node.js.

Nothing reads `build/resources/petz/source`: the build, the server, `server.petz.native_application_bundle`,
`server.petz.additional_assets`, `tools.petz.assets accept`, `verify` and `extract` take the game's files from the tree in memory,
and the checks name them through `tools.petz.assets.source.game_file` (Python; `pefile.PE(data=...)` where a check gave
pefile a path) or `tests/petz/game-files.mjs` (Node: `gameFiles(...)` asks one Python process for all the files a test
needs, their pictures decoded together). Gates that tested `build/resources/petz/source/manifest.json` test
`resources/petz/index.json`; pins that hashed that manifest or a module of it hash `resources/petz/index.json`.
`tests/petz/test_import_assets.py` covers the loader (the tree store for any directory, an error without the tree),
`bundle_path`, with `PETZ_GAME_DIR` the nine packets `installation_packets` makes (equal to the tree's), and with
`PETZ_ASSETS_DIR` every breed, scene, animation, script, sound and texture with file reads outside the asset
directory, the tree, `tools/petz/assets` and the temporary folder denied. `tests/petz/test_additional_assets.py` checks
a plan against the game's files of a generated directory (the store patched to a fixture folder) and refuses a
directory no build made; `tests/petz/test_assets_pipeline.py` rebuilds a directory of an earlier build format or tree.
`tests/petz/asset_kind_modules.py` and `asset_kind_roundtrip.py` round-trip the installation and the 21 legacy downloads
(made from the tree, their pictures decoded together) in place of the old folder.

What the move to the tree was checked against:

- **The tests.** The 92 Python test modules that used the store or the folder pass over the tree. Four had handed a
  store path to code that needs a file name (`pefile.PE(str(path))`, `os.path.exists`, a patch of
  `pathlib.Path.read_bytes`) and were changed. Of the 48 Node files that read the folder or use the changed helpers,
  the two that fail need `PETZ_GAME_DIR`.
- **Cost.** Reading from the tree is slower than reading a built folder, because pictures are decoded: a saved-pet
  world's input (`tests/petz/native_saved_pet_world_inputs.py`, used by the "original" Node tests) takes about 22
  seconds from the tree against about 5 from the folder. `gameFiles(...)` therefore asks for all of a test's files
  in one request (`custom-breed-file.test.mjs` took 87 seconds before its breeds were asked for together, 30 after).
- **The server.** Two development servers in one process answered 31 store-backed routes (every fixed
  `/api/native-*` packet, cursors, toolbox, voice vocabulary, a room, a breed and its packets) with byte-identical
  bodies over the tree and over the folder.
- **The build.** A build into a new directory wrote a bundle identical to the shipped one file for file (210 files
  with help and fonts). `extract` from the installation into a new folder, with the files the installation lacks
  taken from `resources/petz/` in memory and the recipes derived from the installation's packets, then `pictures`
  (the help's four pictures), gave all 11,884 tracked files of `resources/petz/` byte for byte and recipes equal to
  `tools/petz/assets/packets.json`.

Three readers take any path-like store root (`server/petz/native_application_resources.py`,
`native_bunny_sounds.py`, `native_restored_breed_rows.py`); their tests are
`tests.petz.test_native_restored_breed_rows`, `tests.petz.test_native_pig_bunny_sounds`,
`tests.petz.test_native_bunny_look_resources`, `tests.petz.test_native_startup_resources`,
`tests.petz.test_native_texture_resources`, `tests.petz.test_native_sound_resources`,
`tests.petz.test_native_clothing_resources`, `tests.petz.test_native_lnz_resource_provider` and
`tests.shared.test_asset_free_imports`. Two expectations were brought up to the code with the move:
`tests.petz.test_native_application_nursery_resources` expects the 44 packets and, of the `Downloaded_Textures`
folder, its `.bmp` files and nothing else; `tests.petz.test_native_application_bundle` expects the `@ui` byte file,
and the program's icon as the packet whose text stays in the strings. The two cases of
`tests.petz.test_native_application_bundle_equivalence` are described under
[Bundle v2 delivery](../petz/testing/startup-and-loading.md#bundle-v2-delivery); the real comparison covers 26,146 byte references,
6,891 v1 and 6,930 v2 arrays.

## Player pictures kept as JPEG XL

What it is: the pictures a player brings or makes, kept in the browser only as JPEG XL packages, packed before they
are written and rebuilt for the game and for everything that leaves the browser
([JPEG XL pictures](../formats/jpeg-xl-pictures.md#player-pictures),
[browser storage](../petz/interface/file-storage.md#pictures-kept-as-jpeg-xl)), and the Intro pages' `.jxl` images
([pictures that are only shown](../formats/jpeg-xl-pictures.md#pictures-that-are-only-shown)).

`tests/petz/browser-picture-keep.test.mjs` (`node --test`, in the CI's Node list) runs the four stores as the
real modules over a small in-memory model of IndexedDB, with a keeper that packs on the calling thread; every picture
is made in the test, and after each step no row holds a BMP, PNG or GIF:

- packing: 24-bit bitmaps (one with two bytes after its pixels), an 8-bit one and a 4 × 2 palette bitmap whose
  package is larger than it come back byte for byte from packages that state the file's SHA-256, size and header; a
  run-length bitmap and three bytes are refused, the first with its reason (`compression`); a pack with a thumbnail
  gives a 160 × 80 one for 200 × 100;
- the keeper: `BROWSER_PICTURE_KEEP_SLOTS` for a desktop user agent with 12 processors, one slot for an iPhone, an
  Android phone, a mobile `userAgentData`, four processors, 4 GB of memory and nothing known; never more jobs at once
  than its slots (1 to 4); on one slot a background pack waits until an unpack is done, and an unpack asked meanwhile
  is served first; a picture over a megapixel packs on one slot too; without a worker every job runs on the calling
  thread, packing and thumbnails too; a worker that cannot start is tried once and the keeper falls back for good; a
  refusal in the worker keeps its reason;
- frame pictures: the game gets its file at once and the row is written once the picture is packed, with its
  thumbnail; `loadFiles`, `mountFiles` and the game's filesystem give the same BMPs under the same names; a chosen BMP
  is kept beside its picture (packed too) only when its bytes differ, and one the packer cannot describe is not kept
  while its picture is; committing a stored picture again keeps its package and its kept file; Back Up holds the BMP,
  the chosen file byte for byte and nothing in JPEG XL (a version 2 section), and Restore into an empty store packs
  before it writes and backs up to the identical archive; a store without a kept file writes version 1; `settled()`
  waits for every row being written;
- the old form: rows of `{id, bytes, time}`, one marked `plain` and a package without a thumbnail are packed or given
  a thumbnail after a start; a store that closes while a picture is being packed, or a row packed meanwhile, leaves
  the row as it is; a version 1 backup restores packed;
- damage: one changed byte of a package, another picture's package, a wrong stated size, a row with both forms or
  none, and a cut stream whose `sum` matches it: `loadFiles`, `mountFiles` and Back Up give the store's errors, and
  the game's open finds a missing file, reported once; a damaged kept file stops Back Up but not a start;
- without the decoder (a keeper whose decoder does not load): a start with a packed frame picture and a packed upload
  goes on, says so on the console, lists both, and each opens as a missing file, reported; nothing stored changes;
- rebuilt ahead: `warm()` unpacks within its budget, an open before it unpacks on the spot, and an open after it
  takes the ready bytes. Both paths apply the frame picker’s normalized BMP check. A checksum-consistent package with a three-pixel-wide padded BMP fails on either path. Rejecting warm bytes frees the budget for the next picture, which opens without another decode;
- the backup section with kept files: versions 1 to 3 against the presence of `uploads`, 15 malformed lists, size and
  checksum mismatches, a kept file that is no bitmap, a missing or misplaced member, the byte limit counting kept
  files, and the file name rule;
- photos: a BMP, a PNG and a GIF photo packed before they are written, with thumbnails; reads, a crash report's
  budget by the file's size, the size the folder listing shows, Back Up and Restore of the exact files, a replacement
  only with the expected content ID (its bytes packed in turn); a photo the packer cannot describe (a run-length
  bitmap) cannot be stored, and the commit fails as a failed photo write does; a damaged package; photos stored
  before this form, BMP, PNG and GIF, are packed after a start and given thumbnails, and one the packer cannot
  describe stays as it is, said on the console;
- uploads: an 8-bit bitmap packed before it is written, a pet file and a sound kept as they are; the Editor's read;
  a run-length bitmap, and a PNG and a GIF the photo writers did not make, are not kept (the game has them) and the
  console says so; a deletion removes the record; a record stored before this form is packed after a start; a
  damaged package;
- Local Files: a Case skin packed before it is written (the bytes store holds the package; the list and the bounds
  count the BMP), read, backed up, restored packed; the game reading it in a worker (unpacked when opened) and on the
  page; a rename keeps the package; a replacement stores the new one's package; a skin stored before this form is
  packed after a start; a damaged package is refused by a read and by Back Up and named by a start, and the game
  starts;
- the conversion runner: one picture after another, never rejecting, thumbnails for packages without one, a reason
  reported for what cannot be packed, and nothing written for what cannot be packed now.

`tests/petz/browser-intro-pages.test.mjs` covers the Intro pages' `.jxl` images: a bare codestream, the container format
under an upper-case `.JXL` name, the shipped logo (720 × 405, more than 10,000 transparent pixels) and its picture
for the Welcome page; a cut, an oversized and an unreadable file keep the original picture, with the module's reason;
transparent pixels take the dialog face `#d4d0c8`. With `{later}` (the page's start) a JPEG XL picture is not
fetched before the page runs the work it is handed: its place holds nothing, a page with only that picture is kept,
and the work puts the decoded picture in its place (a damaged one keeps the original, with a warning).

Browser checks:

- `tests/petz/check_browser_picture_keep.py`: no game and no assets, a page served by the project's own handler
  (cross-origin isolated) with real IndexedDB, Web Locks and the codec worker, at a desktop's size and as an iPhone 13
  (its user agent and screen). The worker packs (with a thumbnail) and unpacks a 1024 × 768 picture, and a picture
  over a megapixel in two bands, on the phone too; each store (frame pictures with a kept upload; BMP, PNG and GIF
  photos; uploads; Local Files skins and palettes) packs a picture before it writes it, so that no row holds a BMP,
  PNG or GIF at any moment (the rows sampled every 25 ms while each write runs; the time from the write to the stored
  package is the window it reports), and gives the same bytes to a read, to a file the game would open and to a
  backup restored, packed, into an empty store; a bitmap the packer cannot describe is not kept as an upload; rows of
  the old form are packed after a start and given thumbnails; a damaged frame package fails a read and a start; eight
  unpacks over two keepers never hold more slots than the device has.
- `tests/petz/check_browser_native_picture_selection.py --runtime main|worker` (extended): a BMP chosen for the Wild West's
  Wanted Poster shows on the poster at once and is stored only as its package (no row ever holds the BMP), with its
  thumbnail, while the poster keeps its pixels; after a reload the poster shows the same pixels, rebuilt from the
  package, which the start leaves unchanged.
- The browser checks that read a store after the game wrote to it wait for the picture to be packed and stored:
  `check_browser_frame_picture_backup` (its `Game.choose`, which `check_browser_interlaced_png` uses too),
  `check_browser_native_picture_frames` and `check_browser_quick_backup` (the photo it saved).
  `check_browser_player_backup` stores photos that are bitmaps the packer takes (one row of 24-bit pixels), and
  `check_browser_picture_storage` serves the codec's files on its own route, takes the write's failure from `stored`
  and damages a package byte.

Results, all passing unless said:

- `check_browser_picture_keep`: two slots on the desktop profile with at most two held, one slot on the phone
  profile with at most one held. On a loaded machine a 1,024 × 768 picture packed in 2.2 to 2.6 s and unpacked in
  0.43 s, and a picture of two bands packed in 3.1 to 3.5 s.
- On the worker and the main-thread runtime: `check_browser_native_picture_selection`,
  `check_browser_native_picture_frames`, `check_browser_frame_picture_backup`, `check_browser_interlaced_png`,
  `check_browser_native_photo`, `check_browser_native_photo_formats`, `check_browser_native_uploads`,
  `check_browser_player_backup`, `check_browser_quick_backup`, `check_browser_settings_backup`,
  `check_browser_custom_breeds`, `check_browser_native_import_skin`, `check_browser_local_files_switches`,
  `check_browser_bug_report` and `check_browser_application_startup`; once, `check_browser_picture_storage`,
  `check_browser_idle_file_transfer_menu` and `check_browser_mobile_file_transfer`.
- The keeper was changed last to use one codec instance of each kind per job instead of one per codestream, which
  makes the same packages; after that change the Node files, `check_browser_picture_keep`,
  `check_browser_native_picture_selection` (both runtimes), `check_browser_native_photo_formats` (worker),
  `check_browser_native_import_skin` (both) and `check_browser_mobile_file_transfer` were run again.
- `check_browser_local_files` stopped at its fourth stage on both runtimes (the reopened window's focus). That fault
  did not come from the picture storage; its cause and correction are in
  [the reopened window's focus](local-files.md#local-files-the-reopened-windows-focus).

The measurements of packing before writing, on the desktop and the phone profile, are in
[JPEG XL pictures](../formats/jpeg-xl-pictures.md#packing-before-writing-measured) (a scratch script, not a test).

Not covered: Firefox, Safari and mobile WebKit; an actual phone; a codec worker started from the game's worker
outside Edge; two tabs packing at once; a browser without module workers outside the Node tests; a start whose
decoder fails to load in a browser (the Node test makes the keeper's load fail); a tab closed while a picture is
being packed (the Node tests stop a store at each step of a pass).

## JPEG XL files chosen for pictures

What it is: Select a Picture (a picture frame's and the Wanted Poster's), Postcards' Browse For Picture and the
Picture Gallery's Add pictures... take a `.jxl` file from the computer, decoded in the page's codec worker
([JPEG XL files a player chooses](../formats/jpeg-xl-pictures.md#jpeg-xl-files-a-player-chooses)).

`tests/petz/browser-picture-chosen-jxl.test.mjs` (`node --test`, in the asset-free CI list; every picture made in
the test with the vendored encoder, headers written bit by bit; one 25-byte stream with orientation 6 written by
libjxl 0.12's `jxl_from_tree`, whose tree the test names, since the vendored encoder writes no orientation):

- the reader (`browserPictureJxlChosen`): an opaque 6 × 4 picture bare and in the container gives its pixels exactly;
  a 4 × 2 one with alphas 0, 64, 128 and 255 gives them unpremultiplied with the colour under a clear pixel; the
  orientation-6 stream answers 32 × 64 with its left half on top; refused before decoding: cut at 1, 2 and 5 bytes,
  at half and one short (`corrupt`), text, a PNG, a header with nothing after it, a container without its codestream
  (`codestream`), 4097 and 5000 pixels a side, 2049 × 2049 and 2^30 a side (`dimensions`), 16 MiB and one byte (`size`),
  an animation (`animated`), two and five extra channels (`corrupt`); an intrinsic size and each form of preview are
  read through to the animation flag (refused when set, left to the decoder when not, the preview's bits all ones so
  that a misread lands on them), and all-default metadata is left to the decoder;
- the keeper's `chosen` job (a keeper without a worker) answers the pixels and rejects with the reader's reasons;
- `browserPictureFromJxl`: a `.jxl` (any case of the extension) is the BMP its PNG becomes, the semi-transparent one
  too (mixed with white as `browserPngToBmp` mixes it), the container too; a BMP and a JPEG XL file are left to each
  other's path; refused with the pickers' messages: a JPEG XL file named `.bmp` or `.png`, a BMP or PNG named `.jxl`,
  a cut file, 5000 pixels a side, an animation, three extra channels, 16 MiB and one byte; an error without a reason
  (the codec unavailable) is passed on as it is; the six picker texts name JPEG XL;
- `normalizeBrowserPicture` (a page decoder and canvas of plain objects that do what it asks of them): a `.jxl`, its
  PNG and its BMP give the same normalized bytes (8 wide, the last column repeated); a 1 × 1 `.jxl` smaller than a
  BMP's header is taken; 4097 pixels a side and an empty `.jxl` are refused;
- Select a Picture: the accept list, label and prompt name JPEG XL; a cut `.jxl`, 9000 pixels a side, an animation and
  a `.jxl` named `.png` each show their message with Use picture disabled; a `.jxl` answers its normalized picture
  with no file kept beside it;
- Postcards' Browse For Picture: the accept list and label name JPEG XL (`*.jxl`); text named `.jxl`, a `.jxl` named
  `.bmp`, a cut file, 3000 × 3000 and an animation show their messages; `window.jxl` with alpha is answered as
  `{name: 'window.bmp', bytes: the BMP its PNG becomes, mtime}`; another owner's picker keeps its own filter.

With it: `tests/petz/browser-picture-gallery.test.mjs` (the Add pictures... case),
`tests/petz/browser-picture-picker-i18n.test.mjs` (the accept list), `browser-picture-png`, `browser-picker-help-i18n`,
`browser-picture-jxl` (whose header reader the new one shares), `browser-picture-keep` and `browser-intro-pages`.

Browser checks, all passing:

- `check_browser_mobile_native_pickers`: the picture picker's accept list and size message name JPEG XL.
- `check_browser_native_photo_formats` ([Petz Photo](../petz/testing/petz-photo.md#petz-photo)), both runtimes: the JPEG XL
  background block and postcard were the PNG's, and the Close held the three browsed pictures. The photo's `.jxl`
  was 5,394 bytes for a BMP of 63,102 bytes in the worker run and 3,950 for 46,870 in the main run.
- `check_browser_picture_gallery` ([Picture Gallery](../petz/testing/petz-photo.md#picture-gallery)): `--idle` (`sunset.jxl`, 135
  bytes, stored as the frame picture of its PNG) and both runtimes (the photo's `.jxl` chosen in Select a Picture and
  the JPEG XL photo through Picture Gallery... gave the same frame picture, kept after a reload).
- `check_browser_native_picture_frames`
  ([picture frame interaction](../petz/testing/toy-families.md#picture-frame-interaction-and-color-variants)), both runtimes: in
  Blue's Select a Picture a `.jxl` cut in half, the `.jxl` named `.png`, a 5000-pixel-wide header and an animated one
  are refused with their messages, and the 32 × 24 picture as a 134-byte lossless `.jxl` gives exactly the frame
  state and the single stored file its BMP gave.
- `check_browser_native_picture_selection` (the Wanted Poster's click), both runtimes: after the BMP, the same
  picture as a `.jxl` gives the poster the same file and pixels and leaves one stored picture.

Not covered: a JPEG XL file of an actual camera or paint program; a lossy, profiled, 16-bit or turned file in a
browser (they are read in Node and were probed once with `cjxl` files); Firefox and Safari; a phone; the codec
failing to load while a picker waits (the error is passed on, checked in Node with a keeper that fails).

## Shipped pictures as JPEG XL

What it is: every byte file of the bundle that holds pictures travels only as its JPEG XL form, written by the bundle's
export in the build and rebuilt by the browser when the game needs the file
([JPEG XL pictures](../formats/jpeg-xl-pictures.md#shipped-pictures)).

`tests/petz/native-application-jxl.test.mjs` (`node --test`, in the CI's Node list; asset-free): a byte file made
in the test with a 24-bit BMP twice and an 8-bit packed DIB once, packed with the vendored encoder, and its form
written in the export's layout; the manifest row names the form and no plain file:

- the form rebuilds the byte file exactly with the keeper that unpacks on the calling thread, each different picture
  unpacked once (the repeated one shares its package);
- reading refuses, before anything is decoded, a wrong signature, version or reserved byte, no place, more packages
  than places, overlapping places, an unused package, a place of length 0 or with a package past the list, a form cut
  or one byte longer or a header alone, a byte file of another size, an array that is no `Uint8Array`;
- a picture that does not unpack stops the rebuild, and with one slot the queued picture is never decoded; one that
  unpacks to another length is refused;
- the loader fetches the form, keeps it in its cache as it is with its own SHA-256 as the mark, keeps no other `.bin`
  there (not the rebuilt file), never asks for the plain file, counts the form as the byte file in its progress, and
  on the next visit rebuilds from the kept form without a request;
- a plain copy of the byte file that an earlier bundle left in the cache is deleted, and the form is fetched;
- a form that does not rebuild its file (a package's stream damaged; the rebuilt file not the manifest's) fails the
  load with an error (`jxl`) naming the byte file and the reason, one console error, and no plain file asked for; a
  form the server does not have (404) or sends cut fails as any file does;
- without the decoder (the keeper fails without a reason) the load fails with "the picture decoder did not load";
- a prefetch keeps the form without unpacking anything; the later load rebuilds it from the cache; a load asked for
  while the prefetch of the same file is on the way comes from the one transfer; the bundle lists the form and no
  plain file;
- without a cache, a prefetch with `hold` keeps the form in memory until the load (one request), without it the form
  is let go (two);
- a row that names a form and a plain file, an invalid form or an invalid SHA-256 is an invalid byte table.

`tests/petz/native-asset-store.test.mjs` (the cases with forms): `all` over a bundle whose Family Room and Kitchen are
forms downloads every file at the start, rebuilds only the Family Room, counts the Kitchen in the start's progress,
and rebuilds the Kitchen at its gate without a request (store mode `all`, background idle); a form that does not
rebuild at the gate fails it at once with the loader's error, the store reporting only `loading`, never `waiting`;
a room file kept as its form counts as on the device and by its form's size.

`tests/petz/test_bundle_jxl.py` (`tests.petz.test_bundle_jxl` in the CI's asset-free gate; needs Node): a tree and a
payload of the test's own (a room's 160 × 120 24-bit BMP resource and 25 × 25 8-bit RT_BITMAP icon around a text row,
a 24 × 24 8-bit wallpaper, a sound), packed with the vendored encoder:

- `export_application_bundle(..., pictures=tree_pictures(tree))` publishes the room's file and the wallpaper's only as
  forms, with the plain file's size and SHA-256 and no `file`, and never writes their plain files; the files without pictures are as without the tree; each form rebuilds its file
  exactly in memory (`byte_file`); the form's places, other bytes and the icon's package, whose recipe rebuilds the
  DIB; every file `manifest_files` lists is on disk and nothing else; `read_reference` reads the picture and text
  rows through the form; a tree whose picture no longer matches stops the export before a manifest is written;
- the help packet: `help_pictures` replaces a bitmap's BMP by the package of the tree's picture, which rebuilds the BMP
  exactly, and leaves no BMP; a bitmap the tree does not hold stops it;
- `export_runtime_assets` copies the forms and nothing else of those files; `deploy.server.verify_bundle` and
  `bundle_inventory` of the sidecars take the forms; a changed byte of a form fails `load_runtime_assets`.

`tests.shared.test_production_image_inputs` failed on Windows in two of three runs before
`tools/shared/http_brotli.mjs` wrote equal files once ([CI](../setup/ci.md)).

The whole bundle was compared once outside the tests:

- The build rebuilds each form and compares it with its byte file before it writes the manifest.
- The loader itself (`openNativeApplicationBundle`, every byte file, `payload()`) over a bundle with forms asked for
  the forms and for no plain file, said nothing on the console, and gave a payload with the same SHA-256 at the same
  places as the payload of the plain bundle: at first 59 forms and 29,791 arrays and long strings; after the strings
  table's bitmaps, the help's pictures and the restored breed rows' bitmaps also became JPEG XL, 160 byte files with
  64 forms (`@ui`, `@splash`, `@media`, `@palette` and `@breeds` added) and 68,766 values, 88 of them bytes instead
  of text. No bitmap lies outside a form except the program icon's two RT_ICON images in the strings table.
- Decoding every picture once costs time: on one thread the payload took 20.7 s with forms against 2.0 s without.
  Timings before and after are in [JPEG XL pictures](../formats/jpeg-xl-pictures.md#measured).
- Every one of the tree's 447 pictures rebuilds its bitmap, and the help file's and the restored rows' files rebuild
  their recorded bytes.

Browser checks with an asset directory built with forms (`python -m tools.petz.assets build --out DIR`,
`PETZ_ASSETS_DIR` naming it where a check takes the asset directory):

- `tests/petz/check_browser_application_startup.py` (its own bundle of the tree's assets, exported with the tree's
  pictures as shipped) on the main thread and with `--worker`: initialised, 44 packets and 19 scenes, offline after
  the load with no request and no warning.
- `python -m tests.petz.check_browser_startup_memory --runtime worker|main` (`all`: the start set and the Family
  Room rebuilt at the start, the other rooms' forms only downloaded): peak 1,157.3 and 1,146.0 MB against 1,044.4
  and 984.2 MB settled, 1.11 and 1.16 times (the limit is 1.5).
- `python -m tests.petz.check_browser_asset_delivery_failures --runtime main|worker` (the check takes a form row's
  form as its byte file): every scenario passes: offline; gone (the form answered 404: the line says the game was
  updated, a reload plays); cache (the cached copies are the forms, cut or altered and fetched again); two tabs;
  Save-Data (the worker half skipped); `?assets=all` (all 156 byte files asked for before the start, the store of
  mode `all`, the Kitchen built without a request).
- `python -m tests.petz.check_browser_asset_delivery_equivalence --bundle <the build's bundle>` (with forms the
  check plays three sessions and compares `all` and `rooms` with `shadow`): identical at all 3,001 checkpoints of
  3,000 updates (65,763 random draws); `all` waited four times (the Adoption Center, Arabia, the Wild West, the
  Kitchen: their forms rebuilt) for 2,515 ms together, `rooms` four times for 2,638 ms (download and rebuild).

Two Node cases came with the later forms: `tests/petz/native-application-resource-platform.test.mjs` (the readers of
the UI, splash, shell media and palette give the same resources from base64 text and from bytes, as the bundle sends
`ui`, `splash`, `media`, `palette` and `bunnyLooks`, and refuse a damaged value either way) and
`tests/petz/browser-picker-help-i18n.test.mjs` (the help viewer rebuilds a packet's pictures from their packages
into the exact BMPs before it shows a topic; a damaged package is named on the console, "Help picture bm1: its JPEG
XL package does not rebuild it.", and the viewer says the help could not be loaded). The help viewer was also
looked at once in a browser with the help packet: the four pictures shown in 266 places along the browse sequence,
each image loaded at its size from a blob whose SHA-256 is the tree's BMP.

## Player sounds and mod pack files in converted forms

Node tests of the stores over in-memory IndexedDB models, with a keeper that packs on the calling thread; every
sound and picture is made by the test. They passed. They establish the stores' rules, not a browser;
the browser run is [converted player files in a browser](#converted-player-files-in-a-browser).

| File | What the cases for converted forms cover |
| --- | --- |
| `tests/petz/browser-picture-keep.test.mjs` | the keeper on sounds (a smaller package that rebuilds exactly, `larger`, `sound`, damaged packages refused, the conversion runner's `plain`); Local Files songs (no row holds the WAV, list, read, Back Up, Restore, both runtimes without the picture decoder, rows stored before packed once, damage); the Editor's sound uploads (the same, with ADPCM kept as bytes) |
| `tests/petz/browser-local-files-lazy.test.mjs` | a packed song is read once at its first open; rows stored before are read as before |
| `tests/petz/browser-mod-store.test.mjs` | a track and a skin stored as packages with their sums, read, selected and started as the exact files, a version stored before packed by `convert()`, a changed package byte (the picture's last one too) is `file-hash` naming the file |
| `tests/petz/browser-mod-service.test.mjs` | unchanged tests; slower since each staged 800 x 600 skin is encoded |

The unchanged tests of the Local Files, upload, backup, mod and custom-breed stores pass against the converting
stores.

Not established: the release build with the lazily imported keeper in `browser-mod-music-storage.js` (its `import()`
is a literal, which `tools/shared/build_web_release.mjs` accepts).

## Containers kept as forms

Breed files and Editor playscenes kept as `PZJF` forms
([converted formats](../formats/converted-formats.md#containers-breed-files-and-playscenes-as-forms),
[browser storage](../petz/interface/file-storage.md#containers-kept-as-forms)). Node tests over in-memory IndexedDB models, with a
keeper that packs on the calling thread; they passed. A browser with the codec worker and real
IndexedDB is covered by [converted player files in a browser](#converted-player-files-in-a-browser); a start that
mounts a rebuilt playscene or hands a rebuilt breed file to the breed loader, and the release build, were not
exercised.

| File | What they cover |
| --- | --- |
| `tests/petz/browser-container-form.test.mjs` | the browser's form writer against a layout written out by hand (versions 1 and 2); a container of the test's own packed and rebuilt byte for byte, equal parts sharing a package, ADPCM left in place; damaged forms refused (`form`, `checksum`, a package that does not unpack); nothing convertible, too little to gain and no codec; a hand-built module through `readBreedModule` and a playscene through `readEditorPlayscene`; Local Files' breed files (form written, read, Back Up, the start-up reader, Restore, a row stored before converted, a newer write not undone, damage); the playscene store (a save written as its bytes and exchanged afterwards, rename, Restore packing first, a marked row not tried again, damage); a mod pack's playscene (stored as its form, a version kept before re-kept by `convert()`, a changed byte is `file-hash`) |
| `tests/petz/test_container_form_writer.py` | `tools/petz/bundle_jxl.py` `form()` and the browser's writer lay out the same places and packages to the same bytes (through Node) |

The three Local Files tests of `browser-container-form.test.mjs` make their breed file from the shipped Calico and
skip where the asset tree is absent (the asset-free source gate); the others make everything themselves. No test
stores a breed file inside a mod pack, and no size or time was measured.

## Converted player files in a browser

`python -m tests.petz.check_browser_converted_player_files`: no game; a page served by the project's own handler,
the page's own modules, real IndexedDB, Web Locks and the codec worker. All six stages passed in headless Edge
(software rendering).

| Stage | What ran | Result |
| --- | --- | --- |
| `upgrade` | rows written straight into IndexedDB in the shapes the previous build stored (three songs, one as an array; an Editor PCM sound, an ADPCM one, a sound in Uploads; a playscene with a backdrop and a PCM sound, a small one), read through each store, `convert()`, read again | every read equal by SHA-256 before and after (Local Files `read`, `handles` with the game's synchronous unpack, `backupEntry`; the uploads' and playscenes' `loadFiles` and `mountFiles`); a file with a gain is a `PZSF` or `PZJF` package and no row holds its bytes (a 132,344-byte song 71,650; a 169,902-byte playscene 15,380); white noise, ADPCM and the small playscene keep their bytes, marked plain; a second `convert()` and a reopen change nothing |
| `writes` | Local Files `put` (a song with a gain, one without), an Editor sound commit, an Editor save commit | the save is its bytes at once and its form after `convert()`; all read back equal |
| `backup` | `exportBrowserPlayerBackup` over the three stores, the databases deleted, `restoreBrowserPlayerBackup` | the ZIP's 12 members are the files' own bytes; 5 local files, 4 uploads and 3 playscenes restored, packed again or plain, read equal |
| `worker` | a 26,460,044-byte song (44,100 Hz, 16-bit stereo, 150 s) through `keeper.pack`, `keeper.unpack`, Local Files `put` and `read` | package 12,703,922 bytes; pack 4,629 ms, unpack 1,153 ms, add 4,786 ms, read 1,146 ms; the page's longest timer pause while the worker packed and unpacked 13 ms; every job posted to a codec worker was answered by one (111 at that point) |
| `mods` | a music pack staged by the Mods store, its record put back without `packed` and `forms`, `backend.convert()` | read equal before and after; an 88,244-byte track 47,931 |
| `breed` | a breed made from the shipped Calico (629,297 bytes): with PCM sounds as a row stored before and as a new `put`, with its ADPCM sounds as a row stored before | the PCM one a form of 321,878 bytes, the ADPCM one its bytes, marked plain; `read`, `backupEntry` and the start-up `loadFiles` equal |

The worker is observed by a `Worker` subclass that records each job posted to a codec worker and each answer; the
keeper settles a job only from its worker's message or, after a worker error, on the calling thread, which would
leave a posted job unanswered.

Not established by this run: the game worker's own lazy open of a packed song (`FileReaderSync`; its two halves,
`handles()` and the synchronous unpack, ran on the page); the conversion started by the keeper's quiet time after a
real start (the check calls `convert()`); a mod pack mounted and played, and a breed file or playscene inside a
pack; storage quota, a tab closed during a conversion and two tabs; a phone-class device or another browser; the
release build; and a profile really written by the previous build (the old rows follow the stores' code and
tests). The times are one run on one PC.

No run is recorded of the last test of `tests/petz/browser-picture-keep.test.mjs` (a packed Local Files song whose
unpack fails for the codec's reasons is answered `store`, not `stored`, and Back Up asks to try again).

## Tree sounds as FLAC

No run of these tests is recorded; the files were only checked for syntax.

`python -m unittest tests.petz.test_assets_sounds_flac` (`tools/petz/assets/sounds_flac.py`,
[asset layout](../formats/asset-layout.md#sounds)). Every sound is made by the test; the streams are the project's own
encoder's, asked for with `PETZ_FLAC_ENCODER=own`, and are unpacked by the project's decoder through Node as the
build does.

- without Node: which `.wav` headers the packer takes (PCM of 8 or 16 bits, one or two channels; not
  ADPCM, 24 bits, three channels, no sample); a record leaves `format` out and comes back whole; without the `flac`
  program and without the test's request nothing is packed and the message names `--flac-tools`;
- with Node (skipped without it): a stream and its recipe rebuild the file, equal files are one stream, and
  a cut stream, another sound's stream, a wrong SHA-256, a cut `head`, an unknown field and a flipped bit are each
  refused; the sounds kind through the tree form (a valid PCM sound and one with the packer's header defects become
  `.flac`, an ADPCM sound and a few samples of noise stay `.wav` untouched, `sounds.json` and the entries name the
  new files, the recipe's SHA-256 is `note.wavSha256`, and reading back gives the shipped bytes; a damaged stream
  and a wrong recipe are refused; in accept a place keeps its form); `convert` on a hand-made module folder (a dry
  run writes nothing and gives the totals; then three sounds stored, the records, the index's `sounds` section,
  `sameAs`, `sounds.json`, the build's read giving the shipped bytes again, `check`, `streams`; a second run
  changing nothing; a `.wav` left by an interrupted run removed and another kept; a swapped stream stopping the
  read and named by `check`); `add` of three loose sounds (one `.flac` with the `.wav`'s size and SHA-256 in its row,
  the game's `.wav` names read through `Source`), and the same files stored as `.wav` converting to the same
  `index.json`, `index.md` and stream, byte for byte; `accept` of a `.wav` saved beside a `.flac`, of a `.flac`
  saved with other samples and a padding block, of the original stream put back (the original `index.json`), and
  its refusals (a cut stream, a `.wav` with no sound of its name, an ADPCM file for a FLAC place, no encoder); the
  bundle's bridge shipping the tree's stream with the recipe of the shipped bytes, and not using a stream of other
  samples;
- with `PETZ_FLAC_TOOLS` (skipped without it, so not in CI): the reference encoder's streams rebuild the
  files, are the same twice, and have the recipes the project's encoder's have;
- with the asset tree (skipped without `resources/petz`, or while the tree holds no FLAC sound): every
  committed `.flac` rebuilds its recorded `.wav`, every `.flac` on disk is a recorded one, and none has its `.wav`
  still beside it.

`tests/petz/formats-assets-roundtrip.test.mjs` rebuilds each `.flac` of the tree through its record before the sound
goes through its package (`treeFlac` in its totals). `node tools/petz/sound_flac_reference.mjs` compares the tree's
streams with the reference encoder's ([Converted formats](../formats/converted-formats.md#the-reference-encoder)).

Not established by these: a build of the converted tree, `verify --game-dir` against the installation, the bundle's
size and its forms' rebuild with the tree's streams, and any browser run.
