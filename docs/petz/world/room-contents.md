# Room contents and spawn inventory

[Documentation](../../README.md) | [World](README.md)

What the original room code constructs in each room (first-fill toys, Lairs, ledges, scenery, timed and
conditional objects) and what the port has checked of it, room by room. A mapped inventory is not a statement that
a room or mini-game is complete: each section says what was checked and what was not, and the testing pages hold
the detail of the checks.

## Counting and evidence

Counts exclude visiting pets, the shared Case/cursor, restored toys and objects
introduced by the player. A registered actor, an actor hosted by the room,
and an actor visible on screen are different populations. Ledges, adjective
regions, nonactor coordinators and backdrop pixels are counted separately.
The native session-ID arguments 1000/4000 are not fixed resulting IDs.

Modes are Shell mode 0 Catz, 1 Dogz, 2 both. Shared Host initialization reads
`Host <name>'s OnceOnly`. An absent value (-1) calls the current-mode fill with
explicit=0. A saved Catz/Dogz mode changing to another mode calls the
complementary fill with explicit=1; a saved value of 2 does not refill.
The routine then stores the current mode, not a cumulative record of filled
species. Source therefore permits further complementary additions after a
downgrade/re-upgrade cycle; that cycle has not been browser-tested here.
“First fill” is an option/initialization condition, not every Go To entry.
Areas can receive that fill during startup, before the final client rectangle.

