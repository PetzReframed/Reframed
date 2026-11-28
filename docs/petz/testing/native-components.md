# Native component tests

[Documentation](../../README.md) | [Testing](README.md)

Component tests of the ported native code: start-up and ownership, saved-pet deserialisation, the world and audio
fixtures, behaviour filters, the renderer and the script and original-resource suites, the Application resource
transport, browser pet storage and the Application's close. They establish what one routine or module does for the
inputs of the test; each section says what it leaves to the browser checks of the other pages.

## JavaScript components

Run the native JavaScript component suites with Node from the repository root:

```powershell
$env:PETZ_GAME_DIR = '<the original Petz 5 installation>'
node --test tests/petz/*.test.mjs
```

`tests/petz/native-stack-provider-registration.test.mjs` reads `web/*.js` without
running it. It collects every `getNative<Name>StackBytes` name a module asks
for and checks that `web/petz/browser-native-application.js` registers it. That
file is the one place where both the worker and main-thread runtimes build
their world. The test also fails if a module builds such a name at run time,
because then the name cannot be checked from the source. A missing provider
only fails when the real page reaches that code path; component tests miss it
because their fixtures install their own providers.
The original-resource tests give their world a stand-in for each provider the
page registers and the world lacks (`0xa5` bytes, sized by the last argument),
from one list that
`tests/petz/native-production-stack-names.mjs` reads from the page's source in
both of its forms: the loops over lists of names and the providers given one by
one.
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
saved rectangle bytes and native versus host failure prefixes. Editor entry
and exit tests additionally cover the real drawing port and Horizon, listener
registration, object-state options, custom and non-advanced cleanup, live
pointer reloads and native failure prefixes. Empty/nonpositive state restoration
uses the actual CDataFile reader; repeated resets preserve retained ownership.
Page tests cover resource title formatting, placement, window replacement and
captured imports using platform callbacks. Production-page acceptance of the
initial modeless page and its Advanced menu, in both runtimes, is in
[Playscene Editor checks](playscene-editor.md). Run the focused suites with:

```powershell
node --test tests/petz/native-editor-area-*.test.mjs tests/petz/native-editor-page.test.mjs tests/petz/native-editor-outline.test.mjs tests/petz/native-editor-object-state.test.mjs tests/petz/native-editor-globals.test.mjs tests/petz/native-download-area-destruction.test.mjs tests/petz/native-goto-menu.test.mjs
python -m unittest discover -s tests/petz -t . -p "test_native_editor_area_*.py"
python -m unittest tests.petz.test_native_editor_page tests.petz.test_native_editor_outline tests.petz.test_native_editor_object_state tests.petz.test_native_editor_dialog tests.petz.test_native_editor_backdrop tests.petz.test_native_editor_update
node --test tests/petz/native-editor-dialog.test.mjs tests/petz/native-editor-backdrop.test.mjs tests/petz/native-editor-update.test.mjs
python -m tests.petz.check_browser_editor_modeless
python -m tests.petz.check_browser_native_editor --runtime main
python -m tests.petz.check_browser_native_editor --runtime worker
node --test tests/petz/native-editor-save.test.mjs
python -m unittest tests.petz.test_native_editor_save
python -m tests.petz.check_browser_native_editor_save --runtime main
python -m tests.petz.check_browser_native_editor_save --runtime worker
node --test tests/petz/browser-native-playscene-persistence.test.mjs
python -m tests.petz.check_browser_native_playscene_storage
node --test tests/petz/browser-player-backup.test.mjs
python -m tests.petz.check_browser_player_backup --runtime worker
python -m tests.petz.check_browser_player_backup --runtime main
node --test tests/petz/native-editor-open.test.mjs
python -m unittest tests.petz.test_native_editor_open
python -m tests.petz.check_browser_native_editor_open --runtime main
python -m tests.petz.check_browser_native_editor_open --runtime worker
python -m tests.petz.check_browser_native_editor_open --custom-scene --runtime main
python -m tests.petz.check_browser_native_editor_open --custom-scene --runtime worker
python -m tests.petz.check_browser_native_editor_objects --runtime main
python -m tests.petz.check_browser_native_editor_objects --runtime worker
# also covers the mousehole popup (exe menu 202, UI bundle v14); press away
# from the Case: a press over the Case handle or a mouse never reaches it
# and ledges on page 3 (exe menu 200; a deleted ledge's one-pixel Ledge is
# reused by the next New Ledge)
# and below-horizon areas on page 12 (exe menu 204: Footprint, Hole,
# Rollable, Growable; Contact Soundz' "NO SOUNDS SELECTED")
# and paths on page 14 (exe menu 220: Select This Path, Delete This Path; the
# grayed rows' commands are sent to the dialog after Escape)
# and interactions on page 15 (exe menu 207: Show Bitmap, Select This
# Interaction, Delete this Interaction; the removed and grayed rows' commands
# are sent to the dialog after Escape)
python -m tests.petz.check_browser_native_editor_objects --custom-scene --runtime worker
node --test tests/petz/native-editor-objects.test.mjs tests/petz/native-mouse-target.test.mjs
python -m unittest tests.petz.test_native_editor_objects
python -m unittest tests.petz.test_windows_editor_modeless
python -m unittest tests.petz.test_native_download_area_destruction tests.petz.test_native_goto_menu
python -m tests.petz.check_browser_editor_text
```

