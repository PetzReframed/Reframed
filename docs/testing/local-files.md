# Local Files checks

[Documentation](../README.md) | [Testing](README.md)

What is verified about the File > File Manager window: its folders (songs, skins, pets, breeds, playscenes), the
focus and readiness of the window, the limits on stored files with their memory measurements, the storage summary,
and backup and restore of what it holds. The window is described in [File Manager](../interface/local-files.md).

Browser checks run the published page in headless Edge with `--disable-gpu`, their own server and storage and
real input, and need a new folder for `--out`.

## Local Files

A successful pet or playscene download from the game worker transfers the private byte buffer returned by the virtual filesystem to the page. Two command round-trip tests verified that editing the downloaded bytes leaves the mounted file intact. A test provider returning four bytes in a larger buffer delivered only those four bytes and retained the source buffer. Both commands preserved the existing result metadata.

[File > File Manager](../interface/local-files.md#file--file-manager) is tested with synthetic files
only (`tests/petz/local-files-fixture.mjs`: generated 800 × 600 bitmaps and a PNG, PCM
tones, and small files that only look like breeds, toys, clothes, playscenes, a
pet, a program and archives). No test uses a game asset or a player's file as
content.

### Unit tests

Thirty-nine JavaScript cases in four files, run with `node --test tests/<file>`
(playscenes have their own files, [below](../petz/testing/playscene-editor.md#playscenes-in-local-files)):

| File | Cases | What they establish |
| --- | --- | --- |
| `browser-local-files.test.mjs` | 23 | A skin is recognised by its bytes whatever its name's ending; a picture of another size, depth or compression is refused with its size; an 800 × 600 PNG becomes the skin bitmap. A song is rewritten under the 44-byte header whatever chunks it had, a file that already has that header is kept byte for byte, a data chunk that claims more than the file holds or ends inside a sample frame gives whole frames only, and the port of the original `WaveFile::Load` reads each rewritten form (8 and 16 bit, mono and stereo, 8,000 to 48,000 Hz) from the game folder as plain PCM. Compressed, float, 24-bit, six-channel, 96 kHz, empty, over-long, over-large, truncated and many-chunk files are refused with their codes. A playscene made in the Editor is recognised by its bytes, read whole and placed in Playscenes under a name the game can use; a cut, miscounted, wrongly pictured or soundless one is refused under the sentence for its reason, and the Local Files store never takes one. Modules (the game's own playscenes among them), a pet, a program, archives, a mod pack and unknown files are refused by what they are, also under another kind's name. Names: no path parts, the game's ANSI characters, 100 characters, never `mod_`. A stored file must already be exactly what the window stores. At a start the files enter their folders over the real virtual filesystem, one named like a game file takes its place, and the folder lists one file per name; a file that fails a check is left out by name while the others load; a store that cannot be opened leaves the game as it is. A skin enters, is replaced in and leaves a running game; songs and files named like a game file do not. The Playscenes folder lists the game's stored playscenes as the player's and the rest of the folder as the game's, and mounts or syncs nothing. Backup entries: paths stay inside the two folders (a playscene path is refused there), every file passes the upload checks again, duplicates, sizes, times and counts are checked. The player backup writes and restores the `localFiles` section, checks the fit before the game closes, refuses a backup with local files where no store is given, writes no section without files, stops on a damaged stored file by name, and refuses a backup whose local files were changed. Every refusal code the checks raise, every folder and every note has a sentence in `ui-en.json`. |
| `browser-local-files-menu.test.mjs` | 3 | The row has the place of Select Skinz..., carries `menu.file.local_files` and command 61403, asks the page and never sends a native command; where Local Files is hidden, disabled or has no window, Select Skinz... stays in the menu and sends the original command; with Select Skinz... hidden or disabled by a deployment Local Files... keeps the place; with both hidden neither row nor a stray separator remains. |
| `browser-local-files-reopen.test.mjs` | 7 | The page's own wait before it opens the window again after Reload game (`reopenLocalFiles` of `native-application-page.js`, run over the test's frame queue and clock): the start hands the place to that wait and to nothing else, and the window's module is asked for at once; the window is not opened at the start, nor on any of 200 frames while the tick stands and the game area is inert, nor when the game area answers before an update has run, and is opened once, with its place, on the first frame that finds the tick moved and the game area not inert; a tick that moved while the game area is inert waits for the end of that; the game area the real save boundary (`browser-native-save-boundary.js`) makes inert for a task is the one the wait reads; without any of it the window opens 30,000 ms after the start and not at 29,999; a game that failed, is closing or closed gets no window and the wait ends; a snapshot that has no tick yet gives no start value. |
| `browser-remote-audio-long.test.mjs` | 6 | In the worker runtime a stereo sound of more than three million samples crosses to the page in pieces of 1,048,576 samples, each message far below the shared slot, with posted or called messages and queued or immediate copies; the page buffer equals the worker's sample for sample and is copied once; a sound of the game's own length still crosses in one message. |

The store's transactions run against real IndexedDB in the browser check; the unit
tests use a recording store.

### Browser check

`tests/petz/check_browser_local_files.py` builds the fixtures and carries one browser
profile through the stages with real menu, mouse, keyboard and touch input, then a
second, fresh profile:

1. **No local files.** The start requests no `browser-local-files-*` module and
   sets no key. The window opens from File > File Manager... on Petz, its first
   folder (empty in this profile; [its own check](#local-files-the-petz-folder)); Music lists the
   game's songs as game files; Delete, F2 and Enter on one say that game files
   cannot be changed. Each breed folder, Palettes, Toyz and Clothes describes
   the files it accepts and lists the game's own files with their checkboxes.
   The Pigz and Bunnyz switches are described below. In this profile the Playscenes folder lists the game's
   sixteen scenes and says that an added playscene is in Go To at once. The folder and file lists
   answer the arrow keys, Home and End, Tab stays inside, Escape closes.
2. **Twenty-one files at once.** A BMP skin, a PNG skin and three songs are placed
   (the PNG as a BMP, a song with an editor's extra chunk as a cleaned WAV); sixteen
   others are refused, each with its code and a sentence: a 64 × 64 picture, float
   and 96 kHz audio, a truncated WAV, an MP3, a breed, a toy, clothes, a playscene
   module, a file that has only the Editor's header (a damaged playscene), a
   program, a ZIP, a mod pack, a text file, a 33 MB
   file (refused before it is read) and a damaged pet. The skins are in the running
   game's Skinz folder at once. The Case's skin is then chosen in that folder: a
   click on a skin's box ticks it and the Case loads it (47 frames, pixels that
   differ from the default's); a click on the ticked box changes nothing and says
   the Case always wears one skin; Space on `Default.bmp` brings the default frames
   back; a double click and a click on another box tick two more; exactly one row is
   ticked each time. The songs are not in the running game and their rows
   say "(after reload)".
3. **Replace, rename, download, drop, delete.** A song named like one of the
   game's asks first; Skip stores nothing, Replace stores it and the running game
   keeps its own bytes. The same for a file named like the Case's `Default.bmp` and
   for one of the player's own. F2 renames with Enter; the name of a game file, a
   forbidden character, a taken name and `mod_` are refused; a renamed skin is
   renamed in the running game. Enter downloads the cleaned WAV (44-byte header, the
   same samples); Download gives a skin's exact bytes. A file dropped on the window
   is added. Delete asks (while the question is open, Reload game is greyed with
   "Answer the question above first." beside it); Escape keeps the file and the
   window; Delete, Enter removes it from the store and the running game.
4. **Reload game.** It is pressed in Music with `Rainy Day.wav` chosen and the
   line about the dropped skin listed; Reload game stands at the left of the bottom row (the
   window has no Close button). Once the game is ready the window opens again by
   itself on Music, that row chosen and focused, the list scrolled as it was and the
   line kept; it is closed, and the start requested the three start-up modules and
   the reopened window its own. Every plain reload of the check (stage 5, the fresh
   profile's first start) asserts that the window stays closed. The game area takes
   no input while the game is in the task of its own that the first update of a
   start without a pet out is. A script the check installs in every page records,
   when the window is first attached, whether it or an ancestor of it was inert and
   how many inert periods of its ancestors had ended by then, and, when the
   keyboard first reaches a row or a folder of the window, how long after the
   attaching that was and how many times an ancestor had become inert in between.
   Once the reopened window has listed its files the check asserts, after every
   Reload game of the check (this stage, the later ones and the two phone sizes),
   that it was not inert when attached, that an update has run, that it answers,
   that the keyboard reached a row or folder and is on the chosen row (on the
   chosen folder where no row is chosen), and in this stage, whose start builds
   the Adoption Center, also that one inert period had ended before the window was
   attached and that none began before the keyboard was on the row. It then reads what the window shows while no ancestor is inert,
   presses Escape, and does both again if the window did not close because a later
   task of the game's began in between; it then requires the window to be closed
   ([the reopened window waits for the game](#local-files-the-reopened-window-waits-for-the-game)). Songz holds the game's songs plus the player's; the game's `Blinky.wav`
   and `Skinz\Default.bmp` are the player's bytes; the Case still has the chosen
   skin. The Music Box is taken from the Case with the mouse and the Jukebox plays,
   through the game's mixer, a 16-bit 44.1 kHz stereo song, an 8-bit 22 kHz mono
   one, the replacement, and a song named `LoveLocal`, which the box treats as a
   romance song and the others not.
5. **Reload; damage.** After an abrupt reload everything is still there. One byte of
   a stored song is changed in IndexedDB: the next start runs, a notice says a local
   file was left out, the song is absent, the others present, and the window marks
   the row "left out (code stored)"; it is deleted.
6. **A 20 MB song and the backup.** A 119-second 44.1 kHz stereo song is added.
   File > Back Up... carries the six local files; the notice names their number and
   size; the ZIP holds them byte for byte under `Local Files/`.
7. **A fresh profile.** It restores that ZIP: the store holds the six files, Songz
   has the songs, the two replaced game files are the player's bytes, the Case has
   the skin (the restored settings name it and the restored file is there) and the
   Jukebox plays the 20 MB song and another.
8. **The originals come back.** The two replacements are deleted (the question says
   the game's own file comes back); the running game still has the replacement;
   after Reload game both files are the game's own bytes again.
9. **Phone sizes.** At 390 × 844 and 844 × 390 with touch the window lies inside the
   screen without horizontal overflow; its close button, every button and row and
   the rename box are at least 44 pixels high, Reload game is 44 pixels,
   the chosen row and the rename box are in view without scrolling, and Reload game
   by touch opens the window again on Music with the same row chosen and the list
   scrolled as it was.

**Results (Edge headless with `--disable-gpu`).** The check passed all
nine stages on the worker runtime and on the main thread. Measured in those runs with the
20.0 MB song:

| | Worker | Main thread |
| --- | --- | --- |
| Adding the song (read, check, rewrite, store) | 0.9 s; page not answering for at most 0.25 s | 1.0 s; 0.28 s |
| Back Up of the six local files (23.0 MB ZIP) | 0.7 s; 0.28 s | 0.8 s; 0.34 s |
| Restore into a fresh profile, with the game's close, reload and start | 21.5 s | 15.7 s |
| From choosing the song in the Jukebox to the mixer playing it | 2.0 s; page not answering for at most 0.03 s (the samples cross in pieces) | 0.3 s; 0.21 s |

**Checks re-run with the change, each on both runtimes:** `check_browser_settings_backup`,
`_native_music_box_tracks`, `_native_import_skin`, `_game_top`, `_mobile_game` and `_mods`
passed, as did `_mobile_native_pickers` and `_sound_options` (no runtime choice).
`_native_photo_formats` passed on the main thread and on the third of three worker runs:
one worker run failed in the shared start helper (the page's session was read before
it existed) and one because the check's allowance for the original Postcards leak
(under 300,000 bytes) depends on the size of the photo it browses (a 165 KB photo
leaves 336,752 bytes); neither path runs Local Files code. `check_browser_native_uploads`
stopped on both runtimes at its Back Up notice, which it expected to end "0 photos and
3 uploaded files." while the notice has also named the game settings since the
settings section was added. All three are corrected in the checks. The Node suites of
the modules this change edits (menu, page, pickers, player backup, worker host and
bridge, Mods boot and runtime, audio graph and remote objects; 273 cases, one
skipped by its own condition) and `tests.petz.test_server` with `tests.petz.test_mods_config`
(98 Python cases) pass.

Screenshots of the window in each state, the Case with a local skin and the Jukebox
are written beside `evidence.json`. Every browser is headless with `--disable-gpu`.
Run once per runtime with a new output folder:

```powershell
python tests/petz/check_browser_local_files.py --runtime worker --out <new folder>
```

Not covered: real phones (touch is checked in desktop Edge at phone sizes), other
browsers, the browser's own storage running out, two tabs changing the store at the
same time, and how a song of the largest admitted size (64 MiB of samples) sounds
or performs.

### The Case's skin, one window size, Pigz and Bunnyz, Music's check boxes

The same files and check also cover what the window gained after its first version.

The [item import tests](../../tests/petz/browser-item-file.test.mjs) cover
Petz 4 and Petz 5 sources, version labels, ID conflicts, visual changes and
invalid modules. The [browser check](../../tests/petz/check_browser_asset_editor.py)
adds a toy and a garment with new IDs, reloads the game and searches both
closets for their thumbnails while checking that the originals are still listed.

The pig and bunny breeds (`.pig`, `.bunny`) have folders of their own. In the unit tests
the Pigz and Bunnyz folders
list what the virtual file system holds with the pigs-and-bunnies switch off
(nothing; `Pig.dog` and `Bunny.cat` are in Dogz and Catz) and on (`Pig.pig`,
`Bunny.bunny`); a skin is accepted exactly where the Case's loader accepts a file
(rows either way up, anything after the pixels, at most 16 MiB) and refused for a
wrong plane count, pixel offset or missing pixels; the switched-off list keeps only
plain lower-case names of folders that can be switched, at most 2,048, and the
Enchanted Box's three tunes stay on; the list is one `petz-port.` settings key that
an unreadable value leaves empty; a starting game leaves switched-off songs out of
Songz (the game's own and the player's, by name), keeps what it needs, still lists
the game's files for the window, and with nothing off leaves the folder as it is.
`tests/petz/browser-game-reset.test.mjs` still passes with the key added to Reset.

Browser check (`tests/petz/check_browser_local_files.py`), added to the stages above:

- **The File menu.** It has Local Files... and no Select Skinz...; in Skinz the
  window has `Default.bmp` ticked and no Use for the Case button (the box chooses).
- **One size.** The window's rectangle and its Reload game button's are recorded for each
  of the ten folders and with a status line, then with upload results and the
  reload notice showing, with a skin ticked and with songs switched off: always
  760 × 579 with Reload game at the same place, with the
  [storage summary](#local-files-the-storage-summary) below the usage line. At 390 × 844 it is 358 × 734 and at
  844 × 390 it is 480 × 336, again the same for every folder and with a skin ticked. Without the summary the window
  was 760 × 517.
- **One line.** Every row of every folder is 15 pixels high (44 at the phone sizes),
  no cell wraps, no name of the game's 169 toys, 196 clothes, 16 breeds of each kind,
  16 playscenes and 19 songs is cut, and the header's columns start where the rows'
  do.
- **Pigz and Bunnyz.** With both animals off (the check server's default) each
  folder lists its one row (`Pig.pig`, `Bunny.bunny`), unticked and "Game file",
  while the game's Dogz and Catz folders hold `Pig.dog` and `Bunny.cat` and the
  window's Breeds: Dogz and Catz do not list them. Ticking the pig updates
  adoption immediately and stores `petz-port.pigs`. The bunny stays unticked.
  The check restarts the game, uses Space to untick the pig and enables the
  bunny under its own key.
- **The Case's skin.** As described in stage 2 above; after Reload game, an abrupt
  reload, and a restore into a fresh profile the Case still wears the ticked skin.
  At the phone sizes a skin is ticked by tapping its box.
- **Music's check boxes.** Everything starts ticked and no key exists. A game song
  is unticked with its box and one of the player's with Space: the rows turn grey
  and add "(after reload)" (the column never says "off": the box shows it), the
  key lists the two names, the running game keeps
  its songs and nothing is deleted. A tune a toy plays stays ticked with its reason.
  After Reload game the Songz folder and the Jukebox lack exactly the two songs.
  They are ticked again ("(after reload)", the key is gone) and are back after
  the next start. A song switched off before Back Up is off in the fresh profile
  after Restore (the key came with the settings) and is switched on again there.

`tests/petz/check_browser_mods.py` chooses a pack's skin the same way: the pack's skins
are rows marked "From a mod" in Skinz, ticking one puts it on the Case, the pack is
protected as before while its skin is worn, and a picture from this device is added
through Upload... and lives in Skinz instead of `C:\Uploads`.

**Results.**
`check_browser_local_files` passed all twelve stages on the worker runtime and on the main thread. With the
change, each on both runtimes: `check_browser_mods`,
`_local_files_playscenes`, `_settings_backup`, `_game_top`, `_jukebox_layout`, `_native_import_skin` and
`_native_music_box_tracks` passed every step. `check_browser_game_reset` asserts that Sound Options has no Apply
button (every change is live at once). The three Local Files Node files and the suites of the other modules the
change edits (menu, page, pickers, player backup, worker host,
Mods boot and runtime, reset, playscene files) pass.

Not covered: `local_files.switch` hidden or disabled in a browser (read in the code
only); a deployment that disables rather than hides Select Skinz, in a browser (Node
test of the menu only). The boxes of playscenes, toys, clothes and breeds are in
[Local Files: switching off what the game offers](#local-files-switching-off-what-the-game-offers).

### Local Files: the reopened window's focus

Stage 4 of `check_browser_local_files.py` failed in both runtimes, some runs and
not others. Soon after every start (0.15 s to more than 0.85 s after it in the
runs traced) the game runs one native task under its save boundary
(`browser-native-save-boundary.js`), 2.6 to 4.4 seconds long on this machine at
85 to 100 % processor load, and for that time the game area, with every window in
it, is inert. The page then reopened Local Files as the game started (it now
waits for that task to end,
[below](#local-files-the-reopened-window-waits-for-the-game)), so the window's
requests for the focus fell inside that time by chance: the browser refused them,
and when the task ended the boundary gave the focus back to what had it when the
task began. A one-off probe (every `focus()`
call with its caller, every focus event and every change of `inert`, logged from
the page) showed the three outcomes before the change:

| The task began | Focus once the task had ended | Seen |
| --- | --- | --- |
| before the window opened | the game's picture; Escape did not reach the window | main thread |
| between the window's first focus and its focus on the row | the window's frame, not the row | worker |
| after the row had the focus | the row (the boundary gave it back) | worker |

The window (`web/petz/browser-local-files-panel.js`, the end of `open()`) now looks
again each animation frame while an ancestor of it is inert and, on the second
frame that finds the game area answering, takes the focus on the chosen row (or
the chosen folder, for a window that is not a reopened one) unless something
inside the window already has it. After the change the probe showed, on the main
thread with the task begun before the window opened, the boundary giving the
focus to the game's picture and the window taking it on the row 150 ms later, and
Escape closing the window; on the worker the row had the focus before the task
and got it back.

The check read the focus 0.45 seconds after the window was drawn and pressed
Escape, which fell inside the task whenever it had begun: it now waits for the
game area to answer, as stage 4 describes; what it asserts is unchanged. With
both changes the whole check passed twice on the worker (468 s and 410 s) and
twice on the main thread (402 s and 388 s), Edge headless with `--disable-gpu`,
the machine at 67 to 100 % processor load from other work. `check_browser_intro_next.py` (Local Files from the Welcome page and
before Run) passed on the worker (190 s) and the main thread (144 s) with the
change, and `check_browser_panel_under_dialog.py` on the worker (125 s) and the
main thread (93 s).

Limits: two passing runs of the whole check per runtime, of a fault that depended
on timing; the worker case in which the task begins between the window's first
focus and its focus on the row was seen before the change and not again after it,
so there the correction rests on the main-thread trace of the same code. The
other Local Files checks (`_petz`, `_playscenes`, `_switches`, `_hosts`), which
use the same reopening, were not re-run. A window that is redrawn while the game
area is inert, after it had the focus, is not covered: the boundary then has
nothing to give the focus back to. The game's task after a start is the first
update, which builds the first scene (the next section).

### Local Files: the reopened window waits for the game

After Reload game the page opens the Local Files window again only when the game
is ready ([File > File Manager](../interface/local-files.md#file--file-manager), Reload game). The
game was given no new signal for it: the page reads two things it already sees
in both runtimes.

- **An update has run.** `application.snapshot().tick` (the shell's `field368`)
  moves when an update updates the world. A start's first update first changes to
  the scene the start asked for (`native-world-update.js`
  `transitionOrPauseTask`). Where that fetches the room's files (load on demand:
  the Adoption Center, where a game without a pet out starts) the update is a
  native task under the save boundary, seconds long, and the tick stands until
  the update after it; a game that starts in the room it was left in, with a pet
  out, has its files already and no such task. The page's progress line
  ("Building ...") ends on the same reading. On the worker runtime the page reads
  the snapshot the worker posts every 50 ms.
- **The game area is not inert.** The save boundary sets `inert` on the game
  area for the time of a task (`browser-native-save-boundary.js`); on the worker
  runtime the worker sets it on the page's element through its page proxy, so
  the page reads the same property.

`reopenLocalFiles` (`web/petz/native-application-page.js`) looks at each animation
frame from the start and opens the window on the first frame that finds the tick
moved and the game area not inert. It opens it regardless 30 seconds after the
start (`LOCAL_FILES_REOPEN_WAIT_MS`; the window's own waiting for the game area,
[above](#local-files-the-reopened-windows-focus), then gives it the keyboard),
and not at all once the page's phase has left `playing` (a failed start, a
closed game). The window's module is fetched when the wait begins, and that one
load is the load the window uses. On the main-thread runtime, with the module
fetched at the opening the window was attached 0.76 s after the tick moved, and
with it fetched during the wait but imported a second time at the opening
0.39 s after: a second `import()` of a loaded module is answered through
further tasks of the page, which wait behind the game's first updates. Every
other opening of the window (the File menu, the Welcome page's Files button,
before Run and after Close) is as it was.

A one-off probe (the page's phase, the
tick, the progress line, every change of `inert`, the window and the focus,
sampled every 10 ms from the page's load) gave these times in milliseconds from
the page's load, Edge headless with `--disable-gpu`. "Tick moved" is the first
sample that shows it.

| Runtime | The start | Build | Machine load before the run | Game area inert | Tick moved | Window attached | Keyboard on the chosen row |
| --- | --- | --- | --- | --- | --- | --- | --- |
| main thread | Adoption Center | before | 56 % | 11,366 to 13,453 | 13,571 | 11,342 | refused at 11,383; 13,567 |
| worker | Adoption Center | before | not read | 20,582 to 24,748 | 25,016 | 20,557 | refused at 20,607; 24,771 |
| main thread | Adoption Center | now | not read | 17,748 to 21,994 | 22,204 | 22,185 | 22,960 |
| worker | Adoption Center | now | 96 % | 25,502 to 29,309 | 29,952 | 29,955 | 30,370 |
| main thread | Family Room, a pet out | now | not read | never | 12,603 | 12,744 | 12,925 (the folder: no row was chosen) |
| worker | Family Room, a pet out | now | 94 % | never | 63,711 | 63,721 | 65,466 (the folder) |

Other work loaded the machine throughout (53 to 96 % where it was read). The
window is now attached 0.19 s (main thread) and 0.65 s (worker, at 96 % load;
0.31 s in an earlier run of the same wait) after the game area stops being
inert: the time of the first update that follows the scene's building. From
its attaching the window's frame has the focus, and the
keyboard reaches the chosen row once the window has read its store and asked
the game what it holds, as at every opening: 0.15 to 0.78 s later in the runs
with a chosen row.

- Node, `tests/petz/browser-local-files-reopen.test.mjs` (7, in the
  Unit tests table above): the page's own function over a frame queue
  and a clock of the test's, with the real save boundary for the inert game area.
- Browser, `tests/petz/check_browser_local_files.py`, the whole check with the
  assertions stage 4 describes: main thread passed in 427 s (machine at 32 %
  before it), worker in 680 s (87 %). In both, at stage 4 the window was attached
  with no inert ancestor after one inert period had ended, and the keyboard was
  on the chosen row 582 ms (main thread) and 232 ms (worker) after the attaching
  with no inert period in between.
- Other checks with the change, both runtimes:
  `check_browser_intro_next.py` (Local Files from the Welcome page and before
  Run) and `check_browser_local_files_petz.py`, whose stage 7 is
  a Reload game with the window opening again on Petz, passed.

Limits: one passing run of the whole check per runtime with these assertions.
The 30-second opening was exercised in Node only, and so was a game that fails
or closes during the wait. The wait runs on animation frames: in a tab that is
not shown it ends when the tab is shown again (not tested). A task of the
game's that begins after the window has opened (an autosave) still makes the
window inert for its time; none was seen between the attaching and the
keyboard's reaching the row. That a start's task is the scene change with its
fetch of the room's files was read from the code and agrees with the probe (the
progress line reads "Loading Adoption Center..." and then "Building Adoption
Center..." through the inert period, and a start in the saved room has none);
the task was not traced inside the game.

### Local Files: the Petz folder

[File > File Manager](../interface/local-files.md#file--file-manager)' first folder lists the player's
pets, imports pet files of every game File > Import From knows, downloads a pet's
saved file and deletes a pet for good (the removal Cheat Options' Delete pet... had).
Every pet file the tests use is built by the test: synthetic Petz 5, Petz 3/4 and
Petz II pets in the Node tests, and in the browser check pets adopted through the
public UI, a Petz II cat as the native import tests build one, a Catz 1.0 cat's INI
and a Dogz 1.0 dog's folder.

Node (`node --test tests/<file>`):

| File | Cases | What they establish |
| --- | --- | --- |
| `browser-local-pet-files.test.mjs` | 6 | A pet file says by its bytes which game wrote it: Petz 5 (the rehoming reader), Petz 3 or Petz 4 (one format; a pregnant cat and a mother with her dependent newborn and its picture read too), Petz II, a Catz 1.0 INI, a Dogz 1.0 `dogz.ini` and its `saved.lnz` (colours, not a pet alone); bitmaps, sounds, programs, text and other INI files are not pets. Every truncation of a Petz 3/4 or Petz 5 pet, bytes after the pictures, a damaged header checksum, an empty name, a huge count, a Petz II file of another size or with a bad checksum and an INI with the game's section that names no pet are refused with the reader's reason and the game (`pet-damaged`), never thrown otherwise; a `.pet` no game wrote (an unknown version mark, or too short) is refused (`pet-unknown`), never guessed. The animal comes from the breed file's folder (the pig and the bunny also as `Pig.dog` and `Bunny.cat`). The game's side lists the files of Adopted Petz over the real virtual filesystem, links a file to a roster pet only by the pet's name and saved GUID (a copy of an older pet is not linked), reads a file only by its name in the folder (never a path), and deletes only a pet of this game, with the removal's refusals as the window's codes. |
| `browser-local-files.test.mjs` | +1 assertion block | Petz uses separate pet storage and backup. Its checkbox keys are accepted in the switched-off list. |
| `browser-local-files-menu.test.mjs` | 5 | File > Import From leaves the File menu wherever Local Files can be opened and stays (with its six rows) where it is hidden, disabled or has no window; each game's import has its row's keys (`menu.file.import_from.<row>`, its command, and `toolbar.import_pet` for Petz 5); Delete keeps `menu.options.cheat_options.delete_pet`. |
| `native-import-any-petz.test.mjs` | 14 | A row sent with its file already chosen runs without dialog 168 (see [Import From](../petz/testing/adoption-and-pet-files.md#import-from)). |
| `browser-cheat-neglect-panel.test.mjs` | 6 | Cheat Options has no Delete pet... any more. |

Browser: `tests/petz/check_browser_local_files_petz.py --runtime main|worker|both --out
<folder>` serves three deployment settings in turn on one origin (so the profile
keeps its pets): plain, one that hides Import From > Petz II... and disables Catz
1.0... and `menu.options.cheat_options.delete_pet`, and one that hides Local Files.
A fresh profile adopts two cats (the first put away, the second out), then:

1. The File menu has no Import From. The window opens on Petz: the put-away cat's row
   ("<name> the Calico", Cat, its size, In the Case) and the out cat's ("... the
   Siamese", Out in the game), the file name as tooltip, a switch for each pet, one line each,
   the column headed Where; the window has one size in Petz, Skinz, Music and
   Playscenes alike.
2. A Petz II cat added while a cat is out: the game's "Put Petz Away" message lies
   over the window, which is veiled and inert under it and stays open; the line says
   the pet was not imported.
3. Download gives the out cat's saved file (a Petz 5 file under its own name). Delete asks
   with the former cheat's warning, inside the window and without changing its size;
   Cancel and Escape change nothing; Delete removes the cat from the room, the roster
   and the saved pets.
4. The Petz II cat again: the game's sex question (dialog 171) over the window,
   Female, and the cat is in the Case ("imported from Petz II"); no dialog 168.
5. The toolbar is Upload..., Download, Rename and Delete (Upload is the one way in).
   A Catz 1.0 cat's INI uploaded runs the Catz 1.0 import with the file already
   chosen: no dialog 168 and no picker, dialog 171, "Petz Imported", "imported from
   Catz 1.0". A Dogz 1.0 dog's three files uploaded together are one import (dialog
   171, "Petz Imported", one line).
6. The downloaded Petz 5 file uploaded again: "Imported (after reload)" with the
   reload notice; Delete and Download are greyed and the Delete key says why; F2 says
   a pet keeps its name; a cut copy (`pet-damaged`, naming Petz 5), the same name
   again (`pet-exists`), a lone `saved.lnz` and a lone `dogz.ini` (`dogz-companion`:
   add the two together), a `.pet` with a version mark no game writes
   (`pet-unknown`) and a Catz 1.0 INI that names no cat (`pet-damaged`, naming Catz
   1.0) are refused with their sentences.
7. Reload game: the window opens again on Petz; the five pets are in the Case.
8. At 390 × 844 the window is inside the screen, its buttons and rows are at least 44
   pixels high, all rows one height, and the window one size in Petz, Skinz and Music.
9. The restricting deployment: a Petz II file and a Catz 1.0 file are refused
   ("Importing Petz II pets is turned off in this game.", the same for Catz 1.0),
   Delete is greyed on a pet and the Delete key is refused (`pet-delete-not-allowed`).
10. The deployment that hides Local Files: the File menu has Import From again.

Screenshots of each step (desktop) and of the folder at phone size go to
`<folder>/<runtime>/`.

**Results.**
`check_browser_local_files_petz` passed all ten stages on both runtimes. With the change, each on both runtimes:
`check_browser_local_files` (every stage; the reopened window now also fetches `browser-local-files-pets.js`, the
Petz folder's game side), `_native_import_from`, `_native_import_legacy` and `_native_special_breed_case_icon`
(their pet files through Upload), `_cheat_neglect` (the delete through the Petz folder),
`_local_files_switches`, `_local_files_playscenes` and `_native_menu_dismissal` passed, as did
`check_browser_native_application_page --import-pet` (worker; main thread with `--skip-pregame --fps 40`) and
`check_browser_application_entry`. `_local_files_switches` can stop at its stage 5 on
opening File > File Manager... when the menu item is not there yet after a scene change; it passed when run again.
`check_ui_availability_browser` stops before its Import From step for reasons outside this change: with its
TestStore the page shows Run after about 9 to 10 seconds (it loads about 1,260 modules statically, through
`browser-frame-rate-setting.js` and `browser-frame-motion.js`), while the check waits 5 seconds, and with a longer
wait it stops at `window.close`, a control the page no longer draws; the rule it would check (toolbar.import_pet
removes the Petz 5 row from a menu without Local Files) is `ui-availability.test.mjs`'s. Node: the Local Files
files, the cheat panel, neglect panel, cheat options and cheat pets suites, the menu platform and UI availability,
the shell strings, rehoming, pet persistence and player backup suites, the suites that run the cheats, the imports
and the pigs and bunnies in the native world (`browser-cheat-*-original`, `native-import-any-petz-original`,
`native-import-legacy-petz-original`, `native-pigs-bunnies`; 40 cases), and `tests.petz.test_server`,
`tests.petz.test_runtime_config` and `tests.petz.test_browser_cheat_neglect_runtime` pass.

Not covered: a Petz 4 pet imported as one by Upload where only the Petz 4 row is allowed (read in the code, not run);
a Dogz 1.0 dog whose files are dropped from two folders at once; the refusal of a mother caring for a newborn and of
a game window being open at Delete (the game's codes are checked in Node, not driven in the browser).

### Local Files: switching off what the game offers

The check boxes of the Playscenes, Toyz, Clothes, Breeds: Catz and Breeds: Dogz
folders switch off an offer and never a file ([File > File Manager](../interface/local-files.md#file--file-manager),
[storage](../interface/local-files.md#how-local-files-are-stored)); the boxes of Breeds: Pigz and Breeds: Bunnyz
are each animal's adoptable choice ([below](#local-files-plain-words-reload-game-the-whose-column-pigs-and-bunnies)).

Node, `tests/petz/native-content-switch.test.mjs` and
`tests/petz/browser-local-files.test.mjs`:

- a game path names its folder of the window and its file, whatever its case and
  root; other folders (Pigz and Bunnyz among them) are not switched;
- a deployment rule can be decided while the game runs (`hiddenNow`): the exact key
  is asked, hidden implies not allowed, and Go To's overflow list reads the same
  rule;
- an unticked room is a hidden Go To row at once and a room the game needs never
  is; a new list replaces the old one;
- a breed that is off is never drawn: the rows that are on share the draws evenly,
  and none comes when none is on;
- whatever is unticked, a starting game finds every file of every folder whose
  boxes switch off an offer (the property that makes a saved game load).

`tests/petz/native-clothes-closet-filter.test.mjs`, the adoption menu, application
messages, world admission and rehoming suites run unchanged with nothing switched
off.

Browser, `tests/petz/check_browser_local_files_switches.py --runtime worker|main --out
<new folder>`: one profile, production page, own server, headless without GPU. The
check makes what it needs (two playscenes from `tests/petz/playscene-fixture.mjs`, an
adopted pet, a garment put on it).

| Stage | What is done | What is asserted |
| --- | --- | --- |
| playscenes | Kitchen and a playscene of the player's are unticked (box, Space) | every row started ticked; "is off: Go To no longer shows it"; no reload notice; the stored list; the window's size and one-line rows unchanged; Go To's rows, Custom Scenes and the Vase sender's rooms lack exactly those two; the Area catalog and the folder's files are unchanged; the Adoption Center, Family Room and Nursery answer "stays on"; the room the player stands in and the player's playscene that holds a toy are refused with their sentences; ticked again, the rows are back |
| toys | Tulip Seeds is unticked; the Music Box, lying in a playscene since stage 1, is tried | the Case's rows are unchanged and its shelves lack the toy at once; another toy is dragged out of the shelves as shown; the Music Box is refused ("One of these is out in the game"); ticked again, the shelf cell is where it was |
| clothes | a pet is adopted, taken to the Salon and dressed in the Pink Sweater by the mouse; another garment is unticked | the sweater is refused ("A pet that is out is wearing it"); the closet's rows are unchanged, its view lacks the other garment and no cell shows it; the pet stays dressed; ticked again, the closet has no view |
| breeds | in the Adoption Center the adopted pet's breed is tried and another breed unticked | the pet's breed is refused; Pick A Pet's rows lack exactly the unticked breed and keep their command IDs; no draw of Random or a stray gives it; the breed catalog is unchanged; ticked again, the menu is as before |
| everything-off | the stored list is written with every file of every breed, toy, clothes and playscene folder, as a restored backup would bring it, and the game is closed and started again | the game starts with no error or notice; the pet comes out of the Case (its breed is off) wearing the sweater (off); the Music Box (off) lies in its playscene (off); the Case offers no toy; Go To has only the Adoption Center and the Family Room of the rooms; no draw gives a breed; every folder has the files it had and the catalog is unchanged; the window shows the kept rooms ticked and everything else off, with no reload notice; one room is ticked back in the window; with the list removed everything is offered again |
| first-breed-store-moved | a breed and its palette are put in the first breed store (IndexedDB `petz-custom-breeds.v1`) as an earlier version kept them, and the game is started again | the Local Files store holds both, that database is gone, `petz-local-files.breeds-moved` is set and the start-up keys count the files; the game holds the breed with its palette at that same start and the Catz row says "Yours, palette HexPal" |
| pigs-and-bunnies | the pig alone is ticked and the game started again; the pig is unticked (Space) and the bunny ticked, and the game started again; a bunny is adopted through Pick A Pet, Adopt Now and the original dialogs | pig only: the game's value is pig on and bunny off, Pigz holds `Pig.pig`, Bunnyz nothing, Dogz no `Pig.dog`, Catz still `Bunny.cat`, and Pick A Pet offers exactly the rows it offered before plus the pig; bunny only: the reverse; the two stored keys follow their boxes; with the bunny adopted its box is refused ("One of your pets is a bunny, so bunnies stay adoptable.") and stays ticked |

Results: both runtimes pass every stage.

### Local Files: the Hosts folder

The Hosts folder lists the hosts that visit the game's rooms and its boxes switch
off a host's visits ([File > File Manager](../interface/local-files.md#file--file-manager),
[storage](../interface/local-files.md#how-local-files-are-stored)).

Node:

- `tests/petz/browser-local-files.test.mjs`: the folder is the last of the table, takes
  no files and has no backup path; the game's side lists the twelve hosts in the
  game's order of rooms, each under its LnZ name with its room and breed, and not
  the playscene files of the folder whose path it shares; each name is one the
  switched-off list keeps; the window's words for the folder.
- `tests/petz/native-content-switch.test.mjs`: a host that is off is asked by its LnZ
  name whatever its case; its box is never refused; a playscene's path still names
  the Playscenes folder.
- `tests/petz/native-room-host-list.test.mjs`, with Arabia's own arguments and fixed CRT
  samples: with one host off the room makes the other in its place, for a drawn
  cat and a drawn dog, and the number of draws is the original's; with nothing off
  the drawn host is made; with both off none is; a Catz game has no dog host to
  come instead; with Most hosts at once at 2 and the other host already here none
  comes; a Dogz game has no cat host to come instead; a drawn host that is here
  flips to the other only when that one is on; a called host that is off does not
  come, and a called host that is on comes whatever the other's box says. A
  second case reads each room's own source and asserts that it hands
  CreateHostCharacter the breed id and LnZ name the folder lists for it (a name
  that differed would make a box do nothing).
- `tests/petz/browser-cheat-hosts.test.mjs`: Call lists only the hosts that are on; a
  call for a host unticked since the list was read is refused as changed; when
  nothing is left to call only because of the boxes (both off, or the other off
  with one host here below the most at once) the reason is `localFiles`.
- `tests/petz/browser-host-about.test.mjs`: About Host adds its "Switched off" line to
  an unticked host's group and to no other.

Browser, `tests/petz/check_browser_local_files_hosts.py --runtime worker|main --out
<new folder>`: one profile, production page, own server, headless without GPU, no
pet. Arabia's own visits are used (its RunUpdate and MakeHostCharacter) with
`world.acceptNativeHostCharacterRolls`: the two arrival draws are accepted and the
species draw is the game's own.

| Stage | What is done | What is asserted |
| --- | --- | --- |
| folder | the Hosts folder is opened | twelve rows in the game's order of rooms, by room and breed, tooltip the LnZ name, type Host, no size, "Game host", all ticked, none waiting; Download, Rename and Delete are off and the Delete key says a host is part of its room; the window's size and row height equal the Toyz folder's |
| one-off | Arabia's Siamese is unticked; Arabia is entered six times | "is off: this host no longer visits", no reload notice, the stored list and the running game hold the choice; each of the six visits brings the Mutt; Call offers only the Mutt |
| both-off | the Mutt is unticked too; the player waits in Arabia | no host in 45 seconds (at least 300 updates); Call offers nothing, with the reason that the room's hosts are switched off in Local Files |
| on-again | both are ticked in Arabia; with a host in the room the Siamese is unticked | "is on again"; the stored list is gone; a host comes; the box is not refused and the host stays |
| new-start | the game's own close, then a reload | the starting game has the choice and the row is unticked; ticked again, the stored list is gone |

Results: both runtimes pass every stage.On each runtime the six visits with the
Siamese off all brought the Mutt, and with both off no host came (900 updates on
the worker, 903 on the main thread); ticked again, the next visit brought the Mutt
on the worker and the Siamese on the main thread.

### Local Files: breed and palette files

Node, `tests/petz/browser-local-files.test.mjs` (the cases named "breed" and
"palette"), with a breed built from the shipped Calico by
`tests/petz/custom-breed-fixture.mjs`:

- the breed loader's two modules are not part of the Local Files modules: a breed
  or palette file met before they are fetched is refused with `breed-tools`, and
  nothing else waits for them;
- a palette (8-bit, 256 colours) goes to Palettes and is never taken for a Case
  skin; a cut one and one with fewer colours are refused with the palette reader's
  codes and sentences;
- a breed goes to its species' folder; given under another name it is taken under
  the breed's own, and the store and a rename accept only that name; the loader's
  refusals (the game's own file, a number that is taken, the other species' ending,
  a pig's child) pass through with its codes and sentences;
- the start hands the stored breed and palette files to the breed loader (a palette
  that is off is left out, a breed that is off is not), mounts none of them, lists
  them as held by this game and keeps an added breed out of the game's own files;
- the breed loader's start-up key follows the breed and palette files of the store;
- a backup carries them under `Local Files/Catz|Dogz|palettes`; a restore leaves a
  bad breed or palette out by name, restores the rest and says so, while a bad
  song still refuses the backup whole.

Browser, `tests/petz/check_browser_local_files.py` (stages `breed-added` and
`breed-restored-adopted-deleted`, and the backup and restore stages between them):
a Hexcat made from the Calico is uploaded as `Greeny.cat` and kept as `Hexcat.cat`
with the line that says so; a cut palette and a module that is no breed are refused
in the breed loader's words; a rename to another name is refused ("This breed calls
itself Hexcat"); the palette `HexPal.bmp` goes to Palettes; both rows say "Yours
(after reload)" and the window keeps its size; after Reload game the game holds the breed
with its palette, the row says "Yours, palette HexPal", the breed is listed once and
Pick A Pet offers it; File > Back Up carries both files; a fresh profile restores
them, the game holds the breed, and the breed is adopted through the original
dialogs; its box is then refused ("One of your pets is of this breed"), Delete asks
with the question that says the pet is not lost, and after Reload game the game
starts without the breed and keeps the pet's file.

`tests/petz/check_browser_custom_breeds.py` (the breed loader's own check: looks,
adoption, a pet whose breed file is gone, replacement, palettes) stores its files
in the Local Files store and asserts that the first breed store's module is never
fetched.

Results: both runtimes pass.

### Local Files: plain words, Reload game, the Whose column, pigs and bunnies

What the window gained ([File > File Manager](../interface/local-files.md#file--file-manager)):
notes in plain words with a "What files work?" line, a Reload game button that
reopens the window as it was, a Whose column that never repeats what the box shows,
and a box for the pig and one for the bunny in place of General Options' single
switch.

Node:

- `tests/petz/browser-local-files.test.mjs`: Breeds: Pigz and Bunnyz are not offer
  folders (their one row's box is each animal's choice and never an entry of the
  switched-off list, which drops `pigz\pig.pig`); every note, refusal and reload
  reason has a sentence.
- `tests/petz/native-pigs-bunnies.test.mjs`, for both off, pig only, bunny only
  and both on: which files move (`Pig.dog` to `Pigz\Pig.pig` only with the pig on),
  which folders the catalog scan reads, the order of the two special breeds (the one
  that is on first; with both alike the original order), how many trailing Pick A
  Pet rows are left out in each mode (the original's count with both off), the menu
  rows, the genes a pig and a bunny get before mating, the stored choices
  (`petz-port.pigs`, `petz-port.bunnies`; the former single choice sets both, once)
  and whether the roster keeps a pig or a bunny; every gate's source keeps the
  original condition, the worker runtime sends a change on to the page (in code,
  not hidden by a comment), and the Back Yard's castle host comes into the scene
  while the animal picked (pig or bunny) is on.
- `tests/petz/browser-general-options-extension.test.mjs`: General Options has no pigs
  control; its Pets group holds the two neglect protections with Pet autosave
  right below it, and the dialog is 360 by 317 units with OK, Cancel and Help at
  294 (`browser-photo-format-settings.test.mjs` reads the same height).
- `tests/petz/native-content-switch.test.mjs`: a Pigz path is no offer key.

Browser: `tests/petz/check_browser_local_files.py` (the notes' words; the pig and bunny
rows, each box on its own, kept under its own key; the reason beside a greyed Reload
game; Reload game from Music with a row chosen, the window reopening exactly as it
was; Reload game by touch at both phone sizes, a 44-pixel button;
every plain reload asserts that the window stays closed; the Whose column says
"Game file" for an unticked game file and "(after reload)" for a waiting change),
`tests/petz/check_browser_local_files_switches.py` (stage `pigs-and-bunnies`),
`tests/petz/check_browser_general_options_port_settings.py` (no pigs control in General
Options) and `tests/petz/check_browser_classic_panels.py` (General Options without it,
at the desktop and as the phone column).

Results, both runtimes: `check_browser_local_files.py`,
`check_browser_local_files_switches.py`, `check_browser_general_options_port_settings.py`,
`check_browser_classic_panels.py`, `check_browser_options_panels.py`,
`check_browser_mobile_general_options.py` and `check_browser_native_pigs_bunnies.py`
pass. The window is
760 × 517 in every folder; at 390 × 844 and 844 × 390 Reload game is 116 × 44 (these
results were taken while the window still had a Close button beside it), and after Reload game by touch the list is back at the
scroll it had (659 pixels). Node: `browser-local-files.test.mjs` (35),
`native-pigs-bunnies.test.mjs` (8, with `PETZ_GAME_DIR`),
`browser-general-options-extension.test.mjs` (15), `native-content-switch.test.mjs`
(5) and `browser-photo-format-settings.test.mjs` (7) pass.

### Local Files: the deployment's limits

The Local Files restore regressions passed with two store connections sharing one IndexedDB fixture. One connection paused while packing a second Case skin so the other could delete or replace the first. The deletion case restored both original BMPs. The replacement case kept the other tab's BMP byte-for-byte and added the second skin. A codec failure after deletion left neither backup file partially installed. The Local Files limits suite also passed. The ordinary restore path uses the same picture preparation for skins and palettes; the concurrent fixture uses skins.

What changed: how much a player's own files may take together, and how
many there may be, are deployment settings, `PETZ_LOCAL_FILES_MAX_MB` (16 to 4,096,
default 1,024) and `PETZ_LOCAL_FILES_MAX_FILES` (16 to 10,000, default 1,000), in place
of a fixed 128 MiB and 256 files ([deployment settings](../setup/deployment-settings.md),
[the store](../interface/local-files.md#how-local-files-are-stored)).

Python: `tests/petz/test_runtime_config.py` (28 cases, with
`PETZ_CRASH_REPORTS_ENABLED=false PETZ_REHOMING_ENABLED=false`): both defaults, each
key's lowest and highest value, values that stop the server (one under and one over
the range, leading zeros, decimals, words, empty), the environment over the file,
both keys in the public configuration's allow-list, and the example file's lines.

Node, 77 cases in five files, pass:

- `tests/petz/browser-local-files-limits.test.mjs` (6), the store over a small in-memory
  model of IndexedDB (requests in order; a transaction's writes kept when it
  completes and dropped when it aborts; real IndexedDB is the browser check's): the
  bounds follow the page's configuration and are 1,024 MiB and 1,000 files without
  it; a raised total or number lets in a file the defaults refuse (1 GiB and 1,000
  files stored as records); under a total lowered to 16 MB below 18.2 MiB of songs
  nothing is deleted, every song loads, a skin is refused (`store-over`), restoring
  files already there and a rename are not, and after one song is deleted the skin
  is added; the same for a number lowered to 16 below 18 files (`store-count-over`,
  then `store-count` at 16, then added); a 17 MiB song is too large under 16 MB; a
  backup of 18.2 MiB of songs is refused whole under 16 MB, and one of 20 files under
  16 files, before the game closes and with nothing written, and each restores whole
  where the deployment keeps it.
- `tests/petz/browser-local-files.test.mjs` (a backup list longer than the bound is
  refused by its number), `tests/petz/ui-availability.test.mjs` (both keys absent or an
  integer in range; anything else refused), `tests/petz/browser-local-files-menu.test.mjs`
  and `tests/petz/browser-i18n.test.mjs`.

Browser, `tests/petz/check_browser_local_files.py`: the default run checks the usage line
against 1024 MB. `--small-limits` runs a server that keeps 16 MB and 16 files: a
20.0 MB song stored under the default bounds enters the next game (its bytes are in
Songz) and the window says "Yours: 1 file, 20.0 MB of the 16 MB you can keep here.";
a skin is refused with "Your files take more than the 16 MB you can keep here. They
all still work, but nothing more can be added until you delete some."; Back Up
carries the song; once it is deleted the 20 MB song itself is "larger than 16 MB",
sixteen files fit and the seventeenth is refused ("You already have 16 files. Delete
one first."); a fresh profile refuses the backup ("This backup could not be restored:
Its local files take 20.0 MB together, and this game keeps at most 16 MB of them.
Stored pets, playscenes and photos were not replaced."), keeps running and stores
nothing. Results: both runs pass in both runtimes

Memory: a one-off script (not a project
check) runs the worker runtime in headless Edge with `--disable-gpu`, at 390 × 844
with touch and a device scale of 3, in an on-disk profile, and reads Windows' private
bytes and working set of every Edge process it started, every 100 ms. Per size, one
profile: a start without local files; songs of 10 MiB and four skins written through
the store; a new page and a start with them; then File > Back Up... and Download
backup. One run per size; the game alone varied between the two runs.

| Stored | Start | Running game | Start peak | Back Up | Back Up peak |
| --- | --- | --- | --- | --- | --- |
| none (two runs) | 53.5 s, 68.3 s | 1,066 MiB, 1,000 MiB | 1,215 MiB, 1,458 MiB | | |
| 23 files, 195.5 MiB | 45.4 s | 1,210 MiB | 1,506 MiB | a 195.6 MiB ZIP in 7.6 s | 1,806 MiB |
| 105 files, 1,015.5 MiB | 74.7 s | 2,071 MiB | 3,241 MiB | refused after 22.0 s ("expanded size limit exceeded") | 3,246 MiB |

After each start the game's filesystem held every stored file (23 files and
195.5 MiB; 105 files and 1,015.5 MiB). Not covered: a real phone, WebKit, and how a
phone's browser would count these peaks.

### Local Files: a large store

What changed after the measurements above: a start in a worker reads a
stored file only when the game opens it; Back Up and Restore hold about one file at a
time; the window opens from the page's own File menu before Run and after Close
([the store](../interface/local-files.md#how-local-files-are-stored), [the window](../interface/local-files.md#file--file-manager)).
The store keeps each file as a Blob; the game's filesystem lists such a file with its
size and reads it on the first open or read (`mountFile` with `load`); a backup is a
File made of parts and is read back member by member (`createBackupArchiveWriter`,
`openBackupArchive` in `web/shared/browser-file-backup.js`).

Node, run with `node --test`:

- `tests/petz/browser-local-files-lazy.test.mjs` (7): a stored skin's or song's header and
  size give the verdict the whole-file check gives, for every stored form, each of its
  first 64 bytes changed in turn and one byte less and more (more than 500
  comparisons), and a refusal names the whole check's reason; the filesystem lists a
  lazily mounted file with its size, reads it once on the first open (`CreateFileA`,
  `fopen`) or read and keeps the bytes without a copy, and a file whose bytes cannot be
  had opens as a missing one (error 2) and leaves its folder; a start with readSync
  reads no file, never looks at one that is off, lists the rest in the order and with
  the sizes a start on the page gives, and the bytes of a file opened are the stored
  ones; a start leaves out a file whose header or size is wrong and turns bytes stored
  as an array into a Blob; Back Up reads each file once, its ZIP is one any ZIP tool
  and the earlier reader read, and it restores into another store byte for byte, as do
  a compressed copy and one made by the earlier writer; the member-by-member reader
  refuses what the whole-archive reader refuses (prefixed data, a changed local name, a
  wrong CRC, a cut archive, ZIP64 counts, an unexpected path); SHA-256 and CRC-32
  taken a piece at a time, also through one reused buffer from a Blob, equal
  WebCrypto's and the one-piece CRC for lengths from 0 to 1,000,003 bytes.
- `tests/petz/browser-local-files-menu.test.mjs`: the page's own File menu has Local
  Files... first (not when hidden or without a window; greyed when disabled).
- `tests/petz/browser-local-files.test.mjs`, `tests/petz/browser-local-files-limits.test.mjs`
  (the stores' fakes and the in-memory IndexedDB model, `tests/petz/local-files-idb-model.mjs`,
  now keep Blobs and answer in key order), `tests/petz/native-content-switch.test.mjs`,
  `tests/petz/browser-player-backup.test.mjs`, `tests/petz/browser-runtime-filesystem.test.mjs`,
  `tests/petz/browser-crash-attachments.test.mjs` and the mods' archive tests pass.

Browser, `tests/petz/check_browser_local_files.py`: stage 5 now changes a stored song's
header (its channel count) behind the game's back, which a start finds in either
runtime; `--small-limits` gained a stage in which, after Close, the page's File menu
opens the window, which says "The game is not running: your changes are used when it
starts.", greys Reload game with "The game is not running." and deletes a file.

Browser runs, once per runtime (worker and main), all passed:
`check_browser_local_files.py` (every stage, among them the Music Box playing the
player's songs, a skin ticked in Skinz put on the Case and still on it after Reload
game, and a song played after Restore) and its `--small-limits`,
`check_browser_local_files_switches.py`, `check_browser_local_files_playscenes.py`,
`check_browser_local_files_petz.py`, `check_browser_player_backup.py`,
`check_browser_settings_backup.py`, `check_browser_quick_backup.py`,
`check_browser_custom_breeds.py`, `check_browser_native_import_skin.py` and
`check_browser_touch_bar.py`, and the browser script suite (`/tests/scripts`, 3,394
tests, the file library's backup codec among them). `check_browser_quick_backup.py`
now expects Local Files... first in the page's File menu before Run. Its worker run
at 390 × 844 found the touch bar reaching 40 pixels below the screen: the page synced
the bar's icons, which fits the page around the bar, before it showed the bar, so the
fit measured a hidden bar; on the main thread a later change in the game's elements
fitted the page again, in a worker nothing did. The page now shows or hides the bar
first (`controls()` in `web/petz/native-application-page.js`), and the run passed.
`check_browser_phone_zoom.py` passed on the main thread; in a worker a tap after the
two-finger drag of the magnified view does not reach the game, also with the earlier
order served in place of the new one, in a check that stores no local files; it is
not from these changes and is left open.

Memory, with the one-off script of the section above (one on-disk profile per size,
then Restore of its backup into a fresh profile; worker runtime, Edge at 390 × 844,
touch, scale 3; Windows private bytes of the game's renderer process, every 100 ms):

| Stored | Running game | Start peak | Back Up | Back Up peak | Restore's check | Its peak |
| --- | --- | --- | --- | --- | --- | --- |
| none (five runs) | 1,017 to 1,215 MiB | 1,424 to 1,520 MiB | | | | |
| 23 files, 195.5 MiB | 1,080 MiB | 1,410 MiB | 8.3 s | 1,122 MiB | 2.9 s | 1,125 MiB |
| 105 files, 1,015.5 MiB | 1,093 MiB | 1,374 MiB | 47.9 s | 1,215 MiB | 20.0 s | 1,081 MiB |

The restored game held every file (23; 105). Restore then closed the game, stored the
files and started again in about 19 seconds, which peaks as a start does. One earlier
1 GiB run stopped waiting for Restore's question after 15 minutes; its script could not
tell a refused restore from one that had not finished, and the rerun, with the script
reporting a refusal, passed, as did runs at 31 MiB and 301 MiB. Not covered: a real
phone, WebKit (FileReaderSync and IndexedDB's Blobs there), the main-thread start
with a large store (it reads every file that is on), and how long a phone takes to
download or choose a 1 GB file.

### Local Files: the storage summary

The [storage summary](../interface/local-files.md#the-storage-summary) is checked by Node component tests only, run
with `node --test`. The Petz 5 window is opened in the small document of the window's tests
(`tests/shared/local-files-window-dom.mjs`), over a store of records and, in some cases, a running game's snapshot.
Its browser is a stand-in `navigator.storage`, and the page's `fetch` fails the test if anything is sent.

- `tests/petz/browser-saved-data.test.mjs`:
  - `readBrowserStorageState` asks for nothing: it calls `persisted()` and `estimate()` and never `persist()`. A
    missing or throwing call counts as unanswered. An estimate whose usage is not a number, below zero, or whose quota
    is zero gives no estimate, and a hostile object gives nothing. An answer is kept in `petz-port.storage-persist`
    and read back as the page's own is.
  - The window shows the sizes the game measured by folder, from the store's records and the game's pets and
    playscenes ("Petz 45 KB, Skinz 2.7 MB, Songz 12.0 MB and Playscenes 300 KB"), then the browser's estimate
    (768.0 MB of 120.0 GB), then whether the browser keeps the data. Opening the window calls only `persisted()` and
    `estimate()`. The summary lies right below the unchanged usage line and above Reload game, with a height of three
    lines. Without a running game it lists no pets or playscenes, and with no files it says none are listed. After a
    song is deleted in the window, it measures again and shows the browser's new estimate.
  - The four answers about keeping the data: kept (no button), refused when last asked (the stored answer says no),
    not agreed, and cannot be asked (no `persist()`, or no storage manager at all, with no button). A `persisted()`
    that throws reads as not kept, and an `estimate()` that throws leaves the estimate out.
  - Ask the browser: while a slow `persist()` is pending the button is disabled, the window is not busy and Upload...
    can still be pressed. The grant is kept as `yes`, after which the summary says the data is kept and hides the
    button. A refusal is kept as `no` and the button stays, so a second press asks again. A `persist()` that throws
    is kept as a refusal. No case makes a request.
  - The sentence that points to File > Backup...: a store that cannot be opened (with the window's own status line),
    a storage that is not kept with a quota of 300 MB (none when the browser keeps it, and none without the capability
    check), and a usage of 90% and 99% of the quota (none at 89%).
  - A write the browser refuses: a song added with Upload... to the Local Files store over the in-memory IndexedDB
    model (`tests/petz/local-files-idb-model.mjs`), whose browser has no room left, so the write aborts with a
    `QuotaExceededError`. The window's line says "This browser has no room left for it." with code `browser-quota`,
    nothing is sent anywhere, and the summary then says that the browser ran out of room, also where it said the
    storage was nearly full. Storage that looks private keeps its own sentence. A refusal by the deployment's own
    total (`store-quota`) adds no sentence.
  - The words come from the catalog: an unsupported language shows the same English text, and one replaced message
    shows while the others stay English. The desktop games show no summary and ask the browser nothing.
- `tests/shared/browser-local-files-window.test.mjs`: a game's own summary stands right below the usage line and
  above the footer, a new one for each window opened, and none without one. Sizes are said in KB below 1 MiB, MB
  below 1 GiB and GB from there.

Not covered: no browser check runs the summary. Its look and the window's one size at desktop and phone sizes, the
answers of real browsers (Chromium's own decision, Firefox's question, Safari's rules), a real private window, a disk
that is really full, and the figures a browser's estimate gives are not checked. No backup was made while a browser
refused writes: that Backup needs no room in the site's storage is read from the code.

### Desktop resources

The asset-free desktop file tests cover editing a resource outside the game, backing up the edited bytes, restoring them, writing adopted pets and Editor playscenes, and rejecting a stale save or rename. The reset fixture also checks that resetting rooms keeps every file and that the all-pets reset preserves playscenes and imports. Oddballz checks the final save at both Shelf Quit and title-bar close, including retry after a failed write.

The native package workflow selects the Rust filesystem tests on Windows, macOS and Linux and exercises a write, read and removal through the installed WebView in a disposable profile. Installed-app behavior, installer upgrades and write access on each operating system are verified in the desktop release workflow and native platform checks.
