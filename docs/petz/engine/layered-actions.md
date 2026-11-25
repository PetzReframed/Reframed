# Layered and secondary actions

[Documentation](../../README.md) | [Engine](README.md)

Stored-action preparation, the start and advancement of layered (secondary) scripts, their restarts, and how frame sequences and mixed frame programs are prepared and imported.

## Native stored-action preparation

`prepareNativeStoredAction(actionId, input)` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) reconstructs the preparation phase
of `PushStoredAction` for a resolved, bounded resource inventory:

```js
const prepared = prepareNativeStoredAction(actionId, {
  summary,                         // Existing /api/scripts resource summary.
  actions: [{ id: actionId, scriptVariants }],
  selector, plannedState, transitionSuppressed,
  frameInventory,                  // Needed for boundary-based sequences.
});
```

Unlike the body-only primary preparer, each `scriptVariants` entry is a full
source word stream with explicit `startPos` and `endPos` boundaries. Supply
all variants declared by the summary, plus any resolved transition actions
the existing transition planner needs. Unsupported commands, missing actions,
missing routes and downloaded-state extensions fail explicitly. This adapter
does not fetch resources or substitute another action.

The result is `{words, selector, plannedState, transitionSuppressed,
variantResult, events}`. Preparation:

- Validates resolved source structure before reading the selector. Inventories
  contain 1..256 actions, each with 1..256 variants, and at most 4096 source
  words in total. The expanded queue, including all bridges and injected
  commands, is also limited to 4096 words.
- Selects the requested variant **before** preparing its transition actions.
  Bridge variants and their sequence endpoints consume the shared selector
  before the requested body's sequence endpoints. Even singleton variants
  consume a selector value.
- Reuses the existing ordered transition search, including its five-action
  route limit. Explicit `transitionSuppressed` bypasses planning before the
  preserve/default-state gates.
- Appends `actionStart1(actionId)`, the source `startPos` and prepared body,
  then `alignScripts0` and `actionDone0`. Source `endPos` terminates preparation
  and is not copied into the queue. Runtime random operands remain deferred.
- Advances queued `plannedState` (actor+`0x3028`) to a non-preserve declared end
  and clears transition suppression (actor+`0x3015`). A preserve end leaves
  both untouched. This is not the live state at actor+`0x302c`.
- Returns the signed native variant remainder separately from the actual
  selected record in events: nonpositive remainders select the first record,
  but a negative native return value is not silently changed to zero.

`selected` events expose selector order; `prepared` events expose queue order,
word boundaries and sequence samples. These orders differ when bridges are
needed. Inputs and prior selector snapshots are not mutated.

Tests cover requested/bridge/endpoint ordering across selector wrap, suppression
and preserve/default gates, full five-action bridges, chained preparation of
repetitions, exact queue bounds and all three original CAT 1348 variants.
Native-byte checks pin selection at `0x4808bd`, transition planning at
`0x48097e`, queue construction at `0x480983..0x4809c9` and queued-state updates
at `0x4809f2..0x480a48`.

This adapter remains a preparation operation. The managed primary-call path
above invokes it for every repetition, enforces the combined queue limit and
executes its supported boundary effects before restoring the parent.
Talking-token handling and the remaining partner/recovery and post-primary
effects remain unfinished. Neither idle branch is enabled by this adapter.

## Starting native layered actions

`startNativeLayeredAction(slots, words, cursor, restart, nextRandom)` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) connects the primary
`playLayeredAction3` handler to the existing secondary frame stepper. This is
explicit command dispatch, not automatic primary-script execution.

```js
const started = startNativeLayeredAction(
  slots, [0x4000002a, 1316, 2, 0], 0,
  { actions: [importedAction], selector },
);
// Later in the same native script call, after primary commands and tracked look:
const next = stepNativeSecondaryFrames(ballState, started.slots,
  { actions: [importedAction], selector: started.selector }, nextRawSample);
const nextSelector = next.selector ?? started.selector;
```

The slot inventory is explicit (up to five entries), using the record shape in
the following section. `restart` uses the same resolved action inventory,
selector and optional boundary-frame inventory as secondary restarts. Prepared
frame variants and sequence variants share validation/preparation; no second
variant-selection algorithm was introduced.

