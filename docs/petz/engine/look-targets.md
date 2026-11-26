# Look targets, Fudgers and frame feedback

[Documentation](../../README.md) | [Engine](README.md)

How scripts aim a pet's gaze and body: world-look commands, screen-target conversion, grouped Fudger targets, tracked-target refresh, secondary-frame composition and the rectangle and state queries they depend on.

## World-look commands: verified blockers, not skipped effects

The SCP jump dispatcher at `0x4827c7` uses a byte-index table at `0x485450`
and a target table at `0x485360`. Reading those tables establishes:

- `lookAtRandomPt0`, opcode `0x40000019`, reaches `0x484035..0x484109`.
  It resets head/eye state, consumes two raw random samples, selects a point
  from the shell rectangle at CShlGlobals+0x2ac, clears the tracked-sprite
  reference, and calls `SetHeadTarget(point, 0)`. Each coordinate uses
  `(sample >> 2) % span + origin`, with right/bottom excluded. This handler
  has no zero-span fallback.
- `lookAtUser0`, opcode `0x4000001d`, reaches `0x4841e5..0x484252`.
  It resets head/eye state, sets the +0x408 Fudger target to the negative
  current body yaw and +0x4c0 to zero, clears the tracked sprite, and assigns
  head/eye mode fields +0x3240 = 2 and +0x3230 = 0.
- `lookFoward0` (the native spelling), opcode `0x4000001e`, reaches
  `0x484257`. It resets head/eye state, calls `SetHeadTarget(null, 0)` and
  clears the tracked sprite. The null-target branch at `0x480cd3..0x480d12`
  sets targets on four Fudgers (+0x408, +0x4c0, +0x910, +0x9c8) to zero
  and assigns +0x3240 = 1. This is not a no-op.

