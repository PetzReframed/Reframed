# Pet construction and start-up

[Documentation](../../README.md) | [Engine](README.md)

How a pet actor is built from its saved file and breed resources: library preparation, seeds and breed selection, adult and juvenile loading, and the fields the constructors fill. Evidence is the original executable; the port's modules are named beside each routine.

## Pet construction and startup

The original-resource Alley Cat integration completes both active- and
inactive-shell `InitPetSprite` through its concrete normal breed initializer.
That wrapper selects the full original LnZ path, reaches `raw_AC` genome data
and loads its Banner TXT through the native parser, CRT rules and executable
RT_STRING provider. The active path runs entrance goal 95 / plan 91,
locomotion state 3, the primary and secondary script loops, native BDT loading
and morphology, Cartesian pose caching, gaze, Fudgers, alignment, constraints
and rectangle publication. The inactive path completes its reached state-14
branch. These are startup tests with explicit platform fixtures; the main
application still needs to own this world and advance its ongoing behavior.

Raw frame groups and the global animation-cache manager share the actor heap.
The manager's original constructor establishes its intrusive ring and 2 MiB
budget. Group loading, lock counts, byte accounting, eviction and BHD reload
destruction use the recovered native bodies. Packed BHD pointers and Cartesian
cache/retained state refer to live allocations. Geometry does not substitute
prepared preview models for the actor's original BDT/LnZ state.

The startup resource packet includes original BDT payloads in the same
canonical module registry as BHD/SCP/LNZ. Breed descriptor string block 63 and
RCDATA 1003 are also transported with their original numeric resource IDs.
Breed-owned SPR rows also retain the original Bunny/Pig icon bytes. All 32
shipped breeds fit the existing 16 MiB total budget: the largest resource-byte
payload is 12,136,859 bytes and the largest inventory is 602 rows (Bunny).
These byte totals exclude the separately transported inert breed-module bytes.
Only the startup per-module resource-count limit increases to 768; individual
resource and aggregate limits remain unchanged. Transporting these bytes does
not replace the native raw-frame load, modification, locking and release paths.

[native-pet-construction.js](../../../web/petz/native-pet-construction.js) implements the
outer PetSprite constructor (`0x4cf750..0x4cfc62`) and its small member
constructors. It retains embedded records, virtual-base behavior, allocation
ordering, two time reads and original RNG consumption. Native pointer aliases
share actual records: the pet state machine is `actor.stateMachine`, the update
interface's `field4` shares the `execution.field3434` vbtable pointer, and `execution.field4b64` is the target of
the reference at `field4b58`, not a duplicate resource pointer.

[native-alpo-construction.js](../../../web/petz/native-alpo-construction.js) implements
the complete AlpoSprite body (`0x4a6700`), embedded update construction
(`0x4c04d0`), identifier construction and vector initialization. The outer pet
constructor uses it by default, retaining explicit overrides.
[native-script-sprite-construction.js](../../../web/petz/native-script-sprite-construction.js)
supplies ScriptSprite construction (`0x47bb50`), retaining canonical
execution/Fudger/action-stack aliases and native untouched storage.
[native-sprite-construction.js](../../../web/petz/native-sprite-construction.js) supplies
its Sprite base (`0x48cc20`, including `0x48b9b0`) and all reached constructor
helpers. The default Pet-to-Sprite construction chain needs no base
constructor substitute. Its four 800/200-byte history allocations retain
allocator-owned contents, zero counts and native capacities without inventing
initialized elements.
Secondary action-stack pointers remain null after construction: real script
initialization must allocate them before layered startup. Empty working queues
are not fabricated to bypass that requirement.

[native-alpo-initialization.js](../../../web/petz/native-alpo-initialization.js) supplies
Alpo identity initialization (`0x4a6e00`) and ScriptSprite initialization
(`0x47c9f0`), including its stack-allocation body (`0x47cb60`), as startup
defaults. Alpo initialization itself does not allocate script stacks: the
species-specific ScriptSprite stage creates six primary and five secondary
stacks before Fudger startup. The initializer consumes 150 shared RNG draws
and no time reads. Selector-buffer construction/allocation/locking default
to the existing [native-raw-memory.js](../../../web/petz/native-raw-memory.js) bodies.
They retain the real memory handle, library owner, lock count and shared
600-byte backing; allocation/lock failures follow their original diagnostics
and completed-write ordering. Platform memory, shell and registry state still
require actual host services.

[native-alpo-id-allocation.js](../../../web/petz/native-alpo-id-allocation.js) supplies
the original unique-ID search (`0x4ac930`). It snapshots screened actor
pointers, not copied IDs, then repeatedly scans their live WORD IDs and the
reserved LoadInfo records. Unavailable actors are excluded through the proven
virtual getter, backing/count reloads and zero-sized allocation/free calls are
preserved, and WORD rollover is not replaced by a new GUID or random identity.
Both identity-initialization call sites use this default. Reserved records
and the actor registry must be real shared state. If all 65,536 WORD values
are occupied, the implementation reports exhaustion explicitly rather than
reproducing the native infinite loop; it never supplies a duplicate fallback ID.

[native-petz-info-construction.js](../../../web/petz/native-petz-info-construction.js)
implements the PetzInfo body (`0x4d7b10`), its base, nine trait constructors and
the three-LnZ aggregate. The outer pet constructor uses it by default and links
its actual `field1408` head.
[native-lnz-construction.js](../../../web/petz/native-lnz-construction.js) supplies the
LnZ construction/reset bodies (`0x46d9c0`, `0x46e930`) and their reached small
constructors. Construction and reset are distinct operations, in native order
for all three receivers. Source virtual dispatch and populated-resource
destruction still require their actual consumers. The retained allocation's
32-bit `pointerToken` is allocator-owned transient pointer metadata for raw
BallState storage, not a fabricated pet GUID or saved resource identity.
Startup limit fields
`49c4/49c8/49cc/49d0` are live aliases of first-LnZ
`35b0/35b4/35b8/35bc`, not copied defaults. No constructor fabricates a GUID,
save identity or rendered resource state.

[native-ballz-initialization.js](../../../web/petz/native-ballz-initialization.js)
supplies Ballz construction (`0x453920`) and initialization (`0x453e50`) as
ScriptSprite defaults. Its reference head and count share live storage, including
the LnZ-to-Ballz link; numeric zero and null library sources follow the native
NULL branch. Initialization copies signed BHD sizes, applies base/added-ball
modifiers and fatness, and builds four actual native frame caches. Header and
scratch XMemory operations reuse the existing allocation/locking bodies.
[native-ballz-header.js](../../../web/petz/native-ballz-header.js) supplies the BHD
load/reload body (`0x4519b0`) by default in both initialization and geometry
reload. It destroys old cached BDT memories, constructs XMemory, requests the
original path/name `.bhd`, validates fixed native offsets and signed values,
publishes the five header fields, clears live cache pointers and builds both
frame vectors. The frame sentinel is **9998**, not 9999. Shrinking preserves
allocated capacity and untouched tail cells. Version/group/header/frame
validation retains the original diagnostic values, including their mismatches
with the actual accepted header sizes, and does not invent unlock/rollback.
Only allocation/construction/XLoad is inside the native ErrorType catch;
post-load validation failures leave the published header locked.

XMemory unlock is shared with [native-raw-memory.js](../../../web/petz/native-raw-memory.js).
The actor-free `loadRawMemoryFile(memory,path,"rb",0,1)` override is optional:
[native-memory-loading.js](../../../web/petz/native-memory-loading.js) supplies XLoad
(`0x441ce0`), its disk (`0x441dd0`) and library (`0x442030`) backends, and the
resource lookup (`0x442300`). Platform providers still supply actual files,
resource modules and memory handles; these bodies are not a substitute `fetch`.
Nonzero old BDT pointer tokens require actual `resolveRawMemoryPointer` and
`destroyRawMemory` providers. Semantic tests exercise reload ownership,
allocator mutation, signed validation, failure prefixes and startup composition;
read-only original CAT/DOG resources pass through native resource lookup/copy
and verify all 16,040/13,457 frame mappings.
Platform resource providers, source-image initialization and main-game
activation remain unfinished. Bounds faults fail explicitly instead of
reproducing native buffer overruns; no structural-decoder restrictions are
silently substituted for the native validation.