`python -m tests.petz.check_browser_native_editor_inventory --runtime main` (and `--runtime worker`) checks the
inventory of a fresh Editor on both runtimes: the initial Lair, no stock and no ledges, the Horizon and the 500 by
500 draw port, seven empty content and selection vectors, one timer listener and the retained Icons. A real Go To
exit retires both temporary owners and clears their pointers and vectors; re-entry keeps the Lair and the Icons and
replaces the temporary owners. A refresh reconstructs that inventory. The game's Close with the Editor still active
leaves no heap, stack, graphics, audio, watcher, window, message or display owner, with input disposed. It does not
repeat the save, open and custom-file checks below.

The check found two omissions in the port's teardown, both corrected and covered by component regressions (they
are corrections of the port, not fixes of the original game):

- World-controller retirement dispatches the canonical Editor `+74` through the existing inherited `+7c` exit.
- Graphics retirement accepts the canonical Editor draw-port table and reads each shared renderer child's actual
  `+0` table. The backdrop publishes its raw allocation to automatic scratch `+10` before it creates a field view,
  so a later pointer read need not return that view; the existing surface destruction handles the original
  destructor and free order. The regressions cover the exact scratch-first publication, stock raw surfaces,
  rejection of a copied table and unchanged clean-up of a failure prefix.

The Editor open check describes and saves a playscene with real input, then:
1. leaves through the supply shelf's Go To and requires the recorded state
   (size, page, name, Advanced) in the browser registry;
2. enters again and requires the restored scene;
3. on page 0 chooses "Create New Playscene" (fields cleared), then the saved
   playscene;
4. requires description, name, Rollable, Growable, the title, the ticked
   Roll/Grow boxes and the page-19 texts;
5. after the world checkpoint commits, reloads and repeats entry and opening.

`--custom-scene` replaces steps 2–5. After leaving the Editor it presses the
Adoption Center's Go To, requires the saved playscene in Custom Scenes
(`0x2ee0`, enabled) and chooses it. The Editor Area must enter in custom-scene
mode 22, whose construction opens the file through `100101a0` with flag 0, so
`+f44` and `+ce4` are set. It must carry the saved name, description, author,
Rollable, Growable and ID with an empty stack, and show no wizard. After 60
ordinary updates with no errors it leaves through the Case's Go To. The
recorded Editor state in the browser registry must be unchanged, because
KillTempAlpo skips `1000ca80` in mode 22. Both runtimes passed.
The scene draws black behind the Case, since the test playscene has no
backdrop; this has not been compared with the original.

## Native saved-pet deserialization

