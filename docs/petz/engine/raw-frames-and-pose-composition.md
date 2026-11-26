# Raw frames and pose composition

[Documentation](../../README.md) | [Engine](README.md)

How the original program caches, modifies and sizes raw animation frames, composes added and head poses, keeps Cartesian caches, and how the port's live rendering connects to those caches.

## Native action and resource lifecycle

The default-off `useNativeResourceLifecycle` mode requires primary actions,
independently of sound and spatial playback. It closes the raw native
`actionDone` residency branch rather than replacing the older immutable
preview's observation-based behavior. With the mode disabled, reaching the
previously unsupported branch still fails explicitly.

The implementation separates four recovered contracts:

| Module | Native evidence | Responsibility |
| --- | --- | --- |
| [Frame-data resolution](../../../web/petz/native-frame-data.js) | `_GetRealData`, `0x451ef0` | Signed, wrapped frame extents and circular-list traversal; optional misses return null, required misses set the native decimal parameter and error `0x24`. |
| [Script storage](../../../web/petz/native-script-storage.js) | `0x4ca750`, `0x481fb0` and related vector helpers | Live pointer/count/capacity semantics, ordered allocation/free, word zeroing and forward eight-DWORD action-record copies, including packed signed shorts. |
| [Action residency](../../../web/petz/native-action-residency.js) | Completion branch `0x482a29`; unload `0x47d800` | Eligibility checks, delayed unloading, original-table restoration, downloaded-node deletion and frame-reference repair. |
| [Frame-data destruction](../../../web/petz/native-frame-data-destruction.js) | Wrapper `0x452bd0`; destructor `0x452bf0` | Cached-frame deletion and pointer clearing, memory/header cleanup, vtable changes, intrusive-list unlinking and conditional node free. |

Completion retains the existing prefix and final current-action clear. The
residency branch runs only when `flag3389 != 0` and `field32ec == 0`.
It selects the ordinary or special action record and reads its signed-short
`field1a`. A nonzero value, or a reference/current frame still belonging to the
downloaded node, prevents unloading. The first eligible completion marks
`flag3388`; a later eligible completion unloads only with `field2d64 == 0` and
the active stack cursor at or beyond its logical end.

Unloading resets downloaded word-vector lengths while retaining stale backing
cells, restores the original action table through the native storage helpers,
and clears the special-vector length. It destroys the captured Ballz
receiver's downloaded node and clears that receiver's `field17c`, then rereads
the current receiver for frame repair. An unresolved reference frame becomes
zero; an unresolved current frame becomes the repaired reference frame.
Callback failures preserve mutations already performed.

The [execution probe](../../../web/petz/tug-execution-probe.js) uses a single serializable
registry with stable string node keys. Private geometry views read this live
registry, including its changing next links; neither geometry nor raw-offset
acquisition uses a stale copied frame list. Node tombstones remain available
for diagnostics, but access through the live resolver rejects deleted keys.
Storage, cached-frame, memory, allocation and lock observations enforce
ownership, and malformed lifetime counters fail instead of producing invalid
totals. Direct `resolveFrameData`, `unloadScripts` and `resourceLifetimes`
operations make the same behavior independently inspectable.

Both combined resource presets fit the **65,536-character** input budget:
pickup is **60,475 characters**, swat **60,455**. They preserve the sound
preset's 24 frame results, sound handles and RNG consumption. Their completion
trace, represented as `[action, flag3388, unloaded]`, is:

```text
[0,1,false], [1,0,false], [0,1,false],
[1,0,false], [0,1,false], [2,1,true]
```

The final completion restores six original action records into capacity eight,
allocating **256 bytes** and freeing the old four-record buffer exactly once.
The two spare capacity records remain untouched. Downloaded word-vector
lengths become zero while backing cells remain `[41,42]` and `[51,52]`.

Destruction locks the downloaded cache, deletes and zeroes two cached-frame
pointers, unlocks and deletes both memory objects, frees both downloaded
allocations, unlinks the node and frees it. The retained root/base nodes form
a two-node ring; the downloaded tombstone self-links, has zeroed owned
pointers and ends with the base-link vtable `0x5a76ac`. Frame 8 still resolves
to the base node; downloaded frame 16 no longer resolves.

Final lifetime observations report **one freed storage buffer, one deleted
node, no live downloaded memory or cached frames, and zero outstanding memory
locks**. Five original storage buffers and two original frame-data allocations
remain intentionally resident; these are not leaked downloaded resources.

**Remaining boundaries:** low-level allocation and cache/memory virtual
destructors are explicit callback observations, not reconstructed allocators
or frame decompression. The higher-level cleanup order, pointer clears,
record copies, list mutations and frame repair execute in the native
projections. Native SEH member/base unwinding is not emulated: ordinary
callback exceptions expose partial state without invented cleanup. This is
not a complete live scene engine, and the older immutable preview is unchanged.
The future sound-channel menu remains deferred and must stay inside the game
container.

Tests cover both resource presets, completion order, restored action records, linked-node cleanup, input
immutability and budget, invalid observations and recovery; native byte pins bind the routines to the original
executable.

## Native raw-frame cache lifecycle

The default-off `useNativeRawFrameCache` mode requires resource lifecycle.
It replaces the remaining raw-frame acquisition/release observations in the
combined probe with two native projections:

| Module | Verified native code | Responsibility |
| --- | --- | --- |
| [Raw-frame acquisition](../../../web/petz/native-raw-frame-cache.js) | `GetRawFramePtr`, `0x451f80..0x452572` | Live resource-ring lookup, warm group locks, cold allocation/load, header validation, typed native error handling and indexed frame-pointer resolution. |
| [Release and cache groups](../../../web/petz/native-raw-frame-release.js) | `ReleaseRawFramePtr`, `0x452580`; maintenance in acquisition; group Attach/Detach/free at `0x4517b0`, `0x451790`, `0x4518e0` | Ordered header/group unlocks, actual embedded-link mutations, native cache-usage accounting and eviction selection. |

The same registry serves queue sequence-to-end/start flags, geometry's
`9998` heading-load path, spatial raw-frame offsets and downloaded-frame
destruction. There is no separate raw-frame or heading fallback in the new
presets. Group data pointers remain live identities, not copied poses.
The older default-off modes retain their existing behavior.

Each node's `field138` selects a group from the locked header's `field496`
array; `fieldc66` supplies the frame's byte offset within that group's locked
data. Native memory `fieldc` is the sole lock-count backing in this mode.
Acquisition releases the header but retains the group lock. Release performs
a fresh live ring traversal and header lookup, unlocks the selected group,
then rereads and unlocks the header memory. Two frames in the same group
therefore hold two locks until their respective releases.

A warm group uses `XLock(true,false)`. A cold group loads the original
`field14 + field118 + groupIndex + ".bdt"` path with `"rb", 2, true`, then
locks and validates its data: signed declared size against memory size,
version **15**, and the native **78-byte** signature comparison. Native
raw-data modification remains a reached backend callback, supplying explicit
heading writes before subsequent geometry reads.

Cache maintenance moves the acquired group through its actual intrusive
links. Attachment and virtual free update the manager's byte usage in the
native code, not in supplied observations. Eviction walks the older groups,
skips locked groups, and stops at the current group or manager sentinel.
It does not manufacture an eviction to force a budget while all eligible
groups are protected. The underlying memory-free callback supplies only
the actual data/size result. An emptied group can remain linked and be
loaded again.

Native failures are distinguished from malformed observations:

| Failure | Result |
| --- | --- |
| Frame absent from the ring | Native error `0x24` with the decimal frame parameter. |
| Null post-load group lock | Native error `6`, outside the load catch. |
| Invalid size/signature or version | Native `9` or `10`; validation catch unlocks the group, rereads/deletes the cached group, clears the slot, unlocks the header and rethrows. |
| Typed load error `6` or `14` | Native load catch preserves the live error code in `lastBdtLoadErrorCode`, records the generation base and remaps to `7`. |
| Ordinary observation/callback error | Propagates unchanged, without invented native cleanup. |

Only `NativeRawFrameCacheError` enters the recovered native catches. The
loader must publish the native error globals before throwing; exception
payloads are not substituted for the live global reads.

