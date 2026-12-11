# Checks of the update-cost passes

[Documentation](../../README.md) | [Testing](README.md)

The differential tests that accompany each update-cost pass, the Fast weather checks and the release build checks.
The passes themselves, with their measurements, are described in the [performance pages](../performance/README.md);
the earlier passes and the measuring methods are in [Performance checks](performance.md).

Each pass keeps the modules it replaced as reference copies beside the tests (`tests/petz/*-reference.js`). A
differential test runs seeded cases through the reference and the current module on twin heaps and requires the
same results, failures, callback logs and bytes. Each pass also checked that its tests can fail, with deliberate
mutations in a scratch copy; the counts are given below. Besides its own tests, a pass must leave the shared
behaviour gates unchanged: the virtual-time start-up hash on both runtimes
([Deterministic display hash](performance.md#deterministic-display-hash)), the frame hashes and the goal and plan
frequency line of the cat pair at 300 and 600 updates, the in-between pose test, the petting test, the release
lockstep check with mutations, `tests/shared/test_build_release.py`, and the browser checks
`check_browser_audio_platform` and `check_browser_sound_options`.

Several passes were also compared as whole games in Node with harnesses that are not committed: a scene bench that
loads the reference modules through a resolve hook and compares, update by update, frame hash, random draws and a
hash of every live actor's bytes. Where such a comparison is the only evidence for a claim, the section says so.

## Update cost, pen rotations and literal runs checks

See [the pass](../performance/ballz-drawing.md#pen-rotations-and-literal-runs).

- `tests/petz/texture-orientation-in-place.test.mjs`: 200,000 random signed 32-bit
  points with signed-byte offsets and angles, some of them out of range or not
  whole: each in-place rotation leaves the point the array form returns, or
  fails with the array form's message (in the hosted component list).
- The Ballz drawing suites, which compare the kernel with the checked modules it bypasses (those keep the array
  forms): `native-ballz-draw-kernel`, `-draw-order`, `-draw-spans`, `-drawing`, `-iris`, `-paint`, `-pen`, `-quick`,
  `-quick-original`, `-line-drawing`, `-line-seventeenth-fast`, `texture-orientation-fast` and
  `texture-orientation-seventeenth-fast`.
- `tests/petz/native-texture-sprite-pixels-kernel.test.mjs` (3,000 seeded frames drawn by the kernel and by the
  checked loop on twin heaps whose allocations share buffers, with runs of every length),
  `native-texture-sprite-pixels` and `native-texture-sprite`.
- Whole-game comparison (uncommitted harness; the three former modules against the current ones, interleaved, two
  pairs per bench):
  - one built male cat in the Family Room, 200 updates after 60, with V8 `total_allocated_bytes` taken around each
    update: every run identical update by update in frame hash and random word; the per-update minimum of the
    allocation fell from 4.52 MB to 4.14 MB (median; mean 5.15 and 4.90), scavenges from 26 or 27 to 24;
  - a built sow and boar in the same world, 200 updates after 40, each Ballz draw timed and its destination hashed:
    all 600 draws identical in every run. The draw times moved by more between runs of one side than the expected
    saving, so no draw-time gain is claimed from this bench.

## Update cost, Case rows pass checks

- `tests/petz/native-case-drawing-overnight-fast.test.mjs`: seeded Case draws
  (`PETZ_CASE_ROW_SEEDS`, default 1,500) on the former module
  (`tests/petz/native-case-drawing-overnight-reference.js`) and the current one.
  Each seed builds its own Case actor, filmstrip (mode 2 and mode 3 frames
  with skip, literal and blend runs), button rectangles and surface. Surfaces
  vary in size, stride padding, sign and fraction of the stride, origin,
  buffer length (short and long) and pixel object (an intrinsic `Uint8Array`,
  a subclass, a clamped array, a shared buffer, an own `buffer` property);
  clip, bounds and origin are plain integers, heap records, records with
  logged getters or fractions; the filmstrip service is present in half the
  seeds. Result or failure, surface bytes, the service and accessor log,
  actor bytes and heap and stack diagnostics must be identical.
- Mutation check: of 24 mutated copies of the module, run against the test through a Node resolve hook, fifteen are
  caught; the nine others are equivalent (see the pass).
- The whole-game comparisons of the pass (Node scene bench, two-pet observation, virtual-time start-up on snapshot
  trees, headless Edge sessions with a CPU profile per scene) used uncommitted harnesses; their results are in the
  pass description.
- Unit tests for the touched module: `native-case-drawing`,
  `native-case-drawing-integration`, `native-case-connected-grid`,
  `native-case-slots`, `native-case-button-frames` (`.test.mjs`).

See [the Case rows pass](../performance/update-cost-case.md#row-composition).

## Update cost, footprint pass checks

- `tests/petz/native-footprint-w3-fast.test.mjs`: seeded twin runs of Alpo
  destruction's registry removal (3,000) and event delivery (1,500), and of
  GetUniqueID (`4ac930`, 4,000), on the former modules
  (`tests/petz/native-alpo-destruction-w3-reference.js`,
  `tests/petz/native-alpo-id-allocation-w3-reference.js`) and the current ones.
  Results or failures, callbacks, registry bytes, the next pointer token and
  heap diagnostics must be identical.

See [the footprint pass](../performance/update-cost-pets-and-dispatch.md#registry-removal-event-delivery-and-the-kept-slots).

## Update cost, texture drawing glue pass checks

- The pass's own differentials were not committed: seeded twin runs (3,000 seeds by default) of the frozen former
  modules and the live ones for texture drawing and for the pet social objects, comparing results or failures, the
  world read and call logs, and heap bytes or diagnostics, with mutants to show that they can fail; and the Node
  scene bench with the frozen modules, compared by per-update frame hash, random draws and state.
- Unit tests for the touched modules: `native-texture-drawing`, `-drawport`,
  `-sprite`, `-sprite-pixels`, `-sprite-pixels-kernel`, `-dib-drawing`,
  `-surface-virtuals`, `-bitmap-integration`, `native-editor-texture-surface`,
  `native-adoption-door(-drawing)`, `native-pet-social-objects`,
  `native-adjective-predicate` (`.test.mjs`) and their `test_*.py` evidence
  tests.

See [the texture drawing glue pass](../performance/ballz-drawing.md#texture-drawing-glue).

## Update cost, record-layer pass checks

- `tests/petz/native-record-layer-fast.test.mjs` (former modules frozen as
  `tests/petz/native-runtime-memory-record-reference.js`,
  `tests/petz/native-actor-storage-record-reference.js`,
  `tests/petz/native-memory-storage-record-reference.js` and
  `tests/petz/native-stack-storage-record-reference.js`): heap diagnostics,
  actor-storage fields and pointer slots, XMemory and stack-storage fields over
  seeded cases.
- Whole-game differential (uncommitted harness): the owned modules swapped for the frozen copies through a resolve
  hook; per-update hashes of the scene benches, the forced-rain bench and the cat pair at 300 and 600 updates must
  be equal.
- Reference values of the gates on the tree of this pass: virtual-time start-up at 60 updates, main and worker
  runtimes, 60,574 draws, RNG 1424101048, display 4100639181; cat pair at 300 updates 666 frames, `d5d1a79f`,
  frequencies `17b45424…`; at 600 updates 1,357 frames, `aa03effa`, `7f2fd545…`; scene bench (100 updates, Fast
  weather off) Back Yard 143 / `8d164397` / 592 / `8964f5de`, Snow Scene 242 / `4c410035` / 792 / `488fc880`, Family
  Room 241 / `7aa2f1aa` / 554 / `26e62515`. Later passes quote the cat-pair values (666 / `d5d1a79f` and 1,357 /
  `aa03effa`) as unchanged.
- The [record callers pass](../performance/native-records.md#token-cache-interior-projections-dword-runs-and-heap-byte-callers) ran the
  same differential against the frozen former modules with added cases for the references cache, DWORD-run
  eligibility and interior projections (uncommitted); the gates above were unchanged on both runtimes.

See [the record-layer pass](../performance/native-records.md#pointer-slot-bitmap-record-state-diagnostics-totals-and-xmemory-spans).

## Update cost, falling rain and snow checks

- `tests/petz/native-region-add-weather-fast.test.mjs`: 1,500 seeded twin runs of
  region add (`47b240`) against the former module
  (`tests/petz/native-region-add-weather-reference.js`). Results, failures, shell
  reads, every allocation's bytes and the stack diagnostics must match. This
  path runs with Fast weather on or off.
- `tests/petz/native-weather-dormancy-original.test.mjs` (see
  [Fast weather checks](#fast-weather-checks)) also covers the falling
  particles' Fast weather paths: rain and snow for 140 updates and the stop by
  Weather Effects off must match off and on, update by update.
- The [rain pass](../performance/update-cost-scenes-and-weather.md#region-add-and-the-raindrop-draws)
  leaves `tests/petz/native-region-add-weather-fast.test.mjs` and `tests/petz/native-region-add.test.mjs` passing
  unchanged, including their frame counts. Its own differential (4,000 seeded twin runs against the module before
  the pass, five mutations caught) and the per-update identity of the Node rain bench with Fast weather on and off
  were uncommitted runs.

See [falling rain and snow](../performance/update-cost-scenes-and-weather.md#falling-rain-and-snow).

## Update cost, footstep pass checks

- `tests/petz/native-footstep-fast.test.mjs`: 2,000 seeded GetUniqueID (`4ac930`)
  cases on the former module
  (`tests/petz/native-alpo-id-allocation-footstep-reference.js`) and the current
  one. The registry is a base allocation, a `pointerWords` array, a plain
  array, an array with a borrowed `backing`, a pushed-to array or odd-length
  storage; callbacks replace or free the registry, free it during the in-scan
  reserve and replace heap methods. Results or failures, callbacks, freed
  snapshot bytes and heap diagnostics must be identical.

See [the footstep pass](../performance/update-cost-pets-and-dispatch.md#getuniqueid-slots).

## Update cost, typed-array push: Ballz drawing checks

- `tests/petz/native-ballz-draw-kernel.test.mjs`: 400 seeded draws compare the
  kernel with the checked drawing code, and 400 compare it with the former
  kernel (`native-ballz-draw-kernel-typed-push-reference.js`, whose colour table
  reads are the current ones). Faults are
  injected at the shell, texture lock and stack-provider calls. An early frame
  release now targets only frames the kernel run had registered.
- `tests/petz/native-ballz-line-seventeenth-fast.test.mjs`: a frame that is gone
  after the call (released, or a kernel frame that was never registered)
  counts as one state.
- `tests/petz/native-ballz-storage.test.mjs`: 200 seeded runs of decorated reads
  and writes, frees and a replaced `bytes()` compare the current storage
  module with `native-ballz-storage-typed-push-reference.js`.

See [Ballz drawing bookkeeping](../performance/ballz-drawing.md#bookkeeping-around-each-primitive).

## Update cost, sound playback pass checks

- The differential check of this pass is not a committed test. It loaded frozen copies of the former modules
  against the live heap and compared:
  - 100,000 seeded `fgets` reads on every receiver kind: plain records, heap
    XMemory, replaced heap byte methods, and records inside the source and/or
    output bytes. Cursors are negative or at the end, short backing, small
    outputs, CR/LF/NUL bytes. Return values, output bytes, `+14` and failures
    must match;
  - every id of the original Alley Cat (623) and global (86) sound lists
    through the real list loader and heap, plus out-of-range ids: names,
    failures, the shared name buffer and the XMemory bytes must match;
  - 300 seeded runs with `readSoundListLine` overrides that are installed and
    removed between reads: values seen by the override and kept buffers must
    match;
  - all 3,369 distinct original IMA and Microsoft ADPCM resources (`Resource`
    tree), PCM8 and PCM16, full, truncated and corrupted inputs (38,510
    conversions): PCM bytes, header results and failures must match;
  - 200 seeded DirectSound play/stop/volume/pan/frequency/seek/state/volume
    and background-mute sequences through both context wrappers: node graph
    log, gains, decoded PCM, play state, mute and volume snapshots and errors
    must match.

- `tests/petz/browser-audio-graph-fast.test.mjs` and
  `tests/petz/browser-audio-posted-eighteenth-fast.test.mjs` now count one state
  read per play.

## Fast weather checks

- `node --test --test-name-pattern="Fast weather"
  tests/petz/native-weather-dormancy-original.test.mjs` runs a built male cat
  in the Back Yard with the switch off and on (a long test, about 15 minutes): idle
  particles, a toy thrown, a toy dropped and the Case lifted and dropped, rain
  and snow, Weather Effects off, and a visit to the Family Room and back. Every
  update's frame hash and random draws, and every live actor's bytes at the end
  (pointer tokens masked), must match.
- `tests/petz/native-outdoor-scenes-fast.test.mjs` ("airborne sprites in a known
  Area") runs 160 seeded twin runs of scene order with sprites in physics modes
  0 and 3 against the reference copy.
- `python -m tests.petz.check_browser_weather_fast --runtime main|worker` checks the
  General Options switch (on by default, stored, kept across a reload), that
  every idle particle is parked in the Adoption Center, Back Yard, Beach, Snow
  Scene and South Seas, and, with real mouse input, that the update rate after
  the Case is lifted and dropped in the Beach and a starter toy is dropped and
  another thrown in the Adoption Center stays at least half the idle rate (see
  [Fast weather](../world/weather.md#fast-weather-port-addition-deliberate-deviation)).

## Update cost, token table checks

- `tests/shared/native-int-key-table.test.mjs` compares `nativeIntKeyTable` with a `Map` over int32 keys: entries
  added, replaced and removed across growth and at both ends of the range, 6,000 short-lived keys beside lasting
  ones (the pattern of temporaries), and 20,000 random operations on keys that share their home slots.
- The heap's own suites (`native-runtime-memory.test.mjs`, the alignment and replica-option suites, and the
  thirteenth, fourteenth and nineteenth differentials against their reference copies, which keep the Map) pass
  unchanged.

## Update cost, nineteenth pass checks

- `native-heap-nineteenth-fast.test.mjs` runs the memory layer and actor
  storage against their copies from before the pass
  (`native-runtime-memory-nineteenth-reference.js` and
  `native-actor-storage-nineteenth-reference.js`, loaded as a pair) on twin
  heaps: 1,500 seeded heap cases (heap, global and stack allocations, interior
  views, temporaries, native addresses at and above `0x80000000`, raw DWORD
  stores, `token()`, `resolvePointer` of arbitrary DWORDs, frees and
  reallocs), 1,200 DWORD-copy eligibility cases (actor records of every kind,
  own fields, pointer slots, replaced prototypes, narrow layouts, an inherited
  `Object.prototype` field) and 600 layout-key cases. Results with pointer
  tokens, failures, object identities, diagnostics and every allocation's
  bytes must match.
- `native-callsites-nineteenth-fast.test.mjs` compares pointer-slot reads
  (`nativeRuntimePointerSlots`) with the `pointerWords` accessor array, and
  runs the frame point virtuals, the scene-candidate query and Alpo physics
  against their copies from before the pass
  (`native-frame-point-virtuals-nineteenth-reference.js`,
  `native-scene-candidate-query-nineteenth-reference.js`,
  `native-alpo-physics-nineteenth-reference.js`, imports pointed at `web/`) on
  twin heaps: results, failures, callback logs and every allocation's bytes
  must match.
- Mutation check: of 59 mutations applied to a copy of the tree, 49 are caught (one only by the Node scene bench);
  the other 10 are equivalent or change only states the callers cannot reach (see
  [the pass](../performance/update-cost-longest-updates.md#token-maps-copy-eligibility-and-computed-property-names)).
- The Node scene bench (uncommitted: a male cat in the Back Yard and Snow Scene for 100 updates, and the Family
  Room) gave identical per-update frame hashes, random draws and an identical FNV hash of every live actor's bytes
  before and after.

## Update cost, outdoor scenes checks

- `native-outdoor-scenes-fast.test.mjs` runs each changed module and its
  reference copy (`*-outdoor-reference.js`: scene order, AfterDraw region
  retirement, AdvanceToNextBallState, world actor drawing, Alpo input and
  physics, the weather particle update and the pet history phase) on twin
  heaps built from the same seed (own and shared buffers). Results, failures,
  callback logs and every allocation's bytes, pointer tokens included, must
  match. Of 35 deliberate mutations, 26 fail the file; the other 9 are
  equivalent on reachable states (see
  [the pass](../performance/update-cost-scenes-and-weather.md#per-sprite-passes-in-the-outdoor-scenes)).
- The Node scene bench (uncommitted: a male cat, Back Yard, 100 updates) gave identical per-update frame hashes,
  random draws and an identical FNV hash of every live actor's bytes before and after.
- `native-ephemeron-caches-fast.test.mjs` (eleventh pass) now requires, for Alpo
  physics rectangles, the former values and failures on every use, one rectangle
  object per actor and cross-instance reuse, instead of the former per-instance
  object identity. Mutations caught: no revalidation of a shared entry (stale
  aliased rectangle), another actor's entry served unvalidated, and per-instance
  entries (no reuse). Removing only the buffer check, or serving the single held
  entry before the map, is equivalent: the offset/length check still rejects
  another actor's entry.

## Update cost, eighteenth pass checks

- `browser-audio-posted-eighteenth-fast.test.mjs` runs 160 seeded streams of
  buffer operations against the former modules (reference copies
  `browser-remote-channel-eighteenth-reference.js`,
  `browser-remote-objects-eighteenth-reference.js`,
  `browser-remote-audio-eighteenth-reference.js`,
  `browser-audio-platform-eighteenth-reference.js`). The operations are Play,
  Stop, volume, pan, frequency, seek, status, a graph's end, a suspended or
  closed context, refill, destination, buffer replacement and two-start
  bursts. The streams run in the main runtime, the worker without posting,
  and the posted worker. Each variant must give the same native results,
  events, buffer state and ordered page commands (samples, offsets, gains,
  rates). The posted worker's Play, end and burst must make no synchronous
  page call. The file also checks the page-call counts on a fixed script, a
  refused start reported by the next call, the shared state word (including a
  state not in its list), `later` results' identity, release and errors, and
  the channel across a real worker thread: 600 interleaved posts and calls
  stay in order, a post inside a nested call becomes a call, a posted message
  is not served as a call, and `drain` runs a post before the page goes on.
  A failed posted operation is thrown in the worker's next task; one carried by
  a call is thrown by that call.
- Mutation check: the current modules loaded from a mutated copy. Each of 15 mutations fails the file: no settle, a
  post served as a call, a post inside a call, no drain, a waiting flush, a reordered later call, an uncounted
  result, a posted failure dropped or kept, an ignored state change, a zero start time, a waiting teardown,
  wrong-channel samples, and two SetFrequency clock-read mutations.

## Update cost, seventeenth pass checks

- `native-ballz-line-seventeenth-fast.test.mjs` loads the former kernel
  (`native-ballz-draw-kernel-seventeenth-reference.js`) and the current one
  with their line, surface line and texture-window routines exported. It runs
  3,000 surface lines, 1,500 Ballz lines and 3,000 texture windows on seeded
  heaps whose world logs every read and write. Cases include world hooks, a
  callback that replaces the heap's `bindView`, a palette republished between
  reads, freed storage and short receivers. It compares logs, outcomes, every
  allocation's bytes, released frames and RNG draws.
- `browser-surface-blit-seventeenth-fast.test.mjs` runs 4,000 seeded copy
  scenes on the former and current surface adapters: 8- and 24-bit DIBs, both
  row orders, the display, shifted copies onto the same bitmap and differing
  palettes, with random pixels.
- `texture-orientation-seventeenth-fast.test.mjs` compares 60,000 actor
  rotation calls with logging getters: values (-0 included), errors and read
  order.
- 21 of 26 deliberate bugs were caught; the 5 missed are equivalent or
  unreachable.
- The shared gates were unchanged (cat pair 666 / `d5d1a79f` at 300 updates and 1,357 / `aa03effa` at 600). A
  Family Room soak of a cat pair on the worker runtime ran 2,002 updates without a fault.

## Update cost, sixteenth pass checks

- `native-update-factories-sixteenth-fast.test.mjs` checks with trapping
  proxies that building the petting, contact and world update modules makes no
  read or write; runs 1,500 seeds each of the former pet update and pet update
  phases (`*-sixteenth-reference.js`) against the current ones behind logging
  proxies, with services removed, turned into tasks, made to throw or removing
  other services mid-run; and compares one shared world update with a new one
  per call over 300 seeded scenes.
- `native-ballz-raster-sixteenth-fast.test.mjs` runs the former and current
  line raster over 3,000 seeded heaps and compares world reads and writes in
  order, scanline and fuzz bytes and RNG draws.
- 21 of 24 deliberate bugs were caught; the 3 missed are equivalent or
  unreachable.
- The shared gates were unchanged.

## Update cost, fifteenth pass checks

- Four seeded differential tests compare the changed modules with copies made
  before the pass (`*-fifteenth-reference.js`):
  - `native-script-sprite-clone-fifteenth-fast.test.mjs`: the snapshot copy
    over overlapping, shifted, short and freed storage, and with a replaced
    `bytes()` on both ends or one;
  - `native-record-storage-fifteenth-fast.test.mjs`: record scalar stores
    with reused, mutated and proxied names arrays, a patched array iterator,
    own names, replaced prototypes and frozen registrations;
  - `native-goal-request-fifteenth-fast.test.mjs`: willingness and the
    adjective predicate with callbacks that free or swap storage;
  - `native-unavailable-predicate-fifteenth-fast.test.mjs`: both unavailable
    predicates over tables whose properties are logging getters.
- 13 of 19 deliberate bugs were caught. Four of the missed ones are
  equivalent. The other two need a value that cannot take a private field,
  which Node 20 does not have.
- The shared gates were unchanged.

## Update cost, fourteenth pass checks

- `native-runtime-memory-fourteenth-fast.test.mjs` runs 1,000 seeds of the
  old memory and storage pair (`*-fourteenth-reference.js`) against the new
  pair. Besides the thirteenth pass's operations it covers:
  - accessors reached through other receivers: derived objects, a forwarding
    Proxy, plain objects, numbers and `undefined`;
  - set-based and non-integer layouts, short records and out-of-range names;
  - spellings that always take the fallback (`field04`, `flag01`);
  - overlapping allocations;
  - a wrapping memory whose callbacks free storage or re-back records during
    an access, return non-numbers, or drop writes.
- 19 of 21 deliberate bugs were caught; the 2 missed are equivalent.
- The shared gates were unchanged.

## Update cost, thirteenth pass checks

- `native-goal-scoring-fast.test.mjs` compares against reference copies
  (`*-thirteenth-reference.js`). It covers:
  - preferred target, sprite attitudes, willingness and lookup (1,500 seeds);
  - sprite attitudes alone (600 seeds);
  - willingness adjustment (1,500 seeds);
  - the filter dispatch for every address;
  - the `+188` classification and `nativeGenomeValueAt`.

  Its callbacks free or replace storage, register tables mid-scan and return
  non-numbers.
- `native-runtime-memory-thirteenth-fast.test.mjs` runs 800 seeds of the old
  memory and storage pair against the new pair. It covers DataViews, adjacent
  frames, a second heap and re-assigned backings, and checks that allocation
  records share one hidden class.
- 28 of 34 deliberate bugs were caught; the 6 missed are equivalent.
- The shared gates were unchanged.

## Update cost, twelfth pass checks

- `native-goal-enumeration-fast.test.mjs` compares against reference copies
  (`*-twelfth-reference.js`). It covers:
  - goal target types (800 seeds) and the `+188` function;
  - pet social `actorVirtual` (600 seeds);
  - weather kinds;
  - the preferred-target scan (1,500 seeds), with callbacks that replace the
    registry.
- `native-footprint-registry-fast.test.mjs` covers:
  - GetUniqueID (1,500 seeds), with callbacks and a hook that appears part-way
    through the scan;
  - the unavailable predicates;
  - the utility register scan (1,500 seeds).
- `native-raw-alias-rows-fast.test.mjs` covers ears/feet, face/head and
  alignment (800 seeds).
- 38 of 43 deliberate bugs were caught; the 5 missed are equivalent or
  unreachable.
- The shared gates were unchanged. Three browser-only `.test.js` files fail under plain `node --test`, before the
  pass too; with an import mapping of `/` to `web/` they pass.

## Update cost, eleventh pass checks

- `native-ephemeron-caches-fast.test.mjs` runs 1,400 seeded cases against
  reference copies. It covers:
  - runtime memory: interior pointer slots, byte DataViews, `pointerWords` and
    offset allocations;
  - stack and Ballz words;
  - the raw-frame host, per host;
  - frame-point RECT identity, per instance, exactly as before; Alpo physics
    rectangles with the former values and failures on every use, one object
    per actor, and reused across physics instances (since the
    [outdoor-scenes pass](../performance/update-cost-scenes-and-weather.md#per-sprite-passes-in-the-outdoor-scenes)
    keeps rectangle entries across instances; the original `+28` `420c10`
    returns `this+0x140`, the same pointer on every call, and every caller
    reads or copies the four fields);
  - region add.

  It also checks the attachments contract.
- `browser-remote-function-release.test.mjs` covers GC-driven release and its
  races, plus 150 seeded no-GC sequences against
  `browser-remote-objects-reference.js`.
- `native-raw-modifiers-fast.test.mjs` (600 seeds),
  `native-sprite-copy-fast.test.mjs` (500) and
  `native-record-scalars-fast.test.mjs` (400) compare against reference
  copies.
- 56 of 64 deliberate bugs were caught; the 8 missed are equivalent or
  unreachable.
- The shared gates were unchanged.

## Update cost, tenth pass checks

- `browser-audio-graph-fast.test.mjs` runs 120 seeded DirectSound buffer cases
  in seven variants (main and worker, with and without sound output, against
  the reference copies `browser-audio-platform-reference.js` and
  `browser-remote-audio-reference.js`). Page operations, buffer state,
  notifications and errors must be identical; it also checks exact page-call
  counts.
- `native-raw-frame-storage-fast.test.mjs` runs 400 seeded frame cases against
  `native-raw-frame-storage-reference.js`.
- `native-released-tokens-fast.test.mjs` runs 300 seeded heap and token cases
  against `native-runtime-memory-reference.js`, plus growth past 32,000
  tokens, several heaps, and frozen, proxy and temporary tokens.
- 43 of 46 deliberate bugs were caught; the 3 missed are equivalent.
- `check_browser_audio_platform` and `check_browser_sound_options` cover the changed audio path on the real page.

## Update spike checks

- `native-update-spikes-fast.test.mjs` compares each fast path with its former
  code. It covers stack-word lookup over seeded operation sequences, the heap
  neutral graph against the plain-array path, sound slot selection against the
  per-byte string compare, and wave conversion bytes.
- `native-runtime-registration.test.mjs` covers registration through the
  public heap API for ordinary, frozen, sealed, non-extensible, proxy and
  function views. It passes on both the WeakMap and the private-field
  versions.
- 13 of 14 deliberate bugs were caught. The one missed, dropping `access()`
  from the span read, is redundant on that path.

## Release build checks

- `python -m tests.petz.check_release_lockstep --updates 300 --mutations` runs the
  lockstep gate between `web/` and `build/web-release/`, then checks that each
  deliberate wrong transform (`--mutation` in `tools/shared/build_release.py`) is
  reported. `--updates 600` runs the longer observation. The observed pair is the test male and female cat, built
  through the port's adoption (`tests/petz/native-built-pet-fixture.js`).
- `tests/shared/test_build_release.py` checks that every source file is copied and
  only transformed files change, that the generated accessors cover each
  canonical source name once, that the built module parses, that staleness
  follows the source, that a changed source snippet fails the build, and that
  the server serves the given module root.
- The gate proves equivalence only on paths the cat-pair observation runs.

The release transform's source guard matches the current `readPointerSlot` implementation, and its generated
getters and setters preserve pointer membership and cached-layout behaviour. Restoring the old lookup is detected
independently on the getter and on the setter path. This guards the release tooling; it is not a whole-game
lockstep result or a hosted build result.

## Draw path, eighth pass checks

- `browser-worker-canvas.test.mjs`: size and context reads make no page calls,
  and every other operation reaches the mirror in order.
- `browser-font-platform-fast.test.mjs` runs 600 seeded cases against the
  reference copy `browser-font-platform-reference.js`. They cover top-down and
  bottom-up bitmaps, displays with alpha, modes, flags, rectangle byte views
  and failures, with minimum counts of each.
- `native-ballstate-equal-fast.test.mjs` runs 2,400 seeded cases against the
  old read loop. They include decorated or aliased fields, pointer slots,
  narrow widths, foreign heaps and freed owners, with decorator read counts and
  advance flag sequences.
- `native-texture-sprite-pixels-kernel.test.mjs` adds a palette-cut-short
  case.
- `browser-frame-presenter.test.mjs` adds published, presented and skipped
  accounting.
- `browser-message-platform.test.mjs` checks that the periodic timer keeps its
  schedule and collapses missed expiries into one message.

Mutations of each change were caught by these tests, except one equivalent
mutation in the texture table read (textures are always `0x144` bytes).

## Ballz rasterization differential tests

`tests/petz/native-ballz-raster-differential.test.mjs` compares the typed-array
rasterizers with the previous DataView implementations. Those implementations
are kept verbatim in `tests/petz/native-raster-reference-fixture.mjs`; only their
imports are merged, and their colour table reads are the current ones
(`nativeColorTableByte`, which reads the original's bytes for an index outside
0 to 255). Both run on twin fixtures with identical random content: a
48 by 40 renderer surface with screen tables, a random color map and palette,
and a 64 by 64 indexed texture with table `5ab550`.

Each seeded case runs the same pen through both and compares:

- every surface byte, and the return value or the exact error message;
- texture lock, bounds and unlock calls, and random draws;
- pen, parent pen and angle bytes, and automatic-stack diagnostics;
- the scanline count and the row buffer.

The cases are 800 surface circles and 1,000 direct circle bodies (filled,
thin, thick, clipped and rotated). Positions extend past every surface edge, so
direct bodies also fail at the same out-of-range byte. There are also 1,000
surface lines (flat, textured, outlined and fuzzy) and 600 whisker rasters.
6,000 span cases check `native-palette-spans.js` at every view edge, and one case
checks views that share a buffer. In a mutation check, swapping two color
channels in the textured span failed four of the five tests.
