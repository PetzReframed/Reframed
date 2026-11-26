# Kitchen and Family Room checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified in the Kitchen (its cabinets, taps and windows, toys stored in a cabinet and toys nested in them)
and in the Family Room (the Mouse carrying another, scenery that pets look at or walk toward, the window). The
rooms are described in [Kitchen](../world/kitchen.md) and [Room contents](../world/room-contents.md).

The browser checks run the published page in headless Edge on both runtimes unless stated, with real Go To and
mouse input.

## Kitchen interaction

`tests/petz/check_browser_native_kitchen_interaction.py` travels to the Kitchen
through Go To and then uses the page mouse on the scene's own sprites, at
points computed from their rectangles: a press (mouse down, two world ticks,
mouse up) on cabinet B's shut-door rectangle must open it (`+353c` becomes 2,
Sprite_Cabn RunClicks `4df870`); a press on the hot-tap handle (`+c8c`) must
turn it (`+3c60` set) and the sink (`+c80`) must follow it into its warm byte;
a press inside the left window (`+c84`), outside both of its handle strips'
`ClosedA` frames, must open it. `--runtime main` pins the main thread.

```powershell
python tests/petz/check_browser_native_kitchen_interaction.py
python tests/petz/check_browser_native_kitchen_interaction.py --runtime main
```

Both runtimes pass. The check guards two faults of the port it first exposed: the cabinet's PlayFoleySound gave
the sound call an output record that was not heap memory, and the window's RunClicks reused the cached 16-byte
`ClosedA` record at the same frame offset for its 20-byte sound handle.

The authored tap check runs the temporary fixture lifecycle with generated Kitchen filmstrips. Native handle clicks
drive `PourA`, `PourB`, `PourC` and `DripA`. Either tap keeps the same sink pouring after the other closes. Room teardown
writes the exact `WarmPour` and `ColdPour` bytes. Reentry restores the warm tap through the reused sink ID, while a
shifted ID starts with both taps closed and leaves the previous sink's option bytes intact. The installed checks cover
Go To, original artwork and full page reloads.

```powershell
node --test tests/petz/native-kitchen-sink-input.test.mjs
```

## Taking the Cheese from a Kitchen cabinet

`tests/petz/check_browser_native_kitchen_cheese.py` travels to the Kitchen, opens
cabinet A (`+c6c`) with a press on its shut-door rectangle, then presses the
Cheese (`Toyz/Cheese.toy`, cabinet cell 2) at the centre of its own drawn
rectangle. It drags the Cheese with the page mouse to the floor and releases
it. The Cheese must follow the mouse, leave the cabinet's Host, join the
Kitchen Area's children and stay live, with the same token, through forty
further updates, with no page, worker or runtime errors. `--runtime main`
pins the main thread.

```powershell
python -m tests.petz.check_browser_native_kitchen_cheese
python -m tests.petz.check_browser_native_kitchen_cheese --runtime main
```

Edge, both runtimes: passed. While held, the Cheese already belongs to the Kitchen Area; after release
it falls to the floor (its rectangle moves from about y 398 to y 640).

The authored check passed with `node --test --test-name-pattern="authored Kitchen Cheese" tests/petz/native-kitchen-cabinet-stock.test.mjs`.
It opens cabinet A and uses native pickup, held movement and release to verify that
the registered Cheese leaves cell two, appears once in the Kitchen, and plays
its drop and rest frames. The installed probe covers browser pointer delivery,
the original artwork and the full fall to the floor.

## Every Case toy into a Kitchen cabinet

