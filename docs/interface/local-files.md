# File > File Manager

[Documentation](../README.md) | [Interface](README.md)

File > File Manager is the window in which a player adds, switches, downloads and deletes the content files and pets
kept in this browser. Petz, Oddballz and Babyz share the window. This page describes the window, then how the files are stored and reach
the game. Petz 5's File > Import From, which the port runs from that window, has
[a page of its own](../petz/interface/import-from.md).

In Petz, choose **Recycle Bin** to see files deleted in File Manager. Select a file and
choose **Restore**, double-click it or press Enter. Each file expires 72 hours after
deletion. When the game is closed, cleanup resumes at the next start. The
[Recycle Bin](../../web/petz/browser-recycle-bin.js) keeps deleted files locally,
outside the active folders and backups. It keeps both versions when a newer
file prevents a restore. Rename the newer file or move it out of the way first.
A downloaded voice engine is a cache and is still removed immediately.

On a narrow screen each row puts the filename and size above its type and status.
Tap **Folders** to change categories or **Upload** to add files. **File Actions**
opens the remaining commands and export settings. Tap a folder in the path
to go back to it. Storage information scrolls with the list so the controls at
the bottom remain accessible.

In desktop Petz, each category supported by the [AI Asset Editor](../petz/interface/asset-editor.md) has an **Editor** folder. For example, **Clothes > Editor** lists saved garment drafts and installed garments from the editor. It includes drafts saved in older subfolders. Look under **Wallpapers > Editor** for Petz 4 Playpen wallpaper drafts. Double-click a row to open a copy. The status column shows the game it was made for. Deleting a draft leaves the installed file in place.

### Installed desktop games

The desktop Petz, Oddballz and Image Maker apps keep supported player files as ordinary files under `resources/petz/`, `resources/oddballz/` or `resources/image-maker/` (`Animations/*.json` for saved animation setups, plus `Palettes` and `Textures`). Desktop Babyz (`org.reframed.babyz`) keeps its saves, photos and Baby Book in its WebView profile instead and omits a separate resources directory ([Babyz storage](../babyz/storage.md)). Windows places `resources/<game>/` beside the game executable. Linux places it beside the installed game’s `payload` directory. macOS places it beside the signed application bundle. A Windows per-user installation normally has a writable installation directory. System-wide installs on Linux or macOS often require administrator privileges to change that directory.

When the installation directory is read-only, the game creates the same directory structure in its per-user application data directory. It remembers that choice across updates. The Local Files API reports the actual directory and the installation directory. Imported bytes remain separate from the package files replaced during an update. A Petz save can be found under `Adopted Petz`, a custom playscene under `Area`, and the Oddballz live checkpoint under `Profiles`.

On Windows, uninstalling removes the game and its bundled files. The uninstaller keeps the player-created resources folder, WebView profile and settings. Reinstall under the same Windows account and in the same folder to resume with both the profile and those files.

On macOS, quit the game and move its `.app` to the Trash to uninstall it. Player files beside the bundle stay in place. For a read-only installation, look under `~/Library/Application Support/<identifier>/resources/`. On Linux, removing or purging the `.deb` removes the packaged game files. Files the game created beside `payload` stay on disk. The per-user resource directory is `$XDG_DATA_HOME/<identifier>/resources/`, normally `~/.local/share/<identifier>/resources/`. The identifier is `org.reframed.petz`, `org.reframed.oddballz` or `org.reframed.image-maker`. Both uninstall methods also preserve the desktop webview profile that holds browser-based game data and preferences. Reinstall the same game under the same account to use that profile again. If the player files were beside the macOS bundle, put the app back in the same folder.

The game checks a file’s SHA-256 digest before replacing, moving or deleting it. An edit made in another program changes the digest and causes the in-game operation to report a conflict. A restore validates each incoming file and keeps existing names, including names that differ only in case. The game stages new files beside their destinations and uses a recovery journal during publication. Individual files appear complete on disk. A separate program watching several directories can observe files arriving one by one during a multi-file restore.

## File > File Manager

