# Native script playback

[Documentation](../../README.md) | [Engine](README.md)

The original action and script machinery as traced from the tug behaviours: action setup and logical references, the state and stack readers, Fudger setup and ticks, frame lifecycle, layered command playback, action scheduling, gaze, spatial playback and sound playback.

## Native action setup and logical references

`useNativeActionSetup: true` extends the execution probe past ten previously
external reset/action-entry requests. It updates cloned scalar fields and
logical references, while leaving downstream `ResetStack` and `NewState`
execution external. Two additional UI templates enable it for pickup and swat.
The default remains off, independently of acquisition and reward-learning modes.

The implementation is split into five independently tested groups:

| Module/factory | Methods | Native entries |
| --- | --- | --- |
| [`createNativeActionResets`](../../../web/petz/native-action-resets.js) | `resetLocomoteVariables`, `resetDockingVariables`, `resetPickUpVariables` | `0x4f5a70`, `0x4f5ba0`, `0x4f5c40` |
| [`createNativeDockingActions`](../../../web/petz/native-docking-actions.js) | `blendDockToSprite`, `bounceDockToSprite`, `leanOnLedge` | `0x4f3bc0`, `0x4f3cb0`, `0x4f48b0` |
| [`createNativePickupAction`](../../../web/petz/native-pickup-action.js) | `pickUpSprite` | `0x4f4c10` |
| [`createNativePlayActions`](../../../web/petz/native-play-actions.js) | `pounceOnSprite`, `swatSprite` | `0x4f50f0`, `0x4f55e0` |
| [`createNativeLocomotionAction`](../../../web/petz/native-locomotion-action.js) | `locomoteToSprite` | `0x4f4990` |

Each factory receives `(actor, world)` and returns synchronous methods.
`actor.execution` holds native-width scalar projections: `fieldHEX` for signed
DWORDs and `flagHEX` for bytes. Unrelated fields are preserved. Reached missing
readers, invalid values and asynchronous callbacks fail explicitly.

Reset behavior is not a generic zero-fill:

- Locomotion captures size `3e04` before writing defaults, sets `3d5c` to that
  captured size, sets limits `3d60/3d64/3d68` to `-128/128/128`, writes the
  native flags, `3d78=10000`, `3d8c=-1`, and clears the `3dd8` reference.
  Plan-specific writes happen afterward, so the swat cone and pickup flags
  override the reset defaults in their original order.
- Docking writes `3c6c=1`, byte `3c74=0`, `3c80=-999`, `3c70=2`, the mapped
  ball fields and zero offsets, then clears the secondary `4b20` reference.
- Pickup writes `3cbc=0` and a mapped ball into `3cc0`.
- All six dynamic reset reads use `MapFromUBall`, virtual slot `0xe8`.
  The probe reuses `acquisition.mappedBalls`: reset selectors are `[0,3]`,
  `[22,17,3]`, and `[3]` respectively. Missing reached selectors are errors,
  not an implicit identity map.

Action entries then preserve the following native order:

| Entry | Reference assignments | Downstream requests and scalar writes |
| --- | --- | --- |
| Locomote | `3dc8=target` | `ResetStack(0,5)`, `NewState(3)` |
| Blend | `4b10=target` | `ResetStack(1,5)`, `NewState(0x12)` |
| Bounce | `4b10=target`, then `4b20=target` | `ResetStack(0,5)`, `3c7c=index`, `NewState(0x13)` |
| Pickup | `4b10=target`, then `4b20=secondary` | `4b30=action`, byte `4b88=consume`, `ResetStack(0,5)`, `NewState(0x18)` |
| Lean | `4b10=target` | `ResetStack(0,5)`, `NewState(0x1d)` |
| Pounce | `4b10=target` | `ResetStack(0,5)`, `NewState(0x20)` |
| Swat | After `ResetStack(0,5)`: `4b10=target` | `NewState(0x3e)` |

Lean does **not** read its ledge argument, even when null. Bounce uses its
actual second stack argument for the index, not Ghidra's apparent return
address. Swat reloads its actual target argument after the stack callback;
the decompiler's `unaff_ESI` was not a valid recovered argument.
These are instruction-backed corrections, not inferred gameplay rules.

Input `actionReferences` has explicit records keyed by hexadecimal smart-node
offset: `"3dc8"`, `"3dd8"`, `"4b10"`, `"4b20"`. Each record contains
`target` (a sprite key or null) and `linked` (boolean). These are **logical
observations**, not native pointers or a reconstruction of the intrusive graph.
Identical targets skip reassignment. Changed targets conditionally unlink,
store the new target, and attach only when nonnull. Reset clearing first checks
the current target and skips the entire operation when already null.

Library callbacks expose those steps separately:
`getSmartReferenceTarget`, `isSmartReferenceLinked`, `unlinkSmartReference`,
`setSmartReferenceTarget`, `attachSmartReference`, plus `readActionValue`,
`setAction` (native virtual `0x84`, `ResetStack`) and `newState`.
The probe owns only logical target/link state; reference virtual-base adjustment
and native neighbor-pointer maintenance remain outside this representation.
Other plan-level requests, including ledge-target assignment and proxy placement,
also remain external.

Output `actionSetup` contains ordered `evaluations` with scalar/reference
snapshots and final `references`. Enabled frames also retain their own actor
fields and reference snapshots. High-level projected requests are marked
`projected: true`; downstream stack/state requests are still external.
No snapshot aliases a later scalar or reference update.

The loose pickup template invokes six projected primitives and requests states
`3,19,24`; swat invokes three and requests `3,62`. The ledge route invokes five
and requests `3,19,29`. All retain earlier-stage whole-goal restart status 0.
Pounce, blend, consumption and floor actions 90/91 also have end-to-end coverage.
Reward mode still consumes the same shared sequence and updates only cloned
associations. No action setup supplies animation completion, updates attachment
physics, moves the proxy or runs the goal scheduler.

Original x86
corroborates all ten bodies, including the stack-argument corrections.
Tests cover the module groups, their integration and native regression pins. Both action-setup
templates, combined reward mode, errors, reset, input isolation and read-only
desktop/mobile workflows are exercised at 390 and 1280 pixels.

## Native state, stack and execution readers

`useNativeActionRuntime: true` requires `useNativeActionSetup: true`.
It projects the next native bodies behind action setup and replaces the
supplied final speed, distance, locomotion-reached and mouth-distance results.
The default remains off. **Load native pickup runtime** and **Load native swat
runtime** provide explicit synthetic fixtures, not guessed save initialization.

| Module | Implemented bodies | Native address / byte length |
| --- | --- | --- |
| [`native-pet-state.js`](../../../web/petz/native-pet-state.js) | Pet `NewState`, `BaseNewState` | `0x4d32f0` / 201; `0x48fc20` / 212 |
| [`native-stack-reset.js`](../../../web/petz/native-stack-reset.js) | Pet and Script `ResetStack` | `0x57f980` / 35; `0x47e820` / 1302 |
| [`native-sprite-kinematics.js`](../../../web/petz/native-sprite-kinematics.js) | Distance and speed readers | `0x4b5050` / 223; `0x4b5390` / 243 |
| [`native-locomotion-reached.js`](../../../web/petz/native-locomotion-reached.js) | `IsLocomotionTargetReached` | `0x5285b0` / 610 |
| [`native-toy-mouth-distance.js`](../../../web/petz/native-toy-mouth-distance.js) | `GetToyDistFromPetMouth` | `0x4ed570` / 173 |

