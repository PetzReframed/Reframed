# Native record access

[Documentation](../../README.md) | [Performance](README.md)

How the port reads and writes the original program's records from JavaScript, what one access costs, and the exact
changes made to the generic heap and record layer (`native-runtime-memory.js`, `native-actor-storage.js` and the
small storage modules): the field getter's pointer-slot test, the token lookup of pointer reads, DWORD-run
eligibility, records over interior projections, registration, and the callers that read heap bytes field by field.
It also states how pointer tokens are numbered, which decides what an exact change may leave out.
Earlier changes to the same layer are in
[record reads, the memory layer, pose geometry and the tick](update-cost-records-and-memory.md) and
[the memory and record layer](update-cost-longest-updates.md#the-memory-and-record-layer).

All figures come from one development machine that ran other work during the measurements, so the comparisons are
of former and current modules on otherwise identical trees, run alternately, and of the layer's own time in a CPU
profile. "Exact" means the same results, failures, pointer tokens, bytes and diagnostics, with no allocation,
callback or random draw moved. The checks are in
[native record accessor checks](../testing/performance.md#native-record-accessor-checks) and
[record-layer pass checks](../testing/performance-update-passes.md#update-cost-record-layer-pass-checks).

## Native record accessors

`createNativeHeapRecordViews` returns ordinary objects, not a Proxy per record. A record's own properties are its
`backing` and any embedded or aliased members. Field names resolve through one shared prototype. Each canonical
`fieldN` or `flagN` name receives one accessor the first time any record uses it. The accessor reads the record's
state: offset, layout, owner access, DataView and the shared pointer-slot set. Every read and write performs the
following steps, in the order the Proxy performed them:

1. the owner's lifetime check, so a freed heap or stack owner fails;
2. the width and range rules of the record's layout;
3. the live pointer-slot lookup, including promotion of a slot when an object is stored.

A layout is the record length together with its byte, word and unsigned offsets. Integer layouts keep a per-offset
kind table and are shared. Other spellings (`field04`), names without an accessor yet, and out-of-range names reach
a fallback Proxy at the end of the prototype chain. The fallback applies the same rules and failures. Names
inherited from `Object.prototype` keep their ordinary meaning, as they did on the Proxy target.

Two differences from a Proxy per record are observable, and neither is used by game code. The `in` operator reports
field names that have accessors. Replacing a record's prototype also replaces its field accessors. A test that
observed field reads through a prototype `has` trap wraps the record's own prototype with a `get` trap.

Accessors find their record from a forwarding Proxy or `Object.create` receiver through a non-enumerable symbol
property. Direct records use a private field, which also serves as the brand check for the copy and direct-field
guards. Cached plain records are reused only while they still have only their backing property, the original
prototype and extensibility.

The runtime memory side:

- Record projections are bound to their allocation through a private owner field (`NativeRuntimeView`) instead of
  an entry in the registry WeakMap. `locate`, `bindView`'s unchanging-owner check and pointer tokens see the same
  owner.
- Each base allocation keeps one projection state (checked access, DataView) for every record view over it. Pointer
  reads on such records resolve the word directly after the lifetime check. If the heap's `readPointer`, `bindView`
  or `createByteAccess` has been replaced, records use the public methods again, as tests that wrap these methods
  expect.
- `nativeRuntimeByteDataView(value)` returns the same view as `nativeByteDataView(memory.bytes(value))`. It does
  one lookup for base allocations and registered byte views, and returns null for unowned storage. The Ballz, pen,
  paint, scanline, surface-line and filled and thick circle helpers use it; unowned storage still reaches their own
  checks.
- `resolvePointer` returns held references first, and the pointer-word path for base allocations uses the
  allocation's DataView. Pointer-token maps are created only when an allocation is first tokenized. The
  pointer-array cache is keyed by number.
- Indexed pointer arrays over fixed aligned views keep the allocation and slot
  displacement. Every read checks the live length and lifetime, reads the
  current token and resolves it again. This includes the four Cartesian pose
  slots. The [slot benchmark](../../../tests/petz/benchmark-native-pointer-slots.mjs)
  with `--array` measured a median 25.31 ms before and 18.29 ms after for
  65,536 reads. The [slot tests](../../../tests/petz/native-pointer-slots.test.mjs)
  cover writes through aliases, release and transfer of the backing buffer.
- A temporary reference stored through a fixed base or an aligned byte view uses the allocation-relative
  offset already computed for the write. A nested write during token creation cannot change that saved offset.
  Mutable projections and holders freed by a getter still go through the live byte check. The
  [alignment checks](../../../tests/petz/native-runtime-memory-alignment.test.mjs) cover overlapping views,
  nested writes and a freed holder. In alternating runs of the [Case workload](../../../tests/petz/benchmark-native-case-world-references.mjs)
  with a heap link head and a shared service, the median for 4,000 shelf checks went from 10.59 to 9.09 ms
  and for 4,000 reference cycles from 7.03 to 6.20 ms. These are isolated Node timings.
- The two temporary pointer slots normally held by a link head stay inline. A third simultaneous
  slot moves all three holds into the general table. The byte offset still belongs to the whole
  allocation, so overlapping views release the same slot. A raw overwrite cannot release another
  slot's temporary. With 24,000 tokens already issued, alternating batches of 19,000 shelf checks
  took 60.95 versus 57.85 ms and 56.31 versus 48.49 ms in reverse order (medians). Event insertion
  timings moved in opposite directions. These checks do not establish a whole-game speedup.
- The heap remembers the highest explicit address it has assigned. Above that address,
  the next synthetic token needs no search for a live or released reference. Scratch
  storage rewinds the counter only across unoccupied slots and clears their release bits.
  [Pointer tests](../../../tests/petz/native-runtime-memory.test.mjs) cover an address
  reserved beyond the current counter, a freed address and a later reservation in the
  drawing worker's range.
  With 24,000 existing tokens, 16 alternating batches of 19,000 shelf checks took
  48.92 versus 44.29 ms at the median and 54.09 versus 44.35 ms in reverse order.
  For 1,000 pet event insertions the medians were 36.50 versus 32.01 ms and 33.04
  versus 33.46 ms. Both implementations issued the same next token after every batch.
  In the Family Room, all 1,267 accepted helper draws matched the ordinary path,
  including the first accepted result for each of ten pets. Two separate runs with
  the same household at 20 presentation FPS reached 11.15 and 13.32 ticks per second.
  Before this change they reached 12.96 and 9.92. Machine load varied substantially.
  The shelf checks improved in isolation, but the room measurements cannot establish
  a throughput gain.
- Automatic stack frames borrowed through `heap.borrowStackBytes` in
  [native-runtime-memory.js](../../../web/shared/native-runtime-memory.js) carve eight-byte-aligned, zero-filled slices
  from one contiguous 256 KiB per-heap slab (`STACK_ARENA_BYTES`) for frames up to 32 KiB instead of allocating a new
  `ArrayBuffer` on each call. `releaseStackStorage` pops live arena registrations in constant time and rewinds the
  slab cursor across freed trailing frames while keeping a freed sentinel record on the slab so stale views still
  fail the freed-allocation check. Frames larger than 32 KiB or overflowing active slab frames fall back to
  standalone `Uint8Array` allocations. Verified in
  [perf-phase4-arena-wasm.test.mjs](../../../tests/petz/perf-phase4-arena-wasm.test.mjs).

**Verification**, on copies of the same tree with only these files reverted:

- `tests/petz/native-heap-record-accessors.test.mjs` runs seeded sequences of reads, writes, raw byte changes and
  late projections through both paths. It covers heap and stack owners, byte, word, unsigned and pointer slots, all
  spellings, out-of-range and non-field names, and scalar, string, NaN, null and object values. It also covers
  embeds, aliases, deletion, forwarding Proxy and inheriting receivers, frozen records and custom bound views. The
  two paths must give the same values, error messages and bytes, before and after the owner is freed. The Proxy
  implementation is kept as `tests/petz/native-heap-record-proxy-reference.js`.
- The natural-mating observation of the test male and female cats gives identical goal/plan frequencies and
  identical per-update frame hashes over 300 updates (681 published frames).
- `check_browser_application_startup.py --updates 20 --virtual-time` gives final display hash `1837185183` both
  with and without the change.

**Measured.** The cat-pair observation in Node: process CPU time per update over 300 updates, alternating reverted
(A) and changed (B) copies. The machine was at 79 to 97% CPU load, so single runs vary by about 10%:

| Step | A median / p95 / mean (ms) | B median / p95 / mean (ms) |
| --- | --- | --- |
| Accessors and view owners | 390 / 718 / 447; 360 / 625 / 411 | 359 / 656 / 397; 328 / 610 / 373 |
| Plus DataView and pointer paths | 375 / 703 / 427; 375 / 672 / 427 | 328 / 595 / 366; 359 / 656 / 392 |

The full change lowers median CPU time per update by about 4 to 13% and the mean by 8 to 14%.

Start-up was measured on the served page (`?runtime=main`, headless Edge, 32 breeds) with alternating copies at 79
to 99% machine load. Start to first tick took 30.1 and 28.2 s before and 26.3 and 31.2 s after, so load noise hides
any total difference. The native initialization segment, from `initializing` to `playing`, took 14.7 and 14.5 s
before and 11.0 and 11.7 s after, about 20% less. In isolated microbenchmarks, a scalar field read is about 3 times
faster and a pointer read about 2 times faster than through the Proxy. A fresh automatic-stack projection costs
about half as much.

With the accessors, the memory layer still accounted for about 40% of update samples, spread over many calls. The
main costs were `bytes`/`locate` calls made by drawing helpers for each scalar, the registration of each fresh
automatic frame (WeakMap entries and on-heap `ArrayBuffer` materialization), and the 2,714 alias properties that
`createNativeActorStorage` and ScriptSprite construction defined on every new Alpo actor. The observation creates
about 19 Alpo actor storages per update, and footprint construction is the main constructor in the profile. Further
gains needed caller-side changes, such as reading a frame's scalars through one DataView, not more storage-layer
indirection; those are the other update-cost pages.

## Where the layer's time goes

The generic heap and record layer was 31–32% of the sampled update time in the Node scene bench with the saved test
male cat (Fast weather on) and 33–40% in the served page with two pets. The record field getter was the largest
single function: 3.4 ms an update in the Family Room and 6.2 ms in the Back Yard (Node), 4.6 ms in the page. By
line, most of it was the pointer-slot test (`pointers.has`, a Set hash lookup), the receiver's state lookup and
lifetime check (where the record and its state are first touched), and the token lookup of a pointer read.
Registration was 1.0–1.3 ms an update, a quarter of it adding each record to a Set of live allocations for the
diagnostics.

In the [second profile](profiling.md#what-the-second-profile-left-by-group),
with the first set of changes below in place, the record field getter and setter were 4.2 ms an update and
`bytes`/`word`/`locate` 2.9 ms. Charged to the first caller outside the record and heap layer, the getter's time is
spread thinly: the hottest caller (the scene-change pass, `4ce070`) has 0.17 ms, and the 40 hottest together about
2.7 of the 4.2 ms. Span reads at a few getter call sites therefore cannot remove much. Larger costs sat in the
layer itself and in a few heap-byte callers:

- the token lookup of every pointer read: about 30,000 `resolvePointer` calls an update (Node scene bench, one
  cat), each a `Map` lookup in `references`;
- the DWORD-run eligibility of BallState advance (compare then copy of the 57-DWORD prefix), its trailing copy and
  frame geometry's `same`: about 10 µs a call, 0.4 ms an update, nearly all in three lookups per DWORD (own
  property, `name in fallbackTarget`, the pointer set's `has`);
- records over an interior projection (the renderer's three regions at `+14`, `+48` and `+7c`, read by region add
  `47b240` about 13 times an add): every field access ran the projection's checked byte access in full, its freed
  check, a `backing` read and six typed-array getters for the bounds;
- `memory.bytes` plus a fresh `DataView` (or a second owner lookup) per field read in the XDrawPort branch of the
  texture services (`435540` callers), the Oberon manager's scalar fields (`+38`…`+60`, the actor count `+50` among
  them) and the shell's scalar fields (region add's screen area reads four of them twice per contended add).

## The field getter: the pointer-slot test and the record state

`native-actor-storage.js`:

- Each record views' pointer set is a `Set` subclass that also keeps its integer members below `0x100000` in a
  bitmap (16 bits per Smi element), kept by the set's own `add`, `delete` and `clear`. While the set's `has` is the
  intrinsic one, the field getter and setter test the bitmap instead of hashing; a set with its own or a replaced
  `has` is still read and called once per access. `dwordRuns` accepts the subclass's prototype where it accepted
  `Set.prototype` and still tests membership with the intrinsic `has`.
- A record's state keeps its layout's kinds and length, and the bound of its pointer reads (the backing length of a
  fixed-length, DWORD-aligned heap base allocation), so the getter does not go through the layout object and a
  pointer read makes no intrinsic byteOffset/length calls. A backing over a resizable or growable buffer keeps the
  live checks.

## Pointer reads: the token lookup

`native-runtime-memory.js`:

- A direct-mapped cache (16,384 slots, by the token key's low bits) stands in front of `references`. A slot holds a
  key and its value only while `references` holds that entry: every delete (release, dropped temporaries) clears a
  slot holding its key, and a miss reads the reference table and fills the slot. It is a fixed 192 KB per heap and never holds
  a value the table does not.
- The reference table keeps 64 recent entries in direct slots. A new token that needs an occupied slot moves
  the previous entry to the integer hash table. This lets a temporary link be inserted and released without
  probing the larger table. Reads and releases look in the slot first, then in the hash table. The same rule
  applies to explicit addresses, aliases and tokens reissued after a scratch rollback.
- A replay starting with 64,181 live keys compared 170,000 reference operations from a ten-pet room. All
  reads matched. In 48 alternating pairs the median time fell from 6.56 to 3.24 ms for the whole trace.
  Reversing the starting order gave 7.27 and 3.52 ms. This measures the table alone across many updates. `resolvePointer(0)` returns null before the lookup (no reference has the key of 0).
- A paged array in place of the Map was not used. The token lookup is about a sixth of the getter's time and a
  paged array would be faster, but in a 300-update run 9,600 of 100,000 issued tokens were still held, spread over
  23 of 25 pages of 4,096 (160 of 391 pages of 256), so its memory would grow with the session.
- `nativeRuntimeHeldToken(value)` is the token `memory.token(value)` would return without issuing one (the held
  token of value's offset in its live allocation, while the heap's pointer methods are its own), otherwise
  `undefined`; it is side-effect free. The Ballz kernel's textured-line frames use it (see
  [held pointer tokens](ballz-drawing.md#held-pointer-tokens)).

## Pointer token numbering

The heap numbers a pointer the first time it is stored (`pointerToken` in `native-runtime-memory.js`): a counter
whose numbers are never reused. A number is issued for

- an allocation whose address is stored anywhere (a vector's `+0`, a slot of an automatic frame);
- every interior address that is stored: each 16-byte reference row of a vector at the moment it is linked into its
  target's ring, and each SpriteRef that lives in an automatic frame;
- a reference row the port projects (`nativeReferenceRow` in `native-reference-link.js` asks for the row's token to
  find its canonical object).

The numbers are stored in actor bytes, and everything allocated later gets later numbers. A shortcut that leaves
out one temporary vector, one automatic frame with a linked reference or one row therefore changes the bytes of
every pointer stored afterwards in the session, although no game decision changes. Such a shortcut is not exact in
the sense of the performance pages (the same random draws, the same allocations in the same order, the same bytes).
This rule, more than any single cost, decides three places where time is spent and nothing was removed:
[goal requests](update-cost-longest-updates.md#why-no-step-of-a-request-is-skipped),
[the idle Mouse's update](update-cost-pets-and-dispatch.md#the-idle-mouses-update) and
[the Case draw as a whole](update-cost-case.md#what-remains-in-case-drawing).

Two kinds of code stand outside the rule, and both say so:

- A deliberate deviation may number later pointers differently when nothing else differs.
  [Fast weather](update-cost-scenes-and-weather.md#falling-rain-and-snow) is the case: its parked and byte-updated
  particles skip temporary allocations.
- Port bookkeeping that runs native code on scratch storage at a moment the original never runs it (the refresh
  checkpoint's Host::Save in `browser-world-checkpoint.js`, the touch long-press test in
  `browser-touch-long-press.js`) runs inside the heap's `scratchTokens(run)`. When none of the numbers issued
  inside names anything that still lives on return, they go back to the counter, so the pointers native code
  stores afterwards are numbered as if the bookkeeping had not run. When something numbered inside lives on,
  nothing is handed back.

`scratchTokens` also reads the next number without issuing one: register a 4-byte automatic frame inside it, ask
for the frame's token and release it. The [update session fingerprint](../testing/performance.md#update-session-fingerprint)
prints that number after every update, so a change that renumbers pointers shows as a changed line.

## DWORD-run eligibility

`native-actor-storage.js` (`tryCopy…`, `tryEqual…`, `nativeHeapRecordDwordRuns`): `name in fallbackTarget` is tested
once per call instead of once per DWORD. While the fallback target's only prototype is `Object.prototype` and
neither has an own name starting with `field` or `flag`, it is false for every name; otherwise each name is still
tested. No other code runs between that test and the names'. Pointer-slot membership reads the set's bitmap, which
its own `add`, `delete` and `clear` keep equal to the intrinsic `has`. About 9.8 to 4 µs a call in Node.

A known gap: DWORD-run eligibility does not consult a `has` defined on the pointer-set class itself.

## Records over an interior projection

The projection branch of `createByteAccess` (`native-runtime-memory.js`): a `Uint8Array` backing that passed the
bounds test is remembered (over a buffer that can neither resize nor grow). While the projection's `backing` is
still that array, an access repeats only the freed check and the `backing` read. Its buffer, offset and length
cannot change (a detached buffer zeroes both views alike, which the bounds test also passed).

## Registration and the diagnostics totals

`native-runtime-memory.js`: the diagnostics totals (heap and global allocation counts, locks, bytes, stack frames
and stack bytes) are kept as allocations register, lock, unlock and release, instead of being summed over Sets of
live records. Registration does not add every record to a Set, which also gave each record an identity hash.
Allocations over a resizable or growable buffer are still summed live. A heap base allocation's projection state
reports whether its length is fixed.

## Heap bytes read field by field

- `native-memory-storage.js`: while the heap's byte and pointer methods are its own, an XMemory field read (and
  scalar write) of a DWORD-aligned base allocation uses the allocation's span: the same freed check and failure,
  the allocation's own DataView and, for a pointer, the heap's token lookup. This is the path raw-memory GlobalLock
  and GlobalUnlock (`+4`, `+c`, `+18`) take.
- `native-texture-drawing.js` (XDrawPort branch), `native-oberon-construction.js` (manager scalar fields) and
  `native-shell-construction.js` (shell scalar, word and rectangle fields): the bytes are read through
  `nativeRuntimeByteDataView`, the heap's cached DataView over `memory.bytes(value)` with the same freed, ownership
  and range failures, in one owner lookup. The Oberon fields use it only when the memory the manager was built with
  is the heap that owns its bytes.

## Looked at and left as they are

- **Dictionary-mode owners.** Most hot owners are in V8's dictionary mode. Each actor's execution record, the actor
  object and many heap allocations get accessor properties whose getter and setter are closures of their own
  (aliases defined by the ScriptSprite, Alpo and Sprite construction modules and by actor storage; field accessors
  defined by the resource library, XMemory, stack, Ballz and PetzInfo storage). V8 keeps accessor pairs in the
  hidden class, so the second owner that defines a name with different functions is normalized. In a microbenchmark
  a field read on an alpo execution cost about 100 ns, against about 25 ns on a sprite execution and 15–20 ns on a
  plain record. A trial gave those owners shared accessors (one getter and setter per name, finding the owner's
  closures in a private table): the executions stayed in fast mode, except weather particles (their tail fields
  turn embedded data properties into accessors, which V8 normalizes too) and pets, but the whole update was no
  faster, because the table lookup in each shared accessor (about 2 ms an update with the cat pair, mostly XMemory
  and resource-library fields) cost what the faster record reads saved. It was not kept.
- **`register()`'s overlap scan.** In the Back Yard (68,466 registrations from start-up through 20 updates) no
  registered allocation shared an ArrayBuffer with another, so the scan never ran over a sibling.
- **Small automatic frames.** 80% of registrations are 64 bytes or less, and their first `.buffer` read copies the
  bytes out of the array (see the root cause in
  [Ballz drawing bookkeeping](ballz-drawing.md#bookkeeping-around-each-primitive)). The arrays come from about 700
  call sites (`new Uint8Array(n)` or a `get…StackBytes` provider) and must stay those arrays, so a frame arena
  belongs in the providers, not in the heap.
- **A batch field reader** (a read counterpart of `tryWriteNativeHeapRecordScalars`): to be exact it must first
  check that the intrinsic DataView reads and the pointer set's `has` are intact, which costs more than the three
  or four getter reads a caller would batch.
- **Span reads at individual getter call sites:** 0.02–0.1 ms each. An exact span read must repeat the direct-field
  test whenever other code may have run, which costs most of what the getter costs on a dictionary-mode owner.
- **`nativeStackWords`** (one closure pair per DWORD): at most 0.15 ms. Shared element accessors need a per-read
  owner lookup, the trade the shared-accessor trial above measured as no gain.
- **`nativeHeapRecordHasDirectFields`:** the once-per-call inherited-name test is not exact there, because its
  names go through the array iterator and a pointer set's `has` is called between names.
- **The actor storage projection of a new footprint** (about 0.3 ms an update): its own properties (aliases,
  `pointerWords` arrays, Fudger records) are observable shape; making them lazy would change it.

## Measured effect

The changes were verified and measured in two sets.

### Pointer-slot bitmap, record state, diagnostics totals and XMemory spans

The set: [the field getter](#the-field-getter-the-pointer-slot-test-and-the-record-state),
[registration](#registration-and-the-diagnostics-totals) and the XMemory span of
[heap bytes read field by field](#heap-bytes-read-field-by-field).

**Verification.** `tests/petz/native-record-layer-fast.test.mjs` compares the current modules with the former ones
(`tests/petz/*-record-reference.js`) over seeded cases: heap diagnostics with GlobalLock, GlobalUnlock,
GlobalReAlloc and GlobalFree, growable stack frames and static storage (800 cases); actor storages of every kind
with field and alias reads and writes, pointer-set adds, deletes and clears, a custom `has` accessor, receivers
inheriting from an execution, replaced `readPointer` and `DataView.prototype.getInt32`, DWORD copies and
comparisons, frees and every object's property shape (400 cases); XMemory and stack-storage fields with frees and
replaced heap methods (1,200 cases). Deliberate mutations: 11 applied, 10 caught; the survivor (a pointer read
bound four bytes larger) cannot be reached, since a record never extends past its backing. With the former modules
swapped in by a resolve hook, the Node scene bench (100 updates; Back Yard, Snow Scene and Family Room, Fast
weather off and on), the forced-rain Back Yard bench (40 + 60 updates, Fast weather on and off) and the cat pair at
300 and 600 updates give identical per-update frame, draw and random-value hashes. The unit tests of the storage,
heap, record, construction and fast-path modules pass.

**Results.** Node scene bench, the saved test male cat, 100 updates, Fast weather on, former and current modules
alternated, two rounds, sampled CPU per update (excluding idle):

| | Family Room before | after | Back Yard before | after |
|---|---|---|---|---|
| whole update | 71.9 ms | 70.7 ms | 87.5 ms | 80.1 ms |
| record and heap layer | 22.6 | 21.5 | 26.9 | 23.0 |
| field getter | 3.38 | 2.73 | 6.24 | 4.52 |
| registration | 0.98 | 0.72 | 1.30 | 0.71 |

In the served page (headless Edge, Fast weather on, the saved test cat pair in the main and worker runtimes and the
dog pair in the main runtime, Family Room, Back Yard and Snow Scene, 40 updates each, nine profiles per tree) the
getter went from 4.57 to 4.23 ms an update and registration from 0.96 to 0.71 ms; whole-update CPU (55.0 and
55.6 ms) and update rates (17–20 a second in both trees, on a lightly loaded machine) were within noise.

### Token cache, interior projections, DWORD runs and heap-byte callers

The set: [the token lookup](#pointer-reads-the-token-lookup), [DWORD-run eligibility](#dword-run-eligibility),
[interior projections](#records-over-an-interior-projection) and the texture, Oberon and shell fields of
[heap bytes read field by field](#heap-bytes-read-field-by-field).

**Verification.** An untracked harness runs the seeded differential of the first set (heap, actor storage, XMemory
and stack storage) against the frozen former modules and adds three cases:

- the references cache: 60,000-step runs whose tokens and native addresses share cache slots; frees; resolves of
  held, released, never-issued and zero tokens (40 seeds);
- DWORD-run eligibility with field names added to `Object.prototype` and the fallback target, a `has` on the
  pointer-set class, pointer-slot adds and deletes, own field properties and BallState compare-then-copy (300
  seeds);
- records over an interior projection whose `backing` is replaced by in-range, out-of-range, foreign, DataView and
  missing backings, with frees, and the held token against `memory.token` (300 seeds).

Mutations (cache slot not cleared on delete, inherited-name test skipped, pointer test skipped, interior memo
ignoring the backing's identity) are caught. With the former modules swapped in by a resolve hook, the Node scene
bench (Family Room, Back Yard, Snow Scene, Fast weather on), the forced-rain Back Yard and the cat pair at 300 and
600 updates give identical per-update frame, draw and random-value hashes. The unit tests of the storage, heap,
record, construction, shell, region, frame, texture-drawing, Oberon and fast-path modules pass.

**Results.** Served page (headless Edge, Fast weather on, the saved test cat pair, Family Room, Back Yard and Snow
Scene, 40 updates each, main and worker runtimes, former and current modules on otherwise identical snapshot trees,
two interleaved rounds; ms per update of sampled CPU):

| | before | after |
|---|---|---|
| busy (both runtimes, 12 profiles) | 45.4 | 43.1 |
| record and heap layer, self | 15.7 | 14.5 |
| field getter and setter | 4.19 | 3.83 |
| `resolvePointer` | 0.35 | 0.13 |
| DWORD-run eligibility | 0.48 | 0.29 |
| `bytes` | 0.89 | 0.62 |
| texture services / Oberon fields / shell fields | 0.14 / 0.19 / 0.17 | 0.08 / 0.09 / 0.12 |
| forced rain, Back Yard (main): busy | 57.8 | 50.0 |
| forced rain: record and heap layer, self | 20.7 | 17.6 |

Busy time is within the load noise of a whole update (2–5 ms between rounds). The layer's self time fell by 1.2 ms
an update, 3.1 ms while it rains. Update rates were 19–20 a second in both trees.

## Bugs

- [Scene list growth bypassed a replacement pointer writer](bugs/port/scene-vector-writer.md)
