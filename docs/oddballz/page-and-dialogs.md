# Oddballz: the page and its dialogs

[Documentation](../README.md) | [Oddballz](README.md)

Phone views, the game chooser, the Oddballz page, its menu bar, dialogs, Welcome page, Help, reports, Online Options and browser compatibility. Local Files, backups and persistent storage are in [Oddballz storage and backups](storage.md).

## Phone room views

Oddballz shares the Petz Reframed phone touch bar and room-view controls through
[`browser-mobile-controls.js`](../../web/shared/browser-mobile-controls.js),
[`browser-phone-view.js`](../../web/shared/browser-phone-view.js) and
[`phone-view.js`](../../web/oddballz/phone-view.js). The touch bar offers a
one-shot **Lift / right-click** gesture (`data-touch-mode="lift"`), **Scale to
Screen** / **Native Room**, zoom levels from `100%` to `400%`, and 44-pixel
**Backup** and **Full screen** icons (`[data-mobile-files]`). The view choice is
saved in Oddballz's own preferences (`oddballz.phone-room-view`).

Scale to Screen fits a complete 640 by 480 playpen, leaving space above the Shelf
for returning a held creature to the funnel.
Native Room adapts the playpen boundaries to the available area, retaining the
original minimum size on smaller screens. Rotation updates that layout, placing
the touch bar below the playpen in portrait and in a `148 px` side column in
landscape. Zoom changes the displayed canvas size without resizing the
simulation or allocating a larger game framebuffer.

Two-finger pinch-to-zoom and two-finger panning move and scale the zoomed
playpen directly without requiring a separate pan-mode toggle, while retaining
Oddballz's two-finger tap lift when the fingers stay within the gesture
threshold and **Show Phone Controls** in Debug Options. Changing the view
releases held gameplay input before moving the canvas. The touch bar is hidden
on desktop layouts unless enabled in Debug Options.

Focused component checks cover modes, zoom, saved preferences, rotation,
input cancellation and projection through a scrolled canvas in
[`oddballz-phone-view.test.mjs`](../../tests/oddballz/oddballz-phone-view.test.mjs)
and [`oddballz-page-input.test.mjs`](../../tests/oddballz/oddballz-page-input.test.mjs).
Hosted browser checks also cover fitted-view geometry, touch lifting and funnel
return, saved-profile reload, and menu bounds. Physical-phone acceptance and
browser coverage of switching modes and zoom levels remain pending.

## The chooser and the Oddballz page

