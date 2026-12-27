# Scene host characters

[Documentation](../../README.md) | [World](README.md)

The host character of each room: construction, gifts, the About Host dialog and the casts the original code makes on a host.

## About Host

**Help → About Host...** opens a classic information dialog for the current
room's assigned host animals. It lists their breeds and room roles. The entry
is available even when host visits are disabled, and the dialog explains that
setting. Opening it does not summon a visitor. Rooms without assigned hosts
omit the menu entry, including Fantasy Castle, Haunted Mansion and Asian Temple.

The Help menu entry is editable in `web/content/help-menu.json`, using
`"action": "about-host"` and command `61310`. Its label and position can be
changed alongside the other Help entries. `menu.help.about_host` and
`command.61310` support deployment hiding and disabling. Host descriptions and
room assignments are maintained in `web/petz/native-room-hosts.js`.

## Scene host characters

Ported with Arabia (`native-host-character.js`, `native-arabia-lifecycle.js`).
A host is an ordinary pet of a stock breed, built
with a scene's own LnZ (which names the host's clothes, so it arrives
dressed) and banner-event file. Hosts appear only in scenes whose Area table
has a `MakeHostCharacter` at `+138`; the Kitchen and Family Room have none.

**When.** The scene's RunUpdate calls `+138` on every twentieth Shell tick
(`+368 % 20 == 0`) once `+368 > 50`, while it holds no host (Back Yard `+cc4`,
Snow Scene, Arabia and South Seas `+c78`). `MakeHostCharacter` first skips 80% of the
time (`(rand>>2)%100 < 80`) if a host was already made during this visit
(Back Yard `+cc8`, Snow Scene `+c7c`, Arabia and South Seas `+c84`), then calls
`CreateHostCharacter` (`4b0e20`, `+134`).

**CreateHostCharacter.** It returns null at once when General Options "No
Host Characters in Scene" (Shell `+3f0`) is set. It counts the current
Area's pets (`41b990` on `66a820` with PetzMatch `5a76e0`) and returns null
when there are more than two. It then needs two CRT draws of
`(rand>>2)%100 >= 85`: a 2.25% chance per call, so roughly one host per 44
calls (about 880 Shell ticks) in a scene with at most two pets. The species
is the dog when Shell `+278 == 1` (Dogz), or when it is 2 and a third draw is
below 50; otherwise the cat. It copies the breed's LoadInfo (`4bb900`),
appends the LnZ name to the scene folder, takes a session id
(`GetNewSessionID(3000)`), loads the pet (`XDownload::DLLNew`, cast to
PetSprite), initializes it with the scene LnZ (`+464`), loads the banner
events into the pet (`+3650`) and picks one at random as the arrival banner,
clears `+3e0c`, `+32a0` and `+3e10`, sets `+3e14`, `+490f`, flag `0x200` in
`+39a8` and two Fudgers, moves it into the scene (`Oberon::MoveAlpoToHere`,
skipped for breed ids `0x3fc`/`0x3fd`), runs `+91c` and posts message
`0x85d` to the dialog window. The data-file key arguments are not read by
this body; `SetHostCharacterInfo` (`+f8`) writes the pet's `+4b64` DWORD
(the PetzInfo pointer itself) under the species' key with
`CDataFile::SetInstData`. The only caller found is `PlanGoToSprite`
(`55bf63`), when a host walks off screen; the port routes it to the scene.

Details the port follows: GetBreedClassLoadInfo (`4bb900`) takes the first
`s_DownloadedPetz` row whose class id (LoadInfo `+0`) matches; the loaded pet
gets trait 8 (age, `+9b0` vector `+160`) set to 100 before and after `+464`
(so its next biorhythm pass reloads the LnZ geometry through `+8f0`); `+464`
runs with the LnZ path, load flag 1 and the mix flag (0 for the dog, 1 for
the cat in Arabia); `+3e14` is set first, so the LnZ seed is `+3e10` (0)
rather than a breed record; the banner events load through the Area's
`+c18` BannerAble from the Area's library; GoalManager `+2c(0)` stops goal
processing until `+3d50 +20` is set again after `+91c`; the arrival banner
is one of the `+3654` loaded events (0x240 bytes) copied to `s_BEvent`
(`647d28`).

