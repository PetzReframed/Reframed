# Pets with each other

[Documentation](../../README.md) | [Pets](README.md)

Social approach, peer reactions and associations, grooming, gifts, cat fights, flirting and the periodic relationship update between two pets.

## Saved-pet Case interaction and social approach

The original saved test male cat completes the writable 500-update Family Room
regression, saves through the native Case command, and reloads fresh owners.
The installation's original pet file remains unchanged. This is a bounded
native integration result; longer play and main-page input/save validation
have separate coverage.

Case depth handling composes the recovered age, relationship, Area floor,
velocity, and sound helpers. Pet alignment `51e2f0..51e405` retires its owning
Case reference before reading the pet center, preserves the live side reload,
and uses the original strict facing thresholds (96 and 32). Signed minimum
integer negation retains x86 wraparound. The alignment consumes four arguments
but only the supplied feet Y affects its calculation. Movement sound uses the
original 88-byte automatic frame: the retired Case geometry reference at
offset `0x1c` becomes the 20-byte sound result, preserving its previous bytes
until the actual sound implementation writes them.

Goal33, TugOnSprite (`53f1d0..53f2fd`), uses real relationship queries and
pairing checks before choosing its action pair. Its coordination and approach
helpers (`551640..5516e7`, `5516f0..551764`) preserve simultaneous-initiator
resolution, live manager reloads, and event delivery to the captured peer.
Plan30 (`55a6f0..55af77`) retains all original phase-table entries, signed
phase remainders, reference ownership, and utility target movement. Its
screen-side test captures the comparison before the RNG callback. Original
byte-only AND operations deliberately yield actions 468 or 266; those values
are not widened into unsigned-byte arithmetic. The phase that turns toward the
peer calls Pet `+0x6c0` (`55ae54`). Every original Pet table maps that slot to
`4f4a30`, which forwards to its own `+0xdc` gaze with `(1, target, 0, 2500, 0)`.
The plan's owner dispatch routes it through the shared alert-action `look`, the
same route used by Lonely and Nudged. Phase 52 then calls Pet `+0x63c`
(`4f3900`, shared by all three Pet tables) with the peer, `plan+0x2c`, the
selected action and `1`. It retargets the `+4b10` sprite reference, stores
`+3c8c`, `+4b30` and the byte `+3c90`, calls `+84(0, 5)` through the live table,
and enters state 71. The owner dispatch also reaches the recovered Pet bodies
for every other Pet slot Plan30 calls:
- `+f8`: model-ball point.
- `+26c`: target type.
- `+3c8` (`4b7590`): sets aim targets `+6e8` and `+630` to 30, and `+858` and
  `+7a0` to -40.
- `+8f4`: mate point.
- `+3ac`, `+3e0` and `+68c`.

Original plan descriptors 0..31 use vtables at `0x5bec28 - id * 0x10`.
Plan 30 is at `0x5bea48`; plan 13 at `0x5beb58`; plan 8 at `0x5beba8`. Slot 1 is
`execute`. That linear layout only holds for 0..31. For any plan ID, the constructor
loads its name from slot `0x651088 + (id + 1) * 4` (`mov eax, [slot]`), then stores
its vtable with `mov [esi], vtable`. Plan 86 `snubSprite` (constructor `5694e0`,
slot `6511e4`) is at `0x5befa8`. The `[esp+0x54]` values near `RegisterPlan`
(`50bf60`) calls are exception-handling states, not plan IDs.

State 71 (descriptor `5bdedc`, constructor `4fad50`, execute `4fadf0..4fb1a9`)
keeps the pet watching that target.
- **Entry:** clears `+3ea0`, `+4b6c` and `+4b68`, snapshots `+31f8` into `+3c94`,
  gazes at `+4b1c`, and requests action `+4b30`. **Exit:** calls `+600`.
- **Each update:** checks that the `+328` rectangle lies strictly inside the Shell
  view and that `+31f8` is unchanged. Mode 0 latches when the target's state
  `+3d04` equals `+3c8c`. Mode 1 (`+3c90` set) compares the target's current
  goal `+44`. After latching, a mismatch, or a target in state 71, ends the goal
  with 4. In mode 1, a latched plan other than 55 ends it with 3.
- **Script:** a pending pet script (`+4a0`) returns early.
- **Expected state 70:** uses the rounded distance between the target's model
  ball 18 and the pet's ball 10. Under 30, it moves the `+4adc` utility target to
  the target's ball and gazes at it, and queues action 522 when no layered frames
  remain. Otherwise, it gazes at the target. Both set `+303c` to 4, as expected
  state 76 also does.
- **Completed scripts:** each one repeats action `+4b30`. More than ten repeats
  ends the goal with 4.

State 64 (descriptor `5bf5fc`, execute `575cc0..575e59`, entered by Plan 88
`sprayed` through Pet `+648`):
- **Entry:** disables the goal manager (`+2c(0)`), resets with `+84(2, 5)` and
  `+bc`, clears `+4b68`, gazes at `+4b1c` and requests action `+4b30`.
- **Exit:** re-enables a disabled manager, then calls Pet `+5c4` (`4d6020` →
  `46dfa0`), which zeroes the `+c` + `+8` per-ball fuzz cells `+1da70`.
