# Native gameplay and actor runtime

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

### Current prototype

- Discover installed cat/dog breeds and playscenes.
- Display an original scene background, decoded directly from its PE resources.
- Render 67 base balls plus the breed's added balls, preserving original IDs and
  keeping hidden utility balls available as attachment parents.
- Apply breed colors, size offsets and unconditional movement; render connecting
  lines using their endpoint width percentages, fill color and side colors.
  Connections use native endpoint-owned before/after layering rather than
  average-depth polygons.
  Added balls follow parent positions, including chained attachments.
- Play original animation frames. The inspector exposes their numeric indices;
  the original behavior-to-animation mapping has not been recreated.
- Walk to a clicked location, pet, feed, chase a new prototype ball, and carry
  a pet with right-drag or the **Pick up / Put down** control. While carrying,
  use the on-screen direction buttons or canvas arrow keys to position the pet;
  Escape releases it. Canvas keyboard controls also include P (pet), F (feed)
  and B (throw ball).
- Adopt/name a prototype pet. This replaces the single prototype save slot after
  confirmation.
- Save the pet, scene, position, and needs in this browser's `localStorage`.
  Saves are local to the browser profile and origin (including port), not server
  saves and not original `.pet` files. Hidden tabs pause simulation; there is no
  offline neglect. Viewing angle and animation preview are not saved.
- Responsive desktop/mobile layout, including 320px header wrapping. Carrying
  supports mouse, keyboard and touch; pause and confirmation dialogs block
  gameplay input rather than queuing it.

### Original SCP motions in the main playroom

In the scene-first game, use **Options -> Playroom controls** to expand the
controls tray. **Original motion** works for ordinary adopted pets as well
as imported original-copy pets:

- Cats: **Small turn**, verified CAT action 1244.
- Dogs: **Sniff**, verified DOG action 133.
- **Play original sounds** opts into original PCM playback; it is off by default.
- Playback uses the existing bounded SCP interpreter, not a new animation
  playlist. Stock pets load the exact resulting frame IDs through `/api/frames`,
  applying the existing yaw/glue trace. Imported pets retain their separate
  individual-LNZ renderer, age/fatness snapshots and native geometry path.
- Actions finish or stop back at the prior model. Pet/feed/carry input interrupts
  playback; successful adoption and animation changes cannot leave an old
  action owning the new pet. Failed replacement requests preserve the prior
  action/model, and stale requests after page hiding cannot publish playback.
- **Cancel action load** remains available while a motion is preparing. It
  aborts script, frame and sound requests, cancels blocked audio resume/decode waits, and
  stops any previous motion/voices. Cancelled requests cannot publish later;
  another motion can be requested after cleanup. Page hiding also aborts loads.
- Menus/pause retain the existing simulation and audio freeze behavior. Original
  save slots are untouched by stock playback; species comes from the installed
  breed catalog without migrating the prototype save schema.

**Still not native interaction AI:** the Pet, Feed, ball and needs rules remain
prototype behavior. These two manual motions are the first usable main-game
SCP connection, not autonomous decisions, pet-to-pet reactions, native feeding
or a working toy inventory. Stock-pet rendering remains the existing approximate
renderer; this milestone does not silently replace it with imported-pet anatomy.

Focused tests verify actual SCP/frame/audio requests at 375/1280px, moving
pixels, wrong-species rejection, pause/completion, failed-frame/audio rollback,
page-hide cancellation, adoption, carry, animation preview and reload:

```powershell
python -m tests.check_stock_scp_browser --url http://127.0.0.1:8000
python -m tests.check_original_browser --root http://127.0.0.1:8000 --workbench
python -m tests.check_original_audio_browser --url http://127.0.0.1:8000 --workbench
```

The latter two suites explicitly exercise the diagnostic layout so advanced
research controls remain visible; separate menu/scene-window tests cover the
default game's contained navigation.

### Reconstructing the native petting system

`web/native-petting.js` reconstructs the original contact-ball-to-region
classifier, 40-entry petting-mode history, `GetBadPetReaction`, `AmIPetting`
and `PetRegionSwitch`. It shares the actor's actual state-machine record rather
than keeping a second current-state variable.

The recovered producer selects native states and queued actions:

| Native contact branch | Recovered result |
| --- | --- |
| Ordinary region, shell mode 2 or 3 | Enter state `0x34` |
| Region 3 reaction | Unified action 190: CAT 584 / DOG 99 |
| Region 4 reaction | Unified action 193: CAT 308 / DOG 32 |
| Region 5 reaction | Native percentage predicate selects CAT 108 / DOG 219, or unified action 1: CAT 210 / DOG 305 |

Reaction branches call `ResetStack(1,5)`, push the selected stored action with
arguments `(-1,0)`, then enter state `0x37`. These are recovered action IDs, not
invented animation names. Original mode history, species reads and shared RNG
ordering are preserved; reached missing host operations fail explicitly.

`web/native-petting-states.js` reconstructs four original state executors:

| State | Native handler | Entry |
| --- | --- | --- |
| `0x34` | `StatePetting::Execute` | `0x4d4320` |
| `0x35` | `StateMayEndPetting::Execute` | `0x4d5300` |
| `0x36` | `StateAfterPetting::Execute` | `0x4d5600` |
| `0x37` | `StateUpsetPetting::Execute` | `0x4d5750` |

These preserve entry/exit, mode progression/decay, contact resumption, native cue
selection, sound/gaze decisions and completion transitions. State `0x36` uses
unified action 189, mapped to CAT 211 / DOG 1245. The executors consume the
shared mutable actor and require real consumers for reached sound, gaze,
trait, peer and GoalManager operations. They do not substitute stat increments
or no-op callbacks for those effects.

Composition tests start with actual contact picking and `HandlePetting`, then
connect the native state machine, unified-action mapping,
stored-action loader, mutable command queue and frame dispatch. In particular,
the pet script dispatch uses the recovered skip-boolean/output-mask contract,
not a trace-frame timer. The composed cycle enters `StateMayEndPetting`, decays
its mode and completes the actual queued action, then runs native cleanup,
clears per-ball fuzz, queues the original cursor transition and resumes the
GoalManager's existing plan phase through its registry dispatch boundary.
It does not invent an idle transition there.
This establishes executable-backed engine control flow, not a complete browser
petting interaction. Run the focused control-flow and original-binary evidence
tests with:

```powershell
node --test tests\native-petting-input.test.mjs tests\native-petting.test.mjs tests\native-petting-states.test.mjs tests\native-petting-cursor.test.mjs tests\native-petting-cleanup.test.mjs
$env:PETZ_GAME_DIR = 'D:\Others\Petz 5'
python -m unittest tests.test_native_petting tests.test_native_petting_cursor tests.test_native_petting_cleanup
```

This is engine reconstruction, **not a new click-to-animation shortcut**.
The native `HandlePetting` eligibility/goal/reward path and
`WhichBallBeingPet` hit-testing are reconstructed, but still require the
authoritative live actor/world bindings described below. The playroom's
prototype Pet button is not silently relabelled as native petting.

#### Native contact input boundary

`WhichRegionBeingPet` (`0x4d5b20`) calls pet virtual slot `+0x5c0`, which
resolves to `WhichBallBeingPet` at `0x4d5930` in both pet vtables.
The contact picker checks cursor/shell eligibility and held-object exclusions
before calling the geometry picker at `0x457d00`, with the live resource object
at actor `+0x3080` and current BallState at `+0x31b8`.

The geometry picker traverses native draw order backward, excludes inactive
added balls and omitted balls, and tests strict interior bounds around projected
ball coordinates. Points exactly on any edge are excluded. It is not a generic
nearest-ball or circular-distance test. The pet wrapper then applies native
ball-mapping exclusions and its mapped-ball-0 fallback. A screen-space
pet rectangle, guessed anatomical region, or unconditional no-hit value cannot
stand in for that producer.

[native-petting-contact.js](../web/native-petting-contact.js) implements these
entry points, including scene-reference acquisition/release, signed-short frame
prefixes, signed 32-bit coordinate arithmetic and the original species-specific
31-entry universal-ball tables. Universal ball 0 maps to **-1**, not model ball
0. Contact rectangles exclude all four edges; scene eligibility rectangles use
half-open bounds. The mapper treats nonzero species as dog, whereas the region
classifier only recognizes species 0/1 and returns region 6 for other species.

[native-petting.js](../web/native-petting.js) implements `HandlePetting`
(`0x51eb60`), including disabled/GoalManager/state gates, pending attachment
handling, contact-history resets, reward/interaction ordering, trait descriptor
lifetime, the shared shifted-RNG branch, alignment, newborn sound and region/state
dispatch. The cursor fuzz backup copies exactly 144 DWORDs in forward order,
including the original behavior for overlapping buffers. Byte/float backing
stores are rejected rather than silently truncating native words.

The active interaction also has recovered default consumers:

| Method | Original entry | Behavior |
| --- | --- | --- |
| `updatePettingCursor` | `0x4d6100` | Queue/suppression gates, fresh region, alternating feedback flag, region/mode cursor action and two release commands |
| `updatePettingFuzz` | `0x4d6220` | Three contact/strength pairs, mapped-ball exclusions, signed increment/decay and ordered per-ball writes |
| `clearPettingFuzz` | `0x4d6020` / `0x46dfa0` | Clears the base-plus-added ball range, not allocation padding |
| `setPettingFuzz` | `0x46df60` | Writes parameter `field1da70`, excluding colors 19/20 and marked `field3218.field18` balls |
| `getCursorMovement` | `0x4d5cb0` | Original unset-X sentinel and rounded distance from the saved cursor point, including signed integer overflow |
| `hasUserStoppedPetting` | `0x4d5f40` | Expanded half-open pet bounds, four button-history bytes, fresh cursor reads and stationary-brush exception |
| `isPetGettingMoreIntimate` | `0x4d5830` | Trait-sized stable-mode history followed by the species/mode-specific 5%, 15% or 75% predicate |

Fuzz history is not a new petting-mode calculation: unchanged/excluded contacts
still advance strength; strength above 7 drops by 2 rather than clamping, and
duplicate historical balls retain the last write. Cursor feedback likewise
preserves the original every-second-eligible-update behavior rather than
inventing a browser animation timer. Input, continuation and state/queue
composition tests cover these paths; original-PE tests pin complete bodies,
virtual slots, mapping tables, cursor dispatch and parameter storage.

The state executors use these gesture/history methods by default while retaining
actual virtual overrides. Movement shares the existing native rounded-distance
kernel with sprite kinematics: signed squared-distance overflow can produce an
unordered square root whose native result is zero, not an absolute-distance
fallback. Stop detection rereads the cursor after measuring movement and reads
button-history slots only until the first pressed byte. Intimacy preserves older-
then-newer mode comparison order and consumes no random draw after a mismatch.

#### Cursor command ownership and cleanup

[native-petting-cursor.js](../web/native-petting-cursor.js) implements the shared
cursor manager's transitions, command insertion and native tick consumer. It
uses the original 23 command rows, fixed physical queue, native compaction and
first matching transition search. Actions 10/11/14 consume the shared RNG and
use cursor-owned native sound before queueing; repeated actions are not silently
deduplicated. The same recovered held-object predicate serves both brush
detection and feedback suppression.

The cursor manager is global, not one queue per pet. Queueing does not advance
frames. The recovered shell update schedules `tickPettingCursor` once, before
actor phases. Frame application defaults to the recovered `0x45f310` operation
in [native-cursor-frame.js](../web/native-cursor-frame.js). Its browser host applies
decoded original images and hotspots, not generated cursor shapes or animation.

All 98 supplied cursor groups have verified monochrome masks and hotspots.
Resources preload before synchronous native updates. The host preserves class-
cursor-before-containment ordering and the distinct emitted/applied frame fields
(`field11c` / `field120`). It uses the same live shell as scheduling: `flag28`,
`flag29`, `flag2b`, scalar `field2f8`/`field2fc`, and the `field2ac` rectangle.
Destination-inversion masks, Win32 system cursor frames -100 through -95, and
mode-5 OS-pointer warping are explicitly unsupported by this browser host;
it does not silently replace them with approximate CSS shapes.

[native-petting-cleanup.js](../web/native-petting-cleanup.js) implements
`CleanUpAfterPetting` (`0x4d6040`) and the reached GoalManager deletion, copy,
clear, update and plan-phase logic. Cleanup transitions the cursor to state 0,
clears native per-ball fuzz, restores the appropriate eyes/gaze and either
removes the flagged goal or resumes its plan. It does not clear unrelated
ownership flags or force an idle state.

The live manager's `field14` contains ten fixed-identity GoalTokens with embedded
PlanTokens. Native assignment preserves token addresses and reference-link
ownership, including fields intentionally not copied. Plan phase counters,
history writes, slot compaction and resumed execution are covered separately
and through the full contact/state/SCP/cleanup composition. Goal generation
and goal/plan registry dispatch remain real required services, not empty
successful callbacks.

#### Native shell and actor update ownership

[native-application-construction.js](../web/native-application-construction.js)
owns the original 0x48-byte Application storage, listener and command vectors,
CRT registration and destructor sequence. Application `+1c` refers to the world
controller; the update wrapper obtains the separate Shell through its native
global accessor. [native-world-controller-construction.js](../web/native-world-controller-construction.js)
constructs the four-byte controller and its five shared reference rows, with
the original link and retirement ordering. The browser message-loop owner in
[browser-native-runtime-loop.js](../web/browser-native-runtime-loop.js)
composes the recovered timer and application update, enforces one owner per
world/application and stops scheduling after a callback failure. It preserves
queued timer-message behavior on stop and retires its messages and window on
disposal. Full application bootstrap and main-page ownership remain incomplete.

The browser filesystem mounts an ordered, immutable resource namespace for
native directory discovery and file input. Shared module routing composes the
verified breed, toy, room and data-module exports. Original-resource integration
constructs the Shell, acquires its six resource modules and initializes the
catalogs with eight suitcase toys, the Family Room, the Adoption Center and
two breeds in all three modes. It verifies catalog sorting, current-directory
restoration and balanced module, allocation and display-context ownership.
This bounded catalog check does not cover every installed module or complete
application startup.

The application icon provider preserves original group 100 and image resources
99/100, validates their source and payloads, and supplies a shared browser icon
with the original transparency mask. Hidden-window initialization `405f20`
composes class registration, DOM window ownership and the original `402390`
window procedure in Edge. Its creation messages pass through `403590`, the
Case prefilter `4ce4b0` and native sound-pause dispatch. The application
initializer `402570` retains complete outer ordering in component tests.
Main-window creation `405ff0` passes in Edge with the original menu resource
120, title, creation messages and a 371x250 client rectangle shared by DOM
layout, `GetClientRect` and `ClientToScreen`. Interface construction `406740`
and `407b80` creates original system-color brushes, the monochrome checker and
bitmap 507. Splash startup `416110`, painting `416a60` and cleanup `416980`
pass in Edge with original dialog 174, all three 406x396 mode bitmaps and
converted quote fonts. The bordered dialog has a 404x394 client area, matching
the Windows comparison. Graphics startup `4f1e90` composes cursor, display,
surface and renderer construction. Math startup `490590` generates all 514
sine/cosine DWORDs with original Windows x87 comparisons. World initialization
`4f21e0` has its complete outer order and five MouseSprite constructors.
Oberon initialization `4ccac0` composes Crib, Case, Hart, Cursor, Banner and
Utility startup, required Area loads, Screensaver/Transitory construction,
catalog loading and saved-area selection. Tests cover live global reloads,
intrusive scene ownership, translated names, the Nursery fallback and native
activation recovery. The special scenes own actual Host/vector storage;
Transitory retains the original stored name `Fullscreen`.

Registration `40c6e0` composes the original option writes, serial validation
`4864e0` and adopter-name updates through owned TextInfo and AncestryInfo strings.
Tests cover species selection, cached digits, registry changes during callbacks,
dialog cancellation and failure prefixes. Intro sequence `419980` uses the
original species page lists, next/back results and numeric template aliases.
Application `initializeAsync` retains startup state and automatic storage while
awaiting a browser modal result; its synchronous entry remains available for
native component tests. Component tests cover suspension and native exception
cleanup. An offline Edge check runs the complete first-run Intro sequence with
the original `419240` procedure and resource-defined browser controls. It opens
and closes the nested ordering dialog through real clicks, advances to the last
page and finishes with Enter. Original DIB artwork is painted through the native
bitmap routines. Dialogs, controls, paints, heap allocations, automatic frames,
GDI bitmaps and resource leases are released with zero requests after loading.
Help dispatch `40a080` and unavailable-help dialog `40cb30` have component
coverage; the browser's original help-file viewer remains an explicit dependency.

Mouse activation composes the three outer states `52ad30`, `52bd30` and
`52bbc0`, shared transition `4cbbd0`, and the complete embedded idle state
`52ad70`. The idle coordinator preserves owned predicate/query vectors,
captured tables, live trait storage and native exception cleanup. Real-heap
tests run both state machines through the original Area/Crib enable gates;
the Crib disables mouse behavior during initial activation. Other embedded
states and unrecovered idle virtual children remain explicit dependencies.

