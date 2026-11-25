# Mini-games

[Documentation](../../README.md) | [World](README.md)

The rooms' mini-games (Scarab Crunch, Mr Knight, the Haunted Box, Mr Bonez and the obstacle course), their prizes and what happens with several pets out.

## Scarab Crunch (Arabia's vases)

`MG_ScarabCrunchy` is MiniGame type 4 (`0x42d4` bytes, constructor `592470`,
deleting wrapper `592570`, destructor `5925a0`; tables root `5c8480`, Host
`5c844c`, sound member `5c843c`, head `5c842c` at `+42c8`, vbtables `5c87b4`
and `5c87ac`). Its fields after the MiniGame base: `+4280` the score display,
`+4284` four EXE `Sprite_StaticVaseLid`s, `+4294` four `Sprite_VaseLid` vases,
`+42a4` four `Sprite_Scarab`s, `+42b4` the cobra, `+42b8` a vase is popping,
`+42bc` misses and `+42c0` the current vase. The port is
`native-mini-game-scarab-crunch.js` (game),
`native-mini-game-scarab-crunch-children.js` and
`native-mini-game-scarab-crunch-children-storage.js` (children).

- **Start (`+318` `592a40`):** vase -1, nothing popping, state 0, no misses;
  `+328` (`5926a0`) runs `MiniGame::Init`, then makes the Display (which
  makes its background and six buttons), and per vase a VaseLid, a Scarab and
  a plain EXE StaticVaseLid shown in its pop pose, then the cobra; the display
  count is set to 0. The cobra plays `cobraenter` and sound `0x22` plays.
- **Update (`+324` `592a90`):** the Display's Host update (`588860`: every
  caught button is shown), then state 9 goes to `+2fc` and every other state
  through `MiniGame::Update` (`593c30`: states 0..7 to `+2d8..+2f4`, state 10
  to `+2f8`, states 8 and 9 nothing).
- **States:** 0 waits for the cobra's entrance, then state 10 and an idle
  group (`cobraidle1` on a 50% `percentChance`, else `cobraidle2`); 10 shows
  the display and goes to 1; 1 and 2 replay an idle group whenever the cobra
  is idle, pop a random vase (`(rand>>2)%4`, its lid hidden) and, once the
  vase's pop has played, show its scarab and go to 3 (state 2 also plays
  `0x26` and first requires exactly one pet in the Area, else state 7);
  3 waits until the scarab is gone, then 4; 4 wins after six catches (state 6,
  sound `0x23`, `cobrahappy`), loses on any miss (state 7, sound `0x28`), else
  5, which returns to 2. 6 and 7 wait for the cobra, hide the display, play
  `cobraexit` and go to 9; a win also gives the MiniGame prize
  (`MiniGame::GivePrize` `593b70`) and adds one to the pet's Scarab Crunch
  wins (`PetzInfo+5bc64`); both add one to its games played (`+5bc68`).
  9 waits for the cobra and (after a win) the prize smoke, then stops the
  controller, which deletes the game.
- **Scarab (`587940`):** while shown, each update moves it `(rand>>2)%8`
  left or right (a `(rand>>2)%2` draw) and `(rand>>2)%16` down from its start
  point (`[499,447]`, `[632,450]`, `[806,475]`, `[905,477]` by vase). It is
  caught when its rectangle overlaps the one pet's rectangle (with exactly one
  pet in the Area) or the cursor sprite's rectangle: the display count rises,
  sound `0x24` or `0x25` plays and a `ScarbSmoke` puff starts at its place.
  A pet catch skips the cursor and screen tests. It is missed when its
  rectangle leaves the ShlGlobals screen rectangle (`+2ac`). Either way it is
  hidden and returns to its start point.
- *Port addition (several pets):* state 2 (`592c60`) loses only when the Area
  holds no pet; the scarab's catch (`587940`) tests each listed pet in turn and
  the first one overlapping catches it; the end states (`592f70`, `5930b0`)
  count every listed pet.
- Sounds `+300` (`5928e0`): 0 `0x22`, 1 `0x26`, 2 `0x24`+`(rand>>2)%2`,
  3 `0x28`, 4 `0x23`, 5 `2`, all at volume 100.

Art: `Cobra.spr`, `Scarab.spr`, `ScarabCrunch_UI_Background.spr`,
`ScarabCrunch_UI_Button.spr` and `vase1..4.spr` from `Petz 5 Rez.dll`
travel in the optional `scarabCrunch` packet (8 resources, 1,966,624 bytes,
merged into the canonical Rez module); `ScarbSmoke.spr` stays in the common
`miniGames` packet and `VaseLids.spr` comes from `Arabia.env`. A bundle
without the packet still loads; pressing the vases then fails at the first
cobra art load.

## Mr Knight (the Fantasy Castle's rock-paper-scissors game)