Both combined presets retain **24 frame results**, sound handles and shared
RNG consumption from the resource-lifecycle presets. Pickup uses **62,897
characters**, swat **62,877**, within the **65,536-character** input limit.
They demonstrate a
downloaded-frame acquire/release before automatic destruction, one cold base
group allocation/load, repeated warm accesses and one stale-group eviction.
The manager starts at **640 bytes**, reaches **1152** on attachment, and
returns to its **1024-byte budget** through native subtraction before the
underlying free callback. Root/base frame buffers remain resident, the stale
buffer is empty, downloaded cache slots are zero, and final header/group
lock counts are all zero. The remaining original memory objects and four
original heading/index allocations are intentionally retained.

**Boundaries:** file contents, group construction, raw-data modification and
underlying memory allocation/free are explicit observations, not archive
decompression or a full native memory manager. Allocation callbacks own
constructor unwinding. Native diagnostic side effects are not reconstructed;
allocation errors `6/14` before filename initialization remain explicitly
unsupported after the verified prefix, rather than inventing uninitialized
native stack contents. Cartesian pose generation, rendering and physics
remain outside this inspection mode.

Tests cover the acquisition and error paths, release and group accounting, and the integration of both presets
with cache accounting, releases, downloaded cleanup, input budgets and immutability, errors and recovery
(`native-raw-frame-cache.test.js`, `native-raw-frame-release.test.js`, `native-raw-frame-groups.test.mjs`); native
byte pins bind the routines to the original executable.

## Native raw-frame modification and packed data

The default-off `useNativeRawFrameModification` mode requires the raw-frame
cache. Its cold-load callback runs the actual implemented modification stages,
rather than applying supplied heading writes or copying the older immutable
preview's transformed geometry.

| Implementation | Native evidence | Scope |
| --- | --- | --- |
| [Stage dispatch](../../../web/petz/native-raw-frame-modification.js) | `0x450b30`, `0x45ba30`, `0x4606c0` | Generic/cat/dog selection, ordered conditional anatomy stages, Move and Project, with fresh parameter-base reads after callbacks. |
| [Move and Project](../../../web/petz/native-raw-ball-modifiers.js) | `0x450e70`, `0x450cc0` | In-place frame-point mutation, live rule tables, reference-ball rotation, signed integer projection and ordered group locks. |
| [Species alignment](../../../web/petz/native-raw-frame-alignment.js) | Cat `0x45bb40`; dog `0x4607d0` | Frame headings derived from actual raw skeleton points, native rounding, wrapped squared-distance threshold and sentinel writes. |
| [Packed frame decoder](../../../web/petz/raw-frame-data.js) | Fixed BDT/BallFrame layout, cross-checked with the existing Python reader and installed resources | Signed header words, unsigned flags, signed point coordinates/rotation bytes and uninterpreted final point bytes. |

The dispatcher reads definitions through `node.fieldc.field184`. Null
definitions and unknown native types return without touching unused stage
arguments. Generic type zero runs positive-count Move and Project tables.
Cat/dog dispatch always updates alignment first, then conditionally calls
body, legs, face, head, ears and feet stages, followed by Move and Project.
Zero is neutral for extensions, 100 for enlargement/ear percentages. The leg
call retains the first front-leg value but rereads the back-leg value after
the zero-front test, matching the native registers.

Both generic kernels retain the already-resident header pointer, use signed
16-bit cumulative group ends at `fieldae`, lock the selected group, and walk
`fieldc66` frame offsets. They reread the live group slot before unlocking.
Move rotates each signed 32-bit displacement with its reference point's raw
rotation bytes through the verified shared rotation primitive, then stores
signed-short coordinates in place. Project uses live anchor/target coordinates,
wrapped 32-bit multiplication, division by 100 with truncation toward zero,
and signed-short stores. Sequential rules and aliased point identities retain
their native effects; these are not whole-frame map/copy operations.

Cat alignment uses points **3 and 36**, dog alignment **49 and 54**. The
heading is rounded away from zero at half ties in a **256-unit turn**.
The squared X/Z distance uses signed 32-bit wrapping; values below **500**
produce **9999**, including the native overwrite after an angle was written.
Coincident points also produce 9999. Tests cover native integer overflow and
the exact threshold, while JavaScript `atan2` is not claimed to reproduce
every x87 extended-precision boundary.

Packed loads provide base64 `encoded` data, `ballCount` and `frameOffsets`
instead of a prepared header. The decoder reads the group header without
prematurely rejecting its version, signature or declared length: those checks
still run in the native cache with its typed errors and cleanup. Fixed frames
are decoded only when a modifier or pointer consumer reaches their offset.
The decoded mutable record is cached by byte offset, so later raw offsets and
sequence flags see the same modified frame rather than a fresh decode.

Each fixed frame retains all **14 header bytes** and **10 bytes per point**:
six signed-short header fields, unsigned flags, three signed-short coordinates,
three signed rotation bytes and one uninterpreted byte. Variable frame-size
trailers are not interpreted by this decoder. Frame requests are bounded to
1..256 balls and indexed offsets. Packed data is limited to **16 MiB decoded**,
not merely an approximate base64 length; tests distinguish exactly 16 MiB
from two excess decoded bytes.

The read-only `/api/raw-frames/{breed}?animation={index}` endpoint exposes the
original species BDT bytes as base64 together with BHD offsets, ball count,
SHA256 and container/resource provenance. Only catalog breed IDs and the
animation query are accepted. It reuses the existing Python animation
validation and retains the frame/16 MiB inspection bounds; it neither loads
the original DLL as executable code nor writes a game resource.

Original cat and dog animation-zero checks cover **38 frames and 2,546
points**. Browser-decoded points and rotations match the independent Python
texture-model response; native generated headings match its heading list.
The native dispatcher then applies nonzero Move and Project rules to the
decoded frames, with coordinate-by-coordinate results checked and all locks
balanced. Hashes of the source bytes remain unchanged after mutation.

Combined pickup/swat presets use **63,279 / 63,259 characters**, under the
65,536-character UI limit. Their eight-frame, two-ball packed fixture has a
**372-byte** BDT with zero-count size trailers. The first point changes from
`[34,11,32]` through Move `[44,11,27]` to Project `[66,16,40]`.
With the existing heading difference, the final cross-node raw offset is
`{x:-42,y:-7,z:11}`. The cache manager goes from **640** to **1012** bytes,
then evicts the stale 128-byte buffer and reaches its **884-byte** budget.
Warm reads do not apply the modifiers again. All **24 frame IDs/completion
masks**, sound handles and RNG consumption remain unchanged; raw-coordinate/
offset changes are deliberate and gated by the new mode.

