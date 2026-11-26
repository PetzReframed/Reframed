# Learning, preferences and willingness

[Documentation](../../README.md) | [Pets](README.md)

What a pet learns from play and how that feeds later choices: reinforcement and association strength, learned sprite preference, the tug candidate filter, willingness gates, relationship memory and food acceptance.

### Tug success does not guarantee a learning update

The plan calls `HandleRewarded(target, emptySprite, true, false)`
(`0x57a750`) before `PlanSuccess`. The reward callback first compares
both sprite arguments against the **empty-sprite singleton**, not null.
If both equal that singleton, it returns without drawing RNG.

Otherwise, with the third argument true, it calls `percentChance(95)`.
The helper at `0x420b90` consumes one `rand()` result and evaluates:

```text
sample = (rand() >> 2) % 100
return sample < 95
```

The callback **returns when that result is true**:

| Sample | Tug reward callback |
| --- | --- |
| 0-94 | Return without reinforcement |
| 95-99 | Continue into reinforcement |

This is five of the 100 result buckets, not a guarantee of a uniformly
distributed 5% chance. Callees can consume additional RNG; the single
draw described here is the outer gate only. Regardless of the early
return, the plan still proceeds to its separate `PlanSuccess` call.

On the continuing path, the callback makes two ordered calls:

1. `LearnByReinforcement(activeGoal, true, true, false)`.
2. Construct a fresh GoalToken, assign the supplied sprite arguments to
   its two smart references, then call
   `LearnByReinforcement(temporaryGoal, true, true, false)`.

The temporary token is **not a copy of the active goal**. Its goal ID
remains the constructor default -1; its payload fields `+0x14` and
`+0x24` receive the two supplied sprites. Assignment and destruction
preserve the smart-reference link operations.

The third callback argument also selects the cleanup/return branch
after learning. The false-argument reaction branch at `0x57a922` is
not executed by the tug plan's call. Do not add a reward animation
merely because this callback is named `HandleRewarded`.

### Main-goal and control-sprite reinforcement are distinct

`LearnByReinforcement` (`0x57b300`) applies a registered-goal gate to
its main `Personality::ReinforceAssociation` call:

- Goal ID -1 bypasses the gate.
- Other IDs use byte `+0x16` of the registered goal object; zero skips
  the main association call.
- The native path assumes a valid registered object for these IDs;
  it does not safely turn a missing registration into a no-op.

