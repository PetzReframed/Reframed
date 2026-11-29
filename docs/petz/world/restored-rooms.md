# Restored rooms: the earlier game's rooms against Petz 5's

[Documentation](../../README.md) | [World](README.md)

What is established about running the rooms of the earlier game (Petz 4) on the port's Petz 5 room code: each
routine of a room module paired with its Petz 5 namesake and classified from the bytes, the room's data and its prop
art, and the profile a room would need. It also answers how Petz 5 treats a room without a night picture and what the
port's module platform would need for a second set of modules.

Nothing here changes the game. So far the Family Room is done completely; the Kitchen, the Back Yard and the Beach are
not compared yet.

## How a routine is compared

`tests/petz/restored_room_source.py` lists a routine of each module with Capstone and replaces every module address by
what it names: an import by the exported name of its ordinal, a string by its text, a table by its class and member
offset, another routine of the module by its pairing name, a branch inside the routine by the rank of its target. The
earlier listing is then translated by layout rules that the test proves from both executables
([the layout table](../../data/rooms/restored-room-layout.tsv)). A routine is **identical** when the two listings are
then equal. Otherwise both are reduced to a skeleton (the calls in their order, the immediates and the field
displacements, each counted), and the exact differences of the two skeletons are the **change** the test pins.

The layout of the engine classes moved between the two games:

- **Area.** Petz 5 added 8 or 12 bytes below the earlier `+684`, and 0x458 bytes before the XSound sub-object (among
  them the day, night and dusk pictures, their names and the day and night phase that `LoadBackground` uses). The XSound and BannerAble sub-objects move by 0x464, the SurfaceMap and
  the room's own fields by 0x360. The Area table is ordered differently: the earlier `+4c` (SetAdjRegion), `+9c`
  (GetHasMice), `+c4` (RealInitArea), `+110` (InitTempAlpo) and `+114` (KillTempAlpo) are Petz 5's `+f4`, `+e8`,
  `+30`, `+8c` and `+90`. Petz 5 adds `CheckForMiniGameStart`.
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
initialization by the restored profile, each module's own version (0x44000007 for the earlier Family Room), and its
tables registered with every dispatcher that tests a table, as for any new room class
([rooms in general](rooms.md#what-every-room-answers)). Nothing of this is changed.

## Verification limits

- The comparison reads bytes only; no routine was run in either game. The source test needs `PETZ_GAME_DIR` and
  `PETZ4_GAME_DIR` and skips without them.
- A skeleton does not compare branch conditions or register use. A routine classified as changed by interface is the
  same steps by its calls, immediates and fields, and by reading; that is not a proof of equal control flow.
- The layout rules are proven value by value where an exported body of both executables uses the value; the room's
  own fields, vbases and object sizes come from the modules' own tables and vbtables.
- The texts behind string numbers 145 to 147 and 733 to 735 are not compared.
- Nothing was observed in a running earlier game.

Evidence: `tests/petz/test_native_restored_family_room_source.py`.
