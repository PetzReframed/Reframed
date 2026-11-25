# SCP execution and animation

[Documentation](../../README.md) | [Engine](README.md)

## Behavior-script lab

Open **http://127.0.0.1:8000/scripts**, or follow the link in the playroom's
inspector. This separate read-only lab never accesses browser pet saves.

The lab can also play original sound requests. Audio is off by default; enable
**Play original sounds (preview)** before running a trace. Converted files are
stored in the `audio` folder of the asset directory (`build/resources/petz/audio` by default, or under
`PETZ_ASSETS_DIR`), with a provenance/checksum manifest and a bounded in-memory hot cache. The original game files are never rewritten and generated
sound payloads are not committed to this repository.

1. Choose a breed and either its species-wide or breed-specific SCP resource.
2. Select an action ID and script variant. Filter by action ID or start/end state.
3. Inspect decoded instructions, including nested `rand2` expressions, original
   pool-word offsets, resource byte offsets and uninterpreted action metadata.
4. For a frame-only script, use **Preview frame-only motion**. For example, the
   supplied cat species resource's action **10**, variant **0**, references eight
   frames, numbered **15258 through 15265**.

This is not a complete SCP virtual machine. The frame-only preview supports standalone
frame references and literal `sequence2` ranges in either direction, interpreted inclusively.
It rejects calls, control flow, random expressions and side effects instead of
skipping them. Its camera centers the pet so translated original poses remain
visible. It plays once at 15 preview frames per second, not verified original
timing or world movement; it does not execute action state changes or flags. Frame
references are resolved through the species BHD directory, including ranges
crossing animation boundaries. Additional breed animation frames are not yet
resolved and produce explicit errors. A preview is limited to 4096 frames.

The importer reads the embedded command descriptors from `Petz 5.exe` as data.
The lab uses their project-local copy and does not need the executable.
If another executable revision has a different table layout, the decoder fails
explicitly rather than guessing.

### Browser control-flow runner

**Run bounded control-flow trace** executes a supported subset in JavaScript,
then requests geometry for the resulting frame IDs. It supports `playAction2`,
counted `startBlockLoop1` / `endBlock0` blocks, `startBlockChance1` / `startBlockElse0`,
`cueCode1`, global yaw drift/aiming/timed-alignment commands, and `rand2` with ordered literal bounds,
as well as plain frames and sequences. Calls resolve only within the
selected resource. Each trace shows action entry/return, selected variants,
the seed, work count, and frame count.

Programmatic traces also support `startBlockCallback2` through the optional
seventh `runTrace` argument, `resolveCallback(type, parameter)`, or the matching
`traceAction` options property. This synchronous resolver must return a
nonnegative signed integer block count. The native handler retains the complete
count, including the nondecrementing 999 sentinel, rather than coercing it to a
boolean. Else selection uses the same sprite-level previous-block storage as
counted/chance blocks. Operands resolve in order on each entry; skipped nested
blocks do not invoke callbacks or consume their operand randomness.

`evaluatePetScriptCallback` in `goal-selection.js` supplies the verified pet
dispatch: type 0 consumes one raw random sample and tests
`(sample >> 2) % 100 < parameter`; type 1 invokes an explicitly supplied
`context.canSoundAdult` predicate; type 2 tests explicit signed
`context.shellField30 === 0`. Other signed callback types return zero, matching
the native switch default. The adult-sound predicate is a required runtime
dependency, not an inferred age rule. Callback parameters are signed integers,
even for types that ignore them. Missing providers/context, asynchronous
results and invalid counts fail explicitly. Callback counts and execution
locations appear in trace events.

The inspector/playroom do not supply guessed callback context. Scripts requiring
callbacks still fail there until their live runtime inputs are wired; no new
inspector control is added. The existing research RNG for ordinary script
operands remains separate from the raw callback source and is not native RNG
parity. Tests cover all 32768 raw samples across percent thresholds, exact
invocation/operand order, nested skips, cross-action else state, limits,
failure propagation, and both original CAT 13 paths.

Try these original species actions with **variant 0, seed 1**:

| Resource | Action | Observed browser trace |
| --- | --- | --- |
| CAT | 454 | Calls action 227; 19 frames (6633 through 6651) |
| DOG | 305 | Calls actions 303 and 304; 18 frames |
| CAT | 583 | Random counted loops; action 146 runs three times; 99 frames |
| DOG | 1148 | Random counted loop; action 1050 runs four times; 20 frames |
| CAT | 1244 | 15 frames (2844 through 2858); yaw advances 2 units per frame, then drift stops |
| CAT | 1 | Enables yaw aiming; 21 frames (12576 through 12596), with four cue signals |

For an original script with a supplied turning target, try **DOG action 291,
variant 9, seed 1**, transitions off: 21 frames (8175 through 8195), ending at
yaw 58 native units after the child disables aiming.

