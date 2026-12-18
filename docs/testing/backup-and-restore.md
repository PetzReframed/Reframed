# Backup and restore checks

[Documentation](../README.md) | [Testing](README.md)

What is verified about the player backup (File > Back Up... and Restore...), the files for another game that the
Backup window makes instead, the two icons of the menu bar, the
backup reminder, frame pictures in a backup, and the storage failures a backup recovers from. The feature is described in
[backup and restore](../interface/backup-and-restore.md). Unless a section says otherwise, the browser checks run
the production page in headless Edge with their own server and fresh profiles and make their own pets and files;
they are Chromium only.

## Opening a backup

Restore reads the last 65,557 bytes or the whole ZIP if it is smaller. Directory entries, local headers, data descriptors and the manifest can all use that read. The three-entry, 359-byte fixture opens in one Blob read. The manifest has its own byte buffer, and reading a member returns independent, CRC-checked bytes. A fixture with a 100,000-byte member also exercises headers outside the retained range.

## Restoring pictures while another tab edits the library

The photo and upload tests in `tests/petz/browser-picture-keep.test.mjs` export two small bitmaps to a player backup
ZIP and restore it through the game's backup service, with the real store and codec over a transactional IndexedDB
model.

- The test deletes the first stored name while the real picture encoder prepares the second: both files must return
  in archive order with their original bytes. (Each store used to report one import and lose the other entry.) The
  case also counts full-store reads and expects none.
- A different file inserted under the requested name during preparation is kept: the newer file wins.
- If the codec becomes unavailable halfway through either batch, the store remains unchanged and a retry imports
  both files.
- A frame picture saved and made a favorite through a second store connection during Restore keeps its label and
  its deletion protection.

## File transfers before Run

`python -m tests.petz.check_browser_idle_file_transfer_menu` runs against the production page with
`skipPregame=false`. Before Run, File > Back Up downloads a ZIP containing an exactly matched generated 2 by 2
Petz Photo BMP. Cancel leaves the page idle; an invalid ZIP preserves the photo. In a fresh browser profile Restore
reloads the page and preserves the photo's exact bytes, identifier and file times; a second restore preserves the
same record, and Back Up opens again after the second reload. The session stays idle throughout, with no
Application runtime, no worker, no request for the native application bundle and no page error.