`MG_MrKnight` is MiniGame type 7 (`0x42e4` bytes, constructor `58e940`,
deleting wrapper `58ea70`, destructor `58eaa0`; tables root `5c7970`, Host
`5c793c`, sound member `5c792c`, head `5c791c` at `+42d8`, vbtables `5c7ca0`
and `5c7c98`; 202 slots). Its fields after the MiniGame base: `+4280` the arm,
`+4284` the head, `+4288` the scoreboard, `+428c` three Blue (player) and
`+4298` three Red (knight) round marks, `+42a4` Scissor, `+42a8` Rock, `+42ac`
Paper, `+42b0` the whole knight (ArmHead), `+42b4` the player has chosen,
`+42b8` player wins, `+42bc` knight wins, `+42c0` the knight's choice, `+42c4`
the player's, `+42c8` rounds decided and `+42cc` three round results (1
player, 2 knight). Choices are 1 rock, 2 paper, 3 scissors. The port is
`native-mini-game-mr-knight.js` (game) and
`native-mini-game-mr-knight-children.js` (children).

- **Start (`+318` `58f160`):** every field cleared, state 0, then `+30c(0)`
  (`58ec40`): `MiniGame::Init`, then the arm, head, scoreboard, Rock, Paper,
  Scissor, ArmHead and three Blue/Red pairs, each built with the game and
  initialized with the Area library and `GetNewSessionID(4000)`; sound `0xf`.
- **Update (`+324` `58f0d0`):** states 0..7 to `+2d8..+2f4`, 9 to `+2fc`, 8
  nothing.
- **States:**
  - 0 goes to 1.
  - 1 poses the scoreboard, the arm's `introanim`, the head's `wakeUpanim` and
    the three buttons.
  - 2, once the arm is idle, loops `handLoopanim` and draws the knight's
    choice: `(rand>>2)%300` below 100 rock, below 200 paper, else scissors;
    the player's flag is cleared.
  - 3 needs exactly one pet in the Area, otherwise state 6. Until the player
    chooses it replays the hand loop; once chosen and the arm is idle, state
    4 and the reveal (`rockanim`, `paperanim` or `sissorsanim`).
  - 4, once the reveal has played: a tie goes to 5 with no mark. The knight
    wins (player, knight) = (rock, paper), (scissors, rock), (paper,
    scissors); otherwise the player wins. The round's result is stored, every
    decided round shows its Blue or Red mark (`Blue<n>still`/`Red<n>still`),
    and two wins go to 7 (sound `0x10`, player) or 6 (sound `0x28`, knight).
  - 5 plays sound `0x16` and the arm's `introanim`, then state 2.
  - 6 (knight wins) and 7 (player wins), once the arm is idle, hide the arm and
    head, play the whole knight's `winsanim` (6) or `loosesanim` (7) and go to
    9. Both add one to the first listed pet's games played
    (`PetzInfo+5bc58`); 7 also adds a Mr Knight win (`+5bc54`) and gives the
    MiniGame prize.
  - 9 waits for the head, the whole knight and (after a win) the prize smoke,
    then `+31c` (`5910d0`) shows the Area's sleeping knight (`+21c` `+2d8(1)`)
    and stops the controller, which deletes the game.
  - *Port addition (several pets):* state 3 (`58f310`) goes to state 6 only
    when the Area holds no pet; states 6 and 7 (`58f680`, `58f7f0`) count
    every listed pet.
- **Buttons:** Rock, Paper and Scissor Host RunClicks (`58c830`, `58cb80`,
  `58cef0`) run `AlpoSprite::RunClicks`, then, with nothing grabbed (`+21c`),
  held (`66a094`) or captured (`66a0a4`) and a fresh press (Shell `+2da` set,
  `+2db` clear) whose point (Shell `+2f8`) lies inside the button (half-open),
  call `58f0b0` with 1, 2 or 3: `+42b4 = 1`, `+42c4` = the choice.
- **Children** (all `0x3c74` bytes, head `+3c68`, game at `+3c60`, visible
  byte `+3c64`; `+2d8` SetVisible `58cb70`, Draw `58cc20` only while visible
  and holding a strip, Host update `58bd00` = `AlpoSprite::RunUpdate` then
  `+1f8`): Arm (`Knight_Arm.spr`, layer -50000), Head (`Knight_Head.spr`) and
  ArmHead (`Knight.spr`), whose PlayAnim first dirties the old rectangle;
  Blue and Red marks (`MrKnight_Blue.spr`, `MrKnight_Red.spr`, layer -20000,
  start hidden); Rock, Paper, Scissor (`Rock.spr`, `Paper.spr`,
  `Scissor.spr`) and the scoreboard (`MrKnight_Scoreboard.spr`), layer -30000.
  No child has a group until state 1.
- Sounds `+300` (`58efd0`): 0 `0xf`, 1 `0x16`, 2 `0xa`, 3 `0x10`, 4 `0x28`,
  5 `2`, all at volume 100.

Art: `Knight.spr`, `MrKnight_Blue.spr`, `MrKnight_Red.spr`,
`MrKnight_Scoreboard.spr`, `Paper.spr`, `Rock.spr` and `Scissor.spr` from
`Petz 5 Rez.dll` travel in the optional `mrKnight` packet (7 resources,
667,186 bytes, merged into the canonical Rez module); `Knight_Arm.spr` and
`Knight_Head.spr` come with the `fantasyCastle` packet and the prize smoke
with `miniGames`.

### The Haunted Box

