# Primary action execution

[Documentation](../../README.md) | [Engine](README.md)

Execution of a pet's primary script commands one update at a time: child queues, action boundaries, Fudger advancement, heading and geometry caches, alignment, contact cues, rectangle publication and positional prediction.

## Incremental primary command execution

`prepareNativePrimaryProgram` and `stepNativePrimaryCommands` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) connect the recovered look,
Fudger-target and layered-action handlers to a resumable primary queue.
This is separate from `runTrace` and its research RNG.

```js
const prepared = prepareNativePrimaryProgram(bodyWords, selector, frameInventory);
let runtime = {
  words: prepared.words, cursor: 0, ballState, channels, slots,
  selector: prepared.selector ?? selector,
  look: lookMetadata, scriptFrameCount,
  blockState: { stack: [], previousResults: explicitPreviousBlockResults },
};
const primary = stepNativePrimaryCommands(runtime, {
  look: screenInputs,
  secondary: { actions: importedSecondaryActions, frameInventory },
  resolveCallback: (type, parameter) =>
    evaluatePetScriptCallback(type, parameter, callbackContext, nextRawSample),
}, nextRawSample);
runtime = primary.state;
```

Preparation accepts a bounded **queue/body** word stream, not a length-prefixed
SCP resource or an `endPos`-terminated source variant. A retained `startPos` is
a runtime no-op. It expands `sequence2`, `sequenceToEnd1` and
`sequenceToStart1` with the existing native preparation/selector helpers.
Plain frames, runtime `rand2` frames, the three look commands,
`setFudgerTarget2`, `playLayeredAction3`, `cueCode1`, counted/chance/callback/else blocks,
`endBlock0`, `startPos`, `actionStart1`, `actionDone0` and `alignScripts0` are
retained, along with ordinary `playAction2` calls. Other controls, including
talking tokens, recall/store calls, `endBlockAlign0`, dialog-synchronization
and listen blocks, fail explicitly
before preparation samples are consumed, even inside skipped branches.
The encoded and expanded queues are each limited to 4096 words. Runtime random
tokens remain unevaluated; preparation-time sequences expand even inside a
subsequently skipped branch.

Each `stepNativePrimaryCommands` call executes commands from the retained
cursor until it consumes **one** primary frame or drains the root queue.
Managed child queues that drain before a frame resume their parents in the
same invocation. It returns
`{state, frameId, complete, events, instructions}`:

- `frameId` is the emitted resource ID, or null for a command-only/already
  exhausted call. No frame is invented in the latter case: the previous
  BallState primary ID remains stored.
- `complete` tests queue exhaustion **after** the consumed frame. It is true
  on the final primary frame, not one call later. If commands follow that
  frame, they run on the next call before completion is reported.
  This describes the **current** queue: a final child frame can report true
  with a parent still pending. The next invocation restores that parent.
  Managed root completion additionally requires an empty `callStack`.
- The signed `scriptFrameCount` (actor+`0x2f94`) increments once per call,
  including command-only/exhausted calls, with native 32-bit wrapping.
  An executed `actionStart1` resets it before that call's final increment.
- Events retain execution order and queue word offsets. Target events name the
  selected channels; layer events report their actual variant selection.
  Future frame operands and commands are not executed early.
- `instructions` counts dispatched entries and scanned skipped entries, including
  closing block commands. A call may process at most 20,000 entries; exceeding
  that safety budget throws rather than hanging on a frame-free loop or
  reporting partial success.

Block-bearing queues require explicit `blockState`: an active `stack` plus ten
signed 32-bit `previousResults`, indexed by native depth. These results belong
to the sprite, not a lexical action: retain them when supplying another queue.
An empty stack is appropriate only outside a block. Returned stack records
retain opening `wordOffset`, body `start`, closing `end` and `remaining` count;
on resumption they must agree with the active blocks in the parent queues
followed by the current queue/cursor. Do not reset this
state between primary frames. Block-free existing callers may omit it.

- Loop operands evaluate only on entry; rewinding resumes the body without
  resampling the count. Nested blocks re-enter normally.
- Chance resolves its threshold first, then always consumes a raw sample:
  `(sample >> 2) % 100 < threshold`, without clamping or short-circuiting.
- Callback resolves type then parameter and requires an explicit synchronous
  `input.resolveCallback(type, parameter)`. Its signed integer result is a count,
  not a boolean. The pet adapter above uses the same raw provider; arbitrary
  callback implementations must supply their actual runtime semantics.
- Else tests whether the previous result at the current depth is zero and
  stores that inverse. Nested results do not overwrite the enclosing result.
- Only a zero count skips the body. Negative counts enter once before their
  signed decrement is tested; `INT_MIN` wraps to `INT_MAX`. `999` never
  decrements, including when a larger count reaches it. Such frame-yielding
  loops remain active across calls; the per-call budget does not invent a
  total-duration limit.
- Skipping traverses nested blocks without executing their commands or drawing
  their random operands. **Standalone `rand2` frame tokens still draw and are
  discarded**, as in native `SkipBlock`; events expose these discarded values.
  Dynamic random control-word dispatch remains unsupported.
- Closing commands run on the call after a block's last emitted frame. A
  closing-only call retains the previous pose. An `endBlock0` at depth zero is
  a no-op; unmatched openings are rejected before execution.

The bounded implementation accepts up to nine lexical block levels. Native
entry increments depth and reports an error at ten; this implementation rejects
that unsafe structure before consuming any preparation samples, even if the
deep branch would later be skipped. This is a safety boundary, not an assertion
that the original game enforced the same early validation.

The explicit runtime state owns one 59-slot `channels` inventory and one
0x134-byte `ballState`. Look commands map native indices 3/4/10/11 to the
existing head/iris handler; target commands write that same inventory, so
successive look and Fudger commands cannot diverge into separate target stores.
Look-at-user reads the **current BallState body yaw**, not its aim target or a
caller override. Gaze mode is written to BallState `+0x88`; head/iris current
outputs are not advanced by these setters.

`look` is null when no look state is supplied, or metadata containing the
default/restored distance divisor, head mode, eyes-only/tracked state and
per-call user-look flag. It must not duplicate `channels` or `gazeMode`.
The per-call flag resets on entry and remains sticky through commands in that
call. Random look takes that call's explicit shell rectangle, geometry and
cached conversion context from `input.look`; it never reuses geometry cached
during program preparation. The secondary inventory in `input.secondary` is
needed only when a layer actually starts. The shared selector returned by
preparation/layer selection is retained in runtime state.

Layer starts enqueue slots but do **not** run the secondary pass or write its
displayed frame pairs here. Targets change, but velocities, output angles and
rendered eye closures do not advance here. Tests join this result to the
existing tracked-refresh and secondary-step APIs in their native order.
Inputs are not mutated, including on failure; already consumed caller-owned raw
random samples cannot be rolled back. Queue structure and cursor boundaries
are validated before dispatch, including unsupported effects after a frame.

Installed tests execute original CAT 210 frames 0..20 and CAT 146 frames
10564..10596 incrementally, verifying every ID, cursor, counter and completion
boundary without a research RNG. Synthetic tests cover interleaved commands,
delayed layer emission, current-call look geometry, shared channels,
command-only tails, signed counter wrap, exact queue limits, subview storage
and failure isolation. Block regressions additionally cover nested suspension,
exact draw ordering, skipped random frames versus operands, retained else
results, signed counts, depth limits and both sides of the instruction budget.
Both primary entry points own an unsigned `state.cueMask`, corresponding
to actor `+0x3068`. Each invocation clears it once before command dispatch,
including command-only/exhausted calls. `cueCode1` resolves its operand through
the existing raw runtime reader and ORs `1 << code`, preserving x86's low-five-bit
shift count even for negative or large signed operands. Repeated cues do not
toggle bits. The mask survives child calls/returns and intermediate alignment
frames consumed within the same invocation; skipped commands do not set bits
or evaluate random cue operands. Ordered `cue` events retain the raw code,
resulting unsigned mask and queue offset. This native contract is separate from
the research trace runner's bounded 0..31 cue-code validation.

Native landmarks pin cursor advancement, frame assignment, counter increment
and exhaustion, plus block entry at `0x482d72`, else at `0x482c5c`, chance at
`0x482b91`, closing at `0x4838ab`, nested skipping at `0x481d30` and no-draw
operand skipping at `0x48d680`.

