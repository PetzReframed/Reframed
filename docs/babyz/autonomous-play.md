# Baby action scheduling and autonomous play

The baby's actions come from a script queue that a goal planner fills. This page records how the original queue plays actions, how a completed landing hands the baby back to the planner, how the planner draws the next goal from the filters of its 41 registered goals, and how a fresh Nursery entry is scheduled. Addresses are virtual addresses in the fingerprinted `Babyz.exe`, and the rules come from reading it rather than from a recorded original session.

## The script queue

`ScriptSprite::PushScript` writes each pushed script at the end of the queue (VA `0x4d9e77`). An action pushed while another plays therefore runs after the queued frames. `PopScript` shows one frame per update. Its completion bit means that the whole queue is empty: when the read position reaches the end, it sets the neutral state to the end state of the last finished action and sets bit 0 (`0x4e39b5–0x4e39ed`). `BabySprite::PopScript` allows one pop per update, except that a pop that found the queue empty does not arm that guard (`0x588b17–0x588b2e`). A state can then push an action and pop its first frame in the same update.

`PushStoredAction` with variant −1 takes the next value of `ScriptRand` modulo the action's script count (`0x4d8cbe–0x4d8d23`). `ScriptRand` cycles through 150 values (`0x4d2130–0x4d216d`), and `InitScriptSprite` fills them with `rand() >> 2` (`0x4d0de6–0x4d0dfb`). Every value is below 8,192, so each script of a four-script action is equally likely. Entry action 2 has three scripts with frames 5691–5709 and one with 5672–5690. The playable Nursery shows the variant chosen when the page is prepared (variant 0 by default).

