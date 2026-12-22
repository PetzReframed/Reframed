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

## Crowded Family Room

A 20 Hz simulation has 50 ms for an update, including drawing. When work takes longer, the
next input sample and the next visible frame both wait. With 100 active pets, one pet checking
each of the others means up to 9,900 ordered pairs per pass. Footprints add more work even
after their last visible frame. The [large household measurements](../testing/performance.md#measuring-large-households)
run the same saved pets in the same order on both revisions. A live room can still choose different
actions on each run. Compare builds within a job, since runner speed varies.

### Live room results

Each cell shows the baseline followed by the candidate. Both used Chromium with the
simulation worker and 20 presentation FPS. Visible gaps measure time between displayed
frames. Pointer delays cover 12 moves from the browser event to the first game input
sample. Only the largest count in each job has a pointer sample.

| Run | Pets | TPS | Median update (ms) | p95 update (ms) | p95 visible gap (ms) | Median pointer delay (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Sustained, release](https://github.com/PetzReframed/Reframed/actions/runs/50819051567) | 50 | 3.16 → 3.04 | 286 → 303 | 431 → 377 | 450 → 383 | — |
| Same run | 100 | 0.77 → 0.86 | 1,241 → 1,061 | 1,623 → 1,432 | 2,283 → 2,167 | 1,056 → 565 |
| [Sustained, source](https://github.com/PetzReframed/Reframed/actions/runs/50797362126) | 50 | 2.98 → 2.97 | 310 → 319 | 396 → 373 | 400 → 383 | — |
| Same run | 100 | 0.58 → 0.92 | 1,610 → 1,020 | 2,536 → 1,231 | 2,917 → 1,950 | 957 → 446 |
| [Short, release](https://github.com/PetzReframed/Reframed/actions/runs/50808875860) | 20 | 10.96 → 9.86 | 88 → 96 | 104 → 121 | 117 → 133 | — |
| Same run | 50 | 2.99 → 3.66 | 323 → 258 | 380 → 308 | 433 → 333 | 192 → 193 |
| [Six counts, release](https://github.com/PetzReframed/Reframed/actions/runs/50813272405) | 20 | 6.47 → 6.08 | 147 → 161 | 188 → 192 | 233 → 200 | — |
| Same run | 50 | 2.09 → 1.94 | 437 → 479 | 515 → 553 | 617 → 1,217 | — |
| Same run | 80 | 0.97 → 1.12 | 935 → 812 | 1,279 → 1,035 | 1,983 → 1,750 | — |
| Same run | 100 | 0.50 → 0.70 | 1,834 → 1,327 | 2,318 → 1,614 | 2,633 → 2,400 | 1,091 → 1,072 |

Both sustained comparisons recorded 181 updates per build at each crowded count. The
short run recorded 82 per build at 50 pets and the six-count run recorded 41. At 100 pets,
all three comparisons showed higher throughput. At 50, throughput varied in both directions.
Every measured update at 50 and 100 pets exceeded 50 ms. The two-pet checks in both
sustained runs held close to 20 TPS. In a [four-run comparison](https://github.com/PetzReframed/Reframed/actions/runs/50811278298)
at ten pets, the baseline delivered 19.10 and 19.53 TPS and the candidate 16.27 and 19.62.

In the sustained 100-pet release profiles, the share of samples in animation cache touches
fell from 13.5% to 0.3% and in pet target removal from 15.5% to 6.1%. Frame publication
still accounted for 19.4% and social awareness for 15.1%. These are inclusive shares of
worker samples with positive intervals up to 2.5 ms. The two rooms ended their timing
samples with 540 and 613 actors including the pets. Both saved all 100 pets on close.

A separate [fixed release replay](https://github.com/PetzReframed/Reframed/actions/runs/50804622793)
used 12 pets in the restored Back Yard. All 60 measured updates matched on actor state,
random draws and display pixels, and the saved pet files matched. Worker timings were
mixed. This checks a repeatable sequence of actions at a smaller household size.

### Work repeated in a crowded room

* A disappearing sprite sends an event to each pet. Forced goal removal used to look through
  every available pet to find a holder, even when the result would be discarded. The
  [target removal routine](../../../web/petz/native-pet-target-removal.js) now asks for only
  the first match on a private, flat room search. It still checks the cursor and builds the
  first result. An empty result and a nonempty result issue different
  [pointer numbers](native-records.md#pointer-token-numbering). A custom scratch provider,
  a custom weather check, an overridden virtual, or a pet attached to another sprite
  retains the full search.
* When choosing an ID for a footprint, the [registry scan](../../../web/petz/native-alpo-id-allocation.js)
  copies existing actor pointer words into its private snapshot when both arrays and the
  screened actor are ordinary heap records. It reads IDs after the reserved-ID callback.
* The shared 2 MiB [animation cache](../../../web/petz/native-raw-frame-groups.js) keeps evicted
  groups linked. The next eviction can pass over the contiguous empty tail. A locked group
  stops the shortcut. Refilling a group, moving an alias, destroying a group or changing a memory handler
  can invalidate it.
  Reloading a group still applies the current body, head, Move and Project rules. The packed
  frame routines read coordinates directly and reuse one rotation vector per Move pass.
* [Textured and clipped circles](../../../web/petz/native-ballz-draw-kernel.js) can reuse cleared
  scratch bytes within one draw. Storage that a callback can retain stays out of the pool.

### Drawing worker capacity

In a [separate comparison](https://github.com/PetzReframed/Reframed/actions/runs/50793795513),
expanding the two drawing workers from 10 to 24 slots cut median frame publication time from
85.8 to 80.6 ms at 50 pets. Median total update time rose from 322.0 to 335.1 ms and private
browser memory from 2,595 to 2,700 MiB. The game keeps ten slots. A pet without a worker result
is still drawn synchronously at its original place in the frame.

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

#### Checking live drawing inputs without a second copy

An earlier handoff at frame rectangle publication was too early for
some draws. In a comparison of 600 scheduled draws, the points changed
before drawing in ten cases. These needed ordinary drawing even when
the frame index matched.

A separate experiment kept the later handoff. It compared the live
native byte ranges directly with the shared input, reused worker views
while the layout and shared buffer stayed the same, and sent the layout
only when needed. In a separate comparison, 560 of 600 draws were
eligible. Their full destination pixels, checked memory writes, token
events and random calls matched. The remaining draws used the game
thread, including 21 requiring randomness and 12 late results.

The [Family Room benchmark](../../../tests/petz/check_browser_many_pets.py)
used the same ten saves, 40 settling updates and 20 presentation FPS.
The two-pet control used ordinary drawing. Counts are sampled at
different boundaries, so one more frame can be presented than published.

| Pets out | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 15.49 | 58.5 / 100.3 | 145 / 163 | 15.30 | 161 / 162 | 74.3 / 2225 | 2454 | 64 / 66 |
| 2 | 19.97 | 24.9 / 37.8 | 2 / 163 | 20.09 | 164 / 163 | 60.6 / 1731 | 2214 | 43 / 29 |

In the first 160 timed updates, 1,472 of 1,600 pet draws used worker
output. The first pet accounted for 51 of the 60 late results. Median
times for preparation, checking and installing were 2.46, 2.48 and
0.64 ms. Direct range comparisons took 1.24 ms within the check,
up from 0.85 ms with the copied buffer. Publication took 14.2 ms at
the median and 23.6 ms at p95. Work outside publication took 45.0
and 76.8 ms and exceeded 50 ms in 48 updates. These phases overlap
worker execution. Adding the worker time to the tick would count it
twice. Neither experiment established a repeatable improvement.

#### Case links and drawing worker queues

The Case shelf query constructs two observable temporary links. A
[record write benchmark](../../../tests/petz/benchmark-native-record-writes.mjs)
variation put 24,576 permanent references ahead of its linked records.
Keeping the newest token outside the hash table lowered the median time
for 60,000 temporary pairs from 70.46 to 66.32 ms and from 69.98 to
66.53 ms in the other order. In the
[Case workload](../../../tests/petz/benchmark-native-case-world-references.mjs)
with the same crowded heap, 16,000 shelf queries took 36.74 versus
36.42 ms and 34.09 versus 34.82 ms. The small isolated win did not
carry through consistently, so the heap retains its original lookup.

For the drawing trial, the last pet updated was usually the first drawn.
A worker recorded the time from dispatch to starting a job, then the
time for each part of producing a result. Assigning workers alternately
when each pet first entered the update list gave the following medians
over 2,000 completed jobs after warm-up. These measurements overlap
simulation work on the game thread.

| Job | Queue ms | Restore and setup ms | Draw ms | Pack pixels ms | Clear rows ms | Check tables ms | Return changes ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| All | 0.20 | 0.145 | 4.31 | 0.115 | 0.135 | 0.075 | 0.245 |
| Last scheduled | 2.76 | 0.145 | 4.60 | 0.110 | 0.130 | 0.080 | 0.260 |

The update order changes as pets move. A fixed assignment therefore
still queues consecutive pets on the same worker. The comparison with
ordinary drawing matched all 559 eligible draws of 600 scheduled.
Of 107 late draws in the first 160 timed updates, 94 were for the
first pet drawn.

A second trial kept both workers' copies current. It sent each job
to the worker with fewer unacknowledged jobs, alternating on ties.
The comparison matched all 534 eligible draws out of 600. Checks
covered the full destination bitmap, changed memory, pointer events,
scanline count and random calls. Late or ineligible jobs always used
the ordinary draw in its original position without waiting.

With load balancing, median queue time for the last pet fell to
1.02 ms and p95 queue time over all jobs fell from 5.61 to 2.82 ms.
Only 45 of 1,600 draws arrived late, 43 of them for the first pet.
Median game-thread capture and dispatch, checking and installation
took 2.28, 2.12 and 0.61 ms, compared with 2.30, 2.00 and 0.60 ms
for the fixed assignment. Median publication took 13.7 ms in both
runs. Outside publication the median went from 40.0 to 43.4 ms.

The [Family Room benchmark](../../../tests/petz/check_browser_many_pets.py)
used the same ten saves, 40 settling updates and 20 presentation FPS.
The repeat omitted the individual worker phase timers. The two-pet
control used ordinary drawing.

| Scheduling | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixed | 10 | 16.97 | 53.3 / 72.9 | 110 / 162 | 16.97 | 160 / 161 | 74.2 / 2189 | 2422 | 30 / 67 |
| By queue | 10 | 16.20 | 56.3 / 75.4 | 132 / 162 | 16.10 | 160 / 161 | 74.4 / 2200 | 2426 | 31 / 62 |

A separate V8 trace marked the start of each of 164 timed updates.
Its longest update took 338.1 ms. Seven background marking threads
in the same process were active from about 123 ms before that update
until 260 to 262 ms into it. The preceding update took 113.4 ms.
Major collection on the game thread occupied 18.7 ms starting 259.7 ms
into the slow update. These are overlapping elapsed times. The job
had a 25% CPU cap on 12 logical processors. Contention is plausible
but the trace cannot establish how much time the OS withheld from
the game thread or explain an earlier run's pause.

The traced run reached 16.46 TPS with a 54.7 ms median and 82.7 ms p95.
Of 164 updates, 113 exceeded 50 ms. Work outside publication alone
exceeded 50 ms 34 times. Even eliminating the single longest pause
would leave a typical tick over budget.

#### Live row views in the Family Room

The [surface adapter](../../../web/petz/browser-surface-platform.js)
now reuses live row views for repeating clipped rectangles. See the
[copy measurements](ballz-drawing.md#reusing-clipped-bitmap-rows)
for the separate timing and allocation checks. The two ordinary runs
used the same generated household with two pets out and then ten.
The experimental run used the same saves with ten out. Each timed
window followed 40 settling updates at 20 presentation FPS. The
allocation sample followed the experimental timing window.

| Drawing | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary A | 2 | 19.97 | 21.2 / 33.2 | 1 / 162 | 19.97 | 162 / 162 | 60.3 / 1608 | 2442 | 22 / 23 |
| Ordinary A | 10 | 10.72 | 88.9 / 114.4 | 162 / 162 | 10.72 | 160 / 161 | 74.5 / 1962 | 2442 | 37 / 44 |
| Ordinary B | 2 | 19.83 | 21.7 / 33.7 | 1 / 162 | 19.96 | 162 / 162 | 60.4 / 1672 | 2305 | 28 / 48 |
| Ordinary B | 10 | 10.11 | 93 / 124.9 | 163 / 163 | 10.11 | 161 / 162 | 75.4 / 1855 | 2305 | 32 / 24 |
| By queue | 10 | 17.08 | 53.2 / 70.1 | 104 / 163 | 16.98 | 161 / 162 | 74.6 / 2224 | 2463 | 35 / 56 |

The presenter reported no skipped frames. With the experimental
scheduler 1,445 of the first 1,600 draws used worker output. Of
71 late results, 69 were for the first pet drawn. Median capture and
dispatch, validation including the live snapshot, and application
took 2.26, 2.22 and 0.58 ms. Median publication took 13.7 ms.
The rest of the update took 38.8 ms at the median and 56.4 ms at
p95. The running game retains ordinary drawing.

#### Texture handles and checking worker output

The [pose source](../../../web/petz/browser-ballz-pose-source.js) now
uses the optional heap lookup when resolving pointer words. Movable
texture handles have no byte allocation of their own. A failed lookup
used to construct an exception for each new handle. The source still
waits for the game's lock to provide the block. The
[ownership tests](../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
check that the token stays pending and that the first lock supplies
the exact pixels.

In a local replay with eight textures and ten variants per texture,
the old and new initial captures had identical metadata and bytes.
The median time for 150 fresh captures and settlements fell from 68.1 to
17.5 ms and from 66.3 to 17.9 ms in reverse order. This saving applies
when learning a pet. A warmed draw already knows these tokens.

In a separate browser experiment the game thread checked the entire
result before issuing the temporary pen token or writing any bytes.
The checks covered the job sequence, room, actor, model, surface,
rectangle, scanline span and ordered byte ranges. Two views of the
same state can be different objects. The experiment checked the
underlying buffer, offset and length against the original view in
addition to checking its current contents.

Of 600 scheduled draws, 555 were eligible. All 555 matched the
ordinary draw across the destination bitmap and captured memory
ranges, including untouched bytes. The comparisons also checked the
final scanline count, random calls and token activity. Nine results
were late, 19 needed random calls and 17 failed other eligibility
checks. A separate timed run used accepted results in draw order.
All other draws ran on the game thread without waiting.

Both runs used the same generated household, 40 settling updates and
20 presentation FPS. The ordinary run measured two and then ten pets.
The experimental run started with ten. Frame counters cover slightly
different intervals. Neither run reported a skipped presentation.

| Drawing | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary | 2 | 19.98 | 24.6 / 35.1 | 2 / 164 | 20.10 | 164 / 163 | 60.5 / 1615 | 2394 | 41 / 25 |
| Ordinary | 10 | 10.11 | 95.7 / 118.2 | 161 / 161 | 10.05 | 159 / 160 | 75.1 / 1923 | 2394 | 45 / 24 |
| Checked workers | 10 | 16.29 | 55.6 / 87.8 | 114 / 163 | 16.09 | 161 / 162 | 74.9 / 2208 | 2531 | 43 / 58 |

The experiment used 1,453 results in 1,600 draws. Capture and
dispatch, validation and installation took 2.23, 2.16 and 0.58 ms
at the median. Publication took 13.8 ms. The rest of the update took
41.8 ms at the median and 72.3 ms at p95. The first pet accounted for
45 of 46 late draws. One job had an unresolved token. The experiment
stayed outside the game because the checks do not cover all inputs
and the process group peaked within 29 MiB of its 2,560 MiB limit.

#### Packed texture words

A separate allocation profile placed the packed texture loop among
the larger sources of temporary data. The
[span renderer](../../../web/petz/native-palette-spans.js) now keeps
four packed indices and three packed BGR words in signed 32-bit
arithmetic. The first group has a separate validity flag because
all 32 bits can be set. The unsigned palette reads and the BGR
writes keep their order. The
[raster comparisons](../../../tests/petz/native-ballz-raster-differential.test.mjs)
cover zero and all-ones groups, including after a transparent prefix.

A paired Node replay ran five index patterns with changing lengths,
shifts, alignment and transparency. Each timed batch ran 12,000 spans
and compared the two output buffers. Median batch time fell for all
five patterns in both orders. Total thread CPU time across the five
patterns and ten timed batches each went from 1,487 to 1,250 ms
and from 1,343 to 1,251 ms with the order reversed. The second
comparison's flat pattern took more thread CPU time in isolation.
A separate Node allocation sample collected too few objects to
establish an allocation reduction.

Two ordinary Family Room runs after the change used the same generated
household, 40 settling updates and 20 presentation FPS. Neither skipped
presentations. Sampling the two frame counters at slightly different
times can put them one frame apart.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.95 | 22.5 / 37.2 | 4 / 165 | 20.07 | 165 / 164 | 60.3 / 1631 | 2293 | 26 / 24 |
| A | 10 | 12.16 | 76.6 / 103.4 | 162 / 162 | 12.01 | 160 / 161 | 74.5 / 1888 | 2293 | 52 / 22 |
| B | 2 | 19.97 | 22.2 / 30.8 | 1 / 163 | 20.09 | 164 / 163 | 60.6 / 1611 | 2248 | 30 / 26 |
| B | 10 | 11.97 | 78.7 / 104.8 | 161 / 161 | 11.89 | 159 / 160 | 74.3 / 1854 | 2248 | 28 / 42 |

For ten pets the median publication took 40.1 and 40.6 ms. Outside
publication, the median was 35.6 and 38.0 ms and p95 was 60.6 and
61.8 ms. Most of the difference from the preceding ordinary run
came from outside publication. The isolated span result cannot
explain that difference.

#### One drawing replica per pet

A repeat with five pets assigned to each drawing worker kept one copy
of each pet's model. In a comparison of 600 draws, 551 matched the
ordinary bitmap, writes, tokens and random calls. Another 29 arrived
late, 18 needed randomness and two failed other eligibility checks.
All 600 scheduled poses differed from their predecessors in frame,
points and state. Reusing the preceding image on unchanged poses
would have saved no draws in that sample.

In the timed run with 40 settling updates, ten pets reached 15.32 TPS
at 20 presentation FPS. Median and p95 update times were 58 and
93.6 ms. Of 165 updates, 128 exceeded 50 ms. The presenter delivered
163 frames at 15.14 FPS with 164 published and none skipped. The
native heap was 74.3 MB, Edge private memory was 2,191 MB and job
peak was 2,419 MiB. Machine CPU load was 53% before and 75% after.

Of the first 1,600 draws, the game used 1,407 results. The first
pet drawn accounted for 103 of 126 late results. Median preparation
and dispatch took 2.33 ms, checking took 2.08 ms and applying took
0.57 ms. Publication took 14.4 ms at the median. Outside publication
the median was 43.9 ms and p95 was 77.1 ms. These are overlapping
measurements. Fixed assignment remains experimental.

#### Checking circle tables and game-thread time

In another experiment each worker could take any of the ten pets.
Both the game and the workers kept integer views of the circle tables.
Each comparison checked eight words at a time followed by every
remaining byte. Mutations of the first, interior and final bytes
were detected for both 8,385 and 16,770 byte tables. For 5,600 checks
of 16 tables, thread CPU time fell from 297 to 250 ms and from 312
to 251 ms with reversed order.

In the browser comparison 560 of 600 results matched the full bitmap,
captured writes, tokens and random calls. Of the rest, 19 required
random calls, nine arrived late and 12 failed other checks. In the
separate timed run the game used 1,486 of the first 1,600 results.
Median capture and dispatch took 2.28 ms, validation took 1.78 ms and
composition took 0.62 ms. Median publication fell to 12.7 ms, but
work outside publication still took 44.1 ms at the median and 69.4 ms
at p95. The first pet accounted for 20 of 26 late draws.

At 20 presentation FPS the ten-pet room reached 15.88 TPS. Median
and p95 updates took 57.2 and 86.0 ms, with 128 of 161 over 50 ms.
The presenter delivered 159 frames at 15.78 FPS with 160 published
and none skipped. The native heap was 75 MB and Edge private memory
was 2,261 MB. The process group peaked at 2,488 MiB and CPU load was
50% before and 39% after. This scheduling remains experimental.

A separate trace recorded elapsed and thread CPU timestamps at the
start of the update, before publication and after the update. For the
first 96 complete measured updates, the following figures refer to
the game thread alone. They exclude the CPU cost of other workers.

| Drawing | Median elapsed / CPU ms | p95 elapsed / CPU ms | Median elapsed less CPU ms | Over 50 ms elapsed / CPU |
| --- | ---: | ---: | ---: | ---: |
| Ordinary | 86.91 / 85.41 | 121.29 / 116.64 | 0.60 | 96 / 96 |
| Checked workers | 52.09 / 51.33 | 85.03 / 79.70 | 0.35 | 60 / 54 |

The worker trace reached 17.61 TPS with 96 presentations and no
skips. One 121 ms update spent 56 ms off the game thread's CPU.
Another took 101 ms with less than 1 ms off CPU. Before publication
the median CPU time was 35.49 ms for ordinary drawing and 35.89 ms
with workers. Removing scheduling delays alone would still leave
over half the measured ticks above budget.

#### Animation channels at their targets

In a separate 100-update sample the ten pets ran Aim 16,738 times.
Of the first 1,800 inputs, 1,444 were already at their targets with
zero velocity. Only 498 calls in the full sample entered the braking
loop and none needed more than three iterations.

The [step](../../../web/petz/native-fudger-step.js) can skip that
calculation and its redundant stores when the
[heap record](../../../web/petz/native-actor-storage.js) has direct
scalar fields, private fixed storage, matching target, positive zero
velocity, nonnegative acceleration and finite nonnegative damping
with a clear sign bit. The previous output, angle normalization and
final clamps still apply. The [heap tests](../../../tests/petz/native-fudger-heap.test.mjs)
compare the complete record with the ordinary path through a forwarding
receiver, including negative zero, nonfinite values and angular limits.

All 1,800 inputs produced identical outputs and record bytes in a
paired Node replay. Across ten measured batches of 35 repetitions,
thread CPU time went from 781 to 625 ms and from 718 to 595 ms in
reverse order. At the sampled call rate the difference amounts to
roughly 0.03–0.04 ms per update. That estimate excludes the rest of
the game and cannot establish a change in TPS.

For a settled Aim channel the step now applies both output limits
before the final store. Once the field names exist on the shared record
prototype the check still tests every record for overrides and pointer
slots. A bound supplied by a getter can observe the earlier writes and
therefore uses the ordinary path. The heap tests cover a getter installed
after warm-up, pointer promotion, reversed limits and angle wrapping.

A second replay compared the final output and all 46 record words on
the same 1,800 inputs and 120 boundary cases. They matched. Ten batches
of 35 repetitions of the captured inputs took 608 and 517 ms of thread
CPU time before and after the change. Reversing the order gave 577 and
470 ms. At the sampled call rate this saves about 0.02–0.03 ms per update.

#### Paired scene pointer checks

The [heap](../../../web/shared/native-runtime-memory.js) checks the
heap methods and DataView prototype once when copying a list of
borrowed actors. Both lists must still have their own valid backing
and belong to that heap. The [scene tests](../../../tests/petz/native-scene-candidate-query.test.mjs)
include a destination on a different heap and a slot descriptor with
a getter. The check refuses both before writing any of the tail.

A paired Node replay copied 52,000 lists per batch with slot zero
already initialized. Across eight timed batches in each order,
thread CPU time for ten entries fell from 484 to 437 ms and from
532 to 437 ms. For 24 entries it fell from 627 to 545 ms and from
672 to 562 ms. Those timings cover only the guarded copy.

The ordinary Family Room runs below include this check and the Aim
change. Both used the same generated household, 40 settling updates
and 20 presentation FPS. Neither reported skipped presentations.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.94 | 21.3 / 34.3 | 4 / 163 | 19.94 | 163 / 162 | 60.3 / 1615 | 2291 | 42 / 22 |
| A | 10 | 12.05 | 78.4 / 105.6 | 164 / 164 | 11.91 | 163 / 162 | 73.8 / 1884 | 2291 | 37 / 79 |
| B | 2 | 19.98 | 23.3 / 35.7 | 2 / 161 | 20.11 | 162 / 161 | 60.4 / 1704 | 2358 | 52 / 30 |
| B | 10 | 11.74 | 81.6 / 102.2 | 164 / 164 | 10.95 | 154 / 153 | 74.4 / 1871 | 2358 | 27 / 41 |

The ten-pet median publication times were 40.4 and 41.0 ms. The rest
of the update took 37.0 and 40.7 ms at the median and 59.9 and
59.7 ms at p95. The isolated savings have no measurable effect on
whole-room throughput in this comparison.

#### Footstep spikes and Case references

In a separate ten-pet trace, 43 of 160 updates took over 50 ms before
publication alone. Of those, 38 included both footstep playback and
footprint destruction. Those two paths took an average of 16.71 ms
combined on the slow updates. Five updates would still have exceeded
the budget after subtracting both intervals. The intervals include
other work such as event delivery. Dropping steps or spreading out
their notifications would change game behaviour.

The [movement record initializer](../../../web/petz/native-actor-storage.js)
checks once that all the field names have accessors. Those accessors
precede the fallback object on the prototype chain. After that check,
each record still needs its own override, pointer and lifetime checks.
Two paired Node runs initialized 59 movement records per sprite, with
6,000 sprites per path. Thread CPU time fell from 1,486 to 968 ms and
from 1,530 to 969 ms in reverse order. The initialized bytes matched.

A separate 98-update trace counted 63,148 Case references. Their
construction took 2.31 ms per update on average. The
[game](../../../web/petz/browser-native-application.js) reads the
[Case head](../../../web/petz/native-case-construction.js) at its known
offset directly, keeping the dynamic lookup for every other offset.
The linked references remain visible during callbacks. With 24,576
existing heap tokens, median time for 16,000 shelf queries fell from
46.14 to 41.46 ms and from 45.19 to 40.27 ms with the order reversed.
For individual links the corresponding times were 26.07 to 23.32 ms
and 27.93 to 24.33 ms.

Two ordinary runs used the same generated household, 40 settling
updates and 20 presentation FPS. Neither skipped presentations.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.04 | 20.5 / 30.5 | 2 / 163 | 19.91 | 162 / 163 | 60.5 / 1749 | 2384 | 24 / 24 |
| A | 10 | 12.06 | 77.9 / 102.0 | 161 / 161 | 11.99 | 159 / 160 | 74.5 / 1878 | 2384 | 31 / 32 |
| B | 2 | 19.97 | 22.3 / 32.5 | 1 / 161 | 20.09 | 162 / 161 | 60.4 / 1766 | 2302 | 27 / 19 |
| B | 10 | 12.16 | 78.0 / 100.1 | 161 / 161 | 12.08 | 159 / 160 | 74.0 / 1903 | 2302 | 16 / 19 |

Median publication for ten pets took 40.4 and 39.8 ms. The rest of
the update took 36.3 and 38.0 ms at the median and 57.4 and 56.5 ms
at p95. The small changes in throughput are within previous variation.

#### Timing individual slow updates

The [frame delivery report](../../../tests/petz/many_pets_frame_delivery.py)
includes the slowest completed update's zero-based index and that same
update's publication and remaining times. The two ordinary runs above
recorded maxima of 320.0 and 322.1 ms before this breakdown was available.
A separate trace recorded a maximum of 209.6 ms at index 69. That update
spent 69.1 ms on the game thread's CPU. A major collection finished just
before it, with 27.6 ms of elapsed time in the collection itself. The
trace cannot attribute all of the delay to collection.

The two-worker experiment matched all 538 eligible draws in another
600-draw comparison. Random calls ruled out 22, 11 were late and 29
failed other checks. A separate timed run used 1,447 of 1,600 results.
Median capture and dispatch took 2.30 ms, checking took 1.69 ms and
composition took 0.57 ms. Of 81 late results, 80 were for the first pet
drawn. The slowest update at index 154 took 394 ms, including 19.3 ms
of publication. Before the first pet was sent to a worker that update
had already taken about 340 ms.

With ten pets and 20 presentation FPS this experiment reached 17.64 TPS
and 17.53 FPS. Median and p95 update times were 50.0 and 73.1 ms. Of
162 updates, 81 exceeded 50 ms. The game presented 160 frames and
published 161 with none skipped. Native heap and Edge private memory
were 74.8 and 2,136 MB. Job peak was 2,427 MiB and machine CPU load
was 58% before and 53% after. Median publication took 12.9 ms. Outside
publication the median was 37.3 ms, with 20 updates over budget.

Starting jobs before social awareness instead of before Case depth
sorting matched all 561 eligible draws in a separate 600-draw check.
Three jobs had changed globals and used the ordinary draw. The timed
run still had 81 late results. It used 1,434 of 1,600 jobs and reached
16.77 TPS and 16.66 FPS. Median and p95 were 53.4 and 80.7 ms, with
115 of 165 over budget. The game presented 163 frames and published
164 with no skips. Native heap and Edge private memory were 74.2 and
2,244 MB. Job peak was 2,483 MiB and CPU load was 46% before and 56%
after. The earlier start gave no clear benefit. Both scheduling
trials remain outside normal game execution.

#### Reusing animation field names and allocation alignment

[Script sprite construction](../../../web/petz/native-script-sprite-construction.js)
and [frame reset](../../../web/petz/native-frame-reference.js) reuse the
77 property names from the frame copy. The assignments still run in
order. This matters when an earlier setter changes the next one or
the retained list is invalid. Two alternating Node comparisons cleared
both frame records 18,000 times per path, including the live list slot.
Thread CPU time fell from 1,438 to 1,093 ms and from 1,344 to 1,016 ms
in reverse order. This measures just those loops.

A separate trial reused the fixed base's registered alignment on
pointer writes. The actor-link CPU results changed direction when
the order was reversed. A specialized getter for the first field of
a record also failed to improve both orders. Neither is in use.

The first browser measurement with both the reset and alignment
changes reached 8.44 TPS with ten pets. Serving the previous versions
of those three modules on the same branch reached 8.88 TPS. Both
were well below earlier runs on this machine, including time spent
outside publication alone (medians of 61.0 and 59.1 ms). These two
measurements do not establish a gain.

Two more runs kept only the reset change from this comparison.
Each used the same generated household, 40 settling updates, a
160-update measurement window and 20 presentation FPS. Neither
skipped presentations. Frame counters are sampled independently.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Heap / Edge private MB | Job peak MiB | CPU before / after % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.87 | 26.4 / 41.8 | 4 / 160 | 20.00 | 160 / 160 | 60.4 / 1629 | 2314 | 36 / 61 |
| A | 10 | 10.50 | 89.3 / 125.7 | 163 / 163 | 10.43 | 161 / 162 | 74.2 / 1800 | 2314 | 41 / 44 |
| B | 2 | 20.00 | 24.0 / 41.2 | 3 / 165 | 20.00 | 164 / 164 | 60.3 / 1651 | 2151 | 59 / 55 |
| B | 10 | 10.15 | 94.4 / 118.3 | 161 / 161 | 10.09 | 159 / 160 | 74.8 / 1921 | 2151 | 58 / 36 |

Median publication for ten pets took 44.0 and 44.2 ms. The remaining
work alone exceeded 50 ms on 52 and 77 updates. The slowest update
in A spent 220.2 of 276.9 ms outside publication. In B, publication
took 389.7 of 487.0 ms. The reset loop consistently used less CPU
in isolation, but whole-room performance varied too much to attribute
the difference in TPS to that loop.

In a separate comparison with the reset change, 547 of 600 scheduled
draws qualified for a comparison. All 547 matched the ordinary pixels,
captured bytes, final scanline count, random calls and token activity.
Seven jobs arrived late, 20 needed random calls and 26 failed other
checks. The timed experiment used 1,423 of 1,600 worker results, with
93 late, 54 requiring random calls and 30 other fallbacks. Median
capture and dispatch took 2.34 ms, validation took 1.71 ms and
composition took 0.60 ms. Publication took 14.5 ms at the median.
The rest of the update took 40.5 ms at the median and 75.9 ms at p95,
exceeding 50 ms on 39 updates.

With ten pets the experiment reached 16.05 TPS and 15.85 FPS. Median
and p95 tick times were 55.6 and 91.1 ms, with 113 of 163 over budget.
The game presented 161 frames and published 162 with none skipped.
Native heap and Edge private memory were 74.5 and 2,234 MB. Job peak
was 2,473 MiB and CPU load was 79% before and 53% after. This is a
separate workload measurement under different machine load. It
does not establish sustained 20 TPS.

#### Reading the actor registry and current scene

The [scene manager](../../../web/petz/native-oberon-construction.js)
reads the current scene through a 16-byte slice. For aligned fixed-size
storage, the [heap](../../../web/shared/native-runtime-memory.js) calculates
the field displacement once. Each lookup reads the current token and
resolves it again. A replaced reader, a rebound slice or storage that
has been released or detached still goes through the ordinary reader
with the original arguments. Resizable buffers always use that reader.

In alternating comparisons in Node, four million current-scene lookups
took 1,204 versus 436 ms of CPU time and 1,141 versus 454 ms with
reversed ordering. Scanning a hundred registry entries 40,000 times
took 764 versus 736 ms and 796 versus 673 ms. The registry test also
reads the count at each loop test. These figures isolate the lookups.

Two ordinary browser runs used the same generated household with
40 settling updates and a 160-update window at 20 presentation FPS.
Neither skipped presentations. The job peak covers both pet counts.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Heap / Edge private MB | Job peak MiB | CPU before / after % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.87 | 22.6 / 31.6 | 1 / 163 | 20.00 | 163 / 163 | 60.3 / 1626 | 2426 | 23 / 28 |
| A | 10 | 11.48 | 83.8 / 105.4 | 162 / 162 | 11.34 | 160 / 161 | 74.6 / 1873 | 2426 | 30 / 14 |
| B | 2 | 20.00 | 22.9 / 34.3 | 3 / 164 | 20.00 | 164 / 164 | 60.4 / 1775 | 2154 | 44 / 35 |
| B | 10 | 12.56 | 71.6 / 117.9 | 164 / 164 | 12.48 | 162 / 163 | 74.4 / 1876 | 2154 | 43 / 26 |

Median publication took 41.2 and 39.9 ms with ten pets. The rest of
the update alone exceeded 50 ms on 37 and 19 updates. The two runs
vary too much to infer a whole-room speedup from the getter change.

The experimental workers matched ordinary drawing on 546 of 600
scheduled draws. The game drew the remaining 54 itself, including
20 that needed random calls, nine late results and 25 other refusals.
In a separate timed run 1,479 of the first 1,600 results were used.
Median capture and dispatch cost 2.32 ms, checking took 1.74 ms and
composition took 0.61 ms. Median publication took 13.0 ms. Outside
publication, 46 of 165 updates alone exceeded 50 ms.

That ten-pet run reached 15.96 TPS and 15.87 FPS with 163 presented
frames, 164 published and none skipped. Median and p95 updates took
57.7 and 80.9 ms, with 135 over 50 ms. Native heap and Edge private
memory were 74.7 and 2,223 MB, the job peaked at 2,446 MiB and CPU load
was 35% before and 41% after. Worker drawing remains experimental.

#### Reading the model and frame pointers

Counting [Ballz storage](../../../web/petz/native-ballz-storage.js)
reads in a separate ten-pet run gave about 10,039 reads per update.
The model at +184 accounted for 1,968 of them, the pointer at +0c
for 907 and the Cartesian records at frame +544 for 575.

The fixed pointer reader also handles declared Ballz pointers and
the frame's Cartesian records. The outer lifetime check runs first.
Embedded records keep their own properties, including the reference
at +168. Alternating Node measurements of model reads took 420 versus
267 ms of CPU time, then 423 versus 264 ms in reversed order. Adding
state, bounds, frame slots, points and counts to the loop took 937
versus 766 ms and 890 versus 751 ms.

Two more ordinary runs used the same household and measurement
windows. No presentations were skipped. Actor counts at the end of
the ten-pet samples were 128 and 131. The game continued to choose
its own actions. The isolated gains do not establish a change in TPS.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Heap / Edge private MB | Job peak MiB | CPU before / after % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.02 | 22.5 / 33.3 | 1 / 165 | 19.90 | 164 / 165 | 60.4 / 1612 | 2159 | 34 / 12 |
| A | 10 | 12.09 | 77.5 / 101.0 | 162 / 162 | 12.09 | 161 / 161 | 74.5 / 1874 | 2159 | 30 / 26 |
| B | 2 | 19.99 | 24.3 / 34.8 | 0 / 164 | 19.99 | 163 / 163 | 60.6 / 1651 | 2319 | 31 / 43 |
| B | 10 | 9.95 | 96.0 / 120.4 | 161 / 161 | 9.95 | 160 / 160 | 75.6 / 1983 | 2319 | 21 / 13 |

Median publication took 41.6 and 43.4 ms with ten pets. The remaining
work took 35.5 and 52.1 ms at the median, exceeding 50 ms on 19 and
89 updates respectively.

After including the [locked texture pointer](bugs/port/locked-texture-first-pose.md),
the worker comparison matched ordinary drawing on 546 of 600 draws.
The game drew the other 54. They included 21 requiring random calls,
ten late results, two changed inputs, one unsupported operation and
20 other refusals. No missing pixel token appeared in that run.

The timed experiment used 1,494 of the first 1,600 results. Median
capture and dispatch took 2.44 ms, checking took 1.94 ms and composition
took 0.64 ms. Publication took 13.1 ms at the median. The remaining
work took 45.1 ms at the median and 87.8 ms at p95. It exceeded 50 ms
on 57 updates even before publication. The game still handled texture
allocation, random calls and scanline growth itself.

At ten pets this reached 15.09 TPS and 14.91 FPS. Median and p95
updates took 59.1 and 106.9 ms, with 145 of 165 over budget. There were
163 frames presented, 164 published and none skipped. Native heap and
Edge private memory were 74.3 and 2,157 MB. The job peaked at 2,483 MiB.
Machine CPU load went from 45% to 67%. The helper remains experimental.

A repeat used 1,491 of 1,600 results. Median capture and dispatch took
2.27 ms, checking took 1.75 ms and composition took 0.60 ms. Publication
took 12.6 ms at the median. The remaining work took 41.8 ms at the
median and 66.4 ms at p95. The slowest update used 378.8 of its 394 ms
outside publication.

The repeat reached 16.60 TPS and 16.50 FPS with ten pets. Median and
p95 updates took 54.6 and 79.6 ms, with 112 of 162 over budget. There
were 160 frames presented, 161 published and none skipped. Native heap
and Edge private memory were 74.2 and 2,257 MB. The job peaked at
2,493 MiB and machine CPU load went from 38% to 76%.

Of the first 160 updates per run, 78 and 74 used all ten worker results.
Even in this subset, 67 and 55 exceeded 50 ms. Median total time was
56.4 and 54.1 ms, with publication medians of 10.9 and 10.1 ms.
More simulation time gives workers longer to finish, so the subset
cannot predict the gain from scheduling alone. It does show that late
draws are only part of the problem.

#### References in temporary pet events

In a ten-pet CPU sample excluding publication and drawing, 4.1% of
sampled time included [event insertion](../../../web/petz/native-pet-event-insertion.js).
Footprint removal sends event 11 to each pet. All six temporary links
must remain real pointers while the game builds the event. Two remain
linked during dispatch, including when a callback sends another event.

[Stack link projections](../../../web/petz/native-actor-storage.js)
use the known layout of four pointers on a fresh event frame. Stored
events keep the general projection path. The
[regression](../../../tests/petz/native-pet-event-insertion.test.mjs)
checks the link counts, pointer aliases, writes through the underlying
storage and lifetimes during nested dispatch.

In two alternating Node comparisons, 9,600 measured events per path
used a heap with 24,000 existing tokens. Both arguments pointed at
the same target. Thread CPU time fell from 345 to 280 ms and from
327 to 283 ms in the opposite order. Median elapsed time per 1,200
events fell from 42.0 to 35.0 ms and from 41.9 to 37.3 ms.

Two isolated runs used the same generated household, 40 settling updates
and at least 160 measured updates at 20 presentation FPS. These used the
ordinary renderer. Run-to-run variation exceeds the expected saving
from the event change.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / browser private MB | Machine CPU before / after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.00 | 24.6 / 40.7 | 1/163 | 20.00 | 163/163 | 60.6 / 1676 | 34% / 62% |
| A | 10 | 9.99 | 96.1 / 121.8 | 163/163 | 9.93 | 161/162 | 75.6 / 1953 | 23% / 16% |
| B | 2 | 20.01 | 22.3 / 35.3 | 2/162 | 20.01 | 162/162 | 60.3 / 1751 | 49% / 35% |
| B | 10 | 12.50 | 75.5 / 96.5 | 163/163 | 12.50 | 162/162 | 74.5 / 1906 | 44% / 33% |

No skipped frames were reported. Peak job memory was 2,186 and 2,138 MiB.
Median publication took 43.2 and 40.0 ms with ten pets. The rest of the
update took 51.0 and 34.9 ms at the median, exceeding 50 ms on its own
92 and 14 times.

#### Compact scene searches and pen scratch storage

Scene searches appeared in 8.5% of a ten-pet CPU sample outside drawing
and publication. An ordinary append can change the scene or filter, for
example when its destination aliases a source slot. A flat
[query](../../../web/petz/native-scene-candidate-query.js) builds a
private result first. After the first ordinary append, the
[heap](../../../web/shared/native-runtime-memory.js) can copy a borrowed
actor's existing token into that result when the vectors are distinct,
their slot operations are unchanged and the actor has direct class and
availability fields. A call out of the walk invalidates those checks.
The filter mode is still read again. The
[search tests](../../../tests/petz/native-scene-candidate-query.test.mjs)
replace the list and its length, change predicate mode and replace
the result writer during a callback.

Two alternating comparisons each collected 8,800 ordered lists per path
with ten pets and twelve footprints. With no toys, thread CPU time fell
from 263 to 220 ms and from 281 to 234 ms in the opposite order. With
twenty toys, it fell from 330 to 311 ms and from 328 to 281 ms.
These are isolated searches. They do not measure a full update.

The [pose replica](../../../web/petz/browser-ballz-pose-replica.js) now
uses the game's ordinary allocator for the textured pen's 80-byte
automatic frame. The kernel can reuse a released private frame after
clearing it. Previously ten recorded draws requested 699 fresh frames.
Over 320 measured replays per path, thread CPU time fell from 1,687 to
1,626 ms and from 1,689 to 1,606 ms in the opposite order. The mask and
pixel arrays matched. A separate replay of two batches of ten draws
matched the native bitmap, captured storage changes and scanline counts.
None of those draws needed a random value.

The ordinary renderer at 20 presentation FPS, with the same generated
household and 40 settling ticks, gave the following results. The pose
worker does not draw the base frames in this configuration.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / browser private MB | Machine CPU before / after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.01 | 20.7 / 29.1 | 0/162 | 20.01 | 161/161 | 60.3 / 1625 | 24% / 65% |
| A | 10 | 12.59 | 73.5 / 109.5 | 161/161 | 12.51 | 159/160 | 74.4 / 1897 | 27% / 24% |
| B | 2 | 19.97 | 22.0 / 32.6 | 0/163 | 20.09 | 163/162 | 60.5 / 1619 | 41% / 44% |
| B | 10 | 13.20 | 71.6 / 92.8 | 163/163 | 13.20 | 161/162 | 74.6 / 1877 | 31% / 26% |

Job peaks were 2,438 and 2,155 MiB. With ten pets, publication alone
took 40.8 and 40.1 ms at the median. The rest of the update took 32.8
and 31.4 ms, with 19 and 9 updates over budget even excluding publication.
These runs establish the remaining cost. They cannot isolate the effect
of the search change from variation in machine load.

#### Resetting the animation state of a sprite

In a separate ten-pet CPU profile, footprint calls appeared on 10.6%
of the sampled stacks outside publication and drawing. These stacks
include other game work. The [reset](../../../web/petz/native-frame-reference.js)
used while constructing a footprint writes 77 words per BallState.
Its first 57 use the same eligibility check as a frame comparison. The
reference list uses the ordinary setter. The last 19 words get their
own range check after that setter, which can change a field or free the
allocation. The [reset tests](../../../tests/petz/native-frame-reference-heap.test.mjs)
cover both actor offsets, the limits of the cleared range, release during
the reset and the write prefix when a setter throws.

With ten actor records and 72,000 pairs of resets per path, the measured
thread CPU time for the two states together fell from 3,577 to 1,345 ms
and from 3,797 to 1,296 ms with the order reversed.

In a later comparison of the trailing range alone, each timed batch
reset both states 4,800 times across ten actors. The upper median of
six batches after two warmups fell from 70.61 to 35.34 ms and from
78.78 to 39.50 ms in reverse order for Alpo sprites. For pets the
times fell from 70.20 to 39.23 ms and from 67.68 to 40.52 ms.

The complete script sprite constructor gave identical actor bytes.
The upper median for 80 constructions fell from 55.63 to 51.99 ms
and from 55.49 to 51.17 ms in reverse order. A repeat with 60 sprites
per batch fell from 41.65 to 39.14 ms and from 41.12 to 38.34 ms.
Total thread CPU across the timed batches was mixed, from 518 to
533 and 533 to 500 ms for the first comparison, then 750 to 686
and 704 to 705 ms for the repeat. These timings do not measure
the full cost of a footstep or the room update.

The ordinary renderer gave these results at 20 presentation FPS with
the same generated household and 40 settling ticks.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU before / after % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.87 | 25.5 / 35.0 | 3/164 | 19.87 | 163/163 | 60.8 / 1643 | 2343 | 16 / 35 |
| A | 10 | 9.88 | 96.5 / 124.0 | 161/161 | 9.82 | 159/160 | 75.1 / 1936 | 2343 | 47 / 38 |
| B | 2 | 20.01 | 25.6 / 46.1 | 6/165 | 20.01 | 165/165 | 60.4 / 1629 | 2354 | 41 / 61 |
| B | 10 | 11.96 | 78.4 / 107.2 | 162/162 | 11.88 | 160/161 | 74.4 / 1857 | 2354 | 46 / 54 |

No frames were reported skipped. Ten-pet publication took 43.1 and
43.3 ms at the median and the remaining work took 52.7 and 34.9 ms.
These samples were slower than the preceding pair. The resets alone
do not establish a gain in whole-game throughput.

A separate in-game comparison alternated the implementations every
two calls. Of the first 160 measured updates, 105 included resets.
The ordinary loop took 27.76 ms across 564 calls, compared with
9.50 ms across 564 calls through the checked prefix. At the observed
frequency the difference corresponds to about 0.23 ms per tick.
It cannot explain the much larger run-to-run variations.

A different experiment specialized seven property reads on the Ballz
model and pose. In 440,000 actual pose selections the result reversed
with test order, from 1,126 against 1,015 ms to 1,031 against 1,125 ms.
The ordinary getters remain in use.

#### Late draws and the cost of a Case reference

The two-worker experiment kept a single copy of each of the first
eight pets in update order and two copies of the last two. Only a pet
with two copies could use the less busy worker. A comparison with
ordinary drawing checked 558 of 600 draws, including pixels, memory
changes, pointer tokens and random calls. The game used its ordinary
path for 21 draws requiring random numbers, 12 late results and nine
other ineligible draws. No eligible draw differed.

In a separate timing run, 1,447 of 1,600 jobs supplied the drawing.
Of the 97 late jobs, 93 were for the first pet drawn. That pet changed
as the scene sorted. It had just one copy on 136 of 160 ticks. Keeping
two copies based on update order alone leaves the main delay in place.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 16.01 | 58.7 / 81.1 | 138 / 163 | 15.91 | 161 / 162 | 74.4 / 2171 | 2568 | 43 / 58 |

The median update spent 13.4 ms in publication and 44.8 ms outside
it. The respective p95 times were 18.4 and 65.1 ms. The median job
payload across ten pets was 312,246 bytes. Checking the captured inputs
took 1.62 ms per tick at the median, validation took 0.56 ms and
installing the results took 0.59 ms. The job reached the memory budget.
This configuration remains experimental.

In a separate trace, 49 of 160 updates exceeded 40 ms outside
publication. Even after subtracting footstep playback and footprint
destruction, those updates averaged 43.69 ms against 26.64 ms on the
other 111. Both groups evaluated about 120 Cartesian poses per update.
The slower group made 46 scene queries on average against 20 for the
faster group.

The [Case head](../../../web/petz/native-case-construction.js)
uses three fixed pointer slots on aligned, fixed heap storage. It shares
the [event link accessors](../../../web/petz/native-actor-storage.js)
and retains the 12-byte bound. A [nested reference test](../../../tests/petz/native-case-construction.test.mjs)
checks writes to the underlying ring, replacement hooks and access after
release. With 24,576 existing tokens, the median for 16,000 individual
references fell from 24.88 to 22.69 ms and from 23.75 to 20.95 ms in
reverse order. Shelf queries took 39.97 versus 32.85 ms and 38.69
versus 36.83 ms. These are isolated timings. The browser run above
predates the Case change.

Checking the footprint class first in the availability predicate helped
with 52 footprints among 80 actors. Thread CPU time fell from 267 to
218 ms and from 265 to 235 ms. With 12 footprints among 40 actors the
result reversed with test order, from 250 versus 297 ms to 267 versus
233 ms. The original predicate order remains in place.

#### Drawing one group and reading live edges

In a single-worker experiment the game sent the first six pets in
update order to a helper and drew the other four locally. It used 449
of the first 480 jobs, with no late results. Median capture and dispatch
cost 1.40 ms per tick. The guard took 1.19 ms including 0.49 ms for
validation, and installing results took 0.39 ms. Publication took
25.1 ms at the median. The rest of the tick took 39.2 ms at the median
and 66.5 ms at p95. It exceeded 50 ms on 16 updates by itself.

| Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 13.64 | 66.6 / 89.4 | 80 / 82 | 13.31 | 80 / 81 | 73.5 / 1989 | 2302 | 33 / 62 |

Collecting the game worker's heap before warm-up reduced used heap
from 295 to 243 MiB. Backing storage stayed near 476 MiB. After the
timing run, used heap was 353 MiB and backing storage was 544 MiB.
These figures describe the game isolate, excluding the drawing helper.

[Frame bounds](../../../web/petz/native-frame-point-virtuals.js)
now share read accessors for Case position, depth sorting and social
awareness. [Live rectangle tests](../../../tests/petz/native-frame-point-virtuals.test.mjs)
exercise nested calls and the fallback for unknown tables. The record
is captured at dispatch and each edge is read on demand. The public
virtual still supplies the original rectangle.

In two alternating comparisons of 5,500 calls per sample, reversing
the starting order, median Case position time fell from 50.98 to
31.52 ms and from 46.18 to 31.82 ms. The depth sorting rectangle
went from 12.81 to 6.75 ms and 11.95 to 6.11 ms. Social awareness
rectangle reads went from 19.28 to 8.14 ms and 21.13 to 10.06 ms.
These isolated measurements came after the single-worker run.

#### Assigning the first draw and moving animation frames

The last pet updated was the first drawn on 154 of 160 updates in the
earlier two-worker trace. Keeping a second drawing copy for just the
last pet updated allowed it to use the shorter queue. Of 600 draws in
a comparison, 546 matched the live surface, memory, token activity
and random calls. The game kept ordinary drawing for 25 late results,
20 requiring random numbers and nine other ineligible results.

In separate timing, 893 of 1,000 jobs supplied the draw. The first
pet accounted for 50 of the 61 late results. Median capture and
dispatch took 2.42 ms, checking 1.70 ms including 0.59 ms for validation,
and installation 0.56 ms. Publication took 13.5 ms at the median
and 19.4 ms at p95. The remaining work took 36.6 and 77.6 ms and
exceeded 50 ms on 18 updates. The slowest update took 255 ms, with
237 ms outside publication. This schedule remains experimental.

The [raw frame group](../../../web/petz/native-raw-frame-groups.js)
has a numeric table and three pointer fields. On fixed aligned storage
the latter can reuse the event link accessors. A [regression check](../../../tests/petz/native-raw-frame-groups.test.mjs)
covers the distinction, direct writes through the heap, replacement
hooks and release. Moving 14,000 groups to the front of a 32-entry
list took a median of 24.18 versus 20.27 ms and 23.49 versus 19.05 ms
with reversed starting order. With two successive touches per group
the figures were 22.76 versus 18.35 ms and 22.14 versus 18.46 ms.

The browser runs below used the same generated household and 40
settling updates. The helper ran for 100 requested updates. The two
ordinary runs requested 160 each, before and after changing the raw
frame links. CPU load differed and the small isolated saving cannot
explain the difference between those runs. No skips were counted.

| Drawing | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Shorter queue | 10 | 17.19 | 51.0 / 90.0 | 57 / 101 | 17.02 | 100 / 100 | 74.5 / 2083 | 2327 | 58 / 59 |
| Ordinary before | 2 | 20.00 | 22.6 / 36.5 | 3 / 164 | 19.88 | 163 / 164 | 60.4 / 1610 | 2275 | 22 / 43 |
| Ordinary before | 10 | 10.61 | 88.4 / 117.3 | 163 / 163 | 10.54 | 161 / 162 | 75.8 / 1912 | 2275 | 14 / 38 |
| Ordinary after | 2 | 19.88 | 22.0 / 39.5 | 2 / 160 | 20.14 | 161 / 160 | 60.4 / 1739 | 2187 | 29 / 16 |
| Ordinary after | 10 | 12.93 | 73.4 / 99.9 | 163 / 163 | 12.85 | 162 / 162 | 74.5 / 1849 | 2187 | 21 / 18 |

#### Breaking ties between drawing queues

With equal numbers of pending jobs, the helper experiment gave the
last pet to the worker that had received a job less recently. All
563 eligible comparisons out of 600 matched. The other 37 draws
included 20 that required randomness, 12 late jobs and five other
refusals. A longer timing run used 1,445 of 1,600 results. The first
pet accounted for 44 of 81 late results. Median dispatch, checking
and installation were 2.28, 1.68 and 0.60 ms. Publication took
14.1 ms at the median and 20.9 ms at p95. Other work took 41.7 and
78.5 ms, with 41 updates over 50 ms there alone.

The slowest update took 355.4 ms. Job dispatch for one pet started
32 ms into the update and the next started at 306 ms. The drawing
worker also took 243 ms of elapsed time to finish the earlier pet.
The delay spans both threads. The game's wall time between dispatches
cannot be read as the CPU cost of a pet's behaviour.

In a second run the harness sampled cumulative user and kernel CPU
time for the Windows job containing the browser and its test processes.
It averaged 2.64 logical processors during the measured interval.
The CPU cap was 25% of twelve logical processors. The slowest update
lasted 428 ms. The job counters did not advance for about 315 ms
of that interval. Two simultaneous helper jobs reported elapsed
times of 330 and 325 ms. The preceding 118 ms update coincided with
about a second of aggregate CPU time. This is consistent with a burst
followed by throttling. Job accounting alone does not identify which
process caused the burst or prove why the job stopped running.

| Sample | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 160 requested updates | 15.70 | 55.7 / 95.3 | 124 / 161 | 15.70 | 159 / 160 | 74.8 / 2214 | 2439 | 35 / 53 |
| Job accounting | 15.41 | 57.8 / 93.7 | 119 / 131 | 15.17 | 129 / 130 | 74.3 / 2175 | 2417 | 49 / 59 |
| Four logical processors | 16.83 | 55.1 / 78.6 | 80 / 111 | 16.52 | 109 / 110 | 74.8 / 2185 | 2454 | 62 / 68 |

The last run restricted only the benchmark job to four logical
processors while keeping the same CPU cap. It averaged 2.47 logical
processors. No comparable gap appeared in the accounting samples.
During its slowest update, 238.7 ms, job CPU time continued to advance.
Work outside publication still exceeded 50 ms on 22 updates. The
sample lengths and machine loads differ. These runs do not establish
a benefit from processor restrictions or justify applying them in
the game. All three used the same ten pets, 40 settling updates and
20 presentation FPS, with no counted frame skips.

#### Background collection and animation range checks

A trace of the two drawing workers and the application thread recorded
a 253 ms update. The application thread spent 101 ms on CPU. Seven
background marking tasks overlapped the update. Together they used
about 1.09 seconds of CPU over their full lifetimes, including time
before the update began. The final major collection on the game thread
took 18 ms of elapsed time. Two updates earlier, a 111 ms update used
109 ms of game-thread CPU. The stalls have different causes. Reducing
collection pauses alone cannot bring all of these updates below 50 ms.

A separate sample estimated 230 MB of JavaScript allocation over 53
updates. It includes objects collected during sampling and excludes
external backing stores. About 4.9 MB was attributed directly to
checking ranges of animation words. A BallState reset checks its first
57 words as both the source and the destination. The
[record layer](../../../web/petz/native-actor-storage.js) now scans a
range once when both the record and starting offset are identical.
For distinct ranges it still checks both. Both lifetime checks remain.
[Regression tests](../../../tests/petz/native-frame-reference-heap.test.mjs)
cover a shadowed field in the second range and in another record.

In alternating batches of 132,000 checks per path the repeated range
took 484 versus 313 ms of thread CPU, then 469 versus 297 ms with the
starting order reversed. Different offsets on one record took 514
versus 470 and 516 versus 468 ms. Distinct records took 485 versus
437 and 516 versus 452 ms. These timings isolate range checking.

A separate line drawing experiment reused lookups for endpoints. The
captured pixels and state agreed but 1,200 draws took 5,845 ms of
thread CPU against 5,796 ms for ordinary drawing. It was discarded.

After the range change the drawing experiment matched 539 of 600
draws. Another 21 were late, 18 needed random draws, eight had changed
inputs, one needed scanline capacity and 13 failed other eligibility
checks. The ordinary renderer handled these cases.

| Drawing | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Traced helpers before | 10 | 17.70 | 48.5 / 91.7 | 35 / 92 | 17.31 | 90 / 91 | 73.6 / 2149 | 2442 | 44 / 46 |
| Ordinary after | 2 | 20.09 | 24.5 / 39.0 | 4 / 163 | 19.97 | 162 / 162 | 60.5 / 1642 | 2169 | 32 / 12 |
| Ordinary after | 10 | 10.38 | 92.8 / 114.2 | 161 / 161 | 10.38 | 160 / 160 | 74.5 / 1940 | 2169 | 32 / 79 |
| Helpers after | 10 | 15.08 | 59.4 / 90.6 | 137 / 161 | 14.99 | 159 / 160 | 75.2 / 2116 | 2461 | 34 / 61 |
| Ordinary repeat | 2 | 20.01 | 21.8 / 34.0 | 1 / 162 | 20.01 | 162 / 162 | 60.6 / 1760 | 2566 | 28 / 25 |
| Ordinary repeat | 10 | 12.19 | 75.9 / 108.6 | 161 / 161 | 12.12 | 159 / 160 | 74.1 / 1875 | 2566 | 30 / 17 |

The runs used the same generated household and 40 settling updates at
20 presentation FPS. The trace requested 90 updates and the other
measurements requested 160. None counted a skipped frame. Each ordinary
pair shares a job peak. The repeat reported a peak above the job's
2,560 MiB limit, so local browser measurements stopped. Different CPU
loads, trace overhead and the memory limit preclude attributing the
variation to the range change.

The timed helper run after the change used 1,446 of 1,600 results.
Median capture and dispatch took 2.28 ms, checking 1.72 ms including
0.64 ms of validation, and installation 0.57 ms. The median result
payload across ten pets was 330,844 bytes. Publication took 14.7 ms
at the median. Work outside it took 45.3 ms at the median and exceeded
50 ms on 53 updates. The experimental helpers remain outside the
normal game path.

In that timed run all ten drawing jobs were installed on 47 updates.
On 30 of those updates the last pet draw began after 50 ms had already
elapsed. The median first pet draw started at 49.46 ms and the median
last draw at 54.81 ms. The sample includes time on the game thread
before publication. It also selects for updates where helpers had
enough time to finish. Avoiding late results alone would still leave
over-budget updates.

Of 52 late jobs in the first 160 updates, 49 were the last dispatched.
The first draw needed 46 of those 49. On 38 of the late final jobs
both helpers recorded an earlier job finishing after the final
capture began. For 37 late final jobs the trace included completion
times for all nine earlier jobs. Among those 37, choosing the other
helper would have gained over 1 ms of potential drawing time on four
jobs, assuming earlier completion times stayed fixed. The median time
from the later of capture start and worker availability to the draw
was 4.12 ms. Taking the earlier available worker brings that estimate
to 4.29 ms. It includes capture and message delivery. A successfully
used final job took 4.74 ms at the median for the helper itself.

Across all 161 timed updates, including the last update beyond the
160 requested, mean time was 64.79 ms. Subtracting each update's
publication time and its own capture and dispatch time left a mean of
47.45 ms, median of 41.93 ms and p95 of 74.93 ms. Even that remainder
exceeded 50 ms on 48 updates. Keeping the observed mean publication
cost of 14.89 ms would leave 35.11 ms for everything else, including
capture. These are elapsed times on the game thread. They include
scheduling delays and do not predict a run without the helpers.

Grouping these same 161 updates by how often the game thread had to
draw a pet gives the following timings. Publication includes composition
and any fallback draws. The update column includes publication.

| Fallback draws per update | Updates | Publication median / p95 ms | Update median / p95 ms |
| ---: | ---: | ---: | ---: |
| 0 | 48 | 11.75 / 13.45 | 59.44 / 91.58 |
| 1 | 75 | 14.77 / 17.19 | 58.12 / 89.47 |
| 2 | 35 | 17.87 / 20.59 | 59.75 / 109.58 |
| 3 | 3 | 21.04 / 24.21 | 72.38 / 84.60 |

Of the 154 fallback draws, 54 needed random calls, 52 were late, 14 had
changed inputs and 34 failed other checks. The groups reflect how much
time helpers had to finish. They cannot predict the speedup from a different
schedule. Of the 48 updates with all ten results installed, 36 still
exceeded 50 ms. Of 1,456 installed draws, 1,455 recorded both a helper
duration and a completion timestamp. Their median helper time was
4.88 ms and the median gap from completion to the draw was 21.32 ms.
The gap includes simulation and earlier draws. It is not idle time.

A separate scene query trial replaced descriptor allocation with
checks for an own property and a getter. The ten-pet query with
twelve footprints took 266 versus 297 ms of thread CPU, then 250
versus 250 ms in reverse order. With twenty additional toys it took
343 versus 344 ms and 312 versus 328 ms. The trial was discarded.

#### Relative points and the scene registry

In the allocation sample, rebuilding social awareness functions inside
[relative point queries](../../../web/petz/native-pet-relative-point.js)
accounted for about 2.2 MB. Queries now reuse the dispatcher for their
world. They still read the actor, target and Case links on every call.
[Nested lookups](../../../tests/petz/native-pet-relative-point.test.mjs)
exercise two worlds and a change of Case state.

With alternating implementations and reversed starting orders, the
median for 16,000 petting queries fell from 11.18 to 4.13 ms and
11.56 to 3.58 ms. For 16,000 target queries it fell from 18.56 to
7.44 ms and 19.32 to 7.63 ms. For 3,000 shelf queries it fell from
6.47 to 3.52 ms and 6.66 to 3.93 ms.

[Locomotion](../../../web/petz/native-pet-state-locomotion.js) and
[Case movement](../../../web/petz/native-pet-locomotion-case.js) share
that dispatcher for rectangle and overlap queries. The [movement test](../../../tests/petz/native-pet-state-locomotion.test.mjs)
keeps a live view of one record while another replaces it on the actor.
For ten constructed actors, median time in two alternating comparisons
of 10,000 calls fell from 37.27 to 22.19 ms and 42.05 to 25.50 ms for
a live rectangle, from 22.69 to 13.52 ms and 22.59 to 12.52 ms for a
relative rectangle and from 51.78 to 35.74 ms and 52.97 to 36.78 ms
for overlap. The fixture changes coordinates between calls.

The overlap check also uses the live rectangle directly. It still
captures the actor's record before resolving the target and [reads
its edges afterward](../../../tests/petz/native-pet-social-awareness.test.mjs).
With touching and overlapping edges, median time per 10,000 overlap
queries fell from 28.08 to 14.81 ms and 30.43 to 15.09 ms with the
starting order reversed. These calls directly enter social awareness
and exclude the movement dispatcher.

The [registry scan](../../../web/petz/native-world-scene-changes.js)
recognizes a toy module's root table directly for the deletion check.
It still reads the live byte and [reloads the table](../../../tests/petz/native-world-scene-changes.test.mjs)
before deciding how to remove a marked actor. Scanning 168 Family Room
tables 536 times took 34.93 versus 19.59 ms and 35.62 versus 19.35 ms.
That saves about 0.03 ms per scan of this fixture. Weather and Case
controls varied by less than 0.7 ms over 90,000 checks each.

These Node measurements and the [frame cache comparison](memory.md#cached-frame-tables)
follow the browser runs above. Their effect on the ten-pet update
rate has not been measured.

#### Animated ball sizes

The [size update](../../../web/petz/native-dynamic-ball-sizes.js) reads ball
indices and signed changes from the frame's own trailer. A frame can point
into a much larger group. Constructing its row table once for the entire
remaining capacity was unnecessary for a change to one ball. Truncated
trailers still use the row checks so earlier writes survive a missing row.

A Node comparison used 180 frames, 67 base balls and 25 additions and
compared every radius in both run orders. With six changes per frame the
median time for 16 sweeps fell from 33.77 to 10.32 ms and from 15.16 to
8.17 ms. With 24 changes the same batches took 60.38 and 62.15 ms before,
15.48 and 14.97 ms after. With no changes the first comparison was slightly
slower (5.35 to 5.60 and 5.16 to 5.36 ms). Longer controls varied in both
directions. The zero-count path skips the trailer entirely. These are
component measurements, with no new game throughput result.

#### Pet input and position history

A sample attributed about 4 MB of allocation across 53 updates to
constructing [input and history functions](../../../web/petz/native-pet-update-phases.js).
The [breed dispatcher](../../../web/petz/native-breed-construction.js) now
keeps one set per actor in each world. Both phases still traverse the
scene and reread the actor and services. The update task in slot eight
keeps its own construction and suspension behavior.

An isolated Node comparison repeatedly dispatched both phases for ten
constructed pets with the cursor outside their bounds. Over 100,000 pairs
after warmup the elapsed totals went from 652 to 570 ms and from 624 to
549 ms with reversed starting order. Every saved rectangle agreed.
That difference amounts to less than 0.01 ms per ten pairs on this
fixture. It does not measure garbage collection in a running game.
The [dispatcher test](../../../tests/petz/native-breed-construction.test.mjs)
changes the holder callback between input calls and dispatches a second
actor inside the first.

The four clears and four edge writes in one history insertion can
reuse a fixed allocation's span. Each write checks that the destination
is still live and direct. The [history tests](../../../tests/petz/native-pet-update-phases.test.mjs)
replace the destination and release it from inside an edge getter.
Over 80,000 pairs of input and history calls in the ten-pet fixture,
elapsed totals fell from 453 to 413 ms and from 483 to 426 ms with
the starting order reversed. All 32 history words agreed. That saves
about 0.005 to 0.007 ms per ten pets in this isolated comparison.

#### Behavior candidate references

A [goal request](../../../web/petz/native-goal-manager-candidates.js)
can reuse a pointer that already refers to an earlier view of a link.
The forwarding accessors now refer to the four pointer fields by name.
This avoids converting the offset to hexadecimal and looking up the field
by a computed string on each access. Both views still see the same writes.
The [reference test](../../../tests/petz/native-goal-manager-candidates.test.mjs)
checks both links against their underlying pointer slots.

A bounded Node comparison filtered six descriptors, kept three requests,
checked their weights and released them. Over eight alternating batches
of 120 enumerations after warmup, total elapsed time fell from 541 to
466 ms and from 534 to 479 ms with the starting order reversed. This
includes the checks of reference rings and excludes gameplay outside
the enumeration fixture.

#### Screening actors during scene searches

The [scene search](../../../web/petz/native-scene-candidate-query.js)
keeps the full class search in a separate function. Each query still
reads the current execution record and class table. A miss uses those
same values. A hit still tests the live availability byte, and the
basket query still runs before a cached class answer.

A Node comparison used a Case, two breed tables, twenty toys and a
variable number of pets and footprints. List searches allocated and
freed the result and checked pointer order on the first search in each
batch. Count searches had no result allocation. The table shows total
elapsed milliseconds for eight timed batches of 2,300 searches per
implementation after warmup. The second run reversed the starting order.

| Search | Pets | Footprints | Previous ms | Separate class search ms |
| --- | ---: | ---: | ---: | ---: |
| List | 2 | 12 | 384.9 / 386.9 | 385.0 / 373.9 |
| List | 10 | 12 | 623.4 / 609.5 | 591.3 / 594.7 |
| List | 10 | 52 | 815.6 / 855.3 | 779.2 / 808.4 |
| Count | 2 | 12 | 209.6 / 209.6 | 192.3 / 193.5 |
| Count | 10 | 12 | 268.8 / 256.1 | 245.4 / 237.6 |
| Count | 10 | 52 | 485.9 / 479.2 | 436.9 / 443.9 |

The two-pet list time was essentially unchanged in one order. These
measurements isolate the [query operations](../../../tests/petz/native-scene-candidate-query.test.mjs)
and cannot establish the gain per game update.

#### Recognizing active footprints

The [ID search](../../../web/petz/native-alpo-id-allocation.js) and
[scene order snapshot](../../../web/petz/native-scene-membership.js)
compare the fixed FootSprite table before consulting the class
registries. Each step creates an actor, so further steps repeat the
check for the footprints already in the room. Editor subclasses still
use the registry. No actor's availability byte or registry position is
cached.

A paired comparison used a Case, twenty toy tables, ten pets and thirty
footprints. Each measured batch visited about 28,000 actors. The
median elapsed time over fourteen batches for scene ordering fell
from 21.53 to 18.86 ms and from 19.37 to 17.85 ms in the opposite
starting order. The ID search fell from 18.64 to 17.18 ms and from
19.85 to 18.90 ms. With two pets and eight footprints, ordering fell
from 16.84 to 15.37 ms and 16.34 to 15.27 ms. With no footprints
there was no consistent improvement. These timings isolate the
scans and do not measure a whole update.

#### Frame leases and event recipients

The [raw frame host](../../../web/petz/native-raw-frame-groups.js)
calls its own acquire and release services directly. Modification still
uses the world proxy for anatomy callbacks. The group's memory locks
resolve the live world callbacks without going through the allocation
overrides. A batch of 6,000 acquire and release pairs over the same
cached frame took a median 71.32 ms versus 81.93 ms before the change.
Reversing the starting order gave 69.19 versus 86.51 ms. A nested lock
test changes both callbacks after initial loading and checks the
header and group handles in order.

[Actor destruction](../../../web/petz/native-alpo-destruction.js)
always collects notification recipients with a private, unlinked
predicate in mode zero. The [recipient scan](../../../web/petz/native-scene-candidate-query.js)
can ask for availability and class without constructing the general
predicate. The mouse and pet snapshots stay separate. Both the actor
table and the registry may change during a callback. The append still
clears its destination and reads the live registry entry again.

For the same Case, twenty toys, ten pets and thirty footprints as
the ordering comparison, a batch of pet notifications took a median
15.03 versus 24.60 ms, then 16.88 versus 22.57 ms in reverse order.
Collecting mice and pets took 23.49 versus 40.44 ms, then 26.86
versus 41.59 ms. Each pass visited about 28,000 actors per batch.
These are isolated timings. The number of steps and notifications
in a game update depends on the pets' movements.

Two isolated Edge runs used the same generated household, two pets
followed by ten in the Family Room, 20 FPS presentation, 165 settling
updates and at least 420 timed updates. Peak job memory was 2,115 and
2,146 MiB. CPU load samples bracket each measurement. No presentation
skips were recorded. A frame can be in flight at a sample boundary.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.99 | 23.5 / 33.9 | 4 / 423 | 19.99 | 423 / 423 | 61 / 1414 | 64 / 44 |
| A | 10 | 13.42 | 68.7 / 98.4 | 416 / 422 | 13.42 | 420 / 421 | 75.8 / 1840 | 56 / 49 |
| B | 2 | 20.00 | 24.2 / 34.5 | 1 / 421 | 20.00 | 421 / 421 | 61.5 / 1373 | 34 / 75 |
| B | 10 | 13.78 | 67.5 / 105.7 | 398 / 424 | 13.75 | 422 / 423 | 75.8 / 1869 | 44 / 43 |

With ten pets the median time outside publication was 54.6 and 53.4 ms.
This includes preparing draws. Both runs missed the 50 ms budget even
before publication. Machine load and different movements limit comparisons
with previous runs.

#### Fixed reference fields on actors

The [actor layout](../../../web/petz/native-actor-storage.js) already
declares which embedded records are four pointers. These records and
the [collision check](../../../web/petz/native-alpo-physics.js)'s Case
references can use the same accessors as event links. The accessors
read the live pointer every time. They avoid classifying a field again
and marking a known pointer again on each write. A rectangle or a record
with mixed fields still uses its own layout. The [storage checks](../../../tests/petz/native-actor-storage.test.mjs)
cover raw byte changes, replaced heap operations and release.

Two alternating comparisons used a heap with 24,576 existing tokens.
The median time for 1,600 physics frames with ten Case checks each
fell from 55.02 to 51.69 ms and from 58.56 to 54.49 ms in reverse order.
With just one check per frame, 3,000 frames took 22.54 versus 23.94 ms
and 26.98 versus 23.05 ms. For 25,000 pairs of actor link assignments
the medians fell from 58.31 to 54.33 ms and from 57.90 to 54.21 ms.

Two isolated runs repeated the Family Room measurement above with
the same generated household and 20 FPS presentation. No presenter
skips were recorded. Peak job memory was 2,189 and 2,280 MiB.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.01 | 20.0 / 27.9 | 1 / 420 | 20.01 | 420 / 420 | 60.4 / 1373 | 19 / 32 |
| A | 10 | 18.56 | 46.9 / 66.6 | 151 / 424 | 18.47 | 422 / 423 | 75.3 / 1928 | 59 / 43 |
| B | 2 | 19.91 | 20.8 / 29.5 | 6 / 422 | 19.86 | 421 / 422 | 61.3 / 1379 | 38 / 47 |
| B | 10 | 14.29 | 63.4 / 95.0 | 366 / 424 | 14.26 | 422 / 423 | 75.9 / 2047 | 61 / 45 |

The ten-pet runs ended with 122 and 136 actors respectively.
Median publication took 13.2 and 15.4 ms, with another 33.7 and
47.4 ms outside publication. The variation between runs exceeds the
savings measured in the isolated link comparisons.

#### Cursor and bed classification during searches

The [scene search](../../../web/petz/native-scene-candidate-query.js)
can classify the cursor and beds once by their frozen table identities.
Availability still comes from the live actor. The [classification
tests](../../../tests/petz/native-scene-candidate-query.test.mjs)
cover a replacement cursor table and changes to its address.

In a ten-pet Family Room trace, 4,799 flat pet searches in 187 updates
each reclassified the cursor and two beds. Two alternating comparisons
of 1,100 searches with ten pets and 30 footprints took 45.20 versus
42.63 ms and 48.02 versus 45.78 ms. With two pets and eight footprints
they took 25.92 versus 24.18 ms and 27.60 versus 25.40 ms. These are
small savings within a search.

Two runs at 20 presentation FPS used the same generated pets with
165 settling updates. The presenter recorded no skips. Counters at
the ends of the measurement window can differ by one frame.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU before / after % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.88 | 35.3 / 51.8 | 24 / 422 | 19.83 | 421 / 422 | 60.8 / 1353 | 2166 | 34 / 41 |
| A | 10 | 16.01 | 55.8 / 85.9 | 314 / 422 | 15.97 | 421 / 421 | 75.5 / 1922 | 2166 | 82 / 67 |
| B | 2 | 19.83 | 26.2 / 55.0 | 30 / 423 | 19.83 | 423 / 423 | 60.7 / 1341 | 2228 | 68 / 47 |
| B | 10 | 15.58 | 56.7 / 88.3 | 351 / 423 | 15.54 | 421 / 422 | 75.8 / 1979 | 2228 | 53 / 40 |

Median time outside frame publication was 40.7 and 42.7 ms with ten
pets. Machine load varied too much to resolve the small search cost
in the end-to-end measurements.

#### Choosing a weighted goal

[Goal selection](../../../web/petz/native-goal-manager-selection.js)
at 51c910 reads the signed weight at +34 in each complete 60-byte
request. With a fixed allocation and the original view binder, neither
scan needs to build a row and two links just to read the weight. The
selected row still gets all three records. [Selection checks](../../../tests/petz/native-goal-manager-selection.test.mjs)
cover a short last row, a custom binder, and changes to the allocation
or its contents during the single random draw.

In two runs with opposite starting orders, 12 alternating batches of
180 choices after four warm-up batches gave the following medians.
Both implementations produced the same draw and insertion sequence
and left no stack frames.

| Requests | Before / after ms | Reversed order, before / after ms |
| ---: | ---: | ---: |
| 2 | 11.66 / 10.76 | 22.30 / 19.26 |
| 8 | 17.02 / 10.26 | 22.19 / 16.42 |
| 25 | 33.13 / 11.85 | 32.16 / 11.85 |

Two browser runs used the same generated Family Room household,
165 settling updates and at least 420 timed updates at 20 presentation
FPS. Machine load varied and the browser timings cannot isolate the
weight scan. Neither run sustained 20 TPS with ten pets. The job peaks
were 2,143 and 2,149 MiB, with at least 7,739 and 7,598 MiB free on
the machine. There were no recorded presentation skips.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | CPU load % start / end |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| First | 2 | 19.81 | 23.0 / 46.6 | 17 / 420 | 19.77 | 419 / 420 | 61.6 / 1373 | 30 / 64 |
| First | 10 | 12.18 | 74.7 / 120.0 | 420 / 421 | 12.12 | 419 / 420 | 76.0 / 1894 | 66 / 61 |
| Second | 2 | 19.90 | 21.7 / 42.8 | 8 / 425 | 19.85 | 423 / 424 | 60.9 / 1371 | 57 / 36 |
| Second | 10 | 15.75 | 54.6 / 90.5 | 285 / 421 | 15.72 | 419 / 420 | 75.4 / 1890 | 49 / 41 |

#### The published Case reference

Each shelf query creates and retires two temporary references. In a
room with a Case, the ring also contains the [static reference](../../../web/petz/native-case-startup.js)
at 66ab48. Its four fields remain pointers throughout its lifetime.
The four global accessors can use those fields directly and share the
same fixed pointer accessors as the other reference links. A
[regression check](../../../tests/petz/native-case-startup.test.mjs)
writes through the globals and through the underlying words.

With a constructed and published Case, each batch made 2,400 shelf
queries and checked both ring links at the head and the static reference.
Over 16 alternating batches after five warm-ups, the median fell from
7.75 to 7.08 ms, then from 7.84 to 7.11 ms with reversed starting
order. An empty ring with a plain global bypasses these accesses.

#### Deadlines for the last draw

A timing probe recorded the end of each worker draw before publishing
its sequence and the time the game checked it. In the last 246 updates
of one ten-pet run, 89 final submissions with paired timestamps finished
late. Median queue delay for those misses was 4.73 ms. The worker spent
another 4.42 ms at the median rendering the pet. The median shortfall
was 1.89 ms. Only four of the 89 misses were within 0.1 ms. No update
waited for a result.

A separate CPU profile sampled one of the two helpers. Of 8,660
non-idle samples with intervals up to 2.5 ms, 6,110 included the
[Ballz kernel](../../../web/petz/native-ballz-draw-kernel.js) loop.
The [replica](../../../web/petz/browser-ballz-pose-replica.js)
also spent 962 samples clearing the captured rectangle and checking
the destination for escaped drawing. These are worker samples. They
overlap the game's update and cannot be added to its wall time.

#### Published reference arrays in scene searches

[Reference rows](../../../web/petz/native-reference-link.js) have four
pointer fields. Publishing the vector can make the underlying byte
array the object that represents the first row. Repeated lookups of
that row can keep its four accessors when the getter, setter and
enumerability still match. The [query checks](../../../tests/petz/native-social-candidate-query.test.mjs)
replace and delete accessors and replace the heap pointer operations
on live rows.

Each timing is the median of 16 alternating batches of 160 searches
after six warm-ups. The second run reversed the starting order.
With ten nearby actors and retained capacity, batch time changed from
19.89 to 17.70 ms and 19.72 to 17.04 ms. Freeing and reallocating the
output between searches reduced the difference to 26.27 versus 25.27 ms
and 26.03 versus 24.90 ms. Thread CPU totals for the latter workload
moved in opposite directions. Each batch checked the target rings and
the stack frame count.

Two runs used the same generated Family Room household, 165 settling
updates and 20 presentation FPS. Both had a ten-pet median below
50 ms but missed the sustained rate. Neither recorded a skipped
presentation. Machine load varied, so these measurements cannot
attribute the change in room speed to reference access alone.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | CPU start / end % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 20.00 | 19.9 / 31.7 | 4 / 421 | 20.00 | 420 / 420 | 61.4 / 1392 | 2193 | 17 / 29 |
| A | 10 | 18.80 | 45.4 / 65.9 | 111 / 424 | 18.84 | 423 / 423 | 75.2 / 1812 | 2193 | 22 / 79 |
| B | 2 | 20.02 | 18.9 / 24.6 | 1 / 420 | 20.02 | 420 / 420 | 60.7 / 1364 | 2146 | 28 / 33 |
| B | 10 | 17.86 | 48.1 / 72.1 | 181 / 425 | 17.86 | 423 / 424 | 75.7 / 1916 | 2146 | 49 / 28 |

#### Social awareness and slow updates

In a separate instrumented ten-pet run, the fastest and slowest
quarters of simulation updates averaged 29.41 and 52.16 ms outside
painting. Painting averaged 15.09 and 15.19 ms. The comparison omits
updates over 180 ms. It includes the cost of instrumentation. Goal
selection, footsteps and scene queries were more frequent on slow
updates. A separate allocation sample estimated 189 MB of JavaScript
allocation across 56 updates, including objects already collected.

A [social scan](../../../web/petz/native-pet-social-awareness.js) may
read the same candidate after several callbacks. When another projection
already published the row, the scan used to redefine all four pointer
accessors every time. The private vector views now keep each descriptor
and reinstall it only when necessary on a byte array or heap record.
Foreign wrappers keep the original property definitions. The
[regression check](../../../tests/petz/native-pet-social-awareness.test.mjs)
replaces a field, deletes another and installs a pointer hook while a
hover target is linked. After the scan only the pet's hover link remains.

For 80 scans with ten candidates, the median batch changed from 51.10
to 43.50 ms, then 47.68 to 34.70 ms in reverse order. For two candidates
the medians were 13.54 versus 12.21 and 13.45 versus 12.23 ms. Scans
without a candidate query took about 3.4 ms per batch either way.
The fixture used generated actors, a fresh vector per scan, six warmup
batches and 14 measured batches per implementation. Each batch checked
event counts, reference rings, heap allocations and the native stack.
The timings isolate candidate handling and do not cover a full update.

#### Returning changed bytes from the drawing helper

The [drawing worker](../../../web/petz/browser-ballz-draw-worker.js)
compares each restored range with its shared input to locate the bytes
that must be applied to the game. It can skip 32 matching bytes at
either end. The first differing block still goes through word and byte
comparisons. The scanline prefix must always be returned in full.
[Boundary tests](../../../tests/petz/browser-ballz-draw-worker.test.mjs)
cover changes across blocks and at the first and last bytes.

In alternating batches of 470 synthetic packets, median elapsed time
fell from 49.36 to 21.91 ms for a mostly unchanged model and from
96.48 to 25.73 ms with a change near the start of the largest range.
In two separate ten-pet browser traces the median / p95 time spent
writing a worker result went from 0.140 / 0.245 to 0.075 / 0.125 ms
over 2,383 and 2,390 paired timestamps in the final 240 updates.
In a separate comparison, all 2,975 accepted draws matched ordinary
drawing, including the first for each pet and 102 with whisker jitter.
The other 126 submissions used the synchronous path.

The second timing trace measured the following costs. Each row has
its own distribution. The helpers operate concurrently with the game.

| Work | Unit | Median ms | p95 ms |
| --- | --- | ---: | ---: |
| Capture and prepare | Update | 1.67 | 2.06 |
| Send | Update | 0.57 | 0.74 |
| Check live inputs and result | Update | 3.36 | 4.40 |
| Composite | Update | 0.65 | 0.83 |
| All four stages together | Update | 6.29 | 7.66 |
| Handoff and queue | Job | 0.86 | 6.87 |
| Helper execution including result | Job | 4.76 | 6.81 |

Across the full timed interval the game reached 18.23 TPS and 18.17 FPS.
The median update took 50.1 ms and p95 was 73.3 ms. Of 282 updates,
144 exceeded 50 ms. The presenter showed 280 of 281 frames with zero
recorded skips. Native heap was 75.2 MB, Edge private memory 2,033 MB
and peak job memory 2,291 MiB. Machine CPU load was 48% before and
53% after. These timings include instrumentation.

Two standard runs with that scan used the same generated Family Room
household at 20 presentation FPS, after 165 settling updates. The
presenter reported zero skips. The publication and presentation
counters are sampled independently.

| Run | Pets | TPS | Median / p95 ms | Over 50 ms | FPS | Presented / published | Native heap / Edge private MB | Job peak MiB | Machine CPU start / end % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 | 19.98 | 22.4 / 32.6 | 3 / 423 | 20.03 | 423 / 422 | 61.3 / 1320 | 2224 | 38 / 37 |
| A | 10 | 16.37 | 54.0 / 84.5 | 262 / 423 | 16.33 | 421 / 422 | 75.6 / 1896 | 2224 | 47 / 46 |
| B | 2 | 20.02 | 19.7 / 29.3 | 2 / 420 | 19.98 | 419 / 420 | 60.8 / 1356 | 2124 | 36 / 26 |
| B | 10 | 18.18 | 47.4 / 71.0 | 161 / 421 | 18.18 | 419 / 420 | 75.6 / 1864 | 2124 | 49 / 41 |

In the second ten-pet run, median / p95 publication took 11.9 / 18.3 ms.
Work outside publication alone exceeded 50 ms on 35 updates.

#### Building play and social filters

An [adjective predicate](../../../web/petz/native-adjective-predicate.js)
stores the property, comparison operator and threshold in three
independent vectors. The field names for each vector stay fixed across
growth. Using those names directly avoids repeated hexadecimal string
construction. Counts and pointers are still read at their original
positions, including after an allocation. The [predicate checks](../../../tests/petz/native-adjective-predicate.test.mjs)
include changing each input during its own allocation callback.

Each batch built, evaluated and destroyed 560 predicates in registered
stack storage. The table gives the eighth ordered time in milliseconds
from 14 alternating batches after four warm-ups. Run B reversed the
starting order. Each batch checked the comparison result and stack depth.

| Input | A before | A after | B before | B after |
| --- | ---: | ---: | ---: | ---: |
| Three terms | 47.76 | 38.36 | 44.45 | 35.63 |
| Five terms | 62.75 | 40.27 | 53.60 | 41.50 |
| Three terms from pointers | 42.40 | 33.75 | 44.44 | 33.14 |

These timings isolate filter construction, evaluation and retirement.
They cannot establish a change in room throughput.

One standard browser run after this change coincided with high machine
load. The two-pet control measured 19.18 TPS and FPS, with 41.1 / 71.7 ms
median / p95, 96 of 421 updates over 50 ms, 420 of 420 frames presented,
61.6 MB of native heap and 1,406 MB of Edge private memory. CPU load was
75% before and 67% after. With ten pets it measured 11.51 TPS and FPS,
72.6 / 138.1 ms, 421 of 422 over 50 ms, 420 of 421 frames presented,
75.5 MB of native heap and 1,818 MB of Edge private memory. CPU load was
91% before and 88% after. Both had zero recorded skips. The job peaked
at 2,119 MiB with 4,307 MiB free at the lowest point. Even the control
missed its target, so this run cannot isolate the change in filter cost.

A second run with the same household measured 19.63 TPS and FPS with
two pets, 41.7 / 58.6 ms, 53 of 420 updates over 50 ms, 420 of 420 frames
presented, 60.7 MB of native heap and 1,364 MB of Edge private memory.
CPU load was 68% before and 42% after. Ten pets ran at 13.09 TPS and
13.06 FPS, 70.4 / 109.6 ms, 405 of 421 over 50 ms, 419 of 420 presented,
75.5 MB of native heap and 1,878 MB of Edge private memory. CPU load was
65% before and 60% after. Both recorded zero skips. The job peaked at
2,211 MiB with 5,777 MiB free at the lowest point.

#### Reading gravity during physics

The [option reader](../../../web/petz/browser-option-platform.js) converts
a string name to uppercase once per query. Physics reads gravity for moving
actors. Previously a missing setting repeated the conversion for every row.
The [live storage checks](../../../tests/petz/browser-option-platform-cache.test.mjs)
cover duplicate names, changes through an open key and the order of calls
for non-string names.

Two alternating comparisons in opposite orders used 14 batches of 3,500
native reads after four warm-ups. In a 52-row record the upper median for
a missing setting fell from 35.80 to 29.54 ms and from 43.26 to 30.66 ms.
For a match on row 42 it fell from 34.41 to 26.76 ms and from 35.48 to
26.58 ms. A match on the first of eight rows showed no consistent change.
The checks verified destination bytes, hit count, two storage reads per
lookup and no outstanding handles. These timings isolate the lookup and
do not establish a change in room throughput.

#### Sorting presentation frames

The presentation replica stores its point array directly on a constructed
frame. The [depth sort](../../../web/petz/native-ballz-draw-order.js) can
also use its direct path for these frames when the point and order spans
are valid and disjoint. The [regression checks](../../../tests/petz/native-ballz-draw-order.test.mjs)
cover replacing the arrays and overriding the point field with a getter.

Two batches from a ten-pet capture each replayed ten poses at the latest
endpoint, with 320 timed draws per sorter after warmup. The second batch
reversed the order of the comparison. Elapsed time fell from 2,256 to
1,905 ms in the first batch and from 2,034 to 1,948 ms in the second.
Both paths matched the native image. The paired draws also produced
identical pixels, masks and non-bitmap replica memory. These timings
measure replica drawing alone. They do not measure live simulation TPS.

The same two capture batches also ruled out moving the animation
state reads out of the pen's local word reader. Thread CPU went from
1,343 to 1,391 ms and from 1,396 to 1,463 ms. Grouping reads from
the line model took 1,467 versus 1,328 ms and 1,329 versus 1,201 ms.
Both trials matched the checked pixels, masks and replica state.

Changing how the heap maps unsigned pointer numbers to signed lookup
keys reduced median time for a batch of 60,000 temporary link operations
from 65.47 to 63.13 ms and 64.43 to 62.67 ms. In complete draws with
a separate replica for each implementation, flipping the high bit took
1,641 versus 1,641 ms of thread CPU and 1,513 versus 1,502 ms. Neither
the key change nor the two drawing trials were retained.

Changing private scratch frames to DataView on first reuse took
1,673 versus 1,530 ms of thread CPU and 1,655 versus 1,547 ms in the
two draw replays. Reusing cached palette word views on rows as short
as eight pixels took 1,597 versus 1,515 ms and 1,424 versus 1,547 ms.
Both experiments matched the saved pixels, masks and checked memory.
Neither gave a consistent speedup.

Moving the texture branch out of the line routine took 1,609 versus
1,594 ms and 1,549 versus 1,530 ms of thread CPU across two more
320-draw replays. Narrowing the checks on scalar reads also cost more
in both orders. Both trials preserved pixels, masks and replica memory.
Comparing the Cartesian pose four words at a time changed elapsed time
for 120,000 rotating cache hits from 287 to 278 ms in one order and
289 to 296 ms in the other. None of these changes is enabled.

#### Comparing the current and next animation frames

In a Node comparison ten script sprites each advanced 350 times per batch.
Each pair used the same inputs and compared the actor and target bytes after
the batch. The table gives the upper median of six timed batches per path,
after two warmups, in both starting orders. Each advance includes copying
the state and handling the retained list.

| Difference | Previous ms | Frame and counter first, ms |
| --- | --- | --- |
| Frame | 43.83 / 39.52 | 28.87 / 29.66 |
| Counter increment | 43.26 / 41.36 | 30.10 / 29.46 |
| Last word | 47.39 / 44.87 | 45.87 / 47.37 |
| None | 42.53 / 46.15 | 43.56 / 44.47 |

A new frame or a counter increment avoids the full comparison check.
Equal states and late differences still require it and showed mixed
results. These batches do not establish the mix in a running room.

The [record layer](../../../web/petz/native-actor-storage.js) uses a numeric
key for frequently checked ranges and checks the pointer set and DataView
once when both ranges belong to the same record. It still checks the
field names and pointer membership of both ranges. A
[regression test](../../../tests/petz/native-frame-reference-heap.test.mjs)
checks that a long range cannot reuse a short range's field names.

With the early comparison in both versions, ten script sprites each
advanced 750 times per batch. The upper median of eight timed batches
after two warmups fell from 65.0 to 59.8 ms for a counter increment
and from 64.7 to 60.8 ms in reverse order. For a changed frame the
times were 59.7 to 58.9 and 66.1 to 58.7 ms. Total thread CPU over the
four cases, including equal states and a last-word change, fell from
2,531 to 2,437 ms and 2,622 to 2,456 ms. The last-word case alone
was mixed. Each pair matched actor and target bytes. These are
animation measurements only.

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

## Container lookups and drawing costs

The [container selector](../../../web/petz/native-pet-container-selection.js)
overrides the child availability check. It now inherits the other services
from the world. Copying them evaluated unrelated properties for every
chase candidate, even in a scene with no containers.
A [selection test](../../../tests/petz/native-pet-container-selection.test.mjs)
puts an observable getter on such a property.

Three alternating pairs of 800 empty queries with 150 extra services
took 49–56 ms with a copy and 31–42 ms with inheritance. With 600 extra
services they took 139–150 and 29–33 ms. The service counts are synthetic.
These timings isolate lookup overhead.

Before that change, the same generated Family Room household produced
the following results at 20 presentation FPS after 40 settling updates.
The two-worker experiment ran outside the shipped game.

| Drawing | Pets | TPS | Median / p95 ms | Over 50 ms | Presented / published | Native heap / Edge private MB | CPU load % before / after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary | 2 | 20.06 | 27.3 / 49.2 | 7 / 160 | 160 / 160 | 60.5 / 1644 | 70 / 49 |
| Ordinary | 10 | 9.14 | 96.6 / 174.9 | 161 / 161 | 159 / 160 | 74.8 / 1874 | 50 / 44 |
| Two workers | 10 | 14.72 | 59.1 / 90.1 | 101 / 116 | 115 / 115 | 73.7 / 2066 | 78 / 88 |

The experiment installed 1,060 of 1,150 draws in the first 115 measured
updates. The game drew 37 requiring random numbers, 34 late results and
19 other ineligible draws itself. Median time per update was 2.54 ms to
prepare and submit work, 1.94 ms to validate and prepare accepted results
and 0.65 ms to install them. The median of the combined times was 5.20 ms.
Worker draw times summed to a median of 48.64 ms per update and overlap
the simulation. Elapsed time from the start of each completed job's input
preparation to completion minus its worker time had a median of 0.58 ms
and a 95th percentile of 5.60 ms across completed draws. This includes
queueing and input preparation. The game never waits for late jobs.
The difference in machine load and sample length limits comparisons.

## Dynamic leg extension

The [cat](../../../web/petz/native-cat-leg-extensions.js) and
[dog](../../../web/petz/native-dog-leg-extensions.js) pose routines use
the signed shorts behind the frozen [Cartesian rows](../../../web/petz/native-cartesian-buffers.js).
They still read the current points array at every coordinate access.
A replacement table takes the ordinary row path. A short frame fails at
the first missing point, after the same earlier writes. The
[regression tests](../../../tests/petz/native-leg-extension-records.test.mjs)
compare the access order and bytes for both paths, including a frame
whose points change during the calculation.

Two Node runs alternated the two implementations in opposite orders.
Each measured eight batches of 500 extensions per species after three
warm-up batches. Median batch time fell from 45.0–45.5 to 19.2–19.9 ms
for dogs and from 43.5–44.4 to 18.8–19.1 ms for cats. The comparison
checked 128 inputs per species, including short and changing records.

With the same generated Family Room household and a 20 FPS presentation
target, two browser runs measured the whole update after 40 settling
updates. These timings include unrelated work and varying machine load.
They cannot isolate the contribution of leg extension.

| Pets | TPS | Median / p95 ms | Over 50 ms | Presented / published | Native heap / Edge private MB | CPU load % before / after |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 20.06 | 24.9 / 39.5 | 2 / 160 | 160 / 160 | 60.4 / 1612 | 31 / 41 |
| 10 | 10.17 | 89.5 / 136.1 | 161 / 161 | 159 / 160 | 74.4 / 1845 | 70 / 21 |
| 2 | 20.02 | 21.4 / 36.7 | 2 / 163 | 163 / 163 | 60.2 / 1616 | 42 / 28 |
| 10 | 11.11 | 82.1 / 130.6 | 161 / 161 | 160 / 160 | 74.4 / 1854 | 55 / 24 |

### Checking persistent drawing copies

A separate experiment copied existing angle and texture pointer identities
after the ordinary first draw. A new private pointer rejected the job
before the replica could reuse it on another draw. The worker also tracked
which texture blocks it locked. The final unlock of a movable block can
clear the game's last error, even though the lock count returns to zero.
This matters when the next draw starts with a nonzero error code.

The experiment checked the whole private bitmap after clearing the area
sent back to the game. A pixel left outside that area rejected the result.
Of 880 draws, 790 were checked against ordinary drawing. Those matched the
live pixels, recorded bytes, scanline count, token activity, last error and
random calls. The remaining draws used the ordinary path.

In a separate timing run the two workers supplied 1,057 of 1,200 draws.
The game handled 112 late jobs and 31 draws needing random numbers.
Median capture and submission took 2.38 ms per update. Checking results
took 3.98 ms, including 2.23 ms comparing texture bytes. Installation
took 0.62 ms. The median of the combined costs was 7.01 ms. A completed
draw took the worker 5.80 ms at the median. Elapsed time from capture
through completion minus worker time was 0.47 ms at the median and
8.43 ms at p95. Ten pets reached 15.37 TPS, with 103 of 123 updates over
50 ms. The parallel path remains experimental.

A further comparison used the smaller [pose worker imports](presentation.md)
without substituting game services. It checked 806 of 880 pet draws,
including the first result accepted for each pet. All 806 matched. The
game handled 30 potential whisker jitter draws, 24 late jobs and 20 draws
during startup. The job reported a peak of 2,592 MiB, above its 2,560 MiB
limit. This comparison is not a throughput test.

In an earlier timing experiment, checking allocation lifetimes and checking
the portion of each locked texture used in drawing brought the median for
capture, checks and installation together to 5.35 ms. The game handled
potential whisker jitter itself so the worker could skip jobs that needed
random draws. Ten pets reached 15.63 TPS with 56.9 ms median and 89.7 ms
p95 updates. Of 114 updates, 97 exceeded 50 ms. The page presented all
113 frames published in the measurement window. The timing experiment
used a reduced import graph and does not establish a gain in the release.

A follow-up kept each pet's input buffer and layout on its assigned worker.
The worker reused its byte views and wrote the result into shared storage.
In a pixel comparison, all 486 accepted draws out of 530 matched, including
the first result for every pet. The ordinary path handled ten cold draws,
18 with possible whisker jitter and 16 late results.

In a separate timing sample, 731 of 830 draws with paired timing records
used worker results. Of 70 late results, 65 were for the last pet submitted.
The workers never held up a draw waiting for a result. Times below are
milliseconds. Worker time overlaps the game update.

| Stage | Median | p95 |
| --- | ---: | ---: |
| Worker drawing per pet | 6.01 | 9.56 |
| Handoff and queue per pet | 0.50 | 7.05 |
| Frame publication per update | 16.5 | 25.7 |
| Rest of the update | 44.2 | 77.1 |

Capture and submission cost 2.55 ms per update at the median, result checks
2.35 ms and installation 0.62 ms. The combined median was 5.47 ms. The run
reached 13.94 TPS with a median update of 61.6 ms and p95 of 101.3 ms.
Of 92 updates, 79 exceeded 50 ms. The game published 91 frames and
presented 90, with no skips reported. The game still needs faster work
outside publication and a smaller cost for late draws. The experiment
remains outside the release.

### Earlier handoff and checking the complete bitmap

In a separate two-worker trial the simulation sent a proposed drawing
rectangle after applying frame constraints, before handling foot contact.
It compared the actual draw inputs again at publication. Jobs requiring
random whisker movement stayed on the game thread. A worker cleared each
returned region and checked every byte of its private bitmap for writes
outside that region. A SIMD scan caught 22,673 individual byte changes in
isolation. Its median time including clearing fell from 1.19 to 0.65 ms
per draw in separate browser samples.

The first policy gave one pet a second worker copy. The second policy
moved that spare copy to a pet with frequent late results and also cached
the most recent locked texture view within each job. Separate comparisons
against ordinary drawing matched 563 of 563 and 1,039 of 1,039 accepted
draws respectively, including the first accepted draw for each pet. The
game drew the other 47 and 81 itself. The comparisons checked pixels,
memory changes, pointer activity and random calls.

| Ten pets, 20 presentation FPS | Fixed spare | Movable spare |
| --- | ---: | ---: |
| TPS | 15.85 | 15.03 |
| Median / p95 update, ms | 56.9 / 85.5 | 58.2 / 90.5 |
| Updates over 50 ms | 89 / 110 | 109 / 129 |
| Presented / published / skipped | 108 / 109 / 0 | 127 / 128 / 0 |
| Native heap / Edge private, MB | 74.0 / 2,047 | 75.1 / 2,127 |
| Job peak, MiB | 2,276 | 2,360 |
| Machine CPU before / after | 36 / 75% | 44 / 51% |

For the movable spare, the game spent a median 2.28 ms per update
capturing and sending work, 2.31 ms checking results and 0.62 ms
applying them. Median total cost was 5.23 ms. A worker took 4.93 ms
per accepted draw plus 0.38 ms for handoff and queueing at the median,
7.70 and 6.58 ms respectively at p95. These intervals overlap simulation.

The timing reset the update index after settling. Matching indices
0 through 128 of the timed pass to the audit gives 1,290 draws.
The game used 1,184 results. Of the rest, 61 arrived late, 43 could
require randomness and two had changed inputs. All ten results were
used on 44 updates.

The 36 updates that already exceeded 50 ms outside publication rule out
meeting the budget in this run by improving job dispatch alone. The
experiment remains outside the release.

### Indexed sprite views

The [sprite decoder](../../../web/petz/native-texture-sprite-pixels-kernel.js)
now checks the private byte views for indexed literal runs once after
reloading the palette, descriptor and source. It reuses the three
[views](../../../web/petz/native-palette-spans.js) until the draw ends.
Every run still checks its own bounds. Transparent indices leave the
destination alone and a short final run still writes its valid prefix.
The [two-draw check](../../../tests/petz/native-texture-sprite-pixels-kernel.test.mjs)
changes the palette between draws and compares the bytes with the checked
decoder. A frame with 130 opaque literals checked the palette view twice
instead of 130 times.

Two Node comparisons alternated the two paths, reversing the starting
order in the second comparison. Each batch drew 220 frames of 130 runs
after four warm-up batches. For mixed 32-index literals in mode 1,
the upper median of ten batches fell from 19.21 to 7.48 ms and from
26.21 to 11.89 ms. In mode 4 with transparent gaps, it fell from
18.14 to 7.11 ms and from 19.65 to 7.77 ms. The destination bytes
matched after every batch.

An isolated Family Room check alternated old, new, new, old on
successive updates, using the same household in one browser. The median
time in indexed sprite draws fell from 0.53 to 0.35 ms for two pets
(81 updates per path) and from 0.54 to 0.35 ms for ten (80 per path).
At ten pets, p95 fell from 0.83 to 0.52 ms. Both paths had a median of
14 indexed draws per update. These measured mode 1. The room did not
exercise mode 4. The total update time includes different simulation
work on successive ticks, so this comparison measures the decoder
saving only.

## Footprint and BallState trials

Deferring the blend array for built-in footprints cut thread time for 576
constructions from 579 to 516 ms and from 562 to 516 ms. Checking pointer
bits in groups of four words during BallState advancement cut the time for
192,000 advances from 1,982 to 1,798 ms and from 2,063 to 1,782 ms.

In the Family Room these isolated savings did not carry over reliably.
The same generated household ran at 20 presentation FPS with 40 settling
updates and 180 requested updates per sample.

| Storage paths | Ten-pet runs | Median update time per run |
| --- | ---: | ---: |
| Original paths | 2 | 76.0–81.7 ms |
| Deferred footprint only | 2 | 75.7–93.6 ms |
| Grouped pointer checks only | 1 | 82.3 ms |
| Both changes | 5 | 88.2–98.0 ms |

The two original-path controls with two pets reached 20.04 and 19.99 TPS.
Machine load varied, so the samples cannot identify why the combination
was slower. Neither change is retained.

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
