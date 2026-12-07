# Circus and Wild West checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified in the Circus (Wagon shelves, the Cannon, the band and the balloon machine, the Short Stool, host
gifts) and in the Wild West (inventory, the pump and trough, found toys, the Bird Feeder, the Desert Tortoise, the
Tumbleweed, the Prairie Dog game, host gifts). The rooms are described in
[Room contents](../world/room-contents.md) and [Hosts](../world/hosts.md).

The browser checks run the published page in headless Edge with their own storage, use the real Go To menu, the
Case and the mouse, and end with the game's Close, which must leave no native or platform owner. A check that
selects one random gate still lets the original draw happen; it verifies the selected branch, never how often the
branch occurs. Checks with `--out` or `--output` need a new folder.

## The Circus Wagon shelves' class slots

```powershell
python -m tests.petz.check_browser_native_wagon_shelf_classes --runtime worker
```

With an empty roster and all supported toys unlocked through Cheat Options, the check goes to the Circus and, with
real page input:

1. takes the Paint Can out of the Case onto the floor (its RealFillOnce puts the brush in the can);
2. pulls the brush out of the can and drops it on the floor;
3. puts the empty can on a Wagon shelf, where it must show AwayB plus the row depth (row - rows + 5), which is
   Sprite_PCan `+2cc` (`0x49eee0`);
4. releases the brush over an empty cell away from the can: the brush must go into the stored can (its `+1a8`
   `0x49e300` and Host `+14` `0x49e950`), not into the cell.

Edge, both runtimes: passed. On the first shelf cell the can showed frame 8 (AwayB 5 plus depth 3);
with the brush in it, AwayA plus depth (frame 3).

## Circus components and staged room acceptance

- **Area.** `tests/petz/native-circus-area.test.mjs`, `native-circus-area-lifecycle.test.mjs`,
  `native-circus-room-contents.test.mjs` and `native-circus-room-contents-original.test.mjs` (the last needs
  `PETZ_GAME_DIR`) cover Area construction, shared override dispatch, regions and boundary, first-fill placement of
  the Cannon, shelf lifetime, resumable updates, both layout compositions (band, balloon machine) and ownership
  after native exceptions. The first-fill test uses real `createNativeShellStorage` for its rectangle and checks the
  original midpoint floor query for left edges 0, -120 and 150, species modes 0 to 2 and explicit values 0, 1, 256
  and 257, with the floor query before the gate, the fixed Cannon placement, no random draw and stack release. The
  original-artwork case loads every band and machine group, verifies eight and four actors, parent links and
  borrowed dials, and retires all actors and film references; empty film-cache records stay allocated (band: 3
  allocations, 180 bytes; machine: 9, 608), so it is not a claim of an empty heap.
  `tests/petz/test_native_circus_area.py` pins the complete bodies, tables, composition coordinates, capture of
  random and import values, reloads of automatic pointers, deletion contracts and the numeric Shell DWORD reads at
  `0x10003efe` to `0x10003f10`.
- **Resources.** The Circus packet holds 56 original resources (8,928,160 bytes); tests verify container and
  resource hashes, data-only transport, six distinct host-clothing modules, canonical handles, exact bytes, leases
  and rejection before publication.
- **Props.** LocalCircusProp and ArtPart, Balloon and Pump tests include the original films of all three balloon
  colours, completion of inflation, the ready and burst callbacks and retirement of owners. The checkpoint treats
  the registered raw owner aliases of all four Circus prop classes by native address after canonical Host casting
  and refuses another owner before any write.
- **Authored Cannon interaction.** `node --test tests/petz/native-circus-cannon-input.test.mjs` passed
  with generated filmstrips. The test follows LoadLoc admission, a fresh FuseLoc press after the room-entry
  resting frame, both firing frames, reparenting the Confetti Ball to the room, two burst bounds,
  retirement in the Crib and the 40-tick cooldown. It records audio and physics calls at their boundaries.
  The browser probe exercises dragging and full physics with installed artwork.
- **Wagon.** `tests/petz/native-circus-wagon-original.test.mjs` checks the first fill with five toys, grid and Away
  placement, native option serialisation and a fresh HostLoad, with immediate saving and deletion as well as
  deferred removal in an active world. With a Coal Bag, a Fish Treat Box and a Nest Bed in the three spare cells it
  checks extraction and return of children, rejection by a full shelf, ejection from a basket, refill of a
  container after native save and load, and retirement of all descendants.