Verified native behavior:

1. Opcode `0x4000002a` at `0x482e4b` resolves action ID, repetition count and
   slot in that order, including any runtime `rand2` operands. All three are
   evaluated even when the count is zero. The returned `cursor` points past
   the command; trailing primary words are not executed by this helper.
2. Zero repetitions leave every slot unchanged and do not access the action
   inventory, slot index or selector. The event is `zero-repeats`. Nonzero
   **negative** counts do start a layer; they are not clamped to zero.
3. With an available resolved action, native virtual `+0xb8` (`0x480690`)
   stores the action/count, selects a fresh variant and prepares its queue.
   Variant and sequence-endpoint sampling use the supplied selector table;
   command operands use the separate raw provider. Unsupported inventory
   structures are rejected before reading the selector.
4. Queue replacement sets cursor zero and `pendingBaseFrame: true`. A negative
   slot reference becomes the native activation placeholder zero; an existing
   nonnegative reference is retained until the prefix runs. The orientation
   flag is retained. No BallState frame pair is written at command dispatch.
5. The later secondary pass resolves the deferred base and emits the first
   frame in that pass. It does not wait an extra tick just because the action
   was newly started. Runtime random base lookup and playback still consume
   separate draws. Subsequent exhaustion uses the existing reselection,
   999-sentinel and completion behavior.

Returns `{slots, cursor, selector, events}`. A `started` event includes the slot,
action, repetitions, chosen variant and selector sample; `selector` is null
only for zero repetitions. Returned slot/word snapshots do not mutate inputs.
Multiple starts before the secondary pass consume each selection but only the
last queue in that slot plays. No slot is automatically allocated, and nonzero
requests outside the supplied slot inventory fail. Missing resources do not
trigger a guessed fallback: this adapter requires resolved action data and does
not model the native absent-script-resource no-op branch. Other layered
opcodes and unsupported action effects remain errors.

Tests cover operand order, zero/negative counts, selector wrap, independent
runtime/selection draws, replacement, retained flags, failure isolation and
the full start -> frame -> geometry composition -> removal path. Installed
tests take the actual command from CAT 816 variant 15 and execute all four
CAT 1316 variants (13310..13324, 13280..13310, 13250..13280, 13324..13335),
with both native random repetition outcomes, verifying every emitted frame and
restart/completion boundary. Checksum-pinned evidence covers dispatch,
count gates, queue preparation and primary-stack restoration. This does not
enable the bounded runner or playroom scheduler, and is not a claim of complete
native action or visual parity.

## Plain secondary-script advancement

`stepNativeSecondaryFrames(state, slots)` in
[`web/petz/texture-body.js`](../../../web/petz/texture-body.js) connects a bounded slice of the
secondary-script loop to the stored-frame selection and composition APIs.
Supply the complete BallState and zero through five slot records:

```js
const slot = {
  referenceId: 100, actionId: 42, repeats: 1, cursor: 0,
  words: [200, 300], flag: 0,
};
const next = stepNativeSecondaryFrames(state, [slot]);
const selection = nativeFrameSelection(importedModel, next.state);
// Use next.slots on the next explicit script update.
```

In the plain path, `words` is an already-prepared **frame-only** stream, not an SCP action,
instruction tree, or raw resource including control markers. Its maximum is
4096 words per slot. All state fields are signed 32-bit integers; `cursor`
must be nonnegative, and `flag` is a byte. The return value is
`{state, slots, events, selector}` with independent state/word-array copies. Events
identify each counted slot as `inactive`, `frame` (with reference/target IDs)
or `completed`, plus `restarted` when explicit restart inputs are supplied.
`selector` is null unless this call consumed a variant-selection value.
Slots beyond the supplied count remain untouched.

The verified entry path at `0x484d2c` behaves as follows:

1. A negative reference ID skips advancement and leaves its stored frame pair
   alone. The post-loop flag copy still includes this counted inactive slot.
2. If `cursor < words.length`, consume **one** word, advance the cursor and
   write the fixed reference and that target to BallState `+0xb4/+0xc8`.
   The reference does not become the previous target. The last frame remains
   active for this call; exhaustion is handled on the **next** call.
