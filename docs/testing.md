# Testing and fidelity validation

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Test environment

Run from the repository root using a Python environment with `capstone`
installed; the native evidence test modules import it during discovery. The
existing Windows development environment is `.venv\Scripts\python.exe`.

```powershell
python -m unittest discover -s tests -v
```

Include every installed breed and scene, all original species animation frames,
and all species/breed SCP resources:

```powershell
$env:PETZ_GAME_DIR = 'D:\Others\Petz 5'
python -m unittest discover -s tests -v
```

To validate the imported bundle, including all 938 animations and 34 script
resources, while explicitly denying filesystem reads outside its asset folder:

```powershell
$env:PETZ_ASSETS_DIR = Join-Path $PWD 'assets'
python -m unittest discover -s tests -p test_import_assets.py -v
```

The integration tests require locally supplied game files. No original binary
fixtures or extracted payloads are committed to Git.

## JavaScript components

Run the native JavaScript component suites with Node:

```powershell
$env:PETZ_GAME_DIR = 'D:\Others\Petz 5'
node --test tests/*.test.mjs
```

A Playwright installation also includes Node at
`.venv\Lib\site-packages\playwright\driver\node.exe` on Windows.
The startup suites cover native library preparation/cloning/cleanup, seed and
breed selection, adult/juvenile loading, state-name ownership and added-ball
copying. Original STBL bytes are exercised through the resource provider and
numeric-ID loader. Executable evidence tests pin the corresponding full bodies,
call order and exception tables; these are component checks, not gameplay parity.
Editor startup coverage includes its actual shared-memory constructor, original
resource inventory, export selectors, adjusted receiver identity, Icons cache,
Lair publication and native exception cleanup. Goto menu tests use original
menu 122 and check bitmap dispatch, rebuilding, native strings and catalog
limits. DownloadArea destruction tests cover owned rows, SurfaceMap release,
saved rectangle bytes and native versus host failure prefixes. Run the focused
suites with:

```powershell
node --test tests/native-editor-area-*.test.mjs tests/native-download-area-destruction.test.mjs tests/native-goto-menu.test.mjs
python -m unittest discover -s tests -p test_native_editor_area_*.py
python -m unittest discover -s tests -p test_native_download_area_destruction.py
python -m unittest discover -s tests -p test_native_goto_menu.py
```

The directory watcher browser check exercises six actual native workers over
the client filesystem, including filename changes, native window messages,
acknowledgement, rearming and complete shutdown. It disables networking after
module import and checks that no gameplay requests occur:

```powershell
python tests/check_browser_directory_watch.py
```

Its component and original-source suites are
`native-directory-watchers.test.mjs`, `browser-directory-watch-platform.test.mjs`
and `test_native_directory_watchers.py`.

Application registration tests use actual client option reads/writes and owned
pet identity strings. Intro sequence tests cover every mode/species selection,
original resource page lists, next/back/alias behavior and suspended browser
modal continuations:

```powershell
node --test tests/native-application-registration.test.mjs tests/native-application-intro-sequence.test.mjs tests/native-application-initialization.test.mjs tests/native-intro-module-platform.test.mjs
python -m unittest discover -s tests -p test_native_application_registration.py
python -m unittest discover -s tests -p test_native_application_intro_sequence.py
python -m unittest discover -s tests -p test_native_intro_module.py
```

The Intro browser check runs the complete original first-run sequence with
networking disabled after import. Real DOM clicks enter and close a nested
dialog, advance to the final page, and Enter activates its native default
button. It checks visible original bitmap pixels and balanced native, GDI,
resource and modal ownership:

```powershell
python tests/check_browser_intro_dialog.py
```

Help dispatch and the unavailable-help dialog have component coverage in
`native-application-help.test.mjs` and `test_native_application_help.py`.
The browser check does not establish a complete original help-file viewer.

