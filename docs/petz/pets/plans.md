# Plans

[Documentation](../../README.md) | [Pets](README.md)

The original plans that carry out a goal, described plan by plan with the routine addresses, the states they push and the port's coverage.

## Greeting and navigation plans

Goal36 `greetUser` (`53f420..53f54c`) publishes the cursor-targeted Plan34,
then retries once with Plan53. Its mode-dependent actions are 600 and 398;
the latter depends on the original byte-only `AND CL` retaining the upper
register bytes. Reference replacement, callback ordering, manager reloads,
and failure prefixes have regression coverage.

Plan34 `goToSprite` (`55bcc0..55c1d2`) retains the original phase tables,
target references, viewport checks, docking offsets, shared random draws,
completion, and native locomotion entry. Nine focused tests and two source
checks cover the body and all original breed forwarding slots. Offscreen
Area removal remains an explicit child boundary where its implementation
is not yet available.

## Plan 9 captureSprite during dog play

The dog natural-mating observation reached Plan 9 `captureSprite` (descriptor `5beb98`, execute `554ac0..554ee1`) at update 13,199. Its byte map (`554f0c`, 49 entries) selects phases 0, 4, 7, 8, 36, 40, 43, 44 and 48 through `554ee4`; every other phase goes straight to the automatic tail. `web/petz/native-plan-capture-sprite.js` follows the body with pickUpSprite's owner and manager virtual routes, because every slot it calls is one that Plan 64 already covers:

- **First execution:** sets status 1, calls `+36c(target)`, then abandons (`+58`) when the target's `+18c(8)` is exactly 100.
- **Phase 0:** a target on a ledge (`+367c`) needs `+18c(1)==1` and `+72c(pet,8)` of at least 12 (`4db210` returns 12). The ledge is then retained in plan `+c0`. A raised ledge byte `+28` jumps to phase 36. Otherwise the plan resets locomotion (`+740`) and draws one `rand`. It writes `+3da4=1`, `+3d68=64` and `+3d6c=2`, sets `+3d70` when `(rand>>2)%100<10`, and locomotes to the target (`+6b8`).
- **Phases 36, 40, 43 and 44:** the same as Plan 64, except that phase 36 leaves `+4c` unchanged. Phases 8 and 48 complete the goal (`+8a8`, then `+54`), and phase 7 returns to phase 0.
- **Tail:** applies only while the plan ID is unchanged. In phases with `%4==1` it abandons when `+358` is set or the target has a holder other than this pet. `%4==2` publishes status 5 (`+50`), and `%4==3` abandons.

Automatic storage is 16 bytes, two POINTs (`getNativeCaptureSpritePlanStackBytes`). Evidence: `tests/petz/test_native_plan_capture_sprite.py` (descriptor, both tables, body hash, call order and constants). Behaviour: `tests/petz/native-plan-capture-sprite.test.mjs`.

## Plan 64 pickUpSprite: the blended pickup and the docked one

`PlanPickUpSprite::Execute` (`562960`) attaches a toy by one of three routes.
Phase 0 resets locomotion and walks to the target (`+6b8`). While that runs
(phase 1), `PetSprite::CheckForBlendAlign` (`5294a0`) tries the pickup ahead
of time. When the pet is within 75 of the target's projected point and faces
it within 32 angle units, it saves the script state, resets the stack
(`+84(1,5)`), pushes the transition to the pickup posture, pops the script to
its end, measures the mouth ball (`+3cb0`) against the projected point and
restores the state. A result under 30 sets `+3d88`, and phase 1 goes to
phase 4 once `+324(target)` is 0: `+3c74` is set and `+64c` enters State 18,
which plays that same transition and attaches the toy at its cue. A
locomotion that ends without the blend goes through phase 2: a pet that may
pounce (`+398`) from more than 5 away takes phase 16 (`+6e8`, State 32), every
other case phase 8 (`+654`, State 19, docking), and phase 12 or 20 then
attaches the toy in State 24.

The transition carries the pet's motion with it: a running cat slides about
90 pixels before the pickup posture, a walking one about 2. So which route a
pickup takes depends on what the pet was doing when the plan began, and a toy
at the mouth of a running pet is not one the blend can reach.
`tests/petz/native-family-room-interaction-original.test.mjs` covers the three
routes with a cat and the Brush: a forced phase 4 with the Brush where the
prediction ends, and an initiated plan that walks and pounces in Dogz mode
and docks in Catz and Petz modes, where the cat enters the room at a run.

## Plans 0, 7, 19, 43 and 54

Each is its own module (`web/petz/native-plan-act-neglected.js`,
`native-plan-bring-toy-in-shame.js`, `native-plan-comfort-pet.js`,
`native-plan-jump-through-hoop.js`, `native-plan-mothering.js`). Owner calls
fall back to Plan 29 `followSprite`, and manager calls to Plan 64. Each keeps
the saved-plan-ID guard and a signed phase%4 tail.
- **Plan 0 `actNeglected`** (`5bec28`, `5525b0..552774`; explicit compares, no
  table):
  - **Phase 0:** calls `+3c4`, then reads the absolute `+374` angle. Below 96
    it jumps to phase 4; otherwise it requests action 66 or 67 on a 50% roll.
  - **Phase 4:** copies banner record 16 or 17 (`490a00` parity) from the
    cursor's (`4b3c80` → `66a240`) `+3650` records into the shared 576-byte
    banner `647d28`, then requests action 501.
  - **Phase 8:** completes.
  - **Tail:** the remainder-1 test runs before the saved-ID check. When
    `+72c(self, 7)` is below PetzInfo `+1c`, it calls `+84(0,5)` and completes.
- **Plan 7 `bringToyInShame`** (`5bebb8`, `5541e0..55435c`, map `554374`):
  - **Phase 0:** approaches the cursor, with locomotion fields `+3d70`, `+3d5c`,
    `+3d80 = 0x16` and `+3db8 = 0x70`, then calls `+3c4`.
  - **Phases 4, 8 and 12:** `+678(0x4e, 0)` with `+4c = 8`; action 500; and
    completion.
  - **Tail (remainder 1):** fails on `+358`.
- **Plan 19 `comfortPet`** (`5beaf8`, `557670..557981`, map `5579b4`, 12
  handlers over phases 0..52):
  - **Status 0 with role 0:** posts event 31 to the peer's `+790` (Empty, self)
    and jumps to phase 40.
  - **Phases:**
    - Phases 0 and 8 call `+720(peer, 1, 0)`, and phase 48 calls
      `+720(peer, 504, 0)`.
    - Phase 4 approaches at half `+3e04`.
    - Phases 40 and 44 request actions 1 and 481.
    - Phase 45 stands up and jumps to phase 48 when `+314(peer)` is below
      `+3e04`; phase 46 jumps to 44.
    - Phases 2, 10 and 50 take 50% branches.
    - Phases 12 and 52 complete.
  - **Tail (remainder 1):** fails when the peer is held, is in the Case or has
    `+3e0c` set. Outside phases 37..43 it also fails when the peer's current
    goal plan ID differs.
- **Plan 43 `jumpThroughHoop`** (`5becf8`, `55df50..55e3eb`, map `55e414`):
  - **Phase 2:** stores the target point in `+70`/`+74`.
  - **Phase 4:** aims `+20c8` at 100 (`setFudgerNow`). By the sign of `+374` it
    sets `+3c80` to ±64 with a `rand2(-10, 10)` jitter and picks ball 10 or 22.
    It then places the utility sprite 25 below the target and turns toward it.
  - **Phase 5:** while the target hasn't moved it continues. Otherwise it
    retries phase 0 on a 30% roll (at most three times) and jumps to phase 16
    otherwise.
  - **Phases 8 and 9:** attach `+3b7c` with `+3b8c` 2/1 and 1/2 respectively,
    by whether `+3c80` is 64. Phase 8 also requests action 526; phase 9 waits
    for two retries.
  - **Tail (remainder 1):** fails unless `+330` accepts the target.
- **Plan 54 `mothering`** (`5beda8`, `5606c0..560a79`, map `560a9c`):
  - **Phase 0:** points `+3dd8` at the peer and approaches it.
  - **Phases 1 and 5:** after more than 10 tries, a `+410(2,3,8)` chance
    completes the plan.
  - **Phase 4:** pauses with `+3a0(-1, 666)` and reads the peer's mate point
    (`+8f4`). `+374` cleans only the peer, so `+3e0` receives the pre-pushed
    `(0, role or 10, 0)` after the point and angle. The utility sprite goes to
    that stand point.
  - **Phase 8:** a role −2 nurse attaches `+3b7c` with code 3 beside the peer's
    ball 16 (±15 by side, `+3c80` = ±40). Other roles use
    `rand2(120, 136)`. Both then set `+3c70 = 20` and turn toward ball 29.
  - **Phases 11, 12 and 16:** jump to phase 0, request action 432, and complete.
  - **Tail (remainder 1):** completes once `+3c` exceeds 10.

