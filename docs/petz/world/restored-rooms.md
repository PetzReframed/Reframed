# Restored rooms: the earlier game's rooms against Petz 5's

[Documentation](../../README.md) | [World](README.md)

What is established about running the rooms of the earlier game (Petz 4) on the port's Petz 5 room code: each
routine of a room module paired with its Petz 5 namesake and classified from the bytes, the room's data and its prop
art, and the profile a room would need. It also answers how Petz 5 treats a room without a night picture and what the
port's module platform would need for a second set of modules.

Nothing here changes the game. The Family Room, the Kitchen and the Back Yard are done completely; the Beach is not
compared yet.

## How a routine is compared

`tests/petz/restored_room_source.py` lists a routine of each module with Capstone and replaces every module address by
what it names: an import by the exported name of its ordinal, a string by its text, a table by its class and member
offset, another routine of the module by its pairing name, a branch inside the routine by the rank of its target. The
earlier listing is then translated by layout rules that the test proves from both executables
([the layout table](../../data/rooms/restored-room-layout.tsv)). A routine is **identical** when the two listings are
then equal. Otherwise both are reduced to a skeleton (the calls in their order, the immediates and the field
displacements, each counted), and the exact differences of the two skeletons are the **change** the test pins.

The room's own classes get rules of their own, derived from their constructors and checked by every body that uses
the fields. A field that only the earlier class has gets no rule and is compared as it is. A listing names only the
first entry of a table a routine reads by index, so such tables are compared entry by entry.

The layout of the engine classes moved between the two games:

- **Area.** Petz 5 added 8 or 12 bytes below the earlier `+684`, and 0x458 bytes before the XSound sub-object (among
  them the day, night and dusk pictures, their names and the day and night phase that `LoadBackground` uses). The
  XSound and BannerAble sub-objects move by 0x464, the SurfaceMap and the room's own fields by 0x360. The Area table
  is ordered differently: the earlier `+4c` (SetAdjRegion), `+9c` (GetHasMice), `+c4` (RealInitArea), `+110`
  (InitTempAlpo) and `+114` (KillTempAlpo) are Petz 5's `+f4`, `+e8`, `+30`, `+8c` and `+90`, and every slot above
  `+2c` moves; the tests pair the slots by the names the modules import. Petz 5 adds `CheckForMiniGameStart`.
- **AlpoSprite.** One table slot fewer: the earlier `+194` (GetWordConceptIndex) is gone, so every slot from `+198`
  moves by 4. LoadInfo, depth and filmstrip fields move by 4 or 8, and AlpoSprite ends at `+3c68` (earlier) or `+3c60`.
- **The filmstrip.** The earlier `Filmstrip` is Petz 5's `Petz5Filmstrip`: bigger (0x12c or 0x150 bytes), with
  bounds taken by group name, `LoadFilmstrip` answering a bool and `DrawFilmstripImage` without its last argument.
- **The shell globals and the empty sprite.** The earlier modules read the exported variables `g_ShlGlobals` and
  `s_EmptySprite`, Petz 5's call `Get_ShlGlobals()` and `Get_EmptySprite()`; the tick moved from `+360` to `+368`.
- **PetSprite.** Its table and some fields moved; the goal code is translated slot by slot by the export names of
  both executables' PetSprite tables.

## The Family Room

The earlier module has four classes of its own (Area_FamilyRoom, Sprite_Fire, Sprite_WinF and GoalWatchFire) and local
copies of the Sprite_Lair, Ledge, XDownload, XTSmartPtr and Filmstrip tables. Every routine was found from the tables,
the exports, the calls, the static initializers and a scan of the code between them, and paired: 77 are identical,
19 changed, 1 is only in the earlier module and 26 only in Petz 5's
([routine table](../../data/rooms/restored-room-routines.tsv)). The compiler's unwind funclets are not compared one
by one; each listing compares their count.

What changed:

- **Interface only** (the port's routine stays valid): the Fire's initializer, update, clicks, drawing and knob
  rectangle; the WatchFire goal's filter; the room's construction (inline in the earlier GetSprite) and destruction.
- **Behaviour.** The earlier room defines no wall outlet (Petz 5's region 13, which the Night Lights use) and builds
  no Snow, Rain or DayToCloudy film, and its table keeps `Area::RunUpdate`, so no weather and no day and night. The
  window draws only while it is open, at depth -50000 (Petz 5: -30000), with only an OpenA picture; the bird-song check
  runs every 14 ticks (Petz 5: 20).
- **Data.** The WatchFire goal is registered as 0x4e94 (Petz 5: 0x4e92) and stores 0x36 and 0x23 in its token
  (Petz 5: 0x35 and 0x22). The module version is 0x44000007 (Petz 5: 0x44000004).

The same in both: the first fill, the two ledges, the two Lairs, the ten wall rectangles of region 3, mice, indoors,
the world boundary, no host, the surface map, every sound list and sound, the icon and the LoadInfo
([room data](../../data/rooms/restored-room-data.tsv)). The banner events have the same fields with the sentence
written out instead of a string number; the About text is text instead of string numbers. The backdrop is one
1024 x 768 picture of 8 bits; Petz 5 has 24-bit day, night and rain pictures.

The prop art is FLH and FLM in the earlier module and SPR in Petz 5's. Fire, Lairs and Seat have the same groups and
frame counts; the window has only OpenA (Petz 5 adds ClosedA). The pictures were redrawn, so first-frame bounds differ
by a few pixels, and the window's a lot ([prop table](../../data/rooms/restored-room-props.tsv)). No code of either
module names the Seat film.

### The profile the Family Room needs

- **Reuse as it is:** RealFillOnce, GetHasMice, the ledge and Lair part of RealInitArea, the ten region 3 rectangles,
  Sprite_Fire (with the earlier art), GoalWatchFire's filter, clone and destructor, the Lairs, the surface map and the
  sounds.
- **A variant:** SetAdjRegion without region 13; InitTempAlpo and KillTempAlpo with the Fire and the Window only; the
  window with depth -50000, OpenA only and drawn only while open; the bird-song check every 14 ticks; banner and About
  texts read as text.
- **Off:** the room's own RunUpdate (weather, day and night), Sprite_FR_Weather, Sprite_DayToCloudy_FR, the night and
  rain pictures and the outlet.
- **The WatchFire goal's numbers.** The plans are the same: the earlier plan table still has `goToOpenArea` at 33,
  which Petz 5 dropped, so the earlier 0x23 and 0x36 are `goToSprite` and `metascript`, Petz 5's 0x22 and 0x35 (each
  plan's constructor reads its name from that table). The goal should be registered with Petz 5's class code 0x4e92:
  `SBehaviorRegistry::RegisterGoal` (`50be90`) knows a goal by its library and class code, and a pet's learned
  associations are keyed by that code ([association keys](../pets/learning-and-preferences.md#association-keys-strength-and-saturation)),
  so 0x4e94 would give a learned Petz 5 WatchFire a new key. No blocker was found.

## The Kitchen

The earlier module has three classes of its own (Area_Kitchen, Sprite_WinK for the windows and Sprite_Sink) and
local copies of the Sprite_Lair, Sprite_Cabn, Ledge, XDownload and Filmstrip tables, like Petz 5's
([the Petz 5 Kitchen](kitchen.md#the-kitchen)). Every routine was paired: 48 are identical, 18 changed, 3 are only in
the earlier module and 3 only in Petz 5's ([routine table](../../data/rooms/restored-room-routines.tsv)).

The room's own fields move in two blocks: the five cabinets, the sink and the two windows (`+90c..+928`) by 0x360,
the refrigerator hum (`+92c..+948`) and the virtual base by 0x368, because Petz 5 puts its two tap handles at `+c8c`
and `+c90`. The window class keeps its virtual base at `+3c70`: Petz 5 fills its padding with a fourth initializer
argument (`+3c62`), two handle films (`+3c64`, `+3c68`) and a handle flag (`+3c6c`). The sink's fields from `+3c88`
move down by 0x28; its first 0x20 bytes, the two knob rectangles, are only in the earlier class
([the layout table](../../data/rooms/restored-room-layout.tsv)).

What changed:

- **The taps.** The earlier sink has two knobs of its own. It computes their click rectangles (FixRects), turns a tap
  on or off when its knob is clicked (its own RunClicks) and draws a knob while its tap pours, one frame further on
  while the window it was given is open. Petz 5 made the knobs two sprites of the window class, HandleA and HandleB
  (marked by its new virtual `+2e0`). Its sink is given the handles instead of the windows and follows them in
  RunUpdate, and its windows ignore a click inside a handle's ClosedA picture.
- **The windows.** The earlier window is drawn only while open and has only an OpenA picture. While it is open its
  bird-song check runs every 14 ticks, the same draws as the Family Room's window; opening it or entering the room
  starts the singing with 25%. Petz 5 runs the check every 20 ticks and only with the initializer's fourth argument,
  which its Kitchen passes as 0 for every window and handle, so Petz 5's Kitchen windows never sing.
- **The refrigerator hum** (RunUpdate): checked every 14 ticks (Petz 5: 20), kept on for at least 140 ticks (200),
  started again after 350 or 2520 ticks (500 or 3600), its loop 35 ticks after the start sound (50). The draws (95%
  to keep humming, 25% or 2% to start, depending on the state of cabinet A, the refrigerator) and the sounds are the
  same. Petz 5 also sets Shell `+1` before `Area::RunUpdate`.
- **The first fill.** The same four bowls in the same modes. The earlier room puts them at fixed points; Petz 5 at
  random points of the floor band.
- **Room data.** Three ledges against four, at other places; the earlier room appends eight rectangles to region 3
  and defines no region 4 and no region 13 (the outlet the Night Lights use); the first drip of the sink comes after
  140 + r%70 ticks (Petz 5: 200 + r%100). Petz 5's constructor sets `+694`, the night picture. The module version is
  0x44000007 (Petz 5: 0x44000004).
- **Interface only:** the window class's constructor (Petz 5 clears its added fields), Petz5Filmstrip, `.spr` names
  and the shell accessors.

The same in both: the five cabinets (ids 5000 to 5004, names, columns, rows and sound lists, cabinet A's drop sound),
the three Lairs without art and the start of the hum in RealInitArea, cockroaches (the room's own answer, true), no
mice, indoors, the world boundary, no host, the surface map, every sound list and sound (39 WAV), the icon and the
LoadInfo ([room data](../../data/rooms/restored-room-data.tsv)). The banner event has the same fields with the
sentence written out; the About text is text instead of string numbers 740 to 743. The backdrop is one 1024 x 768
picture of 8 bits; Petz 5 has 24-bit day and night pictures.

The prop art is FLH and FLM in the earlier module and SPR in Petz 5's. The cabinets have the same four groups of one
frame. The sink's KnobA and KnobB (two frames each) are only in the earlier film, and its DripA has 15 frames
(Petz 5: 16). The windows have only OpenA (Petz 5 adds ClosedA), and the two handle films are only in Petz 5. Every
picture was redrawn ([prop table](../../data/rooms/restored-room-props.tsv)).

### The profile the Kitchen needs

- **Reuse as it is:** GetHasCockroaches, the cabinets (the EXE Sprite_Cabn with the earlier art), the Lair and hum
  part of RealInitArea, the sink's pouring and dripping, the windows' saved open state, the surface map and the
  sounds.
- **A variant:** RealFillOnce with the four fixed points; SetAdjRegion with the eight region 3 rectangles only;
  RealInitArea with the three earlier ledges; InitTempAlpo and KillTempAlpo without the handles, the sink given the
  two windows; the window drawn only while open with OpenA only and its bird song, started with 25%; the sink with
  its own knobs (their rectangles, clicks and drawing); the earlier tick counts or Petz 5's (see
  [tick counts](#tick-counts)); Area_Kitchen without `+694`.
- **Off:** the two handles and the handle films every window loads, the windows' click test against the handles,
  the night picture and Shell `+1`.
- No blocker was found. The port's Kitchen props (`web/petz/native-kitchen-props.js`) carry Petz 5's handle taps, so
  the earlier knobs are new work for stage 4, not a change of an existing body.

## The Back Yard

The earlier module has two classes of its own (Area_BackYard and GoalDistantDogBarking) and local copies of the
XTSmartPtr, Sprite_Util, Sprite_Lair, Sprite_Prop, Ledge and XDownload tables. Petz 5's adds the leaf class
Sprite_BackyardProp with a Petz5Filmstrip table, the room's constructor and destructor and its host
([the Petz 5 Back Yard](back-yard-and-asian-temple.md#the-back-yard)). Every routine was paired: 62 are identical, 14
changed, 5 are only in the earlier module and 19 only in Petz 5's
([routine table](../../data/rooms/restored-room-routines.tsv)).

The room's own fields `+90c..+957` move by 0x360. Petz 5 puts its host's smart pointer and state at `+cb8..+cd3`,
so the earlier four script stamps (`+958..+967`) are the first four of Petz 5's eight at `+cd4`, and the virtual base
moves from `+968` to `+cf4`. Sprite_Prop keeps its virtual base `+3ca8`, and its InitProp takes one more argument in
Petz 5 ([the layout table](../../data/rooms/restored-room-layout.tsv)).

What changed:

- **The host.** The earlier room has none: its table ends at `+130` and it inherits DownloadArea's RealExitArea and
  SetHostCharacterInfo. Petz 5's pig and bunny host (MakeHostCharacter, KillHostCharacter, SetHostCharacterInfo,
  RealExitArea and RunUpdate's host gate) is Petz 5's alone.
- **The leaves.** The earlier blinds and three leaves are all the EXE class Sprite_Prop, which RunUpdate starts
  (`Sprite_Prop::Start`); Petz 5 kept Sprite_Prop for the blinds only and made the leaves its own Sprite_BackyardProp,
  which plays a day or night group. A routine that plays every leaf 4 to 6 times is referenced by nothing in both.
- **RunUpdate.** The same ambient sounds, distant barks with the DistantDog event, wind, blinds and flower check;
  the flower check builds its match with the module's own vector code where Petz 5 calls `AdjMatch::Append`. Petz 5
  also clears Shell `+1`.
- **Room data.** The second ledge is at another place; the regions differ (22 rectangles in regions 0, 2, 3, 4, 5, 8
  and 9 against Petz 5's 14 in regions 0, 2, 3, 4 and 8; region 2, where seeds root, keeps the earlier seven
  rectangles and gains one); the earlier first fill puts the Watering Can and the Stick at fixed points, Petz 5's at
  random points of the floor band; the script gate keeps four stamps (Petz 5: eight). Petz 5's constructor sets `+694`, `+6a9`, `+9bc` and `+9bd` (the night and dusk
  pictures and the weather). The module version is 0x44000007.
- **The distant dog's goal.** Registered as 0x4e93 (Petz 5: 0x4e91); its Execute stores the plan 0x36 (Petz 5: 0x35),
  metascript in both numberings, as the Family Room's WatchFire does. Its filter, clone and the rest are the same after
  the layout translation. As settled for the Family Room, the restored room should register Petz 5's 0x4e91.

The same in both: the first ledge, the two Lairs, the ambient sound groups, the DistantDog stimulus, outdoors, mice,
the raised world boundary, the surface map, the sound list and its 36 sounds, the icon and the LoadInfo
([room data](../../data/rooms/restored-room-data.tsv)). The two banner events have the same fields with the sentences
written out; the About text is text instead of string numbers 709 to 712. The backdrop is one 1024 x 768 picture of 8
bits; Petz 5 has 24-bit day, night and rain pictures.

The prop art is FLH and FLM in the earlier module and SPR in Petz 5's. The blinds have the same two groups of eight
frames; the earlier leaves have PropA and PropB of 30 frames, Petz 5's PropAd and PropAn of 15. Petz 5's module also
carries a DAYTOCLOUDY film that none of its code names ([prop table](../../data/rooms/restored-room-props.tsv)).

### The profile the Back Yard needs

- **Reuse as it is:** GetIsIndoor, GetHasMice, GetWorldBoundary, the Lair, ambient and DistantDog part of
  RealInitArea, the goal's filter, clone and destructor, the blinds (Sprite_Prop), the surface map and the sounds.
- **A variant:** RealFillOnce with the two fixed points; SetAdjRegion with the earlier 22 rectangles; the earlier
  second ledge; InitTempAlpo, KillTempAlpo and RunUpdate with three Sprite_Prop leaves (the earlier films, PropA and
  PropB) instead of Sprite_BackyardProp; PatchDownloadedScripts and RealInitArea with four stamps; the earlier timer
  counts or Petz 5's (see [tick counts](#tick-counts)); banner and About texts read as text.
- **Off:** the host and its gate, Sprite_BackyardProp, the night, dusk and rain pictures, the weather flags and the
  Shell `+1` write.
- **The goal's numbers:** register 0x4e91, keep Petz 5's plan numbers. No blocker was found.

## Tick counts

Every count of ticks that differs between the two games is in the same proportion: the earlier count is seven tenths
of Petz 5's. The Family Room's bird song every 14 ticks against 20; the Kitchen's hum checked every 14 ticks against
20, kept on for 140 against 200, started again after 350 or 2520 against 500 or 3600, its loop 35 against 50 ticks
on, the sink's drip 140 + r%70 against 200 + r%100; the Back Yard's update every 14 against 20 ticks, its loops 112
and 154 against 160 and 220, the first flower check 1680 against 2400, the blinds' 140 and 420 against 200 and 600.
That fits an earlier shell tick of 14 a second against Petz 5's 20, in which case the earlier rooms keep their
real-time behaviour with Petz 5's counts. Some counts are the same in both, though: the Family Room's fire keeps its
timers. The earlier game's tick rate is not established here (it belongs to what the rooms need from the earlier
executable), so which counts a restored room uses is a decision still open.

## A room without a night picture

Read from Petz 5's code, the gates pinned from the bytes by the Family Room test:

- `DownloadArea::LoadBackground` (`4b0390`) loads the night picture only when the room sets `+694` and the dusk
  picture only when it sets `+6a9`; the day picture is always loaded and given to the stage.
- `Area::RealGoToArea` (`4aefd0`) makes the day and night controller only with `+694`; otherwise it sets the day phase.
  `Area::RunUpdate` (`4addf0`) runs the day and night step only with `+694` and a controller.
- The picture selector (`4ada10`) keeps the current picture when the night or dusk picture of a phase is missing.

So a room whose constructor sets neither flag stays in the day with its one picture. The bitmap decoder of
`Petz5Filmstrip::LoadBMP` (`439c30`) reads 8-bit bitmaps with their palette as well as 16, 24 and 32 bits (read in the
decompilation, not pinned). The port converts every picture when it is imported, so an 8-bit backdrop would arrive
as any other converted picture; how it then draws is not established here.

## What the module platform would need

The port's area module platform (`web/petz/native-area-module-platform.js`) admits exactly sixteen modules, by
container name and SHA-256, chooses each room's initialization by its row, and answers every room's GetDLLVersion with
0x44000004. Each room's tables are recognised by the Petz 5 module hash and the Petz 5 table addresses
(`native-family-room-construction.js`, `native-alpo-sprite-tables.js`). A second set of modules would need container
names of its own (the earlier rooms share Petz 5's file names), its own rows with their hashes and table addresses,
initialization by the restored profile, each module's own version (0x44000007 for each earlier room compared so
far), and its tables registered with every dispatcher that tests a table, as for any new room class
([rooms in general](rooms.md#what-every-room-answers)). Nothing of this is changed.

## Verification limits

- The comparison reads bytes only; no routine was run in either game. The source tests need `PETZ_GAME_DIR` and
  `PETZ4_GAME_DIR` and skip without them.
- A skeleton does not compare branch conditions or register use. A routine classified as changed by interface is the
  same steps by its calls, immediates and fields, and by reading; that is not a proof of equal control flow.
- The layout rules are proven value by value where an exported body of both executables uses the value; the room's
  own fields, vbases and object sizes come from the modules' own tables, vbtables and constructors.
- A switch table's entries are not compared: a listing names it by its entry count. The Kitchen's and the Back
  Yard's GetSprite tables were read: both send selector 0 to the room and 1 to 4 to the XDownload.
- The region rectangles of the room data were read from the listings; the tests pin their values as the immediates
  of SetAdjRegion, not as rectangles.
- The texts behind string numbers 131, 132, 145 to 147, 154, 709 to 712 and 733 to 743 are not compared.
- What the Ledge flags, Shell `+1` and the cabinet Host state 2 mean is not established here.
- Nothing was observed in a running earlier game.

Evidence: `tests/petz/test_native_restored_family_room_source.py`, `tests/petz/test_native_restored_kitchen_source.py`
and `tests/petz/test_native_restored_back_yard_source.py`.