**Not the full native scheduler.** This phase does not implement talking
completion tokens, recall/store calls, pending glue, tracked
refresh, swing, secondary stepping, Fudger updates, geometry feedback or the
pet wrapper's shell-tick gate. `complete` is a queue-boundary fact, not the
complete native script result bitmask. Calls must eventually be driven by that
runtime ordering, not one invocation per browser-rendered frame. Unsupported
idle branches are still rejected, and the playroom remains unchanged.
Ordinary `playAction2` performs verified lookahead and prepares all repeated
actions before child execution; it does not substitute a simple frame jump for
stored-action preparation and its boundary commands.

The native primary verbs `0x27`/`0x28`/`0x29` record and recall the last
script index through `SetLastScriptIndex` (`47e6a0`). Below `+339c`, it writes
the DWORD vector at `+33fc`. On shared-heap actors the primary-action commands
use that native vector directly; only probe actors carry a projected
`stackReset.lastScriptIndices` array. A natural two-pet run first reached this
at update 6,266.

## Native primary child queues

Ordinary `playAction2` is supported by `stepNativePrimaryCommands` with explicit
managed-call state:

```js
runtime.callStack = []; // Only when beginning at the root queue.
runtime.actionState = {
  ...actionState,
  callDepth: 0,
  queueCapacity: allocatedPrimaryQueueCount,
  transitionSuppressed,
};
```

`queueCapacity` represents actor+`0x2d50`, including the root queue. Native
constructor modes allocate different counts; no capacity is inferred.
The adapter accepts 1..6 allocated queues, permitting at most five child levels.
`callDepth` must equal `callStack.length`. Resumed states retain the returned
stack instead of replacing it with an empty one. Existing boundary-only callers
without a managed stack may still supply contextual depth; they do not perform
automatic parent returns.

Use `input.actionBoundary` for both action-boundary metadata and resolved
preparation inputs: `summary`, `actions` containing `id`, six-word `metadata`
and all `scriptVariants`, and any needed `frameInventory`. The runtime's shared
selector and action state supply preparation state; they are not taken from
stale context copies. No resource or variant is filtered out to make a call run.

Call dispatch preserves the native ordering:

1. Resolve action, then repetition operands using raw runtime randomness.
2. Inspect the following token, resolving a standalone `rand2` if present.
   Ordinary lookahead restores the **cursor, not randomness**. The eventual
   parent frame draws again. This inspection occurs even for zero/negative
   repetitions; those counts do not look up resources or enqueue a child.
3. For a positive count, save the parent's prepared words, resume cursor,
   queued `plannedState` and `currentAction`. Initialize child planning from
   the **live** state and preserve the sprite's transition-suppression flag.
4. Prepare **all** repetitions and their transitions before executing the
   first child command/frame. The combined child queue must fit 4096 words,
   including every injected boundary command. All repetitions consume the
   shared selector immediately in native preparation order.
5. Execute from the new child queue. On exhaustion before another frame,
   restore the saved parent fields and continue dispatch in the same
   invocation. Live state, counters, channels, alignment requests, selector,
   per-invocation user-look flag and previous block results are not restored
   from a parent snapshot.

`callStack` records are oldest-parent-first:
`{words, cursor, plannedState, currentAction}`. Each cursor must resume just
after a `playAction2` operand list. Parent and child structures are validated
before resuming. Global active block records remain in `blockState.stack`;
parent blocks retain their counters while children use deeper native result
slots. Combined nesting is bounded to nine levels. A child attempting an
unmatched block exit into a parent's loop is rejected rather than rewinding
the wrong queue.

`call-lookahead`, `call-enter` and `call-return` events expose control transfers.
Preparation events include repetition and queue depth; their word offsets are
relative to the combined child queue. Return transitions do not themselves
consume a script frame or reset the per-invocation user-look flag.

**Explicit limits:** `doneTalking0`/`doneTalking1` lookahead has additional native
queue effects and remains unsupported, including when produced by `rand2`.
Other sampled lookahead values are discarded normally, even if they resemble
control words; actual random-frame dispatch retains its existing frame-only
restriction. Recall/store call variants, partner interruption, completion
recovery and post-primary updates remain outside this supported path.
In-dispatch alignment is available through the geometry-aware entry point below,
not through the bounded command-only entry point.

Installed tests run both complete original CAT 13 branches with all CAT 1348
variants supplied, no branch filtering and no research RNG. They verify the
same 29 frames through distinct action/call paths, selector consumption,
counter resets and actual parent return. Synthetic tests cover nested
calls/loops, shared else results, all-repeat preparation, discarded lookahead
draws, empty children, current-queue completion and exact capacity/word limits.
These are bounded primary-phase tests, not automatic idle playback.

## Native action-boundary execution

The incremental executor accepts prepared stored-action queues, including
their `actionStart1`, `startPos`, `alignScripts0` and `actionDone0` commands.
This adds the verified **primary-phase** effects, not the full script/update
pipeline.

Supply an explicit `state.actionState` snapshot:

```js
{
  currentAction, liveState, plannedState, callDepth,
  field1d8, flag3014, field304c, flag3388, flag3389, field32ec,
  alignmentPending,
}
```

The numbered fields retain their native actor offsets rather than assigning
unverified gameplay meanings. Integer fields are signed 32-bit; flags are
booleans. State IDs and call depth must be nonnegative. No flag defaults or
partner absence are inferred. Old body-only callers may omit this snapshot.

`input.actionBoundary` supplies the existing resource `summary`, a distinct
resolved `actions` inventory with each action's six unsigned 16-bit `metadata`
words, and an explicit `partner` snapshot (`null` for known absence, otherwise
`{field1d8}`). Declared start/end states come from the matching summary record.
Partner data is read only on native paths that actually consult the partner.

- **Start:** resolve the action operand using the raw runtime reader, set
  `currentAction`, reset the script-frame counter, set `flag3014` from metadata
  word 0's `0xfffe` sentinel, and apply the non-preserve declared start state.
  Only when `field1d8` is zero does metadata word 3 select 3, 4, partner-dependent
  behavior or zero. Partner values 3/4 swap; value 5 consumes one shifted raw
  parity draw for 3/4. Other metadata/partner values retain the native no-op
  behavior. A partner-dependent start with no partner fails explicitly.
- **Source marker:** `startPos` is a no-op. Source `endPos` still terminates
  preparation rather than becoming a runtime queue word.
- **Alignment:** the current bounded command adapter sets retained
  `alignmentPending` (actor+`0x2d60`); it does not yet execute the consumer.
  Native evidence places that consumer **inside primary frame dispatch**:
  move the old rectangle, assign an intermediate frame, correct heading,
  glue geometry, copy the reference snapshot, then resume dispatch without
  yielding that frame. This is neither timed interpolation nor the separate
  post-Fudger glue pass. Pending-alignment frame results from this bounded
  adapter must not be treated as native emitted-frame parity.
- **Done:** for a nonnegative current action, apply its non-preserve end state.
  At depth zero, clear `field1d8` and inspect the partner. Then set `flag3014`,
  set `field304c` to -2, and **disable yaw aiming** without changing the yaw
  target, output, velocity or rate. Native actor+`0x214` is the yaw controller's
  *bypass* byte, not an enable bit. On the supported completion path,
  `currentAction` becomes -1.
- **Queue exhaustion:** copy `liveState` to `plannedState` on that same call,
  including a final-frame or command-only completion. A declared preserve
  state does not overwrite live state.

When `flag3389` is true and `field32ec` is zero, completion additionally needs
the explicit `actionLimit339c`. Eligible actions below that limit with metadata
word 5 equal to zero check the reference frame before the displayed primary
frame. Supply `referenceFrame3084` and a synchronous boolean
`frameLookup(frameId)` implementing native availability; the second lookup is
skipped if the first fails. An explicit `frameLookup: null` means the native
lookup table is known to be absent, so both checks are bypassed. It is not a
fallback for unknown availability. The resulting validity updates `flag3388`;
disabled gates retain that flag.

**Still rejected:** root completion requiring the partner's virtual `+0xa0`
handler, and repeated valid completion with `flag3388` already set, which enters
native diagnostic/script-reset recovery. These effects are not omitted or
treated as successful completion. Failures do not publish partial local state;
caller-owned random draws and lookup side effects cannot be rolled back.

Tests execute all three original CAT 1348 variants through start, every frame
and the closing alignment/done tail using explicit solo, completion-check-disabled
fixtures. Synthetic tests cover partner reads/draws, preserve states, nested
depth gates, availability ordering, failures and unchanged yaw dynamics.
These tests establish the bounded command phase, not original live actor
initialization or rendered-game parity. Managed child-queue entry/return is
supported separately above. The geometry-aware entry point below also executes
in-dispatch alignment and reference snapshots; the post-primary update pipeline
is still required.

