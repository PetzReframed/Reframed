# Start-up and loading checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about starting the game: the loading indicator, start-up with one species installed, the Family
Room and Case at start-up, the platform adapters a start needs, memory released after loading, load on demand,
delivery of the bundle, the capability check, and the start through the production route. How the bundle is built
and served is in [Running locally and managing assets](../../setup/assets-and-running.md) and
[Docker](../../setup/docker.md); what a start costs is in [Start-up time](../performance/startup.md) and
[Memory](../performance/memory.md).

Browser checks run headless Edge without GPU unless stated. Times and sizes are single development measurements on
a machine that also ran other work; they show proportions, not a benchmark.

## Loading indicator

```powershell
python -m tests.petz.check_browser_loading_indicator --runtime main
python -m tests.petz.check_browser_loading_indicator --runtime worker
python -m tests.petz.check_browser_loading_indicator --runtime main --scenario phases --repeat 3
python -m tests.petz.check_browser_travel_paint_determinism --updates 60 --at 20
```

`tests/petz/check_browser_loading_indicator.py` checks the startup loading picture and travel indicator on the production page:

- the framed Reframed loading picture and progress bar through every start-up text, switching to the compact turning ring for "Building Family Room…" during Go To travel, both gone afterwards;
- never shown when the deployment hides `toolbar.loading_indicator` (`tests/petz/test_runtime_config.py` checks the
  key's syntax);
- gone when a page error stops the game while "Building …" shows, and when an aborted resource file stops loading;
- the reduced-motion pulse on the indeterminate loading bar.

With `--runtime main` the browser is traced (categories `viz` and `blink.user_timing`): the compositor keeps
drawing frames during each long start-up step while the ring is shown and draws none during the same steps with the
ring hidden. Each travel build task of at least 250 ms must also draw compositor frames while it blocks the page's
thread, because the timer waits one frame so that the ring is painted first; `--repeat N` runs that scenario N
times. `--screen-capture` (it opens a visible browser window) copies the screen during the long steps: the ring's
pixels change between copies and the game area beside it does not.

`tests/petz/check_browser_travel_paint_determinism.py` shows that the one-frame wait changes nothing the game
computes: the virtual-time start-up case on the main thread, with the Family Room queued after update 20 of 60, runs
once with the page's scene-load owner and once without, and must give the same display hash, random draws and
digest, ticks, publications and scene.

## Bootstrap loading feedback

`tests/petz/browser-app-bootstrap.test.mjs` runs the real entry body with deferred module services: the waits for
configuration and interface keep a visible localised status, controls are mounted only after the policy resolves,
each dependency failure stays an alert after the other promises complete, and an exception while mounting removes
partial controls. The HTML carries accessible fallback text before the entry imports finish. These are unit tests;
they measure no start-up time.

### Startup compatibility warning ownership

A script that has nothing to do with the game (a blocked analytics script, a browser extension) must not turn the
loading line into the message that the browser is too old. The fallback accepts only failures of the entry script
and module syntax errors from the entry directory. `tests/petz/browser-capabilities.test.mjs`,
`tests/petz/browser-app-bootstrap.test.mjs` and `tests/shared/build-web-release.test.mjs` cover source and versioned
release paths, extension errors, proxy subdirectories and failures after the bootstrap line is gone; the release
fixture verifies that URL rewriting keeps the entry marker. The steps `bootstrap_scripts` and `unreadable_script` of
`tests/petz/check_browser_capabilities.py` passed in Edge against a source-only server: a delayed entry
with blocked analytics and extension errors shows no alert, and a real syntax or download failure of the entry
still shows the message with the diagnostics link. No game assets are loaded in these steps.

The source-only PR browser job runs these checks together with the diagnostics report and twelve required-capability
refusals. It serves the canonical `/petz/` page through the normal handler with empty asset paths. Each refusal
must occur before a request for the native application manifest or packets. Run
`python -m tests.petz.check_browser_capabilities --browser chromium --source-only` to select this scope.

The `runtime-handoff` case verifies the diagnostics verdict and actual worker creation for main-thread fallback and
for worker startup without `Atomics.waitAsync`. Both paths reach the first native manifest request and report the
source-only server’s missing-resource response. The full engine probes still verify that both paths reach gameplay.

## Single-species production startup

`tests/petz/native_species_installation.py` gives a test an installation with only Catz or only Dogz through the
normal content-addressed manifest: it leaves out the other species' breed packets, sound provider and virtual
breed files and recalculates the three changed JSON packet hashes; original resource bytes and the production
JavaScript are unchanged. The native loader derives Catz `0` or Dogz `1` from the species DLL it accepts and its
LOGO resource. It is a test fixture, not a mode a player can choose.

On the worker runtime both installations start: Catz loads only the Petz and Catz general and sound modules and
puts a Milk Bottle and a Yarn Ball in the Adoption Center; Dogz loads the Petz and Dogz modules and puts a Bone and
a Rubber Star Ball there. Close leaves no heap, stack, audio, window, graphics, watcher or message owner. The start
needs the default string route of `nativeApplicationInitialize441950`, which keeps the current Shell module, the
precedence of address overrides, menu command `0x4e46` and the original 50-byte and 512-byte destinations
(component tests and original-source tests).

This establishes start-up and the stock of an empty roster. Upgrades of an installation within one profile are
checked for the [Family Room](rooms-general.md#family-room-species-upgrades) and the
[Haunted Mansion](rooms-castle-and-haunted-mansion.md#haunted-mansion-species-upgrades).

## Family Room and Case at start-up

**Family Room.** `tests/petz/native-family-room-startup-original.test.mjs` constructs and enters the original room
with the populated suitcase in all three modes (Catz, Dogz, both). It checks the selected toys, two ledges, the
Lairs of the mode, placement of the restored pet, fourteen, twelve and sixteen active scene children, retained
module owners, resource leases and clean-up of temporary storage. `PETZ_FAMILY_TICKS` sets a longer run. Component
tests initialise both original Lairs and all five background actors, check the six starter-toy factories against
their module exports and shared allocation layouts, and load the picture frame's descriptor, sprites, sounds,
saved options and fallback BMP through the native toy initialiser (every scaled picture pixel, clipped fills and
packed destination rows compared).

The same fixture runs in Edge with networking disabled before native construction:

```powershell
python -m tests.petz.check_native_family_room_browser --url http://127.0.0.1:8000 --ticks 20 --audio
python -m tests.petz.check_native_family_room_browser --url http://127.0.0.1:8000 --interaction
python -m tests.petz.check_native_family_room_browser --url http://127.0.0.1:8000 --flight --modes 0,1,2
```

| Option | Verifies (all without a request during play) |
| --- | --- |
| `--ticks N` (omit for construction and transition only) | All three world phases for N updates; the restored pet's tick on every update; the first 640 by 480 room frame and then native dirty-region updates in real Canvas pixels. The pet's delay expires at tick 20. |
| `--audio` | The real Web Audio and ACM adapters; triggered sounds must contain nonzero samples. Clock-driven sounds depend on the browser's local time. |
| `--modes` | Recorded longer runs: mode 0, 1,000 updates (2,303 dirty-region publications, 283 sounds); mode 2, 1,000 updates (2,878 publications, 199 sounds, with the original Picture Frame pick-up queries); modes 1 and 2, 200 updates (501 and 556 publications). |
| `--interaction` | Pick-up and release of the original pillow, transfer of the cursor and toy references, pet events, Canvas publication and original sounds, in all three modes. |
| `--throw-only`, `--throw-drag` | An immediate release with cursor-derived speed 50 and event 5; with `--throw-drag`, two world updates first while the held pillow follows the cursor. Node counterpart: `tests/petz/native-family-room-interaction-original.test.mjs`. |
| `--flight` | A 320-pixel lift before release, then 20 updates: flight, landing, rolling and at least three final updates at speed zero. |
| `--pet-carry` | The original Brush carry from the pick-up phase: Plan 64 phase 4 enters State 18, the script attaches the toy at update 6, a pet translation of (20, -10) moves the hold point by the same amount, three updates keep the toy, and the native drop restores Area membership. |
| `--pet-carry-initiated --modes 1` | The same from phase 0 of Plan 64, through states 3, 4 and 18; the toy is attached after 61 updates. |

Longer runs can reach behaviour the 20-update baseline does not; they cover specific original-resource behaviour,
not every goal or interaction.

**Packets too large for a pipe.** Tests whose packets include the Family Room toy packet (over 63 MB of JSON) load
them with `tests/petz/native-family-room-toy-packet.js`: `loadNativePythonPacket(source)` runs Python that binds
`packet` and writes it to a temporary file, so that no `maxBuffer` of standard output can cut it short;
`loadNativeFamilyRoomToyPacket()` loads the toy packet alone.

**The Case.**

- `tests/petz/native-case-startup-original.test.mjs` initialises the original suitcase in all three modes: all 47
  skin frames, attachment of the Door, seven, six and eight default toy Filmstrips, settings readback, module
  releases and clean-up. Browser option-file tests cover the 2,080-byte settings value of the combined mode,
  persistence across reload, file cursors and storage failures.
- `tests/petz/native-case-drawing-integration.test.mjs` draws the populated suitcase into owned pixels, with its
  skin, labels, catalog thumbnails and Door.
- `tests/petz/native-case-inventory-original.test.mjs` (several minutes) uses the Family Room world with the
  original toy modules:
  - Pressing the Jingle Ball row puts a Jingle Ball into the room on the cursor and starts the row's cooldown.
    Released over the inventory it returns through Case Host `+14`: its ID is recorded, it leaves the room, the rows
    and `Case ListSize` are unchanged and its module is released. A Red Cat Food Bowl carried into the Case becomes
    a new row and raises `Case ListSize`; pressing that row brings a bowl out again. A Music Box row press brings a
    Music Box onto the cursor.
  - A Bone, a Stick, a Milk Bottle and a Tug Toy are each driven by the mouse: a press picks the toy up
    (EdibleSprite `0x4ec6b0` links the cursor at `3358`), it follows six carry steps, a gentle release clears the
    link and sets adjective 10 to 40, a throw above speed 30 sets adjective 10 to 3, the toy comes to rest, and
    carrying it over the inventory adds a remembered row. The held Milk Bottle's update runs its pet branch.
  - The Auto-Rolling Ball, carried clear of the Case and released, leaves Alpo physics once landed and rolls by
    itself for 120 updates, with a speed ramp of at most 8, changing fudger targets and an orthonormal orientation.
  - The slider knob is dragged in 4-pixel steps to the left end, across the track and back, after enough toys were
    carried in for at least three scroll rows: every scroll row is reached in order both ways and every row is
    shown. When a pet in front of the Case passes under the cursor the knob is released, as in the original
    ([quirk](../world/bugs/original/pet-in-front-of-the-case-stops-the-slider-drag.md)); the test checks that
    only another sprite's UserStop claim releases it. It constructs the global banner (`0x66a240`), because a drag
    held over a pet pets it.
  - Original evidence: `tests/petz/test_native_case_phases.py` pins the UserStop test of `0x4e17a0` and its release
    of every button at `0x4e1f80`, the last-to-first child order of Host::RunClicks (`0x4c0b50`) and the ball-hit
    UserStop claim of PetSprite::RunClicks (`0x4d2a25`, `0x481e80` on `0x66a098`).
    `tests/petz/test_native_case_inventory.py` (needs `PETZ_GAME_DIR`) pins the inventory load and cast sequence,
    the drop answer that calls Host `+14`, the placement bodies, the RTTI showing that no built toy class is a
    Sprite_Seed, and the shared bodies imported by fifteen starter, ball and Family Room toy modules.
    `tests/petz/native-toy-case-placement.test.mjs` covers the `AwayA` cell placement arithmetic.
- **Dragging the Case** (`python -m tests.petz.check_browser_native_case_drag --runtime main|worker`): in the
  Kitchen, real pointer input picks up the open Case by its handle, moves its rectangle from `[20,400,327,632]` to
  `[170,300,477,532]`, releases it and plays on for at least 30 updates, with the Kitchen cabinet's drop-test
  queries. Both runtimes pass.
- **The Case wheel** (port addition; `python -m tests.petz.check_browser_native_case_wheel --runtime main|worker`):
  real wheel input on the production page with an empty roster, in the Family Room with all supported toys
  unlocked (133 rows, `+3e40 = 43`). A notch down over the cells moves the scroll row from 21 to 22 and 23 and a
  notch up back; the knob centre then maps to the new row through `0x4e4880`. Forty-six notches either way stop at
  rows 42 and 0. The wheel also scrolls over the knob's row of the track and with a toy on the cursor, which can
  then be put back over the cells. Over the room away from the Case nothing changes. The page, made 4,000 pixels
  tall, keeps `scrollY` 0 while the wheel is over the game and scrolls beside it. The page cancels the wheel event
  itself: waiting for the worker's listener cost 20 ms on average, cancelling costs 0.08 ms (worker) and 0.14 ms
  (main). Both runtimes pass. `tests/petz/native-case-phases.test.mjs` checks that a wheel step leaves the same
  `+3de4`, `+3e44`, knob rectangle and `+48` and `+4c` calls as a drag to that row, the clamping, part notches, the
  track row and a held toy; `tests/petz/browser-application-client-input.test.mjs`,
  `tests/petz/native-application-messages.test.mjs` and `tests/petz/browser-application-window-platform.test.mjs`
  check the posted message, the kept delta and the default answer; `tests/petz/test_native_application_messages.py`
  pins the original's branches that send WM_MOUSEWHEEL to DefWindowProcA.

**Starter toys.** `tests/petz/native-edible-toy-clicks.test.mjs` covers the EdibleSprite release tail (the order of
`+330`, `+32c` and `+328`, the sign of the spin drift), the rounding and the `+310` placement arithmetic;
`tests/petz/test_native_edible_toy_clicks.py` pins the eight EdibleSprite bodies, their table slots and tails, the
Footprint drop bodies and the shared imports of the six EdibleSprite and three ball modules.
`tests/petz/native-auto-rolling-ball.test.mjs` covers the module construction, `AxisRotate` and `AsRotation`, both
matrix products, `Orthogonalize`, `ConvertTo` and the release; `tests/petz/test_native_auto_rolling_ball.py` pins the
nine module bodies, `GetSprite`, the executable's rotation, horizon, `PtToPtAngle` and `AddVelocity` bodies and the
`+c4` of the three area modules. Original-resource tests construct and fully initialise all four starter toys in
the shared Alley Cat and Adoption world: Milk and Bone with real LNZ, BHD, BDT and SCP processing and PopScript;
Yarn and Star with both Filmstrips, property random draws and scene admission.

**Mixed catalog start.** `tests/petz/native-runtime-mixed-catalog.test.mjs` constructs the native Shell and runs the
whole start-up routine `0x4795c0` (its six general and sound modules, menu bitmaps and labels, options, catalog
discovery and the scan of an empty roster) in all three modes against an ordered browser file namespace with eight
suitcase toys, the Family Room, the Adoption Center, Alley Cat and Dalmatian. It checks sorting and balanced
module, allocation, file and display-context ownership. A bounded catalog and an empty roster do not cover every
installed module or a start with pets. `python -m tests.petz.check_native_adoption_world_browser --url <server>`
runs the Adoption world fixture in the browser.

## Window, surface and font adapters

- **Surfaces.** The Node surface tests compose the real renderer and surface constructors and geometry, DIB
  acquisition and clipping and blit coordination with doubles for the platform; they keep the alias of the
  same-depth bitmap handle distinct from its untouched secondary pixel pointer, the overflow quirk of the clipping
  order and the original selection and restoration of GDI contexts. `tests/petz/browser-surface-platform.test.mjs`
  composes surface acquisition with real shared pixel storage (dimensions, row padding, palettes, rejected
  formats, release) and the original fill and blit coordinators with memory-context selection, solid brushes and
  unscaled SRCCOPY. `python -m tests.petz.check_browser_surface_platform` reads real Canvas2D pixels back in Edge:
  24-bit bottom-up and indexed 8-bit top-down pixels, native palette fill, indexed-to-24-bit blit, and the shared
  screen-table initialiser with the original circle dispatcher. On Windows,
  `python -m unittest tests.petz.test_browser_surface_gdi -v` compares 32 rectangle cases and 18 copy cases with
  real GDI (NULL_PEN edges, clipping, opposite row orientations, duplicate palette entries, overlap). Scaling,
  mirrored copies, screen contexts and approximate palette matching are explicit unsupported operations.
- **Circles.** Node circle tests compare fuzzy spans with an independent raster reference, keep the 24-bit
  stride-division quirk, check palette remapping and run real texture variant locks through placement, drawing and
  release. All 129 generated base-circle sizes are compared with the reference, and the shared random sequence is
  asserted. This is shared pixel output, not a game frame.
- **Windows.** `python -m tests.petz.check_browser_window_platform` runs the original Area placement and show
  coordinators against real DOM containers: hidden, normal, maximised and restored bounds, Canvas repaint,
  unchanged pixel backing size, start-up minimise command 6, zero client size while minimised, restore to the
  preceding maximised state, and DOM stacking and focus through BringWindowToTop.
  `tests/petz/browser-window-platform.test.mjs` composes the native input prelude with live window placement and
  client-coordinate conversion. `python -m unittest tests.petz.test_windows_minimize` checks the show-state
  sequence against USER32 on a private Windows desktop that is never activated, with its own test window and
  without the game executable: the normal rectangle is kept, the placement flag is retained after SW_RESTORE until
  the next minimise, and ClientToScreen of a minimised window succeeds at its origin. The port uses the game's
  44-byte WINDOWPLACEMENT layout and the
  [documented GetWindowPlacement contract](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-getwindowplacement);
  it places game windows inside the page's logical viewport and does not emulate desktop window movement. A hidden
  owner stays at the retained normal top-left instead of a desktop icon position.
- **Fonts.** Converted font tests compare all 16 native profiles with 66 real Windows GDI metric and pixel cases,
  including alignment, overhang and coloured backgrounds. `python -m tests.petz.check_browser_font_platform` checks
  real Edge drawing through the native text coordinators and the ellipsis mutation; it converts its test fonts on
  Windows, while the game only reads converted data.
- **Publication and regions.** Tests compose native dirty-region allocation, containment and merging and buffer
  copying with pixel-service doubles, and keep signed arithmetic, capacity and overlap decisions, recursive union,
  live shell reads and failure prefixes.

## Startup payload collection

```powershell
python tests/petz/check_browser_native_payload_collection.py --evidence-prefix <new folder>
```

The transport payload must be collectable once the game runs. The check starts the production page with fresh
profiles and no pets, on main and then on worker. Its served-module observer creates only a WeakRef to the incoming
payload. After a pause through Debug Options it collects garbage in the right CDP realm and checks the WeakRef in a
later task; a payload that is still alive fails the check. Both runtimes pass, with the native Close leaving no
owner. This is a retention check under explicit collection, not a measurement of growth or speed. See
[start-up memory](../performance/memory.md#startup-memory).

## Original ENV resource snapshot sharing

After the providers and the file system are set up, start-up makes resource rows of original modules refer to the
bytes of the mounted file instead of holding a second copy. `browser-runtime-filesystem.js` keeps private immutable
file snapshots; `native-texture-resources.js` checks the module's length and digest, the resource's bounds and
digest and the exact source bytes, rechecks the staged rows and repoints them in one step. Converted, port-made and
deferred rows are excluded, and a foreign file system skips the step. Resource loads still return copies; a file
write replaces the snapshot, so an overwrite of the same size cannot change a resource source. The same step covers
the pinned TOY and CLO modules of the fixed catalog (by container, length and SHA-256, never by file extension);
custom and dynamic clothing, players' breed files, loose bitmaps and converted or restored resources are excluded.

- `tests/petz/native-environment-resource-sharing.test.mjs`, `tests/petz/native-published-resource-sharing.test.mjs`,
  `tests/petz/browser-runtime-filesystem.test.mjs`, `tests/petz/native-family-room-resources.test.mjs` and
  `tests/petz/native-startup-resources.test.mjs` cover mutation by a caller or through a lease, supply and overwrite
  lifetimes, foreign owners, the exclusions, and failed or asynchronously changed validation without a partial
  commit.
- `tests/petz/check_browser_native_environment_collection.py` verifies on the production page, on both runtimes,
  that every replaced buffer is collected before the native Close (WeakRefs, explicit collection in the right
  realm):

  | Group | Buffers | Bytes released |
  | --- | ---: | ---: |
  | ENV (16 modules) | 612 | 175,045,568 |
  | TOY | 1,976 | 61,029,655 |
  | CLO | 1,628 | 7,343,266 |
  | Total | 4,216 | 243,418,489 |

- The four-condition start-up gate (main and worker, WebAssembly on and off; 20 updates, 21 fingerprints of state,
  frame and random numbers) is equal before and after the change, and a dressing check on the worker (two garments
  with real bindings, masks and textures, kept across Save and relaunch) passes with the shared rows.

These are released buffer allocations that were observed directly. A matched whole-browser comparison was not
obtained (a real-time pair differed in its actors and is not evidence), and no frame-rate claim follows.

## Private filesystem input snapshots

`native-pet-save-input.js` recognises a private file-system snapshot (`isRuntimeFilesystemSnapshot(bytes)`) and
keeps that immutable buffer without copying it. Foreign inputs are still copied on construction, the results of
`copyOriginal` and `copyRemaining` remain independent copies, and an open stream keeps its snapshot when the file is
replaced. Component tests cover this, with `PETZ_GAME_DIR` also against the real Family Room module (its `MZ`
classifier) and the TOY and CLO snapshots. The four-condition start-up gate is unchanged, and a painted dog with a
Sponge, saved, refreshed and readmitted, passes on both runtimes.

The change removes a transient allocation: the area-file classifier reads four bytes of a module of, for the Wild
West, 16,222,940 bytes, and the earlier input stream copied the whole file. No saving in frame rate, retained heap
or bytes on the wire is claimed from it.

## Wild West startup and first-entry resource inventory

A census on the main runtime (start without the intro pages, Go To the Wild West, 20 updates, Close) recorded which
resources of `Area/Wild West.env` are read at start-up and which at first entry. Counts combine SizeofResource and
LoadResource; a count of two is one resource read.

| Phase | Type | Resource | Bytes | Accesses |
| --- | --- | --- | ---: | ---: |
| start-up | `6` | `63` | 84 | 6 |
| start-up | `10` | `1003` | 76 | 2 |
| start-up | `TXT` | `SOUNDS_AREA_WILDWEST` | 12,051 | 2 |
| start-up | `TXT` | `BEVENT_WILDWEST` | 86 | 2 |
| start-up | `SRF` | `WILDWEST` | 13,324 | 2 |
| start-up | `BMP` | `ICON_WILDWEST` | 1,954 | 2 |
| first entry | `BMP` | `WILDWESTN` | 2,359,352 | 2 |
| first entry | `BMP` | `WILDWEST` | 2,359,352 | 2 |
| first entry | `SPR` | `PUMP_X1` | 89,692 | 2 |
| first entry | `SPR` | `PMPH_X1` | 199,246 | 2 |
| first entry | `TXT` | `SOUNDS_AREA_WILDWEST_PUMP` | 441 | 2 |
| first entry | `SPR` | `TRGH_X1` | 1,301,536 | 2 |
| first entry | `SPR` | `PUMP_X2` | 11,525 | 2 |
| first entry | `TXT` | `SOUNDS_AREA_WILDWEST_TROUGH` | 430 | 2 |
| first entry | `SPR` | `DOOR_X1` | 4,801,091 | 2 |
| first entry | `TXT` | `SOUNDS_AREA_WILDWEST_DOORS` | 502 | 2 |
| first entry | `SPR` | `WANT_X1` | 16,873 | 2 |
| first entry | `TXT` | `SOUNDS_AREA_WILDWEST_POSTER` | 161 | 2 |
| first entry | `SPR` | `HUMMINGBIRD` | 22,423 | 2 |

Start-up also opens the whole file once as a binary ifstream (mode `0x81`) for the four-byte classifier read. After
travel the native notice `0x20b3` ("Click on the Gopher to play the mini-game.") is shown and must be answered
before Pause and Close work.

The census was one profile without pets on one runtime; a saved profile can need more at start-up, because area
initialisation runs the recursive HostLoad of saved toys. It was the basis for
[load on demand](#load-on-demand-rooms), whose ledger now covers these dependencies.

## Startup phase attribution

One start per runtime on the production page, with timestamps added to served copies of the sources, from Run and
the intro pages to the first update that advances the tick (SIMD WebAssembly ready, Close without owners):

| Elapsed phase | Main | Worker |
| --- | ---: | ---: |
| Loader total | 5.067 s | 2.960 s |
| Included byte-table transport, verification and join | 4.676 s | 2.487 s |
| Parallel application-module import | 3.114 s | 0.857 s |
| Synchronous packet restore total | 0.220 s | 0.270 s |
| Resource preparation total | 2.538 s | 2.624 s |
| Included fixed and breed providers | 0.854 s | 0.832 s |
| Included verified snapshot sharing | 0.541 s | 0.540 s |
| Native initialisation | 2.504 s | 2.686 s |
| First completed update | 98.690 ms | 99.105 ms |

Transport of the byte table dominates the loader on main; snapshot sharing (381 modules, 4,216 resources,
243,418,489 bytes verified) takes about half a second. Nested and parallel phases must not be added; module import
includes network, parsing and evaluation; elapsed times include waits and observer overhead. The first update is
not a steady-state figure. The measurement predates bundle v2; a start with pets, a cold cache and CPU attribution
were not measured.

## Load on demand: shadow mode

Load on demand lets a start take only the files the first rooms need
([delivery modes](../../setup/assets-and-running.md)). In shadow mode everything is loaded as before, and every native
read is checked against the ledger that says which files a room needs: a read or an open outside the ledger is
recorded and the game goes on.

- `tests/petz/native-asset-store.test.mjs` covers the plan (which files are a room's), the head rows, the reference
  index, shadow mode, and rooms on demand against a hand-made bundle and against the real loader over a small v2
  bundle: deferral with head copies, the saved room before initialise, the room gate as an intent, the retry loop,
  the abort, the progress totals and the background fetch whose cache entry the loader then reads without a
  request. `tests/petz/browser-game-speed.test.mjs` covers the tick clock standing still during a hold,
  `tests/petz/browser-native-pet-persistence.test.mjs` the `assets` intent,
  `tests/petz/test_native_application_bundle.py` the head-row copies and `tests/petz/test_runtime_config.py` the
  setting.
- **The file surface.** The ledger guards every way the port reads a file: C runtime FILE, the Keys option files,
  CreateFile and ReadFile, the ifstream service and `fileBytes` (the port has no mmio, `_lopen`, file mapping or
  GetFileAttributes). The ifstream service matters: UserAreaFindFiles::Accept opens each `Resource\Area\*.env` and
  reads its first DWORD (`native-runtime-area-file-filter.js`), so each room file has a 64-byte head in the start
  set.
- **Result.** 55 runs of existing browser checks in shadow mode (travel to ten rooms on both runtimes,
  Arabia with host and pet, Pick A Pet adoption, birth, the Editor, a custom playscene, all five mini-games, the
  closet, Case toys, mods, a Local Files breed, rehoming, import, photo, hosts, scene soaks) made 594,148 guarded
  reads, none outside the ledger.

## Load on demand: rooms

**Unit tests.** `tests/petz/native-asset-store.test.mjs` also covers: the status a room wait reports (percent while
the files travel, waiting, updated when the server no longer has a file); a wait that ends at once when the browser
is online again; the background queue (the room asked for first, nothing an earlier visit left in the cache, no
transfer started while a room wait is on, a failed transfer tried again, a missing file left out, the switch,
"download everything", nothing fetched without a working cache or after the store closed); sizes on the wire; and
the background setting (deployment, Save-Data, the browser's own choice). `tests/petz/native-runtime-memory.test.mjs`
covers `scratchTokens` (numbers handed back when nothing they name lives on) and `nativeRuntimePointerKey`;
`tests/petz/browser-world-checkpoint.test.mjs` covers that a capture, a reused capture and a refused one leave
pointer numbering as they found it.

**Equivalence.** `tests/petz/check_browser_asset_delivery_equivalence.py` (main runtime, virtual time, the tree's
whole bundle) plays one session with `shadow`, `all` and `rooms` and compares after every update the Shell tick,
the random draws and their hash, the hash of every actor's bytes, the total actor bytes and the display hash; every
100 updates also each actor's own hash and the actor tables; and at the end the display, the frame publications,
the scene and the dialogs answered. A session of 3,000 updates with travel to Arabia at update 300, the Wild West
at 1,300 and the Kitchen at 2,300 is identical at all 3,001 checkpoints (65,763 random draws; hosts were made in
Arabia and the Wild West). `shadow` is the reference because, with rooms that travel as JPEG XL forms,
`all` also holds the world at a room's first entry while its form is rebuilt
([shipped pictures](../../testing/pictures-and-converted-formats.md#shipped-pictures-as-jpeg-xl)).

Three things make two runs differ without any difference in what the game computes; the check and the port deal
with each:

- **Pointer numbering.** The refresh checkpoint numbered its scratch storage on a real-time cadence, which a room
  wait shifts, so every pointer stored afterwards had another number. A capture now hands its numbers back
  ([what a room wait leaves unchanged](../../setup/assets-and-running.md#what-a-room-wait-leaves-unchanged)). A run
  that tracked every pointer write over seven rooms found no capture number left in live memory.
- **Pointer movement of the harness.** A Playwright click moves the pointer, and the cursor sprite's motion samples
  then change at another update in every run. The start-up fixture answers the intro pages and Arabia's "Click on
  the vase" message itself at update boundaries with a click that has no pointer (`answerDialogs`).
- **GUIDs.** A pet made during the session (a room's host) takes its GUID from UuidCreate, which draws from the
  browser's random source as CoCreateGuid does from Windows; the fixture seeds it (`seededUuids`).

A hash with renamed tokens (`canonical`) is reported as a diagnostic only: it can differ when a word that is not a
pointer falls in the token range.

**A failed download.** `tests/petz/check_browser_asset_delivery_failures.py --runtime worker|main` runs the
production page with `rooms` against its own server, which can refuse a room's file. All scenarios pass on both
runtimes, also with a bundle whose pictures travel as JPEG XL forms:

- Offline: the Kitchen is asked for with the browser offline. The line reads "Waiting for the connection to load
  Kitchen…", tick and scene stand still, no error is raised, and back online the Kitchen is built and the tick goes
  on.
- Gone: the server answers 404 for the Kitchen's file. The line reads "The game was updated - reload this page.",
  the world is held, and a reload starts a game that reaches the Kitchen.
- Cache: after everything was downloaded, the Kitchen's cached copy is cut in half and the Beach's altered without
  its verified mark; both rooms are built from the network in the next session.
- Two tabs of one profile travel to the same rooms and both arrive.
- Without Save-Data the background queue fetches rooms after the start; with Save-Data it fetches nothing (main
  runtime only: the test browser cannot make the game worker see Save-Data).

**The existing checks with `rooms`.** 96 runs of existing browser checks with every server answering `rooms` and
the background download off (travel to twelve rooms on both runtimes, adoption, birth, the Editor, the five
mini-games, the closet, Case toys, mods, rehoming, import, photo, hosts, cheats, twenty pets out, start-up memory,
four scene soaks) recorded no read outside the ledger. Failures in those runs occurred with `all` at
the same rate (6 of 23 repeats with `rooms`, 4 of 22 with `all`) and were faults of the checks, described with the
checks concerned. The sample cannot exclude a small effect of the delivery.

**What a first visit costs.** Measured through the production request handling with brotli sidecars, a fresh
profile, the worker runtime, a throttle with 40 ms latency, from Run to 20 updates, background download off
(one run each):

| Line | Delivery | Run to playable | Bytes sent | Requests | Renderer peak / settled |
| --- | --- | ---: | ---: | ---: | ---: |
| 10 Mbit/s | `all` | 157.4 s | 159.3 MB | 262 | 1,350 / 1,154 MB |
| 10 Mbit/s | `rooms` | 92.8 s | 76.8 MB | 240 | 1,072 / 1,066 MB |
| 50 Mbit/s | `all` | 44.9 s | 159.3 MB | 262 | 1,355 / 1,189 MB |
| 50 Mbit/s | `rooms` | 35.3 s | 76.8 MB | 240 | 1,111 / 1,109 MB |

The `rooms` visit is a new player's: the start set, the Family Room and the Adoption Center, to which the first
update moves a player without pets. From the sidecars a first visit weighs 402.3 MB raw, 219.1 MB gzip or 159.4 MB
brotli with `all`, and 222.7, 106.5 or 76.9 MB with `rooms` (212.7, 100.0 or 72.1 MB for a returning player whose
saved room is the Family Room); the other rooms, 82.5 MB brotli, follow in the background. A room's own files weigh
between 1.6 MB (the Editor) and 19.5 MB brotli (the AsianTemple with its course); the four rooms with a mini-game
each include the shared mini-game segment of 24 MB, fetched once. With the server on the same machine a room's
first entry waits about as long with `rooms` as with `all` (roughly 1 to 1.5 seconds for the Adoption Center and a
room together), and start-up memory shows no steady difference.

Not measured: phones, a client that takes only gzip, frame pacing while the background download runs, a real
network.

## Bundle v2 delivery

Bundle v2 ([format](../../setup/assets-and-running.md#native-application-resource-bundle),
[serving](../../setup/docker.md#loading-and-refresh-caching)) changes how the application bundle travels and is
cached, not what the runtime receives.

```powershell
python -m unittest tests.petz.test_native_application_bundle tests.petz.test_native_application_bundle_ranges tests.petz.test_native_application_bundle_equivalence tests.shared.test_prepare_http_compression tests.petz.test_runtime_assets tests.shared.test_production_image_inputs deploy.test_server deploy.test_compression deploy.test_http_compression deploy.test_cache
node --test tests/petz/native-application-loader.test.mjs
```

- `tests/petz/test_native_application_bundle_equivalence.py`: a payload written by a frozen v1 writer and by the
  current exporter restores to the same values. With a kept v1 bundle (`PETZ_BUNDLE_V1_DIR`) and the built v2
  bundle (`PETZ_BUNDLE_V2_DIR`, default the asset directory) it walks both packet by packet: 26,146 byte references
  identical, every string identical, every builder mark backed by the bytes' SHA-256, and the arrays shared as
  before (6,891 arrays in v1, 6,930 in v2: no v2 array joins two v1 arrays; the 39 extra are whole files equal to a
  module resource). It is skipped without both directories. Three differences are compared as what they are: the
  head rows published again as `files` rows for load on demand (`@heads`) must be the resource rows and first room
  bytes they name; the 88 pictures of the `ui`, `splash`, `media`, `palette` and `bunnyLooks` packets, base64 text in
  v1 and byte references in the current v2 bundle ([JPEG XL pictures](../../formats/jpeg-xl-pictures.md)), must each be the
  bytes of the v1 text; and when the v1 bundle predates the Windows-1252 font packets
  ([Fonts](../../formats/asset-layout.md#fonts)), the v2 `fonts` packet is compared value for value with the font
  packet the build took (`native-application-fonts.json`).
- `tests/petz/test_native_application_bundle.py`, `tests/petz/test_native_application_bundle_ranges.py`: one byte
  file per module, small toys and garments in their folder's file, segments by the delivery plan, the module table
  and the per-packet file lists; a module that grows changes its own byte file and the packets that describe it.
  Verified full ENV, TOY and CLO file ranges are reused for resource transport; see
  [Verified subrange bundle transport](#verified-subrange-bundle-transport).
- `tests/petz/native-application-loader.test.mjs`: v1 and v2 manifests, bounded parallel byte files, the verified
  cache (mark, no second hash, `verifyStored`), removal of the v1 cache, `?nostore` and its fallbacks, equal
  resources as one array, the builder's proof and a reader that skips its SHA-256 only with it, loading in steps
  (`openNativeApplicationBundle`), byte files prefetched without arrays, discarded references, a file fetched twice
  counted once, the transfer sizes (`sizes()`), and the taking of arrays from a packet the application has given
  up (an array referred to once is taken and its row cleared; a packet not given up and an array held elsewhere
  are copied; a taken array with the wrong digest is refused).
- `tests/shared/test_prepare_http_compression.py`, `deploy/test_compression.py`, `deploy/test_http_compression.py`,
  `deploy/test_cache.py`, `tests/shared/test_production_image_inputs.py`, `deploy/test_server.py`,
  `tests/petz/test_runtime_assets.py`: brotli beside gzip (made, decoded back and reused by raw hash; these need
  Node), negotiation, the manifest gzip-coded and revalidated by ETag, transfer sizes per request coding, bundle
  files served without hashing, the help packet compressed and revalidated, the image build steps, v2 manifests in
  the readiness check, the runtime export and the sidecar inventory.
- Voice files kept by the browser (`VoiceFileTests` in `deploy/test_http_compression.py`, `tests/petz/test_server_voice.py`;
  see [Voice commands](pet-interaction.md#voice-commands)): a Vosk file as brotli, gzip or plain as the request
  accepts, `no-store` without an ETag and with `Vary: Accept-Encoding`, no hashing per request, the rows
  `/api/voice-engine` lists, a file of another size or a missing one (not installed, 404, no error), an absent
  folder, unlisted files, unusable sidecars (a warning, plain files), range requests (the whole file) and HEAD
  (501), the development server plain, and a start that reads the folder `PETZ_VOICE_ENGINE_DIR` names and never
  stops over it.

### Measured delivery

Production server code over a built web release with offline sidecars, loopback, CDP network emulation for the
throttled rows, first playable frame at update 20. "Before" is bundle v1 with gzip and the earlier loader.

| | Before (v1) | After (v2) |
| --- | ---: | ---: |
| Bundle files (and manifest) | 54 (9,840 B) | 200 (96,745 B; 34,662 B as sent, gzip) |
| Bundle, raw / gzip / brotli | 420.22 / 237.22 / not served MB | 406.39 / 226.59 / 164.92 MB |
| Engine release (87 files), raw / gzip / brotli | 14.37 / 3.02 / not served MB | 14.38 / 3.02 / 2.12 MB |
| Help packet per Help open | 534,283 B, `no-store` | 44,168 B brotli (58,702 gzip) once, then revalidated |
| Cold start, requests | 113 | 260 |
| Cold start, bytes sent | 240.13 MB (gzip) | 166.98 MB (brotli), 229.53 MB (gzip only) |
| Warm start, requests / bytes | 10 / 25,876 | 10 / 50,279 (34,662 B of it the manifest) |
| Visit after the HTTP cache was cleared | 59 requests, 2.91 MB | 60 requests, 2.12 MB |
| Visit after CacheStorage was cleared | 10 requests, 25,876 B (the HTTP cache had a second copy) | 210 requests, 165.03 MB (one copy: gone means fetched again) |
| On the device after one start: CacheStorage + HTTP cache | 420.2 + 246.6 = 667 MB | 406.5 + 8.6 = 415 MB |
| Largest served file, raw | 52.4 MB | 24.1 MB |
| Offline compression of the bundle | gzip, about 1.5 minutes | gzip and brotli 12.6 minutes the first time, 1.2 minutes with 8 files changed |

Run to first playable frame (medians; v2 two runs per cell):

| Form | Network | v1 s | v2 s (range) |
| --- | --- | ---: | ---: |
| desktop | unthrottled | 17.5 | 14.6 (13.7-15.4) |
| desktop | 50 Mbit/s, 40 ms | 63.3 | 39.8 (39.0-40.6) |
| desktop | 10 Mbit/s, 40 ms | 237.6 | 147.1 (145.4-148.8) |
| phone | unthrottled | 15.6 | 16.3 (15.2-17.4) |
| phone | 50 Mbit/s, 40 ms | 67.3 | 39.5 (38.7-40.2) |
| phone | 10 Mbit/s, 40 ms | 222.7 | 148.1 (147.1-149.1) |

- A throttled start is about 37% shorter because 30% fewer bytes travel. An unthrottled start is bounded by the
  work after the last byte and did not change beyond the spread between runs. Warm start: 12.6 s before, 12.7 to
  13.9 s after.
- **Memory.** A v2 start holds no more than a v1 start. Peak private commit of the renderer, read from Windows with
  no DevTools client attached (three alternating runs, medians): worker cold 1,382 MB (v1) and 1,373 MB (v2), worker
  warm 1,426 and 1,404, main cold 1,359 and 1,232, main warm 1,376 and 1,288. A single sample after the start ranged
  from 903 to 1,396 MB for either bundle, depending on when the last collection ran.
- **Copies of resource arrays.** Of the 609 MB of arrays the loader hands over, 554 MB are referred to from one
  place: 264 MB are files, which the mount takes without a copy, and about 290 MB are resource rows, which every
  provider used to copy (`structuredClone` of its packet) while the originals waited for a collection. A provider
  now takes those arrays from a packet the application has given up (`spendNativeApplicationPacket`,
  `takeNativeApplicationBytes`) and copies only what something else still refers to. Peak private commit, same tree
  without and with the change (medians of three): worker cold 1,312 to 1,270 MB, worker warm 1,366 to 1,200, main
  cold 1,234 to 1,135, main warm 1,331 to 1,201. The breed, sound and garment readers do not use the shared
  provider (about 70 MB of rows) and are unchanged.
- **Memory read through Playwright is too high for v2**, by up to about 190 MB, and must not be compared between
  bundles. Playwright enables the DevTools Network domain on the page and the worker, and the renderer then keeps
  each response body of up to 10 MB for the inspector, 100 MB per agent. The byte parts of v1 are 36 to 52 MB each
  and are not kept; most of v2's 200 files are. Chromium's memory-infra shows it: 15 seconds after the first
  playable frame Blink's `buffer` partition held 242 MB for v2 against 52 MB for v1 with Playwright attached, and
  38 MB for v2 with only the browser target traced. What the loader hands the runtime is the same from both
  bundles (6,891 arrays, 606.7 MB from v1; 6,930 arrays, 609.4 MB from v2).
- **Connections.** Cold worker starts with 2, 4 or 6 byte-file connections and 24, 48 or 96 MiB in flight
  (`BYTE_FILE_CONNECTIONS`, `BYTES_IN_FLIGHT`) took 38 to 41 s at 50 Mbit/s and 145 to 149 s at 10 Mbit/s for every
  setting: the link is the limit. Unthrottled, repeats of one setting differ by more (16.6 to 24.6 s) than the
  settings do. Four connections and 48 MiB stay: six brought no measured gain, and two of a browser's six
  connections per HTTP/1.1 host stay free for the page.
- **Revalidation.** The manifest, the entry page and the other `no-cache` routes carry an ETag, and the server
  answers a matching `If-None-Match` with 304 (unit tests). Chromium sends that header only for a copy it received
  in an HTTP/1.1 or later response, and the application server answers with an HTTP/1.0 status line: asked
  directly, it sends those bodies again on every visit. A probe with the same handler answering HTTP/1.1, which is
  what a browser sees behind a reverse proxy, gave two full answers followed by six 304s. Not measured through a
  real proxy.
- **Small files.** The first v2 bundle had one byte file per module without exception (430 files) and a cold start
  of 53 s unthrottled, because each small file cost the browser 110 to 180 ms on this server (150 small files, four
  at a time: 6.7 s; 2.9 s with Nagle's algorithm off). Toys and garments under 256 KiB therefore share their
  folder's file, and the servers set `TCP_NODELAY`. Brotli also gains 3.5 MB from the two shared files (196
  garments: 4.72 MB apart, 2.55 MB together).
- **A returning player** with the v1 cache (`petz-native-application-packets-v1`): the first v2 start deletes that
  cache, fetches the v2 bundle once (259 requests, about 167 MB) and plays; the profile then holds only
  `petz-native-application-packets-v2`. The page cannot remove the HTTP cache copies of the v1 bundle.

What an asset change costs a returning player, computed with the real builder (the manifest, 96.7 KB, changes every
time):

| Scenario | v1 re-download raw / gzip MB | v2 changed files | v2 re-download raw / gzip / brotli MB |
| --- | ---: | --- | ---: |
| picture or sound, same size, Family Room | 52.44 / 33.86 | packet `family`, `Area/Family Room.env` | 15.86 / 10.98 / 6.38 |
| picture, same size, Wild West | 52.45 / 24.11 | packet `wildWest`, `Area/Wild West.env` | 16.24 / 9.71 / 7.13 |
| picture, +4096 bytes, Family Room | 409.45 / 235.20 | packet `family`, packet `files`, `Area/Family Room.env` | 15.92 / 10.98 / 6.38 |
| picture, +4096 bytes, Wild West | 252.06 / 135.15 | packet `wildWest`, packet `files`, `Area/Wild West.env` | 16.30 / 9.72 / 7.14 |

### Bundle v2 browser checks

Each of these passed on both runtimes against an asset directory built with the v2 exporter:

| Check | What it covers here |
| --- | --- |
| `check_browser_startup_memory.py` | a start from the v2 bundle; peak against settled memory |
| `check_browser_native_scene_travel.py` | Go To a room and back: the room's module and its Rez resources |
| `check_browser_native_help_menu.py` | the Help menu and the help packet (needs `PETZ_GAME_DIR`) |
| `check_browser_native_editor.py` | the Playscene Editor: `Editor.env` and the loose editor sounds |
| `check_browser_native_kitchen_cabinet_toys.py --only "Beach Ball.toy" "Bone.toy"` | two Case toys: the Bone is a range of the shared `Toyz` file, the Beach Ball has a byte file of its own |
| `check_browser_custom_breeds.py` | a player's breed files beside the bundled breeds |
| `check_browser_native_adoption_flow.py` (`--worker` for the worker runtime) | Pick A Pet and Adopt Now: a breed's module and its sounds |
| `check_browser_mods.py` | mods |

## Verified subrange bundle transport

`server/petz/native_application_bundle.py` reuses verified ranges of full ENV, TOY and CLO files for resource
transport instead of sending the same bytes twice. Tests cover canonical encoding, fallback on malformed and
conflicting metadata, mismatches of bounds, hash and bytes, exclusion of derived resources, ranges across parts,
deterministic repeated identities and isolation of loader mutations. The loader still copies subranges privately,
and equal repeated resources keep their shared identity.

On the tree that introduced it, reconstruction was exactly equal for 43 packets and 6,866 resource identities; the
byte table shrank from 635,699,126 to 403,019,158 bytes, and the manifest with its referenced uncompressed packets,
strings and parts from 652,367,809 to 419,712,778 bytes (35.663% less). The four-condition start-up gate and a
start of the real page on both runtimes were unchanged. No claim about frame rate, start-up speed or private copies
at run time follows from it.

## Capability check, diagnostics page and start-up memory

What the game needs from a browser is listed under
[browser dependencies](../../setup/browser-dependencies.md#what-the-game-needs-from-the-browser); what a player sees
without it is in [the page around the game](../../interface/page-and-windows.md#the-page-around-the-game). No iPhone
and no WebKit stand behind these checks: Chromium has capabilities taken away one at a time by an init script.

**Node** (`tests/petz/browser-capabilities.test.mjs`): a stand-in window with everything gives the worker runtime;
each of the twelve required capabilities (WebAssembly among them, because the game's pictures travel as JPEG XL),
removed alone, gives "no runtime" and is named by its label; each of the four worker needs, removed alone, gives
the main-thread runtime (also `Atomics.wait` removed); the thirteen optional ones never change the runtime; an
empty window and one whose every property throws lack everything without an exception. The report line is
`runtime=…` followed by `key=1` or `key=0` and passes the report's cleaning unchanged; an error report keeps the
version numbers of a Safari user agent, strips anything outside plain characters and bounds it to 400 characters.
The start record returns what an earlier start left, clears on finish, bounds a step to 80 characters, and works
with no storage, storage that throws and a damaged note.

**Loader and file system** (`tests/petz/native-application-loader.test.mjs`,
`tests/petz/browser-runtime-filesystem.test.mjs`): with a table in three parts every packet is requested before the
first part, the parts in order, no array of the table's size is ever made and only a resource lying across parts
is assembled; each restored array owns a buffer of exactly its size and a repeated reference shares one array. A
file-system record marked `owned: true` keeps the given array as its snapshot; any other record (also `owned: 1`)
is copied.

**Chromium** (`tests/petz/check_browser_capabilities.py`; `--only <step>` runs one step):

- `/petz/diagnostics.html` on a 390 by 844 touch page: the verdict is "This browser has everything the game
  needs.", every capability has a row, only optional ones may be missing, the report names the user agent, secure
  context and isolation, "Script syntax of the game: read" and the site's storage use, the page does not scroll
  sideways, and Copy report puts exactly the shown text on the clipboard. With `AudioContext`, `Atomics.wait` and
  `Atomics.waitAsync` removed the verdict is "The game cannot run in this browser." and the report lists what is
  missing.
- With `AudioContext`, IndexedDB, `crypto.subtle`, `structuredClone`, `showModal` or `localStorage` removed, the
  game page shows "This browser cannot run the game. Missing: …" with that capability's label, in the error popup
  (whose report then has `capabilities: runtime=none`, the key as `=0`, the user agent and
  `Error: UnsupportedBrowser`) or, where the page itself cannot be built, in the bootstrap line with the
  diagnostics link; no byte-table part is requested.
- With the worker's 2D canvas class removed the game starts and plays on the main thread, with no game worker.
  With `Atomics.waitAsync` removed it starts and plays in the worker.
- A note of an earlier start ("prepare"), placed in the tab's session storage, is shown at the next load with the
  diagnostics link and is gone, with the stored note, once the first update has run.
- While the byte table loads, a reload by the player leaves no note; after the renderer process is really ended
  (`Page.crash`) and the page loaded again, the note names the step, and the diagnostics page reports "Last start
  in this tab ended at: …".
- With `app.js` answered by a script the browser cannot parse, and with its request aborted, the loading line
  becomes "The game could not start in this browser: its scripts did not load. A newer browser is needed (on an
  iPhone or iPad: iOS 16.4 or later)." with the link.

Not covered: a real out-of-memory end on a phone (Chromium's crash stands in for it; that the tab's session storage
survives it in Safari is assumed), the memory test button, and any WebKit behaviour.

**Start-up memory** (`tests/petz/check_browser_startup_memory.py --runtime main|worker`, Windows only) reads from
Windows the renderer's peak private commit since it started and its private commit 15 seconds after the game
began, and requires the peak to be at most 1.5 times the settled figure. It starts Edge from its command line with
no DevTools client, for the reason given under [Measured delivery](#measured-delivery); the window is 390
by 844 without touch or mobile emulation, which would need a client. Installed Edge may start the browser again in a
process of its own and end the one the check started, so the check follows the browser by its profile folder
(`--user-data-dir`) and ends every process that uses that folder before it starts, when it finishes and when it fails.
The check's server appends one statement to
the `app.js` it serves that fetches `/__startup-memory` at the first update; that is how the check knows the game
began. Before the loader stopped building one array of the table's size the ratio was 1.94 (2,076 MB against
1,068 MB, worker). With bundle v2: 1,394 MB against 1,145 MB (1.22) on the worker and 1,268 MB against
1,065 MB (1.19) on main. The figures under
[start-up memory](../../setup/browser-dependencies.md#start-up-memory) come from uncommitted probes of the same
counters, one run each on a desktop in Chromium: they show what the game asks for, not what an iPhone reports.

**Saved data** ([what it does](../../setup/browser-dependencies.md#saved-data-on-phones)).
`tests/petz/browser-saved-data.test.mjs`: an iPhone, an iPad that calls itself `MacIntel` with touch points and an
old iPad are recognised, with the evidence listed; a Mac, a desktop browser imitating a phone, an Android phone and
a Windows touch laptop are not; a Home Screen app is told by `navigator.standalone` or the display mode; storage is
persistent, temporary (not kept and under 1 GiB), best-effort or unknown; only a tab on an iPhone or iPad is at
risk. The request does not ask a browser that already keeps the data, answers `no` when a call throws and
`unsupported` without the call, and never rejects. Nothing is asked until `begin()` and a touch or key, then once;
the answer is stored; a note removed without an answer is shown again at the next start and a dismissed one is not;
there is no note as a Home Screen app, on Android or where the deployment hides it.
`tests/petz/test_runtime_config.py` accepts `notice.saved_data` and `notice` and refuses `notice.other`.

`tests/petz/check_browser_saved_data_note.py --runtime main|worker` makes Edge look like an iPhone by an init script
(`navigator.platform`, `navigator.standalone` and a storage manager with fixed answers). While the game starts
nothing is asked or shown; one touch asks the browser once (`persisted`, then `persist`) and the note appears with
the catalog's text. Upright (390 by 844) it lies inside the screen, below the fitted game and above the touch bar,
with a 44-pixel OK button; sideways (844 by 390) it lies inside the screen with OK reachable and not over the touch
bar; the game's updates go on. OK removes it and stores the dismissal; a second start asks again and shows nothing.
With `notice.saved_data` hidden, and as a Home Screen app, the browser is asked and no note appears. On a desktop
page with the browser's real storage manager the first click asks once and no note appears. This checks the page's
logic and layout in Chromium; what Safari answers, and whether the note's advice holds on a phone, is not
established.

### Mobile WebKit check

The production WebKit job (`tests/petz/check_browser_mobile_webkit.py`) opens `/petz/` in an iPhone 13 profile and
checks that the game starts without allocating cursor images on touch-only hardware. A separate fine-pointer context in the same
browser reads the cursor packet served by the container and verifies its PNG hashes against the original frame
manifest; it applies petting frames 20, 21 and 22 and compares the decoded pixels and CSS hotspots. The start-up
probe observes PNG allocations owned by the page; when automatic selection uses a worker, a separate main-runtime
context covers allocations in the page realm.

The cursor exporter reads the original 32 by 32 one-bit DIB rows bottom-up, combines the XOR and AND masks against
their black-and-white palette and writes 8-bit RGBA PNGs. The original-resource test compares the decoded pixels of
all 98 frames and checks that the native cursor commands name exactly those frames; packet tests cover inline and
shared-string images and corrupted responses. On a touch-only device the page keeps the native frame IDs and
hotspots and creates no image; a fine pointer uses the original image when it loads and the system arrow when it
fails.

`tests/petz/check_browser_mobile_webkit.py` and `tests/petz/check_browser_mobile_input.py --engine webkit` start no
browser unless the WebKit launch is allowed with `--launch-webkit` or the launch guard's switches
(`PETZ_CHECK_WEBKIT=1`, `PETZ_CHECK_GPU=1`; see [the browser launch guard](../../testing/environment.md#the-browser-launch-guard));
otherwise they write `status: skipped` with the reason and end successfully. The reason: Playwright's Windows
WebKit (build 2359 with Playwright 1.63.0) is started with `--disable-accelerated-compositing` only, its launcher
has no option that turns WebGL off or selects a software renderer, the build ships ANGLE with the Direct3D 11 back
end and no software rasteriser, and WebKit creates a WebGL context whenever WebGL is enabled. The game asks for a
WebGL2 context at every start, so on a machine whose graphics card must not be used WebKit is not started. With
`--launch-webkit` the check first reads `/petz/diagnostics.html` in WebKit and stops with "This WebKit build cannot
run the game. Missing: …" when a required capability is absent, which is the case for the Windows build (no Web
Audio). The input check's WebKit page asks for no WebGL, but that WebKit then leaves the graphics card alone was
not shown, so it is gated the same way.

Not established: the hosted WebKit run and a physical iPhone.

## Firefox resource-loading worker lifetime

Firefox 155 stalled during resource verification at start-up: two nested codec workers disappeared without a result
or an error, with no request outstanding. Keeping active workers strongly referenced in the picture keeper removes
the stall; the loader also has cancellation, bounded verification and real picture-package progress
([the browser picture loader](../../formats/jpeg-xl-pictures.md#in-the-browser)).

```powershell
$env:PETZ_CHECK_WEBKIT = '1'
python -m playwright install firefox
node tools/shared/build_web_release.mjs --out build/firefox-loading-web
python -m tests.petz.check_browser_firefox_loading --web-root build/firefox-loading-web --runtime worker
node --test tests/petz/native-application-loader.test.mjs tests/petz/native-application-jxl.test.mjs tests/petz/browser-picture-keep.test.mjs
```

Firefox 155 on Windows, compiled release served through the local production HTTP adapter: on both
runtimes a cold start reaches tick 20 with 205 packet requests and a warm start on the same page with none, with
picture progress shown and no error. The Node suites cover cancellation of active and queued work, failure of a
sibling, clean-up after a timeout, suppression of progress from late results and a successful load afterwards.
Single runs establish completion and cache reuse, not timing, and say nothing about Docker or a hosted deployment.

The Chromium source check `python -m tests.petz.check_browser_native_application_page --skip-pregame --worker`
(tick 22 in the Adoption Center, the original Intro dialogs 2006 and 2007, no failed request, a nonempty 1020 by 718
canvas) switches the browser offline at initialisation and keeps the HTTP cache for replacement codec workers. It
uses offline mode alone because
[Playwright routing disables HTTP caching](https://playwright.dev/python/docs/api/class-browsercontext#browser-context-route).

## Production-route browser startup

`deploy/check_browser.py` takes a running production origin and opens `/petz/` or `/petz/?runtime=main`.
It uses the production server and public game routes.

```sh
python -X utf8 deploy/check_browser.py --url http://127.0.0.1:8000 --runtime worker --out <new folder>
```

The game reaches the Adoption Center, advances 60 further updates, opens and closes the file-backed Licence dialog,
then exits through File > Exit and its confirmation; all native Close owners must be zero. The worker run must be
cross-origin isolated and use the dedicated application worker. No failed game-resource response, page error,
request to a fixture endpoint or clean-up error is allowed. `--browser-channel msedge` selects installed Edge
instead of Chromium; `--expected-build-id` requires that build ID from `/api/runtime-config`. The server must have
`PETZ_SKIP_PREGAME=true` and visible, enabled Help and Exit controls; CI supplies those through its own Compose
override. A child watchdog bounds a run to 240 seconds, and three asset-free tests verify the Close helpers and the
rejection of errors and unexpected traffic during clean-up.

The check passed in Edge on Windows on both runtimes against a local production back end behind a reverse proxy.
That establishes start-up, continued updates, one Help dialog and native shutdown through the serving layer. It
does not establish complete gameplay, Linux container permissions or TLS on a real domain; the
[deployment workflow](../../setup/ci.md#approved-assets-deployment-check) runs the same check against the container,
and that result is recorded only from the hosted run.
