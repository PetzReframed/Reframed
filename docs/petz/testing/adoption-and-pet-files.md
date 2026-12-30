# Adoption and pet file checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about adoption and naming, storage and autosave of pet files, pet files of earlier games and
from elsewhere, the start-up rescan of the Adopted Petz folder, players' breed files, rehoming, neglect
protection and the Lost and Found board. The behaviour is described in [Adoption](../pets/adoption.md),
[Saving](../engine/saving.md) and [Rehoming and sharing](../interface/rehoming-and-sharing.md).

Browser checks run the published page in headless Edge with their own storage and real input, end with the game's
Close and need a new folder for `--out`.

The source checks exercise Adoption Center icon selection for both sexes across all 32 breed families using authored child modules. They check the identity of the borrowed icon, including the separate icon slots owned by Bunny and Pig. With `PETZ_GAME_DIR` set, the same assertions also run against the original breed modules. [Adoption icon checks](../../../tests/petz/native-adoption-pet-icons.test.mjs). Component tests also cover Toy Case isolation in the Adoption Center ([`native-adoption-case-isolation.test.mjs`](../../../tests/petz/native-adoption-case-isolation.test.mjs)), the split **Adopt** / **Rehome** button row ([`browser-rehoming.test.mjs`](../../../tests/petz/browser-rehoming.test.mjs)) and the remembered **Go to:** destination room drop-down on the Adoption Pledge certificate ([`browser-adoption-destination.test.mjs`](../../../tests/petz/browser-adoption-destination.test.mjs)).

## Saved roster startup reads

The six-head startup fixture in `browser-native-pet-storage-bytes.test.mjs` uses a valid stored pet shared by six filenames. Holding a Blob read open previously exposed six concurrent reads. The loader now admits two, returns all six names in head order and gives each file independent bytes. A second check fails one read while another is held open, verifies that the lock survives the failure until its sibling finishes, and retries all five heads. These checks measure overlapping file reads rather than device memory or start time.

## Pet library duplicate imports

The duplicate-content test in `browser-native-pet-storage-bytes.test.mjs` calls the file library with a valid saved pet under a different name. It counts zero new storage Blobs, down from one copy of the entire pet, and verifies that the existing Blob is read and checked. Replacing the existing contents with different bytes of the same size causes the duplicate import to fail its digest check.

## Two pet files picked back to back

`tests/petz/check_browser_page_import_queue.py` starts with fresh browser storage.
It hands the page's pet file input two pet files under new names in one task
(two change events), so the second arrives while the first import is running.
Before Run these are read-only copies of the saved test male and female cats.
While the game plays they are two copies of the male cat, which join only after
a reload. Both files must end up in browser storage at their exact sizes, and
the status line must end on the page's usual message.

    $env:PYTHONPATH='.'; python -m tests.petz.check_browser_page_import_queue --runtime worker
    python -m tests.petz.check_browser_page_import_queue --runtime main

Results: PASS in both runtimes, before Run and while playing.

## Reload comparison of the main-page persistence check