These are control-flow traces, **not full original action execution**. Automatic
state transitions are opt-in, as described below. The runner does not perform
positional alignment or motion directives other than the supported channel-0 yaw modes,
apply remaining actor metadata, merge breed
overrides, or reproduce the original random state. A seeded LCG provides reproducible research choices,
not native random parity. Nested random bounds and reversed random bounds are
rejected: structural decoding does not establish their runtime semantics.
Unsupported commands, including those in a zero-count loop's script, fail
explicitly. Missing child actions do not fall back to another resource. No
partial result is played when execution or frame resolution fails.

Limits are 4096 output frames, 4096 expanded sequence frames per script, 20,000
preparation/execution work units (including motion updates, braking prediction and alignment lookahead),
256 action scripts, 32 call levels, and 16 active
nested blocks across calls. Native infinite loops stop at these bounds instead of freezing the
browser. An empty successful trace is reported without requesting geometry.

### Global yaw drift

The bounded runner applies `setFudgerDrift2` for channel **0**, the
whole-sprite Y rotation channel. Native angles use **256 units per turn**.
Each emitted frame advances yaw by the current signed drift, with signed
32-bit addition followed by normalization to -128 through +128. Both signed
half-turn endpoints are preserved. Zero drift holds the heading; it does not
reset it. Drift persists through loops, calls, returns and automatic transitions.
Every isolated trace starts at yaw zero with drift zero, not at a recovered
actor/world heading.

Try a cat breed, **species:CAT**, action **1244**, variant **0**, seed **1**, with
automatic transitions disabled. The script selects drift 2 using the research
RNG. Its 15 frames have headings 2, 4, ..., 30 native units, then its final command
sets drift to zero. The final heading is **42.1875 degrees**. The frame scrubber
shows each recorded heading separately from the viewing-angle control; the
execution log also reports the final drift after completion commands.

Trace results include one `{yaw, step}` entry in `motionFrames` per output
frame and a separate `finalMotion` snapshot of heading and controller state. This preserves the
commanded turn direction during preview interpolation, even across angle wrap
or for steps larger than half a turn. Completion directives never rewrite
recorded frames; a trace without frames reports final drift without advancing
yaw. Frame-only previews have no script motion, and the main playroom's
prototype behavior is unchanged.

This is a bounded motion reconstruction, **not native visual or timing parity**.
Preview interpolation still runs at 15 frames per second and uses floating-point
trigonometry rather than the original fixed-point tables. Explicit glue joins
and their frame-heading correction are described below; world movement and
initial actor orientation remain unimplemented. Other Fudger channels fail
explicitly; channel-zero aiming is described below.

### Accelerated yaw aiming

The runner supports channel **0** for `setFudgerTarget2`, `setFudgerRate2`,
`setFudgeAimDefaults5`, `enableFudgeAim1`, `disableFudgeAim1` and `resetFudger1`.
Channel operands must be literal zero or `rand2(0, 0)`; other selections are
rejected during script preparation, including inside skipped branches.

The isolated controller uses the recovered **ScriptSprite initialization**
baseline: idle mode, zero heading/velocity/target, aiming **disabled**, maximum
rate 10 native units per update, acceleration 10/3, damping 0.9, and braking
parameter zero. This is not a reconstruction of a live pet's world/AI state:
actor-specific initialization and later external changes are not reproduced.

- Setting a target normalizes it and selects aim mode, but does not enable aiming.
  Enabling/disabling aiming does not switch modes and does not affect drift.
- Aim updates predict stopping distance by summing decelerating velocities,
  choose acceleration or braking, clamp speed, round the output heading
  (signed halves away from zero), and damp stored velocity.
  Angular direction uses the shortest difference, with half-turn ties positive.
  Native stopping/capture comparisons use the raw target, so wrap-boundary
  overshoot is retained instead of replacing the algorithm with a lerp.
- Rates are hundredths of native angle units per update. The acceleration
  divisor and damping/braking parameters come from the five-operand defaults
  command (channel plus four settings). Negative optional defaults retain their
  current values. Acceleration has a minimum of one.
- Reset restores saved rate/acceleration/damping and switches yaw to idle.
  It does **not** zero heading, velocity, or target, or change the enable flag.
  Disabling aim preserves velocity until it is enabled again.
- Each stopping-distance prediction has the native 10,000-iteration ceiling
  and also consumes the trace's shared work budget. Negative rates, a zero
  acceleration divisor, damping above 100%, and a braking parameter of
  `INT_MAX` are explicitly rejected rather than reproducing unstable arithmetic.

