# Drawing performance checks

[Documentation](../../README.md) | [Testing](README.md)

Pig drawing diagnostics, motion capture and worker buffers, the GPU drawing option and line-edge drawing.

## Pig performance diagnostics

A severe slowdown was reported with a sow and her litter out ([reported bugs](https://github.com/PetzReframed/Reframed/issues/20)). It has
not been reproduced at that severity and is not resolved. This section states what the measurements established,
which changes came out of them, which candidates were rejected, and what remains unmeasured.

### How it is measured

- `tests/petz/check_browser_native_pig_performance.py` builds its pets with the port's adoption code
  (`tests/petz/build-test-pets.mjs`): `--subjects` takes roles, `sow`, `boar` and `maleDog` (a male Scottie, the
  control); the default is `sow`, and `--pose-packets` needs `--subjects sow`.
  It selects 20 and then 60 FPS through General Options (`--fps 20 60`; `--fps 20 40 60` adds the middle rate),
  measures a window of `--seconds` after a fixed settle, and writes its record to `--out`. It adds no source hooks, forced poses or random-number changes.
- Rates are reported only for a confirmed resident: `confirmedResidentCadence` requires the admitted writable pet's
  ID and scene at both ends of the window and at every sampled observation. An empty sample interval, a same-name
  replacement, a room change or a pet returning to the Case leaves the confirmed rates empty; the raw counters stay.
  A pet behind the Case door (states 13 to 16) and a read-only namesake do not confirm admission.
- The first Pick a Pet admission is measured separately: the first new-content frame after the click and the first
  poll that finds the named writable pet in the room. This part has fixture coverage only; no live entry-time
  measurement has been collected with it.
- A whole-pet replay can be captured for offline drawing comparisons. Choose a new folder outside the checkout: the
  two packets hold model and texture bytes and pixel crops of the playpen and are not to be committed.

  ```powershell
  python -m tests.petz.check_browser_native_pig_performance --subjects sow --fps 60 --seconds 20 --out <new folder> --pose-packets <replay folder>
  node tests/petz/replay-ballz-pose.mjs <replay folder>/mother.json
  node tests/petz/replay-ballz-pose.mjs <replay folder>/piglet.json
  ```

  The collector needs a resident sow and a resident piglet she carries. Each packet is bounded to 24 MiB of binary
  fields and 36 MiB of encoded text. The replay runs eight published-pose draws with the production replica; every
  draw must reproduce the native pixel crop, respect its underlay and leave the scratch bitmap blank. A capture run
  carries diagnostic overhead, so its frame rates are not comparable with an uninstrumented run.
  `tests/petz/browser-ballz-pose-replica-background.test.mjs` ("bounded pose packet") covers the packet form without
  assets: a 2 by 3 draw replays twice, a one-channel difference is rejected, and the packet stays under 16 KiB.

All figures below are from the worker runtime in headless Edge on a development PC, with a 1200 by 900 viewport and
a fixed 1024 by 768 workspace, natural behaviour, and windows of about 20 seconds unless stated. Each is one sample.

### Measured update rate

The game's target is 20 native updates per second (TPS); presentation at a selected 60 FPS adds in-between frames.

| Pets and room | Selected 20 FPS | Selected 60 FPS | Notes |
| --- | --- | --- | --- |
| One pig, Family Room and Back Yard | 19.96 to 19.98 TPS | | under a CPU profiler |
| Two pigs, both rooms | 19.81 to 20.08 TPS | 19.81 to 20.08 TPS, near 60 presented | under a CPU profiler |
| Two pigs, Back Yard, 120 seconds | | 19.56 TPS (17.87 to 20.45 over five-second intervals), about 56 presented FPS | 2,349 updates; a guest bunny arrived at 80 seconds |
| Sow and three piglets, Nursery, uninstrumented production page | 19.97 TPS | 19.86 TPS, 57.77 presented FPS | 400 and 398 updates; zero skipped native frames |
| Sow and three piglets, Nursery, cold sessions with saved files | 16.78 TPS | 14.69 TPS | earlier source revision; the windows before profiling began |
| Bunny mother and three young, Nursery, same conditions | 18.83 TPS | 18.38 TPS | |
| One pig, Family Room, same conditions | 18.68 TPS | 19.49 TPS | |
| One male cat, Family Room, same conditions | 19.82 TPS | 19.96 TPS | control |

The cold-session rows show the slowdown at a selected 20 FPS too, so in-between presentation alone does not explain
it. In the 120-second run native allocated bytes rose from about 60.94 MB to 67.96 MB as the guest and other actors
appeared; this is not evidence of a leak, and it does not show that every pig path is free of one. A separate audit
of the selected state-9 path ran 1,000 and 5,000 calls with constant native allocations and, after an explicit
garbage collection, retained only the final 248-byte temporary buffer.

The three presentation rates were also measured for a single sow and the control male Scottie, each alone in the
Family Room (`--subjects sow maleDog --fps 20 40 60 --seconds 20`). The run used the worker runtime in headless Edge
with the GPU drawing backend (ANGLE on the development PC's graphics card). Each value is one 20-second window of
about 400 updates. No frame was skipped.

| Pet, Family Room | Selected 20 FPS | Selected 40 FPS | Selected 60 FPS |
| --- | --- | --- | --- |
| Sow alone | 20.04 TPS, 19.99 presented | 19.96 TPS, 40.66 presented | 19.99 TPS, 59.36 presented |
| Male Scottie alone (control) | 19.98 TPS, 20.03 presented | 20.01 TPS, 45.36 presented | 19.95 TPS, 59.35 presented |

The mean update interval was 50 ms in every window. The longest single interval among the last 100 updates was 88 ms
for the sow at 20 FPS, and 61 to 73 ms otherwise. A second run of the same command gave 19.99 to 20.03 TPS in every
window, again with no skipped frame. At a selected 40 FPS the presented rate was 40.7 to 45.4 across the two runs,
a little above the selected rate, which was not investigated. With one pig the update rate stays at the target at all
three rates. These runs do not cover the reported case of a sow with her litter, or software drawing: the tool's
browser used the graphics card in both runs, and the tool has no option to turn GPU drawing off.

### Where the time goes

Instrumented samples of the sow and three piglets in the Nursery at 20 FPS, each a window of about 100 completed
updates. The timings include observer overhead and are synchronous wall durations, not CPU time; nested figures
overlap and must not be added.

- **One update.** The Application body (input, display acquisition, world update, display release) has a median of
  28.1 to 29.5 ms and a nearest-rank p95 of 35.8 to 40.9 ms. Per subject over twelve windows the median is 17.82 to
  21.58 ms for one pig, 29.22 to 33.13 ms for the sow with three piglets and 24.55 to 31.45 ms for the bunny mother
  with three young.
- **Inside the world update.** Of 2,885.7 ms for 100 updates, native publication takes 1,859.7 ms and the phase-8
  actor update 899.5 ms; input, history, ordering and collision, output collection and retirement together take
  about 116 ms.
- **Inside publication.** Of 2,001.1 ms for 101 updates, final actor drawing (with the dormant-weather AfterDraw)
  takes 1,863.2 ms, about 93%; final blits and clears 75.2 ms, background restoration 30.3 ms, region assembly 28.6 ms.
- **By actor.** Of 1,793.5 ms of actor callbacks in 100 updates, the four pigs take 1,468.2 ms (81.86%): the sow
  406.9 ms and each piglet 342 to 360 ms. The Case takes 228.6 ms, the Nursery props 46.5 ms, the Banner 30.3 ms, the
  Enchanted Box 15.2 ms. Each pig has one outer publication callback per update; none was held.
- **Inside Ballz drawing** (101 updates, four pigs):

  | Bucket | Calls | Total ms | ms per update |
  | --- | ---: | ---: | ---: |
  | Ballz body, inclusive | 404 | 1,520.760 | 15.057 |
  | Line lists | 25,351 | 587.680 | 5.819 |
  | Base circles | 26,159 | 273.830 | 2.711 |
  | PaintBall drawing | 7,070 | 195.955 | 1.940 |
  | Pen preparation | 26,159 | 185.590 | 1.838 |
  | Iris | 808 | 95.790 | 0.948 |

  A line-list call can skip lines already drawn or draw several segments; it is not a count of primitives.
- **Line work.** A draw of an adult or a piglet makes 88 line calls. An adult averages about 28,000 line-span pixel
  writes and 1,034 virtual calls; a piglet about 1,040 virtual calls with 7,469 to 9,052 pixel writes. Across 435
  draws there were 38,280 line calls and 38,000 surface calls, all on the fast path, with no checked fallback.
- **Scanlines.** Of 1,578,069 row visits by 38,704 raster calls, 454,583 (28.8%) are repeated visits of the same
  edge and row. This is an upper bound on redundant row work, not an estimate of a gain: keeping an endpoint can need
  two visits.
- **Extra draws.** In 100 updates the four pigs had 400 publications and 434 ScriptSprite draws. The 34 extra draws
  were nested under another selected actor's draw on the same destination, so partial-clip splitting is not their
  cause; the original route that draws a retained resource is the next lead. Repeated original draws can change
  BallState, textures and the random stream, so they cannot simply be skipped.
- **Worker snapshots.** With the sow's family at 20 and 60 FPS, 395 and 399 bitmap conversions were all sent, with at
  most one pending and no frame-sequence lag; conversion plus callback took a median of 0.10 and 0.14 ms. No backlog
  was observed, so a pacing change or extra staging copies are not justified by this sample.

### Changes that came out of these measurements

Port corrections, each with its test:

- **A pet picking up at the Enchanted Box or the Haunted Box.** State 24 calls the attachment's `+394` (`4fce8b`)
  and then the target's `+274` (`4fce9a`); State 18 does the same at `4fb9fc` and `4fba0b`. Both boxes inherit `+c`
  from `4b2670`, `+38` from `4a80a0` and `+18c` from `4206c0`, and their own `+274` bodies (`10002300`, `10002860`)
  are exactly `ret 4`.
  `tests/petz/native-pet-state-pickup-sprite.test.mjs`, `tests/petz/test_native_pet_state_pickup_sprite.py` and
  `tests/petz/test_native_haunted_box.py` cover it. On the page, `check_browser_native_selected_box_pickup.py`
  (with `native-selected-box-pickup-fixture.mjs`) selects one original BringSpriteToSprite goal for a sow at the
  stock Nursery Enchanted Box and observed State 24 calling `+274` on it and 40 healthy updates after (worker
  runtime). It now builds its family, a sow with three piglets in her file (`tests/petz/built_pets.py`). With that
  family its runs stopped before the instruction, with only two piglets left in the Nursery. The record of the
  second run shows why. The run is a first start, and the game brought the sow to the Case's Door by itself
  ([scene travel](../world/scene-travel.md#scene-travel-go-to-1)). At update 20 she was waiting there (state 14) and her
  first update had already brought out the three piglets. At update 24 the room was the Nursery, with her still
  asking at the Door (state 15). Nobody opened it. About 210 updates later she was gone, and the piglet whose ID she
  held five updates after her. The Case does not take a pet out in the Nursery, so the check could not take her out
  again. The check now lets the first 40 updates of the start pass and, finding the Nursery, goes to the Family Room
  with Go To, which puts the family away. There it takes the sow out with Pick A Pet, as the run that passed did. It
  also keeps the Case's original two slots (newborns come out with their mother, never through a slot) and presses
  Pick A Pet only while the sow is not out and the room is not the Nursery. When the admission times out, it records
  each change of the room and the pets, the messages shown, the roster and the Case's slots. It has not been run in
  this form. Not observed on the page: State 18 after the fix, the Haunted Box, a spontaneous selection, and the end
  of the Bring goal. `test_native_selected_box_generated_source.py` and `test_native_selected_box_acceptance.py` cover the
  checker's generated modules and its acceptance guards.
- **Pose jobs.** Admitting a verified job and an ordinary job no longer walks temporary task arrays, and taking six
  phases for three pets no longer builds six one-element arrays (`tests/petz/browser-ballz-pose-drawer.test.mjs`).
- **Late in-between replies.** At 40 FPS a midpoint reply that arrives after the native endpoint no longer causes a
  third raster write and frame count; at 60 FPS a late one-third pose leaves the displayed two-thirds pose alone
  (`tests/petz/browser-frame-presenter-poses.test.mjs`, 27 checks, CPU and unavailable-GPU paths).
- **GPU atlas.** For a multi-pet atlas that fits one row, a rear pet's reply no longer uploads the front pet's two
  unchanged planes (`tests/petz/browser-frame-gpu.test.mjs`, 25 tests against a simulated backend).
- **Services built once.** The breed Host's phase-eight update built two world traversal controllers per call and
  discarded one; the pet drawing service was built for every clipped paint; the default Ballz renderer and the rotated
  eyelid renderer were built per draw. Each now lives with its owner (`tests/petz/native-breed-construction.test.mjs`,
  `tests/petz/native-ballz-drawing.test.mjs`, `tests/petz/native-rotated-circle.test.mjs`). The eyelid renderer also
  reuses its views of fixed byte storage (nine DataViews for three draws became four); timed, that gave no
  consistent gain (ratios 0.52, 0.45, 1.47, 1.23).
- **Line outlines.** A six-pixel Ballz line with two horizontal outlines uses three palette fills on separate
  buffers, down from thirteen (`tests/petz/native-ballz-line-seventeenth-fast.test.mjs`). The row's own fill is
  made by the [line pixel stage](../performance/ballz-drawing.md#line-rows-as-a-pixel-stage), so the test counts the
  kernel's two, one for each outline.

These tests count operations and compare pixels in fixtures. None of them measures the frame time of a live pig.

### Candidates tried and rejected

Each candidate reproduced the baseline's pixels, native state, random stream and fault behaviour in its parity
checks, and was then timed against the baseline in alternating order. Production code is unchanged by all of them.

| Candidate | Result |
| --- | --- |
| Four-byte textured span writes instead of three byte writes | Slower at every width from 8 to 96 pixels (at 38 pixels: 333 ns against 154 ns) |
| PaintBall pen descriptor cached across rows | 1.05 to 3.56 times the baseline time in four batches |
| Dispatch metadata attached to a private polygon frame for line surfaces | 1.585, 2.064, 0.745, 0.662 times the baseline: no consistent gain |
| Four palette entries packed into three 32-bit writes for indexed spans | 1.00 to 5.65 times the baseline |
| Overlapping 32-bit indexed write | Short spans 0.79 to 0.96, mixed widths 2.99 to 5.56, long spans 1.75 to 2.30 times the baseline |
| Horizontal-only endpoint shortcut in the edge raster | At most 4.9% of row visits removable; the representative edge mix ran 24.99% slower |
| Edge raster in WebAssembly | Slower in both blocks (raw ratio 2.133, with 11.9% baseline drift, so not a precise figure) |
| Texture-span view, alias and mode checks once per primitive instead of per row | Mean draw 0.775 and 0.713 ms against 0.643 and 0.660 ms |
| Receiver alignment classified once per line | 0.756 and 0.728 ms against 0.677 and 0.643 ms |
| Word stores for solid palette spans of 16 pixels or more | 0.819 and 0.733 ms against 0.680 and 0.680 ms |
| A DataView for the 148-byte surface-line frame | 0.828 and 0.750 ms against 0.708 and 0.743 ms: no reliable gain |
| Shared arithmetic for equal-width surfaces | Not timed: its screen failed a workload precondition. 20.95% of surfaces (7,929 of 37,845) are equal-width |

The timing fixtures use seeded native drawing or synthetic widths, not a pig's anatomy, and are small samples.

### Not established

Sustained performance over long sessions, the cost of a held pet, input latency, fullscreen, a player's long-lived
room, any device other than the development PC, and a speedup from any change above. A matched comparison of a
mother with her litter against a control was not completed: carried young move into their mother's Host
(`AttachSprite`), and the residency guard then rejects the window.

## Motion capture and worker buffer ownership

`browser-frame-motion.js` retains pixel-layer buffers only for sliding actors;
static paint still updates ownership for exact foreground occlusion. The worker
bridge transfers independently owned motion buffers, deduplicating ArrayBuffer
identities. Pose buffers remain unchanged.

Three cases in
`tests/petz/browser-frame-motion-static-layers.test.mjs` fail on the former static
payload and pass with the change. JS, scalar WASM and SIMD checks cover static
occlusion, bottom-up padded rows, exact phase pixels and overlay movement.
Existing tests cover signed origins, the full Case panel, pose exclusions and
animation-frame crop changes. A comparison with the earlier payload passes seven
differential cases, including 100 sparse paint patterns.

`tests/petz/browser-worker-motion-transfer.test.mjs` checks actual structured-clone
detachment and subsequent captures: live bitmap and WASM scratch remain usable,
Case slide metadata survives, duplicate buffers transfer once, and retained
pose data stays attached. Reversed asynchronous bitmap completion sends only
the current frame and closes stale images.

A recorded motion patch of a bunny mother
contains 771,127 bytes of static mask/color/underlay data. Omitting those layers
reduces its layer payload from 891,170 to 120,043 bytes; the 45,936-byte ownership
map is unchanged. This is a same-frame payload calculation, not an FPS result.
Native rendering/kernel code is unchanged.

The worker check runs one fresh context per saved pet, with Case
admission and General Options FPS changes, unprofiled timing, source and input
hashes, residency samples and a Close with no owners. It first disables pet autosave through General Options
and rejects a timed phase during which autosave was attempted or pending.

```powershell
python -m tests.petz.check_browser_native_pig_performance --subjects sow --fps 20 60 --seconds 60 --out <new folder>
```

`--web-root` selects an independently copied source tree for comparison. The
baseline and the implementation both pass, with unchanged
sources and inputs, resident subjects throughout and no owners at Close:

| Subject / selected FPS | Before TPS / presented FPS | After TPS / presented FPS |
| --- | ---: | ---: |
| The pig, Family Room / 20 | 19.99 / 19.99 | 19.94 / 19.94 |
| The pig, Family Room / 60 | 19.91 / 57.49 | 19.95 / 59.06 |
| The sow with three piglets, Nursery / 20 | 18.56 / 18.57 | 18.74 / 18.75 |
| The sow with three piglets, Nursery / 60 | 18.53 / 54.77 | 18.54 / 54.65 |

These sequential natural-behavior windows do not establish a sow cadence gain.
The pig's higher presented FPS is an observation, not a general speed guarantee.
Static payload savings and buffer-transfer ownership are deterministic; live
cadence depends on the workload. The reported Pig slowdown remains open. No
native-kernel performance improvement is claimed.

## GPU drawing option

General Options > Use GPU drawing ([GPU drawing option](../engine/rendering.md#gpu-drawing-option))
is checked in three layers. Every browser run uses Chromium's software WebGL
only.

**No hardware GPU in these checks.** `tests/petz/check_browser_gpu_drawing.py`
launches headless Edge with `--disable-gpu --use-angle=swiftshader
--enable-unsafe-swiftshader` and has no option to do otherwise. In that
browser the product's GPU detection answers "no GPU", which the check asserts
and uses for the no-GPU case. For the "GPU detected" case the page's
`getContext` is wrapped so that the detection's own request (the only one
made with `failIfMajorPerformanceCaveat`) is answered by a stand-in object
that reports a hardware renderer name and counts its release. No context is
created for it and no hardware is involved; the drawing that follows still
runs on the software WebGL, so the overlay reads `GPU on (software
renderer)` there. Its first step
is a context probe on `about:blank`: the WebGL2 renderer string must name
SwiftShader, and the browser's own feature status must report software
compositing and list no other device; otherwise it stops before drawing
anything. Recorded probe (`software-renderer.json`): renderer `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`,
`gpu_compositing: disabled_software`, `webgl: enabled_readback`.

**Node** (`node --test tests/petz/browser-frame-gpu.test.mjs`, 14 tests, no WebGL):

- The drawing order the backend hands to the context is executed in JavaScript
  with the shaders' comparisons and compared with `composeBrowserFrameMotion`
  and `composeBrowserFramePoses` on 240 generated frames and the built-in
  sample at phases 0, 1/3, 1/2, 2/3, 1 and 1.5: 1,248 motion and 966 pose
  compositions, byte for byte. The generator
  (`tests/petz/browser-frame-gpu-fixture.js`) builds frames as the capture does
  (actors painted in depth order, each with mask, colour, underlay and slide;
  pets with published pixels, underlay and in-between poses) and frames of
  independent random bytes, with rectangles beyond the display, depths past
  255, static layers and pets without a pose for a phase.
- A recording stand-in for the context covers start-up (the sample composed
  three times, each read back from the context and from a 2D canvas), one
  upload per frame, the draw and upload counts, the copy to the visible
  canvas, the compared first compositions and a one-bit difference in either
  readback.
- Stepping aside: no context, a context that throws, a program that does not
  link, a WebGL error at start and after an allocation, a throwing draw, a
  lost context noticed before the event and during the copy, restoration
  (with the check run again), frames beyond the limits, malformed buffers
  and dispose. None throws; each leaves the phase to the canvas path.
- The presenter with the option absent, off, or on without a context makes
  the same `drawImage` and `putImageData` calls with the same bytes. With a
  working context it makes none of the `putImageData` calls; after a context
  loss between two animation frames it composes the phase showing again by
  the canvas path; switched off it releases the context. With the real
  setting on by default (a GPU detected, nothing stored), a backend with no
  context, a throwing context, a program that does not link, a WebGL error
  at start, a wrong start picture or a context lost at start leaves every
  phase to the canvas path with the same calls and bytes, throws nothing and
  stores nothing; without a detected GPU no backend is created, also with a
  stored `true`.
- Detection (`web/petz/browser-gpu-detection.js`) against stand-in contexts: ten
  hardware renderer names give "GPU", each with one 1 by 1 context requested
  with `failIfMajorPerformanceCaveat` and released; fourteen software names
  (SwiftShader, llvmpipe, lavapipe, softpipe, swrast, Basic Render Driver,
  Basic Display Adapter, WARP, "software" names, GDI Generic) give "no GPU",
  and the backend's `software` flag agrees on each; a context refused under
  the caveat request (not asked for again without it), no context, a
  throwing `getContext`, a lost context, a throwing `getExtension` or
  `getParameter` (still released), an empty or non-text name and a window
  without a document all give "no GPU" without throwing; a hidden name
  (`RENDERER` only) is judged by the same list.
- The three stored states: without a key the setting follows the detection
  (run once, at the first read; not at all for a stored `false` until
  `available` is read) and writes nothing, also when the default is ticked
  again; a choice writes `true` or `false` and notifies once; without a GPU
  nothing can be chosen and a stored `true` stays stored but unused;
  `choose(null)` removes the key; a detection that throws or answers
  anything but `true`, a stored value that is no choice and a storage that
  throws are all handled.
- The check box sits in the unchanged Display group under
  `petz-port.gpu-drawing`. With a GPU and no key it is ticked; unticking
  applies at once, Cancel returns to no key, OK keeps `false`, OK without a
  change stores nothing. Without a GPU it is unticked, disabled, greyed and
  not focusable for each stored state. A disabled key shows the default or
  the stored choice and cannot change it; a hidden key leaves it out. The
  worker's copy of the setting posts `false` and then `null` for untick and
  Cancel, and the page's setting ends with no key. Reset removes the key;
  the overlay shows the backend only with a note; both runtimes pass the
  option and the state, and the server serves both modules.

**Browser** (`python tests/petz/check_browser_gpu_drawing.py --runtime main|worker
--out <new folder>`; own server, `PETZ_FPS` 60, the game makes its own pet):

- Both backends on the same frames, on a page of the game's origin that does
  not run the game: 120 generated frames at 640 by 480, phase by phase (1/3,
  2/3 and 1, or 1/2 and 1). After each of the 457 compositions the WebGL
  context's pixels, read back, equal the canvas path's bytes, and after each
  of the 300 phases a 2D canvas presented through the GPU path equals one
  presented through the canvas path. 24 of the frames have fully transparent
  display pixels. In the worker runtime the same comparison runs on frames
  recorded from the running game (the frame and pose messages the worker
  sent while a pet and the cursor moved): 90 updates at 1020 by 718, 270 compositions (24 motion, 246 pose), none different. Later runs,
  with the option on by default: 90 updates with 207 motion
  and 75 pose compositions, none different; and, while other checks
  loaded the machine (the game ran at 13 to 18 updates a second, which
  leaves no time for in-between poses), 90 updates with 270 motion
  compositions and no pose, none different.
- Late replies for two pets on a 4 by 1 header, on that page: the header, the
  front pet's reply, the rear pet's reply and a new publication in recycled
  buffers upload 5, 2, 4 and 9 planes, and each phase equals the canvas path.
  The rear reply uploads the two poses' colour and mask; the erase planes keep
  their slots ahead of the poses (the [GPU atlas](#changes-that-came-out-of-these-measurements)
  change).
- The product's detection, called on that page: "no GPU", one 1 by 1 context
  request, the context released, 6 to 8 ms. Edge with
  `--enable-unsafe-swiftshader` grants the context despite
  `failIfMajorPerformanceCaveat`; the SwiftShader name excludes it.
- Scaled output: the two presented canvases under CSS scales 0.4, 0.62, 1.25,
  1.5 and 2 give byte-identical screenshots at an in-between phase. Display
  scaling is the browser's, of the same 2D canvas element in both paths; the
  presenter itself never scales.
- Failures, each ending in the canvas path with the same picture: no WebGL2
  context, an injected WebGL error (then for good, with the context released),
  a failed picture check, a throwing call, a frame beyond the limits (that
  frame only), `WEBGL_lose_context` loss and restoration, dispose.
- The game without a GPU, on each runtime, with the detection as this
  browser answers it: one detection request and nothing left of it, no WebGL
  context, `rateCounters().drawing` `null`, nothing stored. In General
  Options the check box is unticked, disabled and greyed, and a forced click
  does not tick it. Frames are presented by the canvas path (93 presented
  frames over 90 updates on the main runtime, 229 over 85 on the worker
  runtime) and, paused, the visible canvas equals the game's backing canvas.
  With `petz-port.gpu-drawing` set to `true` before a reload all of that is
  the same and the key still holds `true`.
- The game with a GPU detected (the stand-in above), on each runtime. First
  start with nothing stored: `rateCounters().drawing` reports the `gpu`
  backend, one WebGL context exists, the key is absent and the check box is
  ticked. Unticking it stops GPU drawing at once and writes `false`; Cancel
  removes the key and GPU drawing resumes. OK with the overlay switched on
  and the check box left ticked writes nothing. The overlay shows `GPU on
  (software renderer)`. The backend's own comparisons with the canvas path
  pass for the first 32 compositions each time the option is switched on
  (three times) and after the restoration: 128 compared live compositions on
  each runtime, none different. With the game paused, the visible canvas
  equals the game's backing canvas (1020 by 718, every pixel) in each state.
  `loseContext()` on the live context: the overlay shows `GPU off: context
  lost`, frames keep being presented (90 presented frames over 90 updates on
  the main runtime, 176 over 66 on the worker runtime) and the paused picture
  still equals the backing; `restoreContext()`: GPU drawing resumes on the
  same context. A context that reports a WebGL error from its first call:
  `GPU off: WebGL error`, same picture, no page error. The stored `true`
  survives a reload; the option is then unticked, and after another reload
  no WebGL context is created, the canvas path presents and the check box is
  unticked and free to change.

Results, headless Edge 157.0.4341.46, software renderer: both
runtimes pass, with screenshots of General Options in each state, the overlay in each state and
the scaled canvases. `tests/petz/check_browser_options_panels.py` and
`tests/petz/check_browser_mobile_general_options.py` pass on both runtimes with
the unticked, disabled check box their browser gives (390 by 844 and 844 by
390 in the phone check).

Not covered: any hardware GPU (pixel identity there rests on the built-in
checks, and speed was not measured), the detection's answer and its cost on
a hardware GPU (the "GPU detected" branch ran only with the stand-in),
browsers other than Chromium, and a context lost by a real GPU reset rather
than `WEBGL_lose_context`. The frame rates the overlay shows in these runs
come from the software renderer on a shared machine and are not results.

To try it on a hardware GPU: start the game in a browser with nothing stored
for the site and open General Options. Use GPU drawing must be ticked
without having been touched; set Presentation FPS 60 and Show FPS / TPS
overlay, then OK. The overlay must read `GPU on`
(not `software renderer`, not `GPU off`). Compare the overlay's FPS and TPS,
and the page thread in the browser's performance panel, with the option on
and off in the same scene with pets moving. Read the counters from the module
loaded by the page so the same check works with a release build:

```js
const entryModule = await import(document.getElementById('game-entry').src);
entryModule.applicationSession.runtime.rateCounters().drawing
```

The result includes the renderer string and the number of successful comparisons.
The default verification budget is exhausted at `checked: 32`.

## Horizontal line-edge candidate

The horizontal-endpoint shortcut is rejected. A guarded whole-kernel
comparison was 5.12% slower, with all
four paired rounds regressing, and a representative scan mix was 24.99% slower. These are component
measurements, not browser gameplay timings.

A later form passed 112 scan cases,
48 kernel comparisons and 12 surface-line tests, but omitted the integrity guard
needed to preserve intermediate-write failures when DataView methods are
replaced, so those tests do not establish complete fault parity. A
synthetic long rectangle's reduction from 544 visits to 36 does not outweigh the
whole-draw regression.

A census of the original Pig drawing (worker runtime)
counted 1,578,069 edge visits over 100 updates and four Pig actors. Horizontal
edges accounted for 131,706 visits (8.35%) across 26,989 edges. It holds
aggregate counts, not replayable coordinates. The runtime files are unchanged,
and the [pig slowdown](https://github.com/PetzReframed/Reframed/issues/20) remains open. This endpoint shortcut should not be tried
again without materially different evidence.

A variant that coalesces visits of the same row also fails a
read-only parity review: its guard can accept a replaced DataView prototype
setter, while skipping the intermediate write at which the original would
throw. Its scalar loop still visits every edge step and adds guards and allocation.
The census counts 349,866 repeated non-horizontal row visits (22.17% of all
visits), but that count does not measure recoverable frame time; no timing was taken for this variant.

## Bugs

- [A pet picking up at the Enchanted Box or Haunted Box stopped the game](../pets/bugs/port/picking-up-at-the-enchanted-or-haunted-box-stopped-the-game.md) (port): The pickup states had no route for the two box classes.
