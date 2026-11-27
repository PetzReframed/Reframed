# Rendering and anatomy

[Documentation](../../README.md) | [Engine](README.md)

How a pet is drawn: display conversion, the application palette, coat textures, and the experiments and adapters around ball drawing, frame presentation and clothing. Two further pages cover balls, lines and colour, and size and anatomy.

## Browser display conversion

When a 24-bit bitmap is copied to the screen, the WebAssembly converter accepts a signed row pitch. It can draw a clipped rectangle in display order even when the bitmap stores its bottom row first or adds padding at the end of each row. Both the SIMD and scalar builds converted three test rectangles with three calls from JavaScript, down from 45 row calls. The tests compared every output pixel with the JavaScript renderer in both row orders. This measures calls per rectangle. In-game frame timing on desktop and phones remains unmeasured for this change.

## Native application palette

The game renderer uses the Application-owned palette at `global662cd8`, its
4096-entry lookup at `global66560c` and color map at `global663388` through
`native-palette-state.js`. Application and display initialization load the
original EXE palette and apply the original system-color rules (`450320`).
Sprite rendering and bitmap conversion read those live owners. A breed texture's
embedded palette is source data; it does not replace the game's display palette.

The palette is the colour table of `XAbstractDraw::theirIdealBitmap` (`662cb0`,
the exported `tagBIGBITMAPHEADER`): a 40-byte `BITMAPINFOHEADER`, then the
256 `RGBQUAD`s of the game palette. `662cd8` is `662cb0 +0x28`, and the
palette ends at `6630d8`. `CreatePetzPalette` (`450320`) writes the palette
there. `InitPlatformScreenPort` (`43df30`) writes the header: `biSize` 40,
`biPlanes` 1, `biBitCount` 24, `BI_RGB`, `biClrUsed` 0. `InitPlatformPort`
(`43d970`) sets the width, height and bit count, then passes `662cb0` to
`CreateDIBSection`. An 8-bit DrawPort's DIB section therefore gets the game
palette as its colour table. The port keeps the same layout:
`browser-native-application.js` registers `global662cb0` as 1064 bytes of
static storage, and `global662cd8` is the heap view of its bytes
`+0x28..+0x428`, so every reader of either address sees the same memory (see
[Pet pictures](../interface/petz-photo.md#pet-pictures-and-the-mother-and-newborn-picture)).

The system colors come from `WINDOWS_SYSTEM_COLORS` in
`browser-palette-platform.js`: `GetSysColor(0..19)` as measured on Windows 11
with its default colors (the scheme kept since Windows XP; `COLOR_BACKGROUND`
is 0,78,152). On a truecolor display `XAbstractDraw::CreatePetzPalette`
(`450320`) writes them into palette entries 8, 9, 229-243, 246, 247 and 255.
Then, on every display depth, it writes `COLOR_HIGHLIGHT` into 243 and
`COLOR_MENU` into 231. Entry 243 is black in `palette.bmp`; the truecolor loop
writes `COLOR_BTNSHADOW` there first, and the unconditional store
(`0x450647..0x450664`) replaces it with `COLOR_HIGHLIGHT`, with the Windows 11
colours RGB `00 78 D7`, stored blue first as `D7 78 00 00`. The port gives the
same value. The original art
draws some of those entries. Index 9 (`COLOR_BACKGROUND`; black in
`palette.bmp`) appears in 37 SPR modules: 53,129 pixels across the balloons,
pillows, message bottles, treasure-box coins and gems, the Goldfish Bowl, the
Parrot Plush, treat boxes, Tumbleweedz, the Xmas Tree, 13 garments and the
South Seas Pirate Ship. 76 8-bit bitmaps (scene icons, the corner logos, coat
and garment textures) also use 8, 9, 229-231, 233 and 237-239.

Limit: the values are the measured Windows 11 defaults. A Windows player who
changed the desktop color (or another system color) sees that color in the
original; the page cannot read the player's own Windows colors, so it always
uses the defaults.

`tests/petz/native-system-color-sprite-palette.test.mjs` builds the palette through
the real platform and `native-palette-state.js` and compares it with the rule
written from `450320`. It then draws every flag-8 SPR frame of every toy,
garment, scene, breed and resource library (15,627 frames, 58,006,036 pixels)
through the real `43a970` blitter. It also converts all 239 8-bit bitmaps
through `439e90`. Each output is compared with an independent decode that maps
indices through the reference palette. The test also lists the items that
differed with the Edge CSS colors. Flag-32 sequences are modes 2 and 3 (direct
BGR) and do not read the palette.
`python -m tests.petz.check_browser_native_balloon_pixels --runtime main|worker`
makes one balloon of each color in the Family Room through the Pump's own
creation calls (DownloadInfo Load `463600`, InitToy `+2d8`, AddToCurrentArea
`4cdec0`) and places each one with SetHoldPoint (`4a82b0`). Balloons are not
Case toys. The check then compares every frame pixel and every shown pixel with
the original rule.

`python -m tests.petz.check_browser_native_sprite_palette --runtime main` and
`--runtime worker` verify the production bindings and a live Wood Cat Brush
frame in the Salon. An independent Python decoder compares all 690 encoded
bytes and all 1,050 rendered pixels, including transparency, with the original
SPR and Application palette. The same runs exercise Salon contents, shower
input and reentry. The texture heap regression also verifies all 16,384 original
Alley Cat HAIR6 indices, a shade variant and owner cleanup using the Application
palette. These are bounded comparisons, not visual signoff for every breed,
texture, scene or display mode. Original resources remain unchanged.

## Coat texture inspector

Open **http://127.0.0.1:8000/textures**, or use the playroom inspector link.
Choose any of the 32 breeds to compare its original indexed textures with
swatches for the palette colors used by its current adult body balls and paintball markings.
This page never reads or writes browser pet saves. Images preserve their source
resolution and use nearest-neighbor display. The current pet renderer is
unchanged: swatch decoding is not yet native animated surface placement.

The full asset importer writes **285 lossless RGB PNGs** (1,440,109 bytes)
from **30 distinct source bitmaps**, including their breed/color variants,
under `resources/petz/textures`. Its manifest records original container/resource,
language, source checksum, output checksum, palette checksum, shade-table
checksum, original dimensions, texture-list mode and ball color.
Matching PNGs are retained; missing or damaged derivatives are regenerated
with a warning. Supported input is bounded uncompressed 8-bit BMP/DIB,
including bottom-up/top-down rows and scanline padding. PNG conversion uses
only Python's standard library.

**Bunny texture 2, COTTONGREY** is missing from Petz 5 (referenced by adult
balls 81, 84, 87 and 89). The game path restores Petz 4's COTTONGREY beside the
unchanged module when the tree has its rows
(`resources/petz/breeds/bunnyz/restored-rows.json`); the inspector's PNG export still records
it as unavailable and shows the explicit notice.
The game's `manifest.json` records it, and the inspector
does not substitute COTTON or another guessed texture.
A direct image request returns HTTP 422. Other malformed/ambiguous resources
fail explicitly rather than yielding partial successful previews.

### Recovered texture color rules

`[Texture List]` values are not simple transparency flags:

- `1`: recolor texture coat pixels into the ball's palette family.
- `0`: keep the texture's palette families, but still apply its ball-shade map.
- `10..149` (the supplied breeds use `65` and `105`): recolor one selected
  source palette family while preserving other marking families.
- Ball colors outside `10..149` disable native ball texture drawing.

For an ordinary palette index, family/shade are
`divmod(index - 10, 10)`. The two original shade tables are deliberately
preserved as data, not approximated with RGB tinting or linear interpolation.
The final normal-circle palette-offset operation uses unsigned byte wrapping;
partial recoloring applies that offset only to intermediate indices below 10.
Output uses the same adult-breed palette as the current geometry renderer.
This does not yet establish parity with dynamically modified game palettes.

Native evidence from the supplied executable:

- `Linez::ParseTexture` (`0x46dfc0`), especially `0x46e0c2..0x46e0fc`:
  remap enable and optional source-family selection.
- `XTexture::SetRemap` (`0x492360`): ball family/shade selection.
- `XTexture::CreateRemap` (`0x492600`): the two shade-map branches;
  table data at `0x644d28` and `0x644d8c`, each 100 bytes.
- `XTexture::GetTextureOffset` (`0x458b50`) and
  `XDrawPort::XFillNormalCircle` (`0x4657c0`, pixel loops at
  `0x4658e3`, `0x465939`, `0x46597b`): final palette offset and byte semantics.
- `XBallz::SetBallTextureInfo` (`0x458740`): rejects ball colors outside
  `10..149`; animated texture orientation is a separate calculation.

Tests cover shade-map vectors, hue preservation, byte wrapping, malformed
bitmaps, row order/padding, language-override ambiguity, PNG chunk CRCs and
decoded RGB bytes for every saved swatch. Browser checks cover hidden-tab image
loading, missing-resource notices, failed-image clearing/retry and mobile width.
### Single-ball texture placement

The same inspector includes **Inspect placement** buttons for each loaded
swatch. Choose a swatch and adjust sampling diameter and the two accumulated
texture-angle channels. The left preview shows the sampled pixel window; the
right shows those same pixels clipped to a browser circle. Both are enlarged
with nearest-neighbor sampling. This is an interactive reconstruction of the
native texture-coordinate step, **not automatic textured pet animation**.
The browser circle boundary is deliberately not claimed as native rasterizer
coverage, and this preview applies no fuzz, outlines, shading or paintballs.

Recovered sampling rules for the supplied breeds' default 256-by-256 texture
tiles, with zero fuzz:

- Repeat the source bitmap at its original pixel size; do not stretch it to
  the ball's diameter.
- Center a diameter-`D` window at `trunc((256 - D) / 2)` on both axes.
- Add `trunc(angle * D / 128)` to each coordinate. Signed division truncates
  toward zero, including small negative movements.
- Wrap negative origins upward by the native repeat period, then wrap windows
  extending past pixel 256 downward. An exactly fitting window does not wrap.
- When a source dimension divides 256 with at least two repetitions, the
  native wrap period is `sourceSize * trunc(repetitions / 2)`. Otherwise its
  fallback period is 128. This reproduces the native rule rather than assuming
  every source has a power-of-two size.
- If either axis wraps, the native routine rewrites **both** angle channels as
  `trunc((wrappedOrigin - centeredOrigin) * 128 / D)`. This can requantize the
  other angle even when that other axis did not wrap.

The preview accepts diameters 1 through 128 and bounded signed integer angles;
unsupported sizes or malformed pixel data fail explicitly. Its sliders retain
the requested values, while the status shows the returned native angle state.
For example, diameter 63 and angles `(256, 3)` produce tile origin `(94, 97)`
and returned angles `(-4, 2)`. Selecting Tabby's STRIPE14 / ball color 65 was
checked in the browser against the corresponding original PNG texel.

Native evidence:

- `Linez::ParseTexture` defaults both tile dimensions to 256
  (`0x46e035..0x46e042`).
- `XTexture::XTiled::InitAndTile` (`0x4919a0`): bitmap repetition and wrap
  periods; horizontal/vertical period calculation at `0x491adf..0x491c26`.
- `XDrawPort::_initTextureDrawing` (`0x4643d0`): centered sampling origin,
  signed angle displacement, wrap order and final state rebasing
  (`0x46457f..0x4645a6`).
- `XBallz::SetBallTextureInfo` (`0x458740`) accumulates texture orientation
  changes before sampling. Its per-ball basis transformation also includes
  anatomical and actor transforms. The manual controls do not substitute
  camera yaw for that state.

Regression tests compare the bounded wrap arithmetic to an independent
loop-shaped transcription over 441 combinations, check exact RGBA source
sampling, negative truncation, both-channel rebasing, edge thresholds, source
immutability and invalid inputs. Existing renderer tests still verify unchanged
untextured output.

### Moving textured skeleton experiment

The coat inspector has a separate **Load textured skeleton** section.
Choose a breed and animation, then scrub original frames or **Play once**.
Playback uses 15 preview FPS and pauses in hidden tabs; it does not claim the
original game's scheduling. Toggle textures for a flat-color comparison.
The playroom renderer's default behavior and browser pet saves are unchanged.

`/api/texture-model/{breedId}?animation=N` returns aligned geometry and signed
rotation triples for all 67 base balls in one response, plus an `attachments`
object containing added-ball definitions and their connecting lines.
**Include breed details: ears and other added-ball attachments** is enabled
by default in the inspector, applying the recovered parent-relative rules
described below. Turning it off explicitly inspects the incomplete base
skeleton and displays a warning that ears and other details may be missing.
This UI default does not change the model helper's explicit opt-in API.

For example, the original Tabby definition builds its ear surfaces with
added balls 80..91 and 16 connecting lines rooted on base balls 8..11.
Those are breed geometry, not optional cosmetic decoration: omitting all
attachments leaves disconnected rounded ear tips. The separate **Apply ear
extension** option changes ear proportions; it does not restore missing
ear surfaces. Fresh/reloaded inspectors include the attachments without
reading or writing browser pet storage.
The same response includes ordered `projections` records (`anchor`, `target`,
`percent`) for the optional **Apply Project Ball geometry** experiment.
It also includes untouched `rawFrames` and ordered `moves` records (`target`,
`reference`, `offset`) for **Rotate Move offsets**. That option replaces the
prototype's fixed shifts before projection or attachment processing.
The `head` metadata supplies percentage/balance, species pivot, head membership,
BHD sizes and breed size offsets for **Apply head enlargement**. This opt-in
stage runs before Move and Project Ball; it is independent of the other toggles.
The `extensions` metadata supplies signed `body` and `face` coordinate offsets
for **Apply body/face extensions**. These run before head enlargement, not on
top of already moved or projected geometry.
The `legs` metadata supplies independent `front` and `hind` offsets for
**Apply static leg extension**, inserted between the body and face stages.
The `ears` metadata supplies a percentage for **Apply ear extension**.
The `feet` metadata supplies percentage/balance, hand/foot membership, BHD
sizes and breed size offsets for **Apply feet enlargement**. Both are opt-in:
the order is body, legs, face, head, ears, feet, Move, base Project Ball,
attachments, then added-endpoint Project Ball. No option resets earlier
anatomical output back to the raw frames.
The `sizing` metadata supplies original BHD sizes, breed offsets,
`drawSmallBalls`, `thinFat` rows (`ball`, `thin`, `fat`) and per-frame
`changes` records (`ball`, `delta`) for
**Apply native frame sizing**. Its default **Neutral** profile changes radii
and texture sampling per frame without altering coordinates.
The optional **Breed defaults** profile also applies `scales.points` and
`scales.balls` from `[Default Scales]`, after the geometry stages. Neither
profile touches playroom saves.
Each eligible visible base ball gets its original recolored PNG and an
independent orientation trace using the recovered sampler's state feedback.
All required images load before drawing; missing images or malformed data clear
the preview and report an error. Changing breed/animation/geometry options invalidates pending
loads, and a retry starts from clean state.

The legacy Canvas view uses scale 0.75 and rounded sampling diameters, bounded
to 128 pixels. The preview accepts at most 512 balls, 256 frames and 64 distinct textures;
all supplied base animations have at most 152 frames. Traces are precomputed,
but sampled RGBA surfaces are cached only for the current frame. Backward
scrubbing is deterministic. Textured circles omit the prototype's synthetic
gradient; lines remain flat colored.

The optional native ball-surface pass below replaces that ball coverage and
sampling path; it does not change the default playroom renderer.

This is an **incomplete rendering experiment**, not full native visual parity:
actor/head tracking, dynamic limb adjustments, growth, added-group morphing,
and dynamic palette effects remain unimplemented in this baseline path. Native flat/fuzzy
connecting lines and their inherited coats require the opt-in surface pass;
parent-clipped paintballs have a separate experimental opt-in below.
With the relevant options off, breed radii and unconditional moves use the prototype geometry decoder;
Canvas circle coverage, sizing and depth ordering remain approximate.
It uses the existing project-local source bundle and texture PNGs, with no
new import or original-installation access required.

### Native ball fills, fur and coat sampling

In `/textures`, enable **Apply native frame sizing**, then **Native ball fills
and fur/fuzz**, and load the skeleton. This opt-in ball-surface pass replaces
browser arcs and synthetic gradients with recovered circle scanlines and the
breed's original outline/material modes.
It works on visible base and added balls, in flat-color and textured views,
and uses blended added-ball fuzz when age anatomy is enabled. Whisker-tip
circles remain suppressed. An enabled eye/lid pass takes precedence and
retains its existing zero-fuzz, unoutlined behavior.

The implementation in `web/petz/ball-surface.js` reconstructs:

- Eight static lookup tables: zero fuzz plus seven fuzzy levels. Each contains
  8385 signed offsets, covering sizes 1..129 in triangular order.
- Exactly **58,695 raw random samples** during lookup creation, ordered by
  size, row, then fuzz level 1..7. Each is shifted right by two. A level's
  amplitude is `min(level, trunc((size + 1)/2) - 1)`; its row shift is
  `sample % (amplitude + 1) - trunc(amplitude/2)`. Even a zero amplitude
  consumes a sample. Odd amplitudes are not symmetric about zero.
- **Horizontal scanline shifts, not extra hair dots or blur.** Native fuzz
  retains each zero-fuzz row's width and shifts both ends by the same amount.
  Tables are reused without draws during animation, texture toggles or scrubbing.
- Signed fuzz clamping to 0..7, including supplied values -1 and 20.
  For supported integer radii 1..64, the rectangle extent is
  `min(2*radius, 128-fuzz)`, its circle lookup size is `extent-1`, and the
  texture sampling diameter is `size+fuzz`. Zero-radius balls are skipped.
- Original-resolution coat pixels, not stretched swatches. The existing
  orientation trace receives the fuzz-adjusted **native** diameter, independent
  of Canvas display scale. Sampling uses native bottom-up tile addressing,
  while output images are top-down RGBA. Flat fills use exact imported palette
  RGB values without the prototype's radial gradient.

`NativeFuzzLookup(nextRandom)` requires the existing synchronous raw-sample
contract (integers 0..32767). Provider errors propagate; already consumed
external samples cannot be rolled back. Lookup internals are private and
returned rows are frozen. `nativeBallSize` and `rasterNativeBall` reject
malformed sizing, colors and texture payloads. Padding retains shifted edge
pixels; the renderer does not clip these surfaces back into a browser circle.

`BaseTexturePreview(model, pixels, {fur: lookup})` requires native frame sizing
and valid original outline metadata. Highlight materials also require the
imported breed palette; supplied palettes contain 255 colors, not necessarily
256. The renderer does not pad missing palette entries or invent colors.
Only the current frame's flat/textured surfaces are cached. The texture-lab
control constructs one lookup using browser-generated raw samples and retains
it for that page's lifetime, including preview reloads. This is an explicit
preview random source, **not** a recovered game seed or global RNG schedule.
A fresh page can have a different fur pattern. Turning the option off restores
the previous renderer exactly; no browser pet saves or original assets change.

Native evidence, pinned to the supplied executable checksum:

- Static allocation and initialization: `0x46488f..0x464b7b`.
- Separate zero-fuzz width bytes: `0x464b07..0x464b11`.
- Raw draws and signed perturbations: `0x464b2b..0x464b5e`.
- Per-port signed row deltas: `0x464808..0x464834`.
- Fuzz clamp and combined extent cap: `0x46752d..0x4675f2`.
- Normal-circle width/offset selection: `0x465862..0x4658c8`.
- Fuzz-adjusted texture window: `0x464413..0x46441c`, using the existing
  orientation wrapping and final state rebasing.

`tests/petz/check_fur_browser.py` verifies controls, required sizing, texture
toggle/reload/scrub stability, exact opt-out, and original decoded coat pixels
on all 32 breeds. Bunny's unresolved COTTONGREY is still an explicit error:
that all-breed fixture alone excludes its added balls rather than substituting
a coat. Other breeds include their attachments. Native eye-pass compatibility,
unchanged models, raw draw counts and all renderer regressions are covered.
All eight supplied outline modes (`-3,-2,-1,0,1,2,3,4`) are exercised.
Each of the 32 breeds produces different pixels with its original materials
than with an explicit normal-fill-only copy.

**Still open:** full native viewport composition (circle admission and connecting-line
vertex clamping are reconstructed below),
dynamic palette effects, exact depth ordering and global
render/RNG scheduling. Normal fills and supplied outline/material modes are
implemented; the entire original renderer and live playroom coat pipeline
are not finished.

## Raw animation-driven texture experiment

The placement inspector also supports **Load raw rotation trace**. Choose a
texture-eligible base ball and an original species animation index, then scrub
the frame slider. This connects original rotation bytes to the recovered sampler
without using camera yaw as a substitute. Only base balls using the selected
texture (and, for recolored swatches, the selected color) are offered. Colors
outside 10 through 149 are excluded from this experiment.

The ten-byte BDT point record contains XYZ signed shorts followed by three
signed rotation bytes at offsets 6, 7 and 8, and one retained, uninterpreted
byte at offset 9. The frame header is still **not** labeled as rotation data.
The raw-orientation API validates the original BDT header and frame bounds and
returns those bytes directly from the imported resource.

Recovered math/state behavior:

- The native sine/cosine tables use 256 units per turn, coefficients scaled by
  256, and signed half-away-from-zero rounding.
- `RotateBallPoint` passes bytes 7, 8, 6 through XZ, XY and YZ rotation stages,
  respectively. Each stage uses an arithmetic right shift by eight, not division
  that truncates negative products toward zero.
- The previous and current 256-scale bases are compared using the previous
  basis transpose times the current basis. This matrix operation instead uses
  signed division by 256 that truncates toward zero.
- The resulting Z row supplies `atan2(x, z)` and `atan2(y, z)` increments.
  Degenerate-axis guards and signed rounding follow the original routine.
  The native vertical guard also checks the current first basis vector's Y.
- A new native ball object initializes its previous basis to identity and its
  accumulated angles to zero. The experiment starts each trace at that state.
  After each frame, sampler wrapping/rebasing feeds into the next frame.

Evidence: original BDT-to-runtime ten-byte copy at `0x456697..0x4566c6`;
`RotateBallPoint` at `0x456420`, axis stages at `0x456070`;
`InitMath` at `0x490590`, initialized pi constant at `0x490e10`;
texture basis/angle initialization at `0x453a6f..0x453ae7`;
relative matrix at `0x4589d0`; angle increments at `0x45880a..0x458961`.
The texture angle divisor is confirmed as 2*pi by initializer `0x453e30`,
reading the double at `0x5a9490`.

**Scope:** these are raw base-species rotations with actor/head adjustments
held neutral, a fixed sampling diameter and one sample per original frame.
The single-ball inspector excludes added balls (use the skeleton experiment).
Species-specific pose modifications, active head
tracking, actor rotations, original render scheduling and native circle/fuzz
rasterization are not reproduced. The playroom renderer is unchanged.
This is not a claim of exact coat placement on a fully simulated pet.

Trace construction is bounded to 4096 frames and precomputed from the initial
state, so scrubbing backward or forward is deterministic. Changing swatch,
breed, ball, animation, diameter or manual angles invalidates the old trace.
Failed loads clear the sampled pose and disable the scrubber; retry is explicit.
All source data remains in the project asset bundle; no new import is required.

Validation covers rotation-byte extraction across all 938 base animations,
signed byte seams, fixed-point rounding, relative rather than absolute updates,
identity initialization and wrap-state carry. In the browser, Tabby animation 1,
ball 0 starts at requested texture angles `(-16, 59)`, reaches `(-17, 64)` at
frame 8, and returns to `(-16, 59)` at frame 17; the sampled stripe pixels change
at frame 8. These are verified experiment outputs, not original-game captures.

## Circle-texture adapter reuse

`native-circle-texture.js` reuses immutable record adapters across circle
preparation calls. The private weak cache keys exact allocation identity,
byte offset, record length and pointer layout. Every lookup validates live
ownership and byte bounds; field and pointer reads still use current native
storage. New allocations and automatic frames have distinct identities.
Texture pixels, angles, callback results, locks and random choices are not cached.

A CPU profile of the 100-update persistence scenario
attributes 453 ms inclusive sampled time to this record-projection helper.
An isolated alternating benchmark of six 1,000-operation rounds
(`tests/petz/benchmark-native-circle-texture.mjs`, which accepts a baseline module URL) measures
110–182 ms before adapter reuse and 37–50 ms with reuse. All rounds produce
identical output and callback checksums, 7,934 callback calls and zero remaining
automatic storage.
A matched browser comparison also measures complete native updates. Four fresh
contexts run in before/after/after/before order from one source snapshot, with
20 warmup and 100 measured updates each. Each measured window includes 100
writable updates of the saved test male cat and 7,300 circle preparations. The controlled platform
clock advances 50 ms per native clock read; this is a repeatable comparison,
not a real-time playability test.

Warm-frame medians are 69.20/69.30 ms before and 68.90/66.65 ms after; p95 falls
from 111.1/110.0 ms to 101.4/100.0 ms. Each arm preserves every frame's pixels,
RNG count/hash, actor census, publications and final owners. The full 120 updates
produce 60,774 random draws (hash2470948103) and final pixel hash3365317495.
Sampled circle-preparation time falls from 458.1/487.6 ms to 315.9/303.7 ms.
This is a modest improvement for this controlled workload; playable frame time
remains an open requirement.
The runner is `tests/petz/compare_browser_circle_texture.py`; it snapshots all modules
and changes only the circle-texture module between variants. It exports the startup
catalog as the production application bundle and the page loads it through the
bundle's loader (`native-application-loader.js`), as
`tests/petz/check_browser_application_startup.py` does: the catalog as one JSON
response had grown to about 875 MB, more than a browser can read into one string.
It also serves the JSON modules of `web/content` (the interface catalog
`browser-i18n.js` imports with `{type:'json'}`); without them the fixture's whole
import graph failed to load.

The comparison no longer measures the drawing path. Its first arm drew 120
updates with the built cat out and moving (102 of its updates in the measured
window) without a single call of `native-circle-texture.js` `prepare`, the
function both arms change and count: the Ballz drawing kernel
(`native-ballz-draw-kernel.js`) prepares a textured circle's window (`4643d0`)
itself and enters `native-circle-texture.js` only when it cannot make its spans
(`registered`). The CPU profile of that arm has 142 samples in the kernel and
none in the circle-texture module. Until it is rebuilt around the kernel's
texture preparation, the runner stops at its workload check ("Measured workload
did not exercise circle-texture cache"), and the figures above, measured before
the kernel, cannot be repeated with it.

Regressions cover live byte writes, embedded offsets, replacement pointers,
separate scalar/pointer layouts, freed owners and native failure cleanup.
Existing filled-circle pixel and surface-circle behavior checks also pass.
The public two-pet baseline completes 31 updates per pet and exact save/reload
with this cache enabled, without gameplay network requests.

## Typed-array Ballz rasterization

The circle bodies (`native-filled-circle.js`, `native-thin-circle.js`,
`native-thick-circle.js`, `native-clipped-circle.js`,
`native-rotated-circle.js`), the line fill and outline in
`native-surface-line.js` and the whisker raster write pixels through
`native-palette-spans.js`. A flat span reads one palette entry and stores blue,
green and red into the destination `Uint8Array`. A texture span reads each index,
applies the shift (indices below 10 only in selective mode, otherwise every
index when the shift is nonzero), then copies that entry. Pixels are written in
the same left-to-right order as the native loops. A surface-line row in mode 0
still puts its left edge first and its right edge last, and rows of one or two
pixels are all left-edge color.

The loops between the checked accesses make no calls, so each primitive gets
its pixel, palette and texture bytes through the checked access once. Before,
each pixel made a palette-owner check and six DataView calls, and the whisker
raster also repeated the checked palette access for every pixel. A span takes the typed-array path only when
it lies inside every view and does not share a buffer with the destination.
Otherwise it runs the previous per-byte DataView loop, which fails at the same
byte after the same partial writes. Each primitive no longer re-projects the
surface for its virtual calls. The line keeps one projection per receiver for
the draw, and one texture-virtual adapter per factory. The pen angle view,
paint views, scanline vectors and whisker and rotated-circle surface records
use `nativePlainHeapRecord`. That helper reuses a projection only while its
pointer slots and shape are unchanged, and a pointer written from it gets the
same token as from a fresh projection. Table reads, texture lock and unlock
calls and random draws are unchanged.

Verification: `tests/petz/native-ballz-raster-differential.test.mjs` (see the
testing guide). The natural-mating observation hashes every published frame, and
all 600 per-update hashes and the goal/plan frequencies are identical before and
after. In the browser, the virtual-time startup gate gives the same final display
hash (1837185183) with and without the change, on one snapshot of the tree. A
four-arm browser comparison (before, after, after, before) also matches every
frame's pixels and random trace. Measured costs are in
[Ballz rasterization measurements](../performance/presentation.md#ballz-rasterization-measurements).

The circle bodies, circle texture preparation, surface line and Ballz line pen
also have a validated-span path: they check their surface, pen and automatic
storage once per call and then read and write those bytes directly, keeping
the per-access freed check and falling back to the code above whenever
validation fails. See [Ballz drawing spans](../performance/ballz-drawing.md#ballz-drawing-spans).

A local WASM prototype moved only the four line edges into separate scratch
memory. Whole-draw and failure-prefix parity passed, but its fixed component
screen failed the performance and baseline-stability gates. Guard checks,
private-frame buffer materialization and row copies were included. It was not
promoted, and no whole-game speedup is claimed
([experiment](../testing/performance-drawing.md#where-the-time-goes)).

<a id="indexed-texture-row-copies"></a>

A stock Pig walking pose has 28 active head balls. For a private Cartesian frame with no head rotation, the pose update skips 168 coordinate reads and 84 writes. With a turned head it reads the fixed neck pivot once, reducing coordinate reads from 168 to 87. The focused test compares the resulting coordinates with the checked renderer. Shared frame storage retains live pivot reads and writes. These counts measure pose work per update. Whole-room frame timing remains open.

When verifying an exact native endpoint, the pose worker copies the captured frame, points and state without interpolating those values back into the same positions. In a 96-ball regression this avoids 390 redundant word writes. The replica tests cover a full transfer, a partial subsequent transfer, native-pixel comparison and restoring the bitmap. Intermediate poses and externally owned, aliased or incomplete buffers retain the scalar path.

The pose worker compares each verification pixel in its private bitmap with the native frame, using the saved underlay for untouched pixels. A draw that only discovers dependencies also uses the private bitmap directly. Previously both operations packaged temporary BGR and mask planes. Each avoids four bytes per clipped pixel. Tests for both bitmap orientations count one pair of planes across verification, publication, learning and an intentional mismatch. Only the published pose carries the pair. A fresh worker replica also replays a recorded native checkpoint and detects a one-byte colour mismatch.

The stock adult Pig finger-line fixture draws four equal-width polygons from one body. The private renderer allocates one line pen for those four polygons; the checked renderer allocates four. When a host callback can retain a pen, the draw still supplies four distinct objects. The fixture checks raster parity and allocation counts. Household frame time was not measured in this check.

## Indexed and 24-bit texture row copies

The indexed DIB blit (`43a210`, `native-texture-drawing.js`) copies ordinary,
fully in-bounds, disjoint rows directly from their offsets. Rows of at most
48 bytes create no temporary array views; longer rows create one source view.
The prior path created a destination tail, source tail and source-copy view for
each row. View eligibility, bounds and absolute buffer ranges are checked on
every row. The copied width and source remain captured before the destination
lock; the row advance still reads the live DIB width afterwards.

Overlapping ranges, short views, custom view properties/subclasses and
SharedArrayBuffer-backed views retain the original helper path. Its forward DWORD-then-tail copy order,
partial writes before errors and retained pixel locks follow the original copy order. The 24-bit DIB drawer (`439e90`) uses the same guarded row copy for backdrops and nonindexed textures. For three 60-byte BGR rows with padding, the regression counted three temporary views, down from nine, and compared every destination byte including padding. Neither path retains a row buffer.

This path materializes a texture source. Existing texture locks can reuse cached
source/variant pixels and bypass it, so fewer temporary views here do not establish
a sustained drawing-speed or Pig FPS improvement. Pixel, view-count and lock
checks use small in-memory fixtures; no new browser or performance comparison is
claimed. See [indexed row checks](../testing/presentation.md#indexed-texture-row-copy-allocation).

## Copies within a bitmap and scaled shell artwork

An opaque SRCCOPY between overlapping rectangles of the same ordinary DIB uses in-place row moves. Row order preserves unread source pixels in either bitmap orientation. The 27 × 18 BGR test avoids a 1,458-byte temporary buffer and checks padding. A differential test compares results with staged copies across 4,000 seeded scenes. A delegated source read that fails still leaves the destination intact.

The native surface can also copy its 8-bit primary bitmap into a 24-bit secondary bitmap with the full 256-color palette. For ordinary disjoint buffers it writes each converted pixel into the destination directly. A full 1024 × 768 conversion would previously stage 2,359,296 bytes. The integration check updates a 64 × 4 rectangle in a 1024 × 768 surface, checks every palette index and verifies the untouched border. Partial palettes and delegated writes keep their staged behavior, including failures. Frame time on a physical device remains unmeasured.

The shell’s CPU StretchBlt computes the vertical source interval once per visible destination row. Scaling a 12 × 10 menu bitmap to 17 × 19 evaluates 19 vertical intervals instead of 323. Sixteen byte comparisons cover enlargement, shrinkage, clipping, opposite row orientations and overlap. These counts describe individual copies. Their effect on gameplay FPS remains unmeasured.

## Frame presentation and in-between frames

At 20 FPS the producer passes one shared empty pose plan to motion capture and skips the interpolation cost lookup. A three-publication test checks the plan identity, all three frame numbers and the return to interpolation budgeting at 60 FPS. The presenter also reuses its own end-of-task callback for publication accounting. Six window publications across three tasks preserve the per-window frame counts. At interpolated rates, motion capture also reads the display origin once per nonempty queue of layers. In the eight-rectangle exclusion test this reduces reads from 17 to one per axis, with the same published motion patch and movement. These tests measure repeated allocations. Browser frame times remain unmeasured.

Local Ballz interpolation creates its drawing service on the first rendered subframe and reuses it within that game. Each draw still reads the current actor, palette, destination and pose. In the local presentation regression, three subframes required one drawing-service construction instead of three. The test checks the output mask and restoration of pixels, game state and random state between draws. This measures construction count only.

For a moving pet, local interpolation can cover a larger rectangle than its current pose. The renderer compares the newly drawn BGR rows against its private before-image and reuses the consumed buffer for its output. Each eligible subframe avoids a second buffer of three bytes per pixel. Two 4 × 3 test subframes use two 36-byte buffers across both outputs, down from four. Equal-area renders retain separate output storage because their before-image is shared. The tests retain the first result across the second render and check restoration after a row read fails. A small row-copy comparison gave mixed timings across rectangle sizes. Live frame-rate impact remains unmeasured.

Native drawing writes a game-owned backing canvas for each window display. The
frame presenter shows it on the visible canvas at the next animation frame;
the visible pixels equal the backing. In worker mode, frames arrive as bitmaps.
Moving actors are composed at interpolated positions between updates from a
read-only capture of the back surface. The display ends each interval exactly
on the published frame. See
[Frame presenter](../performance/presentation.md#frame-presenter) for the presenter,
[worker runtime](worker-runtime.md#worker-runtime) and
[in-between frames](../performance/presentation.md#in-between-frames).

Motion capture retains mask, color and underlay buffers only for actors that
slide between frames. Static paint still updates the full per-pixel ownership
map, so foreground objects occlude moving actors. Pose exclusions retain the
original capture rectangle, and Case overlays keep the same movement metadata.
The initial underlay copy remains necessary to detect changed pixels; this is
not a change to native drawing, pose generation or simulation timing.

Worker frame messages transfer their independently owned motion base, ownership
map and moving-layer buffers instead of cloning them. Shared buffer identities
are transferred once. Live bitmap pixels, WASM scratch and retained pose arrays
are excluded. Delivery still rejects stale asynchronous snapshots before send.
See [motion capture ownership checks](../testing/performance-drawing.md#motion-capture-and-worker-buffer-ownership).

In a mixed worker pose header, a 128×128 native erase rectangle wholly outside the readback region previously cloned two 49,152-byte BGR planes. Its wire record uses one shared 3-byte backing for both planes. The fixture compared both visible pixels of a crossing pose against software composition and preserved the original planes when another slot showed even one column. On the GPU path, the intermediate atlas can still upload two 1×1 RGB entries. The viewport clips the erase quad, and the shader draws crossing ink outside the erase rectangle without sampling those entries. This GPU behavior was checked in source; hardware timing and readback for this case remain unmeasured.

### Pose drawing worker

With 40 or 60 presented frames and a page that sees four logical processors
or more, the in-between poses of Ballz pets are drawn by a separate worker
instead of the update's thread. It runs the same native Ballz drawing code on
copies of the pet's drawing storage, into a private bitmap, and the page
composes its poses with the same `composeBrowserFramePoses` (or the GPU
option) as before. A pose reaches the page by itself and is shown from the
animation frame after it arrived; the frame it belongs to is never held back.
A pet the worker cannot draw (one that holds a sprite, or the clip effect) is
drawn on the update's thread as before, and so are a pet whose pose from the
worker failed its self-check and every pet where the worker is not used. Clothes are part of the pet's own model, so a dressed pet is
drawn by the worker. The copies, the self-check against the native pixels and the
measurements are in
[Pose drawing worker](worker-runtime.md#pose-drawing-worker).

### GPU drawing option

General Options > Use GPU drawing (port addition) moves one part of
presentation to WebGL2: composing the in-between phases of a frame.
`web/petz/browser-frame-gpu.js` does it. The frame presenter asks it for each
phase and composes the phase itself, exactly as without the option, whenever
it answers that it did not draw.

**When it is on.** Where the browser draws WebGL2 on a GPU the option is on
by default and the player can switch it off. Where it does not, the option is
off, its check box is unticked and disabled (greyed), and the presenter
composes as it does without the option; no WebGL context is kept.
`web/petz/browser-gpu-detection.js` decides, once per page load:

- it asks for one 1 by 1 WebGL2 context with `failIfMajorPerformanceCaveat`,
  which a browser refuses when WebGL would run in software or cannot run;
- it reads the renderer name (`WEBGL_debug_renderer_info`, else `RENDERER`)
  and releases the context (`WEBGL_lose_context`). Nothing is drawn;
- a GPU is detected when the context exists, is not lost and names a
  renderer that is not a software rasterizer. Software names: SwiftShader,
  llvmpipe, lavapipe, softpipe, swrast, Microsoft Basic Render Driver and
  Basic Display Adapter (WARP), any name containing "software", GDI Generic.
  The backend's `software` flag uses the same list;
- no context, a lost context, an empty name or any exception means no GPU.
  The detection never throws.

The detection runs when a game start first reads the setting, not when the
page opens; with a stored "off" on the main-thread runtime it waits until
General Options is first opened. A key hidden by the deployment means no
setting and no detection. In headless Edge with software WebGL only, the
detection took 6 ms: that browser granted the context despite the caveat
request, and the name excluded it.

The choice has three stored states under `petz-port.gpu-drawing`: no key
(never chosen), `true` and `false`. Without a key the detection decides at
every visit, so a machine that gains or loses a GPU follows it. The default
is never written: the key is written when the check box changes what is in
use, and Cancel in General Options puts back what was stored, including no
key. Without a detected GPU a stored `true` is not used and stays stored. In
the worker runtime the page detects and stores; the worker's General Options
receives whether a GPU was detected and the stored state, and posts each new
stored state (`true`, `false`, or `null` for no key) to the page.

**What it takes over, and why only that.** The game's drawing stays as it is:
native code draws into software surfaces and blits them to the backing
canvases. On the page a published frame is one unscaled `drawImage` of a
bitmap, which the browser already does on the GPU where hardware acceleration
is on; the visible canvas has the backing's size, and phone or browser zoom
scales the element in the browser's compositor. The only per-pixel work the
presenter does itself is `composeBrowserFrameMotion` and
`composeBrowserFramePoses` for each phase, followed by `putImageData`. That is
what the option replaces. In two-pet 60 FPS profiles this
work took 7.5 and 25.5 ms of 6.4 s on the worker runtime's page thread, which
was 93 to 97% idle, so the option is not expected to change the game's speed.
The costs of in-between frames that do weigh on the game thread (capture
comparisons, each patch's `getImageData`, pose renders: 5.7 to 9.4% of its
busy time in those profiles) read or draw native software surfaces and are
not presentation work a GPU can take.

**How it draws.** One private WebGL2 canvas, never in the page, serves every
visible canvas; the visible canvases stay 2D canvases. A frame's buffers are
uploaded once, as integer textures: the motion patch's RGBA base and 16-bit
owner map, the moving layers' colour, underlay and mask packed in shelves,
and a table of the moving layers' depths; for poses their base and each
pet's published pixels, underlay, pose pixels and masks. A phase is one quad
for the base and then one quad per step, in the order of the JavaScript
loops: each moving layer's underlay where the layer is still topmost, back to
front, then each layer at `round(d * (1 - phase))` unless a static owner is
in front, front to back; for poses, per pet, the underlay where the published
pet shows, then the pose where the pet or its underlay shows. The shaders use
`texelFetch` and integer comparisons, with no filtering, blending, dithering
or antialiasing. The composed rectangle then replaces the same rectangle of
the visible canvas (`clearRect`, then `drawImage` of the WebGL canvas), as
`putImageData` does. The result is exact for display pixels that are opaque or
fully transparent, which is all that native blits and an unpainted display
produce. Frames are not buffered and no phase is delayed: the composition
runs in the same animation frame as before.

At 40 and 60 FPS, drawing a moving toy can overwrite part of a pet image already displayed on the CPU canvas. When the pet image is unchanged, the presenter restores the intersection with the toy upload. For two toys in one upload, that rectangle includes the gap between them. Pixel comparisons cover opposite corners, separated toys and the full redraw used for fractional coordinates. A worker reply can also replace a pet pose within the same displayed phase. When the replacement covers the old rectangle, the CPU presenter skips composing and uploading the same toy pixels a second time. If the pose rectangle moves and uncovers part of the toy, the presenter redraws the toy. Overlap checks use the integer destination pixels painted by Canvas. This also covers a fractional toy origin just outside the canvas that still touches a pet at column zero. A delayed local render belongs to one publication on one canvas. Invalidating that canvas retires its scheduled draws. A new capture of the same pet also supersedes the previous request. Tests queue two captures before the drawing timer fires and check that only the second frame receives the new pixels. A separate canvas keeps its own pending work.

When all local pets are outside the canvas, the producer checks the area between each pet’s previous and current positions before drawing intermediate poses. Two wholly offscreen pets at 60 FPS previously required four draws. They require none. A pet that crosses the screen is still drawn, even with its native rectangle offscreen. In a mixed 60 FPS frame with one visible pet between two wholly offscreen pets, each of the two intermediate phases draws only the visible pet. The fixture counted two native pose draws across both phases, down from six, and checked the composed pixel in both phases. The header retains all three erase records in native paint order. A missing movement envelope still requires a draw. All 12 local-plan checks passed. The worker path also omits the pose header when none of its bounds reach the canvas. With the pose worker active and a visible remote pet between two wholly offscreen local fallback pets, the producer also skips the fallback timer. At 60 FPS the fixture counted zero fallback draws and zero fallback packets, down from four of each. It retained all three erase records and the remote job key. The crossing and unknown-envelope controls still produced both phases for each local pet. All seven targeted checks passed. At 60 FPS with time for one local pet, a wholly offscreen pet leaves both intermediate draws available for the next visible pet. Crossing pets and pets with unknown movement bounds remain eligible. With two windows showing different crops of the same bitmap, each visible pet reaches its own window, and only the visible window receives the remote reply key. All 15 budget and display checks passed. Under a one-pet draw allowance the tests verify one intermediate phase at 40 FPS and two at 60 FPS. Replacing a pose owner reuses the active timing sample. A separate timer test checks that closing the last display cancels it and immediately reopening starts one fresh sample. Live frame time remains unmeasured. When a single worker reply supplies the displayed phase, software composition skips checking the erase rectangles of pets still waiting for that phase. These checks establish the reduction in draw calls, rectangle reads and pixels submitted to the canvas. Pig frame timing still needs measurement.

A surface dispatcher reuses its filled-circle renderer across material draws. The Golden Retriever nostril regression draws two layered balls, compares the resulting pixels and callback order, and verifies that the fallback creates one renderer across the sixteen calls. Installing a world-specific draw override still takes effect on the next draw.

During one Ballz body draw, the native renderer reuses a released private scratch frame for each circle material. Four filled, four thin and four thick circles used one frame per material instead of four, reducing allocations from 12 to 3 across the fixture. The frames are 36, 48 and 76 bytes respectively and start each draw fully zeroed. Two renderer checks passed, covering pixels and native state against the checked renderer, reentrant draws, exceptions, texture callbacks that retain a frame, and replacement allocators. Two browser startup checks also passed for the default and injected allocators. The effect on gameplay frame time remains unmeasured.

The native Ballz painter creates a pen record only when a visible projected paint row reaches the native circle draw. Hidden rows and a custom circle callback use the existing row storage. The private and shared row tests exercise four row visits across two draws and count one temporary pen record, previously four. Both compare rendered pixels, memory, callback order and random state with the reference renderer. The clipped circle rasterizer also returns a scalar pixel count for each scanline. Its starting offset belongs to the current circle call, including when a textured palette lookup draws another circle. Tests compare the nested render with the original checked renderer. Pig frame timing remains an open measurement.

After a visible paint, the frame presenter removes a single waiting callback directly. Four consecutive paints with one waiting callback each require no temporary callback arrays. A callback that requests another paint still runs its follow-up on the next animation frame.

When a motion layer rounds back to its published pixel position, the GPU can omit its erase pass if the following paint uses the same texture region and depth. With three overlapping moving layers, the 60 FPS regression submits six erase and paint quads at one-third of a tick and four at two-thirds. This measures submitted draws. GPU frame time on a device remains unmeasured.

**Fallback.** The canvas path is the reference and stays in place:

- no WebGL2 context: every phase is composed by the canvas path;
- the context is lost (`webglcontextlost`, or noticed before or after a
  draw): the phase in hand and the phases showing are composed by the canvas
  path. The event's default is prevented so the browser may restore the
  context; after `webglcontextrestored` the programs and textures are rebuilt,
  the start check runs again and GPU drawing resumes;
- a WebGL error, an exception or a failed picture check: the canvas path for
  the rest of the session (or until the option is switched off and on), and
  the context is released;
- a frame larger than the context's texture or viewport limits, or with
  buffers of unexpected sizes: the canvas path for that frame.

A start with the option on by default is the same start as one with a
stored "on": the backend draws to a visible canvas only after its start
check passed, so a context that cannot be created, fails the check, reports
an error or is lost leaves every phase, from the first, to the canvas path.
None of these shows the player an error or changes what is stored.

Visible canvases are never read back: a 2D canvas that is read twice loses
its acceleration in Chromium.

**Checks built in.** At start and after a restoration a built-in sample frame
(motion and poses, every branch of both compositions) is composed, read back
from the context and, after the copy, from a 2D canvas, and compared with the
canvas path's bytes. The first 32 real compositions are also read back from
the context and compared. A difference stops GPU drawing as above. WebGL
errors are read while those checks run and after every allocation, not on
every composition, because reading them waits for the GPU process.

**State.** `rateCounters().drawing` on the runtime is `null` while the option
is off, else `{backend, reason, renderer, software, motion, poses, checked,
fallbacks, draws, uploads, uploadBytes, copiedPixels}`: `backend` is `gpu` or
`canvas`, and `reason` is `unavailable`, `lost`, `check` or `error`. With the
FPS / TPS overlay on, the overlay adds `GPU on`, `GPU on (software renderer)`
or `GPU off:` and the reason. The software note needs a backend context
that names a software renderer although the detection found a GPU, which the
checks arrange with a stand-in for the detection's context.

**Work per update, both paths on the same frames.** Counts from
`tests/petz/check_browser_gpu_drawing.py`;
they depend on the frames and the code, not on the renderer:

| Frames | Compositions per update | Canvas path: bytes composed and put per update | Canvas path: JavaScript composition | GPU path: uploads per update | GPU path: bytes uploaded per update | GPU path: draw calls per composition | GPU path: pixels copied per composition |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Generated, 640 by 480, 120 updates | 3.81 | 533404 | 0.203 ms per composition, 0.774 ms per update | 13.97 | 409621 | 2.99 | 35016 |
| Recorded from the game (worker runtime, one pet and the cursor), 1020 by 718, 90 updates | 3.0 | 179621 | 0.39 ms per composition, 1.169 ms per update | 6.91 | 261067 | 2.33 | 14968 |

The canvas path composes and puts each phase's rectangle again; the GPU path
uploads a frame's buffers once and then draws and copies each phase. On the
recorded frames, which are mostly pose frames, the GPU path removes about
1.2 ms of JavaScript per update at 60 FPS and sends 45% more bytes, because
it uploads every phase's pose pixels where the canvas path puts only the
composed rectangle. The JavaScript composition time is CPU work measured in
headless Edge on a shared machine. No WebGL time is given: every check ran
Chromium's software renderer, whose speed says nothing about a GPU.

**Limits.** Pixel identity, the fallbacks and both runtimes were verified
with the software renderer only (see
[GPU drawing option](../testing/performance-drawing.md#gpu-drawing-option)). On a hardware GPU the
built-in checks run the same comparisons, so a driver that composes
differently is detected and the canvas path takes over; the speed on
hardware, and the copy from the WebGL canvas to an accelerated 2D canvas
beyond the start check's sample, have not been observed. One frame's buffers
stay uploaded at a time: two windows showing in-between frames at once upload
theirs alternately. Each update still reads its patch back from the backing
canvas (`getImageData`) for either path.

Limits of the detection:

- It answers whether WebGL2 runs on a GPU, not whether GPU drawing is
  faster there. A slow integrated GPU counts as a GPU; the player can untick
  the option.
- The software names are a list. A software rasterizer with another name,
  in a browser that also ignores `failIfMajorPerformanceCaveat`, would count
  as a GPU. Drawing would still be correct (the start check compares
  pictures); only its cost would differ.
- A browser that hides the renderer name (no `WEBGL_debug_renderer_info`
  and a generic `RENDERER`) is trusted on the caveat request alone. A
  virtual machine or remote session reports whatever its driver reports.
- It runs once per page load. A GPU lost during a session is handled by the
  fallback above; the check box follows at the next load.
- The "GPU detected" answer has not been observed on hardware: every check
  ran with software WebGL, where the real detection answers "no GPU", and
  the other branch used a stand-in for the detection's context
  ([GPU drawing option](../testing/performance-drawing.md#gpu-drawing-option)).

## Smaller savings in pet drawing and bitmap copies

Single savings in the native drawing path and in bitmap copies. Each item states what the code does, the condition
under which it does it, and the count its regression measures against the checked renderer (reads, calls,
allocations or bytes in a component test). Unless an item gives a timing, the effect on the frame rate of play
has not been measured. The savings in the presenters, the pose worker and the motion capture are in
[smaller savings in presentation and pose production](../performance/presentation.md#smaller-savings-in-presentation-and-pose-production).

### Pose geometry and draw order

- **Bounds over complete Cartesian storage.** When calculating bounds, complete private Cartesian storage is
  checked for capacity once; sparse or partially backed data keeps the per-ball validation. Capacity checks read
  the underlying storage through the native buffer getters, so a caller's custom getter cannot alter the omission
  mask during the check. Nine stock Pig walking poses take 603 visits to compute the extrema, without the 603
  validation visits that preceded them, and produce identical frame bytes and state words. The regression also
  checks a short point array with omitted trailing balls and the error if one of those missing points becomes
  visible. The browser's private Dog-based Pig frame allocates 512 Cartesian records, enough for the 67 base balls
  and 32 authored add-ball rows. A warm geometry cache hit already skips the whole bounds calculation: the 603
  visits cover the base geometry at nine cold poses, and how often a pose is cold in play is not measured.
- **Draw-order passes resume before the first swap.** On a private draw-order pass, the next pass resumes one pair
  before the first swap; pairs earlier than that still have the same operands. Comparisons continue across the
  full remaining suffix at positive tolerance. With a displaced ball near the end of a 67-ball Pig order, depth
  reads fall from 1,139 to 235 with identical ordering, shading and stack output. The draw-order checks include
  ties, separated swaps, changing tolerances and consecutive stock poses. Across the eight consecutive transitions
  in stock DOG0 packed frames 0–8, both versions make 67 reads per transition and no swap is needed. In walking
  action 17, eight authored transitions (DOG100 frames 3397–3405) take 8,742 depth reads against 10,184 (14.2%
  fewer). These base poses use the Dog walking script inherited by Pig; the measurement excludes room simulation,
  pose modifiers and presentation, and the saving depends on how the order changes between poses.
- **Draw-order storage.** The draw-order routine reuses the point-buffer view for eye ordering and the shading
  midpoint: four pet draws with live coordinates changed between them create no additional point-buffer view (24
  before), with order, inverse order, shading and errors compared against the checked renderer. Sorting reuses a
  2,088-byte inverse map across consecutive sorts: four sorts take one allocation. Each reuse clears the previous
  order, nested sorts use separate storage, and a caller-supplied allocator keeps its original contents and call
  sequence. The browser registers its default draw-order and SurfaceLine allocators after installing the general
  stack providers.
- **Pose cache.** On a Cartesian pose-cache hit, drawing writes the four signed bounds directly to the live
  object: two consecutive hits construct no 77-field input wrapper. Renderer overrides and cold calculations still
  receive the complete input object. On a miss, the renderer copies the 77 words of a private, disjoint pose in a
  single 308-byte transfer; tests compare the destination bytes and retained-pointer order and cover overlapping
  storage, shared storage and a fault partway through the forward copy.
- **Raw-frame blending.** Canonical disjoint raw-frame blending reuses its trig tables and scalar coordinates and
  keeps the checked fallback.
- **Record views of the draw stack.** The renderer creates four records of signed integer fields in its native
  draw stack. When the caller supplies no special field widths, these records share immutable empty field lists:
  a four-draw regression takes freshly allocated empty lists from 48 to zero and checks signed coordinates and the
  pen flag in guest memory. Explicitly supplied layouts keep their field types. The eight XColor words are
  initialized through their fixed native field names, which removes 32 hexadecimal field-name conversions across
  four warmed draws; the regression checks write order.
- **Held-pet draws.** Each record view keeps its first offset directly and allocates a Map on the second distinct
  offset: two held-pet draws allocate no Map for their temporary bounds and BallState records (four before). The
  regression compares the whole actor buffer and checks that both draws still receive fresh wrappers; further
  tests check earlier and later offsets, reentrant and failed bindings, and access after free.

### Balls, paint and eyelids

- **Attached sprites.** Each visible ball looks up its optional attached sprite in a vector. The draw kernel uses
  the vector it just checked to read the attachment, and reads the length again for the next ball because a
  sprite's drawing callback can update the vector. With five visible balls and one callback that enlarged the
  vector mid-draw, length reads fall from nine to five; pixels, attachment order and drawing state match the
  reference renderer.
- **Highlight material.** Golden Retriever nostrils use the original highlight material on balls 17 and 41.
  Rendering those two balls with eight palette layers apiece constructs one nested circle renderer (16 before).
  Tests compare pixels and native state with the checked path, including a drawing hook installed and removed
  between layers and a throwing hook.
- **PaintBall rows** pass the source row directly to the drawing kernel. The visible row resolves its native
  64-byte pen when a drawing hook needs it, and the hidden row makes no per-row callback. Private and shared row
  tests compare pixels, storage and the throwing-hook path against the checked renderer. The checked and the fast
  paint routines normalize the original three paint-direction components without allocating an array when the
  parent size changes; a seeded draw matches the former kernel's paint records and pixels.
- **Textured balls.** The renderer constructs a virtual dispatcher only on a fallback virtual call: two visible
  textured-ball draws with canonical texture receivers construct none (two before), with pixels, draw state and
  texture ownership compared. When rotating a textured Ballz pen with private, disjoint scratch buffers, the
  drawing code reads each of the nine current orientation coefficients three times instead of five (18 reads
  fewer per eligible rotation); checked cases cover signed arithmetic, output order and the fallback for mutable
  input.
- **The Pig's filled circles are textured.** The stock adult Pig uses texture slot 0 (`SWTR7.BMP`) for visible
  filled circles such as its ankle and ear. All 14 original rows that qualify for the untextured filled-circle
  shortcut are in the breed's omissions list, and the base-circle timing combines several drawing modes. A faster
  untextured filled circle would therefore miss these Pig draws.
- **Eyelids.** The eyelid renderer skips one unused orientation angle when the eye tilt lies at either extreme of
  the interpolation range: four half-closed, level eyes use 12 angle calculations instead of 16, with both
  rendered circle rectangles, rotation and closure checked. How many real pig eye draws take this branch is not
  known. Closed eyelids project both eyes' basis vectors into three reusable local vectors: the rotated-eye test
  counts no temporary array from averaging (two before). A separate regression uses different rotations for each
  eye, applies head rotation on one side only, and checks the signed angle and covered row count against
  independent projections; both fixtures keep the reference eyelid geometry.
- **Circle rows.** Wide solid grey circle rows on private, disjoint storage use a contiguous byte fill, and wide
  solid colour rows write four BGR pixels with three 32-bit stores instead of twelve byte stores. A reference
  circle exercises at least 300 pixels through this path; regression cases cover view offsets, palette changes,
  short tails and resized destinations, and a 24-pixel circle matches the native reference across the image and
  the retained drawing state. Shared or aliased storage and out-of-range writes keep the native per-channel
  behaviour. When drawing an eligible circle, the renderer reuses the private pen width and the clamped fuzz value:
  two test circles avoid six 32-bit reads and match the reference pixels, final drawing state and random state.
  Shared pens keep the original read order.
- **Paint rectangles and projected marks.** A whole-body draw reads 88 private paint rectangle coordinates (104
  before) with the same pixels and random state; shared paint storage keeps all 104 reads in native order. A
  visible projected mark keeps the extent it just wrote and does not read four rectangle coordinates again on
  private storage. A whole-body comparison checks the same pixels, memory contents and callback order against the
  checked implementation. Shared rows keep the four reads, and hidden marks return before placement.

### Lines

- **Finger strokes.** Within one body draw, four eligible stock Pig finger strokes use one 148-byte automatic
  buffer (four before), cleared before each reuse. Custom stack providers and polygons exposed to a callback keep
  independent buffers. For a stock Pig finger line, the rasterizer reads eight polygon coordinate words (16
  before) when the default allocator owns a private frame and the scan rows are private; shared and
  custom-provider paths keep the original read order. The regressions compare complete rendering state, scan
  bounds and pixels with the checked renderer and count the actual typed-array allocations. For a fully visible
  stock Pig finger line the default renderer skips writing eight unchanged corner coordinates after checking the
  clipping bounds: 24 corner writes in place of 32, with the output pixels compared with the checked renderer;
  partially clipped lines and custom frame storage take the full path. On the private line raster, consecutive
  polygon edges share the bounds read at their common corner: the diagonal fixture counts 304 reads (310 before).
- **Fuzzy lines.** A zero horizontal shift leaves both scan bounds untouched when the row buffers are private,
  complete and separate from the offset buffer: two stores fewer per unshifted row, with identical pixels and
  random-number consumption. Shared or truncated rows keep the original access order. On the stock adult Bunny's
  ankle segment (balls 32 to 0), a front-view draw from its first animation pose has zero shift on 11 of 32 rows,
  which avoids 22 stores. The stock adult Pig's 103 authored lines have no fuzz.
- **Equal-width lines** reuse the first endpoint's rounded perpendicular offsets at the second endpoint. On the
  stock adult Pig's finger segment (balls 9 and 11) the first animation pose needs two rounding calls instead of
  four; a tapered control still needs four. Both draws match the checked renderer's output.
- **Outline edges.** For complete sloped outline edges in separate, ordinary palette and destination buffers, the
  line renderer reads the three palette bytes once per edge, where the six-pixel regression made six single-pixel
  palette fill calls; it compares the full pixel output with the original line algorithm in both directions, and
  fuzzed and clipped line tests also compare random-number use. On ordinary, non-overlapping pixel and palette
  buffers a horizontal outline fills its entire edge in one call: one six-pixel Ballz line takes three fills for
  its interior and two outlines (13 before). A fully in-bounds vertical outline on independent pixel and palette
  buffers reads its BGR entry once for the whole edge; an eight-row padded-surface test compares both draw
  directions with the original implementation, including untouched neighbours and padding. Aliased and shared
  buffers keep per-pixel reads, and a short palette keeps the partial write preceding the error. These outline
  shortcuts do nothing for the saved adult sow: her 88 authored line rows comprise 51 in mode 0 and 37 in mode −1,
  and neither mode requests the optional outlines.
- **Solid rows and deferred set-up.** For complete solid line rows with a single palette colour, the renderer
  writes the row in one span; comparisons verify matching pixels and callback order, including shared buffers and
  partial writes to a short destination. It defers construction of its drawing record until the clipped line spans
  more than one point (an equivalence check covers the clipped-corner path, native frame release and the absence
  of a surface draw call) and of its scanline allocator until a row count grows (tests compare clipped lines,
  existing rows, and growth of regular and fuzz rows against the former renderer, including random draws and final
  bytes). The scanline code evaluates six function objects fewer per solid polygon and ten fewer per fuzzy polygon,
  in the record and in the span rasterizer; component tests compare the row contents across backing replacements
  at the start of edge drawing and fuzz application.
- **Scan bounds of horizontal and shallow edges.** For a private scanline, the line raster uses the two endpoints
  of a horizontal edge to update its bounds: a 50-pixel edge takes at least 48 fewer writes in each direction. For
  the tested private Ballz rows, shallow edges avoid at least 24 scanline stores and horizontal edges at least 48.
  The regression compares output pixels, native state and random draws against the checked raster. Shared scan
  storage keeps the intermediate writes. This did not settle the
  [slowdown reported with pigs](../../project/reported-bugs.md#severe-slowdown-reported-with-pigs-present).
- **Temporary records of a line.** Ordinary solid and textured lines make two temporary lookup maps fewer per line:
  four alternating draws match the reference pixels and texture lock order, and a further test changes the texture
  during a draw to check that each callback still receives the correct texture. A solid line rendered directly to
  its destination makes no map for its temporary native stack record; delegated polygon draws still construct that
  record with the original coordinates. On the canonical Ballz path the temporary line and polygon share an
  immutable live marker, two allocations fewer per line. Each frame still retires independently, and an escaping
  frame keeps its own heap lifetime. The body-level fuzzy line regression compares pixels, random draws and stack
  retirement with the checked renderer.
- **Not kept: a 64-bit fill for scanline initialization.** A 22-row experiment compared ordinary descending
  DataView stores with a guarded 64-bit fill. The fill took 3.97 to 9.83 times as long in four interleaved Node
  comparisons, so the renderer keeps the original stores. Forward and reversed edges match the reference pixels,
  and shared and overlapping storage keep the original write order.

### Sprites and filmstrips

- **Frame tables.** Named and indexed XSprite frame lookups reuse the byte view of a live native frame table. A
  regression alternates two tables, edits their coordinates and verifies each returned rectangle: twelve warm
  lookups construct no additional `DataView` (twelve before). The lookup still detects freed tables and truncated
  rows.
- **Filmstrip sprite draw.** The native filmstrip sprite draw omits an unused palette copy: two visible sprite
  draws copied 2,048 bytes into temporary buffers, and the encoded pixels already supply the blit colours. The
  checks cover pixel output, clipping, palette errors, and a custom palette callback that changes the selected
  sprite during the draw.
- **Filmstrip toys** reuse the texture drawing service within each world: four draws across two worlds create two
  services (four before). The toy dispatcher waits until a pet drawing operation needs its renderer: five
  filmstrip draws construct no unused pet renderer (five before). The checks cover nested draws, replacement
  texture callbacks and indexed sprite pixels.
- **Single-colour runs.** Long single-colour runs in animated sprites resolve the palette once before expanding the
  resulting BGR triple. The checked decoder and the fast path produce the same pixels in a fixture with 130 runs
  of 128 pixels; palette resolutions fall from 16,640 to 130 on private, disjoint buffers. Separate checks cover
  overlapping palettes, shared storage and the partial output from a truncated destination.
- **Animated toy sprites** reuse byte views for ordinary fixed frame tables and encoded pixels. A four-frame
  regression alternates between two descriptors and observes at most two view constructions across bounds and
  paint (twelve before), with the same reference pixels. Separate checks cover delegated byte offsets and width
  changes made by a callback during a draw.
- **Breed pictures on the Case.** Four Case redraws alternating a Bulldog and a Pig make six breed-catalog scans
  fewer. Each draw still chooses the current pet's skin frame or breed icon.

### Bitmap copies and the display

- **Full-width SRCCOPY.** A full-width SRCCOPY between separate packed memory bitmaps with the same row orientation
  transfers a contiguous band in one write: a six-row copy takes one write in place of six. Tests compare every
  byte of 8-bit and 24-bit surfaces in both orientations, including rows outside the destination band. Custom
  pixel accessors keep row-by-row callbacks.
- **Row staging.** Matching-format SRCCOPY copies stage complete clipped rows before writing the destination. This
  preserves two-axis overlap, top-down and bottom-up bitmap orientations, palette indices and untouched row
  padding; palette differences still use colour conversion. Surface-platform tests and native blit, export and
  rendering tests cover it. An alternating same-process benchmark of 100 copies of a 640 by 480 direct-colour
  bitmap takes 40–43 ms with row staging against 312–321 ms with pixel staging, with identical checksum 115193556.
  This measures the copy operation only. The 20-update start-up profile keeps image hash `3571351652` and 28,078
  colours, with no gameplay requests, automatic frames, display leases or stopped timers. Its warm-frame median is
  79.9 ms against 81.35 ms in the preceding profile, a difference within the run variation that establishes no
  frame-rate improvement; sampled self time in the copy routine falls from 98 to 25 ms.
- **Adoption dialog glyph blending.** The pledge and birth-dialog font renderer blends its black
  antialiased glyph mask into the owned canvas RGBA or DIB BGR bytes. Its 15-pixel accented-text
  fixture eliminates 30 temporary RGB arrays on a DIB. On a canvas it eliminates 45 arrays and 15
  typed-array views. The fixture checks every backing byte against the custom text-target path,
  including untouched scanline padding, alpha channels and clipped accent rows. Native display
  readback covers the control and four extra rows for first-line accents. For the fixture's
  104×44 control, that is at most 19,968 RGBA bytes each way before clipping at the display edge.
- **Display brush fills.** On a native canvas, FillRect clips the brush to the window after subtracting
  the DC origin, then reads and uploads just those pixels. A visible 8×8 rectangle on a 640×480
  display now transfers 256 RGBA bytes each way, down from 1,228,800 each way. The display copy
  fixture compares each filled row against the full-image custom-writer path and checks the upload
  coordinates and paint notification. The Profile Family Tree's horizontal and vertical LineTo
  strokes similarly read and upload their bounding box, including the wide pen caps. The fixture's
  widest clipped three-pixel stroke transfers 87×3×4 = 1,044 bytes each way on the same display.
  Each of the three pen widths is checked in both directions against full-image output.
  DrawTextA passes its origin-adjusted clipping rectangle to the same native display readback.
  An 8×8 visible label likewise transfers 256 bytes each way, with byte parity against the
  full-image path for centered glyphs over both transparent and opaque backgrounds.
  These counts measure transfer size rather than browser frame time.
- **Padded bitmap readback.** For 24-bit GetDIBits exports with matching storage order and
  row stride, one bulk copy transfers the requested rows into the private output before clearing its
  padding. A 26-line partial export from a 63-pixel-wide bitmap takes one source view instead of 26.
  The regression checks top-down and bottom-up bitmaps with nonzero source padding, and a sentinel
  after the exported bytes.
- **Indexed bitmap readback.** When GetDIBits exports a one-bit or eight-bit bitmap as 24-bit BGR, the
  browser adapter copies the three colour channels directly from the palette. Exporting 30 scanlines of
  a 63-pixel-wide bitmap creates zero three-byte views, down from 1,890. The fixture compares the bytes with
  a delegated pixel writer, including row padding and the untouched output tail.
- **Packed 24-bit scanlines.** Adoption bitmap import and postcard readback copy packed 24-bit scanlines as one
  range when the source and destination have the same row order and independent storage. Padded rows and reversed
  row order keep their row-wise handling. The browser surface suite and a 60-case Windows GDI readback comparison
  cover it.
- **A cropped camera shot.** With Include Background In Photos enabled, a cropped Petz camera shot reads the
  selected rectangle from the native canvas and composites overlapping windows in their display order, in the
  page and in the worker path. Custom canvas adapters keep their full-image readback.
- **Dirty rectangles to WebAssembly.** For a 32×32 dirty rectangle in a 640-pixel-wide 24-bit bitmap, the browser
  display adapter copies 3,072 source bytes into WebAssembly, where the upload spanned 59,616 bytes. Pixel
  comparisons cover scalar and SIMD WebAssembly, both row orientations and a padded stride. An 11×17 clipped
  update converts 187 contiguous pixels in one WebAssembly call instead of 17 calls of 11 pixels each, with the
  same pixels in the tested arrangements. Clipped uploads reserve temporary space for the covered rows and output:
  a sparse-update regression takes the observed reservation from 2,146,748 bytes to 84,256 and keeps an existing
  memory view attached. Separate regressions compare pixels when input or output already shares WebAssembly
  memory, including when both overlap.

### Frame publication bookkeeping

- **Scene collector.** The scene collector of an update reads actor pointers from its temporary vector directly
  when the heap uses its standard reader. In the four-actor check this avoids defining four JavaScript accessors
  on a vector that is freed in the same update. Custom readers still determine the published actors, including
  reordered and empty slots.
- **Dirty-region merging** allocates no default 84-byte scratch buffer on successful calls: in a regression with
  two overlapping rectangles, three allocations (one of them a recursive merge) fall to zero. Custom allocators
  still run at entry and a host exception keeps its diagnostic stack frame.

### Nested draws in a sow's drawing trace

A drawing trace of a saved sow contains 34 nested ScriptSprite draws beyond 400 actor publications. In every case
observer actor 11 drew observer actor 1. These are trace-local numbers: the trace did not record which family
members or ball slots they stand for, or whether the extra draws changed pixels. An opt-in drawing diagnostic can
attach a family identity, ball index and native dispatch site to a capture, and two component checks cover it. No
gameplay draw was suppressed on this evidence.

## The Salon's clothes closet

The clothes closet (`Sprite_CClo::Draw` `4e6e00`) draws no body of its own:
the wardrobe is part of the Salon backdrop. It draws each visible garment's
`AwayA` frame (plus the cell's row) centred in its cell, 10 pixels above the
cell bottom, clipped to the strip's `SizeA` rectangle, and both scroll buttons
at their pressed frame offset, each only where it meets the dirty rectangle
(see [The clothes closet](../world/salon-and-clothes-closet.md#the-clothes-closet)).

## Clothing on the pet

A worn garment changes the pet's own Ballz data; nothing draws it separately.
`PutOnAll` (`428b80`) appends the garment's textures to the root LnZ texture
vector (`+8cc`), binds each clothing row's `+c8` to the pet's Ballz and calls
the row's attach virtual:

- **Flat clothing** (`4275a0`, a sweater) takes over existing balls. For each
  part it saves, then replaces, the ball's color, outline color, fuzz, outline
  type and group, adds the part's size difference, points the ball's texture at
  the garment's slot (`+cc` plus the part's texture, or none when that slot is
  empty), sets the ball's byte in the clothing mask (`+18`) and replaces its
  paint rows with the part's. Garment lines whose two ends match an existing
  line replace it, and the line adjacency is rebuilt (`472e60`).
- **Added clothing** (`4286b0`, a hat or bow) inserts new balls and lines; the
  added-ball copier (`472880`) then clears any ball or paint texture whose slot
  is empty (`46e5e0`).

`ClothesAddBallzChanged` (`454570`) then reloads the clothes textures into the
Ballz per-ball texture vector (`+10dc`, `454120`), and the pen (`458740`) draws a
clothed ball from that vector like any coat texture. Taking the clothes off
(`428e40`, `427be0`) restores every saved value, clears the mask and sends the
same notice.

In the shared heap the Ballz pointer in `+c8` resolves to the Ballz allocation
itself, which carries its record fields; the flat body accepts that receiver.
The browser adoption check verifies, for a dressed pet, that each flat ball is
masked, textured from the garment's slots and backed by a Ballz texture. See
[the clothed breeds in the Adoption Center](../pets/adoption.md#clothed-breeds-in-the-adoption-center).

A garment put on in the Salon (`Clothing::AddTo` `429330`) goes through the
same attach body for its one row: its textures are appended to the root LnZ
texture vector and the row is bound and attached, then `PutOnNearestEmptySlot`
sends the change notice. Taking one off there (`ClothingInfo::TakeOff`
`426e20`) is `TakeOffAll`'s body for that row alone; it does not clear the
whole mask. The dressing check saw the saved test cat drawn in a red sweater
after the drop, with all seven of the sweater's balls masked and textured
(see [Dressing in the Salon](../testing/salon-and-clothing.md#dressing-in-the-salon)).

A `Sprite_Clot_More` garment (a hat, bow, beard or knife) off the pet is a 3D
toy: its InitToy (`4971c0`) loads the one-ball `Clothes` model (colour 244)
and puts the garment's dog version on it through `AddTo` and `PutOnAll`, so the
toy draws the garment's added balls and lines from its own Ballz like any
ToySprite3D. The model LnZ is not a pet's (its `+18` is 0), so the added
attachment anchors the first added ball on ball 0 with no offset. Taking an
added garment off a pet (`42a80a`) clears or cuts back its textures, detaches
its balls and lines and sends `ClothesAddBallzChanged`, as `TakeOff` does.

## Bugs

- [Green outlines on toys in Desktop mode](bugs/port/green-outlines-on-desktop-toys.md)
- [Sprite compression reads beyond the last source pixel](bugs/original/sprite-compression-reads-past-the-last-pixel.md) (original game): The sprite encoder reads one DWORD past an exactly sized bitmap.
- [Bitmap fills use pixel width as bit depth](bugs/original/bitmap-fills-use-width-as-bit-depth.md) (original game): The surface fill derives the bit depth from the rectangle's width.
- [Scaled bitmap rows disagree with their allocated stride](bugs/original/scaled-bitmap-rows-use-a-wrong-stride.md) (original game): The scaler and the allocator disagree on the row stride of a scaled bitmap.
- [The palette used the browser's CSS system colors](bugs/port/palette-used-the-browsers-css-system-colors.md) (port): Chromium's CSS system colors made ten palette entries wrong.
