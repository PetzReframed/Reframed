# Profiling and rejected optimisations

[Documentation](../../README.md) | [Performance](README.md)

Where the native Application spends an update, the optimisations that the first profiles led to, the candidates
that were tried and rejected with the reason for each, the exact candidates that were designed and not built, and
the reference measurements of a populated room. How the
measurements are made, and the gates a comparison has to pass, are in
[performance checks](../testing/performance.md); the later optimisation passes are in the `update-cost-*` pages of
this folder.

All figures are measurements on one development machine in headless Edge or in Node. They are not a cross-device
guarantee, and a figure from one workload says nothing about another.

## The bounded start-up profile and what it changed

`python tests/petz/check_browser_application_startup.py --updates 20` runs 20 browser-owned updates from the original
resources, including the transition from the Family Room to the Adoption Center, with 358 registered actors and 19
frame publications. After the loop the offline run holds no gameplay request, native stack frame, display lease or
active timer. The 371 by 250 display has 28,078 colours and the final pixel hash `3571351652`, which every change
below leaves unchanged.

CPU samples of this loop identified shared storage access and scene sorting as the main costs of a steady update.
The changes made for them cache no gameplay value and do not change the shared random sequence:

- **Storage access.** Live rectangle facades, parsed field-name descriptors and pointer DataViews are reused. They
  hold no field values and no resource contents. Heap ownership, freed-allocation, alias, alignment and range checks
  stay. Valid shared rectangle-history storage uses the original overlapping byte copy; projections that are not
  shared and invalid ranges keep scalar access and the diagnostic write order.
- **Scene order.** The complete adjacent-comparison schedule of `4c1ce0` is kept, with its overlap constraints,
  signed depth overflow, ties and dirty flags; no general-purpose sort is substituted. A snapshot is used only for
  original actor storage with direct scalar fields, verified inherited `+28` rectangle access, primitive force
  arguments, no scene-order override and physics modes other than 0 or 3, so the fast loop has no Area horizon
  callback. Unknown tables, property aliases, pointer-promoted scalar fields, observable argument conversion and
  ground-dependent actors keep the live path. Relative ordering and recursive child ordering still run afterwards.
  Differential tests compare 48 seeded cases with the live virtual-dispatch path, including every relative-order
  mode; separate cases keep callback effects. The measured Adoption vector holds 328 actors on entry and 329
  afterwards, 320 of them weather particles, all in mode 1.
- **Availability filtering** captures the receiver table once, as the original load and virtual call at
  `4c935c..4c9362` do. Tests exercise a getter that changes after that first read. The supported actor classes and
  the unavailable checks are unchanged.
- **Brightness conversion** uses nine fixed 256-byte look-up tables for the original byte transforms; exhaustive
  tests cover every input byte at every level, including repeated live content. Quantisation, padding, lock and
  unlock order and failure prefixes are unchanged.
- **Scene candidate queries** read and write single heap pointer words directly, keeping live backing and count
  reloads, interior view bounds and freed-owner checks. Base record projections keep an owner lifetime check;
  custom and interior aliases keep full backing validation.
- **Physics** reuses only verified immutable table classifications and guarded live rectangle projections.

Result on an uncontended machine: the 20-update loop takes 9.21 seconds, 6.62 of them the first room transition.
The last ten updates take 76.3 to 85.9 ms, median 81.35 ms, against 95.35 ms in the matched run before the changes
(about 15% for all of them together; the gain is not attributed to any one cache). Physics candidate collection,
weather drawing and update, scene ordering and shared field access remained measured costs.

Regression tests: `native-runtime-memory`, `native-actor-storage`, `native-frame-point-virtuals`,
`native-world-scene-order`, `native-pet-update-phases`, `native-alpo-id-allocation`, `native-scene-membership`,
`native-surface-brightness`, `native-scene-candidate-query` and `native-alpo-physics`; the matching
original-executable tests pin the sort, the filtering and the history behaviour.

## Where an update's time goes