This is the File bar of the idle page before Run. Transfers while the game runs, with the game's Close, are in
[File-menu player transfers](#file-menu-player-transfers).

## Game settings, room contents and Case toys in the backup

`tests/petz/browser-player-backup.test.mjs` covers the settings section with a
Storage double: only the game's keys are exported, in key order and
byte-identically on repeat; Restore replaces exactly those keys after the
files, leaves other keys alone, asks before the game closes, keeps the current
keys when the answer is not yes, never asks for a backup without the section,
rejects a malformed section (size, SHA-256, format, foreign or duplicate keys,
an unreadable room checkpoint, a wrong member name) before anything is written
and puts the previous keys back when a write fails.

`python -m tests.petz.check_browser_settings_backup --runtime main|worker` runs against the production page on
both runtimes. Before Run, with seeded `localStorage`,
File > Back up downloads `Settings/storage.json` with exactly the game's keys;
in another profile Restore shows one confirmation, OK replaces the game's keys
and leaves an unrelated key, Cancel changes nothing, and a backup without the
section asks nothing. With the engine, Cheat Options unlocks the Case's toys
(8 of 133 available before, 133 after), File > Back up runs while playing, and
a fresh profile that starts with 8 toys has all 133, with the same Case rows,
after Restore (settings confirmation and the original close confirmation
accepted) and the automatic reload. No pet is involved: restoring rooms
whose pets differ from this browser's is not covered, and the check does not
compare room objects other than the Case rows.

## Download and save icons

The menu bar's two icons ([download and save icons](../petz/interface/menus.md#download-and-save-icons)).
`tests/petz/browser-back-up-now.test.mjs` covers their logic: the save
icon's keys are Save Petz's four and `menu.save_now`, the download icon's Back
Up...'s four and `menu.back_up_now`; each is shown only in the `playing` and
`stopped` phases (the save icon usable only in `playing`), in the menu bar or,
in phone mode, in the touch bar; each of an icon's keys (and `menu`, `toolbar`)
hidden hides it in both places, disabled disables it, and the other icon's keys
and other controls' keys do neither; saving and a transfer disable both, a
save marks the save icon busy and its own backup the download icon; a state is
written to an icon only where it changed, with the names "Save Petz" / "Saving…"
and "Download a backup of your Petz" / "Backing up…". It also covers the size
text, the download starting only while `navigator.userActivation` is active,
the five pictures (16 by 16, the 16-colour palette, the disabled ones in grey
and white), the menu platform putting the download icon and then the save icon
last on a bar attached as the main window's (on no other bar, not without the
page's `playerFiles`, not when a key hides it), the game's File menu leaving
Save Petz out while the save icon can be used and showing it again when
`menu.save_now` is hidden or disabled (greyed with Save Petz's own keys
disabled, gone with them hidden, kept on a bar without icons), the page's own
save press (`saveNow` run from the page's source: one Save Petz, none when the
icon's state forbids, the focus given back), Back Up...'s window offering a
backup already made, and the touch bar's two hidden 44-pixel buttons, download
then save on a line of their own 12 pixels apart, shown with their line, which
steps aside while the Arrow keys pad is open and is back when it closes.

`python -m tests.petz.check_browser_quick_backup --runtime main|worker --out <new folder>` passes on both
runtimes against the production page, with its own servers, one per deployment setting, making every pet and file
itself. Before
Run the idle page has no icon and its File menu has Save Petz (greyed), Back
Up... and Restore.... On a 1200 by 900 desktop in play the menu bar ends with
the download icon and, 6 pixels to its right, the save icon, its right edge on
the bar's, on the row of File, Options, Web and Help, each 24 by 22 with its 16
by 16 picture centred, `menuitem`s named and titled "Download a backup of your
Petz" and "Save Petz"; the File menu has Back Up... and Restore... and no Save
Petz. Under the pointer each icon has the raised edge, pressed the sunken edge
with the picture one pixel down and right; a press moved off it does nothing.
From File, Tab goes to Options, Web, Help, the download icon, the save icon; the
arrow keys and Alt on either open nothing and keep the focus, Escape moves it to
File. The check adopts a pet in the Adoption Center (and the stray, when one
comes too) and presses the save icon: the status box says, for instance, "Saved 1
pet in this browser.", the pet file is stored, nothing downloads, and the icon was disabled,
busy and named "Saving…" meanwhile; Enter and Space on it save again, Space
takes no photo, the focus stays on it. It saves a Petz Photo as PNG; Enter and
Space on the download icon each download a backup, Space takes no photo, and
the focus stays on the icon. Then, with the game paused, File > Back Up...'s ZIP
and the download icon's ZIP made right after it have the same members in the
same order and, with timestamps blanked (the file name, the file times in
`backup.json`, the neglect ledger's checkpoint and spans in
`Settings/storage.json`, and that member's SHA-256 and size in `backup.json`,
which follow them), the same bytes; the pets and the photo are in it with their
stored bytes. The status box then reads, for instance, "Backup downloaded (127
KB): 1 pet, 0 playscenes, 1 photo and game settings, room contents and Case
toys. Pets are included as last saved." With the backup's own hashing held
back, a double click and a third click leave one backup being made, the download
icon disabled and busy (`aria-busy`, "Backing up…", the hourglass, a sunken
edge, the progress cursor) and the save icon disabled, no download until it is
released and exactly one after. With `navigator.userActivation` made to report
an expired activation, a press downloads nothing and opens File > Back Up...'s
window with its link, whose press downloads the same backup, and the status
box says Back Up...'s "Backed up …". With the page's `File` constructor made to
throw for a backup, the icon and File > Back Up... both show "The backup could
not be made: Test backup failure". After File > Exit no icon remains.

Each deployment setting on its own server: `menu.save_now` hidden with
`menu.back_up_now` disabled, no save icon, File > Save Petz back and saving ("No
pets are ready to save." in the fresh profile), the embossed download icon at
the bar's end and a press downloads nothing; `menu.save_now` disabled with
`menu.back_up_now` hidden, the embossed disk at the bar's end, a press saves
nothing, File > Save Petz back and usable; `command.61402` and `toolbar.back_up`
disabled, both icons embossed and both rows greyed; `toolbar.save_pets` and
`menu.file.back_up` hidden, no icons and neither row. At 390 by 844 and 844 by
390 with touch emulation the menu bar keeps its 22 pixels without icons, and the
touch bar's two buttons, download then save side by side 12 pixels apart and at
least 44 by 44 (54 by 44 upright, 68 by 44 sideways, as their line grows), are
on the screen and outside the game, the whole bar on the screen; a tap on the
save button gives Save Petz's notice and no download, a tap on the download
button a backup the status box reports. At 390 by 844 and 844 by 390 without
touch the fitted game's menu bar ends with both icons inside it, 6 pixels apart,
the save icon at its right end, the pair 146 and 211 pixels right of Help; a
press of the save icon saves. Chromium (Edge) emulation only: no physical
phone, and Safari's and Firefox's download rules are not exercised.

`tests/petz/native_manual_save.py`, which the checks that save pets use, presses the
visible save icon (the menu bar's, or the touch bar's in phone mode), and File >
Save Petz only where the page shows no usable save icon (a bar without icons, or a
deployment's restriction).

Measured once on the main runtime with a probe that is not tracked: held sideways at 844 by 390 and 667 by 375 the
bar's column with the pair is 200 pixels tall (Lift / right-click, Zoom, the pair, Full screen). The pair cannot
share Zoom's line in the 148-pixel column (Zoom alone is 69 pixels wide), so with the Arrow keys button and its open
pad as well the column would be 400 pixels tall and run 18 and 33 pixels off the screen; that is why the pair steps
aside while the pad is open.

Checks of neighbouring features that pass with the two icons in place, on both runtimes:
`check_browser_touch_bar`; `check_browser_game_status`, whose saves go through `native_manual_save` and so press
the save icon at 1200 by 900 and in windows of 390 by 844 and 844 by 390 without touch;
`check_browser_mobile_arrows` (with the pad open the pair has stepped aside and the pad lies on the screen, upright
and sideways, its Down button 338 to 382 pixels down at 844 by 390); `check_browser_phone_zoom` (upright, the bar's
two rows leave the stage 720 pixels tall). In the phone zoom check a tap after the two-finger drag can fail to move
the game's cursor when a pet has walked into the room; the tap lands on the same point of the picture with and
without the icons, so this is a property of that check, not of the icons.

**Oddballz's download icon** ([the Oddballz menu bar](../oddballz/page-and-storage.md#the-chooser-and-the-oddballz-page)).
`tests/petz/browser-application-menu-platform.test.mjs` checks that a main bar given `backUpNow` instead of
`playerFiles` has the download icon alone, named by the game's label, whose press is the game's, and that its File
menu gets none of the rows `playerFiles` brings. `tests/oddballz/oddballz-menubar.test.mjs` checks that Oddballz's
bar, with File > Back Up... bound before it, ends with the download icon and then Full screen, the icon named and
titled "Download a backup of your Oddballz", disabled, busy and named "Backing up…" while its backup is made, a press
meanwhile making no other, the keyboard's focus given back, and no download icon on a page without Back Up....
`tests/oddballz/oddballz-backup-page.test.mjs` checks the press itself: Back Up...'s backup downloaded at once,
Back Up...'s window offering the made file when `navigator.userActivation` reports an expired activation, whose
Download then starts it, a failure said as Back Up... says it, and nothing made while Back Up... is greyed. Node
component tests only, not run when written. No browser check presses Oddballz's icon.

```
node --test tests/petz/browser-application-menu-platform.test.mjs tests/oddballz/oddballz-menubar.test.mjs tests/oddballz/oddballz-backup-page.test.mjs
```

## The backup reminder

The window that replaced the hourly notice
([what it does](../interface/backup-and-restore.md#the-backup-reminder),
[the window](../interface/backup-and-restore.md#the-backup-reminder-window)).

The reminder was first written with a timer of the page; in that form the Node groups below and the browser check
passed on both runtimes. The countdown was then changed to carry on across restarts (a stamp kept in storage),
which changed the module, its tests and four browser checks. **No run of the kept countdown is recorded**; the
descriptions below are of the tests as written.

`tests/shared/browser-backup-reminder.test.mjs` (on a small model of a
page) covers the shared module: the countdown on an injected time of day (the
first start writes the stamp; the chosen length is measured from it; it waits
while it cannot show and stays due until it is restarted; another length moves
no stamp; a restart by a backup made another way); the countdown carrying on (a
page that starts after half the length is due after the other half; a day
closed is due at once; a stamp in the future, a clock set back while the page is
open and an unreadable stamp count as now and are rewritten; without storage it
lasts for the visit); the game opening again (the first start, the rest of the
length, a game closed with the reminder open, a reminder due at the start
waiting for the settled minute, Debug Options in those first seconds); what
moves the stamp (closing the window, a backup, turning the reminders on again,
and not a chosen length or a start); the length (the eight
values, an hour by default, kept the moment it is set under the game's key, bad
stored values ignored, no storage); the window's parts and its holder (not
modal, the holder takes no press, the drop-down's eight rows with an hour
chosen, the box, Download and the caption's X, no other button, the small-screen
sheet installed once); keys and presses staying in it, Escape, and the keyboard
going back; when it opens (setting on, time come, allowed, no modal window) and
that a due one waits; never a second one; a changed length kept at once,
counted from the close and chosen next time; "Don't show this again" by X,
Escape and a download, and not when the game closes it; Download (disabled and
"Preparing backup…" meanwhile, the window closing once the download started,
the second press when the browser no longer lets a download start, a failure
and nothing to back up); opening it at once for Debug Options; and, from the
sources, that both games use the module and begin no countdown at a start, that
the stamp is reset with the other keys and is in neither game's backup, that the
notice's colours and the old clock are gone and that the module has its server
route.

Tests of other modules that the reminder touches: `tests/petz/browser-game-status.test.mjs` (the notice has one
look; the tip's test is gone), `tests/petz/browser-game-controls.test.mjs` (the page
asks the reminder every five seconds while it plays),
`tests/petz/browser-general-options-extension.test.mjs` (the box shows a setting
turned off by the reminder, and turns it on again),
`tests/petz/browser-language-transport-reset.test.mjs` (the reset removes the new
keys, the stamp among them; the page tells the worker of a change and a change
from the worker is not sent back), `tests/petz/browser-options-panels.test.mjs` (the
Debug button), `tests/oddballz/oddballz-backup-page.test.mjs` (Oddballz's setting and
row; the page with a playpen up, on a given time of day: the stamp written at
the first start, the five-second timer, the window with Oddballz's sentence, its
Download, the box turning the row off, the row turning it on, the playpen
stopping, and a page that starts on the same preferences with a reminder due:
no stamp moved, nothing at once, the reminder after a minute),
`tests/oddballz/oddballz-menubar.test.mjs`, `tests/oddballz/oddballz-name-tags.test.mjs`,
`tests/oddballz/oddballz-shell.test.mjs` (the import list) and
`tests/oddballz/oddballz-kept-settings.test.mjs` (three rows; the stamp's is marked as
not carried by a backup).

```
node --test tests/shared/browser-backup-reminder.test.mjs tests/petz/browser-player-transfer-panel.test.mjs tests/petz/browser-back-up-now.test.mjs tests/shared/browser-backup-core.test.mjs
node --test tests/petz/browser-game-status.test.mjs tests/petz/browser-game-controls.test.mjs tests/petz/browser-general-options-extension.test.mjs tests/petz/browser-language-transport-reset.test.mjs tests/petz/browser-photo-format-transport.test.mjs tests/petz/browser-options-panels.test.mjs
node --test tests/oddballz/oddballz-backup-page.test.mjs tests/oddballz/oddballz-menubar.test.mjs tests/oddballz/oddballz-name-tags.test.mjs tests/oddballz/oddballz-shell.test.mjs tests/oddballz/oddballz-kept-settings.test.mjs
```

In a browser, `tests/petz/check_browser_backup_reminder.py` (1200 by 900, a fresh profile in the Adoption
Center) opens the reminder with Debug Options > Show backup reminder now and
checks its parts by their text keys, that it is in the middle of the game area
and not modal (a point of the game beside it is the game's), that the game's
tick goes on, that the caption moves it, that asking again opens no second one,
that a changed choice is stored at once and chosen after the page is reloaded,
that Download downloads a backup ZIP and closes it, and that "Don't show this
again" with X unticks General Options' Backup reminders (in the worker runtime
too), which then turns them on again. For the kept countdown it checks that the
first start wrote the stamp, that closing the window writes it and a reload
does not move it, and, with the stamp made two hours old and the page reloaded,
that no reminder is open when the game reaches play nor ten seconds later and
that one opens by itself afterwards (this step waits about a minute).

```
python -m tests.petz.check_browser_backup_reminder --runtime worker --out <new folder>
python -m tests.petz.check_browser_backup_reminder --runtime main --out <new folder>
```

Oddballz has no way to open the reminder on demand, so its browser step
(`local_files_backup` of `tests/oddballz/check_browser_oddballz_playpen.py`, run with
`--include-food`) checks the Backup reminders box of General Options (ticked at
the start, off and on again at once, kept, and no row of the Options menu), that
the first start wrote the stamp and that the backup's settings do not hold it.

**Other checks the kept countdown touches.** The stamp is one more key in storage, and a
countdown that follows the time of day can come due inside a check:

- `tests/petz/check_browser_settings_backup.py` compares the whole local storage
  before and after a backup; a backup writes the stamp, which the check
  takes out and requires.
- `tests/shared/check_browser_game_chooser.py` lists Oddballz's keys exactly; a
  playpen that ran leaves the stamp, which the check allows (and requires
  where the asset tree is there).
- Two steps of `tests/oddballz/check_browser_oddballz_playpen.py` set the page's
  clock a day ahead and start the playpen again (the phone Walret return and
  the Walret profile days): the reminder would be due and open over the playpen
  a minute into that start, so each turns Backup reminders off in its profile
  (its kept preference) before that start.
- No Petz 5 check sets the page's clock. One that keeps a single browser
  profile playing, or reloading, for longer than an hour of real time would
  meet the reminder; none was identified by reading.

Not exercised anywhere: a whole chosen length of real time ending in a reminder;
phones and phone emulation; Firefox and Safari.

## File-menu player transfers

`python -m tests.petz.check_browser_file_transfer_menu --runtime main|worker` passes on both runtimes with isolated
profiles.

- File > Back Up prepares a direct download link; the ZIP contains the exact pet file of a male cat and a generated
  photo. An invalid ZIP leaves the game running.
- Restore validates first, reaches the native close and save confirmation, merges the missing files and reloads.
  Another restore into the live game keeps the same paths and photo.
- The native Close may refresh pet metadata, so the preservation of exact duplicate bytes is checked separately
  against real IndexedDB: pet folders, playscenes, photos, signed times, duplicate names, conflicting names and
  rejected archives.
- Each runtime completes two explicit Closes with no retained native owner.

`python -m tests.petz.check_browser_player_backup --runtime worker` passes the same transfer with a playscene
(`with_editor=True`; it imports the test male cat built for the run, `tests/petz/built_pets.py`). The Editor's real Advanced,
Roll, Grow and save controls create a playscene whose exact bytes join the pet and the photo in the ZIP. After
restore and reload, the native Custom Scenes catalog and the file reader find the saved playscene unchanged. A
duplicate restore keeps the paths; both native Closes finish with no heap, stack, audio, mixer, watcher, window,
display, graphics or message owner. The main runtime is covered for the pet and photo path above, not for this
Editor workflow.

The Editor Close regression reproduces a SurfaceMap destructor route that the port lacked, through the real
deleting head and three allocated map buffers: canonical Editor tables reach the shared destructor and foreign
tables keep explicit dispatch. The DownloadArea, Editor destruction and SurfaceMap suites cover it, and three
original-source tests pin the shared teardown and the Editor's deleting thunk. This corrected a dispatch omission
of the port, not a defect of the original game. Two properties of the browser checks came with it: failure
snapshots serialise error objects, and the readiness test after a reload imports the module before it evaluates a
synchronous playing-state predicate, so an unresolved promise cannot pass for readiness.

Unit tests cover all File policy keys and the earlier toolbar aliases, validation before the close callback,
cancellation without writes, late backup results that are discarded, direct download URLs and their revocation, and
reopening the picker after an invalid input or a cancelled native Close, and that the page has no Back up or
Restore button outside the File menu.

## Files for another game

What is checked of the Backup window's **Make files for:** and of the files it makes for an original game
([Petz 5's choice](../petz/interface/file-storage.md#make-files-for-the-game-a-download-is-made-for),
[the files for the original Oddballz](../oddballz/page-and-storage.md#files-for-the-original-oddballz)). Written with the
three choices and not run by their writer:

- `tests/shared/browser-game-files.test.mjs`: the choice both games share (the default kept as no key, a kept value
  that is no target read as the default, a storage that refuses), its classic drop-down in the game's words, a set of
  files (stored members and no `backup.json`, two names that Windows takes for one refused, what is left out named and
  then counted, no file when nothing was put in) and the window's lines.
- `tests/petz/browser-export-target.test.mjs`: Petz 5's three choices (Reframed for a browser that stored nothing, a
  stored Petz 4 kept, Petz 5 kept, the three names) and Local Files' Download for each.
  Both export suites check the [original pig and bunny breed paths](../petz/interface/bugs/port/pig-bunny-exports.md) in single downloads and ZIPs.
- `tests/petz/browser-files-for-petz5.test.mjs`: the files for the original Petz 5, with pets made by the port's own save
  writer (a female cat in Adopted Petz, a male dog in RunAway Petz, a sow in Adopted Petz and a female bunny in Returned Petz). It checks every
  member in its folder, byte for byte, the photos as BMP (a BMP as it is, a JPEG XL one through a stand-in of the codec
  worker's decoder, a PNG, a GIF, a damaged one) with the next free name for a converted one, a breed file made from a
  Petz 4 breed left out, and every kind left out with its sentence. Also: no file when nothing can be given, a GIF photo
  without the page's decoder, a local file that cannot be read, two pets under one name.
- `tests/oddballz/oddballz-original-files.test.mjs`, the Original test of `tests/oddballz/oddballz-backup-page.test.mjs`
  and its row in `tests/oddballz/oddballz-kept-settings.test.mjs` ([what they cover](../oddballz/page-and-storage.md#files-for-the-original-oddballz)).
- Brought to the three choices: `tests/petz/browser-player-transfer-panel.test.mjs` (the options and the default), the
  breed inventory rows of `tests/petz/browser-container-form.test.mjs` and `tests/petz/custom-breed-file.test.mjs`
  (`petz4`).
- Browser checks, changed and not run: `tests/petz/check_browser_file_transfer_menu.py` downloads the files for the
  original Petz 5 (the male cat's file and the photo in their folders, no `backup.json`) before those for Petz 4, then
  chooses Reframed again. `tests/petz/check_browser_local_files.py` sees the three choices, Ignore errors greyed for
  Petz 5 and the skin downloaded as it is. The Oddballz step `local_files_backup` of
  `tests/oddballz/check_browser_oddballz_playpen.py` downloads the Original files.

Not established: that the original Petz 5 or the original Oddballz takes any of these files. No browser run of the
choice is recorded.

## Frame pictures in the player backup

What it is: [frame pictures in a backup](../interface/backup-and-restore.md#frame-pictures-in-a-backup).

`tests/petz/browser-picture-backup.test.mjs` runs the real
picture store module over an in-memory model of its one IndexedDB object store:

- three stored pictures back up as `Frame Pictures/<SHA-256>.bmp` with their exact
  bytes, newest first, listed in `framePictures` (`{version: 1, files}`); the same
  store gives the same archive twice; an empty store receives them with the same
  bytes, paths and times and then backs up to the same archive;
- a picture already stored is kept with its own time and bytes and counted as a
  duplicate, only the missing one is added, and the notice reads "Restored 1 pet,
  0 playscenes, 0 photos, 1 frame picture and game settings, room contents and Case
  toys. 1 item already stored under the same name was kept.";
- the pictures are written after the pet, playscene and photo stores and before the
  settings, and not at all when the game's close is declined;
- a store without pictures writes no section and the same archive as a backup
  without a picture store; a backup without the section restores as before and
  leaves the stored pictures alone;
- refused whole, before the close question and with nothing written: one changed
  pixel, the changed picture under an entry of its own hash but the old path, text,
  a 32-bit BMP, a width that is not a multiple of four, a cut file, a palette
  count, a reserved field, a zero image size or a top-down height in the header, a
  stated size that is not the member's or outside 54 bytes to 16 MiB, eight wrong
  paths, eight ZIP member names outside `Frame Pictures/<64 hex>.bmp`, an unlisted
  or missing member, a picture listed twice, wrong times or fields, seven wrong
  section shapes, versions 0, 2 and "1", and a page without a picture store;
- a backup whose members another ZIP tool compressed restores the same pictures,
  one member read at a time, each entry keeping a Blob and no bytes;
- limits: 1,001 listed pictures or 65 of 16 MiB are refused before any member is
  read; of 1,002 stored pictures Back Up carries the 1,000 newest and reports 2
  left out, and that backup restores; 65 stated pictures of 16 MiB give 64 and 1;
- a stored picture that no longer matches its hash stops Back Up.

`tests/petz/check_browser_frame_picture_backup.py --runtime main|worker --out <folder>`
runs its own server and three fresh browser profiles, in headless Edge with the GPU
off. It writes no actor, native flag or RNG result; pictures and backups go through
the page's own file inputs.

1. **Storage.** Against real IndexedDB, without a game: two committed pictures back
   up, restore into an empty store with the same paths, bytes and times, restore
   again as two duplicates, back up again to the same bytes, and a backup with one
   changed pixel is refused ("Frame pictures backup checksum mismatch.") with the
   empty store still empty.
2. **Back Up.** The first profile plays. The Family Room's own Yellow Picture Frame
   shows the game's default picture (100 × 70, no file name). Its secondary-button
   action opens Select a Picture; a generated 32 × 24 BMP is chosen and the frame
   holds its pixels under `C:\Petz\Pictures\<SHA-256>.bmp`, also after a reload.
   File > Back Up... downloads a ZIP whose `Frame Pictures/<SHA-256>.bmp` is the
   stored picture, with the `framePictures` section and a `Settings/storage.json`
   that holds the frame's `PictFile` option; the notice reads "Backed up 0 pets, 0
   playscenes, 0 photos, 1 frame picture and game settings, room contents and Case
   toys."
3. **Restore.** The second profile plays with nothing stored. The ZIP with one pixel
   of its picture changed is refused in the Restore window with the checksum
   message, the game still playing, nothing stored and no question asked. The real
   ZIP is then restored with its settings: after the reload the notice reads
   "Restored 0 pets, 0 playscenes, 0 photos, 0 uploaded files, 1 frame picture and
   game settings, room contents and Case toys.", the frame holds the same file name
   and pixels, the store holds the same bytes and time, and a further reload keeps
   the picture.
4. **A backup made before the section.** The third profile restores the same ZIP
   without its `Frame Pictures/` member and `framePictures` key: it restores, the
   picture store stays empty, and the frame shows the default picture with an empty
   file name.

Both runtimes passed all four stages, and the worker runtime again after the picker's change for
interlaced PNG pictures.

Memory, measured once with a script that is not tracked (headless Edge, GPU off, a page without the game, the
renderer process's private commit read from Windows every 50 ms; pictures of 2048 × 2048 pixels, 12.0 MB each):

| Stored pictures | Back Up, peak | Restore, peak | Note |
| --- | --- | --- | --- |
| 24 (302 MB) | 176 MB | 182 MB | the made File restored from memory |
| 48 (604 MB) | 175 MB | 241 MB | the made File restored from memory |
| 48 (604 MB) | 161 MB, 185 MB | 165 MB, 166 MB | two runs; the ZIP downloaded and restored from the downloaded file |

The page's process does not grow with the store; what it holds is the few pictures
not yet collected. One further run of the first form with 48 pictures stopped with
the browser's `NotReadableError` and did not do so again in three runs. Back Up reads
no Blob, so the read that failed was Restore's, of the made File while the browser's
own Blob store held all 604 MB of it. File > Restore... reads a file picked from the
device instead, which that form does not model; the cause in the browser was not
found. Back Up of 604 MB took about 4 seconds and Restore 5 to 8.

Not covered: mobile WebKit; a picture in the Wild West's Wanted Poster (the same
picker, store and option) through a backup; Back Up beyond its limits in a browser
(the Node case only); a restore that fails after some pictures were written (they
stay, and the same restore can be run again), as when the picked file changes or
becomes unavailable while it is read; a download of the made backup that the browser
does not complete; the browser process's memory, which holds the made backup's
pictures until the download.

## Storage failures and recovery

What is verified of the failures a Petz 5 player's browser storage can meet, case by case, and what is not. Component
tests run in Node over stand-ins or an in-memory IndexedDB model. Browser checks use real IndexedDB in Chromium or
Edge. A check that injects a `QuotaExceededError` or aborts a transaction shows the store's own rule. None of them
fills a real browser until it refuses, and none ran in Firefox or Safari. The browser files that the list names
without a folder are in `tests/petz/`. `browser-file-library.test.js` and `browser-file-backup.test.js` run in
Chromium through `check_browser_file_backup.py`.

- **Private or unavailable storage.**
  - Covered, in Node: `browser-saved-data.test.mjs` (storage under 1 GiB that is not kept counts as private, for the
    iPhone note and for the [storage summary](../interface/local-files.md#the-storage-summary), as do settings that
    cannot be read or written and a browser without a storage manager), `tests/shared/browser-local-files-store-core.test.mjs`
    (no IndexedDB), `tests/shared/browser-local-files-window.test.mjs` (a Local Files store that cannot be opened),
    `browser-local-files.test.mjs` (a start whose store cannot be opened leaves the game as it is) and
    `browser-voice-engine-store.test.mjs` (denied or full storage). In a browser: `browser-file-library.test.js`
    (denied storage opening), `check_browser_capabilities.py` (localStorage denied), `check_browser_saved_data_note.py`
    (a stand-in storage manager in Edge).
  - Not covered: a real private window. A check would start the game in a private window of each browser, adopt and
    save a pet, and read what the summary and the iPhone note say.
- **Quota exhaustion.**
  - Covered, by an injected `QuotaExceededError`: `check_browser_native_pet_storage.py` (a pet save, a move and a
    restore batch), `browser-file-library.test.js` and `browser-file-backup.test.js` (the pet library and its
    restore). In Node: `browser-local-files-limits.test.mjs` (a Local Files write the browser refuses changes nothing,
    besides the deployment's own bounds), `browser-saved-data.test.mjs` (the Local Files window then says to keep a
    copy with File > Backup...), `browser-player-backup.test.mjs` (a settings write and a store that run out
    of room), `browser-option-file-platform.test.mjs`, `browser-option-checkpoint.test.mjs` and
    `browser-world-checkpoint-storage.test.mjs` (option files and the room checkpoint in localStorage).
  - Not covered: a browser that really runs out. A check would give a profile a small quota (a small disk image or
    a browser's storage pressure settings), fill the site, then save a pet, add a local file and restore a backup.
- **Competing tabs.**
  - Covered, in a browser: `check_browser_native_pet_storage.py` (compare and swap of a save, a move and a rename
    across two connections, a destination taken by another tab), `check_browser_native_pet_retention.py` (Web Locks
    between readers, writers, collection and Reset, in a window and a worker), `browser-file-backup.test.js` (two
    restores at once, an export while another connection deletes). In Node: `browser-native-pet-persistence.test.mjs`
    (a cross-tab collision of a move), `browser-native-pet-storage-bytes.test.mjs` (a save staging in another tab),
    `tests/shared/browser-restore-files.test.mjs` (a pet name taken or freed during a restore),
    `browser-picture-keep.test.mjs` (Local Files and picture restores while another tab changes a file),
    `browser-picture-gallery-two-tabs.test.mjs`, `browser-mod-store.test.mjs`.
  - Not covered: two tabs each running the game on the same pets. A check would open two game pages in one profile
    and save the same pet from both.
- **Blocked upgrades.**
  - Covered, in a browser: `browser-file-library.test.js` (a blocked opening, version changes, a newer version kept),
    `check_browser_native_pet_retention.py` (a blocked upgrade from version 1 keeps that version's file, and an old
    tab closes at the version barrier), `browser-file-backup.test.js` (a version change during a restore). In Node:
    `tests/shared/browser-local-files-store-core.test.mjs` (a blocked Local Files opening is refused, and its late
    opening makes nothing and is closed).
  - Not covered: the Local Files, playscene, photo and upload databases have one version each, so no upgrade of
    theirs can be blocked yet. A check would hold an older connection open in a second page while the first upgrades.
- **Interrupted restores.**
  - Covered, in a browser: `browser-file-backup.test.js` (one write transaction, an abort rolls everything back,
    closing during a restore), `check_browser_native_pet_storage.py` (a restore batch that runs out of room keeps
    neither pet, and a retry restores both). In Node: `browser-player-backup.test.mjs` (everything is checked before
    the game closes, a cancelled close writes nothing, a store that stops leaves this browser's settings and the
    later stores as they were and the same backup restored again completes it, a settings write that fails puts the
    previous keys back), `browser-picture-keep.test.mjs` (a codec failure partway leaves the batch untouched).
  - Not covered: a page closed or reloaded in the middle of a restore. A check would end the page between two stores
    in a real browser and restore the same ZIP again.
- **Corrupt data.**
  - Covered, in a browser: `check_browser_local_files.py` (a stored song changed in IndexedDB is left out with code
    `stored`), `browser-file-library.test.js` (bad metadata, Blob shape, digest and schema), `browser-file-backup.test.js`
    (bad manifests, corrupt stored originals, a digest collision). In Node: `browser-file-backup-codec.test.mjs`
    (CRC, truncation, archive bombs), `browser-local-files-lazy.test.mjs` (a wrong record, size or header),
    `tests/shared/browser-local-files-store-core.test.mjs`, `browser-native-pet-storage-bytes.test.mjs` (digest),
    `browser-player-backup.test.mjs` (malformed archives and settings).
  - Not covered: data that the browser itself damaged, for example in a power loss with relaxed durability
    ([known limits](../petz/interface/file-storage.md#known-limits-when-the-page-goes-away)). A check cannot cause it
    on purpose.
- **The previous readable revision survives.**
  - Covered, in a browser: `check_browser_native_pet_storage.py` (a failed head write keeps the previous save, which
    reopens with its bytes and times), `check_browser_native_pet_persistence.py` (an injected head failure, then
    Retry), `browser-file-library.test.js` (aborted writes and deletions). In Node:
    `browser-native-pet-persistence.test.mjs` (a failed commit keeps the mounted bytes),
    `browser-local-files-limits.test.mjs` (a replacement refused for want of room keeps the earlier file),
    `browser-player-backup.test.mjs` (this browser's settings).
  - Not covered: the same after a real full disk, which the quota check above would show.
- **Restore into a fresh origin.**
  - Covered, in a fresh profile of the same origin: `check_browser_local_files.py` (stage 7, local files and
    settings), `check_browser_idle_file_transfer_menu.py` (a photo before Run), `check_browser_settings_backup.py`
    (settings and the Case's toys) and `check_browser_file_transfer_menu.py`, which `check_browser_player_backup.py`
    runs (a pet and a photo with their exact bytes, during play). `check_browser_native_pet_storage.py` finds the
    saves again after the page's path changed.
  - Not covered: another origin (another host name or port, or a Home Screen app on an iPhone). A check would back up
    at one origin and restore at a second one served by the same server.

## Bugs

- [The game could not close after the Editor was used](../petz/engine/bugs/port/close-after-editor-use-failed.md) (port): The Editor SurfaceMap's destructor route was missing.
