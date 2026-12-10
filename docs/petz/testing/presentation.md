# Presentation and pose worker checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the pose drawing worker, the worker runtime, pose replicas, presentation buffers and the
allocations of the drawing path. The design is described in [Presentation](../performance/presentation.md) and
[the worker runtime](../engine/worker-runtime.md), which also holds the measurements.

The allocation sections below share one limit: a test that counts typed-array views, Sets or arrays made by a
function establishes that the allocation is gone and that bytes and order are unchanged. It is not a measurement
of collected memory, garbage-collection work, frame time or frame rate.

## Pose drawing worker checks

For [the pose drawing worker](../engine/worker-runtime.md#pose-drawing-worker). The tests
make their own pets: built by port code in Node, adopted in the Adoption
Center in the browser.

Node, with the imported originals (`PETZ_GAME_DIR`), not in the CI list:

- `tests/petz/browser-ballz-pose-replica-original.test.mjs`: pixel identity of the
  replica with the current renderer for the same poses, in one thread. For a pig
  pair, a bunny pair, a cat pair and a dog pair, after every update both
  renderers draw the published pose and, on a continuous step, the poses at
  1/3 and 2/3 from the same snapshots. Every pixel `render()`'s mask holds must be in the replica's
  mask, every pixel the replica wrote must have `render()`'s colour, the
  published pose must equal the native pixels, and the replica's bitmap must
  be blank again. A job that had to ask for copies is not compared (the worker
  gives no pose for it). The only draw the replica may refuse is the clip
  effect's temporary surface. Recorded run (80 updates a pair: pigs 218 poses compared, 66 in-between and 152 published; bunnies 253, 102 and 151; cats 273, 122 and 151; dogs 226, 74 and 152; no differing pixel; two learning jobs a pair; the clip effect refused six or seven times at the start of each run). The four pairs run in one process, whose private memory peaked at 4.95 GB (each pair's world stays until the process ends); `PETZ_POSE_REPLICA_SPECIES=bunny` runs one pair (1.94 GB).