**After.** The scene keeps the host in an XTSmartPtr. Snow Scene then gives
it goal `0x2a` at priority 99 with a 40% chance; Back Yard clears its goals
with a 50% chance (`+3d50 +34`). South Seas sets `+c84` and, behind a 50%
draw, clears the host's goals and gives it goal `0x2a` the same way, a 10%
draw inside first loading a gift of seven (Ruby, Diamond, Emerald, Sapphire,
DoubloonA..C) for the host to hold (see [South Seas](beach-and-south-seas.md#south-seas)). Arabia sets `+c84` and then, behind one 1%
draw (5% in the port, and 100% for the second, which is still drawn: a host
that walks up always brings a gift; see
[bug fixes](bugs/original/arabia-host-almost-never-brings-a-gift.md)),
clears the host's goals (`+34(-1,0)`) and adds goal `0x2a` at priority
99 (GoalToken `51a460`, the gem or EmptySprite and the cursor); a second 1%
draw inside that first loads a gem toy (Ruby, Diamond, Emerald, Sapphire,
ScarabA or ScarabB, `(rand>>2)%6` unsigned) with `DLLNew(2, path, 0)`, runs
its `+2d8(1, 0)`, moves it into the scene, has the host hold it (`+394` with
the host's `+e8(3)` ball, 0, -1, 0, 1, 0) and calls the gem's `SetUsed(host)`;
the goal then targets the gem. The port forwards all seven pickup arguments
and leaves retirement of the two by-value goal references to their callee,
avoiding duplicate caller cleanup. Four canonical retained-row adapter paths
have separate component regressions. All six controlled first-host gifts
(Ruby, Diamond, Emerald, Sapphire, ScarabA and ScarabB) pass complete
retirement/drop and exact native saved-row restoration through
fresh HostLoad and zero-owner Close in MAIN and WORKER
([checks](../testing/rooms-beach-south-seas-and-arabia.md#arabia-host-gift-attachment-and-retained-references)).
A separate selected ScarabA WORKER check reaches Goal 42's Plan 22/action 78
and the completed State 25 event-3 offer, followed by public same-gift pickup
and release. MAIN instead takes the original 50% direct-departure choice;
no reroll was made. Natural frequency, other-gift delivery, MAIN delivery and
completed phase-3 departure remain unverified; the original Scarab reported
bug remains open. On exit,
`KillHostCharacter` (`+13c`) sends the
host away (`+3a0(5, 0x29a)`, then `+6c(1)`), clears the pointer and flag and
posts `0x85d` again.

| Scene | Dog: id, LnZ | Cat: id, LnZ |
| --- | --- | --- |
| Arabia | `0x3f5`, `mt-arabhost` (Jones shirt, pants, hat, knife) | `0x3ec`, `si-arabhost` (Sphinx pants, beard, hat) |
| Snow Scene | `0x3f9`, `sd-snowhost` | `0x3ef`, `rd-snowhost` |
| Circus | `0x3fa`, `dh-circhost` | `0x3f1`, `rb-circhost` |
| South Seas | `0x3f2`, `bd-southhost` (Admiral Hat and Shirt, Epaulets Left and Right) | `0x3ee`, `ta-southhost` (Pirate Hat and Shirt); both mix 0 |
| Fantasy Castle | `0x3fc` (Pig), `pg-FantCasthost` | `0x3fd` (Bunny), `bn-FantCasthost` |
| Back Yard | `0x3fc` (Pig), `pg-FantCasthost` in the Back Yard's folder | `0x3fd` (Bunny), `bn-FantCasthost` in the Back Yard's folder |

The Fantasy Castle row is what its `MakeHostCharacter` (`100027e0`) passes, but
that body and its `KillHostCharacter` (`100028e0`) are referenced by nothing:
the castle's root table ends at `+134` (its `+138` word is the next table's
locator). So the Fantasy Castle never makes a host. The Back Yard does, with the
castle's arguments (see [The Back Yard](back-yard-and-asian-temple.md#the-back-yard) and
[quirks](../original-game/quirks-world-and-interface.md#the-back-yard-asks-for-the-fantasy-castle-hosts)). The Beach,
Haunted Mansion and Salon tables also end at `+134`: no hosts there.

**The Back Yard's castle host.** `CreateHostCharacter` picks the Pig
(`0x3fc`, `Dogz/Pig.dog`) or the Bunny (`0x3fd`, `Catz/Bunny.cat`); both are
installed with those class ids. Their `+464` (Pig `10001110`, Bunny
`10001320`) calls `InitPetSprite` with their own `pg.lnz`/`bn.lnz`, so the
missing `\Art\Sprites\Area\BackYard\pg-FantCasthost.lnz` is never opened. The
scene's banner file is missing too, which only logs, so the arrival banner is
one of the breed's own events. `MoveAlpoToHere` is skipped because the
arguments are `0x3fc`/`0x3fd`, so the plain pig or bunny is never put in any
scene: it stays invisible in `+cc4` until `KillHostCharacter` deletes it on
exit.

The port's temporary safeguard that skipped this host is removed:
the pig's and bunny's own goals, plans and state are ported
([Adoptable pigs and bunnies](../pets/pigs-and-bunnies.md#adoptable-pigs-and-bunnies-port-addition-deliberate-deviation)).
The host is the pig or the bunny. While that animal's switch is off it is made and stays invisible, as
in the original. While it is on (the default), a port fix
moves it into the scene like every other host (`native-host-character.js`).
`tests/petz/check_browser_native_scene_travel.py --scene "Back Yard" --host`
requires a Pig or Bunny host in the scene's Area and its release on leaving,
and passes.

The Petz 4 Back Yard uses the same visitors, arrival timing and Back Yard setting in Hosts Options.

**The visiting pig's and bunny's looks (port addition).** The Back Yard's
pig or bunny gets its look the way a pig or bunny on offer in the Adoption
Center gets its own: `CreateHostCharacter` runs its `+464` inside the bunny
looks service's adoption scope, as the center's insertion (`4ddfe0`) runs
`+468` (`native-host-character.js`). Both start from a seed drawn in the same
place. A host's LnZ seed is `+3e10` (0), as a new pet's on offer is, so the
LnZ load draws the seed from the game's random stream (`47060a..470637`). For
a bunny the scope turns that seed into one of the center's looks
([Bunny coats](../pets/pigs-and-bunnies.md#bunny-coats-port-addition)): about
one bunny in two has one of thirteen colours, three of them the classic white,
albino and brown, and the others have one of the four patterns. None is pink.
Outside the scope a bunny keeps the drawn seed and is one of the four classic
looks (white, albino, brown or pink, about one in four each), never a coat.
The center has no look rule of its own for a pig: `PG.lnz`'s choices of
colour, size, tail and spots follow from the seed in both, so the scope
changes nothing for the visiting pig, which looks like the center's pigs.

The scope takes no value from the game's random stream: a bunny's look is
chosen from the drawn seed with a random generator of its own
(`nativeBunnyAdoptionChoice`). The draws on the game's stream are the same in
number and order inside the scope and outside it. The seed is drawn at the
same place, and the LnZ section loader (`433b80`) reseeds the stream from the
tick count when each load ends, so the scope changes only the look's own
choices, which the seed drives inside the load. The scope changes nothing else
about the visitor. It comes grown (age 100, as every host), and
its sex and personality come from the same start-up code as a new pet's in the
center (`InitNewPetSprite` `57e7d0` and the genome). It arrives and leaves like
every host, does not mate (GoalMate `543020` and PlanMate `55f9f0` refuse a
host). Call and Send Back in Hosts Options and the Hosts checkboxes in File Manager
treat it like any host. Only the Back Yard's pair (`0x3fc`/`0x3fd`)
enters the scope; every other room's host is made outside it. With the bunny's
switch off there is no looks service, and a visiting bunny is the original
white bunny. The
[component check](../testing/pigs-and-bunnies.md#the-back-yards-visiting-bunny)
covers the scope and the draws; a visiting bunny with a coat has not been seen
in the browser.

Wild West's `MakeHostCharacter` (`10006130`) passes the Chihuahua (`0x3f3`,
`ch-westhost.lnz`, mix 0) and the Alley Cat (`0x3f0`, `ac-westhost.lnz`, mix
1), with "West DogHostInfo Key"/"West CatHostInfo Key" and
`\Art\Sprites\Area\WildWest\`. AsianTemple's `+138` (`10002a50`) is an empty
body (it stores a local and returns), so the temple never makes a host even
though it ships Arabia's two LnZs. The breeds behind the other rows: Arabia
Mutt/Siamese, Snow Scene Sheepdog/Chinchilla Persian, Circus Dachshund/Russian
Blue, South Seas Bulldog/Tabby (class ids read from each breed's LoadInfo
resource 10/1003).

Test hook: `world.acceptNativeHostCharacterRolls = true` makes
`CreateHostCharacter` accept its two 85 draws (the draws are still made, so
the CRT sequence is unchanged). Only the scene travel check and the host cheat
check set it.
The garment files are named `<item> <Scene>Host.clo` (for example Admiral
Hat SouthHost, RingMaster Hat CircHost, Sombrero WestHost, Earmuffs
SnowHost), and each host LnZ names its own: the Mutt the Jones shirt, pants,
hat and knife; the Siamese the Sphinx pants, beard and hat; the Chinchilla
Persian a pink sweater, preppy socks, a hat and glasses; the Sheepdog a plaid
sweater, dark socks and earmuffs; the Dachshund a clown sweater, clown pants
and a Jughead hat; the Russian Blue the RingMaster sweater and hat; the Bulldog
the Admiral clothes; the Tabby the pirate shirt and hat; the Alley Cat a cowboy
vest and hat, the sheriff star and spurs; the Chihuahua a Mexican shirt,
sombrero and mustache.

**Names.** The game's own hints (`Petz 5.exe` string table) name the hosts:
125 "It's your new friend Pharoah!" and 126 "Jones is back from his desert
adventures!" (Arabia), 135 "Ringmaster Bailey gets the show on the road!"
(Circus), 148/149 "Play with Wilbur the Pig and Cotton the Bunny in the Fantasy
Castle!", 159 "Look! Mitzy has dropped by for a visit!" and 160 "Your
neighbour, Bear, has dropped by to play!" (among the Snow Scene hints), 165 "Peg
wants to search for Buried Treasure!" and 166 "The Admiral has come to visit the
South Sea Islands.", and 171 "Wyatt is the new Sherrif in town." and 172 "Pepe
just rode into town for a Sasperilla." (Wild West). Jones (the Mutt in the Jones
clothes), Pharoah (the Siamese: its arrival banner shows hint 125), Ringmaster
Bailey (the Russian Blue in the RingMaster clothes), The Admiral (the Bulldog,
whose LnZ is commented "South Seas Admiral Host"), Wilbur the Pig and Cotton the
Bunny are direct. Which of Mitzy and Bear is the Persian and which the Sheepdog,
that Peg is the pirate Tabby, Wyatt the sheriff Alley Cat and Pepe the
Chihuahua follow from the names and clothes, not from code. The Circus dog has
no name: hint 138 names "Misha the Jack Russell Terrier", but the host is a
Dachshund (class 1018; Jack Russell is 1025). Hosts Options shows these names
with the breed ("Pharoah (Siamese)", "Clown (Dachshund)"), keeping the game's
spelling of Pharoah.

**Leaving.** A host leaves in two ways. On the room's exit RealExitArea runs
`KillHostCharacter` (`+13c`): `+3a0(5, 0x29a)`, Pet `+6c(1)`, the link and visit
flag cleared, message `0x85d`. While the room is shown a host walks out: it is
given an off-edge point for its utility sprite (Pet `+984`, `5817b0`: left or
right on a 50% draw, twice the pet's `+3e04` past that edge, `+4aec +38`), its
goals are cleared (GoalManager `+34(-1, 0)`), it is detached (`+3a0(5, 0x29a)`),
`+4b8a` is set and it gets goal 34 at 99 toward the utility sprite with `+28` =
`+3e04`. EmotionFear (`535900`, `535a4b..535af6`) and GenerateNewGoal (`51f860`)
do exactly this when a host's neglect has reached its runaway limit (where any
other pet would run away with goal 25), StateDropped does it for a host dropped
by the Door (see above), and hostPassThrough (goal 42, `5407e0`) does the same
walk in its phase 3 with Plan 34 inside goal 42. Plan 34 (PlanGoToSprite `55bcc0`, at `55bf63`) removes a host
(`+930`) with `+4b8a` once its rectangle is wholly outside the view: the room's
`SetHostCharacterInfo` (`+f8`), Pet `+6c(1)` and message `0x85d`; its link then
empties when the host is destroyed and the room's next twentieth tick may make a
new one. The hostPassThrough filter always answers zero, so a host never chooses
goal 42 itself: only the rooms give it on arrival (Arabia 1%, the Snow Scene
40%, the Circus 30%, the South Seas and Wild West 50%; the Back Yard never;
Arabia's is 5% in the port, see the Arabia gift fix in
[bug fixes](bugs/original/arabia-host-almost-never-brings-a-gift.md)).
Without a gift such a host is gone about three seconds after it enters: this
is the host that leaves soon after arriving
([quirks](../original-game/quirks-world-and-interface.md#some-hosts-only-walk-through)). A host given no such goal
stays until the room is left or it is dropped by the Door (a host starts with
no neglect: its biorhythm 7 stayed 0 for 900 updates in every room, against a
runaway limit `+1c` of 30 to 68). A walk out can stop short: in the host
cheat check's runs a host walking right sometimes stopped with part of it on
screen, goal 34 ended and the pause goal (68 at 99) took over, so the host
stayed (see [testing](../testing/cheats.md#host-cheats-call-and-send-back)).

**One host at a time.** Each room keeps its host in one smart pointer (Back Yard
`+cb8`, the others `+c6c`) beside one visit flag, RunUpdate asks for a host only
while that pointer is empty, and `KillHostCharacter` and the Hosts Options
reconciliation each handle that one host. Photo dialog 135 lists the first host
only (a second would read an uninitialized slot, see above), the arrival banner
is the one global `s_BEvent`, `SetHostCharacterInfo` keeps one value per
species and room, and `CreateHostCharacter` counts a visiting host among the
pets (no host comes while more than two are in the room).

**Most hosts at once (port addition).** `world.nativeHostLimit` (1 or 2;
Options > Hosts Options, deployment default `PETZ_MAX_HOSTS`, published to the
world by `web/petz/browser-host-options.js`'s settings as they change;
`web/petz/native-room-host-list.js`) lets two hosts visit a room together. At 1 every
path is the original's: the six host rooms' RunUpdate test is still "the
pointer is empty" and `KillHostCharacter` and the reconciliation handle the one
host in it. Above 1:

- **The pointer.** A room keeps its newest host in its own pointer. When its
  twentieth-tick test finds fewer hosts here than the limit and the pointer
  full, the pointer lets its host go (the host stays in the scene) so that
  `MakeHostCharacter` can fill it again; every original body keeps working on
  one pointer. The room's hosts are then the live host characters (`+3e14`, not
  marked for deletion by `+6c`) of the pet roster (`66a85c`/`66a860`), where a
  host is listed like any pet. A room that let a host go keeps counting its
  hosts this way until it is left, also after the limit goes back to 1.
- **Two at most, one of each kind.** Every `MakeHostCharacter` passes one
  dog-slot and one cat-slot host and `SetHostCharacterInfo` keeps one value per
  kind, so a third host would be a second copy of a named one (and one more pet
  to update and draw). A second host is the other kind: the species draw is
  still made and gives way to the kind not here; none comes when that kind is
  here too or the game has no such animal (a Dogz or Catz game stays at one).
  `SetHostCharacterInfo` is unchanged: its data-file keys are written and never
  read (the Back Yard's pig and bunny both write the cat key).
- **Pets out.** The more-than-two-pets rule counts the player's pets only (at 1
  the room asks only while its pointer is empty, so the count holds no live
  host). `world.nativeHostsWithManyPets` (Hosts Options' Hosts visit even with
  many pets out, deployment default `PETZ_HOSTS_WITH_MANY_PETS`, off) drops the rule at any
  limit. Mini-games count the pets in the room as the original does, hosts
  included (Arabia and the Wild West send no host while theirs runs).
- **Leaving.** On the room's exit `KillHostCharacter` runs for every host: the
  room's own body for the host in its pointer, then the same body for each host
  it let go, put back in the pointer one at a time, so each leaves exactly as
  the original's one does and none follows the pets to the next room. The Hosts
  Options reconciliation removes every host the same way.
- **Arrival banner.** `s_BEvent` (`647d28`) is one mailbox: the Banner shows it
  once its current text has stood 28 updates, then marks it taken (`+208` =
  -1). A host arriving while the mailbox still holds a banner not yet shown
  would replace it; above 1 its banner waits in a queue instead and fills the
  mailbox when it is taken, or after 100 updates (a banner the Banner never
  takes then gives way as it would to any later writer). The reconciliation,
  which runs on every update, hands the queue on; leaving the room drops it.
- **Photo.** Take Other Petz Photo (`418900` type 1) orders the scene's pets by
  roster row, then the hosts; the original takes the first host and stops, so a
  second host would read the uninitialized slot. Every host follows here.

**Hosts Options (port addition).** **Call** brings a chosen host
through the room's own `MakeHostCharacter`. The visit flag clears first and returns
to its previous value if no host comes. `world.nativeHostCharacterCall` makes
`CreateHostCharacter` accept its two draws and make the called species.
**Send Back** sends a visiting host away with the leaving steps above
(see `web/petz/browser-cheat-hosts.js` and [Hosts Options](../interface/menus.md#native-page-menus-go-to-and-options)).
Above 1 Call is allowed while fewer hosts than the limit are here (the pointer
first lets its host go, as in RunUpdate) and Send back takes the host chosen.

[Scene > Room Items...](../interface/scene-menu.md#room-items) requests one of the current room's own toys
(`web/petz/browser-cheat-room-items.js`). Each room module offers its own steps for
one chosen toy: the South Seas' themed-toy steps (`makeThemedToy`), the Wild
West's and the Beach's entry branches (`makeToy`), the Snow Scene's Carrot
Seeds (`makeCarrotSeeds`) and the Back Yard's butterfly arrival
(`makeButterfly`, `butterflyCount`); Arabia's and the Fantasy Castle's
InitTempAlpo is the themed toy alone and runs with their selection hook. The
Haunted Mansion's module offers nothing: its hourly toys are no room items.
Bring replaces, by the rooms' leaving steps run for one toy before the entry
step: KillTempAlpo's themed-toy step of the South Seas and the Beach
(`killThemedToy`, which their `killTemp` also calls), Arabia's and the Fantasy
Castle's whole KillTempAlpo (slot `+90`, the themed toy alone), and KillTemp's
found-toy step of the Wild West (`killFound`). Each deletes its toy (`+6c`)
only while the Area itself hosts it. For the toys no leaving step covers, the
cheat asks `+6c` itself under the same condition: the Tumbleweedz in `+c9c`,
and the Beach shell or Carrot its own last Bring made. A
host's gift (Arabia, South Seas, Circus) comes with a called host: once its
host is in, MakeHostCharacter calls `world.nativeHostGiftCall` (set around that
one call) with its gift table, and the next three CRT draws, each still made,
read as both chances accepted and the asked gift's index; the draw function is
the game's own again after the third. Without the cheat every room runs the
statements it ran before, in the same order, with the same draws.

Entering a host scene also spawns themed toys (see [Arabia](arabia.md#arabia-1)), so
each travel scene needs those toy modules too.

On the production page (Arabia, the saved test male cat along, the hook set)
a host arrived at the first eligible tick in both runtimes: the Mutt host
Jones, drawn in the scene, with his shirt and pants as flat rows bound to his
Ballz (every part ball masked and textured from the garment) and his hat and
knife as added rows. Another run drew the Siamese host in the Sphinx clothes.
After returning to the Family Room the host had been freed.
In the South Seas the Tabby host arrived in the worker runtime
without the cat, with the Pirate Shirt as a flat row and the Pirate Hat as an
added row, and the Bulldog host arrived in both runtimes with the cat along,
in the Admiral Shirt with the Admiral Hat and both epaulets as added rows; each
was freed after returning.

Evidence: `tests/petz/test_native_scene_hosts.py` pins the export, the Shell
`+3f0` gate, the pet count, the two 85 draws, the species rule, the host setup
stores, the ported details above and the Arabia, Back Yard and Snow Scene
`+138` arguments and RunUpdate gates.

## Host to Area casts

The original casts a sprite's Host to an Area with `__RTDynamicCast(Host
63bf30 → Area 643c98)` (for example in Clip `4a83a0`, when a toy's draw
rectangle is refreshed). The original's RTTI (Petz 5.exe and every Resource
module) has three Host shapes: 23 Area classes with the Host at +0, the bare
Host `5b6930`, and 612 AlpoSprite classes, none of them an Area, with the Host
at +3430 (+3450 for garment classes). `castNativeStartupArea`
(`native-pet-startup-world-references.js`) follows that rule: known Area
tables (including the ScreenSaver, Transitory and Fullscreen Areas) return the
Area; a Host at an AlpoSprite displacement and the bare Host return null; only
an unknown table at +0 still fails. It used to answer from a fixed list of
sprite Host tables, and 108 of the 156 toys had unlisted Hosts. In ordinary
play a Confetti Ball from the Circus Wagon put into the Circus Cannon stopped
the game, also while restoring a saved Circus.
Tests: `tests/petz/native-startup-area-host-rtti.test.mjs`,
`tests/petz/test_native_startup_area_host_rtti.py`,
`tests/petz/check_browser_native_cannon_confetti_host.py`.

## Host to AlpoSprite casts

A sprite's parent is cast with `__RTDynamicCast(Host 63bf30 → AlpoSprite
63bfb0)` (AlpoSprite::Dirty `4207b0`/`420840`, the Host +28/+2c child
notifications, and many pet and toy bodies). In all 612 AlpoSprite classes the
AlpoSprite is exactly 0x3430 before its Host (+0/+3430, or +20/+3450 behind a
garment's Clot), so the cast returns the sprite that owns a Host at +3430 or
+3450 of its allocation, in every table state up to and including
`~AlpoSprite`'s own tables; an Area Host and the bare Host `5b6930` give null.
`castNativeStartupAlpoSprite` (`native-pet-startup-world-references.js`)
follows that rule, and AlpoSprite `castParent` and the shared routing
`castNativeHost` use it. In an earlier port `castParent` failed for a garment
parent and for the screen-saver and full-screen Areas, and `castNativeHost`
failed for those Areas and for a dying toy, for example while a container with
toys inside was deleted with pets present. Tests:
`tests/petz/native-host-alpo-sprite-rtti.test.mjs` (a toy inside the Circus Cannon,
a basket, the Surprise present, the Treasure Chest, the Circus Wagon shelves
and a Kitchen cabinet), `tests/petz/test_native_startup_area_host_rtti.py`.

## Bugs

- [Arabia's host almost never brings a gem or a Scarab](bugs/original/arabia-host-almost-never-brings-a-gift.md) (original game): Two 1-in-100 gates make the Arabia host's gem or Scarab practically never seen.
