# Game completion plan

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Delivery contract

Deliver Petz 5 as a complete game reimplemented in new code, with the original
gameplay preserved one to one. Do not redefine completion as a working scene,
an animation viewer, a collection of native functions or an interaction sample.
The main game must own and execute the recovered systems together.

Original behavior includes its timing, randomness, personality, learned behavior,
failure paths, persistent consequences and quirks. Modern interface and runtime
options must be isolated from those rules. At normal speed and default gameplay
settings, they must not change decisions or results.

The user clarified on 2026-10-23 that only `.pet`, `.dog` and `.cat` need
original-game file compatibility. Other assets may be converted to new formats
when useful, following the existing audio conversion approach. Modern code and
internal representations are permitted; native implementation details are
evidence for behavior, not a requirement to reproduce obsolete storage or
platform APIs. Preserve gameplay results, timing, RNG order and the supported
pet/breed file round trip. See the
[asset conversion policy](assets-and-running.md#asset-conversion-policy).

This is the current delivery plan. The [reconstruction notes](reconstruction-notes.md)
preserve earlier investigations, not a competing priority list.

**Current status (2026-10-23): the delivery goal is active.** Earlier hold
entries below are historical. Work is continuing through Adoption Center/world
startup and browser rendering; `web/app.js` still owns the prototype loop.

## End-of-day checkpoint — 2026-10-22

Paused at the user's request. Working changes are preserved and uncommitted;
the temporary test server has been stopped.

Latest completed work includes all 32 concrete breed Genome overrides and
startup integration for identity, Genome/attitudes, personality and relationship
learning, biorhythms, Drama and Matchmaker. Original Alley resources exercise
these components together, including temporary-resource ownership checks.
Implementation details and boundaries are recorded below and in
[Game runtime](game-runtime.md) and [Testing](testing.md).

Final validation: 2,038 Node tests passed; 1,637 Python tests ran with 1,636
passed and one optional installer-cabinet test skipped; 3,413 installed-resource
browser checks passed; fresh-browser native startup passed. The final focused
Python evidence/import-route checks also passed (7 tests). `git diff --check`
passed. These checks establish component and startup coverage, not complete
gameplay parity.

Resume with the authoritative actor/world runtime in `web/app.js`, concrete
GetSprite/secondary-interface/RTTI dispatch, reached world-admission services
and complete actor teardown. The application still does not own the integrated
native gameplay runtime. All integrated-game systems below remain open; do not
mark the overall delivery goal complete on the strength of component tests.

## Active work — 2026-10-23

Resumed from the checkpoint above. Added the five user-supplied community and
file-format references to the source catalog, keeping uncertain claims separate
from native evidence.

Concrete GetSprite construction now covers all32 original breeds, module-owned
secondary tables and the verified Host RTTI/options paths. Production startup
resource transport supplies original BHD/SCP/TXT, LnZ/BMP and inert breed-module
verification bytes on the same canonical resource registry. Bunny's missing
texture and Poodle's multiple adult definitions remain explicit source facts.
The original Alley composition now uses this provider and concrete factory.

Actual CAT plus Alley SCP loading now reaches the recovered Fudger reset and
queue methods. Heap-backed stack reset reads live Ballz/source/LnZ pointers,
without a separately populated resource summary. Shared startup allocations
are checked against their live pre-breed baseline; complete actor cleanup is
still not claimed.

Recovered member destruction covers Genome/Chromosomes, attitude descriptors,
Personality, Drama and RelationshipManager, including native exception/reference
ownership. Full PetzInfo/PetSprite teardown, application ownership, cursor/case
services and actual world admission remain the next integration work. The main
application still does not own the authoritative native gameplay runtime.

Validation: 2,058 Node tests passed without skips; 1,647 Python tests ran with
1,646 passed and one optional installer-cabinet test skipped. Seven final
factory/destructor evidence and import-route checks passed after the late
script wiring. Fresh-browser served-resource and concrete-factory startup passed,
as did all 3,413 installed-resource browser checks.
The temporary test server is stopped. Changes remain uncommitted.

### Documentation update and pause — 2026-10-23

The five requested links are recorded in
[the source catalog](references.md#community-personality-and-pet-file-references),
with cross-links from behavior traits and save formats. Four sources were
readable; the forum discussion remains unreviewed behind a JavaScript challenge.
Development was paused under the user's hold instruction at this checkpoint.

Additional agent changes are preserved for the next session: native world
admission defaults and scene transfer; cursor construction and startup cursor/case
references; and the PetzInfo owned-record destruction phase, including trick
memory and ancestry. Agents reported passing focused Node and native-evidence
tests. The full-suite counts above precede these changes and do not validate
their combined state.

Before resuming integration, add server routes for
`native-cursor-construction.js` and `native-pet-startup-world-references.js`,
then rerun the combined startup/import checks. Cursor construction does not yet
initialize or publish the singleton; unknown Area RTTI, nonnull held-object
notifications, exceptional reference unwind and complete actor teardown remain
open. Entrance draw-point/action integration was investigated but not implemented.
The PetzInfo owned-record phase is not the complete destructor: remaining LnZ,
child/vector and base ownership still need recovery and integration.

### Resumed integration — 2026-10-23

During this integration session, the delivery goal was active. Startup module routes are registered, and the
native scene/admission defaults now run with actual Area, Crib and utility owners.
Entrance positioning uses the recovered rectangle translation, clipping and
Area bounds. Stored actions and neutral transitions share the SCP loader's live
heap records; the entrance UAction reaches the native queue.

The full original-resource Alley bootstrap now exercises raw manager/token
storage, native action resets, global state changes, cursor relationships and
goal history. Integration is continuing through the real behavior registry and
entrance goal/plan dispatch; do not treat that fixture as complete until it passes.
Individual and aggregate LnZ destruction are recovered separately from the still
incomplete actor destructor. The main application still uses its prototype loop;
none of this establishes completed gameplay or permits closing the delivery goal.

### Latest hold checkpoint — 2026-10-23

Development was paused at this checkpoint. That pause mistakenly reapplied an
earlier hold instruction after work had resumed; the user clarified that the
goal should remain active. All five requested sources are cataloged and linked
from the documentation index. Working code and agent changes remain uncommitted.

The canonical behavior registries now contain 107 goals, 110 plans and 86
actions/states, with shared-heap ownership and native initialization order.
Focused registry validation passed (5 Node and 3 native-evidence tests).
Goal 95 / plan 91 dispatch validation passed (8 Node and 3 native-evidence
tests). The inactive-shell original-resource InitPetSprite fixture passed.
The active-shell fixture still fails at SSIdle phase 0 stack reset because
`getStackVerbOperandCount` is not bound. State 3 virtual bindings and the
server route for `native-pet-state-dispatch.js` also remain pending.

These focused results do not establish a passing combined build. Before
resuming, finish the reached stack/state services, register the state-dispatch
route, restart the test server with current routes, and rerun the full startup,
Node, Python and browser checks. The main application still uses the prototype
loop; full actor teardown and all remaining integrated-game systems stay open.

### Current continuation — 2026-10-23

The full delivery goal is active. Startup now binds the recovered stack operand
count, skip, random evaluation and compression services. Descriptor counts come
from the original command table, and random evaluation consumes the shared RNG;
skipping operands does not. The native state-dispatch modules are served, and
the Pet script tick guard reads the live shell on each reached getter call.
The shared-world dispatcher now retains multiple breed factories and canonical
resource owners. Host RTTI follows the Host's own table and registered owner,
including cross-breed calls and a later change to that owner's root table.
Action entry reads the original low signed WORD at action+10 while retaining
the loaded DWORD's upper bytes. Original BDT payloads are now preloaded through
the canonical resource provider for all 32 breeds.

The full original-resource Alley Cat `InitPetSprite` now passes for active and
inactive shells. Active startup executes original BDT loading and modification,
Cartesian pose/retained ownership, gaze, secondary playback, Fudgers, alignment,
constraints, contacts and rectangle publication. The test verifies the real
14,594-byte CAT0 group, zero raw locks, matching cache-manager accounting,
published bounds, state 3 / goal 95 / plan 91 and exact shared RNG progression.
The global cache manager uses the original constructor and 2 MiB budget;
linked group eviction and BHD reload destruction are tested separately.

Latest broad Node validation passed all 2,175 tests with no skips. Subsequent
focused geometry/morphology/startup/routing validation passed all 22 tests.
The Python suite ran 1,680 tests: 1,678 passed, one optional test skipped, and
one import-route check failed because the morphology module was added after
that test process loaded its route table. A fresh process passed that check,
static headers and six geometry/morphology/constraint evidence checks. All
3,413 installed-resource browser checks passed after preserving the older
modifier tests' missing-row failure behavior; fresh-browser startup also passed.
`git diff --check` passed. These broad counts precede the next descriptor and
application-timer additions, which have their own focused checks.
The descriptor transport and timer/shell checks subsequently passed 23 Node
tests and 10 Python resource/evidence/server checks.

All 32 startup packets now carry the original breed string block 63 and
RCDATA 1003, with numeric resource lookup and bounded ownership validation.
Generic `GetLoadInfo` parsing and all 32 breed-specific startup wrappers now
have source-backed implementation and tests. Normal Alley startup goes through
its concrete wrapper, including original Banner TXT parsing and executable
strings. Its full resource path also reaches `raw_AC`; compared with the earlier
short-path bootstrap fixture this adds 39 LnZ RNG draws. The corrected active
fixture initially checked 613 general and 118 LnZ draws and
published bounds [-50, -115, 33, 16]. The fixture now obtains LoadInfo through
the real descriptor parser before GetSprite; native discovery confirms cat type
0 and dog type 1. Shared LoadStringA edge behavior is checked against 60 live
Windows cases, including missing strings, truncated output and wide IDs.
The executable resource provider now retains both STBL tables and all 97
RT_STRING blocks under one module identity. Breed-only SPR resources cover
Bunny and Pig icons. All 16 original SPR resources (32 sequences) pass XSprite
loading, byte-copy and ownership checks. Constructed Bunny/Pig special tails
load all eight startup icons through the real shared filmstrip cache; their
dynamic descriptor registration and relocated heap fields are covered.
The combined test also loads Bunny's actual supplementary BN BHD beside the
original CAT BHD, including ring attachment, reload destruction and ball-count
mismatch cleanup. The special startup bodies now have concrete defaults;
their platform scratch/time/resource services remain caller-owned.
Original timer evidence establishes WM_TIMER 1003 at 50 ms; global668a84 is
screensaver configuration, not the scheduler. Timer dispatch and its application
update/input/display wrapper are recovered and tested; browser platform binding
and ongoing world integration remain open.
Queued application commands now retain snapshot ownership, reentrant enqueues,
19-way dispatch and native reference cleanup. Their unrecovered action bodies
remain explicit. Timer option418900 is the full photo-capture/save/dialog
workflow, with original PetzPix paths; it is not implemented by a generic option
setter.

Latest validation checkpoint: all 2,252 Node tests passed before the final
command-queue/Bunny-frame additions; those additions passed their focused
tests (10 command/timer tests and 31 frame/header/destructor/special tests).
The 1,704-test Python run had 1,701 passes, one optional skip, one HTTP timeout
under concurrent load and one route-table failure caused by adding a module
after process import. Fresh targeted runs passed the timed-out request and the
current import graph, plus the new source-evidence tests. Twelve focused
descriptor/startup/LoadString/filmstrip tests and the fresh-browser startup
check passed. Renderer (852), base script (3,389), original-pet (10), pet-save
(76) and breed-file (27) browser checks passed. These counts are a checkpoint,
not a claim that the whole game's behavior or later in-progress changes pass.
The final installed-resource script run passed all 3,413 checks, and a fresh
browser passed the updated startup import graph and executable-string loading.

Next acceptance target: one complete native world tick after this startup.
Concrete breed update-interface slots 0/4/8, cursor movement, scene ordering,
frame collection and scene-change resolution have native defaults. Frame
publication and reached Pet RunUpdate consumers are being integrated.
Only after that tick publishes a real rendered frame should app.js startup and
update switch together to the authoritative runtime. Existing fixture COM,
clock, scratch and file callbacks are not production browser adapters.

The subsequent tick integration now constructs the actual shell/options and
screensaver records. Shell initialization consumes one additional shared RNG
draw and establishes admission countdown 210; the current active-startup test
therefore checks 614 general draws, 118 LnZ draws and final RNG state 2491596360.
Module-owned update interfaces now dispatch the real input/history/update
bodies. A shared-heap cursor manager, scene frame collection, pending scene
deletion and native scene ordering are implemented and tested separately.
The first world-tick probe advances cursor position, shell time and admission
countdown. It exposed a missing prerequisite in the fixture: constructing an
Area does not initialize its Host. The fixture now runs the actual Area
initializer, including the empty saved-object option path, and constructs the
original global sprite references. The tick reaches Pet input/history and the
Alpo update path. Nonempty saved-object restoration remains an explicit native
continuation. A passing full tick was not established at this earlier checkpoint;
the later twenty-tick regression is recorded below.

Frame publication now defaults to the complete native coordinator, rectangle
collection/merging, background tiling and buffer-copy coordination. Dirty-region
tests cover containment/removal, recursive merging, overlap and capacity gates,
signed overflow, the two live shell reads and heap failure prefixes. The
publication test composes actual region allocation and copying through to the
pixel-service boundary. Actor clipping and draw/completion dispatch now have
their native coordinator too. Renderer construction and surface setup have
source-backed bodies. Surface acquisition and blit clipping now reach explicit
CreateDIBSection/CreateCompatibleBitmap and GetDC/SelectObject/StretchBlt
providers, preserving context selection, restoration and native failure
behavior. Browser implementations of those providers and the actor's drawing
virtuals remain required.
Area media state/transition and Pet environment/layering/blink bodies also have
focused tests; nonempty Pet event handling is still an explicit dependency.

The latest broad checkpoint passed all 2,290 Node tests before these final
Area/publication/region additions. Their focused validation includes 47 world,
publication, drawing and region tests plus 11 source-evidence checks; the
subsequent default region/buffer-copy integration passed with all 18 tests in
those three component suites. Actor clipping/publication then passed 11 focused
tests. The latest tick probe also passes scene-name/brain reads, empty event
handling, environment and layering. It subsequently passes social awareness
and user tugging, reaching petting's Area lookup. These counts and the partial
tick do not establish gameplay parity.

The subsequent broad Node checkpoint ran 2,359 tests: 2,358 passed and one
routing regression still expected the old lifecycle pointer-type failure.
That regression now deliberately fails the reached scene-name provider to
check propagation independently of later implementation progress. The latest
Python run had 1,728 passes, one optional skip and one import-route failure
because the actor-drawing module was added after that process imported the
route table. A fresh run passed all 13 region/drawing/surface/server checks,
and fresh Edge startup passed the served import graph and original resources.
The corrected routing regression passed with all 19 routing/blit/actor-clipping
checks. All 35 region/publication/drawing/surface integration checks passed,
including construction through real shared pixel-pointer writes to explicit
GDI test providers. The current petting blocker is the missing adoption-center
Sprite_Adpt referenced by global66aacc in the freshly constructed shell's mode
0; substituting the current Area or changing the mode would bypass native
startup rather than complete it.
After the routing correction and the next social/query/shift additions, the
broad Node rerun passed all 2,371 tests with no skips. Biorhythm and case-order
work started afterward and requires its own validation before extending this
checkpoint.
The biorhythm loader filename collision was corrected before further startup
validation: the existing loader and its tests were restored unchanged, and tick
updates live in `native-pet-biorhythm-update.js`. Both paths pass their focused
tests. Case ordering, foot selection and shift-sprite updates are also bound;
the original four startup regressions still pass. Surface bounds/origin and
palette fill now have native defaults with explicit GDI providers; the latest
23 fill/publication/drawing/surface tests and original-body evidence pass.
Screen table generation is implemented and tested with its actual 58,695 shared
RNG draws; circle and biorhythm transcendental math currently uses binary64,
so x87 bit parity remains an explicit verification requirement.

The adoption resource provider now supplies 35 verified data resources
(14,701,611 source bytes), including the ENV data, common icons, door and sound
tables. Joining it preserves the common module's identity and existing leases.
The source-backed Sprite_Adpt/ENV sprite segment, InitAdpt coordinator, Door
constructor/initializer and button/icon/door geometry are implemented. The
enclosing DownloadArea/ENV initialization and combined tick are still being
integrated. Module-relative tables use owner/RVA identities, avoiding collisions
between modules loaded at the same original address.

Fresh Edge startup loads all six original common adoption Filmstrips through
the original null-library Shell fallback and checks named frame bounds and
balanced resource locks. Geometry tests cover low-WORD button offsets, the
intentional shared CatF icon dimensions, live offset reads and Door composition.
The bounded browser surface adapter supplies owned 8/24-bit pixel buffers and
Canvas publication, preserving row orientation, padding and palette colors.
Eleven Node checks and real Edge pixel readback pass. The adapter now supplies
memory-context selection, exact-color solid brushes, NULL_PEN rectangles and
unscaled SRCCOPY to the original fill/blit coordinators. Two Windows oracle
tests compare 50 actual GDI cases; Edge checks pixels from native fill and
indexed-to-24-bit copying. Scaling, screen-context drawing, approximate palette
matching and connecting the renderer to the main game remain open.
The subsequent broad checkpoint passed all 2,427 Node tests without skips.
Further canonical Host routing and DownloadArea work began after that
checkpoint and has separate focused validation. Fresh Edge also composes the
six original Filmstrips with actual ENV Sprite_Adpt and Door constructors,
checking original button, icon and lock geometry. This isolated composition
does not initialize the enclosing Area or prove a full world tick.
The corresponding broad Python run executed 1,763 tests: 1,756 passed, six
were skipped, and the import-graph check saw a DownloadArea import introduced
after that process had loaded the server route table. A fresh process passed
the current graph and four adoption API/source checks. Five skipped x86 CRT
checks then passed with `PETZ_CRT_PATH` set; the installer-cabinet integration
check remains optional. The installed-resource browser suite passed all 3,413
checks. Later DownloadArea/SurfaceMap additions need their own validation.

The actual original-resource ENV sprite segment now completes InitAdpt,
including six Filmstrips, sounds, Host initialization, fixed-slot Door ownership
and final geometry. All five original-resource startup fixture cases pass,
including the new ENV sprite segment. The diagnostic tick now advances through
the recovered petting point selection, held-object reference, biorhythm dispatch,
frame-reference copying and case-position virtual. Real renderer surface setup
and screen tables now run in that probe, consuming the original 58,695 RNG
draws; it reaches Pet Draw `4d3400` → ScriptSprite `481bb0`. This earlier probe
preceded the twenty-tick regression below. Dirty propagation and scene reference adjustment
use the actual embedded Host and displaced reference head.
SurfaceMap construction/read/destruction now loads the original Adoption SRF
through the verified provider and XMemory: header `(8, 96, 128)`, 12,288 cell
bytes and two 512-byte row arrays. Five focused Node tests and two original-body
checks pass, including balanced library/resource leases and heap release. This
is binary gameplay data, not an inferred image; its remaining consumers and
the enclosing DownloadArea initializer remain separate integration work.
DownloadArea construction, Sound/Banner/SRF initialization, native failure
cleanup and base Area size/saved-rectangle methods now have focused tests and
original-body evidence. The base methods retain explicit system-metric and
persisted-preference providers. ENV-specific regions, startup toys, the outer
initializer and loading descriptor are being composed with these methods.
The main application still owns the prototype loop. Shared-world application
ownership, native rendering/audio, ongoing behavior and the remaining game
systems below are unfinished; the full delivery goal remains active.

The next broad checkpoint passes all **2,476 Node tests**, with no skips,
including the new DownloadArea/Area initialization, shared frame-reference
copying, petting defaults and browser drawing adapter. Fresh Edge passes the
expanded served startup graph and original adoption resources/geometry. Six
focused Python checks pass for GDI comparison, DownloadArea/Area bodies,
relative-point source evidence and the current import graph. Later toy-loading,
auxiliary ENV objects and case-position integration continue after this checkpoint.

The four original starter toys now have a fixed data provider at
`/api/native-toy-resources`: 59 resources and 491,380 source bytes from Milk
Bottle, Yarn Ball, Bone and Rubber Star Ball plus eight common 3D resources
for Milk/Bone (LNZ/BHD/BDT/SCP). Adoption and toy packets share
the same strict inventory/digest validation, unchanged row/total budgets and
atomic module registration. Six combined provider Node tests and seven Python
resource/API/import checks pass. Module owners and existing resource leases
survive repeated registration. This supplies SPR/TXT/WAV and descriptor/string
data; it does not execute original toy code or claim initialized toy actors.
ENV GetSprite auxiliary selectors 1–4, the Host toy-creation coordinator,
Milk/Bone constructors and actual toy LoadInfo registry now have separate
source-backed tests. The complete four-toy factory and generic download loader
also have focused tests; shared InitToy and 3D initialization are being connected.
An additional 38-test drawing/toy checkpoint passed before the eight shared
model rows were added; nine provider/registry Node checks and five Python checks
then passed with those rows. Pet Draw and AfterDraw now reach the actual Ballz
draw coordinator boundary. Its inner drawing helpers remain in progress.

A subsequent broad Node run passed **2,516 tests**, without skips. Fresh Edge
passes startup loading with the complete 59-row toy packet and verifies that
its shared model resources reuse the existing common module. The real toy
module platform now composes verified data, GetLoadInfo, the live descriptor
registry, original loader and all four concrete factories; four Small libraries
retain four module acquisitions and resource leases balance to zero. Full
InitToy/admission remains separate work. A subsequent 12-test checkpoint also
passes canonical toy module ownership and shared breed-dispatch recognition,
including live signed-WORD toy IDs and rejection of forged table identities.

The next checkpoint passes **2,569 Node tests**, without skips. All four starter
toys now complete their original-resource initialization in the shared
Alley/Adoption fixture. Milk/Bone load their actual 3D model and script resources;
Yarn/Star load both Filmstrips and their actual sound/banner resources. Shared
ScriptSprite dispatch accepts the canonical toy owners while preserving breed
override checks. Complete ENV OnceOnly admission and scene transitions continue.

The Ballz coordinator now reaches actual shared line pixels, including texture
lock/recolor/unlock. Circle dispatch, filled pixels and texture placement are
implemented and tested against independent raster/placement references. These
tests exposed and corrected an area-integration boundary in screen lookup
generation; all 129 circle sizes now match the reference without changing the
58,695 RNG draws. A real Edge Canvas readback also passes native circle drawing.
Additional focused coverage checks embedded pen storage, texture variants and
balanced pixel locks. At this checkpoint, Ball pen preparation, remaining circle
materials and other draw children were still integration work; a complete rendered world tick and main
application ownership are still not established. The delivery goal stays active.

The corresponding broad Python run executed 1,798 tests: 1,796 passed, the
optional installer test was skipped, and the import-route check saw Ballz pen
code added after that process loaded the route table. A fresh process passes
the updated graph and three circle/screen evidence checks. Fresh Edge startup
passes the served resource graph, original adoption Filmstrips and starter-toy
resource owners. Subsequent focused checks also validate the eight-layer
highlight circle against independent pixel output and the real texture variant
cache with balanced locks. These checks do not establish full-game completion.

A subsequent broad Node checkpoint passed **2,597 tests**, with no skips. Six
fresh Python checks pass for the current served import graph, circle/screen
source bodies, Ballz pen preparation and line drawing. Thin-outline and
highlight circle defaults are connected. The complete Adoption Area startup
regression now verifies successful Milk/Yarn admission in its native cat mode:
three actual Area children including Sprite_Adpt, intrusive reference ownership,
two retained toy modules, zero resource leases and Yarn's original RestingA
Filmstrip queue. Other original scene modes and a completed world frame remained
separate integration targets at that checkpoint.
Ball pen preparation and thin/thick circle rendering now have actual defaults.
The original-resource world-tick probe passes textured line and thin-circle
pixels and reaches Ballz paint `458b70`; that next child remains in progress.
The latest broad checkpoint passes **2,609 Node tests**, without skips, including
the stable full Area startup, Filmstrip playback and thin/thick/highlight
rendering. Three final Python evidence/import-graph checks also pass after the
Filmstrip unsigned-WORD sentinel fix. Fresh Edge resource startup and actual
Canvas circle readback passed during this work. The current work continues with
other original Area modes, Filmstrip stepping and Ballz paint/clipped drawing.

All three original Area modes now pass as fresh world initializations, selected
through shell `+278` before actor construction: mode0 has Milk/Yarn, mode1 has
Bone/Star, and mode2 has all four. Each also owns the Adoption sprite. The eight
original-resource startup tests verify intrusive ownership, retained modules,
balanced resource leases and exact general/LnZ RNG streams including reseeding.
Filmstrip stepping is implemented and covered by six focused tests. PaintBall
preparation/placement and parent-clipped pixels now run in the real world-tick
probe. Clipped rendering has 64 independent flat-mask comparisons, eight texture
comparisons with actual source locks, signed-thickness quirks and original-body
evidence. Iris `459ba0`, rotated eyelids `4651e0` and whiskers `458f00` now
have original-body defaults and focused geometry, pixel and shared-state tests.
The frame regression now completes thirty-eight native world updates through final
blit and actual Canvas publication. It verifies colored raster pixels in the
expanded source surface and changing pose rectangles. The first twenty ticks
remain outside the viewport; subsequent dirty-rectangle publications
show part of the pet entering at the right edge, reaching 5,438 visible pixels.
Full pet entrance and ongoing movement are still integration work; this is not
yet a playable native world in the main app.

Browser platform ownership now includes an asynchronous message queue and
native 50 ms timer registration, bound Canvas display contexts, actual final
SRCCOPY publication and original application palette loading. Eight message
tests cover delayed delivery without catch-up, posted-message priority, retained
timer messages after cancellation, fast mode and raw pointer-word ownership.
Sixteen surface tests cover pixel/storage ownership, live Canvas dimensions,
separate window/contained-desktop DC leases and clipped native publication.
Fresh Edge checks pass for timer tasks, Canvas publication and the original
PALETTE bitmap with all twenty browser system colors. A Windows comparison
exposed a palette bug: truecolor GetSystemPaletteEntries writes its output but
returns zero. Native code ignores that return, and the shared palette path now
preserves this behavior with explicit output storage. The truecolor palette
handle remains NULL when GetSystemPaletteUse returns zero.

The earlier broad Node checkpoint passed **2,668 tests with no skips**.
Fourteen focused Python source/import checks and the real Windows palette
comparison pass, as does fresh Edge resource startup. This checkpoint precedes
the new ENV background construction and later frame-probe bindings. Three
actual world updates completed at that point; the later regression extends this
to twenty. The full Python checkpoint ran **1,813 tests: 1,812 passed and one
optional installer test was skipped**. Later focused checks pin the owning
social-candidate query `4b9970`, its vector helpers and unwind map. Six reference
tests verify growth, intrusive ownership, live mutation and failure prefixes;
they exposed and fixed detached fields on the first reference's canonical heap
pointer. The browser's new thumbnail CreateDIBitmap conversion also matches
Windows GDI colors for indexed/direct-color input in both row orientations.

The latest Node checkpoint passes **2,852 tests with no skips**, including the
original-resource tests. It precedes the latest frame callbacks, snapshot vectors
and controller integration, which have additional focused checks. A fresh full Edge
script run passes **3,390 of 3,390 tests** after correcting an outdated missing
stack-reset-service expectation and adding a callback-ABI regression. The later
full Python run covered **1,860 tests: 1,858 passed, one optional installer test
was skipped, and the import-graph check failed because a module route was added
during that run**. The fresh import-graph check now passes with that route loaded.

The startup fixture constructs the ENV room and its children while the world
manager still points at the earlier generic Area. A separate original-resource
regression now selects that ENV room and completes actual room entry, including
scene finalization and sorting. A second regression now passes the complete
previous-room transition, including the outgoing pet snapshot, scene-change
resolution and previous/current reference swap. ENV entry intentionally skips
base RestorePets; later admission remains governed by the original countdown.
Ongoing room updates and pet re-admission remain integration work. Source-backed ENV lifecycle
dispatch, base Area entry/exit coordination, Adpt/Door entry and scene
finalization are implemented. Original SmallPost/LargePost background
construction and nested initialization now pass a complete resource regression
with scene admission, distinct retained libraries and zero resource leases.
Original thumbnail loading now passes a pixel-by-pixel regression, including
reload deletion and balanced data-only library ownership. Indexed backdrop
conversion uses the original palette and transparent pixels; five focused tests
cover replacement, allocation failure and native cleanup. Actual ENV entry now
passes bitmap, clock and Day/Night option loading, followed by all64 snow and
256 rain particles with original resources. Weather coordinates use the live
shared shell rectangle. The entry regression verifies all320 distinct particles,
their intrusive rings and current-room ownership, nested backgrounds, cursor
admission, entry-flag reset and balanced source leases. Breed
startup packets now include original breed-owned BMP resources within the
existing packet limits. Transition success does not establish ongoing native
Adoption gameplay. The
main app still owns the prototype loop. Visible entrance and main-game ownership
remain unfinished.

The adopted-pet registry now uses original empty-vector allocation and live
shared storage, with six tests for mutation, reference cleanup and CRT exit
guards. Empty-roster admission selection runs on tick20; loading a populated
saved roster remains open. Tick21 now reaches the original state4 locomotion
body through peer selection, Fudger updates, viewport classification and gaze.
Locomotion helpers now have fourteen focused tests and inherited-slot evidence
for all32 breed files, covering viewport/gaze, direction, species action mapping,
target arrival, biorhythm age and pending action follow-up. Further tests cover
the full two-pass adjustment coordinator and the reached state4 control flow.
Tick21 now publishes its real movement action, applies original trait updates
and completes the compound nearby-object query, including its adjective filters
and owned child references. Opcode `0x40000061` now preserves its original target
reference, operand/RNG order and live stack changes. Frame callbacks now use the
actor's actual Ballz allocation and original C0/D0 target/focus bodies. The stable
regression completes38 ticks after connecting the existing controller commands.
Tick39 now passes state4 completion, the goal plan and action request, then exits
state4 and reaches state1. The state1 body and viewport helper are under integration.
Unconnected script operations retain explicit boundaries.
Pet Area exit now includes stack/action reset, goal clearing, references, gaze
and emotion cleanup, with original-source and failure-prefix coverage.

The original `Sprite_Hart` singleton now constructs its displaced reference head,
loads the common `HART` sprite, registers in the actual world and updates named
geometry. Seven focused tests cover captured dispatch, shared automatic storage,
frame-WORD-only reset, native exception cleanup and publication order; complete
EXE bodies and tables are pinned independently. The actual full-transition probe
passes heart initialization, Crib scene lookup and the outgoing pet snapshot.
The bounded Adoption packet now contains38 resources and15,110,342 source bytes.
Snapshot globals now have their original two capacity8 reference vectors and
shared guarded CRT cleanup. Four tests cover byte-backed global aliases, actual
actor-reference release, callback pointer replacement and failure prefixes.
The transition regression retains the original pet in that saved vector, with
its actual intrusive ring. Restore coordination has separate source and ownership
tests; ENV entry does not invoke it merely to make the pet appear.

Fresh Edge now runs the same portable startup/world fixture through38 native
updates using the original API packets and actual Canvas/Surface/Palette owners.
All38 actor rectangles match Node;29 Canvas publications include17 with colored
pet pixels and a peak of5,438 visible pixels. Local interception serves only test
helpers. The fixture retains explicit clock/RNG, shell-platform and sound COM
test inputs, and calls updates directly. It does not establish browser timer
ownership, production audio or native startup in the main application.

Browser window ownership now includes 44-byte placement records, contained DOM
geometry, visibility, minimize/maximize/restore and synchronous repaint. Five
component tests and a fresh Edge check pass through the actual Area placement
and show coordinators. The Canvas keeps its native pixel dimensions while its
container changes. This adapter still requires the application's actual window,
viewport and repaint owners; it does not establish main-app native startup.

## Remaining game systems

Every row below remains open at the integrated-game level. Existing components
are foundations to connect and finish, not reasons to omit any original system.

| System | Existing foundation | Work required for completion |
| --- | --- | --- |
| Actor lifecycle and world clock | Complete PetSprite-to-Sprite construction, PetzInfo/LnZ/Ballz construction and initialization, native BHD load/reload and frame maps, XLoad file/library selection and backends with resource lookup and XFree, per-ball/clothing texture copying with owning vectors and counted image references, native unique-ID search, Alpo/Host/ScriptSprite initialization with real stacks and shared XMemory selectors, four startup stages, full InitPetSprite orchestration, entrance-goal construction/insertion, manager ownership and state transitions; recovered shell/world scheduling, distinct input/history/RunUpdate phases, lifecycle and EmotionManager execution; native state/frame dispatch, tick gate, caches and ownership primitives. | Finish application file/resource-module providers, memory-subclass virtuals and source-image initialization/decoding, registry/platform-memory services and the startup orchestrator's resource/save, utility, identity and world consumers; supply original scheduling cadence and reached admission, scene, child-construction and AI services; own targets, interruption, destruction and pause/resume in one runtime. |
| SCP and animation scheduling | Primary/secondary command machinery, stored actions, transitions, shared RNG and bounded tracing. | Drive ongoing native execution from actor state, including every reached command, callback, peer, blend, alignment and completion path. Manual trace playback is not the game scheduler. |
| Autonomous behavior | Goal filters, plans, willingness backed by native emotion queries, EmotionManager/token ownership and dispatch, preferences, learning and relationship primitives. | Complete remaining emotion behavior bodies, goal arbitration and plan execution with live observations, shared randomness, rewards and persistent outcomes for every original behavior. |
| Player/pet interaction | Recovered contact picking, input eligibility, cursor/fur updates, gesture/history decisions and four petting states; movement/carry and action-entry primitives. | Bind the real input/world services and connect petting, calling, carrying, feeding and other inputs to persistent native state/action/effect lifecycles. Replace non-equivalent interaction rules. |
| Scenes and physical world | Scene resources, geometry, constraints, contacts, hold points and attachment primitives. | Reconstruct each scene's interactive environment, floor/ledge/obstacle behavior, collision/contact dispatch, movement and attachment ownership. Background images are not scene implementations. |
| Suitcase, toys and clothing | Original suitcase graphics, object inventory/evidence and many recovered object methods. | Implement actual inventory ownership, acquisition, placement, removal, clothing and every original toy/object lifecycle, including pet-to-object and object-to-object effects. |
| Rendering | Native anatomy, surfaces, fur, markings, controller and cache work; source XTexture construction and global weak image registry, image-data lifecycle, shared source/variant pixel locks and original palette remapping; XBitmap loading/destination dispatch, direct and differing-depth DIB conversion, indexed source codec/palette tables/cropping, tile/offset orchestration, indexed/nonindexed drawing and encoded sprite pixels; LnZ resource acquisition, directive parsing, pinned-host CRT ordering, outer-loader orchestration with all16 listed geometry consumers, owned paint vectors, clothing construction/resource rows/typed geometry/removal/cleanup and adjustments, native module-loading/path/error orchestration, fur-section parsing/copying/finalization/destruction and texture selection/population; imported texture/LnZ APIs with native library-clone ownership; application palette/table lifecycle and verified data-only palette import/API; individual rendering integration. | Complete main-runtime clothing image ownership and bound-pet attachment/detachment, body adjustment, sound startup and live platform/global/world providers; preserve explicit foreign-surface, locale/input and runtime-profile boundaries without hiding native buffer quirks. Use the complete native actor/render pipeline in the main game, preserving original poses, geometry, projection, ordering, shading, textures, eyes and attachments across all breeds and states. |
| Audio | Original sound lookup/conversion, channel routing, scripted cues and playback lifecycles. | Connect automatic pet, scene, toy and interface sound with original selection, timing, effects and ownership. Volume/mute controls must not alter native selection or RNG. |
| Pet identity and persistence | Pet/breed readers, protected copy editing, file library and recovery/backup. | Finish the persistent roster and native mutable state; retain identity, personality, learning, relationships, life state and resources through import, save, reload and export. Preserve unknown fields and originals. |
| Life simulation | Recovered saved values and individual trait/modifier/size kernels. | Complete original needs, aging, growth, health, sleep, genetics, breeding, pregnancy/litters and life-stage behavior, including their interaction with time and persistence. |
| Multiple pets, hosts and mini-games | Partial peer, world-reference and relationship machinery. | Implement the original multi-pet/visiting-host behavior, playsets and every mini-game, with original rules and persistence. Capacity extensions are separate explicit options after baseline parity. |
| Game interface and workflows | Original-style menus, suitcase artwork, contained settings, local-file UI and accessibility work. | Finish all relevant original commands and workflows against real systems, including adoption, travel, inventory, photos and game options. No fake working commands or substitute dashboard. |
| Packaging and operation | Project-local asset import, manifests, local server and browser preferences. | Finish portable operation, save/resource recovery, supported display changes and deployment without an original-installation dependency. Production hosting must not expose the development server. |

## Integration order

1. **Establish one authoritative native game runtime.** Connect actor construction,
   the actual shell/world tick, state-machine dispatch, goal/plan management, SCP
   execution and resource/target ownership. Eliminate disconnected parallel state.
2. **Replace the current interaction loop.** Bind the reconstructed
   `WhichBallBeingPet`, `HandlePetting`, cursor feedback and per-ball fuzz history
   to real projected geometry, cursor ownership and trait/reward services.
   Cleanup, cursor commands, original-image delivery and shell/actor scheduling
   are reconstructed; connect constructed live GoalManager tokens, goal/plan registry dispatch,
   original scheduling cadence and the remaining world/lifecycle services.
   The three pet update phases now run as distinct native defaults, including
   input picking, persistent rectangle history and delivery orchestration.
   PetSprite/AlpoSprite/ScriptSprite/Sprite/PetzInfo/LnZ bodies and manager allocation
   now compose with startup stages and native manager updates. Alpo/Host/ScriptSprite initialization,
   full startup sequencing, Ballz initialization, entrance-goal construction/insertion and original
   admission/goal-activation decisions are recovered.
   Script-owned queue construction, shared XMemory selector operations and
   native registry/reserved-ID search are recovered; real resource, registry
   and platform-memory services, startup identity/world consumers, child
   construction and remaining emotion/goal/plan behaviors remain open;
   the main application does not yet own an authoritative native actor.
   Connect the recovered petting states to player input and the
   persistent actor. Do the same for the other original player interactions.
   The petting thread is the next integration task, not a reduction in game scope.
3. **Complete the interactive world and autonomous behavior.** Run real scene
   geometry, inventory, toys, clothing, goal arbitration and peer interactions
   through that runtime. Cover all original branches rather than selecting only
   convenient actions or resources.
4. **Complete life simulation and save continuity.** Finish every changing pet
   system and its original persistence consequences, then verify long-running,
   multi-pet, save/reload, breeding and life-stage scenarios.
5. **Finish original workflows and parity.** Integrate all game surfaces,
   mini-games, rendering/audio paths and remaining resources. Validate original
   gameplay first; apply the explicitly requested quality-of-life changes without
   replacing or simplifying it.

Do not add another standalone viewer, demonstration scene or temporary game
asset to stand in for one of these tasks. Keep necessary fixtures and diagnostics
in development/test tooling; the delivered feature must run in the game.

## Completion criteria

A system is complete only when:

- Its original behavior and relevant native inputs/outputs are established.
- The real game creates its state and supplies every reached dependency.
- Inputs, autonomous decisions, animations, sounds and world effects execute
  through it without fabricated results or missing-consumer no-ops.
- Interruption, completion, ownership cleanup, scene changes and persistence
  work through the same authoritative state.
- Original-resource regression tests and end-to-end gameplay checks cover its
  normal, alternate and failure paths. Visual parity requires appropriate
  original-game reference comparisons, not merely changing pixels.
- Its remaining limitations are resolved, not hidden behind a new name, default
  animation, prototype statistic or increased test count.

Existing non-equivalent code is replacement work, not an approved gameplay
change. Do not rename save keys or discard existing user data just to remove
the word "prototype"; migrate and preserve data deliberately.

## Quality-of-life boundary

Preserve the original game presentation and interaction flow. Approved
modernization includes contained dialogs, responsive display/fullscreen and
UI scaling, accessibility, user-controlled backups, and optional runtime/debug
controls. Omit obsolete screensaver and operating-system startup integration.
Gameplay-affecting extensions, including expanded host/mini-game capacity, must
be explicit options rather than silent changes to the one-to-one baseline.

## Startup resource checkpoint

Startup now defaults to recovered breed/seed selection and adult/juvenile LnZ
loading (`57d920`, `4c7700`), descriptor-library preparation (`4c6e60`), and
separate aggregate cleanup (`4c7680`). Resource providers accept actual native
library aggregates while retaining opaque-source and module identity checks.
Added-ball scalar copying and texture fixup (`472880`, `46e5e0`) also have defaults.
The lower loader now supplies all16 listed geometry consumers, clothing
construction/resource-row orchestration and removal, clothing adjustments, and
fur parsing/copying/finalization with matching reset destruction. Original-data
tests retain native scratch padding, factor-copy quirks and allocation ownership.
State-name loading (`48fd10`) composes with numeric-ID resource loading (`442460`)
and verified project-local original STBL data. Component, executable-evidence and
fresh-browser tests cover these paths and their ownership/failure behavior.

The main application still does not own an authoritative native actor. Shared
memory, Shell/Oberon/Crib construction, utility sprites and original resource
decoding now have composed implementations. Next dependencies include live
application platform/module providers, original image delivery, script and
PetzInfo/save loading, audio device ownership and the remaining identity/world
consumers. Complete these with the
application's actual memory/module owner and imported resources; do not supply
successful placeholders or attach the prototype clock as native scheduling.

Clothing parsers `426fa0..427573` (flat) and `427ef0..4285c7` (added) now
reuse native section preprocessing, texture loading and line/paint scanners,
preserving reused scratch bytes, count-before-construction order and exact
vector shrinking. Original definitions use **CLZ** resources and pass through
native `rt` resource loading before preprocessing. Sweaters, Sphinx Pants,
Bowler Hat and Antlers provide installed fixtures for both species. Module
loading/path resolution (`479470`, `479330`) also has defaults. The clothing
provider now supplies allowlisted imported CLZ/BMP packets, verified export
metadata and module references, sharing common Rez identity with breed resources.
The deferred module queue preserves native append/flush/exit behavior; the main
runtime still must own the queue and invoke the actual lifecycle call sites.

Age-blended geometry now defaults to `57da00`, `473100` and `473500`: owned adult
copy, all numeric blend helpers, Fudgers and Ballz rebuild orchestration.
Contiguous numeric backing must alias the real LnZ storage. Tests cover deep
ownership, original padding, integer wrap and floating-point exponent behavior.
Reached Ballz/world providers remain open. Fresh
browser checks verify the187-entry clothing catalog and five original modules
in addition to the ten typed-geometry cases; they do not establish full startup
or original-image rendering.

BHD base-size loading (`452640`), cached-frame purge (`452690`) and the existing
base/added-ball initialization helpers now compose through geometry reload.
Added-ball and projection consumers use live record views over the parsers'
numeric arrays. Appearance restoration (`457870`) and saved overrides (`457710`)
default to actual color/texture changes and container/typed clothing attachment
and removal. Flat clothing retains native backups, paint ownership and line
restoration; added clothing uses the recovered insertion, transform and removal
helpers. Tests compose these paths with shared byte storage and ownership, and
original Argyle/Reindeer and Bowler/Antlers/Sphinx Hat ArabHost definitions cover
both species. These are startup
dependencies; actual platform/resource owners and a live main-game actor are
still required before clothing startup or gameplay is complete.

Saved-clothing reconstruction/validation now defaults to `4c7870`, including
descriptor lookup/construction (`4259c0`, `426b30`), original CLZ loading and exact
typed copy constructors. It replaces adult/juvenile containers, processes slots
1..17 and retains accumulated validity before geometry and error notification.
Original Argyle/Bowler fixtures cover module, section, texture and deferred
module-release ownership. Sound startup (`48ba90`) now owns mixer construction,
sound-list acquisition/counting and XMemory lifetime; native name lookup shares
the real line reader. Original Alley Cat tests resolve all623 entries through
raw mixer/XMemory owners. Mixer stop and deleting/nondeleting destruction now
default to recovered handle, buffer-pool and last-owner cleanup. Mixer
initialization (`42eeb0`) now owns event publication, device/capability setup and
primary-buffer format/play ordering. Reached platform and COM operations still
require the actual audio backend.

Earlier utility-sprite creation (`4d0a10`) now composes the real Utility/Alpo/
Script/Sprite constructors, shared unique-ID allocation, intrusive actor links
and the canonical world registry. Bootstrap tests create all three utilities
before Fudger/base setup. Native scene insertion/removal and depth-first ordinal
collection now compose with actual Host, Area, hidden Crib and Oberon
construction. Crib registration owns its native name and reference; it does not
load an interactive ENV or select itself as the current scene. Interactive Area
loading, full Area destruction and reached shared base-constructor exception
cleanup remain open.

The main application still imports no authoritative native actor/world owner.
Shared allocation and typed storage now compose the full PetSprite/PetzInfo/
three-LnZ constructor chain with a size-agnostic byte allocator. XMemory,
retained frames, clothing records/textures, actor/scene vectors and script-stack
initialization share those owners. Original STBL browser loading and all623
ACSND names exercise that heap. Original CAT BHD and both STBL tables now compose
through SetStateMachine, Ballz initialization, four frames, selectors and eleven
stacks without constructor substitutions. Original Alley Cat HAIR6 exercises
texture acquisition, decoding, palette variants and complete image cleanup.
Native stack selection/queue consumers accept actual pointers while legacy trace
IDs remain supported. Save/restore and deleting/nondeleting stack destruction
also own their real snapshot allocations and preserve callback ordering.

Oberon construction owns the canonical registry and scene references;
`66a820` aliases its current-scene reference at manager+10. Static storage is
explicitly borrowed, not a malloc allocation. Shell construction/destruction
and global initialization now own the shell, screensaver configuration and options bytes; platform
operations remain explicit services. Borrowed automatic storage supports Area
scratch and registration-reference lifetime without counting frames as heap
allocations. Other transient reference-token consumers still need review.
Next work is application platform/resource ownership, the remaining startup
identity/life-simulation consumers, save-file loading, interactive Areas and
image/audio delivery.
These component compositions do not establish an authoritative actor in the
main application.

Script loading `47d910` now defaults to actual XLoad/XMemory, SCP overlay merging,
owned action/command tables, transition matrices and native SetAction/reset.
Original CAT composition continues from SetStateMachine through that loader on
the same heap. PetzInfo selection `57ea30` now owns the original intrusive swap
or unmatched initialization followed by appearance restoration. It selects
state; it is not a save-file reader. New-pet initialization `57e7d0` preserves
the breed-module virtual boundary, trick history, sparse fields and owned vectors.

Original Alley Cat `57d920` now completes after original STBL/CAT BHD startup,
loading adult/juvenile LnZ, textures, age blending, Ballz rebuild, actual mixer
initialization and all623 ACSND names. The test supplies explicit platform/audio
operations and verifies resource/handle cleanup back to its pre-breed baseline;
it does not establish a complete actor destructor or audible playback.

Verified startup-value providers cover all32 shipped breed modules and their
nine behavior families. SHA-verified module-owned vtable identities preserve
the concrete virtual46c boundary without treating abstract EXE tables as breeds.
Native trick selection and trait mapping now preserve decision tables, shared
RNG, live Personality/attitude ownership and timed modifier decay.

Concrete breed dispatch now binds verified inherited startup methods and the
actual local Genome overrides from all32 shipped modules. Overrides retain
their gene order, bit masks and conditional color draws; Bunny/Pig species
predicates come from their actual bodies. Concrete GetSprite construction now
publishes the actual module-owned secondary tables and verified Host RTTI paths;
general virtual dispatch and full actor destruction remain separate work.

Startup now defaults to recovered TextInfo/CommentInfo/AncestryInfo construction
and owned ANSI strings, Genome construction and attitude factories, Personality
construction/relationship learning, biorhythm initialization, Drama entries and
Matchmaker encoding. These share the actual allocator and PetzInfo pointer cells.
Biorhythm tests retain recent saved values and conditional random draws; Drama
tests retain allocation, deep-copy, reentry and native-unwind behavior. Matchmaker
tests preserve signed seed arithmetic, age/trait gates and the original exclusion
of a matching last-mate GUID. Production time, UUID, stack scratch, file existence
and resource/palette services remain explicit platform inputs.

The original Alley Cat composition continues through actual new-pet/trick setup,
its concrete Genome override,41 sprite and22 behavior attitudes, Personality
construction and self-learning, biorhythms, three Drama entries and Matchmaker.
Temporary Genome LnZ storage returns to its prior heap/resource/stack baseline.
Recovered member destructors release relationship, Drama, Genome/attitudes and
Personality ownership; the fixture does not claim complete actor destruction or
application-owned gameplay.

The next startup closure follows `4d1a50` execution order: finish remaining receiver
dispatch and actual application/platform ownership, compose the
remaining world registration/admission and run the resulting actor in the game.
Persistent save-file loading remains separate work. Component startup is not
main-game activation; the authoritative application owner remains required.

## CAT 13 callback validation

The installed-resource CAT 13 callback regression now checks the synthetic
caller's continuation before expecting completion. After the child returns,
the caller's frame 8810 supplies pending alignment and frame 8811 is emitted;
the next update completes the caller. The former `[8811,false,0] != [null,true,0]`
failure was an incorrect test expectation, not a runtime callback defect.
Both shell callback paths check return depth, alignment, caller cursor and final
completion. This verifies the native execution component, not live petting
integration. Run it through the installed-resource script suite documented in
[Testing](testing.md).

## Preservation goal

The target is a complete browser-native reimplementation of Petz 5, not remote
streaming of the Windows executable. Original assets remain separate from the
engine. Python currently decodes assets; gameplay and drawing execute in the
browser. Docker is a later deployment concern, not an engine dependency.

Progress must distinguish decoded file structure, approximate implementation,
and behavior verified against the original game. Passing a parser test does not
establish gameplay or visual parity. The original program should eventually be
used separately as a behavioral reference, without allowing this project to
modify the source installation or its saves.

The integration order above supersedes the earlier rendering-first investigation
sequence. Rendering, persistence, life simulation and complete original game
surfaces remain mandatory; none is deferred out of the remake's scope.

### Requested expansion goals

**Presentation baseline:** the rebuild must match the original Petz 5 game
window, scene-first composition, top menus, original toolbox artwork and
interaction flow. Modern scaling, widescreen/display support and debug tools
extend that interface rather than replacing it with a website dashboard.
The current scene-first shell is an intermediate layout correction, not a
completed reconstruction of the original menus or suitcase/toy inventory.
The previous diagnostic dashboard remains available with `?view=workbench`;
it is not the target game presentation.

Settings should follow the original **General Options** visual reference:
compact system typography, light-gray surfaces, square/beveled borders, titled
group boxes and native-looking checkbox/radio rows. Modern display/UI-scale and
debug options belong within that visual language, with responsive sizing and
accessible focus retained. Reference controls for weather, day/night, host
characters, photos or desktop startup must not be presented as working until
their corresponding runtime features exist. The reference establishes style,
not evidence that those features have been implemented.
Preserve the original visual language and relevant game workflows, not every
legacy operating-system feature. Omit obsolete screensaver activation/settings
and Windows startup/desktop integration rather than recreating them or adding
disabled placeholders. Modern browser-appropriate settings replace those needs.

Original toolbox asset decoding is implemented in
[`petz/ui_assets.py`](../petz/ui_assets.py) and integrated into the scene-first view.
It reads `SPR/CASE/1033` from the local `Resource/Petz 5 Rez.dll`, with the
verified `BMP/PETZCORNER/1033` palette and explicit sprite skip-run transparency.
`SizeBA` supplies the 256x222 yellow suitcase/blue shelves; `DoorA` supplies
the 85x98 red door at offset (9,112) within that cropped suitcase. The magenta
`ToyzA` placeholder is not a usable toy inventory. Fifteen focused tests cover
resource evidence and all 94 CASE/CASEDOOR frames. Decoding these graphics does
not establish native inventory behavior or pet/scene interaction support.
The local development server exposes provenance/sequence metadata at
`/api/ui/toolbox` and decoded PNGs at
`/api/ui/toolbox/{sprite}/{sequence}/{frame}`. Sprite names are restricted to
`CASE` and `CASEDOOR`; frame indices are bounded and invalid/missing assets fail
explicitly. There are no arbitrary filesystem paths or bundled private artwork.
These routes require the original resource DLL in the selected local asset set.

The scene-first view now uses the **File / Options / Web / Help** menu headings,
compact rectangular dropdowns and classic **General Options** styling.
**File -> Import From** contains local-file access; **Options** contains settings
and the expandable controls tray. The menu headings and Import From structure
are reference-backed; reconstruction-specific commands are modern additions,
not a claim to have implemented every original command.

The original suitcase and door are composited at their verified relative
coordinates. They are currently **noninteractive artwork**, not a functional
native suitcase inventory. Working prototype interactions stay in a separate
controls tray, collapsed initially, rather than being assigned to fake toy
thumbnails. Image loading has explicit errors and retry; failures do not block
playroom initialization. The workbench does not request toolbox artwork.

Menu validation covers 320px at all four UI scales, keyboard navigation,
submenu containment, dismissal/cancellation, blocked click-through and original
action/audio suspension/resumption. Original-art checks cover dimensions,
offsets, alpha, failure/retry and workbench isolation; scene-window checks cover
320x740, 1024x820 and 1900x1002, including pet-panel focus, carry and library access.
Run these focused checks against a server with the new UI-asset routes:

```powershell
python -m tests.check_game_menus_browser --url http://127.0.0.1:8000
python -m tests.check_toolbox_art_browser --url http://127.0.0.1:8000
python -m tests.check_game_window_browser --url http://127.0.0.1:8000
```

- **Display settings:** window/fullscreen sizing, multiple-monitor/DPI changes,
  ultrawide layouts and independent UI-element scaling. A website can adapt to
  browser displays and supported screen-selection APIs; it cannot change the
  operating system's monitor resolution. The first contained settings release
  now provides UI scale, wide viewport-fit layout, current-display fullscreen
  and viewport/DPR reporting; monitor selection and wider native cameras remain open.
- **Expanded mini-game/playset occupancy:** remove fixed participant limits for
  player pets and the visiting animals called **hosts**. Stage this after the
  roster and room loops exist, and verify native rules rather than assuming the
  original restriction was purely a hardware limit.
- **Settings-gated in-game debugging:** expose useful state, geometry, action,
  resource, audio and simulation tools inside the game, including age-up/de-age
  once runtime aging and persistence are supported. Keep tools disabled by
  default, preserve original files, and clearly label state-changing operations.
  The first settings-gated, read-only live inspector is implemented below.
- **Website-owned versus browser-owned files:** follow the
  [custom-file storage plan](browser-storage-plan.md). Custom `.cat`,
  `.dog` and `.pet` files belong in browser storage with user-controlled backups,
  not persistent server storage. Only approved shipped assets/base-game pets
  belong in the hosted catalog.

### Contained game UI

All reconstructed game menus, popups and dialogs must stay inside the game
context. Render them as in-game overlays owned by the game container, not as
detached desktop windows, browser pop-up windows or new tabs. Keep their
position, backdrop and scrolling within that container, including after
resizing or entering fullscreen. Oversized content must scroll inside the
popup rather than extend beyond the game.

Preserve the original menu actions and behavior where applicable, but
**intentionally change their window placement** to keep the game self-contained.
Keyboard focus, dismissal and restoration belong to the same game context;
modal dialogs must not leave gameplay controls active underneath them.
This is a requirement for the reconstructed game UI, not a claim that the
prototype already implements all original menus and dialogs.

## Native gameplay integration checkpoints

These checkpoints track dependencies within the full completion plan; they are
not standalone deliverables or a definition of a finished remake:

1. **SCP playback in the ordinary game:** a default/adopted cat or dog can run
   supported original scripts without importing a save or opening the script
   lab. The verified manual motion slice below is implemented; this does not
   establish original interaction selection.
2. **One genuine native interaction:** connect a verified player/scene input
   through native action selection, target/state setup, script execution,
   motion/sound, interruption and completion. Do not substitute an arbitrary
   animation or a prototype stat increment for native petting/feeding behavior.
3. **A working suitcase and toy:** retain original art, but add real inventory
   ownership, placement, actor/toy targets and one supported interaction before
   filling the shelves with apparently usable objects.
4. **Autonomous pet behavior:** connect both supported native idle branches and
   live script/look scheduling, then goal arbitration and persistent actor
   state. Randomly cycling animations is not a replacement for original AI.
