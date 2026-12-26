# Update cost: poses, physics, scripts and sound

[Documentation](../../README.md) | [Performance](README.md)

What the parts of a pet's update outside drawing cost and what was changed in each: the pose cache
(GetCartesianCoordinates), Alpo physics, the pet frame update (PopScript), the idle Mouse's update, the glue
between the recovered bodies, footsteps with the footprints they leave, sound playback, and the smaller savings in
what a pet update builds. Every change is exact: every field is read and
written under the same name, in the same order, with the same checks and failure messages, and no callback, random
draw, heap allocation or pointer token is added, removed or reordered. Where one property differs, it is named.

All figures come from one development machine that ran other work during the measurements, so whole-update times
are noisy; the comparisons are profiles of one function group (inclusive ms per update) or calls of one routine,
with the former and the current modules interleaved. The former modules are frozen copies swapped in through a
Node resolve hook, or a snapshot tree that differs only in the changed files. Recurring measurements: the *Node
cat-pair run* (the saved test cats, a male B+W Shorthair and a female Calico, 300 updates, profiled); the *Node
scene bench* (the saved test male cat in one room); browser sessions of the served page in headless Edge. The
differential harnesses are not tracked unless a test file is named. Each change left the whole-game gates
unchanged; their values are in
[the gates of every change](update-cost-scenes-and-weather.md#the-gates-of-every-change), and the tracked checks
are in [checks of the update-cost passes](../testing/performance-update-passes.md). The two profiles that ranked
these parts are in [every room profiled](profiling.md#every-room-profiled-twice).

## The pose cache (GetCartesianCoordinates)

GetCartesianCoordinates `4564b0` (`native-cartesian-pose-cache.js` and the heap composition in
`native-heap-frame-geometry.js`). With the cat pair the cache is asked for a pose about 40 times an update. About
10 of those miss, and a miss runs every stage over about 92 balls. The raw-byte loops of the stages are described
in [pose geometry on raw bytes](update-cost-records-and-memory.md#pose-geometry-on-raw-bytes).

The first profile of the logic update listed `retained()` in `native-heap-frame-geometry.js` at about 14 ms per
update in the Snow Scene. Changes to the shared storage layer removed that cost (about 0.06 ms per update). What was
left was mostly inside the stages of a cache miss; the cache's and the composition's own code cost, together with
DoPhysics' own code, about 5 ms per update in the profiled two-cat run (about 3% of an update).

### Pose states, the cache lookup and heap composition

- **Pose states and frames** (`createNativeCartesianPoseState`, `createNativeCartesianPoseFrame`, execution
  states). Each object gets the same own, enumerable `field…` accessors, in the same order. The accessor functions
  are shared: one set for states and one for frames. They read the DWORDs the object was made with, which are kept
  under a non-enumerable symbol. With a new closure pair for every field (77 for each state), every object after
  the first was a dictionary-mode object. All states share one map and are defined with one
  `Object.defineProperties`. Ballz drawing makes a new state on every draw, so this is the change that matters for
  creation cost.
- **Cache lookup.** The callback is looked up once per call instead of twice. The module-level helpers (`call`,
  `stateWords`, `slot`) are not three closures made per cache instance. The state check tests the
  `Uint32Array`/length condition before the WeakSet. The warm hit still reads the slot again after the `+7b28`
  store and again after the rectangle writes, as a unit test requires.
- **Heap composition.** The per-ball DWORD/DWORD/WORD copy is one `Uint8Array.set` of the same 10-byte records when
  both ranges are in bounds and do not overlap; otherwise the original loop runs. The narrowed state for the pose
  stages (+50 byte, +68/+6c signed WORDs) uses shared descriptors over the state's byte view; other byte views keep
  the DataView construction. getFrameGeometryPose returns a small class instance whose `points` and
  `bounds.left`/`top` read the cached frame live, instead of a getter object literal. The `scoped` callback proxy
  binds each world function once (a WeakMap from function to bound function) instead of on every lookup.

**Verification** (these changes and those of [DoPhysics](#alpo-physics-dophysics), measured together).

- Unit differential: 3,000 state/frame cases (keys, JSON, every field read, writes of out-of-range and non-integer
  values, through `Object.create` children and forwarding proxies), 300 execution-state cases, and 3,000 random
  hit/miss sequences of `get` on mock nodes with failing callbacks. Returns, call logs, bytes and failure messages
  were identical.
- Scene bench, 100 updates, former against current: per-update frame hashes, RNG and final actor STATE were
  identical in the Back Yard, Snow Scene and Family Room, with Fast weather off and on.
- Two-cat run, 300 updates, and virtual-time start-up at 60 updates: the gate values, with identical per-update
  hashes.

**Timing.** Two-cat run, three interleaved pairs. CPU time the changed code spends itself or charges to the storage
layer, in ms per update:

- heap frame geometry: 1.27 → 0.98;
- DoPhysics: 2.06 → 1.81;
- pose cache: 1.68 → 1.75, unchanged within noise. State creation dropped from 0.39 to 0.25, and field reads rose
  from 0.16 to 0.26, because the shared getters do a keyed load where each closure used to hold its own DWORDs.

The share of this code fell from about 3.0% to 2.75% of an update. Inclusive GetCartesianCoordinates (about 7–8 ms
per update) and DoPhysics (about 4–5 ms per update) are mostly other modules' code and did not move measurably.

### The stages of a cache miss

`native-cartesian-pose-cache.js`, `native-heap-frame-geometry.js`, `native-frame-pose.js`,
`native-initial-frame-sizing.js`, `native-dynamic-ball-sizes.js`, `native-raw-frame-composition.js` and
`native-raw-frame-groups.js`. The cost was per ball: each ball built small arrays and rotation objects, read the
BallState angles through accessors and went through the rotation primitives' argument checks.

- **Rotations on scalars.** Initial sizing (`456a8f`), the frame pose head loop (DoHeadRotation `456170`) and
  added-ball offsets, and the raw difference loop of GenerateDiffFrame `455920` rotate on local integers. The
  arithmetic is that of `rotateNativeActorPoint`, `rotateHeadPoint`, `rotateNativeAddedOffset` and
  `rotateRawOffset`, written out, on the same table values: each module tabulates `nativeAngleTrig` for every angle
  from -128 through 128, which is how the primitives' own table is built, -0 included. The primitives' argument
  checks always pass on these paths: offsets are `Int32Array` cells, rotation bytes are signed bytes and coordinate
  differences fit 32 bits.
- **BallState angles read once per call.** `nativeCartesianPoseStateWords(state)` gives the DWORDs of a state made
  by `createNativeCartesianPoseState` (a WeakSet brand; such a state's field accessors are own and
  non-configurable, so they cannot be replaced). The heap wrapper passes them to the sizing and pose stages as an
  extra argument. When they are disjoint from the radii and points the loop writes, the +3c radius scale, the
  +40..+4c and +a4..+b0 rotations and the +54/+58/+5c head angles are the same on every ball and are read once. An
  angle outside -128..128 keeps the per-ball loop, which fails at the first active ball with the same message and
  earlier writes.
- **Dynamic ball sizes** (`457010`): the final 0..64 clamp reads each radius once when the radii are an
  `Int16Array` holding every active ball (the native code reads an in-range value twice; both reads see the same
  cell). When the heap pose supplies private, disjoint arrays, the added-ball
  loop reads the scale and resolves the arrays once. Each radius still reads
  earlier results in order. Unusual accessors, aliasing and invalid references
  keep the checked path and its partial writes. The [paired sizing benchmark](../../../tests/petz/benchmark-native-dynamic-ball-sizes.mjs)
  compared six alternating rounds of 1,500 poses against the previous loop.
  With 67 base balls, median time fell from 10.69 to 4.60 ms for 25 added balls
  and from 32.96 to 4.29 ms for 96. These are times per round. The [chained
  reference test](../../../tests/petz/native-pose-raw-paths.test.mjs) compares
  the resulting bytes and the failure after an invalid final reference.
- **Per-call factories.** The heap wrapper and the raw frame host keep one instance per actor of each stage factory
  they call (frame data, composition, species modifications, frame pose, sizing, dynamic sizes, bounds, the pose
  cache, frame geometry, raw offsets, leg extensions, the raw ball modifiers, and the raw frame cache, release and
  modification). Each factory only defines closures; three also test that `getRawFrameNode` is a function, which
  the raw frame host always provides. The narrowed BallState view (+50 byte, +68/+6c words) is kept per state: it
  has no own data and only the pose stages see it. The raw frame groups' callback proxies bind each world function
  once.

**Verification.**

- Seeded heap fixtures (the fixture of `tests/petz/native-pose-raw-paths.test.mjs` with full-range angles,
  coordinates and offsets): 2,400 pose/sizing/dynamic-size cases (400 with an out-of-range angle, which fail
  identically) and 3,000 difference frames with the flag on and off. Every allocation's bytes, the state words and
  the error messages are identical.
- A counting probe on the cat pair (300 updates) showed the new paths taken on every miss (3,082 of 3,082 for
  sizing, head, added balls and the clamp).
- Whole game, former against current, identical per-update hashes, random draws and final actor STATE: the cat pair
  at 300 and 600 updates; the scene bench (100 updates) in the Back Yard, Snow Scene and Family Room with Fast
  weather off and on; rain forced in the Back Yard (20 weather steps, then 100 updates; 382 frames, `e3c109bb`,
  5,250 draws) with Fast weather on and off; virtual-time start-up at 60 updates.

**Timing.** Former and current trees snapshotted at the same moment, differing only in these seven files.

- Browser (headless Edge, Fast weather on, 60 FPS, six pet rooms, 20 settle and 40 measured updates each with a CPU
  profile; one session per configuration, former then current). Inclusive ms per update:

  | | GetCartesianCoordinates | PopScript | update mean |
  |---|---|---|---|
  | main, cat pair | 3.18 → 1.90 | 7.86 → 6.00 | 32.2 → 29.6 |
  | main, dog pair (a male and a female Scottie) | 2.10 → 1.61 | 4.54 → 4.11 | 25.3 → 23.2 |
  | worker, cat pair | 2.90 → 2.15 | 7.63 → 6.74 | 36.5 → 34.0 |
  | worker, dog pair | 3.18 → 2.21 | 7.40 → 6.18 | 34.1 → 32.4 |

  On average GetCartesianCoordinates fell by 0.9 ms per update (31%) and PopScript by 1.1 ms. Every session ran at
  19–20 updates a second; p95 moved within session noise (one session each).
- Node cat-pair run, two interleaved pairs: PopScript 11.37 / 11.05 → 9.78 / 9.78 ms per update,
  GetCartesianCoordinates 4.48 / 4.34 → 3.07 / 3.35, frame pose 0.82 → 0.29, initial sizing 0.61 → 0.13, dynamic
  sizes 0.17 → 0.11; mean update 67.3 → 60.5 ms.

### What is left in the pose cache

The raw frame acquisition chain (the raw frame cache, group touch and lock, `acquireRawFrame`: about 1 ms per
update in Node), group reloads after LRU eviction (Modify `450b30`, about 0.3 ms), `generateDiffFrame`, frame
bounds, species modifications and the cache's own slot reads. The warm-hit slot rereads after the `+7b28` store are
kept.

[Heap frame geometry](../../../web/petz/native-heap-frame-geometry.js) shares one adapter per world, stores actor
stage bags and live pose wrappers as allocation attachments, clears canonical radii with a typed fill, and skips the
Cartesian buffer resize when a frame already holds at least the base ball count.
[Initial frame sizing](../../../web/petz/native-initial-frame-sizing.js) validates complete private buffers in
constant time without temporary byte views or shadow-getter reads, and loads scale and auxiliary words directly from
verified pose states. The [goal and simulation parity checks](../../../tests/petz/perf-goal-and-sim-lag.test.mjs)
compare canonical, narrowed and decorated paths across seeded poses.

Loading the packed BHD builds the group and heading tables used by raw-frame acquisition. On a
fresh Dog load their 13,457 entries each previously required 26,914 individual JavaScript DWORD
stores to zero the vectors before their values were assigned. The Cat BHD has 16,040 frames and
required 32,080 such stores. Two bounded byte fills now clear those words on private, unpublished
heap vectors. Published arrays and invalid ranges use the ordered checked writes. A Cat-sized
fixture leaves one group entry unassigned and four poison bytes after each vector, and verifies
that only the requested range is cleared. These counts apply to loading a header. The warm
per-update acquisition profile does not measure the cost of loading it.

Difference-frame composition now limits the size-change output scan to the lowest and highest
trailer indices touched by the three input frames when the ball count is stable. Previously it
tested every base ball. Three empty trailers need no 512-DWORD (2 KiB) accumulator or output scan,
and the special-size maps are allocated on first use. A read of the original BDT resources found
6,993 empty and 1,417 single-row trailers among 16,040 Cat frames, and 3 empty and 7,697 single-row
trailers among 13,457 Dog frames. Actual coverage depends on the three frames a pose combines.
The heap regression exercises a 67-ball composition whose changes touch balls 61 and 65, verifies
cancellation and output order against the checked path, and checks the empty allocation count.
The live-count fallback still observes the count for each ball. No isolated timing is available.

Successive nonempty compositions reuse one 2,048-byte size-delta table across actors and factories.
Each completed output clears only the interval of indices touched by its input trailers. A single-row
change clears one DWORD. Four alternating one-row poses after warm-up require zero new tables,
previously four (8,192 bytes). A nested composition acquires an independent table while the outer
pose still reads its deltas. An interrupted pose discards its partially written table.

The blend-frame coordinate loop reads X and Y together from each private packed input and
writes the two independently rounded signed results together. At 67 balls that takes 268 input
reads and 134 output stores, previously 402 and 201. The authored blend fixture checks the packed
addresses and compares the complete frame with an independent integer oracle. Shared or delegated
coordinate reads and writes retain scalar access order. Browser timing has not been measured.

The difference-frame coordinate loop reads each private input's signed X and Y as one packed DWORD.
For a 67-ball Dog frame this takes 268 input reads in place of 402. Each changed ball also needs
two reads and two stores to update its XYZ coordinates, down from three each. The original Dog
walking frames 3397 and 3398 have 65 balls with a changed position. The regression compares private
and checked output bytes for both rotation modes, including signed wraparound. Shared or decorated
views retain the ordered individual reads and stores. These are operation counts, with no timing
measurement for the packed loop.

## Alpo physics (DoPhysics)

Alpo::DoPhysics `4a9ac0` (`native-alpo-physics.js`). The physics Area module (`native-alpo-physics-area.js`) is not
covered here.

- **DoPhysics.** Rectangle copies, the collision reset, the mount clear and the mounted-rectangle and
  moved-rectangle compares spell `field0/4/8/c` out literally, in the original order. The +18c adjective read
  spells out the adjectives physics uses (0, 10, 21, 22, 26). The Case reference adds its pointer slots without a
  per-call array. The world callback is looked up once.
- **Collision collection under [Fast weather](../world/weather.md).** The candidate skip is `collisionless`, not
  only `parked`: a weather particle, parked or falling, whose adjective 0 is 4 or 5. Checked against the loop: the
  particle's step reads +1b4 (IsInFront mode 0: two `+3b94` reads, and the particle tables are Alpo, so there is no
  cast), +27c (the `+3bd0` double) and +18c(0). With adjective 4 or 5 it links a Case reference to `66ab54`, finds
  that it does not select the particle, unlinks it and continues. Every path ends in `continue`, so the particle
  never adds to the collision rectangle. With Fast weather off the query gets `null`. With rain forced on in the
  Back Yard (20 weather steps, then 100 updates), the skip left out 12,405 falling particle candidates as well as
  the parked ones; frames (382, `e3c109bb`), RNG (5,250 draws) and STATE were identical to the former code with
  Fast weather on and with it off.
- **Candidate dispatch.** Physics candidate dispatch reuses positive recognition of frozen canonical Alpo table
  identities and guarded actor RECT projections. The actor table, scene index, speed, properties and rectangle
  bytes remain live; explicit virtual overrides retain priority. A rectangle with custom property aliases or
  scalar fields that became pointer slots falls back to a fresh projection, and shared-memory lifetime and owner checks remain
  active. The physics tests cover canonical and forged tables, changing indices, captured RTTI order, overrides,
  mutable rectangles, decorated views and released storage; checks of the original bodies and tables tie the port to the routines.
  Alternating same-process microbenchmarks show reduced dispatch and projection overhead with identical result
  checksums. Those measurements do not establish a 20 FPS gameplay rate.

The verification and timing of the first two items (DoPhysics 2.06 → 1.81 ms per update of its own code) are with
[the pose cache's](#pose-states-the-cache-lookup-and-heap-composition), which was measured in the same comparison.

**What is left.** DoPhysics' time is in the scene candidate query, the Case reference link and unlink
(`caseReference`/`links.destroy`, about 0.5 ms per update), the `gravity` option read on every physics call, and
the actor-storage accessors behind `child` dispatch. Skipping the Case reference for candidates that cannot be the
Case was not done. Each link registers pointer tokens on the per-call stack storage, so leaving it out would change
token numbering and stack contents, and it could not be shown to be exact. The candidate query itself is in
[scene candidate walks](update-cost-scenes-and-weather.md#scene-candidate-walks).

## PopScript: the pet frame update

PopScript `4826c0` and the modules it reaches directly: `native-frame-update.js`, `native-frame-geometry.js`
(MoveFrameRect, MoveFrameRectBall, GetBallPoint, MakeFocusRect), `native-frame-constraints.js` (ConstrainRect
`485e20`, Contact `4861d0`), `native-fudger-pass.js` (UpdateFudgers `485960`), `native-fudger-step.js`
(InternalUpdate `46a4a0` and its mode bodies), `native-gaze-targets.js` and `native-alpo-draw-point.js`
(SetDrawRect `4a8040`, SetDrawPt `4a80a0`, Clip `4a83a0`). PopScript was 9–29% of an update with two pets in the
[first profile](profiling.md#every-room-profiled-twice).

**What cost the time.** Record fields read through one shared computed-name site (see
[computed property names](update-cost-longest-updates.md#token-maps-copy-eligibility-and-computed-property-names)).
Helpers such as `read(name) => state[name]`, `field(state, offset)` (which also formatted
`field${offset.toString(16)}` on every read) and `signed(s, key) => s[key]` give one property site for dozens of
names over records with long prototype chains, so the site is megamorphic and each read can miss the property
caches. In the pet profile these helper sites themselves, not the record accessors behind them, held most of the
self time. Besides that: a new Fudger step (with its own `DataView` and `ArrayBuffer`) for every InternalUpdate
call, a new `defineProperty` rectangle facade for every SetDrawRect, and per-call arrays for slot tests
(`[...].includes(slot)`).

**Changes.**

- Literal property names at each site. The helpers check a value that has already been read
  (`signed(s.field20, "field20")`), in the same order. The Fudger pass reaches its execution destinations and Ballz
  activity cells through one literal load/store function per field. MoveFrameRect spells its `+a0`, `+40..4c`,
  `+50` and `+104..110` fields (`field3258`, `field31f8..3204`, `field30c4..30d4`, `field32bc..32c8`, and so on).
- The BallState equality test before MoveFrameRect (57 DWORDs, current `31b8` against reference `3084`) uses
  `tryEqualNativeHeapRecordDwords`, as AdvanceToNextBallState does. A record that is not plain (own or aliased
  fields, pointer slots) keeps the field-by-field comparison.
- `native-fudger-step.js`: every helper is module-level and the factory returns one bound function. The qword
  scratch is shared, which is safe because each use finishes before any record access can run other code, and both
  halves are still taken before either store. Fudger keys (`"0x<hex>"`) are formatted once per offset. For mode 1,
  Aim computes MinDiffAngle directly instead of building `initializeNativeFudgerAlignment`'s three channel copies; a
  differential test checks the result against that function on 1,985,281 pairs.
- `native-alpo-draw-point.js`: the `+140`, `+160` and `+3bb0` rectangle projections are literal accessor objects
  over the live fields: own and enumerable, `field0/4/8/c` in that order, with the same getters and setters. The
  one difference is that their properties are configurable; nothing inspects that. The breed root (every pet frame)
  is tested first in the supported-table check. That check is an OR of pure lookups, so the order cannot change its
  result.
- `native-frame-constraints.js`, `native-frame-update.js`: slot and address sets, foot and edge tables are module
  constants, and each world callback is looked up once per call.
- `native-frame-update.js`, `native-gaze-targets.js`: the Fudger controls are built on first use. Their
  construction reads and writes nothing.

**Measured** (Node cat-pair run, former and current modules interleaved in the same tree). PopScript's inclusive
time went from 37.5 to 33.7 ms per update (10%) when both runs had the same background load. The other pair,
normalised by the Ballz drawing group, gave 39.0 to 35.7 ms. The time spent in these modules' own code and the
record accessors they call directly fell from 6.6 to 3.8 ms per update. UpdateFudgers fell from 2.8 to 1.1 ms per
update. MoveFrameRect fell from 8.8 to 7.9 ms; the rest of it is GetCartesianCoordinates `4564b0`.

**Verification.**

- With the former modules swapped in, the cat pair (300 updates) and the scene bench (100 updates, Back Yard, Snow
  Scene, Family Room) give identical per-update frame, random-draw and random-value hashes and identical final
  actor bytes.
- Side-by-side differentials on heap-backed pet actors and plain records: InternalUpdate, 32,320 cases;
  UpdateFudgers, 600 passes with callback logs; MoveFrameRect, MoveFrameRectBall and MakeFocusRectBall, 3,000
  cases; SetDrawRect and SetDrawPt, 3,000 cases.

**What was left in PopScript.** About 30 ms per update in the same profile, all in other modules:
GetCartesianCoordinates through MoveFrameRect and GetBallPoint, about 12 ms; PlayFootstep `4b0530` from Contact,
about 9 ms; the stack command core, StepCommands, about 5 ms; the gaze virtuals' pose lookups, about 3 ms. The
first three are the other sections of this page.

## The idle Mouse's update

The native update sequence below is preserved. The four trait calls now share one biorhythm service,
and idle ticks set up the candidate-query adapter only when the counter triggers a choice. The
Mouse update (`4cb850`, `native-mouse-update.js`; the routine is described in
[the Mouse](../world/mouse.md#family-room-mouse-update)) runs for every MouseSprite of the room on every update.
Every world has five: two Mice and three Cockroaches. One update, with the Mouse in its idle state (embedded state
1, `52ad70`, `native-mouse-idle-state.js`):

1. the Alpo update;
2. unless leaving or gone (states 6, 7): a Case SpriteRef in the update's 40-byte frame, the Mouse's point and the
   Case's rectangle, to learn whether it is inside the Case;
3. the four biorhythm traits' update virtual;
4. both state machines. The idle state takes a 0x78-byte frame, counts `+3d68` up to 100 and then makes its choice
   (an allocation, an adjective predicate, a scene query, several draws), and on every update pops a script frame
   (PopScript `4826c0`, `native-frame-update.js`) and sets its draw point from its target's;
5. the shift-sprite update and the sliders.

The script pop is the cost. It is the whole frame update of a Ballz sprite: the stack commands, the next frame's
pose, the move of the draw rectangle, the constraint and contact tests, and the publication of the rectangle. Each
of these writes fields the next update reads (the frame counters, `+1d0`/`+1d4`, the rectangle, the BallState),
also while the Mouse is not on screen. No part of it can be left out with the same bytes afterwards, and making it
cheaper is the [PopScript work](#popscript-the-pet-frame-update) of every Ballz sprite, not something particular
to the Mouse.

**Measured.** In the seeded two-cat session of the
[update session fingerprint](../testing/performance.md#update-session-fingerprint) (Node, 600 timed updates, two
runs), one update of one of the two start-up Mice took 0.80 to 0.81 ms in the frame phase in state 1
(the idle state) and 1.16 to 1.19 ms in state 2. A browser profile gave 1.8 ms per update for the
Family Room's idle mouse ([where an update's time goes](update-cost-case.md#where-an-updates-time-goes)).

What the update builds again on every call and could keep is listed in
[candidates not built](profiling.md#closures-built-on-every-mouse-update).

## The glue between the recovered bodies

[Pet updates](../../../web/petz/native-pet-update.js) delegate directly to
the built-in generators. An overridden task or synchronous handler still
goes through the continuation resolver on each call. In a dispatch-only
comparison, 3,500 repetitions of the eleven call sites with empty handlers
took a median of 15.5 ms before and 5.5 ms after. Reversing the starting
order gave 24.5 and 8.6 ms. Real handlers do considerably more work.
The [update tests](../../../tests/petz/native-pet-update.test.mjs) cover
suspension, resumption, failure and the order of events.

The glue every pet update goes through: the stack command core (`native-stack-playback.js`, the PopScript command
loop entered at `48272f` and left at `484a86`), the breed dispatch's host services (`native-breed-dispatch.js`),
the shared world routing (`native-shared-world-routing.js`), CaseZSort `51d9d0` and its foot selector
(`native-pet-case-z-sort.js`), the petting contact model-ball map (`native-petting-contact.js`, MapFromUBall
`57d6d0`) and scene membership (`native-scene-membership.js`, Add `4c1fd0`).

**What cost the time.** Work rebuilt on every call:

- the stack command core built about a dozen closures, and a Fudger controls object with its own `DataView`, for
  every StepCommands call; read every field through `read(name) => state[name]`; and looked each world callback up
  as many as seven times per call (`world?.[name]` in each fallback test, then `typeof`, then the call). In the
  live game the breed modules' world is the routing's scoped `Proxy`, so each of those lookups was a proxy trap
  (about 80–100 ns each against 25 ns for a plain read, measured on Node 20);
- the breed dispatch built a `defineProperty` facade for every getFrameUpdateDrawRect (`+28`) and
  publishFrameUpdateRect (`+2c`) call, and a new set of frame update virtuals for every UpdateFrame and
  InternalUpdate call (the routing did the same);
- CaseZSort built an `Object.defineProperties` RECT facade for every `+28` call and a whole petting contact factory
  (with its reference-link helpers) for every `+e8` foot lookup;
- scene membership built a three-`defineProperty` vector facade for every Add.

**Changes.**

- `native-stack-playback.js`: the helpers are module-level and take the actor; fields are spelled at their sites
  (`integer(state.field3030, "field3030")`); `nativeRuntimeMemoryFor(actor)` is read once per step (a value's heap
  never changes once located); each world callback is read once per call; the Fudger controls are built only when
  the lookAtUser correction runs (building them reads and writes nothing); opcode list tests use Sets over the
  frozen lists, built on the first step because those modules import this one.
  `stepNativeStackCommands(actor, world, context)` is
  `createNativeStackCommandStep(actor, world).stepCommands(context)` without the step object; the breed dispatch
  calls it.
- `native-breed-dispatch.js`: the `+28` RECT is a literal accessor object (own, enumerable, left/top/right/bottom
  order, the same live reads and checked stores; only `configurable` differs), and `+2c`'s source is a literal
  getter object over `context.drawRect` (SetDrawRect reads each field once, live, between its stores). One frame
  update virtuals instance serves every call: building it reads nothing and each call reads the world itself.
- `native-shared-world-routing.js`: the same single frame update virtuals instance; the Family Room toy Host kind
  is looked up once per dispatch (a registry lookup) and tested against a module Set.
- `native-pet-case-z-sort.js`: the `+28` RECTs are literal getter objects (read only by their callers); `+e8` calls
  `nativePettingModelBall(actor, world, ball)`, the contact factory's getModelBall without the factory; table and
  slot tests use a Set and direct compares.
- `native-petting-contact.js`: `nativePettingModelBall` is exported; the factory's getModelBall uses it. Species is
  still read through `getAdjValue(actor, 1)` on every mapping.
- `native-scene-membership.js`: the scene's `+110` vector is a literal accessor object.

**Measured** (Node cat-pair run, former and current modules in the same tree, back to back, only update-loop
samples). The time charged to these six modules' own code and the record accessors they call directly went from
5.0 to 4.65 ms per update (of about 97 ms busy). The gains are where the facades and factories were: CaseZSort's
`+28`/`+e8` dispatch 0.30 to 0.23 ms, the `+28` RECT getters 0.07 ms to none, and the stack command factory and its
Fudger controls 0.05 ms to none. Inclusive times are unchanged within noise: StepCommands 2.0 ms, CaseZSort 4.5 ms,
both almost all in their callees.

**Verification.**

- Cat pair (300 updates) and scene bench (100 updates, Fast weather off: Back Yard, Snow Scene, Family Room),
  former against current: identical per-update frame, RNG-draw and RNG-value hashes, frequency table and final
  actor bytes.
- A differential of 40,000 seeded plain-record command stacks through the former and current command core (all
  world feature flags, missing callbacks, out-of-range bytes, bounded-progress failures), through both the step
  object and `stepNativeStackCommands`: identical returns, failure messages, callback logs and final actor, stack,
  Fudger and context state (24,399 returned, 15,601 failed).

**What is left.** The glue is not where the pet update's time goes:

- the "about 5 ms" stack command core is its callees: MoveFrameRect and MoveFrameRectBall through the heap frame
  geometry services (1.3 ms) and the secondary stacks (0.8 ms). The core's own code is about 0.2 ms;
- CaseZSort's 4.5 ms is the foot selector's ball points (frame constraints `+ec`/`+f8`, 1.9 ms), the Case geometry
  update (0.7 ms) and the Case position test (0.5 ms);
- the shared routing's scoped world `Proxy` (the breed modules' world) costs about 0.6 ms per update in its get
  trap alone. It cannot simply be dropped: its identity separates per-world caches (for example the frame
  reference's heap worlds) from the plain world's, so removing it is a behaviour change that needs its own
  analysis;
- scene membership's ordinals walk (CollectOrdinals `4cda10`) is the original O(actors) walk on every move: about
  1.1 ms per update with two pets in the Family Room.

## Footsteps and footprints

Every footstep (PlayFootstep `4b0530`, reached from Contact) plays a sound and leaves a footprint, and every
footprint is a complete Alpo actor that is built, initialized, moved into the scene and later destroyed. The first
profile put footsteps and footprints at up to 16% of an update with two pets; the second at about 4.2 ms an update.

The [scalar write guard](../../../web/petz/native-actor-storage.js) checks the live pointer bitmap
when validating each motion record. A [regression](../../../tests/petz/native-record-scalars-fast.test.mjs)
covers pointer slots added and removed after construction, overridden membership checks and
rejection before the first write. A focused Node comparison used all 59 records of one Alpo
and the initial values from [script sprite construction](../../../web/petz/native-script-sprite-construction.js).
Each round wrote the records 400 times and compared all actor bytes. After four warmup rounds,
14 timed rounds covered 330,400 record writes per path. Alternating the order each round,
thread CPU time fell from 1,796 to 1,298 ms in one run and from 1,989 to 1,824 ms with the
starting order reversed. This measures initialization alone. It does not establish a change
in game throughput.

Footprint initialization now calls the same texture bitmap constructor as the filmstrip loader directly.
This avoids constructing the loading facade and its five component services solely to construct the
bitmap. The subsequent load retains its own services and still observes the current footprint load hook.
The regression checks the published 0x150-byte allocation, native vtable, resource path and subsequent
filmstrip paint. Footprint sprites dispatch their paint directly to the shared Alpo draw routine.
The 4.2 ms figure covers the complete footstep and footprint path. This change has no separate timing.

Each footprint runs GetUniqueID (`4ac930`) twice. The first call is the footstep's own `GetUniqueID(4000)`. The
second is FootSprite initialization (`4e8220`) building its LoadInfo (`4c8f70`), which maps the ID through the same
routine (the world's `mapNativeLoadInfoId`). Each call snapshots the actor registry: 351 actors in the Back Yard,
320 of them weather particles. It reads each actor's table (`+0`) and unavailable byte (`+1c8`), copies the
available pointers into a new vector, then scans each snapshot actor's WORD ID (`+3694`).

AlpoSprite construction initializes four identifier buffers of 256, 256, 260 and 256 bytes.
Ordinary heap byte views now receive four bounded fills for the 1,028 bytes previously cleared
with individual JavaScript stores. The constructor also addresses the fixed fields directly, removing
six temporary arrays of offsets and lengths per construction. The test places sentinel bytes after
all four views and checks that a throwing array setter retains the exact completed prefix.
The footprint build profile includes this constructor; no separate timing is available for the clears.

Each footprint also copies the JavaScript name `Foot` into three LoadInfo fields.
The string copy validates the ANSI prefix and destination size, then writes bytes and a terminator
directly into the field. This removes three temporary encoded byte arrays, six DataViews and the
character arrays previously built by the string encoder on every footprint. The third copy still
runs after ID mapping. Byte-backed sources retain the forward DWORD copy for overlapping buffers.
The profile measures LoadInfo construction within footprint initialization, with no isolated timing
for these three copies.

What the group costs, in the Node scene bench where the cat walks in the Back Yard:

- With the first slot change of the next section, 7.6 ms per update (80-update profile, loaded machine): the Alpo
  build of each footprint (`createNativeActorStorage` and AlpoSprite construction `4a6700`) about 2.0 ms;
  FootSprite initialization (`4e8220`) outside its GetUniqueID call (the LoadInfo build and the record accessors)
  about 1.9 ms, and its construction about 1.0 ms; the sound played on every footstep (`0x12c`, the sound-list
  read, the audio proxy; see [sound playback](#sound-playback)) about 1.5 ms; both GetUniqueID calls together about
  0.4 ms, where the record field accessors for `+0`, `+1c8` and `+3694` are the largest part; moving the footprint
  into the scene about 0.3 ms.
- In a later profile, before the registry removal and event delivery changes, about 7 ms: the two GetUniqueID calls
  about 0.45 ms each; destruction 1.9 ms (the event
  delivery of `4cefd0` 1.26, of which its two registry enumerations are 0.61, the pet event insertion 0.47 and
  reading its snapshot through a `pointerWords` array built for every new vector 0.16; the registry removal 0.41);
  the build 1.4 ms, of which ScriptSprite construction (`47bb50`) is 0.77 and the actor storage projection 0.31,
  with AlpoSprite construction's own code about 0.1.

### Short filmstrip queues

A footprint can disappear after using only a few words of its 256-word queue.
[Named playback](../../../web/petz/native-filmstrip-playback.js) reads and writes
those words through the same signed DWORD accessors as the public Array.
[Stack storage](../../../web/petz/native-stack-storage.js) binds the view on
first use and installs its indexed properties only when the Array is exposed.
A custom binder still sees the complete Array immediately. Playback reloads
the backing pointer on each operation, including after a queue replacement.

A focused comparison timed 225 stack lifetimes per round, with ten rounds
in each order. Median time for a single frame fell from 46–49 to 18–19 ms.
For eight frames it fell from 50 to 23–26 ms. Reading the public Array on
every three-frame sequence cost 45–47 ms against 43–44 ms before. These
measurements cover construction, selection, playback and destruction.
They do not measure an entire game update. The [queue tests](../../../tests/petz/native-filmstrip-stack.test.mjs)
check the first public read, replacement, disposal and custom binding.

### Initializing footprint movement records

Each ScriptSprite initializes 59 Fudgers. The
[constructor](../../../web/petz/native-script-sprite-construction.js)
keeps the ordered offsets and values for all 44 stores. The
[storage helper](../../../web/petz/native-actor-storage.js) uses the general
scalar writer until it has installed the accessors. On subsequent records
of the same layout it can skip parsing field names and checking widths.
It still checks the prototype, shadowing, pointer slots and allocation
lifetime. The [scalar tests](../../../tests/petz/native-record-scalars-fast.test.mjs)
cover late overrides, promoted pointers and the untouched padding next to
byte fields.

Two runs alternated the order of the original and specialized paths.
For 6,000 groups of 59 records with alias checks, thread CPU time fell
from 1,970 to 1,234 ms and from 1,717 to 1,486 ms. For 800 complete
footprint constructions per path after warmup, the corresponding totals
were 1,065 versus 919 ms and 1,013 versus 893 ms. The last actor in
each paired batch had identical bytes. These measurements exclude
filmstrip loading, admission, drawing and destruction.

Once the constructor has installed its field accessors, an unmodified actor
can initialize all 59 records in one copy. The template takes each row's
two untouched words and the high bytes of its four byte fields from the
live allocation. A replaced row, setter, execution alias, or pointer slot
requires the ordered loop. The [footprint tests](../../../tests/petz/native-footprint.test.mjs)
check different padding in each row and the writes visible to a late
getter or setter.

For batches of 20 complete footprints the median times on cleared memory
fell from 21.92 to 15.21 ms and from 20.75 to 14.53 ms with the order
reversed. On prefilled allocations they fell from 20.54 to 19.22 ms and
from 19.60 to 18.40 ms. Each comparison used 16 measured pairs and
checked every actor byte. This measures construction alone.

### GetUniqueID slots

With an empty reserved-ID registry, a snapshot of N actors can occupy at most N consecutive WORD IDs.
The allocator reads IDs once in registry order and records occupied offsets from the starting ID within
that range. A collision then requires checking consecutive bits up to the first gap. The walking-cat
profile's 351 actors previously required a 351-slot JS ID array for each call and a full array scan
for each repeat pass. The occupancy index uses at most eleven DWORDs (44 bytes of element storage)
for that registry. Up to 32 actors use a scalar mask, and a disjoint ID range needs no typed array.
Populated reserved-ID registries retain their ordered repeat scans because their entries can change
between passes. These counts describe auxiliary storage and scan work. Frame-time impact is unmeasured.

Direct heap snapshots perform their own zero and copy operations. The allocator now constructs script
storage helpers only when a nonempty snapshot grows through the array-backed fallback. This removes
one bindings object and the eight-method script storage interface from each direct-heap allocator
construction. The array-backed growth fixture observes the zero and pointer-copy writes and an ID
getter changing the next actor's ID.

`native-alpo-id-allocation.js`. Per call, the registry's pointer array (`pointerWords` of the Oberon `+4c` vector)
was read through its per-index accessors, and each snapshot write and read went through `pointerWordCount` and the
checked `readPointer`. Registry slots and snapshot slots are read through `nativeRuntimePointerSlots` when the
storage is a live base allocation, or when it is the heap's own `pointerWords` array over one. That array's index
accessors are non-configurable and read the heap's `readPointer(storage, i * 4)`, so once it is confirmed to be the
heap's cached array, its reads are the slots' reads. Anything else takes the former path. Pointer stores still go
through `writePointer` (zero, then the value, as `4c9720` does). Pointer tokens and temporary-reference holds are
therefore unchanged.

The slots are kept while no code that could change them has run: until a callback, an allocation or a registry
getter, which already clear the snapshot's cached count and array. (At first each read got the slots again, up to
four times for every actor.) When no reserve ran since the source slot was captured, the stored value is read
through those slots directly. The ID scan reads the snapshot's slots, obtained once before the scan, which only
reads record fields. The weather-particle test, two identity compares, is first in the unavailable predicate's
disjunction; every term is total and reads only registries, so the result is the same. The world's unavailable
callback is still looked up for every actor (a test counts those reads).

`tests/petz/native-footstep-fast.test.mjs` compares the former module with the current one over 2,000 seeded cases;
what the cases cover is in
[footstep pass checks](../testing/performance-update-passes.md#update-cost-footstep-pass-checks). The Node scene
bench (Back Yard, 80 updates, Fast weather on) on two snapshot trees that differ only in this module gives the same
per-update frame hashes, draws, random-draw hash and live-actor state hash (103 frames, `2956d1f2`, 527 draws, state
`6141c1f`).

**Timing of the slot change.** On the settled Back Yard world, with former and current calls alternating in one
process, GetUniqueID took 1.37 ms per call before and 0.95 ms after (400 calls each; another run under heavier load
gave 3.46 and 2.65 ms). The bench makes 96 calls in 80 updates, 1.2 per update, so with one pet out the saving is
about 0.5 ms per update, from about 1.6 ms to 1.1 ms. With two pets out there are more footprints and the saving
grows with them. Whole-update timings on the overloaded machine were too noisy to show it.

### Registry removal, event delivery and the kept slots

The footprint destruction profile attributed 1.26 ms per update to event delivery. Each notification
uses world frame output to construct and retire its two predicates, while its own candidate query
enumerates the registry. World frame output now creates the scene traversal proxy, seven-method
membership interface and its reference-link service on first traversal or screening. This removes
one of each per destruction notification. The focused check counts zero traversal proxies during two
predicate lifetimes, then one across two screenings with different live callbacks. The timing above
covers the whole event delivery routine.

Pet event insertion accounted for 0.47 ms per update in the same profile. Inserting an event makes
six temporary sprite references. Projecting the four pointer fields now walks their DWORD offsets
without constructing a four-element array for each reference. Retiring a reference shifts the
remaining entries in the cleanup list in place, eliminating six discarded single-element splice
results on success. The event-11 fixture observes both target references at dispatch and an empty
reference ring and stack after return. This change has no separate timing.

- **Registry removal** (`4a6bf0`, `native-alpo-destruction.js`): for each index the removal read Oberon's `+4c`
  vector through `pointerWords(raw)[i]`, after looking up the heap and the array again. When the vector is a live
  base allocation of a heap whose byte and pointer methods are its own (`nativeRuntimePointerSlots`), the slot is
  read as `readPointer(raw, i * 4)` below the slot count and as `undefined` past it, which is what that array's
  index accessors return. The count and the vector are still read from Oberon at each index, and the comparison
  (`samePointer`, by pointer token) is unchanged.
- **Event delivery** (`4cefd0`): the snapshot vector is read the same way. Each new vector used to build a
  `pointerWords` array of accessors.
- **GetUniqueID's kept slots**: the second paragraph of [GetUniqueID slots](#getuniqueid-slots).

Every callback, allocation, free and pointer store happens in the same order, with the same values.

**Not changed** (other files): ScriptSprite construction and the actor storage projection (most of the build), the
registry enumerations of `4cefd0` (`native-scene-candidate-query.js`) and the pet event insertion, the third
registry scan in Alpo initialization (`ensureUniqueId`), the Filmstrip load and selection, and the record field
getters, which are the largest part of a GetUniqueID call.

**Verification.** `tests/petz/native-footprint-w3-fast.test.mjs` runs the former modules and the current ones on
identical fresh heaps (see
[footprint pass checks](../testing/performance-update-passes.md#update-cost-footprint-pass-checks)): 3,000 seeded
registry removals (base allocation, `pointerWords` array, odd-length or freed storage, plain array, replaced
`readPointer`; Oberon storage or a plain manager; the actor, its raw allocation, another actor, null, an unbound
object and another heap's actor in the rows; counts past the slots), 1,500 seeded event deliveries (base or
plain-array registry, replaced `readPointer`, a delivery that replaces the registry), and 4,000 seeded GetUniqueID
cases (the generator of the slot test, with a second and third call on the same allocation after the callback
appears). Deliberate mutations (reading past the slot count, keeping the source slots across a reserve, keeping the
slots across a callback) are caught. The Node scene bench (Back Yard, 80 updates, Fast weather on) on two snapshot
trees that differ only in these two modules gives the same per-update frame hashes, draws, random-draw hash, live
state and masked state in all four interleaved runs (103 frames, `2956d1f2`, 527 draws, state `6141c1f`, masked
`90c14bab`).

**Timing.** Inclusive ms per update, former → current, from CPU profiles of interleaved runs on the two snapshot
trees:

| | Node, one cat, Back Yard (2+2 runs) | Browser main, cat and dog pairs (3+3 sessions, 3 rooms) | Browser worker, cat pair (1+1) |
|---|---|---|---|
| PlayFootstep and its footprint (`4b0530`) | 5.21 → 4.52 | 3.27 → 3.02 | 4.35 → 4.24 |
| Footprint destruction | 1.65 → 1.40 | 1.36 → 1.12 | 1.60 → 1.46 |
| of it, registry removal | 0.35 → 0.21 | 0.32 → 0.17 | 0.31 → 0.22 |
| of it, snapshot reads (`at`) | 0.16 → 0.00 | 0.03 → 0.00 | 0.04 → 0.00 |
| LoadInfo's GetUniqueID (`mapNativeLoadInfoId`) | 0.45 → 0.29 | 0.25 → 0.19 | 0.35 → 0.23 |
| Footprints in total | 6.9 → 5.9 | 4.6 → 4.1 | 6.0 → 5.7 |

GetUniqueID alone on the settled Back Yard world, former and current calls alternating: 2.30 → 1.92 and 1.87 →
1.60 ms per call in two runs of 300 calls each (the machine was loaded; same results and heap diagnostics). The
rates did not move outside the noise: with two pets every measured room ran at 18–20 updates a second on both trees
(the Snow Scene's p95 varied from 33 to 212 ms between sessions on either tree). The saving is about 0.5 ms an
update with two pets in the main runtime, short of the 1.5–2 ms estimated from the profile: most of the footprint
cost is in code outside these files (see **Not changed**).

## Sound playback

Sound playback (`48c040`) was up to 13% of an update when pets make sounds. Each play looks its name up with
XSound::GetSoundName `48c950`, which rewinds the sound list and calls XMemory `fgets` (`491590`) for the header and
every line up to the id: on average about 300 lines of the original 623-name breed lists. The port's `fgets` read
and wrote the XMemory cursor (`+14`) through the native storage accessors three times per byte, each accessor
checking the heap and the bytes, and made a byte-string for every line. The ADPCM decoder made a DataView per block
and an array per input byte; `ready()` read the AudioContext state twice per play through the sound-output and
background-mute wrappers, which also made a fresh `bind()` for every method read.

**Changes.** The same bytes, return values, failures and callbacks.

- `native-memory-lines.js` (`fgets` `491590`): when the XMemory is the heap's own native storage
  (`nativeMemoryStorage`, the heap's own byte and pointer methods, not freed) and neither the source nor the output
  bytes include the record's `+14` DWORD, the line loop keeps the cursor in a local and stores `+14` once, also
  before any failure. Other receivers (plain records, replaced heap methods, overlapping views) keep the per-byte
  loop.
- `native-memory-storage.js`: exports `nativeMemoryStorageInstalled`; the accessors are unchanged.
- `native-sound-names.js` (`48c950`): with the actual `fgets` (no `readSoundListLine` override has been handed the
  buffer), the line byte-string is made once, from the last line read, instead of per line.
- `browser-acm-platform.js`: IMA and Microsoft ADPCM decode read and write the bytes directly (no DataView per
  block, no array per byte); every sample is clamped to int16 or read as one, so the PCM bytes are the DataView
  ones. A write past the output still throws the DataView RangeError.
- `browser-audio-platform.js`: `ready()` reads `state` once. A page AudioContext changes state only between tasks;
  in the worker this is one page call (or shared-word read) per play instead of two.
- `browser-sound-options.js`: both context wrappers keep the bound copy of a context method per name while the
  property holds the same function. A replaced method is bound afresh. Methods stay bound to the real context, and
  `destination` is still each wrapper's own gain stage.

**Result.** Node scene bench (Fast weather on, 60 updates, former and current modules run back to back): inclusive
sound playback went from 16.7 to 4.6 ms an update in the Snow Scene and from 6.5 to 3.1 ms in the Family Room. Self
time in the six changed files went from 8.0 to 1.6 ms (Snow Scene) and from 2.2 to 0.7 ms (Family Room). The
machine was loaded, so the shares are the steadier figure: 3.2% to 2.1% of the sampled update in the Snow Scene. On
its own, over the original Alley Cat list (623 names, mean id 311, real heap XMemory), one GetSoundName went from
6.5 ms to 0.7–0.9 ms. A whole ADPCM conversion went from 0.66–0.73 ms to 0.59–0.66 ms per sound (6.7 KiB mean): V8
already removed most of the per-byte arrays. Per-update frame hashes, random draws and the live-actor state hash
are identical with the former and current modules. See
[the checks](../testing/performance-update-passes.md#update-cost-sound-playback-pass-checks).

Not done: caching decoded PCM per sound. Proving a cached copy equal needs the input bytes compared, which costs
about as much as the decode does. The worker's page calls per play are in
[worker sound](update-cost-longest-updates.md#worker-sound).

## Smaller savings in the pet update

### First lookup of a neutral transition

[Action transitions](../../../web/petz/native-action-transitions.js) read a
single signed cell from the current graph allocation. Building the stack
word view for a first lookup defined an accessor for every edge, even on
a direct transition. The lookup now reuses the live allocation's DataView
while the pointer, lifetime, alignment, range and heap methods allow it.
The checked word path still handles other storage and replaced byte readers.
The [action checks](../../../tests/petz/native-script-action-storage.test.mjs)
exercise pointer replacement, writes between reads and released storage.

A focused comparison built ten 128 by 128 matrices and read the direct
edge from 0 to 1. In both orders the median for ten first transitions
fell from 75–77 ms to under 0.1 ms. Repeating the ten transitions 8,192
times on existing matrices took 47–49 ms compared with 69–71 ms.
These figures isolate graph lookup. With ten pets the Family Room still
exceeded the 50 ms tick budget in every measured update.


Single savings in what a pet update builds, each with the count its regression measures. They are allocation and
construction counts; the frame rate of a live pig family with them has not been measured.

- **Environment update.** In the Pig environment update, the reference-link operations are constructed only when
  the original state and chance checks admit an emotion: four successive ineligible updates construct no service,
  and the following accepted emotion constructs one and delivers its token. The tests run with the original
  `Pig.dog` and include a failed chance and error clean-up.
- **One environment service per world.** Pet updates share the default environment service within a world: a
  two-world regression with nested actors and late virtual overrides counts two service constructions (ten
  before).
- **One goal dispatcher.** The breed adapter shares one goal dispatcher across ordinary and suspended calls, and
  common goals and plans skip construction of eighteen rarely used handlers: four SharpenClaws dispatches build no
  unused table (four before). A stock Pig test exercises a suspended plan and a second pet, replaces a hook and a
  registry entry while running, and observes one table for both late goals.
- **One tugging dispatcher per world.** Each world reuses the native tugging dispatcher across pet updates: four
  unheld updates across two worlds construct two dispatchers. A suspended tug can resume after another pet updates
  in the same world.
- **Nearby pets.** When a pet checks nearby pets, the default heap reads each pointer as needed: in the four-peer
  test no temporary array with four getter and setter pairs is made, and the scan still observes a peer replaced
  by an earlier callback. In the same scan, copying five live frame rectangles defines no second set of four
  getters per rectangle (20 in all); a test changes the next source edge during the copy and verifies that the new
  value reaches the destination. Injected heap readers are selected once per vector lookup.
- **Empty event passes.** [Pet update environment](../../../web/petz/native-pet-update-environment.js) caches per-world
  and per-actor helpers and returns a pre-completed task iterator when an event queue is empty and clean, avoiding
  generator construction and queue-pointer reads on idle ticks while preserving dirty GoalManager print callbacks and
  nonempty generator suspension.