`ResetHeadEyes` is at `0x47e7d0`; `SetHeadTarget` is at `0x480cb0`.
The similarly named `CharacterSprite::LookAtRandomPoint` and `LookForward`
are **not aliases for these SCP handlers**: the former samples the sprite's
draw rectangle instead, and the latter additionally zeros a different
Fudger (+0x578). Their names alone are not sufficient implementation evidence.
Head/eye channel updates, native screen-coordinate inputs and their geometry
effects still need to be integrated and verified together before enabling these
opcodes. The [explicit screen-target conversion](#explicit-screen-target-conversion)
below reconstructs the target math separately; it does not supply a live
actor's geometry or tracked-sprite lifecycle.

**Verified script look state transitions.** `applyScriptLookCommand` in
[`web/petz/eyelids.js`](../../../web/petz/eyelids.js) applies the three SCP handlers to explicit
runtime state. It does not alias the character-level functions or enable the
opcodes in the bounded trace runner.

- State supplies signed `defaultDistanceDivisor` (actor+`0x3040`), the boolean
  per-call `lookAtUserPending` flag, and `channels` with `headYaw`, `headPitch`,
  `irisX` and `irisY` records. Other state/channel fields are retained.
- Every command restores `distanceDivisor` from that default, clears `headMode`
  (+`0x3230`), `eyesOnly` and `tracked`, and sets the four channels' `mode` to
  `"aim"` with the resulting `target`. Current outputs, velocities, rates,
  enable flags and roll are **not** reset or advanced. `ResetHeadEyes` calls
  `SetEyesTarget(null)`; it is not `Fudger::Reset`.
- Forward sets all four targets to zero and `gazeMode` to 1. User look requires
  `input.bodyYaw` in -128..128, targets its negative with zero pitch/iris
  targets, selects gaze mode 2 and sets the per-call flag. Neither command
  reads geometry or consumes randomness.
- Random look requires `input.shellRect`, `input.geometry` with native
  `neckBall`, `frameOrigin`, `drawOrigin`, and `input.context` with `reverse`,
  cached `bodyAlignment`, `trackingMode` and `yawLimits`. It consumes two
  explicit raw 0..32767 samples in X/Y order and uses the existing target
  conversion with **facing zero** and the **restored** distance divisor.
  Caller-supplied neck/facing/divisor overrides are not used. A one-pixel
  rectangle still consumes both draws. Empty, reversed and signed-overflow
  spans fail explicitly rather than receive a fallback; existing target-math
  numerical limits also apply.

`retargetScriptLookAfterGlue(state, {headingDifference, bodyYaw})` reconstructs
the later block at `0x4851e9..0x485203`. After Fudger updates and a glue heading
correction strictly outside -6..6, an earlier user-look command retargets head
yaw to the negative **corrected** body yaw. It does not advance the head again
that tick, touch pitch/iris/roll, or reselect gaze mode 2. The flag is sticky
through subsequent forward/random commands within the same `PopScript` call;
the scheduler must initialize it to false at the start of each call, as native
`0x4826ef` does. This is not a persistent user-tracking mode.

Tests exhaust all raw random samples, check both signed body-yaw endpoints,
the strict glue threshold and wrapped correction, retained dynamics, cleared
tracking, source immutability and explicit failures. A composition test passes
the resulting targets through supplied easing settings, native BallState
outputs and the head geometry pass: the head moves toward its target rather
than snapping, while neck/body points stay fixed. Checksum-pinned native tests
cover opcode dispatch, reset fields, sampling, setters and glue ordering.
This is evidence for those reconstructed stages, not original-game visual
parity. Live update gates, geometry feedback and script scheduling still need
to be wired before these commands can run in the playroom.

The texture lab has an opt-in **Explicit head-rotation experiment**:
it treats the selected swatch ball as a head ball and applies fixed research
angles to its texture basis only. It does not select native head membership,
move body geometry, update eye tracking, or enable the blocked script commands.

`DoHeadRotation`, `0x456170..0x45628e`, subtracts an optional signed-short
pivot, rotates XY (roll), YZ (pitch), then XZ (yaw), and restores the pivot.
Every stage uses signed 32-bit products and an arithmetic shift by eight.
This order differs from raw animation rotations. `rotateHeadPoint` preserves
that order and overflow behavior for normalized -128..128 research angles.
`RotateBallPoint`, `0x456420..0x456484`, applies this head transform after raw
animation rotation when constructing a head ball's orientation basis.
The coordinate pass at `0x456990..0x456a6c` instead uses the species neck key ball
at +0x87c as pivot, after attachment/projection construction and before scale.
It stores signed-short coordinates and leaves raw rotation bytes unchanged.
The optional head timeline in `rawOrientationTrace` composes the basis
without replacing those bytes; zero-radius frames still freeze texture history.
The default path remains neutral and preserves its existing output shape.

**Explicit body head rotation** applies this coordinate pass and the matching
coat transform together in the textured skeleton experiment. Yaw, pitch and roll
are research inputs; the model helper accepts a bounded per-frame timeline.
The optional **Aim from neutral using native head dynamics** turns those inputs
into targets, starting all three head angles and velocities at zero.
It advances once per preview frame, using the recovered default rate 1000
(10 angle units per update), acceleration time 3, damping 90% and braking 0.
The displayed head-angle values and scrubbing use the same precomputed timeline
as geometry and texture orientation. This does not infer a live saved head pose,
dispatch a goal, or turn the pet toward a real world target.
Native script commands do not yet generate this timeline.
The option is off by default and does not change either playroom's saved pet.
Head enlargement remains a separate option: its pivot is the head ball
(CAT 24 / DOG 52), whereas head rotation uses the neck (CAT 36 / DOG 54).

Texture-model and individual-preview responses include `headRotation` metadata:
the neck `pivot` and sorted head `balls`, including added-ball IDs. A breed
`[Key Balls]` section replaces the master key list rather than merging rows.
Missing or -1 neck keys produce an unavailable pivot; enabling head rotation
then fails explicitly instead of guessing a head center.

Added membership is not just the parent's final head flag:

- `SetBodyAreaDefaults`, `0x46e720..0x46e81c`, starts with the species category
  tables at `0x5aab44` (cat) and `0x5aad5c` (dog). Add Ball operand 11 (zero-based),
  decoded into +0x28 at `0x470c2c`, supplies an explicit area; zero inherits the
  earlier parent's category, including chained attachments.
- Added category-8 head balls inspect their connected Linez in reverse order.
  Neighbor categories other than body (1) and head (8) replace the candidate.
  This happens in added-ball order, before breed body-area section overrides.
  `AddLineSpec`, `0x472dd0`, appends each connection in source order.
- `FixupBodyAreas`, `0x46e820`, marks whisker tips as area 14 and updates added
  storage too. The final `InitAddedBallz`, `0x472880`, restores added categories
  from that storage; it does not retain added-index body-area section overrides.
  Base membership reuses the existing version-gated head-area decoder.

Only included, active group-0 attachments rotate. Omitted base head balls still
move because they can drive lines or attachments; inactive added placeholders
remain untouched. Geometry is stored as signed shorts after each head transform,
then native scaling runs. Radii, raw rotation bytes, palette and whisker
connections are unchanged. Textured and flat-color previews use the same turned
geometry. Clothing, activation of nonzero groups, dynamic eyes, live head targets
and the full AI-driven channel lifecycle remain outside this experiment.

`UpdateFudgers`, `0x485b94..0x485c12`, connects the +0x408/+0x4c0/+0x578
channels to actor fields +0x320c/+0x3210/+0x3214, matching the three
HeadTrackParams fields. `InitScriptSprite`, `0x47cdf2..0x47ce6e`, sets
head yaw to FudgeMode 2 but pitch and roll to mode 1, with the aim defaults
above. `DoFudgeModeAim`, `0x469e64..0x469e8c`, uses direct target-minus-current
for mode 2, whereas mode 1 uses `MinDiffAngle`. Both normalize angular output.
Thus yaw from +120 toward -120 starts at +117, while pitch/roll start at +123.
The browser reuses the tested yaw solver with this one verified difference;
global yaw behavior is unchanged. The native update gate at `0x485b86` checks
ScriptSpriteInitMode (+0x2d5c) is zero. Live lifecycle guards, later target/limit
changes and remaining eye updates are not yet modeled.

## Explicit screen-target conversion

Three dependency-free research helpers in [`web/petz/eyelids.js`](../../../web/petz/eyelids.js)
reconstruct the supported portion of `SetEyesTarget` (`0x480ba0`) and
`SetHeadTarget` (`0x480cb0`), without executing either routine:

- `nativeBallScreenPoint(ball, frameOrigin, drawOrigin)` implements
  `GetBallOffset` (`0x455140`): subtract the native Cartesian frame's signed-short
  X/Y origin from the selected ball's signed-short X/Y, then add the draw
  rectangle's signed-32-bit left/top, with wrapped integer addition.
  Both target routines select species key +`0x87c`, the **neck** ball, not the
  head center or either eye. Callers must supply already-computed native
  Cartesian geometry; browser camera/CSS coordinates are not interchangeable.
- `irisTargetFromScreen(target, {neck, reverse})` returns `{mode:1,x,y}`.
  It subtracts the target from the projected neck, reverses both differences
  when actor+`0x3048` is set, and truncates each difference divided by **-10**
  toward zero. The native signed multiply/shift sequence uses `0x99999999`;
  the float-to-integer thunk at `0x594300` imports `MSVCRT.dll!_ftol`.
  These are aim targets, not immediate iris positions.
- `headTargetFromScreen(target, context)` returns
  `{head:{yaw,pitch}, iris:{mode:1,x,y}}`. Besides `neck` and `reverse`, context
  explicitly supplies `distanceDivisor` (actor+`0x303c`), `bodyAlignment`
  (the normalized correction at +`0x32dc`, not simply body yaw), `trackingMode`
  (+`0x3044`), `facing` (the signed second argument) and `yawLimits:{min,max}`
  (the head-yaw Fudger's +`0x14`/+`0x18`). No saved actor defaults are inferred.

For a noncoincident point, the head routine truncates the Euclidean distance,
performs signed integer division by the divisor, multiplies the quotient by
six, and caps the magnitude to -64..64. It projects that magnitude using
`atan2(deltaY,deltaX)`, cosine and sine, truncating yaw/pitch toward zero.
With divisor 24, distances 23/24/47/48 produce magnitudes 0/6/6/12; distance
263 produces 60 and 264 reaches the cap of 64.

Mode 1 uses the sign of `facing` to select the front/back yaw conversion.
For zero facing, **absolute alignment greater than 64**, not greater than or
equal, selects the back conversion. Other modes subtract alignment directly;
only mode 0 applies the native asymmetric seam correction with strict
`>130` / `<-130` and `<-64` / `>64` tests. This is not ordinary yaw clamping.
Final yaw is angle-normalized. Neither routine writes head roll, changes the
other head-mode field +`0x3230`, clears tracking references, or advances channels.

A null target zeros only the relevant targets and selects iris mode 1 without
needing a context. A non-null point coincident with the neck bypasses both the
distance division and alignment subtraction. A nearby but noncoincident point
whose magnitude rounds to zero still runs the alignment branch.

**Numerical boundary:** screen points and their subtraction use signed 32-bit
arithmetic; reconstructed deltas are limited to -65535..65535 per axis. Within
that domain, both target routines' float32 stores preserve the integer deltas
exactly. Larger deltas fail explicitly rather than pretending to implement the
different X/Y x87 spill behavior. Noncoincident targets with divisor zero also
fail explicitly; the native division has no zero fallback. Inputs and returned
objects are independent. JavaScript trig is used for the head projection;
bit-identical x87 transcendental results at integer truncation boundaries and
dynamic native-game parity remain unverified.

Renderer regressions cover coordinate translation/wrap, signed division and
reversal, null/coincident targets, quadrants, magnitude and seam thresholds,
tracking modes, malformed inputs and composition with the existing iris aim
solver. Read-only native landmarks in `tests/petz/test_eye_update_order.py` pin the
neck lookup, conversion instructions, target setters and thresholds to the
same executable SHA-256 recorded in the eyelid update section.

This trace also verifies a later initialization override:
`PetSprite::InitPetSprite_SetFudgerValues`, `0x4d0db3..0x4d0dda`, sets head yaw
and pitch defaults to **2000, 2, 90, 0** (rate 20, acceleration 10 per update),
not the generic ScriptSprite defaults **1000, 3, 90, 0** used by the existing
explicit head experiment. That experiment is unchanged and is not a simulated
fully initialized pet. The tracked-target refresh sequence is reconstructed
below; character-level roll/reset handling, live geometry feedback and tracking-reference
ownership still require lifecycle reconstruction. The script VM continues to
reject native world-look commands.

## Native grouped Fudger targets

`nativeFudgerChannels` and `setNativeFudgerTargets` in
[`web/petz/motion.js`](../../../web/petz/motion.js) implement the requested-channel table and
`SetAimTarget` writes. The selector is not always a single channel:

| Selector | Selected channel indices |
| --- | --- |
| 0..58 | That individual channel |
| 59 | 6, 7: right/left eyelid closure |
| 60 | 8, 9: right/left eyelid slant |
| 61 | 19, 20 |
| 72 | All 59 channels, in ascending order |
| 62..71, greater than 72 | Empty, matching native dispatch |

The native routine clears the requested list on each call, so selections never
accumulate. Negative selectors take an unsafe native address path and are
rejected rather than emulated.

`setNativeFudgerTargets(channels, selector, target)` takes an explicit 59-slot
array and signed target. Each selected record must supply signed `fudgeMode`,
the native channel-kind field. Native kinds 1 and 2 angle-normalize the target;
other kinds retain the signed target unchanged. This does not infer how those
other kinds should subsequently advance. The returned `{channels, selected}`
contains a new array and copied changed records with `mode: "aim"` and the
new `target`; unselected records are retained. Current outputs, velocities,
limits, rates, enable flags and reset targets are untouched. In particular,
linear closure targets are not clamped to 0..100 at the setter.

`applyNativeFudgerTarget(channels, words, cursor, nextRandom)` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) executes the raw
`setFudgerTarget2` opcode (`0x4000003a`) using the existing native stack operand
reader. It evaluates the selector and then the target exactly once, even for
an empty selection. A grouped target is not resampled for each member.
Returns `{channels, selected, cursor, selector, target}`, with the cursor after
the two operands. Runtime `rand2` consumes the explicit raw provider, not the
research LCG or preparation selector table. Unsupported opcodes, malformed
operands and missing selected channel states fail explicitly without modifying
input snapshots; already consumed external random samples cannot be undone.

The actual final command in CAT 816 variant 15,
`setFudgerTarget2(59, 30)`, is covered by installed-resource tests. Native channel
6 at actor+`0x630` feeds BallState right closure `+0x70`; channel 7 at
actor+`0x6e8` feeds left closure `+0x74`. Both targets become 30, while slants
and other channels retain their state. A composition regression uses explicit
linear easing settings: closure 100 first advances to 83, then passes through
BallState serialization, eyelid pose calculation and the native eye raster.
Its lid coverage lies between the closed and target poses, rather than snapping
directly to 30. Native landmarks pin group dispatch, operand order, target
writes and channel/output mappings.

This adds command-state handling, not live primary scheduling or automatic eye
composition in the playroom. It does not initialize a saved pet's Fudger states,
advance channels inside the target setter, or broaden the yaw-only bounded
trace runner to silently accept anatomical effects.

## Tracked-target refresh before easing

`refreshTrackedLookTargets(previous, input)` in
[`web/petz/eyelids.js`](../../../web/petz/eyelids.js) connects explicit native geometry
snapshots to the target-conversion helpers. It implements the refresh block in
`ScriptSprite::PopScript`, `0x484c8d..0x484cfa`, not the complete script processor.

Verified native sequence:

1. Read the tracked-sprite pointer at actor+`0x3384`. If absent, skip both target
   setters: this is **not** `SetHeadTarget(null)` or `SetEyesTarget(null)`.
2. Sample the target's virtual slot +`0x34`, **`GetHoldPoint`**. A pet's inherited
   `XSprite` implementation (`0x48d490`) computes the signed, wrapped rectangle
   midpoint with truncation toward zero, but other sprite implementations can
   override it. The helper requires the actual sampled hold point instead of
   assuming every target uses a rectangle center.
3. If actor byte +`0x3034` is set, call `SetEyesTarget` at `0x484cb4` and skip the
   head/depth path. `SetEyesTracking` uses the same tracked reference and sets
   this byte at `0x481a32`; there is not a second independent eye target here.
4. Otherwise call `GetIsBehind` (+`0x58`) and `GetIsBefore` (+`0x54`), then
   `SetHeadTarget` at `0x484cf4`. The verified pet vtable uses the base `XSprite`
   comparisons: actor draw bottom **less than** target bottom yields facing +1;
   **greater than** yields -1; equal bottoms yield 0. Comparisons are signed.
5. Only then handle swing (`0x484d08`), process secondary script stacks
   (starting at `0x484d0e`), and update Fudgers (`0x485167`). No-secondary-stack
   and completed-secondary-stack paths both converge on that update.

The alignment correction at actor+`0x32dc` is recomputed **after** the Fudgers:
`normalize(currentBodyYaw - GetAlignment(primaryFrame) + 64)`, stored at
`0x48519f`. Target conversion in this call therefore reads the cache as it
existed at refresh time, not a freshly calculated correction from the upcoming
rendered pose. The later normal geometry path calls `MoveFrameRect` at
`0x485230`. `PopScriptLight` has its own swing/Fudger/geometry sequence without
this tracked-refresh block; it is not interchangeable with a full script call.

The helper's inputs are deliberately snapshots:

- `previous` contains `{head:{yaw,pitch}, iris:{mode,x,y}}` aim targets.
- `input.tracked` is null, or `{holdPoint:{x,y}, drawBottom}` sampled from the
  target. `input.eyesOnly` is an explicit boolean when a target exists.
- `input.geometry` contains `{neckBall, frameOrigin, drawOrigin, drawBottom}`:
  signed-short native ball/frame X/Y and signed-32-bit draw origin/bottom at
  refresh time, **before** the same call's secondary scripts and easing.
- `input.context` supplies the earlier conversion helper's `reverse`,
  `distanceDivisor`, cached `bodyAlignment`, `trackingMode` and `yawLimits`.
  Neck position and facing are derived from geometry, not trusted from context.
  Eye-only refresh needs just `reverse` and does not read either depth value or
  head-conversion settings. No-target refresh does not read geometry/context.

It returns independent `{targets, refreshed, neck, target, facing}` snapshots.
`refreshed` is `"none"`, `"eyes"` or `"head"`; unused sample/facing fields are
null. Eye-only mode retains both head targets. An absent tracked sprite retains
all existing targets and gaze mode, including across successive refresh calls.
Explicit tracking-disable/reset functions may have already changed those values;
this helper does not infer their effects. Malformed active snapshots fail rather
than receive guessed geometry. Existing conversion bounds still apply.

Tests cover translated/moving neck geometry, hold points distinct from guessed
centers, strict/equal/extreme signed depth, eyes-only and no-target gates,
head/eye/lost-target transitions, immutable snapshots and iris-aim composition.
For one moving-neck fixture the refreshed iris X targets are `40,38,36`, and
the existing solver, stepped after each refresh with retained velocity, produces
`10,20,36`. Native landmark tests pin the calls, branches and later alignment
write, not dynamic gameplay or x87 parity.

The shared `stepNativePrimaryUpdate` schedules this refresh after primary
dispatch and before secondary frames/Fudgers. It samples the current pose through
the shared Cartesian cache, but uses the actual actor rectangle, not an unpublished
working rectangle moved by primary alignment. The distance divisor comes from
`state.look`, yaw limits from channel 3, and alignment from the earlier geometry
cache; `input.look.context` supplies the resolved `reverse` and `trackingMode`.
That tracking mode is actor+`0x3044`, not the separate `look.headMode`.
Eye-only refresh changes only iris targets; no-target refresh skips geometry,
conversion settings and target validation. Target setters retain controller
values/velocities, and the later Fudger phase performs easing.

Primary user/forward/random look commands clear tracking before this phase.
Prediction runs the same refresh and supports those commands; restoration
recovers the saved tracked reference, targets, pose and alignment cache without
rewinding shared secondary queues or raw random draws.
There is still no autonomous tracking in either playroom. Live sprite identity,
target acquisition, hold-point overrides, limit/reset updates and draw cadence
remain outside this resolved-snapshot integration. The same-tick pet wrapper can skip the whole base
script call, so refresh must not be invented once per browser render frame.

## Prepared geometry input for tracked refresh

`nativeLookGeometry(model, frame, drawRect)` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) derives the refresh geometry
from an explicit prepared Cartesian pose instead of hand-entered neck and frame
origin values:

