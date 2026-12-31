# Oddballz: formats and the bundle

[Documentation](../README.md) | [Oddballz](README.md)

The file formats of Oddballz and how they relate to Petz 5's, and the bundle the page loads.

## Formats

### Modules and resources

- A resource's place and length are stored in units of 512 bytes (alignment shift 9 in every module), so each
  resource is padded to 512 bytes. In PF.Magic's own modules the padding is zeros and always shorter than 512 bytes;
  in the two startup libraries (another linker) it holds stray bytes, which the tree records (`tail`).
- A resource's true length comes from its own format: the RIFF size, the bitmap's file size, the length field of a
  BDT, the frame table of a BHD or FLH, the script pool of an SCP, the last byte that is not a NUL for text, and
  the template itself for dialogs, menus, strings and version blocks. A type without a reader keeps its padded
  length (none of the game's needs that).
- Custom types are numbered from 0x7F01 in each module, in that module's own order. The NAMETABLE resource
  (type 15) names them: each record is a 16-bit length, the type id and resource id, a NUL-ended type name and a
  NUL-ended resource name; an empty name leaves the number (the program's `PALT 10016`, `STBL 1000`).

### Compared with Petz 5

Counts are the disk's and, after a plus, the downloadable eggs'.

| Data | Count | Kind and file | Relation to Petz 5 |
| --- | ---: | --- | --- |
| LNZ | 73 + 33 | `lnz/<NAME>.lnz` | Same text format; `server.petz.assets.lnz_sections` parses all 106. The Petz 5 kind is used as it is |
| BHD, BDT | 4 + 1, 350 + 3 | `animations/<NAME>.bhd`, `.bdt` | Same design, version 11 (Petz 5: 15), another layout; stored by the Petz 5 kind, read by `server/oddballz/ballz.py` |
| SCP | 11 + 6 | `scripts/<NAME>.json` | Same design in 16-bit words, stored as structured JSON (`reframed-scp-v1`) by [`tools/petz/assets/kinds/scripts.py`](../../tools/petz/assets/kinds/scripts.py) and rebuilt to binary `SCP` in the bundle, with dual JSON/binary decoding in [`web/oddballz/script.js`](../../web/oddballz/script.js) |
| FLH, FLM | 22 + 6 pairs, 634 + 181 frames | `filmstrips/<NAME>.json` + `<NAME>.jxl` | Same format (version 101), with the FLH frame table stored as structured JSON (`reframed-flh-v1`, [`tools/oddballz/assets/kinds/filmstrips.py`](../../tools/oddballz/assets/kinds/filmstrips.py)) and the FLM sheet stored as 8-bit JPEG XL, rebuilt to binary `FLH` in the bundle and readable in either form by [`web/oddballz/art.js`](../../web/oddballz/art.js) |
| WAV | 1,031 + 688 | `sounds/<NAME>.wav` | Plain 8-bit mono PCM, valid as shipped: stored byte for byte, without the header repairs Petz 5's sounds need. The disk's: 1,022 at 22,050 Hz, 9 at 11,025 Hz, 906 seconds; the downloads': 578 at 22,050 Hz, 1 at 11,025 Hz, 109 (Grinnz's) at 22,255 Hz, 485 seconds. 27 of Grinnz's have a `fact` chunk before their samples; every other sound is `fmt ` and `data` alone |
| BMP, RT_BITMAP | 32 + 12, 9 | `bitmaps/<NAME>.jxl`, `<id>.jxl` | Same |
| Cursors, icons | 70, 3 | `cursors/<id>.cur`, `icons/<id>.ico` | Same resource form in 16-bit modules; the Petz 5 kinds' code |
| STBL | 4 | `state names/<id>.json` | Same form; the Petz 5 kind. 102 and 44 names for the creatures, 13 and 7 for the Grubz |
| Strings, dialogs, menu, version | 80 + 15 blocks, 34, 1, 14 + 12 | `strings.json`, `dialogs/<id> <caption>.json`, `menus/<id>.json`, `version/<id>.json` | 16-bit forms, new codecs (`server/oddballz/win16.py`): Windows-1252 text, a one-byte string length, one-byte control counts and class atoms, no alignment outside the version block |
| NAMETABLE | 19 + 12 | `names/<id>.json` | New |
| PALT | 2 | `palettes/<id>.json` | New: bare red, green, blue bytes; 16 and 256 colours |
| TAG, INF, DEF, STB, TXT, SDB, RDB, OUT | 15 + 6, 17 + 6, 9 + 6, 7 + 6, 13 + 7, 7 + 6, 7 + 6, 1 | `text/<NAME>.<type>` | New text tables (Windows-1252, CR LF), stored byte for byte, read by `server/oddballz/tables.py` |

No resource of the game or of the downloadable eggs needed the raw fallback or a `.raw` copy.

### BHD and BDT, version 11

A BHD is a fixed 3,830-byte header and the table of frame offsets (16-bit words unless said otherwise):

| Offset | Field |
| --- | --- |
| 0 | offset of the frame table (3830) |
| 2 | frame header size (14) |
| 4 | version (11) |
| 6 | ball count |
| 8 | number of frames in all animations |
| 10 | six signed words: bounds of all frames |
| 22 | three words, zero in all four files |
| 28 | ball sizes, 350 slots |
| 728 | a second word per ball, 350 slots: 4 for every ball of every file; meaning unknown |
| 1428 | animation count |
| 1430 | the frame number each animation ends at, 1,200 slots |
| 3830 | one 32-bit offset per frame, into the BDT of its animation |

Slots past the counts are not data: two of the four files hold stray bytes there. Each animation has its own BDT
resource, named after the BHD with the animation's number (`ODD0` ... `ODD339`). A BDT is its length (32 bits),
the version (11), a NUL-ended text, and the frames one after another without gaps. A frame is six signed words
(bounds), one word of flags (1 on the first frame of its animation, 2 on the last, 0 between: so on all 11,158 frames
of the `ODD` set; the ballz's +0x70, `1030:2fd4`, reads it for the scripts' `sequenceToEnd1` and `sequenceToStart1`),
then x, y and z per ball (6 bytes; Petz 5's 10-byte entries add a rotation), then a count of size changes and that
many (ball, change) pairs.

The four sets: `ODD` (67 balls, 340 animations, 11,158 frames; base and retail libraries), `GRUB` (16, 6, 289),
`LOLP` (9, 2, 31), `SNOW` (14, 2, 19). Jester's downloadable egg has a fifth header named `ODD` (67, 341, 11,242)
and three BDTs of its own, `ODD10`, `ODD339` and `ODD340`; the other 338 of its animations have the shared set's
frame offsets ([downloadable eggs](scope-and-assets.md#compared-with-the-disks-eggs)). `server/oddballz/ballz.py` reads every frame of all 353
BDT resources, each by its own module's header or else the shared set's, with the frames tiling each resource
exactly. In the browser, [`web/oddballz/ballz.js`](../../web/oddballz/ballz.js) decodes binary version 11 `BHD` directories and `BDT` frame groups through [`web/shared/ballz-animations.js`](../../web/shared/ballz-animations.js).

### SCP, 16-bit

A NUL-ended text; four words (state count, start state, the "any" state, which is 0 in every file, action count);
one 16-byte record per action (script count, start state, end state, the action's glue ball (the ball count, 67, for
the default one), a word that is 0, the transition flag, the 32-bit word offset of its first script); a 32-bit word
count and the script pool. A script is its size in words, 30000 (`startPos`), its instructions and 30064
(`endPos`); an action's scripts follow one another; an action's number is its place in the table. There is no
footer. `server/oddballz/scp.py` checks all of that and does not decode instructions; `web/oddballz/script.js` decodes
and runs them with the program's verb table ([it animates](playpen-and-creature-drawing.md#it-animates-milestone-5)).

Each of the thirteen creatures has its own library with 176 states and 1,043 actions (1,552 to 1,680 scripts),
but Jester's, with 177 and 1,046; a library of the same shape as most is in the retail library (`ODD`), and there
are small ones for the Grubz, the Locopop and the snowball.

### Text tables

| Type | Contents |
| --- | --- |
| TAG | The creature's name, then its tray and slot on the shelf. Every egg has its own; eight are also in the base library, the same bytes; `JE` (Jester, tray 1, slot 5) has no egg on the disk, its egg is a download |
| INF, DEF | An info page and its observation form (free text) |
| STB | `[ODDBALLZ]`, then `string0=` to `string5=`: the creature's tip strings |
| TXT | A sound list, as in Petz 5: `Sounds root path=<folder>`, then one sound file per line; the line number is the sound's id. 13 lists on the disk name 3,965 rows, 7 in the downloads 2,275 |
| SDB, RDB | Brain tables: `DTB Section 1:` to `3:`, rows of numbers, `End of DTB`. SDB is in the egg, RDB in its retail extension |
| OUT | `PAL`: the palette as resource-script text (`23329 PAL BEGIN`, quoted hex lines, `END;`) |

31 of the program's 497 strings count their closing NUL in their length; `strings.json` keeps it.

### Editable egg profiles and palettes

- **Egg profiles** (`reframed-oddballz-egg-v1`, [`web/oddballz/egg-profile-import.js`](../../web/oddballz/egg-profile-import.js)). Alongside classic Windows-1252 `[ODDBALLZ]` `.INI` files, Oddballz File Manager, Egg Profile pages and Image Maker accept and export `.egg.json` documents with UTF-8 `name`, `creature`, named `sliders`, calendar `lastVisit` (`day`, `month`, four-digit `year`), boolean `firstTime` and `brandNewEgg` flags, and optional `extras`. Exporting for classic Oddballz compiles `.egg.json` back into the retail `[ODDBALLZ]` `.INI` layout.
- **Palettes** (`reframed-palette-v1`, [`web/shared/browser-palette-file.js`](../../web/shared/browser-palette-file.js)). `Local Files > Palettes` accepts `.palette.json`, 256-colour 8-bit `.bmp` files, and 768-byte or 772-byte `.act` colour tables ([`web/oddballz/local-files-types.js`](../../web/oddballz/local-files-types.js)).

## The bundle

`python -m tools.oddballz.assets bundle` writes what the Oddballz page loads into `build/resources/oddballz/bundle/`
(`--out DIR` names another folder; `--tree DIR` another tree). It reads the tree only. It needs
Node.js for the sounds (below), and nothing else: no encoder is installed.

- `manifest.json` (`oddballz-bundle-v1`): `files` maps each item's name to `{"file", "size", "sha256"}`, where
  `file` is `<SHA-256>.bin`, the item's bytes under the name of their own hash; `eggs` lists each egg of the crate
  (`code`, `name`, and the `tray` and `slot` of its TAG, both counted from 1), from the tree's catalogue: the retail
  disk's seven and then, with `--include-food` (the playpen that is served), the six downloadable ones, each of which
  is hatchable too; `playpens` lists the 24 disk backgrounds and nine from the re-release. There is no `downloads` list (a
  bundle that has one fails the image check). Without `--include-food` the crate is the retail seven and the six
  eggs' tray filmstrips are in the bundle unlisted.
- **A picture travels as JPEG XL, never as a bitmap**: its file is a [package](../formats/jpeg-xl-pictures.md#package-blob),
  the tree's own `.jxl` stream with its recipe, and its row has `picture`, the size and SHA-256 of the bitmap the
  package rebuilds. That is each playpen background (`playpens/<NAME>.bmp`: the original `.BMP` file) and each
  filmstrip's sheet (`<name>.flm`), whose row also has `frames`, the size and SHA-256 of the original FLM resource.
  The folder holds no bitmap and no FLM bytes.
- **A PCM sound travels as a sound package where that is smaller**: a WAV resource
  (`sounds/<STEM>`, `cat-waves/<CODE>/<STEM>`) or a Pop Box song (`songs/JB_TUNE<n>.WAV`) is shipped as a `PZSF`
  package of `web/shared/browser-sound-flac.js` ([converted formats](../formats/converted-formats.md#oddballz)), and its row has
  `sound`, the size and SHA-256 of the WAV file the package rebuilds; `file`, `size` and `sha256` are the package's,
  `resource` and `source` are as before. The folder then holds no copy of that WAV file. A sound whose package is
  not smaller travels as its file, with no `sound`. The tree keeps its `.wav` files unchanged.
- **The rest of a creature's voice travels as one item an egg.** Before that the bundle named only 14 to 27 of an egg's sounds (the egg's voice in the tray, the hatch, the
  meal, the roar, the songs), and the page played no other: of 17,130 sounds the thirteen creatures asked for in a
  natural-play run, the tree held the file for 16,227 and the bundle named it for 4,851. Now, with
  `--include-food`:
  - The single items stay as they were (`cat-waves/<CODE>/<STEM>`, `sounds/<STEM>`): they are what the playpen reads
    while it loads.
  - `cat-waves/<CODE>/voice`, for each egg that hatches from the bundle: every other sound the egg's list
    (`<CODE>_SND.txt`) names that its own modules hold (`.ODX` first, then `.ODD`), found by the row's base name as
    the program finds it, whatever folder the row gives. 39 (Snowbo) to 111 (Skorch) sounds an egg, 1,191 in all,
    22,357,378 bytes of WAV (per egg: Modvark 95, 1,887,593; Zott 96, 2,878,663; 102 69, 875,755; Dynaroo 107,
    2,352,283; Grinnz 102, 1,131,088; Honker 103, 1,631,653; Jester 90, 1,557,450; Lips 109, 2,239,098; Norvil 102,
    1,307,367; Skorch 111, 2,101,805; Quadrapus 94, 2,013,400; Snowbo 39, 1,060,734; Walret 74, 1,320,489; counted from
    the tree's records).
  - `cat-waves/common`: the shared libraries' sounds that some egg's list names and no `sounds/<STEM>` item holds
    (41 sounds, 636,379 bytes of WAV: the animal and transformation sounds, `DOING`, `SNIFF1`, the four Pop Box
    tunes' library copies, and `CHICKEN2` and `PIG1` of the retail resource library). It is made from every egg's
    list.
  - A voice's row has `voice` (`waves`, how many sounds; `size`, their WAV bytes in all) and no `sound`, `resource`
    or `source`. The item is a 32-bit little-endian length, that many bytes of JSON (`{"waves": [{"name", "module",
    "size", "packed", "wave": {"size", "sha256"}}]}`), then each sound in that order, `size` bytes: its `PZSF`
    package where the writer's rule chose one (`packed`), else the WAV file; `wave` is the tree's record of the WAV
    file. The list is inside the item and not in the manifest: the manifest's SHA-256 of the item covers it, and
    1,232 more rows would have added about 0.7 MB to a manifest of 0.46 MB that every start fetches. One item a
    sound was not possible either: the servers refuse a bundle of more than 2,048 files
    (`server/petz/runtime_assets.py`), and the page fetches six items at a time.
  - A row whose file no module of the tree holds is left out, as before (Norvil's `ZZ_` rows, `BOGUS.WAV`,
    `EY_FEAR2`, Grinnz's `GZ_LAFF5`): the original plays nothing there. A record whose file is not in the tree is
    left out too, which is what lets the partial trees of the tests build; the tree's own check, not the bundle
    writer, is what finds a missing file.
  - What is shipped (the packages' size, and the build time of the one Node step, which now packs 1,232 more
    sounds) is not measured yet; at the tree-wide ratio measured for the packages (30.9 MB as 13.5 MB) the added
    23.0 MB of WAV would be about 10 MB.
  - Tests: `test_oddballz_food_bundle.py` (the two voices of a small tree), `oddballz-creature-voice.test.mjs` (the
    item's reader, damaged items, the load on request, and, with the tree and a built bundle, every row of every
    hatchable egg's list against the tree's own records), `deploy/check_oddballz_image.py` (each installed egg has
    its voice).
- Frame tables (`<name>.flh`) and the palette's text (`palette`, the base library's `PAL.out`) travel as they are.
- The creature the playpen shows ([milestones 4](playpen-and-creature-drawing.md#a-creature-standing-milestone-4) and
  [5](playpen-and-creature-drawing.md#it-animates-milestone-5)): `creature` in the manifest names it (`{"code": "WA", "name": "Walret", "animation":
  1, "frame": 0, "textures": ["HAIR10"]}`: frame 0 of `ODD1` is where it stands before its first script); its LNZ
  (`creature/lnz`) and the default one (`creature/master`) travel at their padded length, the length the program reads a
  resource at (the padding is zeros), the animations' header `ODD.bhd` (`creature/header`) and its egg's script library
  `WA.scp` (`creature/scripts`) as they are, each row with `resource`, the size and SHA-256 the tree records for the
  true bytes, which the page checks; every animation of the header's set, `ODD0.bdt` to `ODD339.bdt` one after another
  in the header's order, each from the library that holds it (102 from the base library, 238 from the retail one),
  as one item (`creature/animations`, 4,845,140 bytes raw) whose row's `parts` are the tree's records of each, which the page
  checks one by one. Where `PZAN` version 2 delta-plane packages ([converted formats](../formats/converted-formats.md#the-three-packages)) are smaller under quality-5 brotli, `creature/animations` travels as a `PZJF` version 2 byte-file form (`row.animations` recording the rebuilt concatenation's `size` and `sha256`, while `row.file`, `row.size` and `row.sha256` describe the transmitted form), and [`web/oddballz/bundle.js`](../../web/oddballz/bundle.js) rebuilds it through [`web/shared/browser-packet-form.js`](../../web/shared/browser-packet-form.js) while keeping backward compatibility with plain unpacked manifests. Its texture `textures/HAIR10.bmp` travels as a picture (the loose file `art/textures/HAIR10.BMP`, the same
  bytes as the base library's `HAIR10` bitmap).
- Before adding the re-release backgrounds this bundle had 61 items, 5,934,477 bytes: the palette, `filmstrips/PLAY` and `filmstrips/SHLF`, the thirteen eggs'
  filmstrips (`eggs/<code>`, the disk's seven and the six downloads), 24 backgrounds, the creature's six files. A
  second run rewrites nothing; a file that no longer belongs is removed.

**Writing the sounds and animations.** [`tools/oddballz/assets/bundle.py`](../../tools/oddballz/assets/bundle.py) (`format_packages`) hands every distinct RIFF/WAVE item and version 11 BDT clip (with the BHD ball counts) to Node once, as the
ranges of one temporary byte file, through the Petz 5 bundle's bridge [`tools/petz/bundle_formats.mjs`](../../tools/petz/bundle_formats.mjs): it packs with the browser's own modules, unpacks each package again and compares it with the file's bytes,
and answers a package only where its brotli form (quality 5) is smaller than the raw bytes' brotli form at the same
quality, since an item is served with HTTP compression. Node is started only when an item is a RIFF/WAVE file or a version 11 BDT, so
a tree of stand-in bytes (the synthetic tests) needs none. With such a file and no Node the command stops. The
choice depends on Node's brotli (26 in the workflows), and whether another release ever chooses differently was not
tested. Nothing has to reproduce a served manifest any more (the egg packs that did are gone).

### The packets of a start

A start read about 655 bundle files, one request for
each item, for all thirteen eggs. The command line now writes the many small items every start reads into
**packets**, in Petz 5's packet form: the `PZJF` form of a byte file, read by `web/shared/browser-packet-form.js`
(moved from `web/petz/native-application-jxl.js`; Petz 5 imports it from there, unchanged) and written by Petz 5's
own writer, `tools/petz/bundle_jxl.py form()`. What is loaded, and when, is the same: all thirteen eggs' start data
is still read at the start.

- **The cut** (`bundle.py` `_pack`): one packet for each egg (`eggs/<CODE>`: its tray filmstrip, models, scripts,
  textures, transformations, tables and the sounds read at the start) and one for the shared start set (`start`:
  palette, Shelf and toy filmstrips, shared textures and transformations, toy and Shelf sounds, Pop Box songs, food,
  Lollipop, Snow, tips). Counted from the bundle manifest: 14 packets hold 714 items; an egg's packet 28 to 45 items and 366 to
  567 KB as its items travelled before, the shared one 218 items and 1.57 MB.
- **Left whole, one file each as before:** the three originals the image check asks for by their own SHA-256
  (`creature/header`, `food/scripts`, `brain/defaults`; `deploy/check_oddballz_image.py`); `creature/animations` (one
  4.8 MB item already); `cursors` (a touch-only device does not read it at the start); and everything read on demand:
  the thirteen voices and the shared voice, the Help (`help/oddballz-help.json`: `ODDZHELP.HLP` converted, its pictures
  as JPEG XL packages; the image check reads it and checks that it names the disk's file and carries no bitmap), About, Startup
  Screens, Egg Info, every playpen background, the Logo background's filmstrip.
- **Requests of a start:** the manifest, 14 packets and 7 whole items (`brain/defaults`, `creature/animations`,
  `creature/header`, `cursors`, `egg-info/strings/582`, `food/scripts`, the chosen background): 22, against about
  656. Counted from the manifest and the code, not from a browser's request log.
- **A packet** is a byte file: its items one after another, each as the page reads it (the bitmap, the WAV file,
  the BDT clip, the padded resource). An item or BDT span that travelled as a picture, sound or animation package is a place of the form holding that
  same package (kind 0, 2 or 3, including `LOLP`, `SNOW`, `GRUB` parts in `food/animations` and Jester's override BDTs). Any other item lies there as it is, and items of equal bytes share one place. A packet
  with no package is the byte file itself. It is `<SHA-256>.bin` like an item, so the servers' route, the runtime
  export and the `oddballz` compression sidecars treat it as any other file (`server/petz/runtime_assets.py`
  `oddballz_manifest_records` lists the packets and accepts a packed row).
- **The manifest** (still `oddballz-bundle-v1`; one without packets stays valid): `packets` maps a name to
  `{"file", "size", "sha256", "bytes"}` (`bytes`: the size of the byte file the form rebuilds; absent for a plain
  packet). A packed item's row has `packet` and `offset`, no `file` and no `sound`; its `size` and `sha256` are of
  the bytes the item gives, and a picture keeps `picture` (equal to them). `frames`, `resource`, `parts`, `source`
  are as before.
- **In the browser** (`bundle.js`): the first read of a packed item asks for its packet once, through the same
  transfer as an item (three attempts, the six-slot limit, the loading line, the reason on failure, which names the
  packet). The file is checked against its size and SHA-256, rebuilt by the shared module (pictures by the picture
  keeper, sounds by `browser-sound-flac.js`), and kept in memory while the bundle lives; every item read is cut out
  as a copy and checked against its own size and SHA-256 before a reader sees it, and the readers' further checks
  (`resource`, `frames`, `parts`) run as before. A packet that failed is forgotten, so the next read asks again.
  The rebuilt packets stay in memory (13.2 MB in all by the manifest's sizes) because later reads return to them:
  an egg's sound list when it is taken out, the default model for an Egg Info portrait.
- **`bundle()` in Python** writes packets only when asked (`packets=True`; the command line and the hosted browser
  check ask). The item tests keep describing each item's exact bytes without packets, and
  `test_packets_hold_every_start_item_exactly_and_leave_the_others_whole` compares the two exports item by item.
- **Tests:** `tests/oddballz/oddballz-bundle-packets.test.mjs` (stand-ins: one transfer for many items, exact
  items, retries, refusals, the manifest check; and, with a built bundle, every packed item of every packet rebuilt
  by the real decoder and checked), `test_oddballz_food_bundle.py`, `tests/petz/test_runtime_assets.py`,
  `test_browser_oddballz_dynaroo_oracle.py` (the hosted check's reading of an item out of a served packet). The
  hosted browser check (`check_browser_oddballz_playpen.py`) now builds its bundle with packets; where it asked
  for an item's own file it asks for the file the item travels in, and it cuts an egg's Brain tables out of the
  served packet and compares them with the originals.
- **Verification limits.** The wire size of the packets
  after brotli and the start's wall time and memory in a browser are unmeasured. Unlike Petz 5's export, the tool does not rebuild each packet in Node before the manifest
  names it (it never holds the bitmaps' bytes, so it has no whole-file SHA-256). The per-item checks in the browser
  and the built-bundle test stand in for that.

**Serving.** With the chooser on, both servers answer `/api/oddballz/bundle/manifest.json` and
`/api/oddballz/bundle/<64 hex digits>.bin` from the bundle folder (beside the Petz 5 asset directory:
`build/resources/oddballz/bundle` for a checkout; `handler_for(oddballz_bundle_root=...)` names another), and nothing
else of that folder. The production server lets the browser keep a `.bin` for good (`immutable`: its name is its
content) and revalidate the manifest by ETag. A server without the folder answers both as files that are not
there, and with the chooser off they are answered as any address that does not exist.

**In the browser** (`web/oddballz/bundle.js`): the manifest is checked before anything is fetched from it (names,
sizes, hashes, a file's name against its hash); every file is checked against its size and SHA-256 when it arrives;
a package is rebuilt by the project's picture keeper (the same decoder and worker as Petz 5's pictures) and the
bitmap checked against `picture`; a filmstrip's FLM is cut out of its sheet with the frame table and checked
against `frames`; a sound package is unpacked on the page when its item is read and the WAV file checked against
`sound` (the package's own SHA-256 pass is left out, the manifest's record is checked instead), so the port's sound
code (`sound-wave.js`, `shelf-sound.js`) gets the same WAV bytes as before and is unchanged. A package that does
not unpack, or unpacks to another file, stops the load like any file that does not check; an item without `sound`
is read as its file, which keeps older bundles working. The single sound items are read
once, while the playpen loads (`loadOddballzShelfWaves`), so a shelf cue, an egg's voice in the tray and a hatch
play from bytes already rebuilt.

**A creature's voice comes when its egg is taken out.** The start reads no
voice item. When an egg leaves the tray (`egg.js`, where the egg sprite takes the slot's egg) and again when its
creature is loaded (`world.js` `loadCreature`, which also covers a creature that is out when the page opens), the
playpen calls `shelfSound.loadEggVoice(code)` and goes on without waiting. That reads, in the background, the egg's
list, `cat-waves/<CODE>/voice` and, the first time for any egg, `cat-waves/common`: two or three requests instead of
about a hundred. `loadOddballzVoice` (`bundle.js`) checks the item whole against the manifest, cuts it by its own
list, unpacks each package and checks each WAV against its record, one sound a turn of the event loop. The loader
then gives every row of the list its file by the row's own path (so a row in small letters or with no folder is
served too): from the egg's voice, the egg's start-up items, the common voice, then the shared sounds read at the
start, the order of the program's own look-up. A load is started once an egg and kept for the page's life; a failed
one writes a console warning, leaves the creature its start-up sounds and is tried again at the next request.

- **What the player hears meanwhile.** The egg must wobble before it hatches and the hatch sounds are start-up
  items, so on an ordinary connection the voice is there before the creature is. If it is not, an everyday sound
  that is asked for before the voice has come is not played that once, exactly as a row whose file no module holds:
  1018:1580 finds no file and starts nothing. It is not queued and not played late.
- **Play does not depend on it.** Admission (1018:1580) draws no random number, and nothing of the game reads its
  answer, the owners' deadlines or the count of samples playing (`oddballz-sound-output-independence.test.mjs`); the
  sound owner's stop draws its number whether or not a table or a file is there. `oddballz-creature-voice.test.mjs`
  replays one trace with the voice never there and with it there from the start and requires the same states,
  rectangles, frames, cursor and random numbers after every update.
- **Not done:** nothing is fetched ahead for the other eggs of the tray; a voice is held in memory once read (a
  page that hatches all thirteen holds about 23 MB of WAV); the loader still asks for each item by its own request
  and keeps nothing but the HTTP cache.

So the art the page draws from is, byte for byte, the original files' content, and a file that
does not check stops the drawing with "The playpen could not be drawn." A server without the bundle gives "The
Oddballz art is not on this server." Nothing rebuilt is stored.