**One pet, main runtime.** The persistence fixture
(`python tests/petz/check_browser_native_application_persistence.py` with `PETZ_APPLICATION_CPU_PROFILE=1` and
`PETZ_APPLICATION_PET_TICKS=100`; see [gameplay CPU sampling](../testing/performance.md#gameplay-cpu-sampling))
completes 100 pet updates and 104 world updates in the Family Room at 1020 by 718. Its 97 warmed, unsuspended update
samples have a median of 17 ms and a 95th percentile of 24.415 ms. Of 1,797.839 ms sampled inside gameplay, runtime
memory and actor storage account for 550.69 ms of self time (about 30.6%), Ballz drawing for 183.91 ms self and
355.50 ms inclusive, and script popping for 268.68 ms inclusive (inclusive times overlap and must not be added). The
profile is of the page; it does not measure a worker's execution, and it is a diagnostic workload, not evidence that
several pets, weather and long sessions meet the frame budget.

**Two pets, both runtimes.** A male and a female cat in the Family Room, 40 settle updates and two
measured windows of 120 updates per runtime, presentation at the server's default of 20 FPS:

| Runtime | Median update | 95th percentile |
| --- | --- | --- |
| Main | 26.3 and 28.9 ms | 39.0 and 43.3 ms |
| Worker | 26.7 and 24.0 ms | 33.9 and 29.4 ms |

Both sustain about 20 world updates and 20 new presented frames per second in this bounded workload. Within the
sampled world updates, heap plus actor-storage self time is about 31% in both runtimes; Ballz drawing is 20 to 23%
inclusive and PopScript 20 to 25%, with Cartesian pose calculation 8 to 9% inside those overlapping paths. All
self samples in functions named `create*` total about 3%, and garbage collection takes 35 to 50 ms of each sampled
window of about 7.5 seconds, so neither a stateless-factory nor a closure cost dominates, and no new cache follows
from these counts alone. The two runtimes follow natural, different random trajectories.

**The same workload traced** ([instrumented timing-drift attribution](../testing/performance.md#instrumented-timing-drift-attribution),
[observer cost](../testing/performance.md#observer-cost-and-endpoint-timing)): the task around an update is
compute-bound, but about half of its CPU is the harness's own fingerprinting outside the update. Whole-task figures
are therefore not the engine's cost, and the earlier failed A/A gate is neither explained nor repaired by them.

**Copy volume.** The display conversion transports about 5.6 times the useful bytes, because its input spans
include the bytes between rows ([surface copy-volume census](../testing/performance.md#surface-copy-volume-census)).
Whether that costs measurable update time is open; the packed-row candidate that would avoid it is among the
rejected ones below.

## Every room profiled twice

Two CPU profiles of the logic update over all pet rooms, taken with the same harness two days apart. The first
ranked the parts of an update before the exact rewrites of those parts and before the
[WebAssembly pixel kernels](wasm-kernels.md); the second measured the tree after them and ranked what was left.
Neither changed code.

**Method.** The served page in headless Edge, Fast weather on, 60 FPS presentation, the main and worker runtimes,
20 settle updates and then 40 measured updates in each room, with a CPU profile. Rooms: Family Room, Kitchen, Back
Yard, Snow Scene, Beach, South Seas and Adoption Center (the pets stay out of the Adoption Center). First profile:
the saved test dog pair and cat pair in the main runtime and the cat pair in the worker (the worker run covers the
first five rooms), plus the page thread and the Node scene bench with the saved test male cat; the machine was
fully loaded. Second profile: no pets, the saved test cat pair (a male B+W Shorthair and a female Calico) and the
saved test dog pair (a male and a female Scottie), each pet configuration in two sessions; rain and snow were also
forced in the Back Yard, measured after 150 updates of falling; default configuration (up to 10 pets, adoptable pigs
and bunnies on, the WebAssembly kernels loaded with SIMD); machine load (total CPU, including the run itself)
averaged 50% (14–99%).

### Rates

In the first profile, with no pets every room kept 20 updates a second in the main runtime (median update 14–40 ms). With
two pets every room fell to 8–15 updates a second (median 52–106 ms): the pets, not the weather, were the lag.

In the second profile, with two pets every room runs at 17–20 updates a second in both runtimes, with a median update of
24–57 ms. p95 is still over 50 ms in most pet rooms (41–132 ms). Updates per second / median / p95; for the second profile
the first session, then the second:

| Room | main, cats, first profile | main, cats, second profile | main, dogs, first profile | main, dogs, second profile | worker, cats, first profile | worker, cats, second profile | worker, dogs, second profile |
|---|---|---|---|---|---|---|---|
| Family Room | 15.0 / 62 / 92 | 19.5 / 38 / 62; 18.0 / 52 / 92 | 13.3 / 68 / 97 | 19.9 / 35 / 55; 20.0 / 37 / 56 | 11.0 / 84 / 118 | 20.4 / 34 / 57; 20.1 / 40 / 65 | 20.2 / 33 / 60; 17.5 / 52 / 72 |
| Kitchen | 12.7 / 70 / 113 | 20.0 / 31 / 59; 20.1 / 37 / 48 | 11.6 / 77 / 173 | 20.3 / 36 / 55; 19.6 / 40 / 63 | 9.6 / 81 / 213 | 20.1 / 34 / 42; 20.3 / 36 / 52 | 20.2 / 36 / 53; 19.4 / 48 / 74 |
| Back Yard | 11.8 / 72 / 124 | 19.6 / 32 / 48; 20.2 / 37 / 56 | 10.0 / 78 / 179 | 19.8 / 38 / 69; 19.4 / 38 / 66 | 8.8 / 74 / 270 | 18.2 / 43 / 106; 19.2 / 34 / 100 | 19.6 / 40 / 65; 17.0 / 57 / 72 |
| Snow Scene | 12.0 / 75 / 103 | 20.4 / 29 / 41; 19.3 / 42 / 64 | 10.2 / 85 / 130 | 20.1 / 31 / 64; 19.7 / 30 / 68 | 7.7 / 106 / 351 | 20.4 / 34 / 54; 19.3 / 42 / 100 | 18.5 / 44 / 85; 17.0 / 50 / 91 |
| Beach | 12.5 / 68 / 102 | 19.0 / 30 / 106; 18.8 / 30 / 132 | 12.1 / 70 / 136 | 20.1 / 24 / 50; 20.0 / 29 / 49 | 10.9 / 67 / 332 | 19.5 / 26 / 46; 20.2 / 36 / 68 | 20.2 / 30 / 56; 17.7 / 52 / 67 |
| South Seas | 12.5 / 52 / 77 | 19.9 / 26 / 41; 19.0 / 34 / 61 | 7.7 / 66 / 505 | 20.0 / 36 / 49; 20.0 / 34 / 47 | – | 19.9 / 30 / 55; 20.0 / 30 / 64 | 20.0 / 32 / 42; 19.6 / 45 / 64 |
| Adoption Center | 20.0 / 14 / 15 | 20.0 / 6 / 9; 20.0 / 8 / 12 | 20.2 / 15 / 17 | 20.0 / 6 / 8; 20.0 / 7 / 10 | – | 20.0 / 6 / 10; 20.0 / 7 / 13 | 20.0 / 6 / 11; 20.0 / 10 / 14 |

The second worker session with the dog pair ran at 67% machine load and was the slowest.

- **No pets** (second profile). Every room keeps 20 updates a second, with a median of 7–17 ms. The exception is the
  Snow Scene (17.8 main, 15.3 worker). In both runs a scene host pet arrived inside the measured window: its
  creation and breed initialization took one 665 ms update, as in the original.
- **Presentation.** In the first profile the back surface, 24-bit BGR, was converted to RGBA once per publish in the
  display StretchBlt (1–6 ms per update); in the worker the page thread was 95–98% idle and the in-between-frame
  motion capture ran inside the worker update (2–10 ms); in the main-runtime runs the page presented no in-between
  frames (new frames per second equalled updates per second). In the second profile the worker runtime's page presents
  50–62 new frames a second with two pets (22–31 in the first), and the page thread is about 1.8 ms busy per
  update. The main runtime presents only the 20 frames a second it publishes, with no in-between frames.
- **Forced rain and snow, Back Yard** (second profile; about 118 particles falling, 150 updates after the start):

  | | main | worker |
  |---|---|---|
  | No pets | 20.0 / 36 / 49 | 20.0 / 42 / 50 |
  | Cat pair | 16.9 / 52 / 82 | 12.2 / 73 / 111 |

  Before the [falling rain and snow](update-cost-scenes-and-weather.md#falling-rain-and-snow) changes, rain with no
  pets ran at 5.8–6.2 updates a second. With the cat pair, region add (7.9–9.6 ms per update), the weather
  particles (7.3–9.1 ms) and toy sprite drawing (about 5 ms) are the largest blocks.

### Where the time goes with two pets

In the first profile, as inclusive shares of the busy update time, which varied widely between rooms and runtimes:

| Group | Share |
| --- | --- |
| PopScript `4826c0` (pet frame update) | 9–29% |
| Ballz pet drawing (raster loops 2–9% of it) | 12–28% |
| Footsteps and footprints (`4b0530`, `4e8140`, GetUniqueID `4ac930`) | up to 16% |
| Scene and social candidate queries (`41b6b0`, `4b9970`) | up to 16% |
| Sound playback (sound-list `fgets` `491590` on every play, ADPCM decode, the audio-context proxy) | up to 13% |
| GetCartesianCoordinates `4564b0` | 2–11% |
| DoPhysics `4a9ac0` | 1–7% |

GoalManager requests (`51c260`) reached 19% in some worker rooms. By kind, about 30–35% of the busy time was the
generic heap and record layer (`native-runtime-memory.js`, `native-actor-storage.js`); the sprite and palette pixel
kernels were 1–4%.

Both profiles as inclusive busy CPU per update (the mean of the 17 pet-room profiles of the first is 104.8 ms; of
the 48 pet-room profiles of the second, both runtimes, 48.0 ms):

| Group | First profile | Second profile |
|---|---|---|
| Ballz pet drawing (raster spans 2.6 ms of it) | 20.3 ms (19%) | 10.2 ms (21%) |
| PopScript `4826c0` | 20.0 (19%) | 8.3 (17%) |
| GetCartesianCoordinates `4564b0` | 6.5 (6%) | 3.2 (7%) |
| Scene and social candidate queries | 8.7 (8%) | 3.2 (7%) |
| PlayFootstep `4b0530` and its footprint | 6.0 (6%) | 2.9 (6%) |
| Case drawing (`4e40e0`) | 4.8 (5%) | 3.0 (6%) |
| DoPhysics `4a9ac0` | 4.7 (4%) | 2.0 (4%) |
| Idle world checkpoint (between updates) | 1.9 (2%) | 2.0 (4%) |
| Scene membership / scene order / CaseZSort | 2.7 / 2.9 / 2.4 | 1.7 / 1.6 / 1.3 |
| GoalManager request `51c260` | 3.6 (3%) | 1.2 (2%) |
| Sound playback `48c040` | 3.2 (3%) | 0.6 (1%) |
| Region add `47b240` | 2.8 (3%) | 0.7 (1%) |
| Display blit / motion capture (worker) | 2.7 / 1.6 | 0.9 / 0.9 |
| GC | 1.9 (2%) | 0.7 (1%) |

By file, in the second profile the record and heap layer is still 35% of the busy time (16.7 ms; 37% in the first). Self
time: the record field getter (`native-actor-storage.js`) 3.6 ms, `bytes` 1.1, `word` 1.1, `pointerToken` 0.8, the
setter 0.6, `register` 0.6 and `resolvePointer` 0.5. The only pixel loops in the top 15 are the texture span copy
(0.5 ms) and the sprite run decoder (0.5 ms).

**What lies between the two.** The exact changes to
[Ballz drawing bookkeeping](ballz-drawing.md#bookkeeping-around-each-primitive),
[PopScript, sound playback, footsteps, dispatch glue, pose and physics](update-cost-pets-and-dispatch.md),
[the record layer](native-records.md), [the refresh checkpoint](update-cost-case.md#the-refresh-checkpoint),
[scene candidate walks and falling rain and snow](update-cost-scenes-and-weather.md), and the WebAssembly kernels.
Busy time per update and page-thread CPU time per update (CDP ThreadTime, main runtime) both roughly halved: with
pets 56–120 ms became 34–55 ms, and with no pets 32–41 ms became 12–23 ms (not counting the Snow Scene host
arrival). The relative shares moved only where a change removed a whole cost: sound 3.0% to 1.2%, region add 2.7%
to 1.4%, candidate queries 8.3% to 6.6%, GoalManager 3.4% to 2.4%, `(program)` 2.5% to 1.0%. The other groups fell
in proportion. Part of the halving is therefore the lighter machine load, which could not be measured apart: the
first profile's snapshot tree did not start on the assets of the second (the application UI bundle had moved from v17 to
v19 and the project bundle had gained entries).

**Up to 10 pets and adoptable pigs and bunnies** (default on) cost nothing measurable per update. The cat pair in
the Family Room, Back Yard and Snow Scene (main runtime, 60 updates per room, two interleaved rounds) gave 42.6 ms
busy per update with the defaults, 42.8 ms with 2 pets and no pigs or bunnies, and 41.5 ms with no pigs or bunnies.
Rates were 18.6–20.3 updates a second in every case. (The same comparison with WebAssembly hidden is in
[WebAssembly pixel kernels](wasm-kernels.md#measured-effect).)

### What the second profile left, by group

Two pets, ms per update of the 48 ms mean, with the gain estimated then. To get every pet room under 50 ms at p95,
the update needed about 15–25 ms more off; items 1 to 4 and 6 together were estimated at 8–13 ms. Each item links
to the page that describes what was then done and what it measured.

1. **Ballz pet drawing, 10.2 ms.** Lines 3.7 (the surface line 2.5), circles 2.4, pen 1.3, paint 0.6; the raster
   spans are 2.6. What is left is per-primitive heap bookkeeping: XMemory accessors in the texture lock, record
   pointer writes into the coordinator's frame, and the scanline accessors. Estimated gain 2–3 ms. Files:
   `native-ballz-draw-kernel.js`, `native-ballz-storage.js`, `native-memory-storage.js`, `native-raw-memory.js`,
   `native-draw-spans.js`. See
   [span lookups, row loops and the texture lock](ballz-drawing.md#span-lookups-row-loops-and-the-texture-lock).
2. **Record field access in the hottest callers.** The getter and setter (4.2 ms self) and `bytes`/`word`/`locate`
   (2.9 ms). The V8 dictionary-mode finding holds on this tree: the second instance of an XMemory block, stack,
   resource library, Ballz frame, PetzInfo descriptor block, texture bitmap or global pet state, and every Ballz
   node, Ballz Cartesian block, PetzInfo block, texture DIB header, weather particle and Alpo execution and update
   record, is a dictionary-mode object (a `%HasFastProperties` probe). Shared accessors were tried twice (in the
   record layer and in an object-shapes trial, which was not kept). Neither made the whole update faster, because
   the indirection in the shared accessor costs what fast mode saves. The lever left is span reads at the hottest
   call sites, as the Ballz kernel and the candidate walks did. Estimated gain 2–4 ms. Files: the hot callers, with
   `native-actor-storage.js` and `native-runtime-memory.js` exporting the spans. See
   [native record access](native-records.md#where-the-layers-time-goes).
3. **PopScript, 8.3 ms.** On a pose-cache miss: FramePose 0.7, initial sizing 0.5, the diff frame 0.33,
   `acquireRawFrame` 0.31, dynamic ball sizes 0.25. Contact and footsteps take 3.0 and MoveFrameRect 2.3. Estimated
   gain 1–1.5 ms. Files: `native-heap-frame-geometry.js`, `native-frame-pose.js`, `native-initial-frame-sizing.js`,
   `native-raw-frame-composition.js`, `native-raw-frame-groups.js`, `native-dynamic-ball-sizes.js`. See
   [the stages of a cache miss](update-cost-pets-and-dispatch.md#the-stages-of-a-cache-miss).
4. **Footprints, about 4.2 ms.** The Alpo build 0.9, FootSprite initialization 1.05 (its LoadInfo 0.28),
   GetUniqueID 0.48, destruction 1.3, the move into the scene 0.17. Estimated gain 1.5–2 ms. Files:
   `native-footprint.js`, `native-download-area-footstep.js`, `native-alpo-construction.js`,
   `native-alpo-destruction.js`, `native-breed-load-info.js`, `native-alpo-id-allocation.js`. See
   [footsteps and footprints](update-cost-pets-and-dispatch.md#footsteps-and-footprints).
5. **Weather while it rains, with pets.** Region add 8–10 ms, the particles 7–9 ms, toy sprite drawing about 5 ms.
   This is the one case still at 12–17 updates a second. Estimated gain 5–8 ms while it rains. Files:
   `native-region-add.js`, `native-weather-update.js`, `native-weather-particle-drawing.js`,
   `native-toy-drawing.js`, `native-texture-sprite.js`. See
   [region add and the raindrop draws](update-cost-scenes-and-weather.md#region-add-and-the-raindrop-draws).
6. **Scene walks, about 11 ms in total.** Candidate queries 3.2, GoalManager 1.2 (9 ms in one South Seas profile),
   scene membership's ordinal walk 1.7, scene order 1.6, CaseZSort 1.3, DoPhysics 2.0. Estimated gain 2–3 ms. Files:
   `native-scene-candidate-query.js`, `native-social-candidate-query.js`, `native-goal-manager-candidates.js`,
   `native-scene-membership.js`, `native-world-scene-order.js`, `native-pet-case-z-sort.js`,
   `native-alpo-physics.js`. See
   [scene candidate walks](update-cost-scenes-and-weather.md#scene-candidate-walks).
7. **Case drawing, 3.0 ms on every published frame.** Filmstrip paint 0.94, label translation 0.36, button frames
   0.21, virtual dispatch 0.30, text measurement 0.08. Translated labels and per-call factories can be kept between
   frames. Estimated gain about 1 ms. Files: `native-case-drawing.js`, `native-shell-labels.js`,
   `native-surface-text.js`, `native-filmstrip-frames.js`, `native-case-slots.js`. See
   [drawing the Case](update-cost-case.md#drawing-the-case).
8. **Idle world checkpoint, 2.0 ms per update interval** (3.2 ms in the Back Yard). The capture still reads every
   child's table and `+1c8` to build its inputs (0.5 ms), plus its own code (0.4) and the Host saves that are not
   skipped (0.4). Estimated gain 1–1.5 ms outdoors. Files: `browser-world-checkpoint.js`,
   `browser-native-application.js`. See [the refresh checkpoint](update-cost-case.md#the-refresh-checkpoint).

Smaller items of the record layer, measured in the same profile:

- The `nativeStackWords` view build (`native-stack-storage.js`, one `defineProperty` closure pair per DWORD) is
  0.17 ms per update inclusive, at most 0.5. Gain at most 0.15 ms, more while a pet or scene host is being built.
- The `references` Map token lookup in `resolvePointer` (`native-runtime-memory.js`) is about 0.9% of the update
  (about 0.4 ms). A paged array would save about 0.3 ms (see
  [the token lookup](native-records.md#pointer-reads-the-token-lookup) for what was done instead).
- The raw-frame pointer cache (`getRawFramePointer`) is 0.18 ms per update. Its warm-up is a memory effect, not
  update time.
- The payload's 274 MB copy of the files packet (`native-application-loader.js` restore, then
  `browser-runtime-filesystem.js` copies it again with `slice()`) costs nothing per update. It costs 274 MB of
  memory and a copy at start-up, about 0.17–0.25 s in a Node microbenchmark of 2,000 file-sized slices.
## Presentation at 60 FPS

Measurements with presentation set to 60 FPS in the test browser's storage (the default and the native 20 Hz update
rate were not changed), with the same two cats and two windows of 120 updates. The design is described in
[presentation](presentation.md).

- **A gap on the main runtime, found and closed.** At first the main runtime delivered 19.8 and 20.2 new frames per
  second with no pose render at all: `browser-frame-presenter.js` had no `motion` or `poses` methods, which
  `browser-native-application.js` requests optionally. The worker delivered 59.0 and 62.7 new-frame counter
  increments per second at 20 world updates per second, rendered 73 and 136 intermediate pet poses, and the page
  accepted 21 and 42 pose packets (rejecting 0 and 1 as stale) and composed intermediate poses 29 and 67 times.
  Capture was allowed 89 and 96 times and denied 33 and 33 times by the budget and phase decision.
- **The correction** shares the worker's producer through `browser-frame-producer.js` and connects the main
  runtime's presentation to its capture, budgeted pose renderer and compositor. At 20 FPS the main runtime keeps
  direct backing presentation and inactive capture. At 60 FPS snapshots are immutable and hold the native
  presentation gate until shown; binding ownership rejects late snapshots; an image is counted as skipped only when
  it was actually replaced; pending overlay styles and positions survive discarded snapshots in sequence order
  until presented or unbound. Regressions cover out-of-order delivery, unbind and rebind, one-time styles like the
  Case's and both transitions between 20 and 60.
- **After the correction** the main runtime renders 32 and 36 intermediate poses, composes 18 and 22 intermediate
  pose frames and shows 26.7 and 27.3 new-content callbacks per second at 20 world updates per second (median 33.7
  and 32.9 ms, 95th percentile 47.7 and 46.2 ms). The worker renders 22 and 201 poses, composes 5 and 87 frames and
  shows 58.2 and 63.0 callbacks per second (median 30.6 and 24.2 ms, 95th percentile 37.7 and 38.7 ms). This
  establishes that the main runtime can interpolate, not a matched speed-up and not sustained 60 FPS on the main
  thread. The new-frame counter includes translation and final phases; it does not mean that every pet is
  interpolated on every frame.
- **Parity.** The original-pet parity gate passes with 140 intermediate renders, 120 exact current-pose comparisons
  and 543 shared random draws: backing frames, goal and plan frequencies, the random sequence and save bytes match.
  With 60 FPS selected, the main-thread Case search workflow shows no alignment error in 259 visible-frame samples
  over 22 Case positions ([Case search acceptance](../testing/interface-controls.md#case-name-search); an
  empty-roster integration check, not a populated measurement).
- **The pose deadline.** The shared producer anchors its estimated pose deadline before it processes pending
  backing surfaces. It used to add the remaining budget to the clock after the synchronous publication work, which
  gave that work back as extra time; publication and every pending surface now consume the same idle budget. The
  regression and the populated delivery run are in
  [shared producer deadline and populated delivery](../testing/performance.md#shared-producer-deadline-and-populated-delivery).

## Rain in the South Seas

Profiles with the two cats, 60 FPS presentation and rain forced through the weather controller's countdown and
flags; the method and the gates are in
[populated South Seas rain profiling](../testing/performance.md#populated-south-seas-rain-profiling).

| Run | Median update | 95th percentile | Updates per second | New-content callbacks per second | Intermediate renders, compositions |
| --- | --- | --- | --- | --- | --- |
| Main | 31.4 ms | 46.7 ms | 20.00 | 25.0 | 35, 9 |
| Worker, first run (failed the render requirement) | 38.4 ms | 49.0 ms | 20.01 | 58.5 | none recorded |
| Worker, instrumented diagnostic | 33.0 ms | 45.4 ms | 20.01 | 57.8 | 17, 7 (4 pose packets accepted) |

In the instrumented worker run, of 131 planning decisions around the 120 timed updates 78 rejected the budget,
capture switched on 27 times and off 27 times, and 13 render-loop checks rejected the deadline; all 25 candidates
that reached the continuity check also passed the current-pose, native-pixel and bitmap checks. That shows budget
and deadline pressure in rain; it does not explain the first worker run, whose pose counters were not kept. Both
successful runs had SIMD WebAssembly ready and 96 of 256 rain particles falling at the last observation. In the
worker run the page thread was 93.7% idle; the profiles point at Ballz drawing, region aggregation and the native
update for further work. Callbacks per second do not establish interpolated pet animation. No change to the port
followed from these profiles.

Read from the sampled stacks of the two profiled runs, Ballz `line` to `surface` is the place to look next:
inclusive surface samples total 200.11 ms (main) and 161.01 ms (worker) over the recorded windows, while region-add
self samples are only 56.17 and 74.69 ms, too little to justify rewriting its predicate, and the individual Ballz
getter and word paths contribute a few sampled milliseconds each (the accessor cost is spread out). These figures
leave out sample gaps over 100 ms, are not wall-clock times, and overlapping parent and child phases must not be
added. The code concerned is `web/petz/native-ballz-draw-kernel.js` and `web/petz/native-line-scanlines.js`.

## Rejected optimisations

Each candidate preserved behaviour in its tests and was still left out, because no consistent gain was shown. The
rule is the one of the [controlled replay](../testing/performance.md#controlled-populated-optimization-replay): a
candidate must show a whole-update gain beyond the baseline's own run-to-run variation.

- **Scalar `penPrepare` basis rotation.** Passes 800 seeded whole draws and 256 scratch-alias and invalid-angle
  cases. After 1,000 warm draws per lane and workload, 20 alternating batches of 400 draws improve paired whole-draw
  medians by 4.68% (textured head), 5.13% (non-head) and 3.50% (mixed). The populated browser gate does not show a
  consistent whole-update gain: adjacent medians change by −1.62% and −0.84% on the main runtime and by +6.34% and
  −2.50% in the worker (positive is slower), while the main baseline itself varies by 1.14%, and aligned updates and
  tails show order effects.
- **Packed rows for the display conversion.** Parity passes; the Node screen is inconclusive and its one stable case
  regresses ([packed-row copy experiment](../testing/performance.md#packed-row-copy-experiment)).
- **Batched WebAssembly BGR conversion.** Output is preserved, with no consistent copy-inclusive gain: at the game's
  1020 by 718 size it is 1.6 to 2.3% slower, and smaller sizes are mixed. The SIMD and scalar kernels and the
  per-row display calls remain.
- **Guarded bulk copies of the pet's after-draw rectangles and bookkeeping.** About 156 to 195 ms per 20,000 calls
  against 70 to 86 ms for the existing field accesses.
- **Four redundant comparisons removed from the containment check of `native-region-add.js`.** All tested behaviour
  is preserved, including 1,500 seeded whole-operation differential cases and 62,500 signed or malformed-row edge
  cases. Alternating whole-operation timings over covered, rain-like, overlapping, removal and growth workloads are
  mixed: three to six of ten pairs improve in each.
- **Guarded spans kept across Ballz line reads.** Passes the differential, line and raster suite, including 800
  seeded whole-draw comparisons with faults. Whole-draw timings are mixed; the sample with eight active lines
  differs by about 1% in aggregate.
- **Reusing a repeated palette colour in sprite mode 4.** Faster on synthetic long runs, slower on short ones. A
  read-only audit of 366 original SPR resources (13,546 frames) finds no mode-4 frame: the Family Room, the Case
  and its door and every original toy SPR use modes 1, 2 or 3, and generated Case skins use mode 2. The candidate
  has nothing to act on.
- **Batching mode-1 literal palette look-ups.** The art would suit it: runs of at least 32 pixels hold 86.07% of
  the Case's and 75.36% of the toys' literal pixels (at least 16: 92.13% and 88.53%; fractions of all frames, not
  of what is drawn). The final candidate is still 7.71% slower at length 32 and only 2.05% faster at length 128. It
  was removed although it passed 45 parity tests; the boundary, callback and overlap regressions written for it
  remain and pass against the restored decoder. A comparison over 1,640 original frames was prepared and not run.
- **Eager caching of fixed-base pointer alignment.** Isolated pointer reads and writes are about 13% faster and 44
  memory and storage tests pass, but the matched empty-roster browser workload does not support it: main A/B/B/A
  median update times are 5.005 and 4.880 ms before against 5.490 and 5.105 ms after; worker 5.060 ms before against
  5.315 ms after, with exact random numbers, actor bytes, display pixels and ownership in every lane. A lazy variant
  gives no general gain either (reads 11.71% slower, writes 16.18% faster). The detachment, resize, alignment and
  lifetime tests written for it remain.

The candidates' sources and benchmark scripts are not tracked. Rerunning a benchmark needs the rejected module
selected explicitly: the port holds the baseline, so an unchanged script would compare the baseline with itself.

## Candidates not built

Exact changes that were designed by reading the code and not built, each with what it needs first. They differ
from the rejected optimisations above: none of them was implemented or timed. The rule they must keep is
[pointer token numbering](native-records.md#pointer-token-numbering).

### Replaying a repeated social query

A [goal request](update-cost-longest-updates.md#the-steps-of-a-request) runs the social query `+384` (`4b6530`)
about four times. The one design found that would keep token numbering:

1. Keep, per pet, the inputs the query read (the Area's child count and storage, each child's identity, table,
   `+1c8` and the adjectives the three terms read, the same for each pet's Host) and the accepted sprites.
2. On the next query, read those inputs again and compare. In the Family Room this is a few dozen field reads.
3. When equal: issue and release as many tokens as the query's own temporaries issued, then append the accepted
   sprites to the caller's vector with the real row operations.

Step 3 needs no change to the heap: a registered automatic frame of *n* bytes whose *n* one-byte views are each
asked for a token and which is then released issues exactly *n* counter tokens and leaves them released, as freed
temporaries are. The number *n* can be measured on a real run with the non-issuing probe of `scratchTokens`.

What has to be established before building it:

- *n* is the same on every run with equal inputs. A sprite's ring head and a table receive a number at their first
  store and keep it, so the first run after any change issues more than the later ones; the count must be taken
  from a later run, and a run whose count is used must provably store no pointer to anything that was not numbered
  before.
- Every token the query issues belongs to an allocation or frame the query releases (then the replay leaves the
  same released set). A reference that is not backed by an allocation is dropped without being marked released; by
  reading, the query has none, but this has to hold for every table the walk can meet.
- The walk calls nothing with an effect for any child: every child's table must be one the adjective predicate
  answers from the child's own bytes. An unknown table goes to a world callback and must take the real path.
- The share of a request this removes, from a profile with fine sampling. By reading, the query is one of five
  parts of a selection and a request runs about four selections; the preferred-target part cannot be replayed (it
  reads the clock). If the query is 40% of a selection and selections are half of a request, three replays of four
  save about 15% of a request: 2 to 3 ms of a median 17 ms.

The size of that gain against a second code path in the social query is the reason it was not attempted without a
measurement.

### Request glue

Each of these is exact to remove and too small to show in a whole update; the sizes are estimates from counts.

- `createNativeGoalCandidateFilters(world)` is built once per descriptor in `51c450`, and each filter module builds
  its `child` chain once per call. Each filter module runs once per request, so keeping instances for the length
  of a request saves one small factory per descriptor.
- The per-call factories under each owner virtual (`child` of `native-goal-chase-filter.js` and
  `native-goal-gift-filter.js`): the target-type factory, the most frequent one (about 1,140 calls a request),
  already allocates only two closures. In the browser profiles named in
  [what a request update costs](update-cost-longest-updates.md#what-a-request-update-costs), `createNative…` self
  time inside enumeration is 3% in the 50-pet session and five single samples in a one-pet session.
- `51c910` projects every request row twice (a record-view set and three records each) to read one DWORD.
- `nativeGoalRequestRow` builds a record-view set, three records and two embedded properties on every call.
- The link head service builds its field name (`field` plus a hexadecimal offset) for every link.
- `52fe20` makes a byte view and two DataViews for every remembered row.

### One decode for three slices of a Case row

`paintRow` paints a row of the Case toolbar as a left cap, middle pieces and a right cap; each slice seeds a private
scratch from the surface, decodes the whole row frame over it and copies its own columns back: eight decodes for a
Case draw (see [row composition](update-cost-case.md#row-composition)).

- **What makes a shared decode exact.** The decoder writes each pixel from the encoded stream and that pixel's own
  previous value only (a skip keeps it, a literal replaces it, the two mode-3 blends mix the two), and where it
  writes does not depend on the scratch. A slice copies back only its own source columns, and what it seeds for
  them comes from surface columns no earlier slice has stored. So each stored pixel is the decode of the surface
  pixel that was there before `paintRow`.
- **The merge.** The left cap and the first middle piece have the same seed window (surface columns from the row's
  left edge), and the first middle piece never uses the last two source columns, which are the right cap's. One
  decode therefore serves the left cap, the first middle piece and the right cap when the last two scratch columns
  are seeded from the right cap's window. Every further middle piece keeps its own decode. A row of four slices
  goes from four decodes to two.
- **Conditions.** The row is at least four pixels wide (otherwise the caps overlap and the right cap's seed reads
  what the left cap stored); the records and the surface are the steady ones `rowSteady` already requires, so no
  read is observable; and the bytes the decoder reads (the film's records, the frame's descriptors and encoded
  runs, the palette) do not lie in the surface's buffer, because the merged order decodes before stores that the
  present order makes first. That last condition is the open one: it needs either a test on the frame's own byte
  views or a statement about which buffers a surface and a filmstrip can have.
- **Gate.** `tests/petz/native-case-drawing-overnight-fast.test.mjs` compares the module with the per-pixel
  reference over 1,500 seeded draws with mode-2 and mode-3 frames and would verify the change as it stands: the
  decodes are not in its log.
- **Expected.** The eight decodes cost 0.4 ms; half of them would go, about 0.2 ms per published frame.

### Closures built on every Mouse update

The [Mouse update](update-cost-pets-and-dispatch.md#the-idle-mouses-update) now constructs one biorhythm
service for its four consecutive trait calls, down from four. Each call still reloads the live trait
storage and captured virtual table. Idle ticks build the candidate-query proxy and adjective
predicate only when the counter exceeds 100. The fixture follows 101 ticks from counter zero without
allocating the proxy, then observes one query adapter on the following tick. The Alpo update
environment, frame-point virtuals and state machine still construct their own services. The earlier
profile estimated a few microseconds per factory. There is no new whole-update timing.

### A flat renderer for pet drawing

[Where a busy update's time goes](#where-a-busy-updates-time-goes) shows that the pets' Ballz draws are the largest
single part of a slow update and that no routine inside the draw stands out. What would lower the pet draw
substantially is a second renderer that reads a pet's balls, lines, paint balls and textures once into flat arrays,
rasterizes them in a tight loop (WebAssembly is available, see [WebAssembly pixel kernels](wasm-kernels.md)) and
then makes the draw's stores: the drawn flags, the line flags, the texture recolour fields and the clothes callbacks
at their places in the draw order. It needs a pixel comparison against the present kernel over every breed and
clothes resource before it can replace it. It was not built.

### In-between poses while the game is busy

The producer plans pet poses only while an update leaves room in its 50 ms interval, so a busy game shows none. Its
pets slide between their published pictures at the display rate
([frames that come late](presentation.md#frames-that-come-late)), and their poses change once per update. Poses for
every phase of a late frame need more renders than one pose drawing worker finishes in time: ten pets and five
in-between phases are about fifty pet draws for each update. It would take several pose workers, each keeping its own
copies of the pets it draws, and pose phases that follow the frame's time as the presenter's do. The capture also
adds time to an update that is already late. It was not built.

### Pets drawn on helper threads

A pet's draw has to finish before the next sprite in scene order paints over it, so the game thread draws ten pets
one after another. With the [flat renderer](#a-flat-renderer-for-pet-drawing) a pet's draw splits in two: collecting
its inputs and making the draw's stores on the game thread, and rasterizing from flat arrays, which reads no game
record. The second part could run on helper threads that share memory with the game thread, each pet into a private
picture with a mask of the pixels it wrote. The game thread would copy the finished pictures into the frame in scene
order, and wait for them before a sprite that is not deferred paints inside their bounds and before the frame is
shown. It needs draw modes that do not read the pixels under them, the random numbers of a growing fuzz table
(`global6634a0`) taken while collecting, and the presenter's capture around each draw moved to the copy. It was not
built.

#### Splitting opaque spans across two threads

A ten-pet Family Room update in Edge issued 37,966 palette and texture spans
over 265,770 pixels on a single destination. Of these, 15,388 spans were only
one pixel long. A Node replay kept the original order within each eight-row
strip and assigned alternating strips to one worker. Both threads used the
[same span writers](../../../web/petz/native-palette-spans.js). The replay
checked the complete output against the serial version on a blank surface.
This checks those writes only. It omits interleaved game draws and uses
already captured texture bytes.

| Replay stage | Median ms | p95 ms |
| --- | ---: | ---: |
| Serial | 2.41 | 3.92 |
| Partition commands and copy inputs | 1.58 | 2.54 |
| Dispatch and draw both partitions | 1.96 | 2.91 |
| Copy helper strips back | 0.70 | 1.34 |
| Two threads end to end | 4.34 | 6.50 |

These are 70 timed replays after 20 warm-ups under a CPU limit. Each row
has its own distribution. The 19,006 and 18,960 commands balanced well,
but drawing saved less time than preparing the batch alone cost. The game
keeps these writes local.

#### Sending whole pets to a drawing worker

A separate Edge experiment captured ten Family Room pets with the
[pose source](../../../web/petz/browser-ballz-pose-source.js). Each
[replica](../../../web/petz/browser-ballz-pose-replica.js) drew the current
pose with the recorded random draws. A separate worker replayed the batch
alone or sent alternate pets to one helper. The helper transferred its output
pixels and masks back. Both paths copied masked pixels in order into a scratch
surface. Each pet was checked against the actual draw with its own background.

| Ten pets, 12 timed replays after 8 warm-ups | Median ms | p90 ms |
| --- | ---: | ---: |
| One worker | 48.70 | 60.69 |
| Two workers, copy input buffers | 32.18 | 39.01 |
| Two workers, transfer input buffers and return them for reuse | 29.15 | 33.93 |

The input buffers held 6,036,412 bytes. Capture took another 4.79 ms and
the live draw took 40.00 ms for that batch. A separate run took 42.90 ms
with copied inputs and 40.39 ms for the live draw. These are limited-CPU
measurements while the game was running. They cannot predict a TPS gain.

Only five of ten initial replicas matched. After learning more references
and taking fresh snapshots all ten matched, including each timed replay.
Keep the synchronous draw. A replacement needs complete inputs before the
first draw, the original game-thread writes and random state, and a check of
the final frame with intervening sprites. Timing repeated draws of one batch
does not cover those costs.

#### Updating a persistent drawing helper

A second experiment alternated two captured poses of the same ten pets. One
helper kept the previous five remote input buffers. The sender compared blocks
of 32 DWORDs, sent changed blocks with their offsets, and copied any final
one to three bytes separately. Different buffer lengths required a full copy.
The helper applied each patch before drawing. The masks and pixels were
composited in order and each result checked against its captured background.

| After learning the references, 12 timed replays | Median ms | p90 ms |
| --- | ---: | ---: |
| One worker | 82.18 | 96.20 |
| Two workers, copy full inputs | 58.37 | 102.34 |
| Two workers, changed blocks | 52.69 | 66.55 |

For the five remote pets, changed blocks took 54,736 bytes plus the short
tails and message metadata. Whole buffers took 3,016,054 bytes. Finding the
blocks took a median 1.85 ms, included above. Capture and initial learning
are separate. Five pets differed on the first capture. The next captures
matched after learning missing references. A live renderer would need to
preserve the original draw until each new or changed pet can be drawn
correctly, including the first frame after a room change. Replaying the two
poses does not exercise changing sprite order, gameplay writes or input.

#### Capturing the first pose

Replaying the first capture with a fresh replica still produced four
differences among ten pets. Even a replay immediately after each live draw
differed for three pets in a separate run. The draw itself modifies paint
records, so resolving a pointer after drawing can return newer bytes.

The [pose source](../../../web/petz/browser-ballz-pose-source.js) now follows
the model's paint rows and texture array, retained resources from the pose
state, and the thick-line and polygon vectors before the first draw. The
[storage check](../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
changes those inputs after capture and checks the earlier bytes.

In two isolated ten-pet comparisons, all ten initial replicas matched the
native pixels without asking for additional references. Capturing that first
batch took 55.9 and 54.5 ms respectively. These observations cover the
individual pet draws. They leave the synchronous 20 FPS renderer in place.
To time a persistent helper, acknowledge only packets actually delivered to
it and reject the entire measurement if any pet is missing from either pose.

#### Ordered replay with capture costs

A ten-pet comparison kept every draw and acknowledged only received packets.
The first capture took 42.22 ms and needed no extra references. Every pet
matched the original pixels on both later captures and all timed replays.
The two later captures took 8.09 and 5.70 ms. Each estimate adds the cost
of the corresponding capture to its replay time. The 12 timed samples per
method include ordered mask composition and, for two workers, messaging and
the wait for results. With so few samples, p95 is the slowest observation.

| Replay method | Median replay ms | Median with capture ms | p95 with capture ms |
| --- | ---: | ---: | ---: |
| Single worker | 49.15 | 54.84 | 214.00 |
| Helper with full copies | 31.38 | 39.47 | 47.13 |
| Helper with changed blocks | 33.67 | 40.50 | 64.48 |

The five remote buffers shrank from 3,317,121 bytes to 53,448 bytes plus
tails and metadata, but finding changed blocks took a median 1.29 ms.
The full copy performed better in this run. Both helper estimates leave
about 10 ms for other work in a 50 ms update. Neither includes the work
needed to reproduce live drawing side effects or interleaved non-pet
sprites. Keep the synchronous game draw until a complete alternative can
demonstrate a gain during play.

#### Drawing side effects on painted models

A probe compared the bytes in each captured range before and after the
live draw. In two ten-pet Family Room frames, all 20 replicas matched the
pixels but all 20 assigned different pointer tokens to the angle records
in the model's paint rows. The pen at offset 0x4c stores the address of
the row's two angles at offset 0x7c. A helper that only knows the array
has to assign its own token when it writes that address.

The pose source now follows the existing angle pointers within the named
row range on first capture. An offline replay reconstructed the original
angle references, ran the capture code and supplied its new names to the
replicas. All 20 draws then matched the captured byte ranges, final scanline
value, pixels and recorded random draw counts. Only one of the 20 draws
used randomness, consuming six values. The check covers the ranges copied
for replay. It leaves first-time pointer creation, allocations outside
those ranges, callbacks and live application of changes unverified.

A fresh browser capture with the updated source needed no extra lookups
for either of two ten-pet frames. All 20 draws matched the live pixels.
Replaying the captured messages with their supplied pointer names also
matched every recorded range and final scanline. These poses consumed no
random values. The capture probe compared bytes during the live draw,
so its timing includes diagnostic work and is excluded from the speed
comparison.

#### Parallel replay with returned state

A separate Node experiment used the two recorded sets of poses. Each
thread held one replica per assigned pet. Timings include copying the
saved inputs into transferable buffers, sending them to persistent workers,
waiting for their output, and compositing masks in the original order.
For the state check each replica also copied every captured range back
into the input buffer before returning it. The comparisons against the
recorded pixels, byte ranges, final scanline and random counts ran outside
the timer. Both layouts used reduced JavaScript heaps and the same CPU cap.

| Drawing threads including caller | Pixels only median / p95 ms | With returned ranges median / p95 ms | Process RSS MiB |
| --- | ---: | ---: | ---: |
| Two, alternating pets | 37.93 / 65.44 | 39.75 / 58.03 | 318 |
| Three, groups of four, three and three | 33.82 / 111.05 | 34.46 / 47.06 | 393 |

Each column has 18 timed samples after 14 warmups. The p95 is the slowest
sample. The groups of three and four were chosen using earlier per-pet
timings, so these figures do not establish a scheduling rule. The replay
starts from saved bytes. Capturing live actors, checking for conflicting
changes, applying the results, and ordering other sprites are additional
costs. Even the lower median leaves less than 16 ms for all of that and
simulation in a 50 ms tick.

#### What can be prepared before a live draw

A separate browser experiment traced ten pets' draws in two Family Room
frames. Each draw created one new pointer token for offset 64 in the
660-byte automatic frame. The remaining observed allocations and releases
during those draws involved automatic storage only. Replacing a draw must
still issue that token for its live pen at the correct place and release it
with its frame.

Within each frame every pair of pets shared one captured range with a
write. It was the 1,024-byte scanline table at `global663488`. The
[polygon rasterizer](../../../web/petz/native-ballz-draw-kernel.js) clears
the prefix it uses before filling the polygon. The prefix an entire draw
overwrites extends to the **maximum** row count reached, even if the last
polygon uses fewer rows. In a replay of 20 saved draws, filling the table
with alternating test patterns before each draw and restoring the untouched
tail after it preserved all pixels, copied bytes and final row counts.
One draw used 47 rows and ended with only 10. This check excludes table
growth and callbacks that change the table.

The normal [pose source](../../../web/petz/browser-ballz-pose-source.js)
finishes recording texture locks **after** drawing. Replaying packets
strictly as they were before that step needed eight lookups on the first
frame and two on the next in one browser run. A test that read all existing
movable texture blocks ahead of time removed every lookup in two more
ten-pet frames. It also copied 210 blocks of 65,536 bytes up front, including
unused variants. The running game keeps observing the actual locks.

Another probe kept the previous ten draw receivers and read their current
pose caches when the first pet began drawing. It matched the first 57
BallState words, then projected the four bounds and selected cache index
into private copies. All 220 predicted poses over 22 subsequent frames
matched the frame bytes, points, state, bounds and captured buffer ranges
at their turns, excluding the shared scanlines. This checks a possible
scheduling point for this household. A miss, item drawn by a pet, shared
model write or different destination can invalidate the prediction.

#### Drawing five pets in parallel for comparison

A persistent helper learned texture locks from completed draws, then
received current poses for five pets at the start of each drawing pass.
The ordinary draws still ran. The experiment compared masked composition
on a copy of the original destination, final row count and captured
memory after each draw, excluding the untouched scanline tail.

In 107 passes, 507 of 535 attempts matched on all three checks. Of these,
499 were ready at the start of the ordinary draw. Sixteen attempts needed
a random value, five lacked a token, five missed the comparison deadline
and two still had a busy output buffer. An earlier trial had three
five-byte discrepancies in a single frame even though the pixels matched.
Their cause is unresolved. No helper output reached the running game.

Skipping a draw also shortens the time available for subsequent results.
Replaying the observed draw order against helper completion times gave
329 usable results. The model charged 2.09 ms median preparation time per
pass and included the measured mask composition cost for each usable
result. Total pet drawing time had a median of 36.26 ms in the original
sequence and 27.34 ms in the model. The median paired saving of 9.03 ms
excludes checking inputs and applying state. It is an estimate from an
instrumented run. Sustained TPS still needs a live implementation.

A follow-up compared the early inputs with those at each actual draw,
including the pose, bounds, pointers and captured ranges apart from the
shared scanlines. All 870 inputs matched. The 862 completed comparisons
matched the ordinary output. Five were late and three lacked tokens.

With two helpers the same check covered 1,472 attempts. All 1,314
completed comparisons matched. The other attempts needed random values
(57), lacked tokens (6) or were late (95). An extra draw receiver appeared
in 81 of 174 passes after setup. Restricting the timing model to the 93
passes with ten receivers left 509 usable results out of 744. The median
cost of preparing the eight candidates was 4.86 ms per pass. Comparing
inputs took a median 0.215 ms per candidate, copying returned bytes to
scratch space 0.075 ms and mask composition 0.030 ms. Including those
costs reduced the modeled median drawing time from 37.30 to 25.16 ms.
The median paired saving was 12.31 ms. Copying into scratch space does
not reproduce live pointer registration or lifetime effects. Neither
experiment explained the three earlier discrepancies.

A further browser check compared a 48-pixel margin on each side of the
pet and logged new pointer tokens and non-stack allocations. Of 712
attempts, 700 matched pixels and captured memory, eight finished late
and four lacked a token. No compared mask wrote outside the original
rectangle in this sample. Each ordinary draw issued one token for the
pen on the 660-byte stack. In 18 comparisons the replica also issued
other tokens. Matching output alone therefore does not establish that
the same changes can safely be applied to the live heap.

#### Transferring the active appearance record

The [PetzInfo layout](../../../web/petz/native-petz-info-storage.js) at
offset 0x1414 contains the active drawing model followed by two growth
models. A pointer to the aggregate used to transfer all 370,532 bytes
on every capture. The [pose source](../../../web/petz/browser-ballz-pose-source.js)
now names the active 123,508-byte model within the same allocation. A
separate request for another model expands the transferred range. The
[ownership tests](../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
check both the end of the active model and a later request for its neighbour.

Recapturing two sets of ten recorded draws reduced their combined buffer
size from 13,269,340 to 8,328,860 bytes. All 20 published draws matched
the captured pixels, writes, scanline counts and random draw counts.
For poses one third and two thirds between the two sets, 19 comparisons
gave identical masks and colours. Both layouts requested the same missing
texture handle on the remaining intermediate pose. That pose was not
compared. The replay used recorded model data and did not simulate growth.
The smaller transfer applies to pose capture. The synchronous 20 FPS
path does not send those packets.

#### Timing helper output in a running room

An isolated test server used one helper for five of the ten pets in the
Family Room. It sent current poses at the first pet draw, then compared
each predicted input with the live input at that pet's turn. For an
eligible result the game thread issued the pen token, copied the returned
state and scanline prefix and composited the mask at that point in the
draw order. It drew the pet locally when the result was late, the helper
requested randomness, or the inputs or pointer operations were unsupported.
The experiment did not compare each installed output against another
native draw. It measures cost and cannot establish correctness.

The first 240 timed updates used eight 30-update windows in the order
ordinary, helper, helper, ordinary, helper, ordinary, ordinary, helper.
Publication includes preparation, messaging, checks, fallback draws and
composition. Absolute times varied substantially even within each group.

| Path | Tick median / p95 ms | Publication median / p95 ms | Rest of tick median / p95 ms |
| --- | ---: | ---: | ---: |
| Ordinary | 106.39 / 176.16 | 54.54 / 98.42 | 49.05 / 95.30 |
| Helper | 112.61 / 171.12 | 56.63 / 82.72 | 53.49 / 93.07 |

Including warmup and settling, 498 of 770 candidates were used.
Median preparation was 2.70 ms per pass. Checking an accepted input
took 0.57 ms and applying its output took 0.43 ms at the median.
The five pets were selected in the first pass. As their positions
changed, 193 of 219 late results were for pets in the first half of the
draw order. The experiment showed no reliable speedup.

| Isolated run at 20 FPS | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Two pets, ordinary | 15.22 | 41.3 / 140.7 | 90 / 244 | 15.09 | 242 / 243 | 60.4 / 1689 | 78 / 72 |
| Ten pets, alternating | 8.11 | 109 / 167 | 241 / 241 | 8.11 | 239 / 240 | 74.9 / 2125 | 53 / 91 |

The two-pet control came from a separate job that stopped at the memory
reserve during setup of the ten-pet comparison with two helpers. It
provides no paired result for that comparison. The single-helper job
peaked at 2,377 MiB with at least 4,233 MiB free at each sample. Both jobs
had a 25% CPU cap and a 2,560 MiB job limit. The ordinary renderer remains
in use.

#### Scheduling the last four draws

A second experiment selected the previous pass's last four receivers.
A helper can finish those while the game thread draws the earlier pets.
The compositor skipped runs of four transparent pixels and copied four
opaque BGR pixels as three words. Mixed groups and the end of each row
kept individual mask tests. On 20 recorded draws and 56 additional widths
the destination bytes matched, including unaligned starts and row padding.
For 13,000 replayed copies per version, thread CPU fell from 1,063 to
391 ms in one order and from 1,078 to 359 ms in reverse order.

During 120 timed helper updates, 384 of 480 scheduled results were applied.
One came too late. Median preparation cost 1.46 ms per pass. Checking and
applying the accepted results together cost a median 2.31 ms per pass.
The household had ten pets out, with eleven Ballz draw receivers observed
per pass. A receiver is not necessarily a pet.

| Path | Tick median / p95 ms | Publication median / p95 ms | Rest of tick median / p95 ms |
| --- | ---: | ---: | ---: |
| Ordinary | 86.97 / 122.49 | 44.65 / 51.57 | 41.53 / 71.15 |
| Last four | 78.18 / 112.82 | 39.30 / 48.24 | 38.23 / 67.90 |

The combined run delivered 11.29 TPS and 11.25 FPS. All 241 updates
took over 50 ms, with a median of 83.0 ms and p95 of 116.6 ms. It presented
239 of 240 published frames. Native heap was 75.3 MB and Edge private
memory was 2,210 MB. Machine CPU load was 47% before and 38% after.
The job reached 2,543 MiB of its 2,560 MiB limit. Free memory stayed
at or above 4,475 MiB at the sampling points. The reduction in publication
time includes both scheduling and composition changes. The rest of the
tick also varied, so the full median difference cannot be attributed to
drawing.

#### Bounding helper memory

The next experiment scheduled only actors with a registered breed table.
It kept five reusable slots for the four most recent pets and a spare.
Each slot held one input and output buffer. A slot could change pets
after the helper acknowledged its last job. The helper reused one mask
and pixel workspace, clearing the mask between draws. The renderer still
checked the live pose and captured bytes at each pet's turn.

Of 480 scheduled results in the timed windows, 464 were used. Four were
late, eight failed the eligibility checks, three failed in the helper
and one needed its initial capture. Median preparation took 1.63 ms per
pass. The median combined cost of checking and applying results on the
game thread was 2.70 ms per pass.

| Path | Tick median / p95 ms | Publication median / p95 ms | Rest of tick median / p95 ms |
| --- | ---: | ---: | ---: |
| Ordinary | 76.10 / 98.65 | 41.94 / 46.07 | 33.93 / 54.40 |
| Last four pets | 67.42 / 100.12 | 34.30 / 45.16 | 32.38 / 63.85 |

Median publication in each of the four helper windows was below every
ordinary window. The p95 tick duration did not improve. Across the mixed
run, throughput was 12.88 TPS and 12.88 FPS with 241 of 242 frames
presented. All 243 updates took over 50 ms, with a median of 72.3 ms and
p95 of 98.6 ms. Native heap was 75 MB, Edge private memory was 2,129 MB
and machine CPU load was 55% before and 39% after. Peak job memory was
2,488 MiB, with a minimum of 4,597 MiB free at the sampling points.
The mixed rate does not measure sustained helper-only play.


A separate comparison drew locally as well and compared 360 eligible
helper results across 111 passes, including settling. All 360 matched the
entire destination bitmap, captured memory ranges, scanline state and
observed pointer events. They issued one pen token, made no other heap
allocations or frees and consumed no random values. Another 79 candidates
required local drawing. This check covers only the observed poses.

#### Continuous drawing with one helper

Two isolated runs restored the same ten saved pets and used a ten-pet Case.
The control brought out two pets and drew them locally. The other run kept
the helper enabled for all timed updates. Both requested 20 FPS.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 20.00 | 22.3 / 33.6 | 1 / 244 | 20.08 | 245 / 244 | 60.3 / 1784 | 41 / 44 |
| 10 | 12.03 | 77.3 / 107.5 | 243 / 243 | 12.03 | 242 / 242 | 75.3 / 2254 | 45 / 34 |

Neither run recorded a skipped presentation. A frame pending at the start
can be presented inside the window. The control peaked at 2,281 MiB with
4,775 MiB free at the lowest sample. The ten-pet job reached its 2,560 MiB
limit with at least 4,605 MiB free. CPU was capped at 25% for each job.

Across the first 240 ten-pet updates the helper supplied 860 of 960
requested draws. The renderer drew the rest locally, including 35 that
needed randomness, four late results and two changed inputs. Median
preparation took 1.59 ms per pass. Publication took 36.1 ms at the median
and 45.6 ms at p95. The rest of the update took 40.2 ms at the median and
61.5 ms at p95. Even without publication, 44 updates exceeded 50 ms.
The single-helper prototype remains experimental. These runs did not
measure input latency or show sustainable 20 TPS with ten pets.

#### Starting each draw after the pet update

The [pet update](../../../web/petz/native-pet-update.js) and
[drawing](../../../web/petz/native-pet-drawing.js) run in separate
phases of an update. In an isolated run with ten pets out, the end of
each pet update projected the current pose from its cached frames and
copied the drawing inputs. The game drew every pet locally. A second
capture at the ordinary drawing call checked the prediction.

Across the first 80 timed updates all 800 predictions matched the live
frame, points, BallState, bounds and captured bytes, apart from the shared
scanline table. In 57 updates the order of the ten draws was exactly the
reverse of their update order. Scheduling by update completion naturally
gives the last draws more time. The order can change, so results need a
receiver check when drawing.

| Position in draw order | Median lead before first draw, ms | Median lead before own draw, ms |
| --- | ---: | ---: |
| First | 10.31 | 10.31 |
| Fourth | 20.88 | 33.59 |
| Seventh | 34.59 | 60.06 |
| Last | 46.23 | 86.69 |

The median input packet occupied 416,163 bytes. Preparing ten packets
took 3.15 ms at the median. This instrumented run reached 9.23 TPS and
9.01 FPS, with a median update of 107.7 ms and p95 of 133.6 ms. All 84
updates went over budget. The presenter showed 82 of 83 published
frames. Native heap was 72.9 MB, Edge private memory 1,988 MB and CPU
load 100% before and 46% after sampling. Peak job memory was 2,453 MiB
with at least 4,595 MiB free. These lead times include the overhead of
checking the predictions and depend on machine load.

#### Keeping circle tables in the drawing worker

The [screen surface](../../../web/petz/native-screen-surface.js) builds
eight byte tables of circle offsets and eight tables of 16-bit offsets
that depend on the destination stride. The drawing packets above copied
these 201,240 bytes per pet on every observation. A prototype identified
the arrays through the eight pointers in the global vector and the eight
at surface offset `0x2c`. It sent their bytes once for each replica and
compared the saved bytes with the live tables before accepting a draw.
The helper also rejected changes to its private tables.

On 20 saved poses, the repeated packet data fell from 8,328,860 to
4,304,060 bytes in total. Initial table delivery still costs the original
amount. Changing the last byte of a table made the input check reject all
20 cases. Published pixels, captured writes, scanline counts and recorded
random draws matched. Of 20 intermediate poses, 19 matched and one needed
a missing texture token with both packet formats.

A separate replay sent each captured pose to a worker three times over
shared input and output buffers. All 60 matched the recorded rectangle
and expected memory writes, including the written prefix of the shared
scanline array. The replay left its unused tail out of the comparison. No draw needed randomness. Each of the 20 first draws
issued extra pointer tokens and therefore still required local rendering.
The other 40 met the pointer and scanline checks. This replay repeated
the same pose for each replica. It does not cover later changes to the
room, pose or drawing surface.

For one recorded pose, 4,000 repetitions per path gave these thread CPU
times. The restoration loop copies the entire mutable packet back. The
validation loop compares groups of eight words and copies the output
back to views. The loops exclude rasterization, messaging and composition.

| Work | Full / smaller packet, ms | Full / smaller, reverse order, ms |
| --- | ---: | ---: |
| Capture | 157 / 124 | 140 / 95 |
| Restore and copy back | 656 / 484 | 640 / 500 |
| Check and apply | 751 / 765 | 1,251 / 1,140 |

The smaller packet consistently cost less to capture and restore.
Checking and applying the result showed no consistent saving.

#### Drawing worker imports

A Node worker replay counted module loads from the drawing entry point
until the worker signalled readiness. The smaller version kept the surface
handlers and made three services throw on use in the isolated worker only.
These were editor draw-port lookup, world frame actor drawing and loading
new texture sources. Removing surface handling itself prevented all 60
draws from completing.

| Imports | Loads | Startup ms | Process RSS increase MiB | Worker heap MiB |
| --- | ---: | ---: | ---: | ---: |
| Full | 1,257 | 2,185 | 118.6 | 66.4 |
| Smaller | 82 | 198 | 49.2 | 28.5 |

Each row is one run with a module loader hook. The process also hosts the
sender, so the RSS change includes its activity. Both versions matched
all 60 recorded draws under the same checks above. Both identified extra
pointer tokens on the 20 first draws. The first diagnostic traced those
tokens to static storage. This measures startup in Node. Browser memory
and sustained game speed need a separate comparison.

#### Scheduling eight draws during pet updates

An isolated Edge experiment used the same generated household and restored
ten pets to the Case. All runs requested 20 presentation FPS, loaded rooms
on demand without background transfers and settled for 40 updates. The
helper ran only for the ten-pet measurements. It received a pose after each
of the first eight eligible pet updates, using the smaller import list
and circle tables above. The game thread checked the live inputs before
applying a result in draw order. It drew locally if the result was late,
the inputs had changed or a draw needed random values or other side effects.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 20.07 | 28.1 / 48.5 | 6 / 162 | 19.95 | 161 / 162 | 60.5 / 1651 | 34 / 62 |
| 10 | 12.61 | 76.0 / 100.4 | 161 / 161 | 12.53 | 159 / 160 | 74.9 / 2275 | 53 / 37 |

No run recorded a skipped presentation. The control and first ten-pet job
peaked at 2,204 and 2,502 MiB. The local server rejected the optional
`sizes.json` request before timing. The [loader](../../../web/petz/native-application-loader.js)
continues without the download size estimate in that case.
The first ten-pet run used 1,191 of 1,280 scheduled results over its first 160
timed updates. Preparing the inputs took a median 3.78 ms per update,
checking them 3.14 ms and applying state and pixels 1.63 ms. Publication
took a median 24.6 ms. The rest took 51.2 ms and exceeded 50 ms on 92
updates. Quicker publication cannot by itself meet the target under these
conditions. Input latency was not measured.

A separate run compared the helper with the local draw, including the
entire destination bitmap, captured ranges, pointer events, random calls
and scanlines. All 457 eligible draws matched. Of 544 candidates, 87 ran
locally. Inspection showed the line renderer could replace its fuzz offsets
after the first pose. The [capture code](../../../web/petz/browser-ballz-pose-source.js)
now names the offsets at each observation of the vector. A
[regression](../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
replaces and frees the old allocation, then changes the new bytes after
capture. The first timing above predates this change. A fresh comparison
matched 477 eligible draws out of 544 candidates after the change.
Four draws still reported a missing token. The timing repeat below
used 1,158 of 1,280 scheduled results in its first 160 updates.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 11.50 | 80.7 / 122.3 | 163 / 163 | 11.43 | 161 / 162 | 74.9 / 2079 | 63 / 72 |

The repeat peaked at 2,441 MiB. Median preparation took 4.01 ms,
checking 3.41 ms and applying 1.80 ms. Publication took 26.6 ms and
other work 54.2 ms at the median. Again, 92 updates exceeded the
budget outside publication alone. The runs differ in load and draw mix.
They do not establish a throughput improvement from the vector change.
The helper remains experimental.

#### Sharing the destination bitmap

A 1,920 by 1,080 destination with three bytes per pixel takes 5.93 MiB.
Ten independent copies of that destination take 59.3 MiB. The
[pose worker](../../../web/petz/browser-ballz-pose-worker.js) draws one
pose at a time and copies its output pixels before it starts the next
pose. Each worker can therefore share its first empty bitmap of the same
size between pets. It holds only a weak reference outside the replicas.
Without weak references each replica still has its own bitmap.

The [replica](../../../web/petz/browser-ballz-pose-replica.js) resolves
each pet's pointers to that bitmap independently. Its background colour,
row layout and cleanup row travel together. Storing the row on the pet
could leave pixels behind when two pets changed to the same background
colour in succession. The [regression](../../../tests/petz/browser-ballz-pose-replica-background.test.mjs)
checks that transition, distinct tokens, interior views and the blank
surface between draws.

The following experiments scheduled all ten pets, using a single bitmap
per worker. Two workers split the pets by replica number and the game
continued to apply results in the original draw order. The first two
runs used a prototype restricted to full bitmap pointers. The third
used the updated replica with support for interior pointers. Only the
bitmap change is active in the regular presentation worker. Scheduling
draws during simulation remains an experiment.

| Workers | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 13.82 | 66.0 / 89.0 | 161 / 161 | 13.74 | 159 / 160 | 74.6 / 2085 | 36 / 45 |
| 2 | 14.82 | 63.2 / 83.7 | 155 / 163 | 14.73 | 161 / 162 | 75.1 / 2196 | 41 / 63 |
| 2 | 14.84 | 62.2 / 89.7 | 146 / 161 | 14.84 | 160 / 160 | 74.1 / 2201 | 36 / 59 |

The same 20 FPS household, 40 settling updates and on-demand assets were
used throughout. Draw counts and preparation, check and apply times cover the
first 160 timed updates with 1,600 scheduled draws per run. Publication
and outside time cover the complete sample. Times are medians in
milliseconds per update. Checking includes a second capture. Applying includes both
restoring modified state and compositing pixels. Workers ran concurrently
with the simulation, so their drawing time cannot be added to these figures.

| Workers | Applied | Late | Prepare | Check | Apply | Publication | Outside publication | Job peak MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1,201 | 331 | 4.15 | 2.93 | 1.58 | 22.1 | 44.6 | 2,330 |
| 2 | 1,441 | 93 | 4.45 | 3.48 | 1.89 | 17.0 | 44.9 | 2,435 |
| 2 | 1,424 | 104 | 4.33 | 3.40 | 1.86 | 16.8 | 44.1 | 2,440 |

Separate comparison runs matched all 549, 606 and 624 eligible draws
respectively out of 690 scheduled in each run. Other draws still required
the local renderer, including draws that requested random values or
accessed unknown pointers. In the last timed run 47 of 161 updates took
over 50 ms outside publication alone. Faster drawing can reduce the
remaining work but cannot recover those updates on its own. These runs
do not measure input latency.

A two-pet control used the same ten-pet household and the regular renderer.
It ran at 19.98 TPS with median and p95 of 21.3 and 33.3 ms, one update
over 50 ms out of 161 and all 161 published frames presented at 19.98 FPS.
Native heap was 60.2 MB, Edge private memory 1,628 MB, job peak 2,297 MiB
and machine CPU load 41% before and 59% after sampling.

A diagnostic repeat located the remaining unknown pointers across the
whole session. Nine of the eleven were at offset 0x18 of a 32-byte
texture memory record. Two were at offset 0x14c of the 388-byte texture
data. Both locations hold a block handle. The [capture code](../../../web/petz/browser-ballz-pose-source.js)
observes a texture block when the game locks it. A worker can request a
texture variant before that first lock, so the local path is still needed.
This run reached 14.04 TPS and 13.95 FPS with median and p95 of 65.6 and
93.4 ms. Of 163 updates, 161 took over 50 ms. It presented 161 of 162
published frames, used 74.8 MB of native heap and 2,142 MB of Edge private
memory, and peaked at 2,525 MiB for the job. CPU load was 47% before and
55% after sampling.

#### Returning changed bytes from the drawing workers

The next two-worker experiment kept the full input and pixel checks.
For each allocation it sent the span from the first difference to the
last. The scanline buffer is shared across draws, so each job returned
the entire prefix it used, even when a byte matched its input. A separate
comparison reconstructed the complete state from those spans and the
snapshot, then compared it with a normal draw, including untouched bytes,
the room bitmap, random calls, pointer tokens and scanline state.
All 601 eligible draws matched. Cold, late and unsupported draws still
needed the regular path.

The same generated household ran at 20 presentation FPS with 40 settling
updates and at least 160 measured updates. These single runs include
capture, worker handoff, local fallback, composition and presentation.
The two-worker scheduling experiment is separate from the regular game.

| Path | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Regular | 11.99 | 77.7 / 108.6 | 162 / 162 | 11.92 | 161 / 161 | 74.7 / 1947 | 2187 | 45 / 47 |
| Changed spans | 15.10 | 57.5 / 91.0 | 128 / 161 | 15.10 | 159 / 160 | 74.3 / 2232 | 2459 | 43 / 78 |

Across the first 160 updates, the game used 1,485 of 1,600 scheduled
draws. For results ready at the draw site, median state output fell
from 1,941,117 bytes of equivalent full allocations to 296,980 bytes
per update, including span headers and excluding pixel data. Preparation
took a median 4.51 ms, validation 3.51 ms and application 0.63 ms,
including 0.16 ms restoring bytes. Publication took 14.5 ms. Work
outside publication alone exceeded 50 ms in 51 updates, compared with
27 on the regular path. The two runs had different machine load.

After each timed sample, 28 pointer moves at distinct positions were
matched to the game window's mouse messages by coordinates. From the
page event to dispatch, median and p95 were 38.2 and 81.6 ms on the
regular path, 34.7 and 57.2 ms with changed spans. This small sample
covers dispatch only. It excludes the time until the result is visible.

#### Empty paint arrays

A trial compared the live views directly with the prediction, in place of
taking a second snapshot. It matched 631 eligible draws but checking rose
from 3.51 to 7.08 ms per update. The timed run reached 14.24 TPS with
a 65.1 ms median and 88.4 ms p95. Caching a DataView per view still took
7.17 ms to check in a separate comparison. The experiment retained the
second snapshot.

Many model pointers name distinct empty paint arrays. The
[pose source](../../../web/petz/browser-ballz-pose-source.js) still
assigns each its own node and token. It leaves empty allocations out of
the copy list. The [source test](../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
checks two such arrays and a nonempty neighbour across successive poses.

One recorded pose went from 659 to 165 copy ranges with the same 414,513
bytes of state. Two runs alternated the previous and compact lists in
opposite orders for 4,000 operations per path after warmup. Restoring the
worker state took 281 versus 125 ms and 268 versus 123 ms of thread CPU
time. Capture took 125 versus 125 ms and 124 versus 141 ms. The gain was
in restoration. These timings exclude drawing and message delivery.

With the compact list and changed spans, 546 eligible draws matched
the local renderer. The next two isolated runs used the same household,
40 settling updates, 20 presentation FPS and the two experimental workers.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 15.60 | 59.3 / 81.8 | 146 / 163 | 15.60 | 161 / 162 | 74.7 / 2164 | 2391 | 22 / 43 |
| 10 | 14.99 | 62.5 / 90.4 | 141 / 162 | 14.99 | 161 / 161 | 74.4 / 2162 | 2392 | 44 / 76 |
| 2 | 19.96 | 25.2 / 39.7 | 3 / 165 | 20.09 | 165 / 164 | 60.3 / 1621 | 2119 | 67 / 42 |

In the first 160 updates of each ten-pet run, 1,420 and 1,457 of the
1,600 scheduled draws used a worker result. Preparation took 3.36 and
3.46 ms, checking 2.87 and 2.94 ms and application 0.61 and 0.63 ms
per update at the median. Median publication time was 15.7 and 14.7 ms.
Work outside publication exceeded 50 ms on 39 and 69 updates respectively.
The control took two pets from the same household and used regular
drawing. Publication and presentation counters can include different
frames at the boundaries of the sampling window. The empty range change is active in the pose source. The parallel
scheduling and changed spans remain experimental.

#### Replaying changing poses on a shared scratch bitmap

A separate Node experiment alternated two captured frames with different
pet order and different points for every pet. One helper drew into a
single private destination shared by its replicas. On the sending side,
each recorded destination used only enough storage to composite the
reference area. The worker still drew at the full room size.

Across 40 batches, all 400 draws matched the recorded area, mutable ranges
and written scanline prefix. Eighteen draws in the first two batches
created additional pointer tokens and still needed local rendering in a
game. Deliberately changing one input byte per pet triggered the guard.
After 16 warmup batches, median time including capture, messaging, worker
drawing, validation, copying state and composition was 92.15 ms with
p95 of 131.89 ms. Process RSS at the end was 366 MiB. This replay waits
for all ten results and excludes game simulation. The browser experiment
used a separate destination per replica and never waited for a late draw.

#### Live checks with the added-ball sizing change

Two fresh Edge worker runs used the same generated Family Room household,
20 presentation FPS and 40 settling updates. The normal synchronous draw
remained active. CPU load is sampled before and after each measurement.
The browser job used a 25% CPU limit.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 2 | 18.00 | 46.7 / 83.5 | 44 / 110 | 17.67 | 108 / 109 | 60.2 / 1760 | 94 / 58 |
| 1 | 10 | 7.81 | 117.0 / 214.6 | 106 / 106 | 7.74 | 104 / 105 | 74.2 / 1928 | 80 / 49 |
| 2 | 2 | 20.06 | 34.0 / 65.2 | 11 / 108 | 19.88 | 107 / 108 | 60.3 / 1759 | 63 / 45 |
| 2 | 10 | 10.25 | 91.6 / 141.4 | 106 / 106 | 10.25 | 104 / 105 | 73.8 / 1956 | 37 / 26 |

The presenter reported zero skips. At ten pets the median time in frame
publication was 56.5 and 44.6 ms. Outside publication, 74 and 41 updates
respectively exceeded 50 ms. The spread in both controls prevents attributing
a gameplay speedup to the [sizing loop](update-cost-pets-and-dispatch.md).
In a separate 9,646-sample worker profile, 51 samples included that loop
while 804 included footprint handling, including creation and destruction.
Any change to footprint costs must preserve deletion notifications, target
removal and links in the original order.

#### Live checks with both scene list changes

The isolated Edge runs below used the same household, settling period,
20 FPS setting and synchronous drawing. Numbered runs used the revised
pointer stores, nine-entry social query threshold, ordinal snapshot copies
and pose capture. Control runs served those modules from `21cc4d7e`.
Rows follow the measurement order.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 2 | 20.01 | 27.6 / 48.0 | 5 / 106 | 19.82 | 105 / 106 | 60.1 / 1844 | 38 / 29 |
| 1 | 10 | 8.81 | 102.6 / 170.9 | 108 / 108 | 8.73 | 106 / 107 | 73.9 / 1918 | 85 / 46 |
| 2 | 2 | 19.87 | 31.9 / 53.5 | 7 / 105 | 19.68 | 104 / 105 | 60.5 / 1742 | 51 / 66 |
| 2 | 10 | 6.64 | 135.6 / 229.4 | 107 / 107 | 6.64 | 105 / 106 | 75.1 / 1970 | 64 / 32 |
| Control A | 2 | 19.80 | 33.9 / 51.5 | 6 / 107 | 19.80 | 106 / 106 | 60.0 / 1755 | 67 / 33 |
| Control A | 10 | 10.36 | 85.3 / 144.3 | 107 / 107 | 10.36 | 105 / 106 | 73.8 / 1947 | 47 / 37 |
| 3 | 2 | 20.06 | 28.9 / 49.6 | 5 / 109 | 19.88 | 108 / 109 | 60.4 / 1748 | 59 / 58 |
| 3 | 10 | 9.85 | 93.8 / 139.9 | 107 / 107 | 9.76 | 106 / 106 | 74.2 / 1962 | 69 / 50 |
| Control B | 2 | 19.40 | 35.8 / 67.3 | 18 / 105 | 19.40 | 105 / 105 | 60.4 / 1769 | 52 / 63 |
| Control B | 10 | 6.41 | 147.1 / 211.1 | 107 / 107 | 6.41 | 105 / 106 | 74.5 / 1898 | 55 / 24 |

There were no presenter skips. Ten-pet publication took a median of 50.0
and 59.9 ms. Work outside publication took 52.0 and 75.2 ms. Even removing
all publication work would leave the median tick above budget in these
first two runs. The next two samples had less work outside publication.
Control A took 44.6 ms in publication and 39.6 ms elsewhere. Run 3 took
46.0 and 47.3 ms respectively. Control B took 60.5 and 90.2 ms.
The [scene list comparisons](update-cost-scenes-and-weather.md#collecting-pets-in-crowded-rooms)
isolate specific CPU savings. The browser samples cannot separate the
effect on throughput from load variation.

For run 3 and control B, a local probe sampled Windows thread CPU counters
on the isolated browser's renderer processes just before resetting the
timers and just after reading the results. At ten pets the busiest thread
used 10.83 of 11.09 elapsed seconds and 16.28 of 16.75 seconds respectively.
The second busiest used 1.23 and 1.80 seconds. At two pets the busiest
thread used 3.70 of 5.47 and 4.41 of 5.44 seconds. These counters include
work between updates and identify threads by CPU time alone. The busiest
thread had little idle time at ten pets in both samples. Even the faster
sample used about 101 ms of its CPU time per update.

#### Sustained Family Room timing

A longer isolated measurement kept the same household and 20 FPS setting.
It sampled the two-pet control first, admitted the other eight pets, let
the game settle for 40 updates and measured four consecutive windows of
105 updates. The last poll included four additional updates. A frame pending
at the start can be presented during the sample. The two-pet sample
includes one more presentation than publication. CPU load was sampled
before and after each measurement.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 19.73 | 25.2 / 39.6 | 3 / 109 | 17.20 | 95 / 94 | 60.3 / 1868 | 62 / 45 |
| 10 | 10.66 | 83.1 / 149.7 | 424 / 424 | 10.66 | 422 / 423 | 75.5 / 2006 | 32 / 29 |

| Ten-pet window | Median / p95 ms | Median publication ms | Median outside publication ms |
| --- | ---: | ---: | ---: |
| 1 | 94.70 / 211.44 | 46.46 | 49.01 |
| 2 | 79.78 / 104.26 | 41.91 | 37.49 |
| 3 | 84.88 / 120.92 | 42.86 | 40.64 |
| 4 | 78.19 / 95.97 | 41.41 | 36.62 |

Both runs reported zero skipped frames. The busiest renderer thread used
38.39 CPU seconds in 39.77 seconds with ten pets. Even in the fastest
window, eliminating half the publication time alone would leave little
chance of staying within 50 ms. The game still draws synchronously.

#### Sprite setup and the first pet drawn

A fresh profile of the regular renderer attributed 10.2% of sampled
time outside publication to the footstep path, including 6.2% in
footprints. Frame updates accounted for 37.4%, including footsteps.
The profile used elapsed time and excluded gaps over 2.5 ms. Shortening
the field-zero lookup gave no repeatable gain. The
[movement record initializer](update-cost-pets-and-dispatch.md#initializing-footprint-movement-records)
reduced the cost of creating a footprint.

After that change 539 eligible draws matched the ordinary renderer in a
separate comparison of 610 scheduled draws. The timing runs used the
same generated household with 40 settling updates at 20 presentation FPS.
The ten-pet tests included experimental scheduling on two workers. The
two-pet control used regular drawing. Results include load variation and
cannot isolate the effect of the initializer.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 16.04 | 55.6 / 86.3 | 123 / 161 | 15.84 | 159 / 160 | 74.1 / 2166 | 2429 | 50 / 55 |
| 10 | 16.48 | 56.8 / 76.7 | 135 / 165 | 16.28 | 163 / 164 | 74.5 / 2160 | 2529 | 47 / 35 |
| 2 | 19.89 | 23.1 / 32.3 | 1 / 160 | 20.02 | 161 / 160 | 60.4 / 1632 | 2362 | 24 / 37 |

Median preparation, checking and application took 3.41, 3.00 and 0.61 ms
in the first ten-pet run and 3.30, 2.80 and 0.60 ms in the second.
Publication took 13.9 and 14.7 ms. Work outside publication took 41.2
and 41.7 ms and exceeded 50 ms in 44 and 35 updates respectively.
In the first 160 updates of each run, 1,468 and 1,419 of 1,600 draws
used the helper. The first pet in draw order accounted for 65 of 69
late results in one run and 96 of 109 in the other. Its median time
from the start of capture to drawing was only 6.44 and 6.95 ms.

The interval from starting the first draw to starting the second was
0.62 and 0.58 ms at the median with an accepted result, and 3.98 and
3.88 ms when late. This comparison groups different updates by outcome.
It does not predict the gain from changing the schedule.

Sending work after the base sprite update was premature. In 297 of
300 measured draws there was no matching pose in the cache. A separate
trace with the helpers disabled found a matching cache index for 458
of 510 pet updates just before case sorting, with 0.28 ms left until
the end of the update at the median. The remaining 52 first matched
just before shifting sprites. Moving the handoff to one of those points
leaves little extra time. A matching index by itself also cannot validate
drawing inputs.

#### Optional storage during pose capture

The [pose source](../../../web/petz/browser-ballz-pose-source.js) copies
a 256-byte color table at `global663388` even when it has no heap record.
Looking up that record used to throw once per capture. The optional lookup
returns no owner for unregistered storage. A replaced lookup still runs.
The source continues copying the current bytes, including the last entry.

Two paired replays of 12,000 warmed captures per path reduced thread CPU
time from 345 to 279 ms and from 485 to 297 ms. The second replay reversed
the execution order.
Two shorter runs disagreed on the direction of the change. This measures
capture for pose interpolation and the drawing experiment. It does not
establish a change in game throughput.

Three separate drawing trials used 1,200 draws per path after warmup.
Each matched the ten reference poses for pixels, changed byte ranges and
final scanline counts. None reduced thread CPU time, so none was kept.

| Trial | Existing ms | Trial ms |
| --- | ---: | ---: |
| Cache the last model | 7,108 | 7,204 |
| Use DataView for private stack frames | 8,656 | 8,813 |
| Reuse rotation inputs across three axes | 8,046 | 8,219 |

#### Floor and foot contact reads

The Family Room profile attributed 0.7% of work outside publication to
horizon calls through the footstep handler. The
[floor lookup](../../../web/petz/native-pet-restored-admission.js) now
reads a signed word directly from a fixed allocation's checked DataView.
It reads the current bytes at each call. Slices, invalid ranges and
replaced readers keep the four-byte request. Both
[foot placement](../../../web/petz/native-frame-constraints.js) and
[pet state dispatch](../../../web/petz/native-pet-state-virtuals.js)
use the existing model point mapping directly. It still asks for the
current species or calls the custom mapping on each request.

Each pair below alternated paths for 24 rounds after eight warmup rounds.
The second run reversed the order. The floor trial varied x across the
Family Room surface map and both edges. The other two trials alternated
species and cycled through the four foot keys. The two paths returned
equal sums in every round.

| Operation | Calls per path | Former / current thread CPU ms | Reversed order, former / current ms |
| --- | ---: | ---: | ---: |
| Floor height | 72,000 | 217 / 96 | 328 / 31 |
| Frame constraint point mapping | 576,000 | 548 / 77 | 578 / 109 |
| Pet state point mapping | 576,000 | 501 / 78 | 531 / 94 |

These are repeated lookups with a generated map. The timer has coarse
resolution and these figures do not measure the cost of a complete tick.

#### Checking predicted poses and copying scene lists

The experimental scheduler searches the four frames with the same 57-word
key as the [pose cache](../../../web/petz/native-cartesian-pose-cache.js).
Reading the saved word array once per candidate instead of once per word
reduced thread CPU time for 96,000 searches from 1,077 to 110 ms and from
1,031 to 109 ms in reverse order. The searches included an invalid frame,
a difference in the last key word and a change after the key.

Separate tests compared the workers with the ordinary draw, including
pixels, changed bytes, scanline counts, pointer tokens and random state.
All 536 eligible draws before the search change and 540 after it matched.
Four early jobs in the second comparison lacked a pointer token. The
ordinary renderer handled these and the other ineligible draws.

Two more trials delayed stores to the private polygon frame. Both matched
the reference output. Over 1,200 draws per path, thread CPU time went from
6,688 to 6,671 ms in one trial and from 6,703 to 6,938 ms in the other.
Neither change was retained.

The following measurements used two experimental drawing workers for ten
pets and regular drawing for two, with the same household and 40 settling
updates at 20 presentation FPS. The counters for publication and presentation
are sampled independently. CPU load is for the whole machine at the start and end.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 12.08 | 75.9 / 113.7 | 164 / 164 | 12.00 | 162 / 163 | 75.2 / 2174 | 2403 | 72 / 44 |
| 10 | 13.91 | 62.5 / 108.9 | 151 / 164 | 13.91 | 162 / 163 | 74.5 / 2198 | 2426 | 32 / 55 |
| 2 | 19.99 | 27.3 / 46.4 | 3 / 164 | 20.11 | 165 / 164 | 60.7 / 1649 | 2269 | 17 / 73 |

In the first 160 updates of each ten-pet run, 1,448 and 1,442 draws out
of 1,600 used worker output. Capture and dispatch took 2.57 and 2.60 ms
at the median, checks took 2.59 and 2.22 ms, and installation took 0.71
and 0.66 ms. The first pet accounted for 60 of 75 and 79 of 96 late
results. Publication took 16.8 and 15.3 ms at the median. Work outside
publication took 58.6 and 46.5 ms, exceeding 50 ms on 124 and 66 updates.
These results are slower than the earlier runs despite shorter preparation.
Workload variation prevents attributing the difference to the search.

The subsequent [scene list writes](../../../web/shared/native-runtime-memory.js)
use the allocation already checked for pointer reads. They retain the
normal pointer numbering and temporary reference counts. A write checks
the slot again for detachment, alignment, extent and lifetime. Resizable
storage still uses the general writer.

Clearing and writing 921,600 actor pointers took 234 and 219 ms of thread
CPU time through the general writer and 140 and 157 ms through the slots.
A paired [ID search](../../../web/petz/native-alpo-id-allocation.js) with
144 actors, one unavailable, took 593 and 515 ms for 8,000 searches with
the general writer and 500 and 391 ms with the slots. Both comparisons
reversed the order in the second run. These are isolated costs.

The ordinary renderer after the scene list change measured 9.77 TPS
and 9.71 FPS at ten pets. Median and p95 update time were 98.5 and
127.1 ms. All 161 updates exceeded 50 ms. Publication took 47.6 ms at
the median and other work took 49.0 ms. The page presented 159 frames
and published 160. Native heap and Edge private memory reached 74.7 and
1,839 MB with a 2,297 MiB job peak. Machine load was 39% and 40%.

Head targeting accounted for 4.03% of samples outside publication through
the frame point dispatcher. The [breed adapter](../../../web/petz/native-breed-dispatch.js)
now reuses that dispatcher for gaze rectangle requests while returning a
distinct live view each time. Two comparisons reading 128,000 rectangles
over ten actor records took 453 and 310 ms of thread CPU time with a new
dispatcher per call and 344 and 299 ms with a shared dispatcher.

A follow-up comparison with both changes matched all 508 eligible draws
out of 580 scheduled. Seven jobs could not resolve a pointer token. These
jobs used ordinary drawing, as did jobs that arrived late, used randomness
or failed the input and side effect checks.

The corresponding timed run reached 12.55 TPS and 12.47 FPS. Median
and p95 were 64.9 and 131.5 ms with 148 of 161 updates over 50 ms.
The page presented 159 of 160 published frames. Native heap was 74.9 MB,
Edge private memory 2,134 MB and job peak 2,390 MiB. Machine load was
78% and 76%. The median time outside publication was 50.1 ms, with 81
updates over budget there alone. Publication took 16.0 ms at the median.
Of the first 1,600 scheduled draws, 1,462 used worker output. The first
pet accounted for 73 of 81 late results. Median capture and dispatch,
checking and application took 2.54, 2.39 and 0.68 ms respectively.

#### Shifting a pet's goals

A follow-up worker profile after a ten-pet timing run collected 9,821
samples. Weighting samples by elapsed time and excluding gaps over 2.5 ms
put 48.9% of the time in the scene update. The heap and actor storage
modules accounted for 16.5% of total time within that phase and 28.1%
across the whole profile. Copying scalar fields when shifting goals
accounted for 0.92% of total time, including callees.

The [goal copier](../../../web/petz/native-petting-cleanup.js) uses a
separate property access for each field so the engine sees a stable name.
It keeps each read, validation and write together. A setter on one
component can change the next value. The [assignment tests](../../../tests/petz/native-petting-cleanup.test.mjs)
check that order, including both reversed vector pairs, and the prefix
written before a bad value stops the copy.

A Node comparison constructed ten 320-byte goal records on each heap
and repeatedly copied a slot to its predecessor, changing the plan's
first scalar each time. Both implementations produced identical bytes
after each batch. Over 60,000 timed copies in alternating batches of
5,000 after four warmups, thread CPU went from 689 to 124 ms. Reversing
the starting order gave 640 and 157 ms. The small share of this operation
in the profile limits its effect on the whole game.

The same isolated household and 20 FPS setting gave these live results.
The earlier sample preceded CPU profiling. The later sample used the
longer four-window protocol. Neither used a drawing helper.

| Copy | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Computed | 2 | 20.01 | 26.6 / 45.9 | 3 / 127 | 19.85 | 126 / 127 | 60.5 / 1792 | 62 / 12 |
| Computed | 10 | 9.46 | 100.3 / 136.5 | 126 / 126 | 9.38 | 124 / 125 | 75.1 / 2030 | 35 / 33 |
| Named | 2 | 19.63 | 30.1 / 51.5 | 7 / 105 | 19.45 | 104 / 105 | 60.3 / 1744 | 73 / 38 |
| Named | 10 | 8.44 | 109.5 / 151.8 | 422 / 422 | 8.42 | 420 / 421 | 75.9 / 1945 | 43 / 36 |

The longer run was slower. Median time in publication went from 45.6
to 49.5 ms and time outside publication from 54.9 to 59.1 ms with ten
pets. The runs differ in length and load and do not isolate the copy cost.

A separate diagnostic session alternated computed, named, named and
computed copies within the same game. With ten pets the computed path
averaged 26.49 microseconds over 9,999 calls and the named path averaged
11.95 over 10,000. The named path had a lower mean in 400 of 404 updates
with at least three calls to each path, and in all 11 such two-pet updates.
At 19,999 calls in 422 updates the difference projects to 0.69 ms per
update. This measures the goal copier alone. The diagnostic session ran
at 6.82 TPS with ten pets and 75% to 72% machine CPU load at the endpoints.

#### Pointer stores through record projections

The [record writer](../../../web/petz/native-actor-storage.js) already
knows the allocation of a full heap projection. For the heap's own writer,
it can use that allocation directly after the pointer-set hook. The
[heap](../../../web/shared/native-runtime-memory.js) rechecks lifetime,
alignment and current length before creating a token. A replaced writer
still receives the original backing and offset. Both paths track temporary
references after the same DWORD store.

The [record benchmark](../../../tests/petz/benchmark-native-record-writes.mjs)
compares each revision's projections with its own heap. Each of ten timed
rounds links, reads and clears two fields 60,000 times. The order alternates.
With the previous implementation timed first or second in the first round,
total thread CPU time for actor pointers went from 439 to 327 ms and from
313 to 218 ms. For fresh temporary links it went from 815 to 763 ms and
from 1,125 to 1,063 ms. A repeat with the tracked benchmark measured
422 to 329 ms and 515 to 422 ms for actor pointers. Temporary links
were mixed at 1,014 to 1,017 ms and 1,141 to 1,047 ms. Timing ordinary
heap writes directly was also mixed.
The [record tests](../../../tests/petz/native-actor-storage.test.mjs)
cover shared temporary holds and a pointer-set hook that replaces the writer,
transfers the buffer or frees the allocation before the store.

The following isolated runs used the same generated household and limits
as the sizing comparison. The prototype shared the entire store between
projected and public writes. The revision timed above keeps the public
write inline and shares the bookkeeping for changed tokens. The revised
path missed the target even with two pets. The runs vary too widely to
attribute a change in game throughput to this optimization.

| Path | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Previous | 2 | 20.04 | 27.1 / 42.5 | 1 / 105 | 20.23 | 106 / 105 | 60.2 / 1741 | 50 / 54 |
| Previous | 10 | 8.57 | 110.0 / 150.7 | 106 / 106 | 8.57 | 104 / 105 | 74.3 / 1909 | 35 / 21 |
| Prototype A | 2 | 20.01 | 24.4 / 41.5 | 3 / 110 | 19.83 | 108 / 109 | 60.3 / 1726 | 59 / 57 |
| Prototype A | 10 | 10.52 | 89.3 / 139.3 | 108 / 108 | 10.33 | 106 / 107 | 74.2 / 2023 | 58 / 70 |
| Prototype B | 2 | 20.02 | 28.5 / 42.9 | 3 / 105 | 20.02 | 105 / 105 | 60.2 / 1748 | 32 / 39 |
| Prototype B | 10 | 9.93 | 91.6 / 135.8 | 106 / 106 | 9.93 | 104 / 105 | 73.8 / 1943 | 68 / 63 |
| Revised | 2 | 18.36 | 39.0 / 68.0 | 28 / 109 | 18.19 | 108 / 109 | 60.2 / 1758 | 31 / 43 |
| Revised | 10 | 6.74 | 130.0 / 243.6 | 106 / 106 | 6.67 | 105 / 105 | 74.4 / 1951 | 58 / 73 |

Both prototype runs used identical code. No presenter skips were recorded.
Median publication cost at ten pets was 45.1 and 44.7 ms. The remaining
work alone took a median 41.0 and 45.9 ms. With the revised path those
medians were 62.0 and 67.1 ms.

A paired draw comparison replayed four generated Ballz fixtures, checking
pixels, random draws, texture data and heap state on the first draw and
after each batch. They matched. Across 768 timed draws per path, thread
CPU went from 2,109 to 1,905 ms in one order and from 2,032 to 2,110 ms
in the other. Faster record writes alone did not reliably speed up full
draws.

A separate line renderer experiment delayed the stores of intermediate
polygon corners until normalization for private raster frames. In complete
seeded draws, pixels and random draw counts matched. The prototype used
1,467 versus 1,502 ms of thread CPU in one order and 1,531 versus 1,672 ms
in the other. Wall time changed direction between orders. The game retains
the original corner stores.

#### JavaScript and WebAssembly span batches

A local replay of the 37,966 spans above used three words per command for
the destination, length and either the palette index or texture offset and
shift. All commands in this capture used one palette and no selective shift.
Both implementations reproduced the entire reference byte buffer.

| 40 timed samples, four replays per sample | Median ms |
| --- | ---: |
| Current span functions | 2.95 |
| Packed JavaScript loop including packing | 2.77 |
| WebAssembly loop alone | 0.60 |
| WebAssembly with packing and texture input | 0.92 |
| WebAssembly also copying the 8.7 MB destination back | 2.08 |

This measures only the final writes. It omits building the scene, geometry,
interleaved draws, assembling textures from live objects and copying the
initial background into WebAssembly memory. Preserve the current span path.
A broader experiment would need to keep the destination in one memory and
include command generation, clipping and texture selection in its timing.

A second local experiment ran complete draws of four seeded Ballz fixtures.
It batched eligible circle and line spans up to each primitive boundary,
keeping the ordinary path for selective shifts, aliasing and keyed palettes.
Each WebAssembly batch copied the affected destination range in and back out.
The first draws matched the reference state and each timed round checked the
pixels and random draw count. In both fixture initialization orders, the
WebAssembly variant used more thread CPU time over 3,600 timed draws
(906 versus 891 ms and 970 versus 905 ms). The JavaScript variant changed
direction (796 versus 845 ms and 936 versus 923 ms). Neither variant is
enabled. The isolated loop improvement did not survive the cost of moving
the work across primitive boundaries.

### No picture for an update that runs late

With ten pets, publication is half of an update that takes about twice its 50 ms interval, so the game runs at about
half speed. Leaving out the picture of every second late update would bring the speed closer to the original's at the
price of fewer distinct pictures. Publication is part of the original update (`48e350`): it adds each actor's old
rectangle to its regions, runs every actor's draw and after-draw, and clears the regions. A skipped picture would
still have to make all of those stores and keep its changed rectangles for the next picture, which again needs the
flat renderer's split between a draw's stores and its pixels, and the same for every other kind of sprite. It also
changes what the player sees, so it is a design decision and not an invisible saving. The project shows the
picture of every update, also when updates run late, so it was not built.

## Where a busy update's time goes

Worker profiles of the production page with ten pets in the Family Room and with four pets in forced Back Yard rain
(headless Edge, 60 FPS presentation, 200 updates, `tests.petz.check_browser_many_pets --measure` with
`--profile-worker`). They are single runs on a machine with other load, so the shares are more reliable than the
times. Samples that follow a sampling gap of more than 2.5 ms are left out.

| Part of an update | Ten pets, Family Room | Four pets, Back Yard in rain |
| --- | --- | --- |
| Frame publication | 51% | 52% |
| Pets' Ballz draws | 41%, about 4.2 ms for each pet | 17% |
| Raindrops' draws | none | 8% |
| Publication outside the actor draws (changed rectangles, display copy) | 5% | 12%, about 13 ms |
| Simulation of all sprites | 41% | 38% |
| Pets' updates | 32%, about 3.3 ms for each pet | 19% |
| Weather update | none | 6% |
| Outside the update (collection, checkpoint, frame hand-over) | 6% | 6% |

- **No pet is drawn twice.** A census of the actor draw (`48f780`) counted 2,031 paints for 2,031 draws of moving
  pets. A hash of the frame's ball positions, sizes and ball state repeated in 0 of 2,233 draws, so a drawn pet
  cannot be kept and reused.
- **Inside the pet draw** lines are 38%, circles 29% and the fuzzy surface 26% (inclusive, they overlap). The pixel
  loops are a small part. The largest self times in the drawing kernel are 1 to 2% of the update each.
- **Record access is spread over everything.** The two modules that read and write native records
  (`native-actor-storage.js` and `native-runtime-memory.js`) hold 23% of the ten-pet update's self time and 32% of the
  rain update's. The record getter alone is 5% and 8%. Its callers are hundreds of routines of a few milliseconds
  each. Building service objects during an update is 2%.
- **Smaller parts with ten pets:** pose geometry 7%, social awareness 5%, footprints 6% (each step constructs a
  script sprite and later destroys it), the pets' Case ordering 2%, the Case's own draw 2.5%, the display copy 2%.
- **Smaller parts in rain** (420 actors): adding changed rectangles to the regions 5%, ordering the scene 4%, the
  display copy 2%.
- **The page thread** is idle for about 90% of the time with ten pets. Showing a frame costs it about 9 ms.
- **The longest updates** (97 to 158 ms against a median of 77) carry 14 to 18 ms of goal planning and a collection
  pause. Collection is 2% of the game thread's time.

Two costs found by these profiles were removed: the wait for the page at the start of every update
([worker runtime](../engine/worker-runtime.md#worker-runtime)) and the fixed number of phases of a late frame
([frames that come late](presentation.md#frames-that-come-late)).

### Small routines examined after the survey

Each routine below was read against the ten-pet and rain profiles for an exact saving. None was changed. The times
are inclusive shares of the update.

| Routine | Share | What it consists of | Why it stays |
| --- | --- | --- | --- |
| Shelf check (`4b5910`, `native-pet-startup-world-references.js`) | 2%, ten pets | Two temporary Case references, each linked into the Case's ring and retired. More than half is reached from the relative rectangle of social awareness. | Its tests read the linked temporaries from inside the attachment read and the cast, so the links cannot be skipped. |
| Footsteps (`native-download-area-footstep.js`) | 3%, ten pets | Constructing the footprint sprite 36%, initializing it 29%, the sound 12%, the unique ID snapshot 12%. | The construction and the ID snapshot already carry a footprint pass. Each part is about 1% of the update or less. |
| Pose geometry on a cache miss (`computeCartesianPoseGeometry`) | 4.5%, ten pets | Acquiring the raw frame 32%, applying the pose 21%, dynamic ball sizes 17%, initial sizing 9%. | The misses are the original cache's own. No part stands out. |
| Region adds (`47b240`) | 5.4%, rain | A scan of the region's rows for each added rectangle. | The reads are already limited to values that can have changed. The two shell reads of each add are observed by its tests. |
| Capture around each actor draw (`browser-frame-motion.js`) | 2%, ten pets. 4%, rain | The copy of the pixels before the draw and the comparison after it. | It already has separate paths for narrow rain clips and full rows. |
| Building service objects | 2.6% | Hundreds of call sites. The largest is 0.4%. | No call site is worth a cache of its own. |
| Task plumbing (`native-runtime-continuation.js` and every task function) | 3.1% self | Generator delegation between the native routines that can wait for the platform. | It is spread over every task function. |

The eight longest of 256 ten-pet updates (149 to 247 ms against a median of 96) carry 81 ms more than the mean
update. Publication takes 30 ms of it with every part of the pet draw longer in proportion, goal planning 14 ms and
collection 10 ms. In the four longest updates goal planning is 27 ms against under 1 ms in the mean update. Each
goal filter runs its own scene query (gift 52%, fetch 17%, eat 10% of the enumeration), and none of
them is slow by itself.

## Measurements on a quiet machine

The reference measurement from before the changes of the `update-cost-*` pages, taken with little
other load on a machine with 12 logical processors (one fully busy thread is about 8%; load was sampled before,
during and after each run, and the figure during a run includes the measured browser). It is the one set of
figures in these pages that is not disturbed by other work on the machine, and it shows the state the later
changes started from: both runtimes at about 70% of the original speed, and no in-between poses.

**Set-up.** The production page in headless Edge with a saved male and a saved female cat imported before Run. One
cat is already out in the Family Room; the harness admits the other from the Case, moves the pointer away and times
200 updates. An update is one call of `updateNativeApplication402f30Task` (`402f30`), wrapped where the Application
runs; the wrapper is installed before the first update. Updates per second come from the interval between update
starts. *d* is one pet's native Ballz draw, timed from the end of the presenter's `observe` hook to its `drawn`
hook; `drawCost()` is the presenter's moving average of the same draws. Frame interpolation was `pose` (the default)
in every run. The harness is not tracked.

| Run | Load before / during / after | Update median / 95th percentile | Updates per second | First update | Run to first tick |
| --- | --- | --- | --- | --- | --- |
| Worker, 60 FPS (3 runs) | 7 to 18 / 24 to 26 / 5 to 16% | 64.2 to 67.2 / 81.3 to 86.9 ms | 13.5 to 14.2 | 104 to 110 ms | 8.3 to 8.7 s |
| Worker, 40 FPS (2 runs) | 8 to 9 / 21 to 22 / 6% | 61.9 to 66.2 / 84.2 to 89.7 ms | 13.9 to 14.4 | 107 to 109 ms | 8.1 to 8.4 s |
| Main thread, `?runtime=main` (3 runs) | 5 / 21 to 24 / 6 to 18% | 60.2 to 63.8 / 82.4 to 85.0 ms | 14.3 to 14.7 | 103 to 106 ms | 7.6 to 8.0 s |

- 186 to 199 of each run's 200 updates took longer than 50 ms: the game ran at about 70% of the original speed on
  both runtimes. The main thread was about 3 ms faster per update; the worker pays for its remote calls.
- In worker mode the page thread spends 4.4 to 5.1 ms per update; on the main thread it spends 63 to 65 ms.
- Run to first tick includes the harness answering the start-up dialogs; tick 20 follows 1.5 s later. The first
  update is a Family Room update of about 105 ms, not the Adoption entry of several seconds measured with the
  bounded start-up payload.
- *d* has a median of 10.8 to 11.2 ms and a 90th percentile of 12.4 to 13.3 ms (two draws per update); `drawCost()`
  medians are 9.6 to 11.6 ms. That is below both thresholds of the
  [pose-frame budget](presentation.md#pose-level-in-between-frames), 14 ms at 60 FPS and 22 ms at 40 FPS.
- **Pose frames did not activate.** No worker run posted a `poses` message and capture was never switched on. The
  scheduler needs the update to end at least 6 ms plus the renders before the next 50 ms tick, and updates took 62
  to 67 ms, so there was no idle time. Without the two draws the rest of the update cost about 40 to 45 ms; one
  posed pet needs the whole update under about 22 ms at 60 FPS or 33 ms at 40 FPS. The rest of the update, not
  Ballz drawing, decided when pose frames appear, and it is what the changes of the `update-cost-*` pages then
  reduced.

Translation in-between frames are not affected by this gate.
