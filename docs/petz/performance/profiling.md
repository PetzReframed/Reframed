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

## Crowded-room plan

The original timer gives the game 50 ms to finish an update at normal speed.
Measure sustained progress at 20 ticks per second (TPS), the share of updates
over 50 ms, median and 95th percentile update time, visible frame gaps and
memory. Count ticks independently of presentation FPS. Keep input live, all
simulation steps and every update's picture. An isolated routine timing is
evidence about that routine only.

1. **Establish the baseline.** Use the [populated-room check](../../../tests/petz/check_browser_many_pets.py)
   with a fresh household in a separate profile. Compare the same household,
   runtime, viewport, room, pet count and presentation settings on both builds.
   Start with two and ten pets in the Family Room at 20 FPS. Profile separately
   from timing. Repeat in reverse order to expose machine load and warm-up effects.
   Then test rain, a restored room and 60 FPS. Increase the count only within the
   machine budget. For a comparison with installed Petz 4 and 5, match the room,
   species, number out, screen area and effects within each game's limits. Record
   observed tick intervals separately from the original timer setting. A comparison
   of two port builds cannot establish parity with either original.
2. **Reduce drawing cost.** Follow the [pet draw profile](#where-a-busy-updates-time-goes)
   into lines, circles, textures and pose setup. Remove repeated reads and allocation
   inside a single draw first. For a [flat renderer](#a-flat-renderer-for-pet-drawing),
   start with opaque independent spans. Compare pixels, clipping, dirty regions,
   draw flags, texture writes, callbacks and random state against the current path
   before expanding to other modes.
3. **Reduce behaviour cost.** Measure normal social queries and bursts of goal
   selection separately. Reuse data only while the underlying state cannot change.
   Verify candidate order, eligibility, callback order, random draws, selected
   actions and the following tick. Keep the original frequency of all decisions.
4. **Test an additional core.** Measure dispatch, copying, completion and composition
   together. Start with one helper and a bounded batch of immutable drawing data.
   Keep simulation mutations, random draws and ordered composition on the game
   thread. Reject work that depends on earlier pixels or reads live objects. Test
   overlaps, late results, worker failure and room changes against the synchronous
   path. Retain the synchronous path unless total update time improves without
   increasing input latency or causing stalls. See [helper threads](helper-thread-drawing.md).

For each step, keep focused correctness tests and compare unprofiled room runs.
Report the slow cases and variation between runs. A change that only raises
display FPS or CPU use has not demonstrated improved simulation throughput.

### Ten pets in the Family Room

The populated-room check ran the source build in a fresh Edge profile, with the
game in a worker at 20 presentation FPS. Two runs used the same generated
household. The browser job had a 25% CPU cap and other machine load varied.
These numbers describe the bottlenecks under load. They cannot predict the
speed of a packaged build or establish a comparison with the original games.

| Pets | Updates | TPS | Median ms | p95 ms | Over 50 ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 123 | 19.74 | 29.3 | 49.8 | 6 |
| 10 | 123 | 8.92 | 107.2 | 147.3 | 123 |
| 2 | 182 | 18.06 | 44.6 | 78.2 | 69 |
| 10 | 182 | 8.13 | 106.4 | 212.7 | 182 |

In the second run, `updateBudget` measures synchronous frame publication inside
each update and subtracts its duration from that same update. At ten pets the
median was 52.2 ms in publication and 51.9 ms outside it. Publication alone
exceeded 50 ms on 110 updates and the remainder on 96. The two medians describe
different distributions. Time outside publication includes simulation, other
update work and any waits. Moving all drawing off the critical path would still
leave over half the measured updates late if that other work stayed the same.

A separate ten-pet worker profile contained 8,846 samples. Pet drawing appeared
on 40.3% of sampled stacks and pet updates on 38.8%. Record and memory access
accounted for 26.5% of samples at the leaf across both paths and elsewhere.
These costs overlap. Use the following experiments in order.

1. **Batch pet drawing.** The [Ballz kernel](../../../web/petz/native-ballz-draw-kernel.js)
   accounted for 23.8% of samples at the leaf. Test a contiguous batch of ball and
   line inputs per pet against the existing kernel. Measure preparation and raster
   time together. Keep texture and model data resident, refreshing them on change.
   Compare the first draw, a changed pose and a changed texture before timing
   repeated poses.
2. **Reduce pose work in the simulation.** Frame updates appeared under pet
   updates on 17.4% of stacks, compared with 6.4% for social awareness. Instrument
   [frame geometry](../../../web/petz/native-heap-frame-geometry.js) for pose
   cache hits, rebuilds and bounds reads. Test direct access to validated point
   buffers within a single constraint pass. Recheck after callbacks. Compare
   final points, collision bounds, footstep events and next-tick state.
3. **Try one drawing helper with the same batches.** Send changed inputs and
   return reusable buffers. The [whole-pet experiment](helper-thread-drawing.md#sending-whole-pets-to-a-drawing-worker)
   copied about 6 MB of inputs for ten pets and initially matched only five.
   Include capture, synchronization and ordered composition in the cost.
   Reject a fast replay if the first frame differs, overlapping sprites change
   or live room updates slow down.

A working budget for the next comparison is 20 ms in publication, 25 ms outside
and 5 ms spare. Check the combined update distribution and sustained TPS on a
quiet machine before drawing conclusions from the individual timings.

#### Live comparisons in both orders

The [pointer-array change](native-records.md) and the
[scene query change](update-cost-scenes-and-weather.md#collecting-pets-in-crowded-rooms)
were tested together. The latter requires at least twelve results. Neither
experimental renderer was active. The same generated household ran in
separate browser profiles with 40 settling updates.

| Build | Pets | TPS | Median / p95 ms | Over 50 ms | Presented / published | Native heap MB | Edge private MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 2 | 19.56 | 40.4 / 68.5 | 26 / 110 | 109 / 110 | 60.4 | 1742 |
| Changed | 2 | 20.29 | 26.0 / 43.6 | 2 / 106 | 105 / 106 | 60.4 | 1759 |
| Baseline | 10 | 7.70 | 116.9 / 203.2 | 107 / 107 | 105 / 106 | 74.7 | 1937 |
| Changed | 10 | 9.45 | 96.7 / 159.3 | 108 / 108 | 106 / 107 | 74.1 | 1913 |

The second comparison ran the changed game first.

| Build | Pets | TPS | Median / p95 ms | Over 50 ms | Presented / published | Native heap MB | Edge private MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Changed | 2 | 19.88 | 29.0 / 55.3 | 6 / 106 | 105 / 106 | 60.2 | 1726 |
| Baseline | 2 | 19.92 | 33.6 / 60.4 | 11 / 107 | 107 / 107 | 60.3 | 1748 |
| Changed | 10 | 9.18 | 107.3 / 146.7 | 108 / 108 | 107 / 107 | 74.6 | 1967 |
| Baseline | 10 | 7.84 | 124.0 / 174.5 | 106 / 106 | 105 / 105 | 75.2 | 1995 |

The presenter recorded zero skips. Publication and display counters are
sampled with frames in flight. Machine load samples ranged from 29% to 78%.
Both orders favored the change at ten pets. Load and live pet actions varied,
so the size of the gain is uncertain. All 216 ten-pet updates in the changed
build ran late. Reaching 50 ms still requires saving about 47 to 57 ms on
a typical update, with more savings needed on the slowest updates.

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
one after another. Offloading rasterization or whole-pet drawing to helper threads and tuning the surrounding update
work are recorded on two separate pages:

- [Helper-thread pet drawing](helper-thread-drawing.md): span splitting, whole-pet transfers, persistent drawing
  replicas, shared bitmaps, texture handles and early Family Room runs.
- [Crowded-room update-cost experiments](crowded-room-experiments.md): footstep spikes, actor registry reads,
  animation-state resets, scene searches, goal selection and WebAssembly span batching trials.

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
