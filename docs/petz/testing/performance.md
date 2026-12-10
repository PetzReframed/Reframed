# Performance checks

[Documentation](../../README.md) | [Testing](README.md)

How performance is measured and which checks guard the changes made for speed: the profiling methods, what the
timing experiments established and what they left open, the display hash used as a pixel gate, and the differential
tests of each fast path. The design of the changes is in the [performance pages](../performance/README.md); the checks
of the later update-cost passes are in [Checks of the update-cost passes](performance-update-passes.md).

Every fast path follows one rule: it runs only on storage it has validated, and a differential test runs the same
seeded work through the fast path and through the unchanged checked code and requires the same values, bytes, errors
and side effects. Timing results are never part of such a test; they are development measurements with the limits
stated here.

## Gameplay CPU sampling

`python -m tests.petz.check_browser_native_application_persistence` with `PETZ_APPLICATION_CPU_PROFILE=1` samples
the main page from Case admission until Save pets and writes a `.cpuprofile` (named for the tick count) into the
git-ignored `local/` folder, also when the gameplay interval fails. `PETZ_APPLICATION_PET_TICKS` sets the requested
number of world updates; the check reports completed pet updates separately. Open the file in the JavaScript profiler
of Chromium DevTools. Sampling adds overhead and leaves native choices untouched: the result is a development
diagnostic, not a deployment benchmark.

To rank the functions that ran during a game update, use `python -m tests.petz.room_cpu_profile worker-room.cpuprofile --stack nativeUpdate`. The report counts samples taken inside each function. It also lists long gaps between samples. In one hosted trace the first sample arrived 1.3 seconds after profiling started. Charging that delay to the first sampled function made a small helper look like the main cost of the game.

## Natural world update profiling

Per-update cost in Node is measured with a scratch copy of `tests/petz/native-pet-natural-mating-original.test.mjs`
kept outside the repository: imports rewritten as absolute `file:///` URLs, a timer around
`finish(update.updateTask())`, median and p95 printed after the loop, `PETZ_NATURAL_MATING_UPDATES=600` and the test
name pattern of the cat pair. The profiles here used the test's earlier defaults, an idle cursor at 100 ms an update;
`PETZ_NATURAL_MATING_CURSOR_EVERY=0` and `PETZ_NATURAL_MATING_STEP_MS=100` give that workload again. `--cpu-prof --cpu-prof-dir=<long path>` adds a profile (Node writes none when the
directory is a short `~` path); restrict the analysis to samples under `native-world-update.js`. The copy needs the
Python environment, the asset tree and the sibling editor repository beside it, or the fixture skips.

- A change preserves behaviour only if the goal and plan frequency line of the observation is identical before and
  after, and the per-update frame hashes are equal.
- Wall-clock time of the same code varied by more than three times when other work ran on the machine. Compare a
  reverted copy of the tree (A) with the changed tree (B) in alternating runs, measure each update with
  `process.cpuUsage()`, pair the runs update by update (equal frame hashes guarantee equal work) and compare the
  median ratio. At High process priority about 10% run-to-run variation remained under load.
- Node fixture times are much higher than the browser's. Use them for shares and A/B comparisons, not as frame times.
- The reverted copy must be a complete snapshot: copy `web`, `tests` and `server`, and link the large folders as
  directory junctions (`mklink /J`; Git Bash `ln -s` copies directories instead). `server/shared/server.py` resolves
  its web root through `Path.resolve()`, so a junctioned server folder serves the junction target's `web`; give each
  served tree its own copy.

## Measuring on the real page

These measurements use scratch Playwright scripts that are not tracked.

- **Update time.** Serve a tree with `server.shared.server.handler_for`, start the game with two pets, wait 20 ticks
  and admit any pet still in the Case. Replace `world.updateNativeApplication402f30Task` by a timing wrapper around
  `createNativeApplicationUpdate(world)` (what the shell timer otherwise calls) and record the duration and start of
  each update. With `?runtime=main`, CDP `Performance.getMetrics` (`timeDomain: threadTicks`) gives the page
  thread's CPU time per update; under load it stayed within a few percent of wall time. In worker mode the native
  context is reached through `tests/petz/native_application_context.py`, and a CPU profile is taken by attaching a
  CDP session to the worker target (`Target.attachToTarget` with `flatten: false`, then
  `Target.sendMessageToTarget`). Pet behaviour differs between runs, so alternate A and B.
- **Waiting for an imported pet.** Poll the storage check with `page.evaluate`. Playwright does not await an async
  predicate given to `wait_for_function`, and the page ignores a pet file chosen while the previous import runs; the
  game then starts without that pet.
- **First update.** Profile the page from Start to the first tick and keep the samples from the first one under
  `native-world-update.js` onward. The bounded start-up check below also reports the first update's duration as the
  first entry of `updateDurationsMilliseconds`; with `--virtual-time` that update is the same Adoption entry on every
  run.
- **Start-up.** Compare one tree snapshot with and without the change in traced pairs, using thread CPU from Start to
  the first update (the sum of `tdur` of top-level tasks in a Chrome trace). Wall-clock time from Start to the first
  tick is dominated by transport under load: it varied from 29 to 204 seconds for one tree.
- **Per-pet draw cost.** For the pose presenter's draw cost in Node, the scratch observation installs
  `world.nativeBallzPoseFrames` with `observe` and `drawn` hooks that only record `performance.now()`. This is the
  interval `browser-ballz-pose-frames.js` times for `drawCost()`; the hooks are read-only and the frame hashes stay
  identical.

## Shared producer deadline and populated delivery

`tests/petz/browser-frame-producer.test.mjs` ("native frame publication consumes the remaining pose budget") verifies
that a synchronous native publication uses up the idle budget: its fixture clock advances 45 ms during publication,
and the producer publishes the native frame and skips the pose phases. The shared deadline is taken before the
pending-surface loop and is not extended after publication. Capture policy is unchanged.

A populated run in headless Edge (a male and a female cat staying in the Family Room, 60 FPS presentation, 60 settle
and 120 measured updates, no forced weather, no profiler) passed on both runtimes: main and worker recorded 239 and
53 native in-between renders, 73 and 16 accepted pose packets with none rejected, and 105 and 21 in-between page
compositions. The two runs are independent natural trajectories, not a matched comparison, and the scheduling
estimate is not a hard execution deadline. The run does not cover the owner clean-up of the native Close.

## Instrumented timing-drift attribution

An earlier A/A timing gate (the same code twice, medians required to agree within 3%) failed, and that failure
remains unexplained: with the controlled cat pair on the main runtime, 60 settle and 120 measured updates per lane,
the medians were 20.140 and 19.4675 ms, 3.339% apart although less than 1 ms, while the 95th percentiles (31.575 and
32.690 ms) were within their limits and state, pixels, random numbers, clocks and saves matched. Three later
600-update lanes of the same pair, traced through CDP with update marks, establish only the following.

- All three lanes match in actor and display fingerprints, random-number traces, input and shutdown clocks and raw
  pet save bytes; the native Close leaves no owner.
- Timed-update medians were 22.390, 21.845 and 22.105 ms. Each update lies in exactly one renderer task; the 600
  tasks of a lane take about 30 seconds elapsed at 98.3 to 99.3% CPU. These tasks of about 50 ms include the actor
  and pixel fingerprinting of the harness, outside the timed update of about 22 ms.
- Thread timestamps at the update marks split each task's CPU:

  | Lane | Marked-body CPU total | Outside-body task CPU total | Marked-body CPU median | Outside-body CPU median |
  | --- | ---: | ---: | ---: | ---: |
  | T1 | 14.762771 s | 15.269733 s | 22.0295 ms | 24.4920 ms |
  | T2 | 14.683546 s | 14.970660 s | 21.6965 ms | 24.3525 ms |
  | T3 | 14.530268 s | 15.001192 s | 21.5635 ms | 24.3190 ms |

  About half of the task CPU is outside the marked body. No task CPU is prorated into an update, and nested event
  durations are not summed.
