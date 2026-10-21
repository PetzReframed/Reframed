# Testing and fidelity validation

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Validation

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

Run the native JavaScript component suites with Node:

```powershell
$env:PETZ_GAME_DIR = 'D:\Others\Petz 5'
node --test tests/*.test.mjs
```

This workspace also has Node at
`.venv\Lib\site-packages\playwright\driver\node.exe` when it is absent from `PATH`.
The startup suites cover native library preparation/cloning/cleanup, seed and
breed selection, adult/juvenile loading, state-name ownership and added-ball
copying. Original STBL bytes are exercised through the resource provider and
numeric-ID loader. Executable evidence tests pin the corresponding full bodies,
call order and exception tables; these are component checks, not gameplay parity.
The age-geometry suites also exercise actual owned adult copying before blending,
deep clothing/fur/adjustment ownership, padding, integer wrap, extreme floating
point inputs and startup vtable routing. Module queue tests retain deferred
release and distinguish flushing from exit storage destruction.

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
Its raw mixer constructor, initializer, stop and deleting destructor now run as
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
are test fixtures. Owned resources, mixer handles and retained Ballz texture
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
Initialized relationship and Drama vectors remain owned by the live actor;
this is not a full actor-destruction or gameplay-parity claim. Breed override
evidence covers all32 DLL bodies; branch tests distinguish copied masks and
the original breed-specific random thresholds.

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
These tests do not access browser pet saves. The API
accepts bounded JSON frame lists at `POST /api/frames/{breedId}`; it only reads
geometry and does not persist or execute a submitted script.