**State bodies.** `createNativePetState(actor, world)` provides `newState` and
`baseNewState`. The probe explicitly selects `baseNewState` for the embedded
machine's virtual `+0x14` callback. The supplied `actor.stateMachine` record
retains current/previous states, history, unsigned resource/timing fields and
byte flags. Native updates and callback ordering are preserved, including
reference node `0x3358`, resource unlock requests, alignment requests and the
state-specific exclusions. The apparent decompiler destructor at `0x4098f0`
is only `ret`; it does not create an affinity/destructor side effect.

`runtimeInputs.milliseconds` supplies an unsigned DWORD clock observation.
State-handler virtual `+4`, memory unlocking and alignment execution are
explicit requests; selecting BaseNewState does **not** implement every state
handler. Synchronous callback re-entry is supported with a 256-transition
control bound.

**Selective stack resets.** `createNativeStackReset(actor, world)` supplies
`resetStack(type, flags)` and the Script-only `resetScriptStack`. The Pet wrapper
requests its Fudger reset before entering the Script body. Unknown reset types
retain the native initial clears without inventing another reset policy.
Type zero scans/truncates selectively; types one/two preserve backing words and
inactive stacks. Signed flag handling, normal/special action selection, signed
WORD resource fields, recursive virtual dispatch and resource fallbacks remain
in the native order.

`actor.stackReset` is an explicit serializable model: `activeStack`, `stackSlots`,
named `stacks`, action tables, `resources` and `capturedValues`.
Each stack's `field98` is a **word index**, not a byte offset. Scans have a
4096-iteration bound and cycle detection; recursive reset calls have a
32-entry bound. Callback errors do not roll back earlier native-order writes
inside the cloned projection.

The fixture uses one stop word `0x40000001`. Three successive `ResetStack(0,5)`
calls each request Fudger reset, compression, then scheduling of:

```text
0x4000000b, 0, 0x40000032, -1, 0x40000003, 0x40000063
```

The stop read temporarily advances the cursor; native restoration returns it
to zero and records `savedPositions=[0]`. Compression, Fudger execution and
queued-word execution remain **external requests**. The repeatability of this
fixture assumes those external callbacks leave its stack records unchanged;
it is not proof of completed interpreter playback.

The library exposes operand/RAND callbacks for other scans. Without the separate
stack-machinery option below, the probe does
not invent these helpers: reaching `0x4000002f` fails explicitly with a
`resolveStackRand` requirement. Arbitrary operand skipping is likewise not
approximated by blindly adding an operand count.

**Native execution readers.**

- Distance queries target location, then actor location, through the shared
  spatial readers. Signed wrapping, square-root/rounding and conversion behavior
  are preserved.
- A null speed target returns zero. Cursor-held targets use current then previous
  cursor positions. Other targets read binary64 polar magnitude `field3bd0`
  through virtual `+0x27c`, **not** a hypotenuse of Cartesian velocity components.
  Signed truncation is preserved: `-4.9` becomes `-4`.
- Locomotion completion combines the recovered rectangle/location, shelf,
  horizon, rotation and reference gates. It re-reads live observations in order
  and returns a boolean, adapted to native byte 0/1 for the plan.
  `scene.aboveHorizon`, `scene.rotation` and `runtimeInputs.pointAngle` remain
  explicit primitive observations; this probe does not implement the
  point-to-point angle helper.
- Mouth distance queries the toy model-ball index, toy rectangle/pose, universal
  snap selector, pet selector conversion, then pet rectangle/pose. It reuses
  `nativeBallScreenPoint` on signed-short Cartesian points and preserves native
  integer conversion. Pose observations have shape
  `{points:[[x,y,z],...], bounds:{left,top}}`, plus `scene.field3c68`,
  `scene.snapToUBall` and `scene.uballToBall`. These are final pose inputs,
  not a reconstruction of the entire pose engine.

Runtime fixtures additionally expose cursor history through
`runtimeInputs.cursorPosition` and `previousCursorPosition`.
`scene.speed`, `scene.distance`, `observations.locomotionTargetReached` and
`observations.mouthDistance` no longer determine these readers when enabled.
The user-tug fixture derives mouth distance **19** and completes even when the
supplied final-distance observation is 999. Moving the raw mouth point to
**20** keeps it waiting; distant target geometry can restart locomotion despite
a supplied successful reached result.

Output `actionRuntime` includes ordered `evaluations`, `readings`, final
`stateMachine` and `stackReset`. Enabled operation frames hold independent
state/stack snapshots. Pickup records state sequence `3,19,24`; swat records
`3,62`; both still end at earlier-stage goal restart 0. User tug still reaches
goal status 5. Reward-learning mode composes without extra RNG draws.

Original x86 corroborates all nine bodies; module, integration and native regression tests cover them.
Runtime-only mode still does not execute state handlers, stack compression/scheduling,
alignment, animation, movement, attachment physics or automatic goal selection.

## Native stack machinery and Fudger setup

The additional, default-off `useNativeStackMachinery: true` option requires
`useNativeActionRuntime: true` (and therefore action setup). It replaces the
remaining stack-helper request stubs with actual cloned-memory changes:

| Helper | Native entry | Browser implementation |
|---|---|---|
| `Stack::ResolveRand` | `0x48d6c0` | [native-stack-rand.js](../../../web/petz/native-stack-rand.js) |
| `Stack::Skip`, operand-count lookup | `0x48d680`, inline `0x47e952`/`0x47ec1f` | [native-stack-operands.js](../../../web/petz/native-stack-operands.js) |
| `Stack::Compress` | `0x48d730` | [native-stack-compress.js](../../../web/petz/native-stack-compress.js) |
| `PushScriptElements`, `PushScript`, `InsertElement` | `0x481340`, `0x481020`, `0x48d870` | [native-script-queue.js](../../../web/petz/native-script-queue.js) |
| Fudger reset, setup, start | `0x469b80`, `0x469cf0`, `0x469d00` | [native-fudger-setup.js](../../../web/petz/native-fudger-setup.js) |

`createTugStackSample(kind, stackCommands)` creates explicit synthetic pickup,
swat or `"tug"` fixtures. The two stack-mutation UI presets use the existing
`/api/scripts/<breed>` command descriptors; they remain disabled until that
metadata loads. `stackCommands` is the ordinal-indexed descriptor array, with
signed `argument_count` fields. No second hard-coded opcode-count table is used.
Existing runtime-only templates keep their original request-only behavior.

**Words, cursors and randomness.** RAND reads two literal bounds and advances
the word cursor in native order. It shares the same RNG as locomotion/reward.
Native signed arithmetic, inclusive bounds and degenerate ranges are preserved;
nested expression evaluation is not invented. Skip advances one word for a
scalar and three for an encoded RAND operand, without reading RAND payloads or
consuming randomness. The descriptor lookup uses the native wrapping
`opcode * 48` address calculation, not type-signature length.

Compression copies forward in the existing backing array and preserves stale
tail words and saved positions. Queueing writes into the existing selected
stack; these bodies do **not** allocate or select slots, and `PushScript` does
not call `InsertElement`. ResetStack's existing slot swap still happens before
queueing. Both queue and reset paths reuse the same compression implementation.
Actual capacity is `words.length`, not the `field94` watermark. The templates
explicitly provide 64 words, selector observations and `field2dc0`; these are
synthetic inputs, not recovered constructor defaults.

Repeated pickup/swat resets leave six live words:
`[0x40000001,0x4000000b,0,0x40000032,-1,0x40000003]`, cursor 0,
and saved positions `[0]`. The request's `endPos` terminator is not appended.
Queue dispatch lengths retain native do/while semantics and encoded sequence
handling. Reached frame-boundary expansion reads explicitly supplied
`runtimeInputs.rawFrames[frame].fieldc`; native resource acquisition/release
and queued-script playback are not simulated.

