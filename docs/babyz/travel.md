# Travel between the Babyz rooms

The player goes from room to room through the House Navigation button of the button bar and the picture of the house it opens. This page describes how `Babyz.exe` draws and tests the bar and the house, what leaving and arriving do to the baby, the toys and the rooms, where an arriving baby comes in, and which room the game starts in. It then describes the prepared house page, which puts the seven prepared rooms on one page with these controls, and what that page leaves out.

## The button bar

`Oberon::InitOberon` creates the button bar, `Sprite_BBar_X1`. Without a position saved under `BBar_X1 Position`, `InitBBar_X1` puts it at the top left for a shell 1000 pixels wide or less, or 680 high or less, and at the lower left otherwise (VA `0x651994–0x6519fd`). Orientation 0, the top left, takes the upright `TL` frame of the `BBAR_X1` filmstrip in `BabyzRez.dll`, and orientation 1 the `LL` frame, which lies along the bottom edge. `set_draw_position` (VA `0x655ad7`) puts the upright bar's middle 16 pixels left of and 3 above the point half its width and half its height from the shell's top-left corner. It puts the other bar's middle 3 pixels left of the point half its width from the left edge, and 16 below the point half its height above the bottom edge. Each half is truncated. In the backdrop's 1024 × 768 shell the bar takes the lower left, from (−3, 686) to (244, 785), and reaches 17 pixels below the room.

The bar has seven buttons. The fourth, House Navigation, lies 49 pixels right of and 36 below the upright bar's top-left corner, and 37 and 11 on the other bar (constructor, VA `0x651205`, `0x651212`, `0x650f47`, `0x650f54`). `FixRects` makes it a 35-pixel square (VA `0x651e38–0x651e8b`, `0x65218e–0x6521e1`), at (34, 697)–(69, 732) in the 1024 × 768 shell. `draw_button_bar` draws the bar's frame, then the button's lit frame, `Nav_TL_L` or `Nav_LL_L`, in state 1 and its pressed frame, `Nav_TL_D` or `Nav_LL_D`, in state 2, with its top-left at the button's (VA `0x656414`, `0x656b13`). On the upright bar the pressed frame lies one pixel further right (VA `0x650eab`). The bar's `do_highlighting_detection` gives the banner the label `House Navigation` (VA `0x65525d`).

A press on the button presses it, and `on_house_navigation_button_pressed` plays slot 0 of the bar's sound list, `\Art\Sprites\BBar_X1\Sounds_BBar_X1.txt`, which is `button01.wav`, at volume 100 and shows the house (VA `0x652d6e`, `0x652d77–0x652d9a`). The pointer is inside a button from its left and top edges up to, but not including, its right and bottom edges (VA `0x653ab2–0x653b2d`, and `0x66e99c–0x66ea16` for the house's buttons).

The bar and the house take presses and light their buttons only while the hand is free, while `AlpoSprite::s_UserGrab` and `s_UserStop` hold no sprite (VA `0x6555f7–0x655624`, `0x66f988–0x66f9b5`).

## The house

`InitBBar_X1` creates the house, `Sprite_House_Nav`, and puts it in Limbo until the bar shows it. `InitHouse_Nav` measures the `HouseNav` frame of the `HOUSENAV` filmstrip one pixel wider and taller, adds a margin of 10 and covers that with whole 32-pixel tiles (VA `0x66cc22`, `0x66cd7a`, `0x66c9c3–0x66c9f2`). The reference picture, 142 by 130 pixels, takes five by five tiles. `draw_tiles` lays the corner tiles `HouseNav_TL`, `HouseNav_TR`, `HouseNav_BL` and `HouseNav_BR`, the edges `HouseNav_T`, `HouseNav_B`, `HouseNav_L` and `HouseNav_R` and the middle tiles `HouseNav_Tile` (VA `0x66bfeb`). `InitHouse_Nav` centres the picture on the tiles, each half truncated, and `Draw` puts it there (VA `0x66ca04–0x66ca57`, `0x6701af`).