- **Balloon burst reaction.** The pet's reaction to a burst (`0x502010`, event 9, virtual `+7c0`) has branch,
  callback, continuation and exception-ownership tests; source tests verify all 32 breed imports, the complete
  body and its eight-state unwind map.
- **Toys in a Node session** (need `PETZ_GAME_DIR`):

  ```powershell
  python -m tests.petz.check_native_stool_original --species both
  python -m tests.petz.check_native_circus_toys_original --batch confetti --species both
  python -m tests.petz.check_native_circus_toys_original --batch cannon --species both
  ```

  Stool and Confetti are taken from the suitcase, updated and removed. The Cannon is loaded with Confetti by the
  mouse, its fuse lit, the ball launched and exploded, and the cooldown completed.

The shared Area-ledge tests keep the case of the corrected
[absent-ledge removal](../world/bugs/original/removing-an-absent-ledge-corrupts-the-list.md).

Component tests do not establish use of the Stool by a pet, host visits or the room on the page; those follow.

## Published Circus acceptance

```powershell
python -m tests.petz.check_browser_native_circus_inventory --runtime main --published
python -m tests.petz.check_browser_native_circus_interactions --runtime worker --published
```

`--published` uses the tree's bundle; without it the checks expect a candidate bundle built by
`python -m tests.petz.prepare_native_circus_candidate`, which was how the room was accepted before it joined the
catalog.

- **Inventory** (both runtimes). Each run reaches both layouts, band and balloon machine, on natural first entries
  (the native random numbers are unchanged; `--attempts` bounds the contexts), revisits each and refreshes the
  page. A return keeps the existing layout owners while the Wagon shelves are retired and recreated; a fresh page
  keeps the five shelf toys, in their native cells and with their identities, and one Cannon. A different layout on
  a fresh page does not count as the return visit of a layout.
- **Interactions** (both runtimes with a candidate bundle, worker with the published one). In every context shelf
  Confetti is loaded into the Cannon and the fuse lit: launch, explosion, retirement and cooldown through mouse
  input. Band contexts see instrument animation and real sound playback. Machine contexts inflate and take a
  balloon, inflate its replacement and burst it through the pump; the bursts seen cover all three colours.
- **Rearranged shelf** (`tests/petz/check_browser_native_circus_shelf_rearrangement.py --runtime main|worker
  --output <new folder>`, both runtimes). The Gold Hoop is moved with the mouse from cell 2 to the empty cell 0. The
  check verifies reciprocal Wagon ownership and all five stock toys and compares every serialised AlpoInfo field
  with the live rows at exit, re-entry, page refresh and final exit: identities and cells 0, 3, 4, 5 and 6 survive
  without duplicate stock. The Close of this run exposed two Stool boundaries with their one-byte vectors left
  allocated; a Stool boundary still registered in its parent Area is now retired with the Stool, without touching
  owners DownloadArea already retired (component tests for both Stool module identities, nested ownership and real
  deleting dispatch).

These are player-driven checks with an empty roster. They do not establish what pets do in the room, host gift
outcomes or pixel parity with the Windows game.

### Player-driven pet occupancy and boundary notifications

```powershell
python -m tests.petz.check_browser_native_circus_pet_stool --runtime main --out <new folder>
python -m tests.petz.check_browser_native_circus_stool_rider --runtime worker --output <new folder>
```

- **A pet on the Short Stool** (both runtimes). The player places a male cat on the stock Stool with the pointer.
  Native State 48 keeps the Stool's ledge and support; the occupied flags prevent grabbing the Stool and putting it
  in the Case. Lifting the pet releases the occupancy and restores both flags; the player then picks up the Stool
  while the pet still holds its boundary reference, and both boundaries move to their original off-screen
  rectangles without a notification failure.
- **Two original routes this needs.** WagonShelves' canonical Circus root (RVA `0x6650`) inherits `GetActive` at
  `+0x1e4`, which returns false through `0x4b2670`; the shared target-class dispatch recognises only that registered
  root and slot. Boundary SetRect sends the `+0x1e8` notification: the original Pet, Cat and Dog roots and all 32
  breed modules inherit `FixLedgeMove` (`0x4ad580`), a `RET 4` that does nothing.
  `tests/petz/test_native_sprite_boundary.py` pins the call bytes, base tables and breed import thunks; the default
  route resolves canonical actor, record and raw-allocation tables, keeps the precedence of an explicit callback
  and rejects unknown classes.
