# Rendering: size, rotation and anatomy

[Documentation](../../README.md) | [Engine](README.md)

Frame sizing, actor rotations, breed scale profiles, age-dependent scales and anatomy, fatness, the extension and enlargement fields of a breed, added-ball attachment, Move offsets and Project Ball geometry.

### Native frame sizing at neutral scale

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

### Explicit native actor rotations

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
stages in `web/shared/texture-orientation.js`.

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
The research inspector has no control for it and the playroom does not use it
by default. The pet editor's view uses it: its turn, pitch and roll are the
actor rotation of the preview's renderer, with tilt 0
([the pet editor](../interface/pet-editor.md#the-preview)).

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

#### Native automatic tilt

Use `tilt: "auto"` in a body or group-frame actor snapshot to reconstruct
`0x4562a0`, rather than supplying the final BallState `0x4c` value. Numeric
tilt remains the forced-value path and does not read tilt metadata. Automatic
and explicit frames may coexist in one timeline; there is no change to
existing callers that omit actor rotations.

Texture-model responses expose `actorTilt: {base, referenceBall}`.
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

#### Native coordinate modifiers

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

#### BallState-to-geometry bridge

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

#### Native eye-size state offsets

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

#### BallState eye playback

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

### Breed default scale profile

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

### Native age-dependent scales only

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

### Partial age-dependent anatomy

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

## Partial age added-ball lists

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

#### Age-dependent Move union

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

#### Age-dependent Project Ball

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

#### Age-dependent Thin/Fat tables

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

### Native fatness and Thin/Fat sizing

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

### Ear extension and feet enlargement reconstruction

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

### Head enlargement reconstruction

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

### Ball Size Override reconstruction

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
  the partial-anatomy profile applies this to base-ball offsets.

### Head enlargement native evidence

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

### Body and face extension reconstruction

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

### Static leg extension reconstruction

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

### Raw added-ball attachment reconstruction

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

### Native Move offset reconstruction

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

## Project Ball geometry reconstruction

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

## Bugs

- [A saved age or fatness outside 0 to 100 shapes the pet without a limit](bugs/original/age-or-fatness-outside-0-to-100-shapes-the-pet.md) (original game): An edited age or fatness outside 0 to 100 shapes the pet without a limit.

## Research inspector rendering

The `/pets`, `/scripts` and `/textures` inspectors use their own renderer
(`web/shared/renderer.js`), separate from the native runtime. The coat inspector
exposes additional opt-in anatomy and texture paths.

Inspector breed rendering is approximate. Added ear/body geometry uses fixed XYZ
attachments rather than recovered animated local axes. Full textures, fuzz,
paintballs, proportions, Project Ball behavior, random LnZ variation, outline
rules and original drawing order are not integrated into that renderer.
Some breeds therefore differ substantially from the original game.

Nonzero add groups remain hidden because their activation behavior is unresolved.
Optional size-reference offsets use static base-ball sizes. Negative size markers,
including the Dogz tongue marker, remain zero-sized. The optional Linez draw-after
flag is interpreted; the ninth-field outline mode requires the native surface
preview. Other extra fields remain uninterpreted. Model responses expose these
limitations to the inspector.