The saved-pet reader and writer suites exercise a non-pregnant male cat's `.pet` file using native constructors
and shared storage. The LnZ, base, pregnancy, offspring and Genome reader tests take the save of a built male cat
(with a built second female cat and a built male dog where a test needs more than one PetzInfo);
`native-petz-info-reading.test.mjs` asserts on event history and relationship records, which a newly adopted pet
does not have, and reads a built male cat that has lived 2,000 updates with a built female cat
(`native-lived-in-pet-fixture.js`), as `native-pet-save-deserialization.test.mjs` does.
Coverage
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

The authored Petz 4 history case writes two native event types and reloads them just before the two-day adjustment
threshold and again after three days. It checks both timestamp vectors, signed wraparound, unchanged event values
and the matching conception-time adjustment. An injected thumbnail allocation error leaves the adjusted owners
available for teardown. The source save bytes remain unchanged.

The same suite runs the native file scanner over a selected read-only namespace
containing the built male cat that has lived (as above). It verifies real file-handle closure,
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
python -m tests.petz.check_native_world_frame_browser --url http://127.0.0.1:8000
```

This check fetches original resource packets and production modules through the
server; only portable test helpers are intercepted locally. It constructs the
native pet and completes55 world updates on an actual Canvas, matching Node's
actor rectangles and checking partial pet pixel publication. Its fixed clock/RNG,
shell-platform inputs and sound COM/events remain fixture inputs. Direct update
calls do not test browser timer ownership or production audio.

`browser-acm-platform.test.mjs` compares the reached original KPLAY1 conversion
with Windows ACM, including complete-block output and the zero-filled tail.
The install-free `native-wave-file-loading.test.mjs` cases mount generated IMA
and Microsoft ADPCM RIFF files and check the exact PCM16 samples and zero-filled
tails after the native file loader calls the browser ACM adapter. They also
check the conversion counts and that closing and destroying the loaded WaveFile
releases its file and storage owners.
`check_browser_audio_platform.py` separately renders real PCM8/16 mono/stereo,
gain, pan, looping and completion notifications in Edge. It also composes the
recovered native mixer, WaveFile copy, selector, Lock/Unlock and Play with actual
Web Audio rendering, and checks activated live AudioContext playback. These
adapter checks are supplemented by the shared native world audio regression:

```powershell
python -m tests.petz.check_native_world_audio_browser --url http://127.0.0.1:8000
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

## Startup and ownership

`tests/petz/browser-thread-last-error.test.mjs` assembles the heap, surface,
process, filesystem, read-file, palette, directory-watch and device platforms in
the production `Object.assign` order and checks that the world's `GetLastError`
returns the code of the last failing call whichever platform made it: a failed
MoveFileA after the startup MMouse open reads 2, 183 or 3 and FormatMessageA
formats each; and that success paths keep or clear the value as Windows 11
kernel32 does.

With the project server running and state-name resources imported, check the
served startup module graph and actual original-resource loading in fresh Edge:

```powershell
python -m tests.petz.check_native_startup_browser --url http://127.0.0.1:8000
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
`tests/petz/test_native_goal_candidate_filters.py` (needs `PETZ_GAME_DIR`) also
counts the routes of `web/petz/native-goal-candidate-filters.js`: each of the 107
original goal descriptors must have exactly one (a table comparison in the
dispatch, a social wrapper row or a zero filter). It reads the dispatch's
comparisons on the table address read once (`address===`,
`.includes(address)`) as well as on `table?.address`.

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

## Renderer and inspector checks

With the server running, open **http://127.0.0.1:8000/tests/renderer** to run the
dependency-free browser renderer tests. They use synthetic geometry and do not
read or write browser saves. Tests cover taper widths, zero-width/coincident
endpoints, interpolation, rotation, yaw wrap and turn direction, independent
camera/script angles, omissions, rasterized line colors, projected glue joins,
fixed-reference anchor pixels, unchanged no-glue output, and
source-model immutability. This is not a visual-parity test against Petz 5.
Renderer tests also verify scene-preserving placement and display zoom without
changing native sampling.

For opt-in end-to-end checks, keep the local server running on port 8000 and run, with Microsoft Edge and the
Python Playwright package installed:

```powershell
python -m tests.petz.check_idle_browser
python -m tests.petz.check_head_orientation_browser
python -m tests.petz.check_eyelids_browser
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

