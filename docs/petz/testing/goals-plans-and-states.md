# Goal, plan and state checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about individual goals, plans and pet states: component tests against the original bytes, and
the page checks that reach them. The behaviour is described in [Goals](../pets/goals.md) and
[Pet states](../pets/pet-states.md).

A component test selects the plan or state it runs; it establishes what that code does once reached, not that a
pet reaches it in play. Where a fault was confirmed in the browser with a one-off probe and not with a tracked
check, the section says so.

## Deep plan and state re-entry

`tests/petz/native-pet-state-recursion-depth.test.mjs` runs NewState re-entry in a
Node worker thread with a 1 MB stack (`resourceLimits.stackSizeMb`). Each
level is one plan step that re-enters NewState from the entered state's
dispatch. Each level gets a fresh state owner, as the native callers create.
The test requires:

- 2,000 levels to complete in nested order;
- a platform intent at level 250 of 400 to suspend and resume the whole chain
  once;
- a failure at level 300 to unwind every outer level, in order, to the caller.

Against the modules before the explicit call stack, all three overflow; the
deepest that fit was 275 levels. At 120 levels the old modules pass with the
same expected orders, so the explicit stack keeps the original order. The
cause and fix are in
[Deep plan and state re-entry](../engine/shell-and-actor-updates.md#deep-plan-and-state-re-entry).

How it was found (with one-off tools, not tracked checks):

- A copy of the scene travel check installed a worker error listener that prints the error's stack; the page
  itself only receives the message.
- Haunted Mansion with the cat, worker runtime: about one run in eight overflowed. The 3,408-frame stack repeats
  one chain 32 times: Locomote's arrival, UpdateGoals, UpdatePlan, RunAround phase 6, the jump, UpdatePlan,
  RunAround phase 4, LocomoteToPoint, NewState(3), NewState(4), Locomote's arrival.
- With RunAround's region forced to the pet's own spot, so that every phase-4 target is reached on entry, the old
  modules overflowed in the worker at the 33rd nested arrival and on the page thread at the 63rd; with the fix a
  run completed 142 arrivals, none deeper than 142 frames.
- In Edge's own dedicated worker, the test's re-entry fits 178 levels with the old modules and 2,000 with the
  fix.

The change left the game's results unchanged: a 300-update cat-pair observation has identical per-update frame
hashes and the same goal and plan frequency line with and without it, and the virtual-time start-up check ends
on the same display hash.

Scene travel after the fix, every built scene with and without the cat
(Arabia only with it):

- Main thread, two rounds: all 30 runs passed.
- Worker, three rounds: all passed, five of them on a second start, apart from one Beach run. Beach with the cat
  failed once: leaving the scene
  reached the unrecovered drop boundary `resumeNativePetAreaExitDrop4b6f0d`
  (`native-pet-area-exit.js`, slot `+3a0`, the pet holding something). That
  is not a stack error, and the rerun passed. The drop is now ported; see
  `--hold-toy` under [Scene module travel](rooms-general.md#scene-module-travel).
- Haunted Mansion with the cat in the worker: 32 runs passed, seven of them
  for 900 updates in the scene (three with RunAround's region forced as
  above). Before the fix, 2 of about 12 overflowed.

## Sprayed and painted states

`tests/petz/native-pet-states-64-66.test.mjs` covers State 64 entry and
exit manager enabling, the fuzz ramp at every count 0..9, type-19 ball
exclusion, the count-5 pause, and script completion. It also covers State 66
action selection, the empty exit, and the third-completion goal end.
`tests/petz/test_native_pet_states_64_66_67.py` requires `PETZ_GAME_DIR`. It pins all
three descriptors, both bodies, the fuzz helpers and the float32 constants.
`tests/petz/native-pet-state67.test.mjs` runs State 67 and State 68 on heap
pets with real reference links, omission bytes and fudgers. It covers:
- entry mother linking and ball hiding;
- exit with and without a pending State 68;
- the native `+308` buffer address, which ends every update with 4 after the
  non-infant nursing setup;
- the completed-script counter, the tenth-suckle nudge and weaning, reached by
  overriding `+308`;
- State 68 entry (count reset, bottle link, both balls hidden, action 0x11a,
  then the update), exit (drop, balls shown, link cleared), the end with 4
  once the cursor holds the bottle, and its completed-script loop.

`tests/petz/test_native_pet_state67.py` pins the body, call order, `rand`/`sprintf`
imports, `456ff0`, `535400`, `519180` and `48fe80`.

## Nursing and carrying states

`tests/petz/native-pet-states-5-22.test.mjs` runs States 5 and 22 through
hooked owners. For State 5 it covers:
- the narrowed and partner-widened signed windows and the turn choice;
- the 3-unit separation and the random turn;
- exit clearing `+3368`;
- the completed-script end with 3;
- the fourth-update head aim.

For State 22 it covers the entry anchor and primary `04` queue, the Case-shelf
action-1 path, the drift end with 4, and the draw-rectangle follow with the
3/4 completion. `tests/petz/test_native_pet_states_5_22.py` requires
`PETZ_GAME_DIR`. It pins both descriptors and the neighbouring registration
tables, State 22's constructor ID, both body hashes and their call orders.

## Social approach watch state

`tests/petz/native-pet-state71.test.mjs` covers State 71 entry and exit
order, the onscreen and scene checks, both latch modes, the early return for a
pending script, the rounded ball distance at the 29/30 boundary, and the
ten-repeat limit. `tests/petz/native-plan-social-approach.test.mjs` adds routing for
Pet `+6c0` and `+63c`. `tests/petz/test_native_pet_state71.py` requires
`PETZ_GAME_DIR` and pins the descriptor, the hashes of both bodies, their call
order and the rounding constants.
`tests/petz/native-dialog-coordination-defaults.test.mjs` runs `doneTalking` on
shared-heap actors through the default Pet `+118` and peer `+a0` routes.

## CatNap goal

`tests/petz/native-goal-catnap.test.mjs` runs Goal12 with real predicates,
candidate vectors, sprite references and scene/Case traversal. It covers the
status-3 phase table, every status-0 search branch with its RNG and acceptance
gates, accumulation in the shared vector, the actual nest-predicate rows on a
scene child, the final plan switch, and heap/automatic-frame balance.
`tests/petz/test_native_goal_catnap.py` requires `PETZ_GAME_DIR` and pins the
descriptor, the body hash, both jump tables, virtual-call order and constants.

## CatNap plan

`tests/petz/native-plan-cat-nap.test.mjs` runs Plan13 with a real `plan+8`
sprite reference and Empty-sprite ring. It covers the entry jump, the phase-0
roll, release to Empty, `+3b7c` attachment and aiming, the three action
requests, the holder handoff, goal drop and completion, posture reset, the
phase%4==1 tail with retirement of its temporary reference, remainder
completion, the saved-ID guard and automatic-frame release on native failure.
`tests/petz/test_native_plan_cat_nap.py` requires `PETZ_GAME_DIR` and pins the descriptor,
body hash, both phase tables, virtual-call order and action constants.

## Snub-sprite plan

`tests/petz/native-plan-snub-sprite.test.mjs` runs Plan86 with hooked owner
and manager virtuals and a real `+3dd8` reference. It covers the phase-0 width
halving, actions 304/306, the Goal 23 and `+4dc` jumps, the 50% roll, the corner
retarget and its change test, phase 20 continuing into 16, and the signed tail.
`tests/petz/test_native_plan_snub_sprite.py` requires `PETZ_GAME_DIR`. It pins the
constructor name slot, descriptor, body hash, phase tables and call order.

## Bounce-off-shelf plan

`tests/petz/native-plan-bounce-off-shelf.test.mjs` runs Plan8 with a real
Case reference ring and a heap-backed reference vector. It covers:
- the entry threshold and the shelf approach while the Case temporary is linked;
- the inset-rectangle and heading boundaries, and the attempt limit;
- Case movement and sound, and the shelf-held sprite bounce with its exact RNG
  order;
- vector entry destruction, the fudger ranges, and the 80% rejump;
- goal completion, and the plan-ID-gated phase%4 tail.

`tests/petz/test_native_plan_bounce_off_shelf.py` requires `PETZ_GAME_DIR`.
It pins the descriptor, name, phase table, body hash, call order and constants,
and that phase 60's sound handle is the last 20 bytes of the plan's frame,
which `PlaySoundIndex` (`4a8c90`, the Case's `+2a4`) passes to `XSoundPlay` and
returns.

`tests/petz/native-plan-bounce-off-shelf-original.test.mjs` (1 test, about 30
seconds) runs the plan with nothing hooked. A cat the test adopts through the
port's own adoption path enters the Family Room. Goal 46 is added to it the way
`HandleCatnipped` and `EmotionFear` add it (`GoalToken(46, 99, Empty, Empty,
-1, -1, -1)` through GoalManager `+10`); when the goal's own roll picks another
plan, the goals are dropped (GoalManager `+34(-1, 0)`) and it is added again.
Ordinary world updates then take the cat to the Case. The test requires one
Case sound lookup with an id in 5..11 followed by the sound buffer's Play, the
Case at rest before the bounce and moving after it, the plan past phase 60,
every frame byte released, and 200 more updates in which each later bounce
plays its own Case sound. With the earlier plan file the same test stops at the
bounce with "Native runtime memory requires owned allocation". The hooked
phase-60 case in `native-plan-bounce-off-shelf.test.mjs` also requires the
handle to be 20 live frame bytes during the call and released after it.

On the page the same sequence ran once per runtime through a probe that is not a tracked check: a Calico adopted
through the UI (species adjective 0), Goal 46 added where the game runs, each Case
sound lookup and the buffer Play after it recorded, then 300 more updates.
With the earlier plan file served for that one module, both runtimes stopped
with the message above. With the
current file the worker played Case sound 9 and the main thread sounds 11, 5
and 5, each Play returning 0, and both went on playing. Not covered: a dog (which takes
Plan 8 whenever Goal 46 does not roll plan 26), a toy held by the Case being
knocked out in the real game (with Goal 46 and the Case at size 1 the phase
makes that query; no toy was seen to move), and what the sound sounds like.

```powershell
$env:PETZ_GAME_DIR='<Petz 5 installation>'
node --test tests/petz/native-plan-bounce-off-shelf.test.mjs tests/petz/native-plan-bounce-off-shelf-box.test.mjs
node --test tests/petz/native-plan-bounce-off-shelf-original.test.mjs
python -m unittest tests.petz.test_native_plan_bounce_off_shelf
```

`tests/petz/native-plan-bounce-off-shelf-box.test.mjs` adds seven tests for
Case-contained Enchanted/Haunted Boxes. Original Alpo and Box property
initialization produces the eligible adjectives; the actual recursive
`GetAllToys` query selects both canonical Box allocations from a canonical
Case Host. Plan8 then reaches their inherited `+298` velocity and original
no-op `+274`. Both plan cases failed at the omitted dispatch gate before
its canonical-only repair. Tests check exact velocity, reference-stack
retirement, live table reload rejection for copied/Host/unknown tables,
unrelated-slot rejection and explicit hook precedence. Case motion/sound,
actor/manager actions and scene transfer remain test callbacks: this is
controlled dispatch coverage, not a full natural bounce or browser transfer
acceptance. Source tests include explicit resolution of both Box `+298` imports to
`AlpoSprite::SetVelocity` (`4a89e0`).

In the application this is not reached yet. In a worker run, Case search and the
original `!Pet+34c` gate passed, but the real recursive query found only a
Blue Dog Brush outside the Case: no Goal 46 insertion, Plan 8 phase,
Box impulse or notification occurred. (Toggling the Case to size 0 makes
`Pet+34c` true, so the set-up keeps inventory size 1.) Neither a natural bounce nor a real Box transfer is
established.

Catalog rows are LoadInfo records and Filmstrip images, not live Case children.
Original Case retrieval briefly moves the loaded toy into the Case Host and
immediately into the current Area in the same native call. Putting a toy away
records its inventory entry and retires the actor. Consequently, searching or
retrieving and putting away a Box does not establish a persistent Case-owned
Box for Plan8. A source-supported live-ownership setup is still needed before
another application attempt; the controlled dispatch tests above do not prove
that public setup is reachable.

## ChaseSprite goal and plan

`tests/petz/native-goal-chase-sprite.test.mjs` drives Goal14 through goal
dispatch. It covers Plan 15 publication, both target references, the `+26c`
type byte, the Empty-target path, and the status 3/4 finishes and retries.
`tests/petz/native-plan-chase-sprite.test.mjs` drives Plan15 with hooked
Pet and manager virtuals. It covers the status-0 jump, every phase handler, the
plan-replacement guard and the signed tail remainders.
`tests/petz/test_native_chase_sprite.py` requires `PETZ_GAME_DIR` and pins both
names, the constructor name slot, the descriptor slots, both body hashes, the
phase table, the goal call order and the plan constants.

## Small goal executes

`tests/petz/native-goal-batch-small.test.mjs` drives twenty small goal
executes through goal dispatch. It covers the plan, `+138`/`+139` and `+68..+70`
stores, the status 3/4 finish (including metascript's current-goal write), the
shared `RET 8` body, painted's infant gate, greetNewSpecies' `+3a0` call, nurse's
`+38` floor and climbWall's bounded manager retry. It also exercises the default
Pet `+47c` age route. `tests/petz/test_native_goal_batch_small.py` requires
`PETZ_GAME_DIR` and pins each table's execute slot, body hash, plan constant,
constructor name and special call order.

`tests/petz/native-goal-batch-2.test.mjs` drives the second batch of 18
goal executes through goal dispatch. It uses real plan and goal reference links,
and hooked owner and manager virtuals. It covers comfortPet's two-sided `+920`
pairing, the rolls in mothering, reactToYesNo, rideOnSprite and newbornWriggle,
and the held-target branches of bringToyInShame, spraySprite and switchSprite.
It also covers the direct `[manager+14]` writes, nipAtPet's tug approach and
mountSprite's toggle against the peer's current goal.
`tests/petz/test_native_goal_batch_2.py` requires `PETZ_GAME_DIR`. It pins each
table's execute slot, body range hash and constructor name, the constant `575010`
body and the five newly routed Pet slots.

## Goal batch 3

`tests/petz/native-goal-batch-3.test.mjs` runs the 16 batch-3 goal
executes against recorded owner and manager virtuals, using a real heap-backed
goal token and reference links. It covers:
- the acquire branches and status-3 restarts;
- lureMouse phases, the tugOnSprite holder classes and the cursor retry;
- reactToSound's `+410` chance and status-4 marking;
- the plan reference copies;
- the hoardSprites `+940` path and phase-4 switch;
- eat's restart and food-age branches;
- clothed, burySprite, runawayFromSprite and hostPassThrough selection;
- the goal insertions in stealToy and insanity, with frames balanced.

`tests/petz/test_native_goal_batch_3.py` requires `PETZ_GAME_DIR`. It pins each table's
execute slot, the hash of each body, the final `ret 8` and the plan IDs stored
as immediates.

## Plans 63, 85, 95, 18 and 74

`tests/petz/native-plan-batch-a.test.mjs` drives `painted`, `sniffSprite`,
`sunYourself`, `climbWall` and `runAround` through their owner and manager
hooks with scripted CRT draws. It covers:
- every phase handler, `rand2` and choice draws, and Region rectangle selection;
- the saved-ID guard, `sniffSprite`'s holder tail, `climbWall`'s view snapshot
  and `runAround`'s inset view;
- the Pet `+6a0` wall-mode (`524570`) and `+6d8` entry ordering, each stopped at
  `+84(0,5)`.

`tests/petz/test_native_plan_batch_a.py` requires `PETZ_GAME_DIR`. It pins the
descriptors and constructor name slots, the ten body hashes (five plans and five
Pet helpers), the phase tables and byte maps, the Pet slot bindings and each
entry helper's state ID.

## Plans 33, 20 and 77

`tests/petz/native-plan-batch-c.test.mjs` drives Plans 33
goToOpenFullscreenArea, 20 defendToy and 77 scarePet through hooked Pet and
manager virtuals. It covers:
- Plan 33: the status-0 fallthrough, the phase-4 emotion and roll gate, and the
  signed remainder tails.
- Plan 20: the held-sprite branch to Pet `+718`.
- Plan 77: entry event 30, the peer-goal splits in phases 6 and 50, the phase-8
  angle limit, the phase-13 rectangle overlap and y fallback, the phase-47 retry
  limit, and the tail's target and goal checks.

`tests/petz/test_native_plan_batch_c.py` requires `PETZ_GAME_DIR`. It pins each name
slot, execute slot and body hash, Plan 77's phase map, and the call order and
constants of Pet `+718`.

## Plans 62 and 10

`tests/petz/native-plan-batch-d.test.mjs` drives Plan 62 nurse and Plan 10
carryPet through hooked Pet and manager virtuals. It covers:
- **Goal 66 insertion:** nurse's status-0 insertion runs on a real shared-heap
  actor and checks the references, priority and balanced frames.
- **Nurse phases:** the side, action and rand2 turn choices; the phase-24 value
  source; the peer-goal branches; and the remainder tails.
- **CarryPet:** the view-overlap and `+4e8` exit, the peer stand-up, the
  Door/view-centre drift with its 300 clamps, held-target release, phase-24
  notification and the Case tail.

`tests/petz/test_native_plan_batch_d.py` requires `PETZ_GAME_DIR`. It pins both
name slots, the body hashes, the phase maps, key constants and the Pet
`+674`/`+660` bodies.

## Plan 21 dig

`tests/petz/native-plan-dig.test.mjs` drives Plan 21 through hooked Pet
and manager virtuals. It covers:
- the shelf exit;
- the role-0 approach stores and its 25% wander byte;
- `rand2` facing offsets;
- the phase-14 retry split;
- the `+380` pickup, its no-find jump and the role-1 carry;
- the status-0 buried target;
- the remainder-1 failure;
- the replaced-plan skip;
- release and completion.

`tests/petz/test_native_plan_dig.py` requires `PETZ_GAME_DIR`. It pins:
- the descriptor, name slot, body hash and byte map;
- the action and locomotion constants;
- Pet `+3f0`/`+370` table bindings and body hashes;
- the base and Crib Area `+100` return-null stub.

The `+3f0` scene search is pinned by bytes only; no Node test runs it on a live
scene.

## Plans 88, 108, 94, 73 and 28

`tests/petz/native-plan-batch-b.test.mjs` drives the five plans through
hooked Pet and manager virtuals. It covers:
- Plan 88: attitude-37 `+3e35`, the phase-0 `+648` arguments and its completion.
- Plan 108: the Area permission gate and the floor-based view-centre walk.
- Plan 94: the infant entry, the `+304` buffer-address tail, the phase jumps,
  the phase-10 gate and balanced temporaries.
- Plan 73: the permission-8 rectangle copy.
- Plan 28: the non-initiator jump, Goal 27 insertion with self references,
  partner-goal synchronization, `+6e4` and the partner model-ball offset.

`tests/petz/test_native_plan_batch_b.py` requires `PETZ_GAME_DIR`. It pins each name
slot, execute slot and body hash, the phase maps, the key constants, and the
routed Pet `+304`, `+708`, `+648` and `+3c0` bodies.

## ChewOnSprite goal

`tests/petz/native-goal-chew-on-sprite.test.mjs` drives Goal15 through goal
dispatch with hooked Pet and manager virtuals. It covers the `+35c` stop, phase
selection of Plans 96/83/64/16 (including the three-way Plan 83 condition), the
status-3 manager retry and `+3a0(10, 666)` finish, and the status-4 retry limit.
`tests/petz/test_native_goal_chew_on_sprite.py` requires `PETZ_GAME_DIR` and pins the
410-byte body, its call order, plan constants and the `+39c` `mov al,1` body.

## ChewOnSprite plan

`tests/petz/native-plan-chew-on-sprite.test.mjs` drives Plan16 with hooked
Pet and manager virtuals. It covers status-0 initialization, the ordered Shell
`rand2` walk, the quadrant headings and their 32-unit jump, the turn and retry
limit, every phase-8 chew-action branch, the pickup and chew actions, the
phase-18 release, and the signed tail remainders. `tests/petz/test_native_plan_chew_on_sprite.py`
requires `PETZ_GAME_DIR` and pins the descriptor, name slot, phase tables, body
hash, call order and constants.

## Cursor sounds in the base module

`tests/petz/native-sound-cursor-resources.test.mjs` registers the transported
`common` sound packet. It loads `\Art\Sprites\Toyz\Curs\Sounds\kisskiss1.WAV`
through native XLoad/FindResource and checks that the first lookup succeeds in
`Petz 5 Rez.dll`, with exact RIFF bytes and no outstanding resource loads.
`tests/petz/test_native_sound_resources.py` and `tests/petz/native-sound-resources.test.mjs`
cover both `common` modules (171 + 18 WAVs).

## Ride-on-sprite plan and moving-target lead

`tests/petz/native-plan-ride-on-sprite.test.mjs` covers Plan 72's status
publication, the captured plan ID, the lead and distance gates, the Pet `+6f4`
ride, the phase-7 retry roll, the phase-8 release and signed remainders. It
also checks that Pet `+6f4` calls `+84(1, 5)` before retargeting `+4b10`.
`tests/petz/native-pet-state-locomotion.test.mjs` runs locomotion branch `5253c0`
end to end. That test checks the `+97c`/`+3dc` argument split, the reachable
and too-distant lead outcomes, the balanced temporary references and the
empty automatic frames. `tests/petz/test_native_plan_ride_on_sprite.py` and
`tests/petz/test_native_pet_locomotion_target_branches.py` require `PETZ_GAME_DIR`.
They pin the plan body, its jump table, its name slot, `4f5240`, the branch
bytes, the 5.0 speed constant and the callee cleanup sizes.

## Locomotion Case-reference reuse

`tests/petz/native-pet-state-locomotion.test.mjs` now executes the earlier Case
overlap and later dog 19/20 check in the same actual automatic allocation.
Before the correction, the second projection of +34 cleared its local Case
target and failed at the reported null `execution` read, while the global
Case remained live. After reusing one wide view, the test reaches Goal 57,
retains the global Case, and balances the reference ring, heap and stack.
The locomotion, Case start-up and null-watch, reference-head destruction and
start-up reference tests cover it.

`tests/petz/test_native_pet_state_locomotion.py` pins overlap, avoidance and dog
Get_g_Case calls to the same original `ESP+44` local, with
`tests/petz/test_native_startup_world_references.py` (`PETZ_GAME_DIR`). This is a
port regression with no shared-memory or native behavior changes.

`tests/petz/check_browser_native_snow_case_soak.py --updates 8000` fails, with saved pets and with
the built pets it now imports alike; the cause is not established. Its recorded result: it passes one
current-worker session with 8,896 elapsed Snow updates and 34 observed dog
Case reads. Public imports admit male cat and the male dog; the original Snow host
Rufus arrives naturally, giving three live pets. The Case remains open.
Public toy unlocking, Tennis Ball pickup/drop/return, Coal Bag and Carrot
carrying, calling, Cheese placement and petting use real browser input.
There are no injected goals, native clock/RNG changes or pet-state edits.
The four imported fixture files retain their hashes. Public Close reaches
zero heap/global allocations, stack frames, windows, display leases,
bitmaps, audio/mixer owners, watchers and queued/scheduled messages.

A passive observer at the actual dog
Case read records branch hits and separately captures local/global/static
reference state on failure. This workload uses a saved cat and dog instead
of the historical two-cat pair to exercise a dog without requiring a host
arrival. It is one sustained worker acceptance, not a matched replay,
main-runtime soak, autonomous-behavior completion or performance benchmark.

## Mount-sprite plan

`tests/petz/native-plan-batch-g.test.mjs` covers Plan 55 `mountSprite`:
- status-0 routing for pet and non-pet targets;
- phase 0's event 25 and `+3d70` roll;
- the phase-5 state checks;
- the phase-20 rectangle snapshot and utility-sprite placement, with and without
  the Case on the shelf;
- phase 24's temporary character selection and boarding, with balanced frames;
- the phase-40 hand-off and the phase-44 action choice;
- both remainder-1 tails;
- the default Pet `+650`/`+6c8` state entries.

`tests/petz/test_native_plan_batch_g.py` requires `PETZ_GAME_DIR`. It pins the
descriptor, the name slot, the body hash, the byte map and the shared tail target,
the actions, and both entry bodies.

## Plans 0, 7, 19, 43 and 54

`tests/petz/native-plan-batch-e.test.mjs` drives the five plans with
hooked owner and manager virtuals. It uses real heap actors, reference links
and fudgers. It covers:
- **Plan 7:** the cursor approach and stores.
- **Plan 0:** the near-facing retry, the 50% action 66/67 split, the banner
  16/17 copy into `647d28` and the remainder-1 completion below PetzInfo `+1c`.
- **Plan 19:** the role-0 event 31 to the peer and the peer-goal tail.
- **Plan 43:** both turn directions, all four `+3b7c` attachment codes and the
  30% retry.
- **Plan 54:** the pre-pushed `+3e0` arguments and the role −2 code 3
  attachment on both sides.

`tests/petz/test_native_plan_batch_e.py` requires `PETZ_GAME_DIR`. It pins each
plan's name slot, vtable, body hash and phase map, plus Plan 0's banner and
staging constants and Plan 54's `+3e0` staging.

## Plans 59, 60, 89 and 97

`tests/petz/native-plan-batch-f.test.mjs` hooks owner and manager calls.
It checks:
- **newbornCrawl:** status 0 resets the aim fudger, aims at the mother (and
  passes null for an orphan) and rolls the phase, which needs heap-backed
  fudgers. Phase 8 decides whether there is room ahead by heading, and
  phases 16 and 20 release the drift.
- **nipAtPet:** phases 0 and 40 nip with flags 1 and 0, and the tail checks the
  peer.
- **spraySprite:** the utility-sprite parking order, the retry limit and the
  `+36c` tail.
- **switchSprite:** the view snapshot, the run-point approach, the offscreen
  counter, the jump to phase 64 when no toy is created, the drop, and the tail
  when the view changes. Descriptor `+10` is covered in
  `tests/petz/native-toy-spawn.test.mjs`.

Direct tests run Pet `+6cc` on a heap pet with real reference links, stopping
at its `+84`. They also run Pet `+980` and the descriptor run point against
live Shell views, plus MinDiffAngle. `tests/petz/test_native_plan_batch_f.py`
requires `PETZ_GAME_DIR`. It pins the descriptors, the name slots, the phase
maps, seven body hashes, the helper bindings, the 0.4 constant and the
Stick/Bone path strings.

## A dog switching a toy for a Stick or a Bone

A reported game stop (worker runtime, Family Room, about ten minutes into
a game): "Native ssBringProp plan requires
invokeUnknownNativeSSBringPropOwnerVirtual". Its stack ran through the
investigate, go-to-sprite, pickup and ssBringProp routers and named neither
the slot nor the receiver. Every owner call that the plans behind those
routers make on a sprite other than the pet was checked: one has no route for
a toy, PlanSwitchSprite's phase 48 deleting the toy the dog ran off with
through that toy's `+6c(1)` ([plan 97](../pets/plans.md#plans-59-60-89-and-97)).
The others go to other pets or to slots the chain answers for every class
(`+0c`, `+18c`, `+260`, `+38`). The browser runs below reproduce the stop
with the same frames; that it was the owner's stop remains an inference, since
the excerpt of the report shows only the top six frames.

- `tests/petz/native-ballz-held-toy-drawing.test.mjs`, "every holdable toy the port
  constructs is deleted through its own +6c when a pet switches it for a Stick
  or a Bone": the plan's router asks `+18c(4)` and `+6c(1)` of each of the 396
  non-pet holdable classes the port constructs, and each is marked for
  deletion. With the old router loaded in its place (a Node load hook), every
  one stops with "... requires invokeUnknownNativeSSBringPropOwnerVirtual (slot
  0x6c, table Toyz:...)".
- `tests/petz/native-plan-ss-bring-prop.test.mjs`, "an unrouted owner virtual names
  its slot and table and survives the error report cleaning", fails on the old
  module.
- `tests/petz/test_native_held_sprite_drawing.py` (`PETZ_GAME_DIR`),
  `test_a_switched_toy_is_deleted_through_its_own_plus_6c`: the `+6c` bodies of
  all 612 AlpoSprite classes (570 `4a85e0`, 7 `499cc0`, 35 `4d3cd0`), the
  phase-48 bytes and both deletion bodies.
- The five Node files that reach the two routers pass, as do the two
  plan continuation files (58).
- `tests/petz/check_browser_native_switch_sprite.py --runtime worker|main`: a Labrador
  adopted through Pick A Pet, a Tennis Ball made beside it by the game's own toy
  spawn, and goal 100 given toward the ball at priority 99 (synthetic: its
  filter wants trait 10 at 95 or more and a toy within 40 pixels). It passes on both runtimes.
  The dog picked the ball up (plan 64), ran off the screen in plan 97 (phases
  41, 45, 49) and came back with a Stick, or a Bone in one earlier worker run
  (the plan's one 50% draw at registration); the ball was deleted and freed
  and no error was reported. With the old switchSprite router served in its
  place, the dog's walk to the edge often
  ended in phases 37 and 41; runs that reached phase 48
  stopped there, with the message: "Native ssBringProp plan requires
  invokeUnknownNativeSSBringPropOwnerVirtual (slot 0x6c, table Toyz:Tennis Ball
  rva0x249c)". Below the new frame naming the slot, its stack is the report's:
  the ssBringProp, pickup (`28:2393`), go-to-sprite (`32:26`) and investigate
  (`22:26`) routers.

## Mount state and pet state coverage

`tests/petz/native-pet-state69.test.mjs` covers State 69's entry and exit
order, the counter-1 attach for both target species values, the counter-2
snapshot, the return-within-15 ending and the completion phase.
`tests/petz/test_native_pet_state69.py` requires `PETZ_GAME_DIR`. It pins the
descriptor, the constructor's ID 69, the body hash, the call order, and the
`25000 + id` words that inline state registrations store. The full ID to
descriptor coverage table is in [Pet state coverage](../pets/pet-states.md#pet-state-coverage).

## Plan batch J and the hoard-target search

`tests/petz/native-plan-batch-j.test.mjs` has 14 tests. The plan bodies run through
the batch owner and manager hooks, covering status entry, each phase's call
order and arguments, roll thresholds at their boundaries, and the signed
phase%4 tails.
- **State-entering Pet bodies** (`+69c`, `+67c`, `+658`, `+704`): checked on a
  shared-heap pet up to the state transition.
- **`+40c` and `+6c4`:** run on real fudgers, with an exact random sequence.
- **`+944`:** checks rounding and the unsigned sum.
- **`+940`:** walks the shelf/roll gate and empty Case and scene searches,
  and returns heap and stack to their baselines.

`tests/petz/test_native_plan_batch_j.py` requires `PETZ_GAME_DIR`. It pins:
- each descriptor, name slot, body hash and byte map;
- the eight Pet helper bodies with their `4d32f0` state IDs;
- the `+750` constants;
- the `+940`/`+944` bindings, hashes, predicate constants and the 150
  threshold.

## Plans 24, 41 and 98

`tests/petz/native-plan-batch-h.test.mjs` runs `eatDrinkFromBowl`,
`insanity` and `tossSpriteWithPet` with hooked owner and manager calls:
- the bowl's held-pause, facing clamp, docking sides, `DEFB` history and action
  414/512 split;
- the `insanity` entry draws, rand2 wandering and phase%4 = 2 tail;
- `tossSpriteWithPet`'s pre-pushed eight-argument `+8f8` calls and its partner
  event.

The same file runs Pet `+680` (state 37), both branches of Pet `+714` (states 79
and 80, through the real holder query) and Sprite `+258` on shared-heap
reference links. `tests/petz/test_native_plan_batch_h.py` requires `PETZ_GAME_DIR`.
It pins the descriptors, name slots, body hashes, phase tables, constants, the
callee-cleanup sizes that explain the pre-pushed arguments, and the new Pet
bodies.

`tests/petz/native-pet-toss-catch-original.test.mjs` (`PETZ_GAME_DIR`) plays the whole toss game with the test dog
pair in a Family Room of ordinary updates, in a 1024 by 768 view, after the startup fixture's cat is put away. It
checks the fix of [two dogs playing catch stopped the game](../pets/bugs/port/two-dogs-playing-catch-stopped-the-game.md).
The first dog's goal is started as an event reaction adds a goal (GoalToken `51a460`, GoalManager `+10`): Goal
tossSpriteWithPet with the toy, the other dog and role 1, at priority 98. The other dog joins by itself: Plan 98's
event 29 reaches its event dispatch, GoalManager `+3c` and the toss filter, which give it the goal with role 0. For
that the dogs are friends (relationship type 1 both ways, written after the draw SetFreshPetAffinity `575400` makes
when they meet) and both know the toy (LearnAboutSprite `530170`). A toy drawn with weight 50 or more is placed again,
and when the other dog answers with another goal the first dog invites again, up to eight games. Every grab of States
79 and 81 is recorded with the inputs of AttachSprite's refusals, and each must be refused exactly when one of them
applies.

- With the Tennis Ball and with the Arrowhead, the Case first moved to the right edge of the view (its own `+2c` and
  `+1ac`, as Sprite_Case::AreaMoveCode `4e32b0` moves it), nothing stops and the first catch takes the toy from the
  throwing dog's mouth into the catching dog's, which then throws it back.
- With the Tennis Ball and the Case where it arrives, a catch is refused by the Case rule and other grabs take the toy
  ([a catch beside the Case can miss the toy](../pets/bugs/original/a-catch-beside-the-case-can-miss-the-toy.md)).
- `PETZ_TOSS_CATCH_ALL=1` adds the Chewy Sneaker, Scarecrow Ragdoll, Green Flying Disk, Yarn Ball, Purple Feather,
  Green Message Bottle, Snowballz and Bone, each of which reached the same catch from mouth to mouth and the throw back
  or the end with the Case moved aside, and the Hermit Crab's own test (below).
- A toss goal with a Hermit Crab goes on only while a pet holds the crab or the crab is out of its shell. `+35c`
  (IsSpriteInStrongContainer1, `4b5c00`), which the toss filter asks of a supplied toy and the goal asks as it starts
  with role 1 (`54f880`, which then ends it at once), answers true for a sprite of adjective 2 = 10 whose walking byte
  `+3c6c` is clear, the crab in its shell, unless a pet holds it. Out of its shell the crab cannot be picked up
  (Sprite_Crab::Open `498100` and RunUpdate `497890` call `+218(0)`, and AttachSprite refuses at `4b6cf5`), and a pet
  that reaches it sends it back into its shell. A crab placed on the floor stays in its shell for 300 to 2299 updates
  (`4974b0`), so the goal started with it there ended at once. The crab's test checks `+35c`'s answer on the floor and
  in the first dog's mouth, and before each invitation puts the crab in the first dog's mouth as State 18 (`4fb880`)
  holds a toy it picks up: at the carrying ball, MapFromUBall 3, which ResetDockingVariables (`4f5ba0`) puts in
  `+3cb0`. A sprite held at another ball, such as State 81's catching ball (MapFromUBall 20), is let go when a goal
  takes the top place from a temporary one (`+138` set): AddGoal (`51b7c0`) then calls MaybeAddPauseGoal (`551fd0`),
  which calls `+3a0` unless `+3310` is MapFromUBall 3 (`55203c..55205d`). With the crab held at the catching ball the
  toss goal ended at once as well, which this rule explains (read from the bytes, not traced in the run): the dog lets
  go of the crab, and the goal finds it in its shell.
- Even held, the crab gets no game going. playWithSprite's filter (`545ac0`) gives a sprite of adjective 36 above 50
  (the crab's is 75) priority 99 unless Shell `+2b` is set, so the dog holding the crab soon takes up playWithSprite
  with it. At 99 that goal takes the top from the toss goal (98), which is temporary (`+138`, set by `54f880` as it
  starts), so AddGoal overwrites it (`51b977..51b984`). The other dog, playing with the crab at 99, does not take up
  the toss goal Event 29 offers. With the crab given to the first dog before each of eight invitations, 6,025 updates
  brought one invitation, no answer and no stop. The Hermit Crab's test therefore requires the two `+35c` answers and
  the first dog's toss goal giving way to playWithSprite with the crab at priority 99, not a catch.

Not covered: a browser, the worker runtime, other view sizes, a Hermit Crab fetched after it walked out of its shell
and a game of catch with a Hermit Crab. In a 640 by 480 view the catcher can wait in State 8 (StateWaitBelowHorizon,
`527af0`) on its way to its place (phase 45), and the game ends before a throw.

## Play-fetch plan

`tests/petz/native-plan-play-fetch.test.mjs` hooks the owner and manager
virtuals of Plan 65 `playFetch`. It covers:
- status 0 (null or full target, the `+6d` roll, the `+334` jump);
- throw-action selection, the byte `+540` comparison and the repeated `+334`
  calls;
- lead following, `+398` jumps and the chance releases;
- the holder plan check through `+378`;
- partner events and retries, the phase 33 settle rules and the phase 56 view
  inset or centre;
- the phase 61 stand-up, and phase 64's two `+97c` points with seven-argument
  `+3dc`;
- jump-only phases, release and the signed tail, including a negative phase.

`tests/petz/test_native_plan_play_fetch.py` requires `PETZ_GAME_DIR` and pins:
- the descriptor, name slot, body hash and both phase tables;
- the complete virtual-slot set, constants and comparisons;
- the `+334`/`+338`/`+378`/`+6fc`/`+710`/`+6e8` bindings and their state IDs.

## Ride and wall states

`tests/petz/native-pet-states-28-45.test.mjs` covers State 28 entry and exit,
its reference ownership, the 25-unit stay limit, the dismount gates and the
drift sway. It also covers State 45's entry action choice, the dog repeat,
the falling-cat state switch, the climbing rotation and Pet `+538`'s edge
thresholds. `tests/petz/test_native_pet_states_28_45.py` requires `PETZ_GAME_DIR` and
pins both descriptors, their body hashes, State 28's entry call order and
constants, the 5.0 speed limit, `469cd0` and the `+538` body.

## Tug state

`tests/petz/native-pet-state59.test.mjs` runs State 59 on shared-heap pets
with real references, fudgers and the device controller. It covers the
cursor-tug entry (goals off, toy reference, force-feedback rate), exit
restoration with and without `+620(0)`, the release within 10, the
2-step turn toward the drag, the 25% `+61c` hand-over, and `+624`'s
rectangle shift and 5-pixel hold. `tests/petz/test_native_pet_state59.py`
(skipped unless `PETZ_GAME_DIR` is set) pins the descriptor, the three body
hashes, the 0.3 rate constant, the branch constants and the callee cleanup
sizes behind the `+61c` argument staging.

## States after a tug and after a wall drop

`tests/petz/native-pet-states-46-56-58-60.test.mjs` runs these states on
shared-heap pets with real reference links and state requests:
- **State 56:** entry, exit and its state 34 hand-off.
- **State 58:** link take-over, exit gating, partner-state routing to 59/60,
  the held toy's `+110` call with pre-pushed `(666, angle, 666, 1)`, and the
  mirrored pull actions.
- **State 60:** latch and release.
- **State 46:** entry queue, including the 7.5 → 8 rounding; completed-script
  repeats, the view-edge leave up to the `480330` transition, and the latched
  end with 3.

`tests/petz/test_native_pet_states_46_56_58_60.py` (skipped unless `PETZ_GAME_DIR`
is set) pins the four descriptors and body hashes, both small bodies' call
order, the machine `+c`/`+8` bodies, the `+4a4` binding, the 1.5 constant and
the State 58 branch constants.

## Nip states

`tests/petz/native-pet-state-nip.test.mjs` checks:

- State 76 and 77 entry, update, exit and roll windows.
- The partner-state hand-offs to 0x4d, 0x4e and 0x4c.
- The `+5b0` choice, including the queued approach words.
- The `+5b8` mapping and the one-shot `+5b4`.
- The facing-away link move, on real heap pets with reference links.

`tests/petz/test_native_pet_state_nip.py` requires `PETZ_GAME_DIR`. It pins both
descriptors, the three Pet slots, five body hashes, the `+5b8` switch tables
and the call order of `+5b0`/`+5b4`.

## Lure, bedtime, tug and run-away plans

`tests/petz/native-plan-batch-i.test.mjs` drives Plans 49 `lureMouse`,
70 `putToBed`, 106 `tugOnSprite` and 76 `runAwayFromSprite` through their
owner and manager hooks. It covers:
- status and role entries;
- putToBed's Goal 74 insertion on a heap actor, with balanced frames and
  references;
- the bait, docking, bedtime-script, peer-wait and run-away branches;
- the tug's `+304` buffer-address quirk;
- each remainder tail.

It also tests the Pet lure helpers directly: the `+93c` side choice, the
`+40c` need mapping and its IsPet guard, the `+934` lair choice against the
view, and `+938` mouse states with a freed query vector.
`tests/petz/test_native_plan_batch_i.py` requires `PETZ_GAME_DIR`. It pins each
plan's name slot, body hash and phase map, plus the helper bodies, the Area
`+d0` lair accessor and the mapping constants.

## Fetch catch and drop states

`tests/petz/native-pet-states-20-26.test.mjs` covers State 20's queued
approach, every catch-flag path with exact rolls, the `RET 12` `+418` draw, the
bit-2 pickup and the end codes. It also covers State 26's toss geometry
(computed with the shared `490880` helper), the empty-mouth path and exit.
`tests/petz/test_native_pet_states_20_26.py` requires `PETZ_GAME_DIR` and pins both
descriptors, body hashes, call orders, branch constants, `4db2b0` and `47e620`.

`tests/petz/native-pet-box-catch-routes.test.mjs` adds six regressions for the
canonical Enchanted/Haunted Box `+274` callbacks in State 20 and State 81.
Four actual-dispatch cases use real Box allocations and frame processing;
the target callback is not overridden. They verify attachment/callback
continuation order, unchanged Box bytes and zero automatic stack owners.
Two route tests preserve copied/Host/unknown-table and unrelated-slot
rejection, captured-table behavior and explicit hook precedence. All six
failed at the omitted route before the narrow canonical-only port fixes.
Source tests cover the catch, toss, State 29 and State 57 call sites. Natural selection of either Box for fetch or toss
and complete browser workflows remain unverified.

## Eat and toss states

`tests/petz/native-pet-states-37-79-81.test.mjs` covers:
- State 37's eat/drink choice, mouth staging, drift and mouth-bottom endings,
  and the drinking sip limit.
- Pet `+4d8` food effects on heap trait rows, including the one-bite rounding
  floor and the attitude and maturity gates.
- The State 79 → 80 → 81 → 79 toss cycle, including the partner-latched,
  four-frame catch gate.

`tests/petz/test_native_pet_states_37_79_81.py` requires `PETZ_GAME_DIR`. It pins the
four descriptors, the body hashes, the state transitions, the RTTI type names
and the `+4d8` binding and call prefix.

## Eat, steal, ceiling and cursor-tug states

`tests/petz/native-pet-states-36-50-57.test.mjs` covers:
- State 36: entry and exit, the ball-3 attach, eating and its endings.
- State 57: the empty-handed end, the grab hand-over into state 58, and the
  release ending.
- State 50: entry queueing, the distance end, and the lift, count, alert and
  action choice.
- The `+4d4` eat sequence with its attitude match.

`tests/petz/native-pet-state57-box.test.mjs` adds three regressions for the
recovered canonical Enchanted/Haunted Box `+274` route. Both real Box
allocations run through actual State 57 dispatch without mocking that
callback; the tests verify real peer event-42 insertion/reference cleanup
and the subsequent State 58 request. The downstream state-machine callback
is observed, so this does not establish full State 58 gameplay. Copied,
Host and unknown tables and unrelated slots remain rejected; captured-table
semantics, override precedence and the no-op's unchanged Box bytes are
checked. All three failed on the missing route before the narrow port fix.
Source tests cover the state bodies/call order, Box shared callbacks,
and Plan 93/Pet `+704` entry. No natural stealing browser run is claimed.

`tests/petz/native-pet-state61.test.mjs` runs State 61 with a real
reference link, Ballz omission byte, fudgers and device controller. It covers
entry, release, yank, the completed-script rotation, and Pet `+628`.

`tests/petz/test_native_pet_states_36_50_57.py` requires `PETZ_GAME_DIR`. It pins the
four descriptors, the Pet `+4d4`/`+4d8`/`+628`/`+8d0` bindings, eight body
hashes, the call orders, and the 0.3 feedback constant.

## Thrown state

State 65 reads the numeric left edge from the canonical Shell rectangle in
both its ground clamp and flight-reflection branches. Regressions with left
edges -120 and 150 cover outside, exactly touching and inside positions,
reflected headings, double-overshoot correction, cues and stack release. The original DWORD reads at `576541`, `57654e`, `576983` and `576992`
establish the mapping. This port correction preserves the zero-origin behavior;
no additional browser throwing acceptance is claimed.

`tests/petz/native-pet-state65.test.mjs` drives State 65 through hooked Pet
virtuals:
- entry and exit order;
- the ground path, which floors against the unwritten automatic-frame point;
- the cursor press and the release throw (speed, heading remap);
- the left-wall reflection with speed decay and cues;
- the every-third-frame event `0x26` hit, with the temporary reference retired;
- the drift sway and the completion rolls;
- the cat no-op of Pet `+8cc`.

`tests/petz/test_native_pet_state65.py` (skipped without `PETZ_GAME_DIR`) pins the
descriptor, the body hash and slot set, the cue and comparison constants, the
`π`, `π/2` and `1/128` statics, and the `+8cc`/`+21c` bindings and body.

## Held state

`tests/petz/native-pet-state9.test.mjs` runs State 9 on heap pets with
every Pet virtual hooked. It covers the cursor-grab and carried entries, the
exit with and without state 10 next, the button-release drop, the drift and
follow, the completed-script counter levels, the cursor emotion added through
the emotion manager, and Pet `+75c`/`+3e4`.
`tests/petz/test_native_pet_state9.py` requires `PETZ_GAME_DIR` and pins the
descriptor, the body hash, the `rand` and link imports, the 0.8 rate, the
virtual slot set, and the `+3e4`/`+75c` bindings and hashes.

## Undispatched pet states

`tests/petz/test_native_pet_state_entries.py` (needs `PETZ_GAME_DIR`, about 7
seconds) scans every `NewState` call in the EXE and in all 392 modules. It
pins State 29's body and its two `+6b0` callers. It shows that nothing enters
States 27 and 70, and that State 85 is entered only from the frame-error
catch handler `4f3612`. See
[Undispatched states](../pets/pet-states.md#undispatched-states).

`tests/petz/native-pet-state-lean-on-ledge.test.mjs` covers State 29's
entry and exit, cue-2 grab within 70, strict ball-3 box edges, later
completions and descriptor `5bdfec` dispatch. Three additional regressions
cover the recovered Enchanted/Haunted Box `+274` route: real canonical
allocations through actual State 29 dispatch leave Box bytes unchanged and
retire stack storage; copied/Host/unknown tables and unrelated slots remain
rejected, with captured-table semantics and hook precedence preserved.
Source tests pin the State 29 callsite and both Boxes' shared `ret 4` callback.
This is source-backed dispatch coverage, not natural State 29 browser
acceptance; no natural run has reached State 29 yet.

## Unrouted pet-state virtual audit

A page error "Native pet state virtuals require
invokeUnknownNativePetStateVirtual" in a 700-update run came from
a tree taken before Pet `+68c` was routed: StateLocomote (state 3)
entry for a pet carrying a sprite (`+3ef4`) calls `+68c`. An audit of every
call into the state-virtual router, with all Pet, Cat, Dog and 32 breed tables
resolved from the original files, found no other unrouted slot, and later page runs and
3,000-update cat and dog observations (two with cursor input) met none. The audit scripts are not tracked.
`tests/petz/native-pet-state-virtuals.test.mjs` checks the named error and every
breed's `+3b8` body.

## Case phase router audit (StateSwatting contact)

A page error "Native Case phases require invokeUnknownNativeCasePhaseVirtual"
in AsianTemple came from StateSwatting (state 62) when the saved test male cat
swatted the Gold Hoop the player held for the obstacle course. The original
contact block (`579438..5794dc`) calls the swat target itself: `+298`
SetVelocity, `+1f0` SpurtFromShelf for a target in the Case shelf, then `+274`
SetUsed and `+2a8`. The hoop is `Sprite_Hoop_G1`, a ball root. Its slots import
the EXE bodies `4a89e0`, `4a9950`, `4a88f0` and `4a8ce0`. The port had sent its
`+298` through State13 to the Case phase router, which answered only the Case,
Family Room toys and picture frames.

State62 now routes `+298`, `+274` and `+2a8` for Family Room, picture frame,
starter and ball roots to their toy bodies. `+1f0` runs a port of `4a9950` for
the same roots. The Case router answers `+298` for starter, ball and
Enchanted/Haunted Box roots, which covers State26's toss of a toy held in the
mouth and `Case::Used` pushing a toy that sits in the Case. The bounce-off-shelf
plan does the same for a toy in the Case. The router's unknown error now names
the slot and table, as in "for +298 on table Toyz/Gold Hoop.toy rva 2490".
A static audit listed every caller of the router, with each slot and receiver.
Resolving the original files showed that every starter, ball and Family Room
root keeps the AlpoSprite `+298` and `+1f0` bodies (resolved with one-off scripts). Tests:
`tests/petz/native-pet-state62.test.mjs`, `tests/petz/native-case-phases.test.mjs`,
`tests/petz/native-plan-bounce-off-shelf.test.mjs` and
`tests/petz/test_native_pet_state62.py`.

The audit's open gaps are now closed. A toy in a Circus Wagon shelf or a Kitchen
cabinet cell is "in a container" for `IsSpriteInContainer1` (`4b5b60`), because
both hosts' `+10` is false. The wagon (Host type 2) and an open cabinet are weak
containers for `IsSpriteInStrongContainer1` (`4b5c00`). For a target in a weak
container, `GoalEat` and `GoalPlayWithSprite` choose plan `0x60`
(`PlanSwatSprite`), which enters State62 through `SwatSprite1` (`4f55e0`).
`FindSomethingToEat`'s second, recursive pass finds food in an open cabinet, so
the contact's container calls are reachable in the original. The wagon root
(`Circus.env` `6650`) and the cabinet root (EXE `5ba224`, `Kitchen.env` `61c0`)
import SetVelocity `4a89e0` (ordinal 6307) and SetUsed `4a88f0` (ordinal 6290).
The cabinet's own `+2a8` is `4e0530` (ordinal 5669), so a fast SetUsed plays a
cabinet shut sound. State62 now routes the container's `+298`/`+274` to these
bodies. An Enchanted or Haunted Box in the Case shelf gets `+1f0` SpurtFromShelf
`4a9950` (ordinal 6351) and `+2a8` PlayFoleySound `4a8ce0` (ordinal 5666). Its
`+274` is the module's own `ret 4` (`10002300` / `10002860`). One shared port of
`4a9950` (`spurtNativeAlpoFromShelf`) serves State62 and the cabinet's
full-cabinet refusal. That refusal needs a basket-like source (`+240`), and no
original caller supplies one for a cabinet. Tests:
`tests/petz/native-pet-state62.test.mjs` (real wagon, cabinet and boxes) and
`tests/petz/native-kitchen-cabinet.test.mjs`. On the page, a run of the
obstacle course check in the worker runtime had the player hold the Gold Hoop
beside the saved test male cat. He entered State62 aimed at the hoop and knocked
it out of the player's hand (SetGrabbing(0, pet)), and the page kept running to
a clean close.

## Scruff release position

The original grabbed update positions the pet's hold point at the cursor before
State9 runs. Held ticks then restore the scruff alignment, but the original
button-up branch skips it before State10 evaluates the landing. The resulting
jump changes the pet's apparent height and can select a longer landing script.
Read-only source checks pin Alpo's grabbed call at `4a7691`, cursor positioning
at `4a77cc`, the release jump at `508436` and skipped follow at
`508d65`–`508e48`. See [the original-game correction](../pets/bugs/original/release-shifts-the-body-before-the-landing.md).

Before the fix, releases on the upper and the lower floor were compared for a saved pig, a saved bunny, a male
cat and a male dog (saved files, before the check built its pets). Upper releases moved the pig's centre from y 451 to
710 in 34 ticks and the bunny's from y 461 to 655 in 54 ticks; the cat moved from
y 456 to 497 in 15 ticks and the dog from y 454 to 463 in 18 ticks. These are bounded
observations, not fixed durations for every landing. A more detailed
trace distinguishes the State10 branch marker
`+4b30` from script state/action fields `+302c/+3030` and records the initial
release jump and subsequent landing scripts.

The regression in `tests/petz/native-pet-state9.test.mjs` failed before the fix: the
State10 entry rectangle retained the generic grabbed position. It now checks
ordinary cursor-release alignment, unchanged forced/carried drops and zero
added RNG draws.
`tests/petz/test_native_pet_state9.py` holds the original-byte checks.

Both runtimes pass the Family Room check at 60 FPS. The pig and
the bunny complete upper and lower releases; the first State10 observation
retains the scruff-held position rather than jumping to the cursor. These runs establish the release-alignment correction;
they do not establish full resolution of the upper-floor report: the Kitchen
exposed a separate landing-selection defect (next section).

Without `--pets`, the check builds the test boar and buck for the run under its output folder; `--pets` takes other
pet files as read-only inputs, one session each:

```powershell
python -m tests.petz.check_browser_native_pet_drop_position --runtime worker --room "Family Room" --fps 60 --out <new folder>
```

## Grounded landing selection

A worker run in the Kitchen showed a
remaining upper-floor failure of the pig after scruff alignment was corrected.
The release anchor is preserved, but the first settled position is 339 pixels
below the held center. A later poll after autonomous movement understated the
initial descent. Acceptance must measure the first landing rather than a later
return toward the release point.

The original State10 comparison at `509d97`–`509db3` uses screen bottom minus
relative center Y against four times pet height. With a 718-pixel client and
height 70, the cutoff is y438; the Kitchen floor boundary at that column is y352.
The y434 release therefore qualified for the feet-landing branch despite
already being on valid floor. The DOG action 1220 calls 1076, whose raw frame
sequence 10874–10890 has cues but no explicit point-alignment or floor clamp.
The trace shows that the long descent continues after the one-tick throw drift
has stopped. See [the separate original-game correction](../pets/bugs/original/grounded-release-selects-an-airborne-landing.md).

The implementation now uses `nearBottom || above <= 0` for grounded selection.
The new unit regression was red with seven passing tests and one failure;
the corrected focused State9, State10, Alpo grabbed and dropped-pillow suites
pass all 31 tests. Four State9 and two State10 read-only original-source tests
also pass. The State10 checks pin the original comparison and branch bytes,
and decode the complete DOG 1076 leaf without running the original executable.

Deterministic WORKER Kitchen red/green acceptance is complete at 60 FPS with
the exact pig and bunny saves. The upper target is 12% into the floor region;
the lower control is 75%. The old guard, served through the harness's
`pre-ground-guard` variant, selects action 126 (`0x7e`) and fails both upper
releases: the pig descends 352 pixels and the bunny 236 pixels to the first settled
state. Both retain the corrected release anchor, isolating grounded selection
from the earlier scruff jump.

The current production variant passes all four releases, each selecting
action 125 (`0x7d`):

| Pet | Upper first-landing displacement | Lower first-landing displacement | Upper/lower release-anchor error |
| --- | --- | --- | --- |
| The pig | 65 pixels | 62 pixels | +1 / +1 pixels |
| The bunny | 73 pixels | 83 pixels | 0 / 0 pixels |

The narrow `--force-feet-eligible` hook intercepts only State10's trait 5 query.
Both RED pets already return 0 naturally, so its recorded 0 override changes
neither pet's eligibility. GREEN takes the grounded guard before that query:
no trait override is called in any of the four releases. This hook changes no
saved pet or production resource. High falls (`0x84`), shelves and above-floor
feet landings retain their separate behavior.

RED exits 1 as expected and closes both failed runs with zero native owners.
GREEN exits 0 with both pet records marked `passed` and strict native Close at
zero owners. Source, input and served-module pins remain unchanged within each
run. This establishes Kitchen WORKER
coverage alongside the earlier Family Room MAIN/WORKER release-alignment
checks; it does not claim every room or frame rate was exercised.

Reproduce GREEN with the current production source:

```powershell
python -m tests.petz.check_browser_native_pet_drop_position --runtime worker --room "Kitchen" --fps 60 --force-feet-eligible --upper-fraction .12 --out <new folder>
```

With `--state10-variant pre-ground-guard` the check serves the earlier guard for a comparison without editing
production files.

## Active user-tugging GoalManager route

`native-pet-user-tugging.js` now defaults to the real GoalManager query when the
optional `invokeNativePetUserTuggingGoalVirtual` override is absent. The tugging, GoalManager
query and EndFloorPlay tests cover it. An actual allocated manager exercises priorities 99, 100 and 101
through the real EndFloorPlay route without optional dispatch callbacks or a
null-sprite service. Only priorities 100 and above clear the tug flag and reset
its action field; priority 99 preserves both. Goal priority and temporary stack
ownership remain unchanged. Existing explicit overrides keep their precedence.

`tests/petz/check_tug_goal_browser.py` exercises synthetic `/scripts` research-UI
inputs, not this active Application branch, so it was not used as acceptance
for this fix. A live mouse-tug session interrupted by an urgent native goal
remains unclaimed. This missing-route correction belongs to the port and is
not recorded as an original-game defect.

## Bugs

- [Deep plan re-entry overflowed the JavaScript stack](../engine/bugs/port/deep-plan-re-entry-overflowed-the-stack.md) (port): Nested state re-entry overflowed the JavaScript stack.
- [A biorhythm event in the Adoption Center stopped the game](../pets/bugs/port/biorhythm-event-in-the-adoption-center-stopped-the-game.md) (port): The biorhythm router lacked +790.
- [State 10 skipped the final cat landing roll](../pets/bugs/port/state-10-skipped-the-final-cat-landing-roll.md) (port): An else-if skipped the original fallthrough.
