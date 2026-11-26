# Trick training

[Documentation](../../README.md) | [Pets](README.md)

How tricks are taught and performed: the trick bodies, the perform plans, how a training session starts and which routine inserts the training goal.

## Pet trick bodies

`web/petz/native-pet-tricks.js` implements the Pet trick virtuals. trickPreWait routes
them for known Pet tables, passing its own owner dispatch so nested calls keep
the plan's routing.

The per-pet trick table is PetzInfo `+50..+9b0` (0x960 bytes). It has 8 sprite
kinds × 5 gestures × 3 rows of 20 bytes: plan `+0`, action `+4`, alternate action
`+8`, parameter `+c` and weight `+10`. Row `r = (kind × 5 + gesture) × 3 + index`
lives at `+50 + 20r`. New pets fill every row from `+898` at weight 10
(`InitTrickMemory57a120`).

- **`+894` choose (`57a1a0..57a2e6`):** arguments are (sprite, gesture, partner,
  &plan, &action, &parameter).
  - The kind is sprite adjective 7 (`+18c(7)`), clamped to 0 outside 0..7.
  - A row is picked with `rand2(0, sum of the three weights)`. The draw is
    subtracted while it exceeds each weight in turn.
  - The action is the alternate when the alternate is not −1, the row weight is
    at least 75 and `+2b8(75)` passes. Otherwise it is the normal action.
  - The parameter is the row's `+c`, or the partner's `+3694` sign-extended
    WORD when a partner is given.
  - It records kind, gesture and row in `+3e24`/`+3e28`/`+3e2c`.
- **`+898` (`57a2f0`):** the startup trick selection in
  `native-pet-trick-selection.js`.
- **`+89c` learn (`57a4a0..57a6ef`):** changes the recorded row's weight by
  `+8a0(rewarded)`.
  - A reward adds 30, caps the weight at 100 and copies banner record 14
    (`+1f80` in the `+3650` records).
  - A failure subtracts 20, with a floor of 0.
  - A row that reaches 0 is replaced by `+898(+3e28)` at weight 10.
  - The `4098f0` trace calls are RETs and are omitted.
- **`+8a0` (`57a6f0`):** returns 30 when rewarded, otherwise 20.
- **`+798` (`500980`):** whether a held sprite is a treat. It needs adjective 11
  of at least 90, adjective 2 other than 5, and adjective 12 equal to 100. A
  null sprite fails.
- **`+8a4` (`57a710`):** the cursor's side, from `+31c(cursor)`:
  - beyond ±96 → 1;
  - below −32 → 4;
  - −32..31 → 2;
  - 32..96 → 3.
- **`+838` (`571710..5718c8`):** a nearby trick target.
  - It inflates the held sprite's `+328` rectangle by 20 and queries social
    candidates (`+384`) into a local vector.
  - It returns the first type-6 sprite outside the Case (`+330`) whose rectangle
    overlaps.
  - The vector's rows and storage are always retired.

The trick table is saved and loaded as raw bytes. `native-pet-save-writing.js`
writes and `native-petz-info-base-reading.js` reads PetzInfo `[80, 80 + 0x960)`
verbatim. The reader test already compares those bytes against an adopted save.
`tests/petz/native-pet-tricks.test.mjs` checks that a learned row survives a copy of
that range into a fresh PetzInfo and is chosen from there.

## State 38 and the perform plans

State 38 (`5be03c`, `4fe5e0..4fe741`) is dispatched by `web/petz/native-pet-state38.js`.
trickPreWait phase 40 enters it through `+684`.
- **Entry:** resets layered action 0, queues action `0x209` and requests
  action 1. **Exit:** runs `+600`.
- **Each update:** returns while `+4a0` reports activity.
- **Treat eaten:** applies while `+306c` bit 2 (`47e660`) is set. If the cursor's
  held sprite is within 20 of model ball 10, the pet mouths it (`+394` at ball 3)
  and eats it (`+4d4`). It then sets `+4910`/`+3ea0`/`+4916`, resets the input
  cursor (`45eb20`) and ends with 3.
- **Script finished:** otherwise, a completed script status ends with 4.

`web/petz/native-plan-trick-perform.js` dispatches Plans 101 `trickPerformLeftOrRight`
(`5bf0d0`, `56ef80..56f143`) and 102 `trickPerformMetascript` (`5bf0e0`,
`56f190..56f2e5`).
- **Entry with `+30` clear:** sets `+30` = 3, assigns the plan target to `+4b10`,
  notifies `+8a8(goal target, NullSprite, 1, 0)` and completes.