```js
const geometry = nativeLookGeometry(prepared, frame, drawRect);
const refreshed = refreshTrackedLookTargets(previous, {
  tracked, eyesOnly, geometry, context,
});
```

Use the prepared pose at the intended sampling phase, native per-frame radii,
complete attachment inventory, and an explicit signed-32-bit
`{left,top,right,bottom}` draw rectangle. The returned
`{neckBall,frameOrigin,drawOrigin,drawBottom}` is independent of those inputs.
The neck ID comes from the existing species `headRotation.pivot` metadata.
Canvas centering, camera rotation, CSS scaling and rendered image bounds are
not substituted for native coordinates.

The frame origin is not the neck or a fixed model origin. Native
`GetCartesianCoordinates` (`0x4564b0`) initializes minima to **9999**, compares
each included signed-short ball coordinate minus its signed radius, subtracts
a **five-pixel margin** in X/Y, and stores the result as signed shorts in the
frame header (`0x456dfb`, `0x456e03`). `GetBallOffset` reads those shorts.
Even zero-radius balls and whisker tips contribute unless omitted; inactive
added groups do not. The `[Omissions]` parser and bounds loop share the byte
array at descriptor+`0x35cc`. This differs from simply bounding rendered pixels.

The adapter uses the existing prepared-model contract: group 0 attachments are
active and other groups remain inactive. It rejects missing native radii or
neck metadata, incomplete attachment inventory, active nonzero groups, sparse
or noninteger coordinates, unapplied script motion/glue timelines, and poses
with no included balls. It retains the native 9999 seed and short wrapping,
rather than using infinite minima or silently clamping geometry. It does not
reproduce the native all-omitted sentinel rectangle.