XLoad preserves the configured file/library priority, restricted-source flags,
fallback diagnostic and native ErrorType result (zero means success). Resource
lookup preserves owner-module order, the base module, the unusual WAV search
that can override a successful base lookup, and the live general-module list.
Binary library loads copy exact bytes and ignore the disk append-NUL flag;
text library loads remove every CR and append NUL. Disk loads preserve seek,
size, read/error-bit handling, short-read zero filling and close/unlock order.
Disk ErrorType catches close/unlock/free and return the live global error;
library catches deliberately do not invent resource or memory cleanup.
Both retain the distinct store order of error code and previous-code globals.
The reached nonthrowing file-open helper preserves drive/UNC versus relative
path handling; native string-buffer overruns fail explicitly.

XFree (`0x441ad0`) shares the recovered lock/handle-release bodies with
[native-memory-destruction.js](../../../web/petz/native-memory-destruction.js). Known
XMemory allocation/free virtuals have defaults; unknown subclasses still need
their actual dispatch, including XBallGroup's different allocator. The shared
application must supply live `getShlGlobals` configuration/module vectors,
file/resource platform services and canonical error globals. These requirements,
source-image initialization, subclass behavior and authoritative world activation remain
open; the tests' in-memory platform providers are not shipped game substitutes.

[native-ballz-textures.js](../../../web/petz/native-ballz-textures.js) supplies the complete
per-ball `LoadTextures` (`0x454120`) by default in Ballz initialization, geometry
reload and clothing changes. Despite its name, this routine copies already
loaded LnZ texture owners; it does not load or decode image files. Root LnZ
determines the ball count and clothing/color exclusions, while own LnZ supplies
the texture indices and source vector. Clothing-only calls still run the entire
ordinary texture-copy pass before applying their additional replacement rules.

[native-texture-ownership.js](../../../web/petz/native-texture-ownership.js) reconstructs
owning-pointer copy (`0x42b4f0`), XTexture copy construction (`0x4920f0`),
destruction and counted image-link cleanup. Each clone has its own 288-byte
writable prefix and library reference, but shares the exact image-data identity
through the native intrusive count. Growing the vector deep-copies old owners
before destroying them; shrinking destroys removed owners without discarding
capacity. Source slots are reread after allocation and self-assignment retains
the native delete-before-read behavior. Known textures also use this destructor
during LnZ reset. Native constructor/destructor exception unwinds retain their
specific cleanup, rather than treating arbitrary host errors as native errors.

[native-texture-images.js](../../../web/petz/native-texture-images.js) supplies image-data
construction/destruction (`0x491820`, `0x4918e0`), pixel locking/unlocking
(`0x492410`, `0x492560`, `0x4925b0`) and ten cached palette variants (`0x492600`).
Texture owners expose these pixel operations; the last counted owner
defaults to real destruction of known image data, including its cached XMemory
objects, embedded source memory and intrusive links. Unknown virtuals remain
explicit dispatch boundaries.

Both original 10-by-10 remap tables are preserved. Only palette indices 10
through 149 are remapped. The flagged, negative-color branch collapses them to
one shade band; otherwise the selected color band maps to grayscale and other
bands retain their offsets. `field13c` selects the shared variant; `field140` is
only a gate, not another cache key. Native busy-flag reentrancy, captured versus
live data/index reads, nested lock counts and ErrorType-only cleanup remain
distinct from host failures. Evidence tests compare all 40,960 combinations of
256 input bytes, ten rows and sixteen color modes against the original tables.

[native-texture-ownership.js](../../../web/petz/native-texture-ownership.js) also
implements source XTexture construction (`0x491f80`) through
`constructSource(texture, libraries, pathBytes, width, height, flag, color)`.
It preserves the NUL-terminated byte path, rectangle, DWORD-wrapped aligned
stride, independent library clone and counted image reference. It does not
zero the unused path tail or decode pixels.

[native-texture-sources.js](../../../web/petz/native-texture-sources.js) supplies the
complete global lookup (`0x491ca0`), weak assignment (`0x492870`) and cache
vector growth/initialization (`0x4929d0`, `0x492ad0`). Lookup scans backwards,
compares paths through the original CRT `_stricmp` boundary, then compares
rectangle, flag and color; library identity and stride are not cache keys.
Busy matches are skipped and the lowest empty slot is reused. Vector growth
relocates weak memberships before destroying old records. These registry
links do not increment image ownership: final-owner destruction unlinks them
and clears their targets, leaving reusable holes rather than retained images.

The host supplies the live globals via `getNativeTextureCache()` as
`{field0, field4, field8}` (record array, count, capacity), synchronous
`compareNativeTexturePaths(leftBytes, rightBytes)` with native CRT/locale
semantics, and typed `allocateNativeTextureCache(bytes)` /
`freeNativeTextureCache(array)` providers. Data allocation uses the existing
pet-construction allocator. Tests compose actual source construction with
per-ball copies, palette locks, reload and final cache invalidation. Native
exception unwinds preserve their original cleanup and surviving allocations;
host errors, missing providers and invalid storage fail explicitly.

[native-texture-loading.js](../../../web/petz/native-texture-loading.js) supplies the
complete source-load orchestration (`0x4919a0`) by default, while retaining the
optional whole-body `loadNativeTextureSource(data, texture)` override. It creates
and loads an XBitmap, allocates/locks source memory, issues the original tiled
draw calls and computes both placement offsets. Tile bounds are inclusive:
even exact multiples issue the extra edge draws. Subsequent rows reset their
horizontal origin to zero. Exact repeat counts of at least two use half the
repeat count times tile size; other cases use half the destination extent.
The source stays locked for its caller.

[native-texture-bitmap.js](../../../web/petz/native-texture-bitmap.js) reconstructs XBitmap
construction, reset and destruction (`0x434980`, `0x434ba0`, `0x434a70`), DIB
initialization/cleanup (`0x4396d0`, `0x4396f0`), file loading (`0x4361b0`) through
the existing native XLoad implementation, and the reached type-2 rectangle
accessor. Temporary file memory and library references are released through
the shared native lifecycle, not left attached to the texture. Bitmap data
dimensions are left untouched by reset; shared sprite members are destroyed
only when their count reaches zero, without inventing a vector free.

[native-texture-drawing.js](../../../web/petz/native-texture-drawing.js) supplies the
type-2 bitmap entry path of `0x435540` and complete indexed DIB blitter
`0x43a210`. It clips the requested area against bitmap dimensions, an optional
clip rectangle and live destination bounds/origin, then dispatches drawing.
Known XTextures use their native rectangle, zero-origin and stride accessors
and the actual pixel-lock implementation. Indexed rows are copied forward
in DWORDs plus tail bytes while destination rows advance backwards.

Direct indexed blits copy the complete source row even for a narrow rectangle.
When drawing tiles into an XTexture, the last copy on each row is limited
to the remaining bytes in the destination stride, including its padding.
The source still advances by a full row. The source point shifts destination
placement. Overlapping buffers preserve forward-copy behavior. Out-of-bounds
access still fails explicitly and retains completed writes.
Source tiling retains a nested lock for each tile. The XMemory destruction
and free path drains these locks when the last owner releases the image. Tests verify these quirks, exact bottom-up pixels, remapping and
final cleanup without a host drawing override.

[native-texture-dib.js](../../../web/petz/native-texture-dib.js) supplies the direct
DIB loader (`0x439c30`) and its reached conversion/row-flip routines, used by
XBitmap file loading unless `loadNativeBitmapDib` is explicitly overridden.
It preserves the native 8/16/24/32-bit branches, padding, row orientation,
index-253 transparency, allocation and ownership. The 24-to-32 conversion
requires synchronous `getNativeBitmapDibPalette()`, returning the live BGR0
palette at `0x662cd8`; provide a 1024-byte `Uint8Array`.

[native-texture-dib-drawing.js](../../../web/petz/native-texture-dib-drawing.js) supplies
the complete nonindexed dispatch target (`0x439e90`), while retaining the
`blitNativeBitmapDib` override. It preserves live surface callbacks, forward
copies, overlapping storage, destination row direction and retained locks.
Unknown surfaces additionally require `getNativeTextureBitDepth`; direct
indexed-to-color conversion uses the same palette service. The original
32-bit branch treats a byte count as a pixel count and ignores alpha.
This is preserved rather than silently repaired: insufficient buffers fail
explicitly after completed writes. It must not be mistaken for a safe
general-purpose RGBA renderer.

