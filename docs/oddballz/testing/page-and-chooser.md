# Oddballz: chooser and page checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the game chooser and about the Oddballz page as a page: its routes, its storage beside
Petz 5's, its layout at several window sizes, and the drawing of the playpen compared pixel for pixel with a second
composition. The creatures' behaviour and the toys are in [Oddballz components](components.md) and
[several creatures out](several-creatures.md).

## Interrupted pen input

The mounted playpen input check presses each native hand button using a primary pen and cancels the pen before a mouse-up arrives. The game releases at the last playpen position and accepts the next mouse grip. Cancellation from a second pen or another pointer leaves the original grip active. This checks the page adapter and sampled button state; actual stylus hardware remains to be exercised.

## Game chooser and the Oddballz page

The [game chooser](../../setup/deployment-settings.md#game-chooser) is a server setting (`PETZ_GAME_CHOOSER`; the
server's default is on). These tests establish three things: with it off, the servers and
the Welcome page answer exactly as a site without it; with it on, the chooser at `/games/`, the Welcome page's
Games button, Petz 5 and the
[Oddballz page](../page-and-storage.md#the-chooser-and-the-oddballz-page) with its
[playpen](../playpen-and-creature-drawing.md#the-playpen-milestone-3) work; and the two games' saved data
stay apart.

### Unit tests

Tests that need the asset tree or the project's Python skip with the reason when it is missing; in a checkout with
only `web/`, the servers, the tools and the test files, nothing fails.

| Command | Needs |
| --- | --- |
| `python -m unittest tests.shared.test_game_chooser` | `web/` only |
| `python -m unittest tests.oddballz.test_oddballz_bundle` | `resources/oddballz/` for all but the refusal case |
| `python -m unittest tests.oddballz.test_oddballz_site_icons` | `resources/oddballz/` for the comparison with the game's icon |
| `python -m unittest tests.babyz.test_babyz_site_icons` | `BABYZ_GAME_DIR` for the comparison with the icon of `Babyz.exe` |
| `node --test tests/shared/game-chooser.test.mjs tests/oddballz/oddballz-shell.test.mjs` | `web/` only |
| `node --test tests/oddballz/oddballz-playpen.test.mjs` | `resources/oddballz/` and the project's Python for the cases on the tree's bundle |
| `node --test tests/oddballz/oddballz-ballz.test.mjs` | `resources/oddballz/` for the cases on the tree (one of them also the project's Python) |
| `node --test tests/oddballz/oddballz-shape.test.mjs` | `resources/oddballz/` for the cases on the tree's 145,054 frames |
| `node --test tests/oddballz/oddballz-draw.test.mjs` | `resources/oddballz/` for the cases on the tree (one also `build/resources/oddballz/installed/art/textures/HAIR10.BMP`, from `python -m tools.oddballz.assets build`) |
| `node --test tests/oddballz/oddballz-raster.test.mjs` | the rebuilt `HAIR10.BMP` for the texture case |
| `node --test tests/oddballz/oddballz-script.test.mjs` | `resources/oddballz/` for the cases on the tree; the unpacked original program, in a git-ignored folder, for one |
| `node --test tests/oddballz/oddballz-creature.test.mjs` | `resources/oddballz/` for the cases on the tree (one of them also the project's Python) |
| `node --test tests/petz/browser-intro-pages.test.mjs` | `web/` only |
| `node --test tests/oddballz/oddballz-help.test.mjs tests/shared/browser-help-viewer.test.mjs` | `web/` only ([Help](../page-and-storage.md#help): the requests, the book, the bundle's item, the viewer's tables, hotspots and popups) |
| `python -m unittest tests.shared.test_help_resources` | `resources/oddballz/help/ODDZHELP.HLP` (and `resources/petz/help/` for the Petz 5 case) |
| `node --test tests/shared/browser-report-games.test.mjs tests/oddballz/oddballz-reports.test.mjs`, `python -m unittest tests.oddballz.test_oddballz_reports` | `web/` and the servers only ([reports and Online Options](../page-and-storage.md#reports-and-online-options); what they check: [Oddballz reports](../../testing/crash-and-bug-reports.md#oddballz-reports)) |

`tests/shared/game-chooser.test.mjs`, `tests/oddballz/oddballz-shell.test.mjs` and
`tests/petz/browser-intro-pages.test.mjs` run in the asset-free build alongside the route-table tests in
`tests.shared.test_game_chooser`. The `oddballz` job of the [browser tests](../../../.github/workflows/browser-tests.yml)
runs the bundle checks (see [test environment](../../testing/environment.md#github-component-checks)).

The bullets describe what each file established when the page and its first creature were built.
The files have grown with the game since; the later cases are described with the system they test.

- **`tests.shared.test_game_chooser`** starts five forms of the server over the real
  `web/` folder with a stand-in for the assets: the development server, the
  same with a prepared runtime, the production server, the production server
  with a prepared runtime, and the production server with a versioned release
  (a synthetic one). Off: the chooser's, the Oddballz page's and the bundle's
  addresses, every file under `web/games/` and `web/oddballz/`, and near misses
  such as `/petz5/`, `/games` and `/chooser.html` get exactly the status,
  headers and body of an address that does not exist, also with
  `Accept-Encoding` and `If-None-Match`; Petz 5 opens at `/petz/`; the
  configuration answer names neither the chooser nor Oddballz. On against off:
  every route that is not JavaScript, the first 40 modules, the catalog module,
  the health answer, a Help page, `/petz/index.html`, `/petz/` with four queries and
  two sets of request headers, the earlier and near-miss addresses and an
  unknown address are answered alike, and the configuration answer differs
  by the keys `"gameChooser": true` and `"oddballzMaxCreatures"`. The aliases `/`, `/index.html`
  and `/petz` redirect to `/petz/` with the original query in all five variants.
  The chooser is at `/games/` when enabled and Petz 5's page is revalidated by ETag in production.
  With a public address each page names its own address
  in `og:url`; every new file is served with the isolation headers, the
  Content-Security-Policy and its caching rule; the bundle's manifest and a
  content-addressed file are sent from the folder the server is given (in
  production the manifest is revalidated by ETag and the file is `immutable`),
  and nothing else of that folder or outside it (a file that is not a bundle
  name, a name in another form, a listing, a way out of the folder); a server
  without the folder answers both as files that are not there. It also checks
  the setting's values, the example file's line, that a server reads the
  setting and refuses an invalid one, that every file under `web/games/` and
  `web/oddballz/` has its route, and that no `web/chooser.*` is left.
- **`tests.oddballz.test_oddballz_bundle`** writes the bundle from the tree into a
  temporary folder, with each item named by its content and nothing else in
  the folder; every picture a package of a JPEG XL codestream and the recipe of
  the original file's size and SHA-256, never a bitmap (for `PLAY` and `SHLF`
  the stream is the tree's own file); the frame tables and the original FLM
  records of `PLAY` and `SHLF`; the palette's text
  byte for byte; the disk's seven eggs with their TAG places under `eggs`, and
  the six additional eggs in the served bundle; the
  33 backgrounds; the creature's files (its LNZ and the default one at their
  padded length, the animation header and its script library as they are, the
  340 animations in one item whose parts are the tree's records, 102 of them
  from the base library, and its texture); a second run rewrites no
  file and removes one that no longer belongs. Without the tree it checks that
  a folder that is not a tree is refused with nothing written.
- **`tests.oddballz.test_oddballz_site_icons`** decodes an icon made in the test (16
  colours, a diagonal of clear pixels) and refuses damaged ones; checks that the
  icon in the frame keeps its pixels in their places inside the frame's ring and
  clear pixel, at its own size and enlarged; checks that the committed large files
  are the small one in the frame, with the small PNG inside the `.ico`; and, with
  the tree, makes the files again from the game's icon and compares the pixels.
  **`tests.babyz.test_babyz_site_icons`** does the same for `web/babyz/icons/`
  with an icon of 256 colours made in the test, and compares with the icon of
  `Babyz.exe` when `BABYZ_GAME_DIR` names an installation.
- **`tests/shared/game-chooser.test.mjs`** reads the chooser's files: two links in
  order with icon and name, the greyed Babyz card after them (a group marked
  `aria-disabled`, its icon, name and Coming soon label, no link, no download and
  no play label), three columns in the style sheet, a named navigation list, no control with a tab
  index, no address outside the site, nothing inline, the focus ring and the
  wrapping rule in the style sheet, the same link-preview tags as Petz 5's
  page, the texts equal to the catalog's, the performance notice shown only for
  desktop Firefox and Safari (excluding Chromium-based browsers, iOS/iPadOS and
  mobile/tablet browsers), and a query going on to the Petz 5
  link only.
- **`tests/oddballz/oddballz-shell.test.mjs`** uses a model of one origin's storage
  (`tests/oddballz/oddballz-origin-storage-model.mjs`: `localStorage`, named IndexedDB
  databases, named caches) holding both games' data. Petz 5's own
  `resetBrowserGame`, at the rooms scope and at the all scope, removes what it
  should of Petz 5 and leaves the Oddballz database, cache and settings exactly
  as they were; `resetOddballzStorage` removes every Oddballz name and leaves
  Petz 5's exactly as they were. It also checks the storage names and that bad
  names are refused, that Petz 5's backup takes no Oddballz key, the version
  record across a reopen, that `storage.js` is the only Oddballz module that
  touches storage and which shared modules the others import, and the page: its
  texts and milestone from the real status file, "Oddballz could not start."
  for a missing or malformed status file, a storage that refuses and a storage
  that does not keep the record; and the playpen step with a stand-in bundle
  (the stage on the canvas, the background's colour, the shelf at its place;
  then the box made 400 by 250.5 below a bar 42.5 pixels high: a 400 by 300
  stage shown 250 pixels high from the first whole pixel, the shelf kept
  inside; the same size again draws nothing; a 2,600 by 1,930 box gives a
  1,300 by 965 stage at zoom 2), without a bundle (the canvas hidden, "The
  Oddballz art is not on this server." as a status) and with one that does not
  check ("The playpen could not be drawn." as an alert).
- **`tests/oddballz/oddballz-playpen.test.mjs`**, without assets: the palette
  text (three lines skipped, the four system entries, black first and white
  last, `sscanf`'s spacing, a short text refused); the colour look-up against a
  plain second writing of the original's loop on a made palette with repeated
  colours, and the index mapping; a frame table, and an FLM cut back out of a
  sheet made as the asset tree makes it; the bitmap loader's rule (kept and
  looked-up indices, 0 and 255, padding, cropping, refusals); drawing a frame
  (place, row order, clipping, transparency); the background's pattern; the
  stage's size rule (a desktop box, a phone upright and sideways, fractions
  left over, the zoom's thresholds, boxes under 375 by 300); the shelf's place
  on six stage sizes; the shelf's top strip kept inside after a new size (each
  edge, the right and bottom winning, halves rounded toward zero, the playpen
  over a sequence of sizes); the draw order on a stand-in shelf; the
  stage's colours; the bundle loader's checks of every file, rebuilt picture
  and FLM; the manifest's checks. With the tree, on a bundle the
  project's tool writes into a temporary folder, read by the page's own code
  through the project's picture keeper: every palette entry against the
  listing's quoted bytes read a second way, the static colours at both ends,
  the transparent indices (225 for "253", 172 for "250"); every filmstrip
  rebuilt, from JPEG XL alone, to the FLM bytes the tree records, and the
  shelf's 32,624 pixels of index 225 and none of 253; the Logo tile and all 33
  bitmap backgrounds against a second writing of the loader's rule; the stage of
  a first start against a second composition, pixel for pixel, with the
  SHA-256 of its pixels and of the canvas's bytes, at 640 by 480, at 1280 by
  756, 375 by 300, 390 by 788 and 844 by 334, and made at 1280 by 756 then
  given 640 by 400, 1600 by 900 and 375 by 300 (the shelf at (302, 370),
  staying there, then (37, 270)); and the stage with three
  bitmap backgrounds (`ODD_MOON`, every index kept; `OIC`, 1,928 pixels of
  16,384 redrawn through the look-up; `PLAIN`, all of them, on a 32-pixel
  tile), each composed from the bitmap file's own bytes.
- **`tests/oddballz/oddballz-ballz.test.mjs`** ([the pose](../playpen-and-creature-drawing.md#the-pose)),
  without assets: the turning tables, each of 514 entries against the
  sine and cosine of the program's double angle worked out exactly in whole
  numbers (power series in 2^-200 fixed point, rounded to a 64-bit significand,
  cut), with their SHA-256; angles of a line with the program's 2PI (a half turn
  127) and their wrapping; an LNZ cut into lines and sections as the program
  does (carriage returns kept, prefix match, NUL padding); `sscanf` rules; the
  LNZ model from a default and a creature file (a comment row in `[Ballz
  Info]`, omissions, key balls, eyes, added balls, head balls, the parser's
  defaults); version 11 readers on a BHD and BDT made in the test and their
  refusals; the ballz's setup of added balls; the pose against a second
  writing of the decompiled statements (seven requests: scales, pan, tilt,
  roll, head angles, margin, eye and body-area growth, a pan of +-128; the lean
  with and without its line); the rules on small numbers (the added ball on a
  hidden one, the 16-bit size change overflowing, no radius below 0). With the
  tree: Walret's LNZ read with `MASTER` first; every frame of every
  `ODD` animation (11,158) posed for each of the thirteen creatures, the first
  frame of each animation and every frame of `ODD0` to `ODD3` compared with the
  second writing, and a SHA-256 of Walret's poses; the frames of five
  animations equal to those `server/oddballz/ballz.py` reads; Walret standing (frame 0
  of `ODD1` as read, before its shape: lean -13, bounds -53, -118, 52, 23).
- **`tests/oddballz/oddballz-shape.test.mjs`** ([the shape at
  load](../playpen-and-creature-drawing.md#the-shape-at-load)), without assets: the LNZ's
  shape sections (the first of a name counts, `%d` lines, row sections ended by
  a missing or -1 first number, a value not given keeping its place's); every
  change and the whole of `1028:0000` against its statements written out again
  on the frame's bytes with the offsets Ghidra prints (40 seeds of eleven cases,
  ten of them with coordinates up to 12,000 so that 16-bit products overflow);
  sizes scaled only while the ballz is fresh, nothing at the neutral values (a
  percent of 100 skips head and feet whatever their balance), the facing's
  rules; body, legs, face, head, ears, feet and projection against the Petz 5
  port's cat versions (`web/native-raw-*.js`) on 200 frames each (1,400
  comparisons) where nothing overflows, and where they part (ears at 140% of a
  300 difference: -235 against 420). With the tree: Walret's values
  and its standing frame shaped and posed (bounds -65, -153, 64, 36); every
  frame of every animation shaped for each of the thirteen creatures against
  the second writing, and a SHA-256 of Walret's shaped frames.
- **`tests/oddballz/oddballz-draw.test.mjs`** ([order, shade and the
  frame](../playpen-and-creature-drawing.md#order-shade-and-the-frame)), without assets:
  the shade's slope for `[Z Shade Slope]` -200 to 400 and its quotient over
  about 60,000 cases against exact fractions rounded as the x87 rounds (a
  second method beside the module's fixed point); the order and shades against
  `1030:7a46` written out again over 300 scenes of six frames; rules on small
  numbers; `1030:817b` for every colour and shade; the frame (`1030:81fe` with
  `1030:96ee` and the pupil of `1030:8d82`) written out again over 300 made
  creatures (lines before and after their balls, eye widening, a look offset),
  and what is not ported refused by name. With the tree: Walret's
  order and shades over `ODD1`; every frame of `ODD1` drawn as the second
  writing draws it, frame 0 on 240 by 240 pinned by SHA-256.
- **`tests/oddballz/oddballz-raster.test.mjs`** ([a ball](../playpen-and-creature-drawing.md#a-ball)), without
  assets: Borland's `rand`; the span tables against `1040:0e76`
  written out again for three seeds, row for row; 2,500 balls (sizes, fuzz
  levels -2 to 9, outline types -1, 0, above 0, -3 and below -3, plain and
  textured) and 3,000 lines (directions, lengths, widths, edge colours, plain
  and textured) against the program's own pointer arithmetic on a 1024-wide
  surface, floating point in exact fractions; one ball of each kind pixel for
  pixel; the nose's discs; a texture made ready for colours 10 to 170 in both
  modes, its tables' SHA-256 (the program's 200 bytes). With the rebuilt
  `HAIR10.BMP`: the texture read with every index kept. For the
  [playpen's cost](../playpen-cost.md): the x87 rounding and
  root against their first writing (every length to 1,100 bits, the powers of
  two and the numbers where the nearest double turns to one, roots of squares
  and beyond the doubles' range); 1,800 balls and lines on a 37 by 29 surface
  at places partly off it, each the window of the same drawing on a surface
  that holds all of it; a texture's kept ready pixels, asked in two orders,
  against pixels made afresh.
- **`tests/oddballz/oddballz-playpen.test.mjs`** also, with the tree, a first start: the eggs are in their crate and
  no creature is out, at every stage size and after resizes, each stage against a second composition. (When the
  page had one standing creature and no eggs, the same test pinned that creature under the shelf; a first start has
  shown the crate since the eggs became playable.)
- **`tests/oddballz/oddballz-script.test.mjs`** ([the
  interpreter](../playpen-and-creature-drawing.md#the-interpreter)), without assets: the
  verb table (65 verbs from 30000, the operand counts the code skips by,
  `targetSprite4` read as four) against the second writing's list; a library
  read as `1068:2d9a` reads it, and refused for another text, a truncation or a
  script that does not begin with `startPos`; scripts decoded with `rand2` as
  three words; updates worked out by hand from `1070:0052`: one frame an update
  and a script's first frame after `alignScripts0` only aligning, loops (a
  count, 0 skipping the body with operands skipped by the table's counts, 999,
  nesting), `playAction2` in a deeper level with transitions found in state
  order and "no transition", the random table (its index from the load, the
  wrap) and `rand2` from the table at push time and from `rand()` at run time,
  a played sound's two random numbers and a queued one's one, a layered action
  (look-ahead, a frame an update, repeats, off), the load's pass ("Bad AUTO
  frame", T, the start state); 150 random libraries using every verb, 250
  updates each, against `tests/oddballz/oddballz_script_reference.mjs`, the decompiled
  statements written again with fields under the program's offsets: the same
  trace, random stream and BallState. With the original program unpacked
  in a git-ignored folder of the repository: the verb table against its bytes
  (`DS:1412`). With the tree: all 17 libraries decode; the frame
  flags against all 11,158 BDT frames; every script of the thirteen creatures
  and of the retail library run both ways for 40 updates from a state of its
  own (22,288 scripts, 719,753 frames, 100,767 plays of which 78,479 are
  transitions, 2,566 "no transition" warnings from those made-up states, 16,351
  sounds, 18,583 layer frames); Walret's load (150 + 1 + 976 random numbers,
  210 actions of the "any" state) and action 1, `sequence2(2406, 2416)`,
  showing frames 0 to 10 of `ODD97`.
- **`tests/oddballz/oddballz-creature.test.mjs`** ([the sprite's
  rectangle](../playpen-and-creature-drawing.md#frames-alignment-and-the-sprites-rectangle)), without
  assets: a layered frame against `1030:4b02` written again on 200
  made frames; the timer's 30 ms and the stand-in's numbers. With the tree:
  Walret's glue ball (6) and empty `[Dont Layer Ballz]`; the pose cache
  (the same words give the same pose, the layers' words are not in the key,
  four entries filled in turn); Walret's rectangle and the pose drawn at each
  of 1,500 updates at 1280 by 757 and 390 by 781 against a second writing of
  `1030:30fa`, `322f`, `3aef`, `3942` and the end of `1070:0052` with a pose
  cache of its own (112 aligned frames, no glue verb met); Walret moving over
  300 updates (frames 98, 8742, 8743 ... at the start, the frames at the updates
  the browser check compares, an update under 20 ms). With the tree and the
  project's Python: the bundle written by the tool, and the stages the browser check compares
  (`tests/oddballz/oddballz_stage_pins.mjs`), replayed with a pointer's inputs and pinned (frame, rectangle,
  SHA-256).
- **`tests/petz/browser-intro-pages.test.mjs`** has one test for the Games button:
  it exists only with `gameChooser: true` in the configuration, after Discord,
  as a link to `/games/` in the same tab with the size and style of the other
  buttons; without the key (or with a value of another type) the Welcome page's
  elements, styles and listeners are those of a page made without the option.

### Every answer before and after

Two one-time comparisons were made when the chooser was added and when it moved to `/games/`, with scripts that are
not tracked. Each asked every route of the table and about fifty other addresses (the chooser's and Oddballz's,
earlier addresses, unknown ones, queries, API answers; in production about ten of them again with
`Accept-Encoding: gzip`) of seven server forms: the five of `tests.shared.test_game_chooser` and the development and
production servers with a public address. A row is the status, every header except `Date` and `Server`, and the
length and SHA-256 of the body. The build id inside `/api/runtime-config` is masked: it is a hash of the served
modules and of `server/shared/server.py` and changes with any change to them.

| Setting off: before and after | Rows | Identical | A file of `web/` edited between the two runs | Different |
| --- | ---: | ---: | --- | --- |
| the chooser added | 9,442 | 9,423 | 10 | 9: `/shared/browser-i18n.js` |
| the chooser moved to `/games/`, the Games button and the playpen | 9,520 | 9,456 | 55 (`/petz/browser-intro-pages.js`, `/petz/browser-mobile-layout.js`, `/petz/browser-native-application.js`, `/content/ui-en.json` and seven unrelated files) | 9: `/shared/browser-i18n.js` |

`/shared/browser-i18n.js` is the catalog as a module and changes with the catalog's texts. No other answer differed,
and `/api/runtime-config` was byte for byte the same. The addresses the playpen added (the bundle's manifest, with
and without a query, a file of the real bundle, a name that is not there, `/oddballz/art.js`,
`/oddballz/bundle.js`) were each answered exactly as an unknown address in all seven forms.

The Welcome page with the setting off was compared the same way: `web/petz/browser-intro-pages.js` was rebuilt as it
was before the Games button, and the Welcome extension was built with both modules over 3,072 cases (the pages, the
Files states, Next, How to Order, Help and the logo shown or not, three client widths, four configurations without
the setting): the element trees, styles, listeners, focus order and moved controls were identical.

These comparisons are a record of that change. What keeps holding is the off-against-on comparison of
`tests.shared.test_game_chooser` and the Games-button test of `tests/petz/browser-intro-pages.test.mjs`.

### Browser checks

`python -m tests.shared.check_browser_game_chooser [--runtime main] [--server production] [--out DIR]`
starts three servers of its own: the chooser on, with an Oddballz bundle the
check writes from the tree into a folder of its own; the chooser off; and the
chooser on without a bundle. It needs the Petz 5 assets like every check that
starts the game, and `resources/oddballz/` for the playpen (without the tree the
playpen steps are left out and the page must say the art is not there). Each
part runs at 1280 by 800 and as a phone (390 by 844, touch).

Chooser on:

- `/games/` shows the two tiles and the greyed Babyz card, in one row at the
  desktop size and stacked on the phone, every name inside its card, the
  192-pixel icons loaded and centred, nothing to scroll in either
  direction, the page cross-origin isolated, no console or script error (an
  inline style or script refused by the Content-Security-Policy would be one).
- The Babyz card: a group named "Babyz Reframed Coming soon" with
  `aria-disabled="true"`, its tile grey (`grayscale(1)`), its 192-pixel icon
  loaded, no link, download or other control inside it, and no focus.
- Desktop: Tab focuses the Petz 5 tile, then the Oddballz tile, each with the
  3-pixel ring, and one more Tab past the last installer does not reach the Babyz
  card; Enter opens Oddballz. Phone: the tiles are tapped.
- `/oddballz/`, titled "Oddballz Reframed", shows no development status (no "Oddballz is being built." and no
  milestone line) and marks its game window `data-storage="ready"`; the browser's own IndexedDB then holds
  `oddballz.game.v1` with the version record and no Petz 5 name.
- The playpen: the canvas holds the stage the size rule gives for the space the
  page gives the playpen, the browser window below the menu bar (1280 by 778 at
  the desktop size, 390 by 822 on the phone), inside the window, without
  smoothing, with the label of a first start ("The Oddballz playpen: drag an egg
  out of the crate on the shelf to hatch it") and no note, and the page does not
  scroll sideways. The SHA-256 of its pixels above the hint strip, read back from
  the canvas, and the shelf's place are those Node draws from the same bundle,
  with the bundle's brain defaults as the page loads them, for that stage at the
  update count the canvas states (`data-updates`, read in the same step as the
  pixels; `tests/oddballz/oddballz_stage_pins.mjs`); so is the hash of
  `/oddballz/?background=ODD_MOON`.
- The hint strip is not compared. From its first update on, the page writes its
  text tips (on unless General Options turns them off) on a strip across the
  bottom of the stage ("Click and drag out an Egg to play with Oddballz!" at a
  first start) with the browser's own fonts, and Node's replay makes no text
  tips. Both hashes leave out the strip's rows, across the whole width, so the
  comparison holds at any update count, with the strip shown or not. The check
  measures the strip in the browser by the page's rule
  (`web/oddballz/text-tips.js`): the height of "foo" in the strip's font, as the
  page's own painter (`web/oddballz/text-tips-canvas.js`) measures it, and 7
  rows. The font is 12 to 24 pixels by the stage's width, MS Sans Serif up to 16
  pixels and Times New Roman above. Node is given that height (`hintStrip`) and
  hashes the rows above it. In headless Edge on Windows the strip is the bottom
  33 of the 778 rows at the desktop size. Not checked there: the strip's colours
  and text, and the background under it.
- The "Games" link returns to the chooser. The browser check follows the Petz 5 tile to the game and checks
  cross-origin isolation and 20 further updates. `/petz5/`, `/chooser.js` and an unknown address answer 404.
  The current tile leads to `/petz/`. `/games/?runtime=main&assets=all` gives it the address
  `/petz/?runtime=main&assets=all`.
- The resets, on what that game run had really saved (three settings and six
  databases) plus one stored pet written into its two pet stores, and on the
  Oddballz record, one Oddballz setting and one Oddballz cache: Petz 5's reset
  ("all", its own code) removes Petz 5's settings and the pet and leaves the
  three Oddballz items; then the Oddballz reset removes those three and leaves
  Petz 5's databases, settings and a second stored pet. The page then starts
  again on an empty database.

Chooser on without a bundle: the page works and says "The Oddballz art is not
on this server." as a status, with no script error.

Chooser off: Petz 5 starts and keeps updating. Its page has no
tile; `/games/` and its two files, `/petz5/`, `/oddballz/` and four of its
files, the bundle's manifest, the chooser's earlier files and an unknown
address all answer `404 {"error": "Not found"}`; the origin holds no Oddballz
name.

`python -m tests.petz.check_browser_intro_next [--runtime main] --chooser on|off`
(see [Intro pages](../../petz/testing/options-and-windows.md#intro-pages)) gives its server the setting. On, the
Welcome page has a Games button after Discord, the size of the others (with
the default keys seven buttons share the row, evenly apart), and a click on
the desktop or a tap on the phone opens `/games/` in the same tab, whose Petz 5
tile is `/petz/`. Off (the default of the check, whatever a local `.env` says), the
page has no Games element and every other assertion of the check holds as
before.

`python -m tests.oddballz.check_browser_oddballz_playpen [--server production] [--browser msedge|chromium] [--out DIR]`
checks the playpen filling the page and the hands. It needs `resources/oddballz/` (it writes the bundle into a folder
of its own) and Node.js, not the Petz 5 assets: its server has the chooser on and a stand-in for Petz 5's assets, as
`tests.shared.test_game_chooser`'s does. The Oddballz page has no runtime choice.

- **One update per look.** The page's clock is Playwright's, installed before the page loads: it runs while the page
  starts and is paused once the playpen is drawn, so that what the check reads belongs to one update (the canvas's
  `data-updates`, read with the pixels before anything else is awaited).
- **Layout.** It opens `/oddballz/` at 1280 by 800, 400 by 320, 390 by 844 and 844 by 390 (the last two as a phone
  at three device pixels to the CSS pixel). At each size the canvas holds the stage the size rule gives for the
  whole CSS pixels of the box below the bar, is shown at the layout's size in the middle of those pixels starting on
  a whole pixel (within the browser's 1/64 of a pixel), without smoothing; the page does not scroll, and there is no
  script or console error. A first start shows the eggs in their crate and no creature.
- **The hands.** On the desktop (mouse) and the upright phone (one finger, touch pointer events) the clock is run on
  one update at a time while the pointer takes an egg out of the crate, carries it 20 updates and lets it go, then
  until the egg hatches and the creature is out. On the sideways phone, where the shelf sits low enough, another
  egg is carried over the funnel and let go there: the funnel opens, the egg falls in and is back in its slot.
  Every input is logged with the update count it came after and the stage place the page read (`data-pointer`).
- **Resizes.** With the clock paused the desktop window is made 900 by 600, 1500 by 950 and 420 by 330: the stage
  follows the box, and the shelf is not placed again but kept inside by its top strip.
- **Window grips.** On a desktop page with the real clock, Options > General Options... and Help > About... are
  dragged by their size grip 120 pixels right and 90 down: General Options' Cancel and Help (it has no OK) keep their
  distance from the bottom edge and their places across while its rows (the Name Tags and Backups ones too) and
  background picker stay; About's credits list takes
  the added height and its Version line and OK keep their distance from the bottom edge; the caption then moves the
  larger window without changing its size, and the grip takes it back to its opening size (step `window_grips`; the
  scope "Window grips" with `--include-food`).
- **Comparison.** Node replays the same inputs at the same updates from the same bundle with the page's own modules
  and the bundle's brain defaults, as the page loads them (`tests/oddballz/oddballz_stage_pins.mjs`, `brain`): every
  canvas looked at, read back, is byte for byte Node's picture,
  and the egg out, the states and the cursor (`data-cursor`) are Node's. Each viewport passes its mounted canvas's
  `data-startup-seed` to the Node replay with the civil time used for the profile; resizing does not reseed the
  game.
- **`--include-food`** exercises the desktop Grub Jar and LightSwitch and hatches two creatures on a food-enabled
  bundle, then each of the six added eggs from its original tray slot. **`--touch-info`** also checks one native tap
  with Chromium and with Playwright WebKit phone emulation. **`--out`** keeps screenshots of each size, resize and
  moment of the hands.

| Window | Box below the bar | Stage | Shown at | Shelf |
| --- | --- | --- | --- | --- |
| 1280 by 800 | 1280 by 757 | 1280 by 757 | 1280 by 757 | (922, 440) |
| 400 by 320 | 400 by 257 | 400 by 300 | 342.66 by 257 | (42, 0) |
| 390 by 844, phone | 390 by 781 | 390 by 781 | 390 by 781 | (32, 464) |
| 844 by 390, phone | 844 by 347 | 844 by 347 | 844 by 347 | (486, 30) |
| desktop made 900 by 600 | 900 by 557 | 900 by 557 | 900 by 557 | (562, 440): pushed in |
| then 1500 by 950 | 1500 by 907 | 1500 by 907 | 1500 by 907 | (562, 440): stays |
| then 420 by 330 | 420 by 267 (the bar on two lines) | 420 by 300 | 373.8 by 267 | (82, 270): pushed in |

When the page still started with one standing creature, the same check observed that creature wholly
past the right edge of the 420-pixel stage after the last resize, and the end of the next update put it back against
that edge, outside it; see
[the sprite's rectangle](../playpen-and-creature-drawing.md#frames-alignment-and-the-sprites-rectangle).

### Touch and mouse input on the page

`tests/oddballz/oddballz-page-input.test.mjs` drives the page binding and the native shell histories with
synthetic pointer events. It runs in the [required component suites](../../../tests/shared/required-component-suites.txt).

- **Two-finger egg release.** Lifting the second finger at rest gives the loose egg speed 0, also when the first
  finger moved before the next game update (a fault of the binding gave it speed 240). A deliberate movement before
  the release gives speed 24. A completed second tap before the release update presses at the new place on the
  following update; cancelling it leaves the button up.
- **Funnel return.** A stock playpen replay takes a creature's egg from the tray, hatches it and releases the
  creature over the funnel; the remaining finger moves back to the floor before the update, and the creature still
  returns to its egg.
- **Touch then mouse.** A held touch on the scaled playpen is lifted at stage pixel (90, 90) when a hardware mouse
  move or left press at (260, 140) arrives before the next update; the mouse input is delivered on the following
  update. A right-button press is seen by the next update at the mouse position even with a mouse move in between.
- **Gestures across a menu or Help.** One- and two-finger gestures that carry a loose egg cross a menu or the
  modeless Help, return to the canvas and release over the control: the egg stays at its last stage point with zero
  throw speed. Ordinary movement across an unobscured canvas makes no call to `elementFromPoint`.
- **Two fingers and Help.** With the canvas offset by (10, 20) CSS pixels and two stage pixels per CSS pixel, the
  Help rectangle covers client position (125, 65). A second finger on clear canvas preserves the left grip there;
  closing Help while the first finger stays in place allows the next secondary press at stage position (230, 90).

All of these use synthetic events; behaviour on a physical phone is not verified.

### Results and limits

`check_browser_game_chooser` passed on both runtimes and with the production handler, and
`check_browser_intro_next --chooser on` and `--chooser off` on both runtimes (headless Edge without a
GPU). With the hint strip left out, the chooser check's playpen comparisons (PLAIN and Moon) passed on both runtimes and
with the production handler; the strip measured 33 rows at the desktop size and 21 at the phone size.
`check_browser_oddballz_playpen` passed with the development server and the production
handler at that state of the page. The `oddballz` browser job runs it with
`--server production --browser chromium --include-food --touch-info`.

The production server as the image starts it (`python -m deploy.server` with a real versioned release from
`tools/shared/build_web_release.mjs` and its prepared gzip) was run once by hand, for the chooser's first addresses
(the chooser at `/`, Petz 5 at `/petz5/`). `tests.shared.test_game_chooser` covers the current routes and redirects
in the production handler with a synthetic versioned release.

Not verified here: a deployment behind the proxy and CDN; a browser other than Edge and the workflow's Chromium; a
real phone; the pace of the animation on a real display (the playpen check drives the page's clock).

## The Shelf's gear

What was built is described in [The Shelf's gear](../page-and-storage.md#the-shelfs-gear).

```text
node --test tests/oddballz/oddballz-shelf-gear.test.mjs tests/oddballz/oddballz-kept-settings.test.mjs tests/oddballz/oddballz-shell.test.mjs
node --test tests/oddballz/oddballz-menubar.test.mjs tests/oddballz/oddballz-shelf-popup.test.mjs tests/oddballz/oddballz-shelf-full-screen.test.mjs
node --test tests/petz/browser-application-window-platform.test.mjs tests/petz/browser-case-search.test.mjs tests/petz/browser-case-controls.test.mjs
python -m unittest tests.shared.test_game_chooser
python tests/oddballz/check_browser_oddballz_shelf_gear.py --browser chromium --out <new folder>
```

- `tests/oddballz/oddballz-shelf-gear.test.mjs`, on a stand-in Shelf with the original's rectangles and colours:
  the gear is twice the size of the original glyph (its 24 rows pinned).
  Both games use the same menu bar switch. Painted, ShlfA, ShlfB, ShlfC and the button's first frame show
  the gear up and the frame after it the gear pressed, with no pixel of the gift left, the face's shading kept and every
  other pixel as it was. The other frames are the strip's own and the decoded frames are unchanged. A strip without the
  original's button keeps its pictures. The retail and the compact Shelf draw the gear up, and pressed while the button
  is down. A press goes down, comes up when the hand leaves and goes down again, and a release inside tells event 12,
  leaves command 5 and clicks with one random number. Command 5 hides the bar, keeps `false`, and shows it again with
  `true`, and another command is left alone. Popup Help says "Hide Menu Bar" or "Show Menu Bar". A release outside is no
  press. Without a bar the button does not go down and Popup Help is the original's. In the code of `web/oddballz/`
  only `app.js` reads command 5, only `shelf-contents.js` sets it, and nothing names the Starter Kit maker. The bar
  shows as kept from its binding on, a hidden bar takes no Alt keys and hiding it closes an open menu. A browser that
  keeps nothing shows the bar at each start. The choice is the one key written, is kept for the next start, carried
  by the settings backup, cleared by Reset and brought back by a restore. The page paints the Shelf before the
  playpen is made and answers command 5 after each update, and the browser checks' stages are drawn with the gear.
  A finger, through the world's own update and the page's own touch input (`bindOddballzPlaypenPointer` on a stand-in
  canvas of a phone's stage, the world made from a stand-in strip): the press that the playpen's first update samples
  is the Shelf's, which is taken while the gear stays up and no command is left, because the Shelf's handle is set at
  the end of that update. After it, a finger resting on the gear keeps it pressed over several updates and its lift
  hides the bar, and a tap is pressed at the next update and shows the bar again at the one after. The Shelf stays
  where it was.
- `tests/oddballz/oddballz-kept-settings.test.mjs`: the menu bar's row among the preferences, kept for the next start,
  under its own key, carried by Back Up and defaulting to shown where storage is denied.
  `tests/oddballz/oddballz-shell.test.mjs`: `app.js` and `shelf-gear.js` import the shared `browser-menu-bar-gear.js`.
- `tests/oddballz/oddballz-menubar.test.mjs`, `oddballz-shelf-popup.test.mjs`, `oddballz-shelf-full-screen.test.mjs`
  and Petz 5's `browser-application-window-platform.test.mjs` (the gear restores the room preference after each Desktop
  visit), `browser-case-search.test.mjs` and `browser-case-controls.test.mjs` are unchanged and cover what the change
  left as it was. `tests.shared.test_game_chooser` checks that `web/oddballz/shelf-gear.js` has its route.
- `tests/oddballz/check_browser_oddballz_shelf_gear.py` (Chromium or Edge, its own development server, the served
  bundle with food written from the tree): on a desktop with the mouse and on a phone upright with one finger, the
  finger coming after the playpen's first update (a press that update samples is the Shelf's:
  [The Shelf's gear](../page-and-storage.md#the-shelfs-gear)), resting on the gear at the first start and tapping it
  at the next. The gear's pixels in the canvas are the gear's colours up and pressed, a press hides the bar and the
  stage takes its 22 rows with the Shelf where it was, the key is `false`, the next start (a new context with the kept
  storage) has no bar from its mounted page on and its Shelf placed for the taller stage, and a press there shows the
  bar again with `true`. `--out` keeps a screenshot of each moment.

These checks were written with the change, and their results are recorded here once they have run. Not covered: the
installed game and a physical phone, and Popup Help's text as the browser draws it.

## Recorded hatch and page-input runs

The Alder replay follows a hatchling through emergence, right-button pickup, carry and release. The reflow checks use a stationary hand while the canvas moves and verify that the egg stays held. The Walret container check follows release, visible hatch, pickup and a saved visit with both chooser settings. The record identifies which checks ran locally and which ran in a hosted job. [Recorded runs](https://github.com/PetzReframed/Reframed/blob/db7251a7ccc4f9acec5b5dd025ba5185dff0386b/docs/project/implementation-status.md#recorded-verification-runs)