`Toyz/Haunted Box.toy` (`Sprite_HBox_A1`) is built and the mansion's first
fill makes it. Static reading with Capstone over the real module (the Ghidra
labels are `0x1000` too high; the addresses here are the real ones).

**It is the Enchanted Box's class.** Its root (`696c`), Host (`6938`), member
(`6928`) and head (`6918`) tables match the Enchanted Box's in every inherited
slot, so the port adds them to the Enchanted Box's table sets
(`native-enchanted-box-construction.js`) and every Enchanted Box route reaches
it. These bodies are byte for byte the Enchanted Box's (string literals
compared too): `+74` (`100028d0`), `+1ac` (`10002690`), `+200` (`100022d0`),
`+274` (`10002860`, `ret 4`), `+2ec` (`10001860`, the open flag), `+1b0`
(`10001850`, `ret`) and the Music Box behaviour (filter `10002b70`, Execute
`10002fa0`, IsWilling `100030e0`, Respond `100031b0`, plan `10003a80` apart from
its jump table encoding, helpers `10003f80`.., state `100042c0`). These differ
only in a name or an offset: the destructor `100018a0` and its deleting
wrapper `10001870` (vector `+3cd0`, head `+3ce0`), `+2e4` `10001da0` (frame
group `hauntedboxclosedstill` for `RestA`), `+1fc` `10002870`
(`hauntedboxopenanim` for `OpenA`), `+19c` `10002630` (its own groups) and Host
RunClicks `100021f0` (without the Enchanted Box's 15-click count). Like the
Enchanted Box it sets adjective 2 = 78, so the Music Box goal it registers (goal
`6c70`, state `6c8c`, plan `6c9c`) never chooses it. It keeps
`AlpoSprite::SetHoldPoint` (`4a82b0`) at `+40` and `AlpoSprite::GetLove` at
`+268`; its table ends at `+2ec`.

**Construction.** `GetSprite` (`10004500`) allocates `0x3cec` bytes, selectors
1 to 4 return the XDownload `6ce0`; `GetFilmstrip` names `Sprite_HBox_A1`. The
constructor (`100016e0`) has the Enchanted Box's order: vbtables `6c64` (`-0x130`,
`0x3bb0`) and `6c5c` (`-4`, `0x8ac`), the head, ToySprite, a `PetzNew(0)` song
vector at `+3cd0` (count `+3cd4`, capacity `+3cd8`), the tables, flags
`+365c..+3660`/`+366a`, `+366c = 5`, the lid and button fields cleared, and
`+3ccc` pointed at the module's `10008994`, which nothing reads.

**Own bodies** (`web/petz/native-haunted-box.js`):

- `+2e0` (`100019e0`): `HBox_A1.spr` into `+3c24` and `HBox_A1_Away.spr` into
  `+3c60`, `XSoundInit` and the banner, then `FindFiles::Find("\Resource\Songz\",
  "TYhbox_tune.wav")` (the result is not read) and the tune's path appended to
  the song vector. The Enchanted Box builds its finder first and loads its
  sounds last.
- `+198` (`10002620`): `ToySprite::RunClicksGrabbed("GrabbedA")`, without the
  Enchanted Box's pickup sound.
- `+19c` (`10002630`): `ToySprite::RunClicksDropped` with the still
  (`hauntedboxopenedstill`/`hauntedboxclosedstill`) first and the drop animation
  last, then the draw point 5 pixels lower.
- `+2cc` (`10001d60`): the Enchanted Box's `MoveAwayFrameTo` without its
  `s_UserStop` claim and `XSoundStopMine`.
- `+1ec` (`10002950`): the Music Box's `PatchDownloadedScripts` with its stamps
  at `+3c70`, pet `+3cc4` and slot `+3cc8`.
- Host RunUpdate (`100022f0`): `AlpoSprite::RunUpdate`; a lid request waits until
  the current group has played out (the group name it copies is never
  compared) and toggles the lid: opening pushes `hauntedboxopenanim`, plays
  sound 0 and the tune (`songs[0]`, `XSoundFX(100,0,0)`, not looped); shutting
  pushes `hauntedboxcloseanim` and plays sound 1. Whenever the group has played
  out, a shut box claims `s_UserStop`, stops its sounds and pushes
  `hauntedboxclosedstill` again; an open box, behind `percentChance(3)` and with
  fewer than three ghosts alive, makes a `Sprite_Ghost` at the lid's centre
  (`+2d8(GetNewSessionID(4000), library)`, then Start) and plays one of the
  ghost sounds 5 to 8 (`rand2(0,3)`). Then `+1f8` and the button's dirty rectangle.