`python -m tests.petz.check_browser_native_application_persistence [--worker]` imports the original test male cat on
the page, admits him from the Case, presses Save Petz, reloads the page and takes him out again without importing.
The stored file is compared byte for byte with the committed one at the two points where nothing may have replaced
it: in the reloaded document before Run (the browser's pet store), and at the first observation of the running
game (the file in the game's own file system, which its loader reads). After that the game may save the pet by
itself. At the start it brings the pet to the Case's Door ([scene travel](../world/scene-travel.md#scene-travel-go-to-1)); a
pet that gives up waiting there is saved by its destructor on the way back into the Case (`57f770`, the save of a
departure through the Door), and the periodic autosave may save a pet that is out. The check records each
destructor save through the world's `saveNativePet57f770` hook, which runs the same body, and reads the autosave
count. With neither, the stored file must still equal the committed bytes. With either, every destructor save must
be of that pet in state 15 with its departure flag set, and the newer file must match its content ID, pass the
independent Editor, and agree with the live pet's genome, attitudes, relationships, ancestry and identity.

An earlier version of the check compared the file after the second admission with the committed bytes. That held
while the admission helper counted a pet at the Door as admitted and the check stopped the game a few updates later;
once the helper waited for such a pet to come out or go back, the comparison met the
destructor's save. Traced once on the main thread: the
store held the committed content ID when the reloaded game reached 20 updates; the pet was at the Door by update
25, in state 15 from 31, gave up at 615, and `deletePetTask` reached `57f770` at update 680, which replaced the
file (the same 59,299 bytes in length, 1,100 of them different from offset 796 on; 4,805 in another run). The
autosave made no attempt. Both runtimes pass with the comparison above, one run each: the file system held the
committed bytes at update 4 on the main thread and 0 in the worker, and the destructor saved the pet at update 336
and 733. In all six observed reloads the pet gave up, so the branch without a save by the game did not
run. The check runs with the default settings: the tests package keeps a local `.env` out (`PETZ_ENV_FILE`).

## Import From

- `tests/petz/check_browser_native_import_from.py [--runtime main|worker]` (own
  server, free port): the pet files are uploaded in File > File Manager' Petz
  folder, where these imports are now, and each runs its game's import with the
  file already chosen (no dialog 168, no picker): user-name dialog, Cancel in
  dialog 192, a Petz II female Calico shown in the Case popup and a Petz 4 female
  Bunny cat via the Petz 3 import, storage as Petz 5, Save pets and reload. No saved
  pet is read: the Petz 4 cat is the test doe, built for the run under `--out`
  through the port's adoption with the pigs and bunnies switch off (so her file names
  Petz 4's `\Resource\Catz\Bunny.cat`) and written in Petz 4's form (version
  `0xacb0002`) by the port's own Petz 4 writer (`savedPetForPetz4`, the Local Files
  download for Petz 4; `tests/petz/build-test-pets.mjs`, `petz4`). The Petz II file
  is written by the check, its pet named by the role `petzII` of
  `tests/petz/test-pets.js` `LEGACY_NAMES`.
  `tests/petz/check_browser_native_import_legacy.py` uploads a Catz 1.0 cat and a Dogz
  1.0 dog's three files the same way (Cancel in dialog 171; a `.cat` that names no
  cat is refused by the window's reader), and
  `tests/petz/check_browser_native_special_breed_case_icon.py` uploads two Petz 4
  pets in the Petz folder (each read by the strict Petz 3/4 reader, then imported
  by the Petz 3 importer with the file already chosen): the test doe and boar, each
  built alone the same way (`--out`, folders `bunny` and `pig`).
- `tests/petz/native-import-any-petz.test.mjs` also checks that a row sent with its file
  already chosen (`world.nativeImportFileChosen`) runs without dialog 168, its file
  question first, for Dogz 1.0, Catz 1.0, Petz II and Petz 3.
- The same suite resizes both saved LNZ definitions in a native-authored Calico
  before passing it through the Petz 4 download writer and native import.
  Import uses the next free filename and leaves the original bytes intact.
  The imported copy keeps the pet's ancestry GUID and loads the older layout
  without scores. The native Beef Treat feeding effect changes biorhythms 1 and
  2 and stamps the feeding time. Both the current save and the Petz 4 download
  reopen with those values. The current save also preserves both edits,
  including a Windows-1252 character, and the thumbnail.
- `tests/petz/native-personality-pair-writing.test.mjs` writes associations for two
  peers with the same class ID and different GUIDs. The Petz 4 download and native
  reload preserve the full relationship payload, including the selected temporary
  affinity. Clearing that affinity after reload restores the saved base pair in
  a new current-format save, with both peers' per-category values intact.
- `tests/petz/native-import-any-petz-original.test.mjs`: Import From on the
  saved-pet world (Petz 4 cat imported as a new name, missing-breed dog
  refused; synthetic Petz II female) with field-by-field checks. The Petz 4 cat and
  dog are the test doe and boar, built with the pigs and bunnies switch off and
  written in Petz 4's form by `savedPetForPetz4`; the cat names only textures Petz 5
  installs, so no texture is missing (a Petz 4 save's own bunny named Petz 4's
  `cottongrey.bmp`, which this test no longer reads).
- `tests/petz/native-import-any-petz.test.mjs`, `tests/petz/test_native_import_any_petz.py`:
  procedures, intents, exact Petz II bytes; byte pins.

## Legacy-save validator and breed names

`tests/petz/native-pet-v2-validation.test.mjs` and
`tests/petz/native-legacy-breed-name.test.mjs` pass thirteen cases using actual
fixture filesystem handles and the live native catalog. Cases cover header and
payload checksum failures, short reads, trailing bytes, missing files/breeds,
canonical and localized names, callback capture/reload ordering, native failure
cleanup, and retained diagnostic failure state. Source bytes remain unchanged.

`tests/petz/test_native_pet_v2_validation.py` and
`tests/petz/test_native_legacy_breed_name.py` pin the complete original 786-byte
validator and 2,427-byte mapper. Five native-evidence checks and two static
serving/import-graph checks pass. Both modules are served through the existing
static routes and use the existing Pet-save automatic-storage provider.

The positive Petz II fixtures are synthetic. Validator coverage alone does
not establish conversion or the full Adopted Petz rescan. Payload conversion,
whole-file loading and [foreign rescan checks](#foreign-adopted-pet-rescan-and-file-moves)
have separate coverage below.

## Dogz 1.0 coat import with authored files

`tests/petz/native-import-legacy-petz.test.mjs` runs the Dogz 1.0 import command
with generated `Dogz.exe`, `dogz.ini` and `saved.lnz` inputs. Choosing Female
creates a Mutt using the fixed Terrier seed. The importer maps a changed ball
to palette index 10 and sets the original do-not-apply byte. Native Ballz
appearance adjustment leaves the breed's ball colour and eyelid in place.
Native save synchronization recaptures those values with the skip and
changed-ball markers cleared. A fresh reader checks the committed file's
appearance, name, GUID, sex and age.

```powershell
node --test --test-name-pattern='^authored Dogz 1.0 coat import' tests/petz/native-import-legacy-petz.test.mjs
```

The fixture runs native pet creation, normal breed dispatch, coat adjustment and
save synchronization, and commits the yielded write to a virtual file system.
It supplies an admitted synthetic module, basic LNZ and Ballz values, a thumbnail,
and the rendering and geometry services needed around those operations.

## Catz 1.0 duplicate names and retirement saves with authored files

The Catz 1.0 command imports a generated `.cat` as a Siamese. Importing it
again reaches the duplicate dialog through the existing file. Cancel leaves
the original file and registry entry intact and creates no actor. A third
attempt accepts the edited name and creates a separate file, registry ID and
GUID. Both successful imports commit two writes, one during adoption and one
from the native destructor. Each write reopens with the expected name and GUID.
The fixture supplies distinct portraits so the second write can be identified
in the final file.

```powershell
node --test --test-name-pattern='^authored (Catz|Dogz) 1.0 ' tests/petz/native-import-legacy-petz.test.mjs
```

Both authored cases passed. They use the same synthetic breed setup and
virtual filesystem. The installed Catz comparison exercises original breed
initialization, geometry and portrait rendering, and filename sanitization.

## Legacy payload conversion and whole-file loading

`tests/petz/native-pet-v2-conversion.test.mjs` passes nine cases for the complete
`4daa10` converter: exact input/checksum gates, store and callback order,
trait clamping, pending appearance, native RNG, nullable allocations, failure
prefixes and native exception cleanup. Actual history/relationship/adopter
owners pass write/read/write checks. A real PetzInfo constructor, conversion
and deleting destructor return heap and automatic storage to their baselines,
with each converter-owned allocation freed once.
`tests/petz/test_native_pet_v2_conversion.py` pins all 1,259 original bytes and the
relevant offsets and cleanup state. 

`tests/petz/native-pet-save-deserialization.test.mjs` additionally exercises the
outer `0x4d3` branch with synthetic complete files, the live installed-breed
catalog, native conversion and ancestry, and the built test male cat's thumbnail.
Five legacy cases cover successful loading, missing-thumbnail acceptance,
all 260 resource-path bytes and unread trailing bytes, exact-name/checksum
rejection, and an ancestry setter failure after its native cleanup state has
ended. Successful and rejected loads retire all published owners; the last
case separately releases the unpublished ancestry retained by the original
failure path. No source file changes.

The loader, converter, validator and name-mapper tests and the source and import-route tests cover these
routines against the original instructions, with all five legacy cases. These fixtures do not establish
an original Petz II save's final breed appearance, directory reconciliation or
browser durable import.

## Legacy registry refresh and startup continuation

`native-pet-registry-refresh.test.mjs` covers pending-save suspension, captured
flags, live registry/table reloads, synchronous continuation ownership and
native versus diagnostic failure lifetimes. Its positive default-dispatch case
uses original Calico construction and deletion, native PetzInfo/reference
owners, portrait orchestration and the native live-save route. Breed
initialization, rendering and the final save coordinator are controlled test
services; this is not a full legacy-file conversion test. The case checks that
mark 1 suppresses the deletion save and that owners return to their baselines.
All three abstract initialization slots retain their original purecall failure.

`test_native_pet_registry_refresh.py` pins the complete 566-byte refresh body,
its three virtual calls and flags/version publication order. The refresh cases run with the original Calico
resource.

Application initialization tests use the production persistence and task driver
with a delayed commit. They assert that input remains suspended, the outer
Application frame stays live, and refresh/tail execution each happens once.
Intro completion and both synchronous and asynchronous initialization preserve
that ownership. Native failure unwinds the frame; a diagnostic failure retains
the reached state. Original-byte checks pin readiness gates before the refresh
call.

Duplicate pet IDs at startup: `native-pet-registry-duplicate-original.test.mjs`
stores a male cat the test adopts in code under two file names and runs real startup
loading (`4d93d0`) over the browser runtime filesystem, the real save
coordinator (`4d9d20`) and `browser-native-pet-persistence.js` with an in-memory
pet store. Exactly one commit is made: the later copy, under its own file name,
with its new ID (in 3000..3999 and different from the other copy's) and new GUID in the saved bytes; the other file is
unchanged. A second boot from the store reads the same IDs and GUIDs and commits
nothing. The test also checks that the synchronous `load()` cannot complete past
the write. Before the fix it failed with "Native pet registry normalization
requires saveNativeRegistryPet4d9d20".
The authored case in the same file supplies two copies of a save produced by the
native writer. The timestamps precede the Unix epoch, and the older file keeps
its ID, GUID and bytes. Only the newer file is committed under its own filename,
retaining its creation time, and the repaired identities survive another load.
`native-pet-registry-normalization.test.mjs` checks that the save suspends
normalization and that the rest of the row runs after it, and
`native-application-initialization.test.mjs` checks that `402570` stops at
`4795c0` until the durable commit, keeps its frame, and then continues to
`47a3a0` and readiness.

The page check imports the unchanged test male cat built for the run twice under
two file names, presses Run and reloads:

```powershell
$env:PYTHONPATH = '.'
python tests/petz/check_browser_native_duplicate_pet_id.py --runtime main
python tests/petz/check_browser_native_duplicate_pet_id.py --runtime worker
```

Both runtimes give the second copy ID 3000 and a new GUID and store it (59,263
bytes) under its own file name; the first copy keeps ID 3004 and its 59,259
bytes. After a reload the roster rows (IDs and GUIDs) and the stored heads are
unchanged. Before the fix, Run stopped with the normalization error.

The actual browser startup owner also has a delayed-write check:

```powershell
$env:PYTHONPATH = '.'
python tests/petz/check_browser_application_startup.py --deferred-refresh --updates 0 --virtual-time
python tests/petz/check_browser_application_startup.py --deferred-refresh --updates 0 --virtual-time --worker
python tests/petz/check_browser_application_startup.py --updates 20 --virtual-time
python tests/petz/check_browser_application_startup.py --updates 20 --virtual-time --worker
```

All four cases pass against one prepared 35-packet catalog. The deferred cases
use a synthetic write intent and an in-memory store with delayed commit through
the actual browser persistence/task owner. While pending, the browser state is
`initializing`, native phase is 2, the 1,140-byte Application frame remains live,
input is inert and Shell `+2c` is 1. Starting the timer is rejected. Commit,
refresh and its tail each run once; the final state is `initialized` with zero
automatic frames, display leases and timers. Both run offline without requests.
They perform zero world updates and leave one directory-change message queued.
The twenty-update variants also pass (`--deferred-refresh --updates 20` in each
runtime). They dispatch the real queued directory notification, run the full
rescan, display the original corrupt-file warning for the two-byte synthetic
probe and wait for its OK response. The failed initial load leaves that probe
in place, matching the original warning/ignore branch. Both runs then reach
update 19 and hash `1837185183`, with zero automatic frames, display leases,
timers, queued messages, watcher faults or post-load requests.
This is startup and rescan plumbing coverage, not durable legacy import acceptance.

The ordinary cases perform twenty updates from tick 0 through 19, with 16
registered scenes, 381 actors and 46 mixers. Main and worker outputs agree:
display hash `3521854981` before updates and `1837185183` after, with 120,323
final colors. Automatic storage, display leases, timers and queued messages
are zero; no post-load request occurs. 

## Petz II refresh and Case admission with authored inputs

The authored Bulldog test loads a generated `0x4d3` save into the native registry.
Refresh goes through the catalog and GetSprite dispatch into breed initialization.
It releases the pending appearance allocation, creates a genome and both attitude
owners, and yields the native converted save before publishing version `0xacb0003`.
Fresh owners reopen the whole file and preserve the name, GUID and authored 108 by
80 portrait. The Case then prompts with the dog's name and species. Answering 6
updates the live sex fields, clears the prompt flags and binds the same registry
owner and genome to the chosen Case slot.

```powershell
node --test --test-name-pattern='^authored Petz II refresh initializes' tests/petz/native-pet-save-deserialization.test.mjs
```

The breed factory rejects the synthetic module until the fixture explicitly
registers its digest against the Bulldog evidence. The test supplies the LNZ
streams, portrait pixels, script and animation services, and save acknowledgement.
The local Calico comparison exercises verified original modules, breed media,
portrait rendering, and filesystem commit through Application readiness.

## Synthetic legacy conversion with original Calico resources

`tests/petz/native-pet-v2-refresh-original.test.mjs` composes the actual scanner,
converter, breed initialization, portrait, Application readiness and registry
refresh. The synthetic `0x4d3` input describes a non-runaway Calico; native RNG,
pet state and virtual dispatch remain unmodified. The native deletion/save
coordinator yields a write, the fixture commits its exact bytes to the virtual
filesystem, and refresh resumes before publishing version `0xacb0003`.

```powershell
$env:PETZ_GAME_DIR = '<Petz 5 installation>'
node --max-old-space-size=8192 --test --test-name-pattern='original Calico resources refresh' tests/petz/native-pet-v2-refresh-original.test.mjs
```

The converted file is 59,341 bytes. Fresh native owners reopen that committed
file through the filesystem's owned input stream (`0xa1`, protection 420,
virtual base 1). The reader consumes all bytes and validates both checksums;
name, version and GUID match. Genome, both attitude owners, relationships and
ancestry serialize identically before and after readback. The generated portrait
is 108 by 80 with nontrivial pixels. Closing the input leaves no open input
handles, and destroying the fresh owners restores the allocation baseline.
The pending legacy appearance pointer is freed by actual breed initialization.

The original `0xc00` status flags remain intact until ordinary Case admission
presents sex dialog `0xa7`, procedure `4c5980`. The fixture asserts its platform
ABI and returns button response 7; native code updates sex/status and admits the
pet. Normal retirement emits another 59,341-byte file of the converted
Calico. The enclosing fixture completes cleanup.
The test and its independent rerun each pass one case without skips. 

This establishes conversion, admission and native readback for synthetic input
using original breed resources. The ten shared-world updates belong to the saved test male
cat before the converted Calico's admission. It does not establish live converted-pet updates,
authentic Petz II phenotype fidelity, public-browser import or directory
rescanning; the latter has separate coverage below. Filesystem commit and
the dialog response are fixture platform services. Normal admission uses an
explicit non-runaway input without changing live flags or bypassing the
runaway predicate.

## Foreign adopted-pet rescan and file moves

The focused component suites cover the complete `41c510` rescan, copied and
conflicting identities, dependent offspring, quarantine and original save and
notification ordering. Interior PetzInfo tests verify containing-frame sentinels,
all three LnZ owners, exact heap restoration and rejection of references after
the frame is released. Loader tests cover resumed missing-breed dialogs and
native cleanup. Version `0xacb0002` fixtures validate the original normalized
StreamOut checksum, shortened old-layout sections, pregnancy ownership and
current-format readback. These old-layout inputs are synthetic.

```powershell
$env:PETZ_GAME_DIR = '<Petz 5 installation>'
node --max-old-space-size=8192 --test --test-concurrency=1 tests/petz/native-adopted-pets-directory-update-original.test.mjs
python -m unittest tests.petz.test_native_adopted_pets_directory_update tests.petz.test_native_runaway_pet_command
python tests/petz/check_browser_application_startup.py --deferred-refresh --updates 20 --virtual-time
python tests/petz/check_browser_application_startup.py --deferred-refresh --updates 20 --virtual-time --worker
```

The original-resource rescan cases use native loading, GUID/session repair,
SaveAll and fresh readback. A copy of the test male cat under another
file name produces a file of its own (59,150 bytes in the runs with the saved cat's file, before the test built its
pet). The synthetic Petz II Calico passes the validator and converter inside
the rescan, initializes the original breed, captures its portrait, releases its
pending appearance and produces a 45,045-byte file. Each fresh
read consumes the whole committed stream, validates checksums and matches the
original live genome, attitudes, relationships and ancestry serialization.
Both restore the fresh-owner heap baseline, close input streams and complete
normal fixture teardown. Original installation files remain unchanged.
Imported pets do not receive live
updates in these checks; the ten fixture updates precede their import.

Source tests pin the full
3,954-byte rescan and its exception table. The full startup rescan browser
checks pass in both runtimes, including the native corrupt-file warning and
its actual OK response, twenty offline updates and zero remaining automatic
frames, display leases, timers or queued messages.

Runaway command tests cover the original predicate, modal guard, file collision
suffixes, failed moves, both reference-vector removal paths, native allocation
failure and dialog painting/text. Error tests use the actual shared notice
queue for both one- and two-parameter overloads and preserve all twenty
automatic bytes through deferral. They verify flag-read ordering, queue
replacement, native allocation failure and frames retained across modal input. Six source
checks pin the complete command, dialog and two-parameter error wrapper.
UI bundle v7 adds the exact 1,172-byte dialog 180, while versions 1–6 remain
readable. The import graph check verifies every reached module has a server
route.

`python -m tests.petz.check_browser_native_pet_storage --browser chromium`
exercises durable moves and deletions through the persistence driver and real
IndexedDB. It checks byte and blob identity, same-name destinations, conflicting
heads, transaction failure, reopening and native folder restoration. In the
authored player ZIP round trip, an adopted pet with a different case and content
keeps its destination bytes and times. The ZIP's pet using that basename in
Returned Petz is restored and mounted after reopening. A second restore reports
the adopted file as kept and the returned file as a duplicate, with only the two
referenced content blobs in the destination store. Native quarantine deletion
and movement remain separate committed operations.

The rescan, loader, Application and Case messages, runaway and error dialogs,
filesystem, watcher and UI-resource tests, and the registry, legacy conversion
and initialization tests beside them, include both original-resource rescan cases and the original Calico
refresh case.

Cross-tab collision checks compose the actual runaway generator with durable
storage: another tab has occupied the base name and suffix 2, the destination
folder is reconciled, and the native binary probes select suffix 3. Tests verify
that unrelated files are not mounted, the source content check stays unchanged,
bytes remain exact and filesystem notifications follow the commit. The same
stale-filesystem case passes with two real Edge IndexedDB connections.

The matching Python tests include complete original
bodies, UI bundle compatibility, the startup import graph and a seventeen-case
comparison with Windows MSVCRT. The
shared formatter supports the reached `%s`, signed 32-bit `%d` and literal `%%`
forms without interpreting format characters inside names. Tests also retain
the earlier splash formats and decimal-scanning behavior.

## Adoption Center inventory and refresh

`python -m tests.petz.check_browser_native_adoption_inventory --runtime worker` and
`--runtime main` pass exact fresh mode-2 stock and owners, real Go To exit/re-entry,
a real Rubber Star Ball pickup/drop, refresh and zero-owner Close. The required
four toys are distinct from changing candidate pets, weather and optional timed
butterflies. Assertions pin the persistent Sprite_Adpt/Door relationship, two
retired/replaced notice-board actors, their parent/depths, one ledge and no Lairs.
Live-before-save, committed and restored IDs, selectors and all 37 descriptors
match; Milk Bottle, Yarn Ball and the moved Star also keep exact rectangles.

Bone's original `10001121` calls Init3D before its first/restored flag test.
Host::Load first applies the saved rectangle, then Init3D chooses a fresh
orientation and projects new bounds. A test-only forwarding observer invokes the
original InitToy call exactly once and samples its immediate before/after state.
It requires the exact saved input rectangle, unchanged left/top, and right/bottom
computed from the actual projected bounds, matching the restored actor. Actual
x/y/z are `+31fc/+31f8/+3200`; `+3204` is separate computed tilt, as the complete original
starter-toy initialization checks pin. No physics, pose, RNG or saved fields change.

The check compares the Bone by its projected bounds, not by a strict saved rectangle: the original projects
the Bone. Additional
player-added modules and sustained candidate interactions remain outside this
lifecycle check.

Adding `--species 0` or `--species 1` passes the same owner, re-entry, refresh
and zero-owner Close checks in both runtimes. The test-only installation
helper removes opposite-species resource availability; native startup derives
the mode. Catz requires Milk Bottle/Yarn Ball; Dogz requires Bone/Rubber Star
Ball. Each isolated profile remains in its initial mode across refresh: these
are same-mode tests, not installation-upgrade acceptance. Single-species runs
skip the default-mode ball-drag interaction. Exact OnceOnly, live-to-committed
rows, restored identities/selectors/37 properties and source-defined rectangles
pass. Bone's passive observer records the actual MoveFrameRect equality result
and both 57-DWORD inputs; equal would preserve the saved rectangle, otherwise
the exact projected bounds apply. Both accepted Dogz runs observed unequal
states, so equal-branch browser coverage is not claimed.

Distinct stage
JSON and provenance files retain full pre-assert observations, unchanged
production-source hashes, and harness/helper/served-observer hashes. No native
state, RNG or production source is changed by these runs.

## Random adoption choice

The Adoption Center's Random row uses command `0xef01`. It selects among
the same eligible descriptor rows as the named breed list, draws one CRT
random sample only when selected in the active Adoption Center, and calls
the normal insertion path with the resulting `3000 + row` command. Original
breed IDs, thumbnail construction and insertion behavior remain unchanged.
The species menus use commands `0xef03` through `0xef06` in
[species table](../../../web/petz/species.js) order. Each builds its list of
enabled descriptor indices at selection time. No draw occurs for an empty
group. Command `0xef02` still selects the Mostly Flealess variant.

The [browser check](../../../tests/petz/check_browser_native_adoption_menu.py)
walks both stock species menus and verifies their breed commands. Use
`--group Dogz` or `--group Catz` to exercise a species choice. Omit the
option to exercise the main Random row.

### Earlier flat menu checks

The menu, application Case-message, adoption insertion and Pig/Bunny suites
finish with 24 passing tests, one pre-existing resource-environment genome
skip and no failures. They cover top-row placement,
plain styling without bitmap pointers, mixed and single-species eligibility,
the Pig/Bunny switch, disabled empty catalogs, CRT sample boundaries and
no selection or RNG consumption outside the active Adoption Center. The
original-source Adoption menu/insertion checks pass three read-only tests.
No original game executable is run.

Both MAIN and WORKER pass real-input Random selection. The
popup shows Random first, followed by all 30 original breed commands with
unchanged IDs and 19-pixel breed rows; Random is an 18-pixel plain text row.
All 31 rows are reachable at scroll offset zero in this viewport, so these
runs do not exercise an overflowing menu. A real click chooses Calico for
MAIN's initially empty slot 1 while preserving the existing Labrador's exact
slot-0 token. WORKER chooses Chinchilla Persian for initially empty slot 0.
Both continue for twenty updates and finish strict native Close with zero
tracked owners and no runtime errors.

The Random checks use an empty slot: the other slot can fill by a native stray's arrival, and reopening an
occupied slot correctly shows the occupied-slot notice.
The final runs use the Pig/Bunny setting off and verify preview creation,
not Adopt Now, pet persistence, every possible random outcome or overflow
scrolling. Component tests cover the additional eligibility modes.

## Independent neglect protection

The interval-ledger and registry-normalization tests cover all four combinations of the put-away and closed-game
switches through both the timing helper and actual heap-backed registry;
active-room versus stored pets; safe exclusion of toy actors; mixed protected
and unprotected intervals on either side of a native deadline; toggles and
refresh; retained existing neglect; unchanged age progression and other needs;
pruning and malformed metadata; and the first-tracking boundary for imports.

```powershell
node --test tests/petz/native-neglect-protection.test.mjs tests/petz/native-pet-registry-normalization.test.mjs
```

The original normalization byte check also passes without running the original
executable. Its two channels remain play/feeding deadlines, and source review
confirms directory rescans do not invoke this launch-only normalization path.
The settings and layout, timing and reset tests, the runtime configuration tests and the original-source tests
(`PETZ_GAME_DIR`, reading original bytes without executing them) cover the rest.
Reset rooms/settings preserves earned timing credits and resets the future
offline policy to the deployment default. Deleting all pets also removes their timing ledger.

All six browser checks pass: `check_browser_general_options_port_settings.py`,
`check_browser_classic_panels.py` and `check_browser_native_neglect_timing.py`
in both MAIN and WORKER. Real inputs verify independent put-away/closed-game
flags, live previews, Cancel/Escape/titlebar rollback, OK commit and stored
choices after reopening the page. The integrated dialog has no appended
browser panel; its groups and horizontal footer stay contained without overlap
at 1200×900. At 700×600 the page is in phone mode and General Options is one
scrollable column (the `check_browser_classic_panels` description above says
what the check requires there). Classic frame/control styles and game
workspace centering also pass. The optional original-template geometry check
was skipped because these browser runs did not set `PETZ_GAME_DIR`; the DOM
geometry assertions ran in both runtimes.

The real-roster check imports read-only male cat into isolated storage, admits
him through the Case, disables closed-game protection in Behavior Options and
observes the persisted `petz-native.application.v1:neglect-timing` ledger. With
native actions paused, the active pet receives no credit during a short real
time interval. Public travel to the Adoption Center puts him away; the ledger
then adds protected seconds while closed-game protection remains off. The
check calls the normal ledger checkpoint method to observe persisted state;
it does not change the clock or pet care fields. Closed-game deadline behavior
and all four policy combinations are covered by the focused engine tests above,
not by this short browser smoke check.

The six runs end with ten Close outcomes, each leaving no tracked owner, with the imported pets' hashes
unchanged.

## Lost and Found board

`tests/petz/native-lost-pet-readoption.test.mjs` builds the large board and its
small board with the port's constructors, one runaway PetzInfo (neglect at its
limit of 91, the recovered trait, a recorded date) and an Application whose
`+20` vector is the command list. A press on the picture with no page hook
queues exactly one Shell request 17 holding that PetzInfo at `+10`. The command
pass takes it and asks one question: no owner, `MB_YESNO|MB_ICONQUESTION`,
strings `0x20a5` and `0x20a6` from Shell `+518` into 256 bytes. No leaves
neglect, history and date as they were, and the pet is still a runaway. Yes
sets neglect to 45, the history `+5bc6c` to 1 and clears the date, and
`GetIsRunaway` is then false. A pet with history 1 taken back again has
history 2, and at neglect 100 it is not a runaway and gets no date. No
automatic storage is left behind. `tests/petz/native-adoption-background-update.test.mjs`
checks that opening the large board gives it its bounds moved by its offset on
all four sides.

```powershell
node --test tests/petz/native-lost-pet-readoption.test.mjs tests/petz/native-adoption-background-update.test.mjs tests/petz/native-application-commands.test.mjs tests/petz/native-world-admission.test.mjs
```

`tests/petz/check_browser_lost_and_found.py` runs the production page in both
runtimes (its own server, `skipPregame`). It adopts a cat through the public
Adoption Center (Pick A Pet's Calico row, Adopt Now, naming, pledge; the game
draws its sex). Cheat Options' Set need then puts its neglect at its own limit
while it is out, and a second cat is adopted, so Adopt Now puts the first
away. Back at the Adoption Center, the board's refresh has recorded the first
cat's runaway date, and the board lists nobody the same day. The check then
moves that recorded date back one day through the engine: the board lists a
runaway only from the next day, and this is the check's only direct write.
Within the following refreshes the small board lists that cat alone. Pressing
it opens the large board. A press on the cat's picture shows "Warning!" /
"Do you want to re-adopt me? This will be your last chance!" with Yes and No.
The question is asked three times: with the press still held when it appears
and answered by a mouse click on No, with a quick click and answered from the
keyboard (Enter on the focused No), and held again and answered by a mouse
click on Yes. After each answer no new question is open, the game window holds
no capture and App `+2c`/`+2d` are 0, so nothing of the answer reached the game
under the box. No changes nothing and the large board stays open. Yes sets
neglect to half the limit, the history to 1 and clears the date. With the
message box not sending `WM_CANCELMODE` the check stops at "the large board
stays open after No" (worker runtime, the earlier modules). The large board stays open with the picture until a press on
the board away from it closes it, and the small board's refresh then lists
nobody. File → Save Petz and a page reload keep the new neglect and history.
The cat comes out of the Case without the Runaway Petz dialog, and the board
stays empty. No page error.

```powershell
python -m tests.petz.check_browser_lost_and_found --runtime both
```

Both runtimes pass. Limits:
reaching the board the natural way takes a real day, so the date is moved.
Neglect is set with the cheat rather than grown at launch. The question is
answered from the keyboard because a mouse answer can also reach the game
when the press's button-up has not arrived before the question (seen with a
held press, and once in the worker runtime with a quick click; see
[Neglect, running away and the neglect cheats](../pets/neglect-and-growing-up.md#neglect-running-away-and-the-neglect-cheats)).
Only one pet is listed in the browser; the four-pet cap, the week-long wait
after a first return and the month comparison that ignores the year are
covered by `tests/petz/native-adoption-lost-pets.test.mjs`, and a second return by
the unit test above.

## Name check of shared pets

```sh
python -m unittest tests.petz.test_name_filter tests.petz.test_rehoming_name_filter
node --test tests/petz/browser-rehoming-name-filter.test.mjs
python -m tests.petz.check_browser_rehoming_name_filter --runtime main
python -m tests.petz.check_browser_rehoming_name_filter --runtime worker
```

`tests/petz/fixtures/rehoming-name-samples.json` holds the names both readers are tested on:
870 clean ones (common pet names, breed words, accented names, names with digits, and
the innocent words that contain or resemble a blocked word) and 225 blocked words in
disguise. `tests/petz/test_name_filter.py` requires no clean name, none of the game's own
names and breeds and none of the 5,000 names of the Breed tool's list (`web/content/pet-names/kids-en.json`) to be
blocked and every disguise to be seen through. The game's own are the 32 breed lists of the adoption dice
(`web/content/pet-names/en/`, 100 names each, 3,200 in all, 2,998 different) and the 32 breed names: 3,030 different
names, all of which the test checks (it requires more than 300 of them to be there). It also checks the
letter table against Unicode's own decompositions, that every allowed word is needed,
the deployment's word files (merging, the `*word*` form, errors that name a line and not a
word), the 64-character limit and a time bound on crafted names.
`tests/petz/test_rehoming_name_filter.py` uses the synthetic pets of `tests/petz/test_rehoming.py`:
an offer under a blocked name is refused with nothing stored (eight disguises, and a
crafted file whose own family record carries the name) and the log line has no name;
a pet offered with an owner name, adopter names and comments is stored and served
without them and still reads as a whole pet; a relative's name or breed text that fails
is stored as "Unknown"; the work for a crafted family tree is bounded; a pet stored
with the check off is hidden with it on (list, preview, claim), its file kept, the
review command names it, and an allowed word lists it again; the settings and the
rules route. `tests/petz/browser-rehoming-name-filter.test.mjs` runs the browser's reader on
the same names and compares it with the server's on those and on 12,000 names it makes
(disguises of every listed word, each spelled apart and in two pieces, and random
strings of the characters that matter), with the built-in rules and with a deployment's
own word files; all agree. `tests/petz/check_browser_rehoming_name_filter.py` runs the
production page against its own server: with the rules withheld the server refuses a
shared pet named with a digit for a letter and the dialog says why, the pet staying; with
the rules there the return dialog says so before any upload and disables Return Pet...;
a second pet with a two-word blocked name is returned without sharing; the first is
renamed in its Petz Profile, shared and stored without its owner's name. Two more
players are then each handed the pet with an owner name and an adopter put back into
the file, as a pet stored by an earlier version would arrive: one who never entered a
name meets it (the file loads in the game) and is offered "unknown" as Your Name, in an
editable owner field. The pet name is also editable. A player who adopted a pet of their own first is
offered the name they entered then, adopts the shared pet, and has it as any adopted
pet (the Petz Profile's owner line, the saved file's owner and adopter, the remembered
name; nothing of the name the file came with). `tests/petz/native-adoption-dialogs.test.mjs`
has the same for the naming code alone: the original coordinator offers the owner text
of the record it is given, and a visitor's record is emptied first.
`tests/petz/test_rehoming_name_filter.py` also covers the hand-over of a pet stored with an
owner name, a person as adopter and comments. It passed on both runtimes. 

## Rehoming between players

```powershell
python -m unittest tests.petz.test_rehoming
node --test tests/petz/browser-rehoming.test.mjs
$env:PYTHONPATH = '.'
python -m tests.petz.check_browser_rehoming --runtime main
python -m tests.petz.check_browser_rehoming --runtime worker
```

`tests/petz/test_rehoming.py` builds pets in the game's layout in the test. The strict
reader accepts them, including a pregnant pet, and refuses empty input, random bytes,
PNG, ZIP and text files, a Petz 3 version, both checksum mismatches, trailing bytes, a
missing or wrong-size or 8-bit picture, a 2^31-1 and a negative row count, an
out-of-range brain value, an owner name over 255 bytes, control characters in a
comment, a 70,000-byte and a non-text LnZ, a dependent newborn, a mother with saved
newborns, a litter of five, a path with `..`, a path naming another breed, a dog
species in a Catz path, an unknown breed, a name that is not a file name, an 80-generation
family tree, an invalid family-tree flag and every cut of the file in 997-byte steps.
Sanitizing empties the owner, replaces both adopters, and removes the comment and a comment
row, keeping the pet's and its mother's names. Store tests cover the settings and their
ranges (including the visit length and visits per day), the disabled store, the
served-directory and breed-list refusals, upload/list/claim/confirm, invalid uploads using
up the address's allowance, the per-file, count and byte quotas, a duplicate saved GUID,
the daily per-address limits (visits that end without an adoption use the visit allowance
only; an address with no adoption left cannot start a visit; both reset after 24 hours),
eight threads claiming each of five pets at once (exactly one claim wins each time), a
claim kept alive by renewals through a long pause but never past the visit limit plus
30 minutes, an unrenewed claim returning to the list and its confirmation refused, two
claimants of one pet in turn (only the claim still held can confirm, once), claimed files
of the earlier name layout, release, withdraw, and a listing containing no path, owner,
comment or token. The facts a preview gives are read where the game reads them: the
age trait, sex, spayed or neutered, pregnancy, the root family record's two dates (the
second, or the first when the second is zero), its purebred bit and its first-parent
byte (born, not adopted), and the header flag for which the profile shows no pregnancy
line; a pregnant pet gives its own facts, not its unborn litter's, and the facts are the
same after sanitizing. A preview of a listed pet gives exactly its id, name, breed,
species, storing time, facts and the picture block (marker, size and DIB, byte for
byte), with no path, owner, comment or token in it, and is refused for a claimed pet,
an unknown or malformed id, and with rehoming off. HTTP tests run the real handler: with rehoming off the runtime
configuration has no `rehoming` block and every route answers 404; on, it carries
`visitSeconds` and `adoptedRetentionHours`. A POST without the game's `Origin` is 403, a claim body other than `{}` is
400, a second claim is 409 `adopted`, a renewal extends the claim, confirmation moves the pet
into private recovery and a later renewal is 409, a query string is 400 and a path outside the pattern
is 404; the preview route answers 200 for a listed pet, 400 with a query string and 404
`adopted` for an unknown id. `deploy/test_server.py` checks the production server's route
gate: the listing and a listed pet's preview reach the store, and no other GET under the
listing does.

