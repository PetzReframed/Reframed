# Checks of pets together

[Documentation](../../README.md) | [Testing](README.md)

What is verified about pets acting on each other (gifts, peer events, wrestling, cat fights, flirting, sleeping
together, circling), what the long two-pet observations found about relationships, and the two port additions
that concern several pets: more pets out and cats eating mice. The behaviour is described in
[Peers](../pets/peers.md), [More pets out](../pets/more-pets-out.md) and [Cats eat mice](../pets/cats-eat-mice.md);
mating and birth are in [Breeding and family checks](breeding-and-family.md).

Three kinds of evidence are kept apart on this page:

- **Component and source tests** (`tests/petz/native-*.test.mjs`, `tests/petz/test_native_*.py` with
  `PETZ_GAME_DIR`): one goal, plan or state against the bytes of the original, with real references and failure
  ownership.
- **Selected and owned compositions** (`tests/petz/native-*-original.test.mjs`, on the imported assets with pets
  built by the fixture). A *selected* test enters a chosen phase. An *owned* test inserts one goal through the
  real goal manager and then leaves every later choice to native execution for 200 ordinary updates per pet. Each
  ends with a compatible save, an independent readback of the relationship data and teardown. Neither establishes
  that pets choose the interaction or complete it.
- **Natural observation** in the browser: two pets left to themselves. Only this could establish a relationship
  that changes in play and survives save and reload; it has not ([below](#natural-two-pet-observation)).

## Gift delivery components

Goal 29 and Plans 6, 69 and 83 have component tests for the native branch predicates, shared random draws, the
order of callback reads, real intrusive references and failure ownership, and source tests that pin each complete
body and phase table. `tests/petz/test_native_plan_snag_hang_from_sprite.py` resolves Pet +700 through the import
and export chain of every original breed.

- `tests/petz/native-goal-give-gift-solo-original.test.mjs`: a real brush, selection of Goal 29, Plan 6 walking and
  dropping, animation event 3, save and reload; both an unsuitable mouth attachment and valid carrying.
- `tests/petz/native-plan-push-with-nose-original.test.mjs`: Goal 29 and Plan 69 dispatch and the selected
  approach, docking, action and retry phases.
- `tests/petz/native-plan-snag-original.test.mjs`: selected Plan 83 phases, real locomotion and stalking, entry and
  exit of States 33 and 34, and the original cursor geometry.

State 34 and its floor-play clean-up have tests for the native low-byte flags, the shared random stream,
temporary storage, cursor geometry and the order of manager effects. The source tests pin the 870-byte state, the
240-byte positioning body, the 36-byte diameter calculation and both clean-up bodies; the positioning virtual is
verified through all 32 breed bindings. A bounded continuation runs 40 ordinary world updates in State 34 after a
selected entry, then exits, saves, reloads and tears down; it shows continued execution, not a completed hanging
interaction.

## Peer events and combat components

The component tests for peer events, departure association, face-off, nudging, ambush and combat pin complete
bodies, phase tables, identifier helpers and the original's erroneous association merge. They verify all 32 breed
bindings for the combat entry wrappers, the wrestling helpers and the distance predicate of State 21, and
exercise subtype and chance boundaries, captured peer and geometry reads, script words, attachment events,
rejected movement, state selection, reference ownership and clean-up after a native failure.

- `tests/petz/native-pet-peer-events-original.test.mjs`: selected events 4, 43 and 1, real trait and random
  decisions, Emotion 8 and relationship readback.
- `tests/petz/native-personality-peer-forgetting-original.test.mjs`: removal of a male cat's key 1001, corrected
  values with the anonymous indices kept, and independent native readback of the save.
- `tests/petz/native-adoption-kit-faceoff-original.test.mjs`: Goal 1 and Plan 1 dispatch, phases 0, 4 and 8,
  locomotion, kept peer references and action 609.
- `tests/petz/native-plan-nudged-original.test.mjs`: Goal 65 and Plan 61 dispatch, phases 0 and 4, directional
  action 492 followed by action 496, and real peer owners.
- `tests/petz/native-plan-ambush-original.test.mjs`: the rejection in Plan 3 phase 8 and the fallback to action 41,
  then a separately selected docking entry and State 21.
- `tests/petz/native-plan-peer-combat-original.test.mjs`: selection of Goals 11 and 106, ownership of peer event
  40, real paired entry of States 73 and 74 and actions 228 and 229. A selected pair continued for 60 world
  updates after ordinary room admission; the initiator left wrestling at update 5, so this is bounded
  continuation, not sustained wrestling.
- `tests/petz/native-pet-wrestle-transitions-original.test.mjs`: selected States 75 and 78 with real peer
  references and the native subtype and animation gates.
- `tests/petz/native-goal-wrestle-owned-original.test.mjs` (owned): a manager-owned initiating Goal 106. Native
  processing reaches Plan 3 and State 21 before Goal 47 with Plan 42 interrupts the approach; the assertions are
  ordered (approach, docking, interruption, exactly 200 updates per pet).

## Cat-fight execution checks

The state, goal and plan tests of the cat fight cover retirement of real references, the order of callback
captures, scratch aliases, half-open object bounds, live-vector storage, Case and Area casts, the shapes of
attachment arguments, output widths and native allocation and unwind failures; complete source bodies and all 32
shared-helper bindings are verified (`tests/petz/native-pet-state-cat-fight-initiator.test.mjs`, `-response`,
`-end`).

- `tests/petz/native-plan-cat-fight-original.test.mjs`: responder selection of Goal 11 and Plan 11, ownership of
  the peer event, paired States 82 and 83 with matching attack and response actions, the clean-up of State 84,
  save, reload and teardown.
- `tests/petz/native-goal-cat-fight-owned-original.test.mjs` (owned): reaches Plan 3 at update 10, State 21 at 58
  and the native interruption by Goal 47 with Plan 42 at 85. It does not reach fighting.
- **Queued events.** Teardown uses the native event-row projection, so embedded sprite references retire before
  the optional allocation is released; regressions and source tests cover the original deleting destructor,
  intrusive reference ownership, the order of the optional free and failure prefixes.

## Flirting, looking, sleeping and circling

- **Flirt chain.** Goal 13 and Plans 14 and 75 with their central dispatch, the viewport-return helper and
  Goal 80 (`tests/petz/native-goal-runaway-flirt.test.mjs`, `tests/petz/native-plan-runaway-flirt.test.mjs`). The
  source tests pin complete phase tables, temporary ownership, reuse of saved arguments and captured callback
  reads; the neutral-transition tests include the original continuation without a path after no-op diagnostics.
  Plan 75 sends an unknown captured manager table to its virtual fallback, not to the known manager's insertion
  body.
  - `tests/petz/native-plan-runaway-flirt-original.test.mjs`: Goal 80 inserted through the real manager at
    priority 98 after ordinary room readiness. Nine ordinary updates activate Plan 75 and insert the partner's
    Goal 13 with Plan 14 at the same priority. Selected phase 16 keeps the real peer and starts the retreat;
    selected phase 24 uses the real viewport helper, rejects the return-point request and advances through native
    phase 28 to 29 with action 470.
  - `tests/petz/native-goal-runaway-flirt-owned-original.test.mjs` (owned): at update 10 the managers own Goal 80
    with Plan 75 and the reciprocal Goal 13 with Plan 14, with kept references, roles 1 and 0 and the original
    arguments. Plan 75 reaches phase 5 at update 151, Plan 14 phase 9 with action 471 at 154.
- **Looking at the lover.** `tests/petz/native-plan-look-at-lover-original.test.mjs` (owned, Goal 52): reciprocal
  Goal 52 and Plan 48 references and arguments, the native random action of phase 9, then phase 1 with action 470
  for both pets. Later phases, random draws and outcomes are not forced, and a native interruption is permitted.
- **Sleeping together.** Goal 87, Plan 81 and its geometry helpers, exact exception clean-up for Plans 48, 75 and
  81, a regression for the capture order at +65c, and State 23 (seven regressions and the complete 265-byte body
  with its descriptor). `tests/petz/native-goal-sleep-together-owned-original.test.mjs` (owned): Plan 81 phase 1 at
  update 10, State 23 with phase 5 at 82, turning before phase 9 with action 446 at 105. The ordinary Goal 87
  request keeps Plan 81's third parameter at -1, the native event path, and does not force the direct reciprocal
  mode. The partner enters no reciprocal sleep goal in this run, so sleeping as a pair is not established.
- **Ordinary sleep, sleep on a sprite, sleepwalking.** `tests/petz/native-goal-sleep.test.mjs`,
  `tests/petz/native-plan-sleep-on-sprite.test.mjs` and their source tests, including a clean-up pointer redirected
  into another live allocation and the target-type default for a null, Pet or Mouse target.
  `tests/petz/native-goal-sleep-owned-original.test.mjs` runs Goal 86, Plan 53 and action 442;
  `tests/petz/native-goal-sleepwalk-owned-original.test.mjs` runs a male dog (Scottie) through actions 451, 450 and
  452 and recovery from a failed admission. The held-object branch of Plans 64 and 22 is not reached.
- **Circling.** `tests/petz/native-goal-circle-together.test.mjs`, `tests/petz/native-plan-circle-together.test.mjs`,
  `tests/petz/test_native_circle_together.py`; `tests/petz/native-goal-circle-together-owned-original.test.mjs`
  (owned): reciprocal Goal 16 and Plan 17 and ordered progress from phase 1 to phase 5 with action 471 for both
  owners.
- **Secondary restart.** `tests/petz/native-secondary-restart-shared.test.mjs` covers the shared secondary and
  layered restart.
- **Pre-stalk and pouncing contact.** Pet +6ec and State 30 (`tests/petz/native-pet-state-pre-stalking.test.mjs`);
  `tests/petz/native-pet-state-pre-stalking-original.test.mjs` enters Plan 92 phase 4 directly and runs 200
  updates per pet (the original manager goal is separate). The Pet use, holder and sound-event routes reached by
  a pounce on a peer (Pet +274) have component regressions and a source test over all 32 breeds.

## Child copies and periodic relationships

Component coverage that the family tests build on; none of it is a birth
([Breeding and family checks](breeding-and-family.md)).

- `tests/petz/native-pet-child-factory.test.mjs`: nesting, copying of genome and ancestry, the shared lifecycle
  factory default and the precedence of an explicit callback. The factory tests use real genome and ancestry
  copies with explicit service boundaries downstream.
- Periodic peer updates (Pet +59c), relationship predicates, writing of a temporary pair, biorhythm, restoration
  of saved children, lifecycle dispatch and genome reproduction: the reproduction tests combine the genomes of a
  female and a male cat with 12 native random draws and verify independent ownership and a return to the starting
  allocation count; the restoration tests cover dependent and mature children, duplicate roster indices, loading
  failures and the original's retained clean-up receiver.
- Appearance selection and loading, inheritance, shared ownership of phenotype ancestors, and the default that
  connects mating to appearance (override precedence, the required diagnostics when mixing is missing, nested
  native clean-up).
- `tests/petz/native-ballz-quick-original.test.mjs`: Quick construction of a male cat with 67 BHD balls,
  independent ownership of library and header, intact guards of interior storage and exact retirement of heap and
  stack. It proves construction and clean-up of the Quick owner, not offspring geometry.

## Affinity rules between two pets

*No run of these tests is recorded. They were written with the change.*

The rules of Behavior Options > Affinity Goals ([Affinity Goals](../pets/affinity.md#the-rules)) at the routines they
change, as component tests with recorded answers for the pets' virtuals. Cats and dogs are stand-ins of the two base
classes and a pig and a bunny admitted children of the Pig and Bunny modules, so no original file is read.

- `tests/petz/native-affinity-courtship.test.mjs` (Pet+59c `52a630`): with every rule off, whether the rules are
  absent, `null` or only of other kinds, the step and the decay make the original's calls and writes. Two females or
  two males court only under their sex's rule on their kind's tab, and two pets of two kinds need both tabs and their
  pair's rule. Each of the four pairs of kinds with different species values courts only under its own rule, while a
  dog and a pig, or a cat and a bunny, court as before. Young to look after and a pregnancy stop the step unless that
  pet's kind lifts its part. Under Courtship does not fade no lower stage and no clearing is written, the clock still
  runs, and both kinds must have the rule.
- `tests/petz/native-affinity-mate.test.mjs`: Mate's Filter `543020` for a female and a male as before, a pair of one
  sex only with that sex's mating rule in effect, and a dog with a cat, a dog with a bunny, a cat with a pig and a pig
  with a bunny only under their pair's mating rule, each rule lifting its own pair alone. Plan 52 at phase 0 for a
  pig or a bunny with a pet of another kind, under their pair's mating rule and without it. PetSprite::Mate `57f1b0`
  under the litter rule, with pets built through the port's genome and ancestry code: the caller carries, the other is
  in the father's place, never while either is pregnant or keeps a dependent child, and not without the rule or on
  another kind's tab. A litter of two kinds, for every pair, is in
  [Litters of two kinds](breeding-and-family.md#litters-of-two-kinds). The Hart after a litter of two males names the
  carrier first, a male with a female still names the female first, and after a litter of two kinds it names the
  carrier's young, for a dog or a cat carrying the other's litter and for a pig or a bunny carrying the other's.
- `tests/petz/native-affinity-relationships.test.mjs`: Enemies can become friends and Friends can fall out on a pet's
  own AssociationMatrix: one draw at the odds, one step at most and none past enemy or buddy, only the base type of
  the partner's row changed, nothing drawn for other goals, libraries or partners or with the rule off, and the hook
  where each goal completes (Pet+804's coordinator, Cat Fight and Wrestle Pet, Nip At Pet through the dispatcher).

Not established: any run of these; two pets of one sex or of two kinds courting in play; a relationship changed by
the rules surviving a save and reload in the browser.

## Natural two-pet observation

`tests/petz/check_browser_native_two_pet_persistence.py` admits two cats, saves them through Save pets, opens a
fresh page that admits them without a new import, and verifies the durable bytes and the peer snapshots exactly;
stack, display leases, timers and message queues are balanced and gameplay makes no network request. That
baseline passes.

With `PETZ_TWO_PET_RELATIONSHIP=1` the same check instead leaves the two cats to themselves and requires a
numeric relationship value that changed in play and is still changed after save and reload.
`PETZ_TWO_PET_RELATIONSHIP_SECONDS` (default 180) sets the observation deadline only; it changes no game time,
goal, random draw or pet data, and a timeout is a failure. The comparison takes the union of categories, treats
an absent category as zero and rejects missing owner or peer identities, so a removed value is seen as well as an
added or changed one. Baseline capture and observer installation share one browser evaluation. A persistent
difference must match the latest completed-update journal entry for the same owner, peer and category. The
journal records only updates with both actors live before and after the pet's update, so a change made during a
departure would be seen by polling but rejected for lack of an entry, never silently accepted.

Findings of the 600-second observations:

- The pets by themselves reached, in turn, the runaway flirt (Goal 80 with Plan 75 and the reciprocal Goal 13
  with Plan 14), looking at the lover (Goal 52 with Plan 48), sleeping together (Goal 87), the secondary restart,
  circling together (Goal 16, both owners at phase 5), the periodic peer update, the pre-stalk entry of Plan 92
  and a pounce on the peer. Each of these stopped an earlier run because the port lacked it; each is now
  implemented with the tests above. These runs were made before the fix of
  [social goals that ignored the partner relationship](../pets/bugs/port/social-goals-ignored-the-partner-relationship.md):
  with no courtship relationship between the two pets, the flirt, the look at the lover and the circling came
  from that bug.
- The last recorded run completed its 600 seconds, 3,791 updates per pet, with no missing handler.
- In no run did a numeric peer value change. The requirement therefore fails before the save and reload step:
  a relationship changed in play and kept across save and reload is **not established**. An observed goal or plan
  ID is not a completed interaction.

The instrumented variant of this check and its two inconclusive runs are under
[reinforcement diagnostics](breeding-and-family.md#reinforcement-diagnostics-and-social-completion).

## Many pets out

Port addition: `PETZ_MAX_PETS` (the default number of pets out) and
`PETZ_MAX_PETS_CAP` (the most a player may choose, 2 to 100); see
[More pets out](../pets/more-pets-out.md#more-pets-out-port-addition).

**Unit tests.** `tests/petz/test_runtime_config.py` covers both keys: the cap's
range and default, an explicit default above the cap refused at startup (from
the file and from the environment), malformed or oversized values refused,
and the two lines of `.env.example` loading as written. `tests/petz/browser-pet-limit-setting.test.mjs` covers the cap in the
browser preference. A stored choice above the cap gives the cap, and a new save above
the cap is refused. `tests/petz/ui-availability.test.mjs` checks the deployment cap
and default together. `tests/petz/browser-cheat-panel.test.mjs` checks the selectable limits in
Cheat Options and never saves an altered value outside them. The Case's own
list goes up to 1000 (the pet IDs), and `tests/petz/native-case-slots.test.mjs` adds three
large-count tests with light stand-ins for the slot pets: at 1000 slots one
allocation of 998 references, the list growing one ready slot at a time to the
maximum and a page for every slot; gaps closing across 1000 slots with their
roster indices and leaving flags, and the saved slot vector restoring every
slot; and the real Case input paging through 100 slots one slot per arrow
press and release, with one click sound each. The Case suites that use the
slot list (`native-case-pet-admission`, `-pet-popup`, `-phases`,
`-restored-objects`, `-saved-pets`, `-size`, `-destruction`, `-toolbar`,
`-slots`) cover the list itself.

**Browser check.** `tests/petz/check_browser_many_pets.py` (worker by default,
`--runtime main` on the main thread; `--pets 20 --cap 40` by default) serves
the page with a runtime config read through `server.shared.runtime_config` from a
temporary `.env` (`PETZ_MAX_PETS=2`, `PETZ_MAX_PETS_CAP=40`) and makes its own
pets in the Adoption Center: each round goes there (the scene request a Go To
row makes, a native call as in the max-pets check), puts a pet of a listed cat
or dog breed in both preview slots through `4ddfe0` (the call the Adoption
Center's Pick A Pet command makes), presses Adopt Now (again when a pet in
front of the button took the press) and names both. With real input except
where noted it then checks that:

- Cheat Options lists 2 to 40 and keeps the chosen limit for the next game
  while the running game keeps its two slots;
- after Save Petz, a clean native Close (no heap, stack, window, timer or
  message left) and a reload, the limit applies;
- all but the last pet come out through the WM_COMMAND a Pick A Pet row posts
  (with the Case's selected slot, as Pick A Pet sets it; noted), and the last
  through the arrows, its slot button and its row in Pick A Pet (scrolled into
  view with the mouse wheel when the list is taller than the game area);
- the arrows page through every slot to the end and back, one slot a press;
- Go To the Kitchen and back keeps every pet out and in its slot, and Go To
  the Adoption Center and back leaves them out in the Family Room;
- after Save Petz, Close and reload the roster and the pet files are the same
  and every pet comes out again;
- lowering the limit to 4 keeps every adopted pet and file, and the Case has
  four slots.

With many pets out the pets crowd the Case they came out of, and a pet standing
in front of an arrow or slot button takes the press, as a player's. Each press
waits for the Case to be at rest, and a press that was not taken while a pet's
bounds covered the button first drags the Case by its handle to the nearest
place clear of every pet (the method of `check_browser_native_case_camera_bar`
above); both are recorded, and a press no pet could have taken fails at once.
Carrying the pets away instead was tried and dropped: a press on the Case's
frame drags the Case, which then eases toward the drop point and moves the
arrows from under the next press. The check waits 60 updates after the pets
come out, so that they can wander off before the Case is used. A run fails at
once when the game stops: when the page crashes, or when the game's worker
closes while the game runs (a native Close and a reload end it as expected).
Without that, a run whose worker had run out of memory waited on it.

The check passed on both runtimes with 20 pets: all three native Closes were clean; the last pet
came out through Pick A Pet's 20th row, inside the game area without scrolling; the arrows went through 19 pages
each way with no press repeated and no Case moved; Go To the Kitchen and back and to the Adoption Center and back
kept all 20 out and in their slots; after the second reload all 20 came out again; and lowering the limit to 4
kept every file and roster entry. With 20 pets out a run takes about a quarter of an hour.

**Measurements.** `--measure 2,10,20,50,80` is a separate mode (the counts are
pets out; `--runtime worker,main` measures both runtimes on the same pets). It
adopts the largest count once, with that count as the deployment's default and
cap. For each runtime in turn (the page reloads with `?runtime=main` after a
clean native Close) it brings pets out in the Family Room up to each count,
waits 40 updates and measures up to 100 updates or 120 seconds: the time of
each update (`402f30`, timed through the world's update task), the interval
between updates, the update and frame rates, the native heap, the page's
measured memory with its parts (`performance.measureUserAgentSpecificMemory`),
the Edge processes' private bytes and the machine's CPU load. After the first
count Pick A Pet brings out the last adopted pet through its row, reached with
the mouse wheel. Every fifth pet out is logged, and a run that stops records
how many pets were out.

With 80 pets adopted, both runtimes held 80 pets out through the measurement and both native Closes
were clean; Pick A Pet's 80th row came into the game area after 15 wheel steps. The results are the table in
[what to expect](../pets/more-pets-out.md#what-to-expect-with-many-pets-out). An earlier measurement with 101
adopted pets stopped on the way from 50 to 100 pets out. A separate worker run reached 100 and stopped
within a minute. Sustained play with 100 pets remains unverified. See
[memory measurements](../pets/more-pets-out.md#more-pets-out-than-two-slots-port-addition-petz_max_pets).

**Related checks.** With the limit in place these pass on both runtimes:
`check_browser_native_max_pets --max 2` and `--max 4`, `check_browser_native_selected_litter`,
`check_browser_native_case_camera_bar` and `check_browser_native_case_motion`. Two of them encode facts of the
Case that changed during this work:

- `check_browser_native_max_pets --max 4` asserts that each arrow of the small Case starts at its slot button's
  right edge with the same top and bottom (the arrows are joined to the slot buttons,
  `ARROW_GAP=0` in `native-case-slots.js`).
- `check_browser_native_case_motion` measures the open Case's control panel as 108 by 70 (the toolbar's cells
  took in one more row). It chooses each presentation rate in General Options and closes it by its X, which keeps
  the rate (the window has no OK button), then
  asserts the stored rate; Cancel restores the rate the dialog opened with, so a check that pressed Cancel ran
  every case at the default 20. It passed at 20, 40 and 60 with no panel or search mismatch while it closed the
  window by its OK button; with the X it has not been run.

`check_browser_application_startup.py --updates 60 --virtual-time` cannot start: its own server answers only
script paths directly under `/web` and `/tests`, while its fixture's imports reach the game's module folders, the
UI catalog and the vendored inflate library. It has not been brought up to date.

## Cats eat mice

What it is: the optional, off-by-default rule that lets a hungry cat of
Liveliness 90 or more hunt a Mouse for food
([Cats eat mice](../pets/cats-eat-mice.md#cats-eat-mice-port-addition-deliberate-deviation-off-by-default)).

Component tests (`node --test`, each file run alone):

- `tests/petz/native-cat-mouse-food.test.mjs` (7): the threshold is 90; the rule's
  table (Liveliness 89, 90 and 100; a dog; the Bunny; a Cockroach; a Mouse in
  the hand, and one another pet holds; a newborn, an infant and a cat paired
  with a newborn; the option off, absent or not a boolean); off or absent, the
  rule reads the one flag and nothing else (a spy on the world); the eat filter
  with a Mouse: Fullness 20 or more gives nothing, 10 to 19 priority 75, below
  10 priority 99 with ten times the weight (75 at Energy 10); it refuses the
  Mouse with the option off or absent and for a cat at 89, before IFeelOKAbout,
  where the original refuses; the finickiness answer, and the original body for
  other food; an eaten MouseSprite goes home through the event dispatcher, and
  any other eaten sprite keeps the original deletion.
- `tests/petz/browser-cats-eat-mice-setting.test.mjs` (6): off by default, a stored
  choice overrides the deployment default and reading never writes; the third
  row of General Options > Pets, with Cancel and OK; the two-row layout without
  it; the policy key hides or disables it; the deployment default must be a
  boolean; Reset Game removes the choice and Back Up carries it.
- `tests/petz/native-goal-candidate-filters.test.mjs` (13) includes the Mouse's
  IsCat and IsDog answers (see
  [A Mouse asked whether it is a cat](../world/bugs/port/a-mouse-asked-whether-it-is-a-cat-stopped-the-game.md)).
- `tests/petz/test_native_cat_mouse_food.py` (7, needs `PETZ_GAME_DIR`): the bytes
  of the eat filter's food test and GoalEat's cat path, Plan 92's eat-goal
  finish, EventIngested, ResetMouse and the Mouse's strong-container branch,
  MouseSprite's IsCat and IsDog, the stalk goal's two trait reads, the
  lure-mouse goal's species test; and in the source, that the rule reads the
  flag first and that only the three hooks import it.

World tests (whole Family Room with its two Lairs, the start-up Mice, 1,024 by
768, the pointer on the floor; the cats are adopted by the test):

- `tests/petz/native-cat-mouse-hunt-original.test.mjs` (2): a male Maine Coon set
  to Liveliness 95 and Fullness 5 and taught the two Mice must be asked about a
  Mouse, accept it every time, take the eat goal toward it and stalk and
  pounce under it (450 natural updates). The catch is then constructed, and the
  game must eat the Mouse within 1,500 updates with Plan 23, State 24 and
  State 36. The eat goal toward the other Mouse can take over, and the walk
  after it drops the caught one uneaten (StateLocomote `524b80` keeps only what
  is on ball 2 or 3): social awareness (`576cd0`) reports a Mouse out of its
  hole every fifth update (it skips a sprite in state 1), and each report puts
  a fresh eat goal of priority 99 toward it on top. So the catch is made only
  while the other Mouse is in its hole, and made again, as the browser check
  makes it, at most four catches within those 1,500 updates. Fullness rises by
  3 to 6; the Mouse is one of five MouseSprites
  still, not marked for deletion, in outer state 1 inside its home Lair's Host,
  with fear 50 or more, held by nobody, and stays there for 300 more updates.
  A female Persian set to Liveliness 85 is asked and refuses every time.
- `tests/petz/native-cat-mouse-off-original.test.mjs` (4): the cat above the
  threshold, taught the Mice, 420 updates three times: the option absent, off
  (a counting getter) and the rule replaced through its seams by the original's
  answers (reading the flag throws). Every update's frames, frame hash, random
  draw count and draw hash, and every live actor's bytes at the end (pointer
  tokens masked) must be equal; the eat goal never holds a Mouse; the cat still
  stalks it; off reads the flag once per question the stub is asked.

Every assert in these files compares numbers, strings or booleans. Node's
`assert` describes a failing operand with `util.inspect` at depth 1,000 with
getters: an actor or record given to it walks the whole world and does not
end, and one such failure reached 90 GB of private memory outside the V8 heap,
where `--max-old-space-size` does not reach. Run the long world tests under a
limit on private memory.

`python -m tests.petz.check_browser_cats_eat_mice --runtime main|worker --part
box|hunt|all` (headless Edge, GPU off, its own servers):

- `box`: General Options > Pets shows the box, off; ticking applies at once and
  stores the choice; Cancel restores; OK and a reload keep it; the rows and
  Pet autosave stay inside the dialog and what each row shows (its box and
  text) stays clear of the next row (the row boxes are 14 dialog units high and
  the three Pets rows 13 apart); `PETZ_CATS_EAT_MICE` true starts ticked
  with nothing stored, and a stored choice wins after a reload; the hidden key
  leaves the two-row layout; the disabled key shows a box that cannot change.
- `hunt`: adopts a Persian and a Maine Coon through Pick A Pet, ticks the box,
  sets Liveliness 85 and 95 and Fullness 5 with Cheat Options and teaches each
  cat the two Mice. At Game Speed 3x, each watch starts once a Mouse is out of
  its hole (after a room entry both can stay in for thousands of updates). The
  Persian must be asked five times and refuse; the Maine Coon must take the eat
  goal toward a Mouse. If it has not eaten one by itself by then, the catch is
  constructed as in the Node test (and made again, at most four times, when the
  cat lets a Mouse go that is not yet in its mouth), and the game must eat the
  Mouse, which goes into a Lair; its fear is set to 0 and whether it comes out
  again is reported. Last, the box is unticked; once the eat goals taken while
  it was on have ended (the switch does not end them), the same hungry cat must
  be asked and refuse, with no eat goal toward a Mouse and no meal. A pet may
  leave the room by the Door on its own; the check then stops with that reason.
  `--require-meal` instead watches the Maine Coon until it eats a Mouse by
  itself, for at most `--updates` updates.

Recorded results:

- `native-cat-mouse-off-original`: every update equal in all three runs; off read the flag 107 times and the stub
  was asked 107 times, all about a Mouse; the cat stalked a Mouse in 314 of the 420 updates.
- `native-cat-mouse-hunt-original`: 232 questions in the 450 natural updates, all accepted, one pounce and no
  catch. With the other Mouse in its hole the constructed catch held at update 1,022 (AttachSprite asked 162
  times), and the game ate the Mouse 78 updates later (Plan 23 with State 24, then State 36); Fullness 0 to 5,
  fear 100. Catches made while the other Mouse was out (four in one run) were each let go 3 to 8 updates into
  State 24, when the eat goal toward the other Mouse took over. The cat below the threshold was asked 26 times and
  refused every time.
- `--part box`: passed on both runtimes; the contents of the Pets rows are 8 pixels apart.
- `--part hunt`, worker: the Persian was asked 70 times and refused; the Maine Coon was asked 104 times, accepted
  every time, and caught and ate a Mouse by itself about 65 updates after one came out (the Mouse went into its
  Lair), so no catch was constructed. Unticked, its eat goal ended after 831 updates; then it was asked 40 times
  and refused, and it caught a Mouse under the original stalk goal and threw it.
- `--part hunt`, main: the Persian was asked 18 times and refused; the Maine Coon was asked 48 times and took the
  eat goal; the constructed catch held at the first try and the game ate the Mouse 63 updates later (State 24,
  then 36; Fullness 5 to 10); the eaten Mouse's fear read 99 and, set to 0, it came out again 153 updates later.
  Unticked, the earlier eat goals ended after 579 updates; then 16 questions, all refused.
- `--part hunt --require-meal --updates 6000`, main: the Maine Coon caught a Mouse by itself after 4,743 updates
  of hunting and ate it (4,809); the Persian (25 questions) and the option-off watch (22) refused every time.

The natural-hunt measurement in
[Cats eat mice](../pets/cats-eat-mice.md#cats-eat-mice-port-addition-deliberate-deviation-off-by-default) was made
with one-off scripts of 6,000 updates each that are not tracked tests; their counters read the game through its
own seams and add no random draw.

## Saved relationships and family observations

The two-pet sessions distinguish changes made by ordinary autonomous interactions from results reached through selected mating or fight states. The family runs record the source of conception, saved pregnancy, independent readback and retirement separately. [Two-pet observations](https://github.com/PetzReframed/Reframed/blob/db7251a7ccc4f9acec5b5dd025ba5185dff0386b/docs/project/completion-plan.md#public-two-pet-checkpoint) · [Family and appearance evidence](https://github.com/PetzReframed/Reframed/blob/db7251a7ccc4f9acec5b5dd025ba5185dff0386b/docs/project/implementation-status.md#appearance-composition-and-diagnostic-limits)
