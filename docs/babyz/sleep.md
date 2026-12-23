# Sleep and the Nursery's crib

The player puts the baby to bed by letting it go above the Nursery's crib, and lifts it out again with the hand. This page traces how `Babyz.exe` takes a baby into the crib, how a baby in its crib falls asleep and wakes, what sleep changes in its energy, how the hand holds a sleeping baby and rocks a tired one to sleep, how a baby sleeps on the floor, and how a baby in its crib stays behind when the player leaves the Nursery. It then describes how the prepared Nursery and house pages play it and what they leave out. Addresses are virtual addresses in the fingerprinted `Babyz.exe`, or RVAs in the named room or toy module. These findings come from reading the installed files.

## Putting the baby to bed

**The crib's ledges.** `Area_Nursery::RealInitArea` (Nursery module RVA `0x18c0`) appends three tall ledges to the area's table and couch list at offset `0x790` (RVA `0x1a29–0x1c58`). Each keeps its bounds, a sit point, a turn, action 20 and goal 15, `BabyGoalInCrib`:

| Ledge | Bounds | Sit point | Turn |
| --- | --- | --- | --- |
| 0 | (715, 0)–(880, 250) | (785, 285) | 2 |
| 1 | (595, 0)–(790, 250) | (675, 285) | −7 |
| 2 | (785, 0)–(980, 250) | (900, 285) | 7 |

The routine first adds two other rectangles, (158, 251)–(359, 271) and (360, 259)–(525, 279), to the list at offset `0x784`, which this trace did not follow.