The shared-heap action regressions distinguish the loader's DWORD at action+10
from the signed WORD read by action entry and stack reset. Upper bytes must
survive loading and playback. Multi-breed routing tests use original Alley and
Tabby modules on one heap, including cross-breed Host RTTI, captured tables,
shared resource leases and rejection of foreign owners. The original-resource
Alley Cat fixture completes active and inactive native `InitPetSprite`
through the normal breed wrapper, including original Banner TXT/RT_STRING
loading. Its full native path reaches `raw_AC`; exact shared RNG assertions
include the 39 LnZ draws consumed by that initialization path.
The descriptor comes from the original module's GetLoadInfo parser before
GetSprite. A Windows oracle checks 60 LoadStringA edge cases. All 16 Bunny/Pig
SPR resources are checked for exact frame/name/payload copies and ownership;
the combined special-startup test loads Bunny's supplementary BN BHD and all
eight breed icons with real heap actors and the shared filmstrip cache.
The active path uses original BDT groups, actual heap pose caches, gaze,
secondary playback, Fudgers, alignment, constraints and rectangle publication.
Cache tests cover the original 2 MiB manager constructor, group accounting and
eviction, balanced raw locks, reload destruction and failure prefixes. The
Fudger regression reads the same live activity cells as morphology. These
tests do not establish ongoing game behavior or complete actor teardown.
The world suites exercise the actual shell countdown, cursor, three update
phases, scene sorting, pending deletion and frame collection. Area initialization
is required before its child phases can run; the original-resource fixture uses
that initializer and the real global sprite references. The original-resource
regression completes fifty-five full native ticks through Canvas publication.
It distinguishes the initial twenty offviewport ticks from later rectangle
overlap; actual dirty-rectangle publications include a partial pet at the right
edge, reaching 5,823 visible pixels. Iris pen height has focused raster/source
coverage and an Edge55 replay; ongoing gameplay and broader visual fidelity
remain integration targets.
`native-adoption-area-entry.test.mjs` independently selects the constructed ENV
room and runs its actual entry coordinator. It verifies original background
bitmaps, all64 snow and256 rain particles with distinct shared owners and
intrusive rings, current-room membership, nested background initialization,
cursor admission and balanced resource leases. A second fresh-world variant
passes the previous-room transition, checking the actual previous/current scene
references and the retained pet snapshot/ring. It does not force pet re-admission;
the ENV's entry path deliberately skips base RestorePets.

## Native saved-pet deserialization

The saved-pet reader and writer suites exercise the original non-pregnant
Pouncer `.pet` file using native constructors and shared storage. Coverage
includes the header and breed catalog, base state, traits, appearance overrides,
both saved LnZ streams, descriptor sections, history vectors, chromosomes,
attitudes, relationships, identity, ancestry and trailing state.

`native-pet-save-deserialization.test.mjs` composes the outer loader with those
owners. It verifies both checksums by reserializing the decoded state, consumes
the complete input, and creates the saved picture through the browser bitmap
adapter and original palette. Tests preserve the original input and DIB bytes;
they never write to the source save. Other cases cover invalid headers and
payloads, species rejection, short reads, elapsed-history timestamp adjustment,
allocation ownership and bitmap cleanup.

The same suite runs the native file scanner over a selected read-only namespace
containing the original Pouncer save. It verifies real file-handle closure,
directory restoration, filename/ancestry assignment, roster normalization,
descriptor and PetzInfo counts/capacities, shared reference links and unchanged
source bytes. After successful deserialization and scanning, the fixture retires
the registry references and runs the complete PetzInfo deleting destructor.
Populated history, genomes, attitudes and picture handles return to the exact
caller-header and persistent-palette allocation baseline. The scanner-error case
also verifies cleanup of the retained owner after its published failure prefix.

The corresponding `test_native_petz_info_reading.py`,
`test_native_pet_save_writing.py`, `test_native_pet_save_deserialization.py` and
bitmap evidence tests pin the recovered executable and CRT bodies. Pregnancy,
recursive offspring and legacy-version paths remain explicit dependencies.
Remaining file-registry branches, actor initialization and populated-roster
admission are separate from this verified scan and deserialization path.

## Native world and audio

Run the shared native world fixture in fresh Edge against the local server:

```powershell
python -m tests.check_native_world_frame_browser --url http://127.0.0.1:8000
```

This check fetches original resource packets and production modules through the
server; only portable test helpers are intercepted locally. It constructs the
native pet and completes55 world updates on an actual Canvas, matching Node's
actor rectangles and checking partial pet pixel publication. Its fixed clock/RNG,
shell-platform inputs and sound COM/events remain fixture inputs. Direct update
calls do not test browser timer ownership or production audio.

`browser-acm-platform.test.mjs` compares the reached original KPLAY1 conversion
with Windows ACM, including complete-block output and the zero-filled tail.
`check_browser_audio_platform.py` separately renders real PCM8/16 mono/stereo,
gain, pan, looping and completion notifications in Edge. It also composes the
recovered native mixer, WaveFile copy, selector, Lock/Unlock and Play with actual
Web Audio rendering, and checks activated live AudioContext playback. These
adapter checks are supplemented by the shared native world audio regression:

```powershell
python -m tests.check_native_world_audio_browser --url http://127.0.0.1:8000
```

This check uses an activated real AudioContext and original sound packets. It
completes 200 simulation ticks and verifies three original sounds, beginning
with KPLAY1's 17,289 samples at 22,050 Hz, owned PCM storage and balanced actual
Lock/Unlock calls. Networking is disabled after runtime and resource
initialization; the 200 updates publish real Canvas pixels and audio without
making gameplay requests. The run reaches native pause-goal construction, its
Metascript plan, gaze-command reference retirement, autonomous candidate
selection, later locomotion and breed vocalization. The Node 55-tick baseline
still uses explicit sound COM inputs. These checks do not establish main-app
startup, browser timer ownership or complete offline application support.