`show_house_navigation_dialog` moves the house into the room the player is in (VA `0x6514f7`). Beside the upright bar the house's left edge lies 25 pixels right of the bar and its top 25 below the bar's top. Above the other bar its left edge lies 50 right of the bar's left edge and its bottom 5 above the bar (VA `0x651585–0x651622`). In the 1024 × 768 shell the house takes (47, 521)–(207, 681).

The house's buttons, in the order of its tables:

| Room | Place in the picture | Size | Lit frame | Pressed frame | Banner label |
| --- | --- | --- | --- | --- | --- |
| Attic | (19, 3) | 103 × 32 | `HouseNavAttic_L` | `HouseNavAttic_D` | Attic |
| Clothes Closet | (55, 37) | 32 × 34 | `HouseNavClos_L` | `HouseNavClos_D` | Changing Room |
| Family Room | (21, 73) | 49 × 34 | `HouseNavFam_L` | `HouseNavFam_D` | Family Room |
| Kitchen | (73, 74) | 49 × 34 | `HouseNavKit_L` | `HouseNavKit_D` | Kitchen |
| Nursery | (21, 37) | 32 × 34 | `HouseNavNurs_L` | `HouseNavNurs_D` | Nursery |
| Playroom | (89, 37) | 32 × 34 | `HouseNavPlay_L` | `HouseNavPlay_D` | Play Room |
| Back Yard | (3, 103) | 134 × 25 | `HouseNavYard_D` | `HouseNavYard_L` | Back Yard |

The constructor keeps each button's place and the name of the room it goes to (VA `0x66b270–0x66b3b8`). `FixRects` adds the place to the picture's corner and the size to that (VA `0x66d2c7`, `0x66d33a–0x66d587`), `Draw` chooses the frames (VA `0x670280–0x6706b8`) and `do_highlighting_detection` gives the banner the labels (VA `0x66eb54–0x66f834`). `Draw` shows the Back Yard's two frames the other way round from the others. It gives each frame its button's rectangle, and `DrawFilmstripImage` draws a frame's top-left part, no wider and no higher than that rectangle (VA `0x4abd77–0x4abdf3`). The Back Yard's `HouseNavYard_L`, 227 by 175 pixels, therefore shows only its top-left 134 by 25 pixels.

- While the mouse button is up, `do_highlighting_detection` (VA `0x66e94c`) lights the button under the pointer and the button of the room the player is in, and shows the others unlit. The banner shows the label of the button under the pointer.
- A new press inside the house goes to `do_depression_detection` (VA `0x66d68d`). It tests the buttons in the order of the table. The first that holds the pointer shows its pressed frame, every other button shows none, and its handler runs (VA `0x66d89b–0x66e787`). A press between the buttons leaves every button unlit.
- The handler plays slot 0 of the house's sound list, `\Art\Sprites\HouseNav\Sounds_HouseNav.txt`, which is `housebutton.wav`, at volume 100. It names the room and sets a count of 2 (`on_attic_button_pressed` at VA `0x66b646` and the six handlers after it, `0x4d` bytes apart).
- A new press outside the house moves it to Limbo (`hide_myself`, VA `0x66c088`), and the press goes on to what lies under it.
- `RunClicks` (VA `0x66f8f3`) counts the chosen room down at the start of each update. At 0 it makes that room the area Oberon goes to next, runs `Oberon::RunTransitions`, moves the house to Limbo and names Limbo as the chosen room again (VA `0x66f8ff–0x66f964`). The player therefore moves two updates after the press.
- `RunTransitions` acts only on a next area that is not the current one (VA `0x5f2eeb–0x5f2f14`), so a press on the room the player is in only closes the house.
- `Oberon::Run` gives an update only to the room the player is in (VA `0x5f32a3–0x5f32e9`), so the count stops while the house is in Limbo. A house closed by a press outside before its count ran out carries out its choice once it is opened again: [A closed house carries out its last choice](bugs/original/a-closed-house-carries-out-its-last-choice.md).

## Leaving a room