`motionFrames` retains `{yaw, step}`: drift records its commanded step; aiming
records its rounded, pre-normalization change. `finalMotion` contains physical `yaw`,
`channelYaw` (the most recent controller output, before any glue correction),
`drift` (the stored drift setting), `mode`, `target`, `aimEnabled`, `velocity`,
`rate`, `acceleration`, `damping`, `braking`, and a nested `alignment` snapshot.
The lab shows final controller
state separately from each displayed frame's step. Completion directives do not
rewrite the recorded frames.

**CAT action 1, variant 0, seed 1, transitions off** accepts its enable
command. Its cues occur on displayed frames 3, 11, 13 and
21. Because this isolated action supplies no target, enabling aim must not
invent a turn. Tests additionally give that unchanged original action a target
from a clearly synthetic caller and verify the resulting accelerated rotation
changes the rendered pixels.

The implementation is based on read-only disassembly, not native execution or
matched original-game captures. JavaScript uses binary64 arithmetic, not an x87
extended-precision emulator; edge-case numerical parity is not claimed.
World-target selection, predictive positional alignment and all
anatomical channels remain unsupported. The verified no-setup alignment rules
below allow DOG action 291 variant 9 to execute its child action 288.
The renderer, preview timing and main playroom retain their existing limits.

### Timed yaw alignment and setup/go/stop

`alignFudgeBallToPtSetup2(0, target)` prepares a yaw target without changing the
current mode. `alignBallToPtGo0` consumes the pending request and initializes
timed alignment **after the next emitted frame has advanced**, not before it.
Only canonical targets -128 through +128 are enabled; out-of-range raw targets
remain rejected because this native setter does not normalize them.

The native initializer scans the rest of the current prepared script until the
first stop marker or action boundary. This is **lexical lookahead**, not a dry
run of all future execution: expanded sequences contribute their frames, but
loops are not repeated, chance branches are not chosen and child calls are not
expanded. Random frame tokens consume a random draw during lookahead and again
when executed; random command operands are skipped without drawing.
The scanner shares the existing work budget.

With N following frames, the controller computes the shortest yaw difference
from the already-updated heading and divides it by N. Each following update
adds the difference between truncated old/new cumulative values. This is
truncation toward zero, not the aim mode's half-away rounding. It switches to
idle after N updates and does not resume the previous aim/drift mode.
Binary64 preview arithmetic is retained; no exact final-target snap is added to
hide possible accumulated numerical differences from native x87 arithmetic.

Important distinctions verified in the executable:

- **Go without a pending setup is a no-op.** The log says so explicitly.
  The lab starts with no external positional request; it never invents one.
- **Stop is a lookahead delimiter, not an immediate cancellation command.**
  A previously initialized alignment can continue past it if control flow
  skipped some of the lexically counted frames.
- A zero-frame window does not start the mode or consume the channel's pending
  setup. Commands after the last output frame are reported without inventing
  additional animation updates.
- Setup and active controller state survive calls/returns and transitions.
  The mode is independent of the aim enable flag. Positional setup
  `alignBallToPtSetup3`, `alignScripts0`, alignment blocks and
  non-yaw channels remain explicitly unsupported.

The `finalMotion.alignment` snapshot contains `target`, `pending`, `remaining`,
`increment` and `accumulated`. A separate `alignmentRequest: {armed, queued}`
records the request latch and whether initialization awaits a frame. The lab
log records the counted window and exact initialization boundary.

**Original DOG example:** action **291**, variant **9**, seed **1**, transitions
off, chooses target 119 and calls action 288 variant 1. Its first six frames
have yaw zero; seven enabled-aim frames produce 3, 9, 18, 28, 38, 48, 58; the
remaining eight frames hold 58 (**81.5625 degrees**). The child's go command has
no pending setup in this isolated trace. That is verified control flow, not a
skipped positional effect or a claim about the original actor's world state.

Tests also use a clearly synthetic caller to give unchanged CAT action **398**
a timed target of 128. It emits 17 frames, initializes after displayed frame 4,
turns over the next eight frames, and retains both its cue positions and repeated
frame 1293. Full original callers of this helper still require unimplemented
look-target and layered-action commands.

### Original sound requests and PCM conversion

`soundPlay1` through `soundPlay5` evaluate their operands, discard negative
candidates, and choose **one** remaining ID. A choice consumes a random draw
even with one candidate; an all-negative list does not. These use the existing
research RNG, not the original game's random sequence. `sounds` in the trace
contains `{id, frameIndex, actionId, scriptIndex, wordOffset}` records, ordered
by execution. Boundary zero precedes the first pose; boundary N follows N
emitted poses. Calls, loops, cues and completion requests preserve their order.
The trace is limited to 256 sound events.

Sound IDs are resolved using the adult breed's LNZ `[Sounds]` TXT resource,
not a guessed species-wide filename or another breed's voice. Known local
breed/species/common WAV banks are searched by resource name. Missing clips
and conflicting overrides fail explicitly. In particular, Bulldog sound 429
maps to absent `XTRA01`; DOG action 1 can record that request with audio off,
but audible playback correctly rejects it instead of substituting a sound.

