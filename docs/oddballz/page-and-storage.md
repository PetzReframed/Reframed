# Oddballz: the page and what it stores

[Documentation](../README.md) | [Oddballz](README.md)

The game chooser, the Oddballz page with its dialogs and Welcome page, Local Files, backup and restore, what is kept between visits and browser support.

## Phone room views

The phone toolbar offers **Scale to Screen**, **Native Room**, and zoom levels
from 100% to 400%, using the same controls and preference code as Petz in
[`browser-phone-view.js`](../../web/shared/browser-phone-view.js).
The choice is saved in Oddballz's own preferences.

Scale to Screen fits a complete 640 by 480 playpen, leaving space above the Shelf
for returning a held creature to the funnel.
Native Room adapts the playpen boundaries to the available area, retaining the
original minimum size on smaller screens. Rotation updates that layout.
Zoom changes the displayed canvas size without resizing the simulation or
allocating a larger game framebuffer.

When zoomed in, **Move View** allows touch scrolling across the playpen.
Turn it off to interact again. Oddballz retains its ordinary two-finger lift
gesture. Changing the view releases held gameplay input before moving the
canvas. The toolbar sits below the stage and is hidden on desktop layouts.

Focused component checks cover modes, zoom, saved preferences, rotation,
input cancellation and projection through a scrolled canvas in
[`oddballz-phone-view.test.mjs`](../../tests/oddballz/oddballz-phone-view.test.mjs)
and [`oddballz-page-input.test.mjs`](../../tests/oddballz/oddballz-page-input.test.mjs).
Hosted browser checks also cover fitted-view geometry, touch lifting and funnel
return, saved-profile reload, and menu bounds. Physical-phone acceptance and
browser coverage of switching modes and zoom levels remain pending.

## Desktop egg profiles

The desktop playpen reads and writes `Profiles/Oddballz.json` in its resource folder. It uses the same format as `Oddballz/Game/saved.json` inside a backup. One checkpoint can update several eggs, their learned behaviors, coats and the shared tray together. The desktop app replaces the file in a single write and checks its revision so a concurrent external edit is preserved. Close the game before making edits for the next visit.

A missing profile file starts a fresh playpen. Back Up, Restore and Reset use this same live file. The Egg Profiles panel also imports and exports an individual egg’s original INI fields. Learned behaviors, paint and shared toy settings are carried by the JSON file.

In the installed game, File > Exit, Shelf Quit and the window's close button wait for the final egg and toy writes. If a write fails, the playpen stays open and displays the error. Closing again retries the checkpoint.

## The chooser and the Oddballz page

