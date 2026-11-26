# Cursor goals and reactions

[Documentation](../../README.md) | [Pets](README.md)

Goals and plans that involve the player's cursor: cursor events, loneliness and affection, following, and the eye-contact plans.

## Cursor event reactions

`native-pet-event-dispatch.js` implements Pet+7b0 (`501460..501db1`) for cursor events47–51. Event47 retains the original held-target, floor, trait and chance gates before selecting Goal5 or28. Event49 preserves session and dependent-pet gates, the trait-derived idle interval, nearby-pet Goal50 suppression, and the Nursery-dependent Goal25/50 choice. Event50 resets the action stack before Goal24; event51 selects a nearby pet, clears the manager and constructs Goal45. Event48 has no reaction.

Temporary GoalTokens and character references use shared native storage and intrusive ownership. The selected-peer idle arms and event50 disarm their goal cleanup before normal destruction, matching the original exception states. Other arms retain their original cleanup state. Thirty event-dispatch tests cover these branches, callback capture order, priorities, real reference rings, native exception cleanup and host-failure prefixes. Three original-executable evidence tests pin the dispatch/reaction bodies, all32 breed imports, cursor switch, helper and exception tables. These are component checks; the downstream goals and plans still require sustained application coverage.

Plan42 phase20 also has an integration check with an actual Mouse, Personality and relationship matrix. It exercises native learning, Event21 insertion, notification and both reinforcement calls, records Mouse class300 once and changes the relationship value from0 to2. Temporary references and explicit object teardown return allocation ownership to the baseline. Only the final manager handoff is a bounded fixture callback, so this does not establish the complete subsequent goal transition.

## Event 17 from scenery and props

The window calls
`PushEventToAllPetz(17, window, Empty)` at `10002f56`. HandleEvents (`4ffea0`)
reads the window's adjective 17; because it is nonzero and the event is 17,
it calls the window's `+268`, AlpoSprite::GetLove (`4b2670`), which always
answers false.