**Fudger records.** `actor.fudgers` holds `"0x1828"`, `"0x350"` and `"0x298"`
records. Raw doubles are unsigned low/high DWORD pairs, including increment
`field90/field94`; numeric JSON doubles must not replace these halves.
This retains infinity, negative-zero and x87-indefinite bits through JSON.
Pet stack reset updates the first record. Nonzero `field31fc`/`field3200`
enable state-exit setup/start at `0x350` then `0x298`, respectively. The fixture's
five-step alignment preserves `field20=120`, starts at step zero and records
increment bits `[0,0xc0380000]`: setup is real, but no alignment tick is run.

Output `stackMachinery` contains ordered `evaluations`, final `stackReset` and
`fudgers`. Operations and runtime evaluations include independent historical
snapshots; implemented requests are marked `projected`. Missing backing memory,
reached missing descriptors, malformed raw halves and exhausted RNG fail
explicitly without modifying input. Scan/recursion, insertion/expansion and
compression budgets remain bounded and reported, never silent truncation.

Tests cover mobile/desktop presets,
Fudger/reward composition, error recovery, shared RNG, selected-slot ordering,
unchanged inactive stacks and no browser-storage or network writes.
State handlers, queued-script playback, alignment stepping, animation, movement,
attachment physics and automatic goal selection remain explicit boundaries.

## Native playback primitives and Fudger ticks

`useNativePlayback: true` requires stack machinery and enables explicit
operations on the same cloned actor. `createTugPlaybackSample(kind, commands)`
provides pickup/swat presets; existing modes remain unchanged and return
`playback: null`. No operation automatically pumps a game loop.

| Component | Native entry | Implementation |
|---|---|---|
| Full stack SaveState / RestoreState | `0x48d780`, `0x48d7f0` | [native-stack-state.js](../../../web/petz/native-stack-state.js) |
| Supported command phase | `0x48272f` through continuation `0x484a86` | [native-stack-playback.js](../../../web/petz/native-stack-playback.js) |
| InternalUpdate and five Fudger mode bodies | `0x46a4a0`, `0x469e40`, `0x46a1c0`, `0x46a1f0`, `0x46a260`, `0x46a370` | [native-fudger-step.js](../../../web/petz/native-fudger-step.js) |
| Eleven Fudger control primitives | `0x469b20` through `0x469da0`, plus `0x45b730` | [native-fudger-controls.js](../../../web/petz/native-fudger-controls.js) |
| ScriptSprite UpdateFudgers | `0x485960` | [native-fudger-pass.js](../../../web/petz/native-fudger-pass.js) |

Supported explicit operation shapes (JavaScript notation):

```js
{ op: "queueScript", words: [7, 8, 9, 0x40000063] }
{ op: "saveStack" }
{ op: "scriptStep", context: {} }
{ op: "restoreStack" }
{ op: "fudgerTick", offset: 0x350, input: 120 }
{ op: "fudgerControl", offset: 0x1e0, method: "setDriftTarget", args: [5] }
{ op: "fudgerPass" }
```

**The command core is not full PopScript.** It supports command ordinals
`00,01,03,06,0b,20,32,63`, signed frame words and shared-stream RAND.
It returns `{kind:"frame", frame, continuation:0x484a86}` or
`{kind:"empty", frame:null, continuation:0x484a86}`. An alignment frame is
consumed without being yielded; END is a no-op here, not termination.
The preset's reset queue plus frames 7,8,9 yields **8, 9, empty**, with cursors
**8,9,9**. It does not increment the caller's `field2f94`, publish `field3258`,
advance secondary layers, execute the suffix or signal plan/animation completion.
The full inspected PopScript body is 11,422 bytes; hashing that body does not
claim every branch is implemented. Unsupported opcodes, downloaded-action
residency and nested stack restoration fail explicitly.

`runtimeInputs.stackPlayback` supplies `alignment`, `glueBall`, `otherPet`
and ordinal-keyed `requestedFudgerLists`, each with 59 nulls or raw Fudger keys.
These are primitive observations, not reconstructed geometry or list selection.
The core applies the native `field34` writes after the observed list is supplied.
Rectangle movement, other-pet notification and reference saving remain visible
external requests. In particular, the preset's `field3084` stays **3** rather
than fabricating a reference-state copy. Optional `scriptStep.context` passes
through to these callbacks; it does not supply an implemented draw-rect pipeline.

**Full stack state is separate from a saved cursor.** SaveState copies the
18-DWORD header at `+58..+9c`, including the backing words identity, plus saved
word data. Restore reinstates that identity before its native-order copy and
nulls the consumed saved slots. `field4` is the full-state depth, independent
of cursor depth `field84`; ten full-state slots are supported. The preset
restores cursor 0/end 9 without rolling back actor heading or command effects.
Backing capacity, watermark and stale tails remain distinct.

**Actual Fudger progression.** Raw InternalUpdate supports native modes 0..7,
suspension, forced targets, clamps and unknown-mode fallthrough. All eleven
controls are exposed: immediate value, lower/upper limits, suspend/resume,
aim target/default rate/rate, drift, decay and swing. Arguments retain native
order; `decayToTarget` genuinely ignores its first target argument. Swing's
alternate flag uses the low byte, and damping accepts numeric or raw halves.
Native CRT 53-bit precision and conversion sites are pinned. The implementation
reuses compatible motion helpers; it is not a general x87 instruction or
transcendental emulator.

`fudgerTick` consumes an explicit external current value and returns the new
signed value. `fudgerPass` performs the whole recovered sprite pass and publishes
its scalar destinations. Its inventory contains **39 controllers**, distinct
from the 59-entry requested-pointer list. Ballz observations live at
`execution.field3080`, with breed scales at `fieldc.field184` and group activity
fields `field98c..field9c4`. Added-ball morphing remains external; it is never
replaced with invented geometry/activity writes.

The preset's first six passes advance both alignment channels through
**96,72,48,24,0,0**. Aim continues through **1,3,5,7,9,11**; a later drift
control changes heading from -126 to **-121,-116**. Save/restore, queue
consumption and these passes share one actor but retain independent historical
snapshots, including nested Ballz observations. Output `playback.evaluations`
records each explicit operation/result and snapshots; `playback.readings`
records actual per-controller calls without repeating an entire snapshot per
channel.

Playback presets use compact JSON (about 40,000 characters with the original
descriptor table). An observed mobile-Edge paste of the 61,176-character
indented version took 34 seconds versus 0.08 seconds for compact JSON, so only
these large input presets change formatting; results remain formatted. The
65,536-character and 256-operation budgets are unchanged and tested against the
actual serialized presets.

Desktop/mobile checks cover frame
yields, restoration, successive alignment/drift, reward/RAND ordering,
unsupported commands, mode prerequisites and error recovery.
Full native prefix/suffix execution, rendering, geometry/reference callbacks,
requested-list selection, added-ball morphing, attachment physics and automatic
scheduling remain outside this probe.

## Native frame lifecycle

Default-off `useNativeFrameLifecycle: true` requires `useNativePlayback`.
`createTugFrameSample(kind, commands)` and the pickup/swat frame presets add
explicit `frameStep`, `lightFrame`, `holdFrame`, `swing` and
`advanceReference` operations. The last takes a boolean `increment`.
There is still no automatic game loop. Old playback-only projections retain
their external callbacks and return `frameLifecycle: null`.

