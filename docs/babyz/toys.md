# Toys: the hand, the offer and the baby's play

The player picks up the toys of a room with the hand, and holds them out to the baby, who can reach for them and play. This page traces what `Babyz.exe` does with the toys of the Nursery's and the Playroom's first fill: how the hand carries a toy, what the offer test decides and which goals, plans and states follow it, what a toy does by itself and what the game saves of it. It then describes what the prepared pages play, for which toys, and what they leave out. Addresses are virtual addresses in the fingerprinted `Babyz.exe` unless the text names a module, and come from reading the code and the installed resources, not from a recorded session.

## The toys of the first fills

`Host::InitFillToyz` creates each first-fill toy at its point ([First fill](rooms.md#first-fill), [first-entry toy placement](nursery.md#first-entry-toy-placement)). The offer test below reads four of a toy's 39 adjectives, which the adjective name table at VA `0x77b0c8` names: 2 Toyz, the toy type, 8 Size, 12 Edible and 34 NiceNoisy. It also names 5 3D, 7 Flavor, 10 Friction, 26 Bounce, 29 Comforting, 35 Flies and 38 Reflective. The values below are those of the reference installation's saved rooms, `Resource/Keys/Host <room>'s AlpoInfo.lkv`, whose records keep the 39 adjectives at offset `0x220` ([first-entry toy placement](nursery.md#first-entry-toy-placement)).

| Room | Toy | Type | Size | Edible | NiceNoisy | The prepared pages |
| --- | --- | --- | --- | --- | --- | --- |
| Nursery | Red Picture Frame | 38 | 100 | −1 | −1 | hangs, and a press chooses its picture |
| Nursery | Rubber Star Ball | 2 | 41 | −1 | −1 | carried, thrown and kept |
| Nursery | Milk Bottle | 36 | 58 | 1 | −1 | at rest |
| Nursery | Intercom | 32 | 100 | −1 | −1 | carried, thrown and kept |
| Nursery | Panda Bear, Pink Rag Doll | 24 | 75 | −1 | −1 | at rest |
| Nursery | Rattle | 45 | 50 | −1 | −1 | at rest |
| Playroom | Rubber Star Ball | 2 | 50 | −1 | −1 | carried, thrown and kept |
| Playroom | Rattle | 45 | 41 | −1 | −1 | at rest |
| Playroom | Floor Piano | 37 | 100 | −1 | 100 | at rest |
| Playroom | Drum | 25 | 100 | −1 | 100 | at rest |
| Playroom | Firetruck | 57 | 100 | −1 | −1 | at rest |
| Playroom | Big Teddy Bear | 24 | 100 | −1 | −1 | at rest |

The two rooms' Rubber Star Balls are one module, `Rubber Star Ball.toy`. Their saved records differ in some adjectives, the size among them, which each toy keeps for itself, and the module draws the friction and bounce of each ball it creates ([first-entry toy placement](nursery.md#first-entry-toy-placement)).

## The hand and a toy

The hand takes, carries, drops and throws the Rubber Star Ball and the Intercom as [Nursery resources, furnishings and toys](nursery.md#first-entry-toy-placement) traces: the grab and release handlers and their filmstrip groups, the hold anchor, the pickup and drop sounds, and the default physics with its flight, rebound, landing roll, floor travel and playpen clipping. A toy rests where its motion ends.

The Playroom's ball follows the same rules on the Playroom's floor. The Playroom's surface map, `SRF/PLAYROOM`, holds the Nursery's two materials, 5 and 13, so its contacts add no surface sound and its rebounds take the Nursery's surface factors. Slot `+0xb8` of both rooms' Host tables is the inherited `Area::DoPhysics` (the import thunk named `?DoPhysics@Area@@UBEXPAVAlpoSprite@@@Z`), which calls the toy's default physics. Only the horizons differ, which the Playroom's surface map gives.

The other toys of these two rooms are not carried by the prepared pages, for these reasons:

- **Rattle.** What it does in the hand was not read: the turn the hand holds it at (`ToySprite3D::GetGrabbedX`, `GetGrabbedY` and `GetGrabbedZ`), what `Sprite_Rattle::RunUpdate` (VA `0x6a81cf`) does while it is held, and its module's `UpdateSwing` and `PlayFoleySound`. Its resting turn is traced under [Resting Milk Bottle and Rattle](nursery.md#resting-milk-bottle-and-rattle).
- **Panda Bear, Pink Rag Doll and Big Teddy Bear.** The dolls' held and dropped doll states were not traced. Their resting pose is traced under [Resting Panda Bear and Pink Rag Doll](nursery.md#resting-panda-bear-and-pink-rag-doll).
- **Floor Piano and Drum.** Their classes in `Babyz.exe` take presses as instruments: `Sprite_Piano::RunClicks`, `HitPiano` and `play_key` (VA `0x633f67`, `0x633b97`, `0x63439e`), and `Sprite_Drum::RunClicks`, `BeatDrum` and `GetUserAttachNoMove` (VA `0x625cba`, `0x626008`, `0x625f56`). None of these was read.
- **Firetruck.** `Sprite_Truk_F1` overrides only `InitToyExtraCode` and `PlayFoleySound`, so the hand would carry it with the shared toy handlers, but the physics values it draws and its sounds were not read.
- **Milk Bottle.** The [prepared Kitchen](feeding.md#the-feeding-loop-in-the-browser) carries its own bottle. The Nursery's rests where the first fill puts it.
- **Red Picture Frame.** It hangs, and a press chooses its picture ([first-entry toy placement](nursery.md#first-entry-toy-placement)).

## Offering a toy to the baby

### The offer test

`BabySprite::HandleMiscEnvironment` (VA `0x5564a8`) runs before the baby's state in every update ([putting the baby to bed](sleep.md#putting-the-baby-to-bed)). On every 7th shell update it keeps the sprite the hand holds as the offered sprite at baby field `0x5430` while the middle of its draw rectangle lies within 50 pixels of the baby's draw rectangle, and lets it go otherwise, as [spoon and hand feeding](feeding.md#spoon-and-hand-feeding) traces. An asleep baby takes no offer (`AreWeAsleep`, `0x556540`). When it takes a sprite, it keeps the shell counter at field `0x5434` (`0x556fa5–0x556fb0`).

From the 14th update after that, every 7th update tests the offer (`0x5566a1–0x5566aa`). The test goes on only outside a custom listening context (`InCustomListeningContext`, `0x5566be`), for a sprite in front of the baby's face (`0x5566e3`) and while the active goal is not goal 26 and has a priority below 99 (`0x556710`, `0x556737`). `IsSpriteInFrontOfMyFace` (VA `0x58db95`) measures from universal ball 1, which `MapFromUBall` maps to ball 63 (`0x58dbcc`), to the sprite's location. It needs that distance, rounded, to be at most 200, the baby's facing, its rotation (`GetSpriteRotation1`) plus field `0x418`, to lie at most 100 units either way, and the angle from the ball to the sprite (`PtToPtAngle`) to lie less than 40 units from that facing (`0x58dd51–0x58dd61`, `0x58ddbd`). The test then leaves the offer as it is, to be tested again 7 updates later, when any of these holds (`0x556752–0x556a8f`, combined at `0x556ab7–0x556b49`):

- the baby is not able to grasp (`AreWeAbleToGrasp` always answers yes, `0x44a0bb`),
- the sprite is edible (adjective 12 above 0) and the eat goal is among the baby's goals at a priority of 98 or more (`GetCurrentGoalOf`, `0x55675b–0x556785`), or the sprite is edible and a 75 percent chance succeeds,
- the sprite is a spoon (type 50), of type 35, or answers its slot `+0x350` test, as the Milk Bottle does ([the measuring balls](feeding.md#bottle-feeding)),
- the active goal is goal 21, `BabyGoalPlayBlocks`,
- the baby cries for something that the sprite neither is nor comforts (`IsThisWhatIAmCryingAbout`, `IsThisSpriteComforting`),
- the active goal is goal 39, `BabyGoalWantAndSeekSprite`, or a 75 percent chance succeeds, and the sprite is not what the baby wants (`IsThisWhatICurrentlyWant`).

Otherwise the test deletes the baby's goals (`DeleteAllGoalsBeyondIndex(−1, false)`) and adds goal 26, `BabyGoalReactToCursorHeldSprite`, at priority 99 with the sprite, or goal 23, `BabyGoalPlayWithSprite`, for a sprite of size 100 (`0x556b8d–0x556c34`, `0x556c90`, `AddGoal` at `0x556ce5`). It then clears the offer (`0x556e6d`). The code that picks the goal reads adjective 34 and drops its value, so it never picks goal 22, `BabyGoalPlayMusic`, which its arithmetic leaves room for: [An offered big noisy toy never starts the music goal](bugs/original/an-offered-big-noisy-toy-never-starts-the-music-goal.md).

For the stock toys of the two rooms this means:

- **Rubber Star Ball.** Neither edible nor a spoon or bottle, and smaller than 100: a baby that wants nothing and does not cry reacts with goal 26 at a 25 percent chance at each test.
- **Intercom.** Size 100: goal 23 at the same chance, which starts with plan 38, the swat, for a toy of that size ([playing with the toy](#playing-with-the-toy)).
- **Milk Bottle.** It answers slot `+0x350`, so the offer test never adds a goal for it. The suckle goal answers the bottle through its own event ([bottle feeding](feeding.md#bottle-feeding)).

In the high chair the active goal, goal 12, has priority 100, so the offer test adds nothing there. Plan 15 reads the offered sprite itself, and for a held sprite that is not food its step 48 calls `ReachOutForCursorHeldSprite1` ([getting the baby into a high chair](feeding.md#getting-the-baby-into-a-high-chair)).

### Reaching for the toy

`BabyGoalReactToCursorHeldSprite::Execute` (VA `0x54c0ca`) marks a new goal to end when goal processing resumes (byte `0x15c`) and selects plan 29, `reachOutForCursorHeldSprite`, in the plan name table at VA `0x7925a8` (`0x54c13e–0x54c162`). When the plan succeeds, it adds goal 21, `BabyGoalPlayBlocks`, for a toy of type 6 and goal 23 for any other, each at priority 98 (`0x54c1c4`, `0x54c235`, `0x54c39b`). When it fails, the goal ends.

Plan 29, `BabyPlanReachOutForCursorHeldSprite::Execute` (VA `0x5732d6`), starts by asking for a vocalization at a 50 percent chance for a baby that does not cry and calls `ReachOutForCursorHeldSprite1` (`0x573529`). That routine (VA `0x52cf9c`) makes the toy the interactor at baby field `0x540c` (`0x52cfa8`), keeps the rest of the current action with `ResetStack(0, 5)` and enters state 40, `BabyStateReachOutForCursorHeldSprite` (`0x52d056`, `0x52d068`). The plan fails when it has run more than 10 seconds, counted in 14 updates each, or when the toy lies more than 400 pixels away (`GetDistanceToSprite1`) and its adjective 35 is not positive (`0x573796`, `0x5737b7–0x57380c`). While it runs, it also fails at once when neither the hand nor the baby holds the toy and its adjective 35 is not positive (`0x573b4f`, `0x573b78`, `0x573b9b–0x573bcb`): a toy the player lets go of ends the reach.

State 40 (VA `0x55ddc7`) chooses its reach on entry from `GetNearestActionForCorePose(0)`, which is action 2 for a baby sitting in state 3, 6 or 24 ([after a completed landing](autonomous-play.md#after-a-completed-landing)). A baby in a high chair, a toy of type 30 at field `0x5444`, takes 433 instead, and any other takes action 1 at a 25 percent chance (`0x55de93–0x55dedd`). Action 1 also replaces the choice while the active goal is goal 21. Each choice keeps four values (`0x55df3e–0x55e042`):

| Choice | Reach action, looped | Reach state | Grab action | End state |
| --- | --- | --- | --- | --- |
| 2 | 372, from state 30 to 30 | 30 | 374, from 30 to 35 | 35 |
| 3 | 366, from 28 to 28 | 28 | 368, from 28 to 7 | 7 |
| 433 | 460, from 46 to 46 | 46 | 462, from 46 to 44 | 44 |
| any other | 268, from 22 to 22 | 22 | 281, from 22 to 9 | 9 |

A sitting baby therefore reaches with action 372 at a 75 percent chance and with 268 otherwise. The BABY script's transition table keeps neither a transition from state 24 to state 30 nor one from state 3 to state 22, so action 372 plays behind 287 and 371 from state 24, or behind 371 from state 3, and action 268 behind 357 and 267 from state 3, or behind 287, 357 and 267 from state 24 ([the script queue](autonomous-play.md#the-script-queue)). The state looks at the toy (`LookAtSprite1`), and once the baby is in its reach state it aims the torso and head fudgers at the toy, with small random offsets, in every update. At each completed action it pushes the reach again and asks for a vocalization at a 30 percent chance.

**The grasp.** Once the baby has spent 6 updates in the reach state, the state tests whether the point of universal ball 7, ball 91, lies in the toy's draw rectangle, left and top edges included (`0x55e793–0x55e869`). `MapFromUBall`'s table at VA `0x794694` maps universal balls 1, 7, 17 and 20 to balls 63, 91, 70 and 119. A ball inside the rectangle ends the reach (`0x55e8a6–0x55e96c`):

- When `ShouldWeFumbleGrasp` (VA `0x44a0c8`) answers yes, the baby fumbles. It attaches the toy at universal ball 20, ball 119, with `CharacterSprite::AttachSprite` and lets it go again with `DetachSprites(−1, 666)`. `ShouldWeFumbleGrasp` answers yes without a draw at development stage 0 in skill 3, as a fresh baby has ([the registered goals](autonomous-play.md#the-registered-goals)), at a 50 percent chance at stages 1 to 3, at 20 percent at 4 to 6, and never at 7 to 9.
- Otherwise the baby takes the toy: it attaches it at ball 119, resets its stack with `ResetStack(2, 5)` and pushes the grab action. A toy that the baby wanted or cried for counts as received (`GotWhatICurrentlyWant`, `GotWhatIAmCryingAbout`).

Either way the hand lets go of what it holds: `AlpoSprite::s_UserGrab` becomes empty (`0x55ecac–0x55ecc1`, `0x55ed30`). The state asks for a vocalization of kind 8 (`0x55ed75`). A fumble sets the plan step's status to 4, so the plan and goal 26 fail (`0x55ed87–0x55edab`). After a take, the completed grab action finds the baby in the end state and sets the status to 3 (`0x55f112–0x55f132`), so goal 26 hands the toy to goal 23. `AttachSprite` refuses a toy of type 31, and, with its seventh argument set as the reach sets it, a toy of size 100 or one whose slot `+0x294` refuses (`0x5d7d05–0x5d7d45`).

### Playing with the toy

`BabyGoalPlayWithSprite::Execute` (VA `0x54ae20`) plays in phases. A goal whose toy is the sprite at baby field `0x39fc` starts in phase 2 at a 75 percent chance, in phase 3 at 90 percent of the rest and in phase 4 otherwise. Any other starts in phase 1, and a goal for a toy in a container ends at once. A completed plan moves on from phase 1 to 2 unless it was the swat, and from 2 to 3 at a 75 percent chance, and otherwise the goal ends. A failed plan is tried again up to three times.

| Phase | Plan | When | Address |
| --- | --- | --- | --- |
| 1 | 38, `swatSprite` | a toy of size 100, an empty shell field `0x30`, a baby that cannot grasp, or a 20 percent chance | `0x54b044–0x54b0bf` |
| 1 | 23, `pickUpSprite` | otherwise | `0x54b0c5` |
| 2 | 27, `playWithHeldSprite` | metascript 53 for a toy smaller than size 75, 289 otherwise | `0x54b129`, `0x54b145–0x54b172` |
| 3 | 41, `throwSpriteAtSprite` | at a sprite the baby finds, or at the hand | `0x54b187` |
| 4 | 2, `bringSpriteToSprite` | to the hand | `0x54b70e` |

Plan 27, `BabyPlanPlayWithHeldSprite::Execute` (VA `0x572390`), crawls to a random point at a 30 percent chance first, then plays the metascript through `PlayScript3` (`0x572555–0x572569`) and repeats it at a 30 percent chance within 15 seconds. Metascript 53 plays action 52 two to five times, or action 52 up to once, action 670 one to three times and action 52 up to once again. Metascript 289 does the same with action 288. Those actions are metascripts themselves, and what the baby does in them, such as shaking or mouthing the toy, was not traced. Neither were plans 2, 23, 38 and 41, `ToySprite3D::PutToyInMouth` (VA `0x67c006`) or `BabySprite::ThrowSprite` (VA `0x55fcdf`).

So a fresh baby that reacts to the Rubber Star Ball reaches for it, and fumbles when its hand reaches the ball: the player's hand lets go of the ball and the reach ends. Only a baby at a later development stage can take the ball and go on to play with it.

### Toys the baby finds by itself

`BabyGoalPlayWithSprite` also answers the planner's own search for a toy that `FindPlayToy` finds ([the registered goals](autonomous-play.md#the-registered-goals)), and then plays in the phases above. The prepared pages leave that goal out of their goal draw ([the draw in the browser](autonomous-play.md#the-draw-in-the-browser)), so their baby never starts on a toy by itself.

## What a toy does by itself

The Rubber Star Ball's and the Intercom's flight, rebound, landing roll and floor travel are the toy's own motion, traced in [Nursery resources, furnishings and toys](nursery.md#first-entry-toy-placement). The ball plays `BALL.WAV` on a slow drop and on a contact. The Rattle's resting turn is its own as well ([Resting Milk Bottle and Rattle](nursery.md#resting-milk-bottle-and-rattle)). Whether the Rattle sounds when it is moved or shaken depends on its `PlayFoleySound` and `UpdateSwing`, which were not read, and the Floor Piano's and the Drum's sounds on their click routines, which were not read either.

## Saved effects

**In the original.** A room keeps its toys in its host list while the game runs: leaving it keeps the toys where they lie and saves only the states of its two-state props ([leaving a room](travel.md#leaving-a-room)). `Host::~Host` writes each toy's record, its draw rectangle at offset `0x210` and its 39 adjectives at `0x220`, through `save_contained_sprites` and `AlpoInfo::CopyAlpoInfo` (VA `0x5e2f84`, `0x5e549f`, `0x5e2bf8`, [measured differences](nursery.md#resting-milk-bottle-and-rattle)), and loading a room restores both through `FillAlpoInfo` (`0x5e2d47–0x5e2d94`, [first-entry toy placement](nursery.md#first-entry-toy-placement)). The adjectives keep a toy's friction and bounce. None of the routines traced for the hand and the ball writes a field of the baby's save. What the reach, the take and the play change in the baby (`GotWhatICurrentlyWant`, `GotWhatIAmCryingAbout`, the emotion tokens of plan 29 and state 40, and `HandleRewarded`, VA `0x5cf0e8`, which plans 27 and 29 call) was not traced.

**In the browser.** The [movable toy module](../../web/babyz/intercom.mjs) keeps a carried toy's place under `babyz:<room>:toy:<id>`, with `:<placement>` for a toy prepared from saved records: its rectangle with its friction and elasticity, as the original's record keeps them. A toy of the Nursery has no room on its element and keeps the Nursery's names, `babyz:Nursery:toy:star-ball` and `babyz:Nursery:toy:intercom`, and the Playroom's ball keeps `babyz:Playroom:toy:playroom-star-ball`. The page writes the place when the toy comes to rest and when the page is left, where the original writes it when the host is destroyed. A reload puts each toy back where it was left, without drawing its physics values again. On the house page every room keeps its toys where they lie while the page is open, and a reload restores them from the browser. The names belong to the rooms' states, so Back Up and Restore take them along ([Babyz browser storage](storage.md#what-the-browser-keeps)).

## The prepared pages

The playable Nursery carries its Rubber Star Ball and its Intercom as before. The [room page](../../tools/babyz/room_browser.py) of the Playroom, and so the Playroom of the [house page](travel.md#the-prepared-house-page), carries the Playroom's first-fill Rubber Star Ball: `room_ball` in the [Nursery's preparer](../../tools/babyz/nursery_browser.py) draws it with the Nursery's `movable_toy_view` at the room's first-fill point, (217, 600) in the larger layout and (215, 462) in the other one, and leaves it out of the image of the room's other props and toys. In the larger layout it lies exactly at the reference installation's saved rectangle, (199, 582)–(235, 618). The element carries `data-room="Playroom"` and the id `playroom-star-ball`, so that each room keeps its own ball and the house page holds each id once. The [movable toy module](../../web/babyz/intercom.mjs) binds it as it binds the Nursery's ball. On the house page the module comes once with each room that has a movable toy, and `bindMovableToys` binds only the toys that no copy has bound yet.

The ball plays the pickup of global slots 26 and 27, `dropplain.wav` and `dropplain2.wav`, and `BALL.WAV` of its own list for a slow drop and a contact. The scenes of the Nursery and the five rooms of [Prepared rooms](rooms.md#prepared-rooms) carry their room's name, and each room plays its toys' sounds for its own scene, so that on the house page the Nursery's ball and the Playroom's each sound once.

These deviations follow from what the page has:

- The ball is drawn above the room's other props and toys and below the baby. At its first-fill place in either layout it overlaps none of them. The original sorts every sprite by its rectangle's bottom ([draw order](rooms.md#toys)), so where the carried ball comes to lie over a toy whose rectangle ends lower, the page draws the ball over that toy and the original under it. The Nursery's movable toys keep their first-fill order in the same way.
- What the Nursery's ball leaves out is left out here too ([first-entry toy placement](nursery.md#first-entry-toy-placement)): furniture, toy and baby collisions, and the original's paint timing.
- The page runs no offer test. A toy the hand holds before the baby's face changes nothing in the baby: the reach, the grasp, the fumble and the play above are not played. They need the baby's facing and head turn for `IsSpriteInFrontOfMyFace`, the torso and head aims that move ball 91 toward the toy, the frames of the reach actions, the plans after the take, and the release of a fumbled toy, none of which the pages have.
- The page's goal draw leaves out `BabyGoalPlayWithSprite`, so the baby does not go to a toy by itself.

## Checks

- [`room-toys.test.mjs`](../../tests/babyz/room-toys.test.mjs) drives the movable toy module on authored toys: the Playroom's ball keeps its place, friction and elasticity under the Playroom's name and comes back there on a reload without drawing its physics again, two balls under one id in the Nursery and the Playroom keep their places apart, and two copies of the module bind each toy once. Run it with `node --test tests/babyz/room-toys.test.mjs`.
- [`test_room_toys.py`](../../tests/babyz/test_room_toys.py) builds the Playroom page from an authored room and ball module: the ball's element, room, frames and place in both layouts, the room's image without it, the order of the image, the ball and the baby, the module included once, the sounds and the lines that play them for the Playroom's scene, and a room or a Playroom without the ball. Run it with `python -m unittest tests.babyz.test_room_toys`.
- [`test_house_travel.py`](../../tests/babyz/test_house_travel.py) checks that the house page holds the Nursery's ball and the Playroom's, that the rooms' scenes carry their names and that the toys' sounds listen on the scenes. Run it with `python -m unittest tests.babyz.test_house_travel`.
- With `BABYZ_GAME_DIR` set, [`test_installed_toys.py`](../../tests/babyz/test_installed_toys.py) compares the bytes of every range cited under [Offering a toy to the baby](#offering-a-toy-to-the-baby), reads the universal ball, plan name and adjective name tables, the reach and grab actions with their states, the transitions and metascripts 53 and 289 of the BABY script, and the adjectives of the reference saved rooms. It checks the two rooms' surface materials and physics slot, builds the Playroom page from the installation in both layouts and checks the ball's place and sounds. Run it with `python -m unittest tests.babyz.test_installed_toys`. Routines cited only by their start address were read in the decompiled reading aid, and the comparison does not decode them.
- [`nursery-intercom.test.mjs`](../../tests/babyz/nursery-intercom.test.mjs) keeps checking the Nursery's ball and Intercom.
- No browser check carries the Playroom's ball, and nothing on this page was compared with the running original game.

## Not established

- The Rattle's, the dolls', the Floor Piano's, the Drum's and the Firetruck's own routines for the hand and their sounds.
- The held sprite's slot `+0x1c`, which `HandleMiscEnvironment` tests before the offer, what a custom listening context is and what baby field `0x418` holds.
- The frames and sounds of the reach actions 268, 366, 372 and 460 and the grab actions 281, 368, 374 and 462, and the vocalizations that plan 29 and state 40 ask for.
- Where a fumbled toy goes after `DetachSprites`, and the meaning of its second argument, 666.
- Plans 2, 23, 38 and 41, the actions that metascripts 53 and 289 play, `PutToyInMouth`, `ThrowSprite`, and what the take and the play change in the baby.
- What adjective 35 means for a toy that the plan follows without a hand holding it, and what baby field `0x39fc` holds.
- `GenericFindToyMatch` and the attitudes that weigh `BabyGoalPlayWithSprite` in the planner's own search ([not established](autonomous-play.md#not-established)).

## Bugs

### Original

| Bug | Summary |
| --- | --- |
| [An offered big noisy toy never starts the music goal](bugs/original/an-offered-big-noisy-toy-never-starts-the-music-goal.md) | The offer test reads a big toy's nice noisy adjective and drops the value, so it always picks goal 23 and never goal 22. |