`tests/petz/check_browser_native_kitchen_cabinet_toys.py --runtime worker|main`
(`--only <file.toy> ...` limits the toys). Cheat Options > Unlock supported toys
fills the Case. In the Kitchen the fridge (cabinet A, 3x3) is opened by
pressing its door. Each Case row's toy is taken out with the page mouse and
released over a free cell; it must land in the cabinet. It is then carried
back to the Case. Then two stacks are checked. An empty Paint Can goes into
the cabinet, and the brush dropped on the cabinet goes into the can (Host
`+14` `49e950`). An open Surprise present (lid lifted off) goes in, and the
lid goes onto it (`4a1050`). No page, worker or runtime error may occur. A cabinet must answer its child slots for
these stacked toys ([a Kitchen cabinet's child slots](../world/kitchen.md#a-kitchen-cabinets-child-slots)).

In the authored Family Room Surprise check, the first fill downloads the lid and Bubble Maker into the present.
Native input withdraws the lid and shows `RestingB`, then withdraws the maker while it produces a non-saveable bubble.
Dropping the same lid in the open band returns it to the present, aligns its bounds and shows `RestingA`.
The maker remains in the room. The installed Surprise browser probe covers Case acquisition, original animation and
art, and restoring the closed present and loose maker after refresh.

```powershell
node --test tests/petz/native-family-room-surprise-input.test.mjs
```

## Kitchen exact inventory and installation upgrades

```powershell
python -m tests.petz.check_browser_native_kitchen_inventory --runtime main|worker [--relaunch]
python -m tests.petz.check_browser_native_kitchen_mode_upgrade --runtime main|worker
```

**Inventory.** The check verifies the original sprite geometry, four ledges, three Lairs, ten temporary fixtures,
four bowls and seven cabinet children. Real input on the cabinets, the window and the tap persists through two
returns to the room: one records the native restoration to the nearest free cell, the next uses the uninstrumented
production loader. `--relaunch` adds a normal shutdown with no native owner left and restores the inventory in a
fresh page: the stored bytes must survive the page change exactly, and later native writes are checked against the
original cabinet jitter and the option behaviour qualified by ID (the old tap-on key survives, but a changed Sink
ID defaults to off). Counts, source behaviour and what is not covered are in
[Kitchen stock and restoration](../world/room-contents.md#kitchen-cabinet-stock-is-live-nested-content); the
relaunch with checkpoint storage is also in [rooms in general](rooms-general.md).

**Upgrades of the installation.** Separate profiles go from Catz to both species and from Dogz to both, each
through abrupt reload checkpoints and a further reload with both. Fresh Catz and Dogz stock is two bowls and five or
four cabinet children, with three or no Lairs; both upgrades yield four bowls, seven cabinet children and three
Lairs. Four ledges and ten fixtures stay exact. The room's and all five cabinets' OnceOnly markers become 2; the
reload with both unchanged adds no stock. Every visit compares the live contents with the committed module,
selector, ID, 37 properties and rectangle rows; the restore observations verify the native ID allocation and the
geometry paths. All four final Close operations release every tracked owner.

The passive observer preserves each native call. Milk and Bone InitToy may rebuild full-size projected bounds
before cabinet insertion. The check records the actual MoveFrameRect comparison of 57 DWORDs, computes the
nearest-empty-cell selection and checks the exact Away frame, the native jitter and the clamped placement. A return
in an equal state must preserve the saved rectangle; the accepted runs sampled 12 unequal comparisons, so the equal
branch is not covered in a browser. These are restore rules defined by the original code, not a correction of it.
Not covered: arbitrary nested contents, edits by the player and repeated alternation between species.
## Kitchen nested inventory retirement

A toy inside a toy inside a cabinet must survive leaving the room. In the port, cabinet A saved its direct
inventory with persistence 1 while the nested Host of a Paint Can in it was retired with persistence 0: after exit
the Can's native ListSize, OnceOnly and both colour keys were gone, and re-entry made a new Brush. The component
regression follows the original Host, Cabinet and Paint destructor bodies; it records option keys and four-byte
colours and is not a browser persistence test.

`node --test tests/petz/native-kitchen-paint-stack-persistence.test.mjs` passed one authored round trip.
It places a Can with its Brush in cabinet A, sets colour 4 through the Can, and retires the cabinet and
both toys with the shutdown flag clear. Reentry into a fresh native heap uses the cabinet's own `HostLoad`.
It restores one Can and one Brush with the saved IDs, selectors and properties, reciprocal ownership,
both four-byte colour options, and the authored cabinet and Can mouth offsets. The installed probe covers
the Case, browser pointer delivery, original artwork and page refresh.

`tests/petz/check_browser_native_kitchen_paint_stack.py` (helper `tests/petz/native_kitchen_paint_stack.py`, observer
`tests/petz/native-kitchen-paint-stack-observer.mjs`, tests `tests/petz/test_native_kitchen_paint_stack.py`) puts a
real Brush into its Paint Can and the Can into a cabinet through the Case and the mouse, with an empty roster and
both species installed. Both runtimes pass:

- Can 141 and Brush 142 keep their IDs, selectors, all 37 saved properties, the default colour 7 and their
  reciprocal ownership.
- After exit the Can's native options hold ListSize 1, a 692-byte AlpoInfo row, OnceOnly 2 and explicit four-byte
  colour-7 values for Can and Brush.
- All nine raw saved rows are consumed exactly on re-entry and again after a refresh; the cabinet rows include all
  seven stock modules.
- Geometry follows native cabinet insertion and the projection of the Can's mouth; absolute screen coordinates
  need not stay the same.

This covers the Paint stack, not every toy or inheritance path.

## Mouse carrying and sustained Family Room checks

Component tests of a Mouse that carries another Mouse, and the original evidence (needs `PETZ_GAME_DIR`):

```powershell
node --test tests/petz/native-light-frame-host.test.mjs tests/petz/native-mouse-update.test.mjs tests/petz/native-shift-sprite-update.test.mjs
$env:PETZ_GAME_DIR = '<Petz 5 installation>'
python -m unittest tests.petz.test_native_mouse_update
```

The constructed Mouse-to-Mouse test calls the real Mouse `+108`, places the carried child through the inherited
`+3c` and `+10c` geometry, merges a nonempty held dirty region through `+28`, `+48` and `+44`, and verifies balanced
automatic frames and the rejection of an unknown table. It sets the carrying up itself; it does not establish a
natural pick-up in play. The source tests pin the original Mouse vtable slots, the complete `47f4a0` update and
`47f510` wrapper, and the order of callback capture and pointer reload.

The same constructed fixture runs through the real browser host and the module-worker transport:

```powershell
python -m tests.petz.check_browser_worker_mouse_shift
```

The check loads `tests/petz/native-mouse-shift-fixture.js` through its own Application initialisation, payload and
storage wrappers, arranges two constructed Mouse owners, a film header and the carried and held pointers, and
calls the real Mouse `+108`. It verifies the child rectangle `[118,80,158,140]`, the dirty-region rows
`[118,80,158,140]` and `[300,400,330,450]`, no automatic frame left and the rejection of an unknown class. A second
browser context changes only the served ShiftSprite module so that the Mouse is removed from the AlpoSprite gate
`native-shift-sprite-update.js` uses (`isNativeFrameActorTable`; the served module rejects table `0x5b7124`), and
must then show `Native shift sprite update requires invokeNativeShiftSpriteUpdateVirtual.` through the real worker
transport. Production files are not changed. This is coverage of a constructed branch in the worker, not a
natural pick-up or a whole session.

Two things such self-serving worker checks need:

- A check that serves the module graph from its own `ThreadingHTTPServer` needs the 128-connection listen backlog
  of `PetzHTTPServer` (`request_queue_size=128`). The worker's static graph reaches about 1,180 modules, and a
  refused module request shows as "Worker Application failed to load." or "Failed to fetch dynamically imported
  module".
- A stand-in `createBrowserNativeApplication` must provide every member the worker reads after creation, among them
  `gameSpeed.subscribe`.

`tests/petz/check_browser_game_reset.py` reads `Resource/Catz/Calico.cat` from `PETZ_GAME_DIR`.

A longer check on the production page, with an empty roster and real Go To input:

```powershell
python -m tests.petz.check_browser_native_mouse_carrying --runtime worker --ticks 1800
```

A run of 1,801 updates in the Family Room on the worker passed. The observer is installed before travel and passes
each original phase-8 update through unchanged; it recorded 18,211 Mouse dispatches over five actors, with the
active Mouse in states 1 to 5 and no fault. In no observation was `+330c` set: natural carrying did not occur, so
the carrying branch is covered only by the constructed tests above. The run does not reproduce the reported stop
that led to these tests, and it makes no claim about pets or long sessions.

## Family Room scenery speed during pet locomotion

On the page (both runtimes pass), the fireplace is switched on and off with the mouse, 300 updates are observed and
50 more after switching off. In both runs a male dog chose the Fire background actor as its target by itself, and
a read-only query on that target returned speed 0 with no temporary stack left.

## Family Room ledges and scenery look-ats

    python tests/petz/check_browser_native_family_room_ledges.py

This check starts a male cat and a female dog (`--pets mixed`, the default) on the production page in both
runtimes (`--runtime worker|main|both`); `--pets cats` starts a cat pair instead. The pets are admitted to the
Family Room, and the world runs
`--updates` updates (default 3,000). Every 60 updates the check points each
pet's script look-at target (`+3384`) at the next Family Room scenery actor:
Fire, the Window, Snow, Rain or DayToCloudy. PopScript then asks that actor's `+34` and `+28` (see
[A script's look-at and hold targets](../engine/look-targets.md#a-scripts-look-at-and-hold-targets)).
The report counts the samples spent in BounceDock (State 19), LedgeJump (47)
and OnLedge (48), and names the objects the pets looked at and aimed at. The
check fails on any native fault, and when no sample was on a ledge.

Without the look-at routes the worker run stops at the first look-at, at `+c6c` Fire (`rva0x6a14`). Edge, both
runtimes, 3,000 updates each: passed. The worker run sampled BounceDock 25 times and pointed 97
look-ats, the main run 16 and 69. No sample was in LedgeJump or OnLedge, so standing on a ledge is not covered by
these runs.

The default pair is a cat and a dog, which do not mate. A cat pair can
conceive, and its Hart announcement then updates in the room (see
[The Hart's world update](../pets/breeding-and-litters.md#the-harts-world-update)).

## Event 17 from the Family Room window

A window opened by the player sends event 17 to the pets
([event 17 from scenery and props](../pets/cursor-goals.md#event-17-from-scenery-and-props)).
`tests/petz/native-family-room-window-pet-original.test.mjs` admits a fresh cat
built from its breed to the original Family Room, opens the window with a real
left click and runs 300 updates. `tests/petz/test_native_pet_event_get_love.py`
pins GetLove (`4b2670`), HandleEvents' single `+268` call, the window's push
of event 17 at `10002f56` and the `+268` slot of all 612 AlpoSprite classes.
`tests/petz/native-pet-event-dispatch.test.mjs` checks that the Family Room's
scenery tables answer `+268` with 0 and that an unknown module still stops.
`tests/petz/check_browser_native_family_window_pet.py` (default both runtimes)
adopts an Alley Cat through Pick A Pet, clicks the window open with real input
and runs 300 more updates; it passes in both runtimes.

## Bugs

- [A pet walking toward the Family Room scenery stopped the game](../world/bugs/port/pet-walking-toward-family-room-scenery-stopped-the-game.md) (port): The locomotion dispatcher lacked the scenery's speed query.