[native-texture-codec.js](../../../web/petz/native-texture-codec.js) supplies the
source-loader codec (`0x4376e0`), retaining `decodeNativeBitmapMemory` as an
override. The indexed path preserves palette matching/remapping, transparent
edge cropping before four-byte width alignment, BMP row order, temporary
memory ownership and native errors. `createNativeBitmapPaletteTables(palette)`
constructs the native lookup/color-map tables; worlds supply these through
`getNativeBitmapPaletteLookup()` and `getNativeBitmapColorMap()`, alongside
`getNativeBitmapDibPalette()`. Matching palettes retain indices except 0/255,
which use the native lookup. The high-color path reads display depth from
`getShlGlobals().field298`; equal-depth copying preserves the native alpha/
high-bit clearing. [native-texture-conversion.js](../../../web/petz/native-texture-conversion.js)
reconstructs differing-depth conversion through native BGR scratch memory.
It retains the **source** depth in the output metadata and allocation/stride,
even when writing display-depth pixels. Display-16 output uses DWORD reads
from three-byte scratch pixels; a final read can exceed tightly exposed
backing. Display-32 writes can overlap rows or exceed that source-sized
allocation. Bounds failures remain explicit after completed writes, rather
than silently resizing buffers. The original display-8/other-depth dispatch
has no output writer; that byte-verified behavior is preserved.

[native-bitmap-surface.js](../../../web/petz/native-bitmap-surface.js) supplies the
destination pixel virtuals and direct depth selection reached by the codecs.
Allocation remains a direct DIB operation, not an invented allocation or
stride virtual. Live type-1 destinations select sprite frame zero and alias
its encoded allocation at the descriptor offset; type-2 destinations use
the DIB pointer. Indexed crop writes acquire/release the destination, while
high-color paths retain their native locks and 16/32-bit masking reacquires
pixels. Foreign vtables require synchronous `lockNativeBitmapPixels` and
`unlockNativeBitmapPixels` rather than being assumed to be DIBs.

[native-texture-sprite.js](../../../web/petz/native-texture-sprite.js) supplies initial
type-1 frame selection, dimensions, clipping and the reached sprite dispatch
tail, including reentrant owner reloads and palette/RTTI calls. Whole-draw and
clipped-sprite overrides remain supported.
[native-texture-sprite-pixels.js](../../../web/petz/native-texture-sprite-pixels.js)
supplies the four encoded formats of the pixel routine (`0x43a970`), retaining
`blitNativeBitmapSpriteFrame` as an optional override. It uses the shared
surface lock/unlock/stride/depth/palette dispatch, balances locks on successful
drawing, and preserves strict native bounds and retained locks on post-lock
failures. Platform casting and palette queries still require
`castNativeTextureSpriteSurface` and `getNativeTextureSpritePaletteEntries`.
Browser coverage checks exact decoded BGR sprite pixels without a pixel
override, in addition to selection and clipping.

Unknown destination surfaces require their actual rectangle/origin/stride/
pixel virtuals. No browser decoder or successful empty implementation stands
in for unfinished boundaries. Installed-file integration checks every
converted BGRA byte of three original wallpaper BMPs in both row
orientations through the default direct decoder, then every indexed source
pixel through source construction, the default source codec and tile drawing.
It also verifies reload, placement offsets, weak-cache invalidation and final
allocation/retained-lock cleanup. Browser coverage composes both direct
BMP-to-BGR drawing and source BMP-to-indexed tiling without codec or drawing
overrides.

The native source ErrorType handler covers allocation, file loading and tile
drawing, deleting the temporary bitmap and freeing source memory before
rethrowing the live error state. Offset computation and final bitmap deletion
are outside that handler. Host errors remain distinct; invalid zero-width
tiles and x86 division faults fail explicitly instead of hanging or producing
infinite offsets. Tests cover 64 tile/extent combinations, reentrant pixel
locks, padding, library ownership and these distinct cleanup boundaries.

[native-lnz-textures.js](../../../web/petz/native-lnz-textures.js) supplies the recovered
LnZ texture-list producer (`0x46dfc0`) and selected-section wrapper
(`0x470693`). `populate(lnz, section)` updates the canonical `field8cc` owning
vector and `field8d8`; `load(section, vector, libraries)` exposes the producer.
It constructs source textures, validates pixels by locking/unlocking, appends
owned copies and releases temporaries.
[native-lnz-texture-row.js](../../../web/petz/native-lnz-texture-row.js) supplies the
reached CRT token/numeric extraction and stream lifetime, preserving
`readNativeLnzTextureRow` and `destroyNativeLnzTextureRow` overrides.
`getNativeLnzTextureLocale()` must explicitly supply the supported `"C"`
locale; other locales are not silently treated as equivalent. Autobase,
15-byte numeric extraction, saturation, whitespace, optional comma, EOF/fail
state and reused stack cells follow the native evidence. Uninitialized cells
and overflowing paths fail explicitly.

[native-lnz-sections.js](../../../web/petz/native-lnz-sections.js) supplies the
collection comparison, sort, lookup and selection bodies and reached reload
orchestration. Its `populate(lnz, section)` selects the exact, case-sensitive
`[Texture List]` entry, installs the native cursor and invokes the existing
texture producer. `load(lnz, section, name, seed, text)` also performs the
recovered reload/reset and reseeding sequence. Resource acquisition and
directive parsing default to the reconstructed implementations below,
with their whole-body overrides retained. This is still not the complete
outer LnZ loader (`0x470570`): reference binding, seed fallback, other section
consumers and final publication remain separate.

[native-lnz-resource.js](../../../web/petz/native-lnz-resource.js) supplies resource
acquisition (`0x433120`), library binding and owned XMemory reset/destruction.
`section.field170` owns the embedded 32-byte records; the exported storage
factory maps allocated backing into those records. Supplied text is copied
into owned writable memory; file/resource acquisition uses actual XLoad.
Returned bytes retain the native lock and borrowed parser views remain tied
to their resource lifetime. Growth preserves the original shallow-copy and
old-record destruction ordering, rather than inventing ownership transfers.

[native-lnz-parser.js](../../../web/petz/native-lnz-parser.js) supplies `0x433450`:
writable lines, native section-header truncation, duplicate-section handling,
directives, randomized values, includes and borrowed row storage. The reached
`0x433a10` helper strips comments, not a guessed general expression language.
`#N` consumes sequential random slots, `#N.index` fills/reuses indexed slots,
`#N.letter` reads the seeded `section.field108` table, and `##` resets branch
selection. Directive randomness uses `nextNativeLnzSectionRandom()`; there is
no separate letter-table service or arithmetic-expression evaluator.
The C locale is explicit; unsupported locale, integer overflow/division and
invalid header/index behavior fail rather than silently substituting values.

[native-lnz-section-ordering.js](../../../web/petz/native-lnz-section-ordering.js)
supplies qsort/bsearch defaults. It preserves fixed slot identities while
moving the five record payload fields, native cutoffs/pivots, duplicate order
and comparator callbacks. **Runtime provenance:** the executable imports
unversioned MSVCRT, with no private runtime found. These bodies are pinned to
the verified 32-bit host MSVCRT 7.0.26100.9711, not asserted to be a 2002 CRT.
Whole sort/search overrides remain available for another verified runtime.
The runtime evidence tests require `PETZ_CRT_PATH` to name that verified
32-bit DLL; they inspect its bytes without executing it.

Browser tests compose supplied LnZ text through acquisition, parsing,
sorting, selection, source pixels and reload cleanup without loader
overrides. Node tests also cover Ballz copies, LnZ reset and last-owner release.

[native_texture_resources.py](../../../server/petz/native_texture_resources.py) builds
bounded packets of original imported breed texture resources, exposed by
`GET /api/native-texture-resources/<breed_id>`. The endpoint accepts only an
existing breed ID and no query parameters; it never accepts arbitrary local
paths. Packets preserve original BMP/DIB bytes and container, resource
name/type/language, offset and SHA256 provenance rather than converting PNGs
back into BMPs.

[native-texture-resources.js](../../../web/petz/native-texture-resources.js) validates
and loads these packets before synchronous native execution.
`loadNativeTextureResources({breedId, signal})` returns a library, module
identities and composable `hostServices` for library/resource lookup and
load/lock/free. Foreign handles are rejected rather than silently routed.
`diagnostics()` exposes load/release and library-clone balance. The bridge bounds resources,
decoded storage and outstanding handles, and rejects duplicate identities,
missing resources, malformed images and hash mismatches.
[native-resource-library.js](../../../web/petz/native-resource-library.js) supplies
the canonical Small/Large library virtual clone, handles and destructor
bodies. The provider composes `getRawMemoryLibrary`/`deleteRawMemoryLibrary`
with those bodies; borrowed resource modules are not freed or given invented
reference counts. The host supplies explicit library-object and pointer-vector
allocation/free services using the exported storage factories:
`allocateNativeResourceLibraryObject`, `freeNativeResourceLibraryObject`,
`allocateNativeResourceLibraryPointers`, and `freeNativeResourceLibraryPointers`.
Global state,
platform allocation and disk IO remain host responsibilities.