3. If already exhausted, decrement `repeats` with signed-32-bit wrapping.
   A nonpositive result clears the stored pair, reference and action IDs to
   -1 and clears the flag. Cursor/word storage remains in the snapshot.
4. Finally copy flags to `+0xdc` for every counted slot, preserving non-boolean
   byte values. Frame selection subsequently treats every nonzero flag as
   unrotated.

The native plain-word comparison is signed `< 0x40000000`, so negative frame
words are stored too; geometry selection then applies its existing negative-ID
skip. Unsupported command words and malformed random tokens in an active
prepared stream are rejected, including unreached ones, rather than skipping
an effect. Explicit runtime random-frame queues are supported as described below. Inactive stream
contents are retained but not interpreted. Validation is intentionally stricter
than native incremental dispatch and never modifies input snapshots on error.

**Repeating actions are a boundary, not a cursor rewind.** A positive remaining
repeat count invokes virtual `+0xb8` (`0x480690`) with the action, variant -1,
repeat count, slot and final argument -1. That path samples its action-variant
selector and prepares another script. After decrement, 998 is restored to 999;
thus 999 is a repeating sentinel. Without explicit restart inputs, the adapter
reports this boundary, including wrapped INT_MIN counts, rather than inventing
a replacement variant or returning a successful partial update. The opt-in
restart path below resolves prepared frame-only variants.

Read-only tests pin the cursor/length gate, signed token threshold, one-word
exit, completion stores, flag copy and repeat dispatch. Browser regressions
cover delayed completion, independent slots, untouched state bytes, inactive
flags, negative tokens, failure atomicity and composition/cache reuse after
completion. The all-32-breed trace advances two caller-supplied frame-only
streams, including a reselection when enough frames are available, instead of
manually assigning pairs each frame, and verifies both clear after their final
update.

This slice is opt-in and does not change `runTrace` or browser-pet behavior.
Live action loading, unresolved variants, general control tokens and live tick
dispatch remain unimplemented. Callers still choose when this
stage runs; native order places it after tracked-look refresh and swing, but
before Fudger updates. The integration remains a fixed-transform experiment,
not a full secondary-script interpreter or live world-look scheduler.

## Explicit secondary-action restarts

`stepNativeSecondaryFrames` accepts an optional third argument with a resolved
frame-only action inventory and an explicit selector-table snapshot:

```js
const restart = {
  selector: { cursor: 149, values: nativeSelectorValues }, // exactly 150 signed dwords
  actions: [{ id: 42, variants: [[100, 200], [300, 400]] }],
};
const next = stepNativeSecondaryFrames(state, slots, restart);
const nextSelector = next.selector ?? restart.selector;
```

No random table is generated here. Native automatic variant selection reads
actor+`0x33f4` through cursor+`0x2dc0`: a cursor at least 150 resets to zero
**before** sampling, then increments once. Signed remainder by the action's
variant count determines how many script records to traverse. A nonpositive
remainder selects the first record; negative samples are **not** converted to
positive modulo. Even an action with one variant consumes a table value.
`selectNativeSecondaryVariant(selector, count)` exposes this bounded selection
as `{variant, sample, selector}`. Negative cursors, malformed tables and counts
outside 1..256 fail explicitly.

On exhaustion with a positive remaining repeat count, the stepper requires the
matching action in the supplied inventory, selects its variant, replaces the
consumed word stream, and resets its cursor. Multiple restarting slots share
the selector in slot order. The `restarted` event reports slot, action ID,
remaining repeats, variant and sampled value. Inputs are not mutated, and
nonrestart paths do not inspect the action inventory or selector.

Restart does **not** write a new rendered frame pair or emit the selected
stream's first frame in that call. Native code prepends
`setLayeredBaseFrame2(-1, slot)` to the new queue. The bounded adapter represents
this with `pendingBaseFrame: true` in its returned slot, retaining the previous
reference and frame pair until the next update. On that update it scans the
new stream's first frame as the reference, restores the scan cursor, then emits
that same first frame normally. For a plain first frame, the first new pair
has equal reference and target and contributes no secondary delta. A runtime
random first frame instead draws separately for lookup and emission, as
described above, so those IDs can differ. Later frames deform relative
to the newly selected reference. The orientation flag is retained throughout
restart and still clears on final completion.

