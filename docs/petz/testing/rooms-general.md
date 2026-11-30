# Room checks in general

[Documentation](../../README.md) | [Testing](README.md)

What is verified for rooms in general: travel between scenes with Go To, the More Scenes picker, what each scene
module must hold on entry, toys dropped on and input given to scene props, room inventory across refresh and
relaunch, the questions every Area answers, and the world boundary. The per-room pages hold what is specific to a
room. The mechanism is described in [Scene travel](../world/scene-travel.md) and [Rooms](../world/rooms.md).

Browser checks run the production page in headless Edge with real input, on the worker runtime unless
`--runtime main` is given. `--with-pet` in `check_browser_native_goto.py` imports a male cat built for the run
(`tests/petz/built_pets.py`, written under `--out`), as its `--case-door-travel` mode and the other travel checks
do. In `--case-door-travel` the pet the game brought to the Door counts as waiting behind the closed Door both in
state 14, hosted by the Case, and in StateExitPetDoor 15, hosted by the room and asking to come out (`+4b89`).

## Scene travel (Go To)

`tests/petz/check_browser_native_goto.py` travels between scenes on the production
page with real input. It runs in the default worker runtime and reads native
state where the Application runs; `--runtime main` pins the main thread.

```powershell
$env:PYTHONPATH='.'; python tests/petz/check_browser_native_goto.py
python tests/petz/check_browser_native_goto.py --with-pet
```

