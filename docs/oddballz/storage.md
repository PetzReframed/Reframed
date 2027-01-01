# Oddballz: storage, Local Files and backups

[Documentation](../README.md) | [Oddballz](README.md)

Desktop egg profiles, File Manager (Songs, Egg Profiles, Palettes, Textures, Skinz and Toyz), Backup and Restore, files for the original Oddballz, what is kept between visits and how Oddballz keeps its browser data separate from Petz 5 and Babyz. The page frame, menu bar and dialogs are in [Oddballz: the page and its dialogs](page-and-dialogs.md).

## Desktop egg profiles

The desktop playpen reads and writes `Profiles/Oddballz.json` in its resource folder. It uses the same format as `Oddballz/Game/saved.json` inside a backup. One checkpoint can update several eggs, their learned behaviors, coats and the shared tray together. The desktop app replaces the file in a single write and checks its revision so a concurrent external edit is preserved. Close the game before making edits for the next visit.

A missing profile file starts a fresh playpen. Back Up, Restore and Reset use this same live file. The Egg Profiles panel also imports and exports an individual egg’s original INI fields. Learned behaviors, paint and shared toy settings are carried by the JSON file.

In the installed game, File > Exit, Shelf Quit and the window's close button wait for the final egg and toy writes. If a write fails, the playpen stays open and displays the error. Closing again retries the checkpoint.

## File → Local Files