`tests/petz/browser-rehoming.test.mjs` runs the browser reader on the same kinds of files (its
own builder), decodes the picture bottom-up, and checks the split Rehome row on `ButtD`:
two equal halves for **Adopt** (`452..506`) and **Rehome** (`506..560`), independent press,
pointer leave/re-enter and release opening the shared adoption list or return dialog, a
release outside or a blocked update cancelling, single-side full-width layout when deployment
policy hides the other side, absent row when both sides are hidden, independent disabled
states when sharing is off or a key is disabled, the free adoption slot a
visitor would take, Adopt Now asking nothing for an ordinary adoption pet, and the check
box's remembered choice (unticked by default, true and false kept, a hidden or disabled box
unticked without touching the stored choice, failing storage tolerated). The page tests use a stand-in document to check direct
access to the list, the return button and its disabled description, keyboard
focus, Cancel and Escape. An empty list, a failed request or two occupied
slots leave the return button available. A delayed response cannot replace
an open return dialog. A row the player passes over needs no preview. A pet
rested on is asked for once and kept for the dialog; a failed preview shows the reason,
leaves the pet choosable and is asked for again when its row is shown again; a picture
block longer than the readers allow is not decoded (the empty frame, the lines still
shown). The game's wording is tested with the profile's own template and strings: an
adopted spayed female kitten, a mixed-breed male born to a known parent (no pregnancy
line), a pregnant cat, a pet whose profile shows no pregnancy line, the four age words,
owner, MatchStatus, certificate and mini-game lines never given out, and facts of any
other shape (a wrong species, an empty, over-long or control-character breed, a
non-integer or out-of-range age or date, a non-boolean flag, a missing fact) giving
nothing.
`tests/petz/browser-game-reset.test.mjs` checks that Reset removes `petz-port.rehome-share`.