- Within the marked updates, garbage collection takes 27 to 43 ms and compilation, optimisation and deoptimisation
  86 to 92 ms per lane in all. Neither is a large cause of drift.

The workload is compute-bound at the task boundary. Instrumentation overhead and a different bundle prevent reading
this as a repair or an explanation of the failed gate.

## Observer cost and endpoint timing

A marked diagnostic lane (60 settle and 600 measured updates, main runtime, SIMD WebAssembly ready) that matches its
reference in all 601 fingerprints, clocks, saves and the Close separates four phases on the renderer thread:

| Phase | Total thread CPU | Median thread CPU |
| --- | ---: | ---: |
| Native update body | 13.784584 s | 20.710 ms |
| Actor fingerprint | 1.284992 s | 2.057 ms |
| Canvas readback | 0.993797 s | 1.6325 ms |
| Pixel hash and colour inventory | 11.393396 s | 18.2375 ms |

Verification work is about 49.8% of the CPU of these four phases: a harness that fingerprints every update measures
itself as much as the game. Consequences and further results from the same controlled workload:

- **Endpoint-only lanes.** A lane that fingerprints only the two measured boundaries instead of 601 reproduces the
  reference's endpoints, aggregate random-number, input and clock values, raw pet saves and Close. It does not
  observe intermediate fingerprints, and removing canvas reads can change rendering synchronisation, caches and
  garbage-collection pressure: it shows endpoint invariance under less observer work, not a speedup.
- **Sampled native body.** A CDP sampling run with the same gates gave 10,508 leaf samples inside the 600 native-body
  intervals: runtime memory 1,970, actor storage 1,511, Ballz drawing 961. Callers of the Case's connected-grid `put`
  and `paint` accounted for 219 actor-getter leaves. The sample timestamps include 39 negative CDP deltas, which the
  analysis accumulates as signed values without sorting or clamping. Sample shares are not precise CPU percentages.
- **Case grid snapshot, whole update.** The candidate matched all 601 fingerprints, traces, saves and the Close of
  the reference. An endpoint-only A/B/B/A comparison then failed the 3% baseline stability gate, so no whole-update
  claim follows:

  | Lane | Median update (ms) | p95 (ms) | Total (ms) | Updates over 50 ms |
  | --- | ---: | ---: | ---: | ---: |
  | A1 original | 20.5775 | 30.200 | 13,659.970 | 10 |
  | B1 candidate | 19.8325 | 30.390 | 13,266.310 | 10 |
  | B2 candidate | 20.7250 | 31.525 | 13,785.775 | 10 |
  | A2 original | 21.4800 | 33.460 | 14,372.380 | 12 |

  Baseline drift was 4.386% (median) and 5.215% (total).
- **Case grid snapshot, the paint call alone.** A component measurement of the complete connected-grid `paint` call
  (guards and texture lock included, two clock reads per call, 600 calls per lane in the same update order, same
  parity gates) met its limit, set beforehand, of half the smaller baseline total:

  | Paint lane | Total (ms) | Median (ms) | p95 (ms) |
  | --- | ---: | ---: | ---: |
  | A1 original | 446.945 | 0.735 | 0.815 |
  | B1 snapshot | 39.385 | 0.060 | 0.090 |
  | B2 snapshot | 39.840 | 0.065 | 0.085 |
  | A2 original | 501.575 | 0.815 | 0.895 |

  This supports a lower Case paint cost only. The implementation is in the port, covered by
  `tests/petz/native-case-grid-snapshots.test.mjs` and the other Case suites; motion checks on both runtimes at 20,
  40 and 60 FPS passed afterwards, including panel and search alignment and exact pixels at 20 FPS. None of this
  measures achieved FPS or overall game speed.

## Surface copy-volume census

A 600-update census on the main runtime, with passive counters and the same parity gates, counted 2,281 WebAssembly
display calls and 273,686 kernel row calls. Input spans total 1,043,177,163 bytes for 186,246,999 useful BGR bytes:
856,930,164 extra bytes between rows, about 5.60 times the useful input. Output RGBA volume is 248,329,332 bytes;
1,210 display calls are at most 64 pixels wide.

This is copied volume and rectangle geometry, not CPU attribution. Whether transporting the bytes between rows costs
measurable whole-update time is open; no production change follows from the census.

## Packed-row copy experiment

A candidate that copies only the useful BGR rows into packed WebAssembly scratch before calling the unchanged
per-row kernels passed its parity checks (scalar and SIMD pixels with clipping and row tails, source mutation after
the snapshot, overlap staging within one bitmap). A Node 24 SIMD screen of 14 cases (seven geometries, both row
orientations, allocation and copies included) was inconclusive: 13 baseline comparisons exceeded the 3% stability
limit, and the one stable case, 640 by 480 top-down, showed a 4.237% regression against a 2.088% baseline drift.
The candidate is not in the port. The screen is a Node measurement of representative geometries, not browser timing.

## Controlled populated optimization replay

A pen-basis candidate for the Ballz drawing kernel was rejected: exact parity passed, but a consistent whole-update
gain was not shown. Warmed whole-draw medians improved 3.50 to 5.13%, paired A/B/B/A update medians improved 0.84 to
1.62% on the main runtime, and the worker changed by +6.34% and -2.50% (positive is slower).

The gate that produced this result is the model for a controlled comparison:

- Only the response for `/web/petz/native-ballz-draw-kernel.js` differs between the variants; both carry the same
  passive counter at the basis loop, and the served hashes and response counts are recorded.
- A baseline A/A pass comes before any candidate lane.
- A male and a female cat enter through the original Case commands, selected by real DOM input. The harness stops
  only the native update timer while those commands are accepted at fixed virtual times (tick 3 and tick 41); native
  message handling stays active, and no actor, goal, trait or position is forced. Presentation stays at 20 FPS;
  after 60 settle updates the measurement spans ticks 112 to 232 with real `performance.now()`.
- Every lane must match in random-number trace, the 121 boundary actor and pixel hashes, saved pet bytes, input and
  shutdown clocks and an ownerless Close, also across the two runtimes. All lanes executed 15,360 basis-loop entries.

