# The Beach and South Seas

[Documentation](../../README.md) | [World](README.md)

The Beach and South Seas rooms: waves and what they deliver, the ship, temporary theme items and the hosts' gifts.

## The Beach

The live browser checkpoint follows all three KillTemp `100035c0` toy
rules: the exact crab at `+ca4` is omitted regardless of parent; the exact
linked theme at `+c6c` needs the original same-Area/non-Alpo Host casts; direct
Host Match(0) candidates with adjective 2 equal to 26 are omitted after `+68`
unavailable checks. Enumeration is nonrecursive and its temporary vector is
released on success or failure. Other toys retain native save eligibility;
no live flags or owners change. The original [shell/Diamond cleanup quirk](../original-game/quirks-world-and-interface.md#leaving-the-beach-clears-away-its-shells)
is preserved. This is a port-only live-checkpoint repair.

Main/worker unforced entry/refresh checks preserve Green Flying Disk 114's ID,
module, selector, 37 properties and rectangle while recreating temporary owners.
Worker naturally observes both optional crab and shell before checkpoint.
Close after returning to the Family Room leaves zero owners. Broader cycles,
carrying and all selections remain outside this [bounded acceptance](../testing/rooms-beach-south-seas-and-arabia.md#beach-temporary-owner-refresh).

`Beach.env` is listed by Go To after the Back Yard and the port travels there
and back with real input in both runtimes, with and without the Family Room's
pets (`+40` is `4cfdb0`). The Ghidra cache labels this module's named methods
`0x1000` above their code (its `Area_Beach::Area_Beach` at `10003660` is the
constructor at `10002660`); the addresses here are the real ones.

**Bundle and catalog.** Packet `beach` (`native_beach_resource_packet`) carries
all 41 data resources of the module (15,319,516 bytes; `BeachWaves.spr`,
4,918,784 bytes, is the largest, so the packet passes its own budgets). With
the 15.5 MB module file the Beach adds about 31 MB to the bundle. The four
shells (Green, Purple, Red and White Shell, about 0.6 MB) ride in the Family
Room toy packet. The packet is optional like the other scene packets.

**Construction (`10002660`).** `GetSprite` (`100037c0`) allocates `0xcb4` bytes;
selectors 1 to 4 return the secondary XDownload (`71e8`). Tables: root `6d3c`,
`+ae8` `6d30`, `+c18` `6d20`, virtual base `6d10`, vbtable `6e88` (`-4`,
`0xca4`), reference head `+ca8`, and the themed toy's XTSmartPtr<ToySprite> at
`+c6c` (table `6e78`, pointer `+c78`; a releasing link like Arabia's). The
constructor makes one CRT draw: the gulls start on (`+c7c`) when `(rand>>2)%100
< 25`. It clears the timers `+c80`/`+c84`, the cloud direction `+c88`, the
cloud and plane timers `+c8c`/`+c90` and the sprite slots `+c9c..+ca4`, and
sets day/night `+694`, the night backdrop `+6a9` and weather `+9bd` (clearing
`+9bc`). The startup catalog builds every Area, so this draw is made once at
every start.

**Area slots.** Own bodies: `+8` RunUpdate `10002810`, `+1c` RealFillOnce
`10002d60`, `+78` RealGoToArea `10002cd0`, `+8c` InitTempAlpo `10002da0`, `+90`
KillTempAlpo `100035c0`, `+cc` `10002780` (false: outdoors), `+f0`
GetWorldBoundary `10002cb0` (the top raised by 1000) and `+f4` SetAdjRegion
`10002ba0`. Everything else is inherited: `+0` `Host::RunClicks`, `+30`
`DownloadArea::RealInitArea` (`4b0060`; no ledges or lairs), `+7c`
`DownloadArea::RealExitArea`, `+e4`/`+e8` false. The table ends at `+134`, so
the Beach never makes a host.

- **SetAdjRegion:** region 0 and region 8 get `[100,450,900,650]`, region 4
  (`+d0`) `[75,350,950,650]`, region 6 (`+138`) `[0,35,1024,41]` (the strip
  the clouds and the plane start from) and region 7 (`+16c`)
  `[175,300,625,425]`.
- **RealFillOnce(mode):** with mode 1 or 2, the Green Flying Disk at
  (140, 350) through Host `+20`.
- **RealGoToArea:** the wave's first start `+c84 = tick + 20*(5 + r%10)`, the
  clouds' direction `+c88` (an odd draw), the cloud timer `+c8c = 200 + r%200`,
  the plane timer `+c90 = 600 + r%600`; then `Area::RealGoToArea`.
- **InitTempAlpo:** two clouds (`+c94`, `+c98`), the plane (`+c9c`) and the
  Ocean Wave (`+ca0`), each initialized with `GetNewSessionID(1000)` and the
  Area library; they wait in the Crib. Then a 30% draw loads the Hermit Crab
  into `+ca4`, a second 30% draw one of the four shells (`(rand>>2)%4`; kept in
  no field), and always one of Beach Ball, Fish Bone and Stick
  (`(rand>>2)%3`) into the toy link, each with `InitToy(1, 0)` at a random
  point of the fill rectangle (top `max(bottom-250, horizon)`, deflated by
  50; x drawn first).
- **KillTempAlpo:** the clouds, plane, wave and Hermit Crab are deleted through
  slot 0 (the crab even while a pet carries it); then every sprite the Beach
  hosts directly with adjective 2 == `0x1a` gets `+6c(1)`, which removes the
  shells (and a Diamond) left lying there; last the toy link's toy, only while
  the Beach itself hosts it.
- **RunUpdate:** Shell `+1` cleared and `Area::RunUpdate`, then every tick the
  cloud timer (on expiry 200..399 more ticks and one of the two clouds, picked
  by an odd draw, starts in direction `+c88`) and the plane timer (1980..3959
  more ticks, then a 25% draw starts the plane with two 50% draws, fast and
  rightward; a slow plane plays sound `0x105` with a random pan). On every
  twentieth tick: when `+c84` has passed the wave starts (`+2dc(1)`) with sound
  `0x106 + r%5` and is due again in `20*(10 or 20 + r%20)` ticks (25% for the
  shorter wait); when `+c80` has passed a surf or gull sound `0xf0 + r%6` plays
  and sets its own wait (120, 180 or 260 ticks); while `+c7c` the seagulls
  `0xf6 + r%14` play behind a 40% draw (staying on at 90%, coming on at 5%);
  and a ship's horn `0x104` behind a 10% and a 5% draw. The plane's, the
  horn's and one wave-sound path each draw a CRT number they never use.

**Sprites.** `native-beach-props.js` ports the three classes as scene props
(kinds `bhcloud`, `bhplane`, `bhwave`):

In widescreen, clouds and planes enter at the expanded room's outer edges.
Their altitude, speed, direction and launch timers keep the native rules.
Restored Beach waves also use the expanded left edge when choosing a position.
Classic keeps the authored sky region and its original placement.

Restored Beach waves remain separate surges across the wider shore. Their
current frame stretches horizontally by the room width ratio, 1920/1024,
about its native moving center. Height, frame order and timing remain native.
[Wave drawing](../../../web/petz/native-wide-beach-wave-drawing.js) preserves
the sprite's transparency and palette. The shared
[wave bounds](../../../web/petz/native-wide-beach-wave.js) also cover wet-pet
events, toy movement and capture, redraw history and removal from the room.
The geometry debug overlay labels this interaction rectangle **Wave water**.

- **The clouds** (RTTI `Sprite_Clds`, `0x3c74` bytes, constructor `10001b50`,
  root `668c`, Host `6658`): Init `10001c90` (LoadInfo "Clouds",
  `BeachClouds.spr` with the module's Petz 5Filmstrip `69a8`/`6984`, AddAlpo);
  Start `10001e80(rightward)` picks a rectangle of region 6 and, unless already
  in the current Area, a type (`+3c60`, an odd draw: "Cloud1A" or "Cloud2A",
  layer -50000 less 1000 or 2000), places it just off the region's left or
  right edge at a random height, sets speed `(rand%40)*0.01 + 1.2` or `0.8` and
  angle 0 or pi, and moves it into the scene. Host RunUpdate `10001d90`: its
  group again once played out, `SmoothPolarOffset` (`+2c8`), the Crib once off
  screen, `+1f8` on every fifth tick.
- **The plane** (RTTI `Sprite_Plns`, `0x3c6c`, built inline, root `6a18`, Host
  `69e4`): Init `10002260` (LoadInfo "Planes", `BeachPlanes.spr`); Start
  `100023e0(fast, rightward)` places it off region 6's edge, lowered by `rand %
  (region bottom - bounds bottom)`, with "planeright" or "planeleft", speed
  `(rand%40)*0.01 + 2.0` (fast) or `1.6`, angle 0 or pi. Its bounds come from
  `1000914c[(rightward ? 0 : 2) + !fast]`, a two-entry table followed by the
  shell names, so a leftward plane asks for "Green Shell" or "Purple Shell"
  (the strip has neither, and the first frame's bounds are used). Host
  RunUpdate `10002340`: the move and the Crib; it never calls `+1f8`.
- **The Ocean Wave** (`Sprite_Wave` over the EXE `Sprite_Prop`, `0x3cdc` bytes,
  root `6ee8`, Host `6eb4`, head `+3cd0`): named "Ocean Wave", adjective 2 =
  `0x24`, `Sprite_Prop::InitProp(id, library, BeachWaves.spr, 1, 0, 0, 0, 0)`.
  Start `10001ab0`: `Sprite_Prop::Start`, the crest frame `+3ca8` (the current
  frame plus half its sequence), the carried toy released, `SetDrawPoint(0,
  0)`, `+13d` set, `+1f8`. Host RunUpdate `10001110` (after
  `Sprite_Prop::RunUpdate`): every twentieth tick each pet overlapping the wave
  gets event 14 from it (`+790`); on the crest frame it counts the Beach's toys
  (an AdjMatch of adjective 0 == 6, adjective 2 != 16 and != 28). With at most
  five and a 4% draw, or at most ten and a 2% draw, it washes a toy up at its
  draw point (thrown with velocity `(rand2(-5,5), -30)`): 50% Driftwood or Fish
  Bone (95%) or, 5%, Red Boomerang, Plate of Leftovers, Catz or Dogz Plush; 50%
  Red or White Shell, Hermit Crab or Purple Shell (never the Green Shell).
  Otherwise it catches the first toy lying in a band `[x-60, top, x+60,
  min(top+30, bottom-1)]` with adjective 8 <= 50 and adjective 4 != 100 (its
  XTSmartPtr `+3cac`, table `6624`), and nudges every other toy inside it with a
  random-walk velocity (and a 20% SetUsed). A caught toy sinks, speeding up to
  4 a tick, until its top passes the bottom of the screen, and is then
  deleted (see [quirks](../original-game/quirks-world-and-interface.md#the-beachs-wave-takes-toys)).

The four shells are `Sprite_Shel` modules like the gems (see
[Arabia](arabia.md#arabia-1)): InitToy `10001110` sets adjectives 2 = `0x1a`, 6 = 0, 7 = 15
and draws 8, 9, 10 and 26 (no adjective 28); the Green, Purple and Red Shell's
PlayFoleySound `100011d0` is `AlpoSprite::PlayFoleySound`, and the White Shell,
lifted by the cursor, first plays one of its three conch sounds behind a 25%
draw.

**The Red Boomerang** (`Red Boomerang.toy`, RTTI `Sprite_Toss_B1`) is a
ToySprite module with its own code; it does not use the EXE `Sprite_Toss`.
GetSprite (`10001c00`) allocates `0x3cd4` bytes (head `+3cc8`, XDownload table
`37e4`, filmstrip prefix `Sprite_Toss_B1`); the constructor (`10001110`) runs
ToySprite `4eb7d0`, publishes `34c0`/`348c`/`347c`/`346c` (vbtables `37b4`,
`37ac`), sets `+365c`, `+365d`, `+365e`, `+3660`, `+366a` and clears the flight
fields; it leaves `+366c`. The root table ends at `+2e8`. Fields: the crossing
count `+3c68`, the crossing angle `+3c70`, the turn per tick `+3c78` (doubles)
and the landed byte `+3c80`. Own bodies:

- **InitToy `+2e4` `100012e0`:** the flying disks' order with 2 = `0x22`, 6 = 2,
  7 = 12, then 8 (40..50), 9 (75..85), 10 (18..22), 19 (55..65), 25 (20..30),
  26 (35..45), 34 (90..100).
- **RunClicksGrabbed `+198` `10001760`:** ToySprite `4ebad0`, then `+164(1)`,
  `+174(1)`.
- **RunClicksDropped `+19c` `10001790`:** below the resting speed (`30 > speed`)
  a plain ToySprite drop (`4ebb50`) and `+164(1)`, `+174(1)`. Otherwise the throw:
  `+164(0)`, `+174(0)` (byte `+3669`: in flight), m = min(trunc(ftol(|step| - 30)/25),
  7) + 1 from the last mouse step (Shell `+300` less `+2f8`); the crossing count is
  min(m, 4), the crossing angle the current angle `+3bd8`, the turn (12 - m) x
  (odd draw ? 1 : -1) x 0.01 a tick and the speed m + 20; the strip restarts on
  UsedB, foley 6 and event 5 to all pets with `+3c48`.
- **SetUsed `+274` `10001960`:** at rest (`+170`), once the strip has played out,
  DroppedA and RestingA; in flight the strip restarts there with `+164(1)`,
  `+174(1)` and the resting speed; foley 1 either way.
- **Host RunUpdate `100013f0`:** after `4a7670`, and only in flight: the angle
  turns by `+3c78` and wraps into [-pi, pi] (statics `100041e8` = pi, `100041f8` =
  2 pi), then SmoothPolarOffset `+2c8`. When the next turn would carry the angle
  across `+3c70` the count drops (not below 0): still above 0 foley 5, at 0 the
  toy is landed; either way event 5 to all pets with the cursor. A played-out
  strip goes to DroppedA and RestingA (landed: `+164(1)`, `+174(1)`, speed 30,
  foley 1) or UsedB (foley 7). Still flying and more than 100 pixels past a
  screen edge, the draw point comes back half its width past the opposite edge.
  Last the Host's `+1f8`.
- **PlayFoleySound `+2a8` `10001a30`** (jump table `10001bac`): 0 sound 0..1,
  1 the surface sound and, on area surface type 3, 2..5, 5 sound 12..13, 6 sound
  6..7, 7 sound 8..9; 2 to 4 go to `4a8ce0` (see
  [quirks](../original-game/quirks-world-and-interface.md#two-of-the-boomerangs-flying-sounds-never-play)).

**The Hermit Crab** (`Hermit Crab.toy`, RTTI `Sprite_Crab_H1`) is the EXE
`Sprite_Crab`. GetSprite (`10001230`) allocates `0x3c8c` bytes (head `+3c80`,
vbtables `2790`/`2788`, XDownload table `243c`) and runs `Sprite_Crab::Sprite_Crab`
(`4974b0`: ToySprite, the class tables `5ae078`/`5ae044`/`5ae034`/`5ae024`, one
draw for the wait `+3c68` = 300..2299, `+3c6e` and `+3664` set), then the module
tables `249c`/`2468`/`2458`/`2448`. Fields: the wait `+3c68`, walking `+3c6c`,
waiting for the strip `+3c6d`, slowing `+3c6e`, the speed `+3c70` and heading
`+3c78`. The module adds InitToy `10001110` (2 = 10, 6 = 0, 7 = 15, 8 and 9
15..25, 10 28..32, 26 15..25, 36 = 75), `+264` `10001350` (returns true, like the
butterfly's GetNonGrabbableFlyingSprite) and a PlayFoleySound `100011e0` that
only forwards to `4a8ce0`. The class bodies:

- **Resources `+2e0` `497730`:** ToySprite `4eb900` without the `_Away` strip
  (the module has none; `+3c60` stays empty). Its LoadInfo flags (3) still let
  it into the original Case, which showed an empty slot for it and faulted
  when it was taken out again (see
  [The Case takes a Hermit Crab it cannot show, and the game crashes](bugs/original/case-takes-a-hermit-crab-and-crashes.md)).
- **SetUsed `+274` `4975b0`:** a walking crab goes into its shell; otherwise
  AlpoSprite::SetUsed `4a88f0`.
- **Host RunUpdate `497890`:** the pointer list for the Area's sprites is made
  (`operator new(0)`) before `4a7670` and freed after `+1f8`. Resting: while held
  the wait restarts; otherwise it counts down, the crab becomes grabbable
  (`+218(1)`) once HideA has played out, and at 0 it walks out (1000..1199
  ticks, heading 0 or pi, CrabA, `+218(0)`). Walking: every sprite of the current
  Area is listed (`41b990` with a Match); a pet whose rectangle overlaps the
  crab's sends it into its shell (300..2299 ticks, HideA) and it still takes
  this tick's step; the cursor inside its rectangle does the same and ends the
  tick. The step: the wait counts down (at 0 it hides), a restarted strip is
  waited for, then the gait. Slowing: speed less 0.2 (in [0, 4]), heading
  +-0.1/0.2, WalkA at a 5% draw, a 5% draw to stop slowing. Otherwise speed
  +-0.1/0.2 (in [0.5, 6]), heading +-0.1, WalkA, WalkB or WalkC by speed (below
  1.5, below 3), a 2% draw to start slowing. Off screen it heads for the screen
  centre. The heading wraps (statics `669990` = pi, `6699a0` = 2 pi),
  SmoothPolarOffset moves it, and a crab whose top lies above the Area's
  horizon at its centre is moved down onto it (`+2c`).

The Case refuses the crab in the port (see
[The Case takes a Hermit Crab it cannot show, and the game crashes](bugs/original/case-takes-a-hermit-crab-and-crashes.md)):
it has no away strip, so the original Case showed an empty slot for it and
then crashed. The empty shells of the Beach (`Sprite_Shel`: Green, Purple, Red
and White Shell) have away strips; they go into the Case as usual and draw in
their slot. This is a design choice of the port: only the empty shells go in the
Case, and the shell with a crab in it does not.

Both modules ride in the adoption-toy packet (`server/petz/native_toy_inventory.py`,
27 resources, 0.34 MB of data; the two module files add 0.47 MB to `files`). Both
port as kinds of the ball family (`boom`, `crab`;
`web/petz/native-toy-boomerang.js`, `web/petz/native-sprite-crab.js`). KillTempAlpo
deletes a crab in `+ca4` through its deleting destructor (the module's
`10001380`: the Sprite_Crab destructor and the reference head).

**Port additions.** The Beach's deleting head (`100044c0` -> `10002790`) is
routed in `native-area-head-deletion.js` (it unlinks the toy link `+c6c`); its
`+30` is answered by `DownloadArea::RealInitArea`. Toys the scene loads by path
that are starter or ball classes cast to themselves, as `Host::InitFillToyz`
already did.

Evidence: `tests/petz/test_native_beach_area.py` pins the module, the closure, the
bodies, the root table's own and inherited slots and its end, the
constructor, regions, timers, sound ids, toy tables, the wave's wash-up list,
the cloud and plane constants and the shells' bodies.
`tests/petz/native-beach-area.test.mjs` covers construction, the overrides, the prop
registry, GetSprite, RealGoToArea's timers and RunUpdate's cloud and plane
starts. `tests/petz/test_native_red_boomerang_hermit_crab.py` pins both toy modules,
their tables (the boomerang's ending at `+2e8`), constants and group names and
the EXE `Sprite_Crab` bodies; `tests/petz/native-toy-boomerang-crab.test.mjs` covers
construction, InitToy, the boomerang's foley, drop, throw, flight, crossings,
landing, screen wrap and SetUsed, and the crab's walk-out, hiding from the
cursor, gait and SetUsed. `tests/petz/check_browser_native_scene_travel.py --scene Beach` drives the
production page (see [testing](../testing/rooms-general.md#scene-module-travel)).

Observed in Node ([testing](../testing/rooms-beach-south-seas-and-arabia.md#scene-behaviours-in-the-beach-and-south-seas)):
a crab drawn on the fifth visit walked out when its wait ran out and went into
its shell when a cat walked into it, twice in 2,600 updates (once for each cat).
A Red Boomerang thrown with a 153-pixel release step circled four times, came
back within about 45 pixels of the throw point at each crossing, wrapped at the
screen edges 16 times, landed at the fourth crossing and slid to rest at the
left edge (see [quirks](../original-game/quirks-world-and-interface.md#a-landed-boomerang-can-stop-past-the-screen-edge)).
The throw drew the cat at once (goal 47 at 98 on the boomerang).
Remaining for the Beach: a wave washing a toy up or carrying one off, the
clouds and the plane, and event 14 reaching a pet have not been observed on
screen.

## South Seas

### Restored widescreen shore wash

The restored South Seas Island reuses the Petz 5 Beach's 31-frame `PropA` wave
across its full widescreen shore. Like the original Beach, the sequence advances
one source frame per game tick, spanning 31 ticks (1.55 seconds at normal game
speed). At 40 or 60 presentation FPS, adjacent frames
blend between updates without slowing the sequence or advancing the simulation.
Their native bounds share one fixed projection, preserving the advancing crest,
breaking foam and retreat instead of fitting each frame separately. Native
fractional coverage is retained, with translucent wash and denser foam. Night
and overcast tint the water while preserving its coverage.

Pauses use the restored Beach's scheduling rule. The first deadline is 5–14
seconds after entry. Each wave start schedules the next deadline 10–29 seconds
later on a 25% draw, otherwise 20–39 seconds later. Polling once per second and
requiring the deadline to have passed makes subsequent start intervals 11–30
or 21–40 seconds. The shore stays dry between animations. Simulation updates
alone draw these delays. Lighting changes preserve the countdown, while leaving
the room resets it. Rendering, photos and geometry queries cannot start a wave.

The wave enters from below the room and approaches the curved shoreline. Its
placement leaves space for the finer foam edge without clipping it against that
boundary. Retreat reveals the regenerated dry ground, including its small plants
and stones. The sky, distant sea and upper palms retain their existing artwork.
Every twentieth simulation tick, overlapping pets receive the native wave
event from a reference-owned Ocean Wave source with the water reaction trait.
This reaches the wet-pet reaction and its `GoalPainted` response. The contact area uses
the same projected frame coverage as drawing, including transparent gaps and
retreat. Geometry debug shows its **Wave water** bounds and crest. The source
is retired on room exit or when widescreen ends, clearing pending references.
Each footstep checks the wave under that paw. Exposed sand gets a sand
print and sound, including in transparent gaps and while waves are off.
A paw in the wash gets the water effect. The wave does not collect or
delete toys. The room's digging, running and rolling
regions, Classic mode and the travel scene retain their existing behavior.

[native-wide-south-seas-water.js](../../../web/petz/native-wide-south-seas-water.js)
updates the background at the game tick rate. The presentation compositor blends
private consecutive background snapshots behind stationary objects, moving toys
and pet poses. Its CPU path also handles these frames when GPU drawing is enabled.
At 20 FPS, or across a skipped update, room change or lighting replacement, the
game displays native endpoints without retaining interpolation snapshots.
[Contact handling](../../../web/petz/native-wide-south-seas-wave-contact.js)
runs during room simulation. [Asset layout and loading](extended-rooms.md)
describe the shared native animation and backdrops. [Focused checks and limits](../testing/rooms-beach-south-seas-and-arabia.md#restored-south-seas-shore-wash)
distinguish component coverage from browser gameplay acceptance.

### Restored room pirate ship

The restored Petz 4 South Seas Island uses the Petz 5 pirate ship in both Classic
and widescreen. It enters from the visible left edge, follows the native arrival,
waiting and departure sequences, and returns on later cycles. Its native frame
sizes, vertical positions, dock position and 15% departure choice are retained,
including the smooth waiting turnaround. The restored room keeps its existing
ambience. Scene > Disable Ship keeps the ship away, as in the Petz 5 room
([the Scene menu](../interface/scene-menu.md#disable-ship)).

In widescreen the ship keeps its original screen speed over the added distance.
The film's first and last visible frames are cut at the original left edge. They
stay on the visible left edge and keep the original cadence of one frame every
two updates, as does the turn beyond the dock. The whole frame nearest the edge
keeps its original distance from it, 4 pixels on arrival and 15 on departure in
the Petz 5 film. Between that frame and the dock, each step of the film is held
for as many updates as the added distance needs, and the ship moves on every
update while it is held. The waiting turn and the Classic room keep their native
frame cadence.

In widescreen, the ship uses the coastal night and rain palettes to match the
installed backdrop. Its original frame shapes and transparency remain intact.
Classic keeps the original daytime room and ship colors.

The [ship placement](../../../web/petz/native-south-seas-props.js) reads the
current viewport on every update. Frames cropped at native x = 0 start at the
current left edge. Whole frames converge from their native distance to that edge
on the original dock. Changing room size during
a cycle does not accumulate offsets or resize the sprite. The travel intro's
painted ship is separate and remains static.

The [resource registry](../../../web/petz/native-texture-resources.js) validates
the full imported restored room set before omitting only its `PIRATESHIP` sprite
override. The canonical Petz 5 sprite then supplies the animation, while the
restored backdrop, frame metadata and other resources remain in place. See the
[focused checks and limits](../testing/rooms-beach-south-seas-and-arabia.md#restored-south-seas-pirate-ship).

### Native room behavior

Live browser checkpoints follow KillTemp `100020d0` for the exact `+c90`
linked theme: its Host must cast to this Area and must not cast to AlpoSprite.
InitTemp `10001b00` creates the next visit's theme. The checkpoint leaves live
flags/parents unchanged and preserves unrelated or carried/exported toys.
Native unsaveable insect branches remain unsaveable. Main/worker sampled
saveable-theme refresh checks pass, with zero saved theme rows, exactly one new
linked theme and zero-owner Close; this is a port checkpoint repair, not an
original-game fix. See [evidence and limits](../testing/rooms-beach-south-seas-and-arabia.md#arabia-and-south-seas-temporary-theme-refresh).

`South Seas.env` is listed by Go To after AsianTemple and the port travels
there and back with real input in both runtimes, with and without the Family
Room's pets, and its host arrives dressed. The Ghidra cache labels this
module's methods about `0x1000` above their code; the addresses here are the
real ones.

**Bundle and catalog.** Packet `southSeas` (`native_south_seas_resource_packet`)
carries all 30 data resources of the module (10,103,408 bytes; the three
2,359,352-byte backdrops are the largest), with its own budgets. With the
10.2 MB module file the scene adds about 19.6 MB to the bundle. The packet is
optional like the other scene packets. The six host garments its two LnZs name
(`... SouthHost.clo`: Admiral Hat and Shirt, Epaulets Left and Right, Pirate
Hat and Shirt) join the clothing packets through `HOST_SCENES`
(`server/petz/native_application_resources.py`).

**Construction (`10001550`).** `GetSprite` (`10002710`) allocates `0xcac`
bytes; selectors 1 to 4 return the secondary XDownload (`4b1c`). Tables: root
`4994`, `+ae8` `4988`, `+c18` `4978`, virtual base `4968`, vbtable `4afc`
(`-4`, `0xc9c`), reference head `+ca0`. Two XTSmartPtr links follow the
DownloadArea: the host at `+c6c` (table `4aec`, pointer `+c78`) and the themed
toy at `+c90` (table `4ad8`, pointer `+c9c`); both unlink, call their `+c`
(a `RET`) and clear, so they are registered as releasing links. The
constructor clears the RunUpdate countdown `+c88` and the ship slot `+c8c` and
sets day/night `+694`, the night backdrop `+6a9` and weather `+9bd` (clearing
`+9bc`). It makes no CRT draw. The deleting head (`10003360` -> `10001670`;
`100016b0` unlinks `+c90` and `+c6c`) is routed in
`native-area-head-deletion.js`.

**Area slots.** Own bodies: `+8` RunUpdate `100018d0`, `+1c` RealFillOnce
`100021b0` (`ret 8`), `+30` RealInitArea `10001a90`, `+78` `100021a0` (a jump
to `Area::RealGoToArea`), `+7c` RealExitArea `10001ae0`, `+8c` InitTempAlpo
`10001b00`, `+90` KillTempAlpo `100020d0`, `+cc` `10001650` (false: outdoors),
`+e8` `10001660` (true), `+f0` GetWorldBoundary `10001a70` (the top raised by
1000), `+f4` SetAdjRegion `100019c0`, `+f8` SetHostCharacterInfo `100025c0`,
`+138` MakeHostCharacter `100021c0` and `+13c` KillHostCharacter `10002650`.
The table ends at `+13c`; `+e4` is the inherited `4b2670` (false), `+100` is
`DownloadArea::MakeHoleHere` (`4b0740`), `+120` `CheckForMiniGameStart` (the
scene has no RunClicks of its own, so no mini-game rectangle) and `+134`
`CreateHostCharacter`.

- **SetAdjRegion:** region 6 (`+138`) gets `[0,0,658,119]`, region 4 (`+d0`)
  `[0,290,1024,768]` and `[770,170,1024,290]`. Region 0 is never appended.
- **RealInitArea:** `DownloadArea::RealInitArea` (`4b0060`; no ledges or
  lairs), then the host link is released and the made-this-visit flag `+c84`
  cleared. **RealExitArea:** `KillHostCharacter`, then
  `DownloadArea::RealExitArea`.
- **InitTempAlpo:** the ship (below) into `+c8c`, initialized with
  `GetNewSessionID(1000)` and the Area library; then one of 18 themed toys,
  `(rand>>2)%18` unsigned from the table at `10006150` (Purple, Red and Blue
  Feather, DoubloonA..C, Coconut, Pirate Flag, Pirate Skull, Parrot Plush,
  Treasure Chest, Mosquito, Beetle, Blue and Red Butterfly, Green, Clear and
  Brown Message Bottle), loaded with `DLLNew(2, path, 0)`, cast to ToySprite
  into the toy link and given `InitToy(1, 0)`. The fill rectangle is the shell
  rectangle with its top at `max(bottom-250, horizon at its centre)`, deflated
  by 50. A toy whose adjective 2 is `0x42` (the message bottles) is put at
  `(left + r%100, bottom - top - 50)`, a height used as the y coordinate, which
  puts a bottle by the water (see
  [quirks](bugs/original/message-bottles-are-placed-by-a-height.md)); any other toy at
  a random point of the rectangle, x drawn first. Then `MoveAlpoToHere` and
  `MaybeMakeHole`.
- **MaybeMakeHole (`10001d60`):** an AdjMatch of adjective 2 == `0x10` (the
  holes) over the sprites the current Area hosts directly
  (`Host::GetHostList`, flags 0, through the module's XTSmartPtr list builder
  `10002f50`), then three draws: a 25% chance, `x = r%1023` and
  `y = 300 + r%403`. With fewer than two holes and the chance, a point inside
  region 0 (its predicate, or its bounds and one of its rectangles) gets a hole
  (`Area +100`) with one of five toys buried in it (`(rand>>2)%5`: DoubloonA..C,
  Coconut, or `\Resource\Toyz\Pirate Skull` without `.toy`): InitToy, the
  hole's Host `+14`, `SetDrawPoint(x, y)`. Region 0 is empty, so no hole is
  ever dug (see [quirks](bugs/original/south-seas-never-buries-its-treasure.md)).
- **KillTempAlpo:** the ship is deleted through slot 0; the toy link's toy is
  deleted only while the South Seas itself hosts it (a carried toy stays with
  its pet).
- **RunUpdate:** Shell `+1` cleared and `Area::RunUpdate`; then, while the
  countdown `+c88` runs it counts down, and otherwise a `(rand>>2)%100 < 100`
  draw (always true) starts the ship (`+2dc`, which does nothing while the
  ship is in the scene) and plays `0xf0 + r%2` through `PlaySoundIndexMaybe`.
  Nothing ever sets the countdown, so both happen on every tick (see
  [quirks](../original-game/quirks-world-and-interface.md#the-south-seas-asks-for-surf-on-every-tick)). On every
  twentieth tick past 50 with no host it calls `+138`. Last the ambient sounds
  (`10001720`): on every twentieth tick a 25% draw, then 20% one of
  `0xf2..0xf9`; otherwise rungs of two draws (6% and 10%, 6% and 7%, 6% and 5%)
  for `0xf0 + r%2`, `0xfc + r%2` and `0xfa + r%2`, the last two with a
  `rand2(-100,100)` pan drawn after the index.
- **Hosts:** see [Scene host characters](hosts.md#scene-host-characters-1). After
  `CreateHostCharacter` (Bulldog `0x3f2` `bd-southhost`, Tabby `0x3ee`
  `ta-southhost`, both with mix 0) the host is kept in `+c6c` and `+c84` set;
  a 50% draw then clears its goals and gives it goal `0x2a` at priority 99
  with the cursor, and inside it a 10% draw first loads a gift (Ruby, Diamond,
  Emerald, Sapphire or DoubloonA..C, `(rand>>2)%7`) that the host holds and
  that the goal then targets. The port restores the missing jewel frame update
  ([visibility correction](bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md)). SetHostCharacterInfo
  writes the pet's `+4b64` under "SouthSeas DogHostInfo Key" or
  "SouthSeas CatHostInfo Key".

The gift adapter in `native-south-seas-lifecycle.js` matches the original
call boundary at `10002322..10002337`: model-ball lookup `+e8(3)` consumes one
argument (`57d6d0`, RET4), and pickup `+394` receives
`(toy, ball, 0, -1, 0, 1, 0)`. The port previously omitted the unused third
argument, shifting action to 0, enabled to 0 and mode to undefined. Restoring
that argument preserves downstream ScriptSprite attachment direction 0,
mode 0 and action -1. Original game bytes are unchanged; this is a port fix.
The focused regression executes the actual gift body and pickup attachment
body with synthetic geometry/scene collaborators. Actual browser host-gift
creation, attachment and follow-up goals remain separate acceptance work.

**The ship** (`Sprite_Ship`, an AlpoSprite of `0x3c74` bytes, constructor
`10001110`, root `4640`, Host `460c`, head `+3c68`; `native-south-seas-props.js`,
kind `ssship`): `+2d8` Init `10001250` (LoadInfo "PirateShip",
`PirateShip.spr` with the module's Petz 5Filmstrip `495c`/`4938`, AddAlpo),
`+2dc` Start `10001490` (unless already in the current Area: state `+3c60` 0,
the strip reset, "OnscreenA", MoveAlpoToHere), `+2e0` true, `+188` `0xd1`.
Host RunUpdate `10001350`: after `AlpoSprite::RunUpdate`, once the strip has
played out, state 0 goes to 1 on "WaitA"; state 1 stays on "WaitA" unless a 15%
draw sends it to 2 on "OffscreenA"; in state 2 the ship goes to the Crib once
its rectangle has left the screen, and the next RunUpdate starts it again. On
every even tick the Host's `+1f8`. It draws with `AlpoSprite::Draw`.

That `+1f8` (`UpdateFilmstripAndRect`, `4a7f70`) is the strip's only step, so
each frame lasts two updates: sailing in takes 102 updates, a "WaitA" pass 20
and sailing out 80. The original's repeated "WaitA" (`PushGroup`,
`1000142d..10001454`) shows frame 51 right after frame 60, a jump in a one-way
turn. The port's `waitTurn` queues `59 58 57 56 55 56 57 58 59 60` for each
repeat instead: as many frames, ending on frame 60, so the play-out, the draws
and the states fall on the same updates; see
[bug fixes](bugs/original/south-seas-ship-jumps-back-while-it-waits.md).

Scene > Disable Ship (port addition) keeps the ship out of the room. While it is
on, Start does nothing and a ship that is out goes to the Crib at its next
update. See [the Scene menu](../interface/scene-menu.md#disable-ship).

**Themed toys built so far (9 of 18).** The Parrot Plush was already built.
DoubloonA..C, the Coconut and the Pirate Skull are `Sprite_Shel` modules in the
Family Room toy packet (see [Arabia](arabia.md#arabia-1) for the class):

- **DoubloonA..C** (`Sprite_Shel_C1..C3`, one code section): InitToy
  `10001110` sets the Diamond's adjectives (2 = `0x1a`, 6 = 0, 7 = 13, 8, 28 =
  100, 9, 10, 26) without its sparkle; PlayFoleySound `10001240` always plays
  sound 0 (lifting, dropping and sliding, the last two after the surface
  sound); their own RunClicksDropped `+19c` (`100011e0`) picks the dropped
  group (10% "DroppedA", else 50% "DroppedB" or "DroppedC") for
  `ToySprite::RunClicksDropped`. Their strip has no "RestingA": an
  InitTempAlpo doubloon in the original stays on frame 0 with an empty rectangle
  until a pet walks into it or picks it up. The port queues the final
  DroppedA frame as its missing resting image, without a random draw
  ([visibility correction](bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md)). In the
  original a held doubloon replays a dropped group after its holder's
  `SetUsed` and lies flat in the holder's hold, below a cat that caught it
  ([quirks](bugs/original/held-doubloon-drawn-lying-flat.md#a-pet-holding-a-doubloon-shows-it-lying-on-the-ground-below-it));
  the port keeps it on "GrabbedA" while it is held
  ([bug fix](bugs/original/held-doubloon-drawn-lying-flat.md)). Their
  banner rows 683, 687 and 691 name empty strings, so the banner parser's
  "Missing String" trace is reached; its target `4098f0` is a bare `RET` in the
  shipped build, and the port's `nativeBannerDiagnostic` is optional.
- **Coconut** (`Sprite_Ball_C3`) and **Pirate Skull** (`Sprite_Ball_S3`):
  InitToy `10001110` with the shells' order (2 = 1; 6 = 9 or 0; 7 = 15 or 23;
  the skull also sets 11 and 12 to 0 before 10); PlayFoleySound forwards to
  `AlpoSprite::PlayFoleySound`. The port activates the Skull's authored
  `RollA` pictures on loose motion in its room, in every `+3c10` state
  (`runRollingUpdate` in `native-sprite-shel.js`; the gate of
  `Sprite_Ball::RunUpdate` `492e80`, which has no floor test, and its reset
  of a pending strip above speed 3 without the bounce condition, so a throw
  turns from the release): each update queues only the next of eight sides
  (`SIDES`, `RollA` frames 17, 23, 1, 4, 6, 8, 10 and 12; forwards for a
  heading with cos >= 0, backwards otherwise; a standing Skull counts as
  side 0), steps it and preserves bottom-center through native
  SetDrawRect/FixRects. The strip is therefore always played out, and a stop
  leaves the side shown: the Skull lies on it until it turns on, in either
  direction, from that side, or a native strip replaces it. The Filmstrip's
  group name (`+10`) is not written by this path, since no group's first
  frame is stepped. A native strip queued while a
  side is shown is entered on the same centre when the Skull is held,
  scripted or in another host (Filmstrip `+118` = 0 before the
  inherited refresh, where the pickup's reset would apply the roll canvas
  origin for one update), and on the same bottom-center when it is loose.
  `Host::Load` gives a saved Skull whose bounds are not the `RestingA` size
  that size on the same bottom-center (`standRestored`, called from
  `native-host-saved-objects.js`), because a saved row has no frame. This adds
  no RNG or physics change; held and script paths and a put-down at speed 3
  or less remain native. The
  activation policy is intentional, not recovered original behavior; see
  [unused shell artwork](../original-game/quirks-world-and-interface.md#unused-skull-and-coconut-animation).

The three **message bottles** (`Sprite_Bttl_G1`, `_C1`, `_B1`;
`native-sprite-bttl.js`, kind `bttl` in the adoption-toy packet) build the EXE
`Sprite_Bttl` (constructor `4955c0`: ToySprite, the class tables
`5acea8`/`5ace74`/`5ace64`/`5ace54`, `0x3c7c` bytes, head `+3c70`, banner index
`+3c68` = -1, `+3669`, `+365d`, `+365c`, `+366a`, `+3667` set, `+365e` and
`+3660` cleared, `+366c` = 5). Class bodies: InitToyResources `495770`
(ToySprite's, then with banners loaded one chosen, `(rand>>2) % count`) and
RunClicksGrabbed `4957a0` (`AlpoSprite::RunClicksGrabbed`, the strip reset, the
named group or "GrabbedA", `+1f8`, then the chosen banner copied to `s_BEvent`).
The Host RunUpdate stays `ToySprite::RunUpdate`. Each module: InitToy
`10001110` (2 = `0x42`, 6 = 3, 11 or 9 for Green, Clear and Brown, 8 and 9 =
30..40, 10 = 70..74, 7 = 24), PlayFoleySound `100011b0` (events 0 and 1: sound
`r%2`, then `2 + r%3`; others `AlpoSprite::PlayFoleySound`) and SetUsed
`10001240` (sound `2 + r%3` only).

**Current themed inventory: all 18 factories implemented.** This includes
all three feathers, all four flying bugs, Pirate Flag and Treasure Chest
(`Sprite_Tcst_X1`). The Chest passes controlled-theme public latch opening,
closing and retirement/re-entry in both runtimes. Separate original-resource
cat/dog tests pass real mouse admission of a Jingle Ball, loaded Chest carrying
with matching child displacement, Case refusal, reopening and 100 ordinary
updates. Explicit native removal then retires both owners with the automatic
frame baseline restored. These checks do not establish natural pet use. The
[room inventory](room-contents.md#south-seas-themed-table-and-later-objects)
records all eighteen names, their classes, placement and remaining acceptance.

Test hook: `world.forceNativeSouthSeasThemedToy` (a toy name) makes InitTempAlpo
load that toy; the CRT draw is still made. The scene travel and public Chest
latch/re-entry checks set it. The separate original-resource containment tests
use native host placement in the Family Room.

Evidence: `tests/petz/test_native_south_seas_area.py` pins the module, its closure,
the bodies, the root table's own and inherited slots and its end, the links,
regions, the RunUpdate countdown and sounds, the toy, hole and gift tables,
MaybeMakeHole's match and region 0 read, the host bodies and arguments, the
ship, the five Shel modules and the EXE `Sprite_Bttl` with the three bottle
modules. `tests/petz/native-south-seas-area.test.mjs` covers construction, the
overrides, GetSprite, the regions (region 0 empty), RunUpdate's per-tick ship
and sound, the host gates and arguments, MaybeMakeHole making its three draws
without digging, and the ship's construction. `tests/petz/native-sprite-shel.test.mjs`
and `tests/petz/native-sprite-bttl.test.mjs` cover the toys.
`tests/petz/check_browser_native_scene_travel.py --scene "South Seas"` drives the
production page (see [testing](../testing/rooms-general.md#scene-module-travel)).

Natural pet use of the Chest is observed in Node
([testing](../testing/rooms-beach-south-seas-and-arabia.md#scene-behaviours-in-the-beach-and-south-seas)). The
player drops it beside a male cat, clear of the Case. The cat investigates it
(goal 47) and chooses to play with it (goal 70), which for a toy of this
weight is Plan 96: he walks up and swats it, and a swat that connects sends
it sliding at 50 (see
[a swat needs the paw within 50](toy-interactions.md#a-swat-needs-the-paw-within-50)). It stays
closed (see
[quirks](../original-game/quirks-world-and-interface.md#pets-play-with-the-treasure-chest-but-never-open-it)). In the Circus (production page, worker runtime) a Dachshund host
arrived naturally about 530 updates after entry, left, and arrived again; neither
visit took the 30% goal branch, so no gift came (a gift needs that branch and
then a 20% draw: 6% of hosts).
All seven selected South Seas host gifts pass reciprocal attachment,
public exit and actual host retirement, exact native checkpoint/fresh HostLoad
restoration and zero-resource Close in MAIN and WORKER. The caller no longer
re-retires first/second arguments consumed by GoalToken51a460; actual-heap tests
check both gift and cursor rings ([checks](../testing/rooms-beach-south-seas-and-arabia.md#south-seas-host-gift-attachment-adapter)).
Natural host/gift frequency, execution of goal `0x2a` through player handoff,
longer repeated ship cycles and broader original-scene visual comparisons remain
open; the selected matrix does not establish those behaviors.
Sprite decoding uses the [native Application palette](../engine/rendering.md#native-application-palette).

## Bugs

- [The widescreen ship jittered while leaving South Seas](bugs/port/widescreen-ship-departure-jitter.md) (port): Widescreen placement interpolated motion already contained in the changing native frames.
- [Water footprints appeared on dry sand in the wide South Seas room](bugs/port/wide-south-seas-water-steps.md)
- [South Seas fell back to Classic when loading its wave](bugs/port/widescreen-south-seas-wave-resource-fallback.md) (port): The wave lookup missed the loaded Beach area module.
- [Beach ambience starts at the old frame](bugs/port/beach-ambience-starts-at-old-frame.md) (port): Cloud, plane and restored wave entry positions did not include the widescreen extensions.
- [Restored Beach ambience kept daytime colours at night](bugs/port/restored-beach-daytime-fixtures-at-night.md) (port): Moving clouds, planes and waves did not follow the widescreen backdrop's night and overcast lighting.
- [The Case takes a Hermit Crab it cannot show, and the game crashes](bugs/original/case-takes-a-hermit-crab-and-crashes.md) (original game): The Case accepts a Hermit Crab it cannot show, and pressing its row crashes the game.
- [The South Seas ship jumps back while it waits](bugs/original/south-seas-ship-jumps-back-while-it-waits.md) (original game): The waiting ship restarts its turn from the first frame and jumps back.
- [A doubloon a host or a pet holds is drawn lying flat below it](bugs/original/held-doubloon-drawn-lying-flat.md) (original game): A held doubloon plays its dropped animation and lies flat below its holder.
- [Entry doubloons and host-gifted jewels are invisible](bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md) (original game): Entry doubloons have no resting group and gifted jewels never step their film.
- [South Seas never buries its treasure](bugs/original/south-seas-never-buries-its-treasure.md) (original game): The dig test asks for region 0, which the South Seas never defines.
- [Message bottles are placed by a height](bugs/original/message-bottles-are-placed-by-a-height.md) (original game): A message bottle's y coordinate is a height, so it lands at the left edge.
- [A crab's first walk stopped the game](bugs/port/crabs-first-walk-stopped-the-game.md) (port): The crab compared its Match table by object identity instead of by address.
- [The Beach props were missing from the drop-target routing](bugs/port/beach-props-missing-from-the-drop-target-routing.md) (port): The Beach clouds, plane and wave had no drop-target route.
- [Dropping the Treasure Chest stopped the game](bugs/port/dropping-the-treasure-chest-stopped-the-game.md) (port): The ship's +1bc was not routed for the drop-target search.
- [Locomotion state 4 stopped at an unported branch](../pets/bugs/port/locomotion-state-4-stopped-at-an-unported-branch.md) (port): State 4's action-20 branch for a timid pet was not ported.
- [A walking crab past the left screen edge stopped the game](bugs/port/crab-past-the-left-edge-stopped-the-game.md) (port): A reused frame slot kept its pointer type when the crab stored a negative point.
