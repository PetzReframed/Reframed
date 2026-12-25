# Worker runtime and the pose drawing worker

[Documentation](../../README.md) | [Engine](README.md)

The game can run in a Web Worker, and pet poses can be drawn by a separate worker. This page describes both: what moves between threads, what stays shared and the limits of each mode.

## Worker runtime

On a cross-origin isolated page the complete native Application runs in a
dedicated module worker (`web/petz/browser-native-application-worker.js`);
`?runtime=main` keeps it on the page thread. That includes its message
queue, timers, native drawing, resource loading and pet storage. The page
(`web/petz/browser-native-application-host.js`) keeps the real DOM, audio output
and option storage, and offers the same API as `createBrowserNativeApplication`.
The exception is `snapshot()`, which returns the worker's latest published
snapshot (at most about one update old). `owners` lives in the worker as
`self.nativeApplicationRuntime`. Without cross-origin isolation the page runs
on the main thread as before; see
[deployment settings](../../setup/deployment-menus-and-routes.md#cross-origin-isolation-headers).

- **Application commands.** The worker looks up the command name in a map
  of registered handlers and requires an array of arguments. Unknown names
  and malformed argument lists return an error for that request. The next
  command can still run. Plain records copied across the bridge preserve
  their own keys, including `__proto__`, without altering the prototype.
- **Remote DOM.** The existing `browser-*` platform modules run unchanged
  against synchronous proxies of page objects (`web/petz/browser-remote-objects.js`).
  Calls travel over one `SharedArrayBuffer` slot
  (`web/petz/browser-remote-channel.js`). Only the worker starts a call. While the
  page serves it, page code can call back into the worker; for example,
  `focus()` runs focus listeners nested inside the call, as in a browser.
  Property writes are queued in order and delivered before the next read or
  at the end of the worker task. Unsupported values fail explicitly.
- **Which window is in front.** The game asks for the foreground window at the
  start of every update (`43e220`, and several toys ask too). A call to the
  page there waits until the page has finished showing the previous frame.
  With ten pets out that wait was about 11 ms of every update. The page now
  counts the changes of its focused element in a shared cell
  (`mirrorBrowserFocus`), and the worker keeps the last answer while that count
  and its list of windows stay the same (`cachedForegroundWindowIndex` in
  `web/petz/browser-worker-bridge.js`). An element removed while it has the
  focus loses it without an event, so the page also compares the focused
  element whenever it hears from the worker. In that one case the worker's
  answer can be one frame old. `tests/petz/browser-foreground-window-cache.test.mjs`
  covers the count and the cache.
- **Handle release.** When the worker's proxy for a page object is garbage
  collected, it releases the handle, sending the number of copies of that
  handle it received. The page frees the object only once the worker has seen
  every copy it sent. A copy still in flight, such as a pointer event's target,
  keeps the object alive and builds a fresh proxy in the worker. Before this
  fix, a late release could free an object the worker had just
  received again, and the next read failed with "Released or unknown page
  object handle"; `tests/petz/browser-remote-objects.test.mjs` covers it.
  The worker posts its releases with its frames (`{k:'release'}`), after its
  queued writes, so a release reaches the page after every frame, poses and
  retire message that named the handle.
- **Events.** Page events run in the worker at its next task boundary, so
  a native update is never interrupted. For a cancelable event the page waits
  (at most 250 ms) for the worker listener, so `preventDefault` applies
  exactly. Pointer movement and non-cancelable events do not wait. An event
  the worker reaches after that bound keeps its browser default action.
  Typed text (`beforeinput` `insertText`) into a subclassed Edit, such as the
  naming dialogs' name fields, is therefore cancelled by the page itself: the
  Edit carries `data-native-subclassed`, and the worker's WM_CHAR procedure
  inserts the text when it runs, late during a stall but once. Without this,
  a worker stall longer than 250 ms let both the browser and the procedure
  insert the same keystroke, doubling letters (a name typed with its first
  letter doubled). Other edits, such
  as Backspace or paste, caret keys and presses stay browser actions. So that
  they follow the letters typed before them, the page remembers an Edit whose
  typed text the worker did not insert within the bound, and until the worker
  has caught up every later event aimed at that Edit waits for the worker for
  up to 5 seconds instead of 250 ms. The worker runs events in the order
  posted, so when it has answered the held event the text is in and the
  browser's action follows it, as on the main thread, where a busy game holds
  every key back. With a worker that answers in time nothing waits longer than
  before. A worker that does not answer within the 5 seconds is not waited
  for like that again until it answers an event, so a dead worker cannot
  freeze the page key after key; in a stall longer than that the order can
  still break. Composed text (an IME) is written by the browser and is not
  held.
- **Canvases and audio.** Canvases created by worker code are
  `OffscreenCanvas` objects whose page element carries style, layout and
  events; their pixels reach the page as bitmaps, and a window's display as the pixels written since its last
  frame while its updates rewrite less than half of it ([frames sent as their writes](../performance/presentation.md#frames-sent-as-their-writes)). The `AudioContext` is the
  live page object, except that buffer samples are written in the worker and
  copied once per buffer.
- **Visible difference.** Because the page is no longer blocked during
  initialization, the original splash window is visible while loading.

In a headless Edge run with the same scene, the main thread produced 37
animation frames in 5 s of play, with gaps up to 579 ms. The worker runtime
produced 1,194 frames, with gaps no longer than 8.6 ms.

Three changes reduce the remote traffic:

- Option-storage reads are cached in the worker. Writes go straight through,
  and `storage` events clear the cache.
- Method stubs are cached per object.
- The page waits for calls with `Atomics.waitAsync`.

In the 10-update `--virtual-time --worker` startup check, each update now
makes 7 to 9 synchronous remote calls taking under 1 ms in total: canvas
width and height, focus checks, plus the first update's two option writes.
One update spent 21 ms. The first update makes 13 calls (about 1 ms).

In the 60-update virtual-time gate on a loaded machine, the worker's first
update took 4.1 s against 5.2 s on the main thread. Later updates had a
median of 105 ms against 141 ms. Most update cost is native work common to
both runtimes, not worker transport.

## Pose drawing worker

Port addition. The in-between poses of the
section above are drawn by a separate worker, `web/petz/browser-ballz-pose-worker.js`,
so that the update's thread only captures. Presentation only: the worker holds
copies, and nothing it does reaches the game's heap, its random values or its
timing. Published frames are sent and shown exactly as without it.

The worker frame header accumulates each pet’s erase and step coordinates directly. A four-pet fixture covering both worker and local poses counts zero temporary rectangle pairs, down from four, with the same canvas bounds and native draw order. Both local and worker rendering clip each pet’s erase rectangle and pose bounds to the canvas before combining them. Two pets beyond opposite corners of an 8×8 canvas previously triggered a 64-pixel readback. The regression now observes no readback for the two offscreen pets alone, one pixel for a visible local pose between them, and four for the corresponding worker envelope. A pose moving from one side of the screen to the other still includes its complete visible path. For overlapping pets, the software compositor reads the list of higher pets by index. An 8×3 fixture counted zero array iterator requests while painting the rear pet, down from 24. It also compared every output pixel, including the static foreground.

**When it is used.** Interpolation `pose`, 40 or 60 presented frames, a page
that can start module workers and sees at least four logical processors
(`navigator.hardwareConcurrency`; the page, the game and the drawing each use
one), and no `?poseWorker=off` in the address
(`web/petz/browser-ballz-pose-link.js`). It is not started with the game: the frame
producer asks for it once publications that leave room to capture outnumber
the others by 20, so a machine whose updates fill the interval never loads
it. Until the worker reports ready, and whenever it is not used or has failed
(a load error, an error event, a message that cannot be sent, no word from it
for 2 s while jobs wait, or its own report of an exception while drawing, which
the page also shows in its calm report window: [errors the game recovers
from](../../interface/page-and-windows.md)), everything is as in the section above: the same
budget rule and the same in-thread renders.

**The replica.** The worker draws with the game's own Ballz drawing code
(`createNativeBallzDrawing`) on a small native heap of its own for each pet
(`web/petz/browser-ballz-pose-replica.js`). The heap holds copies of exactly the
allocations the pet's draw reads:

- Bytes are copied as they are, and every copy is named with the pointer
  token its allocation has in the game's heap, so pointer words inside the
  copies resolve without being rewritten. `createNativeRuntimeMemory` has two
  options for this, which the game's heap does not pass: `firstToken` (the
  replica numbers its own automatic frames from `0xC0000000`, away from the
  game's numbers) and `unresolvedPointer` (called for a word the heap holds no
  reference for).
- The copies are found on demand. A word the draw dereferences without a copy
  raises a "missing" error in the worker, the worker asks the game's side
  (`web/petz/browser-ballz-pose-source.js`), which resolves the word in the live
  heap: an allocation (with where the word points in it), a native table, an
  HGLOBAL handle with its block, a plain number, or a refusal. That job gives
  no pose and the draw is tried again with each answer. A copy that comes
  with an answer holds the bytes of the answer's moment, and a job whose
  bytes were taken before the answer has none for it. Such a job only teaches
  (it is drawn to find the next missing word, and gives no pose and no
  comparison), whether it reaches the worker after the answer or was waiting
  there to be drawn when the answer came: the game's thread answers between
  updates and may have posted the pet's next job first. So nothing is shown
  or compared that was drawn from bytes of two moments. What every pet's draw
  reads is named ahead when the pet is first captured (its LnZ, the texture
  array and every texture with its data and variants, the destination's
  tables, ten world globals), so a new pet is whole after two or three jobs.
- A handle's block (a texture's 64 KB of pixels) is known from the
  `GlobalLock` calls of the pet's own native draws and is copied once. A
  block is written only by the call that allocates it: a texture's source
  pixels by texture loading (`native-texture-loading.js`) and each of its ten
  shade variants by `buildVariant` (`native-texture-images.js`). Both allocate
  a new handle first (XMemory `allocate` frees the earlier one and never
  reallocates it), and a released pointer token is not issued again
  (`native-runtime-memory.js`), so a texture that is loaded or built again
  reaches the replica as a word it does not know and asks for. Every other
  code that locks a texture's pixels reads them. The destination's bits are
  not copied: the replica draws into a bitmap of its own. Each job names the
  bitmap that stands for its destination's bits, so a pet whose destination
  becomes another surface is drawn into a second bitmap, and read from it,
  once its draw has asked for that surface's bits.
- What the drawing code reads through an object's own accessors is rebuilt
  over the copy with the game's own code: the Ballz
  (`prepareNativeBallzStorage`), the LnZ record (`createNativeLnzStorage`),
  texture data, XMemory, and any other record as a plain record of its range.
- At each capture the game's side copies the current bytes of all of a pet's
  copies into one buffer that travels with the job (about 600 KB for a pig, a
  cat or a dog: the 376 KB allocation that holds the LnZ, the 45.6 KB Ballz,
  eight 16.8 KB tables of the destination, about 130 texture structs). They
  are the bytes the pet's native draw starts from, as `render()` replays them;
  texture data are sent as the native draw left them, so a variant it built is
  used by the poses.

**Pixels.** The replica draws into a private bitmap of the destination's size
filled with a colour that is not in the palette; every Ballz pixel is a
palette colour (`native-palette-spans.js`). A pose's mask is therefore the
pixels the draw wrote, where `render()` gives the pixels that differ from the
background. `composeBrowserFramePoses` gives the same picture from either: a
written pixel the changed-pixel mask leaves out has the colour that already
shows there (outside the pet's erase rectangle the frame's own pixel, inside
it the underlay). The drawn rows are cleared whole afterwards, one row more
each way: at the bitmap's left or right edge the native rasterizer writes one
pixel into the neighbouring row's other end, in the game's own surface too
(the 128-pixel margin that is never displayed).

**What it does not draw.** A draw that calls a sprite's own drawing
(`DrawStacked`: what a pet holds, such as a toy or a garment in its mouth, a
caught mouse or a carried pet), the clip effect's temporary surface (BallState
`+e8`: a pet going into or coming out of the Case, through a door or in a
basket), or anything the game's side cannot copy (an object that is not heap
storage, an allocation above 1 MB) fails in the replica and gives no pose. The
pet is then left to the game's thread for 2 s: it is captured and drawn there
under the rule of the section above. Clothes a pet wears are not such sprites:
a garment's textures lie on the pet's own balls and the balls of a bow or a
hat are added to the pet's own model, so the replica draws a dressed pet
itself. Every sprite that comes to the Ballz draw has a replica of its own:
a stray that walks in or a mouse as well as the pets out.