Shared-history tests verify signed DWORD rectangles through12 updates, including
capacity growth, overlapping moves and the retained newest eight samples. Star
and Bone routing tests pin their original inherited methods and distinguish
Bone's five rotation draws from Milk's separate follow-up. Shell initialization
tests use original cat/dog and all three sound packets, real species LOGO data
and canonical data-module acquisitions with balanced ownership.
Native text tests cover original selectors, memory/display contexts, palette
colors, fit/ellipsis edge cases, captured imports and failure ownership. Complete
original function bodies are pinned independently. Yarn tests check actual
surface bytes and local RNG; Adoption tests cover controls, pet names/icons,
Door recursion and native scratch lifetime. A shared all-mode Adoption fixture
completes the actual room transition followed by `updateWorld()` and a full
640x480 Canvas publication in Node and fresh Edge. It covers all 320 particles,
the original foreground, labels and the appropriate starter toys. Modes 1/2 also
decode 40,064 bytes of original ambient PCM and play it once through Web Audio;
mode 0 makes no ambient attempt. A 15-case Windows COM oracle verifies that
DirectSound buffer slots `0x40`/`0x44` mean SetPan/SetFrequency respectively.
Sound selection and effects retain the original caller arguments and RNG order.
Each mode executes 20 actual top-level `update()` calls. The first decreases
the admission countdown from 20 to 19; expiry at tick 20 resets it to 80, 120
or 120 according to mode. The adopted-pet registry is empty, so the pet retains
its attachment outside the active Adoption Area. Active child counts are
326/326/328, including all particles and the two/two/four starter toys.
Modes 1/2 play a second original ambient WAV at tick 20, with 14,080 nonzero PCM
bytes, pan 851 and original-rate playback; mode 0 remains silent. The short
baseline can be run with `--ticks 1`. Populated-roster admission and main-app
ownership remain separate integration work.

Family Room component tests initialize both original Lairs and all five
background actors. The six starter-toy factories are checked against their
original module exports and shared allocation layouts. The picture-frame
integration loads its original descriptor, sprites, sounds, saved options and
fallback BMP through the native toy initializer. Bitmap regressions compare
every scaled picture pixel, check clipped fills and packed destination rows,
and verify ownership cleanup.

`tests/native-family-room-startup-original.test.mjs` constructs and enters the
original room with the populated suitcase in all three modes. It checks the
selected toys, two ledges, mode-dependent Lairs, restored pet placement,
fourteen/twelve/sixteen active scene children, retained module owners, resource
leases and temporary-storage cleanup. The same fixture runs in fresh Edge with
networking disabled before native construction and transition:

```powershell
python -m tests.check_native_family_room_browser --url http://127.0.0.1:8000 --ticks 20 --audio
```

All three modes complete without gameplay requests. The shared frame fixture
executes all three world phases for 20 updates, checks the restored pet's tick
on every update and publishes the initial 640x480 room frame followed by native
dirty-region updates into real Canvas pixels. The pet's delay expires at tick
20. `--audio` installs the actual Web Audio and ACM adapters; triggered sounds
must contain nonzero samples. Clock-driven sounds depend on browser local time.
Omit `--ticks` for construction and transition only. Sustained room behavior,
inventory interaction and application startup remain separate integration work.
Modes 1/2 also pass 200 updates with production physics, Canvas and Web Audio in
Node and offline Edge. Run those browser regressions with `--modes 1,2 --ticks
200 --audio`; they produce 501/556 native dirty-region publications without
gameplay requests. Mode 0 passes 1,000 updates in both Node and offline Edge;
the browser publishes 2,303 dirty-region updates and plays 283 sounds. Run it
with `--modes 0 --ticks 1000 --audio`. Mode 1 passes 600 updates in Node;
mode 2 passes 1,000 in Node and offline Edge, including original Picture Frame
pickup queries. The mode 2 browser run publishes 2,878 updates and plays 199
sounds; use `--modes 2 --ticks 1000 --audio`.
Run browser checks sequentially against the local server. Longer autonomous
checks use `--ticks` or the Node fixture's `PETZ_FAMILY_TICKS` setting. They can
reach unimplemented behavior paths beyond the all-mode 20-update baseline:

```powershell
$env:PETZ_FAMILY_TICKS='200'
.\.venv\Lib\site-packages\playwright\driver\node.exe --test --test-name-pattern='updates.*mode 0' tests/native-family-room-startup-original.test.mjs
Remove-Item Env:PETZ_FAMILY_TICKS
```

Longer traces cover specific original-resource behavior, not every possible
goal or interaction. The ScriptSprite snapshot regression separately checks
both save modes, all eleven shared stacks, history-vector copies, retained
resources and cleanup against the original clone/restore bodies.

