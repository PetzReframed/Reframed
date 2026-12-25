# Back Yard and AsianTemple checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified in the Back Yard (inventory, installation upgrades, leaves, blinds, ants, the room's butterfly, holes a
pet digs) and in the AsianTemple (inventory, day and night, precipitation), and the scene behaviours checked in the
Node fixture. The rooms are described in [Back Yard and AsianTemple](../world/back-yard-and-asian-temple.md).

The browser checks run the published page in headless Edge with their own storage and an empty roster unless a
pet is named, enter rooms with the real Go To menu, reload the page for an abrupt refresh and end with the game's
Close, which must leave no native or platform owner. They force no random value, weather, clock or actor state
unless a section says so. Checks with `--evidence-prefix` or `--out` need a new folder.

## Back Yard inventory and refresh

```powershell
python -m tests.petz.check_browser_native_back_yard_inventory --runtime main
python -m tests.petz.check_browser_native_back_yard_inventory --runtime worker --species 0
```

Both runtimes pass with both species installed and with Catz only (`--species 0`) or Dogz only (`--species 1`). A
passive observer wraps the Host loader's single `InitToy` call and forwards it unchanged.

- **Inventory.** Exactly two ledges with their flags (they are not registered actors), two permanent Lairs (none
  with Dogz only), the registered DistantDog stimulus without a film in the Crib, four temporary props (the blinds
  and three leaves), and the stock: Watering Can and Stick (the Can alone with Catz only). Two exits free all four
  temporary owners; both visits keep the same Lairs, ledges, stimulus and stock. The blinds may be in the Crib or
  in the Back Yard.
- **Saved rows.** Live stock equals the committed Host rows in module, selector, ID, 37 properties and rectangle.
  After a refresh the game starts in the Adoption Center, and Go To restores the Watering Can exactly.