The server converts PCM, mono IMA ADPCM and mono Microsoft ADPCM into standard
PCM WAV, retaining **the original sample rate, channel count and decoded
samples**. No MP3 re-encoding or downsampling is performed. PCM stereo and
8-/16-bit source widths are preserved. Windows, FFmpeg and extra Python
packages are not required for runtime conversion.

Validation against this installation covered **4,364 WAV resources/files**:
3,056 IMA ADPCM, 665 Microsoft ADPCM, 629 mono PCM and 14 stereo PCM, including
toy, scene, clothing and loose-file sounds. Every one converted successfully.
Mid-block samples from **1,046 original ADPCM clips** matched Windows ACM's
decoders byte-for-byte in an independent development check.

Some packed originals have defective RIFF/data lengths. The decoder recognizes
the IMA packing defect that omits block headers from the advertised data size,
uses the physically stored payload, and reports the repair. Some fact counts
exceed the available samples by exactly one; the output reports that discrepancy
and never invents a replacement sample. Larger inconsistencies, unsupported
formats and invalid block states remain explicit errors. Each conversion is
bounded to 1,000,000 frames; all sounds in the validated installation fit.

`GET /api/sounds/{breedId}?id=N` returns verified metadata, warnings and a PCM
URL. `GET /api/audio/{breedId}?id=N` returns `audio/wav`. Successful conversions
are saved under the asset directory's `audio` folder and cached for up to 32 breed/index pairs in
server memory. Source/output SHA-256 hashes and a converter version determine
whether a persisted result can be reused after restart. Changed or damaged
generated files are regenerated with a warning. The lab preloads and
verifies all requested clips before playback, at their source sample rates,
with at most 32 distinct clips and 32 simultaneous voices. Muted traces record
requests only; they do not claim successful resource resolution.

**Try Bulldog, species:DOG, action 133, variant 0, transitions off, audio on.**
It emits frames **2980-2994** and requests the original `BD_SNIFF01` at displayed
frames **1 and 10**. That clip has **5,538 samples at 22,050 Hz**.
Stopping, scrubbing, changing selections/preferences or hiding the tab stops
audio. Natural completion lets sound tails finish; completion requests are
dispatched after the final pose's interval. Scrubbing never replays a sound.

Native evidence: `HandleSoundVerb` at `0x485550` filters candidates and selects
one at `0x4857b6..0x4857f2`; `GetSoundName` at `0x48c950` skips the list header
and reads a zero-based row. The isolated sound baseline is volume 100, pitch 0,
pan 0, non-looping (`XSound` constructor `0x48b9b0`). Sound queues, loop/stop
verbs, pitch/pan/volume directives, actor suppression state and cue-driven
foley remain unimplemented. This is opt-in lab playback at preview timing,
not full playroom audio or original-engine timing parity.

To convert every sound of the installation at once for the lab, stop the server and run:

```powershell
python -m server.petz.audio --game-dir $env:PETZ_GAME_DIR
```

The output goes to the asset directory's `audio` folder (`server/petz/audio.py`, `AUDIO_ROOT`) and mirrors the
installation's `Resource` hierarchy. PE sounds use filenames such as
`audio/Dogz 5 Snd.dll/WAV-BD_SNIFF01-1033.wav`; loose WAV files retain their relative names. `audio/manifest.json`
records source names, hashes, decoded format and repair warnings. Re-running the export verifies and reuses
matching files. Files and the manifest are replaced atomically; an interrupted export can be resumed. Do not run
the bulk export and the server concurrently. The asset directory is generated and nothing in it is tracked in Git
(`build/` is ignored); the tracked game files are the named tree `resources/petz/`
([asset layout](../../formats/asset-layout.md)), which this export does not read or write: it reads the original
installation named by `--game-dir`.

### Explicit glue joins between poses

The lab supports `glueScripts0` and `glueScriptsBall1(index)`. The last request
before an emitted frame wins; it preserves one base ball's projected X/Y at
that next join, rather than pinning the ball for the rest of the action.
Requests survive calls/returns and actual loop execution. The default point
is the **chest**, not a paw: CAT ball **6**, DOG ball **50**. Negative or
out-of-range explicit indices select the resolved default. Added balls are
outside this selector's base-skeleton range; hidden base balls remain usable.

The model API supplies `defaultGlueBall` and one `frameHeadings` value per
pose. Headings use the raw neck-to-butt X/Z vector, before breed moves and
attachments: CAT neck/butt **36/3**, DOG **54/49**. The signed 32-bit squared
length must be at least **500**; otherwise the API reports `null`. A valid
heading is `atan2(dz, dx) * 256 / (2*pi)`, rounded half away from zero.