The original pillow interaction has a separate offline browser check:

```powershell
python -m tests.check_native_family_room_browser --url http://127.0.0.1:8000 --interaction
python -m tests.check_native_family_room_browser --url http://127.0.0.1:8000 --throw-only
python -m tests.check_native_family_room_browser --url http://127.0.0.1:8000 --throw-drag
python -m tests.check_native_family_room_browser --url http://127.0.0.1:8000 --flight --modes 0,1,2
```

All three modes pass native pickup/release, cursor/toy reference transfer,
pet events, Canvas publication and original Web Audio sounds after networking
is disabled. `--throw-only` checks immediate release with cursor-derived speed
50 and event 5. `--throw-drag` additionally advances two complete world updates
while the held pillow follows the cursor. The corresponding nine-case Node
regression is `tests/native-family-room-interaction-original.test.mjs`.
`--flight` performs a 320-pixel mouse lift before release and advances 20
production world updates. All three modes pass airborne motion, landing,
rolling and at least three final updates at zero speed, with Canvas and
original Web Audio active offline. Sustained autonomous room behavior requires
separate checks.

`--pet-carry --modes 0,1,2 --audio` runs the original Brush carry regression.
All three modes pass in Node and offline Edge: Plan 64 phase 4 enters State 18,
the script attaches the toy at update 6, a 20/-10 pet translation moves the
actual hold point by the same amount, three full world updates retain the toy,
and native drop restores Area membership before a post-drop render. Intrusive
references and temporary storage are checked throughout. Browser results are
in `local/native-family-pet-carry-browser.log`, with 306,318/306,187/306,240
visible pixels and 7/9/14 real sound plays in modes 0/1/2, without gameplay
requests. This test starts at the pickup phase. `--pet-carry-initiated --modes 1`
also passes in Node and offline Edge: Plan 64 starts at phase 0, reaches states
3, 4 and 18, attaches after 61 updates, and completes the same carry/drop
assertions with 63 sound plays. Its browser log is
`local/native-family-pet-carry-initiated-browser.log`.

`tests/native-case-drawing-integration.test.mjs` separately renders the original
populated suitcase into owned destination pixels, including its skin, labels,
catalog thumbnails and Door, with balanced heap and temporary-storage ownership.

`tests/native-case-startup-original.test.mjs` initializes the original suitcase
in all three modes. It checks all 47 skin frames, Door attachment, seven/six/eight
default toy Filmstrips, settings readback, module releases and temporary-storage
cleanup. Browser option-file tests cover the combined mode's 2,080-byte settings
value, reload persistence, file cursors and storage failures. These files use
browser storage; the original installation and pet files are not modified.

Behavior tests cover raw affinity, bilateral target information,
EmotionManager queries, readiness and eating decisions. Source tests pin the
complete original bodies; shared-heap tests check reference ownership, live
mutations, signed thresholds and exception cleanup. These tests establish
component coverage, not complete gameplay.

```powershell
python -m tests.check_native_adoption_world_browser --url http://127.0.0.1:8000
```

Startup media tests verify independent
label copies and bitmap replacement ordering; option tests additionally verify
actual browser storage across reload.
`tests/native-runtime-mixed-catalog.test.mjs` constructs the native Shell and runs
the full `4795c0` startup, including its six original general/sound modules,
menu bitmaps and labels, options, catalog discovery and empty adopted-pet scan,
in all three modes against an ordered browser file namespace. Its mounted set
contains eight suitcase toys, the Family Room, the Adoption Center, Alley Cat
and Dalmatian. It checks sorting and balanced module, allocation, file and
display-context ownership, including restoration of the current directory.
The bounded catalog and empty roster do not cover every installed module or
populated-roster startup.
`tests/browser-window-platform.test.mjs` additionally composes the native input
prelude with live window placement and client-coordinate conversion.
Converted font tests compare all16 native profiles against66 actual Windows GDI
metric/pixel cases, including alignment, overhang and colored backgrounds.
`python -m tests.check_browser_font_platform` separately checks real Edge drawing
through the native text coordinators and actual ellipsis mutation. This check
converts its test fonts on Windows; the game API only reads preconverted data.
Publication tests compose native dirty-region allocation,
containment/merging and buffer copying, with explicit pixel-service doubles.
Region regressions preserve signed arithmetic, capacity/overlap decisions,
recursive union, live shell reads, allocation ownership and failure prefixes.
Area media and Pet environment tests cover their recovered bodies independently;
nonempty saved objects, Pet event dispatch and remaining rendering consumers are
not silently skipped by the integrated runtime.
Surface tests compose the actual renderer/surface constructors and geometry,
native DIB acquisition orchestration and clipping/blit coordination. Platform
providers remain explicit test doubles. Assertions distinguish the native
same-depth bitmap-handle alias from its untouched secondary pixel pointer,
and preserve the clipping-order overflow quirk and original GDI context
selection/restoration. These tests do not establish browser pixel output.
Separate `browser-surface-platform.test.mjs` tests compose native surface
acquisition with real shared pixel storage and check dimensions, row padding,
palettes, rejected formats and release. They also compose the original fill and
blit coordinators with memory-context selection, solid brushes and unscaled
SRCCOPY. Assertions cover both buffers, exact palette conversion, duplicate
palette indices, overlapping copies and selection restoration. Run the real
Canvas2D readback check with:

```powershell
python -m tests.check_browser_surface_platform
python -m tests.check_browser_window_platform
```

The window check runs the original Area placement/show coordinators against
real Edge DOM containers. It verifies hidden/normal/maximized/restored bounds,
Canvas repaint, unchanged pixel backing dimensions and automatic-storage cleanup.
The platform uses the game's original 44-byte WINDOWPLACEMENT layout and the
[documented GetWindowPlacement flags/show-state contract](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-getwindowplacement).
It represents game windows inside the page's logical viewport; OS window movement
and general desktop-window emulation are outside this adapter.

The surface Canvas readback also runs the shared screen-table initializer and original
circle dispatcher/filled-pixel path with an embedded pen. Node circle tests
compare fuzzy spans against the independent raster reference, preserve the
24-bit stride-division quirk, check palette remapping and exercise real texture
variant locks through the default placement/drawing/release chain. Placement
tests cover repeat periods, signed offsets, both-axis angle rebasing and live
pointer replacement. All 129 generated base-circle sizes are compared against
the raster reference, including integration at the first candidate pixel.
Assertions also verify the shared RNG sequence.
These checks establish shared pixel output, not a completed game frame.

Original-resource starter-toy integration covers all four constructors and
full initialization in the shared Alley/Adoption world. Milk/Bone include actual
LNZ/BHD/BDT/SCP processing and PopScript; Yarn/Star include both Filmstrips,
property RNG and scene admission. Source evidence separately pins their module
virtuals and the reached common bodies. Enclosing Area admission and ongoing
toy behavior remain separate integration targets.

This opens an isolated Edge context with intercepted local module responses,
checks 24-bit bottom-up and indexed 8-bit top-down pixels, and releases the
owned buffers. It also reads back pixels produced by native palette fill and
indexed-to-24-bit blit. It does not initialize the application. On Windows,
`python -m unittest tests.test_browser_surface_gdi -v` compares 32 rectangle
cases and 18 copy cases against actual GDI. These include NULL_PEN edges,
clipping, opposite row orientations, duplicate palette entries and overlap.
Scaling, mirrored copies, screen contexts and approximate palette matching
remain explicit unsupported platform operations.
The age-geometry suites also exercise actual owned adult copying before blending,
deep clothing/fur/adjustment ownership, padding, integer wrap, extreme floating
point inputs and startup vtable routing. Module queue tests retain deferred
release and distinguish flushing from exit storage destruction.

## Startup and ownership

With the project server running and state-name resources imported, check the
served startup module graph and actual original-resource loading in fresh Edge:

```powershell
python -m tests.check_native_startup_browser --url http://127.0.0.1:8000
```

This checks both name tables, native index construction, balanced locks, resource
leases and explicit XMemory teardown through the shared size-agnostic runtime
heap. It does not create the main game's authoritative actor.
It also constructs/destroys an isolated Oberon manager, constructs the full
PetSprite/PetzInfo/three-LnZ chain, and registers an actual hidden Crib with all
three utility actors attached to that pet. Platform option/scratch inputs are
explicit fixtures. The test retains live actors and Area until context teardown;
it does not claim native actor/Area destruction.
The same fresh-browser check also acquires the Adoption Center data packet on
the breed provider's canonical registry, then loads all six common adoption
Filmstrips through null-library Shell lookup. It compares original named frame
bounds and verifies balanced resource leases, raw locks and temporary storage.
It also composes actual ENV Sprite_Adpt and Door constructors with those loaded
Filmstrips and verifies button, icon and lock rectangles against original data.
It also verifies the four starter-toy module owners, original RT_STRING names
and 76-byte descriptor resources with balanced leases. Provider regressions
check every byte of all 59 toy and shared model data resources, canonical owners during repeated
registration and atomic rejection of late corruption. The common fixed-packet
verifier also retains the Adoption packet's original digest and budget tests.
The separate adoption coordinator/geometry suites cover the ENV sprite segment,
button/icon offsets, Door initialization and interrupted publication. The
enclosing DownloadArea initialization remains an integration target.
`native-area-surface-map.test.mjs` also loads the original Adoption ENV SRF
through the verified resource provider and native XMemory path. It checks the
exact three-DWORD header, all cell/row data, short reads, native allocation
failure prefixes, resource/library balance and map deletion. These checks
establish binary loading and ownership, not the remaining collision consumers.