**What changes under a replica.** Everything but the blocks is copied with
every job, so a change the game makes in place shows in the next pose: ball
colours when a pet is painted or wiped clean, the LnZ, the Ballz geometry and
the appearance when a pet grows, clothing rows put on or taken off, the
palette table.

**Self-check.** After a pet's replica has learned anything, and every 8 jobs,
the worker first draws the published pose and compares it with the native
pixels the capture read: every written pixel must have the native colour and
every other pixel of the pet's bounds must have kept its underlay. A job can
be replaced by the pet's next one, or grow 150 ms old, before it is drawn, so
the comparison after learning is asked for with every job until the worker
reports that job or a later one compared.

A difference gives no pose from that job, and that replica draws nothing
more: the worker drops the pet's jobs that were already on their way, and the
game's side discards the replica. The pet is then captured for the game's
thread and drawn there under the rule of the section above for 60 s
(`DISTRUST`). After that a replica is learned again from nothing, under a new
number, and its first job is a self-check. After a second difference
(`FAILURES`) the pet stays with the game's thread for as long as its sprite
lives. Two, because one difference may come from something a new replica
cures, a second says this pet's replica cannot be trusted, and between two
comparisons up to 7 jobs (`VERIFY` is 8), about 0.4 s of updates, are drawn
unchecked. The count is kept for the sprite object the Ballz draw receives;
other pets are not affected.

