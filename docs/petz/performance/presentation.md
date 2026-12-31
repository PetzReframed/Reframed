# Simulation rate and smooth presentation

[Documentation](../../README.md) | [Performance](README.md)

Game logic runs at the original update rate of one update per 50 ms; presentation is made smoother on top of it and
never delays input. This page describes the timer and its pacing, why frame publication stays inside the update,
the frame presenter, the two levels of in-between frames (translation and pose), game speed, and the smaller
savings in the presenters, the pose worker and the motion capture. The pose drawing worker is described in
[worker runtime](../engine/worker-runtime.md#pose-drawing-worker); what is verified is in
[presentation checks](../testing/presentation.md).

## Simulation cadence and 60 FPS presentation

The original drives the world with `SetTimer(hwnd, 1003, 50, NULL)` from startup `40229d` and the alternate loop
`402e70`. Each `WM_TIMER` 1003 dispatch (`404310..404443`) runs exactly one world update, including frame
publication. That is 20 updates per second, with no elapsed-time catch-up; fast mode posts one additional message
only to an empty queue. The port keeps one update per 50 ms timer message: `native-shell-timer.js` requests the
same timer, and the native blit calls `putImageData` on the game-owned backing canvas inside the update; the
[frame presenter](#frame-presenter) shows it at the next animation frame.

The port's 50 ms timer is periodic like a USER timer (`periodic` in `browser-message-platform.js`). Its expiries
follow a fixed schedule from SetTimer. win32k reloads the countdown when the timer expires, not when `WM_TIMER` is
retrieved, and keeps at most one timer message ready. A late delivery therefore does not delay later expiries.
Expiries missed during a stall, such as a dialog, a hidden tab or a long update, collapse into one message, so the
world never fast-forwards. `Petz 5.exe` imports SetTimer but not timeBeginPeriod or timeSetEvent. On the main
thread an update does not start while the previous update's frame is still unshown. It waits for the presenter's
next animation frame, except on a hidden page, so every published frame is presented. Zero-delay wakes use a
`MessageChannel` task, which avoids the 4 ms clamp on nested `setTimeout`.

The 60 FPS requirement is a presentation target, not a simulation rate. Game logic stays at one update per 50 ms.
The screen should be presented at display rate (about 16.7 ms per frame) without stalls, and any intermediate
frames must be presentation-only. Two conditions follow:

1. **No stalls.** Either update plus drawing fits well inside 16.7 ms on the main thread (about five times faster
   than the 81 ms browser median of the
   [bounded start-up profile](profiling.md#the-bounded-start-up-profile-and-what-it-changed)), or the world and
   its native drawing run off the main thread and the main thread only presents. With a worker a tick needs only
   50 ms to hold 20 Hz. When an update takes longer than that, the world advances below 20 Hz in wall-clock time;
   outcomes are unchanged because the simulation is tick-driven, but the game runs slow.
2. **Smooth intermediate frames.** Interpolation between published frames, as described in
   [in-between frames](#in-between-frames).

### The steps toward the target

The [crowded-room plan](profiling.md#crowded-room-plan) extends this work to sustained updates
with several pets, including the order in which to test drawing on additional cores.

Behaviour-preserving local changes can remove perhaps 10 to 30% of an update; they cannot close a fivefold gap.
The structural steps, in order of effect, with what each gave:

1. **Worker simulation.** The default runtime ([worker runtime](../engine/worker-runtime.md#worker-runtime)).
   Main-thread presentation does not stall, and the tick budget for holding 20 Hz is 50 ms.
2. **Per-layout record accessors.** The generic Proxy records are replaced by accessor objects generated once per
   layout. They keep the live lifetime check, pointer slots and width rules, and are verified by differential tests
   against the Proxy path ([native record accessors](native-records.md#native-record-accessors)). The update cost
   fell by about 10 to 15% in Node.
3. **Ballz rasterization.** Typed-array inner loops for line pens and circles, preserving native pixel-write order,
   verified by pixel hashes ([measurements](#ballz-rasterization-measurements)). Ballz drawing fell about 23%
   relative to the rest of the update in Node, with no measurable browser frame-time change. The span writers in
   `native-palette-spans.js` are also the places where owner tags per pixel would be written.
4. **Presentation interpolation** ([in-between frames](#in-between-frames)).
5. **Accessor chain, shared Fudger aliases, direct scene slots and cheaper ID passes.** About 6 to 13% per update
   and the first update from 10.3 to 4.6 s, with identical frames
   ([details](update-cost-records-and-memory.md#accessor-chain-shared-aliases-scene-slots-and-id-passes)). Browser
   updates with two pets were then still three to four times over budget.
6. **Ballz drawing spans.** Circles, circle textures, surface lines and Ballz line pens validate their storage once
   per call and then work on its bytes, falling back to the checked code. The Node update is 11% cheaper with
   identical frames, and the native pet draw is 22% cheaper ([details](ballz-drawing.md#ballz-drawing-spans)).
7. **Raw pose paths.** Validated raw-byte paths in pose geometry (frame sizing, bounds, frame pose, raw difference
   and blend frames), one reused BallState projection per actor, and cheaper Fudger construction and Alpo ID
   snapshots: about 18% less CPU per update in Node, 8 to 10% in the browser bench and 15 to 20% off the first
   update, with identical frames
   ([details](update-cost-records-and-memory.md#raw-pose-paths-ballstate-reuse-fudger-stores-and-id-snapshots)). Pose
   geometry was then no longer a major cost; Ballz drawing (frame publication) was about 60% of a Node update.
8. **Draw order, projection byte access and stack words.** A validated raw path for the Ballz draw order,
   projection byte access that keeps a fixed owner, and span reads for stack words and rectangle history: about 6
   to 8% off real-page updates under load, with identical frames
   ([details](update-cost-records-and-memory.md#draw-order-projection-byte-access-and-stack-words)).
9. **Record state lookup and lifetime flag.** Record field accessors find their state with one symbol lookup, and
   record fields and draw spans over heap base allocations check a lifetime flag instead of calling the pure access
   closure. Real-page updates took about 6% less, with identical frames
   ([details](update-cost-records-and-memory.md#record-state-lookup-lifetime-flag-and-xmemory-scalars)). The
   pointer-slot lookup is about 3 ns in the page's engine and was left alone.
10. **Automatic-frame registration.** Registration keeps each buffer's allocation list in a private field on the
    buffer: about 0.2 to 0.7 ms less registration time per update, with identical frames
    ([details](update-cost-records-and-memory.md#automatic-frame-registration-on-the-buffer)). A string-named record
    state property halved field reads over many shapes in a microbenchmark but did not move the page's field
    getter, and was not kept.
11. **Ballz drawing kernel.** The ball loop of the Ballz drawing coordinator and its pen, paint, line, circle,
    raster and texture-lock routines run over storage views made once per pet draw, falling back to the checked
    modules; frames are identical. The native pet draw *d* fell from about 11 to about 6 ms on the page and updates
    are about 10 to 20% shorter ([details](ballz-drawing.md#ballz-drawing-kernel)).
12. **Frame publication kernels.** Texture sprite runs over typed arrays (frames of 256 encoded bytes or more),
    word-wide display copies and kept filmstrip frame names; frames are identical. Sprite blits fell by about a
    third and Case drawing by about a quarter of their page share, about 1.5 to 2% of an update. A region-add
    kernel gave no page gain and was removed. Footprints, pose geometry, Alpo physics and script pops are not bound
    by record reads, so the pattern was not applied there
    ([details](ballz-drawing.md#frame-publication-kernels)).

Through step 12 updates with two pets still took more than 50 ms, and pose frames did not activate. The later
update-cost pages of this folder describe what brought the update under the interval.

### Natural world update profile

A Node CPU sample of the natural-mating observation (test male and female cats, 600 ordinary updates), restricted
to world-update stacks and taken before steps 2 and 3 above, attributes:

- 52% to frame publication, of which Ballz pet drawing is 44% (line pens 17%, circles 14%);
- 35% to the simulation (scene dispatch, pet update and state machines);
- 10.6% to garbage collection.

By file, `native-runtime-memory.js` has 21.7% self time (`bytes`, `resolvePointer`, `register`, `word`, `locate`)
and `native-actor-storage.js` 18.3%; the Proxy record `get`/`set` traps are 18.4% inclusive. Per-call record
projection (`createNativeHeapRecordViews`, `register`, `bindView`) costs about 5.4%, mostly on fresh automatic
stack storage supplied by the host for each call. Other `createNativeX(world)` factory construction costs about 1%.
No single function exceeds 7% self time, so the cost is spread across the Proxy record and heap-token abstraction
rather than one loop.

**One DataView per byte view.** Draw-path scalar helpers built a new `DataView` for every read.
`nativeByteDataView(bytes)` returns one view per fixed-length byte view for the Ballz drawing, pen, line, paint,
surface-line, scanline and filled, thin and thick circle helpers. Each read still obtains its bytes through the
checked access, so ownership and freed-allocation failures are unchanged; no field value is cached. Goal and plan
frequencies of the observation are identical with and without it. In alternating 300-update runs, median process
CPU time per update was 437 and 406 ms without it and 390 and 406 ms with it (means 471 against 451 ms). The
change is about 4% and within the noise of the loaded machine: a small gain.

### Ballz rasterization measurements

Step 3 above is described in [typed-array Ballz rasterization](../engine/rendering.md#typed-array-ballz-rasterization).
The comparison used two copies of one tree that differed only in the changed drawing files. The machine ran other
work throughout, so all timings are noisy.

**Node observation**: test male and female cats, 600 updates, CPU profiler on, samples under the world update.

| | before | after |
|---|---|---|
| Ballz drawing, share of update | 50.2% | 43.7% |
| Line pens, share of update | 18.3% | 15.2% |
| Surface line, share of update | 14.2% | 10.8% |
| Circles, share of update | 16.8% | 17.2% |
| Pixel span writers, share of update | (inline) | 0.1% |
| Median CPU per update | 625 ms | 626 ms |
| p95 CPU per update | 1,093 ms | 1,094 ms |

The rest of the update did not change. Measured against it, Ballz drawing became about 23% cheaper (its sampled
time fell from 1.01 to 0.78 times the rest of the update), line pens about 27% and circles about 9%. Whole-update
medians and p95 were unchanged. The unchanged code also ran about 14% slower in the later run, which hides the
gain. All 600 per-update frame hashes and the goal and plan frequency line are identical.

**Browser comparison**: four-arm runs of an untracked comparison runner that serves the former drawing files in
the "before" arms. Each arm has 100 warm updates after 20
warm-up updates. In both runs every frame's pixels, random trace and owner invariants match across arms.

| | before arms | after arms |
|---|---|---|
| Run 1, median | 93.0 / 88.3 ms | 94.1 / 80.1 ms |
| Run 1, p95 | 140 / 123 ms | 136 / 111 ms |
| Run 2, median | 86.7 / 87.6 ms | 92.6 / 95.2 ms |
| Run 2, p95 | 113 / 124 ms | 132 / 138 ms |
| Surface line, share of update | 7.8 to 8.2% | 5.9 to 6.8% |

In this one-pet workload, Ballz drawing is only about 30% of the update. The whole-update difference is within
run-to-run noise, so no browser frame-time gain is claimed. The virtual-time start-up gate gives final display hash
1837185183 in an after/before/after sequence on one tree.

After this change the rasterizer loops themselves were no longer a measurable cost. What remained in Ballz drawing
was per-primitive overhead in the record and memory layer:

- checked `bytes` access for each scalar read (pen, coordinator and line setup), pointer reads and writes, and
  Proxy `get`/`set`;
- stack-frame registration and fresh record projections on each primitive's automatic storage;
- texture lock and unlock through `native-texture-images.js`, about 13% of Ballz drawing in Node.

The per-layout record accessors (step 2) address the first two, and the later
[Ballz drawing](ballz-drawing.md) changes the rest. Outside Ballz, frame publication was small in the Family Room
observation: Case drawing about 4% of the update, texture-sprite blits 2% and surface blits under 1%. Weather is
not active in this observation.

## Between updates: the refresh checkpoint and the wake-up

Between updates, the refresh checkpoint took about 25 ms after every message. It was the largest cost outside the
update. An option-record cache cut it to about 6 to 13 ms, and it runs only when the next message is not due
within its last measured cost, or after 1 s without one (the later changes are in
[the refresh checkpoint](update-cost-case.md#the-refresh-checkpoint)). A probe on the page with the saved test
cats confirmed that capture writes no game state: 98 captures between real updates left every actor allocation,
both PetzInfo blocks and the Shell unchanged, and drew no random numbers.

With the periodic timer and the uncapped zero-delay wakes, the time between the end of one update and the start of
the next fell from about 28 ms to 1 to 3.5 ms. A bounded catch-up was tried first and replaced by the periodic
schedule, which is the original's. When an update fits in 50 ms the game holds 20 updates per second; one lightly
loaded run reached 19.6.

### The canvas read for in-between frames

After every publication the frame producer reads the changed part of the worker's canvas back
(`getImageData` in [`browser-frame-producer.js`](../../../web/petz/browser-frame-producer.js)) as the base that the
in-between frames are composed over. The browser kept that canvas on the graphics card, so each read was a
transfer back to memory on the game's thread, between two updates. When an update already takes longer than 50 ms
this delays the next one directly.

The [worker canvas](../../../web/petz/browser-worker-canvas.js) now creates its 2D context with
`willReadFrequently`, which keeps the canvas in memory and makes the read a copy. Nothing the game computes or draws
changes. The display writes into that canvas become synchronous copies inside the update, which is the cost paid
for it.

Worker profiles of the production page in headless Edge at 60 FPS presentation, 200 updates each, one run per
row, on a machine with other load. The simulations of two runs differ, so the comparable figures are the read
itself and the gap between the median update and the median interval between update starts:

| Workload | Read, before | Read, after | Gap, before | Gap, after | Display writes in the update, after |
| --- | --- | --- | --- | --- | --- |
| Ten pets, Family Room | 5.3 ms per update | below the profile's top entries | 8.3 ms | 3.6 ms | not separated |
| Four pets, Back Yard, forced rain | 10.5 ms per update | 1.3 ms per update | 16.4 ms | 4.5 ms | 0.8 ms per update |

With two pets in the Family Room the game held 20 updates a second before and after (median update 24.2 and
23.9 ms) and the page showed 60 and 64 new frames a second. The page thread's cost of presenting a bitmap that now
comes from memory was not profiled. The pacing of visible frames stayed the same in all three workloads (median
frame time 27 to 28 ms with ten pets and in rain, 16.7 ms with two pets).
`tests/petz/browser-worker-canvas.test.mjs` checks that the context is created with the option and keeps the
caller's own options.

For recordable worker display canvases whose changes are `putImageData` writes and size resets,
[browser-worker-canvas.js](../../../web/petz/browser-worker-canvas.js) also maintains a shadow RGBA buffer and serves
`readRgba` directly to [browser-frame-producer.js](../../../web/petz/browser-frame-producer.js) for both motion
patches and pose readbacks, avoiding `OffscreenCanvas.getImageData` readbacks altogether while valid. On the write
side, [browser-surface-platform.js](../../../web/petz/browser-surface-platform.js) wraps converted WASM RGBA slices
directly for worker `putImageData` uploads without allocating a separate `createImageData` buffer per dirty
rectangle ([perf-phase5-weather-and-publication.test.mjs](../../../tests/petz/perf-phase5-weather-and-publication.test.mjs)).

### Frames sent as their writes

In the worker runtime a frame travelled to the page as a snapshot of the game's whole display canvas
(`createImageBitmap`). The browser shares the canvas's pixels with such a snapshot, so the first write of the next
update copied the whole canvas inside the update: 5.9 MB in a wide room and 3.1 MB in an ordinary one, whatever the
size of the writes. With eight pets in the Family Room an update makes about five display writes of about 158,000
pixels together, a fifth of an ordinary screen.

A frame now travels as the pixels the game wrote since the frame before
([`browser-frame-writes.js`](../../../web/petz/browser-frame-writes.js)). The worker canvas records each
`putImageData` call as a copy of its pixels, the frame carries those copies, and the page repeats the writes on a
canvas of its own that the frame presenter then shows as it showed the bitmap. The page's canvas equals the worker's
while every change of the worker canvas is a recorded write. The next frame is a snapshot again after a drawing call
that is not `putImageData`, a new canvas size, an image that cannot be repeated as it is, and while an earlier
snapshot is still on its way. The first frame of a window is always a snapshot. Only a canvas whose context is the
browser's own takes part, and the main-thread runtime and canvases inserted in the page keep their snapshots. Nothing
the game computes or draws changes.

Writes pay only while an update writes a small part of the canvas. The worker copies the writes and the page repeats
them, where a snapshot costs the worker one copy of the canvas. Rain and snow rewrite most of the screen in every
update. A frame whose writes pass half the canvas's bytes therefore ends the record: from that frame on each frame is
a snapshot that the page shows from its bitmap, exactly as before this transport, and the writes are counted but not
copied. After twenty frames in a row under that bound (one second of updates) the next frame is a snapshot the page
keeps, and the frames after it travel as writes again. The second lets a room that is busy now and then stay on one
path instead of paying a kept snapshot each time.

What it costs and saves:

| Measure | Snapshot of the canvas | Writes |
| --- | --- | --- |
| Five writes of 158,000 pixels into a 1920 by 768 canvas, headless Chromium without a GPU | 1.1 ms | 0.2 ms |
| The same into a 1024 by 768 canvas | 0.6 ms | 0.1 ms |
| `putImageData` and the copy of the writes in a hosted worker profile, eight pets, Family Room, 60 FPS | 456 ms of 6.1 s (7.4%) | 65 ms of 6.0 s (1.1%): 13 ms and 52 ms |
| The same in a local worker profile | not measured | about 0.3 ms per update |

The hosted figures are the two revisions in one run of the room measurement workflow, on one runner with one
household. The whole-update medians of that run do not resolve the change: with eight pets the worker lanes gave
45.1 to 52.0, 48.6 to 46.7 and 49.5 to 46.0 ms, and the main-thread lanes, whose code did not change, moved as much
(38.7 to 50.7 ms in one).

Back Yard rain was measured the same way before the half-canvas rule existed, so every rain frame travelled as its
writes. The worker profile with eight pets shows no saving: `putImageData` was 164 ms of 8.7 s with snapshots, and
with writes it was 36 ms beside 131 ms for the copy of the writes, of 9.4 s. All nine worker lanes of that run had
longer update medians with writes, by 3 to 13 ms, while the main-thread lanes moved both ways. In the profiled lane
the difference lies in pet logic and motion capture, which differ between any two runs. For the other lanes the cause
is not established. The page repeats almost a whole screen of writes for every rain frame, on a runner with four
processors. The half-canvas rule answers this without deciding it: a rain frame now takes the path it took before.
In a local profile of Back Yard rain with four pets the copy of the writes is absent and `putImageData` is 111 ms of
10.8 s. In one of the Family Room with eight pets `putImageData` is 9 ms and the copy 18 ms of 9.2 s.

A second hosted run of Back Yard rain compared the same base with the rule. The copy of the writes is absent from
the worker profile with eight pets, and `putImageData` is 170 ms where the base has 181 ms. The worker lanes no
longer move one way: the update median fell in six of them (by 1 to 11 ms) and rose in two (by 2 and 3 ms), as the
main-thread lanes do between two runs of the same code.

Three more hosted runs of the Family Room measured the release build, the bundled modules a player loads. Their
base is a revision without this transport, which also lacks the rule of
[Frames that come late](#frames-that-come-late) and the heap's token table, so the lanes compare all of that
together. In the worker profile with eight pets `putImageData` fell from 381 ms to 3 ms beside 18 ms for the copy of
the writes, of 5.8 s, in the first run. In the second it fell from 423 ms of 6.4 s to 21 ms beside 38 ms of 6.0 s,
and in the third from 441 ms of 6.3 s to 16 ms beside 40 ms of 6.1 s. With 60 FPS selected the worker runtime showed
more new pictures a second in all nine pairs:

| Pets | First run | Second run | Third run |
| --- | --- | --- | --- |
| 2 | 54.5 to 56.7 | 54.8 to 56.4 | 53.8 to 56.4 |
| 4 | 53.7 to 55.9 | 53.8 to 56.1 | 55.3 to 58.1 |
| 8 | 54.0 to 54.6 | 51.8 to 55.9 | 48.9 to 53.2 |

At 60 FPS the worker's update median fell in seven of the nine pairs (by 1.3 to 4.4 ms), stayed in one and rose by
0.1 ms in one. At 20 and 40 FPS the medians do not rank the revisions: they rose in eleven of the eighteen pairs (by
0.1 to 4.4 ms) and fell in seven (by 0.2 to 7.6 ms), and one lane of the unchanged base gave 40.4, 46.9 and 47.6 ms
in the three runs. The main-thread lanes swapped direction between runs: with eight pets at 60 FPS they showed 25.4
to 18.2 pictures a second in the first, 17.1 to 19.7 in the second and 21.0 to 19.1 in the third. The main-thread
profile's time in the actors' storage module, which the two revisions share unchanged, moved with them in the first
two runs: 674 to 958 ms, then 917 to 578 ms.

Two hosted fixed replays in the release build (one recorded session of two pets, each build measured twice in the
order first, second, second, first) do not rank the builds either. The mean update of the two builds differed by 0.9
to 2.1 ms, and the two measurements of one build differed by 0.1 to 5.2 ms.

The page now copies its canvas once more for each frame, on the page thread, which the worker runtime leaves mostly
idle. That cost was not measured, and neither was the page with a GPU.

`tests/petz/browser-frame-writes.test.mjs` checks the copy of a write against `putImageData`'s own cutting rule, the
rules above for when a frame is a snapshot and of which kind, that a page canvas equals the worker canvas over sixty
frames that leave the writes path and return to it, and the worker presenter with a canvas whose writes are the
browser's own. In the browser, with the game paused, the visible canvas equalled the game's display canvas in sixteen
comparisons with four and eight pets out at 60 FPS (the comparison of `tests/petz/check_browser_gpu_drawing.py`, made
by hand inside the many-pets measurement). Those comparisons were made before the half-canvas rule. The return from
snapshots to writes has been checked only in the Node test, not in a browser.

## Why frame publication stays inside the update

Frame publication cannot be skipped when an update is late, or moved to another thread:

- **BallState advance:** XStage::Draw (`48f780`) calls each sprite's `+0x50`, ScriptSprite::SetClean (`47e770`).
  That advances the BallState through AdvanceToNextBallState (`47e700`: `+3084`/`+31b8`, `+2d48`, `+31bc`).
- **Dirty regions:** XSprite::SetClean (`48d000`) retires the dirty regions that the next update's dirty test
  reads.
- **Random draws:** DisplayBallzFrame (`459140`) draws CRT random numbers through XDrawWhiskerLine (`467e50`, every
  sixth `+31bc`) and Vertex4List::CalcOffsetTable (`4681b0`).
- **Texture state:** it also advances texture state that later frames show.
- **One thread:** another thread would need a consistent copy of a heap that is a single-threaded object graph.

Only the display copy (`43e970`, about 1.5 ms) is free of side effects. In worker mode the page thread presents
frames (4 to 8.5 ms of page-thread time per update). When this was measured pixel loops were about
10% of drawing and the update was about 21 to 29 ms of drawing plus 26 to 37 ms of the rest; the pixel loops that
later went to WebAssembly are in [WebAssembly pixel kernels](wasm-kernels.md).

## Frame publication: where its time went and the draw-path changes

A worker CPU profile of the saved test male and female cats in the Family Room ranked frame
publication, as inclusive shares of its samples:

| Block | Share |
|---|---|
| Ballz kernel loop (circles 16.8, lines 15.0, pen 6.7, paint 5.3) | 48.0% |
| Case drawing | 12.1% |
| Display `stretchBlt` (2.25% remote canvas-size reads) | 6.7% |
| Banner and Case text (`drawTextA` 4.2% self) | 5.7% |
| Alpo toy drawing | 5.6% |
| Region add | 5.4% |
| AdvanceToNextBallState (SetClean) | 4.7% |
| `afterDrawRegions` | 2.5% |

Changes, each with a differential or accounting test
([draw path checks](../testing/performance-update-passes.md#draw-path-eighth-pass-checks)):

- **Worker canvas proxy target:** the proxy's target is a local object. V8's proxy invariant check had read the
  remote mirror's property descriptor, a synchronous page call on every blit and every `getDeviceCaps`.
- **Owned-pixel text drawing:** when the target exposes its owned pixel bytes (`raw`), `drawTextA` reads and writes
  them directly through per-glyph rows of transfer-table offsets. Lookups and stored values are unchanged; other
  targets keep the checked path.
- **Sprite run kernel:** an in-bounds palette pixel is three direct stores. Partial or out-of-range cases fall back
  to the checked path, so a failure leaves the same store prefix.
- **BallState comparison:** `tryEqualNativeHeapRecordDwords` shares the eligibility check of
  `tryCopyNativeHeapRecordDwords`; the comparison went from about 41 to 13 µs per call.
- **Texture table:** the texture's `+0` table pointer is read through its span instead of a new record projection
  per texture virtual call.

Two A/B runs per runtime (200 updates; the last column counts updates over 50 ms out of 200; load 11 to 57%):

| Runtime | Publication median / p95 | Update median / p95 / max | Updates/s | Over 50 ms |
|---|---|---|---|---|
| Main before | 21.1 / 32.6, 21.5 / 31.5 ms | 49.8 / 83.5 / 268, 51.5 / 77.7 / 340 ms | 18.0, 18.1 | 98, 103 |
| Main after | 18.3 / 24.3, 18.5 / 24.9 ms | 43.2 / 66.8 / 200, 46.7 / 64.4 / 179 ms | 19.3, 19.5 | 62, 68 |
| Worker before | 29.0 / 51.1, 21.6 / 26.3 ms | 61.9 / 120 / 153, 47.3 / 69.4 / 146 ms | 13.8, 19.0 | 161, 79 |
| Worker after | 19.0 / 27.0, 20.7 / 28.5 ms | 45.3 / 77.9 / 114, 50.5 / 79.6 / 105 ms | 18.5, 17.9 | 78, 107 |

Updates over 80 ms are dominated by the rest of the update, not by frame publication (21 to 36 ms in those
updates). The virtual-time start-up gate (60,574 draws, display hash 4100639181), the cat-pair hashes and goal and
plan lines at 300 and 600 updates, the in-between pose test and the petting test are identical with and without
these changes.

## Frame presenter

Each native window display is a game-owned backing canvas that is not inserted in the page. Native blits, text
readback and the regression hashes use that backing. `web/petz/browser-frame-presenter.js` copies written backings
to the visible client canvas at the next `requestAnimationFrame`, using a `copy` composite, so the visible pixels
equal the backing exactly. The surface platform reports display writes through `onDisplayWrite`, and the window
platform keeps the backing/visible pair. On the main thread this moves only the moment a frame is shown.

The presenter counts frames: `presentation()` on the runtime returns `{published, presented, skipped, intervals}`.
A frame is what one task wrote to one canvas; it is skipped when a newer frame replaces it before an animation
frame draws it. `intervals` keeps the last 4,096 present-to-present times: the history overwrites its oldest slot
after 4,096 samples, and diagnostics still return a chronological snapshot, also after several wraps.

Measured without and with the periodic timer and the draw-path changes above: without them,
main-thread runs skipped 2 of 186 frames, and 1 of 185 with a 600 ms stall injected; with them, no run skipped a
frame (four main runs, two main runs with the stall, three worker runs and two worker runs with the stall). The
stall's present interval is the stall itself (667 to 675 ms).

## In-between frames

Interpolation is presentation-only and is available in both main and worker runtimes through the shared
`browser-frame-producer.js` capture (`web/petz/browser-frame-motion.js`). The capture reads the native back surface
and actor bounds after native code has written them. It never calls native drawing between updates, because that
drawing writes native state such as texture recolor fields `+13c`/`+140`. The simulation still advances once per
timer message.

- **Capture.** `native-world-frame-actor-drawing.js` notifies an optional observer before and after each actor's
  paints. The capture compares the clip rectangle's pixels before and after. Changed pixels are the actor's layer
  and their previous values its underlay, and a per-pixel owner map records the topmost painter in draw order. No
  pixel writer needs owner tags. Direct unscaled mode-1 sprite painting supplies the drawing origin (destination
  bounds minus the current sprite frame rectangle) as its motion anchor. This keeps animation crop changes from
  moving a stationary object. Other painting retains the bottom-centre bounds anchor (`+140`). Custom painters,
  incompatible dimensions or types and conflicting origins use that fallback; switching anchor kinds snaps once.
  Blits report the surface-to-display offset.
- **Delivery.** The shared producer publishes each frame and its motion patch to the presenter, directly in main
  mode or through worker messaging. When something moved, the patch covers the moving actors' old and new
  positions: frame-N pixels, the owner map and the layers.
- **Composition.** The page shows each frame one update late. On every animation frame until the next expected
  update it removes moving actors where they are topmost and draws them at their interpolated offset. Static
  foreground pixels stay in front. The interval ends on exactly frame N. New actors, scene changes and jumps over
  48 pixels snap.

This is the translation level: movement slides smoothly, while pet poses still change at 20 Hz; pose-level frames
follow in the next section. With saved pets in the Family Room, the capture produced a motion patch for each frame
in which a pet's anchor moved. Walking steps are a few pixels per update, so each yields one or two intermediate
positions. The capture only observes native output; it does not advance animation, simulation, ownership or the
random generator. The Menorah keeps its original flame animation while its stationary body does not slide with the
changing flame crop.

### Frames that come late

The phases of a frame were fixed by the selected frame rate and the game speed: two in-between phases and the
frame itself at 60 FPS. That is one phase per display frame only while updates come every 50 ms. A busy game
publishes further apart. With ten pets out an update took about 100 ms, each phase then stayed for two display
frames, and the screen showed 26 to 28 new pictures a second. The page thread was idle for about 90% of that time.

The presenter now gives a frame as many phases as the selected rate has display frames in the time the frame is
expected to stay (`browserFrameSteps` in `web/petz/browser-frame-motion.js`), and never fewer than the usual
ones. A frame expected to stay 100 ms is shown in six phases at 60 FPS and four at 40 FPS. Only the page changes: the game thread captures and sends the
same motion patch, and the simulation is untouched.

A frame whose pet poses are drawn keeps its usual phases, because those poses are rendered for them. The
producer plans poses only while an update leaves room in its interval, so a frame that comes late has none and
its pets slide between their two published pictures as other actors do.

Measured with the worker runtime at 60 FPS over 200 updates, single runs on a machine with other load:

| Scene | New pictures a second | Median time between them | Updates a second |
| --- | --- | --- | --- |
| Ten pets, Family Room, before | 26.0 to 27.9 | 33.3 to 37.5 ms | 8.7 to 9.4 |
| Ten pets, Family Room, after | 57.6 | 16.7 ms | 9.3 |
| Four pets, Back Yard in rain, before | 32.7 | 29.2 ms | 11.2 |
| Four pets, Back Yard in rain, after | 56.5 | 16.7 ms | 11.6 |

The expected stay is taken from the canvas's last gaps between frames, five at most: the smaller of their median and
their mean, between 16 and 250 ms. The mean guards a run of gaps whose median lies above their average. The smaller of
the two is used because a frame planned for too short a time rests at its end, while one planned for too long is cut
short by the next frame. The gap before the frame alone was a poor guess while updates vary: after one long update the next frame was
planned for the same long time, the frame after it came early, and the moving actors jumped the rest of their way.
The two estimates were scored on the frame arrival times of one run each, so both saw the same frames:

| Scene | Estimate | Mean error | Frames cut short by over a quarter | Frames held over two display frames |
| --- | --- | --- | --- | --- |
| Ten pets, Family Room, 357 frames | Gap before the frame | 14.3 ms | 21 | 18 |
| Ten pets, Family Room, 357 frames | Median of five gaps | 11.4 ms | 2 | 16 |
| Four pets, Back Yard in rain, 456 frames | Gap before the frame | 13.2 ms | 29 | 20 |
| Four pets, Back Yard in rain, 456 frames | Median of five gaps | 11.8 ms | 16 | 29 |

A frame is cut short when the next one comes before its last phase, and held when the next one comes after it. The
median removes most of the cut frames. It follows a lasting change of the update time two frames later than the last
gap does, which is where the added held frames in rain come from. A median of three or seven gaps and a trimmed
mean of five scored within a few frames of it. New pictures a second did not change (55.8 in one ten-pet run each).

An unfinished slide cannot be continued into the next frame on the page alone: the motion patch the game thread
sends covers exactly the planned travel of its actors, so an actor drawn further back would fall outside it.

The phases need a page thread that is free between frames. On the main-thread runtime the game runs on the page
thread, and with ten pets in the Family Room it showed 11.3 pictures a second, one for each update of about 80 ms,
against 54 to 58 in the worker runtime with updates of 85 to 93 ms (single runs).

**Hosted comparison.** The room measurement workflow (`.github/workflows/performance.yml`) ran the Family
Room on a GitHub runner with one household on both revisions. Each figure is one run of 120 updates. The revision
before these changes ran three times, the median alone once, and the smaller of median and mean twice. New pictures a
second:

| Runtime, selected rate, pets | Before | Median alone | Smaller of median and mean |
| --- | --- | --- | --- |
| Worker, 40 FPS, 8 | 31.4, 33.4, 33.7 | 37.3 | 39.6, 36.8 |
| Worker, 60 FPS, 8 | 51.1, 53.3, 54.3 | 55.3 | 56.4, 54.8 |
| Worker, 60 FPS, 4 | 55.7, 55.0, 54.4 | 56.0 | 57.2, 57.3 |
| Worker, 60 FPS, 2 | 55.3, 54.9, 53.0 | 58.2 | 57.2, 56.1 |
| Main, 40 FPS, 2 | 38.7, 38.7, 42.6 | 48.2 | 34.1, 38.5 |
| Main, 60 FPS, 2 | 51.3, 47.8, 50.9 | 42.1 | 51.2, 52.5 |
| Main, 60 FPS, 4 | 39.8, 45.1, 36.1 | 37.5 | 46.6, 43.4 |

In the worker runtime every lane showed more pictures in every run. With eight pets at 20 FPS the median update fell
from 53.6 to 42.4 ms and from 52.2 to 49.9 ms in the first two pairs, and the game came closer to its 20 updates a
second (17.4 to 19.9 and 18.1 to 18.7).

The main-thread rows do not rank the rules. One lane of the unchanged revision gave 36.1, 39.8 and 45.1 pictures a
second in its three runs, and another gave 42.6 at the 40 FPS setting, so the rows differ between runs of one revision
as much as between revisions. The reasons are in how that runtime shows a frame:

- The update runs on the page thread, so animation callbacks wait for it. The callback that runs right after an update
  carries a timestamp from before the frame arrived (12 to 28 ms earlier in a local recording), and the frame starts
  at its first phase.
- A later phase is shown only if a callback comes in the time left before the next update starts. Fifty
  milliseconds are three refreshes of a 60 Hz display, so the timer keeps one offset from the refreshes for a whole
  run, and that offset decides how often the last phase fits.
- A pose that reaches its frame after the frame was shown repaints it, which also counts as a new picture. That is
  how a lane can count more pictures than the selected rate.

A model of that timing (an update that blocks the page, callbacks at 60 Hz) gave the same count within 0.05 pictures
per update for the gap before the frame, the median, the mean and the smaller of the two, and a spread of about 0.4
per update over the timer's offset. In a local recording of 120 arrivals on the main-thread runtime the gaps lay
between 38 and 61 ms (5th to 95th percentile) with a median of 49.5 and a mean of 50.0 ms.

`tests/petz/browser-frame-presenter-late-frames.test.mjs` covers the phase count, the pose exception, the
20 FPS selection, the median and frames in an uneven rhythm at the usual rate. The pictures were not compared by eye
in a browser.

## Pose-level in-between frames

`web/petz/browser-ballz-pose-frames.js` draws a pet at a pose interpolated between two published updates, using the
same native Ballz drawing code. With enough processors the renders run in the
[pose drawing worker](../engine/worker-runtime.md#pose-drawing-worker); otherwise they run in the update's thread
as described here.

**Worker imports.** The pose replica imports the drawing core and interpolation
functions directly. The application supplies held-sprite dispatch to the core
while the replica rejects those draws. Surface dispatch can identify Editor
tables without importing the room constructor. Texture loading only builds a
temporary XBitmap, so it uses the base bitmap service. The public bitmap
service still checks the filmstrip subclasses used by toys and rooms.

Following the static imports of `browser-ballz-pose-worker.js` with Node's
ES module parser reached 100 modules (1,099,134 source bytes), down from
1,258 (11,938,634 bytes). A standalone
headless Edge page started one module worker from a loopback source server
and requested its statistics as soon as it signalled ready. In fresh browser
processes, in both orders, the first reply took 3,183 and 2,944 ms before
the split and 247 and 320 ms afterwards. Browser private memory rose by
95 and 106 MiB before the split and 33 MiB in each run afterwards. These
measurements exclude the game and use unbundled modules. They do not
measure production bundle transfer times or simulation speed.

**Capture.** Two read-only hooks in `native-ballz-drawing-core.js` bracket each native draw. `observe` copies the
projected frame (bounds, radii `+144`, the ten-byte points at `+544`), the BallState, the current action (`+302c`)
and the pixels under the pet. `drawn` records the drawn pixels. The random values the draw consumed are recorded by
value; the shared generator still produces them.

**A render** runs between updates. It supplies an interpolated frame through `getNativeBallzDrawingCartesian`, and
screen position (bounds - frame origin + point) interpolates linearly. Native drawing writes persistent state, so
the render first replays the bytes the native draw started from:

- the Ballz allocation, including the draw order, drawn flags, shading, and the texture-rotation accumulators and
  matrices at `+10e8`/`+10f8`;
- the destination surface struct, whose `+c`/`+10` fields are the bitmap origin (world `(x,y)` is bitmap
  `(x+c, y+10)`);
- the Ballz textures;
- the small allocations the shared breed model points to, which drawing advances and which pets of one breed
  share;
- the arrays the Ballz object exposes as separate storage;
- the line scanline table.

It replays the recorded random values and then uses a private generator. It then restores every live byte and the
drawn area plus 48 pixels, because whiskers and the clip effect reach beyond the bounds. Presentation frame storage
is static: no pointer tokens and no heap diagnostics.

**Continuity.** Interpolation is used only within one continuous step: the same Ballz, destination, ball count and
action, an animation-frame selector (BallState `+a0`) step of at most one, unchanged ball visibility, and per-ball
movement of at most 24 pixels. Otherwise the pose snaps. Poses from different capture runs are never interpolated.

**A held pet.** A pet that another pet holds (a parent carrying its baby) is drawn inside its carrier's Ballz draw,
by the carrier's `DrawStacked`, so its `observe` comes before the carrier's `drawn`. Neither is captured for that
update: the carrier's recording ends there, with the shared random function and the lock recorder as the game had
them, and neither pose is joined to a later one. The two are one picture and snap while one is drawn inside the
other. A held sprite that is not drawn through the Ballz draw (a brush, a ball) does not come to `observe` and its
holder is captured as any pet.

**Gate** (`tests/petz/native-ballz-pose-frames-original.test.mjs`). The original cat pair, which shares one breed
model, runs 60 updates with and without renders between them. The run with renders made 148 intermediate renders,
with 92 non-continuous steps skipped. The goal and plan frequencies, the back surface after every update, all 473
shared random draws and both `.pet` saves are identical, and all 120 current-pose renders reproduce the native pet
pixels exactly. The gate also checks that the entire back surface is unchanged after the renders of each update.
Three faults this gate caught show what a render has to replay: restoring only the bounds region left drawing
outside it; without the model-level state and the Ballz arrays the texture phase of the first-drawn pet shifted
and later frames changed. A test-only heap diff of all live allocations found these. The same file holds the
held-pet check: a cat built by port code takes the Family Room's stray into its hold through the port's own
attachment (PetSprite `+394`) for twelve updates with capture on and a pose worker's side attached; the held pet's
draw runs inside the carrier's in each, and after each the shared random function and `GlobalLock` are the game's
own, neither pet has a pose to interpolate and no job was made.

**Cost.** Capture can be switched off, and then `observe` returns at once. The model's pointer slots and the Ballz
array keys are found once and re-resolved. Measured in the Node fixture on a loaded machine, capture costs about
3.7 ms per pet per update (median). One run split one pose render into replay setup (0.45 ms), the
native Ballz draw (25.6 ms) and restore (0.27 ms), while the pets' own in-update draws took 28.6 ms: a render costs
about one native pet draw.

**Scheduling.** The presenter estimates each update's cost from an idle probe. It estimates the render cost from
the pets' own native Ballz draws (`drawCost()`), which are timed on every update even while capture is off, so
renders resume as soon as draws get faster; an estimate taken from earlier renders could stay stale once renders
stop. When the 50 ms interval leaves room for two renders per pet, it switches capture on for the next update and,
after presenting, renders the t=1/3 and 2/3 poses of continuously animating pets drawn into the presented surface.
The page shows the three animation frames of an update as pose 1/3, pose 2/3 and the published frame
(`composeBrowserFramePoses`). It replaces a pet's frame-N pixels with the underlay only where they are still
visible and draws the pose only over the pet or background, so later actors stay in front. Translation skips
layers near a posed pet. `PETZ_FRAME_INTERPOLATION` selects `pose` (default), `translation` or `off`; see
[deployment settings](../../setup/deployment-settings.md).

**Frame rate.** `PETZ_FPS` and General Options' Presentation FPS select 20, 40 or 60 presented frames per second
(`browserFramePhases`: none, `1/2`, or `1/3` and `2/3`). The page shows the phase for the elapsed fraction of the
update interval (`browserFramePhase`), so the cadence does not depend on the display refresh rate. The presenter
renders poses for the same phases, and at 20 it switches capture off entirely.

**The budget.** The update cost plus the renders plus 6 ms must fit within 50 ms. The update includes each pet's
own draw (cost *d*), so with one pet:

| Frame rate | Renders per update | Condition | Needs *d* below | Rest of update must be |
| --- | --- | --- | --- | --- |
| 60 | 2 | 3*d* + rest ≤ 44 ms | about 14 ms | under 44 − 3*d* |
| 40 | 1 | 2*d* + rest ≤ 44 ms | about 22 ms | under 44 − 2*d* |

In the Node fixture on a loaded machine *d* was 26 to 29 ms. In the browser on a quiet machine it was about 11 ms
before the drawing kernel and about 6 ms after it. While updates took longer than 50 ms the scheduler found no idle
time: a worker Family Room session with two saved pets rendered no poses (44 updates in 5 s, about 114 ms each)
while translation in-between frames continued, and the
[measurements on a quiet machine](profiling.md#measurements-on-a-quiet-machine) showed the same with a rest of
about 40 to 45 ms. Pose capture then stays off and costs nothing. With the later update costs poses are rendered
in both runtimes; the counts are in [presentation at 60 FPS](profiling.md#presentation-at-60-fps). A pig family is
the case that still gets none ([why](ballz-drawing.md#why-a-pig-family-gets-no-in-between-poses)).

## Game speed

The Game Speed slider in General Options > Gameplay (`web/shared/browser-game-speed.js`) is a port addition. The original sets one USER timer,
`SetTimer(hwnd, 1003, 50, NULL)` (`40229d` and `402e70`), and each WM_TIMER 1003 runs `404310`, which calls the
update `402f30`. 2x and 3x deliver that message two or three times as often; no update code changes.

**The tick clock.** The Application reads one game tick clock for every machine-timer source the native code reads:
GetTickCount (also the `nextMilliseconds` and LnZ section tick providers), timeGetTime, QueryPerformanceCounter,
the MSG time field and USER timer deadlines in the message platform. At 2x it runs twice as fast as real time, as
if the computer's timer ran fast. So the 50 ms timer fires every 25 ms of real time, and, with on-time deliveries,
code that measures tick differences sees the same differences per update as at Normal: the `timeGetTime / 17`
cooldowns of the Toy Plush, Sled, Snowball, Skateboard, Dog Bed, Back Yard and Snow Scene loaders, the Nursery's
elapsed time, the Editor's path pause and elapsed-time checks (`native-editor-objects.js`,
`native-editor-update.js`) and the 250 ms close wait in cleanup. `timeGetTime`-seeded `srand` calls get the same
seeds for those matching tick readings. A speed change keeps the clock continuous and re-arms the pending timer
wake at the new rate. `reach(target)` corrects only floating-point arithmetic error (within four machine epsilons
at the clock's magnitude), and never changes Normal's clock. A genuinely early host timer, such as an
integer-truncated 16.67 ms wait at 3x, must wait again. Advancing the clock to each early deadline would accumulate
extra game time. Ideal on-time schedules retain the same tick values at Normal, 2x and 3x; host lateness and
skipped expiries can change the actual delivered tick sequence.

**The calendar clock stays real.** `time`/`_time32`, `localtime`, GetLocalTime and GetSystemTime are not scaled.
Their values are written into `.pet` files and playscenes and compared with the clock of later sessions (pet ages,
last-visit times, goal and interaction histories). A scaled calendar would write times in the future and run
backwards on the next load. Real Time day-night and weather minutes, Mr. Bonez's tile lighting (one tile per
GetLocalTime second), the Obstacle Course and Haunted Mansion clocks, and pet biorhythms, emotions and goal
histories that the original counts in `time()` seconds therefore keep the real-time pace while animation and
motion run faster. Audio plays at its own rate: pitch and length do not change, so sounds overlap more.

**Determinism.** With the same updates and the same input, including matching game-tick and calendar-clock
readings, 2x and 3x give the same game as Normal. Before the first change the tick clock is the host clock itself,
so Normal is unchanged.

**Pacing.** Missed expiries still collapse into one WM_TIMER (the periodic timer of
[simulation cadence](#simulation-cadence-and-60-fps-presentation)), so a host that cannot keep up runs as fast as
it can without a backlog or a fast-forward. TPS in the overlay is the native update counter (Shell `+368`), so it
shows the rate reached. On the main thread an update still waits for the previous frame's presentation, so 3x is
limited to the display's frame rate.

**The clock under early host timers.** A deterministic host model with integer-truncated delays and 0.2 ms
dispatch cost shows the fault a clock that advanced to each early deadline has: the second 2x update arrives at
49.2 real ms, before its 50 ms deadline. The clock described above passes 600 deliveries at each of Normal, 2x and
3x, with every delivery respecting the original 50 ms game-time timeline. The real-timer
smoke starts measuring before arming the timer, requires progress and bounds updates by elapsed game time. It does
not compare rates across separately loaded wall-clock windows. The tests are in
`tests/petz/browser-game-speed.test.mjs` and `tests/petz/browser-message-platform.test.mjs`, including ideal tick
parity and missed-expiry collapse. These are scheduler component checks, not a gameplay or hosted publication
result.

**Presentation.** In-between phases per update follow the speed: the presented rate (20, 40 or 60) divided among
the updates, at least the update itself. At 60 FPS that is two phases (1/3, 2/3) at Normal, one (1/2) at 2x and
none at 3x, where every display frame already shows a new update. The worker sends the speed to the page
presenter, and the worker's pose budget uses the shorter update interval (50 ms / speed). No frame is buffered
ahead and input is not delayed.

**Pause** is the Debug Options pause (`browser-debug-options.js`): the slider uses the same
pause and resume operations and reads the same status. The speed is not stored and resets to
Normal on every load.

## Smaller savings in presentation and pose production

Single savings in the presenters, the pose worker and the motion capture. Each item states what the code does, the
condition under which it does it, and the count its regression measures. The counts are bytes, calls and
allocations in component tests (`tests/petz/browser-frame-*.test.mjs`, the pose and presenter tests listed in
[presentation checks](../testing/presentation.md)); unless an item gives a timing, its effect on the frame rate of
play has not been measured. The savings in native pet drawing are in
[smaller savings in pet drawing and bitmap copies](../engine/rendering.md#smaller-savings-in-pet-drawing-and-bitmap-copies).

### Pose jobs sent to the pose worker

- **Layout sent once.** A worker that supports layout reuse receives a pose layout's 48 bytes of metadata once:
  three consecutive draws of one layout on a real message port send 48, 0 and 0 bytes. Every job still carries its
  current heap bytes. Verification, a changed layout, an exposed mutable snapshot or a missing worker reference
  forces a full layout.
- **Globals read without entry arrays.** The worker reads the globals of each cloned drawing message without an
  entry array for every key: with ten globals and three draws, 33 fewer JavaScript arrays, with the painted pixels
  and mask compared after each change. A worker-port test checks job recycling, and another that a learning reply
  can replace an existing global and supply a missing one before the next draw.
- **Texture ranges of a snapshot.** When the worker needs a snapshot, the game records the byte ranges occupied by
  live textures and after drawing refreshes only those ranges. Successive jobs reuse the same views until the
  layout changes, and looking up texture pointers seen before reuses their registrations. A test introduces two
  new variants together and checks that both are registered before their linked allocations; others compare the
  packed bytes after changing two complete textures and one interior region, and settle two overlapping jobs in
  reverse order after the interior region grows. A batch of new pointers resolves its destination bitmap once
  (tested with bitmap replacement, failed lookups and overlapping jobs).
- **Buffers and transfer lists.** Reusing three returned pose buffers creates no temporary array (three before), in
  the same first-fit sequence. The producer appends the required buffers directly to the transfer list: zero
  intermediate arrays per job in a two-pet regression (two before), on initial snapshots and on later jobs, with
  the identities and order of the transferred buffers checked.
- **The worker's drawing queue.** Verification and intermediate poses enter the drawing queue directly: two 40/60
  FPS jobs traverse intermediate task arrays zero times (five before), with phase order and pixels, verification
  priority and recycling of empty jobs checked. Removing six queued drawing phases for three pets allocates no
  discarded single-element arrays (six before). Explicit scheduling priority and submission order still decide
  which phase runs next, also for jobs submitted during buffer recycling.
- **Views of a packed packet.** For a worker-owned pose packet rendered in several phases, the worker reuses the
  views into its packed bytes and still restores live bytes before each draw: four ranges over two phases need four
  temporary views (eight before). Borrowed packets with changed buffers or layouts still restore the correct
  pixels.
- **Visible erase pixels in one buffer.** The game worker packs visible whole rows from the native pet image and
  its underlay into one transferable buffer when clipping hides at least half of each plane and saves at least
  1 KiB per plane. A single-pet header can pack visible columns too. At a corner where 3 × 3 pixels of a
  128 × 64 erase rectangle are visible, the worker sends 54 bytes of erase data instead of 49,152. Native
  capture retains both original buffers for redraw and verification. Shared, aliased and partial-buffer inputs
  keep the ordinary transport. Multi-pet headers keep horizontally clipped planes available across placements.
- **Remote publications.** A pose publication for the worker allocates no discarded local-render record; mixed
  publications keep independent local snapshots and cancellation guards. Completed pose jobs release the job
  references they own.
- **Continuity check made once.** When a rendering worker receives its own copy of two poses, frame publication
  reuses the continuity check made during capture: the three-ball regression removes 12 repeated coordinate reads
  and compares the published pixel and sequence data. Retaining a mutable snapshot or invalidating a pose during a
  nested draw still triggers the original checks.
- **When local drawing takes over for a while,** the frame header reads just the bounds it needs. The same saving
  holds on the first frame after the worker resumes, and two intermediate rectangles are not made.

### Pose renders in the update's thread

- **No planner list without a qualifying pet.** When a native window redraws and none of the drawn pets qualifies
  for interpolation on its bitmap, the local and worker pose planners share one empty list. Each window still
  checks the pets in drawing order and makes its own list when a pet qualifies.
- **Point buffer tail.** At 40 or 60 FPS, local and worker pose interpolation clear only the unused tail of an
  owned point buffer before copying the current pose. A 512-ball pose avoids clearing 5,120 bytes that the copy
  overwrites at once; a following seven-ball pose clears the tail from byte 70. The tests cover alias and
  shared-buffer handling, replacement of an exposed diagnostic snapshot, short inputs, reuse and rendering.
  Interpolation also makes no temporary coordinate array for each ball.
- **Model restore buffer.** The local renderer reuses a private 45,600-byte buffer to restore the live pet model
  after drawing an intermediate frame: two consecutive phases allocate one buffer, not two. Tests compare all
  restored actor bytes and cover nested and failing draws.
- **Continuity check kept for a pair.** At 60 FPS the local presenter reuses the continuity check for a captured
  pair of pet poses: the 64-ball test counts 1,024 coordinate reads across the header and two intermediate frames
  (1,536 before), compares both pixel buffers and masks and verifies that externally exposed coordinates are
  checked again after mutation.
- **Changed span of a row.** For local pose smoothing the renderer compares a private bitmap row with its baseline
  and copies the span between the first and last changed pixels: in a six-pixel-wide fixture two rows take 12
  bytes instead of 36. A second test compares the published pixels, masks and restored surface with full-row
  replay on a padded, bottom-up browser bitmap at both intermediate 60 FPS phases. An isolated changed
  pixel uses three byte stores. Three rows with one changed pixel each therefore create zero temporary
  row views, down from three, with the same published BGR bytes and opacity mask in both orientations.
- **Changed rows only.** Rendering a moving pet pose compares each BGR row with the pixels already in the output
  image; for ordinary private pixel buffers the renderer copies only rows containing a changed pixel. In a 4 × 3
  test image the post-draw copy is 12 bytes with one changed row (36 before) and zero with no change; a fully
  changed image still copies 36 bytes. The pose-underlay checks cover output pixels, opacity mask, surface
  restoration and custom pixel writers.
- **Capture row views.** The underlay and the native result each need their own packed BGR bytes.
  Between those reads a native draw updates the same live bitmap. For a six-row private rectangle
  the two copies now need six bitmap row views in total, previously twelve. The regression checks
  both row orientations, padding and independence from later writes. The views are released after
  the draw. Browser frame-time impact is unmeasured.
- **Texture rollback.** Two local intermediate phases of the same private pet snapshot refresh and reuse
  rollback copies of the live texture, model and scanline bytes. In the fixture, a 32 KiB texture and
  8 KiB scanline table allocate 40 KiB together across two phases, down from 80 KiB. The pool holds
  at most 1 MiB across all rows for one weakly referenced snapshot. A nested draw gets distinct
  storage. Capture shutdown, an exposed snapshot or a custom restore that can retain the supplied
  bytes prevents reuse.
- Two local interpolation phases now share one 172-byte native surface rollback allocation. The passing regression changes the live bytes between phases and verifies that a custom restore can retain its input across later draws. The nested rollback check also passed.
- **Rollback buffer.** When a private pet pose qualifies for interpolation, its underlay and padded rectangle reuse
  one pixel rollback buffer on successive draws. Each draw still copies the live pixels before painting. Reuse is
  limited to matching sizes up to 1 MiB, and turning capture off releases the buffer: the two-draw regression
  allocates one buffer, not two. Fractional dimensions and bitmap adapters that decline reflection get fresh
  storage. Geometry recognition uses weak references. The count covers eligible poses only.
- **Set of drawn pets.** At 20 FPS the presenter clears the set of drawn pets without copying it into an array, as
  it does when the local frame budget rules out every extra pose: a four-pet regression enumerates none of the
  four actors on those publications. Returning to 60 FPS still uses the next frame's actors in draw order, and a
  completed worker pose can still be presented when the local renderer has no time left.
- **Storage owners.** Capturing a local pet pose uses one temporary Set for its storage owners (a populated fixture
  allocated four). Two test files cover the order and independence of the snapshots and the resulting drawing.
- **Pose sources.** Pose sources release forgotten actor registrations and keep no strong index of bitmap pixels;
  publication and texture settling leave no temporary allocations of their own. Replica pixel extraction copies
  and makes the mask in one pass, without temporary row views. Padded replica rows and moving underlays have
  exact component coverage.
- **Capture reads.** Each pose capture uses its owned array of new nodes directly (the allocation regression checks
  array identity and independent byte snapshots). For two pets the capture keeps the offsets it used to draw and
  does not read the four bitmap-origin words a second time.
- **Readback bounds.** The frame producer measures readback bounds directly from the erase rectangle and each
  retained pose, one temporary array fewer per completed actor; a clipped 6 × 7 readback keeps the same phase
  buffers. When the clipped pose bounds match the captured underlay, the local renderer reuses that underlay and
  skips one `3 × width × height` byte copy; larger rectangles still use the full bitmap.
- **An update that draws no actors.** The frame producer skips four temporary arrays in the local interpolation
  path, or seven when the pose worker has enough render budget. A regression checks that the empty frame is still
  published and that the next actor receives its intermediate poses.
- **Planning under a budget.** In a four-actor test with time to draw one pet, where the first actor lacks a
  drawable pose, the planner checks two actors instead of four and renders both intermediate poses for the second.
  With one worker pet and two local pets, a controlled 44 ms budget admits one intermediate pose for each local pet
  at 40 Hz, or two poses for the first local pet at 60 Hz; both settings publish one native snapshot. A mixed
  five-actor case fills its local draw budget on the first pet: planning reads three poses instead of five and
  includes both later worker jobs. The header keeps the pets in native draw order regardless of where their poses
  are calculated.

### Motion capture

- **A static actor outside every redraw rectangle** keeps its motion anchor and depth without copying untouched
  bitmap rows. A 20×20 BGR test takes that actor's capture from 1,200 bytes to zero and compares the next painted
  frame's motion and pixels. An intersecting draw or a callback that can write pixels still captures its
  background. Not timed on a live pig family.
- **Underlay buffer reuse.** When presentation at 40 or 60 FPS captures the pixels under an actor, it can reuse an
  exact-size buffer from a stationary or unchanged draw. A moving layer owns its buffer until transfer. In a
  ten-draw test, full BGR snapshot allocations go from ten to five with the transferred pixels preserved.
  A second size can retain up to 256 KiB. Over twelve alternating 64 × 64 and 96 × 64 clips, this takes two
  allocations totalling 30,720 bytes, down from twelve totalling 184,320 bytes. Two large alternating sizes
  still retain only the last buffer. Switching interpolation off or retiring a bitmap releases both spares.
  Motion capture releases consumed or discarded pixel
  buffers and keeps the published patches and actor movement offsets.
- **Depth rows.** When an actor moves vertically, its motion patch can extend beyond the rows painted in the new
  frame; the strided copy of foreground depth skips rows known to contain zeros. In a 16-by-24 patch it copies 224
  of 384 depth values moving down and 176 moving up. Tests compare the complete intermediate frame, including a
  stationary foreground object, after reuse and resize. A motion patch covering complete bitmap rows or a single
  partial row copies its depth map directly: the two-row fixture creates no temporary row view (two before), and
  tests check the stride of narrower multi-row patches and that later draws leave published depth maps intact.
- **Room-wide sweeps.** Room-wide sprite sweeps skip reading clean leading or trailing rows when publishing depth.
  Both directions keep a full independently owned output map; the downward fixture copies 2,431 of 4,608 words.
- **Layer lists.** Moving patches reuse their selected layer array when publishing in paint order, and motion
  drawing reuses its private moving-layer list for the second sort (one list copy fewer, with the ordering and
  failure behaviour of actual producer arrays kept). Static captures keep their empty queue while clearing pixel
  depth and expiring old slides.
- **Depth buffer clear.** Motion capture clears only the part of its depth buffer touched by painting: a 4 by 2
  actor clip on a 64 by 48 surface clears at most 68 words (3,072 before), and a frame with no painted actors
  skips the clear. Switching interpolation off between paint and publication also clears the unfinished frame's
  depth data, so that on a return to 40 or 60 FPS a foreground actor from that frame cannot hide an object sliding
  into its old position. Regression checks cover depth ordering with JavaScript, scalar WebAssembly and SIMD
  WebAssembly.
- **Bitmap descriptions.** Each live bitmap reuses its immutable description: two actor paints followed by a motion
  publication share one description across five reads. Deleting the bitmap still invalidates the handle.
- **Planned pet rectangles** are read only when capture has to decide whether a moving layer overlaps a pet: a
  two-pet stationary frame makes one array fewer. An edge-touching toy can still slide, while a one-pixel
  intersection suppresses that motion.

### The software compositor

- **Clipping at the screen edge.** At 40 and 60 FPS the CPU compositor clips each pet's original and intermediate
  rectangles separately. When a pet enters or leaves view, it skips row calculations for the rectangle wholly
  outside while drawing or restoring the visible pixels in the original paint order. Pose composition clips the
  pose and erase rectangles to the visible patch before reading masks: a partially visible 4-by-4 mask takes four
  reads in the regression fixture, a fully clipped one none.
- **Moving-owner lookup.** During sprite interpolation, adjacent pixels behind the same foreground depth reuse its
  moving-owner lookup: the two-frame pixel comparison counts 16 lookups (64 before). Alternating foreground depths
  still take one lookup per change. Up to two moving depths are kept in scalar variables when sprites cross; a
  third makes a Set, which keeps constant-time lookup for larger groups. Depth membership is built without an
  intermediate depth array.
- **Pets drawn above.** A pet scans the pets drawn above it only after an opaque pixel enters its original
  silhouette rectangle. A four-pet fixture with overlapping bounds and displaced ink takes rectangle reads from 18
  to 8 with the exact RGBA output. Room FPS with a live pig is not measured.
- **Unchanged background pixels.** The pose compositor skips restoring opaque pixels inside the native capture
  rectangle when their colour already matches the saved background: two 8 × 8 phases keep identical RGBA output
  with 24 channel writes (512 before). Shared and delegated underlays keep their original write order.
- **Paint order.** For ordinary motion patches the compositor traverses the captured paint order directly in both
  directions, without two sorted copies per intermediate frame. Unordered and equal-depth inputs keep stable
  drawing order.
- **A slowly moving actor.** The presenter skips erasing a slowly moving actor when its next interpolated position
  rounds to the same pixel: in an overlapping scene channel writes go from 20 to 16 with identical RGBA output.
- **Mask samples and row offsets.** A 12-by-8 actor sliding across a display corner needs 144 mask samples for its
  first phase (192 before), with matching rendered pixels. Pose drawing computes each row's starting offsets once:
  in the four-pixel overlap regression, painting three masked pixels takes the same number of destination-width
  reads as leaving the mask empty, and the resulting pixels still distinguish the front object, the pet and the
  exposed background.

### Overlapping pets

The software and the WebGL path restore the native rectangles before drawing any intermediate pose, and the
compositor peels the native draws in reverse order, so the last pet to leave a pixel reveals the room. A missing
intermediate pose and static foreground pixels remain visible. Regressions cover two pets moving onto the same
pixel, a rear pet showing through the front pose's transparent mask, and two overlapping silhouettes moving apart;
the GPU start-up check also exercises the overlapping pixels. A phase with more than eight intersecting pets in
front of one pet uses software compositing, and the next eligible phase can use the GPU again.

- In software, five overlapping pets take five pose timestamp reads for the first intermediate frame (twenty
  before). Pixel comparisons cover a missing phase, a transparent front pose and the exposed rear pet.
- On the GPU, four overlapping pets, one of them without a pose for the current frame, take four pose timestamp
  reads in place of nine, with the same ordered rectangles for the three moving pets.

### The presenter while a pose is awaited

- **Base frame before its pose.** When software presentation receives the base frame before the matching pet
  pose, it presents the ordinary clamped pixel buffer directly, also when GPU presentation falls back to software.
  A later pose still triggers a repaint.
- **A toy beside a waiting pet.** While the CPU presenter waits for a pet pose, it can move a toy beside the pet
  without uploading the same pet pixels again: across three 60 Hz phases one pet upload (three before). A
  one-pixel overlap still repaints the pet, and a matching late pose replaces the waiting image. At 60 FPS three
  consecutive display phases share one upload of the native pet image while its worker pose is awaited; a matching
  worker reply still updates the picture at once, and the test checks restoration after an intervening draw and
  replacement by the next native frame.
- **A pose after the toy layer.** When an interpolated pose arrives after the toy layer for the same phase was
  drawn, the presenter checks where the previous pose was painted. A disjoint toy needs no second draw; a
  one-pixel overlap still triggers the redraw that restores the layering.
- **WebGL selected and unavailable.** The CPU presenter keeps the preceding pet image on the canvas while it waits
  for the requested pose: a two-phase test processes 3,072 pixels instead of 6,144. Tests compare the late pose
  with the reference image, check repair of a pixel overlapped by a toy and repaint both layers when WebGL returns
  during the same phase.
- **20 FPS, no poses to follow.** When the worker sends a bitmap and confirms that no pet poses follow, the browser
  finishes presenting it on the first paint: a 50 ms display check takes one animation callback (four before),
  with one draw and one bitmap release in both cases. Motion, Case controls and late poses have separate
  regression checks.
- **Frames without motion data.** At the native presentation rate, a frame without motion data transfers its single
  bitmap or pixel buffer directly: four consecutive frames allocate zero temporary sets, and transferring each
  buffer detaches it. Three overlapping native-rate snapshots without overlay changes make no temporary overlay
  records (three before). Coverage delivers the latest bitmap, closes a stale one, and checks that rebinding a
  canvas isolates overlays from its previous binding. Frames with several motion planes still deduplicate shared
  buffers. The producer skips the canvas lookup on frames without a motion patch and shares the binding check
  across consecutive snapshots: a four-frame regression records zero producer canvas lookups (four before) and
  verifies that rebinding the same visible canvas invalidates older snapshots.
- **Callbacks.** Presenter callbacks make no empty queue-drain arrays.
- **Pose replies that arrive before their frame.** When two worker poses for one pet arrive before the frame
  header, the presenter collects both in one new list and maps the frame's pets once; the ordinary header-first
  path skips that scan. A live pose reply resolves its key once and visits each earlier pet key once. Duplicate
  matching entries still place the same pose at their individual coordinates. When replies for two different pets
  arrive before their frame, the presenter copies the pet list once; the regression checks repeated placements,
  pixel output and delivery of a third pet's reply to its later frame.
- **A sliding toy with an interpolated pet.** At 40 and 60 FPS the presenter displays a sliding toy and an
  interpolated pet together. Pixel tests check both actors throughout the intermediate phases and at the native
  endpoint.

### The GPU presenter

When two active pet poses overlap, only the rear pet needs the front pet’s erase rectangle. The presenter keeps that uniform data directly for the erase and ink passes, avoiding a one-entry Map on each intermediate phase. The pair regression checks the overlap counts sent to the shader in order (0, 1, 0), and also exercises the three-pet case.

Before either presenter receives a motion patch, capture copies the native paint depths into an independently owned array. A full-width sprite clip with two painted columns across ten 128-pixel rows now copies 20 depth words instead of 1,280. The fixture compares every published depth, including a hole in the painted strip. Widths supplied by getters keep the original packed-copy behavior.

The three 384 × 320 startup comparisons share one 491,520-byte WebGL readback buffer, avoiding 983,040 bytes of temporary allocations. Verified gameplay phases also reuse consecutive equal-size readbacks until the comparison budget is exhausted. The buffer is cleared before reuse so an incomplete WebGL read cannot inherit pixels from a preceding frame.

The CPU compositor also uses one private reference image across those three startup comparisons, saving another 983,040 bytes per startup or context restoration. Each comparison reads both the WebGL output and its visible Canvas2D copy before the next sample overwrites the reference.

- **Depth lookup.** GPU motion smoothing starts its moving-sprite depth lookup with a single 256-byte row, which
  holds depths 0 through 255. The lookup grows when deeper draw orders require it and can address all 65,536
  native depths. Consecutive frames with the same depths reuse one private comparison array of up to 256 bytes,
  released on context loss or disposal.
- **Image kept while poses are prepared.** At 60 FPS the WebGL presenter keeps the already drawn image on screen
  while the worker prepares pet poses. In a two-pixel fixture two later presentation phases make no GPU draw and
  copy no pixel to the visible canvas (two draws and four pixels before). A late pose, toy overlap, resized
  destination, new publication or restored context repaints when needed.
- **32-bit texture conversion.** Converting ordinary disjoint 32-bit pixel storage to 24-bit BGR reads the three colour bytes directly and advances past alpha. The 77-pixel component check observes zero input DataView allocations, down from 231. Separate cases verify overlapping buffers, custom reads and partial writes on truncated input.
- **Case row and grid drawing.** Each world reuses the private pixel buffers for the two pet rows and the grid. The warmed test draw reuses both 5,934-byte row buffers and the 3,312-byte grid buffer. Transparent frames start with cleared pixels. A nested draw receives separate storage while the outer draw owns its buffer. A ten-seed comparison matched the per-pixel reference. These checks measure buffer allocation and pixel parity; they do not measure gameplay FPS.
- **Bitmap row reversal.** On fixed, disjoint storage, swapping two rows now creates one temporary typed-array view instead of nine. A scratch buffer longer than the stride needs one additional view for the whole flip. Seven component cases check row ordering, the untouched middle row, the scratch bytes visible to the allocator on release, and the original behavior on overlapping or truncated buffers. The allocation counts come from the copy paths; gameplay frame time is unmeasured.
- **16-bit texture conversion.** RGB555 conversion of a 9 × 5 texture previously constructed 45 source DataViews. For fixed, disjoint byte buffers, conversion to either BGR or BGRA now constructs zero per-pixel views. The component checks compare every output byte and exercise overlapping storage and truncated input separately. This measures allocations during conversion only.
- **Filmstrip bitmap loading.** Building a Filmstrip from a padded DIB reuses byte views while the source and destination spans remain the same. For 18 padded rows the component check observes two views across the load, down from 37. It checks the output bytes, reversed row order in the companion case, and the completed prefix when a later source row is short. This is an allocation count for bitmap loading.
- **Motion outside the published bitmap.** The stock main-thread and worker presenters skip the RGBA canvas readback when the translated sprite sweep is wholly outside the bitmap. A sweep ending exactly at its edge triggers no read; one visible pixel retains the complete patch. The native frame and overlay movement still publish. The general producer keeps complete snapshots for callers that need offscreen pixels.
- **Late software poses.** When intermediate ink has arrived for zero or one pet, the software compositor can retain the matching pose directly. It allocates the per-pet lookup table on the second match. Component checks count the table and compare RGBA output with absent, front-only, rear-only and overlapping ink. They also check independent output storage and phase access order.
- **Past the last phase.** When an animation callback arrives past the last interpolation phase, the GPU presenter
  uploads the native frame directly: one texture upload in a two-pet fixture (nine before). Returning to an
  intermediate phase still uploads the required pet textures. If a 60 FPS presentation arrives after its frame's
  native deadline, the endpoint needs only the base texture: the delayed-frame fixture uploads one texture
  (fifteen before). If the same frame is later interpolated, the renderer uploads its own missing layers and
  masks. Frame changes and context loss have separate checks.
  At the native endpoint the renderer checks that the atlas fits without storing its slots. For each ordinary
  motion layer this skips six coordinates across its colour, underlay and mask. Interpolation calculates the
  slots when it needs them. Component checks count the coordinates and compare upload positions and bytes for
  custom plane storage. Gameplay FPS has not been measured for this change.
- **CPU translation and poses.** At 60 FPS, the stock canvas can compose both intermediate translation phases
  in one RGBA plane and one ImageData. The same saving applies to both pose phases of a frame with no
  translation patch. A 640 × 480 region saves 1,228,800 allocated bytes over those two phases.
  The retained plane is limited to 4 MiB. The endpoint still uses the published base, and adapters that can
  keep an image receive independent storage. This is an allocation count, with no measured gameplay FPS change.
- **Draw mode.** When four room objects move, the GPU sets the shader's erase or ink mode twice per intermediate
  frame (eight writes before). The command test verifies each object's rectangle, depth and draw mode in native
  and in shuffled input order.
- **Native paint order.** The GPU compositor uses native paint order for interpolated motion: in the reference
  scene at one-third and two-thirds of a tick this avoids four sorts, with pixel comparisons of both intermediate
  phases and the final published frame. Packets with equal or out-of-order depths keep stable drawing order.
- **Texture coordinates on upload.** WebGL checks whether pet textures fit before displaying a native frame. For a
  worker-delivered header with private, fixed-length byte planes it defers creating texture coordinates until the
  textures need uploading; borrowed headers, including same-thread captures, upload their original planes at
  once. Three consecutive two-pet frames avoid all 12 unused coordinate pairs. Uploads reuse canonical byte views
  without changing their ranges. While checking the layout, each pet's native and underlay planes share a
  width and height pair. Each pose's colour and mask share one too. For two pets with one pose each, this
  takes four dimension pairs per atlas load, down from eight. A second read that gives different dimensions
  keeps its own pair. The fixture checks the pair count, separate texture coordinates, upload bytes and
  caller-owned inputs. This count measures JavaScript allocations during layout only.
- **Fallback.** Permanent GPU fallback and disposal release cached frame inputs.
- **A late reply for one pet.** With WebGL enabled, a late reply for one of two pets uploads just the new pose's
  colour and mask when both occupy new atlas slots, where it uploaded seven planes, the published room pixels
  among them. A reply that moves an existing slot uploads the affected pixels again, and a new native publication
  refreshes every plane even when it reuses the same buffers. The tests verify both intermediate images, the final
  image and the original input arrays. Growing a GPU atlas restores the unchanged planes that shared its retired
  texture.

### Overlays, controls and the rate display

- **Overlay transfers.** Matching direct overlays are transferred to their backing in a single pass that preserves
  the order of transferred and retained overlays; tests cover unbinding and final presentation order. Direct
  overlay invalidation allocates a transfer list only when a record matches the invalidated backing, checked
  across two backings.
- **Case search placement.** When the Case moves with its search open, the drawing worker sends position changes
  without an empty list of style changes. The page shares one frozen empty list for these placements and for
  packets of an older worker. Resizing or shading the controls still sends the affected styles in order.
- **A Case overlay through replaced captures.** In the main-thread presenter, a Case overlay carried through
  several replaced bitmap captures keeps a private copy of its settled position and style: with two controls and
  three replacements the presenter copies two records (six before). A newly appended control stays independent
  and is copied on its own first replacement. The tests check final placement and cleanup of stale bitmaps.
- **Queued controls at 20 FPS.** Repeatedly invalidating the canvas keeps queued controls in place when they
  already come last in the correct order: three invalidations in a two-control test replace none of the six
  control records (all six before). The presenter still draws the canvas and applies control positions in order.
  Separate checks cover interleaved canvases and a bitmap whose close callback queues another control.
- **FPS / TPS overlay.** The overlay samples every half-second and updates its text node only when the displayed
  rates or the drawing backend change: a six-sample regression records three text writes and shows the updated
  backend on the same sample.
- **Frames that move only a DOM overlay.** For a bitmap update followed by four presentation frames that move only
  a DOM overlay, the presenter looks up the canvas context once instead of five times. A regression checks the
  painted bitmap and the overlay position at each frame.

### Release at Close

Confirmed Close releases the world's pose and motion capture hooks, while cancellation and a failed Close keep
them. The checks are in
[confirmed-close capture ownership](../testing/resource-lifetime.md#confirmed-close-capture-ownership) and
[presentation buffer retention](../testing/presentation.md#presentation-buffer-retention); they are allocation,
ownership and pixel checks, not a measured gameplay speed-up.

Background tile drawing copies each of the four rectangle fields directly. A clipped four-tile draw avoids six temporary field lists and preserves the order of rectangle reads, the clipped blit coordinates and the destination pixels selected for each tile. Frame time during play has not been measured.

The main-thread Canvas2D display reuses a same-size ImageData buffer for native uploads, retaining at most 4 MiB per bound display. Two consecutive equal-size blits allocate once in the regression. The check compares RGBA bytes at both destinations, clips at the display edge, and verifies that a custom writer can retain an independent image. Live frame-time impact remains unmeasured.

The General Options frame-rate preference owns the list of supported rates. In a fresh Node process, importing the game reset module loaded 33 source modules, down from 1,237 when reading that preference also imported the renderer. This measurement counts module loads. Browser startup time and production bundle transfer sizes were not measured.

The pregame page defers the main-thread asset store and its resource loader until starting the main runtime. The bootstrap regression imports the page with both modules unavailable. The worker obtains its assets in the worker runtime.

A diagnostic snapshot of a wrapped frame-interval history now copies up to 4,096 samples directly into the returned array, eliminating two temporary arrays per snapshot. The 8,197-interval regression checks chronological order and that editing one snapshot leaves later snapshots intact.

Name tags at their published positions pass the frame’s existing tag list to the overlay. Building the interpolation index no longer creates a temporary list and one key-value pair array per pet. The presentation checks cover intermediate positions, final positions, visibility, canvas replacement and the original 20 FPS cadence.

Intermediate name-tag phases also reuse the published list when the rounded positions already match. A phase that needs different coordinates copies the list once and shares the stationary tag records. The focused check passed with one copy across four intermediate phases and verified the displayed positions with frozen published lists. Browser frame-time impact remains unmeasured.

Each name-tag layer keeps two reusable position maps for the current and previous publications. The older map is cleared and refilled when a new record arrives. The focused check passed with two allocations across four publications. It verified that a returning tag starts at its published position after an absence and that a replacement canvas gets independent history.

A moving pet's name repaints on its own canvas while that canvas stays over the game window.
Sixty consecutive position changes with fixed display geometry now perform zero placement style
writes, down from 240, and avoid 60 placement objects and 60 style objects. The fixture counts
all 60 label paints and checks that moving the game canvas updates the overlay position.

Name-tag layout returns immediately when zero or one name is visible. When names overlap, one stably sorted array keeps track of the tags already placed. This removes two temporary arrays and a wrapper object per tag from the multi-tag layout. The ten shared drawing checks cover stacking order, boundaries, scaling, canvas reuse and photo output.

The on-screen name-tag layer keeps the last visible names and pixel positions. An unchanged frame can compare these directly without building a filtered list or serializing a cache key. Petz camera stamping now reads the transparent tag overlay and writes covered pixels directly into the bottom-up photo rows. This removes one full pixel pass and a four-byte-per-pixel intermediate buffer (1.17 MiB for a 640 × 480 photo). The drawing checks compare the resulting photo bytes and mask. Gameplay frame time remains unmeasured.

On a partially delivered pose frame the software compositor reads each pet once to select its phase, then revisits matching poses to paint. In an eight-pet fixture with one matching pose this reduces pet-record reads from 16 to 9. With no matching pose it reads 8 records. Both paths preserve the expected RGBA output. Live frame time remains unmeasured.

At interpolated frame rates, repeated blits to the same display reuse the source and offset record until a pose planner reads it. A fixture with 20 identical blits creates one record. Once a caller reads the offset, the next blit creates an independent record. Pose planning with no drawn actors skips the offset lookup.

Worker frames use the transfer list itself to deduplicate up to six buffers. This covers the bitmap, base pixels, depth owners and one moving layer. A seventh distinct buffer creates an index for the rest of the frame. Tests transfer overlapping views and check that they still share a buffer in the received frame.

The presenter keeps the newest early pose header for each canvas until its bitmap arrives or a newer frame replaces it. The regression delivers two headers in reverse order before either bitmap, then compares the newer frame's displayed pixels with its composed pose.

While a pet pose is pending, the WebGL presenter and its canvas fallback check four integer bounds before reusing the last image. Both paths share the field names and inspect their data descriptors in order. This removes a temporary field-name array and callback from each bounds check. Browser frame-time impact remains unmeasured.

At 40 and 60 FPS the pose planner stores each pet's padded display rectangle directly on its plan. Motion capture can test an overlapping sprite against those coordinates without allocating a second rectangle per pet. A deferred local draw retains only the actor, its captured frame and the reply key. Checks cover both main-thread and worker pose plans, rectangle translation and cancellation of stale draws. Browser frame-time impact remains unmeasured.

A presentation-rate change during an intermediate pose draw retires that frame on both the local and worker-assisted paths. A header callback that retires the frame before scheduling leaves no local pose timer. Replays switching from 60 to 40 FPS during the first one-third draw verify that the obsolete two-thirds draw and reply are skipped.

When a canvas changes during its own snapshot, the newer frame is queued for the next publication. Repeated changes to that canvas coalesce into one snapshot. Rebinding a queued canvas drops the old binding and publishes the replacement.

The display removes a bitmap from its queue before drawing it. If drawing submits a replacement, the next animation frame presents that bitmap and only then applies its motion patch. Each completed or retired bitmap releases its source. Replacement and retirement remove the old bitmap before its close callback, so a newer submission survives that callback. Multiple canvases share a reusable array of queued keys that is cleared immediately after drawing. A canvas dirtied during its own visible draw also remains queued for the next animation frame. If applying a Case control publishes another frame for the same canvas, finishing the old frame preserves the replacement control placement for the next draw.

Two direct-overlay checks passed. If a style setter unbinds a canvas during presentation, the retired window’s queued placements are discarded. Another window’s placement still applies in that frame, and the replacement window’s controls apply on its next draw. A placement queued before its canvas first binds still applies.

When two distinct controls arrive together, the worker can pass their placement array straight to the display. A later pair in the same order also reuses its array if both placements supersede their predecessors and neither predecessor carries styles. A fixture checks array identity, stale positions, duplicate controls and outstanding styles.

The before- and after-paint motion capture hooks read the 24-bit bitmap handle, dimensions and pixels into local variables. This removes two temporary wrapper objects from a full actor capture. Pixel checks cover movement, foreground occlusion and overlapping pet poses. Browser frame-time impact remains unmeasured.

An actor painted repeatedly at the same logical origin retains one anchor record. Sprite paints collect their coordinates on the current capture, then compare the final origin with the previous frame. Tests check record identity as well as motion when the actor moves, changes crop, or switches to bounds-based painting.

Filmstrip rectangle lookup writes its four coordinates directly for bitmap, out-of-range and stack-backed rectangles. This removes a temporary coordinate array for each bitmap or missing frame and two arrays for stack-backed frames. Both original stack layouts are tested with a destination setter that overwrites the source bytes after the first coordinate is written. XSprite rectangle and frame-count lookups also pass the selected sprite and its relative index directly to the reader, removing one temporary object per lookup. The tests exercise live table edits, negative indices, and lookups beyond the last frame.

The Family Room clock reads its two frame rectangles with one filmstrip reader. A quarter-hour update test uses the embedded bitmap to verify the translated geometry and the number of bird animations.

For each intermediate frame, the WebGL presenter now shares one phase lookup callback across all pets. The draw-list tests cover sparse pet lists, first matching poses and separate lookups at one-third and two-thirds of a tick. Browser frame-time impact remains unmeasured.

When the pose worker requests missing drawing data, the producer builds its buffer transfer list in one pass. Both ends of the worker link stop searching as soon as a reply supplies a copy, resolved name or global value. A global whose value is zero also resumes the waiting draw. Retry-only replies still count toward temporary local drawing after three misses.

If a native pet draw discovers additional textures, the pose source now appends the new copies and names directly to the outgoing lists. This removes three intermediate arrays from that update. Earlier jobs retain their original lists and byte ranges.

The pose capture records the actor and start time directly when measuring a native draw. This removes one temporary object per observed draw, including when intermediate-pose capture is disabled. Nested draws still contribute to the outer timing sample.

The worker replays the random values recorded during each native draw. It constructs a fixed-seed fallback generator only if that draw requests another value. The replica releases the job's recorded random values when the native draw finishes or throws, so an idle replica does not retain the previous job's buffer through its random callback.

Multi-phase worker jobs retain the destination surface view alongside their packet ranges.
Three draws on the same surface construct one origin DataView instead of three. Each phase
still reads both restored origin coordinates. While destination, bitmap and origin match,
the job also reuses the row-address function. The fixture changes the origin on the third
draw and checks the resulting clipped geometry. Browser timing is unmeasured.

Local and worker interpolation reuse the six word views over private frame and Cartesian
buffers. Two intermediate phases with the same byte ranges now construct six DataViews
instead of twelve. In the 67-ball fixture, changing a point range on a third pass constructs
one replacement. Each pass compares all input and output bytes with the original scalar
implementation after live source edits. The count measures allocations, not frame time.

Adjacent local continuity checks also share the state and Cartesian views for their common
endpoint. Three consecutive 67-ball comparisons construct eight views for those fields,
previously twelve. The test covers a 25-unit jump beyond the 24-unit limit and a subsequent
diagnostic edit that restores continuity.

After copying the endpoint, interpolation of private Cartesian poses with at least 16 balls
compares each resulting XY pair and Z word with the destination before writing. A stationary
67-ball pose avoids all 201 coordinate stores. A fixture moving two axes of one ball and the
Z axis of another needs one DWORD and one WORD store, with identical signed rounding and
unchanged rotation bytes. The count excludes the initial endpoint copy and frame metadata.
Extra destination reads are included in the implementation. Browser timing remains unmeasured.

A private worker capture checks its replay values against the native generator's 0–32,767
range and transfers them as unsigned 16-bit words when all are exact. A 64-draw tape needs
128 bytes instead of 512. Diagnostic captures and non-native values keep double precision,
including fractions and negative zero. The producer regression checks structured-clone transfer
and replay values. Browser timing for the range check and transfer has not been measured.

While extracting a private worker pose at least 16 pixels wide, four BGR triples transfer in
three DWORD reads and three DWORD writes. The same words supply all four mask comparisons.
In a 19 × 3 crop, including the three-pixel tail on each row, extraction takes 63 pixel-data
reads and 63 writes, previously 171 of each. The fixture checks individual channel differences,
both bitmap orientations and unaligned starts. These counts exclude mask writes and do not
measure browser frame time.

Worker cleanup tracks the number of outstanding block locks. With 32 learned handles, an
endpoint draw and two intermediate phases that balance their locks avoid 96 redundant lock-count
resets. An interrupted draw with two outstanding locks still resets every learned
handle before the next phase. The regression checks nested lock and unlock results as well
as cleanup work. Worker frame-time impact is unmeasured.

Local pose replay now constructs its fallback generator on the first request beyond the recorded
values as well. Two intermediate phases that use only the capture's values allocate zero generators,
previously two. If both phases request extra values, each starts its own generator with the original
seed. The local pose fixture checks the returned values and the shared game's random-call count.

The worker also supplies the ordinary one-argument stack allocator to the same six draw-order,
line and circle services used by the main game. This enables the kernels' private scratch reuse.
Across an endpoint and two intermediate draws, the authored replica fixture allocates one
2,088-byte inverse map instead of three and checks the ball order on every draw. Worker frame
time for this change has not been measured.

When a worker bitmap needs a new background colour or row width, a private row of at least 32
pixels is seeded with its three BGR bytes and doubled in place. A 65-pixel padded bitmap now
needs three indexed stores and seven typed-array copies to prepare its 195-byte row, previously
195 indexed stores. The byte count written stays the same. The fixture checks every output byte
before and after a palette collision. This count applies to row initialization, not each phase.

For a published pose, the worker clips the current bounds once. It compares the six source and destination buffers directly before skipping redundant coordinate writes. This avoids allocating a Set for each verification and preserves the original write order when any buffers overlap. Intermediate draws use the union of the previous and current bounds. After drawing a pet pose, the worker uses the visible top and bottom rows directly to clear the scratch bitmap. This avoids constructing a second clipped rectangle per draw. Tests cover the whisker margin, both bitmap edges, bottom-up and top-down row order, and padded rows.

Each worker-side pet replica retains its counts of learned copies and names across jobs. Receiving a job or a resource reply advances those counts in place, removing a two-element allocation from each update. A queued frame that predates an answer still cannot draw from newer resources.

A worker job with no intermediate poses and no verification draw releases its buffer immediately. It no longer schedules a timer to inspect an empty draw queue. A job received during buffer return can still schedule its own draw. If all queued phases belong to one superseded job, the worker discards them in one operation. A draw already in progress keeps the buffer until it finishes.

Sprite motion capture reuses one filmstrip rectangle per capture instance. Each unscaled sprite paint copies its crop coordinates to local values before reading the actor bounds, so a nested paint can reuse the rectangle safely. The sprite-motion checks cover crop changes, exact movement and nested bounds reads. This removes one temporary object per observed unscaled sprite paint. Browser frame time has not been measured for this change.

When a moving sprite exposes a single column of painted depth values, the capture copies those words into the published depth map directly. The three-row fixture checks that no row views are allocated, that the copied values are exact, and that they survive another frame. Wider rectangles still use bulk copies.

JavaScript sprite capture records the first and last changed pixel in each row during its existing before/after comparison. Transparent side margins then cost no depth-map copies or clears. In a 64 × 32 clip with ink alternating between two neighboring columns, publication copies 64 depth words and frame retirement clears 64. Both operations previously touched 2,048 words each. The published patch retains its full 72 × 32 motion extent and its own storage across the next paint. These counts cover depth words only.

The software sprite and pet-pose compositors share their BGR-to-RGBA pixel writer across frames. The pose compositor also reuses its channel comparison function. The focused overlap, transparency and channel-conversion tests check the resulting pixels and read order.

Each worker pose job now builds its current endpoint directly in the outgoing message, removing the temporary object that previously held its frame, points, bounds and count. Four producer checks cover retained coordinates, reuse of a private previous endpoint, recorded random values and adapters that retain a job.

The producer checks window ownership, frame number and phase settings again after reading the pose pixels. A window retired during readback previously received a stale pose header. A focused regression exercises both local and worker-assisted drawing and verifies that the retired window receives no header or follow-up pose.

If a backing canvas is rebound while the producer reads a sprite motion patch, the retired window discards that publication before taking any overlays. The replacement window receives its own overlay on its first frame. The focused producer checks also cover repeated invalidation and patches partially visible at the bitmap edge.

Worker bitmap conversion can finish out of order. Its failure handler now checks the same window binding and last delivered frame as its success handler. Conversion failures from windows that were closed or rebound, or from frames already superseded on screen, are discarded. Failure of a frame still eligible for display reaches the existing worker error handler.

For canvases drawn directly by the worker, the ordering check is per canvas. A newer paint on a different canvas cannot hide a conversion failure. Each attached canvas also reuses its scheduled repaint callback. The focused test checks the callback identity over three repaints, independent ordering on a second canvas, and disposal of an older bitmap that arrives late.

The main-thread interpolating presenter also checks snapshot ownership on bitmap conversion failure. A replacement publication or a disposed presenter makes the failure obsolete. The live publication still rejects with the browser's original error. Both completion handlers release the publication directly, eliminating a separate cleanup promise for each interpolated bitmap.

Applying the current presentation rate and game speed again preserves the pending pose draws for that frame. The frame producer replaces its phase list only when a setting changes. At 60 FPS the regression checks that both intermediate poses still arrive with their original frame number.

The pose worker measures silence from the first outstanding job, including one submitted at timestamp zero. Returning a job buffer clears that deadline. The producer also requests expired pet IDs without allocating an empty list on every draw. The source still sweeps every 64 checks and returns every expired ID.

When a worker has the preceding pose for the same pet, the producer creates a single endpoint record with the bounds and point count. This saves one temporary object per reused endpoint. If the sequence is interrupted or another caller has access to the coordinates, the job includes the full frame and points.

Closing a display releases its recorded source bitmap and drawing offset from the motion capture's display map. A replacement display using the same backing waits for its first blit before it publishes interpolated pets. A regression covers the empty first frame and the first frame with a fresh source.

When worker poses arrive separately, the software compositor sizes its lookup through the frontmost pet with an available pose for this phase. Occlusion checks stop at that same boundary. A regression with 15 pets and poses available for the first and third uses three slots and checks the final overlapping pixel.

The ink pass starts at the rearmost pet with a matching pose. With 14 pets and only the eleventh and
thirteenth ready, the compositor skips ten lookup writes and ten reads behind them. A pixel check verifies
that the thirteenth pet still draws in front.

The compositor shares one phase comparison across all pets in a frame. A four-pet regression observes one comparison function per intermediate phase and checks that the two phases select different poses.

While a pet waits for its interpolated pose, the CPU presenter can reuse the pixels already on the visible canvas. A change to the canvas dimensions or a Canvas2D context restoration clears those pixels. The presenter repaints the pet rectangle on the next animation callback, even in the same interpolation phase. The CPU and unavailable-WebGL fixtures check the recovered RGBA bytes and count one upload per clear.

A late worker reply for an earlier phase updates the pose list while the native pet pixels remain on the canvas. At the endpoint, the CPU presenter restores just the part covered by the toy's latest upload. In the 6 × 4 pet fixture this reduces that final upload from 24 pixels to one. The test compares the entire visible pet rectangle for both CPU and unavailable-WebGL presentation.

For fractional destinations the presenter truncates the pet and toy origins separately, as Canvas does, before intersecting their pixel rectangles. A toy touching the corner of a 6 × 4 waiting pet now restores one pixel per subsequent phase instead of 24. The fixture compares the complete display with a full repaint and checks the repair at the left canvas edge with a negative toy origin.

The repair also intersects the current visible canvas. Overlap wholly past an edge needs no new ImageData or upload. A two-pixel overlap straddling either horizontal edge uploads the single visible pixel. The edge fixture checks the whole canvas after the next phase.

### Pose worker background initialization

The pose worker uses a private bitmap filled with a colour absent from the active palette to identify which pixels a draw touched. For a packed bitmap, it prepares one BGR row, copies it into the bitmap and doubles the filled region until it reaches the last row. On the 64 × 32 fixture, initialization replaces 6,144 individual bitmap byte stores with one row copy and five bulk copies. The worker keeps the row for cleanup after drawing. The fixture checks every initial pixel in both row orientations and forces a palette change that requires a new background colour.

For a padded DIB the worker copies only the visible BGR bytes of each row. A 63 × 32 bitmap with a 192-byte stride takes 32 bulk copies of 189 bytes instead of 6,048 individual bitmap stores. The fixture gives all three padding positions distinct values on every row before changing the palette and verifies those values through cleanup and reinitialization.

Each pose phase checks whether the current background colour is still absent from the palette. For 256 complete entries the worker uses 256 little-endian word reads through a reused DataView in place of 768 individual colour-byte reads. It masks out the flag byte and stops checking once it finds a collision. A final three-byte entry still uses the byte-wise path.

Callers can also retain their submitted pose header and replace its RGBA buffer or placement. The presenter remembers the buffer, dimensions and coordinates actually uploaded. The next phase redraws the pet if any differ, including when a canvas adapter changes the header during the previous upload.

GPU motion drawing checks paint order among moving layers. For a stationary layer it inspects only the `moving` field. The draw-list regression verifies that it skips five property descriptor lookups per stationary layer while preserving the same draw commands.

A single moving sprite needs no depth comparison. The GPU motion planner now emits its erase and ink commands without the six layer-property descriptor lookups previously used for a numeric sprite. A fixture also checks the property read order when the sprite replaces its own array entry during coordinate lookup.

### Scaled desktop capture

When a screen capture is scaled into a 24-bit bitmap, the presenter reads the source rectangle before nearest-neighbor sampling. The desktop fixture shrinks a 5 × 4 capture to 3 × 2 with two overlapping windows and one disjoint window. Canvas readbacks cover 39 pixels in total, down from 296. The intermediate BGR desktop snapshot occupies 60 bytes, down from 720. The fixture checks the composed colors, destination placement and untouched row padding.

Native `Surface::Blit` (43e970) uses the same window DC when both surfaces have their display flag set. The passing surface replay copies an overlapping 2 × 2 region on a 640 × 480 display. Its Canvas RGBA readback falls from 1,228,800 bytes to 16 and its intermediate BGR snapshot from 921,600 bytes to 12. The write invalidates the canvas without attaching a bitmap handle. The screen publication and background photo regressions also passed. These byte counts describe the replay dimensions. How often gameplay makes same-display copies and their effect on frame time remain unmeasured.

If the scaled capture extends outside the destination bitmap, the presenter samples only surviving pixels. In the clipped 10 × 8 fixture, 4 × 3 pixels reach the destination. The 60-byte source snapshot supplies all 12 samples directly to the destination bitmap. The separate 36-byte scaling buffer is eliminated. The original scale and destination offset still determine each sample.

### Scaled bitmap copies

For ordinary 24-bit DIBs and 8-bit DIBs with a full 256-color palette in separate buffers, the presenter writes scaled samples directly into the visible destination. In the fixture below this eliminates the 36-byte staging allocation. The indexed fixture also eliminates the previous 240-byte staging allocation for a clipped 10 × 8 stretch. Both source formats cover all four row-orientation combinations, including padding. For overlapping copies the presenter stages only the visible samples before writing any destination pixels. A 10 × 8 stretch clipped to 4 × 3 samples 12 pixels and stages 36 bytes, down from 80 pixels and 240 bytes. The authored fixture compares the entire bitmap with an independent pre-copy snapshot in both row orientations, including when the source and destination overlap.

An indexed DIB with a shorter palette also writes directly to a separate destination. In the two-color fixture a 6 × 4 stretch clips to 5 × 2, eliminating a 72-byte staging buffer. An index outside the palette still writes three zero bytes. The fixture checks valid colors on either side of those black pixels and both rows of destination padding.

### Family Tree scrolling

The adoption dialog reads its rasterized text mask only where the control overlaps an owned destination bitmap or clipped display target. In the accented-text fixture, a 104 × 48 mask has just 4 × 5 visible pixels. The scratch Canvas readback drops from 19,968 bytes to 80, with identical blended RGB and BGR output. A wholly offscreen control reads four bytes and still commits the draw.

For a text control wholly outside the visible canvas, the font presenter uses one unchanged pixel for its required Canvas read and write notification when the draw owns the clipping coordinates. The adoption text path supplies its own control bounds, including the four rows reserved for accents. On a 640 × 480 display this reduces the readback allocation from 1,228,800 bytes to four. The font fixture places the control beyond each edge after translating the window origin and checks the read dimensions, unchanged RGBA and single notification.

`ScrollWindowEx` reads only the pixels that stay inside the client clip after a scroll. A 400-pixel horizontal thumb movement across the 476 × 457 client used by the native Family Tree fixture reduces the RGBA snapshot from 870,128 bytes to 138,928 bytes. The canvas still takes an independent snapshot before the overlapping write. Exposed pixels retain their previous values until the queued paint. The window adapter fixture compares every pixel for both scroll directions, a diagonal move and a move with no surviving pixels. These figures count readback bytes only.

A Family Tree connector or solid brush rectangle can fall wholly outside the scrolled window. On a native 640 × 480 display, each such draw formerly read and uploaded 1,228,800 bytes in each direction. It now reads and uploads four unchanged bytes. The normal Canvas read still reports a tainted surface and a successful upload still notifies the presenter. The brush and line fixture checks the transfer dimensions, all four bytes and the notification count.

On the 60 Hz CPU canvas path, a publication containing both toy motion and pet poses can reuse each intermediate RGBA upload at the second phase. Their combined retained size is capped at 4 MiB. A 160 by 120 pose rectangle avoids one 76,800-byte allocation alongside a 1 by 1 toy patch. Each phase still copies its base pixels before drawing the new pose. Custom canvas writers keep independent uploads.

During the first 32 GPU parity checks, successive motion patches and owned pose publications with the same RGBA byte count can reuse the CPU comparison plane (up to 4 MiB). The motion and pose regressions both passed. Each checks two 160 × 120 frames with changing base pixels, saving one 76,800-byte allocation, then confirms that stale GPU output fails the comparison. The compositor releases the reference when verification finishes or the context is lost. Browser coverage and the outstanding hardware measurements are documented in [GPU drawing option tests](../testing/performance-drawing.md#gpu-drawing-option).

The worker Canvas2D bridge binds readback, measurement and state methods once per context. Repeated calls reuse that function and avoid the JavaScript forwarding wrapper's rest-argument array and draw classification. The component fixture checked the native receiver, readback arguments and result, and that two consecutive strokes produce one publication. Live frame timing remains unmeasured.

The Case and Profile shell bitmap decoder reads each index of a full 4-bit or 8-bit palette once. The three authored bitmap regressions passed. The 17 × 16 icon needs 272 index reads, down from 544. A short palette keeps the validation pass before bitmap allocation. These counts apply when loading an icon. The native Case icon cache serves subsequent lookups of the same breed from its existing row.

The odd-width icon orientation and Case cache regressions also passed. The decoder accepts both row orders for 4-bit and 8-bit sources and ignores the unused low nibble and row padding. Repeated lookup of a cached breed reuses its original row with one module load.

The passing GPU verification checks compare opaque channels directly and preserve premultiplied rounding for translucent pixels. In a 160 × 120 patch with one translucent pixel the comparison performs three channel roundings, down from 57,600. This reduction applies during pixel verification. Regular gameplay drawing continues after the verification budget is exhausted.

The CPU texture sprite decoder at 43a970 skips identical four-byte groups in both one-third blend directions. Two authored sprite regressions passed against the checked decoder, including the partial-write failure on a truncated destination. With one changed byte per 16-pixel run, 130 runs performed 130 packed destination stores instead of 1,560. The fixture measures stores for these input pixels. Retail frequency and gameplay frame time remain unmeasured.

Before a mode-4 sprite first requests its palette, the decoder can skip four transparent indices at a time. Three authored transparency and partial-store checks passed. A 16,640-pixel transparent fixture took 4,160 word reads, left the destination intact and never requested the palette. The mixed fixture confirms that a palette callback can still change subsequent encoded pixels.

The overlap replay also passed. When the destination shares the encoded allocation, the first visible pixel can turn the following transparent index into another colour. The packed-prefix and checked decoders produced identical bytes and made one palette call each.

Four textured-span checks passed for alternating, uniform, repeated and unrelated index groups. An opaque A/B/A/B quartet uses two packed palette reads. If recolouring maps both indices to one entry, it uses one. The shared span is reached from textured surface lines, filled and outlined circles, and indexed sprite literals with at least 16 remaining pixels. The alternating-pattern counts come from authored textures. The surface-line and circle differential fixtures compare complete draws across randomized textures and clipping.

The public sprite blit regression also passed. The optimized decoder made 260 packed palette reads across 130 runs of 32 alternating opaque pixels. The complete destination and drawing callbacks matched the checked decoder.

Both authored mode-4 repeated-colour checks passed. For 130 grey runs of 128 pixels, the CPU decoder used 130 fills in place of 910 prefix copies. The grey case checks every fill's bounds and compares the full destination with the checked decoder. The existing repeated-colour case covers non-grey colours, aliasing and partial writes.

The native texture copy overlap oracle passed for both overlap directions and for a source or destination ending partway through a word. A 193-byte overlapping copy avoids 96 temporary arrays while preserving the original forward order and byte-level failure prefix.

Three indexed screen publication checks passed. Publishing a 320 × 200 rectangle with the full 256-colour palette stages 64,000 index bytes and 1,024 palette bytes, down from 192,000 temporary BGR bytes. The final RGBA upload still covers the whole rectangle. The native blit fixture verifies every pixel after Canvas allocation edits the live source and palette.

The short-palette and full-palette window publication checks also passed. A 128 × 8 update with two colours stages 1,032 bytes, down from 3,072. The decoder ignores indices outside the clipped rectangle, reports an undefined visible index before allocating Canvas pixels, and preserves the captured colours when a Canvas callback edits the source.

The scaled window preview regression passed for indexed and true-colour inputs in both DIB row orientations. Enlarging a 16 × 12 source region to 128 × 96 took 1,536 horizontal coordinate calculations, down from 12,288, and matched every expected output pixel.

The JavaScript and scalar WebAssembly foreground capture regression passed. A 1024 × 768 backing with no painted pixels defers its 1,572,864-byte depth map. The first changed pixel retains depth 2 when an unchanged actor precedes it in the same frame.

Five retirement and foreground checks passed. Replacing a native bitmap discarded its depth map, retained the moving actor's anchor, and let a stationary foreground pixel occlude the actor on the new bitmap. The JavaScript, scalar WebAssembly and SIMD paths matched the expected foreground pixels at the start, midpoint and end of interpolation.

Four rate-switch and layer-retention checks passed. Switching to native-rate presentation releases the foreground depth map. Switching interpolation back on preserves actor anchors and waits for a changed pixel before allocating fresh depths.

Four GPU upload checks passed for foreground poses arriving at different phases. A private two-pet publication uploaded only the native base for an unmatched phase, then uploaded eight pet planes for the matching phase. Borrowed planes kept their initial uploads across mutations in both tested phase orders. These checks count uploads in the recording WebGL fixture. Hardware frame timing remains unmeasured.

When a full-width motion capture overlaps an earlier paint, the stock WASM compositor copies just the potentially occupied interval of its depth map if that interval covers at most half the clip. It clears the surrounding scratch words before running the kernel. A 64 by 32 clip following one occupied pixel reads one 16-bit owner instead of 2,048, with the same complete ownership map as the JavaScript compositor.

A stock WASM motion mask with exactly one changed pixel updates one depth word directly. In a 64 by 20 clip, this removes a 64-word row copy and its temporary typed-array view. The bottom-up bitmap fixture checks the published ownership map against the changed pixel location.

The coordinator ran all five focused depth regressions successfully. These checks cover depth ownership in the compositor. They do not measure end-to-end gameplay frame time.

### LUT-exact WebGL2 display-list poses and worker synchronization

When `gpuDrawing` is active (`createBrowserFramePresenter` with `gpuDrawing === null` or `gpuDrawing.enabled`),
[browser-frame-producer.js](../../../web/petz/browser-frame-producer.js) enables structured pose display lists in
[browser-ballz-pose-frames.js](../../../web/petz/browser-ballz-pose-frames.js) and suppresses spawning the separate
CPU pose replica worker. Instead of copying 250 KiB of native heap records per pet and software-rasterizing two extra
Ballz poses per tick, [browser-scene-display-list.js](../../../web/petz/browser-scene-display-list.js) snapshots compact
pose endpoints backed by `SharedArrayBuffer` circle lookup tables (`global663530` and `global663328`), breed topology
and 8-bit fur textures. On the page,
[browser-webgl2-scene-renderer.js](../../../web/petz/browser-webgl2-scene-renderer.js) compiles the interpolated
primitive stream (`458310` depth sort and shading hysteresis, `467500` circle modes and `466920` parent-clipped
paintballs and irises, `458740` 3D fur orientation, `4684a0` tapered lines and fuzz, and `467bf0` whiskers) and
draws it with instanced pure-integer GLSL ES 3.00 shaders inside the single `WebGL2RenderingContext` owned by
[browser-frame-gpu.js](../../../web/petz/browser-frame-gpu.js), occluded against `uBase` and higher moving layers.
Its pure-integer CPU twin `evaluateBallzScenePoseCpu` feeds the initial 32-frame GPU parity verification and any
WebGL context-loss fallback. Verified byte-for-byte against `createNativeBallzDrawing` across live two-cat Family Room
ticks in [perf-phase2-webgl2-display-list.test.mjs](../../../tests/petz/perf-phase2-webgl2-display-list.test.mjs).

On the worker bridge, gameplay pointer and key events on the native client surface apply `preventDefault` and focus
synchronously on the page and post asynchronously without entering the 250 ms `Atomics.wait` spin-lock
([browser-remote-objects.js](../../../web/petz/browser-remote-objects.js),
[browser-application-client-input.js](../../../web/petz/browser-application-client-input.js)). Worker tick state uses
shared atomic words (`BROWSER_REMOTE_STATE_WORD`, `BROWSER_REMOTE_TICK_WORD`, `BROWSER_REMOTE_CAR_WORD` in
[browser-remote-channel.js](../../../web/petz/browser-remote-channel.js)) while diagnostic `publishSnapshot` posts at
1 Hz, and `managedIdle` in [browser-frame-producer.js](../../../web/petz/browser-frame-producer.js) wakes on
timer/frame boundary notifications instead of a continuous 2 ms polling timer. Inside the 20 Hz tick,
[native-world-update.js](../../../web/petz/native-world-update.js),
[native-pet-update.js](../../../web/petz/native-pet-update.js),
[native-goal-candidate-filters.js](../../../web/petz/native-goal-candidate-filters.js) and
[native-pet-state-dispatch.js](../../../web/petz/native-pet-state-dispatch.js) reuse world-scoped dispatch tables and
singletons across ticks and execute steady-state phases synchronously unless an inner task yields a continuation
([perf-phase3-sync-simulation.test.mjs](../../../tests/petz/perf-phase3-sync-simulation.test.mjs)).

For crowded outdoor weather and widescreen playrooms,
[browser-frame-gpu.js](../../../web/petz/browser-frame-gpu.js) packs 32 or more sliding motion layers into one RGB
atlas upload and one mask atlas upload on the CPU and draws all erase and ink quads in a single instanced WebGL2 draw
call (`LAYER_INST_VERT` and `LAYER_INST_FRAG`), while
[browser-frame-display.js](../../../web/petz/browser-frame-display.js) retains one widescreen scratch buffer up to
8 MiB for CPU fallback composition. On the worker,
[browser-worker-canvas.js](../../../web/petz/browser-worker-canvas.js) and
[browser-surface-platform.js](../../../web/petz/browser-surface-platform.js) maintain a live `Uint8ClampedArray`
shadow plane for unattached recordable `OffscreenCanvas` displays, serving producer motion and pose readbacks from JS
memory without `getImageData` stalls and deferring native `putImageData` uploads to a single dirty-rectangle flush
only when a full `ImageBitmap` snapshot or 2D vector draw requires the `OffscreenCanvas` backing. Inside frame
publication and weather updates,
[native-world-frame-publication.js](../../../web/petz/native-world-frame-publication.js),
[native-world-frame-actor-drawing.js](../../../web/petz/native-world-frame-actor-drawing.js),
[native-pet-drawing.js](../../../web/petz/native-pet-drawing.js),
[native-frame-reference.js](../../../web/petz/native-frame-reference.js),
[native-texture-drawing.js](../../../web/petz/native-texture-drawing.js),
[native-weather-update.js](../../../web/petz/native-weather-update.js),
[native-weather-dormancy.js](../../../web/petz/native-weather-dormancy.js) and
[native-alpo-draw-point.js](../../../web/petz/native-alpo-draw-point.js) scan and retire canonical actor, dirty-region
and empty `BallState` bytes directly, clip canonical `XDrawPort` sprite draws in one `DataView` pass, re-park settled
widescreen weather particles with heap-backed `ShlGlobals`, defer stack-frame record projections until an actor
actually draws, shade composed rare-weather dirty rectangles as a front layer while mirroring unshaded bases for
intermediate presentation phases in
[native-rare-weather-drawing.js](../../../web/petz/native-rare-weather-drawing.js), and keep falling raindrops and
snowflakes on allocation-free scalar motion capture in
[browser-frame-motion.js](../../../web/petz/browser-frame-motion.js)
([perf-phase5-weather-and-publication.test.mjs](../../../tests/petz/perf-phase5-weather-and-publication.test.mjs)).

## Uploading changed bitmap regions

On a worker display backed by a native OffscreenCanvas 2D context, successive bitmap copies of the same dimensions reuse an RGBA buffer. Each upload still converts its current source pixels and reaches the destination synchronously. Two same-size copies in the worker display test previously allocated two images and now allocate one. A 1024 × 768 RGBA image occupies 3 MiB. The window and its desktop DC share that buffer. Changing the upload dimensions or replacing the display starts a new buffer. A reentrant copy gets separate storage. Indexed and 24-bit source pixels, clipped rectangles and custom contexts have component coverage. Game frame-time and browser memory impact remain unmeasured.

## Publishing changed rectangles

When two actors move, the game copies their old and new screen rectangles in draw order. The native region layout registers its pointer fields once for each owning heap projection. In a two-frame test with two actors, the second frame previously repeated 36 registrations and now performs zero. The test checks the rectangle order and destination bytes on both frames. The eight frame-publication tests also exercise a replaced actor vector, delegated region lookup and a failed region union. This measures repeated registration work only. Frame-time savings in gameplay have yet to be measured.

## Bugs

- [An already locked texture could leave a pose without its pixels](bugs/port/locked-texture-first-pose.md)
