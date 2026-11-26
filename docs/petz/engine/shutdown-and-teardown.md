# Shutdown and teardown

[Documentation](../../README.md) | [Engine](README.md)

What the original program releases and in which order when a pet, an area or the whole game ends: state-machine resources, PetSprite teardown, shutdown settings, scene flags, media, static observers and process-lifetime tables.

## State-machine resource teardown

The recovered `StateMachine` destructor (`0x48fbf0..0x48fc14`) deletes its
state-name and name-index XMemory owners in order. The second pointer is
reloaded after the first deletion. Native code leaves the pointer slots
unchanged and has no exception cleanup for a failing child; the port preserves
those details rather than clearing slots or freeing the remaining objects.
The scalar wrapper at `0x48fbb0` frees its receiver only when flag bit 0 is set.

`GlobalPetStateMachine` destruction (`0x4d0d30..0x4d0d5b`) first unlinks its
embedded owner reference at `+0x44`, then performs the same base teardown.
Its deleting wrapper is `0x4d0d10`. The implementation is
[`native-state-machine-destruction.js`](../../../web/petz/native-state-machine-destruction.js).
Unknown child vtables require explicit dispatch; they are not treated as XMemory.

Shared-heap tests load the original STBL 1000 and 3000 resources, construct their
index allocations through the existing loader, and return heap allocations,
global allocations and locks to zero after global-machine deletion. Additional
tests cover locked buffers, live second-pointer replacement, owner-ring unlink,
deleting flags and failure prefixes. Original executable tests pin all four
complete bodies, both vtable entries and the PetSprite call at `0x4d07d1`.
The initialized-Alley regression composes these destructors with the complete
PetSprite teardown described below. Manager lifetimes are implemented in
[`native-pet-manager-destruction.js`](../../../web/petz/native-pet-manager-destruction.js).

EmotionManager `0x4ff420..0x4ff463` snapshots its token count/storage, destroys
tokens in ascending order, then reloads and releases the live allocation.
Canonical EmotionToken deletion reaches InteractionToken `0x51aaf0`, unlinking
both references. StochasticsManager `0x577a80..0x577aa1` frees its vector;
CharacterDebugManager `0x4d1250` has no owned child allocation. Scalar wrapper
flags control outer deletion. Tests preserve vector replacement and child-error
prefixes; source-byte tests pin these bodies and vtable dispatch.

The complete GoalManager `0x51b3d0..0x51b509` destructor releases history rows, its embedded
last-goal token, allocated goal tokens and pending request rows. It reuses the
recovered token/reference destructors. Native EH states at `0x5e5060` preserve
later-member cleanup after a native child exception while retaining the failed
vector and outer owner; ordinary host contract failures retain the completed
prefix. Tests cover populated request/history vectors, linked targets, and both
native and non-native failure paths.

### PetSprite teardown composition

The recovered `PetSprite` destructor (`0x4d0220..0x4d07f7`) composes manager,
personality, sole-owned PetzInfo, drama, reference-vector, PetzInternals,
StateMachine and CharacterSprite destruction. Its original 18 member unwind
states remain distinct from host contract errors. The scalar wrapper
`0x4cfea0` drains the virtual reference head only after the nondeleting body
returns, then frees the enclosing allocation only when flag bit 0 is set.
Fresh constructed-pet tests reach zero heap/global owners; mode 0 retains
exactly the enclosing allocation. Persistence tests preserve action 243,
`0x57f840`, then `0x57f770` ordering, with actual saving still an explicit
service boundary rather than a successful no-op.

PetzInternals (`0x4cff20`) releases both captured reference vectors, reloads
allocation pointers before freeing them, and detaches social/event/owner
references without erasing dead payloads. Native failure in its first vector
unwinds the later members but does not retry or release the failed vector.

CharacterSprite (`0x4cadc0`) installs its intermediate tables, detaches the
`+0x3cd0` reference while retaining its payload, and invokes actual Alpo
cleanup. It does not own the enclosing PetSprite allocation or final head.
Reference-head destruction (`0x4058d0`) drains the live ring through virtual
unlink calls and reloads the head after every callback. A native failure
performs only base-head detachment; a host failure retains its exact prefix.
Neither path frees referenced clients. Original body/EH pins and shared-heap
reference tests cover these contracts. Oberon references (`5b5fec`) share the
same slot-0 unlink body (`406470`) as the other released reference vtables, so
both head destruction and `unlink` treat them as releasing. ScriptSprite references
(`5aa8d0`) use that body too; head destruction reaches one when a newborn is
retired while its mother carries it. Shutdown reaches one
once the Enchanted Box's Host save completes. The Enchanted Box imports
executable ordinals 4869/4326/4111, which are the same `GetSaveable`
(`420680`), `GetDrawRect` (`420c10`) and `GetAdjValue` (`4206c0`) bodies that
Host saving already serves for starter toys. Its tables are routed there too
(`tests/petz/test_native_host_saving_enchanted_box.py`).