No wrong pose stays on the screen: a pose is shown for its part of one update
and every published frame ends on the native pixels. What cannot be taken
back is a pose a replica drew before the comparison that found it wrong.

**Messages.** The page starts the worker. On the main-thread runtime the game
posts to it directly; on the worker runtime the page gives the game worker one
port of a channel and the pose worker the other, so jobs do not pass the page
and poses do not pass the game:

- at a pet's native draw (`drawn`), one job: the two snapshots of a
  continuous step (frame, points, BallState, bounds, the random values the
  native draw consumed) and the replica's bytes, transferred;
- at publication, the frame's pose header through `sendPoses`: the region,
  its base pixels and each pet's erase rectangle with underlay and native
  pixels, with a key and no poses yet;
- the worker draws every waiting pet's first phase before any second phase
  and posts each pose to the page as it is done; the page presenter joins it
  to the frame showing (`submitPose`) and composes from the next animation
  frame. Header, poses and frame may arrive in any order. A pose whose frame
  has been replaced, and a job whose pet has a newer one or that is 150 ms
  old, are dropped.

No frame is held back and input is not involved: a pose that is late is shown
for the rest of its phase's time or not at all.

**Capture rule with the worker.** The capture is the only work poses add to an
update, so it is on while the interval has room for it: the time since the
thread was last idle (less the capture just paid) plus the capture's measured
cost must stay inside the interval, with 3 ms to spare before capture is
switched on and 1 ms while it is on (a switch ends a capture run, and poses of
different runs are not joined). An update that fills the interval leaves the
thread no idle time and capture goes off, as without the worker.

