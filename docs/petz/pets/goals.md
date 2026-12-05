# Goals and goal selection

[Documentation](../../README.md) | [Pets](README.md)

How a pet chooses what to do: the goal-selection tables and filters, the veto of Behavior Options, the CatMoment state, and individual goals whose selection or execution needed separate work.

## Native goal-selection groundwork

The [developer interview shared on the RKC forum](https://petzforum.proboards.com/thread/65792/official-interview-petz-dev)
provides design context:
objects expose descriptive properties that guide target selection; apparent
edibility and actual nutrition can differ; unmet drives and frustration affect
later decisions; some preferences are assigned at birth while other behavioral
traits are inherited and mutate. This supports reconstructing needs, object
properties and decision history rather than choosing random animations.
The interview describes a state machine with history-dependent behavior, but
does not establish exact Petz 5 formulas, trait offsets or inheritance rules.
Those require evidence from the original game files.

The interview also describes artist-authored skeletons with ambient animation
adjustments, rather than an IK system, and specifically attributes Petz 4 fuzz
to horizontal shifts of rendered circle scanlines. These are research leads,
not proof that every Petz 5 rendering path is identical. Its tentative account
of toy-library loading is not a reason to execute native toy DLLs in the browser.

The playroom **still does not select its own native goals**. A separate tested
primitive, `web/petz/goal-selection.js`, reconstructs the non-overflowing
candidate weighting and choice stage, without inventing eligibility scores,
personality attitudes, world targets or a substitute native RNG.

The native request path routes candidate filters for all 107 original goal
descriptors. Their shared-heap tests cover target-ring ownership, live callback
reads, signed scoring and native exception cleanup. The original zero-result
filters retain their empty implementation.
Food preferences use learned attitudes and the actual recursive scene query;
their spatial branch checks the original rectangle inset. The implemented
[nesting and put-to-bed corrections](bugs/original/nesting-and-put-to-bed-search-an-empty-list.md)
repair the original omitted candidate searches. Shared target selectors compose
learned favorites, scene queries, native adjective predicates, case references
and ordered random choices. Area permissions borrow the original live Region
records, including their full rectangle counts and optional modifiers. Remaining
target-class dependencies, action execution and persistent outcomes prevent
complete autonomous gameplay.

The runaway filter (`runawayFromSprite`, `549200`) can alert the pet before it
scores: when `+18c(1)` is 0 it captures the pet's table, draws `0x412` or
`0x5b1` (`490a00`) and calls `+8cc(selected, 1, 0)` (`5497e9..549804`). Pet,
Cat, Dog and all 32 breed modules point `+8cc` at `57d620`, which checks
`+18c(1)` again and, when it is 0, pushes the layered action
`+b8(a0, -1, a1, a2, -1)` (`native-pet-state65.js`). The candidate filters reach
pet virtuals through the chase filter's router
(`native-goal-chase-filter.js`), which had no `+8cc` arm: the Beach travel
check with the cat stopped there in 2 of 19 worker runs. It routes `+8cc`
to `57d620`. Evidence: `tests/petz/test_native_goal_runaway_filter.py`
(`test_alert_plus_8cc_is_57d620_in_every_pet_table`) and
`tests/petz/native-goal-chase-filter.test.mjs`.

Read-only disassembly of the supplied executable establishes these selection rules:

- `GoalManager::SearchGoals`, `0x51c450..0x51c864`, iterates registered goals in
  registry order, calls each goal's filter and skips zero filter results.
  It separately obtains `Personality::GetAttitudeTowardsGoal`. At
  `0x51c6cf..0x51c6f0`, it calculates
  `trunc((attitude - 50) * 0.02 + 1)` **before** multiplying by the filter
  return value. The double constants at `0x5a9588` and `0x5a9540` are `0.02`
  and `1.0`; `0x594300` dispatches to imported MSVCRT `_ftol`.
  `GetAttitudeTowardsGoal` clamps its result to 0–100 at
  `0x52fde3..0x52fe1c`. Thus attitudes 0–49 suppress a candidate, 50–99
  retain its filter weight, and 100 doubles it. This is not smooth percentage
  weighting. The filter's separate priority output is not this weight.
- `GoalManager::NewAddGoalFromToDoList`, `0x51c931..0x51c99b`, sums candidate
  weights at record offset `0x34` (record stride `0x3c`), does not draw when the
  total is nonpositive, and calls native `rand2(0, total)`. The helper at
  `0x490bc0..0x490be8` calls imported MSVCRT `rand`, shifts its result right
  two bits and takes a remainder modulo `total + 1`.
  Selection scans the existing order, skips zero weights, and accepts the
  first nonzero weight for which the remaining draw is **less than or equal**
  to the weight. The first positive candidate therefore owns the zero
  endpoint too; neither sorting candidates nor replacing this with a
  conventional half-open weighted choice preserves native behavior.
- `GoalIdle::Filter`, `0x540a40..0x540c8f`, returns filter weight 50 and
  priority 75 for the default goal only when the pet is not newborn,
  search context is 3, and neither target refers to a real sprite.
  Null and native EmptySprite targets are both absent. `idleGoalFilter`
  accepts explicit target-presence flags and reports why a pet is ineligible.
  The default constructor at `0x5409f0` allows infants but not newborns;
  the PetSprite main-vtable slots +0x47c/+0x480 resolve to those age predicates.
  `PetzInfo::GetIsNewborn`, `0x4db1a0`, excludes ages 0 through 5 in the
  supported saved-age domain 0 through 100. Custom/mutated goal flags and
  other age domains are not modeled.
- `initialIdlePlan` reconstructs only status-0 dispatch in
  `GoalIdle::Execute`, `0x540ca0..0x540dab`, not its complete lifecycle.
  Cats consume one raw random sample: `(sample >> 2) % 100 < 50` chooses
  plan 12 (CatMoment). Dogs consume no sample here. Otherwise plan 53
  (Metascript) receives unified action 601 when CShlGlobals+0x30 is zero,
  or 389/390 when that field is nonzero and GoalToken+0x28 is zero/nonzero.
  Its next two parameters are `goalParameter === 0 ? 1 : 0` and 0.
  The shell field is initialized to 1 at `0x478b5f`; its meaning remains
  undecoded and it must not be inferred from the pet's species.
  The native `executeIdleGoal` path also implements phases 3 and 4 on the live
  GoalToken. Its repeat branch increments the counter, calls UpdateGoals, and
  writes terminal phase 5 after that callback. CatMoment plan 12 and state 51
  retain their original phase dispatch, shared random draws, live point targets,
  Fudger updates and manager notifications. Their component tests do not establish
  complete autonomous animation or visual parity.
- Goal 94 (`ssBringProp`) retains native target selection and shared references:
  its embedded plan target is assigned before its goal target. It selects
  pickup plan 64 or bring-prop plan 90 and uses live manager state on repeat.
  Plan 90 preserves original phase dispatch, offscreen destinations, signed
  random ranges and viewport reads. GoalManager `+0x68` changes the plan phase
  through normal UpdatePlan processing, retaining elapsed counters within the
  same phase group. Remaining object/action dependencies stay explicit.
- Goal insertion uses the complete priority-adjustment body at `0x5201c0`.
  It increments the first matching lower-priority goal, checks the cursor-held
  target, and adjusts competing priorities through the live manager storage.
  The writable incoming priority is separate from the caller's GoalToken.
  The held-object query retains the cursor reference and the original Pet/Prop
  type dispatch.
- State 4 ordinary locomotion action choice retains movement modes, traits,
  needs, emotions, carried-object and pregnancy gates, shared RNG consumption,
  Fudger rates and layered-action requests. Tests distinguish strict and
  inclusive energy thresholds and verify the native read order. Distinct
  avoidance, attraction and movement branches remain integration dependencies.
- These are registry indices, not constructor class IDs or exception-unwind
  counters. `RegisterDefaultPlans`, `0x511c80`, includes an unexported
  constructor call at `0x512ed4` that a named-constructor-only scan misses.
  Including that registration places Metascript at 53. `DispatchPlan`,
  `0x50c160`, indexes the registry directly; the separate
  `GetPlanByPlanName` instead searches the +0x14 field.
- `idleActionForSpecies` covers these three verified unified actions, plus
  CatMoment's cat-only actions 1, 2 and 27.
  `PetSprite::MapFromUAction`, `0x57d460`, reads the cat table at `0x6527fc`
  or dog table at `0x65335c`: unified 389/390/601 map respectively to
  CAT 816/1565/1148 and DOG 260/1542/1235. These are base-species SCP IDs;
  unsupported mappings fail rather than guessing a fallback.

The native event queue uses the original owned target references, duplicate
suppression, invalidation pass, reaction dispatch and row destruction. Tests
cover captured queue storage during callbacks, appended events and the original
classification DWORD whose upper bytes remain untouched. Target-removal events
use the recovered GoalManager cleanup. Cursor interaction records use owned
history rows, the strict sampling interval and 30-entry eviction; remaining
individual event reactions are explicit dependencies.

### Behavior Options: the goal veto

*Port addition. From the port's ported routines and a study of the original
code whose notes are not tracked. No run of the tests named below is
recorded.*

Options > Behavior Options ([Behavior Options](../interface/options-windows.md#behavior-options)) lets
the player untick a goal for a kind of pet (Dogz, Catz, Pigz, Bunnyz).

**Where.** For every goal a search can choose, one place (the five goals the
game starts itself have a second, described below):
`GoalManager::SearchGoals` `51c450`
(`web/petz/native-goal-manager-candidates.js`, `enumerate`), after the
descriptor and owner checks and before the goal's Filter (descriptor virtual
`+c`) is called. A goal the player cleared for this pet's kind is passed over
exactly as a goal whose Filter answers 0 is: no request row. Before the
Filter, because a Filter can do more than score (the runaway Filter can alert
the pet; several draw random numbers), and a goal that is off should neither
act nor draw. If nothing is left, `NewAddGoalFromToDoList` `51c910` returns
without a draw, as it does in the original when every weight is 0; the locked
goals below keep that from being the window's doing.

**Who.** Every pet whose goals `51c450` searches, by its kind and nothing
else: the player's pets and room hosts alike (a host is a pet of a dog or cat
breed, or the Pig or the Bunny). Hosts follow the
tabs. Two pets of different kinds in one room each follow their own tab.

**Identity.** The pet's kind comes from its breed class
(`nativeBehaviorSpecies`, `native-behavior-options.js`): the Pig and the Bunny
by their modules, every other breed by its file's ending, and the base classes
CatSprite `5b88c0` and DogSprite `5b92d8`. A goal is its descriptor's library
id (`+24`, `'DEF '` `0x44454620`) and class id (word `+28`); a goal with the
same class number in another library is not touched. Every goal a toy or room
registers uses the default library too (read in each registration module), so
the same test covers them.

**Determinism.** The veto is `world.nativeBehaviorVeto`: `null` while no box
is cleared. With `null` the added line is one property read for each
descriptor reached, and nothing else: no call, no write, no random draw. The
candidate rows, the one draw of `51c910` and every result are then the same as
without the line. `tests/petz/native-behavior-options.test.mjs` compares the
Filter calls, rows and random state of an enumeration with the property
absent, `null`, empty, and holding only other kinds' goals, and counts the
reads; `tests/petz/native-behavior-options-original.test.mjs` adopts a cat, a
dog, a pig and a bunny through the port's own adoption path and compares 240
recorded updates (frames, frame hash, random draws, their hash, and every live
actor's bytes) the same three ways.

**What is offered.** The 76 goals of the EXE whose Filter is not the constant
`53ccf0`, and the Pig module's four; also the goals of toys
and rooms and five of the 31 goals with the constant Filter, which the program
starts itself (a GoalToken built and passed to AddGoal `51b7c0`). An unticked
goal a search can choose only means "this kind of pet no longer starts it by
itself": the partner's half of a two-pet goal is put on the partner directly,
and so is a goal the game hands a pet (below).

**Goals of toys and rooms.** They register when their toy or room
loads, after the EXE's 107, each with the default library and a class id of
its own; a search chooses them like any other, and the veto is the same test.
The catalog names them statically, from the registration modules, so a tab
lists them whether or not the toy or room was ever loaded; a cleared one whose
descriptor is not registered changes nothing.

| Source | Goal name in the module | Class id | Filter | Tabs |
| --- | --- | ---: | --- | --- |
| Catz Plush.toy | `catPlushToy_behavior` | 20111 | the Music Box filter with the toy's type; search mode 0 | all four |
| Dogz Plush.toy | `dogPlushToy_behavior` | 20112 | the same | all four |
| Parrot Plush.toy | `parrotPlushToy_behavior` | 20117 | the same | all four |
| Music Box.toy, Enchanted Box.toy, Haunted Box.toy | `MusicBox_behavior` | 20115 | Music Box `26e0` / Enchanted Box `2610`; one registry entry (same key) | all four |
| Sled.toy | `sled_rideOnSled` | 20125 | searched | all four |
| Dogbed.toy | `dogbed_rideOnDogbed` | 20127 | searched | all four |
| Skateboard.toy | `skateboard_rideOnSkateboard` | 28673 (`0x7001`, the port's; its original 20127 is the Dogbed's) | searched | all four |
| Back Yard.env | `backyard_distantDogBarking` | 20113 | `100011f0`: mode 0 and species adjective 1 | Dogz, Pigz |
| Family Room.env | `familyRoom_watchFire` | 20114 | `1f80`: mode 0 or 3, event 17 or 18, a Fire | all four |
| Snow Scene.env | `snowscene_actCold`, `snowscene_watchSnowman`, `snowscene_runAndSlide` | 20122, 20123, 20124 | mode 0, event 13 (read for Act Cold and Watch Snowman; Run And Slide's conditions were not read line by line) | all four |
| Snowballz.toy | `snowball_hitBySnowball` | 20126 | answers 0: the toy starts it | no row (its starter was not read) |
| Bunny.cat | the Bunny module's goal | | answers 0, never chosen | no row |

"Searched" for the Sled, Dogbed and Skateboard means their Filter is a real
routine with no species test found in it; its conditions were not read line by
line. With Family Room: Watch Fire cleared while a pet is already watching,
the "fire put out" follow-up (event 18) is not chosen either; the watching
goal's own plans end by themselves.

**The port's own goals.** Groom Buddy (class id `0x7101`, Catz), Root
Together (`0x7102`, Pigz), Play Chase With Buddy (`0x7103`, Dogz) and Nap With
Buddy (`0x7104`, Bunnyz) of [Affinity Goals](affinity.md#the-goals) are
registered in that order right after the EXE's 107 (entries 107 to 110), before
any goal of a toy, a room or the Pig module, which therefore has a registry
index four higher than without them. They are in the default library, so the
veto is the same test. Their lines are in the tab's Affinity Goals group, not
in the Goals list, and the row counts below do not include them. Each row says
whether only the port has it (`port`): false for every goal of the Goals
lists, true for these four, so Behavior Options marks their lines "(Reframed)"
and no line of the game's own goals. The Catz Goals list also holds
[Cats hunt and eat mice](cats-eat-mice.md) and
[Cats eat fish from bowls](cats-eat-fish.md). These switches change the existing
eating goal's targets. They are not in the veto, and the window's Enable all
and Disable all leave them unchanged.

**Goals the game starts: the second test, in AddGoal.**
`GoalManager::AddGoal` `51b7c0` (`native-goal-insertion.js`, `insertTask`)
already refuses a goal without telling its caller: when the owner's `+310` is
set and the priority is not 100, when the priority is 0, and when all ten slots
hold higher priorities. The port's test stands right after the priority-0
return: a goal the player cleared for this kind of pet returns the same way,
before the willingness adjustment, the duplicate removal and the slot search.
`null` (nothing cleared) is one property read and the original path; the
registry is not read. Only the five goals below can be refused there
(`nativeGoalStartVetoed`): a goal a search can choose is never refused in
AddGoal, so partner halves and goals handed to a pet (In Basket and Be On Ledge
from the dropped states, Sleep after petting, and so on) still arrive.

AddGoal answers nothing, so no caller can see a refusal; what had to be read
was whether anything waits for the goal or reads that it is under way.

| Goal (registry number) | Started by | Why it is offered or not |
| --- | --- | --- |
| actNeglected (0) | the periodic goal update `51f860` (`native-pet-biorhythm-goals.js`), which then goes on to the automatic search | **offered**: add and carry on; nothing reads it |
| bringToyInShame (8) | peer event 43 (`native-pet-event-dispatch.js`) | **offered**: add and return |
| clothed (18) | event 15, a garment put on (`native-pet-discipline.js`, EventClothed `501210`) | **offered**: the garment is on before; the goal is only the reaction |
| investigateSprite (47) | the event dispatcher, for a sprite noticed, before its own search | **offered**: with none in the queue it is added again at the next event and refused again; no other effect |
| painted (67) | the paint reaction (events 14 and 20); the painted flag is set before | **offered**: add and return |
| sprayed (92) | the spray bottles, the Watering Can, the rolling ball | not offered: the Watering Can skips its punishment while the pet's goal is sprayed, so without it every hit would punish again |
| lonely (50) | cursor event 49 | not offered: another pet's lonely goal stops this pet from rolling to go home, so without it pets would leave more often |
| nudged (65) | event 38, a pet's action state nudging a peer, the rolling ball | not offered: the nudging pet's state was not read to see whether it waits for the peer to move |
| insanity (46) | an event, the emotion code, the catnip sequence | not offered: the catnip sequence uses it as a step and was not read to the end |
| trainTricks (102) | the trick event | not offered: the trick code reads that it is under way (`native-pet-event-dispatch.js`, `native-pet-state-locomotion.js`) |
| carryPet (10) | the pet update, the periodic update, the dropped state | unsafe: a carried baby is attached to its carrier |
| enterPetDoor (25), goToSprite (34), goToOpenFullscreenArea (31) | leaving, going home, boarding, a baby going to its mother | unsafe: other steps follow them |
| emotional (24) | about twenty places | unsafe: the carrier of most scripted reactions, also used as a step |
| sleepwalk (88) | the sleep goal | unsafe: a continuation of sleep |
| greetUser (36), greetNewSpecies (35), adoptionKitFaceoff (1), mountSprite (60), postMating (71) | arrival, adoption and mating scenes | not offered: their starters were not all found |
| reactToSound (75), reactToYesNo (76), bringSpriteToSprite (7) | the voice commands, the Plush toys' response | not offered: not read |
| metascript (57), pause (68), lookAroundAtToys (51), hostPassThrough (42), ssIdle (95), ssBringProp (94), exploreOceanWaves (26) | plumbing: a script carrier, the petting pause and its short form, the room hosts' walk, the screen saver, an empty routine | pointless to offer |

The starters were found by every `constructParameterizedGoal` call in
`web/petz` and the helpers around them. That is not proof that no other path
builds one of the five; a starter that was missed would still only be refused
the same silent way.

**Which kind can do what** was read in the ported Filters
(`native-goal-candidate-filters.js` and the 52 `native-goal-*-filter.js`
files): each was searched for the two species tests, IsCat `+14` / IsDog `+18`
(false for both the Pig and the Bunny) and the species adjective `+18c(1)`
(0 for cats and bunnies, 1 for dogs and pigs), and every hit was read at the
test.

| Goals | Refusal read | Tabs |
| --- | --- | --- |
| catFight | IsCat of the pet and of the other pet | Catz |
| climbWall, gravityGame, hairball, lureMouse, sharpenClawsOnSprite | adjective 0 and (IsCat or IsDog) | Catz |
| sinkDrink | IsCat | Catz |
| jumpThroughHoop | IsCat or IsDog | Dogz, Catz |
| catNap, stalkAttackSprite | adjective not 1 | Catz, Bunnyz |
| burySprite, digUpSprite, sniffSprite, defendToy, stealToy, switchSprite, tossSpriteWithPet, tugOnSprite, nipAtPet | adjective 1 (stealToy and tugOnSprite also need a dog as the other pet) | Dogz, Pigz |
| mate | IsCat or IsDog, or a pig or bunny while its switch is on | all four |
| GoalRooting, GoalNaughtyMakeAMess, GoalPigRollOnGround, GoalPigPushWithNose | the pet must be the Pig | Pigz |
| the other 57 | no species refusal in the Filter | all four |

This gives 67 goals a pet chooses on Dogz, 67 on Catz, 70 on Pigz and 59 on
Bunnyz. With the toy and room goals (12, or 11 without the Back Yard's) and the
five game-started ones a tab has 84, 83, 87 and 75 goals, each a check box
(`tests/petz/native-behavior-options.test.mjs` and
`tests/petz/browser-behavior-panel.test.mjs` assert these counts). The tab's
Goals list also has two headings, and on Catz the line of Cats hunt and eat
mice ([Rows per tab](../interface/options-windows.md#behavior-options)).
Limits: a row means "the Filter does not refuse this kind", not "this kind is
seen doing it". A difference that does not go through those two tests (a pet
virtual a breed module overrides, the partner choosers `+814`/`+818`, a
missing animation, a trait) was not traced. GoalPigRollOnGround also needs a
room region with entries, which no shipped room is known to have.

**Always on.** Eight goals cannot be cleared: idle (the fallback an automatic
search always offers), eat and sleep (the only relief of hunger and tiredness),
and newbornWriggle, nurse, suckleSprite, mothering and motheringGroom (baby
care). The stored choice is validated wherever it is read: a locked, unknown or
other-kind id is dropped, so no record can veto them.

inBasket and beOnLedge were locked until their callers were read
and can be cleared now. Each has two kinds of entry. A search chooses it when
the pet decides to go there itself: inBasket's Filter `541020` needs search
mode 0 and a basket or case as the first target (a pet noticing one);
beOnLedge's `537230` answers the automatic search (modes 2 and 3, priority 75)
and event 55 in mode 0 (priority 99 or 100). The veto reaches only these. A pet
that is already there gets the goal handed to it, past any search: StateDropped
hands a released pet to StateDroppedInBasket `4f81a0` or StateDroppedOntoLedge
`5240f0`, which add goal 45 or goal 5 at priority 100 when their script ends
(`native-pet-dropped-states.js`), and the event dispatcher's default cursor arm
(event 51) adds goal 45 at 98 for a pet whose basket it finds
(`native-pet-event-dispatch.js`). So no pet is left in a basket or on a ledge
without the goal that brings it out again, and the only test of "is the goal
45" (that same arm) is a guard against adding it twice. Not read: what event 55
stands for; the search it causes simply chooses something else or nothing.

**Storage and channel.** `petz-port.behavior-options` holds
`{version:1, off:{dogz:[class ids], catz:[], pigz:[], bunnyz:[]}}`
(`browser-behavior-options.js`); the application reads it at start and
publishes the veto, and again at each change. The page's window reaches it
through the application's `behaviorOptions` (worker commands
`behaviorSnapshot` and `behaviorApply`), which also carries the four Reframed
switches to their own services. While a rule of Affinity Goals is ticked the
record also holds `affinity` ([its storage](affinity.md#the-group-in-behavior-options)).

**The plans each goal starts.** The window does not show plans. This table
keeps what was read. A goal's list is the plans the port's own Execute body
of that goal stores in GoalToken `+44` (`native-pet-goal-dispatch.js` and the
goal modules it routes to). For 29 of the 76 searched goals the decompiled
reading of the routine gives the same list; the other 47 were read in the
port's bodies, where the decompiled scan had missed stores made in a
conditional or in a shared helper. Ten pair goals (adultAndChildTogether,
bondWithBuddy, dealWithEnemy, greetPet, groomOther, idleWithPet, lickNoses,
loveEyes, showoff, sniffPet) go through Pet `+804`, which starts plan 30
getFaceToFace (`+808`) and then plan 50 maltoscript (`+80c`);
givingGiftsTogether and nipAtPet use `+808` and then their own plan. The Pig
goals' lists come from the byte evidence in
`native-special-breed-behavior.js`. The goals of toys and rooms are not
listed: their plans are registered at run time. The port's own goals are on
[Affinity Goals](affinity.md#the-goals).

| Class id | Goal | Plans |
| ---: | --- | --- |
| 20001 | actNeglected | actNeglected |
| 20003 | adultAndChildTogether | getFaceToFace, maltoscript |
| 20004 | affectionToCursor | affectionToCursor, snagHangFromSprite, wantAttention |
| 20005 | battEyes | battEyes |
| 20006 | beOnLedge | beOnLedge |
| 20007 | bondWithBuddy | getFaceToFace, maltoscript |
| 20009 | bringToyInShame | bringToyInShame, pickUpSprite |
| 20010 | burySprite | dig, swatSprite |
| 20012 | catFight | ambushPet, metascript |
| 20013 | catNap | catNap, inBasket, metascript, pickUpSprite, swatSprite |
| 20014 | chaseFlirt | chaseFlirt |
| 20015 | chaseSprite | chaseSprite |
| 20016 | chewOnSprite | chewOnSprite, pickUpSprite, snagHangFromSprite, swatSprite |
| 20017 | circleTogether | circleTogether |
| 20018 | climbWall | climbWall |
| 20019 | clothed | metascript |
| 20020 | comfortPet | comfortPet |
| 20021 | dealWithEnemy | getFaceToFace, maltoscript |
| 20023 | defendToy | defendToy |
| 20024 | digUpSprite | dig |
| 20025 | eat | eatCapturedSprite, eatDrinkFromBowl, metascript, snagHangFromSprite, swatSprite |
| 20029 | fierceInfant | fierceInfant |
| 20030 | followSprite | followSprite |
| 20031 | giveGiftSolo | bringSpriteToSprite, pushWithNose, swatSprite |
| 20032 | givingGiftsTogether | getFaceToFace, givingGifts |
| 20034 | gravityGame | beOnLedge, swatSprite |
| 20035 | greetPet | getFaceToFace, maltoscript |
| 20039 | groom | metascript |
| 20040 | groomCapturedSprite | carryPet, groomCapturedSprite |
| 20041 | groomOther | getFaceToFace, maltoscript |
| 20042 | hairball | hairball |
| 20043 | hoardSprites | guardSprites, hoardSprites, swatSprite |
| 20045 | idle | catMoment, metascript |
| 20046 | idleWithPet | getFaceToFace, maltoscript |
| 20047 | inBasket | inBasket, swatSprite |
| 20049 | investigateSprite | investigateSprite, swatSprite |
| 20050 | jumpThroughHoop | jumpThroughHoop |
| 20051 | lickNoses | getFaceToFace, maltoscript |
| 20054 | lookAtLover | lookAtLover |
| 20055 | loveEyes | getFaceToFace, maltoscript |
| 20056 | lureMouse | lureMouse, swatSprite |
| 20057 | markTerritory | markTerritory |
| 20058 | mate | mate |
| 20060 | mothering | mothering |
| 20061 | motheringGroom | mothering |
| 20063 | naughty | naughtyMetascript, naughtyMakeAMess |
| 20064 | nesting | sleepOnSprite, sleepTogether, swatSprite |
| 20065 | newbornWriggle | metascript, newbornCrawl |
| 20066 | nipAtPet | getFaceToFace, nipAtPet |
| 20068 | nurse | nurse |
| 20069 | painted | painted |
| 20071 | playFetch | playFetch, swatSprite |
| 20072 | playWithSprite | bringSpriteToSprite, playWithCapturedSprite, swatSprite |
| 20074 | propUsed | goToSprite |
| 20075 | pushWithNose | pushWithNose |
| 20076 | putToBed | carryPet, putToBed, swatSprite |
| 20079 | rideOnSprite | rideOnSprite, swatSprite |
| 20080 | rollOnGround | rollOnGround |
| 20081 | runAround | runAround |
| 20082 | runAwayFlirt | runAwayFlirt |
| 20083 | runAwayFromSprite | hideBehindSprite, jumpToCeiling, runAwayFromSprite |
| 20084 | scarePet | scarePet |
| 20085 | sharpenClawsOnSprite | sharpenClaws |
| 20086 | showOff | getFaceToFace, maltoscript |
| 20087 | sinkDrink | beOnLedge |
| 20088 | sleep | goToSprite, metascript, sleepOnSprite |
| 20089 | sleepTogether | sleepTogether |
| 20091 | sniffPet | getFaceToFace, maltoscript |
| 20092 | sniffSprite | sniffSprite |
| 20093 | snubSprite | snubSprite |
| 20095 | spraySprite | pickUpSprite, snagHangFromSprite, spraySprite, swatSprite |
| 20098 | stalkAttackSprite | stalkAttackSprite |
| 20099 | stealToy | stealToy |
| 20100 | suckleSprite | suckleSprite |
| 20101 | sunYourself | sunYourself |
| 20102 | switchSprite | pickUpSprite, snagHangFromSprite, swatSprite, switchSprite |
| 20103 | tossSpriteWithPet | swatSprite, tossSpriteWithPet |
| 20105 | tugOnSprite | pickUpSprite, swatSprite, tugOnSprite |
| 20106 | watchClouds | watchClouds |
| 20107 | watchObject | goToSprite, metascript |
| 20108 | wrestlePet | ambushPet |
| 20110 | GoalRooting (Pig) | rooting |
| 20119 | GoalPigRollOnGround (Pig) | pigRollOnGround |
| 20120 | GoalNaughtyMakeAMess (Pig) | naughtyMakeAMess |
| 20121 | GoalPigPushWithNose (Pig) | pushWithNose |

The giveGiftSolo row may be incomplete: whether its body also starts
pickUpSprite and snagHangFromSprite was not established.

**The stored record did not change** with the toy, room and game-started
goals: they are more class ids in the same four lists, so a record written
before them reads as it was.

### CatMoment runtime state

`createCatMomentState` and `stepCatMoment` in
[`web/petz/goal-selection.js`](../../../web/petz/goal-selection.js) reconstruct the decision/timing
portion of `StateCatMoment::Execute`, not a replacement animation playlist.
Plan 12 dispatches `CatMoment0` through pet vtable slot `+0x668`, which enters
state 51. The exported state implementation is `0x50adb0..0x50b149`.

Entry consumes exactly five raw random samples: a minimum cycle count of 1..3,
a point in the supplied viewport, and two local rectangle offsets of 0..89.
Zero viewport extents still consume a sample using divisor one; zero local
extents become one pixel. The initial action is unified action 1. The observed
actor flag at `+0x3ea0` is retained explicitly, without inventing its semantics.

Each update requires explicit script-wrapper and offscreen-handler results.
A same-tick wrapper skip performs no timing, look or RNG work. A handled
offscreen branch emits native plan-step status 3. Otherwise, a zero countdown
starts a new cycle and selects a 9..48 update delay. The look branch uses the
native `<75` threshold, head yaw/pitch aim rates of 2500 and a local screen
target, or `LookAtUser`. A separate `<70` draw can set roll aim rate 2000 and
target -10..9. After five cycles, a `<40` draw changes action 1 to 2, then
toggles between 2 and 27. These map to CAT actions 210, 146 and 13.

Only script result bit 0 permits action/stop selection. Once the cycle count
exceeds the entry minimum, stopping uses `<25` before cycle five and `<90`
thereafter. Selecting stop still pushes unified action 1 and retries the
script processor; status 3 is emitted on a later completion, not immediately.
Look/countdown updates still precede that final status check. Exit emits
social-diversion cleanup, roll-target zero, roll reset and `LookForward`.
Returned state and ordered commands do not mutate the input or execute scripts.

Tests exhaust all 32768 raw samples for entry counts and stopping thresholds,
and cover exact random consumption, branch edges, skips, exit, timer boundaries,
action changes, retry ordering and failure propagation. Checksum-pinned native
tests cover the plan/state vtables, calls, arithmetic and action mappings.
Installed-script tests verify the 21/33-frame CAT 210/146 actions and explicit
rejection of unsupported effects rather than selecting a different action.

CAT 13's `startBlockCallback2(2, 1)` runs with an explicit runtime callback
resolver. Native callback 2 tests whether shell+`0x30` is zero; its second
operand is evaluated but not compared. A zero shell field executes frames
8810..8838 directly; a nonzero field takes the else branch and calls CAT 1348,
which produces the same 29 frames. Tests verify both paths and their different
script-call counts, not just their identical poses.

**Not enabled in the playroom yet.** CAT 816's idle variants still require live
`lookFoward0`, `lookAtRandomPt0`, `lookAtUser0` and `playLayeredAction3`
handling, which the bounded trace runner rejects. The look commands have
verified target/channel-state transitions and same-call glue retargeting below,
but are not yet connected to the live script scheduler. Both native idle branches must be
connected to a live script/look runtime before replacing the existing animation
loop; no failing branch is omitted or replaced with a random animation.
The native layered-action start feeds the secondary stepper with CAT 1316's
original variants, as described below. CAT 816 variant 15 also ends with
`setFudgerTarget2(59, 30)`: selector 59 groups both eyelid-closure channels.
Its [native target dispatch](../engine/look-targets.md#native-grouped-fudger-targets) is implemented
with explicit channel state, but remains outside the bounded trace runner.
These primitives still require live scheduling before this variant or the
full idle plan is playable.
The [incremental primary command executor](../engine/action-execution.md#incremental-primary-command-execution)
joins the recovered commands and runs the original CAT 210/146 frame actions
one native primary boundary at a time. Counted, chance, callback and else blocks
retain their native counters/results across these boundaries, including native
skip-time random draws. Ordinary primary action calls prepare and execute
child queues and restore their parents, including both original CAT 13 callback
paths. The complete post-primary update pipeline remains unfinished; this is
not a replacement playlist for either idle branch.
The [stored-action preparation adapter](../engine/layered-actions.md#native-stored-action-preparation)
selects variants and inserts transition, action-boundary and alignment commands
in native order. It retains those commands rather than
silently dropping their effects. The
[action-boundary executor](../engine/action-execution.md#native-action-boundary-execution) applies their
verified primary-phase state changes and retains pending alignment for the
later update phase; unsupported partner/recovery paths still fail explicitly.

The goal-request selection primitive requires externally supplied non-negative filter/weight values
and actual 0–32767 MSVCRT-style random samples. It consumes one sample only
when the total is positive and returns an explicit no-candidate result for an
empty/all-zero list. Signed-overflow cases and negative candidate weights are
not enabled: products/totals must be at most `0x7ffffffe`, leaving room for the
native inclusive divisor. The 4096-candidate limit is a browser research
budget, not a recovered game limit. Tests cover all 101 attitude values,
every one of the 32768 raw sample values, boundary ownership, zeros, order,
random-consumption count and invalid/overflowing inputs. This is groundwork
for the real goal manager, not a claim that autonomous AI is complete.

The **Native idle-goal probe** in **http://127.0.0.1:8000/scripts** exposes
the verified filter and initial dispatch using explicit research inputs.
It does not read saved personality, search competing goals, create live
targets, or start playback. A Metascript result can load its mapped
base-species action into the existing inspector, at variant 0.
CatMoment is explicitly reported as requiring an unimplemented world-target
state, not replaced with a convenient animation. The mapped cat scripts
and unified-601 scripts also contain world-look commands that the trace
runner does not support. DOG 260 and 1542 can reach those commands
through nested action calls as well. Inspection does not imply playability.
Changing the breed or probe inputs invalidates the previous result.

## Play goal and the Case-overlap detour

Goal 70 PlaySprite follows the full `546230..546680` body, with existing native target/motion/attachment children. It preserves captured versus live RNG imports, live manager reloads, wrapped retry counts, all four phase branches, real Cursor reference ownership, and the original byte-only masks producing actions 153/154. The original phase-1 completion RNG branch remains unreachable because the preceding signed comparison already retries that phase. Component tests use constructed native owners, actual reference rings, and a null-versus-live physics pointer at target `+367c`. Source checks pin the complete body, descriptor, phase table, and four-choice helper; the browser route is verified. Broader downstream-plan coverage remains separate. A public single-pet session reaches this goal in ordinary play after a Door departure and Case readmission; the results of those sessions are in [long public persistence scenarios](../engine/saving.md#long-public-persistence-scenarios).

The observational application-update wrapper delegates the exact timer-selected native update, including its synchronous override when present, and excludes updates that suspend for durable writes.

## Emotional goal and queued peer commitments

`native-goal-emotional-execution.js` implements Goal24 (`53c930..53cbd9`),
including its Plan25 arguments and optional follow-up goal. Entry transfers the
three arguments to the plan and clears their goal slots. Completion first marks
the current goal finished, then applies the original target and peer-commitment
gates before inserting a new GoalToken. Pet+7e4 (`57e440..57e4b5`) scans the
peer's ten live manager slots, retaining the original descriptor flag, priority
threshold, target query and early terminator.

The implementation uses shared native records for temporary references and the
GoalToken. Constructor, manager and destruction failures retain the original
cleanup stages. Thirteen focused tests cover argument consumption, captured
values, live manager replacement, low-byte results, reference retirement and
native versus host failures. Original-resource tests pin both complete bodies,
argument constructors, cleanup bodies, exception maps and the inherited virtual
slots of all 32 breeds. The main dispatcher and browser stack provider are
connected. These checks establish component behavior; a complete natural
cursor-event-to-emotion sequence remains a separate integration requirement.

## Basket goal selection

Goal45 InBasket (`541460..541555`) dispatches through the native goal
executor. It publishes priority98 before the target checks, selects Plan96 for
an out-of-area target or Plan40 with the original action argument, and retries
through the live GoalManager when the approach finishes. Six shared-storage
regressions cover low-byte gates, capture order, manager replacement, terminal
phases and failure prefixes; the complete original body and descriptor are
pinned. This establishes goal selection, not complete basket interaction.

State 4's Case-overlap branch (`5256cc..52576e`) uses actual owner and Case bounds, strict rectangle overlap, and a signed wrapped bottom gap greater than ten to trigger the existing detour. The temporary Case reference remains protected through the first bounds-cell load, then follows the original inline retirement; the avoidance byte is captured before the RNG import. Locomotion tests include real Case construction, edge-touch rejection, gap ten versus eleven, native failure cleanup, and capture-order mutation. The complete gate/overlap block and Case bounds slot are pinned to the original executable.

## Basket target acceptance and state integration

The original-resource basket check distinguishes two real targets in active
Family Room mode 2. Its Lair remains noninteractive (`flag3667=0`): the native
target gate rejects it, retires Goal 45 and selects Pause 68. A separate original
Case scenario accepts target ID 1002. The real GoalManager reaches Plan 40,
phase 9, priority 100 and State 41 without forcing that transition. Explicit
entry checks then exercise States 40, 41 and 42. Both scenarios finish native
actor disposal and allocation-failure/retry checks. The rejection is original
behavior, not a defect corrected by changing target flags.

Tests: `native-goal-in-basket-original.test.mjs`,
`native-plan-cursor-affection-original.test.mjs`,
`native-plan-cursor-affection.test.mjs`, `native-plan-bat-eyes.test.mjs` and their
corresponding original-executable evidence tests. Basket entry-state checks
remain distinct from a naturally completed approach, stay and exit sequence.

## Territory composition and naughty behavior selection

The main Application owns the original 48-byte, zero-initialized territory
store at `66a250`. The two 24-byte records are shared with the recovered native
lookup, marking and clear operations. The public two-pet fixture verifies the
initial backing bytes without supplying replacement storage.

Territory marking is Goal 55 with Plan 51 (plan body `55f680..55f97d`); the store's lookup, write and clear are
`4b7ce0..4b7e5f`, `4b7e60..4b7efa` and `4b5030..4b5046`. All are connected to central dispatch. Their tests keep the
48-byte store, the live evaluation order and the original replacement comparison; clear changes only the two WORD
IDs.

Goal 61 Naughty (`543e50..543eca`, descriptor `5be6a0`) selects Plan 57 or
58 with the original shared random draws. Plan 57 NaughtyMetascript
(`571230..5713ec`) preserves action selection, angle bounds, turning and
notification. Plan 58 NaughtyMakeAMess (`570c00..57115d`) preserves its 73-entry
phase map, original Case references, target-vector traversal and temporary
cleanup. These executors and Plan 58's 32-byte automatic storage provider are
connected to central dispatch. Their focused tests and complete-body/table
source evidence pass; autonomous completion of both behavior sequences remains
unverified.

## Gravity-game goal and routed registry ownership

Goal 32 `GoalGravityGame` (`53ee80..53f038`, descriptor `5be470`) implements
native target classification and selects Plans 96, 64/83 or 5. Retry/completion
uses the original phase and shared random draw. The attached-target branch
retains the actual null-sprite singleton through the persistent plan reference.
Six regressions, complete-body executable evidence and independent source review
pass. This verifies the goal executor; it does not establish every path of its
selected child plans.

Spray and toss interaction filters borrow the authoritative world registry
through the routing accessor. Actor-factory proxies do not own separate
registries. Their regressions initialize the real registry, use the actual
routing accessor through a proxy, replace a descriptor in the live vector and
verify the changed result with balanced automatic storage; filter
checks and original-source checks cover it. The case arises in ordinary two-pet play.

The Filmstrip process cache follows the same rule: actor-factory proxies and
`Object.create` adapters reach the one cache initialized at startup and cannot
initialize another.

## The lureMouse goal

Only the periodic search in context 2 can offer lureMouse (filter `5425c0`): about once in 2,680 updates for a cat
with a current goal. How that search comes about, what the filter asks and how long a cat with a Cheese in the room
waits is in [Luring a mouse](lure-mouse.md).

## Bugs

- [Approaching the Tug Toy stopped the game](bugs/port/tug-toy-mouth-distance.md)
- [Automatic nesting and put-to-bed searches use an empty candidate list](bugs/original/nesting-and-put-to-bed-search-an-empty-list.md) (original game): The nesting and put-to-bed filters pass an empty candidate list, so automatic searches fail.
- [The distant dog script is missing](bugs/original/distant-dog-script-is-missing.md) (original game): The distant-barking goal loads a script no shipped file contains.