With [`PETZ_GAME_CHOOSER`](../setup/deployment-menus-and-routes.md#game-chooser) on (the default) the site
serves the pages below. Petz 5 is at `/petz/` in either setting.

| Address | Page |
| --- | --- |
| `/games/` | The [chooser](../interface/page-and-windows.md#the-game-chooser), with tiles that lead to `/petz/`, `/oddballz/` and `/babyz/` |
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
rewrite is the address of the hidden-page ticker worker.

**The Oddballz page** (`web/oddballz/index.html`) is the game page Petz 5 has, made by the same code (with
no title area, and the same loading). Its title and icons and the server's headers (the
same Content-Security-Policy and cross-origin isolation as Petz 5's page) are its own; the rest is shared:

| Part | Code (both games) | Oddballz's own |
| --- | --- | --- |
| The cream page, the column, the game view and the 1024 by 768 game area shown from row 26 down | `createBrowserGameFrame` in `web/shared/browser-game-page.js` (moved out of `web/petz/native-application-page.js`, which now calls it) | the frame's fill mode (`fill:true`: Oddballz always uses the full size its browser window has): no column, width limit or margins, the page is the browser window (100dvh) and the game area fills it, still starting 26 rows above the game view. `#oddballz-window` (menu bar, then the playpen's box) is put in it from row 26 down: the bar is the window's top edge at full width and the stage is everything below it |
| The start button: the game's icon on a raised key over the middle of the game area | the same function and its sheet (`.run-button.run-icon`, moved from `web/petz/style.css`; the picture is `--run-icon`, Petz 5's by default) | the icon `/oddballz/icons/icon-192.png` |
| The loading picture and progress bar, in the button's place | the same function (`loadingPicture`, `loadingTips`, `customLoading` and `setLoading`) | `/oddballz/loading.jxl` (or a custom logo ticked in **File > File Manager > Loading Screen** through [`browser-loading-picture.js`](../../web/shared/browser-loading-picture.js)) with the progress bar inset in the purple band above its border, showing Oddballz Reframed starting tips from [`browser-loading-tips.js`](../../web/shared/browser-loading-tips.js) while `onProgress` advances the yellow fill |
| Notices over the game | `createBrowserGameStatus`, same module | saved-data failures and an unavailable saved background, 12 seconds each |
| The fit to a window narrower than 1056 pixels | `web/shared/browser-mobile-layout.js` (moved from `web/petz/`) | not used: in fill mode the playpen follows the window's size itself, on a phone too (the stage is the screen below the bar) |
| The failure window (the crash popup) | `web/shared/browser-crash-dialog.js` (moved from `web/petz/`), made with its report by `web/shared/browser-recovered-error-report.js` | the page's sentence with the reason, and Oddballz's report with Copy, Download and Send ([Reports and Online Options](#reports-and-online-options)) |
| The calm window for an error the page recovers from (port addition) | the same module's calm form and `web/shared/browser-recovered-errors.js` ([the page and its windows](../interface/page-and-windows.md)) | opened by an uncaught error or unhandled rejection outside the playpen's own updates, which go on; Petz 5's sentence that the game went on, with Oddballz's report and the same Copy, Download and Send; its X closes it |
| The menu bar on the game's top edge | `web/shared/browser-application-menu-platform.js` | its content (below) |

**States** (`mountOddballzPage` in `web/oddballz/app.js`). On page open, Oddballz automatically starts loading (`autoStart: true`): the full-window frame shows the 22-pixel top menu bar over the `#285b60` backdrop with the centered loading picture and Oddballz Reframed starting tips on the progress bar while `mountOddballzPlaypen` loads the bundle and builds the playpen. Sound output wakes when allowed by the browser or on the player's next press. The loading frame disappears once the playpen is up. A start or a running playpen that
fails opens the failure window with the reason (the note in the game window stays as it was), while a server without the
Oddballz art says so in the game window and opens no failure window.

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
  ([File → Backup and Restore](storage.md#file--backup-and-restore)). Oddballz keeps its Windows menu keys on top of the shared bar (Petz 5's bar has none):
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
  two drop-downs differed in a narrow window (taller rows on Petz 5's).
- **Wording.** A row both games have is worded as Petz 5's is, and a row that opens a dialog ends in
  three full stops: Saved Photos is Picture Gallery... (the catalogue's `picturePicker.gallery`; its control key is
  `menu.file.picture_gallery`, as Petz 5's), Local Files... is Petz 5's row with its text (`menu.file.localFiles`), and
  Cleanup Playpen is Cleanup (`menu.options.cleanup`; the dialog keeps its original title). The other rows keep
  the original's captions.
- **Narrow windows.** The bar keeps its text size and is as wide as the window. The playpen below it follows the
  window (the page's fit of Petz 5's fixed window is not used). The 44-pixel menu rows of a window narrower than
  1056 pixels are the shared frame's. While phone controls are active, the download icon and the Full screen icon move
  to 44-pixel buttons on the shared touch bar, matching Petz 5 and Babyz.
- **Shown or hidden.** The Shelf's gear shows or hides the bar with Petz 5's switch, and the browser keeps the choice
  for the next start ([The Shelf's gear](#the-shelfs-gear)).

**Sound Options** (the same as Petz 5's, with the sliders that apply here). Options > Sound Options... (command 61603, the port's own number; its letter is S) follows General Options, where Petz 5 has it, and opens Petz 5's panel, by the same code:

| Part | Code (both games) | Oddballz's own |
| --- | --- | --- |
| The panel window, its sliders with the trackbar wheel, Mute, Mute when the game is in the background, OK, Cancel, Help and the title-bar X | `web/shared/browser-options-panels.js` (the panel core and the Sound panel, moved out of `web/petz/browser-options-panels.js`, which now gives it Petz 5's categories and its Keybind, Hosts, Cheat and Debug panels as builders) and `web/shared/browser-trackbar-wheel.js` (moved; `web/petz/browser-trackbar-wheel.js` exports it) | `bindOddballzSoundOptions` in `app.js`: the panel in the game area, the categories below |
| The levels: a master gain with Mute and one gain for each category under it, kept as JSON | `createBrowserSoundOutput` in `web/shared/browser-sound-output.js` (moved out of `web/petz/browser-sound-options.js`, which calls it with Petz 5's six categories and key) | three categories, key `oddballz.sound-output` (through `oddballzPreferenceStorage` in `storage.js`) |
| Mute when the game is in the background | `createBrowserBackgroundMute`, same module | key `oddballz.petz-port.background-mute` |
| A game's own check boxes after those | the Sound panel's `checks` (Petz 5 gives none) | Mute intro, key `oddballz.sound-intro-mute` (`createOddballzIntroMute` in `app.js`, on by default), and Mute Oddballz in their eggs, key `oddballz.sound-no-creature-mute` (`createOddballzNoCreatureMute` in `app.js`, off by default); their gains are Oddballz's own, in `shelf-sound.js` |

The sliders are Master volume and the three kinds of sound the playpen has, under Petz 5's category keys: **Oddballz volume** (`pets`), **Toys and effects volume** (`effects`) and **Music volume** (`music`). Petz 5's Ambience, Interface and Mini-games have no Oddballz sounds and are not shown. The kind of a sound is the place of its file, read when the HMI loader takes it (`shelf-sound.js`, `loadSample`): an egg's own sound table has the root `.`, so a path under it is the Oddball's (its voice and the sounds it makes, the shared growth, eating and bump recordings its table names among them); the Pop Box plays from the songs folder (stock tunes and added songs); every other file is the shelf's, a toy's or the food's (Grubz and eyes included). Each mixed sample is connected to its kind's gain instead of the context's destination (`createOddballzMixerDevice`'s `destinationFor`); the single Wave slot, the fallback of a machine without mixing, has the master alone. What the program admits, queues, mixes and stops is unchanged: the gains come after the devices. The context is made at the start button's press; before that, and on a page whose context was refused, the panel still reads and keeps the levels. A browser that denies storage applies them for the visit. A page without Web Audio has no Sound Options row.

**Play Sound Effects is no longer a choice.** The original's General Options box (dialog 613 control 10064, in the group Sound Effects) is the Shell word +432, which the sound admission reads before it starts any sound (`sound-admission.js`, `1018:1580`), kept as profile row 0x2b. It was briefly placed in Sound Options, where it stood beside the levels and Mute and said the same thing a third way. It is now in neither dialog: the word is always set in the port (the program starts its sounds; how loud they are, and whether they are heard, is Sound Options' levels and Mute), `createOddballzWorld` no longer reads row 0x2b, and the shared panel's hook for a game's own check boxes (`soundChecks`) was removed, since nothing used it any more (a smaller one, `checks`, came back later for Mute intro and Mute Oddballz in their eggs, below). A player who had the box unticked is not left with a silent game and no switch to see: when the playpen starts and finds row 0x2b kept as 0, that choice is turned once into Sound Options' Mute (written through the output's own kept levels, `oddballz.sound-output`, before anything else), the word is set and the row is written back as 1 (`retireOddballzSoundEffectsChoice` in `app.js`). From then on Mute is the player's visible switch; unmuting is kept and nothing mutes again. A browser without kept levels or Web Audio has no output to mute and simply gets the word set. This is a port decision: the original keeps the box.

**Mute intro and Mute Oddballz in their eggs.** Sound Options has two Oddballz check boxes after Mute when the game is in the background; Petz 5's panel has neither. **Mute intro** is on by default and kept as `oddballz.sound-intro-mute` (through `oddballzPreferenceStorage`); **Mute Oddballz in their eggs** is off by default and kept as `oddballz.sound-no-creature-mute`. Together they split the in-egg Oddball sounds (the Oddballz slider's: files of an egg's own sound table, root `.`) between the opening of a visit and play afterwards. While **Mute intro** is ticked, an in-egg Oddball sound is not heard when it starts during the playpen's opening twelve-slot tray greeting (`initializeOddballzTrayVoices` in `cat-sound.js`, `crate.startupVoices`, until that opening walk finishes, an egg is taken out, or a tray arrow turns the crate) or while the Welcome window (`#oddballz-welcome-dialog`) is open over the playpen. Once both are over, in-egg Oddball sounds follow **Mute Oddballz in their eggs** alone (which mutes the random Oddballz noises that play during gameplay while no Oddball is in the room; an earlier version bundled the opening intro into that one box, and its first version silenced the whole output). Everything else is heard as without either box: the shelf, the toys, the food, the hand, the funnel, the Pop Box's tunes, and every sound of a creature from its hatch until it is back in its egg.

What those two boxes silence. With every egg in the crate the original lets the eggs call from the tray: `10e0:0bea` (the Cat's +228; `tickOddballzTrayVoices` in `cat-sound.js`) runs each update while no egg is out. At start-up, and again after a tray change, it walks the twelve slots once, an egg laughing one time in two (ids 176 or 177, or at start-up its new-egg greeting 214 to 219); afterwards, one update in 101, a random slot's egg laughs. Each is played by `10e0:0dd6` (`playOddballzEggVoice`), which puts that egg's own table on the Cat's sound owner, so the file is of the Oddball kind. **Mute intro** covers the start-up walk and any tray voice started while the Welcome window is still open; **Mute Oddballz in their eggs** covers the later random tray laughs, tray-turn walks during play, and anything else the creature's table sounds from inside an egg that is out (carried or wobbling; the wobble itself has no sound). "In its egg" is one word of the game, the creature's local state `inEgg` (`oddballzCatInEgg` in `states.js`). A state's leaving handler runs before that word changes, so the sounds of the return itself (the funnel's closing sound) are still heard, and the hatch starts in `exitEgg`, so it is heard.

**With several creatures** the question is asked of the whole playpen: the in-egg gains are used only while every creature made is in its egg (`inIntro()` of `createOddballzIntroMute` and `inEgg()` of `createOddballzNoCreatureMute` both go over `world.allUnits`), which is what the boxes are for: the noises of a playpen with no creature in the room. A first version asked the first creature alone, the world's own Cat. With the box ticked, the first creature back in its egg and others still out, every creature was then silent until the first was out again, while the toys and the shelf went on sounding. Nothing of the game's own sound code was involved: each creature's sound table and the served voice files were as they should be, and only the output's choice of gain was wrong. One creature is asked as before. One thing follows from the rule and is accepted: the take-out voice of a further egg, taken while another creature is out, is heard (it is silenced when it is the first egg out, as with one creature).

Sound Options keeps changes on OK, X and Escape. Only Cancel puts them back ([Leaving an options panel](../interface/README.md)). A change writes only the level that was moved (or Mute), and Cancel puts back only what was changed in Sound Options: a Music volume set in the Pop Box panel meanwhile is kept unless Sound Options changed it too (see Sound Options in [Interface](../interface/README.md)). Both Oddballz boxes are output only (`createOddballzPlaypenWaveOutput` in `shelf-sound.js`, options `introVoices` and `eggVoices`; the choices are `createOddballzIntroMute` and `createOddballzNoCreatureMute` in `app.js`). The mixer already connects each sample to the gain of its kind; an Oddball sample that starts during the intro while every creature is in its egg is connected to the intro gain in front of that kind's, and one that starts after the intro while every creature is in its egg is connected to the in-egg gain, each 0 while its box is ticked and 1 otherwise, so either box works at once on a voice already sounding in its phase and a voice that started muted does not come back in the middle when the Welcome window closes or an egg hatches. No other sample ever passes either gain. The single Wave slot, the fallback of a machine without mixing, has no gains of its own: there the output is told the kind of the file the program read into the slot (`resourcePlatform`), and an in-egg Oddball sound during the intro or during play is not sounded while its own box is ticked; the slot falls silent, as it does when any new sound takes it, and the program gets the same answer. The game starts, queues and stops every sound as it does without the boxes, nothing of the game reads them, and the random stream does not move. The panel takes the boxes through `checks`, a list of a game's own check boxes (`{labelKey, enabled(), set(value)}`) that the shared Sound panel puts after the background mute: set at once, put back by Cancel, kept by the X and Escape, as the background mute is. Petz 5 passes none. `web/shared/browser-sound-output.js` is unchanged.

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

**Saving in a hidden page.** The leave-time checkpoint at `visibilitychange` to hidden is unchanged (a hidden page may be discarded). Because the game now goes on there, every profile write made while the page is hidden is an immediate one as well, and the ticker asks for the checkpoint again every 60 seconds of hidden time (`checkpointHidden`); nothing is written at each update. As in Petz 5, the panel's Cancel puts the box back to what the panel opened with; its close box and Escape keep it. Limits: a native file picker or the browser's own dialogs still take the window's focus (the hand lets go; the game and its sounds go on); a browser may still refuse to start audio in a tab that never had a press.

Checks: `tests/oddballz/oddballz-sound-options.test.mjs` (the shared modules, the routing of each kind, kept levels, the panel on a small document model, the background mute with the real shared stage, the retired Play Sound Effects choice becoming Mute once); `oddballz-frame-buffer.test.mjs` (a hidden page's updates on the ticker at the game's rate, nothing on the canvas, no burst on return); `oddballz-page-input.test.mjs` (the ticker's worker, its fallback and its end; immediate writes and the repeated checkpoint while hidden); `oddballz-sound-owner-stop.test.mjs` (the sound's word set while the pointer is not active). No browser step was added for the background: a headless check cannot really hide a tab or unfocus a window, so that is left to a person's ear; Petz 5's own tests are unchanged (`tests/petz/browser-sound-options.test.mjs`, `browser-options-panels.test.mjs`, the cheat panel tests).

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
[Oddballz keeps its own data](storage.md#oddballz-keeps-its-own-data). The playpen saves creature profiles, tray state, Egg Info edits and camera photos in Oddballz browser storage.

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
([what Oddballz keeps](storage.md#what-oddballz-keeps-between-visits)). The bar is shown as kept from the moment it is bound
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
([the shared layout](../interface/page-and-windows.md#the-layout-petz-5-and-oddballz-share)): gray face, caption bar with the title and a close button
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
page's full screen is the same playpen, with no logo mode), and the port's four groups are added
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

Not verified: Firefox drawing of the scroll bars (range inputs are styled for Chromium and Safari, as in Petz 5's panels).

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

Checks: `tests/oddballz/oddballz-general-options.test.mjs`, and the binder tests that change a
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

**What Petz 5 does.** Its Welcome page is the original game's first startup page (Intro dialog 2006), opened inside the
loaded room right after the loading splash hides and the first scene frame is drawn, while `WM_TIMER` keeps updating
the room behind it (`PETZ_SKIP_PREGAME=true` advances past it automatically). The port changed the page: larger, its Help button's place given to the port's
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
- **The playpen runs behind it.** Both Petz 5 and Oddballz open Welcome inside the loaded game once the loading splash
  ends, while the room or playpen updates behind it. Petz 5 runs its native modal Intro dialog on the task driver's
  `keepTimer` loop, whereas Oddballz opens its page-owned `<dialog>` with `show()` like every Oddballz dialog
  ([no menu or dialog stops the playpen](#no-menu-or-dialog-stops-the-playpen)), so the menu bar stays interactive too.
  On a first start the eggs are in their crate and nothing happens that the page would hide.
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

## Browsers

**What has been run.** Every automated Oddballz browser check uses Chromium (Edge on the development PC, Playwright's Chromium on the hosted runners); the `oddballz` browser job also installs WebKit for the phone Info taps. Before the step below no automated check ran Oddballz in Firefox: Petz 5 had a Firefox start in the publisher (`deploy/check_browser.py --browser firefox`, [ci.md](../setup/ci.md)), and the Oddballz image check (`deploy/check_oddballz_image.py --browser`) launched Chromium only.

**Firefox in the hosted image check.** `deploy/check_oddballz_image.py` takes `--browser-name chromium|firefox` (Chromium is the default; `--disable-gpu` goes to Chromium only), and the container workflow runs the start in Playwright's Firefox right after Chromium while the image has the chooser on: chooser, start button, Welcome page, first stage, Walret taken out, hatched, carried, and its visit saved. It blocks publication. On a failure the check prints the browser version, page and console errors, failed requests, workers, canvas attributes, dialog text and status lines into the job log (`failure.png` and `failure.txt` are written inside the temporary `/out/oddballz-firefox` folder and removed after the job without uploading artifacts).

**Hardening on the load path.** From the page's start to the first frame, the code uses no `OffscreenCanvas`, `createImageBitmap`, WebCodecs, `SharedArrayBuffer`, `Atomics`, Cache Storage or audio context before a press. It relies on module workers with `import()`, Web Locks and constructed style sheets, with fallbacks for `fontBoundingBoxAscent`, `navigator.userActivation` and `dvh`. In production Oddballz is bundled into the versioned release alongside Petz 5 ([Loading and refresh caching](../setup/docker.md#loading-and-refresh-caching)); on the development server its picture keeper starts `shared/browser-picture-keep-worker.js` as an unbundled module worker. To keep startup resilient across browsers:

- **Picture codec worker (`shared/browser-picture-keep.js`, shared across games).** The worker posts `{ready: true}` once its modules have run. Before any worker has started on the visit, a worker that cannot be created, fails to load or run, or says nothing within 8.5 seconds falls back to decoding on the calling thread for the visit, with one console warning, and a codec start error (`error.start`) also ends workers for the visit. Once a worker has started, a worker that later stalls at startup or dies retries just that job on the calling thread while workers remain in use, turning the event loop via `MessageChannel`. A slow worker that started keeps the 120-second deadline.
- **Web Locks.** A browser that refuses `navigator.locks.request()` or lacks `request` falls back to in-tab locks with one console warning.
- **Transfers (`oddballz/bundle.js`).** The manifest and each bundle file retry up to twice (0.4 s and 0.8 s) on network failures or HTTP 408, 429 or 5xx, naming the file and reason on failure. A 4xx or hash mismatch is never retried.
- **Saved rows (`oddballz/storage.js` `readCreatureProfiles`).** Unreadable rows in `oddballz.game.v1` are skipped with a console warning while keeping their defaults without deleting or overwriting the row. A database of a newer version shows the "Saved progress is unavailable" notice and opens the playpen.
- **Text metrics (`oddballz/text-tips-canvas.js`).** Non-finite font metrics fall back to proportions of the font's pixel size with one console warning.
- **Failure reporting.** A startup failure opens the failure window with the error's name, message, stack and first cause cleaned of local paths (`oddballzFailureReport`, [Reports and Online Options](#reports-and-online-options)).

**Known differences that do not stop the playpen.** The dialogs' scroll bars are range inputs styled for Chromium and Safari. Firefox's fingerprinting protection (private windows, strict tracking protection) can add noise to canvas read-backs; only the hint strip and the tray number are read back from a canvas, so their glyph pixels can differ there.

## Bugs

- [Desktop icons used a different frame from Petz](bugs/port/desktop-icon-frame.md)
- [Fitted phone views need space above the funnel](bugs/port/fitted-phone-view-funnel-clearance.md)
- [How To Order was missing from Help when enabled](bugs/port/how-to-order-missing-from-help.md)
- [General Options kept its portrait size after the viewport shrank](bugs/port/general-options-kept-portrait-size.md)
- [Compact Shelf buttons could not open Help or Egg Info](bugs/port/compact-shelf-help-and-egg-info.md)
- [The compact Shelf window-size button did not respond](bugs/port/compact-shelf-window-size.md)
- [A stationary touch could lift a creature through Help](bugs/port/stationary-touch-lift-through-help.md)