These checks are not part of standard-library unittest discovery or an
application runtime dependency.

## Scripts and original-resource components

Open **http://127.0.0.1:8000/tests/scripts** for synthetic script-runner tests.
To run that suite in a fresh headless Edge context with the optional Playwright
dependency, use:

```powershell
python -m tests.petz.check_script_vm_browser --url http://127.0.0.1:8000
python -m tests.petz.check_script_vm_browser --url http://127.0.0.1:8000 --installed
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
is verified separately against a restored built test male cat.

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
$env:PETZ_GAME_DIR = '<Petz 5 installation>'
python -m tests.petz.check_native_clothing_browser --url http://127.0.0.1:8000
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
python -m tests.petz.check_browser_message_platform
python -m tests.petz.check_browser_surface_platform
python -m tests.petz.check_browser_palette_platform
```

The palette check reads the verified imported application palette bundle in
`resources/petz/source`. These checks verify browser platform boundaries, including
native timer delivery, final native blit pixels and real CSS system colors;
they do not start the complete application. The Node message regression also
checks that posting an allocation pointer does not retain or dereference it
when MSG bytes are retrieved after that allocation has been freed.

These tests do not access browser pet saves. The API
accepts bounded JSON frame lists at `POST /api/frames/{breedId}`; it only reads
geometry and does not persist or execute a submitted script.

The production Application resource transport has focused checks for checksum
failures, malformed manifests, shared-string restoration, the raw byte table
(publication, `$nativeBytes` restoration with separately owned buffers,
malformed references, a damaged table, and `.bin` routes), packet publication
and HTTP path handling:

```powershell
python -m unittest tests.petz.test_native_application_bundle
node --test tests/petz/native-application-loader.test.mjs tests/petz/native-base64.test.mjs
```

`tests/petz/native-base64.test.mjs` compares the shared resource decoder with
verbatim copies of the four checks it replaced (size-implied padding, the
self-padding alphabet regex, the quartet regex and a plain `atob`/`btoa`
roundtrip), including each check's error category. Inputs are every
four-character text over 14 symbols (alphabet edge values, `=`, `-`, space,
newline, Latin-1 and non-Latin-1 characters), two-quartet texts with every
trailing pattern, canonical encodings of 0 to 299 random bytes and of 1 MB,
every single-character mutation of short encodings and every unused-bit
pattern of their last character. It also checks that transported bytes decode
to fresh copies of the right size.

After preparing the native application bundle, the browser harness loads it
through the actual server routes and disconnects networking before constructing
the Application. It uses the original Intro controls and checks native stack,
display and timer ownership. `--updates 20` additionally exercises the native
application timer and checks that a nonuniform frame reaches Canvas:

```powershell
python -m tests.petz.check_native_application_bundle_browser --updates 20
```

The current published 32-breed, 36-packet bundle passes this check with
17 registered scenes, including canonical Snow Scene, 388 actors and 49 mixers.
The original Intro pages 2006/2007 complete, followed by twenty dispatches
(final native tick 19), with zero automatic frames, display leases, message
faults or post-load requests.
This checks startup and bounded Adoption Center updates, not Snow Scene entry.