A deterministic head-turn fixture demonstrates the timing dependency: its neck
pivot does not move, but its frame origin changes from X=-48 to X=-8. With the
same draw rectangle and hold point, the refreshed iris X target changes from
35 to 39. Replacing the pre-easing pose with the final head pose is therefore
wrong even if the neck itself is invariant. Moving the native draw rectangle
later is a separate operation, available through the explicit unglued
feedback helper below rather than being folded into this adapter.

**Remaining lifecycle boundary:** the native target lookup passes the primary
BallState at actor+`0x31b8` to `GetCartesianCoordinates`. That routine compares
the first **57 dwords** against four cached states before rebuilding. On a miss,
it consults five paired frame slots at BallState+`0xb4`/`0xc8` and flag bytes
at +`0xdc`, calling `0x455920` for eligible unequal frame pairs. Those inputs
exist at refresh time, before the secondary-script loop discussed above.
The cache, secondary-frame selection/scheduling, other pose-processing branches
and dynamic group activation are not reconstructed by selecting a browser frame.
This adapter consumes an explicitly prepared snapshot; it does not establish
that a given preview pose is the live game's complete Cartesian state.

Renderer tests cover margin/radius arithmetic, omissions, zero-radius and added
whisker bounds, inactive groups, native integer boundaries, mutation isolation,
frame-specific radii and refresh composition. The existing isolated Edge suite
also checks prepared geometry through iris-target conversion on every frame of
animation 1 for all 32 breeds, alongside its rendering regressions. Native
landmark tests pin the state/cache inputs, omission gates and frame-origin
instructions. These are reconstruction checks, not native gameplay captures.

