# Cats eat mice

[Documentation](../../README.md) | [Pets](README.md)

An optional port addition, off by default, in which a cat that catches the Mouse eats it. The page states the rule, the original routines it attaches to and its limits.

## Cats eat mice (port addition, deliberate deviation, off by default)

**Why.** The original never lets a pet eat a Mouse (see
[A Mouse as the target of a pet's state](../world/mouse.md#a-mouse-as-the-target-of-a-pets-state)).
This is an optional port addition: a hungry, lively cat may hunt a
Mouse for food through the game's own eating goal. It is off by default, and
off is the exact original.

**The switch.** Options > Behavior Options > Catz > Goals > **Cats hunt and
eat mice**, a line among the cats' goals marked "(Reframed)"
([Behavior Options](../interface/options-windows.md#behavior-options); earlier builds had
it in General Options' Pets group).
`PETZ_CATS_EAT_MICE` (default `false`) is the deployment default, a stored
browser choice (`petz-port.cats-eat-mice`) overrides it, and
`menu.options.behavior_options.cats_eat_mice` (earlier
`menu.options.general_options.cats_eat_mice`, still accepted) hides or disables the box
([deployment settings](../../setup/deployment-settings.md)). The world reads
`world.nativeCatsEatMice`; a change applies at once in both runtimes.

**The rule** (`web/petz/native-cat-mouse-food.js`, `isMouseFoodFor`). It is true
only when all of these hold, read in this order:

1. the option is on. This is read first: off, the rule answers false without
   another read, write or random draw;
2. the sprite is a MouseSprite (`5b7124`) and not a Cockroach (`+3d5c` is 0);
3. the cursor does not hold it (`+3c38`);
4. the pet is a cat: species adjective 1 is 0 and IsCat (`+14`) is true, which
   leaves out the Bunny;
5. the cat is not newborn (`+47c`) or an infant (`+480`), and not paired with
   a newborn or its mother (`+4900` is −1), the stalk goal's own limits;
6. its Liveliness (personality trait 0, GetTraitValue2 `+414`) is 90 or more,
   read as GoalLureMouse reads Intelligence (`542716`).

**Where it acts.** Three hooks; everything else is the original path.

| Original | Address | With the rule true |
|---|---|---|
| GoalEat::Filter, a supplied target | `53c1ad`: adjective 12 of 50 or less is refused | not refused (`native-goal-eat-filter.js`). The hunger tiers after it are the original's: Fullness below 20 gives priority 75; below 10 with Energy above 10, priority 99 and ten times the weight; a cat at Fullness 20 or more gets nothing. |
| MeetFoodFinickinessRequirement | Pet `+4dc`, `4fea20` | accepts the Mouse (`native-pet-food-preference.js`) |
| EventIngested | `501f50`: `+3a0(-1, 666)`, then the eaten sprite's `+6c(1)`, its deletion | an eaten MouseSprite goes home instead, by the two calls a room change makes: ResetMouse (`+468`, `4cc3a0`), then its home Lair's Host `+14` (the Lair numbered `+3d60`). A room without Lairs leaves it hidden in state 1. This is keyed on the class, so a Mouse is never deleted, also when the option is switched off during a meal (`native-pet-event-dispatch.js`). |

From the eat goal on, the game runs its own code. GoalEat::Execute (`53c5f0`)
sends a cat to stalk and pounce (Plan 92, States 31 and 32). After a catch
under the eat goal, Plan 92 ends with a reward 80% of the time (`56ae6f`), and
GoalEat then eats what the cat holds: Plan 23, State 24 (to the mouth), State 36.
PetJustAteSomething (`4fe890`) adds MapTraitToRange(Metabolism, 3, 6) to
Fullness (a Mouse has no adjective 13, so no Fatness), and HandleRewarded
strengthens the cat's eat association with the Mouse. The eaten Mouse waits in
its hole: the catch set its fear (its biorhythm 1) to 100, and a Mouse with fear
50 or more stays in (`4caeb0`). By the code, fear falls by 1 every 600 ticks,
about 8.7 minutes of game time.

Nothing is added to the goal registry, the plans, the states, the adjectives
or a saved format. A saved cat can gain original-format data: an eat-goal
association row with the Mouse, a 'TREA' veterinary sample and Fullness. Dogs,
pigs, bunnies, cats below the threshold, Cockroaches and a Mouse in the hand
are unchanged.

**Who qualifies.** Liveliness is set when a pet is made; the original has no
setter for it.
Ten of the fifteen stock cat breeds are born with Liveliness 80 to 100
(EZSetGeneGoalTrait `5813e0` level 3), and 52.4% of their cats have 90 or
more. Persians, Siamese and Honey Bears (0 to 20), Chinchilla Persians and
Scottish Folds (30 to 70) never qualify. With each stock breed equally likely,
34.9% of adopted cats qualify (counted from the level ranges); a simulation of
kittens of two random stock parents gives 29.5%. These are computed from the
breed table, not counted from players' pets. Cheat Options' Set trait can make
any cat qualify.

**How often it happens.** A cat hunts a Mouse for food only if it knows the
Mouse, and most of its pounces miss. In natural runs in Node a catch was rare
and no meal came. Nothing was constructed: the Family Room with its two Lairs and the
start-up Mice on the 1,024 by 768 screen, one male Maine Coon set to Liveliness
95, Fullness 5 (it falls to 0) and Energy 80, the option on. 6,000
updates are 5 minutes of game time.

| The cat | Pointer | Updates | Pounces (jumps) | Catch cue reached | Catches | Meals |
|---|---|---:|---:|---:|---:|---:|
| knows the two Mice | on the floor | 6,000 | 51 (48) | 0 | 0 | 0 |
| knows them | on the floor | 3,960 (a [port stop](../world/bugs/port/a-mouse-asked-whether-it-is-a-cat-stopped-the-game.md), since fixed) | 20 (15) by 3,750 | not counted | 0 | 0 |
| knows them | moving | 5,190 (the same stop) | 21 (18) by 5,000 | not counted | 0 | 0 |
| knows them | top right corner | 6,000 | 39 (35) | 2 | 1 | 0 |
| does not know them | on the floor | about 5,500 (the cat then left by the pet door) | 23 (26), all while investigating | not counted | 0 | 0 |
| does not know them | moving | 6,000 | 30 (23), all while investigating | 0 | 0 | 0 |

A pounce is an entry into State 32 toward a Mouse; a jump is a jump action it
starts (a pounce refused at entry starts none, and a new pounce begun while in
State 32 adds a jump without a new entry).

These original rules make most hunts fail:

- **Knowing the Mouse.** GoalManager's request (`51c260`) offers a goal about
  a sprite only to a pet that knows it (DoIKnowOfSprite `5300d0`). Only three
  functions in `Petz 5.exe` teach a pet a sprite (LearnAboutSprite `530170`):
  InitPetSprite (`4d1a50`: the pet itself, the cursor and the Case), SetFreshPetAffinity
  (`575400`: another pet) and the end of an investigation
  (PlanInvestigateSprite `55d6f0`, Plan 42 phase 20); the Flowers and Surprise
  modules call it too. So a cat knows a Mouse only after it has finished
  investigating one (Goal 47), and its saved relationship rows keep that.
  Plan 42 starts over while the Mouse moves. In the two runs with a cat that
  did not know the Mice, about 11,500 updates, the investigation never
  finished and the eat goal was never asked about a Mouse: for such a cat the
  option changes nothing.
- **The catch cue.** State 32 (Pouncing, `4f6e30`) takes its target only at
  its catch cue (`4f722c`): when the pounce script has raised cue 2 (IsCued 2,
  `+3068`) and IsSafeToAttachSprite (`4f7274`) finds the target within 30 pixels
  of ball 20, it calls AttachSprite on ball 20 (`4f729e`) and the target's
  SetUsed (`4f72ad`). The cat's jumps (logical actions 141 to 144, mapped by the
  action table `6527fc` to scripts 52, 458, 470 and 604 of `Catz 5 Rez.dll`,
  the same in Petz 4) raise cue 2 after 7, 8, 10 or 12 of their 8 to 19 frames.
- **A new goal replaces the pounce.** Social awareness (`576cd0`) reports each
  Mouse in view every fifth update (event 20), and each report can add a goal. AddGoal
  (`51b7c0`) first removes a goal with the same id and target, and puts a goal
  of priority 98 or more before the goals of equal priority. The stalk goal
  toward a Mouse has priority 99, and so does the eat goal of a cat below
  Fullness 10, so a report usually puts a fresh goal on top, and its plan
  replaces State 32 before the cue. In the corner run the cat spent 144 updates
  in State 32 over its 39 pounces (3.7 each); 2 of its 35 jumps reached the cue.
  By the same rule, the eat goal of a cat at Fullness 10 to 19 (priority 75)
  sits below its stalk goal toward the same Mouse; that was read from AddGoal,
  not measured.
- **A catch is kept only when the pounce ends.** State 32 hands the catch to
  Plan 92 when its script ends (Plan 92 phase 16). In the one natural catch
  (update 337, a trace of the corner run), the next report put the eat goal
  toward the other Mouse on top one update later; the pounce never ended, and
  11 updates later the cat's walk let the Mouse go. StateLocomote (`524b80`)
  drops what a pet holds when it starts, unless it is on ball 2 or 3, and the
  pounce holds the Mouse on ball 20.

In the page it happened. In the browser check (Game Speed 3x, the pointer
left in one place) the cat above the threshold, taught the Mice and
starving, caught a Mouse by itself and ate it in both watches that ran long
enough: in the worker runtime about 65 updates after a Mouse came out, and in
the main runtime after 4,809 updates of hunting (about 4 minutes of game time).
Each eaten Mouse went home into its Lair. In the worker run, with the option
then off, the same cat also caught a Mouse under the original stalk goal and
threw it (Plan 92's throw, phase 56). The Node runs differ from the page: they
step the platform clock 100 ms per update (the game's timer is 50 ms), and
their pointer rests on the floor or in a corner; the one Node catch came with
the pointer in the corner. Which difference matters was not established. Two
page watches give no rate: for a cat that knows the Mice and is starving, a
meal is uncommon but happens within minutes of game time. Whether a cat in the
page learns the Mouse by itself was not measured; for one that does not know
it, the option changes nothing.

The meal is also verified from a constructed catch, below.

**Verification.** `tests/petz/native-cat-mouse-food.test.mjs` (the rule's table,
that off reads only the flag, the eat filter's tiers with a Mouse, the
finickiness answer, the Mouse sent home and any other eaten sprite deleted),
`tests/petz/native-cat-mouse-hunt-original.test.mjs` (a whole world: the cat above
the threshold takes the eat goal toward a Mouse and stalks and pounces under
it; the catch is then constructed with State 32's own two calls and Plan 92's
jump after a catch, while the other Mouse is in its hole, and made again, at
most four catches, when the cat lets the Mouse go uneaten; the game eats the
Mouse by itself, Fullness rises by 3 to 6,
and the Mouse is in its home Lair with fear 50 or more, held by nobody, one of
five MouseSprites still; the cat below the threshold is asked and refuses every
time), `tests/petz/native-cat-mouse-off-original.test.mjs` (off, absent and a stub
that gives the original answers: every update's frames, random draws and the
final actor bytes are equal), `tests/petz/test_native_cat_mouse_food.py` (the
original bytes each hook stands on) and `tests/petz/check_browser_cats_eat_mice.py`
(the box, and the hunt to the meal in the page), which passes in both runtimes.
See [the checks](../testing/pets-together.md#cats-eat-mice).