## Geometry-aware primary dispatch and reference snapshots

`stepNativePrimaryDispatch(state, input, nextRandom)` shares the command/block/call
executor but additionally performs native reference capture and consumes pending
alignment frames without yielding them. Unlike `stepNativePrimaryCommands`, it
requires explicit geometry state and providers; missing data is an error.
The command-only entry point rejects geometry-aware states to prevent accidentally
resuming them without their reference lifecycle.

In addition to the ordinary primary state, supply:

```js
state.geometry = {
  drawRect,                           // Actor rectangle at invocation entry.
  references: { records, resource },   // Current BallState container.
  reference: {
    ballState: referenceBallState,
    references: { records: referenceRecords, resource: referenceResource },
  },
  referenceSaved,                     // Actor byte +0x2d49.
  referenceChanged,                   // Actor byte +0x2d48.
};
input.geometry = {
  cache,                              // Shared NativeFrameBoundsCache.
  computeGeometry,                    // (workingBallState, references) -> {bounds, points}.
  frameHeading,                       // frameId -> resolved signed native heading.
  baseBallCount, defaultGlueBall,
  neckBall,                           // Required when a random-look command executes.
};
```

Resource references are explicit unsigned32 handles: `records` contains the
container's active record handles and `resource` its additional shared handle;
zero means null. `copyNativeBallStateSnapshot(destination, source)` copies all
`0x134` bytes except the destination's preserved `+0xe4` container identity, and
independently copies the reference array and shared handle. It does **not** deep
copy resources. Geometry providers receive the correct current/reference
container even when snapshot ownership identities differ. Resource resolution,
lifetime and invalidation remain caller-owned: these logical snapshots do not
emulate native allocation capacity, intrusive reference lists or destruction.
Providers must not invent missing resources, and changes outside the native
cache key still require explicit cache invalidation.