- **Fuzz ramp (`+4b88` set):** counts 0..8 write fuzz to every ball through
  `46df60`, except type 19/20 balls and clothing-masked balls. The value is
  `trunc(n*3.3333333)` up to count 3, then `10 - trunc((n-3)*1.6666666)` (float32
  constants at `5bf608`). Count 9 resets the fuzz on every update without
  advancing.
- **Pause and completion:** count 5 also pauses with `+3a0(100, 666)`. A
  completed script re-enables the manager.

State 66 (descriptor `5bf614`, execute `575f00..575fc9`, entered by Plan 63
`painted` through Pet `+644`) requests action 377 when `+4912` is set and 378
otherwise. With `+4912` set, each update resets with `+84(0, 5)` and repeats
action 377. Each completed script increments `+4b68` and requests action 378;
the third ends the goal with 3. Exit does nothing.

State 67 `suckle` (descriptor `5bf6b4`, execute `578240..57870a`), entered by
Plan 94 `suckleSprite` through Pet `+708`, is dispatched
(`web/petz/native-pet-state67.js`).
- **Entry:** links the mother through the `+4a80` reference (`+4a8c`). Sets her
  `+3ca0` to the infant and `+3ca4` to 3, points her `+3b7c` at the infant, and
  sets her `+3b8c` to 2. Hides the infant's model ball 19 and the mother's
  ball 3 through Ballz `456ff0`, which writes omission byte
  `content+0x35cc+ball = (flag == 0)`. Then looks at the cursor (`+6c0`), clears
  `+4b68`, and requests action 431 for an infant or 280 otherwise (`+4b30`).
- **Exit:** clears those mother fields and the reference. Unless the requested
  next state (`stateMachine+8`, read through `48fe80`) is 68, it calls the
  mother's `+2a8` (`519180`, a bare `ret 8`) and shows both balls again. Then it
  resets fudgers `+578`, `+630` and `+6e8` (`469b80`); an infant also calls `+3bc`.