- **A ball riding the Stool** (both runtimes). The player moves the Stool from the Wagon, finds a Tennis Ball in
  the Case and drops it above the seat. Both original obstruction decisions are false, both owned ledge candidates
  are seen, and the ball mounts with the Stool's rider and holder links; moving the Stool releases them. A refresh
  and re-entry restore the Stool's identity, saved position and rebuilt ledges, and the ball can be placed again.

Not established: a pet finding the Stool by itself, persistence of an occupying pet, other breeds.

## Circus host gift attachment and refresh

```powershell
python -m tests.petz.check_browser_native_circus_host_gift --runtime worker --gift "Striped Circus Ball" --out <new folder>
```

`--gift` is `Striped Circus Ball` or `Red and Yellow Circus Ball`; both pass on both runtimes. The original 30%
action draw, 20% gift draw and two-way index draw of the first host are recorded before the declared selection; the
80% rule for repeat hosts is unchanged, and the hook is removed when the original generator has completed.

Each run keeps the attached gift allocation through the native KillHost drop when the player leaves, verifies that
the host is retired, and returns to the Circus for a paused checkpoint. The 692-byte saved row, all 37 properties,
native ID, module, selector and the rectangle before Init equal a completed HostLoad in a new document; the
namespace is `Circus`. The Red and Yellow gift (ID 136) is told apart from the shelf's ball of the same module (ID
133, under `Circus_Shelves A 3000`): a matching module name alone does not pass.

The gift helpers of the Circus and the Wild West keep the original seven-argument ScriptSprite attachment call,
with the unused zero between the ball and the following arguments, and GetBall takes only selector 3; source tests
pin the call stack and the callee's return size.

Not established: natural gift frequency (in play, a gift needs the 30% branch and then the 20% draw), the Goal 42
delivery, pick-up by the player, export through the Case, every host species.

## Wild West staged room components

- **Resources.** `tests/petz/test_native_wild_west_resources.py` and `tests/petz/native-wild-west-resources.test.mjs`:
  module and resource identity, data-only transport, the nine-module clothing dependencies of both host outfits,
  all 82 resource loads, balanced leases, and rejection of omitted, duplicate, changed or executable payloads
  before publication. On the page the packet also carries the shared `PRARIEDOGHOST` resource: 83 resources,
  16,632,441 bytes.
- **Area and contents.** Construction, regions and the single ledge (projected canonically before its pending
  pointer is published; physics enumeration, destruction and allocation-failure clean-up); the room-content
  coordinator with the original spawn draws, partial initialisation, first fill and teardown.
- **Props.** The saloon doors with both 85-frame sequences of the original `DOOR_X1` (the original's missing
  closing-group look-ups included; sound requests are observed, not played). The Wanted Poster: the displaced
  reference head, embedded picture-frame bitmaps, the `WANT_X1` aperture, click hit tests, publication of the
  native notice vector, persistence of the picture file name and failure clean-up. The pump: all four films, handle
  input, trough behaviour, every ambient branch, rejection of unknown dispatch tables, the trough's captured
  Drinkable interface after a root-table change, and the refresh of the derived table in the shared prop update.
- **HummingBird.** Two complete flights with 12 original frames and 106 and 105 distinct positions; the off-screen
  actor survives, launches again and releases its owners at deletion. A source test bounds the audit of what can
  launch it to direct code references, exports and absolute pointers of the module.
- **Gopher.** The shared `PRARIEDOGHOST` artwork, arrival, both idle branches and clean-up.
- **Bird Feeder.** Component tests, and cat and dog sessions (`tests/petz/check_native_bird_feeder_original.py`):
  taken from the Case, mounted, two birds over 118 positions and 12 frames, departure when it is picked up,
  retirement 25 updates later, 100 ordinary updates with a pet.
- **Themed toys** (`python -m tests.petz.check_native_wild_west_toys_original --batch <name> --species both`): all
  six pass cat and dog sessions of 100 updates with pick-up, drop and retirement. The four finds go through the
  Case; the Desert Tortoise and the Tumbleweed are refused by it, as in the original (their 1003 load-info flags
  are `0x1`). Tortoise hide operations keep the original difference between a captured Reset import and the import
  reloaded after speed and random callbacks.
