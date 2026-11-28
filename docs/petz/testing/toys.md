# Toy checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about individual toy classes: the Night Lights, the Paint Brush, holes, bowls, treat boxes,
cheese, mugs, the Milk Bottle, toys spawned at run time, the garden toys, plush toys, feathers and flying bugs,
and two shared routes (SetUsed and a pet nosing a toy away). The toys are described in [Toys](../world/toys.md),
[Toys in the port](../world/toys-in-the-port.md) and [Toy interactions](../world/toy-interactions.md).

Tests named `test_native_*.py` compare the port with the bytes of the original program and modules and need
`PETZ_GAME_DIR`. Node tests named `*-original.test.mjs` run on the imported assets with pets that the fixture
builds through the port's adoption code (`tests/petz/native-built-pet-fixture.js`); "a male cat" below means such
a built pet unless a saved pet is named. Browser checks run the published page in headless Edge with their own
storage and real input, end with the game's Close (no native or platform owner may remain) and need a new folder
for `--evidence-prefix` or `--out`.

## Night Light container ownership

Component tests of both Night Lights (Cat and Paw) cover the update and a slow, unobstructed drop with a
canonical Basket Host or a null parent, which failed on the original's unchecked Area lookup, and keep the
behaviour at an outlet directly in a room, the ordinary update and geometry work, physical and off drops, the
random draws and the boundary for unknown RTTI. The
[bug-fix record](../world/bugs/original/night-lights-crash-in-a-container.md) explains the trigger
and the correction.

```powershell
python -m tests.petz.check_browser_native_castle_contained_theme --species 0 --runtime worker|main --evidence-prefix <new folder>
python -m tests.petz.check_browser_native_castle_paw_basket --runtime worker|main --evidence-prefix <new folder>
```

