# Rendering and anatomy

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Coat texture inspector

Open **http://127.0.0.1:8000/textures**, or use the playroom inspector link.
Choose any of the 32 breeds to compare its original indexed textures with
swatches for the palette colors used by its current adult body balls and paintball markings.
This page never reads or writes browser pet saves. Images preserve their source
resolution and use nearest-neighbor display. The current pet renderer is
unchanged: swatch decoding is not yet native animated surface placement.

The full asset importer now writes **285 lossless RGB PNGs** (1,440,109 bytes)
from **30 distinct source bitmaps**, including their breed/color variants,
under `assets/textures`. Its manifest records original container/resource,
language, source checksum, output checksum, palette checksum, shade-table
checksum, original dimensions, texture-list mode and ball color.
Matching PNGs are retained; missing or damaged derivatives are regenerated
with a warning. Supported input is bounded uncompressed 8-bit BMP/DIB,
including bottom-up/top-down rows and scanline padding. PNG conversion uses
only Python's standard library.

One original declaration is unresolved: **Bunny texture 2, COTTONGREY**,
referenced by adult balls 81, 84, 87 and 89. No matching bitmap was found among
the copied resource containers. The importer records this in
`assets/source/manifest.json`, and the inspector displays an explicit unavailable
resource notice instead of substituting COTTON or another guessed texture.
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

The same inspector now includes **Inspect placement** buttons for each loaded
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

The implementation in `web/ball-surface.js` reconstructs:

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

`tests/check_fur_browser.py` verifies controls, required sizing, texture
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

#### Native circle viewport admission