With `PETZ_SKIP_PREGAME` and an empty profile it starts in the Adoption
Center, presses Go To and derives the expected rows rather than listing them.
It reads every Area `.env` in the bundle's `files` packet (name from
STRINGTABLE 1001, flags from RCDATA 1003 `+0x48`), requires the loaded
catalog (`66a578`) to hold exactly those scenes, and builds the `408db0` rows
from it. Needed Areas (`GetIsNeeded` `4afc40`, Area `+53c` bit 2, which holds
the LoadInfo flags; Family Room exempt), `+314` 0x20 and the Nursery are left
out. Home scenes follow the template's first separator (row 1, after Adoption
Center), from row 2, as `0x2b5c+n`. Travel scenes (0x40) follow the next
separator, from row 3, as `0x2cec+n` (`408f36`). Both are in catalog order,
within `(height-350)/30` rows. Text and command ID must match for every row. The
overflow rows are outside this regular-size harness; a bundle that would
overflow fails that check. The separate [More Scenes picker](#more-scenes-picker)
acceptance below covers their native picker. Adoption Center and Desktop must be
disabled (Desktop mode is not available in the browser port). While the menu is open
Shell `+554` must be 1. It chooses Family Room, requires the Family Room,
`+554` back to 0 and both Adoption Center slots empty (`KillPetz`). It then
presses the Case's Go To, requires Family Room and Desktop disabled, and returns to the
Adoption Center. Last, it goes to the Family Room again and presses a Case
slot button, which with no adopted pets goes to the Adoption Center.

`--with-pet` imports the cat (a copy; the source file is not changed), starts through the original Intro, admits
the cat from the Case and waits until it is in the Family Room, admitting it again if it walks out through the
Door. It travels to the Adoption Center and back with Go To and requires the cat to stay hosted by the Family
Room, not the current scene, during the visit, and to be in the current scene after returning.

The default mode was run again with the rows and command IDs of the insert places above (`408f36`) and passes in
both runtimes, worker and main. `--with-pet` does not compare the rows. Its recorded pass in both runtimes is from
before the insert places were corrected, and no later run of it is recorded.

Component coverage: `tests/petz/native-oberon-pick-area.test.mjs` builds the
original menu 122 through `408db0` and checks `409a20` row states in the Family
Room, Fullscreen and the Adoption Center, the queued command 9, the `Trn`
lookup of `409900`, the `4046b0` Go To arms and the `406920` `WM_MENUSELECT`
arm. Desktop queues Fullscreen on a supported desktop host, is disabled there while already in Fullscreen or Active Background, and is omitted from the browser popup. `tests/petz/browser-native-popup-platform.test.mjs` checks the TrackPopupMenu
panel: order, states, submenu, `WM_INITMENUPOPUP`, the closing
`WM_MENUSELECT` and the posted `WM_COMMAND`, and cancellation.
`tests/petz/test_native_oberon_pick_area.py` pins the bodies and tables (see
[Scene travel (Go To)](../world/scene-travel.md#scene-travel-go-to-1)).

With all sixteen installed scenes in the catalog the shell height is 768, so 13 rows fit, split 6 home and 7
travel, and the 7 home and 6 travel scenes fit exactly with no overflow. The rows read Adoption Center; Back Yard,
Beach, Family Room, Fantasy Castle, Haunted Mansion, Kitchen, Salon (11102 to 11108); Arabia 11503, AsianTemple
11504, Circus 11507, Snow Scene 11513, South Seas 11514, Wild West 11515; then Editor, Custom Scenes, Playpen
(11018, the port's row from Petz 4), Desktop, www.petz.com, Petz Publisher, Exit. The page shows them without
Desktop, so the check expects the Playpen row between Custom Scenes and www.petz.com. The room itself is checked by
[the Playpen checks](rooms-playpen.md).

The check also requires the popup's separators to part Adoption Center, the
home group and the travel group (with the Fantasy Castle and the Haunted
Mansion), then Editor, with no empty group between two separators.
`tests/petz/browser-native-popup-platform.test.mjs` covers the presentation
with deployment hiding, and a run of separators drawn as one line.
`tests/petz/native-goto-menu-order.test.mjs` checks the rows and separators
`408db0` builds without the installation (the installed catalog, an
overflowing one and one without travel scenes), and
`tests/petz/test_native_goto_menu_insert_places.py` pins the insert places at
`408f36` (see [the port bug](../interface/bugs/port/go-to-put-the-home-scenes-above-their-separator.md)).

## More Scenes picker

`tests/petz/check_browser_native_more_scenes.py` verifies the original dialog 215 and its procedure `410410`, opened
by the real Go To overflow commands; both runtimes pass. The catalog fits at Shell height 768 and does not show
these commands, and shrinking the browser page does not change that height. The check therefore serves a platform
fixture, applied before construction, with a desktop size of 1024 by 768 and a work area of 1024 by 600, as a
taskbar would leave. The game workspace is unchanged: the original menu quota and the real catalog produce the
overflow, and the check writes no Shell, menu or actor field and invents no scene.

```powershell
python -m tests.petz.check_browser_native_more_scenes --runtime worker --evidence-prefix <new folder>
```

Both runs require the exact unsorted lists, with no initial selection:

- Home: Back Yard, Beach, Family Room, Fantasy Castle, Haunted Mansion, Kitchen,
  Salon.
- Travel: Arabia, AsianTemple, Circus, Snow Scene, South Seas, Wild West.

The test presses the actual Go To and overflow rows, uses keyboard End/Home,
cancels without changing rooms, reopens, then uses End plus OK to reach Salon
and a real double-click to reach Wild West. The list is explicitly focused
before keyboard input; this does not establish Tab traversal into the list.
Both actual lists fit their 290-pixel viewport, so these runs do not establish
scrolling. Shell modal count stays 1 while native ticks continue and the current
room, selection and rows remain unchanged. Modal count
returns to 0 after dismissal/navigation. Wild West's original Gopher help
notice, string `0x20b3`, has the expected text, one modal owner and its 512-byte
native stack frame; the real OK button dismisses it. Public Close releases all
measured heap/global allocations, stack frames, windows, graphics/DC leases,
audio/mixers, watchers, timers/messages and input capture in both runtimes.

`python -m tests.petz.check_browser_ownerdraw_list` runs eight platform scenarios with the original dialog-215 bytes
and a recording parent procedure: per-item measurement, drawing of visible rows only, variable row heights,
selection and double-click, real keyboard and wheel scrolling, plain and multiple-selection lists, rows hidden or
disabled by the deployment with unchanged native indices, text and count, and clean-up after a failure of
measurement, drawing, font acquisition or font restoration. Two regressions guard the End key with hidden rows
(the equal-offset scroll) and the selection of the control font.

Font evidence is deliberately split. Native `WM_MEASUREITEM` uses the actual
converted stock object 17 for measurement only; stock-17 raster drawing remains
unsupported after an exploratory overlap mismatch. Native row drawing selects
the original template's MS Sans Serif 8-point font. A hidden USER32 instance of
the exact template supplies its `WM_GETFONT`/LOGFONT profile rather than a stock
font substitute; DPI and host-dependent charset mapping are recorded. The
Windows oracle covers the stock-measurement and dialog-font cases, including exact dialog-font pixels and return
values for `DrawTextA` `0x24` and `0x25`. No general pixel parity of stock font 17 is claimed.

Component tests cover the native category filters, custom-list strings, the original modal continuation, the
static string buffer, bitmap lookup and loading and publication of the dialog resource. Custom scenes are covered
by components only, since these browser profiles install none. Rows disabled by the deployment reject input and
get a visual overlay while keeping their ordinary native draw state; the native grey-row drawing (`DrawStateA`
with SRCAND) is not implemented.

## Scene module travel

`tests/petz/check_browser_native_scene_travel.py` travels to a scene module's Area through Go To and checks what
the scene must hold. `--scene` names the scene (default Kitchen), `--with-pet` takes the cat along, `--assets-dir`
selects another imported bundle and `--screenshot PATH` saves a picture taken in the scene. The options `--host`,
`--toy`, `--crab`, `--open-box` and `--hold-toy` are described below with the test hooks they set.

```powershell
$env:PYTHONPATH='.'; python tests/petz/check_browser_native_scene_travel.py
python tests/petz/check_browser_native_scene_travel.py --with-pet
```

It presses Go To (the Adoption Center's button, or the Case's with
`--with-pet`), requires the scene's row, chooses it and requires the scene to
become current and to run 60 further ticks. For the Kitchen it requires the
five cabinets (ids 5000..5004), the sink, both windows and both handles to be
hosted by the Kitchen. For Arabia it requires the four vase lids and the
themed toy to be hosted by Arabia. For the Back Yard it requires the three
leaves hosted by the Back Yard, the blinds in the Crib, the DistantDog
Sprite_Util (adjective 0 = 5), the registered GoalDistantDogBarking and the
first visit's Watering Can lying in the scene. For
AsianTemple it requires the Snow and Rain weather sprites, the day-to-cloudy
sprite and the Sleeping Monkey (Area `+21c`) hosted by the temple. For the
Fantasy Castle it requires the spell book hosted by the castle and the knight
in Area `+21c` (never added to the scene) shown, with its arm and head hosted
and shown. A first-visit help MessageBox (Arabia's "Click on the vase to play
the mini-game.", AsianTemple's "Click on the monkey to play the mini-game.",
the Fantasy Castle's "Click on the Knight to play the mini-game.", the Haunted Mansion's "Click on Mr. Bonez to play
the mini-game.") is dismissed with its button and recorded in `notices`. With `--with-pet` the cat must be hosted
by the scene and current there (MovePetz), and back in the Family Room after returning through the Case's Go To.

Further scenes:

- **Salon.** Both windows, Snow, Rain and the day-to-cloudy sprite hosted by the Salon; the clothes closet
  (`g_CClo`) hosted by the Salon with 15 cells in 5 columns; the five parts of the Sprite_Shower. The check reports
  the closet's garment rows and requires at least one (13 with the bundled garments; see
  [the clothes closet](../world/salon-and-clothes-closet.md#the-clothes-closet)).
- **Beach.** The two clouds, the plane and the Ocean Wave built with the module's tables; the wave's first start
  (within 400 ticks of entry) hosts it in the scene; the themed toy in the toy link (`+c6c`).
- **South Seas.** The Sprite_Ship (`+c8c`, root `4640`) and the themed toy in the toy link (`+c90`), both hosted by
  the scene; the toy's rectangle is reported. The doubloons have no "RestingA" group and show no frame after
  InitTempAlpo ([South Seas](../world/beach-and-south-seas.md#south-seas)).
- **Haunted Mansion.** MrBonez (`+21c`) and the eyes (`+c74`) in the scene; the clock (`+c6c`) built but not hosted,
  with its minute hand, hour hand, pendulum and drawer hosted by the mansion (roots `69d0`, `668c`, `6348`, `6004`);
  the bat built (`5974`; only its Start moves it into the scene). The toys lying in the mansion are listed, and the
  Haunted Box (root `696c`) must be among them, shut, with its one song. Ghosts stay in the scene when the player
  leaves: they answer the Area-exit `+1b0`.

The test hooks. Each leaves the original random draw in place and changes only what follows it, so the random
sequence of a run is unchanged; the game itself sets some of them from Cheat Options (Rooms > Room items).

| Option | Hook | Effect and what the check then requires |
| --- | --- | --- |
| `--host` (Arabia, South Seas) | `world.acceptNativeHostCharacterRolls` | `CreateHostCharacter` accepts its two 85% draws. The host must come to Area `+c6c`, be current, on screen and dressed (every flat row bound to its Ballz with each part ball masked and textured from the garment, every added row bound), and be freed or marked for deletion after the return. Arabia needs `--with-pet`: the Case's Go To buttons lie inside the vase rectangle, and with the host as the only pet the return press would start the vase mini-game. |
| `--host` (Back Yard) | the same | The castle host, a Pig or Bunny (the pigs-and-bunnies switch is on by default), must be in the scene's Area and freed or marked for deletion after leaving. |
| `--toy NAME` (Arabia) | `world.forceNativeArabiaThemedToy` | InitTempAlpo loads the named themed toy (Olive Treat Dish, Blue Tasselled Pillow, Genie Lamp, Snake Basket, Nest Bed); that module's toy must be in the scene. |
| `--toy NAME` (Fantasy Castle) | `world.forceNativeFantasyCastleThemedToy` | `Unicorn` or `Cat Night Light`: picks InitTempAlpo's branch after its parity draw; the toy must be in the toy link (`+c8c`). |
| `--toy NAME` (Beach) | `world.forceNativeBeachThemedToy` | The third toy of the Beach; it must be in the toy link (`+c6c`). |
| `--toy NAME` (South Seas) | `world.forceNativeSouthSeasThemedToy` | The themed toy in `+c90`. A toy whose module is not in the bundle leaves the toy link empty and fails the check. |
| `--crab` (Beach) | `world.acceptNativeBeachCrabDraw` | InitTempAlpo accepts its 30% Hermit Crab draw. The crab must be in `+ca4`, hosted by the Beach with the module's root table `249c`, and `+ca4` must be empty after returning (KillTempAlpo deletes it). |
| `--open-box` (Haunted Mansion) | none | The middle of the Haunted Box's lid rectangle (`+3c94..+3ca0`) is pressed with real input; within 200 ticks RunUpdate must open it and within 600 a Sprite_Ghost (root `65f8`) must be hosted by the mansion and flying. |
| `--hold-toy [MODULE]` (with `--with-pet`) | `world.addNativeAttachmentToCurrentArea` (recording) | See below. |

```powershell
python tests/petz/check_browser_native_scene_travel.py --scene Arabia --with-pet --host --toy "Nest Bed"
python tests/petz/check_browser_native_scene_travel.py --scene "Fantasy Castle" --toy Unicorn --with-pet --runtime main
python tests/petz/check_browser_native_scene_travel.py --scene Beach --crab --toy "Red Boomerang"
python tests/petz/check_browser_native_scene_travel.py --scene "South Seas" --with-pet --host --toy "Parrot Plush"
python tests/petz/check_browser_native_scene_travel.py --scene "Haunted Mansion" --open-box
python tests/petz/check_browser_native_scene_travel.py --scene Beach --with-pet --crab --hold-toy "Toyz/Hermit Crab.toy"
```

**`--hold-toy`: what a pet holds when the player leaves.** While the Go To popup is open (Shell `+554` holds the
world update) the check gives the cat the first toy lying in the scene that its own AttachSprite (`+394`, `4b6c90`)
accepts, with its `+e8(3,0)` ball, as Arabia's host takes its gem; `MODULE` is tried first where it lies in the
scene. It then chooses the row. The recording hook notes the current scene and whether Pet Area exit made the
call, and does the same move. For every held toy the check requires that the cat held it (its Host was the cat),
that it was moved once with the scene being left still current, and that after arriving the cat holds nothing and
the toy is hosted by the scene it left, not freed. At least one of the moves must be the DetachSprites of Pet Area
exit: the world runs a few updates between the choice and the scene change, and the cat's own state sometimes
drops the toy first. The one exception is a temporary that the scene's own exit deletes first, the Beach's Hermit
Crab: KillTempAlpo deletes it before ResetPet runs, so it must be freed or marked for deletion with nothing
dropped. See [Scene travel (Go To)](../world/scene-travel.md#scene-travel-go-to-1).

**The return press and the mini-game rectangles.** The return press avoids each scene's mini-game rectangle
(`MINI_GAME`): AsianTemple's monkey `[454,265,565,372]`, the Fantasy Castle's knight `[765,50,825,300]`, the Haunted
Mansion's MrBonez `[454,90,565,172]` and Arabia's vases `[60,300,160,460]`. Arabia's RunClicks runs
`CheckForMiniGameStart` after `Host::RunClicks`; in the original, with two pets, a press inside the rectangle
queues the "too many pets" notice, and the one-row command list (`406280`) replaces the Go To command the Case's
button had just queued, so the menu never opens
([quirk](../world/bugs/original/press-on-the-case-starts-the-mini-game.md#go-to-on-the-vases-shows-the-notice-instead)); in the port two pets start the
game there. The Case's Go To button can overlap the rectangle by a few pixels, depending on where the Case lies,
so the check presses the middle of the largest part of the button outside the rectangle (`press(..., avoid=...)`
in `check_browser_native_goto.py`) and fails with a message when the whole button lies inside it.

**Result.** Edge: every scene then built (Kitchen, Arabia, Back Yard, AsianTemple, Fantasy Castle,
Haunted Mansion, Salon, Beach, South Seas) passed on both runtimes, with and without the cat, including `--host`
for Arabia, the South Seas and the Back Yard, each `--toy` named above (all five Arabia toys; Parrot Plush,
DoubloonA, DoubloonB, Coconut, Pirate Skull and Green Message Bottle in the South Seas; Red Boomerang, Hermit Crab
and Stick on the Beach), `--crab`, `--open-box` and `--hold-toy` (Kitchen and Beach, and the held Hermit Crab).
Neither a boomerang nor a crab was thrown or walked in these runs.

Faults of the port that these runs exposed, each with its own test or description:

- a deep re-entry of plans and states that ended in "Maximum call stack size exceeded"
  ([deep plan and state re-entry](goals-plans-and-states.md#deep-plan-and-state-re-entry));
- a freed sprite named by a stale pose-cache row after returning from the Beach ("Cleared BallState rows keep stale
  words" in [Eat state 37 and toss states 79–81](../pets/pet-states.md#eat-state-37-and-toss-states-7981));
- the chase filter's `+8cc` (`57d620`) for a breed table, reached from the runaway filter's alert
  ([goal-selection groundwork](../pets/goals.md#native-goal-selection-groundwork));
- the Haunted Box's `+27c` asked by a pet's locomotion state ([the Haunted Box](../world/mini-games.md#the-haunted-box));
- the crab's Removed (`4a7ef0`) while a pet holds it;
- a weather particle as the remembered play target: the original cast (`52fe20`) is `__RTDynamicCast` to
  AlpoSprite, and `Sprite_WeatherParticle` derives from AlpoSprite, so a Back Yard snowflake (`Sprite_SnowFlake`,
  `5bcf94`) is accepted (`tests/petz/native-personality-preferred-target.test.mjs`).

Component coverage of the scene modules: `tests/petz/native-kitchen-area.test.mjs` (construction, GetSprite, ledges
and the Dogz-only lair gate, slot routing, FillOnce points, the refrigerator hum),
`tests/petz/native-kitchen-cabinet.test.mjs`, `tests/petz/native-kitchen-props.test.mjs` and the byte evidence in
`tests/petz/test_native_kitchen_area.py`, `tests/petz/test_native_kitchen_cabinet.py` and
`tests/petz/test_native_kitchen_props.py`; Arabia: `tests/petz/native-arabia-area.test.mjs`,
`tests/petz/test_native_arabia_area.py` and `tests/petz/test_native_arabia_toys.py`, with the themed toys and gems in
`tests/petz/native-toy-genie-lamp.test.mjs`, `tests/petz/native-sprite-bask.test.mjs`,
`tests/petz/native-sprite-shel.test.mjs`, `tests/petz/test_native_genie_lamp.py`, `tests/petz/test_native_sprite_bask.py`
and `tests/petz/test_native_sprite_shel.py`; the host-character rules in `tests/petz/test_native_scene_hosts.py`
([scene host characters](../world/hosts.md#scene-host-characters-1)); AsianTemple:
`tests/petz/native-asian-temple-area.test.mjs` and `tests/petz/test_native_asian_temple_area.py`; the Salon:
`tests/petz/test_native_salon_area.py`, `tests/petz/native-salon-area.test.mjs` and
`tests/petz/test_native_garment_modules.py` (the 14 garment modules' exports, name tables, GetSprite classes,
LoadInfo IDs and thumbnails).

The Haunted Mansion's hourly sweep runs over the original resources (several minutes):

```powershell
node --test --test-name-pattern="^Haunted Mansion: every hourly" tests/petz/native-haunted-mansion-hourly-original.test.mjs
```

## Dropping toys on scene props

`tests/petz/check_browser_native_scene_prop_drop.py` travels by Go To (the Adoption
Center's button, then the Case's) to each `--scene` (default Haunted Mansion,
Fantasy Castle, AsianTemple). It takes the first toy lying in the Area that a
press picks up (not under the open Case) and drags it with the page mouse onto
up to three of the scene module's own sprites, releasing it on each. Each
release runs the dropped sprite's drop-target search (AlpoSprite input
`4a7070`), which asks every Area candidate its `+1bc` GetIsInside `4a7bb0` and
`+1a4` GetDropTest `4a7890`. At least one press per scene must put the toy (or
the treat a treat box hands out) in the cursor (`+3c38`); the toy must stay
live and the page, worker and runtime must report no error. `--runtime main`
pins the main thread.

    python tests/petz/check_browser_native_scene_prop_drop.py

A static audit (pefile over the RTTI of every AlpoSprite class in the EXE and
the Area, Toyz and Clothes modules) found that every scene class keeps
AlpoSprite's `+1bc`, and that `+1a4` is overridden only by the Circus wagon
shelves, the Kitchen cabinets and the Salon closet. The drop routing lacked the
AsianTemple, Fantasy Castle, Haunted Mansion (including the Haunted Box ghost)
and Nursery props, all 38 EXE mini-game tables, and the Enchanted and Haunted
Box; an obstacle-course child's `+1a4` also sent the dropped toy's `+34` to its
own dispatcher. All are now routed (`tests/petz/native-alpo-drop-targets.test.mjs`),
and `tests/petz/test_native_scene_prop_drop_slots.py` pins the slots for the
reachable roots. On the worker the Haunted Mansion's eyes and clock hands, the Fantasy Castle's spell book and
AsianTemple's weather sprite and monkey each took a dropped toy.

`--scene "Adoption Center"`, given first, stays in the starting scene, where
the starter toys lie in the Area. The Area's policy is 3, so the flags-4 search
(`41b990`) walks every Area child and the Door nested in Sprite_Adpt. The
routing lacked the Adoption Center's own sprites: the module's Sprite_Adpt
(`5e34`, and the EXE root `5b9e98`), BigBoardManager (`5638`) and
LostFoundBoardManager (`59a8`), which all keep `4a7bb0`/`4a7890`. The first
slow release of the Rubber Star Ball stopped the runtime on the BigBoardManager's `+1bc`. All four are routed and
pinned; on the worker the ball dropped on the Lost & Found board, the Sprite_Adpt and the big board, and stayed
live. Not covered at run time: Snow Scene and Beach props (covered by the static audit).

    python tests/petz/check_browser_native_scene_prop_drop.py --scene "Adoption Center"

## Pressing and dragging scene props

`tests/petz/check_browser_native_scene_prop_clicks.py` presses, drags and releases
every on-screen prop of each scene module (Haunted Mansion, Kitchen, Arabia,
AsianTemple, Fantasy Castle, Circus, Wild West, South Seas, Snow Scene, Beach,
Back Yard, Salon) with real input. In the Haunted Mansion each clock hand must
be grabbed while pressed, released after, and pinned back to the clock face.
Every Area-hosted sprite of the scene's module that keeps `+3667` must be among
the pressed ones (only the two clock hands do); the Wanted Poster's picture
picker is cancelled. `--with-pet` admits the cat first, so that the pick-up and drop events reach a pet; `--runtime
main` pins the main thread.

    python tests/petz/check_browser_native_scene_prop_clicks.py

`tests/petz/test_native_scene_prop_input_slots.py` pins, from the original modules,
the slots `AlpoSprite::RunClicks` (`4a7070`) asks of a prop that keeps `+3667`
(`+21c`, `+28`, `+194`, `+228`, `+220`, `+180`, `+18c`, `+298`, `+1d0`, `+1d4`,
`+198`, `+19c`): every AlpoSprite class of the Area modules keeps the
AlpoSprite (or XSprite) bodies for them, except the Wild West's Wanted Poster
and the Nursery bowl, and the Haunted Mansion's clock Init leaves `+3667` set
only on the two hands. `tests/petz/native-scene-prop-input-slots.test.mjs` presses
each hand through the real prop phases (it is grabbed and gets the grab
cursor), moves a held hand with the cursor through `+1a0` and SetHoldPoint
(`native-alpo-grabbed.js`), and checks that all eight mansion props answer
every input-phase slot (see
[The Haunted Mansion](../world/fantasy-castle-and-haunted-mansion.md#the-haunted-mansion)).

## Room inventory and persistence checks

`python -m tests.petz.check_browser_room_refresh --runtime main --place-toy` and
`--runtime worker --place-toy` exercise abrupt refresh without native Close or
Save. Real Go To and suitcase input place a Water Spray Bottle in Family Room.
Both runs retain all six stock toys plus the placed bottle and all eight Case
rows across two `page.reload()` calls and a fresh isolated browser context
restored solely from the persisted profile. Restored toys have their native
type and interaction flags, loaded films and positive rectangles; actual
pickup and release of the restored bottle resumes ordinary updates without
held references or automatic frames. Putting the Blue Dog Brush into the Case
then removes it from the room and adds one previously unavailable Case row.
A third abrupt refresh preserves the resulting six room toys and nine Case
rows in both runtimes. 

`python -m tests.petz.check_browser_native_kitchen_inventory --runtime main --relaunch`
and `--runtime worker --relaunch` also pass with checkpoint storage. Exact
stock, nested cabinet contents, real controls and repeated re-entry precede
native Close and fresh-page restoration. Both closed sessions retire all
tracked native owners; restored cabinet counts are 3/1/0/1/2 with native
properties and unique IDs. The observer reads checkpoint entries over legacy
keys while retaining the original registry/large-file byte assertions. 

The checkpoint storage suites cover a failed single-generation write, partial
native HostSave rollback, registry/large-file consistency, legacy migration,
deletion markers and a refresh during a held-object transaction. The native
world capture suite also exercises nested inventory, uninitialized rooms,
special Area RTTI and non-destructive saving. A repeat native HostSave test
observes the large file being truncated and rewritten in staging, verifies
zero durable writes for identical final content, then changes a real saved
rectangle and verifies one publication. These tests do not establish
full simulation, pet-file or destructor-only prop autosaving; see
[room inventory storage](../interface/file-storage.md#room-inventory-across-browser-refresh).

`python -m tests.petz.check_browser_native_family_inventory --runtime main` and `--runtime worker` use real Go To,
mouse input and File > Exit in their own browser profiles. They check the stock inventory of the combined mode, the
native option writes of the Fire and the Window, retirement of temporary scenery, re-entry and restoration in a
fresh page (Fire and Window state 1 restored). They do not cover other modes, contents the player added or pets in
the room.

### Family Room species upgrades

`python -m tests.petz.check_browser_native_family_mode_upgrade --runtime worker`
and `--runtime main` each pass both isolated same-profile sequences: Catz 0
to Both 2 to Both 2, and Dogz 1 to Both 2 to Both 2. The shared
`SpeciesInstallation` helper changes admitted original resource availability;
normal shell resource initialization derives the mode. No actor, mode field,
RNG or gameplay callback is assigned. Each real reload retains the browser's
checkpoint storage. All four sequences produce stock counts **4 → 6 → 6**,
with source-defined Lair counts, ledges and scenery, exact live-to-saved rows,
restored selectors, all 37 properties and rectangles, and zero-owner native Close.

Complementary toys are constructed before Host saved rows load. The passive
observer forwards EnsureUniqueID and InitToy exactly once and records occupied
IDs, reserved IDs and the signed minimum at each original allocation boundary.
For Catz upgrades the saved Clock/Picture/White Pillow/Wool Post IDs
100/101/102/103 become 102/103/104/105. For Dogz upgrades Clock/Picture/Blue
Brush/Blue Pillow IDs 100/101/103/102 become 102/103/104/105. The complement
already occupies 100/101. Each remap must match the original signed-WORD
allocator; the subsequent Both-mode refresh changes no IDs. This is original
collision handling, not a bug correction or a generic allowance for changed IDs.

Host OnceOnly stores the latest mode, not which species have ever been covered; an additional fill after a
downgrade and a new upgrade follows from the source and was not exercised. Upgrade checks with an empty roster do
not establish interactions with pets or every room's mode rules.

`python -m tests.petz.check_browser_native_south_seas_inventory --runtime main` and `--runtime worker` check three
unforced visits each: the Ship and themed owner counts, retirement on exit and a natural Ship cycle within one
visit. The helper `tests/petz/check_browser_south_seas_ship.py` observes existing state and forces no phase or
random draw. `tests/petz/native-south-seas-ship-frames-original.test.mjs` verifies the original animation groups and
blank endpoints independently. See
[room contents](../world/room-contents.md#south-seas-themed-table-and-later-objects) for the themes seen and the
limits that remain for carried toys, gifts and use by pets.

### South Seas ship waiting frames

`node --test tests/petz/native-south-seas-ship-wait.test.mjs` (4 tests; the last
needs `PETZ_GAME_DIR`) covers the ship's
[turn while it waits](../world/bugs/original/south-seas-ship-jumps-back-while-it-waits.md)
against the original's rule, update by update.

The room was recorded with a read-only observer around the ship's Host update (frame, state and
queue on every update of an unforced visit) while the page copied the ship's part of the shown canvas on every
animation frame; each distinct picture was then matched to the decoded film frame it holds (97% to 98% of that
frame's sampled pixels, at most 62% for any other). Headless Edge without GPU, so the software presenter only.

| Run | Frames while waiting, in order | Updates per frame | Play-outs (update of the visit) |
|---|---|---|---|
| Before, worker | `51..60` seven times, then 61 | 2 | 101, 121, ... 241 |
| Before, main | `51..60` three times, then 61 | 2 | 102, 122, 142, 162 |
| After, worker | `51..60`, then `59 58 57 56 55 56 57 58 59 60` 27 times, then 61 | 2 | 102, 122, ... 662 |
| After, main | `51..60`, then that turn six times, then 61 | 2 | 102, 122, ... 242 |

The canvas pictures gave the same orders (the main record from before the
change has no canvas pictures), every picture of one frame was the same
picture, and the ship's rectangle was its frame's own rectangle in all four
runs. `tests/petz/check_browser_south_seas_ship.py` passes on both runtimes with the change (a whole natural cycle
and the ship freed on leaving the room). Not covered: the GPU presenter, and the original game on screen.

## Rooms: the lure-mouse goal and the Flowers toy

What each Area module answers is in
[what every room answers](../world/rooms.md#what-every-room-answers).

- `tests/petz/test_native_area_slot_matrix.py` (5 tests, original bytes): the slots
  all sixteen Area modules inherit, the answers of +cc, +e4, +e8 and +f8, and
  the bodies of +f0 ([the world boundary](#rooms-the-world-boundary)).
- `tests/petz/native-area-slot-routing.test.mjs` (3 tests): Pet +934 reads the Lair
  list of every Area; the Mouse reads the Adoption Center's list and its
  +e4/+e8; a full-grown Flowers toy gets the indoors answer of the Family Room,
  a scene without its own +cc, the Nursery, the Adoption Center and the
  Editor's room.
- `tests/petz/native-cat-lure-mouse-original.test.mjs` (original resources, about 80
  seconds): a cat in the Back Yard is given the lureMouse goal with a Cheese
  placed by name. Pet +934 reads the room's two Lairs, draws once, finds both
  off the screen and answers false; the goal ends and the Cheese stays.
- `tests/petz/check_browser_cat_lures_mouse.py --runtime main|worker --out <new
  folder>`: a Calico cat is adopted, Cheat Options satisfies its needs and sets
  Intelligence to 100, and in the Kitchen and the Back Yard a Cheese comes out
  of the Case. The values the goal's filter tests are read and must pass. The
  Kitchen: Pet +934 is asked by itself until it draws a Lair in view (at most
  ten times) and puts the bait under one of the two. The check then gives the
  cat the goal (one goal token added to its goal manager; the goal did not
  start by itself in 2,350 updates of a first run) and must see its Plan 49
  running. The goal goes on to fetch the Cheese and bring it to the bait; the
  cat got that far in most runs (bait under a Lair, Plan 49 at phase 5) and
  not in one of 1,500 updates, so it is recorded and not required. The game
  runs 200 more updates; no mouse came out. Back Yard: the
  goal is given three times and ends each time with the bait unmoved. File >
  Exit ends with zero owners.
- `tests/petz/native-cat-lure-mouse-natural-original.test.mjs` (original resources,
  opt-in with `PETZ_NATURAL_LURE_MOUSE=1`): whether the goal starts by itself
  ([luring a mouse](../pets/lure-mouse.md)). The male cat of the test pets is the
  only pet in the Family Room, with its two Lairs and the start-up Mice at 1,024 x
  768. It is given Intelligence 100 (a trait base, as Cheat Options' Set trait
  writes it), Fullness and Energy 100 (Set need) and a Cheese on the floor, placed
  by name. Ordinary world updates run at 50 ms of platform time each, with the
  pointer on the floor moved 8 pixels every 600 updates through the application
  input step, so the cursor never idles the 1,200 updates after which event 49
  comes. When the cat has eaten the Cheese another one is put in its place, and
  the run counts them. Every goal search of the cat is read back from its request
  rows. The test asserts no native stop and no stack frame left by an update, that
  the cat stays in the room and eats fewer than 40 Cheeses, that the goal is chosen
  within the window, that no search but a context-2 one offered
  it and that one of the update that queued it did, and that the goal becomes the
  current goal with Plan 49. It then runs 600 more updates and reports, without
  asserting, the goal's phases and plans, whether the bait moved and the updates
  with a Mouse out. It also reports the number of searches in each context, the
  totals of the context-2 rows and the goals in them. `PETZ_NATURAL_LURE_MOUSE_UPDATES`
  (45,000) sets the window, `PETZ_NATURAL_LURE_MOUSE_STEP_MS` (50) the platform-time
  step and `PETZ_NATURAL_LURE_MOUSE_CURSOR_EVERY` (600, 0 for an idle pointer) the
  pointer. The window ends before Fullness, falling a point every 612 updates, reaches
  20. It passes: the fourth context-2 search chose the goal, which was queued and started at
  update 11,385 with Plan 49, after one Cheese and no stop
  ([the measured weights](../pets/lure-mouse.md#how-long-it-takes)).
- `tests/petz/check_browser_flowers_in_rooms.py --runtime main|worker --out <new
  folder>`: a Flowers toy from the Case is put down in the Kitchen and in the
  Back Yard and watched until it is full grown and its butterfly timer is drawn
  again. Kitchen: no butterfly, the game goes on. Back Yard: one butterfly is
  loaded. A room's own toy that lies over the Case is put aside first (in the
  Kitchen a first-fill bowl can lie on the Case's scroll bar). Without the Area answers, the Kitchen stops 490
  updates after the flower is put down and the Back Yard stops when the butterfly is loaded.

Both browser checks passed on both runtimes.

Not covered: a mouse coming out to the bait,
and the Nursery and the Adoption Center with a Flowers toy in a browser.

## Rooms: the world boundary

What the boundary is and who asks for it is in
[what every room answers](../world/rooms.md#what-every-room-answers).

- `tests/petz/test_native_area_slot_matrix.py` `test_world_boundary` (original
  bytes): +f0 of each of the sixteen Area modules is the exe's `4aeab0` or a
  body of the module's own at the documented address. Every body is run from
  its bytes for two client rectangles by a small interpreter for the
  instruction forms these bodies use; a call or jump through an import runs
  the exe's body, and each own body must call `4aeab0` exactly once. The
  rectangles the Node test expects are these results.
- `tests/petz/native-area-world-boundary.test.mjs` (5 tests): a room of each
  module's size on a runtime heap with the module's verified table, client
  rectangle (0, 0, 1024, 768). The Wild West answers (-400, -1200, 1424, 968)
  to the toy dispatcher, to the playpen clip (a 10 x 10 sprite put 5,000
  outside two opposite corners comes back to the edges), through its own
  virtual and from its body, and the body's frame is released. The body reads
  the client rectangle once and enters no guard hook. The other fifteen
  answer as they did: six (-200, -200, 1224, 968), nine
  (-200, -1200, 1224, 968). Every scene's own +f0 slot gives the room's
  answer, and the exe's Area and Crib keep the base rectangle at the clip.
  The scenes' own dispatcher, which nothing in the game asks for +f0, answers for every scene, Arabia included.
- `tests/petz/check_browser_wild_west_world_boundary.py --runtime main|worker --out
  <new folder>`: empty roster, Cheat Options unlocks the Tennis Ball. In the
  Wild West the tip about the Gopher is answered and the Case, which stands
  behind the water pump, is dragged aside by its handle. In the Wild West and
  in the Back Yard the check asks the room's +f0 as a toy's update does and
  compares it with the client rectangle (400, 1,200, 400 and 200 outside in
  the Wild West; 200, 1,200, 200 and 200 in the Back Yard). A Tennis Ball is
  thrown straight up with four cursor steps from near the floor to near the
  top of the window and followed every update: it must leave the window by
  the top, rise past 200 above it, stay inside the boundary and come back to
  rest. It is then thrown to the left and upward: it must leave the window by
  the left side, stay inside the boundary and come to rest. A throw whose
  release carries too little speed is repeated, six times at most. Last, the
  resting ball's own SetDrawPt is given a point 9,000 outside each edge in
  turn and the edge it is held at is read (the ball is then put back): the
  four edges must be the room's boundary. That last step places the ball; it
  is not input.

The browser check passed on both runtimes: in both rooms the ball rose to 738 to 741 above the
window, and the held edges were (-400, -1200, 1420, 918) in the Wild West and (-200, -1200, 1220, 918) in the Back
Yard. With the base rectangle as the Wild West's answer, as the port had it before, the ball thrown up was held at
200 above the window for 16 updates and the held edges were (-200, -200, 1220, 918).

Not covered: a toy or pet actually reaching the Wild West's wider sides in
play (a thrown ball turns 100 beyond the window; one throw in the Back Yard
reached its side boundary at 200); the Red Toy Car in the Wild West; a window
of another size in a browser.