Before an action, `PushTransitionToAction` asks for a transition to its start state. `PushTransitionToNeutralPos` adds none when the target is the current neutral state, when a suppression flag is set, or when either state is the wildcard in header word 2. If either state is the start state in header word 1, it only sets the neutral state to that start state (`0x4d81c3–0x4d8239`). In `SCP/BABY` these are states 0 and 1. Otherwise `BuildTransition` (`0x4d6a86`) uses one table entry, or searches for two, three and four transition actions with intermediate states in ascending order and returns the first match (`0x4d827e`). While loading the script, the table keeps the first action, in ascending action ID, for each pair of different start and end states whose third metadata field is nonzero. A later action for the same pair is reported as a duplicate (`0x4d3fd8–0x4d4164`). For example, the installed table moves state 3 to state 24 with action 286, to state 2 with action 357 and to state 4 with action 8. Landing action 20 is the entry from state 6 to state 3. The table has no entry from state 3 to state 6 because pickup action 17 has a zero third field. The held state suppresses that transition instead (see [baby poses](poses-and-saves.md#pickup-and-landing)).

## After a completed landing

Picking the baby up enters `BabyStateHeld`, which turns the planner's goal processing off (`0x539ccb–0x539ce1`). Releasing it on the floor leads to action 20, as described in [pickup and landing](poses-and-saves.md#pickup-and-landing). The update after the final landing frame finds the queue empty (`0x53caf3`) with no descent pending (`0x53cb00–0x53cb07`). An awake baby then requests state 19, `BabyStateGimmeSpace` (`0x53cb6b–0x53cb70`). When the held sleep level at offset `0x4730` is 100, the dropped state calls `ResumeAfterHeld(true)` itself and keeps its state (`0x53cb50–0x53cb63`). The held state sets that level for a baby picked up asleep and can raise it while the baby is held. `StateMachine::BaseNewState` runs the old state's exit and the new state's entry within the same call (`0x4f7e7f`).

On entry, `BabyStateGimmeSpace` reads whether goal processing is on (`0x53cd29`), clears its resume flag (`0x53cdbd`) and looks for a character that is too close with `AmITooCloseToSprite`. When processing is off it enables automatic looking (`0x53d03b`). In the same update it pops the queue (`0x53d0a7`). The queue is still empty, so the final landing frame stays on screen. Without a too-close character it sets the resume flag and calls `ResumeAfterHeld` once, passing whether processing was off (`0x53d1c5–0x53d1e5`). `ResumeAfterHeld` turns processing back on in that case. Otherwise it sets the current plan step's status to 3 (`0x53dff7–0x53e02f`).

`GoalManager::SetGoalProcessing(true)` checks a byte at offset `0x15c` of the active goal. When it is set, the goal is deleted and the goals are updated at once. When it is clear and a goal is active, the current plan step restarts with status 2 (`0x5acb47–0x5acb8f`). `BabyGoalEmotional` and `BabyGoalIdle` set that byte when they start (`0x545ac3`, `0x546fa5`), so a landing ends either goal instead of resuming it.

With no goal left, `UpdateGoals` calls `GenerateNewGoal` through baby slot `+0x3d8` (`0x5ab230`), which draws the next goal as described under [the goal draw](#the-goal-draw). The chosen plan's first action starts from the landing's end state through the transition rules above. For `BabyGoalBabble` and `BabyGoalLookAroundAtToys` it is the transition from state 3 to state 24 followed by action 2.

The browser reproduces the hand-off update and the draw over the goals whose inputs the page has, as described under [the draw in the browser](#the-draw-in-the-browser). Automatic looking and the too-close test are not modeled.

The [entry playback test](../../tests/babyz/nursery-entry-playback.test.mjs) checks the update after the final landing frame, the cancellation by a second pickup, a landing after an elevated release, the goal draw and the frames it starts. The [authored browser check](../../tests/babyz/check_browser_authored_nursery.py) checks the event timing with Chromium's clock, waits for the event after a mouse and a touch release, and follows a drawn goal's first frames in an enlarged room. The [installation comparison](../../tests/babyz/check_installed_action_scheduler.py) decodes the instructions, virtual slots and script actions cited on this page and in [pickup and landing](poses-and-saves.md#pickup-and-landing), including the registration, vtable and filter of every goal. It skips without `BABYZ_GAME_DIR`. Routines cited only by their start address were read in the decompiled reading aid, and the comparison does not decode them. The preparer's added frames have an [authored test](../../tests/babyz/test_goal_planner.py), run with `python -m unittest tests.babyz.test_goal_planner`.

## The goal draw

### Searching and drawing

`GenerateNewGoal` (VA `0x453c16`) does nothing while the shell byte `0x2b` is set (`0x453c4a`) or baby field `0x5214` is positive (`0x453c82`). `InitBabySprite` clears that field (`0x583e2c`) and `SwitchToNewEnvironment` sets it to `rand2(3, 6)` (`0x58e934`). The routine first searches context 2 for each other baby (`0x4540aa–0x4540c6`). Unless the active goal's byte `0x19` is set (`0x454138–0x454162`), it then searches context 3 with no event and no sprite (`0x45418c–0x4541a8`). `HandleEvents` searches context 0 for an event (`0x531046–0x531062`) and `HandleBiorhythms` context 1 (`0x55ab75–0x55ab91`).

`SearchAndAddGoal` (VA `0x5ad095`) returns at once for an awake baby whose active goal has byte `0x19` set (`0x5ad124–0x5ad15f`). Otherwise it empties the to-do list, calls `SearchGoals` and then `NewAddGoalFromToDoList(false)` (`0x5ad36d–0x5ad395`). `SearchGoals` (VA `0x5ad3a8`) walks the goal registry from index 0 (`0x5ad3fe`, `0x5ad4a1`). It calls each goal's filter through slot `+0xc` (`0x5ad5e2`) and lists the goal only for a nonzero result (`0x5ad5f1`). It computes a personality attitude, then overwrites it with 50 before scaling (`0x5ad716–0x5ad741`), so each weight equals the filter's result. `NewAddGoalFromToDoList` adds the weights (`0x5adb80`) and does nothing for a total below 1 (`0x5adb89`). It draws `rand2(0, total)` (`0x5adb98–0x5adb9a`), where `rand2(lo, hi)` is `lo + (rand() >> 2) % (hi − lo + 1)`, or `lo` when `hi` is not above `lo` (`0x4f9165–0x4f9193`). The walk takes the first goal whose weight is nonzero and at least what remains of the draw, and subtracts the weight of every goal it passes (`0x5adbe5–0x5adbfe`). The draw has `total + 1` values, so the first listed goal takes its weight plus one of them and each later goal its weight.

`AddGoal` makes the drawn goal active. In the same `UpdateGoals` call, `DispatchGoals` (baby slot `+0x3f8`, `0x5ab4b9`) runs the goal's `Execute`, which selects a plan, and `UpdatePlan` (`0x5ab59c`) runs the plan's current step through `DispatchPlans` (baby slot `+0x3fc`, `0x5ae05b`). `SetupGoToStep` runs the step it moves to at once (`0x5ae1d8`). When a step enters a new state during `BabyStateGimmeSpace`'s entry, `BaseNewState` still runs the old state's exit and the new state's entry (`0x4f7ecb–0x4f7f6e`). The whole draw therefore happens in the hand-off update after the final landing frame.

### The registered goals

`RegisterDefaultGoals` (VA `0x5a516a`) registers 41 goals in alphabetical order through `RegisterGoal` (`0x5a481a`). Each constructor passes goal ID 20001 plus the registry index and stores the class vtable at `0x6cde5c + 0x14 × index`. Slot `+0xc` of that vtable is the filter, called as `Filter(character, context, event, priority, sprite, sprite, …)` with nine arguments and returning with `ret 0x24`. A filter that answers puts its priority into the fourth argument and returns a base weight plus attitude terms, multiplied by 1.0 (for example `0x546f2b–0x546f65` in `BabyGoalIdle::Filter`). The attitude terms are `DataValue::Overlap` results with the personality's goal attitudes (`Personality::MatchAttitude`, `0x5b6404` and `0x5b647e`), and only some filters add them.

| Index | Goal | Filter | Contexts it answers | Result in the context 3 search |
| --- | --- | --- | --- | --- |
| 0 | `BabyGoalBabble` | `0x542d00` | 3 (`0x542d82`) | 200 at priority 75 for a baby that is not crying, is awake and lies inside the inset (`0x543179`, `0x54317f`) |
| 1 | `BabyGoalBathtub` | `0x543297` | none | 0 |
| 2 | `BabyGoalBringSpriteToSprite` | `0x543337` | none | 0 |
| 3 | `BabyGoalChangingTable` | `0x54374f` | none | 0, added by the drop onto the changing table instead ([clothing](clothing.md#the-changing-table)) |
| 4 | `BabyGoalChaseSprite` | `0x5437ef` | 0 (`0x54386e`) | 0 |
| 5 | `BabyGoalCry` | `0x543dee` | 3, other contexts at drama urgency 100 (`0x543f2c`) | 500 at priority 99 for a crying baby after a chance draw (`0x543e73`, `0x5442ae`), 0 otherwise |
| 6 | `BabyGoalDropSprite` | `0x544412` | none | 0 |
| 7 | `BabyGoalEat` | `0x5444bc` | 0 (`0x544548`) | 0, see [spoon and hand feeding](feeding.md#spoon-and-hand-feeding) |
| 8 | `BabyGoalEmotional` | `0x545a3c` | none | 0, added by `InitBabySprite` instead |
| 9 | `BabyGoalEnterPlayscene` | `0x54603a` | none | 0 |
| 10 | `BabyGoalFaceToFace` | `0x5460c6` | none | 0 |
| 11 | `BabyGoalFoodFight` | `0x54615e` | none | 0 |
| 12 | `BabyGoalHighchair` | `0x5461f4` | none | 0, added by state 12 instead |
| 13 | `BabyGoalHoardSprites` | `0x546294` | 3 (`0x546316`) | 50 at priority 75 with a development stage of at least 7 in skill 3 and energy of at least 25 (`0x546411–0x54643b`, `0x5467a0`) |
| 14 | `BabyGoalIdle` | `0x546b43` | 3 (`0x546ba5`) | 50 at priority 75 with no sprite (`0x546edb`, `0x546ee1`) |
| 15 | `BabyGoalInCrib` | `0x547017` | none | 0 |
| 16 | `BabyGoalInvestigateSprite` | `0x5470b7` | none | 0 |
| 17 | `BabyGoalLookAroundAtToys` | `0x547292` | 3 (`0x547314`) | 200 at priority 75 on the conditions of `BabyGoalBabble` (`0x54770b`, `0x547711`) |
| 18 | `BabyGoalOnPillow` | `0x547830` | none | 0 |
| 19 | `BabyGoalPause` | `0x5478b9` | none | 0 |
| 20 | `BabyGoalPictureBook` | `0x547c52` | 0 (`0x547cd1`) | 0 |
| 21 | `BabyGoalPlayBlocks` | `0x54818b` | 0 and 3 (`0x548217`, `0x54821d`) | attitude matches for a toy of type 6 that `FindBlockToy` finds (`0x548427`), 0 without one |
| 22 | `BabyGoalPlayMusic` | `0x549254` | 0 and 3 (`0x5492e0`, `0x5492e6`) | 0, because the filter refuses an empty first sprite (`0x5494dd`) |
| 23 | `BabyGoalPlayWithSprite` | `0x549e65` | 0 and 3 (`0x549ef1`, `0x549ef7`) | attitude matches at priority 75 for a toy that `FindPlayToy` finds (`0x54a2a5`) |
| 24 | `BabyGoalPoop` | `0x54bafc` | every context | 500 at priority 99 once the poop countdown has run out (`0x54bb8d`, `0x54bf0a`, `0x54bf10`) |
| 25 | `BabyGoalReactToClothing` | `0x54c02f` | none | 0, added by `EventClothed` instead ([clothing](clothing.md#what-the-baby-does)) |
| 26 | `BabyGoalReactToCursorHeldSprite` | `0x54c0bb` | none | 0, added by the offer test instead ([toys](toys.md#offering-a-toy-to-the-baby)) |
| 27 | `BabyGoalReactToMusic` | `0x54c61d` | 0 (`0x54c69c`) | 0 |
| 28 | `BabyGoalReactToNo` | `0x54cafc` | none | 0 |
| 29 | `BabyGoalReactToSound` | `0x54cbad` | none | 0 |
| 30 | `BabyGoalScreenSaver` | `0x54cc43` | none | 0 |
| 31 | `BabyGoalSitOnCouch` | `0x54cd0d` | none | 0 |
| 32 | `BabyGoalSleep` | `0x54cdad` | 0 and 1 (`0x54ce39`, `0x54ce3f`) | 0 |
| 33 | `BabyGoalSlideDownSlide` | `0x54d7ab` | none | 0 |
| 34 | `BabyGoalSuckleSprite` | `0x54d85f` | 0 (`0x54d8eb`) | 0, see [bottle feeding](feeding.md#bottle-feeding) |
| 35 | `BabyGoalTalkAboutSprite` | `0x54e373` | 0 (`0x54e3ff`) | 0 |
| 36 | `BabyGoalTeachingConversation` | `0x54f01d` | none | 0 |
| 37 | `BabyGoalThrowSpriteAtSprite` | `0x54f499` | 2 (`0x54f500`) | 0 |
| 38 | `BabyGoalTryToStandAndWalk` | `0x550168` | 3 (`0x5501ea`) | 200 at priority 99 with a development stage of at least 4 in skill 0 and a 50 percent draw (`0x5503c9–0x5503eb`, `0x5507e8`, `0x5507ee`) |
| 39 | `BabyGoalWantAndSeekSprite` | `0x55092f` | 0 and 3 (`0x5509b1`, `0x5509b7`) | 100 at priority 99 for a baby that wants something (`0x550aa5`, `0x55105f`, `0x551065`) |
| 40 | `BabyGoalZZZTest` | `0x55169d` | none | 0 |

The 22 filters that answer no context clear the result at their eighth byte and return (`xor eax, eax` at the filter address plus 7). The others read these inputs:

- **Crying stage.** Baby field `0x5490` is −1 for a baby that is not crying. `SetCryingStage` sets it and `InitBabySprite` resets it (`0x5854a3`). `BabyGoalCry` needs a stage (`0x543e73`), and Babble, HoardSprites, LookAroundAtToys, Poop, TryToStandAndWalk and WantAndSeekSprite need −1.
- **Sleep.** `BabySprite::AreWeAsleep` (baby slot `+0x418`) is true in state 26 or 43 with byte `0x760c` set (`0x58e20e–0x58e237`).
- **Inset.** Babble, Cry, LookAroundAtToys, Poop, TryToStandAndWalk and WantAndSeekSprite need the draw rectangle at least 100 pixels inside the left, right and bottom edges of the shell rectangle at `g_ShlGlobals + 0x5c0`. The top edge is not tested (`0x542db9–0x542e29` in `BabyGoalBabble::Filter`, `0x54734b–0x5473b8` in `BabyGoalLookAroundAtToys::Filter`).
- **Care fields.** `AmIOKToDoStuff` (VA `0x560933`) passes energy and fullness above 10, or each at a chance equal to its value, and brain value 3 up to 49, or at a chance of 100 minus it. Of the filters that answer context 3, HoardSprites, PlayBlocks, PlayMusic, PlayWithSprite and TryToStandAndWalk need it. HoardSprites and TryToStandAndWalk also need energy of at least 25, PlayBlocks and PlayMusic at least 15. The fields are those of [care fields in the save](feeding.md#care-fields-in-the-save).
- **Development.** `GetDevelopmentStageForSkill` reads four stages at PetzInfo offset `0x95448` (`0x44a03c`). `InitNewBabySprite` clears them through `InitDevelopment` (`0x58f52c`, `0x449ff8`). `AdvanceDevelopment` raises them only when PetzInfo field `0xc` reaches a threshold of at least 1 (`0x44a16a`). `PetzInfo::StreamOut` saves the stages after the word memory (`0x60135c`).
- **Poop countdown.** PetzInfo field `0x95458` counts updates. Every load sets it to `rand2(2, 30) × 840`, or `rand2(2, 5) × 840` at a 20 percent chance (`0x58c5dc–0x58c657`), `HandleBiorhythms` subtracts 1 each update and stops at 0 (`0x55a4d2–0x55a514`), and `SetDiaperStatus(1)` restarts it at `rand2(30, 90) × 840` (`0x590bee–0x590c03`). `BabyGoalPoop` also needs the active goal's byte `0x15f` clear (`0x54bbc9`) and a diaper status other than 2 (`0x54bbe2`).
- **Room sprites.** `FindBlockToy` matches toy type 6, adjective 2 (`0x595633–0x59565b`). `FindPlayToy` draws a 50 percent chance (`0x595352`) and then matches adjective 0 equal to 6, or adjectives 15, 16, 18 and 31 at most 0 (`0x595371–0x5954ff`). Its search, `GenericFindToyMatch`, was not traced. The empty sprite that a context 3 search passes is a `Sprite_Util` whose 39 adjectives the `AlpoSprite` constructor sets to −1 (`0x63f1b2–0x63f1c1`).
- **Wants and drama.** `BabyGoalWantAndSeekSprite` reads what the baby wants at baby field `0x74cc` (−1 for nothing). With nothing wanted and drama variable 8 at urgency 100, the filter itself calls `SetWhatICurrentlyWant(31, 50)` (`0x550a90–0x550a9c`) when baby field `0x46c8` is below 2,520 and PetzInfo field `0x9547c` below a `rand2(5, 10)` draw, or else at a 10 percent chance. With a want it then needs drama variable 5 at urgency 100 and, in context 3, a draw of at least 50. `DramaVariableToken::GetUrgencyOfOccuring` returns 100 for a variable that never occurred (`0x45377a`).

### After a landing in a fresh Nursery

In the stock first fill the Nursery holds the Red Picture Frame, Rubber Star Ball, Milk Bottle, Intercom, Panda Bear, Pink Rag Doll and Rattle ([first-entry toy placement](nursery.md#first-entry-toy-placement)). In the reference installation's saved room records their toy types are 38, 2, 36, 32, 24, 24 and 45, adjective 0 is 6 for all seven and adjectives 15, 16, 18 and 31 are −1. The reference installation's adopted save holds energy 99, fullness 47, brain values 3 to 8 at 0 and a last meal time of 0. This page takes those as a fresh baby's values. For such a baby `AmIOKToDoStuff` passes without a draw.

| Goal | In a fresh Nursery after a landing | First action |
| --- | --- | --- |
| `BabyGoalBabble` | 200 when the landed baby lies inside the inset | Plan 0, `BabyPlanBabble`, takes `GetNearestActionForCorePose(0)`, which is action 2 from state 3 (`0x568944–0x568957`, `0x5944ba–0x5944c5`). For a turn below 60 units it plays that action through `PlayScript3` in the same update (`0x568ab9–0x568af8`, `0x568b79–0x568b88`). It also maps one of 22 phonemes, drawn at random, to a vocalization (`0x568976–0x5689ea`). |
| `BabyGoalIdle` | 50 | Plan 21 plays action 10 through `PlayScript3`. Action 10 is a metascript: `cueCode1(23)`, `playAction2(11, 1)`, `playActionStore2(9, 1)` and `playActionRecall2(9, rand2(1, 2))`. Action 11 looks at the user or a random point and sets head targets. Action 9, defined with the same four scripts in the master and child scripts, repeats action 11 and, by script, action 15 or entry action 2, 1 or 3 `rand2(1, 3)` times. At a 30 percent chance it adds action 12 and an entry action played twice. |
| `BabyGoalLookAroundAtToys` | 200 when the landed baby lies inside the inset | Plan 19 calls `LookAroundAtToys1(2)` for a turn below 60 units (`0x56f074–0x56f0b3`, `0x56f114–0x56f11e`). That routine stores action 2 at baby field `0x5420`, resets the queue and enters state 28 (`0x52c455–0x52c472`). The state's entry lists the room's toys with `GetAllToys` and pushes action 2 (`0x53d2ac–0x53d2fa`), then turns the head toward the first toy with `SetHeadTracking`. |
| `BabyGoalPlayWithSprite` | Personality attitude matches whenever `FindPlayToy` finds one of the seven toys, which both of its matches allow | Plan 38, 23, 27 or 41, depending on the toy (`0x54b0b9–0x54b187`). |
| `BabyGoalWantAndSeekSprite` | 100 at a 50 percent draw once the filter has set a want | Plan 43 (`0x55117e`). |
| `BabyGoalPoop` | 500, but only after the countdown of at least 1,680 updates from the load has run out | Plan 28 (`0x54bfde`). |

The other goals have no weight. Babble, Idle and LookAroundAtToys end when goal processing resumes, because their `Execute` sets byte `0x15c` (`0x543243`, `0x546fa5`, `0x5477d5`). HoardSprites and TryToStandAndWalk need development stages that a fresh baby does not have: `InitNewBabySprite` leaves them at 0, and the adopted save holds 0 in PetzInfo field `0xc`, at file offset `0x443`. PlayBlocks finds no toy of type 6 and PlayMusic refuses the empty sprite. Cry needs a crying stage, and the held, dropped and GimmeSpace states do not call `SetCryingStage` (baby slot `+0x878`).

Babble and LookAroundAtToys therefore start the same frames. Babble's `PlayScript3` and the entry of state 28 both push action 2 through `PushScript`. Its start state 24 differs from the landing's end state 3, so `PushStoredAction` puts transition action 286 first. Action 286 moves from state 3 to state 24 through frames 5485–5489, and action 2 plays frames 5691–5709 in three of its scripts and 5672–5690 in the fourth. The suppression flag of the dropped state no longer applies, because pushing action 20 cleared it (`0x4d8e6e`). The state the goal enters, 31 (`BabyStateMetascript`) for Babble or 28 for LookAroundAtToys, pops the queue during its entry (`0x539883`, `0x53d3bd`). Frame 5485 is therefore shown in the hand-off update, and every later update shows one more frame.

### The draw in the browser

Thirty milliseconds after the final landing frame, [entry playback](../../web/babyz/entry-playback.mjs) draws the next goal over `BabyGoalBabble` (200), `BabyGoalIdle` (50) and `BabyGoalLookAroundAtToys` (200), in registry order and with the native walk. The page has one baby that entered through `InitBabySprite`. That routine clears field `0x5214`, and without another baby the context 2 search adds nothing. The page treats the shell byte `0x2b`, whose meaning is not established, as clear. The page never cries or sleeps, so the crying and sleep tests always pass. Babble and LookAroundAtToys take part only when the displayed frame's rectangle lies inside the inset. The page measures that rectangle as the visible balls plus five pixels, as its frame height does, and uses the prepared room as the shell rectangle, as the room generators do. The draw takes the page's usual browser-generated 15-bit random word. The page dispatches a `babyz-resume-after-held` event whose `detail.goal` names the drawn goal: `babble`, `idle` or `lookAroundAtToys`.

For Babble and LookAroundAtToys the page shows the frames that the [preparer](../../tools/babyz/entry_animation.py) adds after the landing. They are the frames of the transition the loaded table keeps for states 3 and 24, action 286 in the stock script, followed by the first script of action 2, frames 5691–5709. The first frame appears in the hand-off update, one frame follows every 30 ms and the last frame stays. With reduced motion the last frame appears at once. Picking the baby up during these frames stops them and starts pickup action 17 as from the landing, because `GetNearestActionForCorePose` sends states 3, 6 and 24 to the same case (`0x59450b`, `0x59450e`, `0x594520`, `0x5944ad–0x5944b3`). For the idle goal the final landing pose stays. Where the pose view holds the reach, the frames play from the baby's script queue, one per update, and the baby stays on the floor to take a toy that the hand offers ([the offer and the reach on the pages](toys.md#the-offer-and-the-reach-on-the-pages)).

These deviations follow from inputs the page does not have:

- `BabyGoalPlayWithSprite`, `BabyGoalWantAndSeekSprite` and `BabyGoalPoop` are left out of the sum. The page has no personality attitudes, no wants or drama variables, and no poop countdown or diaper state. In the original these goals can also follow a landing, so the page draws Babble, Idle and LookAroundAtToys more often than the original does, and never starts playing with a toy, seeking a wanted thing or pooping after a landing. What the play goal does is traced in [playing with the toy](toys.md#playing-with-the-toy).
- `BabyGoalHoardSprites` and `BabyGoalTryToStandAndWalk` are left out because the page has no development stages. For a fresh baby they have no weight, so the draw matches. A saved older baby can have them.
- The page always shows the first script of action 2, where the original takes a script from `ScriptRand`.
- The page skips the turn test of plans 0 and 19. With the page's entry turn of 0 the test passes. Any entry turn from −32 to 32 would pass too, if the pickup and landing actions keep the turn.
- The babble vocalization and LookAroundAtToys' head tracking are not played, and the page stops after action 2. In the original Babble repeats its action and LookAroundAtToys looks at the next toy and repeats action 2 before the goal ends.
- The idle goal's action 10 needs `playAction2`, `playActionStore2`, `playActionRecall2`, `startBlockLoop1`, `startBlockChance1`, `lookAtUser0`, `lookAtRandomPtEyes0`, `setFudgerTarget2` and `cueCode1`, action 9 and the frames of actions 15, 1, 2 and 3 with their transitions from state 3. The page interprets none of these, so it keeps the final landing pose when the idle goal is drawn.

## Fresh entry

`InitBabySprite` turns goal processing on (`0x585b2b`). On the adopted-index branch it pushes the entry action (`0x58629c`) and adds goal 8, `BabyGoalEmotional`, at priority 99 with a follow-up action (`0x5862a2–0x58633e`). Index 1 uses entry action 1 with follow-up 696, index 2 uses action 3 with follow-up 697, and the other indices use action 2 with follow-up 73 (`0x58606c–0x586189`). The emotional goal selects plan 10, `BabyPlanEmotional` (`0x545aeb`). Its first step tests whether the baby's turn is below 60 units (`0x56bfac–0x56bfcb`) and then moves to the step that calls `PlayScript3` with the follow-up (`0x56bfd1–0x56bfeb`, `0x56c08e`). For a larger turn it first starts `LocomoteToSprite` toward the cursor and looks at the user (`BabyPlanEmotional::Execute`, `0x56bed8`). Whether that test reads the entry turn drawn by `InitBabySprite` was not traced. `PlayScript3` calls `ResetStack(0, 5)`, which keeps the rest of the current action and drops later entries (`0x52cdfa–0x52ce06`, `0x4d4aad–0x4d4ab6`). It appends the follow-up and enters state 31, `BabyStateMetascript` (`0x52cf86–0x52cf91`). The entry action therefore finishes before its follow-up starts.

Actions 73, 696 and 697 each have three scripts in the wildcard state 0. The first looks at the user, repeats the entry action `rand2(0, 2)` times, plays vocal action 66 and plays the entry action once more. The other two add layered vocal action 25 and another action before the final one, such as action 46 or 390 for follow-up 73. The browser plays the entry action once and holds its last frame. The follow-up needs the queued script commands, layered vocal actions and transitions, which are not implemented.

A baby that arrives with the player from another room does not take this entry. It comes in through goal 9, `BabyGoalEnterPlayscene`, and plan 11, `BabyPlanEnterPlayscene`, as [Travel between the Babyz rooms](travel.md#arriving) describes.

## Not established

- The personality attitudes behind `BabyGoalPlayWithSprite` and `BabyGoalPlayBlocks`, which toy `GenericFindToyMatch` returns and how `FindPlayToy` combines its four adjective tests.
- Whether `Sprite_Util::InitUtil` changes the empty sprite's adjectives after the constructor sets them to −1.
- What concept 31 is, what baby field `0x46c8` and PetzInfo field `0x9547c` count, and how drama variables 5 and 8 change during play.
- Where a fresh baby's development stages sit in its save. That they are 0 is inferred from `InitNewBabySprite`, not read from the file.
- Whether the pickup, held and landing actions change the baby's turn, which plans 0 and 19 test before starting action 2.
- How the queue runs nested `playAction2` commands, and therefore the frames that the idle goal's action 10 and the entry follow-ups start.
- The plans of Babble, LookAroundAtToys and the idle goal after their first action, and how long each goal lasts.
- The entry follow-up actions and a random entry variant in the playable Nursery.
- A comparison of these sequences with a recorded original session.