Shared-storage regressions also compose the actual PetSprite/PetzInfo/three-LnZ
constructor chain, script-stack initialization/queue writes, original sound-name
loading, clothing record growth and texture copying. Oberon/Host/utility tests
cover admission, removal, ordinals, aliasing and native exception cleanup. Actual
Crib tests include every reached constructor allocation failure and registration
reference lifetime. Original CAT BHD/STBL tests compose SetStateMachine with real
Ballz/frame/selector/stack storage. Original HAIR6 tests exercise image decoding,
palette variants and complete heap/resource cleanup. Shell and stack lifecycle
tests cover publication, sparse bytes, snapshot ownership and callback mutation.
Platform backends remain explicit fixtures; these are not end-to-end game startup
or visual/audio parity tests.

## Native behavior filters

The `native-goal-*-filter.test.mjs` suites exercise descriptor gates, target
reference ownership, priority publication, trait/relationship scoring and native
exception cleanup. Companion `test_native_goal_*_filter.py` suites pin the
complete original filter bodies and dispatch slots.

`native-goal-nesting-filter.test.mjs`, `native-goal-put-to-bed-filter.test.mjs`
and `native-pet-nesting-target.test.mjs` include the original empty-candidate
failures and the repaired scene searches.
They compose actual shared-heap predicate evaluation, recursive traversal and
selection; virtual target-eligibility consumers remain explicit test
inputs. `native-pet-food-preference.test.mjs` covers learned preference gates,
spatial filtering, rectangle insets and cleanup. Target-selection suites compose
learned favorites, scene queries and native predicate filtering, with captured
pointers, shared RNG order and owned reference cleanup. Area-permission tests
exercise live Region counts and modifier dispatch. These component checks do not
establish complete nesting, feeding or autonomous action execution.

## Renderer and original-copy playroom

With the server running, open **http://127.0.0.1:8000/tests/renderer** to run the
dependency-free browser renderer tests. They use synthetic geometry and do not
read or write browser saves. Tests cover taper widths, zero-width/coincident
endpoints, interpolation, rotation, yaw wrap and turn direction, independent
camera/script angles, omissions, rasterized line colors, projected glue joins,
fixed-reference anchor pixels, unchanged no-glue output, and
source-model immutability. This is not a visual-parity test against Petz 5.

Open **http://127.0.0.1:8000/tests/original-pet** for generated original-copy
schema, snapshot mapping, resource matching and shared-loader regressions,
including cancellation, bitmap cleanup and texture limits. These tests access
neither real `.pet` files nor browser storage. Renderer tests also verify
scene-preserving placement and display zoom without changing native sampling.

For opt-in end-to-end checks, keep the local server running on port 8000 with
the private Chip/Jester copies described above, install Microsoft Edge and
the optional Python Playwright test dependency, then run:

```powershell
python -m pip install playwright
python tests\check_original_browser.py
python tests\check_original_audio_browser.py
python tests\check_idle_browser.py
python tests\check_head_orientation_browser.py
python tests\check_eyelids_browser.py
```

The idle-probe check needs imported assets but no private demo pets. It
verifies newborn/context/target gates, all six species action mappings,
CatMoment selection, stale-result invalidation, explicit load failures and
retry, no automatic playback/audio, isolated storage and mobile layout.
It also verifies explicit rejection of nested world-look commands and
recovery to the existing native DOG 133 motion trace.
The head-orientation check needs imported assets but no private pets. It runs
the renderer suite, checks every installed breed's per-frame head geometry with
attachments on/off, verifies projection/rotation/scale order and unchanged radii,
and exercises real swatch and body controls. It covers invalid input rejection,
stale-trace invalidation, neutral opt-out recovery, empty browser storage and
mobile layout, plus exact head angles while aiming and scrubbing.
No visual-parity claim is made for unreconstructed eye dynamics.

This is not part of standard-library unittest discovery or an application
runtime dependency. The original-copy checks verify the specific demo snapshots by SHA256, then
uses fresh, headless Edge contexts (not your browser profile) to exercise
imports, interactions, scenes, animation selection, reload, replacement
confirmation, invalid-file/render rollback, failed-restore recovery,
optional-demo-list failure, storage-quota reporting and mobile layout.
Native cat/dog actions also verify changed canvas pixels, completion,
interruption and failed-action rollback without changing original snapshots.
State-aware checks verify CAT 525's exact inserted frame order on the imported
body, native CAT/DOG default-state bypass, invalid-state and connecting-action
failure rollback, and the absence of script state in browser saves.
The audio checks use native Chip/DOG 133 requests through real Web Audio with
a muted output gain. They verify default-off behavior, gesture-before-fetch
ordering, non-silent decoded PCM, Stop/feed/opt-out cleanup, explicit
resume/resource/start failures and cancellation across visibility/pagehide
events. A synthetic completion command reuses original PCM, slowing only that
test voice to measure its survival past the motion boundary reliably.
It also checks original-mode prototype-key isolation and default prototype
startup in a separate disposable context. It never writes the `.pet` files.

