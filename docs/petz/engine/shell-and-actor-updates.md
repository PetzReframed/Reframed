# Native shell and actor updates

[Documentation](../../README.md) | [Engine](README.md)

How the port composes the original Application, its shared actor world and the browser platform owners, and how one native update walks the actors. It also records main-window limits, plan and state re-entry depth and small guards found while running the real page.

The main game entry composes the native Application, shared actor world and
browser platform owners. See the [Petz testing guide](../testing/README.md) for coverage of startup, gameplay and persistence.

## Native shell and actor update ownership

[native-application-construction.js](../../../web/petz/native-application-construction.js)
owns the original 0x48-byte Application storage, listener and command vectors,
CRT registration and destructor sequence. Application `+1c` refers to the world
controller; the update wrapper obtains the separate Shell through its native
global accessor. [native-world-controller-construction.js](../../../web/petz/native-world-controller-construction.js)
constructs the four-byte controller and its five shared reference rows, with
the original link and retirement ordering. The browser message-loop owner in
[browser-native-runtime-loop.js](../../../web/petz/browser-native-runtime-loop.js)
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
The port adds Petz 4's Playpen after Transitory, before the catalog is loaded
([The Playpen](../world/playpen.md#the-room)).

With Control and Shift both held while the game starts (GetAsyncKeyState, high
bit, in `402570` after the splash), the original asks whether to restart the
Petz Registry: strings `0x1591` ("Restart Petz Registry") and `0x1592` in a
MessageBoxA of style `0x2131` (OK and Cancel, Cancel the default), and
CDataFile::ZapKeys `477aa0` on OK. The
port answers Cancel without showing the box, so the game starts as with no keys
held; no other message box is answered this way. It reads both keys and loads
both strings as the original does.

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
Editor mouse distribution `1000f030` screens the live Oberon registry into an
owned temporary snapshot and sends every accepted mouse to the first Lair,
without consuming RNG. It reloads that Lair before each child callback and
releases the Match and vector on native failure. Tests include registry changes
during callbacks and an empty or null first Lair.

Temporary entry `1000c510` constructs and publishes the drawing port, registers
the Application listener and initializes the Horizon with the original owner
and exception ordering. The Horizon is registered, removed and only then
stored on the Area. Custom-scene mode 22 skips the drawing port and listener.
The caller preserves the mode-specific sequence of scene loading, object
state, wizard page and backdrop operations. With no saved state, `1000cba0`
resets the original Horizon points, deletes owned outline children, clears
history and strings, restores default parameters, and reads the scene name
and wizard-page options through CDataFile. Tests cover populated owners,
captured imports, native failure prefixes and stable ownership across repeated
resets. Positive-size saved data still reaches an explicit stream/deserializer
dependency (`1000cc1e`/`1000d910`). ShowPage `1000ff00` handles metadata
capture, native title formatting, placement, window replacement and mode-22
closure. Modeless wrapper `10017010` preserves the typed error catch; dispatcher
`10015c30` supplies page-zero initialization and icon painting. The hidden
control 4974 still participates in painting: its rectangle locates pixels drawn
from the module's Film cache through the Editor drawing port. Other page and
command children remain explicit where recovery is incomplete.

The browser adapter uses the original 21 page templates (252–272) and menu
206. Modeless creation returns a window handle synchronously, leaves the game
owner enabled and defers painting until ShowPage publishes the current window.
Page replacement retires child controls between `WM_DESTROY` and
`WM_NCDESTROY`. A hidden Windows oracle and an offline browser test check this
order, initialization-time destruction, combo selection, menu checkmarks and
Escape handling, nested modal ownership and complete handle cleanup.

Backdrop `1000f300` implements all nine original placements and captured
imports, surface publication and exception ownership. It uses native file or
memory BMP loading, palette/depth checks, scaled or unscaled drawing and real
DIB pixels. Original-wallpaper tests check palette output and owner retirement.
The validator's JPEG-header dependency and oversized error-filename copying
remain explicit; this coverage does not establish JPEG import, scene editing
or saved-scene export.

Editor update `1000c030` runs the inherited Area phase before its own object
updates, interaction selection, pending deletion and ambient checks. The
12-byte automatic owner spans suspended native work. Timer comparisons use
unsigned GetTickCount elapsed time; after more than one second, four raw CRT
random draws feed the original ambient probabilities. Tests retain rollover
behavior, captured callbacks, skipped shifted rows and stale vector tails.
Unrecovered interaction, object-animation and named-sound children remain
explicit when reached.

Outline and Horizon use actual module tables and owned vectors. Horizon
`100039f0` interpolates 1,024 columns from its points and passes every eighth
height to the existing SurfaceMap setter. Outline initialization uses native
LoadInfo, bounds and diagnostic RNG draws. Show/hide and deletion use the
existing scene membership and Alpo ownership paths. `SaveObjectState1000c890`,
`RestoreObjectState1000c980` and selection `10011680` use the original category
order, live pointer reloads and one-byte options. Keys use the module-owned
`Playscene State` prefix, scene name, scene index and object index. Tests cover
real shared pointer storage, callbacks that change rows, native allocation
failures and cleanup.

Exit `1000c730` saves custom-scene object state, captures active metadata text
and window placement, closes the window and menu, disables the renderer
surface flags and releases temporary owners in the original order. Custom
mode 22 and non-advanced cleanup have complete defaults; advanced state
serialization (`1000ca80`/`1000cd50`) is still an explicit dependency. The
inherited DownloadArea exit stops sound before the Area cleanup. Tests use a
real Horizon and the actual saved-pet query, and retain the original failure
prefix when a child operation fails.

The browser control adapter sends `WM_GETTEXTLENGTH` through an installed
Edit procedure. A real offline browser test drives original edit controls and
the recovered CString reader `491360` with empty, short and 850-character text,
then checks exact saved text and complete owner cleanup. The text check remains
a component test; public initial-page acceptance is separate.
The production page passes Go To > Editor in both main and worker runtimes
The production page passes Go To > Editor in both main and worker runtimes
using ordinary player input. It opens original modeless template 252 at page 0,
runs its native initialization and painting, opens Advanced with the original
On/Off commands and one checked row, and dismisses that menu with Escape. The
recorded runs continue for 22 ordinary updates while retaining page 0 and its
dialog, with zero automatic frames, active paint owners or display leases and
no page, worker or runtime errors. This does not establish later page traversal,
file import, scene editing, saved-scene export or complete Editor shutdown.
See `tests/petz/check_browser_native_editor.py` and
[Playscene Editor checks](../testing/playscene-editor.md).

Editor custom-scene SurfaceMaps retain their canonical module table at
`1002042c`. DownloadArea teardown recognizes that identity and runs the shared
SurfaceMap destruction, freeing its three backing buffers and then the owner.
The original deleting thunk `1000c010` calls `SurfaceMap::~SurfaceMap` at
`4eb1f0`, then `PetzDelete` at `463fe0` when the deleting flag is set. Unknown
tables still require explicit dispatch. The earlier initial-page checks above retain
their narrower scope; see [File-menu player transfers](../../testing/backup-and-restore.md#file-menu-player-transfers).

The custom Editor loader `1000bdc0` and initializer `1000be40` also have component
coverage. Its dimensions-based SurfaceMap constructor retains original copies
and frees the original game's lost temporary inputs, as documented in
[its bug page](bugs/original/empty-surfacemap-leaks-its-temporary-buffers.md).

The Goto menu coordinators `408db0` and `408c90` use original menu resource 122,
owned native strings and bitmap lookup. Component tests exercise rebuilding,
catalog quotas, custom scene name overflow, cleanup and failure prefixes.
The main page owns the native Application runtime and passes bounded startup
checks in both browser runtimes, including the bounded public Editor initial
page and menu flow above. The Editor's describe-and-save workflow is accepted
([Editor: describing and saving a playscene](../world/playscene-editor.md#editor-describing-and-saving-a-playscene));
opening and object editing remain separate.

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

Physics collision collection asks each candidate its own speed virtually
(`4aa1c8`: `call [eax+27c]`; `fcomp` with 1.0 at `5a9540`) and keeps only peers
slower than 1.0. Most Alpo tables answer `420b50` (`+3bd0`); the Flowers
butterfly, Surprise bubble and Red Toy Car answer their module constants (1.0,
1.0, 10.0), so physics never treats them as surfaces. The port answers these
three through `nativeFamilyRoomToyModuleSpeed` in physics, pet locomotion, the
pet `+324` target-speed measure, Snowball and Easter Egg collisions and the
butterfly landing choice (`tests/petz/native-alpo-physics.test.mjs` and the module
tests read each root's `+27c` from the original module).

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

Ledge and sharpening plans use their complete native coordinators in the
shared goal/state dispatch. The source ranges below include the final return
and exclude alignment bytes; registry numbers are decimal.

| Registry entry | Original coordinator | Implementation |
| --- | --- | --- |
| Plan 5, BeOnLedge | `5537e0..553ed8` | [native-plan-be-on-ledge.js](../../../web/petz/native-plan-be-on-ledge.js) |
| Plan 78, SharpenClaws | `567440..567a7a` | [native-plan-sharpen-claws.js](../../../web/petz/native-plan-sharpen-claws.js) |
| State 6, turn | `5277f0..5278d2` | [native-pet-state-turn.js](../../../web/petz/native-pet-state-turn.js) |
| State 43, ledge entry | `5215e0..521791` | [native-pet-state-ledge-entry.js](../../../web/petz/native-pet-state-ledge-entry.js) |
| State 44, wall jump | `521840..521a42` | [native-pet-state-wall-jump.js](../../../web/petz/native-pet-state-wall-jump.js) |
| State 47, ledge jump | `5224a0..5227cf` | [native-pet-state-ledge-jump.js](../../../web/petz/native-pet-state-ledge-jump.js) |
| State 48, on ledge | `5228b0..523e36` | [native-pet-state-on-ledge.js](../../../web/petz/native-pet-state-on-ledge.js) |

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
[the verified breed implementations](../../../web/petz/native-breed-friendly-expression.js),
including Calico/Mutt random targets and the Alley Cat trait update. Canonical
Pet/Cat/Dog tables retain `4b74d0`; breed overrides are not replaced with that
base body. Complete-body hashes, registry descriptors and common slots across
all 32 original breeds are pinned in
[test_native_goal_ledge_sharpen.py](../../../tests/petz/test_native_goal_ledge_sharpen.py).
Shared-heap regressions cover Sink selection, retained ledges, event replacement,
allocation failure, captured callbacks and the unchanged-output fall-point
branch. These integrations still fail explicitly at unrecovered state or child
virtual dispatch; they do not establish coverage of every ledge interaction.

The contained browser windows supply client-to-workspace coordinates and client
rectangles to the native input wrapper. Placement and maximization use the same
live geometry as window rendering; native POINT/RECT storage and the input
wrapper's views are both supported. Tests exercise input after moving a window,
negative coordinates and retired window handles.

[native-world-update.js](../../../web/petz/native-world-update.js) reconstructs the outer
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

[`browser-surface-platform.js`](../../../web/petz/browser-surface-platform.js) provides
the reached 8/24-bit uncompressed surface storage and Canvas publication using
the shared heap. It preserves DWORD row padding, top-down/bottom-up order,
RGBQUAD palette colors and ownership, while converting published pixels to
browser ImageData. Compatible bitmaps use a private 24-bit buffer. This follows
the [asset conversion policy](../../setup/assets-and-running.md#asset-conversion-policy);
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
`/api/native-sound-resources/{cat|dog|common}`. The `common` packet also
carries the 18 WAVs embedded in the base module `Petz 5 Rez.dll`. These are the
cursor's `FO_COMEOUT*`, `FO_FFTGESTURE*`, `FO_PETCHFUR*`, `FO_PETFUR*`,
`KISSKISS1/2` and `WHISTLE2` sounds. FindResource (`442300`) searches the base
module (`globals+518`) before the WAV module vector. Paths such as State 72's
`\Art\Sprites\Toyz\Curs\Sounds\kisskiss1.WAV` therefore resolve there. The
module registry merges these rows into the canonical Rez module that other
packets register. Before this, the first natural conception stopped on
sound-file-not-found. Production's `reportSoundPlaybackError` records
`sound-playback-error` in the application diagnostics and returns normally,
so a sound that is still missing follows the native catch continuation and
skips playback (`tests/petz/test_browser_native_application_sound_errors.py`). Test
fixtures that throw on it are deliberately strict. The original shell's separate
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

`browser-palette-platform.js` supplies explicit system colors, by default the
measured Windows 11 `GetSysColor` values (`WINDOWS_SYSTEM_COLORS`; production
no longer reads the browser's CSS system colors, see
[Native application palette](rendering.md#native-application-palette)),
preserving the original application PALETTE bitmap and native palette
transforms. Its truecolor profile follows measured Windows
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
re-admission follows the original countdown. Every phase0 actor passes in the
actual ENV probe. The ENV update clears Shell +1, runs the inherited Area
update, then synchronizes the background and handles ambient and timed events.
All actor updates, Milk's LightFrame hold geometry and weather controls
pass, reaching original foreground drawing after the backdrop blit. Cursor
initialization and original weather-particle updates have source-backed routes.
Weather-maker teardown recovers RainMaker4f0d60 and SnowMaker4f12e0, their
scalar deleting wrappers, WeatherMaker4f0aa0 and particle destructors. Makers
conditionally delete owned particles, reload the live vector/count after each
child callback, then release vector and Alpo ownership. Native exception tests
check base unwind without inventing cleanup of unvisited children. Fresh makers
and constructed rain/snow particles return heap allocations to baseline; the
Area controller clears each maker pointer only after deletion returns. These
component checks do not establish complete application shutdown.
The Adoption packet contains39 rows and15,110,724 source bytes, including the
Cursor sound-name table. The shared Adoption fixture completes the room
transition and one full `updateWorld()` frame in all three modes, in Node and
fresh Edge. It paints the original room, controls, text, particles and toys.
All three modes also complete 20 actual top-level `update()` calls. The empty
adopted-pet registry permits the admission check to complete without inserting
a pet; the countdown resets to 80/120/120 and the pet's attachment remains
outside the active Adoption Area. Modes 1/2 play the second original ambient
sound at tick 20. Populated-roster admission and sustained room behavior remain
separate from these startup checks.

The complete ENV RunUpdate `10002dd0..10003132` includes timed butterfly
admission. Every twentieth tick, strict expiry of the initial `tick+2400`
deadline schedules another 2400 ticks and takes a 10% gate. Fewer than two
available direct children with adjective 2 equal to 3 permit `Flowers.toy`
selector 1 to load, initialize and enter just outside a screen edge. Predicate
vectors, eight unwind states, captured random callbacks, late automatic-input
reads and live root/current-area reads follow the original body.
`native-adoption-butterfly-original.test.mjs` checks actual room entry and
resource admission, 20 complete butterfly Host updates, then explicit native
removal and destruction of the actor and film. Its timer and five caller draws
are controlled and its inherited Area pass is isolated; later random draws and
Host updates use native defaults. It does not establish an unforced public
spawn. See [Adoption Center inventory](../world/room-contents.md#adoption-center-toys-adoption-controls-and-notice-board-owners)
for the focused/source results and precise acceptance scope.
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
Application-owned startup and bounded populated sessions have integration
coverage; see [startup and ownership](../testing/native-components.md#startup-and-ownership). Sustained
gameplay and broader recovery remain separate acceptance requirements. Dedicated
saved test-male-cat tests also cover native roster scanning, coordinator admission,
55 shared Family Room updates and disposal.

Single-species production startup follows the recovered `441950`
GetPetzString route for the species-specific menu label (`0x1c01`, 50 bytes)
and display-acquisition failure message (`0x20b8`, 512 bytes). The default
reads the current Shell `+518` module through the existing string service or
native LoadString adapter; explicit address overrides retain precedence. This
repairs a missing port dispatch, not an original-game defect. Catz-only and
Dogz-only worker profiles reach their exact two-toy Adoption inventories and
close with zero owners. Their modes come from actual installed resource
availability, without assigning Shell fields or treating the written `Run Mode`
option as a selector. See [single-species startup verification](../testing/startup-and-loading.md#single-species-production-startup).

**Two copies of one pet at startup (`4d93d0`).** When two stored files hold the
same pet ID (for example one pet imported twice under different file names),
startup loading `PetzInfo::LoadAdoptedPets` (`4d93d0`, called from Shell startup
`4795c0` at `479ad3`) marks one copy's ID `0xffff`: the copy whose file is not
older than the already-loaded one (equal times: the one scanned later). The same
comparison makes duplicate-GUID repair (`4d9190`) give that copy a new GUID. The
normalization tail (`4d982f..4d9ae2`) then gives it `GetNewSessionID(3000)` and,
unless it is a dependent newborn (`+5bbb2`) or has a pending refresh (`+5bc84`),
saves it with SaveAnAdoptedPet `4d9d20` (call `4d98b3`) under its own file name,
with the Adopted Petz watcher paused around the save. The save result is
ignored.

In the port this save is the same `native-pet-save-coordinator.js` body used by
Adopt Now, Petz Profile Rename, Independence and natural saves. Its file write
is a yielded intent, so registry normalization, loading (`loadTask`) and Shell
startup (`initializeTask`) are generators. In asynchronous Application
initialization (`initializeAsync`, used by the page in both runtimes), `402570`
runs `4795c0` as a task; if it suspends on that write, the page's
`completeNativeApplicationTask` queues it on the native task driver, the write
commits to the browser pet store through `browser-native-pet-persistence.js`
(retry dialog `401380` on failure), and only then does `402570` continue with
`47a3a0`. The synchronous entries (`load`, `initialize`) still fail at the write
instead of hiding it. Both copies are in the roster with distinct IDs and GUIDs
after Run and after a page reload, which reads the saved copy back and saves
nothing further.

Foreground drawing dispatches original Adoption controls, LargePost/SmallPost,
Door and starter-toy bodies. The [Yarn Ball string](../world/bugs/port/yarn-string.md)
uses the toy's local random sequence and indexed pixel steps. Native text retains original font selectors, palette colors, alignment,
ellipsis mutation, font replacement and selection cleanup. In particular, fitting
uses size0 after the first measurement fails and appends two dots even when no
prefix fits. The actual ENV probe reaches the font platform after drawing its
backdrop and interface SPR. The font platform renders converted Windows
glyphs with original measured extents and a measured per-channel smoothing table.
All16 font profiles pass66 Windows GDI comparisons; Edge also tests the actual
native text coordinators and ellipsis. `/api/native-font-resources` reads the
preconverted asset without invoking GDI at runtime. Its glyphs are Windows-1252
([Fonts](../../formats/asset-layout.md#fonts)). Shaping (the soft hyphen), tabs, mnemonic
underlines and indexed text remain explicit. The shared all-mode Node/Edge
Adoption regression verifies complete 640x480 publication. In modes 1/2,
the actual ambient branch uploads 40,064 bytes of original PCM and plays once.
A Windows DirectSound oracle exposed reversed pan/frequency slots in the
browser adapter; the corrected mapping preserves original calls and RNG.
Original `.pet`, `.dog`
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

[native-pet-update.js](../../../web/petz/native-pet-update.js) reconstructs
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

[native-pet-update-phases.js](../../../web/petz/native-pet-update-phases.js) implements
`0x4d2860` and `0x4a7500`, including their base child traversal. Input processing
retains live mouse/bounds reads, actual Cartesian picking even without a button
edge, reference ownership and original state-transition decisions. Its pending
state9 gate reads `execution.field3ed8.fieldc`: native `+0x3ee4` is that
reference's target, not a second scalar. The history phase retains allocation
identity, original growth/rollover and newest-first rectangle insertion.
Salon accessory loading/actions, grab/placement and scene insertion remain
real required consumers when reached.

[native-pet-lifecycle.js](../../../web/petz/native-pet-lifecycle.js) implements `0x4d1270`,
delivery orchestration at `0x4d1390` and `IsOffspringDue` (`0x57eb30`). It retains
the original timing, child-slot, scene-request and notification ordering.
Actual child creation (`0x57eb70`) and child restoration (`0x4d1590`) remain
required large consumers; this is not complete genetics, breeding or litter
construction. No exported native name was found for the first two bodies.

A pet that changes area with a newborn that depends on her (`+4900`) is
admitted by Area MovePetz (`4af810`) through SwitchToNewEnvironment (`+91c`,
`57e710`), which sets `+4928` to 20. Each later update counts it down and
returns early. When it reaches 0, CarryBaby (`580f50`) finds the newborn in the
pet roster (`66a85c`/`66a860`, word `+3694`). It positions it at the mother's
ball 3 and, if IsSafeToAttachSprite (`+38c`, `4b6b10`) allows, attaches it with
AttachSprite (`+394`, `4b6c90`; action 36 for a cat, 54 for a dog) and
SetPetIAmCarrying (`+738`, `4f5d20`). RunUpdate then queues the carry goal
(`4d3060..4d315b`). The steps, in order:

- GetDependentID (`4d32a0`).
- The roster lookup (`4d32b0`; null when the newborn is absent).
- A reference to the newborn, built first, then one to the Empty sprite
  (`4eace0`).
- GoalToken(10, 99, Empty, newborn, 1, −1, −1) in RunUpdate's frame at `+1c`.
- GoalManager `+10` (AddGoal `51b7c0`).
- Destruction of the token.

Goal 10 (GoalCarryPet `538620`, Plan 10 PlanCarryPet `554f80`) then carries
the newborn and puts it down. The remaining
environment, social, tugging, emotion-behavior and rendering-maintenance
services are explicit dependencies.

Composition tests run the shared shell tick through actor phases,
actual input/history phases, lifecycle, initialized EmotionManager, `RunUpdate`, petting, SCP completion
and native goal-plan resume without a replacement phase dispatcher. Separate
isolated-browser checks run the shell scheduler through actual original-image
delivery, pause and reset. These tests do not bootstrap the main game's
prototype scalar save into a native actor or claim that missing world/AI
services have been implemented.

## Deep plan and state re-entry

A plan whose locomotion target is already reached re-enters the state
machine from inside the state it entered. This recursion is the original's:

1. Locomote's entry (state 4, `native-pet-state-locomotion.js`) finds the
   target reached, sets the active plan's status to 3 and calls UpdateGoals.
2. The plan advances and calls LocomoteToPoint. Its NewState(3) enters
   state 3, whose entry calls NewState(4).
3. State 4's entry finds the target reached again, and so on.

Plan74 RunAround does this when the points it alternates between (the left
and right edges of its region rectangle) are already within reach of the pet.
Phase 6 jumps
back to phase 4 while the plan has fewer than 300 updates (`+3c < 15`, two
updates per level), so one update can nest about 150 levels. The original
keeps them on its 1 MB stack.

The port keeps an explicit native call stack
(`web/petz/native-runtime-continuation.js`):

- The outermost NewState transition drives it (`driveNativeTaskCallsTask`).
- Inside it, each state dispatch is a call on that stack
  (`callNativeTaskResultTask`). The call is yielded to the driver instead
  of being delegated with `yield*`. The caller's generators stay suspended
  while the callee runs as the driver's next frame. They then resume with
  its value or failure.
- Order, values, failures and platform intents are exactly those of
  `yield*`. A caller iterating the task sees only platform intents.
  `runNativeTask` also accepts calls.

The JavaScript stack holds one level of the recursion at a time. A
non-driver iterator between two nested transitions would receive the call
intent (`kind: 'native-task-call'`) instead of a platform intent. None sits
there: the manual iterators in `web/` drive dialogs, message boxes, saves and
the Exit command batch.

## Guarded BallState scalar copying

BallState copying retains the native forward order and pointer ownership while using direct DWORD transfers for proven plain shared records. The guard excludes custom property/prototype callbacks, changed pointer-set methods, noncanonical memory access closures, narrow or unsigned fields, promoted pointers, foreign heaps and shifted overlapping ranges. The retained-reference pointer still passes through the original property operations; trailing scalar eligibility is checked again afterward. Allocation lifetime checks remain active. Field-name and canonical scene-table caches retain live field, table and availability reads.

Shared-frame tests cover real retained arrays and reference rings, differential scalar results, overlapping storage, pointer promotion, callback order, freed storage and partial-write failures. The portrait test of the male test cat covers ten live updates, native geometry and Ballz rendering into a new 108x80 DIB, compatible PET framing verified independently by the Editor, and complete fixture disposal, together with its imported preview, writable-save and failed-write and retry cases.

The 20-update offline browser profile (see [the bounded start-up profile](../performance/profiling.md#the-bounded-start-up-profile-and-what-it-changed)) keeps pixel hash `3571351652`, 28,078 colors and balanced automatic storage, display leases, timers and message queues, with no gameplay network requests. BallState copy-inclusive CPU samples fell from 138 to 90 ms, and a separate repeated-copy benchmark reduced that operation by about 69%. The overall warm-frame median was 83.8 ms against 80.65 ms in the preceding profile, so the result is a narrower copy-path improvement, not an overall frame-rate gain.

## Main-window limits and longer-session observation

Contained-window maximize/restore queries the original `WM_GETMINMAXINFO`
boundary. Direct `ShowWindow` and `SetWindowPlacement` changes publish
`WM_SIZE`, keeping the shared Shell dimensions aligned with the visible client.
Original Area slots `+48`, `+4c` and `+60` preserve their recovered bounds and
capture order. A room's main window takes the place DownloadArea's AreaRect
gives it, in the original and in the port: Area::LoadAreaLoc (`4aeb10`) keeps
the stored place inside the work area, a first start makes it the largest
window the work area holds, at its corner, and DownloadArea::MoveMyWindow
(`4b0bb0`) applies it. The client is what Windows leaves inside the window's
frame, caption and menu bar, and its WM_SIZE sets the Shell client
(SetShlRect `479140`). In the port's 1024-by-768 work area the reached Family
Room has a 1024-by-768 window at the work area's corner with a 1020-by-718
client, its 2-pixel side borders inside the work area
([Leaving the Playpen](../world/playpen.md#leaving-the-playpen),
`tests/petz/native-application-size-message.test.mjs`). The original on a
Windows desktop has that desktop's work area and frame sizes. The original
128-column, eight-pixel floor map is unchanged. Forty-one focused window/Area
tests and two original-source checks cover this boundary.

**WM_SIZE and WM_WINDOWPOSCHANGED.**
- **WM_SIZE (PetzApp::DoWndProc `403590` case 5):** SetShlRect (`479140`) takes
  the client size, Shell `+29` takes `wParam == SIZE_MINIMIZED`, and
  XSoundPauseAll (`48c830`) gets that byte. A size message that is not a
  minimize, for the main window while Application `+c` is 2, then runs
  Oberon::FixSpritesOffscreen (`4ce3a0`, the `finalize` of
  `native-area-activation.js`).
- **WM_WINDOWPOSCHANGED (`0x47`):** the window adapter sends it, with a
  28-byte WINDOWPOS (x, y, cx, cy, flags; hwnd fields 0), whenever a window's
  position, size or show state changes. It is sent before the WM_SIZE that
  DefWindowProc derives from it, and DefWindowProc answers it with 0.
  DownloadArea::HandleWindozMessage (`4b0b60`) passes it to
  Area::RealCheckForWindowChanges (`+6c`, `4aee50`) for `s_AreaLoc`
  (`66a0c8`):
  - while `s_WMWinPosNoUpdate` (`66a138`) is set, it only answers true;
  - `+10` and `+11` record showCmd 2 (minimized) and 3 (maximized);
  - a window that is restored now and was restored before records the
    WINDOWPOS x and y and its cx and cy, limited by GetMaxWindowSize (`+4c`).
  ShowMyWindow on the next Area entry and the saved "DownloadArea's AreaRect"
  read this record.
- **Restore box and caption:** a maximized main window's Maximize box is its
  Restore box and sends SC_RESTORE. A caption double-click sends SC_MAXIMIZE or
  SC_RESTORE, as DefWindowProc does for WM_NCLBUTTONDBLCLK. The page no
  longer shows the main window's caption strip (see
  [The page around the game](../../interface/page-and-windows.md#the-page-around-the-game)), so the
  player has neither box nor caption; DefWindowProc still carries out
  SC_MINIMIZE, SC_MAXIMIZE, SC_RESTORE and SC_CLOSE if one arrives.
- **XSoundPauseAll (`431370`):** resuming compares each slot's `+150`
  owning-mixer DWORD with the original slot's (`431457`) and does not
  dereference it.
- **Minimize and the taskbar stand-in (port addition).** The
  system command SC_MINIMIZE minimizes the main window (WM_SIZE with SIZE_MINIMIZED pauses
  the sound, as in the original), and the game takes no updates while it is
  minimized. The page has no Windows taskbar, so while the window is minimized
  `browser-application-window-platform.js` shows a taskbar-style button with
  the window's title at the bottom left of the game desktop. Clicking it is
  ShowWindow SW_RESTORE, as a taskbar click: a window minimized from maximized
  comes back maximized, and WM_WINDOWPOSCHANGED and WM_SIZE are sent as for any
  restore. Deployment key `window.restore_minimized` (see
  [deployment settings](../../setup/deployment-settings.md#toolbar-and-window-controls)).
  Without the stand-in a minimized game would stay hidden until the page was reloaded.

Longer two-pet sessions are described in
[natural two-pet observation](../testing/pets-together.md#natural-two-pet-observation): each entry of the read-only
relationship journal holds the updating pet and the goal, plan and state of both pets before and after, and no
observation has recorded a numeric relationship change.

## Bugs

- [Empty SurfaceMap construction leaks its temporary buffers](bugs/original/empty-surfacemap-leaks-its-temporary-buffers.md) (original game): A SurfaceMap built without inputs loses its temporary buffers.
- [A mother changing area with her newborn stopped the game](../pets/bugs/port/mother-changing-area-with-her-newborn-stopped-the-game.md) (port): CarryBaby's attachment slots and the carry goal were not routed.
- [The window's Maximize box stopped the game](bugs/port/maximize-box-stopped-the-game.md) (port): WM_SIZE had no route to FixSpritesOffscreen.
- [A maximized window was shown restored again after every Go To](bugs/port/maximized-window-shown-restored-after-go-to.md) (port): WM_WINDOWPOSCHANGED was never sent.
- [A window resize after a sound's mixer was deleted stopped the game](bugs/port/resize-after-a-mixer-was-deleted-stopped-the-game.md) (port): XSoundPauseAll dereferenced a stale mixer word.
- [A minimized game stayed hidden until the page was reloaded](../interface/bugs/port/minimized-game-stayed-hidden.md) (port): A minimized window had no way back.
- [Deep plan re-entry overflowed the JavaScript stack](bugs/port/deep-plan-re-entry-overflowed-the-stack.md) (port): Nested state re-entry overflowed the JavaScript stack.
- [The game could not close after the Editor was used](bugs/port/close-after-editor-use-failed.md) (port): The Editor SurfaceMap's destructor route was missing.