**Measurements.** Headless Edge without GPU, 60 FPS, with `tests/petz/check_browser_pose_worker.py`
(`--alternate N` runs the two rules in turn). "The game's thread" is the same build with the page told that it has
two processors, which is the rule of the section above. The measures were fixed before the runs: updates above 50
ms and updates a second. The checks themselves are in
[pose drawing worker checks](../testing/presentation.md#pose-drawing-worker-checks).

*The two rules compared, an adopted cat and dog in the Family Room, worker runtime, six sessions of 200 updates a
rule, alternating.*

| | Quiet machine: game's thread | Quiet machine: pose worker | Loaded machine: game's thread | Loaded machine: pose worker |
| --- | --- | --- | --- | --- |
| CPU load of the machine | 32 to 37% | 25 to 38% | 34 to 71% | 35 to 69% |
| Updates above 50 ms (of 200), median and range | 2 (0 to 5) | 1 (0 to 3) | 9 (5 to 40) | 18 (0 to 55) |
| Updates a second, median and range | 20.00 (19.90 to 20.01) | 20.00 (19.99 to 20.01) | 19.85 (18.85 to 20.01) | 19.67 (18.81 to 20.01) |
| Update median, range | 25.47 to 30.33 ms | 25.26 to 29.66 ms | 28.76 to 40.68 ms | 26.78 to 42.25 ms |
| Update 95th percentile, range | 36.53 to 45.7 ms | 35.93 to 43.56 ms | 47.79 to 76.0 ms | 38.4 to 74.39 ms |
| Publications with capture on (of about 203), median and range | 153.5 (144 to 181) | 199.5 (193 to 204) | 88 (43 to 134) | 162.5 (87 to 199) |
| Capture per update | 1.33 to 1.74 ms | 0.68 to 1.07 ms | 0.58 to 1.42 ms | 0.36 to 0.75 ms |
| New-content frames a second | 52.49 to 54.73 (median 53.96) | 53.64 to 58.04 (median 55.80) | | |
| Published poses verified, mismatches | | 18 to 32 a session, none | | 11 to 22 a session, none |

On the quiet machine no measure of the update is worse with the worker, so the comparison shows no slowdown of the
20 Hz updates; the ranges overlap, so it shows no gain in the update's time either. What the worker changes is how
often capture is on. On the loaded machine the ranges overlap as well: no difference is detected at six sessions a
rule, the medians lean against the worker, and a difference of that size cannot be told from chance; machine load
(median 56% under both rules) moves both rules more than the rule does. This is six sessions a rule with two pets
on one desktop machine. It says nothing about a family with four pets out, a hardware GPU or a phone.

*Four pets out* (two adopted cats and two adopted dogs, worker runtime, three sessions a rule of 200 updates after
60, on a shared machine, with a script that is not tracked). Updates above 50 ms: 4, 72 and 122 of 200 with the
game's thread drawing and 27, 43 and 53 with the worker. Updates a second: 17.52, 18.88 and 19.99, and 19.05, 19.80
and 19.98. The ranges overlap and the loads differed (22 to 63% and 29 to 48%). With four pets the update's median
is 37 to 52 ms under either rule, at the edge of the 50 ms interval: what the pets do in a session and the machine's
load move it more than the rule does. Capture was on in 72 to 98 of about 200 publications with the worker against
0 to 45, and the worker's poses reached the page in all three of its sessions (286 to 450 joined).

*Natural sessions.* Forty further single sessions of 200 or 300 updates were run on a loaded machine (26 to 98%)
with saved pig and bunny families and the adopted pair, on both runtimes and under both rules. They are not
matched: two of a family's four pets leave the Nursery sooner or later in most sessions, the load differs, and the
earliest ones predate a correction of the capture cost estimate (which had kept capture off in one session). What
they show beyond the comparisons above:

- In every one of these sessions no published pose that the worker drew to check itself differed from the native
  pixels, bunnies included (2 to 46 verified a session). One self-check has failed since, in the first of the
  memory sessions below; see the limits.
- On the main-thread runtime the worker raises the new-content frames: with the game's thread drawing they were 20
  to 34 a second, with the worker 34 to 58 (pig family 58.18 against 31.45 and 53.77 against 24.51, bunny family
  55.83 against 31.98 and 50.71 against 34.49, the adopted pair 33.9 to 39.13 against 19.69 to 23.96). A session in
  which the worker became ready only near the end showed 20.95.
- On the worker runtime new-content frames were about 46 to 57 a second under either rule; capture was on far more
  often with the worker (for instance 250 of 308 publications against 9 of 306 in a pig-family pair at about 80%
  load, where the game's thread had four pigs out and 131 of 300 updates above 50 ms).
- With the page's thread slowed four times (a phone profile) the main runtime made 5.4 and 3.5 updates a second,
  capture never came on and the worker was never asked for, with 8 processors as with 2.

*The worker's memory.* The pose worker's own isolate on the worker runtime,
read through the DevTools protocol on the worker's target
(`Runtime.getHeapUsage`): at the start and the end after a forced collection
(`HeapProfiler.collectGarbage`), and every 15 s in between without one.
Adopted pets in the Family Room, headless Edge without GPU, on a shared
machine with the session's own processes at above-normal priority.

| Pets out | Minutes | Jobs drawn | Self-checks | JS heap used after collection, start and end (MB) | ArrayBuffer backing stores after collection, start and end (MB) | Between collections: JS heap used (MB) | Between collections: backing stores (MB) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 (a cat and a dog) | 4.2 | 2,675 | 87, one failed | 9.61 and 10.42 | 23.37 and 23.01 | 13.3 to 37.2 | 23.1 to 30.0 |
| 4 (two cats, two dogs) | 4.1 | 2,895 | 115 | 12.96 and 13.05 | 45.65 and 44.47 | 14.1 to 20.8 | 43.9 to 75.8 |

The worker's memory does not grow over these minutes: after a collection it
holds what it held at the start, about 11.5 MB of backing stores for each
pet out (a replica's private bitmap of the destination's size is 3.9 MB of
that) and 10 to 13 MB of JS heap. The peaks between collections are job
buffers and poses in flight. Not measured: hours of play, pets that come and
go many times (a replica is discarded ten seconds after its sprite was last
captured), and the main-thread runtime.

Limits:

- On the main-thread runtime the page's thread runs the update itself, so few
  animation frames fall between two updates of a heavy family there; the
  worker cannot change that. The gain is on the worker runtime, the default.
- One worker draws every pet's poses. A pig family needs eight draws an
  update; under load poses arrive late and are shown for less time.
- That the worker does not slow the 20 Hz updates on the worker runtime
  rests on one comparison: six sessions a rule with an adopted cat and dog
  on one quiet desktop machine, where no measure of the update was worse
  with the worker. On the loaded machine the same comparison detects no
  difference at six sessions a rule, its medians lean against the worker,
  and machine load moves both rules far more than the rule does. With four
  pets out, three alternating sessions a rule on a shared machine detect no
  difference either, with updates at the edge of the interval under both
  rules. The two rules were not compared with four pets on a quiet machine,
  on the main-thread runtime, on a hardware GPU or on a phone.
- The capture costs time on the update's thread (the tables' capture
  column); the rule above is meant to keep it inside the interval.
- In one natural session that began with four pigs, 44 of 300 updates took
  more than 50 ms. Whether those were its four-pig part was not recorded.
- Two self-checks have failed in browser sessions, and the cause is not
  known. Both were on a machine at 80 to 100% load, in the session's second
  minute, with an adopted cat and dog on the worker runtime. In the two-pet
  memory session above one of 87 failed between its 62nd and 78th second;
  what differed was not recorded. A second session of the same shape, with a
  drawer that logs it, had one of 131 fail at its 77th second (3,839 jobs in
  eight minutes at 87 to 100% load). That one was the periodic check of a
  replica that had been whole for 224 jobs: nothing learned since, no answer
  on its way, the same rectangle, 84 balls, no random value in the draw. Of
  4,408 written pixels 28 had another colour than the native ones, and 59
  pixels the native draw changed were not written, the first of them a dark
  outline pixel. So the pose differed in something small, and poses that
  replica drew since its last passed check may have shown the same difference
  for their part of an update. Both sessions ran before the rules for a
  waiting job, a failed self-check and a new destination (the replica and the
  self-check, above), and none of those is this failure: the logging session
  counted no draw by a replica that was ahead of its job. Nor is it a toy a
  pet picks up: in Node the replica then asks for the sprite, gets no copy,
  and the pet is left to the game's thread. Not reproduced: 456 self-checks
  of the same pets on a quieter machine, 115 with four pets out, the scenes
  of [the checks](../testing/presentation.md#pose-drawing-worker-checks), and 46 and 48
  self-checks in two sessions at 90 to 100% load with the rules above (about
  1,100 jobs each, far fewer than in the sessions that failed, because
  capture was mostly off). A session that records both pictures of a failed
  self-check and compares the worker's block copies with the game's (with a script that is not tracked) has
  not met a failure since.
- An answer that reaches the worker while a job taken before it waits to be
  drawn was not seen in a browser (none in three logged sessions at 87 to
  100% load). In Node, with the exchange forced into that order, a drawer
  without the rule drew 28 to 31 jobs of 300 updates from a replica holding a
  copy newer than the job's bytes, with the same pixels as in the usual
  order, because the copy that comes late is the last one a learning asks
  for and did not change those pictures. When single copies of a job are
  replaced by the next update's bytes, each pet's Ballz and four copies that
  are learned by answers (paint rows of the room's stray cat) do change the
  published pose (17 and 29 poses in 120 and 140 updates).
- A pet put away and taken out again: whether it is the same sprite object
  to the count of differences was not checked.
- A texture block that were written in place would give wrong poses until
  that pet's next self-check, within 8 jobs. Nothing in the game writes one
  in place (the replica, above), and the Node check that keeps every block a
  native draw locked finds none changed through painting, wiping clean,
  growing and ordinary play; when the test writes the blocks itself, every
  published pose drawn from the earlier copy differs from the native pixels,
  which is the comparison the self-check makes.
- A dressed pet is not compared with `render()`: the Node fixture loads no
  Clothes modules, so a pet with a clothing row cannot be built there.
- A breed with its own palette was not run with the worker. By reading, the
  capture is taken while that pet's table is the palette, so its jobs name
  that table.
- A pet that carries a pet, and the pet it carries, have no in-between poses
  with or without the worker
  ([pose-level frames](../performance/presentation.md#pose-level-in-between-frames)).
- The phone profile slows the page's thread only; a phone was not used.

## Reusing the last copy of a pet's frame

At 40 and 60 FPS the pose worker can reuse its last copy of a pet’s frame and point coordinates. The sender requires a copying transport and a preceding private capture of the same pet and sequence. The receiver checks the sequence before drawing and can recover on the next independent endpoint if a message is missed. Five one-point jobs, including an exposed capture and an interruption, sent 4,110 bytes of previous coordinates versus 6,850 bytes before the change. This counts coordinate payloads only. End-to-end frame times on hardware remain unmeasured. When a narrow sprite moves horizontally, capture copies only the columns that can contain painted depth. A 19-by-32 patch copied 256 depth words instead of 608 with identical output in both JavaScript and WebAssembly. Replacing a resized bitmap also releases its unpublished layer buffers while previously published patches keep their pixels. Debug Pause stops the two-millisecond idle sampler used to budget interpolated poses; resuming starts one fresh sampler. The timer and close-cancellation paths have component coverage. The hosted paused-exit scenario remains to be run.

## Crash diagnostics during play

A pointer press, a menu command and the five-second status check each take a fresh diagnostic sample. In the main-thread runtime they skip the Red Toy Car actor-list search and the autosave and intro-dialog diagnostics, which the crash report never displays. Two successive samples at the same tick still capture a changed room and Case state. The full snapshot still collects all three items. Its Red Toy Car check takes the current actor vector once per nonempty search. For three actors the regression measured three vector lookups before the change and one after it. Report-only samples perform zero lookups. The check reads the live slots again on the next search, so a moved or removed car takes effect even when another car remains registered. A missing room or an empty registry takes zero vector lookups. This also applies to the full snapshot the worker publishes every 50 ms. The page reads the worker's latest published result.

A healthy initialized worker passes its full snapshot to `postMessage` directly. A component test using a real message port counted one stringify and one parse per publication before the change and zero after it. The receiving host gets an independent copy. Startup, faults, terminal states and snapshots missing their health indicators retain their JSON normalization, including its handling of thrown error objects.

## Worker calls between frames

Worker and page calls exchange JSON through a shared memory slot. On engines that can encode directly into shared memory, a message whose UTF-16 length guarantees it fits is written to the slot without allocating and copying a separate UTF-8 payload. The sender publishes the new length and turn only after the write. A receiver whose decoder accepts shared memory reads only that published byte range before acknowledging or replying. The following shorter message ignores any bytes left by the previous one. The copying paths remain available for longer writes and for encoders or decoders that require private memory. Tests cover exact Unicode bytes, the previous contents after overflow and 200 exchanges through a real worker thread. No frame-time gain has been measured.

## Bugs

- [A frame for a released canvas stopped the game](bugs/port/a-frame-for-a-released-canvas-stopped-the-game.md) (port): A canvas's handle release overtook its last frame on the way to the page.