The default `variants` format supports only nonempty, nonnegative, prepared
frame-only streams, with at most 4096 words each. The inventory must resolve unique action IDs
(at most 256), with at most 256 variants per action. It is not a resource
fallback resolver or raw SCP compiler. Validation rejects controls, random
operands, ambiguous/missing actions and empty variants, including unsupported
content in unselected variants of the requested action. A pending prefix with
an already-consumed or malformed stream is also rejected. This narrower domain
avoids guessing native lookahead effects and empty-script repeat behavior.
The explicit `sequenceVariants` alternative below prepares the selected
frame program instead of requiring pre-expanded frames.

Native landmarks verify selector wrap/read/increment, signed division and
record traversal, prefix preparation, exhausted queue compaction, the
next-slot exit after restart, and reference lookahead/cursor restoration.
Regressions cover negative selector values, wrap across simultaneous restarts,
999 repeat handling, lazy inputs, immutable tables/streams and failure
atomicity. Connected tests verify retained geometry on the restart update,
equal-frame composition on the next update, the newly selected deformation,
final clearing, cache reuse and exact all-breed rendering/scrubbing.
Live random-stream seed/reseed timing and consumption order, resolving live action
ownership, compiling general scripts and native scheduling remain outside
this path. Explicit table construction and cursor reset are available below.

## Shared selector consumption by script operands

`readNativeScriptOperand(words, cursor, selector)` evaluates **one operand**
from an explicit signed-dword stream, mirroring `0x480fb0`. It returns
`{value, cursor, sample, selector}`:

```js
const operand = readNativeScriptOperand([0x4000002f, 10, 12], 0, selector);
const nextSelector = operand.selector ?? selector;
// operand.cursor === 3; pass nextSelector to subsequent operands or restarts.
```

Only `0x4000002f` (`rand2`) has special meaning in this helper. Every other
word is returned literally, advancing the word cursor by one without reading
the supplied selector. `sample` and `selector` are then null. This is operand
evaluation, **not command dispatch**; even another command-shaped word is a
literal when passed here.

`rand2` reads its following two dwords as raw bounds, without recursive
evaluation, advances the word cursor by three, and consumes one shared
selector entry. Its arithmetic is:

```text
span = max(1, signed32(high - low + 1))
value = signed32(low + signedRemainder(sample, span))
```

This deliberately preserves native behavior for equal/reversed bounds,
overflow and signed snapshot samples. A fixed-result range still consumes
an entry. Bounds are not reordered; negative remainders are not made positive;
the result is not clamped back into the supplied range. Fresh tables contain
only 0..8191, so large ranges are not equivalent to a full-width uniform RNG.
The final addition wraps as a signed dword.

Both this evaluator and secondary variant selection use the same
wrap-before-read sampler. The native plain getter `0x47d2c0`, operand path
`0x480fe3..0x481014`, and sequence-endpoint preparation at `0x481058` read
actor+`0x33f4` and advance actor+`0x2dc0`. Sequence preparation evaluates the
first endpoint before the second. A caller must thread the returned selector
through successive consumers, rather than give each layer/operand its own
cursor. No raw `rand()` call or cursor reseeding occurs in this evaluator.

Inputs are bounded to 1..4096 signed words with an in-range word cursor.
Malformed streams, truncated `rand2` and invalid required selectors fail
explicitly without modifying input snapshots. Literal-only reads do not
require a selector. Tests cover signed arithmetic against an independent
BigInt oracle and an explicit random-frame/secondary-restart/fixed-range
trace spanning the table wrap, including deferred base-frame emission.

This helper does not interpret a whole script, choose when operands execute,
or enable control words in active secondary queues or random operands in the frame-only action importer.
Callers may pass a validated, explicitly evaluated frame into the existing
prepared-frame path. `runTrace` retains its separate reproducible research
RNG; live script loading, general preparation/execution and shared consumption
across all actor operations remain outside this adapter.

## Preparing native random-endpoint frame sequences