- **Drinking from the trough.** Pet State 37 recognises the trough's original `SpriteDrinkable` interface at
  `+0x3c60` without treating it as a `Sprite_Bowl`. Finite water consumption is an intentional port behavior,
  described in [room contents](../world/room-contents.md#wild-west-resource-inventory-and-gameplay-boundary).
  [Authored supply fixtures](../../../tests/petz/native-wild-west-trough-supply.test.mjs) exercise both room sets:
  three levels consumed through completed lowering films, busy and empty sip rejection, three manual pump
  strokes per refill, the level-three cap, ambient drops that leave an empty trough empty, and immediate option
  writes followed by reinitialization. [Targeting fixtures](../../../tests/petz/native-wild-west-trough-targeting.test.mjs)
  exercise the actual trough initializer, heap-backed scene candidate selection, supplied-target Eat filtering,
  empty/refilled eligibility and Plan 24's canonical `+0x258` docking route at five headings. They isolate pet
  temperament and motion endpoints and do not establish naturally selected browser drinking. The
  [missing docking dispatch](../world/bugs/port/wild-west-trough-drinking-dock.md) has its own defect record.
  The separate [original-asset fixture](../../../tests/petz/native-wild-west-trough-drinking-original.test.mjs)
  selects a sip event for a male cat after a real script-pop call and exercises the original trough film.
  Original-asset checks have not been rerun for finite consumption. The earlier bounded WORKER handle check
  observed counter 2 to 0 and water level 1 to 2, but no qualifying trough request in the following observation
  window. Natural Plan 24 and State 37 drinking remains unverified in the browser.

## Wild West candidate browser acceptance

```powershell
python -m tests.petz.check_browser_native_wild_west_inventory --runtime main
```

Both runtimes pass. The check verifies the single original ledge, no Lairs, four linked pump actors, the door, the
Wanted Poster, the gopher, the inactive hummingbird and exactly one Bird Feeder. Entry, return and abrupt refresh
keep this inventory; the eight mandatory temporary owners retire on exit and are recreated on return. The live
checkpoint excludes exactly the native temporary find and the Tortoise; exported finds and unrelated toys stay
eligible, and the save and load fixture verifies the native LKV rows, reference ownership and rollback without
changing actor flags. The runs selected no conditional find, Tortoise or Tumbleweed.

### Wild West toys and Prairie Dog outcomes

`python -m tests.petz.check_browser_native_wild_west_toys` (both runtimes pass):

- Arrowhead, Fossil, Longhorn Skull, Rattlesnake Tail and Bird Feeder are taken from the real Case after the unlock
  cheat; the finds are dropped and picked up again; the Bird Feeder is mounted on the Family Room wall with both
  HummingBird children live.
- After an abrupt refresh the five actors keep IDs 131 to 135, all 37 adjectives, their settled rectangles and
  Physical state. The restored feeder has no birds, because the only bird allocation is in the original Drop slot
  (vtable `0x38b0+0x19c`). All five are picked up again.

**Bird Feeder departure**
(`python -m tests.petz.check_browser_native_bird_feeder_departure --runtime worker --out <new folder>`, both runtimes
pass): a feeder dropped on a hanging region of the Family Room creates two birds, which move, animate and orbit
(about 100 updates). Picking the feeder up clears its borrowed slots and sets the departure flags of those two
birds in the original callback; their deleting destructors complete about 24 updates later, both owners leave the
registry and 41 further updates follow. The feeder is hung in the Family Room because the Wild West's
initialisation fills regions 4 and 6 and leaves the hanging region 3 empty. The check chooses a hanging position
clear of the wall picture from the native grabbable bounds.

The authored case in `tests/petz/native-bird-feeder-travel.test.mjs` mounts the
Feeder and lets both birds reach their orbit. A fresh native pickup clears the
Feeder's bird references while the birds remain registered. Their own flight
updates then carry them off screen and retire both actor and filmstrip owners.
It passed alongside the authored room-travel case.

**Leaving the room while the feeder hangs.** Area::RealExit (`0x4af3c0`) asks every sprite still in the room for
`+1b0`, `+10`, `+1c` and `+20`. The birds (table `3520` of `Bird Feeder.toy`) answer AlpoSprite::FixSound
(`0x4098f0`) and XSprite `0x4b2670` (false) for the three tests, so they stay in the Family Room while the player is
away; `tests/petz/test_native_area_activation.py` pins those slots through the module's import thunks.
`tests/petz/native-area-exit-feeder-birds-original.test.mjs` hangs the feeder with real presses, goes to the Back
Yard and back, and finds the feeder hanging with both birds. `tests/petz/check_browser_native_bird_feeder_room_change.py`
does the same on the page (Edge, both runtimes: passed).

`node --test tests/petz/native-bird-feeder-travel.test.mjs` passed one authored
round trip. A native press, drag and release mounts the Feeder in Region 3
and creates both birds from generated filmstrips. The native room requests,
transition and `RealExit` keep the Feeder and both registered birds in the
Family Room while the cursor visits the Back Yard. The same birds resume
flight when the player returns. Room entry uses a headless cursor-placement
service. The installed probes cover browser pointer delivery, room-entry
media and the original art.

**Prairie Dog** (`python -m tests.petz.check_browser_native_prairie_dog --win --reload-outcome`). The check
imports the test male cat, built through the port's adoption (`tests/petz/built_pets.py`). It waits for the pet to be on screen before clicking the Gopher, plays legal
moves chosen from the observed board without replacing native randomness, computer moves or prizes, and with
`--reload-outcome` saves, closes and relaunches, which resumes in the Wild West. Each runtime won a round with a
prize the game chose (a Goldfish Bowl on the worker, a Red Picture Frame on main; 1 win in 1 game), and the
statistics and the prize survived Save pets, Close and relaunch. Those runs used a saved male cat's file, before
the check built its pet.

What the check must respect, from the original:

- **Where a press grabs the pet.** The pet input phase (`0x4d2860`) takes a fresh right press over any of the pet's
  balls inside the square around ball 2, the scruff
  ([picking up](../pets/carrying-calling-feeding.md#carrying-calling-and-hand-feeding-1)). A sitting cat can hide
  its scruff ball, so the check presses the pixel of that square that lies over one of the pet's balls, outside the
  Case, nearest the scruff's own point.
- **Which hole the pet is on.** The game takes the hole under the pet's draw point (`+34`, the middle of its
  rectangle) after the release, when the dropped pet has already fallen: the built male cat's middle was 25 pixels
  lower one update after the release and 50 lower at the update that took the hole. The check lets go with the held
  pet's middle between 20 pixels above the hole's top and 10 below it, which lands inside every hole for a fall of
  26 to 50 pixels. Released 29 pixels below a top-row hole's top, the drop was taken as outside every hole (no move;
  its `+300` with 5).
- The Case, dragged above the board by its handle, falls back onto the pump within 20 updates (`[0,153,307,385]`).

Three routes of the port that the game needs: the application notice `0x20a9` and `0x20aa` uses its own 20-byte
view at frame+12; world initialisation compares Host-save casts by native address (the pump's registry entry is its
raw allocation, and Host slot `0x10` is `Host::SaveToyz`, `0x4c18d0`); and the State 12 Hair Ball count query
reaches each area candidate's `+68` and `+18c` through the shared candidate dispatcher. Tests:
`tests/petz/native-mini-game-launch.test.mjs`, `tests/petz/native-application-world-initialization.test.mjs`,
`tests/petz/native-pet-state12.test.mjs`, `tests/petz/test_native_arabia_area.py`,
`tests/petz/test_native_wild_west_pump.py`.

### Published Wild West acceptance

The Wild West, its seven toys and the `wildWest` and `miniGames` packets are in the catalog. With the
tree's bundle the bundle start-up check registers the scene and all seven toy descriptors, and the inventory, toy
and Prairie Dog checks above pass on both runtimes.

## Prairie Dog rules and original resources

- **Rules.** The board rules, turn processing, child behaviour, initialisation and shared prize creation are
  covered by component tests; the rules are verified for all 19,683 board states, including the original winner
  priority and ties in move selection. Prize tests run real Host toy initialisation and keep borrowed names and
  live receiver changes across the sound, Area and smoke callbacks.
- **Original resources.** A component run constructs the game, its thirty-eight board children, the shared smoke,
  the controller and the entrance gopher. Real film updates reach a win of the computer and complete the terminal
  animation; termination increments the games played, restores the gopher, clears the controller and balances
  heap, automatic frames and film-cache ownership. Its pet input is an adapter, not mouse input.
- **On the page.** A lost round on the worker (the game's forty allocations freed, games played incremented) and a
  won round on main (a Striped Circus Ball awarded through the original download path, with its film and Area
  admission; both counters incremented) pass with the Case first moved by its handle. That move reaches the nine
  original Wild West drop-target tables, which canonical dispatch follows through their inherited methods. A
  completed round also needs the canonical identity of the Ledge reference, so that its release does not free the
  pet that borrows it.

## Wild West found-toy export and retirement

```powershell
python -m tests.petz.check_browser_native_wild_west_found_export --runtime worker --out <new folder>
```

A find the room spawned (`--name`: Longhorn Skull by default, or Arrowhead, Fossil, Rattlesnake Tail) is picked up,
put in the Case, taken to the Family Room, taken out, saved, and kept across an abrupt refresh and a return to the
room. The check selects only the original InitTemp find gate and kind, after the native draws; later entries skip
that gate so that a new find cannot be mistaken for the exported one. The Longhorn Skull passes on both runtimes:
saved and restored identity, selector, rectangle and 37 properties match and later travel keeps one exported toy.
The other three finds have not been run through the whole export.

Putting the find in the Case retires the live actor and keeps its catalog entry. The Wild West's raw `fieldc90`
borrower used to outlive that retirement, and the next checkpoint read freed storage. `native-wild-west-finds.js`
clears only canonical Wild West slots that hold exactly the retiring allocation, before base destruction; other
finds, copied Area tables and replacement owners are untouched. This is a lifetime safeguard of the port, not a
verified defect of the original.

## Selected Tumbleweed checkpoint

`tests/petz/check_browser_native_wild_west_tumbleweed_checkpoint.py --runtime main|worker --out <new folder>` passes
on both runtimes. Its server controls only the input of the Tumbleweed gate in `InitTemp`: the original random call
still happens, and the gate then receives a selecting value on the first entry and a skipping value on a fresh
entry. An observational hook records the live Tumbleweed (registered, original film, `saveable=0`) just before the
automatic checkpoint and the stored generation just after its commit: the Wild West roster holds the Bird Feeder
and no Tumbleweed. After an abrupt reload and return there is no restored or duplicate Tumbleweed.

## Selected Tumbleweed rolling and viewport projection

```powershell
python -m tests.petz.check_browser_native_tumbleweed_rolling --runtime worker --out <new folder>
python -m unittest tests.petz.test_native_tumbleweed_rolling_source tests.petz.test_native_tumbleweed_rolling_oracle
```

`native-tumbleweed.js` reads the numeric left edge `Shell.field2ac.left` of the embedded RECT. The original module's
RunUpdate (RVA `1650`) reads the DWORD at Shell `+2ac`; comparing the RECT object itself chose the off-screen branch
even for a sprite inside the view. All four strict intersection comparisons and the original rolling and
retirement branches are kept. Component tests use canonical Shell storage, both headings, negative and shifted
viewports and edges that only touch; six tests pin the original bytes.

The browser check passes on both runtimes. The spawn draw is consumed before its gate is selected; everything else
runs normally. A passive observer requires the same canonical owner, at least twenty distinct update ticks with
rectangle motion, a successful original 50% decision inside the viewport, continuation of the film group and a
successful return of the enclosing update; a wrong 50% or 20% viewport branch rejects the run. In the main run,
decisions inside and partly overlapping the view returned zero at ticks 70 and 109, a 20% decision fully outside
returned zero at tick 210, and continuation inside succeeded at tick 261.

Not established by the two Tumbleweed checks: natural spawn frequency, removal off screen, long rolling.

## Wild West host gift integration

```powershell
python -m tests.petz.check_browser_native_wild_west_host_gift --runtime worker --gift Arrowhead --out <new folder>
python -m tests.petz.check_browser_native_wild_west_gifts --runtime main
```

- **Selected gift** (`--gift` Arrowhead or `Rattlesnake Tail`; both pass on both runtimes). The original 50% action
  draw, 20% gift draw and two-way index draw of the first host are recorded before the declared selection; the 80%
  early return on repeat visits is unchanged. The generator completes its goal insertion and reference clean-up.
  Each run proves the reciprocal attachment; travel to the Family Room runs the native KillHost drop and keeps the
  gift allocation, and the host is freed. Back in the Wild West the gift's 692-byte row, 37 properties, module,
  selector, native ID and rectangle before Init equal a fresh HostLoad in a new document. The room's own temporary
  find at `+c90` cannot stand in for the host's gift.
- **Natural visits** (`check_browser_native_wild_west_gifts`; it builds its male cat for the run, and the runs below
  imported a saved male cat's file, before it built its pet). On
  main, a Chihuahua host created a Rattlesnake Tail and attached it at tick 7700; passive delegates tell a host's
  gift from the room's random finds, the next observation confirmed the live film and the Goal 42 target, and 203
  more updates ran before a Close without owners. A worker run of sixteen visits saw nine natural host arrivals
  (Chihuahua and Alley Cat, both original outfits) and three random finds, and no gift branch. The observers use
  the ScriptSprite parent and reciprocal holder links, not the unrelated Alpo holder field. Carried-sprite drawing,
  tugging and shift-geometry dispatch have regressions against the four canonical find modules.

Not established: natural gift frequency, the complete Goal 42 delivery and hand-over to the player, export through
the Case.

## Wild West pump passage

```powershell
node --test tests/petz/native-wild-west-floor-original.test.mjs tests/petz/native-wild-west-area.test.mjs
python -m tests.petz.check_browser_native_wild_west_pump_passage --runtime main --out <new folder>
```

The Node tests need `PETZ_GAME_DIR`. The first reads `SRF/WILDWEST` from the installed `Wild West.env`, verifies its
hash before and after, and checks the port's correction against every authored horizon column: only columns 12 to
39 become 344. Material bytes and the second surface array stay exact; direct floor queries, inclusive
lowest-horizon queries and the invalidated average agree. Area tests cover initialisation, unchanged ledge
construction and leaving unknown map dimensions alone. A scene-sort test covers an overlapping pet crossing in both
directions with zero ground offset, which needs the per-update dirty flags.

What the correction removes, measured before it: a walking pet in State 4 with one foot at x 318 over horizon 624
and another at x 328 over horizon 344 had its rectangle shifted from `[256,365,379,473]` to `[256,539,379,647]`, a
jump of 174 pixels down ([defect and correction](../world/bugs/original/wild-west-pump-pushes-pets-down.md)).

The browser check (`--scenario all|walk|drops|lower`) starts with real pick-up and drop input, gives only a native
Goal 34 target for walking and advances with the real Debug Step. Both runtimes pass: walking behind the pump, a
drop on the pump, a drop on the trough and a drop in the foreground have no downward correction of the constraint
in any sample (48, 52 and 135 samples in the worker run). Paused pictures show the walking pet before the four pump
parts in draw order, a supported pet in State 48 after them, and a pet dropped low in State 1 in the foreground.

## Wild West pump base toy contact

Loose toys collide with the lower stones and the trough shell, while the upper pump and the path behind it stay
passable. The footprint is 24 interior row bands of the original `SPR/PUMP_X1` `PumpA` frame: every included pixel
is opaque, and no bounding box fills the empty upper-left area. Contact sweeps the toy's bottom edge, so a tall
toy's picture can cross the pump while its feet stay behind the base. The response uses each item's native rebound
adjective and surface material; rolling friction and tangential motion are kept, and contact in the air keeps the
projected trajectory. Held toys, mounted toys, pets and other rooms are not affected. The code is in
`web/petz/native-wild-west-area-construction.js`, `web/petz/native-alpo-physics.js` and
`web/petz/native-alpo-physics-motion.js`.

```powershell
node --test tests/petz/native-wild-west-pump-collision.test.mjs
python tests/petz/check_browser_native_wild_west_pump_collision.py --runtime worker --toy ball --out <new folder>
python tests/petz/check_browser_native_wild_west_pump_collision.py --runtime main --toy pillow --out <new folder>
```

- The Node test (needs `PETZ_GAME_DIR`) covers whole native rolling and falling updates, ball restitution, sliding
  of other toys, corner normals, surface material, fast sweeps, releases inside the footprint, translated pump
  bounds, the bypasses and containment in the original pixels.
- The browser check uses the original toy factory, real Case movement and mouse pick-up and release. For the
  rolling approach it sets only native speed and heading. Worker: a Rubber Star Ball (rebound 98, friction
  adjective 2) reverses after reaching the base from the right. Main: a White Pillow (rebound 19, friction 33) is
  deflected and settles beside the base. No sampled rolling position is inside the footprint; a drop inside the
  base ends outside it and a drop behind stays behind.

Browser coverage is one ball on the worker and one other toy on main; the general coefficients and the response in
the air are covered by the Node test.

## Desert Tortoise held-facing viewport correction

```powershell
python -m tests.petz.check_browser_native_tortoise_facing --runtime worker --out <new folder>
```

The port treated Shell `+2ac`, an embedded rectangle, as its numeric left edge. The original strict intersection
then failed even for a held Tortoise inside the view, and the Tortoise reversed direction on successive updates:
before the fix every one of twelve stationary windows at 20, 40 and 60 FPS showed alternating headings. Reading
`field2ac.left` corrects this without changing the original turns outside the view, the retirement below the
bottom or the animation queues. It is a defect of the port, not a fix of the original.

Both runtimes pass: twelve stationary windows of twelve distinct native ticks each, with the same held actor, a
settled mouse position, strict overlap with the viewport and constant heading and film. A held Tortoise may enter
its original hiding state. The worker run used a Tortoise that spawned by itself, the main run the original Host
factory. Component tests with real `createNativeShellStorage` cover both directions, shifted and negative viewport
origins, partial overlap, edges that only touch and the original retirement.

## Desert Tortoise directional redraw

```powershell
python -m tests.petz.check_browser_native_tortoise_rendering --runtime worker --fps 40 --out <new folder>
```

The [defect of the original and its fix](../world/bugs/original/desert-tortoise-leaves-stale-pixels.md):
a Tortoise that changes direction left overlapping left and right images in the native output.

- **Component.** The original-resource regression uses the canonical Tortoise constructor and the real virtual
  dispatcher, with both directional SPR resources from the original module. Twelve combinations cover resting
  state 0, dropped state 6 and held state 7, both directions, and Stand frames of equal size or Walk frames of
  unequal size: the kept frame index, centre, dimensions and the dirty flags are checked without an animation step
  or a random draw. Repeating the same direction adds no damage.
- **Browser** (`--fps` 20, 40 or 60). The optional Tortoise is made with the original Host factory under temporary
  room ownership. With an acquired native display lease and `nativeWorldFrameOutputVector` (which must contain the
  Tortoise), four samples of normal animation, one held and one released give byte-identical crops of the native
  output before and after a full repaint at the same tick, frame and position: six comparisons, no differing
  pixel. The crops include the ground around the Tortoise, so a fragment outside its current shell would fail.
  A comparison is valid only with a display lease and the renderer's embedded actor vector.

## Desert Tortoise retirement and checkpoints

The port's Wild West `+c98` slot is a borrowed pointer. A Tortoise that retired before the room was cleaned up left
it naming freed storage, and the world checkpoint could fail reading it. The destructor clears matching slots in
registered Wild West areas before freeing the actor; unrelated owners are untouched. This is an ownership fix of
the port.

`python -m tests.petz.check_browser_native_tortoise_rendering --retire-only --runtime worker --out <new folder>`
makes the Tortoise with the original Host factory, requests its normal deferred removal, runs 30 ordinary updates,
verifies the owner freed and `+c98` null, and takes a world checkpoint (worker runtime: passed). It verifies the
retirement and checkpoint path, not a spawn or an exit below the screen that happened by themselves.

## Natural Wild West visits and the pump's on-ledge query

A worker-runtime observation, made while the picture selection of the Wanted Poster was verified, completed 20
ordinary visits to the Wild West (through tick 2,184) without changing a random value or an actor's state. A
Tortoise appeared on the second and the ninth visit; only the Bird Feeder appeared in the committed room rows; an
abrupt refresh with the first Tortoise present restored no duplicate temporary actor; the final Close left every
tracked owner at zero. The run sampled no find and no Tumbleweed. An earlier, incomplete run saw a Tortoise and a
Tumbleweed together and refreshed correctly, but its observer then read a retired Tumbleweed pointer, so it does not
count as acceptance. The observer script is not tracked.

The populated-room on-ledge regression (`tests/petz/native-wild-west-pump-original.test.mjs`) uses the original
Pump-class `+0x1e4` imports: the pump, its handle, the trough and the water keep the original false answer through
their captured canonical tables, and copied tables stay rejected. Observation of a populated room with a host is
separate from this query regression.
