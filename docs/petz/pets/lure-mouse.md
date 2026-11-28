# Luring a mouse

[Documentation](../../README.md) | [Pets](README.md)

How a cat comes to choose the lureMouse goal by itself in the original game: the searches that can offer it, what
its filter asks, the goals that compete with it, what the room needs and how long a typical wait is. The port's
routine for each step is listed at the end. None differs from the original's.

## The searches that can offer it

A goal starts by itself when a goal search offers it and NewAddGoalFromToDoList (`51c910`) draws it. Every search
calls the filter of every registered goal (GoalManager::SearchGoals `51c450`), but GoalLureMouse::Filter (`5425c0`)
passes in one kind of search only, the periodic search in context 2:

- **The periodic search in context 2.** PetSprite::RunUpdate (`4d2d90`) calls PetSprite::HandleBiorhythms
  (`51e410`) on every update of a pet whose entrance delay (`+4928`) has run out. Its countdown (`+3e40`) starts
  again at 200 each time it runs out, so its periodic block runs once every 201 updates. While the current goal's
  descriptor has byte `+17` set (GetActiveGoal `57e410`), the block waits and runs on the first update after that
  goal. The block searches in context 1 (GoalManager::SearchAndAddGoal `51c260`, both targets Empty), then calls
  PetSprite::GenerateNewGoal (`51f860`) when percentChance (`420b90`) of 15 passes, 25 in screen saver mode
  (Shell `+2b`). The last step of GenerateNewGoal searches in context 3 when percentChance(50) passes or no goal is
  current, and in context 2 otherwise. A cat with a current goal gets a context-2 search on 0.15 × 0.5 = 7.5% of
  the periodic blocks: once in 2,680 updates on average, 2 minutes 14 seconds at 20 updates a second.
- **The search with no goal current.** GoalManager::UpdateGoals (`51b520`) calls GenerateNewGoal when no goal is
  current. Its last step then always searches in context 3, which the filter refuses. Its earlier branches add a goal
  only in screen saver mode, after whole days of neglect, or with Shell `+274` at 0 (the Adoption Center's pet-door
  roll), so in a room the search stays in context 3.
- **Events.** PetSprite::HandleEvents (`4ffea0`) searches in context 0 with each queued event. The filter accepts
  context 0 only with event 19 and only with no second target or the Empty one. The only pushes of event 19 are
  those of PetSprite::HandleSocialAwareness (`576cd0`), and each has a second target: another pet in the perception
  box (`+790(19, Empty, pet)`) or, for a sprite in the box on every 60th count of `+3e1c` (on every update while
  `+4915` is set), the cursor (`+790(19, sprite, cursor)`, event 21 while the pet is in State 10). The filter
  refuses both, so its event arm never passes.

No other routine searches in context 2. Four places in `Petz 5.exe` call SearchAndAddGoal (`51c260`), and no module
calls it: HandleBiorhythms in context 1, GenerateNewGoal in context 2 or 3, and HandleEvents and
PetSprite::EmotionCrave (`535860`, event 20) in context 0.

## What the filter asks

GoalLureMouse::Filter (`5425c0`) answers 0 unless all of these hold, read in this order:

1. The pet has no dependent: `+4900` is −1 (the descriptor's byte `+19` is 0).
2. It is not newborn (`+47c`, ages 0 to 5) and not an infant (`+480`, ages 6 to 11): the descriptor's bytes `+1a`
   and `+1b` are 0.
3. The search context is 0 or 2.
4. Species adjective 1 is 0 (`54266b`), as for a cat.
5. Shell `+2b` is 0 (not screen saver mode) and Shell `+30` is not 0 (it is 1 from `478b5f`).
6. AmIOKToDoStuff (`+7e8`, `520320`): Energy above 20 or percentChance(Energy), Fullness above 20 or
   percentChance(Fullness), and biorhythm 3 below 50 or percentChance(100 − biorhythm 3). The three are computed
   with their draws before they are combined.
7. A first target the search supplies is not of adjective 0 = 4 or 5 (the food bowls).
8. IsCat (`+14`) or IsDog (`+18`) answers true (`5426f2`).
9. Intelligence, behavior trait 10 read through GetTraitValue2 (`+414`, `4b8ca0`, base plus modifier), is above
   98 (`542716`).
10. In context 0 the event is 19.
11. With no first target, null or Empty as the periodic search passes it, the filter looks for one: an AdjMatch of
    adjective 7 = 7 over the current scene, recursive (`41b990`, flags 2). When none is found it answers 0 without a
    draw. Otherwise one draw, `(rand() >> 2) % count`, picks one of them. A Cheese has adjective 7 = 7, and so does
    each crumb it gives a Mouse.
12. The target is not in a strong container (`+35c`, `4b5c00`), its adjective 7 is 7 and its adjective 8 is not 100.
13. The second target is null or Empty. The filter makes it Empty.

It then sets priority 98 and answers Personality::MatchAttitude (`530a80`) of Intelligence with DataValue(100, 100).
DataValue::Overlap (`4be290`) gives 100 less |Intelligence − 100| × 100 / (101 + the trait's width), never below 0,
which is 100 at Intelligence 99 or 100. GoalManager::SearchGoals (`51c450`) multiplies every filter's answer by
trunc((attitude − 50) × 0.02 + 1), where Personality::GetAttitudeTowardsGoal (`52fd00`) adds a similarity that does
not depend on the goal to the cat's learned association with the goal and clamps the sum to 0..100. Without an
association the factor is the same for every goal.

The filter does not look at a Mouse: whether one is out, in its hole or in view plays no part in the choice. Its only
trait is Intelligence, which is set when a pet is made and which Cheat Options' Set trait can change. It draws at
most four random numbers: the three chances of AmIOKToDoStuff, which a rested, fed cat with biorhythm 3 below 50 does
not take, and the pick of the target.

## The goals that compete

In a context-2 search every goal whose filter passes adds a row, and one draw picks a row in proportion to the weights
(NewAddGoalFromToDoList `51c910`). For a single adult cat the filters that accept context 2 are those of
affectionToCursor, beOnLedge, catNap, chewOnSprite, climbWall, gravityGame, hoardSprites, naughty, rollOnGround,
runAround, snubSprite, stalkAttackSprite, sunYourself and watchClouds. The pair goals need another pet, and the
Family Room's Watch Fire takes contexts 0 and 3 only. Four of the fourteen need no target:

| Goal | Filter | Priority | Weight |
| --- | --- | ---: | --- |
| affectionToCursor | `5368d0` | 75 | trunc(a / 2) + trunc(b / 6). a is the overlap of Independence with (0, 150) plus that of Kindness with (100, 75), b that of Confidence with (100, 50) plus that of Finickiness with (100, 50). Only while the cat feels OK about the cursor and is not finicky about it. |
| beOnLedge | `537230` | 75 | trunc((L + A) / 2) + trunc(I / 3), the overlaps of Liveliness with (100, 70), Acrobaticness with (100, 100) and Independence with (100, 50). |
| naughty | `543bb0` | 98 | The overlap of Naughtiness with (100, 50). |
| catNap | `5389a0` | 75 | Only at Energy 80 or less: trunc((the overlaps of Liveliness with (0, 50) and Kindness with (100, 50)) / 2) + trunc(the overlap of Independence with (0, 50) / 3). |

The others need a target, a region of the room (Area `+b0`) or a room a cat can climb (`+ec`). Each overlap is 0 to
100, so the four give together between 0 and about 500, by the cat's personality. The share of the lure in a
context-2 search, 100 / (100 + W) for the others' total W, is about one half at W = 100 and one sixth at W = 500.
These figures are computed from the filters, not counted in play.

The chosen goal is added at priority 98 (GoalManager::AddGoal `51b7c0`): before every goal of priority 98 or less
and after those of 99 and 100, such as the eat goal of a starving cat or the stalk goal toward a Mouse. A pet that
is asleep takes no goal below priority 100 (AreWeAsleep `57e4c0`). Eleven descriptors have byte `+17` set: beOnLedge,
carryPet, enterPetDoor, greetPet, greetNewSpecies, greetUser, lureMouse, mate, postMating, sinkDrink and
sleepwalk. While one of them is the current goal no periodic search runs, so a cat that sits on a ledge for a long
time also waits that long for its next chance.

## What the room needs

- **A Cheese.** The goal's target is the Cheese, or one of its crumbs, in the current room and outside any strong
  container. The Cheese comes out of the Case, and the Kitchen's first cabinet is filled with one (RealFillOnce
  `4e0430`).
- **A Lair in view, for the plan.** GoalLureMouse::Execute (`542b10`) starts with Plan 49 (`55ef50`), whose phase 0
  asks Pet `+934` (`57fb30`) to put the bait at a random Lair of the room whose floor point is in view. The Family
  Room's two Lairs and two of the Kitchen's three qualify ([what every room answers](../world/rooms.md#what-every-room-answers)).
  In the other rooms the goal can be chosen but its plan fails at once and the goal ends. With Mouse Holes Closed
  (Shell `+3ef`) phase 4 goes to phase 56 and the bait is put back ([Plan 49](plans.md#plans-49-70-106-and-76)).
- **A Cheese that stays uneaten.** Its adjectives 11 (90 to 100) and 12 (100) make it a treat to Pet `+798`
  (`500980`). GoalEat::Filter (`53c040`) offers to eat a treat that the perception scan reports (events 3, 5, 6, 19
  and 21) at any Fullness, with priority 99 and ten times the weight when the cat likes the food (`+4dc`) and 75
  otherwise. It refuses when the cat does not feel OK about the food or, above Fullness 10, is finicky about it
  (IFeelFinickyAbout `5204d0`: Finickiness above 50 and a food not to its taste). So a cat can eat the bait before
  the goal is chosen.
- **No cursor rule, but a player.** The filter has no idle-cursor cut-off like GoalMate's. In a room, though, the
  cursor's idle count (CursorSprite `+3cbc`, HandleCursorWiggling `4baa00`) pushes event 49 to every pet after each
  1,200 idle updates (6,000 in the Adoption Center), and the reaction to event 49 can make the cat lonely or send it
  out through the pet door ([cursor event reactions](cursor-goals.md#cursor-event-reactions)).

## How long it takes

A single adult cat in the Family Room with the Mice and nothing more never chooses the goal: the filter needs a Cheese
in the room and an Intelligence of 99 or 100. It never starts either for a dog, for a pet under 12 or with a
dependent, or in screen saver mode.

For a single adult cat with Intelligence 99 or 100, fed and rested, in the Family Room with a Cheese on the floor, a
context-2 search comes once in 2,680 updates on average while the current goal lacks byte `+17`, and it chooses the
lure with probability 100 / (100 + W). The goal therefore starts after about 2,680 × (100 + W) / 100 updates: 5,400
to 16,000 updates, 4½ to 13 minutes at 20 updates a second, for W between 100 and 500, plus the time the cat spends on
a ledge or asleep. A cat that eats the Cheese ends the chance until another one is out.

The browser check `tests/petz/check_browser_cat_lures_mouse.py` gives the goal by hand. A first run of 2,350 updates
in the Kitchen, with the filter's conditions true, saw no start. By the rates above a start within 2,350 updates has
a probability of about 14% to 35%, so that run is no sign of a port difference.

The opt-in observation `tests/petz/native-cat-lure-mouse-natural-original.test.mjs`
([rooms-general](../testing/rooms-general.md)) passes. In its run the male cat of the test pets had four context-2
searches in about 12,000 updates. Each offered the lure at weight 100 against a total of 478 to 543, so W was about
380 to 440, and the fourth chose it: the goal was queued and started at update 11,385, with Plan 49. Its competitors
in those searches were affectionToCursor, beOnLedge, gravityGame, stalkAttackSprite and chewOnSprite. The last three
take a toy of the Family Room as their target. With that W the expected wait is about 12,800 to 14,600 updates, inside
the range above.

## In the port

Every routine of the chain was read against the port. None differs, so the port needs no change for this.

| Original | Address | Port |
| --- | --- | --- |
| PetSprite::RunUpdate | `4d2d90` | `web/petz/native-pet-update.js` |
| PetSprite::HandleBiorhythms | `51e410` | `web/petz/native-pet-biorhythm-update.js` |
| PetSprite::GenerateNewGoal | `51f860` | `web/petz/native-pet-biorhythm-goals.js` |
| GoalManager::UpdateGoals | `51b520` | `web/petz/native-petting-cleanup.js` |
| GoalManager::SearchAndAddGoal | `51c260` | `web/petz/native-goal-manager-request.js` |
| GoalManager::SearchGoals | `51c450` | `web/petz/native-goal-manager-candidates.js` |
| GoalManager::NewAddGoalFromToDoList | `51c910` | `web/petz/native-goal-manager-selection.js` |
| GoalManager::AddGoal | `51b7c0` | `web/petz/native-goal-insertion.js` |
| PetSprite::HandleSocialAwareness | `576cd0` | `web/petz/native-pet-social-awareness.js` |
| PetSprite::HandleEvents | `4ffea0` | `web/petz/native-pet-event-dispatch.js` |
| PetSprite::AmIOKToDoStuff | `520320` | `web/petz/native-pet-goal-readiness.js` |
| GoalLureMouse::Filter | `5425c0` | `web/petz/native-goal-lure-mouse-filter.js` |
| GoalLureMouse::Execute | `542b10` | `web/petz/native-goal-batch-3.js` |
| Plan 49 lureMouse | `55ef50` | `web/petz/native-plan-lure-mouse.js` |
| Pet `+934`, `+93c`, `+938` | `57fb30`, `57fc20`, `57fce0` | `web/petz/native-pet-lure-mouse.js` |

Checks: [rooms: the lure-mouse goal and the Flowers toy](../testing/rooms-general.md#rooms-the-lure-mouse-goal-and-the-flowers-toy).

## Bugs

- [A cat's lureMouse goal outside the Family Room stopped the game](bugs/port/lure-mouse-goal-outside-the-family-room-stopped-the-game.md) (port): The lure-mouse helpers knew only a few rooms.
