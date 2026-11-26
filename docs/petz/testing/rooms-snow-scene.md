# Snow Scene checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified in the Snow Scene: its inventory and refresh, decorations stuck on the backdrop, the Coal Bag and
the Sled, and the pets' snow behaviours (riding the Sled, ActCold, RunAndSlide, WatchSnowman). The room is
described in [Room contents](../world/room-contents.md).

The browser checks run the published page in headless Edge with their own storage, enter the room with the real
Go To menu and end with the game's Close, which must leave no native or platform owner. They force no actor state,
goal, weather, clock or random value unless a section says that one goal was selected. A selected goal verifies
what the goal does once chosen, not that pets choose it. Checks with `--evidence-prefix` or `--out` need a new
folder.

## Snow inventory, ground dragging and browser refresh

```powershell
python -m tests.petz.check_browser_native_snow_inventory --runtime worker --ground-drag
python -m tests.petz.check_browser_native_snow_inventory --runtime main --host-outfit
python -m tests.petz.check_browser_native_snow_refresh --runtime main
```

Both checks pass on both runtimes with both species installed (mode 2).

- **Inventory.** The two canonical Lairs with their original rectangles, no ledges, invisible ground bounds,
  SnowLites, optional Smoke, the ActCold and RunAndSlide utilities, the Coal Bag, the Sled and the canonical
  selector-1 Carrot. Temporary owners retire on exit and new ones are made on re-entry (two visits per run).
- **`--ground-drag`.** A real mouse movement from clear snow, (350, 650) to (430, 650), makes, carries and releases
  a Snowball.
- **`--host-outfit`** waits for a host to visit by itself and compares the clothing file names it wears, repeated
  rows included, with the original host LnZ. Recorded on the main runtime: two Sheepdog visits with five flat rows
  and one added row, live Ballz bindings and garment textures. Original breed IDs distinguish Chinchilla Persian
  `0x3ef` from Russian Blue `0x3f1`; only the Sheepdog outfit has been seen live.
- **Refresh.** The page is reloaded without Close or Save. The committed Host rows must be exactly the Coal Bag and
  the Sled, with selector 0. SnowLites is saveable in memory but excluded by the original ToyMatch predicate;
  Smoke, the ground and the unsaved Carrot give no row either. The fresh document makes the temporary props and one
  Carrot again, and all eight Case file names remain. A later visit from the Family Room checks retirement and
  re-entry. The Carrot count is 1 before the refresh, 1 after it and 2 after an ordinary re-entry, because each
  entry creates its own seed.

The constructed Snowball collision tests (`tests/petz/native-snowball-collision-routing.test.mjs`,
`tests/petz/test_native_snowball_collision_routing.py`) cover mixed targets and the speed override of the Flowers
butterfly; they use selected inputs and are separate from the ground drag.

Not covered: a Sled ride chosen by a pet, every weather and random branch, pixel parity.

## Snow single-species inventory and refresh

```powershell
python -m tests.petz.check_browser_native_snow_refresh --runtime worker --species 0
python -m tests.petz.check_browser_native_snow_refresh --runtime main --species 1
```