Five parallel implementation tracks share the checksum-bound Ghidra export
and compose through [tug-execution-probe.js](../../../web/petz/tug-execution-probe.js):

| Projection | Native entry | Implementation |
| --- | --- | --- |
| BallState assignment / reference advancement | `0x4512b0` / `0x47e700` | [native-frame-reference.js](../../../web/petz/native-frame-reference.js) |
| Requested Fudger selection / nested stack return | `0x4813a0` / `0x47f770` | [native-playback-context.js](../../../web/petz/native-playback-context.js) |
| Swing / light / hold-point update | `0x4824f0` / `0x4825c0` / `0x47f1a0` | [native-light-frame-update.js](../../../web/petz/native-light-frame-update.js) |
| Supported primary prefix/suffix | `0x4826c0`, around the existing command core | [native-frame-update.js](../../../web/petz/native-frame-update.js) |
| Rectangle / ball movement, heading alignment and glue lookup | `0x454b50` / `0x454c80` / `0x4528d0` / `0x47e790` | [native-frame-geometry.js](../../../web/petz/native-frame-geometry.js) |

Reference equality examines **57 DWORDs**; assignment performs **77 forward
DWORD stores**, preserves the destination reference-list identity and then
handles list/resource work. `flag2d48` records inequality; advancing sets
`flag2d49` and optionally increments the current counter **after** copying.
The empty, null-resource list fixture is acyclic and survives JSON roundtrips.
Nonempty/resource-changing paths require explicit management callbacks and
fail if an unsupported helper is reached; they are not silently approximated.

Requested selection computes the native single/pair/all lists rather than
accepting the older 59-entry observation. Nested return decrements depth,
selects the parent stack and restores its action metadata without rewinding
its cursor. Swing uses the shared controllers and native signed target
arithmetic; null/zero `field3364` skips it. Light/hold updates do not advance
the primary counter or overwrite `flag2d49`.

Geometry uses the actual Ballz receiver. The model count and default glue ball
are reached through `actor+3080 -> +0c -> +184`, at model offsets `+08` and
`+322c`; the default is **not** actor execution `field322c`.
`runtimeInputs.frameLifecycle` supplies transformed Cartesian poses/cache
rectangles, frame-data headings, alignment/raw-offset observations, draw/hold
points and any reached target/swing observations. Flat frame-data records
become an internal ring lazily. Sentinel heading 9998 requires an explicit
raw-heading observation; output remains flat and JSON-safe. These bindings
implement geometry arithmetic, not model generation.

`frameStep` wraps the supported primary command core in recovered ordering,
including the actual `+124` sprite-wide Fudger pass. Its return mask combines
**1 = queue exhausted** and **2 = target inside half-open bounds**.
Rectangle publication precedes completion's real queue insertion of
`[ALIGN, END]`. Secondary execution, deferred alignment and unsupported
primary continuation flags fail explicitly if reached. Constraint/contact
and other physics callbacks remain external requests, not fabricated effects.
The secondary span is pinned as evidence, not claimed as implemented.

Both presets run four frame steps, then light and hold updates. Masks are
**0,1,1,1**; the primary counter reaches **4** and stays there through light/
hold. Current/reference counters finish **3/3**. The supplied pose fixture
produces rectangle **{left:133, top:118, right:173, bottom:178}**, preserves
hold point **{x:10,y:20}**, and leaves an ALIGN word at cursor 0/end 1.
These are synthetic regression results, not measurements of a live pet.
`playback.evaluations` retains independent actor/stack/controller snapshots;
`frameLifecycle` exposes helper evaluations and published geometry.

Desktop/mobile checks exercise both compact presets, actual masks/counters/
rectangles, reward/RAND composition, prerequisites, explicit unsupported-stage
errors, recovery, layout and read-only behavior. Compact presets remain under
65,536 characters and 256 operations.
Full primary coverage, secondary interpretation, nonempty reference-resource
management, rendering, generated poses, contact physics and scheduling remain
outside this probe.

## Native layered command playback

Default-off `useNativeLayeredPlayback: true` requires frame lifecycle.
`createTugLayeredSample(kind, commands)` and the pickup/swat layered presets
compose four new native modules with the existing mutable queue, Fudger and
frame helpers. No prototype or older playback mode changes automatically.

| Projection | Native source | Implementation |
| --- | --- | --- |
| Secondary command phase | `0x484d0e..0x48513c` inside PopScript | [native-secondary-playback.js](../../../web/petz/native-secondary-playback.js) |
| Primary controller commands | Verified PopScript branches and jump tables | [native-stack-controller-commands.js](../../../web/petz/native-stack-controller-commands.js) |
| Sound-verb decoding / loop skipping | `0x485550` / `0x481d30` | [native-stack-effects.js](../../../web/petz/native-stack-effects.js) |
| Throw / process alignment / initialize alignment | `0x481490` / `0x4816f0` / `0x4817a0` | [native-frame-requests.js](../../../web/petz/native-frame-requests.js) |

**Secondary queues.** `stackReset.secondaryStacks` holds up to five existing
stack IDs, distinct from `activeStack`. Per-slot execution fields retain their
native scalar offsets: bases `2d68`, `2d7c`, `2d90`, `2da4`, `326c` and `3280`,
each advancing four bytes per slot. The phase handles frame yields, control
bits, enable/disable, reference lookahead, conditions, sound dispatch and
descriptor-based skipping. It preserves the native quirk where secondary
enable/disable operands come from the **primary** queue. Lookahead restores
the cursor but not RNG: a RAND frame can be sampled again at actual playback.
Exhaustion on entry clears the enabled byte; exhaustion after processing
commands does not make that additional store. Repeat-count updates, including
999 wrapping, are native; reached action-resource restart still requires an
unimplemented external callback in this probe.

`frameStep` runs this phase before the actual Fudger pass and copies the
packed layer-enable bytes into current frame state. Explicit `secondaryStep`
runs only the command phase, without pretending to run the rest of a frame.
Conditions use explicit `runtimeInputs.layeredPlayback.conditionResults`,
indexed by the reached `"first,second"` argument pair. They are observations,
not a new implementation of the native condition evaluator.

**Primary commands.** The opt-in core adds request/event/layer producers
`04,05,09,5d,62`. The controller module adds `07,0f,30,31,37..3b,5b,5c`,
reusing actual requested-list selection, Fudger setup and controller methods.
Operands are consumed live with shared-stream RAND, not predecoded.
Unsupported primary commands still fail after consuming the opcode.
The default command core remains limited to its earlier eight opcodes.

**Sound and blocks.** The shared helper decodes native FX selectors and
candidate selection. Embedded FX at actor `+8` is represented by absolute
execution fields `8,c,10,flag14`; it is not a second divergent copy.
Even a single nonnegative sound candidate draws from the shared RNG when
dispatch is enabled. `soundGlobal` projects the reached native global clear.
Play dispatch emits an external audio request with a captured FX snapshot:
this does **not** play audio or establish that the selected resource exists.
The native queue callee and opcode `43` no-op are not invented audio effects.
Loop skipping nests markers `55..59`, stops at `11`/`12` at depth zero and
uses original descriptor arities. `63` is not its stopping marker.