## Scripts and original-resource components

Open **http://127.0.0.1:8000/tests/scripts** for synthetic script-runner tests.
To run that suite in a fresh headless Edge context with the optional Playwright
dependency, use:

```powershell
python -m tests.check_script_vm_browser --url http://127.0.0.1:8000
python -m tests.check_script_vm_browser --url http://127.0.0.1:8000 --installed
```

The command prints the pass count and exits unsuccessfully on a failed check,
uncaught browser error or timeout. `--installed` also covers CAT 13's two native
callback paths, including return to its synthetic caller, pending alignment,
the caller's remaining frame and final completion. It uses the server's asset
bundle and configured local pet-sample fixtures in an isolated browser context,
without writing pet files or using the user's browser profile.

The installed suite also loads the original Alley Cat AC/CATMASTER include
chain through native resource acquisition and parsing. Its geometry component
checks cover added balls, lines, base/color overrides, paint directions,
untouched backing, copied scratch padding, texture repair and balanced owned
allocations. The same parsed sections also drive actual fur parsing, deep copy,
finalization and deletion, checking all six original markings and their retained
colors, ball/paint selections and padding. Node suites additionally compose all geometry defaults, clothing
construction/removal, adjustment and fur parsing/copying/finalization through
the outer loader, followed by actual reset cleanup. Clothing tests cover
resource-row category scanning, delimiter limits, Small-library ownership,
typed geometry parsing, record copying and native unwind behavior. Module-loader
tests cover original path branches, live global/input reads, export validation,
cleanup and error publication. Clothing packets and browser module/resource
providers cover imported originals, bounded PE metadata, shared common Rez
identity, acquisitions/releases and malformed inputs. Full image/world startup
ownership remains separate.
Geometry regression tests also compose BHD cache purge and sizes, counted LnZ
binding, base/added-ball initialization, texture owners, frame invalidation and
typed clothing attachment. Appearance tests remove and restore actual flat
clothing around saved overrides, including raw PetzInfo bytes and native unwind
ordering. Original Argyle and Reindeer CLZ fixtures pass parsing, attachment and
removal for both species with balanced ownership. Added-clothing tests cover
geometry insertion, parent/category/color remapping, transform rounding, hole
reuse and removal. Original Bowler, Antlers and Sphinx Hat ArabHost resources
also pass parsing, attachment and removal for cats and dogs, retaining complete
line padding and balancing owned allocations. Floating-point regressions cover
rounding across the smallest normal number in both signs. These component checks
do not establish main-game ownership
or visual parity.
Saved-clothing tests additionally load original Argyle/Bowler descriptors through
module lookup, native CLZ parsing, exact typed copy construction and deferred
module cleanup, checking independent adult/juvenile ownership. Utility tests
compose actual constructor bodies and shared ID/registry state through bootstrap.
The sound startup suite loads original Alley Cat ACSND through native `rt`
resources, resolves all623 entries, and checks lock/cursor/exception ordering.
Its raw mixer constructor, initializer, stop and deleting destructor run as
native defaults, with event/device setup, timeout, callback mutation, sparse-byte,
ownership and failure-prefix tests.
Device/thread/COM services remain explicit test boundaries; audible playback and
application-owned audio startup remain separate requirements.
Original executable
tests pin their complete bodies, data tables, helper calls and relevant CRT
scanner implementation. These checks do not establish complete game startup.

`native-lnz-heap.test.mjs` composes original STBL/CAT BHD startup with complete
Alley Cat `57d920`: adult/juvenile resources, geometry, textures, blend, Ballz
rebuild, actual mixer initialization and623 sound names. Explicit platform calls
and timestamps remain fixtures; CAT and Alley SCP use real reset/queue methods.
The provider supplies original resources from the imported bundle, with no direct
installation-file grafts. The concrete factory owns the actor's module tables.
Owned resources, mixer handles and retained Ballz texture
slots return to the pre-breed baseline using native cleanup primitives; this is
not a full actor destructor test. Breed startup-value tests independently verify
all32 original modules and nine behavior families. Trait tests cover live raw
attitudes, source/local decay, unsigned time arithmetic and failure prefixes.
The server suite also traverses the startup modules' relative import graph to
ensure every dependency has a JavaScript route before browser execution.