- **Plan 101 turn:** a heading (`+374`) within 16 of `+2c` jumps to phase 4.
  Otherwise `+50` = `normalize(rand2(-16, 16) + +2c)`, and phase 0 looks at the
  target and turns there (`+65c`).
- **Perform phase (101: 4; 102: 0):** looks at the target (`+6c0`) and runs
  `+6e0(+28, 0, target, +24, 1)`.
- **Finish phase (101: 8; 102: 4):** notifies and completes as at entry.
- **Tail:** the signed-remainder tail is gated on the saved plan ID.

## Sprite trick plans 99, 100, 104 and 105

`web/petz/native-plan-trick-sprite.js` dispatches the four sprite trick plans that
Pet `+894` can write into the goal's `+30`:

| Plan | Name | Table | Body | Phase map |
|---|---|---|---|---|
| 99 | `trickBounceOnSprite` | `5bf0b0` | `56e850..56ebcc` | `56ebec` → `56ebd0` (0, 4, 8, 11, 12, 16) |
| 100 | `trickFetchSprite` | `5bf0c0` | `56ec40..56ef0f` | `56ef28` → `56ef14` (0, 4, 8, 12) |
| 104 | `trickSlideOnWall` | `5bf100` | `56f900..56fd60` | `56fd7c` → `56fd64` (0, 2, 4, 8, 12) |
| 105 | `trickToyBalance` | `5bf110` | `56fdd0..5700cc` | direct compares (0, 4, 8) |

Plans 99, 100 and 105 share these parts:
- **Entry:** with `+30` = 3 the plan jumps straight to phase 4.
- **Phase 0 (target):** with `+2c` other than −1, the pet in the pet list
  (`66a85c`/`66a860`) whose WORD `+3694` equals `+2c`. Otherwise Pet `+82c`
  (99, 105) or `+830` (100). No target fails. The target goes into `+4b10`.
  `+30` becomes 1 when `+358` accepts the target; otherwise 3 for Plan 99, and
  3 or 2 by `+36c` for the others. The plan then finishes.
- **Finish:** `+8a8(goal target, NullSprite, 1, 0)` and manager `+54`.
- **Tail:** remainder 1 pauses (`+3a0(-1, 666)`) and fails when the target is
  accepted (`+358`), in the Case (`+330`) or held by another pet (`+32c`).
  Remainder 2 finishes with 5; remainder 3 pauses and fails.

Plan-specific phases:
- **Plan 99:** phase 4 approaches the target (`+6b8`). Phase 8 catches it with
  action `0x52` (`+6fc`), aiming at body part 20 (`+e8(0x14)`). Phase 11 repeats
  from 4 until the target's adjective 8 reaches 100, then goes to 16. Phase 12
  performs `+6e0(+28, 0, target, +24, 1)`. Phase 16 pauses and finishes.
- **Plan 100:** phase 4 approaches the second target and requests action `0x5d`.
  Phase 8 carries the target (`+678(0x4e, 0)`) when `+36c` holds, otherwise
  jumps to 12, which finishes.
- **Plan 105:** phase 4 pauses, balances the target on body part 20 (`+394`)
  and performs `+6e0`. Phase 8 pauses and finishes.
- **Plan 104:** with `+30` = 0 it sets `+30` = 3, stores the target and
  finishes. Otherwise it snapshots the Shell view (`+2ac..+2b8`) into
  `+90..+9c` and picks a wall side `+bc` (1 left, 2 right, 5 none) from mode
  `+28`, the heading (`+374`) and the pet's `+318` point:
  - Mode 1: side 5, phase 8 when the heading is within 50 of 0, else 4.
  - Modes 3 and 4: the left or right wall. Within twice the pet width
    (`+3e04`) it jumps to 8 or 4 by `heading − 64`. The original uses
    `heading − 64` for both walls. Farther away it moves the utility sprite
    (`+4aec`, Alpo `+38`) to the wall point and runs phase 0, which walks there.
  - Other modes: the wall the pet faces when it is close to it, else side 5.
  - Phase 2 jumps to 8 when facing the wall; phase 4 turns (`+65c(0)`); phase 8
    slides (`+6a4(+bc, 1)`); phase 12 finishes. Remainder 1 fails when the Shell
    view changed; it does not pause first.

Plan104 reads the canonical Shell rectangle's numeric `.left` at each of
its five left-edge sites. The original instructions read DWORD Shell+2ac;
using the RECT object in the port instead corrupted the snapshot and wall
arithmetic. Canonical storage regressions cover shifted/negative left edges,
unchanged and changed viewport tails, and the exact utility-sprite destination.
The correction preserves original read/call order and all right-side branches.
Its verification is source/component scope, not new autonomous trick acceptance.