This controls scheduling and clock inputs of the test; it is not natural gameplay. See
[rejected optimisations](../performance/profiling.md#rejected-optimisations).

## Populated South Seas rain profiling

Profiles of rain in the South Seas were taken in headless Edge with a male and a female cat, 60 FPS presentation,
60 settle updates, 60 warm-up updates with forced weather and 120 measured updates. The weather countdown and flags
are set by the harness; random numbers are not overridden. The pair must stay in the Area, falling particles must be
seen, and the run must show native in-between renders and page in-between compositions, not only frame callbacks.

The main-runtime run passed. The first worker run failed the rendering requirement and was not explained; a separate
instrumented worker observation passed with 17 native in-between renders and seven page compositions, with SIMD
WebAssembly ready. Its passive producer observer counted 131 producer decisions, a different boundary from the 120
timed updates. Sampling gaps of 1.461 seconds (main) and 1.382 seconds (worker) are excluded only in a sensitivity
view and not assigned to a hot function. The trajectories are independent, so no matched speed claim follows. Costs
are in [rain in the South Seas](../performance/profiling.md#rain-in-the-south-seas).

## Deterministic display hash

`tests/petz/check_browser_application_startup.py --updates 20 --virtual-time` gives the same final display hash on
every run of an unchanged tree. It is the pixel-equality gate for rendering and record-layer changes: take a before
and after pair on the same tree. `--worker` runs the same case in a dedicated worker.

```powershell
$env:PYTHONPATH=".;tests"
python tests/petz/check_browser_application_startup.py --updates 20 --virtual-time
```

- In virtual time the monotonic clock advances only to each armed timer deadline, and system time is a fixed date
  plus that clock. The Application accepts `scheduleTimeout` and `cancelTimeout` for this; production uses real
  timers. Without the flag the hash varies between runs.
- The check prepares temporary content-addressed packets with the production bundle exporter and loads them through
  `loadNativeApplicationPayload`. Resources travel in the binary byte table, so the full scene catalog does not meet
  V8's single-string limit. Gameplay begins after the resource preload and then runs offline; the temporary bundle is
  removed when the browser and server close.
- It is bounded start-up coverage. Scene interaction and teardown on the production page are checked separately.

Recorded reference values (two breeds; automatic frames, display leases and timers balanced, no request after load):

| Catalog | Runtime | Packets | Transport bytes | Scenes, actors, mixers | Final hash | Colours |
| --- | --- | ---: | ---: | --- | --- | ---: |
| Before the flying bugs | main and worker | 35 | 403,485,929 | 16, 381, 46 | `1837185183` (1020 by 718) | 120,323 |
| With the Snow Scene packet | main | 36 | 430,424,193 | 17, 388, 49 | `4100639181` | 120,323 |

In the second row twenty dispatches give nineteen native ticks and publications. The performance pages quote the
hash of the tree each change was measured on; a hash is comparable only between two runs of the same tree.

## Update session fingerprint

`tests/petz/native-update-session-fingerprint.test.mjs` compares two trees over one seeded session: a fingerprint
of every world update, which must be the same bytes in both, and what each update costs, which is what a speed
change is judged by. It is opt-in (`PETZ_UPDATE_SESSION=1`; without the variable it skips and loads no world
fixture, so it needs no assets) and takes several minutes.

The session: two adult male cats of different breeds, which the test adopts through the port's own adoption path
(`tests/petz/native-built-pet-fixture.js`), in the Family Room with its Lairs and two start-up Mice, the pointer
resting on the floor, for 60 warm-up and 600 timed updates (`PETZ_UPDATE_SESSION_WARM`,
`PETZ_UPDATE_SESSION_UPDATES`). Nothing is forced: only platform time advances, 100 ms per update. Both cats are
male so that no litter can start: a conception saves the mother, and these updates run synchronously, with no file
write to wait for. A new pet's GUID, the one thing an adoption draws from the machine, comes from a fixed stream.

- **Identity.** One line per update: published frames and their hash, random draws and the hash of the drawn
  values, the next pointer token (read without issuing one, see
  [pointer token numbering](../performance/native-records.md#pointer-token-numbering)), the heap's allocation counts
  and bytes, requests in the update, each cat's hold point and goal stack, each Mouse's state; every 50 updates and
  at the end a hash of every live actor's bytes, plain and with pointer tokens masked. A shortcut that skips an
  allocation, a pointer store or a random draw changes a line. With `PETZ_UPDATE_SESSION_OUT=<prefix>` the lines go
  to `<prefix>.identity.txt`; two trees that do the same work write the same bytes.
- **Cost.** CPU time of every timed update, whether a GoalManager request's enumeration (`51c450`) ran in it, each
  request update's excess over the median of its six nearest request-free updates, and each Mouse update's time by
  phase and state, in `<prefix>.timing.json`. `PETZ_UPDATE_SESSION_PROFILE=<file>` adds a CPU profile of the timed
  window, sampled every 100 microseconds (`PETZ_UPDATE_SESSION_PROFILE_INTERVAL`); the Case draw and the parts of
  a request are read from it. Timing and profile differ from run to run; the identity file does not.
- **In another tree.** The file runs in a snapshot tree when copied into its `tests/petz`: it imports only
  `native-player-interaction-fixture.js` and `native-cat-mouse-fixture.js`. A snapshot without its own Python
  environment needs `PETZ_TEST_PYTHON`.

**Result (Node).** Three runs of one tree, one of them under the CPU profiler, wrote the same identity
file. The session is therefore deterministic with built pets (fixed clock, fixed GUID stream, the same adoption
choices), which a comparison of two trees needs first. What the session measured is stated with its subjects:
[where an update's time goes](../performance/update-cost-case.md#where-an-updates-time-goes),
[what a request update costs](../performance/update-cost-longest-updates.md#what-a-request-update-costs) and
[the idle Mouse's update](../performance/update-cost-pets-and-dispatch.md#the-idle-mouses-update). Limits: one
machine, Node only, one tree; no second tree has been compared with it.

## Native record accessor checks

`tests/petz/native-heap-record-accessors.test.mjs` is the differential gate for the record storage layer
([native record accessors](../performance/native-records.md#native-record-accessors)). It runs identical seeded
operation sequences through the accessor records and through the former Proxy records
(`tests/petz/native-heap-record-proxy-reference.js`); values, error messages and bytes must be the same, also after
the storage owner is freed. Run it with `native-actor-storage`, `native-runtime-memory` and `native-frame-reference-heap`
after changing either storage module. Timing follows the A/B method above, with 300 updates per run and at least two
runs each; the same code varied by about 10% between runs under load.

## Update fast-path checks

`tests/petz/native-runtime-fast-paths.test.mjs` is the differential gate for the
[second update-cost pass](../performance/update-cost-records-and-memory.md#accessor-chain-shared-aliases-scene-slots-and-id-passes). It compares:

- the shared Fudger alias accessors with the former per-actor closures, over 6,000 seeded reads and writes of all
  2,714 names (byte, unsigned, pointer, string, NaN and null values), the final bytes and the freed-owner errors;
- `nativeActorHasFudgerAlias`, true only for an untouched inherited alias of the same Fudger record and property;
- field reads beyond 1,000 distinct names against direct DataView reads;
- `nativeRuntimeByteDataView` on records against `nativeByteDataView(memory.bytes(record))`, including custom and
  foreign backings and freed owners;
- `pointerWordCount` with `readPointer` and `writePointer` against indexing `pointerWords`, including out-of-range
  indexes and freed storage.

Run it with `native-heap-record-accessors`, `native-actor-storage`, `native-runtime-memory`,
`native-script-sprite-construction`, `native-scene-membership`, `native-alpo-id-allocation` and
`native-sound-wave-playback` after changing any of these modules.

The behaviour and pixel gates shared by this and the following passes are: the per-update frame hashes and the goal
and plan frequency line of the cat pair (300 and 600 updates), the virtual-time start-up hash on both runtimes, the
in-between pose test (`tests/petz/native-ballz-pose-frames-original.test.mjs --test-name-pattern='in-between pose'`)
and, from the third pass on, the petting test.

## Ballz drawing span checks

`tests/petz/native-ballz-draw-spans.test.mjs` is the differential gate for the validated-span fast paths of
[Ballz drawing](../performance/ballz-drawing.md#ballz-drawing-spans). Each case runs the same seeded primitive on two
fixtures: normally, and in checked mode, where the heap's `bytes` is an identical wrapper so every span validation
fails and the modules run their unchanged checked code. Outcome or error message, pixels, automatic stack bytes,
pen, parent, angle and surface bytes, texture virtual calls, random draws, stack-frame counts and scanline state
must match. It covers:

- surface circles of every type and material, the filled, thin and thick bodies, circle texture preparation with
  angle wraps, and surface lines;
- faults injected at the texture lock that every textured primitive reaches: the pen, the surface (a copy per case)
  or the angle storage freed, and the heap's `readPointer` or `bytes` replaced while the primitive runs;
- pens that overhang their owner, are misaligned, freed or unowned;
- Ballz line pens (`native-ballz-line-drawing.js`, `line`) with faults at the recolour and shell calls: model, frame,
  points or textures freed, heap methods replaced, and the model's `backing` moved within or outside its owner;
- `nativeRuntimeSpan` itself on allocations, byte views and records, freed storage and replaced heap methods.

Mutation checks on a scratch copy confirmed that the test fails for a wrong field offset, a missing freed check in
record or byte reads and a missing `backing` check in the line pen; a swapped order of two pure reads with the same
failure text is, correctly, not detected. Fixtures are built once per test because the screen-surface tables take
about 0.7 seconds to build.

`tests/petz/native-ballz-raster-differential.test.mjs` compares the same modules, now on the span paths, with the
earlier per-channel reference implementations.

## Pose and construction fast-path checks

The differential gates of the
[third update-cost pass](../performance/update-cost-records-and-memory.md#raw-pose-paths-ballstate-reuse-fudger-stores-and-id-snapshots).

`tests/petz/native-pose-raw-paths.test.mjs` builds seeded heap fixtures with a real Ballz receiver, BallFrameEx,
Cartesian records, LnZ parameters and raw frames. Each case runs on two identical fixtures: canonical storage takes
the raw paths, and a fixture with one decorating accessor replaced by an equivalent wrapper fails validation and
takes the checked code. The bytes of every allocation, the pose state and any error message must match. It covers:

- initial sizing, bounds, frame pose (added and head balls), difference frames with and without the rotation flag
  and the special-ball gate, and blend frames at several weights and angles;
- failures inside the loops after partial writes: a missing `initialScratchZ`, capacity overruns, out-of-range head
  and actor angles, an area outside the head-flag table, an added parent outside the records, a freed receiver;
- aliased scratch and raw frames, which must take the checked composition code;
- a count of lifetime-checked `bytes` calls, which shows that the raw path was taken.

`tests/petz/native-construction-fast-paths.test.mjs` compares:

- Alpo ID snapshots with direct pointer slots against a heap whose pointer methods are wrapped (which builds
  `pointerWords` arrays): result, frees, all bytes, registry replacement by the availability predicate, freed
  registries and overstated counts;
- `nativeActorHasFudgerAliases` with 46 `nativeActorHasFudgerAlias` calls;
- `tryWriteNativeHeapRecordScalars` with ordinary stores: bytes, accessor definitions, ineligible records (pointer
  values, own properties, out-of-range or non-field names) and freed owners.

Each raw path was changed once on purpose in a scratch copy (radius shift, bounds sign, rotation byte, head flag,
copy length, rotation order, parent check, blend divisor), and the test failed every time.

Run both with `native-heap-frame-geometry`, `native-ballz-storage`, `native-raw-frame-composition-heap`,
`native-actor-storage`, `native-runtime-fast-paths`, `native-heap-record-accessors`, `native-alpo-id-allocation`,
`native-script-sprite-construction`, `native-scene-membership` and `native-footprint`.

The browser-style tests of the same modules (`native-frame-pose.test.js`, `native-initial-frame-sizing.test.js`,
`native-frame-bounds.test.js`, `native-raw-frame-composition.test.js`, `native-cartesian-buffers.test.js`,
`native-cartesian-pose-cache.test.js`, `native-frame-geometry.test.js`) use plain objects and so cover only the
checked code. They export a default `run(test, equal, assert)` and import modules by root path; they run in Node
only through a loader that maps `/` to `web/`.

## Fourth update-pass checks

The differential gates of the
[fourth update-cost pass](../performance/update-cost-records-and-memory.md#draw-order-projection-byte-access-and-stack-words). Each runs the same
seeded work on canonical storage, which takes the new path, and on a heap whose `bytes` is an identical wrapper,
which takes the former code.

- `tests/petz/native-ballz-draw-order.test.mjs`: 60 random depth sets with three tolerances, run twice in a row, on
  a decorated BallFrameEx over heap Cartesian points. Order, shading, hysteresis and inverse-map bytes must match.
  Failure cases: an order entry past the points and a negative one (RangeError after earlier exchanges), an extra
  ball past the 445 `+9cc` cells, a shading value that cannot be represented, and freed points. A replaced
  `readPointer` must keep the checked loop, which reads the frame pointer per comparison.
- `tests/petz/native-runtime-fast-paths.test.mjs`: projection byte access against `bytes(projection)` for a
  `Uint8Array` backing, an `Int32Array` backing (a fresh registered view per call), a non-view backing, a backing in
  another allocation, an interior backing, a projection reached only through its backing and a freed owner; and
  stack word arrays over base and interior storage with integer, fractional, string and NaN stores and freed-owner
  reads and writes.
- `tests/petz/native-pet-update-phases.test.mjs`: twelve history phases with growth and shifts on a shared heap,
  then a short history that reaches the in-bounds failure. Counts, bytes, the error and heap diagnostics must match.

Three later changes to drawing are covered by focused cases of the drawing tests:

- **Depth sort (original `0x458310`).** The original reads both Cartesian depth words for every adjacent comparison.
  On a settled 67-ball pose the private validated path reads 67 words instead of 132; on a dirty pose with zero
  tolerance an inversion at the first pair takes 67 reads instead of 134, and reverse order takes 2,277.
  Shared-backed storage and a positive tolerance keep the full scan. Order, shading, hysteresis, history and stack
  bytes match the checked implementation, also for repeated depths. The counts are depth reads of one sort pass, not
  frame time.
- **Line raster scan bounds.** For private, aligned polygons at least 64 rows tall both scan bounds are initialised
  by one typed-array fill. A Node 24 timing probe gave medians of 107 and 90 ns per clear at 64 rows and 151 and
  94 ns at 96 rows (scalar loop, then fill); a fill at 38 rows was slower, so short polygons keep the scalar loop.
  Tests compare the output in both drawing directions and check that shared buffers keep their individual writes.
  Whole-frame time with a pig in the scene has not been measured for this change.
- **Textured pen rotation (original `0x4589d0`).** The nine coefficients of a private prior orientation are read
  once each; the reference performs 27 reads. Cases compare the full draw and scratch contents for private and
  shared matrices, shared output and a truncated matrix; an output stack that overlaps live Ballz storage is
  rejected before its first write. The broader combined draw comparison exceeded the heap limit of a local test run
  and has not been run on a hosted runner.

Each new path was changed once on purpose in a scratch copy (exchange comparison, shading hysteresis, history
store, stack word read, returned byte view), and the corresponding test failed every time. Run the tests with
`native-runtime-memory`, `native-heap-record-accessors`, `native-stack-storage`,
`native-stack-provider-registration`, `native-alpo-update-phases` and the Ballz drawing tests.

## Fifth update-pass checks

The differential gates of the
[fifth update-cost pass](../performance/update-cost-records-and-memory.md#record-state-lookup-lifetime-flag-and-xmemory-scalars).

- `tests/petz/native-runtime-fast-paths.test.mjs`, lifetime flags: for heap and stack owners, three allocations get
  records (with a pointer slot) and `nativeRuntimeSpan` spans. Field reads, pointer reads, writes and the span
  helpers run while all owners are live, after one is freed (with a record made after that release) and after all
  are freed. Every access to a freed owner must fail with the heap's freed-allocation error (or its freed-pointer
  error for a released pointer target), and live spans must read. The same record work runs on a heap whose
  `createByteAccess` is wrapped, so its records call their access closure on every field (the check counts the
  calls). Values and failures must match.
- `tests/petz/native-memory-storage.test.mjs`: XMemory scalar fields on a heap whose `bytes` returns, in turn, the
  receiver, another allocation, the receiver again and an unregistered view. Each read and write must use the view
  that access returned, `bytes` must be called on every access, and a freed receiver must fail.
- The record state lookup is covered by `tests/petz/native-heap-record-accessors.test.mjs` (forwarding Proxy and
  inheriting receivers, frozen records, custom bound views, the Proxy reference path) and
  `tests/petz/native-frame-reference-heap.test.mjs` (a pointer set with its own `has` accessor is consulted once per
  slot).

Each new path was broken once on purpose in a scratch copy (the heap not setting `life.freed`, the span helpers
never calling the access, record fields calling it only for `life: null`, a DataView kept after `bytes` changed),
and the corresponding test failed every time.

## Sixth update-pass checks

The differential gate of the
[sixth update-cost pass](../performance/update-cost-records-and-memory.md#automatic-frame-registration-on-the-buffer) is the buffer
allocation list case of `tests/petz/native-runtime-fast-paths.test.mjs`: 160 seeded steps over three shared 96-byte
buffers register automatic frames as views into the buffers (overlapping ones included), release them, and take
`bytes`, `owner` and `nativeRuntimeByteDataView` of views, half of them inside a registered frame. The same sequence
runs over extensible buffers (private field) and non-extensible ones (`WeakMap`). Values and failures must match,
and both the overlap failure and the unowned-view failure must occur. A lookup that ignored the private field, made
on purpose in a scratch copy, failed the test.

## Ballz drawing kernel checks

`tests/petz/native-ballz-draw-kernel.test.mjs` is the differential gate for the
[Ballz drawing kernel](../performance/ballz-drawing.md#ballz-drawing-kernel). Each of 400 seeded cases builds one
Ballz scene on two fixtures with a real surface, screen tables, scanline and fuzz globals, and draws it through
`createNativeBallzDrawing(world).draw`. One fixture takes the kernel. In the other the heap's `bytes` is an
identical wrapper, so no span validates and every module runs its checked code. Both runs must give the same
outcome or error, pixels, Ballz, model, frame, points, state and paint-row bytes, texture, texture-data and variant
bytes, automatic stack bytes, stack and heap diagnostics, random draws, scanline state and hook calls (polygon,
ellipse, resource virtuals and raw-memory diagnostics).

A scene has 2 to 12 balls, some added and inactive, with:

- head categories, circle styles -2 to 3, fuzz, outline and shading;
- line lists with textured and plain pens, outline modes and polygon styles;
- real XTextures (`0x5ab550`) over raw-memory variants shared by several balls, so variants are built once and
  locked again, with random repeat periods and texture-rotation accumulators and matrices at `+10f0` and `+10f8`;
- PaintBall rows with textures, overrides and projected placement, which draw clipped circles inside the ball's pen;
- eyes and irises, whiskers, attached resources and the head resource;
- a BallFrameEx with the decorated `+544` accessor, or a plain record.

Faults are injected at the n-th shell call, texture lock or stack provider: the Ballz, model, frame, points, state
or textures freed, the previous or the coordinator's automatic frame released, `bytes`, `readPointer` or
`writePointer` replaced, the model's `backing` moved within or outside its owner, and `globalLock` returning null
once. Every fault meets every injection place.

Mutation checks on a scratch copy confirmed that the test fails for wrong offsets, values or loop bounds in each
kernel routine, missing freed and backing checks, a skipped pointer store, a skipped texture release, a wrong
variant slot, the variant rebuild condition, scanline clearing and fuzz offsets, paint placement and the `+88`
restore, and clipped-circle insets. Not detected, and equivalent in context: a pure read that precedes a checked
write with the same failure, conditions that a later check implies, a head-ball condition the coordinator never
reaches, and the x87 rounding copy against `Math.round`, which differ only at exact negative halves.

## Line pixel stage checks

`tests/petz/native-ballz-line-fill.test.mjs` is the differential gate of the
[line pixel stage](../performance/ballz-drawing.md#line-rows-as-a-pixel-stage). It loads the Ballz drawing kernel
twice from its source, as it is and with the stage switched off so that every row takes the per-row code, with a
drawing coordinator over each copy. Both copies count the rows that the stage draws. On identical seeded heaps the
two must give the same outcome or error, pixels, bytes of every allocation and automatic frame, random draws, and
world reads, writes and calls in order:

- 29 single lines in a world that logs every property read and write: solid, bordered and textured rows in the
  three row modes, rows of one and two pixels, a thick, fuzzy and tapered pen, a line tall enough to outgrow its row
  record, short, medium and packed texture spans with selective and shifted recolouring, zero and overlapping
  strides, palettes republished between reads, taken from the palette service or failing in it, rows past the
  pixels or the texture, scan rows that the world replaces, and a line drawn into another surface from inside a
  palette read. Each case also checks that the stage drew rows, or none where it must decline: a palette under
  1,024 bytes, in the pixels' buffer or shared, shared pixels, and a texture or scan rows in the pixels' buffer.
- 2,000 seeded surface lines (`4684a0`) and 800 seeded Ballz lines (`45a570`) over random pens, surfaces, strides,
  textures and palettes. Each sweep must have lines that the stage drew.
- 240 seeded Ballz scenes drawn through the coordinator on three surface sizes, with plain, republished and service
  palettes, the service failing at a seeded call in half of them, and the faults of the kernel checks at the shell,
  texture lock and stack calls.

The switched copy must draw no row through the stage. The Ballz are synthetic. A check over every stock breed and
clothes resource would build a pet of each breed through the port's adoption, which needs the imported originals
(`resources/petz`) and the project Python as `tests/petz/native-built-pet-fixture.js` does, and draw each pet's
world once over each copy of the kernel. It is not written: the world's coordinator would have to load the switched
copy through a module hook. The [Ballz drawing kernel checks](#ballz-drawing-kernel-checks) and the seventeenth
pass's [line comparison](performance-update-passes.md#update-cost-seventeenth-pass-checks) draw through the stage
too.

The test needs no game files. It is one of the required suites of the source job
(`tests/shared/required-component-suites.txt`), as `tests/petz/native-ballz-eyes-whiskers-kernel.test.mjs` is.

## Eyes and whiskers kernel checks

`tests/petz/native-ballz-eyes-whiskers-kernel.test.mjs` is the differential gate of
[eyes and whiskers in the kernel](../performance/ballz-drawing.md#eyes-and-whiskers-in-the-kernel). It loads the
Ballz drawing kernel twice from its source, as it is and with its eye and whisker dispatch switched back to the
coordinator's call, which runs `web/petz/native-ballz-iris.js` and `web/petz/native-ballz-whiskers.js`, with a
drawing coordinator over each copy. Both copies count the calls of the kernel's eye and whisker routines. 240 seeded
Ballz scenes are drawn over both copies on separate fixtures whose world logs every property read and write. The two
must give the same outcome or error, pixels, bytes of every allocation and automatic frame, stack and heap
diagnostics, random draws, hook calls, scanline state, and world reads and writes in order. The scenes cover:

- Eyes in most scenes, closed, half closed and open, looking ahead, at the iris balls or at the iris balls moved by
  the state's offset, slanted either way, now and then drawn as ellipses, with the angle globals `6631a0` and
  `6631a8` absent, doubles or floats.
- Whiskers on about half the balls, with and without jitter, of zero length and outside the surface, among lines,
  paint rows, textures and attached resources.
- Palettes published as one value, republished between reads, absent (the palette service, failing at a seeded call
  in half of those cases), under 1,024 bytes or in the pixels' buffer, on three surface sizes.
- A destination whose table is not the plain surface's, served by the world's virtual calls.
- Hooks for the iris, the whiskers, a whisker line (also one that stores a heap value into the pen it receives, and
  one that removes itself after its first line), the whisker raster and the surface circle (also one that stores a
  heap value into an iris pen).
- The faults of the [Ballz drawing kernel checks](#ballz-drawing-kernel-checks) at the shell, texture lock and stack
  calls, with stack faults reaching the frames of the eyes and whiskers.

The switched copy must run none of the kernel's eye and whisker routines, and the current copy each of them in more
than one case in eight. The Ballz are synthetic. On real pets the [pet draw bench](#pet-draw-bench) prints a hash of
the back surface after drawing the built cat pair, which two revisions can compare. The
[Ballz drawing kernel checks](#ballz-drawing-kernel-checks) also draw eyes and whiskers through the kernel, against the
checked modules and the kernel before the typed-array push, without the world log.

## Production-world shortcut checks

`tests/petz/native-ballz-page-shortcut.test.mjs` is the differential gate of the
[production-world shortcut](../performance/ballz-drawing.md#production-world-shortcut). It loads the Ballz drawing
kernel twice from its source, as it is and with the shortcut's gate switched off, with a drawing coordinator over each
copy. Both copies count their kernel draws. In a shortcut draw they also count the unlocks deferred, the locks that
take one back, the unlocks made at a flush, the gate checks that end the shortcut, the fallbacks to module code, the
clip rectangle's restores, the kernel's eye, whisker, line, paint, clipped circle and texture routines, and the row
mode of each line. They also count the shortcut draws that start under a lock recorder, and the locks that take an
unlock back while one is the world's `globalLock`. 256 seeded Ballz scenes are drawn over both copies on separate
fixtures whose world is made as the page makes its own (the page's stack providers, no hooks, the heap's own methods,
a plain destination) and registered as the page registers it. The two must give the same outcome or error, pixels,
bytes and held pointer token of every heap and global allocation, automatic frame bytes, stack and heap diagnostics,
scanline rows and row count, fuzz vectors, random draws, callback calls, last errors and next pointer token. The draws
cover:

- Eyes, whiskers, textures shared by several balls, paint rows, lines of every style and row mode, attached resources
  and the clip rectangle's restore (state `+e8`), on four surface sizes.
- Palettes published as one value, under 1,024 bytes or in the pixels' buffer.
- Reuse scenes in three draws of eight, except on fixtures whose palette is under 1,024 bytes, where a colour beyond
  the palette can end a draw at its first textured ball. Their six to twelve balls each carry one of one or two
  textures in that texture's one variant, so that a draw locks each variant three or more times, as a pet's textured
  balls do. Two of the three make no callback, so that no fault reaches them. The third draws an attached resource
  after about a quarter of its balls, and each such call flushes the held locks.
- Pose capture in half the draws, as the page makes it for a pet that the pose worker draws. The draws alternate
  within a fixture pair and from one pair to the next, so the reuse scenes of every second pair are recorded. Before
  the kernel starts, a copy of `recordLocks` (`web/petz/browser-ballz-pose-source.js`), registered with
  `markNativeBallzLockRecorder`, becomes the world's `globalLock` and `nextRandom` notes each value. The coordinator's
  `finally` puts both back. The handles each recorder noted, named by their blocks and in the order it noted them,
  and the values noted must be the same in both copies. Each recorder keeps its own handles, so a lock left out under
  a recorder installed in mid-draw would show.
- Worlds that the shortcut declines, in one draw of eight: not registered, with a hook, a wrapped `globalLock` (in some
  draws with a recorder over it), another destination table, behind a proxy, with another frame provider, or with
  replaced heap methods. Every draw declines on fixtures whose palette is republished between reads or served by the
  palette service.
- From the second quarter of the draws on, a fault at one of the first six callbacks: the Ballz, model, frame, points,
  state or textures freed, the model's backing moved, the heap's `bytes`, `readPointer` or `writePointer` replaced, a
  hook installed, `globalLock` wrapped, the palette, a provider or the destination table replaced, the memory blocks of
  the texture variants freed, automatic frames released early, and a lock recorder installed, removed or replaced.
  Every reuse scene with attached resources meets that last fault at its first callback.

The switched copy must take no shortcut and count no shortcut step. The current copy must take the shortcut in every
draw it does not decline, and in more than half of all draws. Each recorded draw that it takes must start under the
recorder. Every counted step except a fallback must occur, more than 100 deferred unlocks must be taken back and more
than 50 of them under a recorder, and a recorder must be installed, removed and replaced at a callback of a shortcut
draw. Lines of each of the three row modes must be drawn through the shortcut, every kind of decline must occur, and
more than a fifth of the draws must complete. The test's diagnostic line lists the counts and the outcomes of all
draws, of the draws that no fault reached and of the reuse scenes, the number of handles the recorders noted and the
recorder changes at callbacks. The test needs no game files. It is one of the required suites of the source job
(`tests/shared/required-component-suites.txt`).

`tests/petz/native-ballz-page-shortcut-original.test.mjs` draws built pets through both paths. The built cat pair, male
and female, enters a saved-pet world as in `tests/petz/native-ballz-pose-frames-original.test.mjs`, twice, and runs 16
ordinary updates. After each update each pet is drawn as the [pet draw bench](#pet-draw-bench) draws it, over a world
that is registered as the page's in the first run and not registered in the second. After every second update the
Ballz draws run under a copy of pose capture's lock recorder, which the coordinator's pose capture calls put in place
and take away. After every pet draw the two runs must have the same outcome, last errors, back surface, Ballz bytes,
heap and stack diagnostics, random draws, blocks the recorder noted (by size and bytes, in order) and next pointer
token, and at the end the same random sequence and `.pet` save bytes. The first run must take the shortcut, also
under the recorder, and the second must not. Like the saved-pet world tests it needs the imported originals and the
project Python (`PETZ_TEST_PYTHON`), and it skips without them. It is in no test list of the source job.

Its second test makes the same comparison for other breeds over six updates. `PETZ_SHORTCUT_BREEDS` lists them as
species and breed file stem (`cat:Alley Cat,cat:Tabby,dog:Pug`). Two breeds of one species share a world, as the
male and the female test pet of that species with the listed breed. A Pig or a Bunny has a world of its own with the
built pair of its kind. Without the variable the test skips, because a world takes close to two minutes. Run over the
stock breeds a few at a time, 30 of the 32 draw the same through both paths: 12 pet draws for each world, all through
the shortcut, half of them under the recorder. The fixture does not build the other two, a Bulldog and a Chinchilla
Persian: loading a clothing section fails during their adoption, before any draw. The sweep does not check which of
its pets wear clothes.

## Pet draw bench

`tests/petz/benchmark-native-pet-draw.mjs` times the draw of a real pet on the production draw path, to compare two
revisions of the [Ballz drawing](../performance/ballz-drawing.md) code. The built cat pair, male and female, enters a
saved-pet world as in `tests/petz/native-ballz-pose-frames-original.test.mjs` and runs ordinary updates (30 by
default). Each pet is then drawn many times in a row (40) in several rounds (5) through
`createNativePetDrawing(world).invoke` at slot `0x74`, the call a frame makes for a pet. For these draws the world holds
the page's stack providers, the automatic allocator itself where `web/petz/browser-native-application.js` gives it,
and none of the hooks that replace part of a draw. It is registered as the page registers its own world, so a timed
draw takes the drawing kernel's [production-world shortcut](../performance/ballz-drawing.md#production-world-shortcut)
where the page's draw would. The script prints one JSON line: the minimum, quartiles and median of the microseconds
per pet draw, over all draws and per pet, each round's median, the counts, and SHA-256 hashes of the back surface
after the updates and after the last draw. Among the counts, `shortcutDraws` is the number of timed draws that took
the shortcut. Fewer than `timedDraws` means that the bench no longer measures the page's draw path. Two revisions
that draw the same pictures print the same hashes.

Run it as `node --expose-gc tests/petz/benchmark-native-pet-draw.mjs`. `--updates=`, `--draws=` and `--rounds=`, or
`PETZ_PET_DRAW_UPDATES`, `PETZ_PET_DRAW_COUNT` and `PETZ_PET_DRAW_ROUNDS`, change the counts. Like the saved-pet world
tests it needs the imported originals and the project Python (`PETZ_TEST_PYTHON`). Two revisions are compared by
running the script in two checkouts in alternation. It measures the whole pet draw: the draw order, balls, lines,
paint, eyes, whiskers and textures with their automatic frames. It does not measure the world update, the frame
publication around a pet draw, pose capture and name tags, other sprites, or a browser. A round redraws one unchanged
pose with warm caches, where the game draws each pet once per update in a new pose, so the figures rank revisions and
are no frame budget.

`--recorder`, or `PETZ_PET_DRAW_RECORDER=1`, draws every pet under a copy of pose capture's lock recorder
(`recordLocks` in `web/petz/browser-ballz-pose-source.js`), as a page draws while its pose worker draws in-between
poses. The recorder is put in place and taken away outside the timed window. It keeps the handles it has seen over
the run and empties its list after each draw, as a job's settle does. The script registers it with
`markNativeBallzLockRecorder` where the drawing kernel has that function. A revision without it draws these through
the strict path, which `shortcutDraws` shows, so the recorded path can be timed in both revisions. The JSON line then
also gives the number of handles the recorder noted (`lockRecorder`). Without the option no recorder is installed.

## Frame publication kernel checks

The differential gates of the [frame publication kernels](../performance/ballz-drawing.md#frame-publication-kernels).

- `tests/petz/native-texture-sprite-pixels-kernel.test.mjs`: 3,000 seeded sprite frames (modes 1 to 4, invalid
  modes, zero and nonzero widths, runs that fit the destination and runs that overrun it; half long enough for the
  kernel, the rest below its 256-byte threshold), each drawn through `createNativeTextureSpritePixels(world,
  views).blit` on twin heaps. On one heap the run decoder takes the kernel; on the other the heap's `bytes` is an
  identical wrapper, so the sprite has no span and the checked loop runs. Results, failure messages, destination
  bytes, every heap byte, the view calls and the stack diagnostics must match. Faults fire in the palette call, the
  only call the runs make: a null or short palette, a palette over the destination itself, the sprite record freed,
  its encoded pointer moved to another allocation or set to null, and the frame's descriptor offset and width
  rewritten. Two more cases place the destination in the heap's buffer and over the descriptor bytes themselves. A
  deterministic final-byte case covers indexed modes 1 and 4 and blended mode 3: a complete destination succeeds,
  and a destination one byte short fails on the final access with the same earlier stores and retained surface lock
  as the checked decoder.
- `tests/petz/browser-surface-display-copy.test.mjs`: 1,500 seeded display `stretchBlt` copies from 24-bit and 8-bit
  DIBs, clipped at every edge. The RGBA bytes written a word at a time must equal those of the byte loop, which
  runs when the `ImageData` bytes are not word aligned.

Mutation checks on a scratch copy confirmed that the sprite test fails for wrong skip, row and copy offsets, a
skipped re-read of the encoded pointer, descriptor offset or width after the palette call, the descriptor-buffer
guard, palette and source bounds, the zero-width check, a swapped blend order and an off-by-one write bound, and
that the display test fails for a swapped colour channel, a wrong alpha and a wrong word index.

## Seventh update-pass checks

The three differential tests of the
[seventh update-cost pass](../performance/update-cost-records-and-memory.md#the-tick-the-world-checkpoint-and-the-option-platform):

- `tests/petz/browser-option-platform-cache.test.mjs` runs 160 seeded registry sequences against the reference copy
  (`tests/petz/browser-option-platform-reference.js`). Return codes, outputs, errors, bytes, storage calls with
  their values and the final text must match. It also checks the Keys file text.
- `tests/petz/native-pointer-slots.test.mjs` checks slot reads against `readPointer`, null results for ineligible
  storage, and token owner checks.
- `tests/petz/texture-orientation-fast.test.mjs` compares every export with the reference copy
  (`tests/petz/texture-orientation-reference.js`) by `Object.is`, including sweeps, 40,000 seeded cases and invalid
  inputs.

## Startup speed checks

`tests/petz/startup-speed-fast.test.mjs` compares the sound mixer storage, breed texture payloads, fixed resource
providers, LoadLibrary copies and texture DIB conversion with reference copies of the former modules
(`tests/petz/*-startup-reference.js`). Its seeded cases cover shared, changed and resized transported arrays, wrong
and reused digests, short destinations and palettes, overlapping buffers and access after free. Pixels, heap bytes,
callbacks, results and failures must be the same, and the test also checks that fewer digests are taken. All 19
deliberate mutations made in a scratch copy were caught. How start-up time is measured is described under
[Measuring on the real page](#measuring-on-the-real-page).


### Compare presentation rates with the same household

`python -m tests.petz.check_browser_many_pets --channel chromium --runtime worker,main --measure 2,10 --fps 20 40 60 --out local/petz-room-rates` runs the Family Room comparison on a prepared test machine. Give each run a new output directory. The harness adopts the household once and checks the saved content IDs as it restores those pets into a fresh browser context for each runtime and rate.

Each row in `measure.json` includes elapsed page time, simulation updates and the runtime’s frame counts. The pacing sample timestamps changes in the presentation counter at browser animation callbacks. It can detect a long gap between presentations even when average FPS looks steady. Two presentations can contain the same pixels. The PNG beside each row shows the end of that sample. The pets can take different actions during live runs. Use the controlled replay for checks of animation pixels, RNG ordering and save bytes at matching simulation ticks.

The hosted comparison can also run an earlier revision on the same runner. It checks the saved pet file identities and which pets leave the Case before comparing each pair of samples. In an eight-pet Family Room on Chromium, the source build gave the following results across 120 requested updates per sample. The worker and main-thread runtimes use the same simulation. [Hosted measurement and artifacts](https://github.com/PetzReframed/Reframed/actions/runs/47079695754)

| Runtime | FPS setting | Measured FPS before → after | Simulation ticks/s before → after | Update p95 before → after |
| --- | ---: | ---: | ---: | ---: |
| Worker | 20 | 18.0 → 20.2 | 18.2 → 20.0 | 66.0 → 52.3 ms |
| Worker | 40 | 32.5 → 38.4 | 16.4 → 19.6 | 71.7 → 64.0 ms |
| Worker | 60 | 51.7 → 52.7 | 18.4 → 19.1 | 63.1 → 62.5 ms |
| Main | 20 | 17.4 → 20.1 | 17.4 → 19.9 | 66.6 → 52.9 ms |
| Main | 40 | 16.6 → 19.9 | 16.4 → 19.8 | 73.8 → 59.6 ms |
| Main | 60 | 16.6 → 20.4 | 16.6 → 18.7 | 71.7 → 62.7 ms |

These figures cover one live session per configuration. Even with identical starting pets, their movement, overlap and choice of activity can change the cost of a frame. Each run records captures and frame counters alongside the timings.

In the [release-build comparison](https://github.com/PetzReframed/Reframed/actions/runs/47083062462), the eight-pet worker at the 60 FPS setting improved from 49.7 to 53.0 FPS and from 17.6 to 19.2 simulation ticks per second. At the 40 FPS setting both runs averaged about 34.5 FPS. The main-thread 60 FPS sample improved from 16.1 to 18.7 FPS, while the 20 FPS sample dropped from 18.4 to 17.0. The saved household matched across each pair. Each pet chose its own actions during play.

When reading the Chromium CPU profiles, inspect the sample count and the largest time delta alongside total time. Both worker profiles in that run had a single interval longer than a second. Assigning the whole interval to the JavaScript function at the next sample would overstate its cost.

The [rainy Back Yard comparison](https://github.com/PetzReframed/Reframed/actions/runs/47091082396) used eight pets and the released game modules. At the 20 FPS setting, the worker went from 8.0 to 10.4 FPS. The 95th-percentile gap between observed presentations fell from 167 to 133 ms. At the 60 FPS setting the worker rose from 22.3 to 25.1 FPS, but the simulation still advanced only 8.5 times per second. The main-thread 60 FPS run fell from 9.1 to 8.4 FPS. This room still misses the 20-tick target by a wide margin.

The same job used a Snow Globe in a separate worker session, returned it to the Case and waited for the particles to disappear. The simulation held about 20 ticks per second throughout that sequence. It did not reproduce the reported persistent 1 FPS slowdown.

The [four-run main-thread check](https://github.com/PetzReframed/Reframed/actions/runs/47097823919) repeated the eight-pet Family Room at the 20 FPS setting in baseline, candidate, candidate, baseline order. The two baseline runs measured 18.69 and 18.55 FPS. The two candidate runs measured 19.06 and 18.83 FPS. Actors and allocations still differed by the end of each run. The same job checked opaque and transparent display pixels on the page and in a dedicated worker in Chromium, Firefox and WebKit. Chromium used the direct upload and recovered from simulated failures through the copy path.

The [fixed-input replay](https://github.com/PetzReframed/Reframed/actions/runs/47099047639) compared two baseline runs and one candidate run in both runtimes. The Family Room, two saved pets, clock and random seed were fixed. Twelve consecutive updates matched, including the game state and drawn pixels checked by the replay.

At the 20, 40 and 60 FPS settings in a later eight-pet rainy Back Yard comparison, the worker averaged 14.87, 26.49 and 41.12 FPS. The baseline measured 11.31, 22.28 and 37.27 FPS on the same runner. Rain and pet activity still limited the simulation to 14.22 ticks per second at the 60 FPS setting. In the Petz 4 Back Yard with twelve pets, a separate live session dropped from 36.27 to 34.75 FPS at that setting. More pets can change both which activities run and how much of the frame needs repainting. [Rain measurements](https://github.com/PetzReframed/Reframed/actions/runs/47100764619) · [Petz 4 Back Yard measurements](https://github.com/PetzReframed/Reframed/actions/runs/47104589146)

The worker transfer probe replayed 24 motion frames in Chromium. Packing their data reduced the median number of transferred buffers per frame from 789 to 28. Median posting time fell from 0.78 to 0.50 ms, and median receiving time from 1.23 to 0.71 ms. Transfer byte counts matched. [Measurements and captured frames](https://github.com/PetzReframed/Reframed/actions/runs/47109615979)

The longer fixed replay compares baseline, candidate, candidate and baseline again in each runtime. In the Family Room with two pets, all 60 measured updates matched and the timings overlapped. In the Petz 4 Back Yard, eight saved pets left the Case before travel. All eight runs matched on game state, pixels, RNG and saved data through 60 measured updates. Median update time on the main thread was 33.16–34.75 ms on the baseline and 32.44–32.48 ms on the candidate. The worker measured 34.24–34.68 ms and 33.93–34.03 ms respectively. In a separate visibility check on the same runner, a hidden tab fired 1,946 worker pose timer callbacks in eight seconds with sampling left on, and zero with sampling suspended. Sampling resumed when the tab became visible. [Family Room replay](https://github.com/PetzReframed/Reframed/actions/runs/47113434216) · [Back Yard replay and tab visibility check](https://github.com/PetzReframed/Reframed/actions/runs/47118973396)

A twelve-pet live Back Yard sample at 60 FPS delivered 34.12 FPS and 11.89 updates/s on the earlier release and 41.19 FPS and 14.27 updates/s on the candidate. At 40 FPS the same comparison went from 26.50 to 25.24 FPS. The pets chose their own actions. A separate V8 worker allocation sample attributed about 15.4 MB per update to the baseline and 8.0 MB per update to the candidate. These are sampled JavaScript allocations, including objects collected during the sample. They do not measure GPU memory or the size of the live heap. [Live room, CPU profiles and sampled allocations](https://github.com/PetzReframed/Reframed/actions/runs/47121832785)

A Chromium replay of 24 twelve-pet motion frames used 1.57 MB of new scratch buffers for the first interpolated image, compared with 28.64 MB across the same frames with independent allocations. At 40 FPS median composition time was 2.52 ms before and 1.92 ms after. At 60 FPS the median fell from 3.55 to 2.90 ms, while the 95th percentile rose from 5.11 to 7.61 ms. During a live twelve-pet worker sample, all 246 intermediate frames at 60 FPS reused scratch storage with no new buffer allocations in the measured interval. [Chromium composition probe and live counters](https://github.com/PetzReframed/Reframed/actions/runs/47126682635)

For twelve pets in the Petz 4 Back Yard, the two baseline worker replays had median update times of 74.4 and 72.4 ms. The two candidate runs took 66.5 and 67.2 ms. Main-thread medians went from 69.2 and 71.6 ms to 64.8 and 64.1 ms. The same 60 updates produced matching pixels, pet state, random draws and saved files. The worker's 95th percentile improved in one pair and worsened in the other. A separate worker allocation sample on those same ticks recorded 516 MB before and 415 MB after outside the replay's fingerprinting code. These figures use decimal MB and include allocations that V8 collected during the sample. [Matched replay and heap profiles](https://github.com/PetzReframed/Reframed/actions/runs/47137827451)

The live Back Yard comparison used 4, 8 and 12 pets on both runtimes at 20, 40 and 60 FPS. With twelve pets at 20 FPS, the worker went from 12.31 to 15.85 updates/s and the main thread from 12.39 to 16.11. At 60 FPS the worker went from 13.57 to 12.86 updates/s, while the main thread went from 12.13 to 15.38. Each live sample starts with the same pets and lets them choose their own actions. A separate transfer experiment combined each sprite's colour and mask buffers. That reduced the median number of transfers from 42 to 29, but the median time from extraction through receipt went from 0.34 to 0.38 ms. The game continues to send these planes separately. [Live comparison and transfer experiment](https://github.com/PetzReframed/Reframed/actions/runs/47142418453)

A later comparison repeated the same 60 updates with twelve pets. The worker medians were 58.8 and 58.5 ms on the baseline, and 52.9 and 55.1 ms on the candidate. A separate pair checked actor state and pixels only at the start and end, while checking random draws each tick. Those worker medians were 58.1 and 58.5 ms. The allocation profiles agreed on every game fingerprint and recorded 509 MB and 364 MB outside the observer. Lower allocation was repeatable. Timing varied with the runner and the frequency of the checks. [Twelve-pet replay and allocation profiles](https://github.com/PetzReframed/Reframed/actions/runs/47146970326)

Reusing the Case lookup service cut sampled allocations in 12,000 heap-backed shelf checks from 22.1 to 10.5 MB. The same number of direct Case references went from 18.3 to 6.5 MB. Both versions create and retire a fresh reference on each lookup. The two-pet Family Room replay matched across 60 updates on both runtimes. Timing overlapped between revisions. [Family Room replay](https://github.com/PetzReframed/Reframed/actions/runs/47151384615)

The whisker renderer uses the same two surface layouts for every line. Reusing those layout lists reduced the median time for a batch of whisker draws by 10–13% and cut sampled raster allocations from about 11.5–11.8 MB to 9.5–9.7 MB per 120 simulated updates. Pixel output matched after every batch, including clipping. To repeat the focused comparison, run `node tests/petz/benchmark-native-whisker-record-cache.mjs --allocations`. Add `--control` to compare two copies of the baseline. The two-pet Family Room replay matched on every measured update in both runtimes. Whole-room timings overlapped. [Family Room whisker replay](https://github.com/PetzReframed/Reframed/actions/runs/47153369763)

In the live twelve-pet worker runs at 60 FPS, the page presented every published frame on both builds. The 95th-percentile native update took 84.1 ms before and 93.9 ms after. A separate 24-frame capture read 36.62 MB and 41.62 MB of RGBA pixels respectively. The pets chose different movements, so this comparison cannot establish how much of the time difference came from canvas readback. A matched 60 FPS run should measure readback rectangle, bytes and duration alongside native update intervals. [Live worker frame counters and motion captures](https://github.com/PetzReframed/Reframed/actions/runs/47142418453)
