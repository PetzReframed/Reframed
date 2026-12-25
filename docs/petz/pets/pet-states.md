# Pet states

[Documentation](../../README.md) | [Pets](README.md)

Coverage of the original pet state machine: which states are dispatched, and the behaviour of individual states such as eating, tossing, nipping, being thrown or held, fetching and swatting.

## Pet state coverage

`newState` IDs are registry indices (`551fc0` returns its argument), so each ID
names one state descriptor. Most constructors call `524a40(id, tag)` and then
store their vtable. The inline registrations for IDs 3–8 and 12 store
`25000 + id` in `+10`; for example `0x61af` is 7 and `0x61b4` is 12. ID 0 is
`5bf354`, and IDs 52–55 are the petting states. Execute is vtable slot 1. Sizes
run to the end of the body (first `ret` before padding).

The "Reached from" column says how the original could enter each
undispatched state. Entering one in the port stops at
`executeNativeStateVirtual`. The table counts 83 of the 86 states as
dispatched and 3 as undispatched. None of the 3 can be entered in normal play;
see [Undispatched states](#undispatched-states).

| ID | Descriptor | Execute | Bytes | Dispatched | Reached from (undispatched only) |
| ---: | --- | --- | ---: | --- | --- |
| 0 | `5bf354` | `524ac0` | 100 | yes |  |
| 1 | `5be0f8` | `504250` | 2842 | yes |  |
| 2 | `5be108` | `504e10` | 826 | yes |  |
| 3 | `5bf180` | `524b80` | 868 | yes |  |
| 4 | `5bf170` | `524f70` | 8538 | yes |  |
| 5 | `5bf160` | `527150` | 1553 | yes |  |
| 6 | `5bf150` | `5277f0` | 226 | yes |  |
| 7 | `5bf140` | `527960` | 264 | yes |  |
| 8 | `5bf130` | `527af0` | 342 | yes |  |
| 9 | `5be168` | `507f90` | 3827 | yes | |
| 10 | `5be178` | `508f30` | 5896 | yes |  |
| 11 | `5be188` | `50a6e0` | 1575 | yes |  |
| 12 | `5bf120` | `527cd0` | 2257 | yes |  |
| 13 | `5be158` | `5075a0` | 2381 | yes |  |
| 14 | `5be128` | `505320` | 3295 | yes |  |
| 15 | `5be138` | `5060a0` | 2703 | yes |  |
| 16 | `5be148` | `506bd0` | 2347 | yes |  |
| 17 | `5bddec` | `4f81a0` | 1436 | yes |  |
| 18 | `5bdf3c` | `4fb880` | 508 | yes |  |
| 19 | `5bdf4c` | `4fbb20` | 1421 | yes |  |
| 20 | `5bdf7c` | `4fc7c0` | 518 | yes |  |
| 21 | `5bdf5c` | `4fc150` | 733 | yes |  |
| 22 | `5bdf6c` | `4fc4d0` | 588 | yes |  |
| 23 | `5bdf8c` | `4fca70` | 265 | yes |  |
| 24 | `5bdf9c` | `4fcc20` | 721 | yes |  |
| 25 | `5bdfac` | `4fcfa0` | 425 | yes |  |
| 26 | `5bdfbc` | `4fd1d0` | 262 | yes |  |
| 27 | `5bdfcc` | `4fd380` | 209 | **no** | never: only Pet `+6f0`, which nothing calls |
| 28 | `5bdfdc` | `4fd5d0` | 1097 | yes |  |
| 29 | `5bdfec` | `4fdaa0` | 572 | yes | Plans 9 and 64 via Pet `+6b0` |
| 30 | `5bdd50` | `4f6650` | 381 | yes |  |
| 31 | `5bdd60` | `4f6890` | 1276 | yes |  |
| 32 | `5bdd70` | `4f6e30` | 1226 | yes |  |
| 33 | `5bdd80` | `4f73a0` | 366 | yes |  |
| 34 | `5bdd90` | `4f75b0` | 870 | yes |  |
| 35 | `5be1a8` | `50b1f0` | 879 | yes |  |
| 36 | `5be01c` | `4fde60` | 287 | yes | Plan 23 via Pet `+67c` |
| 37 | `5be02c` | `4fe020` | 1304 | yes | eat; Plan 24 eatDrinkFromBowl via Pet `+680` |
| 38 | `5be03c` | `4fe5e0` | 356 | yes | trick wait; Plan 103 trickPreWait via Pet `+684` |
| 39 | `5bdddc` | `4f7cd0` | 1097 | yes |  |
| 40 | `5bddfc` | `4f87e0` | 889 | yes |  |
| 41 | `5bde0c` | `4f8be0` | 471 | yes |  |
| 42 | `5bde1c` | `4f8e60` | 446 | yes |  |
| 43 | `5bf2c4` | `5215e0` | 433 | yes |  |
| 44 | `5bf2d4` | `521840` | 514 | yes |  |
| 45 | `5bf2e4` | `521af0` | 1315 | yes |  |
| 46 | `5bf2f4` | `5220c0` | 817 | yes |  |
| 47 | `5bf304` | `5224a0` | 815 | yes |  |
| 48 | `5bf314` | `5228b0` | 6043 | yes |  |
| 49 | `5bf324` | `5240f0` | 1425 | yes |  |
| 50 | `5bf5ec` | `575890` | 898 | yes | Plan 44 via Pet `+69c` |
| 51 | `5be198` | `50adb0` | 924 | yes |  |
| 52 | `5b9cb0` | `4d4320` | 3929 | yes |  |
| 53 | `5b9cc8` | `4d5300` | 633 | yes |  |
| 54 | `5b9cd8` | `4d5600` | 167 | yes |  |
| 55 | `5b9ce8` | `4d5750` | 122 | yes |  |
| 56 | `5bf7a4` | `57c5a0` | 174 | yes |  |
| 57 | `5bf7b4` | `57c6f0` | 441 | yes | Plan 93 via Pet `+704` |
| 58 | `5bf774` | `57b700` | 920 | yes |  |
| 59 | `5bf784` | `57bb40` | 2169 | yes |  |
| 60 | `5bf794` | `57c440` | 188 | yes |  |
| 61 | `5bf7c4` | `57c950` | 1635 | yes | Plan 106 via Pet `+71c` |
| 62 | `5bf6f4` | `578bb0` | 3443 | yes |  |
| 63 | `5bf704` | `579a00` | 747 | yes |  |
| 64 | `5bf5fc` | `575cc0` | 410 | yes |  |
| 65 | `5bf624` | `576070` | 2745 | yes | |
| 66 | `5bf614` | `575f00` | 203 | yes |  |
| 67 | `5bf6b4` | `578240` | 1227 | yes |  |
| 68 | `5bf6c4` | `5787b0` | 633 | yes | State 67 |
| 69 | `5bdebc` | `4fa960` | 462 | yes |  |
| 70 | `5bdecc` | `4fabd0` | 409 | **no** | never: no `NewState(70)` anywhere |
| 71 | `5bdedc` | `4fadf0` | 954 | yes |  |
| 72 | `5bf384` | `529c90` | 1073 | yes |  |
| 73 | `5bf834` | `581fa0` | 914 | yes |  |
| 74 | `5bf844` | `5823e0` | 728 | yes |  |
| 75 | `5bf854` | `582760` | 659 | yes |  |
| 76 | `5bf3ec` | `52e940` | 985 | yes | Plan 60 (+6cc) |
| 77 | `5bf3fc` | `52edc0` | 971 | yes | Plan 60 (+6cc) |
| 78 | `5bf40c` | `52f230` | 684 | yes |  |
| 79 | `5bdeec` | `4fb250` | 313 | yes | toss; Plan 98 tossSpriteWithPet via Pet `+714`, and State 81 |
| 80 | `5bdefc` | `4fb430` | 281 | yes | toss wait; Plan 98 via Pet `+714`, and State 79 |
| 81 | `5bdf0c` | `4fb5d0` | 300 | yes | toss catch; State 80 |
| 82 | `5bde4c` | `4f97c0` | 964 | yes |  |
| 83 | `5bde5c` | `4f9c30` | 1665 | yes |  |
| 84 | `5bde6c` | `4fa360` | 197 | yes |  |
| 85 | `5be118` | `5051f0` | 136 | **no** | error recovery only: Pet `+904` from `4f3612` |

### Undispatched states

A state is entered only through `PetSprite::NewState` (`4d32f0`, export 5591).
`tests/petz/test_native_pet_state_entries.py` scans all 131 calls to it in the EXE
and every module.
- **State 29, StateLeanOnLedge (`4fdaa0..4fdcdb`):** reachable and ported in
  `web/petz/native-pet-state-lean-on-ledge.js`. Pet `+6b0` LeanOnLedge2 (`4f48b0`)
  enters it. Plan 9 `captureSprite` (`554e7e`) and Plan 64 `pickUpSprite`
  (`563372`) call `+6b0` in phase 44, passing their ledge (`+c0`) and target.
  - Entry clears `+4b6c`, looks forward (`+3ac`) and plays action 0x355.
  - On cue 2, if `+38c` finds the target within 70 of the mouth (ball 3), the
    pet grabs it with `+394` and calls the target's `+274`.
    Canonical Enchanted and Haunted Boxes reach their original no-op
    `SetUsed` (`ret 4`) through this route. This repairs a port dispatch
    omission; copied tables, Host tables and unrelated slots remain outside
    that allowance. Real-allocation dispatch regressions cover both Boxes,
    without claiming natural State 29 browser coverage.
  - The first completed script tests a box around ball 3 (x ±10, y −30 to
    +70) against the target's `+328` rectangle. A hit sets `+4b88`, looks
    forward and plays 0x63f. A miss clears `+4b88` and plays 0x63e.
  - After a hit, the next completed script ends the goal with 3 if the target
    is in the mouth (`+330c`), otherwise 4. After a miss, a 20% roll ends it
    with 4; otherwise the pet plays 0x63e (80%) or 0x63d and tries again.
- **State 27, StateRegrabSprite:** only Pet `+6f0` RegrabSprite1 (`4f51d0`)
  enters it. No code in the EXE or any module calls `+6f0`.
- **State 70, StateSniffer:** no call passes 70. The computed arguments give
  only 73–78, 82, 83, and 0, 44 or 47 (State 43's next state from `+528`).
  Modules pass 1, 25, or the ids of their own states. Those states register
  with tags 25085–25090, so they get new ids after the 86.
- **State 85, StateFailSafeState:** only Pet `+904` FailSafe (`57e550`)
  enters it, and only `PetModule::DoDrawFrame`'s catch handler (`4f3612`)
  calls `+904`. It runs for error 7, which the raw frame cache raises when a
  pet's `.bdt` frame group fails to load. The handler gives FailSafe to that
  pet. Outside the pet-door States 14 and 15, FailSafe resets the pet and
  enters State 85. The port does not model this handler (see
  `web/petz/native-world-update.js`), so State 85 is not ported. It is left
  out during development. With intact game files the
  error never happens, and a port error that stops the game is easier to find
  than a pet silently reset. Port the handler and State 85 together near the
  end, once the port is stable.
- The 32 breed modules list `+6f0`, `+6b0` and `+904` only in their vtables.

States 36, 50, 57 and 61 are dispatched for the plans in batch J and Plan 106.
- **State 36 (eat a captured sprite, `4fde60..4fdf7c`):** entry clears `+4b6c`
  and requests action `0x9f`; exit calls `+600`. While bit 2 of `+3068` is set
  and the mouth (`+3310`) is not ball 3, it attaches the `+4b1c` target to ball 3
  (`+394`). Once `+4b6c` latches or `+330c` holds a sprite, bit 0 eats it through
  Pet `+4d4` and ends with 3. A completed script otherwise ends with 4.
- **Pet `+4d4` (`4fe750`) and `+4d8` (`4fe890`), eating:**
  - `+4d8` applies the food. Caffeine (`+18c(0x11)`) raises row 6 for a mature
    pet below `+72c(6)` 50 and alerts `+820(1)`. Food kind 6 raises row 4 by 10
    and retargets `+3f28`. Other food raises rows 1 and 2 through `+410` ranges
    (a 25% roll lifts a zero portion to 1), and PetzInfo `+38` stores `time(0)`.
  - `+4d4` then posts event 14 (when `+18c(16)` or `+18c(17)` is 100) and
    event 10. It sets the blink byte `+3e35` when attitude 37's picked state
    matches the food kind (0:3, 1:4, 2:5, 3:6, 7:7).
  - Both live in `native-pet-eat-food.js`; the pickup-sprite state also routes
    `+4d4` there.
- **State 57 (steal a held toy, `57c6f0..57c8a6`):** entry references the
  peer's held sprite at `+4ab0`. Without one it ends with 4; otherwise it gazes
  at it and requests `0xd6`. It ends with 4 once the peer lets go. On a
  completed script within 30 of ball 3 (`+390`), the peer pauses, the toy
  attaches to ball 3, it is notified (`+274`), the peer gets event 42, and the
  pet enters state 58. Canonical Enchanted and Haunted Boxes reach their
  original no-op `+274` callback here; the port previously omitted them from
  this dispatch gate. The allowance is limited to that slot and registered
  root tables. Real-allocation regressions verify event 42 and the State 58
  request, without claiming natural stealing or full State 58 gameplay.
- **State 50 (jump to the ceiling, `575890..575c0f`):**
  - Entry stands up, gazes at the target (rate 2000) and sets `+3048`. It queues
    a ±0x40 turn (also stored in `+3ccc`) and primary `04` for ball 6 to the
    view top, then requests `0x96`. Exit clears `+3048` and calls `+3ac`.
  - Once latched, a target nearer than `+3e04` ends with 4.
  - Completed scripts lift the draw point by ball 6's depth below the view top,
    count up (after three, a 20% roll ends with 3), alert `0x16` on a 30% roll,
    and pick `0x97` or `0x98`.
- **State 61 (tug against the cursor, `57c950..57cf68`):**
  - Entry references the toy at `+4a90` and marks it held (`+3ca0`, `+3ca4` = 3).
    It attaches the toy for ball 13 with `+fc` and hides that ball (`456ff0`,
    now shared in `native-ballz-omission.js`). It looks at the cursor, sets force
    feedback to 0.3 when it differs, aims (`+3c8`), clears layer 0, and requests
    `0x209` and action `0xcd`. Exit calls Pet `+628`.
  - Each update compares the rounded mouth-to-cursor distance with the
    toy-ball-to-mouth distance (`455140` through `getGazeBallOffset`), together
    with the toy's `+31c8`. Until latched, it rolls the `+8d0(0x2d3, 1, 2)` cue
    (cats only, via `+b8`) and the `0x26` alert. It releases the toy (`0xd5`)
    when the Case does not hold it, or yanks (`0xd1`, then `+628`) past 50.
  - Completed scripts alternate `0xcd`/`0xce` and `0xcb`/`0xd3`. `0xd3` queues
    primary `0x61` toward the cursor's ID and sets the `+1e0` aim rate to 100.
- **Pet `+628` (`57d240`):** unpauses unless `+4b88` is set, and restores force
  feedback (1.0, then command 7) when it is 0.3. It releases the toy (`+3ca4` is
  1 when the mouth holds it), shows ball 13 again, and resets three aims.

State 59 (tug, `57bb40..57c39f`) is dispatched. It is entered through
Pet `+718` (Plan 20 defendToy) or by user tugging.
- **Entry:** turns the goal manager off (`+2c(0)`). It references the toy
  (`+4aa0`): against the cursor, the pet's own held sprite, with force
  feedback set to 0.3 (`5bf768`); against a peer, the peer's held sprite.
  Turned more than 64 from the peer, the pet attaches to it through `+3b7c`
  (code 2). It snapshots the toy point and its own facing, and requests
  actions 0x61 and 0xcb.
- **Each update:**
  - If the other side still holds the toy (the cursor with neither Shell
    `+2da` nor `+2db` set, or a peer outside state 58), the pet lets go
    (`+620(1)`) once the toy moved at most 10. Otherwise it pulls into
    state 60, with action 0xd4 against a peer or 0xd5 against the cursor.
  - When the toy moves more than 30, or the pet turns more than 90 while
    in the tug action, a cursor tug yanks. There is a 1% chance of keeping
    the toy (state 56), unless the toy's `+18c(5)` is 100.
  - A cursor tug turns toward the drag in steps of at most 2 and aims the
    `+1e0` fudger.
  - A completed script can end the tug, or, against a pet, hand the toy
    over through `+61c` (`57cfc0`, state 58) on a 25% roll. Otherwise it
    picks the next tug action (0xcb, 0xd3, 0xdb or 0xdc).
  - Every update ends with `+624` (`57d030`). For the cursor, it warps the
    pointer onto the toy (`45f250`), which in the port pulls the game's view
    of it ([the pulled pointer](petting-and-cursor.md#the-pulled-pointer-setcursorpos-and-clipcursor));
    during the pet's tug action (`+8b4(0xf)`) it instead shifts the pet's draw
    rectangle by the cursor's movement. Otherwise it shifts the pet's draw
    rectangle by the toy's movement, unless the hold kept it within 5.
  - The toy in the mouth answers `+38` (SetDrawPoint `4a80a0`), `+18c`
    (`4206c0`) and `+224` (`4a88b0`) through the toy virtuals for every Family
    Room toy, ball, chew, disc, doll, Plush, Bone, Stick, Tug Toy, Milk Bottle,
    Auto-Rolling Ball and Enchanted or Haunted Box, as in the pickup states.
- **Exit:** restores force feedback (rate 1.0, then command 7) and calls
  `+620(0)` unless the next state is 56, 58 or 60.

### States after a tug and after a wall drop

These states live in `web/petz/native-pet-state-tug-ends.js` (56, 58, 60) and
`web/petz/native-pet-state46.js`. Each reads its next state from the machine's `+c`
(`48fe80`, i.e. `+3d08`) and the partner's current state from `+8` (`45b580`,
`+3d04`).

- **State 56, keep toy** (`5bf7a4`, `57c5a0..57c64d`): State 59 enters it.
  - **Entry:** `+84(2, 5)`, `+bc`, then action `0xcc`.
  - **Each update:** a completed script enters state 34, the cursor snag-hang.
    Otherwise it follows the cursor's geometry through `+4a4` (`4f7920`).
  - **Exit:** calls `+620(0)` unless the next state is 34.
- **State 58, hand over** (`5bf774`, `57b700..57ba97`): entered through `+61c`.
  - **Entry:** turns the goal manager off, looks at the partner, and requests
    actions 0x61 and 0xcd with alert 0x26. Facing more than 64 away, it takes
    the partner's `+3b7c` link over with code 2.
  - **Each update:**
    - A 25% roll repeats the alert.
    - A held toy whose `+18c(5)` is 100 is turned through its `+110`. Pet
      `+374` cleans only its own argument, so the toy receives
      `(666, angle, 666, 1)` and only its middle axis is set, immediately.
    - If the partner is in state 58, this pet enters state 59 with action
      0xcf. Any partner state other than 59 sends it to state 60, with action
      1 or 0xd5 on a 50% roll.
    - Completed scripts mirror the partner's pull actions 0xdb/0xdc as
      0xd9/0xda, or pick 0xcd/0xce.
  - **Exit:** releases the link and calls `+620(0)` unless the next state is 59
    or 60.
- **State 60, pull** (`5bf794`, `57c440..57c4fb`).
  - **Entry:** resets the stack and layered actions, stops the pet's own cached
    sounds (`48c930`), and requests `+4b30`.
  - **Completion:** a completed script latches `+4b6c` and calls `+620(1)`.
  - **Exit:** calls `+620(0)` only when not latched.
- **State 46, wall drop** (`5bf2f4`, `5220c0..5223f0`): State 45 enters it when
  a cat drops from a wall.
  - **Entry:** picks the view side nearer the pet's `+318` point and offsets
    1.5 × `+3e04` (`5ae378`) inside it, rounded half away from zero. It queues
    a primary `04` approach to that x at the view top (ball 6), then calls
    `+8dc(2, 1)`.
  - **Completed scripts:**
    - Once latched, the goal ends with 3.
    - Otherwise a 25% roll picks action 0x18a or `+3ac`.
    - The cat leaves when an 80% roll fails after the first repeat, or when it
      reaches either view edge: it latches, transitions to `+8b4(1)` through
      `480330`, and adds action 0xd2 on a 50% roll.
    - Otherwise it repeats 0x1bd (after three repeats, on a trait-0 roll read
      before its draw), 0x28d (20%, with `+4958` 1) or 0x1d3.

State 68 (`5bf6c4`, `5787b0..578a28`, in `native-pet-state67.js`) keeps a cat
drinking from the bottle in her mouth with action 0x11a. The cursor taking the
bottle back ends the goal with 4; otherwise it runs State 67's completed-script
loop without the infant test, and exit drops the bottle (`+3a0(-1, 666)`). While
she carries it, the pet update calls the bottle's EdibleSprite `+2f0`
(AlignToPet `4ecc30`), which keeps it at her mouth (mode 3). A live run
(`tests/petz/native-pet-milk-suckle-original.test.mjs`) reaches Plan 94, State 67
and State 68 through real mouse input; see
[the Milk Bottle and suckling](../world/toys-in-the-port.md#the-milk-bottle-and-suckling).

The pet update calls `+2f0` on any carried sprite with adjective 0 = 6 and
adjective 5 = 100; the second is written only by ToySprite3D's Init3D
(`4ec391`). Those sprites are the Milk Bottle, Bone and Fish Bone, Stick and
Driftwood, Tug Toy, Auto-Rolling Ball, and Sprite_Dirt (`5aeec0`; Init `499fc0`
passes type 6). All of them hold AlignToPet at `+2f0`. Garments hold it too but
have adjective 0 = 1. Sprite_Dirt is in the port's default;
whether a pet can carry dirt was not observed, and dirt's `+2f8`
(suckling mode only) is not ported.

The port's default for `updatePetCarriedSprite` reads the carried sprite's table
once and picks the ToySprite3D or Sprite_Dirt `+2f0` from it, as `4d3256` reads
`[ebp]` once for the `4d326e` call. (The Sprite_Dirt addition first read it a
second time; `native-update-factories-sixteenth-fast.test.mjs` seed 197 caught
the extra read.)

### Held state 9

State 9 (`5be168`, `507f90..508e82`) runs while the player holds a pet with the
cursor or another pet carries it. The pet update input phase enters it when the
cursor grabs the pet. `+3ee4` is the holder, and it is null while the cursor
holds the pet.
- **Entry:**
  - Turns the goal manager off (`+2c(0)`), publishes the pet in Shell `+2c8` and
    clears the `+3b7c` attachment.
  - Resets `+84(2,5)`, `+bc` and `+d8(0)`.
  - For a cursor grab, sets the input cursor (`45f0f0`, `45eb20`) and the device
    rate to 0.8 (`5be0f0`).
  - A sprite attached (`+330c`) at a ball other than ball 3 is detached with
    `+3a0(50, 666)` (`DetachSprites`, `4b6ee0`). A pet that carries a sprite
    (`+3ef4`) detaches it with `+3a0(-1, 666)` unless it is a mother carrying
    her newborn (`+4900`, `GetDependentID`). A pet in the Case (`+358`) moves to
    the current scene (`4cdec0`).
  - Stops its own sounds (`48c930`), then picks the first action:
    - 0x80 when it is asleep, Shell `+30` is set and it is not an infant (with
      alert 0x13 when full, and `+3e80 = 100`);
    - 0x75 or 0x77 for an infant, by the holder's mouth ball;
    - otherwise 0x73, or 0x255 when Shell `+30` is clear.
  - Queues `+90(0x40000010, holder id, 0x40000063)`.
- **Exit:** restores the cursor, device rate 1.0 and command 7. Unless the next
  state (`+3d08`) is 10, it resets the `+1e0` drift and the `+350`/`+298` fudgers.
  It then clears `+3358` and calls `+220(0, 0)`.
- **Each update:**
  - A released cursor button (Shell `+2d0`) or `+490c` drops the pet into state
    10.
  - A pet that is being carried aims `+1e0` at the holder's heading + 0x40.
  - Near a Door (`+3e4`, `4b78c0`: within 75 of its centre) it swings ±0x80.
  - Otherwise it drifts once by `rand2(-3,-1)` or `rand2(1,3)`.
  - It then keeps ball 2 under the cursor (offset by half the ball diameter) or
    under the holder's ball, through `+328` and `+2c`.
- **Completed scripts:** the pet becomes annoyed (`+2e8(6)` above 50, or a
  `+410(3,25,0)` roll unless `+75c`, which is `5756d0`: `+414(self,3)` equals
  100), restless (`+2e8(4)` above 50) or calm (`+414(self,2)` of at least 50,
  then a 90% roll).
  - A mother held more than twice `+3e04` away from her newborn, which she is
    not carrying, alerts with 0x15 and requests 0x79, then falls into state 10
    once `+4b68` is at least 1.
  - A pet being carried requests 0x75 or 0xa7.
  - Otherwise there is a 90% or 75% fuss (alerts picked by `490a30`, then 0x78)
    or the `+3e80` counter: every fifth count can add 50, against an age-scaled
    roll on trait row 8. At 100 the pet requests 0x81, at 50 or more `+3d0` and
    0x7c, otherwise 0x74.
  - With `+4911` set it adds a 90-update emotion about the cursor (ID 6 or 4)
    to the emotion manager `+3d54`, then alerts and requests 0x7b.

The original compares the newborn with `+3ef4` through a temporary `5b6400`
owner link that it unlinks before any other call. The port compares the
target directly. `tests/petz/native-pet-state9.test.mjs` and
`tests/petz/test_native_pet_state9.py` cover it.

### Fetch catch and drop states 20 and 26

Plan 65 `playFetch` enters State 20 through Pet `+6fc` and State 26 through `+710`.
State 32, entered through `+6e8`, was already dispatched.

- **State 20** (`5bdf7c`, `4fc7c0..4fc9c5`) is the catch.
  - **Entry:** queues primary `04` toward `+3cc4`/`+3cc8` with ball `+3cb0`, then
    requests `+4b30`.
  - **Catch flag `+4b88`:** set only for action `0x39`. A pet is eager when
    `+72c(self, 8)` is below 30 (`4db2b0`) and `+414(self, 5)` is below 75. A
    10% roll always catches. With `+414` under 20, a 90% roll also catches;
    otherwise eagerness decides. Above 25, a second roll against
    `+410(5, 100, 0)` confirms the catch.
  - **Flagged pets** request action `0x3a`. If eager, they also spend
    `rand2(1, 3)` on `+418`, which is a bare `RET 12`.
  - **Each update:** on `+3068` bit 2, an unflagged pet with the target within
    `+38c(target, ball, 50)` attaches it (`+394`), notifies the target's `+274`
    and ends with 3. A finished script ends with 4. The `+274` reaches the toy's
    own SetUsed for every toy class the play selection offers, as State 81's catch
    does: Family Room toys, both Boxes, the balls and Flying Disks, the starter toys
    and the Picture Frames.
    Canonical Enchanted and Haunted Boxes reach their original no-op
    `+274` callback here; the port's target gate previously omitted them.
    This does not establish natural selection of Boxes for fetch.
  - **`+38c` with a pet target** (CharacterSprite `4b6b10..4b6bc1`): when
    `+270(target)` holds, `4b6b46` calls the target's own state machine at
    `+3d00` through its `+8`, which is `45b580` (`mov eax,[ecx+4]`) in the
    three Pet state tables (`5b7dc0`, `5b8858`, `5b9270`). States 1 and 2
    refuse the attachment. The port reads `+3d00 +4` for those tables, the
    breed state tables and the Mouse state table, as the paired-script state
    and the earlier Mouse branch already did.
- **State 26** (`5bdfbc`, `4fd1d0..4fd2d5`) is the drop.
  - **Entry:** requests `+4b30`.
  - **Each update:** on bit 3 it pauses with `+3a0(-1, 666)`. If the mouth holds
    `+330c`, it tosses that sprite. The length is 80 when `+270(held)` holds,
    otherwise 50. The angle is `rand2(0x60, 0x80)` multiplied by
    `490a00(1, -1)`. The length is pushed before `490a00`, so `490880` receives
    it as its third argument.
  - **Toss target:** the resulting point goes to the held sprite's `+298`.
    Toys route through the Case-phase root. A held pet's `+298` (`4a89e0`) is
    not recovered and reaches the explicit unknown hook.
  - **Completion:** a finished script ends with 3.

## Eat state 37 and toss states 79–81

`web/petz/native-pet-state37.js` and `web/petz/native-pet-state-toss.js` dispatch these
states by descriptor.

**State 37 `eat`** (`5be02c`, `4fe020..4fe535`, entered through Pet `+680` from
Plan 24):
- **Entry:** the target is drunk (action `0x19d`) when it casts to
  `SpriteDrinkable` or its `+18c(7)` is 14, and eaten (`0x19c`) otherwise. A
  target within 64 that is not type 6 is mouthed with ball 3. Here `+e8`
  cleans one argument, so `+394` receives the pre-pushed `(0,-1,0,0,1)`. The
  target's `+318` point is snapshotted.
- **Exit:** sets `+3ed4` when `+72c(4)` exceeds 10, then pauses
  `+3a0(-1, 666)`.
- **Each update:**
  - Ends with 4 once the target moves 3 or more, or once the mouth ball (3)
    reaches the target's `+328` bottom. The `4098f0` diagnostic in between is a
    `RET`.
  - Bit 17 of `+3068` applies a bite: a bowl `+2f4`/`+2f8` refill check
    records `MSCK` history and calls `+730`. Eating then applies Pet `+4d8`
    (75% roll, or always for type 6) and the target's `+254`, and resets when
    `+250` drops to `+25c`. Drinking runs the drinkable subobject's `[0]`/`[4]`
    and clears `+3e35`.
- **Completed scripts:** eating ends with 3 when trait 1 is 100 and a
  `+410(0,0,100)` roll passes, or when the target is empty. Drinking may end
  with 3 after three sips (10%).

The pet's own RTTI hierarchy (`CatSprite`/`DogSprite` → `PetSprite` → …)
contains neither `SpriteDrinkable` nor `Sprite_Bowl`, so both casts yield null
for pet targets. Constructed Family Room toys cast to `Sprite_Bowl` only when
they are one of the seven [bowl modules](../world/toys-in-the-port.md#sprite_bowl-in-the-port), and
to `SpriteDrinkable` only when they are one of the three
[mugs](../world/toys-in-the-port.md#sprite_hotc-in-the-port). That cast returns the mug's subobject
at `3c68`, and the drink branch (`4fe308..4fe321`) calls that subobject's own
`[0]` (`DoDrink`, `49c900`) and `[4]` (`IsMoreToDrink`, `49c930`). The first
sip empties a mug, so `IsMoreToDrink` is false and the pet resets with
`+84(0, 5)`. Drinking never runs Pet `+4d8`. A bowl's
`+250`/`+254`/`+25c`/`+2f4`/`+2f8` run the recovered `Sprite_Bowl` bodies.
Other food sprites, and casts on other targets,
still go to `invokeNativeState37TargetVirtual`/`castNativeState37Target`,
falling back to explicit unknown hooks. Water bowls have `+18c(7)` 14, so they
are drunk; their drinkable subobject is absent and the drink branch only clears
`+3e35`. The eat goal's own food search never offers a water bowl
([quirk](../original-game/quirks.md#a-hungry-pet-does-not-look-for-water)).

Treats from all eleven [treat boxes](../world/toys-in-the-port.md#sprite_tbox-in-the-port) are
Family Room toys of kind `treat`. State 36's `+4d4` (eat a captured sprite)
reads their adjectives through the toy virtuals like any other food. A treat
box dispenses through its own module's `DLLNew(2, path, 1)` and keeps one
treat in its Host; the drop-target response 2 on a box goes to the box's
`MoveAlpoInside` (`4a4c90`).

**Eat-event reactions.** Pet `+4d4` posts event 10 for the eaten sprite. When
the pet's event dispatch handles that row it runs:
- **Pet `+7b8`** (`501f50..501f6d`): `+3a0(-1, 666)` releases the mouth script,
  then the event's first sprite gets `+6c(1)`. Every Family Room toy class
  keeps Alpo's `+6c` (`4a85e0`), so the eaten treat is marked for deletion
  (`flag1c8`). The port's actor removal and the non-shutdown Host teardown in
  Alpo destruction reach that body for Family Room toys.
- **Cleared BallState rows keep stale words.** Clearing a pickup attachment
  (`+104`, Ballz `454a70`) destroys each BallState row through `4929b0`, which
  unlinks the row but never clears its `+c` sprite word. After an eaten treat
  is freed, the pet's retained vector can therefore still name it. Native code
  never reads those words: the next attachment (`454940`) constructs the rows
  before assigning them. The port's row view (`rows` in
  `native-script-attachment-core.js`) used to read each row's `+c` while
  choosing the row's canonical object, which threw on the freed treat at
  update 1,594 of the 3,000-update treat-box run. It chooses the row
  without reading its contents.
  The Cartesian pose cache copies the BallState into its frames' retained
  vectors (`45aee0`), and those rows keep the same stale words past their
  count. The heap frame geometry's row view (`references` in
  `native-heap-frame-geometry.js`) read them too and threw "pointer to an
  allocation that has not been freed" in 2 of 19 worker runs of the Beach
  travel check with the cat, within 20 updates of returning to the Family Room
  after the cat had dropped a held toy on leaving (the freed sprite was not
  identified). It chooses the row the same way, without reading it.
- **Pet `+7d4`** (`EventTreat`, `5035a0..5037c0`), when the target predicate
  `+798` holds: an event sent by the cursor, other than 19 or 8, calls `+7ec`.
  Then only events 0, 2, 4 and 20, and only when `GetTraitValue2(self, 16)`
  (Dogginess) is exactly 100, continue into a goal-building branch (`50361f`):
  - It scans the manager's ten goal slots (`0x140` apart). An eat goal (23)
    whose target `+798` accepts while `+35c` and `+330` both refuse ends the
    reaction.
  - So does an event the pet sent itself (event `+24`).
  - Otherwise it copies the sender (`+18`) and target (`+8`) references
    (`4ff830`, sender first) and adds goal 102 (`trainTricks`) at priority 99
    with (target, sender, -1, -1, -1) through `51a460` and the manager's `+10`.
    This is what starts [trick training](trick-training.md#trick-training-1).
  - The goal token sits at `+8` of the body's `0x148`-byte frame.

Treats and treat boxes also share the brush's exe bodies for SetUsed (`+274`,
`4a88f0`), the held-sprite geometry used by the shift-sprite update
(`+10c`/`+28`/`+3c`/`+40`/`+44`/`+48`), Draw (`+70`, `48d230`) and `+10`
(`4b2670`, not a pet), so a pet can pounce on, carry, draw and tug a treat.

**Pet `+4d8`** (`4fe890`, food effects):
- A positive `+18c(17)` raises trait 6 for a mature pet whose `+72c(6)` is
  below 50, and alerts with `+820(1)` regardless.
- Type-6 food raises trait 4 by 10 and is remembered at `+3f28`.
- Other food:
  - raises trait 1 by `+410(15,3,6)`;
  - raises trait 2 by `trunc(+18c(13) / +410(15,50,20))`, at least 1 on a 25%
    roll;
  - stamps PetzInfo `+38` with `time(0)`.
- A zero divisor faults natively.

**States 79/80/81 `toss`** (`5bdeec`/`5bdefc`/`5bdf0c`), entered through Pet
`+714` from Plan 98:
- **State 79 (throw):** continues the current toss action, or transitions to
  `+8b4(1)`. Its first completed script pauses, mouths the `+4b1c` sprite with
  ball 20 and requests `0x204`/`0x206`. The second enters State 80.
- **State 80 (wait):** gazes at the sprite with action `0x1b`. It catches (State
  81) once the latched partner (`+4b2c`) is in State 79 with exactly four
  stacked frames left (`481b90`).
- **State 81 (catch):** resets posture and requests `0x207`/`0x205`. On its
  second update it pauses the partner, mouths the sprite (AttachSprite, Pet
  `+394`) and calls the sprite's `+274(pet)`. A completed script ends the goal
  with 3 (15%) or throws again. The `+274` goes to the toy router for the
  Family Room toys, the Enchanted and Haunted Box roots (their `ret 4`), every
  ball module and every starter toy (SetUsed `4a88f0`, Sprite_Chew `495aa0`,
  Sprite_Fthr `49b790`, Sprite_Crab `4975b0` or the module's own body), and
  the Mouse keeps SetUsed `4a88f0`. Beside the Case the mouthing often fails:
  [a catch beside the Case can miss the toy](bugs/original/a-catch-beside-the-case-can-miss-the-toy.md).

Two built dogs play the whole game in a running world in
[the toss game test](../testing/goals-plans-and-states.md#plans-24-41-and-98);
natural Box toss selection and a browser toss workflow remain unverified.

## Nip states 76 and 77

Plan 60 `nipAtPet` enters State 76 (initiator, `52e940`) or State 77 (responder,
`52edc0`) through Pet `+6cc`. `web/petz/native-pet-state-nip.js` implements both states
and three Pet helpers:

- **`+5b0` (`52f540`, choose a nip):**
  - When the pet faces away from its target (within 30), a 0..100 roll picks
    action 0x106, 0x102, 0x104, 0x100 or 0xfe. It skips this when the previous
    nip was already 0x102/0x104/0x106.
  - Otherwise it offsets the target's mate point (`+8f4`) forward by 25 through
    the seven-argument `+3e0`, stores it in `+3cc4`/`+3cc8`, and queues an
    approach through `+90`: words 0x39/0x3a, turn `angle + rand2(0x78, 0x88)`, then
    04 at ball 10 and the point. It returns action 71.
- **`+5b8` (`52f6d0`, answer the peer):** returns 1 until the peer's `+4b8a`
  marks its action complete. It then maps 0xfe..0x108 to the next value up, and
  0x47 to an even/odd pick of 1 or 0xff (`490a00`). Anything else returns 0 after
  the no-op debug trace `4098f0`.
- **`+5b4` (`52f4e0`, end the nip):** acts once per nip (`+498c`). It pauses
  (`+3a0(-1, 666)`) when the mouth holds a pet, and when asked, calls
  `+84(0, 5)` and ends the goal with 3.

Both states share the same structure:

- **Entry:** looks at the target (`+68c`). If the pet faces more than 64 away,
  it moves the target off its `+3b7c` link and links itself to the target with
  code 2. It then picks its action (`+5b0` or `+5b8`) and leans with action
  0x5d or 0x61, depending on `+760` and a 50% roll.
- **Each update:** follows the partner's state machine `+3d00`. The initiator
  moves to state 0x4d when the partner reaches 0x4c. The responder answers a
  completed action and follows a partner already in 0x4e.
- **Ending:** low rolls end the nip in the counter windows 2..4 (5%) and above 4
  (10%). An unpaired 25% roll moves the pair to 0x4e or 0x4c; the responder
  first pauses its partner.
- **Exit:** clears the link and ends the nip, unless the pet's previous state is
  already the partner state.

`tests/petz/test_native_pet_state69.py` pins the inline-registration convention.
**State 28 (ride)** (`5bdfdc`, `4fd5d0..4fd9fd`) is entered from Plan 72 through
Pet `+6f4`.
- **Entry:** attaches `+3b7c` to the ridden `+4b1c` target. `+3b8c` becomes 3,
  or -1 without a target. The `+1e0` drift (`469cd0`, setDriftTarget) resets to 0.
  The pet queues primary `04` to `+3cc4`/`+3cc8` with its model ball 20 and
  requests action `0x53`.
- **Exit:** detaches the reference, resets the drift and sets `+214`.
- **Each update:** a 10% roll vocalizes (`+81c(0)`). While bit 0 of `+3068` is
  live, the goal ends with 4 if the target's `+318` point is more than 25
  (rounded) from `+3cc4`/`+3cc8`; otherwise `+4b6c` latches and the pet looks
  away (`+3b0`). Bit 3 clears the latch. While latched, the own draw point
  follows the target point minus the pet's ball-20 offset plus its centre (`+34`).
- **Completed scripts:** each one counts a ride. The pet dismounts with action
  `0x55` when the target's `+27c` speed is under 5.0, or after three rides on a
  `+410(5,50,5)` chance, provided trait 5 (`+414`) is above 50 and a roll stays
  under 75. Otherwise the goal ends with 3. The pet then looks around
  (`+3a8`/`+3b0`, 10% each), repeats action `0x54` while still riding, and
  sways the drift by ±1 within −5..5.

**State 45 (wall)** (`5bf2e4`, `521af0..522010`) is entered from the wall-jump
state.
- **Entry:** sets `+3ea0`. Cats (`+18c(1) == 0`) store wall action 303, or 464
  when the roll stays under the trait-0 value; dogs store 195. It calls
  `+8dc(2,1)`.
- **Each completed script:**
  - A falling cat whose `+318` drop below the view top is between `+3e08` and
    3×`+3e08` enters state 46, unless `+4958` is 5.
  - A cat with `+4958 == 5` and personality trait 5 (`530a80` on a
    `4be0f0(100,1)` value) climbs. It reissues the stored action while Pet
    `+538` still finds room. Otherwise it scratches (`0x1ea`), redraws
    `+4b68 = rand2(2,8)` and, after three climbs, leaves on a 25% roll through
    the `+8b4(1)` transition. It then moves to 464 (20%), 847 (25%) or 846 (50%)
    where there is room, else to 845, or from 845 to a random one of 464, 847
    and 846.
  - Other cats repeat up to four wall actions (scratch `0x1ea` weighted by
    100 − trait 0, `0x1eb`, or a vertical 303/464, or a random side 845–847)
    unless `+53c` reports 3. A 10% roll makes them leave instead.
  - Dogs repeat `+8c4` and leave on a 50% roll.
- **Pet `+538`** (`5247b0`): the room test for actions 464, 845, 846 and 847
  (up, right, left, down). It is true when the live `+28` edge clears the
  matching Shell view edge by more than half of `+3e04`, truncated.

`tests/petz/native-pet-states-28-45.test.mjs` (7 tests) and
`tests/petz/test_native_pet_states_28_45.py` cover both states and the room test.

## Thrown state 65

The ground-clamp and left-wall reflection paths use the numeric left edge of
the Shell rectangle. Canonical-storage regressions preserve the original
behavior for shifted and negative viewport origins; treating the rectangle
object as a number would incorrectly use zero.

State 65 (descriptor `5bf624`, execute `576070..576b28`, 2,744 bytes) is
entered through Pet `+750`. It covers the pet being held, thrown and
bouncing.
- **Entry:** stores the pet's own heading (`+374`) in `+4b90`, clears
  `+4b88`/`+4b89`/`+4b8a`, `+214` and `+384`, calls `+3bc`, plays a
  `490a00(0x5b1, 0x412)` cue through Pet `+8cc`, requests `+4b30` and calls the
  `+41c` no-op.
- **Pet `+8cc` (`57d620`):** the dog counterpart of the cat-only `+8d0`. When
  `+18c(1)` is 0 it pushes the layered action `(a0, -1, a1, a2, -1)` through
  `+b8`.
- **Exit:** sets `+214`, zeroes the `+1e0`/`+350` drift and the `+350` aim, and
  clears the holder (`+220(0, 0)`).
- **Before the first completed script (`+4b88` clear):** the pet only keeps its
  `+28` rectangle inside the Shell view and on the floor, through `+2c`. The
  floor query reads a frame point (`+0x18`) that this path never writes. The
  port keeps it in the `getNativeState65StackBytes` automatic frame, so the
  query sees the provider's bytes; production supplies zeros.
- **Pick up:** a fresh press (Shell `+2da` without `+2db`, or `+2d0` without
  `+2d1`) inside the pet's rectangle, while the cursor holds nothing, makes the
  cursor the holder (`+220`). It plays action `0x1e4` and cues `0x583`/`0x414`.
- **Throw:** releasing while held (holder is the cursor, both buttons up) clears
  the holder. Speed `+4b8c` is half the rounded distance between the current
  (`+2f8`) and previous (`+300`) mouse points. Heading `+4b90` is `+37c`
  between them, with `0x7fff` treated as 0. A pet thrown above the floor sets
  `+4b8a`, has at least speed 50, and its heading becomes
  `map0To100ToRange(|heading % 100|, 0, 30)` with the original sign.
- **Each flying update:**
  - It moves the draw point along `+4b90` by `+4b8c` (`490880`).
  - It reflects off the left and right view edges (signed heading, doubled
    overshoot), the floor (`|heading| > 64`, unless airborne or held) and the
    view bottom (`|heading| < 64`), with `128 − heading` normalized.
  - A bounce reduces speed by `|trunc((50 − speed) / 3)|`, plays cue `0x5b9`,
    and adds a `0x5b0`/`0x412` cue on a 40% roll when no layered frames remain.
  - Speed then drops by 3 below 35 and always by 1, or is set to 1 after a stop.
  - Every third frame (`+3e1c % 3`) of a free, moving pet, `+54c` runs and
    `+424` picks a peer into a temporary character reference. If the pet's
    ball-15 point lies inside the peer's rectangle and `+924` rejects the peer,
    the peer receives event `0x26` (`+790(0x26, Empty, pet)`).
  - Finally the `+1e0`/`+350` drift sways by `−cos`/`sin` of
    `π/128 · heading + π/2`, times half the speed. Speeds between 21 and 74
    count as 75.
- **Completed scripts:** a 3% roll ends the goal with 3. Otherwise `+4b88` is
  set and the pet plays `0x583` with action `0x1e4` while moving, or `0x1e3`
  when still.

**CaseZSort in state 65.** `PetSprite::HandleCaseZSort` (`51d9d0`) skips its
Case handling when the pet is in state 65 and its own `+21c` returns a holder.
`+21c` is `AlpoSprite::GetGrabbing` (`420960`, returns `+3c38`) in all three
executable Pet tables (`5b7e28`, `5b88c0`, `5b92d8`; slots `5b8044`, `5b8adc`,
`5b94f4`).

`tests/petz/native-pet-state65.test.mjs` and `tests/petz/test_native_pet_state65.py` cover
it. The original computes the sway in x87 extended precision; the port uses
doubles, so rare rounding at a truncation boundary could differ.

## Reached trip/skid and horizon-wait states

The locomotion branches at `526e9b` and `525d62` transition to States 7 and 8,
then return through the original automatic-frame cleanup. State 7 is
`StateTripAndSkid` (`527960..527a68`, descriptor `5bf140`); State 8 is
`StateWaitBelowHorizon` (`527af0..527c46`, descriptor `5bf130`). Executable RTTI
confirms both names. Their recovered entry/update/exit bodies preserve captured
random draws, drift and physics flags, floor comparisons and manager completion.
Focused tests, complete-body evidence and independent source review pass.

Original checks with the test male cat exercise actual State 7 entry/exit and State 8 entry
against pillow 102. In the latter, the original floor comparison immediately
returns to State 4 with zero wait attempts; the test does not force the pet to
remain below the horizon. Both checks retain balanced stack ownership and the
source fixture's save/disposal/recovery checks.

The following public two-pet observation verifies the territory store's 48 zero
bytes at tick 0 and records 681 completed pet updates before stopping at
application tick 382. The saved female cat reaches Goal 96, Plan 92 phase 8 and the unrecovered
owner `+66c` child; the test male cat is in Goal 36, Plan 53 phase 1. No numeric peer change
is recorded by the completed-update journal. The naturally changed relationship
save/reload requirement remains open. 

The bounded original naughty-plan checks also pass: Plan 57 enters actual
metascript children, while Plan 58 queries the original Case, obtains zero
targets and completes through its native phase 72 notification into phase 73.
That empty-Case result is distinct from a target-bearing mess sequence.

## Swatting contact continuation

State 62's four velocity outputs occupy 16 bytes each, matching the original
double-precision point returned by `4a89e0`. Integer point outputs remain eight
bytes and sound results remain 20 bytes. The native frame map is independently
verified: references occupy offsets `48..a8`, integer outputs `a8..c8`, velocity
outputs `c8..108`, and sound outputs `108..130` relative to the original stack
layout. A regression executes the real velocity writer and checks both doubles.

The latest public single-pet run passes actual swatting contact and reaches
application tick 1704: 1,670 elapsed world ticks and 1,662 pet updates across two
owners. A natural Door departure committed a compatible 59,148-byte save, with
fresh native-owner and independent-editor checks, followed by real Case
readmission. The run stops at State 63, `StateMayEndSwatting` (descriptor
`5bf704`, executor `579a00`), which is recovered below. Measured warm update
median is 66.8 ms and p95 is 107.7 ms in this run; these are development-machine
measurements, not a playable-speed target or deployment benchmark. Complete 2,000-world-update public
save/reload remains pending.

## Swatting completion state

State 63 `StateMayEndSwatting` (`579a00..579ceb`, descriptor `5bf704`)
retains the target-idle check, distinct strict/inclusive distance comparisons,
shared captured random generator, trait-based attempt limit, and species-specific
actions. Its four-byte incoming actor argument is reused as script-result
storage. Seven focused regressions, two original-executable checks, independent
full-body review and an original test male cat entry check pass. The original check
uses actual pillow 102 at distance 357 and retains balanced save, teardown and
recovery ownership.

The following public run completes 1,409 elapsed world ticks and 1,401 pet
updates across two owners. Native Door departure commits a compatible save,
verified through fresh native owners and the independent editor, followed by
Case readmission. It stops at the unrecovered Goal 32 executor (`5be470`), before
final public save/reload. The complete
2,000-world-update and naturally changed peer-relationship requirements remain
open; an individual path's progress depends on the shared native choices.

## Cat stalking state

Plan 92's Pet `+66c` entry (`4f3f70..4f3fdd`) retains its target before resetting
the script stack and entering State 31. The complete `StateCatStalking` body
(`4f6890..4f6d8c`, descriptor `5bdd60`) implements turning, close-target
completion, held-target waiting, viewport orientation and movement selection.
Its 40-byte frame preserves four local points and two reused argument cells.
The shared captured random generator remains distinct from the original action
chooser's fresh generator read. Existing action, movement, floor and Fudger
helpers perform the child operations.

Eight state regressions, two original-executable checks and independent full-body
review pass. The original test male cat check enters through actual Pet `+66c`, retains
the peer in the gaze reference, and verifies that exit clears the separate
stack-target reference while preserving gaze. Save, disposal, failure recovery
and retry remain valid. The combined Plan 92/entry/State 31 suite has 22 passing
checks. Natural peer
relationship persistence still requires the public two-pet outcome test.

## Hairball and held-object dropping

Goal40 `hairball` (`5401e0..54023f`, descriptor `5be4fc`) and Plan37
(`55c5a0..55c7d5`, descriptor `5bec98`) implement the original phase handling,
interior movement, shared random ranges, action requests and completion checks.
Component checks and executable evidence checks cover it. The original-resource fixture exercises actual Goal40/Plan37
dispatch, random interior locomotion and explicitly selected action410/404
phases, followed by compatible save/reload and teardown. A completed autonomous
cough outcome is not claimed.

State25 `StateDropSprite` (`4fcfa0..4fd125`, descriptor `5bdfac`) handles the
Plan31 drop child. Its scratch uses a 20-byte sound output and a four-byte
incoming argument alias. Native action selection, optional carried-pet release,
script event3, actual held-sprite capture, drop, optional destination Host and
manager completion retain the original order. Component tests and
source checks cover it, including all32 breed bindings for the direct carried-pet
getter. Optional
nonzero destination Host paths retain their existing dispatch boundaries; the
Plan31 drop supplies a null destination.

The original-room pillow has trait8=100 and correctly rejects pickup. A real
brush becomes eligible after eight ordinary world updates, when the pet's shelf
condition matches. Native attachment transfers its Host ownership to the test male cat;
actual State25 entry runs19 world frames to the original animation event3,
which releases the held reference and removes the brush from the pet's Host.
Compatible relationship save/reload, stack balance and actor teardown pass.
Neither held pointers nor script events are injected. This is an explicitly
entered component scenario, not a naturally selected gift exchange. 

The remaining direct gift-plan state dependencies19,24 and32 already have
source-backed dispatch and focused coverage. The broader State24 ingestion path
through Pet+4d4 remains a separate boundary; Plan31's selected entry supplies
flag0 and does not take that branch.

## Pre-stalk entry and continuation

Pet+6ec PreStalkSprite1 (`4f5160..4f51cd`, 109 bytes) retains its target before
capturing the live actor table, resetting stack0/5 and entering State30. It shares
the equivalent Pet+66c entry sequence, whose destination is State31. All 32
original breeds bind +6ec to that body. State30 (`4f6650..4f67cd`, 381 bytes,
descriptor5bdd50) retains the entry look target, action97 mapping, queue314,
script status, signed rounded-distance test and live manager completion. Its
24-byte automatic frame includes the two reused incoming argument cells.

Node tests and source checks cover the connected entry and state.
The original selected Plan92phase4 test enters State30 and completes 200 ordinary
updates per pet, compatible independent relationship save/readback and teardown.
The test does not install an owning
stalk goal or force subsequent phases, and does not establish a completed
natural stalking interaction. A natural two-pet session reaches this entry by
itself (at tick 2,192 of one session).

## Pouncing contact

A pouncing pet in State32/Plan92phase13 asks its target pet for `+274`. All 32 original breed tables inherit
Alpo Used4a88f0 and SetHolder4a86e0, with a no-op Pet sound-event override519180.
The pouncing/bounce-dock adapter composes those existing native handlers.
Component regressions and an all-breed binding check cover actual
holder/reference transfer, the speed29/30/NaN boundary and the live target reload
after attachment.

A 600-second natural observation of two cats (3,791 updates per pet, including sleeping and paired circling)
passes this contact without a missing-handler fault. Both numeric peer-value sets stay unchanged, so
it is a fault-free observation, not a passing relationship-persistence test
(see [natural two-pet observation](../testing/pets-together.md#natural-two-pet-observation)).

## Action-state licking continuation

State1 event13 calls the verified Pet+47c infant predicate (ages0..5).
Older pets enable the original licking flag. The 172-byte tail504c8d..504d39
uses existing trait and alert services for events14..16. Tests cover strict
50/20/10 percent thresholds, a captured random source, live event-mask reads,
and the saved trait-table alias across the trait-index callback. Component
tests and source and breed checks cover it. A completed
natural sleep-together interaction still requires original-resource evidence.

## Bugs

- [An interaction between pets could stop the game](bugs/port/peer-action-reset.md) (port)
- [Throwing a pet reads garbage first](bugs/original/throwing-a-pet-reads-garbage-first.md) (original game): State 65 reads an uninitialized floor point before its first script.
- [A catch attachment stopped the game at an unimplemented hook](bugs/port/pickup-attachment-stopped-at-an-unimplemented-hook.md) (port): The attachment test asked an unimplemented hook for a pet target's state.
- [A thrown pet with the Case in its room stopped the game](bugs/port/thrown-pet-near-the-case-stopped-the-game.md) (port): The Case z-sort did not route +21c for a pet in state 65.
- [Catching a fetched toy stopped the game](bugs/port/catching-a-fetched-toy-stopped-the-game.md) (port): State 20 had no route for the caught toy's +274 when it was a ball, a Flying Disk or another module toy.
- [Two dogs playing catch stopped the game](bugs/port/two-dogs-playing-catch-stopped-the-game.md) (port): State 80, the nip states and the catch attachment read a pet's state machine through the execution record's +3d00 slot, which holds the machine's table, and State 81 had no +274 route for balls and starter toys.
- [A catch beside the Case can miss the toy](bugs/original/a-catch-beside-the-case-can-miss-the-toy.md) (original game): AttachSprite refuses a catch when the toy and the catching dog are not both on the Case or both off it.
- [A cat catching the Mouse while pouncing stopped the game](bugs/port/cat-catching-the-mouse-while-pouncing-stopped-the-game.md) (port): The bounce-dock router lacked the Mouse table.
- [A pet picking up at the Enchanted Box or Haunted Box stopped the game](bugs/port/picking-up-at-the-enchanted-or-haunted-box-stopped-the-game.md) (port): The pickup states had no route for the two box classes.
