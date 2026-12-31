# Converted formats: sprites, sounds and body animations

[Documentation](../README.md) | [Formats](README.md)

The game's code is a port of the original machine code and reads the original layouts of a sprite, a sound and a
body animation from memory. So, as for pictures, a converted form only travels and is stored: the original bytes are
rebuilt exactly in memory before the game reads them, and the rebuilt bytes are admitted by their SHA-256. Nothing
changes in what the game does or in the time of a frame, a sound's start or an animation step.

State: the three package modules, the second version of the byte-file form that carries them and the
bundle writer that makes them are in place. Loose sounds a player brings and the tracks and skins of mod packs are kept as
packages too ([Player sounds and mod packs](#player-sounds-and-mod-packs)), and so are breed files and playscenes
([Containers](#containers-breed-files-and-playscenes-as-forms)).

## Decisions

| Decision | |
| --- | --- |
| PCM sounds | FLAC, decoded by the project's own decoder, not by the browser's audio decoder (which answers resampled floating-point samples and promises no exact values) |
| ADPCM sounds | Unchanged bytes: they are already 4 bits a sample and cannot be re-coded exactly |
| What "faster" must mean | Smaller is enough; loading must not get clearly worse. No strict timing bar |
| Where a package is used | Only where it is smaller than the bytes it replaces |
| Original files | Petz 5 and Petz 4 files appear only at Local Files import and export; a converted form replaces the stored original, never sits beside it |
| Player files and mod packs | Converted too and rebuilt exactly on export. Loose sounds and mod pack tracks and skins: done. Breed files and playscenes as forms: [written](#containers-breed-files-and-playscenes-as-forms), where the form is clearly smaller |
| Oddballz and Babyz | Shipped sounds, pictures and body animations share the same package modules and `PZJF` packet form ([Oddballz](#oddballz), [Babyz bundle](../babyz/assets.md#asset-bundle)) |

## The three packages

Each is one blob with a four-letter mark, a version byte (1, or 2 for version 11 Oddballz animations) and three zero bytes. Integers are 32-bit little-endian.
Each packer answers "not packable" (null) for anything outside its rules, and the caller keeps the bytes as they are.

| | Sprite `PZSP` | Sound `PZSF` | Animation `PZAN` |
| --- | --- | --- | --- |
| Module | `web/shared/browser-sprite-package.js` | `web/shared/browser-sound-flac.js` | [`web/shared/browser-animation-package.js`](../../web/shared/browser-animation-package.js) |
| Source | An SPR resource | A RIFF/WAVE file, PCM, 8-bit unsigned or 16-bit, one or two channels | A BDT resource (version 11 of Oddballz, version 14 of Babyz and legacy Petz, or version 15 of Petz 5) and its BHD's ball count |
| After the mark | the sprite's size, the lengths of S and L8, the number of 24-bit frames and of 24-bit literal pixels, the SHA-256 (32 bytes), then S, L8, M, G, B, R | the length of the recipe's JSON, the JSON, the FLAC stream | the BDT's size, the offset of its first frame, the ball count, the number of frames, the SHA-256, the rest, then ten delta planes (version 1) or six delta planes (version 2) |
| The transform | The 24-bit literal pixels leave the run coding and become prediction residuals in three byte planes; every other byte stays in order (S), 8-bit literals as they are (L8); one predictor a frame (M) | The samples as a FLAC stream; the recipe (`petz-sound-flac-v1`: `sha256`, `size`, `head`, `tail`) holds every byte before the first sample and after the last whole sample frame | Each ball value as its difference from the same ball one frame earlier, low and high bytes in separate planes, while frame heads and size changes stay in order |
| Smaller by itself | No: about the sprite's size. The gain appears under HTTP's brotli | Yes | No: 56 bytes more than the BDT. The gain appears under brotli |
| Not packed | A sprite the frame walk does not cover exactly, or without 24-bit pixels | ADPCM and any other format, a file without a whole sample frame, more than 64 MiB | Another version, a zero-frame BDT, or a file whole frames do not tile |

`PZAN` version 1 packs both version 15 (Petz 5) and version 14 (Babyz and Petz legacy resources such as `_DOG_MBOX_H1`) BDT animations, which share the 14-byte frame header, 10-byte per-ball record (five 16-bit fields producing ten delta planes for 1 to 256 balls) and size-change trailer, while keeping the BDT's own version word in the literal prefix. `PZAN` version 2 packs version 11 (Oddballz) BDT animations, which use a 6-byte per-ball record (three 16-bit fields `x`, `y` and `z` producing six delta planes for 1 to 350 balls). Alongside the transport package, [`web/shared/ballz-animations.js`](../../web/shared/ballz-animations.js) (`BALLZ_HEADER_LAYOUTS`, `readBallzDirectory`, `readBallzAnimationFrames`) decodes binary `BHD` directories and `BDT` frame groups across all three games: version 11 at frame-table offset `0xef6`, version 14 at `0xd70` (up to 200 balls) and legacy `0xc66` (up to 67 balls), and version 15 at `0xc66`. Callers that keep a whole clip together can pass `{ arena: true }` to `readBallzAnimationFrames` or call `unpackBrowserAnimationFrames` in [`web/shared/browser-animation-package.js`](../../web/shared/browser-animation-package.js) to decode `PZAN` delta planes directly into one contiguous `ArrayBuffer` without an intermediate `.bdt` buffer. Unit tests: [`browser-animation-package.test.mjs`](../../tests/shared/browser-animation-package.test.mjs), [`ballz-animations.test.mjs`](../../tests/shared/ballz-animations.test.mjs) and [`modern-formats-benchmark.test.mjs`](../../tests/shared/modern-formats-benchmark.test.mjs).

The sprite's predictors, chosen for each 24-bit frame by the smallest residuals: 0, the clamped gradient of the left,
upper and upper-left opaque pixels on B, G, R; 1, the same on G, B-G, R-G; 2, the pixel at the same place of the
sequence's previous 24-bit frame of the same size, where that frame is opaque.

### Unpacking an untrusted package

A package stored in a browser or sent over the network could be altered. Each unpacker checks, in order, and refuses
with `Error.reason`:

1. the mark, the version and the header's lengths against the package's own length, before anything is read
   (`corrupt`, `version`); for a sound the recipe: only its fields, their types and ranges, that `head` is the WAV
   layout the packer reads and that it, the stream's channels, depth and sample count and `tail` add up to `size`
   (`recipe`, `size`);
2. every step of the walk: each read, copy and frame buffer is bounded, every stream must be used up exactly; a FLAC
   frame's header CRC-8 and frame CRC-16, its agreement with the stream information, and nothing after the last
   frame (`corrupt`, `unsupported`);
3. the SHA-256 of the rebuilt bytes (`checksum`). `{verify: false}` leaves this last check to a caller that checks
   the rebuilt bytes itself, which the byte-file form does for its whole file.

## The FLAC code

`web/shared/browser-sound-flac.js` is written from RFC 9639; no code of another implementation is in it. All arithmetic
is whole numbers, so the rebuild is the same on every browser and synchronous on any thread.

- **Decoder**: 4 to 24 bits a sample; constant, verbatim, fixed (order 0 to 4) and linear-prediction (order 1 to 32)
  subframes; wasted bits; both residual codings with any partition order and escaped partitions; the three stereo
  decorrelations; fixed and variable block sizes; metadata blocks are skipped. The unpacker decodes each frame
  straight into the WAV's bytes.
- **Encoder**: valid streams by a small method (blocks of 4,096 samples; constant, verbatim or a fixed predictor with
  Rice codes; wasted bits; the cheapest of four stereo forms). It never writes linear prediction. The stream
  information's MD5 is left zero, which the format allows. It exists because a player's file has to be packed in the
  browser, where no reference encoder is.

### The reference encoder

`tools/petz/sound_flac_reference.mjs` (development only) encodes every PCM sound of the tree (a `.wav` file, or the
`.wav` a `.flac` file of the tree rebuilds with its record) with `flac -8
--no-padding --no-seektable`, has the project's unpacker rebuild the `.wav` from that stream and the project's recipe,
and runs `flac -t` on the project's own streams. For each `.flac` of the tree it also checks that a record names it and
rebuilds a `.wav` from it, and that its bytes are the stream this `flac` program writes (another FLAC version writes
another vendor string, so every file would then differ). The two options matter: by default `flac` adds a seek table and 8 KiB
of padding to every file. With `--fixtures` it writes small reference streams of signals it makes itself (no game
sound) to `tests/shared/fixtures/flac/`, which `tests/shared/browser-sound-flac.test.mjs` decodes against the SHA-256
of each signal.

The asset tree stores its PCM sounds as `.flac` files written by the reference encoder, with a recipe in the
records that rebuilds each `.wav` exactly ([asset layout](asset-layout.md#sounds); the
tree's conversion and its checks are recorded there). A build never needs the encoder,
because CI has none: it decodes with the project's decoder through Node, and the bundle ships the tree's streams.
A PCM sound the tree does not hold as FLAC (one FLAC does not make smaller, a tree before its conversion) still
travels as the project's own encoder's stream where that is smaller.

## In the bundle: version 2 of the byte-file form

The form of a byte file (`PZJF`, `web/shared/browser-packet-form.js`, written by `tools/petz/bundle_jxl.py`; layout in
[JPEG XL pictures](jpeg-xl-pictures.md)) is the file's other bytes and packages placed where something lies. Version 2
adds one kind byte a package after the package lengths: 0 a picture, 1 a sprite, 2 a sound, 3 an animation. A form
that holds pictures only is still written as version 1, byte for byte as before, and version 1 forms are read as
before.

**Writing** (`converted_places`, with `tools/petz/bundle_formats.mjs` in Node, through the browser's own modules).
The bundle exporter reads each module's resource directory once, collecting picture and conversion candidates in the same pass.
Conversion candidates are the packets' references into the byte files and the SPR, WAV and BDT resources of every whole module,
without those that touch a picture's place. Each is told by its bytes (RIFF/WAVE: a sound; a version 11, 14 or 15 BDT: an
animation, with one of the ball counts the byte files' BHDs give; anything else is tried as a sprite). A package is
kept only when it unpacks to the same bytes and is smaller after brotli at quality 5 than those bytes after the same
brotli. A sound the asset tree holds as a `.flac` file is not encoded again: its package is that file's stream with
the recipe of the bytes the sound has in the byte file (the shipped resource, which for nine sounds differs from the
tree's corrected `.wav` in header values only; the samples are the same), found by the SHA-256 of those bytes
(`tree_pictures(...).sounds`, from `sounds_flac.streams`), under the same two conditions; the form's layout is
unchanged, so the browser's code is too. Only if that pair did not rebuild the bytes would the project's encoder
be used for the sound. A byte file with neither a picture nor a package stays a plain file. Every form is then rebuilt in Node and
compared with the byte file's SHA-256 before the manifest names it (`check_forms`), as before.

**Rebuilding** (`rebuildNativeApplicationJxl`). Sprites, sounds and animations are unpacked on the thread that
rebuilds the file, before its pictures go to the picture keeper, with a turn of the event loop about every 30 ms so
that a cancellation and the progress get through. Their own SHA-256 check is left out there: the loader checks the
whole file's.

## Player sounds and mod packs

What is stored, where and how it is
checked: [browser storage](../petz/interface/file-storage.md#sounds-kept-as-sound-packages) and
[Mods](../petz/interface/mods.md#converted-forms-in-the-store).

- The picture keeper (`web/shared/browser-picture-keep.js`) is the one place that packs and unpacks: `pack` takes a
  RIFF/WAVE file to `packBrowserSound`, `unpack` and `unpackNow` take a `PZSF` package to `unpackBrowserSound`
  (with its SHA-256 check). A sound's package is kept only where it is smaller and rebuilds the file exactly.
- Edges done: Local Files songs, the Editor's sound files (uploads), mod pack tracks and skins, Back Up and Restore
  (they read through the stores, so the ZIP holds `.wav` and `.bmp` files whichever build made it), and the
  background conversion of rows stored before.
- ADPCM and any sound whose package is not smaller stay as their bytes.
- Breed files (`.cat`, `.dog`) and playscenes (`.env`): [Containers](#containers-breed-files-and-playscenes-as-forms).

## Containers: breed files and playscenes as forms

See [Containers kept as forms](../testing/pictures-and-converted-formats.md#containers-kept-as-forms) for test coverage. A player's breed file (a
program module) and a playscene made in the Editor hold Windows bitmaps and WAV sounds inside them. Where it is
clearly smaller, such a file is kept as a byte-file form (`PZJF`, [above](#in-the-bundle-version-2-of-the-byte-file-form)):
the file without those parts, each different bitmap as a picture package (kind 0) and each PCM sound as a sound
package (kind 2). `web/petz/browser-container-form.js` is the one module that makes and rebuilds these forms.

- **The writer.** `writeNativeApplicationJxl(data, places)` in `web/shared/browser-packet-form.js`, beside the reader:
  byte for byte the layout `tools/petz/bundle_jxl.py` `form()` writes (version 1 for pictures only, version 2 with a
  kind byte a package otherwise). `tests/petz/test_container_form_writer.py` has both writers lay out the same places
  and packages and compares the bytes.
- **Places** come from the container's own strict reader, so nothing is guessed: a breed module's `BMP` (a `.bmp`
  file), `2` (RT_BITMAP, a packed DIB) and `WAV` resources from `readBreedModule`; a playscene's embedded pictures,
  its icon (a packed DIB) and its embedded sounds from `readEditorPlayscene`. A file its reader refuses has no place
  and stays as its bytes. A part named twice or overlapping one already taken is left out.
- **What is taken.** Each part goes to the picture keeper, which tells a sound from a bitmap by content and answers a
  package only after rebuilding and comparing it. A package is taken where it is smaller than the part and the 17
  bytes its row costs. ADPCM sounds, bitmaps the packer cannot describe exactly and all text stay where they lie.
  Equal parts share one package.
- **The margin.** A form is kept only when it is at most seven eighths of the file and at least 4,096 bytes smaller
  (`BROWSER_CONTAINER_FORM_GAIN`, `BROWSER_CONTAINER_FORM_LEAST`). The reason is the cost of reading: every read
  rebuilds every part whatever it saved, and a start reads every stored breed file and playscene. From the unpack
  speeds [measured below](#measured-development-pc-one-run) and in
  [JPEG XL pictures](jpeg-xl-pictures.md#packing-before-writing-measured), a start pays about 35 to 55 ms for each
  megabyte of PCM sound rebuilt (on the reading thread) and about 0.21 to 0.28 s for each megabyte of bitmap (in the
  codec worker); these are estimates from those figures, not measurements of a start. A file below the margin stays
  as its bytes and costs nothing.
- **What that means for breeds.** By the asset tree's records, the 32 shipped breed files hold 17.0 MB of sounds of
  which 0.81 MB is PCM (the Pug 688 KB, the Egyptian Mau and the Russian Blue 61 KB each) and 10.7 KB of bitmaps
  each. A breed made from most shipped breeds therefore stays as its bytes; one with PCM sounds (a Pug's child, a
  breed with the maker's own recordings) becomes a form. The sounds are tried first, and when the bitmaps could not
  bring the margin even if each vanished, the picture codec is never asked, so adding such a breed takes no longer
  than before.
- **Before a form replaces a file** it is rebuilt once through `rebuildNativeApplicationJxl` and compared with the
  file byte for byte. `packBrowserContainer` answers the form, null (stays as its bytes; the row is marked so that
  it is not tried again) or undefined (the codec cannot run now; tried again after a later start).
- **Reading.** `unpackBrowserContainer(form, size, keeper, id)` rebuilds the file and admits it only by its length
  and SHA-256. The form's reader checks the layout against the file's size before anything is decoded, each
  unpacker checks its package, and the size is bounded at 64 MiB. A damaged form is refused, never answered as
  another file.
- **Stores.** Local Files' breed files, the playscene store and mod packs' breed files and playscenes: records,
  moments and damage in [browser storage](../petz/interface/file-storage.md#containers-kept-as-forms) and
  [Mods](../petz/interface/mods.md#converted-forms-in-the-store). The breed loader (`native-custom-breeds.js`) is unchanged: it is
  handed rebuilt, checked files, and it needs each whole module at a start, so the saving is in storage only.

Tests: `tests/petz/browser-container-form.test.mjs`, `tests/petz/test_container_form_writer.py`.

## Editable Reframed formats and flat ZIP packages

Alongside `PZJF` forms for opaque binaries, player content and saves support open JSON documents and flat ZIP archives that people and scripts can edit directly without PE32, `XStream` or binary offsets. Every format validates bounds on load and compiles back to original Petz 5, Petz 4, Babyz or Oddballz files on export.

- **Flat ZIP codec** ([`web/shared/reframed-package-zip.js`](../../web/shared/reframed-package-zip.js)). Stores pre-compressed media (`.jxl`, `.flac`, `.png`, `.pzjx`, `.pzsf`, `.pzan`, `.webp`) with method `0` so reading slices zero-copy `Uint8Array` views, while text and uncompressed data use bounded DEFLATE. Placed manifests sit first in the archive for constant-time format detection.
- **Palettes** (`reframed-palette-v1`, [`web/shared/browser-palette-file.js`](../../web/shared/browser-palette-file.js)). `.palette.json` holds 256 `#rrggbb` strings and optional metadata across Petz, Oddballz and Babyz. Uploaders also accept 768-byte and 772-byte Adobe `.act` tables and convert them to `.palette.json`, while original-game exports rebuild 256-colour 8-bit `.bmp` files.
- **Custom toys and clothes** (`reframed-item-v1`, [`web/petz/reframed-item-format.js`](../../web/petz/reframed-item-format.js)). `.toy.json`, `.clo.json`, `.toy.zip` and `.clo.zip` store `item.json` metadata (template, item ID, optional `adjectives` and `palettes`) with edited `lnz/`, `clz/`, `bitmaps/` and `sprites/` resources. Runtime inspection skips PE32 parsing and `.text` hashing, while `compileReframedItemToPe` rebuilds Petz 5 or Petz 4 `.toy` and `.clo` DLLs (converting `SPR` sprites to version-101 `FLH` and `FLM` filmstrips when targeting a Petz 4 template).
- **Custom breeds** (`reframed-breed-v1`, [`web/petz/reframed-breed-format.js`](../../web/petz/reframed-breed-format.js)). `.breed.json` and `.breed.zip` record only resources that differ from the named stock parent breed, reuse pre-verified parent resource digests when building startup packets, and compile back into Petz 5 or Petz 4 `.cat` and `.dog` PE32 modules.
- **Voice packs** (`reframed-voice-v1`, [`web/petz/reframed-voice-format.js`](../../web/petz/reframed-voice-format.js)). `.voice.zip` and `.voice.json` pair `voice.json` action lists with `PZSF` FLAC clips that decode lazily on first playback, and export back to `.pzsound` or retail `Resource/Catz/<Name>/` and `Resource/Dogz/<Name>/` folder ZIPs.
- **Custom playscenes** (`reframed-playscene-v1`, [`web/petz/reframed-playscene-format.js`](../../web/petz/reframed-playscene-format.js)). `.playscene.zip` and `.playscene.json` separate scene geometry and sprite definitions (`scene.json`) from bitmap and sound files. The runtime filesystem mounts stored scenes with a 47-byte header stub (`EDITOR_PLAYSCENE_MOUNT_HEAD`) until travel opens the room, and `compileReframedPlaysceneToEnv` reconstructs the binary `.env` file.
- **Saves** ([`web/shared/reframed-byte-rle.js`](../../web/shared/reframed-byte-rle.js)). Petz `.pet.json` ([`web/petz/reframed-pet-save.js`](../../web/petz/reframed-pet-save.js)), Babyz `.baby.json` ([`web/babyz/reframed-baby-save.mjs`](../../web/babyz/reframed-baby-save.mjs)) and Oddballz `.egg.json` ([`web/oddballz/egg-profile-import.js`](../../web/oddballz/egg-profile-import.js)) expose editable JSON fields while preserving lossless round-trip compilation to original save files.

Tests and paired benchmarks: [`modern-formats-benchmark.test.mjs`](../../tests/shared/modern-formats-benchmark.test.mjs).

## Oddballz

The Oddballz bundle and its reader are described in [Oddballz, the bundle](../oddballz/formats-and-bundle.md#the-bundle).

**What holds a sound, before and after.**

| Stage | Before | Now |
| --- | --- | --- |
| Asset tree (`resources/oddballz/**/*.wav`, `songs/*.WAV`) | WAV | WAV (byte-exact inputs do not change) |
| Bundle item (`<SHA-256>.bin`), the HTTP cache | WAV | `PZSF` package where smaller, else WAV |
| A creature's voice item (`cat-waves/<CODE>/voice`, `cat-waves/common`) | not shipped | many sounds in one item, each a `PZSF` package where smaller, else WAV |
| The port's sound code (`shelf-sound.js`, `sound-wave.js`) | WAV bytes in memory | the same WAV bytes, rebuilt at load |
| A song the player adds to the Pop Box | the player's WAV, as a Blob in a row of `oddballz.game.v1` (`storage.js` `addPopBoxSong`, in earlier builds) | a file of the shared Local Files store on `oddballz.local-files.v1`: a `PZSF` package where smaller than its WAV, else the WAV, never both; the WAV is the cleaned 44-byte-header file for a new song and the file as it was for a song moved from the old row ([Oddballz's Local Files](../oddballz/storage.md#oddballzs-local-files)) |

- **Rule for the writer.** The same as the Petz 5 bundle's, by the same bridge (`tools/petz/bundle_formats.mjs`,
  started by `tools/oddballz/assets/bundle.py` `sound_packages`): a package is used when it unpacks to the WAV's
  bytes and its brotli form at quality 5 is smaller than the WAV's brotli form at quality 5. The served files are
  prepared at quality 11 (`tools/shared/prepare_http_compression.py`); quality 5 stands in for it at build time.
- **Rule for the reader.** A row with `sound` is a package, a row without is the file. That one rule reads the
  shipped bundle and anything written before.
- **When the page unpacks.** When an item is read, on the page's thread, with the package's SHA-256 pass left out
  and the rebuilt WAV checked against the manifest's `sound` record by the browser's own SHA-256. The port reads
  every sound once in `loadOddballzShelfWaves`, while the playpen loads, never during play, so unpacking at read is
  unpacking at load and a hatch or a shelf cue cannot wait for it. The picture keeper's worker was not used: it has
  one or two slots that the pictures' JPEG XL decoding already fills, a sound would queue behind them, and each
  would be copied to the worker and back.
- **Voices (no build or run is recorded here).** The sentence above holds for the single sound
  items only. The rest of what a creature's sound list names (1,191 sounds of the thirteen eggs' own modules,
  22,357,378 bytes of WAV, and 41 of the shared libraries, 636,379 bytes) travels as one item an egg and one common
  item ([the bundle](../oddballz/formats-and-bundle.md#the-bundle)). The writer's rule is the same and is applied to each sound by the
  same single Node step; a package is then written inside its voice's item, not as an item of its own. The item
  carries its own list (name, module, travelling size, `packed`, the WAV's size and SHA-256), covered by the
  manifest's SHA-256 of the whole item; the reader's rule there is `packed`, not a manifest `sound` record. The page
  reads a voice in the background when its egg is taken out (`shelf-sound.js` `loadEggVoice`, `bundle.js`
  `loadOddballzVoice`), unpacks it on the page's thread one sound a turn of the event loop, and checks each WAV
  against its record; a sound asked for before its voice has come is not played that once, and play does not
  depend on it. Not measured: the items' shipped size (about 10 MB at the tree-wide ratio below), the Node step's
  time over 1,232 more sounds, and the unpacking time of one voice in a browser (at the Node rate below, about
  0.1 s for the largest, 2.9 MB of WAV).
- **Estimated cost, not measured.** The existing food-enabled build with the seven retail eggs has 315 sound items,
  5,113,207 bytes of WAV; the largest sound of that build and of the whole tree is `LO_TRIP1.wav`, 106,248 bytes.
  At the measured rate (all 30.9 MB in about 1.3 s without the SHA-256 pass, Node,
  development PC; the table below records the 1.9 s with it) that is about
  0.2 s for all of them and about 4.5 ms for the largest, in slices of one sound between the downloads. A browser
  on a phone was not timed.
- **Reused from Petz 5:** the sound package and its decoder and encoder (`browser-sound-flac.js`, unchanged), the
  bridge with its unpack-and-compare and its brotli rule (unchanged), the package's place beside the picture
  package in a content-addressed item. **Oddballz only:** the `sound` record of a manifest row and its checks
  (`bundle.py`, `bundle.js`), because this bundle ships each sound as an item of its own and not inside a byte
  file's form.
- **Egg packs.** Removed with File > Install Egg ([Oddballz](../oddballz/README.md)): every egg ships in
  the bundle, so nothing is bound to a served manifest and nothing of this kind is stored in the browser.
- **Animations (version 11).** [`tools/oddballz/assets/bundle.py`](../../tools/oddballz/assets/bundle.py) passes the version 11 BDT clips and the BHD ball counts through [`tools/petz/bundle_formats.mjs`](../../tools/petz/bundle_formats.mjs) in the same Node pass as the PCM sounds. Clips whose `PZAN` version 2 package is smaller under quality-5 brotli travel as kind-3 places inside `PZJF` version 2 forms, both for the shared `creature/animations` item (`row.animations`, keeping plain backward compatibility when absent) and for BDT clips inside the `start` and per-egg packets ([the Oddballz bundle](../oddballz/formats-and-bundle.md#the-bundle)).
- **Tests.** `tests/oddballz/oddballz-sound-package-bundle.test.mjs` (sounds made in the test through the bridge and
  the page's reader, damaged packages, a plain WAV item), `oddballz-sound-package-tree.test.mjs`
  (every sound of the tree, skipped without it, totals printed), `test_oddballz_bundle.py` (`SoundPackageTests`
  with Node, the funnel sounds of a real bundle), and `test_oddballz_food_bundle.py`
  (rows, with stand-in packages).

## Measured (development PC, one run)

Every `.spr`, `.wav` and `.bdt` of the asset trees through its package and back
(`tests/petz/formats-assets-roundtrip.test.mjs`, 58 s in all, one thread, Node): every packed file rebuilt byte for
byte.

| Tree and kind | Files | Packed | Bytes of the packed files | As packages | Unpack, with and without the SHA-256 check |
| --- | --- | --- | --- | --- | --- |
| Petz 5 sprites | 812 | 227 | 111 MB | about the same (by design) | 5.4 s / 3.7 s (packing: 13.7 s) |
| Petz 5 sounds | 4,449 | 693 | 55.27 MB | 29.69 MB | 2.96 s / 1.96 s |
| Petz 5 animations | 990 | 988 | not recorded | 56 bytes more each (by design) | 0.47 s / 0.17 s |
| Oddballz sounds | 1,723 | 1,723 | 30.9 MB | 13.5 MB | 1.9 s / not recorded |
| Oddballz animations | 353 | 0 (before `PZAN` v2) | | | |

The sounds' figures are the project's own encoder against the plain `.wav` files, not against their brotli form:
what the published download gains is not measured yet. The sprites' and animations' gain exists only under brotli;
the earlier study (prototypes) measured 20% and 26% there.

## Not established

- What the published bundle gains, per file and in all, with the quality-5 rule; and the loading time with the new
  forms, first visit and return visit. Neither was measured.
- The decoder against real reference streams and the encoder against `flac -t`: the reference script exists;
  its results are not recorded here yet.
- Decoder paths no test reaches: more than two channels, frame numbers coded in more than three bytes, 12 and 20
  bits a sample.
- Player files in a browser. One run on the development PC in headless Edge
  ([testing](../testing/pictures-and-converted-formats.md#converted-player-files-in-a-browser)) established, with real IndexedDB and the codec worker:
  rows stored by the previous build (songs, Editor sounds, playscenes, a mod pack's record, a breed file) are read,
  converted and read again byte for byte; new writes, a backup and its restore give the same bytes; a 26.5 MB song
  is packed by the worker in 4.6 s and added in 4.8 s while the page pauses 13 ms at most. Still not established:
  the game worker's own first open of a packed song and its pause; the conversion started by the quiet time after a
  real start; a profile really written by the previous build; storage quota, a tab closed during a conversion and
  two tabs; a phone-class device or another browser; the release build; and the start cost of selected mod packs,
  whose files are all rebuilt at each start ([the open work](../petz/interface/mods.md#converted-forms-in-the-store)).
- Containers (breed files, playscenes): not known what real players' files gain, nor what a start pays for the
  stored forms (the figures in [Containers](#containers-breed-files-and-playscenes-as-forms) are estimates; the
  browser run packed one synthetic playscene of 170 KB and one breed file of 629 KB with every sound PCM). Nothing
  ran on GitHub, and no test stores a breed file inside a mod pack.
- Oddballz: `node --test tests/oddballz/oddballz-sound-package-tree.test.mjs`
  reports how many sounds pass the brotli rule and the bundle size before and
  after across the tracked tree. Build timing and browser load cost remain
  unmeasured across device classes.
