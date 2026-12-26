# Oddballz playpen cost

[Documentation](../README.md) | [Oddballz](README.md)

What an update, a drawing and a paint of the Oddballz playpen cost in the browser, the exact changes that cut them,
and what is left. Every change here leaves the game's results as they were: the same random numbers in the same
order, the same pixels, sounds and saved rows.

## How it is measured

A CPU profile of the served page in headless Edge with the GPU off (the canvas is painted by the CPU), at 1280 by 800
(a stage of 1280 by 778), at the original game speed (an update every 54.925 ms), sampled every 200 microseconds over
20 seconds of untouched play after the eggs were taken out of the crate and hatched with the pointer. Busy time is the
time the page's thread was not idle, divided by the updates run; an update is what the game logic does, a drawing is
the stage drawn into its 256-colour surface, and a paint is the changed part of that surface put on the canvas. Each
run has its own start-up seed, so the creatures do different things from run to run, and the machine's load varies:
compare a routine's milliseconds per update between runs, not the last digit of a total.

## Where the time went

After every update the page draws the whole stage into its surface (the kept background copied over it, then every
owner shown) and paints what changed. Before the changes below, drawing was most of an update and grew fast with each
creature out:

| Creatures out | Busy time an update | Update | Drawing | Paint | Frames a second |
| --- | --- | --- | --- | --- | --- |
| 1 | 11.2 ms | 0.7 ms | 5.3 ms | 2.7 ms | 59.6 |
| 5 | 42.3 ms | 1.8 ms | 35.5 ms | 3.1 ms | 40.0 |

With five out, 69.5% of the busy time was one routine, the making ready of a ball's texture, and 366 of the 372 turns
that ran an update took longer than a frame at 60 a second.

## Ready texture pixels kept

A textured ball or line asks for its texture made ready for its colour (`10a0:080f` with `10a0:1bc6`,
`web/oddballz/texture.js` `oddballzTextureFor`): each of the texture's 8,192 pixels re-shaded through one of two 10 by 10
tables. The program does this at every drawing of every ball; the port did the same, so every textured ball and line of
every creature made and filled a new 8 KB array in each drawing.

The ready pixels depend only on the texture's bytes, the mode (single- or multi-colour) and the shade (the colour's
place in its ramp); the ramp itself is the add, which the drawing applies. They are made once for each of the 20 pairs of
mode and shade and kept with the texture (a `WeakMap` keyed by the texture's pixel array). A texture's bytes are never
written after they are read: a body paint, a pattern or a reload installs another array, and the Flavorizer's frames
copy a pattern's pixels into their own. What is kept is only read.

Tested by `tests/oddballz/oddballz-raster.test.mjs`: every mode and colour from 10 to 170, asked in one order and again
in another, answers what a texture of the same bytes that was never asked answers; two colours of one shade share their
pixels and differ in the add; a texture whose pixels cannot be made ready is refused every time.

## Counting bits without strings

The exact x87 arithmetic (`web/oddballz/raster.js`: a value is a whole number over 2^200, rounded to 64 bits as the
x87 rounds) counted a number's bits as the length of its binary string, a string of 200 to 470 characters for every
rounding, and started its integer square root at a power of two above the root. The creatures' movement (the fudgers'
target steps, the sliders, physics) and the drawing of lines and pupils round through it many times an update.

- The bit count is taken from the nearest double: its exponent, one less when the double rounded up to the next power
  of two, which one comparison tells. The double's words are read through typed arrays. Beyond the doubles' range the
  string is still made.
- The root starts from the double's root raised by more than its error. Integer Newton steps fall to floor(sqrt(n))
  from any start at or above it, so the answer is the same, with three or four steps left instead of about ten.

Tested by `tests/oddballz/oddballz-raster.test.mjs` against the first writing kept in the test: rounding to 64, 53 and
24 bits, exact and inexact, of every length from 1 to 1,100 bits (each power of two with its neighbours, the numbers
where the nearest double turns from below a power of two to it, and 4,000 random numbers), of both signs; roots of
squares and their neighbours, of negative numbers and beyond the doubles' range. A copy with the power-of-two
correction removed fails it. The test that a line converts its stored length once still holds. On numbers of the
creatures' sizes, a multiply, divide, root and rounding together take a little over half the time they took (Node).

## Rows written at once

A ball, an eyelid and a line put each pixel through a function that tested it against the surface's edges
(`web/oddballz/raster.js`). A run of one colour in a row is filled at once, clipped to the surface, and a texture's
bytes (`1040:0000`: after an odd first byte, two at a time as 16-bit sums, so a byte past 255 carries into the next)
are written straight into their row, each still tested against the row's ends. The pixels written and their values
are those of one clipped put a pixel.

