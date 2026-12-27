# Fantasy Castle and the Haunted Mansion

[Documentation](../../README.md) | [World](README.md)

The Fantasy Castle and Haunted Mansion rooms: their objects, hosts, hourly gifts and species variants.

## Fantasy Castle

`Fantasy Castle.env` is listed by Go To after the Family Room and the port
travels there and back with real input in both runtimes, with and without the
Family Room's pets (`+40` is `4cfdb0`, so `MovePetz` takes them along).

**Bundle and catalog.** Packet `fantasyCastle`
(`native_fantasy_castle_resource_packet`) carries all 15 data resources of the
module and, from `Petz 5 Rez.dll`, the knight strips `KNIGHT_ARM` and
`KNIGHT_HEAD` (loaded as `\Art\Sprites\MiniGames\Knight_Arm.spr` and
`Knight_Head.spr`). `MagicBook.spr` is 5,156,992 bytes, over the default
per-resource budget, so the packet passes its own `max_resource_bytes` /
`max_total_bytes` (5,156,992 / 10,557,033). The packet is optional like the
other scene packets. Three parts of it are never used in the castle: the night
backdrop `FANTASYCASTLEN` (2.4 MB; the constructor clears `+694`, so
DownloadArea never names `n.bmp`; see
[quirks](../original-game/quirks-world-and-interface.md#the-fantasy-castle-never-shows-its-night-backdrop)), and the
two host LnZs with their banner files (about 35 KB; the castle makes no host).
They travel anyway, as the packet carries the module's whole data closure.

**Construction (`100021a0`).** `GetSprite` (`10002f00`) allocates `0xca8`
bytes; selectors 1 to 4 return the secondary XDownload (`5494`). Tables: root
`5328`, `+ae8` `531c`, `+c18` `530c`, virtual base `52fc`, vbtable `5488` (`-4`,
`0xc98`), reference head `+c9c`, the host XTSmartPtr<AlpoSprite> at `+c70`
(table `5478`, pointer `+c7c`) and the toy XTSmartPtr<ToySprite> at `+c8c`
(table `5464`, pointer `+c98`), both releasing links like Arabia's. It clears
`+694` (no day and night), `+c80`, `+c6c` and `+21c`, and sets the mini-game flag
`+9d8` with type `+ae0 = 7`.

**Area slots.** Own bodies: `+0` RunClicks `10002bf0`, `+8` RunUpdate
`10002cd0`, `+1c` RealFillOnce `10002be0` (`ret 8`: no first-visit toys), `+78`
RealGoToArea `10002a50`, `+7c` RealExitArea `100027b0`, `+8c` InitTempAlpo
`10002400`, `+90` KillTempAlpo `100026f0`, `+cc` true (indoor), `+f4`
SetAdjRegion `10002a00` (region `+d0` gets `[75,550,950,650]`) and `+f8`
SetHostCharacterInfo `10002970`. `+30` (`100027a0`) is a jump to
DownloadArea::RealInitArea `4b0060`, so there are no ledges or lairs; `+e4` and
`+e8` stay false and `+f0` stays `Area::GetWorldBoundary`. The table ends at
`+134` (see [Scene host characters](hosts.md#scene-host-characters-1)).

- **InitTempAlpo:** the fill rectangle (top `max(bottom-250, horizon at the
  centre)`) deflated by 50 (`10003160`), then by Shell `+278`: 0 (Catz) loads
  `\Resource\Toyz\Cat Night Light.toy` with `DLLNew(2, path, 0)` into the toy
  link, runs `+2d8(1, 0)`, places it at a random point and moves it into the
  scene; 1 (Dogz) asks `InitFillToyz("Unicorn", 0, point)` and keeps the result
  in the link; 2 (Petz 5) makes one draw and takes the Unicorn when it is odd,
  the Cat Night Light otherwise. Points draw x first. **KillTempAlpo** deletes
  the toy (`+6c(1)`) only while the castle itself hosts it, as Arabia does.
- **RealGoToArea:** `Area::RealGoToArea` `4aefd0`, then, with `+9d8` set, the
  knight into Area `+21c`: `Sprite_Armor` (`0x3c7c` bytes, a subclass of the EXE
  `Sprite_AreaHost` `4204e0`; tables `4cc0/4c8c/4c7c/4c6c`) with
  `+2dc(GetNewSessionID(4000), library)`. Then the spell book into `+c6c`:
  `Sprite_SpellBook` (`0x3c6c`, built inline, tables `500c/4fd8/4fc8/4fb8`)
  with `+2d8(GetNewSessionID(4000), library)`.
- **RealExitArea:** deletes the book through slot 0, then DownloadArea
  `4b0d50`; `Area` `4af3c0` deletes `+21c`.
- **RunClicks:** `Host::RunClicks`, the knight hidden (`+2d8(0)`) while the
  mini-game runs and shown otherwise, then `CheckForMiniGameStart` with the knight
  rectangle `[765,50,825,300]`; when it starts a game the book plays "magicBookopen" and
  `StartMiniGame` makes Mr Knight (type 7, see
  [Mr Knight](mini-games.md#mr-knight-the-fantasy-castles-rock-paper-scissors-game)).
- **RunUpdate:** Shell `+1` cleared, `Area::RunUpdate`, then, while the
  mini-game is idle and once the book's strip has played out, "magicBookclose"
  goes on to "magicBookclosestill", which stays, and any other group goes to
  "magicBookclose". There is no host call and there are no ambient sounds.
- **First visit:** the "FantCast Help" notice ("Click on the Knight to play the
  mini-game.").

**Sprites.** `native-fantasy-castle-props.js` ports the four classes as scene
props (kinds `fcarmor`, `fcarm`, `fcknight`, `fcbook`). The knight is an
invisible container: its Init (`10001bd0`) builds KnightHostArm (`0x3c74`,
tables `4978/4944/4934/4924`, LoadInfo "KnightHostArm", group "reststill")
into `+3c68` and KnightHostHead (`0x3c74`, tables `4600/45cc/45bc/45ac`,
"KnightHostHead", "AsleepHoldstill") into `+3c6c`, each with a new session id;
its own id is not used and it is never added to the scene. Its Draw
(`10001e10`) draws nothing, its SetVisible (`10001e20`) writes `+3c60` of all
three, its Host RunUpdate is `AlpoSprite::RunUpdate`, and its destructor deletes
both parts. The parts draw only while `+3c60` is set (layer -40000); the book
draws through `AlpoSprite::Draw` (layer -50000, `MagicBook.spr`, first group
"magicBookclosestill"). The parts' and the book's Host RunUpdates are
`AlpoSprite::RunUpdate`, then `+1f8`. The parts' second Inits (`10001840`,
`100013e0`, null library) are only in their tables; the book's own
constructor (`10001e50`) and its play-group helper (`10002130`) are referenced
by nothing.

**Port additions.** The castle's deleting head (`100031e0` -> `100022d0`) is
routed in `native-area-head-deletion.js`: it deletes the book, then unlinks
the toy and host links.

**The night lights.** The Cat Night Light (`Sprite_Cloc_C2`) and the Haunted
Mansion's Paw Night Light (`Sprite_Cloc_P1`) are ported in
`native-toy-night-light.js` and ride in the Family Room toy packet (both
modules and their data, about 0.29 MB). Both modules hold the same code; only
the strip name (`Cloc_C2`, `Cloc_P1`) and the light groups (`catlight...`,
`pawlight...`) differ, and the Paw Night Light's bodies from `+2a8` on sit
`0x10` later. GetSprite (`10001c70`, Paw `10001c80`) allocates `0x3cac` bytes
and runs the EXE `Sprite_Cloc` constructor (`495be0`, the Cuckoo Clock's
class, kind `clock` in the port) before the module tables (root `34d0`, Host
`349c`, `+364c` `348c`, head `347c`, vbtables `37c8`/`37c0`, the XSmartObject
head at `+3ca0`); selectors 1 to 4 return the XDownload with table `380c`. The
constructor clears `+3c78..+3c7c`, `+3c80` and `+3c98` and sets `+3c94`.
Module bodies (Cat Night Light addresses):

- **InitToyResources `+2e0` (`100012e0`):** the generic ToySprite steps with the
  fixed name `Cloc_C2`: `\Art\Sprites\Toyz\Cloc_C2\Cloc_C2.spr` and
  `Cloc_C2_Away.spr` (module Petz 5Filmstrip tables `37f8`/`37d4`), then
  `Sounds_Cloc_C2.txt` and `BEvent_Cloc_C2.txt`. The sound list names
  `cuckoo1.wav`, `ckhook1..3.wav` and `tick.wav` under the light's own folder,
  but the module carries no WAV resources.
- **InitToy `+2e4` (`100014f0`):** on the first initialization adjectives
  2 = 8, 6 = 9, 7 = 12, 8 = 100, 9 = 90..100, 10 = 28..32 and 26 = 15..25 (the
  Cuckoo Clock's values); then `+3c78` = the "HangingA" index and
  `Sprite_Cloc::InitToyExtraCode` (`495e90`): the "Physical" option of the
  sprite name and id is read into `+3669`, and when it is 0 the light hangs
  ("HangingA", layer -50000 kept by `+3b78`).
- **Host RunUpdate `+8` (`100015d0`):** a set `+3c94` is cleared and shows the
  off group ("catlightoff"). Then the toy's Host (`+3b64`) is cast to an Area
  and its region 13 (`+b0(0xd)`) is asked: through its predicate (`+2c`, slot
  `+4`) when it has one, otherwise the draw point (`+34`) inside the bounds and
  one rectangle (half-open). Inside, and with the strip not on "GrabbedA",
  the light mounts (`SetPhysical(0)`, layer -50000 kept, foley 5) and shows
  "catlightonBright" at night (current Area `+220`) or "catlighton", unless the
  strip is already on that group. Last `Sprite_Cloc::RunUpdate` (`495f10`:
  `AlpoSprite::RunUpdate`, `SetDirty(+3c68 rectangle, 1)`, `+1f8`). A Host that
  is not an Area makes the original call through a null pointer. Reframed
  treats it as no outlet and still runs the ordinary clock update; Drop uses
  its existing physical/off branch. This corrects container-owned lights
  without substituting an ancestor room ([original bug fix](bugs/original/night-lights-crash-in-a-container.md)).
- **RunClicksDropped `+19c` (`10001790`):** `Sprite_Cloc::RunClicksDropped`
  (`495f40`) with region 13 instead of the clock's region 3: the light mounts
  when its draw rectangle overlaps no other grabbable sprite of the current
  Area (not itself, not the cursor; a module copy of `41b990` with `Match(0)`),
  its speed (`+3bd0`) is at most 1.0 and the rectangle lies in region 13 (the
  predicate's slot `+0`, or inside the bounds and covered by the summed
  overlaps of the rectangles). Mounted: `SetPhysical(0)`, layer -50000 kept,
  foley 5, `ToySprite::RunClicksDropped("MountedA", "HangingA")` and the lit
  group. Otherwise `SetPhysical(1)`, layer 0, the caller's groups, Reset and
  the off group. Both clear `+3c7c`.
- **RunClicksGrabbed `+198` (`100014b0`):** `ToySprite::RunClicksGrabbed`, then
  Reset and "GrabbedA".
- **SetHoldPoint `+40` (`100011f0`):** centres the draw rectangle on the point
  through `SetDrawRect` (`4a8040`) and `SetDirty(1)`.
- **FixRects `+1ac` (`10001b40`):** when moved or forced, `+3c68..+3c74` become
  the bounds of frame min(current, "HangingA") moved by the draw rectangle's
  offset from that frame (the Cuckoo Clock uses the frame 14 later).
- **Draw `+74` (`10001b20`):** `Sprite_Cloc::Draw` (`496660`), which is
  `AlpoSprite::Draw` and then `+2ec`; the light's `+2ec` (`10001290`) is a
  bare `RET 4`, so it draws no clock face. **PlayFoleySound `+2a8`
  (`10001aa0`)** is the Cuckoo Clock's body.

The Fantasy Castle defines no region 13, so its Cat Night Light can never
light there (see [quirks](../original-game/quirks-world-and-interface.md#the-cat-night-light-never-lights-in-the-fantasy-castle)).
The Family Room's region 13 (`[32,234,77,292]`) and the Kitchen's
(`[769,97,814,155]`) are the wall outlets.

Public Cat Night Light Basket containment passes in Catz MAIN and WORKER:
exact nested ownership survives Castle exit/re-entry and complete recorded
parent/child save fields restore after refresh, followed by zero-owner Close.
Fresh Clock initialization reads Physical with default 0 and layer -50000;
ordinary public drop selects physical 1/layer 0, retained by the restored
contained light. It remains `catlightoff`. These empty-roster checks cover
the Cat module's Castle Basket workflow. A separately public Case-acquired
Paw Night Light also passes nested retention and exact recorded-field refresh
in Catz Castle MAIN/WORKER, remaining physical/off with zero-owner Close while
the natural Cat light and book retire and recreate. This is not natural
Haunted Mansion stock or wall-outlet acceptance; broader container coverage
remains open ([evidence](../testing/toys.md#night-light-container-ownership)).

Evidence: `tests/petz/test_native_night_light.py` pins both modules, their bodies,
tables, slots, strings, region index, speed limit and the EXE `495e90`/`495f10`;
`tests/petz/native-toy-night-light.test.mjs` covers construction, the update's
mount and groups, the drop's tests, SetHoldPoint and FixRects.
`tests/petz/check_browser_native_scene_travel.py --scene "Fantasy Castle" --toy "Cat Night Light"`
requires the light in the castle's toy link.

Dropping a night light, including onto the Family Room's wall outlet, stopped
the game with "Native night light requires invokeNativeSceneCandidatePredicate".
The drop's area query compared its "Match everything" table by object identity,
but the heap reads back the first object stored for `5a79b8`, which is the drop
search's own predicate. It compares by address, as the Hermit Crab does
(`tests/petz/native-toy-night-light.test.mjs`).

Evidence: `tests/petz/test_native_fantasy_castle_area.py` pins the module, the
resource closure, every ported body, the root table's own and inherited slots
and its end, the tables, the region, the themed-toy choice, the book groups,
the knight rectangle and the unreferenced code and data.
`tests/petz/native-fantasy-castle-area.test.mjs` covers construction, GetSprite,
the slot routing, the prop registry, InitTempAlpo's three Shell modes, the
book's RunUpdate and the deleting head.
`tests/petz/check_browser_native_scene_travel.py --scene "Fantasy Castle" --toy Unicorn`
drives the production page (see [testing](../testing/rooms-general.md#scene-module-travel)).

Published empty-roster mode-2 inventory, two exits/re-entries, abrupt refresh
and zero-owner Close pass in both browser runtimes. Both runs naturally
select each theme. Armor initialization `10001bd0` only initializes its arm
and head: the Armor itself is unregistered, film-less and not Area-hosted;
its two parts and SpellBook are registered/directly Area-hosted.
The live browser checkpoint previously persisted the linked temporary beside
the next visit's new theme. It follows KillTemp `100026f0`: only the exact
`+c8c` linked toy directly hosted by this Castle is omitted. Carried/exported
and unrelated toys retain native save eligibility. No live flags or owners
are changed. The empty saved Host and exactly one newly linked theme prove
refresh replacement; numeric session IDs can be reused. This is a port-only
checkpoint repair. See [inventory evidence and limits](../testing/rooms-castle-and-haunted-mansion.md#fantasy-castle-inventory-and-refresh).

Remaining for the Fantasy Castle:

- The Castle has no outlet, so its Night Light cannot light there. Separate
  Family Room Cat/Paw outlet placement, day/night illumination and mounted/off
  refresh pass both runtimes ([checks](../testing/toys.md#night-light-outlet-placement-and-persistence));
  Castle pet use remains outside that acceptance.
- The book's "magicBookopen" after a start and its close sequence have not
  been observed on screen.

## The Haunted Mansion

`Haunted Mansion.env` is listed by Go To and the port travels there and back
with real input in both runtimes, with and without the Family Room's pets
(`+40` is `4cfdb0`, so `MovePetz` takes them along). The Ghidra cache labels
this module's named methods about `0x1000` above their code; the addresses here
are the real ones, checked against the bytes.

**Bundle and catalog.** The mini-game's tiles and notes travel in the optional
`mrBonez` packet (see [Mr Bonez](mini-games.md#mr-bonez-the-haunted-mansions-simon-game)).
Packet `hauntedMansion`
(`native_haunted_mansion_resource_packet`) carries all 15 data resources of the
module (3,501,972 bytes; the backdrop `HAUNTEDMANSION`, 2,359,352 bytes, is the
largest) and, from `Petz 5 Rez.dll`, the clock parts `HAUNTEDCLOCK_DRAWER`,
`_HOURHAND`, `_MINUTEHAND`, `_PENDULUM` and `MRBONEZ` (loaded as
`\Art\Sprites\MiniGames\HauntedClock_*.spr` and `MrBonez.spr`; 2,178,997
bytes), 5,680,969 bytes in all, with its own budgets. With the 3.6 MB module
file the mansion adds about 9.3 MB to the bundle. The module ships no night
backdrop (the constructor clears `+694`). The packet is optional like the other
scene packets.

**Construction (`10003210`).** `GetSprite` (`10003e70`) allocates `0xc8c` bytes
(the Family Room's size, so `castDownload` tells the two apart by the module);
selectors 1 to 4 return the secondary XDownload (`7174`). Tables: root `7030`,
`+ae8` `7024`, `+c18` `7014`, virtual base `7004`, vbtable `7168` (`-4`,
`0xc7c`), reference head `+c80`. It clears the clock `+c6c`, the hourly toy
`+c78`, the host `+21c`, the bat `+c70` and the eyes `+c74`; sets the clock flag
`+c7d`, `+c7e` (read by nothing) and the hourly flag `+c7c` (written, never
read); sets the mini-game flag `+9d8` with type `+ae0 = 3`, and clears day and
night `+694`.

**Area slots.** Own bodies: `+0` RunClicks `10003440`, `+8` RunUpdate
`10003be0`, `+1c` RealFillOnce `100039c0`, `+78` RealGoToArea `10003650`, `+7c`
RealExitArea `100034b0`, `+8c` InitTempAlpo `10003310` and `+90` KillTempAlpo
`10003320` (both a bare `ret`), `+cc` `10003300` (true: indoors) and `+f4`
SetAdjRegion `10003520`. `+30` imports `DownloadArea::RealInitArea` (no ledges
or lairs), `+f0` keeps `Area::GetWorldBoundary` (the module's misspelled
`GetWorldBoundry` `10003630` is referenced by nothing) and the table ends at
`+134`, so the mansion never makes a host.

- **SetAdjRegion:** five rectangles into region 4 (`+d0`): `[0,420,1024,768]`,
  `[590,380,1024,420]`, `[0,340,440,420]`, `[590,340,775,380]` and
  `[940,340,1024,380]`. There is no region 13, so the Paw Night Light never
  lights here.
- **RealFillOnce(mode, explicit):** in the fill rectangle (top
  `max(bottom-250, horizon at the centre)`, deflated by 50 (`10003fb0`)), each
  at a random point (x drawn first): the Haunted Box unless `explicit`; with
  mode 0 or 2 the Scarecrow Ragdoll and the Spider Snacks Box; with mode 1 or 2
  the Paw Night Light, all through Host `+20` (`InitFillToyz`).
- **RealGoToArea:** `Area::RealGoToArea`, then (with `+c7d`) the clock into
  `+c6c`; with `+9d8` MrBonez into `+21c` (`+2dc`); the eyes into `+c74` and the
  bat into `+c70` (`10001430`), each with `GetNewSessionID(4000)` and the Area
  library.
- **RealExitArea:** the clock, the eyes, MrBonez and the bat through slot 0, then
  `DownloadArea::RealExitArea`. The destructor (`10003370`, head thunk
  `10004050`) deletes the same four.
- **RunClicks:** `Host::RunClicks`, MrBonez hidden (`+2d8(0)`) while the
  mini-game runs and shown otherwise, then `CheckForMiniGameStart` with his
  rectangle `[454,90,565,172]` (see [Mr Bonez](mini-games.md#mr-bonez-the-haunted-mansions-simon-game)).
- **RunUpdate:** Shell `+1` cleared and `Area::RunUpdate`; then the hourly toy
  (each test reads `GetLocalTime` again): at local minute 0 with no toy in
  `+c78`, one name of Shell `+278`'s list (`(rand>>2) % count`, unsigned: Catz
  `1000921c`, 54 names; Dogz `10009144`, 53; Petz 5 `100092f8`, 57) through
  `InitFillToyz` at (140, 550) into `+c78`. At minute 1, a toy still at exactly
  (140, 550) is removed (`Host::RemAlpo` `4c21c0`, then its deleting
  destructor); otherwise `+c78` is only forgotten, so a moved toy stays (see
  [quirks](../original-game/quirks-world-and-interface.md#the-haunted-mansions-hourly-toy-stays-if-moved)). A name
  whose toy is missing gives no toy, and the next tick of minute 0 draws again.
  Then two 10% draws start the bat when it is not flying, and two more (while
  the mini-game is idle) play one of the sounds `0xf0..0xf3` (chains, chuckle,
  clock tick, lightning) at volume 75 with a `rand2(-100,100)` pan.
- **First visit:** the "HauntedMan Help" notice ("Click on Mr. Bonez to play
  the mini-game.").

**Sprites.** `native-haunted-mansion-props.js` ports the eight classes as scene
props (kinds `hmclock`, `hmminute`, `hmhour`, `hmpendulum`, `hmdrawer`,
`hmeyes`, `hmbat`, `hmbonez`). Each has GetClassID `+188 = 0xd1`, a deleting
destructor that restores its tables and runs `~AlpoSprite`, and Host `+0`
`AlpoSprite::RunClicks`. Each Init makes LoadInfo(id, name, 4), the library's
clone in `+4` (the eyes and the bat store it first), the module's
Petz 5Filmstrip (`5914`/`58f0`) and `Oberon::AddAlpo`; all but the bat then move
into the current Area, set their layer, `Reset(0)`, push their first group and
set the draw rectangle from its bounds (moved by the offset below), then `+1f8`.

| Kind | Class (bytes) | Tables (root/Host) | Init | Strip, first group, layer, offset | Host RunUpdate `+8` | Draw `+74` |
| --- | --- | --- | --- | --- | --- | --- |
| `hmclock` | Sprite_HauntedClock (`0x3c7c`) | `6d14`/`6ce0` | `10002e00` | none: the four parts below in `+3c60..+3c6c`, each `+2d8(GetNewSessionID(4000), library)`; never registered or moved into a scene | `AlpoSprite::RunUpdate` | `AlpoSprite::Draw` |
| `hmminute` | Sprite_HC_MinuteHand (`0x3c6c`) | `69d0`/`699c` | `10002970` | `HauntedClock_MinuteHand.spr`, "minutehandanim", -40000, (815, 85) | `10002b80`: the bounds of frame wMinute moved by (822, 85) | `10002af0`: frame wMinute at (815, 85) |
| `hmhour` | Sprite_HC_HourHand (`0x3c6c`) | `668c`/`6658` | `100025c0` | `HauntedClock_HourHand.spr`, "1still", -40000, none | `10002710`: "%dstill" of the 12-hour hour pushed again, frame-zero bounds inflated by 50 and moved by (815, 85), dirtied twice | `100024d0`: pushes "%dstill" again and draws it at (815, 85) |
| `hmpendulum` | Sprite_HC_Pendulum (`0x3c6c`) | `6348`/`6314` | `10002140` | `HauntedClock_Pendulum.spr`, "pendulumstill", -40000, (806, 195) | `100022d0`: the group again once played out, before `AlpoSprite::RunUpdate` | `AlpoSprite::Draw` |
| `hmdrawer` | Sprite_HC_Drawer (`0x3c74`) | `6004`/`5fd0` | `10001e10` | `HauntedClock_Drawer.spr`, "clockdrawerCanim", -30000, (512, 500) | `10001fa0` | `10001fc0` (with a strip) |
| `hmeyes` | Sprite_Eyes (`0x3c6c`) | `5600`/`55cc` | `10001240` | `eyes.spr`, "eyesanim", -40000, none | `100013b0`: the group again once played out (only then `+1f8`) | `AlpoSprite::Draw` |
| `hmbat` | Sprite_Bat (`0x3c7c`) | `5974`/`5940` | `10001570` | `Bat.spr`; registered only | `10001650`: see below | `AlpoSprite::Draw` |
| `hmbonez` | Sprite_SleepingMrBonez over `Sprite_AreaHost` (`0x3c7c`) | `5cb8`/`5c84` | `+2dc` `10001a60` | `MrBonez.spr`, "MrBonesSleepIdleanim", -40000, none | `10001bf0`: once played out, a 5% draw and visible: the group again; `+1f8` | `10001bc0` (while `+3c68`) |

**The drawer's offscreen placement.** Original `clockdrawerCanim` frame 0
has bounds `(814,321)` with size `105x38`. Its embedded origin words are
`(-512,-384)`, but `XSprite::GetBounds` (`43a8f0`) uses the stored bounds;
loader `43b040` copies the 24-byte frame rows unchanged. Drawer Init
`10001f27..10001f62` adds `(512,500)`, yielding
`[1326,821,1431,859]`, exactly the browser observation. Draw `10001fc0`
only checks for a film before calling AlpoSprite Draw. Inventory acceptance
therefore checks the drawer's construction, film and ownership without
requiring it to be visible. No hourly-to-drawer opening call was found.

MrBonez's `+2d8` (`10001bb0`) writes the visible byte `+3c68`; `+2e0`
(`100019d0`) is `ret 4`. The hands and the clock keep `AlpoSprite`'s defaults
for `+3665..+366a` (all 1; the other classes clear them: the clock's Init
`10002e00` writes `+3667` only for the pendulum `1000300a` and the drawer
`100030d2`), so the input phase and `AlpoSprite` physics visit them; their
RunUpdates put the draw rectangle back every tick. The bat (`+3c60` x, `+3c64`
y, `+3c68` direction, `+3c6c` flying):
Start (`100017b0`) sets flying, the direction 1 or (odd draw) -1 and y = 200 -
r%50, pushes "BatRightanim" from x 0 or "BatLeftanim" from x 1024, layer 0, its
frame-zero bounds moved to (x, y), and moves it into the scene; its update,
while flying, pushes its group again once played out and, while x is within
[-25, 1050], moves x by (5 + r%4) times the direction and, behind a 5% draw, y
by 5 + r%4 down (50%) or up, then sets the draw point; out of that range it stops
flying where it is. The constructors of the eyes (`10001110`), MrBonez
(`100018f0`), the parts (`10001cb0`, `10001ff0`, `10002390`, `10002830`) and the
clock (`10002c20`), and the `GetHour`/`GetMinute` helpers (`100031a0`,
`100031d0`), are referenced by nothing.

**Clicking the clock.** The clock itself is never in the scene, so a press on
its face lands on a hand (the hour hand's rectangle is the hour group's bounds
inflated by 50). Their Host `+0` is `AlpoSprite::RunClicks` `4a7070`, so the
press grabs the hand like a toy: `+220` SetGrabbing(cursor), the cursor set to
`+180` GetGrabCurs (`4206a0`, `+366c` = 4, the grab cursor), `+198`
RunClicksGrabbed (`4a76f0`: PlayFoleySound(0) and event 2 to every pet). While
it is held, `AlpoSprite` `+1a0` (`4a7780`) moves its rectangle to the cursor
through `+40` SetHoldPoint (`4a82b0`), and the hand's own RunUpdate puts it
back on the clock face in the same update, and it is drawn at the clock face
anyway, so nothing on screen moves: only the cursor shows the grab hand while
the button is held. The release clears the holder (`+220(null)`), sets the
cursor back, sets the velocity (`+298` `4a89e0`), asks every drop candidate
`+1bc`/`+1a4`, and `+19c` RunClicksDropped (`4a7720`: below speed 30
PlayFoleySound(1) and event 3, otherwise event 5). Every class of the module
keeps the `AlpoSprite` (or `XSprite`) bodies for all these slots
(`tests/petz/test_native_scene_prop_input_slots.py`).

**Port additions.** The mansion's deleting head is routed in
`native-area-head-deletion.js`; the props' Host `+8` and Draw are routed from
`native-kitchen-prop-phases.js`, and the virtuals `AlpoSprite` physics asks of
them from `native-alpo-physics.js`. The toys the scene loads by name use
`Host::InitFillToyz`. Every hourly name resolves to a bundled module: all 157
toy modules are registered by the `\Resource\Toyz` catalog scan. "GoldFish Bowl"
finds `Goldfish Bowl.toy` through case-insensitive lookup. The original lists
retain "Yellow Flying Disc"; the hourly delivery corrects that exact name to
`Yellow Flying Disk.toy` without changing the draw or its probability. All eight props answer `+34` with
`XSprite::GetDrawPoint` (`48d490`, import thunk `10004766`). AlpoSprite physics
asks it when the minute hand lies off a narrow screen.
The grab is routed too: `native-haunted-mansion-props.js` answers `+180`,
`+194`, `+298`, `+198` and `+19c`; `native-alpo-grabbed.js` sends a held
mansion prop's `+34`/`+38` to the module and `+40` to the light frame host's
Alpo hold bodies; `native-kitchen-prop-phases.js` asks drop candidates
`+1bc`/`+1a4` through the drop-target bodies (scene props) or the toy router
(pets, toys, the Case), and the toy router answers a scene prop's `+34` with
`48d490`.

Evidence: `tests/petz/test_native_haunted_mansion_area.py` pins the module, the
closure, the bodies, the root table's own and inherited slots and its end, the
constructor, the head thunk and destructor, the regions, the mini-game
rectangle, the first-visit toys, RunUpdate's constants, the three hourly lists
(against the port's), the eight classes' tables, Inits, groups, layers and
offsets, and the unreferenced code. `tests/petz/native-haunted-mansion-area.test.mjs`
covers construction, the overrides, the prop registry, GetSprite, the regions,
RealFillOnce's modes and RunUpdate's hourly toy.
`tests/petz/check_browser_native_scene_travel.py --scene "Haunted Mansion"` drives
the production page (see [testing](../testing/rooms-general.md#scene-module-travel)).
`tests/petz/native-haunted-mansion-hourly-original.test.mjs` sweeps all 164 entries
of the three lists over the original resources. All 164 build at (140, 550),
including both corrected Yellow Flying Disk entries, and are removed at minute
1 through `Host::RemAlpo` and the module's deleting destructor. A second copy
of each runs through ordinary world updates and checks the original moved-toy
retention rule. The fixture supplies the minute and each swept random selection;
it does not establish naturally timed browser behavior. Its separately omitted
Haunted Box packet is outside this hourly-toy test.

The original raw hourly pointer also survives Case deletion of its toy. Reframed
[clears that reference before retirement](bugs/original/hourly-mansion-gift-leaves-a-freed-pointer.md)
and handles already-queued deletion, preserving the original live moved-toy
rule. Both real Case-return timings and the full hourly sweep pass.

**Browser inventory and restoration.** The published main and worker checks
verify the seven registered props and their separate Clock owner, all four
mode-2 first-fill toys, retirement of the eight fixture allocations on exit,
Family Room re-entry, abrupt-refresh restoration through Go To, and zero-owner
Close. The worker's four saved Host rows are byte-identical. A controlled
main-thread drag verifies original ID collision handling: restoring Spider
Snacks Box first creates its unsaved snack with ID 116; the later Haunted Box
is reassigned from 116 to 119 by `EnsureUniqueId` (`4a6ff0`). Other IDs and all
saved modules, selectors, properties and rectangles are preserved. The
contained snack's parent relation is checked. See
[inventory commands and evidence](../testing/rooms-castle-and-haunted-mansion.md#haunted-mansion-inventory-and-restoration).
This is an empty-roster, mode-2 result; startup after refresh enters the
Adoption Center before the player returns to the Mansion.

Remaining for the Haunted Mansion: other mode inventories, clock/mini-game
gate variants, all fixture interactions, and naturally timed visible hourly
behavior. The Bat's on-screen flight and hourly removal are not established
by these inventory snapshots; the drawer's original placement is offscreen.

## Bugs

- [Night Lights crash when a container owns them](bugs/original/night-lights-crash-in-a-container.md) (original game): A Cat or Paw Night Light inside a Basket crashes the game through an unchecked cast.
- [Returning an hourly Mansion gift to the Case leaves a freed pointer](bugs/original/hourly-mansion-gift-leaves-a-freed-pointer.md) (original game): An hourly gift returned to the Case leaves a freed pointer in the room.
- [A Yellow Flying Disk gift can be lost to a misspelled filename](bugs/original/yellow-flying-disk-lost-to-a-misspelled-name.md) (original game): Prize and hourly lists name a "Yellow Flying Disc", so that toy is never made.
- [A narrow window stopped the game every hour in the Haunted Mansion](bugs/port/narrow-window-stopped-the-haunted-mansion-every-hour.md) (port): The mansion props' +34 was not routed for AlpoSprite physics.
- [A press on the Haunted Mansion's clock stopped the game](bugs/port/press-on-the-mansion-clock-stopped-the-game.md) (port): The mansion props' grab slots were not routed.