The aggregate also dispatches UtilitySprite's native Alpo tail and scalar
wrapper, actual Stack, XMemory, mixer and resource-library destruction.
The full-startup fixture supplies GetSprite an owned native library clone,
as Download loading does, instead of the resource provider's acquisition token.
Unknown child tables and debug-window/pet-save services remain explicit.

Host persistence (`0x4c18d0`) preserves the native shell/mode gates,
filters eligible toy children, snapshots each `0x2b4` row (37 properties and
original untouched padding), and uses the actual option writer/deleter.
Native exceptions follow its vector/temporary cleanup states. Canonical Family
Room toys, Picture Frame, Milk/Bone and Star/Yarn balls dispatch eligibility
(`+0x178`), inline bounds (`+0x28`) and properties (`+0x18c`) through their
original accessors. Original module import thunks and base tables verify those
slots. A constructed Brush regression saves all 37 live properties and bounds,
then removes its stored rows when eligibility is cleared. Unknown classes
remain explicit dispatch boundaries; complete scene save/reload is unverified.
The real initialized Alley Cat aggregate completes full scalar disposal
with both active and inactive shells. Ballz last-owner release invokes its
complete destructor, including frames, raw groups, libraries, textures and
base members. The regression captures private actor/library/manager/utility
owners and checks they are freed, then verifies zero HGLOBAL allocations,
zero global locks, zero outstanding resource loads, and no stack frames.
Scene slots and texture-cache entries become reusable null holes (their native
counts/capacities remain); the dead actor leaves its scene reference ring and
the manager's live actor registry. Every surviving allocation is reachable
from shared world/shell/cache roots, rather than accepted merely because the
heap count decreased. The audited fixture retains 486 shared allocations
(105,712 bytes), including behavior registries, Area, cursor, renderer and
cache/registry capacity, plus the provider's single root library acquisition.
`PETZ_TEARDOWN_AUDIT=1` records allocator origins for inspecting that accounting.
This establishes disposal of the initialized test actor; it does not establish
persistent saved-roster admission or complete populated-scene save/reload.

### Legacy mouse-device controller

The 32-byte shell owner at `+0x2cc` is the `MMouse.VxD` device controller,
not a sound-rate object. Original imports resolve `0x5a70e4` to
`KERNEL32!DeviceIoControl`; initialization `0x52e520` opens the native
`\\.\MMouse.VxD` path and requests command 1 into `+8`. Failed opens preserve
the original two `GetLastError`/debug-output checks and leave a null handle.
The browser does not fabricate a successful driver handle.

`0x52e620` captures the handle before reading the float argument. Null returns
immediately. For rates less than or equal to 1, including unordered comparisons,
it sends command 3 with the low DWORD of `uint32(+c) * float32(rate)` converted
by `_ftol`. CRT startup `0x59461c` selects 53-bit precision; an independent
Windows x87 probe confirms rounding before integer truncation differs from
64-bit extended precision at the tested boundary. Invalid signed64 conversions
produce an integer-indefinite low DWORD of zero. Device-call status is inverted
into `+4`: zero API return becomes 1. Only nonzero `+4` publishes the live
argument bits at `+0x1c`; rates above 1 skip the device call but still use that
previous status. Command `0x52e6c0` sends device command 7 with null buffers only
when the handle is nonnull. Float reads reinterpret the stored DWORD bits.

Focused tests cover real shared storage, null-device branches, captured handles,
mutation of the float argument, NaN payloads, unsigned scaling, precision,
initialization failure prefixes and exact platform argument order. Source pins
cover complete bodies, imports and CRT precision setup. Nonnull handles require
an explicit synchronous device backend; these calls do not establish audio or
hardware timing behavior.

## Shutdown settings, scene flags, media and error dialog

Shutdown settings saving implements the original Shell (`479ed0..47a1ad`),
options (`47a8a0..47aa53`), screensaver (`47a420..47a453`) and playpen
(`47a1b0..47a36a`) bodies. Writes use actual native option storage. The two
original warning fields still write the same key, and playpen collection
preserves live candidate reloads and uncapped WORD writes; only the first
16 bytes are persisted. Eleven focused tests include fresh settings-owner
reload, callback mutation and native failure cleanup.

Scene retirement `4056e0..4057e0` queries actual registered pets and sets
bit `0x200` in their scene flags. Three tests cover filtering, live vector
mutation and failure prefixes. Media retirement `4d7000..4d7095` deletes
bitmap handles, frees cached strings and clears the count while retaining
the backing allocation for its later CRT destructor. Six tests cover captured
DeleteObject, live cache backing, failure ownership and final cache destruction
without duplicate deletions. A second native exception during string unwind
remains an explicit CRT termination boundary.

