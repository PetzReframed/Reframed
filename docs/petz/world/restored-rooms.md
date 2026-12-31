# Restored rooms: the earlier game's rooms against Petz 5's

[Documentation](../../README.md) | [World](README.md)

Petz 4 has ten play scenes that also appear in Petz 5, plus the Clothes Closet, the Toy Closet and five travel scenes. Each travel scene plays on the way to its destination. For example, choosing Arabia in the Toy Case brings up the caravan before the pets arrive in the room.

New games start with the **Petz 4** room set. In **Options → General Options → Gameplay**, choose **Petz 4** or **Petz 5** under **Room set**. Close General Options to use the selected rooms during play. Your pets stay out. If the other set has a version of your current room, you stay in that room. Otherwise you arrive in the Family Room. The game remembers your choice for the next visit.

The Petz 4 Go To menu includes both closets. Each closet displays five shelves with up to seven items per shelf. Search the Toy Closet by toy name or filter the Clothes Closet by name and clothing category. Both closets have a working outlet for the Cat and Paw Night Lights. A light plugged into the Petz 5 Kitchen or Family Room stays there when you switch room sets.

Go To lists the Circus and the South Seas under the same names in both room sets. Petz 4 called these two rooms Gypsy Circus and South Seas Island, and the comparisons below use those names for the earlier rooms. See [room names in the restored Go To](#room-names-in-the-restored-go-to).

Each Back Yard keeps its own planted flowers and vegetables. Loose toys and seed packets travel between room sets with the rest of the household.

Five restored outdoor playscenes use Petz 5 precipitation. The Family Room shows rain and snow outside its window. Classic uses the original Petz 4 daytime picture. Widescreen can show a relit backdrop while preserving fixture positions. See [weather in the Petz 4 room set](weather.md#weather-in-the-petz-4-room-set) and [widescreen artwork and lighting](extended-rooms.md#artwork-and-lighting).

The comparisons below identify which artwork, props, room boundaries, sounds and interactions come from each original room. The Petz 4 set uses the converted resources shipped with Reframed.

## Exporting the room art

Set `PETZ4_GAME_DIR` to a Petz 4 installation and `PETZ_JXL_TOOLS` to the folder containing `cjxl` and `djxl`.
From the repository root, run the following command with a new output directory.

```sh
python -m tools.petz.export_restored_room_art --out local/restored-room-art
```

Use `--room "Family Room"` to export one room. The full set contains 17 original backdrops and 44 prop animations.
Each room folder holds its JPEG XL backdrop, the JSON recipe for recovering its indexed bitmap, and an SPR for each
animation. The accompanying FLH table gives the original placement rectangles and frame flags. The room list and
resource names are in `rooms.json`. The two closets and the five travel scenes also include their original strings and LoadInfo. The travel scenes carry 80 recordings.

## Testing room changes

The GitHub room checks run the same trip in the worker and main-thread runtimes. The probe also accepts a prepared game on a test machine.

```sh
python -m tests.petz.check_browser_native_application_close --restored-family-room --restored-room-tour
python -m tests.petz.check_browser_native_application_close --worker --restored-family-room --restored-room-tour
```

The check adopts a cat and moves the scratching post. It cancels the first switch, enters the restored room,
then returns to Petz 5. It checks that the same game session and cat stay active, the post stays where it was placed,
and the Family Room window uses the selected artwork. It also switches from rooms that exist in only one set.

Area activation expands the bitmap using its embedded palette before drawing the room onto a 24-bit surface.
The Beach waves, Kitchen sink and South Seas pirate ship include frames with zero width and height. In the
corresponding Petz 5 sprites these use encoding 5. They take one place in the animation and draw no pixels.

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

A class of the executables (the closets' Sprite_CClo, TransitionArea) is listed the same way from the executable
(`ExecutableCode` in the helper): a call or an address is named by the executable's export there, the first name in
sorted order where the linker folded several exports into one body, and a body neither executable exports is `code`.

The layout of the engine classes moved between the two games:

- **Area.** Petz 5 added 8 or 12 bytes below the earlier `+684`, and 0x458 bytes before the XSound sub-object (among
  them the day, night and dusk pictures, their names and the day and night phase that `LoadBackground` uses). The
  XSound and BannerAble sub-objects move by 0x464, the SurfaceMap and the room's own fields by 0x360. The Area table
  is ordered differently: the earlier `+4c` (SetAdjRegion), `+9c` (GetHasMice), `+c4` (RealInitArea), `+110`
  (InitTempAlpo) and `+114` (KillTempAlpo) are Petz 5's `+f4`, `+e8`, `+30`, `+8c` and `+90`, and every slot above
  `+2c` moves; the tests pair the slots by the names the modules import. Petz 5 adds `CheckForMiniGameStart`.
- **AlpoSprite.** One table slot fewer: the earlier `+194` (GetWordConceptIndex) is gone, so every slot from `+198`
  moves by 4. LoadInfo, depth, host, speed, angle and filmstrip fields move by 4 or 8, and AlpoSprite ends at `+3c68`
  (earlier) or `+3c60`. The EXE Sprite_Prop keeps its end (`+3ca8`) and moves its fields by 4, adding a byte at
  `+3c60`.
- **The filmstrip.** The earlier `Filmstrip` is Petz 5's `Petz5Filmstrip`: bigger (0x12c or 0x150 bytes), with
  bounds taken by group name, `LoadFilmstrip` answering a bool and `DrawFilmstripImage` without its last argument.
- **The shell globals and the empty sprite.** The earlier modules read the exported variables `g_ShlGlobals` and
  `s_EmptySprite`, Petz 5's call `Get_ShlGlobals()` and `Get_EmptySprite()`; the tick moved from `+360` to `+368`,
  the countdown to the next pet coming out from `+368` to `+370`.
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

- **Interface only** (the port's routine stays valid): the Fire's initializer, drawing and knob rectangle; the
  WatchFire goal's filter; the room's construction (inline in the earlier GetSprite) and destruction.
- **Tick counts** ([tick counts](#tick-counts)). The Fire's clicks and update set its next crackle `rand2(15, 30)`
  seconds on, at 14 ticks a second in the earlier game and 20 in Petz 5, and otherwise differ by the shell accessors
  only. The window's bird-song check runs every 14 ticks (Petz 5: 20).
- **Behaviour.** The earlier room defines no wall outlet (Petz 5's region 13, which the Night Lights use) and builds
  no Snow, Rain or DayToCloudy film, and its table keeps `Area::RunUpdate`, so no weather and no day and night. The
  window draws only while it is open, at depth -50000 (Petz 5: -30000), with only an OpenA picture.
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
  Sprite_Fire (with the earlier art and Petz 5's tick counts), GoalWatchFire's filter, clone and destructor, the
  Lairs, the surface map and the sounds.
- **A variant:** SetAdjRegion without region 13; the
  window with depth -50000, OpenA only and drawn only while open, its bird-song check at Petz 5's 20 ticks; banner and
  About texts read as text.
- **Port addition:** Rain and snow appear outside the window.
- **Off:** Day and night, Sprite_DayToCloudy_FR, the night and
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
  its own knobs (their rectangles, clicks and drawing); Petz 5's tick counts for the hum, the drip and the bird song
  ([tick counts](#tick-counts)); Area_Kitchen without `+694`.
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
  the flower check builds its match with the module's own vector code where Petz 5 calls `AdjMatch::Append`, and
  comes again `rand2(30, 200)` seconds after each check, of 14 ticks or of 20 ([tick counts](#tick-counts)). Petz 5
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
  PropB) instead of Sprite_BackyardProp; PatchDownloadedScripts and RealInitArea with four stamps; Petz 5's timer
  counts ([tick counts](#tick-counts)); banner and About texts read as text.
- **Visitors:** the Petz 5 Pig and Bunny can visit this yard. Hosts Options controls visits in both room sets.
- **Off:** Sprite_BackyardProp, the night, dusk and rain pictures and the
  Shell `+1` write.
- **The goal's numbers:** register 0x4e91, keep Petz 5's plan numbers. No blocker was found.

## The Beach

The earlier module has four classes of its own (Area_Beach, Sprite_Clds for the clouds, Sprite_Plns for the plane
and Sprite_Wave for the Ocean Wave, which derives from the EXE class Sprite_Prop) and local copies of the Filmstrip,
XTSmartPtr and XDownload tables. Petz 5's adds the room's destructor and the smart pointer class of its entry toy
([the Petz 5 Beach](beach-and-south-seas.md#the-beach)). Every routine was paired: 75 are identical, 17 changed, 1 is
only in the earlier module and 5 only in Petz 5's ([routine table](../../data/rooms/restored-room-routines.tsv)).

The room's own fields `+90c..+92b` move by 0x370 and `+930..+93b` by 0x36c: Petz 5 puts its entry toy's smart
pointer at `+c6c` and has no third cloud (`+92c`). The clouds and the plane move their fields with AlpoSprite's
end. The wave keeps its virtual base `+3cd0`; the EXE Sprite_Prop under it moves its fields by 4, because Petz 5
adds a byte at `+3c60`. The moving props read AlpoSprite's speed and angle (8 lower in Petz 5) and the host they are
in (4 lower) ([the layout table](../../data/rooms/restored-room-layout.tsv)).

What changed:

- **The clouds.** Three in the earlier room (PropA or PropB, or with 1 in 6 PropC), two in Petz 5's (Cloud1A or
  Cloud2A): InitTempAlpo, KillTempAlpo and RunUpdate's cloud step count three or two, and Start picks the picture.
  Region 6, the strip the clouds and the plane start from, is (0,0)-(1024,75) in the earlier room and
  (0,35)-(1024,41) in Petz 5's; the height within it is drawn with rand or with rand2.
- **The plane.** The earlier plane flies against the clouds' direction, Petz 5's draws its direction with 50%; both
  are fast with 50%. Both pick the group `(rightward ? 0 : 2) + !fast`, one of four pictures (PropA to PropD) in the
  earlier film. Petz 5's film has two, and its two-entry name table makes a leftward plane read a shell's name for
  its bounds.
- **The wave.** The earlier wave sets a random draw point when it starts (x across the screen, y the larger of the
  screen bottom and 500, plus up to 25 or 50); Petz 5's starts at (0,0), its place being in the film. Its update, which
  washes toys up and catches them, is the same.
- **The toys.** The earlier first fill puts the Beach Ball at (580,440) when it is not explicit. Petz 5 drops it and
  loads one of Beach Ball, Fish Bone and Stick on every entry instead, held by a smart pointer that KillTempAlpo and
  the room's destructor release. Both load the Hermit Crab and a shell with 30% each, and the Green Flying Disk in the
  first fill of modes 1 and 2.
- **Tick counts** ([tick counts](#tick-counts)): every timer of RealGoToArea and RunUpdate and the wave's
  once-a-second check count 14ths of a second in the earlier room and 20ths in Petz 5's; the wave's waits are
  computed with address arithmetic.
- **Data and interface.** Petz 5's constructor sets `+694`, `+6a9` and `+9bd` (night, dusk and weather) and clears
  `+9bc`, and its RunUpdate clears Shell `+1`. Films .spr instead of .flm, Petz5Filmstrip and the shell accessors.
  The module version is 0x44000007.

The same in both: no ledges or Lairs (DownloadArea::RealInitArea), outdoors, Area's answers for mice, cockroaches and
climbable walls (none), the raised world boundary, regions 0, 4, 7 and 8, no host, the surface map, the sound list
and its 27 sounds, the icon and the LoadInfo ([room data](../../data/rooms/restored-room-data.tsv)). The two banner
events have the same fields with the sentences written out; the About text is text instead of string numbers 713 and
714. The backdrop is one 1024 x 768 picture of 8 bits; Petz 5 has 24-bit day, night and rain pictures.

The prop art is FLH and FLM in the earlier module and SPR in Petz 5's, under other names: BEACH_CLOUDS, BEACH_PLANES
and BEACH_WAVES against BEACHCLOUDS, BEACHPLANES and BEACHWAVES. The earlier clouds have three groups of 30, 24 and 16
frames (Petz 5: two of 15), the planes four pictures (two), the waves PropA of 37 and PropB of 34 frames (PropA of
31). Every picture was redrawn ([prop table](../../data/rooms/restored-room-props.tsv)).

### The profile the Beach needs

- **Reuse as it is:** GetIsIndoor, GetWorldBoundary, regions 0, 4, 7 and 8, the Hermit Crab and the shells of
  InitTempAlpo, the Green Flying Disk of the first fill, the updates of the wave, the plane and the clouds (with the
  earlier picture names), Sprite_Prop under the wave, the surface map and the sounds, all with Petz 5's tick counts.
- **A variant:** RealFillOnce with the Beach Ball at (580,440) when not explicit; SetAdjRegion with region 6 at
  (0,0)-(1024,75); InitTempAlpo, KillTempAlpo and RunUpdate with three clouds and no entry toy; the cloud's start with
  three pictures and the rand height; the plane against the clouds' direction with the four earlier pictures, whose
  index then stays inside its table; the wave's random start point; banner and About texts read as text.
- **Off:** the entry toy and its smart pointer, the night, dusk and rain pictures and the Shell
  `+1` write.
- No blocker was found. The port's Beach props (`web/petz/native-beach-props.js`) carry Petz 5's two clouds and two
  plane pictures, so the third cloud, the four plane pictures and the wave's start point are new work for stage 4.

## The Adoption Center

The earlier module has one class of its own, Area_AdoptionCenter, and local copies of the EXE Sprite_Adpt, Ledge and
XDownload tables; its room inherits Area's InitTempAlpo and KillTempAlpo. Petz 5's adds the Lost and Found board: the
small board Sprite_LostFoundBoardManager (SmallPost) and the large board Sprite_BigBoardManager (LargePost) with the
Petz5Filmstrip and XTSmartPtr<PetzInfo> tables, and the room's own InitTempAlpo and KillTempAlpo, which make and
delete the small board ([the board in Petz 5](../pets/neglect-and-growing-up.md#neglect-running-away-and-the-neglect-cheats)).
Every routine was paired: 52 are identical, 7 changed, 1 is only in the earlier module and 40 only in Petz 5's
([routine table](../../data/rooms/restored-room-routines.tsv)).

The room's own fields `+90c..+913` (a sound flag and a two-minute timer) move by 0x360; Petz 5 puts the board at
`+c74`, so the virtual base moves from `+914` to `+c78`. The adoption sprite Sprite_Adpt keeps its fields under
AlpoSprite's end, 8 lower in Petz 5 ([the layout table](../../data/rooms/restored-room-layout.tsv)).

What changed:

- **The Lost and Found board** is Petz 5's alone. InitTempAlpo makes the small board on entry and KillTempAlpo
  deletes it; RunUpdate tells it whenever the phase of the day and night controller (`+690`) changes, reading the
  controller without testing for it; the constructor and GetSprite clear its pointer.
- **Tick counts** ([tick counts](#tick-counts)): RunUpdate's once-a-second step runs every 14 ticks (Petz 5: 20) and
  the timer comes 1680 ticks after setup and after each time it is due (2400). Entering the room sets the countdown to
  the next pet coming out to one second, or to `r%5 + 15` seconds, of 14 ticks (of 20); the second is computed with
  address arithmetic.
- **The regions.** Only region 9's one-pixel rectangle is the same. The earlier room appends two rectangles to
  regions 0 and 8 and nine to region 2; Petz 5's two to region 4, four to region 5 and two to region 7.
- **Data and interface.** Petz 5's constructor and GetSprite set the night, dusk and weather flags (`+694`, `+6a9`,
  `+9bd`, clearing `+9bc`), and its RunUpdate clears Shell `+1`. The shell accessors; the module version is
  0x44000007.

The same in both: the adoption sprite with its pictures on entry and their removal on exit, the sound flag, the one
ledge (720,191)-(975,193), the first fill, the trivial answers (not indoors, no Petz menu, no moving of the Case or
the pets, shell mode 0), the raised world boundary, no host, the sound list and its 13 sounds, the icon and the
LoadInfo ([room data](../../data/rooms/restored-room-data.tsv)). The two banner events have the same fields with the
sentences written out; the About text is text instead of string number 703.

**The picture and the surface map.** The earlier backdrop, one 1024 x 768 picture of 8 bits, is in Petz 5's module
byte for byte as OLDADOPTIONCENTER; Petz 5 draws its own 24-bit day, night and rain pictures. The surface maps (cells
of 8 pixels, 96 rows of 128 columns, then a horizon and a second value per column) differ in 196 bytes, all at the
place of Petz 5's small board (SmallPost, x 714 to 823, y 234 to 314). In columns 85 to 102 (x 680 to 823) Petz 5
turns rows 36 to 45 (y 288 to 367), and row 36 of column 103, from material 2 into 13, the material of the cells
above them, and lowers those columns' horizon from 288 to 304 to 368 (column 103: from 288 to 296). The earlier map
lets pets stand from y 288 there, where the earlier picture has no board.

### The profile the Adoption Center needs

The restored Adoption Center keeps Petz 5's logic and texts (rehoming and the Lost and Found board) over the earlier
room's scene, with a painted Lost and Found cork board added right of the building so `SmallPost`'s four runaway flyers
(`x` 714 to 823, `y` 234 to 314) sit inside a visible wooden frame in both room sizes.

- **Reuse as it is:** Petz 5's module apart from the variants below, with its tick counts, texts and boards.
- **Backdrop, surface map and regions:** the shipped 8-bit classic backdrop adds the standing cork board in the
  earlier room's palette while keeping the constructor and GetSprite without `+694` and `+6a9`
  ([a room without a night picture](#a-room-without-a-night-picture)). Its surface map includes Petz 5's 196-byte
  board footprint (`columns` 85 to 103, horizon 368), and its `SetAdjRegion` override carves `x` 680 to 824 above
  `y` 368 out of regions 0, 2 and 8 so pets stay below the board post.
- **Board lighting:** without `+694` the room has no native day and night controller (`10002e02` reads Area `+690` and
  its `+14` at `10002e0e`). `RunUpdate` keeps `CorkboardDay` in classic, daytime and overcast views and switches
  `LargePost` to `CorkboardNight` when widescreen nighttime lighting is active.

## The Gypsy Circus

The earlier Gypsy Circus is Petz 5's Circus under another name. Its module has the same five classes of its own
(Area_Circus; Sprite_WagonShelves, the Circus Wagon shelves; Sprite_LocalCircusProp, the machine's dials;
Sprite_BalloonPumpHandle; Sprite_CircusArtPart, the band's parts and the machine's body), the same local tables and
the same routines in the same order ([the Petz 5 Circus](room-contents.md#circus-source-inventory-and-integration-boundary)).
Only the LoadInfo and the string table call the room Gypsy Circus. Every routine was paired: 95 are identical, 18
changed, 1 is only in the earlier module and none only in Petz 5's
([routine table](../../data/rooms/restored-room-routines.tsv)).

The room's own fields `+90c..+95b` (the host's smart pointer and flag, the machine's four parts, the band's eight
parts and the shelves) move by 0x360, the virtual base from `+95c` to `+cbc`. The room's sprite classes keep their
fields under AlpoSprite's end, 8 lower in Petz 5, and the band links its parts with three AlpoSprite fields that moved
by 4 ([the layout table](../../data/rooms/restored-room-layout.tsv)).

What changed:

- **The host's slots and goal number.** The earlier room has a host as well: its own MakeHostCharacter and
  KillHostCharacter at `+134` and `+138` (Petz 5: `+138` and `+13c`), past the earlier Area's 77 slots. The bodies
  are the same: the Dachshund or the Russian Blue (`dh-circhost` and `rb-circhost`, the same LnZs byte for byte),
  a return with 80% on a repeat visit, with 30% the goal hostPassThrough at priority 99 and within it with 20% a
  Striped Circus Ball or a Red and Yellow Circus Ball; SetHostCharacterInfo uses the same keys, "Circus DogHostInfo
  Key" and "Circus CatHostInfo Key". The goal is 0x2b in the earlier code and 0x2a in Petz 5's: a goal's number is
  its place in the goal registry, and the earlier game registers GoalDefendMe (21) and voiceBringSprite (its 105),
  which Petz 5 dropped, so its goals after GoalDefendMe are numbered one higher and those after voiceBringSprite
  two higher.
- **Tick counts** ([tick counts](#tick-counts)): RunUpdate's host check and ambient sound (with 1% one of the sounds
  0xf0 to 0xff) run every 14 ticks (Petz 5: 20), and the pump waits 14 ticks before its next balloon (20). An
  unreferenced copy of the sound step counts 14 or 20 as well.
- **The machine's art.** The earlier dials and pump handle are at depth -50000; Petz 5 puts Dial01 and the handle at
  -49950, Dial02 at -49900 and the handle's point at (294,268) instead of (266,267). Films .spr instead of .flm, the
  band's too.
- **The regions.** Only region 10 (50,362)-(975,767) is the same: the earlier room appends (50,362)-(975,720) to
  regions 0 and 8, Petz 5 three rectangles to region 4 and one to region 9.
- **Data and interface.** Petz 5's constructor sets `+694` (the night picture), with no dusk picture and no weather.
  Petz 5's first fill computes a floor point that it then overwrites with the Cannon's fixed point. The shell,
  dialog, empty sprite and cursor accessors and Petz5Filmstrip; the module version is 0x44000007.

The same in both: the Circus Cannon at (800,500) of the first fill, the shelves (four columns, two rows) and their
first fill, the band or (with 50%) the balloon machine while neither is there, the eight band parts, the Red, Green
or Blue Balloon the pump makes at (413,152), the host's first arrival once the tick is past 50, no ledges or Lairs,
outdoors and no mice, the raised world boundary, the surface map, the eight sound lists and 30 sounds, the two host
LnZs and the icon ([room data](../../data/rooms/restored-room-data.tsv)). The LoadInfo is the same but for the name
(Area_Circus, id 5010, flags 0x41). The banner events (two rows, and one for each host) have the same fields with the
sentence written out; the About text is text instead of string numbers 715 to 720. The backdrop is one 1024 x 768
picture of 8 bits; Petz 5 has 24-bit day and night pictures and no rain picture.

The prop art is FLH and FLM in the earlier module and SPR in Petz 5's, the same five films. The band (Band_X1) has
the same eight groups, frame counts and first-frame bounds in both; the machine, the dials and the handle the same
groups and frame counts with other bounds ([prop table](../../data/rooms/restored-room-props.tsv)).

### The profile the Gypsy Circus needs

- **Reuse as it is:** Petz 5's Circus module apart from the variants below: the shelves, the band, the machine's code,
  the host (with Petz 5's goal number 0x2a), RealInitArea, RealExitArea, InitTempAlpo, KillTempAlpo, the first fill,
  the surface map, the sounds and the host LnZs, all with Petz 5's tick counts.
- **A variant:** SetAdjRegion with the earlier regions 0, 8 and 10; the machine's dials and handle at depth -50000 and
  the handle's point (266,267), with the earlier art; the constructor without `+694`; banner and About texts read as
  text.
- **Petz 5's name:** Go To lists the room as Circus, not by the name Gypsy Circus of the earlier LoadInfo and string
  table ([room names in the restored Go To](#room-names-in-the-restored-go-to)).
- **Off:** the night picture.
- No blocker was found. No code of Petz 5's Circus reads the day and night controller: RunUpdate leaves it to
  `Area::RunUpdate`, which runs the day and night step only with `+694` and a controller
  ([a room without a night picture](#a-room-without-a-night-picture)), and only the constructor writes `+694`. The
  room registers no goal of its own. Both rooms keep the host's data under the same keys.

## The South Seas Island

The earlier South Seas Island is Petz 5's South Seas under another name: the same classes (Area_SouthSeas and
Sprite_Ship, the pirate ship), local tables and routines ([the Petz 5 South Seas](beach-and-south-seas.md#south-seas)).
Only the LoadInfo and the string table call it South Seas Island. Every routine was paired: 80 are identical, 12
changed, 2 are only in the earlier module and none only in Petz 5's
([routine table](../../data/rooms/restored-room-routines.tsv)).

The room's own fields `+90c..+93f` (the host's smart pointer and flag, the RunUpdate countdown, the ship and the
themed toy's smart pointer) move by 0x360, the virtual base from `+940` to `+ca0`; the ship keeps its fields under
AlpoSprite's end, 8 lower in Petz 5 ([the layout table](../../data/rooms/restored-room-layout.tsv)).

What changed:

- **The ship.** Both rooms build and initialize the ship on each entry, and its Start (`+2e0`, Petz 5 `+2dc`), which
  plays OnscreenA and moves it into the room, and its update are the same. No code of the earlier module calls Start:
  its RunUpdate has only the host check and the ambient sounds. Petz 5's RunUpdate starts the ship and plays the surf
  sound 0xf0 + r%2 on every tick its countdown (`+c88`, which nothing sets) allows, and clears Shell `+1`. As read,
  the earlier ship never sails in; whether it shows at all depends on `Oberon::AddAlpo`, which its initializer calls,
  and is not established.
- **The treasure.** MaybeMakeHole is the same in both: with fewer than two holes and 25% it digs a hole inside region
  0 and buries one of DoubloonA to C, the Coconut or the Pirate Skull. The earlier SetAdjRegion fills region 0 with
  six rectangles; Petz 5's leaves it empty, so only the earlier room ever buries treasure
  ([the Petz 5 bug](bugs/original/south-seas-never-buries-its-treasure.md)).
- **The toys.** The earlier first fill puts the Coconut, the Red Butterfly, the Parrot Plush and the Pirate Flag at
  fixed points; Petz 5's first fill is empty. Each entry loads one themed toy: one of 16 in the earlier room, one of
  18 in Petz 5's, which adds the Pirate Flag and the Parrot Plush; placement and the message bottles are the same.
- **The regions.** Only region 6 (0,0)-(658,119) is the same. Besides region 0, the earlier room appends three
  rectangles to region 4 and the same three to region 8; Petz 5 two other rectangles to region 4.
- **Tick counts** ([tick counts](#tick-counts)): the host check and the ambient sounds' step every 14 ticks (Petz 5:
  20). The host needs the tick past 50 in both.
- **The host's slots and goal number**, as in the Gypsy Circus: MakeHostCharacter and KillHostCharacter at `+134`
  and `+138` (Petz 5: `+138` and `+13c`), the same Bulldog or Tabby (`bd-southhost` and `ta-southhost`, the same LnZs
  byte for byte), gates, seven gifts and keys ("SouthSeas DogHostInfo Key", "SouthSeas CatHostInfo Key"), and the goal
  hostPassThrough numbered 0x2b or 0x2a.
- **Data and interface.** Petz 5's constructor sets `+694` and `+6a9` (the night and dusk pictures) and the weather
  flags. The shell, dialog, empty sprite and cursor accessors and Petz5Filmstrip; the module version is 0x44000007.

The same in both: no ledges or Lairs, outdoors and mice, the raised world boundary, the buried toys and the host's
gifts, the ship's states, the surface map, the sound list and its 14 sounds, the two host LnZs and the icon
([room data](../../data/rooms/restored-room-data.tsv)). The LoadInfo is the same but for the name (Area_SouthSeas,
id 5012, flags 0x41). The banner events (two rows, and one for each host) have the same fields with the sentence
written out; the About text is text instead of string numbers 752 to 755. The backdrop is one 1024 x 768 picture of 8
bits; Petz 5 has 24-bit day, night and rain pictures.

The prop art is FLH and FLM in the earlier module and SPR in Petz 5's: the one film PIRATESHIP, with the same three
groups (OnscreenA of 51 frames, WaitA of 10, OffscreenA of 40) and first-frame bounds in both
([prop table](../../data/rooms/restored-room-props.tsv)).

### The profile the South Seas Island needs

- **Reuse as it is:** Petz 5's South Seas module apart from the variants below: the ship's code with the earlier art,
  MaybeMakeHole, KillTempAlpo, the themed toy's placement, the host (with Petz 5's goal number 0x2a), RealInitArea,
  RealExitArea, the ambient sounds, the surface map, the sounds and the host LnZs, all with Petz 5's tick counts.
- **A variant:** RunUpdate without the ship and surf step; SetAdjRegion with the earlier regions 0, 4, 6 and 8;
  InitTempAlpo with the earlier sixteen themed toys; RealFillOnce with the earlier four toys at their points; the
  constructor without `+694` and `+6a9`; banner and About texts read as text.
- **Petz 5's name:** Go To lists the room as South Seas, not by the earlier name South Seas Island
  ([room names in the restored Go To](#room-names-in-the-restored-go-to)).
- **Off:** the night, dusk and rain pictures, the ship's start and the surf of RunUpdate.
- No blocker was found: no code of Petz 5's South Seas reads the day and night controller. **Open for stage 4:** with
  the earlier region 0, MaybeMakeHole digs, a path Petz 5 never reaches; one of its five buried toys is named without
  `.toy` and could not load. Whether the earlier ship appears is to be observed in a running earlier game.

## The Snow Scene

The earlier Snow Scene and Petz 5's have the same room class (Area_SnowScene), trees (Sprite_Tree), smoke
(Sprite_Smoke), geese (Sprite_GeeseNS and Sprite_GeeseEW) and three goals with the slide's plan and state
(GoalActCold, GoalWatchSnowman, GoalRunAndSlide, PlanRunAndSlideMetascript and StateRunAndSlideMetascript)
([the Petz 5 Snow Scene](room-contents.md#snow-scene-mapped-contents-and-integration-boundary)). The earlier module has
a Sprite_Snow of its own, the ground where a drag makes a snowball; Petz 5's builds the executable's Sprite_Snow
instead and adds the night lights, Sprite_SS_Lite. Every routine was paired: 111 are identical, 31 changed, 15 are
only in the earlier module (the stack-trace initializer and the 14 routines of its Sprite_Snow) and 15 only in Petz
5's (the 10 of Sprite_SS_Lite, a smart pointer of the Case and a rectangle helper)
([routine table](../../data/rooms/restored-room-routines.tsv)).

The room's own fields `+90c..+947` (the host's smart pointer and flag and the two ambient sounds' state) move by
0x360, `+958..+967` (the pet and the index of the last downloaded script among them) by 0x358 and the script stamps
from `+96c` to `+cc0`; the Smoke moves from `+994` to `+ce0`, the virtual base from `+998` to `+ce8`. The earlier
Snow (`+968`), four trees (`+97c..+988`), two geese (`+98c`, `+990`) and the geese's call flag and flight tick
(`+950`, `+954`) have no Petz 5 counterpart, and Petz 5 adds the lights (`+ce4`). The sprite classes keep their
fields under AlpoSprite's end, 8 lower in Petz 5; Sprite_Smoke keeps its virtual base `+3c68` and adds its day or
night phase at `+3c60` ([the layout table](../../data/rooms/restored-room-layout.tsv)).

What changed:

- **The snow.** On each entry the earlier InitTempAlpo builds the module's own Sprite_Snow: LoadInfo "Snow", the
  ground rectangle (0,300)-(1024,768) at depth -60000, always active and drawing nothing. Its RunClicks loads
  `\Resource\Toyz\Snowballz.toy` and moves the new snowball into the room; the earlier banner and About text tell
  the player to drag across the snow to make snowballs. Petz 5's InitTempAlpo calls the executable's `Sprite_Snow`
  constructor instead (ordinal 23 of Petz 5.exe), a class this comparison does not read.
- **The trees and the geese.** The earlier InitTempAlpo also builds four trees (Tree_X1, depth -45000), whose
  initializer adds them to the room and moves them into it, and the geese GeeseNS (Gees_V1) and GeeseEW (Gees_H1) at
  -50000, which their initializers add to the room. Its RunUpdate now and then plays a geese call (sound 0xf0 + r%2)
  while no goose flies and, 28 ticks later, starts the flight of one of the two; Start moves the goose into the room.
  Petz 5's module keeps the tree and geese classes, the same code but for the filmstrip interface and .spr film
  names, but nothing builds or starts them and the module carries none of their films; its RunUpdate plays the call
  alone. As read, the earlier room shows its trees on every entry and flies its geese now and then.
- **The smoke and the lights.** The earlier Smoke has one group (Smoke, Smke_X1). Petz 5's has a day and a night
  group (SnowSmoke: SmokeDay and SmokeNight) chosen by its phase `+3c60`, and the night lights (SnowLitesNight) are
  built on every entry and drawn only while on. Right after `Area::RunUpdate`, Petz 5's RunUpdate copies the day and
  night controller's phase (`+690`, its `+14`) into the Smoke and turns the lights off by day or toggles them with 2%
  a tick at night. It reads the controller without testing for it.
- **The first fill and the seeds.** Both put the Coal Bag and the Sled when the fill is not explicit: the earlier
  room at (280,300) and (580,440), Petz 5's each at a random point of the floor band. Petz 5's InitTempAlpo also adds
  the planted Carrot Seeds at a random point.
- **The goals.** The three goals, the plan and the state are the same code but for their numbers and Petz 5's
  interface. Their class codes are 0x4e9c to 0x4e9e in the earlier module and 0x4e9a to 0x4e9c in Petz 5's (the
  state's 0x6201 in both). The plan the goals ask for is 0x36 with the scripts 459 and 461 (Petz 5: 0x35 with the
  same scripts), GoalWatchSnowman's other plan 0x23 (0x22). Petz 5's slide state adds tests of the Case and of the
  cursor sprite (`Get_g_Case`, `Get_g_CursorSprite`).
- **The host's slots and goal number**, as in the Gypsy Circus: MakeHostCharacter and KillHostCharacter at `+134`
  and `+138` (Petz 5: `+138` and `+13c`), the same Sheepdog or Chinchilla Persian (`sd-snowhost` and `rd-snowhost`,
  the same LnZs byte for byte), a return with 80% on a repeat visit, the keys "Snow DogHostInfo Key" and "Snow
  CatHostInfo Key", and the goal hostPassThrough numbered 0x2b or 0x2a.
- **Tick counts** ([tick counts](#tick-counts)): RunUpdate's step every 14 ticks (Petz 5: 20) and the ambient sounds'
  next play 112 and 140 ticks after each (160 and 200). The geese's flight 28 ticks after their call has no Petz 5
  count. The host needs the tick past 50 in both, and the smoke steps its film every 3 ticks in both.
- **Data and interface.** The script gate keeps four stamps (Petz 5: eight). Petz 5's constructor sets `+694`, `+9bc`
  and `+9bd` (the night picture and the weather), and its RunUpdate sets Shell `+1`. The shell, dialog, empty sprite
  and cursor accessors and Petz5Filmstrip; the module version is 0x44000007.

The same in both: the regions, the two Lairs outside Dogz mode and no ledges, outdoors and no mice, the raised world
boundary, the surface map, the sound list and its 20 sounds, the two host LnZs, the icon and the LoadInfo
(Area_SnowScene, id 5007, flags 0x41) ([room data](../../data/rooms/restored-room-data.tsv)). The banner events (three
rows, and one for each host) have the same fields with the sentence written out; the About text is text instead of
string numbers 748 to 751. The backdrop is one 1024 x 768 picture of 8 bits; Petz 5 has 24-bit day and night
pictures.

The prop art is FLH and FLM in the earlier module and SPR in Petz 5's, with no film in common: the earlier GEES_H1 and
GEES_V1 (FlyA and FlyB of 15 or 71 frames), SMKE_X1 (Smoke, 24 frames) and TREE_X1 (Tree, 4 frames); Petz 5's
SNOWSMOKE (SmokeDay and SmokeNight, 80 frames each) and SNOWLITESNIGHT (one frame)
([prop table](../../data/rooms/restored-room-props.tsv)).

### The profile the Snow Scene needs

- **Reuse as it is:** Petz 5's Snow Scene module apart from the variants below: the trees' and the geese's code with
  the earlier art, the goals, plan and state with Petz 5's numbers, the host (with Petz 5's goal number 0x2a),
  SetAdjRegion, RealExitArea, the surface map, the sounds and the host LnZs, all with Petz 5's tick counts.
- **A variant:** InitTempAlpo with the earlier Sprite_Snow, the four trees and the two geese, without the lights and
  the Carrot Seeds, and KillTempAlpo to match; Sprite_Smoke's initializer and update with the earlier film Smke_X1
  and its one group; RunUpdate with the geese's call and flight (the flight 40 ticks after the call,
  [tick counts](#tick-counts)) and without the day and night controller, the lights and the Shell `+1` write; RealFillOnce with the
  two fixed points; PatchDownloadedScripts and RealInitArea with four stamps, RealInitArea also with the geese's call
  state; the constructor without `+694`; banner and About texts read as text.
- **Off:** the night picture, Sprite_SS_Lite, the Smoke's day and night groups, the Carrot Seeds
  and the Shell `+1` write.
- **The goals' numbers:** register Petz 5's class codes 0x4e9a, 0x4e9b and 0x4e9c and the state's 0x6201, and keep
  Petz 5's plan numbers; the earlier codes cannot be kept, since the earlier ActCold's 0x4e9c is Petz 5's RunAndSlide.
- **A blocker for reusing RunUpdate as it is:** Petz 5's RunUpdate reads the day and night controller (`+690`) on
  every update while the lights exist, which is always, and while the Smoke exists, without testing for it
  (`10002527`, `10002546`). Without `+694` no controller is made
  ([a room without a night picture](#a-room-without-a-night-picture)), so the restored room needs the RunUpdate
  variant above, which reads no controller. **Open for stage 4:** whether the executable's Sprite_Snow does what the
  earlier module's does; how the earlier trees and geese look in the port.

## Arabia

The earlier module has one class of its own, Area_Arabia, and local copies of the Ledge, XTSmartPtr and XDownload
tables. Petz 5's adds Scarab Crunch (its own RunClicks and RealGoToArea and a local copy of the table of the
executable's Sprite_StaticVaseLid, the vase lids) and the smart pointer of an entry toy
([the Petz 5 Arabia](arabia.md#arabia-1)). Every routine was paired: 40 are identical, 14 changed, 4 are only in the
earlier module and 12 only in Petz 5's ([routine table](../../data/rooms/restored-room-routines.tsv)).

The room's own fields `+90c..+927` (the host's smart pointer and flag) move by 0x360. Petz 5 puts the four lids at
`+c88..+c94` and the entry toy's smart pointer at `+c98`, so the virtual base moves from `+928` to `+ca8`
([the layout table](../../data/rooms/restored-room-layout.tsv)). The earlier GetSprite builds the room inline; its
constructor is referenced by nothing.

What changed:

- **Scarab Crunch** is Petz 5's alone. Its constructor sets the mini-game flag `+9d8` and the type `+ae0` = 4, and
  `Area::RealGoToArea` (`4aefd0`) makes the Area's mini-game controller (`+9d4`) only when `+9d8` is set. The room's
  RealGoToArea builds four lids (the executable's Sprite_StaticVaseLid) and poses them, RunClicks asks
  `Area::CheckForMiniGameStart` (a slot only Petz 5's Area has) about the vase rectangle (60,300)-(160,460) and
  RealExitArea deletes the lids. The earlier room inherits Host::RunClicks and Area::RealGoToArea.
- **The host.** The same Mutt or Siamese (`mt-arabhost` and `si-arabhost`, the same LnZs byte for byte), the same
  gates (a return with 80% on a repeat visit, then 1% for the goal hostPassThrough at priority 99 and within it 1% for
  one of six gifts, the Scarabs among them; see [the Petz 5 bug](bugs/original/arabia-host-almost-never-brings-a-gift.md))
  and keys ("Arabia DogHostInfo Key", "Arabia CatHostInfo Key"); MakeHostCharacter and KillHostCharacter at `+134`
  and `+138` (Petz 5: `+138` and `+13c`) and the goal numbered 0x2b or 0x2a, as in the Gypsy Circus. Petz 5's RunUpdate
  sends for the host only while the mini-game controller exists and is idle (its `+14` clear).
- **The toys.** The earlier first fill puts the Olive Treat Dish at (280,300), the Blue Tasselled Pillow at (880,540),
  the Genie Lamp at (900,900) and the Snake Basket at (1000,900) when it is not explicit (its About text tells the
  player to charm the snake out of the basket and to rub the lamp); its InitTempAlpo and KillTempAlpo are empty. Petz 5's first fill is empty, and each entry loads one of five themed
  toys (the same four and the Nest Bed) at a random point of the floor band, which KillTempAlpo deletes while the room
  hosts it. The earlier module also carries a table of four toy names before the gift table (Snake Basket, DoubloonB,
  `Blue Tasselled.toy`, which no installed file is called, and Red Round Pillow) that no code or data refers to.
- **Tick counts** ([tick counts](#tick-counts)): the host check and the street sounds' step run every 14 ticks (Petz
  5: 20). The host needs the tick past 50 in both. The scan for multiplications by 7 and by 5 finds none in either
  module.
- **Room data.** Five ledges against two, none at the same place; the earlier room appends ten rectangles to region 3,
  Petz 5's two to region 4. Petz 5's constructor sets `+694` (the night picture), with no dusk picture and no weather,
  and its RunUpdate clears Shell `+1`. The module version is 0x44000007.
- **Interface only:** the inline construction of the earlier GetSprite, the destructors, the shell, dialog, empty
  sprite and cursor accessors.

The same in both: the host's code and data apart from the slots and the goal number, the street sounds' draws, outdoors
and mice, the raised world boundary, the surface map, the sound list and its 27 sounds, the two host LnZs, the icon,
the string table and the LoadInfo (Area_Arabia, id 5015, flags 0x41) ([room data](../../data/rooms/restored-room-data.tsv)).
The banner events (two rows, and one for each host) have the same fields with the sentence written out; the About text
is text instead of string numbers 704 to 707. The backdrop is one 1024 x 768 picture of 8 bits; Petz 5 has 24-bit day
and night pictures and no rain picture.

The earlier module carries no prop film. Petz 5's carries VASELIDS, the four lids of one frame each that the
executable's Sprite_StaticVaseLid poses ([prop table](../../data/rooms/restored-room-props.tsv)).

### The profile Arabia needs

- **Reuse as it is:** GetIsIndoor, GetHasMice, GetWorldBoundary, the host (MakeHostCharacter with Petz 5's goal
  number 0x2a, SetHostCharacterInfo, KillHostCharacter), the street sounds, the surface map, the sounds and the host
  LnZs, all with Petz 5's tick counts.
- **A variant:** RunUpdate with the host check every 20 ticks and without the mini-game gate and the Shell `+1`
  write; RealInitArea with the earlier five ledges; SetAdjRegion with the earlier region 3; RealFillOnce with the
  earlier four toys at their points; InitTempAlpo and KillTempAlpo empty; RealExitArea without the lids; the
  constructor without `+694`, `+9d8`, `+ae0` and the lid and toy fields; banner and About texts read as text.
- **Off:** Scarab Crunch (RunClicks, the lids of RealGoToArea and RealExitArea, the VASELIDS film), the entry toy and
  its smart pointer, the night picture and the Shell `+1` write.
- **A blocker for reusing RunUpdate as it is:** Petz 5's RunUpdate sends for the host only while the mini-game
  controller exists (`10001698`: `+9d4`, then its `+14`), and the executable makes that controller only for a room
  that sets `+9d8`. Without the mini-game the restored room would never get its host, so it needs the RunUpdate
  variant above.
- **Also for stage 4:** `Area::RunUpdate` of Petz 5.exe shows the mini-game help notice 0x20b5 ("Arabia Help") on the
  first visit by the room's name (it compares `+32a` with "Arabia" at `4adf19`), not by the mini-game flag; the
  restored room has the same name and no mini-game, and the earlier executable has no such notice. The room registers no goal of its own;
  no code of either module reads the day and night controller.

## The Wild West

The earlier module has eight classes of its own: Area_WildWest; Sprite_LocalProp, the room's prop base; the saloon
door Sprite_DoorWW; the pump Sprite_Pump with its handle Sprite_PumpHandle, its water Sprite_WaterFlow and the trough
Sprite_Trough (with the drinking interface SpriteDrinkable); and the Wanted Poster Sprite_WantedPoster on the
executable's Sprite_Pict. Petz 5's adds the hummingbird Sprite_HummingBird and the Prairie Dog game's entrance
Sprite_MrGopherHost on the executable's Sprite_AreaHost
([the Petz 5 Wild West](room-contents.md#wild-west-resource-inventory-and-gameplay-boundary)). Every routine was
paired: 49 are identical, 67 changed, 5 are only in the earlier module and 26 only in Petz 5's
([routine table](../../data/rooms/restored-room-routines.tsv)).

**Another compiler.** Petz 5's module was compiled without optimization: every routine of the room's own source keeps
an ebp frame and its locals on the stack, calls the small bodies the earlier module inlines (the props' constructors
and initializers, operator new and delete) and repeats code the earlier one merges. The templates, the exports and the
runtime are compiled as in the earlier module, and 49 of them are identical. The other 67 are compared by their
outline: the calls in their order and the set of values (immediates, constants and field displacements, an add or sub
of a register as its signed amount) each listing uses, the frame's own displacements left out. For 26 the outlines are
equal, a change of code generation only; the differences of the others are pinned and read below.

The room's own fields `+90c..+93f` (the host's smart pointer and flag, the pump, the door, the found toy, the poster,
the tortoise and the tumbleweed) move by 0x360. Petz 5 adds the hummingbird at `+ca0`, so the virtual base moves from
`+940` to `+ca4`; it keeps the Prairie Dog entrance in the Area's `+21c`. The props keep their fields under AlpoSprite's
end, 8 lower in Petz 5; the poster's vbase moves from `+3fe0` to `+4020`, because Petz 5's Sprite_Pict is 0x40 bytes
longer ([the layout table](../../data/rooms/restored-room-layout.tsv)).

What changed:

- **The Prairie Dog game** is Petz 5's alone. The constructor sets the mini-game flag `+9d8` and the type `+ae0` = 5;
  the room's RealGoToArea builds the entrance and the hummingbird after `Area::RealGoToArea`, RunClicks starts the game
  from the entrance through `Area::CheckForMiniGameStart`, and RealExitArea deletes both. The earlier room inherits
  Host::RunClicks and Area::RealGoToArea.
- **The hummingbird** is Petz 5's alone: built, initialized and inactive on every entry, deleted on exit; no code or
  data of the module refers to its launch body.
- **The host.** The same Chihuahua or Alley Cat (`ch-westhost` and `ac-westhost`, the same LnZs byte for byte), the
  same gates (a return with 80% on a repeat visit, then 50% for the goal hostPassThrough at priority 99 and within it
  20% for the Arrowhead or the Rattlesnake Tail) and keys ("West DogHostInfo Key", "West CatHostInfo Key");
  MakeHostCharacter and KillHostCharacter at `+134` and `+138` (Petz 5: `+138` and `+13c`) and the goal numbered 0x2b
  or 0x2a, as in the Gypsy Circus. Petz 5's RunUpdate and MakeHostCharacter send no host while the Prairie Dog game
  runs, reading the mini-game controller (`+9d4`) without testing for it.
- **The toys.** Petz 5's first fill puts the Bird Feeder at a random point of the floor band; the earlier first fill is
  empty. On each entry both build the pump with its handle, trough and water, the saloon door at (588,144) and the
  Wanted Poster at (878,80), and draw with 5% one of Longhorn Skull, Arrowhead, Fossil and Rattlesnake Tail, with 10%
  the Desert Tortoise at (600,500) and with 10% the Tumbleweedz; KillTempAlpo has the same outline.
- **The props.** The same pumping, drinking, door swing and poster, with other films: the earlier door has In, Out,
  ClosingIn and ClosingOut, Petz 5's doorSwingIn and doorSwingOut only, though its RunUpdate still asks for the closing
  groups; the handle's group is Handle or waterpumpanim; the door is at depth -50000 or -50500 and the poster at -55000
  or -50000. The earlier pump places its parts by offsets from their films' bounds (the body 30 right and 385 down, at
  (63,385)-(253,641)); Petz 5's films carry the places (its pump body at (81,385)-(329,690)). Petz 5's trough draws
  itself (its own `+74`).
- **Tick counts** ([tick counts](#tick-counts)): the host check, the ambient sounds' step and the pump's step run every
  14 ticks (Petz 5: 20). The host needs the tick past 50 in both. The scan for multiplications by 7 and by 5 finds none
  in either module.
- **Room data.** Six ledges between y 158 and 282 against one, (75,380)-(300,690), at Petz 5's pump; only region 6 is
  the same (see the room data). Petz 5's constructor sets `+694` (the night picture), with no dusk picture and no
  weather, and its RunUpdate clears Shell `+1`. The module version is 0x44000007.

**The surface map.** Both maps are 13,324 bytes (a header, a material for each cell of 8 pixels in 96 rows of 128
columns, then a horizon and a second value for each column) and differ in 7,395 bytes: 7,238 cells and 157 bytes of
the column values. The ground below y 296 is material 11 in the earlier map and 1 in Petz 5's (6,505 cells), and 491
cells along its edge turn from 11 into 13. At x 688 to 1023, y 376 to 631, 110 cells turn from material 8 into 1; at the
top left (x 0 to 279, y 0 to 135) 106 cells turn from 14 into 13 and 6 from 13 into 14, and 20 more from 13 into 1. The
horizon differs in most columns by a few cells, and in columns 12 to 39 (x 96 to 319) by about 300 pixels: Petz 5's
horizon there is 624 to 688, under its pump and trough, the floor map that pushes passing pets down to the pump's base
([the Petz 5 bug](bugs/original/wild-west-pump-pushes-pets-down.md)); the earlier map keeps the street's 328 to 352,
although the earlier pump stands at x 63 to 253 from y 385. What the materials mean is not established here.

The same in both: the props' code apart from the films and depths, the found toy, the tortoise and the tumbleweed, the
host's code and data apart from the slots and the goal number, outdoors and no mice, the world boundary raised by 1000
and widened by 200 on each side, the five sound lists and 57 sounds, the two host LnZs, the icon, the string table and
the LoadInfo (Area_WildWest, id 5008, flags 0x41) ([room data](../../data/rooms/restored-room-data.tsv)). The banner
events (two rows, and one for each host) have the same fields with the sentence written out; the About text is text
instead of string numbers 759 to 761. The backdrop is one 1024 x 768 picture of 8 bits; Petz 5 has 24-bit day and night
pictures and no rain picture.

The prop art is FLH and FLM in the earlier module and SPR in Petz 5's, the same six films (DOOR_X1, PMPH_X1, PUMP_X1,
PUMP_X2, TRGH_X1 and WANT_X1) and Petz 5's HUMMINGBIRD. The poster and the water have the same groups and frame counts,
the trough the same eleven groups of 21 frames; the door's and the handle's groups differ as above
([prop table](../../data/rooms/restored-room-props.tsv)).

### The profile the Wild West needs

- **Reuse as it is:** GetIsIndoor, GetHasMice, GetWorldBoundary, KillTempAlpo, the props' code (Sprite_LocalProp, the
  pump, its handle, water and trough, the door and the poster) with the earlier films, the host's
  SetHostCharacterInfo and KillHostCharacter, the ambient sounds, the sounds and the host LnZs, all with Petz 5's tick
  counts. The port reproduces each body's behaviour, so Petz 5's code generation is no difference for it.
- **A variant:** RunUpdate and MakeHostCharacter without the mini-game gate and the Shell `+1` write, the host check
  every 20 ticks (with Petz 5's goal number 0x2a); RealInitArea with the earlier six ledges; SetAdjRegion with the
  earlier regions 0, 3, 5, 6 and 8; RealFillOnce empty; RealExitArea without the entrance and the hummingbird; the
  door with In, Out, ClosingIn and ClosingOut at depth -50000; the handle with Handle; the poster at depth -55000; the
  pump's parts placed by the earlier offsets; the trough drawn by AlpoSprite::Draw; the constructor without `+694`,
  `+9d8`, `+ae0`, `+21c` and the hummingbird's field; the earlier surface map; banner and About texts read as text.
- **Off:** the Prairie Dog game (RunClicks, the entrance of RealGoToArea and RealExitArea), the hummingbird, the Bird
  Feeder, the night picture and the Shell `+1` write.
- **A blocker for reusing RunUpdate and MakeHostCharacter as they are:** Petz 5's RunUpdate (`1000549f`),
  MakeHostCharacter (`100061a4`) and RunClicks read the mini-game controller's `+14` without testing for the
  controller, which `Area::RealGoToArea` makes only for a room that sets `+9d8`. Without the game a restored room would
  read through a null pointer on its first update, so these need the variants above.
- **Also for stage 4:** `Area::RunUpdate` of Petz 5.exe shows the help notice 0x20b3 ("WildWest Help") by the room's
  name, as for Arabia. The room registers no goal of its own; no code of either module reads the day and night
  controller.

## The Clothes Closet

The earlier game dresses pets in a room of its own, the Clothes Closet. Petz 5 has no such module: its Salon builds the
same executable class, Sprite_CClo ([the Salon's closet](salon-and-clothes-closet.md#the-clothes-closet)).

**The room.** The module has one class of its own, Area_ClothesCloset on DownloadArea, and local copies of the
Sprite_CClo and XDownload tables ([routine table](../../data/rooms/restored-room-routines.tsv)). Its Area table (77
slots, ending at CreateHostCharacter: no host) has two bodies of its own, RealInitArea (`+c4`) and SetAdjRegion
(`+4c`). Everything else is the executable's, so the room has no first fill, no ledge, no Lair and no temporaries, and
it takes Area's answers: indoors, no mice, shell mode 2 (`GetShlMode`), and true for GetMovePetz, GetMoveCase and
GetPetzMenuEnabled. The pets and the Case therefore come along into the room and pets can be out there, as dressing
needs.

- The constructor (GetSprite builds the room inline, 0x918 bytes) clears `g_CClo` and sets no night picture and no
  weather flag. The destructor deletes the closet and clears `g_CClo`.
- RealInitArea runs DownloadArea's, then builds the closet: `PetzNew(0x3d3c)`, the executable's constructor, the
  module's three tables (only their deleting destructor and its two adjustors are the module's own), `g_CClo`,
  `InitCClo(GetNewSessionID(1000), the room's library)` and the Area's `+14`, which moves it inside. Petz 5's Salon
  does the same after adding its tub ledge, with 0x3d34 bytes.
- The earlier `Oberon::InitOberon` (`4c8b70`) loads five rooms by file at start-up, the Family Room, the Adoption
  Center, the Clothes Closet, the Toy Closet and the Editor, and stops the start with an exception when one is
  missing. Petz 5's (`4ccac0`) loads the Family Room, the Adoption Center and the Editor. Every Area is initialized at
  start-up, so the closet exists from the first update in both games.
- SetAdjRegion fills region 3 with thirteen rectangles, region 5 with (780,360)-(920,380) and region 9 with the
  one-pixel (660,345)-(661,346) ([room data](../../data/rooms/restored-room-data.tsv)).

**Sprite_CClo, method by method.** The two executables' tables are the same slot for slot but for AlpoSprite's
GetWordConceptIndex (`+194`). The class's own fields lie under AlpoSprite's end and move by -8 with it: the vbase from
`+3d30` to `+3d28` (the vbtables `??_8Sprite_CClo@@7BHost@@@`, -4 and 0x8fc or 0x8f4), the object from 0x3d3c to 0x3d34
bytes ([the layout table](../../data/rooms/restored-room-layout.tsv)). Of 17 bodies 10 are identical: GetClassID
(0xca), the deleting destructor and its two adjustors, the destructor, RunAlways, RunUpdate, MoveAlpoInside,
KillClotData and NukeClot. RunClicks, GetDropTest and LoadClotData differ by the shell and cursor accessors only.
What changed:

- **The grid** (the constructor): 8 columns of 5 shelf rows, 40 cells, against Petz 5's 5 columns of 3 rows, 15 cells.
- **Its data** (InitCClo): the LoadInfo is "Clothes Closet" (Petz 5: "Salon"), mode 4 in both; the depth is -50000
  (Petz 5: 0); the film is `\Art\Sprites\Area\ClothesCloset\CClo.flm` (Petz 5: `Salon\ClosetButtons.spr`), with the
  bounds taken by group name in Petz 5. The adjectives, the Case's sound list, AddAlpo, `InitHost(0,0,0)` and FixRects
  are the same.
- **The clip and drop rectangle** (FixRects, `+3ce8` or `+3ce0`): ToysA with its bottom 20 lower in the earlier closet,
  the film's SizeA in Petz 5's. Both cut ToysA into the cells (the width divided by columns - 1, plus 1, so the outer
  columns centre on its edges; the height divided by the rows, plus 1) and place the two buttons.
- **The new mark** (Draw): both draw each listed garment's AwayA frame for its shelf row, centred in its cell and
  raised by that row's offset (10, 10, 10, 11 and 12 pixels in both tables), then the buttons. The earlier closet also
  draws the film's NewsA frame of the shelf row over each garment marked new, but not in the first and the last
  column. Petz 5 keeps the mark in the list and draws nothing.

The same in both, so the Salon's description holds for the earlier room with its grid: the list (LoadClotData, every
clothing row of the catalog, ordered by the saved name list, the unlisted ones marked new), its refresh when the
clothes folder changes (RunAlways), taking a garment (RunClicks: a new toy on the cursor, the cell cooling down 14
updates in both games), scrolling (a held button steps every fourth update, from 2 - columns, -6 here, to the rows
divided by the shelf rows, less 1), putting one back (GetDropTest and MoveAlpoInside delete a garment released over the
clip rectangle) and NukeClot, which gathers every garment and hands it to the closet. The earlier Options menu has
three cleanup rows: Cleanup Area (20014), Cleanup Toy Closet (20045, the Toy Closet's NukeToyz) and Cleanup Clothes
Closet (20046, NukeClot); Petz 5's one Cleanup (20014) runs the room's cleanup and then NukeClot. The garment list is
kept under the same two data-file entries in both executables, "Clothes Closet's
ListSize" (4 bytes) and "Clothes Closet's NameInfo" (260 bytes a name), so the Salon and a restored Clothes Closet read
and write one list. The closet plays the Case's sound list `\Art\Sprites\Case\Sounds_Case.txt` in both games.

**Putting clothes on and off.** `Clot::DropOnPet` and the Salon branch of `PetSprite::RunClicks` act only while the
current Area is `GetArea(name)`: "Clothes Closet" in the earlier executable (`4926fe`, `4cdfcd`), "Salon" in Petz 5's
(`496980`, `4d2951`). Petz 5's DropOnPet also accepts only a pet in front of the Case when the point lies inside the
Case. The banner tells the player so: "You must remove clothes in this Closet."

The module's art: the backdrop CLOTHESCLOSET (1024 x 768, 8 bits), the surface map, the icon and the film CCLO (FLH and
FLM): SizeA, ButtA, ButtB, NewsA (five frames, one for each shelf row) and ToysA. Petz 5's CLOSETBUTTONS has the same
groups but NewsA ([prop table](../../data/rooms/restored-room-props.tsv)). The module carries no sound; its sound list
names shared footsteps. The LoadInfo is Area_ClothesCloset, id 5003, flags 5.

### The profile the Clothes Closet needs

- **Reuse as it is:** the port's Sprite_CClo (`web/petz/native-clothes-closet.js`) for the ten identical bodies and the
  three that differ by accessors, the garments (`web/petz/native-garment-sprite.js`), the Salon's closet construction
  without the tub ledge, and the deleting head's `g_CClo` step (`web/petz/native-area-head-deletion.js`).
- **A variant:** the closet with the earlier grid (8 by 5, 40 cells), LoadInfo "Clothes Closet", depth -50000 and the
  CCLO film, FixRects with ToysA lowered by 20 as the clip and drop rectangle, and Draw with the NewsA mark; the room
  with its regions, backdrop, surface map and icon, and the banner and About texts read as text.
- **Blocker:** the port's dressing and undressing (DropOnPet in `web/petz/native-garment-sprite.js` and the pet input
  phase's Salon branch) follow Petz 5.exe and act only in the Salon. The restored room needs them in the room named
  "Clothes Closet" as well, the earlier executable's rule; DropOnPet's Case test is Petz 5's and can stay.
- **Open for stage 6:** the port's wheel, search and kinds strip is placed from the Salon's wardrobe picture and moves
  one column of three garments a notch; in the earlier room a column holds five and the closet fills the backdrop.

## Go To and the room list

Both executables build the Go To menu the same way, `WinMenu::BuildGotoMenu` (`40ae10`, Petz 5 `408db0`), from menu
122 and the Area catalog ([Petz 5's Go To](scene-travel.md#scene-travel-go-to-1)). The earlier menu 122 has rows of its
own for the closets ([room data](../../data/rooms/restored-room-data.tsv)):

| Menu 122 | Rows |
| --- | --- |
| Earlier game | Adoption Center (11000), Clothes Closet (11001), Toy Closet (11002), three separators, Editor (11003), Custom Scenes (11008), separator, Playpen (11018), Desktop (11019), separator, www.petz.com (11020), Petz Publisher (11022), separator, Exit (11021) |
| Petz 5 | the same without Clothes Closet, Toy Closet and Playpen |

**The rule.** BuildGotoMenu gives every row of the template its icon and makes Custom Scenes (0x2b00) a submenu. At the
first separator it notes two places: the home rows go at the separator's index + 1, the travel rows at + 2, both moving
on as rows are inserted. Then it passes twice over the catalog, counting and inserting. A room is left out when its
Area answers GetIsNeeded (the Area slot `+38`, Petz 5 `+c8`: LoadInfo flag 0x04) unless it is the Family Room, and when
its catalog row has flag 0x20. A row with flag 0x40 is a travel row (id 0x2cec + its position, GetIsTravelEnv reads the
same bit), any other a home row (0x2b5c + its position). The menu holds (the work area's height - 350) / 30 scene rows,
half for each group; the rest goes behind More Home Scenes (0x2cea) or More Travel Scenes (0x2ede). Petz 5 adds the
Nursery test of both passes and translates a row's text back before it asks for the icon.

The icon comes from `Oberon::LoadAreaIcon` (`4ca630`, Petz 5 `4ce6c0`): the Area of that name answers it (its
LoadAreaIcon, the module's icon), and a name no Area has goes to the Area named Crib.

**The order.** The start-up scan sorts the Area catalog (`DownloadInfo::LoadAll`, `4b82b7`, Petz 5 `4bbd5a`) with
`_stricmp` of each row's `+2`, which a module's string 1000 fills. For every earlier room that string is the file's
name, so the catalog's order is the alphabetical order of the room names, which is also the file order. The earlier
modules' LoadInfo flags are 0x5 (the Adoption Center, the Clothes Closet, the Editor, the Family Room and the Toy
Closet), 0x1 (the Back Yard, the Beach and the Kitchen), 0x41 (Arabia, the Gypsy Circus, the Snow Scene, the South Seas
Island and the Wild West) and 0x21 (the five transition scenes). With the earlier menu 122 the rule therefore gives
three groups:

- Adoption Center, Clothes Closet, Toy Closet (the template's own rows; the needed rooms are left out of the catalog
  passes);
- Back Yard, Beach, Family Room, Kitchen (home rows 0x2b60 to 0x2b63);
- Arabia, Gypsy Circus, Snow Scene, South Seas Island, Wild West (travel rows 0x2cf1, 0x2cf5, 0x2cf7, 0x2cf8 and
  0x2cf9: a row's id is 0x2b5c or 0x2cec plus its place when it is inserted, in catalog order);

then Editor, Custom Scenes, Playpen, Desktop, www.petz.com, Petz Publisher and Exit with their separators. The five
transition scenes are never rows (flag 0x20). This holds for a work area of 620 pixels or more; below that the travel
group is cut and More Travel Scenes added. It is derived from the bytes, not observed.

**Choosing a row.** Home and travel rows (0x2b5c to 13999) go to `SetAreaByMenuText` (`40b800`, Petz 5 `409900`, the
same body): it appends "Trn" to the row's text and keeps it when `GetArea` finds a room of that name, else it sets the
Area of the row's own name. Choosing Arabia therefore enters ArabiaTrn first
([the transition scenes](#the-transition-scenes)). The fixed rows have arms of their own in the menu command handler
(`4065f0`, Petz 5 `4046b0`), each `SetArea` of a name: the earlier handler has 11000 Adoption Center, 0x2af9 Clothes
Closet, 0x2afa Toy Closet, 0x2afb Editor, 0x2b0a Playpen and 0x2b0b Fullscreen, and Petz 5's lacks the closets and the
Playpen. Both keep arms 0x2b01 to 0x2b09 (Beach, Back Yard, Kitchen, Family Room, Wild West, Arabia, South Seas, Snow
Scene, Circus) that no row of menu 122 sends; in the earlier game two of them name rooms it does not have. The earlier Options menu has Cleanup Area (20014), Cleanup Toy
Closet (20045) and Cleanup Clothes Closet (20046); Petz 5's has one Cleanup (20014).
The port uses one [Cleanup command](../interface/options-windows.md#options-cleanup)
in both room sets, combining the restored closet returns with room cleanup.

### What a restored Go To needs

- The earlier menu 122 as the template and the closet arms 0x2af9 and 0x2afa. The Playpen
  room, its arm 0x2b0a and its row exist already: the port inserts the row into Petz 5's template above Desktop
  ([The Playpen](playpen.md#go-to)). The earlier template has that row itself, so the restored menu needs that
  insertion left out.
- Petz 5's BuildGotoMenu as it is. Its Nursery test leaves the Nursery out of both passes, and the port then adds the Nursery as the last home row of both room sets, under Kitchen here ([Go To](scene-travel.md)).
- **The two places:** `web/petz/native-goto-menu.js` takes them from the first separator's own index, as the bytes do
  (`408f36`: `lea eax, [ebx + 2]`, `lea edx, [eax - 1]`, ebx the row's index from 0). With Petz 5's template, whose
  first separator is row 1, the home rows follow that separator from 0x2b5e. With the earlier template, whose first
  separator is row 3, the same code puts them after the separator that follows the Toy Closet, from 0x2b60, as above,
  so the restored menu needs no change of the builder for its groups. See
  [Go To put the home scenes above their separator](../interface/bugs/port/go-to-put-the-home-scenes-above-their-separator.md).

### Room names in the restored Go To

The earlier game calls two of its travel rooms Gypsy Circus and South Seas Island. The port lists them as Circus and
South Seas in both room sets, in the menu and in More Travel Scenes. A room then has one name and one row whichever
set is in use, and choosing a row asks for the room by the name the row shows. In the restored set the lookup of
CircusTrn and South SeasTrn answers with the earlier Gypsy CircusTrn and South Seas IslandTrn scenes
([`native-restored-area-tables.js`](../../../web/petz/native-restored-area-tables.js)), so each row still plays
its earlier [transition scene](#the-transition-scenes).

The banner and About texts of the two rooms are the earlier game's own. One banner line of the South Seas still says
South Seas Island.

[The menu test](../../../tests/petz/native-goto-menu-order.test.mjs) and
[the More Travel Scenes test](../../../tests/petz/native-goto-scene-list.test.mjs) check the listed names and the
room each chosen row asks for, in both room sets. These are component tests. The menu was not opened in a browser for
them.

## The transition scenes

Before each of its five travel rooms the earlier game shows a short scene of its own: ArabiaTrn, Gypsy CircusTrn, Snow
SceneTrn, South Seas IslandTrn and Wild WestTrn. Go To reaches it through `SetAreaByMenuText`'s preference for a room
named `<name>Trn` ([Go To](#go-to-and-the-room-list)). Petz 5's executable keeps the class the scenes are built on,
TransitionArea (`4b12f0` to `4b1780`), but Petz 5 ships no such module, so the preference never applies there.

**TransitionArea, method by method.** Its own fields are the first-visit flag (`+90c`), the visit's update count
(`+910`), the first and the later length (`+914`, `+918`) and this visit's length (`+91c`); they move by 0x360 like a
room's fields, the XSmartObject head from `+920` to `+c80`. Of its nine bodies six are identical: the constructor (it
marks the first visit), the destructor, RealInitArea (the sound list the module's string 1002 names, the Area added,
SetAdjRegion), LoadToyz and SaveToyz (nothing: the scene keeps no toys) and GetPetzMenuEnabled (false). What changed
([routine table](../../data/rooms/restored-room-routines.tsv)):

- **RunUpdate** counts the visit's updates and, past its length, sets the Area named as the current one less its last
  three letters, "Trn": that is the hand-over to the room. Petz 5 then copies the shell's `+3ef` into the Area's `+68c`
  and hands it to each Lair of the Area (its Lair list, `+680`, through the slot `+2dc`), a step the earlier body
  does not have.
- **RealGoToArea** (the shell and dialog accessors only) takes the length, `+914` on the first visit since the start and
  `+918` after, hides the dialog window, loads the background, moves the cursor in, places and shows the window and
  runs InitTempAlpo. Unlike `Area::RealGoToArea` it moves no Case, no pets and no mice. The room left behind has listed
  its pets (HidePetz) and the scene's exit does not, so the room after the scene moves them in.
- **RealExitArea** runs KillTempAlpo and moves `g_Hart` to the Area named Crib; the earlier body also makes and frees an
  empty vector.

**The five modules.** Each has one class of its own (Area_ArabiaTrn, Area_CircusTrn, Area_SnowSceneTrn,
Area_SouthSeasTrn and Area_WildWestTrn) on TransitionArea, and the five carry the same code but for two immediates.
The Area table is TransitionArea's with two bodies of its own:

- **The constructor** (and GetSprite, which builds the 0x930-byte room inline) gives the first visit 0x38 updates and
  every later visit 0x1c.
- **RunUpdate** runs TransitionArea's and then, once a visit, plays sound `first + (rand() >> 2) % count` through
  PlaySoundIndexMaybe: one of the twelve from 0xf0 in Arabia and the Gypsy Circus, of eighteen from 0xf2 in the Snow
  Scene (its two geese calls left out), of ten from 0xf0 in the South Seas Island and of twenty-five from 0xf0 in the
  Wild West.
- **RealExitArea** clears the sound's flag and runs TransitionArea's.

**What the scene shows and plays.** A backdrop of its own (ARABIATRN, CIRCUSTRN, SNOWSCENETRN, SOUTHSEASTRN and
WILDWESTTRN, 1024 x 768 in 8 bits), one surface map shared by all five, the cursor and one sound. Its About text reads
"Going to Arabia.", "Going to the Circus.", "Going to the SnowScene.", "Going to the South Seas." or "Going to the Wild
West."; its banner rows are placeholders ("This should never appear!", "This shouldn't show up!", and in the Wild West
the Kitchen's sentence about the cabinets), whether any is shown is not established. Every sound the Arabia, Snow
Scene, South Seas Island and Wild West scenes carry is the room's own byte for byte (13, 20, 10 and 25 WAV); the Gypsy
Circus scene carries seven of the room's twelve and five organ pieces with the room's names and lengths but other
recordings ([room data](../../data/rooms/restored-room-data.tsv)). Their LoadInfo flags are 0x21.

**The length.** RunUpdate counts updates: 0x38 (56) and 0x1c (28) are 4 and 2 seconds of the earlier game's clock of
14 updates a second ([tick counts](#tick-counts)). Petz 5 has no count of its own here, so by the settled rule they are
multiplied by 10/7: 80 and 40 updates at the port's 20 a second, the same 4 and 2 seconds. With the earlier counts as
they are the scenes would last 2.8 and 1.4 seconds.

**Flag 0x20.** Besides keeping the scenes out of the Go To passes and the More Scenes lists, the flag stops a close of
the main window: the earlier window procedure returns without closing while the current Area has it (`405678`), and
Petz 5 asks its close question (0x20b7) first and then returns without closing on Yes in such an Area (`4052b2`).

### What the restored transition scenes need

- **Port from Petz 5.exe:** TransitionArea, whose bodies are the earlier ones (six identical, RealGoToArea and
  RealExitArea different by accessors). The port has no TransitionArea yet (only a comment of
  `web/petz/native-area-activation.js` names its RealGoToArea), so stage 5 ports the class whole.
- **Reuse as it is:** SetAreaByMenuText's Trn preference and the close rule of flag 0x20, which the port already runs.
- **New:** the five modules' class with its RunUpdate (the one sound a visit) and RealExitArea, the lengths 80 and 40,
  the backdrops, the shared surface map and the sounds (only the circus organs are not in the room's module).
- **A choice:** RunUpdate with or without Petz 5's Lair phase step; a scene has no Lair, so neither is established to
  matter.

## The Toy Closet

Only the earlier game has it: the room Toy Closet.env and the executable's class Sprite_TClo (`4e3960` onward), which
Petz 5.exe no longer carries. Sprite_TClo was written from the same source as the clothes closet: compared with the
earlier executable's Sprite_CClo method by method it differs in a few values and one rule, and the linker even folded
four of its bodies into Sprite_CClo's ([routine table](../../data/rooms/restored-room-routines.tsv)). This section is
the description a port works from; the parts that are the clothes closet's are described in
[the Clothes Closet](#the-clothes-closet) and [the Salon's closet](salon-and-clothes-closet.md#the-clothes-closet).

**The room.** Area_ToyCloset on DownloadArea, with local copies of the Sprite_TClo, Ledge and XDownload tables. Its Area
table has three bodies of its own: RealInitArea (`+c4`), SetAdjRegion (`+4c`) and GetShlMode (`+e4`), which answers
shell mode 1 where the Clothes Closet takes Area's 2. Everything else is the executable's, as in the Clothes Closet:
indoors, no mice, no first fill, no temporaries, and the pets, the Case and the Petz menu move along.

- RealInitArea adds one ledge, (600,300)-(715,305) with both flags, then builds the closet like the Clothes Closet's:
  `PetzNew(0x3d3c)`, the executable's constructor, the module's tables, `g_TClo`, `InitTClo(GetNewSessionID(1000), the
  room's library)` and the Area's `+14`. The destructor deletes it and clears `g_TClo`. The start-up loads the room as a
  fixed one ([the Clothes Closet](#the-clothes-closet)).
- SetAdjRegion fills region 3 with seventeen rectangles and region 5 with (900,380)-(1020,430)
  ([room data](../../data/rooms/restored-room-data.tsv)).
- Shell mode 1: the shell's banner sprite shows a banner row of kind 3 only in mode 1 (kind 1 only in mode 2, kind 2
  only in mode 0) and narrows banners by 36 pixels in modes 0 and 1 (`BannerSprite::GetCanIShowThis` `4aef30`,
  `GetNewPointSize` `4af010`). Its other uses were not followed.

**Sprite_TClo against Sprite_CClo** (both in the earlier executable):

- **Shared bodies:** RunClicks, RunUpdate, GetDropTest and KillToyzData are Sprite_CClo's own (one address each).
- **Identical:** FixRects and the two adjustors: ToysA cut into the 8 by 5 cells, the clip and drop rectangle ToysA
  with its bottom 20 lower, the two buttons.
- **Its own tables and destructor:** the constructor (the same grid of 8 columns of 5 shelf rows, 40 cells, 0x3d3c
  bytes, vbase `+3d30`), the destructor and the deleting destructor.
- **Values:** GetClassID answers 0xd2 (0xca); InitTClo loads LoadInfo "Toy Closet" (mode 4) and
  `\Art\Sprites\Area\ToyCloset\TClo.flm`; Draw raises the thumbnails by 7, 8, 10, 10 and 10 pixels by shelf row (the
  clothes closet 10, 10, 10, 11 and 12); RunAlways rebuilds with LoadToyzData.
- **MoveAlpoInside** takes back a sprite answering GetIsToyz (`+20`) where the clothes closet asks GetIsClot (`+24`).
- **LoadToyzData** is LoadClotData with the options "Toy Closet's ListSize" and "Toy Closet's NameInfo" and the
  clothing test reversed (`4e4bdf`: `jne` where LoadClotData has `je`).
- **NukeToyz** gathers every toy (ToyzMatch) and hands to the closet's Host (`+14`, which deletes it) each whose
  adjective 4 is -1 (GetAdjValue, `+18c`) and that holds no pet (GetContainsPet, `+214`).

**How toys are listed.** The start-up scan reads every `\Resource\Toyz\*.toy` and `\Resource\Clothes\*.clo` into one
catalog, `s_DownloadedToyz`, a row for each LoadInfo record, and sorts it by descending id (the comparator `4b8390`).
LoadToyzData, which RunAlways runs when the refresh byte is set (at the first update and when `\Resource\Toyz` changes),
takes each row with LoadInfo flag 0x02 that is not clothing (IsClothingSpec: an id of 15000 or more). The saved list (a
260-byte path for each row, under the two data-file entries) only sorts them: the first half, rounded up, of the rows
already in the list, then the rows not in it, each appended to the list and marked new unless the row has flag 0x01,
then the rest of the known rows, all in catalog order. The list is saved back and never pruned. Each row's thumbnail
is its module's filmstrip (a type 3 download), drawn by its AwayA frame for the shelf row. The scroll starts in the
middle, at (rows / 5) / 2 - 4, so new rows show first.

**Scrolling and taking.** As the clothes closet (the shared RunClicks): no paging; the two buttons, held, step one
column every fourth update, from 2 - columns (-6) to rows / 5 - 1, with the Case's button sound; a press on a cell that
is not cooling down loads the row's module as a new toy (a type 2 download) onto the cursor, the cell then cools down
for 14 updates, and the row stays: the closet is an endless supply.

**To the Supply Case.** The banner says "Drag a new toy from the Toy Closet to an empty space on your Supply Case." and
"Bring the new toyz in your Supply Case to other Play Scenes."; the Supply Case is the Carrying Case. Once released the
toy is no longer the closet's: over the Case, `Sprite_Case::MoveAlpoInside` (`4dc840`) gives it to a slot holding a
matching container, else to the nearest empty slot by the distance from the slot's centre (read in the decompilation,
not pinned), and the Case keeps and carries it as any toy. Released over the closet's clip rectangle (GetDropTest
answers 2) it is deleted; elsewhere it stays in the room as a toy of the room. The closet writes nothing for a toy
taken; only LoadToyzData writes the saved list.

**Which toys are offered.** Of the earlier game's 145 toy modules (175 LoadInfo records) 101 have one record with flag
0x02; those 101 rows are the closet's. The others are things the rooms and hosts hand out or that a toy makes: the
treat boxes' treats, balloons, butterflies and beetles, message bottles, shells, doubloons and gems, the seeds' flowers,
the Desert Tortoise, the Hermit Crab and the like (69 records with flag 0x01 alone, 5 with no flag). The installation's
Toyz folder also holds `petza.toy`, an outside patch's module without a LoadInfo, which the game does not list.
Petz 5 has the same 145 modules with the same records and twelve more (157 modules, 189 records), and 123 records with
flag 0x02: the earlier 101, twelve shared records Petz 5 newly flags (the Arrowhead, the Driftwood, the Fish Bone, the
Fossil, four shells, the Hair Ball, the Hermit Crab, the Longhorn Skull and the Rattlesnake Tail) and ten of its own
modules (the Bacon Treat Box, the Bird Feeder, both Night Lights, the Enchanted and the Haunted Box, the Nest Bed, the
Scarecrow Ragdoll, the Spider Snacks Box and the Unicorn). The Sponge, the Towel and the two new boxes' treats have flag
0x01 alone. Four shared records have other ids in Petz 5 (Cheese Crumb, Surprise Lid, Bubble Maker, Bubble), which
moves them in the order by id.

**Stored options, sounds and art.** "Toy Closet's ListSize" and "Toy Closet's NameInfo" in the data file (CDataFile);
the Case's sound list; the film TCLO (SizeA, ButtA, ButtB, NewsA of five frames and ToysA, [prop
table](../../data/rooms/restored-room-props.tsv)), the backdrop TOYCLOSET (1024 x 768, 8 bits), the surface map and
the icon; no sound of its own. The LoadInfo is Area_ToyCloset, id 5006, flags 5. Cleanup Toy Closet (20045) runs
NukeToyz; Go To reaches the room through its own row and arm, 0x2afa ([Go To](#go-to-and-the-room-list)).

**The fields** (earlier offsets; the same as the clothes closet's, 8 higher than Petz 5's Sprite_CClo):

| Field | Meaning |
| --- | --- |
| `+3c68`, `+3c78` | the two buttons' rectangles (ButtA, ButtB) |
| `+3c88`..`+3c99` | the buttons' state: held counts, frames and flags |
| `+3ca0` | a vector the constructor clears (its use not followed) |
| `+3cac` | the listed rows (LoadInfo, 0x430 bytes each) |
| `+3cb8` | the new marks, a byte for each row |
| `+3cc4` | the thumbnails, a filmstrip for each row |
| `+3cd0` | the refresh byte |
| `+3cd4` | the scroll column |
| `+3cd8` | the cell area (ToysA moved by the draw rectangle) |
| `+3ce8` | the clip and drop rectangle |
| `+3cf8`, `+3cfc` | the columns and shelf rows (8, 5) |
| `+3d00`, `+3d04` | the cell width and height |
| `+3d08` | the cell rectangles (40) |
| `+3d14` | the cells' cooldowns |
| `+3d20` | the ids of the toys taken back (a list nothing reads) |
| `+3d30` | the XSmartObject virtual base |

### What a port of the Toy Closet needs

- **New code:** a toy closet built on the port's Sprite_CClo (`web/petz/native-clothes-closet.js`) with the class id
  0xd2, LoadInfo "Toy Closet", the TCLO film, the original 8 by 5 grid, the lowered ToysA as clip and drop rectangle, the original NewsA
  mark, the row offsets 7, 8, 10, 10 and 10, the reversed clothing test, the toy test of MoveAlpoInside, NukeToyz and
  the two options; the room with its ledge, regions, shell mode 1, backdrop and texts; the Options row and the Go To
  arm. The Case's own drop needs nothing new.
- **Three toy classes:** in the earlier executable the basket, the present and the 3D toy treat a toy leaving the Toy
  Closet's Host like one leaving the Case's (RemInHostExtraCode, `g_TClo`); Petz 5's keep only the 3D toy's test of
  the clothes closet (`g_CClo`). The port's bodies of those three need the Toy Closet's Host as well.
- **The decided offer** (what the earlier game offers and every toy Petz 5 added) touches the rule's flag 0x02, the
  only test that chooses a toy. Read from the catalog the port has (Petz 5's flags) the rule gives the earlier 101,
  the twelve shared records Petz 5 newly flags, which the earlier closet does not offer, and ten of the twelve added
  modules, without the Sponge and the Towel. The decided offer needs the earlier flag for the 145 shared modules (the
  101 rows) and, for the twelve added modules, either their own flag (ten) or a rule that also takes the Sponge and the
  Towel; the treat records of the new boxes stay out like the earlier boxes' treats. The new mark (flag 0x01 clear)
  marks no stock toy of either game. Reframed omits the badge in the Toy Closet. The Sunflower Seeds box has a
  padded top-shelf image with stray pixels across its upper edge. The closet uses the next shelf-sized view for drawing and picking it up.
- **Open for stage 7:** what the port's Case does with a toy dropped from the closet was not compared with the earlier
  Case; shell mode 1 beyond the banners.

## Tick counts

Both executables drive the world alike, and both ask for at most 20 updates a second:

- **The timer.** Once `PetzApp::Init` succeeds, the start-up routine (`404116`, Petz 5 `4022a8`) asks for the shell
  window's timer 1003 every 50 ms without a timer procedure, and `PetzApp::Run` (`404db0`, Petz 5 `402e70`) asks for
  it again. The only other SetTimer call is the expandable menu's 300 ms timer 0x107e. Neither executable imports
  timeSetEvent, timeBeginPeriod or a waitable timer.
- **One update a message.** The window procedure hands a WM_TIMER 1003 of the shell window, while the main window is
  visible, to the timer handler (`406160`, Petz 5 `404310`). Unless a transition runs or a dialog holds frames back,
  the handler calls `PetzApp::DoDrawFrame` once, and `PetModule::DoDrawFrame` (`4ed230`, Petz 5 `4f3550`) adds one to
  the shell tick (`+360`, Petz 5 `+368`). Fast mode (Shell `+9`, Petz 5 `+b`) posts one more WM_TIMER 1003 only when
  PeekMessage finds the queue empty. There is no frame limiter and no catch-up by elapsed time.

The earlier game's code nevertheless counts 14 updates to a second. `CharacterSprite::GetSecondsSinceFrame` divides
the ticks by 14 (`4b03b0`; Petz 5's `4b5fa0` by 20). The mouse's once-a-second step runs when the tick is a multiple
of 14 (Petz 5: 20), the check for a pet coming out tests for tick 1 or 56 and for tick 14 (1 or 80, 20), and its
countdown is reloaded with 30 to 59 or 2 to 9 seconds of 14 ticks (of 20). Wherever Petz 5 reworked a count of seconds
it multiplied it by 10/7, and every count that differs between a finished pair of rooms is in that proportion: the
bird song every 14 ticks against 20; the Kitchen's hum every 14, 140, 350, 2520 and 35 ticks against 20, 200, 500,
3600 and 50, and the sink's drip 140 + r%70 against 200 + r%100; the Back Yard's update every 14 ticks, its loops 112
and 154, the first flower check 1680 and the blinds' 140 and 420 against 20, 160, 220, 2400, 200 and 600; the Beach's
clouds after 140 + r%140 ticks, its plane after 420 + r%420 and 1386 + r%1386 and its surf and gulls after 84, 126 or
182 against 200 + r%200, 600 + r%600, 1980 + r%1980 and 120, 180 or 260; the Adoption Center's step every 14 ticks and
its timer of 1680 against 20 and 2400; the Gypsy Circus's host and sound checks every 14 ticks and its pump's wait of
14 against 20 and 20; the South Seas Island's host check and ambient sounds every 14 ticks against 20; the Snow
Scene's step every 14 ticks and its ambient sounds after 112 and 140 against 20, 160 and 200; Arabia's host check and
street sounds every 14 ticks against 20; the Wild West's host check, ambient sounds and pump every 14 ticks against 20.

Some room timers are computed with address arithmetic (times 7 and 2, or times 5 and 4), which a skeleton does not
count: the Family Room fire's next crackle, `rand2(15, 30)` seconds after it is lit and after each crackle, the Back
Yard's next flower check, `rand2(30, 200)` seconds after each check, the Beach's waves, the first `5 + r%10` seconds
after the room is entered and the next `10 or 20 + r%20` seconds after each, and the countdown to the next pet coming
out, `r%5 + 15` seconds, that entering the Adoption Center sets. The fire was rescaled too.

Some counts kept their value. The shell constructor's first countdown to a pet coming out is `(r % 10 + 15)` ֳ— 14
ticks in both executables (`474ac9`, Petz 5 `478e74`), although Petz 5 reloads the countdown in 20ths. The fire plays
its lighting sound 8 ticks after it is lit in both, the Gypsy Circus, the South Seas Island and the Snow Scene make
their first host only once the shell tick is past 50 in both, and the Snow Scene's smoke steps its film every 3 ticks
in both. Counts that are not time stayed as well: the frame counts of the films
([prop table](../../data/rooms/restored-room-props.tsv)), the draws and the sound numbers.

What rate the earlier game reached on the machines of its time is not in the bytes: its timer allows 20 updates a
second, its own clock says 14.

**Recommendation.** The port runs logic at Petz 5's 20 updates a second. A restored room should give each timer the
seconds the earlier game's own clock gives it, which are the seconds Petz 5's rescaled counts keep:

- where Petz 5's routine has the rescaled count, the restored room uses Petz 5's count (the earlier count ֳ— 10/7);
- where only the earlier routine has a count of seconds, the count is multiplied by 10/7 (the earlier counts of
  seconds are multiples of 7, so the product is exact): the one found so far, the Snow Scene's geese flight 28 ticks
  after their call, becomes 40;
- counts that neither game treats as seconds stay as they are (the fire's 8 ticks, the shell's first countdown, the
  hosts' tick 50, frames and draws).

With the earlier counts as they are, every timer of a restored room would run 10/7 as fast as the earlier game's
clock means. The profiles on this page follow the recommendation. `tests/petz/test_native_restored_tick_rate_source.py`
pins the timers, the dispatch, the tick, both conversions to seconds, the engine counts named here and the room timers
computed with address arithmetic.

## A room without a night picture

Read from Petz 5's code, the gates pinned from the bytes by the Family Room test:

- `DownloadArea::LoadBackground` (`4b0390`) loads the night picture only when the room sets `+694` and the dusk
  picture only when it sets `+6a9`; the day picture is always loaded and given to the stage.
- `Area::RealGoToArea` (`4aefd0`) makes the day and night controller only with `+694`; otherwise it sets the day phase.
  `Area::RunUpdate` (`4addf0`) runs the day and night step only with `+694` and a controller.
- The picture selector (`4ada10`) keeps the current picture when the night or dusk picture of a phase is missing.

So a room whose constructor sets neither flag stays in the day with its one picture, as long as its own code does not
read the controller; Petz 5's Snow Scene reads it without testing for it ([the Snow Scene](#the-snow-scene)). The
bitmap decoder of `Petz5Filmstrip::LoadBMP` (`439c30`) reads 8-bit bitmaps with their palette as well as 16, 24 and
32 bits (read in the decompilation, not pinned). The port converts every picture when it is imported, so an 8-bit
backdrop would arrive as any other converted picture; how it then draws is not established here.

## What the module platform would need

The port's area module platform (`web/petz/native-area-module-platform.js`) admits exactly sixteen modules, by
container name and SHA-256, chooses each room's initialization by its row, and answers every room's GetDLLVersion with
0x44000004. Each room's tables are recognised by the Petz 5 module hash and the Petz 5 table addresses
(`native-family-room-construction.js`, `native-alpo-sprite-tables.js`). A second set of modules would need container
names of its own (most earlier rooms share Petz 5's file names; Gypsy Circus and South Seas Island are Circus and South
Seas there), its own rows with their hashes and table addresses,
initialization by the restored profile, each module's own version (0x44000007 for each earlier room compared so
far), and its tables registered with every dispatcher that tests a table, as for any new room class
([rooms in general](rooms.md#what-every-room-answers)). Nothing of this is changed.

## Verification limits

- The comparison reads bytes only; no routine was run in either game. The source tests need `PETZ_GAME_DIR` and
  `PETZ4_GAME_DIR` and skip without them.
- A skeleton does not compare branch conditions, register use or the scale factors of address arithmetic. A routine
  classified as changed by interface is the same steps by its calls, immediates and fields, and by reading; that is
  not a proof of equal control flow. The tick counts the compared rooms compute with address arithmetic were found by
  a scan for the multiplications by 7 and by 5 and are pinned by the tick-rate test.
- The layout rules are proven value by value where an exported body of both executables uses the value; the room's
  own fields, vbases and object sizes come from the modules' own tables, vbtables and constructors.
- A switch table's entries are not compared: a listing names it by its entry count. The Kitchen's and the Back
  Yard's GetSprite tables were read: both send selector 0 to the room and 1 to 4 to the XDownload.
- The region rectangles of the room data were read from the listings; the tests pin their values as the immediates
  of SetAdjRegion, not as rectangles.
- The texts behind string numbers 121 to 126, 131 to 138, 145 to 147, 154, 159 to 163, 165 to 168, 171 to 174, 703
  to 707, 709 to 720, 733 to 743, 748 to 755 and 759 to 761 are not compared.
- The Wild West's outline compares the calls in order and the sets of values, not how often a value is used nor any
  branch; an outline that is equal establishes the same calls and values under another code generation, not equal
  control flow. Where a call goes through a register loaded on another path, the outline keeps the register, as the
  skeleton does.
- A goal's number is read as its place among the goal constructors that `SBehaviorRegistry::RegisterDefaultGoals`
  calls, each of which reads its name from the goal name table; that RegisterGoal numbers them in that order is read
  in its body, not observed.
- The Snow Scene's plans 0x36 and 0x23 are taken to be Petz 5's 0x35 and 0x22 because the code around them and the
  scripts are the same; the plan registry (`RegisterDefaultPlans`) was not read. The executable's Sprite_Snow, which
  Petz 5's Snow Scene builds, was not compared with the earlier module's.
- What the Ledge flags, Shell `+1`, the cabinet Host state 2, the region numbers and the surface materials 2 and 13
  mean is not established here.
- The earlier executable's scheduling and counts are read from the file as installed, an unpacked executable whose
  packed original beside it cannot be compared byte for byte; that the routines read are unpatched is not
  established.
- An executable class is compared with its calls named by the exports; where the linker folded several exports into
  one body the listing takes the first name in sorted order, and a call to a body neither executable exports is only
  `code`, so the comparison does not tell which such body is called.
- The earlier Go To menu, its three groups and its row ids are derived from menu 122, BuildGotoMenu's rule, the
  catalog sort and the modules' flags; the menu was not displayed. The insert places, which the port follows, are read
  from the bytes of `408db0` (`408f36`), not observed in a running Petz 5.
- Whether a transition scene shows a banner, what shell mode 1 changes beyond the banners, and what the Case does with
  a toy dropped from the Toy Closet (`Sprite_Case::MoveAlpoInside`, read in the decompilation) are not established.
- The toys the Toy Closet offers are counted from resource 10/1003 of each installed toy module. All of them have flag
  0x01, which Petz 5's start-up scan requires of a row unless a shell setting admits the others (as the port's parser
  `web/petz/native-breed-load-info.js` reads it); the earlier parser was not read.
- Nothing was observed in a running earlier game.

Evidence: `tests/petz/test_native_restored_family_room_source.py`, `tests/petz/test_native_restored_kitchen_source.py`,
`tests/petz/test_native_restored_back_yard_source.py`, `tests/petz/test_native_restored_beach_source.py`,
`tests/petz/test_native_restored_adoption_center_source.py`, `tests/petz/test_native_restored_gypsy_circus_source.py`,
`tests/petz/test_native_restored_south_seas_island_source.py`, `tests/petz/test_native_restored_snow_scene_source.py`,
`tests/petz/test_native_restored_arabia_source.py`, `tests/petz/test_native_restored_wild_west_source.py`,
`tests/petz/test_native_restored_clothes_closet_source.py`, `tests/petz/test_native_restored_goto_menu_source.py`,
`tests/petz/test_native_restored_transition_scenes_source.py`, `tests/petz/test_native_restored_toy_closet_source.py` and
`tests/petz/test_native_restored_tick_rate_source.py`.

## Bugs

- [Restored Adopt Now lettering was white](bugs/port/restored-adoption-button-caption-color.md)