At entry, an unset `referenceSaved` captures the current state, records whether
the native `0xe4` key differs, sets the saved flag, and increments current
BallState `+4` with signed32 wrapping **after** copying. An already saved reference
skips this capture/increment. Both paths then clear the saved flag for this call.
The native draw path also reads this same serial for
[whisker twitch](rendering-balls-lines-and-colour.md#native-whisker-twitch-with-explicit-draw-inputs); rendering
does not maintain a separate animation-frame or wall-clock counter.

For each frame reached while alignment is pending, dispatch:

1. Clears the request and moves the old current/reference rectangle.
2. Assigns the intermediate frame and resolves new then reference headings.
   Their difference is signed32 subtraction, **not** a normalized angle.
   Native `9999` means absent heading and suppresses correction; unresolved
   `9998`, missing and asynchronous results fail explicitly.
3. Only outside the strict `[-6,6]` threshold, adds the difference to body yaw
   and normalizes it. Sticky same-invocation user look retargets head yaw even
   after a later forward-look command. Controller output/velocity are not eased
   or synchronized here.
4. Glues the explicit default base ball, captures the updated reference without
   incrementing `+4`, sets the saved flag, and resumes the same dispatcher loop.

`alignment-frame` events expose intermediate IDs and heading corrections;
`frameId` and ordinary `frame` events describe only the eventual yielded frame.
Exhaustion after an intermediate frame returns `frameId: null`. Requests survive
child returns, so one invocation can consume multiple sibling/parent frames.
The instruction budget covers these frames, and the script counter advances
only once per invocation (with action-start resets retained).
At the primary exit, including command-only exhaustion, geometry-aware dispatch
copies `actionState.field304c` into BallState `+0xa0`, as at `0x484a93`. This
selector must reach subsequent normal movement; it is not inferred from the
separate local post-primary glue request.

Completion checks use the updated reference frame rather than a stale boundary
input. Random look draws its samples before querying current Cartesian geometry;
screen conversion uses the actor rectangle captured at entry, not the local
rectangle moved by alignment. The returned `geometry.drawRect` is that working
rectangle, **not a committed actor position**. The caller must still perform the
post-primary geometry/update/commit phases and provide the actual actor rectangle
at the next invocation.

Installed CAT 13 tests exercise both callback branches through both entry points
with explicit bounded geometry fixtures, then verify that a subsequent action
consumes frame 8810 for pending alignment and first yields 8811. This validates
resource/control-flow integration, not original actor initialization or rendered
idle playback.

## Native Fudger advancement and actor outputs

`stepNativeFudger(channel, inputValue, work?)` in `web/petz/motion.js` implements
the actor caller gate plus the reconstructed modes of `InternalUpdate`
(`0x46a4a0`). It returns `{state, value, updated}` without mutating its input.
The authoritative pose input replaces the channel's stale output before stepping.
Supply signed `fudgeMode`, `value`, `previousValue`, `min`, `max`, a string `mode`
and an explicit boolean `forceTarget`. Mode-specific fields are required only
when their branch executes:

| Mode | Additional state | Behavior |
| --- | --- | --- |
| `idle` (0) | None | Without force, seeds output but skips history refresh and clamps. |
| `suspended` (1) | None | Refreshes history and applies outer clamps without normalization. |
| `aim` (2) | `aimEnabled`; when enabled, `target`, `velocity`, `rate`, `acceleration`, `damping`, `braking` | Reuses the shared aim solver, normalizes angular output and clears velocity at inclusive limits. |
| `drift` (3) | Signed `drift` | Adds with signed32 wrapping, then normalizes angular output. |
| `align` (4) | `alignment: {steps, elapsed, accumulated, increment}` | Adds the difference of truncated cumulative totals; increments the signed elapsed counter and selects idle upon completion. |
| `coast` (5) | Finite `velocity`, signed `coastDeceleration` and `drift` | Rounds input plus velocity half away from zero, normalizes, changes velocity, then adds drift without another normalization. |
| `swing` (6), `swing-alt` (7) | Signed `target`; `swing: {previousTarget, velocity, length, damping}` | Converts the input angle to radians, accounts for target displacement, integrates gravity/damping, rounds half away from zero, then applies outer limits without angular normalization. |

- A forced target takes priority over every mode, including disabled aim and
  unreconstructed modes. It clears only `forceTarget`, assigns the signed target,
  and applies outer limits without normalization or velocity reset.
- Outer limits apply minimum then maximum, even for inverted bounds, without
  clearing velocity. Disabled aim bypasses the inner inclusive limits.
- For aim, drift, alignment and coasting, FudgeModes 1/2 normalize angular output,
  but only mode 1 uses native
  `MinDiffAngle`; mode 2 uses signed linear subtraction. The native difference
  preserves positive half-turn ties and is not a general modulo for arbitrary
  unnormalized ascending targets.
- Coasting retains residual velocity when it changes mode. Positive-to-zero
  finishes; negative-to-zero does not finish until a subsequent sign change.
- The aim solver preserves the original **10,000-iteration** braking-estimate
  cap (`0x469eff`), rather than estimating an unlimited stopping distance.
  An optional synchronous work callback can impose a stricter external budget;
  its errors propagate without publishing partial state.
- Malformed state and unsupported integer conversions fail
  explicitly. Pending alignment uses the separate initializer described below. Floating arithmetic uses
  JavaScript binary64; these bounded fixtures do not certify every native x87
  rounding boundary.

`setNativeFudgerSwing(channel, target, alternate, length, damping)` reconstructs
`0x469da0`. It stores the raw signed target without angle normalization, floors
the controller length at 5 and damping at 0.001, and selects mode 6 or 7.
Continuing the same mode preserves the separate angular `swing.velocity` and
saves the old target as `previousTarget`. Changing modes instead zeros that
velocity and sets both targets to the new value. Existing pose output and aim/
coasting velocity are untouched.

Both modes dispatch to `0x46a370`. Although the caller passes a different flag,
the reconstructed handler does not read it; the mode difference still matters
to setter reinitialization. Let `delta` be signed32 `target - previousTarget`,
`angle = inputValue * (2*pi/256)`, and `length` the configured length.
For nonzero delta, replace angle with
`atan2(sin(angle)*length + delta, cos(angle)*length)`. Then:

```text
acceleration = -sin(angle) * (10/length) - damping * angularVelocity
outputAngle = angle + angularVelocity + 0.5*acceleration
angularVelocity += acceleration
output = roundHalfAway(outputAngle * (256/(2*pi)))
```

The outer min/max clamp does not clear angular momentum. Stepping does not
advance `previousTarget`; the next setter does. These binary64/transcendental
fixtures reconstruct the equations and integer outputs, not all x87 edge cases.

`stepNativeFudgers(state, input, work?)` in `web/petz/texture-body.js` wires this
stepper into actor `UpdateFudgers` (`0x485960..0x485e13`), returning
`{state, events}`. Supply the current `ballState`, exactly 59 `channels`, and
`input: {field2d5c, scales: {balls, points}, groupDefinitions, headBalls}`.
The two scales are explicit resolved breed defaults, not guessed initial values.

The native channel order is preserved:

- Always: `0,1,2,17,18`. Channels 17/18 subtract the breed ball/point default
  before stepping and add it back afterward.
- When `field2d5c === 2`: `39,40,41` write the special pose packet.
- When `field2d5c` is 0 or 2: `14,15,16`.
- Only when it is 0: `3,4,5,9,8,7,6,10,11,31,58,19,20`, then group
  channels `43..57`. Channel 58 feeds its own output back, without a BallState
  write. X/Y translation channels 12/13 are **not** stepped by this routine.

The normal branch also requires `state.groups: {state, geometry}` using the
existing depth-order/group-cache contracts. A group's activity equal to its
target, or exactly -1, skips the channel before even seeding its output or
consuming a forced target. Otherwise its output goes through
`setNativeAddedGroupGeometry` with `force: false`, retaining original-offset
scaling, activity, active-prefix and pending-order-reset behavior.
`fudger.updated` records an internal controller update;
`group-fudger.updated` records an applied group setter. Explicit
`group-fudger-skipped` events distinguish equality from locks.

Returned group snapshots must feed the caller's geometry provider. This adapter
does not generate Cartesian points, reset the pending draw order, advance script
counters or commit an actor rectangle. Renderer regressions connect primary
target commands to real controller outputs and then glued geometry. Installed
CAT 13 regressions run both callback branches through the controller and geometry
stages using explicit idle-channel fixtures and fixed geometry, not inferred
original actor initialization. This controller adapter does not itself run
tracked refresh, swing, secondary scheduling or later scene/commit stages; see
the shared primary-update orchestration below for its supported pipeline.

## Post-Fudger heading cache and geometry

`stepNativePostFudgerGeometry(state, {geometry, glueBall})` implements the stage
**after** native `UpdateFudgers`, from `0x48516d` through `0x485230`. Supply the
updated BallState/channel inventory and reference/working-rectangle state, plus
the same geometry provider contract used by primary dispatch. `glueBall` is the
explicit signed local post-primary selector, not `alignmentPending` and not the
default glue ball. This adapter does not run tracked-target refresh, swing,
secondary updates or Fudger advancement on the caller's behalf.

- It resolves the current frame heading and writes
  `geometry.bodyAlignment = normalize(bodyYaw - heading + 64)`, with signed32
  wrapping. The single-heading lookup maps native `9999` to zero, unlike
  heading-difference lookup, where either absent heading suppresses correction.
- This look-conversion cache is captured **before** optional glue correction.
  It is deliberately not recomputed from the corrected body yaw.
- A local selector in `[0, baseBallCount)` resolves the current/reference heading
  difference, applies the same strict six-unit correction and sticky user-look
  retargeting used by in-dispatch alignment, then glues that ball.
- Negative or out-of-range local selectors run normal movement; they do not
  fall back to the default ball. Normal movement can still delegate to glue
  through BallState `+0xa0`, **without** the local heading-correction branch.
- It retains reference frame, resource handles, saved/change flags, pending
  primary alignment and counters. Geometry queries may update the reference's
  cached bounds, but this phase does not capture another reference snapshot.
- `alignment-cache` followed by `post-primary-glue` or `post-primary-move`
  events expose the selected path. Returned state and changed arrays are
  independent of inputs; caller-owned cache/provider effects are not rolled back.

Once `geometry.bodyAlignment` exists, subsequent geometry-aware primary random
look uses that retained native cache rather than a stale
`input.look.context.bodyAlignment`. Before this stage has run, the earlier
explicit conversion-context contract remains available. Installed CAT 13 tests
join primary dispatch through `stepNativeFudgers` to this stage using explicit
idle-channel states and fixed geometry fixtures; they do not claim to run the
complete post-primary scheduler or original actor initialization.

## Post-geometry positional alignment and screen translation

`stepNativePostGeometryMotion(state, work?)` in `web/petz/texture-body.js` implements
`0x485235..0x4852c3`: the pending positional motion, followed by screen-offset
channels. It consumes the current working `geometry.drawRect`, the 59-channel
inventory and an explicit `positionalAlignment` snapshot, returning `{state, events}`.
This is a separate stage after `stepNativePostFudgerGeometry`, not part of its
heading correction or the earlier actor controller pass.

An inactive request needs only `{active: false}`; its other fields are not read.
An active request supplies:

```js
positionalAlignment: {
  active: true,                 // actor +0x2dc4
  steps: 4, elapsed: 0,         // +0x2de8 / +0x2de4, signed counters
  accumulated: [0, 0],         // +0x2ddc / +0x2de0, float32 X/Y
  increment: [.75, -.75],      // +0x2dd4 / +0x2dd8, float32 X/Y
}
```

For each axis, `ProcessAlignRequest` (`0x4816f0`) truncates the previous stored
total, adds the increment, and stores the new total as float32 **without popping
the live sum**. Movement is `trunc(liveSum - trunc(previousTotal))`, not a
difference of two truncated totals and not a calculation from the newly rounded
float32 value. For example, an accumulated value of 16777216 with increment 1
still moves by 1 even though its saved float32 total remains 16777216.
Direction-reversal regressions also distinguish subtraction-before-truncation
from the channel-alignment algorithm.

The signed elapsed counter increments after movement; the active flag clears
when it reaches the signed step count. There is no early completion gate.
Inputs must contain actual finite float32 values; the adapter does not silently
round arbitrary caller state. It rejects sums needing more than binary64
precision, unsupported integer conversions and accumulator overflow rather
than approximating extended-precision behavior. Prediction and initialization
of these requests remain unimplemented; this stage only advances supplied state.

Channel **13 (Y) runs before 12 (X)**. Both are seeded with zero every call and
reuse `stepNativeFudger`, including idle history/clamp bypass and forced-target
priority. Their outputs translate both edges of each axis with signed32
wrapping. Controller velocity persists, but previous screen-offset output is
not fed back as the next input. `positional-alignment` events precede the two
`translation-fudger` events. Failures do not publish partial state.

Only changed controller/request state and the working rectangle are replaced.
BallState, reference snapshots, body-alignment cache, script counters and group
state are not advanced or recaptured. Renderer tests connect primary targets,
actor outputs, glued geometry, an active positional request and both translation
channels. Installed CAT 13 branches also traverse this stage, with an explicit
inactive request and idle translation fixtures.

## Old hold-point capture and pet scene constraints

`stepNativeSceneConstraints(state, input)` in `web/petz/texture-body.js` captures
the pre-publication hold point and reconstructs the verified pet constraint
path (`0x4852c3..0x4852f0`, with `0x485e20..0x486180`).
Supply `state.actionState.field32ec`, the current working `geometry.drawRect`
and the **actual, still-uncommitted actor rectangle** separately:

```js
const constrained = stepNativeSceneConstraints(state, {
  actorDrawRect,
  scene: {
    bounds: gameBounds,
    groundEligible,
    forceFootChecks,
    frameFlags,
    groundY,
    ballPoint,
  },
});
```

`state.previousHoldPoint` corresponds to actor `+0x1d0/+0x1d4`. The verified
cat/dog vtables inherit `GetHoldPoint` at `0x48d490`: add the actual rectangle's
opposite edges with signed32 wrapping, then halve with truncation toward zero.
The hold point is saved **before** checking `field32ec`. A nonzero value skips
constraint work without reading the scene snapshot. It does not skip hold-point
capture. Other sprite subclasses' overridden getters are outside this pet adapter.

For an enabled constraint pass, `scene: null` explicitly represents an absent
owner or a failed native `Host`-to-`Area` type check. An area snapshot requires signed game
boundary edges (`+0x2ac..+0x2b8`) and the resolved boolean virtual `+0x5c`
ground-eligibility result. These are caller-supplied native observations, not
guessed room dimensions or policy. The verified pet virtual `+8/+0xc` gates
both return true.

- If ground-eligible, sample `groundY({x,y})` at the signed midpoint of the
  **working** rectangle. Only `working.top < sampledHeight` enters foot checks.
- That branch needs the resolved virtual `+0x60` boolean `forceFootChecks`
  and the current frame resource's unsigned 16-bit flags at record `+0xc`.
  A signed distance of **less than 5**, not at most 5, from either horizontal
  overlap boundary also forces foot checks.
- Visit native key slots `6,7,8,9` with masks `8,16,32,64`, in that order.
  A set mask skips its point/height queries unless checks are forced.
  `ballPoint(key, actorDrawRect)` must resolve the species key and return a
  signed `{x,y}` screen point for the current pose using the **actual actor
  rectangle**, not the working rectangle. The provider owns the required
  resource/geometry resolution; this adapter does not invent foot positions.
- For each sampled foot, compute signed32 `groundY(point) - point.y`.
  Translate top and bottom by the greatest positive result; never move upward
  for a negative result.
- Then recover boundary overlap in order: left, top, right, bottom. For example,
  only `rect.right < bounds.left` triggers left-edge recovery. Partial overlap
  and exact contact are retained. This is **not** a clamp keeping the entire
  rectangle inside the room. Each later check sees earlier corrections.

The result is `{state, events}` with `hold-point`, optional
`scene-constraints-skipped`, `ground-sample`, `ground-foot-skipped`,
`ground-correction` and `scene-edge` observations. Providers must return signed
values synchronously; missing samples, promises and provider errors fail
explicitly. Inputs are not mutated and no partial result is published on error;
caller-owned provider side effects are not rolled back.

The returned state changes only the saved hold point and working rectangle.
It neither runs scene contact effects nor publishes the actor position.
In particular, a no-area return skips only this constraint routine: native
contact dispatch still follows when `field32ec` is zero. Renderer tests connect
this stage to primary commands, controllers, glue and positional translation;
both installed CAT 13 branches also traverse it with explicit bounded area
fixtures and ground correction disabled.

## Native cue-to-contact dispatch

`dispatchNativeSceneContacts(state, input)` in `web/petz/texture-body.js` implements
the caller's `field32ec` gate and `CheckForFootstepCues`
(`0x4861d0..0x4863c6`). It must run after constraints and before publication.
A nonzero `state.actionState.field32ec` bypasses the entire dispatch without
reading cue or provider inputs. Otherwise supply the unsigned `state.cueMask`
and the resolved boolean `input.contactPredicate64` from the pet's virtual
`+0x64` getter. The getter result is inverted once and retained as the fourth
native scene-call argument; a false predicate does **not** suppress dispatch.

| Cues | Native key | Contact kind |
| --- | --- | --- |
| 19 or 23 | 6 | 0 if 19 is set, otherwise 1 |
| 20 or 24 | 7 | 0 if 20 is set, otherwise 1 |
| 21 or 25 | 8 | 0 if 21 is set, otherwise 1 |
| 22 or 26 | 9 | 0 if 22 is set, otherwise 1 |
| 27 | None | 2 |

Pairs run in table order. Both bits set still produce one contact, with the
first cue taking precedence. For each selected foot, the synchronous
`input.ballPoint(key, actorDrawRect)` resolves the current-pose screen point
using `input.actorDrawRect`, the actual actor rectangle. The next foot is not
sampled until the previous contact has been delivered. Cue 27 instead uses
the freshly computed actual rectangle's signed midpoint X and bottom Y,
not the saved previous hold point or the corrected working rectangle.

An emitted contact requires `input.species` to be `"cat"` or `"dog"` and an
explicit synchronous `input.emitContact` sink. The verified species getters
return bytes 0 and 1 respectively; they take no arguments. The value pushed
before the getter call is the contact kind, still waiting on the stack for
the scene call, not a getter parameter. Each sink call receives:

```js
{
  kind: "scene-contact",
  key: 6,                 // null for cue 27
  point: {x, y},
  species: 0,             // cat 0, dog 1
  contactKind: 0,         // native third argument: 0, 1 or 2
  flag: false,            // native fourth argument: !contactPredicate64
}
```

These preserve the four arguments to scene virtual `+0x10c`: point, species
byte, contact kind and inverted predicate. No sound names or further semantics
are guessed for that final flag. The sink must return `undefined`; missing
sinks, asynchronous results and errors fail explicitly rather than pretending
an effect ran. Event points are copied separately for the sink and returned
trace.

The function returns `{state, events}` without changing actor state or clearing
cue bits. A call with no matching cues still requires the predicate observation,
but does not require unused species, geometry or sink inputs. There is no area
eligibility gate here: the preceding constraint routine returning `no-area`
does not suppress contacts. On failure, already-delivered external effects
cannot be rolled back; do not retry the whole dispatch as though it were atomic.

Installed CAT 15 variant 0 runs through native primary cue handling and a
recording contact sink: cue 19 reaches key 6 on frame **2815**, and cue 20 reaches
key 7 on **2818**, with no repeated contacts on intervening frames or exhaustion.
The fixture supplies explicit screen points; it does not establish original
actor initialization or native scene effects. Both CAT 13 branches traverse
the no-cue dispatch path. CAT 15 additionally feeds the DownloadArea request
consumer below using an explicit synthetic surface grid and sound-base table.
Actual world/audio effects and playroom integration remain outside these
adapters; no fallback effects are substituted.

## Native DownloadArea contact requests

RTTI resolves the `DownloadArea` and `TransitionArea` vtable `+0x10c` slot to
`0x4b0530`. The base `Area`, transitory, screensaver, fullscreen and crib
implementations instead share a verified `ret 16` no-op. Do not apply the
DownloadArea implementation to an arbitrary area.

`sampleNativeAreaSurface(point, input)` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) reproduces the DownloadArea
`+0xb4` sampler at `0x4afc60`. Its explicit snapshot is:

```js
{
  bounds: { left, top, right, bottom }, // signed game bounds, nonempty
  width,                              // positive grid row width
  cellSize,                           // positive signed divisor
  values,                             // Uint8Array surface cells
}
```

It clamps the signed point to game bounds, subtracts one on the right/bottom
edges, and divides **absolute screen coordinates** with truncation toward
zero. Row multiplication and index addition wrap signed32. It reads an
unsigned byte, never substitutes a material for a missing cell, and does not
modify the original contact point.

`consumeNativeDownloadAreaContact(contact, input, nextRandom)` consumes the
numeric species, contact kind, boolean flag and signed point emitted by
`dispatchNativeSceneContacts`. Supply `input.surface` as above, an explicit
`input.soundBases` array (native area `+0xc2c`, indexed by surface), and
synchronous `emitSound` / `emitFootSprite` request sinks. It returns
`{surface, events}` and performs these operations in order:

1. Sample the surface.
2. Consume exactly one native raw random sample and calculate
   `(raw >> 2) % 10`.
3. Request sound ID
   `10 * soundBase + 40 * (3 * species + contactKind) + variation`,
   with signed32 wrapping. The request is
   `{kind: "scene-sound", surface, id, parameters: [0, 100, 0, 0]}`.
   These parameters preserve the four explicit trailing arguments to native
   virtual `+0x12c`; the hidden return destination is not modeled.
4. Unless kind is 2 or the contact flag is true, request a `Sprite_Foot`
   on surfaces **1/D1, 2/G1, 5/C1, 11/S1, 12/W1**. Other surfaces have no
   foot-sprite request. The payload is
   `{kind: "scene-foot-sprite", surface, code, point, idStart: 4000,
   insertionIndex: -1}`. The point is the **original unclamped contact point**.

The flag therefore suppresses the foot sprite, **not the sound request**.
The `4000` argument starts native unique-ID search (`0x4ac930`); it is neither
a lifetime nor a resource ID. Allocation, ID assignment, initialization
(`0x4e8220`) and insertion into the owning area remain the sprite sink's
responsibility, not claimed implementations of this adapter. Sound-library
resolution and playback likewise remain outside the request boundary.

Sinks must return `undefined` synchronously. Inputs and returned events do not
share mutable point/parameter storage with sink requests. Unused sprite sinks
are not required. Missing sound bases, grid cells or required sinks fail
explicitly. Random consumption and delivered requests cannot be rolled back;
a later failure must not trigger a retry of the entire contact.

Browser tests cover edge sampling, species/kind sound groups, signed wrapping,
surface codes, effect gates, ordering and failure propagation. The installed
CAT 15 fixture verifies exactly two sound/foot request pairs and two random
draws, not actual installed scene-map initialization, playback or live sprite lifecycles.

