# Options windows

[Documentation](../../README.md) | [Interface](README.md)

The rows of the Options menu that open a window or act at once: the original's General Options, Screen Saver
Options and Cleanup, each with what the player sees and how it is ported; the port's Behavior Options, Mutation Options,
Hex Options and Keybind Options; and how the keyboard, the wheel and the middle button reach the game.

English settings labels, section titles, buttons and choices capitalize each word.
Acronyms, product names, keyboard mnemonics and substituted names retain their
spelling. Explanations and status messages use sentence case. The
[English catalog](../../../web/content/ui-en.json) supplies both the visible and
accessible captions without changing native option names or saved values.

## Options: General Options

**General Options** (`0x4e2a`) opens the original dialog 128. Its check
boxes show and change the original options: Petz Door Locked, Mouse Holes
Closed, Show On-screen Tips, Start Petz 5 When Windows Starts, Startup in
Desktop Mode, Global Weather Effects and the Global Day-Night Effects choice (Compressed
Time, Real Time, Always Night, Off). [Scene settings](scene-menu.md#weather-and-lighting) can override each effect for one room. Each takes effect as it is changed and is
stored with it, in the browser's copy of the original option storage. Reset
turns the warnings and confirmations back on. The game world
keeps running behind the dialog, as in the original, whose modal loop still
delivers the game's timer (see
[Options: General Options](#options-general-options)).

**Closing General Options.**
The original writes every option when OK is pressed. In the port a change takes
effect at once for the original options. Game Speed and Room set take effect when the window closes.
The footer shows
**Cancel** and **Help**. **Cancel** puts back everything the window opened with:
each original option it changed, with its stored value, and each port option.
The title-bar **Close** button (X), **Escape** and **Enter** close the window and
keep everything (Enter on Cancel or Help presses that button instead); they
send IDOK, so the original OK step still runs at the end and writes the same
values again. Turn All Warnings On already applied at
once in the original, and Cancel does not undo it there either.
For an original option the click makes exactly the writes OK makes for that
control, in OK's order and through the same routines: the ShlGlobals byte from
the box (or `+4fc` from a Day-Night radio button), then its stored option,
which is "Weather Enabled" or "Day-Night Mode" for those two (OK's own
`CDataFile::SetInstData` writes) and, for the other boxes, the one write
SaveGlobals (`479ed0`) makes for that byte ("Cover Mouse Hole", "Want Banner
Help", "Want Door Locked", "Start in Fullscreen"). Details:
[Applied on the click](#the-port-of-the-dialog). Start Petz 5 When Windows
Starts and Startup in Desktop Mode are disabled in the port (below); Startup in
Desktop Mode, where a host enables it, is stored at once and read at the next start.
Read in the code, not yet seen in a browser: a Day-Night change shows in the
room that is open, with the room's own change of picture, from the next
update (no room change is needed; Compressed Time continues from the picture
that is showing).

**Gameplay** is the first group in General Options. Its first control, **Room set**,
starts at **Petz 4** unless you have saved another choice. Choose **Petz 5**
and close General Options to switch rooms. Gameplay also contains **Game Speed**,
[**Maximum Pets Out**](../pets/more-pets-out.md#more-pets-out-port-addition) for the next game,
**Draw name tags on petz**, **Don't show the Happy Pet Certificate**
and **Skip travel intros**.
The original's **Mouse Holes Closed** box is not in this window. It is a row of
[the Scene menu](scene-menu.md#mouse-holes-closed), saved independently for each playable room.
See [switching room sets](../world/restored-rooms.md) for what happens to pets
and room contents when you switch.

Under **Backups**, you can turn automatic saving for active pets on or off,
choose the interval and set backup reminders. **Display** has the presentation
frame rate, FPS / TPS overlay and GPU drawing controls. **Playpen Wallpaper**
has a preview, a scroll bar and the wallpaper name. See
[The Playpen](../world/playpen.md#playpen-wallpaper-in-general-options).

The window has the size grip of the windows a menu opens ([resizing a
window](../../interface/page-and-windows.md#resizing-a-window-by-its-grip)):
OK, Cancel and Help keep their distance from the bottom edge and their places
across; the groups, the port's included, and Reset stay. The port's pet rules
are in [Behavior Options](#behavior-options). Language offers English only, with
its labels in the JSON catalog; a choice applies at once and Cancel restores the
opening selection. Language selection leaves original asset bytes unchanged; the
General title, footer, static controls and initialized Weather/Day-Night labels
use the display-only catalog mappings described above. Reset rooms/settings
clears the preference after successful native Close. The original Camera
Options and Sound Effects groups are not shown (see below) and take no room.

The layout changes the parsed template, preserving the native control IDs
and dialog procedure. The original resources are unchanged. Only the places of
the native controls and their visibility change: OK (`1`) is the visible default button. The X, Escape and Enter also send IDOK. The preview frame (`0x405`) shows the chosen wallpaper in the Playpen
Wallpaper group. Sound Effects controls remain hidden;
Sound Options provides the visible sound controls. Neither a click nor the
closing OK step reads a box the port hides: its option keeps the value the game
holds, not the one the hidden box was given when the dialog opened.

Some options cannot do anything in a browser or in the port yet:
- Start Petz 5 When Windows Starts is unchecked and disabled. Reset, Cancel,
  reopening and the closing OK step cannot enable it or create a Windows startup
  shortcut.
- Help opens the separate help viewer above the requesting native dialog.
  Closing Help restores access to the still-open dialog. The
  [stacking regression](../testing/mobile-layout.md#help-modal-stacking) covers this behavior
  with real DOM overlays; it is not a full-game General Help acceptance run.
- **Auto Save Photos** and **Include Background In Photos** (the original's
  Camera Options group) are not shown. The camera owns the background option
  (the Petz Photo dialog's Background box, which every press of the camera
  opens), and Auto Save Photos is not an option: every photo is kept
  (see [Petz Photo](petz-photo.md#petz-photo-the-case-camera)).
  The two native boxes and their procedure remain in the dialog, hidden, and
  the closing OK step and Cancel leave both stored values exactly as they are.
- **Startup in Desktop Mode (port limitation).** Desktop mode is not
  available in the browser port, so the box is shown disabled and keeps its
  stored value. A stored value of on still starts in the
  normal scene, and the stored value is not changed.

The original never reads Weather Effects back and enables it at each start.
Reframed restores the saved preference; see the
[Weather Effects correction](bugs/original/weather-effects-resets-at-startup.md)
and [Options: General Options](#options-general-options).
Browser preferences share these groups with the original controls. Escape, Enter and the title-bar X keep the choices. Cancel restores the opening values.
The adoption catalog switch takes effect on the next game load.

- **Game Speed** in Gameplay ranges from Pause to 3× in half steps. The title-bar X, Escape or Enter applies the chosen speed. Cancel discards it. Each session starts at 1× (Normal). Debug Options shares the same pause state.
- **Presentation FPS** chooses how many frames are presented per second.
  At Normal, the game targets 20 updates a second; 40 and 60 add one or two
  in-between frames per update (see
  [In-between frames](../performance/presentation.md#in-between-frames)). It previews immediately
  in both runtimes and is kept under `petz-port.frame-rate`, so the original
  option storage and `.pet` files are unchanged. Until a player chooses,
  `PETZ_FPS` sets the rate; it defaults to 20 (Original) while updates still
  overrun 50 ms. This is the only place to choose it: the former Options >
  Frame Rate submenu is gone.
- **Show FPS / TPS overlay** (off by default): a small box at the top right
  of the game area shows FPS, the frames the page presented in the last
  second (each new update or in-between frame), and TPS, the game's updates
  in the last second (20 when the game keeps up). It is drawn over the page,
  not into the game picture, and is updated twice a second.
- **Use GPU drawing** (port addition) composes the in-between frames of
  Presentation FPS 40 and 60 with WebGL2 instead of JavaScript. The picture
  is the same, pixel for pixel; the game's own drawing, its 20 updates a
  second and input timing do not change, and at 20 (Original) there is
  nothing for it to draw. Where the browser has a GPU for WebGL2 the check
  box starts ticked and the player can untick it; a choice, on or off, is
  kept and wins over that default on later visits. Where no GPU is detected
  (no WebGL2, or WebGL that runs in software) the check box is unticked and
  greyed, cannot be changed, and the game draws as it does without the
  option, whatever was stored. The reason is then shown beside the name,
  on the same line: "Use GPU drawing (no GPU detected)". The Display group
  has no room for a second line or for longer words, so the longer sentence
  ("No graphics card (GPU) was detected, so GPU drawing cannot be used.") is
  the tooltip of the name and the box; the box's accessible name stays "Use
  GPU drawing" and the shown reason is its accessible description. In phone
  mode it stays on one line inside the row's 44 pixels. An option that a deployment
  has disabled is greyed without that reason. A change applies at once, in both runtimes;
  Cancel puts back the state the dialog opened with. The choice is kept
  under `petz-port.gpu-drawing` (in backups, cleared by Reset rooms and
  settings, which returns to the default); the default itself is not
  stored. If the browser loses the context, reports a WebGL error or fails
  the option's own picture check, the game goes on with its usual drawing
  by itself, without a message; a lost context is used again once the
  browser restores it. While the option is on, the FPS / TPS overlay also
  shows which drawing is in use: `GPU on`, or `GPU off:` with the reason
  (`no WebGL2`, `context lost`, `picture check failed`, `WebGL error`).
  See [GPU drawing option](../engine/rendering.md#gpu-drawing-option) for how a GPU
  is detected and the limits of that.
- **Show voice command feedback** (on by default) shows or hides the
  "Heard: ..." line of Voice Commands. Switched off, a line already shown is
  removed at once and no new line is shown; the pets still hear every word.
  It is kept under `petz-port.voice-feedback`. The switch is left out when
  Voice Commands is hidden.
- **Draw name tags on petz** is off by default. Turn it on under **Gameplay**
  to show the name of each named pet in the room above its head in
  white bold letters with a dark outline and no box, the project's
  choice. The option is taken from the PetzA add-on's "Draw name tags on
  pets" (see [PetzA feature review](../original-game/petza-features.md#name-tags)); PetzA's
  own look was not read.
  - *Which pets.* The pets of the room's pet roster (the pets out,
    newborns and carried pets included) that have a row in the adopted
    registry with a name. A host character has no such row, so hosts get no
    tag; pets in the Case and in the Adoption Center's pens get none either
    (they are not in the roster or have no name yet).
  - *Where.* The top of the largest ball of the pet's Head Balls area, as
    the game's own Ballz draw placed it, with the tag's foot 4 pixels above
    it. A tag stays inside the game window (a pet at the top edge has its
    tag over its head), and tags that would cover each other are stacked,
    the lowest keeping its place.
  - *How it moves.* The tags are not part of the game's picture: they are
    drawn on a canvas of the page over the game's canvas, one pixel for each
    device pixel, so they stay sharp at any page scale and no game pixel,
    frame hash, save or random number changes. The game sends a frame's
    list of tags with that frame (the path the Case search uses), only when
    it changed. Between two updates a tag walks from its last place to the
    new one through the frame's in-between phases (1/3, 2/3 at 60 FPS), as
    the in-between poses do, and ends exactly on the frame; a step of more
    than 24 pixels is not walked. A pet the game shows without in-between
    poses (when updates leave no time for them) jumps at once while its tag
    still walks for that one update. Every window, menu and dialog over the
    game covers the tags.
  - *The setting.* Kept under `petz-port.name-tags` (in backups, cleared by
    Reset rooms and settings); `PETZ_NAME_TAGS` sets the default and
    `menu.options.general_options.name_tags` hides or disables the box. A
    change applies at once in both runtimes and Cancel puts it back. With
    the option off (and the camera's Name tags box unticked) the game has
    no name tag owner at all: the Ballz draw's one optional call does
    nothing. A pet that has not been drawn since the option was turned on
    gets its tag with its next drawing (a pet is drawn whenever anything of
    it changes).
  - *Verification limits.* Node tests cover the drawing, the frame
    walking, the setting and the game-side list on synthetic Ballz frames
    and registry rows; no browser run with a real pet is recorded for
    this entry. The head ball rule (largest ball of the Head
    Balls area) has not been compared across every breed on screen.
- **Skip the intro** (on by default on desktop, off in the browser) is in the Intro group. Ticked, a start shows none of the opening
  [Intro pages](intro-pages.md): the original shows them on its First Time Run
  (Shell `+1d`) or when the species changed (`+278` against `+27c`), and
  `PETZ_INTRO_ALWAYS` at every start; the player's choice wins over all three
  (`world.nativeIntroSkipped`, read in `native-application-initialization.js`,
  the port of `402570`), and the start goes on as a later start does. Help >
  Startup Screens opens them in the browser. On desktop, clear the checkbox to see Welcome at each launch. The choice is the player's, kept under
  `petz-port.skip-intro` (in backups, cleared by Reset Game); the game reads
  it when it starts, so a change applies at the next start, and Cancel puts it
  back. `menu.options.general_options.skip_intro` hides or disables the box. In
  the worker runtime the worker's copy starts from the page's value and sends
  each change back, as Draw name tags does. Oddballz has no such box: its
  Welcome page follows another rule (every start, unless `PETZ_SKIP_PREGAME`).
  Verification: Node tests of the setting, the
  box, its key, Reset Game and Back Up, the page-to-worker way and the start's
  decision for each combination (`tests/petz/browser-skip-intro-setting.test.mjs`);
  no browser run is recorded.
- **Parents and babies in every room** is a Gameplay option, off by default. A parent and its young may then be in
  every room, not only the Nursery and the indoor home rooms ([Go To](../world/scene-travel.md)). It applies to the
  next room entered and to the next parent taken out of the Case. The choice is saved under
  `petz-port.families-in-all-rooms`, included in backups and cleared by Reset rooms and settings. Node tests cover
  the setting and the room rule. No browser run is recorded.
- **Skip travel intros** is a Gameplay option, off by default. Turn it on to go
  straight to the destination instead of showing its panoramic travel scene.
  It applies to the next trip and is separate from **Skip the intro**, which
  controls the startup pages. The choice is saved under `petz-port.skip-travel-intros`,
  included in backups and cleared by Reset rooms and settings. Cancel restores
  the choice from when the window opened. Both runtimes use the same live setting.
  The destination follows the normal asset-loading, room-exit and room-entry path.
  Focused Node tests cover all five travel scenes, aliases, live changes, missing
  destinations, custom scene names, settings persistence and worker forwarding
  (`tests/petz/native-oberon-initialization.test.mjs` and
  `tests/petz/browser-gameplay-options.test.mjs`). Browser travel acceptance is
  not recorded.
- **Don't show the Happy Pet Certificate** is a Gameplay option (on by default, from
  `PETZ_HIDE_HAPPY_PET_CERTIFICATE`). Ticked, a pet earns the certificate as
  before, but its window and its music do not come
  ([The Happy Pet Certificate](../pets/adoption.md#the-happy-pet-certificate)).
  The choice is kept under `petz-port.hide-happy-pet-certificate` (in backups,
  cleared by Reset rooms and settings). It applies at once, and Cancel puts it
  back. `menu.options.general_options.hide_happy_pet_certificate` hides or
  disables the box. The toggle's help is the row's tooltip. In the worker
  runtime the worker's copy starts from the page's value and sends each change
  back, as Draw name tags does. Verification: Node tests of the list, the
  setting, its keys, the places on a desktop and on a phone, Cancel, Reset and
  Back Up and the page-to-worker way
  (`tests/petz/browser-gameplay-options.test.mjs`); no browser run is recorded.
- Adoptable pigs and bunnies is not in this dialog: the pig and the bunny each have
  a box, the one row of Breeds: Pigz and of Breeds: Bunnyz in
  [File > File Manager](../../interface/local-files.md#file--file-manager).
- The port's pet rules (the two Prevent neglect switches, Cats hunt and eat
  mice, Petz grow up while game is closed) are not in this dialog:
  they are in [Behavior Options](#behavior-options), under
  Reframed.

### The port of the dialog

Options > General Options (command `0x4e2a`) runs the original dialog with real
input in both runtimes. `native-application-menu-command.js` runs the
`4046b0` body as a native task: an arm that opens a dialog or message box
yields it, the WM_COMMAND is queued to the browser task driver like the shell
timer's commands, and the arm returns 1. The jump table at `4049f2` (index
`404e84`, targets `404e40`) sends `0x4e2a` to `4049f9` and `0x4e2c` to
`404a13`. `native-general-options.js` ports the rest.

The layout puts Gameplay at the upper left, Display beside it and the Playpen
Wallpaper preview in the right column. OK, Cancel and Help sit below the visible
controls. The native procedure ends both IDOK and Cancel with result 0, so
the browser uses the command to tell whether to keep or restore the opening
settings. The room set changes when the player accepts the dialog. Room
downloads can start or stop while the dialog is open, and accepting it saves
the download preference.
The original control behavior below remains in that procedure; the hidden
Sound Effects controls are retained without a visible group.

**Applied on the click (port addition).** The
original procedure writes every option at IDOK (`40b7aa..40baf4`: the eleven
bytes from the boxes, then "Weather Enabled" and "Day-Night Mode" through
`CDataFile::SetInstData` `477ab0`, then SaveGlobals `479ed0`). The port adds one
step to its WM_COMMAND handling, marked as a port addition in
`native-general-options.js`: a click makes, for its control, the writes IDOK
makes for it, in IDOK's order and through the same routines, without closing
the dialog.
- A check box of the table below that the port shows (Show On-screen Tips
  `0x3fd`, Petz Door Locked `0x404`, Startup in
  Desktop Mode `0x400`) writes its ShlGlobals byte from the box, then the one
  write SaveGlobals makes for that byte, under SaveGlobals' own condition (a
  live retail Shell with `+2c` set; `saveShellOption` in
  `native-application-settings-save.js`, which reads SaveGlobals' own table of
  active options).
- Weather Effects (`0x40b`) writes `+4f8`, then "Weather Enabled".
- A Day-Night radio button writes `+4fc`, then "Day-Night Mode", which a room
  entered later reads from storage (`4ace60`).
- A box the port layout hides is not applied, as IDOK does not read it back.
  Mouse Holes Closed (`0x3fb`) is one of them: its row in
  [the Scene menu](scene-menu.md#mouse-holes-closed) instead saves a room-specific choice.
- A scroll of the Playpen Wallpaper scroll bar (arrows, track, thumb, keyboard
  or mouse wheel anywhere inside the Playpen Wallpaper group) that changes the
  row writes the row's name into `+3f4`, then "Playpen Wallpaper", and reloads
  the Playpen's background when the game is there, as IDOK's `+fc` and `+9c`
  do. Cancel puts back the opening wallpaper the same way
  ([The Playpen](../world/playpen.md#playpen-wallpaper-in-general-options)).
The first click on an option remembers the value it replaces
(`world.nativeGeneralOptionsOpening`, emptied at WM_INITDIALOG); the Cancel
button (IDCANCEL) puts the remembered values back, each with its stored option
written the same way, before the original close. An option that was not
clicked is not written by Cancel, so a value the game changed meanwhile (the
pet door locking itself) stays; a clicked option whose byte the game turned
back meanwhile has its opening value stored again. The demo build's
retail-only stop (`40bcfb`) still comes before any write.

The dialog platform (`browser-intro-dialog-platform.js`) has a `closeCommand`
option for this: the WM_COMMAND id the caption's X (an unhandled WM_CLOSE) and
Escape send. Its default is IDCANCEL (2), DefDlgProc's, and every other dialog
keeps it; `browser-native-application.js` answers IDOK (1) for dialog
procedure `40b0b0` only. So X and Escape run the original OK body here and the
extension's browser preferences are kept with them. Enter, where the keyboard
is not on a button, presses the default OK button and so keeps
them too; on a button (a native check box among them) the platform leaves the
key to the browser, which presses that button. The platform
gives the keyboard to the first visible, enabled WS_TABSTOP control when
WM_INITDIALOG answers TRUE, as the Windows dialog manager does. Here that control is OK.

Why this is enough, read in the port's code that follows the original:
the game keeps updating behind this dialog (below), and each option is
read where it is used. Mouse Holes Closed, which the Scene menu now changes: the Mouse's roaming state reads
the current room's choice every update and returns the Mouse to its hole state, and the hole
state does not release it while that choice is closed
(`native-mouse-state-activation.js`, slots `450` and `44c`); a Mouse in a
contact or interaction state finishes that first. Day-Night: every Area update
calls the day/night controller `4acf50`, which reads `+4fc` each time
(`native-area-update.js`, `native-area-animation.js`), and `4adaa0`
(`native-area-media-state.js`) queues the room's change of picture when the
controller's night flag differs from what is shown, so no room change is
needed. A switch to Compressed Time keeps the picture that is showing and
starts its 20-minute period. Limits: these two were read in code, and
`tests/petz/check_browser_native_options.py` was extended to assert the bytes,
the mode and the controller while the dialog is open and after Cancel, but no
browser run with the change is recorded yet.

Reframed restores the saved one-byte "Weather Enabled" option during active
Shell startup, before runtime initialization. Saved 0/1 values are accepted;
missing, failed or invalid reads retain the constructor default without
rewriting storage. This corrects the original omitted read, not the weather
timer or particle lifecycle; see the
[original-bug correction](bugs/original/weather-effects-resets-at-startup.md).

1. **DoGeneralDialog (`40a890`).** It does nothing inside another modal (Shell
   `+550` nonzero). Otherwise it raises `+550`, clears `6587ec`/`6587ed`,
   raises the DlgGlobals countdown `+34`, opens dialog 128 with procedure
   `40b0b0` and parameter 0, and lowers `+550` again.
2. **WM_INITDIALOG.** The check boxes take these ShlGlobals bytes. OK stores
   them back in the same order, and SaveGlobals (`479ed0`) writes them under
   these option names:

   | Control | Label | ShlGlobals | Option name |
   | --- | --- | --- | --- |
   | `0x3fb` | Mouse Holes Closed | `+3ef` | Cover Mouse Hole |
   | `0x3f9` | No Host Characters in Scene | `+3f0` | No Hosts in Scene |
   | `0x3fd` | Show On-screen Tips | `+3f1` | Want Banner Help |
   | `0x3f8` | Petz 5 Sounds On | `+3ec` | Play Sound Effects |
   | `0x401` | Play Environment Sounds | `+3ed` | Play Area Sounds |
   | `0x403` | Play Sound Effects Only if Front Window | `+3ee` | Only Sound in Front |
   | `0x3fa` | Auto Save Photos | `+3e4` | Auto Save Photos |
   | `0x402` | Include Background In Photos | `+3e5` | Photo Has Background |
   | `0x404` | Petz Door Locked | `+3f2` | Want Door Locked |
   | `0x400` | Startup in Desktop Mode | `+3f3` | Start in Fullscreen |
   | `0x40b` | Weather Effects: Enabled | `+4f8` | Weather Enabled (written by OK itself) |

   - **Labels and radio buttons.** The two template groups "W" and "D" and
     their radio buttons take strings `0x20ab` (Weather Effects), `0x20ac`
     (Day-Night Effects), `0x20af` (Compressed Time), `0x20b0` (Real Time),
     `0x20ad` (Always Night) and `0x20ae` (Off). The text is loaded through
     `GetPetzString` `441950`, which is LoadStringA on Shell `+518`. The radio
     buttons `0x4f8..0x4fb` show `+4fc`: 1, 2, 3, and any other value as Off.
   - **Startup shortcut.** "Start Petz 5 When Windows Starts" (`0x3ff`) shows
     the result of `40aa60(0)`.
   - **Disabled controls.**
     - In the demo build (Shell `+30` zero) the scroll bar `0x3fc` is disabled.
     - In a dogs-only install (`+278` 1) the "Play Scenes" group `0x406` and
       Mouse Holes Closed are disabled. (In the port the Scene menu has no
       Mouse Holes Closed row there.)
     - When `+3ec` is clear, the two dependent sound options are disabled.
   - **Wallpaper rows.**
     - `FindFirstFileA` counts the files matching
       `<root>\Resource\Wallpaper\logo.bmp` into `658f88`, starting at 1.
     - The rows are allocated with `GlobalAlloc(0x42)`/`GlobalLock` as
       0x104-byte rows (`659530`). A second search fills them, `qsort` sorts
       them with `_stricmp` (`40b090`), and string `0x1b5a` ("Logo") becomes
       the last row.
     - The row whose name equals Shell `+3f4` (case-sensitive) is chosen in
       `658fac`; when none matches, the last row is chosen. The choice is also
       kept in `658f40`.
     - Finally the scroll bar, its label `0x3fe` and the "Playpen Wallpaper"
       group `0x52f` are hidden with `ShowWindow(0)`.
     - Port addition: the port makes Petz 4's search (`*.bmp`, passing over
       Logo.bmp), compares a row's name without its ".bmp" with `+3f4`, and
       gives the scroll bar its range and row in place of hiding the group
       ([The Playpen](../world/playpen.md#playpen-wallpaper-in-general-options)).
3. **WM_PAINT and the preview (`40a910`).**
   - The last row loads bitmap 244 (`419d20`, throwing). Any other row would
     use `OpenDIB` (`43c990`) on `<root>\Resource\Wallpaper\<row>`.
   - `PaintDIBToDlgItemHANDLE` (`41a390`) draws it into static `0x405`, with
     fill and stretch mode 2, and the handle is freed.
   - The row name, without its extension, lower-cased and with a capital first
     letter, goes into `0x3fe`.
   - The original visible result is the Petz logo at the top right. The port
     draws Petz 4's preview instead: the row's file at its own size (stretch
     0), and Logo.bmp for the last row, in the Playpen Wallpaper group.
4. **WM_COMMAND.**
   - **OK (1).** It stores the eleven bytes.
     - It writes "Weather Enabled" (`+4f8`, size 1) and "Day-Night Mode" (the
       radio button as 1, 2, 3 or 0 in `+4fc`, size 4) at once through
       `CDataFile::SetInstData` (`477ab0`) on `6658d0`.
     - It reconciles the Startup shortcut: `40aa60(2)` when it exists but is
       unchecked, `40aa60(1)` when it is checked but missing.
     - It copies the chosen row into `+3f4`. A changed row other than the last
       would be checked with `OpenDIB`/`DibInfo` (8-bit, 1 plane) and refused
       with message `0x1b`.
     - It runs SaveGlobals (`479ed0`). A changed row then asks the current
       Area `+fc` and reloads it with `+9c`.
     - Port: `+3f4` takes the row's name without ".bmp", which `+9c`
       (`4ae1b0`) adds. A wallpaper that fails the 8-bit check is an explicit
       boundary, since every wallpaper the game ships passes it.
     - It ends with CleanEndDialog (`401ef0`, result 0).
   - **Cancel (2)** ends the dialog with 0. (Port addition: it first puts back
     what the clicks changed; see "Applied on the click" above. The port hides
     OK; the caption's X, Escape and Enter arrive as OK.)
   - **Help (9)** runs DoHelpThing(0) (`40a080`).
   - **Petz 5 Sounds On (`0x3f8`)** enables or disables `0x401` and `0x403`
     with its own check state.
   - **The radio buttons** set all four themselves.
   - **Reset (`0x473`)** sets SSv `+11` and the DlgGlobals warning bytes
     `+166`, `+167` and `+16b..+170` to 1.
   - **Demo build.** `0x404`, `0x3ff`, `0x400`, `0x3fa`, `0x3fb` and `0x3fd`
     go to `40bcfb`. In the demo build it reverses the click and opens the
     "Retail Only Feature" dialog 172 (`40cb30`, string `0x1ba8`). The retail
     build does nothing there.
5. **WM_HSCROLL (`409fd0`).** Line left/right move the row by one and page
   left/right by `page + 1` (page 4). Thumb track takes HIWORD(wParam) and
   thumb position keeps the row. The row is clamped to `0..count-1`. The helper
   calls `SetScrollInfo(SIF_POS)` and always returns 1, so the preview is
   repainted through `GetDC`.
6. **WM_DESTROY** unlocks and frees the row block through `GlobalHandle`. It
   does not clear `659530`, and the next WM_INITDIALOG clears it.

**Startup shortcut (`40aa60`).** In the original it manages a shell link to
the game in the user's Startup folder. It starts with `CoInitialize` and
`CoCreateInstance(CLSID_ShellLink 5c8f38, CLSCTX_INPROC_SERVER,
IID_IShellLinkA 5c8f48)`. In the browser the COM owner is the audio platform,
which has no ShellLink class, so the call fails. The function then takes the
original failure exit (`40b072`): diagnostic `4098f0` (RET), result 0,
`CoUninitialize`. The box therefore always shows unchecked, and OK's `40aa60(1)`
also returns 0. This is the browser's real outcome: no Windows Startup folder.

**Effects.** OK only writes the bytes; the game reads them where the original
does. The port reads them in:

- Petz 5 Sounds On: `XSoundPlay` and `CheckACMAvail`.
- Play Environment Sounds: DownloadArea `PlaySoundIndexMaybe`.
- Front Window: `XSoundPlay` and application activation.
- Mouse Holes Closed: Area::RunUpdate, the Mouse and PlanLureMouse.
- Show On-screen Tips: Area::RunUpdate and Alpo physics. Room tips use the game font with white lettering and the same dark outline as pet name tags. Text appears steadily and cycles after at least eight seconds at normal speed. An interaction can bring up a contextual hint sooner.
- Petz Door Locked: the Door's RunUpdate and RunClicks.
- Startup in Desktop Mode: application startup.
- Weather: the weather maker (`4f1a70`/`4f1b80`).
- Day-Night: the Area day/night controller (`4ace60`/`4acf50`), which
  Area::RunUpdate updates from `+4fc` on every tick.
- Photo Has Background: DoPhotoDialog `418900` and the Petz Photo dialog
  `417d50` (see [Petz Photo](petz-photo.md#petz-photo-in-the-port)). Auto Save Photos (`+3e4`) is
  still loaded and saved with the options but read by nothing: every photo is
  kept (port change).

These options cannot act yet:

- **No Host Characters in Scene** is read by `CreateHostCharacter`
  (`4b0e20`); see [Scene host characters](../world/hosts.md#scene-host-characters-1).
- **Startup in Desktop Mode** would make the next start queue the Fullscreen
  (Desktop) scene. Desktop mode is not available in the browser port, so a
  port limitation (`NATIVE_DESKTOP_SCENE_ENTERABLE` in
  `native-application-initialization.js`, false) keeps the normal start:
  - WM_INITDIALOG disables check box `0x400` after the original steps. The
    closing OK step still reads it, so the stored byte keeps its value.
  - Startup ignores a stored `+3f3` and starts in the normal scene (the
    Adoption Center with no adopted pets, otherwise the Family Room). The
    ShlGlobals byte and the stored "Start in Fullscreen" value are left as
    they are.

  The Go To "Desktop" row is disabled for the same reason (see
  [Scene travel (Go To)](../world/scene-travel.md#scene-travel-go-to-1)).

Mouse Holes Closed reached one missing body: when the effective room choice changes
(the original global `+3ef` when no per-room settings service is installed),
Area::RunUpdate (`4ae172..4ae19f`) calls `+2dc` on each actor of the Area's
`+680` vector, the Family Room's two Lairs. Their table (the Family Room
module's own `Sprite_Lair` table at RVA `0x7544`, and the EXE one) answers with
`Sprite_Lair::FixFrame` (`49cf70`). `native-family-room-lair.js` ports it:
it jumps the filmstrip to its "LairB" (covered) or "LairA" comment frame, sets
that frame's bounds as the draw rectangle (`+2c`) and marks the sprite dirty
(`+4c` `SetDirty` `4a7d00`). `native-area-update.js` routes `+2dc` to it.

Show On-screen Tips (`+3f1`) has a similar effect. Area::RunUpdate adds the
tips Banner (`66a240`) to the current scene while the option is on, and moves
it to the Crib otherwise. A scene entered while the Banner is in it calls
`+208` on it in the scene-entry finalize (`4ce3a0`). The Banner table answers
with Alpo `Clip` (`4a83a0`; `+160` is `420620`), which
`native-area-activation.js` uses.
Turning the option off with the Banner in the current scene moves it with
`Oberon::GetArea(&s_Crib)` (`4ced30`) and `MoveAlpoToHost(banner, crib, -1)`
(`4cdf00`; `4ae113..4ae143`). `native-area-update.js` uses the port's own
bodies for both (`native-area-lookup.js`, `native-scene-membership.js`), not
services of the host: no host provides them. The General Options
check box turns the Banner off and on again in both runtimes. `tests/petz/native-area-update.test.mjs`
runs the branch and `tests/petz/test_native_mini_game_area_dispatch.py` pins it.

**Browser boundaries and platform additions.**

- **The world stops.** The world stays stopped while the dialog is open, as
  for the other modal dialogs. In Windows the dialog's modal loop still
  dispatches WM_TIMER; after the countdown tick, whether the world updates
  has not been traced.
- **Dialog controls.** The browser dialog platform
  (`browser-intro-dialog-platform.js`) supports:
  - group boxes (`BS_GROUPBOX`, a frame and caption, no clicks);
  - auto radio buttons (`BS_AUTORADIOBUTTON`, which check themselves and clear
    their WS_GROUP group before BN_CLICKED);
  - `SS_GRAYFRAME` statics;
  - ScrollBar controls (class `0x84`): the classic control with its arrows,
    track and thumb, which sends WM_HSCROLL or WM_VSCROLL, and `SetScrollInfo`
    with `SIF_RANGE`, `SIF_PAGE` and `SIF_POS`
    ([the classic scroll bar](../world/playpen.md#the-classic-scroll-bar)).
- **Title-bar Close.** An unhandled WM_CLOSE sends WM_COMMAND IDCANCEL
  unless the Cancel button is disabled, as `DefDlgProc` does.
- **Missing services.**
  - `GlobalHandle` joins the runtime memory services.
  - `FindFirstFileA` accepts an absolute pattern, searching that directory.
  - The shell bitmap platform's scaled `StretchBlt` (`BLACKONWHITE`, as
    before) can target a window DC, through a display-compatible bitmap.
- **Windows shell services.** `browser-windows-shell-platform.js` answers the
  ones a browser does not have with their real outcome. `WinHelpA` is the
  exception: it opens the page's help viewer (see [Help menu](help-and-profile.md#help-menu)),
  behind the dialog until the dialog closes.
- **Resources.** The production payload carries `Resource\Wallpaper\Logo.bmp`
  and the other 60 wallpapers of the installation, so the rows are Petz 4's:
  the 60 files, then "Logo". Application UI bundle v5 adds dialog 128
  and bitmap 244. After a format change, `python -m tools.petz.assets extract` from the installation derives
  the packet's recipe anew; `python -m tools.petz.assets build` then makes the bundle.

Evidence: `tests/petz/test_native_general_options.py` pins:

- the bodies of `40a890`, `40a910`, `40b0b0` (with its tables), `409fd0`
  (with its jump table) and `4b2df0`;
- the exports, every import used and the `4046b0` jump table;
- the control-to-byte pairs of WM_INITDIALOG and IDOK, the label strings and
  the radio-button mode values;
- the wallpaper search, `qsort` and hiding, the OK writes and SaveGlobals;
- the Reset bytes, the demo-build branch and the scroll arithmetic;
- the preview calls, `40aa60`'s failure exit and the ShellLink GUIDs;
- the Lair `FixFrame` path in both tables (the Family Room module's slots
  resolved through its ordinal imports).

`tests/petz/native-general-options.test.mjs` covers:

- the modal refusal and the dialog intent;
- WM_INITDIALOG for every Day-Night mode, with and without Logo.bmp;
- the dogs-only and demo gating;
- OK's stores and writes, Cancel, the sound gate, Reset and Help;
- the click's writes, the same as OK's for that control (each shown box's byte and then its stored option, the
  radio buttons' mode, none for a hidden box or before the game runs), and Cancel putting each one back with its
  stored option;
- the preview, the scroll quirks and WM_DESTROY;
- the Playpen Wallpaper rows from `*.bmp`, a scroll stored and applied at once, the Playpen's reload, Cancel's way
  back and OK's 8-bit boundary;
- the Startup shortcut;
- `4b2df0`'s calls and every ShellExecuteA result class.

`tests/petz/native-application-settings-save.test.mjs` checks that the one write for a byte is the write the whole
Shell save makes for it, under the same condition. `tests/petz/browser-general-options-extension.test.mjs` checks the
layout on the rows of dialog 128 (the grid, the 4-unit gaps, the columns ending together, a hidden row's gap closed,
Room downloads under the columns) and the window on the real dialog platform: initial keyboard focus on OK,
the X, Escape and Enter sending IDOK and Cancel IDCANCEL.

`tests/petz/check_browser_native_options.py` runs both items on the production
page (see [testing](../testing/options-and-windows.md#options-general-options-and-screen-saver-options)).

## Options: Debug Options

**Show room boundaries and hitboxes** adds colored outlines over the current
room. Cyan marks the viewport and floor horizon, yellow marks room regions,
green marks ledges and shelf cells, magenta marks pointer and grab bounds, and
silver marks draw bounds for non-grabbable creatures and live plants such as
mice, planted seeds and flower bowls. The Toy Closet, Clothes Closet, open
Kitchen cabinets and refrigerator, and open Toy Case show their inventory cells,
while shut Kitchen cabinets, active Toy Case toolbar buttons and scroll slider,
and clickable room props (windows, fireplace switch, sink, mobile, saloon door,
pump handles, interactive Circus props and pet doors) show their hit-test
bounds. The legend identifies each kind of line. Each yellow region block shows
its number and known purpose, such as digging and burying, planting seeds,
rolling, or a claw-sharpening target. Regions with no confirmed purpose retain
their number without an inferred description.

Labels use nearby free space to stay separated from each other and the legend,
clamping anchors of partially off-screen regions into the visible viewport.
Colored connector lines link moved labels to their original boundaries. Long
labels use an ellipsis. If a crowded view cannot fit every label, the legend
reports the hidden count while all outlines remain visible.

Close Debug Options to inspect the room. The toggle also works while paused
without advancing the simulation. It starts off for each session and does not
change collisions, pointer input, room artwork or saved photos.

These are the live simulation's bounds, so they stay at the native update
positions when presentation interpolates a moving pet. Transparent sprite pixels
can still reject a click inside a bounding rectangle. Stored region rectangles
with dynamic predicate callbacks are omitted because evaluating those callbacks
can change game state. Custom Editor outlines use their stored points.

The [geometry collector](../../../web/petz/browser-debug-geometry.js) publishes
read-only frame snapshots using the shared
[region outline merger](../../../web/shared/browser-debug-region-outlines.js).
Coordinates use the displayed front surface's origin and its final screen-copy
offset, including the renderer's offscreen margin. The transform is retained
with that frame for immediate toggles. The shared
[overlay renderer](../../../web/shared/browser-debug-geometry-frames.js)
(re-exported by
[`browser-debug-geometry-frames.js`](../../../web/petz/browser-debug-geometry-frames.js)
and also used by Babyz Reframed) draws on a separate canvas in both runtime
modes. Verification is described in
[Options checks](../testing/options-and-windows.md#room-boundary-and-hitbox-overlay).

## Options: Screen Saver Options

**Screen Saver Options** (`0x4e2c`) runs the original steps. Every step is a
Windows service that a browser does not have, so it ends in the original
error message "Error Opening Screen Saver Options ... File Not Found ...
rundll32.exe".

Options > Screen Saver Options (command `0x4e2c`) runs
`Area_ScreenSaver::DoIDM_OPTIONS_SCREENSAVER` (`4b2df0`,
`native-screen-saver-options.js`). Every step is a Windows service:

1. **Display Properties already open.** `FindWindowA("#32770", "Display
   Properties")` finds it. Message `0x1a` ("Please Select Screen Saver", the
   string "The Display Properties dialog is already open...") goes through
   `401220`, and that window is brought to the front.
2. **Install the screen saver.** Otherwise, `GetSystemDirectoryA` and
   `"\Petz 5.scr"` (`"%s"`, then `strcat`) name the screen saver.
   `WritePrivateProfileStringA("boot", "SCRNSAVE.EXE", ..., "SYSTEM.INI")`
   installs it. `HKCU\Control Panel\desktop` is created and closed, and
   `SystemParametersInfoA(SPI_SETSCREENSAVEACTIVE, 1, 0, SPIF_UPDATEINIFILE)`
   turns the screen saver on.
3. **Open the screen saver tab.** `ShellExecuteA(main window, "open",
   "rundll32.exe", "shell32.dll,Control_RunDLL desk.cpl,10,1", NULL,
   SW_SHOWNORMAL)` opens it. A result of 32 or less reaches ErrorMessage
   `401380` with title `0x158d` ("Error Opening Screen Saver Options") and
   prefix `0x158e`. The result picks the message:

   | Result | Error type | Text |
   | --- | --- | --- |
   | 2, 3 and 32 | 6 | "rundll32.exe" |
   | 8 | 1 | "an unknown number of" |
   | anything else | `0xb` | its decimal value (`_itoa`) |

In the browser, `browser-windows-shell-platform.js` answers each service with
its real outcome:

- `FindWindowA`: no other application's windows.
- `GetSystemDirectoryA`: 0, because there is no system directory.
- `WritePrivateProfileStringA`: 0, because there are no INI files.
- `RegCreateKeyExA`: the browser registry holds only the game's HKLM key, so
  HKCU fails.
- `SPI_SETSCREENSAVEACTIVE`: 0, because there is no system screen saver.
- `ShellExecuteA`: `SE_ERR_FNF` (2), because there are no programs to launch.

The translated command retains its original error-dialog behavior in the shell fixture. The player-facing File and Options rows appear only in Petz for Windows. **Activate Screen Saver Now** shows the Petz saver full screen over the open game. Dismissing it returns you to the same game window. **Screen Saver Options** selects the installed Petz screen saver for the current Windows user, enables it, and opens the Screen Saver tab in Windows settings. Installing the game leaves the user's current saver selection intact.

The Windows installer places `Petz Reframed.scr` beside the game executable and payload. Windows uses `/s` for a full-screen session, `/p HWND` for its embedded preview and `/c` for Petz configuration. All three use the desktop game's loopback origin. When Windows starts a full-screen session while Petz is running, the game shows the saver in its existing window. The launcher waits until you dismiss the saver.

The original `Petz 5.scr` dialog resource 2003 provides Showcase, Slide Show and RANDOM. Routine `406800` defaults to Showcase, a 20-second slide delay and sound on. The edit control clamps the delay to 1–300 seconds at `402a77`. The dialog enables the delay in Slide Show and RANDOM, and sound in Showcase and RANDOM. Original dialog 10067 describes the Slide Show fallback when no adopted pet qualifies for Showcase.

Windows preview starts with combined Petz bitmap 3008, then paints the two bottom-aligned frame strips 3060–3069 and 3040–3049 at 70 ms intervals. The packaged JPEG XL pictures come from the installed saver's bitmap resources through `tools/petz/export_desktop_saver_pictures.py`. Its encoder verifies the converted image samples. The slide show draws from the player's local picture gallery and the original built-in Petz picture 503. Full-screen input dismisses the saver. Preview input remains with the Windows control panel.

### Showcase scene

The original launcher checks **SSV Num Adopted** before it starts the game. In the installed `Petz 5.scr`, `LaunchAndNotifyPetz` at `402da4` builds `/sn` for an ordinary showcase or `/sp` for password verification and appends the launcher's window handle in decimal. Petz command-line handler `405d90` reads this value. The Windows preview switch `/p HWND` belongs to the launcher.

The game requests the **Screen Saver** Area. Its entry routine (`4b3230`) selects shell mode 4, suppresses the room backdrop, hides the game cursor and sets the next pet admission countdown to zero. The showcase uses the normal pet simulation and scene renderer. The standalone port uses its dedicated desktop window as the display surface. On exit it retires the scene and clears the showcase stage flag.

Petz’s admission routines (`4f2a30`, `4f2be0`) allow up to two pets out. An empty showcase selects an eligible adopted pet when one is available. With one pet out the chance at the next admission is 50%. The next check normally follows in 40–180 updates. Family relationships and pet status can exclude candidates. The original restoration path can reuse an existing actor or load an unsaved copy of its pet file.

The standalone game uses the desktop host for wake input and window ownership. The original handshake for taking over the window of an already-running game, its password-control-panel callbacks, and restoration of that live game's pets and windows are separate original paths.

Three component regressions passed for standalone scene entry and exit, startup polling of mouse clicks and movement, and two-dimensional edge reflection. An end-to-end packaged run with an adopted pet is not automated in CI.

## Options: Cleanup

**Cleanup** (`0x4e2e`) first asks "Clean up this room? Toys and clothing
will be put away." This port addition offers OK and Cancel, with Cancel
focused initially. Enter without changing focus, Escape and the caption's
close button all cancel. OK runs the existing cleanup: it puts the room's
toys back into the Case and removes
toys that are not saved, as the original does. In the Salon it also removes
extra unheld Sponge/Towel copies directly in the room, keeping the Salon's
own pair and nested/carried tools. It is disabled in the Adoption Center.
See [Salon duplicate-tool Cleanup](../testing/salon-and-clothing.md#salon-duplicate-tool-cleanup).

Two optional checkboxes appear on the Cleanup confirmation dialog
([`browser-native-error-dialog.js`](../../../web/petz/browser-native-error-dialog.js),
[`native-application-menu-command.js`](../../../web/petz/native-application-menu-command.js)
and [`native-case-cleanup.js`](../../../web/petz/native-case-cleanup.js)),
both unchecked by default:

- **Keep Items Hung On Walls** (`cleanup.keepWalls`) leaves mounted wall
  decorations in the room, including custom `.toy` items built on wall
  templates: clocks, picture frames, bird feeders, wall-hung Xmas lights
  (non-physical `+3669 == 0`, directly in the Area, unheld, and not attached
  to an Xmas Tree via `+3c6c`) and outlet-mounted night lights (when the Area
  defines no region table or has a non-empty wall-outlet region 13). Items in
  the Playpen, where physics has no walls, and items lying on the floor or
  held by the cursor are still cleaned up.
- **Keep Items On Ledges** (`cleanup.keepLedges`) leaves unheld items resting
  on a room ledge (`+367c` set to a room `Ledge`, such as the Family Room
  fireplace mantle) and anything nested inside a kept ledge container (such as
  flowers in a vase, items in a basket, a goldfish in its bowl or a sleeping
  pet that is not carrying a toy). A Short Stool or Tall Stool standing on the
  floor registers its own movable ledges (`+3c68`, `+3c6c`), so a floor stool
  and anything resting on it are cleaned up unless the stool itself sits on a
  room ledge. Direct Area items are evaluated before `ResetPet` detaches
  pet-carried toys so a carried toy with a stale ledge pointer is still put
  away.
- **Saved choices.** Checkbox states are saved under
  `petz-port.cleanup-options` only when the player confirms with OK (or presses
  Enter while a checkbox is focused). Cancel, Escape and the close button
  leave the saved choices unchanged, and clearing both boxes removes the key.
  The key is included in player backups and cleared by Reset rooms and
  settings.

Both room sets show one Cleanup entry and use the same confirmation. With
restored rooms, it first returns clothing and eligible loose toys to their
respective closets, then runs the normal room cleanup, applying the active
wall and ledge exclusions across both closet passes and the Case pass.
Clothing reaches its closet before the room pass removes unsaveable sprites.

Options > Cleanup (command `0x4e2e`) puts the room's toys back into the Case.
`native-case-cleanup.js` ports the `4046b0` arm and the three bodies it runs;
`native-application-menu-command.js` calls it.

1. **The arm (`404a2d..404aec`).** `Get_g_Case` (`4e0950`) fills a
   SpriteReference local with the Case (`66ab54`). The arm calls Case `+2ec`
   (`CleanUpPlaypen`) with 1 and then retires the local (base vtable `5a76ac`,
   unlinked). It runs `Sprite_CClo::NukeClot` (`4e6c20`) on `g_CClo` (`66ab98`).
   A second `Get_g_Case` local is used for Case `+2f0` (`DestroyAllToys`). The
   arm returns 1.
2. **CleanUpPlaypen (`4e2f70`).**
   - **Pets.** It collects the current Area's pets (`41b990`, PetzMatch
     `5a76e0`, flags 2, so pets inside other sprites are included). Last to
     first, a pet runs ResetPet (`+918`, `57e600`) if it is not leaving
     (`+3e0c`) and either its Host (`+3b64`) casts to an AlpoSprite
     (`59430c`, Host to AlpoSprite) or it holds a sprite (`+330c`).
   - **Toys.** It collects the Area's toys (ToyzMatch `5b696c`, which asks
     `+20`; flags `0x18`). Flag 8 searches nested hosts only when the Area's
     Host mode `+10c` is 3.
   - **Four passes.** Passes 0 to 3 each go last to first. A toy is handed to
     Case Host `+14` (`MoveAlpoInside`, `4e2560`, second argument 0) when all
     three hold: it is caseable (`+144`, byte `+365d`), its cleanup order
     (`+1c4`, `+3b98`) equals the pass, and it is not already inside the Case
     (`+1bc`). Case Host `+14` records a missing row and deletes the toy.
     Separately, in every pass, a toy whose adjective 2 (`+18c(2)`) is 16 runs
     `+6c(1)`.
   - **Unsaveable toys.** Because the argument is set, every toy whose
     `+178` (byte `+366a`) is false then runs `+6c(1)`.
   - **Finish.** It runs Case `SetSize` (`4e2b90`) with the Case's own
     `+3c60` and frees the vector.
3. **NukeClot (`4e6c20`).** It collects the Area's clothing (ClotMatch `5bac88`,
   which asks `+24`; flags 8) and hands each piece to CClo Host `+14`
   (`4e6510`). `g_CClo` is the Salon's closet, built by the Salon's
   RealInitArea at startup (see [The clothes closet](../world/salon-and-clothes-closet.md#the-clothes-closet)); the
   arm passes it without a null check. `Sprite_Clot_Flat` answers `+24`
   (`4cfdb0`) and the port routes `4e6510`, but a garment lying in the Area
   never gets there: it is a toy (`+20`), not caseable (`+365d` 0) and not
   saveable (`+366a` 0), so `CleanUpPlaypen`'s unsaveable pass has already
   marked it for deletion, and ClotMatch skips sprites marked for deletion
   (`+68`) (see
   [quirks](../original-game/quirks-world-and-interface.md#cleanup-throws-garments-away-before-the-closet-sees-them)).
   Without the Salon packet `g_CClo` stays null, and a garment would stop the
   port explicitly at the null receiver, where the original would fault.
4. **DestroyAllToys (`4e31a0`).** The Case Host's own toys (`4c0c90` on Case
   `+3430`, ToyzMatch, flags 0) run `+6c(1)`, first to last. These are toys
   held by the Case sprite itself, not the inventory rows.

**A toy a Mouse holds.** CleanUpPlaypen resets pets only, so a Family Room
Mouse that carries a toy (`+330c`) still holds it when Case Host `+14` marks
the toy for deletion. The next update deletes the toy inside the Mouse's Host:

1. `~AlpoSprite` (`4a6bf0`) stores AlpoSprite's own tables first (root
   `5b5510`, at `4a6c24`) and then runs `PushEventToAllPetz` (`4cefd0`) with
   event 11. That calls `+460` on every MiceMatch (`5a799c`) sprite and then
   `+790` (`PetSprite::PushEvent`, `4ffd90`) on every pet.
2. `MouseSprite::HandleSpriteDestroyed` (`4cc240`) finds the removed sprite
   in `+330c` and runs its own `+3a0`, `CharacterSprite::DetachSprites`
   (`4b6ee0`), with -1 and 666.
3. DetachSprites ends the Mouse's control of the sprite (`47f3a0`) and asks
   the removed sprite for `+1c` and `+20`. On table `5b5510` both are
   `4b2670` (false): the sprite is neither a Mouse nor a toy any more, so its
   holder and speed are left as they are. The speed -1 skips the throw.
   `Oberon::MoveAlpoToHere` puts the sprite back into the current Area, and
   the Mouse, not being a pet (`+10` false), is done.
4. The handler then picks a new target if the removed sprite was the Mouse's
   target (`+3d7c`) and clears its gaze if it looked at it (`+3384`).
   `~AlpoSprite` goes on to `RemAlpo`.

`native-script-sprite-attachment.js` answers `+1c` and `+20` for table
`5b5510` as well as for the tables of live sprites. Whatever class the held
sprite was, its table is `5b5510` by then, so one answer covers toys and food
alike.

No other holder takes this path. A pet that holds a sprite has dropped it in
CleanUpPlaypen's ResetPet while the sprite was alive, and a pet's event 11
(Pet `+508`, `PetSprite::HandleSpriteDestroyed`, `51f000`) removes goals and
gazes but does not detach. A toy inside another toy is not held through
DetachSprites: Case Host `+14` or its container's Host destructor (`4c0620`)
marks it with `+6c`.

**GetIsInside (`4a7bb0`).** Returns false when the toy's Host is an Area,
true when the holding sprite is the argument, and otherwise asks the holder.
A Host that is neither an Area nor an AlpoSprite makes the original call
through a null object at `4a7c4a`; the port fails explicitly there.

**Slot routing.** These are the original bodies for every class the port
builds, in the EXE tables and in each `.toy` module's own tables:

| Slot | Body |
| --- | --- |
| `+20` | `4cfdb0` (true) for toys, `4b2670` (false) for pets and room objects |
| `+24` | `4b2670` (false). Only `Sprite_Clot_Flat`/`More` answer true. |
| `+68` | `420c90` |
| `+144` | `4205b0` |
| `+178` | `420680` |
| `+18c` | `4206c0` |
| `+1bc` | `4a7bb0` |
| `+1c4` | `4206f0` |
| `+6c` | Alpo `4a85e0`; Pet `4d3cd0`; `Sprite_Spra` `499cc0` |
| `+918` (pets) | `57e600` |

The cleanup module routes all of these by class. Unknown classes stop
explicitly (`invokeUnknownNativeCaseCleanupVirtual`). Case Host `+14`'s own
`+6c` routing includes the Yellow Picture Frame and the Enchanted Box,
whose module tables import Alpo `4a85e0`. Both are caseable, so Cleanup can
put them away.

Two routing gaps on the way there were closed:

- **Case rows on the production page.** The toy module platforms share one
  state per module registry. The Case thumbnail platform, registered last,
  replaced the starter and Family Room factories of the modules it shares
  with them. Its wrappers offer only `GetLoadInfo` and `GetFilmstrip`, so
  every row press loaded nothing (`463600` found no `GetSprite`). The
  platform keeps every factory per module and answers each export from
  the latest factory that has it. Rows build their toys in the browser.
- **The Mouse as a drop target.** Releasing a held toy asks every scene
  sprite `+1a4`/`+1bc`. MouseSprite (`5b7124`) keeps Alpo `4a7890`/`4a7bb0`
  for both and is routed in `native-alpo-drop-targets.js`.

Evidence: `tests/petz/test_native_case_cleanup.py` pins the arm, the three bodies,
GetIsInside and the deletion bodies (SHA-256 and key instructions). It also
pins the jump-table entry, the exports, the predicate tests, the Case, CClo
and pet table slots, every EXE toy family root table, and all 61 built `.toy`
module root tables (including treat, crumb and mist tables), resolved through
their EXE imports. `tests/petz/native-case-cleanup.test.mjs` covers the pass order,
the adjective-16 deletion, the unsaveable pass, the pet selection, GetIsInside,
the slot bodies, DestroyAllToys, NukeClot without clothing, the arm and native
failure cleanup. `tests/petz/check_browser_native_cleanup.py` runs it on the
production page with real input (see
[testing](../testing/options-and-windows.md#options-cleanup)).

## Behavior Options

**Behavior Options...** (command 61207; port addition) is the row after Hosts Options. It opens a port panel like Hosts
Options. Changes apply while the game keeps running. **Cancel** restores the goals, affinity rules and switches the window opened with. Escape and the title-bar X keep the changes. The window keeps one line
("Untick a goal and that kind of pet no longer starts it by itself."); its **Help** button, after Cancel on its row,
opens the window's Help page, Behavior Options, which holds the rest of the explanation ([Help buttons of the port's
windows](help-and-profile.md#help-buttons-of-the-ports-windows)).

**How a change reaches the game.** Each change sends the window's whole state (every tab's cleared goals and the
switches) through the application's `behaviorOptions`, the worker's command in the worker runtime. The page sends one
write at a time; a change made while one is under way waits, and a newer change takes its place, so a list ticked and
unticked quickly costs at most one write more and the game ends with the last state
(`browserLatestWrites` in `web/shared/browser-options-panels.js`). Cancel sends the opening settings through the same queue. Closing waits for pending writes. If restoring the opening settings fails, the window stays open so the player can retry. A write
that fails says why on the window's error line until a later one succeeds; the boxes then show a choice the game does
not have, and reopening the window shows what it has.

The window has four tabs, **Dogz**, **Catz**, **Pigz** and **Bunnyz**, with the
same `classicTabs` control as the Breed window when Pregnancy is available
(see [the shared dialog controls](../../../web/shared/browser-classic-dialog-style.js)). Each tab has
one scrolling list, **Goals**. "Goal" is the original program's own word for
what a pet decides to do (its levels are Goal, then Plan, then State); the
names shown are the program's class names made readable, with the `Goal`
prefix off and a space before each inner capital, so `GoalChaseSprite` reads
**Chase Sprite**. The words are not changed or translated; the class name is
the row's tooltip.

- **A box for each goal a pet of that kind can choose by itself.** Everything
  is ticked to begin with, and with everything ticked the game is exactly the
  game without this window. An unticked goal means that kind of pet no longer
  starts it by itself. It does not stop a goal that is already running, and
  another pet or the game can still draw the pet into one: a pet with Chase
  Flirt unticked can still be the one that is chased. The window's Help section
  says this.
- **Hosts follow the tabs too**. A tab is for a
  kind of animal, not only for the player's own pets: a visiting host that is
  a dog follows the Dogz tab, a cat host the Catz tab, and the Back Yard's Pig
  and Bunny the Pigz and Bunnyz tabs. The window's Help section says so.
- **Enable all** and **Disable all** are two
  buttons above each tab's list. They tick or untick every goal of that tab
  that is not always on, as one change that applies at once. The always-on
  rows, the lines marked "(Reframed)", the other tabs, Affinity Goals and Extra Options are not touched. Their
  description (the buttons' tooltip, which assistive technology reads) says so: "Lines marked (Reframed) keep their
  tick."
- **Rows per tab:** the Goals list has Dogz 86, Catz 87, Pigz 89 and Bunnyz 77
  lines, counting its two headings. Its check boxes are Dogz 84, Catz 85 (83
  goals and the two optional feeding rules), Pigz 87 and Bunnyz 75. The
  goal boxes, 84, 83, 87 and 75, are what `tests/petz/native-behavior-options.test.mjs`
  and `tests/petz/browser-behavior-panel.test.mjs` assert. Affinity Goals is
  counted apart: 22 boxes on every tab (the tab's goal for two buddies and its
  21 rules) under four headings. So is Extra Options, once below the tabs, with
  three boxes. The Goals list is
  in three parts. First the goals a pet chooses (Dogz 67,
  Catz 67 and the two optional feeding rules, Pigz 70, Bunnyz 59): a goal is on a tab when its selection routine
  does not refuse that kind of pet; see
  [Behavior Options: the goal veto](../pets/goals.md#behavior-options-the-goal-veto)
  for the rules and how they were read. The four goals of the Pig's own module
  are on the Pigz tab only. Then two headed parts, below.
- **Toyz and Rooms** (heading in the list; 12 rows, 11 on Catz and Bunnyz):
  the goals that toys and rooms bring with them, which a pet chooses like any
  other. A row reads as where the goal comes from and the goal's own word:
  Catz Plush, Dogz Plush, Parrot Plush, "Music Box, Enchanted Box and Haunted
  Box" (the three share one goal), Sled: Ride On Sled, Dogbed: Ride On Dogbed,
  Skateboard: Ride On Skateboard, Back Yard: Distant Dog Barking (dog kind
  only: Dogz and Pigz), Family Room: Watch Fire, and Snow: Act Cold,
  Watch Snowman, Run And Slide. They are listed whether or not the toy is out
  or the room was ever entered; the tooltip is the module's own goal name.
- **Started by the game** (heading in the list, explained in the window's Help section;
  5 rows on every tab): reactions the game starts itself, which no choice of
  the pet reaches. Unticked, that kind of pet skips the reaction and carries
  on with what it was doing: **Act Neglected** (a neglected pet's display; the
  neglect itself is unchanged), **Bring Toy In Shame**, **Clothed** (the
  reaction to a garment put on, which can be taking it off again; the garment
  stays on), **Investigate Sprite** (going to look at something noticed) and
  **Painted** (the reaction to the paint brush; the paint stays). The other 26
  game-started goals have no row: something waits on them, they are plumbing,
  or their starters were not all read
  ([the table](../pets/goals.md#behavior-options-the-goal-veto)).
- **Always on (8 on every tab, ticked and greyed):** Idle, Eat, Sleep and the
  baby-care goals Newborn Wriggle, Nurse, Suckle Sprite, Mothering and
  Mothering Groom. Without Idle a pet with nothing to do would get no
  goal; without Eat and Sleep it could not recover. Each is one line like any goal: the greyed, ticked box is the
  only mark, and the line's "?" says in the player's words why it can't be turned off. **In Basket** and **Be On
  Ledge** are boxes, because their callers show that a pet also chooses them:
  unticked, that kind of pet does not go into a basket or up on
  a ledge by its own choice, and a pet the player puts there still settles as
  before (that goal is handed to it directly, not chosen).
- **Enable all and Disable all cover the whole list** of the tab, the two
  headed parts included.
- **A "?" at the end of every line** (port addition) shows, under the line, what is known about it, and hides it
  again; it never ticks or unticks the line's box. It is a small push button inside the line, so a mouse, a tap,
  Enter or Space all work, named "About" and the line's text for assistive technology (`aria-expanded` tells whether
  its box is shown); it works while the boxes wait for the stored choice. The box has the ToolTip colours (black on
  Windows 2000's ToolTip yellow, a black edge) of the port's other notes, Local Files' and Mods' banners. For a goal it
  holds the kinds of pet whose tab lists it ("This goal is for Catz and Bunnyz.") and what the port's goal data and
  docs establish about when a pet starts it. For a switch (the Catz feeding rules or the rules of Extra Options) it
  holds what the rule does. The list is one line a goal.
- **"(Reframed)"** (port addition) marks every line only this port has: the switches and every line of Affinity
  Goals. It stands right before the line's "?", in small grey text (10 pixels, `#808080`, the line's own line height,
  so the line keeps its height). It is text, not a control, so it takes no focus, and the line's box names it as its
  description (`aria-describedby`). The rows decide it, not a list in the window: the `port` flag of each goal row
  (`NATIVE_BEHAVIOR_GOALS`, false for every goal of the game's own, and `NATIVE_AFFINITY_GOALS`), of each rule
  (`NATIVE_AFFINITY_RULES`) and of each switch (`SWITCHES` in `web/petz/browser-behavior-panel.js`). The text is one
  catalog string, `dialog.reframed`, drawn by `classicReframedMark` in `web/shared/browser-classic-dialog-style.js`.
- **The texts are written for the player**: full sentences about their pets that start with what ticking or unticking
  does, with no routine, event or trait numbers and no words of the program. A text may name the pets of the tab it is
  shown on and their young (`{pets}` and `{young}` in `web/content/ui-en.json`: dogs and puppies, cats and kittens,
  pigs and piglets, bunnies and baby bunnies). The facts they leave out (thresholds, chances, the routines) are on
  these pages.
- **Plans are not shown**, neither as boxes nor in the "?". The plans each of the game's own goals starts, read from
  the port's Execute body of that goal, are listed on
  [the goals page](../pets/goals.md#behavior-options-the-goal-veto) (The plans each goal starts).
- **What the box says of a goal** comes from one table (`ABOUT` in
  `web/petz/native-behavior-options.js`, each entry a text `behavior.info.<name>` of `web/content/ui-en.json`), and
  only from what these pages establish: the species refusals and the goals of toys, rooms and the game
  ([the goal veto](../pets/goals.md#behavior-options-the-goal-veto)), the four filters of a periodic search
  ([the goals that compete](../pets/lure-mouse.md#the-goals-that-compete)), the eat filter's treats
  ([what the room needs](../pets/lure-mouse.md#what-the-room-needs)), Lure Mouse
  ([Luring a mouse](../pets/lure-mouse.md)), the eat filter's hunger tiers ([Cats eat mice](../pets/cats-eat-mice.md)),
  Idle ([goal selection](../pets/goals.md#native-goal-selection-groundwork)), Nesting and Put To Bed
  ([breeding](../pets/breeding-and-litters.md) and [their original
  bug](../pets/bugs/original/nesting-and-put-to-bed-search-an-empty-list.md)), the Back Yard's Distant Dog Barking
  ([behavior traits](../pets/behavior-traits.md)), Mate ([pigs and bunnies](../pets/pigs-and-bunnies.md)) and the
  paired goals (below). A goal of which nothing more is established shows its kinds of pet alone; that is most of the
  game's own goals.
- **Paired goals** (Mate, Nurse, Chase Flirt, Run Away Flirt, Look At Lover,
  Circle Together, Sleep Together, Put To Bed and the like): unticked means
  the pet does not start it; a partner that starts one still puts the other
  half on this pet. Refusing that half was not built: the starter's plan waits
  for its partner.

The port's own pet rules are in two places.

- A rule for one kind of pet is a line of that tab's Goals list, among the goals a pet chooses, where its label falls
  in their alphabetical order (compared as `localeCompare` in English, ignoring case), before the headed parts. That
  includes **Cats hunt and eat mice** and **Cats eat fish from bowls** on the Catz tab. Enable all and Disable all leave
  these switches unchanged: both default off and modify the existing eating goal rather than registering new goals. A box a
  deployment has disabled is greyed.
- **Extra Options** is shown once, below the tabs, and holds the three rules
  that are for every kind. It has no buttons.

Both apply at once like the goal boxes, and each line has its "?" with what the rule does.

- **Cats hunt and eat mice** (off by default; a deliberate deviation). The
  original never lets a pet eat a Mouse. On, a hungry cat whose Liveliness is
  90 or more may stalk, catch and eat a Mouse it knows, through the game's own
  eating goal; the Mouse then goes back into its hole. It is uncommon in play:
  a cat knows a Mouse only after it has finished investigating one, and most
  of its pounces miss. Dogs, pigs, bunnies and other cats are unchanged. A
  change applies at once. Kept under `petz-port.cats-eat-mice`. See
  [Cats eat mice](../pets/cats-eat-mice.md#cats-eat-mice-port-addition-deliberate-deviation-off-by-default).
- **Cats eat fish from bowls** (off by default). Hungry cats meeting the same
  maturity and Liveliness requirements can eat the fish at a Goldfish Bowl.
  The fish stays contained and returns after a delay. This choice is independent
  of the mouse rule, applies immediately and is kept under
  `petz-port.cats-eat-fish`. See [Cats eat fish from bowls](../pets/cats-eat-fish.md).
- **Prevent neglect while put away** and **Prevent neglect while game is
  closed** are independent switches, both on by default. They exclude only
  their corresponding inactive intervals from neglect calculations. They do
  not reset existing care history or pause unrelated aging. See
  [Independent neglect protection](../pets/neglect-and-growing-up.md#independent-neglect-protection).
- **Petz grow up while game is closed** (off by default; a deliberate
  deviation). The original gives every pet one growth step at a start on a new
  day, however many days passed. On, the pet gets that step once for each
  calendar day since the last start (at most 20, which takes a newborn to full
  growth). The game reads the choice when it starts, so a change applies at
  the next start. Kept under `petz-port.grow-while-away`. See
  [Growing up while the game is closed](../pets/neglect-and-growing-up.md#growing-up-while-the-game-is-closed-port-addition-deliberate-deviation-off-by-default).

**The order of the groups** is Goals and **Affinity Goals** on each tab, then Extra Options once below the tabs.

**Affinity Goals** (port addition) is a group on every tab, right after Goals, in a scrolling list of its own. Its
first line is the tab's goal for two buddies: **Play Chase With Buddy** on the Dogz tab, **Groom Buddy** on Catz,
**Root Together** on Pigz and **Nap With Buddy** on Bunnyz, all ticked to begin with. Then come 21 rules under four
headings (Same-sex pairs, Different kinds, Parents, Relationships over time), all off to begin with. Every line is
marked "(Reframed)". A rule
between two kinds is one setting shown on both kinds' tabs. Different kinds lists the tab's three pairs of two kinds,
each as its courtship, mating and litter lines where it has them, and then **Mixed looks**, one setting for every pair
shown on all four tabs. A rule that needs another is greyed and keeps its tick while that one is off. Mixed looks
needs any pair's litter line. The group has no Enable all or Disable all, the Goals pair leaves it alone, and it has no
deployment keys. Each line has its "?". What every goal and rule does, the routine it changes and how it is stored are
on [Affinity Goals](../pets/affinity.md#the-group-in-behavior-options).

**Height.** The window opens 690 pixels tall on every tab (`web/petz/browser-behavior-panel.js`). A 1024 by 768 game
view leaves 718 pixels below the menu row and the window area's 12-pixel margins, and 690 keeps a little of that free.
The panel's largest height is its room (`maxHeight: 100%`), so in a smaller room the window is that room's height and
never goes past the game view. Its text is a column (flex layout) in which only the two lists stretch. The note, the
tab row, Extra Options, the error line and the OK, Cancel and Help row keep their height, with the gaps they had. Each list scrolls inside itself, with the "?" boxes of its lines in it, so opening a box in a list never makes the
window taller, and the window's text has no scroll bar of its own at that height.

- Goals and Affinity Goals have equal-height frames. The active tab uses one grid row per frame, each with the same
  share of the available height. The Enable All and Disable All buttons sit inside Goals, so its scrolling list is
  shorter. When only Goals is available it takes the whole space.
- Dragging the size grip gives each frame half of the added height. Changing tabs by mouse or keyboard restores the
  grid after `classicTabs` shows the selected tab.
- Both lists keep room for at least four lines (76 pixels at the classic line height). When space runs out, the
  window body scrolls and the OK, Cancel and Help row stays at the bottom.

On a phone (`web/shared/browser-mobile-layout.js`) the window is as tall as the room the phone gives it, its text
keeps the column, and the OK, Cancel and Help row stays at its bottom. The phone layout needs nothing of its own for this
window. It sets the window's width, its largest height, a 16-pixel font on 22-pixel lines and touch-sized rows and
buttons (44 pixels), and it flattens only the Hosts Options list, so both of these lists keep their own scrolling
there and their scroll position is kept across a new layout. On 22-pixel lines a list's least height is about 129
pixels. A phone row is 52 pixels with its margins, so that is about
two and a half rows at least.

A deployment hides or disables each switch by its key
(`menu.options.behavior_options.cats_eat_mice`, `.neglect_put_away`,
`.neglect_offline`, `.grow_while_away`; the
`menu.options.general_options.*` names of the same switches are still accepted), and the whole
window by `menu.options.behavior_options` or `command.61207`; see
[deployment settings](../../setup/deployment-settings.md). A hidden switch leaves no row,
and a group with no row is not drawn. The unticked goals are kept per
browser and per kind of pet, not per pet, in one record,
`petz-port.behavior-options`; like the other `petz-port.` settings it is in
Backup and Restore and is cleared by Reset rooms and settings. Locked,
unknown and other-kind goals in a stored record are ignored.

Limits: the window, its tabs, its switches, its writes and its "?" boxes are covered by Node tests with a stand-in
page (`tests/petz/browser-behavior-panel.test.mjs`); no browser run of the "?" boxes is recorded yet. The window has
no search box.

## Mutation Options

**Mutation Options...** (command 61211; port addition) is the row after Behavior Options. It opens a port panel like
Behavior Options that sets the chance of each mutation a kitten or puppy can get when it is born, the same chances for
natural litters and for Tools > Breed ([the litter's LnZ genes](../pets/breeding-and-litters.md#the-litters-lnz-genes)).
Changes apply while the game keeps running. **Cancel** restores the chances the window opened with. Escape and the
title-bar X keep the changes, a number typed into a box and not yet entered too. The window keeps one note ("Each
number is the chance, for every kitten or puppy born, that this part may come out different from its parents."); its
**Help** button, after Cancel on its row, opens the window's Help page, Mutation Options ([Help buttons of the port's
windows](help-and-profile.md#help-buttons-of-the-ports-windows)).

Below the note is one group box, **Mutation Chances**, with a line for each mutation of
[native-mutation-rates.js](../../../web/petz/native-mutation-rates.js), in its order:

| Line | What the chance is for | Default |
| --- | --- | --- |
| Eye Color | gene 12, which the litter's mutation `4c80f0` writes into the mother's side of the litter's genome | 10 |
| Eyelid Color | gene 13, the same way | 10 |
| Coat Color 1 to 4 | genes 14 to 17, the coat colours of the four colour areas, the same way | 10 each |
| Markings | gene 19, the share of the marking groups `DoMixSpot` keeps, the same way | 10 |
| Spots | gene 20, the share of the spots `DoMixSpot` keeps, the same way | 10 |
| Eye Shade | the shift of the chosen eye colour by up to five places in the eye colour list | 20 |
| Odd Eyes (Reframed) | one eye of another colour ([native-eye-pair-inheritance.js](../../../web/petz/native-eye-pair-inheritance.js)) | 1 |

The first nine are the original game's chances, and Odd Eyes is the port's own. Each line is the mutation's name, a
number box from 0 to 100, "%", for Odd Eyes the "(Reframed)" mark (its box names the mark as its description), and a
"?" that shows under the line what can come out different and the default chance, in the ToolTip colours of Behavior
Options' "?" boxes. The lines are one CSS grid of five columns (name, box, "%", mark, "?"), so the boxes, the "%" signs,
the mark and the "?" buttons each stand in a column whatever the length of a name. The mark's column takes the room
left, so every "?" ends its line. The window has no fixed height: it is as tall as its lines.

**The number boxes.** A box is the classic sunken edit box of the port's other number fields (Tools > Breed's): the
classes `nd-edit nd-sunken`, 21 pixels high and 60 wide, in the window's 11-pixel font. The page's own stylesheet
(`web/petz/style.css`) gives every input `box-sizing: border-box`, 10 pixels of padding and a 1-pixel border rounded by
8 pixels, and its classic rule for the port panels covers only their buttons and drop-down lists. A number box without
the classic classes is therefore a tall, rounded white box, and at a width of 4em (44 pixels) the padding, the border
and the browser's spin buttons leave about 7 pixels for the digits: "10" shows as "1". The classic rule
(`.nd-window .nd-edit` in `web/shared/browser-classic-dialog-style.js`) takes that padding, border and rounding back: 3
pixels of padding a side, no border, the sunken frame drawn as an inset shadow. 60 pixels then leave 54 for "100" and
the spin buttons, which the style of the classic page dialogs (`web/shared/browser-classic-dialog-layout.js`) hides once
one of those dialogs has been opened.

**How a change reaches the game.** A box's number applies when the box is left or Enter is pressed, and each step of
its spin buttons applies. A box left with anything but a whole number from 0 to 100 shows its chance again. Each change
sends all ten chances through the application's `mutationOptions` (the worker's `mutationSnapshot` and `mutationApply`
commands in the worker runtime), one write at a time with the newest waiting, as Behavior Options' writes are
(`browserLatestWrites`). The game reads the chances as `world.nativeMutationRates`, through `mutationRate`, which
`browser-native-application.js` sets from the record
([browser-mutation-options.js](../../../web/petz/browser-mutation-options.js)) at start and after each change. Cancel
sends the opening chances through the same queue, and the window stays open with the error if that fails, so Cancel
can be tried again.

The chances are kept per browser in one record, `petz-port.mutation-options`
(`{"version": 1, "rates": {"12": 10, ..., "eyeShade": 20, "heterochromia": 1}}`). A record that cannot be read, or of
another version, counts as the defaults, and a rate that is not a whole number from 0 to 100 as its default. Like the
other `petz-port.` settings it is in Backup and Restore and is cleared by Reset rooms and settings. A deployment hides or
disables the window by `menu.options.mutation_options` or `command.61211`; see
[deployment settings](../../setup/deployment-settings.md).

On a phone (`web/shared/browser-mobile-layout.js`) every label and box of the window gets the phone's 44-pixel rows and
every button at least 96 pixels, as in the other port panels. The labels hold only their text (the box is named by
`for`), and the phone layout restyles labels, boxes and buttons in place, so the grid keeps its five columns there.

Limits: the window, its boxes, its writes, its "?" boxes, the record and the wiring are covered by Node tests with a
stand-in page ([browser-mutation-panel.test.mjs](../../../tests/petz/browser-mutation-panel.test.mjs)). The browser
check of the classic panels (`tests/petz/check_browser_classic_panels.py`) measures the window's Help row, the size,
rounding and column of its number boxes, the room "100" has in them and the column of its "?" buttons, on a desktop
page in Edge. No run of that check with this window, and no phone run, is recorded yet.

## Hex Options

Use **Options > Hex Options** for shared palette defaults and the breeding
rule. **Enable Palette Swaps** and **Keep Original Outline And System Colors On
Items** start checked.

Open **File > File Manager > Petz** and click a pet's name to override
any of the three palette settings or switch on textured irises and
transparency. These two effects are off for new pets. When loading older
settings, the game copies the previous drawing choices to existing adopted
pets and keeps explicit overrides. Changes are saved immediately for the pet's
[saved identifier](../../../web/petz/browser-hex-pets.js) in this browser.
Renaming the pet preserves them. Another pet with the same name has its
own settings. The eyelid gene rule always applies to all pets.

- **Enable Palette Swaps** uses named palettes. **Default Palette** supplies
  colors when a pet has no named palette. The list includes **Game Palette**
  and the enabled [palette files](file-storage.md#players-breed-files) loaded
  at startup. An unavailable choice stays in the list until changed, so
  switching its file back on and restarting restores it.
- **Unlock Palette** uses an enabled `petz.bmp` for the default pet colors
  even if palette swaps are off. Without that file the usual game colors remain.
- **Keep Original Outline And System Colors On Items** (on by default) uses only
  coat and eye ramps `10` through `228` from an assigned toy or clothing palette
  and keeps indices `0` through `9` and `229` through `255` (including `244`
  black outlines and pupils, `245` white highlights, `253` transparency and
  Windows system slots) from the Game Palette. Uncheck it, or override **Keep
  Original Outlines** under **File > File Manager > Toyz** or **Clothes**, to
  let an item palette recolor outline and system slots too.
- **Textured Irises** uses the iris ball's texture.
- **Enable Transparency** treats color 253 as transparent.
- **Use Alternate Eyelid Gene Colors** reads the eyelid genes for colors 91 and 30 as
  colors 45 and 115. It also affects existing carriers. Switching it off
  restores the normal interpretation without rewriting saved genes.

In Hex Options, changes apply immediately. OK, the caption X and Escape keep them.
Cancel restores the values from when the window opened, including when a change
is still reaching the worker. Help opens the
[Hex Options page](../../../web/content/help/hex-options.md).

The [options panel](../../../web/petz/browser-options-panels.js) queues
complete choices independently of the other windows. The
[settings service](../../../web/petz/browser-hex-options.js)
keeps them in `petz-port.hex-options` and updates `world.nativeHexOptions`
in place. Reset rooms and settings restores the defaults.

## Options > Keybind Options

The camera shortcut defaults to Space. The four arrow keys default to the original
toy-driving controls (forward, backward, left and right). Each can be assigned a
letter, digit, arrow key or Space, or left unassigned; a key cannot serve two actions.
These are physical browser keys. Mouse and touch controls stay as they are.

Changes save immediately. OK, Escape and the title-bar X keep them. Cancel restores
the opening snapshot, waiting for any pending worker preview first.
Reset Defaults restores Space and the four arrows and can itself be cancelled.
The window keeps one line ("Choose a single key for each control."); its **Help** button, after Cancel on its row,
opens the window's Help page, Keybind Options ([Help buttons of the port's
windows](help-and-profile.md#help-buttons-of-the-ports-windows)).
The game releases held bindings when settings change or focus leaves gameplay.
The camera shortcut remains active throughout the open Petz Photo dialog, including
when its checkboxes or buttons have focus. It repeats the current Take-photo mode
without changing those controls. Held-key repeats and presses during an active
capture are consumed without starting another capture. Text entry and other
dialogs retain their normal keyboard controls.
Bindings are stored as `petz-port.keybinds`, included in player backups and cleared
by Reset rooms/settings. Deployment restrictions use
`menu.options.keybind_options` and `command.61206`, under `menu.options`.

## Keyboard

The game's window receives the keyboard messages a Windows PC would send.
Each browser key (`KeyboardEvent.code`) maps to the Windows US-layout scan
code, extended bit and virtual key, taken from Windows' own `kbdus.dll`
tables. Letter, digit and punctuation keys use the browser's layout key, so a
non-US layout gives the same key Windows would. The original window procedure
only acts on Space (WM_KEYDOWN/WM_KEYUP); every other key is ignored, as in
Windows. The configured camera key (Space by default) takes a photo, or brings an open Petz Photo dialog to the front
(see [Petz Photo](petz-photo.md#petz-photo-the-case-camera)).

- Alt (without Ctrl) and F10 send WM_SYSKEYDOWN/WM_SYSKEYUP. Ctrl+Alt and
  AltGr send WM_KEYDOWN. Alt released with no other key in between is
  WM_SYSKEYUP; otherwise it is WM_KEYUP.
- Print Screen sends only its release, because Windows' screen capture takes
  the press. Alt+Print Screen sends the SysRq scan code. Pause sends VK_PAUSE,
  and Ctrl+Pause sends Break (VK_CANCEL).
- The numeric keypad follows Num Lock: digits with it on, navigation keys with
  it off.
- F13–F24, the Windows and Menu keys, and the browser, volume, media, mail,
  launch and Sleep keys are delivered with their Windows virtual keys.
- Keys Windows never sends to a window are ignored and never stop the game:
  Fn and Fn Lock, Power, Wake, Eject, Help, the old Sun editing keys, the extra
  calculator-keypad keys, and any key the browser reports as Unidentified.
- Not modeled: Windows' keyboard menu mode (Alt or F10 opening the menu bar),
  Alt+F4 closing the game, and the original's Ctrl+letter accelerators (table
  125). The page menu bar owns the menus.

The mouse wheel over the game sends WM_MOUSEWHEEL, as Windows 98 and later do:
the signed delta in the high word of wParam (120 a notch, positive away from
the user), the key state in the low word, and the screen point in lParam. The
original window procedure has no WM_MOUSEWHEEL case and passes it to
DefWindowProc, so it does nothing there; the port uses it only to scroll the
Case inventory (see [Suitcase toys](rehoming-and-sharing.md#suitcase-toys)).

A middle-button click over the game, including the Case camera, has no game
action. The client adapter sends WM_MBUTTONDOWN, WM_MBUTTONUP and
WM_MBUTTONDBLCLK (519-521), and the application passes them to the browser's
DefWindowProc adapter, which returns zero without changing held left/right
buttons or capture. The gallery shortcut remains right-click or Alt+left-click.
The message identity follows [Microsoft's WM_MBUTTONDOWN reference](https://learn.microsoft.com/en-us/windows/win32/inputdev/wm-mbuttondown).

Native dialog trackbars also accept the wheel through their window procedure,
including the Editor's subclassed slider. Each whole notch moves one line,
clamped to the range; away moves toward the minimum (left, or up for a vertical
trackbar). Partial deltas accumulate. Horizontal and vertical controls send
`WM_HSCROLL` and `WM_VSCROLL` respectively, followed by `TB_ENDTRACK`, so values
and labels update through their existing dialog handlers. This is a port
addition in `web/petz/browser-trackbar-wheel.js` and
`web/petz/browser-intro-dialog-platform.js`; Windows wheel behavior was not measured
for comparison. See [wheel checks](../testing/interface-controls.md#trackbar-mouse-wheel).

## Bugs

- [Options panels outside the visible game area](bugs/port/options-panels-outside-visible-area.md)
- [Debug room outlines were offset from the displayed scene](bugs/port/debug-room-geometry-offset.md)
- [Debug room labels overlapped](bugs/port/debug-room-labels-overlap.md)
- [Screen saver activation failed on Windows](bugs/port/screen-saver-activation-failed-on-windows.md)
- [Name tag on the empty Case door](bugs/port/name-tag-on-the-empty-case-door.md)

- [Weather Effects preference is restored at startup](bugs/original/weather-effects-resets-at-startup.md) (original game): The saved Weather Effects option is never read back at start-up.
- [Compressed Time resumes after switching late in the hour](bugs/original/compressed-time-stops-when-switched-late-in-the-hour.md) (original game): A switch to Compressed Time late in the hour sets a deadline the minute never reaches.
- [Toys held by the Case are destroyed](../world/bugs/original/cleanup-destroys-toys-held-by-the-case.md) (original game): Cleanup deletes the toys resting on the Case without giving them a row.
- [Entering the Adoption Center with the tips Banner stopped the game](bugs/port/entering-the-adoption-center-with-the-tips-banner-stopped-the-game.md) (port): The tips Banner's +208 had no answer.
- [Turning off on-screen tips stopped the game](bugs/port/turning-off-on-screen-tips-stopped-the-game.md) (port): The Banner's move to the Crib asked the host for missing services.
- [Cleanup with a Mouse holding a toy stopped the game](../world/bugs/port/cleanup-with-a-mouse-holding-a-toy-stopped-the-game.md) (port): The removed sprite's +1c and +20 were answered only for live tables.

## Online Options

Open **Options > Online Options...** before Run or while playing. **Enable Rehome** starts checked. Its server defaults to the current site in a browser and to `https://reframed.petzonline.party` in the installed game. Enter an HTTP or HTTPS origin with no path, credentials, query, or fragment. An HTTPS game page requires HTTPS. **Reset** beside the address restores the default.

**Every change applies at once** (port design, in both games): a check box as it is clicked, a server when its field
is committed (Enter, or the field losing the focus: one commit for both) and when Reset puts the default back. A
server is checked as it is committed; a refused one applies nothing, stays in its field as typed, and the window's
error line says why until a later change of a server or of the update settings applies. A server typed and not
committed is not applied: Escape closes the window without it. The window has no OK and no Cancel; **Close**, Escape
and the title-bar close button (X) only close it. A change of the Rehome switch or server tells the rehoming window
and, in the worker runtime, the game's own copy once (the setting notifies only a real change), so turning Rehome off
or naming another server ends a visiting pet's visit at that moment.

**Crash and bug reports** (port addition, Petz 5) decides where **Send report** goes, in the crash popup, in the calm
window of an error the game recovered from and in Help > Report a Bug.... **Allow sending reports** starts checked.
Cleared, none of these windows offers Send report or an attachment box and no server is asked, as on a server that
takes no reports. Copy and Download keep working, and Report a Bug... says "Sending reports is turned off in Options >
Online Options." **Report server** takes an origin by Rehome's rules above and has Rehome's default: the current site
in a browser, `https://reframed.petzonline.party` in the installed game, whose own local server takes no reports.
**Reset** restores it. Both apply at once, as Rehome's do; a refused server changes nothing. The choices are kept per
browser (`petz-port.reports-enabled`, `petz-port.reports-server`), and Reset rooms
and settings clears them with Rehome's. Oddballz's window has the same section, with choices of its own, kept in its
preferences ([Oddballz: reports and Online Options](../../oddballz/page-and-dialogs.md#reports-and-online-options)).

**Disable online** (port addition) is a check box at the left end of the row of Close, in both games' Online
Options. It is ticked while every online switch of the window is off: Enable Rehome, Allow sending reports and, in the
installed game, the automatic update check once its settings are read. Ticking it turns them all off; clearing it
puts back the switches as they were before it was ticked, or turns them all on when none was. Each switch it moves
applies at once, as a click on that switch does. While **Disable Online** is checked, the service switches,
server fields and Reset buttons are greyed out. Server addresses stay unchanged. A window without any online
switch has no such box.

With the current site, Send report works as it always did: the page's own `POST /api/crash-reports` with the settings
of its runtime configuration. With another server, each report window asks that server for its settings as it opens
(`GET /api/crash-reports`, the same `crashReports` settings), and says "Asking https://reframed.petzonline.party
whether it takes reports…" (with the server's origin) until it answers. Send report and the attachment boxes then come
with the settings that server gives, and the picture of the game is taken at that moment, a short time after the window
opened. A server that cannot be reached, answers anything else, takes no reports or does not accept this site's pages
leaves Send report out, and the window says, with the server's origin first, "… could not be reached or does not take
reports from this game, so Send report is not offered. You can copy or download the report instead." The installed
game reaches the server through its local forwarder
(`desktop/src/reports.rs`, with Rehome's rules: only the game page, the chosen origin pinned in each request, bounded
requests and answers, no redirects or cookies). A page in a browser reaches another site through the network worker
Rehome uses, and that site must list the page's origin
([deployment settings](../../setup/deployment-settings.md#crash-report-collection), reports from a game elsewhere). Asking
for the settings sends nothing of the report or of the game, and nothing of a report is sent before Send report is
pressed. That server learns only that a report window opened. The design follows
Rehome's so that a browser page keeps sending to its own server unless the player names another, while the installed
game, which has no report server, sends to the public site. Checks:
[sending to another report server](../../testing/crash-and-bug-reports.md#sending-to-another-report-server).

Desktop Petz and Oddballz also show the update server and **Check for updates automatically**, initially checked. Reset restores the packaged release endpoint. The desktop updater checks on launch even with **Skip The Intro** selected. **Help > Check for Updates** is available only on desktop. It checks the saved server once without changing the automatic setting. After an update downloads, the desktop host prompts with **Restart** or **Later**. Choosing **Later** keeps playing with a **Restart** button on the menu bar, and choosing **Restart** saves directly without the quit confirmation before installing and restarting. Each change of either writes both to the installed game's own server (`desktop/src/update_settings.rs`, which checks the server), one write at a time: a change made while one is under way waits, the newest taking the place of any that waits, and a window opened meanwhile reads them after the writes. A write the installed game refuses shows on the error line. Oddballz's window has no Rehome section: Oddballz has no rehoming.

Hosts can hide or disable the menu or command using `menu.options`, `menu.options.online_options`, or `command.61210`. Petz player backups include the browser's Rehome and report preferences when settings are included. Desktop update preferences are stored by the installed application.

Custom-server acceptance covers disabling Rehome during play, switching away from a pool,
resetting to a host without a local pool, and keeping claims tied to their issuing server.
The desktop transport starts on the first Rehome request. The local menu and request tests use
controlled transports. Installed-app verification still needs online and disconnected launches
and a signed update from an older installed version on each platform.