The same bridge exposes original LnZ bytes through
`GET /api/native-lnz-resources/<breed_id>` and
`loadNativeLnzResources({breedId, signal})`. This endpoint also accepts only
known breeds and no query parameters. Its packet identifies the entry LnZ and
preserves the original resource inventory rather than synthesizing text.
Browser coverage loads the original Alley Cat `AC` resource, follows
`AC -> CATMASTER` through native resource acquisition and directive parsing,
and verifies resource, clone and allocation cleanup. The fixture reserves two
resource records before loading; it does not hide native shallow-copy growth
semantics or claim coverage of juvenile chains. It also exercises the geometry
consumers below against the parsed original rows with owned component storage.
Missing named resources and ambiguous entry selections remain explicit errors.

[native-lnz-loading.js](../../../web/petz/native-lnz-loading.js) supplies the outer
`0x470390` loader and `0x470570` section-consumer orchestration through
`0x4721e9`, preserving native ordering and live-state/error behavior.
All16 listed geometry consumers, clothing loading/parsing and fur-section
acquisition/parsing have recovered defaults. Their reached platform and world
dependencies still require actual owners.
The startup chain `0x57d920 -> 0x4c7700 -> 0x470390` runs through
[native-pet-lnz-loading.js](../../../web/petz/native-pet-lnz-loading.js) by default.
It selects the original breed/seed, prepares the descriptor libraries, replaces
three owned library clones, loads adult then juvenile definitions, and publishes
the adult seed after the juvenile load. The little-one name helper retains the
last-backslash rule and native forward copies. Clothing validation uses the
original unsigned saved-version threshold; geometry reload precedes its error
notification and the final sound load. Clothing reconstruction defaults to
[native-pet-lnz-clothing.js](../../../web/petz/native-pet-lnz-clothing.js), backed by
[native-lnz-clothing-descriptors.js](../../../web/petz/native-lnz-clothing-descriptors.js).
It rebuilds adult clothing from saved slots1..17 and deep-copies it to juvenile,
retaining exact typed copy-construction, validity and ownership behavior.
The known pet vtable defaults geometry reload to
`0x57da00` in [native-pet-lnz-geometry.js](../../../web/petz/native-pet-lnz-geometry.js).
It computes the age weight, runs the owned adult copy and native averaging,
updates the two Fudgers, rebuilds Ballz and publishes the final scale fields.
Ballz node/world services remain reached boundaries; this does not yet create
the main application's native actor. Appearance restoration (`0x457870`)
defaults to [native-ballz-appearance.js](../../../web/petz/native-ballz-appearance.js),
including both native clothing restoration scopes, saved color overrides,
texture replacement and original exception cleanup.

Geometry reload uses [native-ballz-header-data.js](../../../web/petz/native-ballz-header-data.js)
for signed BHD sizes and cached-frame content purge, then the existing base/added
initialization helpers. [native-lnz-added-storage.js](../../../web/petz/native-lnz-added-storage.js)
provides live views over the parser's fourteen-DWORD added definitions and
three-DWORD projection rules, so initialization, sizing and pose consumers share
the same bytes. Clothing container attachment/removal in
[native-lnz-clothing-attachment.js](../../../web/petz/native-lnz-clothing-attachment.js)
owns texture clones and bindings and dispatches the typed flat/added bodies.
Flat attachment retains original scalar/paint/line backups and masks. Added
attachment uses native geometry insertion, transform and removal, including
hole reuse and count/publication quirks. Per-ball texture consumers retain raw
allocation identities while indexing their shared pointer views. These defaults
still require actual actor storage, allocation, image and world services.

[native-pet-utility-sprites.js](../../../web/petz/native-pet-utility-sprites.js) supplies
the earlier `4d0a10` bootstrap stage, including utility construction/init and
registry admission. IDs, intrusive references and registry traversal share the
existing owners. The reference is embedded in the constructed object, not held
through a separate pointer. Scene insertion/removal/order
uses [native-scene-membership.js](../../../web/petz/native-scene-membership.js), preserving
temporary intrusive owners, live vector traversal and native exception cleanup.
The recovered UpdateInterface/Host constructor and Oberon manager compose with
utility admission. [native-area-construction.js](../../../web/petz/native-area-construction.js)
adds the actual Area and hidden Crib constructors and initialization; registration
uses native intrusive references and manager-vector growth. All31 Area records
retain copied scratch bytes and their nested owners. Crib is registered without
becoming the current scene. Interactive ENV loading, full Area destruction,
nonnull held-object notifications and reached shared base-constructor exception
cleanup remain explicit.

[native-runtime-memory.js](../../../web/shared/native-runtime-memory.js) supplies one
size-agnostic allocation/handle owner. Callers provide initial bytes; only
GMEM_ZEROINIT clears them. Explicit actor, PetzInfo/LnZ, XMemory, clothing,
texture and stack views alias those bytes. Pointer copies preserve allocation
identity, interior views cannot free roots, and checked access rejects freed
storage. The actual PetSprite-through-three-LnZ constructor chain runs without
constructor substitutions. Script initialization, queue writes, selector reads
and stack switching use actual shared pointers. Save/restore copies the native
18-DWORD header and word buffer into owned allocations, retaining callback-driven
depth reloads and partial-failure effects. [native-stack-destruction.js](../../../web/petz/native-stack-destruction.js)
releases saved pairs, word storage and optionally the stack owner in native order.
Borrowed stack storage has explicit lifetime and stale-token checks; Area scratch
and registration use it. Other transient reference consumers still need review.

Raw-frame pointers into a locked BDT group (`getRawFramePointer`) are cached
per group header, offset and ball count. Each pointer view ends at its own
frame boundary: 14 bytes, then 10 per ball, the i16 trailer count, and 4 bytes
per counted size change. A view that ran to the end of the group would make the
fixed-capacity `sizeChanges` array build one accessor row per remaining DWORD;
dynamic ball sizing reads that array on every pose, so the cost would be
quadratic in group length (about 726 MB of row accessors after 3,000 updates of
a natural two-pet observation, measured before the boundary was applied).

Group frame counts are read-only and frames are contiguous, so every row a
consumer can reach is unchanged. The fallback is the group end in two cases: a
negative count, or a count that would run past the group. An explicit `end`
argument is still honored.

Reference-link temporaries are plain `{field4, field8, fieldc}` nodes without an
allocation. They model native automatic objects such as the Case reference
(`caseReference`/`shelfHere`), scene-membership add/remove links and
scene-change vectors. Their pointer tokens are counted per heap slot written
through `writePointer`. When the last such slot is overwritten or its allocation
is freed, the token is released. Without that count the runtime's token table
holds every retired temporary forever, together with the sprite at its `+c`: a
natural two-pet session then keeps each footprint created during the run alive
after it is destroyed, and the JS heap grows by about 1.2 MB per world update
after garbage collection (measured before the count was added; the session ran
out of memory after about 3,700 updates).
- Values passed to the exported `token()` stay pinned.
- Slots changed only by raw byte copies keep their hold, so a copied token
  is never released early.
- Resolving a released temporary token fails explicitly.