- **The Stick.** The restored Stick keeps ID, module, selector, properties, left and top; its right and bottom must
  equal the bounds of its newly initialised 3D pose. The observer shows that the saved rectangle was applied before
  `InitToy`, that the new projection existed right after it, and that it stays after ordinary updates. This is the
  original [saved Stick orientation quirk](../original-game/quirks-world-and-interface.md#a-saved-stick-gets-a-fresh-3d-orientation).
  Original evidence (needs `PETZ_GAME_DIR`):
  `python -m unittest tests.petz.test_native_stick_toy tests.petz.test_native_adoption_starter_toy_initialization tests.petz.test_native_host_saved_objects`.
- A host or a butterfly that arrives by itself is recorded, not required: one main run saw a pig host, registered
  and Area-owned, still off screen.

Not covered: a visible host, reactions to the distant dog, weather transitions, contents the player added.

<a id="back-yard-catz-to-both-installation-upgrade"></a>

### Back Yard single-species-to-Both installation upgrades

```powershell
python -m tests.petz.check_browser_native_back_yard_inventory --runtime worker --species 0 --upgrade-to-both --evidence-prefix <new folder>
```

A profile started with one species and then given both ([the installation fixture](startup-and-loading.md#single-species-production-startup)
changes only the available resources; native start-up derives the Run Mode) is reloaded twice with both installed.
All four combinations of runtime and first species pass. Observers record the real fill calls and the full
checkpoint of every generation:

| First installation | Modes and OnceOnly markers | Fill `(mode, explicit)` by visit | Stock and Lairs |
| --- | --- | --- | --- |
| Catz | 0, 2, 2 | `(0,0)`, `(1,1)`, none | the Can at first; one Stick added on the upgrade; two Lairs throughout |
| Dogz | 1, 2, 2 | `(1,0)`, `(0,1)`, none | Can and Stick throughout, nothing added; Lairs 0, 2, 2 |

- **IDs are reassigned as the original does**, and the check follows the real EnsureUniqueId registry and its
  reserved IDs. With Catz first, Can 108 collides with Milk Bottle 108 and becomes Can 113, beside the added Stick
  112. With Dogz first, Can 108 collides with Rubber Star Ball 108 and Stick 109 with Bone 109; the worker restores
  Stick 112 and Can 113, main Can 112 and Stick 113, each following the order in which its saved rows load. The new
  IDs are stable on the next refresh.
- Every checkpoint is compared as a full bijection of saved rows taken at the capture, not as a later live
  snapshot against an older stored generation. Unknown or duplicate rows fail; an unchanged stored generation may
  report `committed=false`.
- A disposed input record can still show `active=true`; with no window, no capture and `disposed=true` it is not a
  live owner.

`tests/petz/test_back_yard_upgrade.py` covers both transition oracles, malformed, stale and incomplete rows, guarded
observer substitutions and clean-up when an observer is missing. Not covered: downgrades and contents the player
added.

### Back Yard natural leaf episode

```powershell
python -m tests.petz.check_browser_native_back_yard_leaf --runtime worker --out <new folder>
python -m unittest tests.petz.test_native_back_yard_leaf_source tests.petz.test_native_back_yard_leaf_oracle
node --test tests/petz/native-back-yard-leaf-observer.test.mjs
```

The check follows the first leaf that starts by itself after room entry, within 1,800 updates or 90 seconds. It
passes on both runtimes: the worker run saw an episode of four repeats with 61 draw calls, the main run two repeats
with 31. Both drew native frames 0 to 14, exhausted the original film queue, retired the actor and film on exit and
made new canonical leaves on re-entry.

The observer changes no random selection, clock or animation state. A restart of the watched leaf makes the run
incomplete instead of joining two episodes. Acceptance needs at least two distinct native frames over completed
original draw calls with intersecting drawing bounds, clip and viewport; the original group bounds may stay fixed.
This proves that frames are drawn, not that pixels are unobscured or that the leaf moves. Not covered: the rare
wind branch with all three leaves, the night groups, every leaf variant.

## Back Yard natural blinds episode

```powershell
python tests/petz/check_browser_native_back_yard_blinds.py --runtime worker --out <new folder>
```

The check watches the first natural episode of the blinds: Start from the Crib into the Back Yard, the original
hold countdown, the opening and closing films, and Reset back to the Crib. Completed draw callbacks must have
intersecting clip, actor bounds and viewport. It then leaves through Go To (the actor and film owners retire) and
returns (a new canonical owner in the Crib, 40 further updates). Bounds: 2,400 updates or 120 seconds for the first
event, 1,800 or 90 for the episode, 4,200 or 210 in all.

One episode per runtime passed: on the worker Start at tick 460, Reset at 1064, hold 587; on main Start at 1120,
Reset at 1823, hold 686. This is not a statement about frequency, and nothing is saved in it.

## Back Yard room-owned butterfly observation

The room itself, apart from grown flowers, sometimes makes a butterfly. `tests/petz/check_browser_native_back_yard_butterfly.py
--evidence-prefix <new folder>` waits for one at the game's own pace. The spawn is verified; a whole natural life
of the butterfly is not.

- **Spawn at default speed (worker).** The first room-owned butterfly appeared at tick 4700 with original lifetime
  2057. Until the bound of 6,000 updates, 1,244 completed updates held 994 distinct rectangles, and 780 completed
  draws intersected viewport, clip and draw bounds over 60 film frames. The run ended with 814 updates of lifetime
  left: retirement off screen was not seen. In another visit no butterfly spawned within the bound.
- **Spawn at Game Speed 3x (worker).** At native tick 17,220 the eighth opportunity of the room entered the
  original 5% branch and created a registered, Area-owned butterfly of the Flowers module (selector 1, adjective 2
  equal to 3, with a film, not saveable) at the original point [1030, 25], ten pixels beyond the right edge of the
  1020-pixel view. Game Speed scales the native machine and monotonic clocks; calendar time stays real.
- **Checkpoint.** A capture after the spawn excludes the butterfly and keeps the Watering Can and the Stick
  exactly. That run also held a third saved row (ID 2000, selector -1) with the properties of a Hole, which its
  decoder could not identify. `tests/petz/native_back_yard_checkpoint.py` now keeps every raw row byte, path and
  name, validates ListSize and matches all rows as a bijection against the stock and the live Hole owners
  (`isNativeHoleTable`); the observer copies the live rows and the stored checkpoint within the same capture.

Not established: the main runtime, flight seen on the picture, the butterfly's whole life and its removal off
screen.

### Controlled Hole digging, refresh and Dirt-reference cleanup

A pet digs a Hole in the Back Yard. Three checks cover it; each builds a male dog for its run
(`tests/petz/built_pets.py`). The results below were recorded when the checks imported a saved male dog. With the
built dog (worker runtime) the first two forms also ended incomplete: left alone, no Hole in the window;
with the goal selected, the first dig and its persistence across a refresh passed and the selection on the restored
Hole did not complete in its window. The `--controlled-target` form has not been run with the built dog.

- **Left alone** (`tests/petz/check_browser_native_back_yard_hole_checkpoint.py`): in 3,000 updates the dog dug no
  Hole. The capture with stock only matched every saved row (Watering Can 112, Stick 113, selector 0).
- **Goal selected** (`tests/petz/check_browser_native_back_yard_selected_hole.py`): the real GoalDigUpSprite is
  inserted once while the game is paused. It reached Plan 21 and created the canonical Hole 2000, but action 274
  was not seen and the depth stayed -1. The capture then matched three rows: the Hole (empty path, name `Hole`,
  depth -1, rectangle [-10,422,15,427]), the Can and the Stick.
- **Target and goal selected** (`--controlled-target`):

  ```powershell
  python -m tests.petz.check_browser_native_back_yard_selected_hole --runtime worker --controlled-target --evidence-prefix <new folder>
  ```

  Real mouse input moves the Case clear, lifts and drops the pet and waits for it to land. While paused, the
  fixture makes one canonical Hole through the original MakeHoleHere at [150, 400] (native floor 288, surface 1) and
  selects its original DigUp goal; it writes no position, depth, action, random value or clock. Both runtimes pass
  within 900 updates or 90 seconds per selection: Plan 21 with request 274, visible digging and depth 8. The paused
  capture equals the stored checkpoint, the Hole, Can and Stick rows matching the saved bytes one to one. An abrupt
  reload rebuilds the Hole at the midpoint of the saved rectangle, [148, 402], with the defaults of a fresh
  allocation: depth -1, frame 0 and a supported terrain film. A second selected goal digs the rebuilt Hole to
  depth 8 without adding another.

  To lift a pet the fixture presses a visible ball inside the original neck-focus rectangle, as native input
  requires; the mapped neck ball itself need not be visible (the balls picked were 26 and 52, the focus ball 54).

How a Hole is saved, from `tests/petz/native-host-object-saving.test.mjs`: Hole initialisation (`0x49ba90`) makes a
LoadInfo named `Hole` with class 4 and adjective 2 equal to 16; its saved DLL path is empty and its selector -1.
Host::Load (`0x4c15d0`) chooses the special route by the saved name, and MakeHoleHere (`0x4b0740`) rebuilds the Hole
at the midpoint of the saved rectangle with a new ID from 2000 on. The saved depth is not restored.

**The Dirt reference.** `XTSmartPtr<Sprite_Dirt*>` (table `0x5b9c78` of the executable), embedded in the pet at
`+0x4ac0`, must be recognised by reference-head destruction: the reference is detached and linked to itself and its
target cleared, without deleting the embedded member. The port lacked this route, and a Close after digging
failed. `tests/petz/check_browser_native_dirt_reference_close.py --runtime main --out <new folder>` makes Dirt
through its original factory, attaches the dog's live reference, and closes with the target still attached (main
runtime: passed).

```powershell
node --test tests/petz/native-reference-head-destruction.test.mjs tests/petz/native-adoption-toy-destruction.test.mjs tests/petz/native-sprite-hole.test.mjs tests/petz/native-alpo-destruction.test.mjs
python -m unittest tests.petz.test_native_reference_head_destruction tests.petz.test_browser_native_close_helper -v
```

The Python tests need `PETZ_GAME_DIR` and pin the table, the RTTI and the complete unlink body; the Close helper's
tests show that a session that had already failed, or fails during Close, is reported at once.

Not established: a pet choosing to dig, a Hole found and dug wholly through play, restoration of the saved depth,
other terrain and negative coordinates.

## Back Yard ants

The [ant behavior](../world/back-yard-and-asian-temple.md#ants-port-addition)
has focused component checks, separate from the earlier room gameplay checks.
The [native adapter tests](../../../tests/petz/native-backyard-ants.test.mjs)
use a real native Cheese crumb, intrusive references and a
heap-backed SurfaceMap, with a small synthetic RGBA frame and native-format
surface. They cover the shared loading gate and retry, four visitors after
101 updates, no native clock mutation, old and new dirty bounds, stable motion
identities, BGR alpha composition, clipping and surface origins, both bitmap
row directions, depth insertion, interruption, and departure beyond an
expanded room edge. An unrelated foreground actor does not flush ants ahead
of a later overlapping background actor when native order is not monotone
in depth.

The [group tests](../../../tests/petz/backyard-ant-group.test.mjs) cover
single-file entry from either edge, delaying food movement until the whole
group is inside, individual loads, all four dish grips, the two-pixel lift,
putting a dish down, claim release and mouth contact through the converted
carrying frames. Losing a target during entry preserves all four actor
identities while they retreat through their original edge. Both entry edges,
held and removed targets, and new food appearing during retreat are covered.
See [the entry disappearance fix](../world/bugs/port/back-yard-ants-disappear-during-entry.md).
They also cover group flight, a shared exit, faster movement, putting down
carried food and reversing an entering line. The adapter checks actual ant
alpha pixels against the mist contact rectangle and rejects another room's
mist. [Native mist checks](../../../tests/petz/native-garden-toys.test.mjs)
cover all four bottle types, their frame-2 contact geometry and an expired
mist's transfer to the Crib.
The [food bridge tests](../../../tests/petz/native-backyard-ant-food.test.mjs)
exercise canonical native toys, including edible thresholds, small-item
bounds, excluded water and held food, all four standard food bowls and the
Plate of Leftovers, preservation of portions and refill settings, intrusive
reference cleanup and native removal. A real Green Cat Food Bowl is carried
from natural single-file entry through approach and departure beyond an
extended room edge, using the converted ant model without repositioning the
ants. Canonical bowl sprites verify that all four contacts sit on opaque
side edges in every nonempty resting frame, including translated and scaled
bodies. All eleven food containers use real edible treats inside native
Hosts. Natural entry, pickup and complete departure checks preserve those
children and their properties while moving their body and grab rectangles
with the container in the same update. Empty containers and seed boxes are
excluded. Larger whole Cheese uses four carriers. Canonical sprites verify
opaque contact edges for every container and whole Cheese at native and
translated scales. The 57 group, food bridge, native adapter and treat-box
checks pass in Node. Component renders of every container and whole Cheese
were inspected through entry, approach, lift and carrying. These are not
browser gameplay captures.
The ordinary Host save
writer reads the moved body rectangle, and its reader restores that same
rectangle. These checks do not establish a browser refresh during a carry.

The seven [asset delivery tests](../../../tests/petz/test_backyard_ant_assets.py)
pass in Python with synthetic assets and loopback HTTP. They cover exact
export inventory and hashes, malformed and oversized packets, changed bytes,
source and prepared routes, renderer imports with the game chooser disabled,
absence without a fallback to the source tree, automatic compression, gzip
delivery and ETag revalidation. Source fixtures require no original
installation or full Oddballz bundle.

Full browser gameplay with ants has not been checked in either runtime.
These results do not establish final room appearance, lighting and overlap
acceptance, browser persistence during a carry, or a built or hosted Docker
image. The [Docker packaging](../../setup/docker.md#optional-local-image-build)
includes the packet and its sidecar validation, but those deployment checks
remain separate from the component results above.

The prepared [browser scenario](../../../tests/petz/check_browser_native_back_yard_ants.py)
has passed Python and embedded JavaScript syntax checks only. Run one case per
invocation on an approved gameplay test machine:

```powershell
python -m tests.petz.check_browser_native_back_yard_ants --runtime worker --room normal --scenario plate --out local/ant-browser-worker-normal-plate
```

Select `plate`, `small` or `spray`, `main` or `worker`, and `normal` or
`extended` independently. Each case owns fresh browser storage and records
screenshots and JSON evidence. Go To uses real UI input. Food placement uses
native toy initialization. The spray case releases a real native bottle in
code and waits for its animated mist contact, so it does not establish mouse
aiming. The observer does not create or advance ants. Screenshots still need
visual inspection, and a mechanical result alone does not establish it.

## AsianTemple inventory and refresh

`python -m tests.petz.check_browser_native_asian_temple_inventory --runtime main|worker` passes on both runtimes.

- Exactly the Snow, Rain, DayToCloudy and SleepingMonkey members registered with the Area, with their original
  tables; exactly one Bacon Treat Box; and in the Box's Host its one registered, unsaved treat (selector 1).
- Two exits free the four fixtures; re-entry keeps the Box's ID, selector, 37 properties and rectangle.
- The committed Host has one row, equal to the live Box. After a refresh, Go To restores that row, recreates the
  four fixtures and gives the Box one treat. The treat's random properties need not survive: native construction
  clears its saveability and the Box makes it again.

The runs saw `TempleSnowcloudy`, `TempleRaincloudy` and `SleepIdleAnim` without proving visible weather. Not
covered: a win of the obstacle course, stock the player added.

## AsianTemple day and night

`python -m tests.petz.check_browser_native_room_daynight --runtime main|worker --evidence-prefix <new folder>`
selects real-time mode through General Options and controls only the platform wall clock (local time 17:59:50,
18:00:00, then 05:59:50 and 06:00:00 the next day). Native timers, random numbers, weather and actors are not
touched. The original first-visit notice (string 8374, "Click on the monkey to play the mini-game.") is verified
against its native message and single OK button before it is answered.

Both runtimes pass day, dusk, predawn and dawn. Across the transitions the four fixtures and three backdrop owners
keep their identity; night, media and weather state and the settled renderer fade are checked; and the Box's
module, ID, selector, 37 properties and rectangle are compared live, committed and restored.

**A fade that legitimately ends at zero.** The original cloud-completion branches in `0x4ad7c0` can select media
and leave Area `+9cc` at zero while renderer `+b8` stays one: mode 4 clears the pending request and the cloud
state and returns at `0x4ad855` before the renderer store, and mode 2 returns likewise at `0x4ad8bc`. The check
accepts a zero area fade only with a recorded successful mode-2 or mode-4 selection of the current media, cleared
pending and active fade flags and an unchanged renderer fade of one; an ordinary completed fade still needs one.
`tests/petz/native-area-media-transition.test.mjs`, `tests/petz/test_native_area_media_transition.py` and
`tests/petz/test_room_daynight_observer.py` cover the plateau and the predicate. The passing browser runs were dry,
so this exception has not been exercised in the browser.

## AsianTemple visible precipitation

`python -m tests.petz.check_browser_native_temple_precipitation --runtime worker|main --evidence-prefix <new folder>`

The wall clock starts at minute 59 and is then advanced to the next occurrence of the minute the native weather
controller has scheduled, and held there; monotonic time and native random numbers stay real, and the check accepts
the weather the game chose. General Options then select Weather Effects with Day-Night Effects Off (daylight, radio
`4fb`, mode 0), Always Night (`4fa`, mode 3), daylight again, and Weather Off. Compressed Time (`4f8`, mode 1) is the
original 20-minute cycle and is not a command for immediate daylight.

Passed with Snow on the worker and Rain on main: one kind per runtime. Each wet stage requires matching weather,
media and night state, the same fixtures and backdrop owners, a visible weather film on screen and at least two
distinct frames drawn through the canonical renderer path; a passive observer forwards TextureDrawing once and
records its successful return with owner, group, frame and intersecting clip and bounds. Weather Off hides both
props and stops the makers. The Box is compared live, saved and restored as above, and a fresh start keeps Weather
Enabled 0 and daylight mode 0.

The Temple has no generic particle pools: its constructor (`0x10001dc0`) sets Area `+9be`, which Area entry passes
to `0x4f1980`, and the maker Init (`0x4f13f0`, `0x4f0e70`) then keeps empty pools with `+3c7c` set. Its precipitation
is the original `TempleSnow` and `TempleRain` SPR animation. The canonical frame factory routes ATWeather through
KitchenPropPhases to the common Alpo draw; `tests/petz/test_temple_precipitation_observer.py` and its Node fixture
run that import graph, its hidden guards and fault prefixes.

Not established: how long natural weather lasts, dusk and dawn during precipitation, other weather sequences,
sound.

## Scene behaviours in the Back Yard and Snow Scene

`tests/petz/native-scene-behaviours-original.test.mjs` (needs the imported assets) runs scene behaviours through
ordinary updates. `tests/petz/native-scene-travel-fixture.js` loads a scene's data packet, builds its Area through
the module's own `GetSprite`, registers the toys the scene loads by name (the Family Room toys and the starter
Stick) and queues the scene with `SetArea` (`0x4ceb10`), as Go To does; ordinary updates then run the exits and
entries, and the pets come along. Only the Shell's mouse fields change unless a line says otherwise. They are long
tests: about four minutes for the butterfly, two for the dog, ten for the Sled.

- **Butterfly.** A male cat in the Back Yard; a Flower is placed on the lawn by name, as a Case row would place it
  (synthetic). It grows to frame 1, calls a butterfly from just off a screen edge after its butterfly timer, and
  the butterfly lands on the flower's top quarter (depth 0, rest 140 to 279 ticks).
- **Watering a dog.** A male dog. The player waits six seconds
  ([quirk](../original-game/quirks.md#a-freshly-loaded-pet-ignores-the-first-spray)), closes the Case if it covers
  the Watering Can, picks the can up and pours on the dog. Every Event 14 must come from the can and the cursor.
  Hits on a dog busy with a priority-100 goal change nothing; the first hit on the free dog must give goal 24 at
  priority 99 and one of the fifteen startled actions, or goal 92 at 100 for a timid dog.
- **Sled.** A male cat in the Snow Scene, with the General Options box "No Host Characters in Scene" ticked
  (synthetic: the fixture installs no host breed). The player closes the Case if it covers the Sled and drops the
  Sled on the snow beside the cat, up to ten times, until the cat takes the Sled's goal (priority 98). The cat must
  jump on, the Sled must be launched and slide, cross a screen edge only by wrapping, and the ride must end with
  the Sled below speed 10. A vertical jump is allowed only as Alpo's off-screen recovery: the Sled stopped
  (previous speed below 1) with its top at or below the bottom of the physics screen (35 pixels less with
  On-screen Tips) comes back with its top at that bottom and speed (1 - friction)·70 + 2.
  `tests/petz/test_native_alpo_physics.py` pins the recovery bytes (`0x4ac387` to `0x4ac595`).

Tests of the faults these behaviours exposed in the port: `tests/petz/native-pet-play-selection.test.mjs`
(`FindBuryToy`, Pet `+844`), `tests/petz/native-garden-toys.test.mjs` (a butterfly at the end of its lifetime
flutters while on screen) and `tests/petz/native-sled.test.mjs` (the Sled reads the Shell's screen rectangle by its
names). `tests/petz/test_native_goal_bury_filter.py` pins `FindBuryToy`.
`tests/petz/test_native_garden_plant_eating.py` scans the executable and all 392 modules and shows that no pet eats
a plant ([quirk](../original-game/quirks-world-and-interface.md#no-pet-ever-eats-a-plant)).

`tests/petz/native-mouse-scenes-original.test.mjs` adds the Family Room Mice to the pet world fixture
(`mice: true`): before the first pet is admitted the fixture builds the start-up banner and runs the production
world initialisation (`0x4f21e0`) for the world controller's five MouseSprites (two Mice, three Cockroaches;
`0x4cab10`, `0x4cb110`) with their `+20(1)` activation, and it drops the fixture's own Area-activation override, so
that the production ResetMouse (`+468`) and Lair Host `+14` routes run. Oberon, the behaviour registry and Host
saving stay the fixture's.

- **Watering a Mouse.** A male cat the test adopts in code (a B+W Shorthair of age 33) goes to the Back Yard, and
  every Mouse arrives in one of its two Lairs. The player closes the Case when it covers the Watering Can and
  keeps the hand parked until, in one update, a Mouse is out of its hole and on screen, is not already fleeing
  (outer state 3), and part of the can is free to press; the press point is searched in 2% columns from the left
  edge, because a can beside the Case can show only a 10-pixel strip. The can is then carried over that Mouse. The
  pour must set the Mouse's trait 1 to 100 and send it to the flee state, and it must run back into a Back Yard
  hole. "No Host Characters in Scene" is ticked (synthetic): the Back Yard host is the Pig (breed class 1020,
  `0x3fc`) or the Bunny (`0x3fd`), the fixture's catalog holds only the cat's breed, and with a host
  `CreateHostCharacter` (`0x4b0e20`) would stop in `GetBreedClassLoadInfo` (`0x4bb900`). In the game the catalog scan
  (`0x4bbb70`) lists the imported `Resource/Dogz/Pig.dog` and `Resource/Catz/Bunny.cat`, so play does not reach that
  stop.
- **A Mouse in the Family Room** (`PETZ_MOUSE_PLAY=1`, 800 updates): a Mouse comes out and the cat takes Goal 47
  (`investigateSprite`) toward it.