At a glue boundary, the runner advances the yaw controller, then compares
**new raw heading minus old raw heading**, without normalizing that difference.
If both headings are valid and the difference is outside inclusive **-6..6**,
it adds the difference to physical yaw and normalizes the result. Timed
alignment initialized on that same frame still reads the controller's
pre-glue `channelYaw`; the next update consumes corrected physical yaw.
Interpolation uses the short glue correction, not an artificial full turn at
the signed heading wrap.

`runTrace(root, actions, resolveAction, seed, transition, resolveGlue, resolveCallback)` accepts
an optional asynchronous metadata resolver. It receives the previous/current
frame IDs and must return matching `frameIds`, `frameHeadings`,
`baseBallCount` and `defaultGlueBall`; the existing bounded frame POST supplies
these fields. Missing or malformed metadata fails explicitly. The trace adds
`frameGlueBalls` (resolved base index or `null` for each emitted frame) and
`completionGlue` (unconsumed selector or `null`). Completion requests never
alter the last frame. A glue command before the first emitted pose fails
because the isolated lab has no preceding actor pose.

`prepareTraceModel` validates the geometry/timeline match. For traces with a
glue join, the renderer accumulates screen-plane translations, uses the first
frame as its fixed centering/ground reference, and holds the anchor throughout
interpolation at the join. Camera changes recompute the projected corrections.
No-glue traces and ordinary playroom models retain their old centering and
grounding behavior. This is an orthographic preview, not recovered world-space
movement, perspective-depth anchoring, or automatic paw planting.

**Try a dog breed, species:DOG, action 205, variant 0, seed 1, transitions off.**
Its ten frames are **3461-3465**, then **3476-3480**. The chest is glued at
displayed frame **6**; raw headings there are **61 -> 59**, so no yaw correction
is needed. Actions **98** and **204**, variant 0, also execute their original
glue/cue joins. Tests check the actual projected anchor at multiple camera
angles and interpolation samples, not merely the presence of a command log.

Read-only native evidence: `GetGlueBall` at `0x47e790` bounds selectors using
the `[Num Ballz]` field paired at `0x46ed63..0x46ede5`; default resolution at
`0x4709f5` uses the second `[Key Balls]` entry, then zero. CAT/DOG heading
calculation is at `0x45bbeb` / `0x46083b`. Static initializers `0x45e620` /
`0x4633e0` copy the verified binary64 full-circle constant
`6.283185307179586` into their runtime divisors. `CheckAlignment` returns the
raw difference; `0x4851cb..0x485216` gates yaw correction and calls
`MoveFrameRectBall` (`0x454c80`). The optional head adjustment is gated by
`lookAtUser0`, which remains unsupported. The separate depth-correction flag
starts zero in the BallState constructor and its non-default mode is not
implemented. This evidence is disassembly, not original-engine execution.

Automatic glue/alignment insertion from action metadata, predictive
`alignBallToPtSetup3` clone/advance/restore behavior, head/eye targeting, and
exact original rendering remain unsupported.

### Conditional blocks and frame cues

Chance blocks evaluate `roll < threshold`, with the roll in 0 through 99.
The reproducible research RNG determines the roll; it does not match the
Windows game's random stream. Else blocks invert the previous block result at
the same runtime nesting depth. This also applies after counted loops and
across action calls, not only to a syntactically adjacent chance block.
Else without an initialized result fails explicitly. Callback, dialog, listen
and alignment blocks remain unsupported.

For example, **SCP/CAT, action 1250, variant 1**, with state transitions disabled:

| Seed | Branch | Called action | Frames |
| --- | --- | --- | --- |
| 1 | Chance entered | 76 | 11176 through 11184 |
| 1500 | Else entered | 80 | 11201 through 11209 |

`cueCode1` records a cue signal instead of skipping it. Supported IDs are 0
through 31. Bits accumulate until the next emitted frame and then reset;
repeated cues set the same bit without toggling it. Cues can cross action-call
boundaries. Signals after the last frame remain completion signals and are
not attached retroactively to that frame.

The runner returns:

- `frameCueMasks`: one unsigned 32-bit mask per emitted frame.
- `cues`: ordered records with `code`, zero-based `frameIndex`, `actionId`,
  `scriptIndex` and original `wordOffset`. A record at `frameIds.length`
  belongs to completion, after all motion.
- `completionCueMask`: the remaining flags at trace completion.

The execution log retains cue commands and branch decisions. Use **Inspect
trace frame** to pause and inspect the cues at an exact displayed frame.
For **CAT action 15, variant 0**, the twelve frames run from 2807 through 2818;
displayed frame **9** has cue **19**, and frame **12** has cue **20**.
These are frame positions in the emitted trace, not verified native timing.

