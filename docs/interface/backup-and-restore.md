# Backup and restore

[Documentation](../README.md) | [Interface](README.md)

The player backup: what it contains, how restore applies it, and the reminder window.

## Backing up and restoring

With Mods enabled, a player backup also carries the selected pack versions and their hashes in `Mods/lock.json` when a saved selection exists. Restore can enable matching packs already installed in this browser. If a version is missing and local imports are enabled, select its ID and supply the original `.petzmod` through Restore. The player can also restore files only or cancel. Supplied packages stay installed and disabled until the restored selection is applied. Crash ZIPs exclude this member. [Mod selection and restore](../petz/interface/mods.md#backing-up-the-selected-mod-versions)

**File > Backup...** (the noun is one word, the
verb in a sentence stays "back up") opens the Backup window, whose one bottom
button is **Download**, an ordinary classic push button.

**The backup is made when Download is pressed.** Opening the
window makes nothing, and neither does changing the game it is made for: the
status line is empty and Download can be pressed. Until that date the window
made the backup as it opened ("Preparing backup…") and again at every change of
the choice, and Download was a link drawn as a button, without an address until
the file was ready.

- **The press.** Download and the choice are disabled, the line says "Preparing
  backup…", the backup is made, and the page then starts its download itself
  (`startBrowserBackupDownload` of `web/shared/browser-back-up-now.js`: a link the
  page makes and presses, the way the download icon starts its file). The line
  then says "The download has started. Keep the file outside this browser."
- **A browser lets a page start a download only shortly after a press** (its user
  activation: about five seconds in Chromium and Firefox; the page asks
  `navigator.userActivation.isActive`). When making the backup took longer, the
  page does not try: the made file is kept, the line says "Your backup is ready.
  Press Download to keep a copy outside this browser.", and that second press
  downloads the kept file in the press itself, without making it again and
  without asking the browser first. So no case loses the file. A browser that
  does not report its activation (before Chromium 72, Firefox 120, Safari 16.4)
  is taken to allow the download, as the download icon takes it.
- **Afterwards** each press makes a new backup. With nothing to back up, or after
  a failure, the line says why and Download can be pressed again.
- **A backup the download icon made** but could not start is offered the same
  way: the window opens saying it is ready, and the first press downloads it.

Established by the Node tests of the window and by reading the code; no browser
or phone was used by the writer. On a phone the same code runs; whether a phone
browser reports its activation as desktop browsers do was not measured.

**Moved and placed like the other windows.** Backup, Restore and
Restore's mod pack box are moved by their captions inside the game area and open
in its middle, not the browser window's
([port windows](page-and-windows.md#port-windows-one-look-and-one-behaviour)).
Backup and Restore have the port windows' size grip ([resizing a
window](page-and-windows.md#resizing-a-window-by-its-grip)); their row of
buttons stays at the bottom edge. The mod pack box, a question, keeps its size.

The window stays open after a download; its caption's close box (named
"Close") and Escape close it. Restore's window is otherwise unchanged (**Restore
and reload**, **Close**). The download is
`petz-player-backup-<timestamp>.zip`
with every stored pet, including runaway and quarantined ones, every
playscene saved in the Editor and every stored photo and postcard, as exact
bytes. It also holds the game settings, room contents and Case toys (including
toys unlocked with Cheat Options) that this browser keeps in `localStorage`,
and every picture the player put into a picture frame
([frame pictures in a backup](#frame-pictures-in-a-backup)).
During play, pets are included
as last saved, so use **Save Petz** (the save icon) first; room contents and the Case
are included as of the last room checkpoint, at most about a second old.
Nothing is uploaded. Keep the file
outside the browser: browser storage can be cleared, evicted or unavailable.

The download icon at the right end of the menu bar, left of the save icon, makes
this same backup in one press and downloads it at once
([download and save icons](../petz/interface/menus.md#download-and-save-icons)).
Oddballz's menu bar has the same icon, which makes its own File > Back Up... backup, and no save icon
([the Oddballz menu bar](../oddballz/page-and-storage.md#the-chooser-and-the-oddballz-page)).
Babyz Reframed makes a backup of its own in the same container through **File > Back Up** and **File > Restore**
(or the Back Up and Restore buttons on single-room pages), and each game identifies and refuses the others' backups
([Babyz browser storage, Back Up and Restore](../babyz/storage.md)).

**The game a download is made for.** Under its description the Backup window has a
drop-down, **Make files for:**, kept in each browser: *Reframed*, *Petz 5* or
*Petz 4* in Petz 5, *Reframed* or *Original* in Oddballz, one drop-down of both
games ([`browser-game-files.js`](../../web/shared/browser-game-files.js)).
Reframed, the default, is the backup this page describes, the one download Restore
reads. The others make a set of files for an original game, laid out as its folders
and in its forms, with no `backup.json`, and list under the status line what they
left out and why: [the choice in Petz 5 and its files](../petz/interface/file-storage.md#make-files-for-the-game-a-download-is-made-for),
[the files for the original Oddballz](../oddballz/page-and-storage.md#files-for-the-original-oddballz).
The download icon and the backup reminder always make the Reframed backup,
whatever the window was last set to.

### The backup reminder

The reminder is a window with a choice of when to show it again, a box to stop
it, a Download button and a title-bar X. No browser run of it is recorded here.
Both games show it; the code is one module,
`web/shared/browser-backup-reminder.js`. It replaces a dark-blue notice that
Petz 5 showed over the game about once an hour, which sent the player to the
File menu; that notice, its colours and its clock are removed. Oddballz had no
reminder.

- **The window** is titled **Backup reminder**: one sentence, **Remind me again
  in:** with a drop-down (15 minutes, 30 minutes, 1 hour, 2, 3, 4, 5, 6 hours),
  the box **Don't show this again**, a status line and **Download**. It closes
  by the X of its caption, or by Escape while it has the keyboard; it has no
  Close or OK button. It is not modal: the game runs on and a press beside the
  window is the game's. How it is placed and moved:
  [The backup reminder window](#the-backup-reminder-window).
- **Download** is the Backup window's Download, through the same code
  (`browserBackupDownloadFlow` of `web/shared/browser-player-transfer-panel.js`,
  factored out of that window) and with the same sentences: the press makes the
  backup, Download is disabled and the line says "Preparing backup…" meanwhile,
  and the page starts the download. A started download closes the window. When
  making the backup outlasted the press's user activation the file is kept, the
  line says to press Download and the window stays; that press downloads the
  kept file. A failure, or nothing to back up, leaves its reason in the line and
  Download enabled. In both games it is always the Reframed backup, whatever game
  the Backup window was last set to.
- **The time** is an hour unless the player chose another. The choice is written
  the moment it is made and is the one chosen in the window next time.
- **Don't show this again** is applied when the player closes the window (X,
  Escape, or a started download): the game's own **Backup reminders** setting goes
  off. That setting turns the reminders on again: General Options > Backups >
  Backup reminders, in both games.
- **The countdown carries on while the game is closed**. It is not a timer of the page: each game keeps a
  time stamp of when the countdown last started (the time of day, as `Date.now`
  gives it), and a reminder is due when the chosen time has passed since that
  stamp. Time with the game closed counts. The stamp is written:
  - when the player closes the window (X, Escape, or a started download);
  - when a backup is made another way (the Backup window, the download icon; not
    the files for another game, Petz 5's *Petz 5* and *Petz 4* and Oddballz's
    *Original*, which are no backup);
  - when the reminders are turned on again;
  - at the first start ever, where there is no stamp yet, so that a new player
    is not met by a reminder.
  Starting the game writes none and starts nothing anew. Choosing another time
  in the drop-down does not move it either: the new time is measured from the
  same stamp. A stamp that cannot be right (not a number, or later than now: the
  computer's clock was set back) counts as now and is rewritten. Where the
  browser keeps nothing, the countdown lasts for the visit, as it did before.
- **Due at the start.** A reminder that came due while the game was closed does
  not open with the game. It opens once the game has played for a minute
  (`BACKUP_REMINDER_SETTLE_MS`, 60 seconds; chosen by the writer), at the page's
  next look, which is every five seconds. A game closed while a reminder was
  open and unanswered finds it due again at the next start.
- **Waiting.** A reminder that is due waits, and opens when it can, while the
  page is hidden, a save or a transfer is under way, a deployment disables Backup
  or hides the Backup reminders box, or a modal window of the page is open and
  shown (a modal dialog, an options panel, or the Backup or Restore window).
  There is never a second reminder.

| Game | Setting (on by default) | Time until the next one | Stamp of the countdown | Asked |
| --- | --- | --- | --- | --- |
| Petz 5 | `petz-port.backup-reminders` (`createBrowserBackupReminderSetting`) | `petz-port.backup-reminder-interval` (minutes: 15, 30, 60, 120, 180, 240, 300 or 360) | `petz-backup-reminder.started` (milliseconds) | every five seconds while the game plays (`sampleWhilePlaying`) |
| Oddballz | preference `backup-reminders` (`oddballz.backup-reminders`, `createOddballzBackupRemindersSetting`) | preference `backup-reminder-interval` | `oddballz.backup-reminder-started` | every five seconds while a playpen is up (`web/oddballz/backup-page.js`) |

**What a backup carries.** The setting and the chosen time are settings: they
are in the game's backup (taken by prefix) and are restored with it. The stamp is
this browser's own and is in no backup, and a restore neither writes nor removes
it: a backup restored in another browser brings no countdown with it, and two
backups made one after the other still have the same settings member. Petz 5's
stamp has a name outside the backup's prefixes for that (`petz-backup-reminder.`,
like the `petz-local-files.` marks of this browser); Oddballz's is under the
game's prefix, as every Oddballz name must be, and `oddballzSettingsKey` leaves
that one key out. Petz 5's reset (Debug Options, either scope) removes all three
keys, so the reminders are on again and the first comes an hour after the next
start; Oddballz's reset removes every key of its prefix.

**Petz 5 in the worker runtime.** General Options is drawn by the game in the
worker, which holds its own copy of the Backup reminders setting; until this
change only the worker told the page. The page now tells the worker too
(`setBackupReminders`, sent by `browser-native-application-host.js` when the
setting changes on the page and not when the change came from the worker), so
the box is unticked after "Don't show this again".

**Debug Options > Show backup reminder now** (Petz 5) opens the reminder at
once, whatever the clock and the setting say; Debug Options closes first,
because the reminder lies under an open panel. Oddballz has no debug window and
nothing there opens the reminder on demand.

Limits: the countdown follows the computer's clock, so a clock set forward makes
a reminder due early; two tabs of the game each read the stamp once and then
keep their own; the length cannot be changed outside the window; the first
version (a timer of the page) was run in a browser; no run of the kept
stamp is recorded; nothing was looked at on a phone. Tests:
[The backup reminder](../testing/backup-and-restore.md#the-backup-reminder).

Backup filenames use the ISO 8601 basic UTC timestamp format
`YYYYMMDDTHHmmss.sssZ`, for example
`petz-player-backup-20261107T143025.123Z.zip`. The file-library export uses
the same format with the `petz-file-library-` prefix. This includes milliseconds
and avoids characters that Windows filenames cannot contain.

Each item is an ordinary file in the ZIP, so you can open it with any unzip
tool and copy a pet straight into a Petz 5 `Adopted Petz` folder:

| In the ZIP | What it is |
| --- | --- |
| `Pets/<name>.pet` | A pet in Adopted Petz, under its stored file name |
| `Pets/<folder>/<name>.pet` | A pet in RunAway Petz, Returned Petz, Invalid Petz II Petz or Petz Missing Breedz |
| `Playscenes/<name>.env` | A playscene saved in the Editor |
| `Photos/<name>.jxl`, `.bmp`, `.gif` or `.png` | A photo or postcard in PetzPix: JPEG XL for new captures, older files unchanged |
| `Uploads/<name>` | A file picked into `C:\Uploads` (backup.json path `Uploads\<name>`) |
| `Playscene Editor/<name>` | A sound added to the Editor's Resource\Playscene Editor folder (path `Resource\Playscene Editor\<name>`) |
| `Local Files/Skinz/<name>.bmp` | A Case skin added with File > File Manager... (path `Skinz\<name>.bmp`) |
| `Local Files/Songz/<name>.wav` | A song added with File > File Manager..., as its stored cleaned WAV (path `Resource\Songz\<name>.wav`) |
| `Frame Pictures/<SHA-256>.bmp` | A picture chosen in Select a Picture for a picture frame or the Wanted Poster, as the BMP the game reads (path `Pictures\<SHA-256>.bmp`) |
| `Frame Pictures/Uploads/<SHA-256>.bmp` | The BMP file the player chose for that picture, byte for byte, when it was not already the game's BMP (listed in the section's `uploads`) |
| `Settings/storage.json` | Game settings, room contents and Case toys: this browser's game `localStorage` keys as `[key, value]` pairs in key order |
| `backup.json` | The list Restore uses: each file's folder, size, SHA-256 and file times, and the settings member's SHA-256, size and key count |

`Settings/storage.json` is
`{"format":"petz-browser-settings","version":1,"entries":[[key,value],…]}`.
It holds only the game's own keys (prefixes `petz-native.application.v1:`,
`petz-native.application.v1-files:` and `petz-port.`); other keys of the same
origin are neither read nor written. A browser with no such keys produces a
backup without the member.

**File > Restore...** opens a ZIP picker and **Restore and reload** action.
The entire archive is validated before closing the running game or writing
files. The original close/save confirmation remains available; cancelling
it leaves storage unchanged. After a successful native Close, restore adds
missing pets, playscenes, photos, uploads, local files and frame pictures, then reloads the page. Existing
files with matching names are kept unchanged. Older backups without an uploads,
settings, local files or frame pictures section remain supported. Close other game tabs before restoring.

Settings are handled differently from files, because a room checkpoint cannot
be merged key by key. When the backup has a settings section, Restore asks
once, after the archive is checked and before the game closes, whether to
replace this browser's game settings, room contents and Case toys with the
backup's. **OK** removes every game key of this browser and writes the
backup's set after the files are restored; **Cancel** keeps the current ones
and still restores the files. A failed write (storage quota) puts the previous
keys back and reports the error. Validation covers the member's size and
SHA-256, its format, that every key is one of the game's and appears once,
and that the room checkpoint is readable by the game's own checkpoint reader.
The pets of the same backup are restored before its settings. The authored
browser storage check covers this order when Restore keeps a different pet with
the same filename. It reopens the destination pet files and reads the archived
option bytes through the restored world checkpoint.

An invalid or damaged archive is rejected before the game closes or any file
is written, including renamed, added, removed or replaced ZIP members that no
longer match `backup.json`. A File menu remains available before Run and after
Close game. The ZIP picker and download link use direct page interaction on
phones as well as desktop browsers.

**A playscene the game cannot use is left out, not the backup.** Each playscene of
a backup is read whole by the [playscene check](../petz/interface/file-storage.md#the-playscene-check). One that
fails is not written, and everything else is restored exactly as it would be
without it: the pets, the other playscenes, the photos, uploads, local files and
settings. Two kinds of fault are told apart:

- *The archive is whole but a playscene's content is not usable*: the strict
  reader refuses it, it has no Editor header, or its file name is one the store
  cannot hold (outside the game's character set, longer than 240 characters, or
  with a character Windows refuses). That playscene is left out.
- *The playscenes section does not describe the archive*: it is not a list of
  entries, an entry names a file that is not in the archive, a size, checksum,
  file time or path is wrong (a path must be one file name in `Resource\Area`
  ending in `.env`), or two entries have one name. The backup is refused before
  the game closes and nothing is written, as for every other section: an archive
  that disagrees with its own list is not one Backup wrote.

The player is told twice. Before the game closes, the settings question begins
with it when the backup has settings: "1 playscene of this backup cannot be used
and will be left out: Garden (the file is damaged or cut short). Everything else
is restored." After the reload a notice over the game area says what was
restored and what was not: "Restored 2 pets, 1 playscene, 3 photos, 0 uploaded
files and game settings, room contents and Case toys. 1 item already stored under
the same name was kept. 1 playscene was left out: Garden (the file is damaged or
cut short)." The counts are the files added to this browser; files that were
already stored under the same name are counted as kept. The reasons are "the file
is damaged or cut short", "it has a picture the game cannot use", "it has a sound
the game cannot use", "it is too large" and "its name is one the game cannot
hold"; at most five playscenes are named, then "and N more", and a long name is
shortened to 40 characters. A backup in which every playscene fails restores the
rest and says "0 playscenes" with the list. The notice crosses the reload in this
tab's session storage (`petz-restore.notice`, read once and removed), is shown
when the page loads and again for 20 seconds once the game has begun. The notice
also gives the count and names of photos that the picture codec could not store.
It lists up to five photo names and shortens long names the same way. A browser
without session storage shows an alert before reloading if the restore skipped
playscenes or photos. A backup without settings has no question before the game
closes, so its left-out playscenes are named in the notice only.

Deployment keys are `menu.file.back_up` / `command.61400` and
`menu.file.restore` / `command.61401`. The existing `toolbar.back_up` and
`toolbar.restore` restrictions remain aliases; `menu.file` restricts both.

**Local files in a backup.** When the browser holds [local files](local-files.md#how-local-files-are-stored),
the backup has a `localFiles` section in `backup.json` and the two `Local Files/`
folders above; the notice after Backup gives their number and total size ("6 local
files (25.8 MB)"). A browser without local files writes no such section, and a
backup without it restores as before. Restore checks every local file with the
checks of an upload (kind, exact stored form, name, size, SHA-256) and that all of
them fit beside the local files already in this browser (the deployment's limits:
1,000 files and 1,024 MiB unless `PETZ_LOCAL_FILES_MAX_FILES` and
`PETZ_LOCAL_FILES_MAX_MB` say otherwise); if one check fails, or there is no room,
nothing is written and the game is not closed. A backup with more local files, or
larger ones, than the deployment keeps is refused whole with that reason ("It has 20
local files, and this game keeps at most 16 of them.", "Its local files take 20.0 MB
together, and this game keeps at most 16 MB of them."). A local file whose name is
already stored is kept as it is.

<a id="frame-pictures-in-a-backup"></a>
**Frame pictures in a backup.** A picture chosen in Select a Picture (a picture
frame, the Wild West's Wanted Poster) is kept in this browser as
`C:\Petz\Pictures\<SHA-256>.bmp` ([Uploaded files](../petz/interface/file-storage.md#uploaded-files)), and the frame
refers to it by that path: its `<toy name> <number>'s PictFile` option, which is in
the game settings and the room checkpoint and so in `Settings/storage.json`. When the
picture store holds a picture, the backup has a `framePictures` section in
`backup.json`, `{"version":1,"files":[…]}`, each file with its path
(`Pictures\<SHA-256>.bmp`), size, SHA-256 and file time, and the `Frame Pictures/`
folder above; the notice after Backup counts them ("1 frame picture"). Every stored
picture is carried, whether a frame shows it or not: the store does not record which
are in use. A browser without stored pictures writes no section, and a backup without
it restores as before, leaving this browser's pictures as they are
([`browser-picture-storage.js`](../../web/petz/browser-picture-storage.js)).

A picture is normalized when it is chosen (24 bits, a width that is a multiple of four,
a header of its own), so the BMP file the player picked is usually not the BMP the game
reads. The store keeps that file beside the picture whenever its bytes differ
([Pictures kept as JPEG XL](../petz/interface/file-storage.md#pictures-kept-as-jpeg-xl)), and Backup carries it as
`Frame Pictures/Uploads/<the picture's SHA-256>.bmp`: the same bytes he chose. The section
is then `{"version":2,"files":[…],"uploads":[…]}`, each upload
`{"id","name","picture","size"}`: the file's own SHA-256, its file name (without characters
a file name cannot have, at most 240), the picture it belongs to and its size. A PNG that
was chosen is not kept; its picture is in the backup as the game's BMP only. A store
without a kept file writes version 1 as before. An upload is never read by the game:
Restore checks that it is listed once, for a listed picture, within 54 bytes to 16 MiB,
begins "BM", has its stated size and SHA-256, and that its member is named by its picture;
its bytes count in the 1,024 MiB. A build from before this form refuses a version 2
section ("Its frame pictures are in a form this game does not read.").

Restore checks the section before the game closes or anything is written: its
version; at most 1,000 pictures and 1,024 MiB together, by the sizes the list states,
before any picture is read; each entry's exact fields, a path that is the picture's own
SHA-256, one file time and a stated size from 54 bytes to 16 MiB that equals its ZIP
member's; then each picture alone, with the ZIP's CRC-32, the check the store applies
to a picture the picker hands it (a 24-bit uncompressed bottom-up BMP with a 54-byte
header, at most 4096 pixels on a side and 4,194,304 in all, a width that is a multiple
of four, and exactly its pixels), a header that holds nothing but the fields the picker
writes, and its SHA-256. A ZIP member in `Frame Pictures/` must be named by 64 lower-case
hexadecimal digits and `.bmp`. One failure refuses the whole backup with its reason
("Frame pictures backup checksum mismatch.", "It has 1001 frame pictures, and a backup
carries at most 1000 of them."). The pictures are then written after the other files
and before the settings that name them. A picture whose SHA-256 is already stored is
that same picture: it is kept as it is, never written again, and counted among the
items "already stored under the same name". Answering Cancel to the settings question
still adds the pictures; the frames then follow this browser's own settings.

Neither direction holds the pictures together. Backup reads one stored picture at a
time, checks it as a game start does (a picture kept as a JPEG XL package is unpacked
to its BMP first), takes its CRC-32 and hands it to the ZIP as a
Blob; Restore reads and checks one ZIP member at a time, keeps only its slice of the
backup file, packs it ([Pictures kept as JPEG XL](../petz/interface/file-storage.md#pictures-kept-as-jpeg-xl)) and writes
one picture in one transaction. The pictures are listed newest
first. The picture store has no limit of its own and only [File > Picture Gallery](picture-gallery.md)
deletes from it, so when it
holds more than a backup carries, the oldest are left out and the notice says how many
("2 older frame pictures were left out: a backup carries at most 1,000 frame pictures
and 1,024 MB of them."). A stored picture that fails its check stops Backup ("A stored
frame picture is damaged."). The saved-game attachment of a crash or bug report never
carries frame pictures. Measured with 48 pictures of 2048 × 2048 pixels (604 MB; headless
Edge, no game running, the backup downloaded and restored from the downloaded file): the
page's process held at most 185 MB during Backup and 166 MB during Restore, and with 24
pictures 176 MB and 182 MB, so the figure does not grow with the store
([measurements](../testing/backup-and-restore.md#frame-pictures-in-the-player-backup)). Those figures were taken
while every picture was stored as its BMP; unpacking a package adds its time (about 0.65 s
for a 1024 × 768 picture) and the codec worker's memory, and Restore now packs every
picture before it writes it ([measured](../formats/jpeg-xl-pictures.md#packing-before-writing-measured)); neither was
measured again at that size. A stored picture is a
byte array, not a Blob, so the made backup's pictures are held by the browser's own Blob
store, in memory or on disk as it chooses, until the file is downloaded.

Tests: `tests/petz/browser-picture-backup.test.mjs` and
`tests/petz/check_browser_frame_picture_backup.py --runtime main|worker`
([what they cover](../testing/backup-and-restore.md#frame-pictures-in-the-player-backup)).

A frame whose picture file is missing (the settings of a backup made before the
section existed, restored into a browser that does not store that picture) shows the
game's own default picture, and its file name is empty from then on.

**A large backup.** The archive is the same ZIP as before (members stored without
compression, `backup.json` first, fixed times), but neither direction holds it whole
([`browser-file-backup.js`](../../web/shared/browser-file-backup.js)).
Backup reads each local file a piece at a time into one buffer, checks it (its
SHA-256 against its content ID, its kind by its header) and takes its CRC-32; the
file to download is then made of parts, each local file the Blob the store keeps it
as, which the browser writes out without the page reading it again. A stored local
file that no longer passes its checks stops Backup, naming the file. Restore reads
the ZIP's end and directory, checks each local file a piece at a time the same way
(with the CRC-32 the ZIP gives), and stores each as its slice of the backup file, all
in one transaction, which the browser copies into its store without the page reading
it again; the other sections are small and are read whole, as before. Restore
checks only the requested photo and upload names: a file removed in another tab
while a picture is being prepared can still be restored in that operation, and a
file added under the same name is kept. A backup made
before (in one piece) restores the same way, as does one whose members another ZIP
tool compressed (each such member is inflated whole). As a plain ZIP a backup holds
at most 65,534 files and 4 GiB in all, beyond which Backup stops with a message; a
member is at most 64 MiB. Measured with 1,015.5 MiB of local files (worker runtime,
Edge at a phone's size; [measurements](../testing/local-files.md#local-files-a-large-store)): Back
Up made a 1,015.6 MiB ZIP in 48 seconds, the game's process at most 122 MiB above
the running game; Restore checked it in 20 seconds without rising above the running
game, then closed the game, stored the files and started again in 19 seconds. In the
browser check, with a 20 MB song among eight local files (23.6 MB), Backup took under
a second and the page did not answer for at most 0.26 seconds at a time. The
saved-game attachment of a crash or bug report never includes local files and is
still made in one piece, under its own byte limit.

## The backup reminder window

No browser run of it is recorded here. What it does, its settings and its clock are in
[The backup reminder](#the-backup-reminder); this is how the window
is built. Both games show the same one, `web/shared/browser-backup-reminder.js`.

- **Frame.** A port panel (`classicPortPanel`): the classic caption with its
  close box, the dialog font, the classic drop-down (`select.nd-combo`), check
  box and push button. Title "Backup reminder". 340 pixels wide.
- **Place.** Its holder is a layer over the shown game area (from row 26 down,
  marked `data-browser-options="backup-reminder"`) that centres it; the caption
  moves it inside that layer (`browserCaptionMove`).
- **Not modal.** The holder takes no press (`pointer-events: none`; the window
  itself does), so a press beside the window reaches the game, which runs on.
  The window has no `aria-modal` and does not take the keyboard when it opens:
  a player in the middle of a game keeps the keys. Pressed or tabbed into, it
  has the keyboard; keys and presses in it do not reach the game, and Escape
  there closes it. When it closes with the keyboard in it, the keyboard goes
  back to where it was.
- **Order.** z-index 9999: above the game's windows and dialogs, under the
  options panels (10000), which cover the game area while they are open. In
  Petz 5 the game's modal dialogs come above it and it is unavailable meanwhile,
  like every port panel
  ([port windows under the game's dialogs](page-and-windows.md#port-windows-under-the-games-dialogs)).
  It does not open while a modal dialog of the page, an options panel or the
  Backup or Restore window is open; it waits.
- **Phones.** In Petz 5 the phone layout arranges it as it arranges the other
  panels (inside the game frame, 44-pixel controls). The module also carries a
  small sheet for screens below 1056 pixels (44-pixel close box, drop-down and
  Download, 16-pixel text), which is what Oddballz, whose page has no phone
  layout, gets. Not looked at on a phone or in phone emulation.
- **Debug Options > Show backup reminder now** opens it on demand (Petz 5).

Differences from the other port panels, on purpose: it does not stop presses
beside it, it does not take the keyboard when it opens, and it has no Close
button in its body.

Petz player backups preserve captured portrait transparency independently of settings. The optional `portraitMasks` map in `backup.json` associates a saved pet's SHA-256 content ID with its base64-encoded 1,080-byte coverage mask. Restore validates each reference and attaches the mask to the matching portrait DIB after restore is confirmed. The ZIP still contains the original native pet bytes. Older backups open without this field.

A browser with unavailable portrait storage can still export or restore the native files. Without a mask, the display clears every exact navy pixel (RGB 0, 0, 128), including navy markings on the pet. A standalone `.pet` carries only its native DIB.