The browser checkpoints initialized room and nested container inventories
alongside first-fill markers and suitcase availability. A refresh restores the
last complete generation without native shutdown. Repeated abrupt-refresh
checks in both runtimes preserve Family Room stock and a player-placed toy,
including actual pickup after restoration. See [inventory storage](../interface/file-storage.md#room-inventory-across-browser-refresh)
for capture boundaries and legacy-data recovery limits.

The common random fill rectangle starts with the Shell client rectangle;
top becomes `max(bottom-250, horizon at centre)`, then all sides inset by 50.
Separate raw CRT draws shifted right two bits choose x then y modulo
width/height. Check the native draw point at placement time, not the entire
sprite rectangle or an earlier startup placement against later client bounds.

The nine `test_native_{kitchen,arabia,back_yard,asian_temple,fantasy_castle,
beach,haunted_mansion,salon,south_seas}_area.py` modules pin the original
bodies and resources of these rooms, and the implementations were read against
those source maps. This establishes mapped paths, not unobserved browser
outcomes. Code names below are in the code repository's `web/` directory.

## Family Room player-placed Night Lights

Separate public Case-acquired Cat and Paw Night Lights pass outlet placement,
Always Day/Night/Day illumination, mounted refresh for each light, and final
both-off refresh in MAIN and WORKER. Complete room rows and explicit Physical
sidecars survive all three reloads, with zero-owner Close. This is outlet
acceptance in the Family Room, separate from Castle Basket retention; it does
not imply other rooms, every placement or pet use. See the
[outlet checks](../testing/toys.md#night-light-outlet-placement-and-persistence).

## Implemented travel rooms

| Room / original evidence | Mapped constructed objects and placement | First-fill, later events and exit | Inventory gaps |
| --- | --- | --- | --- |
| Kitchen — RealInitArea 10002660; InitTemp 10002dd0 | Four nonactor ledges; three Lairs in modes 0/2 at original rectangles. Ten temporary actors: five Sprite_Cabn cabinets A–E, two windows, two handles, one sink linked to the handles. Cabinet initialization ID arguments 5000–5004; grids 3×3,2×1,2×1,2×2,2×2. Original SPR geometry determines placement. | Green Cat Food Bowl + Brown Water Bowl in 0/2; Gray Dog Food Bowl + White Water Bowl in 1/2, at random fill points. Ten temporary fixtures delete on exit. Cabinets also own live fixed-cell stock actors (seven on a fresh mode-2 fill), listed below; their pictures render those existing children. | Exact mode-2 fixture/stock counts, original SPR geometry, input and two re-entries pass main/worker. Fresh-page stock restoration and isolated Catz/Dogz-to-Both-to-Both upgrades pass both runtimes with the native identity/geometry limits below; player changes and every item interaction remain. |
| Arabia — RealInitArea 10001870; GoTo 100012e0; InitTemp 10001aa0 | Two nonactor ledges [177,352,242,358] and [330,170,445,175]. Four Sprite_StaticVaseLid actors posed on entry. One native selection from Olive Treat Dish, Blue Tasselled Pillow, Genie Lamp, Snake Basket and Nest Bed on each entry. Its random placement rectangle is `[left+50, max(bottom-250,horizon)+50, right-50, bottom-50]`; the horizon is sampled at the viewport center. | RealFillOnce 10001ce0 RET8. Themed toy deletes on exit only while directly Area-owned; a carried toy survives. Four lids delete. Mutt/Siamese host and gem/scarab gifts are conditional, not entry counts. | Unforced sampled-theme abrupt refresh and zero-owner Close pass main/worker; the checkpoint follows the exact original temporary-owner deletion condition ([checks](../testing/rooms-beach-south-seas-and-arabia.md#arabia-and-south-seas-temporary-theme-refresh)). Existing travel/host checks have documented forced-selection/host-roll options. Exact four-lid ownership, original film bounds, two ledges, exit retirement, re-entry replacement and refresh reconstruction pass main/worker in empty-roster mode 2. Controlled first-entry Genie Lamp and Olive Treat Dish pass public Basket containment, same-owner exit/re-entry retention and exact nested native refresh in both runtimes ([checks](../testing/rooms-beach-south-seas-and-arabia.md#arabia-controlled-basket-containment-and-refresh)). The original draw is retained, the selection hook is removed after first entry, and re-entry/reload are unforced; unsaveable loose Olive treats are excluded from persisted-descendant equality. The seven-argument gift adapter and duplicate by-value argument cleanup are corrected; four canonical retained-row adapters have separate component coverage. All six controlled first-host gifts (Ruby, Diamond, Emerald, Sapphire, ScarabA and ScarabB) pass full host retirement/drop, exact native 692-byte row/37-property/RECT restoration through fresh HostLoad and zero-owner Close in both runtimes ([checks](../testing/rooms-beach-south-seas-and-arabia.md#arabia-host-gift-attachment-and-retained-references)). A separate selected ScarabA WORKER check reaches the original Goal 42/Plan 22/action 78/State 25 offer and public same-gift pickup/release; MAIN observes the native 50% skip without reroll ([checks](../testing/rooms-beach-south-seas-and-arabia.md#arabia-selected-gift-offer-and-public-pickup)). Other-gift delivery, MAIN delivery and completed phase-3 departure remain open; the original Scarab reported bug remains open. Unforced gifts, all theme selections and populated carrying remain. Scarab Crunch passes real vase press, cursor catches, win prize and saved statistics ([testing](../testing/mini-games-and-hosts.md#scarab-crunch)). |
| Back Yard — RealInitArea 100029e0; InitTemp 100030f0 | Two nonactor ledges; two Lairs in 0/2. Registered Sprite_Util DistantDog is an event stimulus, not a visible dog. Four temporary props: blinds and three leaves; blinds can be in the Crib while leaves are Area-owned. | Watering Can only with explicit=0; Stick in 1/2. Four props delete on exit. After initial tick+2400, random 30–200 second checks can spawn Flowers.toy selector 1 (Sprite_BFly_X1) outside a screen edge, with a 5% gate and butterfly count below random 2/3. | Main/worker exact mode-2 inventory, re-entry, saved-stock refresh and zero-owner Close pass; separate fresh Catz/Dogz entry/refresh also pass: Watering Can in both, Stick only Dogz, two Lairs only Catz ([testing](../testing/rooms-back-yard-and-asian-temple.md#back-yard-inventory-and-refresh)); restored Stick bounds follow its original fresh 3D orientation. Catz→Both and Dogz→Both upgrades plus a further Both refresh pass in both runtimes: Catz gains exactly one Stick, Dogz retains both stock toys without adding another and gains two Lairs. Native ID reassignment and original Stick projection are verified; Close releases all tracked owners ([upgrade checks](../testing/rooms-back-yard-and-asian-temple.md#back-yard-single-species-to-both-installation-upgrades)). A separate natural blinds opening/countdown/closing cycle, return to Crib, exact exit retirement and fresh reentry pass in MAIN and WORKER ([blinds check](../testing/rooms-back-yard-and-asian-temple.md#back-yard-natural-blinds-episode)); draw evidence uses intersecting geometry, not unobscured-pixel proof. A separate first natural leaf episode also passes MAIN and WORKER: original repetition selection, completed draws of frames 0–14, film-queue completion, exact leaf/film exit retirement, fresh reentry and zero-owner Close. This uses no RNG or clock override and does not claim the rare all-three-leaf branch, night groups or unobscured pixels ([leaf check](../testing/rooms-back-yard-and-asian-temple.md#back-yard-natural-leaf-episode)). Downgrades, complete natural butterfly/host event cycles and player-added contents remain unverified. With the pigs and bunnies switch on, the pig/bunny host is moved into the scene (port fix); off keeps the original invisible host. |
| AsianTemple — GoTo 10002560; InitTemp 10002700 | Snow, Rain and DayToCloudy actors; SleepingMonkey when Area+9d8 is set. Original film bounds and day/night state govern weather. | Bacon Treat Box only with explicit=0, common fill point. Three weather actors delete on exit; shared Area exit owns monkey. MakeHostCharacter is empty. | Published main/worker exact inventory, re-entry, abrupt-refresh Box persistence and zero-owner Close pass ([testing](../testing/rooms-back-yard-and-asian-temple.md#asiantemple-inventory-and-refresh)). Dry-weather day/night transitions, fresh Box checkpoints and refresh pass in main/worker ([testing](../testing/rooms-back-yard-and-asian-temple.md#asiantemple-day-and-night)); controlled-clock visible Snow in worker and Rain in main pass day/night/day-return/off, exact Box refresh, persisted Weather Off and zero-owner Close ([precipitation checks](../testing/rooms-back-yard-and-asian-temple.md#asiantemple-visible-precipitation)). Natural duration and exact dusk/dawn precipitation remain unverified. The obstacle course passes bounded guided WORKER and MAIN wins: public input guides the first three obstacles, and the pet natively jumps through the stationary held Hoop. Saved/fresh statistics match and both native Close snapshots have zero tracked owners ([testing](../testing/mini-games-and-hosts.md#the-obstacle-course)). An unassisted win remains unverified; the intermittent admission/travel disappearance report remains open. |
| Fantasy Castle — InitTemp 10002400; GoTo 10002a50 | One Cat Night Light in 0, Unicorn in 1, odd/even choice in 2 at common fill points. SpellBook; with +9d8 an invisible Sprite_Armor actor plus KnightHostArm and KnightHostHead. Armor is unregistered and not Area-hosted; its two parts are registered and Area-hosted. | RealFillOnce 10002be0 RET8. Initial groups: book magicBookclosestill, head AsleepHoldstill, arm reststill. Carried themed toy survives exit; book/mini-game owners retire. No ordinary host. | Mode-2 unforced inventory, two exits/re-entries, abrupt refresh and zero-owner Close pass main/worker; both themed branches occur naturally. Live checkpoints omit only the directly Castle-owned temporary, matching native exit ([inventory checks](../testing/rooms-castle-and-haunted-mansion.md#fantasy-castle-inventory-and-refresh)). Four additional Catz/Dogz checks pass main/worker: fixed Cat Night Light in mode 0 and Unicorn in mode 1, retained five-owner exit retirement, empty temporary save rows, refresh singleton and zero-owner Close, using authentic resource availability with unforced clocks/RNG. Dogz Unicorn also passes public Basket containment, exact nested retention across exit/re-entry and refresh, and zero-owner Close in both runtimes ([checks](../testing/rooms-castle-and-haunted-mansion.md#castle-unicorn-geometry-and-basket-retention)). Cat Night Light also passes public Basket containment, exact nested exit/re-entry and refresh, and zero-owner Close in Catz MAIN/WORKER ([checks](../testing/toys.md#night-light-container-ownership)). A separately Case-acquired Paw Night Light also passes Basket retention and exact refresh in Catz MAIN/WORKER while the natural Cat/book retire and recreate; this is not Haunted Mansion stock or wall-outlet acceptance ([checks](../testing/toys.md#night-light-container-ownership)). Pet-carried export, pet-use and mode-specific mini-game workflows remain outside these checks. Mr Knight passes a real knight press, button choices, a win prize and saved statistics ([testing](../testing/mini-games-and-hosts.md#mr-knight)). No outlet for Cat Night Light is original. |
| Beach — InitTemp 10002da0; GoTo 10002cd0 | Four prop actors: two clouds, plane, Ocean Wave; not necessarily simultaneously Area-hosted/visible. Always one Beach Ball/Fish Bone/Stick; independent 30% gates add Hermit Crab and one Green/Purple/Red/White Shell. Toys use common fill points. | First-fill Green Flying Disk in 1/2 at (140,350). Initial wave deadline tick+20×(5+r%10). Cloud/plane timers and wave events change visibility. Gated wave crests can create Driftwood, Fish Bone, Red Boomerang, Plate of Leftovers, Catz/Dogz Plush, Red/White/Purple Shell, Hermit Crab; waves also carry toys away. | Unforced sampled-theme refresh and zero-owner Close pass main/worker with exact Green Flying Disk preservation; worker naturally observes both entry crab and shell before checkpoint ([checks](../testing/rooms-beach-south-seas-and-arabia.md#beach-temporary-owner-refresh)). The live checkpoint follows all three original cleanup rules. Exact four-prop/film inventory, retirement, new owners on re-entry and reconstructed refresh inventory also pass both runtimes, with no Lairs or ledges. Four authentic Catz/Dogz cases pass both runtimes with no Green Flying Disk/saved row in mode 0, exactly one preserved Disk row in mode 1, and the same exact fixture/film, exit, refresh and Close gates. Main Catz naturally observes a crab. All optional combinations, full timer/wave cycles, hand-carried export, populated interactions and live mode changes remain. A selected WORKER wave delivers a native-chosen Red Shell; public Wicker Basket containment, room exit/return, exact nested refresh and zero-owner Close pass ([selected delivery check](../testing/rooms-beach-south-seas-and-arabia.md#beach-selected-wave-delivery-and-basket-retention)). WORKER controls only the first chance result after its original draw. A separate MAIN check also passes with an explicit Driftwood selection after the complete original selector runs; its fresh projected size is verified at InitToy. Neither establishes natural frequency. Selected-toy tests are not random-branch coverage. A separate [player-toy wave observation](../testing/rooms-beach-south-seas-and-arabia.md#beach-player-toy-wave-observation) confirms Green Shell capture and partial sinking, but not deletion, refresh or Close; the retained live actor matches the audited original wave-parking behavior. |
| Haunted Mansion — GoTo 10003650; FillOnce 100039c0 | Eyes and Bat; clock when +c7d is set (constructor sets it), plus minute/hour/pendulum/drawer actors; SleepingMrBonez when +9d8 is set. Bat starts registered, not automatically Area-hosted. Original film bounds/offsets place props. No InitTemp actors. | Haunted Box only with explicit=0; Scarecrow Ragdoll + Spider Snacks Box in 0/2; Paw Night Light in 1/2. Minute 0 attempts one hourly toy at (140,550) when slot empty; minute 1 deletes only if still at that point, otherwise clears the slot. Mode tables 54/53/57 names. Exit deletes fixtures and owned clock parts. | Mode-2 published browser inventory, Family Room re-entry, abrupt-refresh restoration and zero-owner Close pass main/worker. Seven registered props plus the unregistered Clock owner and four first-fill toys are checked; original saved-ID collision handling is verified ([inventory checks](../testing/rooms-castle-and-haunted-mansion.md#haunted-mansion-inventory-and-restoration)). All 164 hourly entries pass native removal/retention checks. Separate authentic-resource Catz 0→2→2 and Dogz 1→2→2 stock/refresh sequences pass both runtimes with counts 3→4→4 and 2→4→4, exact saved fields, source-proven ID remaps (including nested-snack collisions on Both refresh), and zero-owner Close ([upgrade checks](../testing/rooms-castle-and-haunted-mansion.md#haunted-mansion-species-upgrades)). This test-only installation fixture is not a mode toggle. A separate isolated-calendar first-gift workflow passes WORKER and MAIN: public movement, the original minute-one semantic-point retention branch, committed Host rows, abrupt reload with exact pre-Init restoration and a fresh public pickup, then zero-owner Close. WORKER observed Striped Circus Ball; MAIN observed Catz Plush. The clock override changes only that runtime’s reported minute, with native selection/RNG untouched; this does not establish natural wall-hour cadence or every gift’s public pickup ([hourly gift check](../testing/rooms-castle-and-haunted-mansion.md#haunted-mansion-moved-hourly-gift)). Populated mode-specific play, clock/mini-game gate variants and naturally timed visible hourly behavior remain. Mr Bonez passes real press, pet placement, win prize and saved statistics ([testing](../testing/mini-games-and-hosts.md#mr-bonez)). |
| Salon — RealInitArea 10004580; InitTemp 10004740; GoTo 10004ca0 | Thirteen room actors: closet, two windows, Snow/Rain/cloud, Sponge/Towel, five shower parts. One nonactor ledge and one nonactor shower coordinator. | Wood Cat Brush in 0/2 first fill. Twelve temporary actors retire/recreate each visit; closet persists. No host or mini-game. | Exact public entry/re-entry, shower on/off, native sound routing, active-shower abrupt refresh and zero-owner Close pass main/worker. The persistent Wood Cat Brush retains its ID, selector, 37 properties and rectangle; only exact temporary Sponge/Towel owners are omitted from checkpoints. Fresh Catz/Dogz entry and same-installation refresh also pass both runtimes: Catz has one brush, Dogz none; both recreate Sponge/Towel and close with zero owners. Real painting followed by Towel contact, exact reset persistence and zero-owner Close also pass both runtimes ([testing](../testing/salon-and-clothing.md#salon-towel-color-restoration)). Cat Sponge contact and exact paint preservation through Save/reload pass both runtimes; the original male dog also passes the same contact/preservation workflow in both runtimes with zero-owner Close ([testing](../testing/salon-and-clothing.md#salon-sponge-contact-and-paint-preservation)). Catz/Dogz-to-Both upgrades and a further Both refresh pass in both runtimes with exact saved stock and source-proven ID collision handling ([upgrade checks](../testing/salon-and-clothing.md#salon-installation-upgrades)). MAIN and WORKER native-selected Rain visibly advances through public day/night/day and Weather Off, with zero-owner Close ([weather check](../testing/salon-and-clothing.md#salon-visible-precipitation)). Active Rain (WORKER) and Snow (MAIN) also pass abrupt reload followed by public Salon re-entry, preserved night/weather preferences and fresh dry-controller reconstruction, with zero-owner Close of the new runtime. Full Snow-cycle/natural-duration weather checks, downgrade cycles, broader pet interactions, audible output and player-added contents remain. Detail below. |
| South Seas — RealInitArea 10001a90; InitTemp 10001b00 | Registered Sprite_Ship plus one attempt from 18 themed toys. Common fill points except message bottles' original coordinate rule. No ledges or Lairs. | RealFillOnce 100021b0 RET8. Ship deletes on exit; themed toy deletes only if directly Area-owned. Bulldog/Tabby host and held gift are conditional. Empty original region 0 prevents natural holes. | All eighteen themed factories implemented; Chest latch and re-entry pass main/worker. Original-resource cat/dog tests pass mouse containment, loaded carrying and native retirement. Three unforced visits and a natural full ship cycle pass in each runtime. Sampled saveable-theme abrupt refresh, exact canonical Ship/owned-film reconstruction and zero-owner Close also pass both runtimes with the original exact-owner exclusion ([checks](../testing/rooms-beach-south-seas-and-arabia.md#arabia-and-south-seas-temporary-theme-refresh)). Real basket-contained theme retention, exact nested refresh and zero-owner Close pass for worker Coconut and main Green Message Bottle ([checks](../testing/rooms-beach-south-seas-and-arabia.md#south-seas-basket-contained-theme-retention)). All seven controlled gifts (Ruby, Diamond, Emerald, Sapphire and DoubloonA–C) pass reciprocal attachment, public exit/actual host retirement, exact native checkpoint/fresh HostLoad restoration and zero-owner Close in both runtimes after the by-value goal-reference cleanup correction; natural frequency and Goal 42/player handoff remain unverified ([gift check](../testing/rooms-beach-south-seas-and-arabia.md#south-seas-host-gift-attachment-adapter)). Controlled Coconut pet-held cleanup, departure drop into the old room and identical-item return pass in MAIN and WORKER; other themes, natural goal selection and broader cycles remain ([checks](../testing/rooms-beach-south-seas-and-arabia.md#bounded-south-seas-pet-held-theme-attempt)). Detail below. |

Detailed source maps remain in `native-<room>-initialization.js`,
`native-<room>-lifecycle.js`, `native-<room>-props.js` and the corresponding
[scene runtime sections](../engine/README.md). This table is a mapped inventory;
per-object initial-state and application tests remain required where gaps
are listed.

Family Room and Adoption Center are mapped below, with their existing
component/original-resource checks distinguished from complete public room
acceptance. Nursery inventory also passes public family admission, re-entry,
refresh and zero-owner Close in both runtimes, as detailed below. Editor construction and data-dependent contents are mapped
below; its default inventory, re-entry, refresh and active-Editor Close pass in
both runtimes. Custom-scene contents retain separate acceptance requirements.
Circus is implemented and included in the published catalog; its detailed
inventory and verification are below. Wild West is published; see below.

## Family Room: first-fill toys, Lairs and scenery

`Family Room.env` RealInitArea `100037d0`, RealFillOnce `10003af0`, region
setup `10003bf0`, InitTempAlpo `10003e00` and KillTempAlpo `10004190` are
implemented. The shared OnceOnly option rules above apply. Returning to the room does not
repeat first fill.

| First-fill item | Native placement point | Condition |
| --- | --- | --- |
| Cuckoo Clock | (140,55) | explicit=0 |
| Yellow Picture Frame | (547,55) | explicit=0 |
| White Pillow | (355,405) | mode 0/2 |
| Wool Scratching Post | (85,470) | mode 0/2 |
| Blue Pillow | (428,430) | mode 1/2 |
| Blue Dog Brush | (380,109) | mode 1/2 |

Fresh option state therefore creates **4/4/6 toy actors** in Catz/Dogz/both. Both runtimes
also pass same-profile Catz-to-Both-to-Both and Dogz-to-Both-to-Both refreshes:
**4 → 6 → 6**, exact saved properties and rectangles, and zero-owner Close.
New complementary stock is created before saved rows load, so original ID
collision handling remaps old stock during the upgrade; the next Both-mode
refresh preserves those IDs. See [mode-upgrade acceptance](../testing/rooms-general.md#family-room-species-upgrades).

The stock Cuckoo Clock also passes [public wall remount and abrupt refresh](../testing/earlier-game-toys.md#cuckoo-clock-public-remount-and-refresh)
in MAIN and WORKER: its committed signed ID, rectangle, 37 properties and
separate Physical byte reload into a fresh canonical owner, then a second
public remount and 40 healthy updates complete. The passive observer records
original `+19c` completion and overlay reset; no clock, RNG or actor values are
injected. Only the new runtime receives verified native Close. Hourly sound
and pet use are outside this acceptance.

An explicit complementary-mode fill omits the clock and picture frame. These
are native draw-point arguments, not final sprite corners: film geometry,
physics and placement constraints can change observed bounds.

RealInitArea also owns two nonactor ledges, `[320,115,735,125]` and
`[125,235,205,250]`, in every mode. Modes 0/2 own two `Sprite_Lair` actors;
mode 1 owns none. Their actual bounds come from `FamilyRoom_Lair_A.spr` and
`FamilyRoom_Lair_B.spr`, sequence `LairA`, rather than the last ledge's scratch
rectangle. The Lairs are Area-owned Hosts, not Case toys. Mouse distribution
uses the shared Area/Lair path and is not a third first-fill toy list.

Each entry constructs five scenery actors, all registered and admitted to the
current Area: Fire (`+c6c`), Window (`+c70`), Snow (`+c74`), Rain (`+c78`) and
DayToCloudy (`+c7c`). The RTTI names the classes Sprite_Fire (`+c6c`),
Sprite_WinF (`+c70`), Sprite_FR_Weather (`+c74`, `+c78`) and
Sprite_DayToCloudy_FR (`+c7c`); the port's `native-family-room-background.js`
names the Fire's kind `'background'` and DayToCloudy's kind `'fire'` (see
[A script's look-at and hold targets](../engine/look-targets.md#a-scripts-look-at-and-hold-targets)).
Fire and Window include their film-defined interactive
regions; their knobs/window parts are not additional toy actors. Snow/Rain
owners exist even while weather is inactive. Window open and Fire burn state
read their native options; day/night and cloud transitions control the weather
films. KillTempAlpo deletes these five owners and clears the slots. Lairs and
first-fill toys are separate from that temporary scenery teardown. Backdrop
bitmaps, SurfaceMap and adjective regions are nonactor data.

`native-family-room-startup-original.test.mjs` checks all three modes with
original resources: before entry scenery, direct child counts are **6/4/8**
(the first-fill toys plus Lairs), with two ledges and two/zero/two Lairs.
`native-family-room-background-integration.test.mjs` separately checks the
five original scenery resources. Focused tests cover all mode/explicit fill
branches and live ownership/callback order.

The public-page inventory check passes in both runtimes with combined mode and
an empty pet roster. Real Go To travel creates six stock toys, two Lairs, two
ledges and five scenery actors, with thirteen distinct Area-owned actors and
loaded film frames. Mouse input turns on the fireplace and opens the window.
Leaving frees all five scenery owners and retains the eight stock/Lair owners;
returning creates five fresh scenery owners without duplicating the stock.
Fire and Window native options restore on re-entry and in a fresh page after
Close game. The close audit ends with zero tracked native heap/global owners,
locks, retained bytes, automatic frames and audio interfaces
(`tests/petz/check_browser_native_family_inventory.py`).

No named default toy or scenery constructor is missing from this map. Remaining
inventory acceptance includes separate Catz/Dogz public re-entry, restored or
player-added toys, changing weather and populated interactions.

The stock Wool post also passes central public placement with its original
approach boundary in a WORKER page. A single original supplied-target scratch
filter rejects the current pet/target setup, so that bounded attempt establishes
neither completed scratching nor saved scratch effects. Earlier post restoration
and controlled Burlap completion evidence remain separate; see
[scratching-post selection and restoration](../testing/toy-families.md#scratching-post-selection-and-restoration).

## Adoption Center: toys, adoption controls and notice-board owners

`Adoption Center.env` RealInitArea `10002820`, RealFillOnce `10002d10`, region
setup `10002b40`, entry `10003140` and exit `100031c0` are implemented.
RealFillOnce ignores the explicit argument, but the shared OnceOnly option
still decides whether it runs and which complementary mode it receives.

| First-fill item | Native placement point | Condition |
| --- | --- | --- |
| Milk Bottle | (112,315) | mode 0/2 |
| Yarn Ball | (495,435) | mode 0/2 |
| Bone | (200,415) | mode 1/2 |
| Rubber Star Ball | (85,338) | mode 1/2 |

Fresh option state creates **2/2/4 toy actors**. RealInitArea creates one
nonactor ledge `[720,191,975,193]` and no Lairs. It also constructs and
Area-admits the persistent `Sprite_Adpt` owner. Its `InitAdpt4dd400` constructs
one Door actor and inserts it into the Sprite_Adpt Host at index 0. The four
`ButtA`–`ButtD` control rectangles and two `IconA`/`IconB` anchors are filmstrip
geometry, not six additional scene toys. Four CatF/CatM/DogF/DogM icon strips
and the mode-specific `SizeA` frame serve that existing owner. Candidate pets,
loaded thumbnails and selected adoption pets are separate changing populations.

Entry creates a SmallPost `LostFoundBoard` owner at Area `+c74`; its initializer
constructs and owns a LargePost child. Both actors join the current Area, with
original depths -50000 and 20000 and original SPR frame-zero bounds. The
SmallPost destructor owns LargePost deletion; the latter owns its displayed
pet actors. Exit kills the current adoption pets through `Sprite_Adpt`, then
the Area exit path deletes these temporary notice-board owners. The persistent
Sprite_Adpt and its nested Door are not recreated by that temporary helper.

Existing original-resource tests check first-fill modes, Sprite_Adpt/Door
ownership and the two-post admission; the mode-0 entry fixture also constructs
the shared weather-particle population. Those particles, visiting pets, the
Case/cursor and the common renderer are not extra Adoption-specific toys.
No named first-fill toy constructor is missing. Exact mode-2 public inventory,
real re-entry, stock-ball pickup/drop, refresh and zero-owner Close pass in
main and worker. The persistent Sprite_Adpt/Door retain identity across visits;
both notice-board owners retire and are replaced. All four live toy rows match
the committed IDs, selectors, rectangles and 37 descriptors. Restored Milk,
Yarn and Rubber Star Ball remain exact; Bone keeps its saved left/top and other
fields while original Init3D recomputes its drawn extents from fresh orientation.
A passive Host::Load trace verifies that boundary, rather than allowing arbitrary
rectangle changes. Candidate pets/weather remain unforced and separate from
required owners. Separate same-mode Catz and Dogz refresh checks pass
both runtimes too: exact Milk/Yarn versus Bone/Star stock, the same persistent
and temporary owner lifetimes, committed rows, OnceOnly mode and zero-owner
Close. These do not test installation upgrades. Both Dogz restores observe
unequal 57-DWORD frame states and verify Bone projection; no equal-branch
browser coverage is claimed. Additional player-added toys and prolonged
candidate interactions remain separate. See
[Adoption inventory checks](../testing/adoption-and-pet-files.md#adoption-center-inventory-and-refresh).

After the initial `tick+2400` deadline, the every-20-tick update checks
strict deadline expiry, reschedules another 2400 ticks and takes a 10% gate.
The complete `10002f18` continuation counts available direct children whose
adjective 2 equals 3. With fewer than two, it loads `Flowers.toy` selector 1
(`Sprite_BFly_X1`), initializes the butterfly and admits it outside one screen
edge. This is a timed butterfly event; first fill does not add a potted flower.

`native-adoption-butterfly-original.test.mjs` enters the original room, then
controls the timer and five caller random draws to exercise admission, with
the inherited Area update isolated for this component check. The factory,
resource loading, properties, placement and scene membership use their
native defaults. Factory/property randomness and the next 20 complete butterfly
Host updates use the real generator. Explicit native removal and deleting
destruction free the butterfly and its film, retaining the original empty child
slot and restoring the fixture's automatic-frame baseline. This is controlled
component acceptance, not an observed natural spawn or public-browser soak.
Source checks include the complete
867-byte update, all eight unwind states, pointer-fed predicate appends and the
butterfly's inherited adjective setter.

For these two room maps, the component inventory and lifecycle tests and the
original-source checks cover initialization, backgrounds, teardown, controls
and update bodies.

## Nursery: initial stock and per-visit fixtures

The original Nursery owns two nonactor ledges, `[710,299,840,304]` and
`[150,348,375,353]`, and no Lairs. With explicit=0, first fill adds one
Enchanted Box with selector 0 at the native random/floor-bounded point.
Every visit constructs Window and Mobile actors. Exit deletes those two
fixtures; the Box is retained.

`tests/petz/native-nursery-original.test.mjs` passes two visits and 20 ordinary
updates with the same Box instance, replacement Window/Mobile owners and
retirement of the previous pair; automatic frames balance. The source check
`test_original_stock_ledges_and_temporary_only_retirement` pins the complete
230-byte fill, 449-byte initialization and 57-byte cleanup bodies; the
inheritance/property group passes 10/10. This establishes same-session stock
and fixture ownership, not fresh-page persistence or family/birth behavior.

The production-page inventory check passes main and worker using the
unchanged family save exported by the existing birth workflow and its matching
platform calendar. Normal mother/children admission enters Nursery; real Go To
exit and Case readmission retire/recreate Window and Mobile while retaining the
same Box. Public File > Save Petz and refresh preserve the Box's committed ID, selector,
rectangle and all 37 descriptors, plus the unchanged durable family file and
live mother/dependent-child links. Close releases all checked owners. This adds
room acceptance, not new birth evidence or interactive Window/Mobile coverage.
See [command and logs](../testing/breeding-and-family.md#nursery-and-required-enchanted-box).

Nursery first fill reads the numeric left edge of the canonical Shell RECT
for its floor query and Box placement range. Original-source and
canonical-shell tests verify the point, the explicit-fill gate and the
random-call order. Initial spawn-point parity is component evidence;
the browser records the Box after ordinary updates.

A separate public Window check passes in MAIN and WORKER: three clicks prove
both open/close sound-event pairs and matching film groups. Public exit writes
the exact Open byte during original teardown; fresh-owner re-entry and page
refresh restore the same option key and open group. Exact Box checkpoint and
fresh HostLoad fields, family readback and zero-owner Close also pass. A second
mode commits the live Window Open byte without room exit, then restores it after
page refresh in both runtimes. Recovery begins at the successful safe checkpoint;
refreshing before that commit can retain the prior value
([checks](../testing/breeding-and-family.md#nursery-window-toggles-and-saved-open-state)). Mobile public
Start/Turn/Stop, restart then exit while running, exact actor/film/mixer
retirement and fresh idle re-entry also pass both runtimes. These are native
sound-callback and ownership checks, not audible-output or active-playback
refresh guarantees; new birth remains separate
([Mobile checks](../testing/breeding-and-family.md#nursery-mobile-playback-and-running-owner-retirement)).

The stock Enchanted Box also passes a public open/play/close cycle in both
runtimes. Its original `TYenchbx_jingle.wav` starts with OpenA, loops through
SpinA, and is stopped and rewound by the owning mixer when CloseA begins.
RestA and 40 later updates complete with the same Box owner, followed by
zero-owner Close. This verifies native playback calls, not sound heard at the
speakers or persistence of active playback
([Box playback check](../testing/breeding-and-family.md#nursery-enchanted-box-playback)).

Pet State 18 and State 24 pickup dispatch also recognize the retained Enchanted Box and
its Haunted Box counterpart, reaching their original no-op `SetUsed` callback.
Real-box regressions cover both routes. A selected original Bring instruction
also passes the stock Box's State 24 callback in WORKER, followed by 40 healthy
updates and zero-owner Close; it does not complete the Bring plan or verify a
post-fix State 18 callback. The earlier natural sow State 24 failure did not
capture its target identity, so it is not attributed to the Nursery Box solely
from the room inventory. See
[callback evidence and timing limits](../testing/performance-drawing.md#changes-that-came-out-of-these-measurements).

The two ledges (Ledge ctor flags `+28` 0 and `+29` 1) are stored as their
ledge records, so `GetLedgeList` (`4ae420`) lists both in its `+29` pass as the
original does, and with `includeAll` (the physics release `ledges()` call) it
links its temporary SmartPtr to a real record. The pending allocation of a
ledge stays a JS local for the unwind and is not published in the automatic EH
slot before the Ledge constructor runs: published raw bytes would become the
heap's reference for the ledge, and `+658` would resolve to bytes without the
ledge's fields. See
[Nursery and required Enchanted Box](../testing/breeding-and-family.md#nursery-and-required-enchanted-box).

## Editor: initial owners and custom-data contents

Original `Editor.env` RealInitArea `1000f160` creates **one Lair**, with
initial rectangle `[1100,275,1101,276]`, and admits it to the Area. It adds no
fixed ledges. RealFillOnce `10010190` is `RET8`, so there is no automatic toy
stock for any Catz/Dogz mode. The Lair's native session-ID argument is 1000,
not a fixed final ID. Mouse distribution `1000f030` sends screened live mice
to this first Lair without choosing a random host; its `Host+14` call centers
each Mouse and removes its previous parent before admission.

| Owner | Construction and lifetime | Count interpretation |
| --- | --- | --- |
| Icons filmstrip | Lazily loaded from `editor/icons.spr` into the module's cached pointer; final shutdown destruction releases it. | One shared filmstrip, not an actor or room toy. |
| Lair | Owned through the Area's Lair vector; retained separately from per-visit Editor cleanup. | One actor/Host, initially outside the ordinary game canvas. |
| Horizon outline | `InitTempAlpo1000c510` constructs and initializes it when absent, registers then immediately unregisters it, and retains the owner at `+cf0`. Default points are `(0,256)` and `(1024,256)`. | One editing owner, not an extra pet/toy in the ordinary actor registry. Selection can change its visibility/membership. |
| Drawing port and listener | Editing mode creates a 500×500, 24-bit drawing port and registers the Area's embedded timer listener once in the Application list. Custom-scene mode 22 skips this editing setup. | Nonactor rendering and callback owners, not additional room objects. |

Outline/object vectors start empty in a new Editor state. The six category
vectors, additional object list, optional singleton and per-object child
pointers are populated from scene/editor data; they are not a fixed set of
props to add to the initial inventory. Selection shows/hides the relevant
outlines. Object-state options use the scene name, scene index and object
index, and can reset an existing wrapped prop; they do not manufacture a
standard room-stock list.

The custom `.env` factory `1000bdc0` and name initializer `1000be40` create a
mode-22 Editor Area with a 96×128 SurfaceMap, owned name, the same one-Lair
placement, and sound initialization. That establishes the outer owner setup,
not a universal custom-file inventory. Scene loading at `100101a0`, the
`1000d910` reader, saved-state restoration and serialization are implemented in
`native-editor-open.js`, `native-editor-area-state.js` and
`native-editor-save.js`. Existing public checks cover describing/saving a scene,
Go To exit/re-entry, opening after refresh, ZIP backup restoration, selected
object editing and embedded media. Mode-22 opening also runs ordinary updates
and exits while preserving the Editor state. These are tested selected files;
file-dependent geometry, props and sounds have no universal object counts.

`KillTempAlpo1000c730` handles the modeless dialog/menu and mode-specific saved
state, disables temporary high-color surfaces, then calls `1000bc20` to delete
the drawing port, Horizon and owned content-vector entries. It does not treat
the cached Icons filmstrip or the retained Lair as per-visit props.

Evidence is the complete original bodies in
`tests/petz/test_native_editor_{area_initialization,custom_scene,outline,object_state,area_exit}.py`
and their component tests. Actual constructed Mouse/Lair regressions cover
repeated transfer without stale child rows in both shared Area and Editor
distribution. Existing main/worker public acceptance covers original page 0,
Advanced/menu interaction, ordinary updates and the separate save/open/object/
media workflows in `check_browser_native_editor_{save,open,objects,media,sounds}.py`.
A separate `check_browser_native_editor_inventory.py` passes in main and worker:
the initial Lair, Horizon, 500×500 draw port, seven empty vectors, unique timer
listener and retained Icons have exact ownership checks. Real Go To exit retires
the Horizon/draw port and clears temporary pointers/vectors; re-entry preserves
the Lair/Icons and creates new temporary owners without duplicating the listener.
Refresh rebuilds the same fresh inventory. Public Close while Editor remains
active releases all measured owners. No custom-file count or complete edit/export
claim follows; see [Editor testing](../../testing/README.md) for the corrected port teardown routes.

## Kitchen: cabinet stock is live nested content

Original EXE RealFillOnce `4e0430` and Host::InitFillToyz `4c09c0` load each
named `.toy`, initialize it with `(1,0)` and move the actual actor into a
fixed cabinet Host cell. A nonempty cell returns without loading a replacement.
The displayed item is that child's Away-frame drawing, not a placeholder that
creates a toy when clicked. These children are separate from the ten direct
room fixtures and the Area's first-fill bowls.

| Cabinet / grid | Native fixed-cell stock | Fill condition |
| --- | --- | --- |
| A / 3×3 | Plate of Leftovers at 4 | explicit=0 |
| A / 3×3 | Milk Bottle at 0; Cheese at 2 | mode 0/2 |
| B / 2×1 | Flea Spray Bottle at 0 | explicit=0 |
| C / 2×1 | None | Original jump-table branch performs no fill. |
| D / 2×2 | Bone at 1 | mode 1/2 |
| E / 2×2 | Fish Treat Box at 2 | mode 0/2 |
| E / 2×2 | Chicken Treat Box at 1 | mode 1/2 |

Thus fresh option state and empty cells produce five stock actors in mode 0,
four in mode 1, or seven in mode 2. Existing cells and OnceOnly options affect
later fills; do not assume these fresh counts after taking items or re-entry.
`native-kitchen-cabinet.js` maps the complete fill bodies;
`test_native_kitchen_cabinet.py` pins their original bytes and
`native-kitchen-cabinet.test.mjs` checks all cabinet/mode/explicit combinations.
`python -m tests.petz.check_browser_native_kitchen_inventory --runtime main` and
`--runtime worker` verify the combined-mode, empty-roster Kitchen:

- Four ledges, three Lairs, ten temporary fixtures, four first-fill bowls and
  all seven live cabinet children, including their canonical owners.
- Fixture bounds independently read from original SPR descriptors; window
  bounds follow OpenA/ClosedA and sink bounds follow the actual animation frame.
- Real input opens cabinet B and window A and turns on the hot tap. These
  settings survive two exits and returns; each exit retires all ten fixtures.
- First-fill stock uses the exact cells above. Restored stock follows native
  nearest-empty-cell placement, verified by a delegating observation of parent
  insertion. A second return removes that observer and checks the production
  loader's own parent dispatch. All seven modules remain in their cabinets
  with valid unique live IDs; the four Area bowls are not duplicated.

Main entry/observed return/uninstrumented return ticks are 69/173/274; worker
65/170/249. Both finish with zero automatic frames/bytes, paint owners and
display leases, no errors and an unchanged original Kitchen.env hash. 

Adding `--relaunch` closes through **Close game > Yes**, checks that all tracked
native owners have been released, and opens a fresh page in the same isolated
browser context. Both runtimes restore the same four bowls, seven cabinet
children, ten fixtures, four ledges and three Lairs, with valid unique live
IDs. Cabinet B and the left window remain open. Worker entry/returns/fresh
Kitchen ticks are 65/156/231/60; main ticks are 71/162/237/71. 

The 27 saved registry values and two large-value files (2,768 and 2,076 bytes)
survive the page change byte for byte before native startup. Startup then
resaves restored cabinet positions: original horizontal placement uses
`(rand() >> 2) % 6 - 3`, so successive placements can differ by up to five
pixels. The check permits only equal changes to each row's left/right x
coordinates within that bound; widths, y coordinates, IDs, module names,
attributes and all other row bytes remain exact. The four-bowl file remains
unchanged.

A separate public Paint stack check in the empty-roster, Both-mode Kitchen
passes in both runtimes. Can 141 and Brush 142 retain their IDs, selectors,
all 37 saved properties, color 7 and reciprocal parent/child ownership. All
nine saved rows are consumed exactly on re-entry and refresh, while current
geometry follows native cabinet placement and Can mouth positioning. After
exit, the Can retains ListSize 1, a 692-byte AlpoInfo row, OnceOnly 2 and both
color options. Strict Close releases all tracked owners; source pins are
unchanged. This covers the tested Paint stack and seven stock modules, not
every toy or container. See [nested retirement](../testing/rooms-kitchen-and-family-room.md#kitchen-nested-inventory-retirement).

Window and tap options use the original signed actor ID in their key. In the
fresh-page fixture, the old `Sink 1024's WarmPour=1` survives, but the new Sink
has ID 1021 and reads the absent key's default 0. Its tap therefore starts off.
The original exit destructors also write four new default-zero keys for the
new Sink/handle IDs. Both runs add four such keys; the test permits only current-ID
default-zero additions and retains all old options. It does not claim tap
state persists across changed IDs.
Isolated Catz-to-Both-to-Both and Dogz-to-Both-to-Both checkpoints pass main
and worker: fresh two-bowl/five-or-four-cabinet stock becomes four bowls/seven
children, with three Lairs in Catz/Both and none in Dogz. Each room/cabinet
OnceOnly marker is checked, old saved values survive through their native
restore paths, and unchanged-Both adds no stock. All four final Close checks
leave zero owners. See [Kitchen exact inventory and installation
upgrades](../testing/rooms-kitchen-and-family-room.md#kitchen-exact-inventory-and-installation-upgrades). Arbitrary player-added/nested
contents, alternating species cycles and every item interaction remain
separate acceptance gates.

Host::Load `4c15d0` saves no cabinet cell index in its 0x2b4-byte AlpoInfo rows.
It restores the rectangle and attributes, initializes the toy, loads nested
contents, then invokes the parent's insertion method. Cabinet `4dfc00` selects
the nearest empty cell from the toy's resulting draw point. A restored item
can therefore occupy a different cell from its first fill. Original AlpoInfo
`4c0390` stores the current thumbnail rectangle through toy `+28`; it does not
unscale it first. Milk/Bone InitToy reconstructs 3D state before insertion;
MoveFrameRect skips projection only when its 57-DWORD state comparison is
equal. The upgrade check observes this predicate and verifies exact projected
extents, nearest cell and Away-frame placement instead of applying a general
rectangle tolerance. The original
`4a6ff0` also replaces a saved transient toy ID when another live actor already
uses it; this does not change saved pet identity.

`4dfc00` ends with the placed toy's `+2cc` and then its `+1cc`. The fill toys
import the RET `4098f0`, but a Wicker Basket or Nest Bed (Sprite_Bask) runs
PutStuffInShelf `493560`: its own children go to the Case, or to the Area if
they are not caseable. A basket reaches a cell: Sprite_Bask `4931e0` makes it
caseable (`+365d`), and GetDropTest `4dfa90` answers 2 for an open cabinet
unless a pet is in the basket (`+210` GetContainsPet). The port routes
that `+1cc` (`tests/petz/native-kitchen-cabinet.test.mjs`).

An open cabinet draws its `DoorA` frame, which holds both the interior and the
open door, and then each stored item's AwayA frame (`Draw` `4e05b0`). The cells
come from the rectangular `ToyzA`. In cabinets C, D and E it reaches under the
slanted open door, so the original draws an item beside the door in front of
it. The port draws such an item behind the door: the screen pixels from the
door's inner edge outward are kept across the item's draw. The edge comes from
the original cabinet art, per `ToyzA` row. Cell placement and item rectangles
are unchanged, and no stock item reaches a door edge. See
[An item in a Kitchen cabinet is drawn over the open door](bugs/original/cabinet-item-drawn-over-the-open-door.md).
In widescreen the fridge draws a wider picture of the whole open fridge instead, see
[Widescreen playrooms](extended-rooms.md#artwork-and-lighting).

## Salon: exact inventory

A separate [visible weather check](../testing/salon-and-clothing.md#salon-visible-precipitation) passes
MAIN and WORKER Rain day/night/day and Weather Off, using a controlled OS clock and
original weather selection. It verifies actual advancing Salon film draws,
unchanged temporary owners and strict Close. A separate active Rain WORKER/Snow
MAIN check passes abrupt reload, public Salon re-entry, persisted night/weather
preferences and fresh dry-controller reconstruction, then Weather Off and
zero-owner Close of the new runtime. This does not continue the interrupted
storm or restore the startup destination. Full Snow-cycle and natural-duration
coverage remain open.

The wardrobe's outer clothing columns and overlapping Case handle pass
real-input checks before and after reload in both runtimes. The Case handle
has input priority over clothing selection; see [Salon controls](../testing/salon-and-clothing.md#salon-clothing-and-case-controls).

| Object / source slot | Count and resource | Initial state, placement and lifetime |
| --- | --- | --- |
| Closet, global66ab98 | 1 Sprite_CClo, Salon root 9218; ClosetButtons.spr | RealInitArea creates and Area-hosts it once. Closet artwork is backdrop pixels; actor draws thumbnails/buttons. Fifteen cells in five columns; row count depends on catalog/saved list. Persists on tested re-entry. |
| Tub rim, ledge vector | 1 nonactor Ledge, table 94f4 | [110,385,400,405], both flags set. |
| Windows, +c7c/+c80 | 2 Sprite_SalonDoor; SalonLeftWindow.spr/SalonRightWindow.spr | “Window”, layer -50000, initial OpenA bounds; saved window-open option controls subsequent OpenA/ClosedA. Delete/recreate. |
| Weather, +c84/+c88 | 2 Sprite_Salon_Weather; SalonSnow.spr/SalonRain.spr | Layer -50500; Snowd/Snown and Raind/Rainn from day/night byte. Visibility follows weather/cloud state. Delete/recreate. |
| Cloud, +c8c | 1 Sprite_DayToCloudy_Salon; DayToCloudy.spr | Layer -50500, playback reset, native film geometry. Transitions reuse actor. Delete/recreate. |
| Sponge, +c6c | 1 Toyz/Sponge.toy, Sprite_Spon_S1 over Sprite_Brus | Unconditional native random placement, own module properties/hold behavior. Deleted on exit even if carried. |
| Towel, +c70 | 1 Toyz/Towel.toy, Sprite_Towl_T1 over Sprite_Brus | Same placement/lifetime. Own Host update checks held/animation/strict pet overlap, UsedA, live adopted ID, color restore, then foley. |
| Shower coordinator, +c90 | 1 nonactor 0x20-byte allocation | Created after shared Area enter; state/timer 0. Owns five actors, deleted after them. |
| Head/Suds/Bubbles/Handle/Front | 5 actors: salonhead/salonsuds/salonbubbles/salonhandle/salontub | ShowerHead.spr, Suds.spr, Bubbles.spr, SalonShowerHandle.spr, BathTubFront.spr; all Area-owned. Layers -40000/50/-40000/-40000/50. Off uses showerhandleoff and TubFrontStill. |
| Wood Cat Brush | 1 on 0/2 first fill; none from 1 fill | Toyz/Wood Cat Brush.toy, Sprite_Brus_C1, common fill point when Host initializes. Saved Host contents govern later presence; entry does not always add another. |

+c74/+c78 remain null. Included SALONBUBBLEBATH, SALONLEFTDOOR and
SALONRIGHTDOOR resources have no constructor reference; they are not missing
actors. Shower input [0,300)×[0,300) drives six states using its existing
five parts. Weather changes do not spawn more weather actors.

`python -m tests.petz.check_browser_native_room_inventory --runtime main` and
`--runtime worker` use real Go To input, empty adopted roster and default
combined mode. They require **11 Salon-class fixtures + Sponge + Towel +
one Brush = 14 room-specific actors**. Both visits verify slot identities,
Area ownership, ledge, closet grid and null unused slots. Re-entry requires
all 12 former temporary identities gone, 12 replacements, the same closet owner
and still one brush.

Passive observation captures Sponge/Towel draw-point midpoints before their
first ordinary dispatch inside measured fill bounds [50,602,970,668], both
visits. Brush placement is recorded without comparing its earlier startup
placement to later bounds. Real mouse input (150,150) drives shower
0→1→2→3→4 and 5→0. Both entries receive at least 20 additional ordinary
updates. Main 69→197 and worker 58→187 pass with zero automatic frames/bytes,
paint owners/display leases and no errors.
No RNG/state overrides or pet contact are claimed by this browser check.

Explicit Options > Cleanup also removes extra unheld Sponge/Towel copies
held directly by the Salon, while retaining its exact current pair and any
nested or carried tools. This requested Reframed enhancement handles older
saved copies without guessing their origin or changing startup restoration.
A copied legacy-checkpoint regression passes in main and worker: extras
actually retire, travel/reentry and Close/reload retain one pair, saved Salon
rows exclude the extras, and both native Closes leave zero tracked owners.
See [Salon duplicate-tool Cleanup](../testing/salon-and-clothing.md#salon-duplicate-tool-cleanup).

The separate `check_browser_native_salon_shower.py` check passes in both
runtimes with real shower input. Each run records four actual head sound-index
2 requests with valid native handles and loop/volume/pan/frequency arguments
0/100/0/0. It refreshes while the shower is on at stage 4; the fresh runtime
reconstructs all five parts with on=0/stage=0 and no inherited sound requests.
Only Wood Cat Brush is in the committed Salon Host rows, and its ID, selector,
37 properties and rectangle match after restoration. Both runs finish with
zero tracked owners. This verifies
native sound routing and transient-state reset, not audible output or pet
cleaning.

Sponge module contact passes in main and worker with a genuinely painted
cat. Real pickup and overlap reach its imported Brush routine `4952d0`,
selecting `UsedA` and requesting foley event 5 on exact Sponge actor 133;
the original call returns at worker tick 307 and main tick 368. All four
painted balls remain painted: the complete 512 current colors, baseline colors
and paint flags, 15 indices and coat are unchanged from paint through contact,
public Save pets and fresh-runtime reload. This confirms the original Sponge
behavior, not the Towel's color reset or an invented washing, wetness or
cleanliness effect.

Both runs verify exact temporary-tool checkpoint exclusion, reconstructed
inventory and preserved Brush contents, then close with zero tracked owners
([the contact checks](../testing/salon-and-clothing.md#salon-sponge-contact-and-paint-preservation)).
The bounded obstruction-relocation branch of the check was not exercised.
Dog contact, broader
pet interactions and audible output remain unverified. Sponge adjective 2=6 also permits ordinary held-brush petting; generic
Brush interaction coverage is separate from this module-contact check.

Separate fresh Catz and Dogz profiles pass entry, same-installation abrupt
refresh and zero-owner Close in main and worker. Catz has the same 14 room
actors including one Wood Cat Brush; Dogz has 13 and no brush. Catz preserves
its brush ID, selector, 37 properties and full rectangle exactly. Dogz preserves
OnceOnly=1 with no saved Host inventory rows; Sponge/Towel are recreated once.
These four checks do not repeat the combined-mode shower/re-entry workflow or
exercise installation upgrades, and they do not cover weather
transitions, pet contact or player-added contents; Towel contact is verified
separately below.

The separate Catz/Dogz-to-Both upgrade checks pass in both runtimes, followed
by an unchanged Both refresh. Catz retains one Wood Cat Brush; Dogz gains one.
OnceOnly markers follow 0/1→2→2. Exact selector, 37 properties and rectangle
survive, with only source-proven ID reassignment: Catz brush 117 collides with
Haunted Box 117 and becomes 126, then stays 126. Dogz brush 126 also stays 126.
All twelve temporary owners remain excluded from saved rows, the full inventory
is reconstructed, and native Close releases all tracked owners. See
[Salon installation upgrades](../testing/salon-and-clothing.md#salon-installation-upgrades).
Downgrade cycles and broader player-added contents remain open.

The extended check also passes abrupt refresh and zero-owner Close
in both runtimes. Before reload the saved Host
contains only Wood Cat Brush 126; afterward the original 14-actor inventory
returns and the brush's ID, selector, all 37 saved properties and rectangle
match exactly. Sponge and Towel are fresh temporary owners; session IDs may be
reused. Sponge and Towel are excluded from the browser checkpoint
unconditionally: KillTemp `10004b70` deletes the exact `+c6c` and
`+c70` owners even when another Host carries them, so a saved pair would be
restored beside the new pair. Unrelated brushes retain normal
save eligibility. This is a rule of the port's checkpoint, not an original-game bug fix.

The selected mixed-basket workflow passes in both runtimes. Real public
Case input adds a Wicker Basket and Blue Dog Brush; the basket receives both
the brush and Salon's exact temporary Sponge. A fresh live checkpoint keeps
the stock Wood Cat Brush, basket and nested Blue Dog Brush, excluding only the
owned Sponge from those live children. Abrupt refresh restores exact saved
IDs, selectors, 37 properties and rectangles. Exit/re-entry retains persistent
owners and replaces the temporary Sponge once; Close releases all tracked
owners. This is an empty-roster Both-mode check, with unchanged production
sources. Other containers, garments and pet-held contents remain open; see
[the mixed-basket evidence](../testing/salon-and-clothing.md#salon-mixed-basket-checkpoint).

Towel color restore `40ce00..40d1af` and Ballz reset `4576b0..45770f`
are complete in `native-pet-color-restore.js`. Nine focused tests cover raw
Ballz/LnZ bytes, real recursive/direct queries and registry references, live
reloads, all vector owners and failure cleanup. Three original-source tests
pin full bodies and six unwind states. In
`native-pet-color-restore-original.test.mjs`, the saved test male cat finishes 55
ordinary updates before direct invocation, actual 108×80 portrait creation,
native framing and owned-stream fresh deserialization. Appearance and portrait
bytes match; fresh owners return to baseline and original files reread unchanged.
This is direct dependency acceptance, not natural Towel contact or durable
browser storage acceptance.

A separate original-resource contact test passes for both the saved cat
pair and dog pair. After 55 ordinary entrance updates, it uses native host toy
placement and mouse pickup/drag/contact/release of the Towel. Each run records
two default color restorations, two actual portrait replacements and two
registry assignments, verifies reset fields, then runs 50 ordinary updates
after release. There are no synthetic dye, holder, membership, goal or RNG
writes. This verifies player-driven contact in the original-resource fixture,
not autonomous pet use or the public Salon browser workflow.

The public Salon Towel workflow passes in main and worker with an imported
The male cat admitted through the real Case. Public toy unlock makes the Paint Can
available; real swatch selection and brush contact first change the live pet's
colors and paint flags, then real Towel pickup/contact reaches the original
restore call. Towel 134 restores the adopted male cat 3004 at worker tick 311 and
main tick 391. The check requires all 512 current colors to match the live
baseline, all 512 paint flags zero, all 15 indices -1 and coat equal to its
baseline. Public Save pets, abrupt refresh and fresh admission preserve that
entire state exactly; all Close owner counters are zero. The baseline coat
244 is unchanged before painting, after contact,
after Save and after reload. The expected appearance comes from the actual
live pet, not an assumption that runtime appearance equals imported bytes.

The original male dog additionally passes player-driven Towel restoration and exact
save/reload persistence in both runtimes: canonical Scottie Dog 3000 and Towel 134
reach the native restore, with zero-owner Close. On the main runtime the check
moves the Case clear of the Towel first. This is
player-driven color restoration, not autonomous pet use, wet-needs drying,
general Salon washing or all pet interactions
([workflow and limits](../testing/salon-and-clothing.md#salon-towel-color-restoration)). The empty-roster inventory checks
above retain their separate scope.

Reproduce with `PETZ_GAME_DIR`, `PETZ_TOY_SOAK=1`,
`PETZ_TOY_SOAK_BATCH=towelcontact`, `PETZ_TOY_SOAK_SPECIES=cats` (or `dogs`)
and `PETZ_TOY_SOAK_UPDATES=50`, then run:

```powershell
node --test --test-name-pattern='toy soak: built test cats with towelcontact' tests/petz/native-toy-soak-original.test.mjs
```

Replace `cats` with `dogs` for the dog test. 

## Beach: pet-held objects at departure

Original scene switching finishes the old Area exit before changing the current
Area (`4cd95c` before `4cd9d1`). Area exit calls Beach cleanup before pet exit
(`4af4be` before `4af525`); the pet then detaches its held object, whose
`AddToCurrentArea` call at `4b7002` still targets the old Beach. Thus a pet-held
theme or shell can survive the direct-Area cleanup gate and then be dropped
back into Beach; this is not cross-room export. The room's separately owned
Hermit Crab is deleted unconditionally, even when carried.

The verified original executable and the mapped
[transition](../../../web/petz/native-world-update.js),
[Beach cleanup](../../../web/petz/native-beach-lifecycle.js) and
[drop](../../../web/petz/native-script-sprite-attachment.js) bodies agree.
Separate bounded checks verify this sequence for the original unforced Fish
Bone in WORKER and Stick in MAIN, both with pig. One selected native Bring
instruction causes actual pickup, the item remains attached at Beach cleanup,
and original pet exit drops it into the old Beach. Public return finds the
same live actor, ID and module, distinct from the new stock themed toy. The
[durable checker](../../../tests/petz/check_browser_native_beach_held_exit.py)
accepts `--runtime main` or `--runtime worker` with explicit pet arguments; see the
[held-item evidence](../testing/rooms-beach-south-seas-and-arabia.md#beach-pet-held-item-survival-and-departure-drop).
This is selected-goal lifecycle acceptance, not cross-room export or a bug fix.
The completed [basket checks](../testing/rooms-beach-south-seas-and-arabia.md#beach-selected-wave-delivery-and-basket-retention)
exercise different ownership. Other held toys/shells, natural selection, full
Bring delivery, refresh persistence and public player-hand-held travel remain
unverified; each accepted item has been checked in only its stated runtime.

## South Seas: themed table and later objects

| Family | Original names | Current implementation |
| --- | --- | --- |
| Sprite_Fthr | Purple, Red, Blue Feather | All 3. |
| Sprite_Shel derivatives | DoubloonA/B/C, Coconut, Pirate Skull | All 5. |
| Sprite_Chew | Parrot Plush | Built. |
| Sprite_FBug | Mosquito, Beetle, Blue Butterfly, Red Butterfly | All 4. |
| Sprite_Bttl | Green, Clear, Brown Message Bottle | All 3. |
| Sprite_Flag_P1 | Pirate Flag | Built; complete-body/component checks and original-resource observations. |
| Sprite_Tcst_X1 | Treasure Chest | Factory/resources and source tests pass; public main/worker latch/re-entry and filled Jingle Ball carry/room-exit retirement pass; original-resource cat/dog checks also pass. |

Each normal entry consumes its original selection draw. All eighteen themed
modules have factories. Forced-toy tests are branch coverage, not natural
frequency evidence.

Public basket containment preserves Coconut in worker and Green Message Bottle
in main through exit/re-entry and exact nested Host save/refresh. Setup uses
public Unlock supported toys and real Case pickup/dragging; the basket remains
in South Seas, with its original child retained while a separate new theme is
created on re-entry. IDs, selectors, all 37 properties and settled saved/restored
rectangles are exact; Close releases all owners. See the
[contained-theme checks](../testing/rooms-beach-south-seas-and-arabia.md#south-seas-basket-contained-theme-retention).
Controlled Coconut pet-held retention, departure drop back into South Seas
and identical-item return pass in MAIN and WORKER; other themes remain unverified. This is not a requirement
for cross-room export: original South Seas root `+74` imports `4ad4c0`, which
calls its `+7c` (`10001ae0`); that retires the host and reaches DownloadArea
exit `4b0d50`, then shared Area exit `4af3c0`. Temporary cleanup runs before
pet detachment, and the current-area reference changes only after exit
returns. A pet-held theme can therefore escape direct-Area cleanup and then
be dropped into the old South Seas room. This ordering is source-verified;
the controlled Coconut checks observe that exact order at tick 233 in WORKER
and tick 270 in MAIN, with the same item beside fresh stock on return. It uses the existing first-entry theme
hook, consumes the original draw, removes the hook before return, and inserts
one original Bring goal without bypassing native pickup gates. Close and source
pins pass. A separate unforced WORKER attempt selected Red Butterfly and stopped
at native pickup rejection before goal insertion, without a reroll
([checks and limits](../testing/rooms-beach-south-seas-and-arabia.md#bounded-south-seas-pet-held-theme-attempt)).

The controlled public Flag route also passes in both runtimes:
`python -m tests.petz.check_browser_native_scene_travel --scene "South Seas"
--runtime main --toy "Pirate Flag"` (and `worker`). Main completes 63 further
scene updates and returns to Family Room at tick 180; worker completes 61 and
returns at tick 161. These runs use the corrected native Application palette. The actual Flag is Area-owned and the ship is present,
with no errors. The test's `forceNativeSouthSeasThemedToy` option chooses the
themed branch while still consuming the original draw; this does not verify
natural random selection. Separate original-resource
cat and dog runs use actual Case refusal, mouse pickup/drag/drop and 200
ordinary updates.

Sprite_Ship uses PirateShip.spr and states 0 sailing in, 1 waiting, 2 sailing out
(OnscreenA/WaitA/OffscreenA). Init registers it; Start moves it into the Area.
After WaitA, a 15% draw can select departure; after leaving screen it moves to
Crib. A repeated wait turns the ship back and out again instead of restarting
WaitA ([bug fixes](bugs/original/south-seas-ship-jumps-back-while-it-waits.md)). The original Area countdown stays 0, preserving its per-tick Start call;
Start returns while already in the current Area. Creation, host and visibility
must be checked separately.

Message bottles (adjective 2=0x42) use `x=fill.left+random%100` and
`y=fill.bottom-fill.top-50`. The y is a height, not an absolute point inside the
fill box. An inventory assertion must preserve this original oddity.

MaybeMakeHole 10001d60 consumes chance/x/y draws and checks fewer than 2 holes,
then requires region 0. Original initialization never fills region 0, so normal
unmodified entry creates **zero holes**. Its otherwise reachable branch
buries DoubloonA/B/C, Coconut or Pirate Skull. Forcing a region does not verify
natural South Seas holes.

Bulldog (ID 0x3f2, bd-southhost) or Tabby (ID 0x3ee, ta-southhost) uses native host
loading/clothing/visit gates. Every 20th tick after 50 an empty link permits an
attempt; later attempts in the visit have an 80% rejection. A created host's 50%
goal branch has a 10% held-gift draw from Ruby, Diamond, Emerald, Sapphire,
DoubloonA/B/C. These are conditional actors, not guaranteed entry inventory.
Existing public dressed-host evidence does not establish natural gifts/goals.
A source-backed port correction restores the missing unused argument in the
gift pickup call; component tests preserve the original direction, mode
and action. Selected WORKER Sapphire/DoubloonA and MAIN Diamond runs verify
reciprocal attachment and goal 42, 100 ordinary updates, public exit/drop,
exact checkpoint membership, abrupt reload and zero tracked owners at native
Close. Sapphire and Diamond use the native seven-way choice; DoubloonA uses
explicit index 4 after a real draw, with passive records proving a native
tug-goal drop before exit. An earlier Doubloon run lost both host and coin
before exit for an unresolved reason; the later successful random sequence
does not classify that retirement as normal. Its separate Wool reference-head
Close failure was a corrected port dispatch gap. Host acceptance and chance
branches are selected. All seven gifts, natural admission/gift frequency and
player handoff remain open;
see the [adapter and browser checks](../testing/rooms-beach-south-seas-and-arabia.md#south-seas-host-gift-attachment-adapter).

Chest original identity:
SHA256 `75e8698206cd69c0fe0ca672e09a3c00c3d6f1f9c67daa507bcbee1b6d509475`,
Sprite_Tcst_X1, allocation 0x3c8c, constructor RVA 1110, GetSprite RVA 1e00,
root 3500/Host 34cc/member 34bc/head 34ac. Its factory, resources, constructor,
opening/closing timers, capacity checks, child drawing and lifetime have
component and original-source coverage.

`python -m tests.petz.check_browser_native_treasure_chest --runtime main` and
`--runtime worker` use the controlled themed selection and real latch input.
They require one Area-owned Chest, native open state 2 with grabbing disabled,
closed state 0 with grabbing enabled, retirement on exit and exactly one fresh
closed Chest on re-entry. Worker entry/open/close/exit/re-entry ticks are
63/87/112/145/186; main ticks are 76/99/128/173/217. Both runs finish without
errors, automatic frames, paint owners or display leases; the original EXE
hash is unchanged. 

Separate original-resource tests use the saved cat and dog pairs in the Family
Room, native host placement of a Chest and Jingle Ball, and real mouse input.
Both runs open the latch, pick up and admit the ball, close the Chest, carry it
with the child moving by the same `(130, -80)` displacement, verify the Case
refuses that Chest, then reposition and reopen it. Each continues for 100
ordinary updates. Cleanup explicitly invokes native `+6c` removal and advances
the world until both owners are freed, with the automatic-frame baseline
restored. This cleanup is separate from the mouse interaction. No pet goals,
RNG, biology, holder or scene-membership fields are directly assigned; these tests do
not establish natural pet use of the Chest
([checks](../testing/rooms-beach-south-seas-and-arabia.md#south-seas-treasure-chest)).

A distinct filled-Chest public-exit check passes in WORKER and MAIN using
`tests.petz.check_browser_native_filled_chest_room_exit`. With one explicitly selected
South Seas Chest, public latch input admits a Jingle Ball, closes the Chest,
carries both by matching original hold/draw-point displacement, and releases it
before public Go To. Original cleanup then removes the parent, runs nonpersistent
HostSave(0) and saved-key removal callbacks, and retires that exact Chest and
contained Ball in native order. Forty further healthy updates and strict Close
release all tracked native owners. Owner retirement is established by the native observations;
the screenshots only corroborate the closed Chest and the Back Yard transition.
This does not establish natural theme selection, pet use, other contained items
or refresh/persistence.

Separate original-resource component reconstruction passes for a filled
Chest: with the explicitly selected initialized-Application save/shutdown gates,
the temporary Chest has no saved Area row and fresh native HostLoad exposes no
subtree, even though its nested Ball option row remains. An ordinary unlinked
control saves actual parent/child rows and reconstructs their exact IDs and
containment in a second heap with new owners. Both cases finish original cleanup.
This is not full Application Close or public abrupt refresh.

The distinct public abrupt-refresh gate, reproducible with
`python -m tests.petz.check_browser_native_filled_chest_refresh --runtime worker --out <new folder>`
(or `--runtime main`), passes in both runtimes. An explicitly
selected initial Chest is publicly filled with Jingle Ball, then a real committed
checkpoint is stabilized using public Pause before full page reload. Its Area
rows exclude the old Chest/Ball; the nested Ball option row remains. Fresh startup
is Adoption Center, followed by public South Seas travel: original HostLoad
restores no old subtree and original InitTemp naturally chooses Blue Butterfly
(WORKER) or Green Message Bottle (MAIN). Forty healthy updates and strict Close
of the new runtime pass with zero tracked owners. No old-runtime native Close,
natural initial Chest selection, continued old contents, general ancestry audit
or fresh Chest-theme sampling is claimed. Retained unreachable nested option
bytes are not themselves a live orphan. Full old Application Close remains open.

A source audit rejects four proposed shortcuts to persistent filled-Chest
ownership: cursor holding retains its South Seas parent; original catalog flags
`0x1` fail Case's required `0x2` bit; adjective 8 = `100` blocks pet attachment;
and Baskable `+365c = 0` prevents Wicker Basket Host admission (drop result `1`
instead of `2`). This bounds these routes only. No original rule was changed,
and the independent unlinked component control is not relabeled as public
persistent Chest gameplay.

Fresh unheld Doubloon placement has a narrower original-data limitation:
DoubloonA/B/C each contain 51 positive-size frames (153 total), but no
`RestingA` sequence. The original missing-name selection has no fallback, so
an unheld removal/placement path that requests `RestingA` leaves the queue
empty and does not establish draw geometry. This does not describe the
normal held-gift or dropped-animation paths. Original bytes and the actual
constructed filmstrip path are covered by `tests/petz/test_native_doubloon_frames.py`
and `tests/petz/native-doubloon-frames.test.mjs`; no runtime workaround was added.

Unforced production-page travel also passes in both runtimes. Three visits
per runtime each contain exactly one Ship and one naturally selected themed
toy, no Lairs or ledges, and no duplicate owners. Exit retires the Ship and its
unheld themed toy; re-entry retains the Area and creates fresh contents. The
observed themes are Doubloon C, Pirate Flag and Clear Message Bottle in the
main runtime, and Clear Message Bottle, Doubloon C and Brown Message Bottle in
the worker. Doubloon ownership is checked without claiming visible geometry.

A continuous visit in each runtime observes the same Ship through Onscreen,
Wait, Offscreen, Crib and restart without changing its phases or RNG. Original
film inspection confirms 51/10/40 frames in the three animation groups; frames
0-15 and 94-100 are blank in the original resource. Those blank endpoints are
expected. A brief worker host visit does not establish gifts or host gameplay.
These runs report no runtime
errors (`tests/petz/check_browser_native_south_seas_inventory.py` and its
`check_browser_south_seas_ship.py` helper).

A separate mode-2 empty-roster refresh check passes main and worker. Before and after reload,
Area `+c8c` owns exactly one registered canonical `0x3c74` Ship, with canonical
Host/head tables, saveable false and South Seas/Crib membership. Its owned
`0x150` film has the module's `495c/4938` tables, is loaded, and contains the
original OnscreenA/WaitA/OffscreenA groups at 0/51, 51/10 and 61/40. No ledges
or Lairs appear. The unforced theme checkpoint still contains zero saved rows,
and public Close releases all measured owners. This check adds no cycle wait,
fixed-position assertion or cross-reload identity comparison; the natural cycle
evidence above remains independent. Gifts, all themes and populated carrying
remain unverified by this bounded refresh check.

## Snow Scene: mapped contents and integration boundary

Snow Scene is available through Go To. The original
`Snow Scene.env` (SHA-256
`3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63`)
provides these separate contents:

| Lifetime or condition | Required owners |
| --- | --- |
| RealInitArea `10002cd0` | ActCold utility and RunAndSlide goal utility; two Lairs in Catz/combined mode, none in Dogz mode; no fixed ledges. |
| InitTempAlpo `10003700` | Ground-interaction Snow actor, SnowLites, planted Carrot Seeds (selector 1); Smoke on the original 50% branch. |
| RealFillOnce `10003a50`, explicit=0 | Coal Bag and Sled in every species mode, with four original placement RNG draws. |
| Conditional host visit | Chinchilla Persian or Sheepdog host, with scene-specific clothing and original visit/goal gates. |

The Lair rectangles are `[-50,700,-49,701]` and `[1100,275,1101,276]`.
The ground Snow actor is an invisible interaction surface; weather particles
are separate. Tree and Geese classes bundled in the module are not constructed
by these entry paths and are not required stock actors.

Current checks cover the actual Area constructor and mode-dependent RealInit
ownership, descriptor registration and cleanup, Lair canonical routing, and
SnowLites/Smoke initialization, updates and destruction. The exact 36 data
resources total 9,446,494 bytes; packet checks validate module/resource hashes,
canonical reuse, balanced resource leases and rejection of altered payloads.
Both host LnZ files resolve all seven required garment modules and their CLZ
resources through the existing clothing provider. A published-bundle main-page
check additionally observes two natural Sheepdog visits and verifies its six
clothing rows against the original LnZ: four socks, sweater and earmuffs. All
rows bind to the live host, with garment texture ownership on the flat clothing.
The completed outfit run does not cover the cat host or pixel-level parity.
Original breed metadata identifies cat class `0x3ef` as Chinchilla Persian
(`RagdollSprite` internally), and dog class `0x3f9` as Sheepdog.

ActCold component checks exercise the actual goal filter and execution
dispatcher. They cover clothing rejection using real flat/added clothing
records, comparison with attitude 14, juvenile and biorhythm-3 score modifiers,
trigger-reference cleanup, plan 53/script 459, and independently calculated
energy subtraction (biorhythm 0) and sickness addition (biorhythm 3). Native
failures retire automatic storage while preserving earlier side effects.
A bounded WORKER observation with the unchanged female cat confirmed live eligibility
and clean Close, but recorded no qualifying ActCold utility event. Its 16
filter calls had other inputs; they do not establish rejection of an eligible
ActCold trigger. A separate controlled component check covers original Snow notification through
queued event dispatch and the actual ActCold candidate filter, including reference
retirement. Natural execution, completion and effect persistence remain
unverified; see [the bounded observation and component scope](../testing/rooms-snow-scene.md#natural-actcold-observation).

The room RunAndSlide goal, plan and state have component execution coverage,
including their shared dispatcher routes. One natural WORKER male dog observation
also proves the actual utility event 13, filter score 100/priority 98, weighted
selection and owned queued goal. That generation was replaced before activation;
no action 460, cue 27 or slide was observed. A separate fixed continuous WORKER
window subsequently observed six distinct natural generations executing action
460, Plan113/State88, the owner effect and native terminal, but no cue 27 or
sliding. It ended at its fixed bound of 5,615 updates, with both Close
snapshots at zero owners. Original code permits
cue-free exits and terminals. A separate passive WORKER observation identified
three completed script-status exits in one natural generation, with cue, Case
and floor-exit predicates false. It then stopped on a direct-area-only guard
during native wrestling; missing owner-chain evidence prevents a departure or
disappearance conclusion. Completed natural sliding remains unverified; see
[the bounded natural observations](../testing/rooms-snow-scene.md#natural-runandslide-request-delivery).
The separate selected RunAndSlide path passes in WORKER and MAIN with original
The male dog: one declared priority-100 goal executes action 460 through the corrected
species mapping, actual cue-27 launch, motion/deceleration and the same-generation
native effect/terminal. Both runs start from two eligible readiness samples;
calling is not exercised. Both strict Close checks have zero owners and all
3,318 pins match in each run. This is selected gameplay proof, not natural
selection or save/reload acceptance ([checks](../testing/rooms-snow-scene.md#selected-runandslide-completion)).
Sled has separate riding descriptors
and executors; these are not the room utility's behavior. Coal Bag passes
original-resource extraction, replacement, return and nested cleanup with both
cats and dogs, followed by 100 ordinary updates. Sled also passes original-resource
pickup, drop, Case refusal and cleanup checks in both species fixtures; natural
pet riding remains unverified.

The Snow publication milestone included Snow Scene, Coal Bag, Sled and the
host clothing: 32 breeds, 36 resource packets and 475,312,101 bytes. These are
historical bundle counts, not the current catalog. Both
main-thread and worker page checks pass two real Go To visits, ground dragging
to create a Snowball, cursor attachment and release, and native Close game.
The Coal Bag and Sled stay in the room. A visit reuses the carrot on the floor or
snowman, including after a switch between Petz 4 and Petz 5. The ground and lights
are recreated, and optional Smoke follows the original random branch. The Lairs retain their exact original
rectangles. Temporary owners are freed on exit, and Close reaches zero tracked
heap, stack and audio owners. A separate bounded worker visit also admitted
a natural Sheepdog host. The Area deleting head follows the original
host-link and DownloadArea cleanup order.

The reached suitcase-kick and dog-specific goal-selection branches are
implemented with original-source, ownership and continuation tests. A worker
session also passes 8,896 Snow updates with a saved cat/dog pair, natural
Sheepdog host, real player input and zero-owner Close; all 34 observed dog
Case reads retain their target after the [reference-view correction](../testing/goals-plans-and-states.md#locomotion-case-reference-reuse).
Natural completion of every host interaction is not established by these runs.

Abrupt browser refresh also passes in both runtimes using
`tests/petz/check_browser_native_snow_refresh.py`. The effective native room save
contains only one Coal Bag and one Sled; all eight suitcase filenames remain
unchanged. Ground and lights are recreated once, Smoke follows its unforced
random branch, and the unsaved planted Carrot is recreated in the fresh
document. Later visits reuse that carrot. Both runs finish native Close
with zero tracked owners and unchanged original file hashes.

Real Coal and Carrot backdrop decoration passes in both runtimes, including
two abrupt refreshes and native Close/reopen. Public input extracts Coal from
its bag and picks up the existing loose Carrot; these decorate original Area
regions 11/12, not a Snowman constructed from Snowballs. The checks retain exact
owner IDs, Host fields, rectangles, Coal size/physical state and Carrot
orientation, nonliving state and film. Every durable generation contains one
correct metadata row per decoration, without appended stale rows. Both native
Close operations reach zero tracked owners. This repairs a port checkpoint
omission: the original destructor-only decoration options were missing on
browser refresh. See [the real-input regression](../testing/rooms-snow-scene.md#snow-backdrop-decoration-persistence).

A natural Sled ride is observed in Node
([Sled](toy-interactions.md#sled-goal-plan-and-riding-state)). Bounded MAIN and WORKER
browser checks also verify public stock-Sled placement, the original filter,
one selected goal, cue-driven launch, coordinated riding and native dismount.
Close leaves zero owners and source pins are unchanged. Earlier incomplete
diagnostics retain their observer scope limitation; the accepted run corrects
that observer without changing gameplay. Natural browser goal selection,
whole-goal completion and persistence remain unverified. See
[the scoped browser evidence](../testing/rooms-snow-scene.md#bounded-selected-sled-ride-in-worker). Fresh Catz-only and Dogz-only installations also pass both-runtime stock
inventory, abrupt refresh, Family Room re-entry and full zero-owner Close.
Native resource availability selects the mode: Catz has two Lairs, Dogz none;
both retain one Coal Bag and Sled. A loose carrot is unsaved until it decorates the snowman.
Exact stock IDs, selectors, 37 properties and rectangles match live, committed,
restored and re-entered state. These four checks complement the earlier Both
inventory coverage; they do not extend the mode-2 decoration gesture to both
single-species installations. See [species inventory checks](../testing/rooms-snow-scene.md#snow-single-species-inventory-and-refresh).
Separate Catz-only and Dogz-only public decoration runs pass in both MAIN
and WORKER: Coal and Carrot placement, two abrupt refreshes and native
Close/reopen. All four startups per run retain the expected native installation
mode and runtime; exact decoration state and metadata survive, both Close
snapshots have zero tracked owners, and all source hashes remain unchanged
([decoration matrix](../testing/rooms-snow-scene.md#snow-backdrop-decoration-persistence)).
Remaining acceptance includes ActCold and WatchSnowman, sustained host
behavior and broader autonomous play.
WatchSnowman has controlled Carrot-decoration-to-candidate coverage, including
owned event/candidate reference retirement, and a corrected
[original target predicate](bugs/original/watchsnowman-rejects-coal-and-carrots.md),
but no natural public-room acceptance yet: the bounded preparations on the worker runtime
reach public Carrot pickup, release and decoration with Area ownership intact and zero-owner Close,
but observe no matching Watch filter, goal or Plan 34 invocation, so no candidate is captured.
That establishes healthy cleanup, not approach or gaze acceptance and not a native
reaction defect
([retained boundaries](../testing/rooms-snow-scene.md#bounded-public-watchsnowman-preparation)).
The completed input and persistence checks do not establish every autonomous
interaction or visual parity.

## Circus: source inventory and integration boundary

Circus is included in the published Go To catalog. The original `Circus.env`
(SHA-256 `3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768`)
contains 56 data resources totaling 8,928,160 bytes. The verified packet preserves
both backgrounds, five prop films, host LnZ, region map, text and audio. Both
host outfits resolve their original clothing resources: three dog garments and
four cat garment instances across three files (the dark socks are used twice).
Resource transport and clothing closure do not establish a playable room.

| Path | Required contents and conditions | Ownership and lifetime |
| --- | --- | --- |
| RealInit `10003350` | DownloadArea initialization, clear host reference, reset host flag. No room-specific Lairs or ledges are allocated here. | The room has a `0xcc8` allocation and virtual head at `+cbc`. |
| First fill `10003ef0` | Circus Cannon at `(800,500)` when explicit-fill is false; species mode does not change this rule. The earlier calculated placement is overwritten by the fixed point. | Normal toy ownership and saved-room restoration remain required. |
| InitTemp `100033c0` | A four-column, two-row WagonShelves owner with bounds `(682,130)-(898,230)`. Its first-fill method `10001f90` places Gold Hoop in cell 2, Short Stool in 5, Red And Yellow Circus Ball in 6 and Confetti Ball in 3 and 4, only when explicit-fill is false. | Shelves retire on room exit and are constructed on re-entry. Shelf contents require their own restoration checks. |
| Initial session choice | Only when both the main band and machine slots are empty: `(rand >> 2) % 100 < 50` selects the band; otherwise the balloon machine. | Re-entry retains the choice and does not make another selection draw. |
| Band `100037d0` | Eight CircusArtPart actors: Band, Bell, Cymbal, Drum, Horns, SnareDrum, Tuba and Xylophone. All use `Band_X1.spr`; two random draws set their shared placement offsets. | Kept across ordinary exits. |
| Balloon machine `100034c0` | One CircusArtPart body (`Blln_M1.spr`), two LocalCircusProp dials (`Dial01.spr`, `Dial02.spr`) and one BalloonPumpHandle (`Handle.spr`). Pump behavior `10002770` selects among Red, Green and Blue Balloon modules. | Kept across ordinary exits; balloon creation requires the full handle and balloon lifecycles. |
| Host update `10003160` / creation `10004000` | Periodic host admission uses dog ID `0x3fa` with `dh-circhost` or cat ID `0x3f1` with `rb-circhost`, both mix 1. First/repeat admission is separate: repeat visits have an 80% early-return gate. After admission, a 30% action gate and 20% gift gate precede the two-way Striped Circus Ball / Red and Yellow Circus Ball choice. | Both controlled gifts pass exact attachment, public KillHost drop/host retirement, same-room 692-byte checkpoint and fresh HostLoad restoration, and zero-owner Close in MAIN and WORKER ([checks](../testing/rooms-circus-and-wild-west.md#circus-host-gift-attachment-and-refresh)). The Red/Yellow gift is distinguished from shelf stock by exact owner and saved row. A natural Dachshund arrival was observed in WORKER; full species admission, natural gift frequency, Goal 42 delivery and player pickup remain open. |

First fill reads the numeric left edge from the canonical Shell rectangle before
querying the floor at the viewport midpoint. Component regressions cover zero,
negative and shifted left edges, all three species modes and the low-byte
explicit-fill gate. The Cannon still uses the original fixed `(800,500)` point;
this port correction does not establish additional browser gameplay coverage.

KillTemp `10003ed0` deletes only WagonShelves. `CleanupBand` has no direct
callers in the module's code section, but the complete Area destructor
`10002f50` does delete the twelve possible band/machine owners before its base
cleanup. Keeping the chosen set for a session is therefore not evidence of an
unreleased final owner.

`tests/petz/test_native_circus_area.py` checks the actual PE tables and complete
routine bodies. Cached analysis labels for this module do not reliably name
the implementations. Area construction, regions, initialization, temporary
entry, fixed cannon placement, per-tick update, exit and deletion have
source-backed component coverage. Shared scene dispatch preserves the original
false flags and world boundary extended upward by 1,000 pixels.

Band composition creates eight actual actors and seven intrusive parent links;
its first RNG draw sets x in 220–419 and its second sets y in 550–599. Machine
composition creates its body, two dials and pump, with the pump borrowing the
captured dial owners. Original-film checks exercise every group and actual
owner retirement. Pointer round trips preserve canonical actor/reference-head
views. These tests isolate scene admission, base physics and sound loading;
they do not establish public-room gameplay or audible output.

WagonShelves passes actual first fill with Gold Hoop, Short Stool, the red/yellow
ball and two Confetti Balls. Native HostSave and fresh HostLoad preserve all
five modules and cells using the real option backend. The isolated persistence
fixture explicitly supplies ready/shutdown platform flags; a separate case
checks active-world deferred child removal. Extended original-resource checks
also cover Coal Bag, Fish Treat Box and Nest Bed children in spare shelf cells,
including full-shelf rejection, basket ejection, container refill after save/load
and complete descendant retirement. Browser refresh is checked separately.

Public shelf rearrangement also passes in both main and worker runtimes: Gold Hoop moves from cell 2 to 0 while the other four stock toys stay in cells 3/4/5/6. Exact five-row saves and identities survive travel, re-entry and page refresh without duplicate stock toys, and native Close releases all tracked owners. This covers shelf persistence; autonomous pet stool use remains unverified.

Short Stool physical Ball riding also passes in both runtimes: public placement and a Case-search-acquired Tennis Ball reach the original ledge mount, establish exact rider/holder links and release them when the Stool moves. Page refresh and Circus re-entry preserve the Stool identity and saved placement, rebuild both ledges and permit another pickup; native Close releases all tracked owners. Autonomous pet stool use remains unverified.

Player-driven pet occupancy also passes in MAIN and WORKER: dropping the male cat on the
Short Stool establishes the native State48 ledge and locks grabbing/Case
admission; lifting the pet releases that lock, and subsequently moving the
Stool safely notifies the retained pet boundary reference. Strict Close leaves
zero measured owners. This covers neither autonomous Stool discovery nor
persistence of pet occupancy or all-breed gameplay.
See [the scoped checks](../testing/rooms-circus-and-wild-west.md#player-driven-pet-occupancy-and-boundary-notifications).
The route restores two original dispatches omitted by the port: WagonShelves'
canonical `+0x1e4` false query and the Pet/breed `+0x1e8` boundary-change no-op.
Unknown class tables remain rejected; no original-game rule is changed.

Both host species use mix 1. Host tests cover admission gates, optional ball
gifts, captured virtual receivers, suspended goal insertion, exact saved DWORDs
and retirement notifications. A bounded WORKER observation records a natural
Dachshund arrival about 530 updates after entry and another later in the visit,
without a gift (see [Circus and Wild West checks](../testing/rooms-circus-and-wild-west.md)). This
observation is separate from formal admission coverage across both species and
runtimes; natural gift gameplay remains unverified. Short Stool, Confetti Ball
and Circus Cannon pass original-resource
cat/dog sessions using a test-only catalog. Cannon sessions use mouse input to
load Confetti, light the fuse, launch and explode it, then verify retirement and
cooldown. Pump tests use all three original balloon colors through inflation,
ready/burst callbacks and cleanup. Natural pet stool use remains unverified.

Circus is included in the published catalog. The resource provider and scene
factory also support isolated candidate checks. Both layouts pass main-thread
and worker entry, re-entry, abrupt refresh and native Close through the actual page.
Shelf stock and the Cannon survive fresh documents; ordinary re-entry retains
the band or machine and replaces its temporary shelves. Final cleanup releases
all tracked owners. Both runtimes also pass player-driven cannon loading/firing,
instrument animation/audio, balloon inflation/pickup and replacement burst
retirement. Published-bundle checks verify the same workflows separately; see [the checks](../testing/rooms-circus-and-wild-west.md#circus-components-and-staged-room-acceptance).

## Back Yard room-owned butterfly observation

One worker visit at public Game Speed 3x proves the room's original timed
butterfly branch at tick 17,220, opportunity eight. This is separate from
flower-owned butterflies. The full harness fails on an additional saved row
with an unretained raw identity; its native Hole-like fields are not enough to
promote the result to complete persistence acceptance. Exact stock preservation,
butterfly exclusion, unchanged source and zero-owner Close are retained;
see [the bounded evidence](../testing/rooms-back-yard-and-asian-temple.md#back-yard-room-owned-butterfly-observation).
A separate default-speed WORKER visit records a natural room spawn, 1,244
completed movement updates and 780 intersecting draws across 60 film frames.
It remains incomplete at the fixed 300-second bound: lifetime has not expired,
so natural offscreen retirement is unverified. Public Close releases all tracked
owners and source/input pins match. MAIN observation, complete natural lifetime
and full butterfly checkpoint acceptance remain open. A separate default-speed public male dog observation found
no Hole within its fixed window. A subsequent explicitly selected, one-insertion
GoalDigUpSprite worker fixture creates a canonical Hole and validates the full
Hole-plus-stock checkpoint bijection, but remains incomplete: depth stays -1,
action 274 is not observed, and no refresh is attempted. It is not natural
selection or visible digging evidence. All tracked Close owners reach zero and
source hashes remain unchanged. Separate controlled WORKER and MAIN checks
pass actual digging, exact Hole-plus-stock checkpoint matching, abrupt refresh,
selected re-digging of the reconstructed Hole and zero-owner Close. They use the
original Hole factory at a fixed valid point after public Case/pet placement;
this does not establish natural target selection or fully public Hole discovery.
The main-runtime input follows the original neck-focus hit rule. These checks
also exercise the Pet Dirt-reference unlink during cleanup. See
[the controlled evidence](../testing/rooms-back-yard-and-asian-temple.md#controlled-hole-digging-refresh-and-dirt-reference-cleanup).

## Remaining acceptance

1. Salon player-added contents, species downgrade cycles, weather and pet
   interactions beyond verified player-driven Towel restoration, cat Sponge
   and dog Sponge contact in both runtimes; broader pet interactions and
   audible output remain open.
2. South Seas pet-held theme exit/drop/return beyond controlled Coconut in both runtimes,
   all themed branches, repeated long ship
   cycles beyond the accepted controlled all-seven-gift attachment/exit/persistence matrix,
   natural gift frequency/player handoff and natural pet use of the Chest.
   Selected DoubloonB on the main runtime proves the original offer and drop; the
   pickup of the airborne coin was not completed, and the observations that followed took
   the native departure branch. Complete
   handoff remains open; the all-seven matrix establishes attachment/exit/save,
   not delivery ([evidence](../testing/rooms-beach-south-seas-and-arabia.md#south-seas-host-gift-attachment-adapter)).
3. Exact identity/placement/ownership checks for every mapped room's initial,
   timed, conditional and restored contents in both application runtimes.
4. Complete core-room inventories and remaining travel scenes; keep unfinished
   mini-games and hourly modules explicit until their actual workflows pass.

## Wild West: resource inventory and gameplay boundary

Wild West is in the published travel catalog. Its original module
contains 82 data resources totaling 16,028,207 bytes: three bitmaps, two host
LnZ files, seven filmstrips, one surface, nine text resources, 57 WAV sounds,
two string tables and one room descriptor. The largest resource is the
4,801,091-byte `DOOR_X1` filmstrip.

The seven films cover the saloon door (`DOOR_X1`), hummingbird (`HUMMINGBIRD`),
pump handle (`PMPH_X1`), pump body and water (`PUMP_X1`, `PUMP_X2`), trough
(`TRGH_X1`) and wanted poster (`WANT_X1`). Both host outfits resolve all original
clothing references: six unique cowboy modules for `AC-WESTHOST`, including two
Boots instances, and three Mexican-outfit modules for `CH-WESTHOST`.

Transport checks verify every byte and reject malformed payloads before module
publication. They do not construct the room or establish any prop, toy, host or
mini-game behavior. The source survey in [the room inventory](#wild-west-resource-inventory-and-gameplay-boundary)
records the pump, trough, door, poster, bird feeder/bird, hummingbird, gopher
mini-game, ledge and conditional toy spawns. Published-room acceptance and its
remaining conditional-spawn limits are described below.

The source-mapped room inventory is:

| Object | Spawn condition and placement | Retirement or persistence |
| --- | --- | --- |
| Pump body, handle, trough and water | Every temporary-room initialization; four actors positioned by their original films. | The pump owns and destroys its three children. |
| Saloon door | Every temporary-room initialization; caller supplies `(588, 144)`, while the original initializer uses film geometry. | Deleted by temporary-room cleanup. |
| Wanted Poster | Every temporary-room initialization at `(878, 80)`. | Marked for native removal during cleanup; picture filename saved by destruction. |
| One found toy | Five-percent draw, then one of Longhorn Skull, Arrowhead, Fossil or Rattlesnake Tail; random floor placement. | Removed on exit only while still in this room; an exported toy is retained. |
| Desert Tortoise | Independent ten-percent draw at `(600, 500)`. | Deleted by temporary-room cleanup, including when carried. Held-facing viewport projection is corrected and [verified in MAIN and WORKER](../testing/rooms-circus-and-wild-west.md#desert-tortoise-held-facing-viewport-correction). |
| Tumbleweed | Independent ten-percent draw at a random floor position. | Temporary-room cleanup leaves it to its own lifecycle. |
| Bird Feeder | Ordinary first fill, suppressed by the explicit-fill flag; random floor placement. | Normal toy ownership and inventory persistence. |
| Gopher entrance | Every real room entry. | Deleted before base room exit. |
| HummingBird | Every real room entry; initially inactive. | Deleted before base room exit; no original launch caller found. |
| Ledge | Room initialization, rectangle `(75, 380, 300, 690)`. | Owned by the Area; no lairs are constructed. |
| Visiting host | Eligible twentieth ticks after tick 50, outside a mini-game. First/repeat admission is separate; an already-visited host branch has an 80% early-return gate. | Native host retirement and species-specific information save. |
| Host gift | After host admission, a 50% action gate and 20% gift gate, then a two-way Arrowhead / Rattlesnake Tail choice. Separate from the five-percent room find. | Native KillHost drops the same gift into the Area. Both controlled gifts pass public exit, exact same-room checkpoint/fresh HostLoad and zero-owner Close in MAIN and WORKER; Goal 42 delivery and player handoff remain open. |

Random floor placement uses the viewport, floor query and the original margins.
The three temporary-toy probability checks are independent; a visit can contain
more than one conditional toy. These source rules are not substitutes for
browser inventory and refresh tests.

The published Area implementation covers construction, destruction, regions and
its single ledge. The room-content coordinator follows the original five-percent
find, independent ten-percent tortoise and tumbleweed draws, first-fill Bird
Feeder, and entry/exit ownership rules. The room and its child dependencies are
registered in the production application.

The saloon door passes both original 85-frame swing sequences through shared
Host dispatch, including held/released clicks and native sound/event requests.
`DOOR_X1` contains only `doorSwingIn` and `doorSwingOut`. The original code also
requests `ClosingIn`/`ClosingOut`, which are absent; the group lookup queues no
frames but still completes its sound/event and pending-state transition.
This preserved resource/code mismatch does not establish an additional closing
animation.

The Wanted Poster uses the inherited picture-frame bitmap owners with its own
next-frame image aperture and fixed-prop flags. Its original `WANT_X1` artwork,
geometry, native photo notice, picture-filename persistence and destruction pass
component checks. Both browser runtimes also pass original default-image
loading, actual poster clicks, BMP selection, Cancel/Escape, immediate refresh
before destruction, room return and complete shutdown. Restored paths and
native bitmap pixels match the selected image. The original destructor compares a
signed filename byte with `0x2f30`, so even an empty filename takes the write
branch. No replacement behavior is inferred from that unreachable comparison.

The pump assembly constructs its handle, trough and water as separate actors
with the original parent links. In both the stock and restored Wild West,
the port makes the trough a finite water source through its existing
`SpriteDrinkable` interface. Each accepted drinking animation consumes one
of its three water levels. An empty trough offers no further water, and
repeated sip events during an active lowering animation consume nothing more.
Three manual pump strokes add one level, capped at three. Ambient water drops
never refill it. Drinking and manual refill write the level and timestamp
through the existing option storage immediately, rather than waiting for
room destruction. The original elapsed-time evaporation on load remains.

Initialization gives the trough the usable-object category and water-bowl
properties without changing its native class. Its food eligibility is zero
while empty and restored when water is added. The canonical trough reports
itself as rooted, so the existing fixed-food exception permits drinking
without making it grabbable. Generic bowl collision handling also preserves
its fixed position and native pump links. Plan 24 uses the trough's own
`+0x258` mouth offset before State 37 drinks through `SpriteDrinkable` at
`+0x3c60`. The native lowering handler only queued animation without consuming
its level, so finite consumption is an intentional port behavior. The
[docking dispatch correction](bugs/port/wild-west-trough-drinking-dock.md)
is separate from that gameplay change.

Authored component fixtures cover supply, persistence, target eligibility and
docking in both room sets. Original-film and selected-sip pet checks are
separate and have not been rerun for finite consumption. A bounded WORKER
room check observed a third handle press and refill, but no qualifying trough
request in its observation window. Natural browser drinking remains
unverified. See [pump and drinking checks](../testing/rooms-circus-and-wild-west.md#wild-west-staged-room-components).

The room HummingBird retains its entry-owned actor while inactive. Its original launch and
update bodies pass flights in both directions with the original artwork;
crossing the horizontal boundary deactivates it without deleting it. The same
actor can be relaunched. The original executable sections contain no direct call or jump to the launch
body, and the mapped module has no absolute pointer to it. These bounded source
checks and direct launch tests do not establish a natural in-room trigger. Bird Feeder uses a different bird actor: its original-resource
checks cover mounting, two flying birds, pickup-triggered departure and eventual
bird retirement. Separate WORKER and MAIN application checks retain those
same two owners through public Family Room mounting, 102/100 flight updates,
public pickup and both original deletions, followed by 41 healthy updates and
zero-owner Close each (`tests/petz/check_browser_native_bird_feeder_departure.py`).
This adds pre-refresh departure evidence, not another
refresh proof; see
[the exact scope](../testing/rooms-circus-and-wild-west.md#wild-west-toys-and-prairie-dog-outcomes).
Wild West itself has no hanging region 3: its original initialization only
populates regions 4 and 6, so its ordinary floor-spawned feeder cannot mount
there under these rules. No region or bird state is changed to bypass that
original restriction.

The gopher entrance object loads `PrarieDogHost.spr` from the shared
`Petz 5 Rez.dll`, rather than from the room module. Its arrival, both idle
animations and cleanup pass original-artwork checks. The separate Prairie Dog
controller and game pass a worker-page round entered through this object,
with actual pet pickup/drop, terminal computer-win animation, played-counter
increment, gopher restoration and retirement of all forty game-owned actors.
Real Case dragging and strict full application Close also pass. The main-thread
check completes a player win, creates the native-selected Striped Circus Ball
prize with original artwork, increments both statistics and closes cleanly.
Worker winning, prize parity and outcome persistence also pass;
see [mini-game acceptance](../testing/rooms-circus-and-wild-west.md#prairie-dog-rules-and-original-resources).

Room lifecycle checks cover entry/exit ownership, ambient sound branch
ordering, the extended boundary, host creation and retirement, host gifts,
Goal 42 references and species-specific host save keys. The six themed toys
(Longhorn Skull, Arrowhead, Fossil, Rattlesnake Tail, Desert Tortoise and
Tumbleweed) also pass isolated cat and dog sessions with original resources, player
pickup/drop, ordinary updates and retirement. Both browser runtimes also pass
empty-roster entry, return, abrupt refresh and complete shutdown, first using an
isolated candidate and then the published bundle. These runs verify the original ledge, no lairs, four linked
pump actors, door, poster, entrance gopher, inactive hummingbird and one Bird
Feeder. The pump assembly, door, poster, entrance gopher and hummingbird retire
on exit and are recreated on return. Cleanup also removes the optional Tortoise
and any found toy still hosted by this room; an exported find survives.
Tumbleweed is not retired by `KillTemp` and follows its own lifecycle.
When a found toy is retired through Case storage, its exact raw room borrower
is cleared before freeing the actor, preventing a stale-pointer checkpoint.
A selected Longhorn Skull passes public Case export, Family Room placement,
exact refresh restoration and room re-entry in both runtimes; see
[found-toy export checks](../testing/rooms-circus-and-wild-west.md#wild-west-found-toy-export-and-retirement)
for controlled-spawn and remaining coverage limits.
A bounded worker run over 20 ordinary visits naturally selected Tortoises,
verified temporary-owner exclusion from committed saves, refreshed without a
duplicate and completed shutdown. It did not sample finds or Tumbleweed.
A prior incomplete run observed Tumbleweed across refresh but later failed in
the observer when reading its retired borrowed pointer; it is not completed
Tumbleweed lifecycle acceptance. HummingBird natural launch and autonomous
trough drinking also remain unverified.
A separate [selected Tumbleweed checkpoint check](../testing/rooms-circus-and-wild-west.md#selected-tumbleweed-checkpoint)
passes in both runtimes: its original unsaveable owner is live at an automatic
checkpoint, absent from the exact committed roster, and not restored after
reload and public room return when the fresh spawn gate is skipped. Only that
gate input is controlled; original placement and updates are unchanged. This
covers checkpoint exclusion, not sustained rolling or natural retirement.

A separate [selected rolling check](../testing/rooms-circus-and-wild-west.md#selected-tumbleweed-rolling-and-viewport-projection)
passes in both runtimes. The port reads the
canonical Shell RECT's numeric left edge for the comparison with
the sprite edge. Original strict intersection, rolling chance and retirement
rules remain intact. Both runs witness same-owner movement and successful
inside rolling continuation; MAIN also witnesses partial overlap and an
outside 20-percent decision. Both close with zero native owners and unchanged
source pins. Only the initial spawn gate is selected; natural spawn frequency
and successful offscreen retirement remain outside this acceptance.

Populated host interactions have separate acceptance checks. A provenance-aware
main-thread run captures natural Chihuahua Rattlesnake Tail gift creation,
reciprocal attachment, later room release, 203 follow-up updates and zero-owner
Close. The corresponding worker run completes sixteen visits, nine natural host
arrivals, three attributed random room finds and clean Close, but does not
select the host gift branch. Room finds and host gifts are tracked separately;
no Case inventory transfer is inferred from a held toy.

Controlled first-host Arrowhead and Rattlesnake Tail pass attachment,
public room-exit drop, actual host retirement and exact same-room checkpoint
restoration in both runtimes. Each fresh HostLoad matches the committed
692-byte row, 37 properties, native ID and pre-Init rectangle; all four runs
retain the same 3,404 source pins and end with zero-owner Close. The original
reached 50-percent action and 20-percent gift draws, followed by the two-way
choice, are recorded before the initial selection. First/repeat host admission
is separate; the repeat-visit 80-percent early-return rule remains unchanged.
The setup hook is removed before later visits and reload. This does not establish
Goal 42 delivery, player handoff or natural gift frequency
([checks](../testing/rooms-circus-and-wild-west.md#wild-west-host-gift-integration)).

Closing in Wild West and relaunching resumes in Wild West. World
initialization saves the Pump-family Hosts through `Host::SaveToyz`
(`4c18d0`) like other sprites, after a port fix to its cast identity check.

## Static survey of the travel scene modules

A static reading of the bytes of the eight travel scene modules that were the last to be built (Capstone over the
real `.env` files; the Ghidra cache's method labels are `0x1000` above the real code addresses, its table labels
`0x4000` to `0x7000` above), made before those scenes were built. Nothing in it was run in the
original. It is kept for its findings about each module; the sections above hold what the port builds and what is
verified. The column "Ported / same class / new" is the port's state at the time of the reading: "ported" means the port already
constructed that module, "same class" that the toy's EXE family class was ported for another module, "new" a class
the port did not have. Every scene, and every toy module a scene spawns on entry, has been built since. The last
column is the module file and its data packet (the `files` table carries each scene module whole).

| Scene | Area bytes | Themed toys (InitTempAlpo) | Ported / same class / new | Other toys | New scene classes | Host (`+138`) | Module file / data |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Fantasy Castle | `0xca8` | Unicorn (Dogz, or 50% in Petz 5) or Cat Night Light | 1 / 1 (`Sprite_Cloc_C2`, own code) / 0 | none (`RealFillOnce` is `ret 8`) | Sprite_Armor (knight host, mini-game) with KnightHostHead and KnightHostArm, Sprite_SpellBook | none | 10.1 MB / 9.9 MB |
| Haunted Mansion | `0xc8c` | none (InitTempAlpo is `ret`) | - | first fill: Haunted Box (17 KB with goals), Scarecrow Ragdoll and Spider Snacks Box, Paw Night Light (same class); hourly at local minute 0: one of 53 to 57 catalog toys | Sprite_HauntedClock with its four hands/pendulum/drawer parts, Sprite_Eyes, Sprite_Bat, Sprite_SleepingMrBonez (mini-game) | none | 3.6 MB / 3.5 MB |
| Beach | `0xcb4` | 30% Hermit Crab; 30% one of Green/Purple/Red/White Shell; always one of Beach Ball, Fish Bone, Stick | 3 / 4 shells (`Sprite_Shel`) / 1 (Hermit Crab, EXE `Sprite_Crab`) | mode 1/2 fill: Green Flying Disk; the wave washes up Driftwood, Fish Bone, shells, Hermit Crab, Red Boomerang, Plate of Leftovers, Catz/Dogz Plush | Sprite_Clds, Sprite_Plns, Sprite_Wave | none | 15.5 MB / 15.3 MB |
| Salon | `0xca0` | Sponge, Towel (no gate) | 0 / 2 (`Sprite_Brus`) / 0 | mode 0/2 fill: Wood Cat Brush (same class) | two Sprite_SalonDoor windows, Sprite_Salon_Weather ×2, Sprite_DayToCloudy_Salon, Sprite_Shower with five parts; plus a Ledge and the EXE closet `Sprite_CClo` (`g_CClo`) | none | 14.2 MB / 14.1 MB |
| South Seas | `0xcac` | one of 18 (no gate): 3 feathers, DoubloonA..C, Coconut, Pirate Flag, Pirate Skull, Parrot Plush, Treasure Chest, Mosquito, Beetle, Blue/Red Butterfly, 3 message bottles | 1 / 5 (`Sprite_Shel`) / 12 (`Sprite_Fthr`, `Sprite_FBug`, `Sprite_Bttl`, Pirate Flag, Treasure Chest) | MaybeMakeHole buries one of 5 Shel toys; host gift: gems or doubloons | Sprite_Ship | `0x3f2` `bd-southhost`, `0x3ee` `ta-southhost` (cat mix 0) | 10.2 MB / 10.1 MB |
| Snow Scene | `0xcf4` | Carrot Seeds (no gate) | 0 / 1 (`Sprite_SBox`/`Sprite_Seed`) / 0 | first fill: Coal Bag; Sled with riding goal/plan/state | EXE `Sprite_Snow`, Smoke, lights, utilities, two Lairs, ActCold, WatchSnowman and the room RunAndSlide goal/plan/state | `0x3f9` `sd-snowhost`, `0x3ef` `rd-snowhost` (cat mix 1); 40% goal `0x2a` | 9.6 MB / 9.4 MB |
| Circus | `0xcc8` | none from a toy table | - | first fill: Circus Cannon; shelves: Gold Hoop, Short Stool, Red And Yellow Circus Ball, Confetti Ball ×2; balloon machine: Red/Green/Blue Balloon; host gift: circus balls | the Area lifecycle, the host, the band and the balloon machine | `0x3fa` `dh-circhost`, `0x3f1` `rb-circhost` (both mix 1) | 9.1 MB / 8.9 MB |
| Wild West | `0xcb0` | 5%: one of Longhorn Skull, Arrowhead, Fossil, Rattlesnake Tail; 10% Desert Tortoise; 10% Tumbleweedz | 0 / 0 / 6 | first fill: Bird Feeder (same class `Sprite_Cloc`, plus `Sprite_BirdFeederBird`); host gift: Arrowhead or Rattlesnake Tail | Sprite_Pump with handle, trough (`SpriteDrinkable`) and water flow, Sprite_DoorWW, Sprite_WantedPoster (`Sprite_Pict`), Sprite_HummingBird, Sprite_MrGopherHost (mini-game), a Ledge | `0x3f3` `ch-westhost`, `0x3f0` `ac-westhost` | 16.2 MB / 16.0 MB |

Findings of the survey about single modules:

- **Fantasy Castle:** InitTempAlpo reads Shell `+278`: 0 loads Cat Night Light by path (`DLLNew`), 1 asks
  `InitFillToyz("Unicorn")`, 2 picks either with an odd/even draw. The table entry `\Resource\Toyz\Unicorn.toy`
  (`10007158`), the group "magicBookdance" and the misspelled `GetWorldBoundry` (`10002a40`) are referenced by
  nothing. Its Cat Night Light is `Sprite_Cloc_C2`, with the EXE `Sprite_Cloc` bodies `495e90` and `495f10`; the
  same code gives the Haunted Mansion its Paw Night Light.
- **Haunted Mansion and Salon:** both misspell `GetWorldBoundry` (`10003630`, `10004c80`) and never reference it,
  so they keep the base boundary. The Haunted Mansion's hourly lists name "Yellow Flying Disc" (the file is
  `Yellow Flying Disk.toy`);
  [the filename correction](bugs/original/yellow-flying-disk-lost-to-a-misspelled-name.md)
  preserves the lists and repairs delivery. All 164 native hourly selections build and pass moved/unmoved minute-1
  checks. The Salon's `SALONBUBBLEBATH`, `SALONLEFTDOOR` and `SALONRIGHTDOOR` resources are named by no code (about
  1 MB the packet carries unused); the Salon sets Shell `+1` to 1 in RunUpdate where every other scene clears it.
- **Haunted Mansion, the Haunted Box:** it is the Enchanted Box's class with its own art, groups and ghosts, so it
  joins the Enchanted Box's table sets and packet; see [The Haunted Box](mini-games.md#the-haunted-box).
- **Beach:** the themed shell is not stored, but KillTempAlpo deletes every sprite the Beach hosts with adjective 2
  == 26, so a shell lying there is removed on exit (confirmed when the scene was built); the Hermit Crab is deleted
  on exit even while carried. The Red Boomerang is `Sprite_Toss_B1`, a ToySprite module whose table ends at `+2e8`;
  the Hermit Crab is the EXE `Sprite_Crab` `4974b0` with its RunUpdate `497890` (see
  [The Beach](beach-and-south-seas.md#the-beach)). A thrown boomerang and a walking crab hiding from a pet are
  observed in Node
  ([scene behaviours](../testing/rooms-beach-south-seas-and-arabia.md#scene-behaviours-in-the-beach-and-south-seas)).
- **South Seas:** `MaybeMakeHole` (`10001d60`) tests its point against region 0 (not region 2 as first read), which
  the scene never fills, so it never digs (see
  [quirks](bugs/original/south-seas-never-buries-its-treasure.md)); the fifth path,
  `\Resource\Toyz\Pirate Skull`, lacks `.toy`. RunUpdate's countdown `+c88` is only ever 0, so the ship refresh and
  its sound run on every tick.
- **Snow Scene:** if the Carrot Seeds cast fails, `100039ce` reads through a null pointer. `Sprite_Tree` and the two
  geese classes are never constructed.
- **Circus:** KillTempAlpo deletes only the shelves and `CleanupBand` is never called, so whichever of the band or
  the balloon machine the first visit chose stays for the session.
- **Wild West:** KillTempAlpo never deletes the Tumbleweedz and deletes the Desert Tortoise even while carried. The
  original empty hanging region prevents mounting the Bird Feeder in the room, and the port uses no region or state
  override for it.

## Bugs

- [Turning on a Petz 4 Kitchen tap drew a second handle](bugs/port/restored-kitchen-tap-placement.md)

- [Pets could appear between parts of the Petz 4 Wild West pump](bugs/port/restored-wild-west-pump-draw-order.md)

- [Plan 24 had no docking route for the Wild West trough](bugs/port/wild-west-trough-drinking-dock.md)

- [WatchSnowman rejects both coal and carrots](bugs/original/watchsnowman-rejects-coal-and-carrots.md) (original game): The Snow Scene's WatchSnowman goal requires a target that is coal and carrot at once.
- [WatchSnowman waits without a plan](bugs/original/watchsnowman-waits-without-a-plan.md) (original game): After its approach the goal can be left with no plan and nothing that ends it.
- [Snow Scene selects an unrelated animation instead of sliding](bugs/original/snow-slide-plays-an-unrelated-animation.md) (original game): RunAndSlide passes a generic action as a species action, so the pet does not slide.