The [species anatomy integration](#native-raw-frame-species-anatomy) below
supplies the body, leg, face, head, ear and feet callbacks with live kernels.
Their older immutable rendering previews are not silently used as native
substitutes. Native BHD/archive loading, low-level memory/file
operations, Cartesian pose generation, full rendering and physics remain
separate work. No sound-channel menu is added; it stays deferred and must be
contained inside the future game UI.

Tests cover the dispatcher, Move and Project, alignment, the packed decoder and their integration
(`native-raw-frame-modification.test.js`, `native-raw-frame-alignment.test.js`, `raw-frame-data.test.js`): the
combined modifier presets, native stage order, modified coordinates, cache accounting, balanced locks, input
immutability and budgets, errors and recovery.

## Native raw-frame species anatomy

All twelve cat/dog raw-coordinate anatomy kernels run through the
existing default-off `useNativeRawFrameModification` mode. No additional mode
or observed transformation output is required.

| Implementation | Cat entry points | Dog entry points |
| --- | --- | --- |
| [Body and legs](../../../web/petz/native-raw-body-legs.js) | Body `0x45d8c0`; legs `0x45cab0` | Body `0x4625f0`; legs `0x4617b0` |
| [Face and head](../../../web/petz/native-raw-face-head.js) | Face `0x45dc00`; head `0x45ded0` | Face `0x462920`; head `0x462ba0` |
| [Ears and feet](../../../web/petz/native-raw-ears-feet.js) | Ears `0x45e070`; feet `0x45e200` | Ears `0x462d40`; feet `0x462fe0` |

The modules expose `createNativeRawBodyLegs`, `createNativeRawFaceHead` and
`createNativeRawEarsFeet`, each with the two corresponding methods. Methods
take `(nodeKey, group, species, amount)`; legs take separate front/back values.
They use the same synchronous, actor-first raw-frame world as Move/Project:
`getRawFrameNode`, `getRawModificationHeader`, `lockRawFrameMemory`,
`getRawFramePointer` and `unlockRawFrameMemory`. Group boundaries, offsets,
pointer identities and locks remain live; no immutable whole-frame copy is
used in production. Ordinary observation failures preserve reached stores
and held locks instead of inventing cleanup.

Additional head observations are `node.field150` and
`node.fieldc.field184.field74`: a per-ball array of signed body-area IDs,
not booleans or bitflags. The original 21-record table marks areas
**8, 11, 12, 14, 15, 16, 17, 18 and 20** as head areas. A reached area outside
0..20 is unsupported and fails explicitly. Head iteration rereads the base
ball count and live area mapping; the fixed pivot is **24 for cats**, **52
for dogs**. Effective head percentage subtracts captured `field118f0`;
effective feet percentage subtracts captured `field118f8`, both with signed
32-bit wrapping. These fields are required only when their kernels reach
them. Caller guards use the original percentage, not percentage minus balance.

Face extension preserves both native writes to ball **65**. Head, ears and
feet projections use widened signed-short differences, wrapped signed
32-bit products, division truncated toward zero and signed-short stores.
Dog ear tips see the already-modified roots. Feet retain the inline first
five projection pairs and seven helper calls, including native target/anchor
read order. Rotation bytes, frame flags and other decoded fields remain
unchanged. Raw coordinate modification does **not** modify BHD ball sizes.

Body extension uses the wrapped-short direction **cat 6 minus 3**, **dog 50
minus 49**, a truncated Euclidean length, wrapped multiplication by the
negative extension, and truncating division. Sequential point additions
preserve short storage; the belly receives half the displacement. Legs run
hind before front, capture three segment vectors per chain, extend the first
by `amount / 5` and the others by the full amount, then reconstruct them in
order. Endpoint-midpoint displacement translates the associated regions;
utility ball 65 moves twice and the belly receives an averaged displacement.
Zero-length vectors bypass division. Direct zero-amount kernel calls still
perform reached stores; the outer dispatcher supplies its own neutral guards.

Cold acquisition records alignment, body, legs, face, head, ears, feet,
Move and Project, followed by the enclosing `modifyRawBallzData` completion.
Warm acquisition does not run these stages again. Queue flags, spatial
offsets and playback all read the same cached records.

`createTugRawAnatomySample` and the contained inspector buttons provide a cat
pickup and dog swat example; the factory also supports either species with
either plan. Each packs **eight 67-ball frames** into a **5,572-byte BDT**.
The synthetic head map uses area 8 on every third ball and area 0 otherwise;
it is an explicit test input, not a reconstructed breed's area assignment.
The larger payload still fits the actual **65,536-character** input limit:
pickup is **61,758 characters**, swat **61,738**. Only informational command
descriptor fields are omitted; all 100 `argument_count` values remain in
native ordinal order. The original two-ball modifier presets are unchanged.

| Result | Cat | Dog |
| --- | --- | --- |
| First point after all stages | `[-57,-70,-89]` | `[-54,-64,-91]` |
| All eight generated headings | `-5` | `-62` |
| Final frame 7-to-8 raw offset | `{x:117,y:79,z:96}` | `{x:110,y:73,z:-37}` |

Cache usage rises from **640** to **6,212** bytes on attach and reaches the
**6,084-byte** budget after evicting the old 128-byte group. All locks balance.
The **24 frame IDs/completion masks**, sound handles and RNG consumption
remain equal to the preceding combined presets.

Integration tests additionally decode all **21 cat and 17 dog frames**
(**2,546 points**) from installed animation zero. All anatomy stages are
non-neutral, head/feet balances are nonzero, and Move/Project run afterwards.
Every resulting coordinate matches the separately implemented
`prepareBodyModel` reference. This reference is used only by tests; production
does not call it. The tests preserve source-byte SHA256, rotations, flags and
other decoded fields and confirm balanced locks. This establishes agreement
on those original inputs, not universal x87/JavaScript floating-point identity.

The [base-size integration](#native-base-sizes-and-packed-frame-directories)
below supplies first-time BHD size adjustment and packed directory observations.
**Remaining boundaries:** native BHD/archive loading, low-level allocators/file
operations, Cartesian pose generation, full rendering
and physics remain separate work. Pause/resume and 1x/2x/3x simulation controls
are tracked for future implementation. The sound-channel menu remains deferred;
both sets of controls must stay inside the game container.

Tests cover body and leg, face and head, ear and feet rules and their integration
(`native-species-pose-mods.test.js`): both anatomy presets with exact coordinates, headings and offsets, ten-stage
traces, cache accounting, balanced locks, input budgets and immutability, errors and recovery. Original-byte checks
bind the routines to the executable.

## Native base sizes and packed frame directories

The default-off `useNativeBaseBallSizes` mode requires `useNativeRawFrameCache`.
It connects three independently tested components:

| Component | Contract |
| --- | --- |
| [Native base-size initializer](../../../web/petz/native-base-ball-sizes.js) | `createNativeBaseBallSizes(actor, world).initialize(nodeKey)` projects `XBallzDataBase::FirstTimeBallMods`, `0x450bb0..0x450cb9` (265 bytes). |
| [Packed BHD directory decoder](../../../web/petz/raw-frame-directory.js) | `decodeRawFrameDirectory(bytes)` returns version, ball count, unsigned size words, cumulative group ends, grouped/flat offsets, frame count and preserved prefix metadata. |
| [Packed frame-size decoder](../../../web/petz/raw-frame-size-data.js) | `decodeRawFrameSizeChanges(bytes, offset, end, ballCount)` returns ordered `{ball, delta}` rows for one frame's exact byte interval. |

`FirstTimeBallMods` has a receiver-local `field184` null/zero gate but reads
effective parameters through `receiver.fieldc.field184`. These are deliberately
separate observations. It reads balance before percentage and uses the
**sum**, unlike the **difference** used by coordinate enlargement:
head `field118ec + field118f0`, feet `field118f4 + field118f8`. Sums/products
wrap as signed 32-bit integers; division by 100 truncates toward zero and
stores **signed 32-bit sizes**, not short coordinates. Head membership uses
the original body-area table; feet select areas **4, 5, 6 and 7**. Counts and
area mappings stay live. A sum of 100 skips its pass.

The kernel intentionally has no invented once-only guard: explicit repeated
calls compound sizes. The adapter schedules it after a fresh directory
import, which restores the source sizes first. Warm BDT acquisition does not
run it again. The native size import at `0x453f50` is **MOVSX**, not MOVZX:
the BHD decoder preserves `65535` as an unsigned file word, while the adapter
imports it as `-1`. Tests also cover `32768 -> -32768` and enlargement beyond
the signed-short range; source metadata stays unchanged.

The BHD decoder follows the existing Python directory format: version 15,
1..256 balls, size words at byte 38, 1..4096 groups, monotonic cumulative
unsigned-short ends (including empty groups), and unsigned 32-bit offsets
at the declared frame-table position. Sliced `Uint8Array` views are supported.
It does not invent meaning for unknown prefix/gap/trailing bytes or enforce
a guessed relationship between preserved `prefixWord12` and total frames.
It is a structural reader, **not the native BHD loader**.

`GET /api/raw-frame-directory/{breed}` serves read-only original BHD bytes,
SHA256, species, ball/group/frame counts and container/resource provenance.
Only catalog breed IDs are accepted; no query parameters are supported.
The endpoint and inspector bound BHD transport to **1 MiB**, including an
exact decoded-byte check where base64 character limits alone admit two extra
bytes. Unknown breeds return 404, query errors 400 and invalid assets 422.

`loadRawFrameDirectory` consumes
`runtimeInputs.baseBallSizes.directories[nodeKey].encoded`. Its explicit
adapter requires an unlocked header with no cached groups, an unchanged
registered frame range and matching live index/heading allocations. It
supports the current 14-byte fixed frame header, at most 500 cache groups
and signed-short cumulative frame ends. It populates `fieldae`, `fieldc66`
and empty `field496` slots, updates group indices without replacing their
tracked allocation, invalidates headings to 9999, imports signed base sizes
into the base prefix of `field188`, preserving existing added-ball diameters,
then invokes the native initializer. It does not perform
native allocation, file loading or resource decompression.

In this mode, reached packed BDT frames also decode the trailer after
`14 + ballCount * 10` bytes. A signed-short row count is followed by signed
ball/delta pairs. Targets must be base balls; negative deltas, row ordering
and duplicate targets are preserved. Counts and exact frame termination are
validated, and packed offsets must increase to establish unambiguous ends.
`frame.sizeChanges` is published with the cached frame only after successful
decoding. Applying these records to frame radii requires the separate
`useNativeFrameSizing` mode described below.

The focused cat/dog BHD-size presets use **63,927 / 63,932 characters**, below
65,536. A **3,206-byte BHD** describes eight 67-ball frames in a
**5,668-byte BDT**. All three trailer rows `0:-3, 1:7, 0:2` survive on every
frame. Source sizes start at `[40,41,42,43,44,45,46,47,48]`; native results
are `[48,47,42,51,50,45,55,54,48]`. Cache usage reaches **6,180 bytes** after
stale-group eviction, and all locks balance. These presets focus on import
and cold/warm reads rather than replaying a complete pickup/swat plan.
Separate integration tests prepend the same import to the complete anatomy
plans and preserve all 24 frame IDs/completion masks, sound handles, RNG,
downloaded cleanup and resource lifetimes.

Original-data checks cover **938 groups / 29,497 frame offsets** across the
cat/dog BHD files, **134 base sizes**, and **53 size-change records** across
animation zero's **38 frames**. Native sizes match calculations from independent
Python metadata, and decoded trailers match Python's parsed rows; original
SHA256 values are preserved.
Per-frame application is covered in the following section. Native loader orchestration, full Cartesian pose generation,
rendering and physics remain separate work.

Tests cover the native initializer, the BHD decoder, the trailer decoder and their integration
(`native-initial-frame-sizing.test.js`, `raw-frame-directory.test.js`, `raw-frame-size-data.test.js`): the input
budget, imported sizes, ordered trailer records, balanced locks, errors and recovery.

## Native live frame sizing

The optional `useNativeFrameSizing` mode requires `useNativeBaseBallSizes`
and connects three live native projections:

| Projection | Native evidence | Module |
| --- | --- | --- |
| Fatness offsets | `XBallz::SetFatness`, `0x456f30` | `web/petz/native-fatness-offsets.js` |
| Initial coordinates and radii | `GetCartesianCoordinates`, `[0x456a8f,0x456c58)` | `web/petz/native-initial-frame-sizing.js` |
| Dynamic radii | `DoDynamicBallSizeMods`, `0x457010` | `web/petz/native-dynamic-ball-sizes.js` |

The initial pass is an explicitly bounded section, **not the entire
Cartesian-coordinate routine**. Complete function/range hashes and selected
instruction pins bind these projections to the original executable.

`SetFatness` copies the breed's base offsets and applies thin/fat amplitudes
around neutral 50. It preserves signed 32-bit wrapping and truncating
division rather than inventing a 0..100 clamp. An unchanged requested value
returns early unless forced; neutral fatness does not read either amplitude
table. Counts, source captures, live parameter reads, aliases and reached
partial writes follow the native order.

The initial pass scales signed-short points on each axis, applies auxiliary
then primary rotations, and initializes signed-short radii from the working
diameter, fatness offset, radius scale and DrawSmallBalls flag. Inactive
added points receive X/Y `0x5000` and radius zero, but retain the **native
stale local Z**, not a fabricated zero. A directly invoked pass with leading
inactivity requires an explicit incoming `initialScratchZ` observation.
The packed-data presets always start with active base points.

Dynamic sizing applies these stages in native order:

1. Frame changes replace radii from diameter + fatness offset + delta.
   Repeated targets are last-wins, not accumulated.
2. The two eye offsets are added using their native signed-short values.
3. Added-ball size references read the current referenced radius **before
   clamp** and add their own diameter as a full radius offset. This stage
   ignores added activity flags and the added ball's own fatness offset.
4. Only the captured base-plus-active-added prefix is clamped to 0..64.

A negative change count or a count larger than the base-ball count skips
the **entire** dynamic routine, including eyes, references and clamp.
The strict packed decoder rejects malformed counts; direct native-kernel
tests cover these early exits and retained values.

The inspector operation is
`{op:"sizeRawFrame",frame:8,fatness:25,force:false}`. It uses the shared data,
resource and raw-cache registries, not an independent animation cache.
`runtimeInputs.frameSizing[nodeKey]` supplies the explicit ball state and
previously composed added points/rotations. The adapter applies fatness,
acquires the raw frame, copies its geometry into a separate per-node output
frame, runs initial and dynamic sizing, releases the raw lock, and snapshots
points, rotations, radii and offsets in `result.frameSizing.frames`.
Warm sizing never compounds coordinate transforms into cached raw data.
The native kernels retain lazy reads and partial mutations; observation
errors are reported explicitly instead of converted to successful output.

Contained cat-pickup/dog-swat buttons use **65,172 / 65,177 characters**,
below the unchanged 65,536-character input limit. Their two unchanged-fatness
evaluations agree exactly. Fatness 25 produces first radii `[25,24]` and
added-reference radii `[29,34]`; fatness 75 produces `[29,29]` and `[33,39]`.
The active addition transforms to `[12,17,45]`; the inactive one becomes
`[20480,20480,45]`, while its reference stage still assigns a radius.
BHD reloads retain the added-diameter tail `[4,10]`, all raw-cache locks
balance, and cached points/rotations match the base-size-only pipeline.

Tests cover fatness, initial sizing, dynamic sizing and their integration (`native-fatness-offsets.test.js`,
`native-initial-frame-sizing.test.js`). Original-data integration compares every radius against the independent
preview at fatness **0,25,50,75,100** across **38 cat/dog frames**: **190 frame evaluations / 12,730 ball radii**,
with coordinate, rotation and source-data preservation checks alongside them. Native kernel tests additionally cover
integer boundaries, aliases, lazy reads, exact store order and partial errors; dynamic arithmetic includes 192
independent BigInt-oracle pipelines. Both sizing presets are checked at 390px and 1280px, including their input
budgets, repeated output, inactive coordinates, reference radii, locks, errors and recovery.

The remaining boundary includes the native file loader, earlier Cartesian
raw/added composition and pose preparation, later bounds/rendering, and
physics. The current added geometry and ball state are explicit observations,
not claims of a completed live pose or rendering pipeline.

## Native added and head pose composition

`useNativeFramePose` requires `useNativeFrameSizing`. The new
`web/petz/native-frame-pose.js` projects the added/projection/head/tilt section
of `GetCartesianCoordinates`, **after species modifications and before
initial sizing**, `[0x4566d4,0x456a8f)`. It reuses the existing verified
rotation primitives instead of creating another trigonometry implementation.
Native tests pin this 955-byte region and the complete `DoHeadRotation`
`[0x456170,0x456291)` and `CalcAfterTilt` `[0x4562a0,0x456420)` helpers.

The live pipeline:

1. Active added balls copy their parent's complete 10-byte record, including
   signed rotation bytes and the uninterpreted trailing byte. Cached signed
   offsets rotate using the parent's raw orientation. Earlier added parents
   can feed later children. Inactive slots get XYZ `0x5000` in native Z/Y/X
   store order, retaining previous rotation and trailing bytes.
2. Projection rows run only when an endpoint is added; base-only rows
   belong to the earlier raw pass. Products wrap signed 32-bit, divide by
   100 with truncation and store signed shorts. Activity does not gate this
   projection pass.
3. Own body-area membership and live activity select head points.
   Head transforms use XY, YZ, then XZ around the live neck pivot; this differs
   from raw orientation order. Position changes do not rewrite rotation bytes.
4. Unless explicitly forced, tilt comes from the captured native base,
   actor yaw and the **original raw** reference rotation, not the composed
   output. A zero base skips reference lookup.
5. Existing initial scaling/rotations and dynamic sizing consume the result.

`field544` pointer rereads, captured destinations, live loop limits and
partial writes are retained. Tests specifically replace the output header
during offset, projection and head evaluation, mutate the pivot during angle
reads, and exercise negative/extreme projection percentages and signed
coordinate/offset boundaries.

The adapter uses `runtimeInputs.frameSizing[nodeKey].addedCapacity` rather
than supplied added positions/rotations. It initializes scratch storage,
copies base records from the shared raw cache on each evaluation and retains
added scratch slots between calls. This initialization is an **adapter
choice, not recovered native allocation behavior**. Definitions, cached
offsets/activity and BallState remain explicit inputs.

The contained cat/dog presets fit the existing **65,536-character** limit,
including repeated warm evaluation and a subsequent fatness change.
The two changed-fatness calls omit the unused force observation; the repeated
same-fatness call retains it. Their first output points are
`[-139,-56,-74]` / `[-139,-52,-83]`, and automatic tilt is 4.
Radii match the sizing-only presets, locks balance, and cached raw frames
remain identical. UI checks cover both new and legacy presets, errors,
recovery, input preservation, storage isolation and 390px/1280px layouts.

Original-data comparisons (`native-live-added-pose.test.js`) use 21 cat frames with 27 added definitions and 17 dog
frames with 17 definitions, at three explicit head profiles: **114 frame evaluations / 10,206 point comparisons**,
plus rotation, trailing-byte and source-hash checks. These use explicit fully active attachment snapshots and source
offsets; they do not claim native group-cache initialization or default in-game visibility.

The following integration composes species extensions, raw composition,
cache ownership and bounds. Autonomous playroom behavior/rendering remains
a separate integration boundary.

## Native Cartesian cache and composition

`useNativeCartesianPose: true` requires `useNativeFramePose: true`. The
`cartesianFrame` operation takes an explicit receiver node and named state.
Contained cat/dog presets run cold/warm base states, blend, difference,
combined difference/blend, a changed leg state, and an evicted base state.
The resulting slot sequence is **0, 0, 1, 2, 3, 0, 1**, with only the second
request a cache hit. Six geometry evaluations serve seven requests.

| Native surface | Address/range | Mutable projection |
| --- | --- | --- |
| Species dispatch | `0x450fd0..0x45102d` | `web/petz/native-species-pose-mods.js` |
| Cat dynamic legs | `0x45bce0..0x45caad` | `web/petz/native-cat-leg-extensions.js` |
| Dog dynamic legs | `0x460970..0x4617ac` | `web/petz/native-dog-leg-extensions.js` |
| Raw blend / difference | `0x455520..0x455919` / `0x455920..0x456070` | `web/petz/native-raw-frame-composition.js` |
| Cartesian cache entry / hit / release | `0x4564b0..0x4565b8`, `0x456733..0x456778`, `0x456e54..0x456f2e` | `web/petz/native-cartesian-pose-cache.js` |
| Bounds accumulation / publication | `0x456c6c..0x456e54`, empty branch `0x456ec4..0x456ed5` | `web/petz/native-frame-bounds.js` |

All ranges are exclusive-end and pinned against the original executable.
The integrated cold path acquires the base raw frame, processes the five
eligible difference pairs, optionally blends, copies base records, applies
species legs, added/head/tilt composition, initial/dynamic sizing, then
bounds and the outer raw release. Difference pairs must be nonnegative,
distinct and available. Each composition operation owns its additional
leases; the cache owns the final base release. Raw cached geometry/trailers
are not changed by Cartesian evaluation.

The cache compares **57 DWORDs**, copies **77 DWORDs**, restores the retained
destination pointer and sets validity **before** geometry. State/frame byte
backing preserves native aliases. Flag-byte padding still participates in
the key, while head-tilt code reads the actual byte. Copy-only depth/pointer
changes do not force a miss. An automatic-tilt change after the key copy
can correctly cause a second cold evaluation before a warm hit.

Native bounds start at minima `9999` and maxima `-9999`, honor activity and
omission flags, pad X/Y by five, and publish both full-i32 fields and a
signed-short prefix. Warm hits copy only the short rectangle; they do not
refresh caller depth/span. Kernel integration tests distinguish a cold
rectangle `[-65540,-65540,65539,65539]` from the warm
`[-4,-4,3,3]`, while preserving cached full-width bounds and caller depth.
Empty/all-omitted bounds retain the native inverted seeds, rather than
inventing a valid rectangle or throwing.

Original-data oracle coverage includes:

- Cat dynamic legs: **21 CAT0 frames x six profiles = 126 cases**.
- Dog dynamic legs: all **16 breeds x 17 DOG0 frames x six profiles =
  1,632 comparisons**, representing **102 unique frame/profile cases**
  because the breeds share DOG0 data.
- Raw composition: all **38 cyclic adjacent CAT0/DOG0 pairs**, five diff
  flags and three blend weights, for **304 cases**. BigInt oracles compare
  complete fields/trailers, source hashes and balanced leases.

The host initializes four frame buffers and a bounded raw scratch buffer.
Retained-object copy/link calls are explicitly recorded observations, not
a reconstruction of retained-object contents or allocation helpers.
Fatness is fixed per receiver for this focused cache experiment; legacy
`sizeRawFrame` operations cannot bypass its active cache. Named input states
must supply exactly 77 unsigned JSON DWORDs. Malformed storage, pointers,
state names and feature prerequisites report explicit errors.

The presets omit the unused actor Fudger inventory, rather than raising
the **65,536-character input limit**. Desktop and mobile checks cover all
sizing and pose presets, bounded layout, cache replacement, errors
and recovery, input preservation, and no storage or network writes
(`native-cartesian-pose-cache.test.js`, `native-cartesian-buffers.test.js`).

The opt-in integration below reconstructs retained ownership, buffer
resizing and explicit invalidation. These inspector results are not a claim
of a fully playable or native-faithful Petz 5.

## Native Cartesian retained lifecycle

`useNativeCartesianLifecycle: true` requires Cartesian pose caching. The
new cat/dog presets use actual mutable retained vectors and resource
reference rings instead of recording successful copy/link observations.
The previous observer-only presets remain available and unchanged.

| Native operation | Exclusive-end range | Projection |
| --- | --- | --- |
| Retained-vector assignment | `0x45aee0..0x45afe5` | `web/petz/native-retained-vector.js` |
| Vector reallocation / record construction | `0x45b240..0x45b312`, `0x45b1f0..0x45b23d` | Same module |
| Reference assignment / linking / unlinking | `0x481e80..0x481ecb`, `0x403300..0x403323`, `0x406470..0x40649f` | `web/petz/native-reference-link.js` |
| Reference deleting destructor / body | `0x4929b0..0x4929ce`, `0x4acbf0..0x4acc13` | Same module |
| Radius-prefix zeroing | `0x45ada0..0x45adc0` | `web/petz/native-cartesian-buffers.js` |
| Ten-byte geometry vector resize / zeroing | `0x45adf0..0x45aed2`, `0x45b0b0..0x45b0d2` | Same module |
| Explicit Cartesian invalidation | `0x4545b0..0x4545d7` | `web/petz/native-cartesian-invalidation.js` |

Native evidence tests cover **19 ranges and 59 instruction pins**, including
bounded destructor/delete children and two inline invalidation callers.
The apparent `DispatchGoals` call in the geometry resize decompilation is
actually `RET 8`; no artificial gameplay callback is installed.

`cartesian-lifecycle-host.js` supplies bounded allocations and resolves
resource virtual-base addresses to live reference-list heads. Lists retain
their destination identities while native copying grows storage, constructs
new records, detaches surplus records and assigns live resources. Embedded
list links are updated separately, after the vector copy, exactly as the
Cartesian caller requires. Zero-length copying clears ownership but does
not pretend that retained capacity was freed.

Geometry allocations expose packed-byte aliases as ordinary point,
rotation and trailing-byte arrays. Base-record copying writes through those
aliases rather than replacing rows. Growth copies existing ten-byte records,
initializes the newly active prefix and frees the old allocation. Cold
Cartesian evaluation clears only the captured radius prefix and retains
the native maximum of base count and current geometry count when resizing.
Warm hits bypass these operations.

The presets perform **10 Cartesian requests / eight geometry evaluations**:

```text
slots: 0, 0, 1, 2, 3, 0, 1, 2, [invalidate], 3, 3
hits:  no yes no no no no no no                 no yes
```

Invalidation writes each slot's `field130=0` followed by `field10=-1`.
It preserves current/cursor, geometry and retained references; the next
miss therefore uses slot 3 rather than restarting at slot 0. Native inline
clearing follows geometry/texture rebuilding in `ReloadLinezFile` and
`ClothesAddBallzChanged`. **`SetFatness` itself does not invalidate**:
no speculative automatic fatness-triggered clear has been added.

Integration tests verify unchanged legacy geometry, input preservation,
balanced raw leases, reference-ring consistency, relinking, shrinking,
reallocation/free accounting and allocation-budget failures. The standard
presets finish with eight references to each of the two synthetic resources,
six live vector allocations and four geometry allocations. A further
grow/empty-copy test proves native relocation and detachment rather than
just comparing event counts.

The helper tests (`native-retained-vector.test.js`, which includes a 105-case retained-vector oracle,
`native-retained-destruction.test.js`, `native-cartesian-invalidation.test.js`) and the integration tests
(`cartesian-lifecycle-host.test.js`) cover lifecycle, invalidation, error and recovery.

**Probe boundaries:** original resource-object/address discovery,
complete XBallz/raw-scratch construction, low-level heap/I/O operations,
automatic mutation/invalidation scheduling, and connecting this pipeline
to live actor playback/rendering and physics. Browser storage is a bounded
host implementation, not an emulated native heap.

## Native construction and first live rendering bridge

`useNativeBallzInitialization: true` requires Cartesian lifecycle mode.
It replaces frame-construction and added-geometry assumptions with verified
native operations, while keeping the previous presets unchanged.

- `native-ball-frame-construction.js` projects `BallFrameEx` construction
  at `0x451510`. It clears the copied state, seeds `field10=-1` and
  `fieldb0=-2`, allocates the retained object and its zero-length reference
  vector, and constructs packed geometry storage. Bounds/padding and the
  512 signed-short radius slots remain **stale**, not zero-initialized by
  the constructor. The host's deliberately `0x7f`-filled frame allocations
  prove that subsequent cold sizing clears only the required radius prefix.
- `native-added-ball-initialization.js` projects
  `[0x453fe0,0x4540d1)` and the forced group-zero, 100-percent morph path
  in `[0x4545e0,0x454907)`. It derives offsets, sizes, activities,
  counts/group flags and permutation data from live definitions, then
  invokes the real `SetFatness(50,true)`. It does **not** allocate or resize
  frame vectors.
- `native-geometry-rebuild.js` implements `ReloadLinezFile`
  (`0x4544b0`) and `ClothesAddBallzChanged` (`0x454570`) orchestration,
  preserving native ring traversal, own/root lookups and error prefixes.
  The inspector wires the clothing-change path to the real added-ball
  initializer, an explicitly supplied texture-load observation, then
  native invalidation. Full file reload callbacks remain separate.

The presets start with deliberately stale added offsets, activities,
diameters and fatness offsets. Native initialization replaces them with
the definition-derived values. Twelve Cartesian requests produce nine
geometry evaluations, including an explicit cache clear and a later
clothing rebuild:

```text
slots: 0, 0, 1, 2, 3, 0, 1, 2, 3, 3, 0, 0
hits:  no yes no no no no no no no yes no yes
```

Added activity becomes `[100,100]`, fatness becomes 50, and the two
independent added-ball radii are `[2,5]`. Four zero-length constructor
reference allocations are subsequently freed when the native copies grow
them. Untouched radius tails remain `32639` and padding remains `0x7f`.
Both the unit integration and desktop/mobile UI check the actual values,
input budget, balanced leases, explicit errors and recovery.

**Scheduling evidence:** direct-call inspection finds `SetFatness` in
`InitAddedBallz` and `PetSprite::HandleBiorhythms`. The verified biorhythm
block `[0x51e638,0x51e6f4)` skips unchanged nutrition (`field3e48`), stores
the changed value, requests trait-15 thresholds in ranges 70..80 and
10..30, and calls `SetFatness(...,false)`. Its coefficients are -50 and
+50. It contains no cache invalidation. This is caller evidence, not a
claim that the complete biorhythm scheduler or its floating-point
conversion has been reconstructed.

**First live rendering connection:** `native-live-pose.js` maps the
existing complete 67-ball XYZ frames into the verified native ear kernel.
The live call path is:

```text
individualRenderer -> prepareBodyModel -> rawEarModel
  -> prepareNativeLiveEarFrames -> prepareTraceModel -> drawModel
```

This bridge needs no invented BallState, raw rotation or trailer data.
It owns cloned frames and preserves neutral handling, projection ordering,
radii, rotations, texture requests and source assets. Tests cover all
21 cat and 17 dog animation-0 frames at breed-default, neutral, 120 and
-33 percent profiles, including trace and draw-command equivalence
(the dog's default and neutral profiles coincide).

The helper and bridge tests (`native-live-pose.test.js`) and the host integration tests cover initialization and
the legacy presets; native evidence covers 11 ranges and 68 pins.

**Boundaries of this first bridge:** the whole actor-owned resource factory, raw-scratch
allocation/discovery, texture/clothing loading, dynamic morph calls beyond
initialization, biorhythm scheduling and full Cartesian playback/rendering.
The XBallz constructor only nulls its four frame pointers and raw scratch;
those stores must not be mistaken for their allocation. The live ear
bridge is one real shared stage, not complete native actor simulation.

## Live anatomy and actor cache allocation

The live `prepareBodyModel` path uses verified native body extension,
leg extension and face extension, followed by native head, ear and feet
enlargement in the existing order. `native-live-frame-host.js` owns complete
67-ball signed-short XYZ frames and enforces group identity, pointer bounds and
balanced leases. Body/legs/face share one cloned host for their ordered pass.
No BallState, rotations or raw trailer bytes are invented for these XYZ-only
operations. Existing radius, BHD-size, attachment, projection and drawing work
remains in place.

Body and face skip at zero; legs skip only when both amounts are zero.
Head, ears and feet test the primary percentage against 100, not a
balance-adjusted value. The apparent arithmetic shift in the native head
routine includes sign correction: negative fractional results truncate toward
zero, matching the prior projection arithmetic.

The texture-model API adds `head.bodyAreas`, preserving all 67 original
category IDs, version-gated ordered overrides and the whisker category.
The head bridge validates these against membership and the fixed cat-24/dog-52
pivot. Only absent metadata selects the legacy head path. Present but malformed
metadata is rejected even at a neutral percentage. Original executable tables
and 32 breeds across three seeds verify the metadata; independent arithmetic
and draw-command oracles cover original cat/dog frames. Combined live-stage
tests additionally compare native and legacy head rendering and preserve
source data, rotations, radii, statistics and texture requests.

The actor allocation investigation found `XBallz::SetupBallzCache`
(`0x4542e0..0x4544ae`), called from `InitBallz` at `0x453f84`.
`native-ballz-frame-allocation.js` implements this bounded routine:

- Four separate 0x550-byte frame allocations, with each successful frame using
  its captured base-ball count plus 445 (512 records for stock 67-ball actors).
- The inlined constructor's state, retained-reference and geometry-buffer
  operations, including native publication order and untouched frame regions.
- A 0x20-byte XMemory allocation, its constructor, a fixed 954-byte scratch
  allocation and `XLock(false, true)`, with the returned identities published
  into the actor.

This is not a call to the standalone BallFrameEx constructor: its inline
differences and failure-prefix effects matter. Heap allocation and XMemory
internals remain explicit host callbacks. The routine does not establish raw
aliases or initialize scratch bytes. Ghidra evidence, executable checksums,
instruction pins and allocation/failure tests verify the implementation.

The tests of the allocator include a check against the original executable when it is available. Initialization,
the retained lifecycle, Cartesian composition and legacy sizing are covered on desktop and mobile layouts.

**Next integration boundary:** connect this allocator to actor-owned browser
storage and original raw-resource discovery, then connect the full Cartesian
cache/composition lifecycle to live playback. Texture/clothing loading,
dynamic morph scheduling and the complete biorhythm scheduler remain unfinished.
The sound-channel menu remains deferred until the main contained UI is ready.

## Native actor cache ownership and original raw resources

`useNativeActorCache: true` requires native Ballz initialization. New contained
cat/dog presets execute `SetupBallzCache` before added-ball initialization,
then use those allocations for Cartesian caching, difference/blend composition,
sizing, bounds and clothing-change invalidation. Four distinct frame
allocations have 512 Cartesian records each; the visible fixture still exposes
only its 69-ball logical capacity. The existing 12-request/9-evaluation cache
sequence, geometry, radii and retained-resource behavior remain equivalent to
the prior initialization presets.

`native-raw-frame-storage.js` provides live aliases over the exact allocated
bytes: 14 header bytes, 10 bytes per ball, a signed size-change count and
four-byte size-change records. At 67 balls, the 954-byte scratch holds 67
physical trailer records. Physical capacity is independent of the current
signed count. Row replacement writes through stable aliases; spare bytes and
uninitialized values are not silently cleared. The nonzero-fill preset begins
with count `0x5a5a`; native composition copies its source and resets the count
before using trailer contents.

`native-raw-memory.js` implements the verified XMemory constructor
(`0x441980..0x4419d6`), allocation (`0x441b20..0x441bdd`) and locking
(`0x4426b0..0x4426f9`). These methods run inside the cache host.
The reached fresh-allocation path calls `GlobalAlloc(0x2002, 954)` and
`GlobalLock(handle)`, publishing the real host scratch identity and native
lock count 1. The browser host explicitly has no shell initialization gauge;
the helper separately tests the native nonnull-globals path. OS handles and
storage remain host-owned, not a Windows heap emulator.

Compact `nativeFrameCache` snapshots distinguish frame/retained/XMemory/scratch
allocation sizes, geometry capacity, untouched final radii, raw count versus
physical trailer capacity, and native memory fields/handle identities.
The persistent scratch lock is intentional and separate from BDT resource
leases, which must balance.

`native-live-raw-resources.js` accepts an original BHD directory and a map of
original BDT groups, or loads selected groups through the existing API. It
reuses native lookup, cached acquisition and ordered release, preserving raw
headers, rotations, point bytes and size changes. Its scope is a strict,
unmodified cat/dog root. Missing groups, unsupported aliases and Tug Toy owner
mappings fail explicitly; the current species endpoints do not establish toy
ownership. No breed modifications, downloaded ownership graph or complete
actor bootstrap are synthesized.

Original-data tests cover cat/dog groups 0 and 1. Parent integration tests
acquire frames across those groups, run five blend profiles with controlled
zero alignment into the native allocation, and independently decode the
resulting bytes against BigInt arithmetic. Input frames remain unchanged and
all source leases balance. Byte-storage tests also cover 38 original frames
and 190 composition comparisons.

The tests of the XMemory helper (`native-raw-memory.test.js`) include verification against the original executable,
and the pose, allocation and resource integration tests run with original data
(`native-raw-frame-storage.test.js`).

**Next goal:** connect owned original resources and Cartesian cache/state to
the actual live renderer while preserving breed modifications and animation
semantics. These new allocation presets are still inspector demonstrations.
Complete actor ownership/teardown, downloaded aliases, clothing/texture
loading, morph and biorhythm scheduling remain outside this probe. Pause
and speed behavior stays unchanged, and the sound-channel menu remains deferred.

## Live individual resource rendering

The shared individual loader requests `rawResources: true` on
`POST /api/individual-preview/{breed}`. This optional boolean leaves absent/false
legacy requests unchanged. The packed response includes the original BHD
directory and each selected BDT group once, preserving first-selection order:

```text
{ model, textures, rawResources: { directory, groups } }
```

Only `rawFrames`, `frameRotations`, `frameFlags` and `sizing.changes` are omitted
from the packed model. The server generates textures from the complete model
before compacting its response; breed definitions and all other metadata remain
unchanged. This avoids sending the same raw data as both packed bytes and decoded
arrays. It is not a claim that a whole-group packet is always smaller for a sparse
cross-group frame selection.

The browser verifies original owners, checksums, group metadata and byte budgets
through a shared packet/network resource verifier. The individual adapter then
acquires selected frames through the native cache, copies their geometry,
rotations, flags and size changes in requested order, and balances source leases.
Repeated and reordered action frames are retained. The 256-frame request limit
applies only to explicit action-frame lists, not whole animations; a synthetic
257-frame animation regression protects that distinction. Cancellation and malformed
packets fail explicitly; the live loader does not silently revert to legacy data.

The actual call path is:

```text
loadIndividualModel / loadIndividualFrames
  -> packed individual response
  -> materializeNativeIndividualResources
  -> native raw cache acquire / release
  -> individualRenderer -> prepareBodyModel -> draw
```

The playroom, original action playback and pet preview share this loader.
`loaded.rawResources` exposes the owned cache; `individualRenderer` retains the
same owner as `renderer.rawResources`, without serializing handles into model
data or requiring caller signature changes. Native breed/anatomy preparation
still runs once after raw materialization. Manually supplied legacy models remain
valid renderer inputs; they do not acquire an invented resource owner.

Tests: saved cat and dog animation and reordered cross-group selections match legacy models, texture bytes,
geometry and complete flat and textured RGBA output across age and fatness profiles. They verify one preview
request, no secondary resource fetches, retained cache ownership, balanced leases and rejection of aborted and
corrupt packets; the original-copy loader tests include bitmap cleanup and strict resource and selection failures.

The resource transport layer operates at load time. It does not independently
connect the four-slot Cartesian actor cache to every draw tick, infer missing
BallState words, or reconstruct autonomous actor scheduling. Per-frame state,
ownership and teardown are covered by the integration sections below.

## Live state and prepared-geometry caching

The live bridge connects three verified paths to actual individual
rendering:

- `nativeFrameSizeModel` delegates fatness offsets, initial radii and dynamic
  size changes to the native sizing kernels. Existing head/feet BHD adjustments,
  validation and timeline APIs remain intact.
- Individual materialization copies actual packed record trailer bytes during
  its existing acquisitions. An out-of-model metadata object carries those bytes
  through the loader into added-ball preparation, without changing legacy API
  model JSON or making extra resource requests.
- Added group-0 balls use native parent inheritance and chained offsets when
  that metadata is available. Base projections still precede attachment assembly;
  added projections, head rotation and scale retain their established ordering.
  Inactive trailers remain explicitly unknown, rather than fabricated zeroes.
  Missing metadata selects the documented legacy path; malformed present data errors.

BallState constructor **451190**, Clear **451110** and destructor **451280**
have mutable implementations plus original executable range/hash/instruction
checks. Construction supplies the verified zero fields, retained token at `+e4`
and `+a0 = -2`. Its zero scales are **not an identity actor pose**. The identified
copy constructor **4513b0** is not implemented by this bridge.

Source-owned individuals without a motion trace create the four-slot native
Cartesian cache once per immutable prepared model. Cache keys use actual resource
frame IDs and verified constructed state; conflicting duplicate IDs fail rather
than silently sharing different geometry. Bounds use actual boolean `omitted`
metadata produced from LNZ omissions, not a guessed all-zero mask.

This is explicitly **copying precomputed geometry into native cache storage**,
not executing the complete native actor geometry calculation. Draws acquire the
selected cached frame synchronously and consume its borrowed coordinates/radii
for balls, lines and eyes without storing those views in the model timeline.
Material, orientation, motion and camera metadata remain unchanged. Native bounds
are inspectable; this does not replace the renderer's existing camera/layout or
implement actor physics. Only cold evaluations acquire/release raw source frames;
warm draws do not fetch or relock source data.

The initial integration conservatively excluded traced poses. Later verification
of the unprojected cache boundary, described below, permits traced rendering
without confusing transformed display positions with cached coordinates.

Tests (`native-live-cartesian-cache.test.js` and the original saved-pet rendering tests) cover cat and dog age and
fatness variants, complete flat and textured RGBA parity, unchanged model timelines, cold and warm draw counts,
balanced source leases, original trailer-byte ownership, malformed metadata, cache eviction and strict frame-ID
collisions.

## Live transforms and renderer lifetime

Live rotated Move uses the verified mutable modifier for stock 67-ball
cat/dog models. Base Project Ball runs before attachment assembly, and the
native added projection pass runs afterward. Rule partitioning, inactive-group
rejection, ordered signed-short stores and exclusion statistics remain unchanged.
Non-stock models retain legacy Move/base projection, and intentionally unwrapped
`rotate: false` Move remains a separate compatibility path.

Head rotation and scaled actor coordinates have independently tested,
point-only bridges around the existing verified math. They preserve head
membership/order, raw rotation metadata, per-axis integer scaling, auxiliary then
primary rotations and inactive preview placeholders. These bridges do not invent
actor state or packed trailer fields, nor claim to execute the whole native
Cartesian geometry routine. Redundant private live wrappers were removed; shared
orientation/timeline helpers remain available.

BallState copy construction **4513b0..45150a** and retained capacity reservation
**45b0e0..45b1ea** are verified against the original executable. The additive
`copyConstruct(destination, source)` API uses explicit allocation/reference
callbacks and preserves native operation order and partial-failure effects.
This completes the identified copy-constructor primitive, not full live actor
state production.

The prepared-geometry cache accepts whole animations longer than 256 frames,
checking their complete directory-group selection. Explicit frame lists remain
capped at 256. Cold evaluation errors balance any acquired browser source lease
and prevent a partially written cache slot from being reused.

`BaseTexturePreview.dispose()` is idempotent and rejects later drawing. Actual
preview rebuild/clear/failure paths and playroom replacement/action completion
dispose abandoned renderers. Action playback retains its previous animation
until restoration. Parallel scene/model loading waits for both outcomes so a
successfully constructed but unpublished renderer is disposed if the scene fails.
Failed renderer construction also disposes its allocated cache. Persisted
back/forward-cache pages retain their renderers.

At that stage, disposal was explicitly **browser-storage-only**, preserved final
diagnostics and did not destroy shared raw-resource owners. Verified BallFrame
and retained destruction were still missing integration primitives.

Tests cover original cat and dog Move and projection parity, independent integer transform oracles, head-angle
boundaries, source immutability, copy-constructor ordering, 257-frame animations, cold-error lease cleanup and
disposal. The saved-pet rendering tests keep full flat and textured pixel parity and reject drawing disposed
renderers. The interface checks verify renderer disposal on animation replacement, preview rebuild and failure,
action completion without disposing the previous animation, and unpublished-renderer cleanup after a failed
parallel scene request.

## Native owned-cache teardown

Actual prepared-geometry renderer disposal executes the verified ownership
chain instead of merely dropping JavaScript references:

- Retained destruction **45b450..45b4b1** reuses native intrusive-reference
  destruction, destroys live vector elements in native order and frees the
  allocation. It does not free its receiver or destroy referenced resources.
- BallFrame destruction follows the inline XBallz destructor loop
  **453c0b..453c85**: geometry release, retained destruction/free, frame wrapper
  release, then slot clearing. Cache invalidation alone does not free storage.
- The following scratch teardown **453c85..453cb8** unlocks memory, reloads the
  receiver, invokes deleting destruction and clears the native owner fields.
  XMemory destruction **441a60**, unlock **442700** and deleting wrapper
  **4419e0** retain their actual handle/free and flag semantics.

The lifecycle host owns construction of the input BallState as well as the
four cached frames. This fixes the previous input-state constructor's unregistered
zero-byte vector allocation: all five actual vector allocations are tracked and
freed. Host callbacks operate on bounded browser allocation identities; they do
not execute the Windows executable or emulate the OS heap.

Successful disposal records `disposal: "native-owned-storage"` and leaves zero
live vectors, geometries, retained objects, frames, memory objects, scratch
buffers and handles. Exact releases are five vectors/retained objects, four
geometries/frame wrappers and one scratch/memory owner. Final diagnostic snapshots
remain independent copies; shared raw-resource owners and their leases are
untouched, including a lease held externally by another caller.

Disposal is idempotent after success only. A native callback failure preserves
completed writes/frees and observable partial diagnostics. The adapter rejects
further drawing and refuses disposal retries, rather than double-freeing or
pretending cleanup completed. Ordinary JavaScript exceptions are not native SEH
unwinding.

This closes the prepared cache's owned-storage lifecycle. It does not execute the
rest of XBallz destruction, destroy shared/downloaded resource ownership graphs,
or supply full dynamic BallState inputs.

Tests: native range, hash and instruction checks cover the destructor bodies, the inline cache and scratch teardown
and the deleting wrappers (`native-retained-destruction.test.js`). Original saved cat and dog rendering keeps exact
pixel parity, while disposal assertions verify that every owned allocation class reaches zero without touching
shared source leases. A fault injected after geometry release verifies partial diagnostics and rejects both further
access and unsafe disposal retries. Playroom and preview regressions check zero live native allocation counts on
interface disposal, including replacement, action restoration and failed scene loads.

## Traced unprojected geometry caching

Actual individual action playback uses the same owned four-slot geometry
cache as ordinary animation playback. Inspection of `prepareTraceModel` verified
that it attaches motion/glue metadata without transforming the coordinate arrays;
`projectModel` applies yaw, glue placement and the camera later. The former
blanket `trace === null` restriction was therefore unnecessarily broad.

Only immutable **unprojected** points, rotations, radii and activity participate in
this cache. Repeated original frame IDs may be drawn at different yaw/glue/camera
positions without inventing new frame numbers or BallState words. The existing
guard still rejects different cached geometry/activity under the same resource
ID. This is not full native actor geometry evaluation or a reconstructed
dynamic state producer.

Tests: cat and dog cross-group traces exercise five distinct resource IDs, repeats after eviction, changing yaw and
glue and three camera angles. Forty-eight draws per case produce exactly **six cold evaluations and 42 hits**, with
six balanced source leases and no additional resource requests. Complete flat and textured RGBA output matches the
uncached legacy renderer, while source geometry, trace metadata and stored timeline identities are unchanged, and
native disposal still leaves zero owned allocations. Cached action completion disposes the traced renderer while
keeping the previous animation.

## Raw actor-state initialization

`native-frame-reference.js` supplies `clearNativeBallStateRaw` and
`createNativeFrameReference(...).initBallStates()` / `.invalidateBallState()`
beside the existing native assignment and advance paths. These operate on live
`execution.field<hex>` memory, whose retained pointers are object identities,
not the uint32 registry tokens used by typed Cartesian states.

Read-only original-PE verification pins:

- `451110..451188`: Clear zeroes 77 DWORDs, restores the retained owner, destroys
  its active records without freeing capacity, detaches the embedded resource,
  then stores `a0=-2`. Zero scales are not identity defaults.
- `4823e0..482402`: initialization clears current `3084` before next `31b8`,
  then publishes byte `2d49=1`; it does not reset `2d48`.
- `47e5f0..47e5f7`: invalidation increments next-state revision `3234` with
  signed DWORD wrapping, without changing frame IDs or publishing flags.

The raw Clear reuses the verified reference-link assignment helper. Destruction
callbacks preserve the world receiver and must be synchronous. Failure retains
completed writes: first-state failure leaves the next state untouched; a
second-state failure preserves the first completed Clear but does not publish
initialization. Null retained pointers fault after zeroing/restoration, matching
native instruction order. No retained-owner allocation or token fabrication is
performed by this boundary.

Tests (`native-frame-reference.test.js`) cover all 77 words, ordered stores, retained aliases, callback mutations,
partial failure, signed overflow and init/invalidate/advance composition. The original-PE lifecycle test checks
exports, whole-function hashes and instruction pins.

Parallel evidence tracing also resolves the next integration target:
`PopScript` (`4826c0`) and `UpdateFudgers` (`485960`) are already reconstructed
and wired in the tug execution probe. Constructor `47bd59` installs vtable
`5aa794`, whose `+124` slot binds `UpdateFudgers`. The initial missing connection was
from live states at `3084`/`31b8` to Cartesian acquisition: that path used
observed `inputs.poses` and supplied typed-state arrays. The bridge must preserve
packed words, actual retained ownership and bidirectional bounds writes.
Initialization alone does not replace those observations or complete actor
bootstrap.

## Live execution-backed Cartesian state

The opt-in `useNativeExecutionCartesianPose` path connects actual probe
Cartesian operations to raw current/next execution memory. It requires native
Cartesian lifecycle ownership; existing named typed-state and observation modes
remain the default.

The adapter exposes fixed-length ordinary Arrays with indexed accessors for
77 DWORDs and 308 packed bytes. Reads and writes reach live execution fields
immediately, including changes made by callbacks during native evaluation.
These are not counterfeit TypedArrays or snapshots synchronized after a call.
The existing Uint32Array-backed API remains supported.

`cartesianPose[node].executionRetained` explicitly binds current/next states to
registered lifecycle owners. Binding rejects unknown tokens, foreign owners,
numeric raw pointers, conflicting existing objects and cache-slot collisions.
Runtime retained pointers remain objects; `{retainedToken:...}` appears only in
serialized reports. No default scales or missing state words are supplied.

Operations include `cartesianFrame` with `executionState:"current"` or `"next"`,
`initBallStates`, `invalidateBallState`, `advanceReference`, and
`moveExecutionFrameRect`. Native bounds stores update execution memory, and
subsequent operations observe those same values.

The cat/dog **Load live execution geometry** buttons run nine operations with
five Cartesian requests: slots `0,1,1,2,2`, hit flags
`false,false,true,false,true`, and three cold computations. Invalidation changes
the next-state revision; reference advance publishes it to current state, whose
following request hits the same cached geometry. Both revisions finish at one,
current/next bounds agree, and outstanding raw locks finish at zero.

Tests (`native-execution-cartesian-state.test.js`) and desktop and mobile lab checks verify the exact rectangle and
depth values of both species, report-only pointer tokens, missing-word errors and recovery.

This is a bounded research integration, not full playroom bootstrap. Explicit
initial words, resource/geometry inputs, retained capacities and cache setup
are still required. Raw reference growth follows verified `42e0b0` signed
`max(1, capacity << 1, count)` arithmetic, including native overflow. The
browser host retains its 1,024-record allocation budget and tracks allocations
through partial failures. Resource discovery, complete shared/downloaded ownership and autonomous
scheduling remain separate work.
