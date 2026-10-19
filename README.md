# Petz5Reframed: browser-native Petz 5 reimplementation

Formerly Petz5Online. The repository and local checkout are now named
`Petz5Reframed`. Existing `petz-online.*` browser storage keys are retained
for compatibility with saved local data. The independent Petz5OnlineEditor
project is unchanged.

A local, browser-native starting point for exploring Petz 5 assets. Python reads
project-local imported files as data; JavaScript renders the scene and pet using Canvas 2D.
The original executable is **never run**, and the original files are never modified.
No Docker, Wine, Node.js, third-party Python packages, or external web services are required
to run the application. Node.js/npm are only needed to refresh the checked-in
[ZIP dependency](web/vendor/README.md).

**This is not a complete Petz 5 port.** It is a playable asset/animation prototype
with new, deliberately simple interaction logic.

Playable now: prototype pet interactions, original-copy appearance rendering,
manually selected original scripted motion, and pause/1x/2x/3x controls.
The faithful game still needs autonomous native behavior, complete live
pose/rendering integration, broader object interactions and complete pet
persistence/life simulation. Native regression counts measure verified
components, not a percentage of game completion.

## Research documentation

The [research docs](docs/README.md) collect the supplied references separately
from this implementation log:

- [Repositories and websites](docs/references.md): contents, pinned research
  revisions, relevance, version boundaries and reuse status.
- [Pictures and notes](docs/visual-notes.md): the eight supplied anatomy,
  palette, texture-chart and developer-interview images, with attributed summaries and
  explicit distinctions between community claims and native evidence.
- [Multi-sheet workbooks](docs/spreadsheets.md): complete saved copies of both
  supplied Google Sheets workbooks, covering all 14 tabs, with source notes and
  native terminology cross-checks.
- [Native behavior-trait values](docs/behavior-traits.md): verified name-table
  ordering, saved 23-byte behavior snapshots, native modifier decay,
  source/local trait-read timing, range mapping and read-only research probes.
- [Browser-owned custom-file storage plan](docs/browser-storage-plan.md):
  staged website deployment with local pet/breed storage, dependency resolution,
  backups and client parsing, without persistent custom files on the server.
- [Native sprite inventory](docs/sprites.md): 553 `Sprite_` classes across the
  supplied native modules, a 100-class main-engine method index with secondary
  dispatch and deletion wrappers, stool lifecycle, ball animation, basket
  behavior, present/lid geometry, bowl consumption/refill, food/crumb creation,
  milk/bone rotation and attachment, brush/chew contact feedback and spray/mist
  activation and target effects, seed planting/growth and harvesting,
  mug drinking and host-entry refill, crab hiding and roaming, feather
  animation triggers and grabbability, clock wall mounting and local-time hands,
  pillow drop/use side effects and resource/removal exceptions,
  stick rotation, attachment and surface-dependent sound selection,
  hoop hold coordinates and pet-drop/grabbability ordering,
  dirt-pile initialization, rotation-controller updates and dig/fill dispatch,
  flying-disk launch, off-screen turnarounds, landing and sound selection,
  watering-can contact, target effects and loop-sound cleanup,
  tug hold/attachment, shared tugging dispatch and closest-pet selection,
  two-point scale fitting, endpoint anchoring and mouth/hand placement,
  pet-facing rotation modes and user-tug pointer/visibility entry and cleanup,
  user-tug distance/RNG decisions, finish paths, action transitions,
  target-reference commands, yaw steering/focus bounds and
  plan completion/reward dispatch, gated association learning and
  sprite-preference averaging/weighted matching and a tested read-only
  browser preference probe, complete tug candidate-filter evaluation
  and a synthetic filter inspector with native willingness/shared-RNG checks,
  relationship-memory readback, active affinity pairs and projected event requests,
  native food acceptance, deterministic food policies, scene matching and shelf-aware placement checks,
  resource-name leads, workbook coverage, and a traced Auto-Rolling Ball
  initialization slice.
  This inventories evidence; it does not implement every sprite's behavior.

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

The implementation sequence is:

1. **Rendering fidelity (in progress):** complete breed geometry, proportions,
   textures, markings, attachment transforms, and animation playback. Compare
   matching breeds/poses against original-game reference captures.
2. **Pet identity and persistence:** recover `.pet` structures using dedicated
   test saves; preserve unknown fields before attempting compatible writes.
3. **Behavior and interactions:** reconstruct animation selection, needs,
   personality, learning, object actions, and scene constraints. Replace the
   prototype simulation rather than treating it as original behavior.
4. **Life simulation:** validate growth, inheritance, breeding, litters and
   multi-pet interaction against controlled original-game observations.
5. **Complete game surfaces:** original toys, clothing, scenes, sound, UI,
   mini-games, and the remaining player workflows.
6. **Compatibility and deployment:** long-running/save-cycle regression tests,
   Edge validation, and only then home-server packaging and access controls.

These are work areas, not completed features or a promised completion schedule.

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
[`petz/ui_assets.py`](petz/ui_assets.py) and integrated into the scene-first view.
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
  [custom-file storage plan](docs/browser-storage-plan.md). Custom `.cat`,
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

## Game pause and speed

Both the prototype (`/`) and original-copy (`/original`) playrooms now have
**Pause/Resume and 1x/2x/3x buttons inside the playroom**. Speed uses direct
buttons, not a browser-native popup menu. Controls wrap within the container
on mobile and expose their selected state to assistive technology.

- Pause freezes animation, needs, movement, toy physics and original-action
  progress. Gameplay commands, imports and replacements are blocked rather
  than queued. Carrying is released safely; viewing-angle controls and
  expandable information remain responsive.
- Resume retains the selected speed. Pause, speed changes and tab visibility
  reset the wall-time baseline, so there is no backlog jump. Returning to a
  tab does not override a manual pause.
- The default remains 1x. At 2x/3x, the clock repeats the existing bounded
  simulation step two/three times per display frame instead of enlarging a
  physics step. Animation and original sound cues use simulation time;
  autosave timing also follows simulation time. The existing 50ms wall-frame
  cap still prevents catch-up after long stalls.
- Audio is suspended while paused. At faster speeds its pitch and duration
  stay unchanged, so cues can overlap more. Existing channel routing and
  voice limits remain intact. Failed audio pause/resume stops playback,
  leaves the game paused and reports an error with a retry path.
- These are session controls, not new pet-save fields. Reload starts at 1x,
  unpaused. Research inspectors retain their independent preview controls.

This is an intentional playback improvement, not a claim that the prototype
now implements the complete native simulation. The sound-channel menu
remains deferred until the main reconstructed game UI is ready.

Eight clock regression groups pass in the **2486-group script suite**.
Deterministic browser checks at **390px and 1280px** verify measured movement
and needs at every speed, identical ball physics/catching at equal simulated
times, paused pixels/state, blocked inputs, carry release, responsive viewing,
visibility behavior and containment. Original-action audio regressions verify
frozen audio time and pixels, complete 2x/3x cue delivery at unchanged pitch,
error recovery, cleanup and original-copy isolation.

```powershell
python -m tests.check_game_time_browser --url http://127.0.0.1:8000
python -m tests.check_original_audio_browser --url http://127.0.0.1:8000
```

## Run on Windows

Requires Python 3.11 or newer (validated here with 3.11.9).
First, with the server stopped, import the supplied installation once:

```powershell
python -m petz.import_assets --game-dir 'D:\Others\Petz 5'
```

Then start from this project directory. No original installation path is needed:

```powershell
.\start.ps1
# Or, if PowerShell script execution is restricted:
python -m petz.server --port 8000
```

Open **http://127.0.0.1:8000** in Microsoft Edge. Keep the terminal running.
Ctrl+C stops the server. It listens on loopback only.

Copy the whole project, **including the complete `assets` folder**, to
another folder or machine with Python 3.11+. Launch it the same way. Generated
game assets are excluded from Git, so a clone alone needs an import or a separate
copy of that folder. `--assets-dir PATH` selects a relocated asset bundle.
Missing, modified or incomplete source assets fail startup explicitly; the
server never falls back to the original installation.

For explicit original-file research only, `--game-dir PATH` (or
`.\start.ps1 -GamePath PATH`) still selects the old read-only installation mode.

## What works

### Runtime asset location requirement

All assets used by the finished game must live under the project's `assets`
folder. Original installation/installer folders are import and research inputs,
not dependencies of the final deployed server. Imported source data and
browser-ready derivatives must be kept separate, with provenance and conversion
validation. Do not overwrite the original installation.

The default runtime now uses only the project bundle:

- `assets/source/Resource`: exact copies of the installation's resource files,
  preserving relative paths and all embedded data (including resources not yet
  implemented by the engine). Existing verified decoders read these copies.
- `assets/source/scp-commands.bin`: command descriptors extracted as data.
  Original file offsets are preserved using zero padding; executable code is
  not retained or run.
- `assets/source/texture-remap.bin`: two native 10-by-10 shade tables, 200 bytes
  of data, extracted only from the verified supplied executable revision.
- `assets/source/manifest.json`: import version, per-file sizes, SHA-256 checksums,
  relative provenance and source-executable checksum for the descriptors.
- `assets/audio`: separate browser-ready PCM WAVs and their conversion manifest.
- `assets/textures`: original and normal-circle palette-remapped PNG swatches,
  with their conversion/provenance manifest.

Models, animations, scene images, scripts, palettes and sound-ID lookup all read
the copied containers. They do not require the original directories. Other
browser-ready conversions should be added alongside `audio` and `textures`, not overwrite
`source`. Preserving a resource does not mean its engine feature is implemented.

Import verifies/reuses identical files and repairs changed files. Individual
writes and manifest publication are atomic; rerun after an interrupted import.
Never import while a server is using that bundle. An `.importing` marker blocks
new server starts and concurrent full imports. After a forced process termination,
remove a stale marker only after confirming the importer is no longer running.
Extra destination resource files are reported, not silently deleted.
Startup verifies every source payload against the manifest.

The supplied installation produced **531 resource files plus two metadata
files**, **4,364 PCM WAVs**, and **285 texture PNGs** (about **526 MiB** of
payloads in total).
Every copied resource checksum matched its source. Project-only validation,
with filesystem reads outside the asset folder denied, covered all 32 breeds,
16 scenes, 938 animations / 29,497 frames, 34 SCP resources / 16,021 scripts,
and breed-specific sound lookup. Browser regression tests also pass using the
default project-local server. This verifies asset independence, not a complete
reimplementation of the game.

The current source manifest is version 2. Re-run the importer with the server
stopped to upgrade a version-1 bundle; matching resources/audio are reused.
Texture-table extraction rejects unverified executable revisions rather than
using guessed offsets. No Windows executable is needed after import.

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

## Game settings and live debug inspector

Open **Options -> General Options** in the scene-first playroom, or **Settings**
in the workbench. The dialog shares contained keyboard
focus, Escape/Close, gameplay freeze and audio suspension/resumption with other
game menus. A manually paused game stays paused when the dialog closes.

- **Interface scale:** 75%, 100%, 125% or 150%, independent of the pet/world.
  Game UI text scales with CSS variables, with minimum 44px button targets.
  The canvas backing size stays 1024x768; there is no whole-page zoom or changed
  simulation coordinate system. Close without Apply discards uncommitted choices.
- **Wide viewport-fit layout:** opt in to the available page width while fitting
  the scene to the window height. The existing scene retains its original
  proportions, with space around it as needed. This is not a reconstructed
  ultrawide native camera or additional playable world area.
- **Fullscreen:** enter/exit browser fullscreen on the current display.
  Unsupported/denied requests report their real status. Move the browser window
  to another monitor first; screen selection and OS-resolution changes are not
  implemented. Viewport size, displayed/backing canvas dimensions and DPR are
  reported separately and refreshed on resize, focus and fullscreen changes.
- **Debug inspector:** disabled by default; enable it in Settings to expose the
  contained **Debug** button. Refresh a read-only snapshot of the active pet,
  scene, position, needs, movement target, simulation speed/pause, action/time,
  frame count/render bounds, saved brain values and audio context/voice count.
  Gameplay/audio stay frozen while inspecting. This does not run aging, modify
  native snapshots, write a pet file or replace the standalone research labs.

Apply saves these small preferences separately from gameplay slots. If saving
fails, the UI explicitly reports tab-only settings. Invalid/unsupported stored
settings remain untouched until an explicit Apply; defaults and the failure are
reported. Fullscreen itself is not restored automatically on reload.

Validation covers all four scales at 320/375/1280/3440px, exact pointer-to-native
movement targets in a fitted scene, unchanged canvas pixels while paused in a
dialog, keyboard containment, reload and debug gating. It also covers real
fullscreen entry/exit, DPR 2, resize reporting, denied/unavailable/late fullscreen
requests, preference failures, and live original-pet action/audio inspection.
Existing carry/timing, library/recovery and replacement-menu regressions remain
required. Run the focused checks against a running server:

```powershell
python -m tests.check_settings_browser --url http://127.0.0.1:8000
```

Age-up/de-age, editable simulation tools, monitor selection and full display
configuration remain later milestones rather than nonfunctional menu items.

## Browser-owned local file library

Use **Local files** inside either playroom to store `.pet`, `.cat` and `.dog`
files in this browser's IndexedDB. You can import, list, download the original
bytes, and confirm removal of a library copy without changing your active pet.
The dialog stays inside the game and preserves pause/audio state.

Library operations do not upload custom files or metadata. Identical content
is deduplicated; different files with the same name remain separate. Downloads
are integrity-checked against SHA-256, and failed storage operations report an
error rather than pretending the file was saved.

Use **Export ZIP** to back up all library files and their metadata, or select
a backup ZIP and restore it into this browser. Restore is an atomic merge:
existing files are not deleted, identical content retains existing metadata,
and failures leave the library unchanged. Both operations run locally inside
the contained dialog, without uploading custom data.

This version backs up **imported file bytes and metadata only**, not active-pet
progress, the legacy save slots or a future roster. ZIP archives and combined
expanded file bytes are each limited to 256 MiB; the manifest has a separate
4 MiB limit. Backups support up to 4,096 files, 1,024-byte UTF-8 names, and the
existing per-file limits (16 MiB for pets, 64 MiB for breed files). Oversized
libraries fail explicitly rather than producing incomplete backups.

**Storage usage and protection** shows approximate usage/quota for the whole
site in this browser profile, not just library files. Refresh it on demand or
request persistent storage to reduce automatic eviction. The dialog reports
the actual grant/denial, unavailable APIs and failures without blocking file
operations. Persistence does not prevent manual clearing or device loss; keep
ZIP backups outside the browser. Changing origin or browser profile does not
automatically transfer your library.

**Legacy save recovery** separately downloads the original-copy or prototype
gameplay slot as a versioned JSON envelope containing its exact stored text.
Even malformed slots can be recovered without parsing, changing or clearing them.
This remains available if IndexedDB is unavailable, or if the application loads
but the catalog/playroom assets fail; gameplay stays disabled after failed startup.
These downloads are not complete `.pet` files, are not included in the library
ZIP, and do not yet have an import/migration workflow. Keep both kinds of backup.

This is **storage, not a multi-pet roster or custom-breed playback**. Parsing
remains on the main thread; `.cat`/`.dog` extension classification after PE
validation is not a species/playability guarantee. Keep downloaded backups:
browser storage can be cleared, evicted or unavailable. Gameplay-state backups,
legacy-save migration and client-only rendering remain in the
[storage plan](docs/browser-storage-plan.md).

The file-library ZIP milestone passes **3,363 browser groups**, including
**13 IndexedDB library groups and 23 ZIP groups**, plus real-file library
workflows at 320/375/1280px, standard ZIP extraction/clean restore/atomic merge,
full original UI/audio/carry regressions and two static-server checks.
Storage-protection UI checks additionally cover actual browser estimates/status,
grant/denial, unsupported APIs, failures, user activation, and late permission
results after closure while retaining files, legacy slots and ZIP access.
Legacy recovery checks cover valid, malformed and empty slots, lone UTF-16
surrogates, absent/denied reads, failed downloads, unavailable IndexedDB/assets,
unchanged slots and shared confirmation-modal behavior.
Native reference growth also passes 173 focused Node checks and two
original-executable evidence checks.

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
The playable individual and its saved-appearance preview now use the recovered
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
provides useful design context (including screenshots supplied by the user):
objects expose descriptive properties that guide target selection; apparent
edibility and actual nutrition can differ; unmet drives and frustration affect
later decisions; some preferences are assigned at birth while other behavioral
traits are inherited and mutate. This supports reconstructing needs, object
properties and decision history rather than choosing random animations.
The interview describes a state machine with history-dependent behavior, but
does not establish exact Petz 5 formulas, trait offsets or inheritance rules.
Those still require evidence from the supplied files.

The interview also describes artist-authored skeletons with ambient animation
adjustments, rather than an IK system, and specifically attributes Petz 4 fuzz
to horizontal shifts of rendered circle scanlines. These are research leads,
not proof that every Petz 5 rendering path is identical. Its tentative account
of toy-library loading is not a reason to execute native toy DLLs in the browser.

The playroom **still does not select its own native goals**. A separate tested
primitive, `web/goal-selection.js`, now reconstructs the non-overflowing
candidate weighting and choice stage, without inventing eligibility scores,
personality attitudes, world targets or a substitute native RNG.

Read-only disassembly of the supplied executable establishes:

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

#### CatMoment runtime state

`createCatMomentState` and `stepCatMoment` in
[`web/goal-selection.js`](web/goal-selection.js) reconstruct the decision/timing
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

CAT 13's `startBlockCallback2(2, 1)` now runs with an explicit runtime callback
resolver. Native callback 2 tests whether shell+`0x30` is zero; its second
operand is evaluated but not compared. A zero shell field executes frames
8810..8838 directly; a nonzero field takes the else branch and calls CAT 1348,
which produces the same 29 frames. Tests verify both paths and their different
script-call counts, not just their identical poses.