**The release.** When the hand lets the baby go, `BabyStateHeld::Execute` (VA `0x539c4c`) tests for a high chair first ([getting the baby into a high chair](feeding.md#getting-the-baby-into-a-high-chair)) and then calls `GetTableCouchNearby` (VA `0x592a56`, called at `0x53aad9–0x53aaee`). That routine takes the current area's table and couch list through the area's slot `+0x60` and the position of ball 70, universal ball 17 (`0x592abb–0x592b10`). It returns the first ledge that is not taken (byte `+0x3e`), whose bounds hold ball 70, left and top edges included, and whose bounds lie inside the shell rectangle (`0x592b3f–0x592c80`). A ledge found starts state 14, `BabyStateDroppedOntoTableCouch` (`0x53aba1–0x53abab`).

**State 14** (VA `0x5c3363`). Its entry resets the queue with `ResetStack(2, 5)`, suppresses the next automatic transition and pushes the ledge's action, 20, which plays from the held state 6 to the sitting state 3 (`0x5c33c0–0x5c3557`). It marks the ledge as taken and sets up a glide of ball 70 from where it is to the ledge's sit point, of 25 updates for action 20 or 15 for action 431. `HandleMiscEnvironment` moves the baby along the glide as it moves a falling baby ([pickup and landing](poses-and-saves.md#pickup-and-landing)), and `BabySprite::RunUpdate` runs it before the state, so each update takes the glide's step first (VA `0x588098`, `0x5881df`). Action 20 has 26 frames, so the glide ends with the action.

In the Nursery each update of state 14 ties the baby to the area's crib sprite, kept at field `0xa50`, with order 0 (`0x5c3656–0x5c372c`). `Host::FixZFixes` then moves a baby drawn after the crib sprite to the crib sprite's place, just before it (order 0 at VA `0x5e6f52`), so the crib's front covers the baby. When the glide's count reaches 20, five updates before its end, the crib plays slot `rand() % 7` of its sound list at volume 100 (`0x5c372c–0x5c3778`). The crib sprite takes the list `\Art\Sprites\Area\Nursery\Sounds_Area_Nursery_Crib.txt` (Nursery module RVA `0x22e8–0x230c`), whose slots 0 to 6 are `crib1.wav` to `crib7.wav`. The update that finds action 20 finished adds the ledge's goal at priority 100 and resumes the planner (`0x5c3931–0x5c395f`, `0x5c39c2–0x5c3a1f`, `0x5c3b01`). Goal 15 starts plan 17, which calls `InCrib0`, and `InCrib0` keeps the rest of the current action with `ResetStack(0, 5)` and enters state 26, `BabyStateInCrib` (VA `0x54706a`, `0x56e62d`, `0x52c24b`).

## In the crib

**Entry.** `BabyStateInCrib::Execute` (VA `0x5c7fff`) lets the baby stay behind when the player leaves (`SetCanBeLeftInCurrentArea(true)`), gives it status 2, awake, in the cursor's crib list and pushes action 577 (`0x5c8056–0x5c8136`). It clears the asleep byte `0x760c`, the byte `0x760d` and the sleepy byte `0x760e`, the update count at `0x7564` and the wish to get out at `0x7568`. It then keeps `rand2(60, 120)`, the seconds the baby waits before it wants out, at `0x7620`. `CursorSprite::SetBabyInCribList` keeps the status, `time()` and a next look of 0 in the baby's entry of the list (VA `0x5ddbbe`, `0x5ddc4f–0x5ddca0`).

**Each update** (from `0x5c81a8`) the state counts. When the cursor's list holds another status than the baby's, as it can after [the player was away](#the-crib-and-travel), the baby takes it up after `ResetStack(2, 5)` without a transition (`0x5c81db–0x5c8469`):

- Status 1, asleep: the asleep byte is set, the energy is set to 20, and the action is 575 at a 50 percent chance and 574 otherwise.
- Status 2 or 3: the asleep byte is cleared, status 3 sets the wish to get out, the energy is set to 75, and the action is 628 for status 3 and 577 for status 2.

In the Nursery the state ties the baby to the crib sprite as state 14 does (`0x5c85b5–0x5c8770`). It then pops the queue and runs `HandleSleepCues` with the ledge's turn (`0x5c8770–0x5c87c5`).

**The turn in the crib.** Each update aims the baby at the turn in field `0x7618` with an aim rate of 400 (`0x5c850d–0x5c854d`), which the entry sets to the ledge's turn (`0x5c80f7`). Cue 0 changes it as the baby lies down and wakes ([falling asleep and waking](#falling-asleep-and-waking)). A baby that takes up the status asleep from the list turns at once to `rand2(25, 35)` (`0x5c827b–0x5c8296`, `0x5c8305–0x5c831e`). The state first sets byte `0x760d` when a percent draw is below 0, which it never is (`0x5c822d–0x5c8248`), and a set byte would give `rand2(−50, −35)` ([a sleeping baby never takes its third sleep pose](bugs/original/a-sleeping-baby-never-takes-its-third-sleep-pose.md)). A baby that takes up another status turns at once to the ledge's turn (`0x5c8408`). An asleep baby turns its head ahead in each update (`0x5c84a0`).

**At a completed action** (`0x5c87c5–0x5c8ab5`):

1. While the baby is not sleepy, and while it is asleep, the sleepy test runs: a baby is sleepy below energy 25, or below 50 at a chance of (100 − energy) / 4 percent, truncated (`0x5c8820–0x5c886a`).
2. A baby asleep or sleepy has status 1. `HandleSleepScripts(sleepy)` gives its next action, and when it returns false the action is 577. The update count and the wish to get out start again.
3. An awake baby that does not want out has status 2 and action 577. It comes to want out when its update count passes 14 times its wait, or when its last cry was less than 30 seconds ago. `GetSecondsSinceFrame` divides the shell's updates since the cry, kept at `0x51b0`, by 14 (VA `0x5d69f0`, `0x5c8912–0x5c89b1`).
4. A baby that wants out has status 3 (`0x5c89b1–0x5c8ab5`). Action 577 becomes 628, the crying action, at a 75 percent chance, and the state keeps the shell's update count at `0x51b0` as the time of the cry. Action 628 goes back to 577 at a 20 percent chance.
5. An awake baby then takes a new emotion (from `0x5c8ab5`). With the crying action it is 2 or 1, at equal chances, of strength `rand2(1, 30)`. With any other it is 0 of strength `rand2(1, 100)`, at a 75 percent chance ([the emotions](live-drawing.md#the-emotions)).

The state pushes the action and pops it in the same update (`0x5c8da7–0x5c8ddf`).

**Where the baby lies** (`0x5c8ddf–0x5c90e1`). After each pop an awake baby, or one whose status just changed, is moved so that ball 70 lies on the ledge's sit point. An asleep baby is left where its frames put it. On an update whose shell count at `0x67c` is a multiple of 14, an asleep baby whose ball 70 lies more than 10 pixels from the sit point, the length rounded half away from zero, glides back there in 25 updates.

**The actions.** The state and `HandleSleepScripts` push these metascripts.

| Metascript | Plays |
| --- | --- |
| 577 | All six scripts start with a look (578). Three then sit with action 2 `rand2(3, 8)` times. The others play 46, 64 or 390, then sit `rand2(1, 2)` times. |
| 628 | Each of the five scripts cries through 630, layered vocal action 112 or 113. The first three then sit `rand2(2, 4)` times. The fourth plays 294 that many times and the last plays 535 once. The first, second and fourth look at the player before crying and the third looks elsewhere. |
| 566 | action 2 `rand2(2, 4)` and `rand2(1, 2)` times, then at a 50 percent chance 12, a look, the yawn 493 and action 2 `rand2(1, 2)` times |
| 572 | action 2 `rand2(1, 2)` times, 12, the yawn 493, action 2 `rand2(1, 2)` times and `rand2(2, 4)` times |
| 574 | the sleep on the back, 476, `rand2(2, 5)` times, then at a 20 percent chance the stir 492 |
| 575 | the sleep on the tummy, 485, `rand2(2, 5)` times, then at a 20 percent chance the stir 486 |
| 576 | 489 `rand2(2, 5)` times, then at a 20 percent chance 490 |
| 573 | the stretch 356 `rand2(1, 2)` times, the crawl 483 and the stretch `rand2(1, 2)` times |

Action 2 sits in state 24 and the yawn plays in state 3. Action 568 lies down on the back from state 3 to 23, and 570 on the tummy from 3 to 27. The back's sleep and stir play in state 49 and the tummy's in state 50. Action 569 wakes from 23 to 4, 571 from 27 to 3, and the stretch and the crawl play in state 27. The transitions the table keeps between these states are 286 and 287 between 3 and 24, 475 and 477 between 23 and 49, 484 and 487 between 27 and 50, and 6 from 4 to 3. Actions 568 and 570 play slots 2445–2448 or 2449–2451 at a 50 percent chance, as the held baby's scuffle does, and 571 plays layered action 109 or 110 at a 50 percent chance. The sleeps 476 and 485 carry cue 9 after their first frame.

## Falling asleep and waking

`BabySprite::HandleSleepScripts(sleepy)` (VA `0x53e9c8`) runs at a completed action of states 26 and 43. It first reads the energy, brain value 0.

- Asleep, the baby gains two points of energy, up to 100 (`0x53ea16–0x53ea93`).
- Awake, it moves on along the sleep (`0x53eaaa–0x53ebe6`). Action 566 goes on to lie on the back, 568, at a 66 percent chance, and on the tummy, 570, otherwise. 568 goes on to the back's sleep, 574, and 570 to the tummy's, 575, and either sets the asleep byte. A wake, 569 or 571, goes on to 572. After 572 the routine returns false. Any other action becomes 566 for a sleepy baby and stays as it is otherwise.
- Asleep, a baby whose energy before the gain is above 95, or above 85 at a 10 percent chance, wakes (`0x53ebe6–0x53ec53`). On the tummy, after 575, it pushes 573 and goes on to 571, and on the back to 569. The asleep byte is cleared.
- Some steps also give the baby emotion 10 or 11, which show on its face ([what gives the baby an emotion](live-drawing.md#what-gives-the-baby-an-emotion)).

`HandleSleepCues` (VA `0x53e64d`) runs after each pop of states 26 and 43. Cue 0 gives the turn of the body, field `0x7618`: `rand2(25, 35)` as the baby lies down with action 568 or 570, and as it wakes with 569 or 571 the turn that the state passes, the ledge's in the crib and 0 on the floor. The crib's state aims the baby at it in each update, and the floor's does not. The second frame of both sleep actions, 476 on the back and 485 on the tummy, carries cue 9.

**Snoring.** Cue 9 starts a snore on a 10 percent draw while the baby is quiet. When this draw fails, or when the baby is already snoring, the game makes a 5 percent stop draw (`0x53e8fc–0x53e96d`). During a snore the baby takes a breath in, then one out, alternating at each new cue. The phase at `0x7624` advances even when another vocalization is waiting. The game clears it on entry into the crib, on taking up the asleep status after a return and on entry into floor sleep (`0x5c8100`, `0x5c829f`, `0x564c1c`).

The two phases request sound types 16 and 17 with drama variable 1 (`0x53e96d–0x53e9b2`). `RequestBabyVocalization` keeps a pending voice if there is one. Otherwise its jump table at `0x434ee4` selects actions 616 and 617. Each has two scripts that play only a sound, adding no frames. For the breath in the first script plays one of slots 323 to 325 and the second plays one of 326 to 328. For the breath out these are 329 to 331 and 332 to 334. All three child sound lists name `snorein1` through `snorein6` and `snoreout1` through `snoreout6` there.

In the crib a baby therefore falls asleep at the first completed action at which it is sleepy. It sits on with 566, lies down with 568 or 570 and sleeps with 574 or 575, and each completed sleep action adds two to its energy until it wakes. The next completed action after a wake finds it no longer sleepy, so state 26 gives it action 577, and 572 does not play in the crib. Without the drift, a baby that falls asleep at energy 20 wakes at its 39th completed sleep action, or from the 34th at the 10 percent chance. Each is 2 to 5 sleeps of 21 or 22 frames. Meanwhile the drift of [care fields in the save](feeding.md#care-fields-in-the-save) lowers the energy by one point about every 30.6 seconds.

Energy is the only care field these routines read. None of them reads fullness, the diaper, the Nursery's windows, the mobile, music or the time of day. As far as this trace goes, nothing but the energy, the hand and the cursor's crib list ends a baby's sleep in its crib.

### Waking on the tummy

Action 573 stretches, plays one of two crawls in state 27 and stretches again. Action 483's first script plays frames 103–139 and the second plays 140–174. Cue 24 falls on frames 109, 124 and 134 in the first, and 146, 156 and 166 in the second. The [script queue](autonomous-play.md#the-script-queue) chooses the crawl separately from the stretch counts.

Action 571 then plays frames 7404–7443. After 7424 it issues cue 0, draws a 50 percent chance for layered action 109 and otherwise takes 110, then issues cue 24. Frame 7425 therefore carries both cues. The gesture plays over the body motion. Each CU gesture has six scripts. The first of 109 plays slot 188 one update after it starts and the first of 110 plays slot 335 two updates after it starts. The other scripts have their own poses and sound offsets.

## What sleep changes

Sleep changes one care field, the energy, brain value 0 of the save ([care fields in the save](feeding.md#care-fields-in-the-save)):

| When | Energy |
| --- | --- |
| A completed action asleep, in the crib or on the floor | 2 more, up to 100 (`HandleSleepScripts`, `0x53ea16–0x53ea93`) |
| A completed held action of a baby sleeping in the hand | 1 more, up to 100 (`BabyStateHeld`, `0x53baf9–0x53bb98`) |
| The crib list's asleep status taken up on the player's return | set to 20 (`0x5c8332`) |
| The crib list's awake or crying status taken up on the player's return | set to 75 (`0x5c841c`) |

`XBrain::SetVal` keeps the value from 0 to 100. Waking changes nothing, and these routines change no other care field.

## Lifting the baby out

A press on a baby in its crib or asleep on the floor starts state 24, `BabyStateHeld`, as any pickup does ([pickup and landing](poses-and-saves.md#pickup-and-landing)). Its entry frees the ledge the baby lay on (VA `0x53a0e5`). The pickup is the action `GetNearestActionForCorePose(1)` gives the script state the baby is in (VA `0x5942ad`, dispatch at `0x5942bc–0x5942ed`, cases at `0x5944d2`): action 290 in states 23, 26, 48, 49, 51 and 61, action 429 in states 27, 41, 50 and 58, action 18 in states 4, 5 and others, action 442 in the high chair's states 42 to 46, and action 17 in states 3, 6, 24 and 62.

**The held sleep level.** The entry sets the level at `0x4730` to 100 for a baby lifted asleep from state 43 or 26, which sleeps on in the hand, and to 0 for any other, and the shake count at `0x7628` to 0 (`0x53a328–0x53a388`, `0x53a3f8`).

**Each update** the shake count runs down to 0 (`0x53a711–0x53a7cc`). At 0, for a baby that does not cry (its crying stage at `0x5490` is −1) and whose brain value 3, the sickness ([the sickness](illness.md#the-sickness)), is below 20 (`GetBabyBiorhythm2(3)`), the test runs at once below level 50 and at a 10 percent chance otherwise. A hand that moved more than 100 pixels since the last update, the length rounded, starts the count at 35 (`0x53a894–0x53a960`). At level 100 this wakes the baby and requests a surprised sound, type 18, action 111, slots 345–352. An already awake baby asks for the slide's “whee”, type 19, action 681, slots 2452–2473 (`0x434e98–0x434eb3`).

**At a completed action** the state pushes the next held action (`0x53b840–0x53b951`):

- Moving, action 598 in state 6 while the shake count runs. Otherwise, for a baby at level 100, action 669 from state 6 and 640 from state 62, and action 67 for any other. These three rock the baby, and a moving baby also gets `IncrementSoothed` at a 75 percent chance.
- Still, action 638 at level 100 and 19 otherwise.

An action that starts in the other of states 6 and 62 plays behind the transition 637 or 639. The state then changes the level (`0x53b951–0x53bc96`). The tiredness is 100 less the energy, and at least 20 while the hand rocks the baby. A baby below energy 25 is at level 70 at least. Below level 100 a baby that does not cry rises by 10 at a chance of half the tiredness in percent, and at 100 it sleeps (`DoHeldAsleepPose`). At level 100 the baby gains one point of energy, up to 100. A 30 percent draw requests one snoring breath (`0x53bb98–0x53bbf0`). A fresh 50 percent draw picks type 16, breathing in, or type 17, breathing out, so the same breath may repeat. Only if the 30 percent draw fails does the baby have a 10 percent chance to wake. A tired baby held in the hand therefore falls asleep within a few completed actions, and rocking keeps a chance of at least 10 percent for a rested one.

**Letting go.** The release tests the high chair and then the crib's ledges, whatever the level, as under [putting the baby to bed](#putting-the-baby-to-bed). Otherwise `BabyStateDropped` (VA `0x53bda0`) takes the baby:

- High above the floor, a baby at level 100 falls with action 638 and any other with 19 (`0x53bf38–0x53bf90`), and the fall lands with action 20 (`0x53c9ca–0x53ca07`).
- Near the floor, a baby at level 100 plays action 641, from state 62 to 50, and gets goal 32, `BabyGoalSleep`, at priority 99 with 1 as the token's value (`0x53c256–0x53c2fc`). Any other lands with action 20.
- When the landing ends, a baby at level 100 resumes the planner through `ResumeAfterHeld`, and any other enters state 19 (`0x53cb4d–0x53cb75`).

## Sleeping on the floor

A tired baby can sit down, yawn and fall asleep without being picked up. On the floor or a pillow, the [biorhythm check](autonomous-play.md#poop-on-the-pages) searches context 1 every 141 updates with no event and two empty sprites (`0x55ab64–0x55ab91`). `BabyGoalSleep::Filter` (VA `0x54cdad`) takes part if the baby's rectangle is at least 100 pixels inside the left, right and bottom edges and shell field `+0x30` is set. Two empty sprites skip the attitude and Soft tests (`0x54ce39–0x54d384`).

- Below energy 10, sleep has weight 250 and priority 99. It can interrupt a babble.
- From 10 through 29, sleep has weight 25 and priority 75. It can interrupt a babble at the same priority under the [goal manager's priority rules](autonomous-play.md).
- At 30 or above, sleep has no weight (`0x54d617–0x54d6f7`).

**On a pillow.** An awake baby [sitting on the White or Blue Pillow](toys.md#the-white-and-blue-pillow) can start the same nap. Below 10 energy the nap can interrupt the sit at priority 99. At 10 through 29 it waits for the sit to end. A baby already asleep when put down skips the sit and goes straight to sleep on the pillow (`0x5ca763`, `0x5ca8a9`).

**Seeing a soft toy.** A baby [looking around](autonomous-play.md#lookaroundattoys) or [finding a wanted toy](autonomous-play.md#asking-for-the-player-or-looking-for-a-toy) can send itself event 21 with that toy first and the empty sprite second. Sleep can join the draw with ordinary play. The baby settles where it is. A glance that names the cursor second cannot start sleep. A [pillow landing](toys.md#the-white-and-blue-pillow) has its own goals.

After the container check, a baby whose saved trait 5 exceeds 50 can [pass up the toy](autonomous-play.md#finicky-toy-choices). This check comes before the filter requires Soft (adjective 23) of at least 75 and an empty second sprite (`0x54d093–0x54d384`). A third of the [match to that toy](autonomous-play.md#how-the-baby-weighs-play) adds to the weight before the energy multiplier (`0x54d1f0–0x54d24f`, `0x54d6c6–0x54d6f7`). At a neutral attitude the match of 51 adds 17, giving 420 below energy 10 and 42 from 10 to 29.

- The White and Blue Pillows set Soft to 90–100 (toy module RVA `0x1378`). So do the Teddy Bear, Panda Bear, Clown Doll and both Rag Dolls (`0x1258`). The Big Teddy Bear leaves Soft unset.
- The Sponge, Rag and Towel set it to 80–90 (RVAs `0x12f8`, `0x13b7`, `0x13b8`). The Dogz and Catz Plush only reach 55–65.

The search gives goal 32 a sleepy value of 0. The baby finishes the current action, sits with action 2 and moves on to [falling asleep](#falling-asleep-and-waking) with action 566. It can lie on its back or tummy. A baby put down already asleep gets the value 1 and goes straight to tummy sleep.

Goal 32 starts plan 35 with the token's value (VA `0x54d752`), which `BabyPlanSleep::Execute` makes the sleepy byte before it calls `Sleep0` (VA `0x575fcf–0x575ff2`). `Sleep0` keeps the rest of the current action with `ResetStack(0, 5)` and enters state 43, `BabyStateSleep` (VA `0x52d0c6`). Its entry (VA `0x5649c3`) gives a sleepy baby action 575 and pushes the tummy's sleep, 485 (`0x564a0f–0x564a4f`), and gives any other action 2. The asleep byte takes the sleepy byte (`0x564bd8–0x564c26`). Each update pops and runs `HandleSleepCues`, and at a completed action `HandleSleepScripts(true)` gives the next action, which the state pushes and pops (`0x564d11–0x564da6`). Its false ends the plan step with status 3. A baby put down asleep on the floor therefore sleeps there on its tummy and, once rested, stretches, crawls, gets up with 571, sits up with a yawn in 572 and goes back to the planner.

A baby put down on a pillow keeps the pillow as its target, whether awake or already sleeping (`0x5ca744–0x5ca774`, `0x5ca88a–0x5ca8ba`). Finishing a sit or nap with a target makes a [reward draw](autonomous-play.md#chasing-a-flying-sprite) before the next activity (`0x56f757`, `0x576031`). An interrupted sit or a nap on the floor without a target skips that draw.

**Waking a baby by touch.** Press beside the baby and [stroke it](autonomous-play.md#tickling) to interrupt a yawn or wake it from a floor nap. A baby put down asleep can respond once it finishes landing. A direct press on the baby still picks it up. In the crib, goal 15 at priority 100 keeps a stroke from interrupting sleep.

The sleeping landing adds goal 32 at priority 99 (`0x53c2e6`). When action 641 finishes, `ResumeAfterHeld(true)` turns goal processing back on (`0x53cb4d`, `0x53dff7–0x53e014`). It stays on in state 43. A tickle switches to state 49, so [the baby wakes](bugs/port/waking-a-baby-on-the-floor.md) without playing the usual stretch. When the hand stops, the planner chooses what to do next.

## The crib and travel

A baby in its crib stays behind when the player leaves the Nursery, because `BabyStateInCrib` gave it the permission that `Area::RealExitArea` and `Area::MoveChrz` test ([leaving a room](travel.md#leaving-a-room)). While the area is not the Nursery, `CursorSprite::RunUpdate` (VA `0x5dccea`) looks at the crib list each update (`0x5dcd0e–0x5dcd5a`):

- It looks at an entry more than 20 updates after its last look, at a 5 percent chance, and keeps the update as the look's (`0x5dcf39–0x5dcff7`).
- Asleep, status 1: at a second 5 percent chance, once more than `rand2(10, 20)` minutes have passed since the status was set, the baby is crying, status 3, at a 75 percent chance, and awake otherwise (`0x5dd043–0x5dd14b`). The minutes are `difftime`'s seconds divided by 60.0.
- Awake, status 2: in the same way after more than `rand2(5, 10)` minutes, crying at a 50 percent chance and asleep otherwise (`0x5dd19e–0x5dd2ad`).
- Crying: asleep at a 1 percent chance (`0x5dd300–0x5dd367`).
- A change puts the next look 50 updates later.
- With [an Intercom in each room](#the-intercom), the cursor plays the baby's current status before the chance to change it.

Back in the Nursery, the next update of state 26 takes up the list's status, as described under [in the crib](#in-the-crib).

**Starting again.** The crib list belongs to the cursor for the current game. Its constructor starts the array at `+0x4574` with a null pointer and a count of zero (`0x5dcb10`). `SetBabyInCribList` fills in the status, time and next check (`0x5ddc4f`). `InitBabySprite` clears the baby's own crib status at `+0x522c` (`0x583f02`). `AreWeAsleep` requires state 26 or 43 and the asleep byte at `+0x760c` (`0x58e20e–0x58e241`). The [baby's save](save-layout.md) keeps its energy. The game keeps [the last room](travel.md#the-start-room) separately under `Oberon's Area`. On a fresh start the baby enters that room awake, even if it was asleep in the Nursery when the player left.

While the baby stays behind, the pose viewer still lets you inspect a frame with the slider. Play entry waits until you return so a second playback cannot take over the crib update. The [house](travel.md) keeps checking the baby's status even while the Nursery toys are still.

### The Intercom

Leave an Intercom out in the Nursery, put the baby in its crib and go to the Clothes Closet. Take a second Intercom from the [medicine cabinet](rooms.md#the-medicine-cabinet) to hear the baby. Put that one back to stop listening.

The Intercom sets adjective 2 to 32 (`Intercom.toy` RVA `0x1993`, also VA `0x62f923`). On leaving the Nursery the room looks for this kind of sprite. If it finds one outside the Case, it sets the cursor's byte `+0x4571` (`Nursery.env` RVAs `0x261b`, `0x26ca`, `0x277c–0x27b8`, also VA `0x68df51–0x68e0ab`). The cursor starts with this byte clear and the Nursery clears it on return (`0x5dcccc`, Nursery RVA `0x25d7`). The cursor's update reads the byte at `+0xa21` from its secondary pointer, which starts `0x3b50` bytes into the cursor. It also checks for the same kind of sprite in the current room (`0x5dcdea–0x5dcee7`).

When both are present, each successful check of the crib list plays one recording from `SOUNDS_CURSOR` in `BabyzRez.dll`. The index is the first slot plus `(rand() >> 2) % count`. These recordings are separate from the baby's own voice.

| Status | Slots | Recordings | Draw |
| --- | --- | --- | --- |
| Awake | 18–31 | `int_giggle`, `int_idle` | `0x5dd164` |
| Asleep | 32–43 | `int_snorein`, `int_snoreout` | `0x5dd00c` |
| Crying | 44–80 | `int_whimper`, `int_whine` | `0x5dd2c6` |

## The prepared pages

The playable [Nursery page](README.md#put-the-baby-to-bed) and the Nursery of the [house page](travel.md#the-prepared-house-page) play the crib and sleep. A standalone Kitchen page and the single room pages do not hold their frames.

**Preparing.** The [preparer](../../tools/babyz/entry_animation.py) adds these groups to the baby's held frames when every one of them plays to its end and the landing does (`CRIB_GROUPS`). Each group's first frame carries its states, and every frame carries the lift its end state takes, `crib-lift-back-`, `crib-lift-tummy-` or `crib-lift-sit-`, or the landing's pickup otherwise.

| Group | Action | Group | Action |
| --- | --- | --- | --- |
| `crib-sit-` | 2, first script | `crib-lie-tummy-` | 570 |
| `crib-3-24-`, `crib-24-3-` | 286, 287 | `crib-27-50-`, `crib-50-27-` | 484, 487 |
| `crib-yawn-` | 493 | `crib-sleep-tummy-`, `crib-stir-tummy-` | 485, 486 |
| `crib-lie-back-` | 568 | `crib-stretch-tummy-`, `crib-crawl-tummy-` | 356, 483 first script |
| `crib-23-49-`, `crib-49-23-` | 475, 477 | `crib-wake-tummy-` | 571 |
| `crib-sleep-back-`, `crib-stir-back-` | 476, 492 | `crib-lift-back-`, `crib-lift-tummy-`, `crib-lift-sit-` | 290, 429, 18 |
| `crib-wake-back-` | 569 | `held-6-62-`, `held-62-6-` | 637, 639 |
| `crib-4-3-` | 6 | `held-asleep-still-`, `held-asleep-moving-`, `held-asleep-rise-` | 638, 640, 669 |
| `drop-asleep-` | 641 | `held-shaken-` | 598 |

The preparer adds the second crawl when available as `table-483-1-`. The [changing table](clothing.md#the-cry-on-the-changing-table) shares both crawls. Both use the lift from state 27. A page with only the first crawl keeps using that one.

The preparer reads cue 9 as it reads cues 0 and 24. When both gestures play, `wakeLayers` marks `crib-wake-tummy-21` for the [choice in action 571](#waking-on-the-tummy). This works for the floor sleep as well as the crib. The [pose view](../../tools/babyz/pose_preview.py) gives the landing's first frame states 6 and 3. The [crib parts](../../tools/babyz/nursery_crib.py) give the scene its three ledges, each with its turn, as `data-crib-ledges`, the crib's sound list, and the energy line below the room, `#baby-energy`, which shows the energy and keeps brain value 3. The two values come from the save the page was prepared with. Without one they are those of a new baby: `XBrain::XBrain` starts every brain value at 50 (VA `0x492f1b`), and `PetzInfoPOD::PetzInfoPOD` leaves the energy at 50 and sets brain value 3 to 0 (VA `0x5fb7b5`, `0x5fb7f8`). A page that has neither line nor a save takes the same values. The [Nursery's preparer](../../tools/babyz/nursery_browser.py) marks the crib's front with `data-crib-front`. The house page takes the Kitchen's pose view, which the [Kitchen's preparer](../../tools/babyz/kitchen_browser.py) prepares with the crib's frames for it (`crib=True`).

**Playing.** [Entry playback](../../web/babyz/entry-playback.mjs) follows the rules above with the page's random draws:

- The crib has three places. Release each baby above the same point near the middle, where the three [ledge bounds](#putting-the-baby-to-bed) overlap, to fill the middle, left and right places in that order. A place is taken as soon as the glide starts and becomes free when the baby is lifted. A release outside the bounds of every free place follows the ordinary drop rules.
- The original moves the drawing by the hand's last movement on entry to state 14. The page moves the held baby to the release point before checking ledges. This accounts for the last pointer movement even if there was no separate move event.
- A baby in the hand can [speak between activities](autonomous-play.md#the-voice-off-the-floor) at a held sleep level of 60 or less. The landing keeps that permission.
- A release whose ball 70 lies inside a free ledge starts action 20 and the 25-update glide, moves the baby's layer before the crib's front, dispatches `babyz-crib-sound` with the slot five updates before the glide's end, and enters the crib in the update that finds the action finished, dispatching `babyz-resume-after-held` with `detail.goal` `inCrib`. The baby's layer goes back to its place when the hand lifts the baby out.
- In the crib the page keeps the status, the counts and the wish to get out, and runs the sleepy test, `HandleSleepScripts`, the crying and the placement. Each action follows the transitions from the end state of the one before it (`transitionPath`, as `BuildTransition` searches, [the script queue](autonomous-play.md#the-script-queue)).
- In the house a baby can gesture before sitting and cry aloud when it wants out. The crib plays the same six scripts of 577 and five of 628 as the couch. It keeps its own sitting frames and places ball 70 at the ledge's sit point even as the baby raises its arms.
- A baby that just cried to get out of the high chair, bath, changing table, couch or crib can want out again at the end of the first awake action in the crib. Each baby remembers its own cry for fewer than 420 updates. Time in the hand, during a drop, entering a room and in the crib while the player is away all count. The [crying stage](autonomous-play.md#the-crying-stage) for other needs is separate.
- The [care timer](feeding.md#the-feeding-loop-in-the-browser) lowers energy and fullness during play, including sleep. Every energy change updates the Nursery's energy line and sends `babyz-care-fields` with `energy`. [Browser storage](storage.md#saving-what-a-meal-changes) keeps it in the save and restores it on reload.
- On pages with the biorhythm check and the sleep actions, [sleep on the floor](#sleeping-on-the-floor) competes with the cry and the diaper goal. As for [toy play](autonomous-play.md#walking-toward-a-toy), the page takes shell field `+0x30` as set.
- The hand plays the held sleep level, the rocking, the shake count, the held actions with their transitions and the energy gained in the hand wherever the pose view holds the frames of a baby held asleep, on the house page in every room. A baby put down asleep over a [White or Blue Pillow](toys.md#the-white-and-blue-pillow) lands on its tummy with action 431. An ordinary release asleep near the floor plays action 641. Both lead to the floor sleep of state 43, which ends with a goal drawn as after a landing.
- **Calming a crying baby.** Pick the baby up for two immediate soothing steps. Move the hand gently back and forth. When the next held action starts, movement gives a 75 percent chance of one more step. Ten steps give the cry an extra chance to end. Keeping still gives no extra step. You can hear the baby [cry and ask for what it wants](autonomous-play.md#the-voice-off-the-floor) while holding it. The sleep level can rise again once it settles.
- With the baby's voice available, a sleeping baby can snore in the crib, on the floor or in the player's arms. A sharp movement can wake it with a surprised sound or make an awake baby say “whee”. These requests share a single place in the voice queue. An earlier request keeps its place and plays from the next update with a free layer. The held and sleep actions continue meanwhile.
- The eyes close when the baby falls asleep, stay closed while it sleeps in its crib, on the floor or in the hand, and open when it wakes. In the hand the lids come down with the sleep level, and a yawn shuts them ([the lids on the pages](live-drawing.md#the-lids-on-the-pages)).
- The baby turns to the ledge's turn as it falls and while it is awake, to the turn it draws as it lies down, and back as it wakes ([the turn in the hand](autonomous-play.md#the-turn-in-the-hand)). Awake it looks where its scripts look, and asleep ahead ([the looks on the pages](live-drawing.md#the-looks-on-the-pages)).
- The crib checks the sleeping baby's position every 14th update of that baby's running frame count. It includes the time in the hand before the drop and the cursor's updates while the player is away. The cursor uses the same count for the interval between looks and elapsed minutes for the [status changes](#the-crib-and-travel).
- Wait for the baby to settle in the crib before leaving the Nursery. The baby can stay behind from state 26, after the glide. Each baby in [Play Together](../../web/babyz/house-playmates.mjs) can stay independently. The [travel module](../../web/babyz/house-travel.mjs) checks the selected baby with `babyz-baby-leave` and signals its return with `babyz-baby-return`. Guests use their own `staysBehind` and `resume` calls.
- Away from the Nursery, one timer checks each entry in the crib list (`watchCrib`). Each baby keeps its own status, time and next check. The [house page](../../tools/babyz/house_browser.py) plays `babyz-crib-intercom` when both Intercoms are out. A hidden model of a cabinet toy does not count. On return the next Nursery update applies each change to that baby's pose and energy. Changing the group keeps settled babies in their places. [Starting a fresh visit](#the-crib-and-travel) clears the list.

### What the pages leave out

- The standalone Nursery lacks the shared couch scripts. It plays the looks and sits without the extra gestures or cry of 630. The house draws a variant of 577 or 628 as for the couch. The complete sequence of script choices through sleep has yet to be compared with the running game.
- How a familiar soft toy becomes comforting through play. A baby can [discover a new toy](autonomous-play.md#investigating-an-unfamiliar-toy) and remember its class. This first association has a score of zero. The house can also use positive associations from a save.
- The [load rules](feeding.md#care-fields-in-the-save) beyond the elapsed-time energy restoration and the rules of [the illness](illness.md#loading).
- Only the powered Intercom is available on the page.
- The two rectangles in the list at offset `0x784`.

## Checks

- The [authored crib tests](../../tests/babyz/nursery-crib.test.mjs) put three babies down before the first glide finishes. They check the three sit points, lifting the first baby over the crib front, freeing its place and checking the remaining entries on one timer. A guest falls asleep while another baby stays awake, with separate care updates on return.
- The authored crib tests follow a gesture back to the sit, check both cries before the body actions and lift the baby mid-gesture. The [script comparison](../../tests/babyz/test_installed_crib.py) checks every variant of 577 and 628 and the two cries of 630.
- The authored crib tests check both ends of the Intercom connection, the timing of the sound before a change of status and putting the receiver away. The [house tests](../../tests/babyz/test_house_travel.py) check the first and last sound slots of each group. The installation checks read those ranges from the program and match all 63 recordings.
- The authored crib tests follow cue 9 to both breaths, including the start and stop thresholds and the delay until the next update. In the hand they check repeated breaths, the wake threshold, a busy layer and both shake sounds. The Python tests check the two scripts per breath. The installation checks follow the two sound types through the jump table and compare the scripts and recording names in the three child sound lists.
- [`nursery-crib.test.mjs`](../../tests/babyz/nursery-crib.test.mjs) checks the sleepy test, the transition search, the falls of a baby held asleep and the cursor's ageing of the crib list with authored draws. On a document model of the Nursery with authored frames it drives the drop into the crib with its glide, its sound and the baby's layer, the entry's draws, a tired baby's lie-down, sleep, energy gains and wake, the turns that it takes meanwhile, a baby lifted asleep with its held actions and energy and its floor sleep, the wake from the floor and the return to the planner, falling asleep in the hand still and rocked, the shake, and the stay behind with the status taken up on the return. It also follows the first biorhythm check from a babble to a yawn, sleep on the back and the first energy gain. [`goal-manager.test.mjs`](../../tests/babyz/goal-manager.test.mjs) checks both priorities, the different sleepy values and which toys can trigger sleep. [`idle-goal.test.mjs`](../../tests/babyz/idle-goal.test.mjs) follows a baby that spots a pillow and settles down. It checks the cancelled leave and the return on the house page's travel model and on the pose view's binding, and the energy line a reload restores. Run it with `node --test tests/babyz/nursery-crib.test.mjs`.
- [`test_nursery_crib.py`](../../tests/babyz/test_nursery_crib.py) builds the crib's and sleep's groups from an authored script source, with cue 9 and a layered chance, and checks the lifts, the scene's ledges, the energy line and the energy a copied save takes on the command line. Run it with `python -m unittest tests.babyz.test_nursery_crib`.
- With `BABYZ_GAME_DIR` set, [`test_installed_crib.py`](../../tests/babyz/test_installed_crib.py) pins the fingerprints, the exports and vtable slots, and the bytes of every range cited on this page, the calls and the literals. It reads the Nursery module's ledges and crib sprite, decodes the pickups by script state, the groups' frames and the metascripts, checks the crib's recordings and builds the Nursery page from the installation. Run it with `python -m unittest tests.babyz.test_installed_crib`.
- [The rebuilt house check](../../tests/babyz/check_built_house.py) imports a generated baby with low energy. In Chromium it carries the baby to the Nursery crib, checks the landing behind the front rail and a single crib recording, waits for sleep to raise energy, then travels to the Kitchen. The baby stays behind and the downloaded save contains the higher energy.
- The timing has yet to be compared with the running original game.

## Not established

- What byte `0x760d` was meant to choose, see [A sleeping baby never takes its third sleep pose](bugs/original/a-sleeping-baby-never-takes-its-third-sleep-pose.md).
- What shell field `+0x30` holds when the baby is free to go to sleep.
- What the list at the Nursery's offset `0x784` holds the two rectangles for.
- The recordings of the held baby's other speech requests at pickup and on completing an action.

## Bugs

- [A press could lift the baby behind a playmate](bugs/port/overlapping-crib-drops.md)
- [Changing playmates woke a baby on the floor](bugs/port/floor-nap-playmates.md)
- [Changing the group could wake a baby in the crib](bugs/port/keeping-the-crib-on-group-changes.md)
- [A lift made the baby forget its last cry](bugs/port/a-lift-made-the-baby-forget-its-last-cry.md)
- [A sleeping baby drifted on the wrong update](bugs/port/crib-clock.md)
- [A baby waking on its tummy skipped a gesture and always crawled the same way](bugs/port/tummy-wake-up.md)
- [Stroking a baby could never wake it from a floor nap](bugs/port/waking-a-baby-on-the-floor.md)
- [A baby on a pillow could miss a nap, a cry or a dirty diaper](bugs/port/care-on-a-pillow.md)

### Original

| Bug | Summary |
| --- | --- |
| [A sleeping baby never takes its third sleep pose](bugs/original/a-sleeping-baby-never-takes-its-third-sleep-pose.md) | Both draws that choose the sleep of action 576 test a percentage below 0, so a baby never sleeps in that pose. |
