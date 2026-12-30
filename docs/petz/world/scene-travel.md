# Scene travel (Go To)

[Documentation](../../README.md) | [World](README.md)

How the game leaves one room and enters another: the Go To command, the teardown and construction order and the port's handling of room modules.

## Scene travel (Go To)

The More Home/Travel/Custom Scenes commands (`0x2cea`, `0x2ede`, `0x36ae`)
follow `409900` → `410f00` → dialog procedure `410410` in
`native-goto-scene-list.js`. Dialog 215 uses the original unsorted,
variable-height owner-drawn list 1256. Home rows exclude the current scene,
hidden scenes except Family Room, flag `0x20`/`0x40` entries and canonical
Nursery; travel rows require `0x40` and exclude `0x20`, the current scene and
hidden scenes except Family Room. Custom rows retain the original file-list
order and filename-stem conversion, excluding the current scene.

The modal task retains Shell `+550` and the caller's automatic frame until
DialogBox returns. Selecting a row prefers the loaded `<name>Trn` scene and
otherwise requests `<name>` through `4ceb10`; no selection leaves the dialog
open. Normal selection, Cancel and window close delete the two dialog brushes
before closing; native failure prefixes retain their original cleanup behavior.
Browser deployment policy preserves native row indices, hides configured rows
and rejects disabled input. Disabled rows use a browser overlay, without
inventing native `ODS_GRAYED` state. The ordinary native text paths support
DrawText flags `0x24` and `0x420` with alignment, clipping and measurement
regressions. `ODS_GRAYED` bit 2 helper rendering (DrawState `0x21` and checker
SRCAND) remains unsupported and is not reached by ordinary or
deployment-disabled rows. Main-thread and worker page checks pass original Home
and Travel overflow input, keyboard selection, Cancel/resume, OK to Salon,
double-click to Wild West and zero-owner Close. The test uses a physical
1024-by-768 desktop with a 600-pixel-high OS work area; the default page's
768-pixel-high work area fits the installed catalog without overflow. Custom
Scenes and scrolling have component/isolated coverage, not live gameplay
coverage. See [picker validation](../testing/rooms-general.md#more-scenes-picker).

The original static name buffer at `65887c` is a shared 256-byte zero-initialized
allocation, reused by Home and Travel population. Row measurement selects
`DEFAULT_GUI_FONT` (stock 17); row painting selects the actual control font
obtained from original dialog 215. Converted stock-17 data supports measurement
only. The hidden USER32 dialog probe and exact GDI comparisons establish the
control font's ordinary text rendering. Both font profiles must be published
with the application assets. Original Go To icon leaks are corrected at the
allocation owners; see [bitmap ownership](../interface/bugs/original/go-to-menus-leak-icon-bitmaps.md).

The current application UI bundle is v22: it appends verified dialog 215
(212 bytes, file offset 8328880). Earlier versions remain readable; opening
this picker requires the new template in both the standalone UI bundle and
prepared startup packet (see [asset import](../../setup/assets-and-running.md)).

The production page travels between the Family Room and the Adoption Center
with real input, in both runtimes. Because the Toy Case moves into the Adoption
Center as a port addition, **Go To** is opened from the Toy Case's buttons 3
and 4 in every room, including the Adoption Center (`4e17a0` calls PickArea for
both, each at its own corner). `Sprite_Adpt`'s fourth button row is instead used
for the split Rehome menu ([Rehoming and sharing between players](../interface/rehoming-and-sharing.md#rehoming-a-pet)).

1. **Pick Area (`4cec20..4ceca9`, `native-oberon-pick-area.js`).** The button's
   top-right corner (Sprite_Adpt `+3c98`/`+3c94`, Case `+3cac`/`+3ca8`) is the
   point. PickArea refreshes the row states (`409a20`), converts the point with
   `ClientToScreen`, stores it in Shell `+504`/`+508`, clears `+50c` (standard
   popup, not the custom one Pick A Pet uses) and queues command 9 with
   WinMenu `+5c`, the Go To menu built at startup by `408db0` from menu 122.
2. **Row states (`409a20..409bcb`).** The current scene's name, or "Desktop"
   in Fullscreen/Active Background, is compared with each row's string in
   WinMenu `+6c`. The matching row is disabled (state 3). Every other disabled
   row except the empty custom placeholder `0x4e94` is enabled. Separators have
   data 0 and compare against row 0. Both menus (`+5c` and the Custom Scenes
   submenu `+64`) are visited. The Petz desktop builds expose the Desktop row. The browser omits it.
3. **Presentation (`405b70`, `browser-native-popup-platform.js`).** Command 9
   with `+50c` clear reaches `TrackPopupMenu`. The browser panel
   (`data-native-track-popup`) sends `WM_INITMENUPOPUP` for the menu and for
   Custom Scenes when it is opened, lists the rows in the original order with
   their original states, except for one port presentation override: the Fantasy Castle and Haunted Mansion rows are moved from the
   home group, between the first two separators, into the travel group after
   the second, each before the first row
   there whose label sorts after its own (`gotoOrder` in
   `browser-native-popup-platform.js`). Only the page's row order changes:
   the native menu (WinMenu `+5c`), every row's position, command ID
   (`0x2b5c`+n, home), state and `goto.*` key stay as `408db0` and `409a20`
   made them, `WM_INITMENUPOPUP` for Custom Scenes still carries its native
   position, and deployment hiding applies to the reordered rows. Other
   popups are not reordered. The Go To panel also draws a run of separators
   as one line: `408db0` leaves two in a row where a group has no rows (the
   travel group of a catalog without travel scenes), and the native menu keeps
   both. On closing the panel sends
   `WM_MENUSELECT(0xffff0000, 0)` and posts the chosen `WM_COMMAND`. In
   Windows `TrackPopupMenu` is modal; its
   menu loop keeps dispatching `WM_TIMER`, and Shell `+554`, which `405b70`
   sets, holds the world update until `WinMenu::DoHandleEvents`
   (`406920`, `native-winmenu-events.js`, its `WM_MENUSELECT` arm) clears it on
   the closing notification. The browser therefore returns at once and lets the
   timer run, which has the same effect. The rows are owner-drawn
   (`DoWMDrawItemGotoMenu` `407540`: the area icon, the label and the raised
   box of the highlighted row), and `browser-native-popup-look.js` draws them
   the same way, icons included.
4. **Command (`4046b0`, `native-application-menu-command.js`).** Home and
   travel scene rows (`0x2b5c..13999`) go to `SetAreaByMenuText` (`409900`):
   it reads the row's string through `GetMenuItemInfoA` by command, prefers a
   loaded scene named `<name>Trn`, and queues the scene with `4ceb10`. The
   fixed rows go straight to `4ceb10`: Adoption Center (11000), Editor
   (`0x2afb`), the port's Playpen (`0x2b0a`, [The Playpen](playpen.md#go-to))
   and Desktop (`0x2b0b`, "Fullscreen"); Exit (`0x2b0d`) shares the
   `WM_CLOSE` arm with File > Exit. Command ids without an arm return 0. Desktop queues the registered Fullscreen Area. Its retail vtable at `5b7b10` selects shell mode 3 (`4cd1e0`) and runs the base Area entry from `4b2250`. The Windows build uses a color-keyed fullscreen window. macOS and Linux use a transparent native webview and map the same stage color to alpha. Both paths expose the live desktop beneath native pets and the Carrying Case. Go To another scene to restore the game window. Visual composition and input need a packaged check on each OS, including the target Linux compositor.
5. **Scene change.** The queued scene becomes current at the next timer
   (`transitionOrPauseTask`): the old scene's exit (`+74`) and the new one's
   entry (`+70`).

Port addition (page loading indicator only): after SetArea (`4ceb10`) assigns
the pending scene (`+14`), it calls `world.nativeSceneRequested(result)` when
the browser application set it (`native-oberon-initialization.js`). The
application reports a result that is not the current scene (`+4`) to the page
with the tick (Shell `+368`) it was queued on (`onSceneLoad`; from a worker the
`sceneLoad` message). The page shows "Building <scene>…" with the loading
indicator until the published tick differs from that tick. The scene change
itself is unchanged: it is still made by the next timer
(`transitionOrPauseTask`), which does not count a tick, so the tick changes
first at the update after the change. See
[the page around the game](../../interface/page-and-windows.md#the-page-around-the-game).

In the main-thread runtime such a request, once the timer runs, also makes the
next timer callback wait for one animation frame before it runs (the same
path as the wait for an unshown frame, `afterPresentation` in
`browser-native-application.js`), so the page paints "Building <scene>…" and
its ring before the build blocks the thread. The worker runtime does not wait.

With the original four scenes alone the menu reads: Adoption Center, Family Room,
Kitchen, Editor, Custom Scenes (submenu with the disabled "No custom scenes"
row), Desktop, www.petz.com, Petz Publisher, Exit. The original never lists the Nursery.
With the current bundle `408db0` builds the rows Adoption Center, separator,
Back Yard, Beach, Family Room, Fantasy Castle, Haunted Mansion, Kitchen, Salon,
separator, Arabia, Asian Temple, Circus, Snow, South Seas, Wild West,
separator, Editor, Custom Scenes,
separator, Playpen (the port's row from Petz 4), Desktop, separator,
www.petz.com, Petz Publisher, separator,
Exit. The browser shows the Fantasy Castle and the Haunted Mansion in the
travel group (see step 3). `tests/petz/check_browser_native_goto.py` checks
these rows and groups on the page in both runtimes.
The places come from the template: `408db0` walks menu 122's rows by position
(ebx from 0) and at the first separator sets the travel rows' place to its
position + 2 and the home rows' place to + 1 (`408f36`: `lea eax, [ebx + 2]`,
`lea edx, [eax - 1]`). Menu 122's first separator is its row 1, after the
Adoption Center, so the home scenes go from row 2 and the travel scenes from
row 3, after the template's second separator, both moving on as rows are
inserted. Without travel scenes the second and third separators stand in a
row before Editor.
A row shows the scene's name translated through `\Resource\TranslationKit.txt`
(Shell `47b0a0`); the row's command and icon come from the catalog row. The
original kit names the AsianTemple scene "AsianTemple"; the kit the port bundles
names it "Asian Temple", as the other scenes are written (port presentation change,
[native_application_resources.py](../../../server/petz/native_application_resources.py)).
The scene keeps its own name, so only the row's text and its deployment key
(`goto.asian_temple`) change.
The same kit shows the Snow Scene as "Snow" (deployment key `goto.snow`), with
either room set. The About window and the vase's Send list take the name from
the kit too, and the port's own room lists (Hosts Options, Cheat Options,
Behavior Options) name the room the same way.
Two places follow the shown name. A row asks for the Area named
"<row text>Trn" first (`409900`), so with the Petz 4 rooms the lookup takes
"SnowTrn" as the room's travel scene, "Snow SceneTrn"
([native-restored-area-tables.js](../../../web/petz/native-restored-area-tables.js)).
`409a20` disables the row whose text equals the open room's own name. The port
compares the rows with the name the open room is shown under
([native-oberon-pick-area.js](../../../web/petz/native-oberon-pick-area.js)),
so the row of a room shown under another name is disabled while that room is
open. `tests/petz/native-oberon-pick-area.test.mjs` and
`tests/petz/native-area-lookup.test.mjs` check both on the modules. In a
desktop browser, with the game loaded from the source server and a bundle built
from the tracked tree, the row read "Snow" with both room sets. With the Petz 4
rooms it played the travel scene and opened the Snow Scene, and with the Petz 5
rooms it opened the room directly. In both the row was the only disabled one
while the room was open. The browser checks that pick Go To rows by their shown
text use the new name and were not run with it.
The rows come from the Area catalog (`66a578`), which the startup scan
(`4bb5e0`, type 4) fills from every `\Resource\Area\*.env` the deployment
ships; a row with LoadInfo flag `0x40` is a travel scene (command
`0x2cec`+n), any other a home scene (`0x2b5c`+n), n being the place the row
is inserted at. The flags are RCDATA 1003
`+0x48` of each `.env`: Arabia, AsianTemple, Circus, Snow Scene, South Seas
and Wild West have `0x41`; Back Yard, Beach, Kitchen, Salon, Nursery, the
Fantasy Castle and the Haunted Mansion `0x1`; Adoption Center, Editor and
Family Room `0x5`. So the original lists the Fantasy Castle and the Haunted
Mansion as home scenes, beside the Family Room, although they have
mini-games and themed visits like the travel scenes (read from the installed
`Resource\Area\*.env` files). See
[The Kitchen](kitchen.md#the-kitchen) for the first scene module added after the
original four.

**The Nursery is the last home row (port addition).** The original never lists it. `408db0` drops it in both of
its catalog passes, whatever the scene's LoadInfo flags, the pets or the litter: after the `+314 & 0x20` test it calls
`_stricmp(translated name, "Nursery")` (`409149..40915a` for the counting pass, `4092b3..4092c4` for the inserting
pass) and skips the row on a match. The scene list filled by the dialog procedure `410410` skips it the same way
(`410e1d`, after a `+314 & 0x60` test).

The port keeps both passes as they are and then inserts the Nursery after every other scene (`native-goto-menu.js`).
It is the last home row in both room sets, under Salon in the Petz 5 rooms and under Kitchen in the Petz 4 rooms. It
is outside the count of rows the screen has room for, so no other row changes its place or its command id. Its own id
is the next home id (`0x2b5c` plus its place). When the home rows overflow, the Nursery is not inserted and More Home
Scenes lists it (`native-goto-scene-list.js`). The vase's Send list (`native-vase-send.js`) still leaves it out.

**Families and rooms (port addition).** The original keeps a parent and its litter in the Nursery:

1. Leaving the Nursery puts every pet away. The Nursery's HidePetz (`Nursery.env` `10002550`) gives every pet in the
   scene Pet `+6c(1)`, so the mother and her litter go back into the Case.
2. The Case's pet list (Pick A Pet, `Sprite_Case::PickPetz` `4e3420`, port `native-case-pet-popup.js`) leaves out
   every dependent pet (PetzInfo `+5bbb2`), so the young are not listed. The mother is.
3. Taking the mother out of the Case in any other scene builds a new pet (`InitPetSprite_SetBaseVariables` `4d0e20`
   sets `+4bd0 = 0`). Her first update (`PetSprite::RunUpdate` `4d2d90` calls `4d1270`) finds a child in PetzInfo
   `+5bc10` and `+4bd0 != 2`, clears Shell `+19`, asks for the Nursery (`4ceb10`, `4d1334..4d1374`), restores the
   children (`4d1590`) and sets `+4bd0 = -1`. The game then travels to the Nursery with the mother and her litter.
4. In the Nursery, pressing a Case pet slot (`4e17a0` cases 0 and 1, `4e1c91..4e1cac`) does not open the pet list. It
   shows string `0x20b9`, "Only one mother and her babies allowed in the Nursery at a time."

The port changes each step. The rooms for young pets are the Nursery and the indoor home rooms: Family Room, Kitchen,
Salon, Clothes Closet and Toy Closet (`native-young-pet-rooms.js`, by the installed Area name at `+0x32a`). The Back
Yard, the Beach, the travel scenes, Fantasy Castle, Haunted Mansion, the Adoption Center, the Playpen and the Desktop
are not. General Options > Gameplay > Parents And Babies In Every Room makes every room one of them
([options](../interface/options-windows.md)).

- Leaving the Nursery puts no pet away (`native-nursery-pet-transfer.js`). The pets stay in the saved list and go on
  to the next room.
- Entering a room (Area's MovePetz `4af810`, `native-area-restored-pets.js`) admits every saved pet when the room is
  for young pets. Any other room puts a parent (a child slot, `+5bc10`) and its young (`+5bbb2`) back in the Case with
  Pet `+6c(1)` and admits the other pets.
- A parent taken out of the Case in a room for young pets stays there, and its young come out beside it (`4d1590`).
  In any other room the game goes to the Nursery as in step 3 while dependent young remain (`native-pet-lifecycle.js`).
  When the young have grown up to leave the parent's file, both the parent and the grown young go back into the Case
  and save without leaving the current room
  ([original bug](../pets/bugs/original/grown-litter-called-in-another-room-goes-to-an-empty-nursery.md)). A litter
  that falls due still takes the game to the Nursery from every room.
- A parent released by the Case's Door goes into the Case in every room, the Nursery included, and its young out
  go with it (`native-pet-state10.js`). The original lets a mother through only while she carries her newborn, and
  not at all in the Nursery. Otherwise it shows banner row 19 and sends her to fetch the newborn (`509108`). A
  young pet released there alone still stays out (banner row 18).
- The Nursery admits any parent with its young and puts every other pet back in the Case on the way in, as the
  original does (`10002405`). Its Case buttons open Pick A Pet (`native-case-phases.js`), and the list there holds
  only the pets that keep a litter, so several families can share the Nursery up to the pet limit.

Component tests cover the Go To row and its ids, the room rule, the room entry, the Nursery's exit and its pet list.
A browser run reached the Nursery through Go To in both room sets. The family rules were not run in a browser with a
litter: no parent with young was built for that run.

The Case's two slot buttons also travel: with no adopted pets
(`66aa04 == 0`) they queue the Adoption Center (`4e17a0` -> `4ceb10`).

**Pets across a scene change.**

- Leaving the Adoption Center runs `KillPetz` (`4de2b0`): each slot pet is
  removed through Pet `+6c(1)` (`4d3cd0`, `native-actor-removal.js`), so
  unadopted strays and picked breeds are gone. Its dispatch in
  `native-adoption-area-sprites.js` was missing and is connected.
- Leaving any scene runs `HidePetz` (Area `+80`) at the end of `RealExitArea`.
  It lists the scene's pets in `s_PetzList`. On entry, `RealGoToArea` runs
  `MovePetz` (`+84`) only when the scene's `+40` answers true. The Adoption
  Center's `+40` answers 0, so Family Room pets stay hosted by the Family Room
  while you are away. Back in the Family Room, `MovePetz` moves them "here"
  and restores them through Pet `+91c`. The browser check observed the saved
  test male cat stay in the Family Room host, not current, during the visit
  and be back in the current scene afterwards.
- The Kitchen's `+40` imports `4cfdb0` (true), so `MovePetz` takes the
  Family Room's pets along. The browser check observed the saved test male
  cat hosted by the Kitchen and current there, and back in the Family Room
  after returning.
- A pet holding something when its scene is left drops it there. Area exit
  (`4af3c0`) runs ResetPet (`+918`, `57e600`) for each pet before `HidePetz`,
  and ResetPet calls `+3a0(-1, 0x29a)`, CharacterSprite::DetachSprites
  (`4b6ee0`, the same body in Pet, Cat, Dog and all 32 breeds). With a held
  sprite (`+100` nonnull) it continues at `4b6f0d`: it reloads the sprite,
  ends the control link (`47f3a0`), skips the throw (speed -1) and hands the
  sprite to `Oberon::MoveAlpoToHere` (`4cdec0`) on `g_Oberon`, whose current
  scene is still the one being left. The pet then records the dropped sprite
  in its own `+4930` link and the sprite's `+3b7c` names the pet. So the toy
  stays in the old scene and the pet arrives without it. Pet Area exit
  (`native-pet-area-exit.js`) runs the ported DetachSprites
  (`native-script-sprite-attachment.js`) for `+3a0`. The browser check
  observed a held Blue Dog Brush stay in the Family Room when the cat went to
  the Kitchen or the Beach, a held Green Cat Food Bowl stay in the Kitchen and
  a held Green Flying Disk or Stick stay on the Beach when it came back (both
  runtimes).
- A held scene temporary goes instead. Area exit runs the scene's own `+90`
  (the Beach's KillTempAlpo, `100035c0`) before ResetPet, and it deletes the
  Hermit Crab (`+ca4`) even while a pet holds it. ~AlpoSprite (`4a6bf0`) first
  stores AlpoSprite's own root (`5b5510`), so removing the crab from the pet's
  Host runs AlpoSprite's Removed (`4a7ef0`). That body posts event 0 only when
  the host is the Case's Host (`66ab54 +3430`); from a pet it does nothing.
  The pet's held reference (`+32f0`, a smart reference) empties with the
  crab, and DetachSprites finds nothing to drop. The port's scene membership
  stopped at its "held reference" boundary there; the generic branch runs
  the ported Added/Removed (`4a7e70`/`4a7ef0`, `native-toy-scene-membership.js`
  `baseScene`) for AlpoSprite, the utility sprite, the pets, `5bbe20`, the Door,
  MouseSprite (see [A Mouse a pet takes from the hand](mouse.md#a-mouse-a-pet-takes-from-the-hand))
  and the 32 breeds, all of which keep those bodies. Evidence:
  `tests/petz/test_native_toy_scene_membership.py`
  (`test_held_alpo_generic_classes_keep_added_and_removed`) and
  `tests/petz/native-scene-membership.test.mjs`.
- Pets also leave through the Door on their own (State 13/15) and are admitted
  again; that is separate from travel.
- A pet the game brings to the Door on its own (the start-up admission; state
  14, then StateExitPetDoor 15) holds a Case slot while it waits behind the
  closed Door (`+4b89` 1) and is greyed in Pick A Pet. Each time its asking
  script ends, `5060a0` either asks again (`rand % 100 >= 60` while `+4b8a` is
  0) or gives up (`+4b6c` 1): the pet walks back and leaves the slot (`+3b7c`
  cleared, `+3a4`). Travel while it waits also returns it to the Case. Either
  way no pet actor is left, both slots read "Pick a Pet" and the pet is still
  in the roster, so Pick A Pet offers it again. A pet that gives up is saved by
  its destructor as it goes (`57f770`), which replaces its stored file with its
  state at that update ([evidence](../testing/adoption-and-pet-files.md#reload-comparison-of-the-main-page-persistence-check);
  observed on both runtimes). Seen on both runtimes
  with a saved male cat: at the Door from update 22, state 15 from
  update 31, back in the Case between updates 127 and 1067 in ten idle starts
  (one other start still had it waiting after 500 updates), and, on the main
  runtime, back in the Case on arrival after a Go To chosen at update 27. Not
  every start brings a pet to the Door. That the original also puts a waiting pet back on travel has not
  been checked against the original program; the port reaches it through its
  ported scene-change routines.
- A mother whose newborns are in her file goes further when she is the pet brought to the Door. Her pet updates run
  while she waits there, and the first one (the lifecycle step `4d1270` of PetSprite::RunUpdate `4d2d90`) asks for
  the Nursery and brings her newborns out (`4d1590`). The world goes to the Nursery a few updates later, with her
  still asking at the Case's Door. If nobody opens it she gives up. Her `+3a4` (ScriptSprite `4b7190`) then also
  sends back the pet whose ID she holds in `+4900`, the last newborn brought out. The other newborns stay alone in
  the Nursery. In the original the Case's slot buttons give a message there instead of Pick A Pet (`4e17a0`) and
  going to another room puts the newborns away (the Nursery's HidePetz, `10002550`). In the port Pick A Pet in the
  Nursery lists her, and taking her out brings her litter to her as it does any family in the Case. Seen in
  two worker runs with a built sow and three piglets, each a first start. In the one recorded update by update she
  was at the Door at update 20 and the Nursery was current at update 24. She went back about 210 updates later, and
  that piglet five updates after her. The port reaches this through its ported routines; it has not been checked
  against the original program.

Remaining on this path:

- The Editor row queues its scene and routes through inherited Area entry.
  Its temporary-owner caller, Horizon and object-state helpers have component
  coverage. Empty-state restoration is implemented; existing saved-state
  deserialization, backdrop and the original modeless wizard handlers remain
  explicit dependencies. Page title, placement and window-replacement helpers
  have component coverage; full public entry is still incomplete. Desktop (Fullscreen) and its startup option require the installed desktop shell. The browser hides the travel row and starts in an ordinary scene. The More Scenes
   overflow picker is implemented above. www.petz.com (`0x2b0c`) and Petz
   Publisher (`0x2b0e`) run the original commands
   (`native-shell-launch-commands.js`, `tests/petz/native-shell-launch-commands.test.mjs`): each hands a file to
   ShellExecuteA, which finds no program to run in a browser, so each ends in the original error box. A
   deployment can disable those commands (`command.<id>` in the
   [deployment settings](../../setup/deployment-settings.md)).
- Every travel scene of the original is in the application bundle and listed by the catalog (Arabia, AsianTemple,
  the Beach, the Circus, the Fantasy Castle, the Haunted Mansion, the Salon, the Snow Scene, the South Seas and the
  Wild West, beside the Kitchen and the Back Yard); what remains for each is in its own page and in
  [room contents](room-contents.md). No shipped
  `.env` has a `<name>Trn` variant, so the `Trn` preference of `409900` never
  applies to the installed scenes.

Evidence: `tests/petz/test_native_oberon_pick_area.py` pins the four bodies, the
caller points, the string table, the `4046b0` jump-table targets and the
`HidePetz`/`MovePetz` slots and calls. `tests/petz/native-oberon-pick-area.test.mjs`
runs the original menu 122 through `408db0` and checks row states, the queued
command, the `Trn` lookup, the command arms and `WM_MENUSELECT`.
`tests/petz/test_native_goto_menu_insert_places.py` pins the insert places
(`408f36`), the loop's position counter, its two imports and menu 122's
separators. `tests/petz/native-goto-menu-order.test.mjs` builds the menu from
menu 122's rows, without the installation, and checks the rows and separators
for the installed catalog, an overflowing one and one without travel scenes.
`tests/petz/browser-native-popup-platform.test.mjs` covers the TrackPopupMenu panel.
`tests/petz/browser-native-popup-look.test.mjs` covers the drawing of the rows, icons included.
`tests/petz/check_browser_native_goto.py` drives the production page (see
[testing](../testing/rooms-general.md#scene-travel-go-to)).
`tests/petz/test_native_pet_area_exit.py` pins ResetPet's `+3a0(-1, 0x29a)` call
(`57e68a`), the `+3a0` slot of the three pet tables, and DetachSprites' held
branch from `4b6f0d` to the `MoveAlpoToHere` call on `66a810` (`4b6ffa`), with
its only direct calls; `tests/petz/native-pet-area-exit.test.mjs` runs Pet Area exit
`+3a0` on a held sprite. `check_browser_native_scene_travel.py --hold-toy`
covers the page (see [testing](../testing/rooms-general.md#scene-module-travel)).

## Bugs

- [Saved Desktop scene stopped startup](bugs/port/saved-desktop-scene-stopped-startup.md) (port): Saved-scene restoration bypassed Desktop entry, and browser startup could select the unavailable Desktop scene.
- [Go To menus and More Scenes lists leak icon bitmaps](../interface/bugs/original/go-to-menus-leak-icon-bitmaps.md) (original game): The Go To menus and the More Scenes list lose their scene icon bitmaps in four paths.
- [Go To put the home scenes above their separator](../interface/bugs/port/go-to-put-the-home-scenes-above-their-separator.md) (port): The scene rows were inserted at fixed places instead of after the first separator.
- [Pet missing after Case admission and Temple travel](bugs/port/pet-missing-after-case-admission-and-temple-travel.md) (port): A check took a pet waiting at the closed Case Door as admitted; travel put it back in the Case.
- [Go To out of the Nursery after a birth stopped the game](bugs/port/go-to-out-of-the-nursery-stopped-the-game.md) (port): The previous-scene global was not ported, so MovePetz stopped the game.
- [Leaving a scene with a held toy stopped the game](bugs/port/leaving-a-scene-with-a-held-toy-stopped-the-game.md) (port): Pet Area exit did not run DetachSprites.