The error-only shutdown wrapper `4011c0..4011da` yields the existing native
message continuation with original title/prefix IDs and an OK dialog. It uses
the current error and parameter buffers and clears the error only after a
response. Error-message tests and original-source checks cover it.
An independent offline Edge fixture loads verified RT_STRING resources and
passes Retry/Cancel plus shutdown OK/Enter/Escape scenarios, preserving modal
focus, native counters and literal text without gameplay requests. These
component results do not establish complete main-page shutdown; controller,
Area and browser close integration have separate validation boundaries.

Area-vector retirement `4cf1f0..4cf353` preserves the two automatic null
references, virtual-base head adjustment, live row reloads and native failure
cleanup, covered by component tests and complete-body and instruction checks. It
invokes the actual Area-head deleting slot and does not free the vector
backing. Canonical deleting thunks cover base Area, Crib, DownloadArea,
ScreenSaver, Transitory, Family Room and Adoption Center. The small Family
Room and Adoption Center bodies preserve member ordering and their native
DownloadArea unwind. Twenty combined tests and three original-source checks
cover these paths, including module imports and unwind maps. Editor deletion uses its complete derived body; some non-null owned-resource
dispatch paths remain explicit boundaries. These results do not establish complete Area shutdown.

### World-controller shutdown ownership

`native-world-controller-destruction.js` implements deleting destructor
`4f2120..4f2185`, world retirement `4cd360..4cd42a`, and PetzInfo retirement
`4d7ad0..4d7b02`. It exits the current Area, saves the live post-exit Area name
except Screen Saver, retires scene references, clears the controller's five
references and behavior descriptors, then destroys saved PetzInfo owners before
freeing the controller. CRT-owned vector storage remains for its later exit
handlers. Scene deletion delegates to `native-area-vector-retirement.js`;
the concrete deleting heads are connected, while some derived owned-object bodies remain integration dependencies.

Four focused tests cover actual behavior-descriptor and PetzInfo destruction,
reference capture and mutation, post-exit Area replacement, failure ownership,
and live registry count reloads. Two source checks pin complete bodies, virtual
dispatch and deletion order. Full main-page shutdown remains unverified.

## Adoption Center destruction

Background and post deletion implement the complete original ENV bodies
`10001d40..10001e14` and `10001250..1000131d`, their scalar wrappers, and both
native unwind states. The background owns a post and a vector of PetzInfo
references; the post owns a vector of actors. Deletion preserves captured
reference rows, live child-vector reloads and clear-after-success ownership.
Area exit slot `+90` uses this path. Seven focused runtime tests and two
source checks cover normal deletion, callback mutations and native failures.
The browser close test passes this boundary; complete shutdown remains under
integration testing.

Adoption sprite deletion implements `4dd290/4dd2c0` and the ENV wrapper that
imports the same body. It deletes thumbnail bitmap handles, four filmstrips,
two inline references in reverse order, inherited resources and its displaced
reference head. Canonical Adoption background filmstrips use their verified
inherited Filmstrip destructor. Shared Host and derived Area ownership
dispatch through canonical actor deletion, including all 32 breed wrappers.

## Editor Area destruction

`native-editor-area-destruction.js` implements the complete Editor destructor
`1000b610..1000bc1f` and release routine `1000bc20..1000bd82`. It saves the
advanced-editor option, retires populated category vectors, releases global
memory, conditionally deletes cached Icons during shutdown, and destroys all
42 outer members before DownloadArea cleanup. The four nested CString unwind
states and reverse destruction of the four-vector array follow the original
exception tables. Original callback capture order is preserved across the
different string-vector helper bodies.

Ten focused tests cover actual constructed Editor ownership, cached Icons and
final deleting-head cleanup, callback mutation, and native versus host failures.
Three source checks pin complete bodies, switch tables, all 46 unwind entries,
and imports. The empty constructed Editor plus its real Icons owner releases
all heap allocations through its deleting head. Full populated Editor behavior
and complete application shutdown remain separate integration checks.

## Static actor observers during shutdown

Actual browser shutdown reached the Case static observer (`5b1524`), controller Mouse observers (`5bdcf4`) and Adoption sprite static observer (`5ba188`) while deleting actor reference heads. All three original tables use the same unlink, link, scalar-reference destructor and no-op release bodies. Their canonical identities are shared with the reference implementation; unknown identities still require explicit dispatch. Deleting a Case head clears the live static Case pointer without freeing its reference storage. Deleting a Mouse head clears the controller row's payload while retaining the controller vector until its own CRT exit. Deleting the Adoption sprite clears the live `66aacc` target while preserving its static reference through CRT retirement.