The Editor resource provider validates all 20 original resources, totaling
3,917,105 bytes, without shipping executable module code. Its constructor
`1000a440` uses the original 0x102c allocation, embedded strings and vectors,
resource labels, listener references and settings. Native exceptions unwind
completed members and the DownloadArea base. `GetSprite` returns the actual
adjusted Download receiver or one of the four auxiliary receivers. Editor
initialization `1000f160` composes DownloadArea initialization, the module-owned
Icons Filmstrip and one Lair with the original rectangle. Tests cover captured
tables, library ownership, publication before callbacks, live vector reloads,
cache reuse and unfinished-constructor cleanup. DownloadArea destruction
`4afee0` preserves its original member order, rectangle persistence and unwind
states; unknown populated child destructors remain explicit dependencies.
The custom Editor loader `1000bdc0` and initializer `1000be40` also have component
coverage. Its dimensions-based SurfaceMap constructor retains original copies
and frees the original game's lost temporary inputs, as documented in
[Original Petz 5 bug fixes](bug-fixes.md#empty-surfacemap-construction-leaks-its-temporary-buffers).

The Goto menu coordinators `408db0` and `408c90` use original menu resource 122,
owned native strings and bitmap lookup. Component tests exercise rebuilding,
catalog quotas, custom scene name overflow, cleanup and failure prefixes.
Full application startup, remaining Editor workflows and main-page runtime
ownership remain integration work.

Directory watcher startup `41bbe0`, worker `41c250` and cleanup `41c200`/`41c3b0`
run against the browser's virtual filesystem. Six client-owned workers monitor
filename changes in adopted pets, toys, clothes, both breed folders and scenes.
Cooperative waits preserve the original change, resume and acknowledgement
events without blocking the page. An offline Edge check adds and removes a
virtual file, receives both original window notifications, acknowledges and
rearms the watcher, then stops all six workers. It records zero remaining
native allocations, event/notification/thread handles or waits, and no requests
after module loading. The original `41c010` notification dispatcher composes
scene, toy, clothing and breed catalog refreshes, preserving original scanning,
filtering, sorting, dirty flags and acknowledgement order. Adopted-pet refresh
remains an explicit dependency. Scene requests through `4ceb10` translate and look up names,
update the pending intrusive reference and leave activation to the update loop.

The Family Room interaction fixture uses the full `4a9ac0` physics coordinator,
Area motion, surface-map sampling and ledge queries. All three modes pass a
mouse lift and native release, followed by 20 full world updates through flight,
landing, rolling and stable zero speed in Node and offline Edge. Canvas and
original Web Audio remain active after resource loading. This establishes a
bounded throw interaction; sustained autonomous behavior requires further
integration.

Shared-heap prediction uses `native-script-sprite-clone.js`: `47c550` allocates
and constructs the actual ScriptSprite snapshot, `47c5e0` copies its base
history vectors, raw state, BallStates, references and shared stack pointers,
and `47c5d0` restores through that same assignment. Flag 135 selects either
the source active-stack cursor or all eleven full StackState snapshots. Restore
reads the live destination snapshot flag. Destruction skips shared stack
ownership, releases retained resources and frees only owned storage. Alignment
requests store and read their increments and accumulators as binary32 bytes.
State 18's proximity and attachment coordinators compose this runtime with
actual held references, BallState attachment rows and carried-pet relationships.
All three modes pass original Brush pickup, exact following of the pet's
movement, three held world updates, native drop and post-drop rendering in
Node and offline Edge. Mode 1 additionally passes Plan 64 from phase 0 through
the complete approach and attachment sequence. Retained frame copies and
rendering share canonical row identities across geometry adapters.

State 1 routes object sound and use events through the original Family toy and
Case tables. `Case::Used` (`4e2de0..4e2f6b`) plays its selected response sound,
queries actual toy children when the open-case chance succeeds, moves the
selected toy into the current scene, and applies the original toy and Case
velocity impulses. Its tests preserve the captured CRT random import, live
object tables, predicate/vector cleanup and reused automatic output storage.
The Case's inherited `4a8ce0` sound-event handler also retains events for which
the original material table selects no sound.

Ledge and sharpening plans now use their complete native coordinators in the
shared goal/state dispatch. The source ranges below include the final return
and exclude alignment bytes; registry numbers are decimal.

| Registry entry | Original coordinator | Implementation |
| --- | --- | --- |
| Plan 5, BeOnLedge | `5537e0..553ed8` | [native-plan-be-on-ledge.js](../web/native-plan-be-on-ledge.js) |
| Plan 78, SharpenClaws | `567440..567a7a` | [native-plan-sharpen-claws.js](../web/native-plan-sharpen-claws.js) |
| State 6, turn | `5277f0..5278d2` | [native-pet-state-turn.js](../web/native-pet-state-turn.js) |
| State 43, ledge entry | `5215e0..521791` | [native-pet-state-ledge-entry.js](../web/native-pet-state-ledge-entry.js) |
| State 44, wall jump | `521840..521a42` | [native-pet-state-wall-jump.js](../web/native-pet-state-wall-jump.js) |
| State 47, ledge jump | `5224a0..5227cf` | [native-pet-state-ledge-jump.js](../web/native-pet-state-ledge-jump.js) |
| State 48, on ledge | `5228b0..523e36` | [native-pet-state-on-ledge.js](../web/native-pet-state-on-ledge.js) |

The plans retain weak ledge references, sprite targets, actual candidate vectors
and native manager transitions. Ledge actions `+640/+6a8/+6ac/+6f8` preserve
occupant-vector growth and retirement, reference assignment and reset-before-state
ordering. Their utility-point helper `+52c` and approach query `+74c` use live
Shell bounds and the shared CRT stream. State 47's `+3d4` helper preserves the
held-target facing intervals, model-ball point, relative target point and their
signed difference. Wall-jump viewport interruption retains its original alert,
flag, reset and manager-notification order.

State 48 includes ordinary action selection, goal 32's toy-drop phases, goal
85's Sink query and drinking phases, recent-event handling, and exit cleanup.
Its ledge occupancy counter belongs to the retained `+367c` target. Temporary
sprite references and borrowed pointer vectors have separate lifetimes; native
exceptions unwind constructed owners, while missing host implementations retain
the completed prefix. Prediction captures the original dispatch table and
pending target coordinates before child callbacks. Ordinary ledge choices also
retain the captured CRT import. The complete `+51c` fall-point helper at
`523e50..523ee0` uses one shared point through model-ball lookup, facing offset
and the live Area floor query, and leaves the caller output untouched when the
point is rejected.

The reached Family Room foreground `+1e4` query is its original seven-byte
`10002a40` body reading BYTE `+3c60`. Friendly posture `+3b8` dispatches through
[the verified breed implementations](../web/native-breed-friendly-expression.js),
including Calico/Mutt random targets and the Alley Cat trait update. Canonical
Pet/Cat/Dog tables retain `4b74d0`; breed overrides are not replaced with that
base body. Complete-body hashes, registry descriptors and common slots across
all 32 original breeds are pinned in
[test_native_goal_ledge_sharpen.py](../tests/test_native_goal_ledge_sharpen.py).
Shared-heap regressions cover Sink selection, retained ledges, event replacement,
allocation failure, captured callbacks and the unchanged-output fall-point
branch. These integrations still fail explicitly at unrecovered state or child
virtual dispatch; they do not establish coverage of every ledge interaction.

The contained browser windows supply client-to-workspace coordinates and client
rectangles to the native input wrapper. Placement and maximization use the same
live geometry as window rendering; native POINT/RECT storage and the input
wrapper's views are both supported. Tests exercise input after moving a window,
negative coordinates and retired window handles.

[native-world-update.js](../web/native-world-update.js) reconstructs the outer
shell update, pause/scene-transition gates, admission scheduling, world services
and reverse scene traversal. `createNativeWorldUpdate(shell, world)` exposes
`update`, `updateAdmission`, `transitionOrPause`, `updateWorld` and
`updateScenePhase`.

The original ordering is:

1. Update the cursor sprite's position and process transition/pause.
2. Increment the shared signed `shell.field368`.
3. Run admission scheduling at `0x4f2be0`.
4. Advance the single cursor manager at `0x45f190`.
5. Run world services at `0x4cdb10`: ordinal collection, three distinct actor
   phases, scene Z-order sorting, frame-output collection/publication and scene resolution.
6. Apply the pending native cursor reset, if reached.

`0x4f2be0` is admission/selection logic, **not the actor iteration loop**.
Pause still permits the preceding cursor-position operation but does not advance
the tick, queues or actors. Signed rollover, reverse child traversal, live list
reads, reference ownership and completed writes on failure are retained. The
host must provide genuine admission-selection and unrecovered scene lifecycle
services. Collection, ordering, pending deletion and frame publication have
native defaults. The historical `updateWorldSceneCollisions` callback wraps
`0x4c1ce0` sorting; it does not implement physical collisions. Native diagnostic
exception recovery is not used to swallow missing host implementations.

Frame publication composes original dirty-region merging, actor clipping,
background tiling, surface bounds/origins and fill/blit coordination. Renderer
construction, surface acquisition and screen lookup-table generation retain
actual heap/global ownership. GDI calls remain explicit platform providers;
the main browser game does not yet own this renderer. Screen-table generation
consumes 58,695 samples from the shared CRT stream. Its circle calculations,
like the biorhythm transcendental calculations, use binary64 and have not
been established as bit-identical to x87 extended precision.

[`browser-surface-platform.js`](../web/browser-surface-platform.js) provides
the reached 8/24-bit uncompressed surface storage and Canvas publication using
the shared heap. It preserves DWORD row padding, top-down/bottom-up order,
RGBQUAD palette colors and ownership, while converting published pixels to
browser ImageData. Compatible bitmaps use a private 24-bit buffer. This follows
the [asset conversion policy](assets-and-running.md#asset-conversion-policy);
the browser does not need Windows bitmap handles. Unsupported formats fail
explicitly. The adapter composes native fill/blit with owned memory-context
selection, exact-color solid brushes, NULL_PEN rectangles and unscaled SRCCOPY.
Its rectangle edges and pixel conversion match 50 Windows GDI comparison cases;
native fill, indexed-to-24-bit copy and filled circles also pass actual Edge
Canvas readback. Bound window and contained-desktop contexts support real
Canvas publication through the native blit, live backing dimensions and balanced
DC leases. Scaling, display-source copies, approximate palette matching and
application ownership remain incomplete.

The shared Ballz coordinator sorts the actual Cartesian points and reaches
line pixels with original texture locks. Circle dispatch and filled rendering
use the same surface bytes and screen tables, with native palette remapping,
texture placement, angle rebasing and balanced texture-variant locks. Embedded
pens retain their original shared storage. An independent comparison of all
129 circle sizes caught and corrected the integration boundary after the first
candidate pixel in lookup generation; RNG consumption is unchanged. Remaining
outline materials, paint, iris, rotated eyelids and whiskers have native
defaults. A regression completes fifty-five real world updates through Canvas
publication with colored pixels in the expanded raster surface and changing
pose rectangles. The initial twenty ticks remain outside the viewport; later
publications show a partial pet at the right edge, reaching 5,823 visible pixels.
Tick20 executes empty-roster admission selection.
Tick21 reaches state4 locomotion after original peer selection, requested-Fudger
updates and the viewport/gaze helpers. It queues the original movement action,
updates traits and completes the compound nearby-object query. The next reached
movement script processes its target-reference command and actual Ballz
focus/target callbacks. The existing controller commands run through the
stable55-tick regression. Tick39 passes state4 completion, goal-plan execution,
the action request and state4 exit, then reaches state1. Its reached playback and
viewport paths run, and the pet bounds move fully inside the viewport. Tick56
reaches nested layered playback and sound dispatch; later event bodies remain
explicit. Ongoing behavior and visual fidelity still need integration.

The Edge regression executes that same55-tick fixture with the original
resource APIs and actual Canvas/Surface/Palette implementations. The same
fixture passes in Node; 34 of 46 Canvas publications contain pet pixels.
Clock/RNG, shell-platform inputs and sound COM remain explicit fixture inputs;
updates are called directly. Browser timer ownership, production audio and
main-application startup remain separate work. The iris pen conversion follows the original rasterizer contract: eyelid closure is converted to scaled pixel height before
being passed to the rasterizer. This removes the observed gray trails without
altering movement or RNG; broader visual parity remains unverified.

Sound resource transport provides all1,225 original WAV rows through
`/api/native-sound-resources/{cat|dog|common}`. The original shell's separate
sound module vector is shared heap storage, ordered common, dog, cat; WAV
fallback reads it before the general resource vector. The reached KPLAY1 path
loads original data and passes WaveFile conversion, cache selection and
buffer preparation. Browser mono IMA conversion to PCM8/PCM16 matches Windows
ACM, including its treatment of partial final blocks. MS-ADPCM conversion to
PCM16 matches Windows for all 104 original compressed sounds; PCM8 seed-sample
behavior is also covered by Windows comparisons. `browser-audio-platform.js`
owns actual PCM buffers and Web Audio playback; an Edge test composes the
recovered mixer, WaveFile copy, selector, buffer Lock/Unlock and Play with real
audio rendering. The permanent `check_native_world_audio_browser.py` regression
completes 200 pet simulation ticks with that adapter and three original sounds.
The first contains 17,289 samples at 22,050 Hz from an owned 34,578-byte PCM
buffer. It verifies balanced actual Lock/Unlock and Play alongside 191 Canvas
publications, 179 with pet pixels. Networking is disabled after initialization;
the simulation, rendering and audio complete without gameplay requests. The run
reaches the Pause goal, its Metascript plan, autonomous candidate selection,
later locomotion and breed vocalization. Clock/RNG and non-audio shell inputs
are still explicit; main-app ownership remains open.

Vocal selection preserves the original emotion, parent, personality and shared
RNG branches. Unified actions 620 through 727 dispatch through each concrete
breed's original `+0x8d4` table: all 3,456 entries and all 32 complete mapper
bodies are checked against the supplied modules. Sheepdog retains its first-use
byte update; absent actions suppress layered playback. Breed-specific friendly
expressions preserve their four Fudger aims, captured RNG calls and Alley's
trait update. Base-class pure virtual slots remain explicit boundaries.

`browser-message-platform.js` owns asynchronous browser tasks for the recovered
shell timer and posted-message subset. It coalesces overdue timer delivery,
retains already synthesized messages after cancellation and gives the native
fast-mode continuation a separate task. Browser scheduling determines the exact
phase; this is not a claim of measured Windows timer precision. The queue copies
MSG pointer words without owning the referenced allocations. Explicit window
procedures and native application state are still required to connect it to the
main game.

`browser-palette-platform.js` supplies explicit system colors or reads the
browser's CSS system colors, preserving the original application PALETTE bitmap
and native palette transforms. Its truecolor profile follows measured Windows
output, including GetSystemPaletteEntries returning zero despite writing bytes
and GetSystemPaletteUse returning zero. Logical palettes own copied entries
when explicitly requested; no dummy handle bypasses native initialization.

Adoption startup has a fixed `/api/native-adoption-resources` data packet,
canonical shared module ownership, Filmstrip frame metadata, the ENV's derived
Sprite_Adpt construction segment, InitAdpt coordination and Door initialization.
`native-adoption-geometry.js` updates original button/icon bounds and the Door;
both icon rectangles deliberately use the first CatF frame. The complete
ENV/DownloadArea GetSprite startup passes in all three original modes:
Milk/Yarn, Bone/Star, or all four, alongside Sprite_Adpt. Tests verify actual
children, balanced resource leases, retained modules, exact shared RNG and
Filmstrip playback. A separate original-resource regression selects the ENV
room and completes actual entry, including scene finalization and sorting.
The full prior-room transition also passes a fresh-world regression, retaining
the outgoing pet snapshot and exact previous/current scene references. Actual
entry loads original thumbnails and day/night backdrop pixels through
owned native surfaces, then reads local time and the original Day/Night setting.
Weather startup creates all64 snow and256 rain particles with original SPR
resources and the real shell viewport. Browser window placement/show callbacks
have an adapter tested with actual DOM bounds and Canvas repaint. The
full transition passes heart-effect initialization, Crib lookup and the
outgoing pet snapshot. ENV entry intentionally skips base pet restoration;
re-admission follows the original countdown, and ongoing room updates are still
being connected. Every phase0 actor passes in the actual ENV probe. The
derived ENV update runs its own coordinator before the inherited Area child
walk. All actor updates, Milk's LightFrame hold geometry and weather controls
pass, reaching original foreground drawing after the backdrop blit. Cursor
initialization and original weather-particle updates have source-backed routes.
The Adoption packet contains39 rows and15,110,724 source bytes, including the
Cursor sound-name table. The shared Adoption fixture completes the room
transition and one full `updateWorld()` frame in all three modes, in Node and
fresh Edge. It paints the original room, controls, text, particles and toys.
All three modes also complete 20 actual top-level `update()` calls. The empty
adopted-pet registry permits the admission check to complete without inserting
a pet; the countdown resets to 80/120/120 and the pet's attachment remains
outside the active Adoption Area. Modes 1/2 play the second original ambient
sound at tick 20. Populated-roster admission and sustained room behavior remain
integration work.
Star and Bone have their canonical inherited update routes; Bone preserves its
own random rotation helpers. Shared rectangle-history storage preserves
signed32-bit coordinates across growth and overlapping shifts.

`native-shell-resource-initialization.js` recovers479b90 with actual data-module
ownership and separate general/sound vectors. Species LOGO resources are
transported and validated before publishing the original cat/dog availability
mode. `native-shell-startup.js` recovers the caller4795c0 and preserves this
initialization's original position. Packed version formatting and option writes
have original-body defaults. Browser settings persist through owned storage
and pass a fresh Edge write/reload/read test. Startup bitmap/label groups retain
captured deletion, live module reads and independent owning ANSI copies. Menu
bitmap scaling uses owned browser surfaces with Windows GDI comparisons for
BLACKONWHITE reduction. Full `4795c0` startup passes all three modes against a
bounded catalog of eight suitcase toys, two rooms and two breeds, including
the empty adopted-pet scan and balanced teardown. The original three menu
bitmaps are imported into `shell-media-resources.bin` for portable delivery.
Complete Application initialization and populated-roster startup remain
integration dependencies.

Foreground drawing dispatches original Adoption controls, LargePost/SmallPost,
Door and starter-toy bodies. Yarn's custom lines preserve local RNG and byte-step
quirks. Native text retains original font selectors, palette colors, alignment,
ellipsis mutation, font replacement and selection cleanup. In particular, fitting
uses size0 after the first measurement fails and appends two dots even when no
prefix fits. The actual ENV probe reaches the font platform after drawing its
backdrop and interface SPR. The font platform renders converted Windows
glyphs with original measured extents and a measured per-channel smoothing table.
All16 font profiles pass66 Windows GDI comparisons; Edge also tests the actual
native text coordinators and ellipsis. `/api/native-font-resources` reads the
preconverted asset without invoking GDI at runtime. Bidi/shaping, tabs, mnemonic
underlines and indexed text remain explicit. The shared all-mode Node/Edge
Adoption regression verifies complete 640x480 publication. In modes 1/2,
the actual ambient branch uploads 40,064 bytes of original PCM and plays once.
A Windows DirectSound oracle exposed reversed pan/frequency slots in the
browser adapter; the corrected mapping preserves original calls and RNG.
The main app still uses its prototype world. Original `.pet`, `.dog`
and `.cat` compatibility remains required
when modernizing internal resource representations.

The fixed `/api/native-toy-resources` packet supplies all 51 data resources
from the four original Adoption Center starter toys and eight shared Milk/Bone
model resources (59 rows, 491,380 bytes total). Shared packet verification
preserves exact inventory/digests, bounded payloads and existing module/lease
identity. Original strings and descriptors load in fresh Edge. The shared
original-resource fixture runs the registry, module acquisition, concrete
factory and full initialization for all four toys. Milk/Bone run actual 3D
resource/script loading and PopScript; Yarn/Star load both Filmstrips and apply
their original property RNG. Enclosing Area admission and ongoing toy behavior
remain integration work before these become playable toys in the main game.

[native-pet-update.js](../web/native-pet-update.js) reconstructs
`PetSprite::RunUpdate` (`0x4d2d90`) using the owning actor; the native receiver is
its embedded `+0x3430` interface. Base child traversal uses the same scene
scheduler, without advancing the global clock or cursor again. Input, events,
biorhythms, emotions, goals, global/pet state dispatch, layering and carried-object
updates retain their distinct original ordering. Nursery/notification gates,
countdowns and linked-object release are part of this update, not browser
interaction shortcuts.

The pet update uses recovered lifecycle, petting, GoalManager and StateMachine
update defaults. All three known pet interface tables dispatch distinct native
consumers: slot 0 runs input processing, slot 4 records rectangle history, and
slot 8 runs `RunUpdate`. An explicit world dispatcher can still override them;
the default no longer requires one just to reach these pet bodies.

[native-pet-update-phases.js](../web/native-pet-update-phases.js) implements
`0x4d2860` and `0x4a7500`, including their base child traversal. Input processing
retains live mouse/bounds reads, actual Cartesian picking even without a button
edge, reference ownership and original state-transition decisions. Its pending
state9 gate reads `execution.field3ed8.fieldc`: native `+0x3ee4` is that
reference's target, not a second scalar. The history phase retains allocation
identity, original growth/rollover and newest-first rectangle insertion.
Salon accessory loading/actions, grab/placement and scene insertion remain
real required consumers when reached.

[native-pet-lifecycle.js](../web/native-pet-lifecycle.js) implements `0x4d1270`,
delivery orchestration at `0x4d1390` and `IsOffspringDue` (`0x57eb30`). It retains
the original timing, child-slot, scene-request and notification ordering.
Actual child creation (`0x57eb70`) and child restoration (`0x4d1590`) remain
required large consumers; this is not complete genetics, breeding or litter
construction. No exported native name was found for the first two bodies.

The remaining environment, social, tugging, emotion-behavior, carried-goal and
rendering-maintenance services are explicit dependencies.

Composition tests run the shared shell tick through actor phases,
actual input/history phases, lifecycle, initialized EmotionManager, `RunUpdate`, petting, SCP completion
and native goal-plan resume without a replacement phase dispatcher. Separate
isolated-browser checks run the shell scheduler through actual original-image
delivery, pause and reset. These tests do not bootstrap the main game's
prototype scalar save into a native actor or claim that missing world/AI
services have been implemented.

#### Native initialization and global state machine

[native-pet-initialization.js](../web/native-pet-initialization.js) implements
`PetzInternals::Init` (`0x4d0800`, receiver pet+`0x3e04`) and
`SocialAwareness::Init` (`0x576c10`, receiver pet+`0x3f38`). These operate on
existing constructed storage, not a zero-filled replacement actor. They retain
untouched bytes, normalize the old byte by equality to one, consume the original
single raw RNG draw, detach live references without invented release callbacks,
and destroy vector entries in forward order before clearing their counts.
Vector allocations/capacities and embedded reference identities survive.

[native-pet-state.js](../web/native-pet-state.js) also provides the actual base
StateMachine constructor and inlined GlobalPetStateMachine constructor. The base
constructor leaves requested state `+8` and timestamp `+34` untouched; it does
not infer initial values for them.

The object at pet+`0x3d54` is **EmotionManager, not a drive manager**:
`InitPetSprite_SetPetManagers` constructs it at `0x4ff2c0`; its update slot is
`UpdateEmotions` (`0x4ff4c0`). Per-pet execution defaults to the recovered
manager implementation; `updatePetEmotions` remains an explicit host override.

The object at pet+`0x3d48` is **GlobalPetStateMachine, not a trait manager**.
The per-pet update calls `updatePetGlobalState` and defaults to its recovered
state update. Its original vtable's dispatch slot points to the verified
`RET 8` at `0x559cd0`; retaining that empty method is original behavior, not a
placeholder for trait simulation. Unknown dispatch tables require a real
consumer and fail explicitly if absent. The embedded pet state machine at
`+0x3d00` remains distinct and continues actual pet-state dispatch.

#### Pet construction and startup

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

[native-pet-construction.js](../web/native-pet-construction.js) implements the
outer PetSprite constructor (`0x4cf750..0x4cfc62`) and its small member
constructors. It retains embedded records, virtual-base behavior, allocation
ordering, two time reads and original RNG consumption. Native pointer aliases
share actual records: the pet state machine is `actor.stateMachine`, the update
interface's `field4` shares the `execution.field3434` vbtable pointer, and `execution.field4b64` is the target of
the reference at `field4b58`, not a duplicate resource pointer.

[native-alpo-construction.js](../web/native-alpo-construction.js) implements
the complete AlpoSprite body (`0x4a6700`), embedded update construction
(`0x4c04d0`), identifier construction and vector initialization. The outer pet
constructor uses it by default, retaining explicit overrides.
[native-script-sprite-construction.js](../web/native-script-sprite-construction.js)
supplies ScriptSprite construction (`0x47bb50`), retaining canonical
execution/Fudger/action-stack aliases and native untouched storage.
[native-sprite-construction.js](../web/native-sprite-construction.js) supplies
its Sprite base (`0x48cc20`, including `0x48b9b0`) and all reached constructor
helpers. The default Pet-to-Sprite construction chain no longer needs a base
constructor substitute. Its four 800/200-byte history allocations retain
allocator-owned contents, zero counts and native capacities without inventing
initialized elements.
Secondary action-stack pointers remain null after construction: real script
initialization must allocate them before layered startup. Empty working queues
are not fabricated to bypass that requirement.

[native-alpo-initialization.js](../web/native-alpo-initialization.js) supplies
Alpo identity initialization (`0x4a6e00`) and ScriptSprite initialization
(`0x47c9f0`), including its stack-allocation body (`0x47cb60`), as startup
defaults. Alpo initialization itself does not allocate script stacks: the
species-specific ScriptSprite stage creates six primary and five secondary
stacks before Fudger startup. The initializer consumes 150 shared RNG draws
and no time reads. Selector-buffer construction/allocation/locking default
to the existing [native-raw-memory.js](../web/native-raw-memory.js) bodies.
They retain the real memory handle, library owner, lock count and shared
600-byte backing; allocation/lock failures follow their original diagnostics
and completed-write ordering. Platform memory, shell and registry state still
require actual host services.

[native-alpo-id-allocation.js](../web/native-alpo-id-allocation.js) supplies
the original unique-ID search (`0x4ac930`). It snapshots screened actor
pointers, not copied IDs, then repeatedly scans their live WORD IDs and the
reserved LoadInfo records. Unavailable actors are excluded through the proven
virtual getter, backing/count reloads and zero-sized allocation/free calls are
preserved, and WORD rollover is not replaced by a new GUID or random identity.
Both identity-initialization call sites use this default. Reserved records
and the actor registry must be real shared state. If all 65,536 WORD values
are occupied, the implementation reports exhaustion explicitly rather than
reproducing the native infinite loop; it never supplies a duplicate fallback ID.

[native-petz-info-construction.js](../web/native-petz-info-construction.js)
implements the PetzInfo body (`0x4d7b10`), its base, nine trait constructors and
the three-LnZ aggregate. The outer pet constructor uses it by default and links
its actual `field1408` head.
[native-lnz-construction.js](../web/native-lnz-construction.js) supplies the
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

[native-ballz-initialization.js](../web/native-ballz-initialization.js)
supplies Ballz construction (`0x453920`) and initialization (`0x453e50`) as
ScriptSprite defaults. Its reference head and count share live storage, including
the LnZ-to-Ballz link; numeric zero and null library sources follow the native
NULL branch. Initialization copies signed BHD sizes, applies base/added-ball
modifiers and fatness, and builds four actual native frame caches. Header and
scratch XMemory operations reuse the existing allocation/locking bodies.
[native-ballz-header.js](../web/native-ballz-header.js) supplies the BHD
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

XMemory unlock is shared with [native-raw-memory.js](../web/native-raw-memory.js).
The actor-free `loadRawMemoryFile(memory,path,"rb",0,1)` override is optional:
[native-memory-loading.js](../web/native-memory-loading.js) supplies XLoad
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
[native-memory-destruction.js](../web/native-memory-destruction.js). Known
XMemory allocation/free virtuals have defaults; unknown subclasses still need
their actual dispatch, including XBallGroup's different allocator. The shared
application must supply live `getShlGlobals` configuration/module vectors,
file/resource platform services and canonical error globals. These requirements,
source-image initialization, subclass behavior and authoritative world activation remain
open; the tests' in-memory platform providers are not shipped game substitutes.

[native-ballz-textures.js](../web/native-ballz-textures.js) supplies the complete
per-ball `LoadTextures` (`0x454120`) by default in Ballz initialization, geometry
reload and clothing changes. Despite its name, this routine copies already
loaded LnZ texture owners; it does not load or decode image files. Root LnZ
determines the ball count and clothing/color exclusions, while own LnZ supplies
the texture indices and source vector. Clothing-only calls still run the entire
ordinary texture-copy pass before applying their additional replacement rules.

[native-texture-ownership.js](../web/native-texture-ownership.js) reconstructs
owning-pointer copy (`0x42b4f0`), XTexture copy construction (`0x4920f0`),
destruction and counted image-link cleanup. Each clone has its own 288-byte
writable prefix and library reference, but shares the exact image-data identity
through the native intrusive count. Growing the vector deep-copies old owners
before destroying them; shrinking destroys removed owners without discarding
capacity. Source slots are reread after allocation and self-assignment retains
the native delete-before-read behavior. Known textures also use this destructor
during LnZ reset. Native constructor/destructor exception unwinds retain their
specific cleanup, rather than treating arbitrary host errors as native errors.

[native-texture-images.js](../web/native-texture-images.js) supplies image-data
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

[native-texture-ownership.js](../web/native-texture-ownership.js) also
implements source XTexture construction (`0x491f80`) through
`constructSource(texture, libraries, pathBytes, width, height, flag, color)`.
It preserves the NUL-terminated byte path, rectangle, DWORD-wrapped aligned
stride, independent library clone and counted image reference. It does not
zero the unused path tail or decode pixels.

[native-texture-sources.js](../web/native-texture-sources.js) supplies the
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

[native-texture-loading.js](../web/native-texture-loading.js) supplies the
complete source-load orchestration (`0x4919a0`) by default, while retaining the
optional whole-body `loadNativeTextureSource(data, texture)` override. It creates
and loads an XBitmap, allocates/locks source memory, issues the original tiled
draw calls and computes both placement offsets. Tile bounds are inclusive:
even exact multiples issue the extra edge draws. Subsequent rows reset their
horizontal origin to zero. Exact repeat counts of at least two use half the
repeat count times tile size; other cases use half the destination extent.
The source stays locked for its caller.

[native-texture-bitmap.js](../web/native-texture-bitmap.js) reconstructs XBitmap
construction, reset and destruction (`0x434980`, `0x434ba0`, `0x434a70`), DIB
initialization/cleanup (`0x4396d0`, `0x4396f0`), file loading (`0x4361b0`) through
the existing native XLoad implementation, and the reached type-2 rectangle
accessor. Temporary file memory and library references are released through
the shared native lifecycle, not left attached to the texture. Bitmap data
dimensions are left untouched by reset; shared sprite members are destroyed
only when their count reaches zero, without inventing a vector free.

[native-texture-drawing.js](../web/native-texture-drawing.js) supplies the
type-2 bitmap entry path of `0x435540` and complete indexed DIB blitter
`0x43a210`. It clips the requested area against bitmap dimensions, an optional
clip rectangle and live destination bounds/origin, then dispatches drawing.
Known XTextures use their native rectangle, zero-origin and stride accessors
and the actual pixel-lock implementation. Indexed rows are copied forward
in DWORDs plus tail bytes while destination rows advance backwards.

The indexed fast path deliberately copies the complete source row, not the
clipped rectangle width. Its source point shifts destination placement rather
than advancing the source pointer. Overlapping buffers preserve forward-copy
behavior; out-of-bounds writes fail explicitly, retaining completed writes
instead of silently clipping them. This native blitter does not unlock its
destination. Source tiling therefore accumulates nested locks, which the
existing XMemory destruction/free path drains when the last owner releases
the image. Tests verify these quirks, exact bottom-up pixels, remapping and
final cleanup without a host drawing override.

[native-texture-dib.js](../web/native-texture-dib.js) supplies the direct
DIB loader (`0x439c30`) and its reached conversion/row-flip routines, used by
XBitmap file loading unless `loadNativeBitmapDib` is explicitly overridden.
It preserves the native 8/16/24/32-bit branches, padding, row orientation,
index-253 transparency, allocation and ownership. The 24-to-32 conversion
requires synchronous `getNativeBitmapDibPalette()`, returning the live BGR0
palette at `0x662cd8`; provide a 1024-byte `Uint8Array`.

[native-texture-dib-drawing.js](../web/native-texture-dib-drawing.js) supplies
the complete nonindexed dispatch target (`0x439e90`), while retaining the
`blitNativeBitmapDib` override. It preserves live surface callbacks, forward
copies, overlapping storage, destination row direction and retained locks.
Unknown surfaces additionally require `getNativeTextureBitDepth`; direct
indexed-to-color conversion uses the same palette service. The original
32-bit branch treats a byte count as a pixel count and ignores alpha.
This is preserved rather than silently repaired: insufficient buffers fail
explicitly after completed writes. It must not be mistaken for a safe
general-purpose RGBA renderer.

[native-texture-codec.js](../web/native-texture-codec.js) supplies the
source-loader codec (`0x4376e0`), retaining `decodeNativeBitmapMemory` as an
override. The indexed path preserves palette matching/remapping, transparent
edge cropping before four-byte width alignment, BMP row order, temporary
memory ownership and native errors. `createNativeBitmapPaletteTables(palette)`
constructs the native lookup/color-map tables; worlds supply these through
`getNativeBitmapPaletteLookup()` and `getNativeBitmapColorMap()`, alongside
`getNativeBitmapDibPalette()`. Matching palettes retain indices except 0/255,
which use the native lookup. The high-color path reads display depth from
`getShlGlobals().field298`; equal-depth copying preserves the native alpha/
high-bit clearing. [native-texture-conversion.js](../web/native-texture-conversion.js)
reconstructs differing-depth conversion through native BGR scratch memory.
It retains the **source** depth in the output metadata and allocation/stride,
even when writing display-depth pixels. Display-16 output uses DWORD reads
from three-byte scratch pixels; a final read can exceed tightly exposed
backing. Display-32 writes can overlap rows or exceed that source-sized
allocation. Bounds failures remain explicit after completed writes, rather
than silently resizing buffers. The original display-8/other-depth dispatch
has no output writer; that byte-verified behavior is preserved.

[native-bitmap-surface.js](../web/native-bitmap-surface.js) supplies the
destination pixel virtuals and direct depth selection reached by the codecs.
Allocation remains a direct DIB operation, not an invented allocation or
stride virtual. Live type-1 destinations select sprite frame zero and alias
its encoded allocation at the descriptor offset; type-2 destinations use
the DIB pointer. Indexed crop writes acquire/release the destination, while
high-color paths retain their native locks and 16/32-bit masking reacquires
pixels. Foreign vtables require synchronous `lockNativeBitmapPixels` and
`unlockNativeBitmapPixels` rather than being assumed to be DIBs.

[native-texture-sprite.js](../web/native-texture-sprite.js) supplies initial
type-1 frame selection, dimensions, clipping and the reached sprite dispatch
tail, including reentrant owner reloads and palette/RTTI calls. Whole-draw and
clipped-sprite overrides remain supported.
[native-texture-sprite-pixels.js](../web/native-texture-sprite-pixels.js)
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

[native-lnz-textures.js](../web/native-lnz-textures.js) supplies the recovered
LnZ texture-list producer (`0x46dfc0`) and selected-section wrapper
(`0x470693`). `populate(lnz, section)` updates the canonical `field8cc` owning
vector and `field8d8`; `load(section, vector, libraries)` exposes the producer.
It constructs source textures, validates pixels by locking/unlocking, appends
owned copies and releases temporaries.
[native-lnz-texture-row.js](../web/native-lnz-texture-row.js) supplies the
reached CRT token/numeric extraction and stream lifetime, preserving
`readNativeLnzTextureRow` and `destroyNativeLnzTextureRow` overrides.
`getNativeLnzTextureLocale()` must explicitly supply the supported `"C"`
locale; other locales are not silently treated as equivalent. Autobase,
15-byte numeric extraction, saturation, whitespace, optional comma, EOF/fail
state and reused stack cells follow the native evidence. Uninitialized cells
and overflowing paths fail explicitly.

[native-lnz-sections.js](../web/native-lnz-sections.js) supplies the
collection comparison, sort, lookup and selection bodies and reached reload
orchestration. Its `populate(lnz, section)` selects the exact, case-sensitive
`[Texture List]` entry, installs the native cursor and invokes the existing
texture producer. `load(lnz, section, name, seed, text)` also performs the
recovered reload/reset and reseeding sequence. Resource acquisition and
directive parsing default to the reconstructed implementations below,
with their whole-body overrides retained. This is still not the complete
outer LnZ loader (`0x470570`): reference binding, seed fallback, other section
consumers and final publication remain separate.

[native-lnz-resource.js](../web/native-lnz-resource.js) supplies resource
acquisition (`0x433120`), library binding and owned XMemory reset/destruction.
`section.field170` owns the embedded 32-byte records; the exported storage
factory maps allocated backing into those records. Supplied text is copied
into owned writable memory; file/resource acquisition uses actual XLoad.
Returned bytes retain the native lock and borrowed parser views remain tied
to their resource lifetime. Growth preserves the original shallow-copy and
old-record destruction ordering, rather than inventing ownership transfers.

[native-lnz-parser.js](../web/native-lnz-parser.js) supplies `0x433450`:
writable lines, native section-header truncation, duplicate-section handling,
directives, randomized values, includes and borrowed row storage. The reached
`0x433a10` helper strips comments, not a guessed general expression language.
`#N` consumes sequential random slots, `#N.index` fills/reuses indexed slots,
`#N.letter` reads the seeded `section.field108` table, and `##` resets branch
selection. Directive randomness uses `nextNativeLnzSectionRandom()`; there is
no separate letter-table service or arithmetic-expression evaluator.
The C locale is explicit; unsupported locale, integer overflow/division and
invalid header/index behavior fail rather than silently substituting values.

[native-lnz-section-ordering.js](../web/native-lnz-section-ordering.js)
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

[native_texture_resources.py](../petz/native_texture_resources.py) builds
bounded packets of original imported breed texture resources, exposed by
`GET /api/native-texture-resources/<breed_id>`. The endpoint accepts only an
existing breed ID and no query parameters; it never accepts arbitrary local
paths. Packets preserve original BMP/DIB bytes and container, resource
name/type/language, offset and SHA256 provenance rather than converting PNGs
back into BMPs.

[native-texture-resources.js](../web/native-texture-resources.js) validates
and loads these packets before synchronous native execution.
`loadNativeTextureResources({breedId, signal})` returns a library, module
identities and composable `hostServices` for library/resource lookup and
load/lock/free. Foreign handles are rejected rather than silently routed.
`diagnostics()` exposes load/release and library-clone balance. The bridge bounds resources,
decoded storage and outstanding handles, and rejects duplicate identities,
missing resources, malformed images and hash mismatches.
[native-resource-library.js](../web/native-resource-library.js) supplies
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

[native-lnz-loading.js](../web/native-lnz-loading.js) supplies the outer
`0x470390` loader and `0x470570` section-consumer orchestration through
`0x4721e9`, preserving native ordering and live-state/error behavior.
All16 listed geometry consumers, clothing loading/parsing and fur-section
acquisition/parsing have recovered defaults. Their reached platform and world
dependencies still require actual owners.
The startup chain `0x57d920 -> 0x4c7700 -> 0x470390` runs through
[native-pet-lnz-loading.js](../web/native-pet-lnz-loading.js) by default.
It selects the original breed/seed, prepares the descriptor libraries, replaces
three owned library clones, loads adult then juvenile definitions, and publishes
the adult seed after the juvenile load. The little-one name helper retains the
last-backslash rule and native forward copies. Clothing validation uses the
original unsigned saved-version threshold; geometry reload precedes its error
notification and the final sound load. Clothing reconstruction defaults to
[native-pet-lnz-clothing.js](../web/native-pet-lnz-clothing.js), backed by
[native-lnz-clothing-descriptors.js](../web/native-lnz-clothing-descriptors.js).
It rebuilds adult clothing from saved slots1..17 and deep-copies it to juvenile,
retaining exact typed copy-construction, validity and ownership behavior.
The known pet vtable defaults geometry reload to
`0x57da00` in [native-pet-lnz-geometry.js](../web/native-pet-lnz-geometry.js).
It computes the age weight, runs the owned adult copy and native averaging,
updates the two Fudgers, rebuilds Ballz and publishes the final scale fields.
Ballz node/world services remain reached boundaries; this does not yet create
the main application's native actor. Appearance restoration (`0x457870`)
defaults to [native-ballz-appearance.js](../web/native-ballz-appearance.js),
including both native clothing restoration scopes, saved color overrides,
texture replacement and original exception cleanup.

Geometry reload uses [native-ballz-header-data.js](../web/native-ballz-header-data.js)
for signed BHD sizes and cached-frame content purge, then the existing base/added
initialization helpers. [native-lnz-added-storage.js](../web/native-lnz-added-storage.js)
provides live views over the parser's fourteen-DWORD added definitions and
three-DWORD projection rules, so initialization, sizing and pose consumers share
the same bytes. Clothing container attachment/removal in
[native-lnz-clothing-attachment.js](../web/native-lnz-clothing-attachment.js)
owns texture clones and bindings and dispatches the typed flat/added bodies.
Flat attachment retains original scalar/paint/line backups and masks. Added
attachment uses native geometry insertion, transform and removal, including
hole reuse and count/publication quirks. Per-ball texture consumers retain raw
allocation identities while indexing their shared pointer views. These defaults
still require actual actor storage, allocation, image and world services.

[native-pet-utility-sprites.js](../web/native-pet-utility-sprites.js) supplies
the earlier `4d0a10` bootstrap stage, including utility construction/init and
registry admission. IDs, intrusive references and registry traversal share the
existing owners. Real constructor composition exposed and fixed an embedded-
reference versus separate-pointer mismatch. Scene insertion/removal/order
uses [native-scene-membership.js](../web/native-scene-membership.js), preserving
temporary intrusive owners, live vector traversal and native exception cleanup.
The recovered UpdateInterface/Host constructor and Oberon manager compose with
utility admission. [native-area-construction.js](../web/native-area-construction.js)
adds the actual Area and hidden Crib constructors and initialization; registration
uses native intrusive references and manager-vector growth. All31 Area records
retain copied scratch bytes and their nested owners. Crib is registered without
becoming the current scene. Interactive ENV loading, full Area destruction,
nonnull held-object notifications and reached shared base-constructor exception
cleanup remain explicit.

[native-runtime-memory.js](../web/native-runtime-memory.js) supplies one
size-agnostic allocation/handle owner. Callers provide initial bytes; only
GMEM_ZEROINIT clears them. Explicit actor, PetzInfo/LnZ, XMemory, clothing,
texture and stack views alias those bytes. Pointer copies preserve allocation
identity, interior views cannot free roots, and checked access rejects freed
storage. The actual PetSprite-through-three-LnZ constructor chain runs without
constructor substitutions. Script initialization, queue writes, selector reads
and stack switching use actual shared pointers. Save/restore copies the native
18-DWORD header and word buffer into owned allocations, retaining callback-driven
depth reloads and partial-failure effects. [native-stack-destruction.js](../web/native-stack-destruction.js)
releases saved pairs, word storage and optionally the stack owner in native order.
Borrowed stack storage has explicit lifetime and stale-token checks; Area scratch
and registration use it. Other transient reference consumers still need review.

[native-oberon-construction.js](../web/native-oberon-construction.js) owns the
recovered static manager constructor/destructor and four vectors. `66a820`
is an accessor onto manager+10, not duplicate current-scene state. Static bytes
are explicitly registered as borrowed storage. World phases traverse the same
raw scene vectors and default ordinal collector used by admission. Composed
tests distinguish constructed hidden Crib from an interactive Area loader;
none of these factories installs a scene or native owner in app.js.

[native-shell-construction.js](../web/native-shell-construction.js) supplies the
actual shell constructor/destructor, options constructor and three global owners.
It preserves sparse initialization, module-vector ownership and native exception
cleanup. Its explicit binder requires caller-owned global cells. Display queries,
work-area scratch, module paths, directory operations, time and randomness remain
platform inputs; construction does not install an application runtime.

[native-ballz-storage.js](../web/native-ballz-storage.js) projects the actual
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

[native-pet-script-loading.js](../web/native-pet-script-loading.js) supplies
`47d910` with original SCP signature/header checks, overlay replacement/append,
combined command storage, three transition matrices and SetAction/reset dispatch.
Normal/base action views alias32-byte records and the command pool retains its
native DWORDs. Original CAT tests continue from STBL/BHD startup through this
loader, recovered virtuals and XMemory destruction on the same heap.
The concrete breed adapter supplies the real Fudger reset and queue operations;
heap actors read the live Ballz/source/LnZ chain during stack reset. The Alley
composition loads CAT and AC scripts with these operations and the production
resource provider, rather than substituting reset/queue callbacks.

[native-pet-startup-info.js](../web/native-pet-startup-info.js) supplies `57ea30`:
breed-registry selection, intrusive PetzInfo replacement, unmatched initialization
and appearance restoration. It does not read a save file.
[native-pet-new-info.js](../web/native-pet-new-info.js) supplies `57e7d0`'s sparse
initialization,120-row trick history, timestamps and vector ownership. Executable
Pet/Cat/Dog base tables retain their `_purecall` at virtual46c; concrete breed
modules supply the actual breed values. These factories do not activate app.js.

[native-breed-startup-values.js](../web/native-breed-startup-values.js) verifies
the bytes of all32 shipped breed modules before exposing virtual46c startup
values and their inherited Personality getter. Module-owned vtable identities
avoid collisions between DLL preferred addresses; installation remains explicit.
[native-breed-dispatch.js](../web/native-breed-dispatch.js) binds verified
inherited startup methods to those identities.
[native-breed-genome.js](../web/native-breed-genome.js) implements each shipped
module's local Genome override, including copied masks, color branches and
Poodle's distinct sequence. Concrete14/18 predicates preserve Bunny/Pig's false
results. The adapter does not substitute the base Genome body for these overrides.
[native-breed-construction.js](../web/native-breed-construction.js) supplies
the actual GetSprite factory for all32 modules: zeroed PetzNew allocation,
Cat/Dog/Pet construction, module-owned root and four secondary tables, displaced
Bunny/Pig/Sheepdog virtual heads, LoadInfo copying and descriptor modes1..4.
`createNativeBreedConstruction(module, bytes, heap, world)` verifies the shipped
module, returns its explicit host services and exposes `getSprite(loadInfo, library)`.
Host dispatch includes the verified Area/AlpoSprite casts and option methods;
this is not arbitrary RTTI or general multi-receiver virtual dispatch. The factory
does not run InitPetSprite, world admission or the complete actor destructor.

`/api/native-startup-resources/<breed-id>` and
`loadNativeStartupResources` in [native-texture-resources.js](../web/native-texture-resources.js)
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
[native-pet-trick-selection.js](../web/native-pet-trick-selection.js) implements
`57a2f0` and its15 decision tables.
[native-trait-mapping.js](../web/native-trait-mapping.js) supplies `4b8b40`, the
live Personality/attitude lookup and DataValue copy/decay helpers, retaining
source/local decay order, sparse fields and unsigned clock arithmetic.

[native-pet-identity-info.js](../web/native-pet-identity-info.js) supplies the
TextInfo/CommentInfo/AncestryInfo constructors and owned string operations.
Raw GUID bytes, sparse padding, allocation publication and repeated source scans
retain their original order. Bootstrap uses these bodies by default.
[native-pet-biorhythms.js](../web/native-pet-biorhythms.js) supplies `57db10`:
nine live trait configurations, recent-save retention, age setup and conditional
random initialization. It preserves the original6-before5 configuration order.
Its value setter handles the modes installed by this loader; an external callback
that changes a trait to timed mode3 must provide that setter explicitly.
[native-pet-drama-startup.js](../web/native-pet-drama-startup.js) supplies `4bc160`
and its32-byte-entry vector growth. Native reentry appends three more entries but
still updates the first three slots. Nested integer vectors own their allocations;
uncopied trailing fields are cleared during growth, as in the original.
[native-pet-matchmaker.js](../web/native-pet-matchmaker.js) supplies `52ab70` and
its age, mating-history and fertility predicates. Trait values use `4b8ca0`'s
unmapped signed sum. The recent-mate predicate requires a different GUID from
its target and captures the last history record before consulting the clock.

[native-genome-startup.js](../web/native-genome-startup.js) supplies the Genome,
chromosome and Allele constructors, gene creation and attitude factories, plus
Genome/Chromosome and sprite/behavior descriptor destruction. Destruction retains
captured counts/arrays, final live pointer reloads and native exception ownership.
[native-genome-lnz.js](../web/native-genome-lnz.js) owns the temporary juvenile
LnZ selection and teardown, including actual raw-resource existence checks.
[native-genome-phenotypes.js](../web/native-genome-phenotypes.js) supplies body
phenotype lookup and its code-initialized palette/material tables. File access,
stack scratch and the live palette remain platform inputs.
[native-personality-startup.js](../web/native-personality-startup.js) and
[native-relationship-manager.js](../web/native-relationship-manager.js) own the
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
reference unlinking and native unwind order. Full actor destruction still needs
PetSprite roster/global effects, remaining PetzInfo child/vector/base ownership
and the inherited actor bases.

The native admission defaults register the actor with Oberon and transfer it
to the live current scene, preserving removal, reference links and ordinal updates.
[Startup world references](../web/native-pet-startup-world-references.js) supply
the real cursor getter and owned case references; the separate
[cursor constructor](../web/native-cursor-construction.js) preserves its native
virtual bases without publishing or initializing a singleton.
[Entrance positioning](../web/native-alpo-draw-point.js) preserves wrapped signed
rectangle midpoints, dirty propagation and clipping order. Unknown parent/scene
virtuals remain explicit dispatch requirements.

Stored actions and transition lookup consume the same mutable heap action
records and graph allocations populated by SCP loading. Concrete breed dispatch
connects the startup UAction to those queue operations; supported UAction mappings
remain the recovered set in `native-petting.js`. This does not supply the whole
action scheduler or unrecovered UAction mappings.

[PetzInfo owned-record destruction](../web/native-petz-info-owned-destruction.js)
adds trick-memory and recursive ancestry cleanup to the recovered owner sequence.
[LnZ destruction](../web/native-lnz-destruction.js) supplies the individual and
three-LnZ aggregate destructors, including reverse row destruction and native
exception cleanup. The containing receiver remains allocated. Non-null CRT streams
and unknown resource virtuals still need their platform/native services; these
methods are not a complete PetzInfo or actor destructor.

[native-sound-startup.js](../web/native-sound-startup.js) supplies `48ba90` and
mixer construction `42ec40`. [native-sound-list.js](../web/native-sound-list.js)
supplies `48bd50`, using shared XMemory resource loading and
[native-memory-lines.js](../web/native-memory-lines.js) for `fgets`/rewind.
Sound-name lookup uses those same defaults. Header validation, first-blank-line
termination, the development path's `_strrev` sequence, live count/memory order,
native Exceptf cleanup and the final warning outside that catch are retained.
Original Alley Cat ACSND covers623 names and balanced owners through one raw heap.
[native-sound-mixer.js](../web/native-sound-mixer.js) supplies actual mixer storage,
the80-entry static buffer-pool views, initialization `42eeb0`, stop `42ed80`, destruction `42ece0`, and
deleting wrappers `42ecc0`/`48bd20`. Cleanup preserves live counts, callback order,
timeout termination, all64 event closes and the native un-cleared pool pointers.
Initialization preserves65 event publications, COM/device capability queries,
primary-buffer creation and PCM format/play ordering, including native exception
prefixes. Reached platform/thread/COM operations remain explicit backend services;
these tests do not verify audible playback or a main-game audio owner.

[native-lnz-copy.js](../web/native-lnz-copy.js) supplies `0x473100`, including
owned clothing/fur/adjustment replacement, texture and paint copying, retained
pose assignment and section cleanup. It needs actual contiguous byte backing
aliased to the numeric LnZ fields; sparse objects cannot reconstruct padding.
[native-lnz-average.js](../web/native-lnz-average.js) supplies `0x473500` and its
paint, movement, added-ball, projection and adjustment helpers. Signed wrap,
truncation, extended floating-point exponents, mismatches and live warning
callbacks retain their original behavior. Integration tests run the actual
copy before blending and verify allocation ownership and untouched bytes.

[native-pet-lnz-libraries.js](../web/native-pet-lnz-libraries.js) implements
`0x4c6e60`, including Large-library construction/addition, live descriptor
iteration, temporary breed sprites, fallback-library selection and native unwind
behavior. Registry lookup, actual breed-resource acquisition/casting and fallback
ownership remain host responsibilities. The original missing-breed diagnostic
prepends the separator only to the first missing name; tests preserve that quirk.

`initPetLnzInfo` (`0x4c7680`) remains a separate cleanup operation. Its default in
[native-pet-lnz-cleanup.js](../web/native-pet-lnz-cleanup.js) releases descriptor
and member libraries, resets all three members, drops retained Ballz references,
clears section resources, then visits the live gated auxiliary aggregates.
Descriptor vectors and embedded identities survive cleanup. Tests compose these
defaults with real LnZ constructors, resource-library operations, lower loading
and reference ownership, and check mutation prefixes on failure. Whole-operation
overrides remain available. This is startup reconstruction, not an application
actor or a claim of complete game integration.

[native-pet-state-names.js](../web/native-pet-state-names.js) supplies the
startup `0x48fd10` default for global `STBL/3000` (two entries) and pet
`STBL/1000` (86 entries). It retains two registered numeric XMemory owners,
loads the original NUL-separated names and constructs the native offset table.
Only the first allocation/load/lock has the original ErrorType catch; later
failures preserve reached ownership and locks. The direct numeric-ID loader
`0x442460` in [native-memory-resource-loading.js](../web/native-memory-resource-loading.js)
uses the first library module or the live application module, preserves binary
bytes, and releases the source resource after copying. This is distinct from
XLoad's pathname resolution and text conversion.

Verified state-name data is imported separately from executable code and exposed
through [native-state-name-resources.js](../web/native-state-name-resources.js).
Its module identity and resource leases compose with caller-owned platform memory;
it does not invent shell globals or allocation success. Browser tests exercise
both original tables through these defaults and explicit XMemory release.

[native-lnz-added-balls.js](../web/native-lnz-added-balls.js) supplies `0x472880`
and its texture fixup `0x46e5e0` as the lower loader's default. It copies the
original scalar/texture/category fields, checks allocated texture slots, clears
unused paint counts and recomputes morph counts. Overlapping backing, signed
endpoint arithmetic and native read/write order are retained. Its texture
fixup is also shared by the base-ball and color-override consumers.

[native-lnz-add-ball-sections.js](../web/native-lnz-add-ball-sections.js)
implements `[Add Ball]` and `[Add Ball Override]`. Definitions use14 DWORDs;
the seventh input column is discarded scratch. Each reached row receives the
original defaults, color aliases and one-level parent-coordinate flattening.
Optional columns retain the original EOF gates, flags and morph counters.
Overrides change only XYZ and preserve their reused relative-index scratch.
The override body begins at `0x47197c`; `0x471978` lies inside the preceding
branch instruction. Callers supply real `field15110` backing; untouched words
are not initialized by these consumers.

[native-lnz-ball-info.js](../web/native-lnz-ball-info.js) implements
`[Ballz Info]` and `[Color Info Override]`. Base rows reset the original512-slot
fill/outline/width/group arrays, copy alternate colors and compute available
groups before parsing. Both consumers run the shared texture fixup afterward.
Overrides preserve optional-column sentinels, base/added routing and native
failure order. Tests include all67 original cat and dog base-ball rows.

[native-lnz-lines-paint.js](../web/native-lnz-lines-paint.js) implements
`[Linez]` and `[Paint Ballz]`, including packed byte adjacency, omissions,
line defaults, paint-vector growth/shrink and texture-version routing.
Paint allocations contain live0x90-byte records. The platform supplies28 bytes
of XColor scratch because the original copies three unwritten padding bytes.
The outer loader passes the preceding whisker-loop index into the paint parser:
a failed first parent extraction retains that actual stack value.
The shared [native-lnz-float-stream.js](../web/native-lnz-float-stream.js)
implements the pinned legacy CRT double scanner, including its28-byte token
limit and destination retention. Incomplete-exponent putback still needs an
uninitialized native scratch byte and fails explicitly. Zero paint directions
retain native negative-indefinite NaNs rather than receiving a fallback vector.
Direction normalization preserves the startup53-bit significand precision and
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

[native-lnz-clothing-loading.js](../web/native-lnz-clothing-loading.js)
supplies the `0x42aa50` adjustment constructor by default. It initializes18
24-byte records, preserves padding, recognizes17 exact category names and uses
the shared integer/double readers. Unknown names retain the original index18
out-of-allocation boundary.

[native-lnz-clothing-construction.js](../web/native-lnz-clothing-construction.js)
supplies `0x429820` and deleting destructor `0x474e50` as loader/reset
defaults. Flat/added records retain their original layouts, deep texture ownership,
vector growth, category removal and native unwind behavior. Generic byte-backed
vectors preserve original allocation identities; the root uses caller-owned
`0x218` backing. Startup records have null pet bindings. Bound-pet attachment and
detachment remain separate unfinished runtime operations.

[native-lnz-clothing-resources.js](../web/native-lnz-clothing-resources.js)
supplies `0x425a30`: exact category names, delimited resource names, lowercase
`none` removal, species seeds, temporary sections and Small-library ownership.
It scans mismatched resource rows until a matching category or false AL result.
Failed reloads preserve the native result check against the record's existing
category.

[native-lnz-clothing-flat.js](../web/native-lnz-clothing-flat.js) and
[native-lnz-clothing-added.js](../web/native-lnz-clothing-added.js) supply
the typed geometry parser defaults. They consume the selected section's category,
texture and geometry blocks, sharing the original line and paint scanners.
Flat parts own nested paints and compact their vectors to the original exact
counts. Added clothing retains its56-byte reused scratch,40-byte line records,
dimension defaults and remaps. The flat parser requires actual `0x14c` scratch
backing on its first geometry row; the added parser needs supplied56-byte scratch
only when lines precede all added-ball rows. Unread fields and copied padding
remain native data, not guessed defaults.

[native-module-loading.js](../web/native-module-loading.js) supplies `0x479470`
and `0x479330` path resolution. It preserves live-global reads, low-byte flags,
the `GetDLLVersion` presence check, rejection cleanup and native error publication.
The browser provider in [native-clothing-resources.js](../web/native-clothing-resources.js)
supplies verified imported CLZ/BMP resources, module references and export
metadata through the allowlisted clothing catalog/resource APIs. Its explicit
module registry shares the common Rez identity with breed resources and shell
globals. No original DLL is executed. A filename changed
during rejection cleanup can reach the original string-copy truncation bug;
that path requires explicit error-buffer backing and preserves the distant NUL
store. Main-loader tests cover module resolution, mismatched category scanning,
both geometry parsers, deep copies and balanced reset cleanup.

[native-module-unloading.js](../web/native-module-unloading.js) supplies the
original deferred module queue: Small-library destruction appends actual module
handles, `0x46d170` releases them at the flush, and the exit destructor frees only
queue storage. The host must supply the real shared queue and exit registration;
it must not turn deferred release into immediate unloading. Clothing container
copy construction (`0x4296b0`) also preserves vector ownership, zeroed masks,
binding resets and native exception cleanup.

[native-lnz-fur-finish.js](../web/native-lnz-fur-finish.js) supplies `0x46bab0`
and both marking-filter passes after loader publication. It retains explicit
area/group precedence, palette-band filtering, paint flags/padding, vector
allocation and partial failure mutations.
[native-lnz-fur-parser.js](../web/native-lnz-fur-parser.js) supplies
`0x46ac70` for areas, pattern balls, markings and both factors.
[native-lnz-fur-lifecycle.js](../web/native-lnz-fur-lifecycle.js) supplies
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

[native-lnz-movement.js](../web/native-lnz-movement.js) supplies the native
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

[native-lnz-whiskers.js](../web/native-lnz-whiskers.js) supplies
`0x471b31..0x471c97`. It clears the 16-definition buffer and 512-record
adjacency buffer, parses endpoints, obtains the second endpoint's outline,
and appends packed whisker indices to the first endpoint's adjacency.
The later outer-loader outline fixup remains intact, including when the
section is absent. Equal endpoints are not an input terminator, and the
original parser does not enforce a 16-row limit. The adapter reports an
explicit boundary at seventeenth-row cross-field corruption rather than
silently accepting or clipping it; adjacency overflow within the exposed
backing retains native write behavior.

[native-lnz-scalar-overrides.js](../web/native-lnz-scalar-overrides.js)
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

[native-lnz-ball-groups.js](../web/native-lnz-ball-groups.js) supplies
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
[native-lnz-loading.js](../web/native-lnz-loading.js). Species zero enables them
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

[native-palette-state.js](../web/native-palette-state.js) reconstructs application
palette lifecycle and lookup-table initialization. Its source is the original
`BMP/PALETTE/1033` resource from the verified executable, with `OUT/PAL/1033`
as the native fallback. It copies the 1024 palette bytes at BMP offset 54;
an unrelated breed or texture palette is not a substitute.
`createNativePaletteGlobals`, `createNativePaletteState` and
`installNativePaletteServices` expose shared live palette/table services.
Palette updates deliberately retain already-initialized lookup tables.
Platform information/screen contexts, system colors, palette objects and
allocation services remain explicit, including on a successful 32-bit BMP load.

[native_palette_resources.py](../petz/native_palette_resources.py) and the
[asset importer](../petz/import_assets.py) preserve just those two resources in
a verified 6098-byte data bundle. `GET /api/native-palette-sources` and
[native-palette-resources.js](../web/native-palette-resources.js) deliver and
validate that project-local data before synchronous native execution. There is
no original-installation dependency in imported mode. Browser coverage exercises
the real source bytes, native state/table initialization and complete cleanup
under CSP, using observable test-platform services rather than claiming a
production Win32 palette/DC implementation. See
[palette bundle upgrades](assets-and-running.md#original-application-palette).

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

[native-pet-startup.js](../web/native-pet-startup.js) implements four startup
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

#### Full startup sequence

[native-pet-bootstrap.js](../web/native-pet-bootstrap.js) implements the outer
InitPetSprite sequence (`0x4d1a50..0x4d268c`), rather than inferring stage order
from a test fixture:

1. Internal reset, Alpo/Host initialization and species adjectives.
2. State-machine, utility-sprite, Fudger and base-variable stages, followed by
   script loading and PetzInfo loading.
3. Missing genome/text/comment/ancestry creation, personality creation,
   biorhythm loading and interaction-history destruction.
4. Debug-window gates around manager startup, global state1, trait8 read,
   Linez update and personality knowledge of self/cursor/case.
5. Separate time reads, drama/matchmaker setup, pregnancy trait adjustments and
   world insertion.
6. Fresh admission-mode checks: enable goals, choose the original off-screen
   point, push UAction1 and add Goal95/priority99; otherwise disable goals and
   request state14.

The global request reuses the actual base transition with the global receiver;
it does not temporarily replace the pet's state machine. Entrance selection
retains the repeated 50-percent check on the side branch, inclusive raw-rand
range and zero-width no-draw case. Reference temporaries, fresh singleton/data
reads, GUID byte copying, integer division and partial-failure ordering are
covered by tests.

**This orchestrator is not a replacement implementation of its consumers.**
The initializers' resource/registry consumers, utility sprites (`0x4d0a10`),
resource/script/PetzInfo loading, genetics/ancestry/personality, diagnostics,
drama, scene insertion, drawing and reached goal/plan behavior still
need their real reached services. Missing services fail explicitly. It does not
bootstrap the main application's scalar save state into a native game actor.

[native-host-initialization.js](../web/native-host-initialization.js) supplies
the actual Host initializer (`0x4c0790`) by default, with RTTI-proven pet/Alpo
casts, byte-string names and signed IDs, enabled/type stores, pointer-vector
growth and the OnceOnly option routine (`0x4c08e0`). Existing backing and
flat execution aliases stay live. Option read/write services remain required;
they must use real configuration storage. The known Host/Alpo/Character/Pet
OnceOnly setter is the original empty `RET 8`, not an invented successful
fallback. Unknown RTTI and virtuals require explicit dispatch.

#### Manager allocation and ownership

[native-pet-managers.js](../web/native-pet-managers.js) implements SetPetManagers,
GoalManager construction/initialization, allocation-backed EmotionManager
construction, StochasticsManager construction and CharacterDebugManager owner
binding, in native allocation order. It reuses the shared allocation/free/time
services, including zero-size allocations and the Stochastics constructor's
separate temporary allocation/free.

GoalManager owns ten stable GoalTokens, an embedded last-goal token and its
history allocation. Goal/Plan initialization is shared with petting cleanup;
bulk zeroing happens before element construction without replacing embedded
reference identities. Manager construction leaves goal execution disabled (`flag20=0`),
as the original constructor does: it does not invent activation or AI goals.
Goal diagnostics and non-default vector growth/destruction remain explicit
reached consumers. Null Goal/Emotion/Debug manager allocations are stored before
their initialization fails; a null Stochastics allocation permits the subsequent
debug-manager allocation, matching the original.

The parameterized GoalToken constructor (`0x51a460`) is also a bootstrap
default. It reuses Plan construction while preserving both nested layers of
by-value sprite-reference copying, the original retirement order, three
parameters and the final priority store.
[native-goal-insertion.js](../web/native-goal-insertion.js) supplies the full
GoalManager insertion body (`0x51b7c0..0x51bae1`), the bootstrap default.
It preserves ten stable token slots, native priority/tie ordering, duplicate
removal quirks, suspension/history decisions, owner interruption and immediate
update delivery. Copy/removal logic is shared with petting cleanup rather than
duplicated. The owner's `field3ef4` pointer is a live alias of the constructed
`field3ee8.fieldc` reference, not a separately seeded null.
Disabled managers can receive the real entrance goal without activating AI.
Enabled managers immediately reach their actual history and goal/plan dispatch
services; those behavior implementations are still required.

Composition tests run actual PetSprite, AlpoSprite, ScriptSprite, Sprite, PetzInfo,
three LnZ receivers and manager construction together without a deeper
constructor substitute. They then initialize Alpo identity and run the actual
species-specific ScriptSprite default through state-machine setup, verifying
all eleven distinct 5,000-word stacks, the shared 150-word selector backing,
exact RNG consumption and subsequent Fudger startup. Only the unreconstructed
resource/configuration/registry consumers are explicit test boundaries.
The same composition constructs/initializes Ballz, retains the LnZ link,
allocates four real frames and separate 954-byte scratch/600-byte selector
storage, and inserts Goal95 into the disabled native manager. Active bootstrap
tests verify delivery to the remaining behavior-dispatch boundaries.
Separate tests cover
startup orchestration using explicit external resource/world boundaries and
pass live LnZ limit changes through base startup, actual Host initialization and
the native parameterized entrance-goal constructor.
This verifies shared ownership, not complete main-game actor activation.

#### Emotion ownership and execution

[native-pet-emotions.js](../web/native-pet-emotions.js) implements manager/token
construction, initialization, update, add/copy/delete/query/removal, dispatch and
diagnostics. The 30-slot allocation and embedded reference identities survive
initialization. Initialization sets the countdown to 40; expiry resets it to 20.
Token targets are the embedded references' live `.fieldc` values, not additional
raw-pointer fields. Diagnostics retain the original gate and all 31 output lines.

The original ID1/2 behavior is implemented. ID4/5/6/8/10 dispatch to their exact
native virtual consumers, whose large behavior bodies remain required services.
Token lifecycle destruction and parameterized/copy constructors also remain
unported. The aggregate getter retains its unusual zero sentinel, distinct from
the target-specific query's -1 sentinel.

[pet-willingness.js](../web/pet-willingness.js) reads the owning actor's live
EmotionManager when no explicit `getEmotion` world override is supplied.
IFeelOKAbout uses target identity in the first token reference and rejects
channels 2/4/6/8/10 only above 50. Tests cover 50 versus 51, retained reference
ownership, query logging and explicit override compatibility.

#### Required live host bindings

- `getPettingCartesianPose` must acquire the actual projected native frame from
  the actor's BallState and resource node. The immutable, unprojected prepared
  cache is not interchangeable with this frame. Tests include an actual warm
  native Cartesian cache, but do not claim the main actor is fully bootstrapped.
- `getPettingCursorManager` supplies global `0x663238`, including its `field124`
  command queue, initialized transition tables and counters. Recovered cursor
  operations still require singleton/held-object ownership, native sound
  storage and the platform frame service.
- Goal queries, attachment predicates, reward, interaction start, trait source
  updates, alignment and newborn sound require their actual world services.
  The trait descriptor is destroyed even when a reached consumer fails.
- Goal generation, goal/plan registry dispatch, reached time/history allocation
  and reference services, the original scheduling cadence and persistent actor
  construction/ownership remain integration work. Missing reached services fail
  explicitly; they are not replaced with successful no-ops or prototype stats.

No temporary gameplay assets or replacement click-to-animation interaction are
introduced by this implementation.

## Original-copy playroom

Open **http://127.0.0.1:8000/original** to play with an individual appearance
copy, without replacing the default prototype pet. Choose a local `.pet` file,
or select Chip/Jester from the private demo copies in `local/pet-samples`.
These copies are Git-ignored; the original installation files remain untouched.
The server lists only those two fixed filenames at `/api/pet-samples` and serves
their complete bytes at `/api/pet-samples/chip` and `/api/pet-samples/jester`.
Anyone able to reach this local server can download those copies; do not expose
it on an untrusted network. Missing copies do not prevent local-file import.

Import verifies the supported header, whole-file delimiter-framed checksum and
saved LNZ framing, then sends only the two decoded definitions and animation
index to the same-server individual renderer. Installed breed resources provide
animation, palette and textures; the saved adult and juvenile definitions
provide individual anatomy. The playroom uses reconstructed geometry,
animated attachments, coat sampling and whiskers, with saved age/fatness.
The playable individual and its saved-appearance preview use the recovered
ball scanline fills, native outlines/highlights, fur, connecting-line
surfaces/coats and parent-clipped paintball markings by default, rather than the
older Canvas circles and line polygons.
Ball and line fuzz lookups are created once per page and reused across animation
changes, action playback and appearance rebuilds. Their browser-generated
randomness is not the original game's seed and is not written to the pet save.
Inherited line coats are loaded from the individual's saved Texture List,
including lines whose texture owner is a whisker-tip ball. Paint-only coat
indices/colors also use the saved Texture List, including added-parent markings,
within the same 64-source limit. These PNGs remain transient.

Paint offsets follow raw parent rotation, head rotation and then the native
fixed-point actor-yaw stage before front/back projection and parent clipping.
The optional preview camera rotates those offsets separately; changing the
camera rebuilds the paint timeline instead of accumulating offsets on redraw.
Native action playback and animation changes use this same renderer.

This integrates recovered rendering into the playable path; it does not establish
1:1 visual parity. Native eye composition is available as an opt-in in the
neutral-view saved-appearance preview, with explicit expression presets.
That preview also offers reset-once native draw order and prepared depth shading
at explicit contrast zero. These stay off in the camera-driven playroom: the
passes do not support its preview camera or unprepared legacy actor-yaw traces.
Live contrast and ordering lifecycle integration remain outside this individual renderer. Display zoom, yaw and
actor texture placement remain approximate. The default stock-breed prototype
at `/` is unchanged.

Regression checks compare six Jester frame/camera renders against the shared
native renderer, verify differences from both the old rendering and unpainted
native surfaces, and retain exact texture-toggle, camera replay and same-page
rebuild pixels. Turning-frame replay is also checked. Chip's 16 imported markings
remain culled in the tested standing animation; enabling paint must not invent
visible pixels. Jester/Chip playroom tests cover
actions, transitions, movement, scene/animation changes, import failure rollback
and preservation of saved native snapshots. These are integration checks, not
comparisons against original-game screenshots.

The two definitions, nine native brain snapshots, scene, position and mutable
prototype needs are stored under **`petz-online.original-copy.v1`** in this
browser profile/origin. The default playroom continues using
`petz-online.prototype.v1`; this mode does not access that slot. Replacement
requires confirmation. Failed reads/rendering leave the existing copy intact,
and unavailable storage is reported explicitly rather than claiming a save.
Reload restores the copy; progress is not written to the server or `.pet` files.

Fullness and energy start from native snapshots, happiness starts at the
prototype value 85, and age/fatness remain fixed native snapshots. Walking,
petting, feeding, ball chasing and carrying still use **prototype rules, not
original AI**. Genetics, personality, relationships, clothing, original toy
behavior and compatible `.pet` export are not imported or implemented here.
The read-only `/pets` inspector remains separate and never changes either slot.

The **Original scripted motion** controls execute a selected base-species SCP
action (variant 0) on the imported pet's own LNZ anatomy, coat, age and fatness.
The initial examples are CAT action 1244 and DOG action 205. Playback uses the
same bounded interpreter as the script lab, including supported calls, loops,
yaw and explicit glue joins. The saved definition's default glue ball takes
precedence over the stock breed's. Cross-animation frame IDs preserve order,
duplicates, rotations and per-frame size changes. Rendering applies the glue
timeline after individual anatomy reconstruction, with a fixed first-pose
reference even when radii change.

Actions play once and restore the previous animation. Prototype needs/movement
pause during playback; ordinary interactions interrupt it. Failed requests
retain the current animation. The individual renderer permits **1–256 frames**
per action, including any inserted transitions; longer traces, unsupported
commands and missing geometry fail explicitly rather than playing a truncated
action. **Include native state transitions** enables the existing native
eligibility/ordered-path planner for the entire trace, including nested calls.
An empty starting-state field uses the source header's native default (CAT 79,
DOG 28), not a guessed pose. A numeric value must be valid for that species.
For Jester, starting state 130 and action 10 inserts CAT action 525's nine frames
before action 10's eight, ending at state 130. Disabled transitions preserve the
previous direct-action behavior. Missing or unsupported connecting actions
reject the whole request without replacing the current animation.

The supplied starting state is a **research input**, not read from the save or
inferred from the displayed animation. The final state is reported for the last
successful trace but not persisted or reused for the next request: playback
still restores the previous animation, so pretending that final state is the
pet's live pose would be incorrect. Cross-request pose continuity, automatic
alignment/glue insertion, world targets and cue consumers remain missing;
randomness uses research seed 1.

**Play original sounds** is an optional, initially unchecked
control. Audio resumes from the Run gesture before fetching assets, decodes the
original PCM through the same verified sound loader as the script lab, and
dispatches each request at its trace-frame boundary. Try Chip with DOG action
133 to hear both original sniff requests. Missing sounds and blocked audio
fail explicitly; the current animation is retained if preparation fails.
Sound-enabled actions continue advancing while another request loads so their
motion and sound timelines do not pause independently. Completion sounds may
finish after the motion, but Stop, interaction, successful replacement, hiding
the page or leaving it silences them. Hiding/leaving also cancels pending action
preparation, even if the page becomes visible before the response arrives.
These checks prevent unwanted playback; they do not reproduce native mixer,
spatialization or wall-clock timing. It is an engine
connection, **not automatic original AI**; running actions does not alter the
native snapshots or add script state to the browser save.

### Native goal-selection groundwork

The [developer interview shared on the RKC forum](https://petzforum.proboards.com/thread/65792/official-interview-petz-dev)
provides design context:
objects expose descriptive properties that guide target selection; apparent
edibility and actual nutrition can differ; unmet drives and frustration affect
later decisions; some preferences are assigned at birth while other behavioral
traits are inherited and mutate. This supports reconstructing needs, object
properties and decision history rather than choosing random animations.
The interview describes a state machine with history-dependent behavior, but
does not establish exact Petz 5 formulas, trait offsets or inheritance rules.
Those require evidence from the original game files.

The interview also describes artist-authored skeletons with ambient animation
adjustments, rather than an IK system, and specifically attributes Petz 4 fuzz
to horizontal shifts of rendered circle scanlines. These are research leads,
not proof that every Petz 5 rendering path is identical. Its tentative account
of toy-library loading is not a reason to execute native toy DLLs in the browser.

The playroom **still does not select its own native goals**. A separate tested
primitive, `web/goal-selection.js`, reconstructs the non-overflowing
candidate weighting and choice stage, without inventing eligibility scores,
personality attitudes, world targets or a substitute native RNG.

The native request path routes candidate filters for all 107 original goal
descriptors. Their shared-heap tests cover target-ring ownership, live callback
reads, signed scoring and native exception cleanup. The original zero-result
filters retain their empty implementation.
Food preferences use learned attitudes and the actual recursive scene query;
their spatial branch checks the original rectangle inset. The implemented
[nesting and put-to-bed corrections](bug-fixes.md#automatic-nesting-and-put-to-bed-searches-use-an-empty-candidate-list)
repair the original omitted candidate searches. Shared target selectors compose
learned favorites, scene queries, native adjective predicates, case references
and ordered random choices. Area permissions borrow the original live Region
records, including their full rectangle counts and optional modifiers. Remaining
target-class dependencies, action execution and persistent outcomes prevent
complete autonomous gameplay.

Read-only disassembly of the supplied executable establishes these selection rules:

- `GoalManager::SearchGoals`, `0x51c450..0x51c864`, iterates registered goals in
  registry order, calls each goal's filter and skips zero filter results.
  It separately obtains `Personality::GetAttitudeTowardsGoal`. At
  `0x51c6cf..0x51c6f0`, it calculates
  `trunc((attitude - 50) * 0.02 + 1)` **before** multiplying by the filter
  return value. The double constants at `0x5a9588` and `0x5a9540` are `0.02`
  and `1.0`; `0x594300` dispatches to imported MSVCRT `_ftol`.
  `GetAttitudeTowardsGoal` clamps its result to 0–100 at
  `0x52fde3..0x52fe1c`. Thus attitudes 0–49 suppress a candidate, 50–99
  retain its filter weight, and 100 doubles it. This is not smooth percentage
  weighting. The filter's separate priority output is not this weight.
- `GoalManager::NewAddGoalFromToDoList`, `0x51c931..0x51c99b`, sums candidate
  weights at record offset `0x34` (record stride `0x3c`), does not draw when the
  total is nonpositive, and calls native `rand2(0, total)`. The helper at
  `0x490bc0..0x490be8` calls imported MSVCRT `rand`, shifts its result right
  two bits and takes a remainder modulo `total + 1`.
  Selection scans the existing order, skips zero weights, and accepts the
  first nonzero weight for which the remaining draw is **less than or equal**
  to the weight. The first positive candidate therefore owns the zero
  endpoint too; neither sorting candidates nor replacing this with a
  conventional half-open weighted choice preserves native behavior.
- `GoalIdle::Filter`, `0x540a40..0x540c8f`, returns filter weight 50 and
  priority 75 for the default goal only when the pet is not newborn,
  search context is 3, and neither target refers to a real sprite.
  Null and native EmptySprite targets are both absent. `idleGoalFilter`
  accepts explicit target-presence flags and reports why a pet is ineligible.
  The default constructor at `0x5409f0` allows infants but not newborns;
  the PetSprite main-vtable slots +0x47c/+0x480 resolve to those age predicates.
  `PetzInfo::GetIsNewborn`, `0x4db1a0`, excludes ages 0 through 5 in the
  supported saved-age domain 0 through 100. Custom/mutated goal flags and
  other age domains are not modeled.
- `initialIdlePlan` reconstructs only status-0 dispatch in
  `GoalIdle::Execute`, `0x540ca0..0x540dab`, not its complete lifecycle.
  Cats consume one raw random sample: `(sample >> 2) % 100 < 50` chooses
  plan 12 (CatMoment). Dogs consume no sample here. Otherwise plan 53
  (Metascript) receives unified action 601 when CShlGlobals+0x30 is zero,
  or 389/390 when that field is nonzero and GoalToken+0x28 is zero/nonzero.
  Its next two parameters are `goalParameter === 0 ? 1 : 0` and 0.
  The shell field is initialized to 1 at `0x478b5f`; its meaning remains
  undecoded and it must not be inferred from the pet's species.
  The native `executeIdleGoal` path also implements phases 3 and 4 on the live
  GoalToken. Its repeat branch increments the counter, calls UpdateGoals, and
  writes terminal phase 5 after that callback. CatMoment plan 12 and state 51
  retain their original phase dispatch, shared random draws, live point targets,
  Fudger updates and manager notifications. Their component tests do not establish
  complete autonomous animation or visual parity.
- Goal 94 (`ssBringProp`) retains native target selection and shared references:
  its embedded plan target is assigned before its goal target. It selects
  pickup plan 64 or bring-prop plan 90 and uses live manager state on repeat.
  Plan 90 preserves original phase dispatch, offscreen destinations, signed
  random ranges and viewport reads. GoalManager `+0x68` changes the plan phase
  through normal UpdatePlan processing, retaining elapsed counters within the
  same phase group. Remaining object/action dependencies stay explicit.
- Goal insertion uses the complete priority-adjustment body at `0x5201c0`.
  It increments the first matching lower-priority goal, checks the cursor-held
  target, and adjusts competing priorities through the live manager storage.
  The writable incoming priority is separate from the caller's GoalToken.
  The held-object query retains the cursor reference and the original Pet/Prop
  type dispatch.
- State 4 ordinary locomotion action choice retains movement modes, traits,
  needs, emotions, carried-object and pregnancy gates, shared RNG consumption,
  Fudger rates and layered-action requests. Tests distinguish strict and
  inclusive energy thresholds and verify the native read order. Distinct
  avoidance, attraction and movement branches remain integration dependencies.
- These are registry indices, not constructor class IDs or exception-unwind
  counters. `RegisterDefaultPlans`, `0x511c80`, includes an unexported
  constructor call at `0x512ed4` that a named-constructor-only scan misses.
  Including that registration places Metascript at 53. `DispatchPlan`,
  `0x50c160`, indexes the registry directly; the separate
  `GetPlanByPlanName` instead searches the +0x14 field.
- `idleActionForSpecies` covers these three verified unified actions, plus
  CatMoment's cat-only actions 1, 2 and 27.
  `PetSprite::MapFromUAction`, `0x57d460`, reads the cat table at `0x6527fc`
  or dog table at `0x65335c`: unified 389/390/601 map respectively to
  CAT 816/1565/1148 and DOG 260/1542/1235. These are base-species SCP IDs;
  unsupported mappings fail rather than guessing a fallback.

The native event queue uses the original owned target references, duplicate
suppression, invalidation pass, reaction dispatch and row destruction. Tests
cover captured queue storage during callbacks, appended events and the original
classification DWORD whose upper bytes remain untouched. Target-removal events
use the recovered GoalManager cleanup. Cursor interaction records use owned
history rows, the strict sampling interval and 30-entry eviction; remaining
individual event reactions are explicit dependencies.

#### CatMoment runtime state

`createCatMomentState` and `stepCatMoment` in
[`web/goal-selection.js`](../web/goal-selection.js) reconstruct the decision/timing
portion of `StateCatMoment::Execute`, not a replacement animation playlist.
Plan 12 dispatches `CatMoment0` through pet vtable slot `+0x668`, which enters
state 51. The exported state implementation is `0x50adb0..0x50b149`.

Entry consumes exactly five raw random samples: a minimum cycle count of 1..3,
a point in the supplied viewport, and two local rectangle offsets of 0..89.
Zero viewport extents still consume a sample using divisor one; zero local
extents become one pixel. The initial action is unified action 1. The observed
actor flag at `+0x3ea0` is retained explicitly, without inventing its semantics.

Each update requires explicit script-wrapper and offscreen-handler results.
A same-tick wrapper skip performs no timing, look or RNG work. A handled
offscreen branch emits native plan-step status 3. Otherwise, a zero countdown
starts a new cycle and selects a 9..48 update delay. The look branch uses the
native `<75` threshold, head yaw/pitch aim rates of 2500 and a local screen
target, or `LookAtUser`. A separate `<70` draw can set roll aim rate 2000 and
target -10..9. After five cycles, a `<40` draw changes action 1 to 2, then
toggles between 2 and 27. These map to CAT actions 210, 146 and 13.

Only script result bit 0 permits action/stop selection. Once the cycle count
exceeds the entry minimum, stopping uses `<25` before cycle five and `<90`
thereafter. Selecting stop still pushes unified action 1 and retries the
script processor; status 3 is emitted on a later completion, not immediately.
Look/countdown updates still precede that final status check. Exit emits
social-diversion cleanup, roll-target zero, roll reset and `LookForward`.
Returned state and ordered commands do not mutate the input or execute scripts.

Tests exhaust all 32768 raw samples for entry counts and stopping thresholds,
and cover exact random consumption, branch edges, skips, exit, timer boundaries,
action changes, retry ordering and failure propagation. Checksum-pinned native
tests cover the plan/state vtables, calls, arithmetic and action mappings.
Installed-script tests verify the 21/33-frame CAT 210/146 actions and explicit
rejection of unsupported effects rather than selecting a different action.

CAT 13's `startBlockCallback2(2, 1)` runs with an explicit runtime callback
resolver. Native callback 2 tests whether shell+`0x30` is zero; its second
operand is evaluated but not compared. A zero shell field executes frames
8810..8838 directly; a nonzero field takes the else branch and calls CAT 1348,
which produces the same 29 frames. Tests verify both paths and their different
script-call counts, not just their identical poses.

**Not enabled in the playroom yet.** CAT 816's idle variants still require live
`lookFoward0`, `lookAtRandomPt0`, `lookAtUser0` and `playLayeredAction3`
handling, which the bounded trace runner rejects. The look commands have
verified target/channel-state transitions and same-call glue retargeting below,
but are not yet connected to the live script scheduler. Both native idle branches must be
connected to a live script/look runtime before replacing the existing animation
loop; no failing branch is omitted or replaced with a random animation.
The native layered-action start feeds the secondary stepper with CAT 1316's
original variants, as described below. CAT 816 variant 15 also ends with
`setFudgerTarget2(59, 30)`: selector 59 groups both eyelid-closure channels.
Its [native target dispatch](#native-grouped-fudger-targets) is implemented
with explicit channel state, but remains outside the bounded trace runner.
These primitives still require live scheduling before this variant or the
full idle plan is playable.
The [incremental primary command executor](#incremental-primary-command-execution)
joins the recovered commands and runs the original CAT 210/146 frame actions
one native primary boundary at a time. Counted, chance, callback and else blocks
retain their native counters/results across these boundaries, including native
skip-time random draws. Ordinary primary action calls prepare and execute
child queues and restore their parents, including both original CAT 13 callback
paths. The complete post-primary update pipeline remains unfinished; this is
not a replacement playlist for either idle branch.
The [stored-action preparation adapter](#native-stored-action-preparation)
selects variants and inserts transition, action-boundary and alignment commands
in native order. It retains those commands rather than
silently dropping their effects. The
[action-boundary executor](#native-action-boundary-execution) applies their
verified primary-phase state changes and retains pending alignment for the
later update phase; unsupported partner/recovery paths still fail explicitly.

The goal-request selection primitive requires externally supplied non-negative filter/weight values
and actual 0–32767 MSVCRT-style random samples. It consumes one sample only
when the total is positive and returns an explicit no-candidate result for an
empty/all-zero list. Signed-overflow cases and negative candidate weights are
not enabled: products/totals must be at most `0x7ffffffe`, leaving room for the
native inclusive divisor. The 4096-candidate limit is a browser research
budget, not a recovered game limit. Tests cover all 101 attitude values,
every one of the 32768 raw sample values, boundary ownership, zeros, order,
random-consumption count and invalid/overflowing inputs. This is groundwork
for the real goal manager, not a claim that autonomous AI is complete.

The **Native idle-goal probe** in **http://127.0.0.1:8000/scripts** exposes
the verified filter and initial dispatch using explicit research inputs.
It does not read saved personality, search competing goals, create live
targets, or start playback. A Metascript result can load its mapped
base-species action into the existing inspector, at variant 0.
CatMoment is explicitly reported as requiring an unimplemented world-target
state, not replaced with a convenient animation. The mapped cat scripts
and unified-601 scripts also contain world-look commands that the trace
runner does not support. DOG 260 and 1542 can reach those commands
through nested action calls as well. Inspection does not imply playability.
Changing the breed or probe inputs invalidates the previous result.

#### World-look commands: verified blockers, not skipped effects

The SCP jump dispatcher at `0x4827c7` uses a byte-index table at `0x485450`
and a target table at `0x485360`. Reading those tables establishes:

- `lookAtRandomPt0`, opcode `0x40000019`, reaches `0x484035..0x484109`.
  It resets head/eye state, consumes two raw random samples, selects a point
  from the shell rectangle at CShlGlobals+0x2ac, clears the tracked-sprite
  reference, and calls `SetHeadTarget(point, 0)`. Each coordinate uses
  `(sample >> 2) % span + origin`, with right/bottom excluded. This handler
  has no zero-span fallback.
- `lookAtUser0`, opcode `0x4000001d`, reaches `0x4841e5..0x484252`.
  It resets head/eye state, sets the +0x408 Fudger target to the negative
  current body yaw and +0x4c0 to zero, clears the tracked sprite, and assigns
  head/eye mode fields +0x3240 = 2 and +0x3230 = 0.
- `lookFoward0` (the native spelling), opcode `0x4000001e`, reaches
  `0x484257`. It resets head/eye state, calls `SetHeadTarget(null, 0)` and
  clears the tracked sprite. The null-target branch at `0x480cd3..0x480d12`
  sets targets on four Fudgers (+0x408, +0x4c0, +0x910, +0x9c8) to zero
  and assigns +0x3240 = 1. This is not a no-op.

`ResetHeadEyes` is at `0x47e7d0`; `SetHeadTarget` is at `0x480cb0`.
The similarly named `CharacterSprite::LookAtRandomPoint` and `LookForward`
are **not aliases for these SCP handlers**: the former samples the sprite's
draw rectangle instead, and the latter additionally zeros a different
Fudger (+0x578). Their names alone are not sufficient implementation evidence.
Head/eye channel updates, native screen-coordinate inputs and their geometry
effects still need to be integrated and verified together before enabling these
opcodes. The [explicit screen-target conversion](#explicit-screen-target-conversion)
below reconstructs the target math separately; it does not supply a live
actor's geometry or tracked-sprite lifecycle.

**Verified script look state transitions.** `applyScriptLookCommand` in
[`web/eyelids.js`](../web/eyelids.js) applies the three SCP handlers to explicit
runtime state. It does not alias the character-level functions or enable the
opcodes in the bounded trace runner.

- State supplies signed `defaultDistanceDivisor` (actor+`0x3040`), the boolean
  per-call `lookAtUserPending` flag, and `channels` with `headYaw`, `headPitch`,
  `irisX` and `irisY` records. Other state/channel fields are retained.
- Every command restores `distanceDivisor` from that default, clears `headMode`
  (+`0x3230`), `eyesOnly` and `tracked`, and sets the four channels' `mode` to
  `"aim"` with the resulting `target`. Current outputs, velocities, rates,
  enable flags and roll are **not** reset or advanced. `ResetHeadEyes` calls
  `SetEyesTarget(null)`; it is not `Fudger::Reset`.
- Forward sets all four targets to zero and `gazeMode` to 1. User look requires
  `input.bodyYaw` in -128..128, targets its negative with zero pitch/iris
  targets, selects gaze mode 2 and sets the per-call flag. Neither command
  reads geometry or consumes randomness.
- Random look requires `input.shellRect`, `input.geometry` with native
  `neckBall`, `frameOrigin`, `drawOrigin`, and `input.context` with `reverse`,
  cached `bodyAlignment`, `trackingMode` and `yawLimits`. It consumes two
  explicit raw 0..32767 samples in X/Y order and uses the existing target
  conversion with **facing zero** and the **restored** distance divisor.
  Caller-supplied neck/facing/divisor overrides are not used. A one-pixel
  rectangle still consumes both draws. Empty, reversed and signed-overflow
  spans fail explicitly rather than receive a fallback; existing target-math
  numerical limits also apply.

`retargetScriptLookAfterGlue(state, {headingDifference, bodyYaw})` reconstructs
the later block at `0x4851e9..0x485203`. After Fudger updates and a glue heading
correction strictly outside -6..6, an earlier user-look command retargets head
yaw to the negative **corrected** body yaw. It does not advance the head again
that tick, touch pitch/iris/roll, or reselect gaze mode 2. The flag is sticky
through subsequent forward/random commands within the same `PopScript` call;
the scheduler must initialize it to false at the start of each call, as native
`0x4826ef` does. This is not a persistent user-tracking mode.

Tests exhaust all raw random samples, check both signed body-yaw endpoints,
the strict glue threshold and wrapped correction, retained dynamics, cleared
tracking, source immutability and explicit failures. A composition test passes
the resulting targets through supplied easing settings, native BallState
outputs and the head geometry pass: the head moves toward its target rather
than snapping, while neck/body points stay fixed. Checksum-pinned native tests
cover opcode dispatch, reset fields, sampling, setters and glue ordering.
This is evidence for those reconstructed stages, not original-game visual
parity. Live update gates, geometry feedback and script scheduling still need
to be wired before these commands can run in the playroom.

The texture lab has an opt-in **Explicit head-rotation experiment**:
it treats the selected swatch ball as a head ball and applies fixed research
angles to its texture basis only. It does not select native head membership,
move body geometry, update eye tracking, or enable the blocked script commands.

`DoHeadRotation`, `0x456170..0x45628e`, subtracts an optional signed-short
pivot, rotates XY (roll), YZ (pitch), then XZ (yaw), and restores the pivot.
Every stage uses signed 32-bit products and an arithmetic shift by eight.
This order differs from raw animation rotations. `rotateHeadPoint` preserves
that order and overflow behavior for normalized -128..128 research angles.
`RotateBallPoint`, `0x456420..0x456484`, applies this head transform after raw
animation rotation when constructing a head ball's orientation basis.
The coordinate pass at `0x456990..0x456a6c` instead uses the species neck key ball
at +0x87c as pivot, after attachment/projection construction and before scale.
It stores signed-short coordinates and leaves raw rotation bytes unchanged.
The optional head timeline in `rawOrientationTrace` composes the basis
without replacing those bytes; zero-radius frames still freeze texture history.
The default path remains neutral and preserves its existing output shape.

**Explicit body head rotation** applies this coordinate pass and the matching
coat transform together in the textured skeleton experiment. Yaw, pitch and roll
are research inputs; the model helper accepts a bounded per-frame timeline.
The optional **Aim from neutral using native head dynamics** turns those inputs
into targets, starting all three head angles and velocities at zero.
It advances once per preview frame, using the recovered default rate 1000
(10 angle units per update), acceleration time 3, damping 90% and braking 0.
The displayed head-angle values and scrubbing use the same precomputed timeline
as geometry and texture orientation. This does not infer a live saved head pose,
dispatch a goal, or turn the pet toward a real world target.
Native script commands do not yet generate this timeline.
The option is off by default and does not change either playroom's saved pet.
Head enlargement remains a separate option: its pivot is the head ball
(CAT 24 / DOG 52), whereas head rotation uses the neck (CAT 36 / DOG 54).

Texture-model and individual-preview responses include `headRotation` metadata:
the neck `pivot` and sorted head `balls`, including added-ball IDs. A breed
`[Key Balls]` section replaces the master key list rather than merging rows.
Missing or -1 neck keys produce an unavailable pivot; enabling head rotation
then fails explicitly instead of guessing a head center.

Added membership is not just the parent's final head flag:

- `SetBodyAreaDefaults`, `0x46e720..0x46e81c`, starts with the species category
  tables at `0x5aab44` (cat) and `0x5aad5c` (dog). Add Ball operand 11 (zero-based),
  decoded into +0x28 at `0x470c2c`, supplies an explicit area; zero inherits the
  earlier parent's category, including chained attachments.
- Added category-8 head balls inspect their connected Linez in reverse order.
  Neighbor categories other than body (1) and head (8) replace the candidate.
  This happens in added-ball order, before breed body-area section overrides.
  `AddLineSpec`, `0x472dd0`, appends each connection in source order.
- `FixupBodyAreas`, `0x46e820`, marks whisker tips as area 14 and updates added
  storage too. The final `InitAddedBallz`, `0x472880`, restores added categories
  from that storage; it does not retain added-index body-area section overrides.
  Base membership reuses the existing version-gated head-area decoder.

Only included, active group-0 attachments rotate. Omitted base head balls still
move because they can drive lines or attachments; inactive added placeholders
remain untouched. Geometry is stored as signed shorts after each head transform,
then native scaling runs. Radii, raw rotation bytes, palette and whisker
connections are unchanged. Textured and flat-color previews use the same turned
geometry. Clothing, activation of nonzero groups, dynamic eyes, live head targets
and the full AI-driven channel lifecycle remain outside this experiment.

`UpdateFudgers`, `0x485b94..0x485c12`, connects the +0x408/+0x4c0/+0x578
channels to actor fields +0x320c/+0x3210/+0x3214, matching the three
HeadTrackParams fields. `InitScriptSprite`, `0x47cdf2..0x47ce6e`, sets
head yaw to FudgeMode 2 but pitch and roll to mode 1, with the aim defaults
above. `DoFudgeModeAim`, `0x469e64..0x469e8c`, uses direct target-minus-current
for mode 2, whereas mode 1 uses `MinDiffAngle`. Both normalize angular output.
Thus yaw from +120 toward -120 starts at +117, while pitch/roll start at +123.
The browser reuses the tested yaw solver with this one verified difference;
global yaw behavior is unchanged. The native update gate at `0x485b86` checks
ScriptSpriteInitMode (+0x2d5c) is zero. Live lifecycle guards, later target/limit
changes and remaining eye updates are not yet modeled.

#### Explicit screen-target conversion

Three dependency-free research helpers in [`web/eyelids.js`](../web/eyelids.js)
reconstruct the supported portion of `SetEyesTarget` (`0x480ba0`) and
`SetHeadTarget` (`0x480cb0`), without executing either routine:

- `nativeBallScreenPoint(ball, frameOrigin, drawOrigin)` implements
  `GetBallOffset` (`0x455140`): subtract the native Cartesian frame's signed-short
  X/Y origin from the selected ball's signed-short X/Y, then add the draw
  rectangle's signed-32-bit left/top, with wrapped integer addition.
  Both target routines select species key +`0x87c`, the **neck** ball, not the
  head center or either eye. Callers must supply already-computed native
  Cartesian geometry; browser camera/CSS coordinates are not interchangeable.
- `irisTargetFromScreen(target, {neck, reverse})` returns `{mode:1,x,y}`.
  It subtracts the target from the projected neck, reverses both differences
  when actor+`0x3048` is set, and truncates each difference divided by **-10**
  toward zero. The native signed multiply/shift sequence uses `0x99999999`;
  the float-to-integer thunk at `0x594300` imports `MSVCRT.dll!_ftol`.
  These are aim targets, not immediate iris positions.
- `headTargetFromScreen(target, context)` returns
  `{head:{yaw,pitch}, iris:{mode:1,x,y}}`. Besides `neck` and `reverse`, context
  explicitly supplies `distanceDivisor` (actor+`0x303c`), `bodyAlignment`
  (the normalized correction at +`0x32dc`, not simply body yaw), `trackingMode`
  (+`0x3044`), `facing` (the signed second argument) and `yawLimits:{min,max}`
  (the head-yaw Fudger's +`0x14`/+`0x18`). No saved actor defaults are inferred.

For a noncoincident point, the head routine truncates the Euclidean distance,
performs signed integer division by the divisor, multiplies the quotient by
six, and caps the magnitude to -64..64. It projects that magnitude using
`atan2(deltaY,deltaX)`, cosine and sine, truncating yaw/pitch toward zero.
With divisor 24, distances 23/24/47/48 produce magnitudes 0/6/6/12; distance
263 produces 60 and 264 reaches the cap of 64.

Mode 1 uses the sign of `facing` to select the front/back yaw conversion.
For zero facing, **absolute alignment greater than 64**, not greater than or
equal, selects the back conversion. Other modes subtract alignment directly;
only mode 0 applies the native asymmetric seam correction with strict
`>130` / `<-130` and `<-64` / `>64` tests. This is not ordinary yaw clamping.
Final yaw is angle-normalized. Neither routine writes head roll, changes the
other head-mode field +`0x3230`, clears tracking references, or advances channels.

A null target zeros only the relevant targets and selects iris mode 1 without
needing a context. A non-null point coincident with the neck bypasses both the
distance division and alignment subtraction. A nearby but noncoincident point
whose magnitude rounds to zero still runs the alignment branch.

**Numerical boundary:** screen points and their subtraction use signed 32-bit
arithmetic; reconstructed deltas are limited to -65535..65535 per axis. Within
that domain, both target routines' float32 stores preserve the integer deltas
exactly. Larger deltas fail explicitly rather than pretending to implement the
different X/Y x87 spill behavior. Noncoincident targets with divisor zero also
fail explicitly; the native division has no zero fallback. Inputs and returned
objects are independent. JavaScript trig is used for the head projection;
bit-identical x87 transcendental results at integer truncation boundaries and
dynamic native-game parity remain unverified.

Renderer regressions cover coordinate translation/wrap, signed division and
reversal, null/coincident targets, quadrants, magnitude and seam thresholds,
tracking modes, malformed inputs and composition with the existing iris aim
solver. Read-only native landmarks in `tests/test_eye_update_order.py` pin the
neck lookup, conversion instructions, target setters and thresholds to the
same executable SHA-256 recorded in the eyelid update section.

This trace also verifies a later initialization override:
`PetSprite::InitPetSprite_SetFudgerValues`, `0x4d0db3..0x4d0dda`, sets head yaw
and pitch defaults to **2000, 2, 90, 0** (rate 20, acceleration 10 per update),
not the generic ScriptSprite defaults **1000, 3, 90, 0** used by the existing
explicit head experiment. That experiment is unchanged and is not a simulated
fully initialized pet. The tracked-target refresh sequence is reconstructed
below; character-level roll/reset handling, live geometry feedback and tracking-reference
ownership still require lifecycle reconstruction. The script VM continues to
reject native world-look commands.

#### Native grouped Fudger targets

`nativeFudgerChannels` and `setNativeFudgerTargets` in
[`web/motion.js`](../web/motion.js) implement the requested-channel table and
`SetAimTarget` writes. The selector is not always a single channel:

| Selector | Selected channel indices |
| --- | --- |
| 0..58 | That individual channel |
| 59 | 6, 7: right/left eyelid closure |
| 60 | 8, 9: right/left eyelid slant |
| 61 | 19, 20 |
| 72 | All 59 channels, in ascending order |
| 62..71, greater than 72 | Empty, matching native dispatch |

The native routine clears the requested list on each call, so selections never
accumulate. Negative selectors take an unsafe native address path and are
rejected rather than emulated.

`setNativeFudgerTargets(channels, selector, target)` takes an explicit 59-slot
array and signed target. Each selected record must supply signed `fudgeMode`,
the native channel-kind field. Native kinds 1 and 2 angle-normalize the target;
other kinds retain the signed target unchanged. This does not infer how those
other kinds should subsequently advance. The returned `{channels, selected}`
contains a new array and copied changed records with `mode: "aim"` and the
new `target`; unselected records are retained. Current outputs, velocities,
limits, rates, enable flags and reset targets are untouched. In particular,
linear closure targets are not clamped to 0..100 at the setter.

`applyNativeFudgerTarget(channels, words, cursor, nextRandom)` in
[`web/texture-body.js`](../web/texture-body.js) executes the raw
`setFudgerTarget2` opcode (`0x4000003a`) using the existing native stack operand
reader. It evaluates the selector and then the target exactly once, even for
an empty selection. A grouped target is not resampled for each member.
Returns `{channels, selected, cursor, selector, target}`, with the cursor after
the two operands. Runtime `rand2` consumes the explicit raw provider, not the
research LCG or preparation selector table. Unsupported opcodes, malformed
operands and missing selected channel states fail explicitly without modifying
input snapshots; already consumed external random samples cannot be undone.

The actual final command in CAT 816 variant 15,
`setFudgerTarget2(59, 30)`, is covered by installed-resource tests. Native channel
6 at actor+`0x630` feeds BallState right closure `+0x70`; channel 7 at
actor+`0x6e8` feeds left closure `+0x74`. Both targets become 30, while slants
and other channels retain their state. A composition regression uses explicit
linear easing settings: closure 100 first advances to 83, then passes through
BallState serialization, eyelid pose calculation and the native eye raster.
Its lid coverage lies between the closed and target poses, rather than snapping
directly to 30. Native landmarks pin group dispatch, operand order, target
writes and channel/output mappings.

This adds command-state handling, not live primary scheduling or automatic eye
composition in the playroom. It does not initialize a saved pet's Fudger states,
advance channels inside the target setter, or broaden the yaw-only bounded
trace runner to silently accept anatomical effects.

#### Tracked-target refresh before easing

`refreshTrackedLookTargets(previous, input)` in
[`web/eyelids.js`](../web/eyelids.js) connects explicit native geometry
snapshots to the target-conversion helpers. It implements the refresh block in
`ScriptSprite::PopScript`, `0x484c8d..0x484cfa`, not the complete script processor.

Verified native sequence:

1. Read the tracked-sprite pointer at actor+`0x3384`. If absent, skip both target
   setters: this is **not** `SetHeadTarget(null)` or `SetEyesTarget(null)`.
2. Sample the target's virtual slot +`0x34`, **`GetHoldPoint`**. A pet's inherited
   `XSprite` implementation (`0x48d490`) computes the signed, wrapped rectangle
   midpoint with truncation toward zero, but other sprite implementations can
   override it. The helper requires the actual sampled hold point instead of
   assuming every target uses a rectangle center.
3. If actor byte +`0x3034` is set, call `SetEyesTarget` at `0x484cb4` and skip the
   head/depth path. `SetEyesTracking` uses the same tracked reference and sets
   this byte at `0x481a32`; there is not a second independent eye target here.
4. Otherwise call `GetIsBehind` (+`0x58`) and `GetIsBefore` (+`0x54`), then
   `SetHeadTarget` at `0x484cf4`. The verified pet vtable uses the base `XSprite`
   comparisons: actor draw bottom **less than** target bottom yields facing +1;
   **greater than** yields -1; equal bottoms yield 0. Comparisons are signed.
5. Only then handle swing (`0x484d08`), process secondary script stacks
   (starting at `0x484d0e`), and update Fudgers (`0x485167`). No-secondary-stack
   and completed-secondary-stack paths both converge on that update.

The alignment correction at actor+`0x32dc` is recomputed **after** the Fudgers:
`normalize(currentBodyYaw - GetAlignment(primaryFrame) + 64)`, stored at
`0x48519f`. Target conversion in this call therefore reads the cache as it
existed at refresh time, not a freshly calculated correction from the upcoming
rendered pose. The later normal geometry path calls `MoveFrameRect` at
`0x485230`. `PopScriptLight` has its own swing/Fudger/geometry sequence without
this tracked-refresh block; it is not interchangeable with a full script call.

The helper's inputs are deliberately snapshots:

- `previous` contains `{head:{yaw,pitch}, iris:{mode,x,y}}` aim targets.
- `input.tracked` is null, or `{holdPoint:{x,y}, drawBottom}` sampled from the
  target. `input.eyesOnly` is an explicit boolean when a target exists.
- `input.geometry` contains `{neckBall, frameOrigin, drawOrigin, drawBottom}`:
  signed-short native ball/frame X/Y and signed-32-bit draw origin/bottom at
  refresh time, **before** the same call's secondary scripts and easing.
- `input.context` supplies the earlier conversion helper's `reverse`,
  `distanceDivisor`, cached `bodyAlignment`, `trackingMode` and `yawLimits`.
  Neck position and facing are derived from geometry, not trusted from context.
  Eye-only refresh needs just `reverse` and does not read either depth value or
  head-conversion settings. No-target refresh does not read geometry/context.

It returns independent `{targets, refreshed, neck, target, facing}` snapshots.
`refreshed` is `"none"`, `"eyes"` or `"head"`; unused sample/facing fields are
null. Eye-only mode retains both head targets. An absent tracked sprite retains
all existing targets and gaze mode, including across successive refresh calls.
Explicit tracking-disable/reset functions may have already changed those values;
this helper does not infer their effects. Malformed active snapshots fail rather
than receive guessed geometry. Existing conversion bounds still apply.

Tests cover translated/moving neck geometry, hold points distinct from guessed
centers, strict/equal/extreme signed depth, eyes-only and no-target gates,
head/eye/lost-target transitions, immutable snapshots and iris-aim composition.
For one moving-neck fixture the refreshed iris X targets are `40,38,36`, and
the existing solver, stepped after each refresh with retained velocity, produces
`10,20,36`. Native landmark tests pin the calls, branches and later alignment
write, not dynamic gameplay or x87 parity.

The shared `stepNativePrimaryUpdate` schedules this refresh after primary
dispatch and before secondary frames/Fudgers. It samples the current pose through
the shared Cartesian cache, but uses the actual actor rectangle, not an unpublished
working rectangle moved by primary alignment. The distance divisor comes from
`state.look`, yaw limits from channel 3, and alignment from the earlier geometry
cache; `input.look.context` supplies the resolved `reverse` and `trackingMode`.
That tracking mode is actor+`0x3044`, not the separate `look.headMode`.
Eye-only refresh changes only iris targets; no-target refresh skips geometry,
conversion settings and target validation. Target setters retain controller
values/velocities, and the later Fudger phase performs easing.

Primary user/forward/random look commands clear tracking before this phase.
Prediction runs the same refresh and supports those commands; restoration
recovers the saved tracked reference, targets, pose and alignment cache without
rewinding shared secondary queues or raw random draws.
There is still no autonomous tracking in either playroom. Live sprite identity,
target acquisition, hold-point overrides, limit/reset updates and draw cadence
remain outside this resolved-snapshot integration. The same-tick pet wrapper can skip the whole base
script call, so refresh must not be invented once per browser render frame.

#### Prepared geometry input for tracked refresh

`nativeLookGeometry(model, frame, drawRect)` in
[`web/texture-body.js`](../web/texture-body.js) derives the refresh geometry
from an explicit prepared Cartesian pose instead of hand-entered neck and frame
origin values:

```js
const geometry = nativeLookGeometry(prepared, frame, drawRect);
const refreshed = refreshTrackedLookTargets(previous, {
  tracked, eyesOnly, geometry, context,
});
```

Use the prepared pose at the intended sampling phase, native per-frame radii,
complete attachment inventory, and an explicit signed-32-bit
`{left,top,right,bottom}` draw rectangle. The returned
`{neckBall,frameOrigin,drawOrigin,drawBottom}` is independent of those inputs.
The neck ID comes from the existing species `headRotation.pivot` metadata.
Canvas centering, camera rotation, CSS scaling and rendered image bounds are
not substituted for native coordinates.

The frame origin is not the neck or a fixed model origin. Native
`GetCartesianCoordinates` (`0x4564b0`) initializes minima to **9999**, compares
each included signed-short ball coordinate minus its signed radius, subtracts
a **five-pixel margin** in X/Y, and stores the result as signed shorts in the
frame header (`0x456dfb`, `0x456e03`). `GetBallOffset` reads those shorts.
Even zero-radius balls and whisker tips contribute unless omitted; inactive
added groups do not. The `[Omissions]` parser and bounds loop share the byte
array at descriptor+`0x35cc`. This differs from simply bounding rendered pixels.

The adapter uses the existing prepared-model contract: group 0 attachments are
active and other groups remain inactive. It rejects missing native radii or
neck metadata, incomplete attachment inventory, active nonzero groups, sparse
or noninteger coordinates, unapplied script motion/glue timelines, and poses
with no included balls. It retains the native 9999 seed and short wrapping,
rather than using infinite minima or silently clamping geometry. It does not
reproduce the native all-omitted sentinel rectangle.

A deterministic head-turn fixture demonstrates the timing dependency: its neck
pivot does not move, but its frame origin changes from X=-48 to X=-8. With the
same draw rectangle and hold point, the refreshed iris X target changes from
35 to 39. Replacing the pre-easing pose with the final head pose is therefore
wrong even if the neck itself is invariant. Moving the native draw rectangle
later is a separate operation, available through the explicit unglued
feedback helper below rather than being folded into this adapter.

**Remaining lifecycle boundary:** the native target lookup passes the primary
BallState at actor+`0x31b8` to `GetCartesianCoordinates`. That routine compares
the first **57 dwords** against four cached states before rebuilding. On a miss,
it consults five paired frame slots at BallState+`0xb4`/`0xc8` and flag bytes
at +`0xdc`, calling `0x455920` for eligible unequal frame pairs. Those inputs
exist at refresh time, before the secondary-script loop discussed above.
The cache, secondary-frame selection/scheduling, other pose-processing branches
and dynamic group activation are not reconstructed by selecting a browser frame.
This adapter consumes an explicitly prepared snapshot; it does not establish
that a given preview pose is the live game's complete Cartesian state.

Renderer tests cover margin/radius arithmetic, omissions, zero-radius and added
whisker bounds, inactive groups, native integer boundaries, mutation isolation,
frame-specific radii and refresh composition. The existing isolated Edge suite
also checks prepared geometry through iris-target conversion on every frame of
animation 1 for all 32 breeds, alongside its rendering regressions. Native
landmark tests pin the state/cache inputs, omission gates and frame-origin
instructions. These are reconstruction checks, not native gameplay captures.

#### Explicit secondary-frame composition

`prepareBodyModel` accepts an optional `secondaryFrames` timeline that
reconstructs the eligible frame-pair operation at `0x455920`. Each primary frame
has an array of zero through five `{reference,target,unrotated}` pairs. Indices
select raw frames from the same input model's inventory, not script IDs or
animation numbers. Pairs run in array order. Identical `resourceFrameIds`
(falling back to legacy `frameIds`, then indices when neither list exists)
skip the operation, even though
distinct frame IDs with identical coordinate data still perform size merging.
Native missing/invalid-resource lookup and inactive slot selection are outside
this interface; callers supply only resolved pairs or an empty array.

For example, with at least two frames:

```js
const composed = prepareBodyModel(base, {
  sizes: true, moves: true, attachments: true, projections: true,
  secondaryFrames: base.frames.map(() => [
    { reference: 0, target: 1, unrotated: false },
  ]),
});
```

Native sizing and rotated Move processing are required. Composition runs before
anatomical adjustments, Move, Project Ball, attachments, head rotation and
scaling. Its new raw positions, rotation bytes and size-change records feed the
existing rendering pipeline and `nativeLookGeometry`; it is not a visual
overlay pasted over a finished pose. Omitting the option preserves existing
preparation behavior. `secondaryFrameStats.applied` counts the pairs actually
applied across the supplied timeline.

Recovered behavior:

- Compute each base ball's `target - reference` XYZ difference without first
  truncating it to a short. When `unrotated` is false, rotate that offset using
  the current primary ball's rotation bytes in native XZ/XY/YZ order. Add it
  to the primary point with signed-short wrapping. Secondary rotation bytes
  are **not** added to the primary angles.
- Subtract reference size-change rows, add target rows, then merge primary
  rows. Ordinary body areas add; area 16 uses a maximum with the nonnegative
  primary change. Duplicate input records retain native iteration semantics.
  Output records are ball-index ordered and use short storage, including a
  nonzero 32-bit accumulator whose stored short becomes zero.
- `[Key Balls]` slots 3, 4 and 5 are **jaw, tongue1 and tongue2**, not head and
  cheeks. With all three present, negative secondary tongue size contributions
  clamp to zero. A positive resulting tongue size enables jaw-relative
  positioning for both tongue balls. The blend computes an integer percentage
  first, then signed division by 100; the resulting tongue record inherits the
  jaw's rotation bytes. A missing role disables this special path.
- The first pair reads the original primary resource while writing a separate
  scratch frame. Subsequent pairs reuse that scratch frame as **both source
  and destination**. Tongue correction therefore observes point changes made
  earlier in the same later operation. Treating every pair as an immutable
  frame-to-frame fold produces different geometry.

Texture-model responses expose `frameComposition` metadata with
`maxSizeBalls` and nullable `{jaw,first,second}` `tongue` roles. Species body
categories share the existing head-membership source, and breed `[Key Balls]`
lists replace rather than merge master lists. The JavaScript stage rejects
malformed timelines, incomplete raw/sizing metadata, noninteger geometry and
overlapping special roles rather than guessing. It handles base-frame data;
runtime group activation, general morphing and opaque BDT bytes remain outside
the experiment.

Evidence is pinned in `tests/test_eye_update_order.py`: scratch reuse at
`0x455991`, delta rotation at `0x455bfd`, short addition at `0x455c15`, area-16
size handling at `0x455b00`, tongue weighting at `0x455d96..0x455dfe`, and
short record emission at `0x455ea2..0x455ed4`. Deterministic tests cover wide
deltas, integer percentage boundaries, tongue enable/disable, repeated-pair
aliasing, size overflow, equal-frame gates and downstream Move/sizing/bounds.
The isolated Edge suite composes and renders real frames for all 32 breeds,
including exact backward scrubbing and composition-to-look conversion.

This does **not** run secondary scripts or select their frame pairs
automatically. Live scheduler/cache integration, additional pose-processing
branches, original-game captures and automatic draw-rectangle scheduling remain
unverified. World-look script commands remain disabled.

#### Unglued draw-rectangle feedback

[`web/texture-body.js`](../web/texture-body.js) exposes the bounded rectangle
update in `MoveFrameRect` (`0x454b50`) and connects it back to sampled look
geometry:

- `nativeFrameBounds(model, frame)` returns independent `computed` and `cached`
  `{left,top,right,bottom}` rectangles. Both use the same inclusion rules as
  `nativeLookGeometry`: complete static-group geometry, native radii, omissions,
  zero-radius points and the five-pixel X/Y margin. Minima start at 9999 and
  maxima at -9999, matching native initialization.
- Its additional `depth: {near, far, span}` result uses the same included
  balls' Z coordinates plus/minus radius, but **no five-pixel margin** and no
  signed-short truncation. `span` is the native shading denominator.
- `computed` represents the fresh 32-bit BallState bounds. `cached` represents
  restoration from the frame header's signed shorts on a cache hit. They can
  differ at short-overflow boundaries; the helper does not choose or emulate a
  cache entry. Look-point conversion always reads the short header origin,
  even when a fresh bounds query wrote wider values into the BallState.
- `moveNativeDrawRect(drawRect, input)` consumes an explicit `changed` boolean.
  Native code compares the first 57 dwords of the two BallStates; frame-index
  or geometry equality is **not** a substitute. When `changed` is false, the
  helper returns an independent unchanged rectangle without reading glue or
  bounds inputs.
- For changed state, supply a signed `glueBall` selector. Negative values take
  this reconstructed path. Every nonnegative value, including zero, fails
  explicitly: native code dispatches those cases to `MoveFrameRectBall`, not
  this update.

The two active bounds inputs are `currentBounds` and
`previousBoundsAtCurrentTransform`. The latter is deliberately not named
`previousBounds`: native code first queries the current pose, temporarily
copies four transform fields at BallState+`0x40..0x4c` into the previous state,
sets byte +`0x50` to suppress recalculation of +`0x4c`, and queries the previous
pose again. It restores those four fields and clears the byte afterward.
Reusing an old rendered rectangle or sampling the previous pose at its old
transform is not equivalent.

Given those samples, all arithmetic wraps as signed 32-bit:

```text
left = oldDraw.left + currentBounds.left - previousBoundsAtCurrentTransform.left
top  = oldDraw.top  + currentBounds.top  - previousBoundsAtCurrentTransform.top
right  = left + currentBounds.right  - currentBounds.left
bottom = top  + currentBounds.bottom - currentBounds.top
```

The new width/height replace the old rectangle's dimensions. Inverted/wrapped
native rectangles are not silently reordered or clamped. Choose the `computed`
or `cached` sample explicitly according to the query being reconstructed:

```js
const movedRect = moveNativeDrawRect(drawRect, {
  changed: true,
  glueBall: -1,
  currentBounds: currentQuery.computed,
  previousBoundsAtCurrentTransform: rebasedPreviousQuery.computed,
});
const nextGeometry = nativeLookGeometry(nextPreparedPose, nextFrame, movedRect);
```

Here `currentQuery` and `rebasedPreviousQuery` are bounds snapshots whose
transforms and cache outcomes are already established. This example models two
fresh queries; selecting `.cached` models their short-restored bounds instead.
This API does not construct the native BallState, infer `changed`, rebase a
changing actor transform automatically, or move browser pets.

Regression evidence closes two feedback cases. In the head-turn fixture,
the uncorrected next iris X target changes **35 -> 39**; moving the draw origin
restores it to **35** without moving the neck pivot. Enlarging the neck radius
preserves its screen point but raises the actor's draw bottom across a target's
depth: facing changes **+1 -> -1**, and the next head yaw target changes
**-83 -> 11**. Thus rectangle size feeds target selection as well as placement.

Native tests pin the equality/glue gates, transform substitution/restoration,
origin and extent arithmetic, and short cache restoration. Browser tests cover
signed overflow, explicit cache selection, unchanged-state laziness, size
replacement, immutable samples and round-trip stability. The all-32-breed Edge
suite combines secondary frames, head angles, rectangle feedback, next-look
conversion and open-eye rendering with exact scrubbing in a **fixed actor
transform** research trace. Live transform/cache scheduling, glued movement,
automatic planting and original-game parity remain unverified; live world-look
commands remain disabled.

#### Cache-backed state and rectangle queries

The explicit bounds API above remains available. For callers with verified
BallState snapshots, [`web/texture-body.js`](../web/texture-body.js) also connects
state comparison, cache selection and temporary transform rebasing:

- `nativeBallStatesEqual(current, previous)` accepts two `Uint8Array` snapshots
  of exactly `0x134` bytes. It compares **all** of the first `0xe4` bytes
  (57 dwords), including padding/control bytes, and ignores the trailing
  record. This is byte equality, not frame-index or numeric-field equality.
- `new NativeFrameBoundsCache()` starts with four invalid entries and a
  replacement cursor of zero. Misses fill slots **1, 2, 3, 0**, then repeat.
  Hits scan valid slots from zero upward and do **not** advance the replacement
  cursor or promote entries. This is not LRU.
- `cache.query(state, computeBounds)` snapshots the key **before** calling the
  synchronous miss callback. The callback receives the working state and
  returns a signed 32-bit `{left,top,right,bottom}` rectangle, for example the
  `computed` result of `nativeFrameBounds` for an established prepared pose.
  Hits do not call or require the callback. The result is
  `{bounds, cacheHit, slot}`.
- Both paths write their result into the supplied state's little-endian
  fields at `+0x104..+0x110`. Misses return full-width computed bounds; hits
  restore the cached signed-short bounds. Keys and returned rectangles do not
  alias cache storage. The callback may update known generation outputs such
  as `+0x4c`; this can make an immediate repeat query miss because the native
  cache copied the earlier key.
- `cache.invalidate()` clears all valid entries without resetting the
  replacement cursor. Use separate caches for separate native geometry
  owners. Changes outside the key, such as descriptor data, require explicit
  invalidation; model identity is not silently added to the native key.

`moveNativeDrawRectFromStates(drawRect, {currentState, previousState, cache,
computeBounds})` uses these stages together. It clones the input snapshots,
compares their keys before reading glue or cache inputs, and retains the
unchanged-state gate. Changed, unglued states query current bounds first.
Then the adapter substitutes the **post-query** current transform fields
`+0x40..+0x4c` into the previous working state, sets its byte `+0x50` to one,
and queries it through the same cache. It restores the previous transform
fields and clears that byte to zero, retaining the queried bounds fields.
The returned object contains `drawRect`, `currentState`, `previousState`,
`changed`, `currentQuery` and `previousQuery`; the two queries are `null`
on the unchanged path. It does not mutate the input state arrays.

For glue-capable callers, `cache.queryGeometry(state, computeGeometry)` uses
the same four slots, keys and replacement order. Its miss callback returns
`{bounds, points}`, where bounds are the full-width computed rectangle and
points are dense signed-short `[x,y,z]` triples. Results additionally contain
independent `points` snapshots. Geometry residents can serve ordinary bounds
queries. A bounds-only resident cannot serve a geometry query: this fails
explicitly rather than inventing points or recomputing a native cache hit.
Use geometry computations from the start, or explicitly invalidate a partial
cache before switching. The state-driven normal movement adapter accepts
`computeGeometry` instead of `computeBounds` to populate full geometry residents.
Movement callbacks receive a second argument, `"current"` or `"previous"`,
so callers can supply the corresponding external resource-reference container.

`moveNativeGluedDrawRectFromStates(drawRect, {currentState, previousState,
glueBall, cache, computeGeometry})` reconstructs native `0x454c80`. Equal state
keys skip all glue/cache work. Otherwise it queries previous geometry, current
geometry, and current geometry **again**, saving the first current query's
full-width bounds for the final width/height. The repeated query may hit cached
short bounds or miss after generation rewrites the key; it is not collapsed.
Signed-short Cartesian origins/points keep the selected ball's screen anchor
fixed, with signed32 rectangle arithmetic. If either state's byte `+0xe8` is
nonzero, current `+0x100` receives previous minus current glue-ball Z, also
with signed32 wrapping. The result includes the usual state/movement fields
plus `currentBoundsQuery`; all three query fields are null on the equal path.
The old XY anchor is captured before current queries, but the native Z read
uses the saved cache-slot pointer afterward. If replacement overwrites that
slot, Z therefore comes from its new resident, not a frozen previous point.
`cache.pointAt(slot, ball)` supplies this live-slot read as an independent
point copy, without changing replacement order or restoring state bounds.
Caller state arrays remain unchanged. `moveNativeDrawRectFromStates` delegates
its nonnegative state `+0xa0` selector to this helper without rebasing transforms.
The bounds-only `moveNativeDrawRect` still cannot perform glue.

The cache stores bounds and optionally Cartesian points, not complete native
frame buffers, radius arrays, resource pointers or the full copied native record. The miss callback
must supply geometry at the requested transform and honor generation-control
fields; this adapter does not invent their semantics. Invalid or asynchronous
computations and nested cache operations fail explicitly. Failed computations
do not commit an entry or consume a slot, a deliberate validation guarantee
rather than a reconstruction of native failure handling. Successful earlier
queries remain cached if a later query in a movement operation fails.

Read-only native evidence pins validity checks, key/copy lengths, constructor
cursor initialization, miss-only advancement, pre-generation copying and the
explicit invalidation loop. Browser regressions cover every key byte, tail
exclusion, overflow-boundary hit restoration, mutation timing, eviction,
invalidation, transform restoration and cache-backed head/gaze round trips.
The all-32-breed fixed-transform trace uses **synthetic state packets** to
select its prepared poses, patches verified channel-output fields as described
below, and verifies the subsequent look query hits the current entry.
This verifies the connected cache/rectangle algorithm, not a complete
live actor serializer. Automatic secondary-script selection, live BallState
generation and invalidation timing, full Cartesian buffer caching, glued
movement and native world-look scheduling remain open.

#### Verified look-output fields in BallState

`withNativeLookState(snapshot, {headRotation, eyelids, gaze})` and
`readNativeLookState(snapshot)` in
[`web/texture-body.js`](../web/texture-body.js) bridge the existing channel
outputs to the explicit state/cache path. They use these native signed
little-endian dwords:

| Output | BallState offset | Actor offset |
|---|---|---|
| Head yaw, pitch, roll | `0x54`, `0x58`, `0x5c` | `0x320c`, `0x3210`, `0x3214` |
| Left, right slant | `0x60`, `0x64` | `0x3218`, `0x321c` |
| **Right, left** closure | `0x70`, `0x74` | `0x3228`, `0x322c` |
| Iris X, Y, mode | `0x80`, `0x84`, `0x88` | `0x3238`, `0x323c`, `0x3240` |

The closure order is deliberately reversed relative to the slants.
`UpdateFudgers` stores match the head packet consumed at `0x456a1a`,
the left/right closure selection at `0x459bd2`, the slant selection at
`0x45a0ef`, and iris mode/offset reads at `0x459c4f..0x459c70`.
The native head/eye Fudger block runs only when actor init mode
`+0x2d5c` is zero. The bridge does not invent that actor-level gate or run
Fudgers itself: supply already-established **current outputs**, not targets.

The writer requires a complete `0x134`-byte snapshot and all ten output
fields. It returns a new snapshot, changing only those 40 bytes. Primary
frame selection, body transform, glue, secondary slots, padding and trailing
fields are preserved rather than filled with guessed defaults. The reader
returns independent `headRotation: [yaw,pitch,roll]`, `eyelids` and `gaze`
values, matching the preparation and eye-rendering APIs.

```js
const currentState = withNativeLookState(currentSnapshot, {
  headRotation: headOutputs[frame],
  eyelids: eyeUpdates[frame].eyes,
  gaze: irisOutputs[frame],
});
const movement = moveNativeDrawRectFromStates(drawRect, {
  currentState, previousState, cache, computeBounds,
});
const currentLook = readNativeLookState(movement.currentState);
```

This is lossless signed-32-bit storage, not angle normalization, closure
clamping or renderer validation. For example, closure overshoot survives the
round trip; rendering applies its own clamp. Unimplemented angle/gaze domains
still fail at the existing preparation/rendering boundary. Iris X and Y are
required even in animated/centered modes because their inactive values remain
part of the native cache key.

All these fields lie within the 57-dword key. Consequently, an eyelid-only
change can cause a cache miss and rectangle resizing even if Cartesian
coordinates are identical. No blanket cache invalidation is needed for these
output changes: older keys remain eligible for hits. This establishes only
key-driven behavior, **not** when changes to external descriptor/resource data
must invalidate native geometry.

Regressions verify exact field offsets, every untouched byte, signed limits,
offset views, immutable snapshots, inactive gaze fields and the same-tick
script gate's actual eye outputs. The all-32-breed trace connects the existing
explicit head-aim, normal-update eyelid and iris-aim traces through these
fields, then uses decoded head angles for pose preparation and decoded eye
outputs for rendering. It checks cache-backed rectangle/next-look feedback,
pixel equality against direct channel outputs and exact scrubbing.
The baseline packet, frame selection, fixed actor transform and chosen
channel schedules are still an explicit experiment, not native live state
generation or automatic look-command execution.

#### Stored frame IDs to imported poses

Texture-model responses include `resourceFrameIds`, aligned with
`rawFrames`, `frameRotations` and native size-change records. For an animation,
these are global base-species BHD frame IDs, not local array indices or
animation numbers. Explicit saved-pet frame traces preserve their requested
order and repeats. The existing `frameIds` marker remains unchanged: it is
still `null` for an animation request and the requested list for a trace.

`nativeFrameSelection(model, state)` in
[`web/texture-body.js`](../web/texture-body.js) resolves an explicit BallState
against a **distinct-resource inventory**:

- The primary resource ID comes from signed dword `+0x00`. It must be present
  in the imported inventory; it is never substituted with a local frame index.
- Five reference IDs at `+0xb4` and five target IDs at `+0xc8` are paired in
  slot order. A negative member skips the slot. Otherwise, equal IDs skip
  before either resource is resolved, including equal IDs outside the import.
- Active pairs resolve to local composition indices. Bytes `+0xdc..+0xe0`
  select `unrotated`; every nonzero byte is true, not just one.
- The return value is `{primaryId, primary, secondaryFrames, skipped}`.
  Active records contain `{slot, reference, target, unrotated}`. Skipped
  records contain `{slot, reason: "negative" | "equal"}`. Assign
  `secondaryFrames` to the existing composition timeline at `primary`, and
  use that index when sampling the resulting prepared pose.

The decoder requires explicit, unique `resourceFrameIds` for 1..256 imported
frames. A repeated-frame playback trace is not a distinct-resource inventory;
it must not be treated as an ambiguous lookup table. Existing explicit-index
composition still accepts repeated resource IDs and skips equal-resource
pairs. When available, `resourceFrameIds` is authoritative for that equality;
Models without that field retain the fallback behavior.

Native `GetCartesianCoordinates` calls the required primary lookup
`0x451f80`. Eligible secondary slots instead call `0x451ef0` with reporting
disabled, and skip a confirmed null result. That lookup searches linked
resource ranges, not merely the currently imported animation. Therefore this
adapter **throws** when an active ID is absent from the import, reporting
unknown native availability. It does not silently claim that the game lacked
the resource, drop the pair, or invent coordinates.

Further read-only evidence connects the stored slots to the secondary-script
loop: plain frame tokens write the reference and target at
`0x485110..0x48511c`; completion clears both to -1 at
`0x484d90..0x484d99`; the loop copies the orientation flags afterward.
The frame-selection adapter itself does not dispatch scripts or load resources.
Explicit secondary scheduling is integrated into `stepNativePrimaryUpdate`
below; it is not automatically enabled in the live playroom.

The all-32-breed trace writes actual imported BHD IDs into its explicit
state packets, resolves their primary/secondary selections, and uses those
selections for composition and cached bounds queries. Tests also cover
noncontiguous IDs, slot holes, non-boolean flag bytes, negative/equal gates,
unimported resources, ambiguous inventories, native size propagation and
unchanged source data. The baseline state, scheduling, remaining transform
inputs and external invalidation timing still require reconstruction before
live world-look commands can be enabled.

#### Incremental primary command execution

`prepareNativePrimaryProgram` and `stepNativePrimaryCommands` in
[`web/texture-body.js`](../web/texture-body.js) connect the recovered look,
Fudger-target and layered-action handlers to a resumable primary queue.
This is separate from `runTrace` and its research RNG.

```js
const prepared = prepareNativePrimaryProgram(bodyWords, selector, frameInventory);
let runtime = {
  words: prepared.words, cursor: 0, ballState, channels, slots,
  selector: prepared.selector ?? selector,
  look: lookMetadata, scriptFrameCount,
  blockState: { stack: [], previousResults: explicitPreviousBlockResults },
};
const primary = stepNativePrimaryCommands(runtime, {
  look: screenInputs,
  secondary: { actions: importedSecondaryActions, frameInventory },
  resolveCallback: (type, parameter) =>
    evaluatePetScriptCallback(type, parameter, callbackContext, nextRawSample),
}, nextRawSample);
runtime = primary.state;
```

Preparation accepts a bounded **queue/body** word stream, not a length-prefixed
SCP resource or an `endPos`-terminated source variant. A retained `startPos` is
a runtime no-op. It expands `sequence2`, `sequenceToEnd1` and
`sequenceToStart1` with the existing native preparation/selector helpers.
Plain frames, runtime `rand2` frames, the three look commands,
`setFudgerTarget2`, `playLayeredAction3`, `cueCode1`, counted/chance/callback/else blocks,
`endBlock0`, `startPos`, `actionStart1`, `actionDone0` and `alignScripts0` are
retained, along with ordinary `playAction2` calls. Other controls, including
talking tokens, recall/store calls, `endBlockAlign0`, dialog-synchronization
and listen blocks, fail explicitly
before preparation samples are consumed, even inside skipped branches.
The encoded and expanded queues are each limited to 4096 words. Runtime random
tokens remain unevaluated; preparation-time sequences expand even inside a
subsequently skipped branch.

Each `stepNativePrimaryCommands` call executes commands from the retained
cursor until it consumes **one** primary frame or drains the root queue.
Managed child queues that drain before a frame resume their parents in the
same invocation. It returns
`{state, frameId, complete, events, instructions}`:

- `frameId` is the emitted resource ID, or null for a command-only/already
  exhausted call. No frame is invented in the latter case: the previous
  BallState primary ID remains stored.
- `complete` tests queue exhaustion **after** the consumed frame. It is true
  on the final primary frame, not one call later. If commands follow that
  frame, they run on the next call before completion is reported.
  This describes the **current** queue: a final child frame can report true
  with a parent still pending. The next invocation restores that parent.
  Managed root completion additionally requires an empty `callStack`.
- The signed `scriptFrameCount` (actor+`0x2f94`) increments once per call,
  including command-only/exhausted calls, with native 32-bit wrapping.
  An executed `actionStart1` resets it before that call's final increment.
- Events retain execution order and queue word offsets. Target events name the
  selected channels; layer events report their actual variant selection.
  Future frame operands and commands are not executed early.
- `instructions` counts dispatched entries and scanned skipped entries, including
  closing block commands. A call may process at most 20,000 entries; exceeding
  that safety budget throws rather than hanging on a frame-free loop or
  reporting partial success.

Block-bearing queues require explicit `blockState`: an active `stack` plus ten
signed 32-bit `previousResults`, indexed by native depth. These results belong
to the sprite, not a lexical action: retain them when supplying another queue.
An empty stack is appropriate only outside a block. Returned stack records
retain opening `wordOffset`, body `start`, closing `end` and `remaining` count;
on resumption they must agree with the active blocks in the parent queues
followed by the current queue/cursor. Do not reset this
state between primary frames. Block-free existing callers may omit it.

- Loop operands evaluate only on entry; rewinding resumes the body without
  resampling the count. Nested blocks re-enter normally.
- Chance resolves its threshold first, then always consumes a raw sample:
  `(sample >> 2) % 100 < threshold`, without clamping or short-circuiting.
- Callback resolves type then parameter and requires an explicit synchronous
  `input.resolveCallback(type, parameter)`. Its signed integer result is a count,
  not a boolean. The pet adapter above uses the same raw provider; arbitrary
  callback implementations must supply their actual runtime semantics.
- Else tests whether the previous result at the current depth is zero and
  stores that inverse. Nested results do not overwrite the enclosing result.
- Only a zero count skips the body. Negative counts enter once before their
  signed decrement is tested; `INT_MIN` wraps to `INT_MAX`. `999` never
  decrements, including when a larger count reaches it. Such frame-yielding
  loops remain active across calls; the per-call budget does not invent a
  total-duration limit.
- Skipping traverses nested blocks without executing their commands or drawing
  their random operands. **Standalone `rand2` frame tokens still draw and are
  discarded**, as in native `SkipBlock`; events expose these discarded values.
  Dynamic random control-word dispatch remains unsupported.
- Closing commands run on the call after a block's last emitted frame. A
  closing-only call retains the previous pose. An `endBlock0` at depth zero is
  a no-op; unmatched openings are rejected before execution.

The bounded implementation accepts up to nine lexical block levels. Native
entry increments depth and reports an error at ten; this implementation rejects
that unsafe structure before consuming any preparation samples, even if the
deep branch would later be skipped. This is a safety boundary, not an assertion
that the original game enforced the same early validation.

The explicit runtime state owns one 59-slot `channels` inventory and one
0x134-byte `ballState`. Look commands map native indices 3/4/10/11 to the
existing head/iris handler; target commands write that same inventory, so
successive look and Fudger commands cannot diverge into separate target stores.
Look-at-user reads the **current BallState body yaw**, not its aim target or a
caller override. Gaze mode is written to BallState `+0x88`; head/iris current
outputs are not advanced by these setters.

`look` is null when no look state is supplied, or metadata containing the
default/restored distance divisor, head mode, eyes-only/tracked state and
per-call user-look flag. It must not duplicate `channels` or `gazeMode`.
The per-call flag resets on entry and remains sticky through commands in that
call. Random look takes that call's explicit shell rectangle, geometry and
cached conversion context from `input.look`; it never reuses geometry cached
during program preparation. The secondary inventory in `input.secondary` is
needed only when a layer actually starts. The shared selector returned by
preparation/layer selection is retained in runtime state.

Layer starts enqueue slots but do **not** run the secondary pass or write its
displayed frame pairs here. Targets change, but velocities, output angles and
rendered eye closures do not advance here. Tests join this result to the
existing tracked-refresh and secondary-step APIs in their native order.
Inputs are not mutated, including on failure; already consumed caller-owned raw
random samples cannot be rolled back. Queue structure and cursor boundaries
are validated before dispatch, including unsupported effects after a frame.

Installed tests execute original CAT 210 frames 0..20 and CAT 146 frames
10564..10596 incrementally, verifying every ID, cursor, counter and completion
boundary without a research RNG. Synthetic tests cover interleaved commands,
delayed layer emission, current-call look geometry, shared channels,
command-only tails, signed counter wrap, exact queue limits, subview storage
and failure isolation. Block regressions additionally cover nested suspension,
exact draw ordering, skipped random frames versus operands, retained else
results, signed counts, depth limits and both sides of the instruction budget.
Both primary entry points own an unsigned `state.cueMask`, corresponding
to actor `+0x3068`. Each invocation clears it once before command dispatch,
including command-only/exhausted calls. `cueCode1` resolves its operand through
the existing raw runtime reader and ORs `1 << code`, preserving x86's low-five-bit
shift count even for negative or large signed operands. Repeated cues do not
toggle bits. The mask survives child calls/returns and intermediate alignment
frames consumed within the same invocation; skipped commands do not set bits
or evaluate random cue operands. Ordered `cue` events retain the raw code,
resulting unsigned mask and queue offset. This native contract is separate from
the research trace runner's bounded 0..31 cue-code validation.

Native landmarks pin cursor advancement, frame assignment, counter increment
and exhaustion, plus block entry at `0x482d72`, else at `0x482c5c`, chance at
`0x482b91`, closing at `0x4838ab`, nested skipping at `0x481d30` and no-draw
operand skipping at `0x48d680`.

**Not the full native scheduler.** This phase does not implement talking
completion tokens, recall/store calls, pending glue, tracked
refresh, swing, secondary stepping, Fudger updates, geometry feedback or the
pet wrapper's shell-tick gate. `complete` is a queue-boundary fact, not the
complete native script result bitmask. Calls must eventually be driven by that
runtime ordering, not one invocation per browser-rendered frame. Unsupported
idle branches are still rejected, and the playroom remains unchanged.
Ordinary `playAction2` performs verified lookahead and prepares all repeated
actions before child execution; it does not substitute a simple frame jump for
stored-action preparation and its boundary commands.

#### Native primary child queues

Ordinary `playAction2` is supported by `stepNativePrimaryCommands` with explicit
managed-call state:

```js
runtime.callStack = []; // Only when beginning at the root queue.
runtime.actionState = {
  ...actionState,
  callDepth: 0,
  queueCapacity: allocatedPrimaryQueueCount,
  transitionSuppressed,
};
```

`queueCapacity` represents actor+`0x2d50`, including the root queue. Native
constructor modes allocate different counts; no capacity is inferred.
The adapter accepts 1..6 allocated queues, permitting at most five child levels.
`callDepth` must equal `callStack.length`. Resumed states retain the returned
stack instead of replacing it with an empty one. Existing boundary-only callers
without a managed stack may still supply contextual depth; they do not perform
automatic parent returns.

Use `input.actionBoundary` for both action-boundary metadata and resolved
preparation inputs: `summary`, `actions` containing `id`, six-word `metadata`
and all `scriptVariants`, and any needed `frameInventory`. The runtime's shared
selector and action state supply preparation state; they are not taken from
stale context copies. No resource or variant is filtered out to make a call run.

Call dispatch preserves the native ordering:

1. Resolve action, then repetition operands using raw runtime randomness.
2. Inspect the following token, resolving a standalone `rand2` if present.
   Ordinary lookahead restores the **cursor, not randomness**. The eventual
   parent frame draws again. This inspection occurs even for zero/negative
   repetitions; those counts do not look up resources or enqueue a child.
3. For a positive count, save the parent's prepared words, resume cursor,
   queued `plannedState` and `currentAction`. Initialize child planning from
   the **live** state and preserve the sprite's transition-suppression flag.
4. Prepare **all** repetitions and their transitions before executing the
   first child command/frame. The combined child queue must fit 4096 words,
   including every injected boundary command. All repetitions consume the
   shared selector immediately in native preparation order.
5. Execute from the new child queue. On exhaustion before another frame,
   restore the saved parent fields and continue dispatch in the same
   invocation. Live state, counters, channels, alignment requests, selector,
   per-invocation user-look flag and previous block results are not restored
   from a parent snapshot.

`callStack` records are oldest-parent-first:
`{words, cursor, plannedState, currentAction}`. Each cursor must resume just
after a `playAction2` operand list. Parent and child structures are validated
before resuming. Global active block records remain in `blockState.stack`;
parent blocks retain their counters while children use deeper native result
slots. Combined nesting is bounded to nine levels. A child attempting an
unmatched block exit into a parent's loop is rejected rather than rewinding
the wrong queue.

`call-lookahead`, `call-enter` and `call-return` events expose control transfers.
Preparation events include repetition and queue depth; their word offsets are
relative to the combined child queue. Return transitions do not themselves
consume a script frame or reset the per-invocation user-look flag.

**Explicit limits:** `doneTalking0`/`doneTalking1` lookahead has additional native
queue effects and remains unsupported, including when produced by `rand2`.
Other sampled lookahead values are discarded normally, even if they resemble
control words; actual random-frame dispatch retains its existing frame-only
restriction. Recall/store call variants, partner interruption, completion
recovery and post-primary updates remain outside this supported path.
In-dispatch alignment is available through the geometry-aware entry point below,
not through the bounded command-only entry point.

Installed tests run both complete original CAT 13 branches with all CAT 1348
variants supplied, no branch filtering and no research RNG. They verify the
same 29 frames through distinct action/call paths, selector consumption,
counter resets and actual parent return. Synthetic tests cover nested
calls/loops, shared else results, all-repeat preparation, discarded lookahead
draws, empty children, current-queue completion and exact capacity/word limits.
These are bounded primary-phase tests, not automatic idle playback.

#### Native action-boundary execution

The incremental executor accepts prepared stored-action queues, including
their `actionStart1`, `startPos`, `alignScripts0` and `actionDone0` commands.
This adds the verified **primary-phase** effects, not the full script/update
pipeline.

Supply an explicit `state.actionState` snapshot:

```js
{
  currentAction, liveState, plannedState, callDepth,
  field1d8, flag3014, field304c, flag3388, flag3389, field32ec,
  alignmentPending,
}
```

The numbered fields retain their native actor offsets rather than assigning
unverified gameplay meanings. Integer fields are signed 32-bit; flags are
booleans. State IDs and call depth must be nonnegative. No flag defaults or
partner absence are inferred. Old body-only callers may omit this snapshot.

`input.actionBoundary` supplies the existing resource `summary`, a distinct
resolved `actions` inventory with each action's six unsigned 16-bit `metadata`
words, and an explicit `partner` snapshot (`null` for known absence, otherwise
`{field1d8}`). Declared start/end states come from the matching summary record.
Partner data is read only on native paths that actually consult the partner.

- **Start:** resolve the action operand using the raw runtime reader, set
  `currentAction`, reset the script-frame counter, set `flag3014` from metadata
  word 0's `0xfffe` sentinel, and apply the non-preserve declared start state.
  Only when `field1d8` is zero does metadata word 3 select 3, 4, partner-dependent
  behavior or zero. Partner values 3/4 swap; value 5 consumes one shifted raw
  parity draw for 3/4. Other metadata/partner values retain the native no-op
  behavior. A partner-dependent start with no partner fails explicitly.
- **Source marker:** `startPos` is a no-op. Source `endPos` still terminates
  preparation rather than becoming a runtime queue word.
- **Alignment:** the current bounded command adapter sets retained
  `alignmentPending` (actor+`0x2d60`); it does not yet execute the consumer.
  Native evidence places that consumer **inside primary frame dispatch**:
  move the old rectangle, assign an intermediate frame, correct heading,
  glue geometry, copy the reference snapshot, then resume dispatch without
  yielding that frame. This is neither timed interpolation nor the separate
  post-Fudger glue pass. Pending-alignment frame results from this bounded
  adapter must not be treated as native emitted-frame parity.
- **Done:** for a nonnegative current action, apply its non-preserve end state.
  At depth zero, clear `field1d8` and inspect the partner. Then set `flag3014`,
  set `field304c` to -2, and **disable yaw aiming** without changing the yaw
  target, output, velocity or rate. Native actor+`0x214` is the yaw controller's
  *bypass* byte, not an enable bit. On the supported completion path,
  `currentAction` becomes -1.
- **Queue exhaustion:** copy `liveState` to `plannedState` on that same call,
  including a final-frame or command-only completion. A declared preserve
  state does not overwrite live state.

When `flag3389` is true and `field32ec` is zero, completion additionally needs
the explicit `actionLimit339c`. Eligible actions below that limit with metadata
word 5 equal to zero check the reference frame before the displayed primary
frame. Supply `referenceFrame3084` and a synchronous boolean
`frameLookup(frameId)` implementing native availability; the second lookup is
skipped if the first fails. An explicit `frameLookup: null` means the native
lookup table is known to be absent, so both checks are bypassed. It is not a
fallback for unknown availability. The resulting validity updates `flag3388`;
disabled gates retain that flag.

**Still rejected:** root completion requiring the partner's virtual `+0xa0`
handler, and repeated valid completion with `flag3388` already set, which enters
native diagnostic/script-reset recovery. These effects are not omitted or
treated as successful completion. Failures do not publish partial local state;
caller-owned random draws and lookup side effects cannot be rolled back.

Tests execute all three original CAT 1348 variants through start, every frame
and the closing alignment/done tail using explicit solo, completion-check-disabled
fixtures. Synthetic tests cover partner reads/draws, preserve states, nested
depth gates, availability ordering, failures and unchanged yaw dynamics.
These tests establish the bounded command phase, not original live actor
initialization or rendered-game parity. Managed child-queue entry/return is
supported separately above. The geometry-aware entry point below also executes
in-dispatch alignment and reference snapshots; the post-primary update pipeline
is still required.

#### Geometry-aware primary dispatch and reference snapshots

`stepNativePrimaryDispatch(state, input, nextRandom)` shares the command/block/call
executor but additionally performs native reference capture and consumes pending
alignment frames without yielding them. Unlike `stepNativePrimaryCommands`, it
requires explicit geometry state and providers; missing data is an error.
The command-only entry point rejects geometry-aware states to prevent accidentally
resuming them without their reference lifecycle.

In addition to the ordinary primary state, supply:

```js
state.geometry = {
  drawRect,                           // Actor rectangle at invocation entry.
  references: { records, resource },   // Current BallState container.
  reference: {
    ballState: referenceBallState,
    references: { records: referenceRecords, resource: referenceResource },
  },
  referenceSaved,                     // Actor byte +0x2d49.
  referenceChanged,                   // Actor byte +0x2d48.
};
input.geometry = {
  cache,                              // Shared NativeFrameBoundsCache.
  computeGeometry,                    // (workingBallState, references) -> {bounds, points}.
  frameHeading,                       // frameId -> resolved signed native heading.
  baseBallCount, defaultGlueBall,
  neckBall,                           // Required when a random-look command executes.
};
```

Resource references are explicit unsigned32 handles: `records` contains the
container's active record handles and `resource` its additional shared handle;
zero means null. `copyNativeBallStateSnapshot(destination, source)` copies all
`0x134` bytes except the destination's preserved `+0xe4` container identity, and
independently copies the reference array and shared handle. It does **not** deep
copy resources. Geometry providers receive the correct current/reference
container even when snapshot ownership identities differ. Resource resolution,
lifetime and invalidation remain caller-owned: these logical snapshots do not
emulate native allocation capacity, intrusive reference lists or destruction.
Providers must not invent missing resources, and changes outside the native
cache key still require explicit cache invalidation.

At entry, an unset `referenceSaved` captures the current state, records whether
the native `0xe4` key differs, sets the saved flag, and increments current
BallState `+4` with signed32 wrapping **after** copying. An already saved reference
skips this capture/increment. Both paths then clear the saved flag for this call.
The native draw path also reads this same serial for
[whisker twitch](rendering.md#native-whisker-twitch-with-explicit-draw-inputs); rendering
does not maintain a separate animation-frame or wall-clock counter.

For each frame reached while alignment is pending, dispatch:

1. Clears the request and moves the old current/reference rectangle.
2. Assigns the intermediate frame and resolves new then reference headings.
   Their difference is signed32 subtraction, **not** a normalized angle.
   Native `9999` means absent heading and suppresses correction; unresolved
   `9998`, missing and asynchronous results fail explicitly.
3. Only outside the strict `[-6,6]` threshold, adds the difference to body yaw
   and normalizes it. Sticky same-invocation user look retargets head yaw even
   after a later forward-look command. Controller output/velocity are not eased
   or synchronized here.
4. Glues the explicit default base ball, captures the updated reference without
   incrementing `+4`, sets the saved flag, and resumes the same dispatcher loop.

`alignment-frame` events expose intermediate IDs and heading corrections;
`frameId` and ordinary `frame` events describe only the eventual yielded frame.
Exhaustion after an intermediate frame returns `frameId: null`. Requests survive
child returns, so one invocation can consume multiple sibling/parent frames.
The instruction budget covers these frames, and the script counter advances
only once per invocation (with action-start resets retained).
At the primary exit, including command-only exhaustion, geometry-aware dispatch
copies `actionState.field304c` into BallState `+0xa0`, as at `0x484a93`. This
selector must reach subsequent normal movement; it is not inferred from the
separate local post-primary glue request.

Completion checks use the updated reference frame rather than a stale boundary
input. Random look draws its samples before querying current Cartesian geometry;
screen conversion uses the actor rectangle captured at entry, not the local
rectangle moved by alignment. The returned `geometry.drawRect` is that working
rectangle, **not a committed actor position**. The caller must still perform the
post-primary geometry/update/commit phases and provide the actual actor rectangle
at the next invocation.

Installed CAT 13 tests exercise both callback branches through both entry points
with explicit bounded geometry fixtures, then verify that a subsequent action
consumes frame 8810 for pending alignment and first yields 8811. This validates
resource/control-flow integration, not original actor initialization or rendered
idle playback. The playroom remains on its prototype loop.

#### Native Fudger advancement and actor outputs

`stepNativeFudger(channel, inputValue, work?)` in `web/motion.js` implements
the actor caller gate plus the reconstructed modes of `InternalUpdate`
(`0x46a4a0`). It returns `{state, value, updated}` without mutating its input.
The authoritative pose input replaces the channel's stale output before stepping.
Supply signed `fudgeMode`, `value`, `previousValue`, `min`, `max`, a string `mode`
and an explicit boolean `forceTarget`. Mode-specific fields are required only
when their branch executes:

| Mode | Additional state | Behavior |
| --- | --- | --- |
| `idle` (0) | None | Without force, seeds output but skips history refresh and clamps. |
| `suspended` (1) | None | Refreshes history and applies outer clamps without normalization. |
| `aim` (2) | `aimEnabled`; when enabled, `target`, `velocity`, `rate`, `acceleration`, `damping`, `braking` | Reuses the shared aim solver, normalizes angular output and clears velocity at inclusive limits. |
| `drift` (3) | Signed `drift` | Adds with signed32 wrapping, then normalizes angular output. |
| `align` (4) | `alignment: {steps, elapsed, accumulated, increment}` | Adds the difference of truncated cumulative totals; increments the signed elapsed counter and selects idle upon completion. |
| `coast` (5) | Finite `velocity`, signed `coastDeceleration` and `drift` | Rounds input plus velocity half away from zero, normalizes, changes velocity, then adds drift without another normalization. |
| `swing` (6), `swing-alt` (7) | Signed `target`; `swing: {previousTarget, velocity, length, damping}` | Converts the input angle to radians, accounts for target displacement, integrates gravity/damping, rounds half away from zero, then applies outer limits without angular normalization. |

- A forced target takes priority over every mode, including disabled aim and
  unreconstructed modes. It clears only `forceTarget`, assigns the signed target,
  and applies outer limits without normalization or velocity reset.
- Outer limits apply minimum then maximum, even for inverted bounds, without
  clearing velocity. Disabled aim bypasses the inner inclusive limits.
- For aim, drift, alignment and coasting, FudgeModes 1/2 normalize angular output,
  but only mode 1 uses native
  `MinDiffAngle`; mode 2 uses signed linear subtraction. The native difference
  preserves positive half-turn ties and is not a general modulo for arbitrary
  unnormalized ascending targets.
- Coasting retains residual velocity when it changes mode. Positive-to-zero
  finishes; negative-to-zero does not finish until a subsequent sign change.
- The aim solver preserves the original **10,000-iteration** braking-estimate
  cap (`0x469eff`), rather than estimating an unlimited stopping distance.
  An optional synchronous work callback can impose a stricter external budget;
  its errors propagate without publishing partial state.
- Malformed state and unsupported integer conversions fail
  explicitly. Pending alignment uses the separate initializer described below. Floating arithmetic uses
  JavaScript binary64; these bounded fixtures do not certify every native x87
  rounding boundary.

`setNativeFudgerSwing(channel, target, alternate, length, damping)` reconstructs
`0x469da0`. It stores the raw signed target without angle normalization, floors
the controller length at 5 and damping at 0.001, and selects mode 6 or 7.
Continuing the same mode preserves the separate angular `swing.velocity` and
saves the old target as `previousTarget`. Changing modes instead zeros that
velocity and sets both targets to the new value. Existing pose output and aim/
coasting velocity are untouched.

Both modes dispatch to `0x46a370`. Although the caller passes a different flag,
the reconstructed handler does not read it; the mode difference still matters
to setter reinitialization. Let `delta` be signed32 `target - previousTarget`,
`angle = inputValue * (2*pi/256)`, and `length` the configured length.
For nonzero delta, replace angle with
`atan2(sin(angle)*length + delta, cos(angle)*length)`. Then:

```text
acceleration = -sin(angle) * (10/length) - damping * angularVelocity
outputAngle = angle + angularVelocity + 0.5*acceleration
angularVelocity += acceleration
output = roundHalfAway(outputAngle * (256/(2*pi)))
```

The outer min/max clamp does not clear angular momentum. Stepping does not
advance `previousTarget`; the next setter does. These binary64/transcendental
fixtures reconstruct the equations and integer outputs, not all x87 edge cases.

`stepNativeFudgers(state, input, work?)` in `web/texture-body.js` wires this
stepper into actor `UpdateFudgers` (`0x485960..0x485e13`), returning
`{state, events}`. Supply the current `ballState`, exactly 59 `channels`, and
`input: {field2d5c, scales: {balls, points}, groupDefinitions, headBalls}`.
The two scales are explicit resolved breed defaults, not guessed initial values.

The native channel order is preserved:

- Always: `0,1,2,17,18`. Channels 17/18 subtract the breed ball/point default
  before stepping and add it back afterward.
- When `field2d5c === 2`: `39,40,41` write the special pose packet.
- When `field2d5c` is 0 or 2: `14,15,16`.
- Only when it is 0: `3,4,5,9,8,7,6,10,11,31,58,19,20`, then group
  channels `43..57`. Channel 58 feeds its own output back, without a BallState
  write. X/Y translation channels 12/13 are **not** stepped by this routine.

The normal branch also requires `state.groups: {state, geometry}` using the
existing depth-order/group-cache contracts. A group's activity equal to its
target, or exactly -1, skips the channel before even seeding its output or
consuming a forced target. Otherwise its output goes through
`setNativeAddedGroupGeometry` with `force: false`, retaining original-offset
scaling, activity, active-prefix and pending-order-reset behavior.
`fudger.updated` records an internal controller update;
`group-fudger.updated` records an applied group setter. Explicit
`group-fudger-skipped` events distinguish equality from locks.

Returned group snapshots must feed the caller's geometry provider. This adapter
does not generate Cartesian points, reset the pending draw order, advance script
counters or commit an actor rectangle. Renderer regressions connect primary
target commands to real controller outputs and then glued geometry. Installed
CAT 13 regressions run both callback branches through the controller and geometry
stages using explicit idle-channel fixtures and fixed geometry, not inferred
original actor initialization. This controller adapter does not itself run
tracked refresh, swing, secondary scheduling or later scene/commit stages; see
the shared primary-update orchestration below for its supported pipeline.

#### Post-Fudger heading cache and geometry

`stepNativePostFudgerGeometry(state, {geometry, glueBall})` implements the stage
**after** native `UpdateFudgers`, from `0x48516d` through `0x485230`. Supply the
updated BallState/channel inventory and reference/working-rectangle state, plus
the same geometry provider contract used by primary dispatch. `glueBall` is the
explicit signed local post-primary selector, not `alignmentPending` and not the
default glue ball. This adapter does not run tracked-target refresh, swing,
secondary updates or Fudger advancement on the caller's behalf.

- It resolves the current frame heading and writes
  `geometry.bodyAlignment = normalize(bodyYaw - heading + 64)`, with signed32
  wrapping. The single-heading lookup maps native `9999` to zero, unlike
  heading-difference lookup, where either absent heading suppresses correction.
- This look-conversion cache is captured **before** optional glue correction.
  It is deliberately not recomputed from the corrected body yaw.
- A local selector in `[0, baseBallCount)` resolves the current/reference heading
  difference, applies the same strict six-unit correction and sticky user-look
  retargeting used by in-dispatch alignment, then glues that ball.
- Negative or out-of-range local selectors run normal movement; they do not
  fall back to the default ball. Normal movement can still delegate to glue
  through BallState `+0xa0`, **without** the local heading-correction branch.
- It retains reference frame, resource handles, saved/change flags, pending
  primary alignment and counters. Geometry queries may update the reference's
  cached bounds, but this phase does not capture another reference snapshot.
- `alignment-cache` followed by `post-primary-glue` or `post-primary-move`
  events expose the selected path. Returned state and changed arrays are
  independent of inputs; caller-owned cache/provider effects are not rolled back.

Once `geometry.bodyAlignment` exists, subsequent geometry-aware primary random
look uses that retained native cache rather than a stale
`input.look.context.bodyAlignment`. Before this stage has run, the earlier
explicit conversion-context contract remains available. Installed CAT 13 tests
join primary dispatch through `stepNativeFudgers` to this stage using explicit
idle-channel states and fixed geometry fixtures; they do not claim to run the
complete post-primary scheduler or original actor initialization.

#### Post-geometry positional alignment and screen translation

`stepNativePostGeometryMotion(state, work?)` in `web/texture-body.js` implements
`0x485235..0x4852c3`: the pending positional motion, followed by screen-offset
channels. It consumes the current working `geometry.drawRect`, the 59-channel
inventory and an explicit `positionalAlignment` snapshot, returning `{state, events}`.
This is a separate stage after `stepNativePostFudgerGeometry`, not part of its
heading correction or the earlier actor controller pass.

An inactive request needs only `{active: false}`; its other fields are not read.
An active request supplies:

```js
positionalAlignment: {
  active: true,                 // actor +0x2dc4
  steps: 4, elapsed: 0,         // +0x2de8 / +0x2de4, signed counters
  accumulated: [0, 0],         // +0x2ddc / +0x2de0, float32 X/Y
  increment: [.75, -.75],      // +0x2dd4 / +0x2dd8, float32 X/Y
}
```

For each axis, `ProcessAlignRequest` (`0x4816f0`) truncates the previous stored
total, adds the increment, and stores the new total as float32 **without popping
the live sum**. Movement is `trunc(liveSum - trunc(previousTotal))`, not a
difference of two truncated totals and not a calculation from the newly rounded
float32 value. For example, an accumulated value of 16777216 with increment 1
still moves by 1 even though its saved float32 total remains 16777216.
Direction-reversal regressions also distinguish subtraction-before-truncation
from the channel-alignment algorithm.

The signed elapsed counter increments after movement; the active flag clears
when it reaches the signed step count. There is no early completion gate.
Inputs must contain actual finite float32 values; the adapter does not silently
round arbitrary caller state. It rejects sums needing more than binary64
precision, unsupported integer conversions and accumulator overflow rather
than approximating extended-precision behavior. Prediction and initialization
of these requests remain unimplemented; this stage only advances supplied state.

Channel **13 (Y) runs before 12 (X)**. Both are seeded with zero every call and
reuse `stepNativeFudger`, including idle history/clamp bypass and forced-target
priority. Their outputs translate both edges of each axis with signed32
wrapping. Controller velocity persists, but previous screen-offset output is
not fed back as the next input. `positional-alignment` events precede the two
`translation-fudger` events. Failures do not publish partial state.

Only changed controller/request state and the working rectangle are replaced.
BallState, reference snapshots, body-alignment cache, script counters and group
state are not advanced or recaptured. Renderer tests connect primary targets,
actor outputs, glued geometry, an active positional request and both translation
channels. Installed CAT 13 branches also traverse this stage, with an explicit
inactive request and idle translation fixtures.

#### Old hold-point capture and pet scene constraints

`stepNativeSceneConstraints(state, input)` in `web/texture-body.js` captures
the pre-publication hold point and reconstructs the verified pet constraint
path (`0x4852c3..0x4852f0`, with `0x485e20..0x486180`).
Supply `state.actionState.field32ec`, the current working `geometry.drawRect`
and the **actual, still-uncommitted actor rectangle** separately:

```js
const constrained = stepNativeSceneConstraints(state, {
  actorDrawRect,
  scene: {
    bounds: gameBounds,
    groundEligible,
    forceFootChecks,
    frameFlags,
    groundY,
    ballPoint,
  },
});
```

`state.previousHoldPoint` corresponds to actor `+0x1d0/+0x1d4`. The verified
cat/dog vtables inherit `GetHoldPoint` at `0x48d490`: add the actual rectangle's
opposite edges with signed32 wrapping, then halve with truncation toward zero.
The hold point is saved **before** checking `field32ec`. A nonzero value skips
constraint work without reading the scene snapshot. It does not skip hold-point
capture. Other sprite subclasses' overridden getters are outside this pet adapter.

For an enabled constraint pass, `scene: null` explicitly represents an absent
owner or a failed native `Host`-to-`Area` type check. An area snapshot requires signed game
boundary edges (`+0x2ac..+0x2b8`) and the resolved boolean virtual `+0x5c`
ground-eligibility result. These are caller-supplied native observations, not
guessed room dimensions or policy. The verified pet virtual `+8/+0xc` gates
both return true.

- If ground-eligible, sample `groundY({x,y})` at the signed midpoint of the
  **working** rectangle. Only `working.top < sampledHeight` enters foot checks.
- That branch needs the resolved virtual `+0x60` boolean `forceFootChecks`
  and the current frame resource's unsigned 16-bit flags at record `+0xc`.
  A signed distance of **less than 5**, not at most 5, from either horizontal
  overlap boundary also forces foot checks.
- Visit native key slots `6,7,8,9` with masks `8,16,32,64`, in that order.
  A set mask skips its point/height queries unless checks are forced.
  `ballPoint(key, actorDrawRect)` must resolve the species key and return a
  signed `{x,y}` screen point for the current pose using the **actual actor
  rectangle**, not the working rectangle. The provider owns the required
  resource/geometry resolution; this adapter does not invent foot positions.
- For each sampled foot, compute signed32 `groundY(point) - point.y`.
  Translate top and bottom by the greatest positive result; never move upward
  for a negative result.
- Then recover boundary overlap in order: left, top, right, bottom. For example,
  only `rect.right < bounds.left` triggers left-edge recovery. Partial overlap
  and exact contact are retained. This is **not** a clamp keeping the entire
  rectangle inside the room. Each later check sees earlier corrections.

The result is `{state, events}` with `hold-point`, optional
`scene-constraints-skipped`, `ground-sample`, `ground-foot-skipped`,
`ground-correction` and `scene-edge` observations. Providers must return signed
values synchronously; missing samples, promises and provider errors fail
explicitly. Inputs are not mutated and no partial result is published on error;
caller-owned provider side effects are not rolled back.

The returned state changes only the saved hold point and working rectangle.
It neither runs scene contact effects nor publishes the actor position.
In particular, a no-area return skips only this constraint routine: native
contact dispatch still follows when `field32ec` is zero. Renderer tests connect
this stage to primary commands, controllers, glue and positional translation;
both installed CAT 13 branches also traverse it with explicit bounded area
fixtures and ground correction disabled.

#### Native cue-to-contact dispatch

`dispatchNativeSceneContacts(state, input)` in `web/texture-body.js` implements
the caller's `field32ec` gate and `CheckForFootstepCues`
(`0x4861d0..0x4863c6`). It must run after constraints and before publication.
A nonzero `state.actionState.field32ec` bypasses the entire dispatch without
reading cue or provider inputs. Otherwise supply the unsigned `state.cueMask`
and the resolved boolean `input.contactPredicate64` from the pet's virtual
`+0x64` getter. The getter result is inverted once and retained as the fourth
native scene-call argument; a false predicate does **not** suppress dispatch.

| Cues | Native key | Contact kind |
| --- | --- | --- |
| 19 or 23 | 6 | 0 if 19 is set, otherwise 1 |
| 20 or 24 | 7 | 0 if 20 is set, otherwise 1 |
| 21 or 25 | 8 | 0 if 21 is set, otherwise 1 |
| 22 or 26 | 9 | 0 if 22 is set, otherwise 1 |
| 27 | None | 2 |

Pairs run in table order. Both bits set still produce one contact, with the
first cue taking precedence. For each selected foot, the synchronous
`input.ballPoint(key, actorDrawRect)` resolves the current-pose screen point
using `input.actorDrawRect`, the actual actor rectangle. The next foot is not
sampled until the previous contact has been delivered. Cue 27 instead uses
the freshly computed actual rectangle's signed midpoint X and bottom Y,
not the saved previous hold point or the corrected working rectangle.

An emitted contact requires `input.species` to be `"cat"` or `"dog"` and an
explicit synchronous `input.emitContact` sink. The verified species getters
return bytes 0 and 1 respectively; they take no arguments. The value pushed
before the getter call is the contact kind, still waiting on the stack for
the scene call, not a getter parameter. Each sink call receives:

```js
{
  kind: "scene-contact",
  key: 6,                 // null for cue 27
  point: {x, y},
  species: 0,             // cat 0, dog 1
  contactKind: 0,         // native third argument: 0, 1 or 2
  flag: false,            // native fourth argument: !contactPredicate64
}
```

These preserve the four arguments to scene virtual `+0x10c`: point, species
byte, contact kind and inverted predicate. No sound names or further semantics
are guessed for that final flag. The sink must return `undefined`; missing
sinks, asynchronous results and errors fail explicitly rather than pretending
an effect ran. Event points are copied separately for the sink and returned
trace.

The function returns `{state, events}` without changing actor state or clearing
cue bits. A call with no matching cues still requires the predicate observation,
but does not require unused species, geometry or sink inputs. There is no area
eligibility gate here: the preceding constraint routine returning `no-area`
does not suppress contacts. On failure, already-delivered external effects
cannot be rolled back; do not retry the whole dispatch as though it were atomic.

Installed CAT 15 variant 0 runs through native primary cue handling and a
recording contact sink: cue 19 reaches key 6 on frame **2815**, and cue 20 reaches
key 7 on **2818**, with no repeated contacts on intervening frames or exhaustion.
The fixture supplies explicit screen points; it does not establish original
actor initialization or native scene effects. Both CAT 13 branches traverse
the no-cue dispatch path. CAT 15 additionally feeds the DownloadArea request
consumer below using an explicit synthetic surface grid and sound-base table.
Actual world/audio effects and playroom integration remain outside these
adapters; no fallback effects are substituted.

#### Native DownloadArea contact requests

RTTI resolves the `DownloadArea` and `TransitionArea` vtable `+0x10c` slot to
`0x4b0530`. The base `Area`, transitory, screensaver, fullscreen and crib
implementations instead share a verified `ret 16` no-op. Do not apply the
DownloadArea implementation to an arbitrary area.

`sampleNativeAreaSurface(point, input)` in
[`web/texture-body.js`](../web/texture-body.js) reproduces the DownloadArea
`+0xb4` sampler at `0x4afc60`. Its explicit snapshot is:

```js
{
  bounds: { left, top, right, bottom }, // signed game bounds, nonempty
  width,                              // positive grid row width
  cellSize,                           // positive signed divisor
  values,                             // Uint8Array surface cells
}
```

It clamps the signed point to game bounds, subtracts one on the right/bottom
edges, and divides **absolute screen coordinates** with truncation toward
zero. Row multiplication and index addition wrap signed32. It reads an
unsigned byte, never substitutes a material for a missing cell, and does not
modify the original contact point.

`consumeNativeDownloadAreaContact(contact, input, nextRandom)` consumes the
numeric species, contact kind, boolean flag and signed point emitted by
`dispatchNativeSceneContacts`. Supply `input.surface` as above, an explicit
`input.soundBases` array (native area `+0xc2c`, indexed by surface), and
synchronous `emitSound` / `emitFootSprite` request sinks. It returns
`{surface, events}` and performs these operations in order:

1. Sample the surface.
2. Consume exactly one native raw random sample and calculate
   `(raw >> 2) % 10`.
3. Request sound ID
   `10 * soundBase + 40 * (3 * species + contactKind) + variation`,
   with signed32 wrapping. The request is
   `{kind: "scene-sound", surface, id, parameters: [0, 100, 0, 0]}`.
   These parameters preserve the four explicit trailing arguments to native
   virtual `+0x12c`; the hidden return destination is not modeled.
4. Unless kind is 2 or the contact flag is true, request a `Sprite_Foot`
   on surfaces **1/D1, 2/G1, 5/C1, 11/S1, 12/W1**. Other surfaces have no
   foot-sprite request. The payload is
   `{kind: "scene-foot-sprite", surface, code, point, idStart: 4000,
   insertionIndex: -1}`. The point is the **original unclamped contact point**.

The flag therefore suppresses the foot sprite, **not the sound request**.
The `4000` argument starts native unique-ID search (`0x4ac930`); it is neither
a lifetime nor a resource ID. Allocation, ID assignment, initialization
(`0x4e8220`) and insertion into the owning area remain the sprite sink's
responsibility, not claimed implementations of this adapter. Sound-library
resolution and playback likewise remain outside the request boundary.

Sinks must return `undefined` synchronously. Inputs and returned events do not
share mutable point/parameter storage with sink requests. Unused sprite sinks
are not required. Missing sound bases, grid cells or required sinks fail
explicitly. Random consumption and delivered requests cannot be rolled back;
a later failure must not trigger a retry of the entire contact.

Browser tests cover edge sampling, species/kind sound groups, signed wrapping,
surface codes, effect gates, ordering and failure propagation. The installed
CAT 15 fixture verifies exactly two sound/foot request pairs and two random
draws, not actual installed scene-map initialization, playback or live sprite lifecycles.

#### Installed foot-sprite resources and rasterization

`AssetStore.foot_sprite(code)` and `decode_foot_sprite(data)` in
[`petz/assets.py`](../petz/assets.py) read the five native `SPR/FOOT_*` resources
from the installed `Resource/Petz 5 Rez.dll`, without loading or executing it.
`GET /api/foot-sprites/{code}` exposes only `C1`, `D1`, `G1`, `S1` and `W1`;
query parameters and unsupported codes fail explicitly.

The native initializer at `0x4e8220` loads
`\Art\Sprites\Foot\Foot_%s.spr` and selects `FootA`. The supported parser slice
is one `FootA` sequence, flags 8, 1..256 indexed-format frames, and at most
1,048,576 decoded pixels in total. It validates the relative sequence offset,
24-byte frame records, contiguous compressed/uncompressed frame offsets,
payload sizes, row-bounded runs and complete frame coverage. Unsupported
formats, truncated data and trailing bytes are rejected, not approximated.

Responses contain `code`, `resource`, `sequence`, `flags` and `frames`. Each
frame has signed `left`/`top`, unsigned `width`/`height`, and top-down `indices`.
A transparent run produces `null`; a literal palette index **zero stays opaque**.
The low seven run-length bits represent 1..127, or 128 when zero; the high bit
selects transparency. Only indexed frame format 1 is implemented.

`rasterNativeFootSprite(frame, palette)` in
[`web/texture-body.js`](../web/texture-body.js) converts those indices into
`{width, height, data}`, with RGBA bytes ready for `ImageData`. It reuses the
native surface RGB validator and requires an explicit 256-entry scene palette.
It does not invent a palette from a breed, remap transparent cells to color zero,
flip the decoded rows, or mutate its input.

All **22 installed frames** have resource/pixel hash regressions and browser
raster checks. CAT 15's contact fixture preloads the real `G1` resource and
rasterizes its first frame for each foot request with a synthetic test palette.
This verifies original pixels through the request boundary, not native palette
initialization, frame timing or live sprite creation. The fixture also runs the
shared rectangle/hold-point operations below to verify the initial geometry.
World registration and live playback remain unresolved; the playroom loop stays
unchanged.

#### Native actor rectangle publication and hold-point movement

`setNativeActorDrawRect(state, drawRect, input)` and
`setNativeActorHoldPoint(state, point, input)` in
[`web/texture-body.js`](../web/texture-body.js) reproduce the shared CatSprite,
DogSprite and Sprite_Foot setters at `0x4a8040` and `0x4a80a0`, including the
common `+0x4c` invalidation and `+0x208` bounds hooks. Their actual actor snapshot
is separate from `state.geometry.drawRect`, the still-distinct working rectangle:

```js
state.actorGeometry = {
  drawRect: { left, top, right, bottom },
  auxiliaryRect: { left, top, right, bottom }, // native +0x3bb0
  field137, field13c, field3665, field3bcc,     // explicit booleans
  dirtyRegions,                              // signed rectangles, needed for sprite owners
};
```

Both setters mark `field3bcc`, clear the auxiliary rectangle, publish the new
actual coordinates and then invalidate. Hold-point movement translates by the
requested point minus the signed, wrapped, truncated old midpoint. It returns
`{state, events, point}` with the **actual midpoint after both hooks**, not a copy
of the requested target. Bounds correction and odd negative rectangles can make
the result differ from the request. Rectangle publication returns `{state, events}`.
Neither setter changes the working rectangle, pose, saved previous hold point,
reference snapshots or source state.

`input.owner` must explicitly resolve the owner/casts:

- `null`, `{kind: "area"}` or `{kind: "host"}` (neither relevant cast succeeds):
  invalidation sets local `field137` and `field13c`.
- `{kind: "sprite", emitInvalidation}` means the Host-to-AlpoSprite cast succeeds.
  If `field13c` is set, the synchronous sink first receives
  `{kind: "owner-invalidation", slot: 0x48, force: true, rect}` using the newly
  published rectangle. It then always receives
  `{kind: "owner-invalidation", slot: 0x44, force: true, regions}`, including an
  empty region collection. The child's dirty flags remain unchanged. Actor
  field `+0x160` is a **collection of dirty rectangles**, not one rectangle
  (distinct from virtual slot `+0x160`, which reads `field3665`).

The parent sink must apply or explicitly record these effects, return
`undefined` synchronously, and handle parent propagation/region merging.
There is no no-op fallback. Delivered payloads do not alias source state or
returned events. Failures propagate; earlier external notifications cannot be
rolled back or safely replayed as a batch.

The bounds hook runs only when `field3665` is true and the owner is an Area.
Supply `input.scene = null` for no current global scene, or
`{matchesActor, bounds}` with the resolved identity comparison against the
sprite returned by `0x4e0950` (global `0x66ab54`). Absent scenes and identity
matches use `input.gameBounds`; otherwise the hook uses the scene's virtual
`+0xf0` rectangle. Only the selected rectangle is required.

Correction translates **right, bottom, left, top**, once each, with signed32
wrapping. Oversized rectangles are not resized or repeatedly clamped. A
correction triggers a second invalidation, without recursively invoking the
bounds hook. Virtual `+0x228` falls back to the actual rectangle when the
auxiliary cache is zero; its pre-correction snapshot is translated by the
**difference of truncated midpoints**, not the edge correction. These can
differ across zero or overflow. An all-zero snapshot stays the empty sentinel.

Both installed CAT 13 geometry fixtures publish after constraints and
contacts, carrying the actual rectangle into the next tick's hold-point capture.
CAT 15 sizes each fixture foot sprite from the real `G1` first-frame rectangle,
then places its hold point at the contact coordinate. The native Sprite_Foot
constructor explicitly clears `field3665`; this is not inferred from the asset.
Actor identity, world insertion, native palette selection and animation timing
are still separate integration requirements.

**Publication remains an explicit pipeline stage.** Native `0x485246` calls
`ProcessAlignRequest`, not the actor's rectangle setter. Positional request
motion and X/Y channel offsets precede saving the old hold point, optional
scene constraints/contact effects (`+0xe4`/`+0xf0`, gated by actor `+0x32ec`),
and the actual `+0x2c` setter at `0x48530a`. That setter invalidates render data
and invokes scene hooks; it is not just a field assignment. Queue-completion
alignment-tail rebuilding and deferred alignment initialization follow the
setter. The common setter is implemented with explicit owner/scene snapshots.
Completion-tail rebuilding and channel-only deferred initialization are
implemented below. Live sound/foot-sprite lifecycles, scene-provider integration,
unrestricted positional prediction and throwing remain unfinished; they are not silently
substituted by assigning the working rectangle to a live actor.

#### Post-publication completion and channel alignment

`stepNativePostPublicationTail(state, nextRandom, input)` runs after actual rectangle
publication in both CAT 13 geometry fixtures. It requires the actual
`actorGeometry`, a prepared queue/cursor and the current primary invocation's
explicit `deferredAlignment` boolean. It returns `{state, events}`:

- An exhausted current queue becomes `[0x40000003]` (`alignScripts0`), cursor
  zero. The marker is **not executed immediately**. Native BuildScript
  (`0x481340` / `0x481020`) compacts unread words via `0x48d730`, then appends
  through, but excluding, `endPos`. At completion there are no unread words.
  Parent call stacks, block metadata, selectors, counters, cues and geometry
  remain intact. The preceding primary result's `complete` is historical;
  the rebuilt state itself is no longer exhausted.
- `alignFudgeBallToPtSetup2` selects channels using the existing native selector
  mapping and stores unnormalized `alignment.target` / `alignment.pending`.
  It sets `positionalAlignment.key = -12` and `setupPending = true`, without
  changing active channel modes or positional motion.
- `alignBallToPtSetup3` evaluates key, X and Y with the runtime operand reader,
  stores `positionalAlignment.key` / `target: {x, y}` and sets `setupPending`.
  Unlike channel setup, it **clears** any earlier deferred go in the same
  invocation. Neither setup cancels already active positional motion.
- `alignBallToPtGo0` consumes a true `setupPending` and sets the invocation-local
  `deferredAlignment`. A later channel setup does not cancel that flag.
  `alignBallToPtStop0` is a dispatch no-op and a scan boundary, **not** a command
  that stops active positional motion. Go requires an explicit setup flag;
  setup requires an explicit positional snapshot with an `active` boolean.
- Deferred initialization scans the remaining **current/rebuilt** queue without
  advancing its cursor. It counts frames lexically, stopping at Stop,
  `actionDone0` or `actionStart1`. It does not execute loops, callbacks or child
  actions. Random frame tokens consume raw random samples; random operands of
  skipped commands do not. The supported prepared queues restrict random frame
  bounds to literal frame IDs, not dynamically generated control instructions.
- With a positive count, all 59 explicit channel snapshots are visited.
  Each needs an explicit `alignment.pending` boolean; inactive requests do not
  inspect unused mode/value/target/step operands. Pending channels use
  `initializeNativeFudgerAlignment`: reset elapsed and double accumulation,
  clear pending, enter `"align"` and divide the native difference by the count.
  Modes 0/2 use signed **current minus pending target**; mode 1 uses the native
  single-subtraction minimum-angle helper; other modes use zero. Force flags,
  velocity, history and limits are preserved. Active zero-step initialization
  fails explicitly rather than producing a nonfinite increment.
- A zero-frame scan leaves requests pending. Successful tail processing clears
  the deferred flag so a repeated tail call cannot repeat the scan or draws.
  Scan events expose the count/cursor; initialization events list changed
  channels. Input snapshots are not mutated. Random-source errors propagate;
  consumed random samples cannot be rolled back or safely replayed.

`setNativeFudgerAlignmentTargets` and `initializeNativeFudgerAlignment` live in
`web/motion.js`, separate from the research `YawMotion` class. Native initializer
`0x4817a0` restores the cursor, initializes controllers, then returns for key
`-12`. Other keys enter the bounded clone/predict/restore path below. The third
argument is needed only when positive-count positional prediction is reached.

##### Bounded positional prediction

`stepNativePrimaryUpdate(state, input, nextRandom)` composes the existing
geometry-aware primary dispatcher, tracked-look refresh, swing target setup,
secondary frames, Fudgers, post-Fudger geometry, positional/XY
motion, scene constraints, contacts, rectangle publication and completion tail.
Each call starts its working rectangle from the **actual** actor rectangle,
matching native `0x4826c0`. Its explicit input is:

```js
{
  geometry,            // Existing primary Cartesian/cache context.
  actionBoundary,      // Existing resolved action inventory when reached.
  resolveCallback,     // Existing primary callback provider when reached.
  look,                // Script-look inputs and resolved tracked conversion context when reached.
  swing,               // {verticalDivisor}: resolved resource +0x9a1c when a swing target exists.
  secondary,           // Resolved secondary actions/frame inventory for starts or restarts.
  fudgers,             // Existing controller update inputs.
  glueBall,            // Signed local post-primary glue selector.
  sceneConstraints,    // Existing scene constraints input, without actorDrawRect.
  contacts,            // Existing contact input, without actorDrawRect.
  publication,         // Existing actual-rectangle setter input.
  work,                // Optional controller work callback.
}
```

`state.look` may be null for an explicitly absent look subsystem, or existing
look metadata with an explicit `tracked` snapshot/null. A tracked target supplies
its resolved hold point and, for head tracking, draw bottom. Refresh uses the
current Cartesian neck ball, actual rectangle, earlier cached alignment, current
distance divisor and channel-3 limits; it does not accept stale caller geometry
or recompute alignment from the upcoming eased pose. Existing conversion bounds
apply. `tracked-look` events distinguish `"none"`, `"eyes"` and `"head"` refreshes.
The no-target branch retains targets and gaze mode without sampling geometry.

`state.swing` is explicitly null, or a snapshot with a `target` that is null or
contains `{holdPoint:{x,y}}`. An active target also requires
`alternateX`, `alternateY`, `growLength`, signed `length` and finite `damping`.
`stepNativeSwing(state, input.swing)` implements virtual +`0x128` / `0x4824f0`
between tracked refresh and secondary frames. It configures channel 1 (pitch)
with signed32 `-holdPoint.x`, and channel 2 (roll) with
`-trunc(holdPoint.y/verticalDivisor)`. Zero divisors and native signed-division
overflow fail explicitly; the resource divisor is not guessed.
If requested, actor length grows to the greater of its prior value and half
the signed actual rectangle height, truncated toward zero. It never uses the
unpublished working rectangle. The controller's minimum length of 5 is separate
from the actor's stored length. Setup emits `swing-targets` but does not step
the pose; the normal Fudger phase does so later.

Absent targets skip setup without clearing previously configured controllers.
Snapshots restore actor swing length/flags, the target reference and both
controller histories. Tests cover both installed CAT 13 branches with explicit
swing target/controller snapshots and child-owned prediction; they do not infer
live target acquisition, swing initialization commands or target lifetimes.
Moving-target regressions also traverse all 29 frames and completion on both
CAT 13 paths, checking retained target history and pitch/roll BallState outputs.
Synthetic regressions cover 256-tick mirrored trajectories, continued oscillation
after a target stops, previous-publication height feedback (including odd heights and
non-shrinking length), and retry after interrupted easing. These validate the
explicit update contract, not playroom integration. The separate
[prepared actor-rotation path](rendering.md#explicit-native-actor-rotations) accepts
these pitch/roll outputs for geometry and material rendering.
Positive damping is not a promise of convergence for this discrete integrator:
the length-20, damping-0.1 binary64 fixture retains an oscillating integer pose.
Do not add an automatic settling threshold or substitute a stabilized solver.

The explicit `slots` inventory may contain up to five
secondary slots. After primary dispatch, tracked refresh and swing setup, it advances them once, in index order,
before Fudgers and geometry correction, matching native `0x484d0e..0x485167`.
A layered action started by the primary dispatcher therefore emits its first
secondary frame in the same full update. A secondary restart retains its last
rendered pair and defers the new base/frame until the next update. Completion
clears the pair and flag; inactive slots retain their existing output. The
secondary phase also runs when the primary queue completes without yielding.
Events are tagged `secondary-frame`, `secondary-inactive`, `secondary-restarted`
and `secondary-completed`, distinct from primary frame events.

Starts and restarts share the actor's latest `state.selector`, including prior
primary child-action selection; a selector in `input.secondary` does not
override it. If no secondary reselection occurs, the selector remains unchanged.
Missing required restart resources and raw-random provider errors propagate
without returning partial state. As elsewhere, consumed external randomness
cannot be rolled back.

Positive-count **positional prediction** also advances secondary slots during
each speculative full update. Restoration distinguishes copied actor metadata
from shared queue state: slot reference/action IDs, repeat counts and flags
rewind, along with the BallState's rendered pairs and the stored selector cursor.
Secondary words, cursors and pending-base-prefix progress do **not** rewind.
The prefix flag represents an unconsumed queue instruction, not a native
actor field. Raw random samples consumed by prefix scans/emission remain consumed.

A restart or layered start during prediction can therefore leave replacement
words under restored older slot metadata. Completion can restore an active
slot whose shared queue is already exhausted; its next real update completes
or reselects using the restored repeat count. An originally inactive slot
stays inactive after restoration even if prediction replaced its queue.
These are field-specific native semantics, not a deep rewind. Nested snapshot
consumption/recreation keeps cumulative queue progress while restoring the
surviving snapshot's actor fields. Channel-only deferred alignment does not
perform speculative updates.

Both CAT 13 idle branches
use this shared orchestration rather than a separate fixture-only pipeline.
Its geometry provider receives `(workingBallState, references, groups)`, with
the current shared group snapshot at each computation, including after
controller changes and at the final predicted-point query. Providers must use
that snapshot for group-dependent geometry rather than capture an old one.
The existing resource cache stays shared; restoration does not rewind it.
Its returned `frameId`, `complete` and `instructions` describe the real primary
dispatch; prediction does not advance those results or the real frame counter.

Positive-count positional prediction starts from a root or active child primary queue and supports
plain/random frames, cues, Fudger targets, positional/channel setup/go,
`alignScripts0`, loop/callback/chance/else blocks, layered starts, the three
supported script-look commands and action boundaries.
It may start inside a valid active block. The scan still counts frames
**lexically**; prediction executes exactly that many complete updates, not that
many yielded frames. A skipped block or consumed alignment frame can therefore
make prediction run past the scan's stop marker or finish the queue. Ordinary
`playAction2` calls execute their prepared child queues and return through the
existing native call machinery; child frames do not increase the lexical count.
Callbacks and random samples remain externally observable in execution order.

An externally owned nonzero `field32ec` is rejected: the
browser supports only snapshots created by its own synchronous prediction
operation. A child may reuse an existing snapshot or create a new one when none
survives. A private inventory retains allocated queue slots through returns
and reuse during that operation. Other update paths remain available through
the individual APIs.

After channel initialization, prediction runs exactly the scanned number of
updates. A JS-owned nonzero snapshot marker makes the existing scene-constraint
and contact gates skip those effects **while that snapshot exists**; it is not
an invented native address.
Controller work, random draws, shared geometry-cache activity and rectangle
publication still occur. Parent invalidation sinks remain ordered and are not
replayed on restoration. A sink/provider error propagates; callers must not
retry the whole operation after external effects or random consumption.

Nested positional initialization reuses the **one existing snapshot**, rather
than pushing an independent rewind. Native `0x481895` checks the same
actor+`0x32ec` pointer that `0x481936` restores/deletes. An inner initializer can
consume it, so the outer prediction continues with the returned actor state:
later constraints and contacts may run again, and the outer initializer skips
restoration when no snapshot remains. A later nested request can create another
snapshot. Channel-only or zero-frame initialization does not consume it.
The private snapshot context and work budget are shared through this recursion;
they do not survive an error or an independent top-level call.

The predicted point reads the **live key after prediction**, before restoration,
and uses the resulting actual rectangle: key -11 selects its
signed, truncating midpoint, nonnegative keys select a Cartesian ball through
the existing signed-short screen conversion, and other negative keys select
zero. Missing ball geometry fails explicitly. The target-minus-point
subtractions read the target **after restoration** (or from the current state
when restoration was skipped), wrap as signed32, divide by the scanned count and store float32
increments. Active becomes true; elapsed and both accumulated values become
zero. Old active motion participates in prediction before these fields reset.

Native clone/restore slots resolve to `0x47c550` / `0x47c5d0`, both using the
field-specific copy at `0x47c5e0`. The base copy restores rectangle, invalidation
flags and regions without invoking setters; its bulk copy covers
`+0x1cc..+0x306f`, including channels, counters and positional state. BallStates
are copied separately and resource/queue objects remain shared. Consequently,
the prototype renderer's restore keeps the channels captured when the surviving snapshot was
created but discards their predicted stepping, restores its cursor, pose,
counters, cues, actor-owned block bookkeeping and actual rectangle, and retains
shared group changes and derived auxiliary rectangle/`field3bcc` effects.
Derived action flags outside the copied fields are retained too.
A generic deep rewind would be incorrect.
The snapshot destructor skips ownership of the shared script queues.

Restoration selects the snapshot's saved queue slot, even if prediction has
returned from that child or reused its allocated slot for another action.
It restores only that queue's saved cursor; its latest words remain shared.
Child preparation resets the allocated slot's count/cursor without replacing
its identity. Queue switches are recorded within primary execution, so a
frame-free child can enter and return without losing its replacement words.
Parent queue cursors and saved planned-state/current-action fields also remain
shared, not rewound. A later child call overwrites those parent return fields.
Consequently, restored parents may resume at any valid instruction boundary
or queue end, not necessarily immediately after the original call. Completion
can leave a parent at cursor zero in the rebuilt `[alignScripts0]` queue.
Actor-owned call depth and block counters still rewind; an incompatible
combination of restored counters and progressed parent cursors fails explicitly.
The stored-script selector cursor at actor+`0x2dc0` lies inside the copied
range and rewinds with a surviving snapshot, unlike the external random
stream. The selector table is not regenerated. Tests verify replayed variant
selection and separately advancing raw lookahead draws.

Queue contents are shared as well: if prediction completes and rebuilds
`[alignScripts0]`, restoration keeps those new words and restores only the saved
cursor. Native compaction does not clamp a subsequently restored cursor beyond
the new count; blindly continuing that case can produce a negative word count.
The browser explicitly rejects a restored cursor/block state that no longer
matches the rewritten program, rather than clamping it or resurrecting old
words. Valid restored cursors, including the rebuilt queue's exhausted end,
continue through the normal completion path.

`NATIVE_PRIMARY_LIMITS.predictionDepth` (32) and `predictionUpdates` (4,096) are
**browser safety bounds**, not claimed native limits. All nested requests and
snapshot recreations share the same update budget. Exceeding either limit
throws without returning success; already consumed external effects are not
undone. Tests exercise success at exactly 4,096 updates and rejection of
additional work, separately from the nesting limit.

Renderer regressions cover setup cancellation, skipped operands, prediction
ordering, random consumption, field-specific restoration, retained shared
effects, point branches, signed/float32 arithmetic, bounds and sink failures.
The installed CAT/DOG tables inspected contain no positional-setup opcode.
An integration check therefore explicitly wraps a verified three-frame CAT 13
window in **harness-supplied** setup/go/stop and loop commands; it does not claim that
CAT 13 naturally performs positional setup. Both native idle branches and the
CAT 15 contact fixtures remain covered. Both CAT 13 callback branches also run
as real stored child actions under harness-supplied root and child-owned prediction
requests, including the branch's native child call/return and snapshot ownership
at depths one and two; queue, block and selector restoration are checked.
Renderer cases also cover child return/reuse within one update, shared parent
cursor/metadata progress, completed parent queues and snapshot recreation at a
different depth. A separate harness-supplied combined schedule runs both CAT 13
branches alongside installed CAT 1316 secondary frames through two repetitions,
checking same-update start, restart deferral, completion and shared selector
progress. Child-owned prediction at depths one and two also crosses a CAT 1316
restart: the primary cursor/actor metadata rewind while the secondary cursor
continues through the replacement stream. Renderer regressions cover inactive
and completed slots, consumed random base prefixes, layered replacement, nested
restoration and the exact shared 4,096-update bound with secondary restarts.
It does not claim CAT 13 naturally starts that overlay or establish
live actor/geometry initialization.
Both CAT 13 branches also run tracked refresh and child-owned prediction using
explicit target/controller/geometry snapshots. Tests cover pre-easing ordering,
actual versus unpublished working rectangles, eyes-only/no-target gates, cleared
tracking after look commands, preserved controller dynamics, and restored tracked
references without replaying random samples.
Externally owned snapshots, invalid cursor/block restoration after queue mutation,
live tracked/swing-target acquisition and resource lifetimes remain unfinished;
the playroom loop is unchanged.

The second deferred call at `0x48534f` is **throw initialization**
(`0x481490`), requested by `throwMe0`, not another alignment initializer.
That opcode remains unsupported. Executable-byte regressions pin the two-level
opcode dispatch, separate deferred calls, compaction, scan boundaries, cursor
restoration and Fudger arithmetic. Browser regressions cover ordering, raw
targets, lexical/random scanning, completion rebuilding and no replay.

#### Native stored-action preparation

`prepareNativeStoredAction(actionId, input)` in
[`web/texture-body.js`](../web/texture-body.js) reconstructs the preparation phase
of `PushStoredAction` for a resolved, bounded resource inventory:

```js
const prepared = prepareNativeStoredAction(actionId, {
  summary,                         // Existing /api/scripts resource summary.
  actions: [{ id: actionId, scriptVariants }],
  selector, plannedState, transitionSuppressed,
  frameInventory,                  // Needed for boundary-based sequences.
});
```

Unlike the body-only primary preparer, each `scriptVariants` entry is a full
source word stream with explicit `startPos` and `endPos` boundaries. Supply
all variants declared by the summary, plus any resolved transition actions
the existing transition planner needs. Unsupported commands, missing actions,
missing routes and downloaded-state extensions fail explicitly. This adapter
does not fetch resources or substitute another action.

The result is `{words, selector, plannedState, transitionSuppressed,
variantResult, events}`. Preparation:

- Validates resolved source structure before reading the selector. Inventories
  contain 1..256 actions, each with 1..256 variants, and at most 4096 source
  words in total. The expanded queue, including all bridges and injected
  commands, is also limited to 4096 words.
- Selects the requested variant **before** preparing its transition actions.
  Bridge variants and their sequence endpoints consume the shared selector
  before the requested body's sequence endpoints. Even singleton variants
  consume a selector value.
- Reuses the existing ordered transition search, including its five-action
  route limit. Explicit `transitionSuppressed` bypasses planning before the
  preserve/default-state gates.
- Appends `actionStart1(actionId)`, the source `startPos` and prepared body,
  then `alignScripts0` and `actionDone0`. Source `endPos` terminates preparation
  and is not copied into the queue. Runtime random operands remain deferred.
- Advances queued `plannedState` (actor+`0x3028`) to a non-preserve declared end
  and clears transition suppression (actor+`0x3015`). A preserve end leaves
  both untouched. This is not the live state at actor+`0x302c`.
- Returns the signed native variant remainder separately from the actual
  selected record in events: nonpositive remainders select the first record,
  but a negative native return value is not silently changed to zero.

`selected` events expose selector order; `prepared` events expose queue order,
word boundaries and sequence samples. These orders differ when bridges are
needed. Inputs and prior selector snapshots are not mutated.

Tests cover requested/bridge/endpoint ordering across selector wrap, suppression
and preserve/default gates, full five-action bridges, chained preparation of
repetitions, exact queue bounds and all three original CAT 1348 variants.
Native-byte checks pin selection at `0x4808bd`, transition planning at
`0x48097e`, queue construction at `0x480983..0x4809c9` and queued-state updates
at `0x4809f2..0x480a48`.

This adapter remains a preparation operation. The managed primary-call path
above invokes it for every repetition, enforces the combined queue limit and
executes its supported boundary effects before restoring the parent.
Talking-token handling and the remaining partner/recovery and post-primary
effects remain unfinished. Neither idle branch is enabled by this adapter.

#### Starting native layered actions

`startNativeLayeredAction(slots, words, cursor, restart, nextRandom)` in
[`web/texture-body.js`](../web/texture-body.js) connects the primary
`playLayeredAction3` handler to the existing secondary frame stepper. This is
explicit command dispatch, not automatic primary-script execution.

```js
const started = startNativeLayeredAction(
  slots, [0x4000002a, 1316, 2, 0], 0,
  { actions: [importedAction], selector },
);
// Later in the same native script call, after primary commands and tracked look:
const next = stepNativeSecondaryFrames(ballState, started.slots,
  { actions: [importedAction], selector: started.selector }, nextRawSample);
const nextSelector = next.selector ?? started.selector;
```

The slot inventory is explicit (up to five entries), using the record shape in
the following section. `restart` uses the same resolved action inventory,
selector and optional boundary-frame inventory as secondary restarts. Prepared
frame variants and sequence variants share validation/preparation; no second
variant-selection algorithm was introduced.

Verified native behavior:

1. Opcode `0x4000002a` at `0x482e4b` resolves action ID, repetition count and
   slot in that order, including any runtime `rand2` operands. All three are
   evaluated even when the count is zero. The returned `cursor` points past
   the command; trailing primary words are not executed by this helper.
2. Zero repetitions leave every slot unchanged and do not access the action
   inventory, slot index or selector. The event is `zero-repeats`. Nonzero
   **negative** counts do start a layer; they are not clamped to zero.
3. With an available resolved action, native virtual `+0xb8` (`0x480690`)
   stores the action/count, selects a fresh variant and prepares its queue.
   Variant and sequence-endpoint sampling use the supplied selector table;
   command operands use the separate raw provider. Unsupported inventory
   structures are rejected before reading the selector.
4. Queue replacement sets cursor zero and `pendingBaseFrame: true`. A negative
   slot reference becomes the native activation placeholder zero; an existing
   nonnegative reference is retained until the prefix runs. The orientation
   flag is retained. No BallState frame pair is written at command dispatch.
5. The later secondary pass resolves the deferred base and emits the first
   frame in that pass. It does not wait an extra tick just because the action
   was newly started. Runtime random base lookup and playback still consume
   separate draws. Subsequent exhaustion uses the existing reselection,
   999-sentinel and completion behavior.

Returns `{slots, cursor, selector, events}`. A `started` event includes the slot,
action, repetitions, chosen variant and selector sample; `selector` is null
only for zero repetitions. Returned slot/word snapshots do not mutate inputs.
Multiple starts before the secondary pass consume each selection but only the
last queue in that slot plays. No slot is automatically allocated, and nonzero
requests outside the supplied slot inventory fail. Missing resources do not
trigger a guessed fallback: this adapter requires resolved action data and does
not model the native absent-script-resource no-op branch. Other layered
opcodes and unsupported action effects remain errors.

Tests cover operand order, zero/negative counts, selector wrap, independent
runtime/selection draws, replacement, retained flags, failure isolation and
the full start -> frame -> geometry composition -> removal path. Installed
tests take the actual command from CAT 816 variant 15 and execute all four
CAT 1316 variants (13310..13324, 13280..13310, 13250..13280, 13324..13335),
with both native random repetition outcomes, verifying every emitted frame and
restart/completion boundary. Checksum-pinned evidence covers dispatch,
count gates, queue preparation and primary-stack restoration. This does not
enable the bounded runner or playroom scheduler, and is not a claim of complete
native action or visual parity.

#### Plain secondary-script advancement

`stepNativeSecondaryFrames(state, slots)` in
[`web/texture-body.js`](../web/texture-body.js) connects a bounded slice of the
secondary-script loop to the stored-frame selection and composition APIs.
Supply the complete BallState and zero through five slot records:

```js
const slot = {
  referenceId: 100, actionId: 42, repeats: 1, cursor: 0,
  words: [200, 300], flag: 0,
};
const next = stepNativeSecondaryFrames(state, [slot]);
const selection = nativeFrameSelection(importedModel, next.state);
// Use next.slots on the next explicit script update.
```

In the plain path, `words` is an already-prepared **frame-only** stream, not an SCP action,
instruction tree, or raw resource including control markers. Its maximum is
4096 words per slot. All state fields are signed 32-bit integers; `cursor`
must be nonnegative, and `flag` is a byte. The return value is
`{state, slots, events, selector}` with independent state/word-array copies. Events
identify each counted slot as `inactive`, `frame` (with reference/target IDs)
or `completed`, plus `restarted` when explicit restart inputs are supplied.
`selector` is null unless this call consumed a variant-selection value.
Slots beyond the supplied count remain untouched.

The verified entry path at `0x484d2c` behaves as follows:

1. A negative reference ID skips advancement and leaves its stored frame pair
   alone. The post-loop flag copy still includes this counted inactive slot.
2. If `cursor < words.length`, consume **one** word, advance the cursor and
   write the fixed reference and that target to BallState `+0xb4/+0xc8`.
   The reference does not become the previous target. The last frame remains
   active for this call; exhaustion is handled on the **next** call.
3. If already exhausted, decrement `repeats` with signed-32-bit wrapping.
   A nonpositive result clears the stored pair, reference and action IDs to
   -1 and clears the flag. Cursor/word storage remains in the snapshot.
4. Finally copy flags to `+0xdc` for every counted slot, preserving non-boolean
   byte values. Frame selection subsequently treats every nonzero flag as
   unrotated.

The native plain-word comparison is signed `< 0x40000000`, so negative frame
words are stored too; geometry selection then applies its existing negative-ID
skip. Unsupported command words and malformed random tokens in an active
prepared stream are rejected, including unreached ones, rather than skipping
an effect. Explicit runtime random-frame queues are supported as described below. Inactive stream
contents are retained but not interpreted. Validation is intentionally stricter
than native incremental dispatch and never modifies input snapshots on error.

**Repeating actions are a boundary, not a cursor rewind.** A positive remaining
repeat count invokes virtual `+0xb8` (`0x480690`) with the action, variant -1,
repeat count, slot and final argument -1. That path samples its action-variant
selector and prepares another script. After decrement, 998 is restored to 999;
thus 999 is a repeating sentinel. Without explicit restart inputs, the adapter
reports this boundary, including wrapped INT_MIN counts, rather than inventing
a replacement variant or returning a successful partial update. The opt-in
restart path below resolves prepared frame-only variants.

Read-only tests pin the cursor/length gate, signed token threshold, one-word
exit, completion stores, flag copy and repeat dispatch. Browser regressions
cover delayed completion, independent slots, untouched state bytes, inactive
flags, negative tokens, failure atomicity and composition/cache reuse after
completion. The all-32-breed trace advances two caller-supplied frame-only
streams, including a reselection when enough frames are available, instead of
manually assigning pairs each frame, and verifies both clear after their final
update.

This slice is opt-in and does not change `runTrace` or browser-pet behavior.
Live action loading, unresolved variants, general control tokens and live tick
dispatch remain unimplemented. Callers still choose when this
stage runs; native order places it after tracked-look refresh and swing, but
before Fudger updates. The integration remains a fixed-transform experiment,
not a full secondary-script interpreter or live world-look scheduler.

#### Runtime random frames use a separate raw source

`Stack::ResolveRand` (`0x48d6c0`) does **not** consume the actor's 150-entry
selector table. Both branches call imported `rand()` directly and shift the
raw result right by two. `PushScript`'s dispatch leaves top-level `rand2`
outside its sequence-expansion cases; the secondary playback path resolves
it at `0x484dcf`. Random sequence endpoints, in contrast, consume the selector
table during preparation. These sources must not be merged.

`readNativeStackOperand(words, cursor, nextRandom)` exposes one explicit
runtime operand as `{value, cursor, sample}`. A literal advances by one word,
returns `sample: null` and does not inspect the provider. A `rand2` token reads
its two raw signed bounds, advances by three words and consumes exactly one
synchronous raw sample in 0..32767 using the existing validator. `sample`
is the shifted value. Native arithmetic differs from selector operands:

```text
span = signed32(high - low + 1)
sample = rawRand >> 2
if span < 0:
    value = signed32(high + signedRemainder(sample, span))
else:
    value = signed32(low + signedRemainder(sample, max(1, span)))
```

Bounds are not reordered. For example, bounds 10..5 and raw sample 28 yield
8, not the selector-based evaluator's 10. Fixed ranges still draw once.
Read-only evidence pins both raw calls, shifts, cursor advances and the
different lower/upper-bound additions.

The secondary stepper accepts an optional **fourth argument**, `nextRandom`,
for explicitly supplied runtime queues:

```js
const next = stepNativeSecondaryFrames(state, [{
  referenceId: 100, actionId: 42, repeats: 1, cursor: 0, flag: 0,
  words: [0x4000002f, 100, 102],
  pendingBaseFrame: true,
}], null, nextRawRandom);
```

One frame token is emitted per update, even though a random token occupies
three words. A cursor pointing inside its bounds is rejected. The provider is
required only when a random token is actually resolved, not when it merely
appears later in the queue. Runtime draws never read or advance
`restart.selector`; variant/sequence preparation and runtime draws remain
independent, in slot order.

With `pendingBaseFrame`, native lookahead resolves the first random token to
establish the reference (`0x484fa9`), then restores **only the queue cursor**.
Normal playback resolves that same token again, consuming a second raw draw.
The reference and first rendered target can therefore differ. Plain first
frames still establish an equal reference/target pair without sampling.
Subsequent playback never resamples the fixed reference.

Random results must resolve to nonnegative plain-frame IDs; negative or
command-valued results throw instead of entering unreconstructed dispatch.
Negative literal frames retain the old plain-path behavior, while pending
base setup still rejects negative literal frames anywhere in its queue.
Signed random bounds are not mistaken for literal frames.

Input snapshots remain unchanged on failure, including a provider exception
on the second lookahead/playback draw. **Already consumed raw samples cannot
be rolled back.** Errors propagate unchanged; no fallback sample, retry or
invented seed is used. Unlike selector snapshots, a caller-owned random
provider is an external side effect.

Tests cover an independent signed-arithmetic oracle, different first
reference/target draws, runtime/table interleaving, malformed tokens,
operand-interior cursors, invalid samples and failure isolation. Twelve
browser scenarios compare original streams, explicit random sequence
endpoints, and explicit fixed-range runtime frame queues, checking exact
raw draw counts, selector cursors, rendering and backward scrubbing.

Top-level random frames pass through the bounded importer and program
preparer as **unevaluated three-word tokens**. Preparation does not call the
raw provider or consume selector samples for them. Only playback and deferred
base lookup resolve them. Live scheduling, global RNG seeding and `runTrace`'s
separate research RNG remain unchanged.

#### Explicit secondary-action restarts

`stepNativeSecondaryFrames` accepts an optional third argument with a resolved
frame-only action inventory and an explicit selector-table snapshot:

```js
const restart = {
  selector: { cursor: 149, values: nativeSelectorValues }, // exactly 150 signed dwords
  actions: [{ id: 42, variants: [[100, 200], [300, 400]] }],
};
const next = stepNativeSecondaryFrames(state, slots, restart);
const nextSelector = next.selector ?? restart.selector;
```

No random table is generated here. Native automatic variant selection reads
actor+`0x33f4` through cursor+`0x2dc0`: a cursor at least 150 resets to zero
**before** sampling, then increments once. Signed remainder by the action's
variant count determines how many script records to traverse. A nonpositive
remainder selects the first record; negative samples are **not** converted to
positive modulo. Even an action with one variant consumes a table value.
`selectNativeSecondaryVariant(selector, count)` exposes this bounded selection
as `{variant, sample, selector}`. Negative cursors, malformed tables and counts
outside 1..256 fail explicitly.

On exhaustion with a positive remaining repeat count, the stepper requires the
matching action in the supplied inventory, selects its variant, replaces the
consumed word stream, and resets its cursor. Multiple restarting slots share
the selector in slot order. The `restarted` event reports slot, action ID,
remaining repeats, variant and sampled value. Inputs are not mutated, and
nonrestart paths do not inspect the action inventory or selector.

Restart does **not** write a new rendered frame pair or emit the selected
stream's first frame in that call. Native code prepends
`setLayeredBaseFrame2(-1, slot)` to the new queue. The bounded adapter represents
this with `pendingBaseFrame: true` in its returned slot, retaining the previous
reference and frame pair until the next update. On that update it scans the
new stream's first frame as the reference, restores the scan cursor, then emits
that same first frame normally. For a plain first frame, the first new pair
has equal reference and target and contributes no secondary delta. A runtime
random first frame instead draws separately for lookup and emission, as
described above, so those IDs can differ. Later frames deform relative
to the newly selected reference. The orientation flag is retained throughout
restart and still clears on final completion.

The default `variants` format supports only nonempty, nonnegative, prepared
frame-only streams, with at most 4096 words each. The inventory must resolve unique action IDs
(at most 256), with at most 256 variants per action. It is not a resource
fallback resolver or raw SCP compiler. Validation rejects controls, random
operands, ambiguous/missing actions and empty variants, including unsupported
content in unselected variants of the requested action. A pending prefix with
an already-consumed or malformed stream is also rejected. This narrower domain
avoids guessing native lookahead effects and empty-script repeat behavior.
The explicit `sequenceVariants` alternative below prepares the selected
frame program instead of requiring pre-expanded frames.

Native landmarks verify selector wrap/read/increment, signed division and
record traversal, prefix preparation, exhausted queue compaction, the
next-slot exit after restart, and reference lookahead/cursor restoration.
Regressions cover negative selector values, wrap across simultaneous restarts,
999 repeat handling, lazy inputs, immutable tables/streams and failure
atomicity. Connected tests verify retained geometry on the restart update,
equal-frame composition on the next update, the newly selected deformation,
final clearing, cache reuse and exact all-breed rendering/scrubbing.
Live random-stream seed/reseed timing and consumption order, resolving live action
ownership, compiling general scripts and native scheduling remain outside
this path. Explicit table construction and cursor reset are available below.

#### Explicit native selector initialization

`initializeNativeScriptSelector(cursor, nextRandom)` builds the shared script
selector table using exactly **150 raw samples**, in order. It reuses the
existing `randomSample` validator: each synchronous result must be an integer
in the MSVCRT `rand()` range 0..32767. Each stored value is `sample >> 2`,
giving 0..8191; it is not the raw sample or a remainder by the variant count.
The caller must supply a nonnegative signed-32-bit cursor, which table filling
preserves rather than choosing a lifecycle phase implicitly.

`resetNativeScriptSelectorCursor(selector, nextRandom)` is a separate
operation. It consumes **one additional raw sample**, sets the cursor to
`(sample >> 2) % 150`, and copies the existing table without refilling it:

```js
const filled = initializeNativeScriptSelector(0, nextRawRandom);
const selector = resetNativeScriptSelectorCursor(filled, nextRawRandom);
```

This example explicitly requests both operations; it does not establish that
every native table fill is immediately followed by a cursor reset. Read-only,
checksum-pinned evidence verifies the imported `rand` call and 150-dword loop
at `0x47cbfb..0x47cc21`, and the separate shifted draw/division/cursor store at
`0x47d94b..0x47d96d`. The latter is at the entry of the script-loading routine
`0x47d910`, before its file/memory input branch and file reads. It is not a
per-secondary-restart reset. Three verified direct callers are `0x4cb2c4`,
`0x4d1b52` and `0x4ec47d`. Two call the geometry/table initializer `0x47c9f0`
first; the first supplies the mouse SCP file path. This establishes concrete
load paths, not complete actor lifecycle scheduling or uninterrupted global
RNG consumption between table generation and cursor reset.

Both helpers reject malformed inputs and propagate random-provider failures.
A failure partway through filling returns no table, but already consumed
provider samples cannot be rolled back. Reset returns an independent snapshot.
Existing snapshot selection still accepts signed table values; fresh native
generation's narrower nonnegative range does not redefine that interface.
Selection, including wrapping after 150 entries, never calls the raw provider.
The table/cursor are shared script state, not an independent per-layer RNG.

Tests cover every legal raw sample's shift result, draw counts/order, cursor
reset boundaries, invalid inputs, provider failure, snapshot isolation and
ordered restarts across wrap. Real cat/dog actions and the all-32-breed trace
construct their selector tables from explicit raw-sample fixtures and
verify no further raw draws occur while stepping. These fixtures are not a
recovered original random stream. No PRNG seed is invented, the research RNG
in `runTrace` is unchanged, and native global consumption/scheduling remain
unresolved.

#### Native CRT random stream

`NativeRandom` in [goal-selection.js](../web/goal-selection.js) supplies the
MSVCRT `rand`/`srand` stream used by the native imports, rather than a uniformly
scaled research random number. Its full unsigned 32-bit state advances as:

```text
state = (state * 214013 + 2531011) modulo 2^32
rawSample = (state >>> 16) & 32767
```

The constructor requires an explicit unsigned seed. `next()` returns the raw
0..32767 value, **without** shifting it by two or reducing it by a consumer's
range. `state` exposes the complete checkpoint, not the latest 15-bit sample.
`reseed(seed)` implements assignment without consuming a draw; constructing
another stream from a checkpoint resumes the same sequence. Invalid seeds
fail before changing state. Use a single shared instance for consumers on the
same emulated CRT thread, not a fresh generator for each actor or subsystem.

`nativeTimerRandomSeed(milliseconds)` reproduces the native unsigned
`timeGetTime() / 17` seed conversion. It accepts a supplied uint32 timer sample
and returns `floor(milliseconds / 17)`. It does not read `Date.now`, assume a
browser clock has the same epoch, or invent a fixed seed:

```js
const random = new NativeRandom(nativeTimerRandomSeed(recordedMilliseconds));
const nextRawRandom = () => random.next();
```

That callback can be shared by the existing selector initialization/reset,
native stack operands, goal selection, ball fuzz, lazy line fuzz and whisker
twitch APIs. Each consumer retains its verified draw/shift/modulo rules.
Reading an already initialized script-selector table consumes no fresh raw
draws. No implicit startup draws or reseeds are added by this adapter.

The original game imports `rand` at `0x5a73a8` and `srand` at `0x5a73d4`.
Timer seeding is pinned at `0x490570..0x49058a` and at startup
`0x490592..0x4905aa`; startup calls that initializer at `0x4f1ee2`.
**Startup is not the only seeding event.** Additional field-based calls occur
at `0x433464`, `0x433b4e`, `0x433c22` and `0x488fcb`. The timer-reseed helper
is also called from `0x433c91`, `0x433cd5` and `0x48974b`. These call sites
are pinned. The `0x433...` sites are traced to the LNZ parser lifecycle
below; complete owner/lifecycle scheduling for all reseeds is not reconstructed.
One uninterrupted seed-to-session sequence would therefore be an incorrect
substitute for the original behavior.

The recurrence was checked against the installed x86 MSVCRT export disassembly
(`rand` at RVA `0x5e300`, `srand` at RVA `0x5e330`), version
`7.0.26100.9711`, SHA-256
`ee42755429a48f9101d014bfb0e6b9a8c639d28eebe954db928476d38271fc63`.
Independent seed vectors were obtained from the system CRT in an isolated
test process; the game executable and its libraries were not launched.
Tests cover five 12-sample vectors, 10,000 state transitions against exact
BigInt arithmetic, unsigned boundaries, reseed/restore isolation and timer
division boundaries. A controlled selector/fur/line/operand/whisker sequence
shares **58,851 raw draws** and matches independent CRT checkpoints, including
the next value after the mixed consumers. That test's order is explicit,
not a claim about the full game's initialization or render schedule.

The mathematical stream and timer-seeding rule are available. Actual
per-thread seed values, later reseed timing and complete cross-consumer draw
order still require original execution inputs. Existing playroom fur and
`runTrace`'s separately labeled research RNG remain unchanged; replacing one
generator in isolation would not establish 1:1 live behavior.

#### Native LNZ parser reseed boundaries

The stored-seed calls in `0x433b80` / `0x433450` belong to the native
**LinezCache parser**, not the script selector. The LNZ loading path calls
`0x433b80` at `0x470670`, checks its result, then queries `[Texture List]`.
This establishes an asset-loading consumer of the same CRT stream.

The verified sequence is:

1. Store the supplied seed at parser `+0x104`, then call `srand` with
   **seed plus one**, wrapping as a 32-bit increment (`0x433c1a..0x433c22`).
2. Consume exactly **26 raw samples**, storing each `sample >> 2` in the
   table at `+0x108`. The loop fills indices **25 down to 0**, not forwards.
   The first sample therefore belongs to the last letter slot.
3. Each call into block parser `0x433450` reseeds with the **original stored
   seed**, not seed plus one. It clears the indexed random-cache length and
   its sequential cursor, but retains the separate 26-entry table.
4. Letter-indexed choices read that retained table and return
   `storedValue % choiceCount + 1` without another raw draw.
   Numeric-indexed choices extend the separate cache with shifted raw
   samples when necessary; sequential choices consume entries through their
   own cursor. This is not the 150-entry script selector.
5. Normal completion calls the timer-reseed helper at `0x433c91`.
   The registered typed-error handler at `0x433cd5` also timer-reseeds before
   reporting and rethrowing the native error. This does not imply that every
   possible exception or process failure takes that handler.

The final seed is a fresh unsigned `timeGetTime() / 17` value. The parser
does **not** restore the pre-parse CRT checkpoint. Thus loading LNZ cannot be
modeled as either uninterrupted consumption from one startup seed or an
isolated random generator that leaves the shared stream untouched.

Checksum-pinned tests verify the LNZ call site, reverse table fill, per-block
reseed/cache reset, cached-choice arithmetic, and the exception-handler
registration linking the error reseed to this routine. The explicit-seed
choice adapter below implements the deterministic single-block phase.
Existing importer callers still skip variations by default, and individual
previews still require resolved LNZ. The persisted primary-LNZ seed is
decoded by the [saved-state inspector](save-formats.md#stored-lnz-variation-seed); live timer
samples, resource/include loading and cross-consumer scheduling remain open. Existing
script-selector helpers and preview defaults are unchanged; no parser seed is
guessed from a pet name or browser clock.

#### Explicit-seed LNZ variation selection

`lnz_sections(data, variation_seed=recorded_seed)` in
[assets.py](../petz/assets.py) accepts an explicit unsigned 32-bit integer seed
and returns the existing section dictionary with selected variation rows.
Omitting the keyword, or passing `None`, retains the existing skip-all-variations
behavior. Boolean, negative, fractional and out-of-range seeds fail explicitly.

```python
data = b"[Default Scales]\n#2\n150\n175\n#1\n200\n210\n##\n"
lnz_sections(data, variation_seed=0)  # {"default scales": ["150", "175"]}
lnz_sections(data, variation_seed=1)  # {"default scales": ["200", "210"]}
lnz_sections(data)                  # {"default scales": []}
```

At the first `#N` directive, the adapter chooses `value % N + 1`.
Subsequent numeric directives are **branch labels**, not new random choices
or nested groups. Rows are retained when the label matches the chosen value;
`##` clears that selection. Empty branches and an active branch at EOF are
supported. Ordinary headers and blank-line section closing do not independently
reset the branch selection. Directives outside a section are ignored, while
directives in duplicate sections still advance choice state even though their
payloads are suppressed.

Three choice forms follow the native parser:

- `#N.A` through `#N.Z`, case-insensitively, read the reverse-filled 26-entry
  table generated from `uint32(seed + 1)`. They do not advance the block stream.
- `#N.index` uses a zero-based cached sample from the stream seeded with the
  original seed. It fills every missing prefix entry, but does not advance
  the sequential cursor.
- Bare `#N` reads that same cache at the sequential cursor and increments the
  cursor. A one-choice group still consumes its cache entry. `##` does not
  clear the cache or cursor.

Both streams use the verified MSVCRT recurrence and store `raw >> 2`, not
uniform floating-point random values. Trailing label annotations such as
`#1rust` remain supported. Selectors on later branch labels are ignored, as
in the native control flow. The bounded adapter accepts positive signed-32-bit
decimal counts and ASCII letter/nonnegative decimal selectors, with at most
ten digits per numeric token and **65,536 cached values per input block**.
Malformed or over-budget directives raise `AssetError` with the source line;
they do not fall back to unseeded skipping.

Tests cover independent CRT values for every letter slot, case folding,
indexed/sequential reuse, fixed-choice consumption, 32-bit seed wrap, section
boundaries, duplicate payload suppression, input budgets and replay. Selected
rows feed existing native-scale parsing without a second format. All **71
supplied breed LNZ resources** pass explicit seeds zero, one and `0xffffffff`;
seed zero changes 35 resources versus skipping, and seeds zero/one differ on
33. Default callers remain unchanged.

This is a pure, single-input-block choice evaluation, **not automatic pet
generation**. It neither discovers a pet's original seed nor resolves external
LNZ inheritance, serializes a new saved pet, or applies live CRT/timer reseed
side effects. No server endpoint or preview control implicitly opts in.

#### Explicit-seed model preparation

The Python `AssetStore` methods in [assets.py](../petz/assets.py) accept a
keyword-only `variation_seed`: `breed_definition`, `model`, `texture_model`,
`age_scales`, and `age_anatomy`. Omitting it (or passing `None`) preserves the
existing variation-skipping path. For example, with an existing store and
breed identifier:

```python
seed = 1  # Explicit research input, not a recovered pet seed.
model = store.texture_model(breed_id, 0, variation_seed=seed)
age = store.age_anatomy(breed_id, variation_seed=seed)
trace = store.model(breed_id, frame_ids=[0, 1, 0], variation_seed=seed)
assert model["source"]["variationSeed"] == seed
assert age["adult"] == model["scales"]
```

Selected rows reach supported geometry, ball/line/paintball materials, added
balls, moves, scales, and preparation metadata. The same seed reaches the
adult, juvenile, inherited-whisker, and species-master readers. Each block
starts its indexed stream at that seed and recreates the same reverse letter
table; no clock or process-global random state is involved. The texture-model
helpers share one parsed master dictionary rather than independently parsing
it for each metadata field. Seeded model/age output records
`source.variationSeed`; unseeded output retains its original shape.

This remains a **bounded preparation API**, not full native appearance
generation:

- Existing local juvenile and species-master inheritance rules still apply;
  arbitrary external includes and original per-pet seed discovery are not
  implemented.
- A selected adult `[Texture List]` must equal the unseeded list. A changed
  list raises `AssetError`, rather than letting a selected texture index
  silently resolve through the wrong unseeded resource catalog. All 32
  supplied adult lists meet this constraint for the three tested seeds.
  Existing texture lookup/remapping can therefore use the selected model's
  texture indices and colors; the unseeded texture catalog's used-ball and
  swatch inventory is not a seeded appearance inventory.
- Age metadata retains its scales-only/partial-anatomy scope, not a complete
  juvenile appearance.
- Browser controls still use unseeded requests. Explicit HTTP callers can opt
  in as described below; no preview control is added. Raw orientation remains
  seed-independent species BDT data. Resolved embedded saved-pet LNZ still
  rejects variation directives and is never implicitly rerandomized.

Regressions cover exact selected colors, moved coordinates, adult/juvenile
scales, inherited master glue values, repeated frame traces, malformed seeds,
texture-list rejection, and replay. All **32 breeds pass seeds zero, one, and
`0xffffffff`**; their prepared model payloads change in **22, 23, and 23 breeds**
respectively, excluding provenance and limitation text. Aggregate digests pin
all **128 unseeded outputs** across base models, texture models, age scales,
and age anatomy. The later native definition palette correction below changes
only the verified added-ball outline colors; reversing just those fields
recovers the original pre-seeding digest. Default calls remain unchanged after
interleaved seeded calls.

#### Explicit-seed HTTP preparation

The following routes accept an optional `variationSeed` query parameter:

| Method | Route | Selected output |
| --- | --- | --- |
| GET | `/api/breeds/<breed-id>` | Base geometry for the requested animation |
| GET | `/api/texture-model/<breed-id>` | Geometry and native texture-preparation metadata; requires `animation` |
| GET | `/api/age-scales/<breed-id>` | Adult/juvenile scales |
| GET | `/api/age-anatomy/<breed-id>` | Existing partial adult/juvenile anatomy |
| GET | `/api/textures/<breed-id>` | Selected ball ownership and ball/paintball color swatches |
| POST | `/api/frames/<breed-id>` | Selected geometry for the JSON body's `frameIds` |

For example, use the same seed for related requests:

```text
GET /api/texture-model/<breed-id>?animation=1&variationSeed=1
GET /api/age-anatomy/<breed-id>?variationSeed=1
GET /api/textures/<breed-id>?variationSeed=1
POST /api/frames/<breed-id>?variationSeed=1
Content-Type: application/json

{"frameIds":[0,1,0]}
```

The seed must be one nonempty ASCII decimal integer from **0 through
4294967295**, with at most ten digits. Empty, duplicate, signed, fractional,
hexadecimal, non-ASCII, and out-of-range values return HTTP 400. Omitting the
parameter retains variation skipping; zero is an explicit seed, not omission.
Unsupported selected definitions return HTTP 422 without retrying unseeded.
The frame request body still accepts only `frameIds`, and the saved-individual
preview endpoint continues to reject query parameters.

Seeded model, age, and texture-inventory responses record
`source.variationSeed`. `TextureLibrary.describe(..., variation_seed=seed)`
builds and validates an uncached selected inventory, leaving the default
definition cache unchanged. Texture PNG URLs and conversion keys remain
seed-independent: the unchanged-`[Texture List]` guard above guarantees the
same resource and remap mode for a given index, and each swatch URL already
includes its selected color. A varying list remains unsupported rather than
aliasing another seed's texture. Derived PNGs use the existing conversion
cache; original resources and saves are not edited.

The seed selects **LNZ rows only**. It does not seed script decisions, circle
fuzz, whisker twitch, or a complete native actor lifecycle. Browser regressions
exercise all 32 breeds with three seeds through the HTTP model/age routes,
plus Calico inventory, global-frame traces, and material rendering with fixed
surface lookup inputs to isolate the selected appearance: **2,112 seeded
geometry frames and six Calico material frames** pass, including changed pixels
and exact replay. The 852 renderer tests, 549 related Python tests, and existing
saved-pet/playroom browser checks also pass; default metadata remains unchanged.

#### Native LNZ section boundaries and comments

`lnz_sections` in [assets.py](../petz/assets.py) follows the verified native
section-control rules instead of merging unrelated rows:

- A blank or whitespace-only line closes the current section. Data after
  that boundary is not appended to the previous section; another header is
  needed to resume section data.
- Full-line `;` and `//` comments are ignored **without closing** the current
  section. Inline comments end the payload at the earliest `;` or `//`.
  Single slashes, including `[Thin/Fat]` and texture path components, remain.
- The first occurrence of a section wins; later headers with the same
  normalized name do not append or replace its payload. This includes a
  first section that is empty or becomes empty under variation skipping.

The importer's existing lower-case section keys, Windows-1252 validation and
unseeded variation skipping remain unchanged. Explicit seeded choice evaluation
is available above, but this is not a full LinezCache implementation. It applies
through the shared parser to breed, texture and individual-model imports without
adding a new preview option.

Native landmarks pin comment bypass and blank-line header reset at
`0x4334f0..0x433538`, the existing-section flag at `0x4335ed`, header/payload
suppression at `0x433649` and `0x43384f`, and earliest inline-comment selection
at `0x433aa4..0x433ab6`. Synthetic tests cover these parser edge cases.
These parser edge cases leave complete texture-model outputs for all **32
installed breeds** unchanged; saved-pet/playroom browser regressions and the
**285 imported texture PNG** checks cover the same imports.

#### Native surface lookup ownership

`NativeSurfaceLookups` in [line-surface.js](../web/line-surface.js) owns retained
circle and line fuzz tables for an explicit shared native context. Reuse that
owner across ports and actors; do not construct it again when reseeding its
random provider:

```js
const random = new NativeRandom(recordedSeed);
const surfaces = new NativeSurfaceLookups(() => random.next());
const plainPort = surfaces.forPort(false); // No circle-table initialization.
const ballPort = surfaces.forPort(true);   // First request: 58,695 raw draws.
const anotherBallPort = surfaces.forPort(true); // Same fur and lineFur objects.
random.reseed(recordedLaterSeed);          // Existing tables remain intact.
```

The explicit boolean models the lookup-preparation flag, not viewport bounds
or a complete draw-port allocation. `false` returns `fur: null`; it neither
initializes nor discards the context's circle table. Every descriptor exposes
the same lazy `lineFur` owner. Its existing rows survive reseeding; only new
nonzero-fuzz capacity consumes the current shared stream. Descriptors cannot
replace the owner's retained tables. Provider failures propagate, with no
partially constructed circle table published and no implicit RNG rewind.

Native evidence: draw-port setup tests its third argument at `0x464388` and
conditionally calls `0x464790`. That routine checks global byte `0x66561c`,
calls the circle-table generator at `0x4647a2` only while the flag is clear,
and sets the flag after generation returns. It then prepares eight per-port
stride-specific tables at port `+0x2c`; this is distinct from regenerating
the global random rows. The adapter retains row geometry, not native
stride-packed memory. Checksum-pinned tests cover the flag branch, global
guard and table setup.

Saved-individual previews use this shared owner in place of their manual
pair of page-persistent lookups. Their browser-generated random source and
rendering defaults are unchanged. The texture inspector retains its existing
page-persistent caches and batched browser samples. Tests verify zero draws
for unflagged preparation, exactly 58,695 on first flagged preparation,
identity retention across ports/reseeding, lazy line growth using the reseeded
stream, input validation and explicit retry after provider failure.

This establishes lookup lifetime, **not full startup order**. The main-port
startup path is traced below, but earlier ports, all intervening random
consumers, live seed values and later reseed scheduling remain unresolved.
Circle fuzz is not assumed to consume the first samples immediately after
timer seeding.

#### Native main backing-port initialization

The startup wrapper at `0x4f1e90` calls `InitMath` at `0x4f1ee2`, constructs
the port manager at `0x4f1f3b`, then calls its setup routine `0x48dd40` at
`0x4f1f72`. The second setup argument is always one; the first is conditional
on application byte `+0x2a`. This distinguishes two ports:

- The optional port at manager `+8` passes **zero** as the circle-lookup flag
  at `0x48de35`.
- The backing port at manager `+0xc` is requested by the second argument.
  Its setup at `0x48debf` passes **one** as the circle-lookup flag and
  explicitly selects **24 bits per pixel**.

The backing rectangle is expanded on all four sides before allocation
(`0x48de50..0x48de7e`). Its margin is **128 pixels**, not a ball radius or a
Canvas display-space padding guess: the supplied executable's dword at
`0x5ab488` is 128, and registered initializer `0x48da90` rounds it up to a
multiple of four before storing it at `0x668e20`. The initializer pointer is
at `0x6395b8`.

Drawing setup at `0x48e350` calls virtual slot `+0x20` with that margin for
both axes. The verified draw-port method, `0x469840`, writes those arguments
to port `+0xc` and `+0x10`. Circle admission uses the negative origin for its
minimum edges and port width/height minus that origin for its maximum edges.
For a **640 by 480** source rectangle, this yields:

```text
backing dimensions: 896 by 736
logical draw origin in backing storage: (128, 128)
logical admission bounds: left=-128, top=-128, right=768, bottom=608
visible window bounds:    left=0,    top=0,    right=640, bottom=480
```

These bounds are deliberately different. A radius-six root centered at
`(-122, 240)` fits the backing port exactly and can dispatch its whiskers,
despite being outside the visible window. Moving it one pixel farther left
rejects the whole root. Substituting visible-window bounds would reject both
and could skip a required twitch sample, changing the shared random stream.
This is native admission, not evidence that the offscreen pixels are
presented in the window.

Checksum-pinned tests cover the startup call/argument chain, padding,
24-bit setup and origin setter. A prepared-body regression exercises exact
admission and one-pixel rejection at all four padded edges, verifies four
required captured twitch samples versus none under premature visible-window
culling, and checks reverse replay. Existing explicit viewport APIs already
represent these bounds; no new preview control or inferred actor-to-window
translation is added.

This does **not** establish that this is the first flagged port in the entire
process or that no random consumer runs between timer seeding and table
creation. Native port allocation/presentation, live screen placement and the
complete shared RNG schedule remain open.

#### Shared selector consumption by script operands

`readNativeScriptOperand(words, cursor, selector)` evaluates **one operand**
from an explicit signed-dword stream, mirroring `0x480fb0`. It returns
`{value, cursor, sample, selector}`:

```js
const operand = readNativeScriptOperand([0x4000002f, 10, 12], 0, selector);
const nextSelector = operand.selector ?? selector;
// operand.cursor === 3; pass nextSelector to subsequent operands or restarts.
```

Only `0x4000002f` (`rand2`) has special meaning in this helper. Every other
word is returned literally, advancing the word cursor by one without reading
the supplied selector. `sample` and `selector` are then null. This is operand
evaluation, **not command dispatch**; even another command-shaped word is a
literal when passed here.

`rand2` reads its following two dwords as raw bounds, without recursive
evaluation, advances the word cursor by three, and consumes one shared
selector entry. Its arithmetic is:

```text
span = max(1, signed32(high - low + 1))
value = signed32(low + signedRemainder(sample, span))
```

This deliberately preserves native behavior for equal/reversed bounds,
overflow and signed snapshot samples. A fixed-result range still consumes
an entry. Bounds are not reordered; negative remainders are not made positive;
the result is not clamped back into the supplied range. Fresh tables contain
only 0..8191, so large ranges are not equivalent to a full-width uniform RNG.
The final addition wraps as a signed dword.

Both this evaluator and secondary variant selection use the same
wrap-before-read sampler. The native plain getter `0x47d2c0`, operand path
`0x480fe3..0x481014`, and sequence-endpoint preparation at `0x481058` read
actor+`0x33f4` and advance actor+`0x2dc0`. Sequence preparation evaluates the
first endpoint before the second. A caller must thread the returned selector
through successive consumers, rather than give each layer/operand its own
cursor. No raw `rand()` call or cursor reseeding occurs in this evaluator.

Inputs are bounded to 1..4096 signed words with an in-range word cursor.
Malformed streams, truncated `rand2` and invalid required selectors fail
explicitly without modifying input snapshots. Literal-only reads do not
require a selector. Tests cover signed arithmetic against an independent
BigInt oracle and an explicit random-frame/secondary-restart/fixed-range
trace spanning the table wrap, including deferred base-frame emission.

This helper does not interpret a whole script, choose when operands execute,
or enable control words in active secondary queues or random operands in the frame-only action importer.
Callers may pass a validated, explicitly evaluated frame into the existing
prepared-frame path. `runTrace` retains its separate reproducible research
RNG; live script loading, general preparation/execution and shared consumption
across all actor operations remain outside this adapter.

#### Preparing native random-endpoint frame sequences

`prepareNativeFrameSequence(words, cursor, selector)` prepares **one**
`sequence2` (`0x40000033`) from an explicit signed-word stream. It evaluates
the first endpoint, then the last, using `readNativeScriptOperand` and passing
the updated shared selector between them. Literal endpoints consume no table
entries; each `rand2` consumes one, even when its two bounds are equal.

```js
const prepared = prepareNativeFrameSequence([
  0x40000033,
  0x4000002f, 100, 102, // first endpoint
  0x4000002f, 104, 105, // last endpoint
], 0, selector);
const nextSelector = prepared.selector ?? selector;
// prepared.words is a frame-only array suitable for explicit secondary slots.
```

The result is `{words, cursor, selector, samples}`. `cursor` points just after
the second operand, not the end of the input stream. `samples` has two entries
in endpoint order, each the consumed table value or null for a literal.
`selector` is the independent updated snapshot, or null if neither endpoint
sampled. Callers must pass this resulting selector to subsequent preparation
or variant selection; giving the restart the pre-preparation cursor changes
its chosen variant.

The expanded `words` includes both endpoints, ascending or descending; equal
endpoints yield one frame. Randomness is consumed during preparation, never
again while emitting or replaying those prepared words. Native stores,
increment/decrement and signed inclusive comparisons at
`0x481119..0x481162` are pinned by read-only evidence tests.

This adapter supports only evaluated endpoints in **0..0x3fffffff** and at
most **4096 expanded frames per sequence**. Signed native `rand2` arithmetic
is preserved before that domain check. Negative or command-valued results
fail rather than becoming invalid frame IDs; the bounded domain also avoids
native signed-counter overflow at extreme endpoints. Inputs are limited to
4096 signed words. Unsupported opcodes, missing/truncated operands, missing
required selectors and over-budget expansions throw without mutating input
words or selectors, even if the first endpoint was already evaluated.
This failure atomicity is the adapter's contract, not a native rollback claim.

Tests verify both directions, endpoint draw order across table wrap, mixed
literal/random endpoints, fixed-result draws, signed remainders, exact 4096
versus 4097 limits, immutable snapshots, replay and subsequent secondary
reselection. The real cat361/dog45 render fixtures additionally wrap their
first sequence endpoints in **explicit fixed-range random test operands**.
The resulting words must equal the imported literal sequence; two table
entries are consumed before restart, and geometry, rectangle feedback and
backward scrubbing retain the existing exact checks. These random operands
are test inputs, not a claim that those original scripts contain `rand2`.

This single-sequence helper is not whole-script preparation or raw queue
execution. The bounded mixed-program adapter below handles literal frames
and multiple sequences with a cumulative budget. Active secondary queues
still reject general controls; runtime random frames use their separate raw
provider described above. Neither live browser behavior nor
`runTrace`'s research RNG changes.

#### Preparing mixed frame programs

`prepareNativeFrameProgram(words, selector, frameInventory)` accepts a nonempty body containing
literal nonnegative frame IDs, top-level `rand2` frame tokens and any number
of `sequence2`, `sequenceToEnd1` and `sequenceToStart1` commands. The optional
frame inventory is required only for boundary sequences (below).
It validates the entire body's syntax before sampling,
then appends literals, deferred random tokens and expanded sequences in source
order, preserving duplicates and shared boundary frames. Each sequence reuses
the single-sequence preparation helper; random endpoints consume the same
selector in encounter order. Top-level random frames are copied with both
bounds, without evaluating them or reading either random source.

```js
const prepared = prepareNativeFrameProgram([
  100,
  0x40000033, 101, 103,
  103,
  0x40000033, 0x4000002f, 104, 105, 107,
  0x4000002f, 108, 110, // retained for raw-random resolution during playback
], selector);
```

The return shape remains `{words, cursor, selector, samples}`. `cursor` is the
consumed input length. `samples` concatenates each sequence's endpoint
samples (two for `sequence2`, one for boundary sequences, null for literals); standalone literal and random frames
add none. Programs without random sequence endpoints do not inspect the
selector. The output queue and any updated selector are independent snapshots.

The **4096 queue-word output limit is cumulative** across the entire program.
A literal or expanded sequence frame occupies one word; a deferred random
frame occupies three. Thus a queue may hit the storage limit before 4096
frames can be emitted. All-plain output retains the previous 4096-frame
ceiling. The encoded input also has a 4096-word limit.
Budget failures return no partial result and leave caller snapshots untouched,
even after earlier sequences consumed intermediate selector copies. Structural
scanning is linear; preparation passes only each short sequence fragment to
the operand helper instead of repeatedly validating the full body.

General controls, nested expressions and start/end markers remain unsupported.
Top-level random bounds must be literal signed words below `0x40000000`;
negative bounds are retained. Command-shaped bounds are rejected rather than
silently copied through native preparation's word-by-word dispatch. This
preparation restriction is stricter than resolving an already-prepared stack
operand directly. A random result's frame domain is checked at playback,
not during import/preparation.
Native evidence pins plain-word append and continuation after either sequence
direction at `0x4812d2..0x4812eb`; general runtime control dispatch remains unsupported.

#### Preparing sequences to native frame boundaries

The remaining expansion cases in `PushScript` are **not repetition**:
`sequenceToEnd1` (`0x40000034`) and `sequenceToStart1` (`0x40000035`)
each take one starting frame operand. A literal consumes no sample; `rand2`
consumes one entry from the shared selector table with the same signed-span
clamping as other preparation operands. There is no runtime raw-random draw.
The starting frame is included. End traversal increments global frame IDs
until header bit `0x2` is set; start traversal decrements until bit `0x1` is
set. The terminating frame is included, even when it is the first frame.
Unrelated header bits and the opposite boundary bit do not terminate traversal.

Texture models expose `frameFlags`: unsigned 16-bit words read directly
from BDT frame-header offset `+0xc`, aligned with `resourceFrameIds`.
Trace models preserve requested ordering and duplicate IDs/flags, just like
their other per-frame data. An explicit preparation inventory requires unique
IDs, so a duplicate-bearing trace is not directly usable as that inventory.

```js
const frameInventory = textureModel; // resourceFrameIds and frameFlags
const prepared = prepareNativeFrameProgram([
  0x40000034, 0x4000002f, 514, 514,
  0x40000035, 528,
], selector, frameInventory);
// Use the same explicit inventory during selected-variant restarts:
const restart = { selector, actions, frameInventory };
```

`prepareNativeFrameSequence(words, cursor, selector, frameInventory)` also
accepts either boundary command. The inventory contains 1..4096 unique
nonnegative plain-frame IDs and equally many unsigned-16 flags. Numeric ID
adjacency, not array order, determines traversal. A missing ID, malformed
inventory, unsupported frame domain or missing terminal flag at the
4096-frame limit throws: an array edge is **not** an inferred native boundary.
Earlier prepared words, including deferred random triples, count toward the
whole program's 4096 queue-word limit. Unselected variants do not consult
frame resources or sample starts. Existing literal/`sequence2` programs do
not inspect the inventory. Inputs remain unchanged on success and failure.

Checksum-pinned evidence verifies the dispatch entries at `0x48130d`,
the single selector operands at `0x481169`/`0x481219`, inclusive queue writes
at `0x4811d8`/`0x481288`, unsigned header reads at `0x4811fc`/`0x4812ac`,
and post-release flag tests at `0x48120d`/`0x4812bd`. The resource-release
call pops its frame argument; the saved header word therefore moves from
stack-relative `+0x18` to `+0x14` before the flag test. Frame lookup adds
the resource directory's frame offset before returning the header pointer
at `0x45254f..0x452560`.

Real cat/dog BDT flags drive explicit test copies that expand forward/backward
through rendering, restart, composition and rectangle feedback. These are
synthetic boundary programs, not claims about the original action scripts.
No complete main CAT/DOG action found in the supported command subset
contained a boundary command; unsupported variants are not filtered away.

#### Selected-variant sequence preparation on restart

An explicit restart action may supply `sequenceVariants` **instead of**
the existing prepared `variants`:

```js
const restart = {
  selector,
  actions: [{
    id: 42,
    sequenceVariants: [
      [0x40000033, 100, 103],
      [0x40000033, 0x4000002f, 200, 202, 0x4000002f, 203, 205],
    ],
  }],
};
const next = stepNativeSecondaryFrames(state, slots, restart);
```

Each `sequenceVariants` entry is a nonempty mixed frame program, retaining
compatibility with earlier single-sequence entries. Sequence endpoints may be
literal or `rand2`. Record-length headers and start/end markers are omitted.
There must be 1..256 variants with at most **4096 encoded words across the
requested action**. An action cannot supply both formats; different actions
in the same inventory may use different formats.

All sequence variants receive structural validation before the selector is
read: command identity, complete operands, signed dwords and plain-frame
literal endpoints. Validation never samples random endpoints or removes
variants. Computed sequence endpoint results and the 4096 queue-word output budget are
checked only for the **selected** variant; unused random expressions are not
evaluated and unused sequences are not expanded. Runtime random expressions
remain unevaluated even in the selected program, until playback reaches them.

On restart, the shared table is consumed in this order:

1. One sample selects the variant, including a one-variant action.
2. The selected program's first sequence's random endpoints, first then last.
3. Each subsequent sequence's random endpoints in source order; literals draw nothing.
4. The next restarting slot's variant and endpoint samples.

Selection's existing signed remainder behavior is unchanged. The event's
`sample` remains the **variant-selection** sample, while the returned
`selector` includes all subsequent endpoint draws. Read-only evidence pins
native traversal to the selected script record and the single selected
payload passed to `PushScript` at `0x4807e5..0x4807f5`.

The restart still retains its rendered pair and reference, stores the newly
prepared queue with cursor zero, and defers base-frame setup until
the next update. Plain/expanded frames consume no new randomness; preserved
runtime tokens draw from the separate raw provider when reached. Another
restart reselects and prepares again, even if it chooses the same variant;
it does not reuse the previous random endpoint expansion. Repeat sentinel
999 and final completion behavior are unchanged.

Any selected preparation failure throws without changing caller state,
including earlier slots processed in that call or intermediate selector
snapshots. No partial result or fallback variant is returned. Nonrestart paths
remain lazy and do not inspect either inventory format.

Tests cover mixed inventory formats, slot ordering across wrap, repeat
resampling, literal/pre-expanded parity, unsupported unselected structures,
unevaluated unselected expressions, exact variant/frame limits and failure
atomicity. Cat/dog integration fixtures prepare their explicitly constructed
fixed-range random sequences **inside restart**, compare the selected words
with the imported literal variant, verify the final selector cursor, and keep
the existing pose/rectangle/rendering/scrubbing checks.

The original SCP action endpoint still returns literal-only prepared `variants`;
the separate sequence importer below supplies `sequenceVariants` without
evaluating their endpoints. This is a bounded frame-and-sequence restart
adapter, not general SCP preparation, native action ownership, live scheduling
or a change to the research RNG.

#### Importing frame-only secondary actions

`ScriptLibrary.secondary_action(breed_id, source, action_id)` in
[`petz/scp.py`](../petz/scp.py) prepares a complete action inventory for the explicit
restart path. The read-only endpoint is:

```text
GET /api/secondary-action/<breed-id>?source=species:CAT&action=361
```

It returns `{source, id, variants}`, which can be included directly in
`stepNativeSecondaryFrames`'s `restart.actions`. `source` and `action` must each
appear exactly once; no script-index or extra query parameters are accepted.
The source is the exact resource identifier exposed by the existing script
inspector. It does not merge breed/species resources, choose action ownership,
or fall back when an action is missing.

Preparation reuses the existing SCP decoder and `motion_frames` helper:
literal frames and literal inclusive `sequence2` ranges are accepted, including
descending ranges. Start/end markers are removed, repeated frame IDs and
variant order are preserved, and every variant must produce a nonempty stream. General
commands, random operands and empty scripts fail the **whole** action with an
action/variant-specific error. Unsupported variants are never filtered out,
because that would change the selector's native record indices.

There may be 1..256 variants, with a cumulative limit of **4096 expanded
frames across the action**. This importer budget is intentionally stricter
than supplying separately prepared variants to the restart helper. Responses
contain independent arrays and do not modify imported assets or decoder
caches. Unknown breeds return 404, malformed queries 400, and unsupported
resource/action/script content 422 through the existing logged error path.
Original selector values, restart scheduling and geometry imports remain
explicit inputs; this endpoint does not execute scripts.

Verified local fixtures are cat `species:CAT` action **361**, whose variants
expand to **514..528** and **528..542**, and dog `species:DOG` action **45**,
whose variants expand to **675..666 descending** and **695..700 ascending**.
The browser regression imports their complete actions and the matching
texture animations, then runs two passes with a native-table reselection.
It checks the retained restart pose, deferred equal-frame base, subsequent
deformation, final clearing, stable neck/rectangle feedback and exact backward
scrubbing. Equal-frame and completed states restore the original rendered
pixels. This connects real imported script content to the bounded pipeline;
it is not live action ownership, general SCP execution or original-game AI.

#### Importing frame-and-sequence secondary actions

`ScriptLibrary.secondary_sequence_action(breed_id, source, action_id)` reuses
the SCP decoder and the same exact source/action resolution as the frame-only
importer. Its separate read-only endpoint is:

```text
GET /api/secondary-sequence-action/<breed-id>?source=species:CAT&action=361
```

It returns `{source, id, sequenceVariants}`, directly usable in
`stepNativeSecondaryFrames`'s `restart.actions`. Every variant must contain a
nonempty body of literal frames, top-level `rand2` frames and/or `sequence2`,
`sequenceToEnd1`, `sequenceToStart1`
commands between `startPos` and `endPos`. Sequence endpoints may be literal
frames or `rand2` expressions with two literal signed-32-bit bounds. Runtime
frame tokens require literal signed bounds below the command threshold.
Nested expressions, other commands and empty scripts fail the **whole**
action with the variant index.
No variants are filtered, renumbered or replaced.

The `sequence_words` adapter converts decoded command names to the verified
native word format (`0x40000033` through `0x40000035`, and `0x4000002f`) and strips only the boundary
markers. It preserves literal frames, runtime random triples, duplicates, command order, signed random
bounds, reversed bounds, fixed ranges, endpoint order and variant order. It neither draws random samples nor expands
any sequence. Only the selected variant's evaluated sequence endpoints and
expanded queue are checked against the frame domain and 4096 queue-word
budget at restart. Deferred runtime results are validated during playback;
the import is not a guarantee that every possible random result is
renderable or that its resource frames are already imported. Boundary
sequences additionally need the client's explicit `restart.frameInventory`;
the read-only importer does not invent or resolve their terminal frames.

There may be 1..256 variants, with at most **4096 encoded words across the
action**. This bounds the larger mixed-program format; the same bound applies
to manually supplied restart inventories. The selected program separately
has a cumulative 4096 queue-word output budget at preparation, counting all
three words of each deferred runtime token. There is no
cumulative expansion budget at import because no expansion happens. Responses contain independent
arrays, including repeated references to the same decoded script; cached
scripts and original resources remain unchanged.

The API accepts exactly one nonempty `source` and `action`, with no selector,
seed, script index or additional query fields. Unknown breeds return 404,
invalid queries 400, and unsupported sources/actions/variants 422 through the
existing logged error handling. The original `/api/secondary-action/` contract
is unchanged, including its rejection of random operands.

Synthetic tests verify unevaluated random expressions, signed bounds, nested
expression rejection, all-variant validation, limits and independent outputs.
Installed cat361/dog45 fixtures verify the exact imported **literal**
sequences. Cat168 and dog8 verify multiple sequences; cat147 verifies a
literal-frame-only variant. Twenty browser scenarios exercise the four
sequence action inventories unchanged, with explicit fixed-range random
endpoints, and with explicit runtime random-frame variants passed through
preparation and restart, plus explicit forward/backward header-boundary
programs, preserving exact restart
cursor counts, prepared words, rendering, rectangle feedback and backward
scrubbing. The test-added random expressions and boundary commands are not attributed to the
original scripts. Live action ownership, resource merging, general SCP
preparation and random seeding remain unresolved.

#### Eyelids: opt-in native circle and iris rendering

The texture lab has an opt-in **Rendered eyelids and irises** pass.
These are not just additional skeleton frames. The original `DrawEyeball`
(`0x459ba0..0x45a569`) draws the iris, adjusts its placement against the lid
edge, then draws a colored, rotated partial circle over the eye.
`EyelidInfo::Init` (`0x46d960`) reads color/material information separately.
The pose helper remains separate from rendering. Zero-fuzz circle coverage,
rotated lid scan conversion and iris displacement are implemented for the
neutral preview camera. Automatic blinking and the live actor lifecycle remain
unimplemented; neither playroom enables this experimental pass.

To see it on a real breed, open `/textures`, enable **Apply native frame sizing**,
expand **Rendered eyelids and irises**, enable its checkbox, choose an expression,
and load the skeleton. It works in both textured and flat-color views and follows
the optional explicit head rotation/aim timeline. Frame scrubbing reconstructs the
same pixels in either direction. Expressions supply static values unless the
explicit eyelid-easing experiment is enabled; neither restores runtime state.
Closed/wide-open start from the normal slants in this UI.
Changing eye, gaze or expression controls invalidates loaded and pending previews.

The texture/individual model's `eyes` metadata identifies left/right eye and iris
balls, their render colors and the eyelid color/material. Species `[Eyes]` defaults
are CAT right/left 15/14 with irises 28/27, DOG 32/8 with irises 38/14.
A complete breed `[Eyes]` section replaces those pairs.
Eyelid color defaults to 244 (`0x46ea5f..0x46ea70`); explicit
`[256 eyelid color]` values use `EyelidInfo::Init`'s aliases before circle-render
palette aliases. Malformed or unsupported metadata fails explicitly.

Rendering details:

- `_initStaticCircleLookup`, `0x464870..0x464b95`, supplies symmetric
  zero-fuzz scanline spans. Edge coverage uses the circle integral and a
  half-pixel area threshold, not a browser arc or center-distance mask.
  The first candidate uses the circle intersection; subsequent candidates
  integrate each whole pixel separately. Large circles can trim several pixels.
  Nonzero fuzz tables additionally consume native randomness; they are used by
  the optional native eye-material pass below, not by the baseline eye raster.
- A radius `r` circle uses the native `2*r - 1` lookup size inside a `2*r`
  image extent. Supported radii are 1..64; zero-radius eyes do not draw.
  These exact eye images replace the old generic eye/iris ball draws without
  changing other body circles, depth ordering or saved models.
- `XFillCircleEx` routes the eyelid's -4 mode through
  `NormalizeAngle(128 - edgeAngle)` to `XFillRotatedCircle`, `0x4651e0`.
  Its cutoff is `trunc(2*r*closure/100) - 1`. Cutoffs below one draw nothing.
  Near-horizontal angle branches use row spans; other angles increment a
  tangent-based intersection and round it away from zero per scanline.
  DIB bottom-up rows are converted to browser top-down coordinates.
- `DrawEyeball`, `0x459c18..0x459cd4`, derives the iris offset from the projected
  eye/iris centers, applies the gaze mode below, and truncates its radial clamp to the eye radius.
  `0x45a2e3..0x45a4da` pushes the iris away from a closing lid using rounded
  sine/cosine displacement. Iris pixels are intersected with the white-eye
  circle, then the lid is drawn last so the iris cannot show through it.

The pass requires native frame sizing and neutral global actor/camera yaw.
Each eye independently respects head membership. Unsupported camera changes
fail before drawing. The baseline eye pass remains zero-fuzz and unoutlined.
Dynamic eyelid material adjustments and world-target tracking remain absent.
[State-driven eye-size offsets](rendering.md#native-eye-size-state-offsets) are available
through the explicit BallState bridge, not automatically scheduled by this inspector. Other body
coverage/depth limitations still apply; this is not a claim of complete visual parity.

##### Native eye and iris materials

Enabling **Native ball fills and fur/fuzz** together with **Rendered eyelids and
irises** selects `rasterNativeEye`. With native surfaces off, the baseline eye
images and their placement remain unchanged.

The native material pass follows the verified draw order:

1. Draw the eye's own fill/coat, fuzz and outline using the ordinary native ball
   raster. The supplied eye outline modes are 1, 2 and 3.
2. Position the iris using the existing gaze/lid displacement. Draw its fill,
   edge color, fuzz and outline through the shared parent-clipped circle path.
   Supplied iris modes 3 and 4 produce thick colored rings around their fills.
   Parent row insets protect thick eye outlines; the iris is not merely clipped
   against a generic alpha mask. Unlike paintballs, irises can draw on parents
   smaller than four lookup pixels.
3. Draw the rotated lid last, with **zero fuzz and no parent clip**, using the
   eye's already-clamped rectangle extent. It can overwrite the eye outline.
   Odd extents from fuzz clamping use their actual extent for lid coverage,
   rather than inventing a rounded radius.

`DrawEyeball` copies the iris definition's outline, fill/edge colors and fuzz,
and installs the eye as its parent (`0x459d9c..0x459dd5`). Its texture pointer
stays zero (`0x459d02`): iris texture-list entries do **not** make this native
draw sample a coat. Parent eye coats still work, and flat/textured toggles
invalidate the eye image cache. Iris-only coats are not requested by the eye
pass. The iris is drawn directly when the lid is open (`0x459de5`), or after
lid displacement (`0x45a4e4`).

The final lid draw clears fuzz and the parent pointer, sets outline mode -4,
and calls the rotated-circle path (`0x45a525..0x45a55e`). The exported eyelid
`material` value is retained; no unverified dynamic effect is inferred from it.
Eye surfaces preserve fuzz padding and native offsets when placed on the body;
they are not stretched back into the nominal radius square.

When paintballs are enabled, the eye pass reuses the prepared parent surface
including its markings, instead of rerasterizing a clean eye. This preserves
the native order: parent circle (`0x4596ae`), parent paintballs (`0x4596df`),
then `DrawEyeball` (`0x459705`) with iris and lid. Iris and lid composition
copies the parent's pixels; it does not mutate the cached parent surface.
Markings remain visible outside the iris and open lid and are covered by a
closed lid. Hidden eyes do not draw or request paint-only coats.
Iris-parent markings are retained in the model but skipped with the eye pass,
matching native dispatch rather than rejecting the model or painting the iris.
The main loop compares both iris IDs at `0x459414..0x459426` and jumps to the
next ball at `0x459799`, bypassing ordinary ball/paint rendering. `DrawEyeball`
draws clipped iris/lid circles directly; its open and closing paths return
after those draws (`0x459de5..0x459df2`, `0x45a55e..0x45a56b`) without an
iris paintball pass. Skipped marks request no coats, retain their original
definition indices and shaded material rows, and produce null prepared paint
frames without advancing persistent texture offsets. Eye-parent paint still
draws normally. With the separate eye pass disabled, standalone iris balls and
their marks remain available for inspection. Malformed marking data still fails
validation; dispatch suppression does not sanitize invalid definitions.

Tests cover exact thick-ring pixels, tiny parents, all eight fuzz levels,
fuzz-capped extents, parent row insets, lid precedence, original-resolution eye
coats, texture requests, image-cache invalidation, replay and exact baseline
opt-out. The supplied eye/iris fuzz values are zero or negative (clamped to
zero); positive fuzz is covered with explicit synthetic fixtures.
The animation-1 browser fixture covers all 32 breeds and 704 frames: all
**1,408 eye images** differ from the unoutlined baseline, and **273,920
closed-lid pixels** retain the lid color with no iris leakage. Existing paintball
and original coat-texel counters remain unchanged.
Layered-highlight eye parents and clipped iris modes other than -1 or integer
thickness modes fail explicitly. Dynamic
palette/material changes and full native viewport/depth scheduling remain open.

**Iris direction mode** exposes the recovered native gaze stage:

| Native mode | Preview choice | Offset before radial clamping |
| --- | --- | --- |
| 0 | Original animated iris position (default) | Projected iris center minus eye center |
| 1 | Add explicit native eye offset | Animated offset plus the X/Y eye-target channel outputs |
| 2 | Center before eyelid adjustment | Zero, discarding the animated offset |

`DrawEyeball`, `0x459c4f..0x459c7e`, reads mode from BallState+0x88.
Mode 1 adds BallState+0x80/+0x84, corresponding to actor+0x3238/+0x323c;
mode is actor+0x3240. Mode 2 zeroes both offsets before continuing.
Only those three modes are exposed; unknown modes fail rather than receive
invented semantics. Offsets are native drawing units (right/down positive),
not browser CSS pixels or world targets.

`irisGazeOffset` in `web/eyelids.js` performs this stage without modifying
the source offset or gaze settings. `BaseTexturePreview` accepts an optional
`gaze` alongside `eyelids`, for example `{mode:1,x:12,y:-4}` or `{mode:2}`.
It requires the native eye pass, precomputes each eye's adjusted offset from
the final frame geometry, and validates all active-eye frames before playback.
The original iris-ball geometry and all non-eye parts, including breed ear
attachments, remain unchanged. Later mutation of a caller's gaze object
cannot change a prepared preview.

`gaze` also accepts a timeline with one explicit mode object per model frame.
Empty, short, sparse or null-entry timelines fail before playback. Each entry
is applied to that frame's final geometry; mutating the input timeline or its
objects after construction cannot alter cached eye pixels.

Mode-1 input offsets are restricted to -32767..32767; combined offsets must
also fit the existing overflow-safe iris raster domain. Centering does not
bypass closing-lid displacement: for radius 10, closure 80 and lid angle 0,
the centered iris is subsequently displaced to `[0,6]`. Likewise adding
`[-30,40]` to an animated `[30,-40]` yields `[0,0]` **before** clamping, not
a shift applied to an already clamped iris. Both cases have exact regressions.
Browser checks cover all 32 breeds' gaze raster pixels after head rotation,
immutable option capture, pending-load cancellation, invalid inputs, backward
scrubbing and restoration of the default animated position.

**Aim iris offsets from zero using native eye channels** adds optional
mode-1 channel dynamics. `irisAimTrace(initial, target, frames)` in
`web/eyelids.js` accepts explicit `{x,y}` pairs and 1..256 updates, retaining
independent X/Y velocity. It emits `{mode:1,x,y}` entries after each update;
the first frame is not an extra pre-update sample. Inputs/frames do not share
mutable state. Both coordinates are bounded to -32767..32767.

Native evidence:

- `InitScriptSprite`, `0x47cf23..0x47cf76`, initializes linear
  `eyeTargetX` at actor+0x910 and `eyeTargetY` at +0x9c8, using
  `SetDefaultAimRate(1000,1,90,0)` for both. The names are stored at
  `0x64330c` and `0x643300`; reset targets are zero.
- The shared aim arithmetic converts this to rate 10, acceleration 10,
  damping .9 and braking 0. These are linear channels, not normalized angles.
- `UpdateFudgers`, `0x485cb0..0x485d08`, reads the current outputs from
  actor+0x3238/+0x323c, conditionally advances the corresponding Fudgers and
  writes the results back to those fields.
- From zero toward `(35,-23)`, the first three post-update outputs are
  `(10,-10)`, `(20,-23)`, `(35,-23)`. Native capture considers the retained
  velocity, so the final X snap is 15 despite the velocity limit of 10.
  This is not a generic constant-speed interpolation.

The inspector captures the requested target/aim flag before loading, reports
current offsets and the target separately, and precomputes a deterministic
timeline for backward scrubbing. It starts from zero offsets/velocity and
performs exactly one explicit aim update per preview frame. Disabling it
restores the existing static-offset behavior; animated and centered modes
ignore the optional aim setting. Browser checks cover these controls,
pending-load invalidation and actual per-frame eye raster output across all
32 breeds, retaining the ear and saved-copy regressions.

Further target research establishes that `SetHeadTarget` stores the projected
head-point-minus-target differences as float32, and the constant at `0x5aa910`
is **-1.0**, applied when actor+0x3048 is set. Its semantic flag name remains
unproven. The conversion at `0x594300` imports `_ftol`; the signed
multiply/shift sequence at `0x480dbd..0x480dd4` implements negative integer
division by ten with truncation toward zero. A separate arithmetic check
covered 212,889 signed samples, including INT_MIN/INT_MAX and quotient
boundaries. This does not implement the full projected-target/head-angle path.

This is a rendering/channel experiment, not automatic gaze. `SetHeadTarget`
also converts actor/screen coordinates, updates head channels and uses live
flags; the original look opcodes remain unsupported rather than being reduced
to this one operation. `CalcEyeDir` rotates and averages eye-basis vectors;
its name alone does not establish world-target conversion.

`eyelidPose` in `web/eyelids.js` implements the independently recovered
pose portion (`0x459df3..0x45a2df`) for explicit raw eye rotations, optional
head rotation and neutral global actor rotation:

- Both eyes contribute their rotated up and across basis vectors. Components
  are averaged with truncation toward zero (`0x45b3c0`), not selected from
  just the eye currently being drawn.
- Closure is clamped to 0..100. Zero bypasses the lid pass entirely.
- Up-vector inclination selects the up/across edge-angle calculation at
  absolute thresholds 64 and 192, with integer interpolation between them.
- Slant is mirrored between left and right and reduced as closure increases.
  Adjusted slants of absolute value at most 9 enter a separate compensation
  branch using the across-vector inclination.
- Positive small-slant corrections can also increase closure. The native
  single-precision multiplier at `0x5a9598` is preserved; the result is rounded
  away from zero. Final inclination compensation clamps nonzero lids to 1..100.
- The result is an adjusted closure and normalized edge angle, **not** the
  percentage of pixels covered. Conversion to pixel height and native circle
  scan conversion are later operations.

This can produce asymmetric results even from symmetric inputs. For neutral
eye bases and normal targets (closure 20, slant 10), left output is closure 25,
angle +8, while right is closure 20, angle -8. Do not "correct" that asymmetry
by replacing the native small-slant branch with generic easing.

`CharacterSprite::EyesNormal` through `EyesTired`
(`0x4b74d0..0x4b7648`) set the following Fudger **targets**:

| Expression | Both closure targets | Both slant targets |
| --- | ---: | ---: |
| Normal | 20 | 10 |
| Closed | 100 | Unchanged |
| Wide open | 0 | Unchanged |
| Sad | 30 | 40 |
| Mean | 30 | -40 |
| Pleased | 65 | 20 |
| Tired | 70 | 10 |

The initialization strings identify +0x630/+0x6e8 as right/left eyelid
height and +0x7a0/+0x858 as right/left tilt. These named CharacterSprite
methods do not establish SCP opcode semantics by themselves.
The **Native eyelid pose probe** on `/textures` copies expression targets
into explicit static inputs and reports the calculation. It does not animate
the Fudgers, draw pretend lids, infer saved expressions, or change pet storage.
Malformed input clears the previous result and produces an explicit error.

`PetSprite::HandleBlinking` (`0x51d770..0x51d8cb`) is separate again:
when its countdown expires it stores actor+0x322c, assigns both closure
outputs 100, and schedules `(rawRandom >> 2) % 2 + 2`. On reopening it copies
that single stored value to both eyes and starts with
`(rawRandom >> 2) % 100 + 30`. Positive countdowns only decrement and return;
the next zero-count call changes state. Reopening also has additional
shell/actor/brain-dependent branches, implemented by `stepBlink` in
`web/eyelids.js`:

- The primary PetSprite vtable is `0x5b7e28`, confirmed by its constructor
  at `0x4cfb23`. Slots +0x2b8, +0x310, +0x4f0 and +0x820 resolve to
  `percentChance`, `AreWeAsleep`, `HandleBlinking` and `MapAndPlayPetSound`.
- When the special flag at actor+0x3e35 is set, shell+0x30 is nonzero and
  the pet is awake, reopening dispatches sound type **10**, then independently
  samples a 50% chance to double the countdown and a 5% chance to clear
  the flag. The flag's behavioral meaning and sound's name are not established.
- Otherwise, fullness >=98 **or** fatness >=90 allows a 10% chance of
  dispatching sound type **4**. These are XBrain records 1 and 2 respectively.
- Chance tests use `(rawRandom >> 2) % 100 < percent`, not an inclusive
  boundary. Sound dispatch occurs before the special-branch chance draws;
  the explicit callback can consume randomness before those draws.

`stepBlink` accepts explicit state/context and random/sound callbacks. It
returns new state without mutating its inputs. Callback errors propagate;
external sound/random side effects cannot be rolled back.

Enable **Apply native blink layer (explicit timing)** within **Rendered eyelids and irises**
on `/textures` to preview a deterministic frame-aligned timeline. Each frame
performs one controller update; the initial phase is open. The initial countdown
defaults to 4, and explicit raw close/reopen samples (0..32767) are repeated
at each transition. With both samples 0, zero-based frame 4 closes with
countdown 2 and frame 7 reopens with countdown 30. Backward scrubbing reproduces
the same pixels. Timing changes invalidate any loaded or pending preview.

This bounded trace fixes the special flag off and fullness/fatness to zero,
so it emits no audio. It does **not** use the script VM's research RNG as a
native random generator, infer saved eye state, or establish the original
actor's update/draw scheduling or blink initialization. Blink-only mode does
not advance intervening eyelid Fudgers; the separate explicit experiment below does.
During a positive countdown the original controller does not reassert closure
100; live Fudger updates may therefore affect it. Blinking remains opt-in in
the texture lab, not autonomous pet behavior in either playroom.

Native call-site inspection establishes these narrower facts:

- `PetSprite::RunUpdate` receives the Host subobject, subtracts `0x3430`
  to obtain the primary actor, and calls `HandleMiscEnvironment` at
  `0x4d315f`, then `HandleMiscLayering` at `0x4d3169`. The latter calls
  `HandleBlinking` first. Petting and biorhythm handlers occur later in
  this path; other paths can bypass this block.
- `UpdateFudgers` is primary-vtable slot +0x124. It reads the current left
  closure output at +0x322c and right output at +0x3228, conditionally calls
  `Fudger::InternalUpdate`, and writes the resulting outputs back
  (`0x485c6a..0x485cb6`). Thus a prior blink output can become a Fudger input;
  these are not independently stored visual overlays.
- Fudger updates also occur through `PopScriptLight` at `0x48261a` and the
  script-processing call site at `0x485167`. A controller-only timeline does
  not reproduce these additional updates. Complete ordering against script
  advancement and drawing still needs reconstruction before live integration.

#### Verified normal-update eyelid slice

The dependency-free `petEyelidUpdateTrace` research helper in
[`web/eyelids.js`](../web/eyelids.js) reconstructs a narrower sequence:
**blink, then explicitly supplied state-script attempts**, not one Fudger step
per rendered frame. This is separate from the texture lab's unchanged
aim-before-blink experiment below; neither is enabled in the playrooms.

Read-only inspection of the supplied executable (image base `0x400000`, SHA-256
`908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab`)
establishes the following:

- After the normal-path layering/blink call, `RunUpdate` reaches the state
  machine at `0x4d31c2..0x4d31ce`. Host+`0x8d0` is primary+`0x3d00`.
  Its vtable at `0x5b7dc0` maps slot +`0x10` to `UpdateState` (`0x48fd00`),
  which dispatches through slot +4 to `PetSprite::Dispatch` (`0x4d33c0`).
  That calls `SBehaviorRegistry::DispatchState` at `0x4d33e5`.
  For a concrete state call site, `StateMaltoscript::Execute` invokes the
  pet's script wrapper at `0x50502a`. This does not mean every state calls it.
- `PetSprite::PopScript` (`0x4d35d0..0x4d3613`) compares actor+`0x3e18`
  with shell+`0x368`. Equal values return true without calling the base
  script processor or writing its output-result pointer. Otherwise it calls
  `ScriptSprite::PopScript`, writes that result, and stamps the shell tick
  only if result bit 0 is clear. It returns false even if bit 0 is set.
  Completion therefore permits another base-script call that tick; the guard
  is not an unconditional "once per frame" rule.
- The base script path updates Fudgers at `0x485167`. Eye outputs modified
  by the earlier blink become the current values for the enabled aim channels.
  Skipping a script attempt does not undo or suppress the separate blink call.

The helper takes initial/target eye values, an ordered array of
`{shellFrame, scriptResults}` updates, and explicit
`{lastScriptFrame, initialCountdown, closeSample, reopenSample}` options.
Each script-result entry represents an attempted wrapper call with a supplied
base-call result; a gated attempt ignores it and reports `skipped: true`,
`result: null` (no output write). Snapshots include eyes and velocities after
blinking, after each attempt, and at the end of each update, plus the retained
stamp/countdown/transition. Inputs and snapshots are not mutated or shared.
Signed 32-bit ticks/results, dense arrays, 1..256 updates and at most 32 attempts
per update are required. Zero attempts still permits one blink-controller call.

This bounded projection assumes fixed targets, all four default eyelid aim
channels enabled, initial zero velocities, a stable shell tick during each call,
and the same sound-free blink context as the existing preview. It does not
execute scripts, infer their results, replay intervening handlers or recover
actor initialization. With neutral eyes, countdown zero, random samples zero
and one non-completing script call on each distinct tick, closure outputs are
`83, 51, 39, 20`; the unchanged aim-before-blink experiment starts
`100, 83, 51, 20`. Both use the same aim/blink kernels.

Renderer regressions cover that distinction, completion-bit retries, same-tick
skips, no-script updates, signed tick rollover, velocity feedback, independent
snapshots and budget/input rejection. The opt-in standard-library native
landmark tests read the original only as data, without Capstone or native execution:

```powershell
$env:PETZ_GAME_DIR = 'D:\Others\Petz 5'
python -m unittest discover -s tests -p test_eye_update_order.py -v
```

These pin vtables, calls, state-machine offsets, stamp branches and eye-output
read/write sites to the verified executable revision. They do not prove dynamic
gameplay parity. Earlier handlers, state transitions, `PopScriptLight`, live head
and iris target inputs, exceptional update paths and drawing cadence remain
outside this slice. Live head/eye integration is still blocked on those traces.

#### Explicit eyelid easing and blink feedback

**Advance native eyelid Fudgers (explicit frame order)** on `/textures`
adds the native linear aim solver to the eye preview. It starts both closure
outputs at 20, both slants at 10 and all four velocities at zero. The selected
expression becomes a target instead of an instantaneous pose. These are
explicit experiment inputs, not reconstructed saved or initial actor state.

Each preview frame advances the four eye channels, then optionally performs
one blink-controller update. The blink's closure outputs feed the next
frame's aim inputs; velocities are retained across closing and reopening.
This is an explicitly chosen sequence of recovered operations, **not a claim
that every native rendered frame runs them in this order**. Disabling easing
preserves the previous static-expression and blink-only behavior. Input
changes cancel pending/loaded previews, and scrubbing is deterministic.

Verified controller details:

- `InitScriptSprite`, `0x47ce73..0x47cf1e`, initializes both closure channels
  as linear FudgeMode 0 with `SetDefaultAimRate(5000, 3, 90, 0)`, and both
  slant channels with `(1000, 3, 90, 0)`. The rates become 50 and 10 per
  update; acceleration is rate/3, damping 0.9, braking zero.
- The later `XTrans`/`YTrans` setup reuses +0x858, but the final write at
  `0x47cfbe` restores rate 1000, acceleration 3, damping 90 and braking 0.
  `InitFudger` (`0x469b10`) writes the linear/circular mode only. No inferred
  meaning is assigned to those reused names.
- The constructor (`0x469a40..0x469b0e`) initializes velocity to zero and aim
  enabled, with bounds INT_MIN through INT_MAX-1. Closure reset targets are
  30 and slant reset targets zero in this setup; reset targets are distinct
  from the preview's selected expression and explicit starting values.
- Linear aim uses direct target-minus-current at `0x469e89`, without angular
  normalization at `0x46a16a..0x46a188`. The shared `advanceAim` kernel in
  `web/motion.js` retains the existing yaw/head solver's stopping-distance,
  capture, acceleration, signed half-away rounding and damping arithmetic.
  Yaw/head callers still apply their original difference and normalization rules.
- `eyelidAimTrace` in `web/eyelids.js` accepts explicit initial/target values
  and 1..256 updates, optionally with the existing explicit blink timing.
  Initial/target closure inputs are limited to 0..100; resulting closures are
  not prematurely clamped. Slants must remain in the eye renderer's -128..128
  research domain. Later actor-specific limits/modes and other Fudger modes
  are not simulated.

Exact regression fixtures from the recovered arithmetic:

| Experiment | Successive output values |
| --- | --- |
| Closure 20 toward 100 | 37, 69, 81, 100 |
| Closure 20 toward 0 | 3, 0 |
| Slant 10 toward 40 | 13, 19, 28, 33, 41, 45, 45, 42, 40 |
| Normal targets, default blink timing, closure frames 4..7 | 100, 83, 51, 20 |

Slant overshoot is intentional, not a generic ease-to-target replacement.
The blink can remain in its holding phase while a subsequent aim update
reduces closure. All 32 breeds are checked against equivalent per-frame
static eye states in flat and textured rendering, alongside exact UI
timing, overshoot, backward scrubbing, opt-out and save/audio isolation tests.

The live scheduler has another gate: `PetSprite::PopScript`
(`0x4d35d0..0x4d3616`, exclusive end including RET, primary slot +0x4a0) skips script processing when
actor+0x3e18 equals shell+0x368. Otherwise it calls `ScriptSprite::PopScript`
and records that shell field only when result bit 0 is clear. State-machine
handlers call this wrapper. This further prevents treating one rendered
frame as an unconditional native Fudger update.

This wrapper is reconstructed as `createNativeFrameUpdate(...).popPetScript(output)`
in `web/native-frame-update.js`, around the existing mutable command/frame pipeline.
Its boolean return means **skipped**, not action completion: a skipped call leaves
`output.value` untouched. An executed call stores the frame-result mask there,
then rereads the shell tick only if primary completion bit 0 is clear. Completion
therefore permits another state-machine dispatch in the same tick; a target-only
mask of 2 does not. `world.getPetFrameUpdateTick(actor)` must supply actual
shell+0x368, and `actor.execution.field3e18` must already be initialized. Missing
clock/state or asynchronous callbacks fail explicitly; this does not invent a
clock or initialize an actor. Tests compose the gate with real mutable script
queues, reference counters and completion insertion, including rollover and
side-effect ordering. The recovered shell update supplies the original
counter increment at `0x4f35ae..0x4f35c0`, within `0x4f3550`, before admission
logic at `0x4f2be0` and world actor dispatch at `0x4cdb10`. See
[native shell and actor update ownership](#native-shell-and-actor-update-ownership).
The main game still needs authoritative actor construction and reached world/AI
services; its existing browser loop is not silently substituted for this native
schedule.

At research seed 1, DOG 260 reaches action 269 variant 1's `lookAtRandomPt0`;
DOG 1542 reaches action 1609 variant 1's `lookAtUser0`. Both fail explicitly,
without playing a partial trace. The regression check then plays DOG 133's
exact 15 sniff frames to verify that unsupported idle commands do not break
the existing runner.