**Deferred requests.** Primary `04/05` and `62` set call-local initialization
flags. The wrapper captures them and invokes alignment then throw initialization
**after rectangle publication and completion queue insertion**, using the same
mutable rectangle. The methods are also exposed as explicit
`initializeAlignment`, `initializeThrow` and `processAlignment` operations.
Throw reads supplied `frameRequestGlobals` in native order, starts alignment
and initializes real decay channels; subsequent frame steps advance them.
Selector `-12` alignment starts pending controller alignments without position
prediction. Position prediction requires full native state capture,
advancement, restoration and release; these callbacks, and reached swing-link
management, remain absent from the probe and fail explicitly. A no-op callback
is not used as a substitute for prediction.

Alignment increments/accumulators at `2dd4..2de0` are numeric **binary32**
values, not raw DWORD bit patterns. The processing regression's increments
`float32(11/3), float32(-7/3)` move a rectangle by **11,-6** after three calls,
not 11,-7: the live intermediate sum and stored binary32 value have different
truncation behavior. Throw globals in the fixture produce decay values
**86,-83**; a real two-frame producer/decay sequence yields rectangle
`{left:196,top:117,right:236,bottom:177}`.

The layered presets initialize aim parameters through native commands, reach
heading **44**, and yield secondary frames **[6,7]**, then **[7,8]**, before
both layers finish. Primary masks remain **0,1,1,1**. First-frame primary/
secondary control masks are **32/8**, because a real conditional skip prevents
the second secondary bit. Layer-enable bytes publish as **257,257,0,0**.
The sound fixture requests ID 7 and consumes samples **[0,0]**; combined
locomotion, reward, command RAND and sound selection consume **[0,380,8,0]**.
These are explicit synthetic observations, not a claim of native scene parity.
Presets remain compact JSON below the 65,536-character input budget.

`layeredPlayback.evaluations` reports reached helper operations;
`soundRequests` reports external audio requests, and `soundGlobal` the projected
global. Existing per-operation histories include independent secondary stacks,
raw controller state, references and actor fields. All inputs remain cloned.
Complete primary coverage, condition evaluation, secondary resource installation,
prediction snapshots, generated geometry, audio playback, contact physics and
automatic scheduling remain separate work.

Desktop/mobile UI checks cover both presets, secondary frames and
enable bits, skipped controls, sound requests, four-way shared RNG/reward,
post-publication throw/decay, float alignment processing, prerequisites,
missing restart errors and recovery.

## Native action scheduling

Default-off `useNativeActionScheduling: true` requires layered playback.
Read-only original-x86 verification covers:

| Native body/span | Projection |
|---|---|
| `0x482b45..0x482dfc`, `0x4838ab..0x48391e` | Primary blocks `11/12/54..5a`: counted/callback/chance/else, dialog/listen state and cursor restoration. |
| `0x482e4b..0x483129`, `0x483276..0x48330f` | Layered producers `2a..2d` and primary reference command `3e`. |
| `0x480690`, `0x480650`, `0x480620` | Layered action installation, single reset and reset-all. |
| `0x47f7b0`, `0x481c20`, `0x481b90`, `0x480550` | Stack push, backward frame lookup and primary/secondary remaining getters. |
| `0x481bd0`, `0x57e250` | Base and pet script callback dispatch. |

Blocks retain native scalar arrays: depth `field2fc0`, repeats at
`0x2f98 + depth*4`, saved cursor at `0x2fc4 + depth*4`, and condition state
at `0x2fec + depth*4`. Repeat **999** remains infinite until another native
state change; the command core still enforces its 4096-instruction budget.
The native depth assertion and unsupported memory/diagnostic paths fail
explicitly rather than becoming successful no-ops. Repeating `endBlockAlign`
and glue commands `13/14` pass their call-local glue ball through the actual
frame suffix, selecting ball-relative geometry in that same update.

Conditional layered producers read every operand before dispatching the
callback. They select the **second operand on nonzero**, third on zero; the
decompiler's apparent callback-type-as-action expression was disproved by x86
stack offsets. Primary `3e` writes an active slot directly, including a `-1`
reference; it does not perform the secondary interpreter's reference lookahead.

Layer installation selects ordinary/special action records using `field33a4`,
and own/reference script sources `field33c4`/`field3390` using signed16
`action.field1a`. It selects a variant using signed remainder by `field4`,
walks length-prefixed words from `field1c`, and queues the native reference
prefix before the selected script. No allocation or Ballz lookup is invented.
The shared queue accepts an interior word offset without slicing: compression,
source/destination aliasing, callback mutation and pointer reload order remain
observable. Sequence-to-end/start uses the actual `execution.field3080` Ballz
receiver in this mode, not the older flattened resource observation.
Secondary exhaustion invokes this same installer for real repeat restarts.

Stack push saves the previous frame/action fields, selects existing storage,
and clears the selected queue's logical end and cursor; callers must then
populate it. Backward lookup scans the **whole logical queue**, records
post-read word offsets, and restores the incoming cursor but not RNG state.
For `[7,8,9]`, incoming cursor 2 and count 1, it returns **3**, not 2.
The secondary remaining getter is a native **0/1** result, not a frame count.

Pet callback type 0 delegates to native percentage sampling, type 1 preserves
the adult-sound virtual return's low byte, and type 2 tests shell `field30==0`.
Base callback type 1 instead draws shifted RNG parity. Unknown types return
zero without touching irrelevant inputs. `runtimeInputs.actionScheduling`
supplies `sourceWords` keyed by source address, `canSoundAdult` as an explicit
virtual-return observation and `callbackGlobals`. Pet callback dispatch
replaces the older supplied `conditionResults` only in scheduling mode.

New explicit probe operations are `installLayer`, `resetLayer`, `resetLayers`,
`pushStack`, `popStack`, `stackRemaining`, `layerRemaining`,
`walkFramesBackwards`, `petScriptCallback` and `baseScriptCallback`.
`actionScheduling.evaluations` records reached blocks, callbacks and mutable
helper results alongside the existing independent playback snapshots.
Caller inputs and original assets remain unchanged.

Pickup/swat scheduling presets stay below **50,000 characters**, use the
original 100 command descriptors and run ten frame updates. Primary return
masks are **0,0,0,0,0,0,1,1,1,1**; block depths are
**3,3,2,3,3,2,0,0,0,0**. Layers yield
`[6,9],[7,9],[7,9],[6,-1],[7,-1],[7,-1],[6,-1],[7,-1],[-1,-1],[-1,-1]`;
five installations include three genuine restarts. Their final rectangle is
`{left:163,top:58,right:203,bottom:118}`. Combined locomotion, reward, command
RAND, sound, pet callback and chance blocks consume **[0,380,8,0,196,0,0]**.
The expanded RNG test deliberately uses two bounded queue insertions rather
than exceeding the native 31-word varargs copy limit (the first word plus 30 more).

Tests cover nested true/false/else yields,
infinite-loop bounds, source variants, repeat/reset behavior, native callback
bytes, stack push/pop, queue aliasing, glue handoff, shared RNG, independent
snapshots and explicit missing-source/prerequisite failures, and the
desktop/mobile pickup and swat scheduling UI including read-only storage.

This remains a bounded research projection, not automatic whole-game action
scheduling. Primary action installation, dialog peer effects, missing stack
allocations, positional prediction, generated geometry, audio output and
contact physics remain external. Original resource-script acquisition and the
adult-sound predicate body are not implemented by these observation adapters.
The contained-popup requirement is unchanged; no detached game dialogs have
been introduced.

## Native primary actions and transitions

Default-off `useNativePrimaryActions: true` requires action scheduling.
It covers stored loading, primary call commands, transition construction and
action entry.

