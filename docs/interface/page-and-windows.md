# The page around the game and its windows

[Documentation](../README.md) | [Interface](README.md)

The page that hosts the game, the port's own windows and how they share one look and behaviour, and how the game's dialogs are drawn. Petz 5's Intro pages have [a page of their own](../petz/interface/intro-pages.md).

## The page around the game

The [English-first shell localization catalog](../formats/localization.md) controls page
labels, status/loading messages and backup/import results. English is the only
shipped language. General Options offers a persisted English-only Language
dropdown; there is no deployment locale setting.
The native General title and OK/Cancel/Help footer also use four catalog keys
through a canonical resource-identity display override. Original resource
bytes, native text buffers and command IDs are unchanged; later native text
updates take precedence. Other native text and editable Help/About/Intro
content remain separate. Translated Alt mnemonics are not implemented.

These are port additions on the production page; the original game has no
browser page.

All visible controls sit inside the game viewport. File > Exit closes a running
game; no standalone Close game or report button appears below it. Status
notices appear near the top of the visible game area in a classic gray panel
without intercepting input. Successful saves and completed backups disappear
after six seconds; errors, partial saves, import instructions and Close
confirmations remain until replaced. Starting a new game clears the earlier idle
import instruction. Actual empty-roster Save Petz notices are verified in WORKER
at desktop, portrait and landscape sizes, with unchanged native canvas backing
and strict Close; see [testing](../petz/testing/mobile-layout.md#mobile-game-layout-and-pet-interaction).
Backup and Restore are in **File**, which is also available inside the viewport
before Run and after exiting; the icons at the right end of the menu bar save the
pets and make a one-press Backup ([download and save icons](../petz/interface/menus.md#download-and-save-icons)). The page has no
development-status sentence.

- **Game size.** The centered workspace retains the original 1024×768 logical
  coordinates. Narrow viewports fit the game to the available space; menus and
  dialogs receive separate sizing. Touch controls provide Interact and
  Lift / right-click modes. The [shared game frame](../../web/shared/browser-game-page.js),
  standalone tool pages and [desktop shell](../../desktop/src/main.rs) cancel the
  browser or WebView context menu during event capture so right-click actions and
  in-game menus run without opening browser menu options. See the touch-input
  verification limits below.
- **Error reports.** A fatal error opens a popup over the stopped game, with
  the game’s classic caption and beveled buttons. Reload game replaces the
  caption close button and dismissal action; Escape does not dismiss a fatal
  report. Narrow screens
  use larger controls. The popup shows its message and an `RF-…` reference
  code. **Copy error report** copies the code, timestamp, error stack and
  available runtime context. **Error details** exposes the same selectable
  text. If clipboard access is blocked, the report opens selected for Ctrl+C.
  Reference codes derive from the message and failure location; they are
  distinct from original-game error numbers. The first fatal error is retained
  when later cleanup or duplicate notifications also fail.
  **Download report (.log)** saves the same bounded text locally. Deployments
  with [crash-report collection](../setup/deployment-settings.md#crash-report-collection)
  enabled also offer **Send report**; sending requires a click and shows a
  receipt on success. In Petz 5 and Oddballz the report server and whether to send at all
  are the player's choice in
  [Online Options](../petz/interface/options-windows.md#online-options): another
  server is asked for its settings as the popup opens, and Send report and the
  boxes come with its answer. Reports include a build identifier, selected runtime
  counters, last known scene/tick and recent numeric input actions. Optional
  screenshot and saved-data ZIP checkboxes start unchecked. They appear only
  when reporting and the corresponding attachment flags are enabled; see the
  linked deployment settings for configuration and restart requirements. The ZIP includes existing committed player-backup files,
  not a fresh save of the failed runtime. **Reload game** opens a fresh page
  without trying to save or close the failed runtime; committed browser data
  remains. Copy and Download remain available if
  collection is disabled, busy, rate-limited or full. A report's first line
  names its game: "Petz Reframed error report", or in Oddballz "Oddballz
  Reframed error report", whose report says "Game: Oddballz" on the line after
  its code, where the report bot's post of it begins (a report without that line
  is Petz 5's, as every report was before Oddballz sent any). Help > Report a
  Bug... makes the same report while the game runs, with the player's own words
  and a `BUG-` code (see [Help menu](../petz/interface/help-and-profile.md#help-menu)).
  The popup, its report, its attachments, the report server and the bug report
  dialog are shared by Petz 5 and Oddballz (`web/shared/`: `browser-crash-dialog.js`,
  `browser-error-report.js` with `BROWSER_REPORT_GAMES`,
  `browser-report-attachments.js`, `browser-report-server.js` with
  `browser-rehome-transport.js`, `browser-recovered-error-report.js`,
  `browser-bug-report-dialog.js`); each game gives its saved data (Petz 5's
  player backup through `web/petz/browser-crash-attachments.js`, Oddballz's
  own backup) and what its report says of the game
  ([Oddballz's reports](../oddballz/page-and-dialogs.md#reports-and-online-options)).
- **Errors the game recovers from.** Port addition, Petz 5 and Oddballz. An error that
  the port catches while the game goes on opens the same popup in a calm form
  (`web/shared/browser-crash-dialog.js` with `calm`): the caption "The game ran
  into a problem" with the port's close box, a sentence that the game went on
  and that a report helps, and the same report choices (screenshot and
  saved-data boxes, Copy, Download, Send, Error details) without Reload game.
  It is not modal: the game keeps running and keeps the keyboard, the popup
  takes no focus when it opens, and what is pressed or typed in it stays in it.
  Its X closes it, and Escape while it has the keyboard. The rules
  (`web/shared/browser-recovered-errors.js`): one popup for each kind of error
  in a page's life (a kind is where it was caught, the error's name and its
  first stack frame, or its message when it has no frame), never two at a time
  (an error that comes while one is open is not shown and can open it later),
  and never over the crash popup (nothing opens once the game has failed or a
  crash popup is open, and a failure closes the calm one first). `AbortError`
  and `QuotaExceededError` never open it. Its report is a recovered error
  report: first line "Petz Reframed recovered error report" (in Oddballz
  "Oddballz Reframed recovered error report", with its `Game:` line), an `ERR-`
  code made as a crash's is, a `Kind:` line that says the game did not stop and
  a `Caught:` line that says where (`web/shared/browser-recovered-error-report.js`);
  the server stores it like the other two kinds.

  What opens it: in Petz 5, an uncaught error or unhandled rejection while the
  game is not playing (before Start, while it loads or shows its Intro pages,
  after it closed; while it plays such an error still stops it), an error the
  Mods, Picture Gallery or Local Files window reports as unexpected, a failed
  touch-bar arrow, a failed save when the page is left, a failed read of
  Local Files at the start of play, and three errors caught in the game itself:
  a pause or resume requested by the Game Speed slider in General Options and the game refused (it
  stays as it was; `Caught: General Options > Game Speed`), the pose drawing worker's
  own report of an exception while drawing (the game then draws the in-between
  poses itself; `Caught: pose drawing worker`), and an asset deferral plan that
  failed, so that the start loaded every file instead
  (`Caught: asset deferral plan`). In the worker runtime those three are
  caught in the game worker, which sends each to the page in a message of its
  own (`recovered`: the error's message, name and stack and where it was
  caught, no game state; `browser-native-application-worker.js` to
  `browser-native-application-host.js`); on the main thread they reach the
  same reporter directly. In Oddballz, an uncaught error or unhandled
  rejection outside the playpen's own updates (those stop the playpen). In both
  games, a picture of the Help whose JPEG XL package does not rebuild it (the
  shared viewer's `onError`; the Help says it cannot be loaded, and the
  report names `Caught: Help viewer`). What does not: an error event without an error object (a script of another
  origin's "Script error.", the browser's ResizeObserver loop notice), the
  original game's own diagnostics, which it sends to its debug
  output (the `4098f0` printf, an empty `RET` in the retail program) or to
  `Exceptf` and plays on (raw memory, missing download, LnZ texture and parser
  warnings, sound files not found), and conditions of the browser, the network
  or the deployment that have their own notice or are harmless (storage that is
  full or refused, a window whose module could not be fetched, a worker or the
  picture decoder that cannot start, WebAssembly replaced by JavaScript, missing
  Intro or changelog files, Voice Commands' microphone and engine; the pose
  drawing worker's other ends: a worker that did not load, a message that
  could not be sent, a worker that went silent).
- **Automatic startup and fallback Run.** Petz Reframed, Oddballz Reframed and
  Babyz Reframed begin loading automatically when their pages open, using the
  full browser window (`100vw` by `100dvh`) with the 22-pixel top menu bar and
  dark `#285b60` backdrop so players do not need to click the loading picture
  first. Once loaded, Petz and Babyz transition to their configured room layout
  while Oddballz fills the window with its playpen. When a deployment disables
  `toolbar.start` or a network error stops loading before play begins, the
  start control remains available as a retry button. On automatic launches
  where the browser has not unlocked Web Audio yet, Petz continues loading and
  unlocks sound on the first player gesture instead of stopping on an audio
  gate. `toolbar.start` hides or disables the control, and
  `PETZ_SKIP_PREGAME=true` also skips native pre-game screens (see
  [deployment settings](../setup/deployment-settings.md#skipping-the-pre-game-pages)).
- **Before the game interface loads.** The HTML shows "Loading Petz Reframed…"
  before JavaScript is ready. The entry module then shows localized "Loading
  game settings…" and "Loading game interface…" while configuration and the
  interface import finish. Controls appear only after deployment policy loads.
  A bootstrap failure replaces the status with an error; late dependency
  completion cannot mount controls afterward. This avoids a blank page without
  changing loading order or promising faster startup.
- **A browser that cannot run the game.** What the game needs is checked
  before anything large is loaded
  ([the list](../setup/browser-dependencies.md#what-the-game-needs-from-the-browser)).
  For such a browser the line now becomes "The game could not start in
  this browser: its scripts did not load. A newer browser is needed (on an
  iPhone or iPad: iOS 16.4 or later).",
  followed by a **Browser diagnostics** link. A browser that reads the scripts
  but lacks something every runtime needs (Web Audio, IndexedDB, site storage,
  `crypto.subtle`, which exists only on HTTPS or localhost, and so on) gets,
  at Run, the error popup with "This browser cannot run the game. Missing: …"
  naming each missing thing, and none of the game's large files is requested.
  When only the worker runtime's needs are missing (cross-origin isolation,
  shared memory, workers, a worker's 2D canvas) the page starts the main-thread
  runtime by itself and says nothing.
- **A start the browser ended.** A phone's browser ends a page that uses more
  memory than the device allows and loads it again, without any message. The
  page notes each step of a start in the tab's session storage and clears the
  note when the game's first update has run, when a failure opens the error
  popup, and when the player leaves or reloads the page. A note still there at
  the next load means the browser ended the page: the game area then shows
  "The last start in this tab ended before the game began (at: *step*). If the
  page reloaded by itself, the browser ended it, most often because the page
  used more memory than the device allows.", with the Browser diagnostics
  link, until a start reaches the game. The steps read `start`,
  `download bytes 4 of 53`, `verify fonts 52 of 53`, `prepare`, `initialize`
  and `first scene`. An error report made later in that tab carries the step
  as `previousStart`.
- **Keeping saved Petz on a phone.** After the game has begun, the first
  touch or key asks the browser to keep the site's data; Chromium and Safari
  decide silently, Firefox asks the player
  ([details](../setup/browser-dependencies.md#saved-data-on-phones)). On an iPhone or
  iPad, in a browser tab whose data the browser did not agree to keep, a small
  classic panel titled **Keeping your Petz** then appears, once per browser:
  "On an iPhone or iPad the browser may delete your saved Petz after a week
  without a visit. To keep them, add the game to the Home Screen (Share, then
  Add to Home Screen) and play from there, and use File > Backup to keep a
  copy. The Home Screen game starts with its own saves: bring yours with
  File > Backup here and File > Restore there." Where the browser's storage
  looks temporary (a private window, or a browser that keeps nothing) it says
  instead: "This browser keeps nothing after it is closed (private browsing),
  so your Petz will not be kept. Use File > Backup to keep them." **OK** or
  the caption's close box removes it and the dismissal is remembered in the
  settings (key `petz-port.saved-data-note`; where settings do not survive,
  the note comes back). It is never shown before the player's first touch, on
  a desktop or Android browser, in the game opened from the Home Screen, or
  when the deployment hides `notice.saved_data`
  ([deployment settings](../setup/deployment-menus-and-routes.md#toolbar-and-window-controls)). The
  panel lies at the lower edge of the game's area, never wider or taller than
  it: on an upright phone below the fitted game and above the touch bar, on a
  phone held sideways over the lower part of the game until dismissed. The
  game goes on under it.
- **Browser diagnostics** (`/petz/diagnostics.html`, linked from the two messages
  above, the note and the error popup). A page that works in browsers the
  game cannot run in: it says whether the game can start here (worker
  runtime, main-thread runtime, or not at all), lists every capability of
  [the list](../setup/browser-dependencies.md#what-the-game-needs-from-the-browser)
  as present or missing, and shows a plain-text report with **Copy report**:
  the browser's user agent and platform, cores, the device memory where the
  browser reports one (an iPhone does not), screen and viewport size, whether
  the page is a secure context and cross-origin isolated, whether the game's
  script syntax was read, how much storage the site uses and is allowed, the
  WebGL2 renderer name, the audio state, the step at which the last start
  in the tab ended, the browser's answer to the game's request to keep its
  data, and whether this is an iPhone's or iPad's browser (with what showed
  it) opened from the Home Screen. It reads no pets or files, and of the
  settings only that one answer. **Test how much
  memory this tab may use** fills memory in 64 MB steps up to 2048 MB and
  notes each step in the tab; if the browser ends the page, the reloaded
  page says "the page was ended by the browser after *n* MB", which is that
  device's real limit for a page. The error report now also carries one line
  with every capability (`capabilities: runtime=worker webAudio=1 …`) and the
  user agent with its version numbers.
- **Loading text.** While the game loads, a line in the game area says what is
  happening. Every text comes from a real event, in both the worker and
  main-thread runtimes:
  - "Loading game engine and files…" while runtime imports and resource loading
    begin, before more specific transport or startup events arrive.
  - "Loading <file> (file n/N) · x of y MB (p%)" while the prepared resource
    files download. N is the number of files listed in the resource manifest.
    The loader reports transferred bytes as they arrive; large resource data
    is split into multiple files. This percentage measures file transfer,
    not total startup completion.
  - "Verifying <file> (file n/N)…" while a file's SHA-256 checksum is checked.
  - "Preparing game files (file n/N, part d/t)…" while byte files that travel
    as their converted forms are rebuilt. A part is one picture, sprite, sound
    or animation package. Up to four files are rebuilt at once; d and t count
    the parts of every file whose rebuild has begun in this start, so both
    only go up (t grows when another file begins). A count for each file
    would alternate between the files in work.
  - "Preparing game resources…" while the runtime builds its resource owners.
  - "Starting native application…" during the original startup, shown in the
    loading picture's progress bar while the legacy native splash dialog stays
    hidden. The loading picture steps aside whenever a native Intro page opens
    so the Intro page stays visible and clickable.
  - "Building <scene>…" from the first timer start until the first update has
    run. That update builds the scene the original chose (the Adoption Center
    when no pets are saved, otherwise the Family Room) and is the longest single
    step of startup. The name is read from the scene the native startup queued.
  - "Building <scene>…" again (as a compact bottom line with the turning ring)
    whenever a scene change is queued while the game runs: Go To, Adopt Now,
    the Case's buttons, entering the Editor or a custom scene. It shows from
    the moment SetArea (`4ceb10`) queues a scene other than the current one
    until an update after the scene change has run (the new scene's first
    frame), then disappears (see
    [Scene travel](../petz/world/scene-travel.md#scene-travel-go-to-1)).
  The startup loading picture is gone once the first update has run. A failure
  hides it and shows the error message instead.
- **Loading picture and indicator** (port addition). Before startup and during
  loading, all three games fill the browser window below the 22-pixel top menu
  bar with a `#285b60` backdrop and center a 406 by 396 framed Reframed loading
  picture (`web/petz/loading.jxl`, `web/oddballz/loading.jxl` and
  `web/babyz/loading.jxl`, decoded through the shared picture codec
  worker in `web/shared/browser-picture-keep.js`, or a custom logo chosen in
  **File > File Manager** under **Loading Screen** through
  [`browser-loading-picture.js`](../../web/shared/browser-loading-picture.js)).
  While the splash frame is shown, the classic white-bordered bottom progress
  bar fills left-to-right in yellow behind centered black starting tips
  from [`browser-loading-tips.js`](../../web/shared/browser-loading-tips.js)
  while keeping the underlying technical phase on `data-loading-status`
  (`createBrowserGameFrame` in `web/shared/browser-game-page.js`). Tips advance
  across visits and rotate every 4.2 seconds during longer loads, scaling the
  label down slightly when a longer tip needs extra room.
  While total bytes are unknown or before byte events arrive, the yellow fill
  sweeps smoothly on the compositor (or pulses gently under reduced motion). In
  Petz 5, `web/petz/native-application-page.js` keeps it centered through
  download, initialization and the first scene build while hiding the legacy
  native splash dialog (`[data-native-splash-dialog="true"]` in
  `web/petz/style.css`).
  During in-game scene travel and audio prompts, the compact dark pill with a
  small spinning ring (16 px, white on dark) appears instead. The ring is
  turned by a CSS transform animation on its own compositor layer, with no
  script timer or animation frame, so it keeps turning while the main-thread
  runtime runs a long synchronous step. During travel in the main-thread
  runtime the timer that builds the new scene first lets one animation frame
  pass, so the line and ring are painted and the ring turns while the scene is
  built. This delays travel by at most one display frame and changes no game
  state: it only moves when the timer task runs, like the wait for an unshown
  frame, never the native tick clock, the timer's deadline or the update
  sequence (checked by `tests/petz/check_browser_travel_paint_determinism.py`).
  In the worker runtime the page's thread is free and the ring always turns
  during travel. With the system's reduced-motion setting the ring does not
  turn; it pulses slowly instead. `toolbar.loading_indicator` in
  `PETZ_UI_HIDDEN` hides the ring and pauses indeterminate bar motion; the
  texts stay (see
  [deployment settings](../setup/deployment-menus-and-routes.md#toolbar-and-window-controls)).
  Nothing runs during normal play: the page watches for the end of a load only
  while a line is shown. Not covered, because each runs inside one synchronous
  native step with no earlier event the page could show a ring for: Editor
  open and save, Petz Profile Return and Copy, and the Petz II and Petz 3
  imports (File > File Manager' Petz folder; their rescan already shows the
  original "Please wait" window). The file pickers these open wait for the
  player, not for loading.
  Its check is described in [Loading indicator](../petz/testing/startup-and-loading.md#loading-indicator).
- **Importing a pet** is done in [File > File Manager](local-files.md#file--file-manager), in its
  Petz folder ([what became of File > Import From](../petz/interface/import-from.md)).
- **The game window has no visible caption.** The window is 1024 by 768 (the
  port's fixed logical desktop) at the top left of the game area, with no
  resize border. The page does not show the game area's top 26 rows, which
  hold the window's 2-pixel top border and its 24-pixel caption strip: the
  File, Options, Web and Help menu bar is the top edge of the game, and the
  game shown is 1024 by 742. The strip carries no title and no Minimize,
  Maximize or Close box; File > Exit closes the game. The game is not told:
  its window and client rectangles, the 1024 by 768 work area and the system
  metrics are unchanged (the client area still starts 48 rows down), and a
  pointer reaches the same client point, and gives the same cursor position,
  as it would with the strip shown. Other windows keep their places in the
  game area. A dialog or the Family Tree that the game puts above the shown
  rows (a dialog without centring, such as Postcards, opens at the game
  area's top left corner, and a remembered position can lie there) is drawn
  at the top edge instead, its rectangle unchanged, and a window moved by its
  caption stops at that edge, so every caption stays reachable. Popups are
  not affected: the tallest, the Go To list, is 631 pixels, so keeping it
  inside the game area keeps it below the edge. See
  [Main-window limits](../petz/engine/shell-and-actor-updates.md#main-window-limits-and-longer-session-observation)
  and [Game top edge](../petz/testing/touch-input.md#game-top-edge).
- **Minimized game window (port addition).** The page has no Windows taskbar.
  While the game window is minimized, a taskbar-style button with the window's
  title appears at the bottom left of the game area. Clicking it restores the
  window as a taskbar click does (ShowWindow SW_RESTORE), so a window minimized
  from maximized comes back maximized. WM_WINDOWPOSCHANGED and WM_SIZE are
  sent as for any restore, and the game resumes updating; it takes no updates
  while minimized. The button never appears otherwise, and since the window
  has no visible Minimize box the player has no way to minimize it; the
  button stays for a window minimized any other way. A deployment can
  hide or disable the button (`window.restore_minimized`, see
  [Deployment settings](../setup/deployment-menus-and-routes.md#toolbar-and-window-controls)).
  The start-up Intro pages minimize the main window, as the original does
  (the Windows taskbar showed its button meanwhile); the page does not show
  the button while an Intro page (Welcome, the gift page or How to Order) is
  open, and the window comes back when the pages close.

### The game chooser

The game chooser is available at `/games/` when
[`PETZ_GAME_CHOOSER`](../setup/deployment-menus-and-routes.md#game-chooser) is on, as it is by default.
Petz Reframed is at `/petz/` even with the chooser turned off.

The [chooser](../../web/games/index.html) and Petz Player share a
[Windows XP window style](../../web/shared/xp-window.css). Under **Choose a game**,
each game has a yellow-framed icon above its name. **Petz Reframed** has a paw,
**Oddballz Reframed** has the original program's blue egg and yellow exclamation
mark, and **Babyz Reframed** has the rattle from `Babyz.exe`.

- Each playable game card has **Download** links to its Windows x64 installer, universal macOS disk image and Linux x64 Debian package on GitHub Releases.
- Each playable game's tile is a plain link and works with JavaScript off.
  Tab moves the blue focus outline through the games, downloads and tools.
  Enter opens the selected link.
- Babyz Reframed shows a **Play in browser** link to `/babyz/` and its Windows, macOS and
  Linux **Download** links when the server has the
  [stock house](../babyz/assets.md#offer-the-house-in-the-game-chooser) (packaged in the
  production image and enabled by default with `BABYZ_ENABLED=true`, or built locally in
  `build/resources/babyz/house` or mounted through `BABYZ_HOUSE_DIR`). Setting
  `BABYZ_ENABLED=false` without a mounted house keeps the grey **Coming soon** card
  marked `aria-disabled="true"` without links.
- The [layout](../../web/games/chooser.css) shows three games in a row on wide
  screens and stacks them at 640 pixels or less.
- The page loads nothing from outside the site and has no inline script or
  style (the server's Content-Security-Policy allows none). It is
  cross-origin isolated like the game page.
- The game names are part of the page. The [catalog](../formats/localization.md) supplies the heading, play, download and Coming soon labels.
- Desktop Firefox and Safari visitors see a performance notice above the game cards (`chooser.browserNotice.firefox.title`, `chooser.browserNotice.safari.title` and `chooser.browserNotice.body` in the [catalog](../formats/localization.md), via [chooser.js](../../web/games/chooser.js)) recommending a Chromium-based browser or one of the desktop versions below. The notice stays hidden on Chromium-based browsers, on iOS/iPadOS (where every browser uses WebKit and desktop installers are unavailable), on other mobile browsers and when JavaScript is off.
- The Petz Reframed tile leads to `/petz/` and carries the chooser's query.
  `/games/?runtime=main` leads to `/petz/?runtime=main`.

Below the game cards, **Tools** links to [Petz Player](../petz/interface/petz-player.md), [Image Maker](../petz/interface/petz-image.md) and [Breed Converter](../petz/interface/breed-converter.md), along with **Download** links to Image Maker's Windows x64, universal macOS and Linux x64 desktop installers on GitHub Releases.
All three tools are also available directly at `/tools/petz-player/`, `/tools/image-maker/` and `/tools/breed-converter/` when the chooser is disabled.

Petz Reframed links to the chooser in one place: the **Games** button of its
[Welcome page](../petz/interface/intro-pages.md), which exists only with the setting on. The
Oddballz Reframed tile opens the
[Oddballz page](../oddballz/page-and-dialogs.md#the-chooser-and-the-oddballz-page), whose own
"Games" link leads back here. The Babyz Reframed tile opens `/babyz/`, where **Babyz on the Web**
on the button bar offers **Choose another game** back to `/games/`.

## The stage

Port design. The logical desktop the game runs on has one owner in the browser application,
[browser-native-stage.js](../../web/petz/browser-native-stage.js), for every mode, and the page arranges itself by the
size it reports:

- **Rooms** retain their full drawing desktop, 1024 by 768 for Classic or 1920 by 1080 for widescreen.
  When the available window is smaller, the page crops both sides equally and the bottom. The logical
  client follows the visible crop at the next game update, bringing pets and loose toys back into view.
  Drawing coordinates remain unchanged. Below the Playpen's minimum client size, the view also scales down.
  A widescreen room is scaled without smoothing, which keeps sprite edges sharp on a screen with a fractional
  display scale. Below one screen pixel per room pixel (a page zoomed out, or a window under the Playpen's
  minimum) it is smoothed instead, since a reduction without smoothing drops rows and columns and breaks text.
- **Desktop mode and the screen saver's showcase** take the whole monitor, or the window, once as their Area is
  entered (`resizeFullscreenStage`). The game window loses its border and menu bar there.
- **The Playpen** takes the space the page has for the game and follows it
  ([a Playpen the size of the page](../petz/world/playpen.md#a-playpen-the-size-of-the-page)). The game window keeps
  its border, caption and menu bar. Entering applies it at once. The page asks again when its space changes (the
  game's `stageChanged`, a command to the worker in the worker runtime), and what was asked is applied once at the
  start of the next update, so the 20 updates a second and the input stay as they are.

In each mode the screen (Shell `+288`, the desktop canvas) is never smaller than 1024 by 768, the work area (Shell
`+29c`, what SPI_GETWORKAREA answers) is the mode's desktop, and leaving a mode puts the room's back at once.

### The Playpen page

In the Playpen the Petz page takes the fill page Oddballz has (`fillBrowserGamePage` in
[browser-game-page.js](../../web/shared/browser-game-page.js)): the page is the whole browser window, the game view
all of it, and the game area is the stage, at one game pixel per CSS pixel from the window's top edge to its bottom
([browser-mobile-layout.js](../../web/shared/browser-mobile-layout.js), `setPlaypen` and `playpenStage`). The stage
rule is Oddballz's too (`browserStageLayout` in [browser-stage-layout.js](../../web/shared/browser-stage-layout.js)),
with no `zoomStage`, so the Playpen is never zoomed, and with a width of whole 4-pixel steps, centred in the 0 to 3
pixels a step leaves. A page smaller than Petz 4's smallest Playpen window shows that window's stage scaled down from
the top. The menu bar stays at the top, as wide as the window, so the download, save and full screen icons stay at its
right end, which is the page's right edge. Leaving the Playpen gives the page back its column and the room its place.

The stage's height is the page's height and the rows above the shown part: the game window's 2-pixel border and
24-pixel caption, and the menu bar's 22 rows when the bar is hidden. The game window's insets are fixed (48 rows above
its client), so the stage takes nothing else from the bar. Its rows count as hidden only while the bar's switch says so
(`data-room-menu-hidden`) and the bar has no box, and the page's crop of the Playpen follows the same answer, so a
stage never takes in the bar's rows while the bar is shown. The page compares the stage its space asks for with the one
the game applied after each arrangement, again in the next animation frame, and whenever the bar's box changes (a
ResizeObserver on the bar). It asks the game once for each stage that differs.

On a phone the same rule fits the stage into the space the touch bar leaves, below the game or beside it, as for a room
([touch and phone](../petz/interface/touch-and-phone.md)). The installed game's window follows its own rule
([the desktop app](../petz/world/playpen.md#the-desktop-app)).

## Port windows: one look and one behaviour

Some menus and popups of the port did not match each other. A pass over the
windows the port builds in Petz 5 and Oddballz unified their placement, moving
and controls through shared code.

**Why they differed.** The port makes a window in four ways:

| Kind | Examples | Placed | Moved |
| --- | --- | --- | --- |
| Port panel (`classicPortPanel`) in a layer over the game area | Sound, Cheat, Debug, Hosts, Keybind, Behavior Options, Voice Commands, Mods, Local Files, Picture Gallery, the Music Box panel, Licence | middle of the game area, by layout | by its caption, inside the layer |
| Page-owned `<dialog>` (`showModal`, the browser's top layer) | Backup, Restore, Open, Select a Picture, the game's message boxes, Cheat Options' question, Report a Bug, the failure report | by the browser: the middle of the **browser window** | each as its own code said |
| The original dialogs (the dialog platform) | General Options, Pet Profile, Adoption, Petz Photo, the Intro pages | the game's own rectangle | by the game's own window move |
| Oddballz's dialogs (`<dialog>` with `show()`) | its template dialogs and flow dialogs | the template's place, or the middle of the page (which is the game window there) | by their caption |

Each page-owned `<dialog>` had been written on its own. The pickers and message
boxes could be moved but stood at the browser window's centre; the bug report and
the failure report placed themselves over the game but could not be moved; Backup
and Restore did neither. Controls differed because the classic drop-down is a
class (`select.nd-combo`) that four selects were made without, and because
Backup's Download was a link wearing the push button's class: the button's hover
rule also matches a link and resets its line height, so the text jumped under the
pointer.

**What is shared now** (`web/shared/browser-classic-dialog-style.js`):

- `browserDialogInGameArea(dialog, area)` gives a page-owned dialog the shown game
  area's edges (from the game view's top down, held inside the browser window),
  between which its automatic margins centre it; it stays centred when its text
  grows. Backup, Restore, the mod pack box, Open, Select a Picture, the message
  boxes and Cheat Options' question call it each time they are shown; Backup and
  Restore again when the browser window changes size.
- `browserCaptionMove` with `browserDialogArea` moves Backup, Restore, the mod
  pack box, Report a Bug and the failure report by their captions, inside the game
  area (the whole page where no game area is shown).
- Every drop-down of a port window has `nd-combo`: the game choice of Backup and
  Local Files, the mod pack list of a restore and the Licence window's two lists
  were the last without it.
- Backup's Download is a `<button class="nd-push">`.

**Left as they are.** A small screen (below 1056 pixels): the page-owned dialogs
take the screen's width where the browser puts them, and the panels are reflowed by
`browser-mobile-layout.js`. The original dialogs and Oddballz's template dialogs
follow their templates. The saved-data note stands at the stage's lower edge, by design. Backup and Restore are still modal on
the Petz 5 page: the game runs on under them, as under a port panel's layer, and a
restore hands over to the game's own Close and Save prompts. The file box of
Restore, Open and Select a Picture is the browser's own control.

**Not done (larger).** Backup and Restore as port panels inside the game area (one
frame for every port window; about 13 browser checks select the present
`<dialog>`); one rule for every `select` in a port window instead of the class; the
bug report and the failure report on the shared placing.

### One Close, and Help

Settings with a rollback use **OK**, **Cancel**, **Help**, in that order.
OK and the title-bar X keep changes. Cancel restores the opening choices.
This applies to [General Options](../petz/interface/options-windows.md#options-general-options)
in Petz and [Oddballz](../oddballz/page-and-dialogs.md#general-options), Sound Options,
Keybind, Behavior, Mutation, Oddballz Toy Options and Case Button Colors.

Panels with actions that cannot be undone on dismissal use **Close**, **Help**.
Close and the X leave the current choices in place. Refresh and other panel actions
stay to the left. The [shared footer](../../web/shared/browser-classic-dialog-style.js)
keeps the buttons in order when space is tight. Help opens the relevant manual page
or expands instructions in the window. Confirmation prompts keep their own actions.

A definition the Help opens (a popup link, WinHelp's popup window) has
neither caption nor button: Escape, a press outside it or its link again closes it.

Port windows whose explanation ran past a couple of lines keep one short line and have a **Help** button that opens
the window's own page of the game's Help; in Petz 5 these are pages of the Petz Reframed book
([Help buttons of the port's windows](../petz/interface/help-and-profile.md#help-buttons-of-the-ports-windows)). The
button is part of the shared panel core (`footer(p, {help})` in `web/shared/browser-options-panels.js`) and opens the
Help of the game whose page gives it; Oddballz gives none, as none of its windows has such an explanation. It never
gets a row of its own: it comes last in a footer of buttons, or at the right end of the window's own last row of
buttons (`footer(p, {help, row})`), so the window is no taller for it.

### Resizing a window by its grip

Port addition. Every window a menu opens has a size grip, in Petz 5 and Oddballz: the port's popup windows and the original
games' dialogs alike. It is the Windows 2000 grip (three diagonal lines, a highlight and two shadow pixels wide, 12 by
12 pixels), in the bottom-right corner inside the frame. Dragging it resizes the window, as a window with a sizing
border is resized in Windows (`WM_NCHITTEST` answers `HTBOTTOMRIGHT` there, and
the `SC_SIZE` loop follows the pointer with the window's top-left corner in place, never below its
`WM_GETMINMAXINFO` minimum). One shared module does it for every such window, the Help viewer's two windows included
(`web/shared/browser-window-resize.js`, `browserWindowGrip`); the grip's picture is in the classic dialog style sheet
(`browser-classic-dialog-style.js`, class `nd-grip`, `aria-hidden`: a picture without a name, as the browser's own
resize handle that the Help viewer had before).

- **Size.** The window is never smaller than its size at the first press, its opening size, unless it gives a smaller
  minimum: the Help viewer's topic window 320 by 240 pixels (its button bar and a few lines), the Picture Gallery
  640 by 480 (it opens as large as the game area lets it). It never grows past the right and bottom edges of the area
  it moves in (the game area for a port panel, the viewer's layer for the Help, the page for a `<dialog>`), nor past
  its own CSS limits. A centred panel would grow both ways; it is offset back (its `translate`, which the caption move
  also uses: `browserWindowOffset`), so its top-left corner stays where it was.
- **Reflow.** The window's own column (caption, then the body, its scroll area, `flex: 1`) gives the body the room.
  Elements marked `data-window-grow` take all the added height, each from the height it had when the grip first met
  it (lists side by side each take it): Behavior Options' goal lists, Hosts Options' rooms, Debug Options'
  diagnostics, Local Files' two lists, the Mods list and the rehoming and vase-send lists. Help Topics' lists take it
  through their window's own column.
  The element marked `data-window-footer` (the panels' button rows, Local Files' Reload row, the Music Box and Pop Box
  status row) is then pushed down by the room left at the bottom of its scroll area, so it stays at the window's
  bottom. The Picture Gallery lays itself out again (its grid and viewer watch their size); the Music Box and Pop Box
  list already fills the height the window has.
- **Report a Bug.** Its "What happened?" box takes the added height. Once the grip has been pressed the dialog is no
  longer centred again when its size changes, so its top-left corner stays where the grip leaves it.
- **Windows laid out from a dialog template** follow one rule Petz 5 and Oddballz share (`classicTemplateReflow`,
  `web/shared/browser-classic-dialog-layout.js`). The controls keep their template places, as in the original,
  except: a row of push buttons (OK, Cancel, Help and the like, in a row or in a column) under which nothing stands
  but buttons that move too keeps its distance from the bottom edge and its place across, the lowest row first, and a
  push button inside a group box belongs to that group and stays (General Options' Reset); the window's list boxes and
  multiline edits, and a scrolling text a page puts in a frame of the template (Get Oddballz Info's description), take
  the added height, and whatever stands below them moves down with the bottom edge (About's lines and OK); whatever
  stands below a moving control moves with it. The rule reads the template's places, hidden controls included, so a
  control shown later stands where its row has gone; a control placed below the template's client area decides
  nothing. The Welcome page's changelog box takes the added height (`data-window-grow`) and its Discord, Files and
  Games buttons stay in the bottom row (`data-window-bottom`), as does Petz Photo's Gallery button, which stands where
  the dialog's own Cancel is not shown; About's "Petz 5 Original" frame grows with the credits list. Oddballz's
  dialogs (`layoutClassicDialog`, option `resizable`) set the new places in their elements' styles. Petz 5's dialog
  platform (`browser-intro-dialog-platform.js`, option `resizable`) sizes the dialog and moves each
  control with SetWindowPos, so GetWindowRect and GetClientRect read the new size and a later move by the caption
  keeps it; the client's paint surface takes the client's new size and the dialog is painted again at once
  (WM_PAINT: About Area paints its icon at its Static's new place). No WM_SIZE is sent: no recovered dialog procedure
  handles it. As its caption, a native dialog's grip takes a press only while the dialog takes input.
- **Phone mode keeps its own layout:** below 1056 pixels the grip is not shown.

Windows with the grip, in Petz 5 and Oddballz where the window is shared. The port's: Sound Options, Keybind, Hosts, Behavior,
Cheat and Debug Options, Tools > Breed... and the Editor's chooser, Voice Commands, Mods, About Host, Licence, Report a
Bug, Backup and Restore, Local Files, the Picture Gallery, the Music Box and Pop Box panels, the rehoming and
vase-send panels, the Help viewer's topic window and its Help Topics (`classicPortPanel` gives every port panel
the grip unless it passes `resizable: false`; `classicFlowDialog` gives it with `resizable: true`; Backup, Restore and
Report a Bug call `browserWindowGrip`). The original games': Petz 5's General Options, About, About Area and Intro
pages (Help > How To Order... and Startup Screens...; the Welcome page and the pages a start opens are the same
dialogs), Petz Photo and its Postcards (opened by the Case's camera and by Photo's Postcards button, as Oddballz's
twins of them are), and every Oddballz dialog laid out from its template (General Options, Toy Options, Get Oddballz
Info, About, How To Order, Startup Screens, New Egg, Name Your Oddballz, Photo, Postcards, the Welcome page) but Demo
Egg Only.

Kept at their size, with the reason: messages and questions, as Windows message boxes do not resize (the game's
message boxes and popups, Oddballz's Demo Egg Only, the cheat confirmation, the saved-data notice, the backup
reminder, Oddballz's Cleanup Playpen question and camera notice, Restore's question for a mod pack's files); the Open
and picture pickers, which stand for the original's own dialogs, and the Go To menu's scene lists; the crash window
and the calm error window. Petz 5's dialogs that no menu opens (the Petz
Profile and the dialogs it opens, the adoption and naming dialogs, the Editor's dialogs) keep their size, as in the
original.

## How the game's dialogs look

Every original dialog the page shows (the Intro pages, Name Your Pet, the
Adoption Pledge, the slot message, the Petz Care Alert, General Options, About
and About Area) is drawn as a classic Windows dialog, in the Windows 2000
"Windows Standard" colours, the same scheme as the page's settings dialog:

- Its size and every control's place come from the original template. Dialog
  units use the template font's base units (MS Sans Serif 8: 6 by 13), plus a
  3-pixel frame, an 18-pixel caption with its 1-pixel line, and the 2-pixel
  sunken edge some dialogs have. A dialog with `DS_CENTER` opens in the middle
  of the game area. Nothing is clipped.
  The About dialog is the one exception in size: the port's "Petz Reframed"
  box sits between the caption and the original client area, so the window is
  taller by the box's height; the client area and its controls are unchanged,
  and the "Petz 5 Original" frame is drawn in the client's margins only.
  The dialogs a menu opens, and Petz Photo and Postcards, can be made larger
  by their size grip ([resizing a window](#resizing-a-window-by-its-grip));
  they open at the template's size and the grip takes them back to it.
- A caption is drawn only for dialogs that have one, and a close button only
  when the dialog has a system menu. The Intro pages have neither close
  button nor system menu, as in the original; the Name and Pledge dialogs have
  no caption.
- A window with a caption moves by its caption, as in Windows. Press the
  caption (not its close button), drag, and release; the window follows the
  pointer as you drag. This is Windows 2000's default "Show window contents
  while dragging". This covers every original dialog with a caption (the Intro
  pages, whose templates have a caption but no close button, General Options,
  About, About Area, the Petz Profile and the dialogs it opens, Import From,
  the Happy Pet Certificate and the Editor's dialogs), the game's message
  boxes, the port's settings panels, the Open and Select a Picture boxes, both
  help windows and the Family Tree. For an original dialog, each step of the
  drag sends `WM_MOVING` (with the proposed window rectangle) and then
  `WM_MOVE` (with the client area's new origin) to the dialog procedure, as
  DefDlgProc's move loop does. The window rectangle that the game reads
  through GetWindowRect, ClientToScreen and ScreenToClient moves with it. No
  recovered dialog procedure acts on these two messages. The Family Tree saves
  its new position on `WM_MOVE`, as in the original. A window can be moved only
  while it takes input: not while a dialog above it is open, and not while its
  own command is still running. The drag leaves keyboard focus where it was,
  and its clicks do not reach the game. The Name and Pledge dialogs have no
  caption, so they stay where they open, as in the original. Popup menus (Go
  To, Pick A Pet and the context menus) are not windows and do not move.
  Port boundary: Windows only keeps part of a moved window's caption on the
  screen. The port keeps the whole window inside the 1024 by 768 game area,
  below the menu bar's top edge, where the shown part of the game begins.
  General Options moves as one unified dialog. `WM_ENTERSIZEMOVE`, `WM_EXITSIZEMOVE` and
  `WM_WINDOWPOSCHANGING`/`WM_WINDOWPOSCHANGED` are not sent: the platform does
  not model them, and no recovered procedure handles them. The Family Tree gets
  the same `WM_MOVING` and `WM_MOVE` messages; its default procedure leaves the
  proposed rectangle unchanged.
- Buttons, check boxes, radio buttons, group boxes, edit boxes, list boxes and
  scroll bars have the classic 3D edges. The default button has its black
  border, disabled text is grey with a white shadow, and the focused control
  shows a dotted focus rectangle once the keyboard is used (as Windows 2000
  does). A list box shows whole rows only.
- None of the original dialog procedures set their own colours, so every
  dialog has the default grey face and black text. A read-only text box (the
  About Area text) is grey, as Windows draws it.
- Text is drawn with Microsoft Sans Serif, the TrueType version of the
  original MS Sans Serif, set 0.25 pixel tighter per letter so the original
  texts fit their places as they did with the bitmap font. Glyph shapes are
  not identical to MS Sans Serif's.
- The game's message boxes (save errors, the close confirmation, Arabia's
  notices) are classic message boxes too: caption and
  close button (disabled when the box has Yes and No), its icon, the text and
  75 by 23 buttons. The icons are simple drawings in the style of the Windows
  ones, which are not part of the game files.
- The port's own settings panels (Sound Options, Debug Options, Cheat
  Options, Voice Commands) and the browser settings group below General
  Options use the same styling (`browser-classic-dialog-style.js`,
  `classicPortPanel`): frame, caption and close button, dialog font, group
  boxes, check boxes, trackbars, combo boxes and push buttons. Their size and
  layout are the port's own; there is no original template for them.

**List boxes in the worker runtime.** Worker-backed dialog lists use asynchronous bitmap captures for their scroll,
selection and focus repaints. If a capture completes after a newer one from the same canvas has been sent, the
worker closes the obsolete bitmap: a four-capture test across two canvases sends three bitmaps and closes one, and
the earlier repaint stays displayed while newer captures are pending. Timing on a physical device has not been
measured.

### The layout Petz 5 and Oddballz share

The part of this that needs no Windows message loop is in
`web/shared/browser-classic-dialog-layout.js`, beside the look in
`browser-classic-dialog-style.js`. Petz 5's dialog platform
(`web/petz/browser-intro-dialog-platform.js`) calls it for every native dialog:
`classicDialogUnits` (dialog units from the template font),
`classicControlLook`, `classicControlElement`, `classicControlParts` and
`classicControlRect` (the element, parts, classes and pixel rectangle of each
control), `classicStaticLook` (a Static's alignment, rectangles and frames),
`classicDialogCaption` (the caption bar and its close button) and
`classicTemplateReflow` (which controls move down and which grow when the
window is made larger by its size grip). The first ones were
moved out of the platform unchanged; the platform keeps everything that
belongs to the running program (window handles, messages, procedures, owner
drawing, placement in the game area).

The same module lays out a dialog a page owns as a `<dialog>` element, which is
how [Oddballz](../oddballz/page-and-dialogs.md#the-dialogs) shows its dialogs:

**No Oddballz menu or dialog stops the game**. Oddballz opens every one of these dialogs with
`show()`, never `showModal()`: nothing behind a dialog is inert, the playpen
keeps its updates and a press beside a dialog is the playpen's. The page keeps
what a modal dialog had from the browser (`manageOddballzDialogs` in
`web/oddballz/app.js`): the dialog opened or pressed last is on top (layers 2
to 9, under the menu bar's drop-downs at 10), Escape is sent as the `cancel`
request to the dialog that has the keyboard (or the top one when the stage has
it), each dialog is closed on its own and nothing closes at a press outside,
as with Petz 5's panels. The shared layout itself is unchanged and pauses
nothing: it only sets a place and a `z-index`, which Oddballz's style sheet
overrides with its layer. Sound Options and the Picture Gallery are Petz 5's
panels, whose unseen layer over the game area takes every press in Petz 5;
Oddballz's style sheet lets presses beside the panel through to the playpen.
The original program does the same for its updates (its timer runs under its
modal dialogs and menus); the reading, the list of what used to pause and what
each dialog does about a changing scene are in
[No menu or dialog stops the playpen](../oddballz/page-and-dialogs.md#no-menu-or-dialog-stops-the-playpen).
While its page is hidden Oddballz keeps running on a background ticker, and
whether it is heard there is Sound Options' "Mute when the game is in the
background", as in Petz 5 (see the same page's Sound Options part).

- `layoutClassicDialog(dialog, template, options)` gives the element the frame
  and caption of the template's styles and puts every template control at its
  rectangle. The page says, per control, which of its own elements is that
  control; the element stays in the document with its listeners. A control the
  page has no element for is created as the platform creates it: a Static or a
  group box with its text, anything else disabled. The caption moves the
  window (`browserCaptionMove`). The close button sends the dialog a `cancel`
  event, the request Escape sends a modal `<dialog>`, and closes it when no
  listener takes the request. Tab and Shift+Tab walk the `WS_TABSTOP` controls
  in template order; Enter outside a form presses the default button. The
  window opens at the template's position from the rectangle the page names,
  or centred; a window larger than the browser window is shown smaller, whole.
  Calling it again for the same element lays out another template in the same
  window. With `resizable` the window has the size grip, made anew with each
  layout ([resizing a window](#resizing-a-window-by-its-grip)).
- `classicFlowDialog(dialog, options)` is for a port dialog with no template:
  the same window, caption and close button, with the page's content in its own
  order below, classic push buttons and combo boxes, and 16-pixel text with
  44-pixel buttons below 1056 pixels, as the file pickers have.

Port boundaries of the page-owned layout: a `ScrollBar` control that the page
answers with a range input is drawn as a track and thumb without arrow
buttons; mnemonic underlines are not drawn; the small-screen treatment is one
uniform reduction, not a separate arrangement for each dialog as Petz 5's
General Options, Petz Profile and naming dialogs have on a phone.

## Port windows under the game's dialogs

The port's own windows are classic windows the page draws over the game
(`classicPortPanel`, which marks each one `data-port-panel`): Sound, Debug,
Cheat and Hosts Options, Voice Commands, Options > Mods, File > File Manager,
File > Picture Gallery, the rehoming dialogs, the Vase's room list, About Host, the Jukebox,
Help > Licence and the note about saved data on an iPhone or iPad. They lie
above the game's own windows (z-index 10000; the dialog platform puts an
original dialog shown modal at 100 and up, a modeless one at 50), and while one
is open the game area under it takes no presses. The game keeps running
meanwhile, so it can open a modal dialog by itself: a litter's naming dialog,
a message box, a pet arriving, the Petz Profile.

In Windows a modal dialog of the game comes above the game's other windows and
takes the input. The port's windows behave as those other windows do
(`web/petz/browser-port-window-stacking.js`). While the game has a modal dialog open
(an original dialog shown modal, a message box, or an Open or Select a Picture
box), every open port window:

- lies under it: its z-index is 99, below the game's modal dialogs and above
  its modeless dialogs and main window. A window that is already that low (the
  saved-data note, at 40) keeps its place. The Family Tree window (100) is then
  above it too.
- takes no input: it is `inert`, so no press, key, focus or screen reader
  reaches it. A press where it lies does nothing.
- looks unavailable: its caption takes the Windows 2000 inactive caption
  colours (a grey gradient with light grey text) and a veil of the dialog face
  at half strength greys everything in it.
- stays open, with what it shows and what was typed in it.

When the game's last modal dialog closes, every port window is back as it was
and takes input again. The keyboard focus returns to where it was in the
window: the closing dialog gives its focus back to the element that had it
before, which was inert until then, so the page moves it there once the window
is available again. The game's dialogs keep their own behaviour, place and
order among themselves.

A window the open dialog itself opens is that dialog's own, as an owned window
is in Windows: File > File Manager from the Welcome page's Files button (its
holder marked `data-port-owned`) stays above the Intro dialog at its own
z-index, takes the input, and covers the dialog until it is closed; then the
Welcome page is on top again and has the focus. So is the Picture Gallery that
Select a Picture's Picture Gallery... button opens: it stays above that box,
whose answer it gives.

[File Manager](local-files.md#file--file-manager) draws its own Neglect confirmation.
It stays visible until the player chooses Yes, then steps aside while the
game shows its Runaway Petz dialog. Cancelling the confirmation keeps the file in place.

**Phones.** The phone layout scales the game area with a transform, which makes
the game area a layer of its own. The windows inside it (every port window but
three) lie under the game's dialogs as on a desktop. The Jukebox and the
Licence window (in the game view) and the saved-data note (on the page) are
outside it and cannot lie between the game's picture and an original dialog:
while an original modal dialog is open they are hidden, and they come back, as
they were, when it closes. Message boxes and the Open and Select a Picture
boxes are in the browser's top layer, above everything, so under those the
three stay in view, greyed, as on a desktop.

Without this rule a port window stayed drawn over a modal dialog the game
opened meanwhile and took the presses meant for the dialog where they
overlapped; the window itself stayed usable. A message box was already above
it, without the window looking unavailable.
See [the check](../petz/testing/mobile-layout.md#port-windows-under-the-games-dialogs).

## Bugs

- [The desktop loading screen overflowed small windows](bugs/port/desktop-loading-overflow.md) (port).
- [Confirmation dialogs stopped the desktop game with an ACL error](bugs/port/desktop-confirmation-dialogs-stopped-the-game.md) (port).
- [Cropped rooms shook as page scrollbars changed](../petz/interface/bugs/port/cropped-room-scrollbar-shake.md) (port).
- [Cropping a room moved mounted items](../petz/interface/bugs/port/cropped-room-mounted-items-moved.md) (port).
- [Expanding a room exposed the previous room](../petz/interface/bugs/port/expanded-room-stale-pixels.md) (port).
- [Zoomed-out widescreen rooms lost strokes of their text](../petz/interface/bugs/port/zoomed-out-wide-room-text-lost-strokes.md) (port).
- [Cropped rooms kept boundaries outside the visible window](../petz/interface/bugs/port/cropped-rooms-kept-hidden-boundaries.md) (port): The game used hidden room edges after the page cropped its presentation.
- [A minimized game stayed hidden until the page was reloaded](../petz/interface/bugs/port/minimized-game-stayed-hidden.md) (port): A minimized window had no way back.
- [A browser too old for the game's scripts showed the loading line for ever](bugs/port/old-browser-showed-the-loading-line-for-ever.md) (port): No message replaced the loading line in a browser too old for the scripts.
- [Error reports hid the browser's version numbers](bugs/port/error-reports-hid-the-browser-version.md) (port): The user agent's version numbers became [path].