`tests/petz/native-plan-batch-e.test.mjs` and `tests/petz/test_native_plan_batch_e.py`
cover these plans. Every Pet slot they call is routed: `+3c4` to the state
virtuals, `+330`/`+f8` to Case z-sort, `+3e0` to sleep-together geometry and
`+8f4` to the mate point.

## Plan 55 mountSprite

Plan 55 `mountSprite` (table `5bedb8`; the constructor at `560ab0` reads name
slot `651168`) is reconstructed in full (`560af0..5613d7`). It uses 21 targets
at `5613d8` and the byte map `56142c` for phases 0..48; index 20 is the shared
tail. The target is plan `+14`.
- **Status 0:** a non-pet target (`+26c` false) jumps to phase 20 when its
  own `+18c(8)` is at least 100, otherwise the plan fails. A pet target with
  `+28 == 0` jumps to phase 40.
- **Phase 0:** posts event 25 to the target's `+790`, resets locomotion and
  rolls `+3d70` (50%, only while the plan counter `+3c` is 0). It then sets
  `+3dac = −+3e04` and `+3d68 = 32`, and approaches the target.
- **Phases 1, 4, 5, 6 and 11:** time-out after 10 counts, look (`+720`), and the
  target-state checks. The target's `+728` state 71 jumps to phase 8; state 69,
  or more than three tries, fails.
- **Phases 8 and 12:** call Pet `+650` (state 21, action `+4b30`) or `+6c8`
  (state 69). Both are implemented in this module.
- **Phase 20:** snapshots the target's `+328` rectangle inflated by 15 into
  plan `+a0..+ac`. It places the `+4aec` utility sprite 10 left of the target
  point at the rectangle's bottom; on the shelf, when the target is the Case
  and more than 200 wide, it adds `rand2(−100, 100)` to x. It then approaches
  the utility sprite with `+3d68 = 64`.
- **Phase 24:** a temporary character reference passed to `+424` finds a pet.
  If that pet's current goal already runs this plan, the plan jumps to phase 32.
  Otherwise the pet boards the target (`+3b7c`/`+3b8c`, ball 6, `+3c80 = 0x80`,
  `+3c70 = 10`, `+654`).
- **Phase 28:** action 376.
- **Phase 40:** a hand-off through Pet `+63c` into State 71, which watches for
  state 55 with action 373.
- **Phase 44:** action 375 when the `+410(3, 100, 0)` trait chance passes and
  `+18c(1) == 1`, otherwise 374. It then looks at the target.
- **Remainder-1 tail:** a pet target fails when held, in the Case or with
  `+3e0c` set. A non-pet target fails once its live rectangle leaves the phase-20
  snapshot, after `+84(0, 5)`.
- **Endings:** phases 16, 32 and 48 release the goal target and complete.

`tests/petz/native-plan-batch-g.test.mjs` and `tests/petz/test_native_plan_batch_g.py`
cover it.

Plan 65 `playFetch` (table `5bee58`, execute `563500..564653`, name slot
`651190`) is reconstructed in
[`native-plan-play-fetch.js`](../../../web/petz/native-plan-play-fetch.js).
The byte map at `564710` sends phases 0..`0x52` to 46 handlers at `564654`.
Index 46, and every phase past `0x52`, is the shared tail. The target is
plan `+14` and the fetch partner, often the cursor, is plan `+24`. The body
loads CRT `rand` (`5a73a8`) once into a register. Every draw is
`(rand >> 2) % 100`.

- **Status 0:**
  - Fails on a null target or a target whose `+18c(8)` is 100.
  - Rolls the byte `+6d` (20%, and only when `+18c(1)` is 1). `+6d` enables the
    follow-the-partner branch.
  - Looks at the target, then jumps to phase 12 when Pet `+334(target, partner)`
    rejects the pair.
- **Throw (phases 4 and 28):** action `0x25a` without Shell `+30`; otherwise
  `0x1d2` or `0x1d3`, depending on Pet `+488`, the young-age check.
  - Phase 28 first snapshots the target point into `+70/+74`.
  - It then plays `0x1df` on a 20% roll, or picks between the throw action
    and 3 through `490a00`.
- **Chase and retrieve (phases 12, 13, 16, 64):**
  - Phase 12 approaches the target, but jumps to phase 56 for a full
    (`+18c(0x22) >= 50`) live target.
  - Phase 13 follows a locomotion lead (`+3d8c`) to phase 16, where `+6fc`
    enters state 20 with that lead.
  - Phase 64 reads two `+97c` history points and leads through `+3dc` with
    kind 7. It then enters `+6fc(target, 0x39)`.
- **Return (phases 20, 24, 40, 44, 56, 61):**
  - Phase 20 approaches the partner. Phase 24 drops the toy, with `+678(0x4e, 0)`
    for the cursor partner and `+710(0x50)` (state 26) otherwise.
  - Phase 40 walks to the partner's opposite corner (`+548`).
  - Phase 56 walks to `rand2` inside the Shell view inset by twice `+3e04`, or
    to its centre when that inset inverts, then looks at the target.
  - Phase 61 stands up to phase 64 when the pet is close to and below the
    target and is playing `+8b4(0xb)`.
- **Waiting (phases 26, 30, 33):**
  - Phase 26 snapshots both points into `+80..+8c` for the `+6d` branch.
  - Phase 30 posts event 24 to a pet partner and retries phase 28 twice. It
    then uses the `+410(2, 25, 75)` chance to jump to phase 72.
  - Phase 33 restarts at phase 0 when the target moved. It settles when the
    partner's point matches the snapshot or its `+314` is at least 200 (a 5%
    roll then ends at phase 72). Otherwise it picks phase 36 or 40.
- **Phase 29:** checks a moved target's holder. It continues only when the
  holder's current goal plan (`+378`, `4b60a0`) is `0x41`, which is playFetch
  itself; otherwise it fails.
- **Endings:** phases 18, 26 and 66 release on the `+410(2, 3, 8)` chance once
  `+3c` passes 15. Phase 72 always releases.
- **Tail:** gated on the saved plan ID. The signed remainder is computed as in
  the original, so a negative phase does nothing; remainder 1 fails on `+358`,
  2 finishes with status 5, and 3 fails.

New Pet routes in the module:
- `+334` (`4b5750`): uses `+330` for the cursor partner, otherwise `+338`
  (`4b5790`, holder accepted by `+26c`/`+270` and its `+100` is the target).
- `+378`: copies another pet's current-goal fields.
- State entries: `+6fc` (`4f5410`, state 20, `+84(1,5)`), `+710` (`4f5650`,
  state 26) and `+6e8` (`4f50f0`, state 32).

Existing bodies route Pet `+32c`, `+488`, `+548`, `+6d8`, `+6c0`, `+330`,
`+8b4`, `+8b8`, `+8c4` and `+97c`/`+3dc`. A slot probe of every Pet slot the
body calls reaches no unknown hook.
`tests/petz/native-plan-play-fetch.test.mjs` and `tests/petz/test_native_plan_play_fetch.py`
cover it.

A third batch of 16 goal executes is in
[`native-goal-batch-3.js`](../../../web/petz/native-goal-batch-3.js).
Goal dispatch maps each descriptor table to its body and passes in its own
owner and manager routing. The status is read before `+139` is written.
"Retry" sets the current goal's `+34` to 0 and reruns manager `+14`.

Most of these goals share an acquire pattern:

1. Pet `+35c` rejects the target and finishes with 5.
2. Otherwise Pet `+358` selects phase 0 (Plan 96, swat).
3. A target the pet is not holding (`+330c`) selects phase 1. Plan 83 (snag)
   is chosen when `+39c`, `+330(target)` and Shell `+30` all hold, otherwise
   Plan 64 (pick up).
4. A target the pet already holds selects the goal's own plan.