Pet target finders, added to `web/petz/native-pet-tricks.js`:
- **`+82c` (`5713f0..571593`), bounce target:** ordered `+380` searches with
  adjective triplets (25, 0, 100)+(26, 0, 100), then (26, 0, 100), then
  (0, 0, 6). On the shelf (`+350`) it repeats the first and last searches under
  the Case. Each Case search uses a temporary Case reference (`4e0950`) that is
  retired straight away, and keeps the find only when `+35c` does not reject it.
- **`+830` (`5715a0..57170d`), fetch target:** first the preferred play target
  (`+768`) when its host (`+3b64`) casts to an Area (`59430c`, Host → Area).
  Then the searches (25, 0, 100)+(26, 0, 100), (19, 1, 1) and (0, 0, 6). Then the
  preferred target even without an Area host. Last, on the shelf, a Case search
  (0, 0, 6) that `+35c` tests even when it found nothing.

Plan 99 phase 11 reads the target's adjective through AlpoSprite `+18c`
(`4206c0`, shared by Pets and toys). Plan 105's `+394` uses the pickup
attachment and `+830`'s `+768` uses `native-pet-preferred-play-target.js`.

## Starting a training session with the cursor

Cursor `+2e0` (`4baa00`) samples the cursor's movement direction every update.
When 20 samples hold 10 or more direction changes (a shaken cursor), the branch
at `4baa96..4bad9e` runs. `native-cursor-update.js` implements it natively; the
former `continueNativeCursorMotionActivity4baa96` host hook is gone.

1. It lists the current Area's pets (`41b990` with the pet predicate `5a76e0`).
2. If any of them is being petted (Pet `+5f8`, AmIPetting `4d6540`: state
   `+3d04` in `0x34..0x37`), nothing else happens.