## Explicit secondary-frame composition

`prepareBodyModel` accepts an optional `secondaryFrames` timeline that
reconstructs the eligible frame-pair operation at `0x455920`. Each primary frame
has an array of zero through five `{reference,target,unrotated}` pairs. Indices
select raw frames from the same input model's inventory, not script IDs or
animation numbers. Pairs run in array order. Identical `resourceFrameIds`
(falling back to legacy `frameIds`, then indices when neither list exists)
skip the operation, even though
distinct frame IDs with identical coordinate data still perform size merging.
Native missing/invalid-resource lookup and inactive slot selection are outside
this interface; callers supply only resolved pairs or an empty array.

For example, with at least two frames:

```js
const composed = prepareBodyModel(base, {
  sizes: true, moves: true, attachments: true, projections: true,
  secondaryFrames: base.frames.map(() => [
    { reference: 0, target: 1, unrotated: false },
  ]),
});
```

Native sizing and rotated Move processing are required. Composition runs before
anatomical adjustments, Move, Project Ball, attachments, head rotation and
scaling. Its new raw positions, rotation bytes and size-change records feed the
existing rendering pipeline and `nativeLookGeometry`; it is not a visual
overlay pasted over a finished pose. Omitting the option preserves existing
preparation behavior. `secondaryFrameStats.applied` counts the pairs actually
applied across the supplied timeline.

Recovered behavior:

- Compute each base ball's `target - reference` XYZ difference without first
  truncating it to a short. When `unrotated` is false, rotate that offset using
  the current primary ball's rotation bytes in native XZ/XY/YZ order. Add it
  to the primary point with signed-short wrapping. Secondary rotation bytes
  are **not** added to the primary angles.
- Subtract reference size-change rows, add target rows, then merge primary
  rows. Ordinary body areas add; area 16 uses a maximum with the nonnegative
  primary change. Duplicate input records retain native iteration semantics.
  Output records are ball-index ordered and use short storage, including a
  nonzero 32-bit accumulator whose stored short becomes zero.
- `[Key Balls]` slots 3, 4 and 5 are **jaw, tongue1 and tongue2**, not head and
  cheeks. With all three present, negative secondary tongue size contributions
  clamp to zero. A positive resulting tongue size enables jaw-relative
  positioning for both tongue balls. The blend computes an integer percentage
  first, then signed division by 100; the resulting tongue record inherits the
  jaw's rotation bytes. A missing role disables this special path.
- The first pair reads the original primary resource while writing a separate
  scratch frame. Subsequent pairs reuse that scratch frame as **both source
  and destination**. Tongue correction therefore observes point changes made
  earlier in the same later operation. Treating every pair as an immutable
  frame-to-frame fold produces different geometry.

Texture-model responses expose `frameComposition` metadata with
`maxSizeBalls` and nullable `{jaw,first,second}` `tongue` roles. Species body
categories share the existing head-membership source, and breed `[Key Balls]`
lists replace rather than merge master lists. The JavaScript stage rejects
malformed timelines, incomplete raw/sizing metadata, noninteger geometry and
overlapping special roles rather than guessing. It handles base-frame data;
runtime group activation, general morphing and opaque BDT bytes remain outside
the experiment.

Evidence is pinned in `tests/petz/test_eye_update_order.py`: scratch reuse at
`0x455991`, delta rotation at `0x455bfd`, short addition at `0x455c15`, area-16
size handling at `0x455b00`, tongue weighting at `0x455d96..0x455dfe`, and
short record emission at `0x455ea2..0x455ed4`. Deterministic tests cover wide
deltas, integer percentage boundaries, tongue enable/disable, repeated-pair
aliasing, size overflow, equal-frame gates and downstream Move/sizing/bounds.
The isolated Edge suite composes and renders real frames for all 32 breeds,
including exact backward scrubbing and composition-to-look conversion.

This does **not** run secondary scripts or select their frame pairs
automatically. Live scheduler/cache integration, additional pose-processing
branches, original-game captures and automatic draw-rectangle scheduling remain
unverified. World-look script commands remain disabled.

## Unglued draw-rectangle feedback

[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) exposes the bounded rectangle
update in `MoveFrameRect` (`0x454b50`) and connects it back to sampled look
geometry:

- `nativeFrameBounds(model, frame)` returns independent `computed` and `cached`
  `{left,top,right,bottom}` rectangles. Both use the same inclusion rules as
  `nativeLookGeometry`: complete static-group geometry, native radii, omissions,
  zero-radius points and the five-pixel X/Y margin. Minima start at 9999 and
  maxima at -9999, matching native initialization.
- Its additional `depth: {near, far, span}` result uses the same included
  balls' Z coordinates plus/minus radius, but **no five-pixel margin** and no
  signed-short truncation. `span` is the native shading denominator.