Native allocation counts, stack frames and the observed behavior are unchanged.
The oversized raw-frame views found in that investigation are corrected by the
frame bounds described above. The [bounded memory regression](../testing/soaks-and-long-sessions.md#memory-growth-checks)
covers one pet after warm-up; sustained multi-pet application memory remains a
separate validation requirement.

[native-oberon-construction.js](../../../web/petz/native-oberon-construction.js) owns the
recovered static manager constructor/destructor and four vectors. `66a820`
is an accessor onto manager+10, not duplicate current-scene state. Static bytes
are explicitly registered as borrowed storage. World phases traverse the same
raw scene vectors and default ordinal collector used by admission. Composed
tests distinguish constructed hidden Crib from an interactive Area loader;
none of these factories installs a scene or native owner in app.js.

[native-shell-construction.js](../../../web/petz/native-shell-construction.js) supplies the
actual shell constructor/destructor, options constructor and three global owners.
It preserves sparse initialization, module-vector ownership and native exception
cleanup. Its explicit binder requires caller-owned global cells. Display queries,
work-area scratch, module paths, directory operations, time and randomness remain
platform inputs; construction does not install an application runtime.

[native-ballz-storage.js](../../../web/petz/native-ballz-storage.js) projects the actual
Ballz owner, frame cache and Cartesian storage. Original CAT BHD and STBL resources
compose through SetStateMachine using the full PetSprite constructor, raw
global state machine, cleanup, Ballz initialization, selectors and eleven stacks.
Image-data, cache-reference and bitmap storage likewise use the common heap;
original HAIR6 tests decode pixels, build palette variants and release all owners.
Original Alley Cat breed loading completes after STBL/CAT BHD startup through
adult/juvenile LnZ parsing, textures, age blending, Ballz rebuild and sound-name
loading on this heap. The composition uses explicit platform/audio operations
and returns resource ownership to its pre-breed baseline. Live application,
rendering/audio backends and save-file loading remain separate dependencies.

[native-pet-script-loading.js](../../../web/petz/native-pet-script-loading.js) supplies
`47d910` with original SCP signature/header checks, overlay replacement/append,
combined command storage, three transition matrices and SetAction/reset dispatch.
Normal/base action views alias32-byte records and the command pool retains its
native DWORDs. Original CAT tests continue from STBL/BHD startup through this
loader, recovered virtuals and XMemory destruction on the same heap.
The concrete breed adapter supplies the real Fudger reset and queue operations;
heap actors read the live Ballz/source/LnZ chain during stack reset. The Alley
composition loads CAT and AC scripts with these operations and the production
resource provider, rather than substituting reset/queue callbacks.

[native-pet-startup-info.js](../../../web/petz/native-pet-startup-info.js) supplies `57ea30`:
breed-registry selection, intrusive PetzInfo replacement, unmatched initialization
and appearance restoration. It does not read a save file.
[native-pet-new-info.js](../../../web/petz/native-pet-new-info.js) supplies `57e7d0`'s sparse
initialization,120-row trick history, timestamps and vector ownership. Executable
Pet/Cat/Dog base tables retain their `_purecall` at virtual46c; concrete breed
modules supply the actual breed values. These factories do not activate app.js.

[native-breed-startup-values.js](../../../web/petz/native-breed-startup-values.js) verifies
the bytes of all32 shipped breed modules before exposing virtual46c startup
values and their inherited Personality getter. Module-owned vtable identities
avoid collisions between DLL preferred addresses; installation remains explicit.
[native-breed-dispatch.js](../../../web/petz/native-breed-dispatch.js) binds verified
inherited startup methods to those identities.
[native-breed-genome.js](../../../web/petz/native-breed-genome.js) implements each shipped
module's local Genome override, including copied masks, color branches and
Poodle's distinct sequence. Concrete14/18 predicates preserve Bunny/Pig's false
results. The adapter does not substitute the base Genome body for these overrides.
[native-breed-construction.js](../../../web/petz/native-breed-construction.js) supplies
the actual GetSprite factory for all32 modules: zeroed PetzNew allocation,
Cat/Dog/Pet construction, module-owned root and four secondary tables, displaced
Bunny/Pig/Sheepdog virtual heads, LoadInfo copying and descriptor modes1..4.
`createNativeBreedConstruction(module, bytes, heap, world)` verifies the shipped
module, returns its explicit host services and exposes `getSprite(loadInfo, library)`.
Host dispatch includes the verified Area/AlpoSprite casts and option methods;
this is not arbitrary RTTI or general multi-receiver virtual dispatch. The factory
does not run InitPetSprite, world admission or the complete actor destructor.

`/api/native-startup-resources/<breed-id>` and
`loadNativeStartupResources` in [native-texture-resources.js](../../../web/petz/native-texture-resources.js)
deliver original BHD/SCP/TXT alongside the existing LnZ/BMP resources. The same
canonical module identities and resource leases serve all these loaders. The
packet includes complete breed bytes as inert verification input; dispatch
performs the shipped-module SHA pin, and no original machine code executes.
Resources are acquired before synchronous native startup; STBL stays in its
separate verified application provider. BDT frame groups are outside this packet.

Startup scope preserves the missing Bunny COTTONGREY texture as an absent resource,
so native lookup/failure handling determines its result. It also retains both
Poodle PD and RAW_PD adult definitions: `lnz.entries` lists candidates and
`lnz.entry` is null when there is more than one. Native startup must supply its
actual linez path; the transport does not pick an ambiguous entry. Texture rows
are parsed from the selected original LnZ. Existing texture-only and single-entry
LnZ endpoints retain their stricter contracts.
[native-pet-trick-selection.js](../../../web/petz/native-pet-trick-selection.js) implements
`57a2f0` and its15 decision tables.
[native-trait-mapping.js](../../../web/petz/native-trait-mapping.js) supplies `4b8b40`, the
live Personality/attitude lookup and DataValue copy/decay helpers, retaining
source/local decay order, sparse fields and unsigned clock arithmetic.

[native-pet-identity-info.js](../../../web/petz/native-pet-identity-info.js) supplies the
TextInfo/CommentInfo/AncestryInfo constructors and owned string operations.
Raw GUID bytes, sparse padding, allocation publication and repeated source scans
retain their original order. Bootstrap uses these bodies by default.
[native-pet-biorhythms.js](../../../web/petz/native-pet-biorhythms.js) supplies `57db10`:
nine live trait configurations, recent-save retention, age setup and conditional
random initialization. It preserves the original6-before5 configuration order.
Its value setter handles the modes installed by this loader; an external callback
that changes a trait to timed mode3 must provide that setter explicitly.
[native-pet-drama-startup.js](../../../web/petz/native-pet-drama-startup.js) supplies `4bc160`
and its32-byte-entry vector growth. Native reentry appends three more entries but
still updates the first three slots. Nested integer vectors own their allocations;
uncopied trailing fields are cleared during growth, as in the original.
[native-pet-matchmaker.js](../../../web/petz/native-pet-matchmaker.js) supplies `52ab70` and
its age, mating-history and fertility predicates. Trait values use `4b8ca0`'s
unmapped signed sum. The recent-mate predicate requires a different GUID from
its target and captures the last history record before consulting the clock.

[native-genome-startup.js](../../../web/petz/native-genome-startup.js) supplies the Genome,
chromosome and Allele constructors, gene creation and attitude factories, plus
Genome/Chromosome and sprite/behavior descriptor destruction. Destruction retains
captured counts/arrays, final live pointer reloads and native exception ownership.
[native-genome-lnz.js](../../../web/petz/native-genome-lnz.js) owns the temporary juvenile
LnZ selection and teardown, including actual raw-resource existence checks.
[native-genome-phenotypes.js](../../../web/petz/native-genome-phenotypes.js) supplies body
phenotype lookup and its code-initialized palette/material tables. File access,
stack scratch and the live palette remain platform inputs.
[native-personality-startup.js](../../../web/petz/native-personality-startup.js) and
[native-relationship-manager.js](../../../web/petz/native-relationship-manager.js) own the
Personality reference and actual relationship identity/category/value vectors.
Learning constructs and destroys the real temporary GoalToken, preserving its
borrowed stack references and native exception cleanup. These defaults close
component dependencies; they do not install an authoritative actor in app.js.
An original Alley Cat integration test composes the actual concrete Genome
override with new-pet initialization, all120 trick rows,41/22 attitude factories,
Personality construction/self-learning, biorhythms, Drama and Matchmaker. It
supplies platform scratch, UUID, file and audio operations explicitly. Temporary
LnZ teardown balances its resource and heap ownership. The test constructs
the concrete breed through GetSprite and uses the production resource packet,
without grafting installation-file BHD/sound/module bytes onto the provider.
It releases Genome, attitude descriptors, Personality, RelationshipManager and
Drama through recovered destructors. Relationship cleanup preserves intrusive
reference unlinking and native unwind order. Complete initialized-Alley disposal
is covered by the [PetSprite teardown regression](shutdown-and-teardown.md#petsprite-teardown-composition),
including PetzInfo, inherited bases and shared-world ownership accounting.

The native admission defaults register the actor with Oberon and transfer it
to the live current scene, preserving removal, reference links and ordinal updates.
[Startup world references](../../../web/petz/native-pet-startup-world-references.js) supply
the real cursor getter and owned case references; the separate
[cursor constructor](../../../web/petz/native-cursor-construction.js) preserves its native
virtual bases without publishing or initializing a singleton.
[Entrance positioning](../../../web/petz/native-alpo-draw-point.js) preserves wrapped signed
rectangle midpoints, dirty propagation and clipping order. Unknown parent/scene
virtuals remain explicit dispatch requirements.

Stored actions and transition lookup consume the same mutable heap action
records and graph allocations populated by SCP loading. Concrete breed dispatch
connects the startup UAction to those queue operations; supported UAction mappings
remain the recovered set in `native-petting.js`. This does not supply the whole
action scheduler or unrecovered UAction mappings.

[PetzInfo owned-record destruction](../../../web/petz/native-petz-info-owned-destruction.js)
adds trick-memory and recursive ancestry cleanup to the recovered owner sequence.
[LnZ destruction](../../../web/petz/native-lnz-destruction.js) supplies the individual and
three-LnZ aggregate destructors, including reverse row destruction and native
exception cleanup. The containing receiver remains allocated. Non-null CRT streams
and unknown resource virtuals still need their platform/native services; these
methods are not a complete PetzInfo or actor destructor.

[native-sound-startup.js](../../../web/petz/native-sound-startup.js) supplies `48ba90` and
mixer construction `42ec40`. [native-sound-list.js](../../../web/petz/native-sound-list.js)
supplies `48bd50`, using shared XMemory resource loading and
[native-memory-lines.js](../../../web/petz/native-memory-lines.js) for `fgets`/rewind.
Sound-name lookup uses those same defaults. Header validation, first-blank-line
termination, the development path's `_strrev` sequence, live count/memory order,
native Exceptf cleanup and the final warning outside that catch are retained.
Original Alley Cat ACSND covers623 names and balanced owners through one raw heap.
[native-sound-mixer.js](../../../web/petz/native-sound-mixer.js) supplies actual mixer storage,
the80-entry static buffer-pool views, initialization `42eeb0`, stop `42ed80`, destruction `42ece0`, and
deleting wrappers `42ecc0`/`48bd20`. Cleanup preserves live counts, callback order,
timeout termination, all64 event closes and the native un-cleared pool pointers.
Initialization preserves65 event publications, COM/device capability queries,
primary-buffer creation and PCM format/play ordering, including native exception
prefixes. Reached platform/thread/COM operations remain explicit backend services;
these tests do not verify audible playback or a main-game audio owner.

[native-lnz-copy.js](../../../web/petz/native-lnz-copy.js) supplies `0x473100`, including
owned clothing/fur/adjustment replacement, texture and paint copying, retained
pose assignment and section cleanup. It needs actual contiguous byte backing
aliased to the numeric LnZ fields; sparse objects cannot reconstruct padding.
[native-lnz-average.js](../../../web/petz/native-lnz-average.js) supplies `0x473500` and its
paint, movement, added-ball, projection and adjustment helpers. Signed wrap,
truncation, extended floating-point exponents, mismatches and live warning
callbacks retain their original behavior. Integration tests run the actual
copy before blending and verify allocation ownership and untouched bytes.

[native-pet-lnz-libraries.js](../../../web/petz/native-pet-lnz-libraries.js) implements
`0x4c6e60`, including Large-library construction/addition, live descriptor
iteration, temporary breed sprites, fallback-library selection and native unwind
behavior. Registry lookup, actual breed-resource acquisition/casting and fallback
ownership remain host responsibilities. The original missing-breed diagnostic
prepends the separator only to the first missing name; tests preserve that quirk.

`initPetLnzInfo` (`0x4c7680`) remains a separate cleanup operation. Its default in
[native-pet-lnz-cleanup.js](../../../web/petz/native-pet-lnz-cleanup.js) releases descriptor
and member libraries, resets all three members, drops retained Ballz references,
clears section resources, then visits the live gated auxiliary aggregates.
Descriptor vectors and embedded identities survive cleanup. Tests compose these
defaults with real LnZ constructors, resource-library operations, lower loading
and reference ownership, and check mutation prefixes on failure. Whole-operation
overrides remain available. This is startup reconstruction, not an application
actor or a claim of complete game integration.

[native-pet-state-names.js](../../../web/petz/native-pet-state-names.js) supplies the
startup `0x48fd10` default for global `STBL/3000` (two entries) and pet
`STBL/1000` (86 entries). It retains two registered numeric XMemory owners,
loads the original NUL-separated names and constructs the native offset table.
Only the first allocation/load/lock has the original ErrorType catch; later
failures preserve reached ownership and locks. The direct numeric-ID loader
`0x442460` in [native-memory-resource-loading.js](../../../web/petz/native-memory-resource-loading.js)
uses the first library module or the live application module, preserves binary
bytes, and releases the source resource after copying. This is distinct from
XLoad's pathname resolution and text conversion.

Verified state-name data is imported separately from executable code and exposed
through [native-state-name-resources.js](../../../web/petz/native-state-name-resources.js).
Its module identity and resource leases compose with caller-owned platform memory;
it does not invent shell globals or allocation success. Browser tests exercise
both original tables through these defaults and explicit XMemory release.

[native-lnz-added-balls.js](../../../web/petz/native-lnz-added-balls.js) supplies `0x472880`
and its texture fixup `0x46e5e0` as the lower loader's default. It copies the
original scalar/texture/category fields, clears missing or out-of-range texture
indices against the loaded texture list, clears
unused paint counts and recomputes morph counts. Overlapping backing, signed
endpoint arithmetic and native read/write order are retained. Its texture
fixup is also shared by the base-ball and color-override consumers.

[native-lnz-add-ball-sections.js](../../../web/petz/native-lnz-add-ball-sections.js)
implements `[Add Ball]` and `[Add Ball Override]`. Definitions use14 DWORDs;
the seventh input column is discarded scratch. Each reached row receives the
original defaults, color aliases and one-level parent-coordinate flattening.
Optional columns retain the original EOF gates, flags and morph counters.
Overrides change only XYZ and preserve their reused relative-index scratch.
The override body begins at `0x47197c`; `0x471978` lies inside the preceding
branch instruction. Callers supply real `field15110` backing; untouched words
are not initialized by these consumers.

[native-lnz-ball-info.js](../../../web/petz/native-lnz-ball-info.js) implements
`[Ballz Info]` and `[Color Info Override]`. Base rows reset the original512-slot
fill/outline/width/group arrays, copy alternate colors and compute available
groups before parsing. Both consumers run the shared texture fixup afterward.
Overrides preserve optional-column sentinels, base/added routing and native
failure order. Tests include all67 original cat and dog base-ball rows.

[native-lnz-lines-paint.js](../../../web/petz/native-lnz-lines-paint.js) implements
`[Linez]` and `[Paint Ballz]`, including packed byte adjacency, omissions,
line defaults, paint-vector growth/shrink and texture-version routing.
Paint allocations contain live0x90-byte records. The platform supplies28 bytes
of XColor scratch because the original copies three unwritten padding bytes.
The outer loader passes the preceding whisker-loop index into the paint parser:
a failed first parent extraction retains that actual stack value.
The shared [native-lnz-float-stream.js](../../../web/petz/native-lnz-float-stream.js)
implements the pinned legacy CRT double scanner, including its28-byte token
limit and destination retention. Incomplete-exponent putback still needs an
uninitialized native scratch byte and fails explicitly. Zero paint directions
retain native negative-indefinite NaNs rather than receiving a fallback vector.
The parser and age interpolation share [direction normalization](../../../web/petz/paintball-direction.js).
It preserves the startup 53-bit significand precision and
extended x87 exponent range, including the separate final subnormal store.
Windows tests compare exact output bytes against the recovered x87 arithmetic
sequence for extreme magnitudes, signed zero, infinities and256 seeded finite
bit-pattern samples; ordinary resource checks remain unchanged.

The original Alley Cat browser fixture composes added definitions, line rows,
base/color overrides, paints, added-ball copying and group availability after
actual AC/CATMASTER acquisition and randomized directive parsing. The same parsed
sections drive fur parsing, deep copy, finalization and deletion, with exact
checks for all six original markings. It checks
untouched backing, source columns, normalized directions, scratch padding and
balanced paint ownership. Texture slots are deliberately unloaded in this
component fixture, exercising native invalid-texture repair; it does not claim
complete image, actor or rendering startup.

[native-lnz-clothing-loading.js](../../../web/petz/native-lnz-clothing-loading.js)
supplies the `0x42aa50` adjustment constructor by default. It initializes18
24-byte records, preserves padding, recognizes17 exact category names and uses
the shared integer/double readers. Unknown names retain the original index18
out-of-allocation boundary.

[native-lnz-clothing-construction.js](../../../web/petz/native-lnz-clothing-construction.js)
supplies `0x429820` and deleting destructor `0x474e50` as loader/reset
defaults. Flat/added records retain their original layouts, deep texture ownership,
vector growth, category removal and native unwind behavior. Generic byte-backed
vectors preserve original allocation identities; the root uses caller-owned
`0x218` backing. Startup records have null pet bindings. Bound-pet attachment and
detachment remain separate unfinished runtime operations.

[native-lnz-clothing-resources.js](../../../web/petz/native-lnz-clothing-resources.js)
supplies `0x425a30`: exact category names, delimited resource names, lowercase
`none` removal, species seeds, temporary sections and Small-library ownership.
It scans mismatched resource rows until a matching category or false AL result.
Failed reloads preserve the native result check against the record's existing
category.

[native-lnz-clothing-flat.js](../../../web/petz/native-lnz-clothing-flat.js) and
[native-lnz-clothing-added.js](../../../web/petz/native-lnz-clothing-added.js) supply
the typed geometry parser defaults. They consume the selected section's category,
texture and geometry blocks, sharing the original line and paint scanners.
Flat parts own nested paints and compact their vectors to the original exact
counts. Added clothing retains its56-byte reused scratch,40-byte line records,
dimension defaults and remaps. The flat parser requires actual `0x14c` scratch
backing on its first geometry row; the added parser needs supplied56-byte scratch
only when lines precede all added-ball rows. Unread fields and copied padding
remain native data, not guessed defaults.

[native-module-loading.js](../../../web/petz/native-module-loading.js) supplies `0x479470`
and `0x479330` path resolution. It preserves live-global reads, low-byte flags,
the `GetDLLVersion` presence check, rejection cleanup and native error publication.
The browser provider in [native-clothing-resources.js](../../../web/petz/native-clothing-resources.js)
supplies verified imported CLZ/BMP resources, module references and export
metadata through the allowlisted clothing catalog/resource APIs. Its explicit
module registry shares the common Rez identity with breed resources and shell
globals. No original DLL is executed. A filename changed
during rejection cleanup can reach the original string-copy truncation bug;
that path requires explicit error-buffer backing and preserves the distant NUL
store. Main-loader tests cover module resolution, mismatched category scanning,
both geometry parsers, deep copies and balanced reset cleanup.

[native-module-unloading.js](../../../web/petz/native-module-unloading.js) supplies the
original deferred module queue: Small-library destruction appends actual module
handles, `0x46d170` releases them at the flush, and the exit destructor frees only
queue storage. The host must supply the real shared queue and exit registration;
it must not turn deferred release into immediate unloading. Clothing container
copy construction (`0x4296b0`) also preserves vector ownership, zeroed masks,
binding resets and native exception cleanup.

[native-lnz-fur-finish.js](../../../web/petz/native-lnz-fur-finish.js) supplies `0x46bab0`
and both marking-filter passes after loader publication. It retains explicit
area/group precedence, palette-band filtering, paint flags/padding, vector
allocation and partial failure mutations.
[native-lnz-fur-parser.js](../../../web/petz/native-lnz-fur-parser.js) supplies
`0x46ac70` for areas, pattern balls, markings and both factors.
[native-lnz-fur-lifecycle.js](../../../web/petz/native-lnz-fur-lifecycle.js) supplies
`0x46a7d0` loading/copying and `0x474e70` deletion by default. Generic allocation
views preserve original owners and nested padding. Colon marking tokens require
four explicit scratch bytes: the original initializes only the low flag byte.
The copy deliberately retains the original factor bug, copying source `8c` into
both destination factors. Temporary cleanup, publication order and partial-copy
failure behavior follow the native unwind tables. Main-loader tests compose
parsing, finalization and reset with balanced ownership; this does not yet
establish full actor startup.

The outer loader defaults to the actual `0x433dd0` numeric-pair reader for
head rotation/tilt limits, eyes and eyelid color. It shares the pinned-host
legacy CRT scanner with texture rows: autobase integers, the 15-byte token
limit, saturation, optional commas and failed-extraction destination retention
are preserved. Row availability, not successful numeric conversion, determines
the returned boolean. The third native argument is unused. Selected-row cursor
advancement and completed writes survive later failures; the borrowed stream
is destroyed on completion or unwind. An explicit C parser locale is required,
and the existing whole-reader override remains live and synchronous.

`[256 Eyelid Color]` applies the original `0x474bd0` definition-color
aliases and stores both primary/cached colors, while preserving the pair's
second member. Its alias helper is shared with paintball definition colors,
not the different runtime circle-color mapping. `[Omissions]` clears exactly
512 bytes and then marks each selected integer index. Invalid indices remain
explicit memory-boundary errors, without undoing earlier writes or publishing
successful loading. A supplied section-consumer override still replaces these
defaults; unavailable backing and uninitialized scratch remain explicit boundaries.
Tests pin the original reader/consumer bytes, corroborate numeric pairs against
the installed x64 legacy CRT, and read the real Alley Cat eyelid row through the
imported-resource/browser pipeline.

`[Head Shot]` defaults to its original `0x4708f8..0x4709ec` consumer.
Its destinations alias the live 77-DWORD Cartesian pose at `field30dc`;
the pose object, retained owner and all unrelated words remain unchanged.
The loader copies the default point scale, reads seven decimal scalar rows
and three legacy numeric-pair rows, preserving the native rotation/destination
order. The first four scalars share one scratch DWORD: missing later rows
reuse its last value, whereas unread direct destinations retain their own
values. A final zero/zero pair does not clear the existing coordinates or flag.

Truncated input preserves the native scratch-cell quirks rather than receiving
invented zeros. The final pair reuses the last head-limit descriptor's name
pointer (`0x640e28`) and receiver-relative pointer (`lnz + 0x35b8`).
If extraction leaves that second cell unwritten, the synchronous
`getNativeLnzLoadingAddress(lnz)` service must supply the actual nonzero uint32
receiver address, not an opaque identity token. Complete pairs need no address
service. An unavailable first scalar encounters a genuinely uninitialized
scratch DWORD and requires the existing whole-consumer override instead.
Errors preserve completed pose stores and row advancement without publishing
successful loading. Tests pin the original consumer and descriptor reuse,
check partial/failed extraction and full pose-buffer preservation, and load all
ten original Alley Cat Head Shot rows through the CSP browser parser. Browser
coverage includes the inline-comment header, original point scale of 110,
signed pose aliases and retention of a pre-existing eye target for the
original zero/zero final pair.

`[Thin/Fat]` defaults to its original `0x470ddd..0x470ed6` consumer.
It clears exactly 512 signed DWORDs in each of the thin/fat tables, then uses
three legacy integer extractions per row with the native `0x42aea0` optional
comma/whitespace operation. That operation is shared with the pair and texture
readers rather than introducing a separate numeric grammar. Duplicate rows
overwrite only successfully extracted cells; missing columns retain earlier
values, while a malformed numeric token can write zero before setting failbit.
An unwritten or out-of-range index is never dereferenced after failed
extraction. Actual out-of-range writes fail explicitly, preserving completed
clears, rows and cursor advancement without publishing success.
Absent sections leave the existing tables untouched, and explicit consumer
overrides still take precedence. Browser coverage loads all 25 original Alley
Cat rows and checks SHA256 hashes of both complete 512-entry tables. This
implements the definition consumer, not the remaining whole-game startup.

[native-lnz-movement.js](../../../web/petz/native-lnz-movement.js) supplies the native
`[Move]` and `[Project Ball]` consumers (`0x470f3c..0x47108b` and
`0x4710ac..0x4711e1`). Move records contain five signed DWORDs:
ball, x/y/z offsets and relative ball; the last member defaults to the first
only on the native EOF path. Projection records contain three signed DWORDs,
with the added-endpoint flag computed against the live base-ball count.
The loading-storage adapter supplies sparse 512-record backing for both
regions, because native construction/reset do not initialize those words.
Reset preserves their identity and contents while resetting counts and the
projection flag. Uninitialized reads and writes beyond exposed backing fail
explicitly; no zero-filled substitute or silent truncation is provided.

[native-lnz-whiskers.js](../../../web/petz/native-lnz-whiskers.js) supplies
`0x471b31..0x471c97`. It clears the 16-definition buffer and 512-record
adjacency buffer, parses endpoints, obtains the second endpoint's outline,
and appends packed whisker indices to the first endpoint's adjacency.
The later outer-loader outline fixup remains intact, including when the
section is absent. Equal endpoints are not an input terminator, and the
original parser does not enforce a 16-row limit. The adapter reports an
explicit boundary at seventeenth-row cross-field corruption rather than
silently accepting or clipping it; adjacency overflow within the exposed
backing retains native write behavior.

[native-lnz-scalar-overrides.js](../../../web/petz/native-lnz-scalar-overrides.js)
supplies the shared `0x472efd..0x473069` body for ball-size, fuzz and outline-color
overrides. Its native virtuals select destination addresses, not numeric
transforms: outline colors are not passed through the definition-color alias
map. Base fields and added-definition members 9, 6 and 5 retain their live
backing. Scratch reuse, mutation of an added index to its relative value,
signed comparisons, DWORD wrapping and partial writes are preserved.
There is no added-count gate, table reset or wildcard expansion.

These consumers reuse the existing selected-row cursor and legacy integer
scanner, require the explicit C locale when parsing, and retain live whole-
consumer override precedence. Node regressions cover outer-loader integration,
backing lifetime and failure-before-publication; byte evidence pins the
original consumers and helpers. Browser coverage checks the original Alley
Cat Move, Project Ball and size-override rows after variation parsing, plus
all six inherited CATMASTER whiskers and their complete packed adjacency.
Add Ball, Linez, Ballz Info, Color Info Override, Add Ball Override and Paint
Ballz also have the defaults described above, as do bound-pet clothing attachment
and appearance adjustment. Sound device/backend and remaining platform/world
startup services are explicit boundaries. These definition consumers are
not a completed gameplay pipeline.

[native-lnz-ball-groups.js](../../../web/petz/native-lnz-ball-groups.js) supplies
`0x46e720` with its `0x48afb0`, `0x46e820` and `0x48b180` helpers. The outer
loader uses this default before named body-type loading, while retaining the
live synchronous `updateNativeLnzLoadingBallGroups` override. This is body
category setup at `field74`, not the fifteen palette-color groups at `fieldf7d4`.

Stock species copy the original 67 cat/dog categories; unknown species retain
their existing values. Added category zero inherits from its parent, after
which omissions clear only added categories. Class-8 added balls then walk
their packed byte line-index lists in reverse, keeping the last eligible
neighbor visited and skipping classes 1 and 8. Reads observe earlier updates,
and the resulting category is written back into each added definition at
word 10 of its 14-DWORD record, not its separate morph-group word 11.
Whiskers subsequently force endpoint category 14, even for omitted added
balls, and stop at equal endpoints or exactly 16 records. Finally, all 21
category counts and the head count are rebuilt using the shared native head
flags.

The implementation uses canonical flattened LnZ backing, preserves the native
packed-byte adjacency interpretation and does not invent a per-record 36-byte
cap when additional backing is exposed. Invalid accesses fail when reached,
preserving preceding writes. Evidence pins all four bodies and both species
tables; tests cover complete table hashes, inheritance, reverse traversal,
whisker ordering, count boundaries and partial failures. Browser coverage
checks the stock cat table selected by the imported breed's species metadata;
the separate component checks also load original added-ball/line geometry.
Named body-type overrides (`0x48b100`) also have a recovered default in
[native-lnz-loading.js](../../../web/petz/native-lnz-loading.js). Species zero enables them
without reading the version; other species require a signed LnZ version above
one. All 19 exact section names are visited in native category order, not file
order, with no named section for category 16. Later categories win when the
same ball is listed more than once. Each row uses the existing decimal `atoi`
reader, not the pair reader's autobase or a comma-separated index-list grammar.

Assignments affect `field74` only: named overrides can supersede whisker
categories without rewriting stored added definitions. Allocated indices
outside the active ball count are permitted; out-of-bounds writes fail
explicitly after retaining earlier assignments and cursor advancement.
`countNativeLnzBodyAreas` is shared with group setup and runs even when the
version gate skips every section. A parsing/write failure does not run an
early recount. The live synchronous `loadNativeLnzLoadingBallTypes` override
still replaces the whole routine, with no default recount appended afterward.
Tests pin the names and gate instructions, exercise all named categories and
failure ordering, and compose explicit test override text through the native
parser in the original-resource browser fixture. Clothing/fur initialization
and reached startup services are unfinished.

[native-palette-state.js](../../../web/petz/native-palette-state.js) reconstructs application
palette lifecycle and lookup-table initialization. Its source is the original
`BMP/PALETTE/1033` resource from the verified executable, with `OUT/PAL/1033`
as the native fallback. It copies the 1024 palette bytes at BMP offset 54;
an unrelated breed or texture palette is not a substitute.
`createNativePaletteGlobals`, `createNativePaletteState` and
`installNativePaletteServices` expose shared live palette/table services.
Palette updates deliberately retain already-initialized lookup tables.
Platform information/screen contexts, system colors, palette objects and
allocation services remain explicit, including on a successful 32-bit BMP load.

[native_palette_resources.py](../../../server/petz/native_palette_resources.py) and the
[asset tree's packet recipes](../../../tools/petz/assets/packets.json) preserve just those two resources in
a verified 6098-byte data bundle. `GET /api/native-palette-sources` and
[native-palette-resources.js](../../../web/petz/native-palette-resources.js) deliver and
validate that project-local data before synchronous native execution. There is
no original-installation dependency in imported mode. Browser coverage exercises
the real source bytes, native state/table initialization and complete cleanup
under CSP, using observable test-platform services rather than claiming a
production Win32 palette/DC implementation. See
[palette bundle upgrades](../../setup/assets-and-running.md#original-application-palette).

A browser regression fetches an actual imported Alley Cat packet, loads
`HAIR6.bmp` through XLoad with disk access disabled, verifies its original
SHA256, then constructs, decodes and releases a source texture through real
library cloning. It checks every output pixel and all five nested clones:
two at construction, five created/three deleted after source loading, and
five deleted with zero outstanding after last-owner destruction.

The outer LnZ loader, original LnZ resource provisioning and complete native platform/world providers still need
connection to the application. This removes texture-copy/cache and supported
source-decoding callbacks, not the need for original resource providers and
the remaining conversion branches. Startup composition tests cover BHD sizes,
frame allocation, per-ball texture ownership and shared image identities;
clothing tests cover replacement and frame invalidation. These tests do not
establish that the main application has playable or correctly rendered pets.

[native-pet-startup.js](../../../web/petz/native-pet-startup.js) implements four startup
stages: SetStateMachine (`0x4d0c10`), SetFudgerValues (`0x4d0d60`),
SetBaseVariables (`0x4d0e20`) and SetPetManagers (`0x4d1150`).
These reuse the real reset, reference, Fudger and
layered-queue operations. Global owner binding (`0x4cf6e0`) uses the actual
intrusive reference. State startup requires original `STBL` loading (global
3000/2 and pet 1000/86), LnZInfo initialization and species-specific ScriptSprite
resource setup. Base startup requires the real Linez loader and fresh PetzInfo
limits after that callback.

GetHaulToPoint (`0x580430`) preserves two raw shared RNG draws, live rectangle
reads, signed remainder and original read/write ordering. It does not clamp
invalid bounds or invent a centered point when native division would fail.

## Bugs

- [Markings and whiskers could change in a pet preview](bugs/port/preview-markings-and-whiskers.md) (port)
- [XMemory line reading peeks past an unterminated final line](bugs/original/xmemory-line-reading-peeks-past-the-end.md) (original game): Reading an unterminated last line looks one byte past the allocation.
- [LnZ texture fixup reads past the loaded texture list](bugs/original/texture-fixup-reads-past-the-texture-list.md) (original game): `0x46e5e0` indexes `+0x8cc` without checking null or the loaded texture count, and the port clears out-of-range ball and paint texture indices to `-1`.
- [Taking patterned clothing from the closet could stop the game](bugs/port/partial-texture-tiles.md) (port)
- [A byte from 128 in a pet's LnZ text stopped the port's parser](bugs/port/lnz-byte-from-128-stopped-the-parser.md) (port): The parser stopped at a byte from 128 in a pet's LnZ text.