With [`PETZ_GAME_CHOOSER`](../setup/deployment-settings.md#game-chooser) on (the default) the site
serves the pages below. Petz 5 is at `/petz/` in either setting.

| Address | Page |
| --- | --- |
| `/games/` | The [chooser](../interface/page-and-windows.md#the-game-chooser), with tiles that lead to `/petz/` and `/oddballz/` |
| `/oddballz/` | The Oddballz page |
| `/api/oddballz/bundle/...` | [The bundle](formats-and-bundle.md#the-bundle) the Oddballz page loads |
| `/oddballz/content/changelog.json` | Oddballz's own changelog, combined from its dated files, for [its Welcome page](#the-welcome-page) |
| `/oddballz/content/help/contents.json`, `/oddballz/content/help/<name>.md` | The pages of [Oddballz's own book of its Help](#help), read each time the Help opens |

Petz 5 links to the chooser in one place, the Games button its Welcome page has while the setting is on
([Intro pages](../petz/interface/intro-pages.md)).

**How the page's code loads.** On the development server the page loads its modules from source, one
request each (`/oddballz/app.js` and what it imports). In the production image the page is `oddballz.html` of
Petz 5's compiled release: its script is `/releases/<id>/oddballz-app.js` and its sheet
`/releases/<id>/oddballz-style.css`, immutable and with brotli/gzip sidecars, built and served by the same release
system ([Loading and refresh caching](../setup/docker.md#loading-and-refresh-caching)). Nothing in the game changed for this; the only build
rewrite is the address of the hidden-page ticker worker. Not run or measured yet: see the limits in that section.

**The Oddballz page** (`web/oddballz/index.html`) is the game page Petz 5 has, made by the same code (with
no title area, and the same loading). Its title and icons and the server's headers (the
same Content-Security-Policy and cross-origin isolation as Petz 5's page) are its own; the rest is shared:

| Part | Code (both games) | Oddballz's own |
| --- | --- | --- |
| The cream page, the column, the game view and the 1024 by 768 game area shown from row 26 down | `createBrowserGameFrame` in `web/shared/browser-game-page.js` (moved out of `web/petz/native-application-page.js`, which now calls it) | the frame's fill mode (`fill:true`: Oddballz always uses the full size its browser window has): no column, width limit or margins, the page is the browser window (100dvh) and the game area fills it, still starting 26 rows above the game view. `#oddballz-window` (menu bar, then the playpen's box) is put in it from row 26 down: the bar is the window's top edge at full width and the stage is everything below it |
| The start button: the game's icon on a raised key over the middle of the game area | the same function and its sheet (`.run-button.run-icon`, moved from `web/petz/style.css`; the picture is `--run-icon`, Petz 5's by default) | the icon `/oddballz/icons/icon-192.png` |
| The loading line with its turning ring, in the button's place | the same function | the text: "Loading game engine and files…", then "Loading game files… N of M · X MB" from the bundle loader's `onProgress` |
| Notices over the game | `createBrowserGameStatus`, same module | saved-data failures and an unavailable saved background, 12 seconds each |
| The fit to a window narrower than 1056 pixels | `web/shared/browser-mobile-layout.js` (moved from `web/petz/`) | not used: in fill mode the playpen follows the window's size itself, on a phone too (the stage is the screen below the bar) |
| The failure window (the crash popup) | `web/shared/browser-crash-dialog.js` (moved from `web/petz/`), made with its report by `web/shared/browser-recovered-error-report.js` | the page's sentence with the reason, and Oddballz's report with Copy, Download and Send ([Reports and Online Options](#reports-and-online-options)) |
| The calm window for an error the page recovers from (port addition) | the same module's calm form and `web/shared/browser-recovered-errors.js` ([the page and its windows](../interface/page-and-windows.md)) | opened by an uncaught error or unhandled rejection outside the playpen's own updates, which go on; Petz 5's sentence that the game went on, with Oddballz's report and the same Copy, Download and Send; its X closes it |
| The menu bar on the game's top edge | `web/shared/browser-application-menu-platform.js` | its content (below) |

**States** (`mountOddballzPage` in `web/oddballz/app.js`). Mounted: the game window with its bar (File alone, with
Exit) and the start button; nothing of the bundle is fetched. Pressed: the press also makes and wakes the sound
output (`createOddballzPlaypenWaveOutput(...).activate`), the loading line shows the files as they come, and
`mountOddballzPlaypen` makes the playpen; the line goes when the playpen is up. A start or a running playpen that
fails opens the failure window with the reason (the note in the game window stays as it was); a server without the
Oddballz art says so in the game window and opens no failure window. Before this change the page loaded the
bundle at once with nothing on screen to show it: on a first visit the game window stayed empty until the playpen
appeared.

**No title area.** The header strip (the Games link, the icon, the name, "Saved data: ready.") is gone, with its
fixed-height rule. What it carried: the way back is the Shelf's Quit button, which presses the never-shown
`#oddballz-back` link, and the browser's own Back. File > Exit (the original's command 109) is the installed game's
alone, last in the File menu after a separator: a browser page is closed by its tab; the readiness of the saved data is a mark that
nothing shows, `#oddballz-window[data-storage="ready"]` (a failure leaves its catalogue key in
`data-storage-notice` and is said over the game), which the browser checks wait for; `#oddballz-bundle-status` and
`#oddballz-background-status` are kept among the never-shown commands for the checks that read them. The catalogue
keys `oddballz.storageReady`, `oddballz.error` and `oddballz.photosTitle` are gone; `oddballz.progress.load` is new.
`web/oddballz/content/status.json` is still read, for the milestone number of the storage version record only; a
status file that cannot be read is logged and shown nowhere.

**The stage's box changes only when the player resizes the browser window.** The Shelf is placed once, at creation,
40 pixels above the stage's bottom (`1150:07a1`), and a later change of the box is a window resize for the creatures
(`resizeOddballzWorld`, `windowResized`), as resizing the original's window is. The game window has its size from the
moment the page is mounted (the browser window, with the bar bound at mount; the start button and the loading line
lie over it and take no room), and the world is made only after the start button is pressed, so nothing that arrives
later changes the box. The stage is the whole CSS pixels of the box's rectangle (`oddballzStageLayout`: one stage pixel
per CSS pixel, at least 375 by 300, kept sharp), and a `ResizeObserver` on the box resizes the playpen when the
browser window changes, as before the page was rebuilt. Petz 5's fixed
1024 by 720 window, scaled in a narrow window, was tried and the full window restored.
Not yet looked at in a browser when written: no test, build, server or browser was run for this change.

**Not shared, and why.** Petz 5's start does more than the page frame: the browser capability probe and the
interrupted-start record (`browser-capabilities.js`), the "Start game" second press when the browser refuses sound
(`browser-audio-unlock.js`), the idle File menu with Backup and Restore, the touch bar and the magnified view. These
belong to the Petz runtime and its stores and stayed in `web/petz/`. The crash report upload once did too; it is now
both games' ([Reports and Online Options](#reports-and-online-options)). Oddballz's sound
output asks again at the next press if the start press was refused.

**The menu bar** (the same top menu as Petz Reframed). The page's menu bar is
Petz Reframed's own, not a likeness of it: `bindOddballzMenubar` in `web/oddballz/app.js` hands
`createBrowserApplicationMenuPlatform().attachMenu(..., {main: true})` of
`web/shared/browser-application-menu-platform.js` a menu resource, as that game's main window does, and that code
makes the grey 22-pixel bar, the headings File, Options, Web and Help, the drop-down menus, their dismissal (a press
or the focus outside, the browser window losing the focus, Escape) and, at the bar's right end in Petz 5's order and
look, the FPS / TPS readout, the download icon and the Full screen icon ([Menus](../petz/interface/menus.md#menus)). The bar is the top edge of the playpen (`#oddballz-window` holds the bar and
the stage), as wide as it. Earlier the menus were `<details>` elements of the page's own inside a header strip, styled
with three helpers of `browser-menubar.js`, with popups, placement and keys of their own, and in the dark system
colours of the page.

- **Content.** `ODDBALLZ_MENU` in `app.js`: the rows of the original's MENU 1000
  (`resources/oddballz/program/menus/1000.json`) that the port has, with their captions, order and separators.
  File: Exit (109). Options: General Options... (111), Toy Options... (112), a separator, Cleanup (106),
  Restore Original Colors with Everything (117), a separator, Oddballz (113), Grubz (114), Liqui-Food (115) and
  Locopop (116). Help: Help... (108), a separator, How To Order... (100), Startup Screens... (101), a separator,
  Get Oddballz Info... (102), About... (107). The port's File additions stand before Exit under numbers of the
  port's own: Local Files (61601), Picture Gallery (61600), in Petz 5's order. Options has Online Options... (61611)
  after Toy Options..., and Help has Report a Bug... (61612) after Help..., where Petz 5 has them
  ([Reports and Online Options](#reports-and-online-options)). The original's screen saver
  and Starter Kit rows (110, 104, 103) are out of scope and absent. Headings and original rows show the original
  English captions; the additions show their catalogue text. Web, before Help, is a port addition (MENU 1000 has
  none): Petz 5's Web menu, whose rows are that code's own list (`BROWSER_WEB_LINKS`: Petz 5's commands 20044, 20047
  and 20048, shown as the port's links Reframed, GitHub and Discord), with the letters R, G and D.
- **Commands.** Each row's command is a button in `#oddballz-commands`, a part of the page that is never shown
  (the buttons the old menus held, with the same ids). A row is in its menu while its button is shown (its
  binder decides, as before), greyed while the button is disabled (a deployment's `menu.help.how_to_order` or
  `menu.help.startup_screens`, or the keys of Online Options... and Report a Bug...), and choosing it clicks the button. A heading is on the bar while its menu has a
  row. A dialog opened from a menu gives the focus back to that menu's heading. The Web menu's rows have no button:
  they are always there, and the shared code opens a link itself, as on Petz 5's bar: in a new tab, or in the installed
  game by going to its address, which the host hands to the system browser (`desktop/src/main.rs` does so for both
  games' windows, and the page asks `__REFRAMED_DESKTOP__`, which every installed game's window has). The bar itself is
  given no deployment restrictions: Petz 5's menu keys (`menu.file`, `menu.options`, `menu.web`, ...) do not hide
  Oddballz's menus.
- **Same as Petz 5, and not.** A submenu (Restore Original Colors) opens in place of its row, as Import From
  does there. The Options menu keeps the original's order and separator (`attachMenu`'s `originalOrder`, added
  for this; Petz 5 regroups its own Options rows). The bar ends as Petz 5's does, but without the save icon:
  Oddballz writes its eggs and toys itself (an egg put in or taken out, Quit, Exit, the page hidden or closed). Its
  File menu ends with Backup... and Restore... after a separator, as Petz 5's does
  ([File → Backup and Restore](#file--backup-and-restore)). Oddballz keeps its Windows menu keys on top of the shared bar (Petz 5's bar has none):
  Alt with F, O, W or H opens a menu, the up and down arrows move along its rows, left and right open the
  neighbouring menu, and a row's underlined letter chooses it. A press on the playpen that dismisses an open
  menu does nothing in the playpen.
- **The download icon.** Petz 5's ([Download and save icons](../petz/interface/menus.md#download-and-save-icons)),
  made by the shared code from its `backUpNow` option (`{label, press}`, given instead of Petz 5's `playerFiles`: the
  bar has the download icon alone and the File menu gets none of Petz 5's File rows). Its tooltip and accessible name
  are "Download a backup of your Oddballz" (`oddballz.backup.now`). One press makes File > Back Up...'s backup
  (`backUpNow` in `web/oddballz/backup-page.js`: the same code, ZIP, file name and notices) and starts its download
  while the press's user activation lasts; once that has run out, Back Up...'s window opens with the made file behind
  its Download button, as Petz 5's icon does. While the backup is made the icon is busy and greyed (the hourglass,
  "Backing up…"), further presses make nothing, and a keyboard user's focus comes back to it. With nothing saved it
  says Back Up...'s sentence and downloads nothing. It is on the bar wherever the page has File > Back Up...
  (`oddballzBackupOf`: the page binds the backup before the bar), from the page's first picture, as Back Up... is.
  Petz 5's icons are there only while its game runs because its bar is the running game's.
- **The FPS / TPS readout.** While General Options' Show FPS / TPS overlay is ticked ([General
  Options](#general-options)) and the playpen runs, Petz 5's readout (`web/shared/browser-rate-overlay.js`, moved
  from `web/petz/` unchanged) stands on the bar after Help and before the download icon: "FPS 18  TPS 18", FPS the
  pictures the playpen put on its canvas in the last second, TPS its updates in the last second (about 18 at the
  original speed, twice and three times that at 2x and 3x). Oddballz draws with a 2D canvas alone, so the readout has
  no GPU note. It shows and goes at once as the box changes, and goes when the playpen stops
  (`bindOddballzRateOverlay` in `app.js`).
- **Look.** The bar's look is the shared code's inline style and the icon sheet of
  `web/shared/browser-back-up-now.js`. `web/oddballz/style.css` has nothing of it: the pointer, disabled look and
  focus outline of the bar's buttons, and the 44-pixel rows a menu has in a window narrower than 1056 pixels, are
  rules of the game page's sheet (`web/shared/browser-game-page.js`), which both games' pages adopt. Until this
  change the 44-pixel rows were Petz 5's page's alone and Oddballz's style sheet repeated the button rules, so the
  two drop-downs differed in a narrow window (taller rows on Petz 5's). Not compared in a browser when written.
- **Wording.** A row both games have is worded as Petz 5's is, and a row that opens a dialog ends in
  three full stops: Saved Photos is Picture Gallery... (the catalogue's `picturePicker.gallery`; its control key is
  `menu.file.picture_gallery`, as Petz 5's), Local Files... is Petz 5's row with its text (`menu.file.localFiles`), and
  Cleanup Playpen is Cleanup (`menu.options.cleanup`; the dialog keeps its original title). The other rows keep
  the original's captions.
- **Narrow windows.** The bar keeps its text size and is as wide as the window; the playpen below it follows the
  window (the page's fit of Petz 5's fixed window is not used). The 44-pixel menu rows of a window narrower than
  1056 pixels are the shared frame's. The readout, the download icon and the Full screen icon stay on the bar (Oddballz
  has no touch bar to take them, as Petz 5's phone mode does).
- **Shown or hidden.** The Shelf's gear shows or hides the bar with Petz 5's switch, and the browser keeps the choice
  for the next start ([The Shelf's gear](#the-shelfs-gear)).

**Sound Options** (the same as Petz 5's, with the sliders that apply here). Options > Sound Options... (command 61603, the port's own number; its letter is S) follows General Options, where Petz 5 has it, and opens Petz 5's panel, by the same code:

| Part | Code (both games) | Oddballz's own |
| --- | --- | --- |
| The panel window, its sliders with the trackbar wheel, Mute, Mute when the game is in the background, OK, Cancel, Help and the title-bar X | `web/shared/browser-options-panels.js` (the panel core and the Sound panel, moved out of `web/petz/browser-options-panels.js`, which now gives it Petz 5's categories and its Keybind, Hosts, Cheat and Debug panels as builders) and `web/shared/browser-trackbar-wheel.js` (moved; `web/petz/browser-trackbar-wheel.js` exports it) | `bindOddballzSoundOptions` in `app.js`: the panel in the game area, the categories below |
| The levels: a master gain with Mute and one gain for each category under it, kept as JSON | `createBrowserSoundOutput` in `web/shared/browser-sound-output.js` (moved out of `web/petz/browser-sound-options.js`, which calls it with Petz 5's six categories and key) | three categories, key `oddballz.sound-output` (through `oddballzPreferenceStorage` in `storage.js`) |
| Mute when the game is in the background | `createBrowserBackgroundMute`, same module | key `oddballz.petz-port.background-mute` |
| A game's own check box after those | the Sound panel's `checks` (Petz 5 gives none) | Mute Oddballz in their eggs, key `oddballz.sound-no-creature-mute` (`createOddballzNoCreatureMute` in `app.js`; its gain is Oddballz's own, in `shelf-sound.js`) |

The sliders are Master volume and the three kinds of sound the playpen has, under Petz 5's category keys: **Oddballz volume** (`pets`), **Toys and effects volume** (`effects`) and **Music volume** (`music`). Petz 5's Ambience, Interface and Mini-games have no Oddballz sounds and are not shown. The kind of a sound is the place of its file, read when the HMI loader takes it (`shelf-sound.js`, `loadSample`): an egg's own sound table has the root `.`, so a path under it is the Oddball's (its voice and the sounds it makes, the shared growth, eating and bump recordings its table names among them); the Pop Box plays from the songs folder (stock tunes and added songs); every other file is the shelf's, a toy's or the food's (Grubz and eyes included). Each mixed sample is connected to its kind's gain instead of the context's destination (`createOddballzMixerDevice`'s `destinationFor`); the single Wave slot, the fallback of a machine without mixing, has the master alone. What the program admits, queues, mixes and stops is unchanged: the gains come after the devices. The context is made at the start button's press; before that, and on a page whose context was refused, the panel still reads and keeps the levels. A browser that denies storage applies them for the visit. A page without Web Audio has no Sound Options row.

**Play Sound Effects is no longer a choice.** The original's General Options box (dialog 613 control 10064, in the group Sound Effects) is the Shell word +432, which the sound admission reads before it starts any sound (`sound-admission.js`, `1018:1580`), kept as profile row 0x2b. It was moved into Sound Options for an hour, where it stood beside the levels and Mute and said the same thing a third way. It is now in neither dialog: the word is always set in the port (the program starts its sounds; how loud they are, and whether they are heard, is Sound Options' levels and Mute), `createOddballzWorld` no longer reads row 0x2b, and the shared panel's hook for a game's own check boxes (`soundChecks`) was removed, since nothing used it any more (a smaller one, `checks`, came back later for Mute Oddballz in their eggs, below). A player who had the box unticked is not left with a silent game and no switch to see: when the playpen starts and finds row 0x2b kept as 0, that choice is turned once into Sound Options' Mute (written through the output's own kept levels, `oddballz.sound-output`, before anything else), the word is set and the row is written back as 1 (`retireOddballzSoundEffectsChoice` in `app.js`). From then on Mute is the player's visible switch; unmuting is kept and nothing mutes again. A browser without kept levels or Web Audio has no output to mute and simply gets the word set. This is a port decision: the original keeps the box.

**Mute Oddballz in their eggs** (it mutes the random Oddballz noises that play while no Oddball is in the room; a first version silenced the whole output). Sound Options has a third check box in Oddballz, after Mute when the game is in the background; Petz 5's panel does not have it. It is off by default and kept as `oddballz.sound-no-creature-mute` (through `oddballzPreferenceStorage`). While it is ticked, a sound of the Oddball kind (the Oddballz slider's: a file of an egg's own sound table, root `.`) is not heard when it starts while the creature is in its egg. Everything else is heard as without the box: the shelf, the toys, the food, the hand, the funnel, the Pop Box's tunes, and every sound of the creature from its hatch until it is back in its egg.

What that silences. With every egg in the crate the original lets the eggs call from the tray: `10e0:0bea` (the Cat's +228; `tickOddballzTrayVoices` in `cat-sound.js`) runs each update while no egg is out. After a tray change it walks the twelve slots once, an egg laughing one time in two (ids 176 or 177, or its new-egg greeting 214 to 219); afterwards, one update in 101, a random slot's egg laughs. Each is played by `10e0:0dd6` (`playOddballzEggVoice`), which puts that egg's own table on the Cat's sound owner, so the file is of the Oddball kind. Those are the random noises. The same rule also covers anything else the creature's table sounds from inside an egg that is out (carried or wobbling); the wobble itself has no sound. "In its egg" is one word of the game, the creature's local state `inEgg` (`oddballzCatInEgg` in `states.js`). A state's leaving handler runs before that word changes, so the sounds of the return itself (the funnel's closing sound) are still heard, and the hatch starts in `exitEgg`, so it is heard.

**With several creatures** the question is asked of the whole playpen: the gain is used only while every creature made is in its egg (`inEgg()` of `createOddballzNoCreatureMute` goes over `world.allUnits`), which is what the box is for: the noises of a playpen with no creature in the room. A first version asked the first creature alone, the world's own Cat. With the box ticked, the first creature back in its egg and others still out, every creature was then silent until the first was out again, while the toys and the shelf went on sounding. Nothing of the game's own sound code was involved: each creature's sound table and the served voice files were as they should be, and only the output's choice of gain was wrong. One creature is asked as before. One thing follows from the rule and is accepted: the take-out voice of a further egg, taken while another creature is out, is heard (it is silenced when it is the first egg out, as with one creature).

Sound Options keeps changes on OK, X and Escape. Only Cancel puts them back ([Leaving an options panel](../interface/README.md)). A change writes only the level that was moved (or Mute), and Cancel puts back only what was changed in Sound Options: a Music volume set in the Pop Box panel meanwhile is kept unless Sound Options changed it too (see Sound Options in [Interface](../interface/README.md)). The egg box is output only (`createOddballzPlaypenWaveOutput` in `shelf-sound.js`, option `eggVoices`; the choice is `createOddballzNoCreatureMute` in `app.js`). The mixer already connects each sample to the gain of its kind; an Oddball sample that starts while the creature is in its egg is connected to one more gain in front of that kind's, which is 0 while the box is ticked and 1 otherwise, so the box works at once on a voice already sounding from the tray, and a voice that started before a hatch does not come back in the middle. No other sample ever passes that gain. The single Wave slot, the fallback of a machine without mixing, has no gains of its own: there the output is told the kind of the file the program read into the slot (`resourcePlatform`), and an Oddball sound that would start in the egg while the box is ticked is not sounded; the slot falls silent, as it does when any new sound takes it, and the program gets the same answer. The game starts, queues and stops every sound as it does without the box, nothing of the game reads it, and the random stream does not move. The panel takes the box through `checks`, a list of a game's own check boxes (`{labelKey, enabled(), set(value)}`) that the shared Sound panel puts after the background mute: set at once, put back by Cancel, kept by the X and Escape, as the background mute is. Petz 5 passes none. `web/shared/browser-sound-output.js` is unchanged.

**General Options without empty boxes.** The dressing (`withoutEmptyGroups` in `web/oddballz/classic-dialogs.js`) leaves out every group box whose controls were all left out, in any dialog: in 613 that is Camera Options (104, after Auto Save Photos) and Sound Effects (102, after Play Sound Effects). What stands below such a group in its columns moves up into its place. System Options (103) is left out as well, since its own box, Display Logo in Fullscreen Mode, is not shown (below). The port's four groups, Name Tags, Backups, Display and Game Speed, stand under the template's last control in the port's template (`oddballzGeneralOptionsTemplate`), so they move up into the room those three leave, under the tips' group: Name Tags at 91, Backups at 121, Display at 151 and Game Speed at 181 ([General Options](#general-options)). The dialog becomes lower by what its lowest shown control came up. In 613 that is the Game Speed group, so the window is 214 units high, with the template's margin under that group kept. The transcribed templates are unchanged. A group whose rows are only hidden by the page (a Starter without Grubz, say) keeps its box: the rows are still the dialog's controls. No other dressed dialog had such a leftover: Photo (614) and Select Tunes (10065) have no group box, and Toy Options' groups (606) hide with their wrappers.

**The Shelf's Fullscreen button works.** The Shelf's third button (`Shlf_Button2A`, four arrows pointing outwards; Popup Help calls it Fullscreen, and Playpen while in that mode: strings 9403 and 9404) is the original's switch between the playpen window and Fullscreen mode. What the original does, read from `ODDBALLZ.WAD` (not observed on a running Windows):

| Step | Routine | What it does |
| --- | --- | --- |
| Press and release | `1150:0e3c` | as every Shelf button: the frame goes up one at the press (the pressed picture), back when the hand leaves, and one more at a release inside, modulo the sequence's four frames (window, pressed, full screen, pressed) |
| Release to frame 2 (retail) | `1150:15c4..166c` | Shell command 9, sound 0x29 on the Shelf's owner, event 7 to the creature, then text tip 0x2349 ("Let Oddballz roam your whole desktop by pressing the Fullscreen button."); the Popup Help hover count (+8259) is cleared |
| Release to frame 0 (retail) | `1150:154e..15be` | command 10, event 8, then sound 0x2a |
| Starter Kit (DS:82e0 clear) | same | a button click (0x7c or 0x25 by one random number) instead of the two sounds, tip 0x2354, and command 9 opens a dialog instead of switching (`11b8:6329`; string 7078 is "You cannot go to Fullscreen mode until you purchase Oddballz.") |
| Every update | `1150:0efb` | a frame above 1 while the Shell's full-screen word (+2b8) is not 1 goes back to 0 |
| Command 9 | `11b0:286e` to `11b0:402e` | the window gives way to a window over the whole screen, +2b8 = 1; DS:48b0 holds the timer's updates meanwhile |
| Command 10 | `11b0:286e` to `11b0:43ca` | back to the window, +2b8 = 0 |

In Fullscreen mode the original has no playpen: the Oddballz roam the desktop, and the logo may stand in a corner (General Options' "Display Logo in Fullscreen Mode"). That mode stays out of scope. In the port the playpen already fills the browser window and follows its size, so the button is the browser's full screen: `bindOddballzFullScreenCommand` in `app.js` answers commands 9 and 10 with `toggleBrowserFullScreen` of `web/shared/browser-application-menu-platform.js`, the function the menu bar's Full screen icon calls, so the two are one switch. The button keeps the original's frames, command, sounds, events and tip (`pointOddballzShelfButtons` in `shelf-contents.js`; `setFullScreen` in `shelf-sound.js`); the retail branches draw no random number. The page's state is kept in a word of the port's own, `shell.fullScreen` (1 while `document.fullscreenElement` is set; a request is believed until the browser has answered, and a refused one puts it back), and the button's picture and the Popup Help text follow it by the original's rule above, whoever changed it: the button, the icon, or Escape. Two additions of the port: a button nobody is pressing takes the full-screen picture when the page went there by the icon, and a button held down when Escape ends full screen is let go. The original's own word +2b8 stays 0, because the game reads it for more than the button (the big metal ball's sound at `1130:253f`, `big-metal-ball.js`, for one; the Popup Help text reads it too, at `1150:48c2`): the playpen in full screen is still a playpen with walls. Entering and leaving is the ordinary resize of the stage's box; the page has nothing like DS:48b0 to hold. Where the browser gives a page no full screen (an iPhone), the bar has no icon and the button stays as it was before: it does not go down. The Starter Kit branch is not ported (its Shelf is not this one).

**Display Logo in Fullscreen Mode is not shown.** The box (dialog 613 control 10053, group System Options) belongs to the original's Fullscreen mode, described above. The page's full screen is the same playpen made larger, so the box has nothing to switch; it was shown disabled, and is now left out with its group box (`withoutEmptyGroups`). A port decision: the alternative, drawing the logo's corner picture over the playpen in the browser's full screen, was not taken.

**Mute when the game is in the background, in Oddballz.** The box has Petz 5's meaning. Unticked (as kept at first), Oddballz keeps playing in the background: the game runs on and starts its sounds, and they are heard. Ticked, the game still runs but its output is silent while the page is hidden or the browser window is not in front, and audible again on return (the shared last gain, `createBrowserBackgroundMute`); the creature has moved on meanwhile. Two things of the port make that true, and both are deliberate deviations from the original:

- **The sound's "in front" word no longer follows the window.** The original starts no sound while another program is in front: Shell +214 is written by `WM_ACTIVATEAPP` (`11b0:3102`) and `1018:1580` refuses a sound while it is clear. The port fed that word from the browser window's focus and the tab's visibility, so an unfocused or hidden Oddballz started nothing new whatever the box said. Now the word is set for as long as the page has a sounding output (`bindShell` in `shelf-sound.js`; the minimised word +216 and every other test of the admission are unchanged). The pointer's own "active" word (`input.js`, fed by `bindOddballzPlaypenPointer`) still follows focus and visibility: a held button, a pending double click and a touch are let go when the focus is lost, the cursor is not changed meanwhile, and a button is taken up again only by a mouse report after the focus is back. That part is unchanged and is the original's.
- **A hidden page still gets its updates.** A browser gives a hidden tab no animation frame and holds its timers back to about one a second, so the playpen stood still there. While the page is hidden its updates now come from a background ticker (`createOddballzBackgroundTicker` in `app.js`): a small worker (`web/oddballz/background-ticker-worker.js`, a route in `server/shared/server.py`) posts one message every 30 ms, which a browser does not hold back, and each message is a turn of the same loop the animation frames drive, on the same clock, with the same limit of two updates a turn and nothing owed carried past one update, so a browser that did hold the turns back brings no burst when the page returns. A hidden update draws its stage as every update does (the game's own drawing moves its random stream) but puts nothing on the canvas; the last one is shown when the page is seen again. A browser without workers, or one that refuses this one, falls back to the page's own interval timer: slower there, but the game moves on. The ticker exists only while the page is hidden and ends with the playpen. In a window that is merely not in front the animation frames keep coming and nothing else stops the updates.

Petz 5 behaves the same from the player's side, by other means: its game runs in a worker on worker timers and skips waiting for the page's presentation while `document.visibilityState` is `hidden` (`afterPresentation` in `web/petz/browser-native-application.js`).

| | box unticked | box ticked |
| --- | --- | --- |
| another tab in front (page hidden) | the game runs; sounds start and are heard | the game runs; silent until the tab is shown again |
| another window in front (page visible, not focused) | the game runs; sounds start and are heard | the game runs; silent until the window has the focus again |

**Saving in a hidden page.** The leave-time checkpoint at `visibilitychange` to hidden is unchanged (a hidden page may be discarded). Because the game now goes on there, every profile write made while the page is hidden is an immediate one as well, and the ticker asks for the checkpoint again every 60 seconds of hidden time (`checkpointHidden`); nothing is written at each update. As in Petz 5, the panel's Cancel puts the box back to what the panel opened with; its close box and Escape keep it. Limits: a native file picker or the browser's own dialogs still take the window's focus (the hand lets go; the game and its sounds go on); a browser may still refuse to start audio in a tab that never had a press. Not run or heard in a browser when written.

Checks (not run when written): `tests/oddballz/oddballz-sound-options.test.mjs` (the shared modules, the routing of each kind, kept levels, the panel on a small document model, the background mute with the real shared stage, the retired Play Sound Effects choice becoming Mute once); `oddballz-frame-buffer.test.mjs` (a hidden page's updates on the ticker at the game's rate, nothing on the canvas, no burst on return); `oddballz-page-input.test.mjs` (the ticker's worker, its fallback and its end; immediate writes and the repeated checkpoint while hidden); `oddballz-sound-owner-stop.test.mjs` (the sound's word set while the pointer is not active). No browser step was added for the background: a headless check cannot really hide a tab or unfocus a window, so that is left to a person's ear; Petz 5's own tests are unchanged (`tests/petz/browser-sound-options.test.mjs`, `browser-options-panels.test.mjs`, the cheat panel tests).

Checks: `tests/oddballz/oddballz-menubar.test.mjs` runs the shared platform on a small document model
(`oddballz-menubar-fixture.mjs`): the headings, the Web menu (its three links on the web and in the installed game,
Alt+W and the links' letters, the host's handler for both games), the download icon with File > Back Up... bound
(its place before Full screen, its name, busy while its backup is made, no save icon) and the readout (its place
after Help and before the icons, the box on and off, the rates, gone with the playpen).
`tests/oddballz/oddballz-backup-page.test.mjs` checks the press itself (the download, Back Up...'s window when the
activation has run out, a failure), and `tests/petz/browser-application-menu-platform.test.mjs` the shared
platform's `backUpNow`. Not run when written, and nothing was looked at in a browser: the bar's look
on the Oddballz page, its place and the phone behaviour await a browser check and a person's eye. Nothing checks in
a node test that the playpen counts its pictures and updates for the readout (`mountOddballzPlaypen`), and no
installed game was run to see a Web link open in the system browser.

`content/status.json` is `{"format": "oddballz-status-v1", "milestone": 5, "milestones": 12, "name": "It
animates"}` (now milestone 6, "Hatching and hands"); whoever finishes a milestone changes the number and the name
there. The page displays none of it: only the number is used, in the storage version record. The playpen's canvas is labelled
"The Oddballz playpen: Walret passing the time on the playpen floor beside the shelf with its egg crate"
(`oddballz.playpenCreature`, the creature's name from the bundle; without a creature the label of milestone 3,
`oddballz.playpen`). Its `data-updates` and `data-frame` say how many updates the creature has had and the frame it
shows.

**Saved data.** Everything Oddballz keeps in a browser has a name that starts with `oddballz.`, given by
`web/oddballz/storage.js`: the database `oddballz.game.v1`, and later its caches and settings. At each start the
page opens the database, writes its version record and reads it back. Petz 5's reset and backup cannot reach these
names, and the Oddballz reset removes only them: see
[Oddballz keeps its own data](#oddballz-keeps-its-own-data). The playpen saves creature profiles, tray state, Egg Info edits and camera photos in Oddballz browser storage.

**Icons.** `web/oddballz/icons/` holds `icon-32.png`, `icon-192.png`, `icon-512.png` and `favicon.ico`, written by
`python tools/oddballz/make_site_icons.py` from `resources/oddballz/loader/icons/1.ico`, the icon of `ODDBALLZ.EXE`
(32 by 32 pixels, 16 colours, with its transparency mask; the program's two icons are the same picture). Nothing of
the icon is redrawn. The large files put it in the frame of Petz Reframed's site icon, so the chooser's icons are one
family: the frame's function in `tools/petz/make_site_icons.py`, drawn 44 pixels wide where Petz's is 40 around its
28-pixel paw (the same ring, one clear pixel, then the icon's 32 pixels in their own places), four times as large in
`icon-192.png` and eleven times in `icon-512.png`, without smoothing. At 32 pixels the frame has no room around the
icon at its own size, so `icon-32.png` holds the icon's pixels alone and the `.ico` that PNG. These are committed web files, as Petz 5's site icons in `web/icons/` are (written by
`tools/petz/make_site_icons.py`), because a browser needs PNG or ICO for a page icon and the asset tree is not in the
image. The asset tree itself keeps icons as `.ico` files, not as JPEG XL.

**Desktop icons.** Run `python -m tools.oddballz.make_desktop_icons` to rebuild the
[desktop bundle icons](../../desktop/oddballz.conf.json) from the original symbol.
The [packaging tool](../../tools/oddballz/make_desktop_icons.py) fits it into the
28-pixel slot used by the Petz paw. Windows gets five sizes in one ICO.
Linux and macOS share the same 512-pixel image in PNG and ICNS format.

**Release build and image.** The chooser and the Oddballz page are plain files of `web/`, served by the route table
of `server/shared/server.py` (`CHOOSER_STATIC`) from the folder the image already holds whole; they are not part of the
versioned release bundle, like the diagnostics page. The playpen verifies the six Grub animation clips in groups of up to four and also reads available individual Shelf sound effects in groups of up to four. Both preserve asset order. When loading multiple sounds for the same egg, the playpen resolves its original sound module once and still checks each WAV against that source. A fixture with seven WAVs from three installed eggs requires three module lookups and no traversal of the download list. The component checks measure concurrent verification and reads. First-load time on a phone still needs a browser measurement.

The private image workflow prepares the retail bundle with `--include-food`. The runtime export copies the manifest and its named blobs into `resources/petz/oddballz/bundle/`, which the image already carries. CI runs the browser’s manifest validator on the complete generated manifest before building the image. Logical names such as `egg-info/strings/441` and `cat-sounds/WA` are permitted. Only SHA-256 filenames form blob URLs. The pre-publication check follows the chooser link in Chromium and checks two playpen updates, visible shelf pixels and an initial state with no egg out. The Chromium probe then picks up retail Walret from the tray with the mouse, carries and releases the egg, and waits for a post-hatch frame whose bounds intersect the stage. It samples foreground pixels against the empty canvas, attempts a right-button pickup, checks that Walret’s visible pixels follow the hand across the floor, and releases the mouse. The stage-input simulation covers this grip from Walret’s first post-birth state through release. The packaged Chromium run is verified separately on the hosted builder. A local stock test repeated the carry with one, two and three simulation updates between mouse moves. After release, the cursor can briefly animate before the hand returns to its normal shape. Walret then appears within the stage. The private image probe also checks the seven retail tray positions against the original crate layout. It rejects a retail egg sharing another slot or appearing on the wrong tray. The disabled-chooser check covers the pages, manifest and a known blob. [Verification limits](milestones-and-limits.md#verification-limits)

### The Shelf's gear

On the page the Shelf's fourth button (button 3) has a gear that shows or hides the menu bar, as the menu button on
Petz 5's Toy Case does ([Menus](../petz/interface/menus.md#menus)). In the original it is Create Starter Kit, a gift box.
The port makes no Starter Kits ([scope](scope-and-assets.md#scope)), so the button had no use: it never went down.
What the original does with it, read from `ODDBALLZ.WAD` (not observed on a running Windows):

| Step | Routine | What it does |
| --- | --- | --- |
| Press and release | `1150:0e3c` | As every Shelf button. Its sequence has two frames, up and pressed (`Shlf_Button3A` and the frame after it, 274, 56 to 311, 89 in SHLF). The frame goes up one at the press, back when the hand leaves, and back to up at a release inside |
| Release inside | `1150:166f..16dd`, both editions | Event 12 to the creature (pushed at `1150:1690`), Shell command 5 (`1150:16ac`), then a button click: 0x7c or 0x25 by one random number. The program's own trace names it "Pressed Create Adoption Kit Button" |
| Command 5 | `11b0:286e`, `11b0:4717`, `11b0:3e13` | The confirmation (dialog 609, strings 7025 and 7026), then on a yes the Starter Kit maker, which writes two floppy disks ([Original Starter Kit creation](scope-and-assets.md#original-starter-kit-creation)) |
| Popup Help | `1150:46f7` | String 9405, "Create Starter Kit" |

**The picture** (`web/oddballz/shelf-gear.js`). The gear uses the original glyph (`BROWSER_GEAR_GLYPH` in
`web/shared/browser-menu-bar-gear.js`), made twice as large by Scale2x: 26 by 24 pixels,
the size of the gift and of the Shelf's other pictures, its diagonals smoothed. It is drawn as the Shelf draws its own
pictures. Up, it is in the checker of palette indices 202 and 192 that the gift's ribbon is drawn in, on the orange
key. Pressed, it is solid 185 on the lit yellow key, as the pressed gift is. The gift is taken off the key's face first:
a pixel of the face that is not one of its colours (140 to 143 up, 224 pressed) takes the colour of the nearest face
pixel in its column, so the face keeps its own shading. The gear stands in the middle of the face.
It is painted into the Shelf's own frames, every frame that holds the button's whole rectangle: up in ShlfA, ShlfB and
ShlfC (the Shelf open, with its egg crate folded, and folded: all three have the same up picture of the button) and in
the button's own first frame, pressed in the frame after it. The choice and its reason: the Shelf draws these frames
where and when it draws itself and its buttons, so the gear is part of the Shelf's picture. A toy, an egg or an Oddball
drawn in front of the Shelf covers it, the dark playpen (lights off) shows no Shelf and no gear, and the drawing order
and the redrawn rectangles stay the original's. Drawing a picture over the Shelf after it is drawn would have needed
the Shelf's states in a second place. Petz 5's menu button is part of the Case's picture for the same reason.
The decoded pictures are not changed: the Shelf is made of new copies of those five frames, and the game's own sheet
that Local Files offers for download keeps the gift. A Shelf picture of the player's own (Local Files > Skinz and Toyz)
gets the gear on the same place, as its frame table is the game's. `mountOddballzPlaypen` paints the gear before the
playpen is made, and only on a page with the menu bar: a world made without the page keeps the gift and an unpressable
button.

**The press** keeps the original's handling. `pointOddballzShelfButtons` (`shelf-contents.js`) arms the button where
the scene says the gear is there (`menuBarAvailable`), and the press, the frames, the drag off and back, event 12,
command 5 and the click are the original's. On the retail Shelf, the one the game is served with, the gear takes
presses from the playpen's second update on, like the Shelf's other buttons. The Shelf is made with an empty handle
(`+7e4b`, cleared by `1130:0000`), and each update gives it its handle, its top 30 rows, after the pointer handling
(`1150:1cf4`, in the port `world.js`). A press that the first update samples is therefore tested against the whole Shelf
(`1130:0ed6`: `pointOddballzPhysicalToy` in `grub-jar.js`, which `pointOddballzShelf` runs before the buttons), and
the Shelf takes it. That update runs once the page's animation frames have counted a Game Speed period from the first
one, so only a press sent as the playpen appears, as a browser check can send one, reaches it. The page answers
command 5 after the update, as it answers the Shelf's other commands (`bindOddballzMenuBarCommand` in `app.js`): it
shows or hides the bar and clears the command. Nothing else of the port reads command 5, so no confirmation or Starter
Kit maker is ever reached.

**The bar.** The switch is Petz 5's (`createBrowserMenuBarSwitch` in `web/shared/browser-menu-bar-gear.js`, which Petz
5's main window uses for its gear and its M key), on `#oddballz-menubar`. Hidden, the bar is not shown, an open menu of
it is closed, and it takes no menu keys: Alt with a heading's letter does nothing, as in a window without a menu. The
playpen's box takes the bar's row and the playpen follows its box as on any resize: the creatures are told of the new
size as the original's window tells them, and the Shelf stays where it is. Shown again, the box gives the row back.

**Kept per browser.** The choice is the preference `oddballz.petz-port.menu-bar-visible` (`false` while the bar is
hidden), through `oddballzPreferenceStorage`. Petz 5 keeps its own choice under `petz-port.menu-bar-visible`, so each
game keeps its own. Back Up carries it with Oddballz's other settings, Restore brings it back, and Reset clears it
([what Oddballz keeps](#what-oddballz-keeps-between-visits)). The bar is shown as kept from the moment it is bound
(`bindOddballzMenubar`, when the page is mounted), before the playpen's box takes its size. A start with the bar hidden
therefore makes its Shelf for the taller stage (`1150:07a1`) and begins with no resize. A browser that keeps nothing
shows the bar at each start, and a press still hides it for the visit.

**Popup Help** names what a press does now, by the state of the page as the Fullscreen button's does: "Hide Menu Bar"
while the bar is shown, "Show Menu Bar" while it is hidden (`oddballz.shelf.hideMenuBar`, `oddballz.shelf.showMenuBar`).
They are the words of the Petz menu button ("Hide menu bar", "Show menu bar") in the capitals of the Shelf's other Popup Help
names. Where the button is not the gear, it is the original's string 9405.

**Never without a way back.** The gear stays on the Shelf with the bar hidden, on the open and on the folded Shelf
(buttons 0 to 6 are on both). The Shelf's top strip is kept inside the stage. A Shelf dragged low enough to put its
button row below the stage's bottom edge is dragged back up by its handle. In the dark the Shelf is not drawn, as in
the original, and its Switch lights the playpen again. Petz 5's other ways do not exist in Oddballz: it has no Keybind
Options, so no M key, and no Desktop, where Petz 5 hides the bar for the visit.

**The installed game and a phone** follow the same rules. The installed game's window keeps its size and the playpen
takes the bar's row. Petz 5's installed game asks its host to resize the window instead (`/__desktop/menu/hidden`),
because that window is sized to Petz 5's fixed game area (1024 by 742 with the bar). Oddballz's playpen fills whatever
window it has, so it asks the host nothing. With the bar hidden, File > Exit is out of sight, and the window's close button and Shelf Quit still
leave. On a phone a finger is the left button, as on the Shelf's other buttons: the gear stays down while the finger
rests on it, the lift shows or hides the bar, a tap is the press and the release, and the bar's row goes to the stage.
The bar's readout and icons are hidden with the bar, and the Shelf's Fullscreen button still enters and leaves full
screen.

The tests and the browser check are in
[Oddballz: chooser and page checks](testing/page-and-chooser.md#the-shelfs-gear).

### The dialogs

Every dialog of the Oddballz page is a classic Windows dialog drawn by the code Petz 5 uses
([the shared layout](../interface/page-and-windows.md#the-layout-both-games-share)): gray face, caption bar with the title and a close button
where the original has a system menu, 3D edges, classic push buttons, check boxes, group boxes, edits, lists and combo
boxes; it moves by its caption. `web/oddballz/classic-dialogs.js` dresses them once when the page starts
(`dressOddballzDialogs`, called by `mountOddballzPage`). The elements in `index.html` and the binders in `app.js` are
unchanged, so each control does and saves what it did.

| Dialog | Original resource | How it is laid out |
| --- | --- | --- |
| General Options | program 613 | from the template, with the port's Name Tags, Backups, Display and Game Speed groups; the page's check box rows, the Playpen Background picker in its frames. Every option applies as it is changed ([General Options](#general-options)). Play Sound Effects, Auto Save Photos and Display Logo in Fullscreen Mode are not shown, and their emptied group boxes (Sound Effects, Camera Options, System Options) are left out (every photo is kept; the page's full screen has no logo mode) |
| Toy Options (modeless) | program 606 | from the template; number fields are the Edits, range inputs the ScrollBars, selects the ComboBoxes |
| Info (Get Oddballz Info) | program 602 | from the template; picture frame 10000, description frame 10012 with its bar 10013 (the page's scrolling text: a pane, which takes the added height with the notes), notes Edit 10019 |
| About Oddballz | program 611 | from the template; the credits are ListBox 10023 |
| Name Your Oddballz | program 616 | from the template |
| Oddballz Photo | program 614 | from the template; the photo is in frame 10007. Save and Help are not shown; the port's Gallery button stands at Cancel's rectangle and the Background, Toyz and Transparent boxes in the row of Auto Save Photos ([what the camera shares](camera-and-pop-box.md#what-the-camera-and-the-gallery-share-with-petz-5)) |
| Demo Egg Only | program 618 | from the template; a message, which keeps its size |
| How To Order | startup 2005 | from the template; each paragraph takes its Static's rectangle when the text arrives |
| Startup Screens | startup 2001 to 2005 | one window laid out again for each page; texts by their Static, pictures at their bitmap Static |
| Cleanup Playpen question, camera notice | none (port additions) | classic window with the page's content in order (`classicFlowDialog`); the question and the notice keep their size, as message boxes |

**Size grip.** Every dialog laid out from its template, the Welcome page included, has the port windows' size grip but
Demo Egg Only ([resizing a window](../interface/page-and-windows.md#resizing-a-window-by-its-grip)): the bottom buttons
keep their distance from the bottom edge (General Options' column of OK, Cancel and Help, Toy Options' four buttons,
Info's two rows), and About's credits and Info's description and notes take the added height. A dialog of the page
keeps the size it was given when it is closed and opened again, as it keeps the place its caption moved it to; a page
laid out again (the next startup page, the Photo dialog with its boxes) opens at its template's size.

**Templates.** `web/oddballz/dialog-templates.js` holds the thirteen templates as extracted (caption, position and size
in dialog units, style, and each control's id, class, text, rectangle and style); a test compares each with
`resources/oddballz/program/dialogs/*.json` and `startup/retail/dialogs/*.json`. They are in the source because the
prepared bundle carries only 618 and the startup pages; reading them from the bundle instead needs the asset tool to
export the other seven.

**Plans.** A plan (`ODDBALLZ_DIALOG_PLANS`) names the page element of each template control. Differences from the
templates, all deliberate: 613's "Display Logo in Fullscreen Mode" and its System Options group are not shown (the
page's full screen is the same playpen, with no logo mode), nor is its OK, and the port's four groups are added
([General Options](#general-options)); 602's description uses the frame and the
scroll bar beside it as one scrolling text; status lines the port added (loading, saving, failure) have places in free
areas of 602, 611, 616 and the startup window; the texts of labels remain the page's translated strings.

**Playpen Background picker.** In the original (`11b8:6651`, with `11b8:6e83` and `6f10`) control 10061 is a gray-framed
Static; the dialog fills it white two pixels in and blits the chosen bitmap centred and unscaled there, scroll bar
10060 steps through the backgrounds and Static 10062 shows the name with its first letter in upper case. The page
already drew this (`background-options.js`); the canvas now has the control's real size (76 by 60 units, 114 by 98
pixels) at its place inside the Playpen Background group box, with the gray frame over its edge, the scroll bar below
it and the centred name under that.

Compact playpens with installed background bitmaps also offer this picker. The background the slider moves to is
shown in the playpen as soon as its picture has loaded: the same room is redrawn with its hatchling still out, and
the selected filename is saved in profile row 46 for the next visit. Cancel puts back the background the window
opened with. [General Options](../../web/oddballz/background-options.js) · [Authored replay](../../tests/oddballz/oddballz-authored-hatching.test.mjs)

**Placement and small screens.** A dialog opens at its template position measured from the playpen's corner, kept
inside the browser window. One that is larger than the browser window is shown smaller, whole. The original has no
phone layout; a touch arrangement for each dialog, as Petz 5 has for a few of its dialogs, is not made.

Not verified: none of this has been seen in a browser yet (the first check is a person's look or a browser run), and the
Firefox drawing of the scroll bars (range inputs are styled for Chromium and Safari, as in Petz 5's panels).

### General Options

Options > General Options... (dialog 613, `bindOddballzGeneralOptions` in `web/oddballz/app.js`) works as Petz 5's
General Options does. Every option takes effect as it is changed. The window shows OK, Cancel and Help (a port design; the original publishes its check boxes on OK, `11b8:685b` reading the Shell word and `6b65` saving
its profile row).

- **A check box** (Close Grubz Hole, Auto-feed Oddballz - Open Food Dispenser, Show Popup Help, Show On-screen Tips)
  sets its Shell word and saves its profile row at once (rows `toy/47`, `toy/48`, `toy/58`, `toy/96`), with the window
  still open: the dispenser opens or the Grubz hole closes over the next updates as it did after OK.
- **The Playpen Background slider** shows a background in the playpen as soon as its picture has loaded and saves row
  `toy/46` (`background-options.js`). Opening the window only shows the current one; a picture still loading when the
  window closes is not shown.
- **Creature Opacity (Reframed)** changes every creature in the playpen from invisible at 0% to solid at 100%.
  The [renderer](../../web/oddballz/world.js) blends each creature with the scene and uses the nearest available
  color in the displayed palette. Held toys, hit regions and egg profiles keep their normal behavior.
  The change appears on the next game frame. Resume play to see it when paused. Reset selects 100%.
- **Game Speed** pauses play or adjusts the time between updates from half speed to triple speed. [Game Speed](playpen-and-creature-drawing.md#game-speed)
- **Draw name tags on Oddballz**, **Backup reminders** and **Show FPS / TPS overlay**, the port's three options on or
  off, are boxes of this window, each in a group of its own with the words of Petz 5's General Options groups for
  them, **Name Tags**, **Backups** and **Display** (`general.nameTags.title`, `general.backups.title`,
  `general.display.title`), and Petz 5's box captions. The boxes' control ids, 61609, 61610 and 61615, are the
  port's numbers for the three options, and their group boxes are 61613, 61614 and 61616, apart from the menu
  commands 61611 and 61612. The Options menu has no rows for them. Each box sets
  its setting, kept under its key (`oddballz.name-tags`, `oddballz.backup-reminders`, `oddballz.petz-port.fps-overlay`):
  `oddballzNameTagsOf`, `oddballzBackupRemindersOf` (`backup-page.js`, the setting the backup reminder uses) and
  `oddballzRateOverlayOf` (Petz 5's setting, `web/shared/browser-rate-overlay.js`, off by default, which shows the
  menu bar's FPS / TPS readout at once while the playpen runs: [the menu bar](#the-chooser-and-the-oddballz-page)).
  Display has the readout's box alone: Petz 5's Presentation FPS and Use GPU drawing have nothing to set in
  Oddballz, which draws each update once on a 2D canvas. Oddballz has no deployment keys for any of them. A change made elsewhere while the window is open, such as the backup reminder's "Don't
  show this again", shows in its box.
- **Cancel** puts back everything the window opened with: each Shell word it changed (saving those rows in one write),
  the background (its tile, its name and a saved background that could not be shown, with that notice), and the three
  settings.
- **The caption's X, Escape and Enter** close the window and keep everything: the X and Escape are the dialog's cancel
  request, which General Options does not answer, so the `<dialog>` closes; Enter on a box submits the form, which
  closes it.
- **A save that failed** is made again with the window's next save: the next change, Cancel, or a close that keeps. A
  failed background is sent again under its row's guard, so a background another playpen saved meanwhile stays
  (`scene.writeToyOptions`).

Checks (not run when written): `tests/oddballz/oddballz-general-options.test.mjs`, and the binder tests that change a
box and close the window (`oddballz-creature-storage`, `oddballz-frame-buffer`, `oddballz-authored-hatching`,
`oddballz-shelf-frame-drawing`, `oddballz-stage-contents`, `oddballz-toy-options-page`, `oddballz-photo-page`); the
layout in `oddballz-classic-dialogs.test.mjs`; the Show FPS / TPS overlay row of `oddballz-kept-settings.test.mjs`; in
a browser, the name tags and backup reminders boxes through this window and its grip in
`tests/oddballz/check_browser_oddballz_playpen.py`.

### Help

Help... (command 108) opens Petz Reframed's Help viewer, the one both games share
([Help...](../petz/interface/help-and-profile.md#help)), on Oddballz's own original help. `web/oddballz/help.js` gives
the viewer Oddballz's part (`ODDBALLZ_HELP`: the help file `oddzhelp.hlp`, the strings `oddballz.help.*`, a white title
band) and asks it what the original program asks WinHelp. It replaced the page's own reader (a list of topics and an
article, which read the raw help file in the browser: `web/oddballz/help-pictures.js` and the parser in `bundle.js`,
both gone).

- **The help.** `ODDZHELP.HLP` of the disk (WinHelp 3.1, no `.cnt`) is converted by the asset tool with the WinHelp
  reader both games share (`server/shared/help_resources.py`; Oddballz's names in `server/oddballz/help.py`) into the
  bundle's `help/oddballz-help.json`, an item read when the Help first opens (`loadOddballzHelp` in `bundle.js`, which
  refuses a help that does not name the disk's file, 225,146 bytes with its SHA-256, as its source). Its five pictures
  travel as JPEG XL packages of the tree's `help/pictures/bm0.jxl` to `bm4.jxl`
  ([the help's pictures](../formats/jpeg-xl-pictures.md#the-helps-pictures)). The raw file no longer travels.
- **What the topic window shows.** The 56 topics in their own fonts (Helv); the table rows of "What Are Oddballz?" (a
  picture beside its text, `|TOPIC` record 0x23, drawn at the file's column widths); the 14 popup definitions in
  WinHelp's popup window, a framed box over the topic that Escape, a press outside it or its link again closes (the
  focus goes back to the link); the pictures' hotspots (24 definitions over the Incubator's diagram, two pictures that
  jump); Back, `<<` and `>>` along the help's browse sequence, and Print Topic. None of the help's topics has a
  non-scrolling region: each one's title is its first paragraph.
- **Help Topics.** Contents, Index and Find. The help has no contents file, so the Contents tab's "Oddballz Original"
  book is made from the help's own table of contents, its topic "Contents": its four sections are books and each jump
  in them a row (a port choice: WinHelp 4 shows such a help's Help Topics without a Contents tab). The Index has the
  help's 123 keywords and Find its words. "Oddballz Reframed", the port's pages (below), is the first book.
- **What opens it.** Help... (108), the Shelf's Help button (`11b0:2c30`) and the Startup Screens' Help ask
  `HELP_CONTENTS`, as the original does: the topic window on the help's contents topic, "Oddballz Online Help". A
  retail dialog's Help (command 10, `11b0:00d4`): Toy Options, General Options and Get Oddballz Info open their
  window's own topic, by its keyword (`HELP_KEY`; a port choice, `ODDBALLZ_HELP_TOPICS`: the original asks
  `HELP_CONTENTS` for every Help button); Name Your Oddballz, New Egg and Demo Egg Only open the contents topic.
- **Its windows.** The topic window and Help Topics lie in the game area, both with the size grip. A request gives
  the keyboard to the window it shows (unless the player went back to the playpen while the help was loading), and
  closing the help gives it back to what opened it (the Help heading, for the menu's row). The help's layer takes its
  place in the order of the page's windows ([how the dialogs behave as windows](#no-menu-or-dialog-stops-the-playpen)):
  the window opened or pressed last is on top, the menus over all, and Escape from the stage with the Help on top
  closes it. The playpen treats what is pressed over the Help's windows as theirs, as a dialog's. Nothing stops the
  playpen. On a phone the windows keep inside the game area (Help Topics moves in from its place when the area is
  narrower or lower than that place needs).
- **A picture that does not rebuild** makes the Help say it cannot be loaded, and the page's calm window reports it.

**Oddballz's book of pages.** `web/oddballz/content/help/<name>.md`, named in the book's order by `contents.json` (the
form of Petz 5's: [the port's help pages](../petz/interface/help-and-profile.md#the-ports-help-pages)), served at
`/oddballz/content/help/` with the chooser on and read again each time the Help opens. They are written as Petz 5's
are, one short topic each for players, and drawn in the looks of named paragraphs of Oddballz's own topics
(`oddballzHelpStyles`): the title as a topic's first paragraph (Helv 14 bold, in the text: the help has no title band),
the text as Feeding's, a part's heading as the bold "SYSTEM REQUIREMENTS" of Installing Oddballz, a list's rows as the
indented lines under it (no mark), a numbered step as such a line after its number, a note as the first topic's small
bold NOTE line.

| Page | Title | Why it is there |
| --- | --- | --- |
| `welcome` | Welcome to Oddballz Reframed | The book's first page, as Petz 5's: the two books, closing a window, playing with a finger, the whole screen |
| `saving-your-oddballz` | Saving Your Oddballz | The original saved to disk; the browser keeps everything, and Backup, Restore and the reminder are the port's |
| `several-oddballz` | Several Oddballz at Once | The original help has one Oddball out at a time; the port lets many out, with egg copies and toys given again |
| `photos-and-postcards` | Photos and Postcards | The Photo window is not the original help's (no Save, every photo kept, Gallery, Name tags, Take Next and Take All, Postcards); the Picture Gallery is new |
| `pop-box` | The Pop Box Window | The Pop Box's window takes the place of the original's Select Tunes |
| `local-files` | Local Files | A window of the port with five folders and their rules |
| `sound-and-general-options` | Sound and General Options | Sound Options is the port's; what General Options no longer shows, its two boxes of the port (name tags and reminders) and the footer actions; Game Speed |
| `problems` | If Something Goes Wrong | The failure window and the calm window |

No page is made for the windows the original help describes as they still are (General Options' and Toy Options' own
choices, About, How To Order, Startup Screens, Egg Info, Name Your Oddballz, New Egg, Demo Egg Only, Cleanup). No
Oddballz window has a Help button for a page: none has an explanation past two lines.

Written from the code; nothing of it was run or seen in a browser when written. Checks: `tests/oddballz/oddballz-help.test.mjs`
(the requests of each control, the keyboard and its return, the window order's hook, the book and its looks, the shipped
pages, the bundle's item), `tests/oddballz/oddballz-egg-info-page.test.mjs` (the menu's Alt+H, H; a failed read asked
again; Help beside Demo Egg Only, the Name prompt and Egg Info, whose drafts stay), `tests/shared/browser-help-viewer.test.mjs`
(what the viewer draws for this help), `tests/shared/test_help_resources.py` (the converted file: its topics, Contents,
tables, popups, keywords, and each picture's pixels against the digests the old reader drew) and the Help steps of
`tests/oddballz/check_browser_oddballz_playpen.py`.

### The Welcome page

Oddballz has its own changelog and an opening page like Petz 5's.
Oddballz opens with the Welcome page Petz 5 opens with ([Intro pages](../petz/interface/intro-pages.md)): the same code, with
Oddballz's content. Not yet seen in a browser.

**What Petz 5 does.** Its Welcome page is the original game's first startup page (Intro dialog 2006), run by the
original startup sequence after the start button and the loading line, before the game is in play, on every start;
`PETZ_SKIP_PREGAME=true` skips it. The port changed the page: larger, its Help button's place given to the port's
buttons, its texts replaced by a box with the changelog, Exit reading Play, and Files, Discord and Games buttons.

| Part | Shared code (`web/shared/browser-intro-welcome.js`) | Oddballz's own (`web/oddballz/welcome-page.js`) |
| --- | --- | --- |
| The changelog: read, checked, shown newest first with the type marks | `loadIntroChangelog`, `parseIntroChangelog`, `INTRO_CHANGE_MARKS` | its address, `/oddballz/content/changelog.json` (its own dated files, below) |
| The page's port layout | `introWelcomeSizeLayout` (larger by Petz 5's 134 by 111 dialog units), `introHelpLayout` (Help hidden, its place the port's buttons') | the template: the original's own first startup page, "Welcome to Oddballz" (the startup program's dialog 2001), with its control numbers |
| The panel in the dialog's client: the changelog box with its scroll bar, the Discord and Games buttons, the centred row | `createIntroWelcomeExtension` | no Files button (Oddballz's Local Files window needs the running playpen: File > File Manager...); Games is the page's own link to the chooser, the one File > Exit follows |
| The window | Petz 5: its native dialog platform. Oddballz: `layoutClassicDialog`, as every Oddballz dialog | a page-owned `<dialog id="oddballz-welcome-dialog">` with the title, the picture and Play |

The template is page 2001 changed as Petz 5 changes its dialog 2006 (`oddballzWelcomeTemplate`): the texts are left
out (the changelog box has their place), Exit (10021) reads Play and is the default button, Help (10) is hidden and
its place and size are the port's buttons', How to Order (2005) is kept hidden because the row's spacing is measured
from it, and the window is centred in the browser window. Its heading is "Welcome to Oddballz Reframed"
(`oddballz.welcome.title`): the original caption with the project's name, as Petz 5's page names Petz Reframed; the
template keeps the original caption. Differences from Petz 5's page, each for a reason:

- **The picture** is the game's icon (the start button's picture), 96 by 96 pixels at the top, centred. Petz 5 shows
  a logo made for the port; Oddballz has none.
- **No Next.** Petz 5's Next goes on to its other original startup pages. Oddballz's original walkthrough (pages 2001
  to 2005) stays where it was, under Help > Startup Screens..., unchanged, and is not opened by the Welcome page or at
  the start, so the two never follow each other. Its first page is the original "Welcome to Oddballz" page with its
  own texts; the Welcome page uses that page's frame, caption and buttons, not its texts.
- **No Files, no Licence.** Petz 5's Welcome page has no Licence button either (its Licence is in the Help menu).
- **The playpen runs behind it.** Petz 5's Intro pages are modal and its game is not in play until Play. Oddballz's
  page opens at the same moment, when the loading line ends, but as a window of the page like every Oddballz dialog
  ([no menu or dialog stops the playpen](#no-menu-or-dialog-stops-the-playpen)): `show()`, the playpen keeps its
  updates, the menu bar works, and a dialog the game opens meanwhile comes over it. On a first start the eggs are in
  their crate and nothing happens that the page would hide. Holding the first update until Play would be the
  alternative; it was not done because a menu command needs an update to be carried out.
- **A phone.** Petz 5 re-arranges its Intro pages into one column inside its fitted game
  (`browser-mobile-layout.js`, which moves the native paint surface). Oddballz's page follows the rule of Oddballz's
  dialogs instead: the window takes Petz 5's larger size only where the browser window has room
  (`oddballzWelcomeRoom`), keeps the original page's own size where it has not, and is shown whole, smaller, in a
  browser window smaller than that (390 pixels wide: about 0.73 of its size, 8-pixel text). A one-column phone
  arrangement shared with Petz 5 is not made.

Play, Escape and Enter close the page; Tab walks the box, Discord, Games and Play. Discord opens in a new tab; Games
opens the chooser in this tab. `PETZ_SKIP_PREGAME=true` skips the page, as it skips Petz 5's Intro pages. The game
window's `data-welcome` is `open`, `closed` or `skipped` once the loading line has ended (what a browser check waits
for). A changelog that cannot be read leaves the box out and says why in the console.

The Welcome page displays the existing dated Oddballz notes from `/oddballz/content/changelog.json` when the game chooser is enabled. New entries and Discord announcements are deferred until the game is complete. [Changelog format](../setup/deployment-settings.md#changelog-on-the-welcome-page) · [Publication policy](../setup/ci.md#dated-player-changelog)

Tests: `tests/oddballz/oddballz-welcome-page.test.mjs` (the template, the size by browser window, the opened window
with its row, box and keys on a document double, the skip setting, a missing changelog, the phone size, the page's
elements and wiring, each game's own address and files); `tests/shared/test_changelog.py` (both folders, the note
rule by game, the Oddballz route with the chooser on and off); `tests/shared/test_publish_changelog_discord.py`
(Oddballz's cards and receipts beside Petz 5's); `tests/shared/test_game_chooser.py` (the route is absent with the
chooser off). Browser: `tests/oddballz/check_browser_oddballz_playpen.py` has a Welcome page step at a desktop and a
phone size (its own `/api/runtime-config` answer without `skipPregame`; the check's server sets `skipPregame`, so
every other step starts without the page over the stage), and `deploy/check_oddballz_image.py` requires the page's
changelog (so the image carries the dated files and combines them) and closes the page with Play before it samples
the stage. None of these has been run yet.

### No menu or dialog stops the playpen

The rule: no menu or window stops the game. In Oddballz
nothing the page opens pauses the playpen: not the menu bar's drop-downs, General Options, Toy Options, Sound Options,
the Pop Box's panel, Egg Info, the Help's windows and its popups, About, How To Order, the startup pages, the Photo dialog, the
Picture Gallery, the Cleanup question, the New Egg announcement, the Name Your
Oddballz prompt, the Demo Egg notice or the camera notice. The game keeps running underneath, as it does under
Petz 5's panels.

**What the original does** (read from `ODDBALLZ.WAD`; not observed on a running Windows). The program
has one 30 ms window timer (`11b0:18a3`) and never stops it (`KILLTIMER` has no caller). Its timer handler
(`11b0:36f1`, disassembled to `3a00`) returns without an update only while DS:8390 is set (by `11b8:2ebb`, while Egg
Info generates a portrait), while DS:48b0 is set (by `11b0:402e`, the switch between window and full screen), or in
screen-saver mode; the update dispatcher `11b0:286e` also stands still while the program is quitting, has failed or is
minimised (Shell +216). No word that says "a dialog is open" is tested anywhere on that path. The dialogs are of both
kinds: `DIALOGBOX` or `DIALOGBOXPARAM` (modal) for New Egg (`11b8:0068`), Name Your Oddballz (`11b8:02b2`), Select
Tunes (`11b8:1aad`), the startup pages (`11b8:1cf2`), Egg Info (`11b8:2a68`), the Demo Egg notice (`11b8:6490`) and
General Options (`11b8:65a0`); `CREATEDIALOG` (modeless) for Toy Options (`11b8:0508`) and the Photo dialog
(`11b8:55fa`); which call belongs to which dialog was read from the callers for New Egg, the Name prompt, Egg
Info, the Demo Egg notice, Toy Options and Photo, and taken from the neighbouring dialog routines for the others. Egg
Info, the Name prompt and the two notices are opened from inside the timer handler itself. A 16-bit
Windows modal dialog runs its own message loop in USER, and that loop still delivers `WM_TIMER` to the disabled main
window; so does the loop of an open menu. With no gate in the handler, the original's playpen therefore keeps updating
under every one of its dialogs and menus. What it loses under a modal dialog is the mouse buttons (the disabled window
gets no button messages; `GetCursorPos` still moves the hand), and its sound word +214 follows `WM_ACTIVATEAPP` only,
so the program's own dialogs do not silence it. The rule is thus the original's behaviour for the updates; the
pauses the port had were port choices (a browser's modal `<dialog>` and a "wait while it is open" test in the frame
loop), now removed. The one stop the original has and the port does not: updates stand still while Egg Info generates
a portrait; the port generates it on its own timer.

**What paused, and what it does now.**

| Where it was held | Now |
| --- | --- |
| The frame loop skipped every update while the camera notice, Import, Install, About, How To Order, the startup pages, Cleanup, General Options, New Egg, the Demo Egg notice, the Name prompt or Egg Info was open, and stopped a turn early after opening one | The loop never looks at a dialog (`advance` in `mountOddballzPlaypen`); the commands an update leaves in the Shell still open their dialogs |
| `showModal()` for every dialog but Toy Options, Photo and Help from the menu: the page behind was inert under a backdrop | Every dialog is opened with `show()`; nothing is inert and there is no backdrop |
| The pointer binder dropped mouse moves and releases, touches, and the layout and window-move samples while any "modal" was open | A dialog owns what happens over its own window (the event's target); everything beside it is the playpen's. A finger's place is looked up under every open dialog, the menu and the panels |
| Select Tunes asked "no tunes?" with the browser's own question box, which stops the whole page | The question is put in the dialog; a second OK with still nothing ticked is the answer yes (Select Tunes is gone since: the Pop Box's panel keeps the last tick instead) |
| The Space camera key was dropped while a modal dialog was open | Space is taken from the stage or the page alone, so a key typed in a dialog is the dialog's |
| Sound Options and the Picture Gallery (Petz 5's panels) cover the game area with an unseen layer that takes every press | In Oddballz the layer lets presses through beside the panel (`style.css`); Petz 5 is unchanged |
| The menu bar | Never held the updates. The press that dismisses an open drop-down still belongs to the menu and does nothing in the playpen |
| Sound | Never held by a dialog: a dialog of the page keeps the document focused. See Sound Options for the background |

**How the dialogs behave as windows** (`manageOddballzDialogs` in `web/oddballz/app.js`, called by
`mountOddballzPage`; one way for all of them):

- **Order.** The dialog opened or pressed last is on top (a custom property `--odd-layer` that `style.css` turns into
  the z-index, layers 2 to 9, under the menu bar's drop-downs at 10). Each is closed on its own. Nothing closes at a
  press outside it, as with Petz 5's panels. Sound Options and the gallery panel keep Petz 5's own layer above the
  dialogs. The Help's layer, which is no dialog ([Help](#help)), is ordered as one: open while its `data-help-open` is
  "true", raised at each request and at a press in it, given its z-index by the same rule of `style.css`.
- **Escape** is the cancel request a modal dialog used to get from the browser, sent to the dialog that has the
  keyboard, or to the top one when the stage has it. The dialog's own cancel listener answers as before (Cancel; nothing
  while it is saving); a dialog without one closes. Toy Options, the Photo dialog and the Help's windows handle
  Escape themselves, an open menu takes it first, and Petz 5's panels have their own. From the stage, Escape with the
  Help on top asks the Help to cancel: it closes.
- **Keys** typed in a dialog's controls do nothing in the playpen: the playpen's only key is Space, taken from the
  stage or the page, and the menu bar's keys are not taken while the keyboard is in a dialog or a field.
- **Settings** are unchanged: OK applies, Cancel reverts, with the game running behind. Nothing previews in the playpen
  that did not before (the Playpen Background picker still draws only its own frame until OK; Toy Options previews
  live as it always did).
- **Places.** A dialog with a template stands where the template puts it; one without (Import, Install, Cleanup, the
  camera notice) stands in the middle of the browser window, where the modal dialog stood.

**Dialogs that ask about a changing scene.**

- **Cleanup** acts on the scene as it is when the player answers Yes.
- **Name Your Oddballz** holds no step of the game. When it is asked the creature is already in its egg and the egg in
  its tray (`returnOddballzEgg` has cleared "First Time"), and the name is written to the egg's slot when it is given.
  Ignored for any length of time it changes nothing. If the egg is taken out again meanwhile, the name is still
  written to its slot and the window's title takes it at once. The game asks only at an egg's first return, so a
  second egg's first return while the prompt is still open is not lost: it waits and is asked when the first is
  answered (skipped if it was named in Egg Info meanwhile).
- **New Egg** announcements follow one another as each is closed; the eggs are already in their tray.
- **An egg profile** (File > File Manager, Egg Profiles) needs every egg in its tray, when the file is added and
  again when its question is answered: an egg taken out meanwhile refuses the write with the reason.
- **Egg Info** shows the pages of the egg that was out when it was opened and writes to that egg's slot. If the player clicks the playpen while the book loads, the arriving page leaves keyboard focus on the stage so Space can still take a photo.
- **Select Tunes** was modal to Toy Options. It now has no window: the Pop Box's panel lists every
  tune with its tick and has Add Song...
- **The Pop Box's panel** (Petz 5's Music Box window, opened by a click on the box) is a layer of the page like Sound
  Options: the playpen runs under it. It closes by itself when the box is back in the Shelf.

The first return after hatching clears profile row 99 even when the naming dialog is unavailable. The Walret funnel test checks that the cleared flag survives reopening that day and on the following day.

Nothing is still held. Limits: a native file picker (Import, adding a song) and the browser's own
dialogs take the window's focus as any other program would; the hand lets go, the game goes on. Two windows are
modal: the failure window, over a game that has stopped, and Help > Report a Bug..., Petz 5's own dialog, under which
the playpen runs on and takes no input ([Reports and Online Options](#reports-and-online-options)). A dialog dragged over the menu bar lies under an
opened drop-down. Leaving the page with dialogs open saves as without them (the leave-time writes do not look at
dialogs). Checks (not run when written): `oddballz-frame-buffer.test.mjs` (the stage ticks on under every dialog that
once paused it), `oddballz-page-input.test.mjs` (a dialog owns the input over it and the playpen beside it plays on;
the manager's order, Escape and outside press), `oddballz-egg-info-page.test.mjs` (Help never modal; the second egg's
prompt waits), `oddballz-toy-options-page.test.mjs` (the question without the browser's box), and every page double in
`tests/oddballz` now has `show()` where it had `showModal()`. Browser checks: the startup walkthrough, the camera
notice and Cleanup are asserted open and not modal, and one update runs behind the walkthrough.

## Reports and Online Options

The crash popup, the calm window of an error the page went on after, Help > Report a Bug... and Options > Online
Options... are Petz 5's (port additions), made by the same code ([the page and its windows](../interface/page-and-windows.md)).
`web/oddballz/reports-page.js` hands the shared modules what is Oddballz's:

| Part | Code (both games) | Oddballz's own |
| --- | --- | --- |
| The crash popup (Reload game, Copy, Download, Send) | `openBrowserReportWindow` in `web/shared/browser-recovered-error-report.js` | opened by the page frame's `fail` when the start or the playpen fails, and by a start that fails before the page is up (`showOddballzStartFailure`), with the page's sentence ("The playpen stopped. ...", "The playpen could not be drawn. ...") |
| The calm window | `createBrowserRecoveredErrorReporter`, same module | an uncaught error or unhandled rejection outside the playpen's updates, and a Help picture that does not rebuild |
| Help > Report a Bug... (61612, after Help...) | `web/shared/browser-bug-report-dialog.js` | its introduction (`oddballz.bugReport.intro`: the playpen's update count, no room); offered while the playpen runs, as Petz 5 offers it in the running game only |
| The report | `web/shared/browser-error-report.js` (`BROWSER_REPORT_GAMES`) | the first line "Oddballz Reframed error report", "... bug report" or "... recovered error report", then the code and "Game: Oddballz"; downloaded as `oddballz-error-<code>.log` or `oddballz-bug-<code>.log` |
| What a report says of the game | the builder's lines | the page's phase (for a failure, the phase it failed in), `Runtime: main`, the playpen's update count as `Tick`, the browser and its window, the time since the page was mounted, the server's build, and the last 24 presses on the game area and menu commands (a place, a command number); no egg's name, notes or values |
| The attachments | `web/shared/browser-report-attachments.js` (the picture of the game area's canvases) | the saved game data is the ZIP File > Back Up... makes (`exportOddballzBackup`), of what is stored when Send asks for it or Report a Bug... measures it; no checkpoint of the playpen is made and no older photo album is moved for it |
| Where Send report goes | `web/shared/browser-report-server.js`, with `web/shared/browser-rehome-transport.js` and its network worker (moved from `web/petz/`) | the page's own server's settings come from its runtime configuration, read once at mount; the report server waits for them |
| Options > Online Options... (61611, after Toy Options...) | `createBrowserOnlineOptions` in `web/shared/browser-online-options.js` | the Crash and bug reports section and Disable online in a browser and in the installed game, Desktop updates in the installed game; no Rehome section, as Oddballz has no rehoming. Each change applies at once and Close only closes the window, as in [Petz 5](../petz/interface/options-windows.md#online-options) |

**The choices are Oddballz's own.** Allow sending reports and Report server are kept in Oddballz's preferences under
the shared setting's names: `oddballz.petz-port.reports-enabled` (on unless `false`) and
`oddballz.petz-port.reports-server` (absent for the default server). So Back Up
carries them with the other settings, Restore puts them back, `resetOddballzStorage` removes them, and Petz 5's own
choices (`petz-port.reports-enabled`, `petz-port.reports-server`) stay apart. The default server follows Petz 5's rule:
the page's own origin in a browser, `https://reframed.petzonline.party` in the installed game, whose own server takes no
reports. There, a report window asks the chosen server through the desktop app's forwarder (`desktop/src/reports.rs`,
mounted for both games), as Petz 5's does. Nothing is sent before Send report is pressed, the boxes start unticked,
and a server that cannot be reached is said in the window.

**The rows' deployment keys are Petz 5's** (`ODDBALLZ_ONLINE_KEYS`, `ODDBALLZ_REPORT_BUG_KEYS`): `menu.options`,
`menu.options.online_options`, `menu.online`, `menu.online.online_options` and `command.61210` for Online Options...,
`menu.help.report_a_bug` and `command.61312` for Report a Bug.... A key a deployment hides takes the row away, one it
disables greys it (a key also covers the keys under it: `menu.help` hidden takes Report a Bug... away). Neither row
is shown before the runtime configuration is read, or where it cannot be. The bar has no Online heading of its own, in
a browser or the installed game: Online Options... is a row of Options in both.

Checks: [Oddballz reports](../testing/crash-and-bug-reports.md#oddballz-reports).

## File → Local Files

Not run when written (unit tests and syntax checks only: see the end of this section).

**The window is Petz 5's own**: the same system, and no look-alike.
`web/shared/browser-local-files-window.js` is the whole window for both games: the frame, the folder list, the file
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
The one exception is a picture of
[Skinz and Toyz](#skinz-and-toyz), which the next start of the game uses.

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

Written with Petz 5's Palettes folder as the model; not run
when written (syntax checks only).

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

Not verified: nothing was run. No capture of the original with another palette exists to compare with (the original
has no such feature). Whether fan-made eggs ship palette files was not researched; the program reads none.

Tests (not run by their writer): `tests/oddballz/oddballz-palettes.test.mjs` (the file rule and Petz 5's refusals,
the shown colours, the store's round trip, what a start reads, the window's Upload, tick, Rename and Delete with
their "(after reload)" marks and no change to a running playpen, a backup and a restore).

### Skinz and Toyz

The Shelf's and the toys' pictures can be swapped, as Petz 5's Local Files does for the Case; not
run when written (syntax checks only). Nothing here comes from a fan page.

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

Not verified: nothing was run (syntax checks only); no picture was replaced in a browser. Whether the JPEG XL keeper
packs every 8-bit BMP a paint program writes was not tried (one it cannot pack is refused as a storage failure). The
labels "Skinz" and "Toyz" are the writer's choice after Petz 5's folders.

Tests (not run by their writer): `tests/oddballz/oddballz-shelf-toy-pictures.test.mjs` (the cut by the game's frame
table and the colour matching, the name rule and the file's refusals, the store's round trip, what a start reads and
what it leaves out, the window's rows, Download, Upload with its questions, the tick, Delete, "(after reload)", a
backup and a restore).

**To come.** Eggs (a fan-made egg's `.esp`) is another row of `ODDBALLZ_LOCAL_FILE_FOLDERS` whose files the store
keeps; the window and the store need no change for it
([Oddballz's Local Files](#oddballzs-local-files)).

Tests (not run when written): `tests/shared/browser-local-files-window.test.mjs` (the window
with a game that is neither), `tests/oddballz/oddballz-local-files-window.test.mjs` (every action on Songs with the
store, the box's list, the saved ticks and the panel's snapshot; Egg Profiles; the menu row; the layer),
`tests/oddballz/oddballz-egg-profile-page.test.mjs` (the profile helpers and the writer). In a browser the step
`local_files_backup` of `tests/oddballz/check_browser_oddballz_playpen.py` opens the window, adds a song, sees it
ticked, downloads and renames it, and asks for an egg's profile; Petz 5's use of the same window is
`tests/petz/check_browser_local_files.py`.

## File → Backup and Restore

The same Backup and Restore as Petz 5's (not run when written). The File menu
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
  ([the download icon](#the-chooser-and-the-oddballz-page)).
- **Not done:** no deployment key hides the two rows or the icon (the Oddballz bar takes no deployment restrictions).

### Files for the original Oddballz

Port addition, not run when written (its tests are listed at the end of this section). The Backup window has Petz 5's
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
  ([General Options](#general-options)), which is ticked while the reminders are on (on by default) and turns them on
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
| Mute Oddballz in their eggs | Sound Options | preference `sound-no-creature-mute` | at the change | `createOddballzNoCreatureMute` |
| Creature Opacity | Options → General Options → Creature Opacity | preference `creature-opacity` | at the change (Cancel restores the opening value) | `oddballzCreatureOpacity` |
| Game Speed | Options → General Options → Game Speed | preference `game-speed` | at the choice | `createOddballzGameSpeed` (`oddballzGameSpeedOf`) |
| The menu bar shown or hidden | the Shelf's gear ([The Shelf's gear](#the-shelfs-gear)) | preference `petz-port.menu-bar-visible` (shown unless `false`) | at the press | `createBrowserMenuBarSwitch`, in `bindOddballzMenubar` when the page is mounted |
| Draw name tags on Oddballz | Options → General Options | preference `name-tags` | at the change (Cancel writes the opening value back) | `createOddballzNameTagsSetting` (`oddballzNameTagsOf`) |
| Show FPS / TPS overlay | Options → General Options | preference `petz-port.fps-overlay` (Petz 5's name, off unless `true`) | at the change (Cancel writes the opening value back) | `createBrowserRateOverlaySetting` (`oddballzRateOverlayOf`), when the playpen starts |
| Backup reminders | Options → General Options; the backup reminder's "Don't show this again" (off only) | preference `backup-reminders` (on unless `false`) | at the change (Cancel writes the opening value back), or when the reminder closes with its box ticked | `createOddballzBackupRemindersSetting`, in `bindOddballzBackup` |
| Remind me again in | the backup reminder | preference `backup-reminder-interval` (minutes; an hour without it) | at the choice | `createBackupReminderInterval`, in `bindOddballzBackup` |
| The backup reminder's countdown (no option: when it last started) | closing the reminder, a backup, turning the reminders on, the first start | preference `backup-reminder-started` (milliseconds; **not in a backup**) | at each of those | `createBackupReminderClock`, when the playpen starts |
| Make files for: Reframed or Original | File → Backup... | preference `export-target` (`original`, no key for Reframed) | at the choice | `readBrowserExportChoice` (`ODDBALLZ_EXPORT_CHOICE`), when the Backup window opens and when Download is pressed |
| Background, Toyz, Transparent, Name tags | the Photo window | preferences `petz-port.photo-background`, `-toys`, `-transparent`, `-name-tags` | at the tick | `oddballzPhotoOptions`, when the camera is bound |
| Repeat | the Pop Box panel | preference `petz-port.jukebox-loop` | at the press | when the panel opens |
| Ticked palette; ticked Skinz and Toyz pictures | File → Local Files | preferences `palette`, `pictures` | at the tick | `oddballzTickedPalette`, `oddballzTickedPictures`, before the scene is loaded (a change shows from the next start) |
| Sort, download format, details | the Picture Gallery | preferences `petz-port.gallery-sort`, `-download`, `-details` | at the change | when the gallery opens |
| Allow sending reports; Report server | Options → Online Options | preferences `petz-port.reports-enabled` (on unless `false`), `petz-port.reports-server` (none for the default server) | at the tick; a server when its field is committed (Enter or leaving it) or reset, a refused one not at all | `createBrowserReportSetting`, when the page is mounted (`reports-page.js`) |
| Background; the Grub, feeding, pop-up text and text tips boxes | Options → General Options | rows `toy/46`, `toy/47`, `toy/48`, `toy/58`, `toy/96` | at the change (the background once its picture has loaded; Cancel writes the opening values back; the original's dialog 613 publishes on OK, the port's has no OK) | `createOddballzWorld`, `restoreOddballzBackground` |
| Transformer, Seismo-Ball, Gravitron (four), Atomic Ball, Robo Pogo | Options → Toy Options | rows `toy/100` to `toy/106`, `toy/108` | on OK (the dialog previews; Cancel puts the opening values back) | `bindOddballzToySettings` |
| Song Length | the Pop Box panel | row `toy/107` | at the choice | `bindOddballzToySettings` |
| Ticked tunes | the Pop Box panel, Local Files → Songs | row `pop-box/excluded` | at each tick | `bindOddballzPopBoxTunes` |
| Added songs, palettes, pictures | the Pop Box panel, Local Files | the Local Files database `oddballz.local-files.v1` | when the file is added | `bindOddballzLocalSongs`, the ticked ones as above |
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
  Shelf by its constructor. File and line evidence: `local/oddballz/remember-more/PROGRESS.md` in the code
  repository.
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
  the rows (the callers of `1020:0200` are listed in `local/oddballz/remember-more/PROGRESS.md`).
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
  21 to 24 in `tests/oddballz/oddballz-kept-settings.test.mjs` (not run when written). No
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

Tests (not run when written): `tests/oddballz/oddballz-kept-settings.test.mjs` (every
preference and every row changed and read by a new object on the same storage; the keys, the option rows and the
modules that keep a preference are closed lists, so a new option without a row there fails; the shown page's save
on its timer and into storage without a leave event). The browser check's Egg Info reload
(`tests/oddballz/check_browser_oddballz_playpen.py`) also turns Draw name tags on Oddballz on in General Options
before the reload and finds its box ticked after it. `tests/oddballz/oddballz-kept-playpen.test.mjs` (not run when written)
plays the stock playpen on one modelled origin over several starts: the Switch, four toys and the colours as left; a
start with nothing kept unchanged; a smaller stage; a toy in the hand, a rolling one and one a creature holds; the
Robo Pogo and a place over the Shelf; unreadable rows; Backup, Restore and Reset. The notice of a browser that keeps
no option is in the kept-settings file and in `tests/shared/browser-game-page-fill.test.mjs`.

## Browsers

**What has been run.** Every automated Oddballz browser check uses Chromium (Edge on the development PC, Playwright's Chromium on the hosted runners); the `oddballz` browser job also installs WebKit for the phone Info taps. Before the step below no automated check ran Oddballz in Firefox: Petz 5 had a Firefox start in the publisher (`deploy/check_browser.py --browser firefox`, [ci.md](../setup/ci.md)), and the Oddballz image check (`deploy/check_oddballz_image.py --browser`) launched Chromium only.

**Firefox in the hosted image check (not yet run).** `deploy/check_oddballz_image.py` takes `--browser-name chromium|firefox` (Chromium is the default; `--disable-gpu` goes to Chromium only), and the publisher runs the whole start a second time in Playwright's Firefox right after the Chromium one, while the image still has the chooser on: chooser, start button, Welcome page, first stage, Walret taken out, hatched, carried, and its visit saved. It blocks publication. Because no Firefox has ever passed this start and the live site fails in Firefox, **the first hosted run may fail at this step**; that is its purpose. A failure prints, in the Actions log: the browser's version; page errors with their stacks; console errors and warnings; every answer of 400 and over and every failed request with its reason; the workers started and closed; the game window's and the canvas's data attributes; the playpen note; the text of the failure window and of every alert and open dialog; the status lines; and the page's own record, kept from before its first script, of `console.error`/`console.warn` with the stacks of the errors given to them (the page's `stop()` logs the real error there), uncaught errors, unhandled rejections, and each `Worker` the page made with its `error` and `messageerror` events (the picture keeper's unbundled module worker is the main difference from the Petz 5 start that Firefox passes). `failure.png` and `failure.txt` are written to `/out/oddballz-firefox` in the run's browser evidence folder, which the workflow removes with the rest of the run's temporary output and does not upload (its rule: no workflow artifacts from this job), so the log is what remains. The check keeps its 85-second deadline and the step its 3-minute limit; nothing recorded justifies more (Petz 5's Firefox starts were 26 to 50 seconds), and a run that fails on time alone will say where it stopped.

**Reported, open.** The production build (commit `46aaab48`) shows "The playpen could not be drawn." in Firefox while Edge works. That line is the failure path of `mountOddballzPlaypen` for any error raised while the playpen loads (bundle, picture rebuild, storage, world creation, first draw, binding the dialogs), other than a missing bundle; that build showed no reason on the page and wrote the error to the console only. The cause is not established: no Firefox run and no console line were available, and the finding below comes from reading the code only.

**What reading the load path found.** From the page's start to the first frame, the committed code uses no browser interface that a current Firefox lacks. It uses no `OffscreenCanvas`, `createImageBitmap`, WebCodecs, `SharedArrayBuffer`, `Atomics`, canvas colour-space options, compression streams, Cache Storage or newer JavaScript built-ins on that path, and creates no audio context before a press. The page needs module workers with `import()` inside them (Firefox 114), Web Locks (96) and constructed style sheets (101); `fontBoundingBoxAscent` (116), `navigator.userActivation` (120) and `dvh` (101) have fallbacks, and `:has()` (121) only styles two dialogs. These version numbers are from memory of Mozilla's release notes, not from a run. The JPEG XL codec is the single-threaded WebAssembly build, compiled from fetched bytes and instantiated synchronously; it needs no cross-origin isolation, although the server sends those headers on every response. Sound buffers at the files' own rates (11,025 and 22,255 Hz) are within Firefox's range, and a refused rate already falls back to the device's rate with a matching playback speed. The language catalog reaches the browser as ordinary JavaScript (the server materializes `browser-i18n.js`), so the JSON-module failure seen in a Firefox worker ([localization.md](../formats/localization.md)) does not apply.

**Where Oddballz differs from the Petz 5 start that Firefox does pass.** Production serves Oddballz from source modules, not from the compiled release. Its picture keeper therefore starts `shared/browser-picture-keep-worker.js` as an unbundled module worker (six statically imported modules, a dynamic import of the codec script and a fetch of its WebAssembly file) from the page itself; Petz 5's Firefox check exercises the bundled worker. This is the first place to look once a console line exists. The other candidates, none confirmed: saved data of an earlier build in that Firefox profile (a private window tells this apart), a browser set to refuse site data (Web Locks and `localStorage` then throw in every browser), and a 120-second picture deadline if a codec worker never answers.

**What changed (every candidate is hardened although the cause is unknown).** No Firefox could be driven on the development PC, so each item below is a failure simulated in a Node test with stand-ins, not a browser run. Where the load already worked (Chromium, and Petz 5's bundled worker) nothing is meant to behave differently. Nothing sniffs the user agent.

- **Picture codec worker (`shared/browser-picture-keep.js`, both games).** The worker now says `{ready: true}` once its modules have run. A worker that cannot be created, fails to load or run, says nothing at all within 8 seconds and a half-second grace, or reports that its codec did not start, ends the use of workers for the visit: that job and every later one are decoded on the calling thread, and one console warning names the reason. Before this, a worker that loaded but never answered held every picture for the 120-second job deadline, and a codec that failed inside the worker failed the load. A worker that had worked and then dies has its job run once more on the calling thread; workers stay in use. A worker that started and is only slow keeps the 120-second deadline. A page thread that decodes is slower to respond while the roughly 800 files come in; that is the cost of starting at all.
- **Web Locks.** A browser that refuses `navigator.locks.request()` (SecurityError, NotAllowedError, InvalidStateError, NotSupportedError: site data blocked) or has no `request` gets locks of the page alone, with one console warning. The limit on codecs running at once then holds within that tab only, not across tabs.
- **Transfers (`oddballz/bundle.js`).** The manifest and each bundle file are asked again, twice at most, after 0.4 and 0.8 seconds, when the network fails or the server answers 408, 429 or 5xx. A 4xx and bytes that do not match the manifest are never asked for again. The final error names the file and the reason (`Cannot load <name> of the Oddballz bundle: <network error>` or `(HTTP <status>)`). Petz 5's loader already retried three times on the same statuses (`web/petz/native-application-loader.js`) and was left alone.
- **Saved rows (`oddballz/storage.js` `readCreatureProfiles`).** A row of `oddballz.game.v1` that this build cannot read (a slot's values that are not pairs, a value that is not a whole number, what an egg learned that is no object, a coat that is no text, an option of another type, Pop Box rows of another shape, an egg name or notes that are no text, a row without a text name) is passed over with a console warning and the game uses that item's default. The row stays in the database: nothing is deleted or rewritten to recover, and a slot whose values cannot be read refuses writes for the visit, so a leave-time checkpoint cannot overwrite it. Before this, one such row made the whole read fail (saved progress unavailable for the visit), and a coat of the wrong type could throw later, at a hatch. A database of a newer version still gives the "Saved progress is unavailable" notice and a playpen. The other readers on the start were checked and already tolerant: the sound levels (`oddballz.sound-output`, a parse failure falls back to defaults), the background mute and the other `localStorage` keys (access wrapped), the Egg Info portrait cache (a record is validated before use), the photo and gallery databases (opened only on demand), and the retired installed-egg database (failures swallowed).
- **Text metrics (`oddballz/text-tips-canvas.js`).** A canvas that gives no finite font metrics gets the usual proportions of the font's pixel size, with one console warning, instead of the "Invalid TextTips font height" error that stopped the start. No browser is known to do this.
- **The reason always reaches the player.** A failure of the start opens the failure window with the message followed by the reason. Its report (Error details) is the one both games make ([Reports and Online Options](#reports-and-online-options)): the error's name and message on its own line, because Firefox's stack does not contain them, then the stack and the first cause, cleaned of addresses and local paths as Petz 5's are, and the browser's user agent. A start that throws before the playpen can report it, a failure window that cannot be opened, and a page that fails while it is being mounted are said the same way, in the last two cases as plain text on the page, which also names each cause and the page address (`oddballzFailureReport`). Petz 5's bootstrap message ("The game could not load...") is now followed by the reason; its in-game failure window already showed it.

**What remains unknown.** Which of these, if any, was the reported failure. Whether the worker in fact fails in that Firefox (the hosted Firefox run of the image check, above, should tell). Whether decoding on the page thread is fast enough there to be pleasant. Stored rows of the right type but with a meaning this build does not expect cannot be enumerated; a private window still separates saved data from the engine. The one-ulp `Math.pow` difference between engines was left alone: nothing shows it can occur on the load path. After the next deploy a failure in Firefox shows its reason in the failure window; that text is the next step.

**Known differences that do not stop the playpen.** The dialogs' scroll bars are range inputs styled for Chromium and Safari. Firefox's fingerprinting protection (private windows, strict tracking protection) can add noise to canvas read-backs; only the hint strip and the tray number are read back from a canvas, so their glyph pixels can differ there. Neither has been seen in a run.

## Oddballz keeps its own data

When two playpens use the same egg, a checkpoint from a tab that kept the old coat preserves a newer coat saved by its neighbour. Each playpen compares what it observed at hatch or last saved with its next checkpoint. Independent slider values and learned records can both survive. A three-part visit date is written together, and a Brain record keeps its response and weight together. If two playpens actually change the same coat or record, the later save takes effect. Reopen tests cover both a first hatch and an egg that already had a saved profile. A stock playpen regression paints Walret with the patterned Dropper and returns it to the funnel. The older, unpainted playpen closes, and a fresh hatch verifies the saved ANT4 texture and resulting pixels.

[Oddballz](README.md), the second game, is served from the same site as
Petz 5 when a deployment turns the
[game chooser](../setup/deployment-settings.md#game-chooser) on. A browser keeps data
per site origin, not per page, so both games' data live side by side and are
told apart by name alone.

| | Petz 5 | Oddballz |
| --- | --- | --- |
| Databases (IndexedDB) | names that start with `petz-` (the tables above) | `oddballz.game.v1`; `oddballz.local-files.v1` once a player has a song of their own ([Oddballz's Local Files](#oddballzs-local-files)) |
| Caches (Cache Storage) | names that start with `petz-` | names that start with `oddballz.` (none yet) |
| Settings (`localStorage`) | `petz-native.application.v1:…`, `petz-native.application.v1-files:…`, `petz-port.…` and the other `petz-` names | names that start with `oddballz.` (none yet) |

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
`oddballz.local-files.v1` (no run is recorded here). The store has
one kind, a song for the Pop Box. A song is added in the Pop Box's panel or in
[File > File Manager](#file--local-files), the same window as Petz 5's,
which also renames, downloads and deletes it and has a second folder, Egg Profiles,
whose rows are the game's own and keep no file here.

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

The same Backup and Restore as Petz 5's; no browser run of it is recorded
here. **File > Backup...** and **File > Restore...** on the Oddballz page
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
store's own; songs beyond what the box lists stay stored. Unverified: everything
here until the listed tests and the browser step have run.

**Open issue — naming a replaced egg copy.** In tab A, hatch a player-created
Honker copy, return it to the tray and leave its first-return Name prompt open.
In tab B, open File > File Manager > Egg Profiles, delete that copy and make
another copy in the freed slot. Submit the old name in A and reopen the game.
The Name form writes by tray and slot, so the replacement receives the old
copy's name. This sequence follows the current handlers and still needs a
two-tab regression. The initial return and dispatch run in the same update.
The exposure lasts while the prompt is open or waiting behind another prompt.

Recreating the same breed can also reuse the exact copy key and slot, for
example `HK~1@2/2`. The saved list then has the same text as before deletion.
A fix needs to verify the copy's lifetime in the same transaction that writes
the name. Acceptance should cover deletion with the slot left empty, both
same-breed and different-breed replacements, and successful naming when a
peer changed only another copy. After Backup and Restore, verify the restored
copy keeps its saved name, an older open prompt cannot rename a replacement,
and a fresh prompt still works for an unnamed copy. Include archives written
before copy lifetime information exists. How Restore establishes that lifetime
across tabs is an open design decision.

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

The focused stationary-pointer reflow and desktop-window movement regressions passed against the page binding. They use synthetic events and the real shell sampler; browser-specific layout and device behavior have not been measured. A separate regression exercises a completed touch tap on a loose egg followed by hardware mouse movement before the next update. The touch adapter supplies the press at the egg and its release at the finger lift before the hand follows the mouse; the original egg applies the resulting left-release displacement at 1130:0ed6.

Coordinator verification passed for the completed loose-egg tap, sampled touch-drag handoff and the held-egg assertion after position-only canvas reflow. These checks exercise the physical egg owner and page sampler with authored events.

## Bugs

- [Desktop icons used a different frame from Petz](bugs/port/desktop-icon-frame.md)
- [Fitted phone views need space above the funnel](bugs/port/fitted-phone-view-funnel-clearance.md)
- [How To Order was missing from Help when enabled](bugs/port/how-to-order-missing-from-help.md)
- [General Options kept its portrait size after the viewport shrank](bugs/port/general-options-kept-portrait-size.md)
