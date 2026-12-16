# Update cost: record reads, the memory layer, pose geometry and the tick

[Documentation](../../README.md) | [Performance](README.md)

What one world update cost before the drawing kernels existed, where that cost sat in the storage layer, and the
exact changes made to record field reads, to the runtime memory layer, to actor construction, to pose geometry, to
the Ballz draw order and to the per-tick world checkpoint. Each set of changes was measured as a whole; the sets,
their results and what each left are in [measured effect](#measured-effect-of-each-set-of-changes). What was tried
and removed is stated with its subject.

All figures come from one development machine with 12 logical processors that ran other work during the
measurements; its load is given with each set. The comparisons are of two trees that differ only in the changed
files, run alternately: A is a copy of the tree with the changed files reverted, B the same copy with them, each
with its own `petz` folder and bundle. Three measurements recur:

- the *Node cat-pair observation*: the saved test male and female cats, 300 updates, process CPU per update, paired
  update by update between runs. Process CPU time on Windows is counted in 15.6 ms steps, so single medians move in
  whole steps;
- the *browser bench*: the saved test male cat in the Family Room, four arms, 100 warm updates;
- the *real page*: the served page with both cats out of the Case in the Family Room, 200 updates per run unless
  said, in the worker runtime and with `?runtime=main`.

The figures of an unloaded machine are in
[measurements on a quiet machine](profiling.md#measurements-on-a-quiet-machine): a two-cat update of
about 60 to 67 ms, of which about 40 to 45 ms is outside Ballz drawing. The checks are described in
[performance checks](../testing/performance.md).

## Where an update's time went

### Before these changes

Real page, the tree before any change of this page, machine at 90 to 100% load throughout:

| Runtime | Median | p95 | Updates per second | Page-thread CPU per update |
| --- | --- | --- | --- | --- |
| `?runtime=main` | 189 to 204 ms | 256 to 276 ms | 4.5 to 4.7 | 188 ms |
| worker (default) | 199 to 458 ms | 308 to 822 ms | 2.0 to 4.1 | (worker thread) |

The game therefore ran at about a quarter of its intended speed. On the main thread the page thread's CPU time per
update (CDP `ThreadTime`) was within a few percent of wall time, so the cost is real CPU work, not preemption. A
worker profile (taken through a browser CDP session attached to the worker target) matched the main-thread profile;
worker-specific costs were about 3% (remote calls, mostly `drawTextA`) and 2% (in-between frame capture). The first
worker run's 458 ms median was load noise.

The main-thread profile of these updates: frame publication 52% (Ballz pet drawing 37%: circles 14%, line pens 11%,
pen preparation 4%); pet update 31%, of which script pops computing frame geometry were 24% (cartesian pose
geometry 12%); footprint construction, use and destruction about 10%; GC 5%. By file, `native-runtime-memory.js`
had 22% self time and `native-actor-storage.js` 17%.

Call counts in the Node cat-pair observation, per update: 193,000 `locate`, 107,000 checked `bytes`, 115,000 record
field reads and 28,000 writes, 52,000 pointer resolutions, 1,200 registered automatic frames (2,400 fresh record
projections) and 5,100 new WeakMap entries.

The cost is not concentrated: it is roughly 500,000 checked memory operations per update (record field reads and
writes, owner lookups, pointer resolutions and automatic frames), each taking 100 to 300 ns in the browser, spread
over hundreds of routines. Making each operation cheaper gives about 10% per set of changes. Reaching 50 ms needs
fewer checked operations in the hot routines, not cheaper ones: for each of the largest routines (per-pet Ballz
drawing, pose geometry and frame sizing, script pops, footprint construction and use), validate the records'
owners, layouts and pointer slots once per call and then work on the raw bytes, falling back to the checked path
whenever validation fails. Each such path needs its own differential gate (frame hashes, pixel and pose-frame
tests). That is the pattern of [pose geometry](#pose-geometry-on-raw-bytes) here and of the
[Ballz drawing spans and kernel](ballz-drawing.md).

### Outside Ballz drawing

Real page, worker runtime, 200 updates, CPU profile of the worker target, on a copy of the committed tree
(`f2fe85f`). Shares are of the world update and overlap: footsteps are reached from pet script pops, and footprint destruction from scene changes. One 1.6 s
sample, a stall of the whole worker thread, was capped at 20 ms before counting.

| Block | Share |
| --- | --- |
| Ballz pet drawing (two draws) | 35% |
| Pet updates (script pops, state machines) | 23% |
| Frame publication outside Ballz (case, toys, banner text, blits, dirty rectangles, in-between capture) | 21% |
| Footsteps and footprints (construction, initialization, sound, phase, destruction) | 9 to 10% |
| Pose cache (`GetCartesianCoordinates`), all callers | 6.4% |
| Family Room toy phases (mostly Alpo physics) | 4.8% |
| Mouse lair and mouse | 3.7% |
| Case phases, scene changes, scene order | 2 to 2.5% each |

By file, `native-runtime-memory.js` had 23% and `native-actor-storage.js` 18% of self time, spread over hundreds of
call sites; no single caller of a record accessor had more than 1.4%. The largest contained items were the Ballz
draw order's bubble sort (2.9%), interior-view record accesses (1.9% self in the access closure), the in-between
capture (2.0%), remote audio calls for footstep sounds in the worker (1.5%) and dirty-rectangle merging (2.7%).

In the Node cat-pair observation, a count over 100 updates gave per update about 52,000 `bytes` calls, 990 new
interior byte views (each a typed array and a `WeakMap` entry, about 1 µs), 1,190 automatic stack frames, 210 heap
allocations, 1,390 record-view sets and 1,900 record projections. Most stack frames belong to Ballz drawing: pen
preparation, line pens, surface lines, filled circles and circle textures, 116 to 184 each.

### Record reads per update

A count on the real page over 103 worker updates gave, per update, about 24,400 scalar DWORD field reads, 20,900
pointer-slot reads, 9,900 scalar DWORD writes, 2,300 pointer writes, 1,900 byte reads and 250 word reads.
Microbenchmarks of the same record code in the page's engine (headless Edge 156) and in Node 20:

| Field read | Edge, one receiver shape | Edge, 32 shapes | Node, one shape | Node, 32 shapes |
| --- | --- | --- | --- | --- |
| Byte | 11 to 18 ns | 70 to 77 ns | 12 to 19 ns | 68 to 75 ns |
| Scalar DWORD | 15 to 20 ns | 78 to 81 ns | 17 to 28 ns | 82 to 103 ns |
| Pointer slot | 25 to 35 ns | 100 to 125 ns | 46 to 60 ns | 122 to 167 ns |

The two engines disagree on memory-layer changes, and only the page decides: Node does not show the receiver-shape
cost the same way, so Node pairs alone cannot judge such a change.

## The record field accessor

The design of the accessors is in [native record accessors](native-records.md#native-record-accessors); this
section is about what one field read costs.

**Fast prototypes** (`native-actor-storage.js`). All field accessors used to live on one prototype, which also had
its `constructor` deleted. V8 keeps such an object in dictionary mode, and a microbenchmark showed each accessor
read through a dictionary-mode prototype costing about 100 to 230 ns, against 2 to 7 ns on a fast prototype. The
accessors are spread over a fixed chain of 32 class prototypes, at most 1,000 each, built once by class extension
(re-linking or deleting later also forces dictionary mode). Records are created with `Reflect.construct`, so only
the state class's constructor runs. `constructor` is assigned `Object` instead of deleted. Lookups find the same
accessors, and the fallback Proxy is still the end of the chain.

**Receiver shapes are the lever.** Records gain own properties (embeds, aliases), so each field accessor, which
every record of every layout shares, sees many shapes (the 32-shape columns above). Its first step, finding the
record's state through a private-field brand check and load, took most of the cost.

**Record state lookup** (`native-actor-storage.js`). Every record carries its state under a module-private symbol as
a non-writable, non-configurable own property, equal to its private `#state`. Field accessors read that property,
one lookup, for all receivers. Forwarding Proxy and `Object.create` receivers already took this path, through the
same single property read. The eligibility guards (`nativeHeapRecordHasDirectFields`, the copy and scalar-write fast
paths) keep the private brand check. In Edge, field reads over 8 to 32 receiver shapes cost 30 to 45% less.

**Lifetime flag** (`native-runtime-memory.js`, `native-actor-storage.js`, `native-draw-spans.js`). A heap base
allocation's record projections and `nativeRuntimeSpan` spans receive `life`, an object whose `freed` the heap sets
when it releases the allocation. Their access closure only checks the allocation's freed flag and returns its bytes,
and these callers discard the bytes. Record fields and the span helpers (`spanInt`, `spanWord`, `spanByte`,
`spanSetInt`, `spanSetByte`, `spanPointer`) therefore call it only once `life.freed` is set, and the call raises the
same failure. Each call site had seen thousands of distinct closures, so the skipped call was never inlined. Records
over other storage, or made while the heap's `createByteAccess` was replaced, keep `life: null` and call their
access on every field.

**What does not help.**

- *A bitmap for the pointer-slot sets.* A DWORD field read costs about 17 ns in Node against 5.5 ns for a byte read,
  mostly the `Set.has` lookup. In Edge a scalar DWORD read costs only 2.5 to 3 ns more than a byte read, so the
  lookup is about 0.2 ms of a 60 to 70 ms update. A per-layout bitmap would also need a `Set` subclass in place of
  the public sets (callers add and delete slots directly) and the copy fast path's guard against a replaced
  `Set.prototype.has`. Not done.
- *A string-named state property* (tried, removed). An Edge microbenchmark (headless Edge 156, one call site, 32
  receiver shapes) found that the record state lookup by symbol (`value[STATE]`) is a keyed megamorphic load. The
  same lookup by a string-named own property cost about half as much: a scalar DWORD read went from 68 to 75 ns to
  34 to 40 ns, a pointer read from 68 to 84 ns to 48 to 60 ns, and a write from 54 to 67 ns to 35 to 39 ns.
  One-shape reads were unchanged. On the page, the getter's self time did not move: 5.3 ms against 5.5 ms, and 4.4
  against 4.5 ms, per update in two profiled pairs. The getter's page cost is therefore not the state lookup. The
  profile cannot divide it further: samples in optimized code fall on the accessor's single source line. Remaining
  costs are the megamorphic dispatch at the call sites and the uninlined getter body, which only fewer field reads
  remove.
- *A last-receiver cache for the state lookup* (tried, not used). Over the cat-pair observation in Node, 61% of
  field accessor calls had the same receiver as the previous call. In Edge a hit saved about 20 ns at 32 shapes, a
  miss cost about 25 ns more, and one-shape reads became slower.
- *Runtime code generation* (`new Function`) for per-layout accessor classes is not available: the page's
  `Content-Security-Policy` is `script-src 'self' 'wasm-unsafe-eval'`, which allows WebAssembly compilation but not
  `'unsafe-eval'`, and the worker gets the same policy. Per-layout code would have to be generated at build time.

## The runtime memory layer

Changes in `native-runtime-memory.js` unless another file is named:

- **Record byte views.** `nativeRuntimeByteDataView(record)` repeats the steps of `bytes(record)` on the located
  owner instead of locating it a second time.
- **Projection byte access.** `createByteAccess` for a record projection whose own owner is the allocation (set once
  by `bindView` or at construction) keeps that owner instead of locating it on every field access. Each call repeats
  what `bytes(projection)` does: the freed check, one read of `backing`, its bounds, and a fresh registered byte
  view when the backing is not a `Uint8Array`. Projections reached only through their backing keep the former
  closure. The closure's self time fell from 1.9% to 0.4%.
- **Heap entry on each allocation record.** Each record keeps its heap's internal entry, so
  `nativeRuntimeByteDataView` and `nativeRuntimeSpan` do not look it up in a `WeakMap`. Registration adds the
  sibling list to the buffer map only when the buffer has none.
- **Stack words and rectangle history** (`native-stack-storage.js`, `native-pet-update-phases.js`). Each DWORD
  access made a four-byte registered view and a DataView. Over a base allocation of a heap whose methods are its
  own, accesses repeat the freed check and use the owner's DataView. Interior storage, other indexes and replaced
  heap methods keep the former path.
- **XMemory scalars** (`native-memory-storage.js`). Each scalar access still calls `bytes(receiver)`, but it makes a
  new DataView only when `bytes` returns a different view than the previous access did.
- **Automatic-frame registration.** The allocations registered over an `ArrayBuffer` are kept in a private field on
  the buffer instead of the module's buffer `WeakMap`. Non-extensible buffers still use the `WeakMap`, and byte
  views stay in the registry `WeakMap` (see the registry stamps below). Every fresh automatic frame has its own
  buffer, so every registration had added a `WeakMap` entry. In Edge, register-and-release of a 20 to 200 byte
  frame went from 1.9 to 4.1 µs to 1.7 to 3.4 µs. A fresh `Uint8Array` with its `.buffer` alone costs about 0.8 µs,
  and small frames (64 bytes or less) cost more because their buffer is created on first access (the kernel later
  [avoids that buffer](ballz-drawing.md#bookkeeping-around-each-primitive)).
- **Pointer tokens and pointer slots.** `pointerToken` locates a registered value once, not twice.
  `nativeRuntimePointerSlots` gives scene membership and candidate-query slot access the checked count and pointer
  reads of a live, aligned base allocation. It applies only while the heap's methods are its own; otherwise it is
  null and the checked path runs, with its failures.

Tried and removed:

- **The ownership registry in private fields** instead of the global `WeakMap`. Registration became four times
  cheaper in a microbenchmark, but lookups slowed by as much: no change in the browser profile and 6% slower in
  Node.
- **Registry stamps.** The heap's two registry WeakMaps (byte view to allocation, buffer to sibling allocations)
  were replaced, for byte storage the heap registers or creates, by a private field on the typed array or buffer. A
  WeakMap stayed in use for other values and for storage that is not extensible. Node gained the most: the cat-pair
  observation's CPU time per update fell to 0.904 of A (paired median; sum 0.887), and the virtual-time check's
  Adoption entry went from 4.0 to 2.5 s. In Edge, registering and releasing a frame became 1.4 to 2 times faster. On
  the page, however, the brand check on byte views of many shapes (Ballz and XMemory allocations carry their own
  accessor properties) slowed every lookup. Per update, `bytes`, `readPointer`, `writePointer`, `pointerToken`,
  `nativeRuntimeByteDataView` and `bindView` each took 0.25 to 0.8 ms longer, while registration took 0.3 ms less.
  Three 400-update pairs of real-page runs had medians of 65.7, 64.2 and 58.7 ms without the stamps and 68.6, 66.1
  and 72.1 ms with them (the runs with them also had the record state lookup). The buffer-only stamp, which keeps
  byte views in the WeakMap, is the automatic-frame registration above; its first Edge microbenchmark
  (registration 2.2 to 1.4 to 1.7 µs) was too noisy on the loaded machine to judge.

Considered and not done:

- **Pooling automatic stack frames.** A pooled frame would reuse one registered byte view, so a stale reference to a
  released frame would become valid again instead of failing. Most registrations are in Ballz drawing in any case.
- **Fusing `nativeRuntimeMemoryFor(p).readPointer(p, o)` pairs.** Each pair locates `p` once in
  `nativeRuntimeMemoryFor` and again in `word`, so fusing saves one `WeakMap` lookup per call. That is at most about
  0.5 ms per update, spread over about 158 call sites in many modules.

## Actor construction and scene vectors

- **Shared Fudger aliases** (`native-actor-storage.js`, `native-script-sprite-construction.js`). Every non-sprite
  actor exposes its 59 Fudger records as 2,714 absolute names on the execution record. Actor storage defined each as
  an own accessor with two new closures, and ScriptSprite construction read each twice and redefined it with two
  more. The names are shared accessors on three class prototypes between the execution record and the record
  prototype; each reads the actor's own Fudger record (found through the record state), exactly as the closure did.
  ScriptSprite's `alias` returns early only when `nativeActorHasFudgerAlias` confirms the owner inherits the
  identical alias (no own property, same Fudger record and property); plain test owners still get own aliases.
  Observable differences: these names are inherited rather than own, so `Object.keys(execution)` does not list them
  (`in` and `for...in` still do), and the direct-field fast paths accept execution records for names that are not
  aliases.
- **Fudger construction** (`native-script-sprite-construction.js`, `native-actor-storage.js`).
  `nativeActorHasFudgerAliases` checks all 46 aliases of one Fudger at once, and is equivalent to 46
  `nativeActorHasFudgerAlias` calls. When it holds, the 46 constant stores go through
  `tryWriteNativeHeapRecordScalars`: one lifetime check, then the same width rules and accessor definitions as
  ordinary stores. This helps footprints, which build an actor for every footstep, and the 320 weather particles of
  the first update.
- **Scene slots** (`native-runtime-memory.js`, `native-scene-membership.js`). Indexing `pointerWords(storage)` built
  one accessor per element (a `defineProperty` each) for every fresh scene vector, and `at`/`put` called it twice.
  When the heap's byte and pointer methods are its own (`nativeRuntimePointerWordsAreDirect`), slots are read and
  written with `readPointer`/`writePointer` after `pointerWordCount`, which performs `pointerWords`' checks. Error
  messages and order are unchanged.
- **Alpo ID passes** (`native-alpo-id-allocation.js`). `getUniqueId` rescans every snapshot actor after each
  collision. The first pass still reads every ID live; later passes compare the IDs read in that pass, since nothing
  in the loop writes or calls out.
- **Alpo ID snapshots** (`native-alpo-id-allocation.js`). Snapshot and registry slots are read and written with
  `readPointer`/`writePointer` after `pointerWordCount`, as the scene slots are. This replaces building a
  `pointerWords` accessor array for every new snapshot backing. The reserve copy uses the same path when both
  backings are heap storage holding the copied words. Arrays and replaced heap methods keep the former path. (The
  later change to the slots themselves is in
  [GetUniqueID slots](update-cost-pets-and-dispatch.md#getuniqueid-slots).)

Footprints as a whole were considered and left: each footstep constructs, initializes, enumerates, sounds and later
destroys a complete Alpo actor (9 to 10% of a worker update). The cost is the generic actor-construction,
scene-enumeration, ID-snapshot and candidate-query machinery, each under 2.5%, and the original per-addition scene
walks.

## Pose geometry on raw bytes

Before this change the Node cat-pair profile (300 updates) attributed 15% of each update to the Cartesian pose cache
(`GetCartesianCoordinates`), almost all of it in `computeCartesianPoseGeometry`: raw difference frames 4.4%, frame
pose 3.5%, initial frame sizing 2.8%, bounds 1.5%. Script pops were 25% of the update, and most of that was this
pose work, reached from `moveStackPlaybackRect`, gaze targets and stack playback.

**Pattern.** Each routine keeps its checked code unchanged and gains a validation step at the point where its loop
starts. Validation only reads, and any failure or exception in it selects the checked code. It requires:

- canonical storage: the Ballz receiver, BallFrameEx and Cartesian records must be allocations decorated by
  `native-ballz-storage.js` whose accessors are still the decorating ones (`nativeBallzAccessorsIntact`). Cartesian
  points must be the frozen arrays of `createNativeCartesianRecordStorage` (`nativeCartesianRecordData`), and raw
  frames must be frozen `createNativeRawFrameStorage` objects (`nativeRawFrameStorageData`);
- every index the loop reaches must be in range, and every value the checked code range-checks must be valid. For
  example, sizing falls back when an inactive ball precedes the first active one, because the checked code then
  needs `initialScratchZ`;
- the bytes the loop writes must be disjoint from every value read once before the loop (receiver counts, parameter
  record, `field544`).

The fast loop then performs the checked loop's reads and writes, in the same order, on the record DataViews. Errors
that the checked loop can still raise inside the loop come from shared pure helpers, such as out-of-range head
angles in `rotateHeadPoint` or actor rotations in `rotateNativeActorPoint`. These are raised at the same point,
after the same partial writes.

**Changes.**

- **Pose geometry.** Raw paths in `native-initial-frame-sizing.js`, `native-frame-bounds.js` (the accumulation
  loop), `native-frame-pose.js` (the added-ball and head loops; projections and tilt stay checked) and
  `native-raw-frame-composition.js` (base copy, difference loop, size-change output loop and blend loop). The base
  copy becomes one forward copy of `[0, 14 + 10 * count)`, which is what the checked 4-byte packed copy writes when
  the frames are disjoint.
- **BallState projections** (`native-heap-frame-geometry.js`). Each pose lookup built a new 77-accessor pose state
  over actor+3084 or +31b8 (1.4% of the update in `fields`). One projection per allocation and base is reused; its
  accessors read and write the actor's bytes, and the actor's lifetime is still checked on every lookup.

The later changes to the pose cache's hit and miss paths are in
[poses, physics, scripts and sound](update-cost-pets-and-dispatch.md).

### Cached tilt and tongue coordinates

The [tilt calculation](../../../web/petz/native-frame-pose.js) reads the
three signed rotation bytes of one reference ball. The
[tongue correction](../../../web/petz/native-raw-frame-composition.js)
reads pivot and endpoint coordinates and copies the pivot in groups of
four, four and two bytes. The order matters when the base aliases scratch.
Both paths use the live data view of a packed frame and keep ordinary row
access for other frames and invalid indices.

On a cached 67-ball walking frame, the first tilt read avoided two
67-element arrays. The tongue correction avoided nine across its inputs.
The [regression tests](../../../tests/petz/native-pose-raw-paths.test.mjs)
cover signed reads, repeated changes, overlapping scratch and the bytes
written before an invalid index fails.

A paired comparison checked frame bytes, pose state and callback sequences
for 32 tilt, 20 tongue and four ordinary cases. With fresh input frames,
median tilt time fell from 35–41 to 6–7 microseconds and tongue correction
from 190–223 to 26–38 microseconds, including both fixture construction
orders. With reused frames, tongue correction took 39–48 versus 18–25
microseconds. Ordinary differences favoured whichever fixture was created
first, including when both used the same code.

Two isolated Family Room runs used the same generated household with
20 presentation FPS, 110 settling updates and 240 requested updates.
The [drawing measurements](ballz-drawing.md#full-bitmap-and-texture-scans)
describe the same asset loading and process limits. The job peaks were
2,082 and 2,185 MiB. No skipped presentation was reported.

| Pets | TPS | Median / p95 update (ms) | Over 50 ms | Presented / published | FPS | Native heap / browser MiB | Machine CPU (%) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 20.00 | 19.5 / 32.6 | 3 / 243 | 243 / 243 | 20.00 | 60.2 / 1,349 | 16 / 11 |
| 10 | 17.25 | 52.6 / 83.1 | 152 / 242 | 240 / 241 | 17.17 | 75.4 / 1,831 | 36 / 47 |
| 2 | 19.97 | 20.3 / 34.0 | 3 / 241 | 242 / 241 | 20.05 | 61.0 / 1,374 | 26 / 46 |
| 10 | 11.24 | 81.5 / 119.7 | 242 / 242 | 240 / 241 | 11.20 | 75.7 / 1,859 | 58 / 59 |

The median outside publication with ten pets varied from 38.5 to 59.6 ms.
The measured savings in individual pose operations are too small to
explain that variation. Neither run sustained 20 TPS.

## Ballz draw order

`native-ballz-draw-order.js` (458310). The adjacent-exchange loop and the shading loop validate once: the
BallFrameEx's +544 accessor is the decorating one, the frame and its Cartesian points are live base allocations of
a heap whose methods are its own, and the Int32Array members the loops write (+9a20, +a220, +aa20) do not overlap
the +544 word, the points, the +150 DWORD or the +9cc cells. The loops then read depths from one DataView over the
points. Each comparison previously located the frame and the points twice and built a DataView. Element checks
(`integer`), conversion failures and DataView range errors are raised at the same point. Its share fell from 2.9%
to 0.13% of the update.

### Surface access for facial details

Whiskers and clipped and rotated circles use the
[draw spans](../../../web/petz/native-draw-spans.js) for surface pixels and
stride. Each request checks the current surface again because a callback can
change its method table or storage. A heap with custom accessors keeps the
record path. In four paired Node samples of 8,000 whisker lines on a 64 by 64
surface, median drawing time fell from 25.3 to 15.0 ms with identical pixels.
This measures the raster routine alone.

## Smaller changes, and changes not kept

- **Wave copies** (`native-sound-wave-playback.js`). The DWORD-then-byte copy made two subviews and a
  `Uint8Array.from` per four bytes. Separate, in-range storage is copied with one `set`; overlap or an out-of-range
  size keeps the loop and its partial-copy access violation.
- **Rotation helpers** use a `trig()` table and scalars.
- **In-between capture comparison** (tried, removed): comparing the capture's clip rectangles four bytes at a time
  (`browser-frame-motion.js`). Masks and owner maps were identical, but the capture's share stayed at 2.0%: its
  samples fall on the function as a whole, and the per-actor allocations and copies may matter more than the
  comparison. The capture (`before` and `after`) costs about 1.6 to 1.9 ms per update. The translation in-between
  frames at 40 and 60 FPS depend on it, so it cannot be skipped without losing them; its cost is the per-pixel
  comparison of each actor's clip rectangle.
- **Asynchronous remote audio calls in the worker** (not done here). The footstep sound's synchronous page round
  trips are about 1.5% of a worker update; each sound play makes several (1.3 to 2% of an update), and each
  `stretchBlt` reads the canvas size remotely (about 0.6%). The sound starts were changed later
  ([worker sound](update-cost-longest-updates.md#worker-sound)).
- **`drawTextA`** in `browser-font-platform.js` reads the clip rectangle's four fields for every glyph pixel, and in
  worker mode it accounts for most of the remote calls per update (about 3%). Observed, not changed here.

## The tick: the world checkpoint and the option platform

The cost of a tick is more than the cost of its update. Every shell timer callback ran `checkpointWorld()` after
the update: a full Host::Save of every Host into staged option storage. A worker profile (the saved test male and
female cats in the Family Room) measured it:

- it took 26% of worker samples, about 19.5 ms per tick on top of a 65 ms update, so the game ran at 9.9 updates
  per second;
- most of that was `browser-option-platform.js` parsing the registry key's JSON record on every registry call and
  stringifying it on every write.

The platform keeps each parsed record with the exact text it came from.

- It reuses the record only while `getItem` returns that text, and never mutates it: writers build a new record and
  keep it after `setItem` succeeds.
- An unchanged set still calls `setItem` with the stored text.
- Keys files store the joined bytes, which is the same text as `JSON.stringify`.

With this the checkpoint costs about 5.7 ms per tick; the rest is the native save itself. The checkpoint was later
moved to idle time or once a second (see
[pacing and the draw path](presentation.md#between-updates-the-refresh-checkpoint-and-the-wake-up)) and made cheaper
([the refresh checkpoint](update-cost-case.md#the-refresh-checkpoint)).

Measured together with the pointer slots, the single `pointerToken` lookup and the rotation helpers, on the real
page under 50 to 90% machine load, so the numbers show direction only:

| Runtime | Updates per second, before → after |
| --- | --- |
| Worker | 6.5 → 9.2; 11.1 → 12.6 |
| Main thread | 12.3 → 14.6; 13.8 → 15.4 |
| Worker, quieter machine, option cache only | 13.7 → 16.3 (tick interval median 72 → 60 ms) |

Node paired wall time is 0.97 of before. Frames, goal/plan lines, the virtual-time hash `4100639181` (both
runtimes), the pose test and the petting test are unchanged
([checks](../testing/performance.md#seventh-update-pass-checks)). Updates stayed at or above 50 ms under load; the
record field getter and `bytes` remained the largest self-time items, spread over hundreds of call sites.

## Measured effect of each set of changes

Every set below left the same whole-game results on A and B: the cat-pair observation at 300 updates gives identical
per-update frame hashes (681 frames, `b426357b`) and an identical goal/plan frequency line; the virtual-time
start-up check gives final display hash `1837185183` (from the third set on, on the main thread and with
`--worker`); the in-between pose test passes. The related component tests, `tests.petz.test_server` and the
stack-provider registration test pass. For the third set the start-up check's script-reset assertion was printed,
not asserted, in both copies: on that tree it also listed `Toyz/Stick.toy`, on A as well as B. From the fourth set
on it passes as written.

### Accessor chain, shared aliases, scene slots and ID passes

The set: [fast prototypes](#the-record-field-accessor), [record byte views](#the-runtime-memory-layer),
[shared Fudger aliases, scene slots and Alpo ID passes](#actor-construction-and-scene-vectors), and wave copies.
Its differential test is `tests/petz/native-runtime-fast-paths.test.mjs`
([update fast-path checks](../testing/performance.md#update-fast-path-checks)). All runs alternate A and B at 60 to
100% machine load.

| Measurement | A | B |
| --- | --- | --- |
| Node cat pair, CPU per update, median / p95 / mean | 312 / 532 / 347 ms | 281 / 454 / 301 ms |
| Browser bench, median / p95 | 81.8 / 114.9 ms | 78.0 / 103.9 ms |
| Real page, `?runtime=main`, two cats, median / p95 | 183 / 269; 190 / 291 ms | 147 / 200; 185 / 242 ms |
| Real page, worker, two cats, median / p95 | 198 / 554 ms | 182 / 361 ms |
| First update (Adoption entry), virtual-time start-up check | 10.3 s | 4.6 s |

Paired update by update, the Node observation is 13% cheaper (median ratio 0.874; wall time 0.885) and the browser
bench 6% (median ratio 0.94, total 0.91). The real-page runs differ in what the pets do, so they show the direction
only: 4.7 to 6.3 updates per second with the changes, against 4.7 to 5.1 without. The first update, which builds 320
weather particles, fell from 10.3 to 5.9 s with the Fudger aliases, ID passes and byte views, and to 4.6 s with the
scene slots. In the real page's first-update profile, alias construction was about 30% and is gone; scene-slot
pointer arrays were the next 15%.

What it left: browser updates with two pets took about 150 to 190 ms on the loaded machine, three to four times the
budget, so the game ran at about a quarter to a third of its intended speed. In the browser bench profile,
`native-runtime-memory.js` and `native-actor-storage.js` had 39% of self time, Ballz drawing was 27 to 37% inclusive
and cartesian pose geometry about 12%. An idle machine would help by an unknown factor: the page thread's CPU time
per update equals its wall time here, so the load costs speed through shared cores rather than preemption.

### Raw pose paths, BallState reuse, Fudger stores and ID snapshots

The set: [pose geometry and BallState projections](#pose-geometry-on-raw-bytes), and
[Fudger construction and Alpo ID snapshots](#actor-construction-and-scene-vectors). For each step, A and B were
made from the same tree snapshot. Beyond the common results: the cat-pair observation over 600 updates (1,327
frames, `5f46ddc`) gives identical frame hashes and goal/plan frequencies; `native-pet-petting-original.test.mjs`
passes on both trees; in the browser bench every frame's pixels, random trace and owner invariants match across the
four arms. The differential tests are `tests/petz/native-pose-raw-paths.test.mjs` and
`tests/petz/native-construction-fast-paths.test.mjs`
([pose and construction fast-path checks](../testing/performance.md#pose-and-construction-fast-path-checks)).

Node cat pair, machine at 60 to 100% load throughout:

| Step | Before, median / p95 / mean | After, median / p95 / mean | Paired median ratio (CPU) |
| --- | --- | --- | --- |
| 1. Raw pose paths | 280 / 501 / 309 ms | 250 / 485 / 285 ms | 0.93 (wall 0.96) |
| 1 and 2. Plus BallState reuse | 235 / 453 / 270 ms | 188 / 405 / 229 ms | 0.84 |
| 3. Fudger and ID snapshots | 188 / 405 / 229 ms | 188 / 390 / 220 ms | 0.95 (wall 0.93) |
| All three | 235 / 453 / 270 ms | 188 / 390 / 220 ms | 0.815 (wall 0.765) |

In the profile after steps 1 and 2, the pose cache fell from 15% to 5.4% of the update,
`computeCartesianPoseGeometry` from 12.3% to 4.2% and script pops from 25% to 15.5%. Frame publication (Ballz
drawing) became about 60% of the update.

The browser bench (85 to 91% load) had medians of 74.4 and 72.0 ms before and 66.6 and 65.7 ms after. p95 was 111
and 97 ms before and 101 and 93 ms after. The paired median ratio was 0.92, with a total of 0.91.

First update (Adoption entry, `check_browser_application_startup.py --updates 1` in real time): 4.5 and 4.0 s
before, 3.2 and 3.7 s after. The A runs went first, so this is the direction only. In the first-update profile,
Fudger construction was 16% (6.8% of it alias checks) and Alpo ID snapshots 19%. Scene enumeration at every actor
addition (`collectOrdinals`, about 10 to 20%) is unchanged. It is the original's per-addition walk, and its
per-child reloads after the availability predicate are kept.

What it left: a two-pet update in Node cost about 190 ms of CPU on the loaded machine. Outside frame publication,
the remaining simulation cost is spread thinly. The largest items: footsteps and footprints, about 4% (actor
construction, sound playback and scene re-enumeration); raw frame acquisition and modification on cache misses
(`ModifyRawBallzData` kernels, each 0.3 to 0.6%); Alpo physics, case z-sort foot points, family-room toy phases and
scene candidate queries, each 2 to 4%. None of these is a single concentrated loop; Ballz drawing was the largest
remaining block ([Ballz drawing cost](ballz-drawing.md)).

### Draw order, projection byte access and stack words

The set: the [Ballz draw order](#ballz-draw-order) and
[projection byte access, the heap entry on each record, stack words and rectangle history](#the-runtime-memory-layer).
A is a copy of the committed tree (`f2fe85f`); B is A plus only these files. The differential tests are described
in [fourth update-pass checks](../testing/performance.md#fourth-update-pass-checks). The machine was at 26 to 81%
load (sampled before each run; the during-run average includes the measured browser), so these are directions, not
quiet-machine figures.

Real page, two cats, 200 updates per run, frame rate 60:

| Run | Load before / during / after | A median / p95 / mean (ms) | B median / p95 / mean (ms) | Updates per second A / B |
| --- | --- | --- | --- | --- |
| Worker, pair 1 | 32 to 34 / 54 to 56 / 30 to 43% | 81.7 / 127.8 / 87.4 | 79.8 / 147.6 / 87.2 | 10.71 / 10.71 |
| Worker, pair 2 | 40 to 41 / 51 to 56 / 37 to 54% | 84.1 / 124.1 / 88.2 | 75.6 / 105.0 / 78.4 | 10.64 / 11.85 |
| `?runtime=main` | 45 to 50 / 52 to 54 / 34 to 42% | 71.6 / 115.3 / 77.5 | 68.2 / 99.6 / 71.1 | 11.98 / 13.06 |

On the main thread the page thread's CPU time per update fell from 76.6 to 70.8 ms (8%); worker medians fell by
about 6% over the two pairs. The B runs also carried the removed capture comparison, whose share did not move. The
pet draw *d* was 12.1 to 12.9 ms in both trees. No run posted a `poses` message and pose capture was never switched
on.

Share of worker update samples (A, then B in two profiles):

| Routine | A | B |
| --- | --- | --- |
| Ballz draw order (458310) | 2.90% | 0.13 to 0.16% |
| Projection byte-access closure | 1.89% | 0.36 to 0.42% |
| Stack word accessors | 0.51% | 0.11 to 0.12% |
| Rectangle history reads and writes | 0.32% | 0.08 to 0.11% |
| Ballz pet drawing, inclusive | 34.95% | 33.6 to 34.3% |

Node cat pair, 300 updates, paired update by update: CPU time 0.927 and 0.949 of A (median ratio over two pairs
each), wall time 0.924 and 0.996.

What it left: applied to the quiet-machine figures, a 6 to 8% reduction would bring a two-cat update from about 60
to 67 ms to roughly 56 to 63 ms (an estimate, not a quiet-machine measurement), still over the 50 ms budget, and
far from the 33 ms (40 FPS) or 22 ms (60 FPS) at which one posed pet fits. Outside Ballz drawing, no remaining
routine was larger than about 3%; the largest groups were footprints (9 to 10% in the worker), the pose cache (6%),
case drawing (5%), toy and mouse Alpo physics (5%), remote calls in the worker (2%), dirty-rectangle merging (2.7%)
and automatic stack-frame registration (2.5%, mostly in Ballz drawing). The memory layer still had about 38% of
self time.

### Record state lookup, lifetime flag and XMemory scalars

The set: the [record state lookup and the lifetime flag](#the-record-field-accessor) and
[XMemory scalars](#the-runtime-memory-layer). The whole-game results are the same with and without the removed
registry stamps. The differential tests are described in
[fifth update-pass checks](../testing/performance.md#fifth-update-pass-checks). Real-page runs, worker runtime,
frame rate 60; load is sampled before each run and averaged during it, and the during-run figure includes the
measured browser.

| Runs | Load before / during | A median / mean (ms) | B median / mean (ms) | Updates per second A / B |
| --- | --- | --- | --- | --- |
| 3 pairs, 300 updates | 19 to 28 / 38 to 42% | 71.9, 64.3, 68.1 / 77.6, 72.2, 75.3 | 60.0, 67.7, 64.2 / 65.9, 73.5, 72.5 | 12.04, 12.86, 12.36 / 13.92, 12.68, 13.85 |
| 2 profiled pairs, 200 updates | 28 to 64 / 43 to 57% | 75.0, 77.9 / 82.6, 89.6 | 65.6, 67.3 / 70.2, 74.6 | |

Over the unprofiled pairs the median fell from 68.1 to 64.0 ms on average (6%) and the mean from 75.0 to 70.6 ms
(6%). In the profiles the world update took 75.4 and 83.1 ms per update on A and 69.9 and 68.1 ms on B. In the
record field getter, `get` fell from 5.3 to 5.9 ms to 4.6 to 5.1 ms per update, and the access closure from 0.8 to
1.0 ms to under 0.1 ms. The XMemory getter and setter together fell by about 0.6 to 0.9 ms. Some self time moved
between `bytes`, `word` and `nativeRuntimeByteDataView` as inlining changed. The pet draw *d* was 9.7 to 11 ms in
both trees. No run posted a `poses` message, and pose capture was never switched on.

In the Node cat-pair observation, CPU time per update was unchanged (paired median ratio 1.000, sum 1.002), as was
wall time (0.997).

What it left: applied to the quiet-machine figures (60 to 67 ms), a 6% reduction gives roughly 56 to 63 ms (an
estimate). That is still over 50 ms, and far from the 33 ms (40 FPS) or 22 ms (60 FPS) that one posed pet needs;
reaching 50 ms needs about 15 to 20% more. The record field getter was the largest single self-time item (about
5 ms per update), most of it the symbol lookup over many receiver shapes and the layout dispatch. The next items by
measured size: automatic stack-frame registration (about 1.9 to 2.4 ms); `bytes`, `word` and
`nativeRuntimeByteDataView` lookups (about 2 to 4 ms together), which locate the same value twice in
`nativeRuntimeMemoryFor(p).readPointer(p, o)` call pairs; the in-between capture (`browser-frame-motion.js`, about
1.6 to 1.9 ms); then footprints, the pose cache, case drawing and Alpo physics.

### Automatic-frame registration on the buffer

The set: [automatic-frame registration](#the-runtime-memory-layer) alone (the string-named state property was
measured in the same pairs and removed). Real page, worker runtime, profiled pairs of 200 updates. The differential
test is described in [sixth update-pass checks](../testing/performance.md#sixth-update-pass-checks).

| Pair | Load before / during (A; B) | A median / B median (ms) | `register` self time A / B (ms per update) | World update in profile A / B (ms) |
| --- | --- | --- | --- | --- |
| 1 | 14 / 28%; 11 / 40% | 62.9 / 64.0 | 1.73 / 1.56 | 65.3 / 66.2 |
| 2 | 22 / 41%; 23 / 29% | 69.8 / 59.7 | 2.03 / 1.30 | 74.3 / 61.5 |

Pair 2's A ran under heavier load, which lowers every B figure. Pair 1 is the fairer comparison: registration fell
by about 0.2 ms, and `bytes` and the other lookups that read the buffer list did not rise beyond noise. The gain is
under 1% of an update.

What it left: applied to the quiet-machine figures, the estimate stayed at about 56 to 63 ms, over the 50 ms
budget. Every remaining local item was 3% or less of an update: footprints, the pose cache, case drawing and Alpo
physics are each 1 to 3%, and changes of that size are below the noise of single page runs, which varied by about
5 ms per update between pairs at 10 to 40% load. The record field getter (about 5 ms) does not respond to changes
in its state lookup. Reaching 50 ms, and the 33 ms that one posed pet needs at 40 FPS, needed structural work:
fewer generic record reads in the largest routines (Ballz drawing, script pops), not cheaper individual reads. That
work is the [Ballz drawing kernel](ballz-drawing.md#ballz-drawing-kernel) and the later update-cost pages.