- `computed` represents the fresh 32-bit BallState bounds. `cached` represents
  restoration from the frame header's signed shorts on a cache hit. They can
  differ at short-overflow boundaries; the helper does not choose or emulate a
  cache entry. Look-point conversion always reads the short header origin,
  even when a fresh bounds query wrote wider values into the BallState.
- `moveNativeDrawRect(drawRect, input)` consumes an explicit `changed` boolean.
  Native code compares the first 57 dwords of the two BallStates; frame-index
  or geometry equality is **not** a substitute. When `changed` is false, the
  helper returns an independent unchanged rectangle without reading glue or
  bounds inputs.
- For changed state, supply a signed `glueBall` selector. Negative values take
  this reconstructed path. Every nonnegative value, including zero, fails
  explicitly: native code dispatches those cases to `MoveFrameRectBall`, not
  this update.

The two active bounds inputs are `currentBounds` and
`previousBoundsAtCurrentTransform`. The latter is deliberately not named
`previousBounds`: native code first queries the current pose, temporarily
copies four transform fields at BallState+`0x40..0x4c` into the previous state,
sets byte +`0x50` to suppress recalculation of +`0x4c`, and queries the previous
pose again. It restores those four fields and clears the byte afterward.
Reusing an old rendered rectangle or sampling the previous pose at its old
transform is not equivalent.

Given those samples, all arithmetic wraps as signed 32-bit:

```text
left = oldDraw.left + currentBounds.left - previousBoundsAtCurrentTransform.left
top  = oldDraw.top  + currentBounds.top  - previousBoundsAtCurrentTransform.top
right  = left + currentBounds.right  - currentBounds.left
bottom = top  + currentBounds.bottom - currentBounds.top
```

The new width/height replace the old rectangle's dimensions. Inverted/wrapped
native rectangles are not silently reordered or clamped. Choose the `computed`
or `cached` sample explicitly according to the query being reconstructed:

```js
const movedRect = moveNativeDrawRect(drawRect, {
  changed: true,
  glueBall: -1,
  currentBounds: currentQuery.computed,
  previousBoundsAtCurrentTransform: rebasedPreviousQuery.computed,
});
const nextGeometry = nativeLookGeometry(nextPreparedPose, nextFrame, movedRect);
```

Here `currentQuery` and `rebasedPreviousQuery` are bounds snapshots whose
transforms and cache outcomes are already established. This example models two
fresh queries; selecting `.cached` models their short-restored bounds instead.
This API does not construct the native BallState, infer `changed`, rebase a
changing actor transform automatically, or move browser pets.

Regression evidence closes two feedback cases. In the head-turn fixture,
the uncorrected next iris X target changes **35 -> 39**; moving the draw origin
restores it to **35** without moving the neck pivot. Enlarging the neck radius
preserves its screen point but raises the actor's draw bottom across a target's
depth: facing changes **+1 -> -1**, and the next head yaw target changes
**-83 -> 11**. Thus rectangle size feeds target selection as well as placement.

Native tests pin the equality/glue gates, transform substitution/restoration,
origin and extent arithmetic, and short cache restoration. Browser tests cover
signed overflow, explicit cache selection, unchanged-state laziness, size
replacement, immutable samples and round-trip stability. The all-32-breed Edge
suite combines secondary frames, head angles, rectangle feedback, next-look
conversion and open-eye rendering with exact scrubbing in a **fixed actor
transform** research trace. Live transform/cache scheduling, glued movement,
automatic planting and original-game parity remain unverified; live world-look
commands remain disabled.

## Cache-backed state and rectangle queries

The explicit bounds API above remains available. For callers with verified
BallState snapshots, [`web/petz/texture-body.js`](../../../web/petz/texture-body.js) also connects
state comparison, cache selection and temporary transform rebasing:

- `nativeBallStatesEqual(current, previous)` accepts two `Uint8Array` snapshots
  of exactly `0x134` bytes. It compares **all** of the first `0xe4` bytes
  (57 dwords), including padding/control bytes, and ignores the trailing
  record. This is byte equality, not frame-index or numeric-field equality.
- `new NativeFrameBoundsCache()` starts with four invalid entries and a
  replacement cursor of zero. Misses fill slots **1, 2, 3, 0**, then repeat.
  Hits scan valid slots from zero upward and do **not** advance the replacement
  cursor or promote entries. This is not LRU.
- `cache.query(state, computeBounds)` snapshots the key **before** calling the
  synchronous miss callback. The callback receives the working state and
  returns a signed 32-bit `{left,top,right,bottom}` rectangle, for example the
  `computed` result of `nativeFrameBounds` for an established prepared pose.
  Hits do not call or require the callback. The result is
  `{bounds, cacheHit, slot}`.
- Both paths write their result into the supplied state's little-endian
  fields at `+0x104..+0x110`. Misses return full-width computed bounds; hits
  restore the cached signed-short bounds. Keys and returned rectangles do not
  alias cache storage. The callback may update known generation outputs such
  as `+0x4c`; this can make an immediate repeat query miss because the native
  cache copied the earlier key.
- `cache.invalidate()` clears all valid entries without resetting the
  replacement cursor. Use separate caches for separate native geometry
  owners. Changes outside the key, such as descriptor data, require explicit
  invalidation; model identity is not silently added to the native key.

`moveNativeDrawRectFromStates(drawRect, {currentState, previousState, cache,
computeBounds})` uses these stages together. It clones the input snapshots,
compares their keys before reading glue or cache inputs, and retains the
unchanged-state gate. Changed, unglued states query current bounds first.
Then the adapter substitutes the **post-query** current transform fields
`+0x40..+0x4c` into the previous working state, sets its byte `+0x50` to one,
and queries it through the same cache. It restores the previous transform
fields and clears that byte to zero, retaining the queried bounds fields.
The returned object contains `drawRect`, `currentState`, `previousState`,
`changed`, `currentQuery` and `previousQuery`; the two queries are `null`
on the unchanged path. It does not mutate the input state arrays.