Actual static Case and controller construction regressions verify linked-head retirement, self-link restoration, retained allocations and later CRT cleanup. Twelve combined head/controller tests and original table-slot evidence cover the controller addition; the Case-specific checks also pass. Ten combined Adoption/head tests additionally verify real ENV sprite deletion with its static observer. These fixes advance the real close path, but do not establish complete application shutdown: the full browser close scenario remains under validation.

## Module-owned behavior descriptor retirement

Registry clearing recognizes the canonical Family Room `WatchFire` descriptor and invokes its existing recovered scalar destructor (`Family Room.env` RVA `1f30`, inherited body `51af50`). The descriptor releases its retained resource library before freeing itself; the captured registry cell is cleared only after success. Explicit descriptor dispatch overrides and unknown table boundaries remain intact. Twelve registry/Family registration tests cover library ownership, publication order and failure prefixes, supplemented by original body/table evidence. This closes the reached registry boundary after actor and Area retirement; complete browser shutdown is still being validated.

## Native Exit and final interface ownership

The browser window backend acknowledges the default `WM_INITMENUPOPUP` result after native menu preparation; a real Windows `DefWindowProcA` oracle confirms zero without transferring menu ownership. The recovered Exit command arm (`4046b0`, ID `0x4e23`, branch `4049ae..4049d8`) posts `WM_CLOSE` to the live Shell window and returns handled regardless of `PostMessageA`'s result. The existing message dispatcher queues the actual owning close notice. Unrecovered command arms remain explicit. The command, timer, message and Exit-handler regression group passes 31 tests, with full original command-body and import evidence.

The real Case icon cache initializer participates in application composition, including its loader-zero CRT guard. Shell media retirement destroys cached bitmaps and strings while retaining the vector allocation; registered CRT cleanup frees that allocation once. Eleven cache tests include this combined lifetime, and original-source checks cover the initializer, destructor and guard's PE virtual-tail extent.

Application interface destruction (`406840..406913`) captures `DeleteObject`, clears each successfully deleted handle, invokes the existing Go To menu cleanup, and destroys the owning string vector. Native unwind destroys only the vector; host failures retain the reached state. Menu cleanup preserves its captured `GetMenuItemInfoA` import and retires submenu bitmaps before menus. Twenty-three combined interface, application-construction and original-resource Go To tests cover ownership, callback replacement and native failure prefixes; full bodies and the native unwind map are pinned to the verified executable.

A direct-close offline Edge run from completed phase 2 at tick 2 passes Escape/No preservation and Yes cleanup through CRT shutdown. Its final state has zero automatic frames, watchers, window classes/windows, display leases, owned bitmap bytes, queued messages and timers; input is disposed and no gameplay requests occur. The final matched allocation-provenance run reports zero heap/global allocations, locks and allocated bytes, with an empty survivor inventory. This proves complete tracked ownership retirement for this bounded phase-2 session, not shutdown after arbitrary sustained gameplay. Native File > Exit uses a separately tested queued-command continuation; its complete browser close result is recorded independently.

## Renderer table process lifetime

The screen circle tables, line scanline buffer and eight fuzz vectors use
original CRT registration and guarded reverse destruction (`464150`, `468010`,
`468090`). Seventeen table allocations participate in process exit. Guards at
`665608` and `665609` are stored before deletion, pointers are cleared only after
successful free, and native exception cleanup visits only the remaining lower
array elements. Five focused lifetime tests exercise populated tables,
registration after construction, guard/pointer capture and native versus host
failure behavior; fifteen existing rendering tests also pass. Complete original
initializers, guards and array destruction evidence are pinned in
`test_native_renderer_table_lifetime.py`.

## Close audit of a bounded session

The bounded phase-2 close audit asserts zero surviving heap/global allocations and allocated bytes. Area backdrop and Case thumbnail ownership corrections compose with the process-cache and static-owner exits: filmstrip cache `4344b0`, behavior vectors `50bb50/50bbc0/50bc30`, Shell labels `4d67c0`, the existing Oberon destructor and scanline CRT callbacks. Lifetime tests and complete original body and unwind evidence cover the recovered CRT groups. The original leak evidence and matched reclamation measurements are recorded in [Area backdrop allocations survive scene reload and destruction](../world/bugs/original/area-backdrops-are-never-released.md); the zero-owner result applies to this bounded session, not arbitrary sustained gameplay.

## Bugs

- [Close confirmation can decrement the modal counter twice](bugs/original/close-confirmation-decrements-the-modal-counter-twice.md) (original game): A confirmed close of another window can leave the modal counter at -1 and input blocked.
- [Area backdrop allocations survive scene reload and destruction](../world/bugs/original/area-backdrops-are-never-released.md) (original game): A room's day, night and dusk backdrops are never released.
- [Carrying Case destruction loses downloaded thumbnails](../world/bugs/original/case-destruction-loses-its-thumbnails.md) (original game): The Case's destructor frees the thumbnail array but not the thumbnails.
