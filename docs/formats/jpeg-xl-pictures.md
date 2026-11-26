# JPEG XL pictures

[Documentation](../README.md) | [Formats](README.md)

JPEG XL is to be the project's own picture format: pictures are stored, cached and sent as lossless JPEG XL, and
the older formats appear only at the edges (a BMP or PNG a player brings in, a download, a backup). The game's
code is a port of the original machine code and reads Windows bitmap layouts from memory (DIB headers, palette
indices, row strides), so a picture is rebuilt into its exact original bytes before the game reads it.

What exists: `web/shared/browser-picture-jxl.js`, which turns a bitmap, or a photo the game saved as PNG or GIF, into a
package and back, and the vendored codec it uses ([Browser dependencies](../setup/browser-dependencies.md#jpeg-xl-codec)). The
asset tree in Git holds its bitmaps in this form, and the build rebuilds them ([The asset tree](#the-asset-tree)). The
pictures a player brings or makes are kept in the browser only in this form, packed before they are written, and
rebuilt for the game and for everything that leaves the browser
([Player pictures](#player-pictures)), an Intro page can show a `.jxl` picture
([Pictures that are only shown](#pictures-that-are-only-shown)), and the game's picture pickers take a `.jxl` file
from the computer ([JPEG XL files a player chooses](#jpeg-xl-files-a-player-chooses)). The pictures the game ships travel only in this
form: every byte file of the bundle that holds them is written as its JPEG XL form in place of the file (in
`build/resources/petz` too, so the development server sends what the image sends), and the browser keeps that form and
rebuilds the byte file, checked by its SHA-256, in memory when the game needs it ([Shipped pictures](#shipped-pictures)).

## The package

A bitmap, either a BMP file or a packed DIB (an RT_BITMAP resource: the same bytes without the 14-byte
BITMAPFILEHEADER), and a photo the game saved as PNG or GIF become two parts that can be stored together or apart:

- **the picture**, a lossless JPEG XL codestream of its pixels as an ordinary colour picture, which JPEG XL viewers
  and paint programs show as it is: a 24-bit bitmap's or a PNG's colours; for a 1-, 4- or 8-bit bitmap or a GIF the
  colour of each pixel's palette entry (black for an index past a bitmap's palette); for a 16- or 32-bit bitmap its
  channels widened to 8 bits, their bits repeated (5-bit 10110 as 10110101), so that each value has one 8-bit value,
  and the bits no channel uses (a 32-bit bitmap's fourth byte, a 5-5-5 bitmap's top bit) as the alpha channel when
  they vary. It always has an 8-bit alpha channel (the encoder writes one), opaque unless it carries those bits. A
  picture over 1,048,576 pixels that the packer encodes itself is cut into bands of whole rows, each its own
  codestream ([What packs](#what-packs)).
- **the recipe**, a JSON value that holds everything else exactly.

`browserPictureJxlPack(bytes)` gives `{recipe, jxl}`, or null for a bitmap it does not take (the caller keeps the
original). `browserPictureJxlUnpack({recipe, jxl})` gives the original bytes or throws. Both are synchronous once
`await loadBrowserPictureJxl({encoder: true})` (decoder and encoder) or `loadBrowserPictureJxl()` (decoder only)
has resolved.

Two options exist for the project's own asset tree, and nothing a player supplies is given them. `{trusted: true}`
(layout, pack and unpack) lifts the bound on a side and keeps the bounds on pixels and bytes. `{jxl}` (pack) hands
the packer a codestream another lossless encoder made of the same pixels: it must have the header form below and
the bitmap's size, it is decoded with the vendored decoder like the packer's own, and the recipe (with its `fixes`)
describes that stream, which is returned as it was given.

### Recipe

| Field | Value |
| --- | --- |
| `format` | `"petz-picture-jxl-v1"` |
| `sha256`, `size` | the original's SHA-256 (hex) and byte length |
| `width`, `height`, `bits` | the picture's size (the height positive whichever way the rows run) and the bitmap's depth: 1, 4, 8, 16, 24 or 32 |
| `head` | hex of every byte before the first pixel row: the file header (a BMP file only), the info header, any channel masks, the palette and any gap up to `bfOffBits` |
| `pad` | only when one of its bytes is not zero: hex of each row's bytes after its pixels, rows in file order; for a last partial byte, its unused low bits (its pixel bits zero) |
| `tail` | hex of the bytes after the last row, when there are any |
| `defaults` | palette pictures, when needed: increasing list of palette entries (below) |
| `indices` | palette pictures, when needed: flat list `[position, entry, ...]` |
| `fixes` | when needed: flat list `[position, red, green, blue, ...]` (below) |
| `rest` | 16- and 32-bit bitmaps, when the bits no channel uses hold one value other than 0 in every pixel: that value |
| `alpha` | 16- and 32-bit bitmaps, `true` when those bits vary from pixel to pixel: they are the picture's alpha channel |
| `band`, `streams` | a picture cut into bands: the rows each band has (the last may have fewer) and each band's codestream length, in order |

**PNG and GIF photos.** A photo the game saved as PNG or GIF (the photo writers of `browser-photo-encoding.js`) has a
recipe of its own format. `petz-picture-png-v1`: `format`, `sha256`, `size`, `width`, `height`, `head` (the signature
and the IHDR chunk: 8-bit RGB, or 8-bit RGBA for a photo taken with the Petz Photo dialog's Transparent box, whose
alpha is the JPEG XL picture's alpha channel; not interlaced), `idat` (only when the image data is in more than one IDAT chunk: their
sizes), `fixes`, `band`, `streams`. Its image data is the picture's rows, each after a filter byte 0, compressed by
fflate's `zlibSync` at its default level as the writer does, then IEND; so the rebuild depends on the vendored fflate
0.8.2 giving the same bytes, which a test pins ([Browser dependencies](../setup/browser-dependencies.md)).
`petz-picture-gif-v1`: `format`, `sha256`, `size`, `width`, `height`, `head` (every byte before the image data: the
GIF89a header, the colour table, the image descriptor and the LZW minimum code size), `defaults`, `indices` (as a
palette bitmap's, over the colour table), `fixes`, `band`, `streams`; its image data is the writer's LZW stream of
the pixels' entries (a clear code before each run of literals) in sub-blocks of 255 bytes, then the trailer.
Positions count pixels from the top left, row by row, and increase. Everything needed to rebuild the bitmap's
layout is in `head`, so `width`, `height` and `bits` are checked against it. Over the asset tree, 233 bitmap
files and 28 RT_BITMAP resources have two bytes after their pixels (`tail`), and 46 files have padding bytes that
are not zero (`pad`; 35 of them are the breeds' 105 × 89 pictures).

**Repeated palette colours.** In 369 of the 379 palette pictures among the tree's .bmp files, some colour belongs
to more than one palette entry, so a colour alone does not say which entry a pixel had. A pixel of such a colour
comes back as the entry most of that colour's pixels use, the lowest entry on a tie; `defaults` lists those
entries that are not the lowest one of their colour (85 pictures have one), and `indices` lists every pixel that
used another entry and every pixel whose index is past the palette. Over the asset tree that is 77 pixels in two
pictures: 1 in HONEY.bmp and 76 in OSCAR.bmp, the 105 × 89 pictures of the Honey Bear and Dachshund breed modules.
With the lowest entry as the rule for every colour it would be 445,293 pixels.

**Fixes.** The codestream is lossless (native libjxl 0.12 `djxl` decodes exactly every stream this encoder made of
BEACH.bmp, at all thirteen effort and tier settings tried), but the vendored decoder gives some colours back one
level of red darker. Over the whole RGB cube (16,777,216 colours in 256 pictures of 256 × 256, encoded and decoded
through the vendored codec) 80,431 colours (0.48%) come back changed, always red one lower and only green-dominant
ones, such as 01ff01 (as 00ff01) and 0afb12 (as 09fb12); 13,602 colours come back as a colour that another one also
gives, so no table of colours can undo it. Every pixel of an affected colour is affected, at every setting, so the
change depends on the colour alone; the decoder converts its floating-point output to 8-bit sRGB through skcms,
which is the likely place (not traced in the code). Packing therefore decodes what it encoded and lists each pixel
that does not come back with its own colour, with that colour; unpacking applies the list before it writes pixels
or looks up palette entries. Over the asset tree: 320 pixels (57 colours), all in the Beach's BEACH.bmp. Fixes
hold true colours, so they stay right for a decoder that gives every colour back exactly.

### Package blob

| Offset | Size | Contents |
| --- | --- | --- |
| 0 | 4 | `PZJX` |
| 4 | 1 | version, 1 |
| 5 | 3 | zero |
| 8 | 4 | length of the recipe's UTF-8 JSON, little-endian |
| 12 | that length | the recipe |
| after it | the rest | the JPEG XL codestream, or the bands' codestreams one after the other |

`writeBrowserPictureJxlPackage({recipe, jxl})` and `readBrowserPictureJxlPackage(bytes)` write and read it; the
reader's `jxl` is a view into the blob.

### What packs

Uncompressed (BI_RGB) 1-, 4-, 8-, 16-, 24- and 32-bit bitmaps, and 16- and 32-bit ones with bit-field masks
(BI_BITFIELDS) in which each channel, and the bits none of them uses, is one run of at most 8 bits (a 16-bit
bitmap without masks is 5-5-5, a 32-bit one 8-8-8 with a fourth byte), with a 40-, 108- or 124-byte info header,
bottom-up or top-down, with a palette of any length up to 2^bits entries; and the PNG and GIF files the photo
writers make. All within the picture picker's bounds: 4096 pixels a side, 4,194,304 pixels and 16 MiB. A recipe
over 1 MiB, or codestreams over 16 MiB together, also give null; whatever the package's size against the file's, it
is kept. `browserPictureJxlLayout(bytes)` says why a bitmap does not pack (`Error.reason`): `corrupt` (not a BMP file
or a DIB, cut short, pixels starting inside the palette, more palette entries than the depth has), `header` (another
info header, planes other than 1), `compression` (run-length coding, or bit fields on another depth), `bits` (2
bits, or masks that are not runs of at most 8 bits), `dimensions`, `size`; `browserPictureJxlPackTurns` answers the
reason for any file, with `png` or `gif` for a file of another form than the writer's and `stream` for image data
the writer would not have made.

**Bands.** The vendored encoder needs about 100 bytes of WebAssembly memory a pixel at effort 7 (measured in Node:
100 MiB for 0.79 MP, 206 MiB for 1.92 MP, 521 MiB for 4.19 MP; efforts 1 to 5 are no lighter than 434 MiB there) and
the decoder about 55 (48, 93 and 232 MiB). So a picture of more than 1,048,576 pixels
(`BROWSER_PICTURE_JXL_BAND`) that the packer encodes itself is cut into bands of `floor(1048576 / width)` rows, the
last of what is left, each its own codestream. A job (a pack with its check that the package rebuilds the file and
its thumbnail, or an unpack) makes one encoder and one decoder instance and uses them for every codestream, so its
codec memory is that of one band whatever the picture's size; the codec answers copies, never views of its memory,
so an instance is used again safely. An instance made for each band kept its memory until a garbage collection,
which the event loop's turns do not force: in Edge the renderer then grew by about 110 MB a band, 427 MB for a
4.19 MP pack on the phone profile ([measured](#packing-before-writing-measured)). The event loop turns between
codestreams where the caller allows it (`browserPictureJxlPackTurns`, `browserPictureJxlUnpackTurns`: the keeper's
worker, and the keeper without one). The tree's pictures (`{trusted: true}`) and a given codestream are never cut. A
picture of up to 1,048,576 pixels is one codestream, exactly the form before bands.

**Thumbnails.** With `{thumb: side}` the packer also makes a thumbnail: the picture fitted in `side` × `side`
pixels (never enlarged), each pixel the average of the pixels it covers (its alpha their mean, its colour theirs
weighed by alpha, which for an opaque picture is the plain average), as a bare lossless JPEG XL
codestream of the same settings, read like an Intro page's image (`browserPictureJxlPixels`).
`browserPictureJxlThumbTurns(parts, side)` makes one from a package without rebuilding the file.

Every bitmap of the asset tree has a 40-byte header, no compression and bottom-up rows. Every one packs within
the bounds but six filmstrip sheets taller than 4096 pixels, which pack with `{trusted: true}`.

### Unpacking an untrusted package

A package stored in a player's browser could be altered. Unpacking checks, in order, and refuses with
`Error.reason`:

1. the recipe: only the fields of its format, the types and ranges of every field, hex that is hex, and that
   `head` describes a layout (the same reader as packing) whose size, depth and pixel offset are the recipe's and
   whose rows, padding and tail add up to `size` (a PNG's `head` its signature and IHDR, a GIF's its header, table and
   descriptor, each with the recipe's size), `rest` and `alpha` only where the masks leave bits, the bands' rows and
   codestream lengths adding up (`recipe`); width and height within the bounds (`dimensions`); the codestreams at
   most 16 MiB (`size`);
2. each codestream's header (a band's against its rows), read bit by bit before it is decoded (ISO/IEC 18181-1 SizeHeader and
   ImageMetadata): a bare codestream (not the container format), its size equal to the recipe's (`dimensions`),
   8-bit integer samples, at most one extra channel that is a default 8-bit alpha, no XYB, RGB without an ICC
   profile (`codestream`). So a crafted package cannot make the decoder work on a size or a channel count the
   recipe does not state;
3. the decode (`corrupt` when the decoder gives nothing);
4. the lists, as they are applied (`recipe`): fixes and indices in increasing order inside the picture, entries
   inside the depth, defaults inside the palette and one per colour;
5. the SHA-256 of the rebuilt bytes (`checksum`).

Reading a blob checks it first: `corrupt` for another signature, non-zero reserved bytes, a recipe length past
the end or over 1 MiB, or JSON that does not parse; `version` for another version; `size` for a codestream over
16 MiB.

## The codec

jSquash's WebAssembly build of libjxl (revision `9f544641`), vendored in `web/vendor/`: its decoder
(the package has only a single-threaded one) and its single-threaded encoder, neither with SIMD. Package,
licences, pinning and refresh: [Browser dependencies](../setup/browser-dependencies.md#jpeg-xl-codec).

- **Loading.** `loadBrowserPictureJxl` imports the vendored loader and compiles the WebAssembly module on first
  use; nothing is fetched before. Each pack or unpack then makes a fresh instance from the compiled module and
  drops it after the call (about 1 ms in Node), so the memory a picture needed is released with the instance: one
  starts with 16 MiB and grows to about 48 MiB decoding a 1024 × 768 picture and to about 111 MiB encoding one. A
  damaged codestream makes the decoder return nothing, and the next call starts on a fresh instance anyway.
- **Synchronous use.** After loading, packing and unpacking are plain synchronous calls in Node, on the page's
  main thread and in a module worker (each measured below; Edge accepts the synchronous instantiation on the main
  thread too). Loading itself is asynchronous. A decode blocks the thread it runs on for its whole length.
- **Settings.** Lossless (`quality` 100: modular mode without XYB), effort 7, no faster-decoding tier
  (`BROWSER_PICTURE_JXL_SETTINGS`). Efforts 8 and 9 make files 1% and 2% smaller and take 1.5 and 12 times as long
  to encode. Tiers 2 to 4 and efforts 1 and 2 decode in about 0.3 to 0.5 s instead of 0.65 to 0.8 s, but their
  files are 14% to 63% larger than effort 7's, and for both pictures measured larger than brotli 11 of the bitmap;
  effort 3 saves a fifth to a quarter of the decode time for files 7% to 19% larger. In libjxl 0.12 the
  faster-decoding tiers cost far less (about 2% for the second tier, measured natively on the same machine).

| Effort, tier | KITCHEN.bmp | BEACH.bmp | Decode (KITCHEN; BEACH) | Encode BEACH |
| --- | --- | --- | --- | --- |
| brotli 11 of the bitmap | 830,291 | 1,310,541 | | |
| 1, 0 | 989,515 | 1,615,742 | 0.33-0.51 s; 0.33 s | 0.17 s |
| 2, 0 | 915,879 | 1,359,099 | 0.34-0.45 s; 0.31 s | 0.20 s |
| 3, 0 | 796,496 | 1,270,891 | 0.57-0.63 s; 0.59 s | 0.40 s |
| 4, 0 | | 1,235,560 | ; 0.74 s | 3.1 s |
| 5, 0 | 707,932 | 1,199,323 | 0.77-0.91 s; 0.69 s | 3.4 s |
| 6, 0 | | 1,196,770 | ; 0.69 s | 3.6 s |
| **7, 0** | **671,305** | **1,187,931** | **0.80-0.82 s (later median of five: 0.65 s); 0.76 s** | **7.3 s** |
| 7, 1 | 782,809 | 1,237,607 | 0.56-0.84 s; 0.52 s | 1.7 s |
| 7, 2 | 949,042 | 1,538,623 | 0.35-0.37 s; 0.48 s | 1.6 s |
| 7, 3 | 863,295 | 1,366,450 | 0.31-0.32 s; 0.31 s | 3.5 s |
| 7, 4 | 1,091,486 | 1,679,501 | 0.27-0.31 s; 0.29 s | 2.6 s |
| 8, 0 | | 1,179,780 | ; 0.68 s | 10.8 s |
| 9, 0 | | 1,160,714 | ; 0.71 s | 84.3 s |

Bytes of the codestream; Node 26, one process, the decoder alone (three decodes of KITCHEN per setting, one of
BEACH), one run per setting, so differences of a tenth of a second are within the noise.

## The asset tree

`resources/petz/` holds each of its 441 Windows bitmaps as a `.jxl` file and a recipe in the JSON record that describes
the file ([asset layout](asset-layout.md#pictures)); `tools/petz/assets/pictures.py` reads and writes them.

- **The file** is the bare codestream, nothing else: any JPEG XL viewer or paint program opens it.
- **The recipe** is the value `picture` in the resource's row of `module.json` or, for a plain file (wallpapers,
  the legacy textures, the Case skin), in its row of `index.json` `files`. It is the [recipe](#recipe) without
  `format`, which `index.json` states once (`pictures.format`), and for a palette bitmap `head` ends after the
  info header: the colour table (every byte from there to the first pixel row) is in `index.json`
  `pictures.palettes` under the key the recipe names in `palette`, the first twelve hex digits of the table's
  SHA-256. `tools.petz.assets.pictures.expand` puts a record and its table back into the full recipe.
- **Counts** (at the conversion): 441 pictures, 346 different ones (equal bitmaps are equal files, marked `sameAs`); 374 of
  8 bits, 62 of 24, four of 4, one of 1. 25 colour tables, 20,620 bytes, serve the 379 palette bitmaps; three of
  them serve 332. The 441 records are 161,171 characters of JSON together (a median record about 300); the largest,
  6,449, is the Beach's BEACH with its 320 `fixes`. 91 records have `defaults`, 46 `pad`, two `indices` (77 pixels).
- **Pictures inside plain files**: the help's four pictures (`help/pictures/`, the BMPs the help
  converter makes of `Petz5.hlp`) and the Petz 4 rows' two bitmaps (`breeds/<species>/restored-rows/`,
  with the icon stored for each of the two species, so 448 pictures; taken out of
  the restored rows' file, whose rows then leave `encoded` out), recorded under `pictures` in their file's
  row of `index.json` ([asset layout](asset-layout.md#pictures)): six more `.jxl` files, 602 bytes for 8,724 bytes of
  bitmaps, 447 in the tree.
- **Encoder.** libjxl 0.12.0's `cjxl`, `-d 0 -e 7 --faster_decoding=2 --num_threads=0`, from a PPM of the picture's
  colours: lossless, effort 7, the second faster-decoding tier, one thread. It is a development tool on the
  machine that extracts, converts or accepts (`PETZ_JXL_TOOLS` or `--jxl-tools DIR` names the folder of `cjxl` and
  `djxl`); the repository does not hold it and the build never runs it. Each stream is decoded again with `djxl`
  and compared with the PPM, then given to the packer (`{jxl}`), whose recipe is unpacked once more and compared
  with the bitmap, before anything is written. The same bitmap gives the same stream every time: three conversions
  of the tree (a scratch copy, a new extract from the installation, the tree in place) gave identical files.
  Without the tools nothing is stored: extract, `pictures`, `accept` and adding a legacy download stop and say how
  to name the folder. The vendored encoder packs only for a test that asks for it (`PETZ_JXL_ENCODER=vendored`; its
  streams decode more slowly, see [The codec](#the-codec)).
- **Decoder.** The build, `verify` and every other reader rebuild the bitmaps with the vendored decoder through
  Node (`tools/petz/picture_jxl.mjs`, which imports `web/shared/browser-picture-jxl.js`): up to six Node processes share the
  pictures, each bitmap is checked against its recipe's SHA-256 by the unpacker and then against the record of
  its resource or file by the build. So a build needs Node.js, and no other tool.
- **A picture a paint program saved** is read by `accept` with `djxl`
  ([Editing an asset](asset-layout.md#editing-an-asset)) and stored again as the tree's own stream.
- **A Windows bitmap saved in a picture's place** (the same folder and name, `.bmp` for `.jxl`) is taken by `accept`
  as that picture's new bitmap: encoded on the spot with `cjxl`, stored as the `.jxl` and its recipe once they rebuild
  the bitmap exactly, and the `.bmp` removed. A `.bmp` with no picture of its name is refused.

| Measured (development machine) | |
| --- | --- |
| Tree before, with `.bmp` files | 11,878 files, 410,086,924 bytes; the 441 bitmaps 110,250,728 |
| Tree after | 11,878 files, 337,258,610 bytes (18% less); the 441 `.jxl` files 37,213,542 (34%), the different ones 36,447,893 of 107,227,432 |
| 24-bit, 62 pictures | 95,512,506 to 33,335,503 bytes (35%); the 37 of 1024 x 768: 87,296,024 to 31,945,696 |
| 8-bit, 374 pictures | 14,732,914 to 3,877,018 bytes (26%) |
| JSON records of the tree | 12,510,309 to 12,718,920 bytes: the recipes, the colour tables, the new names |
| Against the vendored encoder at effort 7 | KITCHEN 692,826 bytes (671,305 there, +3.2%), BEACH 1,204,881 (1,187,931, +1.4%); the 435 pictures phase 1 measured: 34.26 MiB (33.04 MiB, +3.7%) |
| `cjxl` / `djxl`, one 1024 x 768 picture | 0.76 s and 44 MB / 0.15 s and 5 MB (KITCHEN) |
| Converting the tree (`python -m tools.petz.assets pictures`: 346 encodes, each checked twice) | 35 s on the idle machine, 1.3 GB peak over all processes |
| Unpacking all 441 for a build (346 decodes, six Node processes) | 16 s |
| Unpacking KITCHEN in one Node process, 30 times | 11 s, about 0.35 s each; 0.15 GB peak |
| A full build from the tree, into an empty directory | 91 s (148 s was measured for the `.bmp` tree while other work ran, so the two are not a comparison) |

## Player pictures

The pictures a player brings or makes are kept in this browser only as packages: frame and Wanted Poster pictures,
photos and postcards (BMP, PNG and GIF), pictures in `C:\Uploads`, and the Case skins and palettes of Local Files
([the stores and their records](../petz/interface/file-storage.md#pictures-kept-as-jpeg-xl)). No store holds a BMP, PNG or GIF: a file's
own bytes exist only in memory, when it comes in (the picker, the game's save, an upload, Local Files, a restored
backup) and when it goes out (the game's open, Back Up, a download, a crash report's attachment), rebuilt from its
package. `web/shared/browser-picture-keep.js` is the one place that packs and unpacks for them. A photo taken in the JPEG
XL format, used for every new camera capture and postcard, is no package: it is its own lossless `.jxl` file ([JPEG XL photos](#jpeg-xl-photos)).

- **Kept form.** A stored picture is `{jxl, sum, size}`: the [package blob](#package-blob), the package's SHA-256 and
  the file's length; a frame picture and a photo also keep `thumb`, a thumbnail of at most 160 pixels a side
  (`BROWSER_PICTURE_JXL_THUMB`, [What packs](#what-packs)) made with the package, which
  [File > Picture Gallery](../interface/picture-gallery.md) shows (decoded in the codec worker as its cell comes near
  the screen; a package stored before thumbnails gets one made in the moment and kept nowhere). The gallery's
  **JPEG XL** download is the package's codestream itself, copied out with no codec run: a bare lossless JPEG XL file
  that viewers show as it is (a palette picture as its colours, a Transparent photo with its alpha). A picture kept as
  bands of rows (over 1,048,576 pixels) is several codestreams, which is no single file; the gallery gives such a
  picture as a PNG and says so. A Local
  Files skin or palette is its record marked `packed` with the package as its Blob. The recipe names the file's
  SHA-256, which stays the picture's content ID in every store, so a frame picture's name
  (`C:\Petz\Pictures\<SHA-256>.bmp`) and every other key stay as they were.
- **What packs.** Every file the packer takes ([What packs](#what-packs)), whatever the package's size against the
  file's: the game's normalized BMP that a frame reads, every photo the game saves (its BMP, and the PNG and GIF of its
  photo writers) and the bitmaps paint programs write. A package is kept only once it has been unpacked again and
  compared with the file byte for byte (`packBrowserPictureTurns`, which otherwise answers why: the packer's reason,
  or `rebuild`). A file the packer cannot describe exactly is not stored, and the console names it: an upload of one
  stays in the game only until it closes, a BMP chosen for a frame that is not already the game's normalized BMP is
  not kept beside its picture (a backup then carries the picture as the game reads it), and a restored photo or upload
  of one is left out of the restore. A photo the game saves always packs.
- **When.** Before the picture is written, in the codec worker: until its package is stored, its file is only in
  memory. A frame picture is in the game's filesystem at once (the store's `commit` answers the game's file, and
  `stored`, which settles when the row is written), so the frame shows it without waiting; a photo is written once it
  is packed, after the page has offered its download; an upload and a Local Files skin or palette are written once
  they are packed. A tab closed inside that window has not stored the picture: the frame shows the game's own picture
  at the next start and forgets the file name, as for any missing picture file, so the player chooses the file again;
  the photo's number is free again, and its download is still in the player's downloads; the upload or skin is not
  there. Closing the game waits for the pictures being packed (`settled`). How long the window lasts:
  [measured](#packing-before-writing-measured).
- **Pictures stored before.** A record stored before this form (its BMP, PNG or GIF bytes; a BMP marked `plain`
  because it did not pack then; a phone's picture over a megapixel) is read as before and packed 20 seconds after a
  game start has mounted its store (`BROWSER_PICTURE_KEEP_QUIET_MS`), one picture at a time, in the codec worker; a
  package stored without a thumbnail is given one (`createBrowserPictureConversion`). At mount, the photo, upload
  and frame-picture libraries record which files still need conversion or a thumbnail, and a fully converted
  library schedules no further storage reads for that work; an older file is rechecked before conversion and again
  before the result is written, so a change made by another tab is preserved. The old bytes go only once their
  package has been rebuilt and compared with them byte for byte, in one transaction that first checks that the record
  still holds what was read, so a page that closes, a codec that fails or a newer write leaves the picture as it was
  and the next start tries again. One the packer cannot describe stays as it is, and the console names it ("A stored
  picture cannot be kept as JPEG XL and stays as it is: ..."). No database changed its version, and IDs, names,
  backups and downloads stay as they were.
- **Where the codec runs.** In a module worker, `web/shared/browser-picture-keep-worker.js`, started for a burst of jobs and
  ended 5 seconds after the last one, so that its memory goes with it. A picture over 1,048,576 pixels is packed and
  unpacked in [bands](#what-packs), one encoder and one decoder serving every band of a job, so a pack raised the
  browser's memory by 160 to 270 MB and an unpack by 50 to 110 MB at every size measured up to 4.19 MP, and the phone
  profile packs every size ([measured](#packing-before-writing-measured)). The page and, in the
  worker runtime, the game's worker each have a keeper. All keepers of all tabs share the named slots
  `petz-picture-codec.1`, `.2`, ... through Web Locks: one on a phone-class device (a mobile user agent, at most four
  logical processors or at most 4 GB of device memory), `BROWSER_PICTURE_KEEP_SLOTS` elsewhere
  (`browserPictureKeepSlots`), so no more codecs than that run at once. Packing and unpacking for a reader wait for a
  slot; work in the background (the pictures stored before) takes only the last slot and only while nobody holds it,
  trying again each second.
- **No worker.** Where a module worker cannot start (an older browser), every job runs on the calling thread, the
  event loop turning between codestreams; a worker that fails before its first answer is not tried again.
- **The game.** A starting game mounts each store's pictures in its filesystem as files listed with their file's size
  whose bytes are made when the game first opens them (`createBrowserPictureFiles`, the filesystem's `load`); a record
  stored before this form is mounted with its bytes until it is packed. The game opens files synchronously, so that
  open unpacks on the game's own thread (`unpackNow`), with the decoder loaded during the start. Frame pictures are
  also rebuilt ahead in the codec worker, newest first, while no more than 48 MiB of rebuilt pictures wait unopened
  (`BROWSER_PICTURE_KEEP_WARM_BYTES`), so a frame usually finds its bytes ready. Photos are only listed (the game's
  free-name search reads names); a packed upload or skin is rebuilt when the Editor, Postcards or the Case opens it.
  The ported code never sees a package.
- **Leaving the browser.** Back Up, a Local Files download and a crash report's saved-game attachment get each
  picture's own file, unpacked in the codec worker (frame pictures and skins one at a time, photos and uploads no more
  at once than the slots); the attachment counts a packed photo or upload by its file's size against its budget. A
  photo's download is the game's own bytes at the moment it saves. A BMP file chosen for a frame that is not already
  the game's normalized BMP is kept beside the picture (as a package too) and leaves with a backup as the file that
  was chosen; a PNG or JPEG XL file leaves as the game's BMP ([frame pictures in a backup](../interface/backup-and-restore.md#frame-pictures-in-a-backup)).
- **Restore.** A backup holds each picture as its file, whichever build made it. Restore packs each one before it
  writes it: a frame picture in its own transaction, one at a time; photos and uploads before their store's one
  transaction.
- **Damage.** A start, a read and Back Up check a stored package against its record before anything is decoded: its
  own SHA-256 (`sum`), and the file's SHA-256 and size that its recipe states. A Local Files skin, which has no `sum`,
  is checked by its recipe at a start and whole when it is read. A package that fails is reported as its store
  reports a damaged picture ("Stored picture checksum mismatch.", "Stored photo checksum mismatch.", "Stored upload
  checksum mismatch.", Back Up's "A stored frame picture is damaged.", a skin named among the Local Files that
  failed). One that passes those checks and still does not unpack is the same error in a read and in Back Up, and at
  the game's open a missing file, reported in the console. Where the decoder did not load for the stores, the game
  starts all the same: the start says so on the console ("Stored pictures kept as JPEG XL cannot be opened: the
  picture decoder did not load.", "Stored uploads ..."), and every packed picture is listed and opens as a missing
  file, reported as one that does not unpack; nothing stored changes. A frame whose picture is missing at its open
  shows the game's default picture and forgets the file name, as in the original
  ([browser storage](../petz/interface/file-storage.md#pictures-kept-as-jpeg-xl)).
- **Delivery.** The codec is part of every build of the game: the server sends the module, the keeper, its worker
  and the four codec files as STATIC routes (`application/wasm` for the modules), and the release build copies the
  two `.wasm` files and the notices beside its chunks and builds the codec worker as an entry of its own
  ([Browser dependencies](../setup/browser-dependencies.md#jpeg-xl-codec)), in both runtimes. Nothing is fetched before it is
  needed: the decoder when a store holds a package or a page names a `.jxl` image, the encoder only by the codec
  worker when it packs ([Download size](#download-size)).

### JPEG XL photos

Every new camera photo and saved postcard uses **JPEG XL**
([Petz Photo](../petz/interface/petz-photo.md#petz-photo-the-case-camera)). The Format selector is removed,
and legacy format preferences are ignored. Existing files are not migrated; gallery
downloads still offer JPEG XL, PNG, BMP and GIF. A new photo is `PetzPix\petz<n>.jxl`,
numbered apart from existing files with other extensions (256 JPEG XL captures), and its file is a plain JPEG XL picture: a bare
lossless codestream of the photo's pixels, effort 7 as packages are, with no recipe, which any JPEG XL viewer shows.
When a camera photo finishes encoding, the game compares the original PNG directly with the file then in PetzPix,
without copying the mounted PNG, and installs the encoded file only if the photo is still there with the same
contents.

- **Made off the game's step.** The game's photo step is synchronous, and an encode on its thread would be either
  slow or large: on five photos the game took in earlier checks (165 x 148 to 273 x 153 pixels, 37 to 102 colours),
  effort 2 and 3 gave files 2 to 3 times the PNG's size, effort 4 6.5 to 13 KB in 37 to 87 ms, effort 7 6.3 to 12.6 KB
  in 45 to 155 ms; an 800 x 500 room crop took 0.9 s at effort 4 and 1.7 s at effort 7 (Node 26, one process).
  So the game writes the photo writer's PNG of the photo under the `.jxl` name (its
  usual 12 to 40 ms), and the photo store makes the JPEG XL file of it in the codec worker (`browserPictureJxlPhotoTurns`,
  the keeper's `photo` job), keeps that, and puts it in the PNG's place in the game's folder, only while that file is
  still the one the game closed. Until then the PNG is the game's file; nothing reads it but the store. A postcard's
  Save, the one PetzPix file handed to the computer, is downloaded as that JPEG XL file once the store has made it
  (the store's `closed()` answers the file as stored); a store that failed hands nothing over and stops the game with
  its error.
- **Checked.** The codestream made is decoded again: the alpha must come back exactly and every colour as it was or
  one level of red darker (the vendored decoder's deviation, [The codec](#the-codec)); anything else, or a PNG the
  writer did not make, or more than 1,048,576 pixels (one file is one codestream), is not stored and fails the
  game's commit as a photo that cannot be packed does. The lossless encoder keeps the colour under a clear pixel
  (measured at efforts 3 and 7). Through the vendored codec and back, 22 photos of earlier checks (BMP and PNG, with
  and without background, Transparent ones) came back with no pixel changed, and the two browser checks' photos too.
- **Transparent.** A photo taken with the Transparent box has alpha 0 where nothing was drawn and the photo's fill
  (white) under it, in the picture's alpha channel. The encoder writes an alpha channel into every picture, so the
  store records `alpha` with the photo (made from the picture when a backup brings one back).
- **Read.** The gallery decodes a JPEG XL photo in the codec worker to show it, and converts it in the moment for a
  PNG (with its transparency), BMP or GIF download, for Put in a frame... and for Select a Picture's Picture
  Gallery... (the BMP the frame reads, on white). Those conversions carry the decoder's deviation in the rare colours
  it touches; the `.jxl` file itself is exact. The game's own uses of a photo (the dialog, Postcards) read the photo
  it holds in memory, not the file.
- **Kept and restored.** The store keeps the file and its thumbnail (`thumb`); a start mounts it as a plain file
  (the free-name search's probes open no package); a backup carries the `.jxl` file as it is, and a restore checks
  its header within the bounds of [Pictures that are only shown](#pictures-that-are-only-shown) and decodes it once
  for the thumbnail and `alpha`.

The fixed camera-format contract is covered by the photo settings tests: legacy
PNG/BMP/GIF preferences do not change JPEG XL capture, and unchanged or rejected
format requests neither write preferences nor notify subscribers. Encoding tests
retain PNG/GIF pixel, transparency, corruption and export coverage; they do not
require those formats to be selectable for camera storage. The focused encoding,
settings, worker-transport and native photo-storage suites pass 23 tests on Windows,
including the independent image-decoder check. That one decoder check is Windows-only;
this result adds component coverage, not new browser capture or hosted-build evidence.

### JPEG XL files a player chooses

Select a Picture (a picture frame's, a right-click; the Wanted Poster's, a click), Postcards' Browse For Picture and the
Picture Gallery's Add pictures... take a `.jxl` file from the computer besides BMP and PNG, so a picture the gallery
downloads as JPEG XL (a photo's own file, a frame picture's codestream) can be chosen again
([Petz Photo](../petz/interface/petz-photo.md#petz-photo-the-case-camera)).

- **Read.** `browserPictureJxlChosen(bytes)` takes any still JPEG XL picture the vendored decoder decodes, unlike the
  readers above: a bare codestream or the container format, lossless or lossy (XYB), with a colour profile or without,
  at any depth, grey or colour. It answers `{width, height, rgba}`: 8-bit sRGB samples (a colour profile converted by
  the decoder through skcms) and alpha, not premultiplied (opaque where the file has no alpha), the file's orientation
  applied (for orientations 5 to 8 the decoder answers the turned picture, its width and height changed places).
- **Checked before decoding.** The codestream's SizeHeader and the start of its ImageMetadata (in the container, the
  first `jxlc` or `jxlp` box) are read before the decoder sees the file, which is refused (`Error.reason`) when it is
  over 16 MiB (`size`), over 4096 pixels a side or 4,194,304 pixels (`dimensions`), an animation (`animated`), or has
  more than one extra channel (`corrupt`: more channels than a PNG has, and the decoder's memory grows with each). A
  file the decoder does not answer at that size, or on which it stops, is `corrupt`. An animation is refused
  as an animated PNG is, although the decoder would give its first frame (measured).
- **Where.** In the codec worker of the page's keeper (`browser-picture-keep.js`, its `chosen` job), in both runtimes,
  since the pickers are the page's: a job takes a codec slot like any reader (one at a time on a phone-class device),
  and Add pictures... adds its files one after the other. The keeper's module and the decoder load when the first
  JPEG XL file comes. Where no module worker starts, the job runs on the page's own thread.
- **Then.** The pixels become the BMP the game writes for a photo, a transparent pixel mixed with white as the PNG
  reader mixes one (`browserPictureRgbaBmp`, `web/shared/browser-picture-png.js`), and the file goes on as that BMP would:
  Select a Picture and Add pictures... normalize it as any picture (`normalizeBrowserPicture`, the width made a
  multiple of four), so a JPEG XL file and the same picture as a PNG or BMP are the same frame picture; Postcards
  answer it to the game as `<name>.bmp`, kept in `C:\Uploads`. The picker's messages are a PNG's ("This file is not a
  BMP, PNG or JPEG XL picture the game can use.", the size, the sides and "Choose a still PNG or JPEG XL picture, not
  an animated one."); an error that is not the file's (the codec could not load) is shown as it is.
- **Kept.** The frame picture store packs the normalized BMP as it packs any picture (effort 7, bands over 1,048,576
  pixels), and the `.jxl` file itself is not kept beside it, as a PNG is not; a backup carries the picture as the game
  reads it. The player's codestream is not taken as the package's either: the packer's option for a codestream made
  elsewhere is the asset tree's ([The package](#the-package)); a package's fixes hold true colours so that it rebuilds
  with any decoder that decodes its stream exactly, while the BMP stored here is made of the vendored decoder's
  colours, from which a stream's own colours cannot always be told ([Fixes](#recipe)); and most files could not be
  kept as they are (lossy, with a colour profile or in the container, with transparency, or a width that is not a
  multiple of four). Keeping a bare lossless opaque stream whose width is a multiple of four, after checking each of
  its colours against the decoder's deviation, would be possible; it is not done.
- **Measured** (Node 26, one process): 64 × 32 files written by libjxl 0.12's `cjxl`
  (lossless, lossy, with alpha lossless and lossy, grey, 16-bit in the container with a level box, an Adobe RGB (1998)
  profile, the container) and `jxl_from_tree` (orientations 2, 3 and 6) decoded in 18 to 60 ms each; the profile's
  colours came back converted (a red of 160 as 188), orientation 6 as 32 × 64, and a two-frame animation refused.

### Packing before writing, measured

Development machine (12 logical processors), headless Edge with the GPU off, one run each, an untracked
script that drives the keeper and the stores on a page of the project's own handler with no game: a desktop
page (2 slots) and the phone profile (Edge with an iPhone 13's user agent and screen: 1 slot, this machine's
processor, so a phone itself is slower). Another program kept the machine 15 to 75% busy. Each picture is a photo-like
24-bit bitmap with noise (a hard case for the encoder); the time is the keeper's answer (a pack includes its thumbnail
and the check that the package rebuilds the file), the memory the highest rise of the browser's renderer processes
over the page before it, sampled every 0.2 s (it includes the codec worker's start).

| Picture | Desktop: pack | Desktop: unpack | Phone: pack | Phone: unpack | Bitmap → package bytes |
| --- | --- | --- | --- | --- | --- |
| 1,024 × 768 (0.79 MP, 1 band) | 5.9 s, +235 MB | 0.50 s, +53 MB | 5.8 s, +234 MB | 0.58 s, +55 MB | 2,359,350 → 944,740 (thumbnail 16,319) |
| 1,280 × 960 (1.23 MP, 2 bands) | 6.9 s, +201 MB | 0.91 s, +69 MB | 6.6 s, +185 MB | 0.75 s, +65 MB | 3,686,454 → 1,436,295 (thumbnail 15,881) |
| 1,600 × 1,200 (1.92 MP, 2 bands) | 11.2 s, +233 MB | 1.1 s, +102 MB | 10.5 s, +266 MB | 1.1 s, +80 MB | 5,760,054 → 2,371,679 (thumbnail 18,411) |
| 2,048 × 1,536 (3.15 MP, 3 bands) | 16.5 s, +159 MB | 1.8 s, +111 MB | 16.1 s, +256 MB | 2.0 s, +78 MB | 9,437,238 → 3,760,499 (thumbnail 18,345) |
| 2,048 × 2,048 (4.19 MP, 4 bands) | 21.5 s, +223 MB | 2.6 s, +112 MB | 21.3 s, +233 MB | 2.4 s, +61 MB | 12,582,966 → 5,004,752 (thumbnail 25,223) |

Every size packs on the phone profile, and the rise does not grow with the picture's size. With a codec instance made
for each codestream instead (the same script, in the same series of runs) it grew by about 110 MB a band: for 4.19 MP a pack rose
445 MB on the desktop and 427 MB on the phone profile, an unpack 126 MB and 288 MB; hence one encoder and one decoder
per job ([Bands](#what-packs)).

The window in which a picture exists only in memory: a 1,024 × 768 frame picture is stored after 4.5 s (the frame had
the picture after 0.06 s) on the desktop and 4.3 s (the frame had the picture after 0.06 s) on the phone profile;
2,048 × 1,536 after 16.7 s (the frame had the picture after 0.02 s) and 16.5 s (the frame had the picture after 0.02
s). A BMP photo of 320 × 240 after 0.48 s and 0.52 s; 640 × 480 after 1.6 s and 1.6 s. The browser check
(`tests/petz/check_browser_picture_keep.py`, smooth synthetic pictures, which pack faster) saw a 1,024 × 768 frame picture
with its kept file stored after 4.0 s on the desktop and 4.4 s on the phone profile (two pictures packed), a BMP, PNG
and GIF photo after 0.27 s, 0.38 s and 0.25 s, and a 1,440,054-byte Case skin after 1.3 s; no row held the file's own
bytes at any moment.

**Measured with the form before** (each picture written as its BMP and exchanged for its package 20 seconds later; a
start reads packages as it does now), development machine, headless Edge with the GPU off, one run each, a
scratch script that drives the game: KITCHEN.bmp (1024 × 768, 24-bit, 2,359,352 bytes, two bytes after its pixels) chosen for the Wild
West's Wanted Poster, then a reload and the room entered again. Memory is the private bytes of the browser's renderer
processes, sampled every 0.2 s. Before is the same build without the keeper.

| | Main thread, before | Main thread, after | Worker, before | Worker, after |
| --- | --- | --- | --- | --- |
| Use picture until the poster shows it | 0.17 s | 0.12 s | 0.17 s | 0.28 s |
| Stored | BMP, 2,359,350 bytes | package, 671,594 bytes, and the chosen file as BMP until its turn | BMP | the same as on the main thread |
| Package written, after Use picture | | 11.8 s | | 29.5 s |
| Memory while adding: at the start, highest | 1,268, 1,425 MB | 1,338, 1,654 MB | 1,377, 1,482 MB | 1,531, 1,779 MB |
| Reload until the game runs | 30.4 s | 13.7 s | 32.4 s | 27.0 s |
| Entering the room whose poster shows it; again after another room | 4.49 s; 3.66 s | 3.50 s; 3.27 s | 4.16 s; 3.44 s | 4.52 s; 3.64 s |
| Memory, reload and rooms: highest | 1,398 MB | 1,528 MB | 1,317 MB | 1,403 MB |

The poster shows the same pixels in every run. Adding a picture costs no time the player waits for. The package is
written later (when the 20-second wait of the start or of the commit ends, whichever comes first), and the adding
window then lasts until it is written and includes that pack: memory rose 316 MB in it on the main thread and 248 MB
in the worker runtime, against 158 and 105 MB before, when the window ended after about 5.5 s. A start with a package
reached 86 to 131 MB more at its highest (the decoder, and the picture rebuilt ahead in the codec worker), and
entering the room took no measurable extra time; whether the poster's open found its bytes already rebuilt was not
recorded. Reload times vary with what else the machine ran (other browser checks ran at times), so these single runs
are no comparison of start times.

## Shipped pictures

Every byte file of the application bundle ([bundle v2](../setup/assets-and-running.md#native-application-resource-bundle))
that holds pictures of the asset tree travels and is kept only as its *JPEG XL form*. The asset directory a build
writes (`build/resources/petz`, which the development server sends), the runtime export, the image and its HTTP sidecars hold
no plain copy of such a file, and the browser keeps the form. The browser rebuilds a byte file from its form when the
game needs the file (the files of the start during the start, a room's file when the room is first entered), checks
it against the byte file's size and SHA-256, and gives the game the same arrays as the plain file would; the rebuilt
bytes live in the game's memory only, for that session. The game's code never sees JPEG XL.

### The form

`web/shared/browser-packet-form.js` (formerly `web/petz/native-application-jxl.js`; Oddballz's start packets
use it too, docs `oddballz.md` "The packets of a start") reads it and `tools/petz/bundle_jxl.py` writes it. Integers are uint32, little-endian:

| Part | Contents |
| --- | --- |
| header | `PZJF`, the version (1), three zero bytes, the number of places *n*, the number of packages *k* |
| *n* places | the offset in the byte file, the length and the package of a picture; offsets increasing, places apart |
| *k* lengths | the length of each package |
| the rest | the byte file's other bytes, in order |
| *k* packages | [package blobs](#package-blob), each placed wherever its picture lies (equal pictures share one) |

Reading it checks the layout before anything is decoded (the signature, version and reserved bytes, at least one
place and no more packages than places, places in order and inside the byte file, every package used and at least a
header long, the parts adding up to the form's length); anything else is not a form (`Error.reason` `form`).

What is taken out: the tree's bitmaps ([the asset tree](#the-asset-tree)) where they lie verbatim in the byte file,
that is RT_BITMAP and BMP resources of the modules and loose `.bmp` files (wallpapers, the legacy textures, the Case
skin). They are found at the ranges the bundle's packets refer to (`$nativeBytes`) and at the RT_BITMAP and BMP
resources of every module the manifest lists as shipped whole (`modules`; a picture that no packet reads still travels
inside its module), each by its length and SHA-256 against the tree's records. A package is the tree's `.jxl` file
(so the stream the browser decodes is the tree's `cjxl` 0.12 stream, second faster-decoding tier) with the recipe of
its record; the tree records an RT_BITMAP resource as the `.bmp` file its kind writes, so that recipe loses the
14-byte file header and takes the resource's size and SHA-256. Filmstrip sheets stay in their byte files: a module
holds their frames (FLM), not the sheet.

The bitmaps the strings table carried as base64 text travel as bytes (`BYTE_KEYS` of
`server/petz/native_application_bundle.py`: `ui`, `splash`, `media`, `palette`, `bunnyLooks`): the UI's 12, the splash's 3,
the shell media's 3 and the palette's 1 (4,891,920 bytes) lie in the byte files `@ui`, `@splash`, `@media` and
`@palette`, and the bunny's looks' 4 (9,424 bytes) are read from `Petz 5 Rez.dll#core`, whose bytes they are; all of
them travel in forms. Their readers take the bytes as before the text (`web/petz/native-application-ui-resources.js`,
`native-application-splash-resources.js`, `native-shell-media-resources.js`, `native-palette-resources.js`,
`native-bunny-looks.js`). The Petz 4 rows' bitmaps in `@breeds` are found by the records in their file's row ([the
asset tree](#the-asset-tree)), the DIB as the DIB. So 64 byte files travel as forms (59 before), and the strings
table went from 9,041,221 to 2,422,185 bytes. The strings table and the five files together are 3,902,622 bytes
instead of 9,538,633, 1,682,793 instead of 2,174,649 with gzip and 1,520,287 instead of 1,811,027 with brotli (290,740
bytes less to download); the bundle went from 347,917,420 to 342,277,465 bytes. What still travels plain: the two
RT_ICON images of the program's icon (296 and 744 bytes, `program/icons/100.ico`), as base64 in the strings table;
the tree keeps icons as `.ico` files.

### The help's pictures

The help packet (`help/petz5-help.json`, which the build writes beside the bundle) sends each of its four pictures as
a [package blob](#package-blob) in base64 (`jxl`) instead of the BMP (`data`): `help_pictures` of
`tools/petz/bundle_jxl.py` takes the tree's picture recorded for the BMP's SHA-256 (`help/pictures/<name>.jxl`) and checks
with the vendored decoder that it rebuilds the BMP exactly. A picture the tree does not hold stops the build, which
never encodes. The help viewer both games share (`web/shared/browser-help-viewer.js`) rebuilds the BMPs in memory with
the picture keeper when the help is first opened, before it shows a topic; one that does not rebuild is named on the
console ("Help picture bm1: its JPEG XL package does not rebuild it."), the viewer says the help could not be loaded
and the page's calm window reports it. The
packages carry their recipes, whose colour tables are hex, so the packet grew from 534,283 to 540,055 bytes (700
more with gzip, 319 with brotli).

Oddballz's help (`ODDZHELP.HLP`) is the same: its tree keeps the five pictures the converter makes of it as
`help/pictures/bm0.jxl` to `bm4.jxl`, recorded under `pictures` in the help file's row of `index.json`
(`help_pictures` of `tools/oddballz/assets/extract.py`, with libjxl's tools: `extract`, or
`python -m tools.oddballz.assets pictures` for a tree extracted before). The bundle step puts each in the converted
help (`help/oddballz-help.json`) as a package blob in place of the BMP, from the record that names the BMP's SHA-256,
without decoding it again (as every picture of the Oddballz bundle: the page checks each rebuilt BMP against its
SHA-256); a picture the tree does not hold stops the bundle and names that command.

### Where the forms are written

The bundle's export, `export_application_bundle` in `server/petz/native_application_bundle.py`, given the tree's pictures
(`tree_pictures` of `tools/petz/bundle_jxl.py`), puts every byte file that holds at least one of them together in memory as
before and then:

1. writes the file's form, `<SHA-256>.bin`, in its place; the plain byte file is never written;
2. rebuilds every form in Node through the browser's own code (`tools/petz/bundle_jxl.mjs`: the form reader and the picture
   keeper of the player's pictures, which without a worker unpacks between two turns of the event loop; up to four
   processes) and compares it with the byte file's SHA-256; a form that does not give its byte file back exactly
   stops the export before the manifest is written.

The build (`python -m tools.petz.assets build`, `tools/petz/assets/build.py`) does this with the tree it builds from, and so
does `python -m server.petz.native_application_bundle` with the checkout's `resources/petz/` (`--tree DIR` names another; without a
tree it says so and writes the byte files as they are). The manifest's row of such a file is `{"name", "size",
"sha256", "jxl": {"file", "size", "sha256"}}`: the size and SHA-256 of the byte file the form rebuilds, and no
`file`. Every byte file with pictures becomes a form, whatever the sizes: the forms of four are larger raw than their
files (the toys' `Toyz` by 970 bytes, the legacy textures twice by 1,975, the room icons of `@heads` by 1,856), and
31 travel in more bytes with brotli than their plain files would, 55,005 bytes together: the Case skin (`@suitcase`:
brotli makes 39,962 bytes of its flat 800 × 600 bitmap, the form 59,043) 19,081 of them, `Petz 5 Rez.dll#core`
10,700, `Catz 5 Rez.dll` 5,450, the small garments' `Clothes` 5,297, `@heads` 1,818, and 26 breed and texture files 8
to 1,320 each. No plain copy is kept for them either.

The runtime export (`python -m server.petz.runtime_assets`) copies the files the manifest names, so it copies the forms and
never a plain copy; `load_runtime_assets`, the production server's start check (`deploy/server.py`) and the HTTP
sidecars (`tools/shared/prepare_http_compression.py`) take a form row's form as its file, and a row that names a form and a
plain file is refused. The development server (`python -m server.shared.server`) sends `build/resources/petz`, so a browser on it gets
what the image sends: the forms, and a plain copy of a picture file is not there to ask for.

A reader on this machine rebuilds a form in memory through Node: `byte_file` and `read_reference` of
`server/petz/native_application_bundle.py` (`rebuilt` of `tools/petz/bundle_jxl.py`), which tests use; nothing plain is written.

### In the browser

`web/petz/native-application-loader.js`, for a row with a form:

- the form is taken from the loader's cache (`petz-native-application-packets-v2`, by its verified mark), or fetched
  (`<form>?nostore`), checked against its size and SHA-256 and kept in that cache as it was sent;
- when the file is needed, it is rebuilt from the form by the picture keeper (`web/shared/browser-picture-keep.js`) in its
  codec worker, which every tab and the player's pictures share: no more than two decode at once on a computer and one
  on a phone-class device (its Web Locks slots), one decode per job of the worker; a realm never queues more pictures
  at the keeper than it has slots (the rest wait in `native-application-jxl.js`), so both slots stay busy. The rebuilt
  file is admitted only when its size and SHA-256 are the manifest's, then cut into the game's arrays as before and
  let go. It is never stored: not in that cache, not anywhere else;
- a plain copy of such a byte file that an earlier bundle left in the cache is deleted when the bundle is opened (the
  loader keeps only the files the manifest names, and it names the form);
- the form reader and the keeper are imported while the first files download, once the manifest names a form, and
  each form of the start is rebuilt as soon as it has arrived, while the other files still download.

The keeper retains every active codec worker in an owned set until its job settles. An event-handler closure
alone is not its owner: Firefox could lose both nested workers during startup without returning a result or an
error. A reply removes the active reference and returns the worker to the idle pool; worker failure, cancellation and
closing the keeper terminate active workers, clear their handlers and release their slots. Foreground work has a
120-second deadline covering both the Web Locks wait and the codec job. `unpack(bytes, {signal})` also accepts
caller cancellation; cancellation does not retry a timed-out worker on the game thread.

Picture-only forms reserve their expanded destination when the first decoded picture is ready. A queued form can therefore be cancelled before allocating that buffer. In the inspected bundle this applies to five forms, including the 1,440,056-byte Supply Case form. Forms with literal gaps snapshot those bytes before reporting progress. Repeated pictures decode once and copy into each original position. The Case provider also takes ownership of the verified skin from an exclusive startup packet. This avoids a separate 1,440,056-byte copy. Public callers and packets sharing the skin still receive isolated data. Failed validation leaves the source available for retry. Device-level peak memory and iPhone startup still need a browser run.

The loader separately bounds checksum verification and image preparation to 120 seconds without progress. Image
preparation renews that deadline when a picture package completes, so a large file that continues making progress
can take longer overall. `rebuildNativeApplicationJxl(form, size, keeper, {signal, onProgress})` reports
`{done, count}` initially at zero and after each distinct package has been decoded, checked and copied to every
placement. A failed or cancelled rebuild aborts sibling jobs and removes its queued pictures; later rebuilds can
use the same slots. Late results cannot update the cancelled rebuild or its progress.

Loader `rebuild` events carry `resource` and `images: {done, count}`, including through named-module watchers.
The page shows this preparation separately from verification ("Preparing game files", [Interface](../interface/README.md)
"Loading text"), with the completed parts of all files in work counted together and the resource count; a
verified file reports `completed: true` after its file count advances. A verification timeout names the resource
and phase and fails the load instead of leaving its last count on screen. These changes retain the form and
rebuilt-file integrity checks. See [Firefox worker-lifetime evidence](../petz/testing/startup-and-loading.md#firefox-resource-loading-worker-lifetime)
for the local browser checks and their scope.

Each file submits only as many picture jobs as the decoder can accept. On the local prepared build, the Clothes file contains 55 distinct picture packages and the core resource file contains 54. In a 48-picture test, a one-slot loader previously installed 48 cancellation listeners at startup. It now holds one, or two with a two-slot decoder. Every picture is still rebuilt and checked. A failure or cancellation stops the remaining work.

When the game needs which file ([rooms on demand](../setup/assets-and-running.md#load-on-demand-rooms)):

- `all` (the default): every byte file is downloaded before the game is made, as before. The start set (every file
  no room owns: the Intro's `Intro Retail.dll`, the Case skin, `Petz 5 Rez.dll#core`, the breeds, toys and garments,
  the room icons) and the Family Room are rebuilt during the start, and the saved room before Oberon initialize. The
  other rooms' forms are only downloaded: kept in the loader's cache, or held in memory where that cache does not
  keep them; each is rebuilt when its room is first entered, through the gate of rooms on demand (the world held, the
  line "Loading <room>… n%"), without a request. The start's asset store has mode `all`: the gate without the
  background download.
- `rooms`: as before. The start set and the Family Room at the start, the saved room before initialize, every other
  room when it is entered (downloaded then, or taken from the cache the background download filled, and rebuilt).
- `shadow`, and `loadNativeApplicationPayload` (tests, tools), rebuild every form before the start.

**When a form does not rebuild its file** (the picture decoder does not load, a picture does not unpack, the rebuilt
file is not the manifest's), the console names the byte file and why, for example "Native application resource
Area/Kitchen.env: its JPEG XL form does not rebuild the file (the picture decoder did not load).", and the load fails
(`Error.jxl`): a start stops with the page's error dialog, as for a file that cannot be loaded; at a room's gate the
store does not wait for a connection but fails the held world, and the page shows the same dialog. There is no plain
file to fall back on. A form the server does not have or sends damaged fails as any byte file does (at a room's gate:
"The game was updated - reload this page." for a 404, the waiting line for a network failure).

### Delivery

- **Routes and caching.** A form is a `<SHA-256>.bin` file of the bundle: both servers answer it on the bundle's route
  as `application/octet-stream`, the production server `immutable` (or `no-store` with `CDN-Cache-Control` for
  `?nostore`), and a CDN that caches `.bin` keeps it ([Loading and refresh caching](../setup/docker.md#loading-and-refresh-caching)).
- **Compression.** `tools/shared/prepare_http_compression.py --kind bundle` makes gzip and brotli for every bundle file, the
  forms among them, as before; a form is mostly JPEG XL streams, so brotli takes less off it than off a byte file.
- **Release build.** The form reader is a chunk the loader imports when a manifest names a form; the codec files and
  the keeper's worker are there already ([player pictures](#player-pictures)).
- **Image.** The container workflow's build (`tools.petz.assets build`) writes the forms from the checked-out tree; the
  export and the sidecars take them as they are ([ci.md](../setup/ci.md), [Optional local image build](../setup/docker.md#optional-local-image-build)).

### Measured

The development machine (12 logical processors), the tree's bundle. VS Code, the antivirus and other
work kept the machine 20 to 60% busy during these runs; the load is noted with each timing.

**What travels as a form.** 59 of the 156 byte files hold pictures of the tree: the 16 room files (the Editor's among
them), 32 breed files, `Intro Retail.dll`, the Case skin (`@suitcase`), `Petz 5 Rez.dll#core`, `Catz 5 Rez.dll`,
`Dogz 5 Rez.dll`, the toys (`Toyz`), the small garments (`Clothes`), the room icons (`@heads`), the wallpapers and the
legacy textures twice. Together 267,490,728 bytes (92,960,678 of them pictures; 287 different pictures, the largest
side 1024, so the keeper's player bounds take every one); as forms 208,020,192 bytes. The other 97 byte files, the
packets and the strings are the files of a build without the tree, byte for byte.

**Sizes** (bytes; before: the bundle and the export as `build/resources/petz` and the image held them before this change,
every file plain; after: forms only; gzip and brotli are the production sidecars, `tools/shared/prepare_http_compression.py`):

| | Before | After | Less |
| --- | --- | --- | --- |
| Bundle, raw | 407,387,956 | 347,917,420 | 14.6% |
| Bundle, gzip sidecars | 226,655,380 | 204,418,516 | 9.8% |
| Bundle, brotli sidecars | 164,962,920 | 152,138,936 | 7.8% |
| The export (bundle, help, voice, notices) | 638,419,250 | 578,954,525 | 9.3% |
| The image's assets: the export and every sidecar | 1,030,140,420 | 935,614,847 | 9.2% |
| The 59 byte files with pictures: raw, gzip, brotli | 267,490,728; 150,940,256; 111,081,225 | 208,020,192; 128,703,392; 98,257,241 | |

The help packet's sidecars (102,870 bytes) are the same in both. Per set, in MiB with brotli (the start set is what a
start with rooms on demand loads: every byte file no room owns, and the Family Room; a room's files include the
`Petz 5 Rez.dll` segments of its mini-game, which hold no pictures of the tree):

| | Byte files | Forms | Raw before | brotli before | Raw after | brotli after | Less |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Whole bundle (`all`) | 156 | 59 | 388.52 | 157.32 | 331.80 | 145.09 | 7.8% |
| Start set of `rooms` | 132 | 44 | 198.91 | 70.02 | 191.18 | 68.54 | 2.1% |
| Family Room | 1 | 1 | 15.12 | 6.08 | 10.85 | 4.60 | 24.4% |
| Adoption Center | 1 | 1 | 10.01 | 4.81 | 5.53 | 3.96 | 17.7% |
| Nursery | 1 | 1 | 8.83 | 4.54 | 5.86 | 3.89 | 14.4% |
| Kitchen | 1 | 1 | 6.49 | 2.25 | 3.32 | 2.10 | 6.7% |
| Arabia | 3 | 1 | 33.67 | 13.69 | 30.77 | 12.56 | 8.3% |
| Back Yard | 1 | 1 | 13.84 | 6.29 | 9.59 | 5.33 | 15.3% |
| AsianTemple | 4 | 1 | 47.07 | 19.54 | 42.76 | 17.82 | 8.8% |
| Fantasy Castle | 4 | 1 | 33.83 | 13.32 | 31.31 | 12.09 | 9.2% |
| Beach | 1 | 1 | 14.74 | 7.18 | 11.31 | 6.56 | 8.6% |
| Salon | 1 | 1 | 13.58 | 4.68 | 8.56 | 3.89 | 16.8% |
| Haunted Mansion | 4 | 1 | 28.89 | 9.90 | 27.39 | 9.40 | 5.0% |
| South Seas | 1 | 1 | 9.75 | 5.81 | 6.23 | 5.11 | 12.0% |
| Snow Scene | 1 | 1 | 9.18 | 3.48 | 5.72 | 3.02 | 13.3% |
| Circus | 1 | 1 | 8.66 | 3.96 | 6.08 | 3.66 | 7.5% |
| Wild West | 3 | 1 | 39.05 | 13.84 | 35.89 | 13.42 | 3.0% |
| Editor | 1 | 1 | 4.04 | 1.59 | 2.30 | 1.31 | 17.5% |

**Building and publishing.** The forms add about 14 s to a build: reading the tree's records 3.3 s, finding the
pictures 1.2 s, writing the forms 0.4 s and rebuilding all 59 in Node on four processes 9.1 s (the machine about half
busy); the bundle's export with forms took 33.7 s in all, and its manifest was the build's byte for byte. A whole
build into an empty directory took 304 s (peak 2.8 GB over its processes, the machine about two-thirds busy at its
start). The export only copies (23 s). The bundle's sidecars, made
fresh over the export (no earlier output to take from), took 1,346 s for 201 gzip and 201 brotli files (the machine
about two-thirds busy at the start). Brotli of the 59 byte files with pictures alone, `tools/shared/http_brotli.mjs` on
four threads with the machine about a sixth busy, took 232 s for the plain files and 145 s for the forms: the
publish job compresses for about a minute and a half less and builds for about 14 s more.

**Rebuilding.** The build rebuilds every form and compares it with the byte file before it writes the manifest. The
loader itself (`openNativeApplicationBundle`, every byte file, `payload()`), served from the bundle with forms, asked
for the 59 forms and for no plain file, said nothing on the console, and gave a payload whose 29,791 arrays and long
strings have the same SHA-256 at the same places as the payload from the plain bundle; in Node, on one thread, the
load took 20.7 s against 2.0 s, the difference being the decoding of every picture once. Tests that read byte files
directly now rebuild them through Node: `published_scenes` of `tests/petz/check_browser_native_goto.py` (16 room files)
took 26.0 s against 9.9 s, and the real comparison of `tests/petz/test_native_application_bundle_equivalence.py` (every
byte file) 34 s against 7 s.

**In the browser** (headless Edge with the GPU off; the development server on a free port with the measured asset
directory and the same code before and after, so the bundle is the only difference: before is the bundle as
`build/resources/petz` held it before this change, every file plain, after the bundle with forms; `skipPregame`, a fresh
profile; a scratch script). A player without pets is moved to the Adoption Center by the first update, so a start
ends when the Adoption Center has run 20 updates with the loading line gone; then the Go To request of AsianTemple
(the first entry of a room after the start: four pictures, three of 1024 × 768) and of the Beach (a room change: four,
three of 1024 × 768), each until the room has run 10 updates; then a reload with the files in the loader's cache.
Memory is the private bytes of the renderer processes, sampled every 0.2 s. One run each, the machine 23 to 49% busy
with other work (VS Code mostly); an earlier round of the same runs with heavier load from other work gave the same
differences, apart from two runs that overlapped someone else's heavy work.

| `all` | Worker, before | Worker, after | Main thread, before | Main thread, after |
| --- | --- | --- | --- | --- |
| Page start until the first room plays | 34.7 s | 32.5 s | 21.4 s | 20.8 s |
| of it, from Run | 30.2 s | 28.4 s | 17.2 s | 17.2 s |
| First entry of a room (AsianTemple) | 1.3 s | 2.6 s | 1.2 s | 1.9 s |
| A room change (the Beach) | 2.3 s | 3.0 s | 2.1 s | 2.8 s |
| Return visit until the first room plays | 22.2 s | 26.7 s | 15.9 s | 18.8 s |
| Peak memory: first visit and rooms; return visit | 1,447; 1,384 MB | 1,470; 1,326 MB | 1,478; 1,376 MB | 1,447; 1,383 MB |
| Room waits of the store | no store | 3, 3.2 s | no store | 3, 2.8 s |
| Machine busy before; after (%) | 26; 39 | 36; 38 | 36; 49 | 35; 41 |

| `rooms` | Worker, before | Worker, after | Main thread, before | Main thread, after |
| --- | --- | --- | --- | --- |
| Page start until the first room plays | 26.2 s | 26.8 s | 18.4 s | 21.3 s |
| of it, from Run | 20.9 s | 22.9 s | 14.8 s | 17.5 s |
| First entry of a room (AsianTemple) | 1.8 s | 2.6 s | 1.7 s | 2.4 s |
| A room change (the Beach) | 2.7 s | 3.3 s | 2.2 s | 3.1 s |
| Return visit until the first room plays | 21.2 s | 24.2 s | 15.3 s | 19.9 s |
| Peak memory: first visit and rooms; return visit | 1,376; 1,183 MB | 1,564; 1,560 MB | 1,271; 1,350 MB | 1,449; 1,355 MB |
| Room waits of the store | 3, 0.6 s | 3, 3.4 s | 3, 0.7 s | 3, 3.4 s |
| Machine busy before; after (%) | 34; 27 | 26; 29 | 26; 30 | 23; 26 |

| | Worker, before | Worker, after | Main thread, before | Main thread, after |
| --- | --- | --- | --- | --- |
| Page start until the Run button (median of three) | 4.1 s | 3.8 s | 3.9 s | 3.5 s |

What the decoding costs. A start decodes the start set's 185 different pictures (2.06 megapixels together; the
largest is the Case skin's 800 × 600) and those of the Family Room and the Adoption Center, nine with seven of 1024 ×
768: about three seconds of the two codec workers, by the decode times under [Speed](#speed) (an estimate). A first
visit with `all` hides it behind the downloads it overlaps, so it takes as long as before; with `rooms` there is less
to overlap. A return visit, which before read every file from the cache with nothing else to do, waits for it: 3 to
4.6 s more. Each first entry of a room waits for its pictures, three or four of 1024 × 768 on two workers: 0.6 to 1.3
s more than before, the store's waits 2.8 to 3.4 s for three rooms where they were 0.6 s; a later entry of the same
room waits for nothing. With `all` the peak memory is the same within the noise; with `rooms` it was 178 to 188 MB
higher in these runs (why was not looked into). Until the Run button nothing of the bundle is loaded, and the figures
are the same within the noise.

**Decode slots**: how many codec workers a desktop runs at once (`BROWSER_PICTURE_KEEP_SLOTS`; a phone
keeps one), tried at 2, 3 and 4 by an untracked script that serves the keeper's file with the number changed:
a cold start with rooms delivered on demand, then the first entry of the Asian Temple and of the Beach, each until the
room has run 10 updates, 3 runs of each, interleaved; the time is the two entries together, the memory the highest of
the renderer processes over the two entries. Other programs kept the machine 47 to
100% busy.

| Slots | Main thread: two first entries, peak | Worker: two first entries, peak |
| --- | --- | --- |
| 2 | 6.1 s (5.2 to 7.6), 1,346 MB | 6.7 s (5.8 to 8.3), 1,439 MB |
| 3 | 6.0 s (4.5 to 7.5), 1,504 MB | 5.9 s (4.7 to 6.9), 1,586 MB |
| 4 | 5.7 s (4.8 to 6.6), 1,549 MB | 7.0 s (5.9 to 8.6), 1,622 MB |

No count was clearly faster: the runs of one count spread wider than the counts differ, while three slots held about
150 MB more at the peak than two, and four about 200 MB more. The keeper keeps two. On an idle machine more slots may pay; that was not measured.

## Pictures that are only shown

`browserPictureJxlPixels(bytes)` gives the pixels of a JPEG XL file that is only shown, with no recipe and no bitmap
behind it: an Intro page's `.jxl` image
([deployment settings](../setup/deployment-settings.md#intro-pages-webcontentintro-page-nmd)). It takes a bare codestream or
the container format (the codestream is found in the first `jxlc` or `jxlp` box without decoding) and reads the
header before decoding as unpacking does, an alpha channel allowed: 8-bit integer samples, at most one extra channel,
which must be an 8-bit alpha, no XYB, RGB without an ICC profile, at most 4096 pixels a side, 4,194,304 pixels and
16 MiB. It answers `{width, height, rgba}` as the vendored decoder gives them, so the 0.48% of colours that decoder
gives one level of red darker are shown so; anything else is refused (`Error.reason` `corrupt`, `size`,
`codestream`, `dimensions`) and the page keeps its original picture, with a console warning.

`web/petz/browser-intro-pages.js` sends an image whose name ends in `.jxl` there, through the picture keeper
(`browser-picture-keep.js`, its `pixels` job) so that the decode runs in the keeper's codec worker, and every other
image to the browser's own decoder. The page reads the Intro pages when it loads, in either runtime, and the picture
module and its decoder are fetched only when a page names a `.jxl` image. Transparent pixels show the face the dialog is drawn with, `#d4d0c8`
(`INTRO_PICTURE_FACE`, the classic dialog style's), so a picture with a transparent surround sits on the dialog
without a box of another grey.

The Welcome page as shipped shows the project's logo, `web/content/images/petz5-reframed-logo.jxl`: 720 × 405 pixels
with an alpha channel (a transparent surround), 162,298 bytes, drawn at 359 × 202 in the page's 409 × 202 picture
area. Its full-size masters are in `resources/shared/branding/` in the code repository (`petz5-reframed-logo.jxl`, 707,544 bytes, and
`petz5-reframed-logo-transparent.jxl`, 542,311 bytes); nothing serves or reads them. The engine artifact carries the
`.jxl` files of `web/content/images` and no other file of that folder (`tools/shared/build_game_artifact.py`).

The page waits for the Intro pages' texts while it starts, not for their JPEG XL pictures (`loadIntroPages` with
`{later}`, `web/petz/app.js`): a JPEG XL picture's place holds nothing while the page mounts, and only then is the logo
fetched and decoded, in the codec worker (which fetches the module and the decoder, 905,735 bytes or 247,524 with
brotli 11). The game is made after that decode has ended, or after 2 seconds at most (`native-application-page.js`);
a picture that is not ready by then, or that fails, leaves the original picture on the Welcome page. A start that
skips the Intro pages (`skipPregame`) decodes nothing. Before this, every page load fetched the module and the decoder
and decoded the logo on the page's main thread before the page was mounted: in Node the decoder loaded in 29 ms and
the logo decoded in 0.29 s the first time and 0.14 to 0.16 s the four times after (61% of its 291,600 pixels are
transparent). In the browser the difference did not show through the noise: from the page's address to an enabled
Run button took 3.8 to 9.3 s before and after alike on the development server (medians 5.7 and 5.65 s over six fresh
profiles each at a desktop's size, 5.9 and 8.5 s over three as an iPhone 13), most of it fetching the source tree's
several hundred modules.

## Measurements

How they were taken: on the development machine (Windows 11, 12 logical processors), with scratch scripts that
are not part of the repository, one process at a time; Node 26.13.1, and headless Microsoft Edge 157 with the GPU
off (it drew with SwiftShader), the page and its module worker served by the project's own HTTP handler on a free
port, so with the site's COOP, COEP and CSP headers (the page was cross-origin isolated). Times are
`performance.now()` around the synchronous call. *Pack* is the layout, SHA-256, encode and the decode that
finds the fixes; *unpack* is the checks, the decode, the fixes, the rebuild and the SHA-256; *decode* is the codec
alone. brotli 11 is Node's zlib at quality 11 (the production sidecars' quality) with a 16 MiB window. Native
libjxl 0.12 figures (`cjxl`/`djxl`, effort 7) were measured on the same machine before this work: 442 ms to decode
a 1024 × 768 room picture on one thread, 139 ms on four.

### Sizes

| Set | Pictures | Raw | brotli 11 | JPEG XL | Packages |
| --- | --- | --- | --- | --- | --- |
| Every .bmp of the tree that packs | 435 | 100.62 MiB | 46.18 MiB | 33.04 MiB | 33.90 MiB |
| of which 24-bit | 62 | 91.09 MiB | 44.05 MiB | 30.62 MiB | 30.65 MiB |
| of which 8-bit | 368 | 9.53 MiB | 2.12 MiB | 2.41 MiB | 3.25 MiB |
| Room pictures, 1024 × 768, 24-bit | 36 | 81.00 MiB | 41.77 MiB | 28.94 MiB | 28.95 MiB |
| Start set: the Family Room's and the Adoption Center's pictures | 9 | 14.25 MiB | 7.24 MiB | | 5.39 MiB |
| The assets test: every .bmp and RT_BITMAP that packs | 465 | 107.79 MiB | | 34.39 MiB | 35.28 MiB |

A package is the codestream and the recipe. For 24-bit pictures the recipe is a few hundred bytes; for palette
pictures it carries the palette as hex (about 2 KB for 256 colours), 0.83 MiB over the 368 8-bit pictures, which
is why their packages are larger than brotli 11 of the bitmaps. The 8-bit 1024 × 768 OLDADOPTIONCENTER.bmp is
252,536 bytes as brotli 11 and 291,437 as JPEG XL.

**Colour picture or index plane** (palette pictures, 373: 368 of 8 bits, four of 4 bits, one of 1 bit). The same
encoder and settings on the palette indices as a grey picture give 2.54 MiB against 2.41 MiB for the colour
pictures: the colour form is 5% smaller in total and smaller for 152 of the 373. Decoding all 373 once took 16.2 s
as colour and 15.8 s as grey (Node); OLDADOPTIONCENTER 451 and 448 ms. Both forms came back exactly (grey values
are not among the colours the decoder changes).

### Speed

| Picture (1024 × 768) | Node 26 | Edge, page main thread | Edge, module worker |
| --- | --- | --- | --- |
| KITCHEN.bmp, 24-bit: pack / unpack / decode | 5.18 s / 0.77 s / 0.65 s | 4.90 s / 0.65 s | 5.11 s / 0.63 s |
| OLDADOPTIONCENTER.bmp, 8-bit: pack / unpack / decode | 2.18 s / 0.41 s / 0.37 s | 2.23 s / 0.37 s | 2.24 s / 0.37 s |
| Loading the decoder / the encoder (first use, local server) | | 27 / 35 ms | 18 / 33 ms |

Medians of three packs and five unpacks; every unpack gave the original bytes. The 36 room pictures of 1024 × 768
unpack in a median of 0.64 s on the page and in the worker (0.42 to 0.75 s). The package's multi-threaded SIMD
encoder, which is not vendored, took 3.9 s for KITCHEN in the worker with four threads (5.6 s the first time) and
1.64 s for OLDADOPTIONCENTER, 1.3 and 1.4 times faster than one thread; it needs a cross-origin isolated page and
starts its threads as workers. There is no multi-threaded decoder in the package.

### Feeding JPEG XL: unpacking a room's pictures

The cost of rebuilding every picture of a room (`resources/petz/rooms/<room>/bitmaps`, the Editor's from
`resources/petz/editor/bitmaps`) from its package, one after another on one thread. The native column multiplies the
native effort-7 decode time per 1024 × 768 picture by the room's number of such pictures (an estimate; it leaves
out the 25 × 25 icons and the rebuild). Node's figures are each picture's first unpack after packing it, and the
Adoption Center's include the first call's warm-up.

| Room | Pictures (1024 × 768) | Raw | brotli 11 | Packages | Node | Edge, page | Edge, worker | Native 0.12, 1 / 4 threads |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Family Room | 4 (3) | 6.75 MiB | 3.22 MiB | 2.46 MiB | 2.28 s | 1.97 s | 2.05 s | 1.33 / 0.42 s |
| Adoption Center | 5 (4) | 7.50 MiB | 4.02 MiB | 2.93 MiB | 4.44 s | 2.48 s | 2.25 s | 1.77 / 0.56 s |
| Arabia | 3 (2) | 4.50 MiB | 2.77 MiB | 1.54 MiB | 1.77 s | 1.32 s | 1.36 s | 0.88 / 0.28 s |
| AsianTemple | 4 (3) | 6.75 MiB | 3.69 MiB | 2.36 MiB | 2.27 s | 1.90 s | 1.93 s | 1.33 / 0.42 s |
| Back Yard | 4 (3) | 6.75 MiB | 3.45 MiB | 2.37 MiB | 2.13 s | 1.86 s | 1.93 s | 1.33 / 0.42 s |
| Beach | 4 (3) | 6.75 MiB | 3.96 MiB | 3.27 MiB | 2.47 s | 1.99 s | 2.03 s | 1.33 / 0.42 s |
| Circus | 3 (2) | 4.50 MiB | 2.76 MiB | 1.88 MiB | 1.48 s | 1.34 s | 1.28 s | 0.88 / 0.28 s |
| Fantasy Castle | 3 (2) | 4.50 MiB | 3.21 MiB | 1.93 MiB | 1.40 s | 1.32 s | 1.29 s | 0.88 / 0.28 s |
| Haunted Mansion | 2 (1) | 2.25 MiB | 1.22 MiB | 0.73 MiB | 0.63 s | 0.58 s | 0.65 s | 0.44 / 0.14 s |
| Kitchen | 3 (2) | 4.50 MiB | 1.64 MiB | 1.30 MiB | 1.57 s | 1.32 s | 1.38 s | 0.88 / 0.28 s |
| Nursery | 3 (2) | 4.50 MiB | 2.19 MiB | 1.47 MiB | 1.53 s | 1.37 s | 1.30 s | 0.88 / 0.28 s |
| Salon | 4 (3) | 6.75 MiB | 2.39 MiB | 1.62 MiB | 2.31 s | 2.08 s | 2.05 s | 1.33 / 0.42 s |
| Snow Scene | 3 (2) | 4.50 MiB | 1.62 MiB | 0.95 MiB | 1.15 s | 0.94 s | 1.00 s | 0.88 / 0.28 s |
| South Seas | 4 (3) | 6.75 MiB | 3.93 MiB | 3.17 MiB | 2.13 s | 1.99 s | 1.86 s | 1.33 / 0.42 s |
| Wild West | 3 (2) | 4.50 MiB | 1.95 MiB | 1.28 MiB | 1.47 s | 1.30 s | 1.30 s | 0.88 / 0.28 s |
| Editor | 3 (1) | 2.25 MiB | 0.78 MiB | 0.46 MiB | 0.90 s | 0.70 s | 0.52 s | 0.44 / 0.14 s |
| All | 55 (38) | 84.03 MiB | 42.80 MiB | 29.72 MiB | 29.9 s | 24.4 s | 24.2 s | 16.8 / 5.3 s |

The start set, the Family Room and the Adoption Center, takes 4.4 s on the page and 4.3 s in the worker on this
machine, against an estimated 3.1 s for native libjxl on one thread and 1.0 s on four.

### Download size

| File | Raw | brotli 11 | gzip 9 |
| --- | --- | --- | --- |
| `web/shared/browser-picture-jxl.js` | 44,629 | 13,047 | 14,731 |
| `web/vendor/jxl_dec.js` | 36,091 | 9,076 | 10,039 |
| `web/vendor/jxl_dec.wasm` | 849,240 | 231,793 | 317,757 |
| `web/vendor/jxl_enc.js` | 47,073 | 11,782 | 13,132 |
| `web/vendor/jxl_enc.wasm` | 1,363,824 | 387,967 | 516,855 |
| `web/shared/browser-picture-keep.js` | 15,360 | 4,821 | 5,504 |
| `web/shared/browser-picture-keep-worker.js` | 1,639 | 618 | 702 |
| `web/vendor/fflate.js` | 89,198 | 18,891 | 21,588 |
| `web/petz/native-application-jxl.js` | 4,499 | 1,769 | 2,048 |

Unpacking needs the first three: 929,960 bytes, 253,916 with brotli 11 (the module grew by
`browserPictureJxlPixels`, then by the PNG and GIF photo forms, 16- and 32-bit bitmaps, bands and thumbnails). The
module imports the vendored fflate for the PNG photos' deflate, which the page already loads for the game's backups
and photo writers; a codec worker loads it as well. Packing adds the encoder: 1,410,897 bytes, 399,749 with
brotli 11. The player's pictures add the keeper and its worker, 16,999 bytes, 5,439 with brotli 11 (with the
`pixels` job of the Intro pages' images since phase 3). The shipped pictures add the form reader, 4,499 bytes, 1,769 with brotli 11, which the
loader imports only for a bundle whose manifest names a form; the codec itself is then fetched by each codec worker
that runs. The module also imports the SHA-256 of `web/shared/browser-file-backup.js`, which the game's backup, Local Files
and Mods modules import too.

## Limits

- **Shipped pictures.** The browser keeps the JPEG XL forms, not the rebuilt bytes, so a form is decoded again in every
  session that needs its file: each start decodes the pictures of the start set and of the Family Room (and of the
  saved room), and the first entry of every other room decodes that room's while the world waits
  ([Measured](#measured)). 31 forms travel in more bytes with brotli than their plain files would, 55,005 bytes in all,
  most of them the Case skin's. There is no plain file to fall back on: a browser in which the decoder cannot run
  cannot start the game, and the capability check (`web/petz/browser-capabilities.js`) still lists WebAssembly as optional,
  so such a browser gets the start's error rather than the list of what it lacks. A build and
  `python -m server.petz.native_application_bundle` need the tree and Node; an asset directory prepared without the tree (an
  installation imported without `resources/petz/`) keeps its pictures inside its byte files, and so do the private bundles the
  candidate checks prepare (`tests/petz/prepare_native_*_candidate.py`, which write to a git-ignored folder). Not verified: a Docker build, the
  hosted workflow (Node 24 on Linux, its time and disk), Safari and a phone. Local Firefox 155 startup, including
  codec workers started from the game's worker, passed the
  [worker-lifetime check](../petz/testing/startup-and-loading.md#firefox-resource-loading-worker-lifetime); this does not verify every picture workflow.
- **Player pictures.** The form is one way: a build from before it reads only BMP records and its start stops at the
  first package, with the error its store gives a record without bytes (for frame pictures "Choose a BMP picture
  smaller than 16 MB."), so a browser that holds packages cannot go back to such a build,
  and such a build refuses a backup whose frame pictures section has kept uploads (version 2). A picture is stored
  only once it is packed: a tab closed inside that window loses it, and the window grows with the picture and with
  the machine's load ([measured](#packing-before-writing-measured)); meanwhile the codec worker holds its memory
  (the browser 160 to 270 MB higher during a pack, whatever the picture's size), on a phone beside the game's own. A packed picture the game opens before it was rebuilt ahead
  stops the game's thread for its unpack (about 0.65 s for 1024 × 768 here, more on a phone), and only frame pictures
  are rebuilt ahead. A PNG or GIF photo is rebuilt by the photo writers' logic, which the packer holds as its own copy:
  a change to the writers in `browser-photo-encoding.js`, or a refresh of the vendored fflate that deflates otherwise,
  would make new photos unpackable and their saves fail, so the tests pack the writers' output and pin fflate's bytes;
  a PNG or GIF another program made is not kept. Damage inside a skin's codestream is found when the skin is read or
  opened, not at a start. When the decoder cannot be loaded for the stores, a start lists every packed picture as a
  file that opens as missing: a frame then shows the game's default picture and forgets the file name (choosing the
  same file again finds the stored picture).
- **Speed.** This build (libjxl revision `9f544641`) is single-threaded and without SIMD: a 1024 × 768 room picture
  takes 0.6 to 0.8 s to rebuild here, 1.4 to 1.8 times native libjxl 0.12 on one thread, and blocks the thread it
  runs on; a room's pictures take 0.6 to 2.5 s, the start set about 4.4 s, and a phone is slower. Its
  faster-decoding settings cost much more size than in libjxl 0.12.
- **Memory.** About 48 MiB of WebAssembly memory to decode a 1024 × 768 picture and 111 MiB to encode one, held
  until the dropped instance is collected. An instance cannot be collected before the event loop has turned (the
  loader's promise still refers to it): 30 unpacks of KITCHEN in one synchronous pass held 1.28 GB in Node, with a
  turn of the loop after each 0.28 GB, and with a forced collection too 0.15 GB. Converting the tree in one pass
  reached 9 GB before `tools/petz/picture_jxl.mjs` yielded between tasks. Code that unpacks many pictures must yield
  between them. A player's picture over 1,048,576 pixels is cut into bands ([What packs](#what-packs)) and a job
  uses one encoder and one decoder for all of them: the bands alone do not bound the memory, since the instances a
  job drops are not collected between bands; the tree's pictures are never cut.
- **The build needs Node.js** since the tree holds JPEG XL: a clone's first server start, CI's build of the
  tree and every `python -m tools.petz.assets build` start Node for `tools/petz/picture_jxl.mjs`. Without Node the build stops
  with a message that says so. The production image is unaffected: it takes the exported runtime files.
- **Palette pictures** carry their palette in the recipe as hex: their packages are larger than brotli 11 of the
  bitmaps (3.25 against 2.12 MiB over the tree's 8-bit pictures), though the JPEG XL pictures alone are smaller
  than the bitmaps.
- **Bounds.** The picker's 4096 pixels a side stay for anything a player supplies. Six filmstrip sheets of the
  tree are taller (those of Exotic Seeds I and II, Feeder, Skateboard, Snow Globe and Sunflower Seeds, 4,380 to
  12,854 pixels tall and at most 1.6 million pixels) and are packed and unpacked with `{trusted: true}`.
- **Reading other JPEG XL files.** Unpacking takes only the form packing writes. A file saved by a paint program
  may carry an ICC profile, another depth or the container format, and the vendored decoder changes 0.48% of
  colours, so only the tree's `accept` reads such a file, with `djxl` on the development machine; the game reads
  an Intro page's image, whose header must have the form above apart from the alpha channel and the container
  ([Pictures that are only shown](#pictures-that-are-only-shown)), and a file the player chooses for a picture in any
  still form, as the vendored decoder shows it: on the rare colours it gives one level of red darker the picture is
  that colour, so the gallery's JPEG XL download of a frame picture whose package has fixes comes back as a slightly
  different picture, another frame picture. What lies inside such a file's frames (their number and sizes, their
  layers) is not bounded before decoding; the decoder runs in the codec worker, its WebAssembly memory at most 2 GiB
  ([JPEG XL files a player chooses](#jpeg-xl-files-a-player-chooses)).
  An edited picture whose colour space is not sRGB is converted by `djxl`, which is not exact by nature; in a
  palette picture a colour that then misses the palette is refused. Pixels the recipe listed with a second palette
  entry of the same colour (`indices`) keep it only while the picture's size and their colour stay.
- **Encoder versions.** The tree's streams are those of `cjxl` 0.12.0 for Windows; another version or platform
  may write other bytes for the same picture (not tried). A stream stays valid whatever encoder made it, so only
  the files an edit touches would change.
- **Not verified:** Firefox picture workflows beyond the local startup check above, Safari and WebKit, phones and ARM processors; 108- and 124-byte headers and top-down
  rows only with the tests' own bitmaps (the tree has neither); the bridge under CI's Node 24 and Linux (the hosted
  workflow has not run since the tree changed); a picture saved by an actual paint program (the edited pictures of
  the tests and of the proof were written with `cjxl` in other forms: another effort, the container format, an
  alpha channel, 16-bit samples; in a one-off probe, 256 x 256 pictures carrying the Windows sRGB profile as an
  ICC file came back with every sample as stored, and with the Adobe RGB (1998) profile converted). For the player's
  pictures: an actual phone (the phone case is Edge with an iPhone's user agent and screen), a codec worker started
  from the game's worker outside Edge, two tabs packing at once (two keepers of one page were checked), a browser
  without module workers outside the Node tests, and a tab closed inside the packing window (the Node tests stop a
  pass at each step; no browser check closes a tab while it packs). For a JPEG XL file the player chooses: a file of
  an actual camera or paint program (those read were written by `cjxl`, `jxl_from_tree` and the vendored encoder),
  orientations other than 2, 3 and 6, and a lossy, profiled or 16-bit file in a browser (only in Node).
