# The Playpen

[Documentation](../../README.md) | [World](README.md)

The Playpen is the empty room of Petz 4, which the port brings back beside the rooms of Petz 5 (port addition): a Go
To row, a room that holds nothing but the pets, their toys and a wallpaper, and the Playpen Wallpaper group of General
Options that chooses the wallpaper. The page says what each original program has, how the port puts them together and
what is left for later stages.

Petz 5's code also calls whatever room the pets are in a playpen, as in the Case's CleanUpPlaypen (`4e2f70`) and the
pets' part of SaveGlobals (`47a1b0`). This page is about the room of that name. What a player reads about it is the
Help's [Playpen page](../../../web/content/help/playpen.md).

## What the original programs have

**Petz 4** has the room. Its InitOberon (`4c8b70`) builds an Area_Playpen (constructor `4ac720`, vtable `5999b8`), a
base Area with these overrides:

| Petz 4 slot | Routine | What it does |
| --- | --- | --- |
| `+c4` RealInitArea | `4ac8a0` | Names the room "Playpen" (`60db68`), then runs the base Area's `4a8840`. |
| `+100`, `+104` RealGoToArea, RealExitArea | `4ac920`, `4aca00` | The base Area's entry and exit. Around them a maximized game window is put back to its normal placement (`IsZoomed`, `SetWindowPlacement`). |
| `+40` UsesBackground | `48e4e0` | True, so the base Area's LoadBackground (`4a89a0`, `+44`) loads `\Resource\Wallpaper\%s` (`61a058`) of the stored name and gives it to the stage's tile port. |
| `+ac` DoPhysics | `4accf0` | The sprite's own 2D physics (`+2c8`). |
| `+a0` GetHasClimbableWalls | `48e4e0` | True: cats climb the room's edges. |
| `+ec` GetMaxWindowSize | `4acac0` | Each side at most the work area (Shell `+29c..+2a8`). |
| `+f0` AdjustMaximizedOrigin | `4acb30` | The work area's corner. |
| `+b8` | `4acd00` | String 7860, the room's tip text. |

It also keeps the game window's own place in that room: MoveMyWindow (`4acb70`), ShowMyWindow (`4acc40`),
AdjustNormalOrigin and HandleWindozMessage, with the saved option "Playpen's AreaRect". Menu 122 has the row "Playpen"
(command 11018, `0x2b0a`) directly above Desktop (11019).

Petz 4's General Options (dialog 128) shows the Playpen Wallpaper group. Its WM_INITDIALOG lists every
`\Resource\Wallpaper\*.bmp` (`60e3c0`), sorts the names without regard to case, adds "Logo" (string `0x1b5a`) as the
last row and gives the scroll bar its range and row (`SetScrollInfo` with `SIF_RANGE | SIF_POS` at `40cd10`). The
preview (`40c140`) draws the row's file, or bitmap 508 for "Logo", at its own size (`PaintDIBToDlgItemHANDLE` with
stretch 0). WM_HSCROLL goes to the helper `40bea0` with a page of 4, whose page cases run on into the line cases, so a
page moves five rows. A file row's name keeps its ".bmp", which LoadBackground's format takes whole. The name "Logo"
matches no file, and LoadBackground's catch (`4a8a45`) loads bitmap 508 and stores "Logo" again.

**Petz 5** keeps most of it, without the room:

- Area::LoadBackground `4ae1b0` (Area `+9c`, called by the base Area's entry) asks `+fc` (UsesBackground). When it
  answers true it loads `\Resource\Wallpaper\%s.bmp` (`6475f0`) of Shell `+3f4` with LoadBMP `4361b0(path, 0, 1, 1)`
  into a local Petz5Filmstrip and gives it to XStage::LoadTilePort `48df40` on the stage (`668e30`), which the frame
  drawing repeats over the window. Its catch (`4ae253`) clears the error, loads bitmap 508 and stores "Logo"
  (`0x1b5a`) in `+3f4`. Every Area table of Petz 5.exe answers `+fc` false (`4b2670`), and DownloadArea, the base of
  the room modules, has a LoadBackground of its own (`4ada30`), so no room of Petz 5 shows a wallpaper.
- Dialog 128 keeps the group (group `0x52f`, scroll bar `0x3fc`, name `0x3fe`, preview `0x405`), but WM_INITDIALOG
  searches for `logo.bmp` only and hides the group ([the quirk](../original-game/quirks-world-and-interface.md#the-wallpaper-chooser-is-hidden-but-still-runs)).
  OK (`40b9d0..40baf4`) still copies the row into Shell `+3f4`, checks a changed row other than "Logo" for an 8-bit,
  one-plane bitmap (message `0x1b`, string 5626, which puts the opening row back), runs SaveGlobals and then calls the
  current Area's `+fc` and `+9c`. The steps are on the [General Options page](../interface/options-windows.md#the-port-of-the-dialog).
- Shell `+3f4` is the stored option "Playpen Wallpaper": the start sets it to "Logo" (string `0x1b5a`) and then reads
  the option, and SaveGlobals (`479ed0`) writes it. The port starts it with "Plain" instead
  ([the wallpaper](#the-wallpaper)).
- The installation has 61 wallpapers in `Resource\Wallpaper`, every one an 8-bit picture, and Petz 5 Rez.dll has the
  room's Go To icon, `ICON_PLAYPEN`.
- Menu 122 has no Playpen row, and Oberon::Init (`4ccac0`) builds no Playpen.

## The room

The port's Playpen ([native-playpen-area.js](../../../web/petz/native-playpen-area.js), its tables in
[native-playpen-area-tables.js](../../../web/petz/native-playpen-area-tables.js)) is Petz 4's Area_Playpen rebuilt in
Petz 5's Area slot layout. It is a base Area (the base Area's `0xaf4`-byte storage and constructor) with Petz 4's
overrides at their Petz 5 slots:

| Petz 5 slot | The Playpen | Petz 4 |
| --- | --- | --- |
| `+30` RealInitArea | Names it "Playpen", then the base Area's `4ad790`, which registers it with Oberon and loads the toys kept under its name. | `4ac8a0` |
| `+78`, `+7c` RealGoToArea, RealExitArea | The base Area's `4aefd0` and `4af3c0`, with the stage hook (below) around them. | `4ac920`, `4aca00` |
| `+fc` UsesBackground | True. | `+40` |
| `+9c` LoadBackground | Petz 5's own `4ae1b0` ([the wallpaper](#the-wallpaper)). | `4a89a0` |
| `+a4` DoPhysics | The sprite's 2D physics (`+2c4`), as on the Desktop and in the Screen Saver. | `4accf0` |
| `+4c` GetMaxWindowSize | Each side at most the work area, the body of Area_Transitory's `4b1f70`. | `4acac0` |
| `+60` AdjustMaximizedOrigin | The work area's corner. | `4acb30` |
| `+ec` GetHasClimbableWalls | False, the base Area's answer ([not in the port yet](#not-in-the-port-yet)). | `+a0`, true |

Every other slot is the base Area's: room mode 2 (`+54`), the Case and the pets come along (`+3c`, `+40`), HidePetz
and MovePetz (`+80`, `+84`), the base update (Area::RunUpdate), the world boundary (`4aeab0`, the client and 200 pixels
more on each side), ShowWind (`4ae970`) and the Go To icon (`4aed60`). The sites of the port that list Area classes
take the Playpen for a base Area. A slot the Playpen does not answer is an explicit failure ("Unknown Playpen Area
slot").

Oberon::Init builds the Playpen after the Desktop's Area (Area_Transitory), as Petz 4's InitOberon builds it, and
before the custom scenes load (`4ce860`). It has no `.env` file and no module: what it needs is in the start bundle,
so the load on demand ([asset store](../../../web/petz/native-asset-store.js)) has nothing to wait for when the
game goes there. A start in the Playpen with rooms loaded on demand also fetches the Editor's files, because the store
takes a saved room name that is no room of the catalog for a custom playscene. Nothing else follows from it.

**The stage hook (port design).** Petz 4's entry and exit put a maximized game window back to its normal placement,
which has no meaning in the browser. In their place the Playpen's entry calls `world.setNativePlaypenStage(true)`
before the base entry, and its exit calls `world.setNativePlaypenStage(false)` after the base exit. The browser
application answers it with the stage service, which sizes the stage to the page
([a Playpen the size of the page](#a-playpen-the-size-of-the-page)). Without that host service the Playpen keeps the
size of the other rooms.

## Go To

Port addition. [native-goto-menu.js](../../../web/petz/native-goto-menu.js) puts Petz 4's row into menu 122 as
`408db0` builds it: before the template loop, a string row "Playpen" with command 11018 goes in directly above Desktop
(11019), so the loop takes it as a row of the template. It gets its label through the translation kit, its icon and
the drawing of the other rows (`407540`). The icon is the base Area's (`4aed60`), `\Art\Sprites\Area\Icon_Playpen.bmp`,
which is the `ICON_PLAYPEN` bitmap of Petz 5 Rez.dll ([native-oberon-menu-bitmap.js](../../../web/petz/native-oberon-menu-bitmap.js)).
The row is disabled while the Playpen is the current room (`409a20` compares the room's name with each row's text).
Its command arm in `4046b0` ([native-application-menu-command.js](../../../web/petz/native-application-menu-command.js))
queues the Playpen through SetArea (`4ceb10`), as the Adoption Center and Editor rows do.

The browser leaves the Desktop row out, so the Playpen row stands alone after Custom Scenes, between two separators.
Its deployment keys are `goto.playpen` and `command.11018`
([deployment settings](../../setup/deployment-settings.md)).

## The wallpaper

The base Area's entry calls `+9c`. The Playpen answers it with Petz 5's own LoadBackground `4ae1b0`, unchanged but for
the Logo: `\Resource\Wallpaper\<Shell +3f4>.bmp` goes into the stage's tile port, which the frame drawing repeats over
the whole room. The Logo wallpaper is 170 by 170 pixels, Plain 32 by 32, most others 128 by 128.

**Plain with nothing stored (port deviation).** A game with no stored "Playpen Wallpaper" starts with the Plain
wallpaper, the plain grey tile, and the scroll bar of General Options starts on its row (row 41 of 61). The original
starts with "Logo" ([native-shell-startup.js](../../../web/petz/native-shell-startup.js) writes "Plain" where the
original loads string `0x1b5a` before the read). The plain tile is the project's choice of a quiet floor for an empty
room that can now be as large as the page. Logo stays the last row of the list, a stored choice is kept as it is,
and Logo stays the wallpaper shown for a missing or unreadable file (the catch below) and the row General Options
chooses for a name it does not know.

The [File Manager](../../interface/local-files.md) can hide wallpapers from both passes of the General Options list.
Disabling the selected wallpaper temporarily shows Logo and preserves the saved name across restarts.
The Playpen updates immediately. The editor's Test Pen keeps its own background.

Two port choices make Petz 5's routine fit Petz 4's chooser:

- **The stored name has no ".bmp" (port design).** Petz 5's format adds ".bmp" to `+3f4`, while Petz 5's OK step,
  like Petz 4's, would store a file row with its ending. The port stores a row's name without it, so `4ae1b0` runs as
  it is. A stored "Autumn" opens `\Resource\Wallpaper\Autumn.bmp`, and a file whose name ends in ".BMP" (Blue Dogz) is
  found, as Windows finds it, without regard to case.
- **Logo.bmp instead of bitmap 508 (port deviation).** Bitmap 508 is not among the application's resources. The catch
  loads `\Resource\Wallpaper\Logo.bmp` in its place, the same picture (their JPEG XL forms in the asset tree are
  identical), then stores "Logo" as the original does. The preview shows the "Logo" row from the same file.

The 60 wallpapers other than Logo.bmp join the start bundle's files beside it
([native_application_resources.py](../../../server/petz/native_application_resources.py)) and travel as JPEG XL forms,
as the bundle's other loose pictures do ([shipped pictures](../../formats/jpeg-xl-pictures.md#shipped-pictures)): about
370 KB of JPEG XL for 730 KB of bitmaps.

## Playpen Wallpaper in General Options

Port addition. [native-general-options.js](../../../web/petz/native-general-options.js) gives Petz 5's dialog 128 the
group as Petz 4 shows it:

- **The rows.** WM_INITDIALOG makes Petz 4's search (`*.bmp` in place of `logo.bmp`) and passes over Logo.bmp in both
  of its passes, so the rows are the other 60 files sorted without regard to case, then "Logo", 61 in all. The row
  whose name, without its ending, equals Shell `+3f4` is chosen, or "Logo" when none is.
- **The scroll bar.** In place of hiding the group, the scroll bar gets Petz 4's `SetScrollInfo(SIF_RANGE | SIF_POS)`:
  the range 0 to 60 and the chosen row. Its WM_HSCROLL is Petz 5's own helper `409fd0` with a page of 4, so Page Up
  and Page Down move five rows, as in both originals
  ([the quirk](../original-game/quirks-world-and-interface.md#the-hidden-wallpaper-scroll-bar-pages-one-row-too-far)).
- **The preview** (`40a910`) draws the row's file at its own size, centred and cropped (stretch 0, Petz 4's
  `40c140`), where Petz 5 stretches bitmap 244. The name under it is the row's name without its ending, in lower case
  with a capital first letter, as both originals write it.
- **Each scroll applies at once (port design),** like every option of this window: a scroll that changes the row
  stores the name in `+3f4` and its option "Playpen Wallpaper" (`saveShellOption` in
  [native-application-settings-save.js](../../../web/petz/native-application-settings-save.js)), then, when the
  current room is the Playpen, asks its `+fc` and `+9c` as OK does, so the room changes with the preview. Cancel puts
  back the wallpaper the window opened with, and reloads the room's. The X, Escape and Enter keep the choice, and OK's
  own step stores it once more.
- **The 8-bit check.** OK still opens a changed row other than "Logo" and reads its header (OpenDIB `43c990`, DibInfo).
  Every wallpaper the game ships is an 8-bit, one-plane bitmap, so the message `0x1b` stays an explicit boundary until
  players can add wallpapers of their own.

[browser-general-options-extension.js](../../../web/petz/browser-general-options-extension.js) uses Petz 4's dimensions for the
wallpaper group (92 by 114 dialog units), its preview (76 by 60) and its scroll bar (76 by 17).
The scroll bar is named by the group's title for assistive
technology, tells the wallpaper's name as its value, and takes the mouse wheel anywhere inside the Playpen Wallpaper
group (the group box, preview, scroll bar and name). On a phone the preview is not shown
([browser-mobile-layout.js](../../../web/shared/browser-mobile-layout.js)), because it is painted on the dialog's
client canvas at its template place, which the phone layout does not show. The group keeps its scroll bar and the
wallpaper's name there.

## The classic scroll bar

Port addition. The dialog platform
([browser-intro-dialog-platform.js](../../../web/petz/browser-intro-dialog-platform.js)) draws every ScrollBar control
(class `0x84`) of a dialog template as the classic Windows control of
[browser-classic-scroll-bar.js](../../../web/shared/browser-classic-scroll-bar.js), a shared module that other dialogs
can use: two arrow buttons, the dithered track and the thumb, with the classic edges of
[browser-classic-dialog-style.js](../../../web/shared/browser-classic-dialog-style.js). Before it, such a control took
no input. The control follows the scroll bar as Wine's user32 `scroll.c` reimplements Windows' (its geometry, hit
testing and timing were read there and have not been measured on Windows):

- Each arrow is 16 pixels along the bar, or `(length - 4) / 2` on a shorter bar. Without a page the thumb is 16
  pixels, with one `track * page / (max - min + 1)` and at least 6. A disabled bar has no thumb.
- A press on an arrow sends `SB_LINELEFT`/`SB_LINEUP` (0) or `SB_LINERIGHT`/`SB_LINEDOWN` (1), and a press on the
  track beside the thumb a page (2 or 3). Held, each repeats after 200 ms and then every 50 ms while the pointer stays
  on that part.
- Dragging the thumb, with a mouse or a finger, sends `SB_THUMBTRACK` (5) each time its value changes (Wine sends one
  for every move of the pointer) and `SB_THUMBPOSITION` (4) with the last value on release. A pointer taken far from
  the bar (two widths along it, eight across) puts the thumb back where the drag began. Every release ends with
  `SB_ENDSCROLL` (8).
- A bar with `WS_TABSTOP` takes the keyboard: the arrow keys send lines, Page Up and Page Down pages, Home `SB_TOP` (6)
  and End `SB_BOTTOM` (7).
- Turning the mouse wheel over the bar (or over companion elements bound with `bindWheel`) sends one line per whole
  120-unit notch (`SB_LINELEFT`/`SB_LINEUP` away from the user, `SB_LINERIGHT`/`SB_LINEDOWN` toward the user), with
  partial deltas accumulated as for trackbars ([browser-trackbar-wheel.js](../../../web/shared/browser-trackbar-wheel.js)).
  A horizontal bar accepts horizontal wheel deltas too, taking the larger axis. Ctrl+wheel, a disabled bar and an active
  pointer drag ignore the wheel.
- The dialog moves the thumb with `SetScrollInfo`, which accepts `SIF_RANGE`, `SIF_PAGE` and `SIF_POS` and keeps the
  position inside the range, as Windows does. `EnableWindow` greys the arrows and removes the thumb.

Oddballz lays out its own dialogs, whose sliders are range inputs, and they stay as they are.

## A playscene named Playpen

The Playpen has a name and no file, so a custom playscene could ask for the same name. The port gives the name to the
Playpen:

- **At the start.** The Playpen is registered before the custom scenes load, and `4ce860` loads no scene whose name an
  Area already has, the original's own rule. So a playscene file named `Playpen.env` is not loaded as a second room.
  Nothing removes or rewrites the file: it stays in its folder and in Local Files. Its Custom Scenes row, which Go To
  builds from the file list, then leads to the Playpen, as the original's row does for any file whose name a room
  already has: SetArea (`4ceb10`) takes the first registered Area of the row's name (read in the code, not tested).
  Renamed in Local Files, it is a custom scene again from the next start.
- **New files.** The Editor's Save and Local Files refuse a playscene named Playpen in any letter case, and its "Trn"
  form, as they refuse the name of a shipped room (`isReadOnlyPlayscenePath` in
  [browser-runtime-filesystem.js](../../../web/petz/browser-runtime-filesystem.js), see
  [the playscene check](../interface/file-storage.md#the-playscene-check)).
- **Another letter case (port addition).** `4ce860` compares names byte for byte, so on its own it would load a
  playscene stored earlier as `playpen.env` (or `PLAYPEN.env`) as a second room beside the Playpen, and the two rooms
  would share the stored options of their toys, whose names Windows compares without regard to case. The port's
  `4ce860` ([native-oberon-area-loading.js](../../../web/petz/native-oberon-area-loading.js)) also passes over a custom
  scene whose name is "Playpen" in any letter case. As for `Playpen.env`, the file stays where it is and its Custom
  Scenes row leads to the Playpen. A longer name (`Playpens.env`, `Play pen.env`) is a custom scene as before.

## A Playpen the size of the page

Port addition, after Petz 4's Playpen, which fills a game window of any size up to the work area. In the port the
Playpen's stage is the space the page has for the game, and it follows that space as the browser window is resized.
Rooms keep their fixed 1024 by 768 desktop and their place on the page.

- **The stage rule** (the rule of Oddballz's playpen, [browser-stage-layout.js](../../../web/shared/browser-stage-layout.js),
  which `browserPlaypenLayout` in [browser-mobile-layout.js](../../../web/shared/browser-mobile-layout.js) applies): one
  game pixel per CSS pixel, however large the page, with no zoom. Oddballz draws each pixel larger on a page that holds
  its 1280 by 960 stage twice over (its `zoomStage`). The Petz Playpen gives no `zoomStage`, so its zoom stays 1. The
  stage is a whole number of 4-pixel steps wide, which the Ballz drawing needs, and a page 1 to 3 pixels wider shows
  it centred.
- **The smallest stage** is Petz 4's smallest Playpen window, 560 by 440 (GetMinWindowSizeAbsolute, `+50`), whose
  client is 556 by 390. A smaller page shows that stage scaled down to fit, from the top. As for Oddballz, each
  direction is taken on its own: a page narrower than 560 and taller than 414 keeps its height, and the whole stage is
  shown at the scale its width needs.
- **The logical desktop.** The page shows the desktop from row 26 down, as for a room, so the desktop is the page's
  space and those 26 rows (48 with the menu bar hidden, when the bar's row becomes play area). The work area (Shell
  `+29c`, what SPI_GETWORKAREA answers) and the game window are the desktop. The window keeps its 2-pixel border, its
  caption and its menu bar, so its client is 4 pixels narrower and 50 rows less high than the desktop. The screen
  (Shell `+288`, the desktop canvas) is never smaller than 1024 by 768, the screen Petz 5's screen draw port is made
  for. A larger screen gets new stage surfaces (`48dd40`), as Desktop mode's does.
- **Following the page.** Entering the Playpen applies the stage at once, before the base Area's entry places the toys
  kept there, at the game's start too. A resize of the page, the menu bar's switch or the touch bar's coming and going
  asks the game again. What was asked since the last update is applied once, at the start of the next update (the
  shell timer `404310`, before `402f30`), so the game still updates 20 times a second and no input waits for a resize.
  Leaving the Playpen puts the room's desktop back at once, before the next room's entry, as leaving Desktop mode does.
  A reload that starts in the Playpen (the game was closed there) applies the stage again.
- **Drawing cost.** A larger Playpen is more pixels to draw and to show: at 2560 by 1300 about four and a half times a
  room's. The port keeps one to one with no limit. Measuring it is a to-do of the
  [Playpen checks](../testing/rooms-playpen.md#to-do-the-drawing-cost-of-a-large-playpen).

The page's side is [The Playpen page](../../interface/page-and-windows.md#the-playpen-page), the service
[The stage](../../interface/page-and-windows.md#the-stage).

### A smaller Playpen

Port deviation. When the stage gets smaller, the WM_SIZE of the resize runs FixSpritesOffscreen (`4ce3a0`) as in the
original. Its clip of a toy, AlpoSprite::ClipToPlaypen (`4a83a0`, `clip` in
[native-alpo-draw-point.js](../../../web/petz/native-alpo-draw-point.js)), holds the toy to the room's world boundary,
the client and 200 pixels more on each side (`4aeab0`), and Petz 4 lets a toy at rest stay that far outside until the
Case's Cleanup. In the port, during the Playpen's resize only (`world.nativePlaypenResize`, which the stage service
sets around the resize), the clip holds each toy and each pet to the client itself, as it holds the Case. So every toy
and pet is in view after the Playpen gets smaller. Its entry does the same: the base entry ends in
FixSpritesOffscreen, and during the Playpen's entry (the flag set around it,
[native-playpen-area.js](../../../web/petz/native-playpen-area.js)) that holds each toy kept there and each pet brought
along to the client of the stage just applied. A page smaller than at the last visit, or than at the Close before a
start in the Playpen, leaves no toy or pet out of view. The Case is held to the client as before. The reason is the
port's: a browser window is resized far more often than Petz 4's window was, and a toy left out of sight by a smaller
window could not be reached until a Cleanup.

**Pets.** A pet's place is its sprite rectangle (`+140`, whose middle is the pet's point `+34`), and the same clip,
`4a83a0`, keeps it: FixSpritesOffscreen clips every sprite of the room, pets included, and so does each step a pet
takes (`+38` SetDrawPoint and `+2c` SetDrawRect end in it). The clip moves a rectangle by its overflow on each edge.
So at the two moments the Playpen holds sprites to its client, a resize and an entry, a pet that is outside comes
wholly inside where it fits, as a toy does. A pet larger than the client keeps its left and top edges inside, which
the clip takes last. At every other clip a pet in the Playpen keeps the original's world boundary, the client and 200
pixels more on each side, as in every room: it may walk past the visible edge and stand there, and come back by the
original's own walk back. IfOffscreenThenAnimateOnscreen (Pet `+4e8`, `50b6b0`) acts on a pet wholly outside, once each
time a state is entered (`+4b6c`), from the states that call it (State1 `504250` among them), and a few plans check
`+544` (`528820`, past a 50-pixel inset). So a pet the pull-back put inside may walk out again at once, for example to
a toy the pull-back put in a corner: in two runs of the Playpen's browser check, after a shrink to 800 by 600, both
pets stood against the outside of the client's lower right corner, beside the treat box the pull-back had put there.
That is the original's behaviour, kept. Coming out of the Case or going back into it, a pet walks in from and out to
off-screen as in any room.

Everything else keeps the original's boundary: every other clip of a toy or a pet, and every other room. A thrown toy may still
pass an edge as the original's physics allows, and the 2D physics (`4a9420`) turns back a toy that is past an edge and
moving outwards. So the 200-pixel boundary strands no toy: the resize's pull-back does not use it, and in play it only
gives a moving toy room to turn. A toy put down over an edge stays there, partly in view, as in the original, until
the next resize or the next entry holds it inside.

### Leaving the Playpen

Leaving puts the room's desktop back at once, after the base exit and before the next room's entry: the screen, the
work area and the desktop canvas, and, where the Playpen had grown the screen, new stage surfaces of the room's size,
made as at the game's start (`48dd40` with the same flags). The game window gets back the placement it had when the
Playpen took it:

- **Entered from a room**, that is the room's window, the placement "DownloadArea's AreaRect" gave it. A first start
  makes that record the largest window the work area holds, at its corner (DownloadArea's init and `4aeb10`): 1024 by
  768 with a 1020 by 718 client, the window's 2-pixel side borders inside the work area.
- **At a start in the Playpen**, it is the window as it was created (375 by 300), as at any start.

The next room's entry then places the window as every entry does (MoveMyWindow `4b0bb0`, from "DownloadArea's
AreaRect"), so the room has the window it has after any Go To. The Playpen's own window messages never change that
record. Only the current Area records a WM_WINDOWPOSCHANGED (RealCheckForWindowChanges `4aee50`), the Playpen is the
current Area from its entry to its exit, and it keeps no window place.

The WM_SIZE of the restore runs FixSpritesOffscreen over the Playpen, still the current Area then. It would hold the
Playpen's toys to the room's boundary, or at a start in the Playpen to the created window's, and move a toy of a large
Playpen for its next visit. The port leaves the Playpen's sprites where they are during that restore
(`world.nativePlaypenLeave`, read by the clip in
[native-alpo-draw-point.js](../../../web/petz/native-alpo-draw-point.js)). The Case comes along to the next room,
whose entry holds it to its own client, as every entry does (`4ce3a0` at the end of `4aefd0`).

**At a Close.** Yes in the Close question hides and destroys the game window and posts the quit
([native-application-close.js](../../../web/petz/native-application-close.js)). The world is taken down after the
message loop ends ([native-application-cleanup.js](../../../web/petz/native-application-cleanup.js)), and that is when
the Playpen's exit runs, with Shell `+540` no window any more. The stage service reads the window at each use and uses
it only while it is a window (IsWindow), so this exit puts the sizes back and touches no window, as Desktop mode's
exit then does. No WM_SIZE comes and nothing clips the toys, which are kept where they are for the next start. The
next start enters the Playpen, applies its stage and holds the toys kept there to its client, as above. A stage the
page asks for after the window is gone is never applied, because the game takes no update after the Close's Yes
(Application `+11`). One that found no window during play would apply nothing and be noted in the game's diagnostics
(`native-stage-window-gone`).

### The desktop app

The installed game scales a room to its window. In the Playpen its page fills the window at one to one, as a browser
page does. While the game is there the window keeps at least the smallest stage, 560 by 414 (Petz 4's 560 by 440 less
the 26 cropped rows), and the menu bar's switch changes the stage, not the window. Leaving the Playpen gives the window
the size it had when the game went there, unless the window is maximized, full screen or minimized, and its height then
follows the menu bar as the switch left it. The page tells the app (`/__desktop/playpen/enter`, and
`/__desktop/playpen/leave?menu=hidden` or `visible`, where the window has `__REFRAMED_PETZ_PLAYPEN_WINDOW__`), and
`playpen_window` in [desktop_fullscreen.rs](../../../desktop/src/desktop_fullscreen.rs) keeps the rule.

## Saving and starting in the Playpen

- **Toys** left in the Playpen are kept under its name ("Host Playpen's ..."), as every room keeps its own (Host::Save
  and Host::LoadToyz). The browser's world checkpoint saves every registered Area that the startup cast takes for an
  Area, and the Playpen is one, saved through the base Area's Host.
- **Closing the game** in the Playpen (File > Exit, the game's Close) leaves it through its exit and stores "Playpen"
  as "Oberon's Area" (`native-world-controller-destruction.js`). As for every room, a refresh before the Close stores
  nothing. The next start enters it as it enters any saved room (Oberon::Init's `select`). With no adopted pets the
  first update goes on to the Adoption Center, as from any room.
- **The wallpaper** is the option "Playpen Wallpaper", read at the start.

## Not in the port yet

- **Climbing.** Petz 4's cats climb the Playpen's edges (`+a0` true there). The port's `+ec` answers false, so they do
  not: Petz 5's cat animations have not been run through the climbing plan. It is a later stage.
- **Wallpapers of the player's own** from Local Files are a later stage. The 8-bit message is a boundary until then.
- **The tip text** (Petz 4's string 7860) and **the window's place** ("Playpen's AreaRect" and the overrides that keep
  it) are left out. The browser has no window of the room's own to place.
- **Sending a Vase.** The Vase's room list is built from the room catalog and the custom scene files, so it does not
  offer the Playpen.

## Evidence

- `tests/petz/test_native_playpen_area.py` pins, in Petz 4 (`PETZ4_GAME_DIR`), the Area_Playpen slots and bodies,
  the name, string 7860's push, the menu row above Desktop, the wallpaper formats, the preview's bitmap 508 and stretch
  0, the scroll bar setup and the page step of `40bea0`. In Petz 5 (`PETZ_GAME_DIR`) it pins `4ae1b0` and its catch,
  the `+fc` slot of every Area table and the 8-bit test of OK.
- `tests/petz/native-playpen-area.test.mjs` builds the Playpen in an Oberon and checks its tables, name, registration
  and Host options, the unwinding of a failed base body, its slots and window sizes, entry and exit with the stage
  hook, a start in the Playpen, closing in it, the checkpoint's cast, the world boundary, the walls, the Go To icon
  path, LoadBackground with a found and a missing wallpaper, and the playscene name rule in every letter case.
- `tests/shared/browser-stage-layout.test.mjs` checks the shared stage rule (Oddballz's results unchanged) and the
  Playpen's: large pages, the width step, the menu bar hidden, the smallest stage and a phone's space.
- `tests/petz/browser-native-stage.test.mjs` checks the stage service: entry and exit, the screen floor, resizes
  combined to the next update, Desktop mode unchanged and after the Playpen, the window's client and a room's window
  given back exactly, the shell timer's order, the pull-back of toys, the toys kept on leaving and the worker runtime's
  message, and the window gone: leaving and Desktop mode's exit at a Close, a stage asked for without a window, and the
  next ask going to a window made again, also with the real window platform across the screen's change. It also brings
  a pet wholly inside the Playpen's client at the pull-back, from the two rectangles seen outside the lower right
  corner of a 796 by 576 client, and leaves a pet past the edge at an ordinary clip where the room's boundary allows,
  while a pet in another room keeps the boundary.
- `tests/petz/browser-playpen-page.test.mjs` arranges the page at several sizes, with the menu bar hidden, on a phone
  and in the desktop app. `tests/petz/check_browser_native_playpen_size.py` resizes a real page with two built pets
  and a toy in the Playpen, requires both pets wholly inside at the pull-back of each shrink (also from pets carried
  near each corner and edge first) and at each entry, read by the game as it applies the stage, and compares the room
  after the Playpen, with the menu bar hidden and after a start in the Playpen, with the room read before it
  ([Playpen checks](../testing/rooms-playpen.md)).
- `tests/petz/native-shell-startup.test.mjs` checks the Plain wallpaper of a game with nothing stored.
- `tests/petz/browser-world-checkpoint.test.mjs` saves a registered Playpen with the world checkpoint.
- `tests/shared/browser-classic-scroll-bar.test.mjs` checks the scroll bar's geometry, values and parts, the codes its
  arrows, track, thumb, keys and mouse wheel send (including partial-notch accumulation, horizontal deltas and bound
  companion targets), the repeat delays and the disabled bar, on a layout double.
- `tests/petz/native-general-options.test.mjs` covers the rows, the range, the preview, applying a scroll, Cancel, OK
  and the 8-bit boundary. `tests/petz/browser-general-options-extension.test.mjs` covers the third column and the
  Playpen Wallpaper group's mouse wheel targets, and
  `tests/petz/native-oberon-pick-area.test.mjs` the Go To row, its state and its command.
- The production page is checked by [the Playpen checks](../testing/rooms-playpen.md).
