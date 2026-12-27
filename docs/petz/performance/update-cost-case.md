# Update cost: the Case and refresh checkpoints

[Documentation](../../README.md) | [Performance](README.md)

What drawing the Case and the idle refresh checkpoint cost in an update, what was changed in each with its measured
effect, and the measurements that place both in the whole update: where the time goes, goal requests,
pigs against bunnies, garbage collection and start-up. The checks behind the changes are in
[checks of the update-cost passes](../testing/performance-update-passes.md).

All figures come from one development machine that ran other work at the same time, so wall times are noisy. Three
methods keep the comparisons usable:

- The Node scene bench (one saved male cat in the Family Room, Fast weather on) is deterministic: every run of *N*
  updates does the same work. Repeated runs are reduced to the minimum per update index, which removes machine
  noise but keeps each update's own cost.
- Call counts come from V8 precise coverage, which does not depend on timing.
- Browser sessions follow natural trajectories that differ from run to run, so their whole-update medians are not
  compared: three interleaved pairs of the same tree differed by up to 11 ms in median. Their CPU profiles are
  compared by the inclusive time of one function group, which was stable to 0.1 ms.

The harnesses of these measurements are not tracked; the tracked tests are named where they apply.

## Where an update's time goes

**Node, one cat, 1,500 updates.** A typical update takes 21 ms (median of request-free updates, minimum over three
runs). The profile is flat: the largest self time of one function is 3%. By file: runtime memory 17%, the Ballz
kernel 13.5%, actor storage 11%, then Case drawing 2.5%, the largest file outside the record layer and the kernel.
Per update the cat costs about 22,000 record field reads, 22,000 pointer resolutions and 30,000 Ballz span reads.