For glue-capable callers, `cache.queryGeometry(state, computeGeometry)` uses
the same four slots, keys and replacement order. Its miss callback returns
`{bounds, points}`, where bounds are the full-width computed rectangle and
points are dense signed-short `[x,y,z]` triples. Results additionally contain
independent `points` snapshots. Geometry residents can serve ordinary bounds
queries. A bounds-only resident cannot serve a geometry query: this fails
explicitly rather than inventing points or recomputing a native cache hit.
Use geometry computations from the start, or explicitly invalidate a partial
cache before switching. The state-driven normal movement adapter accepts
`computeGeometry` instead of `computeBounds` to populate full geometry residents.
Movement callbacks receive a second argument, `"current"` or `"previous"`,
so callers can supply the corresponding external resource-reference container.

`moveNativeGluedDrawRectFromStates(drawRect, {currentState, previousState,
glueBall, cache, computeGeometry})` reconstructs native `0x454c80`. Equal state
keys skip all glue/cache work. Otherwise it queries previous geometry, current
geometry, and current geometry **again**, saving the first current query's
full-width bounds for the final width/height. The repeated query may hit cached
short bounds or miss after generation rewrites the key; it is not collapsed.
Signed-short Cartesian origins/points keep the selected ball's screen anchor
fixed, with signed32 rectangle arithmetic. If either state's byte `+0xe8` is
nonzero, current `+0x100` receives previous minus current glue-ball Z, also
with signed32 wrapping. The result includes the usual state/movement fields
plus `currentBoundsQuery`; all three query fields are null on the equal path.
The old XY anchor is captured before current queries, but the native Z read
uses the saved cache-slot pointer afterward. If replacement overwrites that
slot, Z therefore comes from its new resident, not a frozen previous point.
`cache.pointAt(slot, ball)` supplies this live-slot read as an independent
point copy, without changing replacement order or restoring state bounds.
Caller state arrays remain unchanged. `moveNativeDrawRectFromStates` delegates
its nonnegative state `+0xa0` selector to this helper without rebasing transforms.
The bounds-only `moveNativeDrawRect` still cannot perform glue.

The cache stores bounds and optionally Cartesian points, not complete native
frame buffers, radius arrays, resource pointers or the full copied native record. The miss callback
must supply geometry at the requested transform and honor generation-control
fields; this adapter does not invent their semantics. Invalid or asynchronous
computations and nested cache operations fail explicitly. Failed computations
do not commit an entry or consume a slot, a deliberate validation guarantee
rather than a reconstruction of native failure handling. Successful earlier
queries remain cached if a later query in a movement operation fails.

Read-only native evidence pins validity checks, key/copy lengths, constructor
cursor initialization, miss-only advancement, pre-generation copying and the
explicit invalidation loop. Browser regressions cover every key byte, tail
exclusion, overflow-boundary hit restoration, mutation timing, eviction,
invalidation, transform restoration and cache-backed head/gaze round trips.
The all-32-breed fixed-transform trace uses **synthetic state packets** to
select its prepared poses, patches verified channel-output fields as described
below, and verifies the subsequent look query hits the current entry.
This verifies the connected cache/rectangle algorithm, not a complete
live actor serializer. Automatic secondary-script selection, live BallState
generation and invalidation timing, full Cartesian buffer caching, glued
movement and native world-look scheduling remain open.

## Verified look-output fields in BallState

`withNativeLookState(snapshot, {headRotation, eyelids, gaze})` and
`readNativeLookState(snapshot)` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) bridge the existing channel
outputs to the explicit state/cache path. They use these native signed
little-endian dwords:

| Output | BallState offset | Actor offset |
|---|---|---|
| Head yaw, pitch, roll | `0x54`, `0x58`, `0x5c` | `0x320c`, `0x3210`, `0x3214` |
| Left, right slant | `0x60`, `0x64` | `0x3218`, `0x321c` |
| **Right, left** closure | `0x70`, `0x74` | `0x3228`, `0x322c` |
| Iris X, Y, mode | `0x80`, `0x84`, `0x88` | `0x3238`, `0x323c`, `0x3240` |

The closure order is deliberately reversed relative to the slants.
`UpdateFudgers` stores match the head packet consumed at `0x456a1a`,
the left/right closure selection at `0x459bd2`, the slant selection at
`0x45a0ef`, and iris mode/offset reads at `0x459c4f..0x459c70`.
The native head/eye Fudger block runs only when actor init mode
`+0x2d5c` is zero. The bridge does not invent that actor-level gate or run
Fudgers itself: supply already-established **current outputs**, not targets.

The writer requires a complete `0x134`-byte snapshot and all ten output
fields. It returns a new snapshot, changing only those 40 bytes. Primary
frame selection, body transform, glue, secondary slots, padding and trailing
fields are preserved rather than filled with guessed defaults. The reader
returns independent `headRotation: [yaw,pitch,roll]`, `eyelids` and `gaze`
values, matching the preparation and eye-rendering APIs.

```js
const currentState = withNativeLookState(currentSnapshot, {
  headRotation: headOutputs[frame],
  eyelids: eyeUpdates[frame].eyes,
  gaze: irisOutputs[frame],
});
const movement = moveNativeDrawRectFromStates(drawRect, {
  currentState, previousState, cache, computeBounds,
});
const currentLook = readNativeLookState(movement.currentState);
```

This is lossless signed-32-bit storage, not angle normalization, closure
clamping or renderer validation. For example, closure overshoot survives the
round trip; rendering applies its own clamp. Unimplemented angle/gaze domains
still fail at the existing preparation/rendering boundary. Iris X and Y are
required even in animated/centered modes because their inactive values remain
part of the native cache key.

All these fields lie within the 57-dword key. Consequently, an eyelid-only
change can cause a cache miss and rectangle resizing even if Cartesian
coordinates are identical. No blanket cache invalidation is needed for these
output changes: older keys remain eligible for hits. This establishes only
key-driven behavior, **not** when changes to external descriptor/resource data
must invalidate native geometry.

Regressions verify exact field offsets, every untouched byte, signed limits,
offset views, immutable snapshots, inactive gaze fields and the same-tick
script gate's actual eye outputs. The all-32-breed trace connects the existing
explicit head-aim, normal-update eyelid and iris-aim traces through these
fields, then uses decoded head angles for pose preparation and decoded eye
outputs for rendering. It checks cache-backed rectangle/next-look feedback,
pixel equality against direct channel outputs and exact scrubbing.
The baseline packet, frame selection, fixed actor transform and chosen
channel schedules are still an explicit experiment, not native live state
generation or automatic look-command execution.

