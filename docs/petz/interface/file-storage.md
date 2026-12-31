# Browser pet storage

[Documentation](../../README.md) | [Interface](README.md)

## Where the game keeps pets

The game page keeps every `.pet` file in this browser's IndexedDB. Nothing is
uploaded; each browser profile and origin (scheme, host and port) has its own
store, so pets saved on `localhost` do not appear on another address.

- **Pet files** live in two databases. `petz-native.pet-heads.v1.blobs` holds
  the immutable bytes of every stored version, identified by SHA-256
  ([`web/petz/browser-file-library.js`](../../../web/petz/browser-file-library.js)).
  `petz-native.pet-heads.v1` maps each filename to its current version and file
  times ([`web/petz/browser-native-pet-storage.js`](../../../web/petz/browser-native-pet-storage.js)).
  A new version becomes current only after its bytes are committed, and only if
  the filename still points at the version the writer started from. A failed or
  conflicting write leaves the previous version in place.
- **At startup** stored files return to their saved game folder. Ordinary pet
  heads use `C:\Petz\Adopted Petz\`; files moved by native code retain their
  `RunAway Petz`, `Returned Petz`, `Invalid Petz II Petz` or `Petz Missing
  Breedz` location. These
  folders are browser storage paths, not directories on the server or host PC.
  Earlier heads without a folder field still load into Adopted Petz.
- **Game options and room inventory** use browser `localStorage`. Native
  registry values and large option files from `C:\Petz\Resource\Keys` are
  committed together in `petz-native.application.v1:world-checkpoint.v1`.
  Earlier per-key registry and `petz-native.application.v1-files` records remain
  readable during migration; committed entries, including deletions, take
  precedence.
  The port's browser settings from General Options are stored separately:
  the presented frame rate under `petz-port.frame-rate`, the FPS / TPS
  overlay switch under `petz-port.fps-overlay` (`true` or `false`, off when
  absent) and the voice command feedback switch under
  `petz-port.voice-feedback` (`true` or `false`, on when absent).
  Options > Debug Options > Reset removes all three.
  The fast weather switch is stored under `petz-port.weather-fast` (`true` or
  `false`, on when absent). Reset removes it, so it returns to on.
  The Use GPU drawing switch is stored under `petz-port.gpu-drawing` (`true`
  or `false`; when absent, on where a GPU is detected and off elsewhere, and
  that default is not written). Reset removes it, so it returns to the
  default.
  Keybind Options stores the camera and original toy-driving shortcuts under
  `petz-port.keybinds` (Space and arrows by default). It is included in backups
  and cleared by Reset rooms/settings; Cancel restores its opening snapshot.
  Sound Options' background mute is stored under `petz-port.background-mute`
  (`true` or `false`, off when absent). Options > Debug Options > Reset
  removes it with the other port settings.
  The Jukebox's Repeat mode is stored under `petz-port.jukebox-loop` (`all`,
  `one` or `off`; Repeat all when absent; an earlier `true` or `false` reads as
  all or off). Reset removes it, so it returns to Repeat all.
  Rehome a Pet's "Let another player adopt this pet" box opens as it was in the
  player's last confirmed return, stored under `petz-port.rehome-share`
  (`true` or `false`, unticked when absent; written only when a return is
  confirmed with the box shown and enabled). Reset removes it.
  The Adoption Pledge certificate's **Go to:** destination room drop-down
  remembers the player's last confirmed optional room under
  `petz-port.adoption-room` (Family Room when absent). Reset removes it.
  All of these keys are in the player backup ZIP: every key under
  `petz-native.application.v1:` and `petz-native.application.v1-files:` (the
  native options, the room checkpoint with the Case's toys, neglect timing, the
  pet limit and sound output) and every `petz-port.` setting. See
  [Backing up and restoring](../../interface/backup-and-restore.md#backing-up-and-restoring).

## Importing a pet

Pets are imported in **File > File Manager...**, in its Petz folder
([how](../../interface/local-files.md#file--file-manager)): upload the file there. A Petz 5 `.pet`
file passes the strict pet reader first and is then
stored under its own name, as the port's File > Import From > Petz 5... stores it
(that row is in the File menu only where Local Files cannot be opened). One
imported during play becomes available after reloading the game, and the Petz
folder lists it until then; one imported through File > Import From > Petz 5...
before Run is available when the game starts. A file whose name is
already stored is rejected and the stored pet is unchanged; rename the file to
keep both. When the pet library receives file contents it already holds, it
verifies the stored pet and keeps its original name and import time; it
allocates a storage Blob only for new contents. A second pet file picked while an import is still running waits for
that import, then imports the same way (port behaviour). Deployment settings can hide or disable the
import (see [deployment settings](../../setup/deployment-settings.md)). The Petz folder lists
the pet files of Adopted Petz and deletes or downloads them; pet files are never
kept in the Local Files store and are not counted in its total (1024 MB by default,
`PETZ_LOCAL_FILES_MAX_MB`).

Local Files preserves Profile comments in imported saves, including line
breaks, tabs and Windows-1252 characters. Petz Profile reads up to 32,766 bytes
of comment text before its terminating NUL. The breed dependency scan also
accepts these comments when checking which custom breed files a save needs.
Local Files matches a saved pet's breed path without regard to letter case,
as the game does when matching a breed file to its name.
A new adopted pet's name can occupy up to 234 Windows-1252 bytes in the
260-byte native save path, including the directory, extension and terminator.
The browser's pet file reader also reopens older saves with 239- or 240-byte
filenames, which earlier versions could store. These files still work in
backups and can be renamed to a name within the current limit.

## Saving

**Save Petz**, the save icon at the right end of the menu bar
([download and save icons](menus.md#download-and-save-icons)), runs the
original's whole-roster save, `SaveAdoptedPets`
(`4da0f0`), the routine the original runs when the game closes and when the
Adopted Petz folder changes. It saves every pet in the roster, including pets
in the Case, in roster order; a newborn that still depends on its mother is
saved inside her file. A pet in the Case is saved from the copy the game holds
for it (read from its file at startup, and updated when it was last put away).
Each pet file is committed through the storage above with its original
adopted-pet filename. If a write fails, the original retry dialog appears;
declining it skips that pet and the remaining pets are still saved. The status
line reports how many pets were saved and how many could not be saved. Unsaved
pet changes can be lost when the page closes; room inventory checkpoints do not
save pet files.

The game also saves a pet by itself when the pet leaves the room through the
Case's Door: its destructor writes the pet's file through the same storage
(`57f770`). That includes a pet the game brought to the Door at the start and
that gave up waiting there, so a pet's file can be newer than the last Save
Petz without anything done by the player
([evidence](../testing/adoption-and-pet-files.md#reload-comparison-of-the-main-page-persistence-check)).

### Browser pet autosaving

Periodic pet autosaving defaults to one minute, with enable and interval
controls in General Options. Bounded MAIN and WORKER checks verify a real
60-second interval after publicly re-enabling saving, changed active PET
content, exact committed bytes after abrupt reload, and zero-owner native Close.
MAIN also verifies an inactive pet file stays unchanged; WORKER reconstructs a
mother and three dependent offspring. The independent Editor validates saved
names/checksums; its unsupported family behavior/association inspection remains
explicit, with family reconstruction checked by the native runtime. See the
[acceptance scope and timing limits](../testing/adoption-and-pet-files.md#active-pet-autosave-and-abrupt-reload).
Use **Save Petz** (the save icon) for an explicit whole-roster save and **Close game**
for a normal shutdown. Room inventory checkpoints do not save pet files.

Automatic saving selects active adopted pets after native save preparation.
Selection checks the actor's activity flag and current-room ownership, directly
or through live canonical Basket, Lair or Treasure Chest ancestors with exact
reciprocal child membership. Case/cursor, stale, cyclic and off-room ownership
are excluded; a registered put-away pet is not an active save target. The
nested-container extension has component/source coverage. Separate MAIN and
WORKER checks put the female cat into a real Nest Bed State40 through public input, then
invoke the production save body once at a controlled paused boundary. They
verify unchanged nested ownership during saving, independently decoded PET
content, exact abrupt-reload bytes, writable native reconstruction and strict
Close. They do not prove nested timer cadence or restoration of the resting
pose; the real-minute samples above used direct-room residents. Other
Basket/Lair/Chest arrangements remain component-tested.
Dependent offspring remain within their parent's file; Case-only files are
not rewritten. Due requests coalesce and wait for a safe native boundary,
without advancing a paused game. Manual saving and Close wait for a pending
automatic save. Preparation synchronizes live PetzInfo and updates history;
it cannot run alongside simulation updates. Failed saves report their status
without repeated unattended retry dialogs, retaining previously committed
files. General Options provides 30-second, one-minute, two-minute and
five-minute intervals; Cancel restores the settings present when it opened.

### Saving when the page is hidden

When the game's page is hidden (another tab or app, a minimized window: the
document's `visibilitychange` to hidden, and `pagehide` as a second trigger),
the pet autosave becomes due at once instead of at the end of its interval
(port addition). A phone can freeze or discard a hidden page with
no further event, so waiting for the interval could lose up to that interval of
pet changes on an ordinary app switch. The save is the ordinary autosave: the
same active pets, the same safe native boundary and the same storage writes; the
room checkpoint is taken with it.

- It runs only while autosaving is enabled in General Options. A player who
  turned autosaving off saves by hand
  (`LEAVE_SAVE_NEEDS_AUTOSAVE` in
  [`web/petz/browser-pet-autosave.js`](../../../web/petz/browser-pet-autosave.js)
  is the one condition).
- A request is refused while a save is running, while an earlier request is
  still waiting, and within five seconds of the last save or of the timer being
  armed, so a page that flickers between hidden and shown saves no more often.
- A request that cannot run at once (a held object, a pressed button, a room
  change or an open dialog) waits while the page stays hidden and runs at the
  first safe boundary. When the page is shown again before that, the request is
  withdrawn and the previous deadline returns: nothing changes for a visible
  page.
- A leave request gives a save held back after a failure one new attempt.
- In the worker runtime the page sends the worker one command
  (`saveOnLeave`); the worker owns the game and its pet storage.

The save is still asynchronous. A hidden page keeps running, so it normally
completes; a page that is closing, reloading or navigating away (`pagehide`)
may end before the pet's bytes are hashed and written, and then keeps the pet's
previous committed file. A synchronous save at that moment is not possible in
this design: the game state is in the worker, which receives no page event and
cannot be read synchronously; a pet can be serialized only at a safe native
boundary; the content ID needs the browser's asynchronous SHA-256; and the
bytes and the filename head are in two databases. Covered by
`tests/petz/browser-pet-autosave.test.mjs` and
`tests/petz/browser-native-application-host-lifetime.test.mjs` (component
tests; how long each mobile browser lets a hidden page run has not been
measured on a device).

Saving or renaming a pet in browser storage creates one immutable Blob from the serialized bytes. The library verifies those bytes and stores the same Blob. A rename publishes the new name and content ID together. Directory watchers see the updated name and bytes on their first notification. A case-only rename updates the displayed spelling and preserves the pet's position in the directory.

If a save in another tab is still staging the old pet when the rename commits, the save checks the old filename and content ID before publishing. The missing filename causes a conflict. Reopening the store yields the renamed pet once, with the bytes written by the rename.

The owned immutable blob library removes contents that no stored filename
references after successful mutations and after a failed save or restore.
Version-2 storage coordinates reads, writes, backup snapshots and Reset across
tabs and workers through Web Locks. A failed cleanup can leave temporary unused
blobs until a later operation retries collection. A committed save remains valid
when cleanup fails.
Externally supplied libraries retain their prior history contract. Without
Web Locks, an unmigrated version-1 store stays append-only; version 2 refuses
uncoordinated access. Close older application tabs before deploying the upgrade:
their storage clients cannot continue saving, and their older versionless Reset
code does not participate in the new coordination.

Real IndexedDB tests cover bounded retention, concurrent reads/writes, shared
hashes, all pet folders, failed writes, maintenance recovery, Window/Worker
coordination and Reset ordering. The current public storage and reset regressions
also pass exact-byte reopening, failed head-write rollback and selective reset
against the production modules; see the [retained test evidence](../../testing/README.md).
Collection keeps all referenced files, so the disk space it uses depends on the
size and count of current saves.
Ordinary File backups keep their existing limits; optional crash exports use
separate bounded reads. Full-game automatic recovery remains a separate
acceptance requirement.
Asynchronous unload handlers cannot guarantee recovery after abrupt browser
termination. This is browser recovery work, not an original-game bug.

### Known limits when the page goes away

From a code reading of every page-leave path in `web/petz` and
`web/shared` (no browser was run for it). No handler writes player data
synchronously as the page leaves; what is stored is what the regular paths had
committed.

- **Pets.** With autosaving on, an abrupt close loses at most the pet changes
  since the last autosave, Save Petz, put-away or Close game; a page that was
  hidden first has normally saved them
  ([saving when the page is hidden](#saving-when-the-page-is-hidden)). With
  autosaving off, everything since the last manual save, put-away or Close can
  be lost. Each pet file is replaced whole or not at all; a whole-roster save
  that is interrupted leaves some pets at their new file and the others at
  their previous one.
- **Room and pets are not saved together.** The room checkpoint (localStorage,
  at most about a second old) and the pet files (IndexedDB, at most one
  autosave interval old) cannot commit in one step. After an abrupt end the
  room can be newer than the pets: for example a treat is gone from the room
  while the pet's file is from before it ate. No case that loses a unique item
  this way was found; carried and worn items were not traced in full.
- **Pictures being packed.** A frame picture, photo, picture upload or Local
  Files skin is in memory only until its package is written
  ([when a picture is written](#pictures-kept-as-jpeg-xl)); a tab closed
  inside that window has not stored it. Open item: write the plain bytes at
  once and exchange them later, as Editor playscenes do.
- **Adopting a rehomed visitor.** The server accepts the adoption before
  Adopt Now writes the pet's file. If the page exits or that write fails,
  the server operator can [recover the offered files during the configured retention period](../../setup/deployment-settings.md#recovering-an-adopted-pet).
  A failed save can leave a pet in memory. Try **File > Save Petz** before closing.
- **A visitor's claim** is released by a `keepalive` request when the page
  closes unless adoption confirmation is in progress. A claim that reaches
  expiry without acceptance or release goes back on the list.
- **A General Options change in the worker runtime** reaches the page's
  storage by a posted message; a page closed in the same instant can lose that
  one change.

Not determined by reading: how long each mobile browser runs a hidden page
before freezing it; whether the browser's default relaxed IndexedDB durability
can, after a power loss, keep a filename head whose bytes (in the other
database) were not flushed, which would make that pet fail to load; what the
player sees when the single room-checkpoint value reaches the localStorage
quota; and whether the game keeps updating while its tab is hidden.

## Room inventory across browser refresh

During play the inventory of each initialized room and nested object
container is checkpointed in the original Host save format. A checkpoint runs
after a completed native message task when the game has idle time before its
next update, and at least once a second otherwise, so a refresh can lose up to
about one second of inventory changes. Suitcase availability and the native registry/large-file option pair
commit in the same single storage write. Unchanged checkpoints do not rewrite
storage. A checkpoint skips the save of a room or object container whose saved
inputs have not changed since the last committed checkpoint, but only while no
registry or option-file write has happened since; the committed data is the
same. Refresh therefore loads the last complete inventory without requiring
**Close game** first.

Capture waits while an object is held by the cursor, a mouse button is down,
a room transition is pending, or a native save/dialog operation owns the
runtime. Refresh during a drag retains the preceding complete checkpoint.
A button counts as down only while the browser reports it physically pressed.
The original game leaves its native right-button flag set after a menu or
dialog opened by a right-click, such as the Paint Can colours or a picture
frame, until the next right-click (`403e2c` ignores the release). Without this
rule, every later checkpoint would wait for that click. The native flag
itself is unchanged.
A capture or storage failure leaves the previous committed generation intact
and is reported through the game's error display. Successful **Close game**
also commits the final native cleanup settings.
A capture leaves the heap's pointer numbering as it found it: the numbers its
own save vectors and frame take are handed back, so the pointers the game
stores afterwards do not depend on when a checkpoint ran
([what a room wait leaves unchanged](../../setup/assets-and-running.md#what-a-room-wait-leaves-unchanged)).

This is inventory persistence, not a complete simulation snapshot. Room
properties written only by native destruction, such as individual switches,
and the selected room still follow their existing save paths. Pet files keep
the separate saving behavior described above.

Earlier profiles may already have a room's first-fill marker without its object
list. That state is indistinguishable from an intentionally emptied room, so
loading does not silently refill it or recover stale option files. Existing
placements cannot be reconstructed from missing data. The explicit **Debug >
Reset game** room/settings reset can restore defaults while retaining adopted
pets; it is separate from the option that deletes saved and imported pets.

## Native file moves

Runaway and quarantine handling preserve each file's exact bytes, content ID
and native file times while changing its stored folder. A move becomes visible
to the game only after the IndexedDB transaction commits. An occupied target
never replaces another file; the original runaway routine searches numbered
names beginning at 2. If another tab has occupied those names, the persistence
driver loads that folder's committed entries before the native search resumes.
It keeps the source's original expected content ID, so a changed source still
reports a conflict.

Quarantine follows the original separate destination-delete and source-move
operations. A successful delete remains committed if the later move fails.
Moved files return to their saved folders after reload and are excluded from
the Adopted Petz scan. Archived files can be reviewed, restored or deleted in
[File Manager](../../interface/local-files.md).

## Make files for: the game a download is made for

Port addition. The Backup window and the Local Files window each show the same drop-down, **Make files for:**
*Reframed* / *Petz 5* / *Petz 4* ([`browser-export-target.js`](../../../web/petz/browser-export-target.js), through the
drop-down both games share, [`browser-game-files.js`](../../../web/shared/browser-game-files.js)). The choice is one
preference of this browser, `petz-port.export-target`, so both windows follow it. In the Backup window it stands under
the description. In Local Files it is at the right end of the first line, above the toolbar. In both it is the classic
drop-down of the port's windows (`select.nd-combo`, not the browser's own select). Changing it in the Backup window makes
nothing: the next press of Download makes the file for the chosen game. With Petz 5 or Petz 4 chosen a note under the
choice says that the download is a set of files for that game, not a backup, and that the files have not been tried in
that game itself.

| Choice | Backup makes | Local Files' Download gives |
| --- | --- | --- |
| **Reframed**, the default | the player backup, `petz-player-backup-<timestamp>.zip`, the one download Restore reads ([backing up and restoring](../../interface/backup-and-restore.md#backing-up-and-restoring)) | a single `.pet` including its [Hex appearance](reframed-hex.md#saving-and-transferring), or any other file as stored |
| **Petz 5** | the files for the original Petz 5, `petz-5-files-<timestamp>.zip` ([below](#files-for-the-original-petz-5)) | a classic pet with the original breed path for pigs and bunnies, or any other file as stored |
| **Petz 4** | the files for Petz 4, `petz-4-files-<timestamp>.zip` ([below](#files-for-petz-4)) | a pet in Petz 4's form, a song as it is, and for any other kind a refusal with its reason |

**Custom paint.** The Paint Can's **Classic** preview shows the nearest of 180
paint shades shared by Petz 4 and Petz 5. [Colour matching](../../../web/petz/toy-paint-color.js)
compares squared RGB distances across palette entries 10 through 189. The pet's
saved paint uses that shade and keeps lighter and darker parts within its
ten-shade band. Custom paint adds no export restriction.

[Reframed keeps the exact RGB values](../../../web/petz/pet-paint-storage.js)
with the pet's ID and painted groups in browser settings. A Reframed backup
includes those settings. A standalone `.pet` taken to a fresh installation
carries only the classic shades. When the same pet comes back to this browser,
a saved RGB value applies only if the group's classic shade still matches.

**Pigs and bunnies.** File Manager and Backup keep the `.pet` filename. For either original game,
the exported copy points to `\Resource\Dogz\Pig.dog` or `\Resource\Catz\Bunny.cat`. Both games
include those breeds. Reframed keeps its own paths in the saved pet and in Reframed backups.

The default keeps no key. That is also how the default was kept when the choice was *Petz 5* / *Petz 4*, *Petz 5* then
being the name of this same backup: a browser that has stored nothing has Reframed, and one that stored `petz4` still
has Petz 4. The **download icon** of the menu bar ([download and save icons](menus.md#download-and-save-icons)) and the
backup reminder's Download always make the Reframed backup, whatever the window was last set to.

The design choice: Reframed is everything a player would lose with this browser's data, in the forms this game keeps
(JPEG XL photos, the settings with the room contents, the mod selection), so it is the one download that restores
exactly. Petz 5 and Petz 4 are for the original programs, which read neither those forms nor a `backup.json`: each holds
only what its game can hold, in that game's form, and says what it left out. The two share their parts (the ZIP, the
names compared as Windows compares them, what is left out, the window's lines: `createBrowserGameFiles` and
`browserGameFilesLines` of `browser-game-files.js`), and so does Oddballz, whose Backup window has the same drop-down
with Reframed and Original ([files for the original Oddballz](../../oddballz/storage.md#files-for-the-original-oddballz)).
Tests: [files for another game](../../testing/backup-and-restore.md#files-for-another-game).

## Files for the original Petz 5

Port addition. With **Petz 5** chosen, Backup makes `petz-5-files-<timestamp>.zip` (`exportBrowserFilesForPetz5`): what
the original Petz 5 keeps for a player, each file in the original's form, in the folders of a Petz 5 installation, for
the player to copy into the Petz 5 folder. It has no `backup.json`: it is a set of files for the original game, not a
backup, and Restore does not take it.

| Member | From | Form |
| --- | --- | --- |
| `Adopted Petz/<name>.pet`, and the same in `RunAway Petz`, `Returned Petz`, `Invalid Petz II Petz` and `Petz Missing Breedz` | every stored pet, in its folder | the stored file with the original breed path and a new header checksum for pigs and bunnies |
| `PetzPix/<name>.bmp` | every photo and postcard | a BMP photo byte for byte, a JPEG XL, PNG or GIF photo as the Picture Gallery's BMP of it (below) |
| `Resource/Area/<name>.env` | every playscene saved in the Editor | the file itself |
| `Resource/Playscene Editor/<name>` | every sound added with the Editor's Add Sound Files... | the WAV itself |
| `Resource/Songz/<name>.wav` | the songs of Local Files | the stored cleaned WAV |
| `Skinz/<name>.bmp` | the Case skins of Local Files | the BMP |
| `Resource/Catz/<name>.cat`, `Resource/Dogz/<name>.dog` | the breed files of Local Files made from a Petz 5 breed | the file itself |

Every store gives its files in their original form already: a JPEG XL package, a sound package or a container's form
is rebuilt and checked against the file's SHA-256 ([pictures kept as JPEG XL](#pictures-kept-as-jpeg-xl), [sounds kept
as sound packages](#sounds-kept-as-sound-packages), [containers kept as forms](#containers-kept-as-forms)). The export also converts photos in other formats to BMP.

**Photos.** The original writes `PetzPix\petz%d.bmp`, a 24-bit bottom-up bitmap, and its Postcards open BMP files
([Petz Photo](petz-photo.md#petz-photo-the-case-camera)). A BMP photo is given as it is, with the 5,024 zero bytes after
its pixels that the original's own photo file has. A JPEG XL photo (every capture of this game) and a PNG or GIF photo of
an earlier build are given as the BMP the Picture Gallery downloads of them (`browser-picture-gallery.js` `bmp`, the
project's converter): the 24-bit bottom-up BMP the game writes for a photo, made from the photo's pixels, a JPEG XL one
decoded in the codec worker, a GIF one by the browser's own decoder, a Transparent photo on its fill. It keeps the photo's
name with `.bmp`. Photos of different formats are numbered apart (`petz0.bmp` and `petz0.jxl` can both be stored), so a
converted photo whose name a BMP photo has gets the gallery's next free name, `petz0 (2).bmp`. A photo that cannot be read
(a damaged file, a GIF photo where the browser cannot decode it) is counted as left out.

Left out, each named or counted in the window with its reason:

| Left out | Why |
| --- | --- |
| a pet whose Pigz or Bunnyz reference cannot be converted | the saved header is invalid or the breed path has no stock equivalent |
| a breed file made from a Petz 4 breed (the breed loader's inspection says `petz4`: the store's `breedInventory`) | its program is Petz 4's and imports from `Petz 4.exe`, which a Petz 5 installation does not have. This game never runs a breed's program and gives such a file the code of the Petz 5 breed of its name ([players' breed files](#players-breed-files)) |
| palettes | only this game draws a breed with a palette of its own ([players' breed files](#players-breed-files), Breed palettes) |
| files in `C:\Uploads` (the Editor's Load Bitmap, Postcards' Browse For Picture, Import From) | the page's file boxes keep them, and the original opens such a file where it is on the computer |
| frame pictures | this game keeps them in its own store, and the frames that show them are in the room contents |
| game settings, room contents and Case toys | the original keeps its own |
| the mod pack selection | the original has no mod packs |

A local file that cannot be read stops the download with its name (`exportTarget.localFileUnreadable`), as a song stops
the files for Petz 4. Every local file is read and checked before the breed files are inspected, so the name given is
the file's that failed.

**Not established.** None of these files has been tried in the original Petz 5. A converted photo is the gallery's BMP:
it carries the decoder's deviation in the rare colours it touches ([JPEG XL photos](../../formats/jpeg-xl-pictures.md#jpeg-xl-photos)),
and it lacks the 5,024 bytes after the pixels that the original's own file has. That the original's Postcards read it as
they read their own was not tried. That the original cannot load a breed made from a Petz 4 breed follows from its
import of `Petz 4.exe` and was not tried either. A pet of a mod pack's breed is given, but not the breed file, which is
the pack's: the original then shows the pet as one whose breed file is missing until that file is added. A breed file of
the player's that has a shipped breed's name replaces that breed's file of the installation when the folder is copied
over it.

## Files for Petz 4

Port addition. With **Petz 4** chosen ([the choice](#make-files-for-the-game-a-download-is-made-for)), Backup and
Local Files' Download give only what Petz 4 can hold, in the form Petz 4 writes, and name
everything else as left out, with the reason, in the window. Backup then makes
`petz-4-files-<timestamp>.zip`, laid out as a Petz 4 folder for the player to copy
there:

| Member | From | Form |
| --- | --- | --- |
| `Adopted Petz/<name>.pet` | each pet in Adopted Petz | rewritten as Petz 4 writes a pet (below) |
| `PetzPix/<name>.bmp` | each BMP photo and postcard | the same bytes |
| `Resource/Songz/<name>.wav` | each song of Local Files | the same bytes |

It has no `backup.json`: it is a set of files for Petz 4, not a backup, and
Restore does not take it. The window says so, and that the pet form has not been
tried in Petz 4 itself, as soon as Petz 4 is chosen. When nothing can be given the
Download button stays gray and the list still says why. Local Files' Download
follows the same rules for the chosen row: a pet is rewritten or refused with its
reason, a song is given as it is, and every other kind is refused with the reason.

**Ignore errors** (Local Files only). A check box at the right end of the toolbar,
under the drop-down, gray unless the game is Petz 4. It is not kept: every opened
window starts with it clear. With Petz 4 chosen and the box ticked, Download gives
a file where it would refuse (`savedPetForPetz4` and `exportTargetFile` with
`force`), and the status line names what was passed over:

| Refusal | What the file made with the box ticked holds |
| --- | --- |
| breed not in Petz 4 (the pet's, or an unborn's father's) | the breed named as it was; Petz 4 needs that breed file to load the pet |
| clothes Petz 4 does not have or wears differently | those garments left off (empty slots); the others stay |
| a litter of more than one | the first unborn, the form Petz 4 writes |
| a mother whose newborns are kept in her file | the mother as a pet that holds no newborns; they and their pictures are left out |
| a dependent newborn | the pet as it is |
| a file of a kind Petz 4 has no form of | the file as this game holds it |

A file that does not read as a pet is refused even so. The pet in the game is not
changed: only the download is. The Backup window has no such box, so a download
of everything for Petz 4 still leaves these pets out. Not established: what
Petz 4 does with a file made this way (none has been tried in Petz 4).

**A pet in Petz 4's form** (`savedPetForPetz4`). Petz 4 writes LoadInfo version
`0x0acb0002` and Petz 5 `0x0acb0003`. The header is the same; the payload differs
in the three places Petz 5's own reader branches on
(`native-lnz-aggregate-reading.js`, `native-petz-info-reading.js`,
`native-petz-info-tail-reading.js`):

| Petz 5 (`0x0acb0003`) | Petz 4 (`0x0acb0002`) |
| --- | --- |
| each appearance has 18 clothing slots of 196 bytes (`0xdc8`) | 17 slots (`0xd04`): `LnzInfo::StreamOut` of Petz 4.exe, `0x4c3860` |
| a 4-byte litter count after the genome | none: a pregnant pet carries one |
| 64 bytes before the care bytes: the mini-game scores (`PetzInfo+5bc44`, 40 bytes) and the runaway record (`+5bc6c`, 24 bytes) | none: `PetzInfo::StreamOut` of Petz 4.exe, `0x4d65d0` |

The writer takes those three spans out, sets the version, recomputes the payload
checksum (`+31e`) and the header checksum (`+31c`), and keeps the remaining data,
the picture included (both programs read it with the same routine,
`BitmapFromDibWithRemap`: Petz 4 `0x434d70`, Petz 5 `0x43d290`). A file that is
already version `0x0acb0002` is checked and needs only the breed path conversion for pigs and bunnies.

Petz 4 reads every version but Petz II's in its own layout and then compares the
sum of what it would write back with `+31e` (`PetzInfo::LoadAPet`, `0x4d35f0`), so
an unconverted Petz 5 pet is never put in a download for Petz 4, and a pet Petz 4
could not hold as it is is left out and named:

| Left out | Why |
| --- | --- |
| a pet whose breed file is not one of Petz 4's 22 (11 cats, 11 dogs; Petz 5 has five more of each), including a player's or a pack's breed without a stock equivalent | Petz 4 has no such breed file |
| a pregnant pet whose unborn's father is of such a breed | the same |
| a pet wearing a garment Petz 4 could not put on (below); the window names the garments | Petz 4 has no such clothes file, has it with another clothing text, or lacks the slot |
| a pet carrying more than one | a Petz 4 file holds one unborn |
| a mother whose newborns are kept in her file, a dependent newborn | Petz 4 writes them differently |
| a pet in the runaway or set-aside folders | only Adopted Petz is given |
| a file that does not read as a pet | it is not rewritten |
| Editor playscenes | Petz 4's Editor file is another one (its header says "Playscene Editor (c) 1999 PF. Magic ..."; Petz 5's "... (c) 2002 Ubi Soft Inc.") |
| breed files | program modules that import from `Petz 5.exe`; Petz 4's import from `Petz 4.exe` |
| Case skins, palettes | Petz 4 has neither |
| PNG, GIF and JPEG XL photos | Petz 4's photos are BMP |
| frame pictures, uploaded files, game settings with room contents and Case toys, the mod selection | this port's own stores and keys |

An exported pet that had mini-game scores or a runaway record is named too: it
goes without them.

**Clothes.** A clothing slot is a record of 196 bytes: the slot's own number, the
clothes file (`\Resource\Clothes\<file>.clo`, 64 bytes) and its clothing text
(`\Art\Sprites\Toyz\<name>\<name>.clz`, 128 bytes), each name followed by zeros.
`<name>` is the clothes module's string 1002, from which `Clot::InitClot` builds
the path with the same format string in both programs. Both programs write a worn
garment at `array + number * 196` and dress a loaded pet from records 1 onward the
same way: load the file, read its CLZ resource of that name, put on the first
clothing row of the record's number (Petz 4 `Clothing::LoadClothingSpec`,
`0x429000` and `0x428f80`; Petz 5 `429e00`, `429d80`, ported in
`native-lnz-clothing-descriptors.js`). The slot names
(`ClothingInfo::s_ClothType`) are the same 16 in the same order in both programs
(Shirt, Pant, Sock_FrontL, Sock_FrontR, Sock_BackL, Sock_BackR, Tail, Hat, Hat2,
NoseThing, NoseThing2, Glasses, EarringL, EarringR, EarringL2, EarringR2); Petz 5
added the 17th, Pant_Long, which is the record Petz 4 lacks. So slots 1 to 16 map
to themselves.

The writer keeps a table of Petz 4's garments (`PETZ4_GARMENTS`, 168 rows: file
name, string 1002, the slot numbers of that text's clothing rows). A filled record
is kept, byte for byte, when its file is in the table, its text is that row's and
its slot is one of that row's: it is then the record Petz 4 itself writes for its
own garment. File and text names are compared without letter case, as Windows
does. Any other garment leaves the pet out, and the window names it by file name:

| Garments | Count | Why not |
| --- | --- | --- |
| in Petz 4 with the same text name and slots | 161 | exported |
| clothes files only Petz 5 has (three socks, eleven sweaters, three pants, two hats) | 19 | no such file in Petz 4 |
| further clothes files of this game that neither installation read has (Bunny Sweater, the two Camouflage Sweaters, the Elf and Winter sets) | 9 | the same |
| Clown Pants | 1 | its text is `Clot_PantsClown` in Petz 4 and `Clot_PantsPolka` in Petz 5 |
| Elephant, Giraffe, Lion, Santa, Tiger and Zebra Pants | 6 | Pant (slot 2) in Petz 4, Pant_Long (slot 17) in Petz 5 |
| a clothes file added by a pack or a player | | not in the table |

For 145 of the 161 the clothing text is the same bytes in both games; for 16
(fifteen host garments and Camping Socks) it differs slightly, and Petz 4 draws its
own version. A filled record that is not the game's record (another number than
its slot's, bytes after a name, another path) makes the file unreadable to the
writer, and the pet is left out as such. An unborn's appearance is held to the
same rule.

The table is made from a Petz 4 installation's `Resource\Clothes`, read as data:
for each `.clo` module, string 1002 of its string table and, in its CLZ resource
of that name, each line that is a slot name once a `;` comment is cut. The script
that made the table is not tracked
(it prints the rows as JSON from a Clothes folder); the test
pins the row count and the SHA-256 of that JSON
(`66f9c5c636e3113477ecd689e2dc739c4f9132ff13792029ef88f10e743bb53c`) and, when a Petz 4 installation is present, makes the table
again from its modules and compares.

**Evidence and its limits.** The two pet files of a Petz 4 installation (a female
bunny and a male pig, both fixed; read as data, never run) are version
`0x0acb0002`, walk in this layout to their last byte, and their `+31e` equals the
byte sum of the payload; the writer gives each back byte for byte, both as it is
and from the same pet laid out as Petz 5 lays it. `Petz 4.exe` does not hold the
constant `0x0acb0003`. All 17 songs of Petz 4 are byte-identical to Petz 5's files
of the same names. Both programs write `PetzPix\petz%d.bmp`. Clothes: one pet of
a Petz 5 installation (a cat) wears socks, and its records 3 to 6 are exactly the
record described above; both slot name tables and both `.clz` format strings were
read from the programs' bytes; the garment figures come from comparing the two
installations' 168 and 187 clothes modules.
Not established: that Petz 4 accepts a rewritten pet (nothing was run in Petz 4);
a dressed pet file written by Petz 4 itself (none was available: its record is
established from its code and the shared format strings); what Petz 4 does with a
garment it cannot load (the decompilation reads as "skips it", which is why such
pets are left out rather than tried); other editions of Petz 4, whose Clothes
folder may differ from the one read;
the header flags (`+314`) of an ordinary Petz 4 cat or dog (the two samples have
`0x19`, Petz 5's cats and dogs `0x1`; both programs take them from the breed's
record); how Petz 4 shows the 24-bit picture (its own files hold an 8-bit one, and
it writes its own at its next save); the bit depth of Petz 4's own photos. The
function addresses of Petz 4.exe are read from a decompilation, which is a reading
aid.

## Photos

Every photo the camera takes, as it is taken, and a
postcard saved from the Postcards dialog, is written as
`C:\Petz\PetzPix\petz<n>.jxl`. Every new capture uses JPEG XL; the Petz Photo
dialog has no Format selector and ignores legacy format preferences. Existing
BMP, PNG and GIF files are not migrated. The game hands a photo to
the computer at no point: it is downloaded from
[File > Picture Gallery](../../interface/picture-gallery.md), in the format
chosen there. A saved postcard is downloaded at the moment it is written; a JPEG XL one once the store has made
its JPEG XL file ([JPEG XL photos](../../formats/jpeg-xl-pictures.md#jpeg-xl-photos)).
The file is kept in this browser
(IndexedDB database `petz-native.photos.v1`, `browser-native-photo-storage.js`).
At startup the stored files return to `C:\Petz\PetzPix`, so after a reload the
next photo takes the next free number (the original only writes this folder;
its free-name search tests the selected extension, so each format has its own
numbering). Each record holds
the file's exact bytes, its SHA-256 and its file times; the bytes of every photo, BMP, PNG
or GIF, are kept only as a JPEG XL package, from which the same bytes are rebuilt
([Pictures kept as JPEG XL](#pictures-kept-as-jpeg-xl)). A JPEG XL photo
(`petz<n>.jxl`) is no package: its record holds the `.jxl` file itself as
`bytes` (its SHA-256 is the content ID), with its thumbnail `thumb` and
`alpha: true` when it has transparent pixels (a Transparent photo; the encoder
gives every picture an alpha channel, so the file's header cannot say). The
game writes such a photo as the photo writer's PNG for the moment; the commit
validates that PNG, makes the lossless JPEG XL file of it in the codec worker
(effort 7, decoded again and compared: the alpha exactly, each colour as it was
or one level of red darker, the vendored decoder's own deviation), stores the
file and puts it in the PNG's place in the game's `PetzPix` folder (only while
that file is still the one the game closed). A start mounts it as a plain file,
with nothing to unpack; a backup carries the `.jxl` file, and a restore checks
its header and decodes it once for the thumbnail and `alpha`
([JPEG XL photos](../../formats/jpeg-xl-pictures.md#jpeg-xl-photos)). A write replaces a
stored photo only while it still holds the content this tab last saw, so two
tabs cannot silently overwrite each other's photo with the same name; a failed
or conflicting write stops the game with an error, keeping the stored copy.
A photo deleted in [File > Picture Gallery](../../interface/picture-gallery.md) leaves the
store and the game's `PetzPix` folder, so the game's free-name search gives its number to
the next photo of that format ([quirk](../original-game/quirks-world-and-interface.md#a-deleted-photos-number-is-used-again)).
PNG/GIF commits, loads and backup restores validate their generated still-image
profile against the filename extension. PNG preserves true RGB; GIF is exact
up to 256 colours and palette-quantized beyond that. A photo taken with the
dialog's Transparent box is an RGBA PNG (8-bit, colour type 6): alpha 0 where
nothing was drawn, 255 elsewhere, and under a clear pixel the colour of the
photo's fill, so the same file without its alpha channel is the photo taken
without the box. Its package holds that alpha as the JPEG XL picture's alpha
channel and rebuilds the PNG byte for byte; a backup carries the PNG, which a
build from before this form refuses on restore. A Transparent JPEG XL photo
keeps the same alpha and colours in its own alpha channel. Stored BMP, GIF, PNG
and JPEG XL photos load, download and back up unchanged. The old
`petz-port.photo-format` key no longer chooses the capture format; Reset
rooms/settings clears it without deleting photos. Photos are in
the player backup (see
[Backing up and restoring](../../interface/backup-and-restore.md#backing-up-and-restoring)). See
[Petz Photo](petz-photo.md#petz-photo-the-case-camera).

**What the Picture Gallery keeps with a picture.** A photo's record may also
hold `room` (the name of the room the player was in when the game wrote the
photo, at most 64 characters; a photo taken before the game recorded it
has none), `label` (the name the player gave the picture in the gallery, at
most 80 characters) and `fav` (`true` for a favorite). A frame picture's record
may hold `label` and `fav`. They are no part of the picture's file: the
picture's content ID, its package and its file name are untouched, the game
never reads them, and a photo the game writes again under the same name (a
deleted photo's number reused) starts without a name or star. A picture
stored before these fields, or restored from a backup, has none of them and is
not rewritten to get them: the gallery shows it under its own name, without a
star, and a photo's room as "not recorded". Each is written
in one step that first checks the record still holds the picture shown, so
another tab's delete is never undone by it. The player backup carries the
pictures, not these fields: a restore brings pictures back without their
gallery names, stars and rooms. Individual Delete is disabled for a favorite;
bulk deletion skips favorites. Both picture stores check the current favorite
flag inside the deletion transaction, so a stale list in another tab cannot
delete a newly starred picture. Gallery display names and export stems strip
trailing picture extensions, including repeated `.png.jxl` suffixes; exports
append only their chosen extension and number collisions. The gallery's own choices are `localStorage`
keys of this browser: `petz-port.gallery-sort` (`newest`, `oldest`, `name`,
`bytes` or `pixels`), `petz-port.gallery-download` (`jxl`, `png`, `bmp` or
`gif`; JPEG XL while none is stored) and `petz-port.gallery-details` (`on` or
`off`), written only when the player chooses. Pictures added with the
gallery's Add pictures... are frame pictures like any other, stored as a
picture chosen in Select a Picture is, with the file's name (without its
extension) as their `label`.

## Uploaded files

Files picked with the page's file picker are kept in this browser (IndexedDB
database `petz-native.uploads.v1`,
[`browser-native-upload-storage.js`](../../../web/petz/browser-native-upload-storage.js)):

- `C:\Uploads\<name>`: the Editor's Load Bitmap (Browse's Add Files...),
  Postcards' Browse For Picture and File > Import From;
- `C:\Petz\Resource\Playscene Editor\<name>`: the .wav files added with the
  Editor's Add Sound Files... panel.

A PNG or JPEG XL file chosen in Postcards' Browse For Picture is kept as `<name>.bmp`: the BMP
the page made from it before the game read it (see
[Petz Photo](petz-photo.md#petz-photo-the-case-camera)), so the stored file is
the one the game used and a reload or a restored backup gives the same
picture without decoding the PNG or JPEG XL file again. A picture chosen for a picture frame
(Select a Picture, or the Picture Gallery's Add pictures...: BMP, PNG or JPEG XL) is stored as the game's normalized 24-bit BMP
in `petz-native.pictures.v1` (`C:\Petz\Pictures\<SHA-256>.bmp`; object store
`pictures`, one record per picture: its SHA-256, its bytes as a JPEG XL package and the
time it was chosen), so a PNG, a JPEG XL file and the same picture as a BMP give the same stored file, and
choosing another picture never changes a stored one. Stored pictures return to
`C:\Petz\Pictures` before the game starts and are in the player backup
([frame pictures in a backup](../../interface/backup-and-restore.md#frame-pictures-in-a-backup)). The stored BMP, a
bitmap in `C:\Uploads` and every photo are kept only as JPEG XL packages and rebuilt
for the game ([Pictures kept as JPEG XL](#pictures-kept-as-jpeg-xl)).

Select a Picture and Add pictures read the chosen file into JavaScript once. When the original is
a BMP, the upload uses that same buffer alongside the normalized image. This avoids a second
file-sized buffer and read for every successful import, up to the 16 MiB selection limit.
For PNG and JPEG XL inputs whose width is a multiple of four, the converter's 24-bit BMP already
has exactly the stored layout. Using it directly avoids a 16 MiB RGBA canvas readback and a
12,582,966-byte second BMP for a 2048 × 2048 picture. Imported BMPs and pictures requiring
extension of the final column continue through the browser decoder.

At startup the stored files return to their folder before the game starts,
so an Editor playscene that uses an uploaded bitmap finds it again when the
Editor reopens it, and an added sound is listed again in Add / Remove Sounds.
A file already in its folder (a shipped sound) is never replaced. Each record
holds the exact bytes, their SHA-256 and the file times; a write replaces or
removes a stored file only while it still holds the content this tab last saw
(as for photos). A file the game deletes from one of these folders
(DeleteFileA, or MoveFileA away) is removed from the store too, so it stays
deleted after a reload, as in the original. Uploaded files are in the player
backup (see [Backing up and restoring](../../interface/backup-and-restore.md#backing-up-and-restoring)).

Tests: `tests/petz/browser-native-upload-storage.test.mjs` (startup restore into
both folders with a shipped sound kept, commits replacing a file's own earlier
copy, removal after DeleteFileA, backup entry validation and the player
backup's uploads section, including an older backup without it) and
`tests/petz/check_browser_native_uploads.py --runtime main|worker`: kept files
return after Run with their exact bytes (the shipped Bird1.wav keeps its
own), a deleted upload stays gone after a reload, Back up carries `Uploads/…`
and `Playscene Editor/…`, and a fresh profile restores them before Run with
exact bytes and times.

## Pictures kept as JPEG XL

The pictures a player brings or makes are kept in this browser only as JPEG XL packages,
lossless pictures with a recipe that rebuilds the file's exact bytes
([JPEG XL pictures](../../formats/jpeg-xl-pictures.md#player-pictures)): no store holds a BMP, PNG or
GIF. The game, a download and a backup always get the file in its old form, rebuilt in
memory. The game's own pictures are kept so too: the loader's cache
(`petz-native-application-packets-v2`) holds the bundle's byte files that hold pictures only
as their JPEG XL forms, and a file rebuilt from one lives in the game's memory only
([shipped pictures](../../formats/jpeg-xl-pictures.md#shipped-pictures)). Four stores hold the player's
pictures:

| Store | Pictures | A record | Stored before this form |
| --- | --- | --- | --- |
| `petz-native.pictures.v1`, `pictures` | Frame and Wanted Poster pictures | `{id, time, jxl, sum, size, thumb}`; with a kept upload, `upload: {id, size, name, jxl, sum}`; the gallery's `label` and `fav` when given | `{id, bytes, time}`, the upload with its `bytes` |
| `petz-native.photos.v1`, `files` | Photos and postcards: BMP, PNG and GIF | `{ordinal, key, name, id, stat, jxl, sum, size, thumb}`; `room` when recorded; the gallery's `label` and `fav` when given | the same with `bytes` in place of `jxl`, `sum`, `size` |
| `petz-native.uploads.v1`, `files` | Pictures in `C:\Uploads` | `{ordinal, key, folder, name, id, stat, jxl, sum, size}` | the same with `bytes` |
| `petz-local-files.v1`, `files` and `bytes` | Case skins and palettes | the record with `packed: true`, the package as the Blob | the record, the BMP as the Blob |

`id` is the file's SHA-256 in every form, `size` its length, `jxl` the package, `sum` the
package's SHA-256, by which a start checks it without decoding, and `thumb` the picture's
thumbnail, a lossless JPEG XL picture of at most 160 pixels a side made with the package,
which [File > Picture Gallery](../../interface/picture-gallery.md) shows. Songs, pet files and
uploads that are not pictures are kept as they were.

- **When.** A picture is packed before it is written, in the codec worker
  (`browser-picture-keep-worker.js`): its old form is in memory only until its package is
  stored. A frame picture shows in its frame at once (the game has its BMP in memory) and its
  row is written once it is packed; a photo is written once it is packed (the page downloaded
  the file when the game saved it); a Local Files skin or palette is added once it is packed. A
  tab closed inside that window has not stored the picture: the frame then shows the game's own
  picture at the next start and forgets the file name, as for any missing picture file, and the
  photo's number is free again, its download still in the player's downloads. Closing the
  game waits for the pictures being packed ([the window, measured](../../formats/jpeg-xl-pictures.md#packing-before-writing-measured)).
- **Every picture.** A package replaces its file whatever its size. A picture over a
  megapixel is packed in bands of rows, so a phone packs every size. The game's own photos
  (BMP, and the PNG and GIF its photo writers make) and the pictures a frame reads always
  pack. A bitmap the packer cannot describe exactly (run-length coding, 2 bits, another
  header, over 16 MiB or 4096 pixels a side), or a PNG or GIF that the game's photo writers did
  not make, is not stored: an upload of one (chosen past the dialog's filter) stays in the game
  only until it closes, and a BMP file chosen for a frame is not kept beside its picture (a
  backup carries the picture as the game reads it); the console says so.
- **Existing browsers.** The databases keep their version. A record says which form it
  holds: one stored before this form (BMP, PNG or GIF bytes, one marked `plain`, a phone's
  picture over a megapixel) is read as before and packed in the background 20 seconds after
  a game start has mounted its store, one at a time, and a package stored without a thumbnail
  is given one. Each exchange is one transaction that first checks that the record still
  holds what was read, and the old bytes go only once their package has been rebuilt and
  compared with them byte for byte, so a page that closes, a codec that fails or a newer
  write leaves the picture as it was. One the packer cannot describe stays as it is, and the
  console names it.
- **Restore** packs every picture of a backup before it writes it (a backup holds the old
  forms, whichever build made it); a photo or upload the packer cannot describe is left out,
  and the console names it.
- **The game.** A packed picture is listed in its folder with its file's size and
  rebuilt when the game first opens it; frame pictures are rebuilt ahead in the worker
  while the game runs. The ported code never sees a package.
- **Leaving the browser.** A download, a backup and a crash report's saved-game attachment
  hold the file's own bytes, rebuilt in memory. A BMP file chosen for a frame, which the game reads in
  normalized form, is kept as well and leaves with the backup as the file he chose
  ([frame pictures in a backup](../../interface/backup-and-restore.md#frame-pictures-in-a-backup)); a PNG or JPEG XL file leaves as the game's
  BMP.
- **Damage.** A package whose SHA-256 is not its record's, or that does not unpack, is
  reported as a damaged picture of its store is (a start that stops with "Stored picture
  checksum mismatch.", Backup's "A stored frame picture is damaged.", a Local Files row
  that is left out and named).
- **Without the codec.** Where its worker cannot start, packing and unpacking run on the
  thread that asks for them, the event loop turning between bands. A browser without
  WebAssembly can store no picture, and does not start the game, whose own pictures need the
  decoder. Where the decoder cannot be loaded for the stores (a failed fetch), the game
  starts all the same: a picture it should store is not stored (a photo or an upload stops the
  game with an error, as a failed write does; a frame picture stays in its frame until the game
  closes, and the console says so), and a packed frame picture, upload, photo or skin is listed in its folder and
  opens as a missing file, reported on the console as a package that does not unpack is ("A
  stored picture could not be opened: ..."); nothing stored is changed. A frame whose picture
  opens as a missing file shows the game's default picture and keeps no file name from then on,
  as for any missing picture file ([frame pictures in a backup](../../interface/backup-and-restore.md#frame-pictures-in-a-backup)):
  the picture stays stored, and choosing the same file again for that frame finds it.
- **An older build.** A build from before this form reads only BMP records and stops at
  the first package; a browser that holds packages cannot go back to it.

Tests: `tests/petz/browser-picture-keep.test.mjs`, `tests/petz/check_browser_picture_keep.py` and
`tests/petz/check_browser_native_picture_selection.py --runtime main|worker`
([what they cover](../../testing/pictures-and-converted-formats.md#player-pictures-kept-as-jpeg-xl)).

## Sounds kept as sound packages

A PCM sound a player brings is kept as its sound package (`PZSF`: a FLAC stream and a recipe that rebuilds the
file's exact bytes, [converted formats](../../formats/converted-formats.md#player-sounds-and-mod-packs)) wherever that package is
smaller than the file. The game, a download and a backup get the `.wav` file, rebuilt in memory and checked against
its SHA-256. Sizes, content IDs, names, bounds and backups are those of the `.wav` file, so nothing a player sees
changes. State: written and covered by Node tests; not run in a browser.

- **One keeper.** `web/shared/browser-picture-keep.js` and its worker pack and unpack sounds as they do pictures,
  told by content: `pack` of a RIFF/WAVE file, `unpack` and `unpackNow` of a package that starts with `PZSF`. No
  picture codec is loaded for a sound. A package is answered only once it has been unpacked again and compared
  byte for byte, and only when it is smaller; otherwise `pack` answers a reason (`sound`: not PCM the packer takes,
  such as ADPCM; `larger`; `rebuild`) and the store keeps the file's bytes. For a sound that is no refusal.
- **Record conventions.**

| Store | A packed sound | A sound kept as its bytes |
| --- | --- | --- |
| Local Files, a song (`petz-local-files.v1`) | the `files` record has `packed: true`, `bytes` holds the package as a Blob; `id` and `size` are the WAV's | the WAV as a Blob; `plain: true` on the record once a package was tried and not kept |
| Uploads, the Editor's sound files (`petz-native.uploads.v1`) | `{jxl, sum, size}` in place of `bytes`: `jxl` is the package (the field's name is the pictures'; it holds a sound package here), `sum` the package's SHA-256, `size` the WAV's length | `bytes`, with `plain: true` once tried |
| Mod packs (`petz-mods.packs.v1`) | the file's entry in the version's `files` holds the package; the record's `packed` lists `[path, the package's SHA-256]` | the file's bytes; a version with a `packed` list was tried |

- **When.** Before the row is written (a song added in File > File Manager, a sound file added in the Editor, a
  restored backup, a staged mod pack). `plain` only saves trying again; a rename of a song drops it, and the song is
  tried once more.
- **Stored before.** A song, an upload or a mod version stored by an earlier build is read as before and packed in
  the background 20 seconds after a start, by the same runner as pictures (`createBrowserPictureConversion`; for mod
  versions the backend's `convert()`): the old bytes go only in a transaction that first checks the row is still the
  one that was read, after the package was rebuilt and compared.
- **The game.** In the worker runtime a packed song or Editor sound is listed with the WAV's size and rebuilt on the
  game's thread when the game first opens it; the start-up check of a song's header is answered from the recipe's
  `head`, without decoding. On the page a song is rebuilt at the start. A selected mod pack's files are rebuilt at
  the start ([Mods](mods.md#converted-forms-in-the-store)).
- **Damage.** A package that fails its record's checks, or does not unpack to the file its recipe names, is reported
  as the store reports a damaged file: a Local Files song is named among the files that failed and left out, a read
  and Backup refuse it (`stored`), an upload gives "Stored upload checksum mismatch.", a mod pack fails with
  `file-hash` naming the file. It is never returned as another file.
- **Not measured.** The time to add a long song, the pause of a packed song's first open in the worker runtime
  (estimated from Node figures at about 0.4 s for an 8 MB song), and the memory while packing. Restoring a backup
  now reads and packs each song where it copied a Blob before.

Tests: `tests/petz/browser-picture-keep.test.mjs`, `tests/petz/browser-local-files-lazy.test.mjs`,
`tests/petz/browser-mod-store.test.mjs` ([results](../../testing/pictures-and-converted-formats.md#player-sounds-and-mod-pack-files-in-converted-forms)).

## Containers kept as forms

A breed file (`.cat`, `.dog`) and a playscene made in the Editor (`.env`) hold bitmaps and WAV sounds inside them.
Where it is clearly smaller, such a file is kept as its form (`PZJF`: the file without those parts, each bitmap as a
JPEG XL package and each PCM sound as a sound package;
[converted formats](../../formats/converted-formats.md#containers-breed-files-and-playscenes-as-forms)). The game, a download and a
backup get the file itself, rebuilt in memory and admitted only by its length and SHA-256. Sizes, content IDs, names,
bounds and backups are the file's, so nothing a player sees changes. State: Local Files' breed files,
the playscene store and a mod pack's playscene passed their Node tests on the development PC
([results](../../testing/pictures-and-converted-formats.md#containers-kept-as-forms)); not run in a browser or on GitHub.

- **Only with a real gain.** A form is kept when it is at most seven eighths of the file and at least 4,096 bytes
  smaller. Otherwise the file stays as its bytes and is marked `plain`, so it is not tried again. Most breed files
  stay as they are (their sounds are ADPCM); a playscene with a full backdrop becomes a form.
- **Record conventions.**

| Store | A container kept as its form | One kept as its bytes |
| --- | --- | --- |
| Local Files, a breed file (`petz-local-files.v1`) | the `files` record has `packed: true`, `bytes` holds the form as a Blob; `id` and `size` are the file's | the file as a Blob; `plain: true` once a form was tried and not kept |
| Playscenes (`petz-native.playscenes.v1`) | `{jxl, sum, size}` in place of `bytes`: the form, its SHA-256 and the file's length | `bytes`, with `plain: true` once tried |
| Mod packs (`petz-mods.packs.v1`) | the file's entry in the version's `files` holds the form; `packed` lists `[path, the form's SHA-256]`; the size is the manifest row's | the file's bytes; `forms: 1` on the record says its containers were tried |

- **When.** A breed file added in File > File Manager, every container of a restored backup and of a staged mod pack
  are packed before the row is written. An Editor save is different: it is written as its bytes at once, as before,
  and exchanged for its form after the keeper's quiet time (20 seconds), in the background. A save never waits for
  the codec, and a tab closed in that time leaves the playscene stored as its bytes, to be exchanged after a later
  start.
- **Stored before.** A breed file, a playscene or a mod version stored by an earlier build is read as before and
  tried in the background after a start (`createBrowserContainerConversion`; for mod versions the backend's
  `convert()`). The exchange is one transaction that first checks the row is still the file that was read, and the
  form was rebuilt and compared with the file first.
- **A start.** Every stored breed file and playscene is read whole at a start (the breed loader needs each module,
  the game reads each playscene), so each form is rebuilt then: its sounds on the reading thread, its bitmaps in the
  codec worker. Estimated from the unpack speeds measured elsewhere, not measured at a start: about 35 to 55 ms for
  each megabyte of PCM sound and 0.21 to 0.28 s for each megabyte of bitmap, so about half a second for a playscene
  with a 1,024 × 768 24-bit backdrop. A file kept as its bytes costs nothing more than before.
- **Leaving the browser.** Backup, a Local Files download, the playscene backup and a crash report's saved-game
  attachment read through the stores and hold the files themselves; the attachment counts a playscene by its file's
  size against its budget.
- **Damage.** A form that is not one, that does not rebuild, or whose rebuilt bytes are not the file its record
  names is reported as its store reports a damaged file: a Local Files breed is refused by a read and Backup
  (`stored`) and left out of a start, a playscene gives "Stored playscene checksum mismatch.", a mod pack fails with
  `file-hash` naming the file. It is never returned as another file.

Tests: `tests/petz/browser-container-form.test.mjs`, `tests/petz/test_container_form_writer.py`.

## Voice Commands Engine

In the Petz desktop app, enabling Voice Commands prepares the selected Vosk or Moonshine engine. The installer includes a file catalog with pinned sources, sizes and SHA-256 digests. The desktop app downloads missing model files on first use and reuses verified files offline. File > File Manager shows both the native downloads and the browser engine cache in its storage total. Deleting the engine removes both copies.

The speech engine of [Voice Commands](menus.md#native-page-menus-go-to-and-options) is not one of the game's files and is not downloaded
with them. The first time a player turns Voice Commands on, the recognizer worker downloads the Vosk engine, its
model and the pronouncing dictionary (16 files, 75.8 MB; 38.5 MB on the wire with brotli) from the server's
`/voice/` folder ([what the server offers](../../setup/docker.md#voice-files)) and keeps them in the browser, in the Cache
Storage cache `petz-voice-engine-v1`
([`browser-voice-engine-store.js`](../../../web/shared/browser-voice-engine-store.js)).

- **Checked before kept.** `/api/voice-engine` lists each file with its size and SHA-256
  (`server/petz/voice_engine_files.py`, part of the server's code). A file is written to the cache only after its bytes
  matched both, marked with that SHA-256; a marked entry of that size is used later without hashing it again, as
  the game's own files are. A file that does not match is refused and not kept.
- **Loaded from the store.** The engine and the model are read from the cache, never from the network: the Vosk
  module's checked text is run in the recognizer worker and the model files are written into the engine's memory.
  A later session with Voice Commands on downloads nothing. Files finished before a failure stay, so the next try
  fetches only the rest.
- **When it cannot be kept.** No Cache Storage (some private windows), a full or refused store, a server that
  does not send a file, or a file that is not the listed one: Voice Commands is turned off again, the stored
  option too, and its panel says why. The game runs on.
- **Why Cache Storage.** It already holds the game's own files; a worker reads an entry straight into memory;
  one call removes the whole cache; and the player's own data stays alone in IndexedDB. The engine's cache is
  apart from the game files' cache, so the loader's clean-up of that one never touches it.
- **Deleting.** [File > File Manager](../../interface/local-files.md#file--file-manager) shows the engine with its size and deletes
  it; Options > Debug Options > Reset game with the scope that also deletes all pets removes it with the Voice
  Commands option. The browser can also evict it, as any site storage; it is then downloaded again.
- **Not in a backup.** File > Backup... never reads Cache Storage: the engine is downloaded again where a backup
  is restored.

The optional Moonshine engine keeps its three model files in a Cache Storage cache of its own loader; Local Files
does not list that one.

## Playscenes

A playscene made in the Playscene Editor is one data file,
`C:\Petz\Resource\Area\<name>.env`, beginning with the bytes `00 00 00 05` and
the text "Playscene Editor (c) 2002 Ubi Soft Inc.". The game's own playscenes have
the same ending but are Windows program modules; this section is not about them.
The file carries everything the playscene uses as embedded copies: the Go To menu
icon, the backdrop picture, every picture of an interaction's sprite or of a
path's flying sprite, and every sound file. Playing in it needs no other file, so
no part can be missing when the file goes to another browser (the Editor wants
more: see "The Editor's files" below). The file's name is the playscene's name in
Go To > Custom Scenes and the name its toys are kept under.

The player's playscenes are kept in IndexedDB `petz-native.playscenes.v1`
([`browser-native-playscene-storage.js`](../../../web/petz/browser-native-playscene-storage.js)).
Three things write there: the Editor's Save, File > Restore..., and
[File > File Manager...](../../interface/local-files.md#file--file-manager), whose Playscenes folder
shows these files as the player's. The running game owns the store while it runs,
so the window asks the game to add, rename, replace or delete
([`native-playscene-files.js`](../../../web/petz/native-playscene-files.js)):
the store is written first, then the game's folder, then the game registers or
retires the playscene's room and rebuilds Go To, as the Editor's own Save and
Delete do. A playscene added this way is in Go To at once. Backup carries every
stored playscene as `Playscenes/<name>.env`; the Local Files database and its
backup section never hold one.

### The playscene check

A playscene that comes from outside the running game (a file added in Local
Files, a playscene of a backup being restored) is read whole by a strict reader,
[`browser-playscene-file.js`](../../../web/petz/browser-playscene-file.js),
before anything is stored. The reader walks the layout the Editor's writer
(`1000cd50`) produces and its reader (`1000d910`) consumes. It reads only inside
the file's length, runs nothing, and refuses the file with a reason when one of
these rules does not hold. Each rule is something the game's own reader, or the
code that later uses the playscene, relies on without checking.

| Part of the file | Rule | Why |
| --- | --- | --- |
| Whole file | At most 32 MiB; begins with the magic bytes and the signature; ends exactly after the `done` marker | |
| Every text (author, description, name, file names) | A length that lies inside the file, at most 32,767 bytes (255 for a picture file name); no NUL or control character (a description may have line breaks). A picture's file name is a full path: a drive, no `.` or `..` part, none of `/ * ? " < > \|` | The game allocates and reads the stated length, up to 4 GiB or negative; the backdrop name goes into a 256-byte buffer; the Editor opens a picture by its recorded name |
| One-byte switches (saved, rollable, growable, hangable, gazeable, an outline's selected byte, frame direction, the "icon / backdrop / sprite follows" bytes) | 0 or 1 | |
| Footprint; hole | 0 to 4; 0 to 3 | They index the five footprint letters and the four hole kinds |
| Bounciness, travel speed, offscreen pause, frame rates, the four background sound rates | 0 to 100 | The pause indexes a table by value × rows ÷ 101 |
| Backdrop mode; travel direction; show mode | 0 to 8; 0 to 3; 0 to 2 | |
| Transparent colour | Below 256: −1 none, −2 the upper left pixel, a negative RGB value or a palette entry | Larger values are an undefined colour in the original |
| Number of objects of a kind (ledges, mouseholes, areas below and above the horizon, interactions, paths) | 0 to 256, each of them present in the file | The game builds a sprite of about 15 KB per counted object before it reads it |
| Number of sounds in a list; of carried sounds; of pictures of a sprite | 0 to 256; 0 to 256; 1 to 64 for an interaction's sprite and 0 to 64 for a path, with exactly one embedded picture per name | A sprite without pictures makes the game read the picture before the first |
| Points of an outline | At most 1,024, each coordinate from −32,768 to 32,767 | The game allocates 8 bytes per stated point |
| Horizon | At least 2 points, x from 0 to 1,024 and never decreasing | The game fills a 1,024-entry floor table by column from it; other x values write outside the table |
| Ledge, mousehole | The five points of a rectangle, the first repeated last | The Editor edits them in place by position |
| Area, interaction | At least 2 points, the first repeated last | |
| Path | At least 1 point, at least 2 when it has pictures | A sprite flies from one point to the next |
| Sprite rectangle | Left ≤ right, top ≤ bottom, coordinates in range | |
| Menu icon | Present exactly when an icon file is named. A packed bitmap with a 40-byte header, one plane, uncompressed, 8 or 24 bits, 1 to 32 pixels a side, at most 256 colours, every pixel row in the file, and for 8 bits no pixel naming a colour outside its table | Go To reads every custom scene's icon when it is built, at each start; the port draws 8 and 24 bits and stops on another depth |
| Backdrop and sprite pictures | The backdrop present exactly when named. A BMP file ("BM", a Windows header of 40 to 124 bytes, uncompressed) of 8, 16, 24 or 32 bits, at most 16 MiB and 32,767 pixels a side, with every pixel row inside the file where the game reads it (from offset 54, after the colour table for 8 bits) and, for 8 bits, all 256 colours a pixel can name | The game's picture loader uses fixed offsets, ignores the file's own pixel offset, and has no branch for 1 or 4 bits |
| Tiled backdrop (backdrop mode 1) | At most 16,384 tiles over the 1,024 × 768 scene: 8 × 8 pixels is enough, 4 × 4 is not | The game draws a tiled backdrop one tile at a time whenever the playscene is entered; measured in the port on the main thread, a 1 × 1 tile kept the page from answering for 12.4 s and an 8 × 8 tile for 0.3 s |
| Sound names | A `.wav` file name without folder parts or `\ / : * ? " < > \|`; every sound the playscene names (contact, interaction and background sounds) is one the file carries, under exactly `\resource\playscene editor\<name>`, each once | A name the file does not carry is opened as a path in the game's folders |
| Carried sounds | RIFF/WAVE, at most 16 MiB and 64 chunks, the RIFF size and every chunk inside the file, one format and one data chunk where the game's reader looks for them. PCM of 8 or 16 bits, mono or stereo, 8,000 to 48,000 Hz, whole sample frames, a block size and byte rate that agree with them; or mono 22,050 Hz 4-bit IMA or Microsoft ADPCM as the Editor's own sounds are, with a valid step index or predictor in every block. At most 64 MiB once unpacked | The game's reader follows chunk sizes, divides by the byte rate, and its ADPCM converter stops the game on a block it cannot read |

**Names.** A playscene's file name is at most 49 characters of printable ASCII
without a dot and without `\ / : * ? " < > |`: the game reads a room's name as at
most 49 characters, Go To lists a file up to its first dot, and the port compares
room names as ASCII. The name of one of the game's own scenes (as a file or as a
room, for example `Kitchen`) is refused: an Editor playscene cannot stand in for a
program module. These rules apply to a file that is added or renamed in Local
Files; the Editor's own Save keeps its original rules.
The Playpen's name is refused as a shipped room's is, by Local Files and by the
Editor's Save alike, in any letter case and with "Trn" after it: the Playpen is
a room of the port that has no file
([a playscene named Playpen](../world/playpen.md#a-playscene-named-playpen)).

**Where the check runs.** In the page when a file is added in Local Files, again
in the game before the store is written, and in Restore for every playscene of the
backup. It does not run on the Editor's own Save (the game's writer made the file)
or when stored playscenes return to their folder at a start (those passed the
check on the way in, or this browser's Editor wrote them; as before, only the
header is checked there).

**What a file that breaks a rule does without the check** (from the port's code;
not reproduced by a test, because such files are now refused before they are
stored). A file that ends early, or whose counts do not match its contents, gives
the Editor's "damaged file" error (9) when the playscene is entered. A length or
count far beyond the file, a horizon outside the floor table, a picture of 1 or 4
bits, rows that lie outside a picture, an ADPCM block the converter cannot read or
a sound name with folder parts stops the game with an error. An icon of 16 or 32
bits stops the game whenever Go To is built, which is at every start. Measured, not
inferred: a one-pixel tiled backdrop freezes the page for twelve seconds at each
entry.

**Playscenes the Editor writes.** Playscenes saved by the port's Editor pass the
check: an empty one, one with every kind of object, ones with a backdrop, a menu
icon, sprite pictures, flying sprites, and PCM and ADPCM sounds
([tests](../testing/playscene-editor.md#playscenes-in-local-files)). No playscene saved by the
original game's Editor was available; the layout is the same code. The Editor can
write files that the check refuses, each of which the game itself does not handle
well: a playscene saved while one of its sound files was missing (the
original writes an empty marker and can no longer read the file); a playscene
whose menu icon has 16 or 32 bits (the saved icon keeps the depth of the picture
chosen for it, or of the backdrop with Copy From Background); and a playscene with a
sound added from a WAV file in a form the game's converter does not know (float,
24-bit, MP3 in a WAV, another ADPCM profile) or outside the rates and depths
above; a tiled backdrop of a few pixels; and a playscene beyond one of the size
bounds of the table (more than 256 objects of a kind or 1,024 points in an
outline, a description over 32,767 characters, a file over 32 MiB). Such a
playscene cannot be added in another browser, and Restore leaves it out of a
backup that holds one, by name, and restores the rest
([above](../../interface/backup-and-restore.md#backing-up-and-restoring)).

**In use.** A stored playscene is not renamed, replaced or deleted through Local
Files while the player is in it or travelling to it, while it is the playscene
open in the Editor and the player is in the Editor, or while toys are in it
(sprites its room hosts that the game would save with the room). The toys of a
room are kept under the room's name in the game's options, so a rename would
strand them and a deletion would destroy them; the player takes them out first.
The window gives the reason. The Editor's own File > Delete... is unchanged
([below](#deleting-a-custom-playscene)). A toy reaches a custom playscene from the Case, with a pet, or by
[sending a Vase](rehoming-and-sharing.md#sending-a-vase-of-flowers-to-another-room), and is played with there as in the
game's own scenes ([playing in a custom playscene](../world/playscene-editor.md#playing-in-a-custom-playscene)).

**The Editor's files.** Entering a playscene from Go To uses only the embedded
copies. The Editor does not: when it opens a playscene it looks for each picture
under the file name the playscene recorded (`C:\Uploads\<name>` in the port) and
for each sound in `Resource\Playscene Editor`, as the original does. So a
playscene added in Local Files also gives the Editor its files: each embedded
picture recorded as `C:\Uploads\<name>` and each embedded sound is put into that
folder when no file of that name is there, and is kept from then on as an
[uploaded file](#uploaded-files); the menu icon, which is embedded as a small
bitmap without its file header, is written as a BMP file. The window says so
("Its pictures and sounds were also put where the Playscene Editor looks for
them."). A file that is already there is never replaced, even when its content
differs; the Editor then shows the local file, as the original does when a file
changed after a save. Renaming or deleting the playscene leaves these files.
Restore needs none of this: a backup carries the uploaded files in its own
section.

Pictures recorded under another path (a playscene made with the original game
names them anywhere on its disk) are not placed. When such a playscene, or any
playscene whose picture file is missing, is chosen in the Editor, the game shows the
original's "Error loading BMP" message for each missing file and the Editor opens the
playscene without those pictures; the stored file is not changed unless the player then
saves it, and playing it is not affected ([opening a playscene](../world/playscene-editor.md#editor-opening-a-playscene-leaving-and-re-entering)). A recorded picture name must be a full path
of the game's kind (a drive, no `.` or `..` part), because the Editor opens the
file by it.

Tests: `tests/petz/browser-playscene-file.test.mjs`, `tests/petz/native-playscene-files.test.mjs`
and `tests/petz/check_browser_local_files_playscenes.py --runtime main|worker`
([what they cover](../testing/playscene-editor.md#playscenes-in-local-files)).

## Updating a custom playscene

Editor **File > Save Now** writes the selected playscene in the original `.env`
format and replaces its registered custom room. Repeated saves retire the old
room and its borrowed references before loading the replacement. Other saved
playscenes remain intact. MAIN and WORKER checks cover two successive updates,
a clean restart and a page refresh; see [overwrite verification](../testing/playscene-editor.md#editor-overwriting-a-saved-playscene).
The save deletes the old room, whose destructor empties the place of the game
window; the port keeps the place, so the next Go To finds it
([bug fix](../world/bugs/original/saving-over-a-playscene-empties-the-window-place.md)).

## Deleting a custom playscene

In the Editor, **File > Delete...** confirms removal of the selected owned
custom playscene. No is selected by default; Escape cancels. The persisted
ENV is deleted with an expected-content check before its runtime file and
registered custom Area are removed. A storage failure is shown without
removing the native scene. Successful deletion clears only that scene's saved
Host data and resets and checkpoints the Editor as an unnamed new draft.
Shipped scenes, other custom scenes and separately uploaded backgrounds or
sounds remain intact. There is no undo or synchronization of another tab's
already-running native scene.

The deleted room's destructor ends in `~DownloadArea`, which writes the window's
place (`s_AreaLoc`, `66a0c8`) to the options and empties it, as when the game
closes. The game goes on after a deletion, and the next room places the window
from that value, so the port keeps it across the deletion
(`retireNativeEditorSavedArea`).

The MAIN and WORKER browser checks verify cancellation, deletion after visiting
the custom scene, exact survivor bytes, clean restart, actual refresh and clean
Close. See
[Editor deletion verification](../testing/playscene-editor.md#editor-file-menu-and-custom-scene-deletion).

## Players' breed files
The game can hold breed files (`.cat`, `.dog`) that players made from a Petz 5
breed by changing its resources ("hexed" breeds), and the palette files (`.bmp`)
such a breed may name. The player adds them in
[File > File Manager](../../interface/local-files.md#file--file-manager), folders Breeds: Catz, Breeds:
Dogz and Palettes; the modules below do the checking and the loading.

**What a breed file is to the port.** In the original a breed file is a program
module. A hexed breed keeps the program of the breed it was made from and changes
resources only: the LNZ texts that describe the body, pictures, sounds, the
behaviour script, the name strings and the breed ID. The port never runs the
file's program. It reads the file as data
([`custom-breed-file.js`](../../../web/petz/custom-breed-file.js)),
finds the shipped breed whose program the file carries (its *parent*), binds that
breed's reconstructed code to the new module, and loads the file's own resources.
The three program sections of each of the 32 shipped breeds (`.text`, `.rdata`,
`.data`: address, size and a SHA-256 each) are pinned in
[`native-breed-code-evidence.js`](../../../web/petz/native-breed-code-evidence.js);
no two shipped breeds share a program, so the parent is never a guess.

A file is its parent's child when those three sections are equal to the parent's,
except for two kinds of bytes the game never reads: the name strings a renaming
tool rewrites in place (the export name, the sprite class name and its run-time
type names; they must stay printable text of the same length) and the debug
directory (file offsets that a resource rebuild rewrites). The headers, the
resource section, the relocation section and any bytes after the last section are
data and may differ. Any other changed program byte refuses the file.

**Petz 4 breed files.** Most community breeds are made from Petz 4 breeds, whose
program is another build. The same table holds the program sections of the 22
Petz 4 breed modules (read from a Petz 4 installation; none equals a Petz 5
program). A file that carries one of them is the child of the Petz 5 breed of
the same file name: the port has no Petz 4 breed code, so such a breed behaves
as the Petz 5 breed does, with its own looks, sounds and names (`petz4` in its
description). That is what a player gets by moving a Petz 4 breed's resources
into the Petz 5 breed file. The Petz 4 files carry every resource the Petz 5
programs name; the event text of a Petz 4 file holds a sentence where Petz 5
holds a string number, so its Adoption Center line is not the breed's own.
A real community breed checked this way (a Petz 4 Persian with one changed LNZ,
859,205 bytes) has a program equal to the Petz 4 Persian's byte for byte, five
differing bytes in the debug directory and one changed resource.

**The reader.** A strict PE32 reader: every offset and size is checked against the
file's length, sections may not overlap, the resource directory is followed to
exactly three levels within its declared size, and at most 4,096 entries are
read. The resources the game uses must have printable names, a numeric language
and 1 byte to 4 MiB each; none may appear twice. The file is at most 4 MiB.

**What is accepted and what is refused.**

| Rule | Refusal |
| --- | --- |
| The name is plain ASCII and ends in `.cat` or `.dog`, as the parent's does | `file-name`, `species` |
| The program is a Petz 5 or Petz 4 breed's (above) | `code`: changed program code, Petz 3 breed files |
| The parent is not Pig or Bunny (their modules carry port extras bound to the shipped file) | `parent-special` |
| The file is not the game's own, unchanged | `unchanged` |
| The resources the parent's program names by fixed paths are all there (its LNZ, script and sound and event lists, string block 63, `RCDATA 1003`) | `resource-missing` |
| String 1001, the breed's name, equals the file's name: the original lists a breed file only under its own name (`463880`) | `name-mismatch` |
| `RCDATA 1003` holds one breed record; the breed ID is 1 to 32,767; the record is a listed, ordinary breed | `identity`, `id-range` |
| The ID is not a shipped breed's, unless the file is named like that breed (then it must be that breed's ID) | `id-taken`, `replace-id` |
| No other added breed has the same ID or listed name | `id-clash`, `name-clash` |
| Each LNZ is plain ASCII text with at most one default and one baby definition, all of which exist in the file or the game; one definition is an adult's | `lnz`, `lnz-missing` |
| Each picture is an uncompressed 8-bit bitmap | `picture` |
| The breed's resources and the shared ones together are at most 768 rows and 16 MiB (the largest shipped breed has 682 rows) | `too-many`, `too-large` |

`inspectCustomBreedFile(fileName, bytes)` applies all of this without a game or a
server and answers a description (species, folder, parent, whether it is a Petz 4
file, breed name, default pet name, listed name, ID, the shipped breed it replaces,
the palette it names) or a
`CustomBreedError` with one of the codes above; the sentences are the
`customBreeds.refused.*` strings.

**The startup packet.** A shipped breed reaches the game as a packet the server
cut from three files: the breed file, the species' `Catz|Dogz 5 Rez.dll` and
`Petz 5 Rez.dll`. For a player's file, `buildBreedStartupPacket` builds the same
packet in the browser: the file's own rows are cut from its bytes, and the rows of
the two shared files come from the shipped breeds' packets the game already holds.
Nothing is converted; the packet loader verifies every row against the file as it
does for a shipped breed. For all 32 shipped breed files the browser-built packet
equals the server's.

**Kept in this browser.** Breed and palette files are files of the Local Files store
([Local files](../../interface/local-files.md#how-local-files-are-stored): IndexedDB `petz-local-files.v1`, folders `catz`,
`dogz` and `palettes`, with its limits, content IDs, rename, delete, download and
backup section `Local Files/Catz|Dogz|palettes/<name>`). The store checks such a
file with the breed loader's own inspection (`inspectCustomBreedFile`,
`readPetPaletteFile`), whose two modules are fetched the first time a breed or
palette file is added, stored, read or restored and never otherwise; its refusal is
passed on as `breed:<its code>` with its sentence (`customBreeds.refused.*`). The
window takes a file whose only fault is its name under the breed's own name; the
store and a rename accept only that name. Two added breeds with the same breed
number or listed name are refused at the window (`customBreedClash`) and, should
they reach a start together, by the loader, which names the one left out. A restore
verifies the ZIP checksum, content ID and signed file times of each breed and
palette before checking whether the game can use it. Failed archive checks refuse
the whole backup. Incompatible breed and palette files that pass the archive checks
are skipped and listed by name in the restore notice. A damaged song or skin
also refuses the whole backup. One settings key, `petz-custom-breeds.active`,
holds the number of breed and palette
files and is kept in step by the window and by a restore; it is not a player
setting, so its name is outside the prefixes Backup, Restore and the resets carry.

Before Local Files kept them, the files were in a store of their own (IndexedDB
`petz-custom-breeds.v1`, `browser-custom-breed-store.js`). Nothing writes there any
more. A browser that has that database has its files checked and moved into the
Local Files store once, at the first start with the key set
(`migrateBrowserCustomBreedFiles`; a name the Local Files store already has is
kept), and the database is deleted; `petz-local-files.breeds-moved` records that it
was done.

**At a start.** Without that key a start loads none of these modules. With it the
starting game, on the page or in its worker, reads the breed and palette files of
the Local Files store (`loadBrowserLocalBreedFiles`; a palette that is switched off
is left out) and hands them to
[`native-custom-breeds.js`](../../../web/petz/native-custom-breeds.js),
which checks each again, builds its packet, admits it as its parent's child and
loads it beside the shipped breeds. The Local Files runtime does not mount these
files: it lists them as held by this game and keeps a breed the player added out of
the game's own files of its folder. A breed's check box switches off only the
offer ([Content switched off](../../interface/local-files.md#how-local-files-are-stored)), so a breed file is always handed
over and a pet of that breed is never without it. The file is then put in
`\Resource\Catz` or `\Resource\Dogz`, where the original's own catalog scan
(`4bbb70`), its sort and the Pick A Pet menu find it like any other breed: it is
offered for adoption, adopted through the original dialogs and saved under its
name and file path. A file that fails is left out and named
(`localFiles.snapshot().breeds.failed`); the game starts whatever happens.

**A file named like one of the game's breeds**, with that breed's ID, takes the
shipped breed's place for that game. The game's file comes from the server again
at every start, so removing the player's file brings the game's breed back.

**A pet whose breed file is gone.** The game starts; the pet stays in the Case's
pet list and its file is kept. As in the original (`4e37b0`), it is not put in the
Case at the start, and choosing it shows the original's own message naming the
breed file that is missing (`4e3c8d`, error 46 or 45 through `ErrorMessage`
`401430`). Adding the breed file again brings the pet back at the next start.

**Breed palettes.** The original draws every pet with the game's one palette.
[PetzA](../../research/references.md#petza) lets a Petz 4 pet use another ("Enable palette
swaps"): a section `[Palette]` with a name on the next line in the pet's LNZ, and
a bitmap of that name in `Resource\palettes`
([`paletteswapunit.pas`](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/paletteswapunit.pas),
[`petzaunit.pas`](https://github.com/mnemoli/PetzA/blob/a8ff750cf4af7b5021542a729599ee7d23ae1824/source/petzaunit.pas)
`myloadlnz`); breeds that use it are distributed with their palette bitmap. The
port checks the pet's saved adult LNZ first, then the breed's adult definition.
In Options > Hex Options, choose a Default Palette for pets that name neither.
Under File Manager > Petz, click a pet to override its palette and
other appearance settings. A specific choice there takes priority over
both declarations. Choosing Game Palette uses the original game colours.
Inheriting restores the saved pet, breed and default lookup order. These
preferences stay in the browser and leave exported pet files untouched.
Uncheck Enable Palette Swaps to ignore both names and the default. Unlock
Palette independently uses an enabled `petz.bmp` for the base pet colours
([`native-pet-palettes.js`](../../../web/petz/native-pet-palettes.js)).

| | PetzA (Petz 4 only, from its source) | The port |
| --- | --- | --- |
| Name | the line after `[Palette]`, looked up exactly among the palette files' names without their ending | the same |
| File | any bitmap; only its 256 palette entries are used | an uncompressed 8-bit Windows bitmap with a 40-byte header and all 256 colours (the form of the game's own `\Art\palette.bmp`); only the colour table is read |
| Unknown name, missing file | the game's palette | base pet colours. `paletteFound` reports whether the breed's named file is present |
| Several pets | each its own palette at once (a palette number per pixel on a second surface) | each its own, beside shipped pets, in one frame |
| Sprites a pet carries or wears | the game's palette | the game's palette (unit test; not watched in the game) |
| Where the name lives | each pet's own LNZ; written into an adopted pet's LNZ | saved adult LNZ or breed file. Adoption does not add a new section |
| Switch | "Enable palette swaps" | Enable Palette Swaps in Hex Options. The file must also be checked under Local Files > Palettes at startup |
| "Unlock palette", `petz.bmp` as the game's palette, "Default palette" | yes | Hex Options. All 256 colours are available. Unlock Palette applies to pets only |

The port can do this without a second surface because the original's drawing
surfaces are 24-bit: one function draws a pet (`XBallz` draw, `459140`) and every
ball, line, whisker, texture and fur span looks its palette index up in the table
at `global662cd8` as it writes a pixel. For the time one such pet is drawn that
table is the pet's, and the game's table is back before anything else is drawn.
The in-between frames of the 40 and 60 FPS settings go through the same function.
With no palette in use nothing of this is loaded. PetzA's palette swaps exist for
Petz 4 only, so in a Petz 5 game the behaviour above is the port's, checked in the
port.

**Not supported.** Breeds with changed program code; Petz 3 breed files; breeds
made from Pig or Bunny; texture bitmaps and LNZ files kept loose beside the breed
file; LNZ text with bytes outside ASCII; a texture of the shared Rez files that no
shipped breed uses; PetzA's `[No Texture Rotate]` quadrant selection. File Manager > Petz lets you enable
textured irises and transparency for palette index 253 for individual pets. Breeding with a pet of an added breed has not been
exercised.

Tests: `tests/petz/custom-breed-file.test.mjs`, `tests/petz/native-pet-palettes.test.mjs`,
`tests/petz/test_native_breed_code_evidence.py` and
`tests/petz/check_browser_custom_breeds.py --runtime main|worker`
([what they cover](../testing/adoption-and-pet-files.md#players-breed-files)).

## Managing stored files

File > File Manager lists individual pets and lets players download or delete them. Stored photos and frame pictures are listed,
viewed, downloaded and deleted in
[File > Picture Gallery...](../../interface/picture-gallery.md). Stored playscenes are listed, downloaded,
renamed and deleted in [File > File Manager...](../../interface/local-files.md#file--file-manager), and
can be deleted in the Editor as described above. The backup includes the stored photos
and frame pictures, uploaded files, local files (the player's breed and palette files
among them), game settings, room contents and Case toys. **Debug > Reset game** does not clear playscenes. See
[issue #46](https://github.com/PetzReframed/Reframed/issues/46) for browser storage usage and recovery.

## Verification

- `tests/petz/check_browser_player_backup.py` retains real IndexedDB validation of
  pets, playscenes and photos and delegates its page checks, including the
  Editor save/reopen flow, to `tests/petz/check_browser_file_transfer_menu.py`. The
  focused MAIN/WORKER File-menu runs use the pet/photo path and exercise
  download, invalid archive handling, native Close, reload and duplicate restore.
  `tests/petz/check_browser_native_photo.py` covers saved photo/postcard restoration.

- `tests/petz/check_browser_native_pet_storage.py` checks exact stored bytes,
  versioned commits, conflicting and failed writes, reopening and two
  concurrent owners against real IndexedDB.
- The library and ZIP backup suites (`tests/petz/browser-file-library.test.js`,
  `tests/petz/browser-file-backup.test.js`) run in the browser script suite at
  `/tests/scripts`.
- The page checks cover import through the menu item, Save pets and reloading
  a saved pet in a fresh page (see [Testing](../../testing/README.md)).

## Bugs

- [A replacement could be deleted instead of the archived file](bugs/port/recycle-bin-file-replacement.md) (port)

- [Pig and bunny exports for the original games](bugs/port/pig-bunny-exports.md) (port)
- [Go To after deleting a playscene stopped the game](bugs/port/go-to-after-deleting-a-playscene-stopped-the-game.md) (port): The window place that the deleted room empties was not kept.