`prepareNativeFrameSequence(words, cursor, selector)` prepares **one**
`sequence2` (`0x40000033`) from an explicit signed-word stream. It evaluates
the first endpoint, then the last, using `readNativeScriptOperand` and passing
the updated shared selector between them. Literal endpoints consume no table
entries; each `rand2` consumes one, even when its two bounds are equal.

```js
const prepared = prepareNativeFrameSequence([
  0x40000033,
  0x4000002f, 100, 102, // first endpoint
  0x4000002f, 104, 105, // last endpoint
], 0, selector);
const nextSelector = prepared.selector ?? selector;
// prepared.words is a frame-only array suitable for explicit secondary slots.
```

The result is `{words, cursor, selector, samples}`. `cursor` points just after
the second operand, not the end of the input stream. `samples` has two entries
in endpoint order, each the consumed table value or null for a literal.
`selector` is the independent updated snapshot, or null if neither endpoint
sampled. Callers must pass this resulting selector to subsequent preparation
or variant selection; giving the restart the pre-preparation cursor changes
its chosen variant.

The expanded `words` includes both endpoints, ascending or descending; equal
endpoints yield one frame. Randomness is consumed during preparation, never
again while emitting or replaying those prepared words. Native stores,
increment/decrement and signed inclusive comparisons at
`0x481119..0x481162` are pinned by read-only evidence tests.

This adapter supports only evaluated endpoints in **0..0x3fffffff** and at
most **4096 expanded frames per sequence**. Signed native `rand2` arithmetic
is preserved before that domain check. Negative or command-valued results
fail rather than becoming invalid frame IDs; the bounded domain also avoids
native signed-counter overflow at extreme endpoints. Inputs are limited to
4096 signed words. Unsupported opcodes, missing/truncated operands, missing
required selectors and over-budget expansions throw without mutating input
words or selectors, even if the first endpoint was already evaluated.
This failure atomicity is the adapter's contract, not a native rollback claim.

Tests verify both directions, endpoint draw order across table wrap, mixed
literal/random endpoints, fixed-result draws, signed remainders, exact 4096
versus 4097 limits, immutable snapshots, replay and subsequent secondary
reselection. The real cat361/dog45 render fixtures additionally wrap their
first sequence endpoints in **explicit fixed-range random test operands**.
The resulting words must equal the imported literal sequence; two table
entries are consumed before restart, and geometry, rectangle feedback and
backward scrubbing retain the existing exact checks. These random operands
are test inputs, not a claim that those original scripts contain `rand2`.

This single-sequence helper is not whole-script preparation or raw queue
execution. The bounded mixed-program adapter below handles literal frames
and multiple sequences with a cumulative budget. Active secondary queues
still reject general controls; runtime random frames use their separate raw
provider described above. Neither live browser behavior nor
`runTrace`'s research RNG changes.

## Preparing mixed frame programs

`prepareNativeFrameProgram(words, selector, frameInventory)` accepts a nonempty body containing
literal nonnegative frame IDs, top-level `rand2` frame tokens and any number
of `sequence2`, `sequenceToEnd1` and `sequenceToStart1` commands. The optional
frame inventory is required only for boundary sequences (below).
It validates the entire body's syntax before sampling,
then appends literals, deferred random tokens and expanded sequences in source
order, preserving duplicates and shared boundary frames. Each sequence reuses
the single-sequence preparation helper; random endpoints consume the same
selector in encounter order. Top-level random frames are copied with both
bounds, without evaluating them or reading either random source.

```js
const prepared = prepareNativeFrameProgram([
  100,
  0x40000033, 101, 103,
  103,
  0x40000033, 0x4000002f, 104, 105, 107,
  0x4000002f, 108, 110, // retained for raw-random resolution during playback
], selector);
```

The return shape remains `{words, cursor, selector, samples}`. `cursor` is the
consumed input length. `samples` concatenates each sequence's endpoint
samples (two for `sequence2`, one for boundary sequences, null for literals); standalone literal and random frames
add none. Programs without random sequence endpoints do not inspect the
selector. The output queue and any updated selector are independent snapshots.