3. The first pet is checked. The cursor must have no session (`+3cc0` = −1) and
   the held sprite (`66a094`, the `+c` of reference `66a088`) must be a treat
   (`+798`). Then:
   - `45f0b0(1)` clears the cursor manager's repeat count `+12c`.
   - `+838` looks for a nearby type-6 sprite, stored in `+3cc4`. If one is
     found, the session is 0.
   - Otherwise the session is the cursor's side from `+8a4` (1..4). Other
     values start nothing.
   - Each session queues a cursor command (`45ef60`), plays a cursor sound
     (`48c040` with the cursor's own sound settings) and copies a banner row
     into `647d28`:

     | Session | Command | Sound | Banner row |
     |---|---|---|---|
     | 0 (target) | `0x13` | 5 | 10 |
     | 1 | `0x13` | 8 | 6 |
     | 2 | `0x11` | 9 | 7 |
     | 3 | `0x12` | 6 | 8 |
     | 4 | `0x14` | 7 | 9 |
4. Otherwise the held sprite (or the cursor when nothing is held) receives event
   4 (`4cefd0`). A held Mouse first has its second trait set to 100.
5. The history is cleared (`+3c60` = 0, cursor `+2e4`).

At the start of every sample the session ends (`+3cc0` = −1, `+3cc4` = 0) once
the cursor command queue has drained (`45f4b0`). trickPreWait phase 9 is the
only reader of `+3cc0`/`+3cc4`.

## Who inserts TrainTricks

`PetSprite::EventTreat` (Pet `+7d4`, `5035a0`) does. It builds
`GoalToken(0x66, 0x63)` at `5036b4` and adds it through GoalManager `+10`:
goal 102 at priority 99, with the treat as the first target and the cursor
that sent the event as the second.

The earlier search for an inserter looked for the descriptor ID `0x4e88`
(20104), which appears only in the constructor (`54f9e0`). Goal tokens do not
carry that ID. They carry the registry index (`Goal::GetRegistryIndex`, the
`+20` that RegisterDefaultGoals `50c390` assigns in call order), and
TrainTricks is the 103rd goal registered, index 102. The request virtual
`53ccf0` (`xor eax, eax; ret 0x24`) still keeps it out of autonomous
selection.

EventTreat runs from the pet's event dispatch for an event whose first sprite
passes `+798` (a treat). It needs `GetTraitValue2(self, 16)` = 100; trait 16 is
Dogginess in the trait-name table at `63a7b8`. The saved test male dog, the
saved test male cat and the saved test female Siamese cat all read 100, so cats
are trained the same way; the saved test male cat was trained in the port
(see [Trick training](#trick-training-1)). The events that reach it are 0, 2, 4
and 20. A
treat taken into the hand sends Event 2 (Alpo pickup base `4a76f0`), and a
second shake during an open session sends Event 4 (`4baa96`). See
[Trick training](#trick-training-1).

## Trick training

This is how a player teaches a trick, as driven with real input in
`tests/petz/native-pet-trick-training-original.test.mjs`.

1. **Offer a treat.** Taking a treat out of a treat box puts it on the cursor
   and sends Event 2 (treat, cursor). EventTreat adds TrainTricks at priority
   99, unless the pet already has an eat goal for a treat that it may take
   (`+35c` and `+330` both refuse) or sent the event itself.
2. **The pet waits.** TrainTricks phase 0 runs Plan 103 `trickPreWait`. The pet
   walks to the cursor, then begs (action `0x210`) in phase 9.
   - A treat held above the Area's floor line (Area `+bc`) cannot be reached.
     The walk (`StatePerformLocomote`, `524f70`) enters State 8,
     `StateWaitBelowHorizon` (`527af0..527c46`), when three things hold:
     - the floor below the target lies under the bottom of its `+328`
       rectangle;
     - Pet `+3d7d` is clear;
     - the target is not on the shelf (`+348`, `IsSpriteInShelf1`).

     State 8 then runs as follows:
     - each update compares the target's `+318` point
       (`GetSpriteLocation1`, target `+3dd4`) with the floor at that x, and
       walks on (`+84(0, 5)`, State 4) once the point is below it;
     - each completed cue plays action 1 and an idle look (`+56c(0)` or
       `+3b0`, 50/50);
     - after the third, a 25% roll per cue ends the plan through GoalManager
       `+5c(4)`.

     The port matches these bytes. With the Family Room floor line at 320–368
     around the dog, a treat held at y 300 kept him waiting there (actions
     303/304), and the lesson restarted each time the plan ended. Held at
     y 341, below the line, he walked up and begged.
   - A pet whose mouth (ball 10, `+e8`/`+f8`) comes within 10 of the held
     treat's `+318` point goes to phase 40. Pet `+684` enters State 38, which
     eats the treat from the hand when it is within 20 of ball 10.
3. **Give a command.** Shaking the cursor (10 direction changes in 20 samples,
   `4baa00`) opens a session. Its number is where the cursor is relative to
   the pet, from `+31c` (`57a710`):
   - 1: beyond ±96, behind the pet;
   - 2: −32..31, in front;
   - 3: 32..96 to one side;
   - 4: −96..−33 to the other side;
   - 0: the treat is held over a nearby type-6 sprite, which becomes the
     trick's partner (`+838`).
4. **The pet picks a trick.** Phase 9 captures the session; phase 16 calls
   Pet `+894`. The pet's trick table (PetzInfo `+50`) has three rows for each
   pair of treat kind (the treat's adjective 7; the Beef Treat Box treat reads
   1) and session. A row is drawn in proportion to its weight. Once a row's
   weight reaches 75, a `+2b8(75)` roll lets it use its alternate action.
5. **The pet performs it.** TrainTricks step 1 runs the row's plan with its
   action and parameter. The plan's result chooses the follow-up: swat (96),
   pick up (64), or the trick again with banner record 13.
6. **Reward or not.**
   - **Reward:** dropping the treat (Event 3 below speed 30, Event 5 when
     thrown) while TrainTricks runs for that treat. HandleEvents
     (`500050..5000c1`) checks that a row is recorded (`+3e2c` ≠ −1) and that
     the pet is within twice its width (`+3e04`). It then stops the mouth
     script and calls LearnTrick (`+89c`, `57a4a0`) with 1.
   - **Reward from the hand:** at the next attempt, bring the treat to the
     pet's mouth. State 38 eats it, the plan reaches phase 44, and phase 44
     calls LearnTrick(1) when a row is recorded. In the observation this
     happened inside the dog's own update, before the eaten treat's Event 10
     was queued, so HandleEvents played no part.
   - **No reward:** if the player shakes again at a later attempt of the same
     goal (plan `+28` > 0), phase 9 calls LearnTrick with 0 before taking the
     new session. After three unanswered begs, phase 10 does the same and
     chooses a trick for session 0 by itself.

**How learning accumulates and decays.** LearnTrick changes only the recorded
row's weight. `GetCurrentLearningRate` (`57a6f0`) is 30 for a reward and 20
otherwise:
- A reward adds 30, caps the weight at 100 and copies banner record 14.
- No reward subtracts 20, with a floor of 0.
- A row that reaches 0 is forgotten: `+898` writes a new random trick for
  that session into it at weight 10.

A new pet starts every row at weight 10 (`InitTrickMemory57a120`), so a single
unrewarded repeat forgets a fresh trick. There is no time-based decay. Nothing
else writes the table: petting (`+8a8`) and spraying (`+8ac`) change the goal
and sprite associations through `LearnByReinforcement`, not trick rows.

**Refreshers.** InitNewPetSprite (`57e7d0`) sets PetzInfo `+8` to
`rand2(1, 3)`. While it is positive, a performed trick is followed, nine times
in ten, by Metascript action `0x1ff` with banner record 11 (step 5). That
step spends one refresher and clears the recorded row (`+3e2c` = −1), so the
trick cannot be rewarded. PetzInfo `+8` is saved with the pet. The saved test
male dog had 2.

**Which tricks.** `+898` (`57a2f0`) chooses from 15 tables at `652000..6523e8`:
five for dogs, five for dogs that pass an "advanced" roll, and five for cats.
The advanced roll needs Shell `+274`, a pet past the young-age test (`4db2c0`)
and a chance from Acrobaticness mapped to 25..75. The plans are:
- 99, bounce on a sprite;
- 100, fetch a sprite;
- 101, perform an action turned left or right (the parameter is the turn);
- 102, run a metascript action;
- 104, slide on a wall;
- 105, balance a toy.
By session:

| Session | Dogs | Advanced dogs | Cats |
|---|---|---|---|
| 0 | 99, 100 | 99, 105 | 100 |
| 1 | 102 | 102, 104 | 102 |
| 2 | 102 | 102 | 102 |
| 3 and 4 | 101 | 101, 104 | 101 |

The species test is Pet `+3ac8` = 1. The observed dog's session-4 rows came
from the dog tables.

**Persistence.** The table and PetzInfo `+8` are saved and read back as raw
bytes (PetzInfo `[80, 80 + 0x960)` and `+8`). The live save check
(`verifyNativeLivePetSave`) compares both after native synchronization,
framing and a fresh reload.

**Observed with the saved test male dog:**

| Step | Result |
|---|---|
| Treat taken from a Beef Treat Box | goal 102 at priority 99, targets (treat, cursor) |
| Shake in front, slightly to the side | session 4; row 27 (kind 1, session 4, row 0) = Plan 101 action 552, weight 10 |
| Shake again without a reward | LearnTrick(0): 10 − 20 → 0, row 27 replaced by Plan 101 action 558, parameter −64, weight 10 |
| Two tricks with refreshers | PetzInfo `+8` 2 → 0 |
| Shake, trick row 20 (Plan 102 action 531), treat dropped | row 20: 10 → 40, banner record 14 |
| Save and reload | trick table and `+8` identical |
| Trick, then the treat brought to his mouth | State 38 ate it from the hand; phase 44 rewarded row 27: 10 → 40 |

**Observed with the saved test male cat:** he had 3 refreshers. Two tricks
spent one each, and the cat performed his first rewardable trick from the cat
tables: session 1, row 20 = Plan 102 action 564. A dropped treat raised it from
10 to 40, and the table survived save and reload. Before any trick he once
reached State 38 with his mouth at the treat and left it without eating it
(the state ended with 4, script finished).

**Port fix made for this path:** the pet event dispatch did not route Pet
`+89c`, `+8a0` and `+898`. A treat dropped after a trick stopped with
"requires invokeUnknownNativePetEventDispatchVirtual". It uses
`native-pet-tricks.js`.

**Evidence:** `tests/petz/test_native_trick_training_entry.py` pins the exported
names, the registry index, EventTreat's Dogginess test and `GoalToken(102,
99)`, the pickup and release events, the HandleEvents reward branch and the
refresher count. `tests/petz/test_native_pet_tricks.py` pins `+894`, `+89c`, `+8a0`
and the gesture side.

**Verification limits:**
- The port was observed; the running original was not.
- Only the saved test male dog and the saved test male cat were trained.
- Session 0, the phase-10 timeout trick, the advanced roll's Shell `+274`
  meaning and the treat kinds other than the Beef Treat Box treat were not
  observed.
- Action numbers are not named here; Thor's Trick Reference
  ([references](../../research/references.md#community-mechanics-pages)) is a lead for their
  names.

All plans these goals select are dispatched. Plans 49, 70, 106 and 76 are
described below; Plans 23, 32, 35, 36, 38, 39, 44, 68, 71 and 93 are dispatched by plan batch J,
and Plans 24, 41 and 98 by their own modules below.

## Bugs

- [Healthy Treats cannot start trick training](bugs/original/healthy-treats-cannot-start-trick-training.md) (original game): No Healthy treat passes the training predicate, although the tips promise tricks for them.
