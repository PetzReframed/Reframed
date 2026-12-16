# Oddballz: scope and assets

[Documentation](../README.md) | [Oddballz](README.md)

What the Oddballz port covers, the original disk and what is imported from it, the downloadable eggs, the `resources/oddballz/` tree, and how it is imported, verified and rebuilt.

Oddballz (PF.Magic, 1996) is a second game beside Petz 5, ported from the original program and files without an
emulator. Its named asset tree, `resources/oddballz/`, rebuilds the imported retail disk and the six downloadable
eggs byte for byte.

## Current state

The page starts with the eggs in their crate. An egg can be taken out, moved, thrown, hatched and, unhatched or
hatched, returned through the funnel; a hatched creature can be stroked, carried, fed and played with through the
Shelf. The milestone number in `content/status.json` names the current work area, not completion of every
interaction; [Hatching and hands](creature-behaviour.md#hatching-and-hands-milestone-6) says which paths are
implemented and how far each is verified. The sections on milestones 3 to 5 in the other pages describe the
rendering and animation foundations.

### Playing it

- The game chooser and the Oddballz routes are behind `PETZ_GAME_CHOOSER`, on by default
  (`server/shared/game_chooser.py`). Open `/games/` and choose Oddballz.
- The development server reads a prepared bundle at `build/resources/oddballz/bundle/`: the manifest and all its
  content-addressed blobs must come from the same build. `python -m tools.oddballz.assets bundle --include-food`
  makes it; `--include-food` adds the five food sprites' models, scripts, sounds and state tables and the Shelf
  contents, and the manifest then holds `stageContents: 1`. The command has no option that chooses eggs: every
  served bundle holds all thirteen. A bundle without `--include-food` is built only by tests (the first-start stage
  pins and the bundle unit tests); it keeps the retail seven in its crate, with the six added eggs' tray filmstrips
  in it unlisted, because giving it thirteen eggs would mean pinning its stage pictures again.
- The game image keeps the prepared bundle at `/app/assets/oddballz/bundle/`. A bundle copied out of a container of
  the matching image revision can serve a development server; copy it with the server stopped, so that a player
  cannot load a mixture of revisions.
- When a bundle lacks something, the mounted playpen says so: it lists the eggs of the crate that cannot hatch and
  shows when food and Shelf toy controls are unavailable. A complete roster with full playpen data shows no notice.
  The playpen draws program hints even when a bundle has no per-egg tip tables: a request for a missing egg hint
  clears the current text and the timed tutorial continues.
  Compact hatchable bundles also display the tutorial. When the compact tray's eggs have their original STB files,
  the exporter includes them. Hatching selects the egg's introduction, then its next retail hint when the loose
  creature's tutorial counter reaches 140. [Tutorial timing](../../web/oddballz/text-tips.js) · [Authored replay](../../tests/oddballz/oddballz-authored-hatching.test.mjs)

### The eggs in the crate

The six downloadable eggs follow the retail seven. Grinnz's original TAG places it on tray 2, slot 1; Norvil (`NV`),
Snowbo (`SM`), Skorch (`PF`) and 102 (`DA`) are on tray 1 in slots 3, 6, 11 and 12, and Jester (`JE`) in slot 5.

- Each of the six has a stage test for pointer pick-up, hatching, its textured coat, its egg-out voice and the
  return through the funnel.
- **Jester** hatches with its own animation header of 341 clips and carries its own copies of clips 10, 339 and
  340; after a funnel return, picking Norvil selects the common 340-clip header again. The loader verifies the
  frame offsets of inherited clips before combining them with the selected header. A singing-handler test follows
  Jester's accessory action 857 through frames 416 to 425 of its local clip 10. A Pop Box released in front of a
  freshly hatched Jester plays the selected original WAV and produces event 117; Jester's retail Brain lists
  responses 250 and 251. In the seeded stock playpen Jester selects 251 without a forced choice, enters singing and
  sends one of its JE_SING recordings to the sound output; with 250 it turns toward the box and plays action 962.
  Stroking Jester rewards the choice, and the learned weight survives a funnel return and a fresh hatch.
- **Grinnz** shares the stock animation header and frames; a stage test selects it with the tray arrow, hatches it,
  verifies its voice and suede coat and carries it back to the funnel.
- **Dynaroo** is taken from tray slot 8 by a pointer drag and starts its original hatch animation with the five
  food sprites active.
- **Walret** stage tests cover pick-up, release on the floor, return of the hatched creature to its tray slot and
  selection of its egg again; and, with all five food sprites started before the first tick, the hatch, a
  right-button pick-up and the funnel return.
- When the playpen prepares its hatchable creatures it decodes the shared MASTER model text once; each creature
  and its Little one parent still get independently writable model data (a two-parent test verifies different
  inherited settings and independent slider factors with one decode). The two food eye owners share one decode of
  their EYE resource in the same way.
- When a creature has folded back into its egg, the original state transition aligns nonzero tilt and roll over
  five frames after saving the visit; a Walret test sets both angles at that boundary and checks the two
  controllers. How often tilt is visible in ordinary play is not measured.
- **The New Egg announcement (dialog 615)** is the original's: an egg whose tray slot has not had its "Brand New
  Egg" flag cleared in this browser's profile (profile integer 137, default 1) is announced once, on any start
  after the first (`Num Times Run`, integer 138, not zero). A player who had played a build with seven eggs sees the
  announcement once for each of the six added eggs; a new player sees none.

### Input

Mouse and touch drive the same original input. Covered by tests at the input adapter and, where named, on the
stage with Walret's stock tray:

- **Taking an egg by touch.** When a finger presses an occupied tray slot and starts dragging before the next
  30 ms update, the first update takes the egg at the point of contact and the next follows the finger. A tap that
  begins just inside a slot and ends a few pixels outside it before the update uses its contact position for the
  press and its final position for the release on the following update (stage test with a two-pixel move across
  the slot edge). A completed swipe lifts no egg.
- **Touch and mouse together.** On a device with both, a click of a real mouse button between two nearby taps lets
  the second tap pick up the egg, while the compatibility mouse events a browser generates keep the original touch
  double-tap. A held finger keeps control if a trackpad moves or releases a mouse button during the first drag,
  and a finger cannot release a mouse drag in progress. After loss of focus a new touch can take control if the
  browser has not confirmed the previous mouse press.
- **Cancellation.** If a held touch is cancelled or loses capture, the next update releases the drag at its last
  position; a replacement finger is sampled on the following update, even when the browser delivered both events
  between two ticks. A cancelled desktop mouse releases the playpen buttons at their last position, also with both
  buttons down, and a right-button pick-up works afterwards.
- **Focus.** When focus returns to the page by keyboard, a mouse button released in another window cannot take an
  egg, and a new press works at once; a mouse movement over the playpen can resume a button the browser still
  reports as held.
- **Menus.** A press on the stage that closes a playpen menu is consumed: a click over Walret's egg closes File and
  leaves the egg in its tray. The left and right arrow keys move between the available top-level menus, and
  Restore Original Colors keeps its own submenu navigation. On a narrow screen an open menu lies above the
  Help's windows.
- The empty start-up message is hidden once the canvas is playable, so that the middle of the room receives
  pointer events.

### Creatures, food and the Shelf

With a food-enabled bundle the playpen initialises all five food sprites and the Shelf contents at start-up. Stage
and component tests, with original geometry, models and scripts (some with simplified test artwork):

- A visible grub is taken from the jar, dragged and released; the first-start hint and the four opening frames of
  the Grub Jar are covered. Modvark throws a Grub.
- Walret hatches from the initial seed with the Shelf active. Pointer strokes enter and leave the petting state;
  contact on a sensitive body region selects the upset animation; repeated strokes show the original
  over-tickling hint; long strokes can put Walret to sleep. The original periodic update clears retained contact,
  after which an ordinary touch starts petting again.
- Walking scripts keep their target sprite, aim from the nose and test its position against a rectangle relative
  to the head; component tests cover Walret's near and far LightSwitch gaits, moving targets and the original
  Clumsiness setting.
- Fire is taken from the Shelf and released to launch Snow, which is followed across the playpen to its impact and
  back to storage. Collision tests cover the creature and all five food sprites.
- A hatched Walret with an active transformation and a due play check walks to the Shelf, swats the LightSwitch
  and keeps playing. The player can press the same switch to darken or relight the stage; quick relighting
  restores a transformed Walret's original model at its current age. These tests set the initial transformation
  directly.
- The Shelf funnel's original open, busy and close sounds play after a player gesture. The Shelf's camera button
  and the Space shortcut save a picture to the shared Picture Gallery when an egg or creature is out.

### Loading the bundle

- The loader verifies each downloaded game file before use. It keeps up to six distinct resource reads active
  through download, checksum and picture reconstruction (a test with twelve pictures holds six transfers until
  reconstruction can continue, and a failed picture can be requested again).
- An in-flight read is shared when different names refer to the same stored and decoded bytes, as for the Walret
  model and script; each consumer receives independent bytes, and raw and rebuilt requests for one stored file
  still verify their own output.
- When the whole unpadded original resource is exactly the privately owned response body, the file check also
  supplies the original-resource digest; padded originals have their prefix and trailing zeroes checked
  separately. For a roster of five hatchable eggs this saved six SHA-256 operations over 368,246 bytes of animation
  header and scripts. Load time in a browser has not been measured.
- When start-up or simulation stops with an error, the bundle cancels pending fetches and tells the picture
  decoder to stop; callers waiting for a free slot are released at once, and waiting pictures make no request
  afterwards.

### Leaving the page

Writes made while the page is hidden or left (`pagehide`, a hidden `visibilitychange`) do not wait for a read: the
creature's checkpoint is merged into the rows the page last read or wrote, and the tray and Shelf-position rows are
put directly; the transaction is asked to commit at once (`web/oddballz/storage.js`, `immediate`), because a
request's success handler is a later task that a page being torn down never runs. The writes of one
checkpoint share one transaction ("One checkpoint, one transaction" under
[what Oddballz keeps between visits](page-and-storage.md#what-oddballz-keeps-between-visits)). Limits: such a write does not
see rows another tab stored since, and a guarded tray or Shelf retry (an unmoved Shelf, or a repeat of an attempt
still pending) still reads first and is therefore not written by a page that is torn down.
`tests/oddballz/oddballz-leave-checkpoint-storage.test.mjs` covers this against a model of IndexedDB on a leaving
page.

Adding an egg profile ([File → Local Files, Egg Profiles](page-and-storage.md#file--local-files)) requests the
browser's leave warning while a confirmed write is pending; a successful commit or a failed attempt removes it,
and a failed save can be tried again by adding the file again. The same folder's Download writes an egg's saved
values as such a file.

### Checks of a served build

- `python -m deploy.check_oddballz_image --url <origin> --mode enabled` checks a served image: the playpen, all
  thirteen eggs (each hatchable and with its voice), the five food types with their model and sound owners, the
  original 1,734-byte Grub script fetched through the resource route with its digest, `stageContents: 1`, and the
  original 5,276-byte Brain defaults with a matching SHA-256. With `--browser` it takes Walret from the crate and
  hatches it through the game screen, carries and releases it, and requires Walret's foreground pixels inside its
  published bounds on the next sampled canvas; a missing creature, a held state or an empty frame fails. It reads
  Walret's stored visit date from a fresh IndexedDB connection before hatching and after the first pick-up and
  release, and tests hit detection in the middle of the room.
- The hosted playpen workflow builds one food-enabled bundle, and its Chromium check
  (`tests/oddballz/check_browser_oddballz_playpen.py --include-food`) hatches Dynaroo, Honker with Grinnz, and then
  Norvil, Snowbo, 102, Skorch and Jester from their own tray slots.
- The isolated interaction checks of the workflow require a passing test with the selected name: Node 24 can
  report a passing file when no test matches, and skipped tests, todo tests and suite names do not count. The
  grouped Pop Box run also requires the test that plays the stock WAV.
- `tests/oddballz/oddballz-playpen.test.mjs` compares the first-start stage before hatching and after resizing. With
  `ODDBALLZ_TEST_FIRST_START_BUNDLE` set to a prepared bundle's folder, the test matching `a first start shows the
  eggs in their crate` reads that bundle and leaves its files in place.

### Not yet verified

- The hosted playpen check and the image check have not been run since the change to thirteen eggs in every
  bundle; the touch gestures of the hosted check (a second finger lifted at the return funnel, Name
  releasing the first finger's canvas capture, a tap on Cleanup where a menu and the Help's window overlap) have
  passed only without a browser.
- A physical touchscreen, audio playback on a device, Dynaroo's complete textured appearance in a browser, and a
  browser run with the complete original artwork for the food and Shelf tests.
- **The background checkpoint on a phone.** To check it: on a later-day visit, start with a painted Walret of saved
  age 7 and hatch it to live age 13. Record the game document's `performance.timeOrigin` and watch
  `visibilitychange` and `pagehide`. Leave Walret out and bring a second tab of the same origin forward with the
  phone's tab switcher. From that tab, read age, visit day, name, learned responses and the presence of the coat
  through a fresh IndexedDB connection (`WALRET_STORED_PROFILE` in `tests/oddballz/check_browser_oddballz_playpen.py`).
  A hidden event followed by age 13 in storage before any `pagehide` verifies the checkpoint. Switch back, verify
  the same time origin and the painted hatchling, and stroke its coat. Reopening after the system evicted the page
  needs a separate trial; headless tab focus and a page reload establish neither.
- Autonomous behaviour of the creatures is incomplete; see
  [creature behaviour](creature-behaviour.md).

## Install Egg and the prepared egg packs (removed)

An image could once be built with fewer than thirteen eggs, and a player added one with File → Install
Egg from a prepared pack (`pack.json` and its `.bin` files) that had to match the SHA-256 of the server's exact
manifest; the installed files were kept in the browser database `oddballz.egg-packs.v1`. Since all thirteen eggs
ship in every image, and an installed egg must not be bound to a served manifest, the mechanism was removed:

- the File menu row (command 61602), its dialog, its texts (`oddballz.install.*`) and the "Play without installed
  eggs" link with its `?eggs=retail` address;
- `web/oddballz/egg-pack.js`, `egg-pack-import.js`, their two server routes, the pack half of `storage.js`, and the
  bundle loader's reading of installed packs and of a `downloads` list;
- the asset tool's commands `egg-pack`, `prepare-egg-pack` and `apply-egg-pack` with their modules, the bundle
  command's `--install-egg`, and the manifest's `downloads` key;
- the image check's `--expect-optional-eggs` and its retail and optional rosters, the workflows' flags, the browser
  check of the install, and the pack fixtures of the playpen check;
- the tests of all of the above.

**What a browser that installed a pack keeps.** Nothing a player owns was in the pack database: names, notes, coats
and creature profiles are in `oddballz.game.v1`, by tray slot and code, and are untouched. At a start, after the
bundle is opened, the page looks for `oddballz.egg-packs.v1` without creating it and deletes it when every egg its
packs name is hatchable in the served bundle; a pack of an egg the bundle does not ship leaves it alone, and Reset
deletes it in any case (`removeOddballzInstalledEggPacks`, `tests/oddballz/oddballz-egg-pack-removal.test.mjs`). The
page does not wait for this, and a failure of it is silent. This has not been run in a browser.

**What was kept, for a later import of original `.esp` files in the browser** (fan-made eggs exist): the Python
readers of the original files (`server/oddballz/downloads.py`, `cabinet.py`, `installshield.py`), the asset tool's
extract of the six known cabinets into the tree, and the tree's own `downloads` index (the cabinets' sizes, hashes
and `espinfo.inf` fields, which is not the removed manifest key).

## Scope

- The full retail game with all seven creatures.
- The six eggs that were offered as downloads (102, Grinnz, Jester, Norvil, Skorch, Snowbo), added to the tree beside
  the seven ([The downloadable eggs](#the-downloadable-eggs)).
- Its files are committed in their own tracked tree and ship in the private image as Petz 5's do.
- Same repository, new Oddballz folders; no Petz 5 path, URL, database name or test command moves.
- A game chooser page behind a deployment setting (on by default).
- In scope beyond the core game: installing extra eggs.
- Out of scope: roaming the whole desktop ("Fullscreen"), the screen saver, the Starter Kit maker. (The Shelf's Fullscreen button is the browser's full screen instead: see The Shelf's Fullscreen button under [The chooser and the Oddballz page](page-and-storage.md#the-chooser-and-the-oddballz-page). Its Create Starter Kit button is the menu bar's gear instead: see [The Shelf's gear](page-and-storage.md#the-shelfs-gear).)
- Code only: the original program is read, never run.

## Where things are

| Path (code repository) | Contents |
| --- | --- |
| `server/oddballz/` | Readers for the original files, as `server/petz/` is for Petz 5: `installshield.py` (archives, explode), `disk.py` (the disk folder), `cabinet.py` (Microsoft cabinets, MSZIP), `downloads.py` (the folder of downloadable eggs, `espinfo.inf`), `ne.py` (16-bit modules, resources, NAMETABLE), `win16.py` (16-bit string tables, dialogs, menus, version blocks), `ballz.py` (BHD/BDT version 11), `scp.py` (16-bit scripts), `tables.py` (text tables, PALT, STBL) |
| `tools/oddballz/assets/` | `python -m tools.oddballz.assets extract`, `build`, `verify`; `tree.py` (what goes where, what is left out), `module.py` (a module as parts and resources), `kinds/` (resource bytes to files and back) |
| `resources/oddballz/` | The named asset tree; `.gitattributes` keeps `resources/oddballz/** -text` |
| `build/resources/oddballz/` | The rebuilt original files (generated, ignored by Git) |
| `tests/oddballz/` (`test_oddballz_*.py`, `oddballz-*.test.mjs`, `oddballz_fixtures.py`) | Tests and the synthetic inputs they make |
| `server/shared/game_chooser.py` | The setting `PETZ_GAME_CHOOSER`, the addresses of the chooser and of the Oddballz page, the bundle's addresses |
| `web/games/` | The game chooser: `index.html`, `chooser.css`, `chooser.js` |
| `web/oddballz/` | The Oddballz page: `index.html`, `app.js`, `storage.js` (everything Oddballz keeps in a browser), `art.js` (palette, colour look-up, filmstrip and bitmap readers), `playpen.js` (the stage, its size and its drawing), `bundle.js` (the bundle's loader), `lnz.js` (a creature's LNZ as the program reads it), `ballz.js` (version 11 animations, the turning tables, the pose of a frame), `shape.js` (the shape an animation is given when it loads), `draw.js` (the order of a frame's balls, their shades, the frame with its lines and pupils), `raster.js` (the span tables, a ball, a line), `texture.js` (a ball's texture), `script.js` (script libraries and the script interpreter), `creature.js` (the creature as its scripts move it: its BallState, frames, poses, rectangle, the brain's stand-in), `style.css`, `content/status.json`, `icons/` |
| `tools/oddballz/assets/bundle.py` | `python -m tools.oddballz.assets bundle`: what the page loads, written from the tree |
| `build/resources/oddballz/bundle/` | The bundle (generated, ignored by Git) |
| `tools/oddballz/make_site_icons.py` | Writes `web/oddballz/icons/` from the game's icon in the tree, in the frame of Petz Reframed's site icon |
| `tools/babyz/make_site_icons.py` | Writes `web/babyz/icons/`, the picture of Babyz's card on the game chooser, from the icon of `Babyz.exe` in the installation `BABYZ_GAME_DIR` names, with the functions of the Oddballz tool; the written files are the icon's tracked form, as Babyz has no tracked asset tree |

## The disk

The input is a folder holding the files of the installer disk (one copy; the UK edition: its startup
dialogs name Mindscape and a price in pounds). It has 14 files, 17.1 MB:

| File | What it is |
| --- | --- |
| `ODDBALLZ.Z` | InstallShield 3 archive, 68 files, 26,166,456 bytes unpacked: six eggs, the seventh egg's extension, the retail libraries, the screen saver, loose art and songs |
| `ODDLINGZ.1`, `ODDLINGZ.2` | One archive split over two volumes, 10 files, 5,412,353 bytes: the program, the base libraries, the Walret egg, the sound library DLLs, the Starter Kit maker's files |
| `SYSTEM.Z` | Archive, 7 files, 335,326 bytes: Microsoft WinG 1.0, CTL3D, `DVA.386` |
| `MANIFEST.Z`, `~INS0762.LIB` | Archives with the installer's own listings (3 files) and resources (1 file) |
| `ODDZITRO.DLL`, `ODDZITRX.DLL` | The startup screens' dialogs (module name `ODDZITRO` in both): Starter Kit wording and retail wording |
| `ODDZHELP.HLP`, `README.TXT` | The help file (WinHelp 3.1) and the README |
| `SETUP.EXE`, `SETUP.INS`, `SETUP.PKG`, `AUTORUN.INF` | The installer |

Every program on the disk is a 16-bit NE module, except Microsoft's `WING32.DLL` and `DVA.386`.

### Archive format, as read

`server/oddballz/installshield.py` reads a volume as a 255-byte header, the packed files, a directory table and a file
table. The fields it uses (little-endian):

| Header offset | Field |
| --- | --- |
| 0 | signature `13 5D 65 8C` |
| 0x0C | file count (16 bits) |
| 0x12, 0x16 | packed and unpacked totals |
| 0x1F | this volume's number (0 in an archive that is not split) |
| 0x21 | in a split archive: where the file that crosses to the next volume starts |
| 0x25 | in a later volume: where the continuation of that file ends |
| 0x29, 0x2D | directory table offset and size |
| 0x31 | directory count |
| 0x33, 0x37 | file table offset and size |

A directory entry is a file count, the entry's size, the name's length and the name. A file entry is 30 bytes
(last volume, directory index, unpacked size, packed size, offset in its first volume, DOS date and time,
attributes, entry size, flags, a byte, first volume, name length), the name, a NUL and 12 more bytes. Each volume
of a split archive carries the whole table of contents; a file that crosses volumes continues right after the next
volume's header. Other header bytes are not interpreted.

Checked on this disk: all 89 files unpack to exactly their declared size from exactly their packed bytes, the
sizes add up to each header's total, both `ODDLINGZ` volumes hold the same table of contents, and the continuation
of `ODDBALLZ.WAD` ends where the second volume's header says.

Files are packed with the PKWARE Data Compression Library ("implode"; the decoder is `explode`): two header bytes,
then literals and length/distance copies in three fixed prefix codes. Every file of the disk uses plain (uncoded)
literals and the largest window. The reader refuses a stream that ends before its end code, copies from before its
start or gives more than the declared size.

### Safety of the input

The disk folder is only read: nothing in it is run, written or changed. Its bytes are untrusted:

- Only regular files directly inside the folder are read; at most 256 files of at most 64 MiB each.
- An archive has at most 16 volumes and 4,096 files; a file unpacks to at most 64 MiB and an archive to 256 MiB.
- Every offset and length is checked against the bytes it points into (archives, NE tables, every resource).
- A member path that is absolute, has a drive, climbs with `..`, or has characters Windows forbids is refused; two
  members with the same path are refused.
- No archive path reaches the file system: each file goes to the place `tools/oddballz/assets/tree.py` gives it,
  resource names pass `safe_name`, and a file that has no place and no listed reason to be left out stops the
  import before anything is written.

## What is imported

The disk holds 97 files once unpacked (89 in archives, 8 loose). 76 are imported, 21 are not.

| Kept as | Files | How it is rebuilt |
| --- | ---: | --- |
| Whole module | 20 | From its `ne/` parts and its resources: the four libraries (`ODDZREZ.DLL`, `ODDZREZX.DLL`, `ODDZSND.DLL`, `ODDZSNDX.DLL`), the fourteen egg modules (`.ODD`, `.ODX`), the two startup libraries |
| Plain file | 54 | As the tree holds it, a bitmap from its picture and recipe: 24 playpen backgrounds, 24 textures, 4 songs, the help file (its five pictures kept beside it as pictures, `help/pictures/`), the README |
| Program, resources only | 2 | `ODDBALLZ.WAD` (the program) and `ODDBALLZ.EXE` (its loader): their resources are imported, their code is not kept and the files are not rebuilt, as with `Petz 5.exe`. The index keeps each file's size and SHA-256 and every resource's offset |

Not imported; the index lists each with its size, SHA-256 and reason (`notImported`):

| Files | Reason |
| --- | --- |
| `winsys/*` of `SYSTEM.Z` (7) | Microsoft redistributables the port does not use |
| `SETUP.EXE`, `SETUP.INS`, `SETUP.PKG`, `AUTORUN.INF`, the three `.LST` listings, `_ISRES.DLL` (8) | The installer's own programs, scripts and listings |
| `SOSLIBOD.DLL`, `OSNDCLBK.DLL` (2) | The HMI Sound Operating System library (third party). It matters only as evidence of how sounds were mixed; a copy for that study belongs under the ignored `local/` |
| `StartKit/STARTKIT.INS`, `EGG.INS`, `STARTKIT.Z` (3) | The Starter Kit maker (out of scope). `STARTKIT.Z` is an archive inside the archive; it is recorded whole |
| `ODDBALLZ.SCR` (1) | The screen saver (out of scope) |

### Original Starter Kit creation

The player releases Shelf button 3 or chooses **Create Starter Kit**. Shelf handler `1150:0e3c` issues command 5. The shell command dispatcher in `11b0:286e` calls `11b0:4717` to confirm and invokes `11b0:3e13` only on result 1. The program includes confirmation dialog 609 and strings 7025–7026. Resource 7850 formats `%s\startkit\setup.exe -f%s\StartKit\StartKit.ins`. The launcher calls WinExec with show mode 5 and handles return values below 32 as launch failures. The external InstallShield script owns media creation. The button's release itself (`1150:166f..16dd`) tells the creature event 12, leaves command 5 and plays a button click. The port makes no Starter Kits: on the page the button is the menu bar's gear, and command 5 shows or hides the bar ([The Shelf's gear](page-and-storage.md#the-shelfs-gear)).

The shipped 39,196-byte `StartKit/STARTKIT.INS` asks for two blank 1.44 MB floppy disks at offset `0x0943`. Its disk-one copy sequence names `Readme.txt`, `Setup.pkg`, `ODDZITRO.DLL`, `Setup.ins`, `~ins0762.lib`, `Setup.exe`, `MANIFEST.Z`, `SYSTEM.Z` and `ODDLINGZ.1` (offsets `0x0b02–0x0d99`). The second prompt is at `0x0dcd` and its copy sequence names `Oddlingz.2` at `0x0e99`. The original nested `STARTKIT.Z` contains two archive listings. `ODDLINGZ.LST` records nine members including the Walret egg, game libraries and both maker scripts. `SYSTEM.LST` records the Windows redistributables. The extraction inventory is retained under `local/oddballz/extract-STARTKIT.Z.json`.

The retained UK installer CD contains all ten named output basenames. Its InstallShield 3 archives allow a closer comparison. A reader of InstallShield 3 archives (a scratch script, not committed) identifies the two members of the 1,070-byte `STARTKIT.Z` as `ODDLINGZ.LST` (837 bytes) and `SYSTEM.LST` (734 bytes). Both decompressed lists are byte-identical to their namesakes in the CD's `MANIFEST.Z`. All nine listed ODDLINGZ members match the corresponding CD archive entries by path, original size and compressed size. The CD volumes have one additional member, `StartKit/STARTKIT.Z` (1,070 bytes, compressed to 859), absent from the list. The CD's `SYSTEM.Z` matches all seven listed members by those three fields, with no additional member.

These comparisons identify the original source members. They do not establish the contents of two disks actually written by the maker. The lists contain no per-member content hashes. The retained split volumes are from the CD, and there is no observed maker output here to settle the final archive membership, split point or header bytes. The compiled script contains a library-compression status string at `0x1188` and a list-read error at `0x12b7`. The external Starter Kit maker remains outside the browser port's scope.

Both startup libraries are imported. Which of them the installer copies, and under which name, was not read from
the setup script.

## The downloadable eggs

Six more creatures came as downloads, not on the disk: one file each, `<name>.esp`, the eggs
that were offered for download (6 files, 5,755,380 bytes). Each is a Microsoft cabinet holding one egg, `<NAME>.ODD`
and `<NAME>.ODx` (spelled with a small x), in one compressed folder, and `espinfo.inf` in a second. The egg pair is
the same NE egg format as the disk's seven (module name `ODDZEGG`, version blocks by PF. Magic). Jester is the
creature whose TAG, LNZ and info text the disk's base library has without an egg.

| File | Bytes | Creature (TAG code) | Tray, slot | Egg version | `.ODD`, `.ODx` bytes |
| --- | ---: | --- | --- | --- | --- |
| `102.esp` | 589,029 | 102 (`DA`) | 1, 12 | 1.02 | 1,378,304, 18,432 |
| `Grinnz.esp` | 926,214 | Grinnz (`GZ`) | 2, 1 | 1.06 | 1,725,952, 19,456 |
| `Jester.esp` | 1,245,955 | Jester (`JE`) | 1, 5 | 1.02 | 2,307,584, 19,968 |
| `Norvil.esp` | 943,317 | Norvil (`NV`) | 1, 3 | 1.06 | 2,410,496, 18,432 |
| `Skorch.esp` | 1,139,131 | Skorch (`PF`) | 1, 11 | 1.04 | 3,038,720, 18,432 |
| `Snowbo.esp` | 911,734 | Snowbo (`SM`) | 1, 6 | 1.02 | 1,924,096, 16,896 |

**`espinfo.inf`** (116 or 119 bytes) is one CR LF line of three quoted fields, alike in all six but for the name:
`"ESPFILE|@|1.01","<Name>, One of the original 13 by PF Magic","Downloaded from AmberOddballz;  http://go.to/Oddballz"`:
the package's format and version, a title, and a credit naming a fan site. `server/oddballz/downloads.py` reads it; the
tree keeps it byte for byte (`eggs/<NAME>/espinfo.inf`) and the index holds its fields (`downloads`, `info`). The
cabinets' dates give the eggs' files 1996-11-04 to 1997-11-20 and every `espinfo.inf` 2001-03-25: the eggs are PF.
Magic's, packed later by that site (inferred from the dates and the credit; nothing else records who made the
cabinets). Neither the program's strings nor the setup script's mention `.esp`; both name `.EGG` files.

### Cabinet format, as read

`server/oddballz/cabinet.py` reads a cabinet as Microsoft's description of the format gives it
([sources](#sources-outside-the-disk)), little-endian:

| Part | Fields used |
| --- | --- |
| Header, 36 bytes | `MSCF`; three reserved words (must be 0); the cabinet's size; where the file table starts; version 1.3; folder and file counts; flags (1: continues another cabinet, 2: is continued, 4: reserved areas follow); a set id and number |
| Reserved areas (flag 4) | the header area's size (16 bits), the sizes of each folder's and each data block's area (8 bits each), then the header area |
| Folder, 8 bytes and its area | where its first data block is, its block count, its compression (1 = MSZIP) |
| File, 16 bytes and a name | unpacked size, place in its folder's unpacked bytes, folder (0xFFFD to 0xFFFF: a file that spans cabinets), DOS date and time, attributes (0x80: the name is UTF-8, else Windows-1252), the NUL-ended name |
| Data block, 8 bytes, its area, its bytes | checksum (0: none), packed size, unpacked size |

A block's checksum is the exclusive or of the 32-bit little-endian words of its packed bytes, the one to three bytes
left over taken as one number with the first of them highest; continued in the same way over its two size fields and
its reserved area. An MSZIP block is `CK` and a deflate stream that ends inside the block and gives at most 32,768
bytes; its copies may reach back into the earlier blocks of the same folder, so each block is inflated (Python's
`zlib`, raw deflate) with the last 32 KiB of its folder's output as dictionary, and a folder starts with none.

The reader takes what these cabinets use and refuses the rest by name: a cabinet that is part of a set, another
format version, unknown flags, any compression but MSZIP (none, Quantum, LZX). It also requires the layout cabinet
writers produce: the header, the folders, the files, then every folder's blocks in folder order, covering the file
exactly; and the files of a folder fill its unpacked bytes exactly, in table order.

Checked on the six: flags 0 (no reserved areas, no set), two MSZIP folders each, 404 data blocks, every one with a
checksum and every checksum right (their packed lengths leave 0, 1, 2 and 3 bytes over whole words 90, 95, 114 and
105 times, so each case of the rule is met); every block gives exactly its declared size from exactly its bytes, and
392 of the 398 blocks that follow another in their folder do not inflate without the dictionary. Every file has
attribute 0x40, which the format uses for "run after extraction"; it is only read, like everything else.

### Safety of the input

The folder (`--esp-dir` or `ODDBALLZ_ESP_DIR`) is only read: nothing in it is run, written or changed.

- Only regular files directly inside it are read, at most 256, each named `*.esp` and at most 64 MiB; anything else
  stops the import.
- A cabinet has at most 64 folders and 4,096 files; a file unpacks to at most 64 MiB, a cabinet to 256 MiB and the
  folder's cabinets together to 512 MiB, each checked from the declared sizes before anything is inflated; a block
  declares at most 32,768 unpacked and 38,912 packed bytes, and no more than its declared size and one byte is ever
  inflated from it.
- Every offset and size is checked against the cabinet; a stored checksum is checked before the block is inflated.
- A name that is absolute, has a drive or an empty part, climbs with `..`, or has characters Windows forbids is
  refused, and so are two names alike but for case.
- No cabinet path reaches the file system: a cabinet must hold exactly `<NAME>.ODD`, `<NAME>.ODX` (any case) and
  `espinfo.inf`, its files go where `tools/oddballz/assets/tree.py` puts them, and `<NAME>` passes `safe_name`.

### In the tree

Each downloadable egg is kept as the disk's eggs are: `eggs/<NAME>/odd/` and `eggs/<NAME>/odx/` are whole modules
(resources split out by kind and name, `ne/` parts, `module.json`), and `eggs/<NAME>/espinfo.inf` is a plain file.
Their source in the index is `{"cabinet": "<file>.esp", "path": "<name in it>"}`; their installed path, where the
build writes them, is `EGGZ/<NAME>/<name in the cabinet>`, beside the disk's eggs (chosen: the cabinets name no
folder). They add 888 files, 13.06 MB, to the tree; no resource needs the raw fallback and all their padding is
zeros.

**Each cabinet's files are rebuilt; the cabinet is not.** Its MSZIP stream depends on the compressor that made it:
Python's `zlib` at every level (0 to 9), memory level (1 to 9) and strategy (5), 2,700 settings, does not give back
the first block of any of the six. The index keeps each cabinet's size and SHA-256 (`downloads`,
`"rebuild": "contents"`), and `verify --esp-dir` unpacks the cabinets again and compares their 18 files, byte for
byte, with the files the tree rebuilds.

**The catalogue.** `index.json` `creatures` lists every egg in the tree with the code, name, tray and slot of its own
TAG, where it came from (`"origin": "retail"`, the disk, or `"download"` with its `cabinet`), and its folder, in
shelf order. The thirteen are the "original 13" of the title, tray 1's twelve slots and the first of tray 2; the
TAGs the base library holds (the seven and Jester's) are byte for byte the eggs' own.

| Tray 1, slot | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Egg | Honker | Quadrapus | **Norvil** | Zott | **Jester** | **Snowbo** | Walret | Dynaroo | Modvark | Lips | **Skorch** | **102** |

Tray 2, slot 1: **Grinnz**. Downloads in bold.

### Compared with the disk's eggs

Read from the six cabinets and the tree (each egg's own `.ODD` and `.ODX`):

| | The disk's seven | The six downloads |
| --- | --- | --- |
| Version blocks | `.ODD` "Feature reduced trial egg", `.ODX` "Extra resources for full egg"; 1.00; copyright 1996 | Both named after the creature ("Grinnz Breed of Oddballz"; Jester "Jester Oddballz egg" and "Jester Oddballz egg extras"); 1.02 to 1.06; copyright 1996, Skorch 1997 |
| `.ODX` | The brain table (RDB); Walret's also 81 sounds and a sound list | The brain table only |
| LNZ forms | 7 to 9: the creature, its small form, farm animals by name (`BIRD`, `COW`, ...) | 4 to 7: the creature, its small form, `FUTURE9` to `FUTURE14` (Grinnz: `FROG`, `KANGAROO`, `PIG`) |
| LNZ sections | 46 to 53 names over an egg's forms | 51 to 58. `[Extra Sounds]`, `[Get Info]`, `[Head Rotation Limits]`, `[Head Tilt Limits]`, `[MaxBallScale]` and `[MaxMasterScale]` occur only here, and the program's strings hold all six names; `[Sleeping Times]`, in every disk egg, is only in Norvil's; ten names (`[Fasting Times]`, the `... Balls` limb lists, `[256 Ball Color]`) occur only in disk eggs |
| Scripts | 176 states, 1,043 actions, 1,581 to 1,608 scripts | The same shape with 1,552 to 1,680 scripts; Jester 177 states and 1,046 actions |
| Animations | None of their own | Jester's egg has its own `ODD` header: 341 animations, 11,242 frames, the same ball sizes; `ODD10` and `ODD339` are its own (23 frames against the shared set's 16; 77 against 0), `ODD340` is new and has no frames |
| Sounds | 116 to 134 (Walret 50, and 81 in its `.ODX`); 22,050 Hz | 55 to 164; one of 102's at 11,025 Hz; 109 of Grinnz's at 22,255 Hz, 27 of those with a `fact` chunk before the samples |
| Sound lists | One, 325 lines | One, 325 lines; Skorch two, alike |
| Bitmaps | 0 to 3 | 0 to 5; names no disk module has: 102 `DALMAT4`, Jester `EIGHTBAL`, `EYE`, `HAPPY`, `SAD`, Skorch `A3`, `LAVA` |
| TAG, info page, form, tips, brain tables | One each; six tips; three DTB sections | The same |

**What a downloadable egg uses outside itself.** Like the disk's eggs it is not a whole game; besides the program,
its files name things held in the shared libraries:

- Sounds, by name: of each sound list's 325 lines, those that name none of the egg's own sounds name 41 to 46 of the
  base sound library (`ODDZSND.DLL`), 91 to 95 of the retail one (`ODDZSNDX.DLL`) and 2 of the retail library
  (`ODDZREZX.DLL`), as the disk's eggs do (41 to 44, 91 to 99, 1 or 2); 40 to 115 lines name a sound that is in
  none of the modules (the disk's eggs: 47 to 54). How the program looks a listed sound up:
  1018:1580 opens the file through 11c8:03f8, which asks 1020:14fc, the routine that also finds an LNZ. It takes the
  path's base name and its extension as a resource's name and type and asks `FINDRESOURCE` of the egg's `.ODX`, then
  its `.ODD`, then two shared libraries; a folder in the row only decides which egg's modules are loaded. A name no
  module holds opens nothing and nothing plays. Not read to the end: which pair of shared libraries a WAV request
  reaches (the sound libraries or the resource libraries: the branch test's operands are missing from the listing),
  so it is not established that the two sounds of `ODDZREZX.DLL` (`CHICKEN2`, `PIG1`) play in the original.
- Textures: Norvil's forms use `SNAKE1`, which is in the retail library and `art\textures`, not in its egg or the
  base library; every other texture the six name is in their own egg or the base library.
- Animations: Jester's `ODD` header takes 101 animations from the base library and 237 that only the retail library
  holds. The other five have no animation header and use the shared `ODD` set (102 animations in the base library,
  238 in the retail one), as the disk's eggs do. A script names frames by their number in the whole set (the
  header's frame table), so the animations it plays follow from its frames ([the interpreter](playpen-and-creature-drawing.md#the-interpreter)).

So a downloadable egg needs the retail extension (`ODDZREZX.DLL`, `ODDZSNDX.DLL`) as the disk's eggs do, and the tree
has it. Whether the egg's own `ODD` header takes the place of the library's for Jester is not read from the program.

## The tree

`resources/oddballz/` has the shape of [`resources/petz/`](../formats/asset-layout.md): 2,839 files, 43,473,239 bytes.
The largest is `index.json` (736,909 bytes) and the largest asset
`help/ODDZHELP.HLP` (225,146 bytes), so no file comes near a Git host's per-file limit and none needs special
storage.

| Folder | Contents | Original file |
| --- | --- | --- |
| `program/` | The program's resources: 24 dialogs, the menu, 497 strings, 70 cursors, 9 bitmaps, 2 icons, 2 palettes, 4 state-name tables | `ODDBALLZ.WAD` |
| `loader/` | The loader's icon and strings | `ODDBALLZ.EXE` |
| `startup/starter/`, `startup/retail/` | The startup screens' dialogs and strings | `ODDZITRO.DLL`, `ODDZITRX.DLL` |
| `common/base/`, `common/retail/` | Art, animations, scripts and texts all creatures share | `ODDZREZ.DLL`, `ODDZREZX.DLL` |
| `sounds/base/`, `sounds/retail/` | The sound libraries (49 and 103 sounds) | `ODDZSND.DLL`, `ODDZSNDX.DLL` |
| `eggs/<NAME>/odd/`, `eggs/<NAME>/odx/` | One creature: its egg and the egg's extension; seven from the disk, six downloadable | `EGGZ/<NAME>/<NAME>.ODD`, `.ODX`; `<NAME>.ODD`, `.ODx` in `<name>.esp` |
| `eggs/<NAME>/espinfo.inf` | A downloadable egg's package line, byte for byte | `espinfo.inf` in `<name>.esp` |
| `playpens/`, `textures/` | Playpen backgrounds and textures, as pictures | `art/playpenz/*.BMP`, `art/textures/*.BMP` |
| `songs/`, `help/`, `text/` | The four songs, the help file with its pictures (`help/pictures/bm0.jxl` to `bm4.jxl`, recorded under `pictures` in its `index.json` row, as Petz 5's tree keeps Petz5.hlp's; `extract`, or `python -m tools.oddballz.assets pictures` for a tree extracted before, stores them), the README | `songs/*.WAV`, `ODDZHELP.HLP`, `README.TXT` |
| `README.md`, `index.json`, `index.md` | A short description; the index; the index as tables | written by the import |

A module folder holds `module.json`, one folder (or `strings.json`) per kind of resource, and, for a module kept
whole, `ne/`: the parts that are not resources, as opaque files. `ne/headers.bin` is everything before the first
segment or resource (the DOS stub, the NE header and its tables, the resource table included), `ne/segment-<n>.bin`
is a segment with its relocation records and alignment padding. Nothing is regenerated: the build puts every part
and every resource back at its recorded offset, and they must cover the file exactly once.

`module.json` (`oddballz-module-v1`) records the original path (`install`), where it came from (`source`: an archive
and a path in it, a disk file, or a cabinet and a name in it), `rebuild` (`module` or `resources`), the file's size
and SHA-256, the `ne` parts with their offsets, sizes and SHA-256, and one line per resource:

```json
{"type": "LNZ", "name": "BIRD2", "ids": [65286, 32770], "flags": "0x0C30", "offset": 106496, "padded": 6656,
 "size": 6378, "sha256": "5c54...", "kind": "lnz", "file": "lnz/BIRD2.lnz"}
```

- `type` and `name` are the names the module's NAMETABLE gives (numbers for the standard Windows types and for
  resources without a name); `ids` are the two ids as the resource table stores them.
- `size` and `sha256` describe the resource's true bytes, which are what the file holds; `padded` is the length the
  module's table records. The padding is zeros unless `tail` (hex) says otherwise.
- `kind` is the kind that wrote the file and reads it back; `note` its record; `picture` the recipe of a bitmap
  stored as JPEG XL.

`index.json` (`oddballz-index-v1`) lists the disk's files (`disk`), its archives, the downloadable eggs' cabinets
with their size, SHA-256 and `espinfo.inf` fields (`downloads`), every module and plain file with its original
path, source, size and SHA-256 (`modules`, `files`), every module file with its size and SHA-256 (`assets`;
`sameAs` marks a file with the same bytes as an earlier one), what was not imported (`notImported`), the creatures
(`creatures`, [the catalogue](#in-the-tree)) and the colour tables of the pictures (`pictures`). Its record keys
are those of the Petz 5 index, so `tools.petz.assets.pictures` reads this tree as it is.

### Pictures

Every bitmap is a `.jxl` file with a recipe that rebuilds its exact bytes, as in `resources/petz/`
([JPEG XL pictures](../formats/jpeg-xl-pictures.md#the-asset-tree)); the tree keeps no `.bmp`. There are 143 pictures including the program's 9
bitmaps, 44 BMP resources (under 27 names; 12 of them in the downloadable eggs), 28 filmstrip sheets (6 of them the
downloadable eggs'), the 57 loose files and the help file's 5 pictures (`help/pictures/`); their palette bitmaps share
19 colour tables. The import stores them with libjxl's `cjxl` and `djxl` (`--jxl-tools DIR` or `PETZ_JXL_TOOLS`) and
refuses without them; the build decodes them with the game's own decoder through Node.js.

Two original files have odd headers, kept byte for byte and noted in the index (`quirk`): `art/textures/POLKA1.BMP`
is 18,432 bytes and its header says 9,270 (the recipe keeps the rest as the bitmap's trailing bytes), and
`songs/JB_TUNE4.WAV` is 44,952 bytes and its RIFF header says 44,951.

## Import, verify, rebuild

```powershell
$env:ODDBALLZ_DISK_DIR = '<folder of the Oddballz disk>'      # or --disk-dir on each command
$env:ODDBALLZ_ESP_DIR = '<folder of the six .esp files>'        # or --esp-dir on extract and verify
python -m tools.oddballz.assets extract --jxl-tools <libjxl bin folder> --playpens-dir <re-release bitmap folder>
python -m tools.oddballz.assets verify                         # rebuild in memory, check every record, the disk, the cabinets
python -m tools.oddballz.assets build                          # the original files -> build/resources/oddballz/installed/
```

- `--playpens-dir` adds nine loose BMPs from the re-release to the 24 disk backgrounds. The folder must contain
  BIOLAB, BULLSEYE, DARKRAIN, DOTS, FLOWER, LAVALAMP, LIGHTS, NIGHTSKY and SQUARES. The index records their
  filenames under `source.rerelease`. Verification checks the reconstructed bytes against the index separately
  from the installer disk. Once these pictures are present, extraction stops before writing if the folder
  is omitted or incomplete.
- `extract` writes the tree in place: unchanged files are left alone, files its previous index listed that the
  tree no longer has are removed, other files in the folder are not touched. Two runs give the same tree. When the
  tree holds downloadable eggs and no folder of them is named, it stops before writing anything (such an import
  would remove them).
- `verify` rebuilds every imported file from the tree alone and checks its size and SHA-256 against the index,
  with every picture unpacked; it ends with `identical` or lists problems. With the disk it also unpacks the disk
  again and compares every imported file byte for byte, every resource of the two programs at its offset, the
  hashes of the files that are not imported and of the disk's own files. With the downloadable eggs' folder it
  checks each cabinet's size and SHA-256, unpacks it again and compares each of its files byte for byte.
- `build` writes the rebuilt files under their original paths (a downloadable egg's under `EGGZ/<NAME>/`) and a
  `build.json` with their hashes. The two programs and the cabinets are not written.
- `verify` and `build` need Node.js (the picture decoder); `extract` also needs `cjxl` and `djxl`.

Measurements with the downloadable eggs before adding the re-release backgrounds follow. `extract` takes 45 to 80 seconds,
`verify` with the disk and the cabinets about half a minute (the unpacking of the disk's 32.0 MB is pure Python; the
six cabinets take about a quarter of a second), `verify` without them about five seconds. Result: 34 modules, 60
plain files, 2,767 resources, 2 programs, 134 pictures, 43,041,593 rebuilt bytes, 76 disk files compared, 21 not
imported, 6 cabinets and their 18 files compared; `identical`. A second `extract` rewrote no file (same paths,
times and hashes). Before the downloadable eggs, `build` wrote 74 files, each equal to the copy an earlier,
separate unpacking of the disk had made; `build` was not run again with the eggs (`verify` compared their bytes).

Before adding the extra backgrounds, every one of the tree's 2,830 files gave the same blob with and without Git's clean filter (`git hash-object`
against `git hash-object --no-filters`, in a checkout with `core.autocrlf=true`), so the committed bytes are the
working bytes (the `espinfo.inf` files have CR LF line ends); `tests/oddballz/test_oddballz_checkout_bytes.py` checks the
attribute rule through add and checkout under both newline settings.

## Sources outside the disk

- The explode format (stream header, the three fixed prefix codes and their code lengths, the end code) and the
  eight-byte example stream used in the tests are those of the published description that accompanies zlib's
  `contrib/blast` (Mark Adler). They are in the reader as data; no code of that work is used. The attribution was
  written from knowledge of that source and not checked against a fetched copy during this work.
- The InstallShield 3 archive layout was worked out from publicly known descriptions of the format during the
  project's first study of the disk and is stated here only as far as this disk confirms it.
- The rights text on the disk is at the end of `README.TXT`: "Oddballz, Dogz, Catz, and Your Computer Petz are
  trademarks, and PF.Magic is a registered trademark of PF.Magic, Inc. Copyright 1996, PF.Magic, Inc. All Rights
  Reserved." The disk has no licence text. It also carries Microsoft's and HMI's libraries, each under its own
  copyright; none of those is imported.
- The cabinet format (header, folder, file and data block entries, reserved areas, the checksum) and MSZIP (the
  `CK` signature, blocks of at most 32,768 bytes, the dictionary that runs on through a folder) are those of
  Microsoft's published descriptions: the "Microsoft Cabinet Format" document of its Cabinet SDK, published again
  as [MS-CAB], and [MS-MCI] for MSZIP. `server/oddballz/cabinet.py` was written from knowledge of those descriptions,
  which were not fetched and checked during this work; the checksum and dictionary rules were then confirmed on
  the six cabinets. No code of another unpacker is used; deflate itself is Python's `zlib`.
- The six `.esp` files were supplied to the project as files. Their `espinfo.inf` credits a fan site, "AmberOddballz"
  (`http://go.to/Oddballz`), which was not visited. The eggs' version blocks say "Copyright © 1996 PF. Magic"
  (Skorch's 1997); the cabinets hold no licence text.
