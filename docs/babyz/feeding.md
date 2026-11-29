# Feeding: high chairs, bottles, spoons and care fields

The baby eats from a Milk Bottle, from a spoon dipped in a food jar or bowl, or from food held out by the hand, and the Kitchen's high chairs seat it for a meal. This page traces how a baby gets into a high chair, how each way of feeding runs and ends, what a meal changes in the baby's care fields and where those fields are stored in a `.baby` save, and describes how the prepared Kitchen plays the bottle feeding. Addresses are virtual addresses in the fingerprinted `Babyz.exe`, or RVAs in the Milk Bottle module where the text says so, and come from reading them, not from a recorded session.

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

**Drift.** `HandleBiorhythms` calls every brain's `Update` (`0x55a288`). `LoadBabyBiorhythms` makes energy and fullness centring brains, type 2 with centre 0 and centring rate 30 (`0x58bfab–0x58c0f6`), and fatness type 1 (`0x58c108`). `XBrain::Update` moves a type 2 value one step toward its centre each time `timeGetTime() / 17` passes its deadline, then sets the next deadline 60 times the rate later (`0x49339d–0x49340b`). With rate 30 that is 1,800 units of 17 ms, so energy and fullness each lose one point about every 30.6 seconds while those updates run.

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

State 25 starts with action 433, or 449 while `GetWhatThisSpriteIsHolding` finds something, or 677 when the baby holds nothing and baby field `0x7624` is 2 (`0x5c5554–0x5c55a6`). Its entry also draws `rand2(30, 500)`, which a later test of the state reads (`0x5c5718–0x5c571f`). Each update counts (`0x5c5798`). While the baby holds nothing and the count has passed 3, the state ends with status 3 after `ResetStack(0, 5)` when the cursor holds a sprite that passes its slot `+0x350` test with its measuring ball within 20 of the baby's suckle ball (`0x5c57a7–0x5c582a`, `0x5c5a3d–0x5c5aa1`). It ends in the same way for a held sprite with an edible adjective of at least 99, and for any other held sprite but a spoon whose adjective 8 is below 100 when `ShouldWeFumbleGrasp` is false (`0x5c5939–0x5c5a1c`). `ShouldWeFumbleGrasp` is true, without a draw, for a baby at development stage 0 in skill 3 (VA `0x44a0c8–0x44a0ec`). After each pop, states 25 and 46 move the baby so that ball 70 lies on the seat point (`0x5c771a–0x5c77ef`, `0x58b70a–0x58b7e0`). When the queue is empty, state 25 chooses its next action among 433, 436, 438, 449, 451, 457 and 631 by chances and its counters, and asks for vocalizations (`0x5c6b75–0x5c76f4`). That choice was not traced in detail.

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

When the state ends, a baby with fullness below 10, or below 30 at a 30 percent chance, wants the bottle again through `SetWhatICurrentlyWant` with 100 and starts crying for it through `SetCryingStage` (`0x58b0d6–0x58b186`). The bottle then plays its foley type 5 and shows ball 3 again (`0x58b1c3–0x58b23c`).

**The hand and the bottle.** The `AlpoSprite` constructor turns on the direct hold-point path of every sprite (`0x63f4c8`). For a held sprite, `RunUpdateGrabbed` moves the sprite's hold point to the hand (`0x6412c4–0x64130f`). The Milk Bottle's hold point is its ball 0 while its shift ball is −1, as the script sprite sets it (`Sprite_Milk::GetHoldPoint`, VA `0x6a0001–0x6a005e`, `0x4cf5ca`). Its grabbed Z turn is 64, and its resting Z turn asks for the same (`Sprite_Milk::GetGrabbedZ` and `GetRestingZ`, VA `0x649e70–0x649e8f`), so the bottle keeps its resting orientation in the hand. `ToySprite3D::AlignHeldToyToChrz` (VA `0x67c211`) turns a held toy toward a character's snap ball, and which routine calls it for the bottle was not traced.

## Spoon and hand feeding

**The eat goal.** `BabyGoalEat::Filter` (VA `0x5444bc`) takes food whose edible adjective is at least 99 (`0x5447d6–0x5447ec`), a baby that is awake and the cursor as the interactor. It gives priority 99 when fullness is below 10 and energy above 10, and 98 when fullness is below 95 and the cursor holds the food. It gives priority 75 when fullness is below 20, and no goal otherwise (`0x545011–0x545166`). The branch for trainable treats was not traced. `BabyGoalEat::Execute` picks plan 23, `pickUpSprite`, for food lying elsewhere, plan 9, `eatSprite`, for food the baby holds and plan 14, `handFed`, when the cursor holds the food. Some hand feedings continue with plan 41, `throwSpriteAtSprite` (`0x545482–0x5454b9`). Plan 14 walks to food 500 or more away with action 666 and then enters state 23 (`0x56d005–0x56d0ff`).