`tests/petz/check_browser_rehoming.py` runs the production page against its own server with
rehoming on, in a temporary directory, with the default one-minute visit, and makes its pets with
Pick A Pet, Adopt Now, the naming dialog and the pledge. Its `adopt` helper (shared with the
cheat-neglect, lost-and-found, save-input and custom-scene-toys checks) names only the pet it
picked: Adopt Now asks a name for every pet that is out, slot 0 first, and a walk-in stray can
hold the other slot, so the helper answers the picked slot's dialog (which must name the picked
breed), cancels every other naming dialog, and afterwards requires that the very pet that stood
in the picked slot is in the Family Room under the given name with the species and breed file it
had in the slot. Player A (desktop) adopts a Calico and a Siamese (Adopt Now puts the first away). The
check opens the game's Petz Profile on the first once, for its picture and its Petz Info lines. The
rehoming button opens the empty list. Escape closes it. On the next press
a simulated server error leaves the return button available by keyboard. A sees
the first offered and the second greyed as out, both rows with their breed. The side panel starts
with its hint and an empty frame; the first pet's row shows "Name the Breed", exactly the profile's
lines (Breed, Gender, Adopted, Age, Spayed, Pregnant) and a picture whose pixels are the ones the
Petz Profile drew (the middle 90x60 pixels of the profile's picture found in the panel's canvas);
the row of the pet that is out shows that pet with the reason, a different picture, nothing chosen
and Return Pet... disabled; the dialog's and the panel's rectangles are the same before a row is
shown and for both pets. The confirmation shows the picture in its frame with the name under it.
A returns the first with the check box (the
roster loses it, no file of it is left in the browser's pet store, the server lists exactly
that pet and its stored file has neither the owner name nor the comments); the box then opens
ticked again, also after a page reload. A adopts a third pet and returns the second unticking
the box (the server still lists one pet), after which the box opens unticked.
Players B and C first lock the door by clicking its lock picture (it stays locked
throughout). Player B (desktop): Pick A Pet's breed menu has no Petz Looking for a Home row
(Random is first, command `0xef02` is absent). B opens the list directly.
The listed pet's row shows the picture A's panel showed (the same pixels), the same
lines followed by "Waiting since:" with a date, and the dialog keeps its rectangle. B chooses the pet: it comes out of the door as
an adoption pet with its own name and the preview flag, the notice shows, the server list
is empty and one file is in `claimed/`. While it visits, B sees the visitor
message and the return button. Player C (phone, 390x844, touch) opens the
empty list and uses the return button to reach their own roster. B carries the visitor by the scruff to the door and lets go: it goes in and is listed
again. C opens the list and shows the pet (the dialog and the panel keep their rectangles, as
they do with the empty frame below), at 390x844 and at 844x390: the dialog is inside the
screen, rows and buttons are at least 44 pixels high, and the list, the picture and both adoption and return
buttons can each be scrolled to and then lie inside the screen. With the preview's picture cut
short on its way to C (the route is intercepted), the panel shows the empty frame and still
the pet's lines, and Meet This Pet is enabled. C chooses it: once the visitor is out of the Door (Adopt Now,
4de7a0, names only the slot pets that are out, so both Adopt Now presses of the visitor wait for that, as `adopt`
waits for the pet it picked), on Adopt Now (touch) the naming dialog shows its name, the
visit clock stays still for three seconds while the dialog is open, C cancels, and at the
time limit the pet walks back in by itself, is listed again and the notice says so. A opens
the list, B chooses the pet first, and A gets "Someone has already adopted this pet."; B
adopts it with Adopt Now and gives it a different name. B's roster keeps the household pet
with the offered name. The visitor's save uses the chosen name and retains its sex.
The private recovery copy has the exact bytes of the offered pet. Store tests
cover the configured expiry of the pet, custom files and portrait mask, the
byte limit and a failed move that leaves the claim intact. Page and dialog tests
cover a departing visitor, late renewals, a lost reply and a failed first save.
The browser check verifies both entries after reload, renames the visitor through Petz Profile,
and verifies both entries again. The server's listing and C's list are empty. After A's surrender without the check box and after B's
adoption, focus is moved out of the game and a click goes back into it: no warning dialog
appears, the game runs and the three Adopted Petz folder-change flags are 0. A
second server with rehoming off opens the return dialog straight from the button
and shows no check box, no menu row, 404 from
`/api/rehoming/pets` and no `rehoming` configuration.
The browser scenario supports the main-thread and worker runtimes. The naming dialog has separate source checks for keeping a name, choosing another name after a collision, and cancelling the edit.
A press on the rehoming button while a pet stands over it goes to the pet, as in the
original, so the check presses again, up to eight times. One main-thread run of that
day could not take the visitor by its scruff to the door in 120 tries; the next run
passed. The checks do not close a tab in the middle of a visit (the claim's
server expiry is covered by the store tests), do not observe a claim expiring in a paused
game before Adopt Now, do not show a newborn's or a mother's row in the side panel (the
reason line is checked on the row of a pet that is out), do not fill the list (measured
once by hand with the listing answered by the test, in headless Edge without a GPU: 100
pets were listed in 0.14 s and a simulated list of 10000 in about 1 s;
forty arrow-key steps down either list asked the server for two previews, the first
row's and the last's), and do not cover a modified client's crafted LnZ values (see
[Rehoming between players](../../setup/deployment-settings.md#rehoming-between-players)).

## Adoption name suggestions

The [adoption-name dice](../pets/adoption.md#adoption-name-suggestions) is covered by
six tests in `tests/petz/browser-adoption-name.test.mjs`: explicit-click updates,
editable results, concurrent-click suppression, preservation of newer typing,
close/fetch-failure handling, translated labels, and the reserved dialog space.
The click callback returns synchronously for the WORKER DOM bridge. Twelve tests
in `tests/petz/browser-pet-names.test.mjs` validate all 32 editable breed catalogs,
including Pig and Bunny: 100 names in each, none twice in a list, every name
through the naming dialog's own edit filter (`40ea10`), the save path length and
its OK check (`40e940`) on an empty roster, safe names, current-name avoidance
with every other name of a list reachable, the borrowed list of a mixed, custom
or unknown breed by its animal, and fetch retries. Three of them give the draw
the names of the player's pets from roster rows that the port's LoadInfo
constructor (`4c8f70`) makes with names of the list. A pet's name is never drawn
while a name is free. With every name taken, only the name in the field is
skipped. For pets named in capitals, in small letters, with a space before or
after the name or with an accented letter, the draw skips exactly the names that
the OK check itself refuses with message 0x1d. The borrowed list and the skipped
names are covered by these unit tests only. The browser checks below adopt a
stock breed with no other pet, and no test exercises the dialog's reading of the
breed catalog and of the roster (`web/petz/browser-native-application.js`).
Seven more tests in the same file cover the list of names that Tools > Breed gives
its kids ([Breeding and family checks](breeding-and-family.md#the-breed-tool)).
Eleven native adoption/GDI tests retain the original validation and dialog flow.

```powershell
node --test tests/petz/browser-adoption-name.test.mjs tests/petz/browser-pet-names.test.mjs tests/petz/native-adoption-dialogs.test.mjs tests/petz/browser-adoption-dialog-gdi.test.mjs
$env:PETZ_GAME_DIR='<Petz 5 installation>'
python -m tests.petz.check_browser_native_adoption_flow --breed "Alley Cat" --random-name
python -m tests.petz.check_browser_native_adoption_flow --breed "Alley Cat" --random-name --worker
```

Both runtimes pass. The dice click changes the name while
keeping dialog 163 open and the adopted roster empty. Each run then replaces the
suggestion by typing the name of the role `adopted` (`tests/petz/test-pets.js`)
with a `/` after its third letter; the original edit filter drops the `/`.
The certificate and the saved `<that name>.pet` match the name, and
independent save inspection verifies its breed and checksum. This establishes
suggestion followed by manual editing and adoption; it does not claim that the
random suggestion itself was saved as the final name. The captured
dialogs were looked at for the adjacent dice and unobstructed labels.
The acceptance wrapper also invokes native Close after each adoption and verifies
zero tracked native owners. The commands above reproduce the durable naming-flow
checks; the additional strict-Close results are recorded by the isolated wrapper.

### Active-pet autosave and abrupt reload

The bounded checks pass on both runtimes. Each verifies the default enabled/60-second
settings, publicly disables saving while preparing its workload, then publicly
re-enables the unchanged interval and waits a real sixty seconds. No clock,
deadline, pet state or save callback is overridden. This proves the default
interval after public enable, not the first startup deadline.

MAIN keeps the female cat active and the male cat inactive through public Case admission and
scene travel. The automatic save changes female cat's content ID; the male cat's ID,
metadata and bytes remain exact. Independent Editor inspection validates the
saved name, appearance checksum, behavior and associations. WORKER saves the sow
with three dependent offspring into the mother's file, with no independent baby
files. Both original and saved sow pass independent name/checksum validation;
the Editor's behavior/association inspectors reject both with the identical
unsupported ambiguous-family-marker error. That limitation is explicit. An
abrupt reload before native Close reads back the exact committed files in both
runtimes, then the real native runtime reconstructs female cat or all four family
members. WORKER's 207 sampled residency checks are valid; they are not a
continuous ownership trace or a separate carried-baby scenario.

Both runtimes pass.
The single save boundaries took 19.315 ms and 52.720 ms respectively, with the
native tick unchanged across each save. These are elapsed native-preparation
and durable-commit boundaries, not CPU time, FPS or input-latency measurements.
The capped page-frame buffer does not establish a save-time presentation pause.
Retained screenshots show the post-save and reloaded scenes.

The inactive/off-room selection regression first returned four rows instead of
the expected one; after the scoped selection correction, all 13 active-save,
scheduler and settings tests passed. Selection now requires the original
current-scene reference and a clear inactive flag; a put-away actor can remain
registered without being an active save target.

A subsequent source review extended selection to canonical resting Basket,
Lair and Treasure Chest ancestors. Canonical Lair and Chest parent selection
cases first failed with no selected row, then passed with exact reciprocal
ownership checks. Case/cursor roots, copied tables, inactive or freed owners,
off-room ancestors, cycles and broken child vectors remain excluded. All 52
active-save/scheduler/settings, native basket-helper/entry and Treasure Chest
tests pass; three original-PE Lair/entry tests also pass. MAIN5/WORKER6 precede
this extension and use direct-room residents; the separate controlled nested
check below does not extend their timer coverage.

The Nest Bed controlled-save check passes on both runtimes. Case acquisition, collapse and one right-button pet drop put
The female cat into actual State40 with the Nest Bed as its target and reciprocal Host
owner. Live calibration uses State10's original basket test: the pet midpoint
must lie in the basket draw rectangle shifted up 50 pixels. No native state,
RNG or ownership field is forced. Periodic saving is publicly disabled during
this separate check. After public Pause, an isolated insertion-only served
fixture invokes the production active-save body through its native-task,
debug-pause and save boundaries once. Exactly the female cat (3002) is selected and saved;
State40, pet/parent/Host identities and the native tick remain unchanged (MAIN
325, WORKER 254). This is controlled save-body coverage, not a natural timer run.

The committed PET content ID changes, independent Editor header/name,
appearance checksum, behavior and association inspection passes, and abrupt
reload before Close reads identical committed bytes and metadata. Public
readmission reconstructs the writable female cat in State14; settled arrival, restored
basket ownership and the resting pose are not asserted. Screenshots show the female cat resting in the original Nest Bed
before the save.
Other Basket/Lair/Chest arrangements retain component/source coverage only.

```powershell
python -m tests.petz.check_browser_native_nested_pet_save --runtime worker|main --out <new folder>
python -m tests.petz.check_browser_native_active_pet_autosave --runtime main --out <new folder>
python -m tests.petz.check_browser_native_active_pet_autosave --runtime worker --out <new folder>
```

Both checks build their pets through the port's adoption (`tests/petz/built_pets.py`) under the output folder:
the nested save the female cat, the autosave check the male and the female cat on the main thread and, on the
worker, the sow with a litter of three by the boar (her file holds the newborns), which comes out with her. The
geometry, nested-ownership and
injected-boundary guard tests of the checks' helpers pass; the source transform they use preserves the original
bytes, including a literal NUL, and adds no production API. These checks do not replace the component
coverage of failures, paused/drag/modal deferral and Close serialization.

## Players' breed files

What a breed file must satisfy and how the game uses it is in
[file storage](../interface/file-storage.md#players-breed-files). No breed or palette file is
kept in the repository. `tests/petz/custom-breed-fixture.mjs` builds a "hexed" breed at
test time from a shipped breed file the way players do (the same program; another
breed name in the string table and, as a renaming tool does it, everywhere else in
the file; another breed ID in `RCDATA 1003`; LNZ text changed in place or replaced
by a longer one, which moves the resource into a new section as a resource rebuild
does; a `[Palette]` section), and an 8-bit palette bitmap.

One real community breed was available as evidence and is not part of any test: a
Petz 4 Persian with one changed LNZ and a palette bitmap. Its program equals the
Petz 4 Persian's byte for byte, five bytes of the debug directory differ, and one
resource of 71 changed, which is what the reader allows. In a one-off run on both
runtimes it was stored with its palette, took the shipped Persian's place, was
offered at the Adoption Center and was drawn with the game's colours without the
palette file and with the palette's with it.

### Unit tests

| File | Cases | What they establish |
| --- | --- | --- |
| `custom-breed-file.test.mjs` | 9 (eight need the imported assets and the project Python, one of them `PETZ4_GAME_DIR`) | The synchronous SHA-256 against the platform's at every padding boundary. The reader: nine prefixes of a shipped breed file and nine corrupted header and directory fields each end in a `CustomBreedError`, never another exception. Each of the 32 shipped files is its own parent; a changed byte at eight places of the three program sections has no parent; a change inside each masked name string (printable) and the debug directory, in section padding, headers, resources, relocations and trailing bytes keeps the parent; an unprintable byte in a name string does not. **For all 32 shipped breed files the packet built in JavaScript equals the server's packet** (`native_startup_resource_packet`), row for row, with every own row's bytes equal to the file's; the largest has 682 of the 768 rows a packet may have. A hexed Calico, edited in place and rebuilt with a sixth section, is described with its own name, ID and parent, and its packet carries the edited LNZ. Refusals by code (names, species, ID range, a shipped breed's ID, a replacement with another ID, Pig and Bunny parents, non-ASCII LNZ, a bad picture, a second breed record, special flags, a missing adult definition, a renamed resource the program needs) and the clash of two added breeds. The packet loader takes the built packet beside two shipped ones and serves the edited LNZ. A starting game prepares five stored files: one added, one replacing Calico, one clashing, one with a changed program byte, one too short; an unadmitted module has no evidence and the reconstructed dispatcher refuses it; the admitted child resolves to its parent's evidence under its own module identity, and the module platform answers `LoadLibraryA` for its path only. **Petz 4:** each of the 22 Petz 4 breed files is the child of the Petz 5 breed of its name and no Petz 5 file is taken for a Petz 4 one; a hexed Petz 4 Persian under its shipped name replaces the Petz 5 Persian with its own LNZ and palette name, one under a new name and ID is an added breed, its packet has every resource the Petz 5 program names (only the Petz 5 file's second picture is absent), and a changed program byte refuses it. |
| `native-pet-palettes.test.mjs` | 5 | The palette file reader: the colour table of a 16 x 16 and a 960 x 40 bitmap, the fourth byte of an entry and the picture ignored, eleven refusals (not a bitmap, another header, 24-bit, 16 colours, run-length encoded, fewer than 256 colours, a picture starting inside the table, too short, too large) and the name rules. The swap: a draw sees its breed's table, a pet drawn inside another's draw sees its own, a pet without a palette and a draw for no pet (a carried sprite) see the game's, and the game's table is back after a draw and after a failed draw. The Ballz draw goes through the palettes only when `world.nativePetPalettes` exists. A breed's `[Palette]` section is read from its adult definition as written; a path or an empty line is not a name. |
| `native-case-pet-admission.test.mjs` | 14 (one new) | A pet whose breed file is not installed: silent at the start, and when the player asks for it the original's `ErrorMessage` (`401430`) is yielded with error 45 or 46, the full path of the breed file and the pet's name; the Case slot stays empty and the frame is released. |
| `test_native_breed_code_evidence.py` | 3 (with `PETZ_GAME_DIR`; one also needs `PETZ4_GAME_DIR`) | The 32 rows of `native-breed-code-evidence.js` rebuilt from the original files with `pefile`, independent of the port's reader: section addresses, sizes and masked SHA-256, the masks (the export name, every string holding the sprite class name, the debug directory), required resources, breed ID and flags. No mask lies in `.text`; all 32 programs are distinct. The 22 Petz 4 rows rebuilt from a Petz 4 installation; each names a Petz 5 breed and none shares a program with one. |

### Browser check

The authored saved-breed case in `tests/petz/browser-native-pet-persistence.test.mjs`
loads a current-format pet without its breed and selects it through native Case
admission. The error identifies the missing module path and the pet by name.
The adopted roster and exact file bytes are intact. A fresh roster with the
authored module and catalog entry admits the same pet, preserving its GUID,
age and comment. Actor retirement releases the module acquisition. The
fixture supplies the resource after the custom file verification boundary.
Run it with `--test-name-pattern="^authored custom-breed save"`. The focused
case passed with the virtual filesystem and in-memory store.

`tests/petz/check_browser_custom_breeds.py --runtime main|worker --out <folder>` carries
one browser profile through seven stages with real menu, mouse and keyboard input.
The breed is a Calico renamed "Hexcat", ID 21001, with every ball in palette
colour 145 (the blue ramp, which no Calico has). A pet's colour is measured in its
projected rectangle (Pet `+328`) over the pixels that changed since a picture
taken before it came, by counting exact palette colours; the pet wanders, so it
is looked at up to twelve times. A pet that should show a colour is judged on the
look with the most of it, a plain one on the look with the most of the game
palette's warm colours: a pet beside it, or the edge of the room, can hide most of
it at one look (a plain Calico standing mostly off the left edge, behind the
magenta Hexcat, failed stage 7 once on the main thread when the look with the most
magenta was kept).

1. **No breed files.** The game starts without fetching one of the five modules;
   Pick A Pet lists the 30 shipped breeds; a picked Calico has no blue.
2. **Added.** The file is refused under another name (`name-mismatch`), then stored.
   After a restart the game holds it (`breeds.mounted`), the file is in
   `\Resource\Catz`, Pick A Pet lists Hexcat after Egyptian Mau, and the picked
   Hexcat (breed ID 21001, path `\Resource\Catz\Hexcat.cat`) is blue.
3. **Adopted** through the original naming dialog ("Name Your Female Hexcat") and
   pledge ("... <name>, my Hexcat ...", the name of the role `adopted`): Family Room,
   one pet, saved as `<name>.pet` with the breed name and file path.
4. **Reload.** The pet is in the Case, built from the player's file.
5. **Breed file removed.** The game starts and fetches none of the modules; the
   pet's file is kept; the Case has no pet out but lists "<name> the Hexcat";
   choosing it shows the original's message "A Breed file is missing or damaged.
   This file (C:\Petz\Resource\Catz\Hexcat.cat) is needed to bring <name> out to
   play ..." and the game goes on.
6. **Replacement.** A file named `Calico.cat` with Calico's ID 1001 and blue balls
   is stored: the game lists 30 breeds and its Calico is blue. After it is removed
   the game's Calico is back.
7. **Palette.** Hexcat is added again with `[Palette]` naming `HexPal`: the pet of
   stage 3 is back in the Case. Without a palette file the breed is blue and
   `paletteFound` is false; a cut palette file is refused (`palette-size`); with
   `HexPal.bmp` (greys, the ramp 140..149 in ten magentas) the picked Hexcat is
   magenta, a shipped Calico picked beside it shows the game palette's own warm
   colours in the same frame, and the game's palette table is the game's between
   draws.

Runs (Edge, headless, GPU off): `--runtime main` and
`--runtime worker` each passed all seven stages.

The runs after that change pass all seven stages in both runtimes too.

The backup of breed and palette files is covered by the Local Files check
([breed and palette files](../../testing/local-files.md#local-files-breed-and-palette-files)). Breeding with a pet of an added
breed, and a carried sprite's colours under a pet palette are not covered.
