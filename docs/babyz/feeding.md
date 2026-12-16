# Feeding: high chairs, bottles, spoons and care fields

The baby eats from a Milk Bottle, from a spoon dipped in a food jar or bowl, or from food held out by the hand, and the Kitchen's high chairs seat it for a meal. This page traces how a baby gets into a high chair, how each way of feeding runs and ends, what a meal changes in the baby's care fields and where those fields are stored in a `.baby` save, and describes how the prepared Kitchen plays the bottle and spoon feeding. Addresses are virtual addresses in the fingerprinted `Babyz.exe`, or RVAs in the Milk Bottle module where the text says so, and come from reading them, not from a recorded session.

## Care fields in the save

`PetzInfo::SaveAPet` writes the LoadInfo header and then the baby's body, which begins with `PetzInfoPOD::StreamOut` (reached through `0x60136c` and `0x603f7e`). That routine (VA `0x603b72`) writes the 9-byte marker `pfmagic1`, 20 packed fields in 74 bytes, a 2,400-byte block and nine brain values. Its loop at `0x603d1a–0x603d40` calls each brain's `XBrain::StreamOut`, which writes the four-byte value kept at object offset 4 (`0x49342d–0x493439`). The vector holds nine plain `XBrain` objects (`0x5f0f24`). In a version `0x0acb0002` save the body starts at file offset `0x435`, so the fields that eating touches have fixed offsets:

| Field | File offset | Width | Written by |
| --- | --- | --- | --- |
| Time of the last meal (POD field `0x40`) | `0x470` | 4, signed | `BabySprite::BabyJustAteSomething` stores `time()` (`0x5a1a9f–0x5a1abd`). |
| Time of the last save (POD field `0x50`) | `0x480` | 4, signed | `BabySprite::SavePetzInfo` stores `time()` (`0x591181–0x59119f`). |
| Brain value *n*, 0 to 8 | `0xde8 + 4n` | 4, signed | `XBrain::SetVal` and the routines on this page. |

The game reaches the brain vector at PetzInfo offset `0x9b8`, 44 bytes per `XBrain` in memory. `XBrain::SetVal` keeps a value from 0 to 100 (`0x492f8a–0x492f9d`), `Increment` passes the sum to it (`0x493106–0x493112`) and `Decrement` the difference. `XBrain::StreamIn` reads the four bytes without that check. This page names three values by what the game does with them and value 8 by the routine that sets it:

| Value | File offset | Name here | Evidence |
| --- | --- | --- | --- |
| 0 | `0xde8` | energy | Locomotion lowers it (`0x58bc13–0x58bc2e`), and loading after a long absence sets it to 100. |
| 1 | `0xdec` | fullness | Each meal adds 4, locomotion and time lower it, and the eat goal's priority depends on it. |
| 2 | `0xdf0` | fatness | Each meal adds up to 3, and `HandleBiorhythms` turns it into the drawn body's fatness (`0x55a3b7`). |
| 3 to 7 | `0xdf4–0xe04` | unnamed | The high chair and bottle tests below read values 3 and 4, the medicine dropper raises value 4, and a long hungry absence can set value 5. |
| 8 | `0xe08` | age | `LoadBabyBiorhythms` sets it from `PetzInfo::GetJuvenileAge` (`0x58c3bb–0x58c3e8`), and `HandleBiorhythms` adds 6 every 1,209,600 updates (`0x55a2ae–0x55a2d9`). |

**Drift.** `HandleBiorhythms` calls every brain's `Update` (`0x55a288`). `LoadBabyBiorhythms` makes energy and fullness centring brains, type 2 with centre 0 and centring rate 30 (`0x58bfab–0x58c0f6`), and fatness type 1 (`0x58c108`). The constructor clears the deadline at offset `0x24` (`0x492f25`). Once the integer quotient `timeGetTime() / 17` exceeds that deadline, `XBrain::Update` moves the value one step toward its centre and reads the clock again to set a new deadline 60 times the rate later (`0x49339d–0x49340b`). With rate 30 that is 1,800 units of 17 ms. The first update past zero takes a point from each positive value, then each loses one point about every 30.6 seconds.

**Loading.** `LoadBabyBiorhythms` divides the seconds since the saved time by 60.0 (`0x58c40b–0x58c41c`). After more than 180 minutes away, or with the shell's byte `0x2b` set, it sets energy to 100 (`0x58c42c–0x58c4ca`). When the shell field at `0x594` is zero it does so on every load (`0x58c43e`). In the same pass the shell byte `0x2b` also sets fullness to 50, and value 4 becomes 0 (`0x58c4dd–0x58c57d`). A baby whose fullness is below 10 after such an absence sets a flag at a 25 percent chance (`0x58c6b1–0x58c6f3`). When value 5 is 0, a 1 percent chance or that flag sets it to 1 (`0x58c781–0x58c7f5`). When value 5 is already positive, the pass sets fullness to 50 (`0x58c81c–0x58c909`). Value 5's effect on the baby was not traced.

## Getting the baby into a high chair