The [main backing port](game-runtime.md#native-main-backing-port-initialization) has a
128-pixel margin and translated origin. Its admission bounds must not be
replaced with the visible window rectangle or the fitted preview canvas.

The normal circle dispatcher does not crop a circle crossing its draw port.
After capping its rectangle by `128 - fuzz`, it requires the entire rectangle
to fit inside the translated port bounds. Equality at every edge is accepted;
crossing any edge returns false before material dispatch
(`0x4675fc..0x467638`). Bounds use the rectangle extent, not the occupied alpha
pixels, the smaller `extent - 1` row lookup or the padded fuzzy output image.

`rasterNativeBall` in [ball-surface.js](../web/ball-surface.js) now accepts an
optional `viewport: {left, top, right, bottom}` in native pixel units **relative
to the ball center**. Subtract the ball's center from the corresponding
translated port edges before passing them. These must be ordered signed-32-bit
integers; empty viewports reject positive-radius balls. An admitted ball returns
the existing, unchanged raster; a crossing or disjoint ball returns `null`.
Omitting the option (or passing `null`) preserves existing behavior.

For example, radius 4 with zero fuzz fits exactly inside
`{left: -4, top: -4, right: 4, bottom: 4}`. Raising `left` to -3 rejects the
whole ball rather than drawing its remaining pixels. Radius 64 with fuzz 7
is tested against its capped 121-pixel rectangle `[-60, 61]` on each axis,
not its original 128-pixel extent. Admission deliberately does not trim fuzzy
pixels that extend beyond that rectangle.

This is an **admission check, not a full viewport compositor**. A
non-null parent CircleRenderBlock bypasses the check and uses the separate
parent-clipped routine (`0x4675f5`, `0x467694`). The normal body caller checks
the circle result at `0x4596b3`: a rejection skips its subsequent paint and eye
dispatch, as well as root-owned whiskers (`0x45972c`). It still marks the
endpoint visited (`0x459731`) and processes after-ball connections (`0x459794`).
Parent-clipped raster APIs have not acquired an independent viewport gate.

**Prepared body integration (opt-in).** `BaseTexturePreview` accepts
`ballViewport: {left, top, right, bottom}` in the model's prepared native frame
coordinates, **not** the relative-to-center coordinates used by
`rasterNativeBall`, and not Canvas display coordinates. It snapshots the bounds
and prepares one admission result per ball/frame. Native ball surfaces,
signed-short geometry and a neutral camera are required; unapplied legacy
motion/glue timelines are rejected. Prepared actor rotations remain supported.
Omitting the option preserves existing behavior.

Rejected balls receive an explicit null surface, not a Canvas-circle fallback.
Their paint, iris/lid composition and root whiskers are skipped; endpoint-owned
connecting lines still run. An admitted eye keeps its parent-clipped iris even
if the standalone iris rectangle would cross the viewport. Parent coat traces
still advance before rejection. Paint texture offsets do **not** advance on
rejected-parent frames, unlike a back-facing marking on an admitted parent,
whose offsets still accumulate before geometry culling. All of this history is
prepared up front, so scrubbing and flat/textured toggles replay the same state.

The existing material requests and validation remain unchanged: viewport
admission does not prune resource requirements or hide missing/malformed coats.
Display placement, zoom and preview shadow are not cropped. Connecting lines
remain unchanged unless the independent `lineViewport` option below is supplied.
The texture-lab, saved-preview and playroom controls retain their defaults;
whisker admission uses a separate opt-in described under
[native whisker surfaces](#native-whisker-surfaces-and-endpoint-admission).
Complete draw-port lifecycle behavior remains open.

Synthetic tests cover all eight supported outline modes, flat and textured
surfaces, signed bounds, exact-edge admission, every rejection edge, malformed
inputs, extent capping, unchanged fuzz padding and immutable viewport inputs.
Read-only executable landmarks pin the gate, parent bypass and caller branch.
Body regressions cover explicit null surfaces, child/whisker suppression,
after-ball lines even when both endpoints are rejected, parent-clipped iris
bypass, immutable input bounds, invalid cameras/geometry, paint-offset freezing
and re-entry. Calico's 17 prepared actor/material frames exercise 624 rejected
circle rectangles, while a wide viewport preserves the original pixels exactly;
bounded frames also replay exactly in reverse order after texture toggles.

#### Native connecting-line layering

Connecting Linez are not separate objects at the average depth of their two
balls. That approximation made Calico's cheek-to-head connections paint flat
triangular wedges over its head; limb connections could show the same problem.
The shared renderer now follows the recovered endpoint schedule, in both the
legacy and native-surface views:

- Ordinary connections draw immediately before their first rendered endpoint.
  Both endpoint balls can therefore cover the connecting surface.
- Draw-after connections wait until both endpoint balls have rendered, then
  draw immediately after the second one.
- Each endpoint visits its connected rows in reverse definition order.
  A row draws only once, including depth ties and coincident endpoints.
- Hidden or zero-radius endpoints suppress their connection; collapsed balls
  no longer leave triangular connecting spans.

`[Draw Linez Before Ballz]` defaults to 1. Zero changes the default to
draw-after. The optional **tenth** Linez value overrides draw-after: `-1`
inherits the section default, zero means before, and other integers mean after.
The ninth value is a separate line-outline parameter, not the ordering flag.
The asset model exposes the resolved boolean as `drawAfter`, preserving the
original extra fields. Missing metadata in older explicit JavaScript models
uses the normal before-ball default; malformed supplied flags fail explicitly.

All 32 supplied breeds omit the global header. Jack Russell has four explicit
draw-after attachment lines, which remain intact. The browser regression checks
both base and attachment metadata and compares Calico's fully covered head
interior against a copy without its two cheek links: **zero changed pixels**,
with and without the native fur pass. Small Canvas/scanline boundary differences
are outside that opaque-interior comparison.

Checksum-pinned evidence: default/header binding at `0x46e9d8..0x46e9e6`
and `0x46ed82`/`0x640d58`; parser default and tenth-field override at
`0x4712d3..0x4712ec` and `0x472cfe..0x472d18`; before/after visits at
`0x45957d` and `0x459794`, around circle drawing and the endpoint-complete flag
at `0x459731`; reverse traversal, drawn-row flags and both-endpoints gating at
`0x458e62..0x458eeb`; nonpositive-radius rejection at `0x45a60f..0x45a62d`.

The opt-in flat/fuzzy line rasterizer below replaces Canvas coverage without
changing that endpoint schedule. The default ball-to-ball depth sort remains
an approximation; the separate prepared ordering option below uses the
recovered persistent state transition.

#### Stateful native ball ordering probes

[renderer.js](../web/renderer.js) exposes `createNativeDepthOrder(count)` and
`stepNativeDepthOrder(previous, frame)` for the ordering part of `0x458310`.
These helpers do not change the default inspector or playroom draw order.
They retain a complete 1..512-slot storage permutation with an explicit native
sorting prefix, including hidden, zero-size, iris and inactive interior
attachment slots; filtering belongs to the later draw pass.

The native array at `XBallz + 0x9a20` starts in identity order
(`0x453a5b`) and persists across calls. The draw dispatcher chooses threshold
zero when its reset flag is set, clears that flag, and otherwise supplies four
(`0x459319..0x459342`). The core sorter repeatedly scans adjacent pairs from
the beginning and swaps only when **next Z - current Z > threshold**.
Signed-short Z values are promoted before subtraction. Equal depths and
differences of exactly four preserve prior order; this is not a fresh stable
sort or a global four-unit comparison. For example, `[0, 3, 6]` can retain all
three slots at threshold four, even though its outer depths differ by six.
Removing a hidden middle slot before sorting would change that result.

Frame input requires `depths`, explicit `threshold` (0 or 4), `headBall`,
`eyeBalls` in native field order (`+0x8a0`, `+0x8a4`), and `mouthBalls` in
**jaw, chin, tongue1, tongue2** order. Optional `activeCount` selects the
sorting prefix; omitting it uses the entire permutation. Depths cover the
complete storage array, while nonnegative face keys must be inside the active
prefix. Keys accept signed negative sentinels:

- Any missing head, either eye, or jaw skips all face corrections
  (`0x4584dc`). This jaw prerequisite also applies to the eye repairs.
- The second eye field is repaired first, then the first. An eye swaps slots
  with the head only when its Z is strictly smaller **and** it currently
  precedes the head. Updated inverse positions feed the next repair.
- Mouth correction additionally requires both tongues and the chin, matching
  parser flags `+0x89d`/`+0x89e` (`0x48b054..0x48b0b6`).
  The native routine compares adjacent mouth-role positions in prefixes of
  length **1, then 2, then 3** (`0x458699..0x45870a`). This fixed schedule is
  deliberately not replaced with a complete sort: some initial permutations
  need another call to settle, even with unchanged depths.

The helpers return detached arrays and reject malformed permutations, sparse
inputs, out-of-range depths/keys and unsupported thresholds before mutation.
Synthetic tests cover all 512 slots, strict boundaries, signed extremes,
eye ordering/gates, the non-complete mouth schedule, immutable failure and
history-dependent replay. All 32 breeds / 704 prepared poses also exercise
the core sorter with explicit first-frame-zero/subsequent-four thresholds
and face corrections disabled. This is a **sort-only probe**, not proof of
the game's full reset schedule.

**Prepared draw-order integration (opt-in).** The texture-model exporter
provides `depthOrder.headBall` and `depthOrder.mouthBalls` from key slots
0 and 3/6/4/5. A partial breed key section resets omitted keys to negative
sentinels, rather than inheriting master values. Native eye-field order is
**right, left**, matching the first/second `[Eyes]` columns (`0x48b0c5`).
`prepareNativeDepthOrder(model)` in [texture-body.js](../web/texture-body.js)
uses those keys after complete geometry preparation and stores a detached
permutation for every frame in `nativeDepthOrder.frames`.

The inspector's **Prepared native draw order (reset-once probe)** is off by
default and requires breed details, native sizing/fur and rendered
eyelids/irises. Requiring the eye pass keeps iris drawing attached to its eye
parent instead of drawing an independently sorted iris ball. The timeline
starts from identity, uses threshold zero for frame zero, then four for each
following frame. Scrubbing, reloads and texture toggles replay that fixed
sequence; they do not feed display history back into the sort.

The prepared adapter records `nativeDepthOrder.activeCount`: all base slots,
through the last added slot with positive group activity **or a native head
flag** (`0x454796..0x4547d3`). It reuses the verified `headRotation.balls`
membership for those flags, including whisker-category fixups; missing or
malformed membership is rejected when inactive additions need classification.
The supported static-group probe treats group 0 as active, independently of
omission or zero radius. Inactive slots inside the prefix remain in the sort;
an ineligible trailing suffix remains in permutation storage but is not sorted.
All 32 imported breeds currently extend the prefix through their last
attachment, so this correction preserves their previous results.

All slots within that prefix participate in ordering. The draw pass then filters hidden,
nonpositive-radius and whisker-tip balls, and the separate iris slots.
Native inactive-addition, iris and nonpositive-radius checks occur **after**
the order lookup (`0x4593d5`, `0x459414`, `0x45946d`). Supported line
before/after visits, reverse per-endpoint traversal and parent paint/iris/lid
composition remain unchanged. Ordering requires a neutral camera and rejects
unapplied script motion/glue. Geometry must be prepared before the order;
color snapshots and prepared shading can coexist without changing the
required texture sources or dimensions.

Tests cover all **32 breeds / 704 complete order frames**, with **416 frames**
differing from sort-only timelines after face corrections. Exact synthetic
pixels demonstrate the effect of retaining a hidden intermediate slot,
frame replay, texture toggles, opt-out and draw filters. Real Calico tests
find **48 changed renders** across base, shaded and shaded-snapshot probes.
Inspector tests cover every displayed frame's exact opt-out, prerequisites,
reloads, combined options and stale-load cancellation.

This is an explicit **reset-once prepared schedule**, not live reset capture.
Native reset triggers during animation transitions, custom draw callbacks,
viewport clipping and global RNG scheduling remain outside this probe.
Uncheck ordering and load the skeleton to restore the previous depth sort.
No pet saves or playroom rendering are changed.

**Group-mask reset evidence.** Native cache words at `XBallz + 0x10c4/+0x10c8`
start at all bits set; the pending zero-threshold flag also starts set
(`0x453b72`). The added-group update builds two bitmasks from **activity > 0**,
compares both cached words and sets the pending flag only when these masks
change (`0x454804..0x45488e`). A positive-to-positive magnitude change alone
does not change those masks. The routine then commits both cached words.

When a changed group mask changes the usable prefix, native code swaps
out-of-prefix IDs with eligible IDs found in the stored tail
(`0x4548a3..0x4548d5`); it does **not** replace the order with identity.
The subsequent threshold-zero sort therefore still preserves depth ties
from its previous permutation. Two further reset writes are pinned at
`0x4d37c7` and `0x4d3a54` in rectangle/scale-related presentation paths.
These findings do not yet define a complete live event schedule.

**Explicit prefix transitions.** `stepNativeDepthOrder` now implements that
repair before a zero-threshold sort: for each out-of-prefix ID encountered
in the prefix, swap with the **first eligible ID in the stored tail**, restarting
the tail search for each displaced slot. This is neither stable filtering nor
identity initialization. For example, with equal depths, reducing
`[4, 2, 0, 5, 1, 3]` to `activeCount: 3` produces
`[1, 2, 0, 5, 4, 3]`; growing that stored state to five produces
`[1, 2, 0, 3, 4, 5]`. All six slots remain stored.

Four-threshold steps require an already valid prefix and reject misplaced
tail IDs rather than silently repairing them without a reset. Only prefix
depths participate in sorting; face corrections consume the repaired
positions. Callers explicitly supply count/reset transitions, including a
zero threshold when required by a group-mask change; the helper does not
capture group state or infer live reset triggers. The prepared adapter now
uses this full-storage transition instead of slicing off and reconstructing
the tail.

The inspector keeps its documented fixed-group, reset-once schedule.
Synthetic tests cover inactive tails, retained head-flag exceptions, inactive
interior slots, omitted/zero-radius active additions, exact swap outcomes,
shrink/grow replay through 512 stored slots, face ordering after repair,
immutable failure and invalid prefix metadata. All 704 existing prepared
frames and their rendering/UI probes remain unchanged. Live group scheduling
and reset-event capture remain separate work.

**Latched group-reset lifecycle.** The same renderer module now exposes:

- `createNativeDepthOrderState(baseBallCount, totalCount)`: identity storage,
  a base-only active prefix, 16 zeroed activity words, two cached masks set
  to `-1`, and a pending reset.
- `setNativeDepthOrderGroup(state, command)`: accepts `group`, raw signed
  `value`, boolean `force`, and the `addedGroups`/`headBalls` metadata.
  Returns `{state, updated}` after applying the native command guards and,
  when applicable, feeding the changed activity word into group observation.
- `updateNativeDepthOrderGroups(state, observation)`: accepts 16 signed
  `groupActivity` values, one `addedGroups` index per added slot, and the
  verified `headBalls` membership. It derives the active prefix and observes
  group signs. A changed mask repairs the prefix **without sorting depths**
  and latches the pending reset.
- `stepNativeDepthOrderState(state, frame)`: consumes explicit full-storage
  depths, head/eye/mouth keys and a boolean `forceReset`. It sorts with
  threshold zero if a reset is pending or forced, otherwise four, and clears
  the pending flag only after a successful draw-order transition.

Observation and drawing are separate on purpose. Turning a group off and
back on before drawing can restore the old masks but must **not** erase the
pending reset or undo the intermediate prefix swaps. Comparing only the
latest activity snapshot with the last drawn snapshot would lose this state.
Positive-to-positive magnitude changes do not request another reset.

The single-group setter at `0x4545e0` checks the **current** activity word
for exactly `-1` first (`0x4545f1`); this locks the slot even when `force` is
true. Other negative values are not that lock. Otherwise, an unchanged value
skips the update unless forced (`0x454601`). Skipped commands return detached
state with `updated: false`, preserving activity, masks, pending resets and
the permutation. Applied commands change only their selected raw activity
word before running the existing observation phase.

**Setter force is not draw-reset force.** Forcing an unchanged activity runs
the update, but only changed sign masks latch an ordering reset. In contrast,
the draw phase's explicit `forceReset` selects threshold zero. Tests
distinguish these cases, including initial uncommitted masks, locked slots,
sign changes, magnitude-only updates, writes to unused activity storage,
and failures/no-ops that retain independent arrays.

The probe is bounded to the **16 initialized activity slots** verified at
`0x453b60`/`0x481f90`, and rejects added-group indices outside `0..15`.
The declared group count is the highest added-group index plus one, or zero
without additions (`0x472912..0x472942`). Masking includes unused gaps below
that count but ignores activity storage above it. Both native cache words
remain represented; the supported 16-slot observations produce a zero second
word. These activity groups are separate from the 15 paint-color groups.

The prepared inspector now runs this lifecycle with one explicit forced
group-0 command (value 1 as a positive-sign probe, all other groups initially
zero), then ordinary draws.
It retains its existing first-zero/subsequent-four behavior. Tests cover
activity magnitude changes, sign transitions with unchanged prefix length,
multiple observations before drawing, forced resets, declared gaps, bit 15,
unused storage, detached arrays and errors that preserve pending state.

These APIs model **order-side command guards, activity observations and draw
consumption**, not the native setter's coordinate/radius recomputation or
live presentation-event capture. An `updated: true` command is not a newly
reconstructed pose: callers still supply matching geometry explicitly,
including for forced same-value updates. No automatic group animation or
reset inference is enabled in the inspector or playroom.

`setNativeAddedGroupGeometry(state, definitions, geometry, command)` in
`web/texture-body.js` now provides a separate transactional cache probe.
Definitions supply original signed32 `offset` triples, `sizeValue`,
`sizeReference` (null or a base-ball index), and `addGroup`. The explicit
starting cache has `offsets`, `diameters`, and `addedActivity` arrays, each
indexed by **added slot**, not by full-model ball ID. The command supplies
`group`, `value`, `force`, and verified `headBalls`; group assignments come
from the definitions. It returns `{state, geometry, updated}`.

The probe reuses the order-side guards and observation lifecycle above:

- Applied commands restore matching offsets from their original definitions
  before scaling, so repeated forced updates do not compound.
- The factor is `(value >>> 0) * .01`: native code zero-extends the raw word
  before conversion (`0x454613..0x454641`). Negative words remain negative
  for activity gating, despite their large unsigned geometry factor.
- Only definitions without a size reference overwrite the cached diameter
  (`0x454696..0x4546d5`). Referenced diameters and nonmatching geometry retain
  their explicit starting values.
- Every applied command refreshes **all** added activity-cache entries from
  the resulting activity table (`0x454796..0x4547a5`). Skipped/locked commands
  leave even deliberately stale caches unchanged, returning detached arrays.
- Offset and own-size scaling share the shade probe's signed, half-away-from-zero
  binary64 rounding. Invalid inputs or signed32 overflow reject the entire
  result without mutating definitions, previous caches or order state.

This is an explicit cache update, **not final radii or a reconstructed pose**.
Starting native cache initialization, downstream reference sizing, visibility,
pose preparation and live event schedules are not supplied automatically.
Binary64 tests do not establish equivalence for every native x87 precision or
control-word boundary; overflow is rejected rather than emulating unchecked
native conversion. The default preview remains unchanged.

Regression probes seed caches from definitions for all 32 imported breeds,
then apply 100%, 25%, 50%, 75%, zero and 100% activity: 192 updates across
923 added definitions. Diameter seeds use group-0 definition sizes and zero
for inactive groups; full activity restores group-0 original offsets and own sizes.
These are **definition-seeded probes**, not captured native caches. Synthetic
tests additionally cover reference preservation, stale-cache no-ops, locks,
unsigned negative activity, non-compounding updates and atomic overflow errors.

`stepNativeAddedPose(definitions, geometry, frame, projections = null)` consumes the offset and
activity caches as a separate added-position pass **before added-endpoint
Project Ball, head rotation and point scaling**. `frame` supplies `baseBallCount`, the lifecycle's
`activeCount`, and complete `points` (signed-short XYZ) and `rotations`
(three signed bytes) arrays. Base positions/rotations must already be prepared;
added rows are explicit previous scratch values, not guessed initialization.
Definitions supply earlier `parent` indices. The returned frame has detached
point and rotation arrays.

- The native loop visits only the added extent (`0x4566d4`, `0x456832`).
  Rows beyond that prefix retain their supplied positions and rotations.
- Visited activity `<= 0` writes **all three** XYZ components to `0x5000`
  but leaves rotation bytes untouched (`0x456718..0x45672e`).
- Positive activity copies the immediate parent's current record, rotates
  the **cached** offset, and adds it with signed-short wrapping
  (`0x456778..0x456810`). No second percentage scale is applied.
  Chained attachments inherit rotations rather than compounding them.
- Active children of inactive parents use the parent's sentinel position
  and retained rotation, as the native loop does. The older static attachment
  inspector still deliberately rejects this case.
- The shared raw-rotation kernel now has a separately validated signed32
  added-offset entry point. Existing raw-point bounds remain unchanged.
  Integer multiply/add wrapping and the arithmetic shift after each rotation
  stage are preserved.

Synthetic probes cover nonzero-group activation, inactive-parent chains,
short wrapping, wide offsets, shrink/grow transitions and stale rotations.
All **4,224 frames** across the six activity probes and 32 breeds match the
existing static attachment reference with equivalent offsets and activity.
An optional explicit projection-row array now applies the two Project Ball
passes around attachment construction; `null` retains the original opt-out.
This models the XYZ/rotation portion of native scratch records, not their
remaining fields. It does not apply diameter caches, final radii,
head transforms, point scales, draw visibility or live command scheduling.
The texture inspector and playroom do not automatically consume these probes.

`stepNativeFrameRadii(definitions, geometry, frame)` now consumes explicit
added `diameters` and `addedActivity` caches. Definitions supply nullable
base-ball `sizeReference` indices. The frame supplies:

- `baseBallCount`, `activeCount` and full-storage signed-short scratch `radii`.
- Signed32 `baseDiameters`, after any BHD enlargement but before breed/fatness
  offsets; full-storage signed32 `sizeOffsets`, already including those offsets.
- Signed32 fixed-point `scale` and boolean `drawSmallBalls`.
- Base-ball `changes` with signed-short deltas, and exactly two `eyeOffsets`
  rows `{ball, delta}` in native right/left order. Negative ball IDs disable
  an eye row; signed32 deltas contribute their low signed word.

The returned frame has detached radii. The ordered stages are:

1. Initialize base and eligible added radii using cached diameter plus size
   offset, fixed-point multiplication and small-ball correction. Inactive
   additions initially get zero.
2. Apply last-wins frame records from original diameter/offset caches, then
   sequential eye-size word additions.
3. Replace referenced added radii using the **cached own diameter** as a
   full-radius offset plus the still-unclamped base radius. This stage ignores
   the added ball's fatness offset **and activity sign**.
4. Clamp only the eligible prefix to 0..64. The stored tail remains untouched.

This explains why a visited inactive reference can finish with positive radius:
the native dispatcher still rejects its nonpositive activity separately.
Likewise, a forced percentage update preserves a reference's cached own-size
offset rather than rescaling its original definition. Neither cached radius
nor `activeCount` alone is a draw-visibility mask.

The static sizing adapter now shares this arithmetic, retaining its existing
fixed group-0 schedule and zero eye offsets. Validation covers **8,448 cached
radius frames**, six activity probes at fatness 50 and 75, all 32 breeds and
15 reference-sized additions. Synthetic cases cover inactive references,
pre-clamp inheritance, preserved cache values, dynamic record replacement,
eye-word overflow, fixed-point overflow, small-ball correction and untouched
tails. The default inspector/rendering regressions remain unchanged.

Native landmarks: inactive initial-radius gate `0x456b09..0x456b35`,
small-ball correction `0x456be6..0x456c07`, frame/eye updates
`0x45705a..0x4570dc`, cached reference replacement `0x457106..0x457143`,
and prefix-only final clamp `0x457145..0x457186`. Downstream pose transforms
and live command scheduling are still not supplied by this cache probe.

`prepareNativeAddedActivity(model, frames)` now attaches an explicit
`frameAddedActivity` timeline to **already prepared, fully sized geometry**.
Each dense row contains one signed32 cached activity word per added slot.
This is a rendering adapter, not an animation command or a geometry builder:
callers must supply corresponding points, rotations, radii and any head texture
transforms. Motion/glue timelines awaiting application are rejected.

Geometry exports retain the legacy `visible` field and now separately expose
boolean `omitted` flags for base and added balls. Group inactivity is not an
omission. The adapter requires these explicit flags, restores omission-only
visibility and copies activity rows without mutating its input. Thus a positive
nonzero group can render, while an omitted ball stays omitted. Base balls are
unaffected by the added-activity table.

Activity gates are shared across:

- Shared renderer bounds, ball filtering, endpoint-owned Linez and added
  whisker tips, including draws with explicit full permutations.
- Native frame bounds and shading input; a positive referenced radius does
  not make an inactive added ball visible.
- Body, line and paint coat requests, including coats first needed in a later
  frame. Never-active and omitted parts do not require their own coats.
- Native surfaces, painted markings and persistent texture history. Inactive
  body frames do not advance the stored orientation basis; inactive paint
  frames do not accumulate offsets. Reactivation and backward replay use the
  precomputed timeline rather than sampling again.

The renderer requires an explicit frame for multi-frame activity. All-hidden
bounds remain unsupported and fail explicitly. Omitted or zero-radius whisker
tips still supply coordinates when their activity is positive, preserving the
existing root-owned whisker behavior.

Prepare activity **before shading and prepared ordering**. Automatic
`prepareBodyModel` reruns and reset-once `prepareNativeDepthOrder` calls reject
activity-bearing models: neither can infer the required changing geometry or
latched command/reset history. Callers may provide explicit prepared orders;
no automatic live group command scheduling or new inspector control is enabled.

Tests cover nonzero-group activation, independent omissions, positive-radius
inactive references, body/line/paint/whisker filtering, first-frame inactivity,
texture-history retention, exact replay, and malformed timeline rejection.
Across the stock breeds, the unchanged group-0 schedule matches **704 native
bounds frames and all coat request sets**. Actual Calico checks preserve
**51 base/shaded/snapshot renders** and verify **eight inactive-group renders**
against explicitly hidden geometry. The default preview remains unchanged.

`prepareNativeGroupTimeline(model, input)` now composes these probes into a
transactional, explicitly supplied command timeline. Its model argument is a
complete material/attachment inventory with original added definitions,
omission flags and native head/eye/mouth metadata. The input supplies:

```javascript
{
  projections: false, // explicit boolean; true applies model.projections
  state,       // previous native depth-order lifecycle
  geometry,    // explicit previous offset/diameter/activity caches
  frames: [{
    commands: [{group, value, force}], // may be empty; applied in order
    pose: {points, rotations},        // full scratch arrays; base pose already prepared
    headRotation: [yaw, pitch, roll],
    pointScale,                      // uniform signed fixed-point factor
    sizing: {baseDiameters, sizeOffsets, radii, scale, drawSmallBalls, changes, eyeOffsets},
    forceReset                       // explicit draw reset, not setter force
  }]
}
```

It returns `{model, state, geometry}` only after the complete timeline succeeds.
The returned model contains prepared points, raw rotations, radii, activity,
head texture bases and full draw permutations. `nativeDepthOrder.activeCounts`
records each frame's eligible prefix; the existing single `activeCount` form
remains supported for static probes. `nativeGroupTimeline` records command
`updated` results, consumed sort thresholds and point/ball scale factors.
Stale scalar size/scale statistics are removed rather than reported for a
changing timeline.

Each frame applies its commands, optionally projects base points, constructs
added coordinates from the resulting caches, optionally projects added-endpoint
rows, rotates active head members around the neck, applies uniform point
scaling, computes radii and consumes the pending depth-order reset. Explicit
scratch inputs are required for **every** frame; native scratch allocation or
reuse is not inferred. Base anatomy and Move must already be reflected in the
input points and diameter/offset arrays. When projections are enabled, base
points must be supplied **before** the base projection pass to avoid applying
it twice. Actor rotations/translations are outside this bounded neutral-actor probe.

Multiple commands before a draw remain observable: off/on changes can return
to the same activity mask while retaining both a latched reset **and intermediate
permutation repairs**. An unchanged forced setter still does not itself force
a zero-threshold draw. Locked groups, non-compounding cache updates and
overflow rejection keep their existing semantics. Failure late in a timeline
does not mutate the supplied initial state, geometry or frame snapshots.

The composed scaling pass also retains a previously isolated native detail:
the inactive branch writes only X/Y sentinel locals, leaving the preceding
Z local in place before signed-short storage (`0x456b26..0x456b35`,
`0x456c29..0x456c2e`). With neutral actor transforms, inactive interior slots
therefore inherit the preceding visited depth, not an invented Z sentinel.
That depth remains relevant to persistent sorting even though the slot does
not draw. The old static preview deliberately retains its all-XYZ sentinel
approximation, so this new behavior does **not** silently alter default renders.

Head membership is additionally gated by positive added activity
(`0x4569c8..0x4569df`); the coordinate pass changes XYZ but preserves raw rotation
bytes. The timeline supplies matching head angles/membership to texture
preparation. Slots beyond the eligible prefix retain their explicit scratch
coordinates unless a projection row writes them; their radii remain untouched.

Project Ball uses the existing signed multiply/divide/short-storage kernel.
Rows with two base endpoints run first, in declaration order; all remaining
rows run after attachment construction. Children are **not rebuilt** after
their added parent is projected. Projection changes coordinates only, not
cached diameters, radii, raw rotation bytes or activity.

Unlike the conservative static inspector, the explicit timeline supports
inactive and trailing endpoints. The native second pass selects rows solely
by whether either endpoint is added (`0x456885..0x456896`), then addresses the
full stored point array without checking activity or eligible extent
(`0x45689c..0x4568cd`). Consequently, an inactive sentinel or an explicit
trailing scratch value can move an active base ball; a row can also overwrite
a trailing slot that later head/scale passes do not visit. Subsequent rows
observe those writes. These inputs are explicit, not guessed live scratch data.

Enabling projection requires a valid `model.projections` array, including an
explicit empty array for no rules. The model reports the applied base/added
row counts in `projectionStats`. Disabling projection removes stale counts
and preserves the prior timeline behavior. The static inspector's inactive
endpoint restriction is unchanged.

Verification includes locked/forced/skipped commands, magnitude changes,
between-draw off/on batches, varying prefixes, head/scale ordering, late failures
and rendering replay, plus inactive/tail projection endpoints, pass ordering,
no child rebuilding, integer overflow and malformed-row rejection.
Definition-seeded stock tests cover **1,408 composed frames across all 32 breeds**
with projection off/on, all **646 projection rows**, **14,080 inactive-depth
carries** and **34 actual Calico renders**, including changing head angles and
periodic off/on command batches.
The model can be passed to the shared renderer and then optionally shaded;
live command sources, actor transforms and an inspector control remain disabled.

#### Native flat and fuzzy connecting surfaces

The texture lab's native surface checkbox now enables both ball surfaces and
flat-color Linez surfaces. `web/line-surface.js` implements:

- Native integer widths: `trunc(imul(min(2*radius-1,127),percent)/100)`.
  Both subpixel widths suppress a line; otherwise each end is at least one
  pixel. Zero-radius or coincident endpoints also suppress the line.
- Four integer corners centered one native pixel up/left of each ball point.
  Perpendicular offsets use `(width-1)/(2*length)`, rounded to the nearest
  integer with half cases away from zero, not JavaScript's asymmetric rounding.
- Inclusive scanline spans from the native integer edge walk. All four edges
  run in reverse polygon order, with the original `error >= 0` tie rule.
  Opposite walks of a degenerate thin quadrilateral can cover both pixels
  at a tie; a generic one-pixel Canvas stroke is not equivalent.
- Fuzz levels clamped to 0..7, shifting both ends of each row equally.
  Unlike ball fuzz, the amplitude is **not reduced for narrow rows**.
  Bounds include the complete asymmetric `-floor(fuzz/2)..ceil(fuzz/2)` range.
- The ninth Linez field selects the outline material. `-2` chooses the
  native default: `-1` without side colors, otherwise `0`. Mode `-1` fills
  every row. Mode `0` replaces the first/last scanline pixels with side colors;
  rows at most two pixels wide use only the left color. Mode `1` fills the
  fuzzy rows, then overlays straight, **unfuzzed** left and right edges.
  Missing side colors use the fill color. This field is separate from the
  tenth-field draw-after flag.

`NativeLineFuzzLookup(nextRandom)` is separate from `NativeFuzzLookup`.
It starts with an empty row buffer. A larger requested height grows capacity
to `max(height,2*oldCapacity)`, even for zero fuzz. Each nonzero fuzz level
extends its own table to that capacity only when its existing prefix cannot
cover the requested height. New entries consume one explicit raw sample each:
`(raw >> 2) % (fuzz+1) - trunc(fuzz/2)`. Existing entries never change.
Zero fuzz consumes no samples. Provider errors propagate without publishing a
partially initialized table; external random draws cannot be undone.

`BaseTexturePreview(...,{lineFur: lookup})` requires native frame sizing.
Line buffers cache only the current frame, camera angle and texture-toggle
state; display scaling reuses them. The browser retains separate ball and line
lookups across preview reloads. Buffers are now prepared in the same
endpoint-owned sequence used to paint them, rather than definition order.
Preparation and painting share `modelDrawSequence` in
[renderer.js](../web/renderer.js): reverse connection traversal, before/after
dispatch, once-only ownership, prepared depth order (or projected depth in
the camera preview), activity and zero-radius filtering all stay aligned.
Separately composed irises and whisker tips do not visit their own connection
lists; after-lines waiting on those unvisited endpoints remain unprepared.
Rejected parent circles still visit their endpoints, so their eligible lines
continue to allocate and draw.

This corrects a shared-stream mismatch even when the old line pixels looked
plausible. A three-line fixture with heights 4, 9 and 6 and fuzz levels 1, 2
and 3 previously allocated in definition order, consuming 22 samples.
Native endpoint order visits the height-nine line first, establishing capacity
nine for all three fuzz tables and consuming **27 samples**. With CRT seed
one, the next raw value is **18716**, not **3902**; both checkpoints were
obtained independently from the system CRT. Camera/depth changes that
legitimately choose the other order retain the 22-sample result.
Tests exercise both orders, explicit native depth overriding projected depth,
unvisited iris/tip connections, rejected-circle endpoint visits, texture
toggle caching and exact replay.

This fixes allocation order among dispatched lines in one prepared draw.
The preview still does **not** reconstruct the game's shared multi-actor
allocation/RNG schedule, live interleaving with whisker/script consumers,
or original seed. Previously initialized lookup prefixes remain unchanged;
they are not regenerated when a preview changes order.
Old callers that supply only `fur` retain their existing Canvas lines.
Turning the UI option off restores both legacy surface paths exactly.

The bounded adapter accepts signed-16-bit integer endpoints, radii 0..64 and
integer nonnegative signed-32-bit percentages. It rejects overflowed squared
distances, surfaces over 2048 pixels per axis or 1,048,576 pixels total, and
unsupported line-outline modes. The preview quantizes projected coordinates
before native rasterization; actor projection remains approximate.
Invalid inputs fail explicitly, not by falling back to Canvas polygons.

The original-breed regression prepares **2,027 nonempty line surfaces across
32 breeds**, exercises all three supplied outline modes and finds changed
line pixels in all 32 breeds. Separate tests cover every octant, asymmetric
widths, tie pixels, thin fuzzy rows, lazy random counts, camera invalidation,
zero-size suppression and exact replay. Calico's head-interior no-leakage check
still passes with the new line pass.

Checksum-pinned evidence: endpoint sizes and integer percentages at
`0x45a691..0x45a758`; corners and symmetric rounding at
`0x46854c..0x468660` / `0x45b320`; inclusive bounds at `0x468134`;
edge walking and per-row extrema at `0x468256..0x468498`; separate lazy fuzz
tables at `0x46839a..0x468466`; flat outline dispatch and tiny-row behavior at
`0x468d42..0x468efd`; straight-edge overlays at `0x468f07..0x46924b`.

**Still open for lines:** dynamic palette effects and complete draw-port
lifecycle/global RNG scheduling. Opt-in native vertex clamping is described
below; without it, Canvas still clips the finished bitmap. Whiskers use a
separate thin-line path with optional native surfaces and endpoint admission.

#### Native connecting-line viewport clamping

The native line dispatcher clamps **each of its four integer vertices**
independently before rebuilding bounds. This is neither polygon-edge
intersection clipping nor cropping a finished bitmap. A wholly outside line
can become a horizontal or vertical edge strip; only collapse of all four
vertices to a single point suppresses the raster.

`nativeLineGeometry` and `rasterNativeLine` in
[line-surface.js](../web/line-surface.js) accept optional
`viewport: {left, top, right, bottom}` bounds in the same native pixel
coordinates as their endpoints. Right and bottom are exclusive. After clamping
fuzz to 0..7, the inclusive vertex limits are:

```text
minimum X = left + floor(fuzz / 2)
maximum X = right - ceil(fuzz / 2) - 1
minimum Y = top
maximum Y = bottom - 1
```

The horizontal margins reserve the full row-fuzz footprint. Bounds, texture
window centering, lazy fuzz allocation and straight outline overlays all use
the clamped vertices. Textured dimensions are checked afterward: clipping can
make an originally over-256-pixel line fit the native tile. Point collapse
consumes no fuzz samples. Flat/coated lines and all three outline modes use
the same geometry; no final alpha mask is added.

The bounded adapter requires ordered signed-32-bit integer edges, positive
height and width **greater than the clamped fuzz level**. Inverted or empty
fuzz-adjusted ranges fail explicitly, including on otherwise degenerate
geometry. Pathologically narrow native draw ports remain outside the supported
envelope. Omitting `viewport` or passing `null` preserves existing behavior.

`BaseTexturePreview(..., {lineViewport: bounds, lineFur: lookup})` snapshots
these bounds in prepared model coordinates, not Canvas display coordinates.
It requires native line surfaces, signed-short geometry, a neutral camera and
no unapplied legacy motion/glue. Every material frame's fuzz footprint is
validated up front. `ballViewport` and `lineViewport` are independent; pass
the same bounds to both for their combined behavior. Rejected ball endpoints
still own their connections, while a point-collapsed line has an explicit null
surface and never falls back to a Canvas polygon. Resource requirements are
not pruned. Default texture-lab, saved-preview and playroom controls are unchanged.

Synthetic checks cover exact corners and exclusive edges, off-port strips,
point collapse, odd/even fuzz margins, both random extremes, all outline modes,
bottom-up texture recentering, post-clamp tile limits, translated/wide viewport
parity, immutable inputs, invalid configurations, caches and replay. Calico's
17 material frames exercise **363 clamped connectors**, with changed line-only
pixels in **16 frames**. Wide viewports preserve exact pixels; separate and
combined ball/line bounds replay exactly after reverse scrubbing and texture
toggles. Existing circle checks still exercise 624 rejections.

Checksum-pinned evidence: translated fuzz-adjusted limits at
`0x468641..0x46868f`; four-vertex clamp loop at `0x468690..0x4686f3`;
post-clamp bounds call `0x4686f8 -> 0x4680e0`; point-collapse test at
`0x46815b..0x468171`; caller rejection at `0x4686fd`.
Whiskers use the separate endpoint-admission gate described below, not these
vertex clamps. Preview-shadow clipping, full draw-port ownership and shared
multi-actor RNG scheduling remain open; this is not full native viewport parity.

#### Native connecting-line coat sampling

The native surface option also samples inherited Linez coats when the texture
toggle is on. The geometry API preserves `textureBall`: `-1` fill selects the
start ball, `-2` selects the end ball, and an explicit palette color exports
`null`. Matching RGB values do not imply texture inheritance. Base and added
connections retain this metadata. Other negative fill selectors remain outside
the bounded asset adapter. Older models without `textureBall` keep flat lines.

Only an inherited endpoint with a texture and color index 10..149 supplies a
coat. `bodyTextureRequests(model,{lineCoats:true})` includes these sources even
when the endpoint does not have a ball-circle texture trace. The preview fails
explicitly on missing or malformed required pixels; it does not substitute a
flat fill. Existing swatches already contain the native shade-table and byte
remapping, which the line loops share with normal circles. They must not be
remapped again.

Each connector samples the center of the repeated **256-by-256** native tile,
using its entire fuzzy bounding rectangle:
`x=trunc((256-width)/2)`, `y=trunc((256-height)/2)`. Source texels retain their
original resolution, bottom-up tile orientation and repeat period. This is a
rectangular crop, not the ball's square/rotated placement; endpoint rotation
does not move the line coat. The adapter rejects windows exceeding the tile
rather than stretching them. Native code logs and skips such oversized lines.

Mode `0` keeps side colors, uses only the left color for rows of width 1..2,
and samples the interior at its actual X coordinate. It does **not** inherit
the ball mode-zero one-texel displacement. Mode `1` overlays the existing
straight, unfuzzed sides after the textured fill. Flat/textured toggles rebuild
line pixels without regenerating fuzz, and replay returns identical pixels.

Tests cover odd/even crops, non-dividing 3-by-5 repeat images, the full
256-pixel width, fuzzy thin rows, both outline paths, source selection,
line-only coat requests, missing sources, and cache invalidation. The all-breed
browser regression checks **1,914 coated connectors across all 32 breeds**,
including every eligible connector's sampling window and **164,615 unoutlined
connector texels** compared directly with the selected source swatches. Calico's
head-interior no-leakage check remains unchanged and passing.

Checksum-pinned evidence: inherited endpoint selection at `0x45a823`;
texture/color eligibility and shared `XTexture::SetRemap` at
`0x45a8b0..0x45a8c7`; window-size guards at `0x46877d..0x4687da`;
centered rectangular crop at `0x46894f..0x46899f`; mode-zero interior source
offset at `0x468a25`; bottom-up row progression at `0x468d0f..0x468d2f`.
Dynamic palette/lighting state and special actor color overrides remain
outside this preview. Opt-in connecting-line viewport clamping above recenters
the same sampling window after modifying the vertices.

#### Native definition palette aliases

The shared importer applies the native LNZ initialization aliases
`0 -> 244`, `255 -> 245`, `8 -> 248`, and `9 -> 7` to base-ball and added-ball
fills/outlines and all three explicit connecting-line colors. Ball and explicit
line `colorIndex` values contain the initialized native index, matching their
RGB colors. Line selectors `-1`/`-2` still inherit their start/end ball, and
absent outline/edge sentinel `-1` stays absent. Already initialized saved
indices are unchanged. Invalid source indices and missing resolved palette
entries fail explicitly, rather than falling back to an unrelated color.

This reuses the definition aliases already used for eyelids and paintballs.
Paintball numeric source fields remain raw for their existing marking adapter.
The later runtime circle aliases (`255 -> 244`, `0 -> 245`, `8 -> 7`,
`9 -> 248`) are a distinct stage; runtime color snapshots are not passed
through the definition conversion.

Read-only, checksum-pinned native evidence covers the added-ball fill/outline
blocks at `0x470cbb`/`0x470cf3`, base-ball blocks at `0x471543`/`0x471583`,
and the line initializer's three alias blocks at `0x472d18`, `0x472d47`,
and `0x472d76` (called through `0x4712ec -> 0x472a80`).

All **32 stock breeds contain 840 raw-zero added-ball outline fields**.
The correction changes **488 outline RGB fields across 19 breeds** from
white to native black; the other 13 palettes already have black at index zero.
It intentionally improves default previews as well as seeded preparation.
The 128-output regression checks both the corrected digest and exact recovery
of the old digest by restoring only those outline fields, preserving all
other geometry, materials, age metadata, and output shapes.

Regressions cover all 256 source palette entries on balls and lines,
sentinels, endpoint inheritance, invalid inputs, and missing palette entries.
The actual HTTP-to-native-renderer path checks Calico balls 77/78 in two
frames: **four surfaces and exactly 28 outline pixels** change from white to
black, with identical dimensions, coverage, and every other pixel.
The stored-seed Scottie/Calico models now match all base/added outline colors
in the private Chip/Jester saved appearances; the originals remain unchanged.
This is a palette-initialization correction, not complete saved-appearance
regeneration, inheritance, or full engine parity.

#### Paintball definitions and native placement

Paintball pixel drawing is available through the experimental **Native clipped
paintball markings** checkbox in the texture inspector, off by default, and is
enabled by default for playable saved individuals and their appearance preview. It
requires native frame sizing and the native ball-surface pass. The geometry API preserves
all **483 supplied paintball definitions across 30 of the 32 breeds**, rather
than discarding them. Base-only texture models retain base-parent markings;
added-parent markings live in `attachments.paintballs` and are merged without
renumbering when attachments are enabled.

`paintball_specs` decodes the parent, size percentage, raw XYZ direction,
numeric fill/outline colors, fuzz, outline mode, color-group binding, texture
index and optional projection flag. The flag defaults to true; explicit zero
disables it and other signed integers enable it. Definition-time palette aliases
resolve `0 -> 244`, `255 -> 245`, `8 -> 248`, `9 -> 7`, while the source indices
remain available. Outline modes `-1`, `-3`, `-4` clear the parsed edge color.
Color-group bindings are preserved, **not dynamically resolved**.

The bounded `nativePaintballGeometry` helper recovers:

- Parent circle extent minus one as the sizing input; parents below four
  lookup pixels suppress markings.
- Integer percentage division and a placement radius of `trunc(parentSize/2)`.
  Direction normalization precedes component rounding, with half cases away
  from zero. Raw parent rotations precede optional head rotations, then actor
  yaw uses the native fixed-point XZ rotation before projection/culling.
- Default projection: nonnegative Z is culled, and diameter is scaled by
  `min(radius,-z)/radius`, with integer truncation. Results at most one pixel
  across are suppressed.
- Projection disabled: size is retained. Positive-Z offsets move to the rim
  using `(radius+z)/sqrt(x*x+y*y)`; a rear pole without any XY direction is
  suppressed. This is not a generic projected ellipse.
- An extent of `diameter+1`, centered with integer truncation. Returned bounds
  are local to the parent circle, before paint-circle fuzz clamping and
  parent-mask clipping; they are **candidates**, not visible pixel coverage.

`preparePaintballFrames(model)` uses native per-frame radii, parent fuzz caps,
raw rotations, head membership and aligned `motionFrames` yaw, retaining source row order and null entries
for suppressed candidates. Hidden parents do not produce candidates. This
read-only preparation helper accepts actor yaw from -128 through 128 and does
not execute a renderer or consume random samples. Its optional second argument
is the preview-camera angle in degrees: a separate floating-point XZ transform
with rounded pixel offsets, not a native camera-parity claim. The adapter accepts at most 512 markings,
512 parent balls, 256 frames and integer percentages 0..100. Malformed, sparse,
out-of-range and unsupported data fails explicitly.

Native drawing requires more than stamping the existing ball raster:
`PaintBallInfo::DrawIt` passes the **parent CircleRenderBlock** into the clipped
circle path. Parent outline insets and both circles' fuzzy row spans constrain
the result. Textured paintballs also retain their own angle offsets and add
parent texture offsets before clipping/placement.

`rasterNativePaintball` implements that clipped path, not a generic alpha-mask
stamp. It intersects the parent and child fuzzy spans, reduces the parent's
row margins by `max(outline-1,0)`, and protects the corresponding top/bottom
rows. One-pixel parent outline modes can be overwritten. Paint outlines `-1`
and integer thickness modes are supported; thick child outlines use their own
smaller fuzzy lookup and remain within the outer clipped span. Textured markings
use original-resolution, bottom-up coat pixels, advance the source X position
when left-clipped, and bypass the flat child-outline material.

`preparePaintballRendering` retains independent texture angles per marking.
Eligible drawn parents contribute their current texture offsets even when a
marking is subsequently back-face culled. Rectangle rejection precedes texture
rebasing; pre-placement angles are retained for exact replay. Markings are
composited in reverse per-parent definition order into the parent surface,
before existing endpoint-owned connector/whisker layering. Scrubbing, reloads
and flat/textured toggles use this fixed timeline rather than advancing state.
Paint-only coat colors are included in texture metadata; their PNGs are source
swatches, not pre-rendered marking masks.

The inspector reports imported definitions when disabled and nonempty marking
surfaces when enabled; these counts precede occlusion by other body parts.
The inspector defaults to static definition colors, **not live color-group
overrides**. The explicit zero-shade snapshot option below uses the same
immutable adapter as the programmatic preview.
Layered-highlight parents and unsupported paint materials fail explicitly.
Eye-parent markings are composited beneath the iris and lid. Iris-parent
markings are skipped by the separate native eye pass without requesting
their textures; standalone inspection with that pass disabled is unchanged.
The supplied breeds contain no iris-parent markings, so regression coverage
adds explicit ones to synthetic fixtures and the real Calico replay.
The saved-pet playroom and individual preview now enable the same clipped pass.
Actor texture orientation remains approximate; this integration does not
certify the original game's complete rendering or RNG sequence. Combined native
eye, shading and ordering passes still require their neutral preview camera.

Checksum-pinned evidence: parser/defaults/aliases and normalization at
`0x474230..0x4744db`; size and rounded offsets at `0x474640..0x4748c5`;
culling, front scaling and rear-rim bounds at `0x4748d0..0x474b2d`;
parent-owned draw call at `0x4596df`; parent clipping at
`0x474b53..0x474b5a` / `0x466920`; persistent angle addition at `0x458d9c`;
reverse traversal at `0x458dc2`; parent insets at `0x466a72`;
textured dispatch/source advancement at `0x466b56` / `0x466c58`;
post-head actor transform at `0x458c70..0x458c7d` through `0x458e00`,
using the fixed-point XZ kernel at `0x456080..0x4560af`.
Tests cover signed rounding, bounds parity, rear poles, head-transform order,
hidden/zero-sized parents, fuzz-capped sizing, attachment partitioning,
input failures and immutable all-breed frame preparation: **704 frames with
1,106 candidate bounds** in the animation-1 fixture. Raster tests additionally
cover exact synthetic masks, parent insets, fuzz caps, thick outlines, paint-only
sources, persistent offsets, ordering and replay. All-breed checks cover
**975 nonempty marking surfaces, 37,261 painted pixels and 20,400 exact coat-texel
comparisons** across those frames, with unchanged parent alpha coverage.
Markings change parent pixels in 21 breeds in this animation; not all imported
markings face the camera. Calico's opaque head interior still has zero leaked
cheek-connector pixels with painting enabled. JavaScript double
arithmetic is not an x87 numerical-parity certification.

#### Native color snapshots and paint color resolution

`web/color-state.js` adds **read-only, explicit-state probes**, not a live palette
controller. The visible preview still uses static definition colors.

`readNativeColorState(bytes)` accepts exactly `0xa44` (2,628) bytes from the
verified native color snapshot layout. It respects typed-array byte offsets
and returns detached arrays without modifying the source:

| Offset | Field |
|---|---|
| `0x000` | Four raw header/padding bytes, preserved without assigning unverified meanings. |
| `0x004` | Signed little-endian eyelid color. |
| `0x008` | 512 raw ball override-mask bytes. Nonzero values are not normalized. |
| `0x208` | 15 signed little-endian group colors. |
| `0x244` | 512 signed little-endian ball colors. |

The decoder preserves negative sentinels and inactive raw values; it does not
pretend every stored integer is an active palette index. The native snapshot
restore/capture loops at `0x457737`, `0x457751`, `0x4577fd` and `0x45781b`
pin the masks, table counts, strides and offsets.

`nativePaintballColor(definition, groupColors, parentShade)` requires all
15 signed group values and an explicit signed per-parent shade output.
It returns `{colorIndex, paletteIndex}` for later texture selection and RGB
lookup. Its recovered order is:

1. Reset from the original definition every draw (`0x4748b8`), applying the
   paint parser aliases `0 -> 244`, `255 -> 245`, `8 -> 248`, `9 -> 7`.
2. If the binding is nonnegative and its runtime group value is nonnegative,
   replace the color with that value (`0x458c82`). A negative group value falls
   back to the original definition, not the previous draw's override.
3. For color indices 10..149, add the parent shade with signed 32-bit wrapping,
   then clamp to the **lower and upper edges** of the original ten-color band
   (`0x458cbb`, `0x45b410`). For example, 65 plus 5 becomes 69; 65 minus 6
   becomes 60. Other color indices are not shade-adjusted.
4. Apply circle-render aliases to obtain the palette index:
   `0 -> 245`, `255 -> 244`, `8 -> 7`, `9 -> 248`.

Runtime overrides bypass the paint parser's alias stage. Thus an original
definition of zero resolves to palette 244, while a runtime group override of
zero resolves to palette 245. Nonnegative bindings above 14 and selected
colors outside 0..255 fail explicitly rather than imitating native out-of-bounds
memory access.

`tests/check_color_browser.py` checks all **483 markings across 32 breeds**:
explicit absent overrides and zero shade reproduce every exported static RGB
color. **13 markings in six breeds** also exercise override, shade and reset
probes. Unit tests cover all 14 shade bands, both clamp edges, signed overflow,
alias-stage differences, sparse inputs and immutable snapshot decoding.

`applyNativeColorState(model, bytes)` now restores an **explicit snapshot at
zero shade** into an immutable model for the existing preview pipeline:

- Nonzero mask bytes replace the corresponding base/added ball's numeric fill
  and resolved RGB. Inactive slots preserve the model's current fill, even if
  their stored raw snapshot value would not be a valid palette color.
- Added-ball metadata is updated both before and after attachment merging.
  Inherited line fills follow their selected endpoint; explicit line colors
  and outline colors are unchanged.
- Eye and iris RGB metadata follows the restored ball fills. A nonnegative lid
  color overrides the current lid. Any negative value restores the breed's
  original `eyes.defaultColorIndex`, not the last applied snapshot's color.
- The model carries the detached `nativeColorState`. Paint material preparation
  resolves its group colors from the **original** definitions with zero shade,
  without overwriting those definitions. Removing a group override therefore
  restores the original paint color, not the previous resolved value.
- Body, inherited-line and paint texture requests use the restored indices.
  The existing `/api/texture/<breed>?index=<index>&color=<color>` endpoint
  supplies requested remapped source pixels, including colors absent from the
  static swatch list. Missing sources still fail explicitly.

The adapter accepts the existing 245..256-entry palette bound and checks each
selected resolved entry. Nineteen supplied breeds have 255 entries; palette
aliases are resolved before indexing. Sparse metadata, mismatched attachments,
invalid active fills, missing default lid metadata and missing selected palette
entries fail explicitly.

The color browser regression verifies no-op restoration on all 32 complete
models, including attachments. An explicit Calico fixture additionally renders
restored body/added colors, inherited line coats, a group-bound paint coat and
the lid, then checks flat/textured toggles and nonsequential replay. A no-op
snapshot produces identical pixels to the ordinary native preview.

The texture inspector exposes this adapter under **Native color snapshot
(zero-shade probe)**:

1. Choose the matching breed, enable native frame sizing and native ball
   fills/fur, then select a standalone **2,628-byte color-state record**.
   This is not a `.pet` file. The record has no verified breed identifier;
   matching it to the chosen breed is the caller's responsibility.
2. File selection checks the byte layout locally and enables **Apply selected
   color snapshot**. **Load skeleton** validates the selected colors against
   the model and applies the snapshot. Paintballs and the eye pass retain
   their separate opt-in controls.
3. Unchecking and reloading restores definition colors while retaining the
   file for re-enabling. **Clear color snapshot**, changing breed, or reloading
   the texture catalog discards it. Pending reads and preview loads cannot
   restore a cleared or superseded selection.

The file remains in browser memory only: no upload, browser storage, save
changes, or automatic capture. Only ordinary GET requests for model metadata
and remapped textures go to the local server. Snapshot-selected swatches can
use colors absent from the static catalog; unavailable sources still fail
visibly rather than substituting textures. Browser regressions cover new
swatch requests, exact opt-out/re-enable/clear pixels, both native prerequisites,
wrong-size and invalid-color records, file/texture read errors, and delayed
file/preview completion across option and breed changes.

Native restore evidence: negative-lid fallback at `0x45771d`, original lid
capture at `0x46d9ab`, active-mask writes at `0x457771`, and line palette aliases
at `0x46881d`. The snapshot does **not** contain the parent shade array
(`XBallz + 0xa220`). Runtime capture and per-frame changing color-state
scheduling remain open. The separate prepared shading option below supplies
body/line/paint shades while preserving unshaded eye/iris/lid fills. The ordinary inspector
does not automatically load a snapshot or infer palette state from browser pet
saves; its default rendering remains static.

#### Stateful native parent-shade probes

The same [color-state module](../web/color-state.js) now exposes
`createNativeShadeState()`, `stepNativeShadeState(state, frame)` and
`nativeShadedColor(colorIndex, shade)`. These are explicit research helpers;
**the inspector renders snapshots at zero shade unless the separate prepared
depth-shading probe is enabled**.

The recovered shade producer is part of the native depth-sort routine at
`0x458310`. Its shade table at `XBallz + 0xa220` is separate from the color
snapshot, as is its cached relative-depth table at `+0xaa20`:

- Initialization fills all 512 shades with zero and cached offsets with 9999
  (`0x453a4a`, loop bound at `0x453aeb`). The latter is an ordinary comparison
  value, not an unconditional first-update flag.
- Two nonnegative reference-ball indices and a nonzero depth denominator
  enable updates. The reference depth is their signed-short depth average,
  **truncated toward zero**, not floored.
- Base balls are eligible; an added ball additionally needs positive
  **group activity**, not a positive size. Disabled references, zero
  denominator and inactive added groups preserve prior state rather than
  clearing it. The activity table copies the group's current value from
  `XBallz + 0x988` (`0x454796`); it is distinct from added-ball own sizes.
- For an eligible ball, subtract the reference depth. Recompute only when
  `abs(offset - cachedOffset) > 10`. Exactly ten retains **both** the previous
  shade and cached offset. Changes in the scale/contrast inputs alone do not
  invalidate this depth-only threshold.
- The arithmetic is `6 * offset * (2.2 + 0.02 * contrast) / depthScale`,
  followed by signed half-away-from-zero rounding, clamping to `[-6, 6]`,
  and committing the new offset. Evidence covers the threshold at `0x45845a`,
  arithmetic at `0x458406`/`0x45847c`, round helper `0x45b320`, and clamp/cache
  writes at `0x45849f`.

The frame adapter requires every input explicitly:

| Input | Native source / bounded adapter contract |
|---|---|
| `depths` | 1..512 signed-short depths; native records are ten bytes, with depth at `+4`, through the frame pointer at `+0x544`. |
| `baseBallCount` | 1..256 base slots; at most 512 total slots. The stock 67-ball skeleton can have 445 additional slots. |
| `addedActivity` | One signed runtime group-activity value per additional slot, corresponding to the native array at `XBallz + 0x9cc`. |
| `referenceBalls` | Second and ninth `[Key Balls]` entries, at data fields `+0x878` and `+0x894`; negative disables updates, nonnegative must identify supplied depths. |
| `depthScale` | Full-width, unpadded Z span stored at frame field `+0x12c`; zero skips updates. |
| `contrast` | Explicit signed value read from data field `+0x3230` through `XBallz + 0x184`. Its higher-level runtime meaning is not inferred. |

```javascript
const initial = createNativeShadeState();
const shaded = stepNativeShadeState(initial, {
  depths: [0, 0, 11], baseBallCount: 3, addedActivity: [],
  referenceBalls: [0, 1], depthScale: 100, contrast: 0,
});
// The third shade is +1; initial remains unchanged.
nativeShadedColor(65, shaded.shades[2]); // { colorIndex: 66, paletteIndex: 66 }
```

Every transition returns detached 512-slot arrays, including skipped updates.
Sparse/misaligned data, out-of-range depths/state, and calculations exceeding
the supported signed integer rounding range reject without partial mutation.
The implementation uses JavaScript binary64 arithmetic; native floating-point
control-word changes are not modeled. Tests distinguish exact half values
from adjacent binary64 values rather than approximating rounding by adding
`0.5`.

`nativeShadedColor` centralizes the existing signed addition, ten-color-band
clamp and final circle aliases. Paint resolution reuses it **after** parser
aliases and group selection, preserving the previous zero-shade behavior.
Prepared shade states are tested through positive/negative paint-group probes,
all palette indices, strict threshold boundaries, cached-parameter changes,
disabled/added slots, signed-short extremes, immutable failure and replay.

Native consumers are not interchangeable: ordinary body and paint fills read
the parent slot (`0x4595ef`, `0x458c9a`), while both explicit and inherited
connecting-line paths truncate the **average of both endpoint shades**
(`0x45a7a2`, `0x45a83b`). Simply copying a shaded endpoint RGB to a line would
therefore be incorrect. Live depth/scale capture, exact global depth ordering
and native scheduling remain open. No guessed browser projection is fed into this state transition,
and no automatic shading is enabled in the inspector, pet saves or playroom.

**Prepared geometry input adapter.** `nativeShadeFrame(model, frame, contrast)`
in [texture-body.js](../web/texture-body.js) now constructs the explicit input
above from a complete, natively sized Cartesian pose. It uses the same
omission/static-group rules as `nativeFrameBounds`, retains all ball indices
in its depth array, and requires an explicit signed contrast value. Native Z
extrema are updated at `0x456d2f`; their unpadded full-width difference is
stored at `+0x12c` at `0x456e42`, before any browser projection. Zero spans,
zero-radius included balls, extrema beyond signed-short range, and the
native `+/-9999` seeds are preserved.

The exporter provides `model.shading.referenceBalls`. Native parsing resets
all ten keys when a `[Key Balls]` section is present (`0x48aff0`), so a partial
breed override does not retain missing master keys. Supplied cats normally
use `[6, 3]` and dogs `[50, 49]`. **Bunny explicitly overrides the ninth
reference to `-1`**, yielding `[6, -1]` and disabling shade updates; it must
not inherit the ordinary cat value.

Supported group-0 attachments supply activity `1`, and inactive groups supply
`0`. These are sign-equivalent activity probes, not captured native group
percentages. A zero-size active attachment can affect the depth span and
receive shading; an omitted active ball is excluded from bounds but remains
eligible for shade updates. Positive-size inactive attachments remain
ineligible. No activity is inferred from a rendered radius.

```javascript
let shades = createNativeShadeState();
const shadeFrames = preparedModel.frames.map((_, frame) => {
  shades = stepNativeShadeState(shades, nativeShadeFrame(preparedModel, frame, 0));
  return shades;
});
```

Here `0` is an explicit contrast probe, not an inferred live runtime value.
The adapter rejects incomplete attachments and unapplied script motion/glue.
Browser checks cover all **32 breeds / 704 frames**, immutable inputs and
exact state replay; 31 breeds produce nonzero shade state, while Bunny keeps
its untouched zero/9999 state.

**Prepared material timeline (opt-in).** `prepareNativeShading(model, contrast)`
in [texture-body.js](../web/texture-body.js) prepares detached frame materials
after geometry and any explicit color snapshot. The inspector exposes this
as **Prepared native depth shading (contrast 0 probe)**, off by default.
It requires complete breed details, native frame sizing and native surfaces.
Uncheck it and load the skeleton to restore the unshaded preview exactly.

- Ordinary body fills use their own shade, even when a snapshot mask is set.
  The native body bypass compares **eye-parent IDs**, not masks
  (`0x4593f2`, `0x4595d3`). Eye/iris/lid fills retain their unshaded colors;
  paint on an eye parent still uses its parent's shade.
- Lines shade the raw fill or raw inherited endpoint color using the truncated
  endpoint average. Either endpoint's nonzero mask forces inheritance even
  for an explicit line fill (`0x45a784`): raw selector `-1` chooses the start,
  all other supported selectors choose the end (`0x45a823`).
- Paint resolves original parser aliases, snapshot groups, then parent shade.
  Body/line/paint outlines remain unchanged. Inherited line coats follow the
  selected endpoint's original texture and the line's averaged color.
- Remap requests cover every prepared frame, retain original texture
  dimensions and the **64-source limit**, and reject missing sources explicitly.
  Geometry, persistent texture offsets and fur lookup tables do not change.
  Nonsequential scrubbing and texture toggles replay the same pixels.

All **704 material frames** across 32 breeds are checked against the shade
timeline, with a measured maximum of **53/64 requested sources** for animation
1. Actual Calico coats are rendered with and without an explicit snapshot.
Synthetic tests check exact body/line/paint texels, flat colors, dimension
mismatches and preparation order; browser controls test prerequisites,
replay, exact opt-out, failed remaps and stale-load cancellation. Bunny's
missing COTTONGREY source remains an explicit error, not a substituted coat.

This is a fixed prepared timeline at explicit contrast zero, not a captured
live contrast/state schedule. It requires the neutral prepared camera and
does not implement native global depth/RNG scheduling, per-frame changing
snapshots or playroom integration. It does not modify pet saves.

#### Native outline modes and layered highlights

The surface pass reads each ball's existing `outline` and `outlineColor`.
These are not interchangeable Canvas strokes:

| Mode | Recovered behavior |
|---|---|
| `-1` | Normal fill, without a border. |
| `0` | Replace each scanline's leftmost pixel with the outline color. The remaining texture starts at the original first texel, shifting that row's coat pixels right by one. |
| `-2` | Replace each scanline's rightmost pixel; texture starts at the normal first texel. |
| `1` | Outline both ends of every row. Texture starts one texel into the row. The native one-pixel textured case writes two edge pixels; its flat-color counterpart writes one. |
| `2` and above | Use inset `mode-1`. Top/bottom caps are entirely outline. Interior rows use a smaller circle's width and its own fuzzy lookup, not a smooth concentric stroke. An inset consuming the whole circle produces only outline color. |
| `-3` | Fixed-palette layered highlights, used by supplied noses. Draw the base with palette 244, then seven smaller offset circles using indices 27, 20, 19, 17, 14, 12 and 10. Child circles use zero fuzz, no texture and normal fill. |

For thick outlined rows, the left border starts from
`innerOffset - outerOffset + inset`. The native branch first raises values
below one to one, otherwise caps them to `outerWidth - innerWidth`; the right
border receives the remainder. Independent inner/outer fuzzy offsets can
therefore make the two sides asymmetric. No extra randomness is consumed.

The highlight rectangle first shifts up/left by `trunc(width/10)` and insets
by `trunc(width/5)`. Before each of the seven layers it shifts up/left by
`trunc(width/12)` and insets by `trunc(width/6)`. Each calculation uses that
stage's current integer width. Layers with an extent at most one are not drawn.
The parent still applies its fuzz-dependent size cap before this material runs.
Tests compare the resulting pixels against an independent signed
multiply/shift oracle for the native division instructions.

Texture orientation updates precede material dispatch. A fully opaque thick
outline or a highlight material does not initialize texture sampling, so it
must **not** rebase the accumulated texture angles. The optional per-frame
sampling gates in `rawOrientationTrace` retain basis/angle advancement while
skipping sampling/rebasing; this is distinct from zero-radius frames, which
skip basis advancement too. Ordinary callers retain the previous behavior.
`nativeBallSize` reports `samplesTexture` for this purpose.

`rasterNativeBall` defaults to mode `-1` for existing explicit normal-fill
callers. Other modes require their relevant outline color or palette data.
Highlight palettes must contain the used indices through 244, with at most
256 entries. Mode `-4` belongs to the separate eyelid path and is rejected here;
positive modes whose doubled inset would overflow signed 32-bit arithmetic
are also rejected. Invalid metadata fails before body rendering rather than
falling back to a normal circle.

Checksum-pinned evidence covers the mode table at `0x467764`, side-specific
fills at `0x465a70`, thickness and fuzzy-inset clamping at
`0x4660de..0x46640c`, the textured/flat tiny-row difference at
`0x4661e6`/`0x4666be`, and highlight parameters/geometry at
`0x467360..0x4674fb`. Texture setup at `0x459687` precedes material dispatch
at `0x4596ae`; the thick-outline all-border branch bypasses sampling
initialization at `0x46617c`.

Known visual follow-ups: **Bunny's ears** and **Pig's nose** still need work.
These are user-reported, nonblocking fidelity issues; their causes have not
yet been isolated. They are tracked separately from Bunny's missing
`COTTONGREY` texture rather than assuming that one explains the other.

#### Native frame sizing at neutral scale

The BDT frame data continues after its 14-byte header and ten-byte base-ball
records. At `frameOffset + 14 + baseBallCount * 10`, a signed-short count is
followed by that many `(baseBall, sizeDelta)` signed-short pairs. The count,
indices and exact frame boundaries are validated; malformed or unexplained
trailing data fails explicitly. All supplied animations have this layout:

| Species | Animations | Frames | Frames with size changes | Size-change records |
| --- | ---: | ---: | ---: | ---: |
| Cat | 493 | 16,040 | 9,047 | 36,905 |
| Dog | 445 | 13,457 | 13,454 | 36,659 |

The default **Neutral** profile reconstructs size arithmetic at **ball scale 256/256**,
with **neutral fatness 50 by default** and **zero eye-expression size offsets**.
The native fatness control can change the Thin/Fat contribution described below.
Breed `[Default Scales]` supplies the factors for **Breed defaults** and the
adult endpoint of the age-scale profile below. Neutral and Breed defaults
do not apply age interpolation or other actor-dependent scale channels.
The existing Canvas preview scale of 0.75 is applied afterward; it is not
folded into native integer quantization.

1. Start from BHD integer size, applying enabled head/feet BHD enlargement
   first, then add the breed size offset with signed-32-bit arithmetic.
   `[Ball Size Override]` replaces that offset, not the BHD size.
   Non-neutral fatness adjusts that offset before this addition.
2. Calculate the initial radius as `signed16(imul(diameter, 256) >> 9)`.
   `[Draw Small Balls]` defaults to 1: before short storage, a positive
   diameter whose calculated radius is nonpositive is forced to radius 1.
   A zero section value disables that correction.
3. Each frame record **replaces** its ball's radius using original diameter
   plus that record's delta. Duplicate rows are sequential last-wins writes,
   not accumulated deltas. Every frame starts from the baseline again.
4. Group-0 added balls initially use their own size by the same half-size
   calculation, including their own Thin/Fat adjustment when active.
   Inactive groups have zero own size and remain hidden.
   An added size reference replaces its radius with
   `signed16((imul(ownSize, 256) >> 8) + referenceRadius)`.
   Thus referenced own size is a **full radius offset**, not half an offset;
   this replacement ignores the added ball's own Thin/Fat adjustment.
   References read the base radius after frame changes but **before clamping**.
5. Finally clamp every stored radius to **0 through 64**, as the native code
   does. This is recovered rendering behavior, not a fallback for invalid
   texture sizes; malformed metadata and unsupported sampling still fail.

For example, base radius 18 plus referenced own size 4 becomes radius 22;
without a reference, own size 4 becomes radius 2. An unclamped base radius
100 with own offset -50 produces added radius 50, while the base then clamps
to 64. Clamping the reference first would incorrectly produce 14.

The preview stores aligned `frameRadii`, requests coats for balls visible in
**any** frame, and uses the current radius for circles, connecting spans and
texture windows. Sampling diameters vary per frame without resetting texture
angles. Zero-radius frames skip sampling and preserve the previous visible
basis and angle state. Backward scrubbing reconstructs the same images from
precomputed traces; only current-frame sampled surfaces are cached.
The prototype ground shadow and Canvas coverage/depth rules remain approximate.

Read-only native evidence:

- `XBallz::DoDynamicBallSizeMods`, `0x457010..0x45718c`: trailer lookup,
  per-record radius replacement, eye offsets, added references and final clamp.
- Initial radii and the call into that routine:
  `0x456bc9..0x456c07`, `0x456c58..0x456c67`.
- `XBallz::InitAddedBallz`, `0x453fe0..0x4540d0`: group-0 own sizes
  copied from `Linez + 0x15134`; inactive-group own sizes zeroed.
  `SetFatness(50)` copies unmodified breed offsets at `0x456f30..0x456fe8`.
- `[Draw Small Balls]` descriptor `0x640cd0`, field `+0x323c`,
  default 1 at `0x46e9d8..0x46ea0d`.
- Add Ball optional reference field `+0x34`, default -1:
  `0x470b2e`, parsing/global-reference flag at `0x470c9a..0x470cb4`.
- The zero-radius draw guard at `0x45946d..0x45947f` skips
  `SetBallTextureInfo` at `0x459687`, so hidden-size frames do not advance
  that ball's stored texture basis or angles.

No new runtime imports are needed: the frame trailers were already present
in the project-local source resource bundle.

#### Explicit native actor rotations

`prepareBodyModel(base, {actorRotations})` accepts one explicit
`{yaw, pitch, roll, tilt}` snapshot per animation frame. All four fields are
required. Numeric angles are integers from **-128 through 128**, in native
256-units-per-turn units; `tilt` additionally accepts `"auto"` to resolve the
native value as described below. Omit the option to retain the existing neutral behavior.
These are actor transforms, **not an editor/preview camera**:

| Field | BallState offset | Ordered coordinate stage |
| --- | --- | --- |
| `yaw` | `0x40` | XZ |
| `pitch` | `0x48` | XY |
| `roll` | `0x44` | YZ |
| `tilt` | `0x4c` | A second, separate YZ stage |

The field names follow the controller inventory, not conventional Euler-axis
names. Do not replace this with head rotation (XY, YZ, XZ), reorder the stages,
or combine roll and tilt: each nonzero stage performs its own signed-32-bit
products and arithmetic shifts. `rotateNativeActorPoint` implements those
stages in `web/texture-orientation.js`.

Geometry is built in the existing anatomy/Move/attachment/Project Ball/head
order, then scaled, actor-rotated, and finally stored as signed shorts.
In particular, scaled coordinates must not wrap to shorts before actor
rotation. Radii, original animation rotation bytes, and omissions are
unchanged. Static inactive attachment placeholders remain hidden.

Prepared models retain detached `actorRotationFrames`. The same snapshot
rotates coat bases **after** raw animation and head orientation, both eye
bases **before** averaging, and paintball directions **before** projection
and clipping. Connecting lines and whiskers use the transformed coordinates.
Native bounds, shading and depth order are prepared from those coordinates;
they do not apply a second rotation. Hidden/zero-radius texture history and
backward scrubbing retain the existing behavior.

`prepareNativeGroupTimeline` also accepts `actorRotation` in every frame
snapshot. Either omit it from the entire timeline or provide every snapshot;
partial timelines fail. Rotation follows point scaling and precedes short
storage and depth sorting. Inactive visited slots retain the preceding
rotated Z local, while unvisited scratch tails remain untouched.

This contract cannot be combined with the older unapplied
`motionFrames`/`frameGlueBalls` timeline or reapplied to already prepared actor
geometry. Prepared `actorRotationFrames` always contain resolved numeric tilt,
never `"auto"`. Coordinate-only scale offsets and auxiliary rotations use the
separate explicit contract below; automatic playroom scheduling is **not** inferred.
Out-of-range swing outputs fail rather than being silently normalized.
The existing restrictions on non-neutral preview cameras remain.
No new inspector control or default playroom behavior
is enabled by this API.

Read-only native evidence:

- `GetCartesianCoordinates`, `0x456b3a..0x456bc4`, scales signed coordinates
  and passes fields `0x40/0x48/0x44/0x4c` to `0x456070`.
  Short writes follow at `0x456c17..0x456c2e`.
- `0x456070..0x456168` performs XZ, XY, YZ, YZ with distinct conditional
  branches, fixed-point products and arithmetic shifts.
- `RotateBallPoint`, `0x456420..0x4564a5`, applies raw rotation, optional head
  rotation, then the same actor fields. Texture-basis calls are at
  `0x4587e7`, `0x4587f6` and `0x458805`.
- Eye up/across bases use that same helper at `0x459e33`, `0x459e5a`,
  `0x459ecd` and `0x459ef4`, before averaging at `0x459e6e`/`0x459f0b`.
- Paintballs apply head rotation at `0x458c6b`, then the actor wrapper
  `0x458e00` at `0x458c7d`; that wrapper preserves the same field order.

Regression coverage includes an independent BigInt arithmetic oracle,
scale/short-overflow ordering, a swing-output-to-geometry fixture, inactive
group state, coat history, eye/paint transforms, rejected mixed contracts,
and combined material pixel replay. The isolated Edge head-orientation check
also verifies **1,408 geometry frames across all 32 breeds**, plus **17 Calico
frames** with original coats, lines, eyes, markings, shading and depth order.
These establish the bounded implementation contract, not original-game
capture parity or a complete live actor renderer.

##### Native automatic tilt

Use `tilt: "auto"` in a body or group-frame actor snapshot to reconstruct
`0x4562a0`, rather than supplying the final BallState `0x4c` value. Numeric
tilt remains the forced-value path and does not read tilt metadata. Automatic
and explicit frames may coexist in one timeline; there is no change to
existing callers that omit actor rotations.

Texture-model responses now expose `actorTilt: {base, referenceBall}`.
The verified native constructor initializes `base` to **-7**. The reference
is the second `[Key Balls]` entry, with the existing master/breed replacement
semantics; a missing entry stays negative rather than becoming ball zero.
Stock references are cat ball 6 and dog ball 50. The decoder shared by breed
and copied-pet texture models provides this metadata from local resources.

`nativeActorTilt(base, yaw, referenceRotation)` implements the calculation:

1. A zero base returns zero before reading yaw or the reference rotation.
2. A negative reference key uses yaw alone. Otherwise rotate **`(0,0,100)`**
   using that ball's current raw rotation bytes, without head, actor, point-scale
   or camera transforms. The 100-unit vector matters because integer stage
   rounding differs from a unit or 256-unit orientation basis.
3. If X and Z are both zero, the additional heading is zero. Otherwise use
   `roundHalfAway(atan2(X,Z) * 256 / (2*pi))`.
4. Add this heading to yaw with signed32 wrapping, then normalize the angle.
   Let `distance = abs(angle > 0 ? 64-angle : angle+64)`.
5. Return signed32 **`base - trunc(distance/10)`**. The baseline is not a
   multiplier or a percentage.

For base -7 with no reference rotation, yaw 0/32/64/96/128 produces
tilt **-13/-10/-7/-10/-13**. The negative correction is intentional.
In a rounding-sensitive fixture, raw bytes `(-64,7,-33)` rotate the 100-unit
vector to `(11,-98,12)` and produce heading 30; a 256-unit basis would give
31 and the wrong tilt at yaw -85.

Body preparation resolves auto tilt after secondary/raw-pose composition and
before scale/actor rotation. Group timelines use each snapshot's current raw
pose, not the model's older rotation inventory. The resolved snapshot is then
shared by geometry, coats, eyes and paintballs. Missing metadata, unsafe
references, malformed raw rotations or final angles outside the supported
range fail explicitly. Zero-base and forced-value gates do not require unused
reference inputs.

Native landmarks cover the -7 initialization (`0x453afb..0x453b0b`),
BallState `0x50` forced-tilt gate and result write (`0x456a72..0x456a8c`),
zero-base/reference gates and raw vector (`0x4562a4..0x456306`), heading
normalization and signed divide-by-ten correction (`0x4563c0..0x45641d`).
The 2*pi divisor is initialized at `0x453e30` from `0x5a9490`.
Tests include native arithmetic/overflow, reference reset semantics, missing
inputs, mixed forced/auto frames, all-breed geometry and Calico material replay.
This recovers tilt derivation, not a live actor scheduler or full BallState
cache/write-back integration.

##### Native coordinate modifiers

`prepareBodyModel` accepts an optional `coordinateTransforms` array with one
explicit snapshot per frame:

```js
{
  scaleOffsets: [64, -32, 48],
  auxiliaryRotation: { yaw: 16, pitch: -8, roll: 4, tilt: 2 }
}
```

Offsets are signed 32-bit **fixed-point factor additions**, not percentages or
translations. Auxiliary angles use the same bounded integer range `-128..128`
and XZ/XY/YZ/YZ order as primary actor rotations. Auxiliary tilt must be numeric;
`"auto"` belongs only to the primary actor contract. Omitting the timeline
preserves existing behavior; explicit zero offsets and zero angles are neutral.

After anatomy, Move, attachments, projections and head rotation:

1. For each axis, add its offset to the uniform point factor with signed32 wrap.
   The uniform factor is 256 when scale preparation is off, otherwise the
   selected adult/age-dependent point factor.
2. Multiply each signed-short coordinate by its axis factor, wrap the product
   to signed32, then arithmetic-shift right by eight.
3. Apply the auxiliary rotation, then the primary actor rotation if supplied.
4. Store the final coordinates as signed shorts. Do not truncate between these
   stages or merge their separately rounded rotations.

`transformNativeActorPoint(point, pointScale, transform, actorRotation)` exposes
this arithmetic without the final short write. Both transform arguments default
to `null`. Prepared models contain detached `coordinateTransformFrames`.
`prepareNativeGroupTimeline` accepts the same object as `coordinateTransform`
on **every** frame snapshot, alongside its existing explicit `pointScale`.
Visited inactive slots retain the preceding transformed Z local; unvisited
scratch tails stay untouched. Static body previews retain their all-axis hidden
sentinel. Partial, malformed, duplicate and legacy motion/glue-mixed timelines
fail explicitly.

These modifiers affect **coordinates, not material orientation bases or radii**.
Coats, eyelid bases and paintball directions still use raw/head/primary actor
rotation only. Centers, lines, projected eye positions, bounds, shading and
depth order consume the resulting geometry. Automatic primary tilt still reads
the raw reference-ball rotation, not modified coordinates.

Read-only evidence: `0x456a8f..0x456aa9` adds BallState offsets `0x08/0x0c/0x10`
to uniform factor `0x14`; `0x456b3a..0x456b7b` multiplies and shifts.
The auxiliary nonzero gate is at `0x456aa9..0x456adf`; the call at `0x456ba7`
passes `0xa4/0xac/0xa8/0xb0` before the primary call at `0x456bc4`.
`RotateBallPoint` and the paintball wrapper use only the primary fields, as
described above, rather than these auxiliary fields.

Regression checks cover independent BigInt overflow arithmetic, stage ordering,
age/head composition, unchanged radii/material bases, inactive group history,
snapshot isolation, invalid contracts and Fudger channel outputs
14/15/16 and 39/40/41 reaching prepared coordinates. The isolated Edge check
includes these modifiers in all **1,408 geometry frames across 32 breeds**
and **17 Calico material frames**, with backward/toggle replay.
This is an opt-in prepared-frame API, not automatic BallState scheduling,
cache/write-back integration or proof of original-game visual parity.

##### BallState-to-geometry bridge

`readNativeTransformState(snapshot)` reads an explicit `0x134`-byte
`Uint8Array`, including views into a larger buffer. It returns detached values:

- `pointScale` and `ballScale` from signed dwords `0x14` and `0x3c`.
- `headRotation` from the existing look-state reader (`0x54/0x58/0x5c`).
- `actorRotation` from `0x40/0x48/0x44/0x4c`, and `forceTilt` from byte
  `0x50` (**any nonzero value** is true).
- `coordinateTransform`, containing signed axis offsets `0x08/0x0c/0x10`
  and auxiliary angles `0xa4/0xac/0xa8/0xb0`.

Like the look-state reader, this preserves signed stored values without
clamping, normalizing or validating renderer angle ranges.

`prepareNativeBallStateTimeline(model, input)` connects these outputs to
`prepareNativeGroupTimeline`. It accepts the same initial group `state`,
`geometry`, `projections` flag and aligned frame inventory. Each frame supplies
`{ballState, commands, pose, sizing, forceReset}` instead of explicit transform
fields. Omit `sizing.scale`: the bridge reads the ball scale from BallState.
Explicit `pointScale`, `headRotation`, `actorRotation`, `coordinateTransform`
or `sizing.scale` overrides are rejected rather than given implicit precedence.

With force byte zero, stored tilt is ignored and the existing raw-reference
automatic tilt calculation runs. Otherwise stored tilt is used unchanged,
without requiring auto-tilt metadata. The usual renderer angle limits still
apply to consumed/resolved angles; auxiliary tilt is always an explicit value.

The result includes the existing `{model, state, geometry}` plus detached
`ballStates`. Only automatic-tilt dword `0x4c` is rewritten in these returned
snapshots. Forced tilt, control bytes, resource IDs, bounds and unknown fields
are preserved. Input snapshots and group data are not mutated, including when
a later frame fails validation. This is **transform write-back**, not a complete
native frame-buffer or BallState serializer.

For a caller-owned single-frame geometry cache provider:

```js
function computeGeometry(workingState) {
  const result = prepareNativeBallStateTimeline(singleFrameModel, {
    ...groupInput,
    frames: [{ ...frameSnapshot, ballState: workingState }],
  });
  const bounds = nativeFrameBounds(result.model, 0).computed;
  workingState.set(result.ballStates[0]);
  return { bounds, points: result.model.frames[0] };
}
```

`NativeFrameBoundsCache.queryGeometry` owns bounds publication at
`0x104..0x110`; the bridge does not preempt it. The cache snapshots its key
before this callback, so automatic tilt write-back can cause the following
query to miss once more. Hits do not recompute or replay tilt writes.
Callers must supply established pose/group inputs, retain group outputs as
appropriate, and invalidate the owner cache when external resources/group
data change. Do not hide controller scheduling inside a miss-only callback.
Resource/frame selection, anatomical pose construction, live scheduling and
full geometry-cache lifecycle ownership remain explicit. Eye-size offsets can
be supplied directly or read from state through the opt-in path below.

Tests cover byte-view offsets, signed fields, nonboolean force flags,
forced/automatic tilt, rejected overrides, failure isolation, controller outputs
reaching coordinates/radii and real cache miss/hit/invalidation behavior.
Isolated Edge checks compare the bridge against explicit group preparation for
**704 frames across all 32 breeds**, including resolved state outputs and input
preservation. Existing body/material replay checks remain enabled. This does
not enable a new UI mode or establish original-game capture parity.

##### Native eye-size state offsets

`prepareNativeBallStateTimeline(model, input)` accepts
`input.eyeSizesFromState: true` to derive the two eye-radius adjustments from
each frame's BallState. Omit `sizing.eyeOffsets` when enabling this flag;
explicit overrides are rejected, including an explicitly undefined property.
The flag defaults to **false**, preserving the existing explicit-offset API.
It must be boolean. This does not change static body preparation or inspector
defaults.

`readNativeEyeSizeOffsets(model, snapshot)` exposes the same mapping:

| Native order | Target key | BallState field | Fudger channel |
|---|---|---|---|
| First | `model.eyes.right.ball` | `0x6c` | 19 |
| Second | `model.eyes.left.ball` | `0x68` | 20 |

It returns detached `{ball, delta}` rows, using each field's **low signed
16-bit word**. The upper words are not size inputs, even though controllers
store full dwords. Negative eye keys remain disabled rows; missing, fractional
or out-of-inventory keys fail instead of becoming ball zero. The reader accepts
byte-offset views of a complete `0x134`-byte state.

The existing native radius pipeline adds these words **after** frame-size
record replacement, without multiplying the eye offsets by the ball scale.
Each addition wraps to a signed short. Referenced added balls then inherit
the still-unclamped base radius, followed by the final 0..64 radius clamp.
Shared eye keys receive both additions sequentially. Iris radii and Cartesian
coordinates are not directly adjusted. Rendered eye coverage, bounds, shading
extent and attachment radii consume the updated sizes.

The bridge preserves eye-size state bytes, including unused upper words.
Changing any of those bytes still changes the native cache key: an upper-word
change can therefore cause a cache miss without changing geometry or radii.
Automatic tilt remains the only field written into the returned state copies.

Read-only evidence at `0x4570b6..0x4570dc` selects descriptor keys
`0x8a0/0x8a4`, skips negative keys and adds words from `0x6c/0x68`.
Frame records precede that block; reference inheritance starts at `0x457106`
and final radius clamping follows at `0x457145`.

Tests cover signed-word overflow, high-word independence, negative/shared
keys, explicit-offset opt-out, conflict rejection, pre-clamp attachment
inheritance, cache invalidation and channels 19/20 reaching native eye pixels.
The all-32-breed check exercises **704 state-driven frames** with asymmetric
eye offsets and nonzero unused upper words against explicit radius preparation.
Live eye-controller scheduling remains caller-owned; this is not a complete
original-game visual-parity claim.

##### BallState eye playback

`BaseTexturePreview` accepts an optional `eyeBallStates` array containing one
complete `0x134`-byte `Uint8Array` per prepared geometry frame. It reuses
`readNativeLookState` to decode current eyelid closures/slants and iris gaze
mode/X/Y, enabling the eye pass without constructing separate manual timelines:

```js
const preview = new BaseTexturePreview(prepared.model, pixels, {
  fur, lineFur, paintballs: true,
  eyeBallStates: prepared.ballStates,
});
```

Request the corresponding textures with `bodyTextureRequests(prepared.model,
{lineCoats: true, paintballs: true, eyePass: true})` before constructing the
preview. Native iris coats and iris-parent paint remain excluded. The native
ball/line surface requirements for prepared depth ordering still apply.

The option defaults to `null`; existing `eyelids`/`gaze` callers and UI behavior
are unchanged. Non-null manual eyelid or gaze settings cannot be combined with
`eyeBallStates`. Sparse, incomplete or frame-count-mismatched arrays fail
before drawing. Byte-offset views are accepted, and decoded values are detached
at construction: mutating the input bytes or replacing timeline entries later
does not alter the prepared preview.

This consumes **current eye outputs**, not controller targets. Closure
overshoot reaches the existing draw-time clamp. Gaze modes retain animation,
add explicit offsets, or center the iris; unused mode-0/mode-2 X/Y values are
not clamped or interpreted. Unsupported slants, gaze modes and active offset
ranges still fail at the existing renderer validation boundary.

Only eye-expression and gaze fields are consumed here. Head/actor rotations,
point/ball scales and optional eye-size offsets must already be reflected in
the supplied geometry, for example through `prepareNativeBallStateTimeline`.
They are not applied a second time. The option also works with the baseline
eye raster when native surfaces and prepared native ordering are absent.

Tests compare direct state playback with explicit decoded timelines, verify
open/closed pixels and Fudger outputs, input isolation, rejected combinations,
native iris dispatch and backward/flat-textured replay. The isolated Edge
check also compares all **17 Calico material frames** pixel-for-pixel with
manually decoded closures/slants/gaze, alongside the existing all-breed geometry
checks. Automatic controller scheduling and live playroom integration remain
separate work.

#### Breed default scale profile

Enable **Apply native frame sizing**, then select **Breed defaults** to apply
the adult breed definition's `[Default Scales]`. The API exposes these as
`scales: {points, balls}`. Missing or empty sections default to **100, 130**;
nonempty sections require two signed-32-bit integer lines (stock trailing
text annotations are supported). Poodle and Pig
use those defaults; Bunny uses 85/85 and Sheepdog 150/175.

These are **fixed-point factors divided by 256, not percentages**. The neutral
profile deliberately retains 256/256 factors for both coordinates and balls.
Breed defaults can therefore make a pet substantially smaller than the earlier
neutral preview. The Canvas zoom stays at 0.75 rather than compensating for this.

After anatomical adjustments, Move, base Project Ball, attachments and the
added-endpoint Project Ball pass, each active XYZ component becomes
`signed16(imul(component, points) >> 8)`. The signed shift rounds negative
products downward; signed-32-bit multiplication overflow and final short
wrapping are preserved. Inactive added groups bypass scaling and retain the
inspector's hidden sentinel coordinates. Project Ball involving inactive
groups remains explicitly unsupported.
Native code resets their X/Y to `0x5000` and leaves Z as scratch state;
the inspector consistently uses `0x5000` for all three hidden components.
Raw rotation bytes are unchanged.
For radii, replace 256 with `balls` in both multiplication stages documented
above. Scaling already-quantized or clamped radii would be incorrect.

Native evidence:

- `[Default Scales]` descriptor `0x640ddc` binds `Linez+0x118fc` (points)
  and `+0x11900` (balls). Defaults are written at `0x46eb20..0x46eb26`,
  independently confirmed at `0x486a05..0x486a0b`.
- Direct assignments at `0x4ec4e8..0x4ec50b` place those factors in
  `ScriptSprite+0x31cc/+0x31f4`, equivalent to current `BallState+0x14/+0x3c`.
  `UpdateFudgers` at `0x4859e4..0x485a73` uses those same defaults around
  actor channel adjustments. This profile excludes those adjustments.
- The actor draw wrapper `0x481bb0..0x481bc7` passes its current state directly
  to `DisplayBallzFrame`, which passes it to `GetCartesianCoordinates`.
  Factors at `0x456a8f..0x456aa9` combine the uniform point field with
  anisotropic offsets (zero here), without percentage conversion.
- Coordinate multiplication and arithmetic shifts are at
  `0x456b3a..0x456b7b`, followed by actor rotations and short storage.
  Actor rotations remain neutral unless explicit snapshots are supplied.
  Attachment construction at `0x456700..0x45684c` and added-endpoint
  projections at `0x456852..0x456990` both precede this stage.
  Inactive added points bypass this branch at `0x456b09..0x456b35`.
  The ball factor is consumed directly at `0x456bd8..0x456be6` and in the
  dynamic size/reference routine at `0x457010`.

This is a static breed-definition profile, not the size of a particular saved
pet. Growth, genetic interpolation, eye expressions and actor scale channels
remain excluded. A separate fatness control exercises Thin/Fat sizing without
simulating feeding or weight changes. Changing profile invalidates pending loads; turning
native sizing off disables the profile without changing its saved selection.
The playroom renderer and real pet saves remain unchanged.

#### Native age-dependent scales only

Choose **Age-dependent breed scales only** under native frame sizing to
inspect native age values from **0 through 100**. These are internal
biorhythm values, **not calendar days**. The default value 100 reproduces
the adult breed-scale profile. Switching profiles or editing age invalidates
pending loads; the age field is enabled only in this or the partial-anatomy
profile while native sizing is on.

This deliberately changes **only coordinate and ball scale factors**.
Adult anatomy, coats, Move/Project Ball rules, attachments, breed size overrides
and Thin/Fat tables remain in use. It is **not full kitten/puppy rendering**,
genetic growth, feeding or an aging clock. The original growth routine also
blends those other properties; several still need reconstruction.

`GET /api/age-scales/{breedId}` supplies adult/juvenile factor pairs and their
source resource names. The inspector requests it only for the scale-only age profile,
so missing or unsupported juvenile data does not break adult previews.
Unknown breeds return 404, unsupported metadata 422, and query parameters
400. Metadata uses the adult definition's **[Little one]** filename, not an
assumed KIT/PUP suffix: Pig points to **PGBABY**. Bunny supplies a virtual
Windows path; its basename is resolved only inside the same breed container,
without filesystem traversal. The juvenile definition must
reference that adult via `[Default Linez File]`. Nonempty `[Default Scales]`
rows use the existing signed-integer parser; absent/empty scalar overrides
retain adult factors. Poodle consequently uses 100/130 for both endpoints.
All 32 supplied breeds have supported scale metadata.

For native age `a`:

```text
juvenileWeight = a < 12 ? 100 : 100 - trunc((a - 12) * 100 / 88)
earlyOffset   = a < 12 ? -2 * (12 - a) : 0
factor = signed32(adult + trunc(imul(signed32(juvenile - adult),
                                    juvenileWeight) / 100) + earlyOffset)
```

Apply this independently to point and ball factors, then use the existing
`/256` coordinate conversion and native radius calculation. The age offset
is a number of fixed-point units, **not a percentage**. Keep native operation
order, signed products and truncation: Tabby's point factors 110/87 produce
**99 at age 56**, not 98 from the reversed interpolation expression.
Tabby uses 63/72 at age 0, 87/96 at 12, and 110/110 at 100.
Do not force juvenile factors to be smaller: Pig's unvaried template pair
is 100/130 adult versus 105/115 juvenile. Breed variation/genetic selection
remains outside these template previews.

Native evidence:

- `PetSprite::UpdateLinezFileStuff`, `0x57da00..0x57daae`, reads the age
  biorhythm, obtains juvenile threshold **12** from `0x4db210`, computes the
  integer blend weight and calls `Linez::Average` at `0x57da8f`.
  Its floating multiplier at `0x5a9600` is 100.
- `Linez::Average` starts from the adult definition; point/ball factors use
  the signed interpolation at `0x473649..0x473697`.
  The routine separately averages anatomical fields, textures, Thin/Fat,
  Move, added-ball, Project Ball and override tables. Those age-dependent
  changes are **not enabled by this scale-only profile**.
- Before age 12, both scale channels receive `-2 * (12 - age)` through
  `SetFudgerNow` at `0x57da94..0x57daa9`. Its pending value is consumed at
  `0x46a4aa..0x46a4bb`; `UpdateFudgers` adds it to the default ball/point
  fields at `0x4859e4..0x485a73`. The default channel limits allow negatives.
- `GetKittenLnzFileName` at `0x46deb0` uses the `[Little one]` field at
  `Linez+0x33a8`. Paired numeric fields are read at `0x470788..0x4707c9`;
  `GetAOneIntLine`, `0x433d80..0x433dc9`, does not overwrite a value when
  its row is empty or absent.
- Behavioral adulthood is a **different threshold**, 30 at `0x4db2b0`;
  it must not be substituted for the rendering curve's endpoint 100.

#### Partial age-dependent anatomy

Choose **Age-dependent anatomy (partial)** to additionally blend verified
anatomical parameters with native age. This is separate from the unchanged
scale-only profile. Native sizing is required; the existing body/face, leg,
head, ear and feet checkboxes still control which geometry stages run.
Base-size offsets are always blended in this profile.

The profile interpolates:

- Body and face extension, front and hind static leg extension, ear extension.
- Head and feet percentages and balances, **each independently**.
- The 67 base-ball size offsets, including inherited `[Ball Size Override]` rows.
- Thin/Fat endpoint tables for existing base and added balls.
- Move offsets matched by their target and rotation-reference ball pair.
- Project Ball percentages compared by row position and endpoint pair.

These parameters are resolved **before** the existing geometry pipeline,
head/feet BHD enlargement, Thin/Fat offsets, animation deltas and radius
quantization. Added-ball references consequently follow changed base radii.
Head/feet membership and BHD sizes are retained; interpolation never scales
an already-quantized radius. Disabled geometry stages remain disabled.

For each field, using the same juvenile weight as the age-scale profile:

```text
value = signed32(adult + trunc(imul(signed32(juvenile - adult),
                                   juvenileWeight) / 100))
```

Unlike scale factors, these fields receive **no early-age offset**. Ages
0 through 12 use the same juvenile anatomical parameters but different early
scale factors. Age 100 reproduces adult scalar parameters and radii, but its
geometry can differ when the native Move union contains juvenile-only rows
or added parent chains use native flattened-offset rounding (see below).
The separate scale-only profile still matches adult output at 100. Signed
overflow/truncation also applies at the juvenile endpoint; do not shortcut it.
Caller guards remain in force: a blended head/feet first percentage of 100
skips spacing even if its balance is nonzero.

Tabby examples:

| Field | Adult | Juvenile | Age 56 (50% juvenile weight) |
| --- | ---: | ---: | ---: |
| Body extension | -5 | -14 | -9 |
| Face extension | -5 | -2 | -4 |
| Front leg extension | 0 | -3 | -1 |
| Ear extension | 95 | 100 | 97 |
| Head percentage | 115 | 123 | 119 |
| Feet percentage | 80 | 110 | 95 |
| Feet balance | 10 | 0 | 5 |

`GET /api/age-anatomy/{breedId}` includes the scale endpoint's factor/source
fields, sets `scope` to `partial-anatomy`, and adds
`anatomy.adult` / `anatomy.juvenile` containing `extensions`, `legs`, `ears`,
`head`, `feet`, `sizeOffsets`, `moves`, `thinFat`, `projections` and `added`. It also reports
`addedSizeOverrides` (17 juvenile source rows across the supplied breeds).
Missing/empty juvenile scalar sections inherit adult values; nonempty
sections are validated. Move, Thin/Fat and Project Ball use different presence rules:
an absent section inherits, but a present section replaces its inherited
list, even when empty. Base-size override rows layer over adult rows in
source order. Juvenile Ballz Info replacement is explicitly unsupported.
The endpoint is fetched only for the partial profile: malformed juvenile
anatomy does not break adult or scale-only previews. Unknown breeds return
404, unsupported/malformed metadata 422, and query parameters 400.

**Still retained from the adult definition:** added-ball inventory and structural/style
fields, textures/coats, whisker connections and body-area membership.
This is not full kitten/puppy rendering, genetic phenotype generation or an
aging simulation. Blended added-ball fuzz can be rendered with the optional
native ball-surface pass; other material limitations still apply.
The inspector does not change the playroom
or read/write saved pets.

### Partial age added-ball lists

Each `added` endpoint contains ordered `{parent, offset, fuzz, sizeValue}` records.
Missing juvenile `[Add Ball]` inherits resolved adult records, including adult
own-size overrides. A present list replaces them, even when empty; adult
own-size overrides are not reapplied to replacement records. Juvenile
`[Ball Size Override]` writes then apply in source order, with duplicate indices
last-wins. Base offsets inherit independently.

Before averaging, earlier-added parent chains are flattened to their base
parent and their unrotated offsets summed. Compatible static lists have equal
row counts. The native routine retains the adult parent and all style,
group, texture, size-reference and whisker metadata, and blends only XYZ,
fuzz and own size **by row position**, using the signed arithmetic above.
Different juvenile parents are not matching keys. If counts differ, the
entire adult list is retained and the inspector reports a warning; child
rows are neither appended nor faded. Dynamic actor-appended lists remain
outside this static-template preview.

Only Chinchilla Persian supplies a replacement juvenile added list (25 rows):
balls 80 and 83 change X from -10/+10 to -30/+30; balls 81 and 84 change own
size from 34 to 40. Seventeen juvenile override rows target added balls in
Dalmatian, Golden Retriever, Great Dane, Jack Russell, Labrador, Mutt, Pig
and Pug. Pug's two writes equal its adult values, so together with Chinchilla
there are **17 changed own sizes and two changed offsets across eight breeds**.
No stock juvenile fuzz values differ. Pig's juvenile own-size adjustment is
not a complete reconstruction of its nose.

Golden Retriever has one source parent chain and Papillon has ten. Native
flattening is confined to the partial profile; older adult and scale-only
comparison modes retain their existing separately rotated chains.
In the all-breed animation-1 sweep, age-100 radii match the adult profile
for all 32 breeds. Coordinates differ only for Bulldog's juvenile-only Move
rows and Papillon's corrected chain rounding; Golden Retriever's chain has
a zero parent offset and does not change those coordinates.
The inspector requires signed 16-bit flattened offsets, matching its supported
rotation path, and rejects larger values explicitly rather than inventing
a native short cast. Fuzz and own sizes accept signed 32-bit values.

Validation covers every internal age from 0 through 100 across all 32 breeds:
3,232 models / 71,104 frames, independent signed-arithmetic checks and all
94 whisker connections. Real PNG checks cover 279 age/fatness configurations
across 31 breeds with 837 visible, deterministic draws. Bunny's existing
missing `COTTONGREY` resource blocks its textured check, not its geometry check.

Native evidence:

- Add Ball parser `0x470a45..0x470dbc`; explicit-list reset at
  `0x470a5f..0x470a70`, chain flattening at `0x470d2b..0x470d71`.
- Records at `Linez+0x15110`, stride 56; parent at +0, XYZ at +4/+8/+12,
  fuzz at +24 and own size at +36. Static counts +12/+16 agree after parsing.
- `AverageBallAddedList`, `0x473d90..0x473f41`, copies adult records,
  compares both counts and blends those five numeric fields only.
  Count mismatch logs the warning at `0x641180` and retains adult records.
- `InitAddedBallz`, `0x453fe0..0x4540c1`, copies 32-bit offsets and own sizes;
  inactive groups retain the existing hidden-placeholder behavior.

Native evidence from `Linez::Average`:

- `0x473500..0x473515` copies the adult definition first.
- `0x473519..0x473643` blends body (`+0x118d8`), face (`+0x118dc`),
  ears (`+0x118e0`), front/hind legs (`+0x118e4/+0x118e8`), head percentage
  (`+0x118ec`) and feet percentage (`+0x118f4`).
- `0x47369d..0x4736ec` separately blends head/feet balance
  (`+0x118f0/+0x118f8`).
- Base size offsets at `+0x1d270` use the same signed arithmetic at
  `0x47385a..0x47388f`.
- The parser's missing/empty scalar exit at `0x433d80..0x433dc9` performs
  no write, preserving the inherited value.

##### Age-dependent Move union

Native Move averaging is a keyed union, not row-index interpolation:

1. Process adult rows in order. Find the **first** juvenile row with the
   same target **and** rotation-reference ID.
2. If found, interpolate each XYZ offset independently with the signed
   age formula above. If not found, copy the adult row unchanged.
3. Append juvenile rows whose key occurs nowhere in the adult list,
   unchanged and in their original order.

Adult duplicate rows survive and use the first matching juvenile row;
juvenile-only duplicates also survive. Unmatched rows **do not fade toward
zero**. Consequently, Bulldog's two juvenile-only rows for balls 18 and 42
remain active even at age 100. This is an intentional native behavior in the
expanded partial profile, explicitly reported in its status and limitations;
the adult and scale-only profiles are unchanged.

Five stock juveniles supply Move lists: Chinchilla Persian, Desert Lynx,
Russian Blue, Bulldog and Labrador. The others inherit their adult lists.
An empty juvenile list does not remove adult rows from the eventual averaged
union. The combined output is capped at 512 rows and fails rather than
truncating if it exceeds the limit. Existing signed-short offset and base-ball
endpoint restrictions remain in force.

Move averaging precedes reference rotation and geometry application. The
**Rotate Move offsets** checkbox still chooses rotated versus fixed-offset
comparison; both consume the averaged list. Fixed prototype shifts are
rebuilt from raw frames, including when all other geometry controls are off,
so neither stale adult offsets nor doubled shifts remain.

Native evidence:

- Presence test at `0x470f28..0x470f36`; a present list clears its count at
  `0x470f3e`. Missing lists retain inherited rows.
- `Linez::Average` passes adult/juvenile lists and the age weight at
  `0x4737b0..0x4737cf`.
- `AverageBallMoveList`, `0x473ba0..0x473d8d`: pair matching at
  `0x473bf5..0x473bff`, XYZ interpolation at `0x473c3d..0x473cc3`,
  adult-only copies at `0x473ce1..0x473d01`, and juvenile-only copies at
  `0x473d25..0x473d78`.
- `UpdateLinezFileStuff` still calls `Linez::Average` with juvenile weight
  zero at age 100 (`0x57da6d..0x57da8f`); it does not bypass the union.

##### Age-dependent Project Ball

Project Ball averaging is **positional, not the keyed Move union**. A missing
juvenile section inherits the adult list; a present section replaces it,
including an empty list. The averaged list has the greater endpoint-list length
and retains source order and duplicates:

| Slot contents | Output endpoints | Percentage interpolation |
| --- | --- | --- |
| Both lists, matching anchor and target | Adult endpoints | Adult to juvenile |
| Both lists, different endpoints | Adult endpoints; warn and ignore juvenile row | Adult to 100 |
| Adult only | Adult endpoints | Adult to 100 |
| Juvenile only | Juvenile endpoints | 100 to juvenile |

Each percentage uses the signed-32-bit age formula above, without early-age
offsets. Do not search elsewhere in the juvenile list for a matching pair,
append mismatched rows, or fade toward zero. Neutral **100%** leaves the
target position unchanged. Unlike juvenile-only Move rows, juvenile-only
Project Ball rows become neutral at age 100. The blended percentages run
through the existing **two passes**, still gated by the Project Ball checkbox:
base-only rules, attachment construction, then added-endpoint rules.
They do not change radii or raw rotation bytes. Blending already-projected
coordinates instead gives different integer rounding.

Fourteen supplied juveniles declare **230 Project Ball rows**; their list
lengths equal their adult lists. There are 72 differing source slots:
B+W Shorthair, Bunny, Calico, Chinchilla Persian, Egyptian Mau, Honey Bear,
Japanese Bobtail, Maine Coon, Orange Shorthair, Persian, Scottish Fold,
Siamese, Tabby and Labrador. The other 18 breeds inherit their adult rows.
For example, Tabby's final five rows project tail points 44 through 48
successively from points 43 through 47. Their adult percentages are 100,
juvenile percentages 50, and age-56 percentages 75.

**Bunny has two native endpoint mismatches**, at source rows 1 and 2:
adult `63 -> 22` / `64 -> 23` versus juvenile `12 -> 63` / `13 -> 64`.
The original routine reports these mismatches and retains the adult endpoints,
fading their percentages toward 100. Here those adult values already equal 100.
The inspector exposes a warning and row numbers instead of silently searching,
substituting the child endpoints or claiming Bunny's ears are fixed.

All current stock endpoints fit the adult attachment inventory. New endpoints
outside that retained inventory remain unsupported and fail explicitly;
juvenile-only added rows are not appended by native averaging.
Malformed metadata and adult-list disagreement also fail visibly.

Native evidence:

- `[Project Ball]` descriptor `0x640ecc`; presence/reset at
  `0x47108b..0x4710bf`, rows at `Linez+0x1b270`, count at `+0x1b26c`.
  Parsing uses three signed integers, preserves order and resets on an empty section.
- `Linez::Average` passes adult list/count, juvenile list/count and juvenile
  weight to `0x473f50` at `0x4737de..0x4737fd`, after added-list averaging.
- Maximum count at `0x473f61..0x473f89`; same-slot endpoint comparison at
  `0x473fd5..0x473fe4`; percentage interpolation at `0x473fe6..0x47400a`.
- Mismatch fade and diagnostic at `0x474012..0x474061`, referencing
  `0x641210` (`can't average project ballz`).
- Adult-only fade at `0x474063..0x474080`; juvenile-only fade at
  `0x474085..0x4740b7`; both pointers advance by 12 bytes per slot.
- Native out-of-inventory rows are reported and discarded at
  `0x4740ba..0x474101`. The inspector keeps its stricter explicit rejection
  boundary rather than silently dropping unsupported attachment references.

##### Age-dependent Thin/Fat tables

A present `[Thin/Fat]` section clears **both** inherited tables before reading
its rows. Missing indices are then zero and duplicate indices are last-wins.
An absent section leaves inherited tables intact. All 32 stock juvenile
definitions omit Thin/Fat, so their 786 inherited source rows do **not**
create new age-dependent fatness differences. Synthetic replacement and
empty-section cases are tested rather than inventing juvenile stock values.

The partial profile resolves the two tables, interpolates each thin/fat
endpoint independently, and only then applies the selected fatness value.
Reversing these rounded stages gives incorrect results: an adult fat endpoint
0 and juvenile endpoint 2 at 50% juvenile weight become 1; fatness 75 contributes
1, whereas interpolating the already-adjusted contributions would give 0.
Neutral fatness 50 remains zero, and early-age scale offsets never alter these
tables. Active unreferenced added balls use their blended Thin/Fat offsets;
referenced added balls still ignore their own offsets in the final radius.

Native evidence: the presence guard at `0x470dc3..0x470dd7` skips missing
sections; `0x470ddd..0x470dfa` zeroes both 512-entry tables through `0x481f90`.
Indexed writes at `0x470e77..0x470e9e` preserve source order.
`Linez::Average`, `0x473701..0x4737ae`, blends both tables with signed-32-bit
products and truncation before the existing `SetFatness` stage.

#### Native fatness and Thin/Fat sizing

With native frame sizing enabled, **Native fatness** accepts integer values
from **0 (thin)** through **50 (neutral)** to **100 (fat)**. This inspector-only
parameter works with all scale profiles and does not change a saved pet.
Turning native sizing off disables this control and preserves its selected
value for later use; changing it clears the preview and invalidates pending loads.

The breed `[Thin/Fat]` section contains `(ball, thinOffset, fatOffset)` rows.
Both offset tables start at zero; omitted rows have no effect, and duplicate
indices are last-wins writes. The API preserves the rows in `sizing.thinFat`.
It validates signed-32-bit offsets, existing base/added indices and a preview
limit of 512 rows. The supplied breeds have **786 rows**; all 16 dogs include
added-ball entries, while Bunny has no entries. Species masters do not
override these tables.

For a fatness value `f`, the native adjustment is:

```text
f < 50: thinOffset - trunc(imul(thinOffset, f) / 50)
f = 50: 0, without evaluating either product
f > 50: fatOffset - trunc(imul(fatOffset, 100 - f) / 50)
```

Products, subtraction and addition to the breed offset use signed-32-bit
wrapping. Division truncates toward zero. Do not rewrite this as a single
rounded interpolation: with thin offset -15 and `f=25`, the native result is
**-8**, not -7. The adjusted breed offset is added to the already-enlarged BHD
size, before BDT deltas, scale multiplication, minimum-radius correction and
the final 0..64 clamp. Fatness does not change coordinates or rotation bytes.

Active unreferenced added balls include their own Thin/Fat adjustment in the
initial half-size calculation. **Referenced added balls ignore their own
adjustment in the replacement calculation**: their original own size is
scaled as a full radius offset and added to the reference's already-adjusted,
unclamped base radius. Inactive groups remain hidden, with zero initial
radius; a reference can still supply a stored radius without activating them.

Native evidence:

- `SetFatness`, `0x456f30..0x456fec`, copies base and added breed offsets
  from `Linez+0x1d270` to the working table at `XBallz+0x9218`.
  Thin and fat amplitudes are at `Linez+0x11904/+0x12104`.
  The `0x51eb851f` multiply with arithmetic shift 4 implements signed `/50`.
- Table initialization at `0x46eb3d/0x46eb5d` and parser resets at
  `0x470ddd..0x470dfa` call the zero-fill helper at `0x481f90`.
  Parser indexed writes begin at `0x470e77`.
- Dynamic base changes read adjusted offsets at `0x45705a..0x457073`.
  Added references at `0x457119..0x45712b` read original sizes from
  `XBallz+0x188`, not the fatness-adjusted offset table.
- `HandleBiorhythms`, `0x51e638..0x51e6ef`, maps a biorhythm value through
  per-pet lower/upper thresholds to this rendering parameter, with a neutral
  plateau at 50. Constants at `0x5bf278/0x5a9608` are -50/+50.
  The inspector controls the resulting parameter directly; it does not
  reconstruct that biorhythm, its genetics, feeding, growth or aging.

#### Ear extension and feet enlargement reconstruction

`[Ear Extension]` defaults to `100`. Cat points **9 and 11** project around
head point **24**; cat ear roots 8 and 10 remain untouched by this stage.
Dogs first project **5 and 29 around 52**, then **6 around the updated 5**
and **30 around the updated 29**. These are sequential point writes, not a
single uniform head-space scale. For example, dog head X=10, intermediate
X=30 and tip X=50 become intermediate X=34 and tip X=53 at 120%.
The stage changes positions only, preserving BHD sizes and rotation bytes.
The native caller skips it at 100%.

`[Feet Enlargement]` defaults to `100, 0`. Toe spacing uses **percentage
minus balance**. The first percentage alone gates the position call, just
as for head enlargement: Dachshund's `100, 5` leaves toe spacing unchanged
while increasing foot BHD sizes to 105%. The fixed coordinate pairs are:

| Species | Paw pivot | Toe targets |
| --- | --- | --- |
| Cat | 23 | 19, 20, 21 |
| Cat | 22 | 16, 17, 18 |
| Cat | 42 | 52, 53, 54 |
| Cat | 41 | 49, 50, 51 |
| Dog | 37 | 33, 34, 35 |
| Dog | 13 | 9, 10, 11 |
| Dog | 36 | 44, 45, 46 |
| Dog | 12 | 20, 21, 22 |

Both ear and foot projections use widened signed coordinate differences,
signed 32-bit multiplication, division by 100 truncated toward zero, then
signed-short storage after adding the pivot. Hidden pivots remain valid.
Custom body-area lists do **not** replace these fixed point pairs.

Foot **sizes** instead follow native body-area categories 4, 5, 6 and 7
(right/left hands and feet), using **percentage plus balance**. This is
18 base balls for cats and 16 for dogs by default, not just the twelve
toe position targets. The parser shares head's version-gated, category-ordered
overrides and whisker fixups; head and foot size memberships are disjoint.
Scaling applies to integer BHD size before the breed size offset. For
example, BHD 31 at 130% truncates to 40; breed offset 5 then produces preview
radius 22.5, rather than scaling the already-combined radius. Foot processing
preserves head sizes. With native frame sizing off, added-ball references
follow the static preview radii; radius conversion and added-size
interpretation remain approximate in that mode.

Read-only executable evidence:

- Exported `XBallzData::CatzExtendEars`: `0x45e070..0x45e1f6`;
  `DogzExtendEars`: `0x462d40..0x462fd7`.
- Exported `CatzEnlargeFeet`: `0x45e200..0x45e5d6`;
  `DogzEnlargeFeet`: `0x462fe0..0x463392`. Both mix inline projections
  with helper `0x45e6c0..0x45e754`, preserving the same arithmetic.
- Ear/feet caller guards and order: `0x45bac0..0x45baf5` for cats,
  `0x460750..0x460785` for dogs, immediately after head enlargement.
- Defaults: ear field `+0x118e0` at `0x46eaf6`; feet fields
  `+0x118f4/+0x118f8` at `0x46eb14..0x46eb1a`. Section descriptors
  are `[Ear Extension]` at `0x640c98` and `[Feet Enlargement]` at `0x640df0`.
- Foot size branch `0x450c36..0x450cb2` in `FirstTimeBallMods`, after the
  head branch, explicitly selects categories 4 through 7 and uses the sum
  of percentage and balance. Default categories use the same native tables
  documented in the head section below.

Scottish Fold's 55% ears and Poodle's 120% ears exercise active native rules.
Bunny has no unconditional ear/feet settings and receives neutral defaults;
these controls are not claimed to fix its separately tracked ear issue.

#### Head enlargement reconstruction

The two `[Head Enlargement]` values default to `100, 0`. Head-point spacing
uses **percentage minus balance**, around cat base ball 24 or dog base ball 52.
The native caller skips this position stage when the **first value is 100**,
regardless of balance: Dachshund's `100, 10` changes sizes but not head spacing.
Head coordinates use the same signed-32-bit product, truncation toward zero
and signed-16-bit position writes as Project Ball. Rotation bytes are unchanged.

Head base sizes use **percentage plus balance**. Crucially, this scales the
original BHD integer size, with integer truncation, **before** adding the breed's
Ballz Info size offset. Multiplying the existing combined radius is incorrect.
The preview then uses its existing diameter-to-radius conversion and updates
added-ball size references from those adjusted radii. The separate native
frame-sizing option replaces this approximate radius step with the recovered
neutral, breed-default or age-dependent quantization, animation size changes and added-size references.
Full anatomical growth, feeding-driven weight changes and other actor-dependent scales remain outside the experiment;
these controls do not reconstruct every original rendered diameter.

The recovered default head membership contains 26 cat and 28 dog base balls,
including ears, jowls, tongue and whisker categories. LNZ version 2 body-area
sections override membership in native category order, then whisker fixups mark
their target balls. An omitted/hidden base ball still participates. Missing or
variation-filtered empty head sections retain the native neutral defaults.
Ball Size Override sections are resolved before these offsets reach head/feet
enlargement or native frame sizing, as described below. None of the supplied
unvaried adult definitions currently use them.

With head enlargement on but native Move off, prototype fixed shifts are applied
after head spacing. With native Move on, rotated offsets are applied instead.
Neither path reapplies shifts to already shifted geometry. Projection then runs
its base pass, builds optional attachments, and runs its added-endpoint pass.
All options off retain the previous preview; the playroom and pet saves are untouched.
Oversized texture samples fail rather than being silently clamped.

#### Ball Size Override reconstruction

The inspector accepts `[Ball Size Override]` rows containing a ball index and
one signed-32-bit integer. Base indices replace the **Ballz Info size offset**;
added indices replace the **Add Ball own-size value**. They do not replace BHD
diameters, apply percentages, or add another delta to the original offset.
Duplicate indices are last-wins. Zero and negative values, including `-1`,
are actual values, not missing-value sentinels. Invalid indices/rows fail
explicitly; the inspector bounds the combined ball count and row count at 512.

`/api/texture-model/{breedId}?animation=...` reports the original ordered rows
in `sizing.overrides`, resolved base offsets consistently in `sizing`, `head`
and `feet`, and resolved own sizes in `attachments.balls`. Static preview
radii and their base-size references also reflect overrides. Exact native
quantization, dynamic deltas and unclamped added references still require
**native frame sizing**. The inspector status reports nonempty override rows.
The ordinary playroom model is unchanged.

The juvenile resources contain 550 rows in 30 of 32 breeds, including 17
added-ball rows and 15 repeated-index writes. Isolated tests apply those
rows to adult geometry to verify this stage without pretending that all
juvenile properties have been reconstructed. **The scale-only age profile
retains adult anatomy**. The separate partial-anatomy profile blends base
offsets and added-ball own sizes through the native added-list averaging stage
described above.

Native evidence:

- Descriptor `0x64106c` is `[Ball Size Override]`; the call at
  `0x471905..0x471921` targets **Linez+0x1d270**, the size-offset table.
- Indexed reader `0x472eb0` writes base values directly at
  `0x472fea..0x473007`. Added values use the accessor at `0x474bb0`,
  returning the added record's **+0x24 own-size field**. Writes occur in
  source order with no zero/negative sentinel.
- `InitAddedBallz` copies that own size from `Linez+0x15134` into active
  added balls at `0x454049..0x454065`; inactive groups initialize to zero.
- `SetFatness`, `0x456f4e..0x456f89`, copies the resolved size-offset table
  before applying Thin/Fat. Head/feet first-time modifications operate on
  BHD sizes separately at `0x450bb0`.
- Do not confuse these tables: **Linez+0x1ca70 is Fuzz Override**, confirmed
  by descriptor `0x64105c` and the following parser call. Its neighboring
  interpolation is not evidence of a separate absolute-size override table.
- `Linez::Average` blends the size-offset table at `0x47385a..0x47388f`;
  the partial-anatomy profile now applies this to base-ball offsets.

#### Head enlargement native evidence

Native evidence from the supplied executable:

- `Linez::SetDefaults`: `100` at `0x46eadd`, head fields at
  `0x46eb08..0x46eb0e`; LNZ version field descriptor at `0x46ed66..0x46eded`.
- Species body-area tables: 67 entries at `0x5aab44` (cat) and `0x5aad5c`
  (dog), stride 8; head flags at `0x5aaa9c + area * 8`.
  Default assignment at `0x48afb0`; version-gated overrides at `0x48b100`;
  defaults precede overrides at `0x471ce9..0x471cf8`.
  Whisker fixups at `0x46e820`.
- Cat/dog caller guards: `0x45baac..0x45babb`, `0x46073c..0x46074b`.
  Head coordinate routines: `0x45ded0`, `0x462ba0`; balance subtraction
  at `0x45def9` / `0x462bc9`.
- `FirstTimeBallMods` head-size branch: `0x450bcb..0x450c34`.
  BHD sizes are loaded before this call at `0x453f23..0x453f7d`.
  Ballz Info size offsets are parsed into `Linez + 0x1d270`
  at `0x4714fe..0x471508`, copied to the separate offset array at
  `0x456f65..0x456f87`, then added to the modified base size at
  `0x454915..0x454927`.

#### Body and face extension reconstruction

Enable **Apply body/face extensions** in the coat inspector and reload.
Both parameters are signed coordinate distances, **not percentages**; absent
or variation-filtered empty sections default to zero. The original adult
definitions supply body offsets from -25 to 29 and face offsets from -20 to 10.
The two stages affect positions only: base radii, colors, visibility and raw
rotation bytes remain unchanged. They are still isolated from the playroom.

Each frame supplies its own direction:

| Stage | Cat direction (from, to) | Dog direction (from, to) |
|---|---|---|
| Body | 6, 3 | 50, 49 |
| Face | 29, 37 | 53, 55 |

The recovered calculation is deliberately not a floating-point vector normalize:

1. Subtract `from - to` with **signed 16-bit wrapping** on each component.
2. Compute the vector length, then truncate it to an integer.
3. Multiply each component by the **negated** extension with signed 32-bit
   wrapping, divide by that integer length with truncation toward zero, and
   store each offset as a signed 16-bit word.
4. Add the offset to the routine's fixed species-specific base-ball list, again
   with signed-word wrapping. Coincident direction points leave a zero offset.

Body extension moves the rear, tail and selected hind-limb points together.
The belly (cat 2, dog 48) receives half of the **already wrapped** offset, with
signed truncation, rather than half of the original extension parameter.
Face extension moves selected nose/muzzle/jowl/tongue/whisker points.
Both native face routines call their point-offset helper twice for ball **65**
and not ball 66; the preview preserves this duplicate, including when hidden.
Custom body-area lists do not replace these hard-coded target lists.

Order in this experiment is body, optional static legs, face, optional head,
ear and feet adjustments, fixed or native Move, base Project Ball, optional
attachments, then added-endpoint Project Ball. Dynamic leg adjustments,
actor/head tracking and growth remain unimplemented.
Thus the enabled stages reproduce their recovered rules, not yet the complete
native anatomical pipeline.

Native evidence from the supplied executable:

- `[Body Extension]` / `[Face Extension]` descriptors at `0x640cbc` /
  `0x640ca8`, bound to `Linez + 0x118d8` / `+0x118dc` by
  `0x46edc4..0x46ee49`; both default to zero at `0x46eaea..0x46eaf0`.
- Cat routines: body `0x45d8c0..0x45dbef`, face `0x45dc00..0x45dec0`.
  Dog routines: body `0x4625f0..0x462916`, face `0x462920..0x462b98`.
- Length conversion calls `0x594300`, an import thunk through `0x5a73b0`
  to `MSVCRT.dll!_ftol`, after x87 square root. Component normalization uses
  `imul` and signed `idiv`, not rounded floating-point multiplication.
- Point-offset helper `0x45e7a0..0x45e7c8`; signed vector division helper
  `0x45e830..0x45e85d`. Body half-offset calls at `0x45dbad` / `0x4628d4`.
- Duplicate face ball-65 calls: `0x45de7e`, `0x45de8b` (cat) and
  `0x462b56`, `0x462b63` (dog).
- Species caller order and zero guards: `0x45ba47..0x45babb` (cat),
  `0x4606d7..0x46074b` (dog).

#### Static leg extension reconstruction

Enable **Apply static leg extension** independently of the other anatomical
options. `[Leg Extension]` contains front then hind signed coordinate offsets;
missing and variation-filtered empty sections default to `0, 0`.
This is the static breed transformation, **not** the later dynamic leg
adjustment system or a new inverse-kinematics/foot-planting solver.

The native routines rebuild these fixed chains in order (reference, three
successive joints):

| Species | Hind right | Hind left | Front right | Front left |
|---|---|---|---|---|
| Cat | 42, 1, 33, 26 | 41, 0, 32, 25 | 42, 64, 13, 39 | 41, 63, 12, 38 |
| Dog | 36, 24, 40, 43 | 12, 0, 16, 19 | 37, 47, 31, 42 | 13, 23, 7, 18 |

The cat front chains really do use the same reference balls 41/42 as the hind
chains; the experiment preserves those native choices. These lists do not
depend on body-area overrides or ball visibility.

For each chain, capture all three original signed-short difference vectors
before writing any joint. Truncate each Euclidean length to an integer. The
first segment gets `trunc(extension / 5)` extra length, and each remaining
segment gets the full extension:

```text
newVector = signed16(trunc(signed32(oldVector * signed32(length + extra)) / length))
newJoint  = signed16(previousRebuiltJoint + newVector)
```

Zero-length segments retain their zero vector. Negative resulting lengths are
not clamped. Scaling the whole vector is significant: adding a separately
rounded normalized offset produces different shortening results.
The caller skips only when **both** parameters are zero.

After the hind pair, the change between the old and new hip midpoints moves
the rear-body and tail balls. After the front pair, the shoulder-midpoint
change moves the fixed head/chest set, including the native duplicate ball-65
write. The belly (cat 2, dog 48) receives the midpoint of those two stored
displacements. Midpoints average signed coordinates with truncation toward
zero **before** subtraction; averaging individual joint displacements is not
equivalent. All coordinate differences and writes wrap as signed 16-bit words.
Radii, colors and raw rotation bytes are unchanged.

Native evidence from the supplied executable:

- Static routines: `XBallzData::CatzExtendLegLength` at `0x45cab0..0x45d8b6`
  and `XBallzData::DogzExtendLegLength` at `0x4617b0..0x4625ea`.
  Front/hind fields `Linez + 0x118e4` / `+0x118e8` are bound at
  `0x46efd3..0x46eff3` to `[Leg Extension]` (`0x640e18`) and default to
  zero at `0x46eafc..0x46eb02`.
  Caller guards/order are at `0x45ba63..0x45ba82` / `0x4606f3..0x460712`.
- Truncating division by five: `0x45cb00..0x45cb33` /
  `0x461800..0x461833`. Original vector differences, lengths and
  reconstruction appear in each routine before the torso translations.
- Cat front reference reads/writes: `0x45d31a..0x45d345`,
  `0x45d51a..0x45d522`, `0x45d54b..0x45d565`.
- Midpoint helper `0x45e860..0x45e8a6`; integer vector-length helper
  `0x45e8b0..0x45e8f4`; signed multiply/divide helper
  `0x45e900..0x45e93c`. Inline versions use the same arithmetic.
- Final belly offset: midpoint call and point write at
  `0x45d854..0x45d864` (cat) / `0x462585..0x462598` (dog).

#### Raw added-ball attachment reconstruction

For each original frame, group-0 added balls copy their immediate parent's
rotation bytes, rotate their local LNZ XYZ offset with those bytes, and add it
to the parent's position. Chained attachments therefore inherit the same
rotation rather than compounding rotations or rotating their parent's position
again. Omitted/hidden parents still drive visible attachments.

The shared point-rotation helper applies XZ, XY and YZ stages in byte order
7, 8, 6, with signed arithmetic right shifts after **each** stage. Applying a
pre-rounded basis matrix to the offset is not equivalent. For example,
offset `(17, -23, 41)` with rotation bytes `(1, 1, 1)` becomes
`(16, -24, 40)`. The final position addition wraps as a signed 16-bit word,
as in the native runtime point record. The experiment bounds local offsets
and parent coordinates to signed 16-bit integers; all supplied offsets fit.

Each textured added ball has its own sampling diameter and accumulated texture
state, even though its rotation bytes match its parent's. Inactive groups stay
hidden with sentinel coordinates; native stale rotation bytes are not simulated.
Forward/cyclic parent references and active children of inactive groups fail
explicitly. Group activation/morphing and actor/head/species modifications are
not inferred from the raw frame.

Native evidence from the supplied executable:

- `XBallz::InitAddedBallz` (`0x453fe0`): group-0 offsets copied from LNZ XYZ
  fields at `0x454030..0x454046`. Initial group-0 morph call is 100 percent
  (`0x4540b5..0x4540bc`); `MorphAddedBallz` reads a verified `0.01` multiplier
  at `0x5a89e8`. Nonzero groups initialize inactive.
- `GetCartesianCoordinates`: parent ten-byte point copy at
  `0x456778..0x4567a0`, preserving rotation bytes. Parent bytes 6/8/7 are
  passed to `sRotatePoint` in stack order at `0x4567de..0x4567f2`.
- `sRotatePoint` (`0x456070..0x456168`): the same staged fixed-point
  rotation used by the existing orientation preview. The attachment call's
  extra YZ angle is zero.
- Signed-word coordinate additions at `0x456806..0x456810`.
  Inactive group positions use `0x5000` at `0x45671e..0x45672b`.

Browser loading checks cover all 32 breeds: 31 load textured attachments.
Bunny fails explicitly because its added balls reference missing `COTTONGREY`;
base-only Bunny remains available. No replacement texture is guessed.
Tests cover chained parents, hidden parents, inactive groups, native rounding,
signed-word wrapping, independent coat traces, deterministic scrubbing and
unchanged base-only rendering.

#### Native Move offset reconstruction

Enable **Rotate Move offsets** and reload to rotate LNZ `[Move]` offsets
using the declared reference ball's raw animation angles. There are **905**
unconditional rows across the supplied adult breeds. Scottie has no such rows;
enabling this option reports zero and keeps its raw coordinates.

Supported row syntax is:

```text
target, x, y, z
target, x, y, z, reference
```

The four-field form uses **the target itself** as the reference, not ball zero
and not a fixed world-space orientation. The fifth field explicitly selects
another base ball. Hidden reference balls are valid. Reference **positions**
do not contribute to the move: only their rotation bytes are used.

For every original frame, the preview starts from untouched BDT coordinates,
rotates each offset through the shared native XZ/XY/YZ integer stages, and adds
the result to the target with signed 16-bit wrapping. Duplicate rows are
applied in order. The reference angles and the ball's appearance are unchanged.
Starting from `rawFrames` avoids applying both the old fixed shift and the new
rotated shift. Invalid targets/references, mismatched raw frames, more than 512
rows, or offsets outside the preview's signed 16-bit support fail explicitly.

Native evidence from the supplied executable:

- LNZ loader selects the `[Move]` string at `0x640edc` from `0x470f28`.
  Target and XYZ occupy a 20-byte `BallMove` record.
- Optional reference parsing is at `0x471032..0x47103a`. With no fifth field,
  `0x47103e..0x471040` copies the target ID into the reference field.
- `XBallzData::MoveBallz` (`0x450e70`) reads the reference at record offset
  `+0x10` (`0x450f26`), reads its packed rotation bytes, and invokes
  `sRotatePoint` at `0x450f45` with the extra YZ angle zero.
- XYZ word additions are at `0x450f5a`, `0x450f68`, and `0x450f71`.
- Both species' static modification routines call Move before Project Ball
  (`0x45bb10`/`0x45bb2b` for cats; `0x4607a0`/`0x4607bb` for dogs).

The Move/Project Ball combination is: raw frames -> rotated Move -> base
Project Ball -> raw added-ball attachments -> added-ball Project Ball.
Each optional stage can be disabled for comparison. The separately enabled
body/leg/face/head/ear/feet stages described above run before Move, in native
order. Dynamic head/actor adjustments remain unimplemented.
It does not claim full native pose parity.

Tests distinguish explicit versus self references, rotation versus reference
position, per-frame angle changes, hidden references, repeated rows, word
wrapping, replacement of prototype offsets, pipeline order, source immutability,
unchanged texture traces, and malformed raw-frame metadata.

#### Whisker rendering

The shared renderer now draws the original whisker connections in the playroom,
script previews and coat inspector. Previously their connections were missing,
and native minimum-radius sizing could leave floating dots at the tips.

- Missing `[Whiskers]` inherits from the declared local species master.
  An explicit empty section clears the list. Bunny deliberately has an empty
  section, so this does not add cat whiskers to Bunny.
- Fifteen supplied cats have six connections each. Chihuahua has four
  connections ending at added balls: **94 connections** across the stock breeds.
  Added-endpoint connections are included only when the inspector enables
  attachments; base and added ball IDs are never renumbered.
- Two-column and legacy three-column rows are accepted, in source order,
  with at most 16 rows. A root equal to its tip terminates the list.
  The native parser ignores the third authored column: color comes from the
  **tip ball**, including when the connection is inherited. Tabby's authored
  third value is 248, but its tip color is 244 (black).
- Whisker tips retain their coordinates, radii and references but carry
  `whiskerTip: true`. They no longer draw circles, request coat textures or
  advance texture traces. Native radius arithmetic is unchanged.
- Each visible, positive-radius root draws its connections immediately after
  its own circle/texture, in reverse per-root source order. Whiskers therefore
  use root depth, not averaged endpoint depth or an always-on-top overlay.
  Nearer face/body balls can cover them. A zero-radius or omitted tip still
  supplies coordinates; inactive added groups do not draw connections.
- Strokes follow the current projected/interpolated points, including native
  anatomical stages, age scales, Move, Project Ball, attachments and yaw.
  They are thin one-pixel Canvas strokes rather than radius-sized Linez polygons.

Models expose `whiskers: [{start, end}]`; the inspector splits this inventory
between the base model and `attachments.whiskers`. Legacy models without a
whisker field still render normally. Malformed connections fail explicitly.
Whisker connections remain adult definitions in the partial age profile.

The default path restores the missing geometry, not exact native rasterization:
Canvas antialiasing/clipping remains approximate. The optional prepared native
path below removes those stroke approximations. Native tip twitch now supports
explicit draw-counter/random inputs; it is not automatically scheduled from
preview animation frames.

Native evidence:

- `[Whiskers]` descriptor `0x640e9c`; presence/reset at `0x471b17..0x471b4b`.
  The 16-entry table is at `Linez+0x10014`, with a root lookup at `+0x100d4`.
- Endpoint parsing and tip-color lookup at `0x471bc0..0x471c2f`; inherited
  connections refresh tip colors at `0x471c97..0x471ce5`.
- `0x46e820` marks tips as body category 14; `0x459485..0x45948a` skips
  their circles, independently of the positive-radius guard.
- Root draw invokes `XBallz::DrawAllWhiskers` at `0x45972c`, after the root
  circle/texture. `DrawAllWhiskers` (`0x458f00..0x458fc6`) uses projected
  root/tip XY and walks the root's lookup in reverse.
- `XDrawWhiskerLine` (`0x467e50`) calls the one-pixel line rasterizer at
  `0x467bf0`. Its random endpoint perturbation is reconstructed below with
  caller-supplied counter and random inputs.

#### Native whisker surfaces and endpoint admission

`rasterNativeWhisker({a, b, color, viewport: null})` in
[line-surface.js](../web/line-surface.js) supplies the deterministic,
**unperturbed-endpoint** native thin-line pass. Unlike connecting Linez, it has
no radius, width percentage, coat, outline or fuzz lookup. It walks from root
to tip, including both endpoints, using integer error accumulation and the
native `error >= 0` tie rule. Reversing a half-slope line can change its tie
pixels. Admitted pixels are opaque tip RGB, without Canvas antialiasing.
Coincident endpoints produce no raster, matching the whisker wrapper.

Optional `viewport: {left, top, right, bottom}` bounds are in the same native
pixel coordinates as the endpoints. Both endpoints must satisfy
`left <= x < right` and `top <= y < bottom`. **Either endpoint outside rejects
the whole whisker**, including a line crossing the port with both endpoints
outside. There is no endpoint clamping or geometric/bitmap clipping. Empty
ports reject every whisker. Admitted output is byte-identical to the
unbounded raster.

The bounded adapter accepts signed-short integer endpoints, six-digit RGB
colors and ordered signed-32-bit viewport bounds. It validates inputs
explicitly and limits admitted buffers to 2048 pixels per axis and 1,048,576
pixels total. Admission happens before buffer allocation. Rejected whiskers
return `null`; nonempty results contain RGBA data, dimensions and offsets
relative to the original root. The implementation reuses the verified
connecting-line edge walk, not a second rasterization algorithm.

`BaseTexturePreview(..., {nativeWhiskers: true, whiskerViewport: bounds})`
enables prepared native surfaces. The viewport is optional, copied at
construction, and uses prepared model coordinates, not display coordinates.
This requires native frame sizing, signed-short geometry, a neutral camera
and no unapplied motion/glue. It does not require ball/Linez surface options.
`whiskerViewport` without `nativeWhiskers: true` fails explicitly.

The renderer preserves reverse source order at each root, after its circle,
paint and iris/lid but before nearer balls. A rejected circle skips its
whiskers. Omitted or zero-radius tips still supply coordinates; inactive added
groups do not. Prepared activity overrides legacy group flags. Explicit null
surfaces suppress strokes; missing surfaces are errors, not Canvas fallbacks.
Native buffers cache by frame, independent of texture toggles, and scale as
native pixels with display zoom. All three viewport options can be combined
or used independently. Texture-lab, saved-preview and playroom defaults are
unchanged; this is an API opt-in, not a new UI control.

Regressions cover all octants, directional ties, axes/diagonals, both endpoints
at every edge, crossing-line rejection, malformed input/allocation limits,
tip colors, layering, parent suppression, inactive/omitted tips, bounds
snapshots, cache reuse and reverse replay. Real-breed checks exercise
**1,638 whisker rasters / 48,073 opaque pixels across 16 breeds**. Calico's
17 material frames all change with native whiskers, and exercise **48 whole
whisker rejections**. Wide-viewport pixels and combined ball/line/whisker
replay remain exact.

Checksum-pinned evidence: dispatch `0x467ff9 -> 0x467bf0`, both endpoint
admission branches at `0x467c12..0x467c85`, inclusive X-major termination/ties
at `0x467d78..0x467d92`, and Y-major termination/ties at
`0x467e07..0x467e23`. Live twitch scheduling and the draw-port lifecycle remain
unsupported; do not label this full native whisker or viewport parity.

#### Native whisker twitch with explicit draw inputs

The original whisker wrapper skips coincident endpoints first. For other
whiskers it tests the **supplied draw counter modulo six**, not the animation
frame index. On divisible counters it consumes one MSVCRT `rand` sample,
including when the resulting offset is zero, and computes:

```text
factor = (rawSample >> 2) % 6 - 3
dx = root.x - tip.x
dy = tip.y - root.y
divisor = 2 * sqrt(dx*dx + dy*dy)
tip.x += signedRound(dy * factor / divisor)
tip.y += signedRound(dx * factor / divisor)
```

`signedRound` rounds halves away from zero. Only the tip moves, using integer
temporaries without wrapping the perturbed result back to signed short.
The six factors are -3 through 2, not a symmetric random -3 through 3 range.
**Twitch precedes endpoint viewport admission.** A tip can move out of or into
the port; an eventually rejected whisker can still consume its random sample.
Coincident endpoints and nondivisible counters consume none.

The low-level rasterizer accepts
`twitch: {counter, nextRandom}` in addition to its existing options. Counter
must be signed-32-bit; the explicit provider must return raw integers 0..32767.
Provider failures propagate. Overflowing signed-32-bit squared distances are
outside the supported adapter and rejected, not approximated. Omitting twitch
retains the unperturbed path exactly.

Prepared replay accepts `whiskerTwitchFrames` alongside `nativeWhiskers: true`.
Supply one `{ballState, samples}` row per geometry frame to read the verified
serial directly from a complete `0x134`-byte snapshot. The earlier
`{counter, samples}` form remains supported for explicit-input probes; supplying
both sources is an error, even when their values agree. Each row has one raw sample or
`null` per whisker in **definition order**. A required null sample fails with
its frame and connection index. Null is valid when no draw occurs, including
inactive/omitted/zero-radius roots, rejected circles, separately composed
irises, whisker-tip roots, coincident points and nondivisible counters.
Supplied samples for skipped connections are unused. The constructor copies
both counters and sample arrays; reverse scrubbing, cache rebuilds and texture
toggles never draw fresh randomness.

**Counter source verified and connected.** `readNativeWhiskerCounter` reads the
signed little-endian dword at `BallState + 4`, respecting offset byte views and
leaving unrelated bytes untouched. The live draw wrapper passes the actor's
current BallState (`actor + 0x31b8`) to body drawing, which forwards it to
`DrawAllWhiskers`; that routine copies `+4` into the twitch block. This is the
same serial already updated by `stepNativePrimaryDispatch`: reference capture
copies the old state before incrementing current `+4`, and a pre-saved reference
suppresses the increment. It is not the frame ID at `+0`, script frame count,
an independently advancing draw clock or wall-clock time.

Primary-dispatch output snapshots can now feed rendering directly, without a
second counter. Tests retain one frame ID across dispatches with serials
`6,6,7`, including the pre-saved-reference skip, and verify different supplied
samples on the repeated serial. A divisible serial still permits a draw on
each eligible invocation; it is not an RNG-deduplication key. Other tests cover
signed wraparound, negative serials, offset views, malformed snapshots and
source mutation after preview construction.

This is still prepared replay, **not the live RNG seed/reseed schedule,
cross-actor draw ordering or live update/presentation loop**. The
[native CRT stream](game-runtime.md#native-crt-random-stream) can supply its raw draws, but
does not infer their global consumption order. It does not derive counters from
the animation index or choose browser-random samples. The existing UI/playroom
paths are unchanged. Achieving 1:1 live behavior still requires those original
random inputs and their dispatch schedule.

Checksum-pinned landmarks verify the live BallState argument at
`0x481bb0..0x481bc7`, its body-draw forwarding at `0x459177` / `0x45971d`,
the reference-capture serial source and increment at `0x47e705` / `0x47e73f`,
the caller's counter copy at `0x458f03`,
coincidence/modulo-six gate at `0x467e69`, single random draw and displacement
arithmetic at `0x467e99`, signed half-rounding at `0x467f08` / `0x467f3a`,
tip-only writes at `0x467fd1`, and subsequent thin-line call at `0x467ff9`.
Synthetic tests cover all factors, discarded low random bits, modulo wrap,
signed half ties, zero-draw branches, admission order, input snapshots and
failure propagation. A controlled BallState/sample trace exercises 102 Calico
surfaces across 17 material frames: an independent squared-integer rounding
oracle matches every raster, six frames visibly change, and combined
ball/line/whisker viewport replay remains exact. This trace is a test probe,
not recorded original-game RNG state.

#### Project Ball geometry reconstruction

Enable **Apply Project Ball geometry** and reload to apply the breed's original
position-adjustment rows. The supplied adult definitions contain **646 rows**
across 32 breeds. The row percentages are 10 through 150; percentages above 100
extend a point away from its anchor rather than clamping it. Duplicate rows
and their declared order are retained.

For each coordinate, the native rule is:

```text
delta = signed32((target - anchor) * percent)
target = signed16(anchor + trunc(delta / 100))
```

The signed 32-bit product and signed 16-bit result deliberately preserve native
integer wrapping. Division truncates toward zero, not floor or nearest rounding.
For example, anchor `(10, 20, 30)`, target `(7, 27, -1)`, and 50 percent produce
`(9, 23, 15)`. Positions are updated sequentially; later rows observe earlier
results. Radius, raw rotation bytes, texture state and visibility are unchanged.

The original engine applies these rows in **two separate passes**:

1. Apply rows whose two endpoints are base balls, in declaration order.
2. Build added balls from the resulting base pose and inherited raw rotations.
3. Apply rows with at least one added-ball endpoint, in declaration order.

Do not run every row in one pass or rebuild attachment children after the
second pass. For example, projecting an added parent later does not cause its
already-built children to follow it again. Added-to-base rows also belong to
the second pass. Hidden base balls remain valid anchors.

With attachments disabled, only step 1 applies; the status explicitly reports
how many added-ball rows were excluded. Malformed/out-of-range references,
more than 512 rows/balls, non-integer input coordinates, or applied rows
involving inactive attachment groups fail visibly rather than guessing.
The main playroom and both older preview modes remain unchanged when this
option is off.

Native evidence:

- `XBallzData::ProjectBallz` (`0x450cc0`): base-only endpoint guard at
  `0x450d63..0x450d7a`, signed multiply/divide and word writes at
  `0x450d9f..0x450ddd`. The three-integer rows advance with stride 12.
- `CatzModifyRawBallzData` calls `MoveBallz` then `ProjectBallz` at
  `0x45bb10` and `0x45bb2b`; the corresponding dog calls are at
  `0x4607a0` and `0x4607bb`. Earlier body/leg/face/head/ear/foot
  modifications are available as the opt-in static stages described above.
- `GetCartesianCoordinates` constructs added balls first
  (`0x456778..0x456810`), then processes rows with an added endpoint
  (`0x456885..0x456896`). The second-pass integer operations and XYZ writes
  are at `0x4568d0..0x456963`. It does not rewrite rotation bytes.

This recovers the projection rules and their attachment ordering, **not the
entire native pose**. Breed radii remain approximate. Move offsets remain
constant unless **Rotate Move offsets** is also enabled; that recovered stage
is described above. Head/body enlargement, face/limb extension and actor/head
tracking remain separate pending work.

Regression tests cover both passes, sequential/duplicate rows, negative
truncation, zero/identity/expansion/self projections, native overflow, hidden
anchors, post-projection child behavior, texture-state preservation, rejected
metadata and unchanged opt-out rendering.

### Raw animation-driven texture experiment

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