The **4096 queue-word output limit is cumulative** across the entire program.
A literal or expanded sequence frame occupies one word; a deferred random
frame occupies three. Thus a queue may hit the storage limit before 4096
frames can be emitted. All-plain output retains the previous 4096-frame
ceiling. The encoded input also has a 4096-word limit.
Budget failures return no partial result and leave caller snapshots untouched,
even after earlier sequences consumed intermediate selector copies. Structural
scanning is linear; preparation passes only each short sequence fragment to
the operand helper instead of repeatedly validating the full body.

General controls, nested expressions and start/end markers remain unsupported.
Top-level random bounds must be literal signed words below `0x40000000`;
negative bounds are retained. Command-shaped bounds are rejected rather than
silently copied through native preparation's word-by-word dispatch. This
preparation restriction is stricter than resolving an already-prepared stack
operand directly. A random result's frame domain is checked at playback,
not during import/preparation.
Native evidence pins plain-word append and continuation after either sequence
direction at `0x4812d2..0x4812eb`; general runtime control dispatch remains unsupported.

## Preparing sequences to native frame boundaries

The remaining expansion cases in `PushScript` are **not repetition**:
`sequenceToEnd1` (`0x40000034`) and `sequenceToStart1` (`0x40000035`)
each take one starting frame operand. A literal consumes no sample; `rand2`
consumes one entry from the shared selector table with the same signed-span
clamping as other preparation operands. There is no runtime raw-random draw.
The starting frame is included. End traversal increments global frame IDs
until header bit `0x2` is set; start traversal decrements until bit `0x1` is
set. The terminating frame is included, even when it is the first frame.
Unrelated header bits and the opposite boundary bit do not terminate traversal.

Texture models expose `frameFlags`: unsigned 16-bit words read directly
from BDT frame-header offset `+0xc`, aligned with `resourceFrameIds`.
Trace models preserve requested ordering and duplicate IDs/flags, just like
their other per-frame data. An explicit preparation inventory requires unique
IDs, so a duplicate-bearing trace is not directly usable as that inventory.

```js
const frameInventory = textureModel; // resourceFrameIds and frameFlags
const prepared = prepareNativeFrameProgram([
  0x40000034, 0x4000002f, 514, 514,
  0x40000035, 528,
], selector, frameInventory);
// Use the same explicit inventory during selected-variant restarts:
const restart = { selector, actions, frameInventory };
```

`prepareNativeFrameSequence(words, cursor, selector, frameInventory)` also
accepts either boundary command. The inventory contains 1..4096 unique
nonnegative plain-frame IDs and equally many unsigned-16 flags. Numeric ID
adjacency, not array order, determines traversal. A missing ID, malformed
inventory, unsupported frame domain or missing terminal flag at the
4096-frame limit throws: an array edge is **not** an inferred native boundary.
Earlier prepared words, including deferred random triples, count toward the
whole program's 4096 queue-word limit. Unselected variants do not consult
frame resources or sample starts. Existing literal/`sequence2` programs do
not inspect the inventory. Inputs remain unchanged on success and failure.

Checksum-pinned evidence verifies the dispatch entries at `0x48130d`,
the single selector operands at `0x481169`/`0x481219`, inclusive queue writes
at `0x4811d8`/`0x481288`, unsigned header reads at `0x4811fc`/`0x4812ac`,
and post-release flag tests at `0x48120d`/`0x4812bd`. The resource-release
call pops its frame argument; the saved header word therefore moves from
stack-relative `+0x18` to `+0x14` before the flag test. Frame lookup adds
the resource directory's frame offset before returning the header pointer
at `0x45254f..0x452560`.

Real cat/dog BDT flags drive explicit test copies that expand forward/backward
through rendering, restart, composition and rectangle feedback. These are
synthetic boundary programs, not claims about the original action scripts.
No complete main CAT/DOG action found in the supported command subset
contained a boundary command; unsupported variants are not filtered away.

## Selected-variant sequence preparation on restart

An explicit restart action may supply `sequenceVariants` **instead of**
the existing prepared `variants`:

```js
const restart = {
  selector,
  actions: [{
    id: 42,
    sequenceVariants: [
      [0x40000033, 100, 103],
      [0x40000033, 0x4000002f, 200, 202, 0x4000002f, 203, 205],
    ],
  }],
};
const next = stepNativeSecondaryFrames(state, slots, restart);
```