`RunTransitions` exits the current room through Host slot `+0x108`, makes the next room current and goes to it through slot `+0x104` (VA `0x5f2f39`, `0x5f30c2`). `Area::ExitArea` and `Area::GoToArea`, in those slots, call `RealExitArea` and `RealGoToArea` through slots `+0x110` and `+0x10c` (VA `0x4150e0`, `0x4150c0`). The rooms take these four slots from the `DownloadArea` table, whose `RealExitArea` stops the sounds the room plays and continues in `Area::RealExitArea` (VA `0x689bb1`). The Kitchen replaces `RealGoToArea` and `RealExitArea` with its own, which restore and keep the shell's scroll offsets around the shared ones ([Room routines](kitchen.md#room-routines)). The Nursery replaces `RealGoToArea` with one that clears the cursor's byte `0x4571` and continues in `Area::RealGoToArea` (Nursery module RVA `0x25d0`).

`Area::RealExitArea` (VA `0x687e4a`):

1. runs the room's `KillTempAlpo` (slot `+0x120`), which deletes the props that `InitTempAlpo` built on entry ([Props built on entry](rooms.md#props-built-on-entry)). A two-state prop whose saved-state byte `0x45a6` is set keeps its state as it is deleted, under `Area <room>'s Bi State Alpo <prop>'s State` (`Sprite_Bi_State_Alpo::~Sprite_Bi_State_Alpo`, VA `0x6589b0–0x658a17`). This is all that leaving a room saves.
2. walks the room's sprites. A toy that steams (field `0x4518`) stops at once (`ToySprite::kill_steam_immediately`). Of the sprites of toy type 10, adjective 2, the fifth and every later one is deleted. A character that may not stay in the room is reset (slots `+0x18`, `+0x52c` and `+0x3c8`, VA `0x687fdf–0x688068`). A toy whose adjective 5 is 100 has its field `0x4564` cleared.
3. moves the `Sprite_Hart` sprite `g_Hart` to Limbo and collects the room's characters with `HideChrz` (slot `+0x114`, VA `0x68810c`).

The toys lying in the room stay where they were left, in the room's host list. Nothing in the hand travels, because the bar and the house act only for a free hand.

`BabySprite::ResetCharacter` (VA `0x58e338`) empties the baby's action stack (`ResetStack(2, 5)`) and its layered actions, lets go of the sprites attached to it (`DetachSprites`), looks forward, takes away its permission to stay behind and takes it off the crib list. A baby with that permission is left in the room. `BabyStateInCrib::Execute` gives it to a baby in its crib (VA `0x5c8056–0x5c8065`), so a baby in the Nursery's crib stays in the Nursery. While the player is elsewhere the cursor changes the baby's status in its crib list, as described under [the crib and travel](sleep.md#the-crib-and-travel).

## Arriving

`Area::RealGoToArea` (VA `0x687a8a`) moves the cursor into the room, builds the props through `InitTempAlpo` (slot `+0x11c`) and brings the bar (`Oberon::MoveBBar_X1`). `GetMoveChrz` answers true, so it then calls `MoveChrz` (slot `+0x118`, VA `0x687ad9–0x687bf6`, `0x67e920`). `Area::MoveChrz` (VA `0x6885c8`) moves each collected character that may not stay behind into the new room and calls its `SwitchToNewEnvironment` (VA `0x6886ed–0x688723`).