Tested by `tests/oddballz/oddballz-raster.test.mjs`: the pixel-for-pixel tests of every ball and line against the
second writing of the program's own pointer arithmetic, and 1,800 balls (every outline type, plain and textured) and
lines drawn on a 37 by 29 surface at places partly off it, each equal to the window of the same drawing on a surface
that holds all of it. A comparison of 120,000 balls and lines on small surfaces with a copy of the module from before
the change found every pixel the same.

## A paint that passes unchanged pixels four at a time

The page's paint (`web/oddballz/app.js`) found, for each row, the first and last pixel whose colour differed from the
picture on the canvas by comparing every pixel's palette colour, about a million comparisons at this size whatever had
changed, converted the colours between them and put the box of the changed rows on the canvas.

The indices last shown are kept as well (`web/oddballz/playpen.js` `updateOddballzShownPicture`). The picture is passed
over four pixels at a time while their indices are the same, and only a row where an index changed is looked at, again
four pixels at a time up to the first and from the last group that changed. There a pixel whose index changed is
compared by colour as before, since two indices can share a colour. The words converted and the box put on the canvas
are exactly those of comparing every pixel. On a 1280 by 778 picture this takes about 0.25 ms when nothing changed and
0.4 ms when a creature-sized patch changed (Node), against about a millisecond.

Tested by `tests/oddballz/oddballz-frame-buffer.test.mjs` against the comparison of every pixel: widths from 1 to 1,280,
a palette of distinct colours and one where many indices share a colour, changes anywhere in a row or none, a run to
the picture's end, and pictures that do not start on a four-byte boundary. A further 60,000 random small pictures gave
the same words and box.

## Measured effect

All four changes together, on the same machine and page:

| Creatures out | Busy time an update | Update | Drawing | Paint | Frames a second | Turns longer than a frame |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 3.2 ms | 0.1 ms | 1.1 ms | 0.6 ms | 59.8 | 0 of 367 |
| 5 | 5.1 ms | 0.7 ms | 2.2 ms | 0.8 ms | 59.9 | 0 of 372 |
| 10 | 8.7 ms | 1.5 ms | 4.2 ms | 1.0 ms | 59.9 | 1 of 370 |
| 20 | 13.7 ms | 2.8 ms | 7.8 ms | 1.2 ms | 59.5 | 7 of 370 |

Along the way: with the textures kept and nothing else, one creature took 7.6 ms an update, five 11.7 ms and ten
19.0 ms (drawing 9.7 ms of it); counting bits without strings then brought ten to 11.8 ms. The seeded soak of
`tests/oddballz/oddballz-soak.test.mjs` gives the same thirteen fingerprints after each change as before any, the rest
of `tests/oddballz` passes, and `tests/oddballz/check_browser_oddballz_playpen.py` passes on the changed page.

Not measured: a phone, a browser drawing with its GPU, and more than twenty creatures out in the browser. In Node, the
game logic alone took 9.6 ms an update with twenty out and about 28 ms with eighty before these changes; the bit
counting cuts part of that.

## Costs in the original twenty-creature capture

