# The playscene Editor and custom playscenes

[Documentation](../../README.md) | [World](README.md)

The original Editor as the port runs it: describing and saving a playscene, opening and leaving it, its objects, bitmaps and sounds, and playing in a custom playscene.

## Editor: describing and saving a playscene

During Save, picture-validation notices belong to the Save continuation.
Synchronous serializers collect owned copies of their notice arguments, then
the task shows each original bitmap error before entering the original typed
save-failure catch. This prevents a separately queued picture notice and Save's
own failure dialog from overlapping. Error codes and parameters survive the
notice's clearing step; unsuccessful saves do not create an output file.
Normal Browse validation keeps its existing owner. See
[save validation checks](../testing/playscene-editor.md#editor-save-picture-validation-order).

Wizard commands from `15c30` reach the original bodies. Next and Prev
travel pages; the Goto menu (`0x53fc+n`) shows any page through `1000ff00`,
asking with SmartMessageBox `401df0` (0x1f54/0x1f55) before leaving an unsaved
final page. Advanced Options On/Off and the page-4 checkbox store
"Playscene Editor Advanced" through SetInstData. Pages 9, 10, 19 and 20
initialize from the Area (`11aa7`–`11c6c`). Rollable reads its checkbox twice
and, when ticked, pushes event 0x36 to all pets; Growable stores its byte.

Save (`10010550`) reads the name, rejects `\/:*?"<>|`, and builds
`<root>\Resource\Area\<name>.env`. An existing file's header is read by
`1000d830`; a different saved id asks before overwriting. The scene stream
`1000cd50` writes:

- the header (`1000d670`): signature, author (defaulting to the player name),
  description, name, and an id drawn from CRT `rand`/`GetTickCount` only when
  it is zero;
- the scene properties, the Horizon and the object vectors;
- four background-sound groups and the `done` terminator.

The ostrstream grows by the XMemory size kept by MSVCIRT `setbuf`. After the
binary ofstream closes, the original registers the custom scene (`1000bdc0`),
refreshes `UserAreaFindFiles::Find`, rebuilds the Go To menu, retitles the
wizard and shows "Playscene Saved". Its two typed catches and every message box
are ported. The original leaks the serialized buffer on every save; the port
frees it ([bug fix](bugs/original/saving-a-playscene-leaks-its-copy.md)).

Saving over a playscene that is already registered (`10010b98`..`10010bd9`)
takes the old room out of the scene list (Oberon::RemArea), deletes it when it
is an Area_Editor (`__RTDynamicCast`, then its deleting destructor) and loads
the file as a new room (+98 `1000bdc0`). The old room's destructor ends in
`~DownloadArea`, which writes the place of the game window (`s_AreaLoc`
`66a0c8`) to the options and empties it (`4aff81`..`4affdb`), as it does when
the game closes. The new room is initialized by Area::RealInitArea `4ad790`
(`1000bed7`), which does not read the place back; only
DownloadArea::RealInitArea (`4b0060`) and TransitionArea::RealInitArea
(`4b1410`) do. The next room places the window from that place
(DownloadArea::MoveMyWindow `4b0bb0`). The port keeps the place across the
replacement ([bug fix](bugs/original/saving-over-a-playscene-empties-the-window-place.md)).

The browser has no Windows message loop inside a menu command. SmartMessageBox
is a yielded request that button commands resume (`procedureAsync`); the Save
menu and Goto from an unsaved final page report the continuation as an explicit
error. The ofstream writes into the session's virtual file system and sends the
original directory notifications. When it closes a
`<root>\Resource\Area\<name>.env` file, the bytes are committed to a browser
playscene store (`petz-native.playscenes.v1`,
[`browser-native-playscene-storage.js`](../../../web/petz/browser-native-playscene-storage.js)),
kept apart from the pet store. The next message ("Playscene Saved") waits for
that commit. If the commit fails, the game's error display reports it, because
native code never checks the result of an ofstream close. At startup the stored
playscenes are mounted into `Resource\Area` after the shipped modules and before
native startup, so `UserAreaFindFiles::Find` and the Go To "Custom Scenes"
submenu list them. A stored name that matches a shipped module is never mounted
over it, just as the Editor's save refuses to overwrite a file without a
playscene header.

`tests/petz/check_browser_native_editor_save.py` drives Advanced, Roll, Grow, the
description, the name and Save with real input in both runtimes. It reads the
243-byte file back in the original layout, and checks the custom-scene catalog,
the title and the stored copy. After a page reload, and again after a ZIP
backup is restored into empty browser storage, Go To > Custom Scenes lists the
playscene, the Editor's startup catalog holds it, and the native ifstream reads
the exact saved bytes. Still explicit boundaries:

- bitmap, icon and sound embedding, and object rows;
- the name dialogs `0xd1`/`0x12e`, and re-saving a loaded scene;
- object rows other than ledges (+cf4), mouseholes (+d00), both kinds of
  area (+d0c, +d18) and paths (+d24), and embedded sound files
  when a playscene is read (see below).

## Editor: opening a playscene, leaving and re-entering

[`native-editor-open.js`](../../../web/petz/native-editor-open.js)
ports the reader `1000d910` and its three callers.

- **Opening from the wizard.** Page 0's scene list (`1000fc80`) reads the
  chosen row. Row 0, "Create New Playscene", runs Reset (`10014cd0`) and
  empties the name. Another row whose text differs from the current name
  (`_stricmp`) becomes the name, and `100101a0` opens
  `<root>\Resource\Area\<name>.env` with flag 1. The backdrop
  (`1000f2f0` → `1000f300(0)`) and the title follow.
- **Open (`100101a0`).** It runs Reset before reading. Its `ErrorType`
  catch turns error 9, and error 1 whose size (`sscanf "%ld"`) is outside
  0..3,000,000, into error 9 with the path. Error 1 inside that range is
  swallowed; any other error is rethrown. Afterwards the Horizon is redrawn
  (`+300`) and the scene is marked saved (`+ce4`).
- **Reader (`1000d910`).** It clears `+f44`, reads the header (`1000d830`)
  into `+ca0`, then:
  - the properties, the `+c94` and four sound-name string vectors
    (`10018110`), the Horizon (`StreamIn` `100013d0`) and `+d74`;
  - six object counts; each starts at -1, so a failed read or a count that
    does not match its vector is error 9.

  Flag 0 (entering a custom scene) also reads the bitmap and the
  "more"/"done" sound list. It sets `+f44` at the end.
- **A picture file that is not there.** With flag 1 the reader validates each
  picture of an interaction's sprite and of a flying sprite by its recorded
  file name (CheckForValidBitmap `436ef0`(name, 1, 0)), and the backdrop
  (`1000f300`) validates its file when the scene carries no embedded backdrop
  in memory. A file that cannot be loaded gives ErrorMessage `401380` ("Error
  loading BMP", "Asset not found", the file's name): a box with one button
  whose answer nothing reads. The sprite then loses every picture name and the
  backdrop its name, and the Editor goes on with a blank backdrop and an
  interaction without its sprite. The saved file is not changed, and playing
  the scene uses its embedded copies. The readers are not tasks, so the port
  hands each box to the application's task owner, as a window procedure hands
  on a task that reached a modal dialog
  ([`native-editor-bitmap.js`](../../../web/petz/native-editor-bitmap.js)):
  the boxes of one run are shown in the order the files were read, each with
  its own file name, and the reader continues at once. The difference from the
  original is the order alone: there the reader waits for each OK, here the
  Editor has finished opening the scene behind the first box. Inside the
  game's own update (DoWM_TIMER, `6587d0`) the original queues the error
  instead of showing a box, and so does the port. Checked by
  `tests/petz/check_browser_native_editor_missing_pictures.py` on both runtimes.
- **Leaving.** KillTempAlpo (`1000c730`) calls `1000ca80` outside mode 22.
  It streams the scene with `1000cd50` flag 1 (stopping after `+d74`) into a
  dynamic ostrstream, then writes "Playscene Editor State Size/Data",
  "Playscene Wiz Page" and "Playscene Editor Name" with
  SetInstData/SetInstCString. The original leaks the stream copy; the port
  frees it ([bug fix](bugs/original/saving-a-playscene-leaks-its-copy.md)).
- **Entering again.** Restore (`1000cba0`) finds a positive size and reads
  the data through an istrstream with flag 1. Its `ErrorType` catch runs
  Reset, so a damaged state starts a fresh scene. The name and page are then
  read as before.

These values live in the original registry key
(`HKLM\Software\StudioMythos\Petz 5\4.00.00`), as "Playscene Editor Advanced"
does. The original writes them immediately and keeps them across launches. In
the browser the registry is the option store: writes are saved when the next
world checkpoint commits, and survive a reload. A fresh browser profile that
restores only a playscene/pet backup starts with Advanced off, as a machine
without the registry entry would.

Leaving needed two Editor dispatches:
- A press in the Editor scene runs the dynamic cast from AlpoSprite to
  Sprite_Interaction. Only Editor.env defines that class, and its
  Outline/Horizon are not one, so exe and other-module sprites give null.
- The next scene's backdrop clear deletes the Editor draw port through its
  `+0` (`1000c710`: `~XDrawPort` then `PetzDelete`).

Entering a custom scene from Go To > Custom Scenes (mode 22) reaches
`100101a0`. Interaction rows, with their embedded bitmaps, now load there too
(see [Editor: loading bitmaps](#editor-loading-bitmaps-and-embedding-them-in-the-playscene)).
The saved sound files ("more" rows, `1000e16d`) load there too (see
[Editor: sounds](#editor-sounds)).

Pets in the Editor:

- **Pets in the Editor.** The Editor's Area keeps the exe's region and
  wall-climbing bodies (its +b0 and +ec are thunks to Area::GetAdjRegion
  `4ad510` and Area::GetHasClimbableWalls `4b2670`; the port routes them in
  `native-area-permissions.js`, which counts the Editor Area among its known
  tables, answers +ec with 0 and +b0 with the base region answer), so a
  pet's goals that ask
  for a region (burying) or for climbable walls get the base answers.
- **Region questions from pets.** The Editor's region rows 0, 2, 3 and 8
  carry the Area's +c6c interface, whose +8 (`1000e750`) answers 0 (hole) from
  the scene's hole (+c88) or any below-horizon area's hole, 2 (growable) from
  +c8d or any below-horizon area, 3 (hangable) from any above-horizon area, and
  8 (rollable) from +c8c or any below-horizon area; any other question is 0
  (`native-area-permissions.js`).

## Editor: objects, starting with above-horizon areas

The Editor keeps six object vectors: ledges (+cf4, page 3, Sprite_Ledge
`10007a80`), mouseholes (+d00, page 17, Sprite_Mousehole_Outline `10004980`),
below-horizon areas (+d0c, page 12, Sprite_Surface_Below `100041f0`),
above-horizon areas (+d18, page 13, Sprite_Surface_Above `10003e20`), paths
(+d24, page 14, Sprite_Path `10005820`) and interactions (+d30, page 15,
Sprite_Interaction `10008190`). All are Sprite_Outline objects.
[`native-editor-objects.js`](../../../web/petz/native-editor-objects.js)
ports the shared outline editing and all six classes: above-horizon areas,
mouseholes, ledges, below-horizon areas, paths and interactions.

- **Mouse editing** (Host +0 RunClicks `100025a0`). A left press on a point
  drags it; on a segment it inserts a point (+310); inside a closed outline it
  moves the whole outline. Releasing over another point removes the duplicate,
  and an outline dropped offscreen or smaller than 20×20 is marked for deletion
  (+3cac, deleted by the Editor update). A right press inside a closed outline
  loads its menu into Editor +f64; the Editor timer then calls TrackPopupMenu.
- **Drawing** (+74 `100032d0`). XDrawPort::XDrawLine `467780`
  (`native-draw-port-line.js`) draws the dashed outline in palette 0xf4 (0xf9
  when selected), with point boxes and a blinking hover box.
- **New Area** (page 13) builds a 5-point rectangle at the first free spot
  (`10001c80`: not over an identical area, the Case or the dialog), placed from
  the Horizon height at x=100, and selects it. Remove All is `10014f00` with
  flag 0.
- **Popup** (exe menu 205). Hangable and Gazeable Yes/No set +3cc1/+3cc0,
  Select This Area selects it, and Delete marks it. In the original only
  Hangable is ever queried (Editor region query type 3); Gazeable is saved but
  unused.
- **Rows.** The save row `1000cf75` writes +3cc0, +3cc1 and the Outline
  stream; the reader `1000d910` constructs the area unselected and out of the
  scene, then reads the same bytes.
- **Mouseholes** (page 17, Sprite_Mousehole_Outline `10004980`, tables
  1ede4/1edb0/1eda0/1ed90, virtual base +3cc8). A mousehole is a closed
  rectangle outline (+3c60/+3c61) with menu 202 and kind 0xb. New Mousehole
  (dialog 0x4df, 167a6) places a 40×40 rectangle from the Horizon height at
  x=100 (`10001c80`). The constructor also builds the mousehole's own
  Sprite_Lair (exe `49cb30` with the Editor's tables 1eaac/1ea9c/1ea8c). It
  runs InitLair with the rectangle, appends the Lair to the Area's Lair list
  (+680) and hosts it in the Area (+14). ComputeBounds (+2fc `100051c0`)
  keeps the Lair's rectangle at the outline bounds less 8 on each side, so it
  follows every drag, StreamIn and placement.
- **Deleting a mousehole** (10004d90/10004df0). Unless Shell +2d is set, the
  Lair leaves +680. If it is the only Lair, it is kept and moved just off a
  random side of the screen (one rand). Otherwise it is removed. Each mouse
  whose lair index (+3d60) is out of range picks again (+4ac), rand is
  drawn once per mouse, and the Lair is deleted. A second mouse listing is
  made whose casts are unused (an original finding, kept).
- **Mousehole rows.** The save row is StreamOut only; 1000d910's +d00 row
  constructs the mousehole unselected (fresh 0) and runs StreamIn.
- **Mice.** The Editor Area's +d0 is the imported Area::GetLairList (`4ad550`,
  +680), and +e8 (`1000b420`) is true while a mousehole exists. So mice in
  the Editor use the mousehole Lairs as soon as one exists.

The application UI bundle (v14) carries every outline popup: ledge 200,
mousehole 202, below-horizon area 204, above-horizon area 205, interaction 207
and path 220 (each constructor stores the id at +3cb0; +304 loads it and takes
submenu 0). TrackPopupMenu accepts TPM_RIGHTBUTTON, and the Editor dialog
receives WM_EXITMENULOOP, which clears Shell +554. A right press only reaches an
outline while s_UserStop is empty: a sprite under the cursor that takes it in
the AlpoSprite input phase first (the Case, a mouse) leaves the outline without
a popup (inferred, not instrumented). New Area (1683e) deletes its allocation
when the constructor throws (EH state 3, 1001bfa1 → 10017b00). Original
findings kept as they are: Gazeable does nothing; every object popup leaks its
loaded menu handle; XDrawLine draws zero and negative slopes slightly crooked;
the debug "random coordinate" arguments call `rand`.

- **Mice in the Editor.** With a mousehole present a mouse comes out of an
  Editor Lair. Its queries reach the Editor outlines (+68/+18c are the imported
  XSprite::GetShouldIBeDeleted 4883 and AlpoSprite::GetAdjValue 4111, also used
  by GetUniqueId screening) and the Editor Area (+e4 is the imported
  Area::GetHasCockroaches `4b2670`, false; +e8 is `1000b420`; +bc is the
  imported DownloadArea::GetHorizonAt `4afd20`). The Area's +10c (`1000ee80`) is
  local and not routed. Only the paths the browser check reaches are routed;
  longer mouse activity in the Editor may still reach an explicit boundary.
- **Ledges** (page 3, Sprite_Ledge `10007a80`, tables 1f898/1f864/1f854/1f844,
  virtual base +3cc8). A ledge is a closed rectangle outline (+3c60/+3c61)
  with menu 200 and kind 2. New Ledge (dialog 0x4d6, `16748`) selects the
  fresh outline before it has points and places it with `10001c80` from the
  static rectangle 200,150,270,158 (`10024f30`, stored only by the module's
  CRT initializer `10007a50`; no Horizon offset), so a new ledge is 70×8. The
  constructor takes the first Ledge in the Area's ledge list (+658) that is
  exactly one pixel wide and moves it (Ledge::SetBounds `4c6cc0`); otherwise
  it builds an exe Ledge (`4c6b50`, pets allowed) with the Editor's Ledge
  table 1f834 and appends it to +658. ComputeBounds (+2fc `10008080`) keeps
  the Ledge at the outline bounds less 8 on each side, so it follows every
  drag, StreamIn and placement.
- **Deleting a ledge** (`10007ea0`/`10007ed0`). The Ledge never leaves +658:
  SetBounds moves it to the screen's bottom-right pixel (Shell +2ac's
  right−1, bottom−1, right, bottom), which is how the next New Ledge finds
  it. Shell +2d is not tested. The Outline destructor body follows. Pets keep
  their references; the moved Ledge stays allowed for pets until a new ledge
  reuses it or the scene closes, when the Area destructor deletes every +658
  Ledge through its +8 (`10007e80`: Ledge::~Ledge, PetzDelete). Both are
  original findings, kept.
- **Ledge rows.** The save row is StreamOut only; 1000d910's +cf4 row
  constructs the ledge unselected (fresh 0) and runs StreamIn, which moves
  its Ledge into place.
- **Pets and Editor ledges.** The Editor Area's +ac is the imported
  Area::GetLedgeList (`4ae420`), so pets see the Ledges as soon as they
  exist. Pets add themselves to a ledge's +1c owner list only on sprite
  ledges, so this list stays empty for Editor ledges and SetBounds notifies
  nobody. A pet jumping onto an Editor ledge has not been observed yet.
- **Placement retries** (`10001c80`) keep one view of the frame's Case link
  (+64) for every attempt.
- **Below-horizon areas** (page 12, Sprite_Surface_Below `100041f0`, tables
  1e760/1e72c/1e71c/1e70c, virtual base +3ce0, a 0x3cec allocation). A
  BelowSurfaceDesc at +3cc0 holds the footprint (+3cc0), hole (+3cc4),
  rollable (+3cc8), growable (+3cc9), bounciness (+3ccc, 0x32 after Reset
  `100044e0`) and the contact sounds (a pfvector<mystring> at +3cd0). New
  Area on page 12 (1683e, EH state 2) places it like an above-horizon area
  and copies the scene defaults (Editor +c84..+c9f, every sound included).
  The deleting destructor (`10004600`/`10004680`) frees the sounds, then
  runs the Outline destructor.
- **Below-horizon popup** (exe menu 204, `10015210`). It checks the current
  Footprint, Hole, Rollable and Growable rows. Contact Soundz (`10017650`)
  lists each sound with Preview/Stop/Remove (0x2ee0/0x32c8/0x36b0 + i, run
  by the area's +2e4 `10004800`), or "NO SOUNDS SELECTED" (id 10, which has
  no command row).
  - Footprint (`15d97`) sets 0..4 (NONE, Light, Dirt, Sand, Water).
  - Hole is UpdateHole `10012560`: adding a hole sends event 0x35 to every
    pet.
  - Rollable and Growable (`16093`/`16263`/`1615d`/`161e4`) set their bytes.
    Rollable sends event 0x36 only when its old byte was set, so only
    Rollable > No sends it (an original finding, kept).
  - Each change draws the "random included coordinate" rand pair.
  - Bounciness has no command; its slider is WM_MENUSELECT's `100159c0`.
  - Remove is ported (an index at or past the last removes the last one, as
    in the original). Preview, Stop and Add / Remove Sounds are ported (see
    [Editor: sounds](#editor-sounds)).
- **Below-horizon rows.** The save row `1000cee4` writes the five desc
  fields, the sounds (10018340) and the Outline. `1000d1db` adds every
  area's sounds to the saved file's sound list. 1000d910's +d0c row reads
  them back.
- **Pets and below-horizon areas.** The Editor's GetPropertyAt (`1000e520`)
  hit-tests the areas with Contains, so GetBounceyAt (+d8) uses an area's
  bounciness. PlayFootstep (+10c, `1000ee80`) plays one of the point's
  contact sounds at random. Unless the foot is 2, it leaves a footprint:
  "%c1" from "\0CDSW\0", an exe Sprite_Foot with the Editor's own tables
  2049c/2048c/2047c. It plays no footstep sound. A pet walking in the
  Editor has not been observed yet.
- **Paths** (page 14, Sprite_Path `10005820`, tables 1f4d0/1f49c/1f48c/1f47c,
  virtual base +3d28, a 0x3d34 allocation). A path is an open polyline
  (+3c60/+3c61 clear, +3c62 set) with menu 220 and kind 0xe. Its own fields
  are speed +3cc0 (50), offscreen pause +3cc4 (14, an index into Editor +f14
  through (+f18 × value) / 101), travel direction +3cc8, the bitmap names
  +3ccc (a pfvector<mystring>), embedded bitmaps +3cd8 (a pfvector<XMemory*>),
  transparency +3ce4 (-1 none, -2 upper-left corner), frame rate +3ce8 (50),
  frame direction +3cec, the flying Sprite_StaticBMP +3cf0, the next start
  tick +3cf4, its segment +3cf8 and the travel sign +3d1c (one CRT `rand` in
  the constructor: odd -1, even 1). The constructor's unwind (1001af01) is
  the virtual base when most derived, `100016e0`, `10004490` (+3ccc) and
  `10005cb0` (+3cd8).
- **New Path** (dialog 266, control 0x4ec, `168e9`, EH state 0) builds the
  line (0,75)–(1024,75). While a two-point object of the page has the same
  points it moves down by 40; once its first point passes the screen bottom
  less 10 (Shell +2b8) it goes back to 75, so a fourth stacked path can land
  on the first one (an original finding, kept). There is no `10001c80`
  placement. LoadInfo "Path", then the Outline initialization inlined, a
  select when fresh, and +2f8(0).
- **Path editing.** RunClicks is the shared Outline body: a left press on the
  line inserts the mouse point (+310 InsertPtAt `100067d0`, the growth of
  `100183b0`) and drags it, and a dropped point over another removes the
  other one (+30c RemovePt `10006770`, which steps +3cf8 back when the point
  is at or before it). A right press over a segment (not inside an outline,
  since a path is open) opens the popup.
- **Path popup** (+304 InitOutlineMenu `100064d0`, exe menu 220). It checks
  Travel Direction (0x4eec + direction) and Transparent Color (0x4ef3/0x4ef4/
  0x4ef5). Without bitmaps it grays Start Sprite Now, Travel Speed and
  Offscreen Pause, and by position the Travel Direction and Transparent Color
  submenus (found with GetMenuItemInfoA(MIIM_SUBMENU) and GetMenuItemID).
  With at most one bitmap it removes the Frame Direction submenu and Frame
  Rate (RemoveMenu, which leaves the removed submenu undestroyed), then
  checks a Frame Direction row that is no longer in the menu. Both are
  original findings, kept. The UI resources provide GetMenuItemID.
- **Path commands.** The 15c30 arm `165f4` sends 0x4ee8, 0x4ee9, 0x4eec–0x4ef5
  (and the interaction rows) to +2f4(hwnd, wParam, 0) of the +f74 outline:
  ProcessOutlineMenu `100078c0`. Start Sprite Now clears +3cf4. Travel
  Direction sets +3cc8 and the sign (Left to Right 1, Right to Left -1,
  Random draws one `rand`: odd 1, even -1; Back and Forth keeps it). Frame
  Direction Forwards clears +3cec and sets +3d24 to 1; Back and Forth sets
  +3cec. Transparent Color None and Upper Left Corner set +3ce4. Travel Speed
  (0x4eea) and Offscreen Pause (0x4eeb) have no WM_COMMAND row (their sliders
  are WM_MENUSELECT's `100159c0`), and Frame Rate reaches +2f4 and does
  nothing. Select This Path is `16594`, Delete This Path (0x4ef6) is `16474`.
- **Path rows.** StreamOut (+31c `10006320`, flag) writes the points, +3cb4,
  +3cc0, +3cc4, +3cc8, the names (mystring::StreamOut), +3ce8, +3cec, +3ce4,
  then the embedded bitmaps: 0 unless the saved file (flag 0) has names;
  then (`1000640f`) the count and each file's XMemory::StreamOut copy
  (CheckForValidBitmap(name, 1, 1), XLoadFromFile "rb", flags 0, 1). StreamIn
  (`100061d5`) reads each copy into PetzNew(0x20) XMemory(0) with the Editor's
  table 1f804; a custom scene (flag 0) keeps it in +3cd8, and deleting the
  path deletes it through its +0 (`10006300`). The Editor reads a saved file
  with flag 1, where the original keeps the copy nowhere (`1000620c`..`10006262`);
  the port deletes it ([bug fix](bugs/original/choosing-a-playscene-leaks-flying-sprite-pictures.md)). 1000d910's +d24 row constructs the path out of the scene (EH state
  5) and runs StreamIn (+318 `10005fe0`, flag), which reads the same fields.
  With flag 1 (the Editor) a name that fails CheckForValidBitmap
  (`436ef0`(name, 1, 0)) drops every name. It then sets +3cf4 to GetTickCount
  plus `rand` % (the offscreen pause in ms + 1). The travel sign is not saved;
  the launch recomputes it from the direction.
- **Deleting a path** (`10005c80`/`10005cd0`) deletes the flying sprite and the
  embedded bitmaps through their +0, frees the names, then runs the Outline
  destructor body (Shell +2d, `100022e0`'s rand pair, the points,
  ~AlpoSprite), ~XSmartObject(+3d28) and PetzDelete.
- **Paths in the scene.** No pet, mouse or toy queries a path: paths only
  carry the decorative sprite. Each Editor update (`1000c030`, also mode 22)
  calls every path's +314 UpdateBMPSprite `100069c0`. Without a sprite, names
  or embedded bitmaps it returns. Otherwise it compares +3cf4 plus the pause
  with GetTickCount (unsigned) before launching a Sprite_StaticBMP (see
  [the path's flying bitmap](#editor-loading-bitmaps-and-embedding-them-in-the-playscene)).
- **Interactions** (page 15, Sprite_Interaction `10008190`, tables
  1fc14/1fbe0/1fbd0/1fbc0, virtual base +3ce0, a 0x3cec allocation). An
  interaction is a closed area (+3c61/+3c62 set, +3c60 clear) with menu 207
  and kind 0xf. Its own fields are a shown-in-host byte +3cc0, the Show Bitmap
  mode +3cc4 (0 Toggle on Click, 1 Show While Clicked, 2 Play Animation Once),
  its Sprite_BMP +3cc8, the sounds +3ccc (a pfvector<mystring>) and the
  transparent colour +3cd8 (-1 none, -2 upper-left corner, otherwise an RGB).
  The constructor's unwind (1001b080) is the virtual base when most derived,
  `100016e0` and `10004490` (+3ccc).
- **New Interaction** (dialog 267, control 0x4f3, `16923`, EH state 5) places
  the rectangle 100,100,200,200 with `10001c80` (no Horizon offset) and selects
  it. The constructor sends the point bounds (±9) straight to
  AlpoSprite::SetDrawRect before InitAlpoSprite ("Interaction").
- **Interaction popup** (+304 InitOutlineMenu `10008690`, exe menu 207). It
  calls InsertSoundMenus `10017650`(menu, +3ccc, 0). The third argument is the
  GetSubMenu position, and position 0 is Select This Interaction, which has no
  submenu. So no sound row is ever added: Play Sound... only holds Add / Remove
  Sounds (an original finding, kept). It checks Transparent Color (0x4e8c/
  0x4e8d/0x4e8e) and Show Bitmap (0x4e88/0x4e89/0x4e8f, from a three-id table
  on the stack indexed by +3cc4). Without a Sprite_BMP of at least two frames
  (+3c8c) it removes Frame Rate and Play Animation Once (RemoveMenu by command,
  which also searches submenus). Play Animation Once has already been checked
  at that point. Without a Sprite_BMP it grays the Transparent Color submenu by
  position.
- **Interaction commands.** `165f4` sends 0x4e84 and 0x4e87..0x4e8f to +2f4
  ProcessOutlineMenu `10008ae0`. Show Bitmap sets +3cc4. Transparent Color None
  and Upper Left Corner set +3cd8 and dirty the Sprite_BMP. Load Bitmap is
  Browse `10013cb0`. Specify... is DialogBoxParamA(0xdd, GetRGBDialogProc
  `10007750`, +3cd8) under `10024f20`. 0x4e84 and Frame Rate do nothing, and
  Frame Rate (0x4e8b) has no WM_COMMAND row of its own (its slider is
  WM_MENUSELECT's `100159c0`). Add / Remove Sounds (0x4e71) is the dialog's
  `1001642e` (dialog 0xd0). Select is `16594` and Delete this Interaction
  (0x4e86) is `16474`. HandleOutlineMenu `10008c10` is the below-horizon
  `10004800` body on +3ccc. Its Play/Stop/Remove rows are unreachable from the
  popup because no sound row is inserted.
- **Other overrides.** +4c SetDirty `10008ab0` is AlpoSprite::SetDirty, then the
  Sprite_BMP's +4c(1). +2ec ShowSprite `10008ec0` and +2f0 HideSprite
  `10008fd0` are the Outline's `100014b0`/`100014e0` around their Sprite_BMP
  branches. +308 OKToDrag `10008e50` is false while the point is inside any
  page-15 Sprite_BMP's image rectangle (+228).
- **Interaction rows.** StreamOut (+318 `100089d0`) writes the points, +3cb4,
  +3cd8, the sound count and names (mystring::StreamOut), +3cc4, then a byte:
  0, or 1 followed by the Sprite_BMP's +2dc. 1000d910's +d30 row (EH state 4)
  constructs the interaction out of the scene and runs StreamIn (+314
  `10008840`), which reads the same fields. A set byte builds a Sprite_BMP
  (PetzNew(0x3cac), `10009030`(this, 0, 1), its +2d8 `10009660`) and deletes it
  again when it has no frames (+3c74). The save's `1000d27e` adds each
  interaction's sounds to the saved file's sound list (an inlined strcmp
  against the list, then `10018240`).
- **Deleting an interaction** (`100084a0`/`100084d0`) deletes the Sprite_BMP
  through its +0, frees the sounds, then runs the Outline destructor body.
- **Interactions in the scene.** The only consumer is the Editor update
  (`1000c030`, also mode 22). On a new left press, with nothing grabbed, while
  s_UserStop is empty or a Sprite_Interaction (RTTI `10024b08`), every
  interaction containing the mouse plays one of its sounds at random (CRT
  `rand`, XSoundPlay `1000ec30`). Its Sprite_BMP is toggled outside page 15,
  and the interaction becomes Editor +f78. On release, a Show While Clicked
  (+3cc4 1) interaction toggles its Sprite_BMP again. No pet, mouse or toy
  queries an interaction: Sprite_Interaction exists only in Editor.env, and
  the Editor's region queries (RealContains `1000e520` and the others) read
  only +d0c and +d18. Dialog 267 says interactions react "when a user or a
  Petz interacts with them", but no Petz code does (an original finding). The
  Sprite_BMP's GetClassID `10009250` returns 0xd1, the same as other props.
- **Port status.** Creating, editing, the popup and its commands, selecting,
  deleting, saving and reading are ported for interactions, with their
  Sprite_BMP and Load Bitmap (see
  [Editor: loading bitmaps](#editor-loading-bitmaps-and-embedding-them-in-the-playscene)).
  In the Editor and in a custom scene a press inside one reaches the hit
  test. Add / Remove Sounds and sound play are ported (see
  [Editor: sounds](#editor-sounds)).
- **Original findings (kept).** Browse's default folder joins the root and
  `.\resource\Playscene Editor` without a backslash; Load (`10009410`) ignores
  its file-name argument and reads the Editor's name list; StreamOut ignores
  the result of CheckForValidBitmap (its throwing form still stops the save);
  and the Editor's reopen reads the bitmaps from their original files, while
  only a custom scene uses the embedded copies.

The WM_MENUSELECT sliders:

- **Sliders.**
  [`native-editor-sliders.js`](../../../web/petz/native-editor-sliders.js)
  ports the dialog's WM_MENUSELECT arm `16c5f`, the row handler `100159c0`,
  dialog 224 (0xe0, procedure `10017250` → `10015730`), the trackbar subclass
  `100156d0` and the EnumWindows callback `100158f0`. Five popup rows open a
  slider when highlighted: Bounciness (below-horizon area +3ccc, labels Editor
  +fe0), an interaction's Frame Rate (its Sprite_BMP's +3c7c, labels +fec;
  nothing without a Sprite_BMP), Travel Speed (path +3cc0, +fec), Offscreen
  Pause (+3cc4, +1014) and a path's Frame Rate (+3ce8, +fec).
- **Opening.** An enabled row keeps the value and labels (+f7c/+f80) and its
  text (+f84), destroys an old slider (+f58) and creates dialog 224 beside the
  open menu window. That window is the first window of the Editor's thread
  with no text and, on the first pass, no parent. The slider goes at the
  menu's right edge less 2 × SM_CXBORDER, and (SM_CYMENU − 2) × row −
  (SM_CYMENU − 2) / 2 below its top. It flips to the menu's left when it would
  pass Shell +290. Grayed rows (Travel Speed and Offscreen Pause of a path
  without bitmaps) open nothing.
- **The dialog.** WM_INITDIALOG subclasses the trackbar 0x4de, sets its range
  0..100, its position and tick frequency 20, and shows labels[(count × value)
  / 101] in 0x4f2 and the row text with ":" in 0x4f1. Dragging (WM_HSCROLL)
  stores TBM_GETPOS in the value and shows its label.
- **Closing.** A release on the trackbar sets Editor +f5c (`100156d0`), and the
  Editor timer's next tick destroys the slider. A release on the dialog itself
  also destroys it. WM_DESTROY calls the Editor +f74 object's +2f8(1) and
  gives the trackbar its procedure back. Highlighting another row, or closing
  the menu, destroys the slider unless the left button is down inside it
  (`10016dec`), so a press on the slider ends the menu and keeps it.
- **Screen bottom (original behaviour kept).** A slider that would pass the
  screen bottom (Shell +294) gets "screen height − dialog bottom + dialog top"
  added to its y. That is the screen height less the dialog's height, so near
  the bottom the slider moves down, off the screen, instead of up. The port
  keeps this. A fix (y = screen height − dialog height) is possible; the
  port keeps the original behaviour.
- **Port platform.** The browser's TrackPopupMenu sends WM_MENUSELECT for every
  highlighted row, as the Windows menu loop does: MF_HILITE, MF_MOUSESELECT for
  the pointer, the row's state, MF_BITMAP and MF_OWNERDRAW, and MF_POPUP with
  the position for a submenu row; lParam is the menu holding the row. It comes
  before WM_INITMENUPOPUP when a submenu opens. The press that ends a menu
  counts as down for the closing WM_MENUSELECT (GetAsyncKeyState,
  GetCursorPos, PtInRect). EnumWindows lists the open menu windows only
  (innermost first), with GetWindowTextA and GetParent for them. Dialogs
  gained a trackbar (msctls_trackbar32: TBM_GETPOS/SETPOS/SETRANGE/SETTICFREQ,
  WM_HSCROLL; a press captures the mouse, so the release reaches an installed
  procedure as WM_LBUTTONUP), SetWindowPos with SWP_SHOWWINDOW, and
  WM_LBUTTONUP for the slider dialog itself. The application UI bundle is v20:
  it adds dialog 224.

`tests/petz/check_browser_native_editor_sliders.py --runtime main|worker` (passes
in both runtimes) makes a
path, gives it a bitmap, hovers Travel Speed in its popup and finds dialog 224
beside the menu with the speed and its label. It presses the trackbar (the
menu closes, the slider stays), drags it (+3cc0 grows, the label changes) and
releases it (the Editor timer closes the slider). It then opens the slider
again with the new speed and releases on the dialog, which closes it. Unit
tests: `tests/petz/native-editor-sliders.test.mjs`,
`tests/petz/native-editor-media.test.mjs` (Copy From Background) and
`tests/petz/browser-native-popup-keys.test.mjs`; byte pins:
`tests/petz/test_native_editor_sliders.py`.

Note: the Ghidra cache's function and symbol names for Editor.env code are
shifted by +0x1000 (the constructor's name sits at 0x100051f0, its body at
`100041f0`); bodies looked up by address are correct.

Still explicit boundaries (Editor work in progress):
GetHoleTypeName (+128);
and mice using
Editor Lairs in a custom scene (not yet observed). Original finding, not
reachable in the port: with flag 1, StreamIn reads each embedded path bitmap
into a new XMemory and never stores or frees it. Every Editor object class is
ported.

## Editor: loading bitmaps and embedding them in the playscene

[`native-editor-media.js`](../../../web/petz/native-editor-media.js)
ports the Editor's Browse, the interaction's bitmap sprite and the saved
playscene's bitmap rows.

- **Browse (`10013cb0`).** It is reached from the Load Bitmap button of a page
  (control 0x4c5) and from the Load Bitmap... rows of the path and interaction
  popups (through their +2f4). It clears Editor +f48 and the +f88 name list,
  loads the hint text into +1004 (0x2050 backdrop, 0x2051 "Hold the 'control'
  key...", 0x2052 icon) and starts in the folder of the current file, or in
  `<root>.\resource\Playscene Editor` (the original leaves out the backslash).
  GetOpenFileNameA runs with "Select a picture", filter `*.bmp` and
  OFN_EXPLORER | OFN_ENABLETEMPLATE | OFN_ENABLEHOOK | OFN_NOCHANGEDIR
  (0x8186e; 0x81a6e with OFN_ALLOWMULTISELECT on pages 14 and 15), template
  0xfa and hook `100170c0`. The browser shows it as an Explorer Open window on
  `C:\Uploads` (below). Browse gets the chosen file, or with several files the
  folder and each name in the file name edit's order, and joins each name of
  +f88 (left there by the hook) with the folder. Every file must pass
  CheckForValidBitmap (with its error message); then page 1 sets the backdrop
  name (+ce8) and rebuilds the backdrop (`1000f2f0`), page 14 copies the names
  to the path (+3ccc) and page 15 creates or reloads the interaction's
  Sprite_BMP. Finally the file name is shown in control 0x55e.
- **The Explorer Open window.** Windows' Explorer Open dialog belongs to
  comdlg32, not the game, so the dialog platform builds it
  ([`browser-intro-dialog-platform.js`](../../../web/petz/browser-intro-dialog-platform.js)
  `openFileName`). The game's template 250 (0xfa) becomes its WS_CHILD
  dialog, with the hook as its procedure, below Windows' own controls, which
  fill the template's stc32 (0x45f) rectangle: Look in (cmb2 0x471, showing
  Uploads), the file list (lst1 0x460; LBS_EXTENDEDSEL with
  OFN_ALLOWMULTISELECT: Ctrl toggles a row, Shift selects a range), File name
  (edt1 0x480), Files of type (cmb1 0x470, the filter rows), Open and Cancel.
  Choosing rows writes the edit as Windows does (`name.bmp`, or
  `"a.bmp" "b.bmp"` for several, in the list's order) and sends WM_NOTIFY
  CDN_SELCHANGE to the hook. The hook also gets CDN_INITDONE and
  CDN_FOLDERCHANGE after its WM_INITDIALOG, and CDN_FILEOK on Open. A
  double-click on a row is Open. Open reads the edit (quoted names, or the
  whole text as one name); a name not in the folder is reported on the
  window's status line and the window stays open (OFN_FILEMUSTEXIST). The
  current directory is `C:\Uploads` while the window is open, so the hook's
  GetCurrentDirectoryA + "\" + the edit names the chosen file; it is restored
  afterwards (OFN_NOCHANGEDIR). GetParent of the hook's window is the Open
  window, and the hook's controls take input while it is open. Port addition:
  **Add Files...** asks the page file picker (the one-shot picker of
  Postcards, Import From and Add Sound Files, unchanged) for files from the
  computer; they join `C:\Uploads` (kept in this browser, see
  [Browser pet storage](../interface/file-storage.md#uploaded-files)) and become the
  chosen rows. Application UI bundle v21 introduced template 250 (432
  bytes at file offset 8307536). `100170c0` is referenced only from Browse
  (`10013ff4`), so Postcards' Browse For Picture (`416d20`), Import From and
  the Add Sound Files panel keep the one-shot page picker
  (`onOpenFileRequest`).
- **The hook (`100170c0` → `10014500`).**
  [`native-editor-browse-hook.js`](../../../web/petz/native-editor-browse-hook.js)
  ports it; it returns 0 for every message.
  - WM_INITDIALOG: GetInstData("Playscene Editor Preview BMP", 1 byte,
    default 1) checks 0x4cf; the "%d pixels" texts of 0x204e and 0x204d are
    kept in Editor +f50/+f54 and cleared; 0x7c8a shows Browse's hint (+1004).
  - WM_DESTROY: SetInstData of the checkbox and GlobalFree of the preview DIB
    +f4c.
  - WM_PAINT: with a preview, PaintDIBToDlgItemHANDLE (`41a390`) of +f4c into
    0x55f (white fill, stretch mode 2, keeping the bitmap's shape).
  - Every WM_NOTIFY (its code is not read), and WM_COMMAND of 0x4cf after
    clearing +f48, runs the update. It reads GetCurrentDirectoryA and the edit
    0x480 of GetParent(hwnd). It splits the text at quotes into names (a quote
    without its closing quote ends the scan), or takes the whole text as one
    name. It rebuilds +f88 from its old rows that are still named (in their
    order), then the other names (in the text's order). Then it previews
    `<current directory>\<whole text>`, so a several-file choice previews
    nothing. Unless IsJPG (`436160`: strrchr '.', then ".jpg"/".jpeg"
    ignoring case), with 0x4cf checked, a non-empty text, a path other than
    +f48, CheckForValidBitmap(path, 0, 0) == 0 and OpenDIB (`43c990`): the old
    +f4c is freed, +f48 takes the path, +f4c the DIB, DibInfo (`43ce10`) the
    width and height shown through the +f50/+f54 formats, and 0x55f is
    invalidated without erase (`10013630`). Otherwise 0x55f is invalidated
    with erase, both texts are cleared and +f4c is freed.
  - Original findings (kept): the same path notified twice clears the
    preview (the path equals +f48), until the checkbox clears +f48 again; and
    the hook's two temporary name vectors are frame-only (kept as JS arrays
    in the port, as nothing outside the update sees them).
  - Tests: `tests/petz/native-editor-browse-hook.test.mjs` (the quote split and
    IsJPG; WM_INITDIALOG and WM_DESTROY with the option; the preview of a
    valid file, WM_PAINT, the same path again clearing it, the checkbox; a
    several-file choice keeping old rows in order and previewing nothing; a
    `.jpg` choice skipping CheckForValidBitmap). Byte pins:
    `tests/petz/test_native_editor_browse_hook.py` and
    `tests/petz/test_native_application_ui_resources.py` (the v21 and v20
    bundles).
- **Sprite_BMP** (vtable 1ff98, a 0x3cac AlpoSprite, virtual base +3ca0). The
  constructor `10009030`(interaction, shown) keeps the names (+3c70), the
  frame rate (+3c7c, 50), the owner (+3c80), the step (+3c84), one
  Petz 5Filmstrip per file with the Editor's tables 1f130/1f10c (+3c88), the
  current frame (+3c94) and a counter (+3c98). Load (`10009410`) copies the
  Editor's +f88 names, loads each file and places the image rectangle (+3c60)
  at the interaction's draw rectangle, with a 50x32 handle above it as its
  grab rectangle. Its GetClassID is 0xd1.
- **Drawing (`1000a240`).** Outside page 15 it draws the current bitmap. On
  page 15 it draws a 2-pixel frame around the image (0xf9 when the interaction
  is selected, otherwise 0xf4), the last bitmap inset by 2 and the handle in
  0xfb; the frame and handle only while it is not being dragged. The frame is
  XDrawPort::XFrameRect (`43ed40`), a GDI Rectangle with a 2-pixel pen on the
  offscreen port, drawn with the footprint measured with Windows 11 GDI.
- **Moving and showing.** The handle is dragged with AlpoSprite::RunClicks; on
  release its RunUpdate (`1000a000`) puts the image under the handle. A press
  in an interaction outside page 15 (`10009de0`) shows the bitmap from its
  first frame, or runs it backwards if it is already shown; each update
  (`10009e70`) steps one frame every (100 - rate) / 5 updates, hides it before
  the first frame, and for Play Animation Once also after the last.
- **Rows.** StreamOut (`10009970`) writes the image rectangle, +3c7c and the
  names. The saved file (flag 0) then holds a count and each file's
  XMemory::StreamOut copy (`442820`: 0x15aa7, the size, the bytes); the
  Editor's own state (flag 1) writes 0. StreamIn (`10009660`) reads the same
  fields: the Editor (flag 1) loads each file by name and drops every name if
  one fails CheckForValidBitmap; a custom scene (flag 0) loads the embedded
  copies. The interaction deletes a Sprite_BMP without names.
- **What a save keeps.** Leaving page 15 hides the interaction
  (`10008fd0`), which removes the handle (`10009c90`): the draw rectangle
  becomes the current bitmap centred on the image. StreamOut then writes that
  draw rectangle, and StreamIn reads it back as the image rectangle, so after a
  reload the image box takes the size of the bitmap shown when the page was
  left (an original finding, kept).
- **Menu commands that wait.** The Editor dialog runs a WM_COMMAND posted by
  its TrackPopupMenu rows as one of its own commands, so a row that opens the
  page's file picker (Load Bitmap...) waits for it, as a button command does.
- **Backdrop row (`1000d0d8`).** A saved playscene with a backdrop name writes
  1 and the XMemory copy of that file; the reader already restored it into
  Area +d9c.

`tests/petz/check_browser_native_editor_media.py --runtime main|worker` chooses a
backdrop on Import Bitmap, creates an interaction and loads two bitmaps into
it from its popup, saves, finds the backdrop row and the interaction row with
both embedded files byte for byte in the saved file, opens the playscene again
in the Editor, then reloads the page and enters the playscene from Go To >
Custom Scenes, where the backdrop and both bitmaps come from the embedded
copies and a press inside the interaction shows the bitmap and steps it.
Every Browse in the check goes through the Explorer window (Add Files...,
then Open). On page 1 the window holds dialog 250, the edit shows
`backdrop.bmp`, the preview is painted with "64 pixels" and "48 pixels", and
the checkbox clears it (no pixels, empty texts) and shows it again; the
interaction's two files show `"frame-a.bmp" "frame-b.bmp"`. In the worker
runtime the hook's first preview reaches the page a few updates after the
WM_NOTIFY (its WM_PAINT waits for the empty queue), so the check waits for
painted pixels. `tests/petz/check_browser_native_editor_path_sprite.py` and
`tests/petz/check_browser_native_editor_sliders.py` choose their bitmaps the same
way. Unit tests: `tests/petz/native-editor-media.test.mjs`; byte pins:
`tests/petz/test_native_editor_media.py`.

Uploaded files are kept in this browser
([Uploaded files](../interface/file-storage.md#uploaded-files)): after a page reload the
Editor's own reopen (flag 1) finds the bitmaps by their `C:\Uploads` names
again, and the media check finds the backdrop and both bitmaps. If a file is
gone (deleted), it shows the bitmap error and the interaction loses its
bitmap, as in the original with a deleted source file. Entering the
playscene as a custom scene uses the embedded copies either way.

`tests/petz/check_browser_native_editor_objects.py --runtime main|worker` creates an
area on page 13 with real input, drags a corner, and sets Hangable and Gazeable
from the popup. It then creates a mousehole on page 17 and drags its corner
(the rectangle stays square and its Lair follows), creates a second one, opens
the first one's popup (exe menu 202: the original rows, the same look as the
area popup), selects it and deletes it (its Lair leaves +680). On Define
Ledges (page 3) it creates a ledge (its exe Ledge joins +658 at the bounds less
8), drags a corner (the Ledge follows), creates a second one, opens the first
one's popup (exe menu 200, the area popup's look), selects and deletes it (its
Ledge stays in +658 at the screen's bottom-right pixel), and a third New Ledge
takes that Ledge back. On Areas Below Horizon (page 12) it creates an area,
drags a corner and the whole area, sets Footprint > Dirt, Hole > Dark,
Rollable > Yes and Growable > Yes, and picks Contact Soundz' "NO SOUNDS
SELECTED". It deletes a second area with Delete This Area. It saves, reloads, reopens
the playscene and finds the area, the mousehole, the Lair list and both ledges with their
Ledges identical. On Define Paths (page 14) it creates a path, inserts two points on the line
and drags them, drags a point again, creates a second path, opens the first
one's popup (exe menu 220 with the original rows; without bitmaps the sprite
rows and the Travel Direction and Transparent Color submenus are grayed, and
Frame Rate and Frame Direction are removed) and selects it. The grayed rows
cannot be chosen with the mouse, so after Escape the check sends their
WM_COMMAND to the dialog: Right to Left, Frame Direction Back and Forth and
Upper Left Corner set the path, and Frame Rate, Travel Speed and Offscreen
Pause change nothing. Delete This Path deletes the second path. After the
reload the path is identical (except the start tick and the travel sign) and
Start Sprite Now clears its start tick. On Define Interactions (page 15) it creates an interaction and drags a corner
and the whole area. It opens the popup (exe menu 207: Play Sound... holds only
Add / Remove Sounds, Frame Rate and Play Animation Once are removed, and
Transparent Color is grayed) and sets Show Bitmap > Show While Clicked, then
Toggle on Click. After Escape it sends Play Animation Once, Upper Left Corner,
Frame Rate and 0x4e84 to the dialog. It creates a second interaction, selects
the first with Select This Interaction and deletes the second with Delete this
Interaction. After the reload the interaction and its popup are identical. `--custom-scene` then enters the saved playscene from Go To > Custom Scenes
and runs updates with the path and the interaction read out of the scene,
pressing inside the interaction.
Unit tests: `tests/petz/native-editor-objects.test.mjs`,
the Editor interaction rows in `tests/petz/native-editor-save.test.mjs`,
`tests/petz/native-editor-open.test.mjs` and `tests/petz/native-editor-update.test.mjs`,
`tests/petz/test_native_editor_objects.py`, the Editor Lair list in
`tests/petz/native-mouse-target.test.mjs`, and the Editor routes in
`tests/petz/native-mouse-activity.test.mjs`, `tests/petz/native-frame-constraints.test.mjs`,
`tests/petz/native-pet-social-objects.test.mjs` and
`tests/petz/native-alpo-id-allocation.test.mjs`.

Import Icon and Specify...:

- **Import Icon (page 18).** The page setup (`10011bea`) loads the icon preview
  (`10012420`): the old preview (+d3c) is deleted; an icon name (+d40) that
  fails CheckForValidBitmap becomes empty and the preview control is redrawn;
  otherwise a filmstrip with the Editor's tables loads it, and +de0/+de4 keep
  the left and top of its bounds. A non-empty name is shown in control 0x55e.
  The dialog's paint (`100138f0`) fills the preview control with 0xe7 in the
  Editor's draw port and draws the icon scaled into the whole control
  (DrawBitmapScaled); the 32x32 centring it computes first is unused (an
  original finding). Browse on page 18 sets +d40 and reloads the preview.
- **Copy From Background (page 18, 0x4fc, `10016990`; fifth pass).** The icon
  name becomes the backdrop's (+d40 = +ce8). A non-empty name is shown in
  0x55e, the preview reloads (`10012420`) and its control is invalidated. The
  saved icon is then the backdrop shrunk to 32x32 (`1000d742`).
- **The saved icon (`1000d742`).** After the header's 1: CheckForValidBitmap,
  XOpenDIB, XDibInfo (`45ffc0`); an icon wider or taller than 32 is resized
  to 32x32 by XResizeDib (`460290`, nearest samples, its header keeping the
  old image size: an original finding); then the XMemory copy. Opening the
  playscene reads it back into the header record, as Go To's icons do.
- **Specify... (dialog 0xdd).** The Transparent Color submenu's Specify...
  (path 0x4ef5 → `10007925`, interaction 0x4e8e → `10008b8a`) opens
  GetRGBDialogProc (`10007750`) unless another Editor dialog is open
  (10024f20). It shows the current colour's red (0x516), green (0x514) and
  blue (0x515): a negative value holds 0xRRGGBB, 0..255 is a palette entry.
  OK needs three whole numbers 0..255 (otherwise a beep and the dialog stays)
  and stores 0x80000000 | red<<16 | green<<8 | blue; Cancel restores the
  shown value. The interaction redraws its bitmap. Note: DrawFilmstripImage
  (`435540`) does not use its colour argument, so None, Upper Left Corner and
  Specify... change no pixels in the original (Ghidra reading of 435540: the
  argument is never read).
- The application UI bundle is v19: it adds the Specify... dialog 221 and the
  Add / Remove Sounds dialog 208.

The path's flying bitmap:

- **Sprite_StaticBMP.**
  [`native-editor-path-sprite.js`](../../../web/petz/native-editor-path-sprite.js)
  ports the sprite and Sprite_Path::UpdateBMPSprite (`100069c0`). The sprite
  (vtable 1f190, a 0x3c84 AlpoSprite, virtual base +3c78) keeps the path
  (+3c60), one Petz 5Filmstrip per bitmap with the Editor's tables (+3c64) and
  the current one (+3c70). Its constructor (`100052d0`) loads the path's names
  in the Editor, or its embedded bitmaps (+3cd8) in a custom scene (mode 22);
  its draw rectangle is the first bitmap's size. Draw (`100057d0`) draws the
  current bitmap. It passes the path's transparent colour to
  DrawFilmstripImage, which does not use it (see Specify... above). Its Host
  is AlpoSprite's.
- **Launch (`10006a68`).** Once +3cf4 plus the offscreen pause has passed, the
  direction (+3cc8) sets the sign (+3d1c; Random: CRT `rand`, odd -1, even 1).
  The sprite starts at the first point (sign 1) or the last. From a point on a
  screen edge it is first moved back by its own diagonal, then one unit at a
  time until it touches the screen grown by 1. The loop has no other exit (an
  original finding): a start point on an edge line but outside the screen
  would never return. Such points cannot be placed with the mouse.
- **Flight (`10006d94`).** Each update the distance along the segment (+3d10)
  grows by ((speed + 1) * 0.02)^2 * 5. The sprite is placed at the segment
  start plus cos/sin of the segment angle times that distance, truncated. Past
  the segment's end it goes on to the next (or, backwards, the previous).
  Every (100 - rate) / 5 + 1 updates the next bitmap shows (Forwards wraps,
  Back and Forth turns). Past the path's end, once the sprite is off the screen
  (an end on an edge) or at once (an end inside), a path whose ends are more
  than 12 apart or that has an offscreen pause deletes the sprite and restarts
  the pause; a closed path without a pause turns or starts again. InsertPtAt
  (`100067fe`) moves a flying sprite to a new point's segment when it has
  passed it. Deleting the path or loading new bitmaps deletes the sprite.
- **x87 floating point.** The game runs with control word 0x27f
  (`_controlfp(_PC_53, _MCW_PC)` at `59461c`): FADD/FMUL/FSQRT round as
  JavaScript doubles do, but FPATAN, FSIN and FCOS return 64-bit significands.
  The launch stores cos and sin as doubles; the flight multiplies the 64-bit
  values directly, so the product is rounded once. FSIN/FCOS reduce with the
  FPU's 66-bit pi: sin(pi) is 1.2246063538223773e-16 and cos(pi/2)
  6.123031769111886e-17, not the true values, which decides the truncation of
  a vertical or leftward path.
  [`native-x87-math.js`](../../../web/petz/native-x87-math.js)
  computes these results with 192-bit integer arithmetic, correctly rounded to
  64 bits, then rounds as the FPU stores or multiplies them; `_ftol` is
  truncation to the low 32 bits.
- **Checked against one CPU.** The x87 model was compared with real
  FPATAN/FSIN/FCOS instructions run on an AMD Ryzen 5 2600 (x64 machine code
  in an executable page through Python ctypes, under control word 0x27f;
  the scripts are not tracked). Over every segment direction
  |dx| <= 1280, |dy| <= 1024 (5,247,489) and the 3,189,532 angles they give,
  the stored angle differs in 54 directions and the stored cos/sin in 26
  angles. Each differs by one unit in the last place, where the hardware's own
  64-bit result is not correctly rounded (it is within 0.08 of a 64-bit unit;
  Intel parts differ in their own last-bit cases, so no port can match every
  CPU there). The positions that come out of them did not differ: 0 of
  3,000,000 flight steps (random directions, distances built as the flight
  builds them, axis, 45-degree and Pythagorean directions with whole and
  threshold-crossing distances), 0 of 600,000 launch steps, and 0 of 704,092
  steps swept densely over the differing directions and angles. Verification
  limit: one CPU; the model's integer results are equal to this CPU's for
  every input tried, not proven for all inputs.

`tests/petz/check_browser_native_editor_path_sprite.py --runtime main|worker` makes
a path on Define Paths, loads two bitmaps from its popup, uses Start Sprite
Now and follows the sprite from just off the left edge along the line,
changing bitmap, until it is deleted. It then saves, reloads and enters the
playscene from Go To > Custom Scenes, where the sprite is built from the
embedded copies and flies the same way. Unit tests:
`tests/petz/native-editor-objects.test.mjs` (launch, flight, filmstrip step,
InsertPtAt, deletion, mode 22) and `tests/petz/native-x87-math.test.mjs`; byte
pins: `tests/petz/test_native_editor_path_sprite.py`.

The page 5 and 6 sprite previews:

- **Footprints and holes (pages 5 and 6, dialogs 257 and 258).**
  [`native-editor-media.js`](../../../web/petz/native-editor-media.js)
  ports their arms of the page setup `10011780` (page 5 `10011931`, page 6
  `10011998`), the combo preview `100130d0` and the sprite branch of the
  dialog's paint (`10013aaa`). The page setup sets +dd8 to 1 and +ddc to 0
  (the Editor timer's step and counter), fills the combo (0x4da: the five
  +fc8 footprint names NONE, Light, Dirt, Sand, Water; 0x4e5: the four +fd4
  hole names NONE, Light, Dark, Grass), selects +c84 or +c88 and calls
  `100130d0`(hwnd, id, 0, 1). The dialog's WM_COMMAND (`100167e7`, byte table
  `10016f3c`) sends every notification of either combo to `100130d0` with
  force 0.
- **The preview (`100130d0`).** CB_GETCURSEL becomes +c84 (footprint) or +c88
  (hole). A hole turned on or changed pushes event 0x35 to every pet
  (PushEventToAllPetz, the empty sprite and the cursor); turning it off, and
  any footprint change, only reaches the diagnostic RET. On its own page,
  when the value changed or force is set, the old preview (+d3c) is deleted.
  The value's letter (footprints `24d54` "\0CDSW\0", holes `24d30` "\0SDG\0")
  gives "<letter>1" (`24d2c` "%c1") and `\Art\Sprites\Foot\Foot_<letter>1.spr`
  or `\Art\Sprites\Hole\Hole_<letter>1.spr`. A new filmstrip with the
  Editor's tables 1f130/1f10c loads it at frame 0 (LoadFilmstrip `434c40`,
  whose result is not used), and +de0/+de4 keep the left and top of its
  bounds (`439490`). NONE (letter 0) loads nothing. The preview control
  0x55f is then invalidated with erase.
- **Animation and paint.** The Editor timer (`100134a0`) steps the frame
  every second update. Footprints run forwards and pause for five steps
  (frames -5..-1) after the last. Holes run forwards to four past the last
  frame, then backwards to -6 (+dd8 turns). The paint fills the control with
  0xe7 in the Editor's draw port, centres frame 0's bounds (`435080`) in the
  control (`10017b20`, `100185a0`) and draws the frame (DrawFilmstripImage,
  0xfd) at its own offset from frame 0's left and top (+de0, +de4). A
  negative frame draws nothing (the pause and the hole's backward overrun
  show the empty control); frames past the last show the last.
- **Original findings (kept).** The combo arm runs for every notification
  code of the combo. The letter is read from a stack copy of the table at the
  combo's value, so a value past the table would read other frame bytes (the
  port fails explicitly for a value outside the frame). A missing `.spr`
  (LoadFilmstrip's result is ignored) then reaches GetBounds (`439490`) on an
  unloaded filmstrip, which returns uninitialized stack (an explicit failure
  in the port).
- Page 11 (All Properties Below Horizon) uses the same combos through the
  same arms (below). The application UI bundle stays v20
  (dialogs 257 and 258 were already in it).

`tests/petz/check_browser_native_editor_sprite_preview.py --runtime main|worker`
(passes in both runtimes) opens Goto > Footprint Type, finds the five rows and chooses Light: the
preview loads `Foot_C1.spr`, frames -5..3 follow one another, and a drawn
frame covers fill pixels of the draw port that the pause leaves filled. It
then opens Goto > Hole Type, finds the four rows and chooses Dark
(`Hole_D1.spr` runs forwards and turns back, +dd8 -1), then chooses NONE (the
preview is deleted). Unit tests: `tests/petz/native-editor-media.test.mjs` (both
page setups, the combo preview with its event, reload and NONE rules, the
paint's placement and pause); byte pins:
`tests/petz/test_native_editor_sprite_preview.py`.

Pages 7, 8, 11 and 16:

- **Contact sound, bounciness, the below-horizon summary and background
  sounds (dialogs 259, 260, 263 and 268).**
  [`native-editor-property-pages.js`](../../../web/petz/native-editor-property-pages.js)
  ports the remaining arms of the page setup `10011780`, WM_HSCROLL
  (`10016aea`), WM_VSCROLL (`10016bcf`), the group buttons (`1001697d` →
  `10012f60`) and the period label `10012dd0`. With them every arm of
  `10011780` is ported.
- **Page setup.** Pages 7 and 11 enter at `10011910`: `100112f0` fills and
  subclasses the sound list 0x4dd from the contact sounds (+c94). Page 7
  stops there. Page 11 goes on through the footprint (`10011931`) and hole
  (`10011998`) arms of pages 5 and 6 (no preview loads off those pages),
  reloads CheckDlgButton (`100119ff`) and runs the bounciness arm, which
  page 8 enters directly at `10011a05`. That arm gives the trackbar 0x4de the
  range 0..100, the position +c90 and a tick every 20. Its position
  (TBM_GETPOS) becomes +c90 and is shown in 0x4e1 (SetDlgItemInt, unsigned),
  and 0x4e2 shows the bounciness label +fe0[(+fe4 × +c90) / 101]. Page 11
  ends by checking Rollable (0x4d2) and Growable (0x4e6). Each arm after the
  first reads the page (+dd4) again and continues only for page 11.
- **Page 16** (`10011ae9`) fills the list from the current group's sounds
  (+d44 + 12 × +f04) and checks the current group's button (0x4f8..0x4fb).
  It gives the vertical trackbar 0x4f1 the range 0..100 and the group's
  period +d74[+f04], then stores its position back. 0x4de shows a copy
  (mystring `490f40`, then freed) of the period label
  +1008[(+d74[+f04] × (+f0c − 1)) / 100].
- **Input.** Moving the bounciness trackbar (WM_HSCROLL, any horizontal
  scroll; TB_THUMBPOSITION only reaches the diagnostic RET) stores its
  position in +c90 and shows the number and label again. Moving the period
  trackbar (WM_VSCROLL) stores the current group's period and shows its
  label. A group button (`10012f60`) first copies the list's selection into
  the old group (`1000f910`). It then makes the new group current (+f04),
  clears the selection and selects the new group's sounds by name
  (LB_FINDSTRINGEXACT). Last, it sets the trackbar to the group's period and
  shows the label (`10012dd0`). The sound list is the one Add / Remove Sounds
  uses (`10017170`, `10015300`, `10015390`, `1000f910`). A press toggles a row
  and stores the selection in the page's sounds (+c94 on pages 7 and 11, the
  current group on page 16). A right-click opens Preview Sound, Stop Sound
  and Remove All.
- **Port platform.** Dialog trackbars honour TBS_VERT (page 16's 0x4f1):
  the range input runs top to bottom, minimum at the top, and moving it sends
  WM_VSCROLL instead of WM_HSCROLL. SetDlgItemInt (signed or unsigned, as
  WM_SETTEXT) is recovered for dialog controls. Dialogs 259, 260, 263 and 268
  were already in the application UI bundle (v10); it stays v20.
  - **Double-clicks.** A list box (LISTBOX has CS_DBLCLKS) gets
    WM_LBUTTONDOWN, WM_LBUTTONUP, WM_LBUTTONDBLCLK, WM_LBUTTONUP. The second
    press is a double-click when it comes on the same window, with the same
    button and key state, less than GetDoubleClickTime (500 ms) after the
    first and less than SM_CXDOUBLECLK/2 and SM_CYDOUBLECLK/2 (4/2) pixels
    from it. The press after a double-click starts again. A subclassed list
    (the Editor's sound list) gets these messages in client coordinates; its
    release reaches it only over the list, since nothing captures the mouse.
    The default ListBox ignores WM_LBUTTONUP without its own press. On
    WM_LBUTTONDBLCLK it sends LBN_DBLCLK (LBS_NOTIFY) and changes no
    selection. An unsubclassed list (About's credits 0x437) selects on the
    first press and sends LBN_SELCHANGE; the second press sends LBN_DBLCLK
    only. Right presses stay WM_RBUTTONDOWN. The Editor's WM_COMMAND returns 0
    for the 0x4dd notifications (`1001679f` has no row for it).
  - **Trackbars.** They use the classic comctl32 layout. The
    thumb (default length 21, 11 pixels wide) runs along the channel from 8
    pixels inside each end. It lies 2 pixels from the top (left) edge, or 10
    when ticks are drawn on that side. Ticks are drawn unless the style has
    TBS_NOTICKS. They are 1 pixel wide in COLOR_3DDKSHADOW: 4 pixels long at
    the first and last positions and, with TBS_AUTOTICKS, 3 pixels long every
    TBM_SETTICFREQ positions between them. They start 2 pixels beyond the
    thumb: on the bottom (right) side, on the top (left) side for TBS_TOP, or
    on both for TBS_BOTH. Position p lies at 13 + ((length − 27) × (p −
    min)) / range, under the thumb's centre. In the game only page 8's 0x4de
    (TBS_AUTOTICKS, a tick every 20) asks for ticks. Page 11's 0x4de
    (TBS_NOTICKS), page 16's 0x4f1 (TBS_VERT | TBS_BOTH | TBS_NOTICKS) and
    dialog 224's slider (TBS_BOTH | TBS_NOTICKS) have none. The browser range
    input covers only the thumb's band, so presses beside it (on the tick
    rows) do nothing. In Windows they page the thumb; the port's input jumps
    rather than pages (unchanged).
  - **Sources and limits.** These rules come from Wine's sources, read
    from the GitHub mirror: `dlls/win32u/message.c`
    (`process_mouse_message`, the double-click test), `dlls/user32/listbox.c`
    (WM_LBUTTONDBLCLK and WM_LBUTTONUP) and `dlls/comctl32/trackbar.c` (thumb,
    channel and tick layout, tick pen). Wine is a reimplementation; none of
    this was observed on Windows 98 or 2000.
  - Code: `web/petz/browser-intro-dialog-platform.js`,
    `web/shared/browser-classic-dialog-style.js` and `web/petz/native-editor-dialog.js`.
- **Original findings (kept).**
  - Dialog 259 says "Double-Click a sound to play!", but in the original
    nothing handles a double-click, and nothing plays: the first press
    toggles the row and the LBN_DBLCLK has no handler (see the
    [bug fix](bugs/original/editor-double-click-plays-nothing.md)). The ListBox part follows
    Wine's sources (see the port platform above). The port plays the row.
  - WM_HSCROLL runs for any horizontal scroll on any page and reads 0x4de;
    only pages 8 and 11 have a horizontal trackbar there.
  - The bounciness label is chosen by (count × value) / 101 and the period
    label by (value × (count − 1)) / 100. The last period label therefore
    needs the top position, while the last bounciness label covers its share
    of the range.
  - A group button stores the list's selection in the old group again,
    although each press has already stored it.
  - Rollable and Growable show checked only for a stored value of exactly 1.

`tests/petz/check_browser_native_editor_property_pages.py --runtime main|worker`
(passes in both runtimes) works through the four pages with real
input:
- Goto > Contact Sound lists the 43 installed playscene sounds. A press on
  Bird1.wav makes it the only contact sound (+c94).
- Goto > Bounciness shows +c90 (50, "Medium"). Thirty right-arrow presses
  move it to 80 ("High") in +c90, the number and the label.
- Goto > All Properties Below Horizon shows the same sound, both combos (five
  and four rows), 80 with its label, and Rollable and Growable as stored.
- Goto > Background Sounds shows Group 1 checked with its period (15, "10
  Seconds"). Wind1.wav joins group 1. Group 2 shows an empty selection and 42
  ("1 Minute"); the vertical trackbar then moves to 67 ("7 Minutes", group 2
  only). Group 1 shows Wind1.wav selected again, with 15.

Unit tests: `tests/petz/native-editor-property-pages.test.mjs` covers the four page
setups (including the capture of SendDlgItemMessageA and CheckDlgButton, and
the stop when the page changes during an arm), the group buttons and both
scroll handlers. Byte pins: `tests/petz/test_native_editor_property_pages.py`. The
60-update virtual-time gate is unchanged (60,574 / 1424101048 / 4100639181).

Eighth pass (platform) checks. In the property pages check, two double-clicks
on Wind1.wav on page 7 add it to the contact sounds and then remove it, one
toggle each; each time `10017170` passes on exactly WM_LBUTTONUP,
WM_LBUTTONDBLCLK, WM_LBUTTONUP. Page 8's trackbar has its thumb band at (8,
2), 21 pixels high, and six ticks at 25 pixels: 0 and 100 (4 long), then 20,
40, 60 and 80 (3 long), each at 13 + (width − 27) × p / 100. Pages 11 and 16
have none, and page 16's band is vertical at (2, 8). The sliders check finds
no ticks on dialog 224 and its band at (8, 2). `tests/petz/check_browser_native_help_menu.py`:
a double-click on a row of About's list selects that row only, and the
dialog stays open. `tests/petz/check_browser_native_editor_sounds.py` presses
Wind1.wav twice 600 ms apart; about 100 ms apart at the same spot is a
double-click. `tests/petz/native-editor-dialog.test.mjs`: LBN_SELCHANGE and
LBN_DBLCLK of 0x4dd return 0 without reaching the unported command
boundary. The 60-update gate is unchanged.

## Editor: sounds

[`native-editor-sounds.js`](../../../web/petz/native-editor-sounds.js)
ports Add / Remove Sounds, the Editor's sound play and the saved playscene's sound files.

- **Add / Remove Sounds (dialog 208).** The below-horizon area's popup row
  0x4e6b and the interaction's 0x4e71 (`1001642e`) open DialogBoxParamA(0xd0,
  `10017300`) unless an Editor dialog is already open (10024f20).
  AddRemoveDlgProc (`10012300`) keeps the dialog in Editor +f00 and fills the
  list 0x4dd from the +f74 outline's sounds (page 12 +3cd0, page 15 +3ccc).
  OK and Cancel only close it: every click has already changed the sounds (an
  original finding, kept). WM_CLOSE gives the list its own procedure back.
- **The list (`100112f0`).** It subclasses the list with `10017170` (keeping
  the old procedure, dialog and id in 10024eb0/10024ee8/10024ec0, and first
  restoring an earlier subclass), runs FindFiles with the Editor's subclass
  table 20778 over +fb8 `\resource\playscene editor\` for `*.wav`, adds each
  name, and selects the current sounds (LB_FINDSTRINGEXACT, LB_SETSEL). The
  subclass's accept (`10011480`) keeps a file only when CWave::QuickCheckValid
  (`43c180`) reads RIFF…WAVE; a rejected file is warned about once
  (0x1f40/0x1f41, unless g_PetzApp+10 is set) through the list 10024ef8.
- **Clicks.** `10017170` takes WM_LBUTTONDOWN itself (the list's own selection
  never runs): `10015300` toggles the row under the press and `1000f910` copies
  the selected rows, in list order, into the sounds (with the outline's
  "random included coordinate" rand pair). A right press (`10015390`) keeps
  the row text in +df8 and its index in +efc and opens a popup owned by the
  Editor dialog: Preview Sound: '<name>' (1000, XSoundPlay(+df8, 1)), Stop
  Sound (1001, XSoundStopMine on +ae8), a separator and Remove All (1003:
  LB_SETSEL(0, -1), then `1000f910`). On page 15 Remove All addresses the
  page's dialog, which has no list 0x4dd, so it changes nothing (an original
  finding, kept). The browser runs the popup's WM_COMMAND in the Editor dialog
  while Add / Remove Sounds is still open, as the dialog's modal loop does.
- **Double-clicks (port bug fix).** `10017170` keeps the row under
  WM_LBUTTONDBLCLK in +df8; the LBN_DBLCLK of the list, in the Editor dialog
  (`1001679f`) and in Add / Remove Sounds, then runs Preview Sound (row
  1000). A list box's LBN_DBLCLK reaches a dialog with an asynchronous
  procedure as one of its commands, so a message box inside it can wait
  (`browser-intro-dialog-platform.js`). See
  [bug fixes](bugs/original/editor-double-click-plays-nothing.md).
- **XSoundPlay (`1000ec30`).** `\resource\playscene editor\<name>` is looked
  up in the scene's embedded sounds +d84; a match plays its XMemory +d90
  (XSound::XSoundPlay `48c3a0`: PlayCachedSound, otherwise the bytes are copied
  into the XSound's own memory +24 and CacheAndPlaySound), otherwise
  `<root>\resource\playscene editor\<name>` plays from the file (`48c680`).
  With the flag, an invalid handle shows "Could not play sound…" (0x1f42).
  Both use XSoundFX {100, 0, 0, 0} on the Editor's XSound +ae8. Interactions
  play one of their sounds on a press (the Editor update `1000c030`), the
  below-horizon popup's Play rows and PlayFootstep's contact sounds use it,
  and so do the background sound groups.
- **Saved sound files (`1000d452`).** After the backdrop row, for each sound
  of the scene's list: "more", `\resource\playscene editor\<name>` and the
  file's XMemory::StreamOut copy; then "done". A file that does not load
  writes an empty string instead of all three (an original finding, kept:
  reading such a file then stops with error 9).
- **Reading them (`1000e16d`).** Entering a custom scene reads each name and,
  for a non-empty name, an XMemory with the Editor's table 1f804 (its +0
  `10006300` is ~XMemory then PetzDelete) into +d84 and +d90. So a custom
  scene plays the embedded copies even when the files are gone.
- **Port addition: Add Sound Files... .** The original lists what is in the
  folder, where a player would copy .wav files. A panel under dialog 208 opens
  the page file picker and adds the chosen RIFF/WAVE files to
  `<root>\Resource\Playscene Editor`, kept in this browser
  ([Uploaded files](../interface/file-storage.md#uploaded-files)) (a shipped file is never
  replaced; a file that is not RIFF/WAVE is not added); the list is then
  emptied and filled again as WM_INITDIALOG fills it.

After a page reload an added sound is in the folder again; a custom scene
plays the embedded copy.

`tests/petz/check_browser_native_editor_sounds.py --runtime main|worker` creates an
interaction, opens Add / Remove Sounds from its popup, adds a generated .wav
with the panel, toggles rows (two kept), previews one from the row popup,
saves, finds the interaction's sound names and the sound list ("more", the
folder name and the file bytes, then "done") at the end of the saved file,
reloads, enters the playscene from Go To > Custom Scenes, finds both files in
+d84/+d90 and hears both sounds from presses inside the interaction (the
uploaded one from its embedded copy). Unit tests:
`tests/petz/native-editor-sounds.test.mjs`; byte pins:
`tests/petz/test_native_editor_sounds.py`.

The startup bundle carries the 43 original Playscene Editor WAVs (about 3.6 MB,
`server/petz/native_editor_sound_inventory.py`), so the list shows the shipped sounds.

## Playing in a custom playscene

A custom playscene's room is an `Area_Editor` in mode 22 (Editor.env table
`202dc`). Most of what toys and pets ask a room it answers with the exe's own
Area and DownloadArea bodies, which its table reaches through import thunks; a
few slots are bodies of its own. The port's Area dispatchers know the table
(`isNativeEditorAreaTable`) and give each slot the code the game's own scenes
use:

| Slot | Body | Who asks | In a custom playscene |
| --- | --- | --- | --- |
| +b4 | DownloadArea::GetSurfaceAt `4afc60` (thunk `1001a82e`) | the release sound, dirt | The cell of the room's SurfaceMap under the point. The map is built with 96 x 128 empty cells (`1000be92`) and the module only ever sets its horizon (`10003aa3`), so the answer is always surface 0 |
| +b8 | DownloadArea::GetSurfaceAdjAt `4b04e0` (thunk `1001a828`) | AlpoSprite::PlaySurfaceContactSound `4a9320`, when a toy is released | The room's table entry (+c2c) for that surface. DownloadArea's constructor (`4afbb0`) leaves entry 0 at 0: adjective 3, and no contact sound is played |
| +104 | DownloadArea::MakeDirtHere `4b0810` | a pet's dirt | Surface 0 has no name of its own: "Dirt" |
| +100 | DownloadArea::MakeHoleHere `4b0740` | Plan 21 (digging) | A hole named by +128, or none |
| +128 | Area_Editor's own `1000e480` | MakeHoleHere | The hole kind the author chose for the point (GetPropertyAt `1000e520`, key 0: a below-horizon area's +3cc4, else the scene's +c88) picks a letter of `"\0SDG"` (`24d30`): `S1`, `D1` or `G1`; kind 0 gives no hole |
| +cc | Area_Editor's own `1000b410` | the Flowers toy | False: the room is out of doors |
| +a8 | DownloadArea::GetAreaLibraryList `4afe80` | a pet's LNZ lookups | +aec |
| +d0 | Area::GetLairList `4ad550` | the lure-mouse helpers | +680 |
| +e0 | Area::GetLoveMood `4ad570` | the relationship predicates | +674 |
| +b0 | Area::GetAdjRegion `4ad510` | every region question | The room's region row |

A toy's bounce asks the room's own +d8 (`1000ec00`): the bounciness the author
chose for the point plus one, over 101, times the given percentage
(`native-alpo-physics-area.js`). Footsteps (+10c `1000ee80`) are described with
the Editor's objects above.

**Regions.** Area_Editor's constructor (`1000a90f`) stores its own
XPolyRegionQuerry (the Area's +c6c, table `202a4`) in four of the room's regions:
0 (digging), 2 (growing), 3 (hanging) and 8 (rolling). A region with such an
interface is asked through it instead of its rectangles, with the region's number
as the argument
([`native-area-permissions.js`](../../../web/petz/native-area-permissions.js)):

- **+8 `1000e750`**, "anywhere?": the scene's own value or any area that has the
  property. Goal filters use it.
- **+4 `1000e4e0`**, a point: GetPropertyAt of the point, kept at +6c with the
  point at +70/+74; true when it is not zero. A released seed asks it for region
  2 (`4a2c70`): it may root where the author ticked Grow.
- **+0 `1000e6b0`**, a rectangle: the +4 test of its upper left corner, its lower
  right corner and its centre (each sum halved towards zero). A released clock,
  picture frame, Bird Feeder or Xmas decoration asks it for region 3, with its
  own rectangle: whether it may hang there.
- **+c `1000ebc0` and +10 `1000ebe0`**, a place to go to: both run `1000e930`
  and return the rectangle at +17c (the Area's +de8). Where the whole scene has
  the property and no area lacks it, the rectangle is one random point: x is
  `rand() >> 2` modulo the client's right edge, y (`1000e880`) a random row from
  the column's horizon (+bc, DownloadArea::GetHorizonAt) down to the client's
  bottom, or for hanging a row above the horizon. Where only parts have it, up
  to 500 such points are tried with the +4 test; after 500 misses the last
  point stays with a zero right and bottom. Where nothing has it the rectangle
  is empty and no random number is drawn. The dig and roll plans take their
  target from it.

Gazeable is stored and saved but no query reads it.

**Played with real input.** `tests/petz/check_browser_custom_scene_toys.py` runs on
both runtimes: a Tennis Ball from the Case is dropped, carried, thrown, put into the
Case and taken out again; a Bone, a pillow, a water bowl and a basket are put
down; a Sunflower seed from its box is released on a scene saved with Roll and
Grow; a Calico cat adopted in the Adoption Center follows to the playscene and is
watched for 900 updates while the ball is thrown near it (its goals name the toys); the game
is closed with zero owners and opened again with the toys in the playscene. A
further run took each of the 133 Case toys of "Unlock supported toys" out in a
custom playscene on the main thread, dropped it on the floor and near the top
of the scene and put it back, without a stop
([what the checks cover](../testing/playscene-editor.md#toys-and-pets-in-a-custom-playscene)).

Limits. The slots above were found by reading every Area dispatcher that knew
the game's scenes and not the Editor's room; a dispatcher that knows neither is
not covered by that search. Digging, rolling, hanging on a marked area, two
pets together, a mouse hole and a pet's dirt in a custom playscene are covered
by unit tests and original-byte pins (`tests/petz/test_native_custom_scene_area.py`)
and were not each played in a browser. Three more questions with no known path
in a custom playscene (a host character leaving, Area +f8; a mini-game prize,
+20; a toy the room fills itself, +14) are routed with
[the slots every room shares](rooms.md#what-every-room-answers).

## Bugs

- [Saving a playscene leaks its serialized copy](bugs/original/saving-a-playscene-leaks-its-copy.md) (original game): Every save and every exit of the Editor loses a serialized buffer.
- [The Editor's sound list leaks its selection buffer](bugs/original/editor-sound-list-leaks-its-selection.md) (original game): Every click in an Editor sound list leaks its selection buffer.
- [The Editor's "Double-Click a sound to play!" plays nothing](bugs/original/editor-double-click-plays-nothing.md) (original game): A double-click on an Editor sound plays nothing.
- [Choosing a playscene in the Editor loses its flying sprites' pictures](bugs/original/choosing-a-playscene-leaks-flying-sprite-pictures.md) (original game): Choosing a playscene in the Editor leaks its flying sprites' pictures.
- [Saving over a playscene empties the place of the game window](bugs/original/saving-over-a-playscene-empties-the-window-place.md) (original game): Saving over a playscene leaves the game window's saved place empty.
- [Pets in the Editor stopped the game](bugs/port/pets-in-the-editor-stopped-the-game.md) (port): The Editor Area's slots for pets were not routed.
- [A second placement attempt of a new Editor object failed](bugs/port/a-second-placement-attempt-failed.md) (port): Each placement attempt took a fresh view of the Case link.
- [RemoveMenu by command did not search submenus](../interface/bugs/port/remove-menu-did-not-search-submenus.md) (port): RemoveMenu by command did not search submenus.
- [Releasing a toy in a custom playscene stopped the game](bugs/port/releasing-a-toy-in-a-custom-playscene-stopped-the-game.md) (port): The custom room's event-sound slot was not routed.
- [The Editor opening a playscene with missing pictures stopped the game](bugs/port/editor-opening-a-playscene-with-missing-pictures-stopped-the-game.md) (port): A synchronous task reached an asynchronous platform intent.
