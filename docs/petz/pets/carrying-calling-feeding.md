# Carrying, calling and hand-feeding

[Documentation](../../README.md) | [Pets](README.md)

What the original program does when the player picks a pet up, calls it or feeds it from the hand, and how the port routes those inputs.

## Carrying, calling and hand-feeding

These three player actions run with real input in the production shared world.
`tests/petz/native-pet-hand-interactions-original.test.mjs` drives them on the saved
test male cat, changing only the Shell's mouse fields (see
[testing](../testing/pet-interaction.md#carrying-calling-and-hand-feeding-observation)).

**Picking up.** The Petz 5 Help says to right-click a pet and hold the right
button. The pet input phase (`4d2860`) grabs the pet when all of these hold:

- the right button is freshly down (Shell `+2d0` set, `+2d1` clear);
- the cursor is inside the pet's rectangle over one of its balls (`457d00`);
- neither the pet nor the cursor holds anything (`+3c38`, `66a088`/`66a098`);
- the cursor lies in a square around model ball 2 (the scruff) whose side is
  the pet's size × 150 / its scale;
- a pet on the Case shelf must be in the current Area (Case `+1c0`, the shared
  Alpo `4a7c60`);
- `+96c` agrees: always, except a 10% chance in State 12 and 20% in State 65.

It then makes the cursor the holder through Pet `+220` (Alpo SetHolder
`4a86e0`, shared by all 32 breeds) and enters [held State 9](pet-states.md#held-state-9).
While held, the pet runs the Alpo grabbed update `+1a0` (`4a7780`) with the
same `+34`/`+38`/`+40` bodies as the Mouse, and its frame update swings it
under the cursor through `UpdateSwing` (Pet `+128` = `4824f0`).

**Dropping: StateDropped, State 10** (descriptor `5be178`, execute
`508f30..50a638`, `web/petz/native-pet-state10.js`). Releasing the right button
(State 9 sees Shell `+2d0` clear) enters it. Entry stores ball 15's point in
`+4b70`/`+4b74`, clears the drift and sets `+3ea0`/`+4915`, then picks the
first matching outcome:

Pet `+138` is `GetIsDependent` (`4cfe10`, PetzInfo `+5bbb2`: a newborn that
still depends on its mother), `+4900` is `GetDependentID` (`4d32a0`: on a
mother, the ID of her newborn; −1 otherwise) and `+930` is `AmIHostChar`
(`4cfe90`: a scene host pet). Earlier versions of this page called the
`+4900` pet a dependant and the `+138` pet a runaway; the EXE names show the
roles the other way round.

1. **A host pet by the Door:** a host pet (`+930`) dropped near the Door
   (`+3e4` `AreWeNearPetDoor`: within 75 of its centre) moves the utility
   sprite there (`+984`) and gets goal 34 at priority 99 toward it.
2. **A mother outside the Nursery** (`+4900` set). In the original, by the
   Door and not carrying her newborn (`+3ef4`), she copies banner row 19, the
   newborn gets goal 68 (priority 99, `+28` = 5) and she gets goals 25 and 10
   with the newborn as the second target (EmptySprite first). She leaves only
   once she carries it. The port lets her through the Door at once, in the
   Nursery too, because a family may now be out in several rooms and the Door
   is the way to put it away
   ([`native-pet-state10.js`](../../../web/petz/native-pet-state10.js)). She
   enters State 13 with `+4b88` set, which takes the newborn of `+4900` along,
   and her other young that are out go into the Case through Pet `+6c(1)`.
   Banner row 19 and goals 25 and 10 are not used.
   Elsewhere, more than twice her width from the newborn, she gets goal 34
   toward it.
3. **A dependent newborn by the Door** (`+138`, any room) copies banner row
   18 and, when `+480` holds, gets goal 68.
4. **The Door:** any other pet dropped near the Door, outside the Nursery, sets
   the drift to 0x80 and enters State 13, which takes it out through the Door.
   In the Nursery the port applies this to a mother only (rule 2).
   The Help describes this as putting a pet away.
5. **A basket:** Pet `+3f8` (`4b8310`) finds the first Area child that answers
   `+240` true (predicate `5b63e4`; only `Sprite_Bask` overrides Alpo's false
   `4b2670`) whose relative rectangle, raised by 50, holds the pet's `+318`
   point. When `+4ac` accepts it, a pet that is neither dependent nor a mother
   links it at `+4b10` and enters State 17.
6. **A ledge:** Pet `+95c` (`580c70`) returns the first Area ledge (`+ac`) whose
   span, widened by 20, holds balls 6 and 8, with ball 8 at most 150 above its
   top. A pet that is not a newborn and not a mother joins the ledge's
   occupant list and enters State 49 when the ledge's `+29` flag is set.
7. **Otherwise the landing:** a mother dropped carrying her newborn gets
   goal 10 toward it. The mouse speed is the rounded distance between the current and
   previous cursor points. A cat dropped at a speed of 41–149 toward a view
   edge (its point plus three times the horizontal motion lands within its
   width of the edge) clings to the wall with a scripted approach and actions
   `0x20c` and `0x130`. Otherwise the pet queues `0x40000062` and:
   - falls (action `0x84`) when it is more than half its height above the
     floor, on the Case shelf, or moving faster than 50 at more than 0x50
     from level;
   - as a fast awake cat (speed above 30) plays `0x20b` or `0x181`;
   - otherwise lands: `0x257` in a sleeping world, `0x7e` on its feet after
     trait and biorhythm rolls, `0x83` with goal 86 when `+3e80` is 100,
     newborn actions `0x1ad`, `0x83` or `0x76`, or `0x7d`.

**Pillow lookup during landing.** Pet `+408`,
`CharacterSprite::GetPillowWeWereDroppedOn` (`4b87e0..4b8ac7`), searches the
current Area in native candidate order. Despite its name, it does not check a
pillow class: both adjectives 8 and 23 must be at least 75. It takes the pet's
center x and rectangle bottom plus 15, then chooses the first candidate whose
relative rectangle contains that point after extending its bottom by 40.
Right and bottom edges are excluded. The result is a borrowed live candidate;
the temporary predicate and query vector are destroyed before returning it.
The StateDropped default runs this body when the landing script requests it.
Focused native and JavaScript checks cover the filter, edge conditions, live
result reload and exception cleanup. These component checks do not by themselves
establish a browser landing on a pillow.

Each later update keeps a newborn on its ball 15 point, sets `+3b6c` to 20000
on the shelf, and follows the script's bit 0 and bit 6 events (`+408`,
`+3f08`). When a script completes, a falling pet lands with `0x85` once it is
within a third of its height of the floor and slower than 10, or falls again.
Otherwise `+4ec(1)` ends the drop, or State 11 starts unless the current goal
is 74. Exit clears `+3e80` and `+4915` and sets `+3b6c` to 50.

**Bumping nearby toys, Pet `+954`** (`PetSprite::BumpNearbyToys`,
`5808c0..580a87`, `web/petz/native-pet-state10.js`). StateDropped calls it on an
update whose script raises cue 6 (`47e620`), when the pet's personality trait
5 (`+414(self, 5)`) is 0 and no pillow is under it (`+408` gives null; the
pet first gets `+3a0(-1, 0x29a)`). It is the only `+954` call in the
executable (`50a50a`). Every Pet table holds it: the three EXE tables and all
32 breed modules import `5808c0`.

A pet with trait 5 at 0 always takes the "on its feet" landing (`0x7e`) when
it is dropped low and slowly, away from the bottom of the screen and, since
the [grounded-release correction](../original-game/README.md#bugs-of-the-original-game), with its centre above the
room's floor line. That action
is cat 530 / dog 1220, which plays cat 622 / dog 1076, and both of those raise
cue 6. A pet with any other trait 5 value can also land on its feet after a
roll, but at cue 6 it does not bump.

The body asks the pet for its `+384(1, 0, list, 1, 0)` scene list. Each listed
sprite qualifies only when all of these hold, checked in this order:

- it is not null;
- it is closer than 100 (`+314`, a signed test);
- its `+3b64` host is not null and casts to an Area (`__RTDynamicCast` Host
  `63bf30` → Area `643c98`, so a toy that something holds or that sits inside
  another toy is skipped);
- it is grabbable (`+214`).

A qualifying sprite is sent away from the pet in this order:

1. `+288` SetAngle sets the angle from the pet's `+318` point to the sprite's
   (`fpatan`), or `0.0` (`5a9590`) when the two points coincide.
2. `+280` SetSpeed sets 5.0.
3. The sprite's own `+274` SetUsed runs with the pet.

Last, the list rows are destroyed (`+8(0)`) and the vector is freed
(`463fe0`). In all 612 AlpoSprite classes `+214`, `+280` and `+288` are one
body each: GetGrabable `420940` (byte `+3667`), SetSpeed `420b60` (double
`+3bd0`) and SetAngle `420b80` (double `+3bd8`). The port answers them for
every table in the inventory (`isNativeAlpoSpriteTable`). `+274` goes to each
class's own SetUsed through the same StateDropped → BounceDock chain that the
pillow's `+274` already uses.

Synthetic steps in that real-scene test:

- the cat's trait 5 is set to 0, the value the reported pet had;
- the Shell screen rectangle is 1024×768, because production sizes it from
  the desktop. At the fixture's 640×480 an adult pet (`+3e08` = 70) cannot be
  dropped both within half its height of the floor and more than four times
  `+3e08` above the screen bottom, which the feet landing requires.

**SetUsed for every class the bump reaches.** BumpNearbyToys
ends with the bumped sprite's own `+274`. Any grabbable sprite hosted by an Area
can be bumped: a toy, a scene prop that keeps AlpoSprite's `+3667`, the Case, a
creature, a garment or a host toy. So the route is table-driven over the 612
AlpoSprite classes.

- **541 classes keep AlpoSprite::SetUsed `4a88f0`.**
  - Their `+220` is SetGrabbing `4a86e0` in all 612 classes.
  - `4a88f0` asks the class's own `+2a8` only when the toy has a `UsedA` film,
    or at speed 30 or more. BumpNearbyToys has just set 5.0.
  - No Area or Clothes module names a `UsedA` film.
  - BounceDock answers `+274` for every such table with the `4a88f0` port. It
    sends `+220` to SetGrabbing and `+2a8` to the toy update routing. This uses
    `isNativeAlpoSharedSetUsedTable`, the 71 exceptions listed in
    `web/petz/native-alpo-sprite-tables.js`.
  - Pets keep their own route, because their `+2a8` is the RET 8 `519180`. So
    does the Mouse.
- **71 classes have their own `+274`.** They are reached through their kind's
  route:
  - 14 EXE classes. Of these, only the Case (Case::Used `4e2de0`, routed
    through `createNativeCasePhases`) is ever a constructed sprite's final
    table. The other 13 are construction bases.
  - 57 Toyz classes: bowls, seeds, chew dolls and plushes, brushes, flying
    bugs, feathers, mugs, the crab, pom-poms, the Paint Can and its brush, the
    Surprise and its bubble, balloons, message bottles, the Confetti Ball,
    Flowers, the Music Box, the Snake Basket, the Treasure Chest, the Red
    Boomerang, and the Enchanted and Haunted Boxes (`ret 4`).

Before this, five picture frames, three clocks, two night lights, the Xmas
Tree, the Xmas Ornament Box and Xmas Light Box with their contents, and the
Bird Feeder stopped at the explicit unknown-virtual failure. So did the Case.

Evidence:

- `tests/petz/test_native_pet_bump_nearby_toys.py` derives the 71 exceptions from
  the original bytes and compares them with the port's list. It also checks the
  612 `+220` bodies and that no Area or Clothes module has a `UsedA` film.
- `tests/petz/native-pet-bump-set-used-routing.test.mjs` walks every sprite the
  Family Room toy factory publishes (all selectors) and every adoption-ball
  layout. That is 177 constructed sprites. For each it runs StateDropped's
  `+274` and the toy's `+2a8`, with no unknown-virtual stop. It also checks
  the table-driven route on a Snow Scene prop, a garment and the Back Yard's
  DistantDog, and that the Case reaches Case::Used.

The newState wrapper (`4d32f0`) then clears the `+3358` reference and
realigns the `+350`/`+298` swing fudgers when `+31fc`/`+3200` are set, except
for States 9, 10, 17 and 34.

**Onto a ledge: StateDroppedOntoLedge, State 49** (descriptor `5bf324`,
execute `5240f0..52445f`, `web/petz/native-pet-dropped-states.js`). Entry turns the
pet by its facing (`+1e0` to ±0x40), takes ball 8's x and the ledge top
(`+4968` `+10`) as the landing point (`+3cc4`/`+3cc8`), queues ball 4 there and
plays `0x7d`. Each update keeps ball 4 on that point while script bit 1 is
cued, calls `+dc(0, 0, 0, 2500, 0)` and looks 1000 pixels below the pet
(`+c4`). When the script completes, it flags the goal manager, retires a goal
5 already running at 100 (`+24(0, 1)`) and adds goal 5 (BeOnLedge) at 100 with
`+28` = 1, whose plan runs State 48.

**Into a basket: StateDroppedInBasket, State 17** (descriptor `5bddec`,
execute `4f81a0..4f8739`, same file). Entry pauses (`+3a0(10, 666)`), stops
turning, stores the basket type (`+4ac`) in `+3e84` and hands the pet to the
basket's Host `+14` with the cursor. Type 1 lands ball 27 on the basket's
`+24c` point (action `0x123`). Types 2 and 3 set the pet's draw point 20 above
the basket, take a mode in `+3e88` from any pet already in it (2, or 3 beside a
mode-2 pet) and land ball 15 on the basket's `+248` point (`0x122`, then
`0x120`). Other types return at once. Each update first moves a type 2 or 3 pet
over the basket, counts `+4b68` and calls `+4bc(1)`; script bit 7 makes the
basket the holder (`+220`) and sets `+4b6c`. When the script completes, a goal
45 already running at 100 is retired and goal 45 toward the basket is added at
100 with `+28` = 0; its plan runs State 40. The basket type (`+4ac`, `4f9020`)
is 2 when the pet is released with its own `+318` point below the basket's;
otherwise a pet older than 30 gets 1 and a younger one 1 or 2 on a
`+2b8(50)` roll.

**Carrying teaches nothing.** The grab, StateHeld (`507f90`) and StateDropped
(`508f30`) add no reinforcement and no interaction record. Shaking the carried
pet does: `HandleCursorWiggling` (`4baa00`) pushes Event 4 (pet, cursor), and
`HandleEvents` records play for any event whose second target is the cursor
except 0x13 and 8 (`500841..50085d`). The relationship table is unchanged.

Pet `+324` measured target speed (`+27c`) only for a whitelist without
MouseSprite (`5b7124`), so a follow-goal filter that picked the Family Room
Mouse stopped the page. The Mouse table's `+27c` is `420b50`, like the other
Alpo tables, and is accepted (`tests/petz/native-pet-target-motion.test.mjs`,
`test_native_pet_target_motion.py`).

**Short button presses.** The browser input path retains queued button
transitions across native input samples, so a press followed by release
between updates can still produce a native edge. This buffering preserves
the distinction between ordinary and double-click messages. Ordered
`WM_CANCELMODE` cancels both recorded and already-posted transitions.
Music Box RunClicks additionally accepts a fresh left-double edge, correcting
its original ordinary-edge-only gate; existing ownership and open-button
conditions still apply. The change does not alter presentation rate or
simulation time. Both runtimes pass public short-tap, held-press, double-click
and drag checks at selected 20/40/60 presentation rates; see
[Music Box input verification](../testing/music-box-and-mods.md#music-box-short-and-double-click-input).

**Calling.** The Help says to double-click the left button where the pet
should come, with an empty hand. The window procedure turns
`WM_LBUTTONDBLCLK` into Application `+2e` (clearing `+2c`), and the input
prelude `403370` copies it to Shell `+2ee`. While the right button is up and
no click was consumed in the last 10 updates (Shell `+514` is 0), the cursor's
update (`4ba770`) then:

- plays a call sound through `+2a4` (`4a8c90`): sound 3 or 4 (`490a00`), or
  2, 3 or 4 (`490a30`) when Shell `+278` is set;
- resets the cursor manager (`45f0b0(0)`), queues the come-here command 15 and
  sets cursor state 0;
- sends Event 0x2f with the Empty sprite and the cursor to every pet
  (`4cefd0`).

The pet's event dispatch skips every player reaction while its current goal's
descriptor has `+17` set (Pet `+908`, `50040c..500429`); in the observation
the cat's greetUser goal (36) and goal 5 did. Otherwise the cursor reaction
(`501460`) records the interaction (`+7ec`) and adds goal 28 toward the cursor
at priority 98 (75 for a timid pet with no goal 28 yet), with `+28` = its
width and `+2c` = 1 or 27 (a 50% roll for cats, 80% for dogs). An independent
cat that is not timid gets goal 5 instead when the cursor is above the floor.

**Giving a treat by hand.** The Help says to drag a treat out of its box and
release it near the pet. Pressing the treat sticking out of a Beef Treat Box
puts it on the cursor, and the box refills at once. The held treat sends
Events 2 and 3 with the treat and the cursor; the pet's dispatch records the
interaction and the treat becomes the target of its eat goal (23). In the
observation the cat came close (States 3, 4 and 8) but did not take the treat
from the hand. Released beside him, it was stalked and pounced on (States 31
and 32), picked up (State 24), carried and eaten, and his fullness rose from
5 to 9. The meal runs PetJustAteSomething (`4fe890`): fullness rises and
PetzInfo `+38` takes `time()`, and both are saved. A treat eaten after a pounce
records no TREA history. PlanEatCapturedSprite (`558c10`) records TREA only
when the treat is on the mouth ball (`+e8(3)`) as the plan starts. Otherwise
the plan picks the treat up with the ingest flag, and StatePickUpSprite
(`4fcc20`) eats it. No association changed. A pet that is not already set on eating a
treat gets the TrainTricks goal from the pickup instead; see
[trick training](trick-training.md#trick-training-1).

**Port fixes made for these paths:**

- New native defaults: Case `+1c0` and Pet `+220` for the grab; GoalManager
  `+2c`/`+5c` in State 9; the held pet's Alpo grabbed update, IsPet query and
  `UpdateSwing`; the newState wrapper tail; State 10; the basket predicate
  `5b63e4`; the cursor's `+2a4` and its `490a00`/`490a30` choices.
- The trick gesture side (Pet `+8a4`, `57a710`) passes both the cursor and
  the pet to `+31c`, as the original does.
- `petById` in States 9 and 10 read the native pet list `66a85c` as an
  array. The mother's goals 25, 10 and 34 had their targets swapped
  (GoalToken `51a460` gets the newborn as its second target). State 10 and
  the state dispatch lacked Pet `+3b0`, `+364` and `+68c`; head tracking
  passed 0 instead of NULL to `+68c`; and the drop-sprite state sent the pet's
  `+2a4` to the Case.
- A Pet slot with no route used to stop the game with a message that did not
  name the slot. The message names the slot and the captured table (by
  breed name for breed tables).

**Evidence:** `tests/petz/test_native_pet_hand_interactions.py` pins the StateDropped
descriptor, name and body with its goals, actions and next states, the basket
and ledge bodies, the `+240` overrides of every EXE Alpo table and of all 32
breed modules, the grab and held-pet slots, the newState tail, the cursor call
branch, the `+908`/`+17` gate and the gesture side's two arguments.
`tests/petz/native-pet-interaction-branches-original.test.mjs` observes the ledge,
basket and wall-cling drops on the saved test male cat, and
`tests/petz/native-pet-dropped-family-original.test.mjs` the dependent newborn by
the Nursery Door (see [Player interaction branches](../testing/pet-interaction.md#player-interaction-branches)).
In the recorded runs:

- Released over the upper ledge, the cat entered State 49; 10 updates later
  goal 5 at 100 and State 48 followed.
- Released over a Wicker Basket, he entered State 17 (basket type 1); 10
  updates later goal 45 at 100 and State 40 followed.
- Thrown at 60 pixels per update toward the left edge from height 300, he was
  scripted onto the edge, then fell and landed.
- A newborn kitten carried to the Nursery Door entered State 10, not State 13,
  and banner row 18 was shown. It was age 0, so `+480` (`GetIsInfant`, ages
  6–11) was false and no goal 68 was added.

`tests/petz/test_native_pet_interaction_branches.py` pins both new states, the
basket module imports and the goals the states add.

**Verification limits:**

- The observations use the port; the running original was not compared.
- In a complete installation the mother outcomes need a room without a
  Nursery. In the original, leaving the Nursery with Go To puts the family away
  (Nursery HidePetz `10002550` removes each pet through Pet `+6c(1)`), and a
  restored mother is sent back to the Nursery. The port takes the family along
  to an indoor home room (see [Scene travel](../world/scene-travel.md)). With no
  Nursery scene registered
  (`findNursery` `4ced30` null) the birth happens in the current room, and the
  original-resource test (`tests/petz/native-pet-dropped-mother-original.test.mjs`)
  uses that:
  - Released by the Door, carrying her newborn or not, the mother entered
    State 13 without banner row 19 or goals 25 and 10, and afterwards neither
    she nor her newborns were in the room.
  - Carried away while holding it and released, she got goal 10 at 99
    (EmptySprite, newborn).
  - The far drop (goal 34) was not reached: her newborn follows her, and she
    was released 97–101 pixels away (her width is 130; the branch needs more
    than twice that). The newborn's goal 68 (age 6–11) was not observed.
- A scene host released by the Door was observed on the production page in
  both runtimes, with a naturally arrived Arabia host
  (`tests/petz/check_browser_native_host_door.py`). It got `+4b8a`, goal 34 at 99
  toward an off-edge utility point, and in two of three runs walked off
  screen and was removed (PlanGoToSprite `55bf63`). In one run goal 34 ended
  with the host still on screen; the cause was not established.
- A wall-cling released low enough not to fall first, a basket of type 2 or
  3, and the in-basket and on-ledge plans after the drop were not followed.
- What call sounds 2–4 are, and what the cat's States 3, 4 and 8 near the held
  treat show, were not established.
- Descriptor `+17` was only seen set for goals 36 and 5.
- State 13's walk out through the Door after the drop was not followed.

## Bugs

- [Releasing a pet shifts its body before choosing the landing](bugs/original/release-shifts-the-body-before-the-landing.md) (original game): State9's release branch skips the scruff alignment, so a released pet can take a longer landing.
- [Grounded releases can select an airborne landing sequence](bugs/original/grounded-release-selects-an-airborne-landing.md) (original game): State10 measures nearness to the ground from the screen bottom, not from the floor.
- [Releasing a pet into a basket stopped the game](bugs/port/releasing-a-pet-into-a-basket-stopped-the-game.md) (port): The dropped states did not route SetDrawPoint, which basket types 2 and 3 call.
- [Dropping a pet stopped the game at bounce docking](bugs/port/dropping-a-pet-stopped-at-bounce-docking.md) (port): StateDropped's +954 had no route, so dropping a pet stopped the game.
- [Calling a pet never fired](bugs/port/calling-a-pet-never-fired.md) (port): The Shell projection lacked the double-click byte, so a call never fired.
- [Releasing a cat over a ledge or a basket stopped the game](bugs/port/release-over-a-ledge-or-basket-stopped-the-game.md) (port): States 49 and 17 were not ported, so such a release stopped the game.
- [Baskets built from their modules were never found](bugs/port/baskets-built-from-modules-were-never-found.md) (port): Module-built baskets answered the basket query false.
- [Go To out of the Nursery after a birth stopped the game](../world/bugs/port/go-to-out-of-the-nursery-stopped-the-game.md) (port): The previous-scene global was not ported, so MovePetz stopped the game.
- [Every breed used the base eye-target body](bugs/port/every-breed-used-the-base-eye-target-body.md) (port): The base EyesNormal body was used for breeds that override it.
- [State 10 skipped the final cat landing roll](bugs/port/state-10-skipped-the-final-cat-landing-roll.md) (port): An else-if skipped the original fallthrough.