**Node, two cats, 600 updates.** The seeded session of the
[update session fingerprint](../testing/performance.md#update-session-fingerprint): two adult male cats built
through the port's adoption path, in the Family Room. A request-free update takes a median of 32 ms of CPU. The
profile, sampled every 100 microseconds, is as flat as with one cat. By file: the runtime memory layer 18.9% of
samples, the Ballz drawing kernel 13.5%, actor storage 11.5%; no function is above 3.3%. Two entries of that
profile belong to the test and not to the game: the session's own fingerprint hashing (3.1%) and the profiler
(3.9%).

**Browser** (served page, headless, 60 FPS, the saved test cat pair, Family Room, 200 updates per session, six
sessions per runtime). 18.6–19.9 updates a second in the main runtime and 19.6–20.0 in the worker; update median
30–42 ms (main) and 27–35 ms (worker), 95th percentile 44–71 ms, largest update 55–212 ms; no skipped presentation
frames. Busy time per update interval is 42–51 ms (main) and 38–44 ms (worker). Inclusive, main / worker:

| Part of the update interval | Main, ms | Worker, ms |
| --- | --- | --- |
| Frame publication | 18.1 | 15.7 |
| of which Ballz pet drawing | 9.0 | 8.1 |
| of which Case drawing | 2.4 | 2.0 |
| Pet update body | 11.5 | 9.4 |
| of which PopScript | 7.5 | 5.7 |
| GoalManager | 1.4 | 1.5 |
| Idle checkpoint | 1.3 | 1.5 |
| Garbage collection | 0.8 | 0.8 |

Capture for the in-between frames (`browser-frame-motion.js` before and after each actor's paint, and
`browser-ballz-pose-frames.js`) is 3.5 ms per update in both runtimes. The Family Room's mouse costs 1.8 ms per
update while it idles: its idle state runs PopScript every update, like any Ballz sprite (see
[the idle Mouse's update](update-cost-pets-and-dispatch.md#the-idle-mouses-update)).

## Goal requests are the worst updates

51 of the 1,500 Node updates ran a GoalManager request `51c260` (57 requests). They cost 2 to 52 ms more than their
neighbours (median 17 ms); 19 of the 24 updates over 50 ms were goal-request updates. The cost does not fall over a
session: no deoptimization loop is involved (70 deoptimizations in the last 1,000 of 2,000 updates).

A request runs about 77 descriptor filters, 47 scene walks, 367 predicate calls, 313 heap allocations and 187
automatic frames, 2,900 record projections and 1,140 target-type virtuals, with about 28,000 heap reads: as many
record accesses as a whole ordinary update. The time is spread over about 60 modules (the largest self time is 4%),
so no single change removes it. The stalk, gift, play-sprite, chew, gravity, sharpen and play-fetch filters each run
play selection `+83c` (about 4 per request, about half of a request's time), which builds and filters a fresh
candidate vector each time. Nothing was changed for this:
[why no step of a request is skipped](update-cost-longest-updates.md#why-no-step-of-a-request-is-skipped) gives the
reasons, and [what a request update costs](update-cost-longest-updates.md#what-a-request-update-costs) the later
measurement with two cats.

## Drawing the Case

The Case is drawn on every published frame (`4e40e0`).

### Row composition

`paintRow` in `web/petz/native-case-drawing.js` is port code for the rows of the port's Case toolbar. Each row is
painted as four slices; a slice seeds a private scratch from the surface, decodes the row frame over it and copies
the slice's columns back. Seeding and copying used to run one closure call and three byte stores per pixel, about
17,800 pixels per Case draw. Both loops move each row's in-screen run with one typed-array copy. They do so only
while nothing they read can change or be observed between pixels (`rowSteady`): the surface is an intrinsic
`Uint8Array`, every size and position is an integer, and origin, row and clip are stable scalar records with integer
fields (`gridData`, the test the connected grid already uses). A row whose run would leave the pixel buffer, and
every other surface or record, keeps the per-pixel loops, which remain in the module. A Proxy passed as clip or
origin would see the extra type probes of `gridData`, as it already does in the grid.

Measured effect:

- Browser profiles, three interleaved pairs per runtime: Case rows 0.93 → 0.44 ms per update on the main runtime
  (pairs 0.88 → 0.39, 0.89 → 0.44, 1.02 → 0.49) and 0.81 → 0.33 on the worker (0.89 → 0.35, 0.78 → 0.32, 0.77 →
  0.32). Case drawing as a whole 2.90 → 2.37 and 2.57 → 1.99.
- Node scene bench, four interleaved pairs of 600 updates, minimum per update index: median 25.5 → 23.4 ms, mean
  28.6 → 26.8; faster in 489 of 600 updates. Single-run medians were 26.9–34.5 ms before and 24.9–30.8 after, which
  is the noise of one run. Profiled, Case drawing went from 2.56 to 1.79 ms per update.

Verified by `tests/petz/native-case-drawing-overnight-fast.test.mjs`, which runs 1,500 seeded Case draws on the
former module (`tests/petz/native-case-drawing-overnight-reference.js`) and the current one and requires identical
results or failures, surface bytes, service and accessor log, actor bytes and heap and stack diagnostics; fifteen of
24 mutants of the new code are caught and the nine others are equivalent (six change only scratch bytes that are
never copied back, one accepts typed arrays whose stores give the same bytes, one drops an integer test the texture
services already apply to the stride, and one changes a fallback that the per-pixel loop also takes). In the whole
game, with the former module swapped in by a resolve hook, the frame hash, RNG draw count and RNG hash after every
update are identical over 4 × 600 updates of the Node scene bench; the two-pet observation (cat pair, 300 updates,
twice) gives 656 frames, hash `6568a8f4` and the same goal and plan frequency table on both; virtual-time start-up
of 60 updates on snapshot trees that differ only in this module gives the same output in each runtime (display 1020
× 718, 120,325 colours, hash 1752583828, 59 publications); `tests/petz/check_browser_game_top.py` and
`tests/petz/check_browser_case_search_shrink.py` pass on both runtimes. See
[the Case rows checks](../testing/performance-update-passes.md#update-cost-case-rows-pass-checks).

### Label translation, frame names, the drawing body and slot arrows

These changes skip reloads that cannot return a new value:

- **Label translation** (`web/petz/native-shell-labels.js`, Shell `47b0a0`). With the port's own ASCII comparator (no
  `compareNativeShellLabelStrings`), the label scan runs no other code and writes nothing. Its count (`+378`), its
  vector (`+374`) and the label bytes are therefore read once, not on every entry. Slots of a direct base allocation
  are read through its pointer slots. A world comparator keeps the original reload on every entry. Without this,
  each "Pick A Pet" and "Go To" label scans the whole table, entry by entry.
- **Filmstrip frame names** (`web/petz/native-filmstrip-frames.js`, `435010`/`4354d0`). The same rule applies without
  `compareNativeFilmstripFrameNames`: the sprite count and vector are read once per lookup, and each entry once. A
  non-ASCII name still fails at the same entry through the missing service. A rectangle is written by literal field
  names in the original order.
- **Case drawing body** (`web/petz/native-case-drawing.js`). The two fixed labels are kept as terminated ANSI bytes.
  The button flag names are built once. Each overridable service is tested where it is called, with the same
  argument order and the same `world[name]===undefined` test, instead of through a closure and rest arrays for each
  call.
- **Slot arrows** (`web/petz/native-case-slots.js`, `PETZ_MAX_PETS`). The texture drawing calls are built once for
  each slot list. They read world only when called. The clip rectangle is read at the first pixel: the pixel stores
  cannot reach its record.

Measured effect (browser profiles, two cats, six pet rooms, 40 updates per room, Fast weather on; two interleaved
rounds per runtime of a snapshot without these changes against the tree with them; inclusive ms per update):

| | Case drawing | Label translation | Frame-name lookup | Slot arrows |
|---|---|---|---|---|
| Main, without → with | 2.42 → 1.97 | 0.22 → 0.03 | 0.31 → 0.20 | 0.12 → 0.01 |
| Worker, without → with | 2.42 → 2.07 | 0.22 → 0.04 | 0.32 → 0.18 | 0.09 → 0.03 |

Verified by a differential of the modules before the change against the current ones on the same seeded inputs,
with identical return values, failure messages, written bytes and pixels: 4,000 label tables (case variants,
misses, non-ASCII, unterminated sources, counts past the vector, heap and plain buffers, and a world comparator),
3,000 filmstrips × 8 lookups (heap and plain vectors, bad names and short vectors) and 600 slot-arrow draws (8- and
24-bit surfaces, random clips, pages, presses and slot pets). In the whole game (Node scene bench, one male cat,
Fast weather, the former modules swapped in by a resolve hook), every per-update frame hash, RNG draw count and RNG
hash was identical in the Family Room and Back Yard, 60 updates each. The differential harness is not tracked.

### What remains in Case drawing

For the expanded Case toolbar, the grid repaint clears a two-pixel rim around each button before
drawing the shared borders. On ordinary integer rectangles it now walks only that rim, keeping the
same pixel write order. Across the eight-button test layout the fill loop visits 1,904 positions,
down from 7,344. Direct rectangle snapshots also avoid ten intermediate mapping arrays and 38
two-element property entries per paint. The scalar oracle compares the full drawn surface for
clipped, overlapping and narrow cells. These counts measure the grid phase of the earlier 3.0 ms
Case profile; the change has no new frame timing.

- The draw as a whole cannot be skipped when the Case looks the same. `4e40e0` allocates its unused one-byte vector
  and stores its pointer on every call (one token), moves the slider rectangle, and writes `+3e38`/`+3e39` and
  `+43a8`; leaving the call out changes
  [pointer token numbering](native-records.md#pointer-token-numbering).
  On stock 24-bit `XDrawPort` (`0x5aa34c`) surfaces, [native-case-drawing.js](../../../web/petz/native-case-drawing.js)
  retains a composited Case pixel layer (`caseLayerCache`) keyed by the Case dimensions, clip, button states, slider
  geometry, theme colors, palette hash, slot icons and translated label bytes. On a cache hit it still executes the
  one-byte vector allocation, pointer store, `+3e38`/`+3e39`/`+43a8` updates and `nativeCaseControls` notification,
  then blits the cached Case layer instead of re-decoding the RLE sprites, row slices and text. Custom world drawing
  overrides and non-stock surfaces bypass the cache. Verified in
  [perf-phase1-bleed-stop.test.mjs](../../../tests/petz/perf-phase1-bleed-stop.test.mjs) and
  [native-case-drawing-integration.test.mjs](../../../tests/petz/native-case-drawing-integration.test.mjs).
- About 1 ms on each frame in the texture sprite path (`native-texture-drawing.js`, `native-texture-sprite.js`:
  kernel 0.35, plus about 0.45 of call and validation glue) and 0.3 in the Adoption Door drawing. These belong to
  other files (see [texture drawing glue](ballz-drawing.md#texture-drawing-glue)).
- Text drawing is mostly the platform's `drawTextA`.
- The per-update decodes of the Case rows when the layer cache misses or is bypassed: `paintRow` in
  [native-case-drawing.js](../../../web/petz/native-case-drawing.js) merges the left cap, first middle piece and
  right cap into one decode when the row is at least four pixels wide, `rowSteady` holds, and none of the filmstrip,
  frame-descriptor, run or palette byte views shares the destination surface's buffer
  ([one decode for three slices of a Case row](profiling.md#one-decode-for-three-slices-of-a-case-row)). That halves
  the four decodes of a 108-pixel toolbar row over an 85-pixel button frame to two, and reduces rows no wider than
  their source frame to one decode. Narrower rows, custom hooks, observable getters and surface-aliased buffers keep
  the per-slice path. Verified against the per-pixel reference in
  [native-case-drawing-overnight-fast.test.mjs](../../../tests/petz/native-case-drawing-overnight-fast.test.mjs) and
  [perf-case-and-checkpoint-lag.test.mjs](../../../tests/petz/perf-case-and-checkpoint-lag.test.mjs).

## The refresh checkpoint

The idle world checkpoint is the port's refresh copy of room inventories, run between updates
(`web/petz/browser-world-checkpoint.js`; what it stores is described in
[room inventory across browser refresh](../interface/file-storage.md#room-inventory-across-browser-refresh)). Left to
save everything on every run, it took 13 to 18 ms per update interval in rooms without pets and 47 to 55% of the
Adoption Center's busy CPU; with pets it runs about once a second (1 to 3 ms per interval). Every run saved every
initialized Host with the original Host::Save (`4c18d0`): every visited room, every registered actor's own Host, the
toy predicate over every child, each toy's snapshot and its registry and `.lkv` writes. Nearly all of it was
unchanged, because rooms that are not shown do not change.

### Unchanged Hosts are not saved again

A Host whose save inputs are unchanged since the last committed checkpoint is not saved again, provided option
storage still holds exactly what that checkpoint left:

- **Inputs.** These are the values Host::Save reads, in its order:
  - the Host's name;
  - its child list, with each child's table and `+1c8` (the Case toy predicate `5b696c` reads only these);
  - for each toy that predicate selected, its `+178` and `+39a8`;
  - for each snapshotted toy, both names, `+399c`, `+3694`, the rectangle at `+140` and the 37 properties at
    `+3ac4`.

  Equal tables and `+1c8` give the same selection, because the toy class predicates read registries that only gain
  tables. A world with its own save or predicate virtuals (`invokeNativeHostSaveVirtual` and the unknown-class
  hooks) saves every Host.
- **Storage.** The checkpoint counts every world registry or option-file call that can store: creating a key,
  setting or deleting a value, creating a directory, and `fopen` for writing with its `fclose`. A skip is allowed
  only if all of these hold:
  - the journal is clean;
  - no counted call has run since the last accepted capture;
  - the counted services are still installed.

  A commit by the inventory cheat therefore cannot hide a write made since then. A failed transaction is not
  accepted, so the next capture saves everything.
- **Name collisions.** Hosts whose `ListSize`/`AlpoInfo` values or `.lkv` file could coincide are always saved, in
  order. That covers equal names ignoring case, and names that become equal after the file-name filter removes
  `\/:*?<>|"`.
- **Preflight casts.** Areas and registered actors with the same identities and tables as last time are not cast
  again.

Re-running Host::Save on unchanged inputs and unchanged storage only rewrites equal values. It also reads only keys
that are already staged. So skipping it leaves every committed generation byte-identical. The other checkpoint
writes (pictures, clocks, carpets, Paint, lights, trees) still run on every checkpoint. When to checkpoint (idle
time or once a second), the waits, and the failure behaviour are unchanged. Skipped saves also do not use the
pointer tokens and allocations of their temporary vectors.

In steady play, the Host saves that still run come from the room Host whose child count changes (footprints come and
go). Those saves are required.

### Cheaper saves and a cheaper reuse test

- Host::Save builds its Case geometry, predicate head, head destruction, option writing and Case options once per
  saver, on first use, instead of once per call. A known toy's snapshot resolves its ToySprite dispatch once and
  reads its 37 property names from a table. Row copies are two byte-range copies that leave the alignment word at
  `+20e` untouched.
- A Host's reuse test is a walk that only compares (`same`). It reads the same values in the same order as the
  input list, without building the list or calling a closure for each value. A difference or a failed read still
  means the Host is saved. The 37 Host::Save properties are compared by literal names. A module-load check confirms
  that they equal `NATIVE_HOST_SAVE_PROPERTIES`; otherwise the generic loop is used. A source check confirms that
  the 37 literal terms pair index *i* with `+3ac4+4i`.
- A text (a Host name, or a toy's resource path and name) depends only on its bytes up to the terminator. Each byte
  view's last string is returned while those bytes are unchanged. `bytes()` still runs on each read, so the
  freed-allocation failure is unchanged.
- The registry is read through its pointer slots, which are fetched again after each `castNativeHost` (the only call
  in that loop that may run other code). A Host's `+8` is read once in `add`.

### Measured effect

The skip, per checkpoint on the same live world, median ms (every Host saved → unchanged Hosts skipped):

| Session | Family Room | Back Yard | Beach | Snow Scene | South Seas | Adoption Center |
|---|---|---|---|---|---|---|
| No pets | 7.4 → 2.0 | 11.2 → 3.7 | 10.2 → 3.8 | 11.1 → 4.3 | 12.9 → 4.1 | 13.9 → 4.7 |
| Test male cat | 7.0 → 1.8 | 9.8 → 3.3 | 9.8 → 3.2 | 10.3 → 3.5 | 10.0 → 3.1 | 10.8 → 3.1 |

The idle checkpoint's inclusive ms per update in a profile (main thread, Fast weather, no pets, the same scene
order, 40 updates per scene; the trees differed only in the skip):

| | Family Room | Kitchen | Back Yard | Snow Scene | Beach | South Seas | Adoption Center |
|---|---|---|---|---|---|---|---|
| Every Host saved | 13.7 | 18.8 | 17.6 | 7.2 | 14.9 | 13.8 | 15.1 (52% of busy CPU) |
| Unchanged Hosts skipped | 3.3 | 2.5 | 5.5 | 5.4 | 4.6 | 3.6 | 3.9 (25%) |

On average 42 to 45 Host saves per capture were skipped.

The cheaper reuse test: the checkpoint's cost per update follows how often idle time lets it run (2.34 → 2.30 ms on
the main runtime and 2.22 → 1.86 on the worker in the profile of the previous section), so a per-capture measure is
better. Node scene bench, two interleaved rounds, median ms per capture: in the Back Yard (353 actors) 1.45–1.54 →
1.22–1.23; in the Family Room 0.51–0.54 → 0.41–0.42. The stored data and the checkpoint schedule are unchanged. In
[browser-native-application.js](../../../web/petz/browser-native-application.js), `idleCheckpoint` also enforces a
minimum two-second interval between clean background checkpoints unless option storage is dirty, preventing repeated
world-checkpoint walks on every 50 ms tick when `checkpointCost` is smaller than the remaining timer delay.

### How the checkpoint changes were verified

- **The skip, Node differential.** The modules before the change and the current ones capture the same real-module
  world, each into its own journal and registry and `.lkv` platforms, over 10 seeds × 600 random steps, each
  followed by an idle checkpoint. The steps moved and changed toys, added, removed, nested and reordered them,
  renamed Hosts (including case-only and filter-equal duplicates), toggled room and Host flags, added rooms, and
  made room transitions. They also held an object, pressed a button, wrote native options and Host keys, made a
  native Host::Save, committed through the cheat, and made storage quota failures. Results, commit outcomes, dirty
  flags and every committed generation were identical. Twelve mutants of the input list or of the storage and
  collision rules were checked; each non-equivalent one was caught, and the `+178`/`+39a8`/count mutants are
  covered by the input list's shape.
- **The skip, real application.** The served page went through the Family Room, Back Yard, Beach, Snow Scene, South
  Seas and Adoption Center, 60 updates each, in an empty session and in one with the saved test male cat admitted.
  After every update both checkpoints captured the live world twice. Over 1,554 capture pairs the results and
  committed generations were identical, and so was a final flush of everything staged. Native code made no option
  write inside any world update, so the application's reuse is not disabled in steady play.
- **The reuse test, Node differential.** 5 seeds × 600 steps, compared both against the module that saves every
  Host and against the module with the first form of the skip. Committed generations, results and dirty flags were
  identical, and the reuse counts were equal. The harness caught 8 of 14 mutants of the new code: caught are the
  child, `+1c8`, rectangle and property comparisons and both text-cache faults; equivalent or covered by the list's
  shape are the eligibility, flags, count and length checks and the registry slot re-fetch; not exercised by the
  harness (no step changes them) are `+3896` and property 0.
- **The reuse test, real application.** On the served page (main runtime, six scenes, 60 updates each), sessions
  with no pets and with a test male cat admitted were each run against both earlier modules. Over about 2,300
  capture pairs, the committed generations and the final flush were identical, and no option write was made inside
  an update.
- **Gates.** With both changes: virtual-time start-up at 60 updates (main and worker) 60,574 draws, RNG 1424101048,
  display 4100639181; cat pair at 300 updates 666 frames, `d5d1a79f`, frequencies `17b45424…`; Node scene bench at
  100 updates, Back Yard 143/8d164397/592/8964f5de, Snow Scene 242/4c410035/792/488fc880, Family Room
  241/7aa2f1aa/554/26e62515. All were unchanged by the changes.

These differentials used harnesses that are not tracked.

### What remains in the checkpoint

The checkpoint still reads each child's table and `+1c8`, and each registered actor's Host, table and holder. For
known base allocations without property overrides or replaced heap hooks,
[browser-world-checkpoint.js](../../../web/petz/browser-world-checkpoint.js) reads those live bytes and pointer slots
through guarded base-allocation spans and reuses scratch collections across captures, verified in
[perf-case-and-checkpoint-lag.test.mjs](../../../tests/petz/perf-case-and-checkpoint-lag.test.mjs). Skipping the live
reads altogether would need proof that a parked weather particle's bytes are unchanged, which nothing guarantees
outside its own update passes.

## Pigs and bunnies compared

A saved pig with her three piglets against a saved bunny with three babies, in the Nursery, with the browser
harness above, one session each per runtime.

| | Pigs, worker / main | Bunnies, worker / main |
| --- | --- | --- |
| Updates a second | 18.8 / 19.2 | 19.8 / 19.7 |
| Update median, ms | 46.7 / 40.7 | 35.7 / 33.9 |
| Update 95th percentile, ms | 65.7 / 62.9 | 52.8 / 53.9 |
| Busy time per update, ms | 53.8 / 50.3 | 43.5 / 42.8 |
| Pet update body, ms | 16.5 / 13.7 | 11.5 / 12.3 |
| Pose capture for in-between frames, ms per update | 0 / 0.2 | 1.6 / 2.1 |

The difference is drawing: Ballz pet drawing is 19.0 ms per update for four pigs (4.7 ms a pig) and 13.6 for four
bunnies (3.4). Of a pig's draw, lines are 1.76 ms (0.82 for a bunny; a pig draws 88 lines), circles 1.17 (0.76) and
paint balls 0.56 (0.18). The likely reason for the missing pose capture with pigs, not traced, is the frame
producer's budget rule, since the pig updates leave no idle time. No pig-specific defect was found: the pig model
has more primitives, and four pets are drawn and updated every update. See
[the report](https://github.com/PetzReframed/Reframed/issues/20).

## Garbage collection and memory

Node, one cat, 3,000 updates. An update allocates 4.7–5.7 MB. Scavenges run every 5.5–6.6 updates with a median
pause of 3.9–4.3 ms (largest 13–15 ms), 0.7 ms per update in total. About 19% of what is allocated survives the
scavenges: the heap grows by 0.9–1.1 MB per update, from about 420 MB after a full collection to 1.1–1.5 GB, until a
mark-compact returns it to about 420–440 MB with a final pause of 20–96 ms.

That share does not depend on the young generation's size (the same at 4, 32 and 64 MB semi-spaces), so these
objects are not merely alive when a scavenge happens to run; a full collection in the middle of an update finds less
than 1 MB more than at its end. With V8's allocation-site pretenuring switched off the growth is 0.73–0.93 MB per
update and the scavenge pause median 2.3 ms. By allocation site, three quarters of the heap's registration records
reach the old generation, with record views, pointer-slot sets, record projections and per-call factory closures.
Switching off eight WeakMap caches (plain records, byte DataViews, stack words, reference rows, pet drawing data,
frame reference allocations, retained actor storage, Ballz spans) left the growth unchanged, with identical game
hashes. What keeps these objects reachable for a scavenge is not identified; nothing was changed.

## Start-up from the Run click

Served page, no pets, two runs per runtime, on a loaded machine. From the Run click to the first native update:
9.7–9.9 s in the main runtime and 11.7–12.5 s in the worker. The loading phase takes 5.9–6.0 and 8.0–8.5 s with no
network request after the click, initialization 2.3–2.6 s, then the intro pages. In a main-runtime profile of that
interval (8.3 s busy) the largest self times are the SHA-256 checks of the payload (`crypto.subtle.digest` callers
in `native-texture-resources.js`, `native-application-loader.js` and `native-fixed-resources.js`, 1.2 s together
with `sameBytes`), the UI and fixed resource construction (0.3 s each) and the loader's restore (0.2 s). Nothing
was changed here; start-up is the subject of [start-up time](startup.md).

## What is left

- Goal requests: 15–50 ms each, the cause of most updates over 50 ms with one cat. The cost is the request's own
  glue (automatic frames, temporary vectors, reference rows, record projections, per-call factories), not one
  function, and exactness keeps that glue
  ([why no step of a request is skipped](update-cost-longest-updates.md#why-no-step-of-a-request-is-skipped)).
- Ballz drawing per primitive, most visible with pigs (lines).
- Scavenge survivors: finding what holds them would remove the 1 GB heap swing and the mark-compact pauses.
- In-between frame capture, 3.5 ms per update at 60 FPS. The capture (`browser-frame-motion.js`) already takes its
  snapshot lazily, lends a finished snapshot to the next draw and compares in the WebAssembly kernel; a reading of
  it found no input that it recomputes unchanged.
- The remaining Case and checkpoint costs listed in their sections above.