| Native body/span | Reconstructed behavior |
|---|---|
| `0x480860`, `0x480820`, `0x480a60` | Stored variant loading, signed dialog-element count and transition suppression. |
| `0x47f810`, `0x480330`, `0x480440`, matrix accessor `0x481f00` | Five-slot transition construction and neutral/action entry transition requests. |
| `0x48330f..0x483740` | Primary transition request `2e` and nested play/store/recall `27/28/29`. |
| `0x47e6a0`, `0x48d870` | Last-script-index storage and overlapping in-place word insertion. |
| `0x4827d4..0x482955` | Action-entry state, signed role dispatch and shared-RNG dialog parity. |

Stored loading selects the original mutable script array through the same
`runtimeInputs.actionScheduling.sourceWords` provider as secondary loading.
It retains the native source pointer/word offset across transition callbacks,
queues `actionStart(action)`, pushes the selected length-prefixed body and
appends alignment/action-done. Explicit and selector-chosen variants use
signed remainder; an absent own source returns **-1** without reaching action
metadata. The native flag argument is unused. Queue insertion remains bounded
by explicit physical storage; there is no invented allocation or source copy.

Primary calls use the real stack push/pop path. Recall reads
`stackReset.lastScriptIndices`; store writes the last returned variant and
mirrors it to the live peer when present. The native peer lookup occurs twice,
so the second receiver is not replaced with a cached first result.
Lookahead restores cursors but retains RAND effects. Delayed dialog insertion
uses post-read offsets and native overlapping movement, without changing the
backing array or silently expanding capacity.

Action entry writes current action `field3030`, clears the frame counter,
derives byte `flag3014` from signed16 metadata `field10 == -2`, and updates the
neutral state only outside its sentinel. Dialog role `field16` is signed16;
role two draws `(rand >> 2) & 1` only when the peer state is five.
Null commands `21..26` consume real operands, including RAND. Despite their
names, `15/16` map to the original default handler, not direct interruption
flag stores; this projection does not invent those stores.

Transition observations live in `stackReset.neutralGraph`:
`normalWords`, `normalToSpecialWords` and `specialWords`. Normal cells are
`normalWords[from * field33ec + to]`; zero fails the edge-presence test.
Candidate counts `field3016/field3022` and matrix dimensions
`field33ec/field33f0` are independent native observations. Downloaded states
start at **20000**, distinct from special actions at **100000**.
Construction preserves the five-output limit, native search/write order,
signed entries and physically bounded reads; it consumes no RNG.
Both the stored loader and transition helper share byte **`flag3015`**.
Suppression skips automatic transition insertion; a stored action whose exit
differs from the sentinel clears that same byte.

New explicit operations are `pushStoredAction`, `transitionToState`,
`transitionToAction`, `buildTransition` (with a supplied five-word output
array), `suppressAutoTransition` and `dialogElements`.
`primaryActions.evaluations` retains independent operation/state histories;
`lastScriptIndices` exposes cloned actor/peer tables. Supported native
diagnostics `recall-unset`, `dialog-no-frame` and `dialog-clamped` are recorded
in `primaryActions.diagnostics`, the request trace and the UI warning count.
Their verified native continuations run; missing memory/resources still
throw explicitly. Failed transition construction returns false, while an
unavailable requested neutral transition remains an explicit diagnostic error.

Both presets fit below **53,000 characters**, retain all 100 original command
descriptors and perform nine frame updates. Masks are
**0,0,1,1,1,1,0,1,1**, primary frame IDs **12,12,8,8,8,8,14,14,14**, and
primary depths **1,1,0,0,0,0,0,0,0**. The secondary slot yields
**11,12,12,9,10,-1,-1,-1,-1**. Store and recall both select child variant one;
only store selection advances the selector stream. A final real transition
loads action two and finishes at neutral state **1**, with selector cursor
**4** and rectangle `{left:165,top:-10,right:205,bottom:50}`.

Tests cover original
byte pins, source/callback aliasing, signed metadata, nested return, reference
sources, native diagnostics, peer memory, suppression, transition graphs,
physical bounds, independent snapshots and immutable caller input. The
desktop/mobile UI checks cover both primary presets, masks/frame IDs, call
depths, layered restarts, transition completion, visible native warnings,
missing sources, prerequisites and recovery.

The development server's listen backlog is **128** (`PetzHTTPServer.request_queue_size`).
With the runtime's default of **five**, the burst of module requests of a cold
page start could be refused (`net::ERR_CONNECTION_REFUSED`) while the listener
stayed alive, which left the page uninitialized. A regression with 32 pending
connections times out at five and passes at 128; HTTP protocol, handlers and
loopback binding are unchanged.
Thirty-one JavaScript syntax checks, Python syntax/compilation, whitespace and
original executable/toy hashes also pass.

This is not a complete primary interpreter or automatic whole-game scheduler.
Script/graph observations and existing stack allocations remain supplied;
downloaded-action residency, unsupported command branches, dialog peer
effects, positional prediction, audio output, generated geometry and physics
remain explicit boundaries. No original game file is modified, and no
detached game dialog is introduced.

## Native gaze and dialog coordination

The default-off `useNativeGazeDialog` mode requires `useNativePrimaryActions`
and its complete prerequisite chain. Three parallel implementation tracks
provide [target controllers](../../../web/petz/native-gaze-targets.js),
[look commands and reference links](../../../web/petz/native-gaze-commands.js), and
[dialog coordination](../../../web/petz/native-dialog-coordination.js). The execution
probe connects these to the existing command core, geometry, Fudger pass and
frame suffix rather than recording successful-looking requests.

Native helper bodies are pinned against the unchanged original executable:

| Native body | Address | Bytes |
|---|---:|---:|
| SetTargetLocation | `480a70` | 294 |
| SetEyesTarget | `480ba0` | 272 |
| SetHeadTarget | `480cb0` | 768 |
| ResetHeadEyes / ResetEyes | `47e7d0` / `47e800` | 46 / 21 |
| GetBallOffset | `455140` | 80 |
| MakeFocusRect / MakeFocusRectBall | `47f630` / `47f6f0` | 188 / 113 |
| XDLink::Detach / AttachTo | `4032e0` / `403300` | 29 / 35 |
| StopWaitingForOtherPet | `47ee80` | 454 |

The primary gaze span `483f39..484660` implements `17..1f`, `3c`, `3d`,
`41` and `61`. The `0d/0e` dialog span is `482dfc..482e4b`.
Instruction pins cover live pointer reloads, callback order, binary32 spills,
signed division, constants, command dispatch and actual attachment stores.
The native head limits at actor `41c/420` remain the canonical
`fudgers["0x408"].field14/field18`; no duplicate execution fields are created.

Eyes retain integer X but spill Y to binary32; head targeting spills both.
Integer subtraction, low-EAX `_ftol` results and head magnitude scaling wrap
as signed DWORDs before subsequent clamps. Native division faults remain
explicit errors. Target controllers reuse the raw Fudger controls; the focus
rectangle reuses Cartesian pose projection and the existing native fixed
sine/cosine table arithmetic. JavaScript floating-point functions reproduce
the verified arithmetic order and tested cardinal/quadrant/boundary cases,
but general bit-for-bit x87 equivalence is **not claimed**. In particular,
the native runtime precision-control environment has not been independently
established for extreme square-root rounding boundaries; mathematical integer
square roots are not substituted on the unsupported assumption of 64-bit
mantissa precision.

`runtimeInputs.gazeDialog` supplies per-receiver `spriteSelectors`,
`referenceHeads` and the live random-point `globals` record. The latter
contains `field2ac/field2b4` (X min/max) and `field2b0/field2b8` (Y min/max).
Each random coordinate consumes the shared CRT stream and preserves the
native three-global-call read order. `referenceHeads` identifies the observed
target-owned list head, including the native virtual-base adjustment; it is
not an invented object allocator.

