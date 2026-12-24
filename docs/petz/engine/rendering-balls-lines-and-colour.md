# Rendering: balls, lines and colour

[Documentation](../../README.md) | [Engine](README.md)

The original rules for admitting and ordering balls, drawing connecting lines and surfaces, palette aliases, paintballs, colour resolution, parent shading, outlines and whiskers.

## Native circle viewport admission

The [main backing port](surfaces.md#native-main-backing-port-initialization) has a
128-pixel margin and translated origin. Its admission bounds must not be
replaced with the visible window rectangle or the fitted preview canvas.

The normal circle dispatcher does not crop a circle crossing its draw port.
After capping its rectangle by `128 - fuzz`, it requires the entire rectangle
to fit inside the translated port bounds. Equality at every edge is accepted;
crossing any edge returns false before material dispatch
(`0x4675fc..0x467638`). Bounds use the rectangle extent, not the occupied alpha
pixels, the smaller `extent - 1` row lookup or the padded fuzzy output image.

`rasterNativeBall` in [ball-surface.js](../../../web/shared/ball-surface.js) accepts an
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

## Native connecting-line layering

The line renderer uses a 148-byte polygon frame. Its private allocator supplies zeroed bytes on both allocation and reuse, so the four initial bounds can use those zeros directly. A four-line regression records 16 fewer 32-bit writes, compares the finished drawing state with the checked renderer and checks the corner bytes on a rounding failure. Custom frame providers still receive the explicit initial writes. For ordinary connecting lines, the kernel also reuses the accessors for the 64-byte pen and the 148-byte polygon after a successful private draw. The stock Pig finger regression counted two accessor constructions across four strokes, down from eight, with one accessor per frame size. It compares the raster bytes and drawing state with the checked renderer and verifies that delegated pens and custom or escaped polygons remain distinct. The effect on gameplay frame times remains unmeasured.

At the end of a pet draw, AfterDraw copies complete dirty-rectangle vectors between distinct fixed byte buffers in one operation. The three-rectangle check copied the same 48 bytes and preserved the unused destination slot. It counted zero scalar DWORD reads and writes, down from 12 of each. Overlapping views retain the original store order. A short source still leaves its final readable DWORD in the destination before the range error, with the source count intact. These checks measure region bookkeeping only.

Connecting Linez are not separate objects at the average depth of their two
balls. That approximation made Calico's cheek-to-head connections paint flat
triangular wedges over its head; limb connections could show the same problem.
The shared renderer follows the recovered endpoint schedule, in both the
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

## Drawing whiskers into a 24-bit bitmap

For a complete bitmap with a separate palette, the whisker rasterizer reads the selected colour once and advances the destination byte address along the line. On a 14-pixel diagonal this removes the per-pixel row multiplications. Pixel comparisons cover all eight directions. When the palette shares the destination buffer or the bitmap ends partway through a pixel, the original byte-write order is preserved. The two Family Room clock hands use the same raster. Across two draws with a hand override installed between the minute and hour hands, the regression observes one raster construction instead of three and checks the hand pixels. Game FPS has not been measured for these changes.

## Uploading changed bitmap regions

On a worker display backed by a native OffscreenCanvas 2D context, successive bitmap copies of the same dimensions reuse an RGBA buffer. Each upload still converts its current source pixels and reaches the destination synchronously. Two same-size copies in the worker display test previously allocated two images and now allocate one. A 1024 × 768 RGBA image occupies 3 MiB. The window and its desktop DC share that buffer. Changing the upload dimensions or replacing the display starts a new buffer. A reentrant copy gets separate storage. Indexed and 24-bit source pixels, clipped rectangles and custom contexts have component coverage. Game frame-time and browser memory impact remain unmeasured.

## Crash diagnostics during play

A pointer press, a menu command and the five-second status check each take a fresh diagnostic sample. In the main-thread runtime they skip the Red Toy Car actor-list search and the autosave and intro-dialog diagnostics, which the crash report never displays. Two successive samples at the same tick still capture a changed room and Case state. The full snapshot still collects all three items. Its Red Toy Car check takes the current actor vector once per nonempty search. For three actors the regression measured three vector lookups before the change and one after it. Report-only samples perform zero lookups. The check reads the live slots again on the next search, so a moved or removed car takes effect even when another car remains registered. A missing room or an empty registry takes zero vector lookups. This also applies to the full snapshot the worker publishes every 50 ms. The page reads the worker’s latest published result.

A healthy initialized worker passes its full snapshot to `postMessage` directly. A component test using a real message port counted one stringify and one parse per publication before the change and zero after it. The receiving host gets an independent copy. Startup, faults, terminal states and snapshots missing their health indicators retain their JSON normalization, including its handling of thrown error objects.

## Worker calls between frames

Worker and page calls exchange JSON through a shared memory slot. On engines that can encode directly into shared memory, a message whose UTF-16 length guarantees it fits is written to the slot without allocating and copying a separate UTF-8 payload. The sender publishes the new length and turn only after the write. A receiver whose decoder accepts shared memory reads only that published byte range before acknowledging or replying. The following shorter message ignores any bytes left by the previous one. The copying paths remain available for longer writes and for encoders or decoders that require private memory. Tests cover exact Unicode bytes, the previous contents after overflow and 200 exchanges through a real worker thread. No frame-time gain has been measured.

## Publishing changed rectangles

When two actors move, the game copies their old and new screen rectangles in draw order. The native region layout registers its pointer fields once for each owning heap projection. In a two-frame test with two actors, the second frame previously repeated 36 registrations and now performs zero. The test checks the rectangle order and destination bytes on both frames. The eight frame-publication tests also exercise a replaced actor vector, delegated region lookup and a failed region union. This measures repeated registration work only. Frame-time savings in gameplay have yet to be measured.

## Draw-order scratch during gameplay

Each nonempty native Ballz body draw orders the model’s balls before painting. Successive draws using the standard runtime reuse the inverse-index view and four foot-order slots along with their 2,088-byte work buffer. Four draws previously made four views and four mapped foot lists. The comparison observes one view and zero mapped lists, with the same order as the checked implementation. Nested draws acquire separate storage. The tests also cover an absent foot, randomized depths and the point where invalid input raises an error. Gameplay frame-time impact remains unmeasured.

## Stateful native ball ordering probes

[renderer.js](../../../web/shared/renderer.js) exposes `createNativeDepthOrder(count)` and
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
`prepareNativeDepthOrder(model)` in [texture-body.js](../../../web/petz/texture-body.js)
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

**Explicit prefix transitions.** `stepNativeDepthOrder` implements that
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
capture group state or infer live reset triggers. The prepared adapter
uses this full-storage transition instead of slicing off and reconstructing
the tail.

The inspector keeps its documented fixed-group, reset-once schedule.
Synthetic tests cover inactive tails, retained head-flag exceptions, inactive
interior slots, omitted/zero-radius active additions, exact swap outcomes,
shrink/grow replay through 512 stored slots, face ordering after repair,
immutable failure and invalid prefix metadata. All 704 existing prepared
frames and their rendering/UI probes remain unchanged. Live group scheduling
and reset-event capture remain separate work.

**Latched group-reset lifecycle.** The same renderer module exposes:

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

The prepared inspector runs this lifecycle with one explicit forced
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
`web/petz/texture-body.js` provides a separate transactional cache probe.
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
- The shared raw-rotation kernel has a separately validated signed32
  added-offset entry point. Existing raw-point bounds remain unchanged.
  Integer multiply/add wrapping and the arithmetic shift after each rotation
  stage are preserved.

Synthetic probes cover nonzero-group activation, inactive-parent chains,
short wrapping, wide offsets, shrink/grow transitions and stale rotations.
All **4,224 frames** across the six activity probes and 32 breeds match the
existing static attachment reference with equivalent offsets and activity.
An optional explicit projection-row array applies the two Project Ball
passes around attachment construction; `null` retains the original opt-out.
This models the XYZ/rotation portion of native scratch records, not their
remaining fields. It does not apply diameter caches, final radii,
head transforms, point scales, draw visibility or live command scheduling.
The texture inspector and playroom do not automatically consume these probes.

`stepNativeFrameRadii(definitions, geometry, frame)` consumes explicit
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

The static sizing adapter shares this arithmetic, retaining its existing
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

`prepareNativeAddedActivity(model, frames)` attaches an explicit
`frameAddedActivity` timeline to **already prepared, fully sized geometry**.
Each dense row contains one signed32 cached activity word per added slot.
This is a rendering adapter, not an animation command or a geometry builder:
callers must supply corresponding points, rotations, radii and any head texture
transforms. Motion/glue timelines awaiting application are rejected.

Geometry exports retain the legacy `visible` field and separately expose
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

`prepareNativeGroupTimeline(model, input)` composes these probes into a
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

## Native flat and fuzzy connecting surfaces

The texture lab's native surface checkbox enables both ball surfaces and
flat-color Linez surfaces. `web/shared/line-surface.js` implements:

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
lookups across preview reloads. Buffers are prepared in the same
endpoint-owned sequence used to paint them, rather than definition order.
Preparation and painting share `modelDrawSequence` in
[renderer.js](../../../web/shared/renderer.js): reverse connection traversal, before/after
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

## Native connecting-line viewport clamping

The native line dispatcher clamps **each of its four integer vertices**
independently before rebuilding bounds. This is neither polygon-edge
intersection clipping nor cropping a finished bitmap. A wholly outside line
can become a horizontal or vertical edge strip; only collapse of all four
vertices to a single point suppresses the raster.

`nativeLineGeometry` and `rasterNativeLine` in
[line-surface.js](../../../web/shared/line-surface.js) accept optional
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

## Native connecting-line coat sampling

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
does not move the line coat. Petz previews skip lines whose windows
exceed the tile, as the native drawing routine does. The skipped line consumes
no fuzz samples. Other callers of the shared rasterizer retain strict size checks.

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

## Native definition palette aliases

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
The stored-seed Scottie/Calico models match all base/added outline colors
in the private male-dog/female-cat sample saved appearances; the originals remain unchanged.
This is a palette-initialization correction, not complete saved-appearance
regeneration, inheritance, or full engine parity.

## Paintball definitions and native placement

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
with rounded pixel offsets, not a native camera-parity claim. The adapter accepts at most 4096 markings,
512 parent balls, 256 frames and signed 32-bit integer percentages, clamping drawn extents to `128 - fuzz` around the candidate midpoint before parent clipping. Malformed, sparse,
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
The saved-pet playroom and individual preview enable the same clipped pass.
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

## Native color snapshots and paint color resolution

`web/petz/color-state.js` adds **read-only, explicit-state probes**, not a live palette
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

`tests/petz/check_color_browser.py` checks all **483 markings across 32 breeds**:
explicit absent overrides and zero shade reproduce every exported static RGB
color. **13 markings in six breeds** also exercise override, shade and reset
probes. Unit tests cover all 14 shade bands, both clamp edges, signed overflow,
alias-stage differences, sparse inputs and immutable snapshot decoding.

`applyNativeColorState(model, bytes)` restores an **explicit snapshot at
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

## Stateful native parent-shade probes

The same [color-state module](../../../web/petz/color-state.js) exposes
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
in [texture-body.js](../../../web/petz/texture-body.js) constructs the explicit input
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
in [texture-body.js](../../../web/petz/texture-body.js) prepares detached frame materials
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
  dimensions and the **1024-source limit** (64 in the strict static catalog), and reject missing sources explicitly.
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

## Native outline modes and layered highlights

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

Each body maps its pen's colour (`+4`) and outline colour (`+8`) through
XDrawPort's colour table (`663388`, 256 bytes) after the runtime aliases
(`255 -> 244`, `0 -> 245`, `8 -> 7`, `9 -> 248`). The bodies `4651e0`,
`4657c0`, `465a70`, `466000` and `466920` and the line routine `4684a0`
index the table with the whole colour DWORD and check no range. The clipped
circle and the line take the fill colour for a negative outline or edge
colour. An index outside 0 to 255 reads the storage beside the table. Below
it lie the eight circle delta vectors of `663328`, whose counts and
capacities (`0x20c1`) give the bytes `c1 20 00 00` in every run (index -1
reads 0, -3 reads `0x20`, -4 reads `0xc1`). Their pointers, and the vector
just above the table (`Vertex4List::s_vinfo`, `663488`), change from run to
run.
[native-palette-spans.js](../../../web/petz/native-palette-spans.js)
`nativeColorTableByte` reads the same bytes where they are the same in every
run and 0 elsewhere, for every body and line.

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

Bunny's ears and Pig's nose match pictures saved by Petz 4's own engine: a port-made
bunny picture has 1,840 to 1,851 pet pixels against the original's 1,842 and differs in 121 to 144
outline pixels, the fuzz noise. No same-seed pixel comparison was made.

## Whisker rendering

The shared renderer draws the original whisker connections in the playroom,
script previews and coat inspector. Without the connections, native
minimum-radius sizing would leave floating dots at the tips.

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
path below removes those stroke approximations. Native tip twitch supports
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

## Native whisker surfaces and endpoint admission

`rasterNativeWhisker({a, b, color, viewport: null})` in
[line-surface.js](../../../web/shared/line-surface.js) supplies the deterministic,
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

## Native whisker twitch with explicit draw inputs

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

Primary-dispatch output snapshots can feed rendering directly, without a
second counter. Tests retain one frame ID across dispatches with serials
`6,6,7`, including the pre-saved-reference skip, and verify different supplied
samples on the repeated serial. A divisible serial still permits a draw on
each eligible invocation; it is not an RNG-deduplication key. Other tests cover
signed wraparound, negative serials, offset views, malformed snapshots and
source mutation after preview construction.

This is still prepared replay, **not the live RNG seed/reseed schedule,
cross-actor draw ordering or live update/presentation loop**. The
[native CRT stream](randomness.md#native-crt-random-stream) can supply its raw draws, but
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

## Bugs

- [Paint selection repeatedly tests the last paint region](bugs/original/paint-selection-retests-the-last-region.md) (original game): The paint-region search tests the last region again instead of the earlier ones.
- [Worn clothes lost transparency after a palette change](bugs/port/worn-palette-transparency.md) (port)
- [A colour outside the colour table stopped the game](bugs/port/a-colour-outside-the-colour-table-stopped-the-game.md) (port): A colour outside 0 to 255 threw where the original reads the bytes beside its colour table.
