# Eyelids, eyes and irises

[Documentation](../../README.md) | [Engine](README.md)

The original eyelid, circle and iris drawing, its materials, the normal-update eyelid slice and the easing and blink feedback, with the opt-in native renderer of the port.

## Eyelids: opt-in native circle and iris rendering

The texture lab has an opt-in **Rendered eyelids and irises** pass.
These are not just additional skeleton frames. The original `DrawEyeball`
(`0x459ba0..0x45a569`) draws the iris, adjusts its placement against the lid
edge, then draws a colored, rotated partial circle over the eye.
`EyelidInfo::Init` (`0x46d960`) reads color/material information separately.
The pose helper remains separate from rendering. Zero-fuzz circle coverage,
rotated lid scan conversion and iris displacement are implemented for the
neutral preview camera. Automatic blinking and the live actor lifecycle remain
unimplemented; neither playroom enables this experimental pass.

To see it on a real breed, open `/textures`, enable **Apply native frame sizing**,
expand **Rendered eyelids and irises**, enable its checkbox, choose an expression,
and load the skeleton. It works in both textured and flat-color views and follows
the optional explicit head rotation/aim timeline. Frame scrubbing reconstructs the
same pixels in either direction. Expressions supply static values unless the
explicit eyelid-easing experiment is enabled; neither restores runtime state.
Closed/wide-open start from the normal slants in this UI.
Changing eye, gaze or expression controls invalidates loaded and pending previews.

The texture/individual model's `eyes` metadata identifies left/right eye and iris
balls, their render colors and the eyelid color/material. Species `[Eyes]` defaults
are CAT right/left 15/14 with irises 28/27, DOG 32/8 with irises 38/14.
A complete breed `[Eyes]` section replaces those pairs.
Eyelid color defaults to 244 (`0x46ea5f..0x46ea70`); explicit
`[256 eyelid color]` values use `EyelidInfo::Init`'s aliases before circle-render
palette aliases. Malformed or unsupported metadata fails explicitly.

Rendering details:

- `_initStaticCircleLookup`, `0x464870..0x464b95`, supplies symmetric
  zero-fuzz scanline spans. Edge coverage uses the circle integral and a
  half-pixel area threshold, not a browser arc or center-distance mask.
  The first candidate uses the circle intersection; subsequent candidates
  integrate each whole pixel separately. Large circles can trim several pixels.
  Nonzero fuzz tables additionally consume native randomness; they are used by
  the optional native eye-material pass below, not by the baseline eye raster.
- A radius `r` circle uses the native `2*r - 1` lookup size inside a `2*r`
  image extent. Supported radii are 1..64; zero-radius eyes do not draw.
  These exact eye images replace the old generic eye/iris ball draws without
  changing other body circles, depth ordering or saved models.
- `XFillCircleEx` routes the eyelid's -4 mode through
  `NormalizeAngle(128 - edgeAngle)` to `XFillRotatedCircle`, `0x4651e0`.
  Its cutoff is `trunc(2*r*closure/100) - 1`. Cutoffs below one draw nothing.
  Near-horizontal angle branches use row spans; other angles increment a
  tangent-based intersection and round it away from zero per scanline.
  DIB bottom-up rows are converted to browser top-down coordinates.
- `DrawEyeball`, `0x459c18..0x459cd4`, derives the iris offset from the projected
  eye/iris centers, applies the gaze mode below, and truncates its radial clamp to the eye radius.
  `0x45a2e3..0x45a4da` pushes the iris away from a closing lid using rounded
  sine/cosine displacement. Iris pixels are intersected with the white-eye
  circle, then the lid is drawn last so the iris cannot show through it.