Start-up time of the served page fell several times over when the shared decoder and the byte transport were added;
the measurement and its method (back to back against a copy of the same tree whose bundle is in the old format) are
in [start-up resource loading](../performance/startup.md#startup-resource-loading).

## Browser pet storage

Browser pet files use the checksum-verified immutable file library and transactional file-name heads described in
[file storage](../interface/file-storage.md). Each check runs in a fresh isolated Edge profile.

- `python -m tests.petz.check_browser_native_pet_storage`: exact bytes after reopening, a quota failure in the head
  transaction, compare-and-swap conflicts between two tabs, and retention of earlier blobs in a library supplied
  from outside.
- `python -m tests.petz.check_browser_game_reset_storage`: a cancelled or failed Close and a rooms-only reset
  preserve storage; a reset of all data clears native heads, owned blobs and prototype pets in order while keeping
  breed and unrelated records, and the owner can reopen. The check's HTTP fixture serves binary files with their
  MIME type (a WebAssembly file decoded as text once failed the fixture, not the storage).
- `python -m tests.petz.check_browser_native_pet_retention --out <new folder>`: retention in the version-2 owned
  library, with real IndexedDB cases and the fallback when Web Locks are absent. It pauses a read between its head
  snapshot and blob verification, and a write after the blob import is committed but before the head
  compare-and-swap; a concurrent collection waits for both. It also checks shared hashes across all folders,
  immediate cleanup after a stale compare-and-swap, a quota abort, a maintenance failure after publication, a
  queued Close, a blocked upgrade, Window and Worker locks and the order of Reset. It establishes storage
  behaviour, not autosave in the whole game or timing.
- `python -m tests.petz.check_browser_native_pet_persistence` runs a writable built male cat
  (`tests/petz/built_pets.py`) for ten native updates offline, frames its live state through `4d9d20`, injects a
  real IndexedDB failure of the head write, resumes with Retry, reopens the committed bytes and deserialises
  a fresh native owner (the earlier runs, with the saved test male cat, committed 59,148 bytes; the check has not
  been run since it builds its cat). The source pet file is unchanged and native owners balance on disposal. The fixture supplies
  the Retry choice; the dialog of the main page is covered separately, and this check alone does not establish
  admission, the save button and reload on the main page.

The Node tests `browser-native-save-boundary.test.mjs`,
`browser-message-platform.test.mjs`, `browser-application-client-input.test.mjs`
and `browser-native-pet-persistence.test.mjs` check the asynchronous save boundary:
simulation pauses, queued input and materialized timers retain order, capture
notifications wait, reentrant saves fail, and the prior running/stopped state
returns after successful commits and handled failures. Native filesystem updates
occur only after durable commit; failed attempts retain the previous mounted file.

The Application close/cleanup regressions are
`tests/petz/native-application-close.test.mjs`,
`tests/petz/native-application-cleanup.test.mjs`, and
`tests/petz/native-application-graphics-destruction.test.mjs`.
They cover the native close confirmation and corrected modal-counter branch,
watcher/timer stop ordering, suspended durable-save continuation, and actual
cursor/Stack/renderer/surface destruction with allocation balance and native
exception unwinding. `tests/petz/test_native_application_close.py` checks the original
complete bodies, platform imports and renderer exception map. These are bounded
module tests, not a claim that the main page completes native shutdown.

`tests/petz/check_native_cursor_browser.py` also verifies the shutdown cursor's
`IDC_ARROW` request through the browser's standard arrow, alongside the 98
original custom cursor images, hotspots and pixel hashes. Other unsupported
system cursor IDs still fail explicitly.

`tests/petz/check_browser_native_application_close.py` exercises the actual main page
with the prepared 32-breed bundle, blocks network after preload, completes the
original Intro, and closes after a completed phase-2 update. It verifies that
Escape leaves the Yes/No confirmation open and No restores a balanced modal
counter before attempting Yes. The current run completes native Application
cleanup, including actor/Area retirement, behavior descriptors, graphics and
media and the subsequent CRT exit, including Application interface destructor
`406840`. A successful run additionally requires no owned
windows/classes, timers, queued messages, active workers or display leases.
This early-close scenario is separate from the 20-update main runtime check.

`PETZ_NATIVE_MENU_EXIT=1` selects the same browser check through the actual File
menu and original Exit command. The actual browser path now opens the native
File menu, posts WM_CLOSE, queues command 18, verifies Escape/No, and repeats
Exit/Yes through native cleanup and all CRT callbacks to the closed state, with
zero network requests, windows/classes, timers, queued messages, active workers,
owned bitmaps or automatic frames. The focused
`browser-native-close-confirmation`, `native-application-commands`,
`native-shell-timer`, and `browser-message-platform` Node tests verify that an
Exit retains its command snapshot and captured HWND while awaiting confirmation,
then resumes later commands and the fast timer tail before cleanup. They also
cover cancellation, repeated Exit commands, failure ownership, and duplicate
queued continuation claims. Original-source tests pin this ordering; these
checks establish this early phase-2, empty-roster shutdown. Its final ownership
audit reports zero heap/global allocations, locks and retained bytes, together
with zero display bindings. This bounded proof does not cover shutdown after
arbitrary sustained gameplay.

The Case and Cursor actor teardown checks are
`tests/petz/native-case-destruction.test.mjs` and
`tests/petz/native-cursor-actor-destruction.test.mjs`, with original-source checks in
the corresponding Python files. They construct real native owners and verify
conditional scalar freeing, intrusive observer retirement, and allocation
balance. Case tests additionally check all three option writes, captured center
coordinates, live Host virtual-base resolution, and native versus host failure
ownership through its member unwind chain.

The populated close (`PETZ_NATIVE_CLOSE_POPULATED=1`) imports the test male cat built for the run through the page, admits it
through the native Case and runs at least ten live updates before File > Exit. It tests Escape and No, then Yes,
checks the committed pet file with the independent pet-file reader and with
`tests/petz/native-closed-pet-original.test.mjs`, and requires zero native heap and global allocations, bytes and
locks, automatic frames, audio interfaces, COM initialisations and mixers, watchers, windows and classes, display
bindings and leases, owned bitmaps, timers and queued messages. In the recorded run the cat was admitted at tick 35
and the game closed at tick 46; the 59,188-byte result passed both readers, the source file stayed unchanged and no
request followed the preload. `PETZ_NATIVE_HEAP_AUDIT=1` records the origin of surviving allocations without
changing ownership or acceptance. Before the Enchanted Box's goal-target and Host-save slots and Oberon's reference
unlinking were ported, the populated close stopped at them. Longer populated runs are in
[shutdown after sustained gameplay](soaks-and-long-sessions.md#shutdown-after-sustained-gameplay).

`tests/petz/check_browser_application_entry.py` times out; it did so before these changes as well, and the cause
has not been looked for.

## One species table for the game code

`tests/petz/test_species_table.py` is an asset-free unit gate in the source build's list (see
[the game's species table](../../formats/asset-layout.md#the-games-species-table)). It checks that the rows of
`server/petz/species.py` are whole and distinct, that `SPECIES` of `tools/petz/assets/tree.py` has the same species
in the same order with each row's engine folder, ending and breed, that the pet reader's folder table made from the
rows equals the one it listed by name before, and (with Node) that `web/petz/species.js` exports the same rows and
the pig's and the bunny's two paths. The lists that read the table are covered by their existing tests:
`tests.petz.test_rehoming`, `tests/petz/browser-local-files.test.mjs`, `tests/petz/browser-local-pet-files.test.mjs`,
`tests/petz/native-content-switch.test.mjs`, `tests/petz/native-pigs-bunnies.test.mjs` and the served-module walk
`tests.petz.test_server.ServerTests.test_native_startup_import_dependencies_are_served`. No local run of these is
recorded for the change that introduced the table.

## Application and native runtime observations

The application checks cover specific installation modes, scenes and rosters. For example, startup with all 32 breeds completed 20 offline updates, while the original Alley Cat completed 200 native simulation ticks after networking was disabled. The detailed record identifies the runtime, number of updates, resource owners and cleanup assertions for each observation. [Application observations](https://github.com/PetzReframed/Reframed/blob/db7251a7ccc4f9acec5b5dd025ba5185dff0386b/docs/project/implementation-status.md#application) · [Native runtime coverage](https://github.com/PetzReframed/Reframed/blob/db7251a7ccc4f9acec5b5dd025ba5185dff0386b/docs/project/implementation-status.md#native-runtime-coverage)