**The spoon.** `Sprite_Food_Container::on_grab_food` takes one portion from a jar or bowl while its taken count at `0x4558` is below its capacity at `0x455c` (`0x69dcae–0x69dcbf`). `Sprite_Spoon::SetFood` gives the spoon the food's flavor, adjective 7, and an edible adjective of 99 (`0x63e22f–0x63e24b`), which is what the eat goal and the hand-fed state require. Which routine calls `on_grab_food`, and with which spoon movement, was not traced. The taken count also picks the frames a jar or bowl shows: level 0 with nothing taken, 1 up to five portions, 2 up to eight and 3 beyond, and, from one to nine portions taken, the `Eating` group of the level below (`get_food_level_comment_string`, VA `0x69dd4f–0x69de20`). The prepared Kitchen lets the hand take the two jars and the bowl out of the refrigerator, at level 0, as described under [the refrigerator](kitchen.md#the-refrigerator).

**State 23.** `BabyStateHandFed::Execute` (VA `0x59e5d3`) ends at once with status 4 unless the feeder in field `0x540c` has an edible adjective of at least 99 (`0x59e69e–0x59e6b9`). Below fullness 30 it calls `GotWhatIAmCryingAbout` and `GotWhatICurrentlyWant` (`0x59e795`). A feeder of toy type 50 is kept as the spoon (`0x59e7e7`). The state plays action 2, or 433 in a chair (`0x59e914–0x59e919`). Each update then calls five routines through the baby's table (`0x59f292–0x59f2ee`). After more than 280 updates without a bite, or 140 in a chair, the state ends with status 4 instead (`0x59f223–0x59f24e`):

1. `PossiblyOpenMouthForFood` (VA `0x59f906`) opens the mouth when the baby is not chewing, the food is closer than 100 and the script state is 42, 24 or 3, except during actions 347 and 463 (`0x59f922–0x59faa3`). For a hated food, or a baby above fullness 95, it does so only on every 14th shell update at a 10 percent chance.
2. `DoEatingTalkingAndSound` (VA `0x59fab0`) requests a baby vocalization every `rand2(2, 5) × 14` updates while the mouth is closed.
3. `PossiblyChompDownOnFood` (VA `0x59ff67`) bites when the food is closer than 10 to the open mouth (`0x5a001a`). It pushes actions 279 and 346, or 443 and 464 in a chair (`0x5a003d–0x5a0062`), and sets a chew count of `rand2(3, 7) + 1` (`0x5a017f–0x5a0191`). From a spoon it plays layered action 343 and makes a new `\Resource\Toyz\Food Blob.toy`, given the spoon's food and flavor, the chewed sprite (`0x5a01e2–0x5a0205`). From the hand it plays layered action 344. A food of toy type 28 is chewed itself, otherwise a new Food Blob takes the food's place and the food is marked for deletion (`0x5a0311–0x5a04c1`). The eyes close at an 80 percent chance (`0x5a0adf`), and a countdown of 15 updates starts for the food in the mouth (`0x5a0b3f`).
4. `DoSpoonFoodInMouth` (VA `0x5a0b59`) returns the spoon when that countdown runs out, when the spoon moves more than 200 away or when the cursor lets it go.
5. `PossiblyVomitOrThrowFood` (VA `0x5a0cea`) was not traced.

**Chewing and swallowing.** While the chew count is positive, `BabySprite::HandleVocalization` (VA `0x434098`) chews once on an update without layered frames left, at a 90 percent chance. It plays layered action 341, or at zero layered action 342, then calls `BabyJustAteSomething` with the chewed sprite and clears it (`0x4340a4–0x43416f`). Every swallowed bite or spoonful is therefore one meal.

**The end.** At a completed action with fullness above 95, the state ends with status 3 at a 25 percent chance when trait 0 is at least 30, or 5 percent otherwise (`0x59f216`, `0x59f632–0x59f63c`). Plan 14 then goes on from baby field `0x7624`: value 1 leads to step 8, value 2 to step 36, which calls `GrabFoodFromMouth`, and any other value to step 12, which calls `HandleRewarded` (`0x56d10d–0x56d166`).

## What a meal changes

`BabySprite::BabyJustAteSomething` (VA `0x5a19e4`, baby table slot `+0x65c`) changes three saved fields:

| Field | Change | Address |
| --- | --- | --- |
| Fullness | +4 | `0x5a19f8–0x5a1a2d` |
| Fatness | +3, or for a food of flavor 5 +1 at a 50 percent chance and otherwise nothing | `0x5a1a30–0x5a1a9a` |
| Time of the last meal | `time()` | `0x5a1a9f–0x5a1abd` |

`SetVal` stops both values at 100. The decompiled reading aid shows no routine that reads the time of the last meal. In the reference installation's saved room records the Milk Bottle has toy type 36, flavor 5, edible 1 and medicine −1, so a bottle meal adds 1 to fatness half the time. The Banana and Carrot Food Jars have toy type 8 and flavor 0, and the Veggies Food Bowl type 8 and flavor 2, so each spoonful from them adds 3. Their edible adjectives, 80, 85 and 75, are below the 99 that the eat goal and the hand-fed state require, while a spoon carrying their food has 99.

The food's own state stays outside the `.baby` save. Jar portions are kept in the container sprite, and the Food Blob is a room sprite moved to Limbo while it is chewed (`SetChewingSprite`, VA `0x5a1876`). Whether the jar's taken count is saved with the room records was not traced.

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
| 466, the transition from 42 to 16 | 42 to 16 | 2893–2901 | the cue-24 diaper sound before 2893 |
| 62, suckling | 16 | 6191–6203 | `soundPlay5` of the child sound-list slots 2395 to 2399 before 6194 |
| 651, suckling | 16 | 6253–6268 | none |
| 467, the transition from 16 to 42 | 16 to 42 | 6235–6243 | the cue-24 diaper sound before 6235 |
| 442, out of the chair | 42 to 6 | 2390 down to 2365 | the held scuffle before 2390 |

The transition table keeps 466 and 467 for those pairs of states. In the CU sound list, slots 2395 to 2399 name `shared\suckle1.wav` to `suckle5.wav`, which `Babyz2Snd.dll` holds, and `HandleSoundVerb` makes a fresh draw among a command's slots, as for the scuffle ([pickup and landing](poses-and-saves.md#pickup-and-landing)). The diaper cue and the scuffle sound as when the baby is picked up and lands.

The Milk Bottle module's `PlayFoleySound` (slot `+0x384`, module RVA `0x1270–0x1317`, jump table `0x1330`) plays a slot of its list `SOUNDS_MILK_X1`. A pickup, type 0, plays slot `rand % 3`, `ty_milkbottle02` to `04`. A drop or a contact, types 1 and 4, first plays the surface contact sound and then slot `3 + rand % 3`, `ty_milkbottle01`, `05` or `06`. Type 5, which the suckle state requests when it ends, plays slot 6, `popout`. Other types go to the shared foley. The shared grab and drop handlers request types 0 and 1, as for the Nursery's toys ([Nursery resources, furnishings and toys](nursery.md)).

The bite actions 279 and 346, their chair versions and the chewing layered actions 341 to 344 were not decoded. `DoEatingTalkingAndSound` requests vocalizations through `RequestBabyVocalization`, and how the requested kinds map to recordings was not traced.

## Reading and changing the care fields

Set `BABYZ_GAME_DIR` only for the installation comparison. The [care-field tool](../../tools/babyz/care_fields.py) works on any `.baby` file:

- `python -m tools.babyz.care_fields saved.baby` prints energy, fullness, fatness, age, all nine values and both times as JSON.
- `python -m tools.babyz.care_fields saved.baby fed.baby --fullness 60 --fatness 53 --last-meal-time 1000000000` writes a new copy and refuses an existing destination.