The pass requires native frame sizing and neutral global actor/camera yaw.
Each eye independently respects head membership. Unsupported camera changes
fail before drawing. The baseline eye pass remains zero-fuzz and unoutlined.
Dynamic eyelid material adjustments and world-target tracking remain absent.
[State-driven eye-size offsets](rendering-size-and-anatomy.md#native-eye-size-state-offsets) are available
through the explicit BallState bridge, not automatically scheduled by this inspector. Other body
coverage/depth limitations still apply; this is not a claim of complete visual parity.

### Native eye and iris materials

Enabling **Native ball fills and fur/fuzz** together with **Rendered eyelids and
irises** selects `rasterNativeEye`. With native surfaces off, the baseline eye
images and their placement remain unchanged.

The native material pass follows the verified draw order:

1. Draw the eye's own fill/coat, fuzz and outline using the ordinary native ball
   raster. The supplied eye outline modes are 1, 2 and 3.
2. Position the iris using the existing gaze/lid displacement. Draw its fill,
   edge color, fuzz and outline through the shared parent-clipped circle path.
   Supplied iris modes 3 and 4 produce thick colored rings around their fills.
   Parent row insets protect thick eye outlines; the iris is not merely clipped
   against a generic alpha mask. Unlike paintballs, irises can draw on parents
   smaller than four lookup pixels.
3. Draw the rotated lid last, with **zero fuzz and no parent clip**, using the
   eye's already-clamped rectangle extent. It can overwrite the eye outline.
   Odd extents from fuzz clamping use their actual extent for lid coverage,
   rather than inventing a rounded radius.

`DrawEyeball` copies the iris definition's outline, fill/edge colors and fuzz,
and installs the eye as its parent (`0x459d9c..0x459dd5`). Its texture pointer
stays zero (`0x459d02`): iris texture-list entries do **not** make this native
draw sample a coat. Parent eye coats still work, and flat/textured toggles
invalidate the eye image cache. Iris-only coats are not requested by the eye
pass. The iris is drawn directly when the lid is open (`0x459de5`), or after
lid displacement (`0x45a4e4`).

The final lid draw clears fuzz and the parent pointer, sets outline mode -4,
and calls the rotated-circle path (`0x45a525..0x45a55e`). The exported eyelid
`material` value is retained; no unverified dynamic effect is inferred from it.
Eye surfaces preserve fuzz padding and native offsets when placed on the body;
they are not stretched back into the nominal radius square.

When paintballs are enabled, the eye pass reuses the prepared parent surface
including its markings, instead of rerasterizing a clean eye. This preserves
the native order: parent circle (`0x4596ae`), parent paintballs (`0x4596df`),
then `DrawEyeball` (`0x459705`) with iris and lid. Iris and lid composition
copies the parent's pixels; it does not mutate the cached parent surface.
Markings remain visible outside the iris and open lid and are covered by a
closed lid. Hidden eyes do not draw or request paint-only coats.
Iris-parent markings are retained in the model but skipped with the eye pass,
matching native dispatch rather than rejecting the model or painting the iris.
The main loop compares both iris IDs at `0x459414..0x459426` and jumps to the
next ball at `0x459799`, bypassing ordinary ball/paint rendering. `DrawEyeball`
draws clipped iris/lid circles directly; its open and closing paths return
after those draws (`0x459de5..0x459df2`, `0x45a55e..0x45a56b`) without an
iris paintball pass. Skipped marks request no coats, retain their original
definition indices and shaded material rows, and produce null prepared paint
frames without advancing persistent texture offsets. Eye-parent paint still
draws normally. With the separate eye pass disabled, standalone iris balls and
their marks remain available for inspection. Malformed marking data still fails
validation; dispatch suppression does not sanitize invalid definitions.

Tests cover exact thick-ring pixels, tiny parents, all eight fuzz levels,
fuzz-capped extents, parent row insets, lid precedence, original-resolution eye
coats, texture requests, image-cache invalidation, replay and exact baseline
opt-out. The supplied eye/iris fuzz values are zero or negative (clamped to
zero); positive fuzz is covered with explicit synthetic fixtures.
The animation-1 browser fixture covers all 32 breeds and 704 frames: all
**1,408 eye images** differ from the unoutlined baseline, and **273,920
closed-lid pixels** retain the lid color with no iris leakage. Existing paintball
and original coat-texel counters remain unchanged.
Layered-highlight eye parents and clipped iris modes other than -1 or integer
thickness modes fail explicitly. Dynamic
palette/material changes and full native viewport/depth scheduling remain open.

**Iris direction mode** exposes the recovered native gaze stage:

| Native mode | Preview choice | Offset before radial clamping |
| --- | --- | --- |
| 0 | Original animated iris position (default) | Projected iris center minus eye center |
| 1 | Add explicit native eye offset | Animated offset plus the X/Y eye-target channel outputs |
| 2 | Center before eyelid adjustment | Zero, discarding the animated offset |

`DrawEyeball`, `0x459c4f..0x459c7e`, reads mode from BallState+0x88.
Mode 1 adds BallState+0x80/+0x84, corresponding to actor+0x3238/+0x323c;
mode is actor+0x3240. Mode 2 zeroes both offsets before continuing.
Only those three modes are exposed; unknown modes fail rather than receive
invented semantics. Offsets are native drawing units (right/down positive),
not browser CSS pixels or world targets.

`irisGazeOffset` in `web/petz/eyelids.js` performs this stage without modifying
the source offset or gaze settings. `BaseTexturePreview` accepts an optional
`gaze` alongside `eyelids`, for example `{mode:1,x:12,y:-4}` or `{mode:2}`.
It requires the native eye pass, precomputes each eye's adjusted offset from
the final frame geometry, and validates all active-eye frames before playback.
The original iris-ball geometry and all non-eye parts, including breed ear
attachments, remain unchanged. Later mutation of a caller's gaze object
cannot change a prepared preview.

`gaze` also accepts a timeline with one explicit mode object per model frame.
Empty, short, sparse or null-entry timelines fail before playback. Each entry
is applied to that frame's final geometry; mutating the input timeline or its
objects after construction cannot alter cached eye pixels.

Mode-1 input offsets are restricted to -32767..32767; combined offsets must
also fit the existing overflow-safe iris raster domain. Centering does not
bypass closing-lid displacement: for radius 10, closure 80 and lid angle 0,
the centered iris is subsequently displaced to `[0,6]`. Likewise adding
`[-30,40]` to an animated `[30,-40]` yields `[0,0]` **before** clamping, not
a shift applied to an already clamped iris. Both cases have exact regressions.
Browser checks cover all 32 breeds' gaze raster pixels after head rotation,
immutable option capture, pending-load cancellation, invalid inputs, backward
scrubbing and restoration of the default animated position.

**Aim iris offsets from zero using native eye channels** adds optional
mode-1 channel dynamics. `irisAimTrace(initial, target, frames)` in
`web/petz/eyelids.js` accepts explicit `{x,y}` pairs and 1..256 updates, retaining
independent X/Y velocity. It emits `{mode:1,x,y}` entries after each update;
the first frame is not an extra pre-update sample. Inputs/frames do not share
mutable state. Both coordinates are bounded to -32767..32767.

Native evidence:

- `InitScriptSprite`, `0x47cf23..0x47cf76`, initializes linear
  `eyeTargetX` at actor+0x910 and `eyeTargetY` at +0x9c8, using
  `SetDefaultAimRate(1000,1,90,0)` for both. The names are stored at
  `0x64330c` and `0x643300`; reset targets are zero.
- The shared aim arithmetic converts this to rate 10, acceleration 10,
  damping .9 and braking 0. These are linear channels, not normalized angles.
- `UpdateFudgers`, `0x485cb0..0x485d08`, reads the current outputs from
  actor+0x3238/+0x323c, conditionally advances the corresponding Fudgers and
  writes the results back to those fields.
- From zero toward `(35,-23)`, the first three post-update outputs are
  `(10,-10)`, `(20,-23)`, `(35,-23)`. Native capture considers the retained
  velocity, so the final X snap is 15 despite the velocity limit of 10.
  This is not a generic constant-speed interpolation.

The inspector captures the requested target/aim flag before loading, reports
current offsets and the target separately, and precomputes a deterministic
timeline for backward scrubbing. It starts from zero offsets/velocity and
performs exactly one explicit aim update per preview frame. Disabling it
restores the existing static-offset behavior; animated and centered modes
ignore the optional aim setting. Browser checks cover these controls,
pending-load invalidation and actual per-frame eye raster output across all
32 breeds, retaining the ear and saved-copy regressions.

Further target research establishes that `SetHeadTarget` stores the projected
head-point-minus-target differences as float32, and the constant at `0x5aa910`
is **-1.0**, applied when actor+0x3048 is set. Its semantic flag name remains
unproven. The conversion at `0x594300` imports `_ftol`; the signed
multiply/shift sequence at `0x480dbd..0x480dd4` implements negative integer
division by ten with truncation toward zero. A separate arithmetic check
covered 212,889 signed samples, including INT_MIN/INT_MAX and quotient
boundaries. This does not implement the full projected-target/head-angle path.

This is a rendering/channel experiment, not automatic gaze. `SetHeadTarget`
also converts actor/screen coordinates, updates head channels and uses live
flags; the original look opcodes remain unsupported rather than being reduced
to this one operation. `CalcEyeDir` rotates and averages eye-basis vectors;
its name alone does not establish world-target conversion.

`eyelidPose` in `web/petz/eyelids.js`, over the rules that Babyz shares
in `web/shared/eyelids.js`, implements the independently recovered
pose portion (`0x459df3..0x45a2df`) for explicit raw eye rotations, optional
head rotation and neutral global actor rotation:

- Both eyes contribute their rotated up and across basis vectors. Components
  are averaged with truncation toward zero (`0x45b3c0`), not selected from
  just the eye currently being drawn.
- Closure is clamped to 0..100. Zero bypasses the lid pass entirely.
- Up-vector inclination selects the up/across edge-angle calculation at
  absolute thresholds 64 and 192, with integer interpolation between them.
- Slant is mirrored between left and right and reduced as closure increases.
  Adjusted slants of absolute value at most 9 enter a separate compensation
  branch using the across-vector inclination.
- Positive small-slant corrections can also increase closure. The native
  single-precision multiplier at `0x5a9598` is preserved; the result is rounded
  away from zero. Final inclination compensation clamps nonzero lids to 1..100.
- The result is an adjusted closure and normalized edge angle, **not** the
  percentage of pixels covered. Conversion to pixel height and native circle
  scan conversion are later operations.

This can produce asymmetric results even from symmetric inputs. For neutral
eye bases and normal targets (closure 20, slant 10), left output is closure 25,
angle +8, while right is closure 20, angle -8. Do not "correct" that asymmetry
by replacing the native small-slant branch with generic easing.

`CharacterSprite::EyesNormal` through `EyesTired`
(`0x4b74d0..0x4b7648`) set the following Fudger **targets**:

| Expression | Both closure targets | Both slant targets |
| --- | ---: | ---: |
| Normal | 20 | 10 |
| Closed | 100 | Unchanged |
| Wide open | 0 | Unchanged |
| Sad | 30 | 40 |
| Mean | 30 | -40 |
| Pleased | 65 | 20 |
| Tired | 70 | 10 |

The initialization strings identify +0x630/+0x6e8 as right/left eyelid
height and +0x7a0/+0x858 as right/left tilt. These named CharacterSprite
methods do not establish SCP opcode semantics by themselves.
The **Native eyelid pose probe** on `/textures` copies expression targets
into explicit static inputs and reports the calculation. It does not animate
the Fudgers, draw pretend lids, infer saved expressions, or change pet storage.
Malformed input clears the previous result and produces an explicit error.

`PetSprite::HandleBlinking` (`0x51d770..0x51d8cb`) is separate again:
when its countdown expires it stores actor+0x322c, assigns both closure
outputs 100, and schedules `(rawRandom >> 2) % 2 + 2`. On reopening it copies
that single stored value to both eyes and starts with
`(rawRandom >> 2) % 100 + 30`. Positive countdowns only decrement and return;
the next zero-count call changes state. Reopening also has additional
shell/actor/brain-dependent branches, implemented by `stepBlink` in
`web/shared/eyelids.js`, which Babyz also uses:

- The primary PetSprite vtable is `0x5b7e28`, confirmed by its constructor
  at `0x4cfb23`. Slots +0x2b8, +0x310, +0x4f0 and +0x820 resolve to
  `percentChance`, `AreWeAsleep`, `HandleBlinking` and `MapAndPlayPetSound`.
  The native update environment routes +0x820 (`56e230`) to the recovered
  alert-action body. A natural two-pet run first reached the fullness/fatness
  branch at update 3,684.
- When the special flag at actor+0x3e35 is set, shell+0x30 is nonzero and
  the pet is awake, reopening dispatches sound type **10**, then independently
  samples a 50% chance to double the countdown and a 5% chance to clear
  the flag. The flag's behavioral meaning and sound's name are not established.
- Otherwise, fullness >=98 **or** fatness >=90 allows a 10% chance of
  dispatching sound type **4**. These are XBrain records 1 and 2 respectively.
- Chance tests use `(rawRandom >> 2) % 100 < percent`, not an inclusive
  boundary. Sound dispatch occurs before the special-branch chance draws;
  the explicit callback can consume randomness before those draws.

`stepBlink` accepts explicit state/context and random/sound callbacks. It
returns new state without mutating its inputs. Callback errors propagate;
external sound/random side effects cannot be rolled back.

Enable **Apply native blink layer (explicit timing)** within **Rendered eyelids and irises**
on `/textures` to preview a deterministic frame-aligned timeline. Each frame
performs one controller update; the initial phase is open. The initial countdown
defaults to 4, and explicit raw close/reopen samples (0..32767) are repeated
at each transition. With both samples 0, zero-based frame 4 closes with
countdown 2 and frame 7 reopens with countdown 30. Backward scrubbing reproduces
the same pixels. Timing changes invalidate any loaded or pending preview.

This bounded trace fixes the special flag off and fullness/fatness to zero,
so it emits no audio. It does **not** use the script VM's research RNG as a
native random generator, infer saved eye state, or establish the original
actor's update/draw scheduling or blink initialization. Blink-only mode does
not advance intervening eyelid Fudgers; the separate explicit experiment below does.
During a positive countdown the original controller does not reassert closure
100; live Fudger updates may therefore affect it. Blinking remains opt-in in
the texture lab, not autonomous pet behavior in either playroom.

Native call-site inspection establishes these narrower facts:

- `PetSprite::RunUpdate` receives the Host subobject, subtracts `0x3430`
  to obtain the primary actor, and calls `HandleMiscEnvironment` at
  `0x4d315f`, then `HandleMiscLayering` at `0x4d3169`. The latter calls
  `HandleBlinking` first. Petting and biorhythm handlers occur later in
  this path; other paths can bypass this block.
- `UpdateFudgers` is primary-vtable slot +0x124. It reads the current left
  closure output at +0x322c and right output at +0x3228, conditionally calls
  `Fudger::InternalUpdate`, and writes the resulting outputs back
  (`0x485c6a..0x485cb6`). Thus a prior blink output can become a Fudger input;
  these are not independently stored visual overlays.
- Fudger updates also occur through `PopScriptLight` at `0x48261a` and the
  script-processing call site at `0x485167`. A controller-only timeline does
  not reproduce these additional updates. Complete ordering against script
  advancement and drawing still needs reconstruction before live integration.

## Verified normal-update eyelid slice

The dependency-free `petEyelidUpdateTrace` research helper in
[`web/petz/eyelids.js`](../../../web/petz/eyelids.js) reconstructs a narrower sequence:
**blink, then explicitly supplied state-script attempts**, not one Fudger step
per rendered frame. This is separate from the texture lab's unchanged
aim-before-blink experiment below; neither is enabled in the playrooms.

Read-only inspection of the supplied executable (image base `0x400000`, SHA-256
`908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab`)
establishes the following:

- After the normal-path layering/blink call, `RunUpdate` reaches the state
  machine at `0x4d31c2..0x4d31ce`. Host+`0x8d0` is primary+`0x3d00`.
  Its vtable at `0x5b7dc0` maps slot +`0x10` to `UpdateState` (`0x48fd00`),
  which dispatches through slot +4 to `PetSprite::Dispatch` (`0x4d33c0`).
  That calls `SBehaviorRegistry::DispatchState` at `0x4d33e5`.
  For a concrete state call site, `StateMaltoscript::Execute` invokes the
  pet's script wrapper at `0x50502a`. This does not mean every state calls it.
- `PetSprite::PopScript` (`0x4d35d0..0x4d3613`) compares actor+`0x3e18`
  with shell+`0x368`. Equal values return true without calling the base
  script processor or writing its output-result pointer. Otherwise it calls
  `ScriptSprite::PopScript`, writes that result, and stamps the shell tick
  only if result bit 0 is clear. It returns false even if bit 0 is set.
  Completion therefore permits another base-script call that tick; the guard
  is not an unconditional "once per frame" rule.
- The base script path updates Fudgers at `0x485167`. Eye outputs modified
  by the earlier blink become the current values for the enabled aim channels.
  Skipping a script attempt does not undo or suppress the separate blink call.

The helper takes initial/target eye values, an ordered array of
`{shellFrame, scriptResults}` updates, and explicit
`{lastScriptFrame, initialCountdown, closeSample, reopenSample}` options.
Each script-result entry represents an attempted wrapper call with a supplied
base-call result; a gated attempt ignores it and reports `skipped: true`,
`result: null` (no output write). Snapshots include eyes and velocities after
blinking, after each attempt, and at the end of each update, plus the retained
stamp/countdown/transition. Inputs and snapshots are not mutated or shared.
Signed 32-bit ticks/results, dense arrays, 1..256 updates and at most 32 attempts
per update are required. Zero attempts still permits one blink-controller call.

This bounded projection assumes fixed targets, all four default eyelid aim
channels enabled, initial zero velocities, a stable shell tick during each call,
and the same sound-free blink context as the existing preview. It does not
execute scripts, infer their results, replay intervening handlers or recover
actor initialization. With neutral eyes, countdown zero, random samples zero
and one non-completing script call on each distinct tick, closure outputs are
`83, 51, 39, 20`; the unchanged aim-before-blink experiment starts
`100, 83, 51, 20`. Both use the same aim/blink kernels.

Renderer regressions cover that distinction, completion-bit retries, same-tick
skips, no-script updates, signed tick rollover, velocity feedback, independent
snapshots and budget/input rejection. The opt-in standard-library native
landmark tests read the original only as data, without Capstone or native execution:

```powershell
$env:PETZ_GAME_DIR = '<Petz 5 installation>'
python -m unittest discover -s tests -p test_eye_update_order.py -v
```

These pin vtables, calls, state-machine offsets, stamp branches and eye-output
read/write sites to the verified executable revision. They do not prove dynamic
gameplay parity. Earlier handlers, state transitions, `PopScriptLight`, live head
and iris target inputs, exceptional update paths and drawing cadence remain
outside this slice. Live head/eye integration is still blocked on those traces.

## Explicit eyelid easing and blink feedback

**Advance native eyelid Fudgers (explicit frame order)** on `/textures`
adds the native linear aim solver to the eye preview. It starts both closure
outputs at 20, both slants at 10 and all four velocities at zero. The selected
expression becomes a target instead of an instantaneous pose. These are
explicit experiment inputs, not reconstructed saved or initial actor state.

Each preview frame advances the four eye channels, then optionally performs
one blink-controller update. The blink's closure outputs feed the next
frame's aim inputs; velocities are retained across closing and reopening.
This is an explicitly chosen sequence of recovered operations, **not a claim
that every native rendered frame runs them in this order**. Disabling easing
preserves the previous static-expression and blink-only behavior. Input
changes cancel pending/loaded previews, and scrubbing is deterministic.

Verified controller details:

- `InitScriptSprite`, `0x47ce73..0x47cf1e`, initializes both closure channels
  as linear FudgeMode 0 with `SetDefaultAimRate(5000, 3, 90, 0)`, and both
  slant channels with `(1000, 3, 90, 0)`. The rates become 50 and 10 per
  update; acceleration is rate/3, damping 0.9, braking zero.
- The later `XTrans`/`YTrans` setup reuses +0x858, but the final write at
  `0x47cfbe` restores rate 1000, acceleration 3, damping 90 and braking 0.
  `InitFudger` (`0x469b10`) writes the linear/circular mode only. No inferred
  meaning is assigned to those reused names.
- The constructor (`0x469a40..0x469b0e`) initializes velocity to zero and aim
  enabled, with bounds INT_MIN through INT_MAX-1. Closure reset targets are
  30 and slant reset targets zero in this setup; reset targets are distinct
  from the preview's selected expression and explicit starting values.
- Linear aim uses direct target-minus-current at `0x469e89`, without angular
  normalization at `0x46a16a..0x46a188`. The shared `advanceAim` kernel in
  `web/shared/fudger-aim.js` retains the existing yaw/head solver's stopping-distance,
  capture, acceleration, signed half-away rounding and damping arithmetic.
  Yaw/head callers still apply their original difference and normalization rules.
- `eyelidAimTrace` in `web/petz/eyelids.js` accepts explicit initial/target values
  and 1..256 updates, optionally with the existing explicit blink timing.
  Initial/target closure inputs are limited to 0..100; resulting closures are
  not prematurely clamped. Slants must remain in the eye renderer's -128..128
  research domain. Later actor-specific limits/modes and other Fudger modes
  are not simulated.

Exact regression fixtures from the recovered arithmetic:

| Experiment | Successive output values |
| --- | --- |
| Closure 20 toward 100 | 37, 69, 81, 100 |
| Closure 20 toward 0 | 3, 0 |
| Slant 10 toward 40 | 13, 19, 28, 33, 41, 45, 45, 42, 40 |
| Normal targets, default blink timing, closure frames 4..7 | 100, 83, 51, 20 |

Slant overshoot is intentional, not a generic ease-to-target replacement.
The blink can remain in its holding phase while a subsequent aim update
reduces closure. All 32 breeds are checked against equivalent per-frame
static eye states in flat and textured rendering, alongside exact UI
timing, overshoot, backward scrubbing, opt-out and save/audio isolation tests.

The live scheduler has another gate: `PetSprite::PopScript`
(`0x4d35d0..0x4d3616`, exclusive end including RET, primary slot +0x4a0) skips script processing when
actor+0x3e18 equals shell+0x368. Otherwise it calls `ScriptSprite::PopScript`
and records that shell field only when result bit 0 is clear. State-machine
handlers call this wrapper. This further prevents treating one rendered
frame as an unconditional native Fudger update.

This wrapper is reconstructed as `createNativeFrameUpdate(...).popPetScript(output)`
in `web/petz/native-frame-update.js`, around the existing mutable command/frame pipeline.
Its boolean return means **skipped**, not action completion: a skipped call leaves
`output.value` untouched. An executed call stores the frame-result mask there,
then rereads the shell tick only if primary completion bit 0 is clear. Completion
therefore permits another state-machine dispatch in the same tick; a target-only
mask of 2 does not. `world.getPetFrameUpdateTick(actor)` must supply actual
shell+0x368, and `actor.execution.field3e18` must already be initialized. Missing
clock/state or asynchronous callbacks fail explicitly; this does not invent a
clock or initialize an actor. Tests compose the gate with real mutable script
queues, reference counters and completion insertion, including rollover and
side-effect ordering. The recovered shell update supplies the original
counter increment at `0x4f35ae..0x4f35c0`, within `0x4f3550`, before admission
logic at `0x4f2be0` and world actor dispatch at `0x4cdb10`. See
[native shell and actor update ownership](shell-and-actor-updates.md#native-shell-and-actor-update-ownership).
The main game still needs authoritative actor construction and reached world/AI
services; its existing browser loop is not silently substituted for this native
schedule.

At research seed 1, DOG 260 reaches action 269 variant 1's `lookAtRandomPt0`;
DOG 1542 reaches action 1609 variant 1's `lookAtUser0`. Both fail explicitly,
without playing a partial trace. The regression check then plays DOG 133's
exact 15 sniff frames to verify that unsupported idle commands do not break
the existing runner.