Each `sequenceVariants` entry is a nonempty mixed frame program, retaining
compatibility with earlier single-sequence entries. Sequence endpoints may be
literal or `rand2`. Record-length headers and start/end markers are omitted.
There must be 1..256 variants with at most **4096 encoded words across the
requested action**. An action cannot supply both formats; different actions
in the same inventory may use different formats.

All sequence variants receive structural validation before the selector is
read: command identity, complete operands, signed dwords and plain-frame
literal endpoints. Validation never samples random endpoints or removes
variants. Computed sequence endpoint results and the 4096 queue-word output budget are
checked only for the **selected** variant; unused random expressions are not
evaluated and unused sequences are not expanded. Runtime random expressions
remain unevaluated even in the selected program, until playback reaches them.

On restart, the shared table is consumed in this order:

1. One sample selects the variant, including a one-variant action.
2. The selected program's first sequence's random endpoints, first then last.
3. Each subsequent sequence's random endpoints in source order; literals draw nothing.
4. The next restarting slot's variant and endpoint samples.

Selection's existing signed remainder behavior is unchanged. The event's
`sample` remains the **variant-selection** sample, while the returned
`selector` includes all subsequent endpoint draws. Read-only evidence pins
native traversal to the selected script record and the single selected
payload passed to `PushScript` at `0x4807e5..0x4807f5`.

The restart still retains its rendered pair and reference, stores the newly
prepared queue with cursor zero, and defers base-frame setup until
the next update. Plain/expanded frames consume no new randomness; preserved
runtime tokens draw from the separate raw provider when reached. Another
restart reselects and prepares again, even if it chooses the same variant;
it does not reuse the previous random endpoint expansion. Repeat sentinel
999 and final completion behavior are unchanged.

Any selected preparation failure throws without changing caller state,
including earlier slots processed in that call or intermediate selector
snapshots. No partial result or fallback variant is returned. Nonrestart paths
remain lazy and do not inspect either inventory format.

Tests cover mixed inventory formats, slot ordering across wrap, repeat
resampling, literal/pre-expanded parity, unsupported unselected structures,
unevaluated unselected expressions, exact variant/frame limits and failure
atomicity. Cat/dog integration fixtures prepare their explicitly constructed
fixed-range random sequences **inside restart**, compare the selected words
with the imported literal variant, verify the final selector cursor, and keep
the existing pose/rectangle/rendering/scrubbing checks.

The original SCP action endpoint still returns literal-only prepared `variants`;
the separate sequence importer below supplies `sequenceVariants` without
evaluating their endpoints. This is a bounded frame-and-sequence restart
adapter, not general SCP preparation, native action ownership, live scheduling
or a change to the research RNG.

## Importing frame-only secondary actions

`ScriptLibrary.secondary_action(breed_id, source, action_id)` in
[`server/petz/scp.py`](../../../server/petz/scp.py) prepares a complete action inventory for the explicit
restart path. The read-only endpoint is:

```text
GET /api/secondary-action/<breed-id>?source=species:CAT&action=361
```

It returns `{source, id, variants}`, which can be included directly in
`stepNativeSecondaryFrames`'s `restart.actions`. `source` and `action` must each
appear exactly once; no script-index or extra query parameters are accepted.
The source is the exact resource identifier exposed by the existing script
inspector. It does not merge breed/species resources, choose action ownership,
or fall back when an action is missing.

Preparation reuses the existing SCP decoder and `motion_frames` helper:
literal frames and literal inclusive `sequence2` ranges are accepted, including
descending ranges. Start/end markers are removed, repeated frame IDs and
variant order are preserved, and every variant must produce a nonempty stream. General
commands, random operands and empty scripts fail the **whole** action with an
action/variant-specific error. Unsupported variants are never filtered out,
because that would change the selector's native record indices.

There may be 1..256 variants, with a cumulative limit of **4096 expanded
frames across the action**. This importer budget is intentionally stricter
than supplying separately prepared variants to the restart helper. Responses
contain independent arrays and do not modify imported assets or decoder
caches. Unknown breeds return 404, malformed queries 400, and unsupported
resource/action/script content 422 through the existing logged error path.
Original selector values, restart scheduling and geometry imports remain
explicit inputs; this endpoint does not execute scripts.