Both check the header version and checksum, the body checksum and the portrait framing, as the [renaming exporter](poses-and-saves.md#open-the-nursery-with-a-saved-babys-identity) does. The copy accepts fullness and fatness from 0 to 100 and a meal time from 0 to 2,147,483,647. It rewrites the body checksum at `0x31e` and the header checksum at `0x31c` and keeps every other byte. The installation comparison runs it on the reference installation's adopted save without changes and gets the file back byte for byte. No edited copy has been reopened in the original game. Even then, `LoadBabyBiorhythms` can replace energy and fullness on load, as described above. The prepared pages keep what a meal changes with a browser copy of this reader and writer ([Babyz browser storage](storage.md#saving-what-a-meal-changes)).

The [authored test](../../tests/babyz/test_care_fields.py) builds a save with an independent count of the body layout, a second `pfmagic2` marker inside the body and one or two portraits. It checks the values read, the bytes a copy changes, the refused values and saves, and the command line. Run it with `python -m unittest tests.babyz.test_care_fields`. With `BABYZ_GAME_DIR` set, the [installation comparison](../../tests/babyz/test_installed_feeding.py) decodes `PetzInfoPOD::StreamOut` into the tool's field table and checks the instructions cited on this page. It also reads the adopted saves and the Kitchen and Limbo records without writing them. Run it with `python -m unittest tests.babyz.test_installed_feeding`. Routines cited only by their start address were read in the decompiled reading aid, and the comparison does not decode them. Neither check opens a browser.

## The feeding loop in the browser

The [prepared Kitchen](kitchen.md#the-prepared-kitchen) plays the bottle feeding of the high chair. The [Kitchen's feeding parts](../../tools/babyz/kitchen_feeding.py) give the page the chair's seat, the Milk Bottle and the care fields to start from. The [preparer](../../tools/babyz/entry_animation.py) adds the frames of the high chair's actions to the baby's held frames, each group named for its part: `chair-drop-` for action 435, `chair-sit-` for 433, `suckle-start-` and `suckle-end-` for the transitions the table keeps between states 42 and 16, `suckle-a-` and `suckle-b-` for 62 and 651, and `chair-lift-` for 442. A group's first frame carries its action's start and end states. Every frame carries the position of ball 123 and the pickup that `GetNearestActionForCorePose` gives its end state, and a frame after a `soundPlay` command carries that command's slots. The preparer adds the groups only when all seven play to their end.

In the page, [entry playback](../../web/babyz/entry-playback.mjs) follows the rules above:

- A release whose draw point lies in the seat's region starts action 435 at once and moves ball 70 to the seat over the next 18 updates. State 25 starts in the update that finds the queue empty, and the page dispatches `babyz-resume-after-held` with `detail.goal` set to `highchair` in that update.
- State 25 pushes action 433 and draws its `rand2(30, 500)`. Each update it counts and, from the fourth, hands the baby to the suckle state while the cursor holds the bottle with ball 3 within 20 of ball 123.
- State 46 pushes action 62 behind the transition from state 42, hides the bottle's ball 3 with a `babyz-suckle-start` event, and ends when the hand is more than 100 from ball 123 or the bottle is put down. At each completed action it dispatches a `babyz-meal` event on the first and every other one, draws the full chance, the eyes and the next action, and ends by the full rule after more than ten. Leaving it, the page dispatches `babyz-suckle-end`, which shows ball 3 and plays `popout`, and goes back to state 25 behind the transition from state 16.
- States 25 and 46 hold ball 70 on the seat after each frame. When a state changes, the queue keeps the rest of the action on screen. An action is pushed behind a transition from the end state of the action that last emptied the queue.
- Pressing the seated baby picks it up with action 442, or with action 17 from a suckle frame, and the ordinary landing and goal draw follow its release.

[The bottle](../../web/babyz/milk-bottle.mjs) is taken by a press inside its draw rectangle with a free hand, and the hand then holds its ball 0 at the pointer. It dispatches `babyz-milk-bottle-pickup` and `babyz-milk-bottle-drop` for its foley. [The meals](../../web/babyz/meals.mjs) keep the fullness, fatness and time of the last meal on the page's care output, `#baby-care`, which shows the fullness. Each `babyz-meal` applies `BabyJustAteSomething` with the bottle's flavor, the page's random word and `Date.now()` in seconds. It then dispatches a `babyz-care-fields` event whose detail holds the new `fullness`, `fatness` and `lastMealTime`, for the page's storage to keep in the baby's save ([Babyz browser storage](storage.md#saving-what-a-meal-changes)). Without a save the meals start from fullness 50, fatness 50 and meal time 0: the value `XBrain::XBrain` gives a brain value (`0x492f1b`) and the meal time `InitNewBabySprite` stores. The page plays the diaper cue, the scuffle, `suckle1.wav` to `suckle5.wav` and the bottle's own recordings as described under [Sounds](#sounds).

These deviations follow from what the page has:

- The page has one baby and the Kitchen's one chair, so the occupied test always passes. It takes the shell byte `0x5ec` as clear and the baby as out of any shelf.
- The frames keep the entry turn: the turn toward the chair's sit angle and state 12's move by the hand on its first update are not modelled. The bottle keeps its resting orientation at the hand, and the turn toward the mouth and the bottle's fields `0x4564` and `0x4568` are not modelled.
- After action 433 the seated baby keeps its last frame. State 25's choice of further chair actions and its vocalizations are not played.
- The page takes a fresh baby's development stage 0, so only the bottle ends state 25, and trait 0 as 50, so the full chance above fullness 95 is 20 percent. Medicine bottles, the tray and plan steps 40, 44 and 48 are not modelled.
- A plan acts on a state's status in the same update.
- The eyes are drawn but not shown, and the want and crying of a hungry baby at the end of the suckle state are drawn but not acted on.
- The Milk Bottle's flavor 5 and medicine −1 are the reference installation's saved values. A released bottle is set down at once with its bottom on the floor below, and the drop plays whatever the bottle's speed: the toss, the fall, the rebound and the surface contact sound are not modelled. The page draws the bottle above the baby, and a cancelled hold puts the bottle back where it was taken.
- Distances are computed in double precision, where the original truncates a single-precision length.
- The drift and the load rules of [care fields in the save](#care-fields-in-the-save) are not applied.

**Checks.** The [Node test](../../tests/babyz/kitchen-feeding.test.mjs) checks the meal rule and its event, the seat's region, the suckle state's draws and the bottle's placement. On authored frames it drives the release, the glide, the seat, the suckle actions, the meals, the full rule, the bottle's removal and the lift. Run it with `node --test tests/babyz/kitchen-feeding.test.mjs`. The [authored preparer test](../../tests/babyz/test_nursery_inventory.py) checks the groups with their states, pickups, cues and sounds, the suckle ball's row and the sound bank of a script's slots (`python -m unittest tests.babyz.test_nursery_inventory`). The [authored Kitchen test](../../tests/babyz/test_kitchen_scene.py) checks the page's seat, bottle, care output, modules and bottle sounds (`python -m unittest tests.babyz.test_kitchen_scene`). With `--kitchen-only`, the [authored browser check](../../tests/babyz/check_browser_authored_nursery.py) seats an authored baby in Chromium, feeds it from the bottle, takes the bottle away and lifts the baby out, and checks the meal's event and the fullness shown. With `BABYZ_GAME_DIR` set, the [installation comparison](../../tests/babyz/test_installed_feeding.py) decodes the instructions cited on this page, the Milk Bottle module's vtable and foley, the seven actions and the suckle sound slots. The [Kitchen comparison](../../tests/babyz/test_installed_kitchen.py) builds the page from the installation and checks its seat, groups and bottle. No check has played the page with the installation's recordings or compared it with a recorded original session.

## Not established

- The names of brain values 3 to 7, and what the medicine dropper's value 4 and the tests on value 3 mean for the baby.
- Which player action sets the interactor in baby field `0x540c` for a baby in the high chair, what event 20 is, and how step 48 and the tray steps continue.
- `PossiblyVomitOrThrowFood`, `BabyStatePickFoodBlobInHighchair`, `BabyStateEatSprite`, the food fight, and the reward step of plan 14.
- The want that `PickSomethingToWant(1)` sets for a hungry baby, and how crying for food starts and stops outside the states above.
- The meaning of trait 0, of PetzInfo field `0x95484`, of the shell byte `0x2b` and of the shell field `0x594` in `LoadBabyBiorhythms`.
- Which routine dips the spoon into a jar, how many portions each jar holds, and whether the taken count is saved.
- The sound cues of the spoon feeding's actions and the recordings behind the eating vocalizations.
- The adjective values of freshly created food toys. The values above are the reference installation's saved ones.
- Whether any routine besides the steam effect reads a toy's temperature.
- Whether the original game accepts a copy with edited care fields.
- The meaning of the shell byte `0x5ec`, which skips the release tests, and state 25's choice of chair actions after action 433.
- Which routines read the fields `0x4564` and `0x4568` that the suckle state sets on the bottle, and which routine turns a held bottle toward the mouth.
- In which update a plan acts on the status a state sets, and how the neutral state follows an action in the middle of the queue.

## What the browser feeding loop needs next

The playable feeding of issue #35 needs, in this order:

1. The type 2 drift and the 180-minute rest applied on load to the care fields that the pages already keep across reloads ([Babyz browser storage](storage.md#saving-what-a-meal-changes)), and the time of the last save written as `SavePetzInfo` writes it.
2. State 25's later chair actions, action 449 for a baby that holds a toy, the tray, and the turn toward the chair's sit angle. The bottle loop itself is described under [the feeding loop in the browser](#the-feeding-loop-in-the-browser).
3. The spoon loop of state 23: a jar portion on the spoon, the open-mouth, bite and chew rules with actions 279 and 346 (443 and 464 in a chair) and the layered actions 341 to 344, ending on the full rule. The jars and the bowl already come out of [the refrigerator](kitchen.md#the-refrigerator). The Spoon is in the food closet, which the page does not open yet.
4. The sound cues of the spoon's actions from the BABY script, decoded the way the bottle's are, and the vocalization kinds mapped to recordings.
5. The return to play after the spoon states, through plan 15's steps 40, 44 and 48 and the [planner hand-off](autonomous-play.md#after-a-completed-landing).
