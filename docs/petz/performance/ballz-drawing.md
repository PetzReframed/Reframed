# Ballz drawing cost

[Documentation](../../README.md) | [Performance](README.md)

What drawing a pet's balls, lines and textures costs in an update and what was changed to reduce it: storage spans,
the drawing kernel, the bookkeeping around each primitive, allocations in the pen and in texture runs, and the call
glue of texture drawing outside the pet. It also states why a pig family gets no in-between poses. Every change here
is exact: the same pixels, bytes, random draws, calls and failures as the checked code, which stays in the modules as
the fallback. Over the page's own world, the [production-world shortcut](#production-world-shortcut) also leaves out
property reads and repeated texture lock calls that nothing after a draw can see.

All figures come from one development machine that ran other work during the measurements (its load is given where
it was recorded), so wall times are noisy. The comparisons are therefore of two trees that differ only in the
changed modules, run alternately (A is the tree without a change, B the tree with it), or of the share or inclusive
time of one function group in a CPU profile. `d` is the interval the presenter's `drawCost()` measures: one pet's
native Ballz draw, from observation to drawn. The whole-game gates that each change left unchanged are named with
the change; their values are listed once in
[the gates of every change](update-cost-scenes-and-weather.md#the-gates-of-every-change). The measurement and
differential harnesses are not tracked unless a test file is named; the checks are described in
[performance checks](../testing/performance.md) and
[checks of the update-cost passes](../testing/performance-update-passes.md).

## Ballz drawing spans

The private draw-order inverse map records the lowest and highest DWORD it writes, including
eye and foot exchanges. Before a later draw reuses the map, a 67-ball pose clears 268 bytes
instead of all 2,088 bytes of the native stack. A single entry at either end of the stack
clears four bytes. These are byte counts. The cost of tracking the bounds and the resulting
frame-time change have not been measured.

When shading is disabled, the draw-order pass reads the private base-ball count once to skip directly to the extras. Each extra still reads the current count and its active cell. A 67-base-ball fixture with two extras counts 70 reads of the count DWORD across the checked pass and four on private native storage, including the initial read that determines the total. Shared storage and delegated count accessors retain per-ball reads. This is an operation count. Its effect on browser frame time has not been measured.

The draw-order pass checks the sort buffer and both shading buffers directly for overlap with the depth source. This removes the temporary arrays used to pass and iterate over those buffers, and each pass reuses the depth field name. Checked and optimized sorts are compared on generated depths, ties, shading boundaries and failing reads. Browser frame time for this change remains unmeasured.

The circle and line primitives of Ballz drawing validate their storage once per call and then read and write its
bytes directly. `nativeRuntimeSpan(value)` in `native-runtime-memory.js` returns what `bytes(value)` and a record
over value's owner would use: the owner's freed check (`access()`), its DataView, value's byte range in the owner,
the heap's token lookup and a check that the heap's `bytes`, `readPointer` and `writePointer` are still its own. It
returns null for unowned or freed storage, a view outside its owner, or a heap whose byte, pointer or view methods
were replaced. `web/petz/native-draw-spans.js` has the reads and writes built on it.

Routines with a span path:

- surface circle 467500, filled 4657c0, thin 465a70 and thick 466000 bodies;
- circle texture preparation 4643d0;
- surface line 4684a0, with the scanline bounds and raster over the polygon's automatic bytes;
- the Ballz line pen 45a570 (`line` in `native-ballz-line-drawing.js`).

Each routine registers its automatic bytes and then validates the surface, the pen and its own frame for the lengths
its checked code projects. If any validation fails, the unchanged checked code runs. Otherwise the same statements
run in the same order on the bytes:

- Every read and write repeats the owner's freed check, with the same failure message.
- A pointer slot reads through the token map only when the word is aligned and `readPointer` is the heap's own;
  otherwise it calls `readPointer`.
- The known surface table's (5aa34c) +4, +10 and +c virtuals and the known texture's (5ab550) +c and +10 virtuals
  read their fields directly.
- Other virtuals, the texture lock and unlock, and every world hook are the same calls with the same arguments.
  Record arguments are created only when such a call needs one.
- In the line pen, reads of the model, frame, points and texture additionally require that the heap's methods are
  unchanged and that the value still has the `backing` it had at validation. Otherwise that read is the checked one.

Write order, values, random draws, texture virtual calls, stack-frame registration and release, and pixels are
unchanged. Drawing writes the same bytes to the same places, so the pose-frame replay needs no change.

A span path for texture lock and unlock (492410/492560 and the XMemory lock and unlock) was also built and verified,
then removed: their share stayed at 5.1% of update samples. Their cost is the variant pointer-array accessor, the
pointer store, the `globalLock` and `globalUnlock` host calls and the accessor re-validation each such call
requires. (The later [span variants of the lock](#span-lookups-row-loops-and-the-texture-lock) work on the XMemory
fields instead.)

**Verification.** The cat-pair observation (300 updates, 681 published frames) gives identical per-update frame
hashes and an identical goal/plan frequency line for A and B after each step. The virtual-time start-up check gives
final display hash `1837185183` on both trees. The in-between pose test and the drawing, texture and record tests
pass. The differential test is described in
[Ballz drawing span checks](../testing/performance.md#ballz-drawing-span-checks).

**Measurements.** A is a snapshot of the tree; B is A plus only these files. The machine was at 80 to 100% load
throughout.

Share of world-update samples in the Node cat-pair profile (300 updates):

| | A | circles | plus lines | final |
| --- | --- | --- | --- | --- |
| Ballz drawing | 43.9% | 41.0% | 37.2% | 37.8% |
| Surface circles | 16.3% | 11.9% | 12.2% | 11.8% |
| Ballz lines | 14.4% | 15.2% | 11.0% | 11.3% |
| Texture lock, unlock and virtuals | 6.0% | 5.5% | 5.1% | 5.3% |
| `native-actor-storage.js` self time | 17.1% | | | 12.7% |

The texture share includes the +c and +10 virtuals, which the circle and line spans do not route through it.

| Measurement | A | B |
| --- | --- | --- |
| Node cat pair, CPU per update, median / p95 / mean | 281 / 500 / 312 ms | 250 / 454 / 280 ms |
| Native pet draw `d` in Node, median / p90 | 38.7 to 39.2 / 46 to 48 ms | 30.3 to 30.7 / 38 ms |
| Browser bench (saved test male cat, four arms), median | 78.2 / 76.7 ms | 75.0 / 73.1 ms |
| Ballz share of browser bench update samples | 27.8 / 26.9% | 23.4 / 24.1% |

The Node rows come from two A and two B runs, alternated. Paired update by update, CPU time is 11% lower (median
ratio 0.889, total 0.895) and wall time 10% lower (0.895). The B timing runs and `d` also included the removed
texture-lock path, which made no difference to the texture share.

`d` fell by about 22% in Node, but at 30 ms on this machine it stayed above the 14 ms (60 FPS) and 22 ms (40 FPS)
thresholds at which pose frames turn on.

The browser bench's paired median ratio is 0.979 (total 0.998), within its run-to-run noise. Ballz drawing is a
smaller share of this one-pet update, and its share fell by about four points. A bench after the circle and line
steps alone gave 63.3 / 66.8 ms before and 65.1 / 65.1 ms after.

**What the spans left in Ballz drawing.** Stack-frame registration is 2.5 to 3.7% of update samples, from two
`WeakMap` insertions per fresh host-supplied frame; changing that would change memory-layer semantics. Texture lock
and unlock are 5%, pen preparation 4.8%, paint 3.7%, and the coordinator's per-ball reads (Ballz accessors and
model, state and frame bytes) about 3%. In the remaining circle and line time, about half is the rasterization and
rotation work itself. With the spans alone Ballz drawing was still about 38% of the Node update, so these paths
alone could not reach 50 ms per update.

## Ballz drawing kernel

Incremental changes to the storage layer each gained 1 to 6% (up to the
[sixth pass](update-cost-records-and-memory.md#automatic-frame-registration-on-the-buffer)). The kernel replaces the per-call storage work
of a pet draw instead. `web/petz/native-ballz-draw-kernel.js` runs the Ballz drawing coordinator's ball loop
(459140) and its main callees over storage views made once per draw:

- the pen 458740;
- paint 458b70 with its PaintBall prepare, placement and draw (474640/4748d0/474b30);
- the line list 458e30, the line pen 45a570, the surface line 4684a0 and its scanline raster 468470;
- the surface circle 467500 with the filled, thin, thick and clipped bodies (4657c0/465a70/466000/466920) and
  texture preparation 4643d0;
- the XTexture lock and unlock (5ab550 `+4`/`+8`, 492410/492560);
- the attached-resource count check.

The kernel also draws the eyes (the iris 459ba0) and the whiskers (458f00 with the line 467e50 and its raster
467bf0), as [eyes and whiskers in the kernel](#eyes-and-whiskers-in-the-kernel) describes. Rotated and highlight
circles, the clip effect and every world hook run the module code.

**Context.** After the draw order is sorted, the coordinator asks for a kernel context. It gets one when the Ballz
is a base allocation of the drawing heap, its decorating accessors are its own, its `+9a20`, `+9cc` and `+a220`
members are plain `Int32Array`s, the destination belongs to the same heap, and the heap's byte, pointer and view
methods are its own. Otherwise the unchanged checked loop runs. Each other object the draw reads (model, frame,
points, state, surface, textures, paint rows) gets one `nativeRuntimeSpan` per draw, made at its first use.

**What each access repeats.** The checked code finds the owner, builds a record or projection, and looks up a
DataView on every access. The kernel reads and writes the span's DataView directly, but repeats every check that can
change the outcome:

- the owner's freed flag: a freed owner takes the checked access, which raises the same error;
- for projections whose checked code reads through the value (`i(model,o)`), the backing the span was made with;
  routines that project once per call re-make their spans at entry instead;
- the value's own byte range: an access outside it takes the checked one, which raises the same `RangeError` or
  pointer failure;
- for pointer words, alignment and the heap's own `readPointer`, `writePointer` and `bytes`.

Calls are the same calls with the same arguments, in the same order: stack providers and frame registration and
release, `getShell`, `nextRandom`, `globalLock`/`globalUnlock` through the raw-memory module's own XMemory lock and
unlock, texture variant builds, world hooks and resource virtuals. Pointer stores go through `writePointer`, so
tokens are made in the same order. A projection whose only use is its pointer token (the pen's `+30` rotation pair
and the PaintBall `+7c` angles) is made once per owner offset and kept, because tokens are per owner and offset.
Over the page's own world the [production-world shortcut](#production-world-shortcut) leaves out repeated lock and
unlock calls of one texture variant.

**Fallbacks.** Each kernel routine decides at entry, before its first write, whether it can run: a world hook for
it, replaced heap methods or a span that cannot be made sends it to the checked module code. Where that decision
falls after the routine has registered its automatic frame, the module's own body after registration runs: the line
pen, surface line, filled, thin, thick and clipped circles, texture preparation and paint expose that body as
`registered`, and paint also exposes one row (`drawRow`). The texture lock reads its texture, data and variant
words first; any unusual value (a source lock, a non-canonical XTextureData, a slot out of range) takes the checked
lock from the start. The XTexture view's and XTextureData's accessors are fixed when they are made, so reading
their bytes is reading them.

Ballz bytes (order, drawn flags, shading, rotation accumulators and matrices at `+10e8`/`+10f8`), texture recolour
fields `+13c`/`+140`, the surface struct, the scanline and fuzz tables, the destination bitmap, automatic frame
bytes and random draws are written exactly as by the checked code, so the
[pose-level frames](presentation.md#pose-level-in-between-frames) need no change.

**Verification.** Each stage was checked before the next was added, with A a copy of the tree with the kernel
removed and the module splits reversed:

- cat-pair observation, 300 updates: identical per-update frame hashes (681 frames, `b426357b`) and goal/plan
  frequency line on A and B;
- virtual-time start-up check: final display hash `1837185183` on A and B, on the main thread and with `--worker`;
- the in-between pose test, the related drawing, texture and record tests, the server tests and the stack-provider
  registration test pass;
- the differential test is described in
  [Ballz drawing kernel checks](../testing/performance.md#ballz-drawing-kernel-checks).

**Measurements.** A is the tree without the kernel and module splits; B is the same tree with them. Load
(`\Processor(_Total)\% Processor Time`) is given per run.

Node cat-pair observation, 300 updates, `d` hooks installed (two pets, 881 draws), A and the stage trees alternated
twice:

| Tree | Load before | CPU per update, median / p95 | `d` median / p90 | Paired update ratio to A |
| --- | --- | --- | --- | --- |
| A | 69 to 100% | 203, 171 / 407, 360 ms | 28.0, 21.0 / 34.5, 29.6 ms | |
| Loop and lines | 67, 8% | 141, 109 / 266, 234 ms | 15.8, 12.9 / 23.5, 17.3 ms | 0.90 |
| plus circles | 98 to 100% | 171, 157 / 375, 343 ms | 19.4, 18.6 / 26.4, 25.3 ms | 0.90 |
| plus pen and texture lock | 71 to 77% | 141, 141 / 328, 328 ms | 14.8, 13.9 / 21.5, 20.7 ms | 0.79 |
| plus paint and clipped circles | 74 to 89% | 156, 156 / 359, 345 ms | 13.2, 14.2 / 18.7, 19.9 ms | 0.83 |
| plus raster and resources (final) | 56 to 68% | 141, 156 / 375, 328 ms | 12.9, 13.4 / 18.7, 18.6 ms | 0.81 |

The loop-and-lines row comes from a separate pair whose A runs (37 and 72% load) gave `d` 16.3 and 17.2 ms; its
ratio is to that A. Under this load `d` fell by about half in Node. In the final profile Ballz drawing is 32% of
world-update samples, against 45% without the kernel.

Real production page in headless Edge, saved test male and female cats, 200 updates per run, A and B alternated
twice per runtime:

| Run | Load before / during / after | Update median / p95 | Updates per second | Over 50 ms | `d` median / p90 |
| --- | --- | --- | --- | --- | --- |
| Worker A | 35 to 42 / 51 to 56 / 46 to 50% | 74.9, 70.5 / 111.7, 99.9 ms | 12.0, 12.9 | 197, 196 | 10.9, 10.9 / 16.5, 15.4 ms |
| Worker B | 39 to 45 / 46 to 56 / 29 to 35% | 66.5, 56.2 / 119.1, 85.7 ms | 13.1, 15.4 | 168, 143 | 6.3, 5.6 / 10.3, 7.6 ms |
| Main A | 30 to 32 / 52 to 54 / 34 to 50% | 67.0, 63.9 / 100.7, 95.9 ms | 12.9, 13.9 | 196, 182 | |
| Main B | 38 to 50 / 49 to 55 / 32 to 34% | 56.0, 49.0 / 90.0, 77.1 ms | 15.2, 16.5 | 139, 98 | |

`d` is not measured on the main thread, where the pose presenter is not installed. On the page, `d` fell from about
11 ms to about 6 ms per pet, and updates are about 10 to 20% shorter. In the best main-thread run the median update
was 49 ms, but most updates were still over 50 ms. No worker run posted a `poses` message or switched capture on (0
of 200 updates), because updates left no idle time.

**What the kernel left.** In the final Node profile, the largest items inside Ballz drawing are:

- automatic-frame registration: `register` is 8.6% of Ballz samples, plus the providers and release;
- pointer token resolution and checked `bytes` calls of the routines that run module code (iris, whiskers, toys
  drawn through Ballz);
- the per-draw span lookups (2.5%);
- the XMemory lock and unlock and texture variant builds.

The next three sections take these up. The rest of the update (script pops, frame publication outside Ballz,
footsteps) is the larger part. With `d` at about 6 ms, one posed pet at 60 FPS needs the rest of the update under
about 26 ms (44 − 3*d*). At 40 FPS it needs about 32 ms.

## Bookkeeping around each primitive

Solid, non-grey BGR spans of at least 64 pixels on private storage now seed four pixels and
double the completed prefix until the span is filled. For a 256-pixel span this takes three
DWORD stores and six overlap-safe bulk copies, replacing 192 individual DWORD stores. Both
paths write the same 768 destination bytes. The authored fixture verifies unaligned subviews,
untouched neighbors and the number of bulk copies on both sides of the threshold. The profile
includes circle and line rasterization but does not isolate long solid spans or their timing.

For indexed textures, a line or circle span of at least 16 pixels can read four texture indices
together, apply the pen's selective or full palette shift, and expand their four palette entries into
three packed BGR DWORDs. Four pixels take one texture load, four palette loads and three output
stores, down from four, twelve and twelve. The final one to three pixels retain byte writes. An authored
fixture checks the exact read and store counts, unaligned destinations and nonzero fourth palette
bytes. These counts apply to qualifying spans; the profile's roughly 50 textured lines per cat-pair
draw does not identify their span lengths or shifts. The frame-time change has not been measured.

Four equal texture indices now need one palette load instead of four. In a read-only scan of the
original 8-bit bitmaps, 1,699 of 2,314 complete four-pixel groups in COTTON and 181 of 256 in
COTTONWHITE contained a single index. The count starts at the left of each bitmap row and excludes
padding and incomplete groups. Actual drawing can start at another column. The authored fixture
checks mixed groups, selective recolouring, transparency, palette changes and untouched output
bytes. It counts palette reads separately from timing.

The same scan found 1,435 groups in COTTON and 118 in COTTONWHITE identical to the immediately
preceding group in the same row. A packed span now retains its last opaque group as three BGR words.
Repeated patterns reuse those words without another palette lookup. In the authored eight-group
opaque fixture, this cuts palette loads from 26 to 13. Mixed transparent groups still preserve
individual destination pixels, and each new span reads the current palette.

Long runs can also reuse the BGR bytes already written. In COTTON, 1,574 of those 2,314 four-texel
groups lie in runs of four or more identical groups, including seven full 26-group runs. After
writing the first two groups the rasterizer doubles the finished prefix until it fills the run.
For 104 repeating texels this takes six DWORD stores and four bulk copies in place of 78 DWORD
stores. The fixture checks a mixed-colour pattern, a transparent break, a three-pixel tail and
the untouched bytes on both sides. Actual span lengths and frame-time impact remain unmeasured.

Mixed groups and short runs skip the additional buffer and bounds checks for bulk copying. The
rasterizer performs them once when a third identical group actually needs them. With the DataViews
already established, a 32-texel mixed span and an eight-texel repeated span each read the backing
buffer properties six times instead of ten. A 32-texel repeated span reads them nine times.

The checked PaintBall path constructs its renderer on first use and reuses the circle and texture recoloring services across markings. Each draw still reads the current renderer override. Comparisons cover front-facing and hidden paint rows in shared and private storage, plus installing and removing an override between draws. The allocation reduction has no browser timing measurement yet.

The fallback byte reader for thin and thick circles passes the drawing context and storage directly. This removes one temporary function per checked byte-storage lookup. Its effect on frame time has not been measured.

**Where the time was.** The
[first profile of the logic update](profiling.md#every-room-profiled-twice)
put the Ballz pet drawing (the per-ball loop of `459140` with the pen `458740`, paint `458b70`, lines
`458e30`/`45a570`/`4684a0`, circles `467500`..`466920`, texture window `4643d0` and texture lock/unlock
`492410`/`492560`) at 12–28% of an update with two pets, and its pixel loops at 2–9%. Most of the rest was heap
bookkeeping around each primitive. Every circle body, line, surface line, texture window, paint list, clipped circle
and pen rotation gets a fresh automatic frame from its provider (`new Uint8Array(n)`), and the kernel registered
each one with the heap, made a span for it and released it.

**Root cause.** For a `Uint8Array` of 64 bytes or less, V8 keeps the bytes inside the array object, so the first
`.buffer` read (in registration, or in a `DataView`) copies them out into a new ArrayBuffer. In a microbenchmark
that cost about 0.8 µs of the 2.5–2.8 µs that registering, spanning and releasing a 48-byte frame took. Every small
automatic frame that is registered or viewed pays it once. (The
[generic heap layer](update-cost-scenes-and-weather.md#the-generic-heap-cost-per-operation) builds on the same
finding.) A line's surface routine also made a heap record for the `+c` output of a texture's virtual call, even
where the direct path did not use it (about 1.5 ms per update in the profile), and base-allocation reads went
through the checked `data()` lookups.

**What changed** (`web/petz/native-ballz-draw-kernel.js`):

- A frame nothing else can reach stays the provider's own bytes. Its span reads and writes the bytes directly, as a
  little-endian `DataView` would, with the same `RangeError` outside them, and never makes an ArrayBuffer. The frame
  is registered only where the checked code lets it escape: a heap record over it, a pointer write the kernel cannot
  store as its token word, a hook, a checked module or fallback it is passed to, or an exception that leaves it
  live. In that last case the checked code leaves the frame registered and live; where it releases the frame on a
  native error, the kernel releases it too. A null pointer, or a live base allocation whose token word the kernel
  has just read, is stored as that word. This is what `writePointer` stores, since a base allocation's token is the
  word it resolved from and a fresh frame holds no temporaries. Bytes the heap already registered, or that cannot
  carry a registration, take the checked registration, so it fails where the checked code fails.
- The `+c` output record over a kernel frame is made where it is passed. While the heap's methods are its own,
  making it cannot be observed. Once a callback replaces them, the kernel makes it where the checked code first
  makes it.
- A base allocation's or a record's span is kept for later draws while the allocation is live and the record's
  backing is unchanged, instead of being made again at first use in each draw.
- `data(v)` for a live heap view, while the heap's `bytes()` is its own, is the allocation's own `DataView` (for a
  base allocation) or the view's `DataView`. These are the same views the checked lookup returns, or views over the
  same bytes. This covers the pen's points, the state and the Ballz, the paint rows, the body colour map, the width
  and delta tables, and the line colour map and scanline rows.
- A paint row's `+7c` token view takes its owner and offset from the row's span. The pen's angle pair takes relative
  offset 0 for a base Ballz. The shell and frame-provider callbacks are called without an argument array.

`web/petz/native-ballz-storage.js`: a decorated Ballz, frame or Cartesian accessor, and a DWORD vector cell, check
their allocation's lifetime through its span (the same failure) instead of calling `bytes()`, while the heap's
`bytes()` is the one the span was made under. This getter is also on the PopScript path.
`web/petz/native-raw-memory.js`: the lock's `GlobalLock` and the unlock's `GlobalUnlock` are called without the
argument array.

**One contract change.** A world callback cannot release a kernel frame early (`releaseStackStorage` on a
provider's array the kernel kept as its own fails as "owned allocation"). No production or fixture callback does
this. Calls, arguments, frame bytes, pointer writes, random draws, heap and stack diagnostics after success or
failure, and every failure are those of the checked code.

**Verification.** Seeded draws (400 each) compare the kernel with the checked drawing code and with the former
kernel. Each comparison checks the outcome or error, the pixels, the Ballz, model, frame, state and texture bytes,
the frame bytes, the stack and heap diagnostics, random draws, scanline state and hook calls. Faults are injected at
the shell, texture lock and stack-provider calls: storage freed, frames released early, heap methods replaced, and
the model's backing moved. The internal comparisons of the kernel's
[line](../testing/performance-update-passes.md#update-cost-seventeenth-pass-checks) and
[raster](../testing/performance-update-passes.md#update-cost-sixteenth-pass-checks) routines, which log every world
read and write, still match. 200 seeded storage runs equal the former storage module. On the cat pair (300 updates),
the per-update frame hashes of the former and current modules, in otherwise identical snapshot trees, are
identical, and the virtual-time gate and the Node scene benches (100 updates) give the
[gate values](update-cost-scenes-and-weather.md#the-gates-of-every-change). See
[the checks](../testing/performance-update-passes.md#update-cost-typed-array-push-ballz-drawing-checks).

**Results** (cat pair, 300 updates, the same snapshot tree with the former or current modules, run alternately on a
fully loaded machine): the median wall time of one pet draw fell from 11.7–14.6 ms to 9.0–10.7 ms (first
comparison, two rounds) and from 11.9–12.6 ms to 9.8–10.3 ms (final tree), about 18–25%. With about 2.9 draws per
update, that is roughly 2–3 ms per update at this load. Sampled (250 µs) inclusive draw time per update: 44.7 →
41.9 ms, with `circle` 13.5 → 11.8, `body` 11.5 → 9.9, the surface line 10.9 → 8.8 and the texture window 5.7 →
4.8. An in-process interleaved microbenchmark over the kernel test's seeded scenes (12 balls): 857 → 754 µs per
draw (−12%). The estimate made from the profile (−7 to −13 ms) assumed that all the bookkeeping could go. What was
left is mostly the checked heap layer outside these files: XMemory accessors in the texture lock
(`native-memory-storage.js`), record pointer writes into the coordinator's frame, the world scanline accessors, and
the iris and whiskers modules.

## Span lookups, row loops and the texture lock

**Where the time was.** In the
[second profile](profiling.md#what-the-second-profile-left-by-group) the Ballz
pet drawing was the largest target: 10.2 ms per update with two pets. A per-draw count on the saved cat pair (a male
B+W Shorthair and a female Calico) gave about 50 textured lines, 75 circle bodies, 10 clipped circles, 18 paint
lists, 120 texture locks, 900 circle rows and 800 line rows per pet draw, with about 7,000 span lookups. In a Node
draw bench (each pet drawn 40 times in a row after 30 cat-pair updates, 100 µs samples), the span lookup map alone
was 5% of the draw, the `data(state)` projection the pen rereads for every ball 2.5%, the XMemory field accessors
and pointer writes of the texture lock and unlock 9%, and each body's texture window a new registered byte view
(about 2%).

**What changed** (output bit-identical):

- `web/petz/native-ballz-draw-kernel.js`:
  - The span lookup keeps the two values looked up last, which every update of the per-draw map also updates.
  - The pen (`458740`) reads the BallState words +40..+5c from the state's span once its `data(state)` check has
    passed (a live span whose backing is the one it holds): that view's bytes are the span's.
  - A row loop (line rows of `4684a0`, the filled, thin and thick bodies and their texture rows) reads the pen's
    +14/+18 and the frame's stride output once, at its first row. The loops make no calls and write only the
    pixels, which lie in another live allocation than the pen's and the frame's bytes (the heap keeps live
    allocations apart; a frame is a fresh array), so every row would read the same words. The heap's methods must be
    its own when the pixels are acquired.
  - The surface line keeps its polygon in locals until the polygon call or the bounds adjustment, stores each word
    where the checked code stores it (so a rounding failure leaves the same bytes), and computes the scanline
    module's `boundsAt` inline.
  - A body's texture window (`4643d0`, `owner.bytes(buffer,offset)`, a new registered view) is left as the span's
    bytes, offset and size where those checks pass. The spans copy reads it in place (`copyNativeTextureSpanAt`) and
    makes the window view only for the per-byte path. `prepareTexture` called alone still returns the view.
  - A paint row's view (`heap.bytes(storage,row*0x90,0x90)`) is kept, per storage and absolute offset, while the
    storage has a live span: a later call would make an equal view.
  - The line routine's two deferred outputs (+74, +84) are bits, not a `Set` per surface line.
  - Texture lock and unlock go through the raw memory module's span variants.
- `web/petz/native-raw-memory.js`: `lockSpan`/`unlockSpan`, the lock and unlock of `441ad0`/`441b20` for an XMemory
  whose fields `nativeMemoryStorage` installed over a span, with each field access made as its installed accessor
  makes it (the same reads, writes, calls and failures), without the property lookup and accessor call. As in the
  XMemory line reader, the installed accessors are taken to be the receiver's fields.
- `web/petz/native-memory-storage.js`: the installed accessors are made per field kind, without the kind tests per
  access; `nativeMemoryStorageSpan(receiver)` returns the span they read.
- `web/petz/native-palette-spans.js`: the texture span copy has one loop per shift mode, and
  `copyNativeTextureSpanAt` copies from a window of a larger view.

Two changes were tried and not kept, because an existing comparison would have had to change with them: reading the
published palette owner (`global662cd8`) once per loop (the kernel's
[line comparison](../testing/performance-update-passes.md#update-cost-seventeenth-pass-checks) logs every world
read), and the raster's row views through the allocation's own `DataView` (the
[raster comparison](../testing/performance-update-passes.md#update-cost-sixteenth-pass-checks) extracts the raster
body with its own helpers).

**Verification.** A frozen copy of the former modules and the current ones draw 600 seeded Ballz scenes, each drawn
twice, with faults at the shell, lock and stack calls: outcomes, pixels, Ballz, model, frame, state, texture and
frame bytes, stack and heap diagnostics, random draws, scanline state and hook calls are equal (and equal to the
checked drawing code). 300 seeded XMemory sequences with null locks, freed handles and receivers, and heap methods
replaced from a callback give equal results for `lock`/`unlock` and their span variants. The kernel, line, raster,
storage and memory tests pass. The cat pair at 300 updates gives the same per-update frame hashes with the frozen
and the current modules, and the 60-update virtual-time gate gives the
[gate values](update-cost-scenes-and-weather.md#the-gates-of-every-change).

**Results.** Node draw bench (each pet 40 draws, five rounds, two interleaved runs of each side): 3,600–3,700 µs a
draw before, 3,380–3,400 after (−6 to −8%). Browser, the cat pair in the Family Room, Back Yard and Snow Scene, two
interleaved rounds per runtime (Fast weather on, 40 measured updates): the Ballz drawing group went from 8.3 to
8.0 ms per update in the main runtime and from 9.6 to 8.5 in the worker (about −0.7 ms per update, −7%), within the
load noise of busy time. The estimate of 2–3 ms assumed the per-primitive bookkeeping could all go. What was left,
outside these files: every textured line registered its 64-byte frame to store the texture's pointer token (about
50 per pet draw, 4–5% of the draw), the iris (`459ba0`, 7% of the draw) and whiskers (`458f00`, 3%) draw through
the checked circle module, and the heap's pointer writes and token lookups. The held tokens below remove the frame
registration.

### Held pointer tokens

`native-runtime-memory.js` exports `nativeRuntimeHeldToken(value)`: the token a value's allocation holds for its
offset, with no side effects, or `undefined`. A textured line's 64-byte frame took the checked registration only to
store its texture's pointer at +14: each frame was registered, given a base view and a `DataView`, written through
`writePointer` and released. The kernel stores the held token directly for a live value of the drawing heap. That
is exact: `writePointer` stores exactly that token (`pointerToken` returns it before any other step), a held token
is never a temporary, and a fresh frame tracks none. The iris and whiskers read through the `DataView` that
`nativeByteDataView` keeps for a byte view, instead of making one per read. The iris keeps one surface circle module
(it holds no state of its own) instead of making one per circle.

The frozen-copy comparison (600 seeded scenes, each drawn twice, faults included) also draws textures that are
record projections, as in the game, so the held-token path runs; a deliberately wrong token fails it. The iris,
whiskers, kernel, line and raster tests pass. The cat pair at 300 updates, the Node scene benches and the 60-update
virtual-time gate give the
[gate values](update-cost-scenes-and-weather.md#the-gates-of-every-change), with per-update hashes identical to
the tree without the change.

Node draw bench: 3.82 → 3.54 ms a pet draw (−7%). Browser, the cat pair in the Family Room, Back Yard and Snow
Scene, two interleaved rounds per runtime: the Ballz drawing group went from 8.5 to 7.4 ms per update in the main
runtime and from about 9.2 to 8.1 in the worker (median; one worker Snow Scene round had a 13.6 ms spike). Measured
in separate sessions, the group went from 8.3–9.6 ms per update before the changes of this section to 7.4–8.1 with
the held tokens. Still left: the iris and whiskers draw through the checked circle module (since moved into the
kernel, see [eyes and whiskers in the kernel](#eyes-and-whiskers-in-the-kernel)), and the heap's pointer writes and
token lookups.

## Pen rotations and literal runs

Indexed sprite literals (mode 1) now use the texture rasterizer's packed palette expansion when the
full run is in bounds and its inputs are private and disjoint from the destination. The first
pixel still performs the live palette lookup before later encoded indices are consumed. In the
authored 130-run fixture, 4,156 of 4,160 pixels use 1,039 packed index loads and 3,117 BGR stores.
The four scalar pixels preserve the first lookup and the first run's tail. The fixture changes
the next index during that lookup and compares every output byte with checked decoding. The
3.5% profile share covers all texture sprite blits; mode-1 frequency and timing were not isolated.

Translucent mode-3 runs also combine four independent byte channels per DWORD while retaining the
original integer one-third and two-thirds weights. A complete 17-pixel run now takes 15 source reads,
15 destination reads, and 15 stores instead of 51 each. The authored fixture alternates both weights,
compares every output byte, and cuts the final run one byte short to check its committed prefix.
Shared or overlapping buffers and incomplete runs keep the ordered byte path. The specific share of
translucent runs in the recorded sprite blit cost has not been measured.

Mode-4 indexed literals can pack opaque groups even when the run also contains transparent index
253. A group of four transparent pixels consumes one input DWORD and makes no stores. Mixed groups
write just the visible pixels. The authored fixture's 128 mixed 32-pixel runs use 1,024 index loads
instead of 4,096. Its six opaque groups per run use 18 packed stores instead of 72 byte stores.
An initial transparent run keeps the palette callback deferred until the first visible pixel.
The fixture changes the next run inside that callback and compares the full result to checked drawing.
Elapsed-time impact has not been measured.

Short literal BGR copies of 12 through 48 disjoint private bytes now transfer complete DWORDs and
then the remaining bytes. An authored 16-pixel sprite run uses twelve loads and twelve stores
instead of 48 of each. The fixture tests all four tail lengths, unaligned starts and complete output
bytes, including untouched padding. Smaller runs retain byte copies, and longer runs retain their
bulk transfer. There is no isolated timing for these short runs.

What an update allocates and which of it outlives the scavenges, and two changes that cut allocations without
changing a drawn pixel. Measured in Node with one built male cat in the Family Room; another program
kept the machine 80 to 100% busy through every run, so the comparisons interleave the two sides and take each
update's minimum over the runs.

**What allocates.** A sampling heap profile of 200 updates (a sample per 16 KB, every object kept) finds about
4.0 MB an update, with no large single site: typed-array views (`subarray`, 10%; half of them the three views the
texture sprite kernel made for every literal run it copied), the record-view layer (`createNativeHeapRecordViews`,
pointer-slot `add`, `record`, `plainShape`: about 11%), the Ballz pen (`penPrepare` and the rotations it called:
about 5%, arrays of three per point), the kernel's automatic frames (`frameSpan`, 3%) and the stack-byte providers.

**What survives the scavenges.** The same profile keeping only the objects no scavenge collected: about 705 KB an
update, 16% of the allocation. Heap registration records (`register`) are 10% of it, from heap allocations such as
scene-query vectors and scene ordering that live across updates; the record-view layer 22% (views, their
pointer-slot sets and records, for example the Alpo physics' and the pet draw's); then raw-frame storage rows,
frame-point virtuals, the script queue's stack words and the pet update's per-call factories
(`createNativePetUpdate`, `createNativeWorldUpdate`). The profile names where the survivors are made, not what
holds them across two scavenges: that is not identified.

**Pen and paint rotations** (`web/petz/texture-orientation.js`, `web/petz/native-ballz-draw-kernel.js`). The
kernel's pen (`458740`) and paint (`474640`) turn each point through three rotations that took and returned arrays
of three, about four arrays a point and three points a textured ball. `rotateNativeAddedOffsetInPlace`,
`rotateHeadPointInPlace` and `rotateNativeActorPointInPlace` turn the point in one `Int32Array` with the array
forms' arithmetic and their angle checks and messages; the kernel's points are signed 32-bit words and its offset
angles signed bytes, so the checks of those, which cannot fail, are not repeated. The checked modules keep the
array forms. A point costs 150–230 ns instead of 600–730.

**Literal runs** (`web/petz/native-texture-sprite-pixels-kernel.js`). For each literal run of a texture sprite frame
the kernel made two tails and `copyNativeTextureBytes` a third view to copy the run. Where both tails are in range
and the run's bytes are disjoint (the copy's own condition for its fast path), the run is copied byte by byte up to
48 bytes and through one view above that (a short run's three views cost more than its bytes); anything else takes
the former call.

**Effect.** In two interleaved pairs on the cat (former modules through a resolve hook against the current ones),
every run gives the same frame hash and RNG word after each of 200 updates; the per-update minimum of the
allocation falls from 4.52 to 4.14 MB (median; 142 of 200 updates lower) and the scavenges from 26–27 to 24 per 200
updates. Update time shows no difference at this load. With a built sow and boar in the same room (three Ballz
draws an update with the room's mouse), all 600 draws leave the same destination bytes in every run; their timing
at this load cannot resolve a saving of a few percent of a draw. The checks are in
[pen rotations and literal runs checks](../testing/performance-update-passes.md#update-cost-pen-rotations-and-literal-runs-checks).

## Why a pig family gets no in-between poses

For poses drawn on the game's thread, the frame producer (`web/petz/browser-frame-producer.js`, `plan`) turns pose capture on only
when its budget holds the in-between renders of one pet: budget = 50 ms (divided by the Game Speed) − *busy* −
6 ms, where *busy* is the time since its 2 ms idle timer last ran, that is the update just made with its drawing;
the renders are the in-between phases (two at 60 FPS, one at 40) times `drawCost`, the recent cost of one pet's
native Ballz draw. As many pets get poses as the budget holds whole renders of (see
[pose-level frames](presentation.md#pose-level-in-between-frames)).

The producer's decision was counted at every publication in the Nursery at 60 FPS, 200 updates a session, for the
saved pig mother with her three piglets against the saved bunny mother with three babies (the pets of the
[pig and bunny comparison](update-cost-case.md#pigs-and-bunnies-compared)), the main runtime CPU-profiled as there.
The sessions ran with the machine 80 to 100% busy with another program, so all times are larger than
in that comparison, and natural behaviour took two pets out of the Nursery in four of the sessions. "Former modules" are
the modules without the [pen rotation and literal run](#pen-rotations-and-literal-runs) changes:

| Session | Updates a second | Update median / p95 (ms) | Ballz per draw (ms) | `drawCost` median (ms) | Capture on | Presented frames a second |
| --- | --- | --- | --- | --- | --- | --- |
| Pigs, worker, former modules | 10.1 | 78.9 / 152.6 | 10.6 | 9.4 | 0 of 201 | 28.8 |
| Pigs, worker | 14.1 | 55.1 / 107.9 | 10.3 | 9.5 | 3 of 208 | 38.2 |
| Pigs, main, former modules | 17.1 | 50.4 / 74.4 | 6.1 | 5.7 | 0 of 201 | 17.2 |
| Pigs, main | 17.9 | 44.4 / 63.2 | 5.8 | 5.5 | 17 of 204 | 18.7 |
| Bunnies, worker | 18.9 | 25.3 / 53.3 | 4.3 | 3.7 | 144 of 207 | 50.9 |
| Bunnies, main | 19.9 | 40.6 / 53.9 | 3.9 | 3.7 | 32 of 203 | 19.9 |

With the pigs an update and its drawing leave no time for two renders of a pig in all but a few updates, so the
poses are off and the pigs move at the native 20 a second; the bunnies' shorter updates leave it far more often.
For a pig family to get its poses, an update with its drawing must stay under about 50 − 6 − 2 × 4.7 ≈ 34 ms (the
pig draw of 4.7 ms in that comparison), against the 40.7 to 46.7 ms median measured there. The pen rotation and literal
run changes take about 0.3 ms off a pig's draw in these sessions (6.1 to 5.8 ms in the main runtime, 10.6 to 10.3
in the worker, within the sessions' noise) and do not reach it. Lines, the largest part of a pig's draw, were not
changed: their cost is spread over the steps each line takes in the original's routines (its automatic frames, the
texture lock and unlock, the scanlines, the row fills), none above about 12% of a line in the profile.

The live pose worker has a different admission rule. The producer subtracts measured capture
cost from the update interval's remaining time, crediting capture time already spent. Capture
starts with at least 3 ms left and stays on with at least 1 ms. The roughly 34 ms local-drawing
estimate above therefore cannot establish which stage limits the current worker.

An uninstrumented Nursery session with the sow and three piglets reached 19.86 native updates
and 57.77 presented frames per second at the 60 FPS setting. The severe reported slowdown still
lacks a reproducible workload. A larger rendering change needs evidence from the affected
workload: resident-pet cadence to identify the slowdown and a verified mother/piglet replay to
isolate draw cost. The two measurements are separate because collecting the native pixel
checkpoints changes the timing. [Pig performance diagnostics](../testing/performance-drawing.md#pig-performance-diagnostics)

## Frame publication kernels

The [Ballz kernel](#ballz-drawing-kernel)'s pattern (validate once per routine, then work on typed arrays, with the
checked code as the exact fallback) was applied to the blocks outside Ballz drawing, in profile order.

**Where the time goes.** Real page, worker runtime, the saved test male and female cats in the Family Room, 200
updates, CPU profile of the worker target, machine load about 70%. Shares are of the world update and overlap.

| Block | Share | Largest parts |
| --- | --- | --- |
| Frame publication outside Ballz | about 23% | Case drawing 5.6%, texture sprite blits 3.5% (Case, door, toys), in-between capture 3.1%, display `stretchBlt` 2.4%, region add 2.4%, toys 1.5%, banner text 1.4% |
| Footsteps and footprints | 9.4% | construction 3.3% (Fudger stores 0.9%), initialization 2.3%, destruction 2.6%, footstep sound 2.1% (1.5% is the worker's remote audio call), three ID snapshots per footprint 1.3%, scene walks 1.9% |
| Pose cache (`GetCartesianCoordinates`) | 8.2% | pose geometry 6.3%, spread over frame pose, sizing, rotation and raw-frame acquisition |
| Toy phases with Alpo physics | 6.1% | physics 5.7%, of which the scene candidate query 1.2% |
| Script pops | 20 to 24% inclusive | mostly the footsteps, pose and breed callbacks above; the interpreter itself is under 2% |

The storage layer (`native-runtime-memory.js` and `native-actor-storage.js`) is 35% of self time, and no caller of
it has more than 1.1%.

The JavaScript display `stretchBlt` fallback now reads each private BGR row of at least eight pixels
using overlapping big-endian DWORDs. A shift discards the next pixel's blue byte. The last pixel
uses three individual reads, keeping every read within the clipped row. A 1,024-pixel row needs
1,026 source loads instead of 3,072. The authored test checks RGBA bytes and observed reads for
clipped top-down and bottom-up DIBs. The 2.4% display share above covers all display copies.
The fallback's share and its frame-time change have not been timed separately.

The indexed gameplay primary also uses packed palette expansion when blitting into its 24-bit
secondary. In the authored 1,024×768 surface fixture, the 64×4 dirty rectangle now uses 64 input
index loads and 192 BGR stores, down from 256 and 768, plus one palette word per pixel instead of
three channel reads. The check verifies every converted pixel and the surrounding margin. Timing
for this specific conversion is unmeasured.

Full-width SRCCOPY moves within the same tightly packed DIB use a single overlap-safe byte copy
across the clipped rows. The authored test moves seven rows in one call instead of seven and compares
the whole bitmap with a snapshot for both move directions, both DIB orientations, and indexed and
24-bit pixels. Padded and partial rows still copy individually. Gameplay frequency and elapsed-time
savings for this case have not been measured.

**Changes kept.**

- **Texture sprite runs** (`web/petz/native-texture-sprite-pixels-kernel.js`, 43a970). The checked run decoder reads
  the sprite's live `+8` allocation through its record and the descriptor's `+c` offset before every run, the `+a`
  width after it, and checks every byte through a helper. The kernel keeps those two reads from the last time they
  were made until something could change them: the only call the runs make is the palette's (at the first indexed
  pixel), after which both are read again through the record, and the only stores are into the destination. It
  therefore runs only when the destination is a `Uint8Array` over another buffer than the descriptors, and the
  sprite is a heap record whose `+8` is a direct field over another buffer than the destination, on a heap whose
  methods are its own. Encoded bytes and palette entries are still read in order, so the destination may share
  their buffer. Every access is bounds-checked where the checked loop checks it, with the same failure. Frames
  shorter than 256 encoded bytes keep the checked loop: in a Node microbenchmark on one heap, the kernel took 0.46
  to 0.53 of the checked time for frames of 600 or more runs, but validation cost as much as it saved for frames of
  about 50 runs.
- **Display copy** (`web/petz/browser-surface-platform.js`, `stretchBlt` to a display). On little-endian hosts each
  BGR pixel becomes one RGBA word instead of four byte stores; the bytes are the same.
- **Filmstrip frame names** (`web/petz/native-filmstrip-frames.js`). A frame lookup by name converted the wanted
  name to ANSI bytes again for every entry it compared. Each lookup module keeps up to 256 converted names.
  A cache miss copies the string directly into a terminated byte array, stopping at the first NUL. Names with
  an unrepresentable character before that terminator fail each time. (Its later
  [read-once rule](update-cost-case.md#label-translation-frame-names-the-drawing-body-and-slot-arrows) is on the
  Case page.)

**Tried and removed.** A region-add kernel (47b240 over spans of the region, its rectangle and area arrays and the
automatic frame, with a checked module kept as a reference fixture) passed its differential test and took 0.5 to
0.9 of the checked time in a Node microbenchmark, but region add stayed at 2.4 to 2.6% of the page update (2.5 to
2.7% without it) in two profiled pairs. Its per-call validation cost what the spans saved for the few rectangles a
region holds, so it was removed. (The exact change that region add did get is in
[region add and the raindrop draws](update-cost-scenes-and-weather.md#region-add-and-the-raindrop-draws).)

**Measurements.** A is a copy of the tree with these changes removed; B is the same copy with them. Each tree has
its own `petz` and bundle. Two profiled worker pairs, 200 updates each:

| Run | Load before / during | Update median / p95 | Sprite blits | Case drawing | Display `stretchBlt` | Filmstrip lookup |
| --- | --- | --- | --- | --- | --- | --- |
| A, pair 1 | 58 / 68% | 71.2 / 105.1 ms | 3.5% | 6.9% | 2.3% | 0.8% |
| B, pair 1 | 33 / 63% | 65.8 / 101.6 ms | 2.7% | 4.8% | 2.1% | 0.8% |
| A, pair 2 | 11 / 36% | 55.5 / 103.7 ms | 3.9% | 6.4% | 2.3% | 1.0% |
| B, pair 2 | 26 / 51% | 62.9 / 95.8 ms | 2.5% | 4.8% | 2.2% | 0.8% |

Sprite blits fell by about a third and Case drawing (which includes its blits) by about a quarter: together about
1.5 to 2% of an update. That is below the noise of single page runs on this shared machine, where the same tree's
median moved by 10 to 15 ms between runs.

Unprofiled page runs, 200 updates, A and B alternated twice per runtime. The first set ran with the removed
region-add kernel still in B; the second (final tree) ran with the machine near 100% load:

| Run | Load before / during / after | Update median / p95 | Over 50 ms | `d` median | `poses` messages |
| --- | --- | --- | --- | --- | --- |
| Worker A | 22, 24 / 48, 34 / 20, 21% | 52.3, 51.2 / 78.8, 75.4 ms | 119, 114 | 5.1, 5.5 ms | 0 |
| Worker B | 14, 23 / 30, 54 / 13, 71% | 49.0, 59.4 / 75.7, 88.4 ms | 93, 157 | 5.1, 6.0 ms | 0 |
| Main A | 53, 32 / 56, 56 / 45, 43% | 55.1, 60.9 / 81.6, 95.5 ms | 131, 167 | | |
| Main B | 71, 38 / 59, 39 / 33, 39% | 51.7, 43.9 / 82.6, 65.7 ms | 108, 50 | | |
| Worker A, final, loaded | 100 / 98 to 99 / 100% | 186.0, 121.2 / 335.9, 180.4 ms | 200, 200 | 11.4, 11.0 ms | 0 |
| Worker B, final, loaded | 100 / 98 to 99 / 100% | 114.2, 165.2 / 174.9, 270.7 ms | 200, 200 | 9.7, 13.5 ms | 0 |
| Main A, final, loaded | 100, 100 / 98, 73 / 100, 20% | 84.8, 50.5 / 113.2, 77.2 ms | 200, 105 | | |
| Main B, final, loaded | 100, 29 / 99, 95 / 100, 80% | 83.6, 85.6 / 119.6, 117.7 ms | 200, 200 | | |

Medians follow the load, not the tree: the best main-thread B run had a median of 43.9 ms with 50 updates over
50 ms, at 39% load. No worker run posted a `poses` message or switched capture on. In the Node cat-pair observation
(300 updates, CPU time per update) the paired B/A ratio was 1.00 and 0.95 in two sets, again within the load noise.

**Footprints, pose cache, Alpo physics and script pops: not changed here.** Their profiles do not have the shape the
kernel pattern needs, a routine that reads much of its storage through records:

- Footprint construction and destruction are generic actor construction and destruction (records, aliases,
  reference links, event insertion), already on validated paths where possible (Fudger stores, BallState copies).
  The ID snapshots and scene walks spend their time in table classification chains, pointer token reads and writes,
  and allocations, all of which must stay; spans would remove only the record reads around them, estimated at under
  0.5% of an update each.
- Pose geometry already runs on typed arrays (pose cache slots, the raw frame paths of the
  [third pass](update-cost-records-and-memory.md#raw-pose-paths-ballstate-reuse-fudger-stores-and-id-snapshots)); what remains is rotation arithmetic,
  raw-frame cache acquisition through world services and raw-frame modifiers.
- Alpo physics is dominated by the candidate query's predicate calls and table classification, and by the per-call
  construction of its helpers.
- Script pops read JavaScript arrays (`stack.words`), not native storage; their own decoding is under 2%.

The exact changes these blocks did get are in
[poses, physics, scripts and sound](update-cost-pets-and-dispatch.md).

**Verification.**

- cat-pair observation, 300 updates: identical per-update frame hashes (681 frames, `b426357b`) and goal/plan
  frequency line on A and B;
- virtual-time start-up check: `1837185183` on A and B, both runtimes. For this comparison the check ran with the
  committed `server/petz/native_application_resources.py` in both trees: the working tree's payload with the scene
  packets was then 549 MB, above V8's string limit, so `response.json()` reported "Unexpected end of JSON input"
  before native code ran;
- the in-between pose test, `tests.petz.test_server` and the stack-provider registration test pass;
- the differential tests are described in
  [frame publication kernel checks](../testing/performance.md#frame-publication-kernel-checks).

**What these kernels left.** The rest of the update is spread over hundreds of routines. The largest remaining items
were the storage layer's own self time (record field reads about 8%, `bytes` 4%, frame registration 2.5%, pointer
tokens 2%), the in-between capture (3%), the worker's synchronous remote audio call per footstep (1.5%), and the
factories that many coordinators build again on every call (each draw builds the Case, texture and filmstrip
modules anew). Pose frames need the update under about 26 ms (60 FPS) or 32 ms (40 FPS); local changes of this size
do not get there.

## Texture drawing glue

The call and validation glue of texture drawing (`435540` and its surface services, the sprite blit `43a970`;
`native-texture-drawing.js`, `native-texture-sprite.js`), the Door draw (`4e7e10`,
`native-adoption-door-drawing.js`) and the social query's adjective predicate (`4b6530` with `4ca170`,
`native-pet-social-objects.js`). These are what [Case drawing](update-cost-case.md#what-remains-in-case-drawing)
and the
[scene candidate walks](update-cost-scenes-and-weather.md#what-is-left-in-the-walks) left to other files.

**What the time was.** Every texture draw on the shell's XDrawPort asked for its origin and rectangle about six
times in the clipping steps and six more times in the sprite blit, plus lock, stride, depth and unlock. Each request
ran the generic `call()`: a rest array, the heap lookup of the surface, `readPointer` of its table, the XDrawPort
test and a second heap lookup for its DataView. Each sprite blit also built a whole new texture drawing (DIB
drawing and sprite services included) just to pass its views to the pixel module. A sprite draw walked the
filmstrip's sprite list twice for the same frame (once for its bounds, once for the blit).

**Changes.**

- `native-texture-drawing.js`: each surface service (origin, rectangle, stride, lock, unlock, depth) takes
  `call()`'s steps for its own name, without argument arrays: `port()` is the XDrawPort test and DataView,
  `serve()` the world call with the same arguments. Within one pure run (draw's clipping steps and the 8-bit DIB
  blit after them, one sprite frame blit) a memo keeps the table and DataView that the first request resolved for
  the surface. Only reads run between the requests, so each new resolution would return the same values.
  `world[name]` and the surface's `+0` field are still read on every request in the original order. A world service
  call or the texture-lock path clears the memo, as other code may run there. The memo is held only for a heap
  whose byte and pointer methods are its own (`nativeRuntimePointerWordsAreDirect`), so a replaced `readPointer`
  still sees every call. The sprite services get `held()` views: from its lock to its depth read, the sprite blit
  makes no call but these, so they share one memo, and its palette call and unlock end the run.
- `native-texture-sprite.js`: the pixel views come from the drawing (`held()`) instead of a new drawing for each
  blit. Without views, one drawing is built per sprite service: building one reads nothing and its services keep no
  state. draw passes the selection that its bounds made to the blit's tail (`drawClipped`)
  when the owner is the same, the frame is not negative and no world call ran in between. `select` would read the
  same values again.
- The sprite blit now invokes the pixel decoder directly with the current surface services. It constructs
  the five scalar run helpers only when the kernel declines a supported mode. Across eight kernel-handled
  Case slices, this removes eight per-blit wrapper objects and 48 JavaScript function constructions
  from the source path. The checked decoder still handles aliased buffers and reports the same partial
  writes on malformed data. The counts concern setup work; no new whole-frame timing was taken.
- `native-adoption-door-drawing.js`: the pet-table test compares the three addresses directly. The Door
  creates its scene enumeration services only after its drawing flag is set. Twenty disabled paints still
  allocate and release twenty one-byte native vectors, while creating zero query adapters instead of twenty.
  An enabled Door sends its base filmstrip straight to the shared Alpo sprite routine, and the lock overlay
  reads the signed frame from the actor's reusable byte view. The earlier 0.2–0.35 ms range is for the
  entire Door draw. These changes have no new whole-draw timing.
- `native-pet-social-objects.js`: for the adjective predicate table, the social query's routing proxy runs `4ca170`
  itself (the same reads of the filter, in the same order, and the same calls and results as
  `native-adjective-predicate.js`). Its `+68`/`+18c` actor virtuals call the module's `actorVirtual` directly, not
  through world and the proxy for each term of each child. This is the exact variant taken instead of a Fast
  weather skip of the predicate for weather particles (see
  [what is left in the walks](update-cost-scenes-and-weather.md#what-is-left-in-the-walks)).

**Verification.** Frozen copies of the former modules are swapped in by a Node resolve hook.

- Texture differential: 3,000 seeds and about 19,600 steps. Each seed has XDrawPort surfaces with random geometry,
  depths and pixel buffers, filmstrips with random descriptors and encoded runs, and 8- and 24-bit DIBs. World
  services may redefine any surface service. Some of them rewrite a surface's fields or table, free it, or change a
  filmstrip. Some heaps have a logged `readPointer`. The runs cover `draw`, `drawClipped`, `blitIndexed` and the
  direct surface calls. Results or failures, the world read and call log, and every allocation's bytes after each
  step are identical. Mutants caught: a world call that does not clear the memo, a memo reused across a world
  service, a memo held for a replaced `readPointer`, a reused selection after a world call, and a reused selection
  for a negative frame. The other mutants were equivalent: they cleared after palette or unlock, or tested surface
  or owner identity, which only a world call can change.
- Social-object differential: 3,000 seeds of scenes with weather particles, toys, unknown tables, nested Hosts, a
  parent and the extra terms. Unknown virtuals return numbers or thenables, throw native exceptions, or rewrite the
  filter's term vectors in the middle of a walk. The routing override is sometimes present. Results, failures, the
  world log, the output rows, and heap and stack diagnostics are identical. Mutants of a comparison, of the
  actor-virtual arity and of the nil test were caught. The thenable, mode and table-reload mutants cannot be
  reached through `4b6530`: its filter is always mode 0 with the predicate table, and the unknown virtual's own
  thenable check fails first.
- Node scene bench (one male cat, 100 updates): the frame hash, RNG and state after every update were identical
  with the former modules and the current ones, in the Family Room, Back Yard and Snow Scene, with Fast weather on
  and off.
- The [gates](update-cost-scenes-and-weather.md#the-gates-of-every-change) on the final tree: virtual-time start-up
  at 60 updates (main and worker), the cat pair at 300 updates and the scene benches.

See [the texture drawing glue checks](../testing/performance-update-passes.md#update-cost-texture-drawing-glue-pass-checks).

**Timing.** Browser, served page, headless, cat pair, Fast weather on, 40 updates in each of the six pet rooms.
Snapshot trees were compared: before is the same snapshot with the four frozen modules. Inclusive ms per update,
mean of the rooms, on the final tree, two main-runtime rounds and one worker round:

- Case drawing: 2.23 / 2.13 → 2.09 / 1.75 (main), 2.01 → 1.74 (worker).
- Texture draws, all callers: 1.84 / 1.66 → 1.48 / 1.19 (main), 1.57 → 1.26 (worker).

A round without the selection reuse gave Case drawing 2.90 / 2.30 → 2.29 / 1.94. Over all four main pairs the means
are: Case drawing 2.39 → 2.02 and texture draws 1.89 → 1.46. The Door draw (0.2 to 0.35) and the social query vary
from session to session more than they changed.

Node scene bench, one male cat, Fast weather on, 100 updates, profiled. Mean of the Family Room, Back Yard and Snow
Scene, inclusive ms per update:

- Case drawing: 1.74 → 1.55.
- Texture draws: 1.32 → 1.16.
- Pet social query: 1.72 → 1.40, of which its adjective predicate routing was 0.93 → 0.66.
- Door draw: 0.26 → 0.24.

### Fuzzy surface lines

The span-backed surface-line path avoids three function allocations per line. Fuzzy lines share a frozen pointer-layout descriptor across draws, so the native record cache can reuse its key. The focused scanline checks passed for row publication, backing changes during fuzz generation, exact raster output and random-number consumption. The allocation reduction is established from the draw path. Its effect on frame time has not been measured.

## Line rows as a pixel stage

The surface line's row loop (`4684a0`, `surface()` in `web/petz/native-ballz-draw-kernel.js`) runs in two stages,
so that writing a line's pixels is kept apart from everything else the line reads and stores:

- **Collect.** The loop makes its reads as before and in the same order: two scan-row words a row, the pen's +18/+14
  at the first row and `world.global662cd8` at every row, with the palette taken again when its owner changes.
  Instead of writing a row, it records it as four integers (start, end, pixel offset and texture offset) in an
  `Int32Array` of its own.
- **Render.** `drawNativeLineRows` in `web/petz/native-ballz-line-fill.js` writes the recorded rows in order, each
  with its left border, middle and right border as the loop wrote them. It reads only the rows, pixels, palette,
  texture, mode and colours it is given and writes only the rows' pixels. It makes no world read, call, random draw
  or record access.

The recorded rows are drawn wherever anything else could look at the pixels: before the palette is taken again
(which can call the world's palette service), before a row that the per-row code draws, at the end of the loop
(before the texture unlock and the outline edges) and when the loop throws.

**Declines.** A line takes the stage when its row loop is steady (the heap's methods were its own when the pixels
were acquired, and the pixels are not the pen's allocation), its pixels and texture are plain byte arrays over an
unshared buffer of fixed length, and neither the scan rows nor the texture lie in the pixels' buffer. Its palette
must be such an array too, at least 1,024 bytes long and outside the pixels' buffer, and it is checked each time it
is taken. A row takes the stage when it lies inside the pixels and its texels inside the texture, so each of its
spans takes the checked path of the span functions and cannot fail. Everything else is drawn by the per-row code,
after the rows recorded before it: a short, shared or aliased palette, shared pixels, a texture or scan rows in the
pixels' buffer, and rows past the end of the pixels or the texture.

**Premise.** Writing a row later is exact when nothing between the row and the draw reads or writes the bytes
involved. In between, the loop only reads the scan rows, which lie in another buffer, checks later rows and reads
`world.global662cd8`. The stage takes that read to touch no pixel, palette or texture byte, as the row loops already
take it to leave the pen's bytes alone (see
[span lookups, row loops and the texture lock](#span-lookups-row-loops-and-the-texture-lock)). A palette getter that
drew into the same surface in the middle of a line would find that line's earlier rows not yet written. The game's
world holds the palette as a plain value, which a pet's draw swaps by assignment (`native-pet-palettes.js`).

**Checks.** See [the line pixel stage checks](../testing/performance.md#line-pixel-stage-checks). The seventeenth
pass's line comparison counts the kernel's own palette fills. The rows that the stage draws are no longer among
them, so its expected fill lists changed, while its pixels, world reads and state are still compared with the frozen
seventeenth kernel.

**Gain.** None measured. The line rows' pixel work is a few percent of a pet draw, and recording a row costs about as
much as the per-row checks it replaces. The [pet draw bench](../testing/performance.md#pet-draw-bench) was run in
alternation on the tree before the stage and the tree with it, three runs of 400 timed draws each. The fastest draw
was 2.80, 2.87 and 2.94 ms before and 2.98, 2.92 and 3.04 ms with the stage, and the first quartile 3.24 to 3.47 ms
before and 3.28 to 3.53 ms with it. Runs of one tree differ by about 5%, so the bench shows no gain and cannot rule
out a loss of a few percent. Both trees print the same surface hashes. The stage is kept as the boundary that a later
stage needs in order to write pixels elsewhere, such as on a helper thread.

## Eyes and whiskers in the kernel

The kernel also runs the iris and eyelid routine 459ba0 (`drawIris` in `web/petz/native-ballz-draw-kernel.js`), the
whisker routine 458f00 (`whiskers`), its line 467e50 (`whiskerLine`) and the line's raster 467bf0
(`whiskerRaster`). Each follows `web/petz/native-ballz-iris.js` or `web/petz/native-ballz-whiskers.js` line by line,
with the same reads, stores, calls, random draws and failures in the same order, but reads the draw's spans instead
of checked readers and records.

**Dispatch.** The ball loop reads the iris and whisker hooks as the coordinator's call reads them: once where the
world has none, and three times where it has one (the test, the function check and the call), with the
coordinator's failure messages.

**The iris.** Its 0xac-byte frame is registered and its XColor record at +5c is made as the module makes them,
because each circle receives that record and can pass it on. While the record's pointer slots are the XColor's three
(+10, +30 and +3c), its other words are written through the record's span. A record store of a heap value adds a
slot, which a circle hook can make, and from then on the record's own accessors take every store. Without a circle
hook both circles take the kernel's surface circle 467500: the iris its clipped body, the eyelid the rotated circle
module. Where the heap's methods are not its own, the XColor has no span, and the record and the checked circle
module serve.

**The whiskers.** The pen's 24-byte frame and each line's 20-byte frame stay the provider's own bytes, as described
under [bookkeeping around each primitive](#bookkeeping-around-each-primitive), until a hook, checked code or an
exception receives them. A line hook receives the pen's record, made at that point. From then on the record takes the
pen's stores, and a line without a hook is drawn by the whiskers module, because the hook may keep the record or
store a heap value into it. A raster hook receives records of the line's two points. Without one, the kernel draws the
line with the module's two pixel paths over a span of the surface while the heap's methods, `owner` among them, are
its own, and through the module's raster otherwise. As with the kernel's other private frames, a world callback
cannot release these frames early.

**Fallbacks.** `createNativeBallzWhiskers` also returns `registered` and `lineRegistered`, the module's whisker and
line routines after their frame is registered. The kernel continues with them where a frame has no span, which is
when the heap's methods are replaced. The module itself draws as before.

**Limits.** As for the kernel's other frames, each provider call is taken to return a new array. A provider that
returned an array still in use would make the module's second registration fail, while the kernel would go on. The
coordinator's point (+2c) and offset (+1c) words are read as numbers, as the ball loop reads them. A hook that stored
a heap value into one of them would make the coordinator's records read a pointer there, which the kernel does not
follow. The game installs no such hook.

**Checks.** See [the eyes and whiskers kernel checks](../testing/performance.md#eyes-and-whiskers-kernel-checks).
The [Ballz drawing kernel checks](../testing/performance.md#ballz-drawing-kernel-checks), whose scenes have eyes and
whiskers, compare this path with the checked modules and with the kernel before the typed-array push.

**Gain.** None measured. An earlier profile put the iris at about 7% and the whiskers at about 3% of a pet draw (see
[span lookups, row loops and the texture lock](#span-lookups-row-loops-and-the-texture-lock)). The
[pet draw bench](../testing/performance.md#pet-draw-bench) was run in alternation on the trees with and without this
change, 400 timed draws a run. The fastest draw was 2.81 to 2.95 ms in four runs with the change and 2.92 to 3.04 ms
in three runs without it, and the first quartile 3.22 to 3.51 ms against 3.28 to 3.53 ms. That is inside the 5% by
which runs of one tree differ. All runs print the same surface hashes.

A CPU profile of the bench with the change shows why a pet draw has no single cost to remove. The kernel's own
functions hold 62% of a pet draw and none of them more than 5.2%. The heap's pointer and span lookups
(`web/shared/native-runtime-memory.js`) hold 16%, and the span functions that write the pixels
(`web/petz/native-palette-spans.js` and `web/petz/native-draw-spans.js`) about 10%. By routine, with what each
calls: the line list 36%, the surface circle 30%, the pen 13%, texture preparation 10%, and the iris 6%.

## Production-world shortcut

A kernel draw over the page's own world leaves out bookkeeping that only a test's instrumentation can see. Everything
the game can read after the draw is what the strict path leaves, and every other world takes the strict path.

**The rule.** The project takes this shortcut because nothing the game reads after a draw depends on the bookkeeping
it leaves out. A world counts as the page's own when no hook that a draw would call is installed, the heap's methods
and the world's `globalUnlock` are the heap's own, its `globalLock` is the heap's own or pose capture's lock recorder
over it, the frame providers and `getShell` are those the page installed, and the palette and the destination are
plain. A draw over it may differ from the strict path in the number and order of the world's property reads, in
repeated lock and unlock calls of one texture variant within the draw, and in repeated record and span lookups. After
every draw it leaves every destination pixel, every byte of every heap and global allocation that outlives the draw,
the scanline globals and the fuzz vectors as the strict path leaves them. It makes the same random draws in the same
order, issues and releases the same pointer tokens, makes every other world call with the same arguments in the same
order, and fails where the strict path fails, with the same error and the same bytes. A world that logs, hooks or
proxies, or that holds another provider, takes the strict path, so the existing differential tests of the kernel
compare the strict path as before.

**The gate.** `web/petz/browser-native-application.js` registers its world with `markNativeBallzPageWorld` where it
gives the frame providers the automatic allocator itself. The registration keeps the world's 12 frame providers of the
Ballz drawing and its `getShell` as they are at that point. `createNativeBallzDrawKernel` takes the shortcut for a draw
when its world is registered and `pageNow` finds:

- No hook installed that replaces a kernel routine, a circle, a texture call or the surface line (22 names, the iris
  and whisker hooks among them).
- The registered providers and `getShell` unchanged.
- The heap's methods as the draw found them, and the world's `globalUnlock` the heap's own.
- The world's `globalLock` the heap's own, or a lock recorder that `markNativeBallzLockRecorder` registered over the
  heap's own (see the limits below). A recorder over another function, or a wrapper that is not registered, declines.
- The palette `global662cd8` an own data property with a value.
- A plain destination: at least 0xac aligned bytes whose table word resolves to `5aa34c`.

`pageNow` only reads. It runs again after each world callback and each module the draw runs, and where it no longer
holds, the rest of the draw takes the strict path. `nativeBallzShortcutDraws` counts the draws that took the shortcut,
at the cost of one increment a draw. The [pet draw bench](../testing/performance.md#pet-draw-bench) prints how many of
its timed draws took it.

**What it leaves out.**

- **Hook reads.** A routine that the strict path dispatches on a hook reads none. The gate found none installed, and
  only a callback could install one. The ball loop still reads the iris and whisker hooks as the coordinator's call
  reads them.
- **Palette reads.** A circle body reads `global662cd8` once, and again only after a callback or module. A line reads
  it once, where the strict path reads it at every row. This is the read that
  [span lookups, row loops and the texture lock](#span-lookups-row-loops-and-the-texture-lock) left in place, because
  the kernel's line comparison logs every world read. That comparison does not register its world, so it still sees
  every read.
- **Texture locks.** A textured primitive locks its texture's variant, draws from it and unlocks it, and the next one
  often locks the same variant again. Where a lock made the variant's `GlobalLock` (its count went from 0 to 1), the
  unlock that would end it is deferred, and the next lock of the variant takes the deferral back. In between, the
  count stays 1 and the variant's `+4` pointer and the block's lock stay, which is what the strict unlock and lock
  leave. A deferred unlock is made as the strict path makes it: before a callback or module, before a lock or unlock
  that could write another last error, when the ball loop ends and when an exception leaves it. So the last error,
  the bytes and the lock counts after the draw are the strict path's.
- **Lookups.** The Ballz model and texture list pointers and the frame's points are looked up once and kept until a
  callback or module runs. The kernel writes neither pointer word, and only a callback can free the Ballz or the frame
  or replace the heap's methods. The checks that the heap's methods are still its own, which the strict path makes
  before its span work, are the gate's.
- **Frames.** Nothing more. The kernel already keeps a frame that nothing else reaches as the provider's own bytes (see
  [bookkeeping around each primitive](#bookkeeping-around-each-primitive)), and a shortcut draw registers and releases
  the same frames as the strict path.

**What stays.** Every other world call keeps its arguments and order: the callbacks (polygons, ellipses, virtual
calls, attached resources and raw-memory diagnostics), `getShell`, `nextRandom`, the frame providers and the palette
service. So do every pointer store and temporary slot, and every check that can fail. The coordinator around the ball
loop, the clip rectangle's restore (`459040`) among it, is unchanged.

**Fallbacks.** Where a routine falls back to checked module code (a frame or record without a span, a texture that is
not canonical, a texture lock that fails with a native error, a receiver with another table), the shortcut ends for
the rest of the draw (`stop`). Its deferred unlocks are made, its kept lookups dropped, and every later step reads as
the strict path reads. The modules that a page draw runs in the ordinary way (the rotated and highlight circles, a
texture variant's build and the growth of the scanline vector) run between the same flush and a new gate check
(`routine`), as a callback does.

**Limits.**

- The registered providers, `getShell` and `nextRandom` run without a gate check after them. The shortcut takes them
  to return a value and change nothing that a draw reads, as the page's do.
- A texture lock that fails reports a raw-memory diagnostic from inside the lock. No unlock is deferred at that point,
  because a lock that could fail makes the deferred unlocks first. The kept lookups are dropped right after it, before
  the variant is built, and nothing in between reads them.
- While the pose drawing worker draws in-between poses, the game's side records the blocks that a pet's native draw
  locks. That is the case where the page uses the pose worker and its updates leave room to capture poses.
  `recordLocks` in `web/petz/browser-ballz-pose-source.js` makes its recorder the world's `globalLock` for the draw:
  pose capture's `observe` puts it in place before the kernel starts, and its `drawn`, which the coordinator calls in
  its `finally`, takes it away (`web/petz/browser-ballz-pose-frames.js`). The recorder calls the `globalLock` it wraps
  with the `this` and handle it was called with and returns the result. It notes a handle's block only at the
  handle's first lock and does nothing else. It registers itself with `markNativeBallzLockRecorder`, so these draws
  take the shortcut too. They stay exact because the shortcut leaves out a `globalLock` call only where a lock takes a
  deferred unlock back. That variant's `GlobalLock` was made in the same draw after the last flush, through the raw
  memory module, which calls `world.globalLock` on the world with the variant's handle at every lock that makes one,
  as the strict path does. A handle's first lock in a draw never takes an unlock back, so the recorder sees it at the
  same point and notes the same block, and its list of new handles keeps the same order. Only a callback or a module
  can replace `world.globalLock`, as a pet drawn inside another's draw does when it ends its carrier's recording. Each
  one runs after a flush, and the gate is checked again after it. So a call that the shortcut leaves out would have
  reached the function that locked its handle since the last flush, and the recorder would only have passed it on to
  the heap's `GlobalLock`, whose part the texture locks above account for. Unlocks are not recorded.
- Pose capture reads the heap before and after a pet's draw, never during it. At the start it copies the bytes that
  the worker's replica needs (`capture`), before the kernel exists, so no unlock is deferred yet. After the draw it
  reads the texture data and their variants and copies the blocks it has not copied yet (`settle`, from `drawn`),
  after the ball loop has made its deferred unlocks. During the draw capture runs only the recorder and a random
  function that notes each value, and neither reads the heap. So capture never sees a deferred unlock, whose variant
  still has the lock count 1 and the `+4` pointer.
- The pose worker's replica (`web/petz/browser-ballz-pose-replica.js`) draws over a world of its own, which is not
  registered.

**Checks.** See [the production-world shortcut checks](../testing/performance.md#production-world-shortcut-checks).
The other kernel tests do not register their worlds, so they compare the strict path as before.

**Gain.** About 16% of a pet draw in the [pet draw bench](../testing/performance.md#pet-draw-bench), three runs of
each tree in alternation on one machine, with the same hashes of the back surface and all 400 timed draws through the
shortcut:

| Microseconds per pet draw | Before the shortcut | With the shortcut |
| --- | --- | --- |
| Fastest draw | 2,872, 2,885, 2,877 | 2,414, 2,438, 2,406 |
| Median | 3,891, 3,910, 3,937 | 3,278, 3,395, 3,245 |

A CPU profile of the bench before the shortcut put the texture lock and unlock at 2.6% and 1.8% of a pet draw,
`intact` at 0.5%, and the Ballz model and frame point lookups at about 2%, so the measured saving is larger than those
parts alone. These runs have no pose capture.

A page that captures poses for the pose worker draws under pose capture's lock recorder (see the limits above), which
the bench's `--recorder` option puts around each draw. With it, a tree whose kernel does not take the recorder draws
on the strict path and the present tree through the shortcut, three runs of each in alternation, with the same
hashes and the same 25 recorded handles:

| Microseconds per pet draw, lock recorder on | Recorder not accepted | Recorder accepted |
| --- | --- | --- |
| Fastest draw | 2,995, 3,053, 3,042 | 2,393, 2,407, 2,365 |
| Median | 4,006, 4,053, 4,145 | 3,249, 3,261, 3,208 |

That is about 20% of a pet draw. Without the option the two trees do not differ (fastest draw 2,340 and 2,635
against 2,452 and 2,420).

On the page, one hosted run of the room measurement workflow compared the release build with and without the
shortcut in the Family Room. The worker profile with eight pets shows the shortcut taken: its lock routines appear
and the checks it leaves out are gone. The time inside the kernel's draw loop is 1,497 ms where the tree without the
shortcut has 1,679 ms, of 5.8 s each (11%), and the worker's idle time is 727 ms against 485 ms. The two sides
follow live pets that do different things, so the figure is one sample. The update medians of that run do not
resolve the change. No picture comparison of the shortcut was made in a browser.

**Tried on top of it, without a gain.** Three more omissions for a shortcut draw were built and compared in the
same differential test: the palette and the colour map kept between callbacks where a plain value or a heap view
publishes them, a reused frame read through a `DataView`, and span checks that skip the test for a moved buffer.
A profile had put the reads they leave out at about 4% of a pet draw. Five runs of each tree in alternation, with
the lock recorder on, gave fastest draws of 2,364 to 2,677 microseconds with them and 2,372 to 2,667 without, the
quick runs of both trees within 20 microseconds of each other. They are not in the kernel.