With only Catz (`--species 0`) or only Dogz (`--species 1`) installed (see
[single-species start-up](startup-and-loading.md#single-species-production-startup)), all four combinations of
runtime and species pass entry, abrupt refresh, travel to the Family Room, re-entry and Close.

- Catz has the two original Lair rectangles; Dogz has none. Both have the same Coal Bag and Sled stock, utilities,
  ground, lights and optional Smoke.
- Saved stock IDs, selectors, all 37 properties and rectangles are equal live and committed, original and restored,
  original and after re-entry. The Coal Bag and Sled have IDs 118 and 120 with Catz, 117 and 119 with Dogz. New
  temporary owners need not repeat earlier IDs.
- Unsaved Carrots: 1 before the refresh, 1 after, 2 after re-entry.

These runs do not change the installation within a profile and do not cover decoration gestures, Sled riding or
WatchSnowman.

## Snow backdrop decoration persistence

```powershell
python -m tests.petz.check_browser_native_snow_decoration --runtime worker --evidence-prefix <new folder>
python -m tests.petz.check_browser_native_snow_decoration --runtime main --mode 0 --evidence-prefix <new folder>
```

`--mode` is the installation: Catz 0, Dogz 1, both 2 (default). All six combinations of runtime and mode pass. The
check verifies its actual runtime and installation mode after every start.

A piece of Coal taken out of the Coal Bag and the room's Carrot (not a seed) are stuck onto the backdrop with real
pointer releases that must satisfy the native geometry of regions 11 and 12 and the speed test; a bounded drag of
the Case by its handle uncovers a toy when needed. Passive observers forward the original placement and Host
initialisation calls.

- **State kept.** Live and saved ID, module, selector, 37 properties and rectangle are equal; they survive two
  abrupt refreshes, then a native Close, a reopen and a second Close. Coal keeps its size, `physical=false`, film
  and rectangle; the Carrot keeps its orientation, its not-living and not-seed flags, growth stage, film and
  rectangle. The Carrot's depth is -50000 right after the drop, and inherited RunAlways `0x4a1f90` sets the settled
  unheld depth to zero; both are checked. A loader trace pins the saved geometry before InitToy. Restored owners
  stay directly Area-hosted and unheld.
- **Decoration metadata.** Each of the four stored generations (first checkpoint, two refresh checkpoints, final
  Close) holds `Current=0`, `Total=1`, the ordinal-zero bytes for Physical and Size or Physical, Orientation and
  Location, and no ordinal-one row. Recorded states: Coal size 0 on `RestingA` (frame 26); Carrot orientation 4 on
  `UsedBE` (frame 95) or orientation 5 on `UsedBF` (frame 96).
- **Why the metadata exists.** A page refresh skips the destructors that write the original decoration options.
  Without the port's checkpoint metadata a refreshed Coal became physical, changed size and fell, and a Carrot fell
  back to a living plant (its 38 by 32 `UsedBE` decoration became 31 by 33 growing artwork). The original module
  readers and destructor writers are unchanged; see
  [decoration checkpoint metadata](../world/kitchen.md#snow-decoration-checkpoint-metadata). This is a repair of
  the port's refresh, not a fix of the original game.

`tests/petz/test_snow_decoration_observer.py` covers clean-up after a wrong-mode failure and that evidence is kept
when a Close leaves an owner. The checkpoint component tests include real Application clean-up through its yielded
Save All step and rollback of options after a later graphics failure.

Not covered: every Coal size and Carrot orientation, a pet's WatchSnowman reaction, hosts, weather, pixel and
sound parity.

## Coal Bag resource and persistence checks

```powershell
node --test tests/petz/native-coal.test.mjs tests/petz/native-coal-bag.test.mjs
python -m unittest tests.petz.test_native_snow_toys
$env:PETZ_TOY_SOAK = '1'; $env:PETZ_TOY_SOAK_BATCH = 'coal'; $env:PETZ_TOY_SOAK_UPDATES = '100'; $env:PETZ_TOY_SOAK_SPECIES = 'cats'
node --test tests/petz/native-toy-soak-original.test.mjs
```

The component tests include a persistence case that writes a given decoration state through the native option
writer and restores it with a fresh option owner; it does not simulate a decoration made in play. The Coal Bag has
nine resources of 46,481 bytes in all.

The `coal` batch of the toy soak (cats and dogs; `PETZ_TOY_SOAK_SPECIES`) verifies storage in and retrieval from the
Case, extraction of a piece with the mouse and a drop on the floor, a replacement Coal child, return of the
extracted piece, 100 ordinary updates, and removal of the bag, which retires its remaining child. It does not
establish use by a pet.

## Sled actor and published resource checks

`tests/petz/native-sled.test.mjs`, `tests/petz/native-sled-construction.test.mjs` and `tests/petz/test_native_sled.py`
cover the Sled: motion thresholds, captured random and clock callbacks, script cooldowns, borrowed scene queries
and clean-up after an exception; untouched tail bytes, the relocated reference head, deletion of film and actor,
inherited byte setters and an update suspended through the family Host router; and, from the original bytes, the
complete actor bodies, tables, inherited imports, unwind metadata and the Case permission.

Toy soak batches (`PETZ_TOY_SOAK_BATCH`):

- `sled` (cats and dogs): the Case refuses the Sled as in the original; a real pick-up and drop, 100 ordinary
  updates, then removal of the actor and its film. No riding goal is selected in it.
- `sledmotion`: calls the recovered `startRiding` once on the placed Sled, keeps the shared random numbers and runs
  500 updates with the original film and sounds. A recorded run starts at speed 27, visits 86 distinct positions
  and 26 film frames and stops on update 102. This is motion of the actor, not a pet riding.

A ride that a pet chose by itself has been seen in the Node fixture; see
[Scene behaviours](rooms-back-yard-and-asian-temple.md#scene-behaviours-in-the-back-yard-and-snow-scene).

## Bounded selected Sled ride in WORKER

```powershell
python -m tests.petz.check_browser_native_snow_sled_ride --runtime main --out <new folder>
```

`tests/petz/check_browser_native_snow_sled_ride.py` (fixture `tests/petz/native-snow-sled-ride-fixture.mjs`) verifies
a ride after one selected goal, with a male cat. The player goes to the Snow Scene, moves the Case and picks up and
drops the stock Sled once. With the game paused, the original riding filter must accept the stationary Sled on
Snow ground (score 108, priority 98); one native goal with its parameters is then inserted (goal 110, plan 112,
riding state 87 in this registry). No position, action, cue, trait or random value is forced.

Passed on both runtimes:

| | Worker | Main |
| --- | --- | --- |
| Cue 0 launches the ride | tick 185, Sled speed 0 to 16 | tick 194, speed 10 |
| Moving observations in State 87 | 47 | 47 |
| Native exit of the state | tick 239 | tick 244 (State 3 at 245) |

The exit clears the relative support target and restores draw flag 1, and the pet leaves the riding state. The
shared flag `4b6c` can be reused by later states (State 35 does), so its final raw value is not evidence of a
dismount; the check requires a real cue-0 launch from false to true in State 87.
`tests/petz/native-snow-sled-ride-observer.test.mjs` and `tests/petz/test_native_snow_sled_ride_generated_source.py`
cover delegation and the negative cases (no launch, a foreign state).

An observer that compares the world by identity misses callbacks made through the runtime's scoped-world proxy;
the check's observer resolves the base world. The Case must be clear of the Sled before the pick-up.

Established: riding and dismount after a selected goal on both runtimes. Not established: natural selection of the
goal in the browser, completion of the whole goal, persistence.

## Snow behaviours of the pets

### Natural ActCold observation

One bounded observation on the worker runtime (a female cat from the adoption catalog, attitude 14 at 62, no
clothing, 1,178 updates in 60 seconds) saw no ActCold: no qualifying `fieldcb4` utility event, no accepted
execution and no completion of script 459. The 16 filter calls in that window had other inputs, among them event 13
with another target. The original Snow update gives ActCold two gated random chances on every twentieth tick, not a
certain notification, so a quiet window shows no routing fault. The result is incomplete; the behaviour has not
been seen in the browser.

`tests/petz/native-snow-scene-act-cold.test.mjs` runs the original Snow update, the Alpo notification and pet
predicate, the owned event-13 queue, event dispatch, the manager request and candidate enumeration with known
random inputs, which separate the six-draw path without a trigger from the seven-draw path with one. The real
ActCold filter and native attitude scoring give weight 19 for attitude 62, priority 98 and empty target
references; temporary GoalTokens, candidate rows and event references retire with restored reference rings.
Physiology, relationship and willingness are fixture inputs, and the test stops at the chooser: it proves neither
natural frequency nor completion of the script.

### Natural RunAndSlide request delivery

Observations of a male dog on the worker runtime, with the Door locked and the Case parked, nothing injected. The
room registers goal 112, plan 113 and state 88.

- **The request arrives.** The first natural utility event 13 (tick 180) reached the original queue, dispatch and
  filter (score 100, priority 98), then the weighted winner and an owned goal in slot 1 at tick 181. A later
  genuine event replaced the queued duplicate, as in the original.
- **Goals run, without a slide.** In 5,615 updates seven natural events gave six completed requests and owned
  goals. Each of the six ran action 460, Plan 113 with State 88, the owner's `+8a8` effect and the phase-8 `+54`
  terminal; none recorded cue 27 or sliding. The first priority-98 goal waited behind a live Goal 0
  (`actNeglected`, priority 99) before it ran.
- **Why a goal ends without sliding.** The original state code allows exits by Case overlap, by the floor test and
  by script status without cue 27; plan phase 4 counts action attempts and phase 8 can end without a slide. One
  natural generation was caught leaving through the script-status predicate, `manager+5c(3)`, at ticks 573, 578 and
  585; cue 27, Case overlap and the floor comparison were false (Y 637, floor 280, signed difference 357,
  threshold 130). This names the immediate exit condition, not why the animation reached it without a sliding cue.
- One observation ended when the dog, in State 74 with Goal 106 and Plan 109 (`wrestlePet`), was no longer a direct
  child of the Area. Original wrestling can move one pet into the other's Host, so a membership test must follow
  registered ancestors and reciprocal Host children to the current room.

A complete natural slide has not been observed on either runtime. `tests/petz/native-snow-scene-run-and-slide.test.mjs`
covers the lifecycle, Alpo, event and filter path with controlled inputs, the selection of the request and its
reference lifetimes, the movement of the temporary Goal 68 slot and goal retirement.

### Selected RunAndSlide completion

```powershell
python -m tests.petz.check_browser_native_snow_selected_slide --runtime worker --out <new folder>
```

`tests/petz/check_browser_native_snow_selected_slide.py` verifies a whole slide after one selected goal, with the male
dog (Scottie) built through the port's adoption (`tests/petz/built_pets.py`).

The check serves patched copies of the native modules it observes (`native_snow_selected_slide_source.py`). It served
them under their bare file names, so after the modules moved into `web/petz` and `web/shared` the page loaded the
unpatched ones and no observer ran: with the built dog the controlled insertion put the goal (112) in slot 0 at
priority 100, but the observer never counted it ("Controlled AddGoal did not insert exactly once"). The copies are
now served at `/petz/` and `/shared/`, where the page imports them. When the check stops, its console line gives the
status and the reason or error; the earlier runs printed only the stage.

With the observer running, the first worker run with the built dog stopped incomplete ("duplicate replaced"): about
110 updates into the selected slide, the Snow Scene's update notified RunAndSlide's event 13 (a 3 in 100 draw every
20 updates, `native-snow-scene-lifecycle.js`), the dog took it and added the same goal again, and AddGoal first removed
the queued goal with the same ID and target (`insertTask`, `native-goal-insertion.js`), the running selected one, as
the original does. Such a session cannot show the selected slide to its end, so the check repeats it in a fresh
session, three sessions in all, each with its own evidence (`attempt-<n>` in the output folder, `attempts.json`).

After travel, Door Locked, admission and Case set-up, two distinct ticks must satisfy the original floor threshold,
the active owner and viewport guards and the exact two-dimensional guard for a clear Case. If the dog is not
eligible, the check calls it with a double-click and requires Event 47, Goal 28 and movement; a pet that has not
answered within the call's window (100 updates / 15 seconds) is called again, three calls in all, and the run stops
incomplete, with the calls listed, if none is answered. It then inserts
one original goal at priority 100; it makes no producer or filter event and changes no physiology, random value,
position or state. The borrowed insertion identifies one owned generation, and everything accepted must belong to
it:

- action 460 reaches the species-direct script 1621;
- cue 27 changes sliding from false to true with positive speed, and the following frames move while slowing down;
- the phase-8 owner `+8a8` and manager `+54` completion have completed ancestors of the same generation.

Passed on both runtimes, in the runs with a saved dog's file before the check built its dog, within the bound of
600 updates or 60 seconds: on the worker the episode ran from tick 135
to 409 with 4 cue launches and 41 further moving samples, on main from tick 152 to 228 with 2 launches and 26. In
both the dog was eligible at once, so the calling branch is covered only by component tests. The
[action-namespace fix](../world/bugs/original/snow-slide-plays-an-unrelated-animation.md)
is thereby exercised in play, beyond isolated script playback.

`tests/petz/native-snow-selected-slide-*.test.mjs` and `tests/petz/test_native_snow_selected_slide_*.py` cover the
passive source wrappers, native execution and forwarding of faults, the set-up bounds, the identity of the selected
goal, completed ancestor chains, cue timing and the correlation of motion and effects; they reject natural or
unrelated episodes, stale cues, abandoned callbacks and evidence mixed across generations. The generated suites
(`test_native_snow_selected_slide_generated.py`, `..._script_generated.py`) run original test files against the
patched copies: each copy's imports resolve from the folder its original lives in (`source_path` in
`native_snow_selected_slide_source.py`: `web/petz` or `web/shared`), and an import of the original of a patched module
goes to its copy. Written for modules directly in `web/`, they had looked for modules that no longer exist once the
modules moved into `web/petz` and `web/shared` and the tests into `tests/petz`.

Not established: natural selection, calling the dog in play, persistence and reload, other pets and species.

### Bounded public WatchSnowman preparation

A Coal or Carrot decoration emits event 13. Whether a pet then selects WatchSnowman, approaches under Plan 34,
gazes and reacts has **not** been verified in the browser.

- In a worker run a Carrot was stuck at the original decoration centre (169, 115) through real input (`UsedBF`,
  adjective 47, physical 0, saveable 1). Within 1,200 updates or 60 seconds no Watch filter, goal or Plan 34
  callback was recorded. Nothing was replayed or forced. This identifies no cause and no native defect.
- Facts about picking up the Carrot that a check must respect: original `SetHolder` (`0x4a86e0`) keeps a toy held
  by the player in the Area while linking the cursor and the global held reference, so its Host is not the cursor;
  the canonical Cursor is not the MouseSprite; one press at shell point (670, 572) inside the stored grab rectangle
  (626, 555, 714, 589) picks the Carrot (ID 131) up, its film becomes `GrabbedB`, and release clears holder and
  global reference.

`tests/petz/native-snow-scene-watch-snowman.test.mjs` connects real Carrot construction and decoration at the
authored region centre to the Alpo notification, the owned event-13 queue, event dispatch, the manager request and
enumeration and the registered WatchSnowman filter. The candidate has weight 50, priority 99, the Carrot as first
target and EmptySprite as second; it keeps its targets after the event retires, and clearing candidates restores
both reference rings. Constructor and orientation random inputs and the physiology, relationship, willingness,
audio and film services are fixture inputs; the test stops at the chooser.

```powershell
node --test tests/petz/native-snow-scene-watch-snowman.test.mjs tests/petz/native-carrot-seed.test.mjs tests/petz/native-pet-event-insertion.test.mjs tests/petz/native-goal-manager-request.test.mjs
```
