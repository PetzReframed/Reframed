# Update cost: scenes and weather

[Documentation](../../README.md) | [Performance](README.md)

Why the outdoor scenes update more slowly than the Family Room, what the weather particles cost, and the exact
changes made to the per-sprite passes, to region add, to the falling particles and to the scene candidate walks,
each with its measured effect and what is left. The outdoor scenes' main remedy is not on this page: it is the
deliberate deviation [Fast weather](../world/weather.md#fast-weather-port-addition-deliberate-deviation),
which parks idle particles. The checks are in
[checks of the update-cost passes](../testing/performance-update-passes.md).

The figures come from one development machine that was at or near full load during most of them; a single browser
session varies by 10 to 30%, so comparisons are interleaved sessions of two trees that differ only in the changed
modules, or profiles of one function group. Two Node benches recur: the *scene bench* (the saved test male cat in
one room, Fast weather on unless said, every run doing the same work) and the *rain bench* (the same cat in the
Back Yard with rain forced on: 100 updates of falling, then 60 measured, about 120 drops falling). "Exact" means the
same results and failures, the same bytes, the same random draws and the same callbacks in the same order.

## Why the outdoor scenes are slow: the weather particles

The Back Yard, Beach, Snow Scene, South Seas and the Adoption Center lag; the Family Room and Kitchen do not.

**Cause.** Each of these scenes holds the weather controller's particles, which
`moveNativeWeatherParticleToCurrent` adds to the current Area at construction: the Back Yard, Snow Scene and
Adoption Center hold 320 (256 rain `5bcc40`, 64 snow `5bcf94`), the Beach and South Seas 256 rain particles, the
Family Room none. Idle particles still take part in every per-sprite pass of an update, as in the original:

- the three Host phases (input `4a7070`, history, update `4f02b0`);
- AfterDraw (`47e770`: region retirement `48d000` and AdvanceToNextBallState);
- world actor drawing (`48f780`, one pass per pending region);
- scene order (`4c1ce0`, with a nested sort of each sprite's Host);
- the per-pet and per-toy scene candidate queries;
- Alpo physics collision candidates (`4a9ac0`, three to four physical objects per update, each enumerating the
  whole Area).

The Family Room has 85 actors; these scenes have 345–415. Nothing else is scene-specific: no sound graph,
background repaint, palette change or full-screen blit. The worker's channel wait was 0.8–1.9 ms per update in
every scene (about four synchronous page calls), and the page thread spent 15–17 ms per update in the outdoor
scenes against 9.6 ms in the Family Room.

**The Weather Effects option does not remove them.** In the original, General Options > Weather Effects (ShlGlobals
`+4f8`, "Weather Enabled") does not stop the particles from being made. Area entry (`4aefd0`) constructs the weather
controller (`4f18d0`) and its makers (`4f1980`) whenever Area byte `+9bd` or `+9bc` is set. The SnowMaker
initialization (`4f13f0`) creates and adds its particles when maker byte `+3c6d` is set and `+3c7c` (the Area's
`+9be`) is clear. None of these read `+4f8`, which only `4f1a70` (do not start weather) and `4f1b80` (stop running
weather) read. With the option off, all particles still exist in the Area and go through every per-sprite pass. The
port behaves the same.

**Measured share without pets** (browser, the served page, main runtime, two interleaved sessions per tree, machine
at 99–100% load). A measurement-only tree that creates no particles stands in for "everything else":

| Median update, ms (main runtime) | as shipped | no particles (measurement only) |
|---|---|---|
| Family Room | 29 | 28 |
| Back Yard | 130 | 22 |
| Beach | 99 | 14 |
| Snow Scene | 127 | 17 |
| South Seas | 87 | 18 |
| Adoption Center | 83 | 8 |

With no pets the particles are 80–90% of an outdoor update: each idle particle costs about 0.3 ms per update. The
worker runtime shows the same split (Back Yard 156 → 67, Snow Scene 249 → 30, Adoption Center 235 → 10 ms), with its
usual scheduling noise.

**With a pet** (Node scene bench, 100 updates, the shipped tree and the no-particle tree side by side): the Back
Yard went from a mean of 344 ms to 147 ms (median 266 → 126), and the Snow Scene from 388 ms to 145 ms (328 → 125).
The particles are about 60% of the update when a pet is present. Leaving the particles out is not an option of the
port as it stands, because it changes what is observed:

- Back Yard: 154 frames, hash `eda8c236`, 608 RNG draws, against 143 frames, `8d164397` and 592;
- Snow Scene: 525 draws against 792 (falling snow draws RNG);
- session IDs: each particle takes one `GetNewSessionID(1000)`, so later IDs shift;
- the Area's sprite list and every candidate vector lose the particles.

The Family Room and the start-up gates have no particles and are unaffected.

**Where a particle's cost goes** (Node, saved test male cat, Back Yard; inclusive shares of the whole update):

- the particle's own Host phases: 7.9%;
- its AfterDraw (region retirement and AdvanceToNextBallState): 7.0%;
- Alpo physics collision collection: 9.5%. Every particle's adjective 0 is 4 or 5, so for each particle candidate
  DoPhysics `4a9ac0` links a Case reference at frame `+180` into the Case's list and unlinks it again, which is a
  third of collection;
- scene and goal candidate queries: 13.6%;
- scene membership: 8.4%;
- scene order: 3.0%.

**In the browser** (main runtime, Back Yard, 60 updates, profiling on): an update takes 267 ms against 106 ms in the
Family Room. Shares of the Back Yard update: weather particle AfterDraw 16.3% (AdvanceToNextBallState 58% of it,
`dwordRuns` eligibility 31%, region retirement 39%), candidate queries 10.9%, scene order 9.3%, weather particle
update 8.0%, physics 7.0%, scene membership 4.9%, other publication 26%.

**The Adoption Center** publishes few frames when nothing moves (5 in 60 updates), so its lag is the update rate
(6.5–8.9 updates per second): the weather particles (18% of its update), the physics of its four starter toys over
400 candidates (23%), scene order (13%) and candidate queries (12%).

## The generic heap cost per operation

Most of a particle's cost is record access, so the generic heap layer was measured on the live Back Yard heap (Node,
loaded machine):

| Operation | Cost |
|---|---|
| execution record scalar field read | 290–390 ns |
| plain record field read | 130–250 ns |
| pointer field read | 340–530 ns |
| scalar field write | about 500 ns |
| pointer field write | 1.2–1.7 µs |
| stack frame register + release | about 3.2 µs |
| 1-byte heap allocate + free | 3–4 µs |

With the actors of a single kind (3 records), the same execution read costs about 100 ns. Most of a record access
is memory traffic over hundreds of actors, not the getter's own checks: execution records of the live actors are in
V8 dictionary mode (their per-actor alias accessors give each object its own property layout), and the state lookup
itself costs about 6–30 ns. Each stack frame and small allocation pays about 1 µs to make its ArrayBuffer exist
(`.buffer` of a fresh small `Uint8Array`): about 3,000 registrations per update, roughly 1% of a Back Yard update.

Exact changes to this layer that were examined and not taken: folding the layout into the record state;
precomputing the pointer-read alignment; caching vtable reads; pooling frame buffers, with pruning of shadowed freed
registrations; per-range memoization of the DWORD-copy eligibility. Each is at most a few percent of an update,
below the run-to-run noise on this machine, and some need invalidation hooks that JavaScript objects do not offer
(own-property additions and changes to `Object.prototype`). The record layer's own changes are in
[native record access](native-records.md).

## Per-sprite passes in the outdoor scenes

Exact changes to the passes every sprite goes through (reference copies of the former modules:
`tests/petz/*-outdoor-reference.js`):

- **Scene order** (`native-world-scene-order.js`): the pure bubble schedule stops after a pass with no swap (later
  passes would compare the same pairs again); a frozen table's descriptors are checked for accessors once; pointer
  slots are read and written through the heap's slots (`put` still reads the old slot first); a disabled Host's
  temporary vector is stored through the heap exactly as its record would store it, and the record projections are
  made only for an enabled Host.
- **AfterDraw region retirement** (`native-pet-drawing.js`): reused plain records (`nativePlainHeapRecord`) and one
  DataView per checked byte array.
- **AdvanceToNextBallState** in [frame reference](../../../web/petz/native-frame-reference.js) compares
  the animation frame and counter before checking whether the remaining 55 words allow a bulk comparison.
  The copy checks its own ranges because writing the flag at `+2d48` and reading the retained pointer at
  `+3168` can change the fields. The [comparison tests](../../../tests/petz/native-ballstate-equal-fast.test.mjs)
  cover early differences and a counter getter that changes the final word.
- **World actor drawing** (`native-world-frame-actor-drawing.js`): the state, dirty and region rectangle records are
  reused plain records; bounds, which is passed on to `+74`, is still a fresh projection.
- **Alpo input** (`native-alpo-update-phases.js`) and **the weather particle update** (`native-weather-update.js`):
  the stack records are projected only on the paths that use them (an input actor, a falling particle); the vector
  at `+0` is stored and read through the heap. The weather Host kind is compared without building lookup rows.
- **Pet history phase** (`native-pet-update-phases.js`): the sprite rectangle is a small class with getters instead
  of four defined accessors per call.
- **Alpo physics** (`native-alpo-physics.js`): rectangle entries and the `+27c` speed DataView are kept across
  physics instances, still validated on every use.

No allocation, pointer-token conversion, RNG draw or callback is added, removed or reordered.

**Measured effect.** Browser, cat pair, 60 updates per scene, three interleaved sessions per tree and runtime
(machine at 100% load):

| Median update, ms | worker before | worker after | main before | main after |
|---|---|---|---|---|
| Family Room | 129 | 113 | 79 | 60 |
| Back Yard | 353 | 328 | 246 | 209 |
| Snow Scene | 525 | 392 | 246 | 252 |
| Adoption Center | 163 | 139 | 112 | 89 |

About 10–15% less per update; the outdoor scenes still ran at 2–4 updates per second on this loaded machine, against
7–14 in the Family Room.

**Verified by** `tests/petz/native-outdoor-scenes-fast.test.mjs`, which runs each changed module and its reference
copy on twin heaps built from the same seed (own and shared buffers): results, failures, callback logs and every
allocation's bytes, pointer tokens included, must match. Of 35 deliberate mutations 26 are caught; the 9 survivors
are equivalent on reachable states (a cache that is only filled less often; a pointer slot that the first object
store adds anyway; a null store before the real pointer store; zero stores into zeroed stack bytes; range checks for
indices the callers cannot exceed; the old-slot read in `put`, which only fails for a dangling token that
enumeration would already have reached). Node scene bench (Back Yard, 100 updates): identical per-update frame
hashes (143 frames, `8d164397`), 592 RNG draws and an identical FNV of every live actor's bytes. See
[the outdoor scenes checks](../testing/performance-update-passes.md#update-cost-outdoor-scenes-checks).

**What is left.** The per-sprite cost is spread over the record accessors, `pointerToken` in vector appends (two
`writePointer`s per appended sprite, in each query twice), `register` for stack frames, the nested Host sort's
allocation and stack frame per sprite, and `dwordRuns`' per-name checks. A further cut needs cheaper generic heap
access, not scene code.

## Falling rain and snow

**Where the time goes.** With rain and snow forced on in the Back Yard (about 124 particles falling, Node scene
bench, Fast weather on), 64% of an update was publication: region add (`47b240`) 27%, the actor draws (`48f780`) 31%
(the cat's Ballz 13%, the raindrops' Draw and AfterDraw 9%); the falling particles' Host phases 6%; scene order 4%.

**Changes with Fast weather on or off** (exact speed-ups of shared code, not part of the switch):

- Region add (`native-region-add.js`): the scan reads the rectangle rows and areas as signed DWORDs through one
  DataView each and keeps the count it follows through removals; the frame's rectangle and overlap are plain numbers;
  rows are written in place and grown rows copied as bytes. The two live shell reads per contended add stay.
- The shell's scalar fields (`native-shell-construction.js`) read and write through the bytes' one cached DataView
  instead of a new one per access.

**Changes only with Fast weather on**, for falling particles (`native-weather-update.js`,
`native-weather-particle-drawing.js`, `native-world-scene-order.js`, `native-world-frame-output.js`):

- Host input (`4a7070`) is skipped for a particle with no input flag, no holder, held or carried reference and an
  empty child Host (it would only make and free its temporary vector);
- AlpoSprite::RunUpdate (`4a7670`) is the cursor read alone when the child Host is empty, there is no holder and the
  particle is not physical;
- RunAlways (`4a7500`) shifts and writes the eight-entry history on the bytes when the ring has room;
- AfterDraw (`47e770`) runs on the bytes when its two pointer copies store what is already there (`+18c` to `+1c0`
  is 0, `+190` to `+1c4` is -1), both vectors are within capacity and both ball-state reference lists are empty;
- scene order skips the nested sort of the particle's empty Host;
- the all-sprites predicate answers a particle's `+68` from its byte `+1c8`.

As with parking, the skipped temporary allocations number later pointer tokens differently; nothing else differs.
Otherwise the per-update frames, the random draws and the hash of every random value, and every live actor's bytes
match the original path.

The dormancy hooks other modules call for a weather particle (`native-weather-dormancy.js`: `unavailableByte` for
the `+68` answer, `collisionless` for physics collision collection, `hostless` for scene order's nested sort) read
its bytes through one view kept per particle: the parked entry's, or one taken at its first falling update, instead
of locating the allocation and building a view on every call. This is safe because a particle's storage is freed
only by its maker's destructor (`4f0d60`/`4f12e0` through `4f04f0`/`4f07c0`), which forgets the particle first, so
no kept view outlives its storage.

**Measured effect.** Node scene bench, Back Yard with forced rain and snow, median ms per update: 313 before (either
setting), 220 with the switch off, 140 with it on. Browser, heavy rain (and snow where the room has it) forced on,
no pets, updates per second while it falls:

| Scene | main, off | main, on | worker, on | on, before these changes (main / worker) |
|---|---|---|---|---|
| Beach | 8.3 | 15.7 | 14.6 | 6.8 / 4.2 |
| Back Yard | 6.1 | 11.5 | 11.8 | 5.8 / 6.2 |
| Snow Scene | 6.9 | 13.2 | 8.7 | 5.8 / 5.4 |
| South Seas | 9.2 | 15.3 | 14.7 | 7.0 / 5.7 |
| Adoption Center | 4.5 | 9.7 | 7.7 | 5.1 / 4.2 |

About 76–91 particles were falling at a time. The machine was loaded (the worker's idle Snow Scene ran at 12.9
updates a second, the other idle rooms at about 20).

**Verified by** `tests/petz/native-region-add-weather-fast.test.mjs`: 1,500 seeded twin runs of region add against
the former module (`tests/petz/native-region-add-weather-reference.js`), where results, failures, shell reads, every
allocation's bytes and the stack diagnostics match (4 of 5 deliberate mutations caught; the survivor, a containment
test on a top edge that a positive-area rectangle cannot reach, is equivalent).
`tests/petz/native-weather-dormancy-original.test.mjs` (rain and snow for 140 updates, the stop by Weather Effects
off, things in the air) matches off and on update by update. Node scene bench with forced weather: identical
per-update frame hashes, 6,861 draws and RNG hash, masked state equal; with the switch off the full state hash is
unchanged (`3d5410c8`). See
[the falling rain and snow checks](../testing/performance-update-passes.md#update-cost-falling-rain-and-snow-checks).

## Region add and the raindrop draws

The forced-weather profile attributed 7.3–9.1 ms per update to particles. When a falling rain or
snow particle qualifies for Fast weather, its after-draw now retires the 304 bytes of BallState in
two contiguous copies around the live reference-list pointer, replacing 76 individual 32-bit
loads and stores. Shared offset tables also eliminate nine temporary arrays per qualifying particle.
The rain/snow fixture compares the entire retired actor against the word-by-word path, including
the list pointer and state-change flag. The earlier profile gives the size of the target block.
This change has no new whole-update timing.

Rain and snow also call the same Alpo filmstrip drawing routine as toys directly. Each falling sprite
draw avoids constructing four coordinator functions and their owner object. The weather fixture
checks a nested snow draw triggered during rain drawing, including replacement of the live bitmap
hook, the selected frame, clipping arguments and transparent color 253.

**Where the time goes.** With rain forced on in the Back Yard (Node rain bench), region add (`47b240`) ran 758 times
per update: 85 into an empty region, 267 recursive merges, 7.3 rows scanned per contended add (capacity 50). It cost
7.4 ms per update, about 10 µs per call, almost all of it fixed cost per call: the 84-byte frame (provider,
registration, release), the two shell reads (`getShell` and four shell fields each), and about 21 accesses to the
region record. The renderer's three regions (`+14`, `+48`, `+7c`) are interior records, so each access repeats the
full backing check. The row scan itself was under 0.1 ms.

Region add keeps the four normalized source edges in locals and passes the computed signed area
to append. This removes one temporary rectangle per call and one area multiplication per append.
A recursive merge still passes its union as a rectangle to the next add. Applied to the observed
758 calls and 267 merges, the former 1,025 rectangle constructions become 267. The authored test
reenters publication from a source getter and checks edge read order, stored area and rows. No
new timing was taken for this change.

**Changes** (exact, with Fast weather on or off):

- Region add (`native-region-add.js`):
  - The region's fields are read only where a value can have changed. The scan's count is `+4` throughout, since
    only the in-place removal (`519180`) writes it there. The scan's row and area vectors are the ones the append
    writes, unless one of them grows: growing runs the allocator and free callbacks, so both are read again
    afterwards. A bounds field (`+1c` to `+28`) whose value stays the same is not stored again, since that store
    would write back the bytes it read.
  - The frame's rectangle and overlap are plain numbers, and nothing reads, writes or points into the frame. A
    fresh provider array is therefore not registered with the heap, the same rule the Ballz drawing kernel follows.
    Bytes the heap already knows, or that cannot carry its registration, still take the checked registration. An
    exception other than a native error leaves the frame registered and live. The provider is still called once per
    add.
  - `getShell` and the frame provider are called without the generic rest/spread wrapper. The checks and the calls
    are the same, and both shell reads per contended add stay.
- Sprite selection (`native-texture-sprite.js`, `434800`/`43a8f0`): the entry array (`+84`) is read once per
  selection walk instead of once per step. The tail of `4358f5` still reloads the owner and the entry after its
  reentrant calls.
- Actor drawing (`native-world-frame-actor-drawing.js`, `48f780`): the frame's two rectangles share one set of
  record views.
- Weather particle virtuals (`native-weather-update.js`): the record views are built only for the two slots that
  project a record (`+28`, `+228`). Every caller dispatches a live actor whose execution record it has just read.

**Measured effect.** Node rain bench profiles, two interleaved pairs on a loaded machine: region add 11.1 and 10.8
ms per update before, 8.0 and 8.1 after. Browser, the saved test cat pair, rain forced in the Back Yard (150 updates
of warm-up, about 120 drops falling, 40 measured, Fast weather on, one session each on two snapshot trees that
differ only in these modules):

| | main, before | main, after | worker, before | worker, after |
|---|---|---|---|---|
| Updates per second / median / p95 (ms) | 18.9 / 49 / 63 | 20.0 / 44 / 56 | 17.6 / 50 / 138 | 19.0 / 50 / 66 |
| Busy CPU per update (ms) | 64 | 55 | 66 | 65 |
| Region add (ms per update) | 8.8 | 5.9 | 8.4 | 7.2 |

**Verified by** an untracked differential that compares 4,000 seeded twin runs of the former module with the
current one. Each run uses a base, interior or static region record, byte, word or unsigned layouts, record or plain
sources, callbacks that change the region (including replacing the area vector), and native, host or null
allocation failures. The results or failures, every callback in order, the region's fields and the stack
diagnostics after each add, every allocation's bytes and the owner's bytes all match; five deliberate mutations are
caught. The Node rain bench, old modules against new: per-update frame hash, draw count and random-draw hash are
identical, with the same end state, both with Fast weather on (125 frames, `e4ef4300`, 5,030 draws, state
`3be73bc1`) and with it off (state `3b4f2941`). `tests/petz/native-weather-dormancy-original.test.mjs` passes.

**What is left** (outside these modules). Each shell field read does two registry lookups
(`native-shell-construction.js`): 1.2 ms per update in region add while it rains. The shared XDrawPort queries of
the raindrop draw (`native-texture-drawing.js` `call()`: origin, rectangle, stride, lock and bit depth, about ten
per drop, each with a new DataView) cost about 2 ms. The interior region records' per-access backing check costs
about 1.5 ms. Toy filmstrip stepping in `4f02b0`'s scene refresh (`native-toy-scene-membership.js`) costs about 1.4
ms.

## Scene candidate walks

**What they cost.** With two pets out, the scene candidate snapshot `41b6b0` (its predicate `5a76e0`) and the social
reference rows `4b9970` took 10–16% of an outdoor update, and GoalManager request `51c260` up to 19% (Beach, worker
runtime) and 16% (Node Snow Scene bench). GoalManager's own bodies were not the cost: 90% of its candidate
enumeration `51c450` was the descriptor filters, and their cost was one walk. The stalk, gift, chew, play and fetch
filters reach the social target selections, which ask for the scene's pets through `4b9970` with the pet predicate
`5a76e0` over every child of the Area (about 360 in the outdoor scenes, mostly weather particles). Each step of
that walk read the Area's `+114` count and `+110` storage through their record accessors, re-derived the storage's
pointer slots, and read the predicate's `+0` table and `+c` mode (through a fresh `bytes()` and DataView lookup) for
every child.

The walks are the original O(children) walks, about 330–400 children outdoors. Each walk's temporary vectors and
stack frames are allocated and pointer-tokened as in the original, so a walk cannot be skipped: token numbers are
stored in actor bytes.

### Reads kept while no other code has run

`native-scene-candidate-query.js` keeps a count of the calls a query makes into other code: world services, the
basket class query, a skip other than the Fast weather parked and collisionless tests, the getters of a scene that
is not a direct heap record, and its own appends. While that count is unchanged only heap record, pointer slot,
table and dormancy-state reads have run, so nothing can have changed the Area's bytes or the predicate's bytes: a
walk reuses the `+114` count, the `+110` storage and its pointer slots, and the predicate's `+0`/`+c` (and world's
dormancy object) it last read, and reads them again through the accessors at the first step after any such call.
The policy branches, every predicate call and its order, every callback, every append (with its null store and
live re-read of the slot), the reload of the predicate table after an unavailable test that called out, and the
nested Host walks are unchanged. A scene or predicate that is not a direct heap record keeps every original read.
`count` (`4c13d0`/`4ca0d0`) walks the same way. The social rows read the temporary snapshot through its pointer
slots instead of building a `pointerWords` accessor array for each new temporary; the adjective predicate and the
scene query read a world service once per call instead of twice.

With Fast weather on, the predicate's particle test covers falling weather particles as well as parked ones
(`dormancy.particle`, `unavailableByte`): a weather particle's `+68` is its byte `+1c8` and its pet, kind, character
and basket answers are 0, as its table's class answers them. With Fast weather off the original path runs
unchanged.

**Measured effect.** One walk of the Snow Scene Area (332 children, 320 weather particles parked), former module
against the current one, three interleaved rounds: the pet snapshot (`5a76e0`, flags 0) 738–835 → 406–458 µs; with
nested Hosts (flags 2) 1314–1803 → 553–766 µs; a callback predicate with the collisionless skip (physics collection)
540–677 → 365–371 µs; a callback predicate over nested Hosts that accepts every child (flags 8) 1610–1988 → 1322–1660
µs. Total time in candidate walks per update (Node scene bench, 60 updates, machine at full load): Back Yard 26.7 →
14.6–15.7 ms, Family Room 3.1–3.6 → 2.8 ms, Snow Scene 23.2–34.7 → 23.2–27.3 ms (within the load noise there). In
the sampled profile of the Snow Scene the candidate queries went from 22% to 15% of the update and GoalManager
request from 16% to 8–11%.

**Verified by** an untracked differential that runs the current modules against the former ones on twin heaps built
from 3,000 seeds: random Areas with nested Hosts, heap-record and plain-object scenes and predicates, all flag
policies, Fast weather on (parked and falling particles) and off, skips, and callbacks that change the count,
replace the storage, rewrite slots, retarget the predicate table or mode, toggle dormancy or free the storage;
results, failures, callback and getter logs and every allocation's bytes match. Node scene bench (60 updates, the
former modules swapped in): identical per-update frame hashes, RNG draws and live-actor state in the Snow Scene and
Back Yard with Fast weather on and in the Back Yard with it off.

### Snapshot copies during scene changes

Adding or removing actors such as footprints can trigger a complete
renumbering of the scene. [Scene membership](../../../web/petz/native-scene-membership.js)
uses the same validated pointer copy as the candidate query for lists of
at least 16 entries. It applies when growing the vector and when copying
the completed snapshot into the empty result. The first slot uses ordinary
operations. Unknown or temporary pointers and custom accessors keep the
individual operations. Traversal still visits nested hosts of unavailable
parents. The [ordering checks](../../../tests/petz/native-scene-membership.test.mjs)
also check that the temporary allocations are freed.

Run `node tests/petz/benchmark-native-scene-ordinals.mjs <baseline-commit>`
with and without `--reverse` to compare both starting orders.
A comparison with a nested host containing 16 actors used eight timed
rounds per order. Total thread CPU time for 80 actors over 2,800 walks
fell from 765 to 579 ms and from 579 to 453 ms in the opposite order.
At 38 and 140 actors the reductions ranged from 18% to 31%. With plain
objects instead of heap actors, the fallback took 454 versus 406 ms in
one order and 437 versus 438 ms in the other. These measurements cover
collecting ordinals alone.

### Browser scene snapshots

When a sprite changes rooms, the game walks the current scene and numbers
its available actors in depth-first order. This includes temporary sprites
such as footprints. In the browser the two private pointer vectors can be
replaced by a single list of borrowed actors. The scene already holds their
pointers. The list is complete before any ordinal is written, including
children of unavailable actors. The initial allocation and subsequent read
of the current scene keep their original order.

The [heap](../../../web/shared/native-runtime-memory.js) checks for its own
zero-filled allocator, ordinary pointer services and unmodified allocation
and release functions. Custom allocators, custom availability checks and
instrumented heaps retain the vector path. Fast weather keeps its existing
handling of parked particles.

In the ordinal benchmark above, eight measured rounds of 350 walks with
80 heap actors took 375 versus 188 ms of thread CPU time and 374 versus
173 ms with the starting order reversed. At 10, 38 and 140 actors, the
list used less CPU in both orders as well. These are isolated walk costs.

### Predicate lookups, scene order and the ordinal walk

Scene ordering accounted for about 1.6 ms per update in the scene-walk profile. The direct native
path still reads each actor's bounds, dirty flag and depth on every sort. When they match, the
actor can reuse its previous comparison row. Sorting six stationary actors 20 times creates six
rows instead of 120 and avoids 240 temporary field-name arrays. A change in depth creates one
new row while preserving the previous snapshot for a sort already in progress. These counts
describe allocation, with no new whole-scene timing.

During a sort of fixed snapshots, [scene order](../../../web/petz/native-world-scene-order.js)
resumes one pair before the first swap and checks through the last swap.
A swap at the right boundary extends the current pass. An unchanged pair
keeps its previous result, even where overlapping sprites prevent an
otherwise valid swap. Live callbacks still receive every comparison.
The [ordering tests](../../../tests/petz/native-world-scene-order.test.mjs)
compare this with live dispatch. In a sorted list of 399 actors followed by
the shallowest actor, forced sorting uses 1,196 comparisons instead of
159,600. A list already in order takes 399 comparisons either way.

After the change above, the walks were about 11 ms per update in the browser with two pets. Of the 8.4 ms in the
candidate, order, membership, CaseZSort and physics walks, the walking modules' own code was 2.7 ms; 3.7 ms was
record and heap accessors, and the rest was callees in other modules (the predicates' callbacks, the frame
constraints under CaseZSort). Further exact changes:

- `native-scene-candidate-query.js`: a walk (enumerate or count) looks up world's predicate callback once per call,
  not once per child, and calls it with the same arguments and `this`. Every call still counts as a foreign call,
  so the scene and filter reads after it are unchanged.
- `native-world-scene-order.js`: across parked weather particles, sort keeps the vector's `+0`/`+4` and a direct
  heap-record scene's `+110` as it last read them, in the marked loops, the store-back loop and the pure-order rows.
  Only dormancy reads, a particle's own `+3b74` store and pointer-slot stores run there, and those cannot reach the
  stack frame or the scene record. Any other child reads them all again. The pure-order store-back reads the
  vector's `+0` once.
- `native-scene-membership.js`: the Fast weather ordinal walk (`4cda10`) keeps a direct heap-record scene's
  `+114`/`+110` across null slots and parked particles and reads them again after any other child.

**Measured effect.** Node scene bench (100 updates, profiled, old and new back to back), mean of the Snow Scene and
Back Yard, inclusive ms per update: candidate walks 5.8 → 5.1, scene order 2.45 → 2.05, physics collection 1.45 →
1.3, the ordinal walk 0.66 → 0.54. That is about 1.2 ms per update. Browser (served page, cat pair, 40 updates in
each of the six pet rooms, one session for each tree): in the main runtime the changed walks (candidates, scene
order, membership, physics) went from 7.1 to 6.3 ms per update. In the worker runtime they went from 7.5 to 7.8,
which is within the noise of single sessions. Rates were 17–20 updates a second before and after.

**Verified by** untracked unit differentials with the former modules swapped in by a Node resolve hook: the
candidate differential above with callbacks that change counts, storage, slots, filter and dormancy (3,000 seeds),
and a scene-order differential (1,500 seeds: scenes with parked particles, null slots, dirty bytes, relative-order
targets, nested Hosts, logging-proxy scenes, forced and unforced sorts, then the ordinal walk). Results, failures,
dormancy call logs, scene slots and actor bytes are identical. In game runs, old against new, per-update frame
hashes, RNG and state were identical in the Back Yard, Snow Scene and Family Room (100 updates, Fast weather on and
off), with rain forced on in the Back Yard, and for the cat pair at 300 updates (666 frames, `d5d1a79f`).

### The preferred play target and the social adjective predicate

**GoalManager's 9 ms in the South Seas.** A GoalManager request `51c260` runs every goal descriptor's filter. The
stalk, gift, play-sprite, sharpen and play-fetch filters, among others, each run play selection (`+83c`), and each
of those asks for the preferred play target `+768`. That runs the personality's favorite lookup `52fe20`, which
walks every remembered memory row and, for each row, the whole sprite registry (about 350 actors outdoors) to find
the first sprite of the row's type. Most remembered sprites are not in the room, so each row is a full registry
walk. In that profile the lookup took 3.6 ms per update and the social scene walks (the adjective predicate over
every weather particle) most of the rest. Requests happen in bursts (a pet that needs a new task), so this cost
shows up in the 95th percentile rather than in the mean.

Two exact changes address it:

- `native-personality-preferred-target.js`: `registryFind` keeps, per `find` call (`52fe20`), an index of the first
  registry position of each `+188` type (low WORD). It is built only by a whole walk that found nothing and in
  which every step only read fields, together with the count, storage and pointer slots that walk read. A later
  lookup in the same `find` still reads the count and storage, and if they are the indexed ones answers from the
  index. `find` drops the index at entry, after any row whose lookup found an entry, and whenever
  `castNativePreferredTargetToAlpo` is a callback.
- `native-pet-social-objects.js`: the `+68`/`+18c` body the adjective predicate `4ca170` calls for every child tests
  `nativeWeatherParticleKind` third, after the Family Room toy and breed tests, as scene membership's unavailable
  test does. Every term is total and side-effect free, so the result is unchanged.

With both, the 60-update virtual-time gate is unchanged, and
`tests/petz/native-personality-preferred-target.test.mjs` and `tests/petz/native-pet-social-objects.test.mjs` cover
them. No timing was taken of these two changes, and no South Seas burst like the profiled one came up in the
browser sessions above (GoalManager is bursty).

### Collecting pets in crowded rooms

Social awareness collects an ordered list of pets before checking their positions.
The [scene query](../../../web/petz/native-scene-candidate-query.js) can batch
pointer copies into an empty result from nine entries. Growing the list also needs
a clearing pass and keeps its threshold of 16.
The first slot follows the normal path. The heap checks the remaining slots for
live base pointers or nulls before copying any of them. Replaced readers, temporary
references and unsupported layouts keep the individual operations. The predicate
still runs for every candidate and no list is reused across pets or ticks.

Run \`node tests/petz/benchmark-native-scene-candidates.mjs <baseline-commit> --collect\`
to compare the two queries on the same runtime. Each scene contains the case,
12 footprints and 2, 10, 20, 50 or 80 pets. In one local run the median over six
alternating rounds fell from 185 to 142 microseconds per lookup at 50 pets and
from 312 to 250 at 80. Small lists showed variable timings. This measures list
collection and release only. It leaves out behavior selection, drawing and the rest
of the frame, so it cannot establish a room's sustained tick rate.

Add `--thread-cpu` to `--collect` on a Node version with `process.threadCpuUsage`
to measure eight longer alternating rounds around the two thresholds. In one
run the mean CPU time per lookup fell from 47.0 to 43.2 microseconds at 12 pets
and from 56.8 to 48.6 at 15. Unchanged controls varied by up to 8% in that run.
The 12, 14 and 15 pet cases also improved in a separate run.

A further comparison lowered the result threshold from 12 to nine. Nine,
ten and eleven pets each used less thread CPU in both starting orders.
Across four ten-pet comparisons of eight rounds with 4,091 lookups per
round, total thread CPU time fell from 6,312 to 5,517 ms. The reduction
ranged from 7% to 20% per comparison. The [order checks](../../../tests/petz/native-scene-candidate-query.test.mjs)
cover both sides of the new threshold, retained gaps and appending to
a populated result.

A social scan can read the same slot again after another pet reacts. The
[heap](../../../web/shared/native-runtime-memory.js) checks the current
storage, reader, alignment and bounds, then resolves the word directly from
the allocation's byte view. It keeps no copy of the target. An overridden
reader or interior view still takes the original path.

Run `node --expose-gc tests/petz/benchmark-native-pointer-slots.mjs <baseline-commit> --word`
to isolate those reads. Over eight alternating rounds on 64 vectors the median
for 65,536 reads went from 7.17 to 5.06 ms. That timing excludes callbacks
and rendering.

[Frame collection](../../../web/petz/native-world-frame-output.js) uses the
same checks before writing each visible actor. The heap's own setter still
accounts for temporary references. This avoids building an array of per-slot
getters and setters on first publication and looking it up twice per actor on
later frames. A focused 64-actor collection took 163–165 microseconds instead
of 214–224 over two runs. This excludes the cost of drawing those actors.
The [frame output checks](../../../tests/petz/native-world-frame-output.test.mjs)
cover live aliases and replacement writers.

### What is left in the walks

- The predicates' callbacks (the world output predicate, the adjective predicate through the pet social objects),
  the appends of large snapshots, and the Fast weather particle tests.
- The adjective predicate still runs for every weather particle in the social walk (count `+14`, `+68`, then each
  term's three vector reads and the particle's adjective). A Fast weather skip that answers it for a weather
  particle from its bytes (byte `+1c8`, DWORD `+3ac4+4*i`), or leaves particles out of the walk, was considered and
  not taken: a skip needs `native-social-candidate-query.js` to pass it to the walk, and the walk's cached reads
  (its foreign-call count) depend on exactly which callbacks run. Reading the DWORDs equals the record getters only
  while each adjective field is a direct signed scalar (not a pointer slot, not an own or alias property). Pointer
  slots are added at run time, and checking this on each call costs about as much as the getters. An exact variant
  was taken instead in [texture drawing glue](ballz-drawing.md#texture-drawing-glue):
  the routing proxy runs `4ca170` itself and calls the actor virtuals directly.
- A walk over a scene that is not a heap record (the Alpo destruction event's registry walk, about 0.6 ms per update
  with footprints) reads `+110`/`+114` through getters, which count as foreign calls, so nothing it reads can be
  kept between children.

## Twelve pets in the Back Yard

The [twelve-pet replay](https://github.com/PetzReframed/Reframed/actions/runs/49041047035)
compared `e13caa92` with `fa201c50` over the same number of updates. Gameplay
checks agreed. Worker updates over 50 ms fell from 103 to 89 out of 120, and
main-thread updates from 101 to 79. Worker medians on the branch were 57.46
and 51.45 ms. Both still exceeded the normal tick interval.

In a separate allocation sample of the same 60 updates, the profiler attributed
about 51 MB to the scene candidate walk. These are sampled allocations including
objects later collected, not retained memory. The [walk](../../../web/petz/native-scene-candidate-query.js)
now passes a value or a source and index to the append step. This removes the
per-child closure while preserving when the source slot is read. The [gaze
dispatcher](../../../web/petz/native-frame-point-virtuals.js) also reuses each
actor's controller while reading the current target and geometry on every call.
The [follow-up replay](https://github.com/PetzReframed/Reframed/actions/runs/49043395408)
compared `fa201c50` with `7aa98266` and matched gameplay. Sampled allocations
at the candidate walk fell from 50.47 MB to 0.39 MB. Total sampled allocations
outside the replay observer fell from 427.72 MB to 404.67 MB. The timing
result is mixed. In this run all 120 updates in each lane exceeded 50 ms on
both revisions. Combined worker time fell from 10.32 to 10.23 seconds while
main-thread time rose from 10.04 to 10.17 seconds. Runner variation between
replays is large. The allocation reduction alone cannot establish a TPS gain.

The [mixer and social lookup trial](https://github.com/PetzReframed/Reframed/actions/runs/49047541971)
compared `14326507` with `ce283fd1`. Verifying cached mixer names took about
5 ms for 32,000 reads against 20 ms to decode them. Reusing a social dispatcher
cut 3,000 target lookups in batches of 100 from 4.14 to 1.13 ms. Both results
came from isolated Node measurements. In the room, gameplay matched and sampled
allocations outside the observer fell from 384.45 MB to 381.12 MB. Across 120
updates, worker time rose from 7.07 to 7.33 seconds and main-thread time from
7.27 to 7.45 seconds. Updates over 50 ms rose from 108 to 116 in the worker
and from 104 to 110 on the main thread. Both changes were withdrawn together.
The trial cannot separate their effects.

The [surface access replay](https://github.com/PetzReframed/Reframed/actions/runs/49049644035)
compared `14326507` with `4d57d69f` after withdrawing the mixer and social
experiment. Gameplay matched. Combined worker time fell from 7.25 to 7.05
seconds and main-thread time from 7.35 to 7.10 seconds over 120 updates.
Worker updates over 50 ms fell from 111 to 108. Main-thread updates over
50 ms rose from 105 to 106. The two worker medians were both about 57 ms,
still above the 50 ms budget. These times measure a fixed replay. They do
not measure sustained live tick delivery.

## Live Family Room delivery

The [Family Room comparison](https://github.com/PetzReframed/Reframed/actions/runs/49051741491)
ran release builds of `e13caa92` and `5f1f5e14` with the same adopted household
and natural weather. At 20 presentation FPS the worker delivered 19.94 and
20.00 TPS with two pets, then 19.99 and 20.00 TPS with four. With eight pets
the results depended on the presentation setting and runtime.

| Runtime | FPS | Baseline TPS | Candidate TPS | Baseline late updates | Candidate late updates |
| --- | ---: | ---: | ---: | ---: | ---: |
| Worker | 20 | 19.99 | 19.80 | 5.65% | 11.38% |
| Worker | 40 | 18.42 | 19.33 | 45.60% | 23.77% |
| Worker | 60 | 19.32 | 19.68 | 21.43% | 24.19% |
| Main thread | 20 | 20.09 | 19.48 | 7.32% | 35.20% |

At 20 FPS the worker's 95th percentile update rose from 51.4 to 57.8 ms.
The [main-thread repeat](https://github.com/PetzReframed/Reframed/actions/runs/49053331379)
put the two candidate runs between two baseline runs at 20 FPS with eight pets.

| Run | TPS | Median update (ms) | 95th percentile (ms) | Actors |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 18.79 | 47.7 | 64.9 | 114 |
| Candidate | 18.21 | 49.6 | 66.5 | 118 |
| Candidate | 18.05 | 50.3 | 71.3 | 124 |
| Baseline | 17.96 | 51.7 | 71.5 | 121 |

Both candidate rates fall within the baseline range. Actor counts also
varied during live play. These runs establish neither a consistent change
in delivery nor sustained 20 TPS with eight pets.

## Weather particle queries

A trial combined the [weather particle](../../../web/petz/native-weather-dormancy.js)
membership and availability checks in one lookup. Ordinary actors still took
their virtual calls. Inverted queries included available particles and the
[frame filter](../../../web/petz/native-world-frame-output.js) still respected
custom scene availability checks.

A focused count with eight pet records and 320 active weather records took
23.7 ms for 500 searches before the change and 18.3 ms afterwards. Inverted
searches took 24.6 and 19.5 ms. The live Back Yard measurements below use
eight pets and forced daytime rain with a 20 FPS presentation target.
Both comparisons start at `c47fb440`. Only the browser check changed between
the two candidate builds.

| Run | Worker TPS | Main thread TPS |
| --- | ---: | ---: |
| [First comparison](https://github.com/PetzReframed/Reframed/actions/runs/49060369159) | 14.78 → 13.78 | 17.20 → 17.45 |
| [Repeat](https://github.com/PetzReframed/Reframed/actions/runs/49062396730) | 10.67 → 11.32 | 10.07 → 10.67 |

The first comparison recorded both live runs before a separate Snow Globe
pickup check failed. The repeat followed the same Globe's current bounds
on each pickup attempt. That one-pet check delivered 20.00 TPS before the
shake, 19.72 during snowfall and 20.02 after the last particle cleared.
The eight-pet rates varied more between runs than between builds.
The [twelve-pet replay](https://github.com/PetzReframed/Reframed/actions/runs/49064670717)
matched gameplay but took longer in both runtimes. For 120 updates the
worker rose from 7.70 to 7.82 seconds and the main thread from 7.60 to
7.86 seconds. Both candidate medians exceeded both baseline medians for
each runtime. The lookup change was withdrawn.

## Combined twelve-pet results

The [combined comparison](https://github.com/PetzReframed/Reframed/actions/runs/49066650770)
ran releases `e13caa92` and `080026e3` in the restored Back Yard. Two
60-update runs per build and runtime matched on gameplay, random draws,
frame observations, Case admissions and saves.

| Runtime | Baseline total | Candidate total | Baseline median per run | Candidate median per run |
| --- | ---: | ---: | ---: | ---: |
| Worker | 10.197 s | 10.081 s | 83.44, 80.96 ms | 80.47, 80.06 ms |
| Main thread | 9.941 s | 10.077 s | 80.48, 79.46 ms | 80.24, 83.90 ms |

All 120 measured updates in each build and runtime exceeded 50 ms. A
separate 60-update worker comparison with pixel and actor hashes only
at the endpoints averaged 81.64 and 79.65 ms. Sampled worker allocations
outside the replay observer fell from 456.0 to 389.3 MB. The drop in
allocation volume did not translate into a comparable change in update
time. These measurements compare two port builds on one runner.

## The gates of every change

Every change on this page left the whole-game gates unchanged: virtual-time start-up at 60 updates in both runtimes
(60,574 draws, RNG 1424101048, display 4100639181); the cat pair at 300 updates (666 frames, `d5d1a79f`, frequency
md5 `17b4542406738d993a0bd3689ba94f2d`) and at 600 updates (1357 frames, `aa03effa`, frequencies `7f2fd545…`); the
Node scene bench (Back Yard 143/`8d164397`/592/`8964f5de`, Snow Scene 242/`4c410035`/792/`488fc880`, Family Room
241/`7aa2f1aa`/554/`26e62515`). The per-sprite changes were also run against the pose test, the release lockstep
(300 updates, mutations), `test_build_release` and both audio checks.

## Eight pets in the Back Yard

The [paired release replay](https://github.com/PetzReframed/Reframed/actions/runs/49037607691)
compared `e13caa92` with `87886cc6` in A–B–B–A order. Each lane replayed 60
updates. The recorded actions, random state, frame checks and save agreed.
Of 120 updates per revision, the worker exceeded 50 ms on 35 before and 36
after. The main thread exceeded it on 30 before and 31 after. Worker medians
ranged from 44.83 to 46.09 ms before and 43.30 to 44.69 ms after. The small
median shift did not reduce missed deadlines. This compares two builds of the
port and does not measure the original game.

## Bugs

- [The banner's text was drawn in full for every changed rectangle](bugs/port/banner-text-redrawn-for-every-changed-rectangle.md)
- [A toy in the air slowed the weather rooms nearly to a stop](bugs/port/things-in-the-air-slowed-the-weather-rooms.md)