## Installed foot-sprite resources and rasterization

`AssetStore.foot_sprite(code)` and `decode_foot_sprite(data)` in
[`server/petz/assets.py`](../../../server/petz/assets.py) read the five native `SPR/FOOT_*` resources
from the installed `Resource/Petz 5 Rez.dll`, without loading or executing it.
`GET /api/foot-sprites/{code}` exposes only `C1`, `D1`, `G1`, `S1` and `W1`;
query parameters and unsupported codes fail explicitly.

The native initializer at `0x4e8220` loads
`\Art\Sprites\Foot\Foot_%s.spr` and selects `FootA`. The supported parser slice
is one `FootA` sequence, flags 8, 1..256 indexed-format frames, and at most
1,048,576 decoded pixels in total. It validates the relative sequence offset,
24-byte frame records, contiguous compressed/uncompressed frame offsets,
payload sizes, row-bounded runs and complete frame coverage. Unsupported
formats, truncated data and trailing bytes are rejected, not approximated.

Responses contain `code`, `resource`, `sequence`, `flags` and `frames`. Each
frame has signed `left`/`top`, unsigned `width`/`height`, and top-down `indices`.
A transparent run produces `null`; a literal palette index **zero stays opaque**.
The low seven run-length bits represent 1..127, or 128 when zero; the high bit
selects transparency. Only indexed frame format 1 is implemented.

`rasterNativeFootSprite(frame, palette)` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) converts those indices into
`{width, height, data}`, with RGBA bytes ready for `ImageData`. It reuses the
native surface RGB validator and requires an explicit 256-entry scene palette.
It does not invent a palette from a breed, remap transparent cells to color zero,
flip the decoded rows, or mutate its input.

All **22 installed frames** have resource/pixel hash regressions and browser
raster checks. CAT 15's contact fixture preloads the real `G1` resource and
rasterizes its first frame for each foot request with a synthetic test palette.
This verifies original pixels through the request boundary, not native palette
initialization, frame timing or live sprite creation. The fixture also runs the
shared rectangle/hold-point operations below to verify the initial geometry.
World registration and live playback remain unresolved; the playroom loop stays
unchanged.

## Native actor rectangle publication and hold-point movement

`setNativeActorDrawRect(state, drawRect, input)` and
`setNativeActorHoldPoint(state, point, input)` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) reproduce the shared CatSprite,
DogSprite and Sprite_Foot setters at `0x4a8040` and `0x4a80a0`, including the
common `+0x4c` invalidation and `+0x208` bounds hooks. Their actual actor snapshot
is separate from `state.geometry.drawRect`, the still-distinct working rectangle:

```js
state.actorGeometry = {
  drawRect: { left, top, right, bottom },
  auxiliaryRect: { left, top, right, bottom }, // native +0x3bb0
  field137, field13c, field3665, field3bcc,     // explicit booleans
  dirtyRegions,                              // signed rectangles, needed for sprite owners
};
```

Both setters mark `field3bcc`, clear the auxiliary rectangle, publish the new
actual coordinates and then invalidate. Hold-point movement translates by the
requested point minus the signed, wrapped, truncated old midpoint. It returns
`{state, events, point}` with the **actual midpoint after both hooks**, not a copy
of the requested target. Bounds correction and odd negative rectangles can make
the result differ from the request. Rectangle publication returns `{state, events}`.
Neither setter changes the working rectangle, pose, saved previous hold point,
reference snapshots or source state.

`input.owner` must explicitly resolve the owner/casts:

- `null`, `{kind: "area"}` or `{kind: "host"}` (neither relevant cast succeeds):
  invalidation sets local `field137` and `field13c`.
- `{kind: "sprite", emitInvalidation}` means the Host-to-AlpoSprite cast succeeds.
  If `field13c` is set, the synchronous sink first receives
  `{kind: "owner-invalidation", slot: 0x48, force: true, rect}` using the newly
  published rectangle. It then always receives
  `{kind: "owner-invalidation", slot: 0x44, force: true, regions}`, including an
  empty region collection. The child's dirty flags remain unchanged. Actor
  field `+0x160` is a **collection of dirty rectangles**, not one rectangle
  (distinct from virtual slot `+0x160`, which reads `field3665`).

The parent sink must apply or explicitly record these effects, return
`undefined` synchronously, and handle parent propagation/region merging.
There is no no-op fallback. Delivered payloads do not alias source state or
returned events. Failures propagate; earlier external notifications cannot be
rolled back or safely replayed as a batch.

The bounds hook runs only when `field3665` is true and the owner is an Area.
Supply `input.scene = null` for no current global scene, or
`{matchesActor, bounds}` with the resolved identity comparison against the
sprite returned by `0x4e0950` (global `0x66ab54`). Absent scenes and identity
matches use `input.gameBounds`; otherwise the hook uses the scene's virtual
`+0xf0` rectangle. Only the selected rectangle is required.

Correction translates **right, bottom, left, top**, once each, with signed32
wrapping. Oversized rectangles are not resized or repeatedly clamped. A
correction triggers a second invalidation, without recursively invoking the
bounds hook. Virtual `+0x228` falls back to the actual rectangle when the
auxiliary cache is zero; its pre-correction snapshot is translated by the
**difference of truncated midpoints**, not the edge correction. These can
differ across zero or overflow. An all-zero snapshot stays the empty sentinel.

Both installed CAT 13 geometry fixtures publish after constraints and
contacts, carrying the actual rectangle into the next tick's hold-point capture.
CAT 15 sizes each fixture foot sprite from the real `G1` first-frame rectangle,
then places its hold point at the contact coordinate. The native Sprite_Foot
constructor explicitly clears `field3665`; this is not inferred from the asset.
Actor identity, world insertion, native palette selection and animation timing
are still separate integration requirements.

**Publication remains an explicit pipeline stage.** Native `0x485246` calls
`ProcessAlignRequest`, not the actor's rectangle setter. Positional request
motion and X/Y channel offsets precede saving the old hold point, optional
scene constraints/contact effects (`+0xe4`/`+0xf0`, gated by actor `+0x32ec`),
and the actual `+0x2c` setter at `0x48530a`. That setter invalidates render data
and invokes scene hooks; it is not just a field assignment. Queue-completion
alignment-tail rebuilding and deferred alignment initialization follow the
setter. The common setter is implemented with explicit owner/scene snapshots.
Completion-tail rebuilding and channel-only deferred initialization are
implemented below. Live sound/foot-sprite lifecycles, scene-provider integration,
unrestricted positional prediction and throwing remain unfinished; they are not silently
substituted by assigning the working rectangle to a live actor.

## Post-publication completion and channel alignment

`stepNativePostPublicationTail(state, nextRandom, input)` runs after actual rectangle
publication in both CAT 13 geometry fixtures. It requires the actual
`actorGeometry`, a prepared queue/cursor and the current primary invocation's
explicit `deferredAlignment` boolean. It returns `{state, events}`:

- An exhausted current queue becomes `[0x40000003]` (`alignScripts0`), cursor
  zero. The marker is **not executed immediately**. Native BuildScript
  (`0x481340` / `0x481020`) compacts unread words via `0x48d730`, then appends
  through, but excluding, `endPos`. At completion there are no unread words.
  Parent call stacks, block metadata, selectors, counters, cues and geometry
  remain intact. The preceding primary result's `complete` is historical;
  the rebuilt state itself is no longer exhausted.
- `alignFudgeBallToPtSetup2` selects channels using the existing native selector
  mapping and stores unnormalized `alignment.target` / `alignment.pending`.
  It sets `positionalAlignment.key = -12` and `setupPending = true`, without
  changing active channel modes or positional motion.
- `alignBallToPtSetup3` evaluates key, X and Y with the runtime operand reader,
  stores `positionalAlignment.key` / `target: {x, y}` and sets `setupPending`.
  Unlike channel setup, it **clears** any earlier deferred go in the same
  invocation. Neither setup cancels already active positional motion.
- `alignBallToPtGo0` consumes a true `setupPending` and sets the invocation-local
  `deferredAlignment`. A later channel setup does not cancel that flag.
  `alignBallToPtStop0` is a dispatch no-op and a scan boundary, **not** a command
  that stops active positional motion. Go requires an explicit setup flag;
  setup requires an explicit positional snapshot with an `active` boolean.
