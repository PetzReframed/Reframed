# Menus and the pointer

[Documentation](../../README.md) | [Interface](README.md)

The game's menus as the port shows them: the menu bar, popup menus and their keyboard, the native Go To and Options page menus, Select Skinz and the pointer.

Deployment-wide hidden and disabled controls are configured through [deployment settings](../../setup/deployment-settings.md).

## Menus

Click outside an open menu to dismiss it, including on the game canvas,
page background or empty menu-bar space. Escape also closes menus. Clicking
another menu heading switches menus; submenu items remain selectable.
Moving keyboard focus outside the menus or switching away from the browser
window dismisses them as well.

The main window's bar is File, Options, Tools, Scene, Web, Help. Tools is a port menu
after Options with one row, Breed...; it has no menu of the game's resources
behind it. See [the Tools menu and the Breed window](tools-menu.md). Scene is a
port menu after Tools with the settings of the room the game is in, greyed out
in a room that has none. See [the Scene menu](scene-menu.md).

**Oddballz uses this bar.** The Oddballz page's menu bar is this
same code (`createBrowserApplicationMenuPlatform().attachMenu` with `main: true`
in `web/shared/browser-application-menu-platform.js`), given Oddballz's own
menu content, with this Web menu before Help and, at its right end, the FPS / TPS readout, the download icon and the
Full screen icon, without the save icon:
see [the menu bar](../../oddballz/page-and-storage.md#the-chooser-and-the-oddballz-page). Oddballz's
Shelf has the original's Fullscreen button, which calls the icon's own
function (`toggleBrowserFullScreen`), so the icon's pressed state and the
button's picture always agree. One option
was added for it, `originalOrder`, which leaves the Options menu's rows and
separators as the resource has them; it is off for Petz 5, whose bar, menus and
grouping are unchanged.

Three more pieces of this code serve both games. The Web menu's rows are `BROWSER_WEB_LINKS` (commands 20044, 20047
and 20048 with the names and addresses of the links Reframed, GitHub and Discord), which Oddballz's menu content is made
of. A link opens in a new tab, or, in a window of the installed game (`__REFRAMED_DESKTOP__`, which the host gives every
window of both games), the page goes to its address and `desktop/src/main.rs` hands it to the system browser, for
both games. The option `backUpNow` (`{label, press}`), given instead of `playerFiles`, puts the download icon alone on
the main bar, its name the catalogue's `label` and its press the game's, with no save icon and none of the File rows
`playerFiles` brings: Oddballz's File menu has Back Up... of its own, and Oddballz saves by itself.
`applyBrowserFileIcon` takes a game's own pair of names for an icon (Oddballz's download icon is "Download a backup of
your Oddballz"). The FPS / TPS readout's module, `browser-rate-overlay.js`, moved from `web/petz/` to `web/shared/`
unchanged, and Oddballz's General Options has Petz 5's box for it. Petz 5's bar, its icons, its readout and its links
behave as before. Checked by node component tests only, not run when written:
`tests/petz/browser-application-menu-platform.test.mjs` (`backUpNow`, the Web links in the browser and the installed
game) and the Oddballz tests named on [its page](../../oddballz/page-and-storage.md#the-chooser-and-the-oddballz-page).

**The game page is shared too.** The page's frame is
`createBrowserGameFrame` in `web/shared/browser-game-page.js`: the column, the
game view and game area, the start button with the game icon (its rules moved
from `web/petz/style.css` into the sheet this function adopts; the picture is
the custom property `--run-icon`, Petz 5's icon by default), the loading line
with its ring, and the rule that gives a menu's rows 44 pixels in a narrow
window. `createBrowserGameStatus` (the notices over the game) is in the same
module and is still exported from `web/petz/native-application-page.js`.
`browser-mobile-layout.js` and `browser-crash-dialog.js` moved from `web/petz/`
to `web/shared/` unchanged. Petz 5's page calls the same code with the same
values as before; a browser without constructable style sheets shows the start
button as a plain button (its rules were in the page's style sheet before).
Oddballz's page uses the frame, the notices and the failure window, the frame
in its fill mode (`createBrowserGameFrame(doc,{...,fill:true})`: the page is the
whole browser window and the game area fills it, without the column's width
and margins; Petz 5 does not pass it and is unchanged) and without the
narrow-window fit: see
[the Oddballz page](../../oddballz/page-and-storage.md#the-chooser-and-the-oddballz-page). No test,
build or browser was run when this was written.

**Options that cannot be kept** (port addition, both games: a short notice).
What Petz 5 did before, read from the code:

- Local storage refused (the access throws, or there is none): no silence. It
  is a required capability (`browser-capabilities.js`), so Run is refused with
  "This browser cannot run the game. Missing: localStorage (site data
  allowed)." and the diagnostics link. The page still mounts with its defaults.
- Local storage there but taking no write (full, or a mode that reads and does
  not save): silent. Every port setting swallows the failed write
  (`try{storage?.setItem(...)}catch{}` in `browser-frame-rate-setting.js`,
  `browser-general-options-extension.js`, `browser-language-settings.js`,
  `browser-pet-autosave-settings.js` and the others), so a choice lasted for
  the visit and the player was not told.

Now the second case is said once: when the game reaches its first scene the
page asks `browserOptionsKept` (`web/shared/browser-game-page.js`: a write of
`petz-port.storage-probe`, taken out again) and, when the write fails, shows
"This browser is not saving this site's data, so your options will not be
kept." over the game for 12 seconds (`storage.optionsNotKept`, the wording
Oddballz uses too; see [A browser that keeps nothing](../../oddballz/page-and-storage.md#what-oddballz-keeps-between-visits)).
A start that shows the notice of a restore says that one instead, and the
options notice waits for the next start of the page. The first case is
unchanged. The native game's own option checkpoint (`browser-option-checkpoint.js`)
still throws on a failed write as before; that was not changed. No node test
reaches the game's first scene, so the Petz 5 line itself was not run by its
writer; the probe is tested in `tests/shared/browser-game-page-fill.test.mjs`.

Press **M** to show or hide the menu bar. The medium and large Toy Case also have a window icon in the lower right for the same action. The button is part of the Toy Case's picture, as the Case's own buttons are: a toy or pet in front of the Case covers it, and a click on the covered part goes to that toy or pet (`web/petz/browser-case-controls.js`). You can change the shortcut in **Options → Keybind Options**. The game remembers your choice for regular rooms. Each visit to Desktop starts with the bar hidden. Both games use the same menu bar switch (`web/shared/browser-menu-bar-gear.js`). Oddballz uses a gear on Shelf button 3 ([The Shelf's gear](../../oddballz/page-and-storage.md#the-shelfs-gear)). The FPS, TPS and GPU display sits in the menu bar beside the game controls.

### Download and save icons

The menu bar ends with two icons (port additions), a pair at its right end on
the row of File, Options, Web and Help, at every width: a download icon (a green
arrow down into a silver tray) and, 6 pixels to its right at the bar's end, a
save icon (a floppy disk), 16-pixel pictures in the 16-colour palette. Their
tooltips and accessible names are "Download a backup of your Petz" and "Save
Petz". Each looks and behaves like a classic flat toolbar button: flat on the
bar, a thin raised edge under the pointer, a sunken edge with the picture one
pixel down and right while it is pressed, and its picture embossed in grey when
it is disabled. (File, Options, Web and Help themselves show no change under the
pointer or while pressed.) They are items of the bar: Tab reaches the download
icon after Help and the save icon after it, Enter or Space presses the focused
one, and Escape on either takes the focus to File as on any item. The bar has no
Alt or arrow-key navigation, because Windows' keyboard menu mode is not modeled
(see [Keyboard](options-windows.md#keyboard)); the icons add none, and Alt and the arrow keys on
them do nothing.

**Save Petz.** One press of the save icon runs Save Petz, the port's
whole-roster save ([Saving](file-storage.md#saving)), with its notices ("Saved 2
pets in this browser.", "No pets are ready to save.", a partial save or a
failure), and downloads nothing. It is disabled while a save, a backup, a
restore or a pet import runs. While the save runs it is busy: the disk becomes
an hourglass on a sunken button with the progress cursor, its name becomes
"Saving…", and further presses are ignored; a keyboard user's focus stays on it.

The save icon takes the place of **File > Save Petz**: the game's File menu ends
with Backup... and Restore.... The row is there only where the save icon
cannot be used, so that there is always one way to save: a deployment that hides
or disables the icon by its own key (`menu.save_now`) gets File > Save Petz back.
The page's own File menu before Run and after File > Exit omits Save Petz
and Local Files. Picture Gallery, Backup and Restore remain available.

**Backup now.** One press of the download icon makes the Reframed backup of **File >
Backup...**, whatever that window's **Make files for:** is set to
([the choice](file-storage.md#make-files-for-the-game-a-download-is-made-for)), with the same code, and so the same ZIP, file name
(`petz-player-backup-<timestamp>.zip`), contents and messages (see [Backing up
and restoring](../../interface/backup-and-restore.md#backing-up-and-restoring)), and downloads it at
once. Backup... asks nothing either: it offers no choice of contents and no
size notice, and it neither saves nor pauses the game, so pets are included as
last saved (by the automatic save or the save icon). While the backup is made
the download icon is disabled and busy: the arrow becomes an hourglass on a
sunken button with the progress cursor, its name becomes "Backing up…", and
further presses are ignored. The save icon and File's Backup... and
Restore... are unavailable meanwhile, as during Backup.... Afterwards the
status box says, for example, "Backup downloaded (127 KB): 1 pet, 0 playscenes,
1 photo and game settings, room contents and Case toys. Pets are included as
last saved." A backup that fails says what Backup... says ("The backup could
not be made: …"), and a browser with nothing to back up gets Backup...'s "There
are no saved pets, playscenes, photos or game settings to back up." and no file.

The download starts within the press, under its user activation, which
browsers that refuse a download without a user gesture accept. If making the
backup took longer than the activation lasts (the page asks the browser,
`navigator.userActivation`), the icon does what Backup... does: Backup...'s
window opens with the made backup behind its **Download** button, and the status
box says Backup...'s "Backed up …". The window's own Download works the same
way: it makes the backup when pressed and keeps the file for a
second press when the activation has run out
([Backing up and restoring](../../interface/backup-and-restore.md#backing-up-and-restoring)).

The icons belong to the game's own menu bar, so they are there only while the
game runs: before Run and after File > Exit the page's File menu has Backup...
but no icons. Each follows the deployment keys of its File action as well as its
own key: the download icon those of Backup (`menu.file`, `menu.file.back_up`,
`toolbar.back_up`, `command.61400`) and `menu.back_up_now`, the save icon those
of Save Petz (`menu.file`, `menu.file.save_petz`, `toolbar.save_pets`,
`command.61402`) and `menu.save_now`
([deployment settings](../../setup/deployment-settings.md#toolbar-and-window-controls)).
Hidden, an icon is not there and the other one keeps the bar's end; disabled, it
is greyed and a press does nothing.

In [phone mode](touch-and-phone.md#phone-mode) the menu bar keeps its 22 pixels, so it has no room
for 44-pixel targets: the icons move into the touch bar, as two 44-pixel buttons
with the same pictures in the same order, 12 pixels apart on a line of their own
after Lift / right-click and Zoom, so that a finger meant for one does not press
the other and the two never wrap apart; they do the same there. Upright at 390
by 844 the bar then has two rows (Lift / right-click, Zoom and the pair, then
Full screen); held sideways at 844 by 390 the pair is one line of the bar's
column, between Zoom and Full screen. While the Arrow keys pad is open (a Red Toy
Car in the room) the pair steps aside, so that the pad stays on the screen in
that column; closing the pad brings it back. Outside phone mode (a page 1056 pixels
wide or more, or a narrow window without touch) they stay in the menu bar, also
on a touch screen 1056 pixels wide or more (a tablet held sideways), where they
are the bar's 24 by 22 pixel buttons.
Checked on both runtimes in Chromium
([download and save icons checks](../../testing/backup-and-restore.md#download-and-save-icons)).

## The pointer

Over the game the pointer is always the game's own hand cursor, whether or not
a button is pressed: the pointing hand at rest, and the hand's other frames
(grab, hold, petting strokes) while the cursor manager shows them. The original
never draws a pointer into the picture: `XCursor::ChangeCursorImage` (`45f310`)
loads cursor group frame + 1000 from the executable (or a system cursor for
frames -100..-95), makes it the main window's class cursor
(`SetClassLong(GCL_HCURSOR)`) and, with the pointer inside the client area,
calls `SetCursor`. The window procedure has no `WM_SETCURSOR` case, so Windows
shows that class cursor on every move over the game. Popup menus (Go To, Pick a
Pet), the main window's menu bar and the game's dialogs have the arrow. The
page around the game (toolbar, settings panels) keeps normal page cursors.

## Options menu organization

The menu groups General Options, Hosts Options, Sound Options, Voice Commands,
Behavior Options, Mutation Options, Hex Options, Keybind Options and Online Options together, in that order. Screen Saver
Options has its own group, followed by Mods, Cheat Options and Debug Options. The last group contains
Cleanup and Put All Petz Away. Put All Petz Away returns the player’s pets in the current room to the Carrying Case
(`organizeOptions` in `web/shared/browser-application-menu-platform.js`). Separators appear only between groups that
contain visible rows.
This ordering affects presentation only: native menu positions, command IDs,
callbacks and deployment visibility/disable keys remain intact.

### Room downloads in General Options

When the deployment loads rooms on demand, the **Room downloads** group shows progress in bytes and reports when it is waiting, retrying or out of cache space. **Download rooms in the background** takes effect immediately. OK saves the preference and Cancel restores its opening value. **Download remaining rooms** starts a one-time download, including when background downloads are off. A full cache still allows online room travel.

`PETZ_UI_HIDDEN` and `PETZ_UI_DISABLED` accept `menu.options.general_options.room_background_downloads` for the checkbox and `menu.options.general_options.download_remaining_rooms` for the button. Hiding both removes the group. A worker-bridge layout test opens the controls at 412 × 308, sends a click and checks that the status and OK remain reachable in the scrollable dialog. A physical-phone run remains pending.

## Native page menus: Go To and Options

The production page (the native Application) shows the original menu bar
(File, Options, Web, Help) and the original popups.

**Go To** is connected. Its button in the Adoption Center and on the Case opens
the original Go To menu as a popup inside the game container, with the
original rows and enabled states; the current scene's row is disabled. One
deliberate change of order: the Fantasy Castle and the
Haunted Mansion are shown in the group with the travel scenes
(Arabia, Asian Temple, Circus, Fantasy Castle, Haunted Mansion, Snow,
South Seas, Wild West) instead of the group with the home scenes
(Back Yard, Beach, Family Room, Kitchen, Salon), which follows the Adoption
Center after a separator line. Where a group has no rows, as the travel
group of a deployment without travel scenes, the original menu has two
separator lines in a row. The page draws them as one line, while the native
menu still builds both and every row keeps its command ID (port presentation change). See [Scene travel (Go To)](../world/scene-travel.md#scene-travel-go-to-1).
Escape or a click outside closes it. The game world holds still while it is
open, as in the original. Choosing Family Room, Back Yard, Fantasy Castle,
Kitchen, Arabia, Asian Temple or Adoption Center travels there; the Family
Room's pets come along to the Back Yard, the Fantasy Castle, the Kitchen,
Arabia and AsianTemple. The Back Yard has its blinds, wind-blown leaves
and ambient sounds; its Watering Can and flowers are not built yet. The first visit to Arabia shows its help message ("Click on the vase
to play the mini-game.") as a message box. Pressing the vases
(where the Case's Go To buttons also sit) with at least one pet in the scene
starts Arabia's Scarab Crunch: a cobra rises, scarabs pop out of the vases one
at a time and run off down the screen, and you catch each one by moving the
pointer over it (any pet in the scene catches one by walking into it). Six in
a row win a prize toy; one escape loses. With no pet in the scene the original
notice appears instead; that notice takes the place of the Go To menu when the
press was on the Case's Go To button, as in the original (see
[quirks](../world/bugs/original/press-on-the-case-starts-the-mini-game.md#go-to-on-the-vases-shows-the-notice-instead)). The original
also refuses to start with two or more pets; the port starts the game (see
**Mini-games with several pets** below). Each visit
to Arabia brings one themed toy: the Olive Treat Dish, the Blue Tasselled
Pillow, the Genie Lamp, the Snake Basket or the Nest Bed. On about one visit
in twenty the visiting host (a Mutt or a Siamese) walks up to the player
holding a gift: a Ruby, a Diamond, an Emerald, a Sapphire, ScarabA or
ScarabB. The original's host almost never brought one (one visit in 10,000; see
[bug fixes](../world/bugs/original/arabia-host-almost-never-brings-a-gift.md)).
AsianTemple shows its Sleeping Monkey, its snow and rain weather and the
day-to-cloudy sky, plays its chimes, and on the very first fill leaves a Bacon
Treat Box. Its first visit shows "Click on the monkey to play the mini-game.";
Pressing the monkey with at least one pet in the scene wakes him and shows
the obstacle selector in the top-left corner. Choose an obstacle; a pet must
cross the bridge, weave through the poles, sit 15 seconds on the table or jump
through the Gold Hoop, and you can carry it. With several pets any one of them
can pass an obstacle. Pass all four for a prize; the selector's
corner gives up.
The Fantasy Castle shows its sleeping knight and the spell book, which closes
again after it has opened. Half of the visits bring the Unicorn and the other
half the Cat Night Light, which stays dark in the castle: a night light lights
up only on a room's wall outlet (the Family Room's or the Kitchen's). Its first visit shows "Click on the Knight to play the mini-game.";
Pressing the knight with at least one pet in the room wakes him for
rock-paper-scissors: when his hand starts to shake, press the Rock, Paper or
Scissors button at the top left; he then shows his own hand. A tie is
replayed, each decided round adds a blue (yours) or red (his) shield to the
scoreboard, and the first to two wins. Winning brings a prize toy. If every
pet leaves the room while he waits for your choice, the knight wins; another
pet coming in changes nothing (in the original it also makes him win).
The Beach has drifting clouds, an occasional plane, surf, gulls and a ship's
horn, and its wave rolls in from time to time: it can wash a toy up or carry a
light toy away. Each visit brings a Beach Ball, Fish Bone or Stick and
sometimes a shell or a Hermit Crab. The crab rests in its shell, then walks
about for a while; a pet bumping into it or the cursor on it sends it back
into its shell, and it can only be picked up while resting. The wave can also
wash up a Red Boomerang: dropped gently it lies still, thrown with a quick
flick it flies in a curve, comes back across the screen a few times (up to
four turns, more for a harder throw) and lands.
The South Seas has a pirate ship that sails in, waits off shore, now and then
sails away and comes straight back, with surf, seagulls and other ambient
sounds. A
host may arrive: the Admiral (a Bulldog in an admiral's hat, shirt and
epaulets) or a pirate Tabby, sometimes holding a doubloon or a jewel. The
[treasure visibility correction](../world/bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md)
lets jewels display their frames and sparkle, and gives entry doubloons a
resting image. Each visit
attempts one of eighteen themed toys, and all eighteen now have native
factories, including the Pirate Flag and Treasure Chest. Controlled browser
checks cover the Flag and the Chest's latch, exit and re-entry in both
runtimes. Separate original-resource cat/dog checks cover putting a Jingle
Ball in the Chest and carrying it with its contents. These checks do not
establish natural pet use, every unforced themed selection or host gifts.
The scene's buried treasure never appears under its original initialization.
See [South Seas contents](../world/room-contents.md#south-seas-themed-table-and-later-objects)
for the complete themed list and remaining coverage.
The Haunted Mansion shows MrBonez asleep in his chair (he now and then stirs),
a painting whose eyes roll, a grandfather clock whose hands show the local time
and whose pendulum swings, and a bat that crosses the window from time to time;
chains, a chuckle, the clock's tick and lightning sound now and then. Its first
visit leaves a Scarecrow Ragdoll and a Spider Snacks Box (Catz, Petz 5) or the
Paw Night Light (Dogz, Petz 5), which never lights in the mansion, and shows
"Click on Mr. Bonez to play the mini-game.". Pressing Mr Bonez with at least
one pet in the room starts his Simon game: he wakes up and lights coloured
floor tiles one after another; pick up a pet and carry it onto the same
colours in the same order (each plays a note). The sequence grows from one
colour to four; get all four right to win a prize toy. Any pet in the room
enters a colour by standing on its tile, so a pet left on the floor counts
wherever it walks.
On the hour a toy appears on the floor and is taken away again a minute later
if it has not been moved; only the toys the port has built can appear. The
first visit also leaves the Haunted Box: a click on its lid opens it to a tune,
and while it stands open a ghost now and then floats up out of it with a giggle
or a groan (at most three at a time); another click shuts it.
In the Kitchen the cabinets open and shut, the taps turn the sink on and the
windows open with the mouse.
In the installed Petz app, choose **Go To > Desktop** to play with your pets over your open windows. The play area fills the current monitor, and pets and toys keep their usual size. Click the Toy Case or a pet to interact with it. Click an empty spot to use the app underneath. Choose another room from the Toy Case to return to the game window. The browser hides Desktop by default. The Editor can be entered: its original initial
page paints, Advanced opens and closes, and both runtimes complete 22 further
ordinary updates. This does not establish later wizard pages, custom-file
loading, scene editing/export or complete Editor shutdown. Its initial
owners and data-dependent contents are mapped in the
[Editor inventory](../world/room-contents.md#editor-initial-owners-and-custom-data-contents).
The Editor's browser menu is **File**: Save Now remains, and **Delete...** is
available for the selected saved custom playscene. Confirmation defaults to
No, and Escape cancels. Successful deletion returns to an unnamed new scene.
MAIN and WORKER checks verify deletion, restart and refresh while preserving
a second custom scene. See
[Editor deletion verification](../testing/playscene-editor.md#editor-file-menu-and-custom-scene-deletion)
and [custom-scene storage](file-storage.md#deleting-a-custom-playscene).
The "More ... Scenes" commands open the original scene-list dialog with area
icons, keyboard selection, Cancel, OK and double-click navigation. Home and
Travel pass both browser runtimes under an OS work-area fixture that makes the
original menu overflow; the installed catalog fits the default page's menu.
Custom Scenes has source and component coverage. The popup's rows show their
area icons and labels as `407540` draws them
([How the popup menus look](#how-the-popup-menus-look)). www.petz.com and Petz Publisher run
the original commands, which end in the original error box in a browser. See
[Scene travel (Go To)](../world/scene-travel.md#scene-travel-go-to-1) and
[picker validation](../testing/rooms-general.md#more-scenes-picker).

The Go To menu has no Nursery row, as in the original. To go back to the
Nursery, take the mother out of the Case in any other scene: the game travels
to the Nursery and brings her litter with her. When you leave the Nursery, the
mother and her kittens are put back into the Case. See
[Scene travel (Go To)](../world/scene-travel.md#scene-travel-go-to-1).

**Mini-games with several pets** (port addition). Every mini-game also starts with two or more pets in the room.
Every pet in the room is counted a game played and, when you win, a win, in
the five results the Petz Profile shows (Obstacle Course, Mr Bonez, Mr Knight,
Prairie Dogs, Scarab Crunch). Another pet coming in or leaving never ends,
wins or loses a game; only a room with no pet left keeps the original ending
(Scarab Crunch and the obstacle course lose, Mr Knight wins, Mr Bonez falls
asleep with nothing counted, Prairie Dog ends). With one pet the games are
exactly the original's. See
[Mini-games with several pets](../world/mini-games.md#mini-games-with-several-pets).

**File > Import From > Petz 5...** (port addition, not in the original) follows
the original importers (Dogz 1.0, Catz 1.0, Petz II and Petz 3) and the port's
Petz 4.... Like the whole submenu it is in the File menu only where Local Files
cannot be opened ([File > Import From](import-from.md)); elsewhere the Local
Files window's Petz folder runs this same import. It replaces the page's former
Import pet button and behaves the same way: it opens a file picker for a `.pet` file, checks the
filename and stores the pet in this browser's pet storage. A filename that is
already stored is refused, and existing pets stay unchanged. The pet joins the
game after the page is reloaded, as with the old button. The item also opens
the picker while another pet import is running. The new file then waits for
that import and is imported after it. In the worker runtime the menu runs in
the worker, so the click asks the page, which opens the file picker. The item
is command 61100 (outside the original's range) under the control key
`menu.file.import_from.petz_5`. It never reaches the native window
procedure, and the former key `toolbar.import_pet` still hides or disables it
(see [deployment settings](../../setup/deployment-settings.md)).

The Options menu has no port Frame Rate submenu any more. The presented frame
rate is chosen in General Options' Display group (below).

**Sound Options** provides a master volume slider and six independent 0–100%
sliders: **Pets**, **Toys and effects**, **Ambience**, **Music**, **Interface** and
**Mini-games**. Sliders, wheel input and Mute update playing sound and local
preferences immediately. There is no Apply button and no Close button: Escape and the
title-bar X keep the changes (see "Leaving an options panel"
below); Cancel restores what was changed in the panel to its value when the
panel opened. A change writes only the
level that was moved (or Mute), with the newest value of each joined into one
waiting write, and Cancel puts back only the levels, Mute and check boxes
changed in the panel: a level set elsewhere while the panel is open (the Music
Box panel's Music volume) is never written over and Cancel leaves it, unless
the same level was also changed in the panel. Both games' levels keep the rest
as it stands on such a write (`createBrowserSoundOutput.setMaster`). All
category levels initially use 100%, and earlier master-volume/mute preferences
are retained when loading the category settings. Both runtimes use the same
controls.

The wheel over a volume slider changes it by one percentage point per notch:
away from the user decreases it, toward the user increases it, within 0–100%.
Small deltas accumulate until they reach a whole notch. The label updates
immediately along with the playing sound. Only the slider
under the pointer changes, and the wheel does not scroll the page. These
controls belong to `web/petz/browser-options-panels.js`. The panel window (overlay, focus, Escape, Tab, busy state, error line, buttons) and the Sound Options panel are `web/shared/browser-options-panels.js`, which Oddballz's Sound Options uses too with its own three categories (a game's own check boxes come after the background mute through the panel's `checks`, each `{labelKey, enabled(), set(value)}`, set at once and put back by Cancel as the background mute is: Oddballz gives one, Mute Oddballz in their eggs, whose gain is Oddballz's own (`web/oddballz/shelf-sound.js`); Petz 5 gives none, and its panel is unchanged); Petz 5's module calls it with `BROWSER_SOUND_CHANNELS` and gives it the Keybind, Hosts, Cheat and Debug panels as builders. The output levels and the background mute are `web/shared/browser-sound-output.js` (exported from `web/petz/browser-sound-options.js` as before, with Petz 5's categories and key), and the trackbar wheel is `web/shared/browser-trackbar-wheel.js`. Petz 5's behaviour and tests are unchanged; see [Oddballz](../../oddballz/page-and-storage.md#the-chooser-and-the-oddballz-page). The shared photo builder (`createBrowserPhotoDialogControls`) can also make a Background box of its own where a caller names a place for one (Oddballz); Petz 5 names none and keeps the original dialog's box.

**Leaving an options panel** In every panel
built on `web/shared/browser-options-panels.js` (Petz 5: Sound, Keybind, Hosts, Behavior, Mutation, Cheat and Debug
Options; both games: Online Options; Oddballz: Sound Options) OK or Close, the title-bar X and Escape keep what was changed. Only a
Cancel button puts it back (the panel's `dismiss`), and Sound, Keybind, Behavior, Mutation and Hex Options have one. What
that means in each panel:

- Sound Options: the levels, Mute, the background mute and a game's own check boxes stay as set. A
  preview write that failed is tried again and the panel stays open with the error if it fails again.
- Keybind Options: the chosen keys stay. Nothing happens while a change is still being written; the
  next press closes.
- [Behavior Options](options-windows.md#behavior-options) applies each change immediately. Cancel restores the settings the window opened with. X, Escape and opening another panel keep the changes.
- [Hex Options](options-windows.md#hex-options) applies palette and breeding choices immediately. Cancel restores the opening settings.
- [Mutation Options](options-windows.md#mutation-options) applies each number when its box is left or Enter is pressed. Cancel restores the chances the window opened with. X, Escape and opening another panel keep the changes, a number typed and not yet entered too.
- Hosts and Online Options apply each change at once and have no OK and no Cancel: their **Close** button,
  the X and Escape only close them, and so does opening another options panel over them. Closing waits for a write
  still under way (Hosts Options below and [Online Options](options-windows.md#online-options)).
- Cheat and Debug Options use Close and Help. Closing leaves actions already taken in effect.

Inner meanings of Escape that are kept: the Neglect confirmation of Cheat Options takes Escape itself and answers
No (the panel never sees the key); an open drop-down list takes Escape as the browser does. No panel has a key
capture in progress: Keybind Options chooses keys from lists. Not on this core and unchanged: General Options (the
original dialog: Cancel, Escape and its X restore), the rehoming and voice panels, and the Music Box and Pop Box
windows (Escape closes them and playback goes on).

Browser output gains multiply the original native volume and pan rather than
replacing them. Pet sound paths select Pets; room and room-prop paths select
Ambience; Songz files and the named adoption/birth/romance music select Music;
Case, Adoption Center interface sounds and the camera select Interface. Other
sounds, including toy effects, select Toys and effects. Mini-games have their
own original sound directory and dedicated mixer; that provenance takes
priority even for a shared sound. Ordinary room props are not mini-game audio
merely because their artwork is stored under MiniGames.

The original Sound Effects options (Petz 5 Sounds On, Play Environment Sounds,
Play Sound Effects Only if Front Window) are not shown in either dialog (port
layout). Their stored values are left exactly as they are,
and the game keeps reading them, so existing saves behave as before. General
Options' hidden check boxes are set from them when it opens, and OK writes the
same values back.

Category settings use version 2 of the browser sound preference and do not
alter `.pet`, `.dog` or `.cat` files. The separate mini-game audio route is
verified against original resources and playback tests; this does not mark
unimplemented mini-game gameplay complete.

**Mute when the game is in the background** (port addition, off by default)
silences all game sound while the page is hidden (another tab, minimized) or
the browser window has lost focus, and restores it when the game is back in
front. Changes take effect immediately and are kept per browser under
`petz-port.background-mute`; Cancel restores the opening value (Escape and the
title-bar X keep the change). It works on the page's audio output
only, through a gain stage after the master volume, so the game, its sound
state, Mute and the volume levels are not changed. It works the same in both
runtimes (audio always plays on the page).

The port's settings panels (Sound Options, Debug Options, Cheat Options and
Voice Commands) are drawn as classic Windows dialogs, like General Options:
the same Windows 2000 "Windows Standard" colours, a 3-pixel frame, an 18-pixel caption with its close button, MS Sans Serif 8 text (Microsoft Sans
Serif), classic 3D group boxes, check boxes, trackbars for the volume sliders,
combo boxes with the classic drop-down button, sunken edit boxes and 75 by 23
push buttons. Their controls and behaviour are unchanged. The panels no longer
dim the game behind them, as the original dialogs do not.

Every window opened from the Options menu opens centred in the game area, not
in the browser window: the port's panels in the shown game area (the 1024 by
742 picture below the menu bar's top edge), General Options, a native dialog,
in the whole 1024 by 768 game area. The centred place is
only where a window opens: each of these windows can then be moved by its
caption, and stays where it was put (see
[How the game's dialogs look](../../interface/page-and-windows.md#how-the-games-dialogs-look)). General Options
has one unified client area, centred by its template's `DS_CENTER` style.
Sound Options, Debug Options, Cheat Options and Voice Commands are placed in the
game area itself, so they keep their place in it when the page is resized or
the game area scrolled. A panel taller than the shown game area is shrunk to
fit and scrolls inside, so nothing is clipped.

**Voice Commands** (port addition, off by default) lets you talk to your pets
as in Petz 4.
- **Turning it on:** Enable voice commands loads the speech engine and the
  original Petz 5 word list. Mic On starts listening; the browser asks for the
  microphone the first time. Mic Off stops. The microphone is off whenever the
  page loads.
- **The first time:** the speech engine (about 76 MB of files, 38 MB to
  download) is not part of the game's own download. The status line counts
  "Downloading the speech engine (42%)… This is done once: this browser keeps
  it, and File > File Manager can delete it.", then "Loading the speech engine";
  every later time it only loads. When the engine cannot be had, voice
  commands are turned off again and a red line says why: the server has no
  speech engine installed, the browser gives the game no storage (a private
  window often does not), the storage is full, the download failed (what was
  downloaded is kept for the next try), or a downloaded file is not the one
  the game expects (it is not kept). The game is unaffected
  ([storage](file-storage.md#voice-commands-engine)).
- **Names:** say a pet's name to get its attention. From then on only that pet
  obeys, until you say another name. Before any name is said, every pet
  listens.
- **Commands:** sit, roll over, play dead, hold, speak, up, down, hide, beg,
  come, good/yes (praise), no/bad (reprimand, which also stops what the pet was
  doing), and toy words such as "get the ball".
- **When pets ignore you:** a pet busy with something it will not interrupt
  ignores the word. Pets outside the pet door hear nothing.
- **Unknown speech:** speech the game does not know still makes pets look up,
  as in Petz 4 (a "general sound").
- **What was heard:** *port addition.* Each time speech reaches the game, a
  short line at the top of the game area shows the words heard and what the
  game took them as, for example `Heard: “sit down” → Sit`,
  `Heard: “good boy” → Praise` or `Heard: “Name, sit” → Name (name), Sit`.
  Speech that matched no word shows `(no command)`; the pets still hear it as a
  general sound. The line fades after about two seconds. It is a page element
  over the game, not part of the game picture, and it appears only while voice
  commands are on. Practice attempts are not shown there. Neither original
  shows this: Petz 5 has no voice code, and Petz 4 showed the recognized word
  only in its Practice dialog (`411770`); the "Recognized '%s'" text formatted
  by its word callback (`4028f0`) went only into the error-message buffer.
  General Options' **Show voice command feedback** switch (port setting, on
  by default) turns the line off and on; switching it off removes a shown
  line at once.
- **Name and command together:** *port extension.* A command said in the same
  breath as a pet's name ("Name, sit") is kept until that pet has finished
  reacting to its name, for up to 15 seconds. Petz 4 dropped it.
- **Sounds and practice:** loud sounds make pets look up. The level meter shows
  the microphone level, as in Petz 4's menu bar. Practice shows a word to say
  and what was recognized, and never reaches the pets.

Audio is processed in the browser and never stored or sent. The item is command
61203 under the control key `menu.options.voice_commands`.

**Game Speed** is a slider under Gameplay in General Options. Choose Pause or a rate from 0.5× to 3× in half steps. Closing the window applies the choice. Cancel discards it. Each session starts at 1× (Normal), which targets 20 updates per second. The FPS / TPS overlay shows the rate the computer achieves.

Debug Options shares the same pause state. Resume uses the last playing speed, and choosing a playing speed while paused resumes at that speed. Saving and closing work at every speed. Real Time day-night, weather and other calendar-based events follow the real clock. Sounds keep their pitch and length. See [Game speed](../performance/presentation.md#game-speed) for timing details and [deployment settings](../../setup/deployment-settings.md) for control restrictions.

**Cheat Options** separates actions into **Pets**, **Toys** and **Rooms** tabs.
Rooms shows the current scene and applies dropdown changes immediately. Weather
offers Natural weather, Clear, and the rain/snow makers supported by that room.
The room must have weather enabled to force weather. See
[Scene settings](scene-menu.md#weather-and-lighting) for the global and room switches.
Natural remains available to remove the override. Indoor rooms retain their
window/backdrop weather without outdoor particles. Clearing weather stops new
repeats while existing falling particles finish normally.

Time of day offers Default (General Options), Always day, Always night,
Compressed time and Real time. These are per-room overrides and do not change
the global General Options mode. Both controls persist per browser profile,
work without an adopted pet, and reset with room/settings reset. Natural and
Default restore the original automatic policies. See
[room-cheat checks](../testing/cheats.md#room-weather-and-lighting-cheats).

**Hosts** (port addition) acts on the visiting hosts of the current room (see
[Scene host characters](../world/hosts.md#scene-host-characters-1)). A line says
who is here and whether each host is arriving or leaving; while the Rooms tab
is open it follows the game twice a second without Refresh (a read that does
not pause the game). **Host** lists the hosts that can visit the room, by the
names the game's own hints give them: Jones (Mutt) and Pharoah (Siamese) in
Arabia, Bear (Sheepdog) and Mitzy (Chinchilla Persian) in the Snow Scene, Clown
(Dachshund) and Ringmaster Bailey (Russian Blue) in the Circus, The Admiral
(Bulldog) and Peg (Tabby) in the South Seas, Pepe (Chihuahua) and Wyatt (Alley
Cat) in the Wild West, and Wilbur (Pig) and Cotton (Bunny) in the Back Yard. A
Dogz or Catz game offers only its own animal.

- **Call** brings the chosen host now through the room's own arrival, as if it
  had decided to visit: the room's MakeHostCharacter runs at once with its two
  arrival draws accepted and the chosen animal. The host comes in dressed from
  beyond the left edge, and the room's gift and pass-through chances apply as
  on any visit.
- **Send back** makes the visiting host (with two here, the one chosen in
  **Visiting host**) leave as hosts leave in the original: it walks to a point
  past a side edge and is removed once it is wholly off screen. That walk can
  stop short with part of the host still on screen (the original's own
  departures do too); the host then stays and Send back can be pressed again.

A button that cannot work says why beside it: a host is already here,
arriving or leaving (one host visits at a time; the reason adds that Most hosts
at once is 1 in Hosts Options), or as many hosts as Most hosts at once in Hosts
Options allows are; the room has no hosts; Hosts Options is set to No hosts for
the room, or Disable all hosts is on; more than two pets are in the room (the
reason adds that Hosts visit even with many pets out is off in Hosts Options)
or a mini-game is running (the original sends no host then either); the host is
being carried; or the player is in the Editor or a custom playscene. Call does
not override Hosts Options: a room set to No hosts sends any host away at its
next update, so a called host could not stay; set the room to Original hosts
only to call one. A called host is a visit like any other: it sets the room's
visit flag, and after it leaves the room's own visits go on as before. On a
phone the drop-downs and buttons are 44 pixels high, as in the other panels.
The keys are `host_call` and `host_send` (see
[deployment settings](../../setup/deployment-settings.md)); see
[the host cheat check](../testing/cheats.md#host-cheats-call-and-send-back).

The Hosts group has no settings of its own: **Most hosts at once** and **Hosts
visit even with many pets out** are in **Hosts Options...** (below), and the
group's explanation says so. With Most hosts at once at 2, **Host** offers only
the host not yet here, the line names every host here, and **Visiting host**
chooses which one Send back sends.

**Room items** (port addition) brings one of the toys the current room itself
brings in, now instead of by chance. **Item** lists the room's own items under
the names the game gives its toys, and **Bring** makes the chosen one come the
way the room brings it by itself: the same loading, first state, place and
sounds, taken from the room's own code and tables (see
[room contents](../world/room-contents.md)).

| Room | Items | How Bring brings one |
| --- | --- | --- |
| South Seas | Purple, Red and Blue Feather, Coconut, Pirate Flag, Pirate Skull, Parrot Plush, Treasure Chest, Mosquito, Beetle, Blue and Red Butterfly, Green, Clear and Brown Message Bottle. With a host: Ruby, Diamond, Emerald, Sapphire, DoubloonA, DoubloonB, DoubloonC | The themed-toy steps of the room's entry: a point of the fill rectangle, a message bottle by the water. The toy becomes the room's themed toy of the visit. |
| Arabia | Olive Treat Dish, Blue Tasselled Pillow, Genie Lamp, Snake Basket, Nest Bed. With a host: Ruby, Diamond, Emerald, Sapphire, ScarabA, ScarabB | The room's entry step, which is the themed toy alone, for the chosen toy. |
| Wild West | Longhorn Skull, Arrowhead, Fossil, Rattlesnake Tail, Desert Tortoise, Tumbleweedz | The matching branch of the room's entry: a find at a fill point, the tortoise at (600, 500), Tumbleweedz at a fill point. |
| Beach | Beach Ball, Fish Bone, Stick, Green, Purple, Red and White Shell, Hermit Crab | The matching branch of the room's entry, at a fill point. |
| Fantasy Castle | Cat Night Light in Catz, Unicorn in Dogz, both in a game with both | The room's entry step, which is the themed toy alone, for the chosen toy. |
| Snow Scene | Carrot | The Carrot Seeds step of the room's entry. |
| Circus | With a host: Striped Circus Ball, Red And Yellow Circus Ball | A called host brings it. |
| Back Yard | Butterfly | The room's butterfly arrival, from just beyond a screen edge. |

The Adoption Center, Family Room, Nursery, Kitchen, Asian Temple, Salon and
Haunted Mansion bring no items of their own, and neither do the Editor and
custom playscenes: the group says so and offers nothing. (The mansion lays out
a toy on each hour, but those are ordinary Case toys, so it has no list.)

An item marked **(a host brings it)** is a host's gift and comes as the room
gives gifts. Bring calls the first host of the room that the game can make,
exactly as **Call** does, and that visit's own MakeHostCharacter makes its
three gift draws as always, with the two chances accepted and the chosen gift
taken. The host walks in holding the item, with the room's goal toward the
player. A gift therefore needs what
Call needs (no host here yet, Hosts Options allowing hosts, no more than two
pets, no mini-game), and one gift comes per visit: send the host back before
asking for the next. The three doubloons are in the South Seas' entry table
too, but they come with a host: the entry steps leave a doubloon with an empty
rectangle that cannot be seen or clicked until a pet walks into it or picks
it up. The original
does the same, because the doubloons' artwork has no resting pose (see
[quirks](../world/bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md#south-seas-entry-doubloons-cannot-be-seen)).

The game answers when Bring is pressed, and a refusal is worded beside the
button: the room is changing; a mini-game is running; the room has one Desert
Tortoise, or one Hermit Crab, at a time and it is here (the room deletes the
one it made when the player leaves, so a second could never be cleared); two
butterflies are in the Back Yard (the room lets a butterfly in while fewer
than two or three are there, by a draw); or, for a gift, Call's own reason.
A gift whose room cannot have a host at all (Hosts Options set to No hosts,
every host of the room switched off in Local Files, a Catz or Dogz game
without that host) is off in the list with that reason.

What Bring makes is what the room makes, and it **replaces**: the toy the
same step of the room made before goes when the new one comes, so pressing
Bring again does not pile toys up. The room's own code decides how. Its entry
steps never meet an earlier toy of theirs, because its leaving steps run
first; Bring therefore runs that leaving step for the one toy before the entry
step:

- The themed toy of the South Seas, Arabia, the Beach and the Fantasy Castle
  (one per visit, whichever the room drew on entering or Bring made last) is
  deleted while it lies in the room. One that a pet or a host carries, or
  that was put in the Case, is left alone and is the player's from then on,
  exactly as on leaving. The new toy is the room's toy of the visit.
- A Wild West find (Longhorn Skull, Arrowhead, Fossil, Rattlesnake Tail)
  replaces the earlier find the same way.
- A Tumbleweedz replaces the Tumbleweedz the room made last while that one
  still lies in the room. A Beach shell and the Snow Scene's Carrot replace
  the shell or Carrot an earlier Bring made; the room keeps no trace of the
  one it laid out on entering, so that one stays.
- Each step replaces only its own toy: a find does not remove the
  Tumbleweedz, a shell does not remove the Beach Ball.

Not replaced: the Desert Tortoise and the Hermit Crab (one at a time; Bring is
refused while one is here, and both are deleted on leaving), butterflies (the
room's own limit) and gifts (one per host visit; a gift that was given stays).
The room's own chances and draws are untouched while Bring is not used, and go
on as before after it.

Not in the list: a room's first-fill stock (in every game from the first
visit), fixtures, mini-game prizes (the mini-game's own lists, not the
room's) and the Haunted Mansion's hourly toys (ordinary Case toys, which the
Case gives once unlocked). The Beach wave's wash-up, the Circus balloons and the Salon's Sponge
and Towel are left out too: the wave brings its toys only at its crest, the
balloon machine keeps one balloon on its nozzle by itself and has room for no
second, and the Salon always holds exactly one Sponge and one Towel. The South
Seas never digs its treasure holes (see
[quirks](../world/bugs/original/south-seas-never-buries-its-treasure.md)); what a hole would
hold is in the list anyway. Many of these items are not Case toys, so **Toys >
Unlock supported toys** cannot give them: of the South Seas' 22 only the Parrot
Plush is a Case toy, and the gems, scarabs, Snake Basket, Desert Tortoise,
Tumbleweedz, Carrot and Butterfly are not (their toy files carry no Case flag).
The other Arabia, Wild West, Beach, Fantasy Castle and Circus items are Case
toys, which the Case can also give once unlocked, except the Hermit Crab,
which the Case refuses.

On a phone the drop-down and Bring are 44 pixels high, as in the other
panels. The key is `room_item` (see
[deployment settings](../../setup/deployment-settings.md)); see
[the room items check](../testing/cheats.md#room-items-cheat).

**Cheat Options** contains explicit actions for the current browser game. Its
controls are **Pets out** (the restart-only preference above), **Toys**, **Pet**,
**Cannot be undone**, **Pets that left** and **Pregnancy**. The window has no
control for a pair of pets: kids of two pets are made in
[Tools > Breed](tools-menu.md), and the two pair actions the window once had
remain actions of the cheat service without a button (the pair actions,
below). The window keeps one line, "Use File > Save Petz to keep pet changes."; what each action does for the player
is in its Help page, Cheat Options, which its **Help** button, at the right end of the Refresh row, opens ([Help
buttons of the port's windows](help-and-profile.md#help-buttons-of-the-ports-windows)). Close, the title-bar X and Escape close it.

**Toys.** **Unlock supported toys** adds missing, implemented toy entries to
the suitcase through its native catalog and persistence path. It neither
spawns live toys nor enables unsupported modules. Mini-game prizes are
ordinary toys, so this also unlocks every implemented prize. The panel
reports the available travel rooms; all supported travel rooms are already
available through Go To, so their unlock button is disabled.

**Pet.** These controls require an explicitly selected live adopted pet. Each
one writes the field the original game uses for that state:

- **Satisfy needs** restores the refreshed values of `LoadPetBiorhythms`
  (`57db10`): energy 100, fullness 50, sickness, catnip effect and breeding
  drive 0.
- **Heal pet** sets sickness (biorhythm 3) to 0, as the cure branch of the
  spray reaction (`502430`, `MSCK`) does. (Port cheat fix:
  earlier versions of the port cleared fleas, biorhythm 5, instead.)
- **Set need** sets one biorhythm from 0 to 100: energy, fullness, fatness,
  sickness, catnip effect, fleas, breeding drive or neglect, through the same
  XBrain setter as Pet `+730`. Low neglect is what the Happy Pet Certificate
  asks for; low energy makes the pet choose to sleep by itself.
- **Set age** changes the original 0–100 age/growth value and rebuilds the
  pet's geometry; it does not set calendar age. It refuses a pregnant pet and a
  dependent youngster: a youngster only becomes independent through the game's
  own growing up, which Set age cannot run, so the panel points to Grow up.
- **Grow up** moves the pet to a later age stage. The stages are the
  original's: Newborn 0–5, Infant from 6 (`GetInfantAge`, `4db1d0`), Kitten or
  Puppy from 12 (`GetJuvenileAge`, `4db210`) and Adult from 30
  (`GetAdultAge`, `4db2b0`), the ranges the Petz Profile's age word uses. The
  stage list shows the stages after the current one; an adult is refused. It
  writes the growth value through the same trait setter as the launch-day age
  step of `LoadAdoptedPets` (`4d93d0`: +3 up to 12, then +6, on the first
  launch of a new day). The pet's next update sees the new value and rebuilds
  its size (`HandleBiorhythms`, `51e410`, calls `+8f0`, `57da00`).
  A dependent youngster in the Nursery can grow to Infant or to Kitten / Puppy
  (12), not further, and the rest of its litter (the children in its mother's
  slots, `+5bc10`) grows with it to the same value, through the same setter.
  Natural growth ages a litter together: the launch-day step gives every pet of
  the registry the same growth, the newborns in a mother's file included, and
  the restoration below makes a litter independent as a whole. The result names
  the littermates that grew with it. The game makes a dependent of the Juvenile age
  independent only when its mother's family is restored: when her sprite is
  next made (`4d0e20` sets `+4bd0` to 0) her first update restores her
  children (`4d1270`, the only caller of `4d1590`), and a child of 12 or more
  is detached from her and notice `0x864` brings the Growing Up dialog 186
  (or 187 for a duplicate name) from command `411770`; the game then goes to
  the Nursery, whose entry puts the kitten away and saves it to its own file
  (`4d0220`). Grow up runs that family round trip at once when it takes the
  litter to 12 (the family comes out once, as on the fourth new-day launch):
  1. Siblings born in this session still share the GUID that child creation
     (`57eb70`) gave the litter; the next launch would repair that
     (`4d9190`, called by the offspring registration `4d96ac`: the file times
     are equal, so the later sibling gets a new GUID, `46cfa0`, in its
     registry row and ancestry, and `+9bc` takes the QueryPerformanceCounter
     low DWORD). Grow up makes the same repair first, so no duplicate GUIDs
     are saved.
  2. The family is put away as leaving the Nursery puts it away: every pet
     of the family gets Pet `+6c(1)` (the Nursery's HidePetz, `10002550`) and
     the world's scene changes (`4ce070`) delete them; the mother is saved
     with her litter (`4d0220`).
  3. The mother is taken out of the Case as the Case's pet list does it: the
     empty Case slot is recorded in Case `+3dc0` (as `Sprite_Case::PickPetz`,
     `4e3420`, does) and WM_COMMAND with her ID goes to `4ce4b0` as the main
     window passes it on: `415900`, then the Case's `+2dc` makes her new sprite
     (`4d0e20` sets `+4bd0` to 0).
  4. Her lifecycle step runs, as her first update would run it
     (`PetSprite::RunUpdate`, `4d2d90`, calls it right after
     `AlpoSprite::RunUpdate`): `4d1270` restores the litter (`4d1590`), every
     kitten is detached, she leaves (`+6c(1)`) and notice `0x864` is posted.
  5. The game would now take the family to the Nursery, whose entry puts away
     every pet without a child or the dependent flag (`10002405..10002419`):
     the independent kittens get Pet `+6c(1)` and the scene changes delete
     them, each saved to its own file (`4d0220`); the mother is saved too.

  Steps 2 to 5 normally span another room and a trip to the Nursery; the
  family is already in the Nursery, so they run at once in place. The
  Growing Up dialog (command `411770`) then appears on the next message, and
  the player is left in an empty Nursery with the whole family in the Case,
  as after the fourth new-day launch. The independent kittens have the same
  name, sex, growth, genome, ancestry and character ID as after natural
  growth, and each has its own GUID. When the cheat cannot run the round trip
  (no pet storage, or no empty Case slot), it only writes the litter's growth and the
  family is restored when it next comes out: **Save Petz** (the save icon), reload the page
  and take the mother out of the Case, or leave the Nursery with Go To and
  take her out in another room. Once
  independent, Grow up can take a kitten on to Adult.
- **Retake picture** and **Retake all pictures** retake the picture of the
  selected pet, or of every adopted pet out in the game, with
  `PetSprite::CreateHeadShot` (`4d3620`, Pet `+474`), and save them the way
  **Save Petz** saves each pet (`SaveAnAdoptedPet`, `4d9d20`). The picture follows the
  original's own rule: a mother whose `+4900` names her live newborn gets the
  combined mother-and-newborn picture. A newborn's picture is saved in its
  mother's file. Pets in the Case have no sprite to render, so they are not
  retaken; the game retakes a pet's picture when it is next taken out and
  put away (`4d0220`). This is the way to replace the black background of
  pictures early versions of the port saved, and to replace incorrectly
  ordered Pig/Bunny previews saved before the portrait depth-sort correction,
  including Pig pupils hidden by an equal-depth muzzle.
  Refreshing the page loads the correction but does not replace a cached
  picture: take the pets out, then use **Retake all pictures** in
  **Options → Cheat Options**. See
  [Pet pictures](petz-photo.md#pet-pictures-and-the-mother-and-newborn-picture).
- **Set trait** sets the base of one of the 22 personality traits
  (PetzInfo `+5bb84`, the values the genome gave the pet), from 0 to 100. The
  temporary modifier is kept. Categorical traits are shown but cannot be set.
  Offspring still inherit from the genome, not from these values.
- **Spay / neuter** sets PetzInfo `+5bbb1`, refusing a pregnant or already
  spayed pet as `DoSpayPetDialog` (`40dbf0`) does. **Reverse spay / neuter
  (cheat)** clears it; the original game has no way back.
- **Award certificate** sets the Happy Pet Certificate flag (PetzInfo
  `+5bc80`) that the Petz Profile shows; the certificate dialog itself is not
  shown. **Remove certificate** clears it, after which the game awards the
  certificate again in the ordinary way (`4d2eaa`: neglect 10 or less,
  age 50 or more, a named pet, outside the Adoption Center).
- **Set results** sets a mini-game's wins and games played (PetzInfo
  `+5bc44`, one pair per game in the Profile's order: Obstacle Course, Mr
  Bonez, Mr Knight, Prairie Dogs, Scarab Crunch). Wins cannot exceed games
  played.

**Neglect (port additions).** The **Pet** list also shows the pets put away in
the Case, as "Name (in the Case)". Three actions work on either kind of pet; the
other pet controls stay disabled for a pet in the Case. Deleting a pet for good
is not a cheat: it is the Delete of [File > File Manager](../../interface/local-files.md#file--file-manager)'
Petz folder.

- **Reset neglect** (beside Heal pet) gives the pet the neglect state of a pet
  just played with and fed: neglect (biorhythm 7) 0, the value a new pet gets
  (`LoadPetBiorhythms`, `57db10`); both care-time pairs set to now (PetzInfo
  `+30`/`+34` for play, `+38`/`+3c` for feeding, as `GotPlayedWith`, `520630`,
  and `PetJustAteSomething`, `4fe890`, write them); and no runaway date
  (`+5bc70`). Nothing else changes. The pet is saved at once. It asks nothing.
- **Neglect...** is in a separate **Cannot be undone** group. It first opens a
  confirmation drawn as the game's Yes/No message boxes (caption, exclamation
  icon, text, Yes and No) that names the pet, says what will happen and that it
  cannot be undone. **No** has the focus, so Enter,
  Space or a second press where the panel's button was answers No; Escape and
  the close button answer No too; the box is modal, so the panel under it
  cannot be pressed. Only **Yes** runs the action.
- **Neglect...** makes the pet leave the way a neglected pet leaves. Its
  neglect is raised to its own runaway limit (PetzInfo `+28`). A pet that is
  out is put away as the game puts pets away (Pet `+6c(1)`, then the scene
  changes save it); a pet in the Case is saved. Then the pet is taken out of
  the Case through the game's own check (`ThisPetIsStillHere`, `415900`): the
  panel steps aside, the original **Runaway Petz** dialog appears, and after
  **I understand** the pet is no longer in the roster and its file is in
  RunAway Petz with neglect at its limit, as a neglected pet the player tries
  to take out ends up. It is refused for a dependent newborn and for a mother
  caring for one (the game halves their neglect instead of letting them go)
  and for a pet taken back twice from the Lost and Found board (PetzInfo
  `+5bc6c` 2: the game never lets it run away again). The two neglect
  protection options of General Options do not stop it: they only discount
  time when neglect grows at launch, and this action sets neglect directly.
- **Pets that left** lists the pet files in RunAway Petz (pets that left
  through Neglect or by running away in the game) and in Returned Petz (pets
  given back with the Petz Profile's **Return**) in one list, each as "Name (ran
  away)" or "Name (returned)". With none, the list shows "No pet has run away or
  been returned" and is disabled. **Restore** moves the chosen file back to
  Adopted Petz (numbered from 2 if the name is taken), lets the game load it as
  it loads any pet file found there (`DirSpyTask::UpdateAdoptedPets`, `41c510`),
  resets its neglect as Reset neglect does (a returned pet's care times are as
  old as its return, so the next launch would otherwise add neglect at once)
  and saves it. The pet is in the Case again; it comes out through the Case's
  pet list, where the pets-out limit (`PETZ_MAX_PETS`, or the player's choice up
  to `PETZ_MAX_PETS_CAP`) applies as for any pet.
  If a pet in the scene (a walk-in stray, an Adoption Center pet) holds its old
  saved id, it takes a free id first. Return changes nothing in the file or in
  other pets (it moves the file and erases the roster rows), so nothing else is
  put back. A file whose pet is in the roster again (the same GUID, for example
  after it was imported) is not listed, and a restored pet leaves the list.
  Deleted pets and pets rehomed at the Adoption Center are never listed: their
  files are deleted.

After each of the three the pet list refreshes. Each has its own control key
(`neglect_pet`, `reset_neglect`, `restore_pet`, see
[deployment settings](../../setup/deployment-settings.md)); like the other controls, they
are disabled until a pet is selected and the game is running. On a phone
(below 1056 pixels) their buttons and the confirmation's buttons are 44 pixels
high and the confirmation fits the screen. See
[Neglect and running away](../pets/neglect-and-growing-up.md#neglect-running-away-and-the-neglect-cheats)
and the [neglect cheat check](../testing/cheats.md#neglect-and-removal-cheats).

**Pregnancy.** A pregnancy is due two whole days of real time after its
conception time (PetzInfo `+5bb98`, tested by `57eb30`); nothing else in the
original depends on its progress. **Finish current pregnancy** makes an
existing, complete unborn litter due, retaining its genomes and ownership.
**Speed up pregnancy** moves the conception time back by 1 hour, 6 hours,
12 hours or 1 day, and refuses a step that would make the litter due. Normal
game updates outside the Nursery begin the delivery workflow when play
resumes.

**Stop pregnancy** cancels a complete unborn litter before delivery starts.
It reuses the native pregnancy-owner retirement: unborn LnZ aggregates, the
conception genome and ancestry are destroyed and released, then the litter
count, conception time and sex seed are cleared. It does not deliver children.

**Swap sex** changes the selected pet's current sex and its own ancestry sex
byte together. A safe existing pregnancy is stopped first. Spay status,
identity, traits, historical mating records and copied ancestor records remain
unchanged. Enabled temporary courtship type 2 at levels 3/4 is disabled in the
selected pet and reciprocal live or loaded Case records; base friendships and
temporary social/family levels 0–2 remain intact. Both actions refuse dependent
families, retained born children, raising a litter, delivery in progress and
current/requested or queued mating. A settled nonpregnant pet can be changed.
Use **Save Petz** (the save icon) to persist either change; these actions
do not save by themselves. Historical ancestry remains historical: original
parent-event matching can follow the parent's changed current sex.

Focused public worker and main checks pass Stop pregnancy, a pregnant sex swap,
the reverse sex change on the other pet, explicit Save pets, native readback
and fresh-page persistence. Both finish with zero-owner Close and unchanged
original pet files. The first attempt's test-only UI-key/native-ID observer
failure is retained separately from the two accepted runs; see the
[Cheat Options checks](../testing/cheats.md#cheat-options) for logs and scope.

**The pair actions of the cheat service.** The cheat service
(`web/petz/browser-cheat-options.js`) takes two actions for a pair of pets,
`love` and `make-pregnant`, that no button of the window sends: the window has
no Pair group, Partner list or Litter size selector, because
[Tools > Breed](tools-menu.md) makes the kids of two pets. The actions stay
because the browser checks of pregnancy, birth and newborns need a real
pregnancy (`pair_cheat` in `tests/petz/native_application_context.py`). Their control
keys `menu.options.cheat_options.love` and
`menu.options.cheat_options.make_pregnant` still restrict them, and restrict
Breed... as well (see [deployment keys](tools-menu.md#deployment-keys)).

The partner is a second live adopted pet: an adult of the same species and the
other sex, neither spayed. With pigs on (their box in File > File Manager), a
pig pair can also be loved and made pregnant, and with bunnies on a bunny
pair; their stage words are Piglet and Baby-Bunny (Petz 4's string 1100).

- **Love** gives both pets the last courtship stage that
  `ModifyCourtshipStage` (`52a630`) reaches: a temporary relationship of type 2
  at level 4 toward each other, the range Mate (`543020`) asks of both pets. A
  pet without a relationship row toward the other first gets one through Pet
  `+764` (`575400`), as `52a630` does. Like each courtship stage, it also
  stamps PetzInfo `+5bbd0` and sets both pets' energy and fullness to 80. The
  game's own courtship then continues, so the stage can later fade.
- **Make pregnant** runs `PetSprite::Mate` (`57f1b0`), the conception natural
  mating uses: gametes, the litter size, the unborn appearances, ancestry, the
  `MATE` history, the conception count option and the mother's immediate save.
  Without a litter size, the pregnancy is the same as a natural one:
  a test conceives the saved test
  cats both ways from the same state and gets byte-identical save files. It
  refuses a pregnant mother or one still raising a litter.
  The request's `litterSize` may be 1, 2, 3 or 4, applied only to this
  conception; without it the litter size is the natural one. The count is not
  saved as a breeding preference. The original litter-size random draw is
  still consumed before the explicit count is substituted.

Opening the panel, changing selection or editing a value does not mutate
pet state. Actions run at the application's exclusive boundary and preserve a
Debug pause. Toy unlocks persist in browser settings; pet changes use the
normal **Save Petz** workflow, except that the service's Make pregnant saves
the mother itself, as natural conception does, Retake pictures saves the pets it
pictured, and Grow up's family round trip saves the mother when the family is
put away and each kitten when the game makes it independent; the neglect actions save as described
above. Scene hosts are not selectable, pets in the Case only for the neglect actions, and a stale selection cannot affect a different pet. The panel is
command 61202 with control key `menu.options.cheat_options`; each action has
its own key below it (see [deployment settings](../../setup/deployment-settings.md)).

Not offered, because they cannot be done exactly: making a pet sleep or wake
(sleep is a goal the pet chooses; set its energy instead), setting friendship
(the meaning of the relationship types other than romance is not established),
teaching or removing tricks (the trick table has no per-trick entry to set)
and Happy Pet Certificate presentation.

**Debug Options** provides Pause, Resume, Step one tick, refreshable runtime
diagnostics and Copy diagnostics. Copy falls back to selecting the report for
Ctrl+C when clipboard access is unavailable. Pausing holds native input and
queued timer work; stepping dispatches one native timer operation. A native
pause or dialog can prevent that operation from advancing the game tick.
Saving and closing still use the normal persistence boundary. File > Exit also
works while Debug-paused: No keeps the same game paused, and Yes closes normally
without resuming simulation. Closing Debug does not
resume a paused game. Choosing Pause under Gameplay in General Options uses the same pause.
Presentation FPS is in General Options. The **Show phone controls** check box
shows whether the touch bar is on the page and turns it on or off whatever the
device reports, so the bar can be tried on a mouse-only desktop. The choice
applies at once, replaces the device rule (a later touch does not bring back a
bar that was turned off) and lasts until the page is reloaded; it is not
stored. Turning the bar off selects Interact and releases held arrows.
**Show backup reminder now** closes Debug Options and opens
[the backup reminder](../../interface/backup-and-restore.md#the-backup-reminder-window) at once, whatever its clock
and General Options > Backup reminders say; while a reminder is already open it
opens no second one. The button is absent where a deployment hides File >
Backup. No run of it is recorded here.
**Test crash report** confirms, safely pauses the running game, and invokes
the same page failure handler and popup used for runtime errors. It exercises
the reporting UI rather than recreating a particular native-engine fault. It preserves committed files and intentionally discards the
ability to continue that running session. Its deployment control is
`menu.options.debug_options.test_crash`.

Reset game requires selecting **Reset rooms and settings; keep adopted pets**
and confirming. The game closes through its normal save/confirmation flow,
then clears its browser room and option records, sound preferences,
presentation FPS, the FPS / TPS overlay, GPU drawing, voice command feedback, background
mute and fast weather choices before reloading. Cancelling native close leaves those records
intact. That scope retains saved and imported pets. A separate explicit scope
also deletes all saved and imported pets in this browser after a permanent
loss confirmation; that scope also removes the downloaded Voice Commands Engine
and turns Voice Commands off, which the confirmation says. Imported breed files,
original files on disk and unrelated
storage are retained. Close other game tabs before resetting.

**Hosts Options...** (command 61204) replaces General Options' global host
checkbox with ten visible room selectors backed by fifteen internal room
policies. Adoption Center, Family Room, Nursery, Kitchen and Salon are omitted.
The choices are **No hosts**,
**Original hosts only**, **Modded hosts only**, and **All hosts**. Modded hosts
only is visible but disabled because no modded hosts are assigned yet; All
hosts currently permits the same visitors as Original hosts only. The four
visible rooms without assigned visitors offer only **No hosts**; their other
choices remain disabled. No new visitors are introduced by these settings.

Below the room list and **Disable all hosts**, each on a line of its own with
its label beside it, are two port additions.
**Most hosts at once** is 1, the original's one host at a time, or 2: then both
of a room's hosts can be there together, and the room's own visits go on until
both are. The second host is always the other animal, so a Dogz or Catz game
stays at one. When both arrive close together, the second one's arrival banner
waits until the first has been shown. Leaving the room sends every host away,
as does No hosts, and Petz Photo's Take Other Petz Photo goes through both
hosts. Going back to 1 with two here sends neither away; no other host comes
until both have left. **Hosts visit even with many pets out** (off by default)
lets hosts come while more than two pets are in the room, which the original
never does; at 2 that count is of the player's pets only, not of hosts already
here. Until the player changes them they follow the deployment's
`PETZ_MAX_HOSTS` and `PETZ_HOSTS_WITH_MANY_PETS`; a changed value is kept with
the room choices, and a value set back to the one the window opened with
gives back what was stored then. A choice made in Cheat Options > Rooms > Hosts, where the two settings
were before, carries over. Their keys are
`menu.options.hosts_options.most_hosts` and
`menu.options.hosts_options.many_pets` (see
[deployment settings](../../setup/deployment-settings.md)); a hidden one is left out and
the game keeps the stored choice or the default. On a phone each is 44 pixels
high and scrolls with the room list in the panel, which stays within the
screen. Cheat Options' Hosts group calls and sends back hosts under these
settings. See [Scene host characters](../world/hosts.md#scene-host-characters-1)
and [the more-hosts check](../testing/cheats.md#most-hosts-at-once).

Each choice applies at once, and the window has no OK and no Cancel: **Close**, Escape, the title-bar close button
and opening another options panel only close it. A change sends the window's whole state through the application's
`hostOptions` (the worker's command in the worker runtime), one write at a time: a change made while one is under way
waits, the newest taking the place of any that waits, so the game ends with the last choice; closing waits for the
write under way. A room set to No hosts sends its host away at the room's next update
(`web/petz/native-room-host-reconciliation.js`). Changes affect
host eligibility and use normal departure and visit timing rather than summoning
visitors. Preferences persist per browser profile and reset with room/settings
reset. On first startup, the old disabled-host option migrates to No hosts for
all rooms; otherwise the default is Original hosts only. Existing per-room
choices take precedence. Runtime reads use cached policy; page changes reach
the main or worker application through its command boundary.

## File > Select Skinz

Choose Default, Travel or Mythos Case from the installed skins, or browse for a custom bitmap. The open and folded upright Case fit the controls inside the original 85-pixel panel on custom skins.

The original's **Select Skinz...** puts an imported bitmap on the Case (the
suitcase). In the port the Case's skin is chosen in
[File > File Manager](../../interface/local-files.md#file--file-manager), in its Skinz folder, and the File menu
shows **Local Files...** in the place of Select Skinz.... The window sends the
game the original's own Select Skinz command (20114) with the chosen file as the
answer to its file question, so everything after the choice is the original's:
the loader uses its 47 original frame crops and keeps the Case's current size and
centre, and the Case saves the chosen path with the game options when the game
closes (File > Exit; a refresh before Close does not save it). At the next start
the Case loads that path; if the file is no longer there it uses its default skin,
as the original does.

A skin is an uncompressed 800 × 600, 24-bit Windows BMP in the original skin
layout. Local Files accepts exactly the files the Case's loader accepts (rows
stored top-down or bottom-up, anything after the pixels ignored, at most 16 MB as
the former picker allowed) and also an 800 × 600 PNG, which it converts. A file the
loader would refuse never reaches the Case: the window refuses it with a sentence.

**The row itself remains in one case.** Where Local Files cannot be opened (a
deployment hides or disables `menu.file.local_files` or `command.61403`), the File
menu keeps Select Skinz... with the page's file picker, since there would otherwise
be no way to choose a skin: Cancel or a bitmap the Case refuses leaves the current
skin intact, a refused bitmap shows the original's warning, a chosen picture is kept
in this browser's uploaded-file storage (`C:\Uploads`), and the picker lists the
skins of enabled mods above its file input. A deployment's own restriction of
Select Skinz (`menu.file.select_skinz`, `command.20114`) applies to both ways: hidden,
the Skinz folder has no skin choice; disabled, the choice is shown and refused.
Both browser runtimes pass the [skin checks](../testing/interface-controls.md#select-skinz).

## How the popup menus look

The Go To popup and the Pick A Pet popups (the Case's pet list and the
Adoption Center's breed list) are drawn with the original owner-draw layout
from Petz 5.exe (WinMenu `406b00`, `406db0`, `407540`), in the same Windows
2000 "Windows Classic" colours as the dialogs:

- **Go To**: a 3-pixel raised menu frame. Rows are 29 pixels tall, with the
  area icon at (3,2) and the text at x=33 in Tahoma 8 pt. Separators are
  9-pixel etched lines. The highlighted row has a dark blue band from x=30 and
  a raised white and blue box around its icon. A disabled row (the current
  scene, Desktop) is embossed grey; highlighted, it is dithered. Custom
  Scenes opens its submenu beside the row, with the Windows submenu arrow.
- **Pick A Pet**: a 4-pixel thick frame. Rows are 19 pixels tall, each with
  its 13-pixel species icon and its text at x=16 in MS Sans Serif 8 pt
  (Microsoft Sans Serif). The highlighted row is dark blue and shows the pet's
  or breed's picture under its text. The menu grows to fit the picture and
  moves to stay on screen, as the original "dynaSize" menu does. A pet
  already in the scene is disabled; its grey text sits at the top of the row,
  an original quirk. The Case marks each pet's sex with a pink or blue box and
  a runaway pet with the red stamp. The Adoption Center's list starts with the
  port's [Random row](../pets/adoption.md#adoption-breed-list), which the
  original list does not have (`406b00` and `406db0` would give its command,
  `0xef01`, neither a size nor a drawing): a plain 18-pixel text row with
  neither icon nor picture.
- Menus scale with the game area and stay sharp: icons and pictures use
  nearest-neighbour scaling; text and frames are drawn by the browser. The
  frame, separators and submenu arrow are drawn by Windows in the original, so
  they follow the documented classic metrics rather than EXE code.
- Not reproduced: hover-to-scroll at the screen edges and the 140 ms flash on
  choosing; antialiased browser text; the paint popup's bare swatch rows.

On small screens, menus containing only ordinary text commands and separators
use 16-pixel text and 44-pixel rows. Long
menus scroll, checked choices remain marked, and desktop sizing restores the
classic 11-pixel text and 18-pixel rows. Go To, whose rows are drawn with
their area icons, keeps that drawing on a small screen and is shown larger as
a whole instead, 44/29 times, so that its rows are 44 pixels high (its
25-pixel icons about 38 pixels and its text about 17); a submenu of it with such rows is
shown the same way, and its "There are no Custom Scenes" line is an ordinary
44-pixel text row. The larger menu lies inside the game frame below the menu
bar's row, its frame included, scrolls under a finger when it is taller and
keeps its place while the page is fitted again; every row can be brought into
view and touched, and a touch on a room's row travels there. The Pick A Pet
windows (pet pictures; rows of 18 and 19 pixels with 11-pixel text) retain
their dimensions. See the
[isolated touch-menu checks](../testing/mobile-layout.md#mobile-native-plain-command-menus) and
[the frame check](../testing/touch-input.md#dialogs-and-panels-inside-the-game-frame-in-phone-mode).
The Paint Can and Coal Bag colour-only chooser also uses 16-pixel text and 44-pixel rows
on small screens, with scrolling to reach all eighteen colours. Each swatch
keeps its ten original palette shades and original command identity; desktop
sizing restores 11-pixel text and 18-pixel rows. See
[paint chooser checks](../testing/mobile-layout.md#mobile-paint-can-colour-chooser) for the
adapter-only verification and physical-device limits.

## Native Case popup transport

The queued popup dispatcher `405b70..405cdb` is now the default application command implementation. It preserves the native menu handle, repeated shell lookups, captured screen-coordinate sums, ordinary/submenu/custom-menu branch gates, and positioning cleanup after presentation. The UI resource owner supplies `CreatePopupMenu` through its existing owned mutable menu graph, so Case-built labels, command IDs, disabled rows and borrowed bitmap identities survive the caller's temporary `MENUITEMINFOA` storage.

`browser-native-popup-platform.js` is an explicit DOM presentation boundary for the original custom WinMenu window, rather than an implementation of its GDI layout or Win32 hooks. Selection removes the popup before the original synchronous `WM_COMMAND` dispatch. Custom-menu cancellation sends `0x861` with `0x84a50000`, and clears the source-backed popup/input flags. Original `407ee0` uses `SendMessageA`, verified against its IAT; this is not a posted command. Nested popup presentation and the ordinary modal `TrackPopupMenu` continuation remain explicit unsupported boundaries.

Fifteen focused menu/command tests pass, including copied command-buffer ownership, disabled selection, cancellation, native coordinates and failure prefixes. Full original dispatcher/custom-menu bodies and the relevant imports are pinned, and both new browser modules pass static HTTP routing checks. The main-page persistence regression now passes public Import pet, actual Case pointer input, completed native admission, Save pets, and a second page load without reimport. Exact bounded evidence and remaining limits are recorded in the exit-door/public-persistence section below; this does not establish unrestricted scene persistence or shutdown cleanup.

Special breed icons and labels. `PetzIcons::GetIcon` (`4d70a0`) and
`PetzText::GetText` (`4d7170`) use the breed cache `4d6950` for a LoadInfo whose
flags have bit `0x8` or `0x10` set, or bit `0x1` clear. Of the 32 installed
breeds only `Catz\Bunny.cat` and `Dogz\Pig.dog` qualify (flags `0x19` in their
RCDATA 1003). The cache loads the breed module (`479470`), calls
`LoadAnIcon(module, 0x41a)` (`4d6bf0`, `LoadBitmapA`) and
`LoadStringA(module, 0x44c / 0x44d)`, then frees the module. No installed Petz 5 breed module has an RT_BITMAP resource or RT_STRING block
69; Petz 4's Pig and Bunny had both (bitmap 1050, string 1100). The port
restores those rows (deviation, always on), so a pig or bunny row shows the
restored icon and the cache holds "Newborn Infant Piglet Adult" /
"Newborn Infant Baby-Bunny Adult". Without the restored rows the original
fallback applies: NULL (code 5, line `0xf0`, caught inside `4d6bf0`),
zero-length strings, the species default icon (`66a968`) and text. The browser's `LoadBitmapA` now
answers any other module from that module's own resources (the world's resource
routing, as `LoadStringA` already did), so a Bunny cat or Pig dog in the roster
gets the original fallback icon in the Case popup, the profile dialog's Pick a
Pet popup (`412e50`) and the profile's species text (`413f70`). The Adoption
Center's Pick a Pet list (`4dddc0`) never reaches the cache for them, because
the sorted breed list puts flag-`0x8` breeds last and the menu leaves them out.
Tests: `tests/petz/browser-shell-bitmap-modules.test.mjs` (fails before the fix with
the shell-media owner error), `tests/petz/test_special_breed_case_icon_resources.py`
(byte evidence from the 32 installed breed modules) and
`tests/petz/check_browser_native_special_breed_case_icon.py` (both runtimes: imports a
Petz 4 Bunny cat and a Petz 4 Pig dog with the Petz 3 importer (uploaded in the Petz folder of File > File Manager),
opens the Case popup with the pointer and checks both rows, their species
default icons and that the game keeps running).
Evidence limits: the original's behavior with these two pets is read from its
code and the breed module resource directories; it was not watched in the
original game.

## Popup keyboard

The browser popups now take the keyboard the way the original does.

**TrackPopupMenu (Go To, the profile's Family Tree, the Editor's outline popups).**
These follow the Windows menu loop:

- Every key goes to the menu and none reaches a game window. A key the menu does
  not use keeps only a browser action: a Ctrl or Meta shortcut, or a function key.
- When the menu opens, no row is highlighted.
- Keys act on the current menu, which is the innermost open submenu.
- Up and Down move the highlight and wrap. They skip separators. A grayed row
  (or one disabled by deployment) can be highlighted but not chosen.
- Home and End go to the first and last row.
- Right, Enter or Space on a submenu row sends `WM_INITMENUPOPUP` and opens the
  submenu with its first row highlighted.
- Left and Escape close an open submenu. In the top menu, Escape, Alt or F10 ends
  the menu.
- Enter or Space ends the menu with the highlighted row's command, posted as
  `WM_COMMAND`. With a grayed row or no row highlighted, the menu ends with no
  command. The closing `WM_MENUSELECT` and `WM_EXITMENULOOP` are as before.
- Each highlight change, from the keys or the pointer, sends `WM_MENUSELECT`
  (for the
  [Editor sliders](../world/playscene-editor.md#editor-objects-starting-with-above-horizon-areas)).
- A character chooses the row whose access key (`&`) it is. When several rows
  share that key, it highlights the next one after the current row, wrapping, and
  chooses nothing.
- An unmatched character would go to the owner as `WM_MENUCHAR`. No procedure in
  `Petz 5.exe` has a 0x120 case (searched in the decompiled cache), so
  DefWindowProc's 0 (`MNC_IGNORE`) applies. That is a beep, which the browser does
  not sound, and the menu stays open.
- No popup this port presents has an `&` in its rows (resource menus 122 and
  200..220, strings 0x1b5c/0x1b5d). In practice a letter does nothing.

**The `407cc0` custom popup (Pick A Pet, Paint).** This follows the original's
own window procedure, not the menu rules:

- 407cc0 installs a `WH_KEYBOARD` hook, `4066a0`. It is the inlined body of
  `WinMenu::DoMenuKeyboardHookProc` `408bb0`. The hook passes key releases on and
  takes every key press. VK_RETURN goes to the menu window as `WM_CHAR` 0xd and
  any other key as `WM_KEYDOWN`.
- `WinMenu::DoMenuWndProc` `408510` sets the selection `+40` to -1 at `WM_CREATE`.
- VK_ESCAPE and VK_MENU (Alt) set `+40` to -1 and call EndMenu `407ee0`, which
  sends the cancellation (0x861, 0x84a50000).
- VK_DOWN and VK_UP step `+40` over every row and wrap. Past the last row is the
  first; before the first is `count-1`, so Up with nothing selected selects the
  last row.
- `WM_CHAR` 0xd beeps (`MessageBeep(-1)`, not sounded) when the selected row is
  grayed, and the menu stays open. Otherwise it ends the menu with that row's
  `WM_COMMAND`, or with the cancellation when nothing is selected.
- Every other key, including Home, End, Space, letters and F10, goes to
  DefWindowProcA and does nothing.
- The Pick A Pet builders (`412e50`, `4dddc0`, `4e3420`) insert string rows only,
  so the original's Enter on a separator (a `WM_COMMAND` with the separator's id)
  never arises.

**Shared behaviour.**

- A keyboard highlight stays until the pointer really moves (`pointermove` with
  non-zero movement), as `408510` skips the first mouse message after a key (flag
  `65886c`). A pointer resting on another row, or a row moving under it when the
  Pick A Pet row grows by its picture, does not take the highlight.
- The pointer and the keys share one highlight, so Enter chooses a hovered row.
- The list scrolls so the highlighted row is visible (`408510` moves its first
  and last visible rows, `+28`/`+2c`).
- The panel takes the page focus (`tabIndex` -1) rather than its first enabled
  row. Windows leaves the focus with the owner and routes keys to the menu.
  Before this change, focus went to the first enabled row, so Enter chose it at
  once. With every row grayed ("No Family History"), focus stayed on the profile
  and keys reached it.

**Not done.**

- `WM_UNINITMENUPOPUP` is not sent when a submenu closes.
- The first-letter match for rows without `&` is not implemented. Windows' rule
  for that case is not documented (see the verification limits).
- Key releases are not delivered to the game while a custom popup is up. The
  original's hook lets them through to the focused window.

Verification limits: `408510`, `4066a0`/`408bb0` and the hook installation in
`407cc0` are pinned to the original bytes (`tests/petz/test_browser_native_popup_keys.py`).
The Windows menu-loop rules come from Microsoft's documentation:
[About Menus, Keyboard Access to Menus](https://learn.microsoft.com/en-us/windows/win32/menurc/about-menus#keyboard-access-to-menus)
and [WM_MENUCHAR](https://learn.microsoft.com/en-us/windows/win32/menurc/wm-menuchar).
Two rules come from other sources:

- Cycling through shared access keys (highlight, do not choose) comes from a
  secondhand description of Windows in
  [JDK-4515762](https://bugs.openjdk.org/browse/JDK-4515762). It is not Microsoft
  documentation.
- Enter on a grayed row, or with no highlight, ending the menu without a command;
  Home and End; and F10 ending the menu all follow Wine's and ReactOS's `menu.c`.
  They were not observed on Windows.

None of these were checked against a real Windows session.

## Application menu preparation

`WM_INITMENUPOPUP` uses the recovered `4045c0..4046ac` body to read the current
Area's menu permission and update the original menu item states. It retains
the captured `EnableMenuItem` function, reloads the live popup handle and Shell
mode at the original call sites, and preserves unrelated menu flags. Three
focused preparation tests, two original-resource menu tests and complete
EXE/ENV slot evidence cover this behavior. Unmatched popups continue through
the platform default window procedure. Full File-to-Exit execution remains a
separate browser validation path.

The public 500-update continuation additionally exercises Mouse gaze commands. Canonical Mouse `+c4/+c8` now dispatch to the existing complete ScriptSprite head/eye methods (`480cb0`/`480ba0`). Pet `+c8` uses the same eye method through `frameUpdatePointC8`, which PopScript calls for a held target while `+3034` is set. Native stack playback also routes primary `doneTalking` verbs `0x0d`/`0x0e` (`482e25`/`482dfc`) to the recovered dialog coordination: `0x0e` consumes one operand, then both select sprite 3 through Pet `+118`, clear `+1d8`, and call the peer's `+a0` (`StopWaitingForOtherPet`, `47ee80`); a constructed-Mouse regression verifies real Fudger mutations and rejects unknown owner tables. Three shared-heap gaze tests and original Mouse slot checks pass. Unknown virtual diagnostics include the captured table, slot and actor ID. This is a narrow inherited-method composition, with no substituted gaze target or pose. The public 1,000-update persistence extension is under validation; the completed public 100/500 logs and generated PET artifacts remain separate.

## Page menus while the game holds the mouse capture

PetzApp::DoWndProc (`403590`, `native-application-messages.js`) takes the mouse
capture on a button press and gives it back on a release only when the other
button's flag is clear: WM_LBUTTONUP releases it only if `+2d` is 0, and
WM_RBUTTONUP only if `+2c` is 0. A popup opened by a right-click (the Paint
Can's colours, a picture frame) eats WM_RBUTTONUP, so `+2d` stays set (see
[file storage](file-storage.md)). The next left drag in the game, such as
taking the Brush out of the Can, then ends with the game window still holding
the capture.
A mouse press that begins outside the game's
windows, with no other button down, belongs to the page, as a fresh click in
another window does on Windows. It is not given to the window that holds the
capture, and a native SetCapture while it is down does not take its pointer
(`browser-application-client-input.js`). The game's flags and capture are
unchanged, and a press in the game still goes to the game. See
[Save Petz after a right-click popup](../testing/mobile-layout.md#save-petz-after-a-right-click-popup).

## Bugs

- [Empty Nursery pet list blocked input](bugs/port/empty-pet-menu-blocked-input.md) (port)

- [Popups clipped by the visible room](bugs/port/popups-clipped-by-visible-room.md) (port): Colour and Go To menus fitted the full workspace instead of the visible window.

- [A missing selected supply-case skin blocked startup](bugs/port/missing-selected-skin-blocks-startup.md) (port): A saved skin path could bypass the default-skin fallback after its file disappeared.
- [Colour swatches shifted between rows](bugs/port/color-swatches-shifted-between-rows.md) (port): Two-digit colour labels moved their swatches out of alignment.
- [Go To menus and More Scenes lists leak icon bitmaps](bugs/original/go-to-menus-leak-icon-bitmaps.md) (original game): The Go To menus and the More Scenes list lose their scene icon bitmaps in four paths.
- [Go To put the home scenes above their separator](bugs/port/go-to-put-the-home-scenes-above-their-separator.md) (port): The scene rows were inserted at fixed places instead of after the first separator.
- [Every toy word made a pet fetch a shell (Petz 4 voice commands)](bugs/original/every-toy-word-fetches-a-shell.md) (original game): Petz 4 answers every toy word with a search for a shell.
- [One loud sound made Petz 4 pets react to "a sound" forever](bugs/original/one-loud-sound-is-heard-forever.md) (original game): After one unrecognized sound, Petz 4 pets react to "a sound" on every update.
- [The Moonshine engine fetch rejected its own notices file](bugs/port/moonshine-engine-fetch-rejected-its-notices.md) (port): The pinned hash of the tracked notices did not follow a change of their text.
- [A right-click menu leaves the right button "down"](bugs/original/right-click-menu-leaves-the-button-down.md) (original game): The right button stays recorded as held after a right-click menu.
- [A Bunny cat or Pig dog stopped the game where its icon is shown](bugs/port/bunny-cat-or-pig-dog-icon-stopped-the-game.md) (port): LoadBitmapA served only the executable's bitmaps.
- [Page menu clicks were lost while the game held the mouse capture](bugs/port/page-menu-clicks-lost-while-the-game-held-the-capture.md) (port): Clicks on the page's menus went to the window holding the capture.
- [Growing up part of a litter stopped the game at the Growing Up message](bugs/port/growing-up-part-of-a-litter-stopped-the-game.md) (port): Grow up grew one dependent at a time, and a litter restored with its first kitten still young left the dialog's first portrait at index -1.
- [The port's Case buttons were drawn over toys and pets in front of the Case](bugs/port/case-buttons-drawn-over-toys-and-pets.md) (port): The magnifier and the gear were page elements over the whole game picture.