Cue flags in the **research trace runner** remain signals only: that runner
does not dispatch them to sound, footsteps or other world-effect consumers.
The separate native primary/contact adapters forward verified contact requests
to an explicitly supplied sink. The DownloadArea adapter selects native
sound and foot-sprite requests; their live resource/playback/sprite lifecycles
remain unfinished. The lab never substitutes invented sounds or effects.

### Automatic state transitions (experimental)

Enable **Insert state transitions**, enter an **Initial state ID**, then run the
trace. This changes both the selected action and nested/repeated action calls:
eligible connecting actions are inserted before an action whose start state
requires them. The log records those insertions and declared state changes.
Leaving the checkbox off preserves the earlier control-flow-only behavior.

For a visible example, select **SCP/CAT, action 12, variant 0**, set the initial
state to **40**, and enable transitions. The runner inserts action **10** to get
from state 40 to 130, then executes action 12 to reach state **116**. The result
is **23 frames**: eight from the connecting action and fifteen from the selected
action, rather than just the selected action's fifteen frames.

Cue-bearing bridges work too: from state **130**, **CAT action 10** inserts
action **525**, producing **17 frames**. Both cues 19 and 20 are present on
displayed frame 9, and the final state is 130.

Only actions marked eligible by metadata word 2 (zero-based) can connect states.
A differing start/end state alone is not sufficient. The first eligible action
in ascending action-ID order wins a duplicate edge; the log reports duplicates.
Search prefers one action, then two, up to five. For four- and five-action paths,
the native tie order prioritizes the first and last intermediate states before
the interior states; a generic breadth-first search can choose a different path.

The header's preserve-state value leaves the current state unchanged at action
boundaries and bypasses transition insertion. The initial/default-state value
also has special bypass behavior. These are numeric state semantics, not names
or meanings guessed for individual poses. Cat and dog preserve-state values
differ (0 and 1 respectively).

State-aware traces still omit automatic alignment and automatic glue insertion,
motion directives other than the supported channel-0 yaw modes and other actor effects. An unsupported connecting script,
missing route, or absent action stops the whole preview explicitly. Downloaded
state extensions and species/breed merging are not enabled. Transition search
has a 100,000-work-unit budget per request and accepts at most 4096 states and
20,000 action records; inserted actions also share the runner's existing limits.

#### Native evidence for the supported control flow

Read-only x86 disassembly of the supplied executable established the following.
Addresses below are virtual addresses in that executable, not portable offsets.
Its SHA-256 is
`908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab`.
No original implementation or extracted binary payload is bundled.

- `ScriptSprite::PushScript`, `0x481119` through `0x481162`, expands `sequence2`
  inclusively upwards or downwards before execution. Random sequence operands
  are resolved during preparation, so loops reuse the expanded sequence.
- `PopScript`'s `playAction2` handler reads an action ID and a repetition count;
  nonpositive counts enqueue nothing on the ordinary non-talking path.
  Following-token lookahead precedes that count gate and can consume raw
  randomness even when the call is skipped; restoring its cursor does not
  restore the random source. The loop at `0x483511` calls
  `PushStoredAction` once per repetition. `PushStackList` is called once before
  this loop; `PushScript` appends the scripts to that child queue in preparation
  order. Calls resume the parent queue after the child queue drains.
- The counted-loop branch at `0x482b5b` reads the count. At `0x482d72`, zero
  skips the block; nonzero counts save the loop body position.
  `endBlock0`, `0x4838ab`, decrements and repeats while positive, except that
  `999` never decrements. Negative loop counts are not enabled in the runner.
- `Stack::ResolveRand`, `0x48d6c0`, uses an inclusive span for ordered literal
  bounds and calls raw imported `rand()` directly, shifting its result right
  by two. It is separate from the script selector table used during sequence
  preparation. The explicit runtime adapter above preserves both signed-span
  branches; the research runner does not reproduce global seeding or effects'
  consumption of this raw source.
- The chance handler, `0x482b91` through `0x482bda`, compares a random value
  modulo 100 strictly against its operand. The else handler at `0x482c5c`
  tests the previous result at the current block depth for zero and stores
  its inverse. Block results are sprite-level state, not local variables in
  each called action.
- Callback blocks at `0x482bdf..0x482c57` resolve the type before the
  parameter, then call sprite vtable slot `+0x11c`. The full returned count
  enters the shared block path at `0x482d72`. Both pet vtables point to
  `PetSprite::HandleCallbacks` at `0x57e250`: type 0 forwards the parameter
  to `percentChance`, type 1 calls `CanISoundAdult`, type 2 tests shell+`0x30`
  for zero, and the default returns zero. `percentChance` at
  `0x420b90..0x420bac` always consumes a raw sample, shifts by two and uses a
  strict, unclamped threshold. These dispatch and arithmetic landmarks are
  checksum-pinned; supplying adult-sound behavior remains the caller's job.