With twenty out, the largest parts of a busy update are drawing lines (2.1 ms, of which the four corners' exact
divisions and the length's root are in the x87 routines below), the browser's own work outside scripts (1.7 ms: with
the GPU off this includes putting the changed box on the canvas), drawing balls (1.7 ms), the x87 rounding and root
(1.3 and 0.8 ms), the changed rows of the paint (0.5 ms) and the Shelf's and the crate's frames (0.5 ms, copied a pixel
at a time with the transparent index skipped). With one creature out, the browser's own work is most of what is left.

That capture predates the Shelf blit and line raster changes. A later component comparison replayed 720 stock Walret strokes, including 672 textured strokes, and measured a median paired time of 20% of the earlier line renderer. Each of the 24 frames matched pixel for pixel. Long Node updates with ten and twenty creatures also included a clip's first read and shape (`1030:427a`) and the resting state's watching step. The clip measurements below isolate first use. The watching step still needs a current capture with its active state and elapsed time per call. [Line comparison](playpen-and-creature-drawing.md)

For an aligned stage, the presentation comparison bounds the display-history copy by the first and last changed four-byte words and checks the final zero to three trailing indices. At 1280 × 757 an identical frame avoids a 968,960-byte write. A single changed index inside a whole word copies four bytes. An index change still advances history when both indices share a colour. The indexed-frame fixtures compare pixel output and verify the copy size and destination. Hosted frame-time measurements remain open.

Drawing only what changed was considered and not proposed: every owner's drawing has effects the next update reads
(whisker strokes draw from the game's random numbers, a body's ball order and shades carry over, the eyelid keeps its
angle, the Shelf's layout is published), so every drawing must run.

### Shelf drawing and canvas uploads

The open stock Shelf, funnel, shadow, tray egg and thirteen toy icons cover 122,571 indexed pixels in the component benchmark. Testing four source indices together reduced median drawing time for the visible group from 0.292 to 0.172 ms, and for the clipped group from 0.191 to 0.122 ms. The renderer checks the original bytes on each draw, so editing a mounted frame takes effect immediately. Overlapping source and destination views still use the ordered byte loop. Repeat with `node tests/oddballz/benchmark-shelf-blit.mjs`.

An asset-free Chromium canvas comparison measured the existing dirty-rectangle upload, a zero-copy row band and a packed tile. At 1280 × 757 a small moving rectangle took roughly 0.005, 0.006 and 0.034 ms respectively. The row band showed no consistent advantage across both tested canvas sizes. The measurements cover canvas uploads alone. Run `python -m tests.oddballz.probe_dirty_rectangle_upload` to repeat the comparison.

### First use of an animation

On the first request for a clip, the creature reads its signed little-endian BDT positions into private writable arrays, then shapes all its frames. Reading the words directly removed a callback per coordinate. On an initialized Walret, median read-plus-shape time was 2.660 to 1.743 ms for clip 0 and 2.216 to 1.410 ms for clip 76. Clip 1 was effectively flat at 0.989 and 1.025 ms (median paired ratio 1.003). The comparison checked every decoded and shaped record and every facing. These Node component times exclude file access, playpen updates and browser presentation. Repeat with `node tests/oddballz/benchmark-line-raster.mjs --first-use 6d108dd9`.

### Script loading on hatch

Hatching reads the selected creature's SCP library. Each food owner also reads its script library during initialization. The parser now reads signed little-endian words directly into each owner's pool. Each load still validates action offsets and script headers and returns its own writable actions and pool. Script installation can then update AUTO actions and advance that sprite's random stream.

| Stock library | Actions | Pool words | Previous parser, ms | Current parser, ms |
| --- | ---: | ---: | ---: | ---: |
| Walret | 1,043 | 23,307 | 1.213 | 0.222 |
| GRUB | 42 | 500 | 0.035 | 0.010 |
| LOLP | 2 | 9 | 0.005 | 0.0033 |

These medians cover the complete parser on in-memory bytes. Both versions returned identical actions and pool words. File access, script installation and the rest of hatching are outside the timer. Repeat with `node tests/oddballz/benchmark-script-load.mjs 6d108dd9`.

### Desktop-capacity simulation and presentation

The authored moving replay advances 100 creatures through 64 ticks (6,400 script steps). Two runs per revision gave median update times of 9.51 and 9.20 ms on `6d108dd9` and 4.44 and 6.07 ms after the simulation changes. Median indexed drawing took about 1.90 ms on the baseline and 1.82 and 2.02 ms on the candidate. All trajectories and visible frame hashes matched, including 49 distinct images. The harness sets both crate capacities to 100 because the baseline defaults to a maximum of 80. Repeat with `node tests/oddballz/compare-authored-updates.mjs 6d108dd9 --moving 100`. The replay runs in Node with authored assets. Measuring zoom or canvas presentation in a busy desktop room requires a browser or webview capture at that zoom. [Replay details](creature-behaviour.md)

On 24 stock Walret poses, replacing scalar texture-row writes with packed four-byte reads and writes took 1.426 times as long in the paired full-body draw. All three placements matched. The playpen retains the scalar span writer.

Chromium also replayed a Toy Shelf drag at 1× and 2× zoom on a 1280 × 960 logical stage. Across four runs per revision, the same 24 movements produced identical dirty rectangles and final RGBA pixels. Comparing the indexed frame with its display history took about 0.3 ms at both zoom levels. The median interval between animation callbacks was 16.6–16.7 ms. The scene contains the Shelf alone and the runner uses software rendering.

On one GitHub runner, two baseline and two optimized runs of the 50-creature replay produced identical trajectories and pixel hashes across 64 updates. The median simulation update fell from 2.21–2.37 ms to 0.90 ms. Indexed drawing took longer, from 0.49–0.50 ms to 0.61 ms, with 39 distinct visible frames. The test times simulation and drawing separately. The browser check covers canvas submission and zoom.

With many creatures out, unit ownership for creature, egg and loose-eye sprites is tracked through `WeakMap` tables in [`units.js`](../../web/oddballz/units.js) so stage input, eye lookups and stage painting resolve owners without scanning every unit for every sprite in `world.list`, and `resolveSprite` caches absent sprite types alongside found ones until the sprite list changes size. Peer notice checks in [`notice.js`](../../web/oddballz/notice.js) test walk distance from the nearest creature already found for looking, ball hit testing in [`creature.js`](../../web/oddballz/creature.js) works on scalar stage coordinates, [`draw.js`](../../web/oddballz/draw.js) and [`raster.js`](../../web/oddballz/raster.js) reuse per-call pens, flat corner arrays and a re-entrant `lineDone` pool across recursive held attachments, and [`playpen.js`](../../web/oddballz/playpen.js) reuses `DataView` and `Uint32Array` views per backing buffer. [`perf-oddballz-lag.test.mjs`](../../tests/oddballz/perf-oddballz-lag.test.mjs) checks each against an independent reference implementation.
