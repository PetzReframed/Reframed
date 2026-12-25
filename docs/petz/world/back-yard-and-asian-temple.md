# The Back Yard and AsianTemple

[Documentation](../../README.md) | [World](README.md)

The Back Yard and AsianTemple rooms: their objects, day and night, weather and the behaviours the port reproduces.

## The Back Yard

`Back Yard.env` is a home scene: Go To lists it after the Adoption Center and
travels there and back with real input in both runtimes; the Family Room's pets
come along (`+40` is `4cfdb0`).

**Bundle and catalog.** Packet `backYard` (`native_back_yard_resource_packet`,
all 52 data resources, no executable bytes) is optional like the other scene
packets. The scene has no LnZ, so it adds no host garments.

**Construction (`10001960`).** `GetSprite` (`10003bb0`) allocates `0xd00` bytes;
selectors 1 to 4 return the secondary XDownload (`748c`). Tables: root `6a20`,
`+ae8` `6a14`, `+c18` `6a04`, virtual base `69f4`, vbtable `6b60` (`-4`,
`0xcf0`), reference head `+cf4`, and the host XTSmartPtr at `+cb8` (table
`6670`, pointer `+cc4`, a releasing link like Arabia's). It sets `+694`
(day/night), `+6a9` (the night backdrop `BACKYARDN`) and `+9bc`/`+9bd`
(weather), and clears the blinds and leaf slots `+c6c..+c78`.

**Area slots.** Own bodies: `+8` RunUpdate `10001b00`, `+1c` RealFillOnce
`10002f90`, `+30` RealInitArea `100029e0`, `+7c` RealExitArea `10002710`
(`KillHostCharacter`, then DownloadArea `4b0d50`), `+8c` InitTempAlpo
`100030f0`, `+90` KillTempAlpo `100034a0`, `+cc` false, `+e8` true, `+f0`
GetWorldBoundary `100029c0` (top raised by 1000), `+f4` SetAdjRegion `10002730`,
`+f8` SetHostCharacterInfo `10003af0`, `+11c` PatchDownloadedScripts `100037a0`,
`+138` MakeHostCharacter `10003970` and `+13c` KillHostCharacter `10003a60`.
`+0` stays `Host::RunClicks` and `+78` `Area::RealGoToArea`. `10003510`
(RunLeaves) is referenced by nothing.

- **RealInitArea:** DownloadArea `4b0060`; ledges `[40,147,480,152]` (flags
  1,1) and `[881,79,912,95]` (0,1); unless the shell is Dogz-only, two
  Sprite_Lair with the module's tables (`6e88/6e78/6e68`) at `(-50,700)` and
  `(1100,275)`, moved in through `+14`. Then the ambient state: five sound
  groups, each switched on by a draw (25% for the birds, 5% for the others),
  with pans `rand2(-90,-50)` or `rand2(50,90)`; the first flower check at
  tick + 2400; the eight patch stamps cleared. Then the **DistantDog**
  stimulus: an EXE `Sprite_Util` with the module's tables (`6b8c/6b7c/6b6c`),
  `InitUtil(GetNewSessionID(4000))`, the name `DistantDog` at `+3696` and
  adjective 0 = 5. Last it registers `GoalDistantDogBarking` (class `0x4e91`,
  "backyard_distantDogBarking", library `0x44454620`, byte `+18` set). The
  startup catalog initializes every Area, so the goal is in the registry from
  startup, in every scene (index 108 on the page, after the Family Room's 107).
- **SetAdjRegion:** fourteen rectangles into regions `+d0`, `+68`, `+0`,
  `+1a0` and `+9c`.
- **InitTempAlpo:** the **blinds**, an EXE `Sprite_Prop` (`4e97b0`, `0x3cb4`
  bytes) with the module's tables (`719c/718c/717c`; the Host table stays EXE
  `5bba64`) and `InitProp(GetNewSessionID(1000), library,
  BackYard_Blinds.spr, 2, 1, 200, 600, 0)`. InitProp only registers it
  (`AddAlpo`), so the blinds wait in the Crib. Then three **leaves**,
  `Sprite_BackyardProp` (`0x3c6c` bytes, tables `66d8/66a4/6694/6684`, class
  id `0xd1`), each with `InitArt(library, BackYard_Leaf_A/B/C.spr, "PropAd",
  -50000)`: the module's Petz 5Filmstrip (`69e8/69c4`), Reset, the group's first
  frame and bounds, `AddAlpo`, `+3b78 = 1`, `+3b6c = -50000` and
  `MoveAlpoToHere`. There is no `InitAlpoSprite`, so the leaves keep the id
  `0xffff`. KillTempAlpo deletes all four.
- **RealFillOnce(mode, explicit):** the Watering Can when `explicit` is 0 (the
  first fill) and the Stick when mode is 1 or 2, at the Kitchen's random
  points.
- **RunUpdate:** Shell `+1` cleared, `Area::RunUpdate`, then on every twentieth
  tick: the bird calls (`0xf0+r%13`, or `0xfd+r%5`), three timed loops (`0x113`
  and `0x10d` every 160 ticks, `0x111` every 220; each continues with a 90%
  draw and restarts with two 2% draws), the `0x10e+r%3` group at pan -90, and
  the distant barks (`0x102+r%6`) with a 50% `PushEventToAllPetz(13,
  DistantDog, EmptySprite, 0)`. Then, with a 25% draw, the wind group (1%:
  sound `0x10b+r%2` and every leaf plays 4..6 times; else `0x109`, `0x108` or
  `0x112`) and either the blinds' `Start(1)` (25%) or one leaf playing 2..4
  times (25% each, in order). `Sprite_Prop::Start` (`4e9d90`) moves the
  blinds into the scene and plays `PropA`; its RunUpdate (`4e9c50`) holds
  200..799 ticks, plays `PropB`, and `Reset` (`4ea320`) puts them back in the
  Crib. The leaves play `PropAn` at night (Area `+220`), else `PropAd`. When
  the flower check is due it is rescheduled `rand2(30,200)*20` ticks on and,
  with a 5% draw and fewer than `rand2(2,3)` toys of adjective 2 == 3 in the
  scene (`AdjMatch::Append(2,0,3)`, `Host::GetHostSize`), `Flowers.toy` is
  loaded with selector 1 (`100025d4`), which is a butterfly, just off one
  screen edge (see
  [the quirk](../original-game/quirks-world-and-interface.md#the-back-yards-flower-check-brings-butterflies)). Finally, every twentieth tick past 50 with
  no host, `+138`.
- **Hosts:** see [Scene host characters](hosts.md#scene-host-characters-1). After a
  host, a 50% draw clears its goals (`+3d50 +34(-1,0)`).

**The distant dog.** `GoalDistantDogBarking` (table `665c`: destructor
`100011a0`, Execute `10001520`, Clone `10001140`, Filter `100011f0`) is ported
in `native-back-yard-behavior.js` and routed by the goal candidate filters, the
goal dispatch and the registry teardown. Its filter takes only dogs (pet
adjective 1 == 1) with event 13 from a sprite named `DistantDog`, clears both
targets, sets priority 98, needs Confidence above 75 and a draw below the
mapped Confidence, and returns `MatchAttitude(DataValue(100,75), 3)`
([details](../pets/behavior-traits.md#distant-dog-event-response)). Execute calls the
current Area's `+11c` with `\ptzfiles\dog\_dog_backyard\_dog_backyard.scp`.
The Back Yard's PatchDownloadedScripts runs the stamp gate and
`LoadDownloadedScripts`, which finds that script in no shipped file, so the
goal ends with status 5 and no plan (see
[quirks](../pets/bugs/original/distant-dog-script-is-missing.md)).

**Port additions.** Sprite_Util subclass tables join a shared identity
registry (`native-utility-sprite-tables.js`). The leaves and blinds join the
scene prop registry as kinds `yardleaf` and `yardprop`
(`native-back-yard-props.js`). The scene modules' deleting heads (Kitchen
`10003580`, Arabia `10002760`, Back Yard `100043a0`) are routed in
`native-area-head-deletion.js`, so closing the game in those scenes works. The
page records three more diagnostics that the original sends to the bare
`4098f0` RET: a module not found by `DownloadInfo::Load` (`463641`), an LnZ
texture load failure, and the LnZ average and parser warnings.

Evidence: `tests/petz/test_native_back_yard_area.py` pins the module, its bodies,
slots, tables, rectangles, props, the Sprite_Prop bodies, the stimulus and goal
registration, the patch gate and the castle-host branch.
`tests/petz/native-back-yard-area.test.mjs` covers construction, GetSprite, the slot
routing, the RunUpdate host gate, MakeHostCharacter's 80% skip, its pig and
bunny made with the Adoption Center's looks (see
[Scene host characters](hosts.md#scene-host-characters-1)), the patch
refusal, the goal filter routing and the deleting head.
`tests/petz/check_browser_native_scene_travel.py --scene "Back Yard" --host` drives
the production page (see [testing](../testing/rooms-general.md#scene-module-travel)).

**The garden.** The Watering Can, the seed packs and Flowers are built (see
[The garden toys in the port](toys-in-the-port.md#the-garden-toys-in-the-port)). The
first visit's `RealFillOnce` places a real Watering Can, and the travel
check requires it. The Back Yard is the only scene whose region 2 (`+68`,
eight rectangles) lets seeds root. With real input on the page, a seed taken
from the Case's Daisy Seeds box and dropped on the lawn, watered with the can,
roots and grows, and the watered cat takes goal 92
(`tests/petz/check_browser_native_garden.py`). The port used to load the scene's
`Flowers.toy` with selector 0 (the flower); the original asks for selector 1,
a butterfly, and the port does the same.

**Observed in Node.** `tests/petz/native-scene-behaviours-original.test.mjs` takes
the built test pets to the Back Yard through the Go To request (see
[testing](../testing/rooms-back-yard-and-asian-temple.md#scene-behaviours-in-the-back-yard-and-snow-scene)). In
its runs with saved pets' files, before it built its pets, a Flower placed on the lawn grew, called a butterfly
from off the left edge, and the butterfly landed on it, and the Watering Can poured on the saved test male dog
startled him (goal 24 at 99, action `0xb6`) once he was not busy with a
priority-100 goal.

**The scene's own flower check.** A bounded Node run (the saved test male cat,
the first-visit Watering Can, the hand parked, ordinary updates only) reached
Shell tick 23,760 and passed ten flower checks: the first at tick 2,460
(`RealInitArea` sets it 2,400 ticks after entry), then each `rand2(30,200)*20`
ticks on (1,220..3,360 here). None of the ten 5% draws hit, so no butterfly
came; that happens about 60% of the time (0.95^10). Nothing blocks the check:
the module's bytes (`10002440..100026c2`) match the port. A hit is expected
after about twenty checks (about 46,000 ticks), beyond a practical Node run.

**Cockroaches act only in the Kitchen.** Mouse state 1 (`52ad70`) returns at
once for a Cockroach when the current Area's `+e4` is false, and for a Mouse
when `+e8` is false. Only the Kitchen's `+e4` (`10002430`) is true; the Family
Room's is the EXE's false `4b2670` (its `+e8`, `100034e0`, is true). Mouse
`+4a0` (`52de50`) also refuses a Cockroach before Shell tick 24,000 or within 7
days of Shell `+24`. The port's Scene > Disable Cockroaches refuses it there
too ([the Scene menu](../interface/scene-menu.md#disable-cockroaches)). In a 1,500-update Family Room run the world's three
Cockroaches stayed in their holes and the saved test male cat took no goal
toward them (`tests/petz/test_native_mouse_activity.py`).

A pet ignores spray and watering for five seconds after it is built (see
[the quirk](../original-game/quirks.md#a-freshly-loaded-pet-ignores-the-first-spray)).
No pet ever eats a plant (see
[the quirk](../original-game/quirks-world-and-interface.md#no-pet-ever-eats-a-plant)).

Playing in the Back Yard with toys reached routing the scene had not needed
before, now closed with the original bodies: rain and snow particles and the
Back Yard's leaves and blinds answer the drop test and parent check through
AlpoSprite's `4a7890`/`4a7bb0`; the dig target's adjective predicate (`adj2 ==
16`) asks its candidates through the social actor virtuals; a pet tossing the
DistantDog `Sprite_Util` uses AlpoSprite's `SetSpeed`/`SetAngle`/`SetUsed`; a
pet holding a Host keeps `Host::AddAlpoExtraCode` (`4ad580`, a bare `RET 4`) at
`+1ac`; `EmotionAnger` (Pet `+77c`, `535640`: goal 24 at 98 with `+28 = 0x1f1`)
and `EventOverDisciplined` (Pet `+7c8`, `5026e0`: all goals dropped, goal 24 at
99 with `+28 = 0x1f7`) are ported; and `GetIsChrz` (`+c`) answers for pets and
mice in the goal target types.

**Published inventory and refresh acceptance.** Main and worker checks
cover exact mode-2 Watering Can/Stick stock, two nonactor ledges, two permanent
Lairs, DistantDog in Crib, and the four per-visit scenery actors. Two real exits
retire only the four temporary owners; permanent fixture and stock identities
survive re-entry. Abrupt refresh and real Go To restore the committed stock
rows, and native Close leaves zero tracked owners. A passive Host-load observer
confirms that Stick's saved rectangle is applied before InitToy; its original
unsaved 3D orientation then changes projected right/bottom while retaining
left/top and all stored properties. Watering Can keeps its full rectangle.
See the [original quirk](../original-game/quirks-world-and-interface.md#a-saved-stick-gets-a-fresh-3d-orientation) and
[commands/evidence](../testing/rooms-back-yard-and-asian-temple.md#back-yard-inventory-and-refresh). Main naturally
records an Area-owned pig host still offscreen; worker records none. This
required no production change and does not establish a visible host, weather
transition or butterfly arrival.

Remaining for the Back Yard:

- A butterfly arriving through the scene's own check has not been observed
  (the check is a 5% draw every 600 to 4,000 ticks); one called by a grown
  flower has, in Node.
- Mice reach the Back Yard through its two Lairs: on Go To, `RunTransitions`
  (`4cd940`) exits the old Area first, whose `RealExitArea` (`4af3c0`) resets
  each Mouse (`+468`, `4cc3a0`) into that still-current Area; the Back Yard's
  entry then sends every Mouse to a random Lair of its own (`+5c`, `4af9b0`;
  Lair Host `+14`). Observed in Node: a Mouse out of its hole, poured on with
  the Watering Can, gets trait 1 = 100, flees (outer state 3) and runs back
  into a Back Yard hole. A Mouse still in its hole (`+3d00` state 1) is skipped.
- `Sprite_Prop` dependencies (`AddDependency` `4ea350`, used by the Beach) stop
  explicitly.
- The castle host, a pig or bunny, is moved into the scene with the pigs
  and bunnies switch on and stays invisible with it off (see
  [Scene host characters](hosts.md#scene-host-characters-1)). It has the
  looks of the Adoption Center's pigs and bunnies; a visiting bunny with a coat
  has not been seen on the page.
- The blinds, the leaf animations and the distant-dog event have not been
  observed on the page.

### Ants (port addition)

Food left on the Back Yard floor attracts one group of four ants after 101
consecutive eligible updates. Attraction uses the Kitchen's edible adjective
threshold (`12 >= 2`), restricted to the canonical food classes. It has no
24,000-tick or seven-day age gate. Water, Milk, Fish Food, seed boxes and empty
food containers do not attract ants. The group is separate from the world's
two Mice and three Cockroaches.

All four enter in single file, following the leader's trail at a fixed
distance. They remain in line until the last ant is inside the room, then
spread out to individual food items or the four shared grips. If their target
is picked up or disappears during entry, they turn back through their entry
edge. The same four ants remain visible until they leave, and they do not
choose another target during that retreat.

A bottle's mist touching any ant makes the whole group put down its food and
run toward one room edge at twice walking speed. An entering line reverses
toward its entry edge. The fleeing group does not collect more food.
The hit also deters new visitors for 1,200 native updates, about a minute at
the original update rate. Another hit renews that delay. Room travel and
resizing retain it, and updates spent in another room still count. After it
expires, food must attract a new group for the usual 101 updates.

Scene > Disable Ants keeps the ants away ([the Scene menu](../interface/scene-menu.md#disable-ants)).
While it is on no group comes, and a group that is out leaves the same way it
leaves the mist. The switch is read in every update of the room, so it applies
at once. Turned off, the 101 updates are counted from the start after any
remaining spray delay.

An ant can carry one small food item whose body fits within 32 by 32 native
pixels. A larger whole Cheese, a nonempty Plate of Leftovers, a standard food
bowl or a stocked food container requires all four ants to reach their grips
before they lift it two pixels and carry it together. The supported bowls
are the Green and Red Cat Food Bowls and the Blue and Gray Dog Food Bowls.
Bowl grips follow opaque side edges in the canonical resting frame for the
current food level and scale with the body.

All eleven food containers are supported: the Olive Treat Dish, Candy
Hearts, Beef Treat Box, Bone Treat Box, Chicken Treat Box, Fish Treat Box,
Healthy Treat Box, Cotton Candy Treat Box, Popcorn Treat Box, Bacon Treat Box
and Spider Snacks Box. A container attracts ants only while it holds a live
edible treat. That treat moves with its container and remains inside it.

The carriers move the actual toy and retain its contents, rather than
replacing it with a picture or consuming its remaining portions. Entry and
departure follow the current room edges and floor horizon in both the
original and extended layouts.

The ants use the original Zott `ANT` anatomy and authored walking and carrying
frames, painted black at a reference length of 18 native pixels. The
[model adapter](../../../web/shared/backyard-ant-model.js) reuses the Oddballz
renderer without starting another simulation. Its
[converted packet](../../../resources/shared/backyard-ants/model.json) is made
by [the model converter](../../../tools/petz/convert_backyard_ant_model.mjs).

The [group controller](../../../web/petz/backyard-ant-group.js) runs once per
native update, after room physics and before frame publication. It adds no
clock and does not advance the game's 20 Hz clock itself. The
[native food bridge](../../../web/petz/native-backyard-ant-food.js) retains one
native reference per claimed item and yields when a player or pet takes it.
Room changes and resizing release the claims and put down remaining loads.
Ants are transient. The real food remains in the native room and uses its
normal saved rectangle and properties. The
[runtime adapter](../../../web/petz/native-backyard-ants.js) adds dirty bounds
and draws into the native surface before lighting, with the existing motion
observer. See [the focused checks and their limits](../testing/rooms-back-yard-and-asian-temple.md#back-yard-ants).

## AsianTemple

`AsianTemple.env` is a travel scene: Go To lists it after Arabia and travels
there and back with real input in both runtimes, with and without the Family
Room's pets (`+40` is `4cfdb0`, so `MovePetz` takes them along).

**Bundle and catalog.** Packet `asianTemple` (`native_asian_temple_resource_packet`)
carries all 21 data resources of the module and, from `Petz 5 Rez.dll`, the
Sleeping Monkey strip `SLEEPINMONKEY` (the module loads
`\Art\Sprites\MiniGames\SleepinMonkey.spr` through the Area library). It is the
first packet over the default budgets: `DayToCloudy.spr` is 7,264,791 bytes and
the closure 19,558,026, so the packet passes its own `max_resource_bytes` /
`max_total_bytes` (`maxResourceBytes` / `maxTotalBytes` in
`native-fixed-resources.js`). The packet is optional: a bundle prepared before
it loads without an AsianTemple row. The module ships Arabia's two host LnZs
but never makes a host, so it adds no garments.

**Construction (`10001dc0`).** `GetSprite` (`10002bb0`) allocates `0xca0`
bytes; selectors 1 to 4 return the secondary XDownload (`512c`). Tables: root
`4fcc`, `+ae8` `4fc0`, `+c18` `4fb0`, virtual base `4fa0`, vbtable `5120`
(`-4`, `0xc90`), reference head `+c94`, host XTSmartPtr `+c6c` (table `5110`,
pointer `+c78`, a releasing link like Arabia's). It clears `+21c` and the
weather slots `+c88..+c90`, sets the mini-game flag `+9d8` with type
`+ae0 = 1`, day/night `+694`, the night backdrop `+6a9` and all four weather
bytes `+9bc..+9bf`.

**Area slots.** Own bodies: `+0` RunClicks `10002120`, `+8` RunUpdate
`10002190`, `+1c` RealFillOnce `10002960`, `+30` RealInitArea `10002690`, `+78`
RealGoToArea `10002560`, `+7c` RealExitArea `100026e0`, `+8c` InitTempAlpo
`10002700`, `+90` KillTempAlpo `10002900`, `+cc` false, `+e8` true, `+f0`
GetWorldBoundary `10002540` (top raised by 1000), `+f4` SetAdjRegion
`10002490`, `+f8` SetHostCharacterInfo `10002a60` ("AsianTemple Dog/CatHostInfo
Key"), `+138` `10002a50` (an empty body) and `+13c` KillHostCharacter
`10002af0` (Arabia's body). `+120` stays `CheckForMiniGameStart` (`4adb70`).

- **RealInitArea:** DownloadArea `4b0060`, then the host link and `+c84` are
  cleared. No ledges and no lairs.
- **SetAdjRegion:** region `+d0` gets `[0,480,1024,768]`, `[190,425,415,480]`
  and `[600,425,790,480]`.
- **RealFillOnce(mode, explicit):** only on the first fill (`explicit` 0), the
  Bacon Treat Box at the Kitchen's random point (x drawn first); the mode is
  not read.
- **RealGoToArea:** `Area::RealGoToArea` `4aefd0`, then, with `+9d8` set, the
  **Sleeping Monkey** into Area `+21c`: `Sprite_SleepingMonkey` (`0x3c74` bytes,
  a subclass of the EXE `Sprite_AreaHost` `4204e0`; tables `45f0/45bc/45ac/459c`)
  initialized through `+2dc` (`10001270`) with `GetNewSessionID(4000)` and the
  Area library: LoadInfo "SleepingMonkey", the strip, `AddAlpo`,
  `MoveAlpoToHere`, layer -40000, "SleepIdleAnim" and its bounds. `Area`
  `4af3c0` deletes `+21c` on exit.
- **RealExitArea:** `KillHostCharacter`, then DownloadArea `4b0d50`.
- **InitTempAlpo:** two `Sprite_AT_Weather` (`0x3c94` bytes, tables
  `496c/4938/4928/4918`) named "Snow" (`+c88`) and "Rain" (`+c8c`), each given
  "cloudy" while the day/night controller's `+14` is clear, then a
  `Sprite_DayToCloudy_AT` (`0x3c6c`, tables `4cb0/4c7c/4c6c/4c5c`) into `+c90`.
  The weather Init (`100017b0`) loads `\Art\Sprites\Area\AsianTemple\Temple<name>.spr`
  and plays `Temple<name>cloudy` or `Temple<name>night`; the cloud loads
  `DayToCloudy.spr`. **KillTempAlpo** deletes the three. There is no themed
  toy: the module's table of five toy paths (`10007144`: Snake Basket,
  DoubloonB, Blue Tasselled, Red Round Pillow, Ruby) is referenced by nothing.
- **RunUpdate:** Shell `+1` cleared, `Area::RunUpdate`, the (empty) host call
  on every twentieth tick past 50 while the mini-game is idle and no host is
  held, then the chimes: on every twentieth tick a 25% draw, then below 8 the
  gong `0xf2`, otherwise behind `<6` and `<10` draws `0xf0 + r%2` (signed),
  each at volume 100 with a `rand2(-100,100)` pan. Last, the weather sprites
  follow day and night (`+3c81`, strip reset on change) and the cloud
  transition `+9c0`: 1 plays `DayToCloudyanim`, 2 plays it backwards and hides
  both weather sprites, 3 waits for the strip, 0 and 4 show each weather
  sprite while the weather controller's rain (`+c`) or snow (`+d`) byte is set.
  This is the Family Room's weather logic with its own sprites.
- **RunClicks:** `Host::RunClicks`, the monkey hidden (`+2d8(0)`) while the
  mini-game runs and shown otherwise, then `CheckForMiniGameStart` with the
  monkey rectangle `[454,265,565,372]` (a press with one pet starts [the obstacle course](mini-games.md#the-obstacle-course-asiantemples-monkey)).
- **First visit:** the "AsianTem Help" notice ("Click on the monkey to play the
  mini-game.").

**Sprites.** `native-asian-temple-props.js` ports the three classes as scene
props (kinds `atmonkey`, `atweather`, `atcloudy`): their constructors, Inits,
Draws (the monkey and the weather draw only while `+3c60`; the cloud always),
Host RunUpdates (weather `10001990`: nothing while hidden, the group again once
the strip has played out, then `AlpoSprite::RunUpdate` and `+1f8`; cloud
`10001d80`: only `+1f8`; monkey `10001560`: `AlpoSprite::RunUpdate`, then after
the strip a 5% `+2b8(5)` draw replays "SleepIdleAnim" while visible) and
deleting destructors. The monkey's second Init (`+2e0`, `100013e0`, a null
library) is referenced only by its table and is not ported.

**Port additions.** Area exit (`4af3c0`) deletes a scene prop held in
`+21c` through slot 0. The scene head deletion (`10002d90` -> `10001ef0`) first
deletes `+c88`, `+c8c` and `+c90` (the destructor `10001f30`), then unlinks the
host link. Two existing faults showed up and were fixed: Shell `+2ac` is an
embedded rectangle record, so the Kitchen, Arabia and Back Yard placement code
read its left edge as an object (the Back Yard placed its first-visit toys
from x 0 instead of 50 and asked for the horizon at a NaN centre); and a
treat-box module's treat sprite (the Bacon Treat Box's, built by the temple's
first fill at startup) was checked against the box's Host table in
`castNativeHost`.

Evidence: `tests/petz/test_native_asian_temple_area.py` pins the module, the
resource closure, every ported body, the root table's own and inherited
slots, the tables, rectangles, strings, the empty MakeHostCharacter, the
deleting head and the unreferenced toy table. `tests/petz/native-asian-temple-area.test.mjs`
covers construction, GetSprite, the slot routing, the prop registry,
RealFillOnce, the RunUpdate gates and the deleting head.
`tests/petz/check_browser_native_scene_travel.py --scene AsianTemple` drives the
production page (see [testing](../testing/rooms-general.md#scene-module-travel)).

The published main/worker inventory check covers the exact four registered
Area fixtures, their retirement on two ordinary exits, and the persistent Bacon
Treat Box with one unsaved child in its own Host. The saved Host contains only
the Box; its ID, selector, all 37 properties and rectangle match the live owner
and the restored owner after abrupt refresh and real Go To from Adoption Center.
Close releases every tracked owner. This follows InitTemp `10002700`, KillTemp
`10002900`, GoTo `10002560` and first-fill-only `10002960`; it required no
production change. The recorded groups are cloudy Snow/Rain and SleepIdleAnim,
not evidence of visible weather transitions. See
[AsianTemple inventory and refresh](../testing/rooms-back-yard-and-asian-temple.md#asiantemple-inventory-and-refresh)
for commands, artifacts and the main-run observer qualification.

Remaining for AsianTemple: the weather sprites and the cloud transition have
not been observed on screen. The Gold Hoop jump and course win pass a
bounded guided WORKER page check with saved/fresh statistics and zero-owner
Close; an unassisted or MAIN full-course win remains unverified
([course checks](../testing/mini-games-and-hosts.md#the-obstacle-course)).

## Bugs

- [Ants disappeared when their entry target was picked up](bugs/port/back-yard-ants-disappear-during-entry.md) (port): Losing the target reset the visible group instead of sending it back out.
- [Loading the Back Yard ant model stopped the game](bugs/port/back-yard-ant-loading-task.md) (port): The room task yielded a raw Promise instead of a typed asset intent.
- [The first butterfly in the Back Yard stopped the game](bugs/port/first-butterfly-stopped-the-game.md) (port): The butterfly and flower checks went to a router without the Back Yard leaves.
- [A butterfly at the end of its life was deleted at once](bugs/port/butterfly-deleted-at-once.md) (port): The butterfly read the Shell's screen rectangle as a number.
- [A dog looking for something to bury stopped the game](../pets/bugs/port/dog-looking-for-something-to-bury-stopped-the-game.md) (port): FindBuryToy was not ported.
- [A dog given an event with a target stopped the game in the bury filter](../pets/bugs/port/watered-dog-stopped-the-game-in-the-bury-filter.md) (port): The bury filter sent two slots to a router that does not answer them.