- `cueCode1`, `0x4847f7` through `0x484838`, ORs a shifted bit into the cue mask.
  `IsCued`, `0x47e620`, tests that mask. `PopScript`, `0x482723`, clears it
  at the start of the next script-advance call. `CheckForFootstepCues`,
  `0x4861d0`, is a separate consumer, not part of cue flag assignment.
- `LoadScripts`, `0x47dc29` through `0x47dc44`, copies the four header words into
  state-count, default-state, preserve-state and extended-state-count fields.
  At `0x47e29b` through `0x47e3ac`, it adds differing-state actions to the
  transition table only when the 16-bit field at action-record offset `0x14`
  is nonzero; an occupied edge is retained rather than overwritten.
- `BuildTransition`, `0x47f810` through `0x48032f`, searches the table for one
  through five actions, scanning intermediate numeric states in the order
  described above. This is a bounded ordered search, not arbitrary pathfinding.
- `PushTransitionToNeutralPos`, `0x480330`, bypasses matching, preserve and
  default states before building a bridge. If its bounded search finds no path,
  the original calls five no-op diagnostics, retains the live `field3028` read,
  queues no transition actions and returns success. The runtime preserves that
  continuation; a missing bridge is not an exception. The complete 261-byte
  body and diagnostic return stub are pinned by source checks.
  `PushStoredAction` plans transitions
  and advances the queued end state before another repetition is prepared.
- `actionStart1` at `0x482870` and `actionDone0` at `0x482989` update the live
  state from the action's declared start/end unless that value is the
  preserve-state sentinel. Nested calls plan from this live state.
- `PushStoredAction` also inserts alignment commands. The research trace runner
  models declared-state and transition planning, not those actor-level effects.
  The separate native preparation adapter retains the injected commands.
  The incremental primary runtime applies their supported action-boundary
  state changes and sets the alignment request flag; it does not consume that
  request inside primary frame dispatch. Native `0x48492f..0x4849df` consumes
  an intermediate frame, applies normal movement then heading correction and
  glued movement, saves the reference state and jumps back to dispatch.
  `stepNativePrimaryDispatch` wires both movement paths and the reference
  lifecycle into the shared executor; the command-only entry point intentionally
  remains bounded and does not consume alignment requests.
- `UpdateRequestedFudgerList`, `0x4813a0`, selects 59 individual channels,
  each 184 bytes; zero selects the first channel, not all channels.
  Selectors 59/60/61 select pairs 6-7/8-9/19-20; selector 72 selects all
  channels. Other nonnegative selectors above 58 select none.
  `GetXYZRotation`, `0x47f600`, returns that channel's current value as Y.
  `UpdateFudgers`, `0x485960`, applies it to the ball-state yaw at `+0x31f8`.
- `setFudgerDrift2`, `0x483a2e`, selects channels and calls `SetDriftTarget`,
  `0x469cd0`, which stores the increment and sets update mode 3.
  `InternalUpdate`, `0x46a4f0` through `0x46a50e`, adds that increment to the
  input angle and normalizes circular modes. `NormalizeAngleFunc`, `0x490760`,
  uses a 256-unit period with signed half-turn endpoints.
- `PopScript` assigns the selected frame at `0x484a80`, then dispatches
  `UpdateFudgers` at `0x485167` before subsequent alignment/geometry work and
  returning at `0x48535d`. The isolated trace steps yaw before recording each
  output pose; the subsequent native alignment corrections are not reproduced.
- `InitMath`, `0x4906e9` and `0x4906f3`, assigns the named cosine and sine table
  pointers. `XBallz::sRotatePoint`, `0x456080` through `0x4560af`, uses these
  tables for `x' = x*cos + z*sin`, `z' = z*cos - x*sin`, establishing the yaw
  sign used in the browser. Native fixed-point geometry rounding is not emulated.
- `InitScriptSprite`, `0x47ccf5` through `0x47cd29`, initializes yaw as circular
  mode 1, calls `SetDefaultAimRate(1000, 3, 90, 0)`, and sets its aim-disabled
  byte. The Fudger constructor at `0x469a40` initializes velocity to zero and
  the reset target to `INT_MAX` (no target).
- `SetAimTarget`, `0x469be0`, selects mode 2 without touching the enable flag
  or velocity. `SetAimRate`, `0x469c90`, scales by the double 0.01 and derives
  acceleration with a minimum of 1. `SetDefaultAimRate`, `0x469c10`, retains
  negative optional settings and saves rate/acceleration/damping for reset.
  The SCP defaults handler at `0x483e38` passes its four settings in that order.