Identity startup regressions cover owned ANSI text, sparse ancestry GUID storage,
the constructor timestamp and publication order. Biorhythm cases cover recent-save
retention, signed elapsed time, conditional RNG, raw trait aliases and live owner
replacement. Drama tests verify deep-copy growth, zero-sized allocations, native
unwind and repeated initialization. Matchmaker cases cover the exact seed/species/
age encoding, last-mate GUID exclusion, strict fertility thresholds and callback
mutation. Bootstrap tests exercise these defaults rather than replacing each
stage with an event-recording callback. Original executable tests pin each body,
virtual target, time constant and UUID import used by these checks.
The original Alley Cat shared-heap fixture additionally runs its verified local
Genome override and real new-pet/trick construction, then publishes attitude
owners and performs Personality self-learning, biorhythm, Drama and Matchmaker
initialization. Its temporary LnZ has balanced heap/library/stack lifetime.
Recovered Genome/attitude, Personality, RelationshipManager and Drama destructors
release those owners; this is not a full actor-destruction or gameplay-parity claim. Breed override
evidence covers all32 DLL bodies; branch tests distinguish copied masks and
the original breed-specific random thresholds.

Startup resource tests verify all32 imported breed inventories and exact source
slices, malformed/changed payload rejection, shared module identities and balanced
leases. Bunny retains its missing texture declaration; Poodle retains PD and
RAW_PD without an invented default. Concrete factory tests verify all32 GetSprite
layouts, descriptor modes, LoadInfo copies, secondary tables and Host casts
against independent module/EXE evidence. The fresh-browser startup check fetches
the real packet and constructs an Alley actor through the served factory.

Ownership tests cover Genome/descriptor deletion, Personality reference release,
Drama nested vectors and RelationshipManager rows. Nonempty reference rings and
native versus host exceptions during unlinking verify partial cleanup and retained
owners. These checks do not establish complete application shutdown or adoption
replacement; full PetSprite destruction remains open. Complete PetzInfo deletion
is verified separately against the restored original Pouncer save.

Additional shared-heap regressions cover the PetzInfo owned-record phase, recursive
ancestry, trick-memory allocations, and individual/aggregate LnZ destruction.
They verify native cleanup order, populated reference rings, reverse row unwind,
stream pointer reloads and preservation of the containing receiver. Original EXE
tests pin the reached bodies and unwind handlers.

`native-script-action-storage.test.mjs` queues a real transition and requested
action from shared heap records, checks exact queue order and selector advancement,
and verifies that later graph-pointer replacements and raw field mutations remain
visible. Cursor/reference and draw-point suites cover the native singleton getters,
owned temporary references, wrapped midpoint arithmetic and clipping order.

With the original installation and server available, run the clothing resource
pipeline in a fresh Edge context:

```powershell
$env:PETZ_GAME_DIR = 'D:\Others\Petz 5'
python -m tests.check_native_clothing_browser --url http://127.0.0.1:8000
```

This covers10 cat/dog cases from five original CLZ resources through native
resource acquisition, `rt` CRLF conversion, randomized directive preprocessing,
section selection and typed geometry parsing. It checks exact categories,
parts, paints, lines and balanced resource, heap, library and texture ownership.
The image service supplies four explicit test pixels; this is not a check of
original image decoding, rendering or full actor startup. A second fresh-browser
probe checks the actual HTTP187-entry clothing catalog, five original module
packets, native module loading, verified CLZ bytes, shared common Rez identity
and balanced cross-provider resource leases.

Add **?installed=1** to also test imported original assets (the historical flag
name does not require an installation when using the project-local server): the
original action traces above, their
frame-geometry responses, automatic transitions, cue positions, both paths
of an original chance/else action, CAT 1244's yaw timeline, CAT 1's enable/cue
behavior, and changed rendered pixels for drift and synthetic-caller aiming.
Synthetic aiming tests cover acceleration/braking, damping, signed rounding,
wrapping, enable/mode separation, reset, rate/default handling and work budgets.
Timed-alignment tests cover delayed initialization, lexical frame counting,
lookahead random draws, fractional truncation, call boundaries, no-request
go/stop semantics, original DOG 291 turning and synthetic-caller CAT 398 alignment.
Glue tests cover exact heading thresholds, raw wrap differences, physical versus
controller yaw, hidden/default anchors, completion and call/loop boundaries,
metadata failures, and unchanged original DOG 205/98/204 joins.
Three focused platform checks run with actual Edge tasks and Canvas output:

```powershell
python -m tests.check_browser_message_platform
python -m tests.check_browser_surface_platform
python -m tests.check_browser_palette_platform
```

The palette check reads the verified imported application palette bundle in
`assets/source`. These checks verify browser platform boundaries, including
native timer delivery, final native blit pixels and real CSS system colors;
they do not start the complete application. The Node message regression also
checks that posting an allocation pointer does not retain or dereference it
when MSG bytes are retrieved after that allocation has been freed.

These tests do not access browser pet saves. The API
accepts bounded JSON frame lists at `POST /api/frames/{breedId}`; it only reads
geometry and does not persist or execute a submitted script.