- `tests/petz/native-ballz-pose-worker-original.test.mjs`: the simulation is
  unchanged. The producer's capture, the jobs, the worker's questions and the
  game's answers run in one thread and cross as structured clones. Two pigs
  run 60 updates twice, with capture off and with every step going to the
  drawer: the back surface after every update, every shared random value and
  the goal/plan frequencies are identical; poses are delivered at 1/3 and 2/3
  and every published pose drawn as a self-check equals the native pixels
  (pigs: 54 poses, 3 self-checks, no mismatch; with the cat pair: 96 poses, 5 self-checks, no mismatch; with the bunny pair: 58 poses in one run and 74 in another, 3 self-checks, no mismatch; a pet the drawer refused is left alone for two seconds of real time, so the number of poses follows the machine's speed). `PETZ_POSE_WORKER_SPECIES=bunny`, `cat` or `dog` runs the other pairs. In every run the drawer holds a third replica: another sprite of the room comes to the same Ballz draw at about the eighteenth update (in the single-cat room of the carried-pet test that sprite is the stray that walks in; in the browser sessions a sprite with a mouse's ID has jobs too).
  A second test forces other orders of the exchange, for 150 updates, twice.
  In both runs the clock the game's side reads for a pet's expiry jumps past
  it at every update, so each sweep forgets every pet not yet captured in
  that update: pets are learned again and again under new numbers, up to
  three in one update, with a job or a question of the old number still on
  its way. The second run also holds back the game's answer to the last
  question of each learning, and to every later question, until that pet's
  next job has been posted, and hands the drawer the job and then the answer
  before it draws. No self-check may fail in either run, the back surface
  after every update must be the same, and every pose the second run
  delivers must be the first run's pose for the same step (a step is known
  by its two snapshots). Recorded run: pigs 13 forgets, 10 answers
  behind a job taken before them, 58 poses compared; bunnies 11, 12 and 134;
  cats 13, 14 and 296; dogs 12, 15 and 202; 10 to 18 self-checks a run, none
  failed, no pose differed. This test passes on the drawer without the rule
  for a waiting job too (28 and 31 jobs drawn from mixed bytes in 300
  updates of the cat and the dog pair, no pixel different): in the fixture
  the copy that comes late does not change the picture, so the rule itself
  is held by the drawer's unit test.
  A third test makes the renderer's screen surface anew at update 80 of 130
  (as the application's start makes it), so every pet's destination becomes
  another surface while its replica lives: the replicas must ask for the new
  surface, pass a self-check on it and deliver poses again, with none
  failing (pigs: questions 65 to 83, self-checks 5 to 6, poses 80 to 94). A
  replica that kept reading the first bitmap it knew fails here (three
  failed self-checks with the dog pair).
- `tests/petz/browser-ballz-pose-replica-changes-original.test.mjs`: the replica
  after a pet's drawing data changed in place, with the same comparisons
  after every update. A cat pair runs 30 updates with whole replicas, then
  the game's own code changes one cat and the updates go on: every colour
  group painted (`SetGroupColor`) and later wiped clean (`DoRestorePetColor`);
  the age raised from 33 to 70 to 100 with the LnZ, the Ballz geometry and
  the appearance rebuilt (`UpdateLinezFileStuff`), the LnZ rewritten in its
  own allocation; the palette's shade bands swapped in place by the test.
  Every pose compared after each change is `render()`'s and the native
  pixels, from the first job on, with no copy asked for again after the paint
  and the palette. Every block a native draw locked is kept and compared
  after every update: none changed. In the last case the test writes the
  pet's texture blocks itself: every published pose then differs from the
  native pixels, which is the worker's self-check, and replicas learned again
  are right. Recorded run (30 updates a stage): painted 130 poses
  compared, wiped clean 64; age 70 113, age 100 63; palette 130; 57 blocks
  locked in each test, none changed by the game; blocks written by the test,
  60 of 60 published poses unlike the native pixels, then 118 compared after
  learning again.
- `tests/petz/native-ballz-pose-frames-original.test.mjs`: the gate of the current
  renderer passes unchanged (146 renders, 120 exact current-pose renders,
  468 shared random draws), and a second test holds a pet drawn inside its
  carrier's draw
  ([pose-level frames](../performance/presentation.md#pose-level-in-between-frames)).

The bunny pair is built as the other pairs are. Two reports stood between the
Node fixture and a bunny, both diagnostics in the game: the LnZ age average's
warning (a young bunny's kit and adult LnZ differ in a project row; a pig's
agree), which `tests/petz/native-saved-pet-world-fixture.js` answers as the game
does, and a recording Bunny.cat's sound list names that never shipped
(`none.wav`), which the two pose tests let through and nothing else.

Node, asset-free, in the CI list:

- `tests/petz/browser-ballz-pose-link.test.mjs`: where the worker is allowed (four
  processors, a module worker, no `?poseWorker=off`), the named module worker,
  and the link: one request, live from ready until a failure, posts only while
  live, poses are left to the page;
- `tests/petz/browser-ballz-pose-drawer.test.mjs`: the worker's order of work with
  a scripted replica: first phases before second phases, a job seen between
  two draws, replaced and stale jobs dropped, the question and answer study
  with no pose for that job, an answer with nothing new, a refused draw, the
  self-check's two outcomes (the report of a passed one names its job), a
  job that waited while an answer taught the replica (it only teaches: no
  pose and no comparison from a copy it has no bytes for), the replica after
  a failed self-check (the pet's jobs on their way give no pose and their
  buffers go back), forget, and the comparison with the native pixels;
- `tests/petz/browser-frame-presenter-poses.test.mjs`: a pose that follows its
  header is composed for its phase with `composeBrowserFramePoses`' bytes;
  poses, header and frame in any order; a pose of a replaced frame is not
  shown and is counted when let go; poses without keys keep the earlier rule;
- `tests/petz/native-runtime-memory-replica-options.test.mjs`: a heap without the
  two options numbers and resolves as before; `firstToken`;
  `unresolvedPointer` is asked for unknown words only; a value named with
  another heap's token resolves by it.

Node, asset-free, not in the CI list:

- `tests/petz/browser-frame-producer-pose-worker.test.mjs`: the frame producer
  beside a live link, with a pet the worker does not draw (captured for this
  thread, no job). Its header goes with the frame, with a key and no poses,
  and its two poses are drawn here and follow one by one with that key;
  without budget for the two draws it has no header and the frame is still
  published; the worker's reports are counted and a mismatch makes it forget
  the pet; a link that is not live is asked for at the twentieth publication
  with room, and until then a frame's poses go together as before. Two more
  tests run the capture itself (`observe`, `drawn` and the game's side of
  the replica) over a heap of plain byte arrays. A pet whose self-check
  failed is captured for this thread at once and for 60 s, then for the
  worker again under a new number with a self-check in its first job; a
  passed self-check does not end that trial; after a second failure the pet
  is captured for this thread for good, while another pet stays with the
  worker throughout. And the comparison is asked for with every job until
  the worker reports one compared. The four producer tests wait for a
  publication's deferred work on its own order, not on a time: the producer
  publishes in a microtask and draws the poses in a 0 ms timer it sets there,
  and the test sets its own 0 ms timer after that microtask; timers of one
  delay run in the order they were set. (A 5 ms timer set before the
  publication could end first, because a timer's time is read when it is set;
  with the publication slowed by 8 ms that earlier wait failed, and the ordered
  wait does not, also with the machine at full load.)

On the drawer, the game's side of the replica and the frame producer as they
were before these rules, the tests of the waiting job, the failed replica,
the report's job, the minute on the game's thread and the repeated
comparison fail and the other twelve of these two files pass.

Browser, headless Edge without GPU, its own server and port:

- `tests/petz/check_browser_pose_worker.py --runtime worker|main`: a cat and a dog
  are adopted and walk about the Family Room at 60 FPS. On a page that sees
  eight processors the worker is asked for, started and ready; jobs leave,
  poses reach the page and are joined to showing frames; every self-check
  passes (verified above 0, mismatches 0); no script error; a clean native
  Close. On a second page that sees two processors no pose worker exists and
  the game's side reports none. Both runtimes passed (the
  worker runtime four times, the main-thread runtime three times). The last
  main-thread run is on the final code, on a machine that was not quiet. With
  eight processors the worker was live: 325 jobs, 17 self-checks, no
  mismatch, capture on in 161 of 204 publications, 39.13 new-content frames
  a second, 19.80 updates a second at 54% machine load. With two processors
  there was no pose worker: capture on in 34 of 206 publications, 19.69
  new-content frames a second, 19.61 updates a second at 73% load. These are
  one session a page at different loads, not a comparison. Both runtimes
  passed once more with the capture's rule for a pet drawn inside another's
  draw and the check's counters for each pet (worker runtime: 349 jobs, 16
  self-checks; main-thread runtime: 395 jobs, 17 self-checks; no mismatch),
  and once more with the rules for a waiting job, a failed self-check and a
  new destination (worker runtime at 57% machine load: 453 jobs, 20 self-checks, capture on in 191 of 203 publications, 19.99 updates a second, 898 poses joined on the page; main-thread runtime at 60%: 342 jobs, 12 self-checks, 161 of 205, 19.14 updates a second, 578 poses joined and 22 dropped; no mismatch, and no pose worker on the pages that see two processors). `--alternate N`
  runs N pairs of pages instead, two processors then eight, and records every
  update's time: the comparison of the two rules in
  [the measurements](../engine/worker-runtime.md#pose-drawing-worker), which also list
  every session. `--runtime worker --alternate 6` ran twice
  and passed both times: on a loaded machine, and with no other job running.
  The dog of these sessions wears a flat clothing row of its breed's own, so
  every one of them had a pet with a garment's textures drawn by the worker.
- `--scene refused` (either runtime): a pet the worker refuses beside one it
  draws. With the cat and the dog out and drawn by the worker, one of them is
  put back into the Case (the removal virtual; noted) and comes out again
  through the command a Pick A Pet row posts. While it is clipped at the
  Case's edge the worker must report it unsupported; its draws must be
  captured for the game's thread while it is held back and for the worker
  again afterwards; the other pet's jobs must go on; no self-check may fail;
  poses must keep joining frames on the page; and the frames published must
  be the frames presented and skipped. A job needs two captured updates in a
  row within the second the clip lasts, so the trip is repeated (eight at
  most) until one was refused. The check's hook counts, for each pet, the
  draws captured for the worker and for the game's thread and the jobs that
  left, and the poses the game's thread drew.
- `--scene dressed` (either runtime): a Chinchilla Persian with the breed's
  bow (an added clothing row; her LnZ seed is chosen at its load, and a
  session in which she has no bow all the same is started again) beside a cat
  without clothes. Both must be drawn by the worker, with jobs of each and
  self-checks passing; then the bow is taken off in place
  (`Clothing::RemoveItemFromPet`, called without making the garment for the
  cursor; noted) and two more self-checks must pass with none failing.

Both scenes passed in both runtimes, on a machine other jobs
kept at 58 to 74% load during these windows, with the check's own processes
at above-normal priority:

| Scene | Runtime | Captured draws for the worker / for the game's thread / jobs | Reported unsupported | Self-checks passed / failed | Poses joined on the page (dropped) | Frames published / presented / skipped |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| refused | worker | the pet that came out 115 / 23 / 60; the other 148 / 0 / 60 | 2 | 6 / 0 | 235 (0) | 262 / 263 / 0 |
| refused | main | the pet that came out 152 / 16 / 108; the other 176 / 0 / 69 | 1 | 11 / 0 | 361 (26) | 280 / 281 / 0 |
| dressed, with the bow | worker | the cat with the bow 150 / 0 / 110; the other 150 / 0 / 90 | 0 | 12 / 0 | 580 (0) | 201 / 202 / 0 |
| dressed, bow taken off | worker | 62 / 0 / 34; the other 62 / 0 / 24 | 0 | 6 / 0 | 126 (0) | 122 / 122 / 0 |
| dressed, with the bow | main | the cat with the bow 172 / 0 / 143; the other 172 / 0 / 147 | 0 | 11 / 0 | 524 (32) | 202 / 201 / 0 |
| dressed, bow taken off | main | 126 / 0 / 122; the other 126 / 0 / 112 | 0 | 8 / 0 | 429 (5) | 131 / 131 / 0 |

The pet that came out was clipped and refused on its first trip in every
run. A frame in flight at either end of a window is the difference of one
between published and presented. A dropped pose arrived after its frame was
replaced. While the refused pet was held back the game's thread drew two
in-between poses for it on the worker runtime and none on the main-thread
runtime: the earlier budget rule seldom had room on that machine, so in the
browser that path is run but hardly loaded, and
`tests/petz/browser-frame-producer-pose-worker.test.mjs` holds it. On a machine at
87 to 100% load without the priority the scenes could not run: the worker was
not asked for, or was live with capture on in 9 of 2,807 publications.

The worker's memory was read in two sessions of about four minutes, with two
and with four adopted pets out on the worker runtime (the pose worker's own isolate through
the DevTools protocol, with a forced collection at the start and the end; a one-off
measurement, not a tracked check). It
did not grow; the figures are with
[the measurements](../engine/worker-runtime.md#pose-drawing-worker). The two-pet session
had a failed self-check, one of 87, and a later session of its shape on a
machine at 87 to 100% load had another, one of 131; the limits there say what is
and is not known about them.

Not established: the picture on a hardware GPU (every run used the software
renderer; the GPU option composes the same pose data and has its own built-in
comparison), a real phone, the real release build with the worker's entry
(only the release compiler's fixtures ran), a Docker image and the hosted
workflow. A dressed pet against `render()`: the Node fixture loads no Clothes
modules, so a pet with a clothing row cannot be built there, and the dressed
scene rests on the worker's self-checks in a browser. A garment put on from
the clothes closet. A pet that holds a toy (the refusal exercised in a
browser is the clip effect; the hold is the same report from the drawer,
which the drawer's unit test scripts). A breed with its own palette.

The updates with the worker, on the worker runtime: with no other job on the
machine, six alternating sessions a rule with an adopted cat and dog show no
slowdown (updates a second 19.99 to 20.01 with the worker and 19.90 to 20.01
under the earlier rule; updates above 50 ms 0 to 3 of 200 against 0 to 5).
On a loaded machine the same run detects no difference at six sessions a
rule, with medians that lean against the worker; both rules degrade there.
That is one desktop machine and two pets. With four adopted pets out, three
alternating sessions a rule on a shared machine detect no difference (updates
above 50 ms 27 to 53 of 200 with the worker and 4 to 122 under the earlier
rule; the update's median is 37 to 52 ms under either). The rules were not
compared with four pets on a quiet machine, on the main-thread runtime, on a
hardware GPU or on a phone. Sessions are natural behaviour, and all but the
quiet-machine comparison ran on a shared machine, so rows differ in what the
pets did.
The frame producer's own timing test
(`tests/petz/browser-frame-producer.test.mjs`, real timers) uses the same ordered
wait as the pose worker's producer tests (see above), because its earlier 5 ms
wait failed on a loaded machine.

## Worker runtime checks

The worker runtime is the page default. The page, persistence and close checks
take `--worker` to open `/petz/`; otherwise they open `/petz/?runtime=main`. The page
check also accepts `--skip-pregame`. The checks ignore dialogs without a
native dialog id, because the splash window is visible while a worker
Application loads. They also wait for the stopped snapshot that the worker
publishes after `stop()`.

Native inspection goes through `tests/petz/native_application_context.py`.
`native(page, source)` evaluates `(R, C, G, arg) => ...` where the Application
runs: the page on the main thread, or the worker through Playwright's
`page.workers`. `R` is the runtime with `owners`, `C` is the persistence
fixture module and `G` is that context's global. `load_native_fixtures(page)`
imports the fixtures before a check goes offline.
`check_browser_native_adoption_flow.py` and
`check_browser_native_two_pet_persistence.py` also take `--worker`, and they
pass in both runtimes. The two-pet diagnostic reinforcement trace
(`PETZ_TWO_PET_REINFORCEMENT_TRACE=1`) still requires the main-thread runtime.
On a machine at 100% CPU, the two-pet check's fixed 15 s probe and
browser-close bounds can expire in either runtime. That failure appears as
`Bounded browser close failed` with no check output; rerun the check when the
load is lower.

`check_browser_application_startup.py --worker` runs the startup fixture in a
dedicated worker through the production page bridge
(`tests/petz/browser-application-startup-worker.js`). With `--virtual-time`, the
main-thread and worker runs gave the same final display hash, `1837185183`.
That shows the worker's OffscreenCanvas display, text and blit paths produce
identical pixels.

`check_browser_native_application_page.py --worker --fps N` (N = 20, 40, 60)
serves `PETZ_FPS=N`. General Options' Presentation FPS is checked by
`check_browser_general_options_port_settings` (below).
`tests/petz/browser-frame-rate-setting.test.mjs` covers live switching,
persistence, the `PETZ_FPS` default and invalid stored values,
`browser-general-options-extension.test.mjs` the control and its
hidden/disabled keys, and `browser-frame-motion` phase timing per rate,
including 144 Hz sampling.

`tests/petz/native-ballz-pose-frames-original.test.mjs` is the pose-frame gate.
It runs the original cat pair twice, with and without in-between pose renders
after every update. Goal/plan frequencies, per-update back-surface hashes, the
shared random sequence and `.pet` save bytes must be identical, and each
current-pose render must reproduce the native pet pixels exactly.
`PETZ_POSE_FRAME_UPDATES` sets the update count (default 60). The run takes
about four minutes; pass `--test-name-pattern='in-between pose'`, because the
shared saved-pet runner registers its own tests too.

The Node suites `browser-remote-channel` (real `worker_threads`),
`browser-remote-objects`, `browser-frame-presenter` and `browser-frame-motion`
cover the shared-memory protocol, remote proxies, presentation and
in-between frame capture and composition.

For drawing changes, also hash every published frame. In the copy, replace
`world.lastFamilyFrame` with a setter that folds each published image into an
FNV-1a hash and records the running hash after every update. Equal hashes for
every update, plus an equal frequency line, show that the frames are
unchanged. Build the reverted copy with directory junctions
(`New-Item -ItemType Junction`) for the repository's large untracked and
generated folders; Git Bash `ln -s` copies such directories instead of linking
them. Give the copy only the files under test, so that unrelated changes do not
enter the comparison.

## Indexed texture row-copy allocation

`tests/petz/native-texture-drawing.test.mjs` and `tests/petz/native-texture-loading.test.mjs`
cover drawing and loading. Thirteen drawing cases cover the guarded
row-copy path: 3/48/49/64-byte rows, nonzero view offsets, same-buffer disjoint
regions, both overlap directions, source/destination truncation, custom callbacks,
constructor/species and subclass behavior, customization between rows, shadowed
buffer metadata and shared storage. The loading suite includes the actual native
source-to-indexed-blit path, palette remapping, retained nested locks and cleanup.
All resources are tiny synthetic byte arrays; no original installation is read.

The old path made six temporary views for two rows. The implementation uses no view for an eligible short row
and one source view for a longer row, with exact destination bytes and untouched sentinels. A temporary
delegating `Uint8Array.prototype.subarray` observer counts only the fixture's buffers, restores itself in
`finally` and runs without concurrency; further controls cover custom views under the conservative eligibility
guard. Both files are in the source gate's Node list. This does not close the
[pig slowdown report](https://github.com/PetzReframed/Reframed/issues/20).

The preceding source audit confirmed that the hot Ballz kernel already reuses
its checked fallback factories and includes earlier scalar/span and pen/paint
rotation work. No horizontal-edge shortcut, scanline/RNG rewrite, palette-buffer
cache removal, or unmeasured per-line closure rewrite was introduced. Cached
texture locks can bypass the changed materialization path entirely. The existing
matched-replay requirement remains in force for a steady-state speedup claim.

## Moving-pose underlay row origin

The Petz interpolation renderer's current saved underlay is packed for the
current actor rectangle. Restoring it with the union rectangle's origin and row
width reads the wrong pixels when consecutive poses move or change width.
`browser-ballz-pose-frames.js` now restores that underlay using its own rectangle;
the union still bounds the interpolated draw and output.

The asset-free cases run the public observe/drawn/render lifecycle with
actual frame storage and RNG, replacing only the native drawing body. They cover
both bitmap orientations, nonzero offsets, padded rows, motion in both directions,
width changes, disjoint clipped bounds, t=0.5 and t=1, plus failure restoration
and retry, with exact background/output/mask checks and unchanged
native pixels, models and shared RNG after each render.
This is not a full pet raster or real-browser interpolation acceptance run.

## Pose replica rows and completed jobs

Replica backgrounds initialize only BGR pixel bytes, preserving row padding.
Each bitmap keeps its own selected sentinel and dimensions, so changing palettes
or alternating existing bitmaps does not confuse blank checks. The cases
cover both row orientations, padded/aligned widths, palette collisions, repeated
renders, equal-length reshapes and failure cleanup.

Recycling a completed drawing job drops its owning pet's job reference before
returning the buffer. It preserves a newer replacement and any job still being
learned. The synchronous ownership cases observe the real holder map and
cover normal/stale/no-phase/metadata-only jobs, failures, learning, replacements
and reentrant callbacks. This establishes release of the reference. The Node
component groups of this page run with `--test-concurrency=1`.

## Final presentation pixels and retired motion bitmaps

At the final interpolation phase, the canvas presenter can use its owned RGBA
base directly. The producer already captured independent pixels, and ImageData
construction and putImageData run synchronously. The shortcut requires a
Uint8ClampedArray backed by an ordinary ArrayBuffer. Intermediate phases, shared
backing, other input arrays, public compositor copy contracts and the GPU branch
retain their previous paths. Tests include nonzero offsets/sentinels, successive
publications, exact pixels and shared-buffer fallback; shared-buffer controls
prevent reuse of unsupported backing. This proves
one avoided full RGBA copy for eligible final patches, not a gameplay FPS gain.

Successful native bitmap deletion now notifies the current motion-capture owner.
It removes only the retired handle's surface entry, matching canvas links and
matching pending observation. Other surfaces and pending observations remain;
already-published arrays remain independent. Selected/repeated deletion does
not notify. This also prevents a queued capture from asking the adapter to read
a deleted bitmap. The reproduced order uses the real supported APIs, not a
recorded browser failure. Actor-layer weak-map snapshots and pose-link source
ownership remain separate concerns.

The retirement cases use real runtime memory, the surface adapter and capture
with two 4-by-3 bitmaps, with one control that has no consumer.

## Terminal pose transport ownership

A failed pose link detaches its transport listeners and clears subscriptions.
Its producer drops the source registration, pending metadata and held pose
buffers on the same terminal path, including synchronous post failure. The
borrowed worker/port is not terminated. The link and producer cases use the
actual factories and small synthetic pose owners. This establishes
release of those producer roots, not collection of worker replicas or an FPS
improvement. The focused test is registered in the hosted source gate.

Current application construction calls `poses()` once and creates a fresh
producer/worker. Repeated initialization of that same public producer would
restart source pet IDs while worker replicas retain their previous namespace.
The replacement test verifies subscription/source release only; safe repeated
initialization would additionally need a generation-aware protocol and has not
been implemented or claimed by this change.

## Pose source bitmap ownership

Pose-source allocation and pending-handle indexes are weak lookups. Bitmap
nodes retain identity, dimensions and offsets without a strong reference to their
pixel arrays; non-bitmap nodes retain the raw bytes needed for pose transport.
The heap, surface and source tests cover replaced bitmap ownership, alias
offsets, exact non-bitmap packets, recycled capture buffers and pending global
locks. This removes those source roots;
it does not free native allocations, evict replicas or measure collected memory.

## Pose publication allocation and forgotten-source cleanup

The observed-actor accumulator is one retained Set. Draining it returns an
independent array in first-observation order and clears the Set; it no longer
constructs a temporary deduplication Set and a replacement accumulator array.
The real-capture cases cover duplicates, independent results, publication
during a draw, nested invalidation and disabled capture. A scoped constructor
observer establishes that the allocation is gone.

Texture settling scans the original node-order prefix by index, retaining the
previous filter snapshot semantics when following variants appends more nodes.
Exact late bytes and next-settle discovery remain covered; one temporary filtered
array per settled job is removed. The baseline compares bytes only: a byte copy
carrying an enumerable metadata property is not a valid comparison.

Reset and expiry also delete the matching actor-to-source registration. A live
actor therefore no longer retains a forgotten pose source during mismatch
fallback. Late responses/reset of an old ID preserve a newer registration,
and debug source stats return null for forgotten owners. These changes release
identified source references; they neither free live native storage nor establish
whole-session garbage collection or measured frame-time improvements.

## Canonical raw-frame blend allocations

The existing guarded disjoint/canonical path uses scalar target/source coordinates
and the existing integer sine/cosine tables. It removes two temporary coordinate
arrays per blended ball and one trig-result array plus sine/cosine evaluations
per nonzero-angle ball. Input read order, rotation order, DWORD weighted sums,
signed-short stores, padding and alias/custom-node fallback are retained.
The cases use fixed trig constants and an independent BigInt arithmetic
oracle; scoped Math/DataView observers restore themselves in finally blocks.
This establishes removed work on an admitted
blend path, not how often gameplay takes it or a frame-rate gain.

## Replica palette collision allocation

Each replica draw checks the current palette for its selected background colour.
When the colour remains absent, no temporary Set is needed; a collision retains
the original Set-based search. There is no palette cache or retained copy.
The real-replica fixtures cover full pixel and padding preservation, successive
collisions and 24-bit wraparound, palette replacement and the final complete
palette entry. A delegated Set observer is injected only into the fixture's
replica module. It records zero Sets over three ordinary renders instead of
three, while collision renders still allocate as before. Collision
renders perform an additional scan; no timing improvement is claimed for them.

## Pose replica drawing helper lifetime

Each private pose replica lazily constructs its drawing helper group once and
reuses it for subsequent intermediate frames. The helpers retain the replica's
world, while drawing reads current job bytes, globals and palettes. The replica
already supplies Cartesian frames and refuses unsupported sprite virtuals;
no job snapshot or game heap is retained by the helper factory. The allocation
fixture changes from four constructions for four draws to one, including a
failed draw followed by recovery and a changed palette. A second replica owns
its own helper group.

This establishes reduced helper allocation
and unchanged tested cleanup/pixels, not a measured frame-rate improvement or
complete native/browser rendering acceptance.

## Pose producer local-plan allocations

After publishing pose headers, the producer creates deferred local-render
records only for pets rendered locally. An all-remote frame no longer builds
two temporary arrays and one discarded keyed copy per remote pet. Mixed frames
still copy local records in their original order and capture actor/key values
before deferred work. Timer, deadline, phase and binding cancellation behavior
are unchanged.

The allocation and ownership regressions count the two allocations, and two
cancellation controls hold the unchanged behavior. The mixed test mutates original
planning/header rows before deferred
drawing and checks exact actor order, captured keys and tiny pixel outputs.
The observation is scoped and restored in finally.

## Presentation buffer retention

Permanent GPU failure or disposal releases the cached motion, poses and their
selected draw records. Transient context loss retains the recovery path. The
backend fixtures cover the three retention cases with live and transient controls,
beside the existing failure, context recovery and presenter-fallback cases.
The backend fixture uses tiny authored pixels and a fake graphics context,
compared against the real CPU compositor; this is not device-GPU acceptance.

Touch and pen input share the browser mouse bridge. On a device with both, a primary pen can take over after a completed finger tap. A pen press during an active finger gesture leaves the finger in control. A finger landing during a captured pen or mouse drag likewise leaves its button, cursor position and capture owner intact. Releasing the drag allows a new touch immediately. Tests exercise pen pickup, barrel-button release, interrupted capture and cancellation, including the button state polled by the game. Physical stylus acceptance remains open.

Petz captures a full-width, top-down BGR clip with tightly packed rows in a single copy per pass. A three-row fixture needs two bitmap views across capture and moving-color publication, down from six. Padded rows, bottom-up bitmaps, partial widths and delegated row readers keep their row order and contents. JavaScript, scalar WebAssembly and SIMD WebAssembly checks all compare the saved underlay and published colors. Gameplay FPS has not been measured for this change.

For a textured pet line, the renderer reads the original texture bounds directly into its stack buffer. It previously also constructed a JavaScript record for that buffer when the native handler could fill it directly. The narrow-texture check now counts zero records instead of one, keeps the four bounds intact and leaves the destination pixels untouched. A custom texture handler still receives its output record, and a successful textured draw produces the expected ink. Overall line-drawing time has not been measured for this change.

Two native windows can repaint before the browser publishes their frames. The producer drains the captured pet draw order once per batch, matches each actor to its own bitmap and assigns each worker job at most once. Both the local and worker checks verify each display’s pet, the next update’s empty capture and the shared local draw allowance. Retiring a window keeps the scheduled frame if another backing has a queued overlay or a presentation callback is waiting. Without that frame, the main game loop could reach its one-second presentation timeout. The focused tests advance the animation clock and verify callback delivery and placement; they do not time a device.

At 60 FPS, local pet interpolation needs both intermediate poses to replace the native pet image. When the first draw returns no pose, the producer now skips the second draw for that pet. In a two-pet regression this reduced draw attempts from four to three. The second pet retained both poses, and the frame retained its native snapshot. Individual worker-delivered phases follow their existing publication path. Gameplay FPS was not measured.

When Petz publishes a moving frame, it reuses the detached paint queue for the visible layers. With two moving actors, one excluded by a pet pose and then both excluded on the next frame, the two publishes previously allocated two filtered lists. They now allocate none. Tests check paint order, retained pixel buffers, per-actor slide offsets and the JavaScript, scalar WASM and SIMD WASM capture paths. This is a change in per-frame allocations. Its effect on gameplay frame rate has not been measured.

Motion capture's actor lookup keeps scalar movement metadata after publication
without retaining the consumed mask, color or underlay buffers. The output's
separate layer records retain their own array references. Discarded queued layers
release those references during bitmap retirement and capture deactivation too.
The ownership regressions cover both bitmap row directions, padded rows, exact
output at three phases, excluded poses, unrelated live bitmaps, and resumed capture.
The cropped-empty
take branch is source-reviewed, not independently exercised. These checks prove
reference release and unchanged pixels, not observed garbage collection, a
measured RAM reduction or a gameplay FPS gain.

Presenter callbacks skip draining empty overlay and waiter queues, removing
up to two empty splice-result arrays per callback, with allocation,
pixel, reentrancy and disposal cases.

CPU motion composition fills its fresh depth Set directly from the filtered
moving layers, removing one mapped depth array per intermediate phase.
The filter pass, captured iteration length, sparse visitation, pixel output
and ownership remain covered.
Neither change establishes a measured gameplay frame-time improvement.

## GPU pose draw-list allocations

The GPU presentation helper builds one fresh output array and allocates a tuple
only when a pet has a pose for the requested phase. Empty worker headers and
missing phases no longer produce an intermediate mapped list or discarded
tuples. Sparse indices, initial-length iteration, first-match tolerance,
findIndex receiver/error order, final-phase short circuit and independent output
tuples remain unchanged.

One existing real-backend
fixture verifies upload/draw use of the helper. The generated-frame sweep is not part of it.

## Replica extraction allocation

The live pose replica copies BGR channels while building the mask, eliminating
one temporary typed-array view per output row. The extraction and
background cases cover both
bitmap orientations, clipped padded rows, sentinel masks, independent returned
buffers and cleanup/recovery after native draw failure. Fixtures use private
bitmaps of at most 80 bytes for the allocation/output regressions. This is
an allocation and pixel-equivalence result; CPU throughput and gameplay FPS
remain unmeasured.

## GPU upload byte views

GPU uploads reuse canonical Uint8Array planes when buffer/offset/length metadata
is unshadowed. Other typed views, subclasses, proxies and overridden metadata
retain the original conversion and read order. This removes three temporary
byte views per motion-layer upload, or two erase-plane views plus two per pose,
without changing uploaded ranges or adding retained owners. The cases cover offset bytes,
fallback/getter order, upload caching, disposal and context restoration.
They use the real backend factory with tiny pixels and a recording graphics
context. This is allocation evidence, not device-GPU acceptance or an FPS gain.

The private motion-atlas size pass also avoids one discarded two-reference
array per uploaded layer. The cases include exact atlas
positions and upload bytes, getter/failure order, cached publications and
context restoration. This change adds no retained cache.

The regression files of the sections above are in the hosted source gate's Node list.

## Pose interpolation coordinate loop

The shared local/worker interpolation helper uses a numeric XYZ offset loop
instead of allocating `[0,2,4]` for each ball. This removes one source-level
array per interpolated ball, up to512 per pose, without changing the clear/copy
operations, coordinate arithmetic or storage ownership. A retained-source
oracle compares complete frame/state/point buffers and offset sentinels for
0,1 and512 balls at seven phases; controls trace DataView call order, live
count changes, getter timing, overlapping storage and failure prefixes.

Two lifecycle cases beside it: a failed moving
draw restores pixels/state/RNG and allows a later render; the replica draws a
two-pixel-wide bottom-up background through actual presentation storage.

## GPU motion-list reuse

`tests/petz/browser-frame-gpu-motion-draw-storage.test.mjs` compares with
the retained previous function. The first descending sort still receives a copy;
the second ascending sort consumes the private original moving-layer list. This
removes one N-reference list copy per intermediate motion phase. Stable ties,
non-finite depths, live depth reads, rounding, sparse producer layers and failure
prefixes retain their existing behavior; inputs and output records remain
independent. The claim covers ordinary arrays produced by the renderer, not
custom Array species or map/filter/sort implementations that expose intermediates.
The allocation case fails on the previous function while the behavioral controls pass.

## Depth copies for interpolated motion

The WASM motion capture zeroes scratch depth for a clip entirely outside earlier paint. For an overlapping full-width clip, the existing depth is contiguous and can be copied in one operation. In a four-actor fixture with overlapping and disjoint clips this reduced typed-array copies into scratch from eight to three and copies back from eight to six. The per-pixel actor order stayed identical. The SIMD, scalar WASM and JavaScript paths also produced matching patches for randomized paints, offset bitmap origins and both bitmap row orders. These counts measure copies, not a device frame rate.

## CPU motion composition for separated actors

The motion compositor consults higher moving depths only when a displaced pixel lands where a higher actor was painted in the published frame. A single sliding actor cannot uncover another moving layer. Separated actors also avoid building a depth lookup. A focused test counts zero lookup allocations in both cases and one for two crossing actors, and checks the resulting pixels for all three. The complete frame-motion component file also passed. This measures allocation behavior rather than an interactive frame rate.

## Replacing and forgetting queued pose draws

The drawing worker removes queued phases for one pet in place. Receiving a job for a pet without pending phases skips the queue scan. In a focused receive/forget fixture, calls which previously allocated five replacement arrays allocate none. Two callback fixtures exposed a second effect: when recycling an old buffer immediately submitted another pet and a newer job for the same pet, the earlier implementation dropped those jobs. Both jobs now publish their two phases in order, and every replaced buffer is returned once. These checks cover scheduling and allocation rather than device frame time.

## Random replay data sent to the Petz pose worker

A pet pose job sends the random values used during its native draw so the worker can reproduce the pose without advancing the game generator. The job transfers its own packed replay buffer. This saves eight bytes of cloning per recorded value. A focused test sends two nonempty jobs followed by an empty one. Before transfer the two sender buffers each retained 16 bytes. After transfer the receiver has the original four values in order, the sender buffers are detached and the first native capture still holds its original values. The frame-producer pose-worker tests cover both worker delivery and local fallback. No device frame time was measured.

## Native-rate worker bitmap presentation

The worker marks whether its frame producer plans to send any pet poses for that bitmap. The presenter fixture advances the browser clock through 0, 17, 34 and 51 ms. An effective 20 FPS frame with only a bitmap used to request all four callbacks. It now requests one, draws once and closes the bitmap once. Separate checks cover 40 and 60 FPS, three-times game speed, pending pose headers, motion patches, overlay placement, retirement and out-of-order bitmap delivery. These checks count browser callbacks and drawing operations. Hardware frame times remain unmeasured.

## Worker frames sent as their writes

`tests/petz/browser-frame-writes.test.mjs` runs without game files. It checks the frame transport described in
[frames sent as their writes](../performance/presentation.md#frames-sent-as-their-writes): a write is copied as
`putImageData` cuts its dirty rectangle, a record gives a frame its writes only while every change of the canvas is
one of them, a frame that writes over half the canvas ends the record until twenty frames in a row are small, a page
canvas equals the worker canvas over sixty frames that leave the writes path and return to it, and the worker
presenter sends a snapshot first, then writes, a snapshot again after other drawing, a new size or a new binding, and
snapshots the page only shows while frames rewrite most of the canvas. The
browser comparison of the visible canvas with the game's display canvas was made by hand and is not a kept check.

## Delivery of room files and moving game controls

The room downloader uses the order already recorded when it builds the asset plan. In a fixture with a room change during a transfer, a shared file, a cached room, a missing file and a second pass, the scheduler formerly enumerated the full room map ten times. It now does so zero times. The test also checks the order of the actual transfers. Download time has not been measured.

When two worker snapshots arrive before a browser paint, the presenter retains the latest placement for each control. Pending worker snapshots retain ordered style changes while coalescing plain position changes per control. Two regression cases failed before the change and pass with it. The worker frame-order and presenter test files passed. Physical display timing remains unmeasured.

## Transfer of completed local poses from the Petz game worker

At 60 FPS the game worker can send two locally rendered pet subframes with one frame header. When another pet renders on the pose worker, the game worker can also send a completed local subframe individually. Each completed image owns a packed BGR buffer and a one-byte-per-pixel mask. Transferring those buffers saves four bytes of structured cloning per output pixel in both delivery modes. The captured native pixels and erase underlay stay available to later updates.

Three focused checks passed in the worker bridge, frame producer and moving-underlay fixtures. Before the change, a successful two-phase post left the sender's buffers at lengths [3, 1, 3, 1]. Afterward, all four lengths were zero and the receiver held the expected RGB bytes and masks. The checks also cover a failed clone before transfer, an incomplete pet phase set, an unmarked borrowed reply and independent output storage from the local renderer. A fourth test makes the worker header post fail after rendering four subframes for two pets. The next update publishes successfully, with both pets’ retained erase and native data intact. This evidence measures ownership and bytes copied. Browser frame time has not been measured.

## Name tags between native frames

At 60 FPS, a pet moving twelve pixels in a native update has two intermediate name-tag positions. The presenter copies the published tag list once and reuses the moving tag's position record for the second phase. A tag that reaches its final pixel early uses the published position while other tags continue moving. The focused regression observes array and record identity, the coordinates drawn at both phases and the final native placement. The allocation reduction applies to the name-tag overlay. Frame time on a device has not been measured.
