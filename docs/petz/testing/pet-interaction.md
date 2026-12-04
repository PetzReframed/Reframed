# Player and pet interaction checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the player's interaction with a pet: petting, carrying, calling, hand-feeding, spraying,
trick training with treats, and voice commands. The behaviour is described in
[Petting and cursor](../pets/petting-and-cursor.md) and [Carrying, calling, feeding](../pets/carrying-calling-feeding.md).

Node tests named `*-original.test.mjs` run on the imported assets with pets the fixture builds; browser checks run
the published page in headless Edge with their own storage and real input.

## Hand-feeding on the production page

`tests/petz/check_browser_native_hand_feeding.py` gives a male cat built for the run
a treat by hand. It uses the same import, Intro and Case admission as the
calling check, in fresh browser storage.

The default Case has no treat box, so the check presses the page's Cheat
Options "Unlock supported toys" button. Then, with real page input, it:

- presses the Beef Treat Box in the Case and drops it on the floor;
- presses the treat sticking out of the box;
- drags the treat in front of the cat's head with the button held, and holds
  it there for 120 updates;
- releases it beside the cat.

One native field is set by the check: once the treat is in the hand, the
cat's fullness trait (trait 1) is lowered to 5, as in the Node observation, so
that he wants food. When it was lowered before the press, one run found the
box empty, most likely because the hungry cat had taken the treat. No goal, state, input field or random result is
forced. The check waits for a goal that listens to the player before the
press. It keeps the hand clear of the Case and the treat box. A toy released over the Case's open inventory goes
back into it ([Suitcase toy inventory](../interface/rehoming-and-sharing.md#suitcase-toy-inventory)),
and a treat released over a treat box is deleted
([Sprite_TBox in the port](../world/toys-in-the-port.md#sprite_tbox-in-the-port)). Two early runs
lost the treat this way: one released beside a cat standing at the box, and
one, most likely, over the Case.

Per-update reads of the cat assert that:

- the treat follows the mouse while held;
- goal 23 (eat) takes the held treat as its first target, with the cursor
  as its second;
- the offer records a user interaction (PetzInfo `+30`);
- the cat takes the treat in his mouth (Pet `+330c`);
- his fullness then rises;
- there are no page, worker or runtime errors, and the original PET is
  unchanged.

```powershell
$env:PYTHONPATH = '.;tests'
python tests/petz/check_browser_native_hand_feeding.py
python tests/petz/check_browser_native_hand_feeding.py --runtime main
```

Both runtimes passed: the last two runs of the final check in
each runtime passed, each in under two minutes. In every run goal 23 took the
held treat on the first update of the offer. The cat did not take the treat
from the hand; he picked it up from the floor after the release, 28 to 438
updates later, and ate it 40 to 671 updates after the release. Fullness rose
by 5 when he ate, from whatever it had dropped to (for example 2 to 7). He
sometimes carried the treat and put it down before eating it. Goal 47
(investigateSprite) at the treat box and the room's Mouse often competed with
the eat goal, so the check allows 2,400 updates for eating. 

`tests/petz/check_browser_native_held_toy_drawing.py` imports a male cat built for
the run, read only, and admits him through the Case, and Cheat Options "Unlock
supported toys" lists the boxes. In the Family Room real input takes the
Enchanted Box and the Haunted Box out of the Case, drops each in the room,
then drags it back over its row and releases it (it must leave the room).
Then each toy (both boxes, the Tennis Ball and the Bone; in the Haunted
Mansion the Haunted Box the scene placed and the Rubber Star Ball) is taken
out of the Case and released in front of his head. The check waits
`--natural` updates for him to take it himself; if he does not, it runs the
pickup state's own attach calls (Pet `+394` with his mouth ball `+3cb0`, then
the toy's `+274`), the only synthetic step, reported per toy. He must carry
each toy for `--carry` updates while the world draws, with no page, worker
or runtime error.

    $env:PYTHONPATH='.'; python -m tests.petz.check_browser_native_held_toy_drawing --runtime worker
    python -m tests.petz.check_browser_native_held_toy_drawing --runtime main

Results: PASS in both the worker and the main runtime. Both boxes
made the full Case round trip with real input (out of the Case, dropped in the
room, dragged back and gone from the room). The cat carried each toy for these
updates (worker / main): Enchanted Box 42 / 43, Haunted Box 41 / 44 (picked up
naturally in the worker run), Tennis Ball 41 / 42, Bone 42 / 45; in the Haunted
Mansion, the Haunted Box the scene placed 40 / 8 and the Rubber Star Ball
40 / 44 (picked up naturally in the main run). Every other pickup used the
pickup state's own attach calls (Pet `+394`, then the toy's `+274`).

Over the 431 port tables of `tests/petz/native-ballz-held-toy-drawing.test.mjs`,
the classes that stop, before and after the change: drawn held 140 → 0,
carried through ShiftSprite 140 → 0, tugged out 223 → 0, dragged by the hand
2 → 0, dropped on the Case 3 → 0, and a pickup plan's `+0c` GetIsChrz
431 → 0 (the ssBringProp stop).

A held garment's `+2a8` and `+274` in the pet action state are routed
(`native-pet-state-action.js`). Both garment classes are toys: `+20` is
ToySprite `4cfdb0` in Sprite_Clot_Flat `5ad948` and Sprite_Clot_More `5adcac`.
A garment dropped anywhere but on a pet falls as a toy (RunClicksDropped
`496ef0` / `4972c0` call the ToySprite body), so a pet can pick it up. A More
garment's `+2a8` is `496f80` and its `+274` is AlpoSprite::SetUsed `4a88f0`
(the modules import both by ordinal). `tests/petz/native-pet-state-action.test.mjs`
runs events 8 and 9 on a held Flat, More and earlier-game garment and checks
both bodies.

In the Haunted Mansion a press in the top band of the scene's Haunted Box does
not lift it. The original works the same way: see [The Haunted Mansion's
Haunted Box](mini-games-and-hosts.md#the-haunted-mansions-haunted-box) below.

## Trick training goal and pre-wait plan

`tests/petz/native-goal-batch-3.test.mjs` covers TrainTricks (`54fa20`):
- every status-0 phase, including plan selection, arguments, the `+4b10`
  release, reference assignment and banner records 13 and 11;
- the status-3 pair check and phase steps, including the 89/90 split of the 90%
  refresher roll and the rule that the roll is skipped when PetzInfo `+8` is 0;
- status 4.

`tests/petz/native-plan-trick-pre-wait.test.mjs` covers Plan 103
`trickPreWait`:
- the entry banner pick;
- the facing check at the 39/40 boundary;
- both action variants;
- every phase-9 exit, including trick capture into the plan's `+e4` reference;
- the phase-10 retry limit;
- the phase-16 `+894` hand-off into the goal;
- phase 44's `+89c` gate;
- the signed tail;
- Pet `+320`'s rounded distance.

`tests/petz/test_native_plan_trick_pre_wait.py` and the TrainTricks method in
`tests/petz/test_native_goal_batch_3.py` require `PETZ_GAME_DIR`. They pin the bodies,
both phase tables, the name slot, the helper bindings (`+684`, `+320`, `+894`,
`+89c`), the `490ab0` table and the constants.

`tests/petz/native-pet-tricks.test.mjs` covers the Pet trick bodies, State 38
and Plans 101/102:
- **`+894`:** the weighted row draw, the kind clamp, the sign-extended partner
  WORD, and the alternate action at the 74/75 weight boundary and the `+2b8`
  roll.
- **`+89c`:** reward capping at 100 with banner 14, the failure floor, and
  replacement of an emptied row through `+898` at weight 10.
- **`+8a0`, `+798` and `+8a4`:** the reward step, the treat test and every
  gesture boundary.
- **`+838`:** the empty candidate vector frees its storage and stack frame.
- **State 38:** entry and exit order, the eaten-treat end (3) at distance 19/20,
  and the completed-script end (4).
- **Plans 101/102:** the `+30`-clear retarget and completion, the metascript
  perform phase, Plan 101's ±16 jump and turn draw, and its phase-4 perform.
- **Save and readback:** a learned row in PetzInfo `[80, 80 + 0x960)`, the range
  the base writer and reader copy, is chosen again after a copy into a fresh
  PetzInfo.

`tests/petz/test_native_pet_tricks.py` requires `PETZ_GAME_DIR`. It pins:
- the body hashes and call order of `57a1a0`, `57a4a0`, `57a6f0`, `500980`,
  `571710`, `57a710`, `4fe5e0`, `56ef80` and `56f190`;
- the seven Pet trick slots in all three Pet tables;
- the three descriptors;
- the 75-weight, banner-14 (`+1f80`), weight-10 and action-`0x209` constants.

`tests/petz/native-plan-trick-sprite.test.mjs` covers Plans 99, 100, 104
and 105 and Pet `+82c`/`+830`:
- the descriptor table map and the `+30` = 3 entry jump;
- the phase-0 target pick from the finder or from the pet list by WORD `+3694`,
  with each `+358`/`+36c` outcome for `+30`;
- Plan 99's approach, catch, adjective-8 loop at 99/100 and finish; Plan 100's
  approach, carry or skip; Plan 105's balance;
- the shared tail: the pause-and-fail order, finish with 5 and plain failure;
- Plan 104's immediate finish, mode 1 heading split at 49/50, near and far
  walls in modes 3/4 (the far wall moves the utility sprite), facing-wall
  selection, the phases and the view-change failure;
- the `+82c` search order, the shelf Case searches and the `+35c` rejection;
- `+830`'s Area-hosted preferred target, its fallback and the null Case test.

`tests/petz/test_native_plan_trick_sprite.py` requires `PETZ_GAME_DIR`. It pins the
four bodies, names and phase tables, the virtual slots each body calls, the
Pet table entries for `+82c`, `+830`, `+768`, `+394` and `+18c`, and the call
order of the two finders, including the Host → Area cast.

The Plan104 viewport regression uses canonical Shell storage with the existing
heap-backed Goal/Plan projection. Five numeric left-edge reads now use
`field2ac.left`: entry snapshot, left-wall distance, helper destination,
automatic left-side choice and the changed-view tail. Previously the RECT
object could be retained as the snapshot and used in arithmetic/comparisons,
causing false near-left decisions and invalid viewport-change checks. Negative
and shifted-left cases verify the numeric snapshot, unchanged versus changed
view, and exact far-wall utility-sprite destination. The local canonical
baseline had seven failures; the correction passes all seventeen JavaScript
cases. All five original PE evidence tests pass, including eleven exact
instructions around the numeric reads at `56f99c`, `56fa3a`, `56fa83`, `56fb97`
and `56fce2`.
This is a port projection correction with source/component coverage; it does
not establish new autonomous wall-slide or browser acceptance.

## Shaken-cursor training sessions

`tests/petz/native-cursor-trick-gesture.test.mjs` drives the cursor
sampler with a real cursor, cursor manager and Area pet enumeration:
- session 0 from a nearby target, with banner row 10 and a queued command;
- sessions 1–4 from the cursor side, and side 0 starting nothing;
- a petted pet suppressing the gesture;
- event 4 for the held sprite when a session is open (queue not drained), and
  for the cursor when nothing is held;
- a calm cursor never reaching the gesture;
- the real AmIPetting state test.

`tests/petz/native-cursor-update.test.mjs` also checks that a shake with no Area pets
posts event 4 for the cursor and restarts the history.

`tests/petz/test_native_cursor_trick_gesture.py` requires `PETZ_GAME_DIR`. It pins the
`4baa00` and `4baa96..4bad9e` hashes, the cursor and Pet slots, AmIPetting's
four states, the helper calls, the side jump table, the five session
command/sound/banner triples, the Mouse trait write and the `45f0b0` reset.

## Trick training with real input

`tests/petz/native-pet-trick-training-original.test.mjs` trains pets in
the production shared world through the player-interaction fixture. Setup
retires the fixture's startup peer through native deletion, save writes to the
virtual filesystem and reference cleanup, leaving one pupil. During the
lesson only Shell mouse fields change; personality, goals and RNG are not
assigned. `PETZ_TRICK_UPDATES` (default 2,500) bounds the training loop.
- **The built test male dog, penalty and dropped reward.**
- **The built test male dog, reward from the hand:** after a trick, the
  treat is moved to the dog's mouth (ball 10 through trickPreWait's
  `+e8`/`+f8`). The test checks that State 38 is entered and that the row
  gains 30 with banner record 14 (phase 44).
- **The built test male cat, dropped reward:** the trick row must come from
  the cat tables.
- **The built test male dog, Healthy Treats and dropped reward:** the original
  pickup previously failed to request goal 102. The corrected predicate
  allows the lesson, reward and native save/readback without changing the
  treat's original food values. See the
  [original defect](../pets/bugs/original/healthy-treats-cannot-start-trick-training.md).

Each test:
- reads Dogginess (trait 16) = 100, waits for native event reception to be
  enabled and creates a Beef or Healthy Treat Box. The pickup point must be
  inside the viewport and outside the pet and Case; actual cursor ownership
  is required before training. The fixture waits for the box and its native
  `+228` treat opening to settle, then presses inside that opening; a drawn
  child rectangle sampled before box movement is not a reliable hit target.
- takes the treat and checks goal 102 at priority 99 with (treat, cursor);
- carries the treat in one steady line in front of the pet and holds it
  still, so that only deliberate moves change direction. The spot stays at
  least 15 pixels below the Area floor line; above it the pet waits in State 8
  (`StateWaitBelowHorizon`) and never begs;
- checks that the first trick's row is in the species' `+898` tables for its
  session;
- shakes while trickPreWait waits in phase 9 and checks that the goal
  performs the chosen row's plan and action;
- in the penalty test, shakes again at a later attempt without a reward and
  checks the penalty: weight − 20, or replacement at weight 10;
- drops the treat during a later trick (or feeds it from the hand) and checks
  weight + 30 and banner record 14;
- saves and reloads through `verifyNativeLivePetSave`, which now also compares
  PetzInfo `+8` and the trick table `[0x50, 0x9b0)`.

The run also exercises the pet event dispatch's routing of Pet `+89c`, `+8a0`
and `+898`. The fixture waits for native event readiness before it attempts a pickup: native greetPet suppresses
treat events for a while, and a fixed wait can expire first.

The pickup trace identified the treat box itself as the intercepted actor.
Physics moved the box between sampling the child rectangle and pressing; the
press then fell below the box's top-25-pixel treat opening. The fixture now
uses visible floor-compatible placement, waits for three stable updates and
samples the actual `+228` opening, with native event readiness asserted.
The Healthy lesson then passes actual pickup, Goal 102, step-4
Plan 101/action 553, row 9 weight 10 to 40, banner 14 and native save/readback.

The native file has seven cases: four lessons and three imported
save integrations. During
Plan 103 phases 8–10 the controller uses the actual mouth position to keep
ordinary held gestures outside the native feeding threshold, with room for the
shake endpoints. It moves only the real cursor. Intentional feeding runs
before that guard; native feeding, personality, goals and RNG are unchanged.

| Lesson | Observed performance and consequence |
| --- | --- |
| Beef, penalty then dropped reward | Plan 101/action 556, row 28; the unrewarded 10-weight row is emptied and replaced at 10. A later Plan 101/action 552, row 27, receives 10 to 40 and banner 14. |
| Beef, hand reward | Plan 101/action 556, row 28; intentional State 38 feeding, 10 to 40 and banner 14. |
| Cat, dropped reward | Plan 101/action 571, row 28; 10 to 40 and banner 14. |
| Healthy, dropped reward | Plan 101/action 552, row 14; 10 to 40 and banner 14. |

Every lesson requires actual Goal 102 step-4 performance and exact native
save/fresh-readback verification. Feeding by hand too early during the test's gesture ends a lesson, which is
why the controller keeps held gestures outside the feeding threshold.

`python -m tests.petz.check_browser_native_healthy_treats --runtime worker` uses
the published resource bundle, original Run/Intro flow and an isolated browser
profile. It imports the male dog, selects him through Pick A Pet, acquires Healthy
Treats through the Case, gestures with the real mouse and drops a reward.
Passive update observers require goal 102 step 4, the selected native trick
plan and action, a 30-point learning increase and banner 14. Step 1 only probes
trick selection and cannot count as performance or trigger reward release.
`tests/petz/test_browser_healthy_treat_observer.py` exercises the actual embedded
observer with probe, performance and reward snapshots; the old predicate
fails that regression. Save pets, page reload and
Case readmission preserve all 120 training rows. The source pet file's hash is
unchanged. On the worker the check recorded goal 102, then plan 102 with action 547, row 6 weight 10 to 40 and
banner 14, followed by saving and exact restoration of all 120 rows.
The controller reads one compact live snapshot and releases the real mouse
immediately during a performed trick; full traces are retained for diagnosis.
At each existing six-move checkpoint, a shake burst also stops if Goal 102,
Plan 103, phase 9 or the pending-session condition no longer holds. The
captured main-thread 199/203/307 transition is a regression for stopping after
interruption; it does not justify changing simulation state or random draws.

The main-thread run with the readiness-stop guard also passes. Goal 102 is
admitted at tick 523; actual step-4 Plan 102/action 533, row 5, occurs at tick
1703. The real dropped reward produces weight 10 to 40 and banner 14 at tick
1705. Save pets, reload and readmission restore all 120 training rows,
and the source pet hash is unchanged. Each was one bounded
run, without selecting RNG outcomes or retrying a
failed run unchanged; the worker run predates the readiness guard.

The controller stops shaking when the pet leaves
training; a regression covers that. Positive
PetzInfo `+8` can also take the original probability branch to step 5, Plan
53/action 511. A previously selected row is not evidence of performance. No production runtime or probability
change was made.

`tests/petz/test_native_trick_training_entry.py` requires `PETZ_GAME_DIR`. It pins:
- the exported names of EventTreat, the TrainTricks constructor, LearnTrick,
  GetCurrentLearningRate and InitNewPetSprite;
- TrainTricks' constructor ID `0x4e88` and its registry index 102 among the
  107 goal constructors called by `50c390`;
- EventTreat's `GetTraitValue2(self, 16)` = 100 test, the Dogginess name, the
  event case map and `GoalToken(0x66, 0x63)`;
- the Alpo pickup (Event 2) and release (Event 3 below 30.0, otherwise 5)
  events;
- the HandleEvents reward branch `500050..5000c1`;
- the `rand2(1, 3)` refresher count.

## Petting observation

`tests/petz/native-pet-petting-original.test.mjs` admits the built test male cat
through the writable Case command and lets it finish its Door entrance. After
that, only the Shell's mouse fields change: cursor position, previous position
and the left-button byte. Platform time advances 100 ms per update. Production
world updates do the rest; the test calls no petting function. It installs
production's automatic-stack providers and the Oberon banner global, which
the minimal startup fixture lacks. This setup is shared in
`tests/petz/native-player-interaction-fixture.js`.

- **Strokes (60 updates):** the held hand cursor moves sideways by 12 pixels
  across the middle of the cat's live projected rectangle. The test asserts:
  - StatePetting starts from `HandlePetting`;
  - the contact slots record real model balls and per-ball fur fuzz rises;
  - the cursor manager emits hand-stroke frames;
  - region 1/2 stroke cues are pushed (cat 207/206 in the run);
  - the Family Room's startup pet receives Event 0x2b before its own update;
  - PetzInfo `+30` holds the current interaction time;
  - the cat's association with the cursor (identifier 100, category 20000)
    rises (72 to 81 over three petting starts);
  - the saved relationship section changes and survives native
    synchronization, framing and a fresh reload.
- **Release:** the cat plays the no-contact cue (cat 210) and leaves
  StatePetting. In the recorded run a goal below priority 100 takes it away.
- **Location reactions:** a second test searches the native picker for a point
  over balls of regions 3, 4 and 5 and holds the button there. For each region
  it asserts mode 1, the reaction cue and StateUpsetPetting:
  - region 3: ball 16, cat 584;
  - region 4: ball 49, cat 308;
  - region 5: the tail, ball 47, cat 108.

  Each is followed by `CleanUpAfterPetting`, cleared fuzz and cursor state 0.
- **Dog strokes:** the stroke-and-release observation also runs on the built
  test male dog (Scottie). It asserts the dog stroke cues (dog 31/36/54 in the
  run), the no-contact cue 305, the other pet's Event 0x2b and a stronger
  cursor association (3 to 9 over two petting starts). No production default
  was missing for the dog.
- **Brushing:** the test presses over the Family Room's Blue Dog Brush, then
  strokes the cat with the button held. It asserts:
  - the cursor holds the brush (`66a088+c`, brush `+3c38`);
  - StatePetting starts, the cat stroke cues are pushed and fuzz rises;
  - the mode never leaves 2 and no hand-stroke cursor frames appear;
  - the brush replays `UsedA` over the pet;
  - the brush association (identifier 10022, category 20000) and the cursor
    association rise (18 to 27 and 72 to 81), while the Empty row does not;
  - releasing the button drops the brush, and the relationship changes
    survive native save and reload.
- **Decay after release:** the test strokes the cat for 8 updates, then
  releases the button with the cursor left over it. No goal is suppressed;
  when a goal takes the cat away first, the test waits until the cat is free
  and strokes again. It asserts that StatePetting reaches
  `StateMayEndPetting`, which repeats cat 210 while mode 2 decays to 1, and
  that the cat leaves through `CleanUpAfterPetting` with cursor state 0 and
  cleared fuzz. In the recorded run goals below priority 100 (Goals 3 and
  5) took the first two attempts; the third spent 163 updates in StatePetting and
  161 in `StateMayEndPetting` before cleanup.
- **Spraying:** the test chains the Family Room toy platform as the Case
  inventory test does, presses the Water Spray Bottle's Case row and checks
  that the bottle is on the cursor, that `InitToyHostStuff` linked its mist
  both ways, that the bottle's adjective 18 is 100 and that the mist offsets
  are (−53, −23). It carries the bottle with the button held to the cat's
  right, clear of the open Case, because the mist spreads about 260 pixels to
  the bottle's left. After four still updates it releases the button
  (`flag2db` for that update). It reads the cat's event queue before each of
  its updates and asserts:
  - Event 14 with the bottle and the cursor;
  - goal 92 at priority 100, and State 64;
  - weaker associations, in the saved relationship table, with the bottle, the
    cursor and the goal the cat was running when hit (keyed by that goal
    descriptor's `+28` category);
  - that the changes survive native save and reload.

  In the recorded run the hit came three updates after the release, with goal
  92, Plan 88 and State 64 in the same update. The cat was running goal 36: its
  row fell from 6 to 0, the cursor from 72 to 69, and a new bottle row (10063)
  started at −3. The run takes about 90 seconds.
- **Windows:** `PETZ_PETTING_STROKES` (default 60), `PETZ_PETTING_RELEASE`
  (default 300) and `PETZ_PETTING_DECAY_UPDATES` (default 2000). Each test
  takes about two minutes; the decay test takes about four.

`tests/petz/native-pet-spraying-original.test.mjs` observes the other three
spray bottles with the same input helpers and the spray rig in
`tests/petz/native-spray-fixture.js`. For each bottle it registers the
module's LoadInfo, places the bottle in the Family Room by name, picks it up
with a press and releases it over the open Case, which remembers it as a new
row (Case Host `+14`). Pressing that row takes a fresh bottle out; the test
carries it to the pet's right, holds still and releases. It reads every pet's
queue before that pet's update and records the biorhythms around the update
that handles event 14.

- **Flea Spray** on the built test male cat, after giving it fleas 60 through
  Pet `+730`: event 14 (bottle, cursor), fleas 0, sickness +20, one `MFLE`
  history value of 60, goal 24 at 99 and no goal 92.
- **Perfume Spray** on the built test male cat matured by launch-day aging:
  breeding drive becomes at least 50, with goal 24 at 99.
- **Love Potion** on the same cat beside the built test female cat: both
  cats' breeding drive becomes at least the bottle's adjective 17, and every
  hit draws the romance roll inside the mist update. Two sprays are made.
- Each test checks that native save, framing and reload keep the biorhythms
  and that the saved state prefix carries them. The three take about eight
  minutes in all.

`tests/petz/native-petting-states.test.mjs` checks the default peer notification:
Empty singleton and the peer's own `+790`. `tests/petz/native-petting.test.mjs`
checks that boolean percent results test AL. `tests/petz/test_native_petting.py`
pins `4d4abf..4d4ae2`, `4eace0`, `420b90` and the Cat/Dog `+2b8` slots.
It also pins the spray-hit reaction head (`501de0`: event 14 only, `+3a0`,
then the `+8ac` punishment `57aa70` and the `+79c` test), the Pet `+7b4`,
`+8a8`, `+8ac` and `+79c` slots, and the Water Spray Bottle's adjective 18 = 100
(`Sprite_Spra_W1` `+2e4`, module `100012d0`).
`tests/petz/test_native_sprite_spray.py` pins both class tables against ToySprite,
the constructor tails, the bodies of `InitToyHostStuff`, `RunClicksDropped`,
the mist update, `501de0`, `57aa70` and `5009e0`, their goal, banner and
punishment constants, and the Water Spray Bottle module's tables, sizes,
paths and five local bodies. It also pins why any release sprays: AlpoSprite::RunClicks
refreshes the last holder from the holder and then the pending releaser
(`4a70b3`), calls RunClicksDropped `+19c` when GetDropped (`420740`) answers
(`4a74aa`), SetUsed releases with its source pending (`4a895c`), and
RunClicksDropped hands the last holder to the mist as thrower (`4a3aca`,
`4a3b59`). It also pins the Flea Spray, Perfume Spray and
Love Potion modules (tables, names, paths, local bodies including the Love
Potion's mist update), the dispatch calls to Pet `+7c4` and `+7a0`, and both
reaction bodies (`502430`, `500a50`). The family resource tests count 33
modules (357 resources) with all four spray bottles.

## Newborn petting

`tests/petz/native-newborn-petting-original.test.mjs` delivers the built test cats'
generated litter in the original Nursery and strokes a newborn kitten over
balls of all four region classes. It requires StatePetting and the mother's
goal 34 at 99 toward (Empty, newborn), from `ILoveYouMom` (`581840`). Before
the fix it failed with "Native petting requires mapAndPlayPetSound."
`tests/petz/native-pet-i-love-you-mom.test.mjs` checks the original fault when no
pet in `66a85c` is the mother, and that the pet registry count is required.
`tests/petz/test_native_pet_i_love_you_mom.py` pins HandlePetting's `+988` call,
the `581840` body and the shipped breed tables' import of it.

`tests/petz/check_browser_native_newborn_petting.py` runs on the production page.
It imports the test pair (a female and a male cat, or a female and a male
dog, built through the port's adoption, `tests/petz/built_pets.py`), admits both, makes the female pregnant and finishes the pregnancy
through the Cheat Options panel, and lets the game deliver the litter in the
Nursery. It then strokes one newborn with the left button held, one move per
game tick, over balls of each region class, and requires no fault, a petting
state (0x34..0x37) and the mother's goal 0x22 at 99 toward the newborn. The
last runs passed for a newborn kitten and a newborn puppy in both runtimes.
`--runtime` (`main`, `worker` or `both`, the default) and
`--species` (`cat`, `dog` or `both`, the default) narrow the run.

```powershell
$env:PYTHONPATH='.'; python tests/petz/check_browser_native_newborn_petting.py
python tests/petz/check_browser_native_newborn_petting.py --runtime worker --species cat
```

## Carrying, calling and hand-feeding observation

`tests/petz/native-pet-hand-interactions-original.test.mjs` uses the same built-pet
setup as the petting observation, now shared in
`tests/petz/native-player-interaction-fixture.js`. Its `step` also takes
`{left, right, double}`: the right button (Shell `+2d0`), the left double-click
byte (`+2ee`) and the previous-button bytes (`+2db`, `+2d1`) shifted as the
input prelude does. The built test male cat is the subject throughout.

- **Carrying (about 80 seconds):** a right press over the scruff (a point
  whose topmost ball is model ball 2) enters State 9 with the cursor as the
  holder. The test carries the cat 300 pixels into the room and 120 up, lifts
  it until its `+34` point is more than half its height (plus 10) above the
  Area floor, then releases. It asserts that StateDropped falls (`+4b30` = `0x84`) and lands
  (`0x85`), and that the cat leaves States 9, 10 and 13 with no holder (State
  11 followed in the recorded run). It then picks the cat up again, steers his
  `+318` point within 20 pixels of the Door's centre, holds it still for 6
  updates and releases him there, and asserts State 13. The relationship table and its saved bytes are unchanged, and native
  save and reload pass.
- **Calling (about three minutes):** the test waits until the cat's current
  goal descriptor has `+17` clear, then sends down, up, double-click and up at
  a spot 250 pixels to the side and at least 20 below the Area floor there. It asserts Event 0x2f (Empty, cursor) on the cat's
  queue, goal 28, a new user-interaction time (PetzInfo `+30`), and that the
  cat comes within 60 pixels of the spot. In the recorded run goal 28 started at
  once and he arrived after 235 updates. `PETZ_CALL_UPDATES` (default 400) bounds the wait.
- **Hand-feeding (about eight and a half minutes):** the startup fixture's young
  cat is first put out through the Case's Door with real input (a right press on
  her scruff, a carry to the Door's centre, a release there: State 13). With her
  in the room a goal toward her that the partner rule allows, wrestlePet (goal
  106), took over from the eat goal while the cat stalked the dropped treat, and
  he did not come back to it. A real Beef Treat Box is
  placed with `Host::InitFillToyz` as in the treat box observation, and the
  cat is made hungry through his fullness trait. After the cat's goal listens,
  a press takes the treat out of the box, and the test holds it in front of his
  head for `PETZ_TREAT_OFFER` (default 120) updates before releasing it. It
  asserts goal 23 while the treat is held, a new user-interaction time, the
  treat in his mouth, and a fullness rise within `PETZ_TREAT_UPDATES` (default
  1,500) updates. Teardown's extra save is checked and not committed. In the
  recorded run the young cat was gone 18 updates after her release by the Door.
  Goal 23 took the held treat during the offer; the cat did not take it from
  the hand. After the release he stalked it (States 31 and 32), took it in his
  mouth and ate it 172 updates after the release (fullness 5 to 9), and no
  association changed.

**Test geometry.** When the test still read saved pets, a re-save by the original
game put the test male cat at a different place in the Family Room than an earlier
recorded run. Two fixed geometries in the test then no longer
matched its intent. The port's behaviour followed the original's rules both
times. These were test fixes, not port changes:

- **Carrying.** StateDropped falls (`0x84`) only when the pet's `+34` point is
  more than half its `+28` height above the Area floor (`+bc`).
  - The cat was now grabbed with its scruff at y 462, so "300 in and 120 up"
    left it low, and it took a landing instead.
  - The test now carries it 300 in and 120 up, then lifts it until it is
    above that height (with a 10-pixel margin) before releasing.
  - For the Door drop, the test used to stop steering as soon as Pet `+3e4`
    held (within 75 of the Door). The held swing on the release update could
    carry it back out, and it fell instead of taking State 13. The test now
    steers the `+318` point within 20 of the Door's centre and holds it still
    for 6 updates.
  - In the recorded run the cat falls (`0x84`), lands (`0x85`), and enters
    State 13 at the Door.
- **Calling.** In the cursor reaction (`501460`), a cat that passes its timid
  roll, when the cursor's point is above the Area floor, gets goal 5
  (BeOnLedge) instead of goal 28.
  - The call spot (250 to the side, 10 above the cat's rectangle bottom) was
    at y 343. The Family Room floor there is at y 368, so the cat took goal 5.
  - The test now puts the spot at least 20 below the floor there. In the
    recorded run goal 28 starts at once and the cat arrives after 235 updates.
- **Limit:** the code of that earlier run cannot read the current
  imported assets (`Invalid application UI bundle header`), so no
  old-code/new-pets run was possible. The attribution to the re-saved pets
  rests on the test's last recorded date, the pin date, and both failures
  following the original's documented rules exactly.

`tests/petz/test_native_pet_hand_interactions.py` (6 tests, requires
`PETZ_GAME_DIR`) pins StateDropped, the basket and ledge queries, the `+240`
overrides, the grab and held-pet slots, the newState tail, the cursor call
branch, the `+908`/`+17` gate and the gesture side. Focused Node tests cover
StateDropped with hooked virtuals (`native-pet-state10.test.mjs`: the Door
outcome, the fall and landing, State 11 or `+4ec` after landing, and exit),
the Shell's `+2ee`/`+514` projection (`native-shell-construction.test.mjs`),
the cursor call reaching `+2a4` and Event 0x2f (`native-cursor-update.test.mjs`),
the basket predicate (`native-scene-candidate-query.test.mjs`) and the
gesture side's two `+31c` arguments (`native-pet-tricks.test.mjs`).

`tests/petz/native-pet-bump-nearby-toys-original.test.mjs` (Snow Scene, test male
cat) covers StateDropped's cue-6 bump (Pet `+954`). The player lays the scene's
Coal Bag, Sled and Carrot Seeds along the landing row with left-button input,
then carries the cat by the scruff with the right button and releases it still;
when no toy lies beside the landing, the toys are laid again where the cat
landed. A press goes to the sprite in front: the room's clicks run from the end
of its sprite list (`Host::RunClicks` `4c0b50`), and the first clickable sprite
whose rectangle holds the point claims it (`AlpoSprite::RunClicks` `4a7070`).
So the test presses each toy where it is in front, and where one toy lies over
another it lays the one in front first. Two steps are
synthetic: trait 5 is set to 0, and the Shell screen rectangle is 1024×768
(see [Toy interactions](../world/toy-interactions.md)). The test records which cue-6 update reached `+954` and
whether a resting toy started moving.
`tests/petz/check_browser_native_bump_nearby_toys.py` makes the same drop on the
production page with real input (the default worker runtime; `--runtime main`
pins the main thread), with trait 5 set to 0 as the only synthetic step. See
[Bumping nearby toys](../pets/carrying-calling-feeding.md#carrying-calling-and-hand-feeding-1).

## Player interaction branches

These original-resource tests run the drop, spray and Love Potion branches
that the observations above do not reach. All skip without `PETZ_GAME_DIR`.
Only Shell mouse fields change unless a line says otherwise.

`tests/petz/native-pet-interaction-branches-original.test.mjs` uses the
player-interaction fixture and the spray rig, now shared as
`tests/petz/native-spray-fixture.js` (a rig run can take a fresh bottle from the
Case row when a pet holds the old one, and can release early).

- **Ledge drop:** the built test male cat is carried by the scruff until
  balls 6 and 8 hang over the Family Room's upper ledge (cursor at 500, 20)
  and released. StateDropped enters State 49, the cat joins the ledge's
  occupant list, and after 10 updates goal 5 at 100 and State 48 follow. He
  left State 48 for goal 51 33 updates later.
- **Spray on the ledge:** as above, then a Water Spray Bottle from the Case is
  carried to him in State 48 and released. Event 14 adds no goal 92 (`+79c`
  keeps it and stamps `+3ecc`), the cursor association still weakens, and in
  the same update State 48 answers the kept event (`+4b88` set, the kept row
  cleared). The cat leapt up, landed back on the ledge and later came down to
  the floor.
- **Wall cling:** the cat is lined up so that his `+318` x plus three times a
  60-pixel move reaches the left view edge, then released during that move at
  height 300. StateDropped scripts him onto the edge, then he falls and lands
  (`0x84`, `0x85`) and leaves State 10.
- **Basket drop:** a Wicker Basket is placed by name (its module LoadInfo is
  registered first) and the cat is released with his `+318` point in its
  rectangle raised by 50. StateDropped enters State 17 with the basket at
  `+4b10`; 10 updates later goal 45 at 100 and State 40 follow.
- **Fearful spray:** the built test male dog (trait 1 = 100: a 10% calm
  chance) is sprayed until a spray rolls fearful: emotion 6 at 95
  then 6 at 99, no emotion 4, and `EmotionFear` adds goal 81 at 98 within 200
  updates.
- **Goal 61 spray:** the startup fixture's young cat is put out through the
  Case's Door with real input, and the dog is sprayed. Goal 61 (Naughty) comes
  only from his own automatic goal request (Pet `+2d8`, `51f860`, request modes
  2 and 3). In the runs he took it soon after a spray had sent him running
  away (goal 81), and not while busy with a bottle: one carried beside him for
  2,000 updates kept him fetching it (goal 69), and one lying in the room kept
  him fetching and chewing it. So each of at most eight rounds is a wait with
  an empty hand away from him, up to 1,000 updates, for goal 61, followed by a
  spray: the hit of a round in which goal 61 runs is the one tested, and the
  other rounds' sprays are the sprays he takes goal 61 after. Each spray
  carries the bottle beside him for 20 updates and holds it still for 4 before
  the release, because a bottle let go in motion is thrown and its mist can
  miss him. A hit counts by the goal HandleDisciplined (`57aa70`) punishes,
  which the rig reads as that routine does just before the dog's update: the
  current goal, or the goal it displaced (GoalManager `+24`) when the current
  one targets the bottle and began at most five seconds earlier (`+164`). A dog
  that has just turned to chew the released bottle (goal 15) is so punished
  for goal 61. The hit punishing goal 61 gives emotion 10 at 100 only, the
  punishment log takes the time, and `EmotionShame` adds goal 24 at 98.
- **Love Potion romance:** as the Love Potion test above, sprayed up to 30
  times until a hit passes both romance rolls and Pet `+59c` runs. The rig
  records the mist's draws, `+764`'s social-pair frame and `+59c`'s frame.
  Earlier hits learned the first listed pet; `+59c` stopped at a gate.
`tests/petz/native-pet-emotion-jealous-original.test.mjs` adds EventPet's
emotion-8 token (the original constructor and AddEmotion) to the Family Room's
other cat, aimed at the built test male cat, and then runs only ordinary world
updates. EmotionJealous runs at the next emotion update and adds goal 24 at 98
toward the male cat. Natural petting in this fixture does not reach it: the
startup cat's MapTraitToRange(2, 25, 0) roll keeps failing.
`tests/petz/test_native_pet_emotion_jealous.py` pins the router, all ten emotion
slots on Pet, Cat, Dog and the 32 breed tables, the EmotionJealous body and
every EmotionToken constructor site. On the production page, the scene soak
with the saved cat pair stroked a cat in the Family Room and the Circus; the
other pets, including the Circus host pet, became jealous (29 fresh emotions in
6,185 Circus updates), each followed by goal 24 at 98.

- **Love Potion romance, alone:** the room's third cat is carried to the
  Case's Door and goes out (State 13); the test male cat is then sprayed until
  a romance passes both rolls. A hook records every `+59c` child result around
  the default bodies. One call passes every gate and sets energy and fullness
  of both cats to 80.

`tests/petz/native-pet-dropped-family-original.test.mjs` restores the selected
pregnancy as the family session test does and delivers it into the Nursery.
A newborn is carried by the scruff to the Nursery Door and released:
StateDropped enters State 10, not State 13, and copies banner row 18. The
newborn is age 0, so `+480` (`GetIsInfant`, age 6–11) is false and no goal 68
is added; a hook around State 10's manager calls records the goals it adds.

Run times: about 25 seconds per Family Room test, up to two minutes for the
spray tests and the romance, and two minutes for the family test (plus the
three saved-pet tests its fixture module registers).

`tests/petz/native-pet-dropped-mother-original.test.mjs` (three tests; the first
two take about 5–8 minutes each): Go To from the Nursery puts the family away
(the mother's file is written); and, with no Nursery registered, the family is
born in the Family Room and the mother is carried by the scruff, away from her
newborn, to the Door, and away again while carrying it.

The third test has no Nursery: the birth happens in the Family Room. Once the
mother has come in (`+3e0c` clear), Go To takes the family to the Back Yard
(`tests/petz/native-scene-travel-fixture.js`). Area MovePetz admits her through
`+91c`, and the test requires all of these:

- `+4928` counts down from 20 to 0;
- RunUpdate's frame at `+1c` holds GoalToken (10, 99, 1, −1, −1);
- goal 10 at 99 targets (Empty, newborn);
- CarryBaby has attached the newborn (`+3ef4`).

It then follows 150 updates of Plan 10. Run time is about 2 minutes. Before the
fix the game stopped on update 20 in CarryBaby's `+38c`.
`tests/petz/native-pet-update-carry-goal.test.mjs` runs the same countdown on a
heap world with a real GoalManager. `tests/petz/test_native_pet_update_carry_goal.py`
pins `4d3034..4d315b`, its callees, CarryBaby's three attachment slots and
Sprite_Dirt's `+2f0`. Verification limits: the observations use the port; the
running original was not compared.

`tests/petz/check_browser_native_host_door.py [--runtime main] [--wait SECONDS]`
takes the test male cat to Arabia, waits for a naturally made host, carries it
by its scruff to the Case's Door and requires `+4b8a` and goal 34 at 99 toward
an off-edge utility point. It reports whether the host leaves within 600
ticks.
`tests/petz/test_native_pet_interaction_branches.py` pins States 49 and 17,
`EmotionFear`, `EmotionShame`, the Wicker Basket and Nest Bed `+240`/`+1e4`
imports and the three `+8ac` call sites. A focused test in
`tests/petz/native-wicker-basket.test.mjs` checks that both module-built baskets
answer the `+240` basket query.

## Carrying on the production page

`tests/petz/check_browser_native_carrying.py` imports a male cat built for the run
into an isolated browser profile, admits it through the Case and uses real
right-button input. Native reads locate visible scruff pixels and observe the
outcome; the test does not assign pet state, goals or mouse fields.

```powershell
$env:PYTHONPATH = '.'
python tests/petz/check_browser_native_carrying.py
python tests/petz/check_browser_native_carrying.py --runtime main
```

Both runs pass. The worker run spans ticks 519–767 and the main-thread run
610–920. Each verifies a cursor-held State 9, more than 100 pixels of actual
pet displacement, unheld State 10 on release, resumed activity, then a second
carry and release beside the native Door followed by unheld State 13. The
source PET hash remains unchanged. 

The final runs take an ordinary landing (action 0, then activity 441); the runner
does not require fall/landing actions 132/133. It does not assert offline
networking, save/reload, pixel parity or complete Door departure. Those are
separate acceptance scenarios. The reached missing pillow callback is covered
by the source and component checks above.

## Calling on the production page

`tests/petz/check_browser_native_calling.py` uses the same public import/Case startup
as the carrying check, then issues real mouse double-clicks at a visible floor
point. It waits for the native listening gate, observes Event 47 with the Empty
and cursor targets, Goal 28 in the live goal manager, a changed interaction time,
and approach from more than 200 pixels to within 60 pixels. No state, goal,
biological field or RNG value is assigned.

```powershell
$env:PYTHONPATH = '.'
python tests/petz/check_browser_native_calling.py
python tests/petz/check_browser_native_calling.py --runtime main
```

Both runtimes pass. The worker reaches the cursor on its first call after 25
pet updates (closest 20.25 pixels). The main-thread first call selects the call
goal but is interrupted and does not arrive within its observation window;
a second real call reaches 56.82 pixels after 33 pet updates. The runner records
both attempts. Original PET bytes remain unchanged.
This is bounded real-input coverage, not guaranteed response to every call,
offline-network acceptance or saved-interaction persistence.

## Spraying on the production page

`tests/petz/check_browser_native_spraying.py` imports a male cat built for the run
into fresh browser storage, admits it through the native Case and uses real mouse
input to take and release the Water Spray Bottle beside the moving pet. Native
reads observe outcomes; the test does not assign biology, goals, RNG or input
fields.

```powershell
$env:PYTHONPATH = '.'
python -m tests.petz.check_browser_native_spraying
python -m tests.petz.check_browser_native_spraying --runtime main
```

Both first-attempt runs pass: worker ticks 278–400 and main-thread ticks
644–788. Each observes the held bottle's adjective 18 value of 100, the linked
mist and native offsets `[-53, -23]`, then Event 14 with bottle/cursor targets,
Goal 92 at priority at least 100, Plan 88 and State 64. The original PET hash
is unchanged and neither run reports a browser error.
The checks stop at the reaction; they do not establish saved association
changes, save/reload or offline operation.

## Saved effects of interactions on the production page

`tests/petz/check_browser_native_interaction_persistence.py` (fixture
`tests/petz/browser-interaction-persistence-fixture.js`) imports the saved test male
cat into fresh storage and admits him through the Case. With real page input it
gives him a treat from a Beef Treat Box, carries him, calls him, pets him,
brushes him with the Family Room brush and sprays him with the Water Spray
Bottle. Before and after each of his updates it reads his saved fields
(relationship table `+5bb7c`, history `+5bb78`, PetzInfo `+30`/`+44`/`+40`,
biorhythms) with the queued events and the game clock. It asserts:

- the offer, calling, petting, brushing and the spray record play
  (`+30`/`+44`); a PLAY sample is added only when the last one is more than
  60 s older;
- carrying changes nothing saved except through a cursor-wiggle Event 4;
- petting strengthens the cursor row (+3 per start), brushing the brush row
  (10022), and spraying weakens the cursor and bottle (10063) rows and adds a
  DISC sample;
- every recorded change continues from the previous value;
- after a Debug pause and Save pets, the durable file read through fresh native
  owners equals the live pet;
- after a page reload without reimport, the state loaded before his first
  update holds every recorded change, and a later save by the directory
  watcher (`41c510` → `4da0f0`) holds that state or a later recorded one.

The session carries, calls, pets, brushes and sprays him, then feeds him last,
so that Save pets follows the meal. One native field is set: fullness is lowered
to 5 once the treat is in the hand. The cat must eat within 2,400 updates. A
meal is the update in which PetJustAteSomething (`4fe890`) raises fullness and
stamps PetzInfo `+38` with `time()`. `+38` must reach the reloaded pet. The
fullness chain must reach the durable file above its pre-meal value. Loading
moves biorhythms with the clock, so the reloaded fullness is not compared (it
read one lower in every run). In the runs with the saved test cat's file (before the check
built its pet), its PLAY sample sat in the future after the load shift (`4d8150`), so no new PLAY sample was added.

Earlier versions fed him first and took a TREA sample as the sign of eating.
In those runs he did eat, but no TREA sample was recorded and fullness had
fallen back by the save. TREA comes only from PlanEatCapturedSprite (`558c10`)
phase 4, when the captured treat is on ball `+e8(3)` (`+3310`) as the plan
starts. After a pounce the treat is on another ball (66 here). Phase 0 then
picks it up with the ingest flag (`+4b88`), and StatePickUpSprite (`4fcc20`)
eats it through IngestSprite (`4fe750`), which records no history. The
original's callers of `4ee5a0` confirm this. In every passing run he ate in
State 24, 44 to 942 updates after the release, and fullness rose by 5. One
earlier run recorded TREA when a normal pickup left the treat on the mouth
ball; he ate it 84 updates later, again through State 24.

The DISC sample of the spray is expected only when the last one is more than
60 s old: the cat can spray himself first with a bottle he took (Event 14 from
himself). Both runtimes passed twice. The set-up is not steady: treat-box drops near the cat, Case
scrolling and presses on the spray bottle sometimes need retries.

## Runaway command on the production page

```powershell
$env:PYTHONPATH = '.'
python -m tests.petz.check_browser_native_runaway --runtime worker
python -m tests.petz.check_browser_native_runaway --runtime main
```

Both passed with the rebuilt 32-breed, 35-packet startup bundle (450,729,127 bytes), with the saved test male
cat's file, before the check built its pet; the numbers that follow are from those runs.
The harness first requires original dialog resource 180 in the actual loaded
Application module. It uses a separate 59,148-byte initial save produced by the
native reader/writer, changing only saved trait 7 from 10 to 100 while retaining
the original runaway threshold 82. Fresh native readback validates that input;
the source file of the test male cat is checked unchanged. This establishes handling of an
already-runaway saved pet, not natural runaway development through live play.

Real mouse input opens the Case pet popup and selects command 3004. The original
Runaway Petz dialog appears with the cat's name and B+W Shorthair interpolated into its
four name fields. While it is open, the adopted roster and durable head remain
unchanged. Clicking the original **I understand** button resumes the native
command, moves the file to `C:\Petz\RunAway Petz\` under its own name and removes its
roster references. All 59,148 bytes, the SHA-256 content ID and both timestamps
remain unchanged. No live pet state, virtual dispatch or RNG is overridden.

The worker run advances from tick 22 to 37 and the main run from 20 to 33.
A real page reload then completes twenty native updates, retains the archived
head and leaves the adopted registry empty. At the completed command boundary,
automatic frames and queued messages are zero, with no message faults or failed
watcher threads. The normal game timer and watcher threads remain running;
this is not an Application teardown check. 

## Voice commands

- **Byte pins:** `tests/petz/test_native_voice_evidence.py` pins the Petz 4 pipeline
  and every Petz 5 target. It skips without either install.
- **Vocabulary:** `tests/petz/native-voice-vocabulary.test.mjs` parses synthetic
  files and the original resources (counts and hashes only): 130 words in 23
  concepts.
- **Recognition:** `tests/petz/native-voice-recognition.test.mjs` covers delivery
  gates, token pruning, the fixed noise flag, focus, tricks, feedback,
  come-here and toy classes, with hooked virtuals.
- **Built pets:** `tests/petz/native-voice-recognition-original.test.mjs` runs the
  built male and female cat through the real world update. A name gives focus
  and a reaction; "sit" then reaches only the focused cat (goal 75, action 27);
  "no" clears the queue and adds goal 76; "come" targets the cursor; the shell
  search runs. "Come" is said with the pointer on the floor beside the cat:
  either of its plans (followSprite 29 or affectionToCursor 2, a draw) then
  reaches the cursor, which at the Shell's starting position is above the floor
  and out of her reach. Each command waits, at most 400 updates, until the cat's
  running goal can be interrupted (`+139`). In the recorded run both cats could
  be interrupted after 26 updates and, after the name, again 105 updates later;
  after "sit" the focused cat's running goal was 75 with Plan 71. With the
  option off, and installed but idle, 60 updates give identical random draws
  (581) and identical pet bytes.
- **Engines and matcher:** `tests/petz/browser-voice-matcher.test.mjs` (sound
  rules, sound-alikes, aliases), `tests/petz/browser-voice-engine.test.mjs`
  (Moonshine) and `tests/petz/browser-voice-vosk.test.mjs` (Vosk grammar,
  names spelled with model words, and the fixtures through the real
  engine). Both engine tests send the 18 fixtures (16 speech clips,
  silence and noise) through the worklet, the engine and the matcher, and
  need `python -m tools.petz.fetch_voice_engine`. Vosk matches all 16 speech
  clips; Moonshine Base matches 15 and the test accepts "Sit." spoken
  alone only as a general sound. Silence and noise produce no word.
  `tests/petz/browser-voice-matcher.test.mjs` also covers the dictionary table
  format, dictionary, compound and rule sounds, sound-alikes without
  aliases, and names never scoring below the rules; with the table
  installed it checks "seat", "set" and "sat" against the real dictionary.
  `tests/petz/browser-voice-vosk.test.mjs` checks name spellings by dictionary
  sounds. Both engine tests use the installed table as the worker does.
  `tests/petz/test_server_voice.py` covers the table build, its pinned fetch
  and that it is served only with its licence.
- **Accuracy study (one-off measurements, not tracked tests):** generated
  recordings only, not a human voice: 166 utterances (130 vocabulary
  words, names with commands, 20 chatter sentences) in 3 Windows SAPI
  voices at two rates and 6 Kokoro voices, plus 20 held-out chatter
  sentences in the SAPI voices. Command recall / precision (chatter taken
  as a command counts against precision, unless the words were literally
  game words):

  | engine | SAPI | Kokoro | chatter FPs (SAPI / Kokoro / held-out, of 120) |
  |---|---|---|---|
  | Moonshine Base, previous matcher | 85.0% / 92.0% | 74.2% / 90.3% | 18 / 19 / 18 |
  | Moonshine Base, new matcher | 86.8% / 95.2% | 75.7% / 93.5% | 0 / 0 / 30 |
  | Vosk, grammar | 96.1% / 95.9% | 93.7% / 94.3% | 12 / 18 / 23 |

  Moonshine tiny-streaming reached 87.8% on SAPI, 88.6% with its keyterm
  biasing; sherpa-onnx keyword spotting 56.8%; Whisper tiny.en 90.4% on one
  voice at about 2 s per segment.
- **Dictionary matcher:** the same
  transcripts scored by the previous matcher and the dictionary matcher
  (commands correct of 876; chatter taken as commands of 120):

  | engine, voices | previous, no aliases | previous, default aliases | dictionary, no aliases | dictionary, default aliases |
  |---|---|---|---|---|
  | Vosk, SAPI | 842 | 842 | 842 | 842 |
  | Vosk, Kokoro | 821 | 821 | 822 | 822 |
  | Moonshine Base, SAPI | 755 | 760 | 759 | 764 |
  | Moonshine Base, Kokoro | 660 | 663 | 664 | 667 |

  Chatter taken as commands is unchanged in every column (Vosk
  12 / 18 / 23 held-out, Moonshine 0 / 0 / 30).
- **Name test:** generated voices only. 37
  names (the 7 test-roster names and 30 made-up names, 10 in the dictionary
  and 20 not), each said alone and with a command, in 3 SAPI voices at two
  rates and 3 Kokoro voices (666 clips), all 37 names in the vocabulary at
  once; chatter: the 300 chatter clips of the same voices. Names and
  commands fully correct, previous → dictionary matcher:

  | engine | all | roster alone | made-up, in dictionary | made-up, not in dictionary | name + command | chatter as commands (naming a pet) |
  |---|---|---|---|---|---|---|
  | Vosk | 546 → 554 of 666 | 63 → 62 of 63 | 90 → 90 of 90 | 121 → 125 of 180 | 272 → 277 of 333 | 45 → 44 of 300 (8 → 9) |
  | Moonshine Base | 503 → 527 of 666 | 55 → 58 of 63 | 86 → 88 of 90 | 113 → 124 of 180 | 249 → 257 of 333 | 33 → 33 of 300 (9 → 9) |

  The one roster clip Vosk lost decodes as unknown speech with the new
  grammar (another name's spelling changed), not a matcher change. Taking
  the better of the dictionary and rules score for names is what lifts
  Moonshine (507 without it).
- **Practice:** `tests/petz/browser-voice-matcher.test.mjs`
  accepts "Dead.", "dad" and "dab" for the target "dad" and rejects other
  words and chatter (also against the installed dictionary), and checks
  that "dead" stays the command "dead".
  `tests/petz/browser-voice-feedback.test.mjs` checks that the page sends the
  target to the worker, that another command heard does not count, that
  the worker's target check moves to a new word, and that stopping
  Practice clears the target. On the corpus word clips (target = the
  clip's word): Vosk 1,453 → 1,512 of 1,560 accepted, Moonshine Base
  1,232 → 1,417. A different target word is accepted for 82 → 4,774 of
  201,240 clip and word pairs with Vosk (158 → 4,682 with Moonshine);
  about a third of those are phrases holding the target ("get" in "get
  the ball"). Practice is lenient by design. Command recall and precision
  are identical before and after (Vosk 1,664 of 1,752, Moonshine 1,423;
  chatter unchanged).
- **Browser checks:** `python -m tests.petz.check_browser_voice_commands`
  passes in both runtimes with both engines and now also checks that the
  dictionary table is not requested while voice commands are off and is
  fetched once they are enabled (when installed). Vosk answered in
  0.24-0.30 s, Moonshine in 0.15-0.68 s. The 60-update virtual-time gate
  is unchanged (60,574 / 1424101048 / 4100639181).
- **Port extension and general sound:** `tests/petz/native-voice-recognition.test.mjs`
  covers the native drop of a command after a name, the extension's hold and
  its 300-update timeout, and unmatched speech as a general sound. With the
  extension on, the built-pet test delivers the held "sit" to the focused
  female cat 108 updates later and not to the male cat.
- **Server and page:** `tests/petz/test_server_voice.py`, and
  `python -m tests.petz.check_browser_voice_commands --runtime worker|main
  --engine vosk|moonshine` (Edge
  with a fake microphone). Both runtimes pass up to the game's voice hook;
  `--fixture chatter.wav --expect general` checks that a general sound reaches
  the game. The
  cat admitted from the Case stayed behind the pet door, so goals are checked
  only in the built-pet Node test.
- **The engine kept by the browser:**
  `tests/petz/browser-voice-engine-store.test.mjs` (14 tests, a stand-in Cache
  Storage, server and recognizer worker; no assets): an empty store downloads
  each listed file once and keeps it marked with its SHA-256; a second session
  downloads nothing; other bytes, a shorter, a longer or an empty file is
  refused and not kept, and the next try fetches only what is missing; a 404
  and a broken connection; no storage and full storage; Delete and what it
  freed; the dictionary alone leaves the Vosk files; an entry is used only as
  the file it was checked as; only plain paths below `/voice/`; the backup and
  the Local Files store do not know the cache. The controller: the worker gets
  the server's list, the download is told apart from the loading, a refusal
  turns voice commands off again and they stay off, a refusal during the
  turning on, a server without the engine. `tests/petz/browser-voice-panel.test.mjs`
  (the download line and the reasons), `tests/petz/browser-game-reset.test.mjs`
  (the all scope removes the cache and the option, the other keeps both).
  `tests/petz/check_browser_voice_commands.py` with Vosk, worker and main runtime,
  headless Edge with the GPU off, the development server: off, nothing is
  fetched from `/voice/` and there is no store; Local Files lists the engine
  as Not downloaded; turned on from an empty store the 16 listed files are
  each fetched once, the panel says "Downloading the speech engine", and "sit
  down" reaches the game; a second session with voice commands left on fetches
  nothing and hears the same word; Local Files shows Downloaded, 72.3 MB, in
  the row and the usage line; from the Welcome page's Files button Delete asks
  ("Voice Commands is on: it will be turned off"), empties the store and turns
  the option off; the next session fetches nothing; turned on again the 16
  files are fetched again and Delete from the game's File menu removes them
  and stops the game's listening. With Moonshine (worker runtime) only the
  dictionary is in the store. The production server was run without Docker
  (`deploy.server` over a fresh runtime
  export, the release build and a voice folder with sidecars): every listed
  file through each coding is the listed bytes (75,837,030 plain, 43,410,409
  gzip, 38,468,752 brotli), `no-store`; in Edge voice commands turn on from an
  empty store with 16 requests and hear "sit down", and a second session
  makes none; with no folder set the answer is not installed, the file is
  404 and the panel says so while the game runs. Not run: a Docker build, a
  hosted workflow, a published image, a real proxy or CDN, a phone, a browser
  other than Edge.
- **Feedback switch:** `python -m tests.petz.check_browser_voice_feedback --runtime
  both` (Edge, fake microphone, scripted transcriber). After the "Heard: ..."
  lines and their fade, General Options' voice command feedback switch is
  switched off while a line shows: the line is removed well before its own
  2-second fade, and for 12 seconds no line appears while new words still
  reach the game. After a reload the switch is still off and no line appears;
  switched on again, lines return. Each change of the switch is kept with
  General Options' X (the window has no OK button): Cancel puts the switch back as the dialog opened with
  it, so the check, which used to close with Cancel, saw a line with
  the switch it had just turned off on again. Passed in both runtimes
  (one run of 213 s, machine load 79 %) while the check closed the window by its
  OK button; the check closing it by its X has not been run. Unit coverage:
  `browser-general-options-extension.test.mjs` and the reset case in
  `browser-game-reset.test.mjs`.

## Bugs

- [A mother changing area with her newborn stopped the game](../pets/bugs/port/mother-changing-area-with-her-newborn-stopped-the-game.md) (port): CarryBaby's attachment slots and the carry goal were not routed.
- [A cat catching the Mouse while pouncing stopped the game](../pets/bugs/port/cat-catching-the-mouse-while-pouncing-stopped-the-game.md) (port): The bounce-dock router lacked the Mouse table.
- [Drawing a caught Mouse stopped the game](../pets/bugs/port/drawing-a-caught-mouse-stopped-the-game.md) (port): The +70 drawing router lacked the Mouse table.
- [A pet carrying the Haunted Box stopped the game](../world/bugs/port/carrying-the-haunted-box-stopped-the-game.md) (port): Held-sprite drawing and tugging accepted only listed kinds.
