# Oddballz: the playpen and the creature

[Documentation](../README.md) | [Oddballz](README.md)

The playpen drawn over the window, how the program draws a creature and how its scripts animate it.

The question and exclamation indicators above a creature are shapes made from
added-ball groups 3 and 4. Their current visibility, positions and sizes must
reach the pose and sprite bounds together. Their authored black strokes use
colour 244, independently of the creature's coat, but a black blob in place of
the symbol is a geometry failure. See [added-ball groups and cached poses](bugs/original/added-ball-groups-reuse-stale-poses.md).

## The playpen (milestone 3)

What the page draws is the playpen as a first start shows it with no creature out, read from the original
program (`ODDBALLZ.WAD`, a 16-bit debug build; addresses below are Ghidra's selector:offset, source names are the
build's own strings). Milestone 4 adds one creature standing in it, drawn between the background and the shelf
([a creature standing](#a-creature-standing-milestone-4)), and milestone 5 makes it move
([it animates](#it-animates-milestone-5)).

**Stage.** In the playpen window the stage is the window's client area with its origin at its top left
(`PETZ\WINMAIN.CPP`, `11b0:286e`, `11b0:43ca`). The original gives its window no size of its own: it asks Windows
for a default one (`CreateWindow` with `CW_USEDEFAULT`, `11b0:18a3`), lets the player resize it down to 375 by 300
(`WM_GETMINMAXINFO`, `11b0:3036`: the window's smallest track size, its frame included) and remembers the
rectangle. Its frame, caption and menu bar are Windows' own; the game draws no frame. On a new size (`WM_SIZE`,
`11b0:353e` -> `11b0:286e`) it gives the stage the new client rectangle and makes its background buffer again
(`11a0:407e` mode 1 -> `1080:0d17` -> `1060:09d0`), then marks the size as changed for the next update.

The port's stage is the space the page gives the playpen, the whole CSS pixels inside the box below the bar
(`oddballzStageLayout`, `app.js`; a rule chosen by the port):

- one stage pixel per CSS pixel, the 96-per-inch reference pixel of the screens the original drew on;
- a whole-number zoom only on a very large page: the largest zoom that still leaves a stage of at least 1280 by
  960 (the client area of a maximized window on the largest common screen of the original's day, 1280 by 1024), so
  zoom 2 needs a box of 2,560 by 1,920 CSS pixels;
- never less than 375 by 300: a smaller box shows that stage scaled down to fit (a 400 by 320 window, whose box is
  400 by 257 below the bar, shows a 400 by 300 stage at 342.66 by 257);
- the canvas holds exactly the stage's pixels and is shown at the layout's size in the middle of the box, starting
  on a whole pixel of the window, without smoothing (`image-rendering: pixelated`). On a screen whose pixels are not
  a whole number to the CSS pixel (125%, 150%) the stage's pixels are spread unevenly over the screen's, as any
  CSS-pixel picture is.

When the box changes size (the window is resized or turned) the stage takes the new size as the original's did: the
background is tiled again from the corner, the shelf keeps its place and is only pushed back in (below), and the
picture is drawn again. On the first update at the new size, the playpen moves the unattached egg and physical toys of types 16 through 25 inside the stage before testing each owner for pointer input. A Seismo-Ball parked beyond the old midpoint can be grabbed on the first click at the new right edge. Objects attached to a creature keep their anchor. The update sends the creature’s resize event (1) before any pending window-move event (0), following `11a0:407e` and the creature handler at `10e0:2a94`. Multiple resizes before an update produce one event.

**Palette** (`XPLAT\WDRAW.CPP`, `1010:098d`). The game's 256 colours are the text resource `PAL` (type OUT) of the
base library, which the program opens as `\art\pal.out`: it skips three lines and reads red, green and blue from
each of the next 256 with `sscanf(line + 3, "%x%x%x")`. The program's `PALT 10256` resource is another table and
is not used for this (the tree's filmstrip sheets happen to be coloured with it, which only changes how a sheet
looks in a viewer). Entries 8, 9, 246 and 247 are then taken from the system palette, entry 0 is black and entry
255 white; on a 256-colour display the first and last ten entries are the system's static colours
(`1010:0138`). The port draws that 256-colour picture, with the four system entries of the standard display
(c0dcc0, a6caf0, fffbf0, a0a0a4). On a deeper display the original also puts the player's Windows colours
(`GetSysColor`) into twenty entries; the port does not.

**Colour look-up** (`XPLAT\XDRAW.CPP`, `1040:12cb`, `1040:0043`). For each colour of 4 bits a channel the program
keeps the nearest of entries 1 to 254 (squared distance to the nibbles repeated, the lowest entry on a tie); then
entries 0 to 9 and 238 to 247 claim their own colours. An index the shared code names goes through it: 255 is
drawn as entry 244 (black), 0 as entry 246 (the system's cream, which shares white's 4-bit colour and claims it
last), and any other index as the entry the look-up has for its colour, the first of that colour. That is why the
art's transparent index is 225 although the program asks for "253": both are magenta and 225 comes first. The
shelf's filmstrip holds 32,624 pixels of index 225 and none of 253, and every egg's filmstrip has 225 and no 253.

**Background** (`XPLAT\XSAVEBUF.CPP`, `1060:0d48`, `1060:1287`; `11a8:098a` reads the setting). The
retail background's name is a setting whose default is the program's string 7002, "Logo". The program looks for
`\art\playpenz\Logo`, finds no such file and loads frame 0 ("default", 128 by 128: the PF.Magic logo embossed
in grey) of the filmstrip `PLAY` instead. It fills a pattern surface with whole tiles (the tile's size times
`256 / size + 1` each way) and copies the pattern over the stage from the stage's corner, so stage pixel (x, y) is
the tile's pixel (x mod 128, y mod 128). `PLAY`'s second frame, "corner", is the logo of the Fullscreen mode.

A player's choice among the 33 bitmaps of `art\playpenz` is read differently (`XPLAT\XFLMSTRP.CPP`, `1048:23b4`,
`1048:3075`): 8-bit bitmaps only; a pixel keeps its index when that index is not 0 or 255 and the bitmap's own
colour for it is the palette's, and otherwise becomes the look-up's entry for the bitmap's colour; row padding is
filled with the transparent index (the look-up's entry for "250", pure green: 172) and whole border rows and
columns of that index are cut off. A fresh browser playpen opens on the shipped 32 by 32 `PLAIN.BMP`, a uniform grey tile. The stage renderer repeats the bitmap’s visible rows directly into the stage buffer when the background or window size changes. For PLAIN this removes an 82,944-byte intermediate pattern. Whole-stage comparisons cover PLAIN, OIC and ODD_MOON, including the shelf over the tiled image. General Options → Playpen Background changes the room. Select Logo there for the original embossed background, or open `/oddballz/?background=Logo` for one visit. Other bitmap names work in the URL too, such as `/oddballz/?background=ODD_MOON`. Bundles without PLAIN retain the built-in Logo fallback. Of the 24 disk backgrounds, 19 keep every index, four are partly
redrawn through the look-up (`AGAR`, `OIC`, `ODDBALL5`, `PLANET_Z`: 41 to 1,928 pixels) and `PLAIN` wholly; none
has a pixel of the transparent index and none is cropped.

The nine re-release backgrounds use the same lookup and retain their full dimensions, up to 1,024 by 766 for
`NIGHTSKY` and 1,008 by 1,008 for `BULLSEYE`. The 30 pixels of `NIGHTSKY` that map to index 172 are drawn
as ordinary background colours. Only sprites treat that index as transparent.

**Shelf** (`PETZ\OSHELF.CPP`; constructor `1150:0214`, place `1150:07a1`, draw `1150:4b86`). The shelf with its
egg crate (the incubator) and funnel is one filmstrip, `SHLF`, of 84 frames that share one coordinate system. A
new shelf is open with its egg crate open. The shelf is made once, at start-up (`11a0:1bbb`), and placed then
from the stage's size: 20 pixels from the right edge and 40 from the bottom, moved inside the stage if it does not
fit (right and bottom first, then left and top), so (922, 440) on a 1280 by 757 stage and (17, 0) on the smallest.
That rule is not run again: nothing in the shelf's code reads the stage's size but `1150:07a1`. Instead, at every
update the shelf, while nobody holds it, keeps its top strip (its own rectangle cut to 30 pixels tall) inside the
stage (`1150:1cf4` -> its virtual +0x124, `1130:0739`): the strip moves right if it starts left of the stage, then
left if it ends right of it, then down, then up, so the right and bottom edges win, and the shelf moves as much as
the strip's middle (halves rounded toward zero). So a smaller window pushes the shelf in by that strip and a larger
one leaves it where it is: after a 1280 by 757 stage is made 900 by 557 the shelf is at (562, 440), and it stays
there when the stage grows again. Everything is drawn at its own frame rectangle moved with the shelf, skipping the
transparent index, in this order:

1. "Shlf_FnlA", the funnel;
2. "ShlfA", the shelf with the egg crate (its buttons' rest pictures are part of it; a button has a frame of its
   own only while it is pressed or lit);
3. the shadow ("EggA_Shadow" to "EggL_Shadow") of each egg in the crate;
4. each toy that is at home, by its place's frame: "RGunA", "BallA", "MagnA", "MoleA", "JackA", "WindA", "FireA",
   "BarsA", "LPopA", "GJarA", "SwchA" (the lights are on in a new game, `1150:789c`), "DropA", "ViewA";
5. each egg in the crate: frame "PutAwayA" of the egg's own filmstrip at the rectangle of its slot's frame
   ("EggA" to "EggL").

An egg's place comes from its TAG, "tray slot", both counted from 1 (`PETZ\OEGGFILE.CPP`, `1118:09ab`); the crate
shows one tray of twelve slots. The retail disk's seven eggs are all in tray 1: Honker in slot 1, Quadrapus 2, Zott
4, Walret 7, Dynaroo 8, Modvark 9, Lips 10. The downloadable eggs' TAGs name the rest of tray 1 and the first slot
of tray 2 ([catalogue](scope-and-assets.md#in-the-tree)); the playpen shows the disk's seven, as the M3 state was chosen.

Some of the shelf's frames ("ShlfA", "ViewA", "DropA", "BarsA", "LPopA") hold index 172, pure green, the colour a
bitmap background's padding takes. The shelf's draw skips only 225, so these pixels are drawn green: 1,178 pixels
of the first start's stage, 782 of them the small panel "ViewA" at the bottom of the toy shelf.

**What is exact and what is not.**

"Pixel-exact" below means: given the program as read, the original's pixels follow from its code and its data
alone, and the test draws them a second way and compares every pixel. No screenshot or run of the original was
compared: there is none, and no emulator is used.

| Part of the picture | Standing | Shown by ([tests](testing/tests.md#tests)) |
| --- | --- | --- |
| The palette's 252 own entries | Pixel-exact: `PAL.out` read by the rule of `1010:098d` | Every entry equals the listing's quoted bytes read a second way |
| The four system entries (8, 9, 246, 247) | Best effort: the standard 256-colour display's values, from general knowledge of Windows, not from the disk (the listing has black there) | |
| The colour look-up and the index mapping | Ported from `1040:12cb` and `1040:0043` | A second writing of the loop on a made palette; the transparent index it gives, 225, is the one the art uses (32,624 shelf pixels, none of 253) |
| The background of a first start | Pixel-exact: frame 0 of the original `PLAY` (its FLM checked by SHA-256), tiled by the rule of `1060:0d48` and `1060:1287`; the tile has no pixel that transparency could change | Every stage pixel against the tile's pixel at (x mod 128, y mod 128) |
| A bitmap background (`?background=`) | Pixel-exact by the same standard: the rule of `1048:3075` | All 24 against a second writing of the rule; three whole stages from the file's own bytes: `ODD_MOON` (every index kept), `OIC` (1,928 of 16,384 pixels redrawn through the look-up), `PLAIN` (all redrawn, a 32-pixel tile) |
| The shelf's pictures | Exact bytes: every frame's rows are the original FLM's | Each FLM rebuilt and checked by SHA-256 |
| Where the shelf's frames go, their order, the transparency | Best effort: ported from the draw function `1150:4b86` as read, never compared with the original's output | A second composition, which repeats the same reading |
| The stage's size: the page's space at one stage pixel per CSS pixel, a zoom on a very large page, at least 375 by 300 | Chosen: the original has no size of its own; the smallest is the original's window size, used here as the stage's | The layout rule on its own; in a browser at four window sizes and three resizes |
| Where the shelf sits, at start and after a resize | As read: placed once by `1150:07a1` from the first stage size, then only its top strip kept inside (`1130:0739`) | The rules on their own; whole stages at four sizes and after three resizes against a second composition; the browser's canvas byte for byte |
| Which toys and eggs are shown | A first start shows the disk’s seven eggs. The interactive crate uses each egg’s authored tray and slot. The arrows wrap through the highest authored tray and one extra, and the funnel turns back to a returning egg’s home tray. | A stock TAG and filmstrip fixture places Grinnz on tray 2, verifies that the loose egg stays out while paging, and checks the tray selected after reopening. The offline installation option promotes each selected download’s original TAG into the roster. Grinnz occupies tray 2. Norvil, Jester, Snowbo, Skorch and 102 occupy previously empty places on tray 1. Omitted downloads stay out of the crate. |
| The egg crate's tray number | The interactive shelf draws the one-based tray number in a transparent 40-by-40 rectangle. The original requests a 10-pixel MS Sans Serif cell in palette colour 244 (`1150:5bab`, `1010:4053`). | Tests cover tray 9 and 10, movement with the shelf, clipping, open/closed states and reuse of the digit mask. Glyph shapes depend on the installed browser fonts. |
| Windows' caption, border and menu bar; the pointer; start-up dialogs | Not drawn | |

## A creature standing (milestone 4)

With the bundle written, the playpen shows one creature standing in the middle of the stage: Walret, its frame read
from the original animation, shaped as the program shapes an animation it loads, posed, and drawn ball by ball and
line by line as the program draws a frame, with its texture and its pupils, under the shelf. Everything here is read
from the program, `ODDBALLZ.WAD`. This is the creature before its first update; how its scripts then move it is
[milestone 5](#it-animates-milestone-5).

In General Options, a background chosen with its slider shows in the playpen as soon as its picture has loaded, and is saved then ([General Options](page-and-dialogs.md#general-options)). If saving it fails, it stays visible in the playpen, and the window's next save (a change of a box, Cancel, or a close that keeps) retries that choice without repainting the stage. If another playpen has saved a different background meanwhile, the retry preserves that selection and still saves the check box edits of the current window. An explicit new background selection takes effect normally. Reopen and two-tab regressions exercise these cases through the profile store.

If the saved playpen background fails verification or cannot be read, startup keeps its default background and retains the saved filename for a retry. General Options writes only the checkboxes edited in that playpen. Changing the Grub Jar preference preserves a sound-effects preference saved by a second tab. A failed write is retried with the window's next save, and a later close with nothing left to save performs no additional write. General Options retries the preview when it opens and, once the slider moves, can replace the filename, including saving the native empty-string value for an explicit Logo selection. An absent profile row starts a fresh room on plain grey. Tests cover reopening with the original preference, a successful retry, and saving unrelated settings while the image is unavailable.

When loading a playpen bitmap, the port resolves each distinct source palette index once for that bitmap. The stock 32 × 32 PLAIN tile requires one colour lookup for its 1,024 pixels. Each new bitmap uses its own colour table, including when the player changes backgrounds in General Options.

The bundle loader decodes each filmstrip's FLH frame table once. It uses that table to rebuild the FLM from the JPEG XL sheet and attaches pixels to the frames after verifying the reconstructed bytes. A frame whose padded row spans the sheet width can be restored with one copy for the entire band. Narrower frames skip sheet padding row by row. This reduces copy operations from 3,445 to 3,169 on the stock Shelf and from 802 to 714 on Walret. The reconstructed pixels match both original FLM hashes. Tests also check the decoded frame names and rejection of a damaged frame stream. Shelf drawing and hit-rectangle updates look up frames by sequence name. The decoded filmstrip indexes the first occurrence, including the first empty name, as required by `1048:0c99`. Runtime color replacements continue to use each player's local frame by number. A component comparison of 48,000 lookups from the 84-frame retail Shelf took 7.7–10.8 ms by scanning and 2.3–3.5 ms by index over four alternating runs. Whole-playpen frame time remains unmeasured.

### The drawing path

From the debug build's own names: `PETZ\CATSPRT.CPP` (segment `10c0`), `XPLAT\XBALLZ.CPP` (`1030`), `XPLAT\XLINEZ.CPP`
(`1058`, the LNZ reader), `XPLAT\XDRAW.CPP` (`1040`), `XPLAT\XTEXTURE.CPP` (`10a0`), the unnamed segment `1028` (the
shape changes) and `XPLAT\XSTRUCT.CPP` (`1090`).

| Step | Program | Port |
| --- | --- | --- |
| The LNZ, read over the default file (`MASTER`) | `1058:1513` | `lnz.js` |
| The animation's frames, version 11 | `1030:427a` | `ballz.js` |
| Its shape, once, when it is loaded | `1028:0000` and the eleven functions it calls | `shape.js` |
| The pose of a frame | `1030:4e80`, `1030:61a8` | `ballz.js` |
| The order of the balls and their shades | `1030:7a46` (or `1030:7a23`), `1030:817b` | `draw.js` |
| A frame: balls, lines, pupils | `1030:81fe`, `1030:96ee`, the first part of `1030:8d82` | `draw.js` |
| A ball | `1040:2b06` with `1040:1d27`, `2175`, `2607` | `raster.js` |
| The span tables a ball is drawn from | `1040:0e76` | `raster.js` |
| A texture | `1030:1dd2`, `10a0:10ca`, `15b1`, `1bc6`, `080f`, `20e5` | `texture.js` |
| A line | `1040:3a80` with `1040:3368` | `raster.js` |
| The creature on the stage | `1080:19f5`, `1080:1647`, `1130:0373`, `10c0:0fcf` | `playpen.js` |

The program updates the playpen on a 30 ms timer (`SETTIMER` at `11b0:18a3`, 0x1e; the screen saver asks for 50 ms in
`11c0`).

### The LNZ

`web/oddballz/lnz.js` reads an LNZ as the program does: the resource at its padded length (its NUL padding ends the
last section), lines cut at line feeds with their carriage returns kept, a section found as the first line that
begins with its name, values read by `sscanf` rules (`%d` a signed 16-bit number, `%s` a run of other characters; a
value a line does not give keeps what its place held). The default file named by `[Default Linez File]` (the base
library's `MASTER`) is read first into the same model, then the creature's own, so a section the creature has replaces
the default's. A creature's file can hold a section twice; only the first counts (Walret's has two `[Leg Extension]`,
`[Body Extension]` and `[Face Extension]`, the second of each all 0).

Read for the drawing: `[Ballz Info]` (colour, outline colour, speckle, fuzz, outline type, size difference, body area,
texture; a `;` line takes a row of its own, an empty line ends it; a colour, outline or speckle of 0 becomes 0xf4, 0xff
0xf5, 8 0xf8 and 9 7, the program's own fix-ups), `[Default Scales]`, `[Omissions]`, the limb lists and `[Head Balls]`,
`[Key Balls]`, `[Eyes]`, `[Add Ball]`, the eleven shape sections (below), `[Texture List]` (`"%s%d"`: a file and a flag,
1 for a single-colour texture), `[Linez]` (start ball, end ball, fuzz, colour (-1: a ball's), left and right edge colours,
start and end thickness in percent of the balls' radii, and a ninth value; each row preset with `[Default Linez
Thickness]` of the same file, else 90), `[Whiskers]` (their end balls are not drawn), `[Pupil Color]`, `[Draw Linez
Before Ballz]` (default 1), `[Circle Render Mode]`, `[Line Render Mode]` and `[Z Shade Slope]`. A line's number goes into
a four-byte list of its end ball and then of its start ball (`1058:1513`); past four it runs into the next ball's bytes,
as the program's does.

### Reading the egg models

The loader applies MASTER and then each egg's own LNZ to a fresh model for each parent. The loader prepares the starter and retail Brain tables for two eggs at a time. The 13-pair resource check observed four simultaneous verified reads, up from one, in manifest order. A malformed edition still falls back to the common Brain tables. When two stage owners request the same bundle file concurrently, the loader shares one fetch and its file-level integrity checks. Named resources still validate their own source and byte range. Shelf and food construction both request ODDSND. A picture regression also checks that three simultaneous readers get independent byte arrays from one decode and that a failed verification can be retried. Browser startup latency remains unmeasured. The decimal scanner reads short signed values directly from the input line. A separator read with `%s` still consumes the entire token, including a number touching a comma. Longer decimal values retain the existing rounding and signed 16-bit conversion.

A bounded Node comparison checked every model field for the 13 installed primary and small-form pairs against the previous parser. All 26 models matched. Four alternating runs over those pairs took 64–98 ms with the previous parser and 55–68 ms with the revised parser. These timings cover model parsing alone. The 14 Ballz and LNZ reference tests also passed. Cloning a parsed MASTER gave mixed results on Walret, so each parent continues to build its own writable model.

### The shape at load

When the program first needs a frame of an animation it reads the animation's BDT (`1030:427a`) and calls `1028:0000`,
which changes every frame of it in memory, in this order, each only when the LNZ asks for it:

| Change | Function | When | What it does |
| --- | --- | --- | --- |
| Facing | `1028:0280` | butt and neck key balls named | For each frame, the angle (`1090:1c60`) of ball 3 seen from ball 36 on the ground, (dz, dx), or 9999 when they are less than 23 apart; kept for blending one animation into the next (not used to draw) |
| `[Body Extension]` | `1028:58d4` | not 0 | The rear of the body (butt, tail, hips and hind legs) moves toward the chest (6) along the line from the butt (3) by minus the value, so a value below 0 shortens the body; the belly half as far |
| `[Leg Extension]` | `1028:3ce9` | either line not 0 | Each leg is a chain of four balls from its foot up; its links grow by a fifth of the value, then the value, then the value, and the chain is laid again from the foot; the hind legs take the second line, the front legs the first; the body behind and in front moves as far as the middle of the hips or shoulders, the belly by the mean of the two |
| `[Face Extension]` | `1028:5ea7` | not 0 | The face balls move along the line from the nose (37) to the jaw (29) |
| `[Head Enlargement]` | `1028:6331` | percent not 100 | Each `[Head Balls]` ball moves from the head (24) to percent - balance of its distance; the first time, also its size times percent + balance |
| `[Ear Extension]` | `1028:6554` | not 100 | Balls 9 and 11 from the head |
| `[Feet Enlargement]` | `1028:6725` | percent not 100 | Fingers from the hands, toes from the soles, to percent - balance; the first time, also the sixteen hand and foot sizes times percent + balance |
| `[Move Up]`, `[Move Foward]`, `[Move Sideways]` | `1028:30f4`, `345c`, `36f6` | rows given | Each row's ball moves by its amount along the frame's "down" (belly to the middle of the soles' and hands' middles), "forward" (nose to head), or a sideways line made of the two; that last is (fy·dz + fz·dy, fx·dz + fz·dx, fx·dy + fy·dx), all sums, so not a cross product |
| `[Project Ball]` | `1028:3ae8` | rows given | Each row's ball moves from its anchor ball to the row's percent of their distance |
| (none) | `1028:03f8` | always | A bare return |

The ball numbers are the program's fixed ones, not the LNZ's. The sizes change only while the ballz is fresh: the
first animation loaded after the creature's LNZ was given to it (`1030:296c` sets the flag, `1028:0000` clears it).
The arithmetic is the 16-bit code's: positions are 16-bit; a length is floor(sqrt(x² + y² + z²)) (FSQRT, then `__ftol`
cuts); scaling by a length is a 32-bit product and division toward zero kept to 16 bits; a percentage is a 16-bit
product (its high word dropped by `CWD`) divided by 100; a middle is a 16-bit sum halved toward zero.

Walret's LNZ asks for nine of them: legs 40 and 10, body -90, ears 140, feet 230 with balance -50, one `[Move Up]`, ten
`[Move Foward]`, twelve `[Move Sideways]` and thirty-five `[Project Ball]` rows; its face is 0 and its head 100. So its
body is 90 shorter, its legs longer, its eyes (on its ear balls) and its hands and feet larger: sixteen ball sizes go
from 22 to 39, 31 to 55 and 34 to 61.

### The pose

`web/oddballz/ballz.js` holds:

- the BHD and BDT readers (version 11), as `server/oddballz/ballz.py` reads them;
- the turning tables of `1090:1942`: for an angle a (256 to a turn, -128 to 128) the program stores
  `(a) * PI / 256 * 2` as a double with its own PI, `3.14159265358979` (a 15-digit constant, `DS:2336`, not the
  double nearest to pi), and keeps `cos * 256` and `sin * 256` cut toward zero (`__ftol` at `1000:147f` chops);
- the angle of a line (`1090:1c60`): `256 * atan2(dx, dz) / 6.28318530717959`, cut toward zero. That 2PI is the
  program's own 15-digit one, a little more than 2PI, so a half turn comes to 127 and a quarter to 63;
- the creature's ballz as it is set up after loading (`1030:2604`, `1030:2154`, `1030:2ac7`): the BHD's ball sizes;
  added balls of group 0 shown with their own offset and size, the others hidden in groups of value 0; and the count
  of added balls the pose goes through, one more than the last shown one and never less than 1;
- the pose (`1030:4e80`, `1030:61a8`): the frame's positions; the added balls on their base balls (passing over a
  base in a hidden group to its own base); the head's balls turned about the neck by three angles; per ball the
  scales (`v * scale >> 8`, the creature's scale plus each axis's own), the turns in the program's order (pan, then
  roll, tilt and the ballz's own lean), the radius `(ball scale * (size difference + size)) >> 9`; the frame's size
  changes, whose 16-bit product is kept to 16 bits before the shift as the program's `imul dx` does; eye and body-area
  growth and no radius below 0; the bounds from 9999 and -9999, widened by the request's margin plus 5.

The lean: the ballz constructor (`1030:01d6`) sets its own tilt to -7, so every pose leans. The program makes it
-7 less a tenth of how far the creature's facing is from a quarter turn: with a the pan plus the angle of the line
from the neck to the butt in the frame (as shaped, before the pose), the lean is `-7 - |64 - a| / 10` for a above 0 and
`-7 - |a + 64| / 10` otherwise. A creature facing the player with its butt straight behind its neck leans -13, about
18 degrees. During animation, the ordinary four-slot pose cache reuses each slot’s 58-word BallState comparison key. A cached pose must also match the current added-ball group geometry, which lives outside those words. An eight-frame regression fills the cache, checks subsequent hits and verifies that previously returned geometry retains its own coordinates and bounds. The key reuse saves 116 bytes of key storage per miss after warm-up. The BallState starts empty (`1068:10d0`) but for the two scales the creature sets from its LNZ
(`10c0:0fcf`).

Walret's frame 0 of `ODD1`, shaped and posed: the lean is -13; the bounds are -65, -153, 64, 36 (left, top, right,
bottom) and the depth runs from -145 over 151.

### Order, shade and the frame

**Order** (`1030:7a46`). The ballz keeps the order of its balls from one frame to the next (made in index order).
Each frame bubble-sorts it far to near, two neighbours swapping only when the later one lies more than 4 deeper; the
first frame after the creature's groups are set up sorts fully (`1030:7a23` passes 0). **Shade**: d, a ball's depth
below the middle of the chest and butt key balls, gives the shade ftol(16-bit (d · 6) · slope / depth range), slope =
`[Z Shade Slope]` / 50.0f + 2.2, kept to -6..6, and recomputed only when d moved more than 10 since the last time.
`1030:817b` moves a colour of the 256-colour display's ramps (sixteen ramps of ten from index 10, `1040:060d`) by its
shade inside its own ramp. The x87's roundings are worked out exactly (in whole numbers): a double sum would differ, for
`[Z Shade Slope]` 99, 4.180000000000001 on the x87 against 4.18.

**The frame** (`1030:81fe`). Per ball in that order: an added ball that is not shown, an iris, a tongue ball (unless
the tongue is out) and an omitted ball are not drawn. With `[Draw Linez Before Ballz]` (the default) each line of the
ball not drawn yet is drawn first; otherwise lines follow their balls, a line being drawn when its count of drawn ends
reaches its ball's number of lines (so it can be drawn twice). The ball: a square of its radius about its centre (the
sprite's corner plus its position less the pose's left and top bounds), its colour shaded, its outline colour, outline
type and fuzz, its texture when its colour is in 10..170; the nose and nostrils as outline type -3. An eye then gets its
pupil.

### A ball

**Span tables** (`1040:0e76`, when the drawing surface is made). For each circle size D = 1..127 and row i = 1..D, the
span's width trunc(sqrt(D² - (D - 2i)²)), and, for each fuzz level k = 0..7, the step to the next row's start, which
moves the span by the change of its half width plus a jitter J = `rand() % (k + 1)` (Borland's `rand`, one number a
level a row, 65,024 in all). The program seeds `rand` from the clock at start-up (`11a0:052e`: `srand(timeGetTime() /
17)`). The mounted playpen samples `performance.now()` once after the initial scene resources load. It converts the milliseconds to an unsigned 32-bit word, divides by 17 with integer truncation, and passes the low 16 bits to the generator. Resizing keeps the same stream. Standalone reference loaders default to seed 1 (`ODDBALLZ_FUZZ_SEED`).

**The ball** (`1040:2b06`). A negative fuzz counts as 0, above 7 as 7; a ball wider than 126 with its fuzz is drawn
125 - fuzz across about the same middle; no ball 128 or more across. The circle is the table's of size D = width - 1,
from the rectangle's top, one span a row:

| Outline type | Routine | A row | Rows |
| --- | --- | --- | --- |
| -1 | `1040:1d27` | the colour over the span | diameter - 1 |
| 0 | `1040:2175` | the outline colour one pixel left of the span, the colour over width - 1 | diameter, at most D, - 1 |
| above 0 (and below -3) | `1040:2607` | as 0, and the outline colour after it | as 0 |
| -3 (nose, nostrils) | in `1040:2b06` | a black type -1 disc, then seven smaller discs in colours 27, 20, 19, 17, 14, 12, 10 (`DS:124a`), each moved toward the upper left | |

A textured row takes the texture's pixels plus its add over the span (`1040:0000`, which adds two bytes at a time, so
a byte past 255 carries into the next): texture row 64 - its height (at least 0) plus the row, wrapping at its height,
column (texture width - ball width) / 2 plus the span's start; types 0 and above then put the outline colour at the
span's start, not one left of it.

The program draws a sprite into a 1024 by 1024 work surface that holds a 768-pixel block of the stage with 128 pixels
around it (`1080:0dfe`, `1080:19f5`); a ball or line touching the block is never cut by that surface's edge (the
program's "wholly inside" tests can only fail 128 pixels outside), and the stage takes its pixels from the block. The
port draws each shape whole and leaves out the pixels outside the stage. What drawing costs, and the changes that cut
it with the same pixels, are in [Oddballz playpen cost](playpen-cost.md).

### Texture, lines and pupils

**Texture.** Each ball whose `[Ballz Info]` names a `[Texture List]` entry gets its own texture object (`1030:1dd2`),
loaded from that file as a 128 by 64 picture whatever size is asked (`10a0:10ca`): the bitmap read as a filmstrip's
(`1048:23b4`, the loader of the playpen backgrounds) and laid over it (`10a0:15b1`). When a ball is drawn with a colour
in 10..170 the texture is made ready (`10a0:080f`, `10a0:1bc6`): each pixel's place in its own ramp is re-shaded by the
ball's shade in its ramp through one of two 10 by 10 tables (`DS:234e` for a single-colour texture, `DS:23b2` for a
multi-colour one), and a single-colour texture's pixels get the ball's ramp added (`10a0:20e5`). A list flag of 1 is a
single-colour texture. Walret's balls name entry 1, `\art\textures\hair10.bmp` (flag 1): `HAIR10`, 128 by 64, read
with every index kept.

The renderer reads the four authored links for each visible body ball directly from the link table. A fixture with a gap in the table compares both drawing orders with the reference pixels and confirms that neither creates a per-ball row view.

**Lines** (`1030:96ee`, `1040:3a80`, `1040:3368`). A line joins its balls' centres; its half widths are their radii
times its thicknesses (percent), the line drawn when either is above 1, then at least 2. Its colour is the line's own,
or with -1 the start ball's (with that ball's texture), shaded by the mean of the two balls' shades; an edge colour of -1
is the line's colour, or none when textured. The quadrilateral's corners are each end ± ftol(16-bit (r · d) / length),
the length a double. It is filled from its top corner down to the row above its lowest, the two edges followed in steps
of 1/1024 (an edge moves only when its sum passes 1024), each row the left edge colour, the colour (or texture, from
column x - the leftmost corner) over the pixels between, and the right edge colour; a textured line's rows run through
the texture from its first, back to it every height - 1 rows. Walret has 114 lines; most take the hair texture of their
start ball, its tusks are lines of colour 15 with black edges. The browser renderer converts the stored line length once for all four corners and reuses the same eight-byte view for double conversion. Three strokes with different geometry, including a textured stroke, took three conversions in one view. Earlier they took twelve conversions in twelve views. The pixels matched the independent fraction-based line calculation.

**Pupils** (`1030:8d82`). After an eye ball, a disc of the first iris ball's radius (at most the eye's - 2) in `[Pupil
Color]` (default 0xf4, black) with a black edge, moved from the eye's centre toward its iris ball: the direction cut to
the travel (the eye's radius less ftol(radius · 0.63)) when longer, its length kept as a float, then kept inside the
eye, one pixel to the left, shrunk by 2 a side when wider than 7. The iris balls themselves are never drawn. Walret's
eyes are its ear balls 9 and 11 with irises 27 and 28.

The line renderer uses the width and direction of each stroke to find its integer edge offsets. The x87 reference and the browser must agree on the truncated quotient even when the line is almost an exact length. The raster tests compare the resulting pixels across 3,000 lines and exercise signed 16-bit endpoints separately.

The paired line benchmark replays 720 strokes from 24 frames of Walret's standing animation, including 672 textured strokes. With the same test texture and palette, all 24 frames matched pixel for pixel. The median paired drawing time was 20% of the previous implementation on Node 26 for Windows. The benchmark times the strokes alone. [Benchmark](../../tests/oddballz/benchmark-line-raster.mjs)

On the same 24 poses, textured circles wrote 510,546 texels across 22,054 spans and textured lines wrote 231,543 across 12,890 spans. All these spans fit inside the centered test surface. Checking each span's destination bounds once lets the inner loop write both bytes of a texture pair directly while preserving the palette carry between bytes. Two runs timing complete centered creature draws gave median ratios of 0.890 and 0.883 relative to the previous drawing time. Every frame also matched byte for byte with the creature crossing either edge of the surface. The replay uses stock geometry and a deterministic test texture. [Span census and benchmark](../../tests/oddballz/benchmark-line-raster.mjs)

The depth-shading pass uses double precision for a changed ball's shade when its quotient is safely clear of an integer. Near an integer, or when the depth range is outside the safe integer domain, it uses the original extended-precision arithmetic before truncation. A paired benchmark measures sorting and shading for 12 synthetic 68-ball poses. With 1, 10 and 100 moving creatures, the median time was about 7.5% of the previous implementation's time. With ten stationary creatures it was 99%, and with ten creatures at integer boundaries it was 103.5%. Both implementations produced identical drawing order, shade and stored depth for every checked frame. [Depth benchmark](../../tests/oddballz/benchmark-depth-shades.mjs)

### On the stage

The stage draws its sprites from the front of its list (`1080:19f5`) and puts a new sprite at the front
(`1080:1647`): a creature that comes after the shelf is drawn first, under it. The creature's sprite starts with the
BallState a creature is made with (`10c0:0fcf`: its two `[Default Scales]`, 125 and 125 for Walret, the rest 0), its
rectangle the pose's bounds, centred as `1130:0373` centres a sprite on a point (halves cut toward zero) on (width / 2,
height / 2) of the first stage: the place the program gives a creature brought back to the playpen (`11a0:407e`). A
new window size does not move it (`11a0:407e` keeps only toys and the shelf inside); its next updates only keep it
from being wholly off the stage ([the sprite's rectangle](#frames-alignment-and-the-sprites-rectangle)), so a window
made small enough leaves it just out of sight; nothing ported so far brings it back (the original's brain has a
reaction to a new window size, [above](#the-playpen-milestone-3), milestone 7).

On a 1280 by 757 stage Walret's rectangle is (576, 284) to (705, 473), 129 by 189, and it draws 10,954 pixels; on the
phone's 390 by 781 stage it is at (131, 296), its feet under the shelf.

### Which creature, frame and place

Walret, the Starter Kit's creature: the only egg of the Starter Kit's own files (`ODDLINGZ`); every one of its 171 added
balls is in a group of its own, none in group 0, so it stands as its 67 balls. Frame 0 of the shared animation `ODD1`
(frame 98 of the set) is a pose standing and facing the player in a study of first frames; it is what the creature
shows until its first script brings another frame. Where and in what pose a hatched creature first stands belongs to
milestone 6; the middle of the stage and this frame are the port's stand-ins.

### Retail hatching a Starter Kit egg

The disc supplies a reproducible Walret pair. The original egg module in `ODDLINGZ.1` is `EGGZ/WALRET/WALRET.ODD` (1,065,472 bytes). The full game's `ODDBALLZ.Z` adds `EGGZ/WALRET/WALRET.ODX` (1,599,488 bytes), which carries Walret's retail response table. The separate source identities, sizes and SHA-256 hashes are recorded in `resources/oddballz/eggs/WALRET/{odd,odx}/module.json`.

During tray discovery the original records the selected egg's response-table probe in the slot. On emergence, retail handler `10d8:0626` loads the egg and checks the slot through `1118:2159`. A zero result posts shell command 19. The shell opens dialog 618, **Demo Egg Only**, through `11b8:6490`. The dialog explains the limited response and learning and offers Help. The browser's historical five-hatch packages omit some exports even for full eggs, so their missing Brain tables alone cannot establish the discovery result.

The discovery code at `1118:0e83` formats `%s\%s.RDB` from the entry's directory and stem and records whether the read opened successfully. The portable exporter regression compares a complete ODD/ODX inventory with an explicitly installed starter-only ODD. The latter exports its SDB and the original program dialog, and omits the roar found only in the ODX. A missing module declared in the source inventory is an error. Historical bundles retain their earlier behavior.

In the stock stage regression the player takes Walret from the tray and drops it. The original WA.sdb is loaded, emergence posts command 19, the dialog displays its three original paragraphs and both buttons, and OK allows the same visible Walret and tray visit to advance. The paired full-egg and Starter Kit controls stay quiet. The dialog's Help command opens the existing Help Contents reader above the warning. The original handler was checked from disk; an interactive comparison with the running Windows game remains open.

### Compared with Petz 5's renderer

`Petz 5.exe` names its functions, so each step can be set beside its Petz 5 counterpart. "Same design" means the same
steps on the same data.

| Step | Oddballz | Petz 5 | Relation |
| --- | --- | --- | --- |
| Body, legs, face, ears, feet | `1028:58d4`, `3ce9`, `5ea7`, `6554`, `6725` | `XBallzData::CatzExtendBody`, `CatzExtendLegLength`, `CatzExtendFace`, `CatzExtendEars`, `CatzEnlargeFeet` | The same ball lists, ball for ball (the cat's 67 balls), the same steps; Oddballz multiplies percentages in 16 bits (ears at 140% of a 300 difference give -235, Petz 5 420), adds the ball sizes for feet, and skips a percent of 100 itself (Petz 5's kernels leave that to their caller) |
| Head | `1028:6331` | `CatzEnlargeHead` | Same anchor (24) and factor; Oddballz takes `[Head Balls]`, Petz 5 body areas; Oddballz also scales the sizes |
| Projection | `1028:3ae8` | `ProjectBallz` `0x450cc0` | Same rule; Oddballz 16-bit, no ball-count guard |
| Moves | `1028:30f4`, `345c`, `36f6` | `MoveBallz` `0x450e70` | Different designs: Oddballz moves along the frame's own down, forward and sideways lines; Petz 5 by offsets turned with a reference ball |
| Pose | `1030:4e80` | `XBallz::GetCartesianCoordinates` `0x4564b0` | Same design, changed: 6-byte balls without their own turn, the head turned inside it, a lean of its own, the bounds widened by the request's margin, no radius forced to 1 |
| Radius changes | `1030:61a8` | `DoDynamicBallSizeMods` `0x457010` | Same role; Oddballz: eye growth, ten body areas, no radius below 0 |
| Ball order | `1030:7a46` | `XBallz::ZOrder` `0x458310` | Same role; Oddballz's order lasts between frames with a threshold of 4, and its shades are made there |
| Draw a frame | `1030:81fe` | `XBallz::DisplayBallzFrame` `0x459140` | Same design, changed: a 16-bit pen, each ball's lines in a list of four drawn when their balls are reached, textures by colour range, no paint balls |
| A ball | `1040:2b06` | `XDrawPort::XFillCircleEx` `0x467500` | Same role; the kinds of circle differ (Petz 5: normal, outline, emboss, rotated) |
| Lines | `1030:96ee`, `1040:3a80` | `XBallz::DoDrawLine` `0x45a570`, `XDrawPort::XDrawLine` `0x467780` | Same role, not compared step by step |
| Eyes | `1030:8d82` | `XBallz::DrawEyeball` `0x459ba0` | Same role, not compared step by step |

The comparison of the five shape changes was run: the Petz 5 port's `createNativeRawBodyLegs`, `createNativeRawFaceHead`
(face and head), `createNativeRawEarsFeet` and `createNativeRawBallModifiers` (projection) give the Oddballz port's
positions on 200 random frames each where no 16-bit product overflows ([tests](testing/tests.md#tests)). No Petz 5 module is used to
draw Oddballz and nothing of Petz 5 changed.

### Exact, chosen, not ported

"Exact" means as the program computes it, given the program as read, shown against a second writing of the
decompiled statements; no run of the original was compared, there is none.

| Part | Standing | Shown by |
| --- | --- | --- |
| The LNZ fields the drawing reads | As read from `1058:1513` (defaults of `1058:01ea`) | Made texts; Walret's LNZ from the tree |
| The frames | Exact bytes | Five animations against `server/oddballz/ballz.py` |
| The shape at load | Exact, 16-bit overflow included | Each change and the whole of `1028:0000` against the statements written out on the frame's bytes; all 11,158 frames of all thirteen creatures; five against the Petz 5 port |
| The pose | Exact; four entries of the turning tables rest on the x87 returning exactly ±1 | As before (145,054 poses) |
| Order and shades | Exact; the x87 worked out in whole numbers | Against the statements with exact fractions; every frame of Walret's `ODD1` |
| Balls, the span tables, the nose | Exact for the chosen fuzz seed | 2,500 balls of every size, fuzz and type, plain and textured, and the tables for three seeds, against the program's own pointer arithmetic on a 1024-wide surface; one ball per type pixel for pixel |
| Textures | Exact; the two tables are the program's 200 bytes | The tables' SHA-256 against the program's data; `HAIR10` read |
| Lines | Exact | 3,000 lines of every direction, length and width, plain and textured, against the program's pointer arithmetic |
| The frame, the pupils | Exact | 300 made creatures (lines before and after, eye widening, look offsets) and every frame of `ODD1` against the statements written out; Walret's frame 0 pinned |
| The stage | As read; where the creature goes in the sprite list inferred | Every stage against a second composition at five sizes and three resizes; the browser's canvas byte for byte |
| The fuzz jitter | Mounted play uses the sampled startup seed. Reference renders can replay that seed. | |
| The surface's orientation | Chosen: top-down, which WinG recommended on most displays; a profile of the player's display decided it (`DAT_6a9a`); bottom-up surfaces start circles from the bottom row and draw one row fewer | |
| The creature, its frame and place | Chosen: Walret, frame 0 of `ODD1`, the stage's middle | |

Milestone-4 boundaries (later component coverage is recorded under [M6](creature-behaviour.md#hatching-and-hands-milestone-6)): outline type -2 (`1040:15d0`), circle and
line render modes 1 and 2 (Windows drawing), the 16-colour display, whiskers (`1040:3033`), eyelids (the rest of
`1030:8d82`), shown added balls, the eyes' and head's swap and the tongue's order (they need jaw and chin key balls),
and the per-frame shape changes the scripts' fudgers switch on. Layered frames are milestone 5's
([layers](#layers-and-the-pose-cache)).

## It animates (milestone 5)

The creature in the playpen moves as its scripts move it: one update a timer message ([the timer](#the-timer)), in which the program's script
interpreter reads the creature's script library up to the next frame; the random numbers drawn as the program draws
them; actions chained through the program's transitions; each new script aligned on the frame drawn last; layered
animations laid on. Everything here is read from `ODDBALLZ.WAD` (`XPLAT\XSCRSPRT.CPP`, segments `1068` and `1070`;
`XPLAT\XSTACK.CPP`, `1088`; `XPLAT\XBALLZ.CPP`, `1030`) and ported to `web/oddballz/script.js` and `creature.js`. What
chooses the actions, the creature's brain, is milestone 7; one of its states stands in for it
([the brain's stand-in](#the-brains-stand-in)). The page runs the game on its main thread.

### The timer

- The program asks Windows for a 30 ms timer when it makes its windows (`11b0:18a3`). Each `WM_TIMER` (`11b0:36f1`,
  in the window procedure) is one update: `11b0:286e(0)` and `11a0:407e` mode 0 call each sprite's +0xf0 (the
  creature's, `10c0:25eb`: the pointer and holding), then the fixed objects' +0xf4 (the creature's, `10c0:28a9`: its
  timers, emotions and events, its global state machine and its own; the handler of its current state calls the
  interpreter once and reads its answer), then sort the sprites by depth (`1080:18ac`) and draw the stage
  (`1080:19f5`). The debug keys (ten updates a message; with a debug flag set, Shift and Ctrl skipping messages) are
  not ported.
- The port (`web/oddballz/app.js`): the page's animation frames count the time, and each update period that has passed
  runs one update and draws its stage, at most two a frame; time beyond that is dropped, as Windows posts one timer
  message for a timer that ran out more than once. The last stage drawn is shown. Every update's stage is drawn because
  the drawing keeps state from one frame to the next (the balls' order and shades, [order](#order-shade-and-the-frame)).
  Nothing is drawn ahead of its update and no pose between two updates: the original draws one pose an update.
- The update period is [Game Speed](#game-speed)'s: 54.925 ms by default, what the 30 ms timer gave on the Windows the
  program was made for. The 30 ms the program asks for runs the game 1.83 times
  as fast as the original ran on Windows 3.1 and 95.

### Game Speed

Beside the original, the port ran faster. The cause is the timer of
16-bit Windows, not the processor.

**What the program does** (read from `ODDBALLZ.WAD`; marks: *read* = in the decompiled program, *derived* = follows from
what was read, *general* = known behaviour of Windows, not checked on a running system, *estimated* = a guess).

- *Read.* The only pacing of the playpen is `SETTIMER(window, …, 0x1e, no callback)` at `11b0:18a3`: 30 ms. The main
  loop after it is a plain `GETMESSAGE` loop; one `WM_TIMER` is one update. `KILLTIMER` has no caller. The screen saver
  asks for 50 ms (`11c0:0c3f`, `11c0:1b2f`). The two `PEEKMESSAGE` loops (`11b0:402e`) take `WM_PAINT` only, around the
  switch to the whole screen. The interval is a constant in the call, not a value of the profile.
- *Read.* `GETTICKCOUNT` and `TIMEGETTIME` are never used to pace an update. They time sounds (`1018:1580` sets each
  queue's deadline from the sample's length; `1018:12d7` compares it), wait 100 ms after stopping the samples
  (`1018:0e56`), hold a message text for 20 ms at a time (`1090:012a`), and feed `1020:001d`, the clock of the sliders
  (milliseconds / 17).
- *Read earlier, not read again here.* The timer handler `11b0:36f1` has no test of the time: it returns without an
  update only for the three words listed under [No menu or dialog stops the playpen](page-and-dialogs.md#no-menu-or-dialog-stops-the-playpen).
  The window procedure's jump table is not in the decompiled text, so this rests on that earlier disassembly.
- *Derived.* The program therefore updates exactly as often as Windows delivers `WM_TIMER` for a 30 ms timer, or as
  often as one update and its drawing can finish, whichever is slower.

**What Windows gave it** (*general*: Petzold's *Programming Windows* describes both cases; nothing here was measured).

| System | Timer tick | A 30 ms timer gives | Updates a second |
|---|---|---|---|
| Windows 3.1, 95, 98, Me (16-bit USER; also Windows 3.1 inside DOSBox or a PC emulator) | 54.925 ms (1193182 Hz / 65536) | one message a tick: 54.925 ms | 18.2 |
| Windows NT, 2000, XP, 32-bit Windows 7 to 10 (the 16-bit subsystem), 15.6 ms tick | 15.625 ms | the second tick after: 31.25 ms | 32 |
| The same systems with a 10 ms tick (uniprocessor NT) | 10 ms | 30 ms | 33.3 |
| A 1 ms tick (another program raised the timer resolution; Wine and winevdm on a modern system are near this or the 15.6 ms row) | 1 ms | 30 ms | 33.3 |

On 16-bit USER an interval shorter than one tick cannot be delivered more often than the tick, and the timer is flagged
again at every tick, so the period is one tick (not two) unless an update takes longer than a tick; then it is the
update's own cost. *Estimated:* on the slowest machines the box names (a 486) the update and its drawing may have taken
longer than 55 ms; nothing here measures that, and no speed is offered for it.

**The gap.** The port ran at 30 ms, the speed of the fourth and third rows, which is also what the second row nearly
gives. The game was made in 1996 for Windows 3.1 and 95, the first row: there the same program runs at 54.925 ms. A
player who compares with the original on one of those systems (real, or emulated) sees the port 1.83 times as fast.
Which system that comparison was made with is not known; a comparison with the second row would show almost no gap, so the
report itself points at the first row.

**General Options > Game Speed** sets the interval between complete updates. The slider offers Pause, 0.5×, 1× (Normal), 1.5×, 2×, 2.5× and 3×. Divide the normal interval of 54.925 ms by the multiplier to get the interval at each running speed. Pause stops updates while the page is visible or hidden. Moving the slider to a running speed resumes play without catching up for time spent paused.

Oddballz applies the speed immediately and saves it in the browser preference `oddballz.game-speed`, which backups include. Cancel restores the speed the dialog opened with. Existing preferences for Normal, 2× and 3× still work. The browser scenarios and the image check can set a stored value of `timer` to run at the program's nominal 30 ms period. With no saved preference, the game starts at Normal.

Oddballz leaves the machine clock real at every speed. The sound queues' deadlines and the sliders' `1020:001d` continue to read real time. At Normal the ratio of real time to updates follows the documented Windows 95 timer behavior. The original executable was not timed. The mounted playpen test compares the random stream, canvas values and picture after the same number of updates at each running speed.

### Draw name tags on Oddballz

A port addition, the Oddballz side of Petz 5's
[Draw name tags on petz](../interface/README.md): the option comes from the PetzA add-on for the Petz games ("Draw name tags on
pets", off by default; see [PetzA feature review](../petz/original-game/petza-features.md#name-tags)). PetzA's own look was not read; the look
is the port's own: the name in white bold letters with a dark outline, no box, floating above the head.

**The option.** The Draw name tags on Oddballz box of Options > General Options, in its own Name Tags group, as Petz
5 has its box ([General Options](page-and-dialogs.md#general-options)); its control id is 61609, the port's number for
the option. A tick or untick applies at once and Cancel puts back what the window opened with. Off by default, kept
in Oddballz's preferences (`oddballz.name-tags`, written through `storage.js`, in the backup with the other
preferences) and applied at once: the playpen is told of the change and shows or hides the tag without waiting for an
update.

**The tag.** One, for the creature that is out, while the stage draws it: shown, not in its egg (state `inEgg`), and
with the lights off only when the dark still shows it (`+67`). Held or carried it keeps its tag. Its words are the
name Egg Info keeps for the egg that is out (`creatureProfiles.eggNames`); a creature the player has not named has no
tag. Its place is the top of the head key ball (`[Key Balls]` head, `model.keyBalls.head`) of the pose being drawn,
placed as `draw.js` places every ball (the rectangle's corner + the ball's position − the pose's bounds, up by the
ball's radius), with the tag's foot 4 pixels above it; the tag stays inside the playpen.

**How it is drawn.** By the module Petz 5 uses, `web/shared/browser-name-tags.js` (text measuring, outline, placement
above a point, keeping tags on the screen, stacking); `web/oddballz/name-tags.js` gives it Oddballz's one tag. The tag
is on a canvas of the page over the playpen's canvas, with the playpen's place and size and one pixel for each device
pixel, so the letters are sharp at any zoom; the pointer passes through it. The stage's pixels, the update, the random
stream and what is saved are untouched, and with the option off no canvas is made and a picture draws nothing more.
The tag is drawn again with each picture the playpen shows (one an update: Oddballz has no in-between frames, so the
tag moves exactly when the creature does) and only when it changed.

**Photos.** The Photo dialog has a Name tags box (both games', `web/shared/browser-photo-options.js`; unticked at
first, kept as `oddballz.petz-port.photo-name-tags`), beside Gallery where the template has Help: the row of
Background, Toyz and Transparent has no room left. Unticked, a photo is exactly the photo it was. Ticked, and
whatever the Options row says, the photo of a named creature is made taller at its top until the tag has its 19 pixels
above the head, and the tag is laid over the photo's colours by the same module: the preview and the kept file show
it, a pixel is either the photo's or the tag's, and a tag's pixel is not a clear pixel of a Transparent photo. The
egg's photo has no tag. The game's own drawing of the photo is the one it always made (the same draws, whisker clock
and random numbers), only on a taller picture.

**Limits.** Node tests cover the option, the menu row, the tag's point and conditions on a creature made by the
port's code, the photo with and without its tag, and the shared drawing; the playpen's own wiring (the tag drawn at a
picture shown) is pinned by reading `app.js`, not by a mounted run, and no browser run was made. A name
wider than a small photo is cut at the photo's right edge.

### The script library

**Which library.** A creature loads `\ptzfiles\odd\odd.scp` (`10c0:1408`, the script sprite's +0x68); the resource
lookup (`1020:14fc`) searches the egg's two modules first, then the libraries, for a resource `odd` of type `scp`.
Every egg's NAMETABLE names its SCP after the creature (`WA` for Walret) and only the retail library has one named
`ODD`; the eggs' libraries are edits of the retail one (56 of Walret's 1,043 actions differ), and the Starter Kit (the
base library and Walret) has no `ODD` at all, so there Walret can only have run on its own. The port runs the egg's
own library: inferred, not traced through the lookup.

**Loading** (`1068:2d9a`). The text must be "(c) 1996 PF. Magic, Inc.  Lets not talk about me."; then the header
(state count, start state, the "any" state, action count), the actions and the pool; every script must begin with
`startPos` ("###WARNING corruption"). One `rand() % 150` is the start of the random table's index (below). Then every
script of every action whose start or end is the "any" state is played (without transitions) and every word pushed
is read back with each `rand2` operand evaluated: a frame met there is "ERROR: Bad AUTO frame" and the action's
states become 0 (or 0x84 in a library of more than 0x85 states). Walret's library has 210 such actions and their
reading draws 976 random numbers; in the libraries of 102 and Skorch the pass meets a frame in one action each. Then
the transition table T (states by states): for each action whose start and end differ and whose transition flag is
set, in action order, `T[start][end]` is that action if it is still empty. Last the stacks are emptied and the
creature is in the library's start state with no action.

### Random numbers

- One stream, the C library's `rand()` (`1000:4913`), seeded from the clock at start-up (`11a0:052e`).
- The script sprite's setup (`1068:10d0`) fills a table of 150 numbers from it. A script variant chosen at random and
  a `rand2(lo, hi)` among a sequence's operands take the next table value (`1068:2755`, `1068:7629`: value % max(1, hi
  - lo + 1) + lo); the index starts where the load put it and goes from 149 back to 0.
- A `rand2` operand the interpreter reads calls `rand()` (`1088:04b4`): n = hi - lo + 1; n < 0 gives `rand() % -n +
  hi`, otherwise `rand() % max(n, 1) + lo`.
- A sound verb that plays draws one number to pick among its sounds (those of its operands that are not below 0) and
  one more for its pitch (`1070:3d8c`, `1068:85aa`); a queued one only the first. `lookAtRandomPt0` draws two (a point
  of the stage). The brain's stand-in draws one.
- In a hatchable playpen the span tables consume the first draws from the startup seed ([a ball](#a-ball)). The creature continues from the resulting state. A legacy shelf-only playpen starts directly from the sampled seed. Other original startup consumers before the creature appears remain unverified, so the original creature's exact position in the stream is still open.

### Playing an action

`1068:6fb0` (the script sprite's +0x94; action, variant or -1): the action goes first in a history of ten; the variant
(a table value modulo the action's script count); then the transitions to its start state (`1068:69ee`, `1068:68b4`):
none when the creature's planned state is that state, while the load's pass runs, or when either is the "any" state;
none either when either is the library's start state (the planned state is then the start state); otherwise
`1068:4ff4` looks in T for one action, then a chain of two, three, four, five, trying the states in order and taking
the first chain whose links meet ("###WARNING: no transition for %d to %d" when there is none), and each action of
the chain is played the same way first. Then the action's words are pushed onto the script stack (`1068:76a6`):
`actionStart1 <action>`, the script from `startPos`, `alignScripts0`, `actionDone0`. A `sequence2(a, b)` is pushed as
the frames a to b (either way), `sequenceToEnd1(a)` as a, a + 1, ... up to the last frame of its animation,
`sequenceToStart1(a)` down to the first (the frame's flags, [BDT](formats-and-bundle.md#bhd-and-bdt-version-11)); every other word as it
is. The planned state becomes the action's end state, unless that is the "any" state.

### The interpreter

`1070:0052`, once an update, reads the stack (an XStack: words, a read position, a top) up to a frame: a word below
30000 is a frame number of the whole animation set and goes into the BallState's word 0, which ends the update. The
verbs (jump table at `1070:3d0a`):

| Verbs | What they do |
| --- | --- |
| `actionStart1`, `actionDone0` | The action playing and the state the creature is in (the action's start, then its end, unless that is the "any" state) |
| `alignScripts0` | The next frame read only aligns the new script on the frame drawn last (below) and the reading goes on: a script's first frame after it is never drawn |
| `startLoop1 n`, `endLoop0`, `endLoopAlign0` | Loops, nested up to nine deep (a tenth calls `1090:15f2`; the port notes an error): n times, 0 skips to the matching end (operands skipped by the verb table's counts), 999 for ever; `endLoopAlign0` glues the default ball when it goes round |
| `playAction2 a n` | A call: the stack goes a level deeper (six levels), a is played n times, and when that level is empty the caller's reading goes on where it was |
| `playTransitionToAction1 a` | A deeper level with the transitions to a's start state |
| `playLayeredAction3 a n layer` | A layered action (below) |
| `glueScripts0`, `glueScriptsBall1 b` | This update's rectangle keeps the default glue ball (`[Default Glue Ball]`, Walret's 6), or ball b, in its place |
| `cueCode1 c`, `debugCode1 c` | A bit for the brain; a line in the debug log |
| `sound...` (17 verbs) | Recorded, not played (milestone 10), with the random numbers above |
| `lookAt...`, `lookFoward0` | The BallState's look mode (word 0x2f: 1, `lookAtUser0` 2) and eye widening (0x20: 0), through `1068:3c62`; `lookAtRandomPt0`'s point drawn; the head tracking that follows is not ported |
| Fudger, aim, swing, target, throw and `alignBallToPt` verbs | Their operands read and recorded; what they move is not ported |
| `interruptionsDisable0`, `interruptionsEnable0` | "verb %d not recognized": the interpreter has no case for them |

When the stack is empty at the top level the update answers that nothing is left to play, and `alignScripts0` is
pushed so that whatever is played next is aligned. So when everything played has run out, one update shows no new
frame (an action called by `playAction2` ending does not do that: the reading goes on in the caller's level).

### Frames, alignment and the sprite's rectangle

An animation is read and shaped ([the shape at load](#the-shape-at-load)) the first time one of its frames is needed;
its frames' facings go into the ballz's table. The sprite's rectangle is kept from update to update as the program
keeps it:

- **An aligned frame** (read while `alignScripts0` is pending, `1070:23a7`): the rectangle follows the pose's bounds
  (below) to the current state, the frame is stored, the change of facing from the frame drawn last (`1030:3942`, the
  angles of `1028:0280`; none when either is 9999) turns the pan when it is more than 6 either way, and the rectangle
  moves so that the default glue ball stays where it was on the stage (`1030:322f` with `1030:3aef`).
- **At the end of an update**: the rectangle keeps the glued ball in its place, when one was glued this update, or else
  moves by as much as the pose's left and top bounds moved from the state drawn last (`1030:30fa`; that state posed
  with the new turns); the X and Y offset fudgers add nothing while idle; a rectangle gone wholly past the stage's
  left edge is moved back until it touches that edge from outside, then likewise the top, right and bottom edges (so
  the creature can stay just out of sight); the state becomes the one drawn.
- The stage draws the creature at its rectangle's corner with the pose of its state.

When added-ball groups change without a new animation frame, the port refreshes
the pose and rectangle together. A marker growing above the body changes the
sprite's bounds while keeping the body's stage position. This is the
[group-geometry correction](bugs/original/added-ball-groups-reuse-stale-poses.md),
separate from an action's scripted movement or glue-ball alignment.

### Layers and the pose cache

A layered action (`1068:6cc2`) has a stack of its own among five, a repeat count (999 for ever) and a first frame
looked up ahead when it is pushed. At the end of each update each layer playing reads its stack to its next frame:
BallState words 0x41 + layer and 0x46 + layer hold its first frame and its frame (a `cueCode1` there sets a second
cue word; sound verbs draw their random numbers and are recorded; other verbs are skipped). An empty layer stack is
played again, with no new layer frame that update, until its count runs out; then its words are -1. The pose lays on
each layer whose frame is not its first (`1030:4b02`): every ball but those of `[Dont Layer Ballz]` moves by the layer
frame's position less the first frame's, and the size changes add up. The native pose cache (`1030:4e80`) keeps four
places, filled in turn and found by the first 0x3a words of the BallState. The layers' words are not part of that
key, so a pose asked for again with other layer frames is the one kept, as in the original. The port retains this
layer comparison and replacement order, but also requires the added-ball group geometry to match. A group changing
visibility or percentage invalidates geometry even when the BallState comparison words are unchanged. The
[bug page](bugs/original/added-ball-groups-reuse-stale-poses.md) distinguishes this correction from the native key.

### The brain's stand-in

Milestone 7 ports the creature's states. Until then the creature does what the end of one of them does, passTheTime
(`10e8:1925`, state 0x15): whenever nothing is left to play it plays action 941 if `rand() % 101` is below 10,
otherwise action 940. In Walret's library action 940 has 23 scripts, each a short routine of other actions
(`playAction2`) with looks about, loops and a few sounds; 941 has one, such a routine with a layered action. Both
belong to the "any" state, so neither needs a transition; the actions they call do. The state's other choices (going
to another state, the global state's changes, its event check) are the brain's.

### Exact, chosen, not ported (milestone 5)

"Exact" has milestone 4's meaning ([above](#exact-chosen-not-ported)): as the program computes it, given the program as
read, shown against a second writing of the decompiled statements; no run of the original was compared.

| Part | Standing | Shown by ([tests](testing/tests.md#tests)) |
| --- | --- | --- |
| The verb table | The program's (`DS:1412`: names and operand counts; targetSprite4's table count 3, read as 4) | Against the program's bytes where the unpacked program is at hand |
| Reading and loading a library, the "any" actions' pass, T | As read from `1068:2d9a` | Hand-made libraries; every library of the tree |
| The interpreter, playing, transitions, levels, loops, layers, the stack, the random numbers | Exact | 150 random libraries of every verb, 250 updates each; every script of the thirteen creatures and of the retail library, 40 updates each (22,288 scripts, 719,753 frames, 78,479 transition actions); hand-worked updates |
| The aligned frame, the rectangle, the facing's turn, the stage's edge | Native alignment, with a port correction for changed added-ball bounds | A second writing of `1030:30fa`, `322f`, `3aef`, `3942` and the end of `1070:0052` with its own pose cache, 1,500 updates of Walret at two stage sizes (112 aligned frames; Walret's idle glues no ball at the end of an update, so `322f` is met through the aligned frames only). Group-change verification is separate in the [bug page](bugs/original/added-ball-groups-reuse-stale-poses.md). |
| The layered frames, the pose cache | Native layering and four-slot replacement, with a port check for current added-ball geometry | `1030:4b02` written again on 200 made frames; the native comparison key and order. Group-change verification is separate in the [bug page](bugs/original/added-ball-groups-reuse-stale-poses.md). |
| The animation on the page | Exact as Node draws it | A browser at four window sizes, then seven moments on a desktop and four on a phone and three new window sizes: each canvas is Node's at the update count the page shows |
| Which library | Inferred: the egg's own | |
| The timer | One update a period of [Game Speed](#game-speed) (54.925 ms by default; the program asks Windows for 30 ms); the page's frames count it (at most two updates a frame) | |
| Where the random stream starts, the first frame and the place | Standalone reference rendering defaults to seed 1 and continues after the span tables, from frame 0 of `ODD1` at the stage's middle. Mounted play samples the startup clock. | |
| The brain | A stand-in: passTheTime's last choice | |
| Not ported at milestone 5; see M6 for current components | Fudgers (their output stays the identity they have while idle, which is all a creature shows until a fudger verb runs), head tracking, eyelids, aim, swing, targets, throws, `alignBallToPt`, attached sprites, the per-frame shape changes, sounds (milestone 10), the debug keys | |

## Bugs

- [Added-ball groups can reuse stale poses](bugs/original/added-ball-groups-reuse-stale-poses.md) (original game): the native cache key omits group geometry. The port refreshes changed marker geometry and its bounds together.
- [The compact Incubator tab could not close the tray](bugs/port/compact-incubator-tab.md) (port)
- [A moving compact Incubator could miss a click on its visible egg](bugs/port/compact-moving-egg-pickup.md) (port)
- [A narrower playpen stranded an idle hatchling](bugs/port/narrower-playpen-stranded-idle-hatchling.md) (port)