| Table | Execute | Goal | Status 0 |
| --- | --- | --- | --- |
| `5be614` | `542b10` | lureMouse | Phases 0..3: Plan 49 (`+68` 0), 96, 83/64, 49 (`+68` 1). Phase 0 is kept until a retry raises it to 1. Status 3 restarts its own token. |
| `5be9c0` | `54f880` | tossSpriteWithPet | Sets `+138`. Acquires only when `+28` is set, otherwise goes straight to Plan 98 with `+68 = +28`. |
| `5be3bc` | `537af0` | bringSpriteToSprite | Acquire, then Plan 6. |
| `5be9e8` | `5505d0` | tugOnSprite | Uses the `+33c` holder: no holder means Plan 64 with `+68` 1; held by the pet means Plan 106 (sets `+138`); held by another means `+28` 0. Status 4 retries only if the cursor holds the target. |
| `5be7b8` | `547c70` | reactToSound | Clears `+139`. Pauses with `+3a0(rand2(5,10), 666)`. A `+410(10,10,50)` chance moves to phase 1: look at the target (`+6c0`), then plan `+28`. Otherwise Plan 71 (`+68` = 401 if `+2c` is set, else `+28`). Phase 2 or more at status 0 runs the status-3 body. Status 4 marks the current goal 5. |
| `5be4d4` | `53fbb0` | groomCapturedSprite | Sets `+138`. Phases 0..2: Plan 10, 35 (action 405) or 10, each copying the second target into plan `+58`. |
| `5be7a4` | `547970` | putToBed | Sets `+138`. Plan 96, Plan 10 (carry the second target), or Plan 70 when `+28` is 0 or Pet `+73c` already equals the second target. |
| `5be790` | `5471d0` | pushWithNose | Plan 69. Plan `+48` is the second target unless it is Empty, otherwise the goal target. Plan `+58` is the second target. |
| `5be510` | `540530` | hoardSprites | Phase 0 sets both the plan and goal references to Pet `+940`. Plans 96, 83/64, 39 and 36. Status 3 at phase 3 may switch to 4 (a cat with a 25% roll); a 10% roll at phase 4 finishes. |
| `5be524` | `5407e0` | hostPassThrough | Plans 32, 22, 53 (action 398) or 34. Phase 3 first places the pet past a viewport edge (`+984`) and walks the utility target there. |
| `5be394` | `538440` | burySprite | A target whose host casts to an Alpo answering `+18c(2) == 16` is already buried, so the goal digs: Plan 21 with an empty `+58`. |
| `5be830` | `549970` | runawayFromSprite | A non-Empty second target becomes the goal target. A cat on an area that permits climbing (`+ec`, not in state 50) takes Plan 44 on a 25% roll. A shelf pet (`+350`) not overlapping the Case takes Plan 38 on a 25% roll. Otherwise Plan 76. |
| `5be27c` | `53c5f0` | eat | After more than three restarts eats in place (Plan 53, action 499). Unliked food (`+4dc` false) takes Plan 96 within 30 seconds of `+491c`, otherwise Plan 86. Then Plans 24, 23, and 83, 64 or 92 for the pickup. |
| `5be970` | `54e060` | stealToy | Plan 93. Status 4 finishes, and a target outside the Case then gets a new Goal 15 (goal target, Empty) in the pet's own manager. |
| `5be2e0` | `53b290` | clothed | Infants finish. Otherwise metascript Plan 53 with action 380 (the pet likes the garment) when `+7f0` holds and `+7f4` does not for the goal target, `+414` value 9 is at most 75 and value 6 is at least 10 or a 25% chance fails; otherwise 381 when value 7 is below 50, 382 at 50 or more. See [the pet's reaction](../world/salon-and-clothes-closet.md#how-a-pet-takes-being-dressed). The goal and plan targets both become Empty. |
| `5be574` | `5415b0` | insanity | Clears `+139`. Rolls Plan 26, 8, 68 or 41 and resets `+28..+30` to -1. Finishing inserts Goal 68 (Empty, Empty) into the pet's own manager. |

Goal dispatch also routes Pet `+410`, `+3b8`, `+73c`, `+984`, `+350`, `+370`,
`+414`, `+7f0`/`+7f4`, `+4dc` and `+900` (`57e500`), and GoalManager `+8` (find)
and `+10` (add goal), and Pet `+940` (`57fed0`, the hoard-target search; see
plan batch J below).

GoalTrainTricks (`5be9d4`, `54fa20..54fd47`) is connected in the same module.
Its candidate filter always returns zero, so it is never selected
autonomously. A treat taken into the hand inserts it; see
[Who inserts TrainTricks](trick-training.md#who-inserts-traintricks) and
[Trick training](trick-training.md#trick-training-1).

- **Status 3:** requires Pet `+334` (`4b5750`, the pair check from Plan 65)
  for its two targets. It then steps `+3c`:
  - 0, 2 and 3 go to 1; 4 and 5 go to 0.
  - From 1, while PetzInfo `+8` is positive, a 90% roll spends one (→ 5).
    Otherwise the plan result `+70` selects 2, 3 or 4.
  - Finally it restarts the manager's current goal.
- **Status 4:** finishes with 5.
- **Status 0:** sets `+138` and runs the six phases at `54fd48`:
  - 0: Plan 103 `trickPreWait`, with `+68` = the attempt count `+134`. The first
    attempt also resets `+3e24`/`+3e28`/`+3e2c`.
  - 1: the trick plan `+30`, with arguments `+28`/`+2c`; it releases `+4b10`.
  - 2: swat (96). 3: pick up (64).
  - 4: the trick plan again with `+70` = 3, copying banner record 13.
  - 5: Metascript 53 with action `0x1ff`, copying banner record 11.

Banners are 576-byte copies from the `4b3c80` (`66a240`) `+3650` records into the
static buffer at `647d28`, as in Plan 0.

Plan 103 `trickPreWait` (table `5bf0f0`, `56f330..56f855`, byte map `56f88c` →
13-entry table `56f858`) is dispatched by `web/petz/native-plan-trick-pre-wait.js`.

- **Status 0:** clears the retry count `+58` and copies banner `490ab0(1..5)`.
  `490ab0` returns one of its five arguments, chosen as `(rand >> 2) % 5`.
- **Phase 0:** clears the captured trick (`+e0` = −1, `+e4` released), pauses with
  `+3a0(-1, 666)`, approaches the second target and requests action `0x5e`.
- **Phases 2 and 4:** draw a facing offset `rand2(-20, 20)` and, within 40
  degrees, jump to 8. Phase 4 turns through `+65c`, then looks at the target.
- **Phase 8:** looks at the target, then requests action `0x210`, or `0x212` when
  `+28` is set.
- **Phase 9:** finds the cursor's holder (`+340`).
  - It fails without a holder, jumps to 40 within 10 of it (Pet `+320`), and
    restarts beyond 3 × width.
  - Otherwise it captures the cursor's selected trick `+3cc0`/`+3cc4` into
    `+e0`/`+e4`, after `+89c(0)` when `+28` is positive. It then stands up with
    `+84(1, 5)` and jumps to 12.
- **Phase 10:** retries phase 8 three times, then releases the trick and jumps to 16.
- **Phase 12:** requests `+720(target, 0x211, 0)`.
- **Phase 16:** calls Pet `+894` with the captured trick. It writes its three
  outputs into the goal's `+30` (trick plan), `+28` and `+2c`, releases the goal
  target and completes.
- **Phase 40:** enters state 38 through Pet `+684` (`4f4230`, which calls
  `+84(0, 5)` first). **Phase 43:** restarts.
- **Phase 44:** calls `+89c(1)` when `+3e2c` is set, then completes.
- **Tail:** the signed remainder tail is gated on the saved plan ID.

Pet `+320` (`4b52c0`) is the rounded distance from a point to a sprite's `+318`
point (`nativeRoundedPointDistance`).

## Plans 49, 70, 106 and 76

These four are dispatched, each in its own module:
`web/petz/native-plan-lure-mouse.js`, `native-plan-put-to-bed.js`,
`native-plan-tug-on-sprite.js` and `native-plan-run-away-from-sprite.js`. Owner
calls fall back to Plan 29 `followSprite`, and manager calls to Plan 64. Each
keeps the saved-plan-ID guard and the signed phase%4 tail.

**Plan 49 `lureMouse`** (table `5bed58`, execute `55ef50..55f48b`, byte map
`55f4d8` for phases 0..64). A pet lures a mouse out of a lair, using the
`+4aec` utility sprite as bait.
- **Status 0:** role 1 jumps to phase 4.
- **Phase 0:** fails unless Pet `+934` places the bait at a lair; otherwise
  it performs action 146 toward the bait.
- **Phase 4:** goes to phase 56 while the Shell's `+3ef` byte is set.
  Otherwise Pet `+93c` writes its approach point straight into plan
  `+70/+74` (its out pointer is the plan field), and `+934` must succeed again.
  The bait's centre is saved in `+78/+7c`. The pet approaches from the near
  side: `+3d60/+3d64` are −96/−32 or 32/96.
- **Actions:** 147, 7, 149 and 28 in phases 8, 20, 24 and 28, and 148 on the
  bait in phase 60.
- **Phases 12 and 56:** put the bait back at `+78/+7c` and walk to it. Phase 12
  also sets `+3d84 = 6` and `+3d5c = +3e04 / 3`.
- **Phase 22:** counts up to four misses while the pet's rectangle still lies
  on the wrong side of `+70`.
- **Phases 25 and 26:** retry until `+40` reaches `+40c(1, 45, 15)`. A pending
  mouse (`+938(0)`) sends phase 25 to phase 28 instead.
- **Remainder 1:** restores the bait, then completes once `+938(1)` reports a
  mouse outside states 1 and 2.

**Pet lure helpers** (`web/petz/native-pet-lure-mouse.js`):
- **`+934` (`57fb30`):** picks a random lair from Area `+d0`
  (`Area::GetLairList`, `4ad550`, the vector at `+680`). It takes the centre
  of the lair's live rectangle and places it on the floor (`+bc` + 1). If that
  point is inside the Shell view, it moves the bait there and returns true. A
  set Shell `+2b` byte or an empty lair list returns false. Every Area's `+d0`
  is that body; which rooms have Lairs in view is in
  [what every room answers](../world/rooms.md#what-every-room-answers).
- **`+93c` (`57fc20`):** writes the bait centre, 50 lower, to the out point,
  then shifts x by 3 × `+3e04` toward a side with room. `490a00` picks when
  both sides fit. With no room it returns false, but the point is already
  written.
- **`+938` (`57fce0`):** queries the scene through `41b990` with the `5a799c`
  filter (`+1c`, mice). It returns true once a mouse is outside state 1, or
  outside states 1 and 2 when its byte argument is set.
- **`+40c` (`4b8ad0`):** after an IsPet (`+10`) check, maps need
  `+72c(index)` across the range exactly like `+410` does.
- **Verification limit:** the Family Room area's `+d0` goes through an import
  that pefile could not name. The port uses the base lair vector, which area
  activation also uses.

How a cat comes to choose the goal that runs Plan 49 is in [Luring a mouse](lure-mouse.md).

**Plan 70 `putToBed`** (table `5beea8`, execute `5650c0..5655af`, byte map
`5655e4` for phases 0..26). A parent puts a youngster to bed.
- **Status 0:** any role other than 1 jumps to phase 24. Role 1 inserts Goal 74
  into the peer's manager, built from two references to the pet, the current
  goal's `+38` and 0/0/0, then dispatches.
- **Phases 0–8:** approach the bed and dock on it with ball 28. Docking aims
  `+20c8` at 100 and sets `+3c80 = rand2(32, 64)`. Phase 8 makes the peer hold
  the bed (`+3b7c`, with `+3b8c` 3 or −1), then calls `+678(0x4e, 0)`.
- **Phase 12:** plays bedtime script 355/356 through `+6e4`. Only on a 1% roll,
  when neither pet is an infant, does it use 353/354.
- **Phase 16:** role 0 performs action 455; any other role goes to the finish.
- **Phases 24 and 25:** call the peer (`+720(peer, 27, 1)`), then wait until
  its current goal's `+78` reaches 12. The wait fails after 10 tries.
- **Remainder 1:** fails unless the peer's current goal is 74. With role 1 it
  also fails when, before phase 8, `+73c` is not the peer, or when the bed is
  accepted by `+358` or held.
- **Remainder 3:** stands the **peer** up (`+84(0, 5)`), then fails.

**Plan 106 `tugOnSprite`** (table `5bf080`, execute `56d060..56d43f`, byte map
`56d474` for phases 0..56). Two pets tug a toy between them.
- **Status 0:** clears `+58` and goes to phase 44 when `+26c` accepts the peer.
- **Phase 44:** reads the peer relationship (pair `533170`, Personality
  `530870`, lookup `531440`). If its first value is zero, the pet calls `+3c8`
  to aim. It then approaches the peer at twice `+3e04`.
- **Phase 48:** turns 64 units toward the side with room. When already within
  25, it calls the peer instead: phase 52 sends the peer `+790(0x21, Empty,
  pet)` and calls `+720(peer, 0x10a, 0)`. Phases 53 and 54 allow five retries.
- **Phases 0–8:** approach the toy, grab it (`+720(toy, 0xde, 0)` and `+3c8`),
  then tug through Pet `+71c` (`4f5870`). That retargets `+4b10`, calls
  `+84(0, 5)` and enters state 61.
- **Phase 5 quirk:** compares the toy's `+304` result with 20. On a pet,
  `+304` returns the `66b488` sprintf buffer address, so that check always
  passes.

**Plan 76 `runAwayFromSprite`** (table `5bef08`, execute `566860..566bfb`,
direct eleven-entry table `566bfc`):
- **Status 0:** pauses with `+3a0(−1, 666)` when this pet holds the target.
- **Phase 0:** stores the fear action in `+b8`: 1, or `490a30(29, 28, 1)` when
  `+18c(1)` is zero. Within twice `+3e04`, or on a 70% roll, the pet flees at
  once; otherwise it performs action 476 first.
- **Phase 4:** runs to the opposite corner (`+548`), keeping the target in
  `+3dd8`. It sets `+3d84 = 8` and run style `+3d80` to 33 (role 1 with
  `+18c(1) == 1`) or 22, then performs action 96.
- **Phase 8:** plays the stored fear action through `+720`. Phases 1 and 9
  stand the pet up and restart while the target is still near.
- **Remainder 1:** finishes when `+358` accepts the target. After 10 progress
  steps it also finishes if `+26c` rejects the target or the target's current
  goal is no longer 14.

`tests/petz/native-plan-batch-i.test.mjs` and `tests/petz/test_native_plan_batch_i.py`
cover these plans and helpers.

## Plan batch J: ten small plans and the hoard-target search

`web/petz/native-plan-batch-j.js` holds ten small plans selected by the third goal
batch. Each keeps its saved-plan-ID guard and the signed phase%4 tail. Owner
calls fall back to Plan 29 `followSprite`, and manager calls to Plan 64.

- **Plan 44 `jumpToCeiling`** (`55e470`): phase 0 enters through Pet `+69c`
  (`4f4370`: retarget `+4b10`, `+84(0,5)`, state 50); phase 4 releases the
  goal target.
- **Plan 35 `groomCapturedSprite`** (`55c240`, byte map `55c384`): actions
  `0x5c` and `0x195` with a look at the second target, then pickup action
  `0x5a`.
- **Plan 36 `guardSprites`** (`55c3e0`): walks to `+4904/+4908`, performs
  action `0x1a4` at the `+4aec` helper, and on phase 6 jumps to phase 12 on a
  50% roll.
- **Plan 39 `hoardSprites`** (`55cc00`, phases 4..12): status 0 jumps to 4.
  Phase 5 fails unless the pet itself holds the target. Phase 8 calls
  `+678(0x4e, 0)`.
- **Plan 23 `eatCapturedSprite`** (`558c10`): if the mouth ball already holds
  the target, status 0 jumps to 4. Phase 4 records `TREA` interaction history
  with interval 60 (`4ee5a0`). `+72c(actor, 2)` cleans only 8 bytes, so the 60
  pushed before it becomes `4ee5a0`'s interval. Then `+67c` (state 36).
- **Plan 71 `reactToSound`** (`565640`, byte map `56582c`): status 0 stores
  `rand2(5,12)` in `+50`. When the heading exceeds ±95, a 70% roll jumps to
  phase 8. `+58` decrements on every later update. Phase 8 either turns by
  `rand2` away from the heading (50%) or performs action 35.
- **Plan 68 `potatoBug`** (`5649a0`, byte map `564b9c`): projects the pet's
  `+318` point `2.2 * +3e04` along `+374` (`490880`). The point must lie inside
  the Shell view and an 80% roll must pass before action 487 (`+750`);
  otherwise phase 8 (action 488).
- **Plan 32 `goToOpenArea`** (`55b8b0`): walks to `rand2` points within 100 of
  the Shell view's centre, y drawn first, then x.
- **Plan 93 `stealToy`** (`56b430`, byte map `56b6b8` for phases 8..28):
  approaches with fudger `+20c8` set to 100 and ball 23, then branches through
  Pet `+64c`, `+658` and `+704`.
- **Plan 38 `hideBehindSprite`** (`55c850`, nine-entry table):
  - Status 0 draws `+60` with `rand2(15,30)`.
  - Phase 0 picks `+b8` with `490a30(29,27,1)` for non-cats. It copies the
    `4e0950` Case temporary's target into `+3ef8` and marks the pet
    (`+3b6c = -30000`).
  - Phase 8 finishes once `+3c` reaches `+60`.
  - Remainder 1 completes when `+358` accepts the target, and fails when the
    target already carries the hiding marker.

New Pet bodies routed by this module:
- `+67c` (`4f41a0`): `+84(0,5)`, then state 36.
- `+658` (`4f3d70`): retargets `+4b10`/`+4b20`, then state 19.
- `+704` (`4f5500`): `+84` first, then state 57.
- `+750` (`4f61a0`): `|sin(heading*pi/128 + pi/2)|`, from static pi and pi/2
  copied by `4f3820`/`4f3840`. `+4b8c = trunc(+40c(8,90,100) * param/(f+0.75)
  * 0.01)`, then state 65.
- `+40c` (`4b8ad0`): non-pets return 0; otherwise
  `lo + trunc(trait*0.01*span)`, inverted when `hi <= lo`.
- `+6c4` (`4f4a50`): a neutral gaze, then random signed aims on `+408`, `+4c0`
  and `+578`.
- `+3c0` (`4b7530`): two aim targets set to 0.

`490880` is exported from `native-pet-locomotion-case.js` as
`translateNativePoint490880`.

Pet `+940` (`57fed0`, `web/petz/native-pet-hoard-target.js`) builds the adjective
predicate (0,0,6), (2,3,27), (2,3,16), (8,2,99).
- **Shelf search:** on a shelf with a 50% roll, it keeps the Case host's
  matches (`4c0c90`) that the pet's `+35c` does not reject.
- **Scene search:** otherwise, or if none survive, it keeps the scene's
  matches (`41b990`) whose rounded distance from `+4904/+4908` exceeds 150
  (`5b7da8`).
- **Result:** a random survivor, or null.
- `+944` (`57fe10`) rounds the distance from an unsigned 32-bit sum of
  squares.

States 19, 36, 50, 57 and 65, entered by these Pet bodies, depend on the
existing state dispatch and are not verified here.

## Plans 24, 41 and 98

Plans 24, 41 and 98 are dispatched. Each has its own module:
`web/petz/native-plan-eat-drink-from-bowl.js`, `native-plan-insanity.js` and
`native-plan-toss-sprite-with-pet.js`. Owner calls fall back to Plan 29
`followSprite`, and manager calls to Plan 64. Each keeps the saved-plan-ID guard
and the signed phase%4 tail. None uses an automatic frame.

**Plan 24 `eatDrinkFromBowl`** (table `5beaa8`, execute `558da0..55933f`,
15 targets at `559340`, byte map `55937c` for phases 0..72):
- **Phase 0:** pauses `+3a0(-1, 666)` only for a held bowl (`+36c`), then
  approaches. It sets `+3da4 = 1` and `+3d68 = 64`, sets the `+3d70` flag on a
  10% roll, and copies `+6c` to `+3d74`.
- **Phase 4:** docks on the bowl.
  - Facing: the `+374` heading is clamped to ±50 when it lies between 64 and 128
    in either direction.
  - A bowl whose `+18c(7)` is 6 keeps the old facing and takes side 3;
    otherwise side 1 (Empty gives −1).
  - A facing of −999 falls back to the heading. The bowl's `+258` supplies
    `+3c84`/`+3c88`. On a `Sprite_Bowl` it is `4a2630` `GetEatOffset`
    (`-(clamp(facing, -50, 50) / 4)`, −5). On every Pet and other toy table it
    is `420b00`, which clears the point.
  - The dock (state 19) predicts its foot point in the action `0x49` pose
    (cat frame 2431). BounceDock's prediction must suppress the automatic
    transition through Pet `+bc` (`480a60`) for that pose to be reached.
- **Phase 7 (failed or refused dock):** sets `+6c` and jumps back to phase 0
  through GoalManager `+68` (`5590a2`).
- **The bowl order:**
  - The original sets it in phase 4 (`558f59..559035`): `+3b7c` = bowl and
    `+3b8c` = 3 for a type 6 target, 1 otherwise.
  - Only Pet `+2e0` (`5523f0`) clears it, when the goal ends.
  - A pet sorted behind the bowl while it walks to the dock point, or while it
    walks up again after a failed dock or after eating, is shoved aside by the
    bowl's `Alpo::DoPhysics`.
  - The port applies the same order in phase 8, just before `+680`. Phase 4
    clears any earlier order instead, as the original assignment replaced it.
    Phase 0 clears the order when it still links this plan's bowl. Both
    clears set the re-sort byte `+3b78`, as `SetHolder` (`4a87c6`) does.
    Phase 1, the walk up, sets `+3b78` on every update, so the walking pet is
    sorted by depth against the bowl while they overlap. See
    [the bug fix](bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md).
- **Phase 8:** enters Pet `+680` (`4f41c0`: retarget `+4b10`, `+84(0, 5)`,
  state 37). It then records history tag `DEFB` with `+72c(actor, 2)` at
  interval 60. Because `+72c` cleans only 8 bytes, the pre-pushed 60 becomes
  `4ee5a0`'s third argument.
- **Phase 10:** a `+410(0, 25, 90)` roll jumps to phase 72.
- **Phase 12:** reads the cursor before `+72c(actor, 1)`, then requests action
  414 (at most 95) or 512 with `(action, 1, bowl, cursor, 1)`.
- **Phases 36–42:** re-approach, then action `0x210`. Phase 41 needs an exact
  `+540` byte of 1. Phase 37 stands up (`+84(0, 5)`) only when nothing holds the
  bowl. Phase 42 retries 10 times.
- **Tail (phase%4 = 1):** fails on `+358` without the bowl's `+260`, except in
  phases 12..15. A foreign holder before phase 12 jumps to phase 36.

**Plan 41 `insanity`** (table `5becd8`, execute `55d0e0..55d667`, nine targets
at `55d668`, byte map `55d68c` for phases 0..32):
- **Entry:** clears the "settled" byte `+6c`. Role 1 (`+30`) jumps to phase 32;
  otherwise a 50% roll sets `+6c` and jumps to phase 16.
- **Wandering (phases 16, 24, 28):** clears `+6c` on a 20% roll, a 40% roll,
  and always, respectively. Each walks to a `rand2` point within 100 of the Shell
  view centre, drawing y before x, from signed halves of the view.
- **Actions:** phases 0, 20 and 32 request actions 486, 503 and 485 with
  `(action, 0, +14, +24, 1)`.
- **Release:** phase 4, and phase 17 after more than 7 tries, release the goal
  target.
- **Tail (phase%4 = 2):** loops to phase 4 while unsettled after phase 16
  with role 0; releases from phase 28; otherwise finishes with 5.

**Plan 98 `tossSpriteWithPet`** (table `5bf070`, execute `56ca30..56cf9f`,
15 targets at `56cfa0`, byte map `56cfe0` for phases 0..56). `+28` is the role
(0 waits at phase 40), `+24` the partner, `+54` the toss heading.
- **Phases 0 and 4:** the thrower walks to the view's bottom-left
  (left + 50, bottom − 150) and turns to −64, retrying 10 times.
- **Phase 8:** predicts the release point with Pet `+8f8` (`57e0f0`). `+374` and
  `+8bc` each clean one argument, so `+8f8` (`ret 0x20`) receives the pre-pushed
  `(out, ball 20, map(0x208), −1, angle, x, y, ball 4)`. It then posts event
  `0x1d` to the partner.
- **The partner's answer:** event 29 (`0x1d`) reaches the partner's goals only
  for a sprite and a thrower it knows (its event dispatch, then GoalManager
  `+3c`, `51c260`). Its toss filter (`54f2e0`) then wants the thrower's current
  goal to be this goal, a sprite of weight (adjective 8) under 50 (`cmp 0x31`)
  and relationship type 1 or 2 both ways (MatchRelationships `551d70`), and
  gives role 0 (`+28`). Event 19 gives role 1 after the `+7f8` roll; the idle
  search (event −1) gives role 0.
- **Phases 12 and 16:** request `+720(partner, 1, 0)`.
- **Phase 17:** waits for the partner's goal `+78` to reach 52.
- **Phases 20 and 52:** toss through Pet `+714` (`4f5680`). It retargets
  `+4b20` to the partner and calls `+84(0, 5)`. A sprite that passes `+36c`
  becomes `+4b10` for state 79; otherwise the partner's holder (`+340`) becomes
  `+4b10` for state 80.
- **Phases 40–51 (catcher):** stores the reversed partner heading in `+54`,
  predicts the catch point the same way, approaches it, then aims with ball 4
  and looks at the partner.
- **Tail (phase%4 = 1):** fails when the partner is gone, in the Case or busy,
  when its goal `+44` no longer matches (from phase 16), or when the sprite is
  gone.

`tests/petz/native-plan-batch-h.test.mjs` and `tests/petz/test_native_plan_batch_h.py`
cover these plans.

## Plans 59, 60, 89 and 97

Each plan has its own module: `web/petz/native-plan-newborn-crawl.js`,
`native-plan-nip-at-pet.js`, `native-plan-spray-sprite.js` and
`native-plan-switch-sprite.js`. Owner calls fall back to Plan 29 `followSprite`,
and manager calls to Plan 64. Each keeps the saved-plan-ID guard and a signed
phase%4 tail. None uses an automatic frame.

- **Plan 59 `newbornCrawl`** (`5bedf8`, `5614a0..56190b`; byte map `561930`
  into the nine-entry table `56190c`):
  - **Status 0:** clears `+214` and sets the `+1e0` aim rate to 1 (`469c90`).
    It finds the mother by matching the newborn's `+4902` WORD against each
    pet's `+3694` in `66a85c`; an orphan passes null. It stores the
    normalized `+31c(self, mother)` heading in `+4b8c`, then a 40% roll jumps
    to phase 8 and a 50% roll to phase 4.
  - **Phases 0 and 4:** call `+374` twice (only the second result is used),
    then `setFudgerNow(+1e0, heading ±2)` (`469b20`). They crawl with action
    0x22 or 0x21 through `+6e0(action, 0, +14, +24, 1)`.
  - **Phases 2, 6 and 10:** return to a crawl on a 75% roll while the attempt
    count `+58` is at most 10 (4 for phase 10). Otherwise they jump to phase
    16 or 20.
  - **Phase 8:** crawls with action 0x20 only when there is room ahead. The
    heading picks the edge: bottom for −32..31, left for 32..95, right for
    −96..−33, and otherwise Area `+bc`'s floor at the view's top-left. The
    margin is twice `+3e04`.
  - **Phases 16 and 20:** release the `+1e0` drift (`469cd0`) and set `+214`.
    Phase 16 drops the goal target and completes; phase 20 fails.
- **Plan 60 `nipAtPet`** (`5bee08`, `561990..561b37`; byte map `561b48`):
  - **Status 0:** sets `+498c`; with `+28` clear it jumps to phase 40.
  - **Phases 0 and 40:** nip the peer `+24` through Pet `+6cc` (`4f4b90`, now
    recovered). It retargets `+4b10`, clears `+4b6c`, calls `+84(0,5)` and
    enters state 76 with the flag set, 77 without. Phase 40 also stores 40 in
    `+4c`.
  - **Phases 4 and 44:** complete.
  - **Tail:** remainder 1 fails when the peer passes `+358` or `+330`, or has
    `+3e0c` set.
- **Plan 89 `spraySprite`** (`5befd8`, `56a070..56a277`):
  - **Phase 0:** approaches `+24`.
  - **Phase 4:** parks the `+4aec` utility sprite one `+3e04` beside the
    target, faces it with ball 10 (`+3cb0`) and turns toward it with
    `+654(helper, −1)`.
  - **Phase 7:** retries up to ten times. **Phase 8:** runs
    `+678(0x4e, 0)`. **Phase 12:** completes.
  - **Tail:** remainder 1 below phase 8 fails unless `+36c` accepts `+14`.
- **Plan 97 `switchSprite`** (`5bf058`, `56c210..56c643`; byte map `56c674` for
  phases 36..64): the pet swaps its held toy for a stick or bone.
  - **Status 0:** snapshots the Shell view into `+90..+9c`.
  - **Phase 36:** walks to the descriptor's `+c` run point (`56c7a0`). The
    point sits a quarter-width inside the left or right view edge. Headings
    within 5 of ±64 choose directly (MinDiffAngle `490730`); otherwise the
    smaller heading/distance ratio wins if it is below 0.4. The first ratio
    is float32, the second x87 extended precision.
  - **Phase 44:** walks off view to Pet `+980` (`5816f0`, now recovered). The
    target point is two `+3e04` beyond the nearer view edge.
  - **Phase 45:** counts up to 28 updates spent outside the view.
  - **Phase 48:** reads the toy it holds (`+330c`, `56c459`), lets go of it
    (DetachSprites `+3a0(-1, 0x29a)`), takes the new toy from the
    descriptor's `+10` (`56c6a0`), retargets both references to it and
    deletes the old toy through that toy's own `+6c(1)` unless its
    `+18c(4)` is 100 (`56c51d..56c538`). The plan's router answers that
    `+6c` for every non-pet class the world frame draws: AlpoSprite
    `4a85e0`, or `499cc0` (the `+3c68` child first, then `4a85e0`) for
    Sprite_Spra and Sprite_Danc; of the 612 AlpoSprite classes 570 have
    `4a85e0`, 7 `499cc0` and the 35 pets `4d3cd0`
    (`tests/petz/test_native_held_sprite_drawing.py`).
    Goal 100 (switchSprite, `54e640`) is offered to dogs only (`+18c(1)`
    is the species).
  - **Phases 40 and 52:** drop through `+6d8`, reusing runAround's
    `4f4dc0` body.
  - **Tail:** remainder 1 fails once the view differs from the snapshot.
  - **Descriptor `+10`:** spawns `\Resource\Toyz\Stick.toy` when the
    descriptor's `+18` is 0x1d, otherwise `Bone.toy`, through
    `native-toy-spawn.js`. It runs InitToy `+2d8(1, 0)` and deletes the toy if
    its adjective 8 is 100. Otherwise it adds the toy to the area (`4cdec0`),
    attaches it to the mouth through the captured Pet table (`+e8(3)` cleans
    one argument, so `+394` receives `(toy, ball, 0, -1, 0, 1, 0)`), and calls
    the toy's `+274(pet)`. Bone and Stick (`Sprite_Stic`) are both constructed;
    see [Toy modules](../world/toys.md#runtime-toy-spawning).

`tests/petz/native-plan-batch-f.test.mjs` (11 tests) and
`tests/petz/test_native_plan_batch_f.py` cover these plans. The direct tests run the
real `+6cc`, `+980` and run-point bodies.

## Plans 63, 85, 95, 18 and 74

Plans 63, 85, 95, 18 and 74 are dispatched. None has an automatic frame,
and each reads its saved plan ID from the incoming owner slot. Status 0 becomes
1 with no entry jump, except Plan 18 (below). Each shared tail finishes a signed
remainder of 2 with status 5 and fails a remainder of 3. `490bc0` is
`rand2(lo, hi)`, `490a00` picks one of two values and `490a30` picks one of
three. The owner dispatch falls back to Plan 29 `followSprite` and the managers
to Plan 64.

Plan 63 `painted` (`562780..5628ee`, table `5bee38`; nine-entry table `5628f0`).
- **Phase 0:** turns to `rand2(50, 70)`, or to `rand2(-70, -50)` when the
  `+374` heading is negative. Within 25 of the current heading it jumps to
  phase 4. Otherwise it turns with `+65c` and then looks at the target (`+6c0`)
  while the plan ID is unchanged.
- **Phase 3:** fails after more than 10 retries, otherwise restarts.
- **Phase 4:** calls Pet `+644` (`4f3ad0`), which retargets `+4b10`, calls
  `+84(0,5)` and enters state 66.
- **Phase 8:** releases the goal target and completes.

Plan 85 `sniffSprite` (`569240..5694a9`, table `5bef98`; byte map `5694c8`).
- **Phase 0:** fails on an Empty target. Otherwise it sets `+3d5c = 50`,
  `+3d68 = 32`, `+3d84 = 5`, `+3d71 = 0` and `+3d6c = 2`, and approaches the
  target (`+6b8`).
- **Phase 4:** action 418 (`+6e0`).
- **Phase 6:** jumps to phase 12 on an 80% roll.
- **Phase 8:** re-approaches with `+3d84 = 4` and `+3ac`, targeting the
  `+4aec` sprite when the target is Empty.
- **Phase 10:** jumps to phase 8 below 15 tries, or on a 20% roll.
- **Phase 12:** completes.
- **Tail:** at phase%4 == 1 it fails when `+358` accepts the target or `+33c`
  reports a holder other than the pet.

Plan 95 `sunYourself` (`56bbe0..56bdf0`, table `5bf038`; byte map `56be08`).
- **Phase 0:** picks a random rectangle of Area `+b0(7)` into `+4b78..+4b84` and
  walks to `rand2` x/y (`+6b4`, `+3d60 = -64`, `+3d64 = 64`). It fails when the
  Region is empty. With a Region modifier, the original passes only `+30` to the
  modifier's `+10`, because the index register is overwritten first.
- **Phases 4 and 8:** actions 1 and 424.
- **Phase 12:** completes.

Plan 18 `climbWall` (`5572f0..5575ff`, table `5beb08`; nine-entry table
`557600`).
- **Status 0:** snapshots the Shell view into `+90..+9c`. With `+28 == 1` it
  jumps to phase 4; otherwise it stores mode `490a30(2, 1, 5)` in `+bc`.
- **Phase 0:** passes the mode, an unlinked ledge reference (`5b5a3c`) and out
  values to Pet `+74c` (`4f5e80`). A zero result fails. Otherwise it sets
  `+3d60`/`+3d64` and `+3d70` (50%), and walks to the returned point.
- **Phase 4:** calls Pet `+6a0` (`4f43e0`, mode from `+530` = `524570`) or
  `+6a4(+bc, 0)` (`4f4420`, through `+52c`). Both store the mode in `+4958` and
  the flag in `+4b88`, then call `+84(0,5)` and enter state 43 (Ledge Entry,
  `5bf2c4`).
- **Tail:** at phase%4 == 1 it fails when the view differs from the snapshot.

Plan 74 `runAround` (`565cf0..5660ba`, table `5beee8`; byte map `5660dc`).
- **Phase 0:** with `+28 == 36` it parks the utility sprite below the view
  centre and runs inside the view inset by 50/50/50/25; otherwise it picks a
  random rectangle of Area `+b0(4)`. `+70` takes one horizontal edge, then the
  plan jumps to phase 4.
- **Phase 4:** switches `+70` to the other edge and picks `+74` from the top or
  bottom edge, then walks there.
- **Phase 5:** with `+28 == 36`, looks at the utility sprite.
- **Phase 6:** loops back to phase 4, or jumps to phase 12 (`+18c(1) == 1`, 50%),
  depending on `+3c`.
- **Phase 12:** calls Pet `+6d8(125, 1, target, second)` (`4f4dc0`). It stores
  the flag, calls `+84(0,5)`, clears `+4b30`, retargets `+4b10`/`+4b20`,
  requests the action through `+8c4` and enters state 1.
- **Phase 14:** jumps to phase 8, which completes.

State 66 (`5bf614`, execute `575f00`), reached by `painted`, is not dispatched
yet.

## Plans 33, 20 and 77

These three plans have no automatic frame. Each one reads its saved plan ID
from the incoming owner slot. The shared tail finishes a signed remainder of 2
with status 5 and fails a remainder of 3. A negative phase yields a negative
remainder and does nothing.

Plan 33 `goToOpenFullscreenArea` (`55baf0..55bc7a`, table `5bec58`). Status 0
becomes 1 and the phase still runs in the same call.
- **Phase 0:** resets locomotion, sets `+3d60 = -64`, `+3d64 = 64` and `+3d72`,
  then moves to the plan point (`+6b4(+28, +2c)`).
- **Phase 4:** performs action 505 (`+6e0(505, 0, +14, +24, 1)`, then `+3b0` and
  `+3b8`), but only when emotion 6 (`+2e8`) is at most 50, emotion 1 is at least
  50 and a 25% roll passes. Otherwise it turns to the cursor
  (`+720(cursor, 1, 0)`), with the table captured before the cursor accessor.
- **Phase 8:** releases the goal target and completes through manager `+54`.

Plan 20 `defendToy` (`557e20..557f09`, table `5beae8`).
- **Phase 0:** jumps to phase 4 when the second target holds nothing
  (`+330c`); otherwise it calls Pet `+718(+24)`.
- **Phase 4:** releases the goal target and completes.
- **Pet `+718` (`4f57b0`, all Pet tables):**
  - Calls `+84(0, 5)` and retargets `+4b10`.
  - When the target is not the cursor, checks the opponent's held sprite: if its
    `+18c(5)` is 100, calls its `+2b0(1, target+3cb4, &+3cb4, &+3cb8)`.
  - Enters state 59.

Plan 77 `scarePet` (`566c70..56736b`, table `5bef18`). The byte map at `5673bc`
sends phases 0..56 to nineteen targets at `56736c`. Status 0 becomes 1. Without
`+28` it jumps to phase 40; otherwise the target receives event 30
(`+790(30, Empty, pet)`).
- **Approach (phases 0, 20):** reset locomotion and point `+3dd8` at the target;
  phase 20 also sets `+3d72`. A 50% roll picks a point 50 inside the left or
  right Shell edge, 20 below the top. They then move there (`+6b4`) and call
  `+3c8`.
- **Phase 4:** turns to the target (`+720(target, 1, 0)`).
- **Decision (phases 6, 50):** in phase 6, if the target's current goal has
  `+78 ≥ 48` and a 50% roll passes, stand (`+84(0, 5)`) and jump to phase 8;
  otherwise jump to phase 4. In phase 50, a goal `+78` of at least 20 jumps to
  phase 52, otherwise to phase 48.
- **Phase 8:** fails when the absolute `+374(target)` angle exceeds 50. Otherwise
  it approaches with mode 6 and `+3d5c = +3e04`.
- **Phase 9:** fails when the pet's `+318` y is below the target's.
- **Phase 12:** approaches with mode 7.
- **Phase 13:** when the `+328` rectangles overlap strictly, stands and jumps
  to phase 16. Otherwise it repeats the phase-9 y test.
- **Phases 16, 48:** request actions 469 and 446 at the target.
- **Phase 40:** sets `+3d70` on a 25% roll and moves to `rand2` y (lower half of
  the view, above `+3e04`), then `rand2` x.
- **Turn (phases 42, 44, 47):**
  - Phase 42: a `+374(pet)` turn below 32 jumps to phase 48; otherwise it stores
    `rand2(-32, 32)` in `+50`.
  - Phase 44: `+3ac`, then `+65c(+50)`.
  - Phase 47: retries phase 44 until `+40` exceeds 10.
- **Phase 52:** clears `+3e35`, turns to the target and calls `+3c8`.
- **Phase 54:** jumps to phase 52 on a 50% roll.
- **Phases 24, 56:** release and complete.
- **Tail, signed phase%4 == 1:** fails when the target is held (`+358`), in the
  Case (`+330`), has `+3e0c` set, or, for positive phases, when its current
  goal's `+44` differs from this plan's ID.

Pet `+3c8` (`4b7590`) uses the four aim targets; `+330` routes to Case z-sort.
The held toy's `+2b0` has no recovered body and reaches
`invokeUnknownNativeDefendToySpriteVirtual`.
Its owner dispatch adds Pet `+6c0` (look) and `+8b8` (mapped action) to the followSprite chain.

Plan16 chewOnSprite (`556850..556e70`, table `5beb28`, name slot
`0x651088 + 17 * 4`) runs ten handlers. A byte map at `556ea0` sends phases
0..22 to the targets at `556e74`. Status 0 becomes 1 and clears `+b4` and `+58`.
`490bc0` is `rand2(lo, hi)`: it returns `lo` without drawing when `hi <= lo`, and
otherwise `(rand >> 2) % (hi - lo + 1) + lo`.
- **Phase 0:** resets locomotion. Sets `+3d70` on a 25% roll, then walks to a
  random point inside the Shell view. Y is drawn before X.
- **Phase 2:** compares the pet's `+318` point with the view centre and picks
  heading -32, 32, -64 or 64 in that priority. It jumps to phase 8 when `+374`
  is already within 32 of it, and otherwise stores `rand2(heading - 32,
  heading + 32)`.
- **Phase 4:** calls `+3ac` and turns with `+65c`.
- **Phase 7:** fails after more than 10 attempts. Otherwise it jumps to phase 4.
- **Phase 8:** jumps to phase 16 on a 90% roll if a chew action already exists.
  Otherwise:
  - With Shell `+30` set and `+18c(1) == 1`: when a roll passes the `+410(0, 10,
    50)` trait chance, it chooses action 160 and ball 3 (`+5c`) with
    `+6d0` action 90.
  - Otherwise: action 604 when Shell `+30` is clear, or else 161/162. That chance
    is 90% when the target's `+18c(7)` is 12, and 50% otherwise. It uses ball 20
    and `+6d0` action 92.
  - If the chosen ball equals the held mouth sprite `+3310`, it jumps to
    phase 16.
- **Phase 12:** stores the ball in `+3cc0` and picks the target up through `+6d0`.
- **Phase 16:** performs the chew action through `+6e0`.
- **Phase 18:** jumps to phase 8 before `+3c` reaches 45 or on a `+410(0, 75, 25)`
  roll. When ball 3 holds `+3310`, it releases the goal target to Empty
  (`+8a8`) and completes.
- **Phase 20:** picks up with ball 3 and action 90.
- **Phase 22:** always releases and completes.
- **Tail:** gated on the saved plan ID. A phase remainder of 1 fails on `+358`
  or on a false `+36c`; 2 finishes with 5; 3 fails.

Pet `+410` routes to trait mapping. Every other Pet slot reaches followSprite's
chain.

The original writable test male cat component fixture runs ten live updates, then delivers a real Event47 with actual cursor references through the default cursor-reaction implementation. It inserts Goal28, executes its real default and initializes Plan29. Explicit phase-boundary inputs 0, 4, 5 and 6 exercise the actual locomotion, action and manager children without semantic callback overrides. Event49 at the fixture's actual cursor-idle value of 10 follows the original interval gate and leaves the goals unchanged. This is connected native component evidence, not proof that browser input naturally traversed every phase or the active Event49 branch.

A separate original test male cat component test inserts Goal50 using the real GoalManager, executes its default to publish Plan46 Lonely, and exercises initialization plus phase-boundary inputs 0, 4, 8 and 12. Selection, references, action requests, state operations and final notification use actual recovered children. Both tests preserve automatic-stack balance and pass the enclosing original-resource fixture's disposal, failure and retry checks. Their explicit phase setup does not claim naturally timed completion of the whole plan.

Goal25 EnterPetDoor (`53cc30..53cc9a`, descriptor`5be254`) is connected to the goal dispatcher. It clears flag139, applies the live screen-state byte through Pet+930, then reloads the status before selecting Plan26 or completing. Three shared-storage tests cover the status matrix, low-byte result, callback mutation and native failure prefix. Complete-body and accessor pins pass alongside the existing all32 breed +930 import audit. Plan26 is connected to production dispatch and reaches its original movement phases; its State13 dependency remains under implementation.

## Plans 62 and 10

Plan 62 `nurse` (`5bee28`, execute `561e20..5626a7`, byte map `562700`) is
in `web/petz/native-plan-nurse.js`.
- **Status 0:** sets status 1. Without role 1 it jumps to phase 32. With role 1
  it inserts Goal 66 into the peer's manager (`+10`) and then dispatches the
  current phase. That goal holds two references to the pet, the current goal's
  `+38` priority and `-1/-1/-1`.
- **Phases 0, 4 and 8:** approach the peer with `+3dd8` retargeted, then place
  the `+4aec` helper 55 above the peer. The phase-4 roll picks ball 16 or 10
  and the `+6c` side. The pet then turns by `rand2` within -70..-50, 50..70 or
  -20..20, jumping to phase 12 when already within 25.
- **Nursing actions:** 434 (phase 12), 437..440 with `+4b8c` -6/-5 and
  `+b0` 357/358 (phase 16), 435/436 (phase 20), 430 (phase 32), 427 (phases 36
  and 44), and `+6e4(value, 0x167, 0, peer)` (phase 24).
- **Peer-goal phases (21, 33, 41, 45):** compare the peer's current goal `+44`
  with this plan and its `+78` with 44, 20 or 24.
- **Endings:** phases 27 and 48 stand the peer up and fail; phase 28 releases
  and completes. The tail's remainder 1 only queries the peer goal.
- **Store quirk:** every handler that stores `+4c` writes 48, the value left in
  EAX by the dispatch bound.
- **New Pet routes:** `+674` (`4f4060`) retargets `+3dc8`/`+4b20`, then calls
  `+84(0,5)` and enters state 5. `+6e4` uses the existing MaltoScript body;
  `+3b0` and `+6c0` use the existing state and alert bodies.

Plan 10 `carryPet` (`5beb88`, execute `554f80..5557ef`, byte map `55583c`) is
in `web/petz/native-plan-carry-pet.js`.
- **Status 0:** clears `+4b8a`/`+6c`; role 1 jumps to phase 16.
- **Phases 1 and 5:** keep the pet while its `+328` rectangle overlaps the Shell
  view. Otherwise `+4e8` (action viewport adjust) sets `+6c` and jumps to 16.
  Phase 5 first stands up when the peer's `+302c` matches its `+8b4(1/2/0x17)`
  action or the peer is an infant (`+47c`).
- **Phase 16:** a held or holder-owned target becomes Empty in `plan+8`, as in
  phase 17. A live target is approached at half `+3e04`. With role 1, the pet
  walks from the selected Door (`4b79f0`) or the view centre, drifting each axis
  by `490a00(rand2(-100,-50), rand2(50,100))`. It keeps 300 from each view edge
  and sets `+3d84 = 9`. Otherwise it walks to `rand2` y then x inside the view.
- **Phase 24:** posts event 21 to the peer for a live target.
- **Phase 32:** sets the peer's `+4b89` and picks the peer up (`+6d0`, `0x5c`).
- **Remainder-1 tail:** fails when the peer is held, in the Case or has `+3e0c`.
- **New Pet routes:** `+660` (`4f3e60`) retargets `+4b10`, then calls
  `+84(0,5)` and enters state 22. `+330`, `+3b0`, `+47c`, `+4e8` and `+8b4` use
  existing bodies.

`tests/petz/native-plan-batch-d.test.mjs` and `tests/petz/test_native_plan_batch_d.py`
cover both plans.

## Plan 21

Plan 21 `dig` (`5bead8`, execute `557f50..558952`, 19 targets at `558954`,
byte map `5589a0` for phases 0..36) is dispatched through
`web/petz/native-plan-dig.js`. Every goal plan selected by a connected goal is now
dispatched.
- **Status 0:** without a second target, the plan takes Pet `+3f0`'s buried
  target. Pet `+3f0` (`4b7f00`) searches the scene with adjective predicate
  `[2, 0, 16]`. It returns the first candidate whose `+18c(8)` is positive;
  otherwise, with two or more candidates, a random one. If there is no buried
  target, it picks a `rand2` point in a random Area permission-0 rectangle
  (honouring the Region modifier) and asks Area `+100` for a sprite there. A
  null result pauses `+3a0(5, 666)` and fails.
- **Phases 0/20:** leave the shelf toward the Case's opposite corner (`+548`)
  through a Case temporary, or jump to 4/24 when not on the shelf.
- **Phases 1/21:** when the pet's view point is inside the Shell view and it
  does not overlap the Case (Pet `+370`, `4b5fd0`, strict live-RECT overlap),
  they board the Case: `+3b7c` takes the Case, `+3b8c` becomes 0 or -1,
  `+84(0, 5)`, then jump to 4/24.
- **Phases 4, 6, 8 and 11:** approach the target, choose `rand2(-64, 64)`, face
  it with ball 25 and aim `+20c8` at 100, and retry up to 10 times.
- **Phases 12 and 14:** perform action 274. Phase 14 continues while the
  target's `+18c(8)` is below 100, re-facing on a 10% roll.
- **Phase 16:** carries (`+678`, action 276) in role 1. Otherwise it picks the
  `+380` candidate-selection find into `+8` and picks it up (`+6d0`, 277).
- **Phases 24..34:** re-approach, face with ball 26 at a random offset from the
  heading (`490760`), and perform action 275.
- **Phase 36:** releases the goal target and completes.
- **Tail:** remainder 1 fails in non-zero roles below phase 16 when `+36c`
  rejects the target.

Area `+100` is `4a5b50` (`xor eax, eax; ret 4`) on the base Area and Crib
tables. DownloadArea-derived areas use `MakeHoleHere` (`4b0740`), described
under [Sprite_Hole and MakeHoleHere](../world/toy-interactions.md#sprite_hole-and-makeholehere).

## Plans 88, 108, 94, 73 and 28

These plans read the saved plan ID before their phase switch. The shared tail
finishes a signed remainder of 2 with status 5 and fails a remainder of 3.

Plan 88 `sprayed` (`569eb0..56a022`, table `5befc8`) has no phase table.
- **Status 0:** clears `+3e35`. If learned attitude 37 (`5303e0` into a
  `4be090` DataValue) picks state 2 under `4bdc90`, it sets `+3e35` again. That
  is the special reopening flag used by blinking.
- **Phase 0:** calls Pet `+648(+14, +28, +2c != 0)`. Pet `+648` (`4f3b40`)
  retargets `+4b10`, stores `+4b30` and the byte `+4b88`, and enters state 64
  without an `+84` reset.
- **Phase 4:** releases the goal target and completes.

Plan 108 `watchClouds` (`56d7e0..56d9a4`, table `5bf090`).
- **Phase 0:** fails when Area permission 6 is empty. Otherwise it resets
  locomotion, sets `+3d60 = 100`, `+3d64 = -100`, and walks (`+6b4`) to a point:
  - x is `rand2(-200, 200)` plus half the Shell view width plus its left edge;
  - y is the Area floor at that point plus 30.
- **Phase 4:** performs action 425.
- **Phase 8:** completes.

Plan 94 `suckleSprite` (`56b710..56bb4d`, table `5bf028`, byte map `56bb80`).
- **Entry and temporary:** every call constructs a character-reference temporary
  and retires it on each exit. An infant (`+47c`) at status 0 jumps to phase 20.
- **Phase 0:** approaches the target with a 50% `+3d70` roll.
- **Phases 4 and 20:** turn to the target (`+720`, action 429 in phase 20).
- **Phase 8:** calls Pet `+708` (`4f5570`), which retargets `+4b10`, resets
  with `+84(0, 5)` and enters state 67.
- **Phases 5 and 21:** check Case overlap. Phase 5 also requires `+540 == 1`.
  Both then compare the target's `+304(pet)` with 20. The target is the Milk
  Bottle, whose `+304` is `GetToyDistFromPetMouth` (`4ed570`). A Pet's own
  `+304` (`56dd20`) would be `sprintf("%d")` into `66b488` and return the
  buffer address, which always takes the tail.
- **Phase 10:** retries at 16 unless `+72c(pet, 1)` is at least 95 and the pet is
  not an infant.
- **Phases 6 and 22:** jump to phases 4 and 20.
- **Phase 12:** performs action 404.
- **Phase 16:** completes.

Plan 73 `rollOnGround` (`565ad0..565ca4`, table `5beed8`).
- **Phase 0:** fails when Area permission 8 is empty. Otherwise it copies the
  rectangle at a random index into `+4b78..+4b84` and walks to `rand2` points
  inside it. With a permission modifier present, modifier `+10` supplies the
  rectangle and the drawn index goes unused.
- **Phase 4:** performs action 426.
- **Phase 8:** completes.

Plan 28 `fierceInfant` (`559d20..55a30c`, table `5bea68`, byte map `55a358`).
- **Status 0:** without `+28 == 1` it jumps to phase 52. Otherwise it builds
  Goal 27 from two self references and the current goal's `+38` priority, and
  inserts it through the partner's manager `+10`.
- **Partner synchronization:** phases 1 and 57 wait on the partner's current
  goal `+44` (and `+78 ≥ 36` before standing and joining at phase 36).
- **Phases 8 and 32:** place the `+4aec` utility target at the target point, or
  15 beside the partner's model ball. They set the facing `+3c80` and turn with
  `+654`.
- **Actions:** phase 0 turns with action 489; phases 12, 16, 24, 28, 36 and 56
  perform actions 465, 465, 86, 510, 351/352 (`+6e4`) and 432.
- **Tail at remainder 1:** fails on target overlap, partner Case overlap, the
  partner's `+3e0c`, or a partner goal that changed.

States 64 (`5bf5fc`) and 67 (`5bf6b4`), which these plans enter, are now
dispatched; see the State 71 section.

## Bugs

- [Plan 24 sorts the pet behind the bowl before it docks](bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md) (original game): Plan 24 draws the pet behind the bowl before it docks, so the bowl's physics shoves the bowl.
- [Sunbathing ignores which rectangle it picked](bugs/original/sunbathing-ignores-the-rectangle-it-picked.md) (original game): Plan 95 overwrites the random rectangle index it drew.
- [A dog swapping its toy for a stick or a bone stopped the game](bugs/port/dog-swapping-a-toy-stopped-the-game.md) (port): Plan 97's router had no route for the old toy's deletion.