- **The "mother" is the Milk Bottle.** The suckle filter (`54ebc0`) accepts
  only a first target whose adjective 2 is 18, which only the Milk Bottle
  module sets, with the cursor as the second target. See
  [the Milk Bottle and suckling](../world/toys-in-the-port.md#the-milk-bottle-and-suckling).
- **Each update:** reads the target's `+308`. On the bottle that is EdibleSprite
  `GetHandDistFromPetMouth` (`4ed620`): the mouse point's truncated distance
  from the pet's drink ball. A Pet's own `+308` (`535400`) would be
  `sprintf(66b360, "%d", infant)` returning the buffer address 6,730,592, so
  both comparisons would always pass; the earlier reading assumed that target.
  The port routes the bottle's `+308` to the EdibleSprite body.
  - A non-infant whose `+4b30` is not 0x119 runs the nursing setup: `+84(1,5)`,
    aim rate 100 on `+1e0` (`469c90`), two `+90` script-queue words carrying the
    cursor ID and position, action 0x119, and the mother's `+2a8(0, -1)`.
  - A distance over 100 ends the goal with 4.
- **Then:** when the cursor lets go of the bottle (`+330`), a cat with Shell
  `+30` set takes it in her mouth (`+394`) and enters State 68 (below); a dog,
  an infant or a closed Shell ends with 4. Otherwise the completed-script loop, which uses `rand()`-based weaning chances via
  `+72c`, `+414` and Pet `+4d8` (now routed to `native-pet-eat-food.js`).
  Plan 94's `+304` is the bottle's `GetToyDistFromPetMouth` (`4ed570`).

State 5 (descriptor `5bf160`, execute `527150..527760`) is entered by Plan 62
`nurse` through Pet `+674`. Its constructor (`5270ef`) is inlined and registered
between locomotion (`5bf170`) and turn (`5bf150`); the port dispatches it by
descriptor (`web/petz/native-pet-state5.js`). It keeps the nursing mother facing a
window around her target, the `+3dd4` peer.
- **Entry:** clears `+3dc0`, `+4b8a`, `+4b94` and `+3e20`. From the target's
  points for her own model balls 16 (lowered by 10), 6 and 8, it computes the
  window `+4b8c`/`+4b90` as `NormalizeAngle(+37c + 0x80)` (signed −128..127).
  It narrows the window by 20, or widens it by 20 when the `+4b2c` partner's
  `+4b8c` is −5. A heading (`+374`) past either edge picks turn action 0x22 with
  aim step −2, or 0x21 with +2. When `+3d8` says the pet is within 5 of the
  target point, it steps 3 away on each axis through her own `+38`. With no turn
  chosen, a `rand` roll picks 0x21 or 0x22 evenly.
- **Exit:** `+d8(0)` clears the `+3368` reference.
- **Each update:**
  - A completed script ends the goal with 3 when `+4b8a` is set. Otherwise it
    re-checks the window (no narrowing), re-separates from ball 16 (a literal
    index here), repeats the turn action and calls `+54c`.
  - While `+4b94` is set, every fourth update a 70% roll sets the head fudger
    `+1e0` (`setFudgerNow`, `469b20`) to the heading plus `+4b94`. Inside the
    window this clears `+4b94` and sets `+4b8a`.
  - Every update re-separates from ball 16 on every fourth update with a 60%
    roll, or sets `+4b8a` when not close, and increments `+3e20`.

State 22 (constructor `4fc431`, descriptor `5bdf6c`, execute `4fc4d0..4fc71c`)
is entered by Plan 10 `carryPet` through Pet `+660` (`web/petz/native-pet-state22.js`).
It holds the carrying pet on the carried peer at `+4b1c`.
- **Entry:** stores the peer's model-ball-2 point in `+3ca8`/`+3cac`. On a
  Case shelf (`+350`) where the two pets' `+354(…, 1)` sides differ, it only
  requests action 1. Otherwise it stores the anchor 20 higher in
  `+4b70`/`+4b74`, queues primary `04` with its ball 3 and that point through the
  variadic `+90`, and requests action 69.
- **Each update:** ends the goal with 4 once `+3d8` reports the peer's ball 2
  more than 15 from the stored point. After a pending-script check, while live
  bit 0 of `+3068` is set (`47e620`), it shifts its own `+328` rectangle by the
  anchor-minus-ball-3 offset and applies it with `+2c` (`4a8040`). A completed
  script ends the goal with 4 for the action-1 path, otherwise 3.

## A pet picking up another pet

Plan 10 is not the only way one pet lifts another. Both pickup states have a
branch for a pet target (`+26c`): State 18 (`4fb880`,
`web/petz/native-pet-state-pickup.js`) and State 24 (`StatePickUpSprite`,
`4fcc20`, `web/petz/native-pet-state-pickup-sprite.js`). Each attaches the pet
with `+394(target, ball, 0, action, 0, 1, 0)` and records it with
`SetPetIAmCarrying` (`+738`, `4f5d20`). The action is 0x24 when the target's
species adjective (`+18c(1)`) is 0, a cat, and 0x36 otherwise.

The only size check is in State 24: a dependent newborn (`+138`) refuses a
target whose weight adjective (`+18c(8)`) is 30 or more. Nothing sets a pet's
weight adjective, so it keeps the constructor's −1, and a puppy may lift an
adult cat.

A dog reaches these states through its play goal (`GoalPlayWithSprite`,
`546230`) when the goal's target is a pet. The goal's filter (`545ac0`) has no
pet check. Two events name a pet as the target: event 21, which a pet's
investigate plan sends itself about what it investigated (`55d6f0`), and event
4, which goes to every pet when the player shakes a held sprite (`4cefd0`).
With the target not held by the cursor, the goal chooses
[Plan 9 `captureSprite`](plans.md#plan-9-capturesprite-during-dog-play) on a
draw of 25 or more, otherwise a swat (Plan 96) unless the target is on a
ledge. The capture then picks the pet up in one of these states.

## BattEyes, the opposite corner and InBasket

Goal4 BattEyes (`537150..5371db`, descriptor`5be3f8`) selects Plan4, queries the other pet's current goal and toggles a matching mode before copying all three plan arguments. It preserves flag138, captured status and callback/failure ordering. Component tests, central registry dispatch and complete original-body evidence cover it. Plan4's larger paired sequence is a separate executor.

Plan92's Pet virtual `+548` (`528960..528b14`) chooses the viewport corner opposite the target using the original separate relative-point calls, strict midpoint comparisons, six Shell accesses and signed half-size offsets. A null target consumes two shared chance draws. Seven tests cover all quadrants, inline Shell storage, legacy rectangle alias capture, live table changes, output ordering and native/host failure prefixes. Complete-body evidence and all 32 original breed imports confirm the target.

Plan40 InBasket (`55cdb0..55d076`) covers the original five explicit phases,
container/holder gates, eight-byte point storage, retained locomotion target,
notification and signed phase completion. Its Pet+360 and +694 defaults preserve
the parent containment query, goal priority100, target ownership and byte-gated
selection of states39/40/41. Ten focused tests cover these transitions, captured
reference values, actual reference rings and failure ownership. Full-body,
switch-map and all32-breed virtual-slot evidence pass. An original test male cat
component check reaches Goal45 and selects Plan40 against the actual Case;
complete basket state execution remains an integration requirement.

A pet that leaves through the Door and is readmitted can carry learned relationship
records of variable length, so departure validation does not assume the original
file length; the exact SHA, native decoding and the independent Editor checks stay
mandatory (see [long public persistence scenarios](../engine/saving.md#long-public-persistence-scenarios)).
## Swatting and paired grooming

State 62 is the original `StateSwatting`, identified through executable RTTI
rather than the stale state-name string-table index. Its complete body
`578bb0..579923`, action tables, 288-byte frame and reference cleanup scopes
are recovered. The `+614` distance and `+618` action-category helpers use the
original projected paw, target bounds and Case overlap. The original CRT selects
53-bit FPU precision; the recovered threshold products use matching binary64
arithmetic. Focused tests cover both species' action tables, shared randomness,
contact geometry, target movement and native failure ownership. Independent
source review checked capture order and the temporary-reference cleanup points.

An original test male cat component check enters this state against the original
pillow (ID 102), obtains distance 378 and category 2 through actual native
helpers, and completes continuation, save/disposal and recovery checks. This
bounded check does not establish a complete naturally timed swat. Unsupported
target virtuals remain explicit when reached. The recovered cursor movement
helper `45f250..45f302` preserves original mode gates and USER32 ordering;
its pointer warp pulls the game's view of the pointer
([the pulled pointer](petting-and-cursor.md#the-pulled-pointer-setcursorpos-and-clipcursor)).

Goal 39 GroomOther (`53fe00..53fe40`), shared paired coordination `551770`,
Plan 50 MaltoScript (`55f560..55f63f`) and State 2 StateMaltoscript
(`504e10..50514a`) are connected to central dispatch. An original test male cat/Alley Cat
component check exercises both initiator and follower action selection
(341/342 and 342/341), retained peer ownership and actual State 2 entry with
balanced native temporary storage. State 2 tests include peer synchronization,
the 140-update timeout, completion acknowledgement and event-17 trait/timestamp
writes. This is component integration, distinct from autonomous paired grooming
and its persisted outcomes in the public page.

Social-pair initialization `575400..5755b3` retains its self-target no-RNG
branch, 16-way role selection, mixed-species query order, learning and live GUID
lookup. Personality pair writing (`5308a0`, `5314c0`) updates the selected pair
or appends a 36-byte tail row, preserving native capacity/pointer/count
publication and allocation-failure behavior. An original test male cat test grows
one row to two, preserves the existing row and reloads a 59,181-byte save with
identical serialized relationship data. Native cleanup, retry and unchanged
original-file checks pass. The test's explicit metadata write is not an
observed autonomous relationship change.

Evidence: `native-state62-original.test.mjs`,
`native-goal-groom-other-original.test.mjs`,
`native-personality-pair-writing-original.test.mjs`, and the corresponding
focused state, plan, social-pair, setter and complete-executable-body tests.

## Idle-with-pet paired actions

Goal 44 `idleWithPet` (`540f20..540fbc`, descriptor `5be54c`) draws one of the
five original paired actions and delegates to Pet `+804` with chance 20. Its
shared random draw remains unconditional, including statuses where the
coordinator only finishes or retries. The existing coordinator selects Plan 30
for social approach and Plan 50 for paired actions, preserving initiator and
responder roles. Four regressions, complete-body/table/helper evidence and
independent review pass.

The original test male cat component check explicitly selects the approach and paired
phases, exercises actual goal/plan dispatch into State 2, and verifies compatible
relationship serialization/reload and actor teardown. It does not replace the
natural peer-relationship outcome test.

## Social-goal executors and gift-plan boundary

The fixed paired-goal executors for BondWithBuddy (6), LickNoses (49), LoveEyes
(53), Showoff (84) and SniffPet (89) call the existing Pet `+804` coordinator
with their exact original action pairs and chances. Showoff uniquely leaves
`flag139` unchanged. DealWithEnemy (20) preserves its three-way random selection;
AdultAndChildTogether (2) preserves the captured peer, species-dependent redraw,
orientation-dependent pair order and live table reload. Their complete native
bodies, descriptor slots and shared children have independent source review.
Node tests cover the paired goals, Goal30 and their dispatch; Python
checks cover source bodies and the complete served import graph.

Goal 30 `givingGiftsTogether` (`53e590..53e64a`, descriptor `5be1f0`) has its own
phase handling. Approach uses Plan 30 with chance 20, event 28 and distance 31;
its next phase selects Plan 31 `givingGifts`, not the generic paired Plan 50.
The original test male cat component check verifies both explicitly selected phases,
actual reference ownership, compatible relationship serialization/reload and
actor teardown.

Plan 31 (`5bea38`, `55b040..55b7c0`) contains 1,920 bytes of native code,
24 phase handlers, a jump table and phase map, and both pets' SpriteReference
vectors. Its implementation and component evidence are described below. Merely
selecting it is not proof of completed gift giving.

## Gift-giving plan execution

Plan 31 implements the complete original body and all 73 phase-map entries,
including its 24 distinct handlers, shared random draws, manager notifications,
gift selection, approach, pickup, carrying and presentation. Its 28-byte scratch
projection contains three eight-byte points and a reused four-byte incoming
argument cell. Persistent reference vectors remain owned by the pets. Append
preserves reserve/count/construct/target-read order and partial failure state;
initial cleanup captures the original vector bounds before destroying rows.
Peer capture during completion and the original phase54 vector index remain
source-exact.

Node checks and executable evidence checks cover it. The original-resource fixture: actual
Goal30 selects Plan31, an explicitly selected phase32 appends the room pillow to
both pets' owning vectors and invokes native action507, then compatible save and
independent reload preserve relationship bytes. Actor teardown and recovery
checks pass. These checks
establish component behavior and ownership; a naturally completed gift exchange
or changed peer relationship surviving public reload remains unverified.

## Solo gift delivery and hanging-object plans

Goal29 `giveGiftSolo` (`5be204`, `53e1e0..53e416`, 566 bytes) selects
swatting, pickup or snagging, carrying a gift to a target, and nose-pushing.
Its complete implementation preserves target checks, the shared-RNG retry,
live manager reloads and intrusive references in its embedded plan. Shell mode
is a native pointer: both null and numeric zero select the ordinary pickup path.

| Component | Original executor | Runtime coverage |
| --- | --- | --- |
| Plan6 `bringSpriteToSprite` | `553f50..55416c`, 540 bytes | Pickup, approach, held-object checks, drop, target action and completion. |
| Plan69 `pushWithNose` | `564bf0..565032`, 1,090 bytes | Approach, docking, nose action, moving-target checks, retries and completion; 36-byte automatic frame with one temporary reference. |
| Plan83 `snagHangFromSprite` | `568a50..568c25`, 469 bytes | Approach, stalking, snag-pounce entry and completion. |
| State33 `SnagPouncing` | `4f73a0..4f750e`, 366 bytes | Original point/script setup, animation completion, pickup-safety check and State34 selection; 12-byte automatic frame. |
| State34 `SnagHanging` | `4f75b0..4f7916`, 870 bytes | Hanging, cursor bounds, pickup/release, native device-rate changes, frame-driven retries and cleanup; 28-byte automatic frame. |

These executors and Goal29 have focused regressions, complete-body source
checks and independent review. The snag entry at Pet+700 is verified against
all three base tables and all 32 original breed import/export bindings.

Original-resource component scenarios exercise actual Goal29 selection with a
held brush, Plan6 movement/drop, Plan69 approach/docking/actions and Plan83
approach/stalking/States33–34 entry and exit. State34 also runs the original
240-byte cursor-positioning body and 36-byte ball-diameter calculation with
actual actor resources. A bounded scenario then completes 40 ordinary world
updates, 40 pet updates and 40 State34 executions before explicit exit; the
state remains active throughout. Its floor-play cleanup uses the recovered Pet+620
(`57cf70`, 67 bytes) and GoalManager+2c (`51bf10`, 73 bytes). The Plan6 test covers the original
locomotion rule: carrying on mouth ball20 releases the brush when walking starts;
carrying on eligible ball3 preserves it until the plan's drop phase. State3 now
routes that release through the existing native attachment implementation.
The native drop animation publishes event3 after 19 world frames. Independent
relationship serialization/reload, balanced temporary storage and outer actor
teardown pass. These are explicit component phases, not proof of a naturally
completed gift exchange, nose push or hanging interaction.

Tests: `tests/petz/native-plan-snag-original.test.mjs` and the original-resource
component scenarios above.

## Natural two-pet sessions

Unforced sessions of two pets on the public page select these paths by
themselves. Recorded so far: cursor-affection Goal3/Plan2 phase1 on both pets;
Goal4 BattEyes and Plan92's `+548`; IdleWithPet with the Plan30 approach; the
saved female cat selecting Goal29 and reaching pickup Plan64 phase13/State24
while the test male cat has Goal53/Plan30 phase1; both flirt goals (80 and 13)
at tick 1,008; circleTogether phase5 on both pets. None of these sessions has
recorded a numeric relationship change, so a changed relationship that
survives a public save and reload is not established; see
[natural two-pet observation](../testing/pets-together.md#natural-two-pet-observation).
These sessions were run before the fix of
[social goals that ignored the partner relationship](bugs/port/social-goals-ignored-the-partner-relationship.md):
the two pets had no courtship relationship, so their flirt goals came from that bug.

Pet `+240`, which the basket candidate filter asks of a pet, has the complete
original body `4b2670..4b2673` (`xor al,al; ret`); all three base tables and
all 32 breed bindings select it. Known pets follow that false-return predicate
while special and unknown target tables retain their own dispatch; component
and source regressions cover it.

## Peer reactions and departure associations

The complete peer reaction `502a20..503536` (2,838 bytes) preserves the mandatory
information query, self-target and unsigned event gates, native event table and
all reaction arms. Events46 and38 insert Goals1 and65; events39–41 conditionally
insert Goals106/11. Event4 updates the captured-peer flag. Event1 independently
evaluates its two live pair/priority branches, inserts Goal24 when appropriate,
and rewrites departing-sprite associations only in the original Shell mode.
Event43 conditionally inserts Emotion8 with two owning peer references; event44
inserts the negative-reaction Goal24. Temporary argument, GoalToken, PlanToken
and EmotionToken cleanup preserves captured links and exception-state order.

`native-personality-peer-departure.js` implements the complete wrapper
`52fac0..52fb4b` and matrix rewrite `531d40..53206f`.
`native-relationship-identity-rows.js` supplies identifier copy/comparison,
index-vector ownership, row growth, deep copy, retirement and compaction. UUID
and short identifier both participate in matching. Missing anonymous rows are
constructed with independent ownership. The one intentional departure from the
original is the duplicate-category merge: the original adds pool indexes and
can corrupt unrelated entries. The correction merges bounded association
values while preserving indexes and timestamps. Original instructions, a
concrete test male cat reproduction and regression coverage are recorded in
[its bug page](bugs/original/forgetting-a-sprite-corrupts-association-indexes.md).

The original-resource event test uses the test male cat and a real Alley peer, actual
information/trait decisions, intrusive references and selected events4/43/1.
Event43 inserts Emotion8 after 14 attempts with the fixture's untouched shared
RNG. Its actual pair value1 and Shell mode2 mean event1 selects neither Goal24
nor association rewriting in that scenario. A separate original-save regression
removes the actual test male cat key1001, verifies unchanged anonymous indexes and
corrected values, then independently reads the compatible 59,118-byte save.
Both fixtures verify teardown and unchanged original files.

Goal1 `5365c0..5365f0` and Plan1 `5527c0..5529d6` implement adoption-kit faceoff
selection, approach, look/action and shared-RNG phases. Plan1 uses 12 bytes of
automatic storage. Goal65 `544c50..544c87` and Plan61 `561bc0..561db0` implement
nudged responses, exact directional boundaries, cat-specific branching and
completion with existing native child operations. Goal65/Plan61 require no
automatic provider. Original-resource tests select Plan1 phases0/4/8 and Plan61
phases0/4, verify real references and actions609/492/496, then save, independently
reload and retire owners. These tests establish selected component behavior,
not complete autonomous faceoff or nudging outcomes.

Goals11/106 (`538800..53894a`, `551520..551636`) implement the original cat-fight
and wrestling goal arbitration. Plan3 AmbushPet (`552e90..553275`), Plan11
CatFight (`5558b0..555aad`) and Plan109 WrestlePet (`56d9f0..56dbf4`) preserve
original phase tables, reference ownership, peer events and manager ordering.
Their entry virtuals select real native states. Plan3 uses 20 bytes of automatic
storage; Plans11/109 need none. Full-body source tests and independent review
cover the executors and entry wrappers.

State21 (`4fc150..4fc42d`, descriptor `5bdf5c`) supplies ambush docking. It
captures peer geometry, applies shelf and heading rules, queues the original
alignment/actions, monitors target movement and script status, shifts drawing
bounds on animation event0, and resets the angle Fudger on exit. Its 40-byte
automatic layout includes the reused owner argument/status cell. The signed
axis-distance predicate `4b7780..4b77b5` preserves inclusive boundaries and
32-bit negation overflow; all 32 breed bindings select that body.

Wrestling States73/74 (`581fa0..582332`, `5823e0..5826b8`) implement paired
attachment, animation choices, peer-state synchronization, shared random draws,
turning, bounds checks and cleanup. The recovered Pet helpers `62c`, `638` and
`630` preserve end-of-interaction cleanup and attack/response selection. The
state bodies use 20 bytes of automatic storage. State75 WrestleSwitch
(`582760..5829f3`) and State78 NipToWrestle (`52f230..52f4dc`) supply the switch
and nip transitions back to States73/74, using 4 and 20 automatic bytes
respectively. Their partner-response helper `582c00..582c45` preserves all
three action mappings and the original no-op diagnostic/default return.
Cat-fight States82/83/84 have their own implementations described below;
complete combat outcomes are not established by component coverage.

A public session of 1,000 world updates with two pets passes without a missing
handler; its relationship-outcome assertion fails, as it should, because no
numeric peer value changes (see the section on natural sessions above).

Original-resource ambush coverage uses actual test male cat and Alley resources.
Plan3 phases0/4 use native movement. At phase8 the actual frame79 differs from
mapped frame146, so the original gate selects phase28/action41 and advances to
phase29; the fixture does not change the frame to force docking. A separate
selected Pet+650 invocation retains the real peer and enters State21. Its
actual layer mismatch selects action1, followed by the real body and explicit
exit. Independent relationship save/readback, temporary-storage balance and
actor retirement pass. This covers the accepted gate outcome and selected
state path, not a completed autonomous ambush.

The original combat component test selects Goals11/106 and verifies Plan11/109
selection, inserts peer event40 with real intrusive references, then pairs
actual Pet+724 entries. Real state-machine updates execute both State73/74
entry bodies, producing actions228/229 and live paired-state flags. The
resulting save passes independent native relationship readback and actor
retirement. Cat-fight States82/83 are outside this test. Tests:
`tests/petz/native-plan-ambush-original.test.mjs` and
`tests/petz/native-plan-peer-combat-original.test.mjs`.

`tests/petz/native-pet-wrestle-transitions-original.test.mjs` reaches both State75
and State78 executors with original test male cat/Alley Cat resources and real paired
references. Native frame130 does not match State75's subtype gates, so action229
is retained. State78 follows its responder entry and animation gate. The test
checks temporary storage, independent compatible save/readback and teardown;
it does not force a subtype, animation result, random draw or completed switch.

A separate selected-pair continuation passes 60 ordinary world updates with
60 pet updates for each owner after six normal room-admission updates. The
initiator leaves State73 at update5; the responder remains State74. This
establishes bounded execution, persistence and cleanup after selected entry,
not 60 updates of completed or sustained wrestling. 

`tests/petz/native-goal-wrestle-owned-original.test.mjs` inserts Goal106 through the
actual manager insertion body and destroys the temporary source token. The
manager owns the copied goal and peer references throughout ordinary updates.
After normal entrance, native processing selects Plan3 at update10 and reaches
its phase9/State21 by update60. A target reaction selects Goal47/Plan42 at
update85. The run completes 200 world updates and 200 updates per pet, then
passes independent compatible save/readback and teardown. No goal phase, frame,
script result, random draw or responder outcome is forced after the initiating
goal selection. This establishes manager-owned approach and interruption;
Plan109 and wrestling States73/74/75/78 are not reached in that scenario.

The strict regression asserts the ordered approach, docking and interruption
path, actual animation events and exactly 200 updates per pet; docking first appears at update58.

## Cat-fight states

`native-pet-state-cat-fight-initiator.js` implements State82
(`4f97c0..4f9b84`, 964 bytes). It retains the paired attachment, native action
selection, captured table/RNG ordering, partner-state synchronization, turn
state and rectangle checks. The inclusive viewport edges and native counter
and chance predicates determine continuation, role exchange or State84.
Automatic storage is 52 bytes, including the reused incoming argument.

`native-pet-state-cat-fight-response.js` implements State83
(`4f9c30..4fa2b1`, 1,665 bytes) with 148 automatic bytes. It preserves the
captured peer, response handshake, held-object release, animation status and
role exchange. Its object search uses the original combined bounds, half-open
point membership, captured query count and live vector storage. Case objects
use actual Case references, Host-to-sprite and Area casts, scene movement,
16-byte velocity output and 20-byte sound output. The object's six-argument
attachment call differs from the paired pet's five-argument attachment call.
Reference unions, normal/inline retirement and exception cleanup preserve
original ownership. Host casts project the candidate host's actual owner.

`native-pet-state-cat-fight-end.js` implements State84
(`4fa360..4fa425`, 197 bytes). Entry detaches, resets stack and layers, selects
action273, resets layer0, then chooses sound32 or24 from the shared RNG. The
sound table is captured before that draw. Exit and completed animation call
the original cat-fight cleanup. The animation result reuses a 4-byte incoming
argument cell; no separate local result is invented.

`native-pet-cat-fight-helpers.js` supplies `+4c0` (`4fa430..4fa493`), `+4c8`
(`4fa4a0..4fa4d1`) and `+4c4` (`4fa4e0..4fa52a`). Cleanup
captures the actor table before clearing flag4998, uses that same table for
the held-object and pet-type checks, and optionally resets and completes the
live plan. Attack selection uses the original modulo101 probabilities;
response selection consumes the partner's flag before mapping actions267–269
to270–272. Full-body tests verify these helpers through all 32 breed bindings.

Node tests cover the combined states, goals and plans, and
executable-source and served-import checks cover all three state
bodies, the shared helpers and State83's reference/vector unwind paths.

The original-resource cat-fight fixture completes selected paired States82/83,
matching attack/response actions, explicit State84 cleanup, compatible
save/readback and outer teardown. The separate manager-owned Goal11 fixture
permits all subsequent native choices across 200 ordinary updates per pet.
It reaches Plan3/State21, then Goal47/Plan42 interrupts the approach at update85.
These outcomes establish selected execution and owned approach/interruption;
they do not establish a completed autonomous fight.

Event destruction `4cfc70..4cfc8e` retires the queued event's embedded references
before the flags-bit0 allocation release. Vector entries are projected as native
event rows so their ownership links remain accessible through teardown. Both
the selected cat-fight teardown and focused failure-prefix regressions pass.

## Flirt chase and retreat

Goals13 `chaseFlirt` (`539e30..539eb5`) and80 `runawayFlirt`
(`549120..5491a5`) select Plans14 and75 respectively. Each preserves the
original partner-role comparison, live role publication and status completion;
their interruption flags differ as in the original bodies.

Plan14 (`5561d0..5564c2`, 754 bytes) preserves all 21 phase slots, partner
Plan75 and phase16/32 gates, retained target, shared random movement choice,
actions470/471/506 and plan completion. Its saved identifier occupies the
reused four-byte incoming argument, including the reload after locomotion.
Port addition: where it asks whether the partner runs Goal80 (phases 9, 17
and 18), a partner running Behavior Options' Play Chase With Buddy counts too
([Affinity Goals](affinity.md#the-goals)); that extra test reads the goal
registry only and is reached only when the goal is not 80. Run Away Flirt's
Execute takes the index it compares with as a parameter, 80 by default.

Plan75 (`566130..5667a5`, 1,653 bytes) preserves all 45 phase slots, 348 bytes
of native automatic storage and the temporary by-value sprite references.
The initiating role constructs Goal13 with real owner references, inserts it
through the partner's manager, and retires the temporary token using native
normal and exception cleanup. Its four retreat phases preserve distinct
reference operations, counters, reset ordering and live coordinate reads.
Pet `+544` (`528820..52895e`, 318 bytes) supplies the viewport return point
using original bounds, margin50, actor dimensions and gate predicates.
The shared locomotion virtuals also answer Pet `+68c` (`4f4270`), which forwards
a look request as `+dc(1, target, 0, 2500, 1)`. Pet `+758` (`4f6480`) looks at
`+3de4` through `+68c` and retargets the three aim fudgers `+408`, `+4c0` (`0x2a`)
and `+578`, then calls `+3d0`. All three Pet tables bind both helpers.
`tests/petz/test_native_pet_look_forward.py` pins those bodies.
`tests/petz/native-pet-locomotion-virtuals.test.mjs` checks the call order.

The complete bodies, dispatch tables and applicable breed bindings have source
checks and independent review. Central descriptor tests verify both goal/plan
pairs and the automatic-storage provider signatures. These checks establish
implementation coverage; autonomous interaction and public persistence are
validated separately.

Plan66 `playWithCapturedSprite` (`5647b0..56491b`, 363 bytes) is also connected.
It preserves the held-ball check, mapped pickup ball, action parameters,
peer references and native completion. Seven focused regressions and a complete
source-body check pass; this is component coverage of Goal70's selected plan.

The original-resource flirt composition passes real manager-owned Goal80
activation and actual partner Goal13/Plan14 insertion. Its bounded selected
retreat and viewport-return phases use native defaults, followed by compatible
save/readback and teardown.
The initiating goal and later retreat phases are selected by the fixture;
autonomous flirt completion remains a separate requirement.

A strict manager-owned Goal80 continuation also passes 200 ordinary updates per
pet. It establishes reciprocal Goal13/Plan14 ownership and later phase5/phase9
progression before compatible save/readback and teardown.

## Looking at a partner

Goal52 `lookAtLover` (`542450..5424d6`, 134 bytes) queries the partner and
resolves equal roles on every execution, before capturing status and publishing
the plan role. It selects Plan48 on entry and completes statuses3/4. This differs
from Goals13/80, whose peer-role handling is restricted to entry.

Plan48 (`55ec20..55eed9`, 697 bytes) preserves the 13-slot phase map and 328
native automatic bytes. The initiating role constructs an actual reciprocal
Goal52 with two owning actor references, inserts it into the captured partner
manager and jumps to phase8. The captured actor table precedes the shared RNG
choice27/1. The plan synchronizes against the partner's live plan, uses the
original strict four-unit timeout, and requests action470 with the peer in both
target positions. Normal temporary-token retirement retains the original inline
reference cleanup; native exception cleanup follows its separate scope.

The strict original-resource regression selects the initial manager-owned
Goal52 once, then runs 200 ordinary updates per pet. It reaches both actual
Goal52/Plan48 owners at update10 and synchronized action470 at11. Native
Goal47 interrupts the initiating pet at118; the partner selects Goal33 at154.
Compatible independent save/readback, stack balance and teardown pass.
This establishes owned
pairing and subsequent native interruption, not natural initial selection or
numeric relationship change.

Social completion notification is optional for Plans14/75/48. Native Pet+8a8
(`57a750`) rejects two null targets, then its optional branch uses Pet+2b8(95):
the shared shifted random sample modulo100 below95 skips reinforcement. A
passing completion reaches the implemented personality/matrix path, updating
eligible goal and target-only category20000 values with signed clamping and
timestamps. Ordinary goal interruption does not itself execute these completion
handlers. Consequently a selected social interaction does not guarantee a numeric
relationship change. Existing public traces do not record each notification's
gate outcome and cannot attribute every unchanged value to that gate.

Plans48/75/81 distinguish normal temporary-goal retirement from native exception
cleanup. The exception body `4d2690..4d2752` publishes each typed reference table
before its base-table transition, retains captured links where the original does,
and reloads the D0 link inside its separate detach helper. Cleanup failures leave
the native failure prefix intact. Normal retirement disarms the exception scope
before destruction. Regression tests cover intermediate table stores, callback
mutation and cleanup failure; the complete bodies and handler tables are pinned.

Goal87 `sleepTogether` (`54bab0..54baf3`, 67 bytes) selects Plan81 and copies its
two explicit parameters after capturing them. It leaves the plan's initialized
third parameter untouched. Plan81 (`568150..5687ff`, 1,711 bytes) preserves its
57 phase slots, 360 automatic bytes, native event36/37 path and separate direct
reciprocal-goal mode. Pet helpers +3d0 (`4b7610..4b7649`) and +3e0
(`4b7800..4b78b8`) use existing native aim smoothing, point translation and
projection operations. Turning State23 (`4fca70..4fcb79`, 265 bytes) queues the
original angle commands, chooses action69/70 through the native area/trick/RNG
gates and reports completion3/4 from the live target-angle comparison. Exit
resets the original stack fudger. Its animation status reuses the incoming
four-byte actor argument.

The manager-owned original Goal87 fixture completes 200 ordinary updates per
pet with the initialized third plan parameter `-1`. It reaches turning State23
at update82 and action446 at105, then passes compatible independent save/readback
and teardown. No later phase, script result or random draw is forced. The
partner selects other native goals; completed paired sleep is not established.

## Periodic peer relationships

Pet+59c (`52a630..52ab6c`, 1,340 bytes) is connected to the biorhythm update
through `native-pet-peer-relationship-update.js`. Its 112-byte automatic frame
preserves reciprocal timestamps, temporary-pair selection/clearing, mode-specific
time and family gates, and the four actual trait setters. Relationship helpers
at `52a110..52a630` preserve signed destiny digits, live shell counts, physiology,
parent GUID comparisons, the original ancestry-pointer sibling comparison and
area-dependent delays. Temporary-pair writes (`5308d0..53093d`) and clearing
(`530940..53099c`) update only an existing row; they do not insert a missing pair.
Explicit host overrides retain precedence over these defaults.

Component coverage of the connected update is distinct from a
natural numeric relationship change surviving public save/reload.

Behavior Options > Affinity Goals (port addition) can lift parts of this update: courtship between two pets of one
sex or of two kinds, courtship while pregnant or raising young, and courtship that does not fade. It can also let the
base pair of the first meeting change after paired goals and fights. Its rules are off to begin with
([Affinity Goals](affinity.md#the-rules)).

## Reaction to an unfamiliar target

Pet unfamiliar-target reaction `+7d8` (`5037f0..503b3d`) uses its original shell gate, owner trait/chance calls and dependent WORD sentinel. The timid branch constructs Goal81 with priority75 or98; the other branch queries Goal47 at priority75/98/99 and replaces an absent or weaker target, with event20 forcing replacement. Both branches use owning reference arguments, actual GoalToken construction and manager insertion, then retire temporary goal/plan references. Captured virtual tables and target reloads preserve callback mutation order. The original 0x28c automatic frame and native exception cleanup are tested separately from host failures. Event-dispatch, manager-query and trait-mapping tests cover it; original evidence pins the complete body, unwind entries and all 32 breed imports. Play reaches this reaction after a Door departure and Carrying Case readmission.

## Bugs

- [A fighting pet disappeared](bugs/port/a-fighting-pet-disappeared.md) (port). A combat attachment left the responder out of the draw.
- [Forgetting a sprite corrupts association indexes](bugs/original/forgetting-a-sprite-corrupts-association-indexes.md) (original game): Moving a departed peer's associations to the anonymous key corrupts the index list.
- [Social goals ignored the partner relationship requirement](bugs/port/social-goals-ignored-the-partner-relationship.md) (port): The minimum relationship type was read from the wrong word, so nearly any pair could flirt; fixed.
