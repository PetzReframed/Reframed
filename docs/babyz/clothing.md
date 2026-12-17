# Clothing

The Clothes Closet's closets hold the clothes and diapers that the hand can put on a baby and take off again. This page traces how `Babyz.exe` loads a garment, puts it on and takes it off, how the baby reacts to being dressed, how the diaper, the changing table and the bath change what it wears, how a new baby gets its first clothes and what the game saves. It ends with what the prepared pages would need to dress a baby.

## The clothing modules

`Resource\Clothes` holds 123 clothing modules, `.clo` files. Each holds four strings: 5 is the copyright line, 1000 and 1001 hold the module's file name and 1002 the garment's art name. A module keeps the garment's description as a `CLZ` resource named after string 1002 in capitals, a banner text under `BEVENT_` and that name, and a sound list under `SOUNDS_` and that name, with the one exception listed under [Bugs](#bugs). A flat garment has two filmstrips, named after string 1002 and after it with `_AWAY`, and an added garment has only the `_AWAY` one. Every module exports `GetDLLVersion`, `GetFilmstrip`, `GetLoadInfo` and `GetSprite`. The catalogue IDs run from 15000 to 15123 without 15041 ([stock content](rooms.md#stock-content-and-installed-additions)). The five clothes closets of the Clothes Closet offer 117 of the modules. The three bubble hats and the three bubble pants have the catalogue flags `0x3` and are in no closet ([closets](rooms.md#closets)).

A description begins with its section, `[Flat Clothing]` or `[Add Clothing]`, and the garment's kind, and every installed description holds one section. `ClothingInfo::GetType` (VA `0x43bce0–0x43bd21`) looks the kind up in `ClothingInfo::s_ClothType` (VA `0x77c2a8`), whose entries 1 to 20 name the kinds, and gives a name it does not find the number 21. `ClothingInfo::GetTypeName` (VA `0x43bd22`) reads the same table.

| Kind | Name | Section | Installed modules |
| --- | --- | --- | --- |
| 1 | `Diaper` | flat | 8 |
| 2 | `Coveralls` | flat | 5 |
| 3 | `Jumper` | flat | 18 |
| 4 | `Onesie` | flat | 7 |
| 5 | `Pants` | flat | 12 |
| 6 | `Shirt` | flat | 21 |
| 7 | `Socks` | flat | 13 |
| 8 | `Hat` | add | 24, the three bubble hats among them |
| 9 | `Hat2` | | 0 |
| 10 | `NoseThing` | add | 1 |
| 11 | `NoseThing2` | | 0 |
| 12 | `Glasses` | add | 4 |
| 13 to 16 | `EarringL`, `EarringR`, `EarringL2`, `EarringR2` | | 0 |
| 17 | `Tail` | add | 7 |
| 18 | `Bubble1` | add | 1, the Left Bubble Hip Pants |
| 19 | `Bubble2` | add | 1, the Bubble Pants Center |
| 20 | `Bubble3` | add | 1, the Right Bubble Hip Pants |

The descriptions name their columns in comments, after a list of textures:

- **Flat clothing** restyles balls that the baby already has. Each row of its ball list gives one ball a colour, an outline colour, a fuzz, an outline type, a size difference, a palette group and a texture, and a list of paint balls follows. The White Diaper gives balls 66, 67 and 70 colour 15 and outline colour 53 and has no paint balls. `FlatClothingInfo::Parse` (VA `0x43d40b`) reads the rows and `FlatClothingInfo::DoPutOn` (VA `0x43dd37`) applies them. `FlatClothingInfo::DoTakeOff` (VA `0x43e898`) gives the balls back their own values.
- **Added clothing** adds balls of its own. A pet scale, a ball scale and a base ball size come first, 100, 87 and 8 in both sunglasses. Each row after them adds a ball with the ball it hangs from, an offset, a colour, an outline colour, a fuzz, a colour group, an outline type, a size and a texture, and lines can follow. `AddClothingInfo::Parse` (VA `0x43ecae`) reads the rows and `AddClothingInfo::DoPutOn` (VA `0x43f8fd`) adds the balls with `Linez::AddXtraBallz` (VA `0x4c0aa3`). `AddClothingInfo::DoTakeOff` (VA `0x440130–0x440181`) removes them with `Linez::RemoveXtraBallz` (VA `0x4c0e1d`).

`ClothingInfo::PutOn` (VA `0x43cf37`) adds a garment's textures to the wearer's texture list and calls `DoPutOn`, slot `+0x10` of the `FlatClothingInfo` and `AddClothingInfo` tables. `ClothingInfo::TakeOff` (VA `0x43d19f`) takes the textures out again and calls `DoTakeOff`, slot `+0x14`. In the `ClothingInfo` table itself both slots lead to `_purecall` (VA `0x6b4fd8`).

The modules build three sprite classes of `Babyz.exe`. The eight diapers import the constructor of `Sprite_Clot_Diaper`, the other flat garments that of `Sprite_Clot_Flat` and the added garments that of `Sprite_Clot_More`. `Clot::InitClot` (VA `0x698e38–0x698f2e`) keeps the garment's name and reads the description from `\Art\Sprites\Toyz\<string 1002>\<string 1002>.clz` three times with `ClothingInfo::InitFromFile` (VA `0x43c4cd`), for species 2, 1 and 3, into its readings at offsets `0x8`, `0x14` and `0x20`.

Out of a closet a garment is a toy that the hand carries:

- **A flat garment** is a 2D toy. `ToySprite::InitToyResources` (VA `0x6791ac`) reads string 1002 (VA `0x679205–0x67921f`) and loads the filmstrips `%s%s\%s.flm` and `%s%s\%s_Away.flm` under `\Art\Sprites\Toyz\` (VA `0x679232–0x67924a`, `0x6792f8–0x679317`).
- **An added garment** is a 3D toy. `ToySprite3D::InitToyResources` (VA `0x67a635`) reads string 1002 (VA `0x67a68e–0x67a6a8`) and loads only the `_Away` filmstrip (VA `0x67a6b4–0x67a6d3`). `Sprite_Clot_More::InitToy` (VA `0x699f27`) puts it on the `CLOTHES` model of `BabyzRez.dll` with `ToySprite3D::InitToyLnzAndScp` (VA `0x67a820`, slot `+0x424`). When the species 2 reading has a part, it dresses the model in that part with `Clothing::AddTo` (VA `0x44071e`) and `Clothing::PutOnAll` (VA `0x44023e`, VA `0x69a04d–0x69a0fd`).
- **Both** build the sound list's path, `%s%s\Sounds_%s.txt` with string 1002, and bind the garment to the list with `XSound::XSoundInit` (VA `0x4f20e1`, VA `0x6793c5–0x6793fa`, `0x67a781–0x67a7b6`).

## Putting clothes on

When the hand lets a flat garment go, `Sprite_Clot_Flat::RunClicksDropped` (VA `0x699c59–0x699cf3`) passes the garment's draw point to `Clot::DropOnChrz` (VA `0x698f31`), slot `+0xc` of the `Clot` table. When the garment goes on, it pushes event 15 to the wearer (slot `+0x410`), plays its foley sound 1 (slot `+0x384`) and deletes itself (slot `+0x7c`). Otherwise it falls like any dropped toy (`ToySprite::RunClicksDropped`, VA `0x679dc1`). `Sprite_Clot_More::RunClicksDropped` (VA `0x69a109–0x69a1a3`) does the same for an added garment and falls like a 3D toy (`ToySprite3D::RunClicksDropped`, VA `0x67af23`). A diaper's own `RunClicksDropped` (VA `0x6abeb5–0x6abf0f`) passes the groups `DroppedDirty` and `RestingDirty` for a dirty diaper and `DroppedA` and `RestingA` otherwise to the flat one. `Sprite_Clot_Diaper::DropOnChrz` (VA `0x589a80–0x589ab9`), slot `+0xc` of the diaper's `Clot` table, refuses a dirty diaper before it calls `Clot::DropOnChrz`.

`Clot::DropOnChrz` dresses a character only in the Clothes Closet. It compares the current area with the area named `Clothes Closet` (VA `0x698f57–0x698f68`) and then tries the area's characters in turn:

- The garment's point must lie in the character's draw rectangle (VA `0x69904e–0x6990b0`). Where the point also lies in the toy chest's draw rectangle, the character must be drawn in front of the chest (`AlpoSprite::GetIsBefore`, slot `+0x270`, VA `0x6990bf–0x699166`). The chest is the sprite that `g_Case` (VA `0x7c9050`) holds.
- A value of the character's ball data, at offset `0x18`, picks the reading: 2 the one at `0x8`, 1 the one at `0x14` and any other value the one at `0x20` (VA `0x6991b5–0x699325`).
- On a baby that wears its bubble suit, a garment of kinds 1 to 5 first sends the suit away (`Sprite_BubbleSuit::GoAway`, slot `+0x3d0`) and clears the baby's suit pointer (VA `0x69932e–0x699490`).
- `Clothing::PutOnNearestEmptySlot` (VA `0x441ca8–0x441fee`) puts the garment on (VA `0x6994b6–0x6994f2`).
- After a diaper the baby's diaper is clean (`BabySprite::SetDiaperStatus` with 0, slot `+0x164`). The baby keeps the name of the last diaper put on in PetzInfo field `0x954e8` and the name of the last socks in field `0x95568` (VA `0x699504–0x6995e2`). The garment then keeps its wearer, and the routine answers true.
- When a baby cannot take the garment, the routine copies entry 2 of the banner sprite's event texts (`g_BannerSprite`, field `0x3d8c`) into `BannerAble::s_BEvent` (VA `0x6996e6–0x69971b`) and tries the next character. It answers false when no character takes the garment (VA `0x69980b`).

`Clothing::PutOnNearestEmptySlot` goes through the parts of the reading and leaves out a part whose kind the wearer already wears (`Clothing::IsBeingWorn`, VA `0x440afb`). Before a part of kinds 2 to 5, coveralls, a jumper, a onesie or pants, it takes the diaper off, and before a jumper also the socks (`Clothing::RemoveItemFromChrz`, VA `0x441ff1`). Neither comes back as a sprite. It puts on the part whose ball lies nearest the point (`XBallz::HitTestDistance`, VA `0x48a381`), and every installed garment has one part. `Clothing::PrepareForClothingEvent` (VA `0x441b70`), `Clothing::AddTo` and `Clothing::FixupAfterClothingEvent` (VA `0x441bc9`) put it on, and the last of them updates the added balls (`XBallz::ClothesAddBallzChanged`, VA `0x48480a`).

## Taking clothes off

`BabySprite::RunClicks` (VA `0x58696d`) first runs `Host::RunClicks` (VA `0x5e3873`) and then looks for a press on the baby (VA `0x586a08–0x586c00`). It passes over the press unless the baby grabs nothing (`AlpoSprite::GetGrabbing`, slot `+0x28c`), nothing is grabbed or stopped by the user (`AlpoSprite::s_UserGrab`, VA `0x7c8568`, and `AlpoSprite::s_UserStop`, VA `0x7c8578`) and the pointer lies in the baby's draw rectangle. A new left press without a new right press, in the Clothes Closet and with the baby's byte `0x46b8` clear, is a take-off.

For a take-off `XBallz::HitTestForClothes` (VA `0x48a15d`) picks a garment's ball when the pointer lies within 10 pixels of it, and otherwise a ball under the pointer (VA `0x586c13–0x586c42`). Any other press uses `XBallz::HitTest` (VA `0x489ff5`, VA `0x586c4c–0x586c79`). When a ball is hit and the baby's host is an area, the routine keeps the baby in `s_UserStop` (VA `0x586c8b–0x586d12`). A take-off then goes on (VA `0x586d17–0x586fa3`):

- `Clothing::RemoveItemFromChrz` takes off the newest garment that owns the ball: an added garment for one of its own balls, otherwise the newest flat garment that restyles it. A bubble garment never comes off this way. The search leaves the diaper out unless the baby is in state 3, `BabyStateChangingTable`.
- After the diaper the baby's diaper name becomes `White Diaper`, and after socks the socks name becomes empty. After kinds 2 to 5 the baby gets back what that garment took off: a jumper puts the remembered socks back on, and every one of them puts the remembered diaper back on (`ForceFlatClothingOn`, slot `+0xa18`, without making it clean).
- The baby makes a new head shot (`CreateHeadShot`, slot `+0x544`, with 243), and `CreateClothingTakenOffBaby` (slot `+0xa24`) gives the garment to the hand. Then the cursor changes (`XCursor::JumpCutToCursor`, VA `0x49930c`, and `XCursor::PushTransitionToNeutral`, VA `0x498f18`).

`Clothing::RemoveItemFromChrz` (VA `0x441ff1–0x44267c`) fills a 196-byte record of the garment, its kind, a 64-byte module path and a 128-byte description path, before it deletes the garment. `BabySprite::CreateClothingTakenOffBaby` (VA `0x598802–0x598b1a`) builds a sprite from that record:

- It loads the module again and pushes event 16 when it is asked to. A garment that is not tossed goes into the hand at once.
- A tossed garment starts 30 pixels below the baby's draw point and flies off at a speed of `rand2(25, 50)` in the direction it is given.
- A diaper gives balls 66, 67 and 70 of the baby the colour of ball 8, and the diaper of a baby whose status is 1 becomes a dirty diaper.
- At the end the baby's chicken pox level is applied again (`SetChickenPoxLevel`, slot `+0xa1c`).

## What the baby does

`BabySprite::HandleEvents` (VA `0x53012b`) passes events 15 and 16 to `BabySprite::EventClothed` (VA `0x532320`, slot `+0x8b4`, VA `0x530691–0x5306c2`). Only event 15, a garment put on, counts. It adds goal 25, `BabyGoalReactToClothing`, at priority 99 with the chance, in percent, that `DramaManager::GetUrgencyOfOccuring` (VA `0x453851`) gives for drama variable 6 (VA `0x532350–0x532380`, `0x5323ea–0x53243a`). The goal's filter answers nothing (`BabyGoalReactToClothing::Filter`, VA `0x54c02f`), so no search starts it. Its `Execute` (VA `0x54c03e–0x54c087`) starts plan 30 and ends when the plan ends.

`BabyPlanReactToClothing::Execute` (VA `0x573d0a`) marks drama variable 6 as just occurred when it starts (`DramaManager::SetJustOccured`, VA `0x453870`, VA `0x573d54–0x573d76`). It looks in the area for a sprite of toy type 26 (VA `0x573e9b–0x573ebd`) and takes one at random. The Clothes Closet's mirror has that type (`Mirror::Init`, Clothes Closet RVA `0x1256–0x125c`). Each update the plan keeps the baby from talking on its own and lets it look around (VA `0x5740b3–0x5740fa`), then runs its step through the jump table at VA `0x5749b1`, whose index at VA `0x5749d5` gives steps 0, 1, 2, 4, 8, 12, 14 and 16 their own cases:

| Step | What the baby does |
| --- | --- |
| 0 | Adds emotion 4 at priority 75, asks for vocalization 11, 5 or 18 at random (`PickFrom3`, VA `0x4f8f9a`) and plays action 479 (VA `0x574101–0x57423d`). |
| 1 | While the action plays, a baby that is not crying asks for the vocalization again at a 3 percent chance each update. |
| 2 | Without a mirror, farther than 900 from it or on a 50 percent draw, it goes to step 16. Otherwise it drops the emotion and goes on (VA `0x57429a–0x574357`). |
| 4 | Heads for a point 400 to the left of the mirror, but no farther left than 200 from the left of the shell's rectangle. |
| 8 | Heads on to the mirror. |
| 12 | Adds emotion 4 again, asks for the vocalization and plays action 480. |
| 14 | Goes back to step 12 while the steps from 12 on have lasted less than 5 of the plan's time units, and after that on a 75 percent draw (VA `0x574870–0x5748bd`). |
| 16 | Counts as rewarded (`HandleRewarded`, slot `+0x8dc`) and succeeds. |

The planner keeps a plan's steps in groups of four. It moves a plan into the second step of its group once the first has run, into the third at status 3 and into the fourth at status 4, and it measures the plan's and the group's age in time units of 14 counts of the shell's update counter (`GoalManager::UpdatePlan`, VA `0x5adee4`, VA `0x5adef6–0x5adf34`, `0x5adf82–0x5ae086`). A step of plan 30 that does not jump elsewhere ends in a shared tail: the third step of a group goes on to the next group, and the fourth fails the plan (VA `0x574927–0x5749ae`). `BabyPlanReactToClothing::CleanUp` (VA `0x5749e6`) drops the emotion.

The baby script `SCP/BABY` holds the two actions in the wildcard state 0:

- **Action 479** has six scripts. Each looks with its eyes toward the point (400, 10000) and sets fudger 4 between −25 and −18 and fudger 5 to −5 before each play. The first four scripts play an action, 285, 525, 525 or 1, with fudger 3 between −15 and −10 and again with it between 10 and 15, once or twice each, and repeat that once or twice. The other two play action 1 with fudger 3 to one side and then repeat 417 or 413 to the other side and back. Then the baby looks at the user and plays action 2 in the first three scripts and action 1 in the others.
- **Action 480** has three scripts. Each sends cue 4 and plays action 1, then once or twice sends cue 4 before each of two plays of action 1, 417 or 413, and looks at the user and plays action 1.

## The diaper

The diaper status is 0 for a clean diaper, 1 for a dirty one and 2 for none (`ScriptSprite::GetDiaperStatus`, slot `+0x160`, VA `0x42d720`). `BabySprite::SetDiaperStatus` (VA `0x590b8b–0x590c4a`), slot `+0x164`, keeps it in the baby's record. Status 1 sets the dirty flag, PetzInfo byte `0x9545c`, stores the time in field `0x95460` and restarts the poop countdown at `rand2(30, 90) × 840` ([the poop countdown](autonomous-play.md#the-registered-goals)), and it sets baby field `0x46f0` when that is 0. Any other status clears the flag and field `0x46f0`.

| Who sets the status | Status |
| --- | --- |
| `Clot::DropOnChrz` after a diaper goes on (VA `0x699521`) | 0 |
| `ForceFlatClothingOn` when its second argument asks for it (VA `0x597b5c–0x597b79`) | 0 |
| Plan 28, `BabyPlanPoop` (VA `0x572777`), in step 6 (VA `0x572ab7–0x572b52`) | 1 |
| The tub (VA `0x5c436a–0x5c4374`) | 2 |
| The changing table, as the diaper comes off or goes on (VA `0x5c4c0b–0x5c4caa`) | 0 or 2 |
| `BabySprite::InitBabySprite` (VA `0x58261f`), on one of its branches (VA `0x585efa–0x585f0a`) | 0 |
| `BabySprite::InitNewBabySprite` (VA `0x58efba`), for a new baby, which also gets the diaper name `White Diaper` and an empty socks name (VA `0x58f75c–0x58f80a`) | 0 |
| `BabySprite::LoadBabyBiorhythms` (VA `0x58bf8d`), from the saved flag (VA `0x58cbb2–0x58cbd5`) | 0 or 1 |

**Soiling.** Goal 24 needs a status other than 2 ([the poop countdown](autonomous-play.md#the-registered-goals)). Step 4 of plan 28 plays action 347 or 360, and step 5 fails the plan when the baby has no diaper (VA `0x572a83–0x572aad`). At a 3 percent chance step 6 goes to step 16, which counts the plan as rewarded and ends it with success. Otherwise it goes back to step 4 while the plan has lasted less than 3 time units, and after that on a 50 percent draw. The remaining draws make the diaper dirty, give the baby emotion 0 at a 75 percent chance and go on to step 12 (VA `0x572ab7–0x572b52`). A baby in a dirty diaper can make a second diaper sound as it moves ([pickup and landing](poses-and-saves.md#pickup-and-landing)).

**The dirty diaper.** A dirty diaper taken off is a `Sprite_Clot_Diaper` whose byte `0x45d8` is set (`Sprite_Clot_Diaper::is_dirty`, VA `0x589a40`, and `set_dirty`, VA `0x589a60`). It shows `GrabbedDirty`, `RestingDirty` and `DroppedDirty` instead of `GrabbedA`, `RestingA` and `DroppedA` (`Sprite_Clot_Diaper::RunUpdate`, VA `0x6abd74–0x6abe7a`, and `RunClicksGrabbed`, VA `0x6abe7b–0x6abeb2`). It cannot be put on, the diaper closet refuses it (`SpriteChangeroomDiaperCloset::GetDropTest`, VA `0x67e3cc`), and the diaper genie takes only a dirty diaper ([Clothes Closet props](rooms.md#props-built-on-entry)). The genie asks slot `+0x348`, which a diaper answers with `Sprite_Clot_Diaper::is_diaper` (VA `0x67e920`) and the other garments with `AlpoSprite::is_diaper` (VA `0x419810`), and then reads the dirty flag (Clothes Closet RVA `0x171e–0x1736`).

**A diaper when one is needed.** `BabySprite::ForceADiaperOnIfNeeded` (VA `0x5975d7–0x59784b`), slot `+0xa14`, does nothing while the baby wears a garment of kinds 1 to 5. Otherwise it gives balls 66, 67 and 70 colour 15 and puts a clean `White Diaper` on. Either way it then takes off any bubble garment of kinds 18 to 20. `BabySprite::ForceFlatClothingOn` (VA `0x59784c–0x597c13`), slot `+0xa18`, loads `\Resource\Clothes\<name>.clo`, builds the garment and puts its third reading on the baby at the middle of its draw rectangle with `PutOnNearestEmptySlot`, and its second argument asks for status 0. These call `ForceADiaperOnIfNeeded`:

- The held state, when the hand lifts a baby with status 2 that is not in the tub and has no bubble suit (`BabyStateHeld::Execute`, VA `0x539c4c`, VA `0x539d95–0x539e46`). The grandmother's two states do the same (`BabyStateGrandmaGo::Execute`, VA `0x566630`, VA `0x5666a5–0x566756`, and `BabyStateGrandmaReturn::Execute`, VA `0x567107`, VA `0x56717c–0x56722d`).
- `BabySprite::InitBabySprite` when its fifth argument is set (VA `0x585d01–0x585d1b`).
- `BabySprite::SwitchToNewEnvironment` (VA `0x58e81e`) as the baby arrives in a room ([arriving](travel.md#arriving), VA `0x58e93a–0x58e942`).
- The changing table when the baby leaves it.
- `PetModule::CreateBaby` for a new baby.

## The changing table

The changing table is the tall ledge that the Clothes Closet's `RealInitArea` adds to the area's table and couch list, with action 431 and goal 3 (Clothes Closet RVA `0x26f4–0x2778`). [Ledges and adjacency regions](rooms.md#ledges-and-adjacency-regions) lists its rectangle, sit point and turn. A baby that the hand lets go over it starts state 14 as a baby let go over the crib does ([putting the baby to bed](sleep.md#putting-the-baby-to-bed)). Ball 70 glides to the sit point in 15 updates while action 431 takes the baby from the held state 6 to the script state 27. When the action has finished, the state adds the ledge's goal at priority 100 (`BabyStateDroppedOntoTableCouch::Execute`, VA `0x5c3363`, VA `0x5c39c2–0x5c39e3`). Goal 3, `BabyGoalChangingTable` (`Execute` at VA `0x54375e`), takes plan 3, `BabyPlanChangingTable` (`Execute` at VA `0x5696c9`), whose first step resets the script queue and enters state 3 through `BabySprite::ChangingTable0` (VA `0x52bbc4–0x52bbe2`).

State 3, `BabyStateChangingTable::Execute` (VA `0x5c4a19`), works the diaper:

- On entry it plays action 356 and notes whether the baby wears a diaper (VA `0x5c4a6b–0x5c4b26`).
- When that changes, as the hand takes the diaper off or puts one on, the baby plays action 441 (`ResetStack`, slot `+0x98`, and `PushScript`, slot `+0x8e8`), and the status becomes 0 with a diaper or 2 without one (VA `0x5c4c0b–0x5c4caa`).
- On leaving the state, a baby without a bubble suit gets a diaper if it needs one (VA `0x5c4b96–0x5c4be6`).

Action 431 plays frames 2301 to 2317 with cue 24, the diaper sound ([pickup and landing](poses-and-saves.md#pickup-and-landing)), before frames 2305 and 2314, and after frame 2309 it plays sound 2445, 2446, 2447 or 2448 at a 50 percent chance and sound 2449, 2450 or 2451 otherwise. Action 441 stays in the script state 27 and plays frames 86 to 102 with cue 24 before frame 93.

## The changing table on the pages

The Clothes Closet page and the Clothes Closet of the house page play the changing table with the diaper the baby wears, the smallest part of the chain that cleans a dirty diaper. The player lets the baby go above the table, presses the diaper to take it off and lifts the baby off the table, which puts a clean one on. [`entry-playback.mjs`](../../web/babyz/entry-playback.mjs) follows these routines:

- **Onto the table.** The ledge comes from `Area_ClothesCloset::RealInitArea` (Clothes Closet RVA `0x26f4–0x2778`), which [`changing_table.py`](../../tools/babyz/changing_table.py) keeps as the scene's `data-changing-table`. Where ball 70 of a released baby lies in its bounds, the page starts state 14 as for the crib, with action 431 and a glide of 15 updates to the sit point and without the crib's tie and sound (VA `0x5c33c0–0x5c3557`, the count at `0x5c351e–0x5c3545`). When action 431 has finished it adds goal 3 at priority 100, and plan 3's first step enters state 3 (VA `0x5c39c2–0x5c3a1f`, `0x54375e`, `0x5696c9`, `0x52bbc4–0x52bbe2`).
- **On the table.** State 3's entry turns the automatic look off, plays action 356 and draws the action it plays next: 582 at a 5 percent chance, else 356 at 75 percent, else 428 (VA `0x5c4a6b–0x5c4b58`). At each completed action the baby plays that action again, or cries once it wants out ([the cry on the changing table](#the-cry-on-the-changing-table)), and after each update ball 70 lies on the sit point (VA `0x5c4e5b–0x5c4f20`, `0x5c532f–0x5c5359`, `0x5c5367–0x5c543d`). Each update turns the baby toward 60 and its head toward the player and up (VA `0x5c4cbb–0x5c4dda`, [the turn in the hand](autonomous-play.md#the-turn-in-the-hand), [the looks on the pages](live-drawing.md#the-looks-on-the-pages)). Each completed action also gives the baby an emotion, as in the high chair (VA `0x5c5043–0x5c5192`, [the emotions](live-drawing.md#the-emotions)).
- **The diaper comes off.** A press inside the baby's draw rectangle that `XBallz::HitTestForClothes` (VA `0x48a15d`) answers with a ball of the White Diaper, 66, 67 or 70, within 10 pixels, takes it off, as `BabySprite::RunClicks` does only in state 3 (VA `0x586c13–0x586c42`, `0x586d82–0x586db7`). The line below the room says so, and the diaper goes into the hand ([the diaper in the hand](#the-diaper-in-the-hand)). A press that hits no ball of the diaper goes on as any other press (VA `0x586dc3`) and lifts the baby.
- **Action 441 and status 2.** At the next update state 3 sees the change, resets the queue, plays action 441 and sets status 2 (VA `0x5c4c2f–0x5c4caa`). The page sends it as `babyz-diaper`, which the storage keeps as a clean diaper ([storage](storage.md)), since status 2 is not saved in the original either ([what the game saves](#what-the-game-saves)).
- **A clean diaper.** Lifted off the table, the baby leaves state 3 with action 429. A baby without its diaper gets the White Diaper with status 0 through `ForceADiaperOnIfNeeded` and `ForceFlatClothingOn` (VA `0x5c4be6`, `0x5975d7`, `0x597b5c–0x597b79`). The lift also deletes goal 3 (VA `0x53a183–0x53a1f8`) and turns the automatic look and talk back on (VA `0x5c4b96–0x5c4ba6`).

The house page holds 101 more frames for this: action 431's 17, action 428's 17, action 441's 17, the 6 of transition 581 from state 27 to 58, the three scripts of action 582 with 10, 15 and 12, and the 7 of transition 583 back. Actions 356 and 429 use the crib's frames. A Clothes Closet page prepared alone holds no crib, so it adds 141 frames, with 19 for action 356 and 21 for action 429.

The page leaves out:

- Tickling and scrubbing with action 634, the tilt of the body to −8, the new head shot of a take-off (VA `0x586f4d`) and the cursor's changes.
- The diaper closet and the other garments. A baby off the table always wears a clean diaper, so the page needs no garment put on. A clean diaper that the hand lets go over the baby stays a toy and falls, where `Clot::DropOnChrz` puts it on in the original ([putting clothes on](#putting-clothes-on)), and the diaper closet does not take a clean diaper back.

## The diaper in the hand

`BabySprite::CreateClothingTakenOffBaby` builds the garment taken off ([taking clothes off](#taking-clothes-off)). It starts the garment with `InitToy(true, null)` (slot `+0x3c8`). A garment that is not tossed then goes into the cursor's grip with `SetGrabbing(g_CursorSprite, null)` (slot `+0x290`, `g_CursorSprite` at VA `0x7c71a0`). Either way it plays its foley type 0, the pickup (slot `+0x384`), and `Oberon::MoveAlpoToHere` (VA `0x5f3a73`) puts it in the area (VA `0x598874–0x5988c7`). A diaper taken off a baby whose status is 1 gets the dirty flag, byte `0x45d8` of its `Clot` part, which lies `0xb0` below the sprite (VA `0x598a7a–0x598aaa`). The diaper is a `Sprite_Clot_Diaper` of the White Diaper's module:

- **Its frames.** The filmstrip `CLOT_DIAPERWHITE` holds 29 frames: `DroppedA` 0 to 9, `GrabbedA` 10, `RestingA` 11, `DroppedDirty` 12 to 26, `GrabbedDirty` 27 and `RestingDirty` 28. A dirty diaper shows the `Dirty` groups ([the dirty diaper](#the-diaper)).
- **Its hold.** Slot `+0x2e8` of the diaper's table leads to a thunk (VA `0x69a320`) that moves `this` to the `Clot` part and jumps to `Clot::GetHoldMagic` (VA `0x598b90`). That routine answers (300, 300), the point of the frame that the hand holds, as for a record ([the records and the cabinet](songs.md#the-records-and-the-cabinet)).
- **Its fall.** `Sprite_Clot_Flat::InitToy` (VA `0x699a2b`) calls `ToySprite::InitToy` (VA `0x6790e7`) and then sets adjective 0 to 1 and adjective 21, the gravity, to 15 with `SetAdjValue` (slot `+0x23c`, VA `0x40f360`, VA `0x699a75–0x699aa4`). The White Diaper's module sets the flavor, adjective 7, to 10, the friction, adjective 10, to 40 and the elasticity, adjective 26, to 20 + (`rand()` >> 2) % 11 with its own import of `rand` (White Diaper RVA `0x114d–0x1153`, `0x119b–0x11a1`, `0x121c–0x1231`).
- **Its sounds.** `Sprite_Clot_Flat::PlayFoleySound` (VA `0x699cf6`) passes its two arguments to `AlpoSprite::PlayFoleySound` (VA `0x643791`), which plays flavor 10 from the global list, as for the plushes: one of slots 35 to 38 for a pickup and one of slots 16 to 22 for a slow drop or a contact ([the Dogz and Catz Plush](toys.md#the-dogz-and-catz-plush)). The diaper's own list, `SOUNDS_CLOT_DIAPERWHITE`, holds only `NONE`.

Where `White Diaper.clo` is installed, the [room page's preparer](../../tools/babyz/room_browser.py) gives the Clothes Closet two hidden models of the diaper, a clean one that shows the `A` groups and a dirty one that shows the `Dirty` groups ([`nursery_browser.py`](../../tools/babyz/nursery_browser.py)). A take-off on the changing table sends `babyz-closet-take` with the kind that the baby's diaper status gives, and the [movable toy module](../../web/babyz/intercom.mjs) gives the hand a copy of that model, as a closet's slot gives one ([the closets](rooms.md#the-closets)). The project chose the hidden models because the module then copies a diaper as it copies every closet toy. The copy takes the press that took the diaper off and plays the cloth pickup, and the player carries it while the press lasts. Once the player lets it go, it falls with gravity 15, friction 40 and a bounce drawn from 20 to 30, plays the cloth contact and rests in `RestingA` or `RestingDirty`. The room keeps the copy in storage as it keeps the closets' copies, so a reload brings it back where it lies. Since the hand holds the diaper, the player lifts the baby only after letting the diaper go, as in the original.

## The diaper genie on the pages

The Clothes Closet's room module builds the diaper genie, a `DiaperGenie` of `0x4754` bytes on `Babyz.exe`'s `Sprite_Bi_State_Alpo`. It keeps the genie at Area field `0xa50` and gives it the filmstrip `ClothesCloset\Changeroom_Diaper_Genie.flm` and the window's sound list, `Sounds_Area_ClothesCloset_Window.txt` (Clothes Closet RVA `0x2c82–0x2d0f`). Its state, field `0x4510`, is 0 while it is shut and 1 while it is open. The filmstrip `CHANGEROOM_DIAPER_GENIE` holds one frame for each: `Closed` at (6, 314)–(48, 338) and `Genie_State1` at (0, 292)–(48, 338). `DiaperGenie::Init` (Clothes Closet RVA `0x1890`) shows `Genie_State1` for a saved state 1 and `Closed` otherwise (RVA `0x19d5–0x1a08`, [props at rest](rooms.md#props-at-rest)).

- **A press.** `DiaperGenie::RunClicks` (RVA `0x1ab0`) takes a new press on the genie while the hand holds nothing. It opens a shut genie, state 1 with `Genie_State1`, copies entry 3 of the banner sprite's event texts into `BannerAble::s_BEvent` and plays foley type 0. It shuts an open genie, state 0 with `Closed`, with foley type 1 (RVA `0x1b6b–0x1c20`).
- **A diaper carried over it.** While the hand drags a sprite (`AlpoSprite::s_UserGrab`), `RunClicks` asks its own drop test (slot `+0x260`), and an answer of 2 opens a shut genie in the same way (RVA `0x1c5e–0x1cf2`). Nothing shuts it when the diaper moves away again.
- **The drop test.** `DiaperGenie::GetDropTest` (RVA `0x16a0–0x1767`) widens the genie's draw rectangle by 5 pixels to the left and the right and by 90 pixels down and takes the sprite's draw point. Inside that rectangle, with an Area for its host, it answers 2 for a diaper whose dirty flag is set ([the dirty diaper](#the-diaper)) and 1 for any other sprite, which then stays where the hand lets it go ([putting a toy back](rooms.md#closets)). Outside it answers 0.
- **Inside.** `DiaperGenie::MoveAlpoInside` (RVA `0x1770–0x17de`) deletes the diaper (slot `+0x7c`), sets state 0, shows `Closed` and plays the genie's foley type 1, not the diaper's.
- **Its sounds.** Slot `+0x384` of the genie's table leads to `Sprite_Bi_State_Alpo::PlayFoleySound` (VA `0x659ab3`), which plays slot (`rand()` >> 2) % 4 of the list for type 0 and slot 4 + (`rand()` >> 2) % 3 for type 1. Slots 0 to 3 of the window's list hold `clcl_windowopen.wav` and slots 4 to 6 `clcl_windowclose.wav`.
- **Its state.** The genie's constructor (RVA `0x1500`) builds its `Sprite_Bi_State_Alpo` part under the name `Genie` with a twelfth argument of 1 (RVA `0x1569–0x15b1`), which that constructor keeps in byte `0x45a6` (VA `0x65878a–0x658792`). With that byte set, `Init` reads field `0x4510` from the game's data file, `CDataFile::GetInstData` on `g_DataFile`, under the name that `sprintf` makes of `Area %s's Bi State Alpo %s's State` with the room's name and `Genie` (RVA `0x198c–0x19d4`). `Sprite_Bi_State_Alpo`'s destructor (VA `0x658933`) writes it back under the same name with `CDataFile::SetInstData` (VA `0x6589b2–0x658a17`) as the room deletes its props when the player leaves ([leaving a room](travel.md#leaving-a-room)). The Nursery's windows keep their state in the same way ([the Nursery](nursery.md#first-entry-toy-placement)).

Where the Clothes Closet's page holds the diapers, the [genie's preparer](../../tools/babyz/diaper_genie.py) takes the genie out of the image of the room's props and draws its two frames on a layer of its own above that image, with `Closed` shown. Nothing that the room draws after the genie reaches its rectangle, so the room looks the same. The page carries the two recordings of the window's list. The [genie module](../../web/babyz/diaper-genie.mjs) keeps the state:

- A press on the genie, or Enter or Space while it has the focus, opens or shuts it while the hand holds nothing. A screen reader names it the diaper pail.
- While the hand carries a dirty diaper whose draw point lies in the drop rectangle, a shut genie opens. The page asks at each move of the pointer.
- A dirty diaper let go gently in the drop rectangle goes inside. The copy leaves the room together with its place in storage, and the genie shuts with its closing sound. The page takes the gentle release of the closets, a move of less than 30 pixels between the hand's last two samples ([the closets](rooms.md#the-closets)).

The page keeps the state under `babyz:Clothes Closet:genie`, `1` while the genie is open and `0` while it is shut ([storage](storage.md#what-the-browser-keeps)), and the next load shows a kept open genie without its sound, as `Init` does. It writes the state at each change, where the original writes it as the player leaves the room, because a page can close without a moment to write in. A genie left open in the original game starts shut on the page: the preparer does not read the original's settings for it, as it reads the Nursery's windows with `--window-settings`. The page leaves out the banner text that the opening sets, because the pages have no banner. It asks the genie only about a dirty diaper. The answer of 1 for any other sprite keeps that sprite in the room, which the page does anyway, because none of the Clothes Closet's closets on the page takes a toy back.

## The cry on the changing table

A baby on the changing table comes to want out, and then it cries (`BabyStateChangingTable::Execute`, VA `0x5c4a19`):

- The state's entry draws a wait of `rand2(15, 60)` seconds into field `0x7618` and clears its count of updates, field `0x7564`, and its wish to get out, byte `0x7568` (VA `0x5c4b0e–0x5c4b52`). Each update adds 1 to the count (VA `0x5c4c0b–0x5c4c1a`).
- At a completed action a baby that does not want out yet comes to want out when the count passes 14 times the wait, or when it cried less than 30 seconds before. Baby field `0x51b0` holds the shell's update count at the last cry, and `GetSecondsSinceFrame` (slot `+0x44c`, VA `0x5d69f0`) divides the updates since then by 14 (VA `0x5c4e7c–0x5c4ebf`). Nothing in the state clears the wish while the baby stays.
- A baby that wants out and does not play metascript 633 takes it as its action at a 75 percent chance. It turns its automatic talking off (`SetFreeToAutoTalk`, slot `+0x524`) and keeps the shell's update count, field `0x67c`, at `0x51b0` (VA `0x5c4f20–0x5c4f96`). A baby that plays 633 draws the action of the state's entry at a 20 percent chance, 582 at 5 percent, else 356 at 75 percent, else 428, and turns its talking on (VA `0x5c4f9b–0x5c503d`).

This cry is the metascript, not [the crying stage](autonomous-play.md#the-crying-stage). The state calls neither `SetCryingStage` nor slot `+0x878`, so `HandleCrying` does not run for it and no tears well up. `SCP/BABY` holds metascript 633 with nine scripts. Each plays metascript 630, which pushes vocal action 112 or 113 on the baby's layer once, and then one action: 356 `rand2(2, 4)` times in the first three scripts, then 428, 425 `rand2(2, 4)` times, 427, 441, 483 and 582. Actions 425 and 427 play in state 41, which the transition from state 27 reaches with action 424 and leaves with action 426. Actions 427 and 483 have two scripts each. The child script `SCP/CU` holds 19 scripts of vocal action 112 and 23 of action 113. `GetNearestActionForCorePose` lifts a baby in state 41 with action 429, as in states 27 and 58 (byte table at VA `0x59450a`, case table at VA `0x5944d2`).

[Entry playback](../../web/babyz/entry-playback.mjs) follows the state: the wait, the count, the wish to get out and the chances of 75 and 20 percent, with the original's draws through the page's generator. It plays metascript 633 as it plays the idle goal's metascripts ([metascripts](autonomous-play.md#metascripts)): the vocal action goes on the baby's layer and out as the baby's voice, and the actions play by the table's groups. The [preparer](../../tools/babyz/entry_animation.py) adds the cry where the pose view holds the changing table and the baby's voice with the entry's follow-up. It writes metascripts 633 and 630 into `baby-scripts`, vocal action 113 with its recordings into the vocal bank, and the groups of transition 424 (`table-27-41-`, 11 frames), action 425 (`table-425-`, 13), the two scripts of action 427 (`table-427-0-`, 11, and `table-427-1-`, 17), transition 426 (`table-41-27-`, 7) and the two scripts of action 483 (`table-483-0-`, 37, and `table-483-1-`, 35). The crib's `crib-crawl-tummy-` group plays the first script of action 483 where the pose view holds the crib. The house page therefore adds 94 frames and a Clothes Closet page prepared alone 131, about 1.8 MB or 2.5 MB before compression and 0.19 MB or 0.26 MB after gzip at the average frame's cost ([poop, crying and eating](autonomous-play.md#poop-crying-and-eating)), besides the recordings of vocal action 113, which were not measured. The preparer adds none of it when one part is missing, and the baby that wants out then keeps its action.

The page counts the last cry from the baby's drop on the table, as it does in the crib ([what the pages leave out](sleep.md#what-the-pages-leave-out)). The original keeps field `0x51b0` on the baby from any state, so a baby that cried in its crib less than 30 seconds before wants out at its first completed action on the table.

## The bath and the bubble suit

`BabyStateDroppedIntoChairTub::Execute` (VA `0x5c3c45`) treats a holder of toy type 3 as the tub (VA `0x5c3d1c–0x5c3d4c`). In the baby's tenth update there (VA `0x5c40af–0x5c40d8`) the bubble suit goes away (VA `0x5c40de–0x5c4138`), and the tub takes off every garment (`Clothing::RemoveAllClothingFromChrz`, VA `0x44267f`, VA `0x5c4289–0x5c43c4`):

- Each garment flies out of the tub (`CreateClothingTakenOffBaby`, tossed and without event 16). The first flies in the direction `rand2(−5, 5)`, and each next one `rand2(5, 15)` farther from 0 than the one before, negative after a positive direction and positive otherwise (VA `0x5c42b1–0x5c4365`).
- The status becomes 2, the baby's diaper name `White Diaper` and its socks name empty.

When the hand lifts a baby with status 2 out of the tub, the held state gives it the bubble suit (`BabySprite::CreateBubbleSuit`, VA `0x5cb385`, slot `+0x5f8`). That routine creates a `Sprite_BubbleSuit` and keeps it at baby field `0x54e4`, then puts the Left Bubble Hip Pants, the Bubble Pants Center and the Right Bubble Hip Pants on the baby. `BabySprite::HandleBubbleSuit` (VA `0x5cb7ed`) moves the suit with ball 70 (`Sprite_BubbleSuit::Animate`, VA `0x65b199`). A garment of kinds 1 to 5 sends the suit away, as [putting clothes on](#putting-clothes-on) describes.

The bath is not on the pages. It does not follow the changing table: the held state enters state 12, `BabyStateDroppedIntoChairTub`, for a baby that the hand lets go near the tub, a holder of toy type 3, as it enters state 14 for a baby let go over the table ([pickup and landing](poses-and-saves.md#pickup-and-landing)). It needs the tub's branch of that state, the garments tossed out of the tub, and the bubble suit with its three bubble garments drawn on the baby. The pages draw no garment on the baby, which needs the baby's renderer to add and restyle balls in each pose and frame ([in the browser](#in-the-browser)), so the bath waits for that step.

## A new baby's clothes

`PetModule::CreateBaby` (VA `0x60ffb7`) stops with error 6 naming `baby.dat` when it cannot read that file (VA `0x6102e0–0x61035c`). It takes every garment off the new baby (VA `0x6103dc`), puts on an outfit and then calls `ForceADiaperOnIfNeeded` (VA `0x610fa4`). A routine at VA `0x60e24c`, which it calls at six places (VA `0x61077b`, `0x6109d8`, `0x610b47`, `0x610cb6`, `0x610e25`, `0x610f94`), loads one garment of the outfit and puts its third reading on the baby at the middle of its draw rectangle with `PutOnNearestEmptySlot`.

`baby.dat` describes the outfits in its `[BoyClothing]` and `[GirlClothing]` sections, and its `[Clothing]` section maps 123 description names to modules:

- Each sex has the weights `NoOutfit=30`, `FullOutfit=35` and `MixAndMatchOutfit=35` and 58 full outfits of two or three garments.
- For mix and match, the file's comment says that each number is the percent chance to get one of the items that follow. The boys have socks 25 percent of 12, hats 0 percent of 1, overalls 25 percent of 17, sweaters 25 percent of 16 and pants 25 percent of 18. The girls have socks 25 percent of 11, hats 10 percent of 2, overalls 25 percent of 15, sweaters 25 percent of 15 and pants 25 percent of 16. The overalls are coveralls, jumpers and onesies, and both pants lists include six diapers.
- The outfits name 77 descriptions, all of them in the map.
- The map's `Clot_HeadBand_Bunny.clz` names `\Resource\Clothes\Bunny Headband.clo`, which is not installed, and no outfit names it. The installed `Red Jumper.clo` is not in the map.

## What the game saves

The baby's appearance record keeps what it wears. `LnzInfo::StreamOut` (VA `0x5e89b9`) writes the two appearance caches and then, when the baby has its clothing, fills 21 garment records of 196 bytes, one for each kind, with `Clothing::SaveClothingSpec` (VA `0x441a26–0x441b6d`). It writes the four bytes of field `0x93cf0` and the 4,116 bytes of the records, then a count and the entries of a list that follows the records, each as two bytes, a length and a string (VA `0x5e89e6–0x5e8ae6`). A worn garment's record holds its kind, its module path and its description path, and an empty record is zero. `LnzInfo::LoadClothes` (VA `0x5e90bf`) puts the garments on again with `Clothing::LoadClothingSpec` (VA `0x4416c9`).

The baby's record writes the poop countdown, the dirty flag and its time (`PetzInfo::StreamOut`, VA `0x6013d8–0x601410`), and later the diaper name and the socks name, 128 bytes each, before the 9-byte marker `pfmagic1` (VA `0x601794–0x60180a`). `PetzInfo::StreamIn` (VA `0x601c0a`) reads the names back (VA `0x602a11–0x602a8c`). On loading, the shell's byte `0x2b` clears the dirty flag (VA `0x58c580–0x58c5d5`), and a dirty diaper after a long absence sets the same flag at a 25 percent chance as a hungry baby does ([loading](feeding.md#care-fields-in-the-save), VA `0x58c712–0x58c753`). Status 2 is not saved, so a baby saved without a diaper loads with status 0 or 1, whatever it wears.

In the installation's reference saved baby, the records follow the second appearance cache, its end mark `0x03bbccaa` and the four bytes of field `0x93cf0`. Record 1 holds the White Diaper, `\Resource\Clothes\White Diaper.clo` and `\Art\Sprites\Toyz\Clot_DiaperWhite\Clot_DiaperWhite.clz`, the other 20 are empty, and the list after them is empty. Its diaper name is `White Diaper` and its socks name is empty.

## In the browser

The prepared pages draw no clothes on the baby and keep no garment records, and the Clothes Closet page leaves the closets' contents out ([what the prepared rooms leave out](rooms.md#what-the-prepared-rooms-leave-out)). The Nursery page takes a diaper status for the baby's movement sounds ([pickup and landing](poses-and-saves.md#pickup-and-landing)). Where the pose view holds the poop, plan 28 makes the diaper dirty as in the original, a dirty diaper can start a cry, and the storage keeps it for the next load ([poop on the pages](autonomous-play.md#poop-on-the-pages)). The Clothes Closet's changing table cleans it, the hand carries the diaper taken off, and the diaper genie takes a dirty one ([the changing table on the pages](#the-changing-table-on-the-pages), [the diaper in the hand](#the-diaper-in-the-hand), [the diaper genie on the pages](#the-diaper-genie-on-the-pages)). The tub is not on the pages ([the bath and the bubble suit](#the-bath-and-the-bubble-suit)). Dressing a baby in the browser is not a small change to the Clothes Closet or Nursery page code, so it is left for a decision. It would need:

- The 123 descriptions read at import into a converted form: the flat rows, the paint balls, the added balls and their lines, and the textures.
- The baby's renderer to restyle balls, to add and remove balls and lines and to apply textures as a garment goes on and off, in each pose and frame.
- The five closets' slots with their garments, the garments as toys the hand carries, and the 3D model of an added garment.
- The put-on and take-off tests for the other garments, the diaper status with the tub, the bubble suit, and the baby's reaction with actions 479 and 480.
- The 21 garment records and the two names in the kept baby, so that a saved baby wears what it wore.

## Checks

- With `BABYZ_GAME_DIR` set, [`test_installed_clothing.py`](../../tests/babyz/test_installed_clothing.py) checks the routines cited on this page through the executable's export table and the tables of the baby, the clothing readings, `Clot`, the garments, the bubble suit and the goal manager, and the import thunks that the cited code calls. It compares the bytes of every range cited here, the calls, strings, globals and class names that the cited instructions name, the kind table and the jump tables of plans 28 and 30. It checks every clothing module's strings, resources, exports, catalogue, section, kind and sprite class, the White Diaper's rows, the sunglasses' scales, the library's `CLOTHES` model and the sound lists that the game's modules hold. It also checks the Clothes Closet module's mirror, ledge and genie, actions 479, 480, 431 and 441, the outfit sections and map of `baby.dat`, and the garment records and names of every adopted save. Run it with `python -m unittest tests.babyz.test_installed_clothing`.
- The same test checks the changing table's ledge and the frames, states and actions that the pages hold for it. [`nursery-crib.test.mjs`](../../tests/babyz/nursery-crib.test.mjs) plays it with authored frames: the drop and its glide, action 582, the take-off, action 441 and status 2, and the lift with its clean diaper. `python -m tests.babyz.check_browser_authored_nursery --changing-table-only` does the same in Chromium through the production handler, and the full run includes it.
- [`diaper-genie.test.mjs`](../../tests/babyz/diaper-genie.test.mjs) plays the diaper in the hand and the genie with authored frames: the hold point, the kind's groups, the friction and the bounce, a dirty diaper carried over the genie that opens it, the gentle release that puts it inside, the drop rectangle, a press that opens and shuts the genie, and the state the room keeps, which the next page shows without the genie's sound. [`nursery-crib.test.mjs`](../../tests/babyz/nursery-crib.test.mjs) checks that the take-off gives the hand a clean or a dirty diaper by the baby's status, and plays the cry of a baby that wants off the table. [`test_room_toys.py`](../../tests/babyz/test_room_toys.py) prepares an authored Clothes Closet with the White Diaper and checks the hidden diapers, the genie's layer, sounds and module, and the line below the room. With `BABYZ_GAME_DIR` set, [`test_installed_diaper_changing.py`](../../tests/babyz/test_installed_diaper_changing.py) compares the routines, table slots, instructions, strings, frames, sound lists, actions, metascripts and groups that [the diaper in the hand](#the-diaper-in-the-hand), [the diaper genie on the pages](#the-diaper-genie-on-the-pages) and [the cry on the changing table](#the-cry-on-the-changing-table) cite with the installation. Run it with `python -m unittest tests.babyz.test_installed_diaper_changing`.
- Routines cited only by their start address were read in the decompiled reading aid. The comparison checks their addresses but does not decode them.
- `python -m tests.babyz.check_browser_authored_nursery --diaper-changing-only` plays diaper changing in Chromium through the production handler, on an authored Clothes Closet with every draw fixed: the take-off that puts the dirty diaper in the hand and the copy in the room's storage, the genie that opens under the carried diaper, the gentle release that throws the diaper away with its storage entry, a press, Enter and Space on the genie with its two recordings, the cry with vocal action 113 and its recording once the baby wants off the table, and the open genie that a reload shows. The full run includes it.
- No garment was put on or taken off in the running original game.

## Not established

- How `PetModule::CreateBaby` draws the kind of outfit and its garments, and which value of the new baby picks the boys' or the girls' lists.
- What the banner shows when a baby cannot take a garment, and what entry 3 of its event texts, which the opening of the diaper genie sets, shows.
- Whether the original keeps the dirty flag of a diaper left in the room over a save. No routine of the `Clot` classes that streams the sprite was found, and `Sprite_Clot_Diaper`'s constructor clears the flag (VA `0x6abc78`), so a dirty diaper probably loads clean. The page keeps the copy's kind, so the diaper stays dirty after a reload.
- Which frame a diaper shows in the hand before its first update. `Sprite_Clot_Diaper::RunUpdate` pushes `GrabbedA` or `GrabbedDirty` while the cursor holds it (VA `0x6abd74`), and the page shows that frame from the take-off.
- Whether the offer test takes a diaper that the hand holds below the baby's face. Its toy type and its answer to slot `+0x350` were not read. The page offers it as it offers the Rubber Ducky, with goal 26 ([the offer test](toys.md#the-offer-test)).
- How the cry on the changing table looks and sounds in the running game. It was not compared with the original.
- What species 1, 2 and 3 of the three readings are, and what the value of the ball data that picks the reading holds for each kind of character.
- The meaning of drama variable 6's values, of emotion 4, the sprite it is about and the vocalizations, and what cue 4, actions 285, 525, 417, 413, 1 and 2 and sounds 2445 to 2451 show or play.
- What the `CLOTHES` script of `BabyzRez.dll` holds.
- Who uses the three bubble hats, and whether ID 15041 belonged to the Bunny Headband that `baby.dat` maps.
- Who answers event 16, a garment taken off, what baby field `0x46f0` and field `0x93cf0` of the appearance record mean, and what the list after the garment records holds.
- What the rest of `BabySprite::RunClicks` does with a press after the take-off (VA `0x586fa8`), and why a take-off makes a new head shot.
- How a cry about a dirty diaper looks in the running game. `HandleBiorhythms` starts it from the time the diaper got dirty ([the crying stage](autonomous-play.md#the-crying-stage)), and the pages play it ([poop on the pages](autonomous-play.md#poop-on-the-pages)), but no cry was compared with the original game.
- What the Red Sunglasses sound like without their sound list.

## Bugs

### Original

| Bug | Summary |
| --- | --- |
| [The Red Sunglasses' sound list has the Black Sunglasses' name](bugs/original/the-red-sunglasses-sound-list-has-the-black-sunglasses-name.md) | The garment asks for `Sounds_Clot_GlassesSun_Red.txt`, but its module holds the list as `SOUNDS_CLOT_GLASSESSUN_BLACK`, so the game finds no sound list for it. |