`BabySprite::SwitchToNewEnvironment` (VA `0x58e81e`) resets the baby again and gives it a first place, which the plan below replaces. It keeps `rand2(3, 6)` at baby field `0x5214` (VA `0x58e925–0x58e939`) and puts a diaper on the baby if it needs one (`ForceADiaperOnIfNeeded`). While that count is positive, `BabySprite::Draw` does not draw the baby (VA `0x5887a0`), `GenerateNewGoal` draws no goal ([Searching and drawing](autonomous-play.md#searching-and-drawing)), and `BabySprite::RunUpdate` counts it down and returns (VA `0x587c38–0x587c5f`). The count starts in the update the player arrives in, and the baby is drawn again in the update it reaches 0. Then `RunUpdate` adds goal 9, `BabyGoalEnterPlayscene`, at priority 99 (VA `0x587cd3`, `0x587ce4`), whose first step selects plan 11, `BabyPlanEnterPlayscene` (VA `0x546049`, plan registry `SBehaviorRegistry::RegisterDefaultPlans` at VA `0x5a5e7d`).

`BabyPlanEnterPlayscene::Execute` (VA `0x56c1d0`) takes, for the one adopted baby, a height from `rand2(low, high)`. `low` lies 50 pixels below the room's horizon 10 pixels inside its left edge, 150 more in the Back Yard, and `high` is 100 above the room's bottom, or 50 below `low` when that is lower (VA `0x56c216–0x56c32a`). With more babies the height depends on the baby's index (baby slot `+0x91c`), which was not traced. The plan puts the baby's draw point at x −1000 at that height (VA `0x56c2c3`, `0x56c3e9`). `SetDrawPoint` moves the rectangle so that its middle, each sum halved toward zero, is the point (VA `0x64200b–0x64202b`). `ClipToPlaypen` then moves it back inside the room's world boundary, testing the right, bottom, left and top edges in that order (VA `0x642790–0x6427b8`, `0x6428a6–0x642961`). The boundary reaches 200 pixels left and right of the room, 200 below it and 300 above it (`Area::GetWorldBoundary`, VA `0x68722e`), or 1300 above it in the Back Yard (`Area_BackYard::GetWorldBoundary`, Back Yard module RVA `0x1d20`). The baby's rectangle therefore starts with its left edge 200 pixels left of the room.

The plan then draws `rand2(−70, −50)` and an inset `rand2(20, 50)` (VA `0x56c3ec–0x56c40f`) and crawls toward the point 400 pixels inside the room at the baby's height (`LocomoteToPoint2`, VA `0x56c425–0x56c43e`, `0x56c463–0x56c492`). While the rectangle's left edge lies left of the room, the plan keeps the first draw at baby field `0x38bc`. Once the left edge lies more than the inset inside the room, the crawl ends and the plan moves on to its last step (VA `0x56c4d1–0x56c4fb`). A baby that arrives with the player therefore crawls in from the room's left edge.

## First entry and return

`InitOberon` creates the rooms when the game starts: the Playroom first, then the Clothes Closet, Attic, Nursery and Family Room (`Oberon::NewArea`, VA `0x5f487b`, `0x5f1ee6`), and `Oberon::LoadArea` loads every other room module it lists (VA `0x5f4762`). Loading a room module runs its `RealInitArea` (`DownloadArea::DoInitDownload`, VA `0x689405–0x689419`), whose `InitHost` runs `InitFillOnce` (slot `+0x24`, VA `0x5e3584`). `InitFillOnce` runs the room's `RealFillOnce` only while the key `Host <room>'s OnceOnly` holds 0, and then keeps 1 there (VA `0x5e35b0–0x5e361d`, [First fill](rooms.md#first-fill)). Every room is therefore filled once, at the game's first start, whether or not the player goes there, and no entry fills a room.

Each entry runs the room's `InitTempAlpo` and each exit its `KillTempAlpo`, so the props are built again on every entry, in their kept states, and the toys lie where the player left them. Apart from the toys a room places on an entry while its field is empty, the Clothes Closet's BathTub and the Family Room's Record Player ([Props built on entry](rooms.md#props-built-on-entry)), a first entry does nothing that a return does not.

## The start room

`InitOberon` reads the room name kept under `Oberon's Area` in the game's data file, with `Playroom` as its default, and starts in that room. When no room has that name, it starts in the Playroom it created first (VA `0x5f1783`, `0x5f2128–0x5f2156`, `0x5f1ee6`). `Oberon::KillOberon` exits the current room and keeps its name under `Oberon's Area`, unless it is the Screen Saver (VA `0x5f2866–0x5f2893`). The game therefore starts in the room it was left in. At a start the baby comes in through `InitBabySprite`'s entry action ([Fresh entry](autonomous-play.md#fresh-entry)), not through goal 9.

## The prepared house page

`python -m tools.babyz.house_browser local/house.html` writes the house page, and the [Babyz README](README.md#prepare-and-open-the-house) gives its options. The [house preparer](../../tools/babyz/house_browser.py) prepares each of the seven rooms as its own page does and puts them on one page, with one baby, one set of storage controls and the Kitchen's pose view, which also holds the high chair's frames and the crib's ([the prepared pages](sleep.md#the-prepared-pages)). Each room keeps its own place for the baby, on its own floor. The page shows one room at a time.

**The controls.** The preparer draws the bar and the house from the installation's `BBAR_X1` and `HOUSENAV` frames and places them by the rules above for the rooms' 1024 × 768 shell, so the bar lies at the lower left. Each frame of a room's button shows at most the button's size. The Nav button and the rooms' buttons are buttons of the page, named by the banner labels, and Enter or Space works them as a press does, a port addition for the keyboard. The [travel module](../../web/babyz/house-travel.mjs) lights and presses the buttons, plays the bar's and the house's recordings, and moves the player two updates after a press on a room, at the page's update of 30 milliseconds. It keeps the choice of a house closed by a press outside, as the original does.

**A move.** The travel module hides the room the player leaves and shows the new one with the controls in it. The [pose view's module](../../web/babyz/entry-playback.mjs) stops the leaving room's baby and hides it. In the new room it draws `rand2(3, 6)` for the hidden updates, then the height and the inset of `BabyPlanEnterPlayscene`, with the page's random draws. The page has no frames of the crawl, so the baby stays out of sight for the hidden updates after the one the player arrives in, then appears with the entry action's last frame where its crawl ends. The arrival deletes every goal and starts with goal processing on, and goal 9 is added when the baby appears, and the next update ends `BabyPlanEnterPlayscene` as its crawl's end would (VA `0x56c4f6–0x56c514`, `0x56c55b–0x56c575`). The goal manager draws the next goal in that update, and on the floor of a room whose pose view holds the reach the baby goes on with its goals ([the goal manager](autonomous-play.md#the-goal-manager)). The [storage module](../../web/babyz/storage-page.mjs) keeps the baby in the room it arrives in, and the travel module keeps that room under `babyz:area` ([What the browser keeps](storage.md#what-the-browser-keeps)).

**A baby in its crib.** The leave announcement, `babyz-baby-leave`, can be cancelled, and a baby in its crib cancels it. The travel module then neither hides nor moves that baby, announces no arrival and leaves the baby kept in the Nursery. While the player is elsewhere the pose view's module ages the crib list each update, and when the player comes back to the Nursery the travel module dispatches `babyz-baby-return` for that baby, whose next update takes up the list's status ([the crib and travel](sleep.md#the-crib-and-travel)).

**Return and reload.** While the page stays open, every room stays as the player left it, because the page keeps all seven. A reload starts in the room kept under `babyz:area`, or in the Playroom, with the baby coming in through its entry action as at a start of the game. It brings back what the browser keeps: the baby, that room, the Nursery's windows and picture frames, where the toys that the hand carries in the Nursery and the Playroom came to rest ([saved effects](toys.md#saved-effects)), and which of them went back in a closet or came out of one ([the closets](rooms.md#the-closets)). As on the single room pages, the browser keeps neither where the Kitchen's bottle and foods were left nor the refrigerator's door and contents.

### One baby in every room

The original has one `BabySprite`, which goes with the player. The page binds the baby's place in each of the seven rooms, each with its own goals, state and timers, and keeps what belongs to the baby once for all of them (`createBabyState` in the [pose view's module](../../web/babyz/entry-playback.mjs)). That is the shell's count of the baby's updates, which the plans' seconds and the frames of drama variable 1 read, the script each action played last with `playActionStore2`, and [the baby's voice](autonomous-play.md#the-babys-voice): the vocalization that waits to be said, the sound it says on its own, the talk wait and the sound history. The page listens once for a heard word and once for the microphone's level, and a heard word goes to the room the player is in. A baby carried to another room therefore says there what waited to be said, and reacts to a sound as a baby that has already talked.

### What the house page leaves out

- The crawl and every frame of the arrival other than the last entry frame: the prepared pose view has no locomotion frames.
- The bar's other buttons, dragging the bar to another corner, its saved position and the banner. A page prepared with `--voice` adds the microphone ([voice recognition](voice-recognition.md#in-the-browser)), and a page the game's server serves has the camera ([the camera](photos-and-baby-book.md#the-camera-on-the-house-page)).
- A house page in a smaller shell. The page takes the rooms' 1024 × 768 shell, so its bar is always the one at the lower left. The preparer computes the upright bar's layout, which the authored test checks, but has no option for it.
- Leaving a room stops the sounds it plays in the original. The page's recordings are short and play to their end.
- The original runs only the room the player is in. The page's other rooms are hidden and take no press, but an animation started in a room before the player left runs to its end out of sight.
- A second baby. The prepared rooms have one baby. A reload does not keep a baby in its crib: it starts awake in the room the player is in.
- What `RealExitArea` does to steaming toys, to a fifth toy of type 10 and to field `0x4564`, the Nursery's cursor byte `0x4571` and the Kitchen's scroll offsets.

## Checks

- [`house-travel.test.mjs`](../../tests/babyz/house-travel.test.mjs) drives the travel module on a document model of the house page: the hit test and the order of the buttons, the start in the Playroom or in a kept room, the bar's lit and pressed Nav button, the camera button shown or hidden, a press on a room and the move two updates later with its announcements and its kept room, a press on the room the player is in and between the buttons, a press outside and the reopened house that carries out its choice, the free hand and the keyboard. It checks `rand2`, the hidden updates, the arrival's place with the boundary of an ordinary room and of the Back Yard, the arriving baby through the pose view's module, the one voice the pose view keeps for the baby of every room and the room the storage keeps the baby in. Run it with `node --test tests/babyz/house-travel.test.mjs`.
- [`nursery-entry-playback.test.mjs`](../../tests/babyz/nursery-entry-playback.test.mjs) lets a baby go, stops its landing as a move does and brings it into another room, where the update after it appears draws its next goal. Run it with `node --test tests/babyz/nursery-entry-playback.test.mjs`.
- [`nursery-crib.test.mjs`](../../tests/babyz/nursery-crib.test.mjs) checks the cancelled leave of a baby in its crib, the return to its room and a later leave out of the crib on a document model of the travel module, and the pose view's cancellation and resume ([sleep's checks](sleep.md#checks)).
- [`test_house_travel.py`](../../tests/babyz/test_house_travel.py) computes both layouts from the reference frame bounds and builds the house page from authored rooms, frames and sounds. It checks the seven rooms and their order, one baby and no repeated id, the order of the modules, the places of the controls, the cut Back Yard frame, the sounds, the hosted files and the module graph. Run it with `python -m unittest tests.babyz.test_house_travel`.
- With `BABYZ_GAME_DIR` set, [`test_installed_travel.py`](../../tests/babyz/test_installed_travel.py) pins the fingerprints and decodes the instructions, calls, literals and vtable slots cited on this page. It compares the installation's bar and house frames with the reference bounds and the layouts they give, checks the slot 0 recordings of the two sound lists and builds the house page from the installation. Run it with `python -m unittest tests.babyz.test_installed_travel`.
- No browser check opens the house page, and nothing on this page was compared with the running original game.

## Not established

- Which toys are of toy type 10, what a toy's field `0x4564` and baby field `0x38bc` hold, and what the cursor's byte `0x4571` is.
- How the plan chooses the height of a second or third baby.
- Where the game's data file keeps `Oberon's Area` and `BBar_X1 Position`.

## Bugs

### Original

| Bug | Summary |
| --- | --- |
| [A closed house carries out its last choice](bugs/original/a-closed-house-carries-out-its-last-choice.md) | A house closed before the count of a chosen room ran out moves the player there once it is opened again. |

### Port

| Bug | Summary |
| --- | --- |
| [A baby carried away mid-landing stopped playing](bugs/port/a-baby-carried-away-mid-landing-stopped-playing.md) | A baby let go and carried to another room before its landing ended drew no goal there until the player lifted it again. |
| [The baby kept a separate voice in each room](bugs/port/the-baby-kept-a-separate-voice-in-each-room.md) | Each room held its own copy of the baby's voice and update count, so a baby carried to another room lost its sound history there. |