Verified local fixtures are cat `species:CAT` action **361**, whose variants
expand to **514..528** and **528..542**, and dog `species:DOG` action **45**,
whose variants expand to **675..666 descending** and **695..700 ascending**.
The browser regression imports their complete actions and the matching
texture animations, then runs two passes with a native-table reselection.
It checks the retained restart pose, deferred equal-frame base, subsequent
deformation, final clearing, stable neck/rectangle feedback and exact backward
scrubbing. Equal-frame and completed states restore the original rendered
pixels. This connects real imported script content to the bounded pipeline;
it is not live action ownership, general SCP execution or original-game AI.

## Importing frame-and-sequence secondary actions

`ScriptLibrary.secondary_sequence_action(breed_id, source, action_id)` reuses
the SCP decoder and the same exact source/action resolution as the frame-only
importer. Its separate read-only endpoint is:

```text
GET /api/secondary-sequence-action/<breed-id>?source=species:CAT&action=361
```

It returns `{source, id, sequenceVariants}`, directly usable in
`stepNativeSecondaryFrames`'s `restart.actions`. Every variant must contain a
nonempty body of literal frames, top-level `rand2` frames and/or `sequence2`,
`sequenceToEnd1`, `sequenceToStart1`
commands between `startPos` and `endPos`. Sequence endpoints may be literal
frames or `rand2` expressions with two literal signed-32-bit bounds. Runtime
frame tokens require literal signed bounds below the command threshold.
Nested expressions, other commands and empty scripts fail the **whole**
action with the variant index.
No variants are filtered, renumbered or replaced.

The `sequence_words` adapter converts decoded command names to the verified
native word format (`0x40000033` through `0x40000035`, and `0x4000002f`) and strips only the boundary
markers. It preserves literal frames, runtime random triples, duplicates, command order, signed random
bounds, reversed bounds, fixed ranges, endpoint order and variant order. It neither draws random samples nor expands
any sequence. Only the selected variant's evaluated sequence endpoints and
expanded queue are checked against the frame domain and 4096 queue-word
budget at restart. Deferred runtime results are validated during playback;
the import is not a guarantee that every possible random result is
renderable or that its resource frames are already imported. Boundary
sequences additionally need the client's explicit `restart.frameInventory`;
the read-only importer does not invent or resolve their terminal frames.

There may be 1..256 variants, with at most **4096 encoded words across the
action**. This bounds the larger mixed-program format; the same bound applies
to manually supplied restart inventories. The selected program separately
has a cumulative 4096 queue-word output budget at preparation, counting all
three words of each deferred runtime token. There is no
cumulative expansion budget at import because no expansion happens. Responses contain independent
arrays, including repeated references to the same decoded script; cached
scripts and original resources remain unchanged.

The API accepts exactly one nonempty `source` and `action`, with no selector,
seed, script index or additional query fields. Unknown breeds return 404,
invalid queries 400, and unsupported sources/actions/variants 422 through the
existing logged error handling. The original `/api/secondary-action/` contract
is unchanged, including its rejection of random operands.

Synthetic tests verify unevaluated random expressions, signed bounds, nested
expression rejection, all-variant validation, limits and independent outputs.
Installed cat361/dog45 fixtures verify the exact imported **literal**
sequences. Cat168 and dog8 verify multiple sequences; cat147 verifies a
literal-frame-only variant. Twenty browser scenarios exercise the four
sequence action inventories unchanged, with explicit fixed-range random
endpoints, and with explicit runtime random-frame variants passed through
preparation and restart, plus explicit forward/backward header-boundary
programs, preserving exact restart
cursor counts, prepared words, rendering, rectangle feedback and backward
scrubbing. The test-added random expressions and boundary commands are not attributed to the
original scripts. Live action ownership, resource merging, general SCP
preparation and random seeding remain unresolved.

## Bugs

- [An endless pickup retry writes past a layered script buffer](bugs/original/pickup-retry-overruns-a-layered-script-buffer.md) (original game): An endless pickup retry fills a layered script stack and writes past it.
