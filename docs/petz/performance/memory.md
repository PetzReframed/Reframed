# Memory

[Documentation](../../README.md) | [Performance](README.md)

What the game holds in memory at start-up and over long sessions, what was reduced and what the measurements
established. The collection checks behind the reductions are in
[start-up and loading checks](../testing/startup-and-loading.md); the long-session runs are in
[soaks and long sessions](../testing/soaks-and-long-sessions.md).

## Startup memory

### What is held, and how it is counted

At start-up with no pets the page's `performance.memory.usedJSHeapSize` (main runtime) read about 1.8 GB, against
about 115 MB in the worker runtime's Application worker. The difference is the measurement: Chrome counts
ArrayBuffer backing stores in `usedJSHeapSize`, while the worker figure was CDP
`Runtime.getHeapUsage().usedSize`, which leaves them out. Both runtimes hold the same data: about 115–160 MB of JS
heap and about 1.7 GB of backing stores (`backingStorageSize`). Live buffers tracked by allocation site
(before the reductions below):

- the start-up files packet three times over: the payload's restored bytes (274 MB, `native-application-loader.js`
  restore), the runtime filesystem's private copy (277 MB) and a second private copy in the CRT read platform
  (277 MB);
- the other resource packets (about 275 MB), textures, surfaces and filmstrips (about 45 MB), and the native heap
  (49 MB of allocations).

### Each mounted file is held once

The CRT read platform (`browser-readonly-file-platform.js`) reads the runtime filesystem's own copy (`owned`), so
each mounted file is held once by the filesystem. Backing stores at start-up fell from 1.70 GB to 1.40 GB and the
main runtime's `usedJSHeapSize` from 1.81 GB to 1.51 GB. Reads are unchanged: neither side ever writes those bytes.

### The start-up payload is released

The transported payload could remain reachable through the shared closure context of
`createBrowserNativeApplication` after providers and the filesystem had acquired their own data (274 MB for the
files packet alone). The Application clears only its local `payload` binding after the final cursor-load await: all
98 cursor images have decoded by then. It does not mutate the caller's object, transfer its buffers, or clear
retained branches such as commands, fonts, verified resource providers and cursor resources and URLs. Mutable file
storage is not shared.

**Measured.** An isolated worker pair, without and with the release, with no adopted pets, paused
through Debug Options and explicitly collected the exact worker realm. Without the release a WeakRef to the payload
remained reachable; with it the WeakRef was collected. Post-collection `backingStorageSize` was 1,405,668,802
against 803,471,183 bytes, a difference of 602,197,619 bytes (about 574.3 MiB). The transport's approximately
635.7 MB of metadata-counted bytes supports the scale, not an exact attribution of that difference. This is
retention evidence, not matched gameplay or a timing result. Both runs had no errors, unchanged source hashes and
no native owner at Close.

