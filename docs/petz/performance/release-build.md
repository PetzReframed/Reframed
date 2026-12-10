# Release build

[Documentation](../../README.md) | [Performance](README.md)

The release build compiles the checked port into a second copy with one accessor literal per record field. This
page describes what the build changes, the lockstep gate that proves the two copies equal, what the build was
measured to change (a gain in Node, none in Edge, which is why it is opt-in), and the call-site pass that was
evaluated and not built. How to serve the release copy is in
[running the game](../../setup/assets-and-running.md); the checks are in
[release build checks](../testing/performance-update-passes.md#release-build-checks).

## What the build does

The checked source in `web/` stays the reference; tests and the development server use it.
`tools/shared/build_release.py` copies `web/` to `build/web-release/` and writes `release-manifest.json` with a
SHA-256 of `web/` and the tool. Each pass matches an exact source snippet; if one no longer matches, the build
fails and writes nothing. Both passes change only `native-actor-storage.js`:

- **Record accessors:** every canonical field and flag name in `web/` gets its own getter and setter literal, with
  the state lookup, access check and read or write inlined and the offset and flag as constants. Accessors are
  still defined lazily, on the same link, at the same moment. In the checked source all accessors share one
  feedback vector, so the state lookup is megamorphic.
- **Fudger aliases:** the 2,714 Fudger aliases become one literal each.

No check is removed. Receiver state, owner lifetime, layout width and range, pointer-slot membership and promotion
all run in source order, so the release copy fails where the checked one does. The file grows from 33 KB to 2.5 MB;
the first update is no slower.

## The lockstep gate

The gate (`tests/shared/check-release-lockstep.mjs` with `tests/petz/release-lockstep-loader.mjs`, run by
`tests/petz/check_release_lockstep.py`) loads both copies as separate module instances in one Node process. Both
run the cat-pair observation and wait for each other after every update. It compares random draw count and hash,
frame count and pixel hash, both pets' goal and plan, the SHA-1, count and sizes of every live heap and global
allocation, stack frame count, primitive world globals, and at the end the bytes of every file write. UUIDs are
seeded per instance. It reports the first differing allocation and byte offset.

Lockstep proves equivalence only on paths the observation runs; a check that never fires, such as a use after
free, is not distinguished.

## Measured effect

Measured:

| Check | Result |
|---|---|
| Lockstep, 300 and 600 updates | identical (681 and 1,327 frames; 2,087 random draws, 10,352 live allocations and 3 saved files at 300) |
| Mutations (getter offset, Fudger table off by one, setter value) | reported at updates 1, 9 and 1 |
| Virtual-time start-up gate, both runtimes | 60,574 draws, display hash 4100639181 |
| Node, same process | about 400 to 260 ms per update (about 0.65) |
| Edge, virtual-time gate, 3 alternated rounds | paired ratio 1.005 (no gain) |
| Edge, ten pets in the Family Room, worker runtime at 60 FPS, one household, 200 updates each | 87.1 ms per update checked, 88.7 ms release (no gain) |

In Edge, the per-name accessors took about 0.6 ms per update off accessor time, within noise. The remaining cost
appears to be the accessor call itself from megamorphic call sites, not its body. A gain in Edge would need a
call-site pass that replaces record field reads with raw reads validated per routine, which needs a JavaScript
parser (evaluated below). Release mode therefore stays opt-in.

## A call-site pass: evaluated, not built

A call-site pass would replace record field reads at their call sites with raw reads validated once per routine.
Machine load was 95 to 100% throughout the evaluation, so it uses profile shares, call counts and
paired microbenchmarks rather than wall time.

- **Edge profiles** (saved test male and female cats, Family Room, 300 updates): field getters and setters take
  8.3% (worker) and 8.9% (main) of world-update samples in the checked build, and about 10.5% in the release build.
  The rest of the memory layer takes 28 to 29% in both.
- **Call counts** (Node, steady state): about 50,000 to 55,000 accessor calls per update over about 5,500 call
  sites. The top 30 sites hold about 30% of the calls.
- **Receiver shapes:** 85% of calls are at sites that see one receiver shape, 6.8% at sites with 2 to 4 shapes and
  8.2% at megamorphic sites.

Edge microbenchmark, nanoseconds per field access:

| Path | Monomorphic site | 8-shape site |
|---|---|---|
| Accessor (checked / release) | 25–27 / 22–25 | 77–92 / 88–98 |
| Guarded inline read | 32–36 | 68–72 |
| Inline read with proven state | 11–15 | 11–15 |

Records can gain own field-named properties from many modules (451 `defineProperty` sites in 207 modules), so a
safe inline read needs a state lookup, a prototype check and an own-property check per name. That guard costs
about as much as the accessor dispatch it replaces. A guarded pass would be slower at most sites and could save
under 1% of update time. Dropping the guard would need whole-program shape proofs.

The larger memory-layer cost found by this evaluation was allocation churn. Per update there were about 1,200
automatic stack frames, each a fresh ArrayBuffer, about 1,400 new record projections, 780 record view sets and
about 2,300 WeakMap registrations. The candidates named then were pooled automatic-frame storage, cached
projections in the hottest callers and a cheaper pointer-slot check in the generic accessor, each with a
differential test. What was done is in
[garbage-collection pauses](update-cost-longest-updates.md#garbage-collection-pauses) (registration; automatic
frames were not pooled, for the reason given there) and in [native record access](native-records.md) (the
pointer-slot test and interior projections).

## The simulation side of the same profile

The same profile gave these shares of the world update outside drawing: pet update 29%, footstep play
10.1% (about 95 per 200 updates, 11 to 13 ms each, including about 24 synchronous page calls per sound play in the
worker), pose cache 7.4%, toy phases 6.5% and mouse 6%. Garbage collection paused 54 to 62 times per 200 updates,
about 7 ms each (11.4 ms at most). Footsteps and these pauses were the main simulation-side causes of
95th-percentile spikes; the changes made for them are in
[footsteps and footprints](update-cost-pets-and-dispatch.md#footsteps-and-footprints),
[worker sound](update-cost-longest-updates.md#worker-sound) and
[garbage-collection pauses](update-cost-longest-updates.md#garbage-collection-pauses).