**Sprite_Ghost** (`web/petz/native-haunted-box-ghost.js`, routed with the mansion's
props as kind `hmghost`). An AlpoSprite of `0x3c94` bytes (head `+3c88`; tables
`65f8`/`65c4`/`65b4`/`65a4`, vbtables `68dc`/`68d4`) whose tables match the
mansion's Sprite_Bat apart from its own `+0` (`10001220`), `+188` (`0xd1`),
`+2d8` and Host `+8`. The constructor (`10001110`) clears the input flags and
the tail and adds one to the module's ghost count (`10008990`). Init (`+2d8`,
`10001260`) clones the library first, runs LoadInfo "Ghost" and InitAlpoSprite,
loads `\Art\Sprites\Toyz\Ghost.spr` (Reset, frame 0), tries `XSoundInit` and
the banner from `Ghost\` files the module does not carry, and adds it to Oberon
and the current Area. Start (`10001580`, called directly) picks `GhostAAnim`,
`GhostBAnim` or `GhostCAnim` (`rand2(0,2)`), stores x and y, sets flying and the
direction 1, pushes the group, sets layer 20000 and the strip's bounds moved
by `(x-2000, y-2000)`. Its update (`10001400`) restarts a played-out group and,
while y lies in `[-70, 850]`, lowers y by 4 or 5 and, behind a 20% chance,
moves x by up to 3 either way; out of that range it stops, the count falls by
one and it deletes itself. Its destructor does not touch the count (see
[quirks](bugs/original/haunted-box-counts-ghosts-that-never-finish.md)).

**Bundle.** The module rides with the Enchanted Box: `NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY`
gains a second row (17 resources, 3,677,710 bytes; `HBOX_A1` 1.6 MB, `GHOST`
0.6 MB, nine WAVs) and the module file joins the `files` table, about 7.5 MB in
all. `Songz\TYhbox_tune.wav` was already mounted with the other Songz files.

Evidence: `tests/petz/test_native_haunted_box.py` (module identity, the table
comparison with the Enchanted Box, the shared bodies, the bodies that differ
only in names or offsets, the constructor, `+2e0`, `+2e4`, RunUpdate's
constants and jump table, and the ghost class); `tests/petz/native-haunted-box.test.mjs`
(the table sets and layout, RunClicks, the opening and the shut branches of
RunUpdate, `+19c`, the ghost's count and its end of flight).
`tests/petz/check_browser_native_scene_travel.py --scene "Haunted Mansion"` requires
the box in the first fill, shut with its one song; `--open-box` presses its lid
with real input and waits for a ghost.

Observed in the port (worker runtime, real input): the first fill
left the box shut with its one song; a press on its lid opened it in RunUpdate,
and ghosts rose out of it and up the room (two at once 30 ticks after the
first, each moved to its point by its next update; Start's own rectangle lies
off screen at `x-2000, y-2000`). Ghosts are not toys and stay in the mansion
when the player leaves: Area exit asks them `+1b0` (`4098f0`, a bare `ret`),
routed in `native-area-activation.js`; the port's banner loader also accepts
the ghost's member table (`65b4`). Not yet observed: a pet with the box (only
the Music Box's goal is registered, and it never picks this box), the box
carried or dropped, the tune and ghost sounds heard, and a ghost finishing its
flight.

A pet walking to the box asks its speed, `+27c`. Both box modules' root tables
(Enchanted Box `65a8`, Haunted Box `696c`) import ordinal 4905 there, `420b50`
(`fld qword [ecx+3bd0]`), the same body every other Alpo answers. Pet locomotion
(`native-pet-state-locomotion.js`) did not accept the box tables for that slot,
so the travel check with the cat stopped once in the mansion (main runtime);
it reads `+3bd0` for them too. Evidence:
`tests/petz/test_native_pet_state_locomotion.py`
(`test_enchanted_and_haunted_box_inherited_speed`) and
`tests/petz/native-pet-state-locomotion.test.mjs`.

### Mr Bonez (the Haunted Mansion's Simon game)

`MG_MrBonez` is MiniGame type 3 (`0x42ec` bytes, constructor `58d820`,
deleting wrapper `58d990`, destructor `58d9c0`; tables root `5c75c0`, Host
`5c758c`, sound member `5c757c`, head `5c756c` at `+42e0`, vbtables `5c78f0`
and `5c78e8`; 202 slots). Its fields after the MiniGame base: `+4280` awake,
`+4281` ready, `+4282` sequence shown, `+4284` seconds a tile stays lit (2),
`+4288` round, `+428c` the shown sequence and `+4298` the entered colours
(DWORD vectors: data, count, capacity), `+42a4` six `Sprite_SimonTile`s,
`+42bc` `Sprite_MrBonez`, `+42c0` `Sprite_MusicNote`, `+42d4` the second the lit
tile goes out and `+42d8` the shown index. The port is
`native-mini-game-mr-bonez.js` (game) and
`native-mini-game-mr-bonez-children.js` (children).

- **Start (`+318` `58dd00`):** state 0, then `+30c(0)` (`58dae0`):
  `MiniGame::Init`, six tiles, the note, then Mr Bonez through his `+2d8`, each
  with `GetNewSessionID(4000)` and the Area library; sound `0x17`.
- **Update (`+324` `58e7b0`):** its own switch: states 0..7 to `+2d8..+2f4`,
  9 to `+2fc`, 8 nothing.
- **States:**
  - 0 waits for Mr Bonez's wake-up, then 1.
  - 1 draws round+1 colours, each redrawn while it equals the previous one.
    The original divides by 5 (`58ddf5`, `58de16`), so Yellow is never shown.
    The port draws `(rand>>2)%6`, one `rand` call per draw as before (see
    [the bug fix](bugs/original/mr-bonez-never-shows-the-yellow-tile.md)).
  - 2 lights each colour's tile until the local clock's second
    (`GetLocalTime`) reaches the lighting second + `+4284`, wrapping at 60.
  - 3 needs exactly one pet in the Area; otherwise Mr Bonez falls asleep and
    the game goes to 9 with nothing counted. It takes the tile whose rectangle
    holds the pet's `+34` centre, ignores a repeat of the last entered colour,
    plays the tile's note and appends the colour, and goes to 4 once as many
    colours are entered as were shown.
  - 4 waits for the note, then compares: 5 if the same, 7 if different.
  - 5 wins after round 3 (rounds of 1, 2, 3 and 4 colours), else the next round.
  - 6 plays `0x18`, Smile and FallAsleep, gives the MiniGame prize and adds one
    to the pet's Mr Bonez wins (`PetzInfo+5bc4c`) and games played (`+5bc50`).
  - 7 plays `0x28`, Frown and FallAsleep and adds one to games played.
  - 9 waits for Mr Bonez and (after a win) the prize smoke, then `+31c`
    (`5910d0`, folded with MG_PrarieDog's) shows the Area's sleeping Mr Bonez
    (`+21c` `+2d8(1)`) and stops the controller, which deletes the game.
  - *Port addition (several pets):* state 3 (`58e000`) sends Mr Bonez to sleep
    only when the room holds no pet. With several pets each listed pet's `+34`
    centre is tried in turn and the first one on a tile whose colour may be
    entered (not the last entered colour) enters it; at most one colour is
    entered per update, as before. States 6 and 7 (`58e4b0`, `58e600`) count
    every listed pet.
- **Tiles (`5898f0`):** Blue [356,400,454,442], Orange [590,645,766,745], Red
  [275,645,424,745], Purple [60,500,172,560], Green [563,400,680,442], Yellow
  [836,500,980,560]; `%sTilestill`, layer -50000, drawn only while lit
  (`5891e0`). Tile sounds: Blue `0x19` (HM_so), Orange `0x1d` (re), Red `0x1c`
  (mi), Purple `0x1e` (do), Green `0x1a` (fa), Yellow `0x1b` (la).
- **Music note (`4e9250`, Init `4e93a0`, PlayAnim `4e9490`, Draw `4e95c0`):**
  layer 20000; `MusNote<colour>Anim` at the tile's point (Blue (400,425), Green
  (615,425), Orange (675,700), Yellow (900,525), Red (350,700), Violet
  (115,525)).
- **Mr Bonez (`589340`, Init `589480`):** `MrBonesWakeUpanim` at Init, layer
  -40000; Frown `5895c0`, Smile `589620`; Host update `584b20` (`+1f8`, then
  `AlpoSprite::RunUpdate`).
- Sounds `+300` (`58dc40`): 0 `0x17`, 2 `0xa`, 3 `0x18`, 4 `0x28`, 5 `2`, 1
  nothing, all at volume 100.

Art: `MrBonez_Tiles.spr` and `MrBonez_Notes.spr` from `Petz 5 Rez.dll` travel
in the optional `mrBonez` packet (2 resources, 357,148 bytes, merged into the
canonical Rez module); `MrBonez.spr` comes with the `hauntedMansion` packet and
the prize smoke with `miniGames`.

### The obstacle course (AsianTemple's monkey)

`MG_ObstacleCourse` is MiniGame type 1 (`0x42ac` bytes, constructor `58fae0`,
deleting wrapper `58fbe0`, destructor `58fc10`; tables root `5c7d20`, Host
`5c7cec`, sound member `5c7cdc`, head `5c7ccc` at `+42a0`, vbtables `5c8050`
and `5c8048`). Its fields after the MiniGame base: `+4280` the selector,
`+4284` the monkey, `+4288` the running obstacle, `+428c` a second obstacle
slot (deleted, never filled), `+4290` (cleared, unread), `+4294` the wake sound
played, `+4295` awake, `+4296` the monkey's grin shown and `+4298` obstacles
passed. The port is `native-mini-game-obstacle-course.js` (game) and
`native-mini-game-obstacle-course-children.js` (children).

- **Start (`+318` `590290`):** the first pet in the Area gets one more game
  played (`PetzInfo+5bc48`) at once; state 0; `+30c(Area)` (`58fd10`) runs
  `MiniGame::Init`, then makes the selector (`Sprite_ObstacleCourseSelector`,
  which makes four `Sprite_SelectorButton`s) and the monkey (`Sprite_Monkey`,
  "WakeUpAnim"), each with `GetNewSessionID(4000)` and the Area's library. No
  sound yet.
- **Update (`+324`):** `MiniGame::Update` (`593c30`): states 0..7 to
  `+2d8..+2f4`, 10 to `+2f8`; 8 and 9 do nothing.
- **States:** 0 (`590390`) waits for the wake-up, plays sound 0 (`0x1f`) and
  goes to 1. 1 (`590430`) shows the selector every update and loses (sound 3,
  the monkey's "FrownAnim", state 7) unless the Area holds exactly one pet.
  2 is a bare return. 3 (`590570`) clears the grin flag and goes to 4. 4
  (`590590`) waits; after four passes the monkey grins ("GrinAnim") and, once
  idle, state 6. 5 (`590600`) grins after each pass, then state 3. 6
  (`590650`) wins once the monkey is idle: `+427c` set and, while the prize
  smoke is hidden, sound 4 (`0x20`), `MiniGame::GivePrize` and one more win
  (`PetzInfo+5bc44`) for the first pet; once the smoke is idle, `+31c`. 7
  (`590790`) waits for the monkey, then `+31c`. `+31c` (`590260`) shows the
  Area's sleeping monkey (`+21c +2d8(1)`) and stops the controller; unlike
  `5910d0` it leaves `+3c68` alone.
- **Choosing (`58fef0`, from a button):** deletes the running obstacle; in
  states 1, 3 and 4 makes the chosen one with (Area, game, index),
  initializes it with `GetNewSessionID(1000)` and the Area's library (the
  hoop through `+2e0`) and goes to state 3. **Passing (`590170`):** deletes
  the obstacle, marks its button (selector `+2e0`), counts the pass, sound 1
  (`0x21`), state 5. **Failing (`590200`):** unless already lost, frown,
  sound 3 (`0x28`), state 7. `590240` answers whether no obstacle runs.
- **Selector (`5851f0`, Init `585460`, `0x3ca4` bytes):** "OC_Selector_Bkgd.spr"
  at layer -30000, placed on its first update at (0,0) with frame 0's size
  (`5856d0`); four buttons (`584d50`/`584ed0`, `0x3c8c` bytes, layer -20000):
  0 Bridge (`OC_BridgeButton.spr`, "bridgestill"), 1 Poles
  (`OC_Poles_Button.spr`, "polesstill"), 2 Table (`OC_Table_Button.spr`,
  "stoptablestill"), 3 Hoop (`OC_Hoop_Button.spr`, "hoopstill"). `+2dc`
  (`5853e0`) shows or hides the selector; a finished button takes the
  opposite visibility, so it is hidden while the selector shows. Its Host
  `+0` (`585650`) loses the game for any frame with the button down in
  `[8,75)x[10,100)` (the background's corner).
- **Buttons (Host `+0` `585080`):** after AlpoSprite::RunClicks, a shown
  button takes the button-down byte (Shell `+2da`, no fresh-press test) with
  the cursor inside it. Until the first accepted press of the session
  (`66b938`) a press waits for the local clock to pass the button's Init
  second. At most one press per local-clock second is taken (the selector's
  `+3c80` time); a taken press chooses the button's obstacle only when none
  runs.
- **Bridge (`582d30`, Init `582f10`, Host `+8` `583230`, `0x3cc4`):**
  "Bridgestill" centred on x 512 and 500 lower, a ledge from its rectangle
  (`Ledge(rect,1,1)`, `SetBounds`, `Area::AddLedge`), the first pet found at
  its Init, and four quarter rectangles 200 high above the deck (width
  `(w + w%4)/4`). Each update needs exactly that one pet; otherwise it fails.
  While the pet's ledge (`+367c`) is the bridge's, each quarter holding the
  pet's `+34` point is marked; when the pet is off the ledge with all four
  marked, it passes.
- **Pause Table (`585e00`, Init `585fe0`, Host `+8` `586290`, `0x3ca4`):**
  "PauseTablestill" moved by (350, 450), a ledge, the first pet. Exactly one
  pet, else it fails. When the pet gets on the ledge the local time is kept;
  when it gets off, the minutes and seconds since then (the hour ignored)
  pass it at 15 or more; getting off sooner only starts again.
- **Hoop (`5858a0`, Init `+2e0` `585a60`, `+2d8` `585bb0`, `+2dc` `585b90`,
  Host `+8` `585b60`, `0x3c7c`):** no art of its own: it downloads
  `\Resource\Toyz\Gold Hoop.toy` (`DLLNew(2)`, cast to ToySprite), runs its
  `+2d8(1,0)`, puts it at (512,600), clears its `+365d` and moves it into the
  Area (`Host::MoveAlpoInside`). Exactly one pet, else it fails; the pet's
  action `0x20e` (PlanJumpThroughHoop's jump) sets `66b978`, and any later
  action passes.
- **Slalom (`5868b0`, Init `586aa0`, Host `+8` `586e90`, `0x3ccc`; draws
  nothing, `4cfdc0`):** three `Sprite_Slalom_Pole`s (`5865e0`/`586740`,
  "Polestill" moved by (250·(i+1), 400)), the first pet, and four gates 50
  high above the first pole's bottom (`586da0`): left of pole 0, between the
  poles, right of pole 2. Exactly that pet, else it fails. The first gate
  holding the pet's `+34` point is marked; an outer gate marked together with
  an inner one clears every gate; both inner gates without an outer one pass.
- *Port addition (several pets):* the start (`590290`) counts every pet in the
  Area a game played and the win (`590650`) every pet a win; state 1 (`590430`)
  loses only when the Area holds no pet. The bridge, table and slalom still
  keep the first pet listed at their Init, but with more pets, or another pet
  alone, each listed pet runs the obstacle on its own marks and any one
  finishing it passes: the Init pet keeps its marks in the obstacle's own
  fields (the bridge quarters `+3c70`, the table's `+3c94` and times
  `+3c74`/`+3c84`, the slalom gates `+3c7c`), the other pets' marks are kept by
  the port beside the obstacle. An outer slalom gate clears only that pet's
  gates. The hoop passes after any listed pet's action `0x20e` followed by an
  update in which no listed pet has it. Only an empty Area makes an obstacle
  fail.
- **Monkey (`5848a0`, Init `5849e0`, `0x3c6c`):** `Monkey.spr`, layer -40000;
  Draw `584b40` re-takes the current frame's bounds; Host `+8` `584b20` (`+1f8`,
  then AlpoSprite::RunUpdate); Frown `584b90`, Grin `584bf0`.
- **Physics:** the bridge, table, hoop and slalom keep AlpoSprite's physical
  flag (`+3669` = 1), so AlpoSprite::RunUpdate runs their physics like a
  toy's; the port answers the inherited AlpoSprite virtuals that physics asks
  of them.
- Sounds `+300` (`58fe10`): 0 `0x1f`, 1 `0x21`, 2 `0xa`, 3 `0x28`, 4 `0x20`,
  5 `2`, all at volume 100.
- **Unbuilt jumps:** choices 4 (`Sprite_Jump` `583980` with three
  `Sprite_TripleJump_Hurdle`s) and 5 (`Sprite_LongJump` `584470` with its start
  and end) are made by `58fef0` but no button offers them. The port fails
  explicitly if they are ever chosen.

Art: `Monkey.spr`, `Obstacle_Course.spr`, `OC_Selector_Bkgd.spr` and the four
`OC_*Button.spr` from `Petz 5 Rez.dll` travel in the optional
`obstacleCourse` packet (7 resources, 5,554,824 bytes, `Monkey.spr` alone
5,412,881, merged into the canonical Rez module); the prize smoke comes with
`miniGames` and the Gold Hoop with the starter toys.

The port corrects two leaks of the original
([bug fix](bugs/original/obstacle-course-leaks-ledges-and-gold-hoop.md)).
A held Gold Hoop retains its existing scene owner when the course ends:
Area for cursor holding, pet Host for carrying. Only the course's borrowed
pointer is cleared; an unheld toy is still removed and deleted. This avoids
the original `5859c0` / `4c21c0` parentless toy left alive after Close.

A bounded guided check on the worker runtime observes the exact Hoop target,
action `0x20e`, native latch/pass and final `5 → 3 → 4 → 6` transition. Wins 1 /
played 1 survive Save and fresh reload; both native Close snapshots are zero.
A check on the main runtime separately proves that a held
quit preserves the exact Area parent and that Close frees that toy. These runs
use public input, without forcing native actions,
RNG or traits; they do not establish an unassisted full-course win or one on the main runtime.
See [validation details](../testing/mini-games-and-hosts.md#the-obstacle-course).

## Mini-game prizes

Every mini-game (Obstacle Course, Mr Bonez, Scarab Crunch, Prairie Dog and
Mr Knight) gives its prize through the shared MiniGame::GivePrize `593b70`.

- **Table.** The common MiniGame::Init (`593850`) copies one borrowed
  prize-name table into the game's own vector (`+426c` pointer, `+4270` count,
  `+4274` capacity, which doubles as it grows). Shell `+278` picks the table:
  1 (Dogz only) `0x657d30`, 0 (Catz only) `0x657e08`, anything else (Petz,
  both species) `0x657ee4`. The copy stops at the first name of length one or
  less; each table ends with the shared empty string `0x658824`. The original
  tables hold 53, 54 and 57 names. The Dogz table has the dog-only prizes (Blue
  Dog Food Bowl, Bone Treat Box, Rubber Duo Ball, Wool Chew Doll, Yellow Flying
  Disc); the Catz table has the cat-only ones (Burlap Scratching Post, Catnip
  Plant, Catz Plush, Red Cat Food Bowl, Surprise, Yellow Cat Dancer). The Petz
  table has every name from both, except Beef Treat Box and Blue Dog Food Bowl.
- **Pick.** GivePrize reads the count, then one raw CRT `rand()` (0..32767),
  and takes row `(rand >> 2) % count`.
- **Delivery.** It plays mini-game sound 42 (`+2a4`), then calls the game
  Area's `+20`, Host::InitFillToyz `4c0a80`, with the name, selector 0 and the
  point (500,550). That loads `\Resource\Toyz\<name>.toy` through
  DownloadInfo::Load, initializes the toy (`+2d8`), places it (`+38`) and
  admits it to the Area: the prize appears in the game's room, not in the
  Case. The puff smoke is then moved to (500,550) and shown. The original
  Dogz/Petz lists' "Yellow Flying Disc" typo is corrected to "Yellow Flying Disk"
  only at delivery. Borrowed table bytes and the random draw are unchanged.
  Other names with no file retain the original no-toy behavior.
- **Port addition: legacy prizes.** The eleven standalone legacy toys
  ([Earlier-game toys](toy-families.md#earlier-game-toys)) are extra rows at the end of
  all three tables, before the terminator. Design choices: all
  three tables get all eleven whatever the toy's species, each at the same
  odds as an original prize, and the Easter Egg is left out because it is part
  of the Easter Basket. The original rows and their shared string owners are
  unchanged (`web/petz/native-mini-game-prize-data.js`); the addition is the
  separate `NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES` list in
  `web/petz/native-mini-game-initialization.js`. The tables grow to 64, 65 and 68
  names. Each row keeps the original equal share, so an original prize goes
  from 1/53 to 1/64 (Dogz), 1/54 to 1/65 (Catz) and 1/57 to 1/68 (Petz). A
  legacy toy is won 11/64, 11/65 or 11/68 of the time (about 16 to 17
  percent). The original `% count` bias remains: in the Petz table the first
  32 rows have 121 chances in 8192 and the rest, including all legacy rows,
  120. See [Legacy mini-game prizes](../testing/earlier-game-toys.md#legacy-mini-game-prizes).
- **Cost.** Eleven name strings and 44 more table bytes per table are static
  storage registered at startup; the game's vector grows to capacity 128 (one
  more reallocation) for the Catz and Petz tables when a mini-game starts.
  Neither changes the startup or cat-pair gates.

## Mini-games with several pets

*Port addition, not in the original.*
The original plays every mini-game with exactly one pet in the Area:
`CheckForMiniGameStart` (`4adb70`) refuses to start otherwise, and each game
ends when the Area no longer holds exactly one pet. Each game also counts only
the first listed pet. "Pet in the room" here means the pets the scene query
returns (`41b990` with `PetzMatch` `5a76e0`), which includes a visiting host,
exactly as the original counts them. The port:

- starts each game with one or more pets (only the no-pet notice `0x20a9`
  remains);
- counts every listed pet at each place the original counts its one pet (the
  PetzInfo `+5bc44..+5bc68` pairs: obstacle course `+5bc44/+5bc48`, Mr Bonez
  `+5bc4c/+5bc50`, Mr Knight `+5bc54/+5bc58`, Prairie Dog `+5bc5c/+5bc60`,
  Scarab Crunch `+5bc64/+5bc68`). The original counts at the end of the game
  (the obstacle course's games played at its start), so a pet counts if it is
  in the room at that moment;
- lets any pet do what the one pet does: catch a scarab, stand on a Mr Bonez
  tile, pass an obstacle, place a Prairie Dog move (the picked-up pet);
- ends a game for a pet count only when no pet is left, exactly as the
  original does then.

The per-game changes are noted with each game:
[Scarab Crunch](#scarab-crunch-arabias-vases),
[Mr Knight](#mr-knight-the-fantasy-castles-rock-paper-scissors-game),
[Mr Bonez](#mr-bonez-the-haunted-mansions-simon-game) and
[the obstacle course](#the-obstacle-course-asiantemples-monkey). Prairie Dog
(the Wild West): the turn input (`591610`) ends the game (state 8) only when
the Area holds no pet. With several pets the player's pet is the one the
cursor picks up: it is kept from the pickup until it is dropped and placed
(the first listed pet when none is held), and its `+34` point chooses the
mound. The finishes (`591920`, `591b70`, `591dc0`) count every listed pet.

With exactly one pet every game is unchanged: twelve one-pet sessions (Scarab
Crunch cursor and pet wins and a loss, Mr Bonez win and loss, Mr Knight win
and loss, the obstacle course win and a quit, three Prairie Dog games) give the
same update-by-update states, raw CRT draws, game record bytes, allocation
counts, sounds, prizes and results as before the addition
(`tests/petz/native-mini-game-multi-pet.test.mjs`; see
[testing](../testing/mini-games-and-hosts.md#mini-games-with-several-pets)).

## Bugs

- [A Yellow Flying Disk gift can be lost to a misspelled filename](bugs/original/yellow-flying-disk-lost-to-a-misspelled-name.md) (original game): Prize and hourly lists name a "Yellow Flying Disc", so that toy is never made.
- [The obstacle course leaks its ledges and its Gold Hoop](bugs/original/obstacle-course-leaks-ledges-and-gold-hoop.md) (original game): The obstacle course removes its ledges and Gold Hoop without deleting them.
- [Mr Bonez never shows the Yellow tile](bugs/original/mr-bonez-never-shows-the-yellow-tile.md) (original game): Mr Bonez draws colours 0 to 4 only, so the Yellow tile never lights.
- [A press on the Case starts the mini-game behind it](bugs/original/press-on-the-case-starts-the-mini-game.md) (original game): A press on the Case starts the mini-game whose rectangle lies behind it.
- [The Haunted Box counts ghosts that never finish](bugs/original/haunted-box-counts-ghosts-that-never-finish.md) (original game): Ghosts deleted with their scene stay counted, so the boxes stop sending ghosts.
- [Catch smokes outlive their scarab](bugs/original/catch-smokes-outlive-their-scarab.md) (original game): The last catch smokes stay in Arabia after Scarab Crunch ends.
- [A late press changes your Mr Knight choice](bugs/original/late-press-changes-the-mr-knight-choice.md) (original game): A press during the knight's reveal replaces the player's choice.