**Verified.** The maintained observer-only regression confirms collection in both runtimes: post-collection backing
storage was 803,661,987 bytes in main and 802,665,035 in worker, with no errors and a clean native Close
([start-up payload collection](../testing/startup-and-loading.md#startup-payload-collection)). With the release:

- all four conditions of main and worker with WebAssembly on and off pass 20 updates and 21 observations each,
  with no owner at Close and unchanged source hashes; all six within-run comparisons and all four comparisons
  with the tree before the release match the declared state, frame and random-number fingerprints and readiness
  (fingerprint comparisons, not full byte dumps);
- the worker persistence check completes 107 live updates with a male cat, the public Save and a fresh-page reload
  of the exact committed PET bytes (59,299 bytes), which the native reader and an independent editor check accept;
- public worker travel passes: the male cat moves from the Family Room to the Kitchen, stays in the current area
  for 60 updates with all ten expected Kitchen objects hosted, then returns to the Family Room, with no host, toy
  or hold forcing.

The persistence and travel checks dispose browser contexts and do not test the native Close without owners; the
separate main-runtime two-pet soak does. These bounded results do not establish complete-game or long-session
behaviour, and the explicit-collection checks are separate from the long-session observations below.

### Original resources share the filesystem's snapshots

**ENV resources.** Original ENV resource sources share verified ranges of the filesystem's private immutable module
snapshots after the existing start-up set-up. Full module and resource validation and exact byte comparisons
precede a staged, synchronously rechecked commit. Converted, port and deferred resources are excluded; foreign
injected filesystems skip the sharing. Canonical handles and existing leases are unchanged, and new leases still
copy. Filesystem writes replace snapshots; caller buffers, returned file copies and mutable leases cannot alter the
shared private sources.

The Node component census releases 612 former buffers totalling 175,045,568 bytes (about 166.9 MiB). The
maintained production-page WeakRef regression confirms that all 612 unique former ArrayBuffers are collected
before Close in both main and worker, with explicit collection in the correct realm, no errors, unchanged hashes
and no native owner at Close. This proves reclamation of those buffers, not a matched whole-browser
reduction: the real-time pair that was to show one compared worlds with different actor counts (394 at tick 25
against 390 at tick 24), so its difference of roughly 178 MB in backing stores is descriptive only.

All four conditions of main and worker with WebAssembly on and off preserve the declared fingerprints against the
tree before the sharing, in all six within-run and all four before-and-after comparisons. Both runtimes also pass
107 real-clock world updates, the public Save, independent Editor validation and an exact fresh-page PET reload.
Those public checks close browser contexts only; the separate collection and functional tests verify the native
Close. No frame-rate or long-session statement follows.

**Fixed published TOY and CLO modules.** The same transaction accepts pinned TOY and CLO modules whose container,
size and SHA-256 match the fixed inventories. Custom and dynamic clothing, public breed-module bytes, loose bitmaps
and converted, restored, port and deferred rows remain excluded. Private immutable snapshots, original validation
and copied leases keep their isolation; the start-up integration still follows the release of the payload without
retaining it.

The production-page collection check observes 4,216 unique former buffers (243,418,489 bytes) fully collected
before Close in each runtime:

| Group | Buffers | Bytes |
| --- | --- | --- |
| ENV | 612 | 175,045,568 |
| TOY | 1,976 | 61,029,655 |
| CLO | 1,628 | 7,343,266 |

TOY and CLO add about 65.2 MiB to the 166.9 MiB of ENV. Both runs have unchanged hashes, no errors and no owner at
Close. The maintained collection test keeps `environment_collection` in its file name and checks each group
independently. These are reclaimed allocations, not a matched total-heap or frame-rate improvement.

Four-mode fingerprints match internally (six comparisons) and against the tree with ENV sharing only (four
comparisons). The worker's public dressing check passes the bindings, masks and textures of GraySweaterFlat and
SphinxHatArabHostMore, Save and relaunch persistence, removal, shelf deletion, floor clean-up and a Close without
owners, with unchanged source and fixture hashes. Counts, artifacts and the bounded coverage are in
[ENV snapshot sharing validation](../testing/startup-and-loading.md#original-env-resource-snapshot-sharing);
long-session behaviour with the sharing has not been measured.

## Memory over long sessions

Long runs of ordinary updates with no input found no unbounded leak.
The live JS heap after full collections grows quickly at first and then more slowly; the native heap levels off.

- **Production page (worker, Family Room, the saved test cat pair, 41 min).** The worker heap went 160 → 181 MB in
  the first 1,487 updates, 205 MB by 8,445 and 222 MB by 14,285. When one cat left, it fell to 161 MB and then grew
  to 167 MB by 28,662 updates. Native allocations level off after about 10 minutes (about 15,800 heap and 280
  global blocks, 55 MB). The page heap stays at about 3.5 MB.
- **Node, Family Room, the saved test male cat, 10,000 updates.** The live heap grew 58 MB over the first 1,000
  updates, then 2 to 13 MB per 1,000 after that. Native allocations stay at about 7,600 blocks and 40 MB.
- **Worker, two pets idle in the Family Room, 7,000 updates.** The retained JS heap after a forced collection rose
  from 188 MB to 225 MB, by smaller steps as it went (9, 8, 6, 4, 6, 4 MB per 1,200 updates), while the native
  heap stayed level (about 20,000 allocations). The growth had not levelled off by the end of the run.

**Where the growth went.** Before the group cache deferred table creation, heap snapshot diffs
attributed 74 to 90% of the growth to raw-frame views. A sampling profile of 5,000 updates of the
two-pet run also put most of the retained heap there. Each view cost about 9 KB in Edge. The cat
BHD has 493 animations and 16,040 frames, so the old ceiling was about 150 MB of views per pet
for about 11 MB of native frame data. The views are freed with the pet. One cat leaving released
61 MB during measurement.

**Pointer tokens are never reused.** A session uses about 240 per update with two cats. At 20 Hz the 2³¹ synthetic
range would run out after about 124 hours of continuous play; the released-token bitset grows by about 2 MB per
hour. What the numbering means for exact changes is in
[pointer token numbering](native-records.md#pointer-token-numbering).

### Animation directory offsets

The [packed BHD directory](../../../web/petz/native-raw-frame-groups.js) contains a
little-endian DWORD per frame at byte offset 0xc66. The
[offset reader](../../../web/petz/native-raw-frame-storage.js) reads the unaligned
values from the locked bytes. Asking for the offset array still creates the
writable aliases. Replacement arrays and other frame hosts follow the ordinary
indexed path. Face and head modifications capture one table before the loop,
so replacing it midway affects the next operation.

For ten directories of 16,040 frames each, retained heap in Node fell from
36.6 to 2.2 MiB. In Edge with the same generated Family Room household,
the application worker's JavaScript heap after collection and before settling
went from 131.2 to 126.6–127.1 MiB with two pets and from 254.1 to
236.7–237.0 MiB with ten. These compare one original run with two runs
using direct reads. Directory setup occurs on first lock. This comparison
does not establish a steady tick rate improvement.

### Cached frame tables

The [group cache](../../../web/petz/native-raw-frame-groups.js) retains one view per visited frame
for pointer identity. Packed geometry and alignment need only the bytes. A cached view now builds
its points, rotations and trailing byte tables independently on first access. Each table keeps its
identity and reads and writes the original bytes. The standalone
[storage constructor](../../../web/petz/native-raw-frame-storage.js) still exposes all three as
own data properties. [Group tests](../../../tests/petz/native-raw-frame-groups.test.mjs) check
allocation and identity. [Seeded comparisons](../../../tests/petz/native-raw-frame-storage-fast.test.mjs)
cover aliasing, overlapping buffers, reflection and failures.

A Node comparison retained 1,600 frames with 67 balls and three size-change rows each. Each frame
had two packed coordinate reads and a header read. Every sixteenth also accessed all three tables.
Across two runs with opposite starting orders, four measured batches each, retained heap after
collection fell from about 18,300 to 4,370 bytes per frame. Thread CPU for each batch fell from
125–157 to 15–16 ms. These numbers describe this access pattern only. A consumer that reads every
table still pays for them. The long-session browser figures above predate this change.

### Shared element and record accessors

[Pointer arrays](../../../web/shared/native-runtime-memory.js), [stack storage](../../../web/petz/native-stack-storage.js) and [actor storage](../../../web/petz/native-actor-storage.js) reuse module-level property descriptors across instances instead of building per-element and per-actor getter and setter closures:

- `pointerWords` stores one access state object per array and reuses shared indexed descriptors, avoiding two closures and a descriptor allocation for every pointer slot across actor construction, stack state tables and sound mixers.
- `nativeStackStorage` and `nativeStackWords` share scalar and word-array descriptors and store the owning heap on the allocation's runtime attachment slot. Fixed-buffer interior `nativeStackWords` slices (such as `savedPositions`, wave playback and mixer word slices) read and write the base `DataView` directly while the owner is live and `memory.bytes` is unmodified, avoiding a registered four-byte `Uint8Array` and `DataView` allocation on each element access. `nativeStackWordsSpan` remains restricted to base allocations at offset zero.
- `createNativeActorStorage` and `nativeGlobalPetStateStorage` share precomputed descriptors for `stackReset` pointers, the 100 `capturedValues` aliases, the 40 `pettingModes` aliases, stack-slot execution aliases and global state fields.

[Component checks](../../../tests/petz/perf-memory-and-startup-lag.test.mjs) verify shared getter and setter identity, own-property attributes, `structuredClone` compatibility, zero view allocations during steady interior stack-word reads and writes, and fallback on replaced heap hooks, buffer detachment, resizable buffers and freed allocations. Matched browser heap and frame-rate changes have not been measured in isolation.

## Bugs

- [Compressed packets were missing from the transfer memory budget](bugs/port/compressed-packet-memory-budget.md)