- Deferred initialization scans the remaining **current/rebuilt** queue without
  advancing its cursor. It counts frames lexically, stopping at Stop,
  `actionDone0` or `actionStart1`. It does not execute loops, callbacks or child
  actions. Random frame tokens consume raw random samples; random operands of
  skipped commands do not. The supported prepared queues restrict random frame
  bounds to literal frame IDs, not dynamically generated control instructions.
- With a positive count, all 59 explicit channel snapshots are visited.
  Each needs an explicit `alignment.pending` boolean; inactive requests do not
  inspect unused mode/value/target/step operands. Pending channels use
  `initializeNativeFudgerAlignment`: reset elapsed and double accumulation,
  clear pending, enter `"align"` and divide the native difference by the count.
  Modes 0/2 use signed **current minus pending target**; mode 1 uses the native
  single-subtraction minimum-angle helper; other modes use zero. Force flags,
  velocity, history and limits are preserved. Active zero-step initialization
  fails explicitly rather than producing a nonfinite increment.
- A zero-frame scan leaves requests pending. Successful tail processing clears
  the deferred flag so a repeated tail call cannot repeat the scan or draws.
  Scan events expose the count/cursor; initialization events list changed
  channels. Input snapshots are not mutated. Random-source errors propagate;
  consumed random samples cannot be rolled back or safely replayed.

`setNativeFudgerAlignmentTargets` and `initializeNativeFudgerAlignment` live in
`web/petz/motion.js`, separate from the research `YawMotion` class. Native initializer
`0x4817a0` restores the cursor, initializes controllers, then returns for key
`-12`. Other keys enter the bounded clone/predict/restore path below. The third
argument is needed only when positive-count positional prediction is reached.

### Bounded positional prediction

`stepNativePrimaryUpdate(state, input, nextRandom)` composes the existing
geometry-aware primary dispatcher, tracked-look refresh, swing target setup,
secondary frames, Fudgers, post-Fudger geometry, positional/XY
motion, scene constraints, contacts, rectangle publication and completion tail.
Each call starts its working rectangle from the **actual** actor rectangle,
matching native `0x4826c0`. Its explicit input is:

```js
{
  geometry,            // Existing primary Cartesian/cache context.
  actionBoundary,      // Existing resolved action inventory when reached.
  resolveCallback,     // Existing primary callback provider when reached.
  look,                // Script-look inputs and resolved tracked conversion context when reached.
  swing,               // {verticalDivisor}: resolved resource +0x9a1c when a swing target exists.
  secondary,           // Resolved secondary actions/frame inventory for starts or restarts.
  fudgers,             // Existing controller update inputs.
  glueBall,            // Signed local post-primary glue selector.
  sceneConstraints,    // Existing scene constraints input, without actorDrawRect.
  contacts,            // Existing contact input, without actorDrawRect.
  publication,         // Existing actual-rectangle setter input.
  work,                // Optional controller work callback.
}
```

`state.look` may be null for an explicitly absent look subsystem, or existing
look metadata with an explicit `tracked` snapshot/null. A tracked target supplies
its resolved hold point and, for head tracking, draw bottom. Refresh uses the
current Cartesian neck ball, actual rectangle, earlier cached alignment, current
distance divisor and channel-3 limits; it does not accept stale caller geometry
or recompute alignment from the upcoming eased pose. Existing conversion bounds
apply. `tracked-look` events distinguish `"none"`, `"eyes"` and `"head"` refreshes.
The no-target branch retains targets and gaze mode without sampling geometry.

`state.swing` is explicitly null, or a snapshot with a `target` that is null or
contains `{holdPoint:{x,y}}`. An active target also requires
`alternateX`, `alternateY`, `growLength`, signed `length` and finite `damping`.
`stepNativeSwing(state, input.swing)` implements virtual +`0x128` / `0x4824f0`
between tracked refresh and secondary frames. It configures channel 1 (pitch)
with signed32 `-holdPoint.x`, and channel 2 (roll) with
`-trunc(holdPoint.y/verticalDivisor)`. Zero divisors and native signed-division
overflow fail explicitly; the resource divisor is not guessed.
If requested, actor length grows to the greater of its prior value and half
the signed actual rectangle height, truncated toward zero. It never uses the
unpublished working rectangle. The controller's minimum length of 5 is separate
from the actor's stored length. Setup emits `swing-targets` but does not step
the pose; the normal Fudger phase does so later.