**File Manager...** (a port addition, command 61403, control key
`menu.file.local_files`) has the place of the original's Select Skinz... row in the
File menu ([what became of that row](../petz/interface/menus.md#file--select-skinz)). It opens a
classic window inside the game area that works like a small file explorer for
content files the player owns. The files stay in this browser
([storage](#how-local-files-are-stored)); nothing is uploaded. It is separate from
[Options > Mods](../petz/interface/mods.md#options--mods), which installs packs from a catalog.

The Welcome page's **Files** button opens the same window while the Intro pages
are up, also at startup, before the game runs: the window comes above the page
and lists what it lists in the game (the player's pets and files and the game's
own, since the game is already there); what would change the game while the page
is up is refused with its reason (the game is busy). Its Reload game starts the
page again at once (nothing has started that would need saving), and closing it
brings the Welcome page back. A deployment that hides or disables File > File Manager...
hides or greys the button.

Before Run and after Close, the page's File menu offers **File Manager...**,
**Picture Gallery...**, **Backup...** and **Restore...**; Save Petz is omitted,
since nothing is running to save. A player whose files keep the game from
starting can delete them or switch them off there before pressing Run. Every
action of this menu is guarded: what one fails at is said in the calm window of
an error the page recovered from, and the page, Run included, stays as it was
([`browser-application-menu-platform.js`](../../web/shared/browser-application-menu-platform.js)
`attachBrowserIdleFileMenu`).

### The window

**Layout.** On the left are the folders: Petz (the player's pets, first, and the
folder the window opens on), then the content folders Skinz, Loading Screen, Songz, Sounds, Breeds,
Palettes, Textures, Toyz, Clothes, Playscenes, Wallpapers and Hosts, and last Voice Commands Engine, which is no folder of the game's; a folder
that holds files of the player's shows their number. Above the lists are **Upload...**, **Upload Folder...**,
**Download**, **Rename** and **Delete**. On the right are the files of
the chosen folder: a check box column, then name, type, size and whose they are:
**Yours**, **Game file**, **Yours (replaces the game's)** or, in Skinz, **From a
mod**. Every row is one line: the name column is wide enough for the longest of the
game's own file names ("RingMaster Sweater CircHost.clo"), and a longer name of the
player's is cut with an ellipsis and shown whole as the row's tooltip. Below the
lists a note says in plain words what the folder is for and what to do ("Songs for
the Music Box. Add .wav files; tick or untick a song to choose which ones play."),
with at most a sentence or two of what matters to a player and, in a folder that
takes files, a "What files work?" line; the exact rules are in the sentence that
refuses a file. Two lines report the last action, a dashed box takes dropped files,
a list says what happened to each added file, and a line gives the number and total
size of the player's files against the most the deployment lets a player keep here,
1024 MB unless `PETZ_LOCAL_FILES_MAX_MB` says otherwise (playscenes are kept with the
ones the Editor saves and are not counted there; the most files is 1,000 unless
`PETZ_LOCAL_FILES_MAX_FILES` says otherwise). Below that line, in Petz 5, the
[storage summary](#the-storage-summary) says what this browser keeps. At the bottom is **Reload game**, on
the left (Petz 5 only). Close and Help sit on the right. The title-bar X and Escape also close the window.

The desktop apps show the file count and space used. Their Local Files libraries have no application quota for total bytes or file count. Available device storage, file format requirements and ZIP limits still apply.

**Base Game.** Petz, Oddballz and Babyz use the same folder view. Each category
with bundled files groups them in **Base Game**. Personal files stay in their
own folders. A replacement stays with the player's files until removed, when
the original reappears in Base Game. The built-in folders are read-only.
Importing while browsing one returns to the category.

Where a folder has a checkbox, clear it to turn off eligible files in the
folder and its subfolders. Check it again to restore just the choices changed
by that switch. Required files and files in use stay available. Single-choice
controls such as the Case skin still work individually. Babyz lists household
babies, visitors at Grandma's House, personal records, photos, Baby Books and
custom `.bmp` textures, which have no on/off setting.

**Navigation.** Single-click a row to select it. Double-click a folder or press
Enter to open it. Use the address bar to go to an ancestor, or use Alt+Left,
Alt+Right and Alt+Up for Back, Forward and Up. F5 reloads files and folder changes from other windows.
Right-click a row or press Shift+F10 for its actions. Ctrl+Shift+N makes a new
folder within a category. Drag items onto a folder or use Move To. Drop files
from the computer onto a folder or address bar ancestor to import there. Only empty
folders can be deleted. Uploading or dropping files while a subfolder is open
puts new files of that category there. Files of another type still go to their
own category and replacements keep their existing location.

**Selecting several rows.** Ctrl-click or Command-click to add or remove a row.
Shift-click or hold Shift with the arrow keys, Home, End, Page Up or Page Down
to select a range. Hold Ctrl or Command with Shift to add a range.
Ctrl+Arrow moves focus without changing the selection and Ctrl+Space toggles
the focused row. Ctrl+A or Command+A selects all visible rows. Press it again
to clear the selection. Escape clears a multiple selection.

Right-click a selected row for group actions. Drag the selection or use Move To
to move personal files and folders together. Space switches eligible items off
together if any are on, or on if all are off. Rename and Download work on one
item at a time. Delete also accepts multiple files in **Petz** and **Returned**.

Folders are an index in each game's settings. Moving a file between subfolders
does not change its game path, switch it off or allow two files with the same
name in one category. Each category keeps its original rules for replacing,
renaming, exporting and deleting files. A category cannot move inside another.
See the [shared folder index](../../web/shared/browser-file-manager-folders.js).

**Download, Rename, Delete.** These apply to the player's own files. With a file
chosen, **Enter** downloads it, **F2** renames it (a box with the name, Enter or OK
to confirm) and **Delete** deletes it after a question; in Skinz, **Space** ticks
the chosen skin. Up, Down, Home and End move
through a list, Left and Right move between the folders and the files, Tab stays
inside the window, and Escape leaves a question or the rename box first and then
closes the window. The game's own files cannot be renamed, deleted or downloaded;
trying says so. For a playscene these are done by the running game, which may
refuse one that is in use ([the folders](#the-folders)); Download gives the stored file's exact bytes.
In Petz 5 the first line ends with the Backup window's drop-down, **Make files for:**
([the choice](../petz/interface/file-storage.md#make-files-for-the-game-a-download-is-made-for)). With
*Reframed* Download exports modern editable JSON or flat ZIP packages where supported (`.palette.json`, `.breed.json` or `.breed.zip`, `.toy.json` or `.toy.zip`, `.clo.json` or `.clo.zip`, `.voice.zip`, `.playscene.zip`, and `.pet` or `.pet.json`). With *Petz 5* Download compiles Reframed formats back into retail Petz 5 files (`.pet`, `.cat`/`.dog`, `.toy`/`.clo`, `.env`, 8-bit `.bmp` palettes and `Resource/Catz` or `Resource/Dogz` voice folder ZIPs). With *Petz 4* it compiles supported saves, breeds, toys, clothes, palettes, songs and voice packs into Petz 4's layout and refuses incompatible items with their reason unless **Ignore errors** is ticked ([files for Petz 4](../petz/interface/file-storage.md#files-for-petz-4)).
Oddballz's window has no such line and offers direct `.INI` and `.egg.json` exports on egg profiles.

**Phone mode.** On a small screen the window is reflowed like the other port
panels: the folder list above the file list, 44-pixel buttons, rows and rename box,
a 44-pixel Reload game and close box, inside the screen at 390 × 844 and 844 × 390. Its size there differs from the
desktop's but is again one size for every folder, and every row is one 44-pixel
line, cut with an ellipsis where the screen is too narrow. A skin is ticked by
tapping its box.

### Adding files

**Adding folders and archives.** Use **Upload Folder...** for a directory,
**Upload...** for ZIP, 7z, RAR, TAR or compressed TAR (gzip, bzip2 or xz),
or drag them into File Manager. A folder containing different kinds of files
appears under each category that accepted a file. Only folders with imported
files are created. Existing files keep their placement when replaced.
Files still share the game's filename rules within each category.

The [import reader](../../web/shared/browser-file-import.js) allows 1,024
files, 32 archives, 16 folder levels and 64 MiB of expanded data in a batch.
The game's individual file limit applies to archives and their members.
The [archive worker](../../web/shared/browser-file-archive-worker.js) reads
one archive at a time on the device. It rejects links, unsafe paths and
encrypted entries. Extract password-protected archives before uploading.
Archives inside archives stay closed. Use Restore for a game backup.

**Adding files.** **Upload...** opens the browser's file chooser for any number of
files, and files can be dropped anywhere on the window. The player does not choose
a folder: each file is identified by its contents, not its name, checked, and put in
the folder of its kind. The window then lists what happened to each file, for
example "Rain Song.wav → Music: added. It was saved in a form the game can play.
Available in this game." A selection of loose files takes up to 32 at a time. A file that
would take the player's files past either limit is refused ("There is no room left:
your files may take up to 1024 MB together. Delete one first.", "You already have
1000 files. Delete one first."). A deployment may lower a limit below what a player
already keeps: nothing is deleted and every file still works, the line shows the real
total against the new limit ("Yours: 1 file, 20.0 MB of the 16 MB you can keep
here."), and each new file is refused with "Your files take more than the 16 MB you
can keep here. They all still work, but nothing more can be added until you delete
some." (or the same about the number of files) until they fit again. Where the limit
is below 32 MB, a file larger than all of it is refused as too large.

| A file that is | Goes to | Used |
| --- | --- | --- |
| A Case skin: an uncompressed 800 × 600, 24-bit BMP in the Skinz layout, or an 800 × 600 PNG (converted to that BMP) | Skinz | At once: tick it there to put it on the Case |
| A song: a WAV file of plain PCM, 8 or 16 bit, mono or stereo, 8,000 to 48,000 Hz, at most 10 minutes and 64 MB once unpacked for playing (about 3 minutes of 44.1 kHz stereo, 6 minutes of 44.1 kHz mono, 10 minutes at 22 kHz) | Music (the Music Box's `Resource\Songz`) | During play |
| A playscene made in the Playscene Editor: an `.env` file with the Editor's header that passes the [playscene check](../petz/interface/file-storage.md#the-playscene-check), or an editable Reframed `.playscene.zip` / `.playscene.json` package ([`reframed-playscene-format.js`](../../web/petz/reframed-playscene-format.js)) | Playscenes (`Resource\Area`) | At once: Go To > Custom Scenes lists it |
| A Petz 5 pet (`.pet` or `.pet.json`, [`reframed-pet-save.js`](../../web/petz/reframed-pet-save.js)) that passes the strict pet reader | Petz (the game's pet storage) | During play |
| A Petz 4 or Petz 3 pet (`.pet` or `.pet.json`), a Petz II pet, a Catz 1.0 cat (`.cat`), a Dogz 1.0 dog (`dogz.ini`, with its `saved.lnz`) | Petz | At once: the game's own import for that game, with its own questions |
| A 256-colour palette: a Reframed `.palette.json` file ([`browser-palette-file.js`](../../web/shared/browser-palette-file.js)), an uncompressed 8-bit 256-colour Windows `.bmp`, or a 768/772-byte Adobe `.act` table | Palettes | During play (Petz, Oddballz and Babyz) |
| A custom breed (`.cat`, `.dog`, `.breed.json`, `.breed.zip`, [`reframed-breed-format.js`](../../web/petz/reframed-breed-format.js)), toy or garment (`.toy`, `.clo`, `.toy.json`, `.clo.json`, `.toy.zip`, `.clo.zip`, [`reframed-item-format.js`](../../web/petz/reframed-item-format.js)), or voice pack (`.pzsound`, `.voice.zip`, `.voice.json`, [`reframed-voice-format.js`](../../web/petz/reframed-voice-format.js)) | Breeds, Toyz, Clothes or Sounds | During play |

A song is stored as a cleaned WAV: the same samples under the plain 44-byte header
the game's own songs have, without the extra chunks editors add. **Download** gives
that cleaned file, not the uploaded one. A song's name is its file name; as in the
original, a song whose name begins with "love" is one of the Music Box's romance
songs.

**What is refused.** A file the game cannot use is not stored, and its line says
why in a sentence: a picture of another size or depth (with its size), a compressed
or damaged WAV, sound with more than two channels, another bit depth or sample
rate, a song longer than 10 minutes or larger than 64 MB unpacked, a file over
32 MB, a name with characters the
game's file names cannot hold or longer than 100 characters, a name beginning with
`mod_` (kept for mods), a playscene file that is damaged or that the Editor did
not write that way, one whose pictures or sounds the game cannot use (each with
the part the check stopped at), a playscene name the game cannot use or one of the
game's own, a program, a nested archive, a mod pack (those belong to
Options > Mods), and any file of an unknown kind. A pet file is not stored here:
it goes to the Petz folder ([the folders](#the-folders)), whose refusals have sentences of their own.

**Replacing one of the game's files.** A file may have the name of one of the
game's own files (for example a song called `Blinky.wav`). The window then asks
first: "Same name as one of the game's own files... Yours will be used in its place. The game's file is not lost: delete yours to bring it
back." **Replace** stores it, **Skip** does not. The game's file is never changed:
the player's file takes its place. Deleting the replacement restores the
original. Uploading a file with the name of one of
the player's own files asks the same way. Renaming a file to the name of a game
file is refused; upload a file with that name instead. Playscenes differ in one
point: one of the game's own cannot be replaced at all, by an upload or by a
rename; a playscene of the player's is replaced after the same question, unless it
is in use.

**When a change takes effect.** File Manager updates the running game.
The Music Box refreshes its list when songs change. Go To and the Adoption
Center read the revised catalogs. Active pets can keep resources already
loaded into their sprites. Put a pet away and take it back out to load a
new breed definition, sound list or coat texture. The Case reloads its current skin when the file changes and
returns to the default skin when the file disappears, provided skin selection is available.

**A file that no longer passes its checks.** Each stored file is checked again when
a game starts. One that fails (its bytes no longer match what was stored) is left
out, the game starts, a notice over the game area says so, and the window marks the
row "left out" with a code so that it can be deleted.

### Reload game

The button at the bottom left is always
there. It runs the game's own quit question, save and close, then the page starts
again (as the Mods window's Restart Now does), and once the game is ready the
window opens again as it was: the same folder, the same chosen row, both lists
scrolled as they were, the focus on that row, and the lines about the files added
last. A start's first update builds the first scene. Where it fetches the room's
files first (the Adoption Center, where a game without a pet out starts) that
update is a task of the game's own, some seconds long, and the game area, with
every window in it, takes no input until it has ended
([the game's dialogs above the port's windows](page-and-windows.md#port-windows-under-the-games-dialogs)
describes the other case of a window that waits); a game that starts in the room
it was left in, with a pet out, has no such task. The reopened window is
therefore not shown during that time: the page opens it on the first animation
frame that finds that an update has run since the start (the moment the
"Building…" progress line goes) and that the game area is not inert, both of
which the page reads the same way on the main-thread and the worker runtime. It
then has the keyboard at once, on that row, so that the arrow keys go on from
the chosen file and Escape closes the window. A start that does not get ready
within 30 seconds still gets its window, which then takes the keyboard as soon
as the game area answers; a start that fails, or a game closed before it was
ready, gets none. The window opened from the File menu or from the Welcome
page's Files button opens at once, as before.
Only this button reopens the window: an ordinary reload of the page does not,
and a start that fails shows its failure page as usual. It is greyed, with the
reason beside it, while a reload is not possible: while files are being added
("Wait until your files are added."), while another change is being made, while a
question is open ("Answer the question above first.") or while a file is being
renamed ("Finish renaming first.").

The place the window reopens at (its folder, chosen row, the two lists' scroll and the lines about the files
added last) is left in this tab's session storage under `petz-local-files.reopen`, written only once the game has
saved and closed. The next start reads it once and removes it at once.

### The folders

**Button Colors** opens one picker for **Text & Icons**, **Background** and **Divider Lines**. Choose a swatch, use the wheel, or enter a hex, RGB or HSV value. Switch between the three controls to preview the combination. **Default** resets only the selected control. By default, divider lines follow the background color or use the skin's original lines. **OK** saves all three choices in this browser and applies them across skins. The Case search field uses the same colors, even when it is already open. **Cancel** discards the changes.

**Loading Screen.** In Petz, Oddballz and Babyz, **Loading Screen** (`splash`,
[`browser-loading-picture.js`](../../web/shared/browser-loading-picture.js))
lets the player replace the startup loading picture shown above the progress
bar. Open **Loading Screen** before uploading a `.bmp`, `.png` or `.jxl`
picture up to 4096 by 4096 pixels and 16 MB. Uploads are normalized to an
uncompressed 24-bit Windows BMP, packed losslessly in the game's Local Files
store, included in **File > Back Up** and **Restore** (`Splash/`), and mirrored
into `CacheStorage` when ticked so the next page open displays the chosen logo
right away. **Base Game** lists `Default.bmp`, which can be ticked to return to
the built-in Reframed logo or downloaded as an 812 by 792 template to paint
over. Deleting the active custom picture restores `Default.bmp`.

**The Case's skin.** In the Skinz folder the check box column is the Case's skin, a
single choice: exactly one skin is ticked, the one the Case wears. The folder lists the player's skins, the game's own `Default.bmp`, `Travel.bmp` and `Mythos Case.bmp`, and
the skins of enabled [mod packs](../petz/interface/mods.md#options--mods) (read-only rows, "From a mod").
Ticking another skin puts it on the Case at once: click its box, press Space on the
row, or double-click the row (on a touch screen, tap its box).
The ticked skin cannot be unticked, since the Case always wears one: tick another,
or `Default.bmp` to go back to the original look. The choice is the original's
Select Skinz command ([what became of it](../petz/interface/menus.md#file--select-skinz)) and is saved the same way. A
skin that was chosen with the former picker, or whose file was deleted since, is
not in the folder: while the Case wears it, it is listed, ticked, as "Not in this
folder".

**Playscenes.** A playscene made in the Playscene Editor is one `.env` file: its
backdrop, menu icon, sprite pictures and sounds are inside it, so nothing else is
added with it and no part can be missing. The whole file is read by a strict
reader before it is kept ([what it checks](../petz/interface/file-storage.md#the-playscene-check)).
The file's name is the playscene's name in the game: at most 49 characters,
English letters, digits, spaces and punctuation, without a dot. An added playscene
is in **Go To > Custom Scenes** at once, without a restart ("Flower Corner.env →
Playscenes: added. It is in Go To > Custom Scenes now."), and a rename or a
deletion shows there at once too. The playscenes saved in this browser's Editor
are in the same folder as the player's own and can be downloaded, renamed and
deleted there: an added playscene and a saved one are the same kind of stored
file, and the Editor can open either
([limits when editing one from elsewhere](../petz/interface/file-storage.md#playscenes)). The game's
own playscenes are listed as game files; they are program modules, and a file with
the name of one is refused instead of replacing it.

A playscene that is in use cannot be renamed, replaced or deleted, and the window
says which case applies: the player is in it or on the way to it ("Go to another
room first"); it is open in the Playscene Editor while the player is in the Editor
("Leave the Editor first"); or toys are in it ("they would be lost. Go there and
take them out first": the toys of a room are kept under the room's name).

**Textures.** Open Textures before uploading separate BMP files supplied with
a hexed pet or breed. Use the filenames in its texture list. Reload after adding,
replacing or switching files. An indexed BMP can also be a palette, so the folder
selected at the start of the upload determines how File Manager reads it.

Textures accepts uncompressed bottom-up Windows BMPs up to 1024 × 1024 pixels,
either 8-bit indexed or 24-bit. Import pads a shorter colour table to 256
entries without changing the pixel indices. Backup keeps textures under
`Resource\Textures`. When the usual resource and file lookups miss, the
[texture loader](../../web/petz/native-texture-loading.js) tries an enabled
texture with the same filename, ignoring case and the original directory.
Subfolders organize one shared set of filenames. The renderer maps 24-bit
pixels to the game palette without changing the stored file.

**Toy and clothing palettes.** Add an indexed BMP to **Palettes**.
Open **Toyz** or **Clothes**, open **Base Game**, and click an item's
name to choose its palette. The checkbox still controls availability. Choose
**Game Palette** to clear the override. **Enable Palette Swaps** in Hex Options
controls whether assigned palettes are used. A disabled or missing palette
keeps its assignment for when the file returns.

**Addballz Palette** controls extra balls on a toy or garment. Choose
**Same as Ballz** to follow the item's palette (the default), **Game Palette**
to keep the original colors, or another palette to mix two sets of colors.
This setting has no effect on items without extra balls.

**Keep Original Outlines** controls whether an item's palette replaces outline
and system colors (`0` through `9` and `229` through `255`, including `244`
black outlines and pupils and `245` white highlights) or keeps them from the
Game Palette while taking coat and eye shades `10` through `228` from the
custom palette. Choose **Inherit** to follow **Keep Original Outline And System
Colors On Items** in Hex Options, or set **On** or **Off** for one item.

Each choice follows the item file across all copies. Worn garments recolor
only the parts and lines they replace or add. Indexed frames use the selected
palette directly. Full-color frames use the game's color lookup to find a
palette index before applying the original transparency.

**Breeds and palettes.** Open **Breeds** to choose **Catz**, **Dogz**, **Pigz** or **Bunnyz**.
Each species keeps its own subfolders, switches and desktop **Editor** link.
**Catz** and **Dogz** take breed files including a `.cat` or
`.dog` made from one of the game's breeds, for Petz 5 or Petz 4, by changing its
looks, sounds and name ([what is accepted](../petz/interface/file-storage.md#players-breed-files)).
File Manager checks the breed’s parent program and species before saving it.
The game lists a breed file only under
the breed's own name, so a file given under another name is kept under the breed's
and the line says so; Rename refuses a name that is not the breed's ("This breed
calls itself ..."). A file named like one of the game's breeds, with that breed's
number, takes its place after the usual warning, and deleting it brings the game's
breed back. Two added breeds cannot share a breed number or a listed name: the
second is refused and names the first. Palettes takes the colour palettes such
breeds name: an uncompressed 8-bit Windows bitmap with 256 colours, `name.bmp`. An
8-bit bitmap is never taken for a Case skin, which is 24-bit.

Breed and palette files can change during play. A breed's row
says what became of it: "Yours, palette NAME" or "Yours, palette NAME missing" for a
breed that names a palette, and "Yours, not loaded" for one the game left out;
choosing that row says why in the status line, in the breed loader's words, and
choosing a breed whose palette is missing says which file to add. Deleting a breed
that one of the player's pets is of asks first with a different question: the pet
is not lost, the game says that its breed file is missing when the pet is taken
out, and the pet comes back when the file is added again.

**Adding toys and clothes.** Drop a Petz 4 or Petz 5 `.toy` or `.clo` file into
File Manager. Toys named `.toyz` are stored as `.toy`. Check the source game
in the file list and select a row for its item ID. The Case and closets update
during play. A toy already out or clothing already worn keeps its current look
until you put it away and take it out again.

- Keep the original ID to replace an item's appearance. File Manager asks before
  replacing a file. Delete the imported copy to restore the original.
- Give a closet item an unused ID to keep both versions. Petz 4 toys can also
  use IDs from 32768 through 65534. File Manager shows the number in the file. If the internal
  name is unchanged, File Manager uses the new filename or adds the ID to the name.
  An update with the same custom ID asks before replacing the installed item
  and keeps its path so that saved outfits and rooms can still find it.
  Extra toys with a Case picture also appear in the Case without changing
  the saved list of unlocked toys.
- Unticking a row hides it from the shelves. The item stays available to rooms
  and saved pets that use it. Put a new toy away or take a new garment off before
  deleting its file.

When a recognized Petz 4 edit uses a stock behavior, the upload result and
the selected row name it. You can also import your own Despawn Phaser, Pet
Despawn Phaser or Sleep Ray. These toys only appear after import. Reframed
handles [their effects](../petz/world/toys-in-the-port.md#rays-imported-through-file-manager)
without running Windows code from the file.

Custom copies of the Coal Bag, individual treat boxes, Candy Hearts, Olive
Treat Dish, Cheese, Water, Flea, Perfume and Love Potion Spray Bottles, Xmas
Light Box, Xmas Ornament Box and Yellow Cat Dancer can use their own pictures
for what they dispense. Retail Petz 4 and Petz 5 items whose colour, flavour
or other adjective values were edited in place (for example with Tinker), as
well as custom `.toy` and `.clo` modules compiled with the C++ item SDK, map
to the matching stock template and apply their configured adjectives without
running Windows code from the file. Some toys with several parts, such as a
Paint Can and its brush, still need the original ID to replace the stock toy.

Compatible changes to sprites, textures, colors and model data are read
from the file. Petz 4 shelf pictures keep
their transparency. Simple toy models can replace painted markings with
extra balls and connecting lines while keeping their original skeleton,
including starter 3D templates whose stock `LNZ` lives in `Petz 5 Rez.dll`
(Milk Bottle, Bone, Stick and Tug Toy).
Incompatible original host costumes can use the built-in definition.
Select the file to see a compatibility notice.

A garment with its own ID can replace one Add Clothing model with another.
It can use a different clothing slot and its own connected geometry.
Cats and dogs can share the same three size values and anchor or use
separate ones. A size row can end with `-1 -1` to keep all the balls
and lines. This import path accepts up to 16 textures, 64 balls
including the anchor and 128 lines. It expects no remap table. Stock
replacements still keep the original slot and attachments.

A toy or garment can carry its own indexed BMP patterns inside the `.toy` or `.clo`.
File Manager loads these automatically. If a pattern comes as a
separate BMP, add it to **Textures** with its original filename.

**Pigz and Bunnyz.** Add a pig or bunny breed as `.pig` or `.bunny`. A breed made
from the original Pig.dog or Bunny.cat can also use its original extension.
The loader checks the actual parent before assigning the file to its folder.
**Breeds > Pigz** always lists the pig (`Pig.pig`) and **Breeds > Bunnyz** the bunny (`Bunny.bunny`), and each row's box says whether that animal is
adoptable ([the port's deviation](../petz/pets/pigs-and-bunnies.md#adoptable-pigs-and-bunnies-port-addition-deliberate-deviation)):
ticked, Pick A Pet lists it, it arrives able to breed and a pair of it can have
litters; unticked, the game is the original for that animal. The two are
independent. The Adoption Center uses each choice immediately.
While the player keeps a pig (or a
bunny), its box cannot be unticked ("One of your pets is a pig, so pigs stay
adoptable."): without the animal's breed file in its folder the game would have
nowhere to load that pet from. Each choice is kept per browser
(`petz-port.pigs`, `petz-port.bunnies`); the single choice the former General
Options box kept (`petz-port.pigs-bunnies`) sets both the same, once; without one the
deployment's default applies to each. With an animal off the game keeps the pig as
`Dogz\Pig.dog` or the bunny as `Catz\Bunny.cat`; the window lists them in Pigz
and Bunnyz in either case. A deployment that
hides the key `menu.options.general_options.pigs_bunnies` shows both rows without a
box; one that disables it refuses a change ("Pigs and bunnies cannot be turned on or
off in this game.").

**Petz.** The first folder lists the player's pets: their saved files in the
game's Adopted Petz folder ([pet storage](../petz/interface/file-storage.md#where-the-game-keeps-pets)), one
one-line row each, "<name> the <breed>", the breed as the Case's Pick A Pet list
shows it, with the file name as the row's tooltip. Type is the animal (Cat, Dog,
Pig, Bunny: pigs and bunnies are listed too), Size the file's, and the column
headed **Where** (Whose in the other folders) says where the pet is: **Out in the
game** (in a room or at the Petz door), **In the Case**, or, for a file the game
did not load as one of the player's pets, **Not in the game**. A newborn that
still depends on its mother is kept in her file and has no row of its own.

Untick a pet or subfolder to save the pets and hide them from play. Tick it
again to bring them back to the Case. Restoring a folder keeps individually disabled pets
off. The game skips disabled saves during startup and later directory scans.
Their names stay reserved for adoption and renaming. Their files remain in
**Petz** for download and backup. Click the pet's name to open Hex Options.

*Adding a pet.* **Upload...** and files dropped on the window are the one way to
import a pet. The game a file came from is recognised by its bytes (never by its
name), and the file is read whole by a strict reader before any of it reaches the
game, then imported by the import of that game: File > Import From's own code, with
the file already chosen, so the game's dialog 168 (Auto Search, Manual Search) and
its file picker are skipped and every dialog after the file choice is the
original's and lies over the window, which waits under it ("Importing <file>.
Answer the game's questions…"):

| A file that is | Imported by | Then |
| --- | --- | --- |
| A Petz 5 pet | File Manager commits the file to pet storage and scans the folder | In the Case at once when the game is running |
| A Petz 3 or Petz 4 pet (one format: the bytes cannot say which) | the Petz 3 importer, which takes either: "Put Petz Away" while a pet is out, the owner's name if the game has none, the confirmation (dialog 192) | In the Case at once |
| A Petz II pet | the Petz II importer: the same, with the sex question (dialog 171) | In the Case at once |
| A Catz 1.0 cat (its INI, the `.cat` Catz 1.0 kept) | the Catz 1.0 importer: the sex question and "Petz Imported" | In the Case at once |
| A Dogz 1.0 dog: its `dogz.ini` and `saved.lnz` (its colours), chosen or dropped together, with its `Dogz.exe` if it comes | the Dogz 1.0 importer, which reads the two by those names | In the Case at once |

Each line says which game a file was recognised as and whether it was imported
("…imported from Catz 1.0. It is in the Case.", "…was not imported from Petz II.
The game said why, or the import was cancelled."). A Catz 1.0 cat is its one file
(its colours are in it). A Dogz 1.0 dog is two files, read by those names from one
folder, which here is shared by every uploaded file: one of them without the other
is refused with one sentence ("It is part of a Dogz 1.0 dog, which is two files:
add its dogz.ini and saved.lnz together"), so that the importer never reads another
dog's colours, and a second dog in the same upload is refused. Nothing is guessed:
a file that claims a game but fails its reader is refused naming that game ("It is
a Catz 1.0 pet file that is damaged…", with the reader's reason), and a file named
like a pet (`.pet`) that none of these games wrote is refused too. A Petz 5 file
with the name of a pet file the player has is refused; give it another name. A
deployment's restriction of an Import From row
([deployment settings](../setup/deployment-menus-and-routes.md#native-game-menus)) holds here too:
that game's files are refused ("Importing Petz II pets is turned off in this game.").
Where Local Files cannot be opened, File > Import From keeps its rows with their
own flows ([below](../petz/interface/import-from.md)), Auto Search included.

A Petz 5, Petz 4 or Petz 3 pet that was edited by hand is taken as it is where the
game's own loader reads a value without a check: any sex byte and any spayed byte, any
32-bit value in the nine saved traits (energy to age), and any bytes in the two LnZ
texts. The file keeps them. How the game treats such values is recorded with the
[original-game fixes](../petz/engine/bugs/original/age-or-fatness-outside-0-to-100-shapes-the-pet.md).
Everything else in the file is checked as for any pet file.

**Neglect...** Select one pet in **Petz**, then use the toolbar or right-click menu.
Confirm **Yes** to make the pet run away. The game puts it away if needed and
shows the Runaway Petz dialog. **No** is the default. An ineligible pet, a
disabled file or a multiple selection leaves the action disabled. The game
checks the filename, roster ID and saved pet identity again after confirmation.

**Petz > Runaway** holds pets that left through neglect. **Petz > Returned**
holds pets returned through the Petz Profile. In either folder select a file
and choose **Move to Petz** on the toolbar or right-click menu. The pet goes
back into the main **Petz** folder and the Case with neglect reset. If the
same pet is already in Petz, including in a disabled folder, the copy stays
where it is.

Both folders allow downloads. Only **Returned** allows deletion.
Confirm **Delete** to move the returned copy to the Recycle Bin.
A pet in **Petz** with the same name stays in the game. Future backups
omit the deleted copy. Existing backup archives keep their contents.

*Deleting several pets.* Select pet rows with Ctrl or Command, or use Shift
for a range. Choose **Delete** on the toolbar or the right-click menu, or
press the Delete key. Check the count and filenames before confirming.
Even with Select All, only selected files in the current folder are included.
Folders and their contents stay in place.

If a selected pet cannot leave, File Manager names the pet before asking for
confirmation. After confirmation each file goes through the Recycle Bin
separately. If the game refuses a deletion, the results list gives the reason
and processing continues. Closing File Manager stops the remaining deletions
after the current file.

*Download and Delete.* **Download** (or Enter) gives the pet's saved file, as the
game last saved it. **Delete** (or the Delete key) asks for confirmation and
keeps the pet's last saved file in the Recycle Bin for three days. A pet that
is out is put away as the game puts pets away (Pet `+6c(1)`, then the scene
changes save it). The pet is then removed as the Petz Profile's
**Return** removes a pet (`40def0`): its roster rows are erased and the Case is
re-indexed (`4e4ff0`), but its file is deleted instead of moved to Returned Petz.
It is gone from the room, the Case's slots, the roster and the saved pets.
Neither **Runaway** nor **Returned** can bring it back. The game refuses, with a sentence and before the question where it
can: a mother caring for a newborn, while a window of the game is open, a pet it
could not put away, and a file it did not load as one of the player's pets.
Delete follows the key of that former button,
`menu.options.cheat_options.delete_pet`: hidden or disabled, the button is greyed
on a pet and the Delete key says that pets cannot be deleted in this game.
There is no Rename for a pet: its name is inside its file (F2 says to use the
Petz Profile's Rename).

**Voice Commands Engine.** The last row of the folder list is the speech engine
that [Voice Commands](../petz/interface/menus.md#native-page-menus-go-to-and-options) downloaded and this browser keeps
([storage](../petz/interface/file-storage.md#voice-commands-engine)). Its one row says
**Downloaded**, **Partly downloaded** (a download that did not finish) or **Not
downloaded**, with its size (72.3 MB), and the usage line adds "Voice Commands
Engine: 72.3 MB." after the player's own total, which it is not part of.
**Delete** (the button or the Delete key, on the row the folder opens on) asks in
the window's question strip: "Delete the Voice Commands Engine (72.3 MB)? It is
removed from this browser and downloaded again the next time you turn Voice
Commands on." It then removes every file of the engine and answers "The Voice
Commands Engine was deleted: 72.3 MB freed." **Voice Commands is turned off
first**, in the running game and as the stored option, and the question says so
when it is on: left on, the next start would download the engine again at once.
Nothing can be added, renamed or downloaded there. It works the same from the
Welcome page's Files button and from the game's File menu.
The row is left out where a deployment hides Voice Commands. The window's
two lists are one row taller than its twelve folders needed, so that all
thirteen rows show without scrolling.

### Pet sound folders

Open **Sounds > Base Game** and choose **Catz**, **Dogz**, **Pigz** or **Bunnyz**, then a breed.
The list includes recordings in the breed and shared recordings used by its
sound list. Choosing a built-in folder matches the requested sound by its
position in the breed's sound list, so different filenames can serve the
same action. The list shows names and sizes without copying the audio into
the player's files.

Open **Sounds** and choose **Upload Folder...**, upload an archive or drop folders on that category.
Each folder with WAV files becomes its own set. Double-click the set or press
Enter to browse the recordings. If an imported or Base Game folder contains
a `*snd.txt` sound list, it appears above the WAV files. Click the list or
select it and press Enter to read it. The preview is read-only. Folders
imported with only WAV files show only those files, even when playback
uses a matching Base Game list.

Rename, move, download and delete apply to the whole imported set.
Use the play button beside an imported or Base Game recording
to hear it without assigning a sound folder. Press it again to stop.
Opening another recording or leaving the folder also stops playback.

For a folder of loose WAVs, name each clip like the recording it replaces. Import strips extra WAV chunks and converts mono 22,050 Hz
Microsoft and IMA ADPCM recordings to 16-bit PCM. A clip can
take up to 16 MB before and after conversion. If an import fails, the
window names the recording or sound list that failed. A packed folder can
hold up to 1,024 clips and 32 MB including filenames and the sound list.
The library can hold 128 folders and 128 MB of packed sound data in total,
subject to the overall File Manager storage limit.

For a legacy hex pack, upload the enclosing folder or archive with its
original layout. File Manager recognises `ptzfiles/cat/<set>`,
`ptzfiles/dog/<set>`, `Resource/Catz/<set>` and `Resource/Dogz/<set>`.
You can also upload the set folder directly under **Sounds**. Keep a single
`*snd.txt` list with its WAV files. A `sounds` subfolder can contain extra
recordings for that list. Filenames must be unique within the set.
In a full pack, BMPs beside the list or the pet go to **Textures**. Reload
after import. Pets that name the list in their adult or juvenile definition
use its action order automatically.

Older imports may have kept the WAVs without the list. If the folder still
has its original two-letter breed code, such as `mc`, the game can use the
matching Base Game list with your recordings. Put the pet away and take it
out again to initialize its voice with a new list. A supplied list takes priority.

Select a pet under **Petz** or open a breed row under **Breeds > Catz** or
**Breeds > Dogz** and choose **Sound Folder**. Pet assignments follow the
saved pet identifier. A folder with a sound list matches the action by its
position in that list, even when the breed uses a different filename.
If the pet's original list is missing, an assigned Base Game voice or
a folder with an action list can still play on the next matching action.
A folder of loose WAVs matches by filename. Either kind of folder can replace
just one sound. It tries the pet assignment, the breed assignment, the pet's named pack
and finally the normal game recording. Music Box songs remain in Songz.

The [sound folder reader](../../web/petz/browser-pet-sounds.js) checks a
Reframed `.pzsound` file again when it loads. The file starts with the four
bytes PZS1 or PZS2 and a little-endian 32-bit clip count. PZS2 adds a
little-endian 32-bit length, two lines naming the set and list file, then
the original list of up to 512 KB. The first line of that list gives the
sound root. Each subsequent line is a relative WAV path in action order.
The game accepts either slash direction and keeps the uploaded text intact
for preview and backup. A bad path reports the line number. The loader reads
the validated list in memory without writing its paths to disk.
Each clip record starts with a
one-byte filename length and a little-endian 32-bit WAV length, followed by
the Latin-1 filename and WAV bytes.

### Switching content off

Outside Skinz the check box says whether the game offers
the content. Everything starts ticked, the game's own and the player's, and so does
whatever is added later. Unticking (click the box, or press Space on the row) greys
the row and deletes nothing; ticking brings the content back the same way. The
choice is kept in this browser, travels in a backup with the game settings, and
Options > Debug Options > Reset turns everything on again. A deployment can hide or
lock the boxes with the control key `local_files.switch`
([deployment settings](../setup/deployment-settings.md)).

A checkbox changes the running game and the setting used at startup.
An unticked file stays in File Manager and can be enabled again.

- **Music**: the Music Box and the Jukebox list the songs without it. Three tunes
  cannot be unticked, because the Enchanted Box toys open them by name
  (`TYenchbx_jingle.wav`, `TYenchbx_jingle2.wav`, `TYhbox_tune.wav`): the box stays
  ticked and a line says "stays on: one of the game's toys plays this tune".
- **Palettes**: a breed that names the palette is drawn with the game's colours.
- **Textures** leave the disabled BMP out of texture lookup.
- **Petz** keeps the saved file accessible to File Manager and skips it when
  building the roster. The Where column shows whether the change is pending.

In the other folders a box switches off only the *offer*, at once and with no
restart. The file stays in its folder and everything that already exists keeps
working: a saved game, a pet of that breed, the clothes a pet wears, a toy lying in
a room all load and behave as before, whatever is unticked. What changes is where
the game lets the player choose that content anew:

- **Playscenes**: the room is not in Go To (the menu, its overflow list and the
  Custom Scenes submenu) and not in the Vase sender's room list.
- **Toyz**: the toy is not on the Case's shelves. The Case keeps it in its saved
  list, so it is back on the shelves when it is ticked again. A room's own first
  toys, what a toy turns into and what a pet makes are not offers and are unchanged.
- **Clothes**: the garment is not in the Salon's closet.
- **Breeds**: the Adoption Center does not offer the breed: Pick A Pet has no row for
  it, Random and a stray that walks in are of another breed, and pets other players
  share are listed only for breeds that are on. Breeding is unchanged: a litter takes
  after its parents.
- **Hosts**. Open **Hosts > Base Game** and choose a room to see its visitors
  by breed. A room checkbox switches its visitors together. Each host row
  shows the type **Host**, no size and **Game host** in the Whose column.
  The row's tooltip is the name of the host's
  look inside its room's playscene file (`mt-arabhost.lnz`). A host is not a file,
  so nothing can be added, downloaded, renamed or deleted ("A host is part of its
  room..."). While one of a room's two hosts is unticked, every visit to that room
  is by the other, as often as the room was visited before; with both unticked no
  host visits the room. A box is never refused: a host that is in the room when
  its box is unticked stays until it leaves by itself. Hosts Options applies
  first (a room set to No hosts has no visitor whatever is ticked here), and
  Hosts Options offers only ticked hosts to call: when none is
  left to call for that reason alone, its drop-down reads "Switched off in File >
  Local Files" and the line beside Call "This room's other hosts are switched
  off in File > File Manager (the Hosts folder)." Help > About Host still
  describes every host of the room and adds "Switched off in File > File Manager
  (the Hosts folder): it does not visit." to an unticked one. Hosts of the
  player's own cannot be added yet (see [Mods](../petz/interface/mods.md)).

The game refuses to untick content it is using, with a sentence that says why, and
the box stays ticked:

| Content | Refused while | Line |
| --- | --- | --- |
| A room of the game | the player is in it or on the way to it | "You are in that playscene, or on the way to it, so it stays on." |
| A playscene of the player's | the same; it is open in the Editor; toys are in it | "...open in the Playscene Editor...", "There are toys in that playscene, so it stays on..." |
| A toy | one of them is out in the game: in a room, held, or inside another toy | "One of these is out in the game..., so it stays on. Put it into the Case first." |
| A garment | a pet that is out wears it, or it is out of the closet | "A pet that is out is wearing it, or it is out of the closet, so it stays on." |
| A breed | one of the player's pets is of it (out, put away, run away or returned) | "One of your pets is of this breed, so it stays on." |
| The last breed that is on | always | "This is the last breed that is on, and the Adoption Center needs one." |

The Adoption Center, the Family Room and the Nursery cannot be unticked at all ("stays
on: the game cannot do without it"). What the running game does not know is not
asked: the clothes of a pet that is put away, or a toy inside a container that is
not loaded, do not keep a box ticked, and nothing is lost by that, because only the
offer goes. A stored list that names content the game keeps on (a backup made by
other means) is shown and used as ticked.

**How the switch is kept and applied.** The boxes are one settings key,
`petz-port.local-files-off`: `{"version":1,"off":["songz\\pop.wav", ...]}`, each entry a folder and a lower-case
file name. Only folders that have boxes and plain names are read, at most 2,048. The key has the prefix of the
port's settings, which is why it is in the player backup's settings section and why Options > Debug Options > Reset
removes it. A start passes the list to the game only when it is not empty; with nothing switched off a start is as
it was and nothing more is read or loaded. A name that is no longer there is ignored, a name that must stay on is
used as ticked whatever the list says, and nothing is ever deleted or changed. With the deployment key
`local_files.switch` hidden, the list is not passed at all.

[Live file changes](../../web/petz/browser-local-files-live.js) load on demand.
While a game is running, File Manager waits for the game to accept a switch
before saving the new selection. A refusal keeps the previous setting.

The folders are switched in two ways (`browser-local-files-types.js`):
- **At the file** (Music, Palettes, Textures). File Manager keeps the stored
  file and updates the virtual folder or the palette lookup. A Music Box
  rebuilds its song list on the next update. It keeps the playing song by
  path if it is still present. The Enchanted Box's three tunes stay on.
- **At the roster** (Petz). A pet out in a room goes back to the Case
  before its roster entry is released. The game saves every affected pet
  before removing any of the entries. Re-enabling scans the saved files.
- **At the offer** (`offer`: Catz and Dogz under Breeds, Toyz, Clothes, Playscenes, Hosts). No file
  leaves any folder, no module is left unadmitted and no catalog row is removed, so
  whatever a saved game names loads exactly as before: this is why no combination
  of unticked boxes can keep a saved game from loading or the game from starting.
  The running game's side (`native-content-switch.js`, `world.nativeContentSwitch`,
  fetched only when something is off or the window first asks) holds the list, and
  each place that offers content to choose anew reads it the next time it offers,
  so a box applies at once:

| Content | Where it is no longer offered | How |
| --- | --- | --- |
| Playscene | Go To's menu, its overflow list (dialog 215), Custom Scenes, the Vase sender's rooms | the deployment's rule for a hidden Go To row, asked live (`ui-availability.js` `hiddenNow`: `goto.<label>`, `goto.custom_scenes.<label>`) |
| Toy | the Case's shelves | the row-index view the Case's name search draws, presses and scrolls by (`browser-case-search.js` `view()`); the Case's rows and saved list are untouched |
| Clothes | the Salon's closet | the closet filter's view (`browser-clothes-closet-filter.js` `view()`); with no query the shelves start at the middle column as the original's do |
| Breed | Pick A Pet's rows, Random, a stray that walks in, pets other players share | the row is not inserted (the others keep command IDs 3000 + catalog row); a drawn breed is mapped onto the rows that are on, none when none is (`native-adoption-pet-menu.js`, `native-application-case-messages.js`, `native-world-admission.js` 4f2a30, `native-adoption-rehome.js`) |
| Host | a room's own visits, Cheat Options' Call | DownloadArea::CreateHostCharacter 4b0e20 (`native-host-character.js`) makes every draw as before and then does not make a host that is off: the room's other host comes in its place when that one is on, is not here already and is an animal this game has, and none comes otherwise; a called host that is off does not come, and Call lists only hosts that are on (`browser-cheat-hosts.js`) |

  A host is not a file. Its look is an LnZ resource of its room's playscene file
  (`MT-ARABHOST` in `Arabia.env`), which CreateHostCharacter receives by name, so
  the Hosts folder (`hosts`, sharing the playscenes' path) lists the hosts of
  `native-room-hosts.js` instead of files and a box is kept as
  `hostz\<LnZ name>` in the same list. No path of the game maps to that folder
  (`nativeContentSwitchKey`). The original has no such choice: its one switch is
  General Options' "No Host Characters in Scene" for every room, and Hosts Options
  (per room) is checked before this one.

  A breed, toy or garment is known by the file of its catalog row (LoadInfo +202),
  so a breed file a player added is covered like a shipped one. Not offers, and
  unchanged: a room's first toys (Host::InitFillToyz 4c0a80 places them once and
  saves that it did, so leaving one out would lose it for good), what a toy turns
  into, what a pet makes, and breeding (a litter takes after its parents, whose
  breeds exist).

The refusals above are decided from what the running game knows and never from reading saved files: a room the
player is in, is travelling to or has open in the Editor (the rule the Playscenes folder has for Delete,
`native-playscene-files.js`), and for a playscene of the player's also one that holds toys (every room of the game
has toys from its first fill, so that reason would keep each of them ticked for good); a toy or garment of which a
sprite is in the game (every Area is a live Host from start-up; the sprite carries its file's LoadInfo, path at
+3896) or that a pet in the game wears (its Clothing rows name their file, +8); a breed that a pet of the roster is
(the breed name the Case's Pick A Pet list shows, 4db140; out, put away, run away or returned), and the last breed
the Adoption Center may offer.

### Backups and reset

**Backups.** [File > Backup...](backup-and-restore.md#backing-up-and-restoring) includes
the player's local files and reports their number and size; the Voice Commands
Engine is not in it (it is downloaded again); File > Restore... brings
them back in another browser. Playscenes travel in the backup's own `Playscenes/`
folder, as the ones saved in the Editor always have; Restore reads each with the
same strict reader, leaves out one it refuses, restores everything else, and
names each playscene it left out with the reason, in the settings question before
the game closes and in a notice after the reload
([restoring](backup-and-restore.md#backing-up-and-restoring)).

Options > Debug Options > Reset does not remove local files; delete them in the window. It does turn
switched-off content on again.

### The storage summary

Below the usage line, Petz 5's window says in three lines what this browser keeps of the game's site. Each part
names where its figure comes from, so a size the game measured is never mixed with the browser's estimate
(`createBrowserStorageSummary` in [`browser-saved-data.js`](../../web/petz/browser-saved-data.js), placed by
[`browser-local-files-panel.js`](../../web/petz/browser-local-files-panel.js)). Nothing is sent anywhere: the page only
asks the browser what it says of itself.

- **Measured by the game.** The size of the player's files that the window lists, by folder: "Measured by the game:
  Petz 45 KB, Skinz 2.7 MB, Songz 12.0 MB and Playscenes 300 KB." Local files are counted from the store's records,
  whose sizes a write checks together with the bytes' SHA-256. Pets and playscenes come from the running game's
  folders. Before Run and after Close the window lists neither the game's pets nor its playscenes, and this part
  counts only what the window lists.
- **The browser's estimate.** The usage and quota that `navigator.storage.estimate()` gives for the whole site, the
  game's own downloaded files included: "The browser's estimate for this whole site, game files included: 768.0 MB
  used of 120.0 GB allowed." The figure is the browser's: it counts every database and cache of the site, as each
  browser rounds or pads it. It is asked for again whenever the window reads its files again, after an upload or a
  deletion. A browser without the call says nothing here.
- **Whether the browser keeps the data.** From `navigator.storage.persisted()` and the answer of the last request
  (the key `petz-port.storage-persist`, [saved data on phones](../setup/browser-dependencies.md#saved-data-on-phones)):
  the browser keeps the site's data until the player clears it, it refused when last asked, it has not agreed, or it
  cannot be asked (it has no `persist()`). In the two middle cases **Ask the browser** asks again with the request the
  page makes at a start and keeps the answer in the same key. The window stays usable and the game goes on while the
  browser answers.
- **Keep a copy.** One sentence that points to File > Backup...: where Local Files could not be opened ("This
  browser's storage cannot be used now"), where the storage looks private, meaning not kept and with room for under
  1 GiB by the browser's estimate ("This browser may keep nothing once it is closed (private browsing)"), where the
  browser refused one of the window's writes for want of room ("This browser ran out of room for this site's data"),
  and where the estimate's usage is at least 90% of its quota ("This site's storage is nearly full"). The first of
  these that applies is the one said. The private test is the one the iPhone note uses (`storageKind` in
  `browser-capabilities.js`). The 90% is the project's judgment, not a figure any browser gives.

  A refused write is the browser's own answer. Its estimate need not foresee one, so the refusal is said whatever the
  estimate shows. The window's own line for it says "This browser has no room left for it." (code `browser-quota`).
  Adding, replacing or renaming a file or a playscene can meet it, and so can keeping a check box's setting. The
  sentence stays until the window is closed. A refusal by the game's own bounds (the deployment's total and number of
  files) adds no sentence, because the browser still has room. Backup reads the stores and starts a download, so it
  needs no room in the site's storage.

Sizes are said as the window says a file's size: KB below 1 MiB, MB with one decimal below 1 GiB, and GB with one
decimal from 1 GiB (`localFilesSize` in the shared window). The desktop games keep their files on disk and have no
summary. What is checked is in [Local Files: the storage summary](../testing/local-files.md#local-files-the-storage-summary).

## How local files are stored

How the files of the window are stored and how the game takes them.

The files a player adds with [File > File Manager...](#file--file-manager)
are kept in this browser in a database of their own, IndexedDB
`petz-local-files.v1`
([`browser-local-files-store.js`](../../web/petz/browser-local-files-store.js)).
Nothing is uploaded. One store holds a small record per file (folder, name,
SHA-256, size, file times), keyed by folder and lower-case name as Windows compares
names; a second holds the bytes under the same key, so the window lists a folder
without reading any file. The store is apart from the uploads store because a crash
report's saved-game attachment exports that store under a small byte budget, which a
few songs would exceed; local files are never part of a crash or bug report.

| Kind | Folder in the game | Stored as |
| --- | --- | --- |
| Case skin | `C:\Petz\Skinz\<name>.bmp` | The BMP as given (800 × 600, 24-bit, uncompressed, at most 16 MiB), or the BMP made from an 800 × 600 PNG; kept as its JPEG XL package once packed ([Pictures kept as JPEG XL](../petz/interface/file-storage.md#pictures-kept-as-jpeg-xl)), with the BMP's size and SHA-256 in its record |
| Song | `C:\Petz\Resource\Songz\<name>.wav` | A rewritten WAV: the file's PCM samples under a 44-byte header (`fmt `, then `data`) |
| Playscene made in the Editor | `C:\Petz\Resource\Area\<name>.env` | The file as given, in the playscene store (not in this database): see [Playscenes](../petz/interface/file-storage.md#playscenes) |

**Checks.** A file is identified by its bytes
([`browser-local-files-types.js`](../../web/petz/browser-local-files-types.js)).
A skin must pass the guard of the Case's own loader (the 54-byte header of an
uncompressed 800 × 600, 24-bit BMP, rows either way up, and at least its pixels), so
that every file the Case would take can be added; a mod pack's skin passes a
stricter check. A song is read by a
bounded reader (the file's own length and at most 64 chunks bound the walk; a chunk
size is never trusted) and must be plain PCM, 8 or 16 bit, mono or stereo, 8,000 to
48,000 Hz, with at least one whole sample frame, at most 10 minutes and at most
64 MiB as the 32-bit samples the mixer plays from; it is then rewritten, so the
game's own WAV reader, which trusts chunk sizes, never sees the player's file. In
the worker runtime a sound's samples cross to the page's audio output through a
shared slot of 16 MiB; a channel longer than 1,048,576 samples (longer than any
sound of the game) crosses in pieces of that size
([`browser-remote-audio.js`](../../web/petz/browser-remote-audio.js)),
so a long song, or a long mod track, never outgrows the slot. Names are the given name without any path, with the kind's ending;
printable ASCII and Latin-1 only, none of `\ / : * ? " < > |`, at most 100
characters, and not beginning with `mod_`. Bounds: 32 MiB a file, and the
deployment's number of files and total, 1,000 files and 1,024 MiB unless
`PETZ_LOCAL_FILES_MAX_FILES` (16 to 10,000) and `PETZ_LOCAL_FILES_MAX_MB` (16 to
4,096) say otherwise; the page has them from the public runtime configuration. Every
write repeats these checks and the bounds inside its transaction, so a failed write
changes nothing. A write that adds nothing (a rename, a delete, a restore of files
already stored) is never refused. A deployment that lowers a bound below what a
browser already holds deletes nothing: every stored file is still read and used at
a start, and each addition is refused (`store-over`, `store-count-over`) until the
files fit again. Where the total is below 32 MiB, a file larger than all of it is
refused as too large.

**At a start.** One settings key, `petz-local-files.active` (outside the prefixes
that Backup, Restore and the resets carry), says whether the store holds anything.
Without it a start loads no Local Files module and opens no store. With it the start
reads the store's records, not its files, before the original's own startup
([`browser-local-files-runtime.js`](../../web/petz/browser-local-files-runtime.js)):
each skin and song that is on is added to its folder under its own name, and a file
that is off is never read. In the worker runtime (the default) a file is only listed,
by its name and size, which is all a folder listing shows, and its bytes are read from
the store when the game first opens it: the game opens files synchronously (the Music
Box a song when its lid opens, when its countdown runs out or when a pet uses it; the
Case its skin), and a worker can read a stored Blob synchronously (`FileReaderSync`).
The start checks each such file by its record, the size of its Blob and its first 64
bytes. For a skin (a 54-byte header and its pixels) or a song (a 44-byte header and
its samples) that decides what checking the whole file decides, because pixels and
samples may be any bytes; it does not check the content ID, which needs every byte, so
a change inside the pixels or samples is found by Backup, Download or a rename, not
by a start. A skin kept as a JPEG XL package is checked there by its record and by the
bitmap header and size its package states, and is unpacked when the game opens it. On the main thread (`?runtime=main`) nothing can read the store
synchronously: each file that is on is read at the start, verified against its
SHA-256 and checked, one after the other, and the game's filesystem keeps those bytes
without a second copy. Breed and palette files are read whole by the breed loader,
which needs them at the start. Bytes stored as an array, before the store kept Blobs,
become a Blob at the first start. A file that fails is left out and reported; the
game starts whatever happens.

**Memory.** Measured in the worker runtime, Edge at a phone's size (390 × 844, touch,
scale 3), the game's renderer process, private bytes, with songs of 10 MiB and four
skins ([method](../testing/local-files.md#local-files-a-large-store)). "Before" is the earlier start,
which read every stored file and copied it into the game's filesystem, and the
earlier Backup, which built the ZIP in one piece:

| Stored local files | Running game | Peak during the start | Backup | Restore's check |
| --- | --- | --- | --- | --- |
| none | 1,017 to 1,215 MiB | 1,424 to 1,520 MiB | | |
| 23 files, 195.5 MiB | 1,080 MiB | 1,410 MiB | 8 s, peak 1,122 MiB | 3 s, peak 1,125 MiB |
| 105 files, 1,015.5 MiB | 1,093 MiB | 1,374 MiB | 48 s, peak 1,215 MiB | 20 s, peak 1,081 MiB |
| before: 23 files, 195.5 MiB | 1,210 MiB | 1,506 MiB | 8 s, peak 1,806 MiB | |
| before: 105 files, 1,015.5 MiB | 2,071 MiB | 3,241 MiB | refused, peak 3,246 MiB | |

A start holds what a start with no local files holds, whatever is stored (the
game alone varied by about 200 MiB between runs); each song or skin the game opens
adds its own size, and a song the Music Box plays its decoded samples. Backup and
Restore hold about one file at a time. An iPhone ends a page's process above about
1.5 GB when it is short of memory
([supported browsers](../setup/browser-dependencies.md#supported-browsers)); these are
Chromium's numbers, not measured on a phone or in WebKit, and on the main thread a
start still holds every file that is on. What the code relies on is standard (Blobs
kept in IndexedDB, `FileReaderSync` in a worker, a download made of Blob parts, a
File read by slices) and was run in Chromium only; a browser whose Blob stream cannot
fill a given buffer has each file read as 1 MiB slices instead, and how WebKit holds
such Blobs in memory is not known.

### Shared modules

**One store for Petz 5 and Oddballz.** The store itself and the rules no
game owns are shared modules, which [Oddballz's Local Files](../oddballz/storage.md#oddballzs-local-files)
uses too:

| Module | Holds |
| --- | --- |
| [`web/shared/browser-local-files-core.js`](../../web/shared/browser-local-files-core.js) | The refusal (`LocalFileError`, stable codes), the bounds (`LOCAL_FILE_LIMITS`, `localFileLimits`), the name rule (`localFileNameWith`: the kind's ending and a reserved pattern are the game's), a song's rewriting (`cleanLocalWave`) and its head check, the reading of the off list |
| [`web/shared/browser-local-files-store-core.js`](../../web/shared/browser-local-files-store-core.js) | `openLocalFilesStoreCore({name, indexedDB, limits, keeper, kinds, create})`: the two object stores, the transactions, `list`, `records`, `read`, `loadFiles`, `inspect`, `handles`, `backupEntry`, `put`, `rename`, `remove`, `fits`, `restoreFiles`, `convert`, the packed and plain rows, damage reporting |
| [`web/shared/browser-local-files-window.js`](../../web/shared/browser-local-files-window.js) | The window: `createLocalFilesWindow`, all of its elements, lists, buttons, questions, keys and lines ([the window](#file--file-manager)). A game hands it its folders and a session of hooks. `web/petz/browser-local-files-panel.js` is Petz 5's (same exports as before), `web/oddballz/local-files-page.js` Oddballz's, [`web/babyz/local-files.mjs`](../../web/babyz/local-files.mjs) Babyz's |
| [`web/babyz/local-files-plan.mjs`](../../web/babyz/local-files-plan.mjs) | Babyz's file forms apart from the page: the bitmaps Photos takes, the camera photo written as the original's file, the `.babybook` file read and written as the original does, and a book's folder as a ZIP. Babyz keeps no store of its own: photos go to the Picture Gallery and books to the Baby Book's records ([Babyz's Local Files](../babyz/photos-and-baby-book.md#local-files)) |
| `web/petz/browser-local-files-types.js`, `browser-local-files-store.js` | Petz 5's part, under the same exports as before: the folder table, the skin, PNG, playscene, breed and palette checks; the database's name, the start-up keys, the off list's key, a backup's paths and its check of a backup's files, the breed ownership kept with Mods, the breed inventory, the move from the breed files' first store |

The core is given a game's kinds as a small table of functions (`kinds`: which
folders it holds, the check of a write and of a stored file, the head check, which
folders are pictures and which are sounds, an optional form of the game's own such as
Petz 5's breed form, optional bounds of one folder) and the `indexedDB` to work on;
it asks no browser for storage by itself. Petz 5's database, its rows and its
behaviour did not change: its tests run through the two Petz modules as before. A
backup entry of a stored file (`backupEntry`) is made by the core for either game.
`create: false` opens a database only where the browser already has one and makes
none, which Oddballz uses at a start.

The window's own part of that split: `web/shared/browser-local-files-window.js` holds the frame and its layer,
the folder list with its counts, the file list with the check box column, the header and the four columns,
Upload..., Download, Rename and Delete and when each can be pressed, files dropped on the window, the read of each
added file with its size bound and the limit of 32 files in one go, the Replace / Skip and Delete questions and the
rename box, the one-operation-at-a-time rule with its progress line, the status line and its refusal code, the
results list, the notes' place, the usage line's place and the place below it for a game's own summary, Reload game with its reason and the place it carries, the
keys, the Tab order, the fixed layout and the return of the keyboard. `web/petz/browser-local-files-panel.js` keeps
its three exports and is Petz 5's part, handed to the window as a session of hooks: which rows a folder has (the
player's files with the game's, pets, the pig and the bunny, hosts, mod skins, the worn skin, the Voice Commands
Engine), the texts of a row, what a box is and does (the Case's skin, the off list, the pig and bunny choices, the
offers of the running game), what an added file is (content files, pets of five games, a Dogz 1.0 dog's two files),
how a file is stored, renamed, deleted and read (the store, the running game's playscenes and pets, the engine), the
breed questions, the reading of the game's snapshot, the wording of every refusal and the check of a reopened
place. The window is tested without either game in `tests/shared/browser-local-files-window.test.mjs`.

The window of File > Backup... and File > Restore... is shared the same way
(`web/shared/browser-player-transfer-panel.js`, archive checks in `web/shared/browser-backup-core.js`); see
[backing up and restoring](backup-and-restore.md#backing-up-and-restoring).

### What cannot be added, and why

File Manager reads data from known Petz 4 and 5 toy and clothing programs.
It matches the code fingerprint to a shipped template and validates appearance
resources before the closet scan. The game runs only its built-in implementations.
A different program, conflicting ID or incompatible attachment change is refused.
Petz 4 copies of the Coal Bag, Bone Treat Box and Water Spray Bottle can keep
their own secondary artwork. The second object comes from the same file as
the first and keeps the built-in type. Other items with several selectors
can only replace their original. See [item validation](../../web/petz/browser-item-file.js)
and [catalog registration](../../web/petz/native-starter-toy-module-platform.js).

[Custom breeds](../petz/interface/file-storage.md#players-breed-files) must use
a supported parent program. Hosts belong to their room. The Playscenes folder
takes [scenes saved by the Editor](../petz/interface/file-storage.md#playscenes)
and cannot load a new Windows playscene program.

Open **Wallpapers > Base Game** to choose which Playpen wallpapers appear in **General Options**.
Clear a wallpaper's checkbox to hide it. Clear the folder's checkbox to hide the group and tick it again to restore your individual choices.
Logo stays available. If you turn off the current wallpaper, the Playpen shows Logo until you turn the wallpaper back on or choose another.
Desktop drafts stay in **Wallpapers > Editor**.

Picture-frame pictures (kept by content, one per frame)
and the Editor's sounds and `C:\Uploads` (tracked by the running game) are not in
the window.

### Tests

`tests/petz/browser-local-files.test.mjs`, `tests/petz/browser-local-files-menu.test.mjs`,
`tests/shared/browser-local-files-window.test.mjs` and `tests/petz/check_browser_local_files.py --runtime main|worker`;
what they cover is in [Local Files checks](../testing/local-files.md#local-files). The storage summary's tests are in
`tests/petz/browser-saved-data.test.mjs` ([what they cover](../testing/local-files.md#local-files-the-storage-summary)).

## Bugs

- [Custom 3D toys based on shared starter templates lost their model](bugs/port/custom-3d-toy-models.md)
- [Custom Petz 4 toys failed to load](bugs/port/custom-toy-imports.md)
- [File Manager rejected every toy and clothing download](bugs/port/file-manager-closet-imports.md)
- [Desktop File Manager could reject custom textures](bugs/port/desktop-texture-folder.md)
- [Loose toys and clothes could stop the game during a palette swap](bugs/port/item-palette-drawing.md)
- [Disabled pets remained in the running game](bugs/port/file-manager-live-switches.md)
- [Blank lines in imported clothing could stop the closet](bugs/port/clothing-section-breaks.md)
- [File Manager refused custom clothing with a different shape](bugs/port/custom-clothing-geometry.md)
- [Petz 4 clothing could fail to import or lose its pattern](bugs/port/clothing-templates-and-textures.md)
- [Delete was unavailable for multiple selected Petz](bugs/port/file-manager-pet-selection.md)
- [Returned Petz was missing from File Manager](bugs/port/returned-pet-files.md)
- [A pet could stay silent after choosing a voice](bugs/port/muted-pet-voice.md)
- [Sound folder errors hid the failing file](bugs/port/sound-folder-errors.md)
- [Base Game sound previews could be silent](bugs/port/sound-previews.md)
- [A pet with a WAV-only folder could be silent](bugs/port/missing-sound-list.md)
- [An assigned folder could miss pet sounds](bugs/port/assigned-pet-sound-lists.md)
- [File Manager rejected Resource sound lists](bugs/port/imported-sound-list-paths.md)
- [Room sounds could stop the game with a custom sound folder active](bugs/port/custom-sounds-on-room-objects.md)
- [Returning to My Files could stop the game](bugs/port/file-manager-return-to-root.md)
- [A second click could miss a folder](bugs/port/file-manager-folder-navigation.md)
- [Import From > Petz II crashes when a file cannot be opened](../petz/interface/bugs/original/import-from-petz-ii-crashes-on-a-file-it-cannot-open.md) (original game): The Petz II importer reads through a null file when a file cannot be opened.