**Not enabled in the playroom yet.** CAT 816's idle variants still require live
`lookFoward0`, `lookAtRandomPt0`, `lookAtUser0` and `playLayeredAction3`
handling, which the bounded trace runner rejects. The look commands now have
verified target/channel-state transitions and same-call glue retargeting below,
but are not yet connected to the live script scheduler. Both native idle branches must be
connected to a live script/look runtime before replacing the existing animation
loop; no failing branch is omitted or replaced with a random animation.
The native layered-action start now feeds the secondary stepper with CAT 1316's
original variants, as described below. CAT 816 variant 15 also ends with
`setFudgerTarget2(59, 30)`: selector 59 groups both eyelid-closure channels.
Its [native target dispatch](#native-grouped-fudger-targets) is now implemented
with explicit channel state, but remains outside the bounded trace runner.
These primitives still require live scheduling before this variant or the
full idle plan is playable.
The [incremental primary command executor](#incremental-primary-command-execution)
now joins the recovered commands and runs the original CAT 210/146 frame actions
one native primary boundary at a time. Counted, chance, callback and else blocks
retain their native counters/results across these boundaries, including native
skip-time random draws. Ordinary primary action calls now prepare and execute
child queues and restore their parents, including both original CAT 13 callback
paths. The complete post-primary update pipeline remains unfinished; this is
not a replacement playlist for either idle branch.
The [stored-action preparation adapter](#native-stored-action-preparation) now
selects variants and inserts transition, action-boundary and alignment commands
in native order. It retains those commands rather than
silently dropping their effects. The
[action-boundary executor](#native-action-boundary-execution) now applies their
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
runner does not currently support. DOG 260 and 1542 can reach those commands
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
below now reconstructs the target math separately; it does not supply a live
actor's geometry or tracked-sprite lifecycle.

**Verified script look state transitions.** `applyScriptLookCommand` in
[`web/eyelids.js`](web/eyelids.js) now applies the three SCP handlers to explicit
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
The new optional head timeline in `rawOrientationTrace` composes the basis
without replacing those bytes; zero-radius frames still freeze texture history.
The default path remains neutral and preserves its existing output shape.

**Explicit body head rotation** now applies this coordinate pass and the matching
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

Three dependency-free research helpers in [`web/eyelids.js`](web/eyelids.js)
now reconstruct the supported portion of `SetEyesTarget` (`0x480ba0`) and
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
fully initialized pet. The tracked-target refresh sequence is now reconstructed
below; character-level roll/reset handling, live geometry feedback and tracking-reference
ownership still require lifecycle reconstruction. The script VM continues to
reject native world-look commands.

#### Native grouped Fudger targets

`nativeFudgerChannels` and `setNativeFudgerTargets` in
[`web/motion.js`](web/motion.js) implement the requested-channel table and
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
[`web/texture-body.js`](web/texture-body.js) executes the raw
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
[`web/eyelids.js`](web/eyelids.js) now connects explicit native geometry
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

The shared `stepNativePrimaryUpdate` now schedules this refresh after primary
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
[`web/texture-body.js`](web/texture-body.js) now derives the refresh geometry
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
later is a separate operation, now available through the explicit unglued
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

`prepareBodyModel` now accepts an optional `secondaryFrames` timeline that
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

Texture-model responses now expose `frameComposition` metadata with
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

[`web/texture-body.js`](web/texture-body.js) now exposes the bounded rectangle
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

Regression evidence now closes two feedback cases. In the head-turn fixture,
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
BallState snapshots, [`web/texture-body.js`](web/texture-body.js) also connects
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
The all-32-breed fixed-transform trace now uses **synthetic state packets** to
select its prepared poses, patches verified channel-output fields as described
below, and verifies the subsequent look query hits the current entry.
This verifies the connected cache/rectangle algorithm, not a complete
live actor serializer. Automatic secondary-script selection, live BallState
generation and invalidation timing, full Cartesian buffer caching, glued
movement and native world-look scheduling remain open.

#### Verified look-output fields in BallState

`withNativeLookState(snapshot, {headRotation, eyelids, gaze})` and
`readNativeLookState(snapshot)` in
[`web/texture-body.js`](web/texture-body.js) bridge the existing channel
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

Texture-model responses now include `resourceFrameIds`, aligned with
`rawFrames`, `frameRotations` and native size-change records. For an animation,
these are global base-species BHD frame IDs, not local array indices or
animation numbers. Explicit saved-pet frame traces preserve their requested
order and repeats. The existing `frameIds` marker remains unchanged: it is
still `null` for an animation request and the requested list for a trace.

`nativeFrameSelection(model, state)` in
[`web/texture-body.js`](web/texture-body.js) resolves an explicit BallState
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
older models without the new field retain their previous behavior.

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

The all-32-breed trace now writes actual imported BHD IDs into its explicit
state packets, resolves their primary/secondary selections, and uses those
selections for composition and cached bounds queries. Tests also cover
noncontiguous IDs, slot holes, non-boolean flag bytes, negative/equal gates,
unimported resources, ambiguous inventories, native size propagation and
unchanged source data. The baseline state, scheduling, remaining transform
inputs and external invalidation timing still require reconstruction before
live world-look commands can be enabled.

#### Incremental primary command execution

`prepareNativePrimaryProgram` and `stepNativePrimaryCommands` in
[`web/texture-body.js`](web/texture-body.js) connect the recovered look,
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
Both primary entry points now own an unsigned `state.cueMask`, corresponding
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

The incremental executor now accepts prepared stored-action queues, including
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
[whisker twitch](#native-whisker-twitch-with-explicit-draw-inputs); rendering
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

Installed CAT 15 variant 0 now runs through native primary cue handling and a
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
[`web/texture-body.js`](web/texture-body.js) reproduces the DownloadArea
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
[`petz/assets.py`](petz/assets.py) now read the five native `SPR/FOOT_*` resources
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
[`web/texture-body.js`](web/texture-body.js) converts those indices into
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
[`web/texture-body.js`](web/texture-body.js) reproduce the shared CatSprite,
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

Both installed CAT 13 geometry fixtures now publish after constraints and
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
setter. The common setter is now implemented with explicit owner/scene snapshots.
Completion-tail rebuilding and channel-only deferred initialization are now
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
[prepared actor-rotation path](#explicit-native-actor-rotations) now accepts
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

Both CAT 13 idle branches now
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
the JS restore keeps the channels captured when the surviving snapshot was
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
[`web/texture-body.js`](web/texture-body.js) reconstructs the preparation phase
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
[`web/texture-body.js`](web/texture-body.js) connects the primary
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
[`web/texture-body.js`](web/texture-body.js) connects a bounded slice of the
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

Top-level random frames now pass through the bounded importer and program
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
now construct their selector tables from explicit raw-sample fixtures and
verify no further raw draws occur while stepping. These fixtures are not a
recovered original random stream. No PRNG seed is invented, the research RNG
in `runTrace` is unchanged, and native global consumption/scheduling remain
unresolved.

#### Native CRT random stream

`NativeRandom` in [goal-selection.js](web/goal-selection.js) now supplies the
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
are pinned. The `0x433...` sites are now traced to the LNZ parser lifecycle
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

The mathematical stream and timer-seeding rule are now available. Actual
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
choice adapter below now implements the deterministic single-block phase.
Existing importer callers still skip variations by default, and individual
previews still require resolved LNZ. The persisted primary-LNZ seed is now
decoded by the [saved-state inspector](#stored-lnz-variation-seed); live timer
samples, resource/include loading and cross-consumer scheduling remain open. Existing
script-selector helpers and preview defaults are unchanged; no parser seed is
guessed from a pet name or browser clock.

#### Explicit-seed LNZ variation selection

`lnz_sections(data, variation_seed=recorded_seed)` in
[assets.py](petz/assets.py) accepts an explicit unsigned 32-bit integer seed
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

The Python `AssetStore` methods in [assets.py](petz/assets.py) now accept a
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

`lnz_sections` in [assets.py](petz/assets.py) now follows the verified native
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
at `0x433aa4..0x433ab6`. Synthetic tests reproduce the previous failures.
Complete texture-model outputs for all **32 installed breeds** were compared
against the previous parser and remained identical; saved-pet/playroom browser
regressions and the **285 imported texture PNG** checks also pass.

#### Native surface lookup ownership

`NativeSurfaceLookups` in [line-surface.js](web/line-surface.js) owns retained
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

Saved-individual previews now use this shared owner in place of their manual
pair of page-persistent lookups. Their browser-generated random source and
rendering defaults are unchanged. The texture inspector retains its existing
page-persistent caches and batched browser samples. Tests verify zero draws
for unflagged preparation, exactly 58,695 on first flagged preparation,
identity retention across ports/reseeding, lazy line growth using the reseeded
stream, input validation and explicit retry after provider failure.

This establishes lookup lifetime, **not full startup order**. The main-port
startup path is now traced below, but earlier ports, all intervening random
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

Texture models now expose `frameFlags`: unsigned 16-bit words read directly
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

Each `sequenceVariants` entry is now a nonempty mixed frame program, retaining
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
[`petz/scp.py`](petz/scp.py) prepares a complete action inventory for the explicit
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

The texture lab now has an opt-in **Rendered eyelids and irises** pass.
These are not just additional skeleton frames. The original `DrawEyeball`
(`0x459ba0..0x45a569`) draws the iris, adjusts its placement against the lid
edge, then draws a colored, rotated partial circle over the eye.
`EyelidInfo::Init` (`0x46d960`) reads color/material information separately.
The pose helper remains separate from rendering. Zero-fuzz circle coverage,
rotated lid scan conversion and iris displacement are now implemented for the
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
[State-driven eye-size offsets](#native-eye-size-state-offsets) are available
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
shell/actor/brain-dependent branches, now implemented by `stepBlink` in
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
[`web/eyelids.js`](web/eyelids.js) reconstructs a narrower sequence:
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
(`0x4d35d0..0x4d3613`, primary slot +0x4a0) skips script processing when
actor+0x3e18 equals shell+0x368. Otherwise it calls `ScriptSprite::PopScript`
and records that shell field only when result bit 0 is clear. State-machine
handlers call this wrapper. This further prevents treating one rendered
frame as an unconditional native Fudger update.

At research seed 1, DOG 260 reaches action 269 variant 1's `lookAtRandomPt0`;
DOG 1542 reaches action 1609 variant 1's `lookAtUser0`. Both fail explicitly,
without playing a partial trace. The regression check then plays DOG 133's
exact 15 sniff frames to verify that unsupported idle commands do not break
the existing runner.

## Original save inspector

Open **http://127.0.0.1:8000/pets**, or use the playroom inspector link.
Select a copy of an original `.pet` file. By default the browser reads **only
the first 816 bytes** using a sliced local File/Blob. Optional saved-state
inspection reads the first **3,335 bytes** instead. Individual LNZ/checksum
inspection explicitly reads the **whole file**, with a 16 MiB inspector resource
limit. None of these modes uploads the file, follows stored paths, accesses
browser pet saves, imports a pet, or writes anything.
The separate **Preview: send LNZ to this server** button is an explicit opt-in
transfer of the two decoded definitions for in-memory rendering, described below.
Clear removes the displayed information and file selection. New selections
invalidate pending reads, and failures clear stale results.

This is a **partial reader, not full save validation or `.pet` import/export**.
It supports the `0x0acb0003` LoadInfo format written by the supplied executable.
That version does not establish which Petz release originally created a file.
Older versions, short headers, invalid checksums, unsupported species codes
and unterminated text fields fail explicitly.

Verified little-endian header layout:

| Offset | Bytes | Interpretation |
| --- | ---: | --- |
| `0x000` | 2 | Signed native character ID; not an established unique pet identifier |
| `0x002` | 256 | NUL-terminated save name |
| `0x102` | 256 | NUL-terminated breed resource name |
| `0x202` | 260 | NUL-terminated definition path; displayed only |
| `0x306` | 10 | Undecoded padding/fields, retained in raw hex |
| `0x310` | 4 | Species: 0 cat, 1 dog |
| `0x314` | 4 | Undecoded flags/field |
| `0x318` | 4 | Format version |
| `0x31c` | 2 | Header checksum |
| `0x31e` | 2 | Payload checksum; verified only in whole-file LNZ/checksum mode |
| `0x320` | 16 | Undecoded extension, retained as hex |

The checksum is the sum of all 816 unsigned bytes modulo 65536, treating
the two header-checksum bytes as zero. It includes padding, the stored
payload checksum and the extension. It is not cryptographic authentication.
Names use Windows-1252 for display in this English-installation inspector;
the code page is not established for other locales. All original header
bytes are also exposed as hex without normalizing or rewriting them.

Native evidence from the supplied executable (read as data, never launched):

- `LoadInfo` initialization at `0x4c8f70`; name/path buffers and field defaults.
- `LoadInfo::StreamOut`, `0x4c9190`, writes `0x320` bytes and, for versions
  `0x0acb0002/3`, another 16 bytes. `StreamIn`, `0x4c91d0`, mirrors that layout.
- `ConstructDNameFromBName`, `0x4c9140`, establishes the breed/path relationship
  and species-1 Dogz versus species-0 Catz paths.
- `SaveAnAdoptedPet`, `0x4d9d20`, uses the name at offset 2 for the filename.
- `SaveAPet`, `0x4d8aa0`, writes the current version, computes the payload
  checksum, then zeroes and computes the header checksum before writing.
- The load path at `0x4d81b3..0x4d8298` reads, zeroes and recomputes that
  checksum before proceeding to the separate payload decoder.

Browser checks confirm the headers of fresh Scottie (57,610 bytes) and
Calico (58,667 bytes) saves, matching independent checksums 7369 and 7091.
Original installation files remain unchanged; optional demo copies now reside
in the private, ignored project folder described above. Generated tests at
**http://127.0.0.1:8000/tests/pet-save** cover every truncated length and
single-byte header mutation, version/species boundaries, text bounds,
byte-view offsets, unread payload accounting and input immutability.
Genetics, personality and relationships remain unparsed. Individual LNZ text
is available in the optional whole-file mode below; its rendering semantics
are not fully validated. The separate canvas preview and opt-in `/original`
playroom use the reconstructed rendering stages, while the default prototype
playroom remains unchanged. No compatible-save writing is implemented.

### Copy-only LNZ patch foundation

[`patchPetLnz`](web/pet-save.js) is an internal, synchronous byte-copy primitive
for the experimental editor, **not a native-compatible export guarantee**. The inspector
UI is still read-only. It accepts the complete supported `.pet` bytes and an
array of `{ offset, before, after }` patches:

- `offset` is an absolute file-byte offset, not a decoded character position.
- `before` and `after` are equally sized, nonempty `Uint8Array` views.
  Expected bytes must match the original file; stale edits fail.
- Each patch must fit entirely inside the decoded adult or juvenile LNZ text.
  Terminators, sentinels, headers, brain values, unknown blocks and pictures
  cannot be patched through this API. Resizing, inserted NULs, overlapping
  patches and more than 4096 patches fail explicitly.
- A complete appearance/checksum inspection is required before editing. Bad
  inputs are not automatically repaired. After applying all patches to a new
  byte array, the payload checksum is updated first, then the header checksum,
  and the resulting appearance/checksum framing is checked again.
- Apart from the specified LNZ bytes and the two checksum words, every byte is
  retained exactly. There is no decode/re-encode serialization, whitespace
  normalization or reconstruction of unknown fields. All offsets and total
  file length remain unchanged. Empty and identity transactions return
  independent, byte-identical copies.

This provides guarded fixed-width hex edits, including raw Windows-1252 bytes.
It does **not** validate arbitrary LNZ commands, model constraints, genetics,
native gameplay compatibility, or unparsed sections. Structural acceptance
does not mean an edit is meaningful or safe for the original game. It does not
access files, browser storage or the network. The separate opt-in editor below
uses it for copy-only exports. `.dog` and `.cat` breed libraries are PE resource containers, not this
`.pet` serialization; the separate breed-resource foundation is described below.

The save harness now passes **74 groups**, including eight fixed-width copy-patch groups
covering no-op round trips, atomic failures, stale/overlapping patches, exact
budget limits, byte-view offsets, 1020 boundary/byte-value combinations and
post-edit framing. With the server running and the existing private demo
copies available, run the independent Edge check:

```powershell
python tests\check_pet_writeback_browser.py
```

It also checks Chip and Jester in memory: exact no-op bytes, same-width numeric
whitespace edits in both definitions, independent Python checksum calculations,
unchanged behavior/association snapshots and byte-identical inverse edits.
Original-file hashes, browser saves and the no-upload boundary remain intact.
No modified pet files are written by the test, and no original game code runs.
The variable-length helper below extends this foundation. Structured editing
and native compatibility remain readiness work before enabling the advanced editor.

### Variable-length pet definition copies

[`replacePetLnz`](web/pet-save.js) replaces complete adult and/or juvenile
definitions in a new in-memory `.pet` copy. It accepts zero to two
`{ stage, before, after }` entries: `stage` is exactly `adult` or `juvenile`,
and both byte arrays contain the entire definition without its NUL terminator.
The expected original bytes must match exactly. Empty definitions, growth and
shrink are supported; duplicate stages, stale/partial expectations, non-byte
inputs and embedded NULs fail explicitly. Omitted stages remain unchanged.
Callers supply raw bytes, not strings that could silently change encoding.

The source must pass whole-file appearance/checksum inspection. Replacements
are ordered by their original positions, so both apply to the same source
snapshot even if supplied in reverse order. Only the definition byte spans are
replaced; their original terminators and four-byte sentinels, all intervening
bytes and the complete following payload/picture are copied verbatim. No
unknown binary fields are interpreted as pointers or heuristically rewritten.
The combined output size, including the picture, must fit the existing
**16 MiB** browser budget; exactly that limit is allowed. A large intermediate
file is not constructed when one definition grows and the other shrinks.

Both checksums are regenerated using the shifted payload boundary, and the
result must pass appearance inspection again before it is returned. A new
ambiguous picture marker, including one completed by an existing terminator,
rejects the transaction. Original byte arrays and caller entry order remain
unchanged even if validation fails. Empty and identity transactions return
independent, byte-identical copies. An inverse transaction uses the new
definition as `before` and the original bytes as `after`.

Evidence and limits:

- The [recorded native serialization](#individual-lnz-and-payload-checksum)
  writes NUL-terminated adult/juvenile strings and then sequential fixed and
  length-prefixed appearance records, rather than an LNZ length/offset table.
- The pinned external
  [`petz-common` decoder](https://github.com/thenickdude/petz-common/blob/c456eb5ea36fd62f250e45e47bad6139268fc830/petdecoder.pas)
  was re-inspected for `savetostream`: it writes the two definitions and
  preserves following block streams before recomputing the checksums. This
  corroborates the approach; it is not a native compatibility oracle and its
  implementation was not copied.
- Eight new generated groups cover replacement identity, both resize
  directions, empty/omitted definitions, all 255 nonzero byte values, byte
  views, stale/duplicate input, shifted known blocks, exact output limits and
  rejected framing. The existing fixed-width and read-only tests still pass.
- The same `check_pet_writeback_browser.py` command additionally checks three
  resize scenarios per private Chip/Jester copy. Python independently builds
  the expected bytes, computes checksums and walks the shifted variable
  appearance records. Browser checks read the shifted associations and compare
  the complete remaining serialized payload/picture. Each inverse transaction
  reproduces the entire original file exactly. No changed files are written.

This is still an **internal research copy helper**, not enabled export.
Unchanged opaque bytes may contain semantics not yet understood; neither a
checksum nor successful reinspection certifies the original game's response
to arbitrary changed LNZ or proves every unknown field independent of length.
The original executables were not run. Broader semantic compatibility remains
a prerequisite for the advanced editor. The append-only breed replacement
foundation below addresses resource growth without moving existing sections.

### Copy-only breed resource foundation

[`inspectBreedFile` and `patchBreedLnz`](web/breed-file.js) now provide browser-local
resource inspection and guarded **fixed-length LNZ byte edits** for the supported
`.dog`/`.cat` PE layout. They never load native code. This is an internal editor
foundation, used by the experimental editor below, not a general PE validator.

Inspection supports x86 PE32 DLL containers with 16 data directories and
non-executable, fully file-backed resource data. It exposes resource type, name,
language, code page, absolute file offset and byte length. Numeric resource IDs
remain numbers, distinct from identically spelled string names; UTF-16 names
are validated without stripping literal BOM characters. No species or adult/
juvenile role is inferred from a resource name or a filename extension.

The patch API uses the same `{ offset, before, after }` byte transactions as
the `.pet` helper, via the shared [patch guards](web/byte-patches.js). A patch
must fit entirely inside one exact `LNZ`-type resource. Source and output are
both inspected. No resources are resized or relocated, and directory records,
resource sizes, section offsets, executable sections, other resources and
opaque trailing file data remain byte-identical. Empty and inverse transactions
reproduce the original bytes exactly.
All 32 supplied breeds also carry COFF symbol/string tables in their trailing
data. Their 18-byte symbol records and length-prefixed string-table extents are
bounds-checked and protected from LNZ writes, not stripped or reconstructed;
the meaning of individual symbol records is not decoded by this editor helper.

Checksum policy is explicit:

- All **32 supplied breeds** have a zero PE checksum and no certificate table.
  Zero is retained as zero; it is **not** reported as a verified checksum.
- Nonzero checksums must validate before editing. They are recomputed over the
  complete output, including odd-length overlays, excluding the checksum field.
  The four-byte checksum field is the only permitted difference outside the patched LNZ
  bytes in this mode.
- Certificate-bearing files are rejected rather than invalidating or stripping
  signatures. Stale nonzero checksums are rejected, not silently repaired.

Ambiguous section/resource aliases, malformed resource trees, metadata/debug
payload overlaps, executable resource sections, malformed COFF symbol/string
tables, section-level COFF line/relocation tables, NUL-bearing LNZ and
unsupported layouts fail explicitly. There is a
64 MiB input limit, 96-section limit and 16384-entry resource-tree budget.
These restrictions are intentional: success is a checked copy operation on
this supported subset, not proof that every PE structure or LNZ command is
native-compatible. The separate append-only replacement helper below extends
the supported subset without compacting or rewriting existing resource data.

The **27-group** generated harness at **http://127.0.0.1:8000/tests/breed-file** covers malformed
headers/trees, every truncation inside declared section data, aliases, debug
overlaps, Unicode names, byte views, opaque overlays and both checksum modes.
With the server and private imported assets available, run on Windows:

```powershell
python -m tests.check_breed_writeback_browser
```

The check runs the breed and existing `.pet` harnesses, then compares the full
resource inventory against the independent Python `PeFile` reader for all
**32 breeds / 71 LNZ resources**. Each breed is tested in zero and nonzero
checksum modes: no-op, fixed-width raw edits to every LNZ resource, exact
expected output and inverse edits. Whole-file SHA-256 comparisons cover all
unrelated bytes, including opaque overlays. Windows `MapFileAndCheckSumW`
independently verifies source and edited-output checksum calculations without
executing the game libraries. Disposable candidate copies are created only in
a scoped temporary directory and removed when the test exits; original asset
hashes remain unchanged. The test also rejects uploads/external requests and
browser-save changes. These raw-edit tests do not certify edited LNZ semantics.

### Append-only breed definition copies

[`replaceBreedLnz`](web/breed-file.js) accepts complete resource replacements:
`{ name, language, before, after }`. `name` and `language` must match the exact
typed identity returned by inspection (a number is not interchangeable with
its string representation). Only exact `LNZ`-type resources are eligible.
The byte arrays omit terminators; NUL-bearing replacements, duplicates, stale
or partial expected bytes and unknown identities fail explicitly. An empty
array or unchanged replacements return an independent byte-identical copy.

For a transaction with changes, the helper appends one `.petzlnz` section after
the **entire original file**, not merely the last section. It requires an unused
zero-filled 40-byte section-header slot, standard supported PE alignment and
capacity within the 96-section/64 MiB budgets. All 32 supplied breeds have five
sections, at least 3400 spare header bytes, and 4096-byte file/section alignment.
No existing headers are moved to make room.

- New resource payloads are four-byte aligned within a read-only initialized
  data section (`0x40000040`), never an executable section.
- The section's file extent is file-aligned; its virtual address begins at
  the previous `SizeOfImage`. `NumberOfSections`, `SizeOfInitializedData` and
  aligned `SizeOfImage` are updated.
- Each changed resource's existing data-entry RVA and byte length are updated.
  Code page, reserved fields, resource identity/tree records, the original
  resource directory RVA/size and all unselected resource records remain intact.
  Data-entry aliases with other metadata or any resource payload are rejected.
- All original payload bytes are retained at their old file offsets, even for
  replaced resources. COFF symbols/strings, debug pointers and payloads,
  executable bytes and opaque trailing data are therefore not relocated.
  Empty replacements get a backed RVA and a zero byte length.
- The existing checksum policy still applies: zero remains zero; valid
  nonzero checksums are recalculated. Output inspection must succeed.

The resource parser now resolves payload RVAs through any backed,
non-executable section, rather than requiring every payload inside the
resource-directory extent. Resource-tree offsets remain bounded relative to
the resource-directory root. This follows the distinction between tree-relative
offsets and data RVAs in the
[Microsoft PE/COFF format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format).
Windows data-only resource access is now checked independently below; this is
not a claim that all Petz-specific consumers accept the layout.

**This is append-only copy construction, not compaction or an undo system.**
Resource shrink does not shrink the file, and old definitions remain in it.
Replacing text again consumes another section slot unless no bytes change.
Applying the original definition as a later replacement restores its content,
not the original file layout. The [document-history core](#exact-document-history)
now retains original bytes and reversible byte changes for exact undo. The editor
applies one transaction per **Apply draft**, never per keystroke, and uses fixed-width
patches when text length is unchanged. Resized edits still append a section each time.
Do not use this helper to erase private data from a file.

Eight additional generated groups cover exact output bytes, both checksum
modes, empty/omitted resources, typed identities, atomic rejection, metadata
aliases, byte views, all nonzero raw byte values, alignment/header capacity and
the exact 64 MiB output limit including padding. Fixed-length patching works
on appended resource payloads as well as the original section.

The same Windows/Edge integration command above now exercises replacements
across all **32 breeds / 71 LNZ resources** in both checksum modes. Python
independently walks resource data entries, constructs the expected appended
section and header/pointer updates, and compares the complete output bytes.
Its separate `PeFile` reader verifies selected and unselected resources;
Windows independently verifies checksums. Growth/shrink and empty replacements
are included, original file hashes stay unchanged, and temporary candidate
files are cleaned up. No game code runs.

These research helpers now underpin the opt-in local editor below. General
PE rebuilding, Petz-specific consumer/gameplay compatibility, arbitrary LNZ
semantics and history persistence across reloads remain unverified or
unimplemented. In-memory exact document undo/redo is implemented below.

### Windows resource access verification

The optional [breed-copy Edge check](tests/check_breed_writeback_browser.py)
now also compares each resource against Windows' own `FindResourceExW`,
`SizeofResource`, `LoadResource` and `LockResource` APIs. It checks temporary
source copies, fixed-width edited copies and append-only resized copies, in
both zero and valid nonzero PE checksum modes. All temporary files use absolute
paths in the test's private scratch directory; original assets are never mapped
as executable libraries or changed on disk.

The test binds only Windows system APIs with explicit pointer-width signatures.
Game-file mapping uses `LoadLibraryExW` with the hard-coded flags
`LOAD_LIBRARY_AS_DATAFILE_EXCLUSIVE` (`0x40`) and
`LOAD_LIBRARY_AS_DATAFILE_EXCLUSIVE | LOAD_LIBRARY_AS_IMAGE_RESOURCE` (`0x60`).
According to [Microsoft's documentation](https://learn.microsoft.com/en-us/windows/win32/api/libloaderapi/nf-libloaderapi-loadlibraryexw#loading-a-dll-as-a-data-file-or-image-resource),
these map resource data without executing DLL initialization or loading static
imports. The helper checks the documented `LDR_IS_RESOURCE` handle bits and
rejects an executable-module handle. It never uses normal DLL loading,
`DONT_RESOLVE_DLL_REFERENCES`, game exports or `GetProcAddress`. Each mapping is
released in `finally`, including failed comparisons.

On the checked Windows host, the two flag choices produced **192 data-file
mappings and 192 image-resource mappings**. Windows resolved **2497 resources
across 32 breeds**, compared **29964 resource results**, and matched **852 LNZ
results** across the source/edit/resize and checksum/mapping combinations.
The test derives type/name identities from the original resource tree, keeping
string names distinct from numeric IDs, and requests the recorded language.
All nonempty resource bytes are copied from Windows' returned pointer and
compared exactly to the independent parser's file bytes. For **12 empty LNZ
results**, successful lookup plus a zero size with no Windows error is checked;
no payload pointer is dereferenced or claimed for an empty resource.

Missing resources, nonzero Windows errors, size mismatches and byte differences
fail explicitly. A deliberately incorrect expected LNZ byte proves the oracle
rejects mismatches and releases its mapping on failure. File hashes and
no-upload/browser-storage checks remain in place. Run the same command:

```powershell
python -m tests.check_breed_writeback_browser
```

This establishes **Windows resource lookup/read compatibility for the tested
copies on this host**, beyond Python/JavaScript parser or checksum agreement.
The combined `0x60` flags allow Windows to choose the mapping type; the test
reports the observed handle kinds rather than assuming an image mapping.
It does **not** execute Petz 5, validate its library registration/loading path,
prove compatibility with another Windows version, or certify edited LNZ
commands, behavior, adoption or save operations. Those remain separate from
this verified resource-container milestone.

### Exact document history

[`PetDocument`](web/pet-document.js) is the internal byte-level document/history
core for the future editor. It accepts `pet` or `breed` as the container format
(`breed` covers both `.dog` and `.cat`, without inferring species). Opening and
committing validate the bytes with the existing appearance or PE reader.
This validation is still structural, not a certificate of native gameplay or
arbitrary hex-edit semantics.

The document owns private original and current bytes. `snapshot()` returns an
independent `{ revision, bytes }` copy; `originalBytes()` also returns a copy.
Mutating those copies, caller inputs or the returned metadata cannot change the
document. No file, browser storage, server, or network is accessed by this core.
The retained original lasts for the lifetime of the document object, **not**
across page reloads.

```javascript
const document = new PetDocument("breed", importedBytes);
const source = document.snapshot();
const editedBytes = replaceBreedLnz(source.bytes, replacements);
const result = document.commit(source.revision, editedBytes, "Replace LNZ");
document.undo(document.state.revision);
document.redo(document.state.revision);
```

Edits use complete validated output buffers, so the same core handles
fixed-width patches, `.pet` resizing and append-only breed replacements.
History retains a reversible byte span per edit after trimming identical
prefix/suffix bytes. Undo/redo splice the exact old/new bytes; they never rerun
a serializer or append another section. Undoing an appended breed edit
therefore restores the original file length, section table, resource pointers,
checksums and trailing data exactly. Redo restores the exact edited file.

Every mutation requires the current integer revision. Commit, undo, redo,
clear-history and reset invalidate older snapshots; stale calls fail before
state changes. A byte-identical commit changes neither revision nor history
and preserves redo. A new nonempty edit after undo discards the redo branch.
Bad bytes, unsupported formats, invalid labels/options and unavailable undo/
redo fail explicitly without changing current bytes or stacks. `dirty` is
computed from actual byte equality with the original, not revision numbers.

History follows the user's selected policy: **discard oldest undo steps and
clearly report remaining history**, always retaining the original for reset.

- Defaults are **64 MiB of retained before/after history bytes** and **256
  steps**, shared by undo and redo. Internal constructor options may lower
  these budgets, including zero; invalid or larger budgets are rejected.
  Original/current buffers, caller snapshots, parser allocations and object/
  label overhead are not included in `historyBytes`; it is not a browser heap
  limit. Labels are bounded to 200 characters and entry metadata is bounded
  by the step limit.
- `state` exposes byte usage/budgets, undo/redo counts and next labels, revision,
  dirty status and cumulative involuntary `discardedUndoCount`.
- `commit` returns `{ state, changed, discardedUndoCount, discardedRedoCount }`,
  where discard counts describe that transaction. The experimental editor surfaces
  these counts, remaining undo/redo steps and both limits rather than implying unlimited undo.
- If a single edit exceeds the undo budget, it still applies, but the edit
  itself and earlier undo steps are discarded and counted. Undo cannot jump
  across that unrecorded edit. Later affordable edits can again be undone.
- `clearHistory(revision)` keeps current bytes but drops both stacks.
  `reset(revision)` restores the retained original and drops both stacks.
  Neither action is undoable, and both advance revision even if the file bytes
  were already unchanged. The cumulative eviction count remains available.

Ten generated pet groups and two breed groups check ownership, exact
growth/shrink undo/redo, stale/invalid failure atomicity, branch changes,
byte/step budget boundaries (including the default 256/257-step boundary), oldest eviction, oversized-edit barriers,
reset after eviction and a 400-operation full-snapshot reference comparison.
Repeated breed undo/redo restores and reuses the original header space rather
than exhausting section slots.

The existing checks now also verify exact document undo/redo/reset on Chip and
Jester resize scenarios and all 32 supplied breeds in both checksum modes:

```powershell
python tests\check_pet_writeback_browser.py
python -m tests.check_breed_writeback_browser
```

These are in-memory tests on copies. The inspector remains read-only. The
separate editor uses document history for its editing controls and exports,
but adds no autosave, crash recovery, cross-reload history or safe interpretation
of undecoded fields.

### Experimental local pet editor

**Moved to the independent [Petz5OnlineEditor repository](../Petz5OnlineEditor/README.md).**
Its local address is **<http://127.0.0.1:8001/>**. The game no longer serves `/editor`.
Editor-specific pages, modules and UI tests now live there, along with their own
production server, Docker setup and private preview bundle. Shared rendering and
file-format foundations remain here for the game and research tests; the editor
has independent copies and does not import from this repository.

The following capability notes describe that standalone application. Run editor
UI commands in this section from `C:\GitHub\Petz5OnlineEditor`, not the game folder.
For installation/deployment use the standalone README linked above.
The main workspace is a **visual appearance studio**; the text/
resource/hex tools are in a collapsed **Advanced** section. This is **not the
completed comprehensive editor or native-compatible save certification**.

#### Visual appearance studio

The standalone editor now opens the original installed base breeds directly:
16 Catz and 16 Dogz, not adopted-pet samples. Its compact studio automatically
previews local LNZ text on the editor server, as requested; whole local files are
never uploaded. Base definitions resolve inheritance from their current document.
Automatic preview can be disabled in Preview settings, and that choice persists
for the page session. See the standalone README for current limits, named animation
presets, viewport behavior and regression commands; the original game renderer here
has not been changed by these editor-only improvements.

- Click a visible part on the rendered pet or use the keyboard-accessible part
  selector. Eyes/irises and native head/foot memberships identify known regions;
  other parts retain explicit IDs rather than invented anatomy names.
- **Shift/Ctrl-click** to toggle parts in a selection, or enable **Add/remove parts
  from selection** for touch/keyboard use. **Visible head**, **Visible paws** and
  **All visible** select native groups; **Clear selection** disables part edits.
  Groups exclude omitted parts, whisker tips and zero-radius parts in the current
  pose, but can include parts occluded by others. Selected parts are outlined and
  marked in the list. Mixed colors/textures are shown as mixed, not as one pet-wide value.
- Pick from the installed breed's actual palette (255 or 256 entries in supplied
  assets), choose a texture from the selected LNZ's list, or adjust a part's native
  size value. Existing Ball Size Override entries take precedence.
- Colors and textures apply to the entire selection in **one transaction**.
  **Resize selection by** adds a signed integer to each part's existing size value,
  retaining individual differences and honoring size overrides. Absolute size editing
  is restricted to a single part. A batch is checked/rendered once before commit;
  if any field or preview fails, none of its changes apply. Matching-value batches
  preserve exact token spelling, do not request another preview and create no undo step.
- Sliders expose existing head/paw enlargement, ear and leg extension, and body/
  ball scale fields. Missing fields stay disabled. Rotate, zoom and scrub the
  native pose frames without changing file bytes.
- Each completed property change is preview-validated before committing a single
  undo transaction. Numeric token replacement preserves surrounding comments,
  spacing, unknown fields and original line endings. Failures leave bytes/history
  unchanged. Undo/redo/reset rebuild the visible pet from the resulting definition.
- Preview uses installed skeleton/palette/texture assets, not custom embedded
  replacements. It shows the selected definition independently, not growth.
  Base-breed inheritance is resolved for preview, while random branches are
  preserved but excluded. Guided controls edit unconditional fields present in
  the selected resource; inherited coat/size fields are edited in their defining
  resource. Definitions over 262144 bytes, fuzz, paintballs and full native
  rendering remain outside this editor's supported scope.

The Edge visual regression checks real Chip and Jester previews, canvas pixels
changing after recoloring, body-part picking, native palette bounds, numeric
token preservation, size/texture/head edits, exact exported checksums/bytes,
undo/redo/reset, failed-preview rollback, automatic LNZ preview and explicit opt-out:

```powershell
python -m tests.check_visual_editor_browser
```

The same check covers group/mixed selection, native group membership, batch
color/texture/relative-size exports against an independent byte oracle, one-step
undo/redo, no-op request suppression, stale/overlapping token rejection and
all-or-nothing preview failure. Advanced controls are also checked to stay inside
their collapsed section while export stays accessible.

#### Local byte and history workspace

- Open a local `.pet` (up to 16 MiB), `.dog` or `.cat` (up to 64 MiB). The
  browser validates a private in-memory copy. Automatic preview sends LNZ text
  unless disabled in Preview settings. Nothing is saved in browser storage or
  imported into the playroom.
- Filter the resource list, select adult/juvenile pet LNZ or any breed LNZ
  resource, and edit its Windows-1252 text. All other bytes are read-only.
  Breed names and numeric/string resource IDs remain distinct; no species or
  adult/juvenile role is guessed from resource names.
- **Apply draft** (or Ctrl+Enter) creates one validated byte-copy transaction.
  Same-width edits use fixed patches; resized breed edits append sections and
  retain older definitions. Unsupported characters and embedded NUL are
  rejected without losing the draft. Structural checks do not validate LNZ commands.
- Textarea newline normalization never changes an untouched resource's bytes.
  Edited uniform CRLF/LF/CR text retains its source style. Mixed styles require
  an explicit choice; adding newlines to a newline-free resource does too.
  Explicitly choosing a style can normalize the whole selected definition.
- The paged, read-only hex panel displays 256 bytes at a time, supports decimal/
  hexadecimal offsets and bounded 1-64-byte searches with wraparound, and
  synchronizes committed LNZ text selections with byte positions, including
  CRLF. Synchronization pauses for unapplied drafts and original-byte inspection.
  The original/current selector compares file offsets, not relocated resource offsets.
- Exact undo/redo restores bytes, including appended PE layouts. The UI shows
  remaining steps, the 256-step/64-MiB history budgets and eviction notices.
  Original bytes remain available for confirmed exact reset, even after eviction.
  Replacing/closing dirty documents, discarding drafts through navigation, and
  resetting require confirmation. Failed or superseded imports do not replace
  the current document.
- Export requires an explicit compatibility/privacy acknowledgement and no
  unapplied draft. **Download edited copy** downloads committed bytes under a
  separate `.edited.pet`, `.edited.dog` or `.edited.cat` name; it never opens the
  source file for writing. Export always uses committed bytes, even while the hex
  panel displays the original. Downloads retain unknown/private data, and are
  not secure erasure. History disappears when the document/page closes.

The focused Edge regression checks all 255 nonzero byte values through the text
codec, 501 hex-search cases, all newline modes, exact pet checksums/export bytes,
juvenile/empty edits, breed resource preservation and append/undo layouts, invalid
Unicode/import rollback, deterministic asynchronous import races, the real
256/257-step eviction threshold, filename safety, desktop/mobile layout, and
no uploads/browser-storage changes/original-file mutations:

```powershell
python -m tests.check_editor_browser
```

It uses the existing private Chip sample and one supplied breed per extension.
Temporary breed-copy oracle files and browser downloads are removed. The broader
all-breed and native-resource checks remain separate commands above. Guided
identity/genetics/traits editing, arbitrary hex writes, general PE rebuilding,
autosave and complete native-game compatibility are not implemented.

### Saved brain values and age

Enable **Also inspect saved LNZ seed and brain values** to read a bounded state prefix.
Header-only mode remains independent: a bad or truncated state prefix does
not prevent explicit header-only inspection. Switching modes or files, and
clearing the selection, invalidates pending reads. A state-read failure never
silently falls back to a successful-looking header report.

For the supported version, `PetzInfoPOD` serialization after the header is:

| File offset | Bytes | Contents |
| --- | ---: | --- |
| 816 | 17 | `p.f.magicpetzIII` followed by NUL |
| 833 | 62 | Packed scalar fields, currently uninterpreted |
| 895 (`0x37f`) | 4 | Stored LNZ variation seed, little-endian unsigned 32-bit |
| 899 | 2400 | Opaque fixed block |
| 3299 | 36 | Nine little-endian signed 32-bit brain values |

The inspector retains the entire 2,519-byte state prefix as raw hex, but
interprets only the marker, stored LNZ seed, and nine brain values. `XBrain` occupies 44 bytes in
memory but serializes **only its current four-byte value**. Object pointers,
periodicity and other runtime settings are not nine 44-byte on-disk records.

Channel order is energy, fullness, fatness, sickness, catnip effect, fleas,
breeding drive, neglect and age. The inspector supports values 0 through 100;
out-of-range signed values fail explicitly rather than being clamped.
The original stream reader itself reads signed integers without that guard.
These are saved snapshots, not live needs or a new simulation.

Age is an internal quantity, **not calendar days**. Deterministic bands use
newborn 0-5, infant 6-11, juvenile 12-29 and adult 30-100. The display follows
the native `GetIsReallyJuvenile` / `GetIsReallyAdult` boundaries, not the
separate probabilistic adult/juvenile behavior predicates. It does not
establish that a pet can currently breed or reproduce all growth behavior.

Native evidence:

- `PetzInfoPOD::StreamOut`, `0x4dc280..0x4dc394`, and `StreamIn`,
  `0x4dc3a0..0x4dc4bc`, establish the packed prefix and nine-record loop.
- `XBrain::StreamOut` / `StreamIn`, `0x45b910` / `0x45b930`, transfer four
  bytes from object offset +4; `GetVal`, `0x45b580`, returns that field.
- Age predicates `0x4db1a0..0x4db35b` use record index 8 (memory offset
  `8 * 44 = 0x160`) and thresholds 6, 12 and 30.

Saved snapshots of the supplied Scottie and Calico both contain age 12 and
fatness 50. Their energy/fullness values differ (99/49 versus 62/13 in the
tested snapshots). Files can change when the original game saves again;
testing uses read-only snapshots, not assumed permanent values.

**In prefix-only mode the payload checksum remains unverified.** A valid
header checksum does not protect these decoded values. The separate whole-file
option below checks the payload sum. Full structural validation, genetics,
ancestry and import into the playroom remain separate work.

#### Stored LNZ variation seed

`inspectPetState` in [pet-save.js](web/pet-save.js) now exposes
`lnzVariationSeed` from file bytes **895 through 898**. Whole-file appearance,
behavior, and association inspection retain the same field through their
existing state-prefix reader. Header-only inspection neither reads nor returns
it. The inspector displays **Stored LNZ variation seed**, without using it to
regenerate definitions, alter previews, or send seeded API requests.

The mapping is backed by the supplied executable, not inferred from plausible
numbers in sample files:

- Getter `0x46dea0` reads the loaded LinezCache at owner `+0x8b0` and returns
  its seed at cache `+0x104` unchanged.
- At `0x57ea52..0x57ea63` and `0x57f00a..0x57f01b`, the game obtains pet info
  from the sprite's `+0x4b64`, calls that getter on the primary model at info
  `+0x1414`, and stores the returned value at info **`+0x4c`**.
- The enclosing writer at `0x4db450` passes the same info base to
  `PetzInfoPOD::StreamOut`, then writes the model at `+0x1414`. Its packed
  scalar writer and reader (`0x4dc29b..0x4dc34d` and
  `0x4dc3be..0x4dc470`) transfer the same 18 fields: two single bytes and
  sixteen four-byte values. The `+0x4c` seed is last, after 62 scalar bytes.
  Thus its file offset is `816 + 17 + 62 = 895`, immediately before the
  2,400-byte opaque block. Tests pin every scalar transfer and its width.

This is **recorded source-selection provenance, not a complete appearance
recipe**. Resolved embedded LNZ remains authoritative for saved-pet previews;
mixed ancestry, later appearance changes, external inheritance, and other
random consumers are not recoverable from this one field.

Zero is retained as zero, and high-bit values remain unsigned. In the native
loading wrapper at `0x47060a..0x470637`, a *requested* zero seed instead draws
exactly one unshifted CRT sample and uses `max(1, sample)`; any nonzero 32-bit
pattern bypasses that draw. The inspector does not execute that policy.
Likewise, the explicit parser/HTTP API evaluates a supplied seed literally,
including zero; it is not the entire native loading wrapper.

The separate `srand` field at object `+0x1ec70` in `0x488f50` belongs to the
RTTI-identified **XSex** class (vtable `0x5aa99c`, slot `+0x94`), not this
LinezCache/PetzInfo field. Its saved-format mapping remains unverified.

Generated tests cover zero, unsigned boundaries, neighboring-byte isolation,
byte-view offsets, checksum status, tampering, and unchanged embedded LNZ.
The immutable private Chip/Jester copies contain **4361 / 29423**, matching an
independent Python little-endian read. Browser checks cover prefix/whole-file
display, header-only opt-out, exact copy/undo operations, no seeded API requests,
no uploads, and unchanged original-file hashes. Prefix-only values remain
**payload-checksum unverified**; whole-file inspection checks the seed bytes
under the existing delimiter-framed checksum.

### Individual LNZ and payload checksum

Enable **Inspect individual LNZ and payload checksum** to read the entire
local file, including the saved brain values regardless of the prefix checkbox.
Header-only remains the default. The 16 MiB limit is an inspector memory budget,
not a claimed native file-format limit; oversized inputs fail before reading.
Errors never silently downgrade to prefix/header success.

The native payload checksum is the unsigned-byte sum modulo 65536 from
offset 816 **up to, but not including,** the 15-byte `PFMAGICPETZIII` + NUL
picture marker. Neither that marker nor the following picture data is covered.
The inspector requires exactly one such marker in the file after the header,
rejecting missing or ambiguous matches, including marker-like data in an opaque
field or picture. It does not select the first/last match or hunt for a matching
checksum. This is **delimiter-framed checksum verification**, not proof of the
remaining payload's structure, completeness, authenticity or picture validity.
A missing/truncated picture may still have a matching payload checksum.

Adult and juvenile LNZ are reached structurally, not by scanning for a second
lowercase marker:

| Starting offset | Serialization |
| --- | --- |
| 3335 | Four undecoded bytes following the brains |
| 3339 | Six packed saved-color fields, not yet interpreted |
| 3345 | Signed count 512, then 512 one-byte entries |
| 3861 | Signed count 15, then 15 four-byte entries |
| 3925 | Signed count 512, then 512 four-byte entries |
| 5977 | Four undecoded bytes |
| 5981 | 17-byte lowercase state marker |
| 5998 | Adult NUL-terminated LNZ, then sentinel `aa cc bb 03` |
| Variable | Juvenile NUL-terminated LNZ, then the same four-byte sentinel |
| Variable | Four bytes, 3,528 opaque bytes, then a signed appearance-record count |
| Variable | Each record: two-byte ID, signed byte length, string bytes without a terminator |
| Variable | Required 17-byte lowercase marker closing the appearance block |

The reader supports the exact saved-color counts written by this executable.
Negative/excessive record counts, invalid string lengths, missing terminators,
bad sentinels and reads crossing the checksum boundary fail explicitly. Empty
LNZ definitions stay empty; no stock-breed fallback is substituted. Both
definitions are displayed as literal Windows-1252 text with original line
endings; texture paths are never fetched. Additional appearance records and
color arrays are framed but not interpreted. Subsequent payload bytes remain
undecoded even though they participate in the checksum.

Native evidence:

- `PetSavedColorInfo::StreamOut`, `0x457b90..0x457c7e`, writes the three
  counts and arrays; `PetzInfoPOD::StreamOut`, `0x4dc377..0x4dc394`,
  places it after the brains. `PetzInfo::StreamOut`, `0x4db469..0x4db496`,
  adds the final scalar and frames `LnzInfo`.
- `0x46f4d0..0x46f578` writes each NUL-terminated LNZ plus the constant
  at `0x5aa498`. `LnzInfo::StreamOut`, `0x4c7580..0x4c7634`, writes the
  pair, fixed binary block and variable records. `0x491320..0x49135b`
  writes each record's length and string bytes.
- `SaveAPet`, `0x4d8bd3..0x4d8c06`, sums the serialized pet payload.
  `0x4d8d79..0x4d8dbc` writes the header and pet, then the uppercase marker,
  then the separately serialized picture.

Read-only samples: Chip's adult/juvenile definitions contain 6,229/6,230 bytes,
with payload checksum 58606 and picture marker at 26607. Jester's contain
6,812/6,819 bytes, with checksum 287 and marker at 28861. Both sampled files
have 30,988 trailing picture bytes; these figures are observations, not format
constants. Generated tests additionally cover checksum mutations and wrap,
every truncation before the complete picture marker, ambiguous framing,
both LNZ sentinels, empty definitions, variable records, byte-view offsets,
input immutability, exact resource-limit boundaries and older-mode isolation.

### Animated individual appearance preview

After successful whole-file inspection, **Preview: send LNZ to this server**
renders the individual's adult/juvenile definitions with the existing anatomy
and animated-coat pipeline. This is a separate canvas, not a replacement for the
current playroom pet and not original-save import. The inspector still makes
no requests while merely reading/selecting a save.

On explicit preview, the browser resolves the header's breed name and species
against the installed catalog, requiring a unique match. It sends only
`{adult, juvenile, animation}` to `POST /api/individual-preview/<breed-id>`.
The original-copy script player instead sends `{adult, juvenile, frameIds}`
to the same endpoint (exactly one selection form, at most 256 frame IDs).
The complete `.pet`, filename, header, picture and saved brain values are not
sent. The definitions themselves can contain pet-specific information.
All requests go to the same server serving this application, not a third-party
service. No pet definition/model or generated preview PNG is persisted or
added to the breed texture cache/manifest. Response caching is disabled.
Failed requests log a generic failure rather than the submitted LNZ content.

Installed resources provide the species animation, palette and matching bitmap
resources; they **do not replace the saved anatomy or coat assignments**.
The shared model/texture helpers retain existing stock-breed behavior. Complete
saved juvenile Ballz Info supplies its own size offsets, unlike stock juvenile
definitions that inherit those rows. Native age and fatness initially come from
the inspected save and are applied locally. Changing those two controls rebuilds
the preview without resending the definitions. Frame scrubbing, 15-fps play-once,
pause and a flat-color comparison are available.

**Preview native eyelids and iris materials** is off by default. Enabling it
adds the native eye pass with a local expression selector: normal, wide, closed,
sad, mean, pleased and tired. Each preset starts from zero closure/slant rather
than inheriting the preceding preview expression. These are explicit preview
choices, not recovered saved emotions, automatic blinking or live gaze tracking.
Toggling eyes or changing expression rebuilds locally without additional
requests, reusing the page's native fuzz lookups. Clearing or replacing the
inspection resets the eye controls; switching eyes off restores the ordinary
preview. The camera-driven playroom is unchanged.

**Preview native draw order (reset-once; requires native eyes)** is also off by
default and becomes available when native eyes are enabled. It prepares the
existing static-group order timeline after individual geometry/age/fatness,
starting from frame zero. Scrubbing, texture toggles and play-once replay that
same timeline rather than feeding display history into the sort. Eye materials,
connecting lines and parent paint follow the native ordered pass. Changes rebuild
locally using already loaded assets. Turning eyes off also turns order off;
clearing or replacing the inspection resets both controls.

This is not live group/reset scheduling.

**Preview native depth shading (contrast 0 probe)** is independently opt-in.
It works with or without native eyes/order and prepares materials after geometry
and any selected ordering pass. Contrast zero is an explicit probe, not a value
inferred from the save. Shading, age/fatness and expression changes remap coat
colors locally without resending definitions or requesting more textures.
Turning shading off restores the unshaded pixels exactly; clearing or replacing
the inspection resets it. Live contrast/state scheduling is not implemented.

The existing individual response retains its PNGs and includes one indexed
`source` on the first texture row for each used saved Texture List index.
Each source carries width/height (at most 256 each), base64 row-major byte
`indices`, and base64 `remaps`: 140 consecutive 256-byte mappings for target
colors 10 through 149. The server generates these with the existing verified
native remapper, including saved per-texture modes, rather than duplicating that
algorithm in JavaScript or trying to reverse RGB PNGs. The browser applies the
selected mapping through the model's breed palette. Sources and regenerated
images remain transient; the request body and no-store contract are unchanged.
Required material requests still obey the 64-source limit. Malformed sources,
dimension mismatches and missing required remaps fail explicitly.

The shared `individualRenderer` helper accepts an optional sixth argument
`{eyelids, gaze, eyeBallStates, depthOrder, shading, textureSources}` after its optional trace argument.
`depthOrder` defaults to `false` and must be boolean; enabling it requires an
eye pass (explicit settings or BallState playback) and no unapplied motion/glue.
`shading` also defaults to `false` and must be boolean. Pass the `textureSources`
map returned alongside `base` and `pixels` by the individual loader when enabling
it. Shading constructs its own pixel map without mutating the caller's sources.
These options
follow the shared native renderer's validation, including mutually exclusive
explicit eye settings and BallState playback, and the neutral-camera restriction.
Geometry transforms and eye sizing must already be reflected in the model;
eye playback does not apply them again.

The preview enables the reconstructed extension, head/ear/feet, rotated Move,
Project Ball, added-ball, native sizing and partial-age stages. Adult structural
inventory, styling, coats and whiskers remain in use while supported numerical
anatomy fields blend toward the juvenile definition. Native ball/line surfaces,
fuzz, outlines and parent-clipped paintballs are enabled by default. This is
still incomplete: live dynamic leg and actor/head adjustments, clothing and
genetics are not reproduced here. Canvas parameters are not a growth/needs
simulation. Neither age/fatness edits, eye presets nor playback change either
original or browser saves.

Isolated Edge checks exercise every eye preset, play/scrub, texture toggles,
age/fatness rebuilds, invalid-input recovery, exact opt-out pixels, control reset
and mobile layout. They verify that local changes send no additional definitions
and leave browser saves unchanged, alongside the existing playroom regressions.
Native order is compared against direct preparation/rendering across every
Jester animation-1 frame in textured and flat modes, including nonsequential
replay and same-page rebuilds. Chip also exercises the combined eye/order UI.
The combined shaded pass matches direct native preparation across the same
17 frames and exercises 33 additional local remaps. Tests compare indexed
reconstruction to the original server PNGs, all 140 color mappings to the
Python remapper, and every byte index to browser RGB output. Jester/Chip UI
checks include combined shading, malformed-source rejection and missing-remap
recovery without additional submissions.
These checks validate integration, not original-game screenshot parity.

Supported preview input is deliberately bounded: JSON bodies up to 1 MiB,
each nonempty Windows-1252 definition up to 262,144 characters without NUL,
at most 512 balls, complete matching species definitions, and no unresolved
variation blocks or external definition inheritance. Existing renderer frame
and texture bounds also apply. Empty definitions remain inspectable but cannot
be rendered by substituting a stock breed. Missing or ambiguous resources fail
explicitly; the checksum/text report remains usable for diagnosis.

Saved texture rows contain four fields. `Linez::ParseTexture` at
`0x46dfc0`, specifically `0x46e035..0x46e046`, initializes the two optional
fields to 256/256 before parsing them at `0x46e117..0x46e163`. Thus explicit
saved `256 256` is equivalent to omitted fields in the supported stock rows.
Only these native defaults are currently accepted. They are **not the source
bitmap dimensions**: Chip's HAIR3 and Jester's HAIR10 are 128x64, while CALI5
is 128x128. The preview reuses the existing tiling/remapping pipeline with
those real source sizes, rather than resizing them to match the saved fields.

Changing files/modes, clearing inspection or changing animation cancels pending
browser work and clears the previous canvas. Stale responses cannot restore a
different pet. Cancellation does not promise to interrupt work already running
on the server, but that work is transient and has no save/write side effects.

Verification includes isolated model/texture/HTTP regressions, preservation of
stock models, transient PNG output, malformed-request bounds and explicit
failure handling. Real Chip and Jester previews were exercised at all 101 ages
and fatness 0/50/100 (606 configurations). Every frame of their selected native
animation 1 was visibly rendered: 27 distinct Chip frames and 17 distinct
Jester frames. Browser checks cover play-once, local parameter changes without
new requests, invalid-age recovery, missing-coat failure/retry, clearing during
pending image decode, no storage access and a 390px layout.

### Saved behavior-trait snapshot

The separate **Inspect saved behavior-trait snapshot** option on `/pets`
reads all 22 saved behavior records and 41 raw sprite-attitude records,
alongside the existing whole-file LNZ,
brain and checksum inspection. It does not change default header-only mode,
the original-copy workflow, browser storage or gameplay.

Native `DataValue::StreamOut` writes 23 bytes per record: base, additional raw
allele fields/flags, modifier and period. It does **not** save the runtime
timestamp. The inspector preserves every saved field and displays the signed
base-plus-modifier sum without inventing a timestamp or running decay.
These are saved attitude values, not regenerated chromosomes or live needs.

This is explicitly delimiter-framed inspection of the supported 41-sprite/
22-behavior-record layout. Intervening state remains opaque. Missing or
ambiguous markers, unsupported counts and truncated records fail rather than
producing guessed/default traits. See the
[native layout, framing limits and evidence](docs/behavior-traits.md#saved-behavior-snapshots).

All 44 behavior records from the supplied Chip/Jester snapshots matched their
source bytes. The 42 save-parser and nine original-copy unit groups passed;
Edge checks cover mode isolation, error recovery, clearing a pending read,
mobile layout, unchanged source files and no save-data uploads or storage writes.

### Saved association memory

The separate association inspection option on `/pets` decodes the original
save's sprite keys, goal keys, values, timestamps and raw affinity records.
Both supplied pets' matrices now parse exactly to the family boundary:
178 bytes for Chip and 1,163 bytes for Jester.

The read-only lookup accepts a stored goal code and optional saved target.
It preserves the native untargeted signed average/latest timestamp and the
targeted first-shared-link result with timestamp zero. This is an association
bias, **not a complete personality attitude or final goal weight**. It does not
change live AI, rendering, original files or browser storage.

See [native layout, lookup rules and limitations](docs/behavior-traits.md#saved-association-memory).
Validation passes 186 script groups, 46 save-parser groups and nine original-copy
groups. Edge independently compares both full matrices and 310 lookup cases,
and checks errors, mode isolation, cancellation and visible mobile layout.

The separate **Sprite preference / tug comparison probe** now implements the
native sprite-axis readback: first matching GUID/class row, duplicate-preserving
signed average and timestamp maximum. It handles explicit null/empty/pet/object
targets, constructs the 41-entry object descriptor from 37 assumed adjectives,
and uses overlap-dependent weights before clamping baseline plus association.
The final tug comparison is `min(100, preference + 1)`, not a goal-selection
probability.

Object projections require explicit clock/stamp assumptions because saved
runtime stamps do not exist. Native modifier updates run in order on clones;
raw saved records, association values and browser storage remain unchanged.
This preference probe does not enable automatic tug behavior.
See [the native evidence, browser API and inspector workflow](docs/sprites.md#browser-implementation-and-read-only-preference-probe).
The synthetic check needs no installed pet saves:

```powershell
python -m tests.check_sprite_preference_browser --url http://127.0.0.1:8000
```

The **Native tug-goal filter probe** on `/scripts` now implements the complete
candidate filter with explicitly supplied world observations: common policy
and age gates, nearby-pet and cursor branches, direct chance draw, ordered
toy-search requests, adult/relationship checks, learned preference matching
and signed score composition. The default cursor snapshot returns 534;
the neutral nearby-pet example returns 85. Both write priority 98 only after
passing all gates. The trace preserves found targets and intermediate
descriptor updates even when later gates reject the candidate.

The optional `useNativeWillingness` mode also implements `AmIOKToDoStuff`,
`IFeelOKAbout` and `IFeelFinickyAbout`: ordered biorhythm reads, independent
chance checks, relationship/emotion thresholds, cursor fallthrough and
food/target-predicate precedence. Its explicit `randomSequence` is shared
with the filter's direct draw; exhausted input is an error. The trace reports
primitive reads, chance results and consumed raw samples. Default and older
snapshots keep using supplied willingness booleans.

The additional `useRelationshipMemory` mode replaces supplied relationship
fields with native familiarity, raw preference and active affinity lookup.
It preserves repeated shell checks and projects conditional event-22 requests
using Confidence and the shared random stream, without dispatching them.
Actor and partner memories stay separate; relationship reads and later tug
scoring share cloned descriptor updates. Explicit pet projections on `/pets`
also display the active saved affinity pair and missing-GUID defaults.

The additional `useNativeFoodAcceptance` mode implements the complete food
requirement: category preferences/restrictions, source-updating descriptor
assignment, local need thresholds, deterministic lowest-set-bit policies,
and placement checks against every returned rectangle. It consumes no direct
randomness and explicitly rejects the native zero-mask nontermination case.
Food, relationship reads and later scoring share cloned descriptor changes;
local copies remain separate.

The additional `useNativeFoodScene` mode derives placement candidates from
an ordered host snapshot using native deletion and adjective tests, then
resolves raw geometry through shelf availability, membership, minimization
and case/fallback rules. It preserves flat traversal, duplicate entries,
pointer re-reads, distinct null behavior and signed rectangle arithmetic.
The trace shows scene screening and spatial queries; supplied-placement
mode remains available.

The additional `useNativeToySearch` mode replaces supplied tug toy-finder
outcomes with native area/pet-host gathering, optional open-shelf expansion,
familiarity/rooted pruning, adjective matching and `(rand() >> 2) % count`
selection. It preserves duplicates, native order and the 35-then-29 retry,
sharing the willingness random stream. Empty initial lists skip the shelf
coin flip; even a single final candidate consumes a selection draw. This is
not nearest-toy selection. Native willingness is required; food modes are
independent and retain their existing defaults.

The independent `useNativeWorldContext` mode reconstructs cursor/pet-holder
discovery, ordinary and strong-container helpers, alignment-goal involvement,
the actor's ten-slot involvement scan and target-specific biorhythm age reads.
It preserves pet-holder exemptions, repeated host/cursor queries, differing
goal-slot sentinel rules and native error paths. All six native probe modes
can run together without adding world-context random draws.

The separate **Native favorite-toy finder probe** on `/scripts` now acquires
favorites from saved-key order and the global sprite registry, ranks raw
personality attitudes, and checks the winning pointer against recursive toy
availability. It preserves first-instance resolution, stable ties, extra
favorite exclusions and the native 25-percent branch. An unavailable winner
does not promote the runner-up. The generic finder can instead fall back to
its ordinary collection and random choice. Tug searches still disable
favorites, exactly as their native caller does.

This is a read-only research projection, not automatic goal scheduling or
tug-plan playback. Host membership, raw geometry, cast identities, primitive
value readers and global sprite registry acquisition remain external;
the JSON UI labels its values as synthetic.
See [complete native gates, formulas, API and boundaries](docs/sprites.md#complete-tug-candidate-filter).
See also [native willingness decisions and shared RNG](docs/sprites.md#native-willingness-gates-and-shared-random-stream).
See [relationship memory, affinity and event-request projection](docs/sprites.md#relationship-memory-familiarity-affinity-and-event-requests).
See [food acceptance, assignment semantics and placement policy](docs/sprites.md#native-food-acceptance-and-placement-policy).
See [native scene matching and shelf coordinates](docs/sprites.md#native-food-scene-matching-and-shelf-coordinates).
See [native toy gathering, filtering and selection](docs/sprites.md#native-toy-gathering-and-selection).
See [native holder, container and goal-context gates](docs/sprites.md#native-tug-world-context).
See [favorite ranking and recursive availability](docs/sprites.md#native-favorite-toy-acquisition).

The separate **Native tug goal and plan execution probe** now traces holder-based
goal handoff, signed phase/counter progression, synchronous jumps, user/pet tug
branches, exact retry thresholds and reward-before-success ordering. Its explicit
operations and supplied statuses do not execute animation, movement,
ownership cleanup or the broader `UpdateGoals` scheduler. Native context and affinity
readers are reused; callbacks, random consumption and projected state remain inspectable.
The default sequence reaches whole-goal status 5 without changing the filter defaults.
See [execution API, native evidence and boundaries](docs/sprites.md#native-tug-goal-and-plan-execution).

Optional `useNativeRewardLearning` now projects the reversed chance95 gate,
active/temporary/control-sprite reinforcement and sparse association updates into
cloned memory. It shares execution RNG, samples explicit epoch seconds per update,
preserves duplicate increments and saturation, and returns learned preference
readback. Raw instance IDs used for self-filtering remain distinct from matrix
class IDs. A regression verifies that this memory changes the existing favorite
finder's winner. The default execution mode still only requests reward.
See [native reward learning and preference feedback](docs/sprites.md#native-tug-reward-learning-and-preference-feedback).

Optional `useNativeAcquisitionPlans` completes the pickup (64) and swat (96)
handoffs, including docking, pouncing, held-target patience, consumption, ledges,
shelf geometry and exact random-duration/deadline rules. Two loadable templates
demonstrate reward and whole-goal restart without inventing movement or attachment.
Their rewards can use the same cloned-memory learning mode.
See [native acquisition plans and evidence](docs/sprites.md#native-pickup-and-swat-acquisition-plans).

Optional `useNativeActionSetup` now projects ten native reset/action-entry
primitives: locomotion, docking, pickup, ledge leaning, pounce and swat.
It preserves scalar write order and logical reference changes, with per-step
snapshots and two additional UI templates. Downstream stack/state execution,
movement, attachment and scheduler behavior remain explicit external requests.
See [native action setup and reference boundaries](docs/sprites.md#native-action-setup-and-logical-references).

Optional `useNativeActionRuntime` builds on action setup with native pet/base
state changes, selective pet/script stack resets, distance/speed readers,
locomotion-reached checks and toy-to-mouth geometry. It exposes state histories,
stack snapshots and remaining downstream requests without simulating playback.
Raw geometry now determines the user-tug mouth threshold instead of the supplied
final-distance observation.
See [native runtime bodies and remaining boundaries](docs/sprites.md#native-state-stack-and-execution-readers).

Optional `useNativeStackMachinery` now adds native RAND decoding, encoded-operand
skipping, stack compression/queue insertion and Fudger reset/alignment setup.
It requires the runtime option. Two further UI templates use the original command
descriptors and explicit synthetic backing storage; word/cursor/Fudger changes
are inspectable independently at each operation. RAND shares the locomotion and
reward stream. Queue playback and alignment stepping remain external.
See [native stack machinery and Fudger setup](docs/sprites.md#native-stack-machinery-and-fudger-setup).

Optional `useNativePlayback` adds explicit supported command-core steps,
full stack save/restore, eleven Fudger controls and raw Fudger stepping through
the native sprite-wide pass. The pickup/swat presets yield frames 8 and 9,
restore the saved queue, and advance alignment through 96, 72, 48, 24, 0.
This is not full `PopScript`: its prefix/suffix, rendering, geometry/reference
callbacks and unsupported command branches remain explicit boundaries.
See [playback primitives and Fudger ticks](docs/sprites.md#native-playback-primitives-and-fudger-ticks).

Optional `useNativeFrameLifecycle` builds on playback with native reference-state
copying, requested-controller selection, nested stack return, swing/light/hold
updates and supported primary frame sequencing. Two additional pickup/swat
presets run four frames and then light/hold updates, reporting return masks,
counters, queue changes and rectangle arithmetic. Transformed poses and selected
frame/target metadata remain supplied observations; secondary interpretation,
rendering and contact physics are not implemented by this probe.
See [native frame lifecycle](docs/sprites.md#native-frame-lifecycle).

Optional `useNativeLayeredPlayback` adds two mutable secondary queues in the
pickup/swat presets, primary controller commands, shared sound/loop decoding
and deferred alignment/throw requests. Controllers reach heading 44; secondary
frames advance independently and finish without changing the primary return
masks. Audio output, secondary resource restarts and positional prediction
remain explicit boundaries rather than simulated successes.
See [native layered command playback](docs/sprites.md#native-layered-command-playback).

Optional `useNativeActionScheduling` adds native primary blocks and callback
dispatch, secondary action installation/restarts and stack cursor helpers.
The pickup/swat scheduling presets run nested conditional/repeating blocks and
two independently restarting layers against explicit script-resource words.
All menus/dialogs remain subject to the contained-game-UI requirement above;
these research controls are not an implementation of the original game menus.
See [native action scheduling](docs/sprites.md#native-action-scheduling).

Optional `useNativePrimaryActions` adds stored primary script loading, native
automatic transitions, nested call/store/recall and action-entry state.
Pickup/swat presets now combine two primary variants, a remembered child
variant, independently restarting layers and a queued transition to a new
neutral state. Native warnings are reported in the trace and UI status.
See [native primary actions and transitions](docs/sprites.md#native-primary-actions-and-transitions).

Optional `useNativeGazeDialog` requires primary actions and connects native
look commands to body/head/eye controllers, focus bounds and serializable
intrusive references. Pickup/swat presets also exercise real peer dialog
handoff and captured-frame blending, with shared RNG and same-frame user-gaze
correction. Cartesian poses, sprite selectors and allocated peer stacks remain
explicit observations; this is not yet live scene rendering or bit-for-bit
x87 floating-point emulation.
See [native gaze and dialog coordination](docs/sprites.md#native-gaze-and-dialog-coordination).

Optional `useNativeSpatialPlayback` requires gaze/dialog and adds native sprite
and suitable-peer selection, swing references, motion scaling, direct blend
yields and computed raw-frame offsets. Its pickup/swat presets use actual
linked-reference and raw-frame acquisition/release bookkeeping rather than
the earlier canned selector and offset results. Both presets fit the input
budget and finish with no outstanding temporary references, candidate arrays
or frame leases. Raw decoded frames and ordered scene candidates remain
explicit observations, not resource decompression or a complete scene engine.
See [native spatial playback](docs/sprites.md#native-spatial-playback).

Optional `useNativeSoundPlayback` requires layered playback and connects stack
sound requests to native gates, sound-name lookup, effect conversion, cache
matching, handle validation and explicit native diagnostics. Combined
pickup/swat presets exercise a warm hit, an observed cold load and a subsequent
cache hit. This inspection mode does not emit audio or emulate DirectSound
allocation. See [native sound playback](docs/sprites.md#native-sound-playback).

Optional `useNativeResourceLifecycle` requires primary actions and connects
action completion to native downloaded-script residency, action-table
restoration and frame-data destruction. Combined pickup/swat presets now
release downloaded cached frames and memory, unlink their actual shared
frame-data node and repair frame references. Geometry and raw-frame lookup
observe the same live registry. Original resources remain resident; low-level
allocation and virtual memory/cache destruction remain explicit observations.
See [native action and resource lifecycle](docs/sprites.md#native-action-and-resource-lifecycle).

Optional `useNativeRawFrameCache` requires resource lifecycle and connects raw
frame acquisition/release to the shared live registry. It projects warm cache
locks, cold group loading and header validation, cache-group maintenance and
ordered unlocks. Queue sequence flags, geometry heading loads and spatial
offsets use the same cache instead of independent raw-frame observations.
File data, raw-data modification and low-level memory operations remain
explicit backend observations.
See [native raw-frame cache lifecycle](docs/sprites.md#native-raw-frame-cache-lifecycle).

Optional `useNativeRawFrameModification` requires the raw-frame cache. Packed
BDT data is decoded lazily after native header validation; Move/Project mutate
the cached points in place, and cat/dog alignment kernels compute headings
from those points. All six species anatomy stages now have live native
implementations: body, legs, face, head, ears and feet. Dispatch retains native
stage ordering and live parameter reads. Combined cat-pickup/dog-swat anatomy
presets process eight 67-ball frames, retain the same frame IDs/completion
masks, sound handles and RNG, and fit the 65,536-character inspector budget.
Coordinate-by-coordinate checks cover 38 installed cat/dog frames against the
independent preview implementation. Cartesian pose generation, rendering
and physics remain separate work.
See [native raw-frame modification and packed data](docs/sprites.md#native-raw-frame-modification-and-packed-data).
See [native raw-frame species anatomy](docs/sprites.md#native-raw-frame-species-anatomy).

Optional `useNativeBaseBallSizes` adds packed BHD directory observations and
native `FirstTimeBallMods`. File size words remain unsigned in the decoded
metadata but are sign-extended into live 32-bit base sizes before native
head/feet percentage-plus-balance adjustments. Packed BDT frames also expose
ordered size-change records. The cat/dog size presets exercise initialization,
cold/warm acquisition and offsets within the inspector budget. This is not
the native BHD file loader; per-frame application is a separate opt-in below.
See [native base sizes and packed frame directories](docs/sprites.md#native-base-sizes-and-packed-frame-directories).

Optional `useNativeFrameSizing` requires base-size ingestion and connects native
fatness offsets, the Cartesian initial scaling/rotation/radius pass, and dynamic
size changes, eye offsets, added-ball references and radius clamping. Fresh
output coordinates remain separate from cached raw data. Contained cat/dog
presets cover warm reuse, changed fatness and inactive added points; original
data checks compare every radius over 38 frames at five fatness levels.
Earlier Cartesian composition, live pose assembly, rendering and physics
remain separate work.
See [native live frame sizing](docs/sprites.md#native-live-frame-sizing).

Optional `useNativeFramePose` requires frame sizing and supplies native
added-record composition, added projections, head rotation and automatic
tilt before initial sizing. Chained attachments inherit position, rotation
and the packed trailing byte; warm evaluations rebuild from unmodified raw
geometry. Native cat/dog dynamic leg extensions run before this composition.
The adapter explicitly initializes scratch storage.
See [native added and head pose composition](docs/sprites.md#native-added-and-head-pose-composition).

Optional `useNativeCartesianPose` adds native difference/blend composition,
four-slot cache lookup/replacement, and signed-short/full-i32 bounds publication.
Contained cat/dog presets demonstrate a warm hit, four distinct states,
eviction and recomputation, with balanced raw-frame leases and unchanged raw
records. They use explicit 77-DWORD states and fixed fatness; retained-object
contents and native allocations are still host boundaries. This is an
integrated inspector pipeline, **not yet the autonomous playroom renderer**.
See [native Cartesian cache and composition](docs/sprites.md#native-cartesian-cache-and-composition).

Optional `useNativeCartesianLifecycle` replaces those retained-copy observations
with native reference-vector growth/copy/destruction and intrusive reference
linking. Native geometry-buffer resizing and radius-prefix clearing preserve
packed records and allocation lifetimes. New contained cat/dog presets also
exercise explicit native cache invalidation, cold recomputation and warm reuse.
Resource-address resolution and heap storage use bounded browser adapters;
automatic mutation scheduling and live playroom rendering remain separate.
See [native Cartesian retained lifecycle](docs/sprites.md#native-cartesian-retained-lifecycle).

Optional `useNativeBallzInitialization` adds real `BallFrameEx` construction,
added-ball initialization from definitions, forced initial fatness handling,
and clothing-change rebuild ordering. Its contained presets overwrite stale
added geometry and preserve native untouched buffer regions. Texture reloads
are still explicit observations, not the complete native clothing system.

The live renderer now uses the verified native **body, legs, face, head, ears
and feet** kernels through a shared, owned XYZ-frame host. These are actual
rendering-path connections, not inspector-only presets. Head metadata carries
original body-area categories; older models without that metadata retain the
legacy head path, while malformed present metadata fails explicitly. Original
cat/dog geometry and draw commands remain equivalent in regression comparisons.

Optional `useNativeActorCache` now connects `XBallz::SetupBallzCache` to the
contained Cartesian presets: four 512-record frame buffers and 954 bytes of
live, byte-backed raw scratch. Native XMemory construction, allocation and
locking run over bounded browser handles/storage. Visible geometry remains
equivalent to the earlier initialization presets.

A reusable original BHD/BDT resource host now performs native cached frame
acquisition/release for unmodified cat/dog resources, with cross-group
composition verified directly into the allocated scratch bytes. Unsupported
owner aliases and toy mappings are rejected rather than invented. Connecting
the complete Cartesian actor state to rendering remains separate work.
See [native actor cache ownership](docs/sprites.md#native-actor-cache-ownership-and-original-raw-resources).

Original individual loading now requests a packed resource response and restores
raw geometry through the native BHD/BDT cache. This feeds the actual playroom,
action playback and pet preview, not only inspector presets. Renderers retain
their source-cache owner, and breed modifications still run exactly once.
The packed response omits duplicate decoded raw arrays; it needs no additional
resource requests. Legacy API requests retain their existing response format.
See [live individual resource rendering](docs/sprites.md#live-individual-resource-rendering).

**Intentional audio improvement:** browser playback now routes through separate
`music`, `ambience`, `petVoices` and `effects` volume/mute channels. Defaults
preserve the previous volume. Channel settings do not alter native sound
selection, FX, cache keys or timing. Routing is implemented now; the channel
menu is deferred until the main game UI and must remain inside the game
container. See [sound channel routing](docs/sprites.md#sound-channel-routing-intentional-improvement).

Live sizing now uses the verified fatness, initial-size and dynamic-size kernels.
Loaded individuals also use native added-ball pose composition with actual original
record trailer bytes retained outside model JSON; legacy callers without that
metadata keep their existing path, while malformed present metadata fails.

Source-owned individuals now draw through the native four-slot cache,
using original resource frame IDs, verified BallState construction and actual
omission flags. This caches **immutable prepared geometry**, not full native actor
evaluation. Each draw consumes borrowed coordinates/radii synchronously without
changing the stored timeline. Traced playback also caches this unprojected
geometry: yaw, glue placement and the preview camera apply afterward. Conflicting
unprojected geometry under one resource frame ID still fails explicitly.
See [live state and prepared-geometry caching](docs/sprites.md#live-state-and-prepared-geometry-caching).

Stock cat/dog Move and the two Project Ball passes now use the verified mutable
kernels in live preparation. Head and coordinate transforms have independently
tested point-only bridges around the existing verified math, preserving inactive
placeholders and legacy non-stock behavior.

Renderers now support explicit disposal. Preview rebuilds, action completion,
replacement and failed parallel scene loads release abandoned browser cache
storage while preserving a running action's previous animation. Cache disposal
now executes verified frame, retained-reference and XMemory destruction over
bounded browser allocations, leaving shared raw resources intact. This is scoped
cache teardown, not the complete XBallz destructor or Windows heap emulation. Whole-animation
caches also support more than 256 frames; the explicit-selection cap is unchanged.
BallState copy construction is now verified alongside construction and clearing.
See [live transforms and renderer lifetime](docs/sprites.md#live-transforms-and-renderer-lifetime).
See [native owned-cache teardown](docs/sprites.md#native-owned-cache-teardown)
for allocation ownership, exact cleanup and failure boundaries.

Raw actor-state initialization now implements the verified `BallState::Clear`,
`ScriptSprite::InitBallStates` and `InvalidateBallState` paths without converting
retained objects into invented pointer tokens. Existing stack playback and fudger
updates already produce next-state fields. The opt-in live execution bridge now
connects current/next fields to Cartesian acquisition in the research probe,
including packed bytes, registered retained ownership and bounds publication.
The cat/dog **Load live execution geometry** samples exercise five cache requests
with three cold computations, native invalidation and reference advance.
This does not yet replace the main playroom actor bootstrap or autonomous
scheduling. Native reference-capacity growth at `42e0b0` is now implemented;
the bounded browser host retains its 1,024-record allocation budget.

Pet adoption/import replacement now uses a shared confirmation inside the game
instead of browser `confirm()`. It traps/restores focus, supports Escape/cancel,
makes the background inert and freezes gameplay during the decision. Async
replacement exclusion and existing failure rollback remain intact. Focused
desktop/mobile confirmation checks, the full original UI, all eight native audio
groups and pause/speed/physics checks pass. The subsequent accessible-carry
milestone fixes the 320px whole-page overflow by wrapping the header instead of
hiding overflow or scaling the page.

The focused confirmation check is available with
`.venv\Scripts\python.exe -m tests.check_original_browser --root http://127.0.0.1:8000 --confirmation-only`.
Audio page-restoration checks now explicitly simulate persisted BFCache events:
a non-persisted `pagehide` correctly disposes the renderer and cannot be followed
by continued use of that same unloaded page.

The preceding live-execution milestone passed **3320 script groups**, including **16 new
live-state groups**, **38 frame-reference groups** and **27 saved-pet rendering
groups**. Desktop/mobile lab presets verify exact live bounds and missing-word
rejection; original UI/audio and 320/375/1280px carry/timing checks pass.
The preceding raw-state milestone passed the original-PE lifecycle
export/hash/instruction test. The preceding native/static baseline passed **9 checks**,
with **10 original-copy loader groups**. The preceding complete asset/server
baseline passed **246 tests**. Full saved
cat/dog playroom and preview checks pass, along with desktop/mobile
pause/1x/2x/3x, physics, input and visibility regressions. Earlier milestones also
verified initialization, retained lifecycle, Cartesian composition, legacy sizing and the full filter,
finder, execution, resource-lifecycle, raw-cache and anatomy browser suites,
76 save-parser groups and all 53 HTTP tests. The local server accepts a 128-connection
listen backlog so cold ES-module loading does not overflow the former backlog of five:

```powershell
python -m tests.check_tug_goal_browser --url http://127.0.0.1:8000
```

The additional, default-off **Also project native personality attitude** option
now reconstructs `Personality::GetAttitudeTowardsGoal` after goal/target
resolution. In this specific native getter, the comparison descriptor is
constructed entirely with don't-care values, so similarity contributes 50.
The projection adds the stored association with signed 32-bit wrapping, then
clamps to 0..100. It preserves the association timestamp and matched indices.
It does not run trait decay or invent trait weights.

Another 310 independent Edge comparisons verify these attitude results;
synthetic changed-trait snapshots confirm the getter's trait-independent path.
This is not final goal-request weighting or live target selection. See the
[constructor trace, arithmetic boundaries and remaining scope](docs/behavior-traits.md#projected-personality-goal-attitude).

Saved goal keys now show verified executable class labels, with code/name
suggestions for 108 executable classes, Back Yard's additional class and the no-specific-goal key. Examples include
`20074: GoalPropUsed` and `20085: GoalSharpenClawsOnSprite`. Unknown keys remain
usable numerically; saved keys do not retain library identity.

The explicit token-resolution helper now maps a supplied registration-order
code array and classified target into association inputs: null/EmptySprite is
untargeted, pets retain their GUID/class ID, and non-pets use a zero GUID/class ID.
It does not invent the live registry from catalog order or infer target type
from saved GUIDs. See [native token fields, virtual methods and limits](docs/behavior-traits.md#goal-token-resolution-and-executable-class-labels).

The inspector also offers an opt-in **native default registry** lookup. Its
107-entry order is now verified from the actual registration pass, including
four non-exported constructors identified through RTTI. GoalIdle is index 43;
the exported GoalDefendMe is not registered by that pass. Identity registration
preserves native library/class deduplication and append order.
This is a startup snapshot, not a recovered live registry after library loading.
See [startup evidence, APIs and verification](docs/behavior-traits.md#native-default-registry-snapshot).

The additional **Back Yard registration event** scenario applies its verified
`GoalDistantDogBarking` (20113) registration immediately after defaults.
That event appends index 107; repeats retain it, while earlier registrations
can change the resulting index. This projects one registration call, not the
whole area initializer, scene unloading, goal execution or barking audio.
The [library research](docs/behavior-traits.md#library-registration-back-yard)
documents the ordinal-import trace and all 13 supplied assets importing RegisterGoal.

The **Native distant-barking goal probe** at **http://127.0.0.1:8000/scripts**
now reconstructs that goal's event filter and dispatch as a separate read-only
projection. The registered goal excludes newborns/infants, requires the exact
`DistantDog` event source and Confidence above 75, then performs a strict random
check and copied-trait match. Successful external script patching requests
Metascript plan 53 with parameters `[100000,0,0]`; it does not automatically
advance goal status. The UI's patch checkbox is explicitly synthetic: it does
not load downloaded actions, produce events, play sounds or run autonomous AI.
[Native evidence and remaining timing/loader work](docs/behavior-traits.md#distant-dog-event-response)
include the corrected primary-area vtable, sequential trait reads, modifier-free
matching, target/priority writes and the real loader's strict 180-tick gate.
Validation passes **202 script groups**, **8262 independent copied-trait matches**
and the existing **3355 range comparisons**, with Edge probe/privacy/mobile and
idle playback checks.

The probe can now optionally apply Back Yard's actual **patch gate** before the
simulated load: last-match slot selection, existing-download/removal/flag checks,
strict 180-tick delay, and a second clock sample stored even when loading fails.
Returned state can drive the next projection without losing failed-attempt timing.
The original direct-result mode remains available and no playback is enabled.

**Source blocker:** `_dog_backyard.scp` was not found among the supplied
installation's loose files or compiled resources. The imported Resource bundle
contains 399 libraries and 54 SCP resources; the full installation has 67 SCP
resources, none with that name. Unshield 1.6.2 subsequently integrity-tested and
extracted all 1720 valid InstallShield cabinet files: 418 resource-bearing PE files
contain 67 SCP resources, again without that script or any loose `.scp`.
The extracted Back Yard library and separate loose installer executable match
the installed source hashes. The
[loader trace, inventory limits and repeatable check](docs/behavior-traits.md#back-yard-patch-gate-and-unavailable-script)
record this explicitly. Native action installation remains unimplemented;
another animation is not substituted for the missing script.

The requested advanced `.pet`/`.dog`/`.cat` browser editor is now part of the
[project requirements and readiness roadmap](docs/README.md#current-research-priorities).
Safe, lossless write-back on copies is its prerequisite; the existing read-only
inspectors are not yet a comprehensive pet editor.

### External reference work

[PetzA](https://github.com/mnemoli/PetzA) is now used as a credited reference,
not installed or executed as part of the browser game. Its
[channel names](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas)
corroborate the nine Petz brain labels above. Its
[class mappings](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzclassesunit.pas)
also identify useful targets for future gender and ancestry research.
The repository's [license](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/License.md)
grants permission to use, copy, modify and distribute its software.

Its `petz-common` submodule contains a
[pet-file decoder](https://github.com/thenickdude/petz-common/blob/c456eb5ea36fd62f250e45e47bad6139268fc830/petdecoder.pas)
that separates LoadInfo, miscellaneous state, adult/child LNZ, genome,
family tree and picture data. This is a useful roadmap, not proof that
all of those sections are implemented here. Native instruction evidence
and actual local save bytes remain the checks for this independent reader;
no Delphi implementation or sample saves have been copied into this project.

[LnzLive](https://github.com/tabbzi/LnzLive), inspected at revision
`b14b8771997df606d867bacc17941b48cd344268`, is a complementary **rendering
reference**: an LNZ editor using a custom Godot 3.2 engine, custom shaders,
palette swaps, paintballs and animation resources. Its
[example resources](https://github.com/tabbzi/LnzLive/tree/b14b8771997df606d867bacc17941b48cd344268/resources)
include `jester.lnz`, `scottie.lnz` and other LNZ definitions. These are
anatomical/rendering examples, not complete `.pet` saves; its README explicitly
lists direct `.pet` loading as a planned feature. Its
[developer guide](https://github.com/tabbzi/LnzLive/blob/b14b8771997df606d867bacc17941b48cd344268/docs/DEVELOPMENT.md)
describes the Godot pipeline. It is not a drop-in JavaScript runtime or an
original-game parity oracle. A project-wide implementation reuse license
has not yet been established; third-party dependency licenses do not establish
permission for the whole project. No LnzLive implementation/assets have been
copied into this project.

## Coat texture inspector

Open **http://127.0.0.1:8000/textures**, or use the playroom inspector link.
Choose any of the 32 breeds to compare its original indexed textures with
swatches for the palette colors used by its current adult body balls and paintball markings.
This page never reads or writes browser pet saves. Images preserve their source
resolution and use nearest-neighbor display. The current pet renderer is
unchanged: swatch decoding is not yet native animated surface placement.

The full asset importer now writes **285 lossless RGB PNGs** (1,440,109 bytes)
from **30 distinct source bitmaps**, including their breed/color variants,
under `assets/textures`. Its manifest records original container/resource,
language, source checksum, output checksum, palette checksum, shade-table
checksum, original dimensions, texture-list mode and ball color.
Matching PNGs are retained; missing or damaged derivatives are regenerated
with a warning. Supported input is bounded uncompressed 8-bit BMP/DIB,
including bottom-up/top-down rows and scanline padding. PNG conversion uses
only Python's standard library.

One original declaration is unresolved: **Bunny texture 2, COTTONGREY**,
referenced by adult balls 81, 84, 87 and 89. No matching bitmap was found among
the copied resource containers. The importer records this in
`assets/source/manifest.json`, and the inspector displays an explicit unavailable
resource notice instead of substituting COTTON or another guessed texture.
A direct image request returns HTTP 422. Other malformed/ambiguous resources
fail explicitly rather than yielding partial successful previews.

### Recovered texture color rules

`[Texture List]` values are not simple transparency flags:

- `1`: recolor texture coat pixels into the ball's palette family.
- `0`: keep the texture's palette families, but still apply its ball-shade map.
- `10..149` (the supplied breeds use `65` and `105`): recolor one selected
  source palette family while preserving other marking families.
- Ball colors outside `10..149` disable native ball texture drawing.

For an ordinary palette index, family/shade are
`divmod(index - 10, 10)`. The two original shade tables are deliberately
preserved as data, not approximated with RGB tinting or linear interpolation.
The final normal-circle palette-offset operation uses unsigned byte wrapping;
partial recoloring applies that offset only to intermediate indices below 10.
Output uses the same adult-breed palette as the current geometry renderer.
This does not yet establish parity with dynamically modified game palettes.

Native evidence from the supplied executable:

- `Linez::ParseTexture` (`0x46dfc0`), especially `0x46e0c2..0x46e0fc`:
  remap enable and optional source-family selection.
- `XTexture::SetRemap` (`0x492360`): ball family/shade selection.
- `XTexture::CreateRemap` (`0x492600`): the two shade-map branches;
  table data at `0x644d28` and `0x644d8c`, each 100 bytes.
- `XTexture::GetTextureOffset` (`0x458b50`) and
  `XDrawPort::XFillNormalCircle` (`0x4657c0`, pixel loops at
  `0x4658e3`, `0x465939`, `0x46597b`): final palette offset and byte semantics.
- `XBallz::SetBallTextureInfo` (`0x458740`): rejects ball colors outside
  `10..149`; animated texture orientation is a separate calculation.

Tests cover shade-map vectors, hue preservation, byte wrapping, malformed
bitmaps, row order/padding, language-override ambiguity, PNG chunk CRCs and
decoded RGB bytes for every saved swatch. Browser checks cover hidden-tab image
loading, missing-resource notices, failed-image clearing/retry and mobile width.
### Single-ball texture placement

The same inspector now includes **Inspect placement** buttons for each loaded
swatch. Choose a swatch and adjust sampling diameter and the two accumulated
texture-angle channels. The left preview shows the sampled pixel window; the
right shows those same pixels clipped to a browser circle. Both are enlarged
with nearest-neighbor sampling. This is an interactive reconstruction of the
native texture-coordinate step, **not automatic textured pet animation**.
The browser circle boundary is deliberately not claimed as native rasterizer
coverage, and this preview applies no fuzz, outlines, shading or paintballs.

Recovered sampling rules for the supplied breeds' default 256-by-256 texture
tiles, with zero fuzz:

- Repeat the source bitmap at its original pixel size; do not stretch it to
  the ball's diameter.
- Center a diameter-`D` window at `trunc((256 - D) / 2)` on both axes.
- Add `trunc(angle * D / 128)` to each coordinate. Signed division truncates
  toward zero, including small negative movements.
- Wrap negative origins upward by the native repeat period, then wrap windows
  extending past pixel 256 downward. An exactly fitting window does not wrap.
- When a source dimension divides 256 with at least two repetitions, the
  native wrap period is `sourceSize * trunc(repetitions / 2)`. Otherwise its
  fallback period is 128. This reproduces the native rule rather than assuming
  every source has a power-of-two size.
- If either axis wraps, the native routine rewrites **both** angle channels as
  `trunc((wrappedOrigin - centeredOrigin) * 128 / D)`. This can requantize the
  other angle even when that other axis did not wrap.

The preview accepts diameters 1 through 128 and bounded signed integer angles;
unsupported sizes or malformed pixel data fail explicitly. Its sliders retain
the requested values, while the status shows the returned native angle state.
For example, diameter 63 and angles `(256, 3)` produce tile origin `(94, 97)`
and returned angles `(-4, 2)`. Selecting Tabby's STRIPE14 / ball color 65 was
checked in the browser against the corresponding original PNG texel.

Native evidence:

- `Linez::ParseTexture` defaults both tile dimensions to 256
  (`0x46e035..0x46e042`).
- `XTexture::XTiled::InitAndTile` (`0x4919a0`): bitmap repetition and wrap
  periods; horizontal/vertical period calculation at `0x491adf..0x491c26`.
- `XDrawPort::_initTextureDrawing` (`0x4643d0`): centered sampling origin,
  signed angle displacement, wrap order and final state rebasing
  (`0x46457f..0x4645a6`).
- `XBallz::SetBallTextureInfo` (`0x458740`) accumulates texture orientation
  changes before sampling. Its per-ball basis transformation also includes
  anatomical and actor transforms. The manual controls do not substitute
  camera yaw for that state.

Regression tests compare the bounded wrap arithmetic to an independent
loop-shaped transcription over 441 combinations, check exact RGBA source
sampling, negative truncation, both-channel rebasing, edge thresholds, source
immutability and invalid inputs. Existing renderer tests still verify unchanged
untextured output.

### Moving textured skeleton experiment

The coat inspector has a separate **Load textured skeleton** section.
Choose a breed and animation, then scrub original frames or **Play once**.
Playback uses 15 preview FPS and pauses in hidden tabs; it does not claim the
original game's scheduling. Toggle textures for a flat-color comparison.
The playroom renderer's default behavior and browser pet saves are unchanged.

`/api/texture-model/{breedId}?animation=N` returns aligned geometry and signed
rotation triples for all 67 base balls in one response, plus an `attachments`
object containing added-ball definitions and their connecting lines.
**Include breed details: ears and other added-ball attachments** is enabled
by default in the inspector, applying the recovered parent-relative rules
described below. Turning it off explicitly inspects the incomplete base
skeleton and displays a warning that ears and other details may be missing.
This UI default does not change the model helper's explicit opt-in API.

For example, the original Tabby definition builds its ear surfaces with
added balls 80..91 and 16 connecting lines rooted on base balls 8..11.
Those are breed geometry, not optional cosmetic decoration: omitting all
attachments leaves disconnected rounded ear tips. The separate **Apply ear
extension** option changes ear proportions; it does not restore missing
ear surfaces. Fresh/reloaded inspectors include the attachments without
reading or writing browser pet storage.
The same response includes ordered `projections` records (`anchor`, `target`,
`percent`) for the optional **Apply Project Ball geometry** experiment.
It also includes untouched `rawFrames` and ordered `moves` records (`target`,
`reference`, `offset`) for **Rotate Move offsets**. That option replaces the
prototype's fixed shifts before projection or attachment processing.
The `head` metadata supplies percentage/balance, species pivot, head membership,
BHD sizes and breed size offsets for **Apply head enlargement**. This opt-in
stage runs before Move and Project Ball; it is independent of the other toggles.
The `extensions` metadata supplies signed `body` and `face` coordinate offsets
for **Apply body/face extensions**. These run before head enlargement, not on
top of already moved or projected geometry.
The `legs` metadata supplies independent `front` and `hind` offsets for
**Apply static leg extension**, inserted between the body and face stages.
The `ears` metadata supplies a percentage for **Apply ear extension**.
The `feet` metadata supplies percentage/balance, hand/foot membership, BHD
sizes and breed size offsets for **Apply feet enlargement**. Both are opt-in:
the order is body, legs, face, head, ears, feet, Move, base Project Ball,
attachments, then added-endpoint Project Ball. No option resets earlier
anatomical output back to the raw frames.
The `sizing` metadata supplies original BHD sizes, breed offsets,
`drawSmallBalls`, `thinFat` rows (`ball`, `thin`, `fat`) and per-frame
`changes` records (`ball`, `delta`) for
**Apply native frame sizing**. Its default **Neutral** profile changes radii
and texture sampling per frame without altering coordinates.
The optional **Breed defaults** profile also applies `scales.points` and
`scales.balls` from `[Default Scales]`, after the geometry stages. Neither
profile touches playroom saves.
Each eligible visible base ball gets its original recolored PNG and an
independent orientation trace using the recovered sampler's state feedback.
All required images load before drawing; missing images or malformed data clear
the preview and report an error. Changing breed/animation/geometry options invalidates pending
loads, and a retry starts from clean state.

The legacy Canvas view uses scale 0.75 and rounded sampling diameters, bounded
to 128 pixels. The preview accepts at most 512 balls, 256 frames and 64 distinct textures;
all supplied base animations have at most 152 frames. Traces are precomputed,
but sampled RGBA surfaces are cached only for the current frame. Backward
scrubbing is deterministic. Textured circles omit the prototype's synthetic
gradient; lines remain flat colored.

The optional native ball-surface pass below replaces that ball coverage and
sampling path; it does not change the default playroom renderer.

This is an **incomplete rendering experiment**, not full native visual parity:
actor/head tracking, dynamic limb adjustments, growth, added-group morphing,
and dynamic palette effects remain unimplemented in this baseline path. Native flat/fuzzy
connecting lines and their inherited coats require the opt-in surface pass;
parent-clipped paintballs have a separate experimental opt-in below.
With the relevant options off, breed radii and unconditional moves use the prototype geometry decoder;
Canvas circle coverage, sizing and depth ordering remain approximate.
It uses the existing project-local source bundle and texture PNGs, with no
new import or original-installation access required.

### Native ball fills, fur and coat sampling

In `/textures`, enable **Apply native frame sizing**, then **Native ball fills
and fur/fuzz**, and load the skeleton. This opt-in ball-surface pass replaces
browser arcs and synthetic gradients with recovered circle scanlines and the
breed's original outline/material modes.
It works on visible base and added balls, in flat-color and textured views,
and uses blended added-ball fuzz when age anatomy is enabled. Whisker-tip
circles remain suppressed. An enabled eye/lid pass takes precedence and
retains its existing zero-fuzz, unoutlined behavior.

The implementation in `web/ball-surface.js` reconstructs:

- Eight static lookup tables: zero fuzz plus seven fuzzy levels. Each contains
  8385 signed offsets, covering sizes 1..129 in triangular order.
- Exactly **58,695 raw random samples** during lookup creation, ordered by
  size, row, then fuzz level 1..7. Each is shifted right by two. A level's
  amplitude is `min(level, trunc((size + 1)/2) - 1)`; its row shift is
  `sample % (amplitude + 1) - trunc(amplitude/2)`. Even a zero amplitude
  consumes a sample. Odd amplitudes are not symmetric about zero.
- **Horizontal scanline shifts, not extra hair dots or blur.** Native fuzz
  retains each zero-fuzz row's width and shifts both ends by the same amount.
  Tables are reused without draws during animation, texture toggles or scrubbing.
- Signed fuzz clamping to 0..7, including supplied values -1 and 20.
  For supported integer radii 1..64, the rectangle extent is
  `min(2*radius, 128-fuzz)`, its circle lookup size is `extent-1`, and the
  texture sampling diameter is `size+fuzz`. Zero-radius balls are skipped.
- Original-resolution coat pixels, not stretched swatches. The existing
  orientation trace receives the fuzz-adjusted **native** diameter, independent
  of Canvas display scale. Sampling uses native bottom-up tile addressing,
  while output images are top-down RGBA. Flat fills use exact imported palette
  RGB values without the prototype's radial gradient.

`NativeFuzzLookup(nextRandom)` requires the existing synchronous raw-sample
contract (integers 0..32767). Provider errors propagate; already consumed
external samples cannot be rolled back. Lookup internals are private and
returned rows are frozen. `nativeBallSize` and `rasterNativeBall` reject
malformed sizing, colors and texture payloads. Padding retains shifted edge
pixels; the renderer does not clip these surfaces back into a browser circle.

`BaseTexturePreview(model, pixels, {fur: lookup})` requires native frame sizing
and valid original outline metadata. Highlight materials also require the
imported breed palette; supplied palettes contain 255 colors, not necessarily
256. The renderer does not pad missing palette entries or invent colors.
Only the current frame's flat/textured surfaces are cached. The texture-lab
control constructs one lookup using browser-generated raw samples and retains
it for that page's lifetime, including preview reloads. This is an explicit
preview random source, **not** a recovered game seed or global RNG schedule.
A fresh page can have a different fur pattern. Turning the option off restores
the previous renderer exactly; no browser pet saves or original assets change.

Native evidence, pinned to the supplied executable checksum:

- Static allocation and initialization: `0x46488f..0x464b7b`.
- Separate zero-fuzz width bytes: `0x464b07..0x464b11`.
- Raw draws and signed perturbations: `0x464b2b..0x464b5e`.
- Per-port signed row deltas: `0x464808..0x464834`.
- Fuzz clamp and combined extent cap: `0x46752d..0x4675f2`.
- Normal-circle width/offset selection: `0x465862..0x4658c8`.
- Fuzz-adjusted texture window: `0x464413..0x46441c`, using the existing
  orientation wrapping and final state rebasing.

`tests/check_fur_browser.py` verifies controls, required sizing, texture
toggle/reload/scrub stability, exact opt-out, and original decoded coat pixels
on all 32 breeds. Bunny's unresolved COTTONGREY is still an explicit error:
that all-breed fixture alone excludes its added balls rather than substituting
a coat. Other breeds include their attachments. Native eye-pass compatibility,
unchanged models, raw draw counts and all renderer regressions are covered.
All eight supplied outline modes (`-3,-2,-1,0,1,2,3,4`) are exercised.
Each of the 32 breeds produces different pixels with its original materials
than with an explicit normal-fill-only copy.

**Still open:** full native viewport composition (circle admission and connecting-line
vertex clamping are reconstructed below),
dynamic palette effects, exact depth ordering and global
render/RNG scheduling. Normal fills and supplied outline/material modes are
implemented; the entire original renderer and live playroom coat pipeline
are not finished.

#### Native circle viewport admission

The [main backing port](#native-main-backing-port-initialization) has a
128-pixel margin and translated origin. Its admission bounds must not be
replaced with the visible window rectangle or the fitted preview canvas.

The normal circle dispatcher does not crop a circle crossing its draw port.
After capping its rectangle by `128 - fuzz`, it requires the entire rectangle
to fit inside the translated port bounds. Equality at every edge is accepted;
crossing any edge returns false before material dispatch
(`0x4675fc..0x467638`). Bounds use the rectangle extent, not the occupied alpha
pixels, the smaller `extent - 1` row lookup or the padded fuzzy output image.

`rasterNativeBall` in [ball-surface.js](web/ball-surface.js) now accepts an
optional `viewport: {left, top, right, bottom}` in native pixel units **relative
to the ball center**. Subtract the ball's center from the corresponding
translated port edges before passing them. These must be ordered signed-32-bit
integers; empty viewports reject positive-radius balls. An admitted ball returns
the existing, unchanged raster; a crossing or disjoint ball returns `null`.
Omitting the option (or passing `null`) preserves existing behavior.

For example, radius 4 with zero fuzz fits exactly inside
`{left: -4, top: -4, right: 4, bottom: 4}`. Raising `left` to -3 rejects the
whole ball rather than drawing its remaining pixels. Radius 64 with fuzz 7
is tested against its capped 121-pixel rectangle `[-60, 61]` on each axis,
not its original 128-pixel extent. Admission deliberately does not trim fuzzy
pixels that extend beyond that rectangle.

This is an **admission check, not a full viewport compositor**. A
non-null parent CircleRenderBlock bypasses the check and uses the separate
parent-clipped routine (`0x4675f5`, `0x467694`). The normal body caller checks
the circle result at `0x4596b3`: a rejection skips its subsequent paint and eye
dispatch, as well as root-owned whiskers (`0x45972c`). It still marks the
endpoint visited (`0x459731`) and processes after-ball connections (`0x459794`).
Parent-clipped raster APIs have not acquired an independent viewport gate.

**Prepared body integration (opt-in).** `BaseTexturePreview` accepts
`ballViewport: {left, top, right, bottom}` in the model's prepared native frame
coordinates, **not** the relative-to-center coordinates used by
`rasterNativeBall`, and not Canvas display coordinates. It snapshots the bounds
and prepares one admission result per ball/frame. Native ball surfaces,
signed-short geometry and a neutral camera are required; unapplied legacy
motion/glue timelines are rejected. Prepared actor rotations remain supported.
Omitting the option preserves existing behavior.

Rejected balls receive an explicit null surface, not a Canvas-circle fallback.
Their paint, iris/lid composition and root whiskers are skipped; endpoint-owned
connecting lines still run. An admitted eye keeps its parent-clipped iris even
if the standalone iris rectangle would cross the viewport. Parent coat traces
still advance before rejection. Paint texture offsets do **not** advance on
rejected-parent frames, unlike a back-facing marking on an admitted parent,
whose offsets still accumulate before geometry culling. All of this history is
prepared up front, so scrubbing and flat/textured toggles replay the same state.

The existing material requests and validation remain unchanged: viewport
admission does not prune resource requirements or hide missing/malformed coats.
Display placement, zoom and preview shadow are not cropped. Connecting lines
remain unchanged unless the independent `lineViewport` option below is supplied.
The texture-lab, saved-preview and playroom controls retain their defaults;
whisker admission uses a separate opt-in described under
[native whisker surfaces](#native-whisker-surfaces-and-endpoint-admission).
Complete draw-port lifecycle behavior remains open.

Synthetic tests cover all eight supported outline modes, flat and textured
surfaces, signed bounds, exact-edge admission, every rejection edge, malformed
inputs, extent capping, unchanged fuzz padding and immutable viewport inputs.
Read-only executable landmarks pin the gate, parent bypass and caller branch.
Body regressions cover explicit null surfaces, child/whisker suppression,
after-ball lines even when both endpoints are rejected, parent-clipped iris
bypass, immutable input bounds, invalid cameras/geometry, paint-offset freezing
and re-entry. Calico's 17 prepared actor/material frames exercise 624 rejected
circle rectangles, while a wide viewport preserves the original pixels exactly;
bounded frames also replay exactly in reverse order after texture toggles.

#### Native connecting-line layering

Connecting Linez are not separate objects at the average depth of their two
balls. That approximation made Calico's cheek-to-head connections paint flat
triangular wedges over its head; limb connections could show the same problem.
The shared renderer now follows the recovered endpoint schedule, in both the
legacy and native-surface views:

- Ordinary connections draw immediately before their first rendered endpoint.
  Both endpoint balls can therefore cover the connecting surface.
- Draw-after connections wait until both endpoint balls have rendered, then
  draw immediately after the second one.
- Each endpoint visits its connected rows in reverse definition order.
  A row draws only once, including depth ties and coincident endpoints.
- Hidden or zero-radius endpoints suppress their connection; collapsed balls
  no longer leave triangular connecting spans.

`[Draw Linez Before Ballz]` defaults to 1. Zero changes the default to
draw-after. The optional **tenth** Linez value overrides draw-after: `-1`
inherits the section default, zero means before, and other integers mean after.
The ninth value is a separate line-outline parameter, not the ordering flag.
The asset model exposes the resolved boolean as `drawAfter`, preserving the
original extra fields. Missing metadata in older explicit JavaScript models
uses the normal before-ball default; malformed supplied flags fail explicitly.

All 32 supplied breeds omit the global header. Jack Russell has four explicit
draw-after attachment lines, which remain intact. The browser regression checks
both base and attachment metadata and compares Calico's fully covered head
interior against a copy without its two cheek links: **zero changed pixels**,
with and without the native fur pass. Small Canvas/scanline boundary differences
are outside that opaque-interior comparison.

Checksum-pinned evidence: default/header binding at `0x46e9d8..0x46e9e6`
and `0x46ed82`/`0x640d58`; parser default and tenth-field override at
`0x4712d3..0x4712ec` and `0x472cfe..0x472d18`; before/after visits at
`0x45957d` and `0x459794`, around circle drawing and the endpoint-complete flag
at `0x459731`; reverse traversal, drawn-row flags and both-endpoints gating at
`0x458e62..0x458eeb`; nonpositive-radius rejection at `0x45a60f..0x45a62d`.

The opt-in flat/fuzzy line rasterizer below replaces Canvas coverage without
changing that endpoint schedule. The default ball-to-ball depth sort remains
an approximation; the separate prepared ordering option below uses the
recovered persistent state transition.

#### Stateful native ball ordering probes

[renderer.js](web/renderer.js) exposes `createNativeDepthOrder(count)` and
`stepNativeDepthOrder(previous, frame)` for the ordering part of `0x458310`.
These helpers do not change the default inspector or playroom draw order.
They retain a complete 1..512-slot storage permutation with an explicit native
sorting prefix, including hidden, zero-size, iris and inactive interior
attachment slots; filtering belongs to the later draw pass.

The native array at `XBallz + 0x9a20` starts in identity order
(`0x453a5b`) and persists across calls. The draw dispatcher chooses threshold
zero when its reset flag is set, clears that flag, and otherwise supplies four
(`0x459319..0x459342`). The core sorter repeatedly scans adjacent pairs from
the beginning and swaps only when **next Z - current Z > threshold**.
Signed-short Z values are promoted before subtraction. Equal depths and
differences of exactly four preserve prior order; this is not a fresh stable
sort or a global four-unit comparison. For example, `[0, 3, 6]` can retain all
three slots at threshold four, even though its outer depths differ by six.
Removing a hidden middle slot before sorting would change that result.

Frame input requires `depths`, explicit `threshold` (0 or 4), `headBall`,
`eyeBalls` in native field order (`+0x8a0`, `+0x8a4`), and `mouthBalls` in
**jaw, chin, tongue1, tongue2** order. Optional `activeCount` selects the
sorting prefix; omitting it uses the entire permutation. Depths cover the
complete storage array, while nonnegative face keys must be inside the active
prefix. Keys accept signed negative sentinels:

- Any missing head, either eye, or jaw skips all face corrections
  (`0x4584dc`). This jaw prerequisite also applies to the eye repairs.
- The second eye field is repaired first, then the first. An eye swaps slots
  with the head only when its Z is strictly smaller **and** it currently
  precedes the head. Updated inverse positions feed the next repair.
- Mouth correction additionally requires both tongues and the chin, matching
  parser flags `+0x89d`/`+0x89e` (`0x48b054..0x48b0b6`).
  The native routine compares adjacent mouth-role positions in prefixes of
  length **1, then 2, then 3** (`0x458699..0x45870a`). This fixed schedule is
  deliberately not replaced with a complete sort: some initial permutations
  need another call to settle, even with unchanged depths.

The helpers return detached arrays and reject malformed permutations, sparse
inputs, out-of-range depths/keys and unsupported thresholds before mutation.
Synthetic tests cover all 512 slots, strict boundaries, signed extremes,
eye ordering/gates, the non-complete mouth schedule, immutable failure and
history-dependent replay. All 32 breeds / 704 prepared poses also exercise
the core sorter with explicit first-frame-zero/subsequent-four thresholds
and face corrections disabled. This is a **sort-only probe**, not proof of
the game's full reset schedule.

**Prepared draw-order integration (opt-in).** The texture-model exporter
provides `depthOrder.headBall` and `depthOrder.mouthBalls` from key slots
0 and 3/6/4/5. A partial breed key section resets omitted keys to negative
sentinels, rather than inheriting master values. Native eye-field order is
**right, left**, matching the first/second `[Eyes]` columns (`0x48b0c5`).
`prepareNativeDepthOrder(model)` in [texture-body.js](web/texture-body.js)
uses those keys after complete geometry preparation and stores a detached
permutation for every frame in `nativeDepthOrder.frames`.

The inspector's **Prepared native draw order (reset-once probe)** is off by
default and requires breed details, native sizing/fur and rendered
eyelids/irises. Requiring the eye pass keeps iris drawing attached to its eye
parent instead of drawing an independently sorted iris ball. The timeline
starts from identity, uses threshold zero for frame zero, then four for each
following frame. Scrubbing, reloads and texture toggles replay that fixed
sequence; they do not feed display history back into the sort.

The prepared adapter records `nativeDepthOrder.activeCount`: all base slots,
through the last added slot with positive group activity **or a native head
flag** (`0x454796..0x4547d3`). It reuses the verified `headRotation.balls`
membership for those flags, including whisker-category fixups; missing or
malformed membership is rejected when inactive additions need classification.
The supported static-group probe treats group 0 as active, independently of
omission or zero radius. Inactive slots inside the prefix remain in the sort;
an ineligible trailing suffix remains in permutation storage but is not sorted.
All 32 imported breeds currently extend the prefix through their last
attachment, so this correction preserves their previous results.

All slots within that prefix participate in ordering. The draw pass then filters hidden,
nonpositive-radius and whisker-tip balls, and the separate iris slots.
Native inactive-addition, iris and nonpositive-radius checks occur **after**
the order lookup (`0x4593d5`, `0x459414`, `0x45946d`). Supported line
before/after visits, reverse per-endpoint traversal and parent paint/iris/lid
composition remain unchanged. Ordering requires a neutral camera and rejects
unapplied script motion/glue. Geometry must be prepared before the order;
color snapshots and prepared shading can coexist without changing the
required texture sources or dimensions.

Tests cover all **32 breeds / 704 complete order frames**, with **416 frames**
differing from sort-only timelines after face corrections. Exact synthetic
pixels demonstrate the effect of retaining a hidden intermediate slot,
frame replay, texture toggles, opt-out and draw filters. Real Calico tests
find **48 changed renders** across base, shaded and shaded-snapshot probes.
Inspector tests cover every displayed frame's exact opt-out, prerequisites,
reloads, combined options and stale-load cancellation.

This is an explicit **reset-once prepared schedule**, not live reset capture.
Native reset triggers during animation transitions, custom draw callbacks,
viewport clipping and global RNG scheduling remain outside this probe.
Uncheck ordering and load the skeleton to restore the previous depth sort.
No pet saves or playroom rendering are changed.

**Group-mask reset evidence.** Native cache words at `XBallz + 0x10c4/+0x10c8`
start at all bits set; the pending zero-threshold flag also starts set
(`0x453b72`). The added-group update builds two bitmasks from **activity > 0**,
compares both cached words and sets the pending flag only when these masks
change (`0x454804..0x45488e`). A positive-to-positive magnitude change alone
does not change those masks. The routine then commits both cached words.

When a changed group mask changes the usable prefix, native code swaps
out-of-prefix IDs with eligible IDs found in the stored tail
(`0x4548a3..0x4548d5`); it does **not** replace the order with identity.
The subsequent threshold-zero sort therefore still preserves depth ties
from its previous permutation. Two further reset writes are pinned at
`0x4d37c7` and `0x4d3a54` in rectangle/scale-related presentation paths.
These findings do not yet define a complete live event schedule.

**Explicit prefix transitions.** `stepNativeDepthOrder` now implements that
repair before a zero-threshold sort: for each out-of-prefix ID encountered
in the prefix, swap with the **first eligible ID in the stored tail**, restarting
the tail search for each displaced slot. This is neither stable filtering nor
identity initialization. For example, with equal depths, reducing
`[4, 2, 0, 5, 1, 3]` to `activeCount: 3` produces
`[1, 2, 0, 5, 4, 3]`; growing that stored state to five produces
`[1, 2, 0, 3, 4, 5]`. All six slots remain stored.

Four-threshold steps require an already valid prefix and reject misplaced
tail IDs rather than silently repairing them without a reset. Only prefix
depths participate in sorting; face corrections consume the repaired
positions. Callers explicitly supply count/reset transitions, including a
zero threshold when required by a group-mask change; the helper does not
capture group state or infer live reset triggers. The prepared adapter now
uses this full-storage transition instead of slicing off and reconstructing
the tail.

The inspector keeps its documented fixed-group, reset-once schedule.
Synthetic tests cover inactive tails, retained head-flag exceptions, inactive
interior slots, omitted/zero-radius active additions, exact swap outcomes,
shrink/grow replay through 512 stored slots, face ordering after repair,
immutable failure and invalid prefix metadata. All 704 existing prepared
frames and their rendering/UI probes remain unchanged. Live group scheduling
and reset-event capture remain separate work.

**Latched group-reset lifecycle.** The same renderer module now exposes:

- `createNativeDepthOrderState(baseBallCount, totalCount)`: identity storage,
  a base-only active prefix, 16 zeroed activity words, two cached masks set
  to `-1`, and a pending reset.
- `setNativeDepthOrderGroup(state, command)`: accepts `group`, raw signed
  `value`, boolean `force`, and the `addedGroups`/`headBalls` metadata.
  Returns `{state, updated}` after applying the native command guards and,
  when applicable, feeding the changed activity word into group observation.
- `updateNativeDepthOrderGroups(state, observation)`: accepts 16 signed
  `groupActivity` values, one `addedGroups` index per added slot, and the
  verified `headBalls` membership. It derives the active prefix and observes
  group signs. A changed mask repairs the prefix **without sorting depths**
  and latches the pending reset.
- `stepNativeDepthOrderState(state, frame)`: consumes explicit full-storage
  depths, head/eye/mouth keys and a boolean `forceReset`. It sorts with
  threshold zero if a reset is pending or forced, otherwise four, and clears
  the pending flag only after a successful draw-order transition.

Observation and drawing are separate on purpose. Turning a group off and
back on before drawing can restore the old masks but must **not** erase the
pending reset or undo the intermediate prefix swaps. Comparing only the
latest activity snapshot with the last drawn snapshot would lose this state.
Positive-to-positive magnitude changes do not request another reset.

The single-group setter at `0x4545e0` checks the **current** activity word
for exactly `-1` first (`0x4545f1`); this locks the slot even when `force` is
true. Other negative values are not that lock. Otherwise, an unchanged value
skips the update unless forced (`0x454601`). Skipped commands return detached
state with `updated: false`, preserving activity, masks, pending resets and
the permutation. Applied commands change only their selected raw activity
word before running the existing observation phase.

**Setter force is not draw-reset force.** Forcing an unchanged activity runs
the update, but only changed sign masks latch an ordering reset. In contrast,
the draw phase's explicit `forceReset` selects threshold zero. Tests
distinguish these cases, including initial uncommitted masks, locked slots,
sign changes, magnitude-only updates, writes to unused activity storage,
and failures/no-ops that retain independent arrays.

The probe is bounded to the **16 initialized activity slots** verified at
`0x453b60`/`0x481f90`, and rejects added-group indices outside `0..15`.
The declared group count is the highest added-group index plus one, or zero
without additions (`0x472912..0x472942`). Masking includes unused gaps below
that count but ignores activity storage above it. Both native cache words
remain represented; the supported 16-slot observations produce a zero second
word. These activity groups are separate from the 15 paint-color groups.

The prepared inspector now runs this lifecycle with one explicit forced
group-0 command (value 1 as a positive-sign probe, all other groups initially
zero), then ordinary draws.
It retains its existing first-zero/subsequent-four behavior. Tests cover
activity magnitude changes, sign transitions with unchanged prefix length,
multiple observations before drawing, forced resets, declared gaps, bit 15,
unused storage, detached arrays and errors that preserve pending state.

These APIs model **order-side command guards, activity observations and draw
consumption**, not the native setter's coordinate/radius recomputation or
live presentation-event capture. An `updated: true` command is not a newly
reconstructed pose: callers still supply matching geometry explicitly,
including for forced same-value updates. No automatic group animation or
reset inference is enabled in the inspector or playroom.

`setNativeAddedGroupGeometry(state, definitions, geometry, command)` in
`web/texture-body.js` now provides a separate transactional cache probe.
Definitions supply original signed32 `offset` triples, `sizeValue`,
`sizeReference` (null or a base-ball index), and `addGroup`. The explicit
starting cache has `offsets`, `diameters`, and `addedActivity` arrays, each
indexed by **added slot**, not by full-model ball ID. The command supplies
`group`, `value`, `force`, and verified `headBalls`; group assignments come
from the definitions. It returns `{state, geometry, updated}`.

The probe reuses the order-side guards and observation lifecycle above:

- Applied commands restore matching offsets from their original definitions
  before scaling, so repeated forced updates do not compound.
- The factor is `(value >>> 0) * .01`: native code zero-extends the raw word
  before conversion (`0x454613..0x454641`). Negative words remain negative
  for activity gating, despite their large unsigned geometry factor.
- Only definitions without a size reference overwrite the cached diameter
  (`0x454696..0x4546d5`). Referenced diameters and nonmatching geometry retain
  their explicit starting values.
- Every applied command refreshes **all** added activity-cache entries from
  the resulting activity table (`0x454796..0x4547a5`). Skipped/locked commands
  leave even deliberately stale caches unchanged, returning detached arrays.
- Offset and own-size scaling share the shade probe's signed, half-away-from-zero
  binary64 rounding. Invalid inputs or signed32 overflow reject the entire
  result without mutating definitions, previous caches or order state.

This is an explicit cache update, **not final radii or a reconstructed pose**.
Starting native cache initialization, downstream reference sizing, visibility,
pose preparation and live event schedules are not supplied automatically.
Binary64 tests do not establish equivalence for every native x87 precision or
control-word boundary; overflow is rejected rather than emulating unchecked
native conversion. The default preview remains unchanged.

Regression probes seed caches from definitions for all 32 imported breeds,
then apply 100%, 25%, 50%, 75%, zero and 100% activity: 192 updates across
923 added definitions. Diameter seeds use group-0 definition sizes and zero
for inactive groups; full activity restores group-0 original offsets and own sizes.
These are **definition-seeded probes**, not captured native caches. Synthetic
tests additionally cover reference preservation, stale-cache no-ops, locks,
unsigned negative activity, non-compounding updates and atomic overflow errors.

`stepNativeAddedPose(definitions, geometry, frame, projections = null)` consumes the offset and
activity caches as a separate added-position pass **before added-endpoint
Project Ball, head rotation and point scaling**. `frame` supplies `baseBallCount`, the lifecycle's
`activeCount`, and complete `points` (signed-short XYZ) and `rotations`
(three signed bytes) arrays. Base positions/rotations must already be prepared;
added rows are explicit previous scratch values, not guessed initialization.
Definitions supply earlier `parent` indices. The returned frame has detached
point and rotation arrays.

- The native loop visits only the added extent (`0x4566d4`, `0x456832`).
  Rows beyond that prefix retain their supplied positions and rotations.
- Visited activity `<= 0` writes **all three** XYZ components to `0x5000`
  but leaves rotation bytes untouched (`0x456718..0x45672e`).
- Positive activity copies the immediate parent's current record, rotates
  the **cached** offset, and adds it with signed-short wrapping
  (`0x456778..0x456810`). No second percentage scale is applied.
  Chained attachments inherit rotations rather than compounding them.
- Active children of inactive parents use the parent's sentinel position
  and retained rotation, as the native loop does. The older static attachment
  inspector still deliberately rejects this case.
- The shared raw-rotation kernel now has a separately validated signed32
  added-offset entry point. Existing raw-point bounds remain unchanged.
  Integer multiply/add wrapping and the arithmetic shift after each rotation
  stage are preserved.

Synthetic probes cover nonzero-group activation, inactive-parent chains,
short wrapping, wide offsets, shrink/grow transitions and stale rotations.
All **4,224 frames** across the six activity probes and 32 breeds match the
existing static attachment reference with equivalent offsets and activity.
An optional explicit projection-row array now applies the two Project Ball
passes around attachment construction; `null` retains the original opt-out.
This models the XYZ/rotation portion of native scratch records, not their
remaining fields. It does not apply diameter caches, final radii,
head transforms, point scales, draw visibility or live command scheduling.
The texture inspector and playroom do not automatically consume these probes.

`stepNativeFrameRadii(definitions, geometry, frame)` now consumes explicit
added `diameters` and `addedActivity` caches. Definitions supply nullable
base-ball `sizeReference` indices. The frame supplies:

- `baseBallCount`, `activeCount` and full-storage signed-short scratch `radii`.
- Signed32 `baseDiameters`, after any BHD enlargement but before breed/fatness
  offsets; full-storage signed32 `sizeOffsets`, already including those offsets.
- Signed32 fixed-point `scale` and boolean `drawSmallBalls`.
- Base-ball `changes` with signed-short deltas, and exactly two `eyeOffsets`
  rows `{ball, delta}` in native right/left order. Negative ball IDs disable
  an eye row; signed32 deltas contribute their low signed word.

The returned frame has detached radii. The ordered stages are:

1. Initialize base and eligible added radii using cached diameter plus size
   offset, fixed-point multiplication and small-ball correction. Inactive
   additions initially get zero.
2. Apply last-wins frame records from original diameter/offset caches, then
   sequential eye-size word additions.
3. Replace referenced added radii using the **cached own diameter** as a
   full-radius offset plus the still-unclamped base radius. This stage ignores
   the added ball's fatness offset **and activity sign**.
4. Clamp only the eligible prefix to 0..64. The stored tail remains untouched.

This explains why a visited inactive reference can finish with positive radius:
the native dispatcher still rejects its nonpositive activity separately.
Likewise, a forced percentage update preserves a reference's cached own-size
offset rather than rescaling its original definition. Neither cached radius
nor `activeCount` alone is a draw-visibility mask.

The static sizing adapter now shares this arithmetic, retaining its existing
fixed group-0 schedule and zero eye offsets. Validation covers **8,448 cached
radius frames**, six activity probes at fatness 50 and 75, all 32 breeds and
15 reference-sized additions. Synthetic cases cover inactive references,
pre-clamp inheritance, preserved cache values, dynamic record replacement,
eye-word overflow, fixed-point overflow, small-ball correction and untouched
tails. The default inspector/rendering regressions remain unchanged.

Native landmarks: inactive initial-radius gate `0x456b09..0x456b35`,
small-ball correction `0x456be6..0x456c07`, frame/eye updates
`0x45705a..0x4570dc`, cached reference replacement `0x457106..0x457143`,
and prefix-only final clamp `0x457145..0x457186`. Downstream pose transforms
and live command scheduling are still not supplied by this cache probe.

`prepareNativeAddedActivity(model, frames)` now attaches an explicit
`frameAddedActivity` timeline to **already prepared, fully sized geometry**.
Each dense row contains one signed32 cached activity word per added slot.
This is a rendering adapter, not an animation command or a geometry builder:
callers must supply corresponding points, rotations, radii and any head texture
transforms. Motion/glue timelines awaiting application are rejected.

Geometry exports retain the legacy `visible` field and now separately expose
boolean `omitted` flags for base and added balls. Group inactivity is not an
omission. The adapter requires these explicit flags, restores omission-only
visibility and copies activity rows without mutating its input. Thus a positive
nonzero group can render, while an omitted ball stays omitted. Base balls are
unaffected by the added-activity table.

Activity gates are shared across:

- Shared renderer bounds, ball filtering, endpoint-owned Linez and added
  whisker tips, including draws with explicit full permutations.
- Native frame bounds and shading input; a positive referenced radius does
  not make an inactive added ball visible.
- Body, line and paint coat requests, including coats first needed in a later
  frame. Never-active and omitted parts do not require their own coats.
- Native surfaces, painted markings and persistent texture history. Inactive
  body frames do not advance the stored orientation basis; inactive paint
  frames do not accumulate offsets. Reactivation and backward replay use the
  precomputed timeline rather than sampling again.

The renderer requires an explicit frame for multi-frame activity. All-hidden
bounds remain unsupported and fail explicitly. Omitted or zero-radius whisker
tips still supply coordinates when their activity is positive, preserving the
existing root-owned whisker behavior.

Prepare activity **before shading and prepared ordering**. Automatic
`prepareBodyModel` reruns and reset-once `prepareNativeDepthOrder` calls reject
activity-bearing models: neither can infer the required changing geometry or
latched command/reset history. Callers may provide explicit prepared orders;
no automatic live group command scheduling or new inspector control is enabled.

Tests cover nonzero-group activation, independent omissions, positive-radius
inactive references, body/line/paint/whisker filtering, first-frame inactivity,
texture-history retention, exact replay, and malformed timeline rejection.
Across the stock breeds, the unchanged group-0 schedule matches **704 native
bounds frames and all coat request sets**. Actual Calico checks preserve
**51 base/shaded/snapshot renders** and verify **eight inactive-group renders**
against explicitly hidden geometry. The default preview remains unchanged.

`prepareNativeGroupTimeline(model, input)` now composes these probes into a
transactional, explicitly supplied command timeline. Its model argument is a
complete material/attachment inventory with original added definitions,
omission flags and native head/eye/mouth metadata. The input supplies:

```javascript
{
  projections: false, // explicit boolean; true applies model.projections
  state,       // previous native depth-order lifecycle
  geometry,    // explicit previous offset/diameter/activity caches
  frames: [{
    commands: [{group, value, force}], // may be empty; applied in order
    pose: {points, rotations},        // full scratch arrays; base pose already prepared
    headRotation: [yaw, pitch, roll],
    pointScale,                      // uniform signed fixed-point factor
    sizing: {baseDiameters, sizeOffsets, radii, scale, drawSmallBalls, changes, eyeOffsets},
    forceReset                       // explicit draw reset, not setter force
  }]
}
```

It returns `{model, state, geometry}` only after the complete timeline succeeds.
The returned model contains prepared points, raw rotations, radii, activity,
head texture bases and full draw permutations. `nativeDepthOrder.activeCounts`
records each frame's eligible prefix; the existing single `activeCount` form
remains supported for static probes. `nativeGroupTimeline` records command
`updated` results, consumed sort thresholds and point/ball scale factors.
Stale scalar size/scale statistics are removed rather than reported for a
changing timeline.

Each frame applies its commands, optionally projects base points, constructs
added coordinates from the resulting caches, optionally projects added-endpoint
rows, rotates active head members around the neck, applies uniform point
scaling, computes radii and consumes the pending depth-order reset. Explicit
scratch inputs are required for **every** frame; native scratch allocation or
reuse is not inferred. Base anatomy and Move must already be reflected in the
input points and diameter/offset arrays. When projections are enabled, base
points must be supplied **before** the base projection pass to avoid applying
it twice. Actor rotations/translations are outside this bounded neutral-actor probe.

Multiple commands before a draw remain observable: off/on changes can return
to the same activity mask while retaining both a latched reset **and intermediate
permutation repairs**. An unchanged forced setter still does not itself force
a zero-threshold draw. Locked groups, non-compounding cache updates and
overflow rejection keep their existing semantics. Failure late in a timeline
does not mutate the supplied initial state, geometry or frame snapshots.

The composed scaling pass also retains a previously isolated native detail:
the inactive branch writes only X/Y sentinel locals, leaving the preceding
Z local in place before signed-short storage (`0x456b26..0x456b35`,
`0x456c29..0x456c2e`). With neutral actor transforms, inactive interior slots
therefore inherit the preceding visited depth, not an invented Z sentinel.
That depth remains relevant to persistent sorting even though the slot does
not draw. The old static preview deliberately retains its all-XYZ sentinel
approximation, so this new behavior does **not** silently alter default renders.

Head membership is additionally gated by positive added activity
(`0x4569c8..0x4569df`); the coordinate pass changes XYZ but preserves raw rotation
bytes. The timeline supplies matching head angles/membership to texture
preparation. Slots beyond the eligible prefix retain their explicit scratch
coordinates unless a projection row writes them; their radii remain untouched.

Project Ball uses the existing signed multiply/divide/short-storage kernel.
Rows with two base endpoints run first, in declaration order; all remaining
rows run after attachment construction. Children are **not rebuilt** after
their added parent is projected. Projection changes coordinates only, not
cached diameters, radii, raw rotation bytes or activity.

Unlike the conservative static inspector, the explicit timeline supports
inactive and trailing endpoints. The native second pass selects rows solely
by whether either endpoint is added (`0x456885..0x456896`), then addresses the
full stored point array without checking activity or eligible extent
(`0x45689c..0x4568cd`). Consequently, an inactive sentinel or an explicit
trailing scratch value can move an active base ball; a row can also overwrite
a trailing slot that later head/scale passes do not visit. Subsequent rows
observe those writes. These inputs are explicit, not guessed live scratch data.

Enabling projection requires a valid `model.projections` array, including an
explicit empty array for no rules. The model reports the applied base/added
row counts in `projectionStats`. Disabling projection removes stale counts
and preserves the prior timeline behavior. The static inspector's inactive
endpoint restriction is unchanged.

Verification includes locked/forced/skipped commands, magnitude changes,
between-draw off/on batches, varying prefixes, head/scale ordering, late failures
and rendering replay, plus inactive/tail projection endpoints, pass ordering,
no child rebuilding, integer overflow and malformed-row rejection.
Definition-seeded stock tests cover **1,408 composed frames across all 32 breeds**
with projection off/on, all **646 projection rows**, **14,080 inactive-depth
carries** and **34 actual Calico renders**, including changing head angles and
periodic off/on command batches.
The model can be passed to the shared renderer and then optionally shaded;
live command sources, actor transforms and an inspector control remain disabled.

#### Native flat and fuzzy connecting surfaces

The texture lab's native surface checkbox now enables both ball surfaces and
flat-color Linez surfaces. `web/line-surface.js` implements:

- Native integer widths: `trunc(imul(min(2*radius-1,127),percent)/100)`.
  Both subpixel widths suppress a line; otherwise each end is at least one
  pixel. Zero-radius or coincident endpoints also suppress the line.
- Four integer corners centered one native pixel up/left of each ball point.
  Perpendicular offsets use `(width-1)/(2*length)`, rounded to the nearest
  integer with half cases away from zero, not JavaScript's asymmetric rounding.
- Inclusive scanline spans from the native integer edge walk. All four edges
  run in reverse polygon order, with the original `error >= 0` tie rule.
  Opposite walks of a degenerate thin quadrilateral can cover both pixels
  at a tie; a generic one-pixel Canvas stroke is not equivalent.
- Fuzz levels clamped to 0..7, shifting both ends of each row equally.
  Unlike ball fuzz, the amplitude is **not reduced for narrow rows**.
  Bounds include the complete asymmetric `-floor(fuzz/2)..ceil(fuzz/2)` range.
- The ninth Linez field selects the outline material. `-2` chooses the
  native default: `-1` without side colors, otherwise `0`. Mode `-1` fills
  every row. Mode `0` replaces the first/last scanline pixels with side colors;
  rows at most two pixels wide use only the left color. Mode `1` fills the
  fuzzy rows, then overlays straight, **unfuzzed** left and right edges.
  Missing side colors use the fill color. This field is separate from the
  tenth-field draw-after flag.

`NativeLineFuzzLookup(nextRandom)` is separate from `NativeFuzzLookup`.
It starts with an empty row buffer. A larger requested height grows capacity
to `max(height,2*oldCapacity)`, even for zero fuzz. Each nonzero fuzz level
extends its own table to that capacity only when its existing prefix cannot
cover the requested height. New entries consume one explicit raw sample each:
`(raw >> 2) % (fuzz+1) - trunc(fuzz/2)`. Existing entries never change.
Zero fuzz consumes no samples. Provider errors propagate without publishing a
partially initialized table; external random draws cannot be undone.

`BaseTexturePreview(...,{lineFur: lookup})` requires native frame sizing.
Line buffers cache only the current frame, camera angle and texture-toggle
state; display scaling reuses them. The browser retains separate ball and line
lookups across preview reloads. Buffers are now prepared in the same
endpoint-owned sequence used to paint them, rather than definition order.
Preparation and painting share `modelDrawSequence` in
[renderer.js](web/renderer.js): reverse connection traversal, before/after
dispatch, once-only ownership, prepared depth order (or projected depth in
the camera preview), activity and zero-radius filtering all stay aligned.
Separately composed irises and whisker tips do not visit their own connection
lists; after-lines waiting on those unvisited endpoints remain unprepared.
Rejected parent circles still visit their endpoints, so their eligible lines
continue to allocate and draw.

This corrects a shared-stream mismatch even when the old line pixels looked
plausible. A three-line fixture with heights 4, 9 and 6 and fuzz levels 1, 2
and 3 previously allocated in definition order, consuming 22 samples.
Native endpoint order visits the height-nine line first, establishing capacity
nine for all three fuzz tables and consuming **27 samples**. With CRT seed
one, the next raw value is **18716**, not **3902**; both checkpoints were
obtained independently from the system CRT. Camera/depth changes that
legitimately choose the other order retain the 22-sample result.
Tests exercise both orders, explicit native depth overriding projected depth,
unvisited iris/tip connections, rejected-circle endpoint visits, texture
toggle caching and exact replay.

This fixes allocation order among dispatched lines in one prepared draw.
The preview still does **not** reconstruct the game's shared multi-actor
allocation/RNG schedule, live interleaving with whisker/script consumers,
or original seed. Previously initialized lookup prefixes remain unchanged;
they are not regenerated when a preview changes order.
Old callers that supply only `fur` retain their existing Canvas lines.
Turning the UI option off restores both legacy surface paths exactly.

The bounded adapter accepts signed-16-bit integer endpoints, radii 0..64 and
integer nonnegative signed-32-bit percentages. It rejects overflowed squared
distances, surfaces over 2048 pixels per axis or 1,048,576 pixels total, and
unsupported line-outline modes. The preview quantizes projected coordinates
before native rasterization; actor projection remains approximate.
Invalid inputs fail explicitly, not by falling back to Canvas polygons.

The original-breed regression prepares **2,027 nonempty line surfaces across
32 breeds**, exercises all three supplied outline modes and finds changed
line pixels in all 32 breeds. Separate tests cover every octant, asymmetric
widths, tie pixels, thin fuzzy rows, lazy random counts, camera invalidation,
zero-size suppression and exact replay. Calico's head-interior no-leakage check
still passes with the new line pass.

Checksum-pinned evidence: endpoint sizes and integer percentages at
`0x45a691..0x45a758`; corners and symmetric rounding at
`0x46854c..0x468660` / `0x45b320`; inclusive bounds at `0x468134`;
edge walking and per-row extrema at `0x468256..0x468498`; separate lazy fuzz
tables at `0x46839a..0x468466`; flat outline dispatch and tiny-row behavior at
`0x468d42..0x468efd`; straight-edge overlays at `0x468f07..0x46924b`.

**Still open for lines:** dynamic palette effects and complete draw-port
lifecycle/global RNG scheduling. Opt-in native vertex clamping is described
below; without it, Canvas still clips the finished bitmap. Whiskers use a
separate thin-line path with optional native surfaces and endpoint admission.

#### Native connecting-line viewport clamping

The native line dispatcher clamps **each of its four integer vertices**
independently before rebuilding bounds. This is neither polygon-edge
intersection clipping nor cropping a finished bitmap. A wholly outside line
can become a horizontal or vertical edge strip; only collapse of all four
vertices to a single point suppresses the raster.

`nativeLineGeometry` and `rasterNativeLine` in
[line-surface.js](web/line-surface.js) accept optional
`viewport: {left, top, right, bottom}` bounds in the same native pixel
coordinates as their endpoints. Right and bottom are exclusive. After clamping
fuzz to 0..7, the inclusive vertex limits are:

```text
minimum X = left + floor(fuzz / 2)
maximum X = right - ceil(fuzz / 2) - 1
minimum Y = top
maximum Y = bottom - 1
```

The horizontal margins reserve the full row-fuzz footprint. Bounds, texture
window centering, lazy fuzz allocation and straight outline overlays all use
the clamped vertices. Textured dimensions are checked afterward: clipping can
make an originally over-256-pixel line fit the native tile. Point collapse
consumes no fuzz samples. Flat/coated lines and all three outline modes use
the same geometry; no final alpha mask is added.

The bounded adapter requires ordered signed-32-bit integer edges, positive
height and width **greater than the clamped fuzz level**. Inverted or empty
fuzz-adjusted ranges fail explicitly, including on otherwise degenerate
geometry. Pathologically narrow native draw ports remain outside the supported
envelope. Omitting `viewport` or passing `null` preserves existing behavior.

`BaseTexturePreview(..., {lineViewport: bounds, lineFur: lookup})` snapshots
these bounds in prepared model coordinates, not Canvas display coordinates.
It requires native line surfaces, signed-short geometry, a neutral camera and
no unapplied legacy motion/glue. Every material frame's fuzz footprint is
validated up front. `ballViewport` and `lineViewport` are independent; pass
the same bounds to both for their combined behavior. Rejected ball endpoints
still own their connections, while a point-collapsed line has an explicit null
surface and never falls back to a Canvas polygon. Resource requirements are
not pruned. Default texture-lab, saved-preview and playroom controls are unchanged.

Synthetic checks cover exact corners and exclusive edges, off-port strips,
point collapse, odd/even fuzz margins, both random extremes, all outline modes,
bottom-up texture recentering, post-clamp tile limits, translated/wide viewport
parity, immutable inputs, invalid configurations, caches and replay. Calico's
17 material frames exercise **363 clamped connectors**, with changed line-only
pixels in **16 frames**. Wide viewports preserve exact pixels; separate and
combined ball/line bounds replay exactly after reverse scrubbing and texture
toggles. Existing circle checks still exercise 624 rejections.

Checksum-pinned evidence: translated fuzz-adjusted limits at
`0x468641..0x46868f`; four-vertex clamp loop at `0x468690..0x4686f3`;
post-clamp bounds call `0x4686f8 -> 0x4680e0`; point-collapse test at
`0x46815b..0x468171`; caller rejection at `0x4686fd`.
Whiskers use the separate endpoint-admission gate described below, not these
vertex clamps. Preview-shadow clipping, full draw-port ownership and shared
multi-actor RNG scheduling remain open; this is not full native viewport parity.

#### Native connecting-line coat sampling

The native surface option also samples inherited Linez coats when the texture
toggle is on. The geometry API preserves `textureBall`: `-1` fill selects the
start ball, `-2` selects the end ball, and an explicit palette color exports
`null`. Matching RGB values do not imply texture inheritance. Base and added
connections retain this metadata. Other negative fill selectors remain outside
the bounded asset adapter. Older models without `textureBall` keep flat lines.

Only an inherited endpoint with a texture and color index 10..149 supplies a
coat. `bodyTextureRequests(model,{lineCoats:true})` includes these sources even
when the endpoint does not have a ball-circle texture trace. The preview fails
explicitly on missing or malformed required pixels; it does not substitute a
flat fill. Existing swatches already contain the native shade-table and byte
remapping, which the line loops share with normal circles. They must not be
remapped again.

Each connector samples the center of the repeated **256-by-256** native tile,
using its entire fuzzy bounding rectangle:
`x=trunc((256-width)/2)`, `y=trunc((256-height)/2)`. Source texels retain their
original resolution, bottom-up tile orientation and repeat period. This is a
rectangular crop, not the ball's square/rotated placement; endpoint rotation
does not move the line coat. The adapter rejects windows exceeding the tile
rather than stretching them. Native code logs and skips such oversized lines.

Mode `0` keeps side colors, uses only the left color for rows of width 1..2,
and samples the interior at its actual X coordinate. It does **not** inherit
the ball mode-zero one-texel displacement. Mode `1` overlays the existing
straight, unfuzzed sides after the textured fill. Flat/textured toggles rebuild
line pixels without regenerating fuzz, and replay returns identical pixels.

Tests cover odd/even crops, non-dividing 3-by-5 repeat images, the full
256-pixel width, fuzzy thin rows, both outline paths, source selection,
line-only coat requests, missing sources, and cache invalidation. The all-breed
browser regression checks **1,914 coated connectors across all 32 breeds**,
including every eligible connector's sampling window and **164,615 unoutlined
connector texels** compared directly with the selected source swatches. Calico's
head-interior no-leakage check remains unchanged and passing.

Checksum-pinned evidence: inherited endpoint selection at `0x45a823`;
texture/color eligibility and shared `XTexture::SetRemap` at
`0x45a8b0..0x45a8c7`; window-size guards at `0x46877d..0x4687da`;
centered rectangular crop at `0x46894f..0x46899f`; mode-zero interior source
offset at `0x468a25`; bottom-up row progression at `0x468d0f..0x468d2f`.
Dynamic palette/lighting state and special actor color overrides remain
outside this preview. Opt-in connecting-line viewport clamping above recenters
the same sampling window after modifying the vertices.

#### Native definition palette aliases

The shared importer applies the native LNZ initialization aliases
`0 -> 244`, `255 -> 245`, `8 -> 248`, and `9 -> 7` to base-ball and added-ball
fills/outlines and all three explicit connecting-line colors. Ball and explicit
line `colorIndex` values contain the initialized native index, matching their
RGB colors. Line selectors `-1`/`-2` still inherit their start/end ball, and
absent outline/edge sentinel `-1` stays absent. Already initialized saved
indices are unchanged. Invalid source indices and missing resolved palette
entries fail explicitly, rather than falling back to an unrelated color.

This reuses the definition aliases already used for eyelids and paintballs.
Paintball numeric source fields remain raw for their existing marking adapter.
The later runtime circle aliases (`255 -> 244`, `0 -> 245`, `8 -> 7`,
`9 -> 248`) are a distinct stage; runtime color snapshots are not passed
through the definition conversion.

Read-only, checksum-pinned native evidence covers the added-ball fill/outline
blocks at `0x470cbb`/`0x470cf3`, base-ball blocks at `0x471543`/`0x471583`,
and the line initializer's three alias blocks at `0x472d18`, `0x472d47`,
and `0x472d76` (called through `0x4712ec -> 0x472a80`).

All **32 stock breeds contain 840 raw-zero added-ball outline fields**.
The correction changes **488 outline RGB fields across 19 breeds** from
white to native black; the other 13 palettes already have black at index zero.
It intentionally improves default previews as well as seeded preparation.
The 128-output regression checks both the corrected digest and exact recovery
of the old digest by restoring only those outline fields, preserving all
other geometry, materials, age metadata, and output shapes.

Regressions cover all 256 source palette entries on balls and lines,
sentinels, endpoint inheritance, invalid inputs, and missing palette entries.
The actual HTTP-to-native-renderer path checks Calico balls 77/78 in two
frames: **four surfaces and exactly 28 outline pixels** change from white to
black, with identical dimensions, coverage, and every other pixel.
The stored-seed Scottie/Calico models now match all base/added outline colors
in the private Chip/Jester saved appearances; the originals remain unchanged.
This is a palette-initialization correction, not complete saved-appearance
regeneration, inheritance, or full engine parity.

#### Paintball definitions and native placement

Paintball pixel drawing is available through the experimental **Native clipped
paintball markings** checkbox in the texture inspector, off by default, and is
enabled by default for playable saved individuals and their appearance preview. It
requires native frame sizing and the native ball-surface pass. The geometry API preserves
all **483 supplied paintball definitions across 30 of the 32 breeds**, rather
than discarding them. Base-only texture models retain base-parent markings;
added-parent markings live in `attachments.paintballs` and are merged without
renumbering when attachments are enabled.

`paintball_specs` decodes the parent, size percentage, raw XYZ direction,
numeric fill/outline colors, fuzz, outline mode, color-group binding, texture
index and optional projection flag. The flag defaults to true; explicit zero
disables it and other signed integers enable it. Definition-time palette aliases
resolve `0 -> 244`, `255 -> 245`, `8 -> 248`, `9 -> 7`, while the source indices
remain available. Outline modes `-1`, `-3`, `-4` clear the parsed edge color.
Color-group bindings are preserved, **not dynamically resolved**.

The bounded `nativePaintballGeometry` helper recovers:

- Parent circle extent minus one as the sizing input; parents below four
  lookup pixels suppress markings.
- Integer percentage division and a placement radius of `trunc(parentSize/2)`.
  Direction normalization precedes component rounding, with half cases away
  from zero. Raw parent rotations precede optional head rotations, then actor
  yaw uses the native fixed-point XZ rotation before projection/culling.
- Default projection: nonnegative Z is culled, and diameter is scaled by
  `min(radius,-z)/radius`, with integer truncation. Results at most one pixel
  across are suppressed.
- Projection disabled: size is retained. Positive-Z offsets move to the rim
  using `(radius+z)/sqrt(x*x+y*y)`; a rear pole without any XY direction is
  suppressed. This is not a generic projected ellipse.
- An extent of `diameter+1`, centered with integer truncation. Returned bounds
  are local to the parent circle, before paint-circle fuzz clamping and
  parent-mask clipping; they are **candidates**, not visible pixel coverage.

`preparePaintballFrames(model)` uses native per-frame radii, parent fuzz caps,
raw rotations, head membership and aligned `motionFrames` yaw, retaining source row order and null entries
for suppressed candidates. Hidden parents do not produce candidates. This
read-only preparation helper accepts actor yaw from -128 through 128 and does
not execute a renderer or consume random samples. Its optional second argument
is the preview-camera angle in degrees: a separate floating-point XZ transform
with rounded pixel offsets, not a native camera-parity claim. The adapter accepts at most 512 markings,
512 parent balls, 256 frames and integer percentages 0..100. Malformed, sparse,
out-of-range and unsupported data fails explicitly.

Native drawing requires more than stamping the existing ball raster:
`PaintBallInfo::DrawIt` passes the **parent CircleRenderBlock** into the clipped
circle path. Parent outline insets and both circles' fuzzy row spans constrain
the result. Textured paintballs also retain their own angle offsets and add
parent texture offsets before clipping/placement.

`rasterNativePaintball` implements that clipped path, not a generic alpha-mask
stamp. It intersects the parent and child fuzzy spans, reduces the parent's
row margins by `max(outline-1,0)`, and protects the corresponding top/bottom
rows. One-pixel parent outline modes can be overwritten. Paint outlines `-1`
and integer thickness modes are supported; thick child outlines use their own
smaller fuzzy lookup and remain within the outer clipped span. Textured markings
use original-resolution, bottom-up coat pixels, advance the source X position
when left-clipped, and bypass the flat child-outline material.

`preparePaintballRendering` retains independent texture angles per marking.
Eligible drawn parents contribute their current texture offsets even when a
marking is subsequently back-face culled. Rectangle rejection precedes texture
rebasing; pre-placement angles are retained for exact replay. Markings are
composited in reverse per-parent definition order into the parent surface,
before existing endpoint-owned connector/whisker layering. Scrubbing, reloads
and flat/textured toggles use this fixed timeline rather than advancing state.
Paint-only coat colors are included in texture metadata; their PNGs are source
swatches, not pre-rendered marking masks.

The inspector reports imported definitions when disabled and nonempty marking
surfaces when enabled; these counts precede occlusion by other body parts.
The inspector defaults to static definition colors, **not live color-group
overrides**. The explicit zero-shade snapshot option below uses the same
immutable adapter as the programmatic preview.
Layered-highlight parents and unsupported paint materials fail explicitly.
Eye-parent markings are composited beneath the iris and lid. Iris-parent
markings are skipped by the separate native eye pass without requesting
their textures; standalone inspection with that pass disabled is unchanged.
The supplied breeds contain no iris-parent markings, so regression coverage
adds explicit ones to synthetic fixtures and the real Calico replay.
The saved-pet playroom and individual preview now enable the same clipped pass.
Actor texture orientation remains approximate; this integration does not
certify the original game's complete rendering or RNG sequence. Combined native
eye, shading and ordering passes still require their neutral preview camera.

Checksum-pinned evidence: parser/defaults/aliases and normalization at
`0x474230..0x4744db`; size and rounded offsets at `0x474640..0x4748c5`;
culling, front scaling and rear-rim bounds at `0x4748d0..0x474b2d`;
parent-owned draw call at `0x4596df`; parent clipping at
`0x474b53..0x474b5a` / `0x466920`; persistent angle addition at `0x458d9c`;
reverse traversal at `0x458dc2`; parent insets at `0x466a72`;
textured dispatch/source advancement at `0x466b56` / `0x466c58`;
post-head actor transform at `0x458c70..0x458c7d` through `0x458e00`,
using the fixed-point XZ kernel at `0x456080..0x4560af`.
Tests cover signed rounding, bounds parity, rear poles, head-transform order,
hidden/zero-sized parents, fuzz-capped sizing, attachment partitioning,
input failures and immutable all-breed frame preparation: **704 frames with
1,106 candidate bounds** in the animation-1 fixture. Raster tests additionally
cover exact synthetic masks, parent insets, fuzz caps, thick outlines, paint-only
sources, persistent offsets, ordering and replay. All-breed checks cover
**975 nonempty marking surfaces, 37,261 painted pixels and 20,400 exact coat-texel
comparisons** across those frames, with unchanged parent alpha coverage.
Markings change parent pixels in 21 breeds in this animation; not all imported
markings face the camera. Calico's opaque head interior still has zero leaked
cheek-connector pixels with painting enabled. JavaScript double
arithmetic is not an x87 numerical-parity certification.

#### Native color snapshots and paint color resolution

`web/color-state.js` adds **read-only, explicit-state probes**, not a live palette
controller. The visible preview still uses static definition colors.

`readNativeColorState(bytes)` accepts exactly `0xa44` (2,628) bytes from the
verified native color snapshot layout. It respects typed-array byte offsets
and returns detached arrays without modifying the source:

| Offset | Field |
|---|---|
| `0x000` | Four raw header/padding bytes, preserved without assigning unverified meanings. |
| `0x004` | Signed little-endian eyelid color. |
| `0x008` | 512 raw ball override-mask bytes. Nonzero values are not normalized. |
| `0x208` | 15 signed little-endian group colors. |
| `0x244` | 512 signed little-endian ball colors. |

The decoder preserves negative sentinels and inactive raw values; it does not
pretend every stored integer is an active palette index. The native snapshot
restore/capture loops at `0x457737`, `0x457751`, `0x4577fd` and `0x45781b`
pin the masks, table counts, strides and offsets.

`nativePaintballColor(definition, groupColors, parentShade)` requires all
15 signed group values and an explicit signed per-parent shade output.
It returns `{colorIndex, paletteIndex}` for later texture selection and RGB
lookup. Its recovered order is:

1. Reset from the original definition every draw (`0x4748b8`), applying the
   paint parser aliases `0 -> 244`, `255 -> 245`, `8 -> 248`, `9 -> 7`.
2. If the binding is nonnegative and its runtime group value is nonnegative,
   replace the color with that value (`0x458c82`). A negative group value falls
   back to the original definition, not the previous draw's override.
3. For color indices 10..149, add the parent shade with signed 32-bit wrapping,
   then clamp to the **lower and upper edges** of the original ten-color band
   (`0x458cbb`, `0x45b410`). For example, 65 plus 5 becomes 69; 65 minus 6
   becomes 60. Other color indices are not shade-adjusted.
4. Apply circle-render aliases to obtain the palette index:
   `0 -> 245`, `255 -> 244`, `8 -> 7`, `9 -> 248`.

Runtime overrides bypass the paint parser's alias stage. Thus an original
definition of zero resolves to palette 244, while a runtime group override of
zero resolves to palette 245. Nonnegative bindings above 14 and selected
colors outside 0..255 fail explicitly rather than imitating native out-of-bounds
memory access.

`tests/check_color_browser.py` checks all **483 markings across 32 breeds**:
explicit absent overrides and zero shade reproduce every exported static RGB
color. **13 markings in six breeds** also exercise override, shade and reset
probes. Unit tests cover all 14 shade bands, both clamp edges, signed overflow,
alias-stage differences, sparse inputs and immutable snapshot decoding.

`applyNativeColorState(model, bytes)` now restores an **explicit snapshot at
zero shade** into an immutable model for the existing preview pipeline:

- Nonzero mask bytes replace the corresponding base/added ball's numeric fill
  and resolved RGB. Inactive slots preserve the model's current fill, even if
  their stored raw snapshot value would not be a valid palette color.
- Added-ball metadata is updated both before and after attachment merging.
  Inherited line fills follow their selected endpoint; explicit line colors
  and outline colors are unchanged.
- Eye and iris RGB metadata follows the restored ball fills. A nonnegative lid
  color overrides the current lid. Any negative value restores the breed's
  original `eyes.defaultColorIndex`, not the last applied snapshot's color.
- The model carries the detached `nativeColorState`. Paint material preparation
  resolves its group colors from the **original** definitions with zero shade,
  without overwriting those definitions. Removing a group override therefore
  restores the original paint color, not the previous resolved value.
- Body, inherited-line and paint texture requests use the restored indices.
  The existing `/api/texture/<breed>?index=<index>&color=<color>` endpoint
  supplies requested remapped source pixels, including colors absent from the
  static swatch list. Missing sources still fail explicitly.

The adapter accepts the existing 245..256-entry palette bound and checks each
selected resolved entry. Nineteen supplied breeds have 255 entries; palette
aliases are resolved before indexing. Sparse metadata, mismatched attachments,
invalid active fills, missing default lid metadata and missing selected palette
entries fail explicitly.

The color browser regression verifies no-op restoration on all 32 complete
models, including attachments. An explicit Calico fixture additionally renders
restored body/added colors, inherited line coats, a group-bound paint coat and
the lid, then checks flat/textured toggles and nonsequential replay. A no-op
snapshot produces identical pixels to the ordinary native preview.

The texture inspector exposes this adapter under **Native color snapshot
(zero-shade probe)**:

1. Choose the matching breed, enable native frame sizing and native ball
   fills/fur, then select a standalone **2,628-byte color-state record**.
   This is not a `.pet` file. The record has no verified breed identifier;
   matching it to the chosen breed is the caller's responsibility.
2. File selection checks the byte layout locally and enables **Apply selected
   color snapshot**. **Load skeleton** validates the selected colors against
   the model and applies the snapshot. Paintballs and the eye pass retain
   their separate opt-in controls.
3. Unchecking and reloading restores definition colors while retaining the
   file for re-enabling. **Clear color snapshot**, changing breed, or reloading
   the texture catalog discards it. Pending reads and preview loads cannot
   restore a cleared or superseded selection.

The file remains in browser memory only: no upload, browser storage, save
changes, or automatic capture. Only ordinary GET requests for model metadata
and remapped textures go to the local server. Snapshot-selected swatches can
use colors absent from the static catalog; unavailable sources still fail
visibly rather than substituting textures. Browser regressions cover new
swatch requests, exact opt-out/re-enable/clear pixels, both native prerequisites,
wrong-size and invalid-color records, file/texture read errors, and delayed
file/preview completion across option and breed changes.

Native restore evidence: negative-lid fallback at `0x45771d`, original lid
capture at `0x46d9ab`, active-mask writes at `0x457771`, and line palette aliases
at `0x46881d`. The snapshot does **not** contain the parent shade array
(`XBallz + 0xa220`). Runtime capture and per-frame changing color-state
scheduling remain open. The separate prepared shading option below supplies
body/line/paint shades while preserving unshaded eye/iris/lid fills. The ordinary inspector
does not automatically load a snapshot or infer palette state from browser pet
saves; its default rendering remains static.

#### Stateful native parent-shade probes

The same [color-state module](web/color-state.js) now exposes
`createNativeShadeState()`, `stepNativeShadeState(state, frame)` and
`nativeShadedColor(colorIndex, shade)`. These are explicit research helpers;
**the inspector renders snapshots at zero shade unless the separate prepared
depth-shading probe is enabled**.

The recovered shade producer is part of the native depth-sort routine at
`0x458310`. Its shade table at `XBallz + 0xa220` is separate from the color
snapshot, as is its cached relative-depth table at `+0xaa20`:

- Initialization fills all 512 shades with zero and cached offsets with 9999
  (`0x453a4a`, loop bound at `0x453aeb`). The latter is an ordinary comparison
  value, not an unconditional first-update flag.
- Two nonnegative reference-ball indices and a nonzero depth denominator
  enable updates. The reference depth is their signed-short depth average,
  **truncated toward zero**, not floored.
- Base balls are eligible; an added ball additionally needs positive
  **group activity**, not a positive size. Disabled references, zero
  denominator and inactive added groups preserve prior state rather than
  clearing it. The activity table copies the group's current value from
  `XBallz + 0x988` (`0x454796`); it is distinct from added-ball own sizes.
- For an eligible ball, subtract the reference depth. Recompute only when
  `abs(offset - cachedOffset) > 10`. Exactly ten retains **both** the previous
  shade and cached offset. Changes in the scale/contrast inputs alone do not
  invalidate this depth-only threshold.
- The arithmetic is `6 * offset * (2.2 + 0.02 * contrast) / depthScale`,
  followed by signed half-away-from-zero rounding, clamping to `[-6, 6]`,
  and committing the new offset. Evidence covers the threshold at `0x45845a`,
  arithmetic at `0x458406`/`0x45847c`, round helper `0x45b320`, and clamp/cache
  writes at `0x45849f`.

The frame adapter requires every input explicitly:

| Input | Native source / bounded adapter contract |
|---|---|
| `depths` | 1..512 signed-short depths; native records are ten bytes, with depth at `+4`, through the frame pointer at `+0x544`. |
| `baseBallCount` | 1..256 base slots; at most 512 total slots. The stock 67-ball skeleton can have 445 additional slots. |
| `addedActivity` | One signed runtime group-activity value per additional slot, corresponding to the native array at `XBallz + 0x9cc`. |
| `referenceBalls` | Second and ninth `[Key Balls]` entries, at data fields `+0x878` and `+0x894`; negative disables updates, nonnegative must identify supplied depths. |
| `depthScale` | Full-width, unpadded Z span stored at frame field `+0x12c`; zero skips updates. |
| `contrast` | Explicit signed value read from data field `+0x3230` through `XBallz + 0x184`. Its higher-level runtime meaning is not inferred. |

```javascript
const initial = createNativeShadeState();
const shaded = stepNativeShadeState(initial, {
  depths: [0, 0, 11], baseBallCount: 3, addedActivity: [],
  referenceBalls: [0, 1], depthScale: 100, contrast: 0,
});
// The third shade is +1; initial remains unchanged.
nativeShadedColor(65, shaded.shades[2]); // { colorIndex: 66, paletteIndex: 66 }
```

Every transition returns detached 512-slot arrays, including skipped updates.
Sparse/misaligned data, out-of-range depths/state, and calculations exceeding
the supported signed integer rounding range reject without partial mutation.
The implementation uses JavaScript binary64 arithmetic; native floating-point
control-word changes are not modeled. Tests distinguish exact half values
from adjacent binary64 values rather than approximating rounding by adding
`0.5`.

`nativeShadedColor` centralizes the existing signed addition, ten-color-band
clamp and final circle aliases. Paint resolution reuses it **after** parser
aliases and group selection, preserving the previous zero-shade behavior.
Prepared shade states are tested through positive/negative paint-group probes,
all palette indices, strict threshold boundaries, cached-parameter changes,
disabled/added slots, signed-short extremes, immutable failure and replay.

Native consumers are not interchangeable: ordinary body and paint fills read
the parent slot (`0x4595ef`, `0x458c9a`), while both explicit and inherited
connecting-line paths truncate the **average of both endpoint shades**
(`0x45a7a2`, `0x45a83b`). Simply copying a shaded endpoint RGB to a line would
therefore be incorrect. Live depth/scale capture, exact global depth ordering
and native scheduling remain open. No guessed browser projection is fed into this state transition,
and no automatic shading is enabled in the inspector, pet saves or playroom.

**Prepared geometry input adapter.** `nativeShadeFrame(model, frame, contrast)`
in [texture-body.js](web/texture-body.js) now constructs the explicit input
above from a complete, natively sized Cartesian pose. It uses the same
omission/static-group rules as `nativeFrameBounds`, retains all ball indices
in its depth array, and requires an explicit signed contrast value. Native Z
extrema are updated at `0x456d2f`; their unpadded full-width difference is
stored at `+0x12c` at `0x456e42`, before any browser projection. Zero spans,
zero-radius included balls, extrema beyond signed-short range, and the
native `+/-9999` seeds are preserved.

The exporter provides `model.shading.referenceBalls`. Native parsing resets
all ten keys when a `[Key Balls]` section is present (`0x48aff0`), so a partial
breed override does not retain missing master keys. Supplied cats normally
use `[6, 3]` and dogs `[50, 49]`. **Bunny explicitly overrides the ninth
reference to `-1`**, yielding `[6, -1]` and disabling shade updates; it must
not inherit the ordinary cat value.

Supported group-0 attachments supply activity `1`, and inactive groups supply
`0`. These are sign-equivalent activity probes, not captured native group
percentages. A zero-size active attachment can affect the depth span and
receive shading; an omitted active ball is excluded from bounds but remains
eligible for shade updates. Positive-size inactive attachments remain
ineligible. No activity is inferred from a rendered radius.

```javascript
let shades = createNativeShadeState();
const shadeFrames = preparedModel.frames.map((_, frame) => {
  shades = stepNativeShadeState(shades, nativeShadeFrame(preparedModel, frame, 0));
  return shades;
});
```

Here `0` is an explicit contrast probe, not an inferred live runtime value.
The adapter rejects incomplete attachments and unapplied script motion/glue.
Browser checks cover all **32 breeds / 704 frames**, immutable inputs and
exact state replay; 31 breeds produce nonzero shade state, while Bunny keeps
its untouched zero/9999 state.

**Prepared material timeline (opt-in).** `prepareNativeShading(model, contrast)`
in [texture-body.js](web/texture-body.js) prepares detached frame materials
after geometry and any explicit color snapshot. The inspector exposes this
as **Prepared native depth shading (contrast 0 probe)**, off by default.
It requires complete breed details, native frame sizing and native surfaces.
Uncheck it and load the skeleton to restore the unshaded preview exactly.

- Ordinary body fills use their own shade, even when a snapshot mask is set.
  The native body bypass compares **eye-parent IDs**, not masks
  (`0x4593f2`, `0x4595d3`). Eye/iris/lid fills retain their unshaded colors;
  paint on an eye parent still uses its parent's shade.
- Lines shade the raw fill or raw inherited endpoint color using the truncated
  endpoint average. Either endpoint's nonzero mask forces inheritance even
  for an explicit line fill (`0x45a784`): raw selector `-1` chooses the start,
  all other supported selectors choose the end (`0x45a823`).
- Paint resolves original parser aliases, snapshot groups, then parent shade.
  Body/line/paint outlines remain unchanged. Inherited line coats follow the
  selected endpoint's original texture and the line's averaged color.
- Remap requests cover every prepared frame, retain original texture
  dimensions and the **64-source limit**, and reject missing sources explicitly.
  Geometry, persistent texture offsets and fur lookup tables do not change.
  Nonsequential scrubbing and texture toggles replay the same pixels.

All **704 material frames** across 32 breeds are checked against the shade
timeline, with a measured maximum of **53/64 requested sources** for animation
1. Actual Calico coats are rendered with and without an explicit snapshot.
Synthetic tests check exact body/line/paint texels, flat colors, dimension
mismatches and preparation order; browser controls test prerequisites,
replay, exact opt-out, failed remaps and stale-load cancellation. Bunny's
missing COTTONGREY source remains an explicit error, not a substituted coat.

This is a fixed prepared timeline at explicit contrast zero, not a captured
live contrast/state schedule. It requires the neutral prepared camera and
does not implement native global depth/RNG scheduling, per-frame changing
snapshots or playroom integration. It does not modify pet saves.

#### Native outline modes and layered highlights

The surface pass reads each ball's existing `outline` and `outlineColor`.
These are not interchangeable Canvas strokes:

| Mode | Recovered behavior |
|---|---|
| `-1` | Normal fill, without a border. |
| `0` | Replace each scanline's leftmost pixel with the outline color. The remaining texture starts at the original first texel, shifting that row's coat pixels right by one. |
| `-2` | Replace each scanline's rightmost pixel; texture starts at the normal first texel. |
| `1` | Outline both ends of every row. Texture starts one texel into the row. The native one-pixel textured case writes two edge pixels; its flat-color counterpart writes one. |
| `2` and above | Use inset `mode-1`. Top/bottom caps are entirely outline. Interior rows use a smaller circle's width and its own fuzzy lookup, not a smooth concentric stroke. An inset consuming the whole circle produces only outline color. |
| `-3` | Fixed-palette layered highlights, used by supplied noses. Draw the base with palette 244, then seven smaller offset circles using indices 27, 20, 19, 17, 14, 12 and 10. Child circles use zero fuzz, no texture and normal fill. |

For thick outlined rows, the left border starts from
`innerOffset - outerOffset + inset`. The native branch first raises values
below one to one, otherwise caps them to `outerWidth - innerWidth`; the right
border receives the remainder. Independent inner/outer fuzzy offsets can
therefore make the two sides asymmetric. No extra randomness is consumed.

The highlight rectangle first shifts up/left by `trunc(width/10)` and insets
by `trunc(width/5)`. Before each of the seven layers it shifts up/left by
`trunc(width/12)` and insets by `trunc(width/6)`. Each calculation uses that
stage's current integer width. Layers with an extent at most one are not drawn.
The parent still applies its fuzz-dependent size cap before this material runs.
Tests compare the resulting pixels against an independent signed
multiply/shift oracle for the native division instructions.

Texture orientation updates precede material dispatch. A fully opaque thick
outline or a highlight material does not initialize texture sampling, so it
must **not** rebase the accumulated texture angles. The optional per-frame
sampling gates in `rawOrientationTrace` retain basis/angle advancement while
skipping sampling/rebasing; this is distinct from zero-radius frames, which
skip basis advancement too. Ordinary callers retain the previous behavior.
`nativeBallSize` reports `samplesTexture` for this purpose.

`rasterNativeBall` defaults to mode `-1` for existing explicit normal-fill
callers. Other modes require their relevant outline color or palette data.
Highlight palettes must contain the used indices through 244, with at most
256 entries. Mode `-4` belongs to the separate eyelid path and is rejected here;
positive modes whose doubled inset would overflow signed 32-bit arithmetic
are also rejected. Invalid metadata fails before body rendering rather than
falling back to a normal circle.

Checksum-pinned evidence covers the mode table at `0x467764`, side-specific
fills at `0x465a70`, thickness and fuzzy-inset clamping at
`0x4660de..0x46640c`, the textured/flat tiny-row difference at
`0x4661e6`/`0x4666be`, and highlight parameters/geometry at
`0x467360..0x4674fb`. Texture setup at `0x459687` precedes material dispatch
at `0x4596ae`; the thick-outline all-border branch bypasses sampling
initialization at `0x46617c`.

Known visual follow-ups: **Bunny's ears** and **Pig's nose** still need work.
These are user-reported, nonblocking fidelity issues; their causes have not
yet been isolated. They are tracked separately from Bunny's missing
`COTTONGREY` texture rather than assuming that one explains the other.

#### Native frame sizing at neutral scale

The BDT frame data continues after its 14-byte header and ten-byte base-ball
records. At `frameOffset + 14 + baseBallCount * 10`, a signed-short count is
followed by that many `(baseBall, sizeDelta)` signed-short pairs. The count,
indices and exact frame boundaries are validated; malformed or unexplained
trailing data fails explicitly. All supplied animations have this layout:

| Species | Animations | Frames | Frames with size changes | Size-change records |
| --- | ---: | ---: | ---: | ---: |
| Cat | 493 | 16,040 | 9,047 | 36,905 |
| Dog | 445 | 13,457 | 13,454 | 36,659 |

The default **Neutral** profile reconstructs size arithmetic at **ball scale 256/256**,
with **neutral fatness 50 by default** and **zero eye-expression size offsets**.
The native fatness control can change the Thin/Fat contribution described below.
Breed `[Default Scales]` supplies the factors for **Breed defaults** and the
adult endpoint of the age-scale profile below. Neutral and Breed defaults
do not apply age interpolation or other actor-dependent scale channels.
The existing Canvas preview scale of 0.75 is applied afterward; it is not
folded into native integer quantization.

1. Start from BHD integer size, applying enabled head/feet BHD enlargement
   first, then add the breed size offset with signed-32-bit arithmetic.
   `[Ball Size Override]` replaces that offset, not the BHD size.
   Non-neutral fatness adjusts that offset before this addition.
2. Calculate the initial radius as `signed16(imul(diameter, 256) >> 9)`.
   `[Draw Small Balls]` defaults to 1: before short storage, a positive
   diameter whose calculated radius is nonpositive is forced to radius 1.
   A zero section value disables that correction.
3. Each frame record **replaces** its ball's radius using original diameter
   plus that record's delta. Duplicate rows are sequential last-wins writes,
   not accumulated deltas. Every frame starts from the baseline again.
4. Group-0 added balls initially use their own size by the same half-size
   calculation, including their own Thin/Fat adjustment when active.
   Inactive groups have zero own size and remain hidden.
   An added size reference replaces its radius with
   `signed16((imul(ownSize, 256) >> 8) + referenceRadius)`.
   Thus referenced own size is a **full radius offset**, not half an offset;
   this replacement ignores the added ball's own Thin/Fat adjustment.
   References read the base radius after frame changes but **before clamping**.
5. Finally clamp every stored radius to **0 through 64**, as the native code
   does. This is recovered rendering behavior, not a fallback for invalid
   texture sizes; malformed metadata and unsupported sampling still fail.

For example, base radius 18 plus referenced own size 4 becomes radius 22;
without a reference, own size 4 becomes radius 2. An unclamped base radius
100 with own offset -50 produces added radius 50, while the base then clamps
to 64. Clamping the reference first would incorrectly produce 14.

The preview stores aligned `frameRadii`, requests coats for balls visible in
**any** frame, and uses the current radius for circles, connecting spans and
texture windows. Sampling diameters vary per frame without resetting texture
angles. Zero-radius frames skip sampling and preserve the previous visible
basis and angle state. Backward scrubbing reconstructs the same images from
precomputed traces; only current-frame sampled surfaces are cached.
The prototype ground shadow and Canvas coverage/depth rules remain approximate.

Read-only native evidence:

- `XBallz::DoDynamicBallSizeMods`, `0x457010..0x45718c`: trailer lookup,
  per-record radius replacement, eye offsets, added references and final clamp.
- Initial radii and the call into that routine:
  `0x456bc9..0x456c07`, `0x456c58..0x456c67`.
- `XBallz::InitAddedBallz`, `0x453fe0..0x4540d0`: group-0 own sizes
  copied from `Linez + 0x15134`; inactive-group own sizes zeroed.
  `SetFatness(50)` copies unmodified breed offsets at `0x456f30..0x456fe8`.
- `[Draw Small Balls]` descriptor `0x640cd0`, field `+0x323c`,
  default 1 at `0x46e9d8..0x46ea0d`.
- Add Ball optional reference field `+0x34`, default -1:
  `0x470b2e`, parsing/global-reference flag at `0x470c9a..0x470cb4`.
- The zero-radius draw guard at `0x45946d..0x45947f` skips
  `SetBallTextureInfo` at `0x459687`, so hidden-size frames do not advance
  that ball's stored texture basis or angles.

No new runtime imports are needed: the frame trailers were already present
in the project-local source resource bundle.

#### Explicit native actor rotations

`prepareBodyModel(base, {actorRotations})` accepts one explicit
`{yaw, pitch, roll, tilt}` snapshot per animation frame. All four fields are
required. Numeric angles are integers from **-128 through 128**, in native
256-units-per-turn units; `tilt` additionally accepts `"auto"` to resolve the
native value as described below. Omit the option to retain the existing neutral behavior.
These are actor transforms, **not an editor/preview camera**:

| Field | BallState offset | Ordered coordinate stage |
| --- | --- | --- |
| `yaw` | `0x40` | XZ |
| `pitch` | `0x48` | XY |
| `roll` | `0x44` | YZ |
| `tilt` | `0x4c` | A second, separate YZ stage |

The field names follow the controller inventory, not conventional Euler-axis
names. Do not replace this with head rotation (XY, YZ, XZ), reorder the stages,
or combine roll and tilt: each nonzero stage performs its own signed-32-bit
products and arithmetic shifts. `rotateNativeActorPoint` implements those
stages in `web/texture-orientation.js`.

Geometry is built in the existing anatomy/Move/attachment/Project Ball/head
order, then scaled, actor-rotated, and finally stored as signed shorts.
In particular, scaled coordinates must not wrap to shorts before actor
rotation. Radii, original animation rotation bytes, and omissions are
unchanged. Static inactive attachment placeholders remain hidden.

Prepared models retain detached `actorRotationFrames`. The same snapshot
rotates coat bases **after** raw animation and head orientation, both eye
bases **before** averaging, and paintball directions **before** projection
and clipping. Connecting lines and whiskers use the transformed coordinates.
Native bounds, shading and depth order are prepared from those coordinates;
they do not apply a second rotation. Hidden/zero-radius texture history and
backward scrubbing retain the existing behavior.

`prepareNativeGroupTimeline` also accepts `actorRotation` in every frame
snapshot. Either omit it from the entire timeline or provide every snapshot;
partial timelines fail. Rotation follows point scaling and precedes short
storage and depth sorting. Inactive visited slots retain the preceding
rotated Z local, while unvisited scratch tails remain untouched.

This contract cannot be combined with the older unapplied
`motionFrames`/`frameGlueBalls` timeline or reapplied to already prepared actor
geometry. Prepared `actorRotationFrames` always contain resolved numeric tilt,
never `"auto"`. Coordinate-only scale offsets and auxiliary rotations use the
separate explicit contract below; automatic playroom scheduling is **not** inferred.
Out-of-range swing outputs fail rather than being silently normalized.
The existing restrictions on non-neutral preview cameras remain.
No new inspector control or default playroom behavior
is enabled by this API.

Read-only native evidence:

- `GetCartesianCoordinates`, `0x456b3a..0x456bc4`, scales signed coordinates
  and passes fields `0x40/0x48/0x44/0x4c` to `0x456070`.
  Short writes follow at `0x456c17..0x456c2e`.
- `0x456070..0x456168` performs XZ, XY, YZ, YZ with distinct conditional
  branches, fixed-point products and arithmetic shifts.
- `RotateBallPoint`, `0x456420..0x4564a5`, applies raw rotation, optional head
  rotation, then the same actor fields. Texture-basis calls are at
  `0x4587e7`, `0x4587f6` and `0x458805`.
- Eye up/across bases use that same helper at `0x459e33`, `0x459e5a`,
  `0x459ecd` and `0x459ef4`, before averaging at `0x459e6e`/`0x459f0b`.
- Paintballs apply head rotation at `0x458c6b`, then the actor wrapper
  `0x458e00` at `0x458c7d`; that wrapper preserves the same field order.

Regression coverage includes an independent BigInt arithmetic oracle,
scale/short-overflow ordering, a swing-output-to-geometry fixture, inactive
group state, coat history, eye/paint transforms, rejected mixed contracts,
and combined material pixel replay. The isolated Edge head-orientation check
also verifies **1,408 geometry frames across all 32 breeds**, plus **17 Calico
frames** with original coats, lines, eyes, markings, shading and depth order.
These establish the bounded implementation contract, not original-game
capture parity or a complete live actor renderer.

##### Native automatic tilt

Use `tilt: "auto"` in a body or group-frame actor snapshot to reconstruct
`0x4562a0`, rather than supplying the final BallState `0x4c` value. Numeric
tilt remains the forced-value path and does not read tilt metadata. Automatic
and explicit frames may coexist in one timeline; there is no change to
existing callers that omit actor rotations.

Texture-model responses now expose `actorTilt: {base, referenceBall}`.
The verified native constructor initializes `base` to **-7**. The reference
is the second `[Key Balls]` entry, with the existing master/breed replacement
semantics; a missing entry stays negative rather than becoming ball zero.
Stock references are cat ball 6 and dog ball 50. The decoder shared by breed
and copied-pet texture models provides this metadata from local resources.

`nativeActorTilt(base, yaw, referenceRotation)` implements the calculation:

1. A zero base returns zero before reading yaw or the reference rotation.
2. A negative reference key uses yaw alone. Otherwise rotate **`(0,0,100)`**
   using that ball's current raw rotation bytes, without head, actor, point-scale
   or camera transforms. The 100-unit vector matters because integer stage
   rounding differs from a unit or 256-unit orientation basis.
3. If X and Z are both zero, the additional heading is zero. Otherwise use
   `roundHalfAway(atan2(X,Z) * 256 / (2*pi))`.
4. Add this heading to yaw with signed32 wrapping, then normalize the angle.
   Let `distance = abs(angle > 0 ? 64-angle : angle+64)`.
5. Return signed32 **`base - trunc(distance/10)`**. The baseline is not a
   multiplier or a percentage.

For base -7 with no reference rotation, yaw 0/32/64/96/128 produces
tilt **-13/-10/-7/-10/-13**. The negative correction is intentional.
In a rounding-sensitive fixture, raw bytes `(-64,7,-33)` rotate the 100-unit
vector to `(11,-98,12)` and produce heading 30; a 256-unit basis would give
31 and the wrong tilt at yaw -85.

Body preparation resolves auto tilt after secondary/raw-pose composition and
before scale/actor rotation. Group timelines use each snapshot's current raw
pose, not the model's older rotation inventory. The resolved snapshot is then
shared by geometry, coats, eyes and paintballs. Missing metadata, unsafe
references, malformed raw rotations or final angles outside the supported
range fail explicitly. Zero-base and forced-value gates do not require unused
reference inputs.

Native landmarks cover the -7 initialization (`0x453afb..0x453b0b`),
BallState `0x50` forced-tilt gate and result write (`0x456a72..0x456a8c`),
zero-base/reference gates and raw vector (`0x4562a4..0x456306`), heading
normalization and signed divide-by-ten correction (`0x4563c0..0x45641d`).
The 2*pi divisor is initialized at `0x453e30` from `0x5a9490`.
Tests include native arithmetic/overflow, reference reset semantics, missing
inputs, mixed forced/auto frames, all-breed geometry and Calico material replay.
This recovers tilt derivation, not a live actor scheduler or full BallState
cache/write-back integration.

##### Native coordinate modifiers

`prepareBodyModel` accepts an optional `coordinateTransforms` array with one
explicit snapshot per frame:

```js
{
  scaleOffsets: [64, -32, 48],
  auxiliaryRotation: { yaw: 16, pitch: -8, roll: 4, tilt: 2 }
}
```

Offsets are signed 32-bit **fixed-point factor additions**, not percentages or
translations. Auxiliary angles use the same bounded integer range `-128..128`
and XZ/XY/YZ/YZ order as primary actor rotations. Auxiliary tilt must be numeric;
`"auto"` belongs only to the primary actor contract. Omitting the timeline
preserves existing behavior; explicit zero offsets and zero angles are neutral.

After anatomy, Move, attachments, projections and head rotation:

1. For each axis, add its offset to the uniform point factor with signed32 wrap.
   The uniform factor is 256 when scale preparation is off, otherwise the
   selected adult/age-dependent point factor.
2. Multiply each signed-short coordinate by its axis factor, wrap the product
   to signed32, then arithmetic-shift right by eight.
3. Apply the auxiliary rotation, then the primary actor rotation if supplied.
4. Store the final coordinates as signed shorts. Do not truncate between these
   stages or merge their separately rounded rotations.

`transformNativeActorPoint(point, pointScale, transform, actorRotation)` exposes
this arithmetic without the final short write. Both transform arguments default
to `null`. Prepared models contain detached `coordinateTransformFrames`.
`prepareNativeGroupTimeline` accepts the same object as `coordinateTransform`
on **every** frame snapshot, alongside its existing explicit `pointScale`.
Visited inactive slots retain the preceding transformed Z local; unvisited
scratch tails stay untouched. Static body previews retain their all-axis hidden
sentinel. Partial, malformed, duplicate and legacy motion/glue-mixed timelines
fail explicitly.

These modifiers affect **coordinates, not material orientation bases or radii**.
Coats, eyelid bases and paintball directions still use raw/head/primary actor
rotation only. Centers, lines, projected eye positions, bounds, shading and
depth order consume the resulting geometry. Automatic primary tilt still reads
the raw reference-ball rotation, not modified coordinates.

Read-only evidence: `0x456a8f..0x456aa9` adds BallState offsets `0x08/0x0c/0x10`
to uniform factor `0x14`; `0x456b3a..0x456b7b` multiplies and shifts.
The auxiliary nonzero gate is at `0x456aa9..0x456adf`; the call at `0x456ba7`
passes `0xa4/0xac/0xa8/0xb0` before the primary call at `0x456bc4`.
`RotateBallPoint` and the paintball wrapper use only the primary fields, as
described above, rather than these auxiliary fields.

Regression checks cover independent BigInt overflow arithmetic, stage ordering,
age/head composition, unchanged radii/material bases, inactive group history,
snapshot isolation, invalid contracts and Fudger channel outputs
14/15/16 and 39/40/41 reaching prepared coordinates. The isolated Edge check
includes these modifiers in all **1,408 geometry frames across 32 breeds**
and **17 Calico material frames**, with backward/toggle replay.
This is an opt-in prepared-frame API, not automatic BallState scheduling,
cache/write-back integration or proof of original-game visual parity.

##### BallState-to-geometry bridge

`readNativeTransformState(snapshot)` reads an explicit `0x134`-byte
`Uint8Array`, including views into a larger buffer. It returns detached values:

- `pointScale` and `ballScale` from signed dwords `0x14` and `0x3c`.
- `headRotation` from the existing look-state reader (`0x54/0x58/0x5c`).
- `actorRotation` from `0x40/0x48/0x44/0x4c`, and `forceTilt` from byte
  `0x50` (**any nonzero value** is true).
- `coordinateTransform`, containing signed axis offsets `0x08/0x0c/0x10`
  and auxiliary angles `0xa4/0xac/0xa8/0xb0`.

Like the look-state reader, this preserves signed stored values without
clamping, normalizing or validating renderer angle ranges.

`prepareNativeBallStateTimeline(model, input)` connects these outputs to
`prepareNativeGroupTimeline`. It accepts the same initial group `state`,
`geometry`, `projections` flag and aligned frame inventory. Each frame supplies
`{ballState, commands, pose, sizing, forceReset}` instead of explicit transform
fields. Omit `sizing.scale`: the bridge reads the ball scale from BallState.
Explicit `pointScale`, `headRotation`, `actorRotation`, `coordinateTransform`
or `sizing.scale` overrides are rejected rather than given implicit precedence.

With force byte zero, stored tilt is ignored and the existing raw-reference
automatic tilt calculation runs. Otherwise stored tilt is used unchanged,
without requiring auto-tilt metadata. The usual renderer angle limits still
apply to consumed/resolved angles; auxiliary tilt is always an explicit value.

The result includes the existing `{model, state, geometry}` plus detached
`ballStates`. Only automatic-tilt dword `0x4c` is rewritten in these returned
snapshots. Forced tilt, control bytes, resource IDs, bounds and unknown fields
are preserved. Input snapshots and group data are not mutated, including when
a later frame fails validation. This is **transform write-back**, not a complete
native frame-buffer or BallState serializer.

For a caller-owned single-frame geometry cache provider:

```js
function computeGeometry(workingState) {
  const result = prepareNativeBallStateTimeline(singleFrameModel, {
    ...groupInput,
    frames: [{ ...frameSnapshot, ballState: workingState }],
  });
  const bounds = nativeFrameBounds(result.model, 0).computed;
  workingState.set(result.ballStates[0]);
  return { bounds, points: result.model.frames[0] };
}
```

`NativeFrameBoundsCache.queryGeometry` owns bounds publication at
`0x104..0x110`; the bridge does not preempt it. The cache snapshots its key
before this callback, so automatic tilt write-back can cause the following
query to miss once more. Hits do not recompute or replay tilt writes.
Callers must supply established pose/group inputs, retain group outputs as
appropriate, and invalidate the owner cache when external resources/group
data change. Do not hide controller scheduling inside a miss-only callback.
Resource/frame selection, anatomical pose construction, live scheduling and
full geometry-cache lifecycle ownership remain explicit. Eye-size offsets can
be supplied directly or read from state through the opt-in path below.

Tests cover byte-view offsets, signed fields, nonboolean force flags,
forced/automatic tilt, rejected overrides, failure isolation, controller outputs
reaching coordinates/radii and real cache miss/hit/invalidation behavior.
Isolated Edge checks compare the bridge against explicit group preparation for
**704 frames across all 32 breeds**, including resolved state outputs and input
preservation. Existing body/material replay checks remain enabled. This does
not enable a new UI mode or establish original-game capture parity.

##### Native eye-size state offsets

`prepareNativeBallStateTimeline(model, input)` accepts
`input.eyeSizesFromState: true` to derive the two eye-radius adjustments from
each frame's BallState. Omit `sizing.eyeOffsets` when enabling this flag;
explicit overrides are rejected, including an explicitly undefined property.
The flag defaults to **false**, preserving the existing explicit-offset API.
It must be boolean. This does not change static body preparation or inspector
defaults.

`readNativeEyeSizeOffsets(model, snapshot)` exposes the same mapping:

| Native order | Target key | BallState field | Fudger channel |
|---|---|---|---|
| First | `model.eyes.right.ball` | `0x6c` | 19 |
| Second | `model.eyes.left.ball` | `0x68` | 20 |

It returns detached `{ball, delta}` rows, using each field's **low signed
16-bit word**. The upper words are not size inputs, even though controllers
store full dwords. Negative eye keys remain disabled rows; missing, fractional
or out-of-inventory keys fail instead of becoming ball zero. The reader accepts
byte-offset views of a complete `0x134`-byte state.

The existing native radius pipeline adds these words **after** frame-size
record replacement, without multiplying the eye offsets by the ball scale.
Each addition wraps to a signed short. Referenced added balls then inherit
the still-unclamped base radius, followed by the final 0..64 radius clamp.
Shared eye keys receive both additions sequentially. Iris radii and Cartesian
coordinates are not directly adjusted. Rendered eye coverage, bounds, shading
extent and attachment radii consume the updated sizes.

The bridge preserves eye-size state bytes, including unused upper words.
Changing any of those bytes still changes the native cache key: an upper-word
change can therefore cause a cache miss without changing geometry or radii.
Automatic tilt remains the only field written into the returned state copies.

Read-only evidence at `0x4570b6..0x4570dc` selects descriptor keys
`0x8a0/0x8a4`, skips negative keys and adds words from `0x6c/0x68`.
Frame records precede that block; reference inheritance starts at `0x457106`
and final radius clamping follows at `0x457145`.

Tests cover signed-word overflow, high-word independence, negative/shared
keys, explicit-offset opt-out, conflict rejection, pre-clamp attachment
inheritance, cache invalidation and channels 19/20 reaching native eye pixels.
The all-32-breed check exercises **704 state-driven frames** with asymmetric
eye offsets and nonzero unused upper words against explicit radius preparation.
Live eye-controller scheduling remains caller-owned; this is not a complete
original-game visual-parity claim.

##### BallState eye playback

`BaseTexturePreview` accepts an optional `eyeBallStates` array containing one
complete `0x134`-byte `Uint8Array` per prepared geometry frame. It reuses
`readNativeLookState` to decode current eyelid closures/slants and iris gaze
mode/X/Y, enabling the eye pass without constructing separate manual timelines:

```js
const preview = new BaseTexturePreview(prepared.model, pixels, {
  fur, lineFur, paintballs: true,
  eyeBallStates: prepared.ballStates,
});
```

Request the corresponding textures with `bodyTextureRequests(prepared.model,
{lineCoats: true, paintballs: true, eyePass: true})` before constructing the
preview. Native iris coats and iris-parent paint remain excluded. The native
ball/line surface requirements for prepared depth ordering still apply.

The option defaults to `null`; existing `eyelids`/`gaze` callers and UI behavior
are unchanged. Non-null manual eyelid or gaze settings cannot be combined with
`eyeBallStates`. Sparse, incomplete or frame-count-mismatched arrays fail
before drawing. Byte-offset views are accepted, and decoded values are detached
at construction: mutating the input bytes or replacing timeline entries later
does not alter the prepared preview.

This consumes **current eye outputs**, not controller targets. Closure
overshoot reaches the existing draw-time clamp. Gaze modes retain animation,
add explicit offsets, or center the iris; unused mode-0/mode-2 X/Y values are
not clamped or interpreted. Unsupported slants, gaze modes and active offset
ranges still fail at the existing renderer validation boundary.

Only eye-expression and gaze fields are consumed here. Head/actor rotations,
point/ball scales and optional eye-size offsets must already be reflected in
the supplied geometry, for example through `prepareNativeBallStateTimeline`.
They are not applied a second time. The option also works with the baseline
eye raster when native surfaces and prepared native ordering are absent.

Tests compare direct state playback with explicit decoded timelines, verify
open/closed pixels and Fudger outputs, input isolation, rejected combinations,
native iris dispatch and backward/flat-textured replay. The isolated Edge
check also compares all **17 Calico material frames** pixel-for-pixel with
manually decoded closures/slants/gaze, alongside the existing all-breed geometry
checks. Automatic controller scheduling and live playroom integration remain
separate work.

#### Breed default scale profile

Enable **Apply native frame sizing**, then select **Breed defaults** to apply
the adult breed definition's `[Default Scales]`. The API exposes these as
`scales: {points, balls}`. Missing or empty sections default to **100, 130**;
nonempty sections require two signed-32-bit integer lines (stock trailing
text annotations are supported). Poodle and Pig
use those defaults; Bunny uses 85/85 and Sheepdog 150/175.

These are **fixed-point factors divided by 256, not percentages**. The neutral
profile deliberately retains 256/256 factors for both coordinates and balls.
Breed defaults can therefore make a pet substantially smaller than the earlier
neutral preview. The Canvas zoom stays at 0.75 rather than compensating for this.

After anatomical adjustments, Move, base Project Ball, attachments and the
added-endpoint Project Ball pass, each active XYZ component becomes
`signed16(imul(component, points) >> 8)`. The signed shift rounds negative
products downward; signed-32-bit multiplication overflow and final short
wrapping are preserved. Inactive added groups bypass scaling and retain the
inspector's hidden sentinel coordinates. Project Ball involving inactive
groups remains explicitly unsupported.
Native code resets their X/Y to `0x5000` and leaves Z as scratch state;
the inspector consistently uses `0x5000` for all three hidden components.
Raw rotation bytes are unchanged.
For radii, replace 256 with `balls` in both multiplication stages documented
above. Scaling already-quantized or clamped radii would be incorrect.

Native evidence:

- `[Default Scales]` descriptor `0x640ddc` binds `Linez+0x118fc` (points)
  and `+0x11900` (balls). Defaults are written at `0x46eb20..0x46eb26`,
  independently confirmed at `0x486a05..0x486a0b`.
- Direct assignments at `0x4ec4e8..0x4ec50b` place those factors in
  `ScriptSprite+0x31cc/+0x31f4`, equivalent to current `BallState+0x14/+0x3c`.
  `UpdateFudgers` at `0x4859e4..0x485a73` uses those same defaults around
  actor channel adjustments. This profile excludes those adjustments.
- The actor draw wrapper `0x481bb0..0x481bc7` passes its current state directly
  to `DisplayBallzFrame`, which passes it to `GetCartesianCoordinates`.
  Factors at `0x456a8f..0x456aa9` combine the uniform point field with
  anisotropic offsets (zero here), without percentage conversion.
- Coordinate multiplication and arithmetic shifts are at
  `0x456b3a..0x456b7b`, followed by actor rotations and short storage.
  Actor rotations remain neutral unless explicit snapshots are supplied.
  Attachment construction at `0x456700..0x45684c` and added-endpoint
  projections at `0x456852..0x456990` both precede this stage.
  Inactive added points bypass this branch at `0x456b09..0x456b35`.
  The ball factor is consumed directly at `0x456bd8..0x456be6` and in the
  dynamic size/reference routine at `0x457010`.

This is a static breed-definition profile, not the size of a particular saved
pet. Growth, genetic interpolation, eye expressions and actor scale channels
remain excluded. A separate fatness control exercises Thin/Fat sizing without
simulating feeding or weight changes. Changing profile invalidates pending loads; turning
native sizing off disables the profile without changing its saved selection.
The playroom renderer and real pet saves remain unchanged.

#### Native age-dependent scales only

Choose **Age-dependent breed scales only** under native frame sizing to
inspect native age values from **0 through 100**. These are internal
biorhythm values, **not calendar days**. The default value 100 reproduces
the adult breed-scale profile. Switching profiles or editing age invalidates
pending loads; the age field is enabled only in this or the partial-anatomy
profile while native sizing is on.

This deliberately changes **only coordinate and ball scale factors**.
Adult anatomy, coats, Move/Project Ball rules, attachments, breed size overrides
and Thin/Fat tables remain in use. It is **not full kitten/puppy rendering**,
genetic growth, feeding or an aging clock. The original growth routine also
blends those other properties; several still need reconstruction.

`GET /api/age-scales/{breedId}` supplies adult/juvenile factor pairs and their
source resource names. The inspector requests it only for the scale-only age profile,
so missing or unsupported juvenile data does not break adult previews.
Unknown breeds return 404, unsupported metadata 422, and query parameters
400. Metadata uses the adult definition's **[Little one]** filename, not an
assumed KIT/PUP suffix: Pig points to **PGBABY**. Bunny supplies a virtual
Windows path; its basename is resolved only inside the same breed container,
without filesystem traversal. The juvenile definition must
reference that adult via `[Default Linez File]`. Nonempty `[Default Scales]`
rows use the existing signed-integer parser; absent/empty scalar overrides
retain adult factors. Poodle consequently uses 100/130 for both endpoints.
All 32 supplied breeds have supported scale metadata.

For native age `a`:

```text
juvenileWeight = a < 12 ? 100 : 100 - trunc((a - 12) * 100 / 88)
earlyOffset   = a < 12 ? -2 * (12 - a) : 0
factor = signed32(adult + trunc(imul(signed32(juvenile - adult),
                                    juvenileWeight) / 100) + earlyOffset)
```

Apply this independently to point and ball factors, then use the existing
`/256` coordinate conversion and native radius calculation. The age offset
is a number of fixed-point units, **not a percentage**. Keep native operation
order, signed products and truncation: Tabby's point factors 110/87 produce
**99 at age 56**, not 98 from the reversed interpolation expression.
Tabby uses 63/72 at age 0, 87/96 at 12, and 110/110 at 100.
Do not force juvenile factors to be smaller: Pig's unvaried template pair
is 100/130 adult versus 105/115 juvenile. Breed variation/genetic selection
remains outside these template previews.

Native evidence:

- `PetSprite::UpdateLinezFileStuff`, `0x57da00..0x57daae`, reads the age
  biorhythm, obtains juvenile threshold **12** from `0x4db210`, computes the
  integer blend weight and calls `Linez::Average` at `0x57da8f`.
  Its floating multiplier at `0x5a9600` is 100.
- `Linez::Average` starts from the adult definition; point/ball factors use
  the signed interpolation at `0x473649..0x473697`.
  The routine separately averages anatomical fields, textures, Thin/Fat,
  Move, added-ball, Project Ball and override tables. Those age-dependent
  changes are **not enabled by this scale-only profile**.
- Before age 12, both scale channels receive `-2 * (12 - age)` through
  `SetFudgerNow` at `0x57da94..0x57daa9`. Its pending value is consumed at
  `0x46a4aa..0x46a4bb`; `UpdateFudgers` adds it to the default ball/point
  fields at `0x4859e4..0x485a73`. The default channel limits allow negatives.
- `GetKittenLnzFileName` at `0x46deb0` uses the `[Little one]` field at
  `Linez+0x33a8`. Paired numeric fields are read at `0x470788..0x4707c9`;
  `GetAOneIntLine`, `0x433d80..0x433dc9`, does not overwrite a value when
  its row is empty or absent.
- Behavioral adulthood is a **different threshold**, 30 at `0x4db2b0`;
  it must not be substituted for the rendering curve's endpoint 100.

#### Partial age-dependent anatomy

Choose **Age-dependent anatomy (partial)** to additionally blend verified
anatomical parameters with native age. This is separate from the unchanged
scale-only profile. Native sizing is required; the existing body/face, leg,
head, ear and feet checkboxes still control which geometry stages run.
Base-size offsets are always blended in this profile.

The profile interpolates:

- Body and face extension, front and hind static leg extension, ear extension.
- Head and feet percentages and balances, **each independently**.
- The 67 base-ball size offsets, including inherited `[Ball Size Override]` rows.
- Thin/Fat endpoint tables for existing base and added balls.
- Move offsets matched by their target and rotation-reference ball pair.
- Project Ball percentages compared by row position and endpoint pair.

These parameters are resolved **before** the existing geometry pipeline,
head/feet BHD enlargement, Thin/Fat offsets, animation deltas and radius
quantization. Added-ball references consequently follow changed base radii.
Head/feet membership and BHD sizes are retained; interpolation never scales
an already-quantized radius. Disabled geometry stages remain disabled.

For each field, using the same juvenile weight as the age-scale profile:

```text
value = signed32(adult + trunc(imul(signed32(juvenile - adult),
                                   juvenileWeight) / 100))
```

Unlike scale factors, these fields receive **no early-age offset**. Ages
0 through 12 use the same juvenile anatomical parameters but different early
scale factors. Age 100 reproduces adult scalar parameters and radii, but its
geometry can differ when the native Move union contains juvenile-only rows
or added parent chains use native flattened-offset rounding (see below).
The separate scale-only profile still matches adult output at 100. Signed
overflow/truncation also applies at the juvenile endpoint; do not shortcut it.
Caller guards remain in force: a blended head/feet first percentage of 100
skips spacing even if its balance is nonzero.

Tabby examples:

| Field | Adult | Juvenile | Age 56 (50% juvenile weight) |
| --- | ---: | ---: | ---: |
| Body extension | -5 | -14 | -9 |
| Face extension | -5 | -2 | -4 |
| Front leg extension | 0 | -3 | -1 |
| Ear extension | 95 | 100 | 97 |
| Head percentage | 115 | 123 | 119 |
| Feet percentage | 80 | 110 | 95 |
| Feet balance | 10 | 0 | 5 |

`GET /api/age-anatomy/{breedId}` includes the scale endpoint's factor/source
fields, sets `scope` to `partial-anatomy`, and adds
`anatomy.adult` / `anatomy.juvenile` containing `extensions`, `legs`, `ears`,
`head`, `feet`, `sizeOffsets`, `moves`, `thinFat`, `projections` and `added`. It also reports
`addedSizeOverrides` (17 juvenile source rows across the supplied breeds).
Missing/empty juvenile scalar sections inherit adult values; nonempty
sections are validated. Move, Thin/Fat and Project Ball use different presence rules:
an absent section inherits, but a present section replaces its inherited
list, even when empty. Base-size override rows layer over adult rows in
source order. Juvenile Ballz Info replacement is explicitly unsupported.
The endpoint is fetched only for the partial profile: malformed juvenile
anatomy does not break adult or scale-only previews. Unknown breeds return
404, unsupported/malformed metadata 422, and query parameters 400.

**Still retained from the adult definition:** added-ball inventory and structural/style
fields, textures/coats, whisker connections and body-area membership.
This is not full kitten/puppy rendering, genetic phenotype generation or an
aging simulation. Blended added-ball fuzz can be rendered with the optional
native ball-surface pass; other material limitations still apply.
The inspector does not change the playroom
or read/write saved pets.

### Partial age added-ball lists

Each `added` endpoint contains ordered `{parent, offset, fuzz, sizeValue}` records.
Missing juvenile `[Add Ball]` inherits resolved adult records, including adult
own-size overrides. A present list replaces them, even when empty; adult
own-size overrides are not reapplied to replacement records. Juvenile
`[Ball Size Override]` writes then apply in source order, with duplicate indices
last-wins. Base offsets inherit independently.

Before averaging, earlier-added parent chains are flattened to their base
parent and their unrotated offsets summed. Compatible static lists have equal
row counts. The native routine retains the adult parent and all style,
group, texture, size-reference and whisker metadata, and blends only XYZ,
fuzz and own size **by row position**, using the signed arithmetic above.
Different juvenile parents are not matching keys. If counts differ, the
entire adult list is retained and the inspector reports a warning; child
rows are neither appended nor faded. Dynamic actor-appended lists remain
outside this static-template preview.

Only Chinchilla Persian supplies a replacement juvenile added list (25 rows):
balls 80 and 83 change X from -10/+10 to -30/+30; balls 81 and 84 change own
size from 34 to 40. Seventeen juvenile override rows target added balls in
Dalmatian, Golden Retriever, Great Dane, Jack Russell, Labrador, Mutt, Pig
and Pug. Pug's two writes equal its adult values, so together with Chinchilla
there are **17 changed own sizes and two changed offsets across eight breeds**.
No stock juvenile fuzz values differ. Pig's juvenile own-size adjustment is
not a complete reconstruction of its nose.

Golden Retriever has one source parent chain and Papillon has ten. Native
flattening is confined to the partial profile; older adult and scale-only
comparison modes retain their existing separately rotated chains.
In the all-breed animation-1 sweep, age-100 radii match the adult profile
for all 32 breeds. Coordinates differ only for Bulldog's juvenile-only Move
rows and Papillon's corrected chain rounding; Golden Retriever's chain has
a zero parent offset and does not change those coordinates.
The inspector requires signed 16-bit flattened offsets, matching its supported
rotation path, and rejects larger values explicitly rather than inventing
a native short cast. Fuzz and own sizes accept signed 32-bit values.

Validation covers every internal age from 0 through 100 across all 32 breeds:
3,232 models / 71,104 frames, independent signed-arithmetic checks and all
94 whisker connections. Real PNG checks cover 279 age/fatness configurations
across 31 breeds with 837 visible, deterministic draws. Bunny's existing
missing `COTTONGREY` resource blocks its textured check, not its geometry check.

Native evidence:

- Add Ball parser `0x470a45..0x470dbc`; explicit-list reset at
  `0x470a5f..0x470a70`, chain flattening at `0x470d2b..0x470d71`.
- Records at `Linez+0x15110`, stride 56; parent at +0, XYZ at +4/+8/+12,
  fuzz at +24 and own size at +36. Static counts +12/+16 agree after parsing.
- `AverageBallAddedList`, `0x473d90..0x473f41`, copies adult records,
  compares both counts and blends those five numeric fields only.
  Count mismatch logs the warning at `0x641180` and retains adult records.
- `InitAddedBallz`, `0x453fe0..0x4540c1`, copies 32-bit offsets and own sizes;
  inactive groups retain the existing hidden-placeholder behavior.

Native evidence from `Linez::Average`:

- `0x473500..0x473515` copies the adult definition first.
- `0x473519..0x473643` blends body (`+0x118d8`), face (`+0x118dc`),
  ears (`+0x118e0`), front/hind legs (`+0x118e4/+0x118e8`), head percentage
  (`+0x118ec`) and feet percentage (`+0x118f4`).
- `0x47369d..0x4736ec` separately blends head/feet balance
  (`+0x118f0/+0x118f8`).
- Base size offsets at `+0x1d270` use the same signed arithmetic at
  `0x47385a..0x47388f`.
- The parser's missing/empty scalar exit at `0x433d80..0x433dc9` performs
  no write, preserving the inherited value.

##### Age-dependent Move union

Native Move averaging is a keyed union, not row-index interpolation:

1. Process adult rows in order. Find the **first** juvenile row with the
   same target **and** rotation-reference ID.
2. If found, interpolate each XYZ offset independently with the signed
   age formula above. If not found, copy the adult row unchanged.
3. Append juvenile rows whose key occurs nowhere in the adult list,
   unchanged and in their original order.

Adult duplicate rows survive and use the first matching juvenile row;
juvenile-only duplicates also survive. Unmatched rows **do not fade toward
zero**. Consequently, Bulldog's two juvenile-only rows for balls 18 and 42
remain active even at age 100. This is an intentional native behavior in the
expanded partial profile, explicitly reported in its status and limitations;
the adult and scale-only profiles are unchanged.

Five stock juveniles supply Move lists: Chinchilla Persian, Desert Lynx,
Russian Blue, Bulldog and Labrador. The others inherit their adult lists.
An empty juvenile list does not remove adult rows from the eventual averaged
union. The combined output is capped at 512 rows and fails rather than
truncating if it exceeds the limit. Existing signed-short offset and base-ball
endpoint restrictions remain in force.

Move averaging precedes reference rotation and geometry application. The
**Rotate Move offsets** checkbox still chooses rotated versus fixed-offset
comparison; both consume the averaged list. Fixed prototype shifts are
rebuilt from raw frames, including when all other geometry controls are off,
so neither stale adult offsets nor doubled shifts remain.

Native evidence:

- Presence test at `0x470f28..0x470f36`; a present list clears its count at
  `0x470f3e`. Missing lists retain inherited rows.
- `Linez::Average` passes adult/juvenile lists and the age weight at
  `0x4737b0..0x4737cf`.
- `AverageBallMoveList`, `0x473ba0..0x473d8d`: pair matching at
  `0x473bf5..0x473bff`, XYZ interpolation at `0x473c3d..0x473cc3`,
  adult-only copies at `0x473ce1..0x473d01`, and juvenile-only copies at
  `0x473d25..0x473d78`.
- `UpdateLinezFileStuff` still calls `Linez::Average` with juvenile weight
  zero at age 100 (`0x57da6d..0x57da8f`); it does not bypass the union.

##### Age-dependent Project Ball

Project Ball averaging is **positional, not the keyed Move union**. A missing
juvenile section inherits the adult list; a present section replaces it,
including an empty list. The averaged list has the greater endpoint-list length
and retains source order and duplicates:

| Slot contents | Output endpoints | Percentage interpolation |
| --- | --- | --- |
| Both lists, matching anchor and target | Adult endpoints | Adult to juvenile |
| Both lists, different endpoints | Adult endpoints; warn and ignore juvenile row | Adult to 100 |
| Adult only | Adult endpoints | Adult to 100 |
| Juvenile only | Juvenile endpoints | 100 to juvenile |

Each percentage uses the signed-32-bit age formula above, without early-age
offsets. Do not search elsewhere in the juvenile list for a matching pair,
append mismatched rows, or fade toward zero. Neutral **100%** leaves the
target position unchanged. Unlike juvenile-only Move rows, juvenile-only
Project Ball rows become neutral at age 100. The blended percentages run
through the existing **two passes**, still gated by the Project Ball checkbox:
base-only rules, attachment construction, then added-endpoint rules.
They do not change radii or raw rotation bytes. Blending already-projected
coordinates instead gives different integer rounding.

Fourteen supplied juveniles declare **230 Project Ball rows**; their list
lengths equal their adult lists. There are 72 differing source slots:
B+W Shorthair, Bunny, Calico, Chinchilla Persian, Egyptian Mau, Honey Bear,
Japanese Bobtail, Maine Coon, Orange Shorthair, Persian, Scottish Fold,
Siamese, Tabby and Labrador. The other 18 breeds inherit their adult rows.
For example, Tabby's final five rows project tail points 44 through 48
successively from points 43 through 47. Their adult percentages are 100,
juvenile percentages 50, and age-56 percentages 75.

**Bunny has two native endpoint mismatches**, at source rows 1 and 2:
adult `63 -> 22` / `64 -> 23` versus juvenile `12 -> 63` / `13 -> 64`.
The original routine reports these mismatches and retains the adult endpoints,
fading their percentages toward 100. Here those adult values already equal 100.
The inspector exposes a warning and row numbers instead of silently searching,
substituting the child endpoints or claiming Bunny's ears are fixed.

All current stock endpoints fit the adult attachment inventory. New endpoints
outside that retained inventory remain unsupported and fail explicitly;
juvenile-only added rows are not appended by native averaging.
Malformed metadata and adult-list disagreement also fail visibly.

Native evidence:

- `[Project Ball]` descriptor `0x640ecc`; presence/reset at
  `0x47108b..0x4710bf`, rows at `Linez+0x1b270`, count at `+0x1b26c`.
  Parsing uses three signed integers, preserves order and resets on an empty section.
- `Linez::Average` passes adult list/count, juvenile list/count and juvenile
  weight to `0x473f50` at `0x4737de..0x4737fd`, after added-list averaging.
- Maximum count at `0x473f61..0x473f89`; same-slot endpoint comparison at
  `0x473fd5..0x473fe4`; percentage interpolation at `0x473fe6..0x47400a`.
- Mismatch fade and diagnostic at `0x474012..0x474061`, referencing
  `0x641210` (`can't average project ballz`).
- Adult-only fade at `0x474063..0x474080`; juvenile-only fade at
  `0x474085..0x4740b7`; both pointers advance by 12 bytes per slot.
- Native out-of-inventory rows are reported and discarded at
  `0x4740ba..0x474101`. The inspector keeps its stricter explicit rejection
  boundary rather than silently dropping unsupported attachment references.

##### Age-dependent Thin/Fat tables

A present `[Thin/Fat]` section clears **both** inherited tables before reading
its rows. Missing indices are then zero and duplicate indices are last-wins.
An absent section leaves inherited tables intact. All 32 stock juvenile
definitions omit Thin/Fat, so their 786 inherited source rows do **not**
create new age-dependent fatness differences. Synthetic replacement and
empty-section cases are tested rather than inventing juvenile stock values.

The partial profile resolves the two tables, interpolates each thin/fat
endpoint independently, and only then applies the selected fatness value.
Reversing these rounded stages gives incorrect results: an adult fat endpoint
0 and juvenile endpoint 2 at 50% juvenile weight become 1; fatness 75 contributes
1, whereas interpolating the already-adjusted contributions would give 0.
Neutral fatness 50 remains zero, and early-age scale offsets never alter these
tables. Active unreferenced added balls use their blended Thin/Fat offsets;
referenced added balls still ignore their own offsets in the final radius.

Native evidence: the presence guard at `0x470dc3..0x470dd7` skips missing
sections; `0x470ddd..0x470dfa` zeroes both 512-entry tables through `0x481f90`.
Indexed writes at `0x470e77..0x470e9e` preserve source order.
`Linez::Average`, `0x473701..0x4737ae`, blends both tables with signed-32-bit
products and truncation before the existing `SetFatness` stage.

#### Native fatness and Thin/Fat sizing

With native frame sizing enabled, **Native fatness** accepts integer values
from **0 (thin)** through **50 (neutral)** to **100 (fat)**. This inspector-only
parameter works with all scale profiles and does not change a saved pet.
Turning native sizing off disables this control and preserves its selected
value for later use; changing it clears the preview and invalidates pending loads.

The breed `[Thin/Fat]` section contains `(ball, thinOffset, fatOffset)` rows.
Both offset tables start at zero; omitted rows have no effect, and duplicate
indices are last-wins writes. The API preserves the rows in `sizing.thinFat`.
It validates signed-32-bit offsets, existing base/added indices and a preview
limit of 512 rows. The supplied breeds have **786 rows**; all 16 dogs include
added-ball entries, while Bunny has no entries. Species masters do not
override these tables.

For a fatness value `f`, the native adjustment is:

```text
f < 50: thinOffset - trunc(imul(thinOffset, f) / 50)
f = 50: 0, without evaluating either product
f > 50: fatOffset - trunc(imul(fatOffset, 100 - f) / 50)
```

Products, subtraction and addition to the breed offset use signed-32-bit
wrapping. Division truncates toward zero. Do not rewrite this as a single
rounded interpolation: with thin offset -15 and `f=25`, the native result is
**-8**, not -7. The adjusted breed offset is added to the already-enlarged BHD
size, before BDT deltas, scale multiplication, minimum-radius correction and
the final 0..64 clamp. Fatness does not change coordinates or rotation bytes.

Active unreferenced added balls include their own Thin/Fat adjustment in the
initial half-size calculation. **Referenced added balls ignore their own
adjustment in the replacement calculation**: their original own size is
scaled as a full radius offset and added to the reference's already-adjusted,
unclamped base radius. Inactive groups remain hidden, with zero initial
radius; a reference can still supply a stored radius without activating them.

Native evidence:

- `SetFatness`, `0x456f30..0x456fec`, copies base and added breed offsets
  from `Linez+0x1d270` to the working table at `XBallz+0x9218`.
  Thin and fat amplitudes are at `Linez+0x11904/+0x12104`.
  The `0x51eb851f` multiply with arithmetic shift 4 implements signed `/50`.
- Table initialization at `0x46eb3d/0x46eb5d` and parser resets at
  `0x470ddd..0x470dfa` call the zero-fill helper at `0x481f90`.
  Parser indexed writes begin at `0x470e77`.
- Dynamic base changes read adjusted offsets at `0x45705a..0x457073`.
  Added references at `0x457119..0x45712b` read original sizes from
  `XBallz+0x188`, not the fatness-adjusted offset table.
- `HandleBiorhythms`, `0x51e638..0x51e6ef`, maps a biorhythm value through
  per-pet lower/upper thresholds to this rendering parameter, with a neutral
  plateau at 50. Constants at `0x5bf278/0x5a9608` are -50/+50.
  The inspector controls the resulting parameter directly; it does not
  reconstruct that biorhythm, its genetics, feeding, growth or aging.

#### Ear extension and feet enlargement reconstruction

`[Ear Extension]` defaults to `100`. Cat points **9 and 11** project around
head point **24**; cat ear roots 8 and 10 remain untouched by this stage.
Dogs first project **5 and 29 around 52**, then **6 around the updated 5**
and **30 around the updated 29**. These are sequential point writes, not a
single uniform head-space scale. For example, dog head X=10, intermediate
X=30 and tip X=50 become intermediate X=34 and tip X=53 at 120%.
The stage changes positions only, preserving BHD sizes and rotation bytes.
The native caller skips it at 100%.

`[Feet Enlargement]` defaults to `100, 0`. Toe spacing uses **percentage
minus balance**. The first percentage alone gates the position call, just
as for head enlargement: Dachshund's `100, 5` leaves toe spacing unchanged
while increasing foot BHD sizes to 105%. The fixed coordinate pairs are:

| Species | Paw pivot | Toe targets |
| --- | --- | --- |
| Cat | 23 | 19, 20, 21 |
| Cat | 22 | 16, 17, 18 |
| Cat | 42 | 52, 53, 54 |
| Cat | 41 | 49, 50, 51 |
| Dog | 37 | 33, 34, 35 |
| Dog | 13 | 9, 10, 11 |
| Dog | 36 | 44, 45, 46 |
| Dog | 12 | 20, 21, 22 |

Both ear and foot projections use widened signed coordinate differences,
signed 32-bit multiplication, division by 100 truncated toward zero, then
signed-short storage after adding the pivot. Hidden pivots remain valid.
Custom body-area lists do **not** replace these fixed point pairs.

Foot **sizes** instead follow native body-area categories 4, 5, 6 and 7
(right/left hands and feet), using **percentage plus balance**. This is
18 base balls for cats and 16 for dogs by default, not just the twelve
toe position targets. The parser shares head's version-gated, category-ordered
overrides and whisker fixups; head and foot size memberships are disjoint.
Scaling applies to integer BHD size before the breed size offset. For
example, BHD 31 at 130% truncates to 40; breed offset 5 then produces preview
radius 22.5, rather than scaling the already-combined radius. Foot processing
preserves head sizes. With native frame sizing off, added-ball references
follow the static preview radii; radius conversion and added-size
interpretation remain approximate in that mode.

Read-only executable evidence:

- Exported `XBallzData::CatzExtendEars`: `0x45e070..0x45e1f6`;
  `DogzExtendEars`: `0x462d40..0x462fd7`.
- Exported `CatzEnlargeFeet`: `0x45e200..0x45e5d6`;
  `DogzEnlargeFeet`: `0x462fe0..0x463392`. Both mix inline projections
  with helper `0x45e6c0..0x45e754`, preserving the same arithmetic.
- Ear/feet caller guards and order: `0x45bac0..0x45baf5` for cats,
  `0x460750..0x460785` for dogs, immediately after head enlargement.
- Defaults: ear field `+0x118e0` at `0x46eaf6`; feet fields
  `+0x118f4/+0x118f8` at `0x46eb14..0x46eb1a`. Section descriptors
  are `[Ear Extension]` at `0x640c98` and `[Feet Enlargement]` at `0x640df0`.
- Foot size branch `0x450c36..0x450cb2` in `FirstTimeBallMods`, after the
  head branch, explicitly selects categories 4 through 7 and uses the sum
  of percentage and balance. Default categories use the same native tables
  documented in the head section below.

Scottish Fold's 55% ears and Poodle's 120% ears exercise active native rules.
Bunny has no unconditional ear/feet settings and receives neutral defaults;
these controls are not claimed to fix its separately tracked ear issue.

#### Head enlargement reconstruction

The two `[Head Enlargement]` values default to `100, 0`. Head-point spacing
uses **percentage minus balance**, around cat base ball 24 or dog base ball 52.
The native caller skips this position stage when the **first value is 100**,
regardless of balance: Dachshund's `100, 10` changes sizes but not head spacing.
Head coordinates use the same signed-32-bit product, truncation toward zero
and signed-16-bit position writes as Project Ball. Rotation bytes are unchanged.

Head base sizes use **percentage plus balance**. Crucially, this scales the
original BHD integer size, with integer truncation, **before** adding the breed's
Ballz Info size offset. Multiplying the existing combined radius is incorrect.
The preview then uses its existing diameter-to-radius conversion and updates
added-ball size references from those adjusted radii. The separate native
frame-sizing option replaces this approximate radius step with the recovered
neutral, breed-default or age-dependent quantization, animation size changes and added-size references.
Full anatomical growth, feeding-driven weight changes and other actor-dependent scales remain outside the experiment;
these controls do not reconstruct every original rendered diameter.

The recovered default head membership contains 26 cat and 28 dog base balls,
including ears, jowls, tongue and whisker categories. LNZ version 2 body-area
sections override membership in native category order, then whisker fixups mark
their target balls. An omitted/hidden base ball still participates. Missing or
variation-filtered empty head sections retain the native neutral defaults.
Ball Size Override sections are resolved before these offsets reach head/feet
enlargement or native frame sizing, as described below. None of the supplied
unvaried adult definitions currently use them.

With head enlargement on but native Move off, prototype fixed shifts are applied
after head spacing. With native Move on, rotated offsets are applied instead.
Neither path reapplies shifts to already shifted geometry. Projection then runs
its base pass, builds optional attachments, and runs its added-endpoint pass.
All options off retain the previous preview; the playroom and pet saves are untouched.
Oversized texture samples fail rather than being silently clamped.

#### Ball Size Override reconstruction

The inspector accepts `[Ball Size Override]` rows containing a ball index and
one signed-32-bit integer. Base indices replace the **Ballz Info size offset**;
added indices replace the **Add Ball own-size value**. They do not replace BHD
diameters, apply percentages, or add another delta to the original offset.
Duplicate indices are last-wins. Zero and negative values, including `-1`,
are actual values, not missing-value sentinels. Invalid indices/rows fail
explicitly; the inspector bounds the combined ball count and row count at 512.

`/api/texture-model/{breedId}?animation=...` reports the original ordered rows
in `sizing.overrides`, resolved base offsets consistently in `sizing`, `head`
and `feet`, and resolved own sizes in `attachments.balls`. Static preview
radii and their base-size references also reflect overrides. Exact native
quantization, dynamic deltas and unclamped added references still require
**native frame sizing**. The inspector status reports nonempty override rows.
The ordinary playroom model is unchanged.

The juvenile resources contain 550 rows in 30 of 32 breeds, including 17
added-ball rows and 15 repeated-index writes. Isolated tests apply those
rows to adult geometry to verify this stage without pretending that all
juvenile properties have been reconstructed. **The scale-only age profile
retains adult anatomy**. The separate partial-anatomy profile blends base
offsets and added-ball own sizes through the native added-list averaging stage
described above.

Native evidence:

- Descriptor `0x64106c` is `[Ball Size Override]`; the call at
  `0x471905..0x471921` targets **Linez+0x1d270**, the size-offset table.
- Indexed reader `0x472eb0` writes base values directly at
  `0x472fea..0x473007`. Added values use the accessor at `0x474bb0`,
  returning the added record's **+0x24 own-size field**. Writes occur in
  source order with no zero/negative sentinel.
- `InitAddedBallz` copies that own size from `Linez+0x15134` into active
  added balls at `0x454049..0x454065`; inactive groups initialize to zero.
- `SetFatness`, `0x456f4e..0x456f89`, copies the resolved size-offset table
  before applying Thin/Fat. Head/feet first-time modifications operate on
  BHD sizes separately at `0x450bb0`.
- Do not confuse these tables: **Linez+0x1ca70 is Fuzz Override**, confirmed
  by descriptor `0x64105c` and the following parser call. Its neighboring
  interpolation is not evidence of a separate absolute-size override table.
- `Linez::Average` blends the size-offset table at `0x47385a..0x47388f`;
  the partial-anatomy profile now applies this to base-ball offsets.

#### Head enlargement native evidence

Native evidence from the supplied executable:

- `Linez::SetDefaults`: `100` at `0x46eadd`, head fields at
  `0x46eb08..0x46eb0e`; LNZ version field descriptor at `0x46ed66..0x46eded`.
- Species body-area tables: 67 entries at `0x5aab44` (cat) and `0x5aad5c`
  (dog), stride 8; head flags at `0x5aaa9c + area * 8`.
  Default assignment at `0x48afb0`; version-gated overrides at `0x48b100`;
  defaults precede overrides at `0x471ce9..0x471cf8`.
  Whisker fixups at `0x46e820`.
- Cat/dog caller guards: `0x45baac..0x45babb`, `0x46073c..0x46074b`.
  Head coordinate routines: `0x45ded0`, `0x462ba0`; balance subtraction
  at `0x45def9` / `0x462bc9`.
- `FirstTimeBallMods` head-size branch: `0x450bcb..0x450c34`.
  BHD sizes are loaded before this call at `0x453f23..0x453f7d`.
  Ballz Info size offsets are parsed into `Linez + 0x1d270`
  at `0x4714fe..0x471508`, copied to the separate offset array at
  `0x456f65..0x456f87`, then added to the modified base size at
  `0x454915..0x454927`.

#### Body and face extension reconstruction

Enable **Apply body/face extensions** in the coat inspector and reload.
Both parameters are signed coordinate distances, **not percentages**; absent
or variation-filtered empty sections default to zero. The original adult
definitions supply body offsets from -25 to 29 and face offsets from -20 to 10.
The two stages affect positions only: base radii, colors, visibility and raw
rotation bytes remain unchanged. They are still isolated from the playroom.

Each frame supplies its own direction:

| Stage | Cat direction (from, to) | Dog direction (from, to) |
|---|---|---|
| Body | 6, 3 | 50, 49 |
| Face | 29, 37 | 53, 55 |

The recovered calculation is deliberately not a floating-point vector normalize:

1. Subtract `from - to` with **signed 16-bit wrapping** on each component.
2. Compute the vector length, then truncate it to an integer.
3. Multiply each component by the **negated** extension with signed 32-bit
   wrapping, divide by that integer length with truncation toward zero, and
   store each offset as a signed 16-bit word.
4. Add the offset to the routine's fixed species-specific base-ball list, again
   with signed-word wrapping. Coincident direction points leave a zero offset.

Body extension moves the rear, tail and selected hind-limb points together.
The belly (cat 2, dog 48) receives half of the **already wrapped** offset, with
signed truncation, rather than half of the original extension parameter.
Face extension moves selected nose/muzzle/jowl/tongue/whisker points.
Both native face routines call their point-offset helper twice for ball **65**
and not ball 66; the preview preserves this duplicate, including when hidden.
Custom body-area lists do not replace these hard-coded target lists.

Order in this experiment is body, optional static legs, face, optional head,
ear and feet adjustments, fixed or native Move, base Project Ball, optional
attachments, then added-endpoint Project Ball. Dynamic leg adjustments,
actor/head tracking and growth remain unimplemented.
Thus the enabled stages reproduce their recovered rules, not yet the complete
native anatomical pipeline.

Native evidence from the supplied executable:

- `[Body Extension]` / `[Face Extension]` descriptors at `0x640cbc` /
  `0x640ca8`, bound to `Linez + 0x118d8` / `+0x118dc` by
  `0x46edc4..0x46ee49`; both default to zero at `0x46eaea..0x46eaf0`.
- Cat routines: body `0x45d8c0..0x45dbef`, face `0x45dc00..0x45dec0`.
  Dog routines: body `0x4625f0..0x462916`, face `0x462920..0x462b98`.
- Length conversion calls `0x594300`, an import thunk through `0x5a73b0`
  to `MSVCRT.dll!_ftol`, after x87 square root. Component normalization uses
  `imul` and signed `idiv`, not rounded floating-point multiplication.
- Point-offset helper `0x45e7a0..0x45e7c8`; signed vector division helper
  `0x45e830..0x45e85d`. Body half-offset calls at `0x45dbad` / `0x4628d4`.
- Duplicate face ball-65 calls: `0x45de7e`, `0x45de8b` (cat) and
  `0x462b56`, `0x462b63` (dog).
- Species caller order and zero guards: `0x45ba47..0x45babb` (cat),
  `0x4606d7..0x46074b` (dog).

#### Static leg extension reconstruction

Enable **Apply static leg extension** independently of the other anatomical
options. `[Leg Extension]` contains front then hind signed coordinate offsets;
missing and variation-filtered empty sections default to `0, 0`.
This is the static breed transformation, **not** the later dynamic leg
adjustment system or a new inverse-kinematics/foot-planting solver.

The native routines rebuild these fixed chains in order (reference, three
successive joints):

| Species | Hind right | Hind left | Front right | Front left |
|---|---|---|---|---|
| Cat | 42, 1, 33, 26 | 41, 0, 32, 25 | 42, 64, 13, 39 | 41, 63, 12, 38 |
| Dog | 36, 24, 40, 43 | 12, 0, 16, 19 | 37, 47, 31, 42 | 13, 23, 7, 18 |

The cat front chains really do use the same reference balls 41/42 as the hind
chains; the experiment preserves those native choices. These lists do not
depend on body-area overrides or ball visibility.

For each chain, capture all three original signed-short difference vectors
before writing any joint. Truncate each Euclidean length to an integer. The
first segment gets `trunc(extension / 5)` extra length, and each remaining
segment gets the full extension:

```text
newVector = signed16(trunc(signed32(oldVector * signed32(length + extra)) / length))
newJoint  = signed16(previousRebuiltJoint + newVector)
```

Zero-length segments retain their zero vector. Negative resulting lengths are
not clamped. Scaling the whole vector is significant: adding a separately
rounded normalized offset produces different shortening results.
The caller skips only when **both** parameters are zero.

After the hind pair, the change between the old and new hip midpoints moves
the rear-body and tail balls. After the front pair, the shoulder-midpoint
change moves the fixed head/chest set, including the native duplicate ball-65
write. The belly (cat 2, dog 48) receives the midpoint of those two stored
displacements. Midpoints average signed coordinates with truncation toward
zero **before** subtraction; averaging individual joint displacements is not
equivalent. All coordinate differences and writes wrap as signed 16-bit words.
Radii, colors and raw rotation bytes are unchanged.

Native evidence from the supplied executable:

- Static routines: `XBallzData::CatzExtendLegLength` at `0x45cab0..0x45d8b6`
  and `XBallzData::DogzExtendLegLength` at `0x4617b0..0x4625ea`.
  Front/hind fields `Linez + 0x118e4` / `+0x118e8` are bound at
  `0x46efd3..0x46eff3` to `[Leg Extension]` (`0x640e18`) and default to
  zero at `0x46eafc..0x46eb02`.
  Caller guards/order are at `0x45ba63..0x45ba82` / `0x4606f3..0x460712`.
- Truncating division by five: `0x45cb00..0x45cb33` /
  `0x461800..0x461833`. Original vector differences, lengths and
  reconstruction appear in each routine before the torso translations.
- Cat front reference reads/writes: `0x45d31a..0x45d345`,
  `0x45d51a..0x45d522`, `0x45d54b..0x45d565`.
- Midpoint helper `0x45e860..0x45e8a6`; integer vector-length helper
  `0x45e8b0..0x45e8f4`; signed multiply/divide helper
  `0x45e900..0x45e93c`. Inline versions use the same arithmetic.
- Final belly offset: midpoint call and point write at
  `0x45d854..0x45d864` (cat) / `0x462585..0x462598` (dog).

#### Raw added-ball attachment reconstruction

For each original frame, group-0 added balls copy their immediate parent's
rotation bytes, rotate their local LNZ XYZ offset with those bytes, and add it
to the parent's position. Chained attachments therefore inherit the same
rotation rather than compounding rotations or rotating their parent's position
again. Omitted/hidden parents still drive visible attachments.

The shared point-rotation helper applies XZ, XY and YZ stages in byte order
7, 8, 6, with signed arithmetic right shifts after **each** stage. Applying a
pre-rounded basis matrix to the offset is not equivalent. For example,
offset `(17, -23, 41)` with rotation bytes `(1, 1, 1)` becomes
`(16, -24, 40)`. The final position addition wraps as a signed 16-bit word,
as in the native runtime point record. The experiment bounds local offsets
and parent coordinates to signed 16-bit integers; all supplied offsets fit.

Each textured added ball has its own sampling diameter and accumulated texture
state, even though its rotation bytes match its parent's. Inactive groups stay
hidden with sentinel coordinates; native stale rotation bytes are not simulated.
Forward/cyclic parent references and active children of inactive groups fail
explicitly. Group activation/morphing and actor/head/species modifications are
not inferred from the raw frame.

Native evidence from the supplied executable:

- `XBallz::InitAddedBallz` (`0x453fe0`): group-0 offsets copied from LNZ XYZ
  fields at `0x454030..0x454046`. Initial group-0 morph call is 100 percent
  (`0x4540b5..0x4540bc`); `MorphAddedBallz` reads a verified `0.01` multiplier
  at `0x5a89e8`. Nonzero groups initialize inactive.
- `GetCartesianCoordinates`: parent ten-byte point copy at
  `0x456778..0x4567a0`, preserving rotation bytes. Parent bytes 6/8/7 are
  passed to `sRotatePoint` in stack order at `0x4567de..0x4567f2`.
- `sRotatePoint` (`0x456070..0x456168`): the same staged fixed-point
  rotation used by the existing orientation preview. The attachment call's
  extra YZ angle is zero.
- Signed-word coordinate additions at `0x456806..0x456810`.
  Inactive group positions use `0x5000` at `0x45671e..0x45672b`.

Browser loading checks cover all 32 breeds: 31 load textured attachments.
Bunny fails explicitly because its added balls reference missing `COTTONGREY`;
base-only Bunny remains available. No replacement texture is guessed.
Tests cover chained parents, hidden parents, inactive groups, native rounding,
signed-word wrapping, independent coat traces, deterministic scrubbing and
unchanged base-only rendering.

#### Native Move offset reconstruction

Enable **Rotate Move offsets** and reload to rotate LNZ `[Move]` offsets
using the declared reference ball's raw animation angles. There are **905**
unconditional rows across the supplied adult breeds. Scottie has no such rows;
enabling this option reports zero and keeps its raw coordinates.

Supported row syntax is:

```text
target, x, y, z
target, x, y, z, reference
```

The four-field form uses **the target itself** as the reference, not ball zero
and not a fixed world-space orientation. The fifth field explicitly selects
another base ball. Hidden reference balls are valid. Reference **positions**
do not contribute to the move: only their rotation bytes are used.

For every original frame, the preview starts from untouched BDT coordinates,
rotates each offset through the shared native XZ/XY/YZ integer stages, and adds
the result to the target with signed 16-bit wrapping. Duplicate rows are
applied in order. The reference angles and the ball's appearance are unchanged.
Starting from `rawFrames` avoids applying both the old fixed shift and the new
rotated shift. Invalid targets/references, mismatched raw frames, more than 512
rows, or offsets outside the preview's signed 16-bit support fail explicitly.

Native evidence from the supplied executable:

- LNZ loader selects the `[Move]` string at `0x640edc` from `0x470f28`.
  Target and XYZ occupy a 20-byte `BallMove` record.
- Optional reference parsing is at `0x471032..0x47103a`. With no fifth field,
  `0x47103e..0x471040` copies the target ID into the reference field.
- `XBallzData::MoveBallz` (`0x450e70`) reads the reference at record offset
  `+0x10` (`0x450f26`), reads its packed rotation bytes, and invokes
  `sRotatePoint` at `0x450f45` with the extra YZ angle zero.
- XYZ word additions are at `0x450f5a`, `0x450f68`, and `0x450f71`.
- Both species' static modification routines call Move before Project Ball
  (`0x45bb10`/`0x45bb2b` for cats; `0x4607a0`/`0x4607bb` for dogs).

The Move/Project Ball combination is: raw frames -> rotated Move -> base
Project Ball -> raw added-ball attachments -> added-ball Project Ball.
Each optional stage can be disabled for comparison. The separately enabled
body/leg/face/head/ear/feet stages described above run before Move, in native
order. Dynamic head/actor adjustments remain unimplemented.
It does not claim full native pose parity.

Tests distinguish explicit versus self references, rotation versus reference
position, per-frame angle changes, hidden references, repeated rows, word
wrapping, replacement of prototype offsets, pipeline order, source immutability,
unchanged texture traces, and malformed raw-frame metadata.

#### Whisker rendering

The shared renderer now draws the original whisker connections in the playroom,
script previews and coat inspector. Previously their connections were missing,
and native minimum-radius sizing could leave floating dots at the tips.

- Missing `[Whiskers]` inherits from the declared local species master.
  An explicit empty section clears the list. Bunny deliberately has an empty
  section, so this does not add cat whiskers to Bunny.
- Fifteen supplied cats have six connections each. Chihuahua has four
  connections ending at added balls: **94 connections** across the stock breeds.
  Added-endpoint connections are included only when the inspector enables
  attachments; base and added ball IDs are never renumbered.
- Two-column and legacy three-column rows are accepted, in source order,
  with at most 16 rows. A root equal to its tip terminates the list.
  The native parser ignores the third authored column: color comes from the
  **tip ball**, including when the connection is inherited. Tabby's authored
  third value is 248, but its tip color is 244 (black).
- Whisker tips retain their coordinates, radii and references but carry
  `whiskerTip: true`. They no longer draw circles, request coat textures or
  advance texture traces. Native radius arithmetic is unchanged.
- Each visible, positive-radius root draws its connections immediately after
  its own circle/texture, in reverse per-root source order. Whiskers therefore
  use root depth, not averaged endpoint depth or an always-on-top overlay.
  Nearer face/body balls can cover them. A zero-radius or omitted tip still
  supplies coordinates; inactive added groups do not draw connections.
- Strokes follow the current projected/interpolated points, including native
  anatomical stages, age scales, Move, Project Ball, attachments and yaw.
  They are thin one-pixel Canvas strokes rather than radius-sized Linez polygons.

Models expose `whiskers: [{start, end}]`; the inspector splits this inventory
between the base model and `attachments.whiskers`. Legacy models without a
whisker field still render normally. Malformed connections fail explicitly.
Whisker connections remain adult definitions in the partial age profile.

The default path restores the missing geometry, not exact native rasterization:
Canvas antialiasing/clipping remains approximate. The optional prepared native
path below removes those stroke approximations. Native tip twitch now supports
explicit draw-counter/random inputs; it is not automatically scheduled from
preview animation frames.

Native evidence:

- `[Whiskers]` descriptor `0x640e9c`; presence/reset at `0x471b17..0x471b4b`.
  The 16-entry table is at `Linez+0x10014`, with a root lookup at `+0x100d4`.
- Endpoint parsing and tip-color lookup at `0x471bc0..0x471c2f`; inherited
  connections refresh tip colors at `0x471c97..0x471ce5`.
- `0x46e820` marks tips as body category 14; `0x459485..0x45948a` skips
  their circles, independently of the positive-radius guard.
- Root draw invokes `XBallz::DrawAllWhiskers` at `0x45972c`, after the root
  circle/texture. `DrawAllWhiskers` (`0x458f00..0x458fc6`) uses projected
  root/tip XY and walks the root's lookup in reverse.
- `XDrawWhiskerLine` (`0x467e50`) calls the one-pixel line rasterizer at
  `0x467bf0`. Its random endpoint perturbation is reconstructed below with
  caller-supplied counter and random inputs.

#### Native whisker surfaces and endpoint admission

`rasterNativeWhisker({a, b, color, viewport: null})` in
[line-surface.js](web/line-surface.js) supplies the deterministic,
**unperturbed-endpoint** native thin-line pass. Unlike connecting Linez, it has
no radius, width percentage, coat, outline or fuzz lookup. It walks from root
to tip, including both endpoints, using integer error accumulation and the
native `error >= 0` tie rule. Reversing a half-slope line can change its tie
pixels. Admitted pixels are opaque tip RGB, without Canvas antialiasing.
Coincident endpoints produce no raster, matching the whisker wrapper.

Optional `viewport: {left, top, right, bottom}` bounds are in the same native
pixel coordinates as the endpoints. Both endpoints must satisfy
`left <= x < right` and `top <= y < bottom`. **Either endpoint outside rejects
the whole whisker**, including a line crossing the port with both endpoints
outside. There is no endpoint clamping or geometric/bitmap clipping. Empty
ports reject every whisker. Admitted output is byte-identical to the
unbounded raster.

The bounded adapter accepts signed-short integer endpoints, six-digit RGB
colors and ordered signed-32-bit viewport bounds. It validates inputs
explicitly and limits admitted buffers to 2048 pixels per axis and 1,048,576
pixels total. Admission happens before buffer allocation. Rejected whiskers
return `null`; nonempty results contain RGBA data, dimensions and offsets
relative to the original root. The implementation reuses the verified
connecting-line edge walk, not a second rasterization algorithm.

`BaseTexturePreview(..., {nativeWhiskers: true, whiskerViewport: bounds})`
enables prepared native surfaces. The viewport is optional, copied at
construction, and uses prepared model coordinates, not display coordinates.
This requires native frame sizing, signed-short geometry, a neutral camera
and no unapplied motion/glue. It does not require ball/Linez surface options.
`whiskerViewport` without `nativeWhiskers: true` fails explicitly.

The renderer preserves reverse source order at each root, after its circle,
paint and iris/lid but before nearer balls. A rejected circle skips its
whiskers. Omitted or zero-radius tips still supply coordinates; inactive added
groups do not. Prepared activity overrides legacy group flags. Explicit null
surfaces suppress strokes; missing surfaces are errors, not Canvas fallbacks.
Native buffers cache by frame, independent of texture toggles, and scale as
native pixels with display zoom. All three viewport options can be combined
or used independently. Texture-lab, saved-preview and playroom defaults are
unchanged; this is an API opt-in, not a new UI control.

Regressions cover all octants, directional ties, axes/diagonals, both endpoints
at every edge, crossing-line rejection, malformed input/allocation limits,
tip colors, layering, parent suppression, inactive/omitted tips, bounds
snapshots, cache reuse and reverse replay. Real-breed checks exercise
**1,638 whisker rasters / 48,073 opaque pixels across 16 breeds**. Calico's
17 material frames all change with native whiskers, and exercise **48 whole
whisker rejections**. Wide-viewport pixels and combined ball/line/whisker
replay remain exact.

Checksum-pinned evidence: dispatch `0x467ff9 -> 0x467bf0`, both endpoint
admission branches at `0x467c12..0x467c85`, inclusive X-major termination/ties
at `0x467d78..0x467d92`, and Y-major termination/ties at
`0x467e07..0x467e23`. Live twitch scheduling and the draw-port lifecycle remain
unsupported; do not label this full native whisker or viewport parity.

#### Native whisker twitch with explicit draw inputs

The original whisker wrapper skips coincident endpoints first. For other
whiskers it tests the **supplied draw counter modulo six**, not the animation
frame index. On divisible counters it consumes one MSVCRT `rand` sample,
including when the resulting offset is zero, and computes:

```text
factor = (rawSample >> 2) % 6 - 3
dx = root.x - tip.x
dy = tip.y - root.y
divisor = 2 * sqrt(dx*dx + dy*dy)
tip.x += signedRound(dy * factor / divisor)
tip.y += signedRound(dx * factor / divisor)
```

`signedRound` rounds halves away from zero. Only the tip moves, using integer
temporaries without wrapping the perturbed result back to signed short.
The six factors are -3 through 2, not a symmetric random -3 through 3 range.
**Twitch precedes endpoint viewport admission.** A tip can move out of or into
the port; an eventually rejected whisker can still consume its random sample.
Coincident endpoints and nondivisible counters consume none.

The low-level rasterizer accepts
`twitch: {counter, nextRandom}` in addition to its existing options. Counter
must be signed-32-bit; the explicit provider must return raw integers 0..32767.
Provider failures propagate. Overflowing signed-32-bit squared distances are
outside the supported adapter and rejected, not approximated. Omitting twitch
retains the unperturbed path exactly.

Prepared replay accepts `whiskerTwitchFrames` alongside `nativeWhiskers: true`.
Supply one `{ballState, samples}` row per geometry frame to read the verified
serial directly from a complete `0x134`-byte snapshot. The earlier
`{counter, samples}` form remains supported for explicit-input probes; supplying
both sources is an error, even when their values agree. Each row has one raw sample or
`null` per whisker in **definition order**. A required null sample fails with
its frame and connection index. Null is valid when no draw occurs, including
inactive/omitted/zero-radius roots, rejected circles, separately composed
irises, whisker-tip roots, coincident points and nondivisible counters.
Supplied samples for skipped connections are unused. The constructor copies
both counters and sample arrays; reverse scrubbing, cache rebuilds and texture
toggles never draw fresh randomness.

**Counter source verified and connected.** `readNativeWhiskerCounter` reads the
signed little-endian dword at `BallState + 4`, respecting offset byte views and
leaving unrelated bytes untouched. The live draw wrapper passes the actor's
current BallState (`actor + 0x31b8`) to body drawing, which forwards it to
`DrawAllWhiskers`; that routine copies `+4` into the twitch block. This is the
same serial already updated by `stepNativePrimaryDispatch`: reference capture
copies the old state before incrementing current `+4`, and a pre-saved reference
suppresses the increment. It is not the frame ID at `+0`, script frame count,
an independently advancing draw clock or wall-clock time.

Primary-dispatch output snapshots can now feed rendering directly, without a
second counter. Tests retain one frame ID across dispatches with serials
`6,6,7`, including the pre-saved-reference skip, and verify different supplied
samples on the repeated serial. A divisible serial still permits a draw on
each eligible invocation; it is not an RNG-deduplication key. Other tests cover
signed wraparound, negative serials, offset views, malformed snapshots and
source mutation after preview construction.

This is still prepared replay, **not the live RNG seed/reseed schedule,
cross-actor draw ordering or live update/presentation loop**. The
[native CRT stream](#native-crt-random-stream) can supply its raw draws, but
does not infer their global consumption order. It does not derive counters from
the animation index or choose browser-random samples. The existing UI/playroom
paths are unchanged. Achieving 1:1 live behavior still requires those original
random inputs and their dispatch schedule.

Checksum-pinned landmarks verify the live BallState argument at
`0x481bb0..0x481bc7`, its body-draw forwarding at `0x459177` / `0x45971d`,
the reference-capture serial source and increment at `0x47e705` / `0x47e73f`,
the caller's counter copy at `0x458f03`,
coincidence/modulo-six gate at `0x467e69`, single random draw and displacement
arithmetic at `0x467e99`, signed half-rounding at `0x467f08` / `0x467f3a`,
tip-only writes at `0x467fd1`, and subsequent thin-line call at `0x467ff9`.
Synthetic tests cover all factors, discarded low random bits, modulo wrap,
signed half ties, zero-draw branches, admission order, input snapshots and
failure propagation. A controlled BallState/sample trace exercises 102 Calico
surfaces across 17 material frames: an independent squared-integer rounding
oracle matches every raster, six frames visibly change, and combined
ball/line/whisker viewport replay remains exact. This trace is a test probe,
not recorded original-game RNG state.

#### Project Ball geometry reconstruction

Enable **Apply Project Ball geometry** and reload to apply the breed's original
position-adjustment rows. The supplied adult definitions contain **646 rows**
across 32 breeds. The row percentages are 10 through 150; percentages above 100
extend a point away from its anchor rather than clamping it. Duplicate rows
and their declared order are retained.

For each coordinate, the native rule is:

```text
delta = signed32((target - anchor) * percent)
target = signed16(anchor + trunc(delta / 100))
```

The signed 32-bit product and signed 16-bit result deliberately preserve native
integer wrapping. Division truncates toward zero, not floor or nearest rounding.
For example, anchor `(10, 20, 30)`, target `(7, 27, -1)`, and 50 percent produce
`(9, 23, 15)`. Positions are updated sequentially; later rows observe earlier
results. Radius, raw rotation bytes, texture state and visibility are unchanged.

The original engine applies these rows in **two separate passes**:

1. Apply rows whose two endpoints are base balls, in declaration order.
2. Build added balls from the resulting base pose and inherited raw rotations.
3. Apply rows with at least one added-ball endpoint, in declaration order.

Do not run every row in one pass or rebuild attachment children after the
second pass. For example, projecting an added parent later does not cause its
already-built children to follow it again. Added-to-base rows also belong to
the second pass. Hidden base balls remain valid anchors.

With attachments disabled, only step 1 applies; the status explicitly reports
how many added-ball rows were excluded. Malformed/out-of-range references,
more than 512 rows/balls, non-integer input coordinates, or applied rows
involving inactive attachment groups fail visibly rather than guessing.
The main playroom and both older preview modes remain unchanged when this
option is off.

Native evidence:

- `XBallzData::ProjectBallz` (`0x450cc0`): base-only endpoint guard at
  `0x450d63..0x450d7a`, signed multiply/divide and word writes at
  `0x450d9f..0x450ddd`. The three-integer rows advance with stride 12.
- `CatzModifyRawBallzData` calls `MoveBallz` then `ProjectBallz` at
  `0x45bb10` and `0x45bb2b`; the corresponding dog calls are at
  `0x4607a0` and `0x4607bb`. Earlier body/leg/face/head/ear/foot
  modifications are available as the opt-in static stages described above.
- `GetCartesianCoordinates` constructs added balls first
  (`0x456778..0x456810`), then processes rows with an added endpoint
  (`0x456885..0x456896`). The second-pass integer operations and XYZ writes
  are at `0x4568d0..0x456963`. It does not rewrite rotation bytes.

This recovers the projection rules and their attachment ordering, **not the
entire native pose**. Breed radii remain approximate. Move offsets remain
constant unless **Rotate Move offsets** is also enabled; that recovered stage
is described above. Head/body enlargement, face/limb extension and actor/head
tracking remain separate pending work.

Regression tests cover both passes, sequential/duplicate rows, negative
truncation, zero/identity/expansion/self projections, native overflow, hidden
anchors, post-projection child behavior, texture-state preservation, rejected
metadata and unchanged opt-out rendering.

### Raw animation-driven texture experiment

The placement inspector also supports **Load raw rotation trace**. Choose a
texture-eligible base ball and an original species animation index, then scrub
the frame slider. This connects original rotation bytes to the recovered sampler
without using camera yaw as a substitute. Only base balls using the selected
texture (and, for recolored swatches, the selected color) are offered. Colors
outside 10 through 149 are excluded from this experiment.

The ten-byte BDT point record contains XYZ signed shorts followed by three
signed rotation bytes at offsets 6, 7 and 8, and one retained, uninterpreted
byte at offset 9. The frame header is still **not** labeled as rotation data.
The raw-orientation API validates the original BDT header and frame bounds and
returns those bytes directly from the imported resource.

Recovered math/state behavior:

- The native sine/cosine tables use 256 units per turn, coefficients scaled by
  256, and signed half-away-from-zero rounding.
- `RotateBallPoint` passes bytes 7, 8, 6 through XZ, XY and YZ rotation stages,
  respectively. Each stage uses an arithmetic right shift by eight, not division
  that truncates negative products toward zero.
- The previous and current 256-scale bases are compared using the previous
  basis transpose times the current basis. This matrix operation instead uses
  signed division by 256 that truncates toward zero.
- The resulting Z row supplies `atan2(x, z)` and `atan2(y, z)` increments.
  Degenerate-axis guards and signed rounding follow the original routine.
  The native vertical guard also checks the current first basis vector's Y.
- A new native ball object initializes its previous basis to identity and its
  accumulated angles to zero. The experiment starts each trace at that state.
  After each frame, sampler wrapping/rebasing feeds into the next frame.

Evidence: original BDT-to-runtime ten-byte copy at `0x456697..0x4566c6`;
`RotateBallPoint` at `0x456420`, axis stages at `0x456070`;
`InitMath` at `0x490590`, initialized pi constant at `0x490e10`;
texture basis/angle initialization at `0x453a6f..0x453ae7`;
relative matrix at `0x4589d0`; angle increments at `0x45880a..0x458961`.
The texture angle divisor is confirmed as 2*pi by initializer `0x453e30`,
reading the double at `0x5a9490`.

**Scope:** these are raw base-species rotations with actor/head adjustments
held neutral, a fixed sampling diameter and one sample per original frame.
The single-ball inspector excludes added balls (use the skeleton experiment).
Species-specific pose modifications, active head
tracking, actor rotations, original render scheduling and native circle/fuzz
rasterization are not reproduced. The playroom renderer is unchanged.
This is not a claim of exact coat placement on a fully simulated pet.

Trace construction is bounded to 4096 frames and precomputed from the initial
state, so scrubbing backward or forward is deterministic. Changing swatch,
breed, ball, animation, diameter or manual angles invalidates the old trace.
Failed loads clear the sampled pose and disable the scrubber; retry is explicit.
All source data remains in the project asset bundle; no new import is required.

Validation covers rotation-byte extraction across all 938 base animations,
signed byte seams, fixed-point rounding, relative rather than absolute updates,
identity initialization and wrap-state carry. In the browser, Tabby animation 1,
ball 0 starts at requested texture angles `(-16, 59)`, reaches `(-17, 64)` at
frame 8, and returns to `(-16, 59)` at frame 17; the sampled stripe pixels change
at frame 8. These are verified experiment outputs, not original-game captures.

## Behavior-script lab

Open **http://127.0.0.1:8000/scripts**, or follow the link in the playroom's
inspector. This separate read-only lab never accesses browser pet saves.

The lab can also play original sound requests. Audio is off by default; enable
**Play original sounds (preview)** before running a trace. Converted files are
stored in `assets/audio`, with a provenance/checksum manifest and a bounded
in-memory hot cache. The original game files are never rewritten and generated
sound payloads are not committed to this repository.

1. Choose a breed and either its species-wide or breed-specific SCP resource.
2. Select an action ID and script variant. Filter by action ID or start/end state.
3. Inspect decoded instructions, including nested `rand2` expressions, original
   pool-word offsets, resource byte offsets and uninterpreted action metadata.
4. For a frame-only script, use **Preview frame-only motion**. For example, the
   supplied cat species resource's action **10**, variant **0**, references eight
   frames, numbered **15258 through 15265**.

This is not a complete SCP virtual machine. The frame-only preview supports standalone
frame references and literal `sequence2` ranges in either direction, interpreted inclusively.
It rejects calls, control flow, random expressions and side effects instead of
skipping them. Its camera centers the pet so translated original poses remain
visible. It plays once at 15 preview frames per second, not verified original
timing or world movement; it does not execute action state changes or flags. Frame
references are resolved through the species BHD directory, including ranges
crossing animation boundaries. Additional breed animation frames are not yet
resolved and produce explicit errors. A preview is limited to 4096 frames.

The importer reads the embedded command descriptors from `Petz 5.exe` as data.
The lab uses their project-local copy and does not need the executable.
If another executable revision has a different table layout, the decoder fails
explicitly rather than guessing.

### Browser control-flow runner

**Run bounded control-flow trace** executes a supported subset in JavaScript,
then requests geometry for the resulting frame IDs. It supports `playAction2`,
counted `startBlockLoop1` / `endBlock0` blocks, `startBlockChance1` / `startBlockElse0`,
`cueCode1`, global yaw drift/aiming/timed-alignment commands, and `rand2` with ordered literal bounds,
as well as plain frames and sequences. Calls resolve only within the
selected resource. Each trace shows action entry/return, selected variants,
the seed, work count, and frame count.

Programmatic traces also support `startBlockCallback2` through the optional
seventh `runTrace` argument, `resolveCallback(type, parameter)`, or the matching
`traceAction` options property. This synchronous resolver must return a
nonnegative signed integer block count. The native handler retains the complete
count, including the nondecrementing 999 sentinel, rather than coercing it to a
boolean. Else selection uses the same sprite-level previous-block storage as
counted/chance blocks. Operands resolve in order on each entry; skipped nested
blocks do not invoke callbacks or consume their operand randomness.

`evaluatePetScriptCallback` in `goal-selection.js` supplies the verified pet
dispatch: type 0 consumes one raw random sample and tests
`(sample >> 2) % 100 < parameter`; type 1 invokes an explicitly supplied
`context.canSoundAdult` predicate; type 2 tests explicit signed
`context.shellField30 === 0`. Other signed callback types return zero, matching
the native switch default. The adult-sound predicate is a required runtime
dependency, not an inferred age rule. Callback parameters are signed integers,
even for types that ignore them. Missing providers/context, asynchronous
results and invalid counts fail explicitly. Callback counts and execution
locations appear in trace events.

The inspector/playroom do not supply guessed callback context. Scripts requiring
callbacks still fail there until their live runtime inputs are wired; no new
inspector control is added. The existing research RNG for ordinary script
operands remains separate from the raw callback source and is not native RNG
parity. Tests cover all 32768 raw samples across percent thresholds, exact
invocation/operand order, nested skips, cross-action else state, limits,
failure propagation, and both original CAT 13 paths.

Try these original species actions with **variant 0, seed 1**:

| Resource | Action | Observed browser trace |
| --- | --- | --- |
| CAT | 454 | Calls action 227; 19 frames (6633 through 6651) |
| DOG | 305 | Calls actions 303 and 304; 18 frames |
| CAT | 583 | Random counted loops; action 146 runs three times; 99 frames |
| DOG | 1148 | Random counted loop; action 1050 runs four times; 20 frames |
| CAT | 1244 | 15 frames (2844 through 2858); yaw advances 2 units per frame, then drift stops |
| CAT | 1 | Enables yaw aiming; 21 frames (12576 through 12596), with four cue signals |

For an original script with a supplied turning target, try **DOG action 291,
variant 9, seed 1**, transitions off: 21 frames (8175 through 8195), ending at
yaw 58 native units after the child disables aiming.

These are control-flow traces, **not full original action execution**. Automatic
state transitions are opt-in, as described below. The runner does not perform
positional alignment or motion directives other than the supported channel-0 yaw modes,
apply remaining actor metadata, merge breed
overrides, or reproduce the original random state. A seeded LCG provides reproducible research choices,
not native random parity. Nested random bounds and reversed random bounds are
rejected: structural decoding does not establish their runtime semantics.
Unsupported commands, including those in a zero-count loop's script, fail
explicitly. Missing child actions do not fall back to another resource. No
partial result is played when execution or frame resolution fails.

Limits are 4096 output frames, 4096 expanded sequence frames per script, 20,000
preparation/execution work units (including motion updates, braking prediction and alignment lookahead),
256 action scripts, 32 call levels, and 16 active
nested blocks across calls. Native infinite loops stop at these bounds instead of freezing the
browser. An empty successful trace is reported without requesting geometry.

### Global yaw drift

The bounded runner now applies `setFudgerDrift2` for channel **0**, the
whole-sprite Y rotation channel. Native angles use **256 units per turn**.
Each emitted frame advances yaw by the current signed drift, with signed
32-bit addition followed by normalization to -128 through +128. Both signed
half-turn endpoints are preserved. Zero drift holds the heading; it does not
reset it. Drift persists through loops, calls, returns and automatic transitions.
Every isolated trace starts at yaw zero with drift zero, not at a recovered
actor/world heading.

Try a cat breed, **species:CAT**, action **1244**, variant **0**, seed **1**, with
automatic transitions disabled. The script selects drift 2 using the research
RNG. Its 15 frames have headings 2, 4, ..., 30 native units, then its final command
sets drift to zero. The final heading is **42.1875 degrees**. The frame scrubber
shows each recorded heading separately from the viewing-angle control; the
execution log also reports the final drift after completion commands.

Trace results include one `{yaw, step}` entry in `motionFrames` per output
frame and a separate `finalMotion` snapshot of heading and controller state. This preserves the
commanded turn direction during preview interpolation, even across angle wrap
or for steps larger than half a turn. Completion directives never rewrite
recorded frames; a trace without frames reports final drift without advancing
yaw. Frame-only previews have no script motion, and the main playroom's
prototype behavior is unchanged.

This is a bounded motion reconstruction, **not native visual or timing parity**.
Preview interpolation still runs at 15 frames per second and uses floating-point
trigonometry rather than the original fixed-point tables. Explicit glue joins
and their frame-heading correction are described below; world movement and
initial actor orientation remain unimplemented. Other Fudger channels fail
explicitly; channel-zero aiming is described below.

### Accelerated yaw aiming

The runner supports channel **0** for `setFudgerTarget2`, `setFudgerRate2`,
`setFudgeAimDefaults5`, `enableFudgeAim1`, `disableFudgeAim1` and `resetFudger1`.
Channel operands must be literal zero or `rand2(0, 0)`; other selections are
rejected during script preparation, including inside skipped branches.

The isolated controller uses the recovered **ScriptSprite initialization**
baseline: idle mode, zero heading/velocity/target, aiming **disabled**, maximum
rate 10 native units per update, acceleration 10/3, damping 0.9, and braking
parameter zero. This is not a reconstruction of a live pet's world/AI state:
actor-specific initialization and later external changes are not reproduced.

- Setting a target normalizes it and selects aim mode, but does not enable aiming.
  Enabling/disabling aiming does not switch modes and does not affect drift.
- Aim updates predict stopping distance by summing decelerating velocities,
  choose acceleration or braking, clamp speed, round the output heading
  (signed halves away from zero), and damp stored velocity.
  Angular direction uses the shortest difference, with half-turn ties positive.
  Native stopping/capture comparisons use the raw target, so wrap-boundary
  overshoot is retained instead of replacing the algorithm with a lerp.
- Rates are hundredths of native angle units per update. The acceleration
  divisor and damping/braking parameters come from the five-operand defaults
  command (channel plus four settings). Negative optional defaults retain their
  current values. Acceleration has a minimum of one.
- Reset restores saved rate/acceleration/damping and switches yaw to idle.
  It does **not** zero heading, velocity, or target, or change the enable flag.
  Disabling aim preserves velocity until it is enabled again.
- Each stopping-distance prediction has the native 10,000-iteration ceiling
  and also consumes the trace's shared work budget. Negative rates, a zero
  acceleration divisor, damping above 100%, and a braking parameter of
  `INT_MAX` are explicitly rejected rather than reproducing unstable arithmetic.

`motionFrames` retains `{yaw, step}`: drift records its commanded step; aiming
records its rounded, pre-normalization change. `finalMotion` contains physical `yaw`,
`channelYaw` (the most recent controller output, before any glue correction),
`drift` (the stored drift setting), `mode`, `target`, `aimEnabled`, `velocity`,
`rate`, `acceleration`, `damping`, `braking`, and a nested `alignment` snapshot.
The lab shows final controller
state separately from each displayed frame's step. Completion directives do not
rewrite the recorded frames.

**Try CAT action 1, variant 0, seed 1, transitions off.** It now runs instead of
rejecting its enable command. Its cues occur on displayed frames 3, 11, 13 and
21. Because this isolated action supplies no target, enabling aim must not
invent a turn. Tests additionally give that unchanged original action a target
from a clearly synthetic caller and verify the resulting accelerated rotation
changes the rendered pixels.

The implementation is based on read-only disassembly, not native execution or
matched original-game captures. JavaScript uses binary64 arithmetic, not an x87
extended-precision emulator; edge-case numerical parity is not claimed.
World-target selection, predictive positional alignment and all
anatomical channels remain unsupported. The verified no-setup alignment rules
below now allow DOG action 291 variant 9 to execute its child action 288.
The renderer, preview timing and main playroom retain their existing limits.

### Timed yaw alignment and setup/go/stop

`alignFudgeBallToPtSetup2(0, target)` prepares a yaw target without changing the
current mode. `alignBallToPtGo0` consumes the pending request and initializes
timed alignment **after the next emitted frame has advanced**, not before it.
Only canonical targets -128 through +128 are enabled; out-of-range raw targets
remain rejected because this native setter does not normalize them.

The native initializer scans the rest of the current prepared script until the
first stop marker or action boundary. This is **lexical lookahead**, not a dry
run of all future execution: expanded sequences contribute their frames, but
loops are not repeated, chance branches are not chosen and child calls are not
expanded. Random frame tokens consume a random draw during lookahead and again
when executed; random command operands are skipped without drawing.
The scanner shares the existing work budget.

With N following frames, the controller computes the shortest yaw difference
from the already-updated heading and divides it by N. Each following update
adds the difference between truncated old/new cumulative values. This is
truncation toward zero, not the aim mode's half-away rounding. It switches to
idle after N updates and does not resume the previous aim/drift mode.
Binary64 preview arithmetic is retained; no exact final-target snap is added to
hide possible accumulated numerical differences from native x87 arithmetic.

Important distinctions verified in the executable:

- **Go without a pending setup is a no-op.** The log says so explicitly.
  The lab starts with no external positional request; it never invents one.
- **Stop is a lookahead delimiter, not an immediate cancellation command.**
  A previously initialized alignment can continue past it if control flow
  skipped some of the lexically counted frames.
- A zero-frame window does not start the mode or consume the channel's pending
  setup. Commands after the last output frame are reported without inventing
  additional animation updates.
- Setup and active controller state survive calls/returns and transitions.
  The mode is independent of the aim enable flag. Positional setup
  `alignBallToPtSetup3`, `alignScripts0`, alignment blocks and
  non-yaw channels remain explicitly unsupported.

The `finalMotion.alignment` snapshot contains `target`, `pending`, `remaining`,
`increment` and `accumulated`. A separate `alignmentRequest: {armed, queued}`
records the request latch and whether initialization awaits a frame. The lab
log records the counted window and exact initialization boundary.

**Original DOG example:** action **291**, variant **9**, seed **1**, transitions
off, chooses target 119 and calls action 288 variant 1. Its first six frames
have yaw zero; seven enabled-aim frames produce 3, 9, 18, 28, 38, 48, 58; the
remaining eight frames hold 58 (**81.5625 degrees**). The child's go command has
no pending setup in this isolated trace. That is verified control flow, not a
skipped positional effect or a claim about the original actor's world state.

Tests also use a clearly synthetic caller to give unchanged CAT action **398**
a timed target of 128. It emits 17 frames, initializes after displayed frame 4,
turns over the next eight frames, and retains both its cue positions and repeated
frame 1293. Full original callers of this helper still require unimplemented
look-target and layered-action commands.

### Original sound requests and PCM conversion

`soundPlay1` through `soundPlay5` evaluate their operands, discard negative
candidates, and choose **one** remaining ID. A choice consumes a random draw
even with one candidate; an all-negative list does not. These use the existing
research RNG, not the original game's random sequence. `sounds` in the trace
contains `{id, frameIndex, actionId, scriptIndex, wordOffset}` records, ordered
by execution. Boundary zero precedes the first pose; boundary N follows N
emitted poses. Calls, loops, cues and completion requests preserve their order.
The trace is limited to 256 sound events.

Sound IDs are resolved using the adult breed's LNZ `[Sounds]` TXT resource,
not a guessed species-wide filename or another breed's voice. Known local
breed/species/common WAV banks are searched by resource name. Missing clips
and conflicting overrides fail explicitly. In particular, Bulldog sound 429
maps to absent `XTRA01`; DOG action 1 can record that request with audio off,
but audible playback correctly rejects it instead of substituting a sound.

The server converts PCM, mono IMA ADPCM and mono Microsoft ADPCM into standard
PCM WAV, retaining **the original sample rate, channel count and decoded
samples**. No MP3 re-encoding or downsampling is performed. PCM stereo and
8-/16-bit source widths are preserved. Windows, FFmpeg and extra Python
packages are not required for runtime conversion.

Validation against this installation covered **4,364 WAV resources/files**:
3,056 IMA ADPCM, 665 Microsoft ADPCM, 629 mono PCM and 14 stereo PCM, including
toy, scene, clothing and loose-file sounds. Every one converted successfully.
Mid-block samples from **1,046 original ADPCM clips** matched Windows ACM's
decoders byte-for-byte in an independent development check.

Some packed originals have defective RIFF/data lengths. The decoder recognizes
the IMA packing defect that omits block headers from the advertised data size,
uses the physically stored payload, and reports the repair. Some fact counts
exceed the available samples by exactly one; the output reports that discrepancy
and never invents a replacement sample. Larger inconsistencies, unsupported
formats and invalid block states remain explicit errors. Each conversion is
bounded to 1,000,000 frames; all sounds in the validated installation fit.

`GET /api/sounds/{breedId}?id=N` returns verified metadata, warnings and a PCM
URL. `GET /api/audio/{breedId}?id=N` returns `audio/wav`. Successful conversions
are saved under `assets/audio` and cached for up to 32 breed/index pairs in
server memory. Source/output SHA-256 hashes and a converter version determine
whether a persisted result can be reused after restart. Changed or damaged
generated files are regenerated with a warning. The lab preloads and
verifies all requested clips before playback, at their source sample rates,
with at most 32 distinct clips and 32 simultaneous voices. Muted traces record
requests only; they do not claim successful resource resolution.

**Try Bulldog, species:DOG, action 133, variant 0, transitions off, audio on.**
It emits frames **2980-2994** and requests the original `BD_SNIFF01` at displayed
frames **1 and 10**. That clip has **5,538 samples at 22,050 Hz**.
Stopping, scrubbing, changing selections/preferences or hiding the tab stops
audio. Natural completion lets sound tails finish; completion requests are
dispatched after the final pose's interval. Scrubbing never replays a sound.

Native evidence: `HandleSoundVerb` at `0x485550` filters candidates and selects
one at `0x4857b6..0x4857f2`; `GetSoundName` at `0x48c950` skips the list header
and reads a zero-based row. The isolated sound baseline is volume 100, pitch 0,
pan 0, non-looping (`XSound` constructor `0x48b9b0`). Sound queues, loop/stop
verbs, pitch/pan/volume directives, actor suppression state and cue-driven
foley remain unimplemented. This is opt-in lab playback at preview timing,
not full playroom audio or original-engine timing parity.

The full asset import above also imports every sound. For an audio-only
research refresh, stop the server and run:

```powershell
python -m petz.audio --game-dir 'D:\Others\Petz 5'
```

The output mirrors the source `Resource` hierarchy. PE sounds use filenames
such as `assets/audio/Dogz 5 Snd.dll/WAV-BD_SNIFF01-1033.wav`; loose WAV files
retain their relative names. `assets/audio/manifest.json` records source names,
hashes, decoded format and repair warnings. Re-running the import verifies and
reuses matching files. Files and the manifest are replaced atomically; an
interrupted import can be resumed. Do not run bulk import and the server
concurrently. Back up/copy the entire `assets` folder with your deployment;
generated source, audio and texture folders are excluded from Git.

### Explicit glue joins between poses

The lab supports `glueScripts0` and `glueScriptsBall1(index)`. The last request
before an emitted frame wins; it preserves one base ball's projected X/Y at
that next join, rather than pinning the ball for the rest of the action.
Requests survive calls/returns and actual loop execution. The default point
is the **chest**, not a paw: CAT ball **6**, DOG ball **50**. Negative or
out-of-range explicit indices select the resolved default. Added balls are
outside this selector's base-skeleton range; hidden base balls remain usable.

The model API now supplies `defaultGlueBall` and one `frameHeadings` value per
pose. Headings use the raw neck-to-butt X/Z vector, before breed moves and
attachments: CAT neck/butt **36/3**, DOG **54/49**. The signed 32-bit squared
length must be at least **500**; otherwise the API reports `null`. A valid
heading is `atan2(dz, dx) * 256 / (2*pi)`, rounded half away from zero.

At a glue boundary, the runner advances the yaw controller, then compares
**new raw heading minus old raw heading**, without normalizing that difference.
If both headings are valid and the difference is outside inclusive **-6..6**,
it adds the difference to physical yaw and normalizes the result. Timed
alignment initialized on that same frame still reads the controller's
pre-glue `channelYaw`; the next update consumes corrected physical yaw.
Interpolation uses the short glue correction, not an artificial full turn at
the signed heading wrap.

`runTrace(root, actions, resolveAction, seed, transition, resolveGlue, resolveCallback)` accepts
an optional asynchronous metadata resolver. It receives the previous/current
frame IDs and must return matching `frameIds`, `frameHeadings`,
`baseBallCount` and `defaultGlueBall`; the existing bounded frame POST supplies
these fields. Missing or malformed metadata fails explicitly. The trace adds
`frameGlueBalls` (resolved base index or `null` for each emitted frame) and
`completionGlue` (unconsumed selector or `null`). Completion requests never
alter the last frame. A glue command before the first emitted pose fails
because the isolated lab has no preceding actor pose.

`prepareTraceModel` validates the geometry/timeline match. For traces with a
glue join, the renderer accumulates screen-plane translations, uses the first
frame as its fixed centering/ground reference, and holds the anchor throughout
interpolation at the join. Camera changes recompute the projected corrections.
No-glue traces and ordinary playroom models retain their old centering and
grounding behavior. This is an orthographic preview, not recovered world-space
movement, perspective-depth anchoring, or automatic paw planting.

**Try a dog breed, species:DOG, action 205, variant 0, seed 1, transitions off.**
Its ten frames are **3461-3465**, then **3476-3480**. The chest is glued at
displayed frame **6**; raw headings there are **61 -> 59**, so no yaw correction
is needed. Actions **98** and **204**, variant 0, also execute their original
glue/cue joins. Tests check the actual projected anchor at multiple camera
angles and interpolation samples, not merely the presence of a command log.

Read-only native evidence: `GetGlueBall` at `0x47e790` bounds selectors using
the `[Num Ballz]` field paired at `0x46ed63..0x46ede5`; default resolution at
`0x4709f5` uses the second `[Key Balls]` entry, then zero. CAT/DOG heading
calculation is at `0x45bbeb` / `0x46083b`. Static initializers `0x45e620` /
`0x4633e0` copy the verified binary64 full-circle constant
`6.283185307179586` into their runtime divisors. `CheckAlignment` returns the
raw difference; `0x4851cb..0x485216` gates yaw correction and calls
`MoveFrameRectBall` (`0x454c80`). The optional head adjustment is gated by
`lookAtUser0`, which remains unsupported. The separate depth-correction flag
starts zero in the BallState constructor and its non-default mode is not
implemented. This evidence is disassembly, not original-engine execution.

Automatic glue/alignment insertion from action metadata, predictive
`alignBallToPtSetup3` clone/advance/restore behavior, head/eye targeting, and
exact original rendering remain unsupported.

### Conditional blocks and frame cues

Chance blocks evaluate `roll < threshold`, with the roll in 0 through 99.
The reproducible research RNG determines the roll; it does not match the
Windows game's random stream. Else blocks invert the previous block result at
the same runtime nesting depth. This also applies after counted loops and
across action calls, not only to a syntactically adjacent chance block.
Else without an initialized result fails explicitly. Callback, dialog, listen
and alignment blocks remain unsupported.

For example, **SCP/CAT, action 1250, variant 1**, with state transitions disabled:

| Seed | Branch | Called action | Frames |
| --- | --- | --- | --- |
| 1 | Chance entered | 76 | 11176 through 11184 |
| 1500 | Else entered | 80 | 11201 through 11209 |

`cueCode1` records a cue signal instead of skipping it. Supported IDs are 0
through 31. Bits accumulate until the next emitted frame and then reset;
repeated cues set the same bit without toggling it. Cues can cross action-call
boundaries. Signals after the last frame remain completion signals and are
not attached retroactively to that frame.

The runner returns:

- `frameCueMasks`: one unsigned 32-bit mask per emitted frame.
- `cues`: ordered records with `code`, zero-based `frameIndex`, `actionId`,
  `scriptIndex` and original `wordOffset`. A record at `frameIds.length`
  belongs to completion, after all motion.
- `completionCueMask`: the remaining flags at trace completion.

The execution log retains cue commands and branch decisions. Use **Inspect
trace frame** to pause and inspect the cues at an exact displayed frame.
For **CAT action 15, variant 0**, the twelve frames run from 2807 through 2818;
displayed frame **9** has cue **19**, and frame **12** has cue **20**.
These are frame positions in the emitted trace, not verified native timing.

Cue flags in the **research trace runner** remain signals only: that runner
does not dispatch them to sound, footsteps or other world-effect consumers.
The separate native primary/contact adapters forward verified contact requests
to an explicitly supplied sink. The DownloadArea adapter now selects native
sound and foot-sprite requests; their live resource/playback/sprite lifecycles
remain unfinished. The lab never substitutes invented sounds or effects.

### Automatic state transitions (experimental)

Enable **Insert state transitions**, enter an **Initial state ID**, then run the
trace. This changes both the selected action and nested/repeated action calls:
eligible connecting actions are inserted before an action whose start state
requires them. The log records those insertions and declared state changes.
Leaving the checkbox off preserves the earlier control-flow-only behavior.

For a visible example, select **SCP/CAT, action 12, variant 0**, set the initial
state to **40**, and enable transitions. The runner inserts action **10** to get
from state 40 to 130, then executes action 12 to reach state **116**. The result
is **23 frames**: eight from the connecting action and fifteen from the selected
action, rather than just the selected action's fifteen frames.

Cue-bearing bridges now work too: from state **130**, **CAT action 10** inserts
action **525**, producing **17 frames**. Both cues 19 and 20 are present on
displayed frame 9, and the final state is 130.

Only actions marked eligible by metadata word 2 (zero-based) can connect states.
A differing start/end state alone is not sufficient. The first eligible action
in ascending action-ID order wins a duplicate edge; the log reports duplicates.
Search prefers one action, then two, up to five. For four- and five-action paths,
the native tie order prioritizes the first and last intermediate states before
the interior states; a generic breadth-first search can choose a different path.

The header's preserve-state value leaves the current state unchanged at action
boundaries and bypasses transition insertion. The initial/default-state value
also has special bypass behavior. These are numeric state semantics, not names
or meanings guessed for individual poses. Cat and dog preserve-state values
differ (0 and 1 respectively).

State-aware traces still omit automatic alignment and automatic glue insertion,
motion directives other than the supported channel-0 yaw modes and other actor effects. An unsupported connecting script,
missing route, or absent action stops the whole preview explicitly. Downloaded
state extensions and species/breed merging are not enabled. Transition search
has a 100,000-work-unit budget per request and accepts at most 4096 states and
20,000 action records; inserted actions also share the runner's existing limits.

#### Native evidence for the supported control flow

Read-only x86 disassembly of the supplied executable established the following.
Addresses below are virtual addresses in that executable, not portable offsets.
Its SHA-256 is
`908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab`.
No original implementation or extracted binary payload is bundled.

- `ScriptSprite::PushScript`, `0x481119` through `0x481162`, expands `sequence2`
  inclusively upwards or downwards before execution. Random sequence operands
  are resolved during preparation, so loops reuse the expanded sequence.
- `PopScript`'s `playAction2` handler reads an action ID and a repetition count;
  nonpositive counts enqueue nothing on the ordinary non-talking path.
  Following-token lookahead precedes that count gate and can consume raw
  randomness even when the call is skipped; restoring its cursor does not
  restore the random source. The loop at `0x483511` calls
  `PushStoredAction` once per repetition. `PushStackList` is called once before
  this loop; `PushScript` appends the scripts to that child queue in preparation
  order. Calls resume the parent queue after the child queue drains.
- The counted-loop branch at `0x482b5b` reads the count. At `0x482d72`, zero
  skips the block; nonzero counts save the loop body position.
  `endBlock0`, `0x4838ab`, decrements and repeats while positive, except that
  `999` never decrements. Negative loop counts are not enabled in the runner.
- `Stack::ResolveRand`, `0x48d6c0`, uses an inclusive span for ordered literal
  bounds and calls raw imported `rand()` directly, shifting its result right
  by two. It is separate from the script selector table used during sequence
  preparation. The explicit runtime adapter above preserves both signed-span
  branches; the research runner does not reproduce global seeding or effects'
  consumption of this raw source.
- The chance handler, `0x482b91` through `0x482bda`, compares a random value
  modulo 100 strictly against its operand. The else handler at `0x482c5c`
  tests the previous result at the current block depth for zero and stores
  its inverse. Block results are sprite-level state, not local variables in
  each called action.
- Callback blocks at `0x482bdf..0x482c57` resolve the type before the
  parameter, then call sprite vtable slot `+0x11c`. The full returned count
  enters the shared block path at `0x482d72`. Both pet vtables point to
  `PetSprite::HandleCallbacks` at `0x57e250`: type 0 forwards the parameter
  to `percentChance`, type 1 calls `CanISoundAdult`, type 2 tests shell+`0x30`
  for zero, and the default returns zero. `percentChance` at
  `0x420b90..0x420bac` always consumes a raw sample, shifts by two and uses a
  strict, unclamped threshold. These dispatch and arithmetic landmarks are
  checksum-pinned; supplying adult-sound behavior remains the caller's job.
- `cueCode1`, `0x4847f7` through `0x484838`, ORs a shifted bit into the cue mask.
  `IsCued`, `0x47e620`, tests that mask. `PopScript`, `0x482723`, clears it
  at the start of the next script-advance call. `CheckForFootstepCues`,
  `0x4861d0`, is a separate consumer, not part of cue flag assignment.
- `LoadScripts`, `0x47dc29` through `0x47dc44`, copies the four header words into
  state-count, default-state, preserve-state and extended-state-count fields.
  At `0x47e29b` through `0x47e3ac`, it adds differing-state actions to the
  transition table only when the 16-bit field at action-record offset `0x14`
  is nonzero; an occupied edge is retained rather than overwritten.
- `BuildTransition`, `0x47f810` through `0x48032f`, searches the table for one
  through five actions, scanning intermediate numeric states in the order
  described above. This is a bounded ordered search, not arbitrary pathfinding.
- `PushTransitionToNeutralPos`, `0x480330`, bypasses matching, preserve and
  default states before building a bridge. `PushStoredAction` plans transitions
  and advances the queued end state before another repetition is prepared.
- `actionStart1` at `0x482870` and `actionDone0` at `0x482989` update the live
  state from the action's declared start/end unless that value is the
  preserve-state sentinel. Nested calls plan from this live state.
- `PushStoredAction` also inserts alignment commands. The research trace runner
  models declared-state and transition planning, not those actor-level effects.
  The separate native preparation adapter retains the injected commands.
  The incremental primary runtime applies their supported action-boundary
  state changes and sets the alignment request flag; it does not consume that
  request inside primary frame dispatch. Native `0x48492f..0x4849df` consumes
  an intermediate frame, applies normal movement then heading correction and
  glued movement, saves the reference state and jumps back to dispatch.
  `stepNativePrimaryDispatch` now wires both movement paths and the reference
  lifecycle into the shared executor; the command-only entry point intentionally
  remains bounded and does not consume alignment requests.
- `UpdateRequestedFudgerList`, `0x4813a0`, selects 59 individual channels,
  each 184 bytes; zero selects the first channel, not all channels.
  Selectors 59/60/61 select pairs 6-7/8-9/19-20; selector 72 selects all
  channels. Other nonnegative selectors above 58 select none.
  `GetXYZRotation`, `0x47f600`, returns that channel's current value as Y.
  `UpdateFudgers`, `0x485960`, applies it to the ball-state yaw at `+0x31f8`.
- `setFudgerDrift2`, `0x483a2e`, selects channels and calls `SetDriftTarget`,
  `0x469cd0`, which stores the increment and sets update mode 3.
  `InternalUpdate`, `0x46a4f0` through `0x46a50e`, adds that increment to the
  input angle and normalizes circular modes. `NormalizeAngleFunc`, `0x490760`,
  uses a 256-unit period with signed half-turn endpoints.
- `PopScript` assigns the selected frame at `0x484a80`, then dispatches
  `UpdateFudgers` at `0x485167` before subsequent alignment/geometry work and
  returning at `0x48535d`. The isolated trace steps yaw before recording each
  output pose; the subsequent native alignment corrections are not reproduced.
- `InitMath`, `0x4906e9` and `0x4906f3`, assigns the named cosine and sine table
  pointers. `XBallz::sRotatePoint`, `0x456080` through `0x4560af`, uses these
  tables for `x' = x*cos + z*sin`, `z' = z*cos - x*sin`, establishing the yaw
  sign used in the browser. Native fixed-point geometry rounding is not emulated.
- `InitScriptSprite`, `0x47ccf5` through `0x47cd29`, initializes yaw as circular
  mode 1, calls `SetDefaultAimRate(1000, 3, 90, 0)`, and sets its aim-disabled
  byte. The Fudger constructor at `0x469a40` initializes velocity to zero and
  the reset target to `INT_MAX` (no target).
- `SetAimTarget`, `0x469be0`, selects mode 2 without touching the enable flag
  or velocity. `SetAimRate`, `0x469c90`, scales by the double 0.01 and derives
  acceleration with a minimum of 1. `SetDefaultAimRate`, `0x469c10`, retains
  negative optional settings and saves rate/acceleration/damping for reset.
  The SCP defaults handler at `0x483e38` passes its four settings in that order.
- `DoFudgeModeAim`, `0x469e40` through `0x46a1b4`, contains disabled-aim bypass,
  shortest angular difference, bounded stopping-distance summation divided by
  `(braking + 1)`, raw-target capture/braking comparisons, speed clamp, signed
  half-away rounding and velocity damping. `MinDiffAngle`, `0x490730`, gives
  positive 128 for either half-turn tie. The conversion helper at `0x594300`
  dispatches to imported `_ftol`; constants 0.5 and 0 are at `0x5a9570/78`.
- `Reset`, `0x469b80`, restores the saved rate fields. With yaw's no-target
  sentinel, it sets mode zero without clearing velocity, target or enable state.
  The enable handler at `0x483d1f` clears only the aim-disabled byte.
- `alignFudgeBallToPtSetup2`, `0x484720`, sets the positional selector to -12
  (no ball-position correction), arms the request, and calls `SetupAlign`,
  `0x469cf0`, to retain a per-channel pending target. The go handler at
  `0x484701` only queues initialization when the request is armed. The stop
  opcode's dispatch entry goes straight back to the command loop at `0x48272f`.
- `InitializeAlignRequest`, `0x4817a0`, scans future prepared words and restores
  the script cursor. It counts frames through `0x481843` and calls each
  channel's `AlignOverStepsGo` at `0x48187a` only for a positive count.
  `Stack::Skip`, `0x48d680`, skips random operands without evaluating them.
  Initialization is called at `0x48533b`, after that frame's Fudger update.
- `AlignOverStepsGo`, `0x469d00`, consumes a pending channel target, resets
  cumulative motion, computes angular difference/count and selects mode 4.
  `InternalUpdate`, `0x46a516` through `0x46a577`, applies successive truncated
  cumulative differences and returns to idle when the count expires.
- Positional setup follows a different path: after the yaw setup, selector -12
  exits at `0x481888`; an actual ball selector uses `Clone` (`0x47c550`),
  speculative `PopScript` advances, `GetBallOffset` (`0x455140`) and
  `RestoreFromClone` (`0x47c5d0`) before computing screen-position correction.
  `ProcessAlignRequest`, `0x4816f0`, applies that correction to the sprite rect.
  The clone/predict/restore path is **not implemented**; the separate
  `stepNativePostGeometryMotion` adapter now advances explicit initialized
  correction state and the subsequent Y/X translation channels.
- `ResetParams`, `0x47edfc` through `0x47ee02`, clears the active/pending
  positional request flags. `GetGlueBall`, `0x47e790`, can fall back to a
  species-data default for invalid/special IDs; callers must still supply that
  default explicitly. `MoveFrameRectBall` (`0x454c80`) is now implemented by the explicit geometry
  helpers, while positional prediction/initialization and final scene commit
  remain separate unfinished work.

### Verified SCP structure in the supplied installation

- A 62-byte `PFM_[V2.001]` header is repeated exactly as a footer.
- At byte 62 are four 32-bit header words: state count, initial/default state,
  preserve state, and extended-state count. The latter two remain available
  as raw `headerWords` as well. Action count is at byte 78.
- The action table begins at byte 82, with 32-byte records. Each contains an ID,
  script count, start/end states, twelve metadata bytes, and a script-pool word
  offset. Metadata remains available raw; only the verified transition-eligibility
  word is currently exposed as a named boolean.
- A 32-bit pool length follows the action table. Script lengths include their
  own length word; action offsets must resolve to actual script boundaries.
- Opcode tokens begin at `0x40000000`. Command names, operand counts and raw
  type signatures come from 48-byte records discovered in the executable.
- Operands can contain prefix `rand2` expressions, including negative bounds.
  All 34 supplied resources have at most one expression level inside an operand.
  The decoder can preserve deeper synthetic expressions, but that is not evidence
  of support for random expressions nested inside other random expressions.
- The original descriptor for `setFudgeAimDefaults5` declares five operands but
  contains six type characters (`f#####`). The decoder preserves that discrepancy
  and uses the explicit count, not a guessed arity from the name or signature.

The supplied files yield 100 command descriptors and 34 unique SCP resources:
6,118 action records and 16,021 scripts. These counts describe the tested
installation, not a promise that every Petz release or modified breed has the
same structure. Species and breed script overrides are not merged yet.

## Fidelity boundaries

These boundaries describe the **default playroom**. The coat inspector has
separate opt-in texture and anatomical experiments described above; these
are also used by the separate `/original` playroom, not the default playroom.

Playroom breed rendering is approximate. Added ear/body geometry is now included, but
attachments use fixed XYZ offsets rather than recovered animated local axes.
Textures, fuzz, paintballs, full breed proportions/scaling, Project Ball,
random LNZ variations, exact outline rules, and original rendering order are
not implemented. Consequently some breeds still look substantially different
from the original game.

Nonzero add groups stay hidden because their activation behavior is unresolved.
Optional size-reference offsets use static base-ball sizes. Negative size
markers such as the Dogz tongue marker stay zero-sized; their dynamic sizing is
not reconstructed. The optional Linez draw-after flag is interpreted.
The ninth-field outline mode requires the opt-in native surface preview;
other extra fields remain uninterpreted.
The in-browser inspector displays these limitations from the model response.

The scene is a background image, not the original interactive environment;
movement uses a rectangular prototype floor rather than decoded scene geometry.
Needs, feeding, chasing and movement are new prototype logic, not recovered AI.
There is no original genetics, breeding, growth, automatic playroom sound, mini-games, clothing,
toy behavior, multi-pet interaction, or `.pet` import/export.
The original breed and scene DLLs also contain executable code; extracting their
resources alone does not reproduce that code's behavior.

## Implementation

- `petz/assets.py`: bounds-checked x86 PE resource reader; partial LNZ,
  BHD/BDT and BMP/DIB decoding. No `LoadLibrary`, executable launching or extraction.
- `petz/server.py`: local development HTTP server with fixed static/API routes.
- `petz/scp.py`: independent SCP reader, executable descriptor discovery, nested
  expression decoder, and restricted frame-trace compiler.
- `web/`: browser UI, Canvas rendering, prototype simulation and local save.
- `web/renderer.js`: isolated model projection and tapered-line renderer, shared
  by the playroom and browser regression tests.
- `web/script-vm.js`: bounded, browser-native control-flow trace runner.
- `web/transitions.js`: transition eligibility, bounded ordered path search and
  special-state handling.
- `tests/`: generated binary fixtures and HTTP tests, plus opt-in local-asset tests.

Malformed or unsupported resources produce visible errors instead of substitute
assets. An invalid existing browser save is left untouched and saving is disabled
until its `petz-online.prototype.v1` localStorage entry is explicitly cleared.
PE data is cached in memory (up to six files); restart after importing asset updates.

## Validation

No installation step is needed:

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

## Format research and deployment

The supplied installation has x86 PE32 containers under `.cat`, `.dog`, `.toy`,
`.clo`, `.env` and `.dll` extensions. Adult breeds include LNZ text; scenes include
BMP backgrounds; the species DLLs include BHD directories and **BDT** animation
payloads. The directory/frame layout documented in the community as BHD/BHT also
matches the sampled BDT resources in this installation.

Useful prior work:

- [Petz file-format research](https://github.com/thenickdude/petz-file-formats)
  and [animation format description](https://github.com/thenickdude/petz-file-formats/tree/master/animations).
  The implementation here independently uses Python's standard library.
- [PetzNET](https://github.com/faebots/PetzNET): a separate library documenting
  support for breed/LNZ data; not a dependency of this project.
- [LNZ field documentation](https://petz.miraheze.org/wiki/LNZ) and
  [LNZ Pro field guide](https://petz.filthyhippie.net/lnz-pro-101.html):
  corroboration for Add Ball and Linez layouts found in the installed resources.
- [OpenPetz](https://github.com/OpenPetz/OpenPetz), inspected at commit
  `6ea7ddf76ba7d4f323605fe09ce761280fa92658`: SCP research supplied initial format
  leads. The decoder here is independent, uses no OpenPetz dependencies or copied
  source/assets, and verifies those leads against locally supplied game data.

No proprietary game code or assets are redistributed with this project.
Inspection stays local to the browser; explicit individual preview sends decoded
LNZ definitions to your own application server for transient rendering.
“Abandonware” does not itself grant redistribution rights; keep your game files
private and use assets you are entitled to use.

Docker deployment is intentionally deferred. This loopback-only standard-library
server is **not production-ready** and should not be exposed directly. A home
deployment will need an appropriate production serving layer, authentication,
TLS, server-side save decisions, and a read-only mount of privately supplied
assets. Multiplayer and shared simulation would be separate features, not
something Docker supplies automatically.