Absent targets skip setup without clearing previously configured controllers.
Snapshots restore actor swing length/flags, the target reference and both
controller histories. Tests cover both installed CAT 13 branches with explicit
swing target/controller snapshots and child-owned prediction; they do not infer
live target acquisition, swing initialization commands or target lifetimes.
Moving-target regressions also traverse all 29 frames and completion on both
CAT 13 paths, checking retained target history and pitch/roll BallState outputs.
Synthetic regressions cover 256-tick mirrored trajectories, continued oscillation
after a target stops, previous-publication height feedback (including odd heights and
non-shrinking length), and retry after interrupted easing. These validate the
explicit update contract, not playroom integration. The separate
[prepared actor-rotation path](rendering-size-and-anatomy.md#explicit-native-actor-rotations) accepts
these pitch/roll outputs for geometry and material rendering.
Positive damping is not a promise of convergence for this discrete integrator:
the length-20, damping-0.1 binary64 fixture retains an oscillating integer pose.
Do not add an automatic settling threshold or substitute a stabilized solver.

The explicit `slots` inventory may contain up to five
secondary slots. After primary dispatch, tracked refresh and swing setup, it advances them once, in index order,
before Fudgers and geometry correction, matching native `0x484d0e..0x485167`.
A layered action started by the primary dispatcher therefore emits its first
secondary frame in the same full update. A secondary restart retains its last
rendered pair and defers the new base/frame until the next update. Completion
clears the pair and flag; inactive slots retain their existing output. The
secondary phase also runs when the primary queue completes without yielding.
Events are tagged `secondary-frame`, `secondary-inactive`, `secondary-restarted`
and `secondary-completed`, distinct from primary frame events.

Starts and restarts share the actor's latest `state.selector`, including prior
primary child-action selection; a selector in `input.secondary` does not
override it. If no secondary reselection occurs, the selector remains unchanged.
Missing required restart resources and raw-random provider errors propagate
without returning partial state. As elsewhere, consumed external randomness
cannot be rolled back.

Positive-count **positional prediction** also advances secondary slots during
each speculative full update. Restoration distinguishes copied actor metadata
from shared queue state: slot reference/action IDs, repeat counts and flags
rewind, along with the BallState's rendered pairs and the stored selector cursor.
Secondary words, cursors and pending-base-prefix progress do **not** rewind.
The prefix flag represents an unconsumed queue instruction, not a native
actor field. Raw random samples consumed by prefix scans/emission remain consumed.

A restart or layered start during prediction can therefore leave replacement
words under restored older slot metadata. Completion can restore an active
slot whose shared queue is already exhausted; its next real update completes
or reselects using the restored repeat count. An originally inactive slot
stays inactive after restoration even if prediction replaced its queue.
These are field-specific native semantics, not a deep rewind. Nested snapshot
consumption/recreation keeps cumulative queue progress while restoring the
surviving snapshot's actor fields. Channel-only deferred alignment does not
perform speculative updates.

Both CAT 13 idle branches
use this shared orchestration rather than a separate fixture-only pipeline.
Its geometry provider receives `(workingBallState, references, groups)`, with
the current shared group snapshot at each computation, including after
controller changes and at the final predicted-point query. Providers must use
that snapshot for group-dependent geometry rather than capture an old one.
The existing resource cache stays shared; restoration does not rewind it.
Its returned `frameId`, `complete` and `instructions` describe the real primary
dispatch; prediction does not advance those results or the real frame counter.

Positive-count positional prediction starts from a root or active child primary queue and supports
plain/random frames, cues, Fudger targets, positional/channel setup/go,
`alignScripts0`, loop/callback/chance/else blocks, layered starts, the three
supported script-look commands and action boundaries.
It may start inside a valid active block. The scan still counts frames
**lexically**; prediction executes exactly that many complete updates, not that
many yielded frames. A skipped block or consumed alignment frame can therefore
make prediction run past the scan's stop marker or finish the queue. Ordinary
`playAction2` calls execute their prepared child queues and return through the
existing native call machinery; child frames do not increase the lexical count.
Callbacks and random samples remain externally observable in execution order.

An externally owned nonzero `field32ec` is rejected: the
browser supports only snapshots created by its own synchronous prediction
operation. A child may reuse an existing snapshot or create a new one when none
survives. A private inventory retains allocated queue slots through returns
and reuse during that operation. Other update paths remain available through
the individual APIs.

After channel initialization, prediction runs exactly the scanned number of
updates. A JS-owned nonzero snapshot marker makes the existing scene-constraint
and contact gates skip those effects **while that snapshot exists**; it is not
an invented native address.
Controller work, random draws, shared geometry-cache activity and rectangle
publication still occur. Parent invalidation sinks remain ordered and are not
replayed on restoration. A sink/provider error propagates; callers must not
retry the whole operation after external effects or random consumption.

Nested positional initialization reuses the **one existing snapshot**, rather
than pushing an independent rewind. Native `0x481895` checks the same
actor+`0x32ec` pointer that `0x481936` restores/deletes. An inner initializer can
consume it, so the outer prediction continues with the returned actor state:
later constraints and contacts may run again, and the outer initializer skips
restoration when no snapshot remains. A later nested request can create another
snapshot. Channel-only or zero-frame initialization does not consume it.
The private snapshot context and work budget are shared through this recursion;
they do not survive an error or an independent top-level call.

The predicted point reads the **live key after prediction**, before restoration,
and uses the resulting actual rectangle: key -11 selects its
signed, truncating midpoint, nonnegative keys select a Cartesian ball through
the existing signed-short screen conversion, and other negative keys select
zero. Missing ball geometry fails explicitly. The target-minus-point
subtractions read the target **after restoration** (or from the current state
when restoration was skipped), wrap as signed32, divide by the scanned count and store float32
increments. Active becomes true; elapsed and both accumulated values become
zero. Old active motion participates in prediction before these fields reset.

Native clone/restore slots resolve to `0x47c550` / `0x47c5d0`, both using the
field-specific copy at `0x47c5e0`. The base copy restores rectangle, invalidation
flags and regions without invoking setters; its bulk copy covers
`+0x1cc..+0x306f`, including channels, counters and positional state. BallStates
are copied separately and resource/queue objects remain shared. Consequently,
the prototype renderer's restore keeps the channels captured when the surviving snapshot was
created but discards their predicted stepping, restores its cursor, pose,
counters, cues, actor-owned block bookkeeping and actual rectangle, and retains
shared group changes and derived auxiliary rectangle/`field3bcc` effects.
Derived action flags outside the copied fields are retained too.
A generic deep rewind would be incorrect.
The snapshot destructor skips ownership of the shared script queues.

Restoration selects the snapshot's saved queue slot, even if prediction has
returned from that child or reused its allocated slot for another action.
It restores only that queue's saved cursor; its latest words remain shared.
Child preparation resets the allocated slot's count/cursor without replacing
its identity. Queue switches are recorded within primary execution, so a
frame-free child can enter and return without losing its replacement words.
Parent queue cursors and saved planned-state/current-action fields also remain
shared, not rewound. A later child call overwrites those parent return fields.
Consequently, restored parents may resume at any valid instruction boundary
or queue end, not necessarily immediately after the original call. Completion
can leave a parent at cursor zero in the rebuilt `[alignScripts0]` queue.
Actor-owned call depth and block counters still rewind; an incompatible
combination of restored counters and progressed parent cursors fails explicitly.
The stored-script selector cursor at actor+`0x2dc0` lies inside the copied
range and rewinds with a surviving snapshot, unlike the external random
stream. The selector table is not regenerated. Tests verify replayed variant
selection and separately advancing raw lookahead draws.

Queue contents are shared as well: if prediction completes and rebuilds
`[alignScripts0]`, restoration keeps those new words and restores only the saved
cursor. Native compaction does not clamp a subsequently restored cursor beyond
the new count; blindly continuing that case can produce a negative word count.
The browser explicitly rejects a restored cursor/block state that no longer
matches the rewritten program, rather than clamping it or resurrecting old
words. Valid restored cursors, including the rebuilt queue's exhausted end,
continue through the normal completion path.

`NATIVE_PRIMARY_LIMITS.predictionDepth` (32) and `predictionUpdates` (4,096) are
**browser safety bounds**, not claimed native limits. All nested requests and
snapshot recreations share the same update budget. Exceeding either limit
throws without returning success; already consumed external effects are not
undone. Tests exercise success at exactly 4,096 updates and rejection of
additional work, separately from the nesting limit.

Renderer regressions cover setup cancellation, skipped operands, prediction
ordering, random consumption, field-specific restoration, retained shared
effects, point branches, signed/float32 arithmetic, bounds and sink failures.
The installed CAT/DOG tables inspected contain no positional-setup opcode.
An integration check therefore explicitly wraps a verified three-frame CAT 13
window in **harness-supplied** setup/go/stop and loop commands; it does not claim that
CAT 13 naturally performs positional setup. Both native idle branches and the
CAT 15 contact fixtures remain covered. Both CAT 13 callback branches also run
as real stored child actions under harness-supplied root and child-owned prediction
requests, including the branch's native child call/return and snapshot ownership
at depths one and two; queue, block and selector restoration are checked.
Renderer cases also cover child return/reuse within one update, shared parent
cursor/metadata progress, completed parent queues and snapshot recreation at a
different depth. A separate harness-supplied combined schedule runs both CAT 13
branches alongside installed CAT 1316 secondary frames through two repetitions,
checking same-update start, restart deferral, completion and shared selector
progress. Child-owned prediction at depths one and two also crosses a CAT 1316
restart: the primary cursor/actor metadata rewind while the secondary cursor
continues through the replacement stream. Renderer regressions cover inactive
and completed slots, consumed random base prefixes, layered replacement, nested
restoration and the exact shared 4,096-update bound with secondary restarts.
It does not claim CAT 13 naturally starts that overlay or establish
live actor/geometry initialization.
Both CAT 13 branches also run tracked refresh and child-owned prediction using
explicit target/controller/geometry snapshots. Tests cover pre-easing ordering,
actual versus unpublished working rectangles, eyes-only/no-target gates, cleared
tracking after look commands, preserved controller dynamics, and restored tracked
references without replaying random samples.
Externally owned snapshots, invalid cursor/block restoration after queue mutation,
live tracked/swing-target acquisition and resource lifetimes remain unfinished;
the playroom loop is unchanged.

The second deferred call at `0x48534f` is **throw initialization**
(`0x481490`), requested by `throwMe0`, not another alignment initializer.
That opcode remains unsupported. Executable-byte regressions pin the two-level
opcode dispatch, separate deferred calls, compaction, scan boundaries, cursor
restoration and Fudger arithmetic. Browser regressions cover ordering, raw
targets, lexical/random scanning, completion rebuilding and no replay.

## Animation scratch adapter allocation

Raw-frame composition shares its immutable byte adapters across factory calls,
keyed weakly by the exact scratch pointer. Every access still validates allocation
lifetime and current ball count; frame data is read from live bytes. Regressions
cover cross-factory writes, changed layout, pointer replacement and freed storage.
The public 100-world-update scenario (`tests/petz/check_browser_native_application_persistence.py`) passes Save
pets, native and Editor validation and exact-byte reload with the shared adapters and makes no gameplay requests.

Two diagnostic Chromium captures of that scenario show 744.5 ms inside raw-frame adapter construction before
sharing and 5.6 ms with it. The captures are different sessions on a machine with other load (sampled warm medians
71.7 ms and 97.3 ms), so they establish the narrower adapter cost only, not an overall frame-time improvement.

## Locomotion automatic-storage aliases

The locomotion frame projects reused storage at its widest required layout:
relative offset `0x24` is both a floor-limit DWORD and an eight-byte point;
`0x74` is both a Utility point and a 16-byte Character reference. Establishing
those views before first use preserves the shared bytes without initializing or
copying them. The combined Case-avoidance/peer-query regression exercises both
query outcomes, real intrusive reference assignment, event 38, ring retirement
and stack cleanup. A view established at a narrower layout faults when the
wider use is reached; a natural two-pet session met that fault after 1,150
completed pet updates.

## Reentrant action entry

Plan completion and action entry can both resume another queued goal. Task
propagation therefore includes shared locomotion, action requests, plan owner
virtuals and the state exit before a replacement state is entered. Synchronous
entry points remain wrappers for callers that cannot suspend. A pending durable
save retains the original generator, captured arguments and automatic storage;
resumption does not restart the caller. Biorhythm goal generation uses the same
continuation path through selection, insertion and the active goal update.

The continuation audit remains open for additional event/input insertion and
legacy action paths. Component coverage is not proof that every gameplay entry
point can suspend or that natural conception and birth are complete.
