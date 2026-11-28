# Oddballz: tests

[Documentation](../../README.md) | [Oddballz](../README.md) | [Testing](README.md)

The tests and checks of the Oddballz port and what each establishes.

## Tests

| Module | Needs | Covers |
| --- | --- | --- |
| `tests.oddballz.test_oddballz_installshield` | nothing | Explode on hand-made streams (plain and coded literals, every length class, all three distance widths, overlap, truncation, overrun) and the published example stream; archives made in the test, single and split with a file across the cut; damage and unsafe paths |
| `tests.oddballz.test_oddballz_ne` | nothing | A synthetic NE module (segments, numbered and named resources, NAMETABLE, padding); string, dialog, menu and version templates both ways |
| `tests.oddballz.test_oddballz_formats` | nothing | BHD/BDT, SCP, every text table, PALT, STBL; the true length of each padded resource type |
| `tests.oddballz.test_oddballz_cabinet` | nothing | The checksum on fixed values and against a second writing; cabinets made in the test (`tests/oddballz/oddballz_fixtures.py`, MSZIP with `zlib`): two folders, a block that inflates only with the one before it as dictionary, a folder that starts afresh, small blocks, reserved areas, a damaged block or checksum, blocks without checksums; every refused shape (set, version, flags, compression by name, layout, sizes, names, a block giving more or fewer bytes or trailing bytes); the size bounds, checked before anything is inflated; the folder of `.esp` files and `espinfo.inf` |
| `tests.oddballz.test_oddballz_assets_pipeline` | nothing; Node.js for the picture case | Import, build and verify of a small disk and a downloadable egg made in the test; re-import; damage in the tree and a different disk or cabinet are noticed; a file without a place, a cabinet that is not one egg and an import that would drop the downloads stop the import |
| `tests.oddballz.test_oddballz_checkout_bytes` | Git | Tree files keep their bytes through add and checkout |
| `tests.oddballz.test_oddballz_tree` | `resources/oddballz/` (skipped without it); Node.js for the rebuild; `ODDBALLZ_DISK_DIR` and `ODDBALLZ_ESP_DIR` for the comparisons with the disk and the cabinets | Every listed file with its size and SHA-256 and nothing else; the counts on this page; the six cabinets, their files and `espinfo.inf`; the catalogue; every format parsed from the tree; the rebuild |
| `tests.shared.test_game_chooser` | `web/` only | Five server variants, including a released build. Petz at `/petz/`, query preservation on redirects, chooser and Oddballz routes when enabled, exact bundle filenames, headers and caching |
| `tests.oddballz.test_oddballz_site_icons` | nothing; `resources/oddballz/` for the comparison with the tree (skipped without it) | The icon decoder on an icon made in the test; the committed icon files; the files made again from the tree |
| `tests/shared/game-chooser.test.mjs` (Node.js) | `web/` only | The chooser's tiles, links, texts and link-preview tags; nothing inline or from outside the site; the query going on to Petz 5 |
| `tests/shared/browser-picture-keep-fallback.test.mjs` (Node.js) | `web/` only | The picture keeper without a usable worker or locks, with stand-in workers, locks and timers: a worker that cannot be created, never says it started (given up at the start deadline, not the job deadline), reports that its codec did not start, or dies after working; a slow worker keeps the job deadline; a failing job is not a fallback; refused, throwing and missing Web Locks; an error of the work itself is not taken for refused locks |
| `tests/oddballz/oddballz-load-hardening.test.mjs` (Node.js) | `web/` only | Bundle transfers asked again (network, 408, 429, 5xx, a body that breaks off; never a 4xx or a hash mismatch; an ended load asks nothing more); saved rows of other shapes passed over with warnings and nothing stored changed, an unreadable slot never written over, a newer database; approximate text metrics; the failure report with a Firefox-style and a Chromium-style stack; a start failure said as plain text |
| `tests/oddballz/oddballz-shell.test.mjs` (Node.js) | `web/` only | The storage names and the version record; Petz 5's reset at both scopes leaves Oddballz data; the Oddballz reset leaves Petz 5 data; the page's texts, milestone and failure message; the playpen step with and without a bundle: the stage fills its box, follows a new size of it (the shelf kept inside), zooms on a very large one |
| `tests/shared/check_browser_game_chooser.py` | a browser and the Petz 5 assets; `resources/oddballz/` for the playpen | Chooser on and off, at a desktop and a phone size; the playpen on the page's canvas: see [Game chooser and the Oddballz page](page-and-chooser.md#game-chooser-and-the-oddballz-page) |
| `tests.oddballz.test_oddballz_bundle` | `resources/oddballz/` for 6 of its 7 tests (skipped without it) | The bundle the tool writes: names by content, pictures as packages with the tree's streams, the records of the original FLM and bitmaps, the eggs and the downloadable eggs with their tags, the creature's files (its LNZ and the default one at their padded length, the animation header, its script library, the 340 animations of the set in one file with a record for each, their records, its texture), a second run |
| `tests/oddballz/oddballz-playpen.test.mjs` (Node.js) | nothing for 13 tests; `resources/oddballz/` and the project's Python for 7 (skipped without them) | Palette text, colour look-up against a second writing of the original's loop, frame table, FLM from a sheet, the bitmap loader's rule, frame drawing, the pattern, the stage's size rule, the shelf's place, the shelf kept inside after a new size, the shelf's order, the bundle loader's checks; with the tree: the bundle written by the tool and read by the page's code (the downloadable eggs listed apart), every palette entry against the listing, every FLM equal to the tree's record, the counts of the transparent index (all thirteen eggs), the background pixel for pixel, all 24 bitmap backgrounds, the whole stage against a second composition with the first start's background at 640 by 480, at four page sizes and after three resizes, and with three bitmap backgrounds, and their SHA-256; the creature loaded by the page's code and standing in the middle of the stage under the shelf at 1280 by 757 and 390 by 781 and after three resizes, every stage against a second composition (the creature found by drawing it alone on two differently filled surfaces), and their SHA-256 |
| `tests/oddballz/oddballz-ballz.test.mjs` (Node.js) | nothing for 9 tests; `resources/oddballz/` for 4 (and the project's Python for one of them) | [The pose](../playpen-and-creature-drawing.md#the-pose): the turning tables against exact sine and cosine, angles, the LNZ as the program reads it, version 11 readers, the ballz's setup, the pose against a second writing of the program's statements; with the tree: Walret's LNZ, every frame posed for all thirteen creatures, the readers against `server/oddballz/ballz.py`, Walret's standing frame |
| `tests/oddballz/oddballz-shape.test.mjs` (Node.js) | nothing for 4 tests; `resources/oddballz/` for 2 | [The shape at load](../playpen-and-creature-drawing.md#the-shape-at-load): the LNZ's shape sections; each change and the whole of `1028:0000` against its statements written out again on the frame's bytes with Ghidra's offsets, 16-bit overflow included; sizes only while fresh, the neutral values, the facing; against the Petz 5 port's cat versions (1,400 comparisons) and where they part; with the tree: Walret's values and its standing frame, every frame of every animation shaped for each of the thirteen creatures against the second writing, Walret's frames pinned |
| `tests/oddballz/oddballz-draw.test.mjs` (Node.js) | nothing for 6 tests; `resources/oddballz/` for 2 (one also the rebuilt `HAIR10.BMP`) | [Order, shade and the frame](../playpen-and-creature-drawing.md#order-shade-and-the-frame): the shade's slope and quotient against exact fractions rounded the x87's way; the order and shades against `1030:7a46` written out again over 300 scenes of six frames; rules on small numbers; `1030:817b` for every colour and shade; the frame (`1030:81fe` with `1030:96ee` and the pupil of `1030:8d82`) written out again over 300 made creatures; with the tree: Walret's order and shades over `ODD1`, every frame of `ODD1` drawn against the second writing, frame 0 pinned |
| `tests/oddballz/oddballz-raster.test.mjs` (Node.js) | nothing for 10 tests; the rebuilt `HAIR10.BMP` for 2 | [A ball](../playpen-and-creature-drawing.md#a-ball) and [lines](../playpen-and-creature-drawing.md#texture-lines-and-pupils): Borland's `rand`; the span tables for three seeds; 2,500 balls and 3,000 lines against the program's own pointer arithmetic on a 1024-wide surface; one ball per outline type pixel for pixel; the nose's discs; the texture tables (the program's 200 bytes, by SHA-256) and a texture made ready; `HAIR10` read. For the [playpen's cost](../playpen-cost.md): the x87 rounding and root against their first writing, 1,800 balls and lines cut by the surface's edges against the same drawings uncut, and a texture's kept ready pixels against pixels made afresh |
| `tests/oddballz/oddballz-script.test.mjs` (Node.js) | nothing for 11 tests; the unpacked program under `local/oddballz/` for 1; `resources/oddballz/` for 4 (skipped without them) | [The interpreter](../playpen-and-creature-drawing.md#the-interpreter): the verb table, and against the program's own bytes; a library read and a damaged one refused; scripts decoded; hand-worked updates (one frame an update and the aligned frame, loops, levels and transitions in state order, the random table and `rand2`, the sounds' random numbers, layers, the load's pass); 150 random libraries of every verb, 250 updates each, against a second writing of the decompiled statements (`tests/oddballz/oddballz_script_reference.mjs`); with the tree: all 17 libraries decoded, the frame flags against all 11,158 BDT frames, every script of the thirteen creatures and of the retail library run both ways for 40 updates, Walret's load (1,127 random numbers) and the frames of one of its actions against the BDT |
| `tests/oddballz/oddballz-creature.test.mjs` (Node.js) | nothing for 2 tests; `resources/oddballz/` for 4, one of them also the project's Python (skipped without them) | [The rectangle](../playpen-and-creature-drawing.md#frames-alignment-and-the-sprites-rectangle) and [layers](../playpen-and-creature-drawing.md#layers-and-the-pose-cache): a layered frame against `1030:4b02` written again (200 frames); the timer's and the stand-in's numbers; with the tree: Walret's glue ball and layer list, the pose cache's key and order, its rectangle and every pose drawn over 1,500 updates at two stage sizes against a second writing, Walret moving (frames, rectangle, an update's cost); the bundle's stages at eight desktop and four phone update counts pinned by SHA-256, update 0 being milestone 4's |
| `tests/oddballz/oddballz-sound-mixer.test.mjs` (Node.js) | nothing for 9 tests; `resources/oddballz/` for 1 (skipped without it) | [The playpen's mixing output](../sound.md#original-sound-model-milestone-10) on a recording audio context: overlap, the three drop limits, loop counts and their cap, stop-all, both fallbacks to the one-slot output, the sample loader's statuses and lengths; with the tree, the funnel recordings overlapping |
| `tests/oddballz/oddballz-units.test.mjs` (Node.js) | nothing | [Creature units](../several-creatures-out.md#several-creatures-out): a view reads the world and passes on the three written fields; any other write through it throws in the tests; telling the room, the creature a toy means, a world without a unit list; a playpen's one unit; the shell's duties in the Cat's update for the first creature and for one after it; the shell view; whose egg is out; the creature a toy concerns with several out; a unit's lookup and another creature's eyes; five sound owners on the three channels with each unit's egg voice |
| `tests/oddballz/oddballz-units-rules.test.mjs` (Node.js) | `resources/oddballz/` (skipped without it) | Two creatures out by the pointer: one creature plays the same with the option on and off; the second egg refused with the option off and each unit's own parts with it on; attach refused for a toy the other has; a room fact to both and a contact to the one touched; the hand takes the one in front; each back through the funnel to its own slot and its unit free again |
| `tests/oddballz/oddballz-units-page.test.mjs` (Node.js) | `resources/oddballz/` (skipped without it) | Two creatures out: Cleanup settles both and sends nobody home; the checkpoint writes each unit's row with its own age and learning, and a later playpen made from those rows hatches each with its own; the title, name tags, camera subject and touch hold |
| `tests/oddballz/oddballz-egg-copies.test.mjs` (Node.js) | nothing of the original | Egg copies on a modelled browser, bound as the page binds it: the saved list's text and what is refused as one (by the game's read and by a backup); the slot a copy takes; a copy made beside an installed egg that has rows writes the list alone, then saves under its own names and is in the crate with those rows after a reload, with its own Egg Info page; thirteen copies of one type over three trays, and the refusal of a full saved list; Delete removes the copy's six rows, frees its slot and number, and is refused for an installed egg and for an egg that is out; a list another tab changed and a session that cannot save; Back Up and Restore with copies, and an older backup restored over them; a player without copies; Copy Egg and Delete in the Local Files window on a small page |
| `tests/oddballz/oddballz-egg-copies-stage.test.mjs` (Node.js) | `resources/oddballz/` (skipped without it) | The Honker's egg and a copy of it out together by the pointer: each unit's own slot and Brain tables, event 171 for both (same type), the checkpoint's learned file and coat named `HK` and `HK~1`, no row written for another slot, the copy not announced as a new egg; a copy made while the game runs lies in the crate at once, hatches younger than the kept age of the installed egg, and its Delete is refused while it is out |
| `tests/oddballz/oddballz-checkpoint-one-transaction.test.mjs` (Node.js) | nothing | [The checkpoint as one transaction](../page-and-storage.md#what-oddballz-keeps-between-visits), bound as the page binds it on a model of IndexedDB with staged writes, aborts and a count of transactions: five creatures and the option rows in one transaction on a shown, a hidden and a torn-down page; an aborted transaction leaves every row and the next checkpoint writes them all; the failed saves tried again together; two saves of one slot tried again together; one creature beside a transaction for each write; another tab's coat, learning, visit and Shelf kept; an unreadable slot failing alone |
| `tests/oddballz/oddballz-units-shared-parts.test.mjs` (Node.js) | nothing | What [several creatures](../several-creatures-out.md#several-creatures-out) share: a cached sample serves another creature only for the same file, one creature and the toys' owners find rows by number as before; the photo of all held to the stage; the Snow meeting the eye it overlaps, whichever creature's |
| `tests/oddballz/oddballz-units-shared-parts-stage.test.mjs` (Node.js) | `resources/oddballz/` (skipped without it) | Two creatures out by the pointer: a unit made during play leaves the sound device's count of rows in use; the Snow and the ray meet each creature's loose eye in turn |
| `tests/oddballz/oddballz-units-play.test.mjs` (Node.js) | `resources/oddballz/` (skipped without it); slow | Two creatures 20,000 updates of the soak's schedule; one fingerprint on repeat; five out 5,000 updates and the sixth egg refused with tip 9047; the time of an update with one, two and five out as a diagnostic |
| `tests/oddballz/oddballz-food-preferences.test.mjs` (Node.js) | `resources/oddballz/` (skipped without it) | [Food preferences](../creature-behaviour.md#food-preferences): the favourite and poison words of the thirteen adult LNZ files and of their Little ones, the model's two words at six ages, every section 3 row of the thirteen RDB files and the Brain's answer to it, no answer to the poison flavour or to any flavour no row names, the answers to the first bite of Liqui-Food, the sixteen colour ramps of `PAL.OUT` |
| `tests/oddballz/check_browser_oddballz_playpen.py` | a browser, `resources/oddballz/` and Node.js; not the Petz 5 assets | The page at 1280 by 800, 400 by 320, 390 by 844 and 844 by 390 on Playwright's clock, paused once the playpen is drawn so that each look belongs to one update: the stage, its place and size on the page, no scrolling, and every canvas byte for byte the stage Node draws from the same bundle at the update count the canvas states (`tests/oddballz/oddballz_stage_pins.mjs`), the creature's rectangle and frame with it; on the desktop and the phone the clock run on six and three times (the count grows, the frame and the picture change); the desktop window made smaller, larger and smaller than the smallest stage while paused (the creature not moved), then 300 ms more; `--out` keeps close-ups of the creature at one window pixel per stage pixel |

The first six import and run without the disk, the downloadable eggs and the tree (58 tests, about 14 seconds, most
of it the picture case's Node.js runs; `tests.oddballz.test_oddballz_cabinet` alone, 13 tests, takes under half a second).
`tests.shared.test_game_chooser`, `tests.oddballz.test_oddballz_site_icons` and the Node.js files need no assets either, except the
seven tree tests of the playpen file, the four of the ballz file, the two of the shape file, the two of the draw file,
the one of the raster file, the four of the script file (and its check against the unpacked program, which runs only
where that is at hand) and the four of the creature file; `tests.oddballz.test_oddballz_bundle` runs one test without the
tree. Without the tree the shape, draw and raster files run 15 tests in about 5 seconds (most of it the shade's exact
fractions and the 5,500 shapes against the program's arithmetic); the script and creature files run 13 in under a
second (the 150 random libraries most of it). Which of these files the source gate of `game-build.yml` runs is
recorded in [CI](../../setup/ci.md). The current source gate includes the script and creature
files; the counts below describe the earlier milestone-5 sparse-copy check, with the folder names of that time
(the readers are now in `server/oddballz/`). At the last count `tests/oddballz/` held 187 Node.js test files and 19
Python files, and the source gate's list (`tests/petz/game-build-components.txt`) named 129 Oddballz files. A sweep
of 190 Oddballz test files on the development PC ran 2,687 tests with no failing file (see below); it is not a GitHub run. In a copy holding only `web/`, `petz/`,
`deploy/`, `tools/`, `oddballz/`, `.env.example`, `package.json`, the `tests` package's two files and these tests, the
nine Node.js files of the chooser and Oddballz gave 89 tests, 64 passing and 25 skipped, in about 13 seconds, and
`tests.shared.test_game_chooser`, `tests.oddballz.test_oddballz_bundle` and `tests.oddballz.test_oddballz_site_icons` 23, 16 passing and 7
skipped (after milestone 5's changes).

### Browser check on the development PC

Run on the development PC. It is not a GitHub run and not a device trial.

**Result.** `tests/oddballz/check_browser_oddballz_playpen.py` with the development server, Edge (`--browser msedge`)
and `--include-food` exited 0 in 85 seconds. Its one scope, "Retail hatching and return", reported `server`, `sizes`,
`hands`, `grubJar`, `dynaroo`, `honker`, `phoneWalretReturn` and `walretProfile`: the page at its four sizes, the desktop
hatch and its Node replay, the Grub Jar and LightSwitch, the Dynaroo and Honker hatches, the phone-size Walret and Zott
visits with touch input, and the Walret profile over three calendar days including the reload with the creature out.
The Node files run beside it passed: leave-checkpoint storage 7, creature storage 39, frame buffer 54, shell 16. A
sweep of 190 Oddballz test files then ran 2,687 tests with no failing file. The world stage file
(`tests/oddballz/oddballz-world-native-startup.test.mjs`) passed 448 of 448 on a mocked stage-rate clock.

**Page defects found through the check and fixed.**

- The menu bar was created after the world. `bindOddballzMenubar` un-hid the bar after the first `show()` had made
  the world for a stage box without it; the box then shrank by the bar's height. The Shelf is placed 40 pixels above
  the stage's bottom once, at creation (`1150:07a1`), so it sat low by the bar's height and every start was a window
  resize (event 1 queued, loose eggs and toys touched). The bar is now bound before the first `show()` in
  `mountOddballzPlaypen` (`web/oddballz/app.js`), and `syncOddballzMenubar` runs where the bind was.
- Saves made on leaving the page were dropped. The checkpoint's row was put inside a read's success handler, a later
  task that a page being torn down never runs, so the visit's age (profile row 20) did not reach storage. Writes on
  the leave path are now immediate, for the creature profile and for the tray and Shelf-position rows; the limits are
  in the paragraph on writes made while the page is hidden or left, near the top of this file.

**Stale checks corrected.**

- Wave hashes follow the mixer's sample length (`11c8:057e`: bytes from 0x2c for the DWORD at 0x28 less 0x2c, held to
  the file size less 0x36), not the whole data chunk.
- A touch move was read back before the browser had delivered it, so a carry repeated targets and ended short; each
  move now goes to its own place and waits for the page's pointer.
- A press made at update 0 of a reopened page now follows two updates and a fresh look.
- The returning-hatch wait required global state 5 exactly; idling can change the global state in the update it is
  entered (`10b8:18a8`), so the wait now takes the creature out of global 28 and asserts that only a first hatch goes
  to lazy (9).
- Playwright's Python clock reads a number as seconds: `paused()` now passes ISO strings (pages had been paused in a
  far future).
- The photo dialog and Egg Info portrait expectations follow the classic dialog layout.

**Creature pin corrected.** `tests/oddballz/oddballz-creature.test.mjs` pinned the hatching rectangle
`479,388,554,472` (75 by 84). A trace of the test's own run showed the scale controllers at -100 on updates 39 and
40, then -85, -70, -55 (update 43, the pinned look), with rectangles 19 by 20, 27 by 29, 40 by 42, 54 by 60 and
onward; 75 by 84 is no step of that growth, which is the original's (`10d8:0626`: both scale controllers to -100 on
tick 1, the 1500 ms effects on tick 3). The pin is now `494,409,534,451`. Suppressing the tilt and roll alignment of
`10c0:3b0e` changed nothing in the trace, and sound output was shown not to change play
(`tests/oddballz/oddballz-sound-output-independence.test.mjs`).

**Not established.**

- The `--touch-info` path (Chromium and WebKit phone taps, the menus at 390 by 844 and 320 by 240, Toy Options by
  secondary double tap): read against the page only. Playwright's Chromium and WebKit builds were not installed on the
  development PC.
- The production server mode (`--server production`) and Playwright's Chromium; GitHub's workflow uses both.
- Any physical phone, including the background checkpoint trial described near the top of this file.
- A day-19 Grub Jar press while a food eye is out or the creature is busy at the Shelf: the passing run did not
  necessarily meet it (the startup seed differs on every run).