- `DoFudgeModeAim`, `0x469e40` through `0x46a1b4`, contains disabled-aim bypass,
  shortest angular difference, bounded stopping-distance summation divided by
  `(braking + 1)`, raw-target capture/braking comparisons, speed clamp, signed
  half-away rounding and velocity damping. `MinDiffAngle`, `0x490730`, gives
  positive 128 for either half-turn tie. The conversion helper at `0x594300`
  dispatches to imported `_ftol`; constants 0.5 and 0 are at `0x5a9570/78`.
- `Reset`, `0x469b80`, restores the saved rate fields. With yaw's no-target
  sentinel, it sets mode zero without clearing velocity, target or enable state.
  The enable handler at `0x483d1f` clears only the aim-disabled byte.
- `alignFudgeBallToPtSetup2`, `0x484720`, sets the positional selector to -12
  (no ball-position correction), arms the request, and calls `SetupAlign`,
  `0x469cf0`, to retain a per-channel pending target. The go handler at
  `0x484701` only queues initialization when the request is armed. The stop
  opcode's dispatch entry goes straight back to the command loop at `0x48272f`.
- `InitializeAlignRequest`, `0x4817a0`, scans future prepared words and restores
  the script cursor. It counts frames through `0x481843` and calls each
  channel's `AlignOverStepsGo` at `0x48187a` only for a positive count.
  `Stack::Skip`, `0x48d680`, skips random operands without evaluating them.
  Initialization is called at `0x48533b`, after that frame's Fudger update.
- `AlignOverStepsGo`, `0x469d00`, consumes a pending channel target, resets
  cumulative motion, computes angular difference/count and selects mode 4.
  `InternalUpdate`, `0x46a516` through `0x46a577`, applies successive truncated
  cumulative differences and returns to idle when the count expires.
- Positional setup follows a different path: after the yaw setup, selector -12
  exits at `0x481888`; an actual ball selector uses `Clone` (`0x47c550`),
  speculative `PopScript` advances, `GetBallOffset` (`0x455140`) and
  `RestoreFromClone` (`0x47c5d0`) before computing screen-position correction.
  `ProcessAlignRequest`, `0x4816f0`, applies that correction to the sprite rect.
  The clone/predict/restore path is **not implemented**; the separate
  `stepNativePostGeometryMotion` adapter advances explicit initialized
  correction state and the subsequent Y/X translation channels.
- `ResetParams`, `0x47edfc` through `0x47ee02`, clears the active/pending
  positional request flags. `GetGlueBall`, `0x47e790`, can fall back to a
  species-data default for invalid/special IDs; callers must still supply that
  default explicitly. `MoveFrameRectBall` (`0x454c80`) is implemented by the explicit geometry
  helpers, while positional prediction/initialization and final scene commit
  remain separate unfinished work.

### Verified SCP structure in the supplied installation

- A 62-byte `PFM_[V2.001]` header is repeated exactly as a footer.
- At byte 62 are four 32-bit header words: state count, initial/default state,
  preserve state, and extended-state count. The latter two remain available
  as raw `headerWords` as well. Action count is at byte 78.
- The action table begins at byte 82, with 32-byte records. Each contains an ID,
  script count, start/end states, twelve metadata bytes, and a script-pool word
  offset. Metadata remains available raw; only the verified transition-eligibility
  word is currently exposed as a named boolean.
- A 32-bit pool length follows the action table. Script lengths include their
  own length word; action offsets must resolve to actual script boundaries.
- Opcode tokens begin at `0x40000000`. Command names, operand counts and raw
  type signatures come from 48-byte records discovered in the executable.
- Operands can contain prefix `rand2` expressions, including negative bounds.
  All 34 supplied resources have at most one expression level inside an operand.
  The decoder can preserve deeper synthetic expressions, but that is not evidence
  of support for random expressions nested inside other random expressions.
- The original descriptor for `setFudgeAimDefaults5` declares five operands but
  contains six type characters (`f#####`). The decoder preserves that discrepancy
  and uses the explicit count, not a guessed arity from the name or signature.

The supplied files yield 100 command descriptors and 34 unique SCP resources:
6,118 action records and 16,021 scripts. These counts describe the tested
installation, not a promise that every Petz release or modified breed has the
same structure. Species and breed script overrides are not merged yet.



### Shared secondary-action restart

The two repeat branches in `StepSecondaryCommands` (`484d6e..484d85` and
`4850d4..4850eb`) invoke the same native +b8 layered-action installer at480690.
Shared actors reach that implementation through `native-secondary-playback.js`
when no explicit restart callback is supplied. The five arguments, current repeat
count, selector advancement and queued script words remain native. Legacy traces
without shared storage still require their explicit host callback. Regression
coverage includes both exhaustion sites, repeat999, selector wrapping, untouched
primary-stack state and mutation prefixes when action lookup fails.