Reference identity is serializable:

```text
actor.scriptReferences.selfNodes["0x3378"] = head-node ID
actor.scriptReferences.selfNodes["0x3368"] = body-node ID
actor.scriptReferences.nodes[external ID] = {field4: previous ID, field8: next ID}
```

Head-node `field4/field8` alias execution `337c/3380`; body-node aliases are
`336c/3370`. They are not duplicated in `nodes`. Target fields `3384/3374`
store sprite keys or null. Actual detach and attach writes run against these
records. Head and body can share a target list, then unlink back to their own
self IDs without cyclic JSON objects. Missing list heads/selectors fail.

`lookAtUser` is call-local, not an actor-global mode. Both native alignment
correction points re-aim head Fudger `408` after a heading change greater than
six units in magnitude. The existing default-off frame path still rejects
unsupported call-local flags. Later look commands do not incorrectly clear
the same-call pending flag.

Dialog notifications invoke the peer's native helper on its cloned
state, including action completion and ready-loop blocks. `0e` consumes its
discarded operand through the actual RAND reader; `0d` consumes none.
Missing dialog peers fault explicitly. StopWaiting changes states `2/3` to
`1` and `4` to `2`, scans the active queue with native operand handling,
captures up to 100 frames, restores the saved cursor, and only then caps the
blend count to five. Capturing 100 frames does not terminate the scan.
Allocated stack slots, ten saved cursor cells and native saved-action fields
remain caller-supplied. Queue insertion and previous-stack cursor restoration
are real mutations, not requested future effects.

Frame blending reads the existing `stackReset.capturedValues` array through
`getFrameUpdateBlendFrames`. It does not create a divergent second array at
execution `field2df8`; the older standalone frame adapter retains its original
default when the callback is absent. `gazeDialog.sprites` exposes final peer
state, queues, captures and reference records. Per-operation actor snapshots
and handoff snapshots remain independent of caller input.

The pickup/swat presets fit the actual 65,536-character input budget at
**55,042 / 55,022 characters**. They retain the preceding primary/layered
scenario, then run random/location/eyes/user/sprite look commands, shared
body/head references, target hit tests and bidirectional dialog handoff.
Across 17 frame updates, masks are
**0,0,1,1,1,1,0,1,1,0,0,2,2,0,1,1,1**. Final actor blend
`[frame,percent]` values are **[13,33], [14,66], [-1,0]**.
The peer captures **4,5,6,7,8,9**, caps its count to **5**, selects the
allocated `next` stack and restores the preceding cursor to **2**.
Shared random samples are **0,0,32767,10000,20000,1234**.

Tests cover the module groups and native evidence pins.
Desktop/mobile UI coverage includes both presets, exact completion masks and
blend values, peer state, immutable compact input, reference errors, mode
prerequisites and recovery. Existing modes remain default-off and unchanged.
Generated Cartesian poses, blend offsets, scene rendering, positional
prediction, audio and contact physics remain explicit boundaries. These
research controls do not implement original game menus; future game dialogs
must still remain inside the game container.

## Native spatial playback

The default-off `useNativeSpatialPlayback` mode requires `useNativeGazeDialog`
and its existing playback chain. Three independently implemented modules
connect to the same canonical actor, stack, Fudgers and reference graph:

| Projection | Native evidence |
| --- | --- |
| [Spatial commands](../../../web/petz/native-spatial-commands.js) | Primary `PopScript` dispatch at `0x4826c0`: `08`, `0a`, `0c`, `10`, `36`, `3f`, `40`, `42`, `5e`, `5f`, `60`; individual branch byte pins |
| [Raw-frame offsets](../../../web/petz/native-raw-frame-offsets.js) | `0x4552b0`, 622 bytes; SHA-256 `73d6766a4c337f658681ca15c8e5f715b1e0bde5988664c73563d868008b3d75` |
| [Sprite and suitable-peer selectors](../../../web/petz/native-sprite-selectors.js) | `0x4b6950`, 425 bytes; `0x4b8f80`, 612 bytes; both pinned against the original executable |

Selector `1` resolves the cursor; `2` retains and releases the case singleton;
`3` invokes suitable-peer selection. Values above `99` scan the captured
registry and compare the signed lower WORD against the instance ID. Unknown
selectors return native null. Suitable-peer selection uses the preferred
`field3cdc` pet when valid, otherwise the first non-busy ordered candidate.
The preferred pet need not pass the fallback busy predicate. Candidate
enumeration remains an explicit virtual-call observation, not a reconstructed
whole-scene search.

Temporary outputs, case references and candidate entries use real intrusive
attach/detach operations in the shared serializable reference graph. Candidate
references are destroyed in forward order and their array is freed once.
Primary action entry/end, ready-loop blocks, gaze and dialog all use this
selector path when enabled; there is no fallback to the old chosen-peer map.
Swing owns the actor's `0x3358` reference, stores its target at `field3364`,
and drives Fudgers `0x298` / `0x350` from that target's observed hold point.
Clearing swing detaches its actual reference. The synthetic fixtures explicitly
initialize the Fudger target fields; runtime validation is not
relaxed for absent state.

`08` consumes three operands and yields immediately to the frame suffix.
It does not consume the following literal frame or a pending alignment flag.
The suffix still applies an active persistent motion-scale override from
`3f` / `40`. Command `36` obtains its glue ball, reloads the Ballz receiver,
computes the raw offset, and stores X/Y/Z without yielding or changing the
current frame. The dialog-blend suffix uses the same computed-offset helper.
Native discarded-operand/debug-no-op paths still consume their real operands,
including RAND.

Raw offsets acquire both decoded frame identities, compute alignment, read
the second point before the first, rotate its X/Z through the existing
256-step fixed-point trig path, narrow rotated coordinates to signed shorts,
then subtract before releasing either frame. Releases traverse the live ring
for the source and destination independently. Root dispatch depends on node
identity with the ring head, not with the Ballz receiver. Repeated acquisition
of the same frame retains two leases and releases both. Raw points are never
mutated. Missing frames produce an explicit XApex `0x24` error; unbalanced
release or absent required observations also fail explicitly.

`runtimeInputs.spatialPlayback` supplies `registry`, `caseSprite`, per-receiver
ordered `candidates`, byte-valued `petPredicates` / `busyPredicates`, and decoded
`rawFrames` with signed-short XYZ `points`. Existing frame-data ring,
reference-head and hold-point observations remain shared. The trace exposes
selector/command/offset evaluations plus reference and raw-frame lifetimes.
The probe also accepts:

```js
{ op: "spriteSelector", receiver: "actor", token: 3 }
{ op: "rawFrameOffset", from: 7, to: 8, ball: 0 }
{ op: "spatialResources" }
```

Pickup/swat presets measure **57,323 / 57,303 characters**, below the real
65,536-character UI limit. Their last six frame masks are **0,0,0,0,0,1**;
`[current,blend,percent]` values are **[9,12,25], [13,12,25], [14,11,35],
[8,9,60], [7,9,60], [8,9,60]**. Swing targets **[-30,-20]** use the toy's
hold point and length **16**, then detach. Direct selectors return
**cursor, case, partner, toy, partner, null**, including lower-WORD instance
matching. Dialog `12 -> 13` and command `9 -> 10` offsets are **[-3,-2,1]**;
the cross-node `7 -> 8` offset is **[-9,-2,11]**. Final resource state is:

```json
{"liveReferences":[],"liveCandidateArrays":0,"liveRawFrames":[]}
```