Of the 612 AlpoSprite classes, 611 keep `4b2670` at `+268`; only the Music Box
has its own body (rva `12c0`, true while a love song plays). The `+268` route
answers 0 for every table in the AlpoSprite inventory
(`isNativeAlpoSpriteTable`); the Music Box arm runs first. The pet then reacts
through the existing Pet `+7a0` for event 17
([Perfume Spray and Love Potion](petting-and-cursor.md#spraying-with-the-other-bottles)). The same
route covers the other event-17 pushers: the Family Room Fire and the
Kitchen, Nursery, Salon and Wild West props.

Audit: Pet `+7a4` EventBackgroundChange (`500e90`, event 52) and `+7bc`
EventLedgesRemoved (`501f70`, event 56) are not ported. A Capstone pass over
`Petz 5.exe` and the 392 Resource modules found no push of event 52 or 56;
Petz 4 did push 52.

Tests: see [testing](../testing/rooms-kitchen-and-family-room.md#event-17-from-the-family-room-window).

## Loneliness goal and plan

Goal50 (`5422c0..542370`, descriptor`5be5c4`) selects Plan46, then Plan29 with distance, action505 and the original one-retry limit. It preserves signed phase handling and reloads the live manager after resetting its current goal. Plan46 (`55e5c0..55ea93`, descriptor`5bed28`) implements all13 switch entries: nearby-pet selection, facing, actions502/505, cursor activity, repeated calls, target references and final notification. Its temporary character reference follows the original normal and exception cleanup states.

Three focused Goal50 tests and ten Plan46 tests cover original branch/RNG boundaries, shared reference ownership, callback capture order, signed completion and failure prefixes. Original-executable checks pin both complete bodies, descriptor entries, the plan switch and exception table. Production dispatch, automatic storage and HTTP module routes are connected. Plan29 is implemented and has connected phase checks below; natural complete plan progression and a full loneliness interaction still require application coverage.

## Cursor-affection goal execution

A subsequent public 2,000-update attempt selected Goal 3 (`5be40c`). Its complete executor `536e40..536fe2` uses the original two trait checks and captured RNG import to choose Plan 83, retaining the captured Cursor in both GoalToken and PlanToken references. The fallback preserves the dog-only trait-9 check selecting Plan 107 or Plan 2. Terminal-status handling, flag publication, untouched plan fields, and failure prefixes follow the original function; no temporary owner or cleanup is invented. Nine focused tests use constructed Pet, Cursor, and GoalToken owners, including actual Personality/DataValue mapping without virtual overrides. All 42 central goal-dispatch tests pass. Original-source evidence pins the complete 419-byte executor, descriptor, inherited trait slot, cursor accessor, and RNG capture; the new browser module route is tested. This closes the reached executor boundary, not a completed 2,000-update run or coverage of every selected downstream plan.

## Connected cursor goals and follow/lonely plans

Goal28 FollowSprite (`53d960..53da44`) and Plan29 FollowSprite (`55a3e0..55a690`) use recovered native defaults. Goal28 retains the captured second target in both native references and publishes Plan29 and its three parameters. Plan29 preserves the inclusive timeout draw, locomotion/action gates, live peer-plan comparison, signed phase arithmetic, target rejection and captured final notification. Five Goal28 and six Plan29 focused tests cover these behaviors; complete original body, descriptor and switch-table pins verify their source evidence.

Goal91 SnubSprite (`54ca50..54cb2a`, table `5be8f8`) follows the same shape. It always sets `+139`. Status 0 sets `+138` and selects Plan 86 `snubSprite` (`569520`). When the goal target is not Empty (`4eace0`), it is copied into the plan reference `+48` and the goal reference `+8`. Statuses 3 and 4 finish with 5. `tests/petz/native-goal-snub-sprite.test.mjs` and `tests/petz/test_native_goal_snub_sprite.py` cover it.

Goal15 ChewOnSprite (`53ab90..53ad2b`, 410 bytes, table `5be31c`; filter `53a5d0`) captures its status before setting `+139`.
- **Status 0:** finishes with 5 when Pet `+35c` rejects the target. Otherwise it stores phase `+3c`: 0 when `+358` accepts the target, 2 when the target is the pet's `+330c`, otherwise 1. Phase 0 selects Plan 96 `swatSprite`. Phase 1 selects Plan 83 `snagHangFromSprite` only when `+39c` (`4fa790`, always 1), `+330` and Shell `+30` all hold, otherwise Plan 64 `pickUpSprite`, and clears `+68`/`+6c`. Phase 2 selects Plan 16 `chewOnSprite` (`556850`, table `5beb28`), which is not yet recovered.
- **Status 3:** below phase 2, it resets the manager's current goal to 0 and reruns manager `+14`. Otherwise it calls `+3a0(10, 666)` and finishes with 5.
- **Status 4:** finishes on `+358` or `+364`. Otherwise it increments `+134` and retries through the manager until the count exceeds 3.
Goal dispatch also routes Pet `+330`, `+364` and `+39c` to their recovered bodies.

Goal14 ChaseSprite (`53a420..53a571`, 338 bytes, table `5be330`; filter `539f10`) captures its status before setting `+139`.
- **Status 0:** selects Plan 15. When the goal target is not Empty (`4eace0`), it copies the target into the plan reference `+48` and the goal reference `+8`. It then stores the low byte of Pet `+26c(+14)` in `+68`.
- **Status 3:** finishes with 5.
- **Status 4:** finishes on `+358` or `+364`. Otherwise it increments `+134`; while the count is 3 or less, it resets the manager's current goal to 0, clears `+3c` and reruns manager `+14`. A count above 3 finishes with 5.
Goal dispatch also routes Pet `+26c` to the target-type body.

Plan15 chaseSprite (`556550..5567d3`, table `5beb38`, constructor `556510` using name slot `6510c8`) has no automatic frame; a direct thirteen-entry table at `5567d4` covers phases 0..12.
- **Status 0:** becomes 1. It jumps through manager `+68` to phase 0 when `+26c(target)` holds and `+28` is 1, otherwise to phase 4.
- **Phase 0:** posts event 34 to the target's own `+790` with Empty and the pet, looks at the target (`+6c0`), then requests action 463 through `+6e0(463, 0, target, +24, 1)`.
- **Phase 1:** reads the target's current goal through its own manager `+c`. When it is goal 81, it stands up (`+84(1, 5)`) and jumps to phase 4.
- **Phase 2:** returns to phase 0 while `+40` is 5 or less, otherwise fails through manager `+58`.
- **Phase 4:** resets locomotion (`+740`), stores `+3d68=32`, `+3d72=1`, `+3d74=1` and `+3d80=25`, approaches the target (`+6b8`) and requests action 97 (`+8b8`).
- **Phase 8:** repeats action 463 and, while the saved plan ID still matches, looks at the target again.
- **Phase 9:** fails when `+314(target)` is below `+28`.
- **Phase 12:** releases the current goal's target to Empty (`+8a8(target, Empty, 1, 0)`) and completes through manager `+54`.
- **Tail:** runs only while the saved plan ID matches. A signed phase%4 of 1 fails on `+358`; 2 finishes with status 5 through `+50`; 3 fails; negative remainders do nothing.

Twenty smaller goal executes are connected inline in goal dispatch. Each
reads its status before writing `+139`, and statuses 3 and 4 finish with 5
unless noted. Status 0 publishes the plan in `+44`. Names come from each
constructor's name slot.

| Table | Execute | Goal | `+139`/`+138` | Status 0 |
| --- | --- | --- | --- | --- |
| `5be240`, `5be768` | `559cd0` | exploreOceanWaves, postMating | untouched | `RET 8`; nothing changes |
| `5be290` | `53bfb0` | digUpSprite | 1 / – | Plan 21, `+68=0` |
| `5be2a4` | `53ba40` | defendToy | 1 / 1 | Plan 20 |
| `5be7f4` | `548a40` | rollOnGround | 1 / 1 | Plan 73 |
| `5be808` | `548f80` | runAround | 1 / 1 | Plan 74 |
| `5be984` | `54e5b0` | sunYourself | 1 / 1 | Plan 95 |
| `5be9fc` | `550b00` | watchClouds | 1 / 1 | Plan 108 |
| `5be1dc` | `53e6a0` | goToOpenFullscreenArea | 1 / – | Plan 33, `+68/+6c` from `+28/+2c` |
| `5be844` | `549d10` | scarePet | 1 / 1 | Plan 77, `+68` from `+28` |
| `5be22c` | `53cfd0` | fierceInfant | 0 / 1 | Plan 28, `+68/+6c/+70` from `+28` |
| `5be90c` | `54cb80` | sprayed | 0 / 1 | Plan 88, `+68/+6c` from `+28/+2c` |
| `5be8e4` | `54c580` | sniffSprite | 1 / – | Plan 85 |
| `5be9ac` | `54f260` | suckleSprite | 0 / – | Plan 94 |
| `5be380` | `538620` | carryPet | 0 / – | Plan 10, `+68/+6c` from `+28/+2c`, `+70=0` |
| `5be650` | `543270` | metascript | 1 / – | Plan 53, `+68..+70` from `+28..+30`. Status 3/4 marks the manager's current goal (`+c`), not the token, with 5 |
| `5be718` | `545080` | painted | 0 / 1 | An infant (Pet `+47c`, age < 6) finishes with 5; otherwise Plan 63 |
| `5be484` | `53f350` | greetNewSpecies | 1 / 1 | `+3a0(-1, 666)`, then Plan 53 with `+68=399`, `+6c=1`, `+70=0` |
| `5be704` | `544fa0` | nurse | 0 / 0 | Raises the current goal's `+38` to at least 100; Plan 62, `+68 = !+47c` |
| `5be2f4` | `53b1a0` | climbWall | 0 / – | Plan 18, `+68` from `+28`. Status 4 finishes when `+28` is nonzero; otherwise it retries through manager `+c`/`+14` while `+134` is 3 or less |

Goal dispatch routes Pet `+47c` to the goal-pause infant check. Plans 21,
62 and 10 are dispatched below. Plans 18, 63, 74, 85 and 95, and plans 28, 73,
88, 94 and 108, are dispatched below. Plans 20,
33, 53 and 77 are dispatched. A run that selects a goal whose plan is not yet
dispatched stops at plan dispatch instead of goal dispatch.

A second batch of 18 goal executes is connected through a table of inline
bodies in goal dispatch. `+139` is written before the status is examined.
"Retry" means the current goal's `+34` is set to 0 and manager `+14` reruns.
Statuses 3 and 4 finish with 5 unless the table says otherwise.

| Table | Execute | Goal | Status 0 | Notes |
| --- | --- | --- | --- | --- |
| `5be2cc` | `53b5b0` | comfortPet | Plan 19 | Pet `+920` pairing is checked on both sides. Both or neither finishes with 5; otherwise `+68` is this pet's answer |
| `5be664` | `5435b0` | mothering | Plan 54, plan `+58` ← `+24` | `+6c=432`; `+68` is −2 when `rand%100 ≥ 50`, else 0 |
| `5be59c` | `542010` | jumpThroughHoop | Plan 43, plan `+48` ← `+14` | Finishes unless Pet `+330` accepts the target; does nothing while `+3c` is set |
| `5be678` | `543940` | motheringGroom | Plan 54, plan `+58` ← `+24` | `+68=−2`, `+6c=433` |
| `5be6dc` | `544b40` | nipAtPet | `+3c`=0: `+3a0(−1,666)`, then Pet `+808(token,20,27,60)` (the tug approach `5516f0`); `+3c`=1: Plan 60 with `+68=+28` | Status 3 retries once |
| `5be880` | `54ab50` | sinkDrink | `+3a0(−1,666)`, Plan 5, plan `+48` ← Empty, `+68=0` | |
| `5be7e0` | `5485c0` | rideOnSprite | Plan 96 when `+134` is set, else 72 | Status 4 finishes on `+134` or a held target (`+33c`); otherwise a 50% roll sets `+134`, then retry |
| `5be740` | `545990` | playFetch | Plan 96 when `+358` accepts the target, else 65 | `+35c` finishes. Status 3 retries while `+3c` is 0 |
| `5be3a8` | `537c70` | bringToyInShame | Plan 7 when the pet holds the target (`+330c`), else Plan 64 with `+68=+6c=0` | `+358`/`+330` finish. Status 3 retries while `+3c` is 0 |
| `5be448` | `5364a0` | actNeglected | Plan 0, both plan references ← cursor | |
| `5be7cc` | `547e30` | reactToYesNo | With `+28` set: Plan 53, action 403. Otherwise `+3a0(rand2(10,20),666)`, Plan 88, action 510. `+3c`=1: Plan 25 | Status 4 marks the manager's current goal 5. Status 3 retries once with `+28` set |
| `5be77c` | `546b40` | propUsed | Plan 34 with both references, `+68=1`, `+6c=+3e04/2` | Statuses 3 and 4 mark the current goal 5 |
| `5be6c8` | `5448b0` | newbornWriggle | `+3bc`, Plan 53, action 429 when age ≤ 0 or `rand%100 ≥ 2×age`. Otherwise a 25% roll picks Plan 59, else action 42 | The age bound `575010` is a constant 0 |
| `5bea10` | `551290` | watchObject | `+3c`=0: Plan 34, `+6c=2×+3e04`, `+70=1`. `+3c`=1: look (`+6c0`), Plan 53, action 462 | The retry writes `[manager+14]+34` directly |
| `5be45c` | `53e730` | goToSprite | Plan 34 with both references, `+68=1`, `+70=1` | `+6c` is `+28`, or `+3e04/2` when `+28` is 0 or −1. Statuses 3 and 4 mark the current goal 5 |
| `5be920` | `54d1c0` | spraySprite | Plan 96 (target accepted by `+358`), 89 (held), else 83 or 64 | 83 requires `+39c`, `+330` and Shell `+30`. Status 3 retries while `+3c` is below 2 |
| `5be998` | `54ea30` | switchSprite | Plan 96, 97 (held), else 83 or 64 | `+35c`, statuses 3 and 4 write `[manager+14]+34` directly |
| `5be68c` | `543a20` | mountSprite | Plan 55; a non-Empty peer replaces plan `+48` and goal `+8` | When `+26c` accepts the target and the target's current goal is 60 with a matching `+28`, `+28` toggles. `+68=+28` |

Goal dispatch also routes Pet `+808` (`5516f0`), `+3bc` (`4b7510`), `+920`
(`57f9b0`), `+33c` (`4b5f20`) and `+6c0` (`4f4a30`) to their recovered bodies.
Every plan these goals select is dispatched: Plan 55 mountSprite, Plan 65
playFetch, Plans 0, 7, 19, 43 and 54, and Plans 59, 60, 89 and 97 (see below).

## Cursor emotional goal and Plan 25 connection

The original-resource cursor component exercises Event 50 through the default cursor-reaction body, Goal 24 Emotional, and Plan 25 (`559410..559724`). The writable test male cat fixture first runs ten live updates, then supplies the event and explicit plan phases 0, 4, and 8. Phase 0 uses the real GoalManager jump and recursively re-enters the central dispatcher at phase 4; action 515 and the normal goal notification/completion use existing native defaults. The original fixture's subsequent disposal and failure/retry ownership checks pass. This is connected component evidence, not naturally timed emotional gameplay coverage.

Seven focused Plan 25 regressions cover captured arguments and goal ownership, random gates, signed phase handling, replacement guards, propagated failures, and the actual angry-eye Fudger child. Original executable evidence pins the complete body, phase tables, descriptor, and all 32 breed imports of that child. Validation: `tests/petz/native-plan-emotional.test.mjs`, `tests/petz/test_native_plan_emotional.py`, and `tests/petz/native-pet-cursor-reaction-original.test.mjs`.

OnLedge State 48 calls GoalManager `+0x5c(3)`. The shared manager dispatcher executes the complete 18-byte `51bb30` body: store the first goal's embedded plan status at `+0x74`, then reload the manager's live table and invoke `+0x14`. Component tests include actual GoalManager/token storage aliasing, captured-token/live-table ordering, and native/host failure prefixes; the exact body and slot are source-pinned. A public single-pet session reaches this call in ordinary play (at tick 1,263 of one session, across two actor owners).

## Cursor-affection and paired eye-contact plans

Plan 2 (`552a40..552df5`, descriptor `5bec08`) and Plan 4
(`553320..55374f`, descriptor `5bebe8`) use the central plan dispatcher and
application-owned automatic storage. Plan 2 retains cursor references, movement
snapshots, timing limits and shared random draws. Plan 4 retains paired goal
insertion, reciprocal target ownership and synchronization with the peer's
live plan. Its 332-byte frame places the temporary GoalToken at offset 12;
the two by-value reference arguments use a separate 32-byte temporary.

Fourteen focused Node tests and three executable-evidence tests cover the
complete bodies, phase tables, ownership, evaluation order and native failure
cleanup. The existing 42 central goal/plan regressions also pass.

An original-resource test male cat check selects Plan 2 through Goal 3 and exercises
eleven explicit phases using actual native children and the original cursor.
The resulting 59,148-byte save reloads into fresh owners with matching
relationship, genome and ancestry bytes. Disposal and allocation-failure/retry
checks pass with the original file unchanged. This is bounded component
integration; it does not establish naturally timed completion of the interaction.

## Bugs

- [Opening the Family Room window with a pet out stopped the game](bugs/port/opening-the-family-room-window-stopped-the-game.md) (port): The pet event dispatch answered GetLove only for a few classes.
