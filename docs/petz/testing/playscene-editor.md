# Playscene Editor checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the PlayScene Editor: its File menu, saving and overwriting and deleting playscenes,
validation of pictures on Save and on Browse, and playing in a custom playscene. The Editor is described in
[PlayScene Editor](../world/playscene-editor.md).

Browser checks run the published page in headless Edge with their own storage and real input, end with the game's
Close and need a new folder for `--out`.

## Editor overwriting a saved playscene

`python -m tests.petz.check_browser_native_editor_overwrite --runtime worker --out <new-directory>`
checks repeated **File > Save Now** on a saved custom scene; use `--runtime main`
for MAIN. Both runtimes create two scenes, visit the target, return to the
Editor, change its description and save it twice. Each overwrite frees the
exact previous custom Area, clears its borrowed previous-scene reference,
retains one replacement without increasing the registry count, and preserves
the other scene's complete stored record. Native file reads agree with stored
bytes; a clean restart and an actual page refresh retain the replacement and
survivor. Both native Close checks finish with zero tracked owners.
After the two saves the check reads the place of the game window (`s_AreaLoc`
`66a0c8`), goes to the Family Room and from there to the saved playscene through
Go To > Custom Scenes, and finds the place unchanged each time
([the original's defect](../world/bugs/original/saving-over-a-playscene-empties-the-window-place.md));
without the fix this stage fails with the place at 0, 0, 0, 0. With it both runtimes pass.
The browser cases use plain custom scenes and description edits; they do not
cover every embedded bitmap, sound, or populated-room replacement.

The original `Oberon::RemArea` at `4cd710` removes registry references and
returns the Area without destroying it. The Editor's `10010b98..10010bd9`
then checks for `Area_Editor`, invokes its adjusted deleting head with flags 1,
and loads the replacement. Component tests cover interior-vector rebuilding,
last-entry removal and reuse, translated names, allocation-failure preservation,
null holes, and destruction before replacement loading. This restores
original behavior in the port; it is not an original-game bug correction.

## Editor File menu and custom-scene deletion

The Editor's browser-owned File menu retains Save Now and adds Delete... for
an owned saved custom playscene. The durable check is
`python -m tests.petz.check_browser_native_editor_delete --runtime worker --out <new-directory>`
(use `--runtime main` for MAIN).
Both runtimes pass. Each run creates two custom
scenes, visited the target and returned to authoring page 0, then selected that saved scene.
Escape and No preserved its stored/native bytes and selection; Yes removed
its file and catalog entry, reset the unnamed draft, and preserved the other
scene's exact bytes and metadata. Clean restart and an actual page refresh
kept the target absent and the survivor intact; public stock scene choices
were unchanged in both runtimes.

Focused regressions cover owned-file eligibility, initialized custom Hosts,
current/pending scene rejection, confirmation revalidation, recoverable
storage failure, canonical Area retirement and previous-scene reference
invalidation, and exact Host-key removal without touching another Host.
The application menu regression executes its actual dispatch callback so
confirmation and storage intents reach the asynchronous modeless procedure.
The special page-20 name-control clearing is source-reviewed protection,
not a separate end-to-end page-20 deletion result. Independent uploaded
backgrounds and sounds are not removed with the scene.

The Node tests use a real Editor Area, Horizon, browser filesystem and
browser registry. They cover open, missing file (error 9 with the path), the
error-1 range, list selection, the exit/restore round trip without a leak,
the corrupt-state catch, and the object-row boundary.

`tests/petz/browser-player-backup.test.mjs` checks the player backup archive with
recording stores (its pet entries hold the save of a male cat the test adopts
in code): deterministic export; the member list read by an
independent unzipper (`backup.json`, `Pets/<name>.pet`,
`Pets/<folder>/<name>.pet`, `Playscenes/<name>.env`, `Photos/<name>.bmp`) with each member's bytes
equal to the stored bytes and the UTF-8 flag on non-ASCII names; folder paths
and times; the write order; and rejection before any write of path traversal,
other folders, unexpected member names (including the earlier
`manifest.json` + `files/<sha256>` layout), other formats, size and content
errors (a photo must be a whole saved bitmap), bad times, duplicate names, and extra, missing, renamed or swapped
members. A playscene whose content the game cannot use is the one fault that does
not refuse the archive ([playscenes in Local Files](#playscenes-in-local-files)).
`check_browser_player_backup.py` first round-trips pets (including a runaway),
playscenes and photos through real IndexedDB, with duplicates, kept same-name items,
an archive with one playscene cut short (the pets, the photos and the good playscene
arrive, the cut one is reported by name and is not stored) and a rejected archive
(a playscene entry whose size disagrees with its member; nothing is written). Then, on the production page, a fresh profile imports
the test male cat built for the run, saves a playscene in the Editor and presses Back up;
the downloaded ZIP, read with Python's `zipfile`, must hold exactly
`backup.json`, `Pets/<the cat's file name>` with the cat's installed bytes,
`Playscenes/<name>.env` with the playscene's saved bytes and `Photos/petz0.bmp`
with the exact bytes of a photo put in the game's photo store. In an empty profile Restore is
disabled during play, restores after Close game and keeps all three items on a
second restore. After a reload the cat's exact bytes are in the native
filesystem and Go To > Custom Scenes lists the playscene with its exact bytes and
`C:\Petz\PetzPix\petz0.bmp` holds the photo's exact bytes;
after another reload the cat is admitted from the Case. Without skip-pregame,
Restore before Run works and Back up then returns a byte-identical archive.
`--storage-only` runs only the first part. Both runtimes passed.

The modeless check uses original templates 252/253, menu 206 and recovered
ShowPage with a deliberately limited platform-probe callback. It checks hidden
initialization, deferred paint after window publication, enabled game input,
combo notifications, menu checkmarks and Escape handling, page replacement, a
nested modal dialog, destruction during initialization and zero remaining
controls, menus, paint leases or automatic frames. The Windows oracle loads
the original executable as resource data only and checks the corresponding
hidden dialog message order. Native dispatcher tests separately cover
the actual first-page callback and hidden-control icon painting. The browser
menu bar retains its absolute placement inside the dialog's three-pixel frame;
geometry assertions cover both original page templates and prevent its right
edge from extending past the window. The editor browser check and 24 shared
menu checks pass. 

The production Editor check uses the ordinary skip-pregame configuration, real
Go To input and the original page-0 modeless template 252. It runs native page
initialization and painting, opens Advanced, verifies commands 20052/20053 and
one checked row, dismisses it with Escape, and requires at least 20 subsequent
updates. Both recorded runs advanced 22 ticks from the initial-page observation
(main 67→89; worker 54→76), retaining the dialog with zero automatic frames,
active paint owners or display leases and no page, worker or runtime errors.
No native state, biology, RNG or procedure overrides are installed. This
check does not click Next or change Advanced mode, import files, edit or export
a scene, or establish complete Editor shutdown.

The Editor text browser check uses the original dialog 188 edit controls with
a test dialog procedure and the recovered `491360` CString reader. It exercises
real DOM edits, empty and long text, installed Edit procedure dispatch and
missing-control behavior while offline. All CString owners, dialog/control
handles, automatic frames and display leases are released. It validates this
platform boundary, not the Editor wizard or the birth procedure.

The directory watcher browser check exercises six actual native workers over
the client filesystem, including filename changes, native window messages,
acknowledgement, rearming and complete shutdown. It disables networking after
module import and checks that no gameplay requests occur:

```powershell
python tests/petz/check_browser_directory_watch.py
```

Its component and original-source suites are
`native-directory-watchers.test.mjs`, `browser-directory-watch-platform.test.mjs`
and `test_native_directory_watchers.py`.

Application registration tests use actual client option reads/writes and owned
pet identity strings. Intro sequence tests cover every mode/species selection,
original resource page lists, next/back/alias behavior and suspended browser
modal continuations:

```powershell
node --test tests/petz/native-application-registration.test.mjs tests/petz/native-application-intro-sequence.test.mjs tests/petz/native-application-initialization.test.mjs tests/petz/native-intro-module-platform.test.mjs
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
python tests/petz/check_browser_intro_dialog.py
```

The same check then reruns the sequence with `PETZ_SKIP_PREGAME`'s
auto-advance and no page input. It must show pages 2006 and 2007, end with the
native Finish result 10002, and leave ownership balanced.

The combined Application check now completes original initialization to phase 2
with the bounded empty-save catalog, six scenes, 41 actors and 23 mixers. It
clicks both Intro pages, retains six live directory watchers, checks balanced
native stack and released Intro owners, and blocks all post-load network access:

```powershell
python tests/petz/check_browser_application_startup.py --updates 0
```

`--updates 20` continues the same initialized Application through its existing
main HWND and native WM_TIMER handler. That continuation is under integration;
its first update completes the Family-to-Adoption transition and real teardown.
The continuation now executes Adoption physics, actor rasterization and frame
publication. The bounded 20-update check passes; its 180-second harness deadline
does not establish interactive performance. Per-update and total wall-clock
durations are reported. The check requires tick advancement,
completed native publication, changed nonuniform pixels on the owned application
Canvas, and no remaining display leases or timers before reporting success.
It does not substitute a standalone world fixture for the Application owners.

The fixture calls the production `browser-native-application.js` composition;
its own code only records reset, frame, timing and ownership observations.
`tests/petz/check_browser_application_client_input.py` verifies actual Edge pointer
capture outside the client, left/right button chords, native double clicks,
focused keyboard repeat/scan flags and Application activation through the
original message bodies, with no network access. The keyboard adapter maps
browser physical key codes to a contained PC keyboard with the Windows US-layout
scan codes and virtual keys; browsers do not expose raw OEM scan codes.
`browser-application-client-keys.test.mjs` checks the full key table (scan
code, extended bit, virtual key, NumLock-off keypad keys), Windows' system-key
message rules (Alt alone, Alt+key, Ctrl+Alt, F10), Print Screen sending only its
release (WM_SYSKEYUP with the SysRq scan code under Alt), Pause and Ctrl+Pause,
and that every `KeyboardEvent.code` value in the UI Events code specification is
either mapped or deliberately dropped without stopping input.
`test_browser_pc_keys_kbdus.py` checks every row against Windows' own
`kbdus.dll` scan tables (Windows only).
`check_browser_application_special_keys.py --runtime main|worker` presses Print
Screen, Pause, ContextMenu, Scroll Lock, a volume key, Alt, F10 and Alt+Print
Screen on the production page during play and requires the exact Windows
message sequence at the original message prefilter `4ce4b0` and no error.
`browser-application-window-platform.test.mjs` checks that DefWindowProc
answers WM_SYSKEYDOWN/WM_SYSKEYUP with 0.
The middle-button regression for that report reproduced the exact message-519
exception through `native-application-messages.js` and the actual browser window
adapter before the correction. It now verifies press, release and double-click
with neither, either or both left/right buttons held, unchanged button flags,
released native scratch frames, and a subsequent command dispatch. Invalid
window handles and unrelated unknown messages still fail explicitly.
`browser-application-client-input.test.mjs` separately checks the DOM middle-click
message sequence and then right-click gallery activation and ordinary left-click
routing. The tests are in
`browser-application-window-platform`, `browser-application-client-input`,
`browser-application-client-input-page-press`, `native-application-messages` and
`browser-picture-gallery` (all `.test.mjs` under `tests/`, Node concurrency 1).
These are component and dispatch checks; the live production build and a
populated worker game session were not rerun for this correction.

`tests/petz/check_browser_application_entry.py` checks that the page entry mounts
the native Application, its module ownership and real audio activation; it substitutes the runtime boundary
only for page-orchestration tests and does not claim native simulation coverage.
It also checks the page around the game frame: no page title or Import pet
button, Run centred over the game area, the loading texts in order (file and
byte progress, verification, preparation, native startup, then "Building" the
scene the stand-in runtime reports until its first update), and that the import
request opens the page's file picker. The same browser check verifies
centering at 2540×1253 (over the game area below the rows the page cuts off at
its top, `BROWSER_GAME_TOP`; the stand-in runtime's menu bar sits below them in a
stand-in main window, where the real menu bar is), a fatal-error reference code
in the crash popup ("Game error report"), exact clipboard
report text (normalizing Windows line endings), permission-denied selection
for Ctrl+C, and preservation of the first fatal error. The error-report unit
suite checks reference stability across server ports, distinct failure sites,
original numeric error formatting and selected diagnostic fields. Production stylesheet checks also require a centered
1024-pixel game with no horizontal overflow on a wide viewport; the outer
page width includes its padding. Actual module-worker transport checks retain
integer native error codes through command rejection and fatal callbacks,
while startup callback tests ensure a reported failure cannot later become
playing when initialization resolves.
The default page preloads the prepared application bundle before initialization.
`tests/petz/check_browser_native_application_page.py` drives its actual Run button,
original Intro pages and at least 20 ticks through the real HTTP routes and CSP.
Large-window startup also passes at 2543×1174 in both runtimes. Each run
completes the original Intro and at least 20 offline Adoption Center updates,
with zero automatic frames, display leases or gameplay requests. The game
workspace stays at 1024×768, preserving the fixed scene-map coordinate domain
rather than extending it to the browser width. This covers the startup failure
caused by sampling beyond a scene map on wide screens.

```powershell
python -m tests.petz.check_browser_native_application_page --viewport-width 2543 --viewport-height 1174
python -m tests.petz.check_browser_native_application_page --worker --viewport-width 2543 --viewport-height 1174
```

It records every loading text shown in the game frame and requires byte
progress and verification of the resource data, then "Preparing game
resources…", "Starting native application…" and "Building <scene>…" for the
scene the original chose, with no loading text left once the game plays.
`--import-pet` copies the test male dog, built through the port's adoption (`tests/petz/built_pets.py`), to a
temporary file (never a file in the game's Adopted Petz folder) and imports it through File > Import From > Petz
5... (command 61100), the row the File menu keeps where Local Files cannot be
opened: the page is served with Local Files hidden for this run (the import comes
once the game is stopped and the page offline). In the worker runtime the click
reaches the worker's menu, the page opens the file picker, and the check reads the
stored copy back from browser storage at its exact size. The Petz folder's upload
of a Petz 5 pet is [its own check](../../testing/local-files.md#local-files-the-petz-folder)'s. The worker run with
`--import-pet` and the main-thread run with `--skip-pregame --import-pet --fps 40`
pass.
It serves an explicit configuration, so a local `.env` does not change it.
`--skip-pregame` serves `PETZ_SKIP_PREGAME=true` instead and gives no input:
the page must start itself and pass both Intro pages, then reach 20 ticks.
`tests/petz/ui-availability.test.mjs` checks that the page autostarts only with the
setting and an allowed Run control, that Run is hidden once loading starts,
and that the import item follows its menu key, `command.61100`, and the
`toolbar.import_pet` alias. `tests/petz/check_ui_availability_browser.py` serves a
configuration that restricts a control of each kind and asks the page to start
by itself. The page shows Run disabled (it waits up to three minutes for it: Run
shows once the page has loaded its modules) and does not start: its session
stays idle and nothing asks for the game; there is no title or Import pet
button. A main window made with the page's own window and menu modules then
refuses the commands of hidden or disabled menus and rows, also as
accelerators, and the minimize and close system commands, while an allowed row,
maximize and restore reach it. It draws no caption control, and minimized by
the game it shows its restore button greyed (`window.restore_minimized`
disabled). Its menu bar has no Web, a disabled Help, no download icon
(`menu.back_up_now` hidden) and a greyed save icon (`menu.save_now` disabled).
Options has General Options... disabled and no Hosts Options...
(`menu.options.hosts_options` hidden). With File > File Manager... disabled, File
has Select Skinz... and Import From (Petz 3... and Petz 4..., not the Petz 5...
that `toolbar.import_pet` hides); with the save icon unusable it has Save Petz,
which saves; Back Up... stays. The same menus without restrictions have both
icons, Local Files... in Select Skinz...'s place, neither Import From nor Save
Petz, and Hosts Options.... A runtime configuration the server cannot give
leaves the bootstrap error with its Browser diagnostics link and no button.
`tests/petz/native-application-loader.test.mjs` checks the loader's progress events
against the manifest totals, with whole-file progress for an injected fetch and
byte progress from XMLHttpRequest otherwise. It also checks that audio resumes on the
first input instead of waiting for activation. `tests/petz/test_runtime_config.py`
covers parsing and the served value.

`tests/petz/check_browser_native_adoption_flow.py` adopts a pet end to end on the
production page, with `PETZ_SKIP_PREGAME` and an empty browser profile:

```powershell
$env:PYTHONPATH='.'; python tests/petz/check_browser_native_adoption_flow.py
```

It presses Pick A Pet on a free slot, requires the original 30-row breed menu
(Bulldog first, no Pig or Bunny), chooses Alley Cat and waits for the pet. Adopt
Now opens the naming dialog 163. The check types a name containing `/`, which the
original edit filter drops, and an owner name. It requires the pledge dialog 164
lines, accepts it, and declines a second pet's naming dialog if a stray filled
the other slot. It then requires the Family Room, one adopted-registry row, the
named pet in a Case slot, and exactly one durable Adopted Petz head. The pet-file
inspection of `web/petz/pet-save.js` reads that head as the named Alley Cat with a
verified appearance checksum. The last passing run saved a 58,277-byte file.

Before Adopt Now the check reads the slot pet's clothing: every worn row must be
bound to the pet's own Ballz, and each flat row's balls must be masked and
textured from the garment's texture slots. After the save, the editor's bytes
must name exactly those garments in the seventeen saved clothing descriptor
slots. An Alley Cat must wear nothing. Options:

```powershell
python tests/petz/check_browser_native_adoption_flow.py --breed Bulldog
python tests/petz/check_browser_native_adoption_flow.py --stray Scottie
python tests/petz/check_browser_native_adoption_flow.py --clothed
```

`--breed` picks another breed from the menu. `--stray` replaces the breed of
the first walk-in stray (the `4ddfe0` call with a zero fourth argument) at the
host call boundary and adopts that stray without Pick A Pet. `--clothed` runs
Bulldog, Chihuahua, Poodle, Scottie and Chinchilla Persian by Pick A Pet and
then a Scottie stray, each in a fresh browser context. Each case prints what
the pet wore: these breeds dress only some individuals (see
[quirks](../original-game/quirks.md#only-some-pets-of-the-dressed-breeds-wear-clothes)), so a
run cannot choose a dressed one. Pick A Pet needs a free slot; the check fails
if two strays filled both slots first. For `--stray`, Admission
(`native-world-admission-realization.js`, `4ddfe0` with a zero fourth
argument) can place the strays in the first updates, before the steering
hook is installed; no further stray then arrives. That happened in the later
contexts of `--clothed` (a 15-minute wait did not help), so the check now
sees a slot already filled when the hook goes in and starts that case again
in a fresh context (up to four times). The latest `--clothed` run (after the
garment work) completed all six adoptions and saves: the male Bulldog wore
the Red Sweater and the female Chinchilla Persian the Pink Bow; the other
four were undressed variants. It needed no restart.

`native-lnz-clothing-flat-attachment.test.mjs` attaches and detaches a flat
row through the container on shared-heap storage, with the Ballz binding
resolving to its own decorated allocation and the `454570` notice receiving it.
`native-lnz-added-balls.test.mjs` covers the added-ball texture cleanup reading
a shared-heap pointer vector. `test_native_lnz_clothing_flat_attachment.py` and
`test_native_lnz_added_balls.py` pin the receiver loads, the `TakeOffAll`
notice argument and the raw slot comparison. `test_native_breed_clothing_scope.py` pins that every LnZ load builds its
clothing (`4720e2..472110`), that saved clothing replaces it only for adopted
saves (`57d993..57d9c2`), that the five breeds' own LnZ resources name their
garments, and that host garments are named only by Area files.

`tests/petz/check_browser_native_care_alert.py` adopts two pets, then one more, then
reaches the Petz Care Alert (dialog 177) on the fourth Adopt Now. Between rounds
it requests the Adoption Center through the original `SetArea` (`4ceb10`), the
call the Go To menu makes. It requires the count text, the three names, the
closed-up rows and painted portraits, that Cancel adopts nothing, and that the
next alert's Proceed leads to naming and four durable pets. The last run showed
two alerts and saved four files. It runs on the main thread by default; add
`--runtime worker` for the worker runtime. Native state is read where the
Application runs, and the portraits are read from a 2D copy of the dialog
canvas.

`tests/petz/check_browser_native_adoption_slot_message.py` presses an occupied
Adoption slot. It requires dialog 176 ("Name Tag In Use", OK only, the checkbox
clear), closes it with "Don't Show this Message Again" checked, requires the
shut-off byte (DlgGlobals `+0x167`) cleared, and that the next press opens
nothing. It runs on the main thread by default; `--runtime worker` uses the
worker runtime. The last runs passed in both.

`tests/petz/check_browser_native_case_slot_message.py`
turns on PETZ_PIGS_BUNNIES and, in a fresh profile for each pet, adopts an
Alley Cat, a Bulldog, a bunny and a pig through Pick A Pet and Adopt Now. The
game makes each pet; no saved file is used. With the pet out in the Family
Room, the check presses its Case name tag. It requires dialog 176 ("Name Tag In
Use"), no page error, and after OK the game still running with the pet in its
slot. The options are
`--runtime worker` (the default) or `main`, `--kinds`, and `--serve-head NAME`,
which serves the committed `web/NAME`. With the pre-fix version of
`native-case-phases.js` served, the cat's press stopped the game.
All four passed in both runtimes.
`tests/petz/native-case-phases.test.mjs` adds the occupied-slot press (request 7
queued, no Pick A Pet, the click sound) and the shut-off case. Both failed
before the fix.

`tests/petz/check_browser_native_adoption_petting.py` pets a slot pet in the
Adoption Center on the production page. It requires the pet's Host (`+3b64`) to
be the module's `Area_AdoptionCenter` (RVA `0x5cc0`), hovers the pet, then
strokes it sideways (±6 pixels across the middle of its Pet `+328` rectangle,
one move per tick) with the left button held. It requires no fault,
StatePetting within the strokes, a touched contact ball (`+4a4c`) and the pet
leaving the petting states after release. The last run entered StatePetting
(0x34, then 0x35) on the first stroke and touched 13 different balls.
`native-petting-input.test.mjs` covers the null cast for an Adoption Area host,
and `test_native_petting_area_cast.py` pins the cast at `51ed79` and the
`Area_AdoptionCenter` RTTI hierarchy (no `AlpoSprite` base).

Component coverage for the same path:

- `native-adoption-dialogs.test.mjs` and `test_native_adoption_care_alert.py`:
  the Care Alert procedure (`40f1f0`, `40ee80`, `40f060`) and its gate in
  `40fef0`.
- `native-warning-message.test.mjs` and `test_native_warning_message.py`:
  `401b40`, `401a80`, `4011e0`, the dialog 176 procedure `4014f0`, both
  Sprite_Adpt call sites and the `6587d0` deferral.
- `browser-window-platform.test.mjs`: `SetWindowPos` for the dialog layout.
- `native-adoption-pet-menu.test.mjs` and `test_native_adoption_pet_menu.py`:
  Pick A Pet rows, watcher pausing, command 9 placement and the 4dddc0 body.
- `native-adoption-dialogs.test.mjs`: naming initialization texts and edit
  subclassing, the WM_CHAR filter, duplicate/empty-name rejection with original
  messages, owner-name stripping, pledge padding/date formatting and the 40fef0
  modal guard, dialog order and Cancel cleanup.
- `test_native_adoption_adopt_now.py`: complete bodies of 4de7a0, 40fef0,
  40ea70, 40ea10, 40e940, 40f4c0, 4de310, the 41c510 short path and 49cdd0, plus
  their dialog order, string tables and slot targets.
- `native-adopted-pets-directory-update.test.mjs`: the complete 41c510 rescan,
  short path, identity repair, offspring handling and failure cleanup. See
  [foreign rescan checks](adoption-and-pet-files.md#foreign-adopted-pet-rescan-and-file-moves).
- `native-application-ui-resources.test.mjs` and
  `test_native_application_ui_resources.py`: UI bundle v3 with dialogs 163, 164,
  177 and bitmap 511, and v1/v2 compatibility.
- Smaller additions: the Adoption ENV LnZ library (`native-pet-lnz-libraries`),
  weather-particle refresh (`native-weather-spawning`), shared-heap clothing
  sections (`native-lnz-clothing-resources`) and the `clothes` manifest key
  (`native-application-loader`).
The 32-breed check renders 28,078 distinct Canvas colors, leaves no active timer,
display lease or native stack frame after stopping, and rejects failed resources
and post-load network requests.

Help dispatch and the unavailable-help dialog have component coverage in
`native-application-help.test.mjs` and `test_native_application_help.py`.
The help viewer that stands in for WinHelp has its own browser check (see
[Help menu](options-and-windows.md#help-menu)).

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
bitmaps, all64 snow and 256 rain particles with distinct shared owners and
intrusive rings, current-room membership, nested background initialization,
cursor admission and balanced resource leases. A second fresh-world variant
passes the previous-room transition, checking the actual previous/current scene
references and the retained pet snapshot/ring. It does not force pet re-admission;
the ENV's entry path deliberately skips base RestorePets.

## Toys and pets in a custom playscene

What a custom playscene's room answers to toys and pets is described in
[playing in a custom playscene](../world/playscene-editor.md#playing-in-a-custom-playscene).

**Browser check.** `tests/petz/check_browser_custom_scene_toys.py --runtime main|worker
--out <new folder>` uses the production page with an empty roster and nothing
saved. Cheat Options "Unlock supported toys" gives the Case rows; the Editor
saves a playscene with Roll and Grow ticked; Go To > Custom Scenes enters it.

1. A Tennis Ball is taken from its Case row and released over the floor, comes
   to rest and is the room's. The room's surface answers for that point are
   read: surface 0, adjective 3, mode 22. Before the fix the release stopped the
   game here.
2. The ball is picked up, carried and put down; then thrown (one cursor step in
   each update, the last one with the release): it moves on in at least three
   steps and rests beyond the release point.
3. It is dropped into the Case and is gone from the room; its Case row gives it
   back.
4. A Bone, a Red Pillow, a Brown Water Bowl and a Wicker Basket are put down.
5. The room's region answers are read (dig 0, grow 1, hang 0, roll 1, and a
   seed may root at the chosen point), a Sunflower Seeds box is put down, a
   seed is taken out of it and released at that point.
6. In the Adoption Center a Calico cat is adopted (of whichever sex is on
   offer); Go To > Custom Scenes takes it along. For 900 updates (`--watch`)
   its rectangle, state and goals are recorded while the ball is thrown
   towards it up to four times. It must move at least ten times and have a goal
   about a toy of the room. Which goals it picks is not fixed: in the accepted
   runs they named the Bone, the pillow, the bowl, the ball and the seeds.
7. File > Exit ends with zero owners; the page is opened again; the playscene
   has the five toys (in the room, in the basket or with the pet).

It passed on the worker runtime and on the main thread.

**Every Case toy.** A one-off run that is not a tracked check (main
thread, no pet, a playscene with Roll and Grow) took each of the 133 Case toys
out in a custom playscene, dropped it on the floor, picked it up, dropped it
near the top of the scene and put it back in the Case: no stop. A second one-off run (main thread)
added a playscene written with `tests/petz/playscene-fixture.mjs` in Local Files: a
hole kind, Roll and Grow for the scene, a below-horizon area with its own hole
kind and footprint, a hangable above-horizon area, a ledge and a mouse hole. An
adopted Scottie dog lived there for 2,500 updates with a Bone, a Tennis Ball, a
pillow and a Cuckoo Clock released near the top: no stop, ten pet states, goals
about every toy; the dog was not seen digging or rolling in that time. Neither
run is a repeatable check.

**Unit tests and pins.** `tests/petz/native-area-permissions.test.mjs` (the Editor's
region interface: the point test, the rectangle test and the random rectangle
against exact random draws, 9 tests), `tests/petz/native-alpo-event-sound.test.mjs`
(the release sound's surface answer), `tests/petz/native-sprite-hole.test.mjs` (the
hole name and Plan 21's route), `tests/petz/native-pet-relationship-predicates.test.mjs`,
`tests/petz/native-pet-lnz-libraries.test.mjs`, and the original-byte evidence
`tests/petz/test_native_custom_scene_area.py` (8 tests: the inherited slots, the
surface map that is never written, the room's own bodies by digest, the hole
name, the region interface, the four regions that carry it, Save Now's
replacement of the room and the flying sprite's lost pictures).

Not covered in a browser: digging, rolling, hanging a clock or picture on a
marked area, two pets together, a mouse hole, and a playscene whose author marked
areas with their own footprints and hole kinds.

## The Editor opens a playscene whose pictures are missing

`tests/petz/check_browser_native_editor_missing_pictures.py --runtime main|worker --out
<new folder>` writes a playscene file with `tests/petz/playscene-fixture.mjs`: a
backdrop, an interaction's sprite and a flying sprite, each recorded under
`C:\Elsewhere`, with the pictures embedded. The file is added in File > Local
Files..., which places only pictures recorded under `C:\Uploads`.

- In the Editor the playscene is chosen in the list. Three "Error loading BMP"
  boxes come up, one button each, in the order the Editor reads the files (the
  interaction's picture, the flying sprite's, the backdrop), each with its own
  file name. Before the fix the first one stopped the game.
- After the last OK the Editor has the playscene open with an empty backdrop
  name and an interaction without its sprite; the shell's count of open modal
  boxes and the error number are 0 and no automatic storage is left.
- Go To the Family Room and back to the Editor: no box.
- Go To > Custom Scenes: the playscene plays with its embedded backdrop.
- File > Exit ends with zero owners.

Both runtimes passed. The unit test is in `tests/petz/native-editor-backdrop.test.mjs`
(the boxes of one run in order, a box raised while others wait, and the
original's own queue inside DoWM_TIMER). Not covered: an invalid picture chosen
with Browse, a missing menu icon, and a save while a picture file is missing.

## Editor playscene naming dialogs

Verified with application UI packet v25 (80 resources).
The original templates 209 and 302 are reconstructed from the existing named
asset tree and dispatched through `native-editor-scene-name.js`. The Save
task yields for the modal dialog and resumes the original validation loop.

`tests/petz/check_browser_native_editor_scene_name.py` passed in MAIN and WORKER:
File > Save Now with no name opens 209; Cancel writes nothing. A final-page
name of `Garden: Day` opens 302 with the name selected and the forbidden
character list. Cancel empties the native name without saving; another invalid
name reopens 302; `Garden Day` saves successfully. The native file readback
and IndexedDB entry are the same 205-byte `Garden Day.env`, twenty further
updates run, and no page/runtime errors occur. Isolated contexts and server
are closed afterward. This is a repaired port omission, not an original bug.

The regression first reproduced the missing-service crash. Thirty-seven
Editor JavaScript tests, five original-resource UI JavaScript tests,
twenty-six UI Python tests and eight native Save evidence tests passed.
The asset-free `native-editor-save.test.mjs` suite is included in source CI.
The bundle used for browser verification was built explicitly from the
current packet recipe; an old v24 generated bundle lacks the two templates.

## Editor Save picture-validation order

`tests/petz/native-editor-save.test.mjs` covers the order. Six cases use real Save
serialization and bitmap validation for missing, invalid-signature and
compressed BMP backdrops and menu icons. Before the fix, Save yielded its
failure dialog while the bitmap notice had a separate queued owner. The
regressions now require the bitmap notice first, then Save's typed failure,
zero queued tasks, unchanged native error semantics, no output file and zero
scratch frames. Existing successful serialization still matches exact bytes.

Additional cases cover multiple notices, copied path/error-parameter storage,
native exceptional unwind and unchanged propagation of unexpected serializer
errors, beside the backdrop tests and the catalog, route and original Editor source tests.

The browser check passes on both runtimes.
Public Editor navigation and Save buttons exercise injected missing backdrop
and icon paths in an isolated profile. Each picture notice appears alone,
followed by Save failure; neither attempt commits a native or browser file.
After clearing the fixture paths, public Save produces matching 218-byte native
and IndexedDB files and returns to the first Editor page. Scratch counters are
zero and the Close reports no remaining owned resources. These checks establish missing-file
recovery, not natural corruption, invalid Browse selection, or the compressed-
BMP browser path. Those latter validation errors have component coverage only.

## Editor Browse invalid pictures

The Editor's Browse flow passes on both runtimes, in separate Edge contexts with GPU acceleration
disabled. Import Bitmap and Import Icon each load a valid 32-by-24 BMP, reject
both a 12-byte text file and a 108-byte invalid-signature file named `.bmp`,
and retain their previous image and path. A single native bitmap-error dialog
appears, the invalid preview has no dimensions, and dismissing the error leaves
no scratch frames. Cancel in Add Files and the enclosing Explorer also preserves
the image. Retrying with a different valid BMP updates the path; the icon preview
changes to 16 by 16 pixels. No native state or procedures are overridden.

Both runs finish with an empty custom-scene store and a Close with
no remaining owned resources. The unmodified
runtime already handles these cases, so no gameplay fix is made.

`python -m tests.petz.check_browser_native_editor_invalid_media --runtime worker|main --out <new folder>` is the
check; its parent process gives the child 180 seconds. Importing
the checker does not read original assets or launch a browser. Six mocked watchdog
tests cover normal exit, Windows and POSIX cleanup failures, a disappearing
process group, nonzero taskkill, and metadata-write failure after spawn. Every
case preserves terminal evidence, including cleanup errors and whether the owned
child is still live. These tests run in the source CI gate without a browser;
the workflow import guard also passes with this module included. These checks cover
the existing BMP-only Editor path, not new image-format support, every malformed
BMP subtype, interaction sprites, or saving/reloading embedded pictures.

## Playscenes in Local Files

Playscenes made in the Playscene Editor are added, downloaded, renamed, replaced and
deleted in [File > File Manager](../../interface/local-files.md#file--file-manager); what a file must
satisfy is in [file storage](../interface/file-storage.md#the-playscene-check). No playscene file
is kept in the repository. The unit tests write theirs with
`tests/petz/playscene-fixture.mjs`, a writer for the Editor's layout that shares no code
with the reader under test and writes whatever it is told, valid or not; the browser
check has the Editor make one.

### Unit tests

Run with `node --test tests/<file>`:

| File | Cases | What they establish |
| --- | --- | --- |
| `browser-playscene-file.test.mjs` | 13 (two need a folder, below) | The empty playscene the Editor saves and one with every part (an 8-bit icon, a backdrop, ledge, mousehole, areas below and above the horizon, two interactions, two paths, pictures of 8, 16, 24 and 32 bits, a top-down one, PCM and both ADPCM sounds) are read, with their embedded files listed by recorded name and position. Every shortened copy of that playscene, byte by byte, is refused by the reader and by nothing else; so is one with a byte added. Each byte in turn set to 0, to 255 and with its top bit flipped gives a playscene or a refusal, never another error. Then one refusal at a time, each for its stated reason: the magic and signature; a text length far beyond the file, negative or over its bound, a NUL or a line break in a name; each switch byte; footprint, hole, bounciness, backdrop mode, background rates, a path's pause, speed, direction, frame rate, frame direction and colour, an interaction's show mode, colour, sprite byte, frame rate and rectangle; counts far beyond the file, negative or over the bound; an outline with too many points or a coordinate out of range; a horizon beyond 1,024, to the left of 0, going back or with one point; a ledge or mousehole that is not the five points of a rectangle; an unclosed area; a path with pictures and one point; pictures of 1 and 4 bits, compressed, with another header, without their rows, with a colour count that moves the rows out of the file, with too few bytes for 8 bits, a tiled backdrop of more than 16,384 tiles, a missing or surplus backdrop, a sprite without pictures or with fewer embedded than named, recorded names that are not full paths; icons of 16 and 32 bits, 33 pixels, another header, missing rows, a pixel outside its colour table, an icon without its name; sounds the playscene names and does not carry, names with folder parts, a second copy, the empty marker the Editor writes for an unreadable sound file, more than 256 sounds; sound files whose chunk or RIFF size leads out of the file, float, 24-bit, three-channel, 4 kHz and 96 kHz PCM, a zero byte rate, half a sample frame, two format or data chunks, more than 64 chunks, an IMA block with step index 89, a Microsoft block with predictor 7, ADPCM with another block layout, rate or channel count. A longer Windows bitmap header, another stated pixel offset and a colour count on a 24-bit picture are read as the game reads them. The file name rule (49 characters, ASCII, no dot). |
| `native-playscene-files.test.mjs` | 16 | The game's side over the real virtual filesystem and the real playscene store owner, with a recording store and a recording game side. An added playscene is stored, enters the folder and is registered, and reads back; a file the reader refuses, or without a usable name, changes nothing; a name of the game's own, as a file or as a registered room, is refused for an addition and for a rename; a stored name is replaced only when asked and only while nothing holds it, by one commit over the stored record; a playscene in use (each of the three reasons) is not removed or renamed; a rename commits both names atomically and preserves a case-only change; a failing store or a game that cannot be held changes nothing and the store owner still works afterwards; the Editor's own save and a file from the window share one stored record; a playscene the Editor saved under a name outside ASCII is asked about and retired under the game's own spelling of it. An added playscene puts the pictures and sounds the Editor will look for into its folders (ten files of twelve here: one sound is the Editor's own and one picture the player already has, and neither is touched), the icon with a file header; pictures recorded outside `C:\Uploads`, in a subfolder or under `.` are left alone; an icon copied from the backdrop keeps the backdrop. |

Local Files renames a player playscene in one IndexedDB transaction. A newer edit from another tab, an occupied destination or an error deleting the old row aborts the rename. The running room files and Go To list change only on commit. A case-only rename keeps the row’s ordinal. Two storage connections exercise rollback and retry with the newer room bytes; the Chromium check covers the browser’s unique filename index.

`browser-local-files.test.mjs` (above) covers the window's side.
`browser-player-backup.test.mjs` covers Restore with recording stores.
A backup of two good playscenes and four the reader refuses (cut short, a 4-bit
picture, a sound it names and does not carry, a changed header) hands the stores
the two good playscenes and the photo and reports the four by name with the
reasons damaged, picture, sound and damaged; pet bytes listed as a playscene are
left out the same way, with the pet and the photo written. A backup in which
every playscene fails writes the rest and an empty playscene list. A name the store cannot hold
(outside the game's character set, or with a character Windows refuses) is left
out with the reason name. A playscenes section that does not describe the archive
refuses the backup before any store is written: not a list, a wrong size, bad
file times, a path leaving the folder, a `.pet` path, two entries with one name,
an entry without its member, a member without its entry. The settings question
names the playscenes that will be left out and is unchanged when there are none.
The notice after a restore is compared whole: the counts, the kept items, one and
several left-out playscenes with each reason, eight of them named as five "and 3
more", a 200-character name shortened to 40, and a reason the page does not know
read as damaged. `check_browser_native_playscene_storage` restores an archive
whose one member is not a playscene, and one cut short, into the real store:
nothing is stored and the member is reported by name.

Run `python -m tests.petz.check_browser_native_playscene_storage --browser chromium`
with Playwright Chromium installed. The hosted probe also restores an authored
Editor file with a 96 × 64 backdrop. It requires an answer from the JPEG XL
module worker, a compressed IndexedDB record without raw bytes, and a worker
decode after reopening. Exporting the restored scene to ZIP must reproduce the
original Editor bytes. The loopback server serves the worker's JavaScript and
WASM files, and the check starts with an authored file archive.

**Playscenes the Editor wrote.** Two cases of the first file read real files when
given folders. With `PETZ_GAME_DIR`, each of the 43 sounds of the original
`Resource\Playscene Editor` folder (30 PCM, 8 IMA ADPCM and 5 Microsoft ADPCM) is
carried by a playscene and read. With `PETZ_EDITOR_SCENES_DIR`, every `.env` file of
that folder must be read. For that folder the existing Editor checks were run with
a wrapper that copies the stored playscenes out of the browser profile before it is
closed (the checks themselves unchanged): the media
check's playscene (a 24-bit icon, a backdrop and an interaction's sprite of two
pictures, 19,105 bytes), the objects check's on both runtimes (two ledges, a
mousehole, an area below and one above the horizon, an interaction and a path, 577
bytes) and the path-sprite check's (a path flying two pictures, 7,633 bytes). All
four were read on the reader's first run. The playscene of the browser check below
(a backdrop, an interaction, a PCM and an IMA ADPCM sound, 168,557 bytes) is read
in the page on both runtimes. No playscene written by the original game's Editor
was available.

### Browser check

`tests/petz/check_browser_local_files_playscenes.py` drives one browser profile and then
a second, fresh one with real menu, mouse and keyboard input:

1. **The Editor makes a playscene** with a backdrop bitmap chosen through the
   Editor's Browse, an interaction, and two of the Editor's sounds chosen in Add /
   Remove Sounds. The Playscenes folder lists it as "Yours" beside the game's 16
   scenes, which cannot be deleted, downloaded or renamed. While the player is in
   the Editor with it open, Delete is refused ("Leave the Editor first").
2. **Download** gives the exact bytes the game holds, and the reader accepts them.
3. **Refusals.** Copies cut short, with a byte added, with a sound whose data size
   leads out of the file, with a backdrop whose width does, a copy named like
   `Kitchen.env`, one with a dot in its name and one with a 50-character name are
   each refused with their code and sentence; nothing is stored and the game's
   `Kitchen.env` is untouched.
4. **Two copies under other names** are added and are in the game's custom scene
   list, registered, at once. Go To > Custom Scenes lists them; the check travels
   to one through that menu and finds the backdrop's colour on the screen at four
   points, the embedded backdrop of the right size, the interaction with its two
   sounds, and the two carried sounds.
5. **In use.** Standing in it: Delete, Rename and replacing it by an upload are
   refused ("Go to another room first"). With a toy in it, from another room:
   Delete and Rename are refused ("they would be lost"). The toy is the Music Box,
   taken from the Case in the Family Room and moved into the playscene's room by
   the game's own `Oberon::MoveAlpoToHost`, as Vase send does.
6. **Rename, replace, delete.** The other copy is refused the name of a game scene,
   a taken name, a forbidden character, a dot and a non-ASCII letter, then renamed
   with F2 and Enter: the custom scene list has the new name at once and the old
   file is gone. An upload under its name asks first (Skip, then Replace). Go To
   leads into it. Delete asks; Escape keeps it; Delete, Enter removes it from the
   store, the folder and the custom scene list, and Go To then leads into another
   playscene.
7. **Reload.** The playscenes are there, the one with the toy still refuses
   Delete, Go To leads into it, and it shows the same backdrop, contents and toy.
8. **Back Up** carries both playscenes byte for byte under `Playscenes/`, and no
   `Local Files/` member.
9. **A fresh profile.** The downloaded file is added: in Go To at once, travelled
   to, showing the same backdrop and contents, and again after a reload. Its
   backdrop file was put into `C:\Uploads` with it (the window says so), and the
   Editor opens the playscene with that backdrop.
10. **Restore.** A copy of the first profile's backup in which one of the two
    playscenes was cut short (written with the page's own archive writer) is
    restored. The settings question begins "1 playscene of this backup cannot be
    used and will be left out: <name> (the file is damaged or cut short).
    Everything else is restored."; after the reload the notice over the game area
    begins "Restored 0 pets, 1 playscene," and ends "1 playscene was left out:
    <name> (the file is damaged or cut short)." (`second-restore-notice.png`). The
    other playscene arrived, with the toy the backup's settings have in it, so its
    Delete is refused; this browser's own copy of the cut one is byte for byte as
    it was. The added playscene is then deleted, Go To lists only the other one,
    and after a reload it is still gone.

**Results (Edge headless with `--disable-gpu`).** The check passed all
ten stages on the main thread and on the worker runtime; a
run takes about four minutes. The unit files pass: `browser-playscene-file` 13 (11
without the two folders), `native-playscene-files` 11, `browser-local-files` 23,
`browser-local-files-menu` 3, `browser-player-backup` 8, `native-editor-delete` 6
and `browser-native-playscene-persistence` 9; so do `tests.petz.test_server`,
`tests.petz.test_mods_config`, the two i18n suites and `tests.petz.test_runtime_config` (123
Python cases).

**Restore that leaves a playscene out.** With stage 10 as described, the check passed all ten stages on
both runtimes (the
notice read "Restored 0 pets, 1 playscene, 0 photos, 0 uploaded files and game
settings, room contents and Case toys. 1 item already stored under the same name
was kept. 1 playscene was left out: Flower Corner (the file is damaged or cut
short)."). `check_browser_player_backup` passed on both runtimes, storage part and
page part, and `check_browser_native_playscene_storage` passed.
`browser-player-backup`, `browser-playscene-file`,
`native-playscene-files` and `browser-native-playscene-persistence` cover the parts, with the Node files that read
the page source and the
strings and `tests.petz.test_server` with the two i18n suites. The other checks that press Restore pass with the
notice in place: `check_browser_settings_backup` on both
runtimes, `check_browser_idle_file_transfer_menu`,
`check_browser_mobile_file_transfer` and `check_browser_mobile_running_file_transfer`. Not exercised in a
browser: a backup without settings (no question; the
notice alone names the playscene), the alert used when session storage is
unavailable, and the other four reasons (unit-tested).

**Checks re-run with the change, one at a time, each on both runtimes**: `check_browser_local_files`, `_mods`, `_native_goto`,
`_settings_backup`, `_vase_send` and `_native_editor_save` passed, and
`_native_playscene_storage` (no runtime choice) passed with its test playscenes now
written as the Editor's empty playscene, which the strict reader accepts.
`check_browser_local_files` and the playscenes check were run again on both
runtimes after the last two changes (the tiled-backdrop rule and the game's
spelling of stored names) and passed. Three checks did not pass in that run,
each at a step this change does not reach; the first two were faults of the
checks and pass on both runtimes since:

- `check_browser_file_transfer_menu`, and through it the page part of
  `check_browser_player_backup` (whose storage part passed), waited for "Pet
  imported." in `main > p`; the notice is shown in the game's status box.
- `check_browser_native_editor_delete` passed its deletion stages (the question,
  Escape, cancel, the deletion, the store and the catalog) and then could not close
  the game: the shared helper `tests/petz/native_manual_close.py` found two File menus,
  the page's and the Editor dialog's.
- `check_browser_native_editor_sounds` does not start: "Cannot load native
  application resources (422)" for its private bundle, which has lost its two
  largest files.

**Found while verifying**, each in the port and none in the reader: four stops,
now described on their bug pages (listed under [Bugs](#bugs)), and this:

- *Measured.* A playscene with a one-pixel tiled backdrop kept the page from
  answering for 12.4 s when it was entered (main thread); the reader now refuses
  a tiled backdrop of more than 16,384 tiles.

Run once per runtime with a new output folder:

```powershell
python tests/petz/check_browser_local_files_playscenes.py --runtime worker --out <new folder>
```

Not covered: a playscene saved by the original game's Editor; the menu icon in the
browser check (the icon is covered by the unit tests and by the media check's
playscene); a playscene near the 32 MiB bound; two tabs; the browser's storage
running out while a playscene is added.

## Bugs

- [Saving over a playscene empties the place of the game window](../world/bugs/original/saving-over-a-playscene-empties-the-window-place.md) (original game): Saving over a playscene leaves the game window's saved place empty.
- [Go To after deleting a playscene stopped the game](../interface/bugs/port/go-to-after-deleting-a-playscene-stopped-the-game.md) (port): The window place that the deleted room empties was not kept.
- [Releasing a toy in a custom playscene stopped the game](../world/bugs/port/releasing-a-toy-in-a-custom-playscene-stopped-the-game.md) (port): The custom room's event-sound slot was not routed.
- [The Editor opening a playscene with missing pictures stopped the game](../world/bugs/port/editor-opening-a-playscene-with-missing-pictures-stopped-the-game.md) (port): A synchronous task reached an asynchronous platform intent.