Skipping that main call does **not** skip the subsequent control-sprite
check. Virtual `GetControlSprite` (`0x100`, `0x420d10`) reads root
`+0x32fc`. If that pointer is non-null and differs from the input token's
`+0x54` (its embedded plan's primary target), the method creates another
default GoalToken with the control sprite as primary target and reinforces
that association too.

This is not a current-area lookup, nor a comparison against the input
goal's primary target at `+0x14`. Each of the two outer calls performs
this check independently. Do not globally deduplicate reinforcement just
because some of their references happen to identify the same object.

For the `(true, true, false)` arguments used here, a separate banner-data
copy is excluded: it requires the first flag true, second flag false,
and final flag true. No banner display is implied by tug completion.

### Association keys, strength and saturation

`Personality::ReinforceAssociation` (`0x530560`) copies its GoalToken,
then processes the primary and secondary sprite references separately.
An empty-sprite reference, or one with the same 16-bit **instance ID** at `+0x3694` as the
owner, is normalized to null in that copy. **Null does not suppress the
matrix call**; it can select the generic sprite key.
This is not the virtual class ID used for matrix keys: the pet/toy
`GetClassID` thunk at `0x492cf0` jumps to `0x4a6fe0`, which reads `+0x3692`.

Both calls use a signed 16-bit learning key from registered-goal offset
`+0x28`, or **20000 (`0x4e20`)** for goal ID -1. Thus the target-only
temporary token uses that generic learning key rather than inheriting the
active goal's key.

The second reinforcement flag is true for tug success. Both inlined
strength calculations therefore select **1**, bypassing their alternate
`DataValue::Update`/scaled-strength branches. The first flag is also true,
so the strength is not negated. This gives +1 **per executed matrix
update**, not necessarily one point per reward callback or per distinct
sprite.

`AssociationMatrix::ReinforceAssociation` (`0x5310f0`) keys a sprite by
its native SpriteIdentifier:

- Pet targets use their GUID plus virtual class ID.
- Non-pet targets use a zero GUID plus virtual class ID. Different
  instances returning the same class ID therefore share this key.
- Null uses a zero GUID and class ID -1.

Identifier equality checks both `UuidEqual` and the 16-bit class ID.
The matrix finds or creates the sprite/learning-key pair, then:

| Cell | Update |
| --- | --- |
| Existing | Add strength, clamp to `[-100, 100]`, write `time(NULL)` to its timestamp |
| New | Clamp the initial strength to `[-100, 100]`, append the value and timestamp |

For a +1 update, 99 becomes 100, and 100 stays 100. The timestamp is
still written at the limit. Multiple calls can reach the same cell;
the native code does not coalesce them into one callback-wide increment.

This establishes association learning, **not** a flat increment to a
pet-to-pet affinity record. The following section traces preference
readback; complete goal selection and the reward callback's
false-argument reaction branch remain separate traces.

Ten tests pin the singleton guard, reversed 95-bucket early return,
ordered active/temporary tokens, excluded reaction/banner branches,
goal eligibility and independent control context, null/self handling,
learning-key selection, +1 strengths, identifier rules, saturation and
timestamp writes. Cached decompilation was checked against native bytes
and retained with the instruction evidence. Original game files remain unchanged.
The following browser projection implements the fixed-strength tug path.

### Native tug reward learning and preference feedback

[`tug-reward.js`](../../../web/petz/tug-reward.js) implements the positive,
fixed-strength, no-banner path used by `PlanTugOnSprite`:
`HandleRewarded(..., true, false)` and
`LearnByReinforcement(..., true, true, false)`. It does **not** implement the
false-argument reward reaction, scaled trait-strength branch, live ownership
links or save writes. Control bookkeeping calls to `0x4098f0` were verified
as a one-byte `ret`, not the affinity updates suggested by aliased decompiler names.

The module provides two APIs:

- `reinforceAssociation(matrix, identityOrNull, learningKey, strength, nextEpochSeconds)`
  returns a new `associations` snapshot and a cell `change`. It accepts a signed
  16-bit learning key and signed 32-bit strength. Null here is the **exact**
  zero-GUID/class--1 matrix key, unlike untargeted averaging in the existing
  goal-association reader.
- `createTugRewardLearning(actor, associations, world, nextRandom, nextEpochSeconds)`
  returns `handleTugReward(primary, secondary)`, ordered `evaluations`,
  current cloned `associations` and `preferences()`. World callbacks provide
  the empty singleton, active goal, actor control sprite, raw instance IDs and
  registered goal observations. No live game objects or saves are mutated.

The reward gate reads the empty singleton with native short-circuit order.
Only two empty-sprite pointers skip RNG; null pointers do not. A native
chance95 **success skips** learning, while buckets 95-99 continue. On that
continuing path:

1. Reinforce the active goal, gated by registered byte `field16` unless its ID
   is -1. Missing/out-of-range registered goals fail explicitly rather than
   silently disabling learning.
2. Independently inspect the actor's control sprite. Capture the input
   **embedded plan primary** before invoking that getter. A non-null, different
   control pointer gets a fresh target-only token and another reinforcement.
   This happens even when the main registered-goal gate is disabled.
3. Repeat that process with a fresh goal ID -1 token holding the reward callback's
   two targets. Its embedded plan primary is null; it does not inherit the
   active plan or learning key. Each outer call can therefore reinforce the
   same control pointer independently.

Personality reinforcement copies the token's ID and target pointers, then
processes primary and secondary in order. Non-null targets are normalized to
null when they equal the empty singleton or their raw `field3694` equals the
owner's. Matching class IDs alone does **not** mean self; different classes with
the same instance ID still normalize. No fallback from a missing instance ID
to the class ID is permitted. Each target re-reads its registered `learningKey`,
or uses 20000 for goal ID -1, and applies +1.

The sparse matrix update preserves native ordering and duplicate behavior:

- Select the first matching sprite key (GUID plus class, case-insensitive GUID
  text) and first matching learning key, appending either if absent.
- Find the first intersecting cell in **sprite-index order**, not goal-index order.
  Duplicate key rows and index entries are retained, not merged or sorted.
- Update an existing cell using signed 32-bit addition followed by clamping
  to `[-100,100]`. Otherwise append one clamped cell and link its index to both keys.
- Sample the supplied signed epoch clock once per executed update, including
  saturated or repeatedly visited cells. Values, timestamps, key indices and
  untouched affinity records are preserved in the returned schema.
- Enforce the existing aggregate 65,536-item matrix budget, including newly
  appended keys, indices, values and timestamps. Growth failure does not mutate
  the caller's source or consume a clock sample. Learning control calls also
  have a 512-entry recursion budget.

Enable `"useNativeRewardLearning": true` in the execution probe. Its new
`rewardLearning` output contains `evaluations`, `associations`, `preferences`
and `epochSamples`. The default remains false and returns null for that output.
The template's synthetic goal ID is -1; to inspect a registered gate, supply a
nonnegative `goal.id` and an indexed `registeredGoals` entry with byte `field16`
and signed-short `learningKey`. These are observations, not a reconstructed
live goal registry. `epochSeconds` is supplied explicitly; no wall clock is invented.

With the default user sequence:

| Random sequence | Result |
| --- | --- |
| `[0]`, learning disabled | One locomotion draw; reward remains an external request |
| `[0,376]`, learning enabled | Reward bucket 94; no matrix or epoch reads; goal still completes |
| `[0,380]`, learning enabled | Reward bucket 95; four +1 updates and four epoch samples |

The last case produces generic-key values `[2,1,1]` for toy, cursor and null:
toy was reinforced twice. An independent control sprite can raise the count
to eight updates. Same-cell increments are never deduplicated, and learning
does not write pet-to-pet affinity records. `preferences()` uses the existing
native sprite-association average, not the number of updates or a probability.
A regression feeds learned memory into the existing favorite-toy probe and
verifies that the winning toy changes; the saved schema is directly reusable.

Coverage includes 26 script groups and three native regressions for distinct
instance/class readers, no-op bookkeeping and sparse intersection/append order.
Together with the existing native reward pins, the suites pass **474 script
groups, 76 save-parser groups and 152 native/server tests**. Enabled/disabled
learning, shared RNG, empty/skip gates, saturation, clock errors, independent
control reinforcement, unchanged affinity data and read-only UI behavior are
covered; browser workflows pass at 390 and 1280 pixels.

## Learned sprite preference and tug matching

The sprite-target overload of `Personality::MatchAttitude` reads learned
associations and then compares the resulting preference with a caller's
desired `DataValue`. **Its return is a match score, not the raw preference
or a probability of choosing the goal.**

| Native method | Export ordinal | VA |
| --- | ---: | --- |
| `Personality::MatchAttitude(DataValue, spriteRef)` | 5505 | `0x530b00` |
| `AssociationMatrix::GetAssociation(spriteRef, timestamp)` | 4144 | `0x531760` |
| `SpriteDescriptor(spriteRef)` | 692 | `0x532840` |
| `BehaviorDescriptor::Similarity` | 6336 | `0x5323d0` |
| `Allele::GetAdjustedWeight` | 4112 | `0x4bdfb0` |
| `DataValue::Overlap` | 5613 | `0x4be290` |

This is **not** the integer-trait `MatchAttitude` overload at `0x530a80`.
That overload copies a behavior trait and compares it, rather than reading
this sprite association row. Likewise, the browser's existing
`lookupGoalAssociation`/`projectGoalAttitude` helpers operate on the
**goal axis**, not this sprite-axis lookup.

### Baseline, learned adjustment and neutral targets

The matcher samples `time(NULL)` before checking the target:

| Target | Baseline/lookup path |
| --- | --- |
| Null or the empty-sprite singleton | Set preference to 50; skip descriptor construction and association lookup |
| Pet | Baseline 50, then read the sprite association row |
| Other sprite | Compare the owner's sprite-attitude descriptor with a new target descriptor, then read the sprite association row |

The object descriptor comes from owner root `+0x4b64`, data `+0x5bb80`;
the association matrix comes from that root's `+0x5bb7c`.
For nonempty targets, signed 32-bit addition combines baseline and learned
adjustment, then clamps the result to `[0, 100]`. All three paths finally
construct a numeric `DataValue(preference, 0)` and call `Overlap` with
the caller's desired value. Thus **neutral preference 50 does not imply
return score 50**.

Null-target learning writes described above do not change the neutral
branch into a lookup of the generic null sprite key.

### Sprite-row averaging is not goal-column lookup

The getter builds a SpriteIdentifier using a pet GUID or a zero non-pet
GUID, plus virtual 16-bit class ID. It uses the **first** row matching
both `UuidEqual` and class ID. Non-pet instances with the same class ID
share this lookup, just as they share reinforcement keys.

For that row, the getter traverses every stored cell index, without
filtering on a goal/learning key:

- Sum referenced values with signed 32-bit arithmetic, then divide by the
  row's index count, truncating toward zero.
- Duplicate indices contribute repeatedly; this is not a set average.
- Reset the output timestamp to zero, then take the signed maximum of
  referenced timestamps.
- A missing row returns value zero and timestamp zero.
- A matched empty row reaches native signed division by zero; there is
  no local guard that converts it into the missing-row result.

The getter does not decay or mutate the stored values. It overwrites the
matcher's initial time sample, and this matcher does not use the returned
timestamp to scale preference. This does not establish the absence of
decay or maintenance elsewhere.

A +1 reinforcement is therefore **not a guaranteed +1 preference change**:
for example, row values `[0, 0]` becoming `[1, 0]` still average to zero.
Repeated writes, row membership, truncation and preference saturation all
matter before the goal's requested overlap is considered.

### Object adjectives and overlap-dependent weights

The target descriptor allocates `0x520` bytes and resizes to 41 entries of
32 bytes. Its explicit adjective loop populates indices **0 through 36**:

- The first eight entries use categorical `DataValue(true)` construction.
  An adjective other than -1 is added as a state.
- Entries 8 through 36 use default construction for adjective -1, or
  numeric `DataValue(adjective, 0)` otherwise.
- `Allele::AddState` (`0x4bdc40`) first converts base -1 to zero, then ORs
  `1 << (state & 31)`. The x86 shift masks the count; state 35 therefore
  aliases bit 3 rather than creating a 36th bit.

The 37 explicitly populated adjectives should not be confused with the
41-entry allocation. The resize path (`0x534487` -> `0x5346c0`) invokes
default `DataValue` construction (`0x4be090`) for every entry before that
loop: base -1, width/modifier/stamp zero, weight 100, mode 1, numeric flag
zero and period 60. Entries 37 through 40 therefore remain don't-care.
This does not assign new adjective meanings to those four indices.

Similarity iterates the **left descriptor's count**, skipping entries
with left weight zero or either side marked don't-care (base -1).
For each eligible entry, let overlap be `O` and left weight be `W`:

```text
Q = truncDiv(i32(W * O), 100)
adjustedWeight = i32(W - Q) if mode byte +0x10 == 2 else Q
```

It accumulates adjusted weights and their products with overlap using
native 32-bit arithmetic. With a positive eligible count and positive
weight sum, it returns the truncated weighted mean; otherwise it returns
50. This is not a fixed-weight average, and there is no local output
clamp. The sprite matcher clamps only after adding the association value.

### Tug asks for 100 with width 100

`GoalTugOnSprite::Filter` (`0x54fdb0`, ordinal 3984) has two verified calls
to the sprite matcher, at `0x550342` and `0x5504df`. Each constructs its
desired scalar as **`DataValue(100, 100)`**.

Numeric `Overlap` uses the sum of both `+0x08` fields **plus one** as
divisor. Its general signed arithmetic includes 32-bit wrapping and a
lower-only zero clamp; invalid widths are not silently made safe.
For the fresh tug values, however, preference `P` is already in `[0, 100]`
and the receiver's width/modifier are zero, so the exact result is:

```text
score = 100 - truncDiv(100 * abs(P - 100), 101)
      = min(100, P + 1)     for integer P in [0, 100]
```

Thus preference 0 matches at **1**, neutral 50 at **51**, and both 99 and
100 at **100**. These are the returns of the two matcher calls, not a
complete tug-filter score or a selection probability. Filter eligibility
and surrounding score composition are recovered and implemented in
the [complete candidate-filter probe](#complete-tug-candidate-filter) below.
Next-goal selection and automatic browser scheduling remain separate work.

Ten native regression tests pin target branches, descriptor/matrix
sources, identifier lookup, signed row averaging and timestamp maximum,
clamp-before-overlap order, weighted similarity, categorical shifts,
numeric overlap and both tug call sites. Cached decompilation was checked
against native instructions and retained as persistent evidence. Original
binaries are read, not executed or modified.

### Browser implementation and read-only preference probe

The calculation pipeline is implemented in
[`web/petz/goal-selection.js`](../../../web/petz/goal-selection.js), without enabling a
new tug goal or changing playroom decisions:

- `lookupSpriteAssociation` uses the first GUID/class row, preserves
  duplicate indices, signed averaging and timestamp maxima, and rejects
  native empty-row division faults explicitly.
- `createSpriteDescriptor` builds all 41 default records, visits only 37
  adjectives, and repeats the adjective read when the first value is not
  -1. It preserves masked categorical shifts and leaves the tail don't-care.
- `overlapDataValues` updates cloned states in native order. `Overlap`
  first calls `Update`; in its numeric branch the desired virtual
  `GetValue` runs before the receiver's `GetValue`. Both resolve through
  slot `+4` of the DataValue table to `0x4bdf90`, which calls `Update`
  again. That is **three update opportunities**, not three guaranteed
  clock reads: categorical values and zero modifiers skip sampling.
  The desired getter's returned value is captured before the final update,
  including when receiver and desired refer to the same state.
- `descriptorSimilarity` skips zero weights and don't-care pairs before
  updating, preserves adjusted-weight arithmetic, and returns a trace plus
  cloned descriptor states. `matchSpriteAttitude` combines its result with
  the learned row and compares against a fresh desired numeric value.
  Numeric arithmetic is shared with the existing copied-trait matcher;
  that older overload still discards its modifier as before.

The save reader exposes the 41 stored sprite-attitude records alongside
the 22 named behavior records. Both use the same native 23-byte serialization
layout; no runtime stamp or adjective name is invented in the parsed data.

On `/pets`, choose **Inspect saved association memory**, then use the
**Sprite preference / tug comparison probe**. Classification is explicit:
null, empty singleton, pet, or non-pet object. An object requires 37 assumed
adjectives and explicit clock/stamp assumptions because runtime stamps are
not serialized. Initial all--1 adjectives mean don't-care, not recovered toy
attributes. Zero clock/stamp holds saved modifiers unchanged; other values
simulate decay only in cloned records. The association timestamps are not
used as modifier-clock inputs.

The UI displays baseline, row adjustment, clamped preference and the tug
`(100, 100)` comparison separately. It exposes the trace, clears stale
results on input changes, and reports malformed inputs or native arithmetic
faults rather than substituting a successful-looking score. The matcher
does not reproduce the unused `time(NULL)` sample at native entry.

Coverage includes 17 executable script groups, all 41 saved-record field
checks, three native construction/getter/serialization checks, and a
standalone synthetic Edge inspector test. All 101 clamped tug inputs are
checked, alongside signed wrap, duplicates, clock order, self-aliasing,
input isolation, missing versus empty rows and invalid descriptors.
The standalone check covers desktop/mobile layout, clear/error recovery,
unchanged browser storage and zero network writes under the existing CSP:

```powershell
python -m tests.petz.check_sprite_preference_browser --url http://127.0.0.1:8000
```

This preference probe does not recover live targets, regenerate personality,
reinforce saved memory, or execute a tug plan. Original saves are not needed
by these generated tests and are not modified.

## Complete tug candidate filter

The entire `GoalTugOnSprite::Filter` at `0x54fdb0` is checked against
native instructions and implemented in [`web/petz/tug-goal.js`](../../../web/petz/tug-goal.js).
Its body is `0x81f` bytes, ending with `ret 0x24` at `0x5505cc`, with SHA-256
`a6f00fa6014497c07dfcaea199d70d6758bf805376f0bed3e94c07ad96fdb6f6`.
This implements candidate evaluation with explicit world observations,
not scene discovery, automatic scheduling or tug-plan execution.

The constructor at `0x54fd60` supplies class/learning key `0x4e89` (20105),
library ID `0x44454620`, and sets goal byte `+0x14` to one. The base goal
constructor at `0x51ae60` initializes bytes `+0x19`, `+0x1a` and `+0x1b` to
zero. The API exposes these bytes explicitly rather than assuming their
defaults can never change.

### Common gates and branch ordering

The filter rejects, in order:

1. Pet signed short `+0x4900 != -1`, unless goal byte `+0x19` is nonzero.
2. A newborn, unless goal byte `+0x1a` is nonzero.
3. An infant, unless goal byte `+0x1b` is nonzero.
4. A nonzero search context.
5. Actor adjective 1 other than 1.
6. A zero shell field `+0x30`.
7. A false `AmIOKToDoStuff` result.
8. An original non-null primary whose first adjective-0 read is 4, or whose
   **second** adjective-0 read is 5.
9. An event other than 19 or 20.

Newborn and infant are separate age bands: 0..5 and 6..11, respectively.
The snapshot API supports a stable age in 0..100; allowing a newborn does
not additionally require infant permission. Unlike distant barking, this
filter does not inspect shell byte `+0x2b`.

### Event 19: nearby pet

The secondary must be a pet and its virtual predicate at `+0x18` must
return true. The semantic name of that second predicate remains unresolved;
the API calls it `secondaryPredicate18`, not an assumed species test.

`ChanceOfInteractingWithNearbyPet` (`0x520600`) reads signed pet field
`+0x3e1c`: values below 600 give 90, 600..1199 give 70, and values at least
1200 give 40. The filter then consumes one direct raw MSVCRT random sample
and rejects when `(rand() >> 2) % 100 >= chance`. Negative field values
take the first band. This draw happens before `AlreadyInvolvedWith`.

After rejecting an existing involvement with `(secondary, 19, false)`,
the original primary must be null or `EmptySprite`. The filter assigns
`FindTugToy()` to primary. That assignment survives subsequent rejection.
The original-primary adjective exclusions are **not** rerun on the found toy.

`FindTugToy` (`0x574bc0`) first issues a `GenericFindToyMatch` request for
adjective 2, equality operation 0, value 35, flag false. Any non-null result,
including `EmptySprite`, ends the search. Only null causes a second request
with value 29. `findTugToy` preserves this query order. Its callback can use
the [native toy finder](../world/sprite-tugs.md#native-toy-gathering-and-selection), which gathers
ordered host lists and randomly samples survivors rather than comparing distances.
Supplied finder outcomes remain the default inspection mode.

Next, the actor-to-secondary adult test runs, followed only if false by the
reverse test. `AmIAnAdultToYou` (`0x57f9b0`) checks own age at least 50 and
partner age at most 30. Each reader queries its own biorhythm channel 8 first,
then its partner's, so reader identity and short-circuiting are preserved.
The fixed relationship range's mode 0 rejects either adult-pair result.

For a non-adult pair, both directional relationship-info records are read
before the actor's `IFeelOKAbout` and `IFeelFinickyAbout` checks on secondary.
Both relationship fields `+0x08` must be in `[1, 2]`. This lower bound skips
the helper's additional `+0x0c` comparisons. Trait matching then visits
Playfulness (1) followed by Liveliness (0), each against `(100, 100)`.
The copied-trait matcher discards the modifier as documented above.

### Event 20: cursor interaction

Primary must be neither null nor `EmptySprite`, must not be in the actor's
strong container, and must have adjective 2 equal to 35. Secondary must
be **the same pointer as the global cursor**, not just share its class ID.
This branch sets a 500 bonus, then matches Liveliness (0) followed by
Playfulness (1), each against `(100, 50)`. It takes no direct nearby-pet draw.

### Shared target matching and return value

For primary, then secondary, `IFeelOKAbout` must be true and
`IFeelFinickyAbout` false. The secondary feeling checks from the earlier
relationship helper are not cached or reused. `EmptySprite` contributes
zero; every other target uses sprite `MatchAttitude(100, 100)`. A null
target is not the empty singleton and, if reached, yields neutral score 51.
The updated cloned descriptor from the first comparison feeds the second.
Those descriptor changes also survive a later secondary rejection in the
returned projection.

Only after all gates pass is priority written to **98**. With `P` and `S`
the primary/secondary match scores and `T` the signed-wrapped trait sum:

```text
event 19: trunc(P / 3) + trunc(S / 3) + trunc(T / 2)
event 20: trunc(P / 3) + trunc(S / 3) + trunc(T / 6) + 500
```

All truncation is toward zero, and final addition retains signed 32-bit
wrapping. The two thirds are truncated separately: target scores 2 and 2
contribute zero, not one. There is no final clamp. For individual match
scores in 0..100, maxima are 166 and 599; pathological signed trait inputs
can produce negative returns. A zero result can still have priority 98.
`passedGates` therefore describes this filter's control flow, not selection
probability or proof that a plan will execute.

Native helper identity was resolved through table `0x5b7e28`; the separately
exported CharacterSprite table at `0x5b7de4` gives shifted, incorrect slot
names for these calls. Checked helpers include the range check (`0x551e60`),
relationship match (`0x551d70`), chance bands, adult test, age predicates,
toy search and equality operation.

### Browser API, synthetic probe and verification

`tugGoalFilter(input, personality, world, nextRandom, nextMilliseconds)`
returns the gate result, filter value, optional priority, retained targets,
direct draw/chance, ordered world calls, trait/target comparisons, cloned
sprite descriptor and final score components. Callback results are
validated when reached; missing observations and invalid inputs are errors,
not silently ineligible candidates. Input personality is not mutated.

World callbacks provide adjective reads, feeling predicates, involvement,
strong-container state, relationship fields, reader-specific ages and toy
query results. [Native world context](../world/sprite-tugs.md#native-tug-world-context) can derive
holder/container checks, goal involvement and adult-pair ages from primitive
observations instead of supplying their final outcomes.
Feeling helpers can themselves consume randomness in the
original game; **one direct draw does not mean one total draw including
callees**. The three willingness gates have an optional native
implementation, described [below](#native-willingness-gates-and-shared-random-stream).
Primitive value readers remain explicit world boundaries. Food acceptance
also has an optional [native projection](#native-food-acceptance-and-placement-policy).
Relationship-memory lookup also has an optional
[native implementation](#relationship-memory-familiarity-affinity-and-event-requests).

On `/scripts`, expand **Native tug-goal filter probe**. The JSON sample
supplies synthetic sprites, constructor-default flags, constant world
observations and explicit random/clock values. Sprite dictionary references
preserve pointer identity. The default cursor example returns **534**;
switching event to 19, primary to null and secondary to `"partner"` returns
**85**. Inspect the trace for rejection order, searches, retained primary
and separately truncated score components. Editing input clears stale
results; malformed JSON, unknown references and the 65,536-character budget
produce visible errors. No live world, pet save or gameplay state is acquired.

Initial candidate-filter validation passed 246 script groups, 75 save-parser
groups, 102 targeted native checks and the static-route/header test. Coverage includes all
300 chance/band combinations, policy flags, both trait orders, repeated
queries, relationship bounds, cursor identity, signed arithmetic and
sequential descriptor updates. Both standalone synthetic Edge probes pass
at widths 390 and 1280 under the unchanged CSP, with no network writes or
browser-storage changes:

```powershell
python -m tests.petz.check_tug_goal_browser --url http://127.0.0.1:8000
python -m tests.petz.check_sprite_preference_browser --url http://127.0.0.1:8000
```

## Native willingness gates and shared random stream

[`web/petz/pet-willingness.js`](../../../web/petz/pet-willingness.js) implements the three
native decision helpers used by the tug filter. The complete bodies were
corroborated against original instructions, not just decompiler pseudocode:

| Helper | Address / ordinal | Body size | SHA-256 |
| --- | --- | --- | --- |
| `AmIOKToDoStuff` | `0x520320` / 2716 | `0xae` | `f27a7e6e8c2e11aacb538216f71d74692119107eaa5455928117cd7f91598d48` |
| `IFeelOKAbout` | `0x5203d0` / 5106 | `0xf4` | `16f217e75954ee16034384718f70e6e80278411ecca971ba8759941bbaf87298` |
| `IFeelFinickyAbout` | `0x5204d0` / 5105 | `0x130` | `8ca103a97438c66f7d83c31a9b9fb34c22c1aeff772c7c77b2f8f5ed30535412` |

The relevant dispatch table is `0x5b7e28`. Its `+0x72c` slot is exported
**`GetPetBiorhythm2`** (`0x4f5c70`, ordinal 4778), whereas `+0x414` is
**`GetTraitValue2`** (`0x4b8ca0`, ordinal 5003). These are different channels
and getters. Biorhythm 1 must not be replaced with personality Playfulness
just because both have numeric index 1. The earlier adult-pair reader at
`+0x72c` likewise reads biorhythm 8, not a behavior trait.

The supplied scalar observations represent **native getter return values**,
not necessarily unmodified saved bases. In particular, `GetTraitValue2`
copies the requested personality DataValue and updates it before returning
base plus modifier. Biorhythm, trait and emotion getter internals are not
silently replaced by saved descriptor indices in this probe.

### General willingness: three reads, then three decisions

`AmIOKToDoStuff` first reads the actor's biorhythms **0, 1, 3**, in that order,
before any chance call. It then computes three independent booleans:

```text
firstOkay  = biorhythm0 > 20 OR percentChance(biorhythm0)
secondOkay = biorhythm1 > 20 OR percentChance(biorhythm1)
thirdOkay  = biorhythm3 < 50 OR percentChance(i32(100 - biorhythm3))
return firstOkay AND secondOkay AND thirdOkay
```

The ORs short-circuit individually, but **a failed first or second check
does not skip later checks or their random draws**. Only the final combination
short-circuits, after those decisions have already been computed.

`percentChance` (`0x420b90`, ordinal 6830) always takes a raw MSVCRT sample,
including thresholds at or outside 0..100, and tests:

```text
((raw >> 2) % 100) < signedThreshold
```

There is no threshold clamp and no inclusive comparison. The subtraction
used to form thresholds retains signed 32-bit wrapping. This is not a
perfectly uniform percentage: across all 32,768 possible raw samples,
remainders 0..91 each occur 328 times and 92..99 each occur 324 times.
`samplePercentChance` returns the threshold, raw sample, reduced draw and
boolean result so this distinction is inspectable.

### Feeling okay: relationship field zero, then emotions

Null and `EmptySprite` immediately return true. Otherwise the actor calls
`GetSpriteRelationship(target, output, false)` through `+0x760` and reads
the output's **first signed word, field `+0x00`**. This is not the
relationship range's separate `+0x08` field.

For a value below 50, `percentChance(i32(100 - value))` returning true makes
the feeling false immediately. At least 50, or a failed chance call,
continues. Non-pet targets then return true. Pet targets query the actor's
EmotionManager at `+0x3d54`, virtual `+0x1c`, with channels **2, 4, 6, 8, 10**.
The first value **above 50** returns false; all values at most 50 return true.
Channels are read in order and are not cached between filter calls.

Native assembly at `0x5203f3` passes the start of the local relationship
buffer; `0x520405` reads that same address. The decompiler's apparent
uninitialized `EBX` value was not the correct source of the comparison.

`GetSpriteRelationship` (`0x5751e0`) is not necessarily a pure getter: its
unknown-object path can sample chance and push an event. Willingness-only
mode accepts its field-zero result as an observation. The optional
relationship-memory mode below reconstructs the lookup and shell decisions
and reports event requests, but does not dispatch them.

### Feeling finicky: cursor, food, target predicates, then pet trait

The exact decision order is:

1. Null returns false. **There is no `EmptySprite` shortcut.**
2. Read the actor's behavior trait 9 (Finickiness). At most 50 returns false.
3. Read the actor's biorhythm 1, then obtain the global cursor pointer,
   even when the target is not that cursor.
4. For the exact cursor pointer, evaluate
   `(biorhythm1 > 90 OR percentChance(10)) AND percentChance(25)`.
   True returns true. Above 90 skips only the 10-percent call, not the
   25-percent call. **Failure continues into the remaining target checks.**
5. Target adjective 12 greater than zero returns the negation of
   `MeetFoodFinickinessRequirement(target)` (`0x4fea20`, slot `+0x4dc`).
6. If target virtual `+0x20` is true, read adjective 29, then only if it is
   nonpositive read adjective 31. Either positive value returns false;
   otherwise return `percentChance(50)`. No subsequent predicate is read.
7. Otherwise, target virtual `+0x1c` true returns `percentChance(90)`.
8. Otherwise, a pet target is cast to `PetSprite` and its trait 9 is read
   through the actor's trait getter. At most 50 returns true; above 50
   returns false. Other targets return false.

The semantic names of target slots `+0x20` and `+0x1c` are not inferred from
a shared false-return stub. They remain explicit `predicate20` and
`predicate1c` observations. The food requirement has an optional
[native implementation](#native-food-acceptance-and-placement-policy), with
explicit scene-query and resolved spatial-reader observations.

### Runtime API and opt-in synthetic UI

`createPetWillingness(actor, world, nextRandom)` exposes `amIOKToDoStuff`,
`feelOkay`, `feelFinicky` and a cumulative `calls` trace. Primitive callbacks
provide biorhythm/trait values, relationship field zero, emotion values,
cursor identity, adjectives, food acceptance and the two target predicates.
Queries are made at the native branch points; invalid reached values and
missing callbacks raise explicit errors. Unused branches are not pre-read.
Repeated feeling checks remain repeated queries and chance opportunities.

On `/scripts`, set **`useNativeWillingness` to true** in the tug snapshot.
Each sprite's `willingness` object supplies the new primitive observations.
`randomSequence` supplies raw samples to a **single ordered stream** shared
by these three helpers and the filter's direct nearby-pet draw. Only consumed
samples are validated; exhaustion is an error, even for a zero-percent check.
The original `random` field is used only in the default supplied-booleans mode.

The trace adds `willingnessCalls` and `randomSamples`; the visible summary
distinguishes native evaluation from supplied feeling booleans and reports
sample consumption separately from the direct draw. Old snapshots without
the mode flag retain the previous behavior. Native mode does not use
`observations.okayToDoStuff`, `feelOkay` or `feelFinicky`.

With the neutral template, native mode still returns 534 for the cursor
case without drawing, and 85 for the nearby-pet case with one direct draw.
For an ordered-stream example, set actor biorhythms 0/1/3 to 20/20/50 and
use `[0, 0, 0, 360]` with event 19: all three general checks pass, then the
fourth sample reduces to 90 and rejects at the nearby-pet gate. A later
repeated partner-feeling rejection still preserves the found primary and
completed primary descriptor updates.

The stream accounts for the implemented checks, not additional randomness
inside unresolved native readers. Food acceptance itself makes no direct
random calls. Enabling the
relationship-memory mode below also includes that getter's chance calls.
Runtime callers can share their own provider with those callbacks; the JSON
probe supplies constant observations and does not execute those subsystems.
No gameplay scheduling, original-file writes, saved-personality regeneration
or live-world acquisition is enabled.

Initial willingness validation passed **267 script groups**, including all 32,768 raw samples at
nine chance thresholds, **75 save-parser groups**, **109 targeted native
checks** and the static-route/header test. Seven new native tests pin
complete bodies, helper identities, field-zero provenance, independent
checks, cursor fallthrough and target precedence. The extended standalone
tug check covers native/legacy modes, shared draw order, exhaustion,
invalid observations, recovery and 390/1280-pixel layouts. Both browser
probes retain unchanged storage, zero network writes and the existing CSP.

## Relationship memory: familiarity, affinity and event requests

The next stage is implemented in
[`web/petz/sprite-relationships.js`](../../../web/petz/sprite-relationships.js), with the
raw preference calculation shared through `projectSpriteAttitude` in
[`web/petz/goal-selection.js`](../../../web/petz/goal-selection.js). It reconstructs
`GetSpriteRelationship`, not just its previously supplied `+0x00` and
`+0x08` output fields.

The native bodies and identities are pinned independently:

| Method | Address / ordinal | Bytes | SHA-256 |
| --- | --- | --- | --- |
| `DoIKnowOfSprite` | `0x5300d0` / 3390 | `0x9b` | `48d8fbb546a7dbb3e198134428e9d3824b32eb09c12a22e0044c403892eeb2dc` |
| `GetAttitudeTowardsSprite` with timestamp | `0x52fba0` / 4149 | `0x12e` | `77772c07f7dbf85d2ae8a20693c2eef592a5d52d7beb518053c0b62c85a00c63` |
| `AssociationMatrix::GetAffinity` | `0x531440` / 4120 | `0x80` | `936cd184a771921c71af51e5e4935a766295f34c3cafa7e28287191e66f27478` |
| `One2OneDescriptor::GetRelations` | `0x533290` / 4834 | `0x1e` | `7015956e9fcd01156dab8fefffeb844c7009be61695c5a1e0ee0e1ecf12c3570` |
| `IsThisATrainableTreat` | `0x500980` / 5350 | `0x51` | `f8ff56fb876932b512b35c116a7a0c769d9bdbd5c435063f5b22db287bf9e7ce` |
| `GetSpriteRelationship` | `0x5751e0` / 4922 | `0x21e` | `64cc6017f9876a782e8e625d6f735294cff2c49a5a4e8af45c7fffb2e42f4003` |

### Familiarity is not the association lookup key

`knowsSprite` scans the matrix's sprite-key rows, not its affinity rows:

- A null target is unknown.
- A pet matches by its **GUID alone**, ignoring the row's class ID.
- A non-pet matches by its **signed class ID alone**, ignoring the row's GUID.
- A matching row is enough; it need not have any linked values.

This differs from the learned preference getter's combined GUID/class lookup.
A pet may therefore be familiar but have no matching preference row.
Conversely, an affinity record without a sprite-key match does not make a
pet familiar. `EmptySprite` has no special familiarity shortcut in native
code; the browser requires its explicit class ID when rows must be searched,
rather than inventing that ID from the empty-singleton classification.

### Raw sprite attitude and active affinity

`GetAttitudeTowardsSprite` uses neutral 50 for a pet, or constructs an object
descriptor and computes weighted similarity. Only afterward does it read
the sprite association, add with signed 32-bit wrapping and clamp to 0..100.
Null/empty targets return neutral 50. This is the **raw preference**, not
the subsequent `(100,100)` tug overlap: preference 49 must remain 49 in
relationship field zero, even though its tug comparison would be 50.

`projectSpriteAttitude` exposes this shared computation without adding the
extra score. Existing `matchSpriteAttitude` calls it, then performs its
original desired-value comparison. Descriptor updates, association averaging
and error behavior remain shared rather than duplicated. The unused
`time(NULL)` sample in the no-timestamp wrapper at `0x52fb70` is not simulated.

`lookupSpriteAffinity` searches affinity rows by GUID only, choosing the
**first** matching row. The saved fields have verified
readback roles:

| Saved runtime-offset name | Readback role |
| --- | --- |
| `field10`, `field14` | Base affinity type and modifier |
| `field18`, `field1c` | Temporary affinity type and modifier |
| `flag20` | Any nonzero byte selects the temporary pair; zero selects base |

A missing GUID returns false and writes type **1**, modifier **0**.
The default affinity constructor at `0x533170` writes the same pair.
The lookup preserves signed fields without inventing enum labels or clamping
their values. Temporary-pair creation, expiration and reset behavior are
not implemented by this readback.

The saved-pet preference inspector shows the selected affinity pair
when the user explicitly classifies the target as a pet. Its trace exposes
the matched row, temporary/base selection and native missing-GUID defaults.
Raw serialized field names and records remain unchanged.

### Relationship output and shell overrides

`getSpriteRelationship(personality, target, suppressNovelty, world,
nextRandom, nextMilliseconds)` projects these meaningful output fields:

| Output | Meaning |
| --- | --- |
| `field00` | Raw sprite attitude |
| `known` | Familiarity byte written to native `+0x04` |
| `field08` | Affinity type |
| `field0c` | Affinity modifier |

It does not invent values for the native padding bytes. Familiarity is
computed first. If known and the shell override is inactive, the getter
computes raw attitude, then reads the active affinity for a pet. Non-pets
keep type 1/modifier 0. An unknown target, or an active shell byte `+0x2b`,
uses attitude 50/type 1/modifier 0. **An override does not clear `known`.**

Shell access is not cached: each check first calls `Get_ShlGlobals` to test
the pointer and, if non-null, calls it again before reading byte `+0x2b`.
The unknown path skips the initial known-target shell check. A later novelty
check can read the shell again; if an override changes between checks, even
a target whose `known` flag remains true can reach the event-request branch.
Disappearing pointers or invalid supplied bytes produce explicit errors.

### Conditional event 22 requests

The default-value path stops if novelty suppression is true, the target is
a pet, or `IsThisATrainableTreat` is true. The treat helper reads:

1. Adjective 11, requiring **at least 90**.
2. Adjective 2, requiring a value **other than 5**.
3. Adjective 12, requiring **exactly 100**.

These reads short-circuit. A failed treat test may be followed by another
independent adjective-2 read; its earlier result is not cached.

After a further shell check, adjective 2 equal to 12 skips the request.
Otherwise native code maps behavior trait **3 (Confidence)** into the
ordered range **50 to 10**, calls `percentChance` with that result and, on
success, invokes `PushEvent(22, target, EmptySprite)`. Here this is called a
novelty request to describe its branch; no friendly native EventName label
is asserted.

The browser uses the existing `mapTraitToRange`, including source/local
modifier updates, and records the event request instead of dispatching it.
It does not add familiarity rows, reinforce memory or execute a goal.
A null target on the unsuppressed, non-overridden novelty path would be
dereferenced natively; the projection raises an explicit error instead.

### Shared state through the complete tug evaluation

Enable both `useNativeWillingness` and **`useRelationshipMemory`** in the
synthetic `/scripts` snapshot. The actor uses `personality`; other readers
use `relationshipPersonalities` keyed by the sprite dictionary name.
The explicit `relationshipShell` is null or an object with byte `flag2b`.
Missing other-pet memories are errors, never substitutes for actor memory.

This mode supplies both directional relationship range fields and every
later willingness field-zero read from the native getter. Thus one nearby
evaluation can read actor-to-partner, partner-to-actor, actor-to-partner
again, actor-to-toy, and actor-to-partner again. Affinity is consulted only
on the known-pet branch. The three original constant relationship
observations are no longer the source of those fields.

The filter also accepts a world factory. It receives a working
personality object with a private descriptor clone; shared association
arrays remain read-only. Relationship callbacks publish their returned
descriptor to that working state, and later tug comparisons update the
same state. This avoids two separate decay histories. The result retains
relationship-induced updates even when willingness rejects before the
first tug score is calculated. Factory-free callers retain their previous
behavior.

`randomSequence` is shared across general willingness, direct nearby chance,
relationship event checks and later feeling checks. The trace adds
`relationshipEvaluations`, `noveltyReads` and `noveltyEvents`, including the
updated Confidence source states. No event is sent to the game or browser
playroom.

With neutral empty memories and samples `[0,0]`, the cursor example returns
534, with two relationship evaluations and two projected event requests.
The nearby-pet example returns 85, with five relationship evaluations and
one request. Supplying a known partner's active affinity type 3 rejects the
range gate after retaining the found toy; switching its active pair to
type 2 allows that gate. None of these projections change the input JSON,
saved data or browser storage.

Validation passes **289 script groups**, **76 save-parser groups**,
**116 targeted native checks** and the static-route/header test. New coverage
includes familiarity/key differences, first affinity matches, nonzero-byte
selection, missing defaults, shell re-reads, suppression, strict treat
thresholds, event identity, raw-versus-overlap values, reverse memories,
shared descriptor decay and Confidence updates. Both standalone synthetic
browser checks cover 390/1280-pixel layouts, errors and recovery under the
unchanged CSP, with no network writes. Automatic scheduling, event
consumption and live scene discovery remain outside this probe. The
next section implements food acceptance without inventing scene acquisition.

## Native food acceptance and placement policy

[`web/petz/food-acceptance.js`](../../../web/petz/food-acceptance.js) implements the complete
control flow of `PetSprite::MeetFoodFinickinessRequirement`, export 5515,
`0x4fea20..0x4fef66`, PetSprite slot `+0x4dc`. The body is `0x547` bytes;
the four-entry switch table starts at `0x4fef68`, outside the instructions.
Its body SHA-256 is
`e9a772e9e95b265aa4336d53dc5fc737cc819d42a28ad570e0263aa6bc4485b0`.
Cached decompilation was checked against original x86 instructions, including
stack-local reuse and the placement loop. Cleanup/destructor calls are not
goal dispatch.

### Descriptor assignment and categorical helpers

`Personality::GetSpriteAttitude` (`0x5303e0`, export 4909) selects a record
from the owner's sprite descriptor at `+0x5bb80`, stride `0x20`, and assigns
it through `DataValue::operator=` (`0x4be340`, export 1592).
**Assignment calls `Update` on the source before copying.** It copies base,
flags `+0x10/+0x11/+0x12`, weight `+0x0c`, modifier and period. Numeric
sources (`flag12 == 0`) also copy width `+0x08`; categorical sources retain
the destination width. The destination runtime stamp is not copied.

The shared `assignDataValue(destination, source, nextMilliseconds)` returns
the updated source and assigned local state without mutating either input.
`createDefaultDataValue()` supplies the native default local, including
stamp zero and width zero. Self-assignment retains the source's updated
stamp. Source updates must be published to the working descriptor; later
updates to a separate local must **not** be written back to that source.

`Allele::HasState` (`0x4bdc60`, export 5093) uses the base mask alone:
`-1` matches every state; otherwise test `mask & (1 << (state & 31))`.
Negative and large signed state indices retain x86's masked shift behavior.
`Allele::PickState` (`0x4bdc90`, export 5651) returns `-1` for mask `-1`,
otherwise the **lowest set bit index**, including 31 for the sign bit alone.
It does not draw randomness. Native mask zero never terminates; the browser
raises an explicit error instead of hanging or inventing a policy.

### Complete decision order

1. Null target returns false without descriptor or primitive reads.
2. Read target adjective **7**, then assign descriptor record **7** into
   a default local. Test membership using its base mask.
3. Assign descriptor record **40** into another default local, even if a
   preferred/exempt category will subsequently accept.
4. Compute special category restrictions before acting on membership:
   - Category **1**, target adjective **2 == 5**, actor **Dogginess 16 == 0**,
     and (**Independence 2 < 50** OR **Finickiness 9 > 0**).
     Independence below 50 skips the Finickiness read.
   - Category **7** with **Intelligence 10 > 90** OR **Liveliness 0 > 80**.
     Intelligence above 90 skips Liveliness.
5. If not preferred and either restriction holds, reject. Categories
   **14**, **6**, or preferred membership otherwise accept. Preferred
   categories still performed the applicable earlier trait reads.
6. `Update` local record 40 once. Capture signed, wrapping
   `base + modifier` **before** reading actor biorhythm **1**. A biorhythm
   value at most that threshold accepts.
7. Otherwise assign descriptor record **39** over that same local. Source
   39 is updated during assignment; the local retains its existing stamp
   and, for a categorical source, its existing width. There is no further
   local `Update` before `PickState`.

| Selected state | Result |
| --- | --- |
| 1 | Reject |
| 2 | Target adjective 14 greater than zero |
| 3 | Placement query and containment below |
| 4 | Actor biorhythm 4 greater than zero |
| -1, 0, 5..31 | Accept |

The helper makes **no direct random calls**. Its primitive readers may have
native effects outside this projection. Biorhythm and behavior-trait values
remain different observation families, not interchangeable getter indices.

### Placement policy and explicit world boundary

The query constructs an `AdjMatch` with constructor argument zero and mode **0** (all tests),
and these ordered tests:

```text
adjective 8  >= 75   (operation 1)
adjective 23 >= 75   (operation 1)
```

`ManyMatch::ScreenAlpo` (`0x4ca170`) confirms that mode zero requires all
tests. The food function calls `0x41b990` with the pointer at `0x66a820`,
its result list, the match and two trailing zeros. The browser exposes
`findFoodPlacementCandidates({tests, flag:false, mode:0, searchArguments:[0,0]})`
and consumes its complete ordered result array. The default adapter supplies
that result. The optional [native scene mode](#native-food-scene-matching-and-shelf-coordinates)
below implements the food call's zero-flag host scan and adjective screening.

After the query, read actor `GetSpriteLocation1(target)` (`+0x318`,
`0x4b5130`) even for an empty list. For **every** candidate, in order, read
actor `GetSpriteDrawRect1(candidate)` (`+0x328`, `0x4b5490`). In signed
32-bit arithmetic add 20 to left and subtract 20 from right. Leave top and
bottom unchanged. Containment is:

```text
left <= x < right AND top <= y < bottom
```

Return whether any rectangle contains the point, but **do not stop after
a match**. Narrow/inverted rectangles are not normalized; signed overflow
is not clamped. The point and rectangle outputs are by-value observations,
not live references; later scene changes cannot rewrite the captured point
or the returned candidate list.

These named readers can substitute shell/case/global coordinates depending
on the actor's shelf predicates. Their resolved outputs remain callbacks in
the default mode; native scene mode below implements those predicates and
substitutions. Raw sprite position/bounds do not always equal the resolved outputs.

### Runtime API, synthetic probe and validation

`meetFoodFinickinessRequirement(actor, target, personality, world, nextMilliseconds)`
returns `accepted`, `reason`, category/membership, selected policy, ordered
calls, source/local assignment traces, the local threshold update, placement
details and the updated cloned `spriteDescriptor`. Missing reached inputs,
invalid coordinates, malformed descriptors and nonterminating zero policies
are explicit errors. Null and unreached branches do not invent observations.

On `/scripts`, enable `useNativeWillingness` and `useNativeFoodAcceptance`.
The second flag replaces only the supplied food boolean; legacy snapshots
and default mode are unchanged. The willingness gate still checks actor
Finickiness above 50 and positive target adjective 12 before invoking food
acceptance. Cursor-specific checks still precede that call.

For a synthetic placement example, change the default snapshot as follows:

- Actor `willingness.finickiness = 51`.
- Toy adjectives 7/12 to **2/1**.
- Personality descriptor bases 7/40/39 to **0/0/8**, respectively.
- Set `randomSequence = [40]`. Food selection consumes no sample; the
  subsequent cursor 10-percent check consumes this sample and fails.
- Keep `foodPlacementCandidates = ["support"]`, toy `foodLocation = {x:50,y:50}`
  and support `foodDrawRect = {left:0,top:0,right:100,bottom:100}`.

The candidate is accepted; changing x to **80** rejects at primary
finickiness, before the cursor sample is consumed. Policy mask **2**
selects unconditional rejection; mask **0** reports native nontermination.
These food-marked tug inputs are deliberately synthetic, not a claim that
the installed Tug Toy is edible. The scene query outcomes are supplied,
not reconstructed from the support object's adjectives.

The trace adds `foodEvaluations` and a visible evaluation count. Food
callbacks, optional relationship-memory evaluation and later tug scoring
share one working descriptor. Source decay survives rejection or subsequent
scoring; food-local decay remains local. No original file, saved pet, browser storage, running gameplay or event queue
is modified by this research projection.

Initial food-only validation covered **319 script groups**, **76 save-parser groups**,
**122 targeted native checks** plus the static-route/header test, and both
standalone synthetic UI workflows at **390 and 1280 pixels**. Coverage
includes every mask bit, zero-mask failure, assignment/clock order, strict
trait thresholds, all policies, signed overflow, rectangle edges, continued
reads after a match, by-value geometry, shared descriptor state, legacy
behavior, errors and recovery. Original EXE and Tug Toy hashes are unchanged.

## Native food scene matching and shelf coordinates

[`web/petz/sprite-scene.js`](../../../web/petz/sprite-scene.js) replaces the supplied placement
outcomes with a native-backed snapshot adapter. This includes all six
`AdjMatch::Test` operations, all three `ManyMatch` modes, the **zero-flag**
food host query, and complete control flow for the two named spatial readers
and their three shelf predicates. It does not introduce live scene discovery
or general recursive host traversal.

New body pins, excluding padding and switch data:

| Method | Address / ordinal | Bytes | SHA-256 |
| --- | --- | --- | --- |
| Food query wrapper | `0x41b990` / internal | `0x167` | `be2f8d586f1991ca70b0a9f57665dd3b42fc4fd27d8e3d06e3f847a4ffe58b58` |
| Raw-pointer `Host::GetHostList` | `0x4c0c90` / 4468 | `0x53c` | `17e5d4361550116e63c54e1a2dd20d85026c9f2afd9fa6661722f74430f4d5e8` |
| `AdjMatch::Test` | `0x4ca4b0` / 6459 | `0x12c` | `e993240df265d041ac18fb7aa47acdf910c8a91a929b14ff28bebdc561b84e7d` |
| `GetSpriteLocation1` | `0x4b5130` / 4918 | `0x12d` | `f9654caeb304aee31cf8ea365e9918b24733ff54057f7eda144b36dee12956d4` |
| `GetSpriteDrawRect1` | `0x4b5490` / 4912 | `0x147` | `2c5acac44c2ae52555c38f2aa586fb23c56a3d18d484ef8b5c6e599d51dc850e` |
| `IsSpriteInShelf1` | `0x4b57e0` / 5339 | `0xc6` | `88128b5346fa3ffacfc7ad06affc5066194e064e9090e7aa521c72daab6e05e9` |
| `IsShelfMinimized0` | `0x4b58b0` / 5330 | `0x5b` | `ed2ecca1cce726583d6737ff2da819de0c4c02dc5aa101e236719224412192c8` |
| `IsShelfHere0` | `0x4b5910` / 5329 | `0xc9` | `d2f69edd666cedf0144906daf2c92dcdcdb760e3382a17e4ca63df92deafac8a` |
| `GetShouldIBeDeleted` | `0x420c90` / 4883 | `7` | `6b6fc71d6eceabc3724ce85d4d99066dd8d0dec5a6bc744c7218c95ab71feca4` |

### Match operations and flat host scan

`testAdjectiveValue(actual, operation, expected)` follows signed native comparisons:

| Operation | Test |
| --- | --- |
| 0 | Equal |
| 1 | Greater than or equal |
| 2 | Less than or equal |
| 3 | Not equal |
| 4 | Wrapped signed absolute difference strictly below 10 |
| 5 | Wrapped signed absolute difference strictly below 20 |
| Other signed operation | False, without an adjective read |

The two near tests wrap the subtraction and absolute-value arithmetic to
32 bits. In particular, an `INT_MIN` absolute difference remains negative,
so it passes the signed threshold comparison. This is not ordinary
unbounded mathematical distance.

`screenAdjectiveMatch(target, tests, mode, world)` first rejects null, then
queries `GetShouldIBeDeleted` (native byte `+0x1c8`). A deleted sprite does
not read adjectives. Mode **0** requires all tests; **1** requires any;
**2** requires none. Each short-circuits in test order. Empty tests accept
in modes 0/2 and reject in mode 1. Other signed modes reject after the
deletion check. The food request's legacy `flag:false` represents constructor
argument zero; it is not a separate inversion flag. `Match` stores its enum
at `+0x0c`, which is also the many-match mode.

`findFoodSceneCandidates(children, request, world)` implements the food
call's two zero trailing arguments. The wrapper calls the raw-pointer
`Host::GetHostList`, then transfers its results into the returned smart-pointer
list. In this branch, host entries at `+0x110` are scanned in index order,
using the count at `+0x114`. **There is no recursion, sorting or deduplication.**
Null entries are passed to the match and rejected; marked-for-deletion sprites
are excluded. After successful screening, native code reloads the original
host slot for the result rather than using the screen's returned pointer.
The browser preserves this order even if a runtime callback replaces a slot.

Other host flags select materially different behavior, including recursion
and result-list handling; they are not approximated here. Nonzero search
arguments fail explicitly. The browser also has a **65,536-entry inspection
budget**, including a guard against callbacks extending a scan indefinitely.
This is a browser safety limit, not an asserted native host capacity.

### Shelf predicates and spatial-reader order

The relevant PetSprite dispatch slots resolve to inherited CharacterSprite methods:

| Slot | Method |
| --- | --- |
| `+0x318` | `GetSpriteLocation1(target)` |
| `+0x328` | `GetSpriteDrawRect1(target)` |
| `+0x348` | `IsSpriteInShelf1(target)` |
| `+0x34c` | `IsShelfMinimized0()` |
| `+0x350` | `IsShelfHere0()` |

`createSpriteSpatialReaders(actor, world)` implements these decisions:

- **Shelf here:** read the case pointer. Null returns false. Otherwise read
  it **again**, cast its host at `+0x3b64` to `Area`, and compare the resolved
  identity with the current area at `0x66a820`. A null cast and null current
  area compare equal; a disappearing second case pointer is a native
  dereference fault, exposed as a browser error.
- **Shelf minimized:** first evaluate shelf-here, then read the case again
  and test its signed `+0x3c60` field for **exactly zero**.
- **Sprite in shelf:** for a non-null target, first query target virtual
  `+0x1c`. If true, return whether its embedded object at `+0x3d00` returns
  **1** from virtual `+8`, without querying shelf availability. Otherwise
  require shelf-here, then compare the target host's resolved `AlpoSprite`
  cast with another case read. Null targets still check shelf-here before
  returning false. The `+0x1c` predicate's class meaning is not guessed.

The spatial readers have distinct null behavior: **null location reads the
actor's raw location; null draw rectangle reads the cursor's raw rectangle**.
For non-null targets, evaluate in-shelf, then only if true evaluate minimized.
If either fails, use the target's ordinary virtual `+0x34` location or
`+0x28` draw rectangle.

If both pass, call `Get_ShlGlobals` and inspect signed field `+0x274`.
Only when nonzero, call the shell getter **again** and inspect field `+0x30`.
Two nonzero fields select a freshly read case's location; otherwise select
the sprite pointer at **`0x66aacc`**. That fallback is distinct from the
cursor getter's global at **`0x66a338`**; no unsupported friendly name is
assigned to it.

Location returns a by-value copy of that selected point. Rectangle instead
returns `{left:x-10, top:y-10, right:x+10, bottom:y+10}`, retaining signed
32-bit wrapping. All availability, membership, minimization and shell checks
are repeated for subsequent rectangle queries, not cached across candidates.
Consequently a minimized-shelf rectangle, after the food helper's horizontal
20-pixel inset, is normally inverted and cannot contain the point. It must
not be expanded or normalized to make placement succeed.

### Opt-in snapshot adapter and validation

Enable **`useNativeFoodScene`**, in addition to native willingness and food
acceptance. It replaces `foodPlacementCandidates`, `foodLocation` and
`foodDrawRect` only for this mode. Existing snapshots and supplied-output
mode retain their previous behavior.

The template's new inputs are:

- `foodScene.children`: ordered sprite keys for the current area's host list.
- `foodScene.area`: the current area identity; `case` and `fallback`: sprite
  keys or explicit null pointers.
- Per-sprite `scene`: byte `deleteFlag`, raw `point`/`drawRect`, resolved
  `hostArea` and `hostSprite` cast results, and signed `shelfState` where
  the special `+0x1c` path is used. That predicate reuses the existing
  `willingness.predicate1c`, rather than adding a conflicting observation.
- Case `scene.caseState`: observed native `+0x3c60`.
- `relationshipShell.field274` and `.field30`: the same supplied shell
  object used by relationship-memory mode, with spatial fields.

Use the previous food-policy-3 example, then enable this flag. Support
adjectives 8/23 are both **75**, and the support is in the flat host list,
so placement passes even if the old supplied candidate array is empty.
Lowering either adjective to **74**, or setting `deleteFlag` to **255**,
removes it. Setting both toy and support `scene.hostSprite` to `"case"` and
case `scene.caseState` to **0** invokes the fallback point `(250,250)` and
rejects after the narrow rectangle is inset. With shell fields 274/30 both
nonzero, the selected point is instead the case's `(150,150)`.

The trace adds `foodSceneEvaluations` (screened entries, ordered tests and
matches) and `foodSpatialCalls`; the visible status reports native searches.
Native scene evaluation makes no random draws. It remains compatible with
relationship/food modifier updates and later tug scoring on the shared
working descriptor. Invalid reached fields, missing references and native
null dereference paths are explicit errors, not empty-result fallbacks.

The host list, raw location/rectangle getters, cast identities and special
embedded-object state remain **supplied observations**. This is not browser
playroom acquisition, a C++ heap/RTTI implementation, smart-pointer ownership
emulation, native event execution or automatic goal scheduling.

Validation passes **343 script groups**, **76 save-parser groups**, and
**129 targeted native/server tests**, including complete body hashes,
dispatch identities, operation tables, null asymmetry, strict/overflow
comparisons, flat traversal, slot reloads, shelf pointer re-reads, bounds,
inspection limits and combined memory/food/scene state. Both synthetic
browser workflows pass at **390 and 1280 pixels**, retaining legacy modes,
error recovery, unchanged storage, no network writes and the original CSP.