## Stored frame IDs to imported poses

Texture-model responses include `resourceFrameIds`, aligned with
`rawFrames`, `frameRotations` and native size-change records. For an animation,
these are global base-species BHD frame IDs, not local array indices or
animation numbers. Explicit saved-pet frame traces preserve their requested
order and repeats. The existing `frameIds` marker remains unchanged: it is
still `null` for an animation request and the requested list for a trace.

`nativeFrameSelection(model, state)` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) resolves an explicit BallState
against a **distinct-resource inventory**:

- The primary resource ID comes from signed dword `+0x00`. It must be present
  in the imported inventory; it is never substituted with a local frame index.
- Five reference IDs at `+0xb4` and five target IDs at `+0xc8` are paired in
  slot order. A negative member skips the slot. Otherwise, equal IDs skip
  before either resource is resolved, including equal IDs outside the import.
- Active pairs resolve to local composition indices. Bytes `+0xdc..+0xe0`
  select `unrotated`; every nonzero byte is true, not just one.
- The return value is `{primaryId, primary, secondaryFrames, skipped}`.
  Active records contain `{slot, reference, target, unrotated}`. Skipped
  records contain `{slot, reason: "negative" | "equal"}`. Assign
  `secondaryFrames` to the existing composition timeline at `primary`, and
  use that index when sampling the resulting prepared pose.

The decoder requires explicit, unique `resourceFrameIds` for 1..256 imported
frames. A repeated-frame playback trace is not a distinct-resource inventory;
it must not be treated as an ambiguous lookup table. Existing explicit-index
composition still accepts repeated resource IDs and skips equal-resource
pairs. When available, `resourceFrameIds` is authoritative for that equality;
Models without that field retain the fallback behavior.

Native `GetCartesianCoordinates` calls the required primary lookup
`0x451f80`. Eligible secondary slots instead call `0x451ef0` with reporting
disabled, and skip a confirmed null result. That lookup searches linked
resource ranges, not merely the currently imported animation. Therefore this
adapter **throws** when an active ID is absent from the import, reporting
unknown native availability. It does not silently claim that the game lacked
the resource, drop the pair, or invent coordinates.

Further read-only evidence connects the stored slots to the secondary-script
loop: plain frame tokens write the reference and target at
`0x485110..0x48511c`; completion clears both to -1 at
`0x484d90..0x484d99`; the loop copies the orientation flags afterward.
The frame-selection adapter itself does not dispatch scripts or load resources.
Explicit secondary scheduling is integrated into `stepNativePrimaryUpdate`
below; it is not automatically enabled in the live playroom.

The all-32-breed trace writes actual imported BHD IDs into its explicit
state packets, resolves their primary/secondary selections, and uses those
selections for composition and cached bounds queries. Tests also cover
noncontiguous IDs, slot holes, non-boolean flag bytes, negative/equal gates,
unimported resources, ambiguous inventories, native size propagation and
unchanged source data. The baseline state, scheduling, remaining transform
inputs and external invalidation timing still require reconstruction before
live world-look commands can be enabled.

## A script's look-at and hold targets

PopScript `4826c0` asks its hold target (`+3374`) and look-at target (`+3384`)
for `+34` GetDrawPoint. It also asks the pet itself for `+34`, `+54`/`+58`
(which ask the target's `+28`), and for `+c0`, `+c4`, `+c8` and `+d0`. Each of
these slots has one body in all 612 AlpoSprite classes of Petz 5.exe and the
Resource modules:

| Slot | Body |
| --- | --- |
| `+28` | `420c10`, the live draw rect at `+140` |
| `+34` | XSprite::GetDrawPoint `48d490`, the rect's middle |
| `+54` | `420c30` |
| `+58` | `420c60` |
| `+c0` | `480a70` |
| `+c4` | SetHeadTarget `480cb0` |
| `+c8` | SetEyesTarget `480ba0` |
| `+d0` | MakeFocusRectBall `47f6f0` |

`native-alpo-sprite-tables.js` lists the AlpoSprite table of every one of these
classes: 116 EXE addresses, and 496 tables in 392 Resource modules, each module
identified by its file SHA256. `native-frame-point-virtuals.js` answers these
slots for every listed table. Each table object's verdict is kept in a
WeakMap, so a caller pays one lookup.

BounceDock's target point (`4fd460`) asks a target that is not a pet for its
`+f8` when the dock's selector is not -1. `+f8` is ScriptSprite::GetBallPoint
`47f0c0` in all 612 classes. It finds the ball's offset in the sprite's Ballz
(`+3080`, frame `+31b8`) from the draw rectangle. Frame constraints and
BounceDock answer it for every listed table, not only for the pets and the
Mouse; a slot that no table answers stops the game at
`invokeUnknownNativeBounceDockVirtual`. Which non-pet
targets reach this branch in play has not been observed.

`+34` is routed likewise for every listed table. The inventory includes the
Family Room's five scenery actors (four classes): Area `+c6c` Sprite_Fire
(`6a14`), `+c70` Sprite_WinF, the Window (`6d80`), `+c74`/`+c78`
Sprite_FR_Weather, Snow and Rain (`66a0`), and `+c7c` Sprite_DayToCloudy_FR
(`70c4`) (`native-family-room-background.js` names the `+c6c` kind
`'background'` and the `+c7c` kind `'fire'`), together with the weather sprites
and particles, the Heart, footprints, garments and the Banner. The case that
showed the need is a pet on a Family Room ledge whose script looks at the
Window: with `+34` unrouted for `Area/Family Room.env:rva0x6d80` the game
stopped with "Native frame point virtuals require
invokeUnknownNativeFramePointVirtual".

The Petz 3 and Petz 4 legacy garment modules are not installed and were not
audited.

Tests: `tests/petz/native-frame-point-alpo-tables.test.mjs` uses the original
Family Room module and the Calico breed: a pet pops a script that looks at the
Window, and every inventory table answers.
`tests/petz/test_native_alpo_sprite_tables.py` pins the RTTI audit, the inventory
and the bodies. `tests/petz/check_browser_native_family_room_ledges.py` is the
browser soak (see
[Family Room ledges and scenery look-ats](../testing/rooms-kitchen-and-family-room.md#family-room-ledges-and-scenery-look-ats)).