Native varargs copy accepts **31 words**, not 32. The queue exports this limit and both gaze/spatial
presets share it, preserving the forward-head and final direct-blend commands.
Regression coverage checks the limit and reached commands, not just final
success. Desktop/mobile coverage checks both presets, exact
outputs, compact input preservation, missing-frame errors, prerequisite
errors, recovery, no overflow and no storage or game-file writes.

This is spatial playback projection, not resource decompression, generated
animation poses, live scene rendering, contact physics, positional prediction
or general bit-for-bit x87 emulation. Earlier modes remain default-off and
retain their observation-based adapters. Future game menus and dialogs must
still remain inside the game container.

## Native sound playback

The default-off `useNativeSoundPlayback` mode requires layered playback, not
spatial playback. Its combined pickup/swat presets also retain the completed
spatial, gaze/dialog and action sequences. Three native projections
replace request-only sound handling in this mode:

| Projection | Original executable span and SHA-256 |
| --- | --- |
| [XSoundPlay](../../../web/petz/native-sound-playback.js) | `0x48c040`, 856 bytes including catch; `d3c74036b911a64743b1a57baaa90dea319dc19f0170f6fc3799419835c71716` |
| [GetSoundName](../../../web/petz/native-sound-names.js) | `0x48c950`, 492 bytes; `b355aa3a04695080de08548159d62c1cefb68750a3ceef2727224f5773116b9c` |
| [PlayCachedSound](../../../web/petz/native-sound-cache.js) | `0x42f520`, 548 bytes including catch; `54a242d1b2613806f47cf7105411d4fded069e93449732d0736a17e93099e847` |
| [DxSHandle::IsValid](../../../web/petz/native-sound-cache.js) | `0x42eb80`, 79 bytes; `912b299c2e079e49dd8b251d52e4a59dcb82ac25cf2facccc04e7f22817a0c8b` |

Sound gates preserve repeated shell/screen-saver global reads. Disabled
playback returns the native five-zero-DWORD handle without looking up a name,
reading FX or touching file/cache state. Enabled playback retains the original
FX pointer and converts volume `(volume-100)*100`, pitch `pitch*pitch*pitch/100`
and pan `pan*10` with signed DWORD wrapping and truncating division. Loop
conversion writes a numeric byte `0` or `1`. A cache miss rebuilds FX after
the file load, reads the byte size before locking, reloads the mixer after
locking and reloads memory for unlock.

Name lookup rewinds and locks the supplied sound-list memory, skips its header,
reads through the requested unsigned index and joins the path with the verified
backslash separator. The shared native name buffer remains a mutable identity
across calls. Byte-string, NUL and LF handling is preserved; names are not
trimmed or silently normalized. Fgets reads are explicit callback observations,
not a new implementation of all XMemory stream parsing.

Cache matching uses name, owner, converted volume/frequency/pan and a zero
busy field. Matching increments non-`-1` ages with native wrap, resets the
chosen age, plays the observed buffer and clears its post-play byte. A slot's
five-DWORD `handle` is its only handle backing: slot ID, generation, validity
word, owner and identity are not duplicated in divergent properties.
Validation compares native identity/generation fields and clears only the
supplied handle's low validity byte, retaining its upper bytes.

Native failures are not silently presented as playback success. Cache HRESULT
failures report a diagnostic, leave the native critical section and return a
zero handle before the caller attempts its fallback. XSoundPlay catches its
known native null-pointer/file errors and typed `NativeSoundNameError`
exceptions, reports them, then applies the original byte-only invalidation.
The name-error type is limited to the three actual native Exceptf branches;
the original ThrowInfo resolves to `.?AVExceptf@@`. Missing observations,
invalid projection data and arbitrary callback errors still propagate.
There is no blanket catch or synthetic finally/unlock: exceptional partial
state follows the recovered body rather than claiming all errors clean up.
The UI displays native diagnostic counts and their trace details separately
from unhandled inspection errors.

`runtimeInputs.soundPlayback` supplies shell globals, the shared `nameBuffer`,
the shared `{count,slots}` cache, buffer HRESULT observations, file-load
results and cold-backend slot replacements/handles. The actor's `field20`
holds explicit sound-list reads; `field24` holds observed file data and locks;
`field28` is the mixer identity. Actual file decoding, DirectSound allocation
and device playback remain external. Cold-slot replacement is explicitly
marked `externalBackend` in the trace, not claimed as reconstructed allocation.
The probe also supports `soundName`, `soundPlay`, `soundHandleValid` and
`soundResources` operations.

The **58,755 / 58,735-character** pickup/swat presets fit the 65,536-character
input limit. Stack `soundPlay1` produces handle **[0,87,1,0,107]**; an observed
cold load then a cache hit each produce **[1,88,1,0,108]**. The converted FX
is **{field0:-2500,field4:10000,field8:-150,flagc:1}**. The backend sequence is
**bufferPlay, fileLoad, coldPlay, bufferPlay**. Final list/file lock counts and
cache depth are zero. Queue/stop debug no-ops remain native no-ops; they do not
invent playback or cancellation.

## Sound channel routing (intentional improvement)

The original game's lack of category controls is intentionally not preserved.
[The browser audio layer](../../../web/petz/audio.js) provides four independent buses:

| Stable channel key | Future menu category |
| --- | --- |
| `music` | Music |
| `ambience` | Ambient/environment sounds |
| `petVoices` | Pet voices |
| `effects` | Toy and UI sound effects |

`getSoundChannelMixer(audioContext)` shares one mixer per context.
`setChannel(key, {volume, muted})` accepts independent partial settings with
linear volume `0..1` and a boolean mute. `getChannel(key)` returns a copy.
Defaults are volume `1`, unmuted, preserving prior output level. Gain changes
use a 15 ms ramp. Mute retains the selected volume and does not stop, skip,
reschedule or replay voices. Settings survive replacement of a preview using
the same context, but do not leak to other contexts or write browser storage.

`SoundPreview(context, defaultChannel)` supports per-event `channel` overrides.
Routes are copied and validated before asynchronous asset preparation.
Unclassified generic previews default to `effects`; the current original-pet
action and breed-script callers explicitly use `petVoices`. Future music,
ambience, toy and UI producers must assign their categories explicitly rather
than guess them from a numeric sound ID.

Channel gain sits at the browser output stage. It does **not** change native
gates, RNG consumption, resource IDs, converted FX or cache matching. This
four-bus mixer has no menu of its own; the game's Sound Options panel and its
categories are described in [Menus](../interface/menus.md#native-page-menus-go-to-and-options).

Audio tests verify routing, independent mute/gain,
immutable event routes, unchanged scheduling and actual rendered PCM gain to
within `0.00001`, plus real original-pet PCM playback and error/cleanup paths.
The desktop/mobile inspection UI checks cover both combined sound presets,
native diagnostics, observation errors, recovery and unchanged input/storage.

## Bugs

- [Missing adult cat sounds](bugs/original/missing-cat-sounds.md) (original game): Five breeds name missing or unreachable recordings. The port corrects the names, uses matching calls or looks up the named breed.
- [Two dog breeds' sound lists name sounds that cannot be found](bugs/original/sound-list-rows-name-sounds-that-cannot-be-found.md) (original game): Seven rows of the Dachshund's and the Jack Russell's sound lists play nothing in the original; Reframed corrects their names.
- [A sound name with a slash stopped the game](bugs/port/a-sound-name-with-a-slash-stopped-the-game.md) (port): The resource lookup threw for a name that no module can hold.
