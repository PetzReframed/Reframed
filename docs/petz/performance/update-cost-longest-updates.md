# Update cost: collection pauses, goal requests, the heap layer and worker sound

[Documentation](../../README.md) | [Performance](README.md)

The causes of the longest updates and of the generic cost under every update, and what was changed for each:
garbage-collection pauses, goal requests, the memory and record layer, ScriptSprite snapshot copies and Fudger
stores, raw-frame rows, the Ballz line routines, and sound starts in the worker runtime. It also states why the
worker runtime is slower than the main runtime on a loaded machine. Every change is exact unless a difference is
named: the same results, bytes, pointer tokens, random draws, callbacks and failures in the same order.

All figures come from one development machine that ran other work during the measurements (the load is given where
it was recorded), so medians of whole updates are noisy and most results are worst cases, counts, shares of a
profile or benchmarks of one operation. Recurring measurements: *700-update runs* of the served page with the saved
test male and female cats, in both runtimes; *in-page benchmarks* of one operation in the Family Room (minimum of
repeated runs; a "heavy pet" is a pet with many remembered sprites); the *Node cat-pair observation* (300 updates);
and the *Node scene bench* (the saved test male cat in one room). The measurement harnesses are not tracked. The
tracked tests and the comparisons behind each change are in
[checks of the update-cost passes](../testing/performance-update-passes.md); the whole-game gate values are in
[the gates of every change](update-cost-scenes-and-weather.md#the-gates-of-every-change).

## Garbage-collection pauses

A browser trace of the two cats, with performance marks around each update and the garbage collection,
deoptimization and CPU profile categories, attributed the largest update spikes to V8 mark-compact pauses. In
700-update runs the main thread paused for 0.24 to 1.8 s, and the worker for 0.99 s, every 250 to 350 updates. Most
of each pause was spent marking WeakMap entries (the ephemeron fixpoint and linear passes, up to 216 ms).

### Registration of values to allocations

The runtime memory's registration of values to allocations was such a WeakMap, with about 2,300 insertions per
update. Registration is a private field on the registered object, the pattern already used for buffers. A WeakMap
remains as a fallback for values that cannot take a private field (Node 20 and Edge accept it on frozen objects
too); registration lookups skip the fallback WeakMap until a value has been put there.

| Run (700 updates) | Worst update | Mark-compact pauses | Scavenge median |
|---|---|---|---|
| Main, before | 2,232 and 1,898 ms | 241, 1,490, 1,774 and 115, 1,103, 1,653 ms | 26.5 and 12.8 ms |
| Main, after | 568 and 508 ms | 147, 155 and 122, 193 ms | 13.0 and 11.3 ms |
| Worker, before | 1,300 ms | 988 ms | 12.1 ms |
| Worker, after | 418 ms | 66 ms | 7.8 ms |

The ephemeron passes fell to 3 to 4 ms. Median and p95 did not change measurably; machine load was 72 to 98%
throughout. Scavenges remained, one every 4 to 5 updates.

Automatic stack frames were not pooled: an unregistered `subarray` of a released frame would then alias a live
frame, so every caller needs an audit first.

### Heap growth over a session

With registration changed, the live heap after a full collection still grew about 6 MB per 100 updates: over 2,000
updates, from 161 to 323 MB. The growth was a leak with three sources:

- **Raw-frame storages:** cached storages grew from 271 to 2,270, at about 70 KB each against about 700 bytes of
  native data (half of the growth was per-frame closures). They share their element accessors, with each array's
  state in a private field, so a fully touched 70-ball frame retains 69 KB instead of 163 KB. Frames stay cached for
  pointer identity.
- **Released tokens:** 30,000 grew to 482,000 (about 226 per update), in an unbounded set. They are bits over the
  synthetic token range, with a set for other values.
- **Pointer tokens:** they were half of all new WeakMap entries (about 613 per update) and are a private field on
  the value.

With these, the heap grows from 172 to 231 MB over 2,000 updates. In 700-update paired runs (load 40 to 92%) no run
skipped a frame, and page-thread time per update in the worker fell from 5.4–8.7 to 4.8–4.9 ms. Median and p95
moved within noise. The main-thread maximum fell in all three pairs (494 to 385, 408 to 276 and 746 to 260 ms); the
worker maximum did not fall. The frame cache still grows until every frame has been seen, and a newly touched frame
costs about 0.8 ms. Longer sessions are in
[memory over long sessions](memory.md#memory-over-long-sessions).

### Caches reachable only through WeakMap values

After the two changes above, ephemeron marking was still 20 to 105 ms of each 57 to 223 ms mark-compact pause. What
mattered was the marked graph, not the number of insertions. Insertion counts pointed at per-call caches (region
add record views, Alpo physics rectangles, frame-point virtuals, the pointer and byte DataView maps); removing them
changed nothing, because those WeakMaps die young. A heap-snapshot analysis found 2.3 M nodes (about 70 MB)
reachable only through WeakMap values with live keys:

- stack word views (a closure pair per DWORD);
- Ballz DWORD views;
- the raw-frame host's headers and frames.

Every mark-compact marked that graph in the serial ephemeron fixpoint of its final pause.

These caches are attachments of their key. `nativeRuntimeAttachments(value)` is a null-prototype object in a
private slot of a registered value or a record projection. Callers look there first, then in their WeakMap, so
entries made before registration are still found. Pointer-slot DataViews are the allocation's own, shifted.
`nativeByteDataView` and the `pointerWords` cache also use private slots. The graph reachable only through
ephemerons is 68k nodes.

Results in 700-update runs (paired trees, load 38–100%), no run skipping a frame:

| Measure | Before | After |
|---|---|---|
| Ephemeron marking per mark-compact | 34–116 ms | under 1.5 ms |
| Mark-compact pauses | 71–164 ms | 18–41 ms |
| Worst main-thread update | 434–484 ms | 233–235 ms |
| Worst worker update | 325–370 ms | 290–294 ms |

Medians did not move measurably. The worst updates that remained, 230–295 ms, are not garbage collection: they are
[goal requests](#goal-requests).

### Worker functions are released

The remote `functions` map never released worker functions (one per sound buffer once the sound handlers were
shared). The page holds worker-function stubs weakly. When a stub is collected, the page posts how many copies it
received. The worker drops the function unless it has sent it again since.

### Modules built on every actor update

A browser allocation profile of 300 Family Room updates recorded about 6 MB of allocation an update. A second
profile kept only allocations that reached the old generation, which only mark-compact collections free: 324 MB in
300 updates. Of that, 98 MB came from the petting modules and 23 MB from world updates:

- The pet update built its petting module and goal clean-up on every call. Toys, footprints, the mouse, lairs, the
  weather and the Case call it every update for their Alpo base update, which never uses them.
- The shared world routing built a new world update for every host dispatch, only for its scene-phase traversal.
- The Ballz kernel's line raster built an accessor object and reader closures for every line.

Changes:

- The pet update builds its petting and goal modules on first use, and the pet update phases build their petting
  contact on first use. Building them reads and changes nothing.
- The shared world routing keeps one world update for its hosts. A world update keeps no state between calls.
- The line raster reads the scanline globals and edge rows directly, in the same order. Its accessor object is made
  only when the scanline vector grows, and its closures only on the fuzz path.

| Measure | Before | After |
|---|---|---|
| Old-generation allocations, 300 updates (browser) | 324 MB | 232 MB |
| From petting modules | 98 MB | 18 MB |
| From world updates in routing | 23 MB | 2 MB |
| Promoted, cat pair 300 updates (Node) | 1,100 MB | 999 MB |
| Building a pet update (Node) | 4.6 µs | 0.36 µs |

The machine stayed at full load, so pause times did not resolve the change; a comparison on a quiet machine was not
made. Not changed here: the pet update phases are built per host phase; stack word views and Cartesian pose states
define accessors per element; `dwordRuns` makes three property descriptors per BallState copy. The later allocation
profile is in [pen rotations and literal runs](ballz-drawing.md#pen-rotations-and-literal-runs).

### Tables of the temporary pointer tokens

A browser trace of ten pets in the Family Room (worker runtime, 60 FPS) shows the game thread's heap growing by
about 9 MB a second between full collections, with a scavenge about every 0.4 s (median 3 to 4.5 ms) and a full
collection about every 25 s. The allocation sample of the same room, keeping only what no scavenge collected,
names `Map.prototype.delete` (106 KB an update) and `Map.prototype.set` (38 KB an update) as its largest single
source, called from the heap's temporaries.

V8 gives a `Map` a new hash table when removals leave it under a quarter full and when removed entries fill it. Once
the Map's table is in the old generation, each new table is allocated there too, and the table it replaces stays
until the next full collection. The heap's references live for the whole session, and a temporary's token is added
to them and removed again several hundred times an update, so each update left dead tables in the old generation.

The references, the temporaries and a record's temporary slots are kept in `nativeIntKeyTable`
(`web/shared/native-runtime-memory.js`): an open-addressing table from an int32 key to a value that is never
undefined. It grows by doubling and never shrinks, and adding or removing an entry allocates nothing. Lookups return
what the Map returned for every 32-bit key. `values()` has no order, and its one caller drops every value it gets.

| Measure (ten pets, 60 updates sampled) | Map | Table |
|---|---|---|
| `Map.prototype.delete`, kept past the scavenges | 105.7 KB an update | 1.1 KB |
| `Map.prototype.set`, kept past the scavenges | 38.2 KB an update | 7.3 KB |
| Lookup of a token among 40,000 (Node) | 23 to 36 ns | 21 ns |
| Add, look up and remove one token (Node) | 72 to 74 ns | 53 ns |

The heap's growth between full collections did not resolve the change: single runs gave 8.9 MB a second before and
9.1 and 13.4 MB a second in two stretches of one run after, with different pets doing different things. The sample
that keeps what the scavenges left also counts everything still in the young generation when sampling stops, so its
totals (0.67 and 0.83 MB an update in the two runs) are not a measure of promotion either. Only the two rows above
are read from it.

The table costs no update time. The seeded two-cat session of
[the update session fingerprint](../testing/performance.md#update-session-fingerprint) wrote the same identity file
with the table and with the Maps, and its 300 timed updates took 10.65 and 10.52 s with the table and 11.10 and
10.67 s with the Maps (Node, one machine, two runs each in alternation). The hosted worker profiles of the room
measurement show about 80 ms more time in the memory module after the change, of about 6 s. That time is spread
over functions that do not use the table, and those runs follow live pets that differ between the two sides.

### What the heap holds with pets out

After a forced collection the game thread's JS heap holds 93 MB when the game has started and 251 MB with ten pets
out, about 16 MB a pet. A sample of the allocations made in between that are still alive attributes the growth:

| Allocated in | Alive with ten pets out |
|---|---|
| `createNativeWordArray` (element accessors of Ballz DWORD vectors and stack words) | 80 MB |
| `aliases` of the Cartesian buffers | 20 MB |
| `cells` of the raw-frame groups | 16 MB |
| Resource library storage | 5 MB |
| LNZ paint storage, records, pointer words, typed-array views (each) | 2 to 3 MB |

A word array defines one accessor pair per DWORD on an ordinary Array, which puts the array's elements in a
dictionary. The 80 MB are those dictionaries for each pet's script storage, Ballz vectors and stacks. Reading them
is under 1% of an update's time. A smaller form (accessors shared through a prototype, or one object per vector
with typed access) changes what `Object.getOwnPropertyDescriptor` and the own-property checks of the Ballz paths
see, so it was not built here.

### De-optimised code in a busy room

V8's log of de-optimised code for the same room counts about 2,600 events from loading to closing. Most are loop
replacements while files load. In the measured 200 updates there are about 280, spread over more than a hundred
code positions with one to five events each, mostly a record or actor shape a function had not met before. No
function is optimised and de-optimised in a loop, so there is nothing to fix at one place. The long updates of that
run do not hold a collection either, apart from one full collection of 27 ms.

### Keeping script commands in their packed storage

The [SCP loader](../../../web/petz/native-pet-script-loading.js) writes and
validates the pool through the same checked signed DWORD accessors used by
[Ballz storage](../../../web/petz/native-ballz-storage.js). It defers creating
an indexed array until a caller asks for one. Playback has its own stack
view over those bytes. A callback that exposes or extends the array keeps
its slots. The [loader checks](../../../tests/petz/native-pet-script-loading.test.mjs)
cover this case, shared writes, access after free and the allocation count.

A Node check held four constructed actors with one generated action and
46,000 command words each. With collection before each reading, the increase
in JS heap after loading went from 52.9 MiB to less than 0.1 MiB. After
opening all four playback views it went from 69.1 to 52.9 MiB. The first
array in a heap also builds reusable accessor descriptors, so the savings
at load and playback differ. These are isolated heap measurements.

### Playback and pose memory

[Stored](../../../web/petz/native-stored-actions.js) and
[layered](../../../web/petz/native-layered-actions.js) actions read the selected
variant and its commands through the [stack's live word view](../../../web/petz/native-stack-storage.js).
They used to install an indexed property for every command on the first action.
Only an explicit array request or a script callback that receives the source needs
that full view. A transition can overwrite a word, extend the array, replace
the source pointer or free the allocation. Playback follows the captured source
and checks each read. The [primary](../../../tests/petz/native-breed-dispatch.test.mjs)
and [layered](../../../tests/petz/native-script-action-storage.test.mjs) tests
check the resulting queues.

[Cartesian frames](../../../web/petz/native-cartesian-buffers.js) store each ball's
position and rotation in ten bytes including the trailing byte. A
[heap-backed frame](../../../web/petz/native-ballz-storage.js) keeps dense
position rows. Packed pose and bounds calculations use these rows to find
the DataView. Each frame builds its rotation and trailing-byte tables only
on the first read of each table. Indexed code still gets dense rows. A write
before the first read supplies the replacement table.
[Pose checks](../../../tests/petz/native-pose-raw-paths.test.mjs) compare the
packed calculations with the indexed calculations, including partial writes.

Run the [heap benchmark](../../../tests/petz/benchmark-native-playback-memory.mjs)
with `PETZ_GAME_DIR` set and
`node --expose-gc tests/petz/benchmark-native-playback-memory.mjs`. Use the
same benchmark file in both checkouts. The four actors share a heap, each
with 46,000 command words and two variants. The separate pose measurement
holds 100 frames of 67 balls each. Both runs of each revision rounded to
the same values in baseline, candidate, candidate, baseline order on Node 26.

| Increase in JS heap after collection | Baseline (`48d547893`) | With deferred views |
| --- | ---: | ---: |
| First primary and layered actions for four actors | 25.51 MiB | 1.55 MiB |
| 100 frames with packed access | 11.46 MiB | 5.24 MiB |
| The same 100 frames after reading all tables | 11.47 MiB | 11.50 MiB |

The last two readings share a baseline. Reading all tables removes the saving
and costs another 0.03 MiB across 100 frames in this sample. These numbers
measure retained JS heap in a generated workload. They exclude backing
buffers, browser process overhead and the rest of the game.

[Bitmap storage](../../../web/petz/native-texture-bitmap-storage.js) shares
one DataView between bitmap fields and the embedded DIB while the underlying
byte range stays valid. The [storage tests](../../../tests/petz/native-texture-bitmap-storage.test.mjs)
check changes to the buffer, offset and length. In the
[filmstrip comparison](../../../tests/petz/benchmark-native-filmstrip-bitmap.mjs),
each batch ran 64 updates of 120 animations. The median candidate time divided
by baseline time was 0.96 for scene refresh and 0.87 for the DIB workload.
Each was faster in seven of ten alternating pairs. These are timings of the
individual routines.

## Goal requests

Timers around update phases and traced CPU profiles explain the 230–295 ms updates that are not collections. In
both runtimes each one is a goal request:

- The goal manager scores every goal descriptor (`51c450`).
- The chew, stalk, gravity and gift filters ask play selection for a target.
- Play selection asks for the pet's preferred play target (`52fe20`).
- That walks the pet's remembered sprites. For each one it scans the sprite registry (about 85 actors in the Family
  Room) for the sprite with that `+188` type.

One such update ran about 20,000 scan steps. The original does the same walk in one update. Each scan step cost
about 2.3 µs of port overhead.

**Changes to the scan and the filters.**

- The registry scan re-reads the live count and storage only after a callback. A step that only reads fields cannot
  change them. The scan remembers each table's class until a callback.
- The `+188` body is one shared function (`nativeGoalTargetType188`), and the goal-target-type predicates are
  shared. The `+188` classification skips the `known()` pass: only the Sprite_Hole address needs it.
- Pet social objects build their query parts on the first query. Adjective field names are cached.
- Table checks test toys and pets first. Every term is pure, so the result is the same.
- Weather kind lookups do not allocate.
- The utility register reads pointer slots directly.
- The goal filter dispatch reads the table address once.
- The relationship lookup and the willingness adjustment read identity rows through the rows' bytes. Willingness
  compare makes one DataValue comparison and indexes values without a Proxy (`nativeGenomeValueAt`). Willingness
  scalars and adjective predicate vectors reuse one DataView per allocation.

**Measured.** In-page benchmarks, in two steps: first the scan and filter changes, then the
[typed-array property reads](#typed-array-properties-of-registered-views) of the memory layer with the remaining
items of the list above.

| Operation | Scan and filters: before | after | Memory layer: before | after |
|---|---|---|---|---|
| Preferred target, heavy pet | 15–19 ms | 9–13 ms | 7.5–8.3 ms | 4.2–4.7 ms |
| Play selection (heavy pet in the second step) | 18.6 ms | 11.7 ms | 10.2–14.3 ms | 5.9–7.0 ms |

In 700-update runs (with probes in the first step):

| Measure | Scan and filters: before | after | Memory layer: before | after |
|---|---|---|---|---|
| Worst goal request | 198–383 ms | 128–171 ms | 154–176 ms | 106–128 ms |
| Worst main-thread update | 249–456 ms | 188–216 ms | 172–220 ms | 157–180 ms |
| Worst worker update | up to 290 ms | 192–196 ms | 225–241 ms | 151–202 ms |

No run skipped a frame. Mark-compact pauses stayed at 1–23 ms. Medians did not move measurably in the first step;
in the second the p95 fell by about 5–8 ms on the main thread. With the
[field accessor change](#field-accessors-and-pointer-reads-of-record-projections), gift selection for a heavy pet
went from 13.2–16.6 to 13.5–14.4 ms and social target selection from 18.2–21.6 to 16.2–19.9 ms. In a later traced
400-update run goal requests were 1.3–1.4% of update time.

**Not changed.**

- The world Proxy traps cost 1.5% (shared routing) and about 3% (pet social objects) of a goal request. Removing
  either Proxy would change which object getters and writes see.
- A per-table memo of the unavailable predicate: its table tests were only a tenth of its cost, and one registry,
  breed vtables per module, can be overwritten.
- Social query rows, `knows` and pointer writes through setters: each 1% or less of goal selection.

**After these changes.** After the first step goal requests still took 130–170 ms: social queries, attitude and
relationship scoring (willingness compare), play-target filters, and field access. The index for the preferred
target's registry walk is in
[the preferred play target](update-cost-scenes-and-weather.md#the-preferred-play-target-and-the-social-adjective-predicate).

### The steps of a request

Read from the code, without running the game. GoalManager request `51c260` (`native-goal-manager-request.js`)
checks the two supplied targets against the personality (`5300d0`, two automatic SpriteRefs), clears the request
rows, enumerates candidates (`51c450`, `native-goal-manager-candidates.js`) and chooses one (`51c910`,
`native-goal-manager-selection.js`).

- **Enumeration.** For each registered goal descriptor (77 in the
  [measured request](update-cost-case.md#goal-requests-are-the-worst-updates); 31 have the constant filter `53ccf0`
  and are answered from a table), the two argument SpriteRefs are reassigned and the descriptor's filter runs. A
  filter that returns a weight costs what it costs in the original: two copies of both arguments (two 32-byte
  frames, four linked references), a parameterized goal token built and destroyed for the willingness test
  `52fcd0`, a parameterized row (a 64-byte frame, six linked copies), and the append to the manager's rows.
- **Play selection.** The stalk, gift, play-sprite, chew, gravity, sharpen and play-fetch filters reach
  GenericFindToyMatch `+83c` (`571a50`, `native-pet-play-selection.js`), about four times a request. One call:
  1. a 28-byte frame and a one-byte vector allocation;
  2. when its flag is set (the `+84c` selection passes it): the preferred play target `+768` (`5755c0`), which runs
     the favourite lookup `52fe20` (a 56-byte frame, one linked reference per matching remembered sprite, the time
     service, the attitude records) and then a social query of its own, with nested Hosts and the two extra
     adjective terms, into a vector it destroys again; then a 25% draw when a preferred target exists and may be
     used;
  3. the social query `+384` (`4b6530`, `native-pet-social-objects.js`): a 0x78-byte frame, a temporary vector, an
     adjective predicate with three terms, the walk of the Area (`4b9970` over `41b6b0`), a second walk of the Area
     with the pet predicate `5a76e0`, one Host walk per pet in the room, and the copy of the accepted sprites into
     the caller's vector, one linked 16-byte row each;
  4. a 50% draw when anything was found, and with it possibly the same query over the Case shelf;
  5. `+964`, `+968`, the caller's predicate through `4c9520`, and the index draw.
- **Choice.** The weights are summed, one draw picks a row, a goal token is built from it and inserted
  (`native-goal-insertion.js`). The inserted goal starts at once: its first state runs and pops a script frame.

### Why no step of a request is skipped

Every reason follows from [pointer token numbering](native-records.md#pointer-token-numbering) or from what a
selection reads.

- **Every step of a play selection issues tokens.** Steps 1, 2 and 3 above allocate, register frames and link rows;
  none of them is a pure computation whose result could be kept. In the Family Room the pure part of a walk is
  small: the measured request ran 367 predicate calls in 47 walks, about eight a walk. What a walk costs there is
  the frame, the vectors, the rows and their links, which exactness keeps.
- **The random draws differ.** Two selections of one request draw separately (25%, 50%, index), so even with equal
  candidates the second one's path through steps 2 and 4 is its own.
- **The favourite lookup reads the clock.** `52fe20` passes the current time to the attitude lookup; its result is
  not a function of the pet and the room alone.
- **Unchanged inputs between two selections of one request are not established.** Between them run up to 46 filters
  in about 60 modules. No proof was made that none of them writes an Area child list, a sprite's `+1c8` or
  adjectives, a Host's children or a remembered row; a guard that reads those fields again costs about what the
  pure part of the walk costs.

One design that keeps the numbering, a replay of a repeated social query, and the request glue that is exact to
remove but too small to show in a whole update are described in
[candidates not built](profiling.md#candidates-not-built).

### What a request update costs

- **One cat, Node.** A request costs 2 to 52 ms more than its neighbours, median 17 ms; the counts of
  one request are in [goal requests are the worst updates](update-cost-case.md#goal-requests-are-the-worst-updates).
- **Two cats, Node.** In the seeded session of the
  [update session fingerprint](../testing/performance.md#update-session-fingerprint) (two adult male cats, Family
  Room, 600 timed updates, two runs without the profiler), 11 of the 600 updates ran a request. The median update
  without a request took 32 ms of CPU; the updates with a request had a median of 47 ms in one run and 78 ms in
  the other; by the test's own summary a request update took 15 and 33 ms (medians) more than the six nearest
  updates without one. 85 and 94 of the 600 updates took more than 50 ms, and
  only 5 and 7 of those ran a request: with two cats most long updates are ordinary updates, not requests.
- **The goal that starts.** In three browser CPU profiles taken for other work (two one-pet sessions
  and a 50-pet session), the choice `51c910` is 37% of a request (10 of 27 ms sampled),
  and almost all of that is the inserted goal starting: the state change and the first PopScript of a new action,
  with its pose and sizing computed for the first time. That part of a request update is ordinary pet logic that
  happens to fall in the same update. The sampling of these profiles was coarse (37 samples lie inside candidate
  enumeration in the better one-pet profile): they rank the parts of a request and do not size them.

### What is left in goal requests

Goal requests are unchanged by the reading above. The shares of the social query, the preferred-target lookup, the
argument copies and the goal start within a request are not established. The session test writes a CPU profile
sampled every 100 microseconds; `requestTask@native-goal-manager-request.js`,
`enumerate@native-goal-manager-candidates.js` and `selectFrom@native-pet-play-selection.js` are the roots to
aggregate under, and that aggregation decides whether the replay is worth a second code path in the social query.

[Goal requests](../../../web/petz/native-goal-manager-request.js),
[candidate enumeration](../../../web/petz/native-goal-manager-candidates.js),
[candidate filter dispatch](../../../web/petz/native-goal-candidate-filters.js), the
[chase filter](../../../web/petz/native-goal-chase-filter.js) and the
[gift filter](../../../web/petz/native-goal-gift-filter.js) reuse one dispatcher and lazy child-virtual tables per
world. Request rows cache their projections per vector allocation while the heap methods and row properties remain
unmodified, preserving pointer token numbering and live override hooks. Argument copy frames borrow zeroed bytes from
the shared stack arena, and null-target requests skip scratch helper closures. The
[goal and simulation parity checks](../../../tests/petz/perf-goal-and-sim-lag.test.mjs) cover nested re-entrant
requests, live hook overrides, row mutation fallbacks and pointer token numbering.

## The memory and record layer

### Typed-array properties of registered views

Registered byte views carry private fields, so they have many hidden classes. The shared memory functions read
their `buffer`, `byteOffset` and `byteLength` by name, and those lookups missed their inline caches. One bounds
check in `bytes()` cost about 200 ns in the browser.

- Runtime memory and record projections read these through the intrinsic typed-array getters. A DataView still reads
  its own properties.
- Every allocation record declares its later slots, so all records share one hidden class.
- `pointerToken` does not repeat its lookups.
- `tools/shared/build_release.py` generates the matching `read()` pointer branch.

| Operation (in-page, Family Room) | Before | After |
|---|---|---|
| `bytes(record)` | 358 ns | 214 ns |
| `readPointer(record)` | 1,026 ns | 526 ns |

### Field accessors and pointer reads of record projections

In a 700-update profile, record field getters and setters were 10.5% and 4% of update time, and 13% and 7% of goal
requests. Reading a pointer through a record projection (`readPointer(record, offset)`) cost about 850 ns in the
browser. Most of that was a second lookup of the allocation that holds the record's bytes.

- Each field accessor carries the bodies of the state lookup, the access check and the read or write, in the
  original order. Byte (`flag`) names have their own accessor literal. The pointer-slot read is one function,
  `readPointerSlot`, shared by the accessors and the fallback.
- `word()` in runtime memory keeps the allocation that the checked byte lookup found, instead of locating the byte
  view again. Any allocation that holds the view reads the same bytes, and the failures keep their order.
- `tools/shared/build_release.py` matches the accessor source. The release build still generates one accessor per
  field name.

| Operation (in-page, Family Room, minimum of repeated runs) | Before | After |
|---|---|---|
| WORD field read | 83 ns | 78 ns |
| Byte field read | 77 ns | 64 ns |
| Pointer field read | 200 ns | 161–180 ns |
| `readPointer(record)` | 784–920 ns | 580–618 ns |

The 700-update runs of this comparison were taken with the machine at 100% CPU. Their spread was larger than the
change, so they show only that no run skipped a frame. Left: call sites that see many record shapes pay 30–40 ns
before the getter runs, and pointer writes through setters still locate the backing view once.

### Token maps, copy eligibility and computed property names

**Profile.** Node CPU profile of the scene bench (Back Yard, 60 updates, only the updates sampled):
`native-runtime-memory.js` 30.9% and `native-actor-storage.js` 23.2% of self time. Counted per Back Yard update:
128,000 record field reads, 33,000 field writes, 115,000 `resolvePointer` calls, 38,000 `writePointer` calls (each
converting its pointer to a token), 105,000 `locate` calls, 3,000 registrations (2,200 of them stack frames) and 670
`dwordRuns` eligibility checks; the Family Room has about a fifth of each. Self time by function: field getter
8.2%, `resolvePointer` 7.1% (99% of it the `references` Map lookup), `pointerToken` 4.0% (44% of it the
per-allocation token Map), `Registered.get` 3.4%, `dwordRuns`' per-name checks 4.6% (`directName` 3.2%), field
setter 2.7%.

**Computed property names.** A record field read by a computed name (`s[name]`, `memory[key(offset)]`,
`value[name]` in a helper) costs about ten times a read by a spelled name: measured 300–700 ns against 90 ns per
read (Node 20, loaded machine). A computed name defeats the property caches, so every read searches the record's
own properties and then the prototype chain (for an execution record, the three Fudger-alias links of about 900
accessors each before the field links). The AfterDraw region retirement (`48d000`) did 28 such accesses per sprite:
its three copy and clear loops were 2.1% of the Back Yard update by themselves.

**Changes.** Every property is read and written under the same key, in the same order; no allocation, pointer
token, RNG draw or callback is added, removed or reordered.

- `native-runtime-memory.js`:
  - the `references` and `temporaries` maps are keyed by `tokenKey(token)`, one to one over DWORDs (tokens from
    `0x80000000` up as small non-negative integers, native addresses as negative ones), so every key is a small
    integer instead of a boxed number;
  - an allocation's offset-0 pointer token is a record slot (`token0`); the per-allocation Map is made only for
    interior offsets, and release retires both;
  - `writePointer` keeps the base-allocation record that `word()` found instead of locating its destination again (a
    registered value's record never changes);
  - a record projection's byte access returns the allocation itself when the projection has no view backing (the
    bounds checks it skips compare the allocation with itself).
- `native-actor-storage.js`:
  - `dwordRuns` reads each record's prototype once per range and tests the Fudger alias names once per range
    (`fudgerAliasNames` never changes); the own-property and `fallbackTarget` tests stay per name. (A cheaper exact
    check of the copied names alone had measured about 30% faster on actor execution records, the ones BallState
    copies use, whose own keys cost about 7 µs to list, against about 2x on plain records.)
  - `nativePlainHeapRecord` keeps the layout key string of a frozen pointers array, used again while the array still
    converts through the intrinsic `toString`/`join` and reads the same numbers.
- Spelled names instead of computed ones: AfterDraw region retirement (`native-pet-drawing.js`, with its pointer
  arrays frozen), the scene child loop's `read`/`byte` helpers (`native-world-update.js`), the BallState copy's
  reference-list pointer +e4 of the two ScriptSprite BallStates (+3168, +329c) and the list counts
  (`native-frame-reference.js`), the history phase (`native-pet-update-phases.js`), the +28 RECT edges
  (`native-frame-point-virtuals.js`) and Alpo `+18c` adjective 0 (`native-alpo-physics.js`, other indexes keep a
  cached name).
- Pointer-vector slots read through `nativeRuntimePointerSlots` instead of the `pointerWords` accessor array (in
  range, live, aligned base allocation of an unmodified heap; otherwise the former path and its failures): the scene
  child loop (`native-world-update.js`), publication's actor vector (`native-world-frame-publication.js`) and scene
  changes (`native-world-scene-changes.js`).
- The scene-candidate predicate reads its mode through one DataView per byte view (`nativeByteDataView`) instead of
  a new DataView per call (`native-scene-candidate-query.js`); the actor-drawing state record's pointer array is
  frozen (`native-world-frame-actor-drawing.js`).

**Verification.** `tests/petz/native-heap-nineteenth-fast.test.mjs` runs 1,500 seeded heap cases (heap, global and
stack allocations, interior views, temporaries, native addresses at and above `0x80000000`, raw DWORD stores,
`token()`, `resolvePointer` of arbitrary DWORDs, frees and reallocs), 1,200 DWORD-copy eligibility cases (actor
records of every kind, own fields, pointer slots, replaced prototypes, narrow layouts, an inherited
`Object.prototype` field) and 600 layout-key cases on twin heaps, against reference copies of the former modules
(`tests/petz/*-nineteenth-reference.js`: runtime memory and actor storage as a pair; frame point virtuals,
scene-candidate query and Alpo physics with imports pointed at `web/`): results with pointer tokens, failures,
object identities, diagnostics and every allocation's bytes must match.
`tests/petz/native-callsites-nineteenth-fast.test.mjs` compares pointer-slot reads with `pointerWords`, and the
frame point, scene-candidate and adjective call sites with their reference copies. Deliberate mutations: 59
applied; 49 caught (one of them, a shifted slot in the scene-changes vector read, only by the Node scene bench,
which then fails); 8 survivors are equivalent (`tokenKey` with `>` for `>=`, still one to one; `token0` also stored
in the Map; `writePointer` locating its destination again or always taking `word()`'s record; the layout-key memo
without the frozen test or the count test, or storing non-number elements, on arrays whose elements never change)
and 2 change only states the callers cannot reach (a scene child index or publication index equal to the vector
capacity). The Node scene bench gives identical per-update frame hashes, RNG draws and an identical FNV of every
live actor's bytes with and without the changes in the Back Yard, Snow Scene and Family Room (100 updates each), and
the [gates](update-cost-scenes-and-weather.md#the-gates-of-every-change) are unchanged; the pose test, the release
lockstep (300 updates, mutations), `test_build_release` and both audio checks pass. See
[the checks](../testing/performance-update-passes.md#update-cost-nineteenth-pass-checks).

**Results.** Node scene bench (process CPU per update, one interleaved pair per scene on the final tree, machine at
100% load): Back Yard mean 424 → 361 ms (median 313 → 266), Snow Scene 455 → 371 (406 → 328), Family Room 141 → 126
(125 → 125). Browser, saved test cat pair, 60 updates per scene, three interleaved sessions per tree and runtime
(machine load 99–100% throughout):

| Median update, ms (renderer CPU per update) | main before | main after | worker before | worker after |
|---|---|---|---|---|
| Family Room | 64 (88) | 74 (95) | 99 (115) | 132 (112) |
| Back Yard | 226 (255) | 174 (198) | 312 (280) | 254 (259) |
| Snow Scene | 232 (265) | 203 (237) | 334 (286) | 330 (248) |
| Adoption Center | 91 (105) | 77 (87) | 118 (99) | 113 (93) |

In the main runtime every paired session of the Back Yard (−14 to −31%), the Snow Scene (−19 to −22%) and the
Adoption Center (−14 to −26%) is faster; the Family Room, with 85 actors, is unchanged within its noise (two other
sessions gave 72 → 63 and 77 → 68; three of these gave +6%, −18%, +17%). The worker runtime's wall time is
dominated by scheduling ([below](#the-worker-runtime-on-a-loaded-machine)): its renderer CPU per update fell in the
outdoor scenes in five of six paired sessions, its update medians moved by −20% to +40% from session to session.

**What these changes left.** The field getter itself (its `pointers.has` and lifetime checks are 48% of it) and
`this[STATE]`; `plainShape`'s `Reflect.ownKeys`; stack frame registration, where reading `.buffer` of a fresh
28–64-byte `Uint8Array` materializes its ArrayBuffer (about 1.2 µs, 12 times the array's construction, on this
machine); other computed-name accesses on hot paths (`native-frame-geometry.js` `read`,
`native-pet-social-objects.js` +18c, `native-alpo-construction.js` aliases, `native-adjective-predicate.js`). The
later changes to the layer are in [native record access](native-records.md) and
[the generic heap cost per operation](update-cost-scenes-and-weather.md#the-generic-heap-cost-per-operation).

The social query now reads adjectives 0, 2 and 8 through named fields at
`+18c`. The filter still calls the virtual for each term, including repeated
reads of adjective 2. In twelve alternating pairs of 65,536 calls on sixteen
actor projections, the median time per call for these terms went from 306
to 216 ns in Node. Reversing module order gave 314 to 227 ns. Other indices
use the computed field name. These timings cover the virtual call only.

## Snapshot copies, Fudger stores and footsteps

**Ledge-jump predictions.** The worst updates that are not goal requests were ledge-jump predictions. In a traced
400-update run, Be On Ledge and the Bounce-Dock prediction made updates of 130–207 ms. The ScriptSprite snapshot
copy (Clone47c550 and its restore) moves 0xba9 DWORDs. Each DWORD made two checked byte views and two DataViews, so
one clone, restore and destroy cost 12–17 ms in the browser. The snapshot copy is one block copy when both ends are
live, use their heap's own byte access, hold the whole range and do not overlap. Otherwise the original DWORD loop
runs, with its checks and failure order.

**Fudger constant stores.** A footprint's Fudger constant stores were 14% of a footstep and about 10% of the first
update. The stores keep the parse of their names. A name is reused only while the same string is at the same
position. Names that already have accessors skip the walk up the record prototype chain. Fudger initial stores skip
the per-store pointer check: 12.8 to 9.6 µs per Fudger. Not changed: the store pass's `in` walk (a set would save
about 0.1 ms per footprint).

**GetUniqueID and scene enumeration.** GetUniqueID re-reads the live registry only after a callback or an
allocation. The GetUniqueID and scene enumeration predicates test the two weather particle tables third. These are
fixed frozen tables, so no observable read is skipped.

In-page benchmarks (Family Room, minimum of repeated runs):

| Operation | Before | After |
|---|---|---|
| Clone, restore and destroy | 12–17 ms | 1.8–3.1 ms |
| Fudger setup, one actor | 610–870 µs | 340–520 µs |
| GetUniqueID | 300 µs | 185 µs |

In the first-update profile, Fudger construction fell from 9.6% to 6.1%. Whole-update runs were too noisy under
other work to show a change.

**What a footstep cost** in these measurements, in order of time: an episode of about 11 ms, since every footprint
builds a full Alpo; footstep play about 7% of a worker update (construction 40%, two registry snapshots 16%,
scene-membership enumeration 10%); footprint construction and init about 3 ms of a 4.7 ms footstep, then about 3.2
of 4.4 ms; footsteps 6.4% of update time in the traced 400-update run. GetUniqueID and scene ordinals in the first
update and in footsteps are mostly field reads and pointer tokens; actor storage construction is about 0.3 ms per
actor. The changes made to footsteps and footprints themselves are in
[poses, physics, scripts and sound](update-cost-pets-and-dispatch.md).

## Raw-frame rows, frame points and sprite attitudes

- **Frame alias rows.** Body/leg extension and ball move and projection read and write raw-frame points and
  rotations through the frame's bytes. Per 300 updates (Node), rotation alias rows went from 72 ms to 3 ms, and all
  row creation from 454 ms to 310 ms.
- **Ears/feet, face/head and alignment** read frame points through the frame's bytes. Face/head is about 2.5 times
  faster and ears/feet about 9 times faster. The worst frame-acquire update fell from 32–49 to 21–27 ms.
- **Sprite attitudes** store straight into the new allocation and frame, in the original order. A callback that
  frees storage, swaps the attitudes or returns a non-number sends it back to the record path. In-page: 0.36–0.97
  to 0.21–0.26 ms with the scan changes of [goal requests](#goal-requests), then 0.22–0.28 to 0.07–0.09 ms with
  this change.

First-touch alignment now uses [cached frame tables](memory.md#cached-frame-tables).
For six groups of 40 generated frames in Node, median cold alignment time across six measured
rounds fell from 26.36 to 1.69 ms for cats and 25.23 to 1.03 ms for dogs. Warm times were
0.32 to 0.22 ms and 0.26 to 0.14 ms respectively. Headings and sampled coordinates matched.

[Raw offsets](../../../web/petz/native-raw-frame-offsets.js) read the selected signed coordinates
directly after the alignment callback. In two alternating comparisons, 1,200 first-use offsets
took a median 46.5 and 38.2 ms through the row tables, compared with 2.9 and 2.8 ms through the
packed bytes. For 9,600 warm lookups the medians were 38.8 and 28.5 ms versus 17.0 and 17.4 ms.
All three coordinates agreed for every lookup. These are isolated timings, not game tick rates.

## Ballz lines, the raster and display copies

In a 300-update profile of the saved test cat pair (Node), the Ballz drawing loop was 29.7% of update time: lines
38% of it, circles 30%. The line surface routine made about fifteen closures per line, and the raster built a
scanline accessor object on every fuzzed line. In the browser, drawing and publication were 43% of an update (44%
in the earlier traced run); the display copy (StretchBlt) was 2.1%, mostly copying into a staging buffer. On the
main thread publication was 45.5% (pet Ballz drawing 21.6%) and the record field getter 8.0% self time; in the
worker publication was 42.9% and the pet update 34.0%.

- The line and surface line routines (45a570, 4684a0) and the circle texture window (4643d0) use module functions
  over one state object per call. Reads, calls and writes keep their order. The `+c` output record is still made
  where it was: a later projection at that offset reuses it, which matters once a callback has replaced the heap's
  view methods.
- The raster's fuzz path (468470) makes the scanline accessor object only when the fuzz vector grows.
- Equal-format StretchBlt/BitBlt copies read source rows in place when every row lies in the source bytes and the
  destination is the display or another buffer. Other copies keep the staged copy.
- Actor rotations are validated without a key array and closure per call, and `rotateNativeActorPoint` runs both
  stages on scalars.

| Measure (Node, cat pair, 300 updates) | Before | After |
|---|---|---|
| Sampled allocation under the update | 3,408 MB | 3,054 MB |
| From the Ballz drawing loop | 1,148 MB | 834 MB |
| Scavenges | 371 | 347 |
| Drawing loop, share of update time | 29.7% | 28.8% |

The machine was at 65–100% load. A browser profile before the change gave a median update of 63 ms (p95 87 ms)
with profiling on.

Browser comparison of the tree with and without the three changed files: two sessions of six interleaved rounds,
both runtimes, the cat pair in the Family Room, 300 updates, with 73–100% machine load.

| Median of runs | main, after | main, before | worker, after | worker, before |
|---|---|---|---|---|
| Update median, ms | 57.2 | 60.7 | 67.3 | 72.4 |
| Update p95, ms | 88.5 | 83.6 | 119.3 | 117.1 |
| Updates per second | 15.9 | 15.6 | 12.9 | 12.1 |
| Publication median, ms | 27.4 | 28.4 | 32.8 | 35.8 |
| New frames per second | 16.1 | 15.8 | 38.0 | 35.5 |

Adjusted for load, the difference is within about ±3% of update time (residual spread 6–8 ms per run; each 1% of
machine load adds 0.7–1.8 ms), so the browser result cannot confirm or rule out the Node gain. Neither runtime held
20 updates per second or 60 frames per second at that load; a quiet machine was not available. No presented frame
was skipped. The worker runtime showed only translation in-betweens: pose in-betweens stay off while updates exceed
50 ms.

Left by these changes: circle bodies and the pen (458740), with per-ball closures, rotation arrays and two checked
pointer writes, about 3% of a browser update; stack frame registration (`register`, 4.5% of publication, about 15%
of the kernel's allocation); the megamorphic record field getter (7.4% of a browser update). The frames, the pen
and the rotations are taken up in [Ballz drawing cost](ballz-drawing.md#bookkeeping-around-each-primitive).

## Worker sound

### Page calls per play

In the worker runtime a repeated play cost 35 synchronous page calls, an ended source 10 and a stop 16 (an earlier
count gave about 24 per play, half of the worker's sound time). Of the 35, 11 came from V8's proxy invariant check,
which read the remote AudioContext's property descriptor through two proxy layers. `startBrowserSoundGraph` builds
the source, splitter, two gains and merger, connects them, sets rate and gains, reads `currentTime` and starts the
source in the former order; a failed start disconnects what it built. The worker runs it, and
`disconnectBrowserSoundNodes`, on the page in one call each through an `audioSound` root, and the main runtime runs
the same functions locally. A play costs 3 page calls, an ended source 1 and a stop 4. The ended handler is one per
buffer and receives its source, so plays do not leak a closure each. The remote AudioContext's proxy target is
local; like a page AudioContext, it reports no own properties. Page arrays marked with `browserRemoteCopy` cross by
copy; other page arrays still cross by handle.

### Sound starts do not wait for the page

Each sound start still waited for the page. A play read the page AudioContext's `state` twice, then called the page
sound helper to build and start the graph (one call per sound). A buffer's first play also created its page
AudioBuffer and copied the samples. A graph's end disconnected it with another call, and a new buffer's
SetFrequency read `currentTime`. A worker profile found 2.32 s of 2.44 s in `receive` on the footstep path: 13.6%
of update time was the worker waiting in `browser-remote-channel.js` for the page to start footstep sound graphs,
about 8 ms per update under load. How long each wait lasts depends on how busy the page is.

**What native code reads after a start.** The original CDxSound (`42eeb0`..`432c10`) reads these buffer methods:
Play's HRESULT (`+30`), Stop (`+48`), GetStatus (`+24`, in FindBufferToUse `432450` and PauseAll `431370`),
SetVolume, SetPan and SetFrequency (`+3c`/`+40`/`+44`), and Lock/Unlock in InitDSBuffer `431f40`. It also waits on
the stop-notification events. GetCurrentPosition (`+10` on a buffer) is never called, and the port's platform
rejects it. Every value in that list comes from worker state: Play returns 0 or E_INVALIDARG from its arguments and
the buffer record, GetStatus from the record's play and loop flags, and notifications from Stop or from the page's
`ended` event, which was already posted. The page's start time only feeds the buffer position after a Stop, a seek
or a SetFrequency on a playing buffer. That position sets the next start offset, which the page sees but native
code does not.

**Changes.**

- `browser-remote-objects.js`: `later(target, method, args, results)` queues a page method call in order with the
  queued property writes. The worker names the result objects in advance with negative handles. The page registers
  the results under those handles, counted as sent once, so releases and identity work as before: the `ended`
  callback still receives the same source proxy. A failed queued operation is reported as before when a synchronous
  call carries it. When it was posted, the page posts the failure back, and the worker throws it in its next task,
  where the former end-of-task flush threw it.
- `browser-remote-channel.js`: `post(message)` leaves a message in the shared slot and returns. The worker's next
  use of the slot waits until the page has taken it. Inside a call (a nested page call being served) a post becomes
  a call. The page runs a posted message outside any worker call. `drain()` serves it before the page handles any
  later worker `postMessage` message (a command result, a snapshot, a frame). The end-of-task flush of queued
  operations is posted.
- `browser-remote-audio.js`: with `later`, the page buffer, its `copyToChannel` calls, the graph start (`begin`) and
  the teardown are queued. The start time stays in a page object `{started}`, which is read only when a position is
  computed: that computation reads `currentTime` from the page anyway. With a shared word, `state` comes from shared
  memory. The page writes the word on `statechange` and whenever it serves the worker. A state outside the list is
  still read from the page.
- `browser-audio-platform.js`: SetFrequency reads `currentTime` only for a playing secondary buffer, the only case
  where the start time is used.

A footstep's Play, its graph's end and a burst of starts in one update make no synchronous page call. A Stop of a
playing buffer still makes three or four: `currentTime`, the start time (once per graph), and `source.stop()`. Its
teardown is posted.

**Exactness.** Native return values, events, buffer state and the page commands (with their order and offsets) are
unchanged when the page runs the queued commands at the same page time. The page runs a start when it takes the
queued operations: at the worker's next synchronous call or end of task. The page time it records is the time it
actually started the source, so later positions stay correct. There are two remaining differences, and each needs a
race or a page failure. First, a state change the page has not yet observed (no `statechange` event and no serve
since the change) is seen by the next read, not by the current one. Second, a page exception in a start is reported
by the call that carries it, or after the task, instead of by Play. Either way the application fails. The inputs
rule that exception out: they are validated, the source is new and the offset is not negative.

**Measured.** Worker profiles of 300 Family Room updates with the cat pair, as a share of update time. "Waiting"
means the worker is blocked on the page channel.

| Run | Waiting, all | Waiting on sound |
| --- | --- | --- |
| The profile that found the waits | 13.6% | 13.1% (2.34 s) |
| Four runs before the change | 0.8–1.4% | 0.2–0.6% (83–214 ms) |
| Four runs after the change, interleaved | 0.3–0.5% | 0.0% (0–1.7 ms) |

How long the page takes to answer varies a great deal. In the four runs before the change it answered quickly, so
the sound waits were small there too. After the change, the only remaining per-update wait is `getForegroundWindow`
(`acquireDisplay`), at 0.3–0.5%.

Update time could not resolve the change. The machine was at 100% load in every run, and a single run's update
median ranged from 87 to 153 ms. Five interleaved worker pairs gave a paired update-median difference of +1.5 ms
(range −63 to +40). Two more pairs, with profiling on, gave −9.4 ms (−11.7 to −7.1). No presented frame was
skipped. Interleaved page sessions of the tree with and without these files admitted both cats 32 of 32 times each
(see the harness pitfall on awaiting an import in
[known harness pitfalls](../../testing/environment.md#known-harness-pitfalls)). The checks are in
[the sound start checks](../testing/performance-update-passes.md#update-cost-eighteenth-pass-checks); the cost of
playback itself is in [poses, physics, scripts and sound](update-cost-pets-and-dispatch.md).

## The worker runtime on a loaded machine

On the loaded machine the worker runtime is 1.2–1.5 times slower than the main runtime on the same update, with
0.4–1.4 ms per update blocked on the page channel. The renderer process's CPU time (`Performance.getMetrics`
ProcessTime, all its threads) explains most of the main runtime's update time (wall/CPU 0.77–0.95) but not the
worker's (1.08–1.27, and up to 2.6 in single sessions of the
[outdoor scene](update-cost-scenes-and-weather.md#per-sprite-passes-in-the-outdoor-scenes) runs): against the main
runtime's ratio, roughly a quarter to a third of a worker update passes without the renderer running, although the
worker is not waiting. The worker also does 5–20% more work per update than the main runtime (the page thread's
7–17 ms of channel service and presentation). So the gap is mainly the worker thread not being scheduled while the
machine is saturated, which page code cannot change; a likely cause is the browser giving the renderer's main
thread a higher scheduling priority than a dedicated worker's (not verified: it needs an idle machine or per-thread
CPU times, which the page cannot read). No exact port change was found for it.

## Smaller changes, and changes not kept

- **Neutral-graph transition search:** cells are read through the word view's span, 2.4 times faster. It caused
  one-off 40 to 90 ms updates after admission.
- **Sound cache:** a slot's name is read once per compare instead of rebuilt for every byte; the shared source name
  stays live per byte.
- **Wave conversion:** non-overlapping ranges are copied in one call.
- **Stack words:** cached views skip the repeated checks while the heap's methods are its own.
- **Sprite copy helpers** are module-level: `copy` deopts went from 106 to 63 per 150 updates. Two sprite-copy
  closures still deoptimize when a byte count is not a multiple of 4 (about 84 times per 150 updates, a few ms in
  total).
- **Deoptimizations not changed.** `decodeNativeBase64` deopts in a loop only in Node; the browser does not. A fix
  for the `encode`/`copy` deopts (wrong call target) worked in Node but not in the browser (107 of 119 deopts
  remained), so it was removed.