**The window is Petz 5's own** (labelled **File Manager...** in the menu): the same system, and no look-alike.
`web/shared/browser-local-files-window.js` is the whole window shared across the games: the frame, the folder list, the file
list with its check box column and sizes, Upload..., Download, Rename and Delete, the questions and the rename box
inside the window, the progress and status lines, the list of what happened to each added file, the usage line, the
keys, the Tab order and the phone layout ([File > File Manager](../interface/local-files.md#file--file-manager) describes it;
[Oddballz's Local Files](#oddballzs-local-files) the storage). `web/oddballz/local-files-page.js` gives it
Oddballz's folders and what each action does here; it creates no element of its own. The row is the first of the
File menu, with Picture Gallery... right under it, as in Petz 5 (command 61601, the catalogue's
`menu.file.localFiles`). It is bound when the playpen is up (it works on the playpen's tune list and eggs), so the
File menu of the start page does not have it.

Like every window of the page it does not stop the playpen. It lies in the layer of the options panels
(`data-browser-options`): the page's style sheet lets a press beside the window through to the playpen, and the
playpen's input counts only what is inside the window as the window's. Oddballz has no Reload game: everything
applies at once. The footer has Close and Help.
The one exception is an item of
[Palettes](#palettes), [Textures](#textures) or [Skinz and Toyz](#skinz-and-toyz), which the next start of the game uses.

### Songs

The player's own Pop Box songs (the Local Files store), listed with the box's own tunes ("Game file").

| Action | Rule |
| --- | --- |
| The check box | The Pop Box's tick, the same saved selection its panel shows (`pop-box/excluded`), kept as it is changed. The last ticked tune stays ticked and the window says why, as the panel does. A tune of the box itself is ticked the same way. |
| Upload... / a dropped WAV | The panel's Add Song itself (`pop-box-tunes.js` `addSong`, then the store's rule for a new song), with the same refusals in the same words. The song is in the box at once, ticked, and chosen in the window. A file larger than 32 MiB is refused before it is read. |
| Download | The stored song as the store reads it back (rebuilt from its package and checked against the record's SHA-256): the cleaned WAV of a song added through the store, the file exactly as given for a song an older build kept. |
| Rename | The store's rename under the box's name rule (a name the box's 64-byte row holds: at most 52 characters before `.wav`). The box's list and its sound file take the new name at once; the tick goes with the song (the old name leaves the saved list, the new one joins it while the song is unticked). A name another tune of the box has is refused. |
| Delete | After the window's question: the song leaves the store, the box's list, its sound files and the saved ticks. The box's own tune word is moved with the rows, so the box stays on the tune it was on. |

Two refusals protect the box, and nothing is changed when they are given:

- **The song the box is playing** (its playing word set and its tune that row) is neither renamed nor deleted:
  "The Pop Box is playing this song. Stop it, or wait until it has ended, then try again." The box repeats a tune
  by its file name until its own stop, so the file stays what it is until then. This was chosen over stopping the
  tune from the window: it changes nothing of the box's state and tells no creature anything.
- **The only ticked tune** is not deleted: "This is the only tune the Pop Box plays. Tick another tune first."

A preview of an unticked row (the panel's) that is renamed or deleted ends as the panel's next start ends it. The
Pop Box's panel reads the box's own list at every poll, so it shows an added, renamed or deleted song and a changed
tick at its next reading; its rows are made anew whenever the names change.

A song an older build kept, while its move into the store has not run (about 20 seconds after a start) or was
refused, is listed as "Yours (not moved yet)": it can be ticked, and the window says that it can be renamed,
deleted and downloaded once it has been moved. A stored song the box does not have (added by another tab) is listed
as "Yours (in the box from the next start)".

The window never makes the database: it opens the store for one call at a time with `create: false`, and a browser
without the database, or without IndexedDB, has an empty Songs folder (the box's tunes and the eggs are still
listed). Only Add Song makes it.

### Egg Profiles

One row for each egg of the crate, by the creature's name and breed, with where it is (in the tray, out in the
playpen). The game keeps no profile file: a profile is the original's INI text of an egg's saved values, read into
the egg's rows (as Petz 5's pets, which Local Files imports into the game's own storage).

| Action | Rule |
| --- | --- |
| Upload... / a dropped INI | Updates the egg whose row is chosen in this folder when the file is given. The file is read by the strict reader (`egg-profile-import.js`), then the window asks once, with what the file holds: "Replace the saved values of Walret with those in wally.ini? Age = 18 Saved name: Wally." Replace writes the values in one transaction; Skip writes nothing. One profile is taken at a time. |
| Download | Writes the chosen egg's saved values as that INI text (`writeOddballzEggProfile`) and reads the text back before giving it: a downloaded file is always one that Upload takes, with the same values and name. The file is named after the breed. |
| Rename | None: an egg is not a file. The key says so. |
| Copy Egg, Delete | Another egg of the chosen egg's type, and the removal of such a copy: see [Egg copies](several-creatures-out.md#egg-copies). The game's own eggs have no Delete; the key says so. |

Refused, each with a sentence: no egg chosen ("Choose the egg to update in Egg Profiles first, then add the
file."); an egg or creature out of the tray, for an upload (when the file is given and again at Replace) and for a
download (the values in play are saved when it is back); a playpen that cannot save; a file over 64 KiB; a file the
reader refuses (with its reason); a visit date that conflicts with the egg's saved date; an egg that has nothing
saved yet; rows no such file can hold (a value outside its field's range, a name with a character windows-1252
lacks).

**Why a download is possible.** The reader takes fifteen sliders (profile numbers 6 to 20), the name (45), the
last visit's day, month and year (55 to 57), First Time (99) and Brand New Egg (137), and the import keeps every
one of them: the integers as the slot's rows, the name as the slot's name row. So the file can be written back from
what is stored, with nothing lost. The writer emits the section `[ODDBALLZ]`, one `Label=value` line per stored
field in the order of the profile numbers, decimal words, CR LF, windows-1252, and a name between double quotes
where the reader would otherwise change it (spaces at an end, a pair of quotes around it). The original program
writes the same lines (1118:2812); **the order of its lines has no original save fixture**, and a file written by
the original was not compared.

File → Import Egg Profile (its dialog with a file box and a list of eggs) is removed: the folder is the one place
(no overlaps). Petz 5 has no direct import row either where Local Files can be opened.

### Palettes

Modeled on Petz 5's Palettes folder.

**What a palette means here.** In Petz 5 a breed file names a palette and that breed's pets are drawn with it, which
the game can do because it draws on 24-bit surfaces and looks each index up as it writes the pixel. Oddballz cannot
do that truthfully, for two reasons found in the program and the port:

- The original has one palette for everything it draws. `1010:098d` reads the text resource `\art\pal.out` and then
  sets six entries itself (the system's four, black, white); the other palette routines read (`1008:07cf`,
  `1010:008b`, `1010:0138`) build a Windows palette from a colour table already in memory and open no file. The
  program's strings have no other palette file name and no `[Palette]` section; an egg's
  LNZ names its colours as indices of that palette (`[256 Ball Color]`, `[Outline Color]`, `[256 Iris Color]`).
  So no file of an egg can ask for a palette of its own.
- The stage is one 8-bit picture. Every creature, toy, background and hint is drawn into it as indices, and the
  indices become colours in one place, when the picture is put on the page. A palette for one creature would need a
  second picture that says whose pixel each one is; the port has none.

So a palette in Oddballz is **one replacement of the colours the whole playpen is shown in**. The folder takes the
same file as Petz 5's (an uncompressed 8-bit Windows bitmap with all 256 colours, under a plain name that ends in
`.bmp`), read by the same reader, which both games now have from `web/shared/browser-palette-file.js`
(`web/petz/native-pet-palettes.js` gives its names under its own, as before). The bitmap's picture is not read.

**What it changes, and what it does not.** The ticked palette's 256 colours, with the same six entries set as the
original sets for the palette it reads (`art.js` `oddballzShownPalette`), are used where the port turns indices into
colours for the player:

| Shown in the palette | Not changed |
| --- | --- |
| The playpen (`app.js`, the stage's picture): background, Shelf, toys, eggs, creatures, hints | The game's own palette (`scene.rgb`), the colour look-up made from it, and every index the game draws: game logic and seeded runs are the same with or without a palette |
| A photo taken with the camera (its preview and the kept file) | The Egg Info portraits (kept in the browser as pictures with the game's colours) |
| The picture of the New Egg announcement | The preview in General Options → Playpen Background (it shows the background file's own colours) |
| | Cursors, the Help pictures, the dialogs and the menus |

Because only the shown colours change, a palette acts as a 256-colour display's palette did: an index keeps its
place and gets another colour. A texture or background whose pixels were matched to the game's colours when it was
loaded is not matched again to the new ones. Replacing `pal.out` itself (so that the look-up and the matching are
made from the player's colours) was not done: the art's transparent index and the claimed entries come from the
game's colours, and a palette with other colours there would break the pictures.

| Action | Rule |
| --- | --- |
| Upload... / a dropped BMP | Stored in the Local Files store (folder `colours`; Petz 5's folder has other words under `palettes`), kept as its JPEG XL package like Petz 5's, then ticked: the playpen is shown in it from the next start. A name the folder has is refused. Refusals are Petz 5's, in its words (not 8-bit, not all 256 colours, larger than 8 MB, not a plain name). |
| The check box | One palette is used at a time: ticking one unticks the one before; unticking it gives the game's own colours. The tick is the preference `oddballz.palette` (the palette's file name), read when the game starts and at no other time. |
| Download, Rename, Delete | The stored BMP byte for byte; the tick goes with a renamed palette; deleting the ticked palette leaves none ticked. |

**When a change applies.** As in Petz 5's Palettes folder, a tick, an untick, an
added, a renamed and a deleted palette take effect when the page is reloaded. The running playpen keeps the colours
it started with, and so do photos and the New Egg picture (`scene.shown` is set once, at the start; nothing sets it
later). The window uses what Skinz and Toyz use: a row whose tick is not the running game's says "(after reload)"
(Petz 5's `localFiles.status.waiting`), and the sentences say "the next time the game starts" and "reload the page".
The window is told which stored palette the game started with (`bindOddballzLocalFiles`' `palette`); that follows a
rename and ends with a delete, so a row's mark is about the file the playpen really has. A first version applied a
tick at once (`scene.showPalette`); that path is removed.

A start with no palette ticked opens no store and does nothing else. A ticked palette that is no longer stored, or
cannot be read, leaves the game's colours (said in the console) and keeps its tick. Backup carries the palettes as
`Oddballz/Palettes/<name>.bmp`, listed in `backup.json`'s `palettes` (the list is absent from a backup without
any, so older backups read as before), and the tick with the preferences; Restore adds them and keeps a stored name.

Difference from Petz 5's folder, from the above: there every palette is on until unticked and applies to the breed
that names it; here one palette is ticked for the whole playpen. Both apply at the next reload. Oddballz's window
has no Reload game button: the player reloads the page.

Not verified: no capture of the original with another palette exists to compare with (the original
has no such feature). Whether fan-made eggs ship palette files was not researched; the program reads none.

Tests: `tests/oddballz/oddballz-palettes.test.mjs` (the file rule and Petz 5's refusals,
the shown colours, the store's round trip, what a start reads, the window's Upload, tick, Rename and Delete with
their "(after reload)" marks and no change to a running playpen, a backup and a restore).

### Textures

Port addition, modeled on Petz 5's and Babyz's **Textures** folders (`id: 'coats'`, path `\art\textures`).

**What a texture is in Oddballz.** Creatures, 3D food and snowballs (`SNOW.lnz`, `GRUB1.lnz`) and the Flavorizer's 24
patterned paints draw from 128 × 64 ramp-indexed bitmaps (`10..170`) listed in `[Texture List]` and in the manifest's
`paintPatterns` (`web/oddballz/texture.js`). In **File > File Manager... → Textures**, every built-in texture in the
served bundle is listed as a downloadable "Game file" alongside any `.bmp` texture files the player uploads.

- **Decoding (`decodeOddballzPlayerTexture` in `web/oddballz/local-files-runtime.js`).** A native 128 × 64 8-bit
  Oddballz texture (matching the active palette) or a 128 × 64 8-bit uncompressed BMP whose pixel indices lie directly
  in Oddballz's 16 shaded ramps (`10..170`, including files saved with a custom 256-colour palette) keeps its ramp
  indices intact. Any other uncompressed 1, 4, 8, 16, 24 or 32-bit Windows BMP (including `BI_BITFIELDS` masks) from
  `1 × 1` up to `1024 × 1024` pixels (at most 4 MiB) is tiled onto Oddballz's 128 × 64 surface and quantized to the
  nearest ramp index (`10..170`).
- **Actions in the window.** Downloading a built-in game row exports its 128 × 64 8-bit BMP using the active shown
  palette as a starting template. Uploading a `.bmp` in **Textures** (aside from filmstrip sheet names such as
  `SHLF.bmp` or `BALL.bmp`, which still route to **Skinz** and **Toyz**) stores it as a JPEG XL package in folder
  `coats` and ticks it (`oddballz.textures` preference); when the filename matches a built-in texture or an existing
  upload, the window asks once to **Replace** or **Skip**. Custom textures whose names do not replace a built-in game
  texture can also be **Renamed**.
- **When it applies and where it is shared.** Ticked textures are applied at playpen startup by
  `withOddballzPlayerTextures` (`bundle.playerTexture(stem)` in `web/oddballz/bundle.js`), with no store opened when
  none are ticked. Stored textures in `oddballz.local-files.v1` are carried in Backup and Restore under
  `Oddballz/Textures/<name>.bmp` (`manifest.textures`, omitted when empty) and are automatically shared with
  [Image Maker](../petz/interface/petz-image.md#hex-options) alongside Oddballz **Palettes**.

Tests: `tests/oddballz/oddballz-textures.test.mjs` (1/8/16/24-bit identification and refusals, custom-palette ramp
preservation and 24-bit tiling, startup `withOddballzPlayerTextures` replacement, window Upload/Replace/Rename/Delete
and "(after reload)" status, and Backup/Restore round trip).

### Skinz and Toyz

The Shelf's and the toys' pictures can be swapped, as Petz 5's File Manager does for the Case. Nothing here comes from a fan page.

**Petz 5's model.** The Case's skin is a file of the folder Skinz (`C:\Petz\Skinz`): an 800 by 600, 24-bit BMP, or a
PNG that is converted, which the original's own Select Skinz command puts on the Case; the window ticks one and the
running game takes it at once (`web/petz/browser-local-files-types.js`, `browser-local-files-panel.js`). In the
folders the game reads at a start, a player's file **named like one of the game's own takes its place**: the window
asks once ("Same name as one of the game's own files..."), shows the row as "Yours (replaces the game's)", and Delete
brings the game's file back at the next reload. Oddballz has no skin command, so its two folders work the second way.

**What Oddballz draws the Shelf and the toys from.** Filmstrips: a frame table (`.FLH`) and the frames' 8-bit pixels
(`.FLM`), resources of `ODDZREZ.DLL` and `ODDZREZX.DLL` that the program asks for by path
(`\art\flmstrps\Shlf.flm`). The project keeps each as its frame table and a **sheet**, an 8-bit bitmap with the
distinct frames stacked from the top, as wide as the widest frame's padded rows (`art.js` `oddballzSheetFrames`); the
served bundle carries the sheet as a JPEG XL package (`filmstrips/<NAME>.flm`).

| Folder | Label | File | Filmstrip | Frames (distinct) | Sheet, pixels |
| --- | --- | --- | --- | --- | --- |
| `shelf` | Skinz | `SHLF.bmp` | the Toy Shelf with all its parts | 84 (84) | 340 × 3445 |
| `shelf` | Skinz | `FUNL.bmp` | the funnel | 1 (1) | 120 × 14 |
| `toys` | Toyz | `BALL.bmp` | `Ball.flm` | 54 (14) | 104 × 1400 |
| `toys` | Toyz | `DROP.bmp` | `Drop.flm` | 2 (1) | 16 × 42 |
| `toys` | Toyz | `FIRE.bmp` | `Fire.flm` | 11 (10) | 68 × 673 |
| `toys` | Toyz | `FOOD.bmp` | `Food.flm` | 38 (37) | 88 × 1183 |
| `toys` | Toyz | `JACK.bmp` | `Jack.flm` (the Pop Box) | 43 (37) | 72 × 2264 |
| `toys` | Toyz | `MAGN.bmp` | `Magn.flm` | 21 (13) | 60 × 558 |
| `toys` | Toyz | `MOLE.bmp` | `Mole.flm` | 33 (32) | 48 × 1355 |
| `toys` | Toyz | `QURK.bmp` | `Qurk.flm` | 8 (8) | 44 × 308 |
| `toys` | Toyz | `RBUL.bmp` | `RBul.flm` (the ray gun's shot) | 11 (9) | 52 × 223 |
| `toys` | Toyz | `RGUN.bmp` | `RGun.flm` | 17 (10) | 84 × 455 |
| `toys` | Toyz | `VIEW.bmp` | `View.flm` | 11 (11) | 96 × 389 |
| `toys` | Toyz | `WIND.bmp` | `Wind.flm` | 91 (67) | 72 × 3486 |

The sizes were counted from the frame tables of the asset tree; the window does not hold them, it reads the served
game's frame table. Not replaceable here: `PLAY` (the Logo background's tile; General Options has backgrounds), the
eggs' own filmstrips, and the toys that are ball models and have no filmstrip: the Lollipop (`LOLP.lnz` has no
`[Texture List]`: its ballz are plain colours, so there is no picture to replace), the snowball and the grubs
(`SNOW.lnz` and `GRUB1.lnz` name `\art\textures\hair10.bmp`, a texture the creatures also wear, so replacing it
would repaint creatures).

**The original.** Its file routine `11c8:03f8` has two orders: with its last argument 0 it looks the name up among
the resources first (`1020:14fc`) and opens a file (`_lopen`) only when there is none; otherwise it opens the file
first and falls back to the resource. Which order a filmstrip's read uses was not traced, so whether the original
took a loose `\art\flmstrps\Shlf.flm` in place of its resource is **not established**, and no fan kit was examined.
The port therefore takes a picture, not an `.FLM`/`.FLH` pair.

**A picture.** One filmstrip's sheet under the filmstrip's name: an uncompressed 8-bit BMP with all 256 colours, of
exactly the sheet's size, with every frame where the game's sheet has it. The frame table stays the game's, so a
frame keeps its size, its place on the stage and its name; only pixels change. Colours are matched as the program
matches a playpen background's (`art.js` `oddballzPlayerSheetFrames`, after `readOddballzBitmapFrame`): a pixel
keeps its index when the file's colour for that index is the palette's, and otherwise becomes the look-up's entry
for the file's colour. The game's own sheet with the game's colours as its colour table therefore gives the game's
own frames, byte for byte. The transparent index (253 through the game's index mapping, `playpen.js`) is an index
like any other: a pixel that keeps it, or is matched to it, is transparent. PNG is not taken (Petz 5 converts a PNG for the Case; here it would need a rule for
transparency that the game does not have).

| Action | Rule |
| --- | --- |
| The rows | One for each filmstrip the served game has: "Game file", or "Yours (replaces the game's)" for the player's picture of that name. |
| Download on a game's row | The game's own sheet with the game's colours as its colour table (`oddballzSheetWithColours`): the file to paint over. This is new for the window's game rows (the Pop Box's own tunes cannot be downloaded); without it a player has no way to learn a sheet's layout. |
| Upload... / a dropped BMP | A bitmap named like a filmstrip is its picture, in whatever folder it is given; any other bitmap is a palette, except in Skinz and Toyz, where it is refused with the names' rule. The file is checked (8-bit, uncompressed, 256 colours, all its pixels, at most 8 MB), then against the served game's frame table (the sheet's size; then the whole cut into frames). The window asks once, with Petz 5's sentences (replace the game's, or replace yours); Replace stores it in the Local Files store (kept as its JPEG XL package) and ticks it. |
| The check box | Whether the next start uses the picture. The ticks are the preference `oddballz.pictures` (file names, comma separated). |
| Download, Delete | The stored BMP byte for byte. Delete brings the game's own back at the next start. No Rename: the name says what a picture replaces. |

**When it applies: at the next start of the game (a reload of the page), not at once.** The toys copy and repaint
their frames while they are out (`food-filmstrip.js`), so a filmstrip changed under a running playpen would show old
and new pictures together. A row whose state is not the running game's says "(after reload)". At a start
(`app.js`, `local-files-runtime.js` `withOddballzPlayerPictures`): with no picture ticked no store is opened and the
bundle is the served one itself, with nothing awaited. With some ticked, each is read from the store, checked, cut
by the game's frame table, and the bundle's `filmstrip()` gives it where the game's would be. A picture that is no
longer stored, fails a check, or is not of the sheet's size is left out (said in the console), the game's own is
shown, and the tick and the file stay.

A player's picture changes which pixels are transparent, and the game tests a toy's pixels where it is pressed, so
a seeded run with a replaced picture is not the run without it. Backup carries the pictures as
`Oddballz/Skinz/<name>.bmp` and `Oddballz/Toyz/<name>.bmp`, listed in `backup.json`'s `pictures` (absent from a
backup without any), and the ticks with the preferences; Restore adds them and keeps a stored name.

Not verified: whether the JPEG XL keeper
packs every 8-bit BMP a paint program writes was not tried (one it cannot pack is refused as a storage failure).

Tests: `tests/oddballz/oddballz-shelf-toy-pictures.test.mjs` (the cut by the game's frame
table and the colour matching, the name rule and the file's refusals, the store's round trip, what a start reads and
what it leaves out, the window's rows, Download, Upload with its questions, the tick, Delete, "(after reload)", a
backup and a restore).

**To come.** Eggs (a fan-made egg's `.esp`) is another row of `ODDBALLZ_LOCAL_FILE_FOLDERS` whose files the store
keeps; the window and the store need no change for it
([Oddballz's Local Files](#oddballzs-local-files)).

Tests: `tests/shared/browser-local-files-window.test.mjs` (the window
with a game that is neither), `tests/oddballz/oddballz-local-files-window.test.mjs` (every action on Songs with the
store, the box's list, the saved ticks and the panel's snapshot; Egg Profiles; the menu row; the layer),
`tests/oddballz/oddballz-egg-profile-page.test.mjs` (the profile helpers and the writer). In a browser the step
`local_files_backup` of `tests/oddballz/check_browser_oddballz_playpen.py` opens the window, adds a song, sees it
ticked, downloads and renames it, and asks for an egg's profile; Petz 5's use of the same window is
`tests/petz/check_browser_local_files.py`.

## File → Backup and Restore

Uses the same Backup and Restore container and window as Petz 5. The File menu
ends with **Backup...** and **Restore...** (commands 61604 and 61605, buttons `oddballz-backup` and
`oddballz-restore`) after a separator, in Petz 5's words and place. They are there from the page's first picture,
before the start button is pressed, as Petz 5 has them before Run, and while the playpen runs. The separator is a
row of its own kind, `[0, '', 'oddballz-backup']`: it is in the menu only while that button is shown.

- **The window** is Petz 5's transfer window (`web/shared/browser-player-transfer-panel.js`): the description, Petz 5's
  drop-down **Make files for:** with *Reframed* and *Original* ([files for the original Oddballz](#files-for-the-original-oddballz)),
  the status line and the Download button at the bottom (the window has no Close button and closes by
  its caption's close box or Escape); for Restore the file box, Restore and
  reload and Close. Through the same shared code as Petz 5: the menu row and the window are
  named **Backup**; nothing is made when the window opens, a press of Download makes the backup ("Preparing
  backup…", Download disabled meanwhile) and the page then starts its download; when making it outlasted the press's
  user activation the window keeps the file and says to press Download once more
  ([Backing up and restoring](../interface/backup-and-restore.md#backing-up-and-restoring)); and the window is moved by its caption and opens in
  the middle of the game window ([Port windows: one look and one behaviour](../interface/page-and-windows.md#port-windows-one-look-and-one-behaviour)). Oddballz
  opens it beside the running playpen (not modal), with its own two descriptions, and it joins the page's order of
  dialogs (`watchOddballzDialog`). Before the start, and after a stop, there is no playpen to keep running and the
  start button stands over the game area, so the window is modal there, as Petz 5's is before Run. Nothing here uses the browser's own confirm or alert, which would stop the page:
  the window's description says what a restore replaces and Restore and reload is the answer.
- **Backup** makes `oddballz-player-backup-<timestamp>.zip`: the saved eggs and options, the Pop Box songs, the
  photos and the preferences. While the playpen runs it first saves what is in play, so the eggs are in the backup
  as they are now; nothing is paused. With nothing saved the window says so and offers no file.
- **Restore** checks the archive first. A refusal (a backup of Petz 5, a damaged file) is said in the window and as a
  notice, nothing is changed and the game plays on. Once the archive is good the playpen makes its last save and
  writes nothing more, the songs and photos are added, the eggs, options and preferences are replaced, and the page
  loads again; the page that starts next says what was restored. If a write fails after the playpen stopped saving,
  the page loads again too and says that.
- What the archive holds, the member layout, the checks and what is guaranteed for each store:
  [Oddballz's Backup and Restore](#oddballzs-backup-and-restore).
- **The menu bar's download icon** makes Backup's ZIP in one press, as Petz 5's does
  ([the download icon](page-and-dialogs.md#the-chooser-and-the-oddballz-page)).
- **Not done:** no deployment key hides the two rows or the icon (the Oddballz bar takes no deployment restrictions).

### Files for the original Oddballz

Port addition. The Backup window has Petz 5's
drop-down, **Make files for:** ([`browser-game-files.js`](../../web/shared/browser-game-files.js), and in Petz 5
[the choice](../petz/interface/file-storage.md#make-files-for-the-game-a-download-is-made-for)), with two choices:
**Reframed**, the default, which is the backup above and the one download Restore reads, and **Original**. The choice is
the preference `export-target` (`oddballz.export-target`, no key for Reframed: `ODDBALLZ_EXPORT_CHOICE` of
[`backup-page.js`](../../web/oddballz/backup-page.js)). With Original chosen a note under the drop-down says that the
download is a set of files for the original Oddballz, not a backup, and that the files have not been tried in the
original itself. A press of Download then makes `oddballz-original-files-<timestamp>.zip`
([`original-files.js`](../../web/oddballz/original-files.js)): the files the original keeps for a player, in its
formats, laid out as the folders of an Oddballz installation for the player to copy there. It has no `backup.json`.
While the playpen runs it first saves what is in play, as Back Up does. It does not start the backup reminder's
countdown anew, and the reminder's Download is always the Reframed backup.

What the original keeps was read from the program's strings (`ODDBALLZ.WAD`, through the decompilation used as a
reading aid, with the segment and offset of each string):

| In the ZIP | From | The original's own |
| --- | --- | --- |
| `EGGZ/<folder>/<name>.INI` | each egg of the crate that has saved values: its slot's row and its name | an egg's preference file, `%s%s%s.INI` (`1118:2701`, `1118:2804`): the installation's folder, the egg's folder and the egg's file name, beside the egg's `.ODD` (the bundle's `sourceModule`, `EGGZ/<folder>/<name>.ODD`). The text is the one Egg Profiles' Download writes ([Egg Profiles](#egg-profiles)), with every field the file has: the fifteen sliders, the name, the last visit and the two first-time flags |
| `songs/<name>.wav` | each of the player's Pop Box songs, the file the Local Files store gives | the Pop Box's songs, `%s\songs\*.wav` (`11b0:0593`) |

Left out, each counted in the window's list with its reason:

| Left out | Why |
| --- | --- |
| an egg whose values no such file can hold (a value outside its field's range, a name with a character windows-1252 lacks), or whose bundle names no module | no such file can be written for it |
| copies of eggs (row `toy/203`) | only this game makes them ([egg copies](several-creatures-out.md#egg-copies)) |
| what the Oddballz learned (`brain/<code>`), their colours (`paint/<code>`), the Egg Info notes (`egg-notes/<page>`) | kept in this game's own form. The original keeps them in files of its own, whose forms this game does not write |
| the options, the playpen as it was left and the ticked tunes (`toy/<id>`, `pop-box/excluded`) | they belong with the original's own settings, which this game does not write: where the program keeps these rows was not traced (its strings name a profile of its own, `%s\ODDBALLZ.INI` at `11b0:0abb`), and a file that replaced the installation's own could undo what that installation keeps there |
| palettes and the Shelf and toy pictures of Local Files | only this game reads them ([Palettes](#palettes), [Skinz and Toyz](#skinz-and-toyz)) |
| photos | the original's camera writes 8-bit BMP files, `.\photos\oddz%d.bmp` (`11b8:5c23`). This game keeps JPEG XL photos and makes no 8-bit picture of them. File > Picture Gallery... downloads them |
| this game's preferences | the original keeps its own |

A song that cannot be read stops the download with its name (`exportTarget.localFileUnreadable`). The ZIP, its names
compared as Windows compares them, and the list are the parts Petz 5's files for the original Petz 5 and for Petz 4
use (`createBrowserGameFiles`, `browserGameFilesLines`). The crate's eggs come from the server's bundle manifest
(`openOddballzBundle`, `oddballzBackupStores` `eggs`), read when the files are made, so the download is the same before
the start and while the playpen runs.

**Not established.** Nothing of it has been tried in the original Oddballz. The order of an INI's lines has no original
save fixture ([Egg Profiles](#egg-profiles)). A downloadable egg's folder is the one this game installs it in,
`EGGZ/<NAME>/`. Which folder the original's egg installer chose is not known
([verification limits](milestones-and-limits.md#verification-limits)). The forms of the original's learned and colour
files, and where it keeps the notes, were not read. A song an older build's row still holds, not yet moved into the
Local Files store (about 20 seconds after a start), is not in the download.

Tests (not run by their writer): `tests/oddballz/oddballz-original-files.test.mjs` (each egg's INI read back by the
game's own reader, the songs, every kind left out and its line, a store that is not there, rows of another shape, a song
that cannot be read), the Original test of `tests/oddballz/oddballz-backup-page.test.mjs` (the choice in the window, the
note, the save first, the list, no new countdown, Reframed again), its row in
`tests/oddballz/oddballz-kept-settings.test.mjs`, and in a browser the Original download of the step
`local_files_backup` of `tests/oddballz/check_browser_oddballz_playpen.py`
([files for another game](../testing/backup-and-restore.md#files-for-another-game)).

### The backup reminder

In both games (not run when written). Oddballz shows Petz 5's
reminder window, the one module `web/shared/browser-backup-reminder.js`
([what it does](../interface/backup-and-restore.md#the-backup-reminder), [how the window is built](../interface/backup-and-restore.md#the-backup-reminder-window));
`web/oddballz/backup-page.js` gives it Oddballz's parts.

- **When.** While a playpen is up the page asks the reminder every five seconds. It is due an hour, or the time the
  player chose in it (15 minutes to 6 hours), after the countdown last started: when the last reminder was closed, a
  backup was made or the reminders were turned on, or at the first start ever. The countdown is a kept time stamp
  (it carries on across restarts), so time with the game closed counts and starting the playpen
  begins nothing anew; a reminder already due at the start opens once the playpen has run a minute. It waits while
  the page is hidden, while File > Backup... is disabled, and while a modal window, the Sound Options panel or the
  Backup or Restore window is open. Before the start and after a stop there is none.
- **The window** stands in the middle of the game window, is moved by its caption and stops nothing: a press beside it
  is the playpen's (the layer is one of `[data-browser-options]`, which the playpen's pointer already leaves to its
  windows). Its sentence is Oddballz's own (`oddballz.backup.reminder`); the other words are Petz 5's.
- **Download** is this page's Backup (the playpen saves what is in play first), downloaded in the press; the window
  then closes.
- **Don't show this again** turns **Backup reminders** off: the box of General Options, in its Backups group
  ([General Options](page-and-dialogs.md#general-options)), which is ticked while the reminders are on (on by default) and turns them on
  or off at once. Turning them on starts the time anew. Its words are those of Petz 5's General Options box
  (`general.backupReminders`).
- **Kept** in Oddballz's preferences: `oddballz.backup-reminders`, `oddballz.backup-reminder-interval` and the
  countdown's stamp `oddballz.backup-reminder-started` ([what Oddballz keeps](#what-oddballz-keeps-between-visits)).
  The stamp is this browser's own: `oddballzSettingsKey` leaves it out, so no backup carries it and no restore
  changes it.
- **No way to open it on demand.** Petz 5 has Debug Options > Show backup reminder now; Oddballz has no debug window or
  menu, and none was added for this. In a browser the window is therefore checked on the Petz 5 page
  (`tests/petz/check_browser_backup_reminder.py`); the Oddballz browser step checks the General Options box only.

Tests (not run when written): `tests/shared/browser-backup-reminder.test.mjs`, the two reminder
tests of `tests/oddballz/oddballz-backup-page.test.mjs`, the box in `tests/oddballz/oddballz-general-options.test.mjs`,
the row in `tests/oddballz/oddballz-kept-settings.test.mjs`, and in a browser the General Options box in the step
`local_files_backup` of `tests/oddballz/check_browser_oddballz_playpen.py`.

Tests (not run when written): `tests/oddballz/oddballz-backup.test.mjs`,
`tests/oddballz/oddballz-backup-page.test.mjs`, `tests/shared/browser-backup-core.test.mjs`, the rows in
`tests/oddballz/oddballz-menubar.test.mjs`, and the browser step named above.

## What Oddballz keeps between visits

An audit of what Oddballz keeps across restarts, read from the code; the node
test `tests/oddballz/oddballz-kept-settings.test.mjs` lists the same rows and was not run when written. There are
two stores. **Preferences** are keys of the browser's local storage under `oddballz.`, written only through
`web/oddballz/storage.js` (`oddballzPreferenceStorage`, `keepOddballzPreference`, `oddballzLocalPreferences`).
**Rows** are records of the IndexedDB database `oddballz.game.v1` (`openOddballzStorage`): the original's profile
integers and strings. Backup carries both, and Restore replaces both (one preference excepted: the backup reminder's
countdown stamp, which is this browser's own).

| Option | Where it is changed | Stored | Written | Read at the start |
| --- | --- | --- | --- | --- |
| Master, Oddballz, Toys and effects, Music volume; Mute | Options → Sound Options; the Pop Box panel's volume bar (Music) | preference `sound-output` | at each change (Cancel writes the opening values back) | `createBrowserSoundOutput`, when the sound output is made |
| Mute when the game is in the background | Sound Options | preference `petz-port.background-mute` | at the change | `createBrowserBackgroundMute`, in `mountOddballzPlaypen` |
| Mute intro | Sound Options | preference `sound-intro-mute` (on unless `false`) | at the change | `createOddballzIntroMute` |
| Mute Oddballz in their eggs | Sound Options | preference `sound-no-creature-mute` | at the change | `createOddballzNoCreatureMute` |
| Game Speed | Options → General Options → Game Speed | preference `game-speed` | at the choice | `createOddballzGameSpeed` (`oddballzGameSpeedOf`) |
| The menu bar shown or hidden | the Shelf's gear ([The Shelf's gear](page-and-dialogs.md#the-shelfs-gear)) | preference `petz-port.menu-bar-visible` (shown unless `false`) | at the press | `createBrowserMenuBarSwitch`, in `bindOddballzMenubar` when the page is mounted |
| Draw name tags on Oddballz | Options → General Options | preference `name-tags` | at the change (Cancel writes the opening value back) | `createOddballzNameTagsSetting` (`oddballzNameTagsOf`) |
| Show FPS / TPS overlay | Options → General Options | preference `petz-port.fps-overlay` (Petz 5's name, off unless `true`) | at the change (Cancel writes the opening value back) | `createBrowserRateOverlaySetting` (`oddballzRateOverlayOf`), when the playpen starts |
| Backup reminders | Options → General Options; the backup reminder's "Don't show this again" (off only) | preference `backup-reminders` (on unless `false`) | at the change (Cancel writes the opening value back), or when the reminder closes with its box ticked | `createOddballzBackupRemindersSetting`, in `bindOddballzBackup` |
| Remind me again in | the backup reminder | preference `backup-reminder-interval` (minutes; an hour without it) | at the choice | `createBackupReminderInterval`, in `bindOddballzBackup` |
| The backup reminder's countdown (no option: when it last started) | closing the reminder, a backup, turning the reminders on, the first start | preference `backup-reminder-started` (milliseconds; **not in a backup**) | at each of those | `createBackupReminderClock`, when the playpen starts |
| Make files for: Reframed or Original | File → Backup... | preference `export-target` (`original`, no key for Reframed) | at the choice | `readBrowserExportChoice` (`ODDBALLZ_EXPORT_CHOICE`), when the Backup window opens and when Download is pressed |
| Background, Toyz, Transparent, Name tags | the Photo window | preferences `petz-port.photo-background`, `-toys`, `-transparent`, `-name-tags` | at the tick | `oddballzPhotoOptions`, when the camera is bound |
| Repeat | the Pop Box panel | preference `petz-port.jukebox-loop` | at the press | when the panel opens |
| Ticked palette; ticked Textures; ticked Skinz and Toyz pictures | File → Local Files | preferences `palette`, `textures`, `pictures` | at the tick | `oddballzTickedPalette`, `oddballzTickedTextures`, `oddballzTickedPictures`, before the scene is loaded (a change shows from the next start) |
| Sort, download format, details | the Picture Gallery | preferences `petz-port.gallery-sort`, `-download`, `-details` | at the change | when the gallery opens |
| Allow sending reports; Report server | Options → Online Options | preferences `petz-port.reports-enabled` (on unless `false`), `petz-port.reports-server` (none for the default server) | at the tick; a server when its field is committed (Enter or leaving it) or reset, a refused one not at all | `createBrowserReportSetting`, when the page is mounted (`reports-page.js`) |
| Background; the Grub, feeding, pop-up text and text tips boxes | Options → General Options | rows `toy/46`, `toy/47`, `toy/48`, `toy/58`, `toy/96` | at the change (the background once its picture has loaded; Cancel writes the opening values back; the original's dialog 613 publishes on OK, the port's has no OK) | `createOddballzWorld`, `restoreOddballzBackground` |
| Transformer, Seismo-Ball, Gravitron (four), Atomic Ball, Robo Pogo | Options → Toy Options | rows `toy/100` to `toy/106`, `toy/108` | on OK (the dialog previews; Cancel puts the opening values back) | `bindOddballzToySettings` |
| Song Length | the Pop Box panel | row `toy/107` | at the choice | `bindOddballzToySettings` |
| Ticked tunes | the Pop Box panel, Local Files → Songs | row `pop-box/excluded` | at each tick | `bindOddballzPopBoxTunes` |
| Added songs, palettes, textures, pictures | the Pop Box panel, Local Files | the Local Files database `oddballz.local-files.v1` | when the file is added | `bindOddballzLocalSongs`, the ticked ones as above |
| The Flavorizer's colour | the Shelf | row `toy/50` | at the choice | `createOddballzWorld` |
| An egg's name and notes | Egg Info, the Name prompt | rows `egg-name/<tray>/<slot>`, `egg-notes/<page>` | on OK or a page turn | `readCreatureProfiles` |
| An egg's sliders, age, visit date, what it learned, its coat | play | rows `slider/<tray>/<slot>`, `brain/<code>`, `paint/<stem>` | when the creature goes back into its egg; on leaving or hiding the page; every 60 seconds while it is out (shown or hidden) | when the egg is taken out |
| The egg tray shown; the Shelf's place | the Shelf | rows `toy/129`, `toy/1` | on leaving or hiding the page; every 60 seconds | `createOddballzWorld` |
| The light Switch (port addition) | the Shelf | row `toy/200` (1 lit, 0 dark) | on leaving or hiding the page; every 60 seconds; only when it changed | `restoreOddballzKeptPlaypen`, in `createOddballzWorld` |
| The toys left standing in the playpen (port addition) | play | row `toy/201` (four integers a toy: type, middle x, middle y, Liqui-Food left) | the same | `restoreOddballzKeptPlaypen` |
| The Dropper's colours of the Liqui-Food and the Locopop, the Grubz' flavours (port addition) | the Dropper | row `toy/202` (five integers) | the same | `restoreOddballzKeptColours`, before the Shelf's pictures are coloured |
| The four sliders of the Grubz and the eyes (the original's rows 21 to 24) | play | rows `toy/21` to `toy/24` (one integer each, 0 to 100) | on leaving or hiding the page; every 60 seconds; each row when it differs from what was read or last written | `initializeOddballzStageContents`, before the Food owners are made |
| The count of starts (the New Egg announcements) | none | row `toy/138` | at the second update of a start | `bindOddballzNewEggs` |
| Photos and postcards | the camera | the databases `oddballz.photos.v1`, `oddballz.gallery.v1` | when taken | when the gallery opens |

Rows `toy/40` and `toy/68` (the photo limit) are read or carried and no control of the port changes them; `toy/43`
(Play Sound Effects) is always on since the box was retired.

**Not kept, each on purpose or by the browser's rule:**

- Which egg is out: creatures are back in their eggs at every start (their state is kept, above).
- Full screen: a browser enters it only from a press, so a start is never in full screen.
- The Welcome page has no "seen" state: it opens at every start unless the deployment skips the pages before the game.
- Where a dialog was dragged to: every dialog opens at its own place.
- A Grub's Dropper coat, and the Grubz that were out: Grubz are in their Jar at every start, and the original gives a
  Grub its own coat back whenever it goes into the Jar (see the note on the playpen below).
- Whether the Shelf or its egg crate was folded: a start has both open.
- An edit in an open dialog that has OK (Toy Options, Egg Info) when the page is closed before OK.
  Sound Options and General Options are the other way round: their changes are kept as they are made, so closing the
  page with the window open keeps them even though Cancel would have put the opening values back.

**The save while the page is shown.** The creature that is out, the tray shown and the Shelf's place
were written only when the creature went back into its egg and when the page was hidden or left (and every 60
seconds while hidden). A browser that crashed or was killed while the page was shown lost them. The shown page now
asks for the same save once every 60 seconds of its animation frames' time (`createOddballzShownCheckpoint` in
`app.js`, calling the checkpoint Backup uses, `checkpointNow`): the game goes on, the writes merge through a read as
every write of a page that stays, and nothing is put when nothing changed. A killed browser loses a minute at most.
The tray and the Shelf's place could be written at the change itself instead; that was not done, to leave their
checkpoint logic (the guards against another tab) as it is.

**One checkpoint, one transaction.** A checkpoint (the page hidden or left, every 60 seconds of shown or hidden time, Back Up) saves what is in play:
each creature's rows (`slider/<tray>/<slot>`, `brain/<code>`, `paint/<stem>`), the tray shown, the Shelf's place,
the kept playpen and the Food sliders. It is one IndexedDB transaction that carries every row it writes, so the
stored visit takes the checkpoint whole or stays exactly as it was: a browser that closes or is killed part way,
or a write that fails (a full disk, an abort), leaves no creature with new rows beside another's old ones. Before
this each creature's rows and each option row had a transaction of its own, and with many creatures out the last
ones were the likeliest lost.

- **How.** `storage.js` `together(work, {immediate})`: while `work` runs, every `writeCreatureProfile` and
  `writeToyOptions` of the connection issues its requests in one shared transaction, made at the first such write
  (none is opened when nothing is written). Each write merges and guards exactly as it does alone; only the
  transaction is shared. `app.js` `bindOddballzCreatureProfiles` runs the page's checkpoint inside it: the option
  rows are issued as the checkpoint asks for them, each creature's save is held until the checkpoint's callback
  returns and then issued with the others in the same task, and the unfinished saves that are tried again at a
  hide or a leave go into the same transaction.
- **One creature out** is saved by the same code: the same rows with the same values, in one transaction where
  there were up to five.
- **A failed transaction** rejects every write it carried. The option rows are written again by the next
  checkpoint (their own bookkeeping in `world.js`, `kept-playpen.js` and `stage-contents.js`), each creature's
  save stays among the unfinished ones (`unfinished`) and is tried again, with the others in one transaction, at
  the next hide, leave or return of the page, and the next checkpoint writes every creature that is out anyway.
  The failure is said once for the checkpoint, not once for each row.
- **The retry while hidden.** A write made by a hidden or leaving page puts a slot's row from what the connection
  last read or wrote (`slotRows`), which takes the new values at the merge. After an aborted transaction those
  values were no longer seen as a change, so a retry by a hidden page put nothing and the slot kept its old row
  until a value changed again. A slot row put by a transaction that was aborted is now put again by the next such
  write, changed or not (`doubted`).
- **A slot row that cannot be read** (a row of another build) refuses its creature's save before the transaction,
  so that creature fails alone and the others of the checkpoint are stored.
- **Two tabs.** The rules for another playpen on the same eggs are unchanged, since each write is the one it was:
  on a page that stays, a coat, the learned rows and a slot's values are merged through a read inside the
  transaction, an unchanged checkpoint puts nothing, and a guarded tray or Shelf row yields to what the other tab
  stored.
- **A leaving page and the guarded rows.** On a hidden or leaving page nothing may wait for a read, so the shared
  transaction is asked to commit at once. A guarded tray or Shelf row (an unmoved Shelf, a repeated attempt), which
  must read first, then has a transaction of its own, as before, and is not written by a page that is torn down.
  A store's transactions run in the order they were made, and a transaction that waits for a handler never ends
  on a torn-down page, so one made behind it is lost with it even though its commit was asked for. The shared
  transaction is therefore made before any such transaction of the same checkpoint (`run` in `storage.js`): at its
  first write, or just before the guarded row's transaction when that row comes first. In the page's order (the
  creature, the tray, the Shelf, the kept playpen, the Food sliders) the Shelf's row comes before the first shared
  write whenever the tray was not turned, and a profile whose Shelf was never moved has that row guarded at every
  leave. A first version made the shared transaction at its first write only: a page left with an unmoved Shelf
  then lost its whole checkpoint, the creature's age with it, while the visit date written at the hatch stayed
  (found by the browser check's second phone visit, age 1 beside day 19). The earlier code issued the creature's
  rows first, in their own transaction, and so never met this; its option rows after a guarded Shelf row did.
- **Limits.** The minute's checkpoint of a shown page and Back Up merge through reads and are not asked to commit
  at once, as every write of a page that stays: a browser killed in that instant loses that checkpoint whole. Two saves of one brain or one
  coat in one transaction are not merged into each other; `app.js` never issues such a pair, because a newer save
  takes over the rows of an unfinished older one. A write that throws while it issues its requests aborts the
  whole transaction. Not tried in a browser: a close with many creatures out.

Tests: `tests/oddballz/oddballz-checkpoint-one-transaction.test.mjs`, on a model of IndexedDB with staged writes,
aborts and a count of transactions ([several creatures checks](testing/several-creatures.md#the-page)).
The earlier files that cover the checkpoint are `oddballz-creature-storage.test.mjs`,
`oddballz-leave-checkpoint-storage.test.mjs`, `oddballz-shell.test.mjs`, `oddballz-page-input.test.mjs`,
`oddballz-kept-settings.test.mjs`, `oddballz-kept-playpen.test.mjs`, `oddballz-grubz-kept.test.mjs`,
`oddballz-load-hardening.test.mjs`, `oddballz-backup.test.mjs`, `oddballz-units-page.test.mjs` and the storage
cases of `oddballz-world-native-startup.test.mjs`. No run is recorded here.

**The playpen as it was left** (the toys on the floor, the Switch and the food colours are
remembered). Port additions, in `web/oddballz/kept-playpen.js`.

- What the original keeps: none of the three. Its profile writes are `1020:0200` (integers), `1020:02a1` and
  `1020:03ca` (strings) and `1020:04a9` (rectangles); every caller is an option row, the window's rectangle (row 0),
  the Shelf's (row 1, `11a0` destructor), the tray (0x81), the count of starts (0x8a), the Flavorizer's colour (0x32),
  First Time (99), the debug rows and the screen saver's. The rectangle rows `0x24 + n` belong to the debug dialog
  windows of segment 1188, not to toys. The Switch's word is set to 1 by its constructor (`1150:789c`), the Shelf's
  two food colours to 10 and 7 by its own (`1150:0214`), a Grub's flavour by `1108:0178`, and every toy is put in the
  Shelf by its constructor.
- So the three rows are the port's own, kept with the option rows under numbers the original's profile does not reach
  (its last is 0x95): `toy/200`, `toy/201`, `toy/202`. Backup carries them, Restore replaces them, Reset removes them
  with the database. (`toy/203`, the list of egg copies, is a fourth row of the port's own: [Egg copies](several-creatures-out.md#egg-copies).)
- The rule for a toy. A toy that is out of the Shelf and not in a creature's hold is kept at the place it is at, and
  the next start stands it there **at rest**: not moving, not sounding, in the picture it shows when let go and left
  alone (the last frame of `DroppedA`); the Pop Box shut and silent, the Robo Pogo asleep at the start of a nap
  (`TiredA`), the Liqui-Food as full as it was. A toy in the hand counts as at its place. A toy a creature holds or
  carries is in the Shelf at the start, as the creature is in its egg. A place outside the stage of the start (a
  smaller browser window) is moved inside as a resize moves a toy (`1130:0739`). A place over the Shelf's toys, where
  letting go puts a toy away (`1150:2814`), leaves the toy in the Shelf. Nothing is sounded and no creature is told:
  the toy is not "taken out" (the holder is already empty when the first update samples it). One toy that cannot be
  stood (a row of another build) stays in the Shelf and is named in the console; it never fails a start.
- The Switch: the two words `1150:7a87` toggles, without its sound and events. Only in the playpen that lets the
  player press it.
- The colours: the Shelf's two words (+8267 the Liqui-Food, +8269 the Locopop) are set before the start colours the
  Shelf's pictures and the two toys, as it always did from its defaults. For a Grub only the flavour word (+7f71) is
  kept: the original resets a Grub's coat whenever it goes into the Jar and leaves that word as it is, and Grubz are in
  the Jar at every start. So a Grub that was given a creature's poison flavour is still that flavour next time,
  looking like any Grub, exactly as it does within one visit after a trip through the Jar. Options → Restore Original
  Colors puts all of these back.
- When: with the other checkpoints (leaving, hiding, every 60 seconds), each row only when it differs from what was
  read or last written; a failed write is made again at the next checkpoint. Nothing runs when no row is stored: a
  fresh profile starts exactly as before, draw for draw.
- **Not done:** the check of a browser (`check_browser_oddballz_playpen.py`) has no step for these; its Switch step
  could reload while dark, but that reload would also reset the Grub and the start count the steps after it read.

**The Grubz' sliders and flavours.** Two findings of the audit above, read from the original program
(`decompiled.c` of `oddballz-wad-full`, and the bytes of `ODDBALLZ.WAD` where the decompiler dropped the arguments).

- *The sliders are kept by the original, and were not by the port.* A Food owner (types 9, 10, 11 the three Grubz;
  12, 13 the two eyes) has four sliders (`1108:0178`, +7fd9, 0x52 bytes each; values 0 to 100, `1038:0105`). Its
  set-up `1108:0d47` (decompiled.c 66537 to 66556) draws each slider's centre from the model's factor words and then
  reads profile row `21 + i` with that draw as the default (`1020:01bb`, line 66553, the game's own section, as the
  option rows) and sets the slider to it. After the loop the second slider is set again to `rand() % 50 + 50` (66561),
  so row 22 is read and never used. Its destructor `1108:0360` writes the four values back to the same rows
  (`1020:0200`, line 66295; the decompiler shows no arguments, the bytes of the loop at `1108:048b` push the slider's value, read
  through its `+0c` method `1038:00f5`, and `di + 0x15` at `1108:04bf`). There is one set of four rows, not one a Grub: all five
  owners read the same rows and each destructor writes them. The stage's destructor `11a0:0cce` (100222) deletes its
  owners by slot, which is the type number, in rising order, so after a clean exit the rows hold the sliders of type
  13, the second eye. The next start gives those values to the three Grubz and both eyes. No other routine writes
  the rows.
- What the sliders do, as the port's `food.js` reads them: the first is raised by 5 each time a hidden owner looks
  for a target and lowered while it walks, and a Grub comes out of the Jar when a draw is below it; the second is
  what keeps it away from the creature and the hand; the third rises as it feeds at the Liqui-Food; the fourth is
  how readily it picks another target. The names are the port's reading, not the original's.
- The port: `initializeOddballzStageContents` fills the map `readProfileInt` reads (`world.profileInts`, which only
  Toy Options row 100 filled before) from rows `toy/21` to `toy/24`, where a row holds an integer. The read comes
  after the set-up's draws, as in the original, so a stored row changes no draw of a start, and with nothing stored
  the start is the one it was. `world.checkpointFoodSliders` writes type 13's four values through
  `scene.writeToyOptions` with the page's other checkpoints (a page has no clean exit), each row when it differs from
  what was read or last written: the first checkpoint of a fresh profile writes all four. `storage.js` reads the rows,
  `backup.js` accepts them, Reset removes them with the database.
- **Original quirk, kept.** What is carried is the second eye's sliders, to every Grub and eye. An eye that stayed
  in the creature's head is a hidden owner like a Grub in the Jar, whose first slider is raised by 5 every 21
  updates (`food.js` `hiddenTarget`) against the slider's own slow return to its centre. So after a visit the Grubz
  are expected to start with a high first slider instead of their own draw; the value was not measured.
- *Restore Original Colors → Grubz does not give the flavours of a start, in the original either.* The Food set-up
  `1108:0719` sets the flavour word +7f71 to 7, 11 and 5 for types 9, 10 and 11 (decompiled.c 66381, 66388, 66395).
  The stage's command 6 (`11a0:4a7c`, decompiled.c 101519; the decompiler dropped the argument) compares the type
  with 9, 10 and 11 and pushes 7, 5 and 11 (bytes `6a 07` at `11a0:4ab5`, `6a 05` at `4ab9`, `6a 0b` at `4abd`)
  before calling the flavour setter `10c0:6173` through `+1d8`, then resets the coat (`+88`). So the original's own
  restore swaps the second and third Grub's flavour words. The port has both as the original has them (`food.js`
  7, 11, 5; `bindOddballzRestoreColors` in `app.js` 7, 5, 11) and nothing was changed.
- **Verification limits.** Read from the decompilation and the program's bytes; the original was not run to watch
  its profile file or its menu. That `1038:00f5` is the slider's `+0c` method is inferred from its place before the
  setter at `+10`, not read from the method table. Tests: `tests/oddballz/oddballz-grubz-kept.test.mjs` and the rows
  21 to 24 in `tests/oddballz/oddballz-kept-settings.test.mjs`. No
  browser check step.

**A browser that keeps nothing.** Where the site's storage takes no write (blocked, switched off or full), every
preference keeps its default at each start and a choice lasts for the visit. The page says so once, at its start:
"This browser is not saving this site's data, so your options will not be kept." (`storage.optionsNotKept`,
the wording of both games; `oddballzOptionsNotice` in `app.js`, asked through `oddballzOptionsKept` in `storage.js`:
a write of `oddballz.storage-probe`, taken out again). When IndexedDB is refused as well, the two sentences are in the
one box. Where IndexedDB is denied or cannot be opened the game
says "Saved progress is unavailable. You can keep playing for this session." and plays on. A private window keeps
everything until it is closed. A failed write of a row says "Some Oddballz progress could not be saved."; a failed
Toy Options write is tried again at that dialog's next OK, and a failed General Options write with that window's next
save (a change, Cancel or a close that keeps).

Tests: `tests/oddballz/oddballz-kept-settings.test.mjs` (every
preference and every row changed and read by a new object on the same storage; the keys, the option rows and the
modules that keep a preference are closed lists, so a new option without a row there fails; the shown page's save
on its timer and into storage without a leave event). The browser check's Egg Info reload
(`tests/oddballz/check_browser_oddballz_playpen.py`) also turns Draw name tags on Oddballz on in General Options
before the reload and finds its box ticked after it. `tests/oddballz/oddballz-kept-playpen.test.mjs`
plays the stock playpen on one modelled origin over several starts: the Switch, four toys and the colours as left; a
start with nothing kept unchanged; a smaller stage; a toy in the hand, a rolling one and one a creature holds; the
Robo Pogo and a place over the Shelf; unreadable rows; Backup, Restore and Reset. The notice of a browser that keeps
no option is in the kept-settings file and in `tests/shared/browser-game-page-fill.test.mjs`.

## Oddballz keeps its own data

When two playpens use the same egg, a checkpoint from a tab that kept the old coat preserves a newer coat saved by its neighbour. Each playpen compares what it observed at hatch or last saved with its next checkpoint. Independent slider values and learned records can both survive. A three-part visit date is written together, and a Brain record keeps its response and weight together. If two playpens actually change the same coat or record, the later save takes effect. Reopen tests cover both a first hatch and an egg that already had a saved profile. A stock playpen regression paints Walret with the patterned Dropper and returns it to the funnel. The older, unpainted playpen closes, and a fresh hatch verifies the saved ANT4 texture and resulting pixels.

[Oddballz](README.md), the second game, is served from the same site as
Petz 5 when a deployment turns the
[game chooser](../setup/deployment-menus-and-routes.md#game-chooser) on. A browser keeps data
per site origin, not per page, so both games' data live side by side and are
told apart by name alone.

| | Petz 5 | Oddballz |
| --- | --- | --- |
| Databases (IndexedDB) | names that start with `petz-` (the tables above) | `oddballz.game.v1`, `oddballz.gallery.v1`, and `oddballz.local-files.v1` once a player adds local files ([Oddballz's Local Files](#oddballzs-local-files)) |
| Caches (Cache Storage) | names that start with `petz-` | names that start with `oddballz.` (currently unused) |
| Settings (`localStorage`) | `petz-native.application.v1:…`, `petz-native.application.v1-files:…`, `petz-port.…` and the other `petz-` names | names that start with `oddballz.` (preferences such as `oddballz.name-tags`, `oddballz.game-speed`, `oddballz.sound-output`, `oddballz.backup-reminders`, `oddballz.petz-port.*`) |

`web/oddballz/storage.js` is the one Oddballz module that touches browser
storage. Every name goes through its prefix `oddballz.`
(`oddballzStorageName('files.v1')` is `oddballz.files.v1`; a name with other
characters than lower-case letters, digits, single dots and hyphens is refused).
The database `oddballz.game.v1` has one object store, `records`; it holds
the version record the page writes at each start:
`{id: "version", format: "oddballz-storage-v1", milestone: <number>}`.

Neither game can remove the other's data:

- Petz 5's **Reset game**, at either scope, clears three databases by name
  (`petz-native.pet-heads.v1`, its `.blobs` and the pets of
  `petz-online.file-library.v1`), deletes one cache by name and removes the
  settings whose names start with `petz-native.application.v1:` or
  `petz-native.application.v1-files:` or are one of a fixed list of
  `petz-port.` names. It never lists what the origin holds.
- Petz 5's **Backup** and **Restore** carry settings by the same prefixes and
  refuse a key outside them, and its other stores are opened by name.
- Oddballz's **Backup** and **Restore** carry only settings whose names start
  with `oddballz.` and refuse any other key, and open only databases of that
  prefix. Each game refuses the other's archive
  ([Oddballz's Backup and Restore](#oddballzs-backup-and-restore)).
- `resetOddballzStorage` deletes the database `oddballz.game.v1` and every
  cache and setting whose name starts with `oddballz.`. The Oddballz page has
  no button for it yet.

What both games share is what the browser decides for the whole origin: its
storage allowance, eviction under storage pressure, and the browser's own
"clear site data", which removes both.

### Oddballz's Local Files

The files a player adds to Oddballz are kept by the same store as
Petz 5's [local files](../interface/local-files.md#how-local-files-are-stored), in a database of Oddballz's own,
`oddballz.local-files.v1`. The store keeps Pop Box songs (`songs`), playpen palettes (`colours`), creature and pattern
textures (`coats`), and Shelf and toy filmstrip sheets (`shelf`, `toys`), managed in
[File > File Manager](#file--local-files) alongside Egg Profiles (whose rows live in `oddballz.game.v1`).

| Part | Where |
| --- | --- |
| The folders and kinds, the two checks, the wording of a refusal | `web/oddballz/local-files-types.js` |
| The store on Oddballz's database, the songs for a starting playpen, Add Song, removal, the move of older songs | `web/oddballz/local-files-runtime.js` |
| The window's folders and actions (Songs, Egg Profiles), the store as the window opens it (one call at a time, never making the database) | `web/oddballz/local-files-page.js`, `egg-profile-page.js` |
| The database's name, the old row's reading and `takePopBoxImport` | `web/oddballz/storage.js` (still the one module that touches browser storage: the runtime is handed the page's `indexedDB`) |

- **The rows** are the shared store's: a record per song (`songs\<lower-case name>`,
  its name, the WAV's SHA-256 and size, file times) and its bytes under the same
  key. A song is kept as its sound package (`PZSF`,
  [Sounds kept as sound packages](../petz/interface/file-storage.md#sounds-kept-as-sound-packages)) where that is
  smaller than its WAV, marked `packed`; otherwise as its WAV, marked `plain`. Never
  both. A read rebuilds the WAV and checks it against the record's SHA-256.
- **A new song** is taken as Petz 5 takes one, with the same refusals and sentences
  (`localFiles.refused.*`): plain PCM, 8 or 16 bit, mono or stereo, 8,000 to 48,000
  Hz, at most 10 minutes, 64 MiB once unpacked and 32 MiB as a file; its samples are
  copied under a 44-byte header, which is also exactly what the box's mixer reads.
  Its name must also fit the box's 64-byte path row (the box's own refusal).
- **A stored song** only has to be what the box could always play (a name the box's
  list holds, a PCM file its reader takes). This looser rule is what lets a song from
  before this store be kept byte for byte, although the rule for new songs would
  refuse or rewrite it.
- **Bounds.** The songs folder has the Pop Box's own: 31 songs with the box's own
  tunes and 64 MiB of the player's together, checked by the store inside the
  transaction that adds a song (`folder-count`, `folder-quota`), so two pages cannot
  pass them together. The store's general bounds are Petz 5's defaults.
- **At a start** the store is opened without making a database
  (`create: false`), so a player without songs has none. Every stored song is read,
  verified and given to the box as PCM WAV bytes, in the order the songs were added.
  A song that fails its checks (a damaged package, a package of another song, a
  record that is not one) is left out for the visit and said once; it is never
  deleted, and the box never gets bytes that are not that song's.
- **The move of older songs.** An earlier build kept them as WAV Blobs in
  one row of `oddballz.game.v1` (`pop-box/imports`). A start still reads that row,
  after the store, for every name the store did not give. About 20 seconds after a
  start (the keeper's quiet delay) the songs are moved one at a time: put in the
  store byte for byte under the same name, read back there (which rebuilds a package
  and verifies its SHA-256), compared with the SHA-256 of the old file, and only then
  taken out of the old row in one transaction (`takePopBoxImport`, which removes a
  name only while the row still holds a file of that size, and deletes the row with
  its last song). A page that closes between two steps leaves the song in both
  places; the next start finds the copy, verifies it and takes the old one out. A
  song the store does not take, or whose old file cannot be read, stays in the old
  row and keeps loading from it. Two pages may do this at once. The songs keep their
  order (each record's time is its place in the old row) and their names, so the
  ticks (`pop-box/excluded`, which stays in `oddballz.game.v1`: it is a setting, not
  a file) still match.
- **Rename and removal.** The window renames a song with the store's `rename` (the
  bytes are checked under the new name first) and deletes one with its `remove`;
  both then move or clear the song's name in the saved ticks (`pop-box/excluded`,
  one write of `writePopBoxSelection`), and the running box's list follows at once.
  A failed write of the ticks leaves the file as stored and is reported to the page.
  `removeOddballzLocalSong` (the runtime's own, used by no window) deletes a stored
  song and leaves the tick row as it is.
- **Egg profiles keep no file.** An added INI is read into the chosen egg's rows of
  `oddballz.game.v1` (`slider/<tray>/<slot>` and `egg-name/<tray>/<slot>`, one
  transaction); a download is written from those rows and read back before it is
  given. Nothing of it is in this store or in any other.
- **Reset.** `resetOddballzStorage` deletes this database with the others.
- **Backup / Restore** carry these songs
  ([Oddballz's Backup and Restore](#oddballzs-backup-and-restore)) through the
  store's shared `backupEntry`, `fits` and `restoreFiles`.
- **Not done yet:** an Eggs folder for a fan-made egg's `.esp` (a row of the folder
  table whose files this store would keep).

Tests: `tests/shared/browser-local-files-store-core.test.mjs` (the core with a table
of kinds that is neither game's), `tests/oddballz/oddballz-local-files.test.mjs`,
`tests/oddballz/oddballz-local-files-migration.test.mjs`, and
`tests/oddballz/oddballz-pop-box-library.test.mjs`, and for the window
`tests/oddballz/oddballz-local-files-window.test.mjs`, on a model of the origin
(`tests/shared/local-files-origin-model.mjs`) with the real codec. In a browser the
step `local_files_backup` of `tests/oddballz/check_browser_oddballz_playpen.py` adds,
downloads and renames a song in the window.

### Oddballz's Backup and Restore

Uses the same Backup and Restore container and window as Petz 5. **File > Backup...** and **File > Restore...** on the Oddballz page
([File → Backup and Restore](#file--backup-and-restore)) make and read one ZIP of
everything a player would lose with this browser's data. It is the container of
Petz 5's backup (`web/shared/browser-file-backup.js`) with `backup.json` first, and
the window is Petz 5's transfer window, moved to
`web/shared/browser-player-transfer-panel.js`.

| Part | Where | What it is |
| --- | --- | --- |
| Shared | `web/shared/browser-backup-core.js` | `openGameBackupArchive` (an archive opened under a game's member rule; another game's backup told apart by its mark), `createBackupSettingsStore`, `backupSettingsBytes` and `readBackupSettingsMember` (a game's localStorage keys as one set), `localFileBackupEntries` (a backup's Local Files list checked against its members, the game's folders handed in) |
| Shared | `web/shared/browser-player-transfer-panel.js` | The Backup / Restore window. `modal` (a value, or a function asked at each showing) says whether it opens over the page or beside a running game, `titles` gives the game's own sentences, `onDialog` tells the page of its element, `area` gives the game area it opens in the middle of and is moved in. Download makes the backup when it is pressed, in Oddballz as in Petz 5 ([Backing up and restoring](../interface/backup-and-restore.md#backing-up-and-restoring)). `web/petz/browser-player-transfer-panel.js` re-exports it |
| Shared | `web/shared/browser-game-files.js` | The drop-down **Make files for:** of the Backup window and the parts of a set of files for an original game (the ZIP, what is left out, the window's lines), which Petz 5's files for the original Petz 5 and for Petz 4 use too ([files for the original Oddballz](#files-for-the-original-oddballz)) |
| Oddballz | `web/oddballz/backup.js` | `exportOddballzBackup`, `restoreOddballzBackup`, the row check and the sentences. Touches no browser storage; loaded when a row is first used |
| Oddballz | `web/oddballz/original-files.js` | `exportOddballzOriginalFiles`, the files for the original Oddballz. Touches no browser storage; loaded when they are first made |
| Oddballz | `web/oddballz/backup-page.js` | The two commands, the page's stores, the running playpen's part, the reload |
| Oddballz | `web/oddballz/storage.js` | `readOddballzBackupRows`, `replaceOddballzBackupRows`, `oddballzBackupRowName`, `oddballzDatabaseExists`, `oddballzSettingsKey`, `oddballzSettingsBackupStore`, `oddballzRestoreNotice` |

Petz 5's `web/petz/browser-player-backup.js` keeps its exports, its archive and its
messages. It now takes `exactKeys`, the settings store and the settings member's
checks from the shared core, and opens a backup through `openGameBackupArchive`.

**The archive** (`oddballz-player-backup-<timestamp>.zip`, STORE members, readable
with any ZIP tool):

| Member | Holds |
| --- | --- |
| `backup.json` | `{format: "oddballz-player-backup", version: 1, game, songs, photos, settings}`. `game` and `settings` name their member by SHA-256, size and count and are absent when there is nothing; `songs` and `photos` list each file by path, SHA-256, size and file times |
| `Oddballz/Game/saved.json` | The player's rows of `oddballz.game.v1`, `{format: "oddballz-saved-rows", version: 1, rows}`, one row a line in the order of their names |
| `Oddballz/Songs/<name>.wav` | Each of the player's Pop Box songs as the file a download gives (the store's `backupEntry`: the WAV, also for a song kept packed); path `songs\<name>` |
| `Oddballz/Palettes/<name>.bmp` | Each stored playpen palette (`manifest.palettes`, omitted when empty); path `palettes\<name>` |
| `Oddballz/Textures/<name>.bmp` | Each stored texture (`manifest.textures`, omitted when empty); path `textures\<name>` |
| `Oddballz/Skinz/<name>.bmp`, `Oddballz/Toyz/<name>.bmp` | Each stored Shelf or toy sheet (`manifest.pictures`, omitted when empty) |
| `Oddballz/Photos/<name>` | Each photo of the Picture Gallery as its file (the shared photo store's `loadFiles`, as Petz 5's backup); path `Photos\<name>` |
| `Oddballz/Settings/storage.json` | Every localStorage key that starts with `oddballz.` as `[key, value]` pairs in key order, `{format: "oddballz-browser-settings", version: 1, entries}` |

- **The rows** are these, by name: `slider/<tray>/<slot>` (a slot's values),
  `brain/<code>` (what an egg learned), `paint/<code>` and `paint/<code>/<stem>`
  (coats, with their ball layout), `toy/<id>` (the options, the tray, the Shelf),
  `pop-box/excluded` (the tunes left out), `egg-name/<tray>/<slot>` and
  `egg-notes/<page>`. Not carried: the `version` record (what wrote the database,
  written at every start) and `pop-box/imports` (an older build's songs, which are
  carried as songs). A row is the stored record itself; a byte table is
  `{"$bytes": "<hex>"}`.
- **Why one list of rows and not an egg profile per egg.** The original's profile
  (`.ini`) has fields for some of a slot's values and none for a brain, a coat or an
  option, and reading one back goes through the visit-date rule of an import. Only
  the rows themselves give back exactly what was stored, so the backup holds them
  and nothing derived from them. An egg's profile as an `.ini` is still Local
  Files' Egg Profiles folder.
- **Left out, and said.** A stored row whose shape this build cannot read, or
  whose value JSON cannot hold exactly, is not in the backup and stays in the
  browser; an old song that cannot be used likewise. The notice counts both.
  A row of a name this build does not know is passed over, as the game passes it.
- **Not carried.** A photo's gallery name and star (no part of its file, as in
  Petz 5). The portrait cache, the served files' caches and the old egg-pack
  database (derived or dead). The old photo album `oddballz.photos.v1` is moved
  into the gallery before a backup reads it, as opening the gallery does; a photo
  that cannot be moved stays there and is not in the backup.
- **No database for the asking.** Backup opens `oddballz.game.v1`, the songs and
  the gallery only where they exist (`oddballzDatabaseExists`: the upgrade of a
  missing database is aborted). The menu rows read nothing.

**Each game refuses the other's backup.** Both manifests are `backup.json`, and
`format` is the mark. Petz 5's Restore answers an Oddballz backup with "This is a
backup of Oddballz, not of Petz 5. Restore it in Oddballz, with File > Restore...
there." Oddballz's answers a backup of Petz 5 the other way round, and any other
archive, one without a mark included, with "This file is not an Oddballz backup."
A file that is no ZIP keeps the container's own refusal. A backup with a higher
`version` is refused as made by a newer game.

**Restore** checks the whole archive before it writes: `backup.json`'s keys, every
member against its entry (size and SHA-256), every row's shape, every song with
the store's own checks (and that the songs fit beside the stored ones), every
photo, every key (only `oddballz.` names, at most 256). A member the list does not
name, or a listed one that is missing, refuses the backup, as in Petz 5. Then:

| Step | Store | Guarantee |
| --- | --- | --- |
| 1 | Songs (`oddballz.local-files.v1`) | Added in one transaction: all or none. A stored name is kept |
| 2 | Photos (`oddballz.gallery.v1`) | Added in one transaction. A stored name is kept |
| 3 | Rows (`oddballz.game.v1`) | Replaced as one set in one transaction (`replaceOddballzBackupRows`): every stored row with a player's name is deleted and the backup's are put. The old set or the new one, never a mix inside the database. Rows of other names are untouched |
| 4 | Settings (localStorage) | Replaced as one set; a failed write puts the previous keys back |

A failure, or a page closed, between two steps leaves each store whole in its old
or its new state; the same restore again completes it. Files are only added;
rows and settings are replaced, since a slot's values cannot be merged key by key
with another game's. A backup without rows or without settings leaves this
browser's as they are.

**While the playpen runs.** Backup first asks the playpen to save what is in play
(`checkpointNow`, the save a hidden page makes), and nothing is paused. Restore
asks nothing until the archive is good; then the playpen makes its last save and
is retired (`finish`: the leave-time save, then no more writes), because a
leave-time write puts the rows this connection last saw and would cover the
restored ones. The stores are written and the page is loaded again, also when a
step fails after that point. The next start says what was restored (one sentence
kept in the tab's session storage, `oddballz.restore-notice`).

**Limits.** Another Oddballz tab that is open keeps saving its own state: the
window says to close other tabs first, as Petz 5's does. The songs' Pop Box bounds
(31 tunes with the box's own, 64 MiB) are not applied by a restore, only the
store's own; songs beyond what the box lists stay stored.

Tests: `tests/shared/browser-backup-core.test.mjs`,
`tests/oddballz/oddballz-backup.test.mjs` (round trip of every row kind, a packed
and a plain song, photos, preferences; what is left out; both refusals; damaged
archives; a failure between each pair of steps; the leave-time save) and
`tests/oddballz/oddballz-backup-page.test.mjs`; in a browser, the step
`local_files_backup` of `tests/oddballz/check_browser_oddballz_playpen.py`.

Checked by `tests/oddballz/oddballz-shell.test.mjs` on a model of one origin holding
both games' data (Petz 5's reset at both scopes, then the Oddballz reset) and
by `tests/shared/check_browser_game_chooser.py` in a browser, on the data the running
Petz 5 game itself had saved
([what they cover](testing/page-and-chooser.md#game-chooser-and-the-oddballz-page)).

The timer's pointer sample accounts for a playpen canvas that has moved within the page, even when its size and the browser window position stay fixed. This follows the original shell's per-update screen-to-client conversion at 11b0:286e. A stationary contact keeps its button history while its stage coordinates change. Only movement of the desktop window sets the window-moved flag.

The focused stationary-pointer reflow and desktop-window movement regressions use synthetic events and the real shell sampler; browser-specific layout and device behavior have not been measured. A separate regression exercises a completed touch tap on a loose egg followed by hardware mouse movement before the next update. The touch adapter supplies the press at the egg and its release at the finger lift before the hand follows the mouse; the original egg applies the resulting left-release displacement at 1130:0ed6.