- **The Castle's own Cat Night Light.** With only Catz installed (`--species 0`) the Castle has the Cat Night
  Light without any theme or random branch being forced. The check uses Case Search, folds the Case and moves it
  away from the light (the open Case otherwise covers the light's place), then picks the light up and drops it
  into a Wicker Basket. Exact tokens and reciprocal Host membership show that it is kept across leaving and
  re-entering the room. The parsed parent and child checkpoint rows must match in module base name, ID, selector,
  all 37 properties and rectangle before and after a browser refresh (this is not equality of raw bytes or of
  path spelling). A freshly initialised light is physical 0, layer -50000 and `catlightoff` (fresh Clock
  initialisation reads Physical with default 0); after the drop, in the Basket and after restoration it is
  physical 1, layer 0 and still `catlightoff`. Passed on both runtimes.
- **A Paw Night Light from the Case.** Unlock supported toys and Case Search supply the Paw light and a Basket in
  the same Catz Castle. The Castle's own Cat light and SpellBook stay distinct, retire on exit and are made again
  on re-entry; the nested Paw's ownership survives. One parent Basket row and one nested Paw row match as above
  after a refresh; the Paw stays physical 1, layer 0 and `pawlightoff`. Passed on both runtimes.

No native ownership, animation, clock or random state is forced. These checks cover the Basket in an empty-roster
Castle. They do not cover other containers, a light carried out by a pet, the stock of the Haunted Mansion or
use at a wall outlet (next section).

## Night Light outlet placement and persistence

The PR component runs both Night Lights with authored filmstrips. Native press, drag and release place each light in
the Family Room's outlet. The General Options radio handler and room transition select the normal, bright and normal
lighting groups in order. The checkpoint writes the explicit `Physical` byte as 1 on the floor and 0 when mounted.
Native HostLoad restores the mounted layer, ID, selector, rectangle and reciprocal room ownership in a fresh heap.
Ordinary updates light the restored toy. Unplugging and dropping it outside the outlet restores the off group and
checkpoints `Physical` 1 again. The installed browser probe also covers Case acquisition, original frame bounds and
page reloads with both lights in the same room.

```powershell
node --test tests/petz/native-family-room-night-light-outlet.test.mjs
```

```powershell
python -m tests.petz.check_browser_native_night_light_outlet --runtime worker|main --evidence-prefix <new folder>
```

In an empty-roster Family Room, the Cat and the Paw Night Light are taken one after the other through Unlock
supported toys and Case Search. Each is dragged to region 13: the held rectangle must fit the outlet, the speed
be at most 1 and no other grabbable actor overlap before release. Mounting may come from the ordinary Update or
from Drop; the check does not attribute it to one. General Options then selects Always Day, Always Night and
Always Day again, and the room's transition and each light's `...on`, `...onBright`, `...on` groups are observed.
No clock, source, animation, ownership or random override is installed. The brighter sprite need not stay wholly
inside the outlet rectangle: the Paw's bright frame extends three pixels above it while its centre stays inside,
as the native Update leaves it.

Six committed checkpoint generations compare complete Family Room rows (module, ID, selector, all 37 properties
and rectangle): seven rows after the Cat light, eight after the Paw. Each light's name and signed ID form its
Physical option key. The byte must be explicitly `01` on the floor before mounting, `00` before the reload while
mounted, and `01` before and after the final reload in the off state; a missing option cannot pass as zero. The
Cat's mounted reload precedes its removal; the Paw's mounted reload also keeps the Cat off. Three reloads keep the
rows and the expected physical and layer state. Ordinary updates select the current lighting group; saved
animation queues are not claimed. Both lights end physical 1, layer 0 and off.

Passed on both runtimes. Not covered: other placements, rooms and containers, and pets.

## Saved toy ID collision restoration

The authored Kitchen checkpoint test saves a Paint Can and Brush in a cabinet,
moves the live pair to the room, and changes its colours and identifying
adjectives. Loading the cabinet again assigns unique IDs and reads the saved
colours under the old IDs. The restored Brush first reads colour 11. Its normal
Added behavior then applies the Can's colour 3. The original pair keeps colour
9 and its live properties. Checkpointing both pairs writes the nested rows and
paint colours under their current IDs. HostLoad in a fresh heap restores all 37
properties, distinct IDs and reciprocal room, cabinet and Can ownership.

```powershell
node --test tests/petz/native-kitchen-paint-stack-persistence.test.mjs
```

Both authored Kitchen cases passed. They use generated filmstrips and an
in-memory options store. The installed probe below also covers the complete
room stock, original artwork and a page refresh in both browser runtimes.

`python -m tests.petz.check_browser_native_host_save_id_collision --runtime main|worker --evidence-prefix <new folder>`
(with `tests/petz/native-host-save-id-collision-fixture.js`) sets up a selected collision with saved Paint Can and
Brush rows. Without the correction the Can's keyed colour resets and its old nested AlpoInfo is not read. See the
[defect and its correction](../world/bugs/original/saved-toy-id-collision-loses-keyed-state.md).

- **Load.** Both runtimes keep all 37 saved properties, recover the saved Can and Brush under unique live IDs,
  read the old colour keys and leave the original pair unchanged. The Can keeps adjective 26 = 31 and colour 3;
  the Brush keeps adjective 26 = 42 and reads saved colour 11 before the ordinary Added sets its final colour to
  the Can's 3. The discriminator between the two is adjective 26, not property 0, and a Brush's colour does not
  survive Added.
- **Checkpoint and refresh** (`--reload`). Eight room rows and two Host rows of one child each, all four explicit
  colour option values under the current IDs, IDs 131 to 134, all 37 saved properties and reciprocal ownership
  survive a real checkpoint and a page refresh.

The collision is set up, not played; the mouse-driven Paint Can and Brush check in the Kitchen is under
[Kitchen and Family Room checks](rooms-kitchen-and-family-room.md). The core and reader component suites include five
reader collision tests that fail against the uncorrected reader.

## Paint Brush added to a Wicker Basket

The six original-source checks in `tests/petz/test_native_wicker_basket.py` include
both Wicker Basket and Nest Bed getter targets, the original predicate order
and the conditional downstream call. This corrects port dispatch and does not
change the original containment or colour rules.

`tests/petz/native-paint-brush-basket-added.test.mjs` exercises real Wicker properties and Brush Added: kept
ownership and colour, propagation of the Paint Can's colour, the raw deleted-byte values 0, 1 and 254 for both
Basket classes, and rejection of forged tables.

In the browser, both runtimes take Brush 132 of colour 7 out of Can 131 and put it into Wicker Basket 133. A
refresh rebuilds the same IDs and colour with new actor tokens and reciprocal Basket ownership. Taking the Brush
out again leaves it in the Area and the Basket empty.

## Paint Brush carried by a pet

`tests/petz/native-paint-brush-pet-added.test.mjs` (`PETZ_GAME_DIR` set) adds the
factory Brush to the Host of a constructed Pet published under each of the 32
breed tables (loaded from the original modules) and runs Brush Added through
the toy update dispatcher. The pet answers `+68` and then `+18c(2)`, the Brush
keeps its colour, and the screen's allocations and automatic frame retire. A
pet marked for deletion stops the screen before the adjective read. The
dispatcher returns the raw `+1c8` byte (0, 1 and 254) and the adjective DWORD,
and a copied breed table stays unrouted. The three tests fail against the
previous dispatcher with the browser's stack.
`tests/petz/test_native_toy_update_pet_and_set_used_routes.py` pins the Brush's cast
and screen (`49dc10`, AdjMatch table `5b1554`, `4ca170`, `4ca4b0`), the two
getter bodies, and, for every breed module, that its one AlpoSprite class has
the registered vtable with `420c90` and `4206c0` at `+68` and `+18c`.

`tests/petz/native-paint-brush-hosts-added.test.mjs` runs the same Brush Added with
the factory Brush in the other Hosts it can enter: a Kitchen cabinet (Kitchen.env's
Sprite_Cabn), the Treasure Chest, a Surprise present, the Coal Bag and a
constructed Mouse. It repeats the deleted-host, raw-byte, adjective and
copied-table checks for each, and both of its tests fail against the previous
dispatcher. The Python test also pins those five tables' getters, the cabinet's
drop test (`4dfa90` asks `+144` and answers 2), its move into the cabinet's Host
(`4dfc00`, `4cdf00`) and the Brush's caseable byte (`49d45a` stores 1).

`tests/petz/check_browser_native_paint.py` imports the test male cat built for the run (`tests/petz/built_pets.py`;
the runs below used a saved cat's file, before the check built its pet). Without the route it stopped when the cat
picked up the dropped Brush. With it the cat picked the Brush up on both runtimes:
the Brush sat in the cat's Host with its colour, the cat's adjective 2 was -1, and the game ran on, saving the
cat every minute. The check as a whole is described under
[Paint colour and menu components](toy-families.md#paint-colour-and-menu-components).

## Loose Paint Brush Case return

`tests/petz/native-paint-brush-case.test.mjs` covers the correction: only a canonical Brush directly owned by the
current Area is accepted, hosted children are kept, and the Brush retires through ordinary Case retirement
without a Brush row being added to the catalog. Removal of a Can and the refill of a fresh Can are still covered.
`tests/petz/test_native_paint_module.py` includes the original paired descriptor flags, the Brush constructor's
caseable byte, the inherited getter and the Case Host's rejection.

In the browser, on both runtimes: returning the loose Brush to the Case retires that actor; the empty Can
survives a refresh without a replacement Brush; returning the Can and taking a fresh one supplies the ordinary
Brush; taking it out and choosing Cleanup removes both toys. All 133 catalog descriptor tuples and the Case
option bytes are unchanged (the descriptor order can be rebuilt on refresh).

## Sprite_Hole and MakeHoleHere

`tests/petz/native-sprite-hole.test.mjs` covers the hole's construction
with its own `+3c80` head and Family Room toy kind, surface naming, the
`MakeHoleHere` allocation/ID/initialization/area order and the no-allocation
null path. It also covers digging and filling, both drop-acceptance results,
the depth-3 drawing gate, the fullness message, child centring and clipping, the
update's recentring and dirty calls, destruction, initialization order and
Plan 21's Area `+100` routing. `tests/petz/test_native_sprite_hole.py` requires
`PETZ_GAME_DIR`. It pins the seven bodies, the DownloadArea `+100`/`+128`
bindings and export names, the exact override sets of both hole tables, the
virtual-base offsets, and the `Hole`, art path and `HoleA` strings. The Adoption
resource tests count the three added `HOLE_*` sprites (47 resources, 15,328,034
bytes).

`tests/petz/native-pet-drop-sprite-into-hole.test.mjs` builds a real Sprite_Hole and
a real Red Shell and runs StateDropSprite (`4fcfa0`) at drop cue 3 with the
hole as the drop target, as Plan 21's bury drop (DropSprite2 `+678`, action
276) does. The hole's Host `+14` (`49bdd0`, then `4c1c60`) makes the toy a
child of the hole Host, clipped to the hole rectangle, and answers 1. Another
child of the hole Host, clipped to the hole rectangle, and answers 1. Another Host slot on the hole still stops at the explicit
boundary. A dog burying a toy by itself through ordinary Beach or Back Yard updates has not been observed from
start to end.

`tests/petz/native-dog-dig-original.test.mjs` uses a male dog and runs
Go To to the Beach. The player closes the Case. The synthetic steps are:
- inserting GoalDigUpSprite (`5be290`) at priority 100, twice; the second
  carries the hole as its second target, as the goal's own filter (`53bad0`)
  sets it from GetHoleToDigUp;
- writing a 1024×768 client rectangle into Shell `+2ac..+2b8`, as WM_SIZE's
  `479140` does, once the first hole is dug (at 640×480 the Banner's strip
  along the bottom edge lies over the sand's toys). The Node renderer stays
  640×480.

Ordinary updates and real mouse input then:
- make a hole through `MakeHoleHere`, with Host table `5b000c`;
- dig it from 0 to 100 with action 274;
- the player drops a toy on the hole while it is still full, as soon as the
  plan has passed its phase 16 (the cursor inside the hole's rectangle,
  `+1a4` → Host `+14`); the toy must be one the dog can take in its mouth,
  so not the Beach Ball, whose adjective 8 is 100 (`+38c` refuses it);
- the dog refills its hole to 0 over the toy (action 275) and the goal ends;
- GetHoleToDigUp (`+3f4`) finds the hole;
- the second goal digs the toy back up: action 274, then picking it out with
  action 277 into the dog's mouth (`+3c38`), then refilling the hole to 0 with
  action 275.

The first goal runs to its end, which is the refill; this depends on the
[`GetAllToys` correction](../world/toy-interactions.md), without which the goal was displaced while the hole was
full. The dog then goes to the Family Room and back to the Beach without a fault. The test takes several minutes;
run it with `--test-name-pattern="Beach: a dog"`. With the 640×480 view kept for the second goal, the dog circles
the clamped edge point and the dig-up assertion fails (see "Holes below the view" in
[Toy interactions](../world/toy-interactions.md)).

## Sprite_Bowl food and water bowls

`tests/petz/native-sprite-bowl.test.mjs` constructs all seven bowl modules
and checks their module tables, relocated `+3c88` head and constructor state,
including the single constructor `rand`. It covers:

- the per-module `+2e4` adjectives in `rand` order, and the five portions that
  food bowls store on both branches;
- `Eat` from full to empty with the `UsedA`..`UsedF` frames, the rush and normal
  refill timers, and water bowls that never empty;
- `IncrementSize`, the medicated byte, `SetRush`, `SetUsed` with its drop
  sound, and `GetEatOffset` directly and through the toy virtuals;
- silent slow drops and the water slosh variant;
- `RunAlways` refilling one frame per expired timer and `RunUpdate`'s grabbed
  frame;
- the refill on entering a type 4/5 host through the AlpoSprite host cast;
- a State 37 bite on a real bowl: the medicated check, the bite and the
  `+84(0, 5)` reset when the bowl reaches its bite size;
- balanced teardown of all seven modules.

`tests/petz/test_native_sprite_bowl.py` requires `PETZ_GAME_DIR`. It pins the
`Sprite_Bowl` span and `GetEatOffset` hashes, the 22 recovered root slots and
both host slots, the `Grabbed`/`Dropped`/`Resting`/`Used` names, `FrontA` and
the two RTTI names. For every module it pins the file hash against the
inventory, the `GetSprite` body and constants, the filmstrip prefix, the same
slots through the module thunks, the three module-local slots and the hashes of
their bodies.

**A pet eating from a bowl taken from the Case, in the browser: open.** Two worker observations with the saved
male dog and a Gray Dog Food Bowl held on the cursor did not reach a meal. The original Eat filter accepted the
bowl (weight 800, priority 98) and one native `AddGoal` kept Eat in slot 1 behind `actNeglected` at priority 99;
Eat became current with Plan 24 at phases 1 and 5, and was then displaced by Goal 25 `enterPetDoor` at priority
99, the Eat target staying suspended in slot 1. No State 37 call and no effect of a meal was seen, and
persistence was not attempted. This natural displacement is not classified as a defect. A check of this workflow
must observe all ten goal slots and let a queued instruction start by itself, without reinsertion or changed
priorities, needs, poses or random values. The walk-up check below covers eating from a bowl the check places.

`tests/petz/native-pet-bowl-eating-original.test.mjs` is a long observation of
a male cat, made hungry, beside a real Red Cat Food Bowl. With the
default drop point and 700 updates it asserts at least one State 37 entry, at
least one bite, no bowl move while the cat walks up to eat (goal 23 before
the first State 37), no obstruction shove (the bowl's `Alpo` state 3) while
the cat holds the plan's bowl order, and no release of the bowl under the
eating cat (the
[Plan 24 order fix](../pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md)).
`PETZ_BOWL_UPDATES`, `PETZ_BOWL_X` and `PETZ_BOWL_Y` change the run;
the eating assertions apply only to the default drop point. With
`PETZ_BOWL_DRINK=1` a second observation (3,000 updates, about 100 seconds)
places a White Water Bowl, empties the fullness trait, and asserts
at least one State 37 entry with drink action `0x19d` and an unchanged water
level. It also asserts that no obstruction shove happens while the cat holds
Plan 24's bowl order. Other shoves in that run come from the Case, after the
cat carries the bowl into its area, and from the scene sort keeping an
overlapping pair in its old order. `PETZ_BOWL_DRINK_UPDATES` changes its length.
The cat first drinks at update 2,547, so a run of 2,000 updates ends
before he does and fails the drinking assertion: a pet
[does not look for water](../original-game/quirks.md#a-hungry-pet-does-not-look-for-water), and
the eat goal for the bowl waits behind goals of higher priority.
`tests/petz/test_native_pet_food_selection.py` (`PETZ_GAME_DIR`) pins the food
search's water term, the predicate's "not equal" test and the eat filter's
water tiers.
With `PETZ_MUG_DRINK=1` the same observation places only a Hearts Mug
(`PETZ_MUG_NAME` picks another mug; `PETZ_MUG_UPDATES`, default 1,000). It
asserts no native boundary, at least one State 37 entry with drink action
`0x19d` and an emptied mug (`3c6c = 1`). In the recorded run the cat took
goal 23 at update 150 and entered State 37 six times, all drinking; the first
sip emptied the mug. With `PETZ_CHEESE_EAT=1` only the Cheese is placed
(`PETZ_CHEESE_UPDATES`, default 1,000); the run stops if the eaten cheese is
freed and asserts only no native boundary. In a 3,000-update run the cat took
goal 23 for the cheese throughout but chose Plan 86 `snubSprite` (food he does
not like, Pet `+4dc`) and never ate it.

`tests/petz/test_native_pet_suppress_auto_transition_routes.py` requires
`PETZ_GAME_DIR`. It pins Pet `+bc` as `SupressNextAutoTransition` (`480a60`)
and `+b0` as `ResetAllLayeredActions` (`480620`) in the three EXE Pet tables
and all 32 breed tables. It also pins the `+84(2,5)`, `+bc` call pairs in
BounceDock's prediction (`57e0f0`), Plan 61 nudged and the action state's peer
reset. `tests/petz/native-pet-suppress-auto-transition-routes.test.mjs` checks that
those three modules route `+bc` to the transition suppression and leave
layered actions alone.

`tests/petz/test_native_plan_eat_drink_from_bowl_redock_order.py` requires
`PETZ_GAME_DIR`. It pins that only the goal-ending GoalManager `+54`/`+58`
reach Pet `+2e0` (`5523f0`), which clears the behind-the-bowl order
(`+3b8c`). It also pins that Plan 24's failed-dock phase 7 only jumps back
through GoalManager `+68`, and that the re-approach bodies never write
`+3b8c`. It also pins that the original phase 4 stores the order before its
`+654` dock call, and that the scene sort compares an overlapping pair by
depth only when one of them is marked (`4c1d82..4c1dd3`), which Plan 24 and
its walk bodies never do. Together these pin the original defect that the
port corrects. `tests/petz/native-plan-batch-h.test.mjs` checks the corrected Plan
24:
- phase 4 leaves no order and marks the pet for re-sorting (`+3b78`);
- phase 8 sets side 1, or 3 for a type 6 target, before `+680`;
- phase 0 clears only its own bowl's order and marks only that case;
- phase 1 marks the pet on every update, and phases 5, 9 and 13 do not (this
  test fails on the module before the walk-up mark);
- phase 7 only jumps back through `+68`.

`python -m tests.petz.check_browser_native_food_bowl_walk_up --runtime worker|main --out <new folder>` (`--updates`,
default 3,000; `--after`, default 300) runs Plan 24 on the published page. It adopts an Orange Shorthair through
Pick A Pet, places a Red Cat Food Bowl at (540, 400) in the Family Room through the room's own toy initialisation
and lowers the cat's fullness trait to 5, as the Node observation does; ordinary updates then decide what he
does. A world hook after each scene sort records, during the eating goal, his State 37 entries, his walks up
(phase 1), every update of a walk on which he is over the bowl with his bottom more than 10 pixels below the
bowl's (a crossing), and every release of the bowl with the sprites the resting-toy rule names. It requires that
he eats (and 300 updates more), that he is drawn in front of the bowl on every crossing, and that no release
names him.

Passed on both runtimes. The main run had 12 walks up and 88 crossing updates, on every one of
which he was drawn in front of the bowl; the worker run had one walk up and no crossing. No run released the bowl
during the eating goal. Whether a walk crosses the bowl is the cat's own course, so a run without a crossing
passes with or without the walk-up mark; the crossing that shoved the bowl is reproduced deterministically only
by the Node observation above.

## Sprite_TBox treat boxes

`tests/petz/native-sprite-treat-box.test.mjs` covers all eleven treat
box modules:

- box and treat construction, tables, relocated heads and constructor bytes;
- box and treat `+2e4` adjectives in `rand` order, including Healthy and the
  three Candy Hearts variants;
- treat `+2e0` paths, module filmstrip tables, and the Candy Hearts heart and
  banner draws;
- box foley and Olive's single sound;
- `GetDropTest` over the inner rectangle and under the cursor;
- the Candy Hearts banner copy while held;
- `MoveAlpoInside` deleting a returned treat;
- `Pet +4d4` eating a treat from its adjectives;
- factory selectors 0 to 2, `GetFilmstrip` paths and balanced teardown;
- Bacon Treat Box and Spider Snacks Box: Beef adjectives, which slots route to
  the module overrides, Bacon's treat sound list and box art (both filmstrips,
  sounds and banner), `+40` recentring, and the `+198`/`+19c` groups after
  each module's base (Bacon's box replays ToySprite's `GrabbedA` first).
- the Olive, Popcorn and Cotton Candy treats' extended grab rectangle outside
  the Case, the original one in the Case, and Beef and Spider Snacks unchanged;
- FixRects restoring the last child's grab rectangle on an unmoved call.

`tests/petz/native-treat-box-original.test.mjs` places a real Beef Treat Box in the
Family Room of the pet world through `Host::InitFillToyz`. It checks the
first dispensed treat and the refill when that treat leaves. It then runs
`PETZ_TREAT_UPDATES` (default 600) updates with a male cat made hungry
through his fullness trait only. It requires no native boundary, a treat in
his mouth and a rise in fullness:
- he takes the eat goal (23), stalks and pounces on a treat (states 31, 30 and
  32), carries it and eats it around update 500, and fullness rises from 5 to 9;
- reaching that needed the treat classes' SetUsed (`+274`), held-sprite
  geometry, Draw (`+70`) and `+10` routes, Pet `+7b8` (the eat-event reaction)
  and the exits of Pet `+7d4`;
- with `PETZ_TREAT_UPDATES=3000` the run passes all 3,000 updates (one meal,
  a treat in his mouth on 7 updates, no boundary). It used to stop at update
  1,594, when the port's BallState row view read a cleared row's stale word
  for the eaten, freed treat; see
  [Eat state 37](../pets/pet-states.md#eat-state-37-and-toss-states-7981).
  `tests/petz/native-script-attachment-core.test.mjs`
  reproduces that read: attach, clear, free the sprite, then attach again
  through a fresh core.

`python -m tests.petz.check_browser_native_treat_box_press --runtime main|worker --out <new folder>` presses the Olive
Treat Dish and the Popcorn and Cotton Candy Treat Boxes with real mouse input, without pets. It uses Unlock
supported toys and Case Search to take each box from its Case cell and drop it on the Family Room floor. For each
box, a press in the middle of the visible treats must take a treat, and a press on the lower body must lift the
box. `--measure` only places the boxes and saves crops; `--boxes` chooses other treat boxes for measuring. Both
runtimes pass; without the extended grab rectangle the pile pickup fails. The check does not exercise restoration
after a refresh.

The shared FixRects of the port had a fault of its own: it set the child's grab rectangle only when the box had
moved. In the original the unmoved branch rejoins before the `+22c` call (`4a4f2e` to `4a4ee5`, the module bodies
`10001688` and `10001698`, Sprite_SBox `4a2a40`, the seed boxes of the earlier games), so the grab rectangle is
set on every call, and the port now does the same. The pickup failure above does not depend on this correction.

`tests/petz/test_native_sprite_treat_box.py` also pins the original inner heights, the unmoved FixRects branch
rejoining before the last child's `+22c` update, Pet `+7b8` (`501f50`), the `+7d4` switch (events 0, 2, 4 and 20)
and Alpo `+6c` (`4a85e0`) on every Family Room toy class.

`tests/petz/test_native_sprite_treat_box.py` requires `PETZ_GAME_DIR`. It pins both
EXE tables against ToySprite, the two Host overrides, `GetTBoxable` and
`GetMoreRoom`, and for each module its file hash, filmstrip names and exact
module-local slots. For Bacon and Spider Snacks it also checks the extra
overrides and the exe base each `+198`, `+19c` and `+200` calls first.

## Sprite_Food cheese

`tests/petz/native-sprite-food.test.mjs` covers the Cheese module:
- cheese and crumb construction, tables, heads and constructor bytes;
- both `+2e4` adjective sets in `rand` order, and the crumb's variant draw,
  which also runs when the first-time flag is clear;
- the crumb's `+2e0` filmstrip and banner paths and its module filmstrip tables;
- `GetNewCrum`: `DLLNew(2, own path, 1)`, the cast, `InitToy(1, 0)` and `+38` at
  the cheese's `+34` centre through the crumb's captured table;
- the crumb's `+198`/`+19c` groups for variant B through ToySprite's pickup and
  release;
- factory selectors 0 to 2, `GetFilmstrip` paths and balanced teardown of both
  heads.

`tests/petz/test_native_sprite_food.py` requires `PETZ_GAME_DIR`. It pins both EXE
tables against ToySprite (and both Host tables), the constructor tails, the
`GetNewCrum` and crumb group bodies, the group name tables, the Mouse's state 4
call (`52c6b2`) and, for the module, its file hash, LoadInfo names,
module-local slots, `GetSprite` sizes and heads, `+2f0` and its paths.

## Sprite_HotC mugs

`tests/petz/native-sprite-hotc.test.mjs` covers the three mug modules:
- construction with module tables, the `SpriteDrinkable` subobject at `3c68`
  holding the module's drinkable table, head `3c78` and a full mug, with no
  `rand`;
- `+2e4` adjectives in `rand` order for each module (only adjective 6
  differs) and the first-time gate;
- `DoDrink` showing `DrinkA` once and `IsMoreToDrink` before and after;
- grab, drop and `SetUsed` groups for a full (`A`) and a drunk (`E`) mug, and
  `SetUsed`'s foley while a sequence is still playing;
- the ±20 `GetEatOffset` clamp;
- State 37 casting a real mug to its subobject, drinking with `0x19d`, and
  calling `[0]` and `[4]` on the subobject with its own table;
- factory selectors 0 and 1, `GetFilmstrip` paths and teardown of the `3c78`
  head.

`tests/petz/test_native_sprite_hotc.py` requires `PETZ_GAME_DIR`. It pins the EXE
root table against ToySprite (seven overrides), the Host table, the drinkable
table and both RTTI locators; the constructor tail; every overridden body; the
group name pairs; State 37's two `SpriteDrinkable` casts and calls; and, for
each module, its file hash, LoadInfo names, module-local slots, the module
drinkable table, `GetSprite` layout, `+2e4` (adjective 6) and the `+2a8`
sound choice.

`tests/petz/native-pet-event-dispatch.test.mjs` also runs Pet `+7d4`'s goal branch
(`50361f`): goal 102 at priority 99 for events 0, 2, 4 and 20 at trait mapping
16 = 100, none for other events or values, an eat goal whose target `+798`
accepts and `+35c`/`+330` refuse blocking it, and a self-sent event.
`tests/petz/test_native_pet_event_dispatch.py` pins `50361f..5036df`.

`tests/petz/test_native_milk_suckle.py` requires `PETZ_GAME_DIR`. It pins the
suckle filter's adjective-2 = 18 test, the Milk Bottle's `+2e4` (adjective 2 =
18), the bottle's EdibleSprite slots `+2f0..+314` against the Pets' `sprintf`
`+308`, `GetHandDistFromPetMouth` (`4ed620`), the held drinking-pet branch
(`4ec970`), and State 67's and Plan 94's reads of the target's `+308`/`+304`.
`tests/petz/native-edible-drinking-update.test.mjs` runs that branch on a Bone (no
byte `3c70`): aim targets from `3c84`/`3c90`/`3c78`, then `+300`, `+2f8` and
`+208`. It also runs `+2f8` (the toy's `3c68` ball onto the pet ball), `+300`
(both aims from the cosine-scaled yaw, the all-zero skip, then under the mouse)
and AlignToPet `+2f0` in mode 3 and in the angle-copying modes, including the
666 "still" angle. The evidence test also pins State 68 (`5787b0`), State 67's
hand-over (`+394`, state 0x44), `4ed1c0`, `4ed340`, `4ecc30` and their
constants, the pet update's carried-sprite call (`4d31fe`), social awareness's
event 20 (`577173`, `5774f6`), and, for the Milk Bottle, Bone, Stick and Tug
Toy, the three EdibleSprite imports and the eighteen slots shared with the
Brush.

## Milk Bottle suckle observation

`tests/petz/native-pet-milk-suckle-original.test.mjs` (about four minutes) uses
the player-interaction fixture with every default Case toy
listed. The startup fixture's young cat is first put out through the Case's
Door with real input: with her in the room, idleWithPet toward her (goal 44,
Plan 30) took over from the suckle goal and kept the cat walking after her for
the rest of the offer. A Milk Bottle placed in the room is picked up and
carried into the Case with real input, which remembers it as a new row. After the pet's goal
listens, a press on that row puts a fresh bottle on the cursor, and the test
holds it in front of the head of a male cat of age 20 that the test builds
itself (the built-pet fixture), then at his mouth while he suckles. The hand
keeps the bottle right of the Case by the cat's own width, holds still only
while he suckles clear of the Case and lets go only there: State 67 puts a
let-go bottle in his mouth through AttachSprite (`4b6c90`), which refuses a
sprite in the Case's Host (`+358`) or on the other side of the Case than the
pet (`+354`), and a toy let go over the open Case goes back into it. It asserts:
- the suckle goal running Plan 94 with the bottle and the cursor as targets
  (only event 20 from social awareness can produce that pair);
- State 67 with the cat stored at the bottle's `3ca0`;
- after 150 suckling updates (`PETZ_SUCKLE_HOLD`) the player lets go: State 68
  with the bottle in his mouth, held for up to `PETZ_SUCKLE_ALONE` (100)
  updates;
- a press on the bottle ends State 68, the bottle's drinking pet clears, and
  fullness rose;
- native save and reload of the pet.

`PETZ_SUCKLE_UPDATES` (default 1,500) bounds the offer. The suckle goal is not reachable with every pet (see
[the cat-pair gate](../../testing/environment.md#the-cat-pair-gate-and-its-inputs)), which is why the test builds a male B+W
Shorthair of age 20. In the recorded run the young cat was gone 17 updates after her release by the Door. The suckle
goal took the bottle (Plan 94) 600 updates into the offer and State 67 began at 682. After 150 suckling updates in
three visits the player let go at x 488, right of the Case's edge at 332; the cat took the bottle in his mouth at once
and drank in State 68 for the 100 updates, and a press on the bottle ended State 68 at once. Fullness rose from 48 to
61.

`tests/petz/native-case-host-add.test.mjs` runs Case Host `+14` on a real
Case after the Case options load, using a registry emulation. It covers:
- a new toy's ID, LoadInfo row, filmstrip and the persisted count + 1 and name
  rows, with `+6c(1)`/`+2a8(1, -1)`;
- known paths and IDs of 15000 or more recorded by ID only, without duplicates;
- both gate rejections;
- the WORD list capacity growth.

`tests/petz/native-pet-state-action.test.mjs` adds the events-10/11 dig block: the
dirt sprite from Area `+104`, digging +3 then filling −6, and both throw
sequences, including the `+1e0` angle. `tests/petz/test_native_case_host_add.py`
requires `PETZ_GAME_DIR`. It pins `4e2560`, `4e2250`, the dig block, both throw
bodies, the 15000 check, the option names and the State 12 call sites.

`tests/petz/native-sprite-dirt.test.mjs` covers Sprite_Dirt:
- construction over EdibleSprite with the dirt tables, clearing only
  `+3665`/`+3667`/`+366a`, and rejecting a wrong allocation size;
- type 0xcb, the inherited `+2b0` RET16 and the shared edible bodies;
- Init's LoadInfo `Dirt` (2000), `+1f4(info, 6)`, `+318` with the surface name,
  the six adjectives and the final registration;
- GetDirtHere's `Grass`/`Sand`/`Dirt` names, ID, Init and area insertion, and the
  null path when allocation fails;
- deleting the sprite, which returns the heap to its baseline;
- the Host `+8` update, which clears the three aim-bypass bytes before PopScript
  and does not run the edible update.

`tests/petz/test_native_sprite_dirt.py` requires `PETZ_GAME_DIR`. It pins `4b0810`,
`499ef0`, `499fc0` and `499fb0`. It also checks the dirt table against
EdibleSprite (only the destructor and `+188` differ below `+334`), the
virtual-base offsets, the Host `+8` update body, the surface strings, and the
`ret 8` that turns the earlier `push 6` into Init's second argument. The toy resource tests count the
17 added dirt, grass and sand rows. With the Fish Bone, Hair Ball, Stick,
Driftwood, Tug Toy and six more ball modules, plus the `STIC`, `TUGS` and `PURP`
rows from `Petz 5 Rez.dll`, plus the Chewy Sneaker, Leprechaun, Wool Chew
Doll, both Flying Disks, the Beach Ball, the Scarecrow Ragdoll, the
Unicorn and the Catz, Dogz and Parrot Plush (each with its two SCP
resources), the packet holds 27 modules, 341 resources and 6,170,604 bytes.
The JavaScript inventory is the same list. The node tests that read the packet allow
16 MB of output (32 MB in the class-family test).

`tests/petz/native-pet-state12.test.mjs` covers State 12:
- descriptor `5bf120` dispatch with the 0x74 frame and the `+4a0` result at 0x10;
- the ungated event 6 `+274(pet)` and event 13;
- event 18's peer-pet reset only for a pet in State 1, and a non-pet target
  through its native `+10`;
- the shared dig and throw block;
- that the Hair Ball branch reaches the native toy loader with the Hair Ball path.

`tests/petz/test_native_pet_state12.py` requires `PETZ_GAME_DIR`. It pins the
descriptor, the body hash, the frame, the dig and throw call sites, the event 18
calls with `45b580`, the ungated events 6 and 13, and the Hair Ball path.

## Runtime toy spawning

`tests/petz/native-toy-spawn.test.mjs` covers
[`native-toy-spawn.js`](../../../web/petz/native-toy-spawn.js)
and its two callers:
- **Real resources:** Fish Bone, Hair Ball, Stick, Driftwood, Tug Toy and the
  Tennis, Jingle, Soccer, Rubber Duo and both Circus balls spawn by
  `\Resource\Toyz` path through the catalog LoadInfo, the download loader and
  the starter-toy module platform. Each completes InitToy in the Alley world.
  Fish Bone runs on the `bone` layout with its own `BONE_F1` LnZ. Stick and
  Driftwood run on the `stick` layout with mouth ball 0 and their seven module
  rolls, which come after the Init3D draws. Tug Toy runs on the `tug` layout
  with its rewritten Edible tail. Hair Ball runs on the `star` layout and its
  adjectives 2, 6 and 7 are 1, 9 and 17, with the ten module property rolls; the
  other balls check adjectives 2, 6 and 7 and their draw counts. Deleting each
  toy queues its module, and the unload-queue flush returns the platform's
  outstanding module count to its starting value.
- **Boundary:** the packet toys are spawnable, including the Beach Ball, the
  Green Flying Disk, the Chewy Sneaker, the Scarecrow Ragdoll, the Unicorn and
  the three plush toys. The Haunted Box and Music Box call
  `spawnUnknownNativeToy` (the Music Box is built from the Case, not spawned
  at run time), and unrouted
  toy slots call `invokeUnknownNativeSpawnedToyVirtual`.
- **switchSprite descriptor `+10`:** the load, cast, InitToy, adjective 8
  read, area add, `+e8(3)`, `+394` argument order and toy `+274(pet)`; the
  delete when adjective 8 is 100; and the Stick spawn for `+18` 29.
- **Hair Ball branch:** in State 12, the spawn, mouth placement, the toss of
  −10/0 at heading 0x40, the goal plan-target retarget and `+3ed5`. With three
  Hair Balls already present, the target becomes the cursor. In State 1, the
  trait-100 roll picks Fish Bone and the toy is added to the area.

`tests/petz/test_native_toy_spawn.py` requires `PETZ_GAME_DIR`. It checks:
- Fish Bone's and Hair Ball's root tables differ from Bone's and Rubber Star
  Ball's only at the destructor and `+2a8`;
- Fish Bone's `+2e4` bytes are identical to Bone's, with the static `Bone_F1`;
- `56c6a0`'s Stick, Bone and path operands and its `463600` call;
- the Fish Bone and Hair Ball path strings.

`tests/petz/native-toy-class-families.test.mjs` covers the `chew`,
`toss`, `beach` and `ragdoll` layouts,
[`native-toy-class-overrides.js`](../../../web/petz/native-toy-class-overrides.js)
and [`native-toy-ragdoll.js`](../../../web/petz/native-toy-ragdoll.js):
- **Construction:** each layout's size, kind, module tables, reference head
  and constructor tail.
- **Property rows:** each module's `+2e4` rows against a recorded `rand`
  sequence, with nothing written when the first argument is false.
- **Module sounds:** the chew, disk and ragdoll `+2a8` bodies, and the Beach
  Ball's use of the Soccer body.
- **Chew SetUsed:** waits for the end of the current sequence.
- **SetFlyingLoop and the disk's slow drop.**
- **The thrown disk:** passes for mouse steps of 0, 40, 105 and 1,000 pixels
  are 0, 1, 4 and 8.
- **Disk RunUpdate:** an on-screen flight step, with the `SmoothPolarOffset`
  move, the wobble, foley 6 and event 5. An off-screen last pass re-enters at
  the right edge heading π and lands.
- **Physical updates:** a physical disk and a chew toy only run the Alpo update
  and `+1f8`.
- **Beach Ball:** the release level and sector (π alone reaches sector 4), the
  UsedH roll and the resting reset.
- **Ragdoll grab and drop:** the Scarecrow's grabbed, dropped and resting
  groups; the Unicorn's `rand2(0, 1)` drop pairs after `Reset(0)`; and `+208`
  for an unanimated toy. The toy update dispatcher routes `+40` to the module.
- **Ragdoll `+40`:** both recentre the rectangle and return the point; only
  the Scarecrow goes through `4a8040` (moved flag and `+208`). The light-frame
  host reaches the module body.
- **Ragdoll `+200`:** the Scarecrow's `ToySprite` removal with its defaults;
  the ungrabbed Unicorn pushes `AwayA` on `+3c60`, also through `removedBall`;
  the held Unicorn uses `unicornGrabstill`.
- **Standard ball drop:** spawned Rubber Star, Tennis and Yarn balls route
  `+19c` to `ToySprite` release `4ebb50`, not to the unknown boundary.
- **Real resources:** all eight modules spawn by `\Resource\Toyz` path,
  complete InitToy in the Alley world (the ragdolls with their module filmstrip
  tables), read their adjective 7, and return the platform's module count after
  deletion and the unload flush.

`tests/petz/test_native_toy_class_families.py` requires `PETZ_GAME_DIR`. It checks:
- each module's `+2e4` rows, decoded from the module bytes;
- `GetSprite` sizes, heads, root tables and filmstrip prefixes;
- the EXE class slots (`495aa0`, `4a5720`, `4a5890`, `4a5240`, `58bd00`) and
  the π, π/2, 2π, 30, 20 and 10 constants;
- the Toss constructor's empty group name;
- that the two disks differ in one byte;
- that the Beach Ball's sound matches Soccer's apart from relocations, along
  with its `max` sector clamp and its group table;
- for both ragdolls: the `Sprite_Chew` constructor call, the overridden root
  slots (the destructor, `+40`, `+198`, `+19c`, `+200`, `+2a8`, `+2cc`, `+2e0`,
  `+2e4`), the unchanged Host table, the inherited `+274`/`+2c`/`+1a0`/`+208`,
  the imports and strings each body names, the `+2cc` tail shared with
  `4ebbe0`, the `+2e0` art names and filmstrip tables, the Scarecrow `+40`
  bytes shared with Spider Snacks, the Unicorn's direct `+40` stores and its
  `AwayA` push on `+3c60`;
- both ragdoll `+2a8` jump tables and sound ids;
- that every standard ball module and Yarn Ball publishes `4ebb50` at `+19c`;
- for the Catz, Dogz and Parrot Plush: the `GetSprite` sizes, the
  overridden root slots, the module goal, plan and state classes, the Catz
  Host `+8` body, and the `PetzMatch`, `timeGetTime` and
  `LoadDownloadedScripts` references in its `+1ec`. The plush behaviour has
  its own tests below.

## The garden toys

- `node --test tests/petz/native-back-yard-garden-input.test.mjs` runs two authored Back Yard interactions in PRs.
  A pointer press removes the seed from an authored Daisy Seeds box already in the room. The test checks that a new
  seed immediately takes the old one’s place, and that releasing the held seed on the lawn starts its rooting timer.
  Native input drops a loose Daisy seed in region 2. The held Watering Can stays dry when the seed overlaps its body
  outside the pour band. Aimed over the seed, the can plays `PourA` and shortens the rooting timer through the native
  rush path. Moving away plays `PourC`. Native history updates root the seed, then a second watering advances it from
  stage 5 to 4. The test checks the `UsedAF` and `UsedAE` frames and their increasing draw bounds. The installed browser probe
  also covers retrieving the box from the Case, watering a cat and the resulting goal, full physics, and
  original artwork.
- `tests/petz/test_native_garden_toys.py` (needs `PETZ_GAME_DIR`) pins the inventory
  rows to the installed Daisy Seeds, Tulip Seeds, Watering Can and Flowers
  modules, and by digest every EXE and module body the port follows:
  `Sprite_Seed`, `Sprite_SBox` (and its three differences from
  `Sprite_TBox`), `Sprite_WCan`, Pet `+7dc` `EventWateringCan`, the seed and
  can modules' bodies, and the flower and butterfly bodies. It also pins the
  group tables (including the missing `PlantedDE`/`PlantedDF`), the
  butterfly's floating-point constants, the module vtable slots and the Back
  Yard's `DLLNew(2, Flowers.toy, 1)`.
- `tests/petz/native-garden-toys.test.mjs` constructs each class through the
  Family Room toy construction with hooked rand and checks constructor state,
  adjectives, seed rooting and rushed growth, `SetRush`, `Eat`, the can's
  foley, the flower's draws and `SetRush`, the butterfly's constructor and
  the first steps of `EventWateringCan`.
- `tests/petz/check_browser_native_garden.py` drives the production page with real
  input. The page starts in the Adoption Center; the check adopts a Calico of
  its own (Pick A Pet, Adopt Now, the naming dialog and the pledge), takes it
  to the Back Yard, requires the Watering Can, presses the Case's Daisy Seeds
  row, drops the box in the yard, drags the seed out onto the lawn, waters it
  with the can (it must pour and rush the seed), waits for it to root, waters
  it again, follows its growth for at least one stage, and finally pours on
  the cat, which must take goal 92. Presses avoid the cat and the Case (both
  lie above the toys), and the can is put down away from the Case, which would
  store it. `--runtime main` runs it on the main thread, whose page errors
  carry stacks. Three things are not left to chance:
  - **Which pet is adopted.** Adopt Now (`4de7a0`) asks a name for every pet
    that is out, slot 0 first, and a walk-in stray can hold the other slot. A
    name typed into the first dialog can therefore adopt the stray. The check
    names only the pet it picked, cancels any other naming dialog, and
    requires the adopted pet's species adjective to be 0. With a stray dog
    under the cat's name the last step fails: a dog that is not timid is only
    startled by the can (goal 24 at 99) and never takes goal 92.
  - **The cat moves.** At the last step the can follows it: the pour rectangle
    is aimed at the cat again before each look, until goal 92 is among the
    cat's goals. A cat with fewer than 50 pixels showing beside the Case is
    not eligible for the can's event, which only delays the step.
  - **The can moves.** In one run the can was no longer where its rectangle
    had been read when the presses came, and the seed box lay on it. Each grab
    waits until the can rests away from the cat and presses a point of its
    body that neither the Case, a box nor a seed covers.

  Both runtimes pass: the seed roots about 360 updates after watering and grows from stage 5 to 3 (rush 3 to 1)
  in about 600 more, and the cat takes goal 92 within the first one to six looks of the last step.

```powershell
$env:PYTHONPATH='.'; $env:PETZ_GAME_DIR='<Petz 5 installation>'
python -m unittest tests.petz.test_native_garden_toys
node --test tests/petz/native-garden-toys.test.mjs
python tests/petz/check_browser_native_garden.py
```

## Plush toys

`tests/petz/test_native_plush_toys.py` (8 tests, needs `PETZ_GAME_DIR`) checks the
three Plush modules and the executable:
- the `GetSprite` sizes, heads, tables, virtual-base offsets, `XDownload`
  table, filmstrip prefixes and construction tails; the overridden root slots
  and the replaced Host `+8`;
- the `+2e4` property rows and the registration order `RegisterPlan`,
  (Catz) `RegisterState`, `RegisterGoal`, with the codes, names, the `DEF `
  tag and the stores into `+3c68`/`+3c6c`; the descriptor RTTI names;
- that no EXE instruction calls a `+1ec` slot, that `4207a0` is
  `AlpoSprite::PatchDownloadedScripts` returning false, and that each goal
  Execute calls its target's `+1ec` with the cat and dog script paths and
  copies the target's `+3c68` into the plan index; the `+1ec` gates;
- that IsWilling is the Music Box's bytes and the Filter differs from the
  Music Box's in its adjective, its `0x4b` priority and its one-minute window;
- the Respond follow-up goals (the same instructions in all three modules),
  the plan's phase map, actions 1121/1149 and 100000/100001/100002, the Catz
  `+c` drop and the Dogz/Parrot `DropSprite2`;
- the Catz state as `StateDropSprite` without its `+2a4` sound;
- the countdown and group tables and the per-module Host `+8`, `+274` and
  `+2a8` facts (the Catz mouse test, the Dogz bone type, the Parrot's
  `percentChance(10)`/`(40)` and its missing count reset);
- that toy `+2b8` is the imported `percentChance` (`420b90`, its bytes too),
  the 23 other imported EXE slots a pet reaches when it catches, carries,
  tugs or draws a plush, and the `12b0` frame: three saved registers for the
  Catz (temporaries at `ESP+0c`/`+24`), four for the Dogz and Parrot
  (`ESP+10`/`+28`).

`tests/petz/native-toy-plush.test.mjs` covers
[`native-toy-plush.js`](../../../web/petz/native-toy-plush.js)
and [`native-plush-behavior.js`](../../../web/petz/native-plush-behavior.js):
- construction of the three layouts and the class-override slots;
- `+2e4` rows and real registration into the behavior registries,
  deduplication for a second toy and registry clearing;
- the Host `+8` countdown, 14-scan threshold, sound, event 13 and parting
  sound over a heap-backed area; the Catz/Dogz classification; the Parrot's
  sticky flag and unreset count;
- `+2a8` and `+274` (including the Parrot's 40% sound);
- `+1ec`: the pet slot, the four gates, the 180-tick stamp and the loader;
- goal Execute through the toy's `+1ec` with both script paths, the
  Respond follow-up goal 81, plan phases 0, 2, 4, 6, 8, 12 and 16, the Catz
  drop into its registered state (or 25) and the Catz state body;
- with the original modules (`runAlley`): all three spawn by path, InitToy
  registers their descriptors, and the module libraries stay loaded after
  the toys are deleted until the registries are cleared.

The rolls draw `rand` directly (`percentChance`), and the registration test
checks the `0x50` (Catz) and `0x54` (Dogz, Parrot) frames.

`tests/petz/native-pet-food-prop.test.mjs` covers `FindAFoodProp`
(Pet `+834`, `5718d0`): the area search for adjective 12 = 100, the Case only
when `+350` holds, the refused Case prop falling through to 12 ≥ 50, and the
null return for a refused last Case prop.

`tests/petz/native-downloaded-script-residency.test.mjs` covers
`PopScript`'s residency branch (`482a29..482b45`) on a shared-heap pet: the
first pass arms `+3388`, the second unloads the downloaded actions; an action in
use or out of range clears `+3388`; `+2d64` or an unread stack only waits.

`tests/petz/native-toy-plush-original.test.mjs` is an opt-in observation
(`PETZ_PLUSH=1`, about eight minutes per pet, `PETZ_PLUSH_UPDATES` default 600)
in the shared Family Room world. A plush goes into the Case and comes back out
of its new row on the cursor; the player drops it on a Red Cat Food Bowl. The
pet is given prior acquaintance with the plush through the original learn body
(an unacquainted pet's events about it go to the target reaction; see
[the plush toys](../world/toys-in-the-port.md#the-plush-toys)). After 200 updates the player picks
the plush up beside the pet and drops it on the bowl's edge; everything else is
ordinary updates, with `timeGetTime` following the simulated clock. It asserts
14 matching scans, at least one event 13, the plush goal, plan phase 5, loaded
downloaded actions and their later removal. The cat run (a male cat, Catz
Plush) passes: 23 event-13 calls, 33 updates in the plush goal, two downloaded
actions loaded and later removed. Phase 12 was not reached. The dog run (a
male dog, Dogz Plush) passes the shared assertions: the dog took the goal at the
cursor priority while the plush was still held, loaded two actions and lost the
goal in the same update through the phase 5 tail (the cursor held the plush),
so the walk assertions apply to the cat run only.

## Feather toys

Purple, Red and Blue Feather use the original EXE `Sprite_Fthr` class. The component tests cover construction,
the module's colour and property draws, SetUsed's 20-percent branch, the grab restriction of the Host update,
the thresholds on the shared random stream and reloads of the live filmstrip pointer. The byte evidence pins the
complete constructor, Host update and SetUsed bodies, all inherited module root slots, and each module's catalog
flags and resource identity.

The original-resource feather batch runs with:

```powershell
$env:PETZ_GAME_DIR = '<Petz 5 installation>'
$env:PETZ_TOY_SOAK = '1'
$env:PETZ_TOY_SOAK_BATCH = 'feathers'
$env:PETZ_TOY_SOAK_SPECIES = 'cats'
$env:PETZ_TOY_SOAK_UPDATES = '200'
node --max-old-space-size=8192 --test --test-name-pattern='toy soak' tests/petz/native-toy-soak-original.test.mjs
```

All three original feathers are constructed, offered to the Case, refused
under their native catalog flags, picked up with real left-button input and
released onto the floor. The cat pair and feathers then complete 200 ordinary
world updates without a native boundary or missing sound, followed by the
fixture's persistence and clean-up checks. Neither cat targets or
carries a feather in this observation; feather play by a pet is not verified.

## Dropped-pet pillow lookup

`tests/petz/native-pet-dropped-pillow.test.mjs` checks the StateDropped Pet `+408`
default through the native adjective predicate and scene query. Cases include
both >=75 adjective thresholds, ascending first-match selection, half-open
rectangle edges, caller-owned output buffers, a candidate replaced by the
geometry callback, native-exception cleanup and an empty scene.

`tests/petz/test_native_pet_dropped_pillow.py` pins all 743 bytes of the original
`4b87e0` function, both predicate rows, the +15/+40 geometry, native cleanup and
its binding in all 32 breed modules. This covers the callback reached when the
page drops a carried pet; a pet landing on a pillow in play is not verified.

## Flying-bug toys

`tests/petz/native-flying-bugs.test.mjs` covers all four modules: the ten movement states, signed transition
arithmetic, group selection, landing and take-off thresholds, reversal and removal at the boundary, the Mosquito's
sound, live film reloads and captured dispatch of random draws and body. `tests/petz/test_native_flying_bugs.py`
pins the complete native class bodies and each module's tables and properties.

The `flyingbugs` batch of `tests/petz/native-toy-soak-original.test.mjs` runs 200 ordinary updates with a pair of
cats and all four original insects. Mosquito, Beetle and Blue Butterfly remain; the Red Butterfly crosses off
screen by itself and is retired through native `+6c`. No handler or sound is missing. Neither pet targets or
holds an insect in this observation.

## Toy SetUsed through the toy update dispatcher

`tests/petz/native-toy-update-set-used-routes.test.mjs` has five tests:

- the real State62 contact on a factory Bird Feeder, with the cat's own slots
  as inputs and every Feeder slot through State62's router: the Feeder is asked
  `+18c`, `+18c`, `+260`, `+298`, `+274` and `+18c`, and SetUsed hands it to the
  cat (SetGrabbing(0, cat));
- each of the six Sprite_Cloc and five Sprite_Pict modules answers `+274` with
  `4a88f0` through the dispatcher;
- Sprite_Dirt and all 87 More garments do the same, and Sprite_Dirt's `+2a8`
  reaches the PlayFoleySound port;
- every sprite the Family Room toy factory publishes (all selectors) and every
  adoption-ball layout answers `+274` with no unknown-virtual stop;
- State 81's own router (the catch of the toss game) hands every ball module and
  every starter toy, built from their original modules, its `+274`; see
  [two dogs playing catch stopped the game](../pets/bugs/port/two-dogs-playing-catch-stopped-the-game.md).

Each fails without its routes, the first with the stop the browser reported, "(slot0x274, Toyz/Bird
Feeder.toy:rva0x38b0)". `tests/petz/test_native_toy_update_pet_and_set_used_routes.py` pins the swat's
`+274` call (`5794a6..5794af`), the `4a88f0` body, the `+274` of Sprite_Cloc
and Sprite_Pict (the EXE tables and the eleven module tables through their
import thunks), Sprite_Dirt's `+274`, `+220` and `+2a8`, Sprite_Clot_More's
`+274` and the `+274` of all 187 Clothes classes. It also pins State 81's `+274`
call (`4fb69d..4fb6a6`) and the `+274` of every ball and starter module:
`4a88f0`, `495aa0` (the chew toys and dolls), `49b790` (the Feathers), `4975b0`
(the Hermit Crab), `49aec0` (the flying bugs) or the module's own body (the
message bottles, the Plush and the Red Boomerang).

A cat swats the Wild West's Bird Feeder only now and then, so
`tests/petz/check_browser_native_wild_west_populated.py` passes with or without the routes when the cat does not
swat. The route was therefore confirmed in the browser by making State62's contact call on the live Feeder once
after entry (`createNativePetState62(world).invoke(feeder, table, 0x274, pet)`) and letting the check run on:
the call hands the Feeder to the cat (its film has no `UsedA`, so `4a88f0` takes the SetGrabbing(0, pet) branch),
and both runtimes went on for more than 1,800 updates with a natural host visit, the walk back and a Close with
no native owners. That forced call is not part of the tracked check.

## A pet nosing a toy away

The pigs-and-bunnies check stopped once on the main runtime, during free play,
with "Native Pet action state requires invokeUnknownNativePetActionStateVirtual
(slot0x280, Toyz/Enchanted Box.toy:rva0x65a8)": a pig nosed the Enchanted Box
away ([a pet nosing a toy away](../world/toy-interactions.md#a-pet-nosing-a-toy-away)).

`tests/petz/native-pet-action-bat-away-routes.test.mjs` has five tests; one needs
`PETZ_GAME_DIR`. Each runs State 1 at event 6 with `+4b8a` set, as phase 8 of
Plan 69 leaves it, on a constructed target, with a second target that is not a
pet:

- the Enchanted Box and the Haunted Box get SetSpeed `420b60` (`+3bd0` = 12
  from the draw) and SetAngle `420b80` (`+3bd8`, the mirrored heading), and
  their own `RET 4` `+274` leaves no pending holder;
- a box whose table is a copy still stops at `+280` with the reported message;
- the five picture frames, the 87 More garments and Sprite_Dirt get the same
  two values, and AlpoSprite::SetUsed `4a88f0` leaves the pet pending;
- a pet whose breed table is a stand-in player file admitted as Pig.dog's gets
  the same two values, and its own SetUsed leaves the batting pet pending;
- with `PETZ_GAME_DIR`, a pet of each of the 32 shipped breeds does the same.

Without the routes the first test fails with the reported message and stack, the third at the first frame's
`+280`, and the two pet tests at `+280` without the breed rule. The original side is pinned by
`tests/petz/test_native_pet_state_action.py` (the bat-away's code, `50452b..5045ba`) and
`tests/petz/test_native_pet_bump_nearby_toys.py` (`+280` and `+288` of all 612 AlpoSprite classes).

Which sprites a pet can nose was read from the original. The executable has four GoalManager request calls and
the modules none; only GenerateNewGoal's uses modes 2 and 3, with the Empty sprite for both targets. Of the
InitAlpoSprite calls, 239 classes get kind 6 from their InitToy. One-off sweeps ran the bat-away on every toy the
port constructs (the sprites of the Family Room toy factory, the adoption balls, every module of the starter toy
factory, all garments, both boxes, a Mouse, and the module-table Milk Bottle, Bone, Fish Bone, Stick, Driftwood
and Tug Toy): none leaves a slot of the bat-away unanswered. The remaining classes are base classes of these, the
two garment classes, whose InitToy then sets kind 1, and the Wild West's poster, which its module sets to kind 4.
The rooms' scenery, the Case and the pets are of other kinds, so no test or route was added for them. The sweeps
are not tracked tests.

In the browser the stop was reproduced and the fix confirmed once, on the main runtime: a Labrador adopted in a
fresh profile, an Enchanted Box from its Case row on the Family Room floor, and GoalPushWithNose (`5be790`) given
to the dog as one goal token with the box as first target and the Empty sprite as second; ordinary updates did
the rest. Plan 69 walked the dog to the box and the dog entered State 1 with action 86 and `+4b8a` set; the box
began to move during the action, the plan went on, the goal ended and the game ran on. This probe is not a
tracked check. `tests/petz/check_browser_native_pigs_bunnies.py` passes on both runtimes, but its free play does
not always include a pig nosing the box.

## Bugs

- [A Paint Brush dropped on an empty cabinet cell stopped the game](../world/bugs/port/paint-brush-on-an-empty-cabinet-cell-stopped-the-game.md) (port): The toy update dispatcher lacked the Hosts' +68.
- [A Paint Brush put into a Wicker Basket stopped the game](../world/bugs/port/paint-brush-into-a-wicker-basket-stopped-the-game.md) (port): The Basket's inherited +68 had no dispatch.
- [A painted cat picking up the Paint Brush stopped the game](../world/bugs/port/painted-cat-picking-up-the-paint-brush-stopped-the-game.md) (port): The toy update dispatcher lacked +68 and +18c for breed tables.

## Feeding at a bowl on the production page

A failed approach could leave the pet aligned to a walking pose. The original-resource runs record the approach, dock action, chin check, re-approach and subsequent bites. In the measured food-bowl path each bite took three of the initial 100 units. The water bowl kept its contents across sips. A separate Hearts Mug run entered State 37 six times in 1,000 updates and emptied the mug on the first sip. [Original observations and addresses](https://github.com/PetzReframed/Reframed/blob/db7251a7ccc4f9acec5b5dd025ba5185dff0386b/docs/project/completion-plan.md#planned-bug-fixes)