The Kitchen creates up to two high chairs on entry, as described in [Kitchen furniture, food storage and high chairs](kitchen.md#high-chairs). When its first argument is true, `Sprite_HighChair_X1::InitToyExtraCode` sets the chair's toy type, adjective 2, to 30 (`0x62bcd9–0x62bcf6`). Releasing a held baby near a chair of toy type 30 or 3 selects state 12, `BabyStateDroppedIntoChairTub`, as listed under [pickup and landing](poses-and-saves.md#pickup-and-landing). Scanning the executable's functions finds no other request for state 12 with a constant than that release (`0x53aaca`), and the goal search never chooses the high chair goal. As far as this trace goes, the baby reaches a chair only when the player puts it there.

**The release.** Unless the shell byte `0x5ec` is set, `BabyStateHeld` asks `CharacterSprite::GetChairNearby` (VA `0x5d9911`, baby slot `+0x4e0`) for a chair and enters state 12 for one of toy type 30 or 3 (`0x53a968–0x53aacf`). `GetChairNearby` takes the baby's draw point, the middle of its draw rectangle (`GetSpriteLocation1`, `0x5d994e`, and `XSprite::GetDrawPoint`, VA `0x42c6e0`). It returns the first high chair, toy type 30 by `HighchairMatch` (`0x411b89`), that is not occupied (`Sprite_HighChair_X1::GetOccupied`, a sprite at offset `0x45ac`, `0x5d9a88`, `0x560433`) when the draw point lies from 100 pixels left to 100 right of the chair's seat point and from 200 above to 10 below it (`0x5d9a48–0x5d9ab9`). The seat point, `Sprite_HighChair_X1::GetSitAlignPoint`, lies 50 pixels above the chair's draw point (VA `0x62c3a0–0x62c3db`). Without such a chair, the routine takes a toy of type 3 in the same way, with the draw point from 200 to 50 pixels above that toy's seat point.

State 12 (VA `0x5c3c45`) moves the baby into the chair through the chair's Host slot `+0x18`, `Sprite_HighChair_X1::MoveAlpoInside` (`0x5c3dfa–0x5c3e09`). That routine seats a character and puts any other sprite on the nearest of three tray points, refusing a point that is taken (VA `0x62d004`). Its entry resets the queue with `ResetStack(2, 5)` and suppresses the next automatic transition (`0x5c3d6a–0x5c3d84`). The state then pushes action 435 (`0x5c3f26–0x5c3f33`), which starts from the held pose. It also stores the seat point, the position of ball 70 and a count of 18 updates (`0x5c3f4b–0x5c4008`). Over those updates `HandleMiscEnvironment` moves ball 70 from where it was to the seat, as it moves a falling baby to the floor (`0x557371–0x5575f5`, [pickup and landing](poses-and-saves.md#pickup-and-landing)). Each update aims the baby's turn at the chair's sit angle at rate 400 (`0x5c4075–0x5c40aa`). `Sprite_HighChair_X1::GetSitAlignAngle` gives 30 units, or −30 for a reversed chair (VA `0x560450`, stored at `0x5c3efd–0x5c3f12`). When the action finishes, the state adds goal 12, `BabyGoalHighchair`, at priority 100, or goal 1, `BabyGoalBathtub`, for a toy of type 3 (`0x5c46a6–0x5c46f9`), and calls `ResumeAfterHeld` (`0x5c48dd`). `Goal::Goal` receives ID 20013 for the high chair goal and 20009 for `BabyGoalEmotional`, goal 8, so goal numbers are IDs minus 20001. The eat goal, ID 20008, is goal 7 and the suckle goal, ID 20035, goal 34.

`BabyGoalHighchair::Filter` returns zero (`0x5461fb`), so the goal search never chooses it. Its `Execute` marks the goal to end when goal processing resumes and selects plan 15 (`0x54622c`, `0x54624a`). Plans are numbered by the alphabetical name table at VA `0x7925a8`: 9 `eatSprite`, 14 `handFed`, 15 `highchair`, 23 `pickUpSprite`, 37 `suckleSprite` and 41 `throwSpriteAtSprite`.

Plan 15, `BabyPlanHighchair::Execute` (VA `0x56d6ae`), runs these steps:

| Step | What it starts | Address |
| --- | --- | --- |
| 0 | state 25, `BabyStateHighchair` (`Highchair1`, `0x52c23b`) | `0x56d75b` |
| 4 | state 23, `BabyStateHandFed` (`HandFed1`, `0x52c15f`) | `0x56da8e` |
| 36 | state 46, `BabyStateSuckleSprite` (`SuckleSprite1`, `0x52d295`) | `0x56db91` |
| 40 | `PickUpSprite3` | `0x56dbf8` |
| 44 | state 34, `BabyStatePickFoodBlobInHighchair` (`PickFoodBlobInHighchair1`, `0x52c6aa`) | `0x56dc7e` |
| 48 | `ReachOutForCursorHeldSprite1` | `0x56dcf9` |

When step 0 completes, the plan looks at what the baby is offered and holds. An interactor in baby field `0x540c` leads to step 44 when it is a food bowl, toy type 8, that passes the bowl's slot `+0x3fc` test and has food left, and to step 40 otherwise (`0x56d7a6–0x56d84c`). A held sprite in field `0x5430` that passes its slot `+0x350` test and is closer than 100 to the mouth leads to step 36 when its medicine adjective, 16, is 0 or less, or when value 3 is nonzero and value 4 is at most 50 (`0x56d8a9–0x56d955`). A held sprite whose edible adjective, 12, is below 99 leads to step 48 (`0x56d992–0x56d9ad`). The distance is `GetToyDistFromChrzMouth`, described under [bottle feeding](#bottle-feeding). Step 3 goes back to step 0, and so do steps 38 and 39, which follow the suckle state (step table at `0x56e18c`, `0x56da51–0x56da6b`, `0x56db9c–0x56dbb6`). `Highchair1` and `SuckleSprite1` keep the rest of the current action with `ResetStack(0, 5)` before they enter states 25 and 46 (`0x52c229–0x52c240`, `0x52d283–0x52d29a`).

State 25 starts with action 433, or 449 while `GetWhatThisSpriteIsHolding` finds something, or 677 when the baby holds nothing and baby field `0x7624` is 2 (`0x5c5554–0x5c55a6`). Its entry also draws `rand2(30, 500)`, which a later test of the state reads (`0x5c5718–0x5c571f`). Each update counts (`0x5c5798`). While the baby holds nothing and the count has passed 3, the state ends with status 3 after `ResetStack(0, 5)` when the cursor holds a sprite that passes its slot `+0x350` test with its measuring ball within 20 of the baby's suckle ball (`0x5c57a7–0x5c582a`, `0x5c5a3d–0x5c5aa1`). It ends in the same way for a held sprite with an edible adjective of at least 99, and for any other held sprite but a spoon whose adjective 8 is below 100 when `ShouldWeFumbleGrasp` is false (`0x5c5939–0x5c5a1c`). `ShouldWeFumbleGrasp` is true, without a draw, for a baby at development stage 0 in skill 3 (VA `0x44a0c8–0x44a0ec`). After each pop, states 25 and 46 move the baby so that ball 70 lies on the seat point (`0x5c771a–0x5c77ef`, `0x58b70a–0x58b7e0`).

### The next action with empty hands

At the end of an action, state 25 checks the [tray places](kitchen.md#high-chairs) from left to right. Each occupied place has a 10 percent chance of becoming the look target, stopping at the first success. If none wins, the baby looks elsewhere at a 50 percent chance, raised to 90 percent when a tray object was the previous target. Of these looks, 70 percent are at the user. The others draw two coordinates for a random point (`0x5c6b75–0x5c70b7`, `0x4db9f2`). The page takes the draws in slot order even when the hand put the toys down in a different order. A toy back in the hand is skipped.

The baby then chooses a movement and decides whether to cry.

1. With empty hands it chooses 438 at a 30 percent chance, rising to 50 percent if it already wants out. If that draw fails it chooses 433 at a 90 percent chance or 436 otherwise (`0x5c7254–0x5c72e2`).
2. The baby wants out when its count exceeds the wait drawn on entry times 14, or when its last cry was less than 30 seconds ago. The flag lasts until the next entry into state 25 (`0x5c7315–0x5c7361`).
3. While the baby wants out, a 75 percent draw replaces the movement with metascript 631, records the frame and suspends automatic speech. A failed draw restores automatic speech (`0x5c7361–0x5c73e5`).
4. A cry gets an emotion of strength `rand2(1, 30)` and one of two kinds with equal chances. Other movements get an emotion of strength `rand2(1, 100)` at a 75 percent chance. The new script starts in that update (`0x5c740c–0x5c74c2`, `0x5c76f4–0x5c7706`).

The four scripts of 631 look at the user or a random point, then play 630, whose two scripts put vocal action 112 or 113 on the layer. Two scripts of 631 then play 433 from two to four times. The other two play 632, whose scripts play 438 or 436. These actions are separate from the [crying stage](autonomous-play.md#the-crying-stage) that an unfinished meal can start.

## Bottle feeding

The suckle goal answers only event 20, at priority 99 (`0x54daa6`, `0x54e238`). Its filter (VA `0x54d85f`) also wants the bottle outside a strong container, the baby to feel well about the bottle and the cursor as the interactor. It does not read fullness. Plan 37 jumps to its step 36 for a sprite whose medicine adjective, 16, is positive unless value 3 is nonzero and value 4 is at most 50 (`0x576365–0x5763ae`). Otherwise it plays action 666 and walks to the bottle (`0x576447`) before entering state 46. In the high chair, plan 15's step 36 enters state 46 directly.

State 46, `BabyStateSuckleSprite::Execute` (VA `0x58acc3`), starts action 62 (`0x58ae83–0x58ae9f`). For a toy of type 36, the Milk Bottle, its entry hides the toy's ball 3 (`XBallz::ShowOrHideBall`, `0x58adf2–0x58ae1c`), and it sets the toy's fields `0x4564` and `0x4568` to the baby and 3. On every update it ends the step with status 4 unless the hand is within 100 of the suckle ball, by `ToySprite3D::GetHandDistFromChrzMouth`, and the cursor holds the bottle (`0x58b2c1–0x58b33f`). The player therefore has to keep holding the bottle at the baby's mouth.

**The measuring balls.** `GetHandDistFromChrzMouth` (VA `0x67c611`) measures from the hand, `GetToyDistFromChrzMouth` (VA `0x67c53b`) from the toy's ball stored at offset `0x4528`, ball 3 for the Milk Bottle (`Sprite_Milk::Sprite_Milk`, `0x69ff85`). Each measures to the baby's ball for the toy's snap ball and truncates the length. `ToySprite3D::GetSnapToUBall` gives universal ball 19 to a toy whose slot `+0x350` test passes or whose type is 50, the spoon, or 35, and universal ball 3 otherwise (VA `0x67d1de–0x67d253`). The Milk Bottle module's slot `+0x350` returns true (module RVA `0x14a0`, in the vtable that `GetSprite` installs at RVA `0x13ff`). `BabySprite::MapFromUBall` maps universal ball 19 to ball 123 (table at `0x794694`), which the CU appearance adds on ball 113, its suckle ball here.

Each time the queue empties, which is when an action has completed:

- A bottle whose medicine adjective is 0 or less feeds the baby on the first, third, fifth and every other completed action, through `BabyJustAteSomething` (`0x58b390–0x58b3a8`, `0x58b4f2–0x58b521`).
- With fullness above 95, the baby counts as full by a 20 percent chance when its trait 0 is at least 30, or 5 percent otherwise (`0x58b535–0x58b560`). The draw is made at every such completed action, and the state ends with status 3 when it succeeds after the count of completed actions has passed 10 (`0x58b5d2–0x58b5f1`). Trait 0 is `GetTraitValue2(0)`, the personality's behavioural attitude 0 plus its drift (VA `0x5da839–0x5da894`). A personality without goal attitudes gives `DataValue(50, 0)`, so 50 (`0x5b59cf–0x5b59eb`, `0x5e1844`, `0x5e1ff1`).
- A sprite of toy type 35 with a positive medicine adjective that passes its slot `+0x448` test raises value 4 by 25, up to 100, and the state ends with status 3 at 100 (`0x58b390–0x58b4dc`).
- The eyes close at a 20 percent chance and open otherwise (`EyesClosed` and `EyesNormal`, `0x58b60c–0x58b651`).
- The next action alternates between 62 and 651. After 651, a 75 percent draw picks 62, and after 62 a 95 percent draw keeps 62 (`0x58b65a–0x58b6b0`). The state pushes it and pops again in the same update (`0x58b6e4–0x58b6f6`), so the next action follows the last frame without a pause.

When the state ends, a baby with fullness below 10, or below 30 at a 30 percent chance, wants the bottle again through `SetWhatICurrentlyWant` with 100 and starts crying for it through `SetCryingStage` (`0x58b0d6–0x58b186`). The bottle then plays its foley type 5 and shows ball 3 again (`0x58b1c3–0x58b23c`). [The bottle and the cry](#the-bottle-and-the-cry) gives the details.

### The bottle and the cry

State 46 starts and ends a cry, the crying stage of [autonomous play](autonomous-play.md#the-crying-stage):

- **The entry ends a cry.** The entry runs when the state's second argument is set (`0x58ad6a–0x58ad75`, the block `0x58ad7b–0x58afa3`). For a baby that cries about the bottle's concept it first calls `GotWhatIAmCryingAbout` (slot `+0x5ec`, `0x52fa4d`, called at `0x58af35`), which moves the cry to sub-stage 4. Without such a cry it calls `GotWhatICurrentlyWant` (slot `+0x610`, `0x52fc56`, at `0x58af8c`) for a want of the bottle. Every path then ends with `SetCryingStage(-1, -1)` (`0x58af92–0x58af9e`), so a crying baby stops when the bottle reaches its mouth.
- **The exit may start one.** The exit runs when the third argument is set (`0x58afa4–0x58afae`). It frees the baby to talk (`0x58afbe`) and reads fullness through `GetBabyBiorhythm2` (slot `+0x84c`, at `0x58b0cd`). Below 10 the baby always wants and cries. From 10 to 29 it does so when `(rand() >> 2) % 100` is below 30 (`0x58b0e6–0x58b106`), and from 30 it draws nothing.
- **The want.** `SetWhatICurrentlyWant` (slot `+0x608`, `0x52fbd0`) keeps the concept at `0x74cc`, the strength, 100 here, at `0x74d0` and the shell frame at `0x74d4`, and marks drama variable 4 (`SetJustOccured(4)`, `0x52fc04–0x52fc0f`).
- **The cry.** `SetCryingStage(0, concept)` follows at `0x58b17c–0x58b186`.

**The bottle's concept.** The concept is the bottle's slot `+0x240` (`0x58b137`, `0x58b175`). The Milk Bottle module's vtable, which `GetSprite` installs at `0x100013ff`, points that slot at a jump through its import of `AlpoSprite::GetWordConceptIndex` (`0x10001af2`). That routine returns field `0x3e08` (`0x40f570–0x40f583`). The module's `GetSprite` builds the bottle with `Sprite_Milk::Sprite_Milk` (its import, called at `0x100013f3`), which sets the field to 108 (`0x69ffd0`). Concept 108 is `milkBottle` in `WordConceptIndex2String` (`0x44d069`). The concepts of the foods follow it: 109 cracker to 116 veggie.

**Who reads the want.** Field `0x74cc` is read in these places, and none of them plays on the pages:

- the seek for a wanted sprite (`BabyPlanWantAndSeekSprite`, `0x579b1e`, and its goal's filter at `0x55092f`)
- plan 29, which jumps when the reached sprite has the wanted concept
- `HandleBiorhythms`, which forgets the want after 9 seconds at `percentChance(max(25, (100 - strength) / 2))`
- the reach state, whose grab test reads it only while field `0x540c` is 0

**On the pages.** The suckle state's entry ends a cry, and its exit starts one about concept 108 by the rules above, whether the bottle leaves the mouth or the hand lifts the baby out (`wantBottleAgain` in [`entry-playback.mjs`](../../web/babyz/entry-playback.mjs)). The baby voices that cry in the high chair, as the voice runs there ([the voice off the floor](autonomous-play.md#the-voice-off-the-floor)). A cry about a concept says the concept's word at a `percentChance(20)`, and the page's baby knows no word, so it says none and the cry goes on, as it does for the dirty diaper's concept 33. The page keeps no want, because nothing that reads it plays.

**The hand and the bottle.** The `AlpoSprite` constructor turns on the direct hold-point path of every sprite (`0x63f4c8`). For a held sprite, `RunUpdateGrabbed` moves the sprite's hold point to the hand (`0x6412c4–0x64130f`). The Milk Bottle's hold point is its ball 0 while its shift ball is −1, as the script sprite sets it (`Sprite_Milk::GetHoldPoint`, VA `0x6a0001–0x6a005e`, `0x4cf5ca`). Its grabbed Z turn is 64, and its resting Z turn asks for the same (`Sprite_Milk::GetGrabbedZ` and `GetRestingZ`, VA `0x649e70–0x649e8f`), so the bottle keeps its resting orientation in the hand. `ToySprite3D::AlignHeldToyToChrz` (VA `0x67c211`) turns a held toy toward a character's snap ball, and which routine calls it for the bottle was not traced.

## Spoon and hand feeding

**The eat goal.** `BabyGoalEat::Filter` (VA `0x5444bc`) takes food whose edible adjective is at least 99 (`0x5447d6–0x5447ec`), a baby that is awake and the cursor as the interactor. It gives priority 99 when fullness is below 10 and energy above 10, and 98 when fullness is below 95 and the cursor holds the food. It gives priority 75 when fullness is below 20, and no goal otherwise (`0x545011–0x545166`). The branch for trainable treats was not traced. `BabyGoalEat::Execute` picks plan 23, `pickUpSprite`, for food lying elsewhere, plan 9, `eatSprite`, for food the baby holds and plan 14, `handFed`, when the cursor holds the food. Some hand feedings continue with plan 41, `throwSpriteAtSprite` (`0x545482–0x5454b9`). Plan 14 walks to food 500 or more away with action 666 and then enters state 23 (`0x56d005–0x56d0ff`).

**The spoon.** Neither the Kitchen's first fill nor the refrigerator holds a spoon, and neither `Babyz.exe` nor the Kitchen module names the Spoon's module. Its catalogue record carries only the food closet's category bit, flags `0x8003`, so the hand takes it from the food closet, which makes a new one in the hand ([the food closet](kitchen.md#the-food-closet)). Its module's `InitToyExtraCode` names the model `Spoon` (module RVA `0x1120–0x1130`, the literal at RVA `0x7304`) and calls `ClearFood` (RVA `0x1149`), which leaves the spoon with an edible adjective of 0 and flavor 13 (`Sprite_Spoon::ClearFood`, VA `0x63e1cc`). The model, LNZ `SPOON` of `BabyzRez.dll`, has 19 balls, from the handle to ball 18 in the middle of the bowl, and four added balls in added-ball group 1, the food. The hand holds ball 2 (`Sprite_Spoon::GetHoldPoint`, VA `0x63d727`, while the shift ball is −1). `GetToyDistFromChrzMouth` measures from ball 4, which the constructor stores at offset `0x4528` (VA `0x63c5f8`), to the baby's ball 123, as for any toy of type 50 (see [the measuring balls](#bottle-feeding)). The spoon draws each of its resting turns at random (the shared `GetRestingX`, `GetRestingY` and `GetRestingZ` at VA `0x58b810` and `0x58b890`).

**Where a bitten spoon rests.** A bite stores the baby at the Spoon's field `0x4564` and 3 at `0x4568` (`0x5a00ae`, `0x5a00c3`). The Spoon calls `ToySprite3D::RunUpdateTugging` at `0x63c82d`. With the baby attached and byte `0x4534` set in the Spoon's constructor (`0x63c715`), the call at `0x67b1d0` takes `AlignToPoints`. The alternate `AlignHeldToyToChrz` call at `0x67b1ea` needs that byte clear. The first target is the baby's snap ball, the second the hand. `AlignToPoints` reads the Spoon's first ball, 4 at `0x4528`, gets its projected point at `0x67cdb9` and moves the Spoon's rectangle by the difference between the first target and that point (`0x67cfcb–0x67d0f9`). Dropping the toy clears the attachment (`ToySprite3D::RunClicksDropped`, VA `0x67af23`).

**Which way the held Spoon turns.** With the hand alone holding it, `RunUpdateTugging` asks `Sprite_Spoon::FindClosetSpriteToAimAt` for a target (`0x67b21b`, `0x63dbfb`). The distance from ball 4 to the baby's mouth truncates. Distances between the Spoon's draw point and each food container's round to the nearest integer. The first of equally near containers wins, and a container wins a tie with the baby (`0x63df00–0x63df1c`, `0x63e028–0x63e03b`). The baby supplies the snap ball, a container its draw point. During a bite the mouth stays the target.

`AlignToPoints` leaves the aim alone for coincident points. Otherwise it takes the hand less the target and rounds `atan2(dx, dy)` in 256ths of a turn (`0x67c91d–0x67ca28`). The Spoon's `CustomAlignToPointsOrientation` adds 64, folds the result into −128 to 128 and negates it for the turn in X and Z. It aims the Y and Z rotation at a fifth of that, truncated, and the X and Y rotation at zero (`0x63d7f3–0x63d868`). The angle fudgers start at rate 1000 (`0x4d0f74–0x4d1043`). The toy updates before setting its next aim (`0x63c79e`, `0x63c82d`), so the turn toward a new target starts on the next update.

**The dip.** While the hand holds the spoon, `Sprite_Spoon::RunUpdate` (VA `0x63c774`) dips once the shell counter is at least 28 updates past the spoon's dip time at offset `0x4574` (`0x63c857–0x63c873`). It takes the position of ball 18 (`0x63c93a`) and walks the room's bowls. A bowl whose slot `+0x3fc`, `IsThisAFoodContainer`, answers true and whose food rectangle, slot `+0x3f8`, holds that point with its left and top edges (`0x63c9d2`, `0x63c9f4`) takes part:

- An empty spoon (`GetFood`, slot `+0x448`, `0x63ca89`) takes a portion while the container has one left, its capacity at `0x455c` less its taken count at `0x4558` (`0x63caa2–0x63cab0`). `Sprite_Spoon::SetFood` (VA `0x63e221`) gives the spoon the container's flavor, an edible adjective of 99, its textures and its palette color at `0x3da4`, morphs the four food balls to 100 and colors them. The container's `on_grab_food` then counts the portion (`0x63cad6–0x63cb2f`).
- A full spoon loses its food through `ClearFood` (`0x63cb53`).

Either way the container plays its foley type 5 and the spoon keeps the shell counter as its dip time (`0x63cb69–0x63cb92`). A portion ends the walk, and a spoon emptied this way goes on to the next bowl. `Sprite_Food_Container::RunUpdate` copies the container's draw rectangle into its food rectangle each update (`SetFoodRect`, VA `0x69dc47`). The same routine, read in the decompiled reading aid, also lets an empty spoon away from every container pick up a Food Blob, toy type 28, under ball 18, and makes a full spoon that the hand moves more than 150 pixels in an update fling its food as a new Food Blob.

**Portions.** Each food module's `GetSprite` stores a capacity of 10 portions at `0x455c` right after the constructor (module RVA `0x1530`, called at `0x1653`) in the Banana, Carrot and Peas Food Jars and the Veggies, Oatmeal and Meat With Gravy bowls. `Sprite_Food_Container::on_grab_food` takes one portion while the taken count is below the capacity (`0x69dcae–0x69dcbf`), and its `on_new_food_level` pushes the `Eating` group of the level below and then the `Resting` group of the new level (VA `0x69de46`). The taken count picks the frames a jar or bowl shows: level 0 with nothing taken, 1 up to five portions, 2 up to eight and 3 beyond, and, from one to nine portions taken, the `Eating` group of the level below (`get_food_level_comment_string`, VA `0x69dd4f–0x69de20`). Each food module's `PlayFoleySound` answers type 5 with slot `10 + (rand >> 2) % 3` of a jar's list or `12 + (rand >> 2) % 3` of the bowl's (module RVA `0x1484–0x14b0`). The palette colors at `0x3da4` are 160 for the Banana Food Jar, 209 for the Carrot Food Jar and 138 for the Veggies Food Bowl (module RVA `0x1267` in the jars, `0x125b` in the bowl).

**Offering the spoon.** `BabySprite::HandleMiscEnvironment` (VA `0x5564a8`) keeps the sprite the hand holds near the baby as the offered sprite, baby field `0x5430`. On every 7th shell update (`0x556516–0x55652c`) it grows the baby's `GetSpriteDrawRect1` by 50 on each side (`0x55656f–0x5565c5`) and tests the middle of the held sprite's draw rectangle, `GetSpriteLocation1` (`0x556603`), with the left and top edges: inside, an empty field takes the held sprite, and outside, the field is cleared (`0x556615–0x556642`). An empty hand clears it in every update (`0x5570cc`). The same routine tests an offered sprite for the baby's reach and play, as [Offering a toy to the baby](toys.md#offering-a-toy-to-the-baby) traces.

**From the seat to state 23.** In the high chair, an offered sprite with an edible adjective of at least 99, a spoon with food or a treat, ends state 25 with status 3 after its third update (`0x5c591d–0x5c5942`, `0x5c5a70–0x5c5aa1`). With no interactor in field `0x540c`, plan 15's step 2 takes the offered sprite, passes the bottle's tests and goes on to step 4 for that edible adjective (`0x56d992–0x56d9ad`). Step 4 calls `HandFed1` with the plan token's sprite (`0x56da73–0x56da8e`), which makes it the feeder in field `0x540c`, keeps the rest of the current action with `ResetStack(0, 5)` and enters state 23 (VA `0x52c093`). After state 23, plan 15 goes back to step 0 whatever its status (`0x56daa5`, `0x56dac7`, `0x56dae9`).

**State 23.** `BabyStateHandFed::Execute` (VA `0x59e5d3`) ends at once with status 4 unless the feeder in field `0x540c` has an edible adjective of at least 99 (`0x59e69e–0x59e6b9`). Below fullness 30 it calls `GotWhatIAmCryingAbout` and `GotWhatICurrentlyWant` (`0x59e795`). A feeder of toy type 50 is kept as the spoon at field `0x537c` (`0x59e7e7`). Without a spoon the state measures the food from the feeder's draw point (slot `+0x40`) to ball 123 and truncates the length, and takes 0 and no food once the cursor is the feeder. The state plays action 2, or 433 in a chair (`0x59e914–0x59e919`), and clears its open mouth at `0x760c`, its food in the mouth at `0x760d` and its update count at `0x761c`. Without chews left it counts its updates, and after more than 280, or 140 in a chair, it ends with status 4 (`0x59f223–0x59f24e`). Otherwise each update calls five routines through the baby's table (`0x59f292–0x59f2ee`):

1. `PossiblyOpenMouthForFood` (VA `0x59f906`) opens the mouth for food closer than 100 when the baby is not chewing and the script state is 42, 24 or 3, except during actions 347 and 463 (`0x59f922–0x59faa3`). For a hated food, or a baby above fullness 95, it does so only on every 14th shell update at a 10 percent chance. The open mouth is a face layer: the routine sets animation layers 18, then 3 or 1, then 19 or 23 through `SetAnimLayer`.
2. [`DoEatingTalkingAndSound`](#the-voice-during-hand-feeding) (VA `0x59fab0`) requests a sound or word on the first update with a shut, empty mouth and every `rand2(2, 5) × 14` such updates after that.
3. `PossiblyChompDownOnFood` (VA `0x59ff67`) bites food closer than 10 to the open mouth (`0x5a001a`). It clears the queue with `ResetStack(2, 5)` and pushes actions 279 and 346, or 443 and 464 in a chair (`0x5a003d–0x5a0062`). With a spoon it sets the spoon's fields `0x4564` and `0x4568` to the baby and 3, hides the spoon's balls 5 to 18 and empties it with `ClearFood` (`0x5a0130`). It sets a chew count of `rand2(3, 7) + 1` (`0x5a017f–0x5a0191`). From a spoon it plays layered action 343 (`0x5a01e2`) and makes a new `\Resource\Toyz\Food Blob.toy` with the spoon's textures and color as the chewed sprite. It reads the spoon's flavor for that blob only after `ClearFood` (`0x5a02b7`), so every spoonful's blob has flavor 13 ([a spoonful loses the flavor of its food](bugs/original/a-spoonful-loses-the-flavor-of-its-food.md)). From the hand it plays layered action 344. A food of toy type 28 is chewed itself, otherwise a new Food Blob with the food's textures, color and flavor, adjective 7, takes the food's place and the food is marked for deletion (`0x5a0311–0x5a04c1`). The hand then lets go (`0x5a04d6–0x5a051c`), the cursor becomes the feeder (`0x5a067c`) and the plan token's sprite, and the routine calls slot `+0x28` of the baby's brain at field `0x45fc`, which `HandleEvents` also calls when its events change. The eyes close at an 80 percent chance (`0x5a0adf`), the mouth counts as shut and holding food, the update count starts again, and a countdown of 15 updates starts for the food in the mouth (`0x5a0b3f`).
4. `DoSpoonFoodInMouth` (VA `0x5a0b59`) restores the spoon when that countdown runs out, or at once when the hand is more than 200 from the mouth or no longer holds the spoon. Without a spoon only the countdown clears the food in the mouth. `BabySprite::RestoreSpoon` (VA `0x5a1722`) clears the spoon's ties to the baby and shows its balls 5 to 18 again. An open mouth 201 or more from the food shuts with animation layer 11.
5. `PossiblyVomitOrThrowFood` (VA `0x5a0cea`) was not traced.

After the routines the state pops the queue. At a completed action, read in the decompiled reading aid, it ends with status 3 in a chair when the mouth is open and nothing is offered at field `0x5430`, or when the offered sprite has an edible adjective of 0 and `ShouldWeFumbleGrasp` is false. It looks at the feeder at a 75 percent chance (`LookAtSprite1`) and ends by the full rule below. It then pushes action 2, or 433 in a chair. In a chair each update holds ball 70 on the seat, as states 25 and 46 do. Leaving the state restores the spoon.

**Refusing food.** A baby above fullness 95 that stays in state 23 gets a 50 percent chance to refuse the food. A hated food skips this first draw. The next test requires a shut mouth and a second 50 percent draw. Only then does the state rule out the cursor and test the feeder's draw point with `IsSpriteInFrontOfMyFace` (`0x58db95`). The point must be within 200 pixels of head ball 63 and less than 40 turn units from the baby's facing. If all tests pass the state stores and pushes action 463 in the chair, or 347 elsewhere (`0x59f688–0x59f77f`). The mouth stays shut throughout the action, even if the opening draw succeeds (`0x59f983–0x59f9c0`).

With no frames left on the baby's layer, a refusal requests one of [sound kinds](#the-voice-during-hand-feeding) 6, 21, 1 and 8 and resets the wait for the next eating sound to `rand2(2, 5) × 14` (`0x59f785–0x59f7cc`).

**Chewing and swallowing.** `BabySprite::HandleVocalization` (VA `0x434098`) chews whatever the state: while the chew count is positive, an update without layered frames left (`GetLayeredFramesRemaining`, slot `+0xa8`) chews at a 90 percent chance (`0x4340a4–0x4340e0`). The count drops by one. While chews remain the baby plays layered action 341, and at zero layered action 342 and animation layer 11, then calls `BabyJustAteSomething` with the chewed sprite and clears it (`0x4340e6–0x43416f`). Every swallowed bite or spoonful is therefore one meal.

**The end.** At a completed action with fullness above 95, the state ends with status 3 at a 25 percent chance when trait 0 is at least 30, or 5 percent otherwise (`0x59f216`, `0x59f632–0x59f63c`). Plan 14 then goes on from baby field `0x7624`: value 1 leads to step 8, value 2 to step 36, which calls `GrabFoodFromMouth`, and any other value to step 12, which calls `HandleRewarded` (`0x56d10d–0x56d166`).

## What a meal changes

`BabySprite::BabyJustAteSomething` (VA `0x5a19e4`, baby table slot `+0x65c`) changes three saved fields:

| Field | Change | Address |
| --- | --- | --- |
| Fullness | +4 | `0x5a19f8–0x5a1a2d` |
| Fatness | +3, or for a food of flavor 5 +1 at a 50 percent chance and otherwise nothing | `0x5a1a30–0x5a1a9a` |
| Time of the last meal | `time()` | `0x5a1a9f–0x5a1abd` |

`SetVal` stops both values at 100. The decompiled reading aid shows no routine that reads the time of the last meal. In the reference installation's saved room records the Milk Bottle has toy type 36, flavor 5, edible 1 and medicine −1, so a bottle meal adds 1 to fatness half the time. The Banana and Carrot Food Jars have toy type 8 and flavor 0, and the Veggies Food Bowl type 8 and flavor 2. Their edible adjectives, 80, 85 and 75, are below the 99 that the eat goal and the hand-fed state require, while a spoon carrying their food has 99. A spoonful's Food Blob has flavor 13 whatever its food, as described under [state 23](#spoon-and-hand-feeding), so each spoonful adds 3.

The food's own state stays outside the `.baby` save. Jar portions are kept in the container sprite, and the Food Blob is a room sprite moved to Limbo while it is chewed (`SetChewingSprite`, VA `0x5a1876`). The taken count is not saved: the container's constructor sets it to 0 (VA `0x69d868`), no routine of `Sprite_Food_Container` or of the food modules writes it to an adjective, and `AlpoInfo::CopyAlpoInfo` saves only the path, name, session ID, draw rectangle and adjectives, so a loaded jar or bowl is full ([foods over a reload](kitchen.md#the-prepared-kitchen)).

## Hunger and fatness over time

Every 140 updates `HandleBiorhythms` makes a baby with fullness below 10, or below 30 at a 5 percent chance, pick something to want (`PickSomethingToWant(1)`, `0x55a5a8–0x55a621`). What it then wants was not traced. Locomotion calls `PetGetsTiredAndHungry(1, 1)` (`0x5634dc–0x5634e8`). Unless a first 50 percent draw succeeds, that routine lowers energy by 1 at a 10 percent chance and fullness by 1 at a 10 percent chance. After lowering fullness it lowers fatness by 1 at a 50 percent chance while fatness is above PetzInfo field `0x95484` (`0x58bbcc–0x58bd19`). When fatness changes, `HandleBiorhythms` passes `50 + (v − 75) / 25 × 50` above 75, `50 − (20 − v) / 20 × 50` below 20 and 50 otherwise to `XBallz::SetFatness`, truncating each result (`0x55a40b–0x55a4b5`).

## Temperature

`AlpoSprite::RunAlways` calls `ToySprite::alter_temperature` (`0x64107d`). It adds the toy's temperature delta at offset `0x4520` to its temperature at `0x451c`, a negative delta only at a 20 percent chance, and keeps the result from 0 to 100 (`0x67988d–0x679930`). Crossing 50 starts or stops the steam sprite (`on_temperature_changed`, `0x679844–0x679876`). The Kitchen microwave sets the delta to 1, as described in [Kitchen furniture, food storage and high chairs](kitchen.md#microwave). None of the routines on this page reads the temperature, so a warm or cold bottle feeds the baby in the same way as far as they are concerned.

## Sounds

The meal's sounds come from the baby's actions and vocalizations and from the bottle. The BABY script's actions of the high chair and the bottle carry these sound commands:

| Action | States | Frames | Sounds |
| --- | --- | --- | --- |
| 435, into the chair | 6 to 42 | 2365–2390 | the cue-24 diaper sound before 2367 and 2384, the held scuffle before 2376 |
| 433, seated | 42 | 2940–2955 | none |
| 436 | 42 | 2703–2718, 2582–2607 or 2608–2638 | cue 24 before 2705 and 2716 |
| 437 | 42 to 43 | 2760–2765 | none |
| 438 | 43 | 2902–2915 or 2916–2931 | cue 24 before 2902 or 2916, cue 6 before 2910 or 2923 |
| 439 | 43 to 42 | 2932–2939 | none |
| 466, the transition from 42 to 16 | 42 to 16 | 2893–2901 | the cue-24 diaper sound before 2893 |
| 62, suckling | 16 | 6191–6203 | `soundPlay5` of the child sound-list slots 2395 to 2399 before 6194 |
| 651, suckling | 16 | 6253–6268 | none |
| 467, the transition from 16 to 42 | 16 to 42 | 6235–6243 | the cue-24 diaper sound before 6235 |
| 442, out of the chair | 42 to 6 | 2390 down to 2365 | the held scuffle before 2390 |

On a tray tap, the chair calls each occupied object's `SetUsed` at an independent 75 percent chance before it makes its own sound (`0x62c2b3–0x62c394`). A bottle gets its drop sound (`AlpoSprite::SetUsed`, `0x6431c5`). A food container gets its drop sound and, when its previous animation has finished, the current level's `Dropped` and `Resting` groups (`Sprite_Food_Container::SetUsed`, `0x69dfe9–0x69e12b`). The Cracker Box, Cookie Jar, their treats and the Sponge play a drop sound and their available drop and rest frames as when the [baby uses a toy](toys.md#what-a-used-toy-does). The Rag plays only its drop sound. The page sends `babyz-chair-tap` to the selected objects and plays those reactions. A tap takes no food.

When state 25 reads cue 6 it calls the chair's `SetUsed` (`0x5c62a3–0x5c62c0`). The chair resets its tray counter and requests foley type 5 (`0x62c297`, `0x62c38a–0x62c394`), even with an empty tray. Its `PlayFoleySound` chooses slot `7 + (rand() >> 2) % 6` of `SOUNDS_HIGHCHAIR_X1`, the recordings `highchairtray01.wav` through `highchairtray06.wav` (`0x62c1d6`, `0x62c244–0x62c26d`). The page sends `babyz-chair-tray` on this cue and plays one recording with the [moving tray](kitchen.md#high-chairs). If the bottle or spoon has already taken over, the rest of 438 plays without the tray sound.

The transition table keeps 466 and 467 for those pairs of states. In the CU sound list, slots 2395 to 2399 name `shared\suckle1.wav` to `suckle5.wav`, which `Babyz2Snd.dll` holds, and `HandleSoundVerb` makes a fresh draw among a command's slots, as for the scuffle ([pickup and landing](poses-and-saves.md#pickup-and-landing)). The diaper cue and the scuffle sound as when the baby is picked up and lands.

The Milk Bottle module's `PlayFoleySound` (slot `+0x384`, module RVA `0x1270–0x1317`, jump table `0x1330`) plays a slot of its list `SOUNDS_MILK_X1`. A pickup, type 0, plays slot `rand % 3`, `ty_milkbottle02` to `04`. A drop or a contact, types 1 and 4, first plays the surface contact sound and then slot `3 + rand % 3`, `ty_milkbottle01`, `05` or `06`. Type 5, which the suckle state requests when it ends, plays slot 6, `popout`. Other types go to the shared foley. The shared grab and drop handlers request types 0 and 1, as for the Nursery's toys ([Nursery resources, furnishings and toys](nursery.md)).

The spoon's actions in the BABY script of the reference installation:

| Action | States | Frames | Sounds |
| --- | --- | --- | --- |
| 443, the bite in a chair | 42 | 2563–2581 | none |
| 464, after the bite in a chair | 0, a metascript | 433 one to three times, or one or two loops of looking at the player with an ear cocked and 433 once or twice, or 433 once then those loops with a random look | none |
| 463, refusing food in a chair | 0, a metascript | the first two variants play 444, the third plays 433 two or three times. Variants two and three also play 12 and 348 for the face | the state requests the sound |
| 444, refusal gesture | 42 | 2639–2662 twice, 2663–2678 twice, 2679–2702 once. Cue 24 starts the first four scripts | none |
| 279, the bite out of a chair | 3 | 5111–5129 | none |
| 346, after the bite out of a chair | 0, a metascript | its variants play actions 46 and 2 with looks | none |

The bite plays on layer 4 (`0x5a01de`, `0x5a030d`), independently of the voice, the chews and the swallow on layer 0. `BabySprite::PushLayeredScript` passes script −1 (`0x58bba9`) and `PushLayeredAction` chooses a variant with `ScriptRand` (`0x4d89e4–0x4d8a4c`). The table gives the first script of each eating action.

| Layered action | Frames | Sounds |
| --- | --- | --- |
| 343, the bite from a spoon | none | `soundPlay4` of slots 2430 to 2433, `shared\spoonmouth01.wav` to `spoonmouth04.wav`, then of slots 2420 to 2423, `shared\chomp01.wav` to `chomp04.wav` |
| 341, a chew | 4636–4647 | `soundPlay5` of slots 2400 to 2404, `shared\chewsoft01.wav` to `chewsoft05.wav`, before 4638 |
| 342, the swallow | 4672–4684 | `soundPlay1` of slot 2440, `shared\swallow01.wav`, before 4674 |
| 344, the bite from the hand | none | `soundPlay4` of slots 2420 to 2423 |

Action 343's second variant plays slots 2434 to 2436 before the chomp. Action 341 has nine variants, which play frames 4636–4647 or 4648–4658, or eight frames from 4636 to 4647, each with one of the three groups of five slots from 2400 to 2414. The eight-frame scripts play the sound after one frame, the others after two. Action 342's second variant plays frames 4685–4697. `Babyz2Snd.dll` holds these recordings. A container's dip sound is its foley type 5, described under [portions](#spoon-and-hand-feeding).

### The voice during hand feeding

State 23 clears the countdown at `0x7614` on entry (`0x59e9eb`). Between the mouth and bite tests it calls `DoEatingTalkingAndSound` through slot `+0x644`. While the mouth is open or holds food the countdown pauses. Otherwise it drops by one and a value at or below zero starts a request (`0x59fad9–0x59fb19`). The next wait is `rand2(2, 5) × 14` (`0x59ff3f–0x59ff51`).

For a feeder whose word the baby is unsure of (slot `+0x3d4`, `0x59fc81`), the request is a sound. The feeder is the spoon or the treat. The baby picks kind 4 or 8, or for a disliked concept (byte `0x760e`, set at `0x59e9d8`) it picks from 6, 21, 1 and 8. After a treat the cursor is the feeder and the choices become 4, 10 and 10 (`0x59feb0–0x59ff39`).

`RequestBabyVocalization` (VA `0x434d05`, table at `0x434ee4`) leaves a waiting request alone. Otherwise it chooses an action for the sound kind and marks the request with drama variable 1. Repeated actions in a row give each occurrence one chance. The recordings come from the action's scripts and the child's sound list in `BabyzRez.dll`.

| Kind | Action choices | Recording groups |
| --- | --- | --- |
| 4 | 22, 22, 22, 22, 25 (`0x43584c`) | curious, idle |
| 8 | 109 | grunt |
| 10 | 25, 25, 25, 24, 22 (`0x43582f`) | idle, giggle, curious |
| 6 | 108 | disgust |
| 21 | 112 | whimper, also whine in SH |
| 1 | 118 | annoyed |

`RunUpdate` calls [`HandleVocalization`](autonomous-play.md#the-voice-off-the-floor) at `0x5880d4`, before the state update at `0x5881df`. The new request can first play on the next update. The [installation comparison](../../tests/babyz/test_installed_feeding.py) checks the call order, timer, choices and recording groups for CU, CR and SH.

### The Spoon's pickup and drop

The Spoon's module sets flavor 13 on creation (module RVA `0x117b`). `SetFood` replaces it with the food's flavor, 0 or 2 for the Kitchen's jars and bowls. `ClearFood` restores 13 (`0x63e20b–0x63e239`). The module's `PlayFoleySound` passes a pickup or drop to `AlpoSprite::PlayFoleySound`, asking for surface contact before a drop (module RVA `0x1270–0x12c6`). The Kitchen's [ground](toys.md#the-ground-under-a-toy) is quiet.

The shared routine takes adjective 7 when called with flavor −1 (`0x6437e9–0x643805`). Its table at `0x643f2a` sends 13 to `0x643bcd` and its range check sends 0 and 2 to `0x643d01`. These are the recordings it chooses from `SOUNDS_GLOBAL` in `BabyzRez.dll`, played from `BabyzSnd.dll`.

| Spoon | Pickup | Slow drop or tray tap |
| --- | --- | --- |
| Empty | Slots 39–41, `fo_pickmetal01.wav` to `03` | Slots 23–25, `fo_dropmetal04.wav` to `06` |
| Loaded | Slots 26–27, `dropplain.wav` or `dropplain2.wav` | Slots 26–27 |

The [page's Spoon](../../web/babyz/spoon.mjs) sends `babyz-spoon-sound` with the group for its current contents. A cancelled hold and a release at 30 pixels per update or more have no slow-drop sound. The page does not simulate the later floor contact.

## Reading and changing the care fields

Set `BABYZ_GAME_DIR` only for the installation comparison. The [care-field tool](../../tools/babyz/care_fields.py) works on any `.baby` file:

- `python -m tools.babyz.care_fields saved.baby` prints energy, fullness, fatness, age, all nine values and both times as JSON.
- `python -m tools.babyz.care_fields saved.baby fed.baby --fullness 60 --fatness 53 --last-meal-time 1000000000` writes a new copy and refuses an existing destination. `--energy` sets the energy in the same way, for example to prepare a tired baby for [the crib](sleep.md).

Both check the header version and checksum, the body checksum and the portrait framing, as the [renaming exporter](poses-and-saves.md#open-the-nursery-with-a-saved-babys-identity) does. The copy accepts energy, fullness and fatness from 0 to 100 and a meal time from 0 to 2,147,483,647. It rewrites the body checksum at `0x31e` and the header checksum at `0x31c` and keeps every other byte. The installation comparison runs it on the reference installation's adopted save without changes and gets the file back byte for byte. No edited copy has been reopened in the original game. Even then, `LoadBabyBiorhythms` can replace energy and fullness on load, as described above. The prepared pages keep what a meal changes with a browser copy of this reader and writer ([Babyz browser storage](storage.md#saving-what-a-meal-changes)).

The [authored test](../../tests/babyz/test_care_fields.py) builds a save with an independent count of the body layout, a second `pfmagic2` marker inside the body and one or two portraits. It checks the values read, the bytes a copy changes, the refused values and saves, and the command line. Run it with `python -m unittest tests.babyz.test_care_fields`. With `BABYZ_GAME_DIR` set, the [installation comparison](../../tests/babyz/test_installed_feeding.py) decodes `PetzInfoPOD::StreamOut` into the tool's field table and checks the instructions cited on this page. It also reads the adopted saves and the Kitchen and Limbo records without writing them. Run it with `python -m unittest tests.babyz.test_installed_feeding`. Routines cited only by their start address were read in the decompiled reading aid, and the comparison does not decode them. Neither check opens a browser.

## The feeding loop in the browser

The [prepared Kitchen](kitchen.md#the-prepared-kitchen) plays the bottle feeding of the high chair, and the spoon feeding described under [the spoon in the browser](#the-spoon-in-the-browser). The [Kitchen's feeding parts](../../tools/babyz/kitchen_feeding.py) give the page the chair's seat, the Milk Bottle and the care fields to start from. The [preparer](../../tools/babyz/entry_animation.py) adds the frames of the high chair's actions to the baby's held frames, each group named for its part: `chair-drop-` for action 435, `chair-sit-` for 433, `suckle-start-` and `suckle-end-` for the transitions the table keeps between states 42 and 16, `suckle-a-` and `suckle-b-` for 62 and 651, and `chair-lift-` for 442. A group's first frame carries its action's start and end states. Every frame carries the position of ball 123 and the pickup that `GetNearestActionForCorePose` gives its end state, and a frame after a `soundPlay` command carries that command's slots. The preparer adds the groups only when all seven play to their end.

In the page, [entry playback](../../web/babyz/entry-playback.mjs) follows the rules above:

- A release whose draw point lies in the seat's region starts action 435 at once and moves ball 70 to the seat over the next 18 updates. State 25 starts in the update that finds the queue empty, and the page dispatches `babyz-resume-after-held` with `detail.goal` set to `highchair` in that update.
- In a [live pose](live-drawing.md#on-the-pages), each frame of 435 aims the baby at the first chair's angle of 30 units in a full turn of 256. Starting at rest, the turn advances by up to four units per update at rate 400. The baby keeps that turn while seated. The page projects both the seat contact at ball 70 and the mouth at ball 123 at the new angle. It measures the distance to a bottle or spoon from that mouth position. Picking the baby up returns it to turn 0.
- State 25 pushes action 433 and draws its `rand2(30, 500)`. Each update it counts and, from the fourth, hands the baby to the suckle state while the cursor holds the bottle with ball 3 within 20 of ball 123.
- With the later chair groups, the baby [chooses its next movement](#the-next-action-with-empty-hands) after 433 and each completed action. The page plays all three scripts of 436 and both of 438. It plays 437 to enter script state 43 and 439 to leave it, including when feeding interrupts 438. Metascript 631 plays where the page has its scripts, with the two vocal actions where available. A page with only the seven basic groups keeps the last frame of 433.
- State 46 pushes action 62 behind the transition from state 42, hides the bottle's ball 3 with a `babyz-suckle-start` event, and ends when the hand is more than 100 from ball 123 or the bottle is put down. At each completed action it dispatches a `babyz-meal` event on the first and every other one, draws the full chance, the eyes and the next action, and ends by the full rule after more than ten. Leaving it, the page dispatches `babyz-suckle-end`, which shows ball 3 and plays `popout`, and goes back to state 25 behind the transition from state 16. Where the pose view holds the baby's voice, the entry ends a cry and a hungry baby's exit starts one ([the bottle and the cry](#the-bottle-and-the-cry)).
- States 25 and 46 hold ball 70 on the seat after each frame. When a state changes, the queue keeps the rest of the action on screen. An action is pushed behind a transition from the end state of the action that last emptied the queue.
- Pressing the seated baby picks it up with action 442, or with action 17 from a suckle frame, and the ordinary landing and goal draw follow its release.

[The bottle](../../web/babyz/milk-bottle.mjs) is taken by a press inside its draw rectangle with a free hand, and the hand then holds its ball 0 at the pointer. It dispatches `babyz-milk-bottle-pickup` and `babyz-milk-bottle-drop` for its foley. [The meals](../../web/babyz/meals.mjs) keep the fullness, fatness and time of the last meal on the page's care output, `#baby-care`, which shows the fullness. Each `babyz-meal` applies `BabyJustAteSomething` with the bottle's flavor, the page's random word and `Date.now()` in seconds. It then dispatches a `babyz-care-fields` event whose detail holds the new `fullness`, `fatness` and `lastMealTime`, for the page's storage to keep in the baby's save ([Babyz browser storage](storage.md#saving-what-a-meal-changes)). Without a save the meals start from fullness 50, fatness 50 and meal time 0: the value `XBrain::XBrain` gives a brain value (`0x492f1b`) and the meal time `InitNewBabySprite` stores. The page plays the diaper cue, the scuffle, `suckle1.wav` to `suckle5.wav` and the bottle's own recordings as described under [Sounds](#sounds).

[Entry playback](../../web/babyz/entry-playback.mjs) checks the deadline during the baby's regular updates before the goals run, and on timed frames in the hand. The house shares one deadline across rooms. It uses one `performance.now()` reading per update for both values. A delayed update takes only one step and schedules the next from that reading, even when both values already stand at zero. A meal or sleep changes the values without resetting the deadline. The page sends one `babyz-care-fields` event for the values that fell. A reload reads the saved values and starts a new deadline at zero.

The [Kitchen tests](../../tests/babyz/kitchen-feeding.test.mjs) cover the first step, exact deadline, long delays, zero values and a change of room. The [crib tests](../../tests/babyz/nursery-crib.test.mjs) cover the timing in the hand. The [authored Kitchen browser check](README.md#authored-browser-checks) also checks a reload and the downloaded save after a bottle meal.

The page has these limits.

- The page has one baby and the Kitchen's one chair, so the occupied test always passes. It takes the shell byte `0x5ec` as clear and the baby as out of any shelf.
- A prepared baby, including one with a saved appearance, stays at turn 0. State 12's move by the hand on its first update is not modelled. The bottle keeps its resting orientation at the hand, and the turn toward the mouth and the bottle's fields `0x4564` and `0x4568` are not modelled.
- The page makes the draws for the chair's looks and emotions without aiming the head or storing an emotion. It tracks the last chair cry while the baby stays in the chair, including across feeding. The state's separate vocal requests are left out.
- The page takes a fresh baby's development stage 0, so the baby fumbles an offered toy. The hand can set the Kitchen's feeding objects, Sponge and Rag on the [tray](kitchen.md#high-chairs). The baby's own reach for a tray toy requires at least stage 4 in skill 3 (`0x5c5aa9–0x5c5abc`). The page takes trait 0 as 50, so the full chance above fullness 95 is 20 percent. Medicine bottles and plan steps 40, 44, 48 and 49 are not modelled. Steps 48 and 49 reach for an offered toy and may cry for it ([the crying stage](autonomous-play.md#the-crying-stage)).
- A plan acts on a state's status in the same update.
- The eyes are drawn but not shown. The want of a hungry baby at the end of the suckle state is not kept, as nothing that reads it plays on the pages, and its cry plays only where the pose view holds the baby's voice. The tears of a cry in the chair are not drawn, as the pose view prepares them only for the floor's frames.
- The Milk Bottle's flavor 5 and medicine −1 are the reference installation's saved values. A released bottle is set down at once with its bottom on the floor below, and the drop plays whatever the bottle's speed: the toss, the fall, the rebound and the surface contact sound are not modelled. The page draws the bottle above the baby, and a cancelled hold puts the bottle back where it was taken.
- Distances are computed in double precision, where the original truncates a single-precision length.
- The browser applies the elapsed-time energy rule on load. The other [load rules](#care-fields-in-the-save) remain open.

### The spoon in the browser

When the pose view holds action 443's frames and all three layered actions, the prepared Kitchen also plays the spoon feeding of state 23. The [preparer](../../tools/babyz/entry_animation.py) adds action 443 to the chair's groups as `spoon-bite-`, before the lift. The [pose view](../../tools/babyz/pose_preview.py) writes every script's frame count and the frame number and slots of each sound in `layered-bite`, `layered-chew` and `layered-swallow`. Those sounds join the script's sound bank. The [Kitchen's feeding parts](../../tools/babyz/kitchen_feeding.py) give the page the Spoon, hidden until the hand takes it from [the food closet](kitchen.md#the-food-closet). It has its empty and bitten poses and one full pose for each food of the refrigerator in that food's color.

In the page, [the spoon](../../web/babyz/spoon.mjs) and [entry playback](../../web/babyz/entry-playback.mjs) follow the rules above:

- The hand holds the Spoon at ball 2 until a bite. While it holds it, the spoon dips ball 18 into the frame a food on the floor shows, at most once in 28 updates. An empty spoon takes a portion while the food has one of its ten left, and a full spoon is emptied. Either way the food plays its dip foley. The [refrigerator module](../../web/babyz/kitchen-fridge.mjs) plays the `Eating` group of the level below and then the `Resting` group of the food's new level, and the food's later groups follow its level.
- With the seated baby [drawn live](live-drawing.md#on-the-pages), the held Spoon turns toward the nearest food container or the mouth. Each `babyz-spoon-turn` gives the angles for the same model that supplies the draw rectangle and balls 2, 4 and 18. Its food keeps the color of the serving. On release the Spoon returns to its prepared pose.
- Every 7th update of the seated baby, the Spoon in the hand becomes the offered sprite while the middle of its draw rectangle lies within 50 pixels of the baby's draw rectangle. It stops being offered when it lies further away or the hand lets it go.
- State 25 ends after its third update for an offered spoon with food, and the page enters state 23, which pushes action 433 behind the rest of the current action.
- With the child's four [feeding actions](#the-voice-during-hand-feeding) 22, 24, 25 and 109, the baby requests a sound while the mouth is shut and empty. The house uses the baby's shared voice. The separate Kitchen can play these requests without automatic speech. The page assumes no word learned for the food and no disliked concept.
- A baby that has finished chewing can open its mouth for a spoon with food closer than 100 to ball 123. A full baby needs a 10 percent draw on every 14th update and keeps its mouth shut while refusing. The baby bites a spoon closer than 10 to the open mouth. The bite clears the queue, pushes action 443 and then metascript 464, empties the spoon and shows it without balls 5 to 18 through a `babyz-spoon-bite` event, starts layered action 343 with its sounds and sets the chew count. The spoon comes back whole through a `babyz-spoon-restore` event 15 updates later, or at once when the hand is more than 200 from the mouth or lets the spoon go.
- While the Spoon stays in the mouth, `babyz-spoon-mouth` gives the position of ball 123 after each chair alignment. The Spoon puts ball 4 there and keeps tracking the hand separately for the 200-pixel release test. Restoring the Spoon brings ball 2 to the current hand. Releasing it first leaves it where it was dropped.
- With the later chair scripts the page chooses one of 464's three scripts before drawing the chew count. Its repeats and looks run after 443. A look with an ear cocked takes the same five draws as [Babble](autonomous-play.md), a random look two. The head stays still. Where only the basic chair actions are present the page repeats 433 one to three times.
- The bite's sounds play even if the baby is still making a vocal sound. The page counts one frame per update on layer 0. With chews left and no more frames there, a 90 percent draw takes a chew. Each chew before the last plays one of action 341's nine scripts, with its own duration and sound timing. The last plays one of 342's two swallows and sends a `babyz-meal` event of flavor 13, which [the meals](../../web/babyz/meals.mjs) apply as they apply the bottle's.
- At a completed action of state 23, an open mouth with nothing offered, or the full rule, sends the baby back to state 25, as does the 141st update without chews. Leaving state 23, or lifting the baby out of it, restores the spoon.
- With the later chair scripts, the baby can refuse either a spoon or a treat. The page checks the feeder's draw point against ball 63 and the baby's turn. It plays all three scripts of 463 and the five scripts of 444 with their original weighting. The refusal can request a disgusted sound, a whimper, an annoyed sound or a grunt on the same voice as the other feeding sounds.

These deviations follow from what the page has:

- The page has one Spoon. A press on the closet's slot takes it, empty, from wherever it lies, where the original makes a new one.
- The page offers the Spoon and a treat ([a treat from the hand](#a-treat-from-the-hand)), so another toy the hand holds near the seated baby ends neither state. The bottle keeps its own test of state 25.
- The face layers are not drawn, so the open mouth does not show, and the layered actions' frames are counted but not drawn. The page counts a layered action's first frame in the update that pushes it, and runs the layer, the offer and the state before the chew in each update. A new feeding request waits at least until the next update. An older request still waiting at the start of the state update can block a new request even if it plays later in that update.
- The page makes the look draw without aiming the head. It uses the body's turn for the face test and leaves out the eye and head motions in the refusal scripts. `PossiblyVomitOrThrowFood`, the fling of a full spoon and the spoon's pickup of a Food Blob are not played.
- The Spoon keeps its resting scale. Without a seated baby drawn live it also keeps its resting angles. The page draws it above the baby. A release outside the closet and tray sets it down at once on the floor below. A cancelled hold returns it to the place it came from.
- The Spoon counts the 28 updates between dips only while the hand holds it, where the original counts shell updates.
- The baby chews only while it sits in the chair.

**Checks.** The [Node test](../../tests/babyz/kitchen-feeding.test.mjs) checks the meal rule and its event, the seat's region, the suckle state's draws and the bottle's placement. On authored frames it drives the release, the glide, the seat, the suckle actions, the meals, the full rule, the bottle's removal and the lift. Run it with `node --test tests/babyz/kitchen-feeding.test.mjs`. The [bottle's cry test](../../tests/babyz/bottle-cry.test.mjs) seats an authored baby with the baby's voice: below fullness 10 the suckle state's end starts a cry about concept 108, which the baby voices in the chair, and the next suckle ends it. From 10 to 29 the 30 percent draw decides, and a lift out of the suckle state starts the same cry (`node --test tests/babyz/bottle-cry.test.mjs`). The [authored preparer test](../../tests/babyz/test_nursery_inventory.py) checks the groups with their states, pickups, cues and sounds, the suckle ball's row and the sound bank of a script's slots (`python -m unittest tests.babyz.test_nursery_inventory`). The [authored Kitchen test](../../tests/babyz/test_kitchen_scene.py) checks the page's seat, bottle, care output, modules and bottle sounds (`python -m unittest tests.babyz.test_kitchen_scene`). With `--kitchen-only`, the [authored browser check](../../tests/babyz/check_browser_authored_nursery.py) seats an authored baby in Chromium, feeds it from the bottle, takes the bottle away and lifts the baby out, and checks the meal's event and the fullness shown. With `BABYZ_GAME_DIR` set, the [installation comparison](../../tests/babyz/test_installed_feeding.py) decodes the instructions cited on this page, the Milk Bottle module's vtable and foley, the seven actions and the suckle sound slots. The [Kitchen comparison](../../tests/babyz/test_installed_kitchen.py) builds the page from the installation and checks its seat, groups and bottle. The [cry comparison](../../tests/babyz/test_installed_cry_causes.py) decodes the instructions cited under [the bottle and the cry](#the-bottle-and-the-cry), the bottle's concept and the module's imports (`python -m unittest tests.babyz.test_installed_cry_causes`).

For the spoon, the [spoon's Node test](../../tests/babyz/kitchen-spoon.test.mjs) drives the closet, spoon and refrigerator modules on authored elements: the door, the take and the slot's 14 updates, the dips and their 28 updates, the portions up to the capacity, the food's level groups and the bitten pose, and a food from the closet kept over a reload until it goes back in the closet. On authored frames it drives the offer, the bite, the chews and the swallow's meal, the spoon's return, the end for an open mouth with nothing offered, the full rule, the 140 updates and the lift. It checks the feeding countdown, the first possible playback update, the switch to the cursor and a shared voice with a request waiting. It checks that the bitten spoon follows a moving mouth, rejoins the hand on restore and stays put after a release. It checks the first container on a tie, the delay before turning, the three moving points and the grip after a refill during a bite. It checks the two looped scripts of 464, chew lengths and sounds, one swallow per meal and a spoon bite during a vocal sound. It also checks both refusal draws, the feeder's direction, the delay before the sound and the mouth staying shut through a refusal. The [feeding comparison](../../tests/babyz/test_installed_feeding.py) checks the executable's Spoon attachment, target choice and angle calculation, the refusal decisions and the refusal scripts for CU, CR and SH. Run the Node test with `node --test tests/babyz/kitchen-spoon.test.mjs`. The authored preparer test checks the bite group and the layered actions, and the authored Kitchen test the closet, the Spoon's parts and the page that holds them. With `BABYZ_GAME_DIR` set, the [spoon comparison](../../tests/babyz/test_installed_spoon.py) compares the bytes of the instructions cited under [spoon and hand feeding](#spoon-and-hand-feeding) and [the food closet](kitchen.md#the-food-closet), and the capacity, dip foley and color code of the three foods of the refrigerator. It reads the Spoon's module and model, the BABY script's bite, its metascript 464 and its layered actions, the eating recordings and the closet's order. With Node it also compares the pixels of the three unturned Spoon poses against their prepared pictures and the turned grip, mouth and dip points against a separate projection. Run it with `python -m unittest tests.babyz.test_installed_spoon`. No browser check covers the spoon. No check has played the page with the installation's recordings or compared it with a recorded original session.

### A treat from the hand

The Kitchen's page gives the hand a cracker from the Cracker Box and a cookie from the Cookie Jar ([the treat boxes on the pages](toys.md#the-treat-boxes-on-the-pages)). A cracker or a cookie is a treat: edible 100, of flavor −1, which no initializer changes. When the pose view also holds layered action 344, which plays the chomp, slots 2420 to 2423, in no frame, the [preparer](../../tools/babyz/entry_animation.py) gives it as `layered-hand-bite`, and [entry playback](../../web/babyz/entry-playback.mjs) lets the seated baby eat a treat from the hand by the rules of state 23 above:

- Every 7th update of a baby off the floor, a treat in the hand becomes the offered sprite as the Spoon does. State 25 ends after its third update for an offered treat, and the page enters state 23 with the treat as the feeder and no spoon.
- Each update measures the treat from the middle of its drawn rectangle to ball 123. The mouth opens for a treat closer than 100 and bites one closer than 10, with the Spoon's queue and chew count. The chomp has one script and needs no variant draw. The bite starts layered action 344 and raises `babyz-treat-eaten` with the treat's id, and the [movable toy module](../../web/babyz/intercom.mjs) lets go of the treat without a sound and deletes it with its record, as a closet's copy goes back. From then on nothing feeds the baby.
- The last chew raises `babyz-meal` with the treat's flavor, −1, so the meal adds 4 to fullness and 3 to fatness ([what a meal changes](#what-a-meal-changes)).
- The bite in the mouth ends after 15 updates, and no spoon comes back.

These deviations follow from what the page has:

- A baby on the floor is not offered a treat. Its offer test takes edible sprites apart (`0x5567e1`) and asks the baby's brain for an eating goal (`0x556786`), and `BabyGoalEat`'s event, plan 14 on the floor with its bite, actions 279 and 346, and plan 9 for food the baby holds are not traced, so the page leaves the treat out of the floor's offer rather than reach for it as for a toy.
- The call to the brain's slot `+0x28` after the bite is not played, because the page has no brain to search goals from.
- The Food Blob is not made: the page keeps the flavor of the chewed sprite, which is all that the meal reads.

**Checks.** The [spoon's Node test](../../tests/babyz/kitchen-spoon.test.mjs) drives a cracker held at the seated baby's mouth on authored frames: the offer, the bite with action 344's chomp and the treat's deletion, the chews, the meal of flavor −1 and no spoon's return. The [offer test](../../tests/babyz/toy-offer.test.mjs) checks that a baby on the floor is not offered an edible toy. The [room toys' Node test](../../tests/babyz/room-toys.test.mjs) checks the Cracker Box's crackers. The authored preparer test checks that action 344 joins the layered actions when the scripts hold it, and with `BABYZ_GAME_DIR` set the [spoon comparison](../../tests/babyz/test_installed_spoon.py) checks it in the installation's scripts. With `--treat-only`, the [authored browser check](../../tests/babyz/check_browser_authored_nursery.py) seats an authored baby in Chromium and holds a cracker from an authored Cracker Box at its mouth. It checks `babyz-treat-eaten` with the cracker's id, the cracker's removal with its entry, and the meal of flavor −1 with the fullness shown ([authored browser checks](README.md#authored-browser-checks)). The installation's treats have not run in a browser.

## Not established

- The names of brain values 3 to 7, and what the medicine dropper's value 4 and the tests on value 3 mean for the baby.
- Which player action sets the interactor in baby field `0x540c` for a baby in the high chair, what event 20 is, and how step 48 and the tray steps continue.
- `PossiblyVomitOrThrowFood`, `BabyStatePickFoodBlobInHighchair`, `BabyStateEatSprite`, the food fight, and the reward step of plan 14.
- The want that `PickSomethingToWant(1)` sets for a hungry baby, and how crying for food starts and stops outside the states above.
- The meaning of trait 0, of PetzInfo field `0x95484`, of the shell byte `0x2b` and of the shell field `0x594` in `LoadBabyBiorhythms`.
- Which variants a recorded session plays. The page draws from its own generator for actions with several scripts. The original takes a number from the baby's `ScriptRand` table. How the frames of a layered action combine with the action underneath it also remains open.
- The adjective values of freshly created food toys. The values above are the reference installation's saved ones.
- Whether any routine besides the steam effect reads a toy's temperature.
- Whether the original game accepts a copy with edited care fields.
- The meaning of the shell byte `0x5ec`, which skips the release tests.
- How the bottle uses `0x4564` and `0x4568` during suckling, what the Spoon's `0x4568` changes during a bite, and how the bottle turns and how each toy changes size as the hand moves.
- In which update a plan acts on the status a state sets, and how the neutral state follows an action in the middle of the queue.

## What the browser feeding loop needs next

The playable feeding of issue #35 needs, in this order:

1. The baby's own reach for tray toys and actions 449, 451 and 457 for a baby holding a toy. The empty-handed choices and the bottle loop are described under [the feeding loop in the browser](#the-feeding-loop-in-the-browser).
2. The face layers that show the open mouth and the chews, the layered actions' frames and the Spoon's scale and resting angles. The spoon loop itself is described under [the spoon in the browser](#the-spoon-in-the-browser).
3. The choice of a learned food word and the effect of a dislike. The sound choices for a fresh baby are described under [the voice during hand feeding](#the-voice-during-hand-feeding).
4. The return to play after the spoon states, through plan 15's steps 40, 44 and 48 and the [planner hand-off](autonomous-play.md#after-a-completed-landing).

## Bugs

### Original

| Bug | Summary |
| --- | --- |
| [A spoonful loses the flavor of its food](bugs/original/a-spoonful-loses-the-flavor-of-its-food.md) | The bite empties the spoon before it reads the flavor it gives the Food Blob, so every spoonful counts as flavor 13. |
