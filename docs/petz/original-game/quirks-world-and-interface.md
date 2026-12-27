# Petz 5 quirks: rooms, interface and mini-games

[Documentation](../../README.md) | [Original game](README.md)

This page continues [Petz 5 quirks and hidden interactions](quirks.md), covering rooms, scene travel, the garden,
General Options, Cleanup, the Help menu, the Salon and clothes closet, adopted files, photos, voice commands and
mini-games. Defects of the original game are listed in the
[index of original-game bugs](README.md#bugs-of-the-original-game).

Addresses refer to the original `Petz 5.exe` (SHA-256 `908052f1…72ab`) unless a module is named. Entries follow the
**Verified** and **Inferred** labels defined on [Petz 5 quirks and hidden interactions](quirks.md).

## Travelling between scenes

### Leaving the Adoption Center sends its waiting pets away

*Verified.* Going anywhere from the Adoption Center runs `KillPetz`
(`4de2b0`): each pet still waiting in one of the two slots, adopted or not,
is removed through its `+6c(1)`. A stray that walked in, or a breed chosen
with Pick A Pet but not adopted, is gone when you come back.

### Your pets stay home while you visit the Adoption Center

*Verified.* Leaving a scene runs `HidePetz` (Area `+80`, `4af5f0`), which lists
the scene's pets. The next scene's `MovePetz` (`+84`, `4af810`) brings them
along only if its `+40` answers true. The Adoption Center's answers false, so
the Family Room's pets stay in the Family Room, frozen, and carry on from the
same state when you return.

### The Go To menu looks for a "Trn" scene first

*Verified.* A scene row chosen from Go To (`409900`) appends `Trn` to the
row's text and travels to a scene of that name if one is loaded, otherwise to
the plain name. No installed Petz 5 scene ends in `Trn`, so the lookup always
falls back.

### Go To re-enables its separators

*Verified.* Before showing the menu, `409a20` disables the row whose text
matches the current scene and enables every other disabled row except the
empty "custom scenes" placeholder (`0x4e94`). Separators carry no text index,
so they are compared with row 0 ("Adoption Center"): outside the Adoption
Center they are enabled, inside it they are disabled. Windows draws a
separator the same either way.

### Go To lists the Fantasy Castle and the Haunted Mansion as home scenes

*Verified.* Their area files carry LoadInfo flags `0x1` without the travel
bit `0x40`, so `BuildGotoMenu` (`408db0`) puts them in the home group with
the Family Room, after the Adoption Center's separator, not with the other
mini-game scenes. The browser port shows
them in the travel group instead (a presentation-only port change; command
IDs and scene data are unchanged). See
[Scene travel (Go To)](../world/scene-travel.md#scene-travel-go-to-1).

### The world stops while a menu is open

*Verified.* Showing a menu sets Shell `+554` (`405b70`), which holds the world
update (`402f30`). The Go To rows are owner-drawn, so highlighting one keeps it
set (`406920`), and only the menu-closing `WM_MENUSELECT` clears it. Timer ticks
keep arriving, but pets, toys and weather do not move until the menu closes.

### Your pets follow you into the Kitchen

*Verified.* The Kitchen's Area table imports `4cfdb0` for `+40`, which answers
true, so going to the Kitchen runs `MovePetz` and the Family Room's pets come
along; going back brings them home the same way. Of the scenes built so far,
only the Adoption Center leaves them behind.

### The Kitchen hums at random

*Verified.* The refrigerator hum is decided only on every twentieth tick. While
it is off it starts with a 2-in-100 draw (25 in 100 when the refrigerator door
is open) once 3,600 ticks have passed since it last started (500 with the door
open). Once on it stays on while draws come in below 95, and for at
least 200 ticks. When the game starts and builds the Kitchen
(RealInitArea), a 5-in-100 draw decides whether it is already humming.

### Cabinet C is always empty

*Verified.* `Sprite_Cabn::RealFillOnce` (`4e0430`) picks a cabinet's first
toys through a jump table by cabinet index. The entry for index 2 (cabinet C)
fills nothing, so that cabinet starts empty while its neighbours get the Bone,
the treat boxes and the rest.

### The Kitchen windows never rustle

*Verified.* The Kitchen window class plays ambient window sounds only when its
`+3c62` flag is set. `InitTempAlpo` passes 0 for all four windows and handles,
so the Kitchen's windows stay silent and never draw for those sounds. Every
window or handle also loads both handle strips, and its destructor never frees
them.

### The Back Yard asks for the Fantasy Castle hosts

*Verified for the bytes; the on-screen outcome in the original is inferred.*
The Back Yard's `MakeHostCharacter` (`Back Yard.env` `10003970`) passes the
Fantasy Castle's arguments: the pig (`0x3fc`) with `pg-FantCasthost.lnz` and the
bunny (`0x3fd`) with `bn-FantCasthost.lnz`, the "FantasyCastle DogHostInfo
Key"/"CatHostInfo Key" data-file keys, but its own folder
`\Art\Sprites\Area\BackYard\`, where none of those files exist (the Back
Yard ships no LNZ at all; only `Fantasy Castle.env` carries them). It looks like
code copied from the castle. What follows:

- `Pig.dog` and `Bunny.cat` are installed with exactly those class ids, so a
  pig or bunny is made.
- Their `+464` calls `InitPetSprite` with their own `pg.lnz`/`bn.lnz` and never
  reads the LnZ argument, so the missing castle LnZ is never opened and the
  host is a plain pig or bunny.
- The scene's banner file is missing; the loader only logs that, so the arrival
  banner is one of the breed's own events.
- `CreateHostCharacter` skips `MoveAlpoToHere` for these ids, so the pig or
  bunny is never put in any scene. It stays invisible until the Back Yard's
  `KillHostCharacter` deletes it when you leave.

So Wilbur and Cotton never wander into the back yard where you could see them.
The Fantasy Castle itself never makes a host: its own `MakeHostCharacter`
(`100027e0`) and `KillHostCharacter` (`100028e0`) are referenced by nothing,
because its Area table ends at `+134`. In the port, with the switch of the animal picked (the pig or the bunny) on (the
default), the host is moved into the scene like every other host, so it can
be seen (see [Scene host characters](../world/hosts.md#scene-host-characters-1)).

### The AsianTemple never makes a host

*Verified.* The AsianTemple ships Arabia's two host LnZs, and its Area table
has a `MakeHostCharacter` slot, but that body (`AsianTemple.env` `10002a50`)
only stores a local and returns. The Beach, Haunted Mansion and Salon tables
end before the host slots, so they have no hosts either.

### The Fantasy Castle never shows its night backdrop

*Verified from the bytes; not observed in the original.* `Fantasy Castle.env`
carries a night picture (`FANTASYCASTLEN`, 2.4 MB), but the castle's
constructor (`100021a0`) clears the day/night flag `+694`, so DownloadArea
never looks for the night file and the castle looks the same at any hour. The
castle also has a `GetWorldBoundry` (`10002a40`, spelled that way) that nothing
calls; its table keeps the ordinary `Area::GetWorldBoundary`.

### The Fantasy Castle's toy depends on the game

*Verified from the bytes.* Each visit's themed toy depends on which game is
installed (Shell `+278`). Catz 5 always gets the Cat Night Light and Dogz 5
always gets the Unicorn. Petz 5 makes one random draw and gets the Unicorn on
odd draws, the Cat Night Light on even ones. The toy is removed when you leave,
unless a pet is holding it.

### The Cat Night Light never lights in the Fantasy Castle

*Verified from the bytes.* A night light switches on only while it sits in a
room's region 13, which in the Family Room and the Kitchen is the wall outlet.
The Fantasy Castle defines no region 13, so the castle's Cat Night Light stays
off there, and dropping it anywhere lets it fall like any other toy. It lights
only in a room with an outlet, for example after carrying it there in the Case.
Its sound list names five WAV files that the module does not carry.

### The Beach's wave takes toys

*Verified from the bytes.* When the Beach's wave reaches its crest it may
catch a toy lying in a band just below its edge (a light toy, adjective 8 at
most 50, that is not adjective 4 = 100) and pull it down. If the sinking
position passes the bottom of the screen while the wave still updates, the
toy is deleted; the partial-sinking case below can stop short of this test. With few toys on the beach
the same crest may instead wash a new toy up. It never washes up a Green
Shell, the one shell the scene can also place on entry.

### A Beach wave can stop sinking a toy before deletion

*Verified from original bytes and observed in the port; original-executable
gameplay has not been run for this case.* A captured toy does not necessarily
reach the deletion threshold before that wave's animation ends.

At prop completion, `Sprite_Prop::RunUpdate` calls virtual `+2e0`
(`4e9d60..4e9d6c`). The original Beach wave table `10006ee8` resolves that slot
to `4ea320`, which moves the wave to the Crib. The world scheduler
`4cdb19..4cdb2d` dispatches the current Area's three phases, so the parked wave
does not keep sinking its target in the Crib. On the next wave Start,
`Beach.env` `10001ae6..10001b12` unlinks and clears the carried reference
without deleting its target. The port follows these same paths. Original
instruction dumps, body hashes and the Reset-slot binding are retained in
`local/beach-wave-lifetime-source.json`.

A bounded worker observation with an actually picked and placed Green Shell
captures that exact actor at tick 936, on the second crest. Its last captured
update is tick 952: sinking top 707 is still above client bottom 718. At the
observer's final tick 3085, actor 133 is still live, registered, directly
Beach-owned and unheld; no target `+6c(1)` deletion call occurred. Later crests
no longer hold that actor.
The run used ordinary input and unforced wave/RNG updates. It proves capture
and partial sinking in this placement, not completed wash-away.

This source-backed result does not establish a port defect, a universal inability
to delete toys, or the same outcome for every toy/placement. Directly hosted
shells are already omitted from browser checkpoints by the original Beach exit
rule; their missing save row is not evidence of wave deletion. A fresh optional
shell after reload may also reuse the earlier numeric ID. See the
[bounded wave observation](../testing/rooms-beach-south-seas-and-arabia.md#beach-player-toy-wave-observation),
[Beach refresh checks](../testing/rooms-beach-south-seas-and-arabia.md#beach-temporary-owner-refresh) and
[room inventory](../world/room-contents.md) for the separate persistence and lifecycle
scope. No production behavior was changed for this observation.

### Leaving the Beach clears away its shells

*Verified from the bytes.* On leaving, the Beach deletes every sprite it holds
directly whose adjective 2 is 26: the four shells (and a Diamond someone left
there). A shell a pet is carrying is not the Beach's, so it stays.

### A saved Stick gets a fresh 3D orientation

*Verified from the original bytes and observed in the port.* A saved Stick can
keep its position and properties but return at a slightly different angle and
with different drawn width and height. Host `AlpoInfo` stores its rectangle and
37 properties, not its 3D pose. `Host::Load` first applies the saved rectangle
(`4c1799`), restores properties (`4c17ad`), then calls `InitToy` (`4c17c7`).
Stick's module initialization calls `Init3D` even when this is a restored toy.

`Init3D` (`4ec320`) obtains fresh rotations from `+330`, `+32c` and `+328`
(`494680` and Stick's `4a3d80`), then runs the frame update. `MoveFrameRect`
(`454b50`) derives right/bottom from the newly projected bounds. A passive
Back Yard browser trace sees the exact saved rectangle immediately before
`InitToy` and the recomputed rectangle immediately afterward, before ordinary
updates. The observed Stick keeps its saved left/top, ID and all 37 properties.
This is original initialization behavior, not evidence of a corrupt checkpoint.
The shared 3D initializer is source-mapped. A separate Adoption Center check now
observes the same restore sequence for Bone: its module calls Init3D before
testing the first/restored flag, chooses fresh `+330` rotation, and recomputes
right/bottom while preserving saved left/top and all descriptors. Both runtimes
pass the exact pre-initialization saved rectangle and post-initialization bounds
checks. This is not a round-trip claim for every 3D toy. See
[Back Yard inventory and refresh](../testing/rooms-back-yard-and-asian-temple.md#back-yard-inventory-and-refresh) and
[Adoption Center inventory and refresh](../testing/adoption-and-pet-files.md#adoption-center-inventory-and-refresh).

### Two of the boomerang's flying sounds never play

*Verified from the bytes.* The Red Boomerang's sound list has four flying
sounds (`boom_fly03` to `boom_fly06`), but its foley body draws only between
the first two (`8 + rand%2`), so `boom_fly05` and `boom_fly06` are never heard.
Its other twelve sounds are all reachable.

### A boomerang only flies when thrown from rest

*Verified from the bytes; not observed in the original.* Dropping the Red
Boomerang throws it only if its speed is at least the resting speed of 30,
which it gets on landing or on SetUsed. A boomerang caught in flight (speed 21
to 28) and let go is just dropped; whether a freshly loaded one starts below
the resting speed has not been checked.

### The South Seas asks for surf on every tick

*Verified from the bytes; the audible result is not observed.* RunUpdate
(`100018d0`) waits on a countdown at `+c88` that nothing ever sets, and the
draw behind it is `(rand>>2)%100 < 100`, which always passes. So on every tick
it asks the ship to start (which does nothing while the ship is in view) and
requests sound `0xf0` or `0xf1` through `PlaySoundIndexMaybe`. As soon as the
ship has sailed off into the Crib, the next tick brings it back.

### Half of the South Seas surf is silent

*Verified from the module's resources; observed in the port.* The surf that
RunUpdate requests on every tick is sound `0xf0` or `0xf1`, by an odd draw. In
`SOUNDS_AREA_SOUTHSEAS` these are `env_ocean01.wav` and `env_ocean08.wav`.
The module ships `ENV_OCEAN01` and `ENV_OCEAN02` but no `ENV_OCEAN08`, so half
of the requests find no sound. In 1,800 port updates, 908 requests asked for the
missing file. `ENV_OCEAN02` is named by no list. Not compared with the running
original.

### The Hermit Crab hides from the cursor

*Verified from the bytes; not observed in the original.* While it walks, the
Hermit Crab goes back into its shell whenever the cursor is over it (or a pet
touches it), and it cannot be picked up while walking (`+218(0)`). It becomes
grabbable again only after the HideA strip has played out, so the cursor that
made it hide is what keeps it out of reach for a moment.

### A landed boomerang can stop past the screen edge

*Observed in the port; the rule is from the bytes.* After its last crossing the
Red Boomerang lands and slides on at the resting speed in its last heading
until friction stops it. Alpo's off-screen recovery (`4ac387..4ac595`) brings a
toy back only when its rectangle lies wholly past a side or below the bottom.
In the observation the boomerang stopped with all but 8 pixels past the left
edge, and it stays there until a pet or the player moves it.

### Pets play with the Treasure Chest but never open it

*Observed in the port; the rule is from the bytes.* A cat chose to play with a
dropped Treasure Chest (goal 70) and swatted it across the sand: a toy this
heavy (adjective 8 = 100) gets no other play, and a swat that connects sends
it sliding at 50. The Chest's SetUsed (`+274`) only plays the generic toy use
while it is closed and does nothing while it is open. It opens and closes
only on a left click inside its latch (`10001790`), so only the player opens
it.

### The Beach's plane looks for shell names

*Verified from the bytes.* The plane takes its placement bounds from a two-name
table ("planeright", "planeleft") indexed by up to 3, so a leftward plane reads
the next table's "Green Shell" or "Purple Shell". The plane strip has no such
group and its first frame's bounds are used instead.

### The Haunted Mansion's hourly toy stays if moved

*Verified from the bytes; not observed in the original.* On the hour the
mansion puts a toy on the floor at (140, 550). A minute later it removes the
toy only if it is still exactly there; a toy a pet or the player has moved even
one pixel is forgotten instead and stays in the mansion for good, and the next
hour brings another. One name in the Dogz and Petz 5 lists, "Yellow Flying
Disc", names no file (the toy is `Yellow Flying Disk.toy`), so drawing it gives
no toy and the game draws again on the next tick of that minute.

### The Haunted Mansion's clock hands are left grabbable

*Verified from the bytes; the effect is inferred.* The mansion's pendulum,
drawer, painting eyes, bat and MrBonez clear the five behaviour bytes every
`AlpoSprite` starts with set (`+3665..+366a`), but the clock and its two hands
keep them. The hands therefore go through the sprite input and physics steps
like a toy; their updates put them back on the clock face every tick. The
minute hand's update places its rectangle 7 pixels right of where it draws
itself (822 against 815).

### The Paw Night Light never lights in the Haunted Mansion

*Verified from the bytes.* The mansion's first visit can bring the Paw Night
Light, but the mansion defines only region 4, not the outlet region 13 a night
light needs, so the light stays dark there, as the Cat Night Light does in the
Fantasy Castle.

### The Back Yard leaves animation helper is unused

*Verified.* `Back Yard.env` `10003510` (named RunLeaves in the class) plays the
leaf groups, but nothing references it; RunUpdate carries its own inline copies.

### Hosts need an almost empty room

*Verified.* `CreateHostCharacter` (`4b0e20`) refuses when General Options
"No Host Characters in Scene" is checked or when the scene already holds more
than two pets, and otherwise needs two draws of 85 or more out of 100 (a 2.25%
chance). The scenes call it every twentieth tick while they have no host, and
skip 80% of the calls once they have had one during the visit.

### Some hosts only walk through

*Verified.* A host that has just arrived may be given its room's walk-through
goal (goal 42 at priority 99, after its other goals are cleared): the Circus
gives it to 30 hosts in 100 (`Circus.env` `100040e1..100040eb`), the Snow
Scene to 40 (`Snow Scene.env` `10003e6c..10003e6f`), the South Seas and the
Wild West to 50 (`South Seas.env` `100022a6..100022a9`, `Wild West.env`
`10006308..1000630c`) and Arabia to 1 (5 in the port, see
[the Arabia gift fix](../world/bugs/original/arabia-host-almost-never-brings-a-gift.md));
the Back Yard never does. GoalHostPassThrough (`5407e0..5409dd`) walks the
host to the room's gift if it was given one, up to the cursor (Plan 53, at
most 398 updates) and then to a point past the screen's edge (`+984`, with
`+4b8a`), where PlanGoToSprite (`55bf63`) removes it as it removes any host
that leaves. Without a gift such a visit is over within about three seconds of
the host's entry: in the port a Circus cat host, a Circus dog host, a South
Seas dog host and a Wild West dog host each left 53 to 60 updates after
appearing at the left edge, all with goal 42 from their arrival (worker
runtime, 24 arrivals called through Cheat Options, one at a time, each watched
for 900 updates; `local/fixes-1114/host-probe-worker-1.json`). This is why some
hosts leave soon after arriving; the port keeps it. A walk-through can also
end before its last step (one in the Wild West ended in its first, and its
host stayed and investigated the room). Other hosts stay until the room is
left (see
[Scene host characters](../world/hosts.md#scene-host-characters-1)).

### Only the Flute makes the Snake Basket pop out

*Verified for the bytes; observed in an original dog session.* The Snake
Basket's update counts down `+3c6c` to show its "PopOut" animation and tell
every pet (event 9), but only while the countdown is not negative. The
constructor sets it to -1. The one body that sets it to 24–33 (`10001380`, slot
4 of the module-only `CSnakeBasket` interface) is unknown to the executable.
Flute.toy reaches it: while a held Flute overlaps the basket,
LookForNearbySnakeBasket (`10001570`) casts the basket to `CSnakeBasket` and
arms it (50% per call). Each tune over the basket can re-arm the countdown, so
a Flute held there long enough keeps resetting it. Without a Flute, the snake
stays hidden and the basket only rustles when used.

### The Cat Dancer's target wiggles only while its Pom-Pom is held

*Verified.* The wand advances its spring target's phase by comparing two reads
of the same draw point (`4993f8`). The comparison changes only while the player
holds the Pom-Pom itself. A restored Cat Dancer's Pom-Pom flies in from the
room's corner, because the wire position is not saved.

### The temple keeps a toy list it never uses

*Verified.* `AsianTemple.env` carries a table of five toy paths at `10007144`
(Snake Basket, DoubloonB, Blue Tasselled, Red Round Pillow and Ruby), but no
code references it: InitTempAlpo makes only the weather sprites, and the
temple has no themed toy. It also ships Arabia's two host LnZs while its
MakeHostCharacter (`10002a50`) is empty.

### The Sleeping Monkey has a second, unused Init

*Verified.* `Sprite_SleepingMonkey` has two initializers: `+2dc` (`10001270`),
which RealGoToArea calls with the Area library, and `+2e0` (`100013e0`), the
same body with a null library, which nothing in the module calls.

### The Genie Lamp throws itself

*Verified for the bytes.* Rubbing the Genie Lamp ends, one time in five, in
`MagicNearbyToyz` (`10001490`): every grabbable toy lying in the scene whose
centre is closer than 200 pixels is sent off at speed 5, away from the lamp.
The lamp is one of those toys (distance 0), and for it the direction is the
fixed 0.0 the code uses when the two centres coincide, so the lamp sends
itself off too. Where it goes was not observed.

### Clicking the Genie Lamp's handle picks it up

*Verified for the bytes.* A click on the lamp's handle (the strip's
"HandleLoc" frame) lets the click through, so the lamp is picked up as usual.
A click anywhere else on the lamp starts rubbing instead: the hand cursor
plays its rubbing animation, and 5 to 14 updates later one of five outcomes
follows: nothing (two in five), or a lamp sound followed by the magic toys,
the flying carpets, or every pet being told about the lamp (event 9).

### The lamp's flying carpets are never there

*Verified for the bytes.* One rub outcome (`10001360`) makes every flying
carpet in the scene float. Only the Blue Carpet and Green Carpet modules are
carpets; Arabia never brings one, so the outcome does nothing unless a carpet
is in the scene. The port does not build the carpets yet.

### Arabia's tasselled pillow keeps its banner in another pillow's folder

*Verified.* The Blue Tasselled Pillow loads its banner events from
`\Art\Sprites\Toyz\Pill_R2\BEvent_Pill_S1.txt`: the file name is its own
(S1), the folder is a red pillow's (R2).

### A host's data-file entry is a pointer

*Verified for the bytes.* `SetHostCharacterInfo` (Arabia `100020f0`) stores
the host pet's `+4b64` DWORD under "Arabia DogHostInfo Key" or "Arabia
CatHostInfo Key". That word is the address of the pet's PetzInfo, which means
nothing in a later session.

## The garden

### Dug holes are recreated when a room loads

*Verified from the original code and component tests.* The `Hole` branch of
`Host::Load` (`4c17eb..4c1866`) uses only the midpoint of its saved rectangle.
It calls the room's `MakeHoleHere` to construct a fresh Hole, choosing artwork
from the current ground surface and allocating a new unique ID. A fresh
runtime can reuse the same numeric ID.

The branch does not restore the saved depth, other adjectives, rectangle size
or nested contents. Hole initialization supplies its defaults, including depth
-1; actual digging changes that value. This is the original reconstruction
rule, not an exact replay of the saved Hole. The port preserves it.

`tests/petz/test_native_host_saved_objects.py` pins the complete original load body.
`tests/petz/native-host-object-saving.test.mjs` exercises real digging and Host
save/load with substituted artwork and geometry, including a depth-80 saved
Hole. A separate controlled WORKER browser check now confirms abrupt refresh
at the saved midpoint, original depth -1/frame-0 reconstruction and subsequent
native digging of the recreated Hole. The fixture explicitly creates/selects
the target after public Case/pet placement; it does not establish spontaneous
discovery, MAIN gameplay acceptance or persistence of buried toys. See the
[controlled acceptance](../testing/rooms-back-yard-and-asian-temple.md#controlled-hole-digging-refresh-and-dirt-reference-cleanup).

### The Back Yard's "flower" check brings butterflies

*Verified for the bytes.* Every 600 to 4,000 ticks the Back Yard makes a 5%
draw and, with fewer than two or three toys of adjective 2 = 3 in the scene,
loads `Flowers.toy` with selector 1 (`Back Yard.env` `100025d4`). Selector 1
is the butterfly (`Sprite_BFly_X1`), and adjective 2 = 3 is the butterfly's
own type. No flower ever arrives this way; the flower (`Sprite_Bowl_F1`,
selector 0) only comes from a Case row that already names it.

### No pet ever eats a plant

*Verified for the bytes.* A rooted seed has its own `Eat` (`4a2540`) and the
flower has its own eat offset (`Flowers.toy` `10002c70`), but no pet reaches
either. The only call to a sprite's `Eat` (`+254`) is State 37 (`4fe2aa`).
State 37 is entered only from Plan 24 (`5590ca`), and only GoalEat's Execute
picks Plan 24 (`53c866`). GoalEat takes food with adjective 12 above 50 when it
is handed a target (`53c1b7`), or of at least 50 when it searches
(`FindSomethingToEat` `4fef80`). The plush toys' eat goal uses
`FindAFoodProp`, which also wants adjective 12 of at least 50. The seed packs
set adjective 12 to 1 and the flower sets it to 0, and nothing raises it
later. So plants and flowers are never eaten. Evidence:
`tests/petz/test_native_garden_plant_eating.py` (no module calls `+254`, `+680` or
picks Plan 24 either).

### Seeds only take root in the Back Yard

*Verified for the bytes.* A seed lying loose in a scene roots only inside
the scene's region 2 (`Sprite_Seed::RunAlways` `4a1f90`, Area `+b0`). Only
the Back Yard (eight rectangles of lawn and flower bed) and the Playscene
Editor's tiles define that region. In the Family Room and every other scene
a dropped seed stays a seed forever.

### Watering a seed only hurries its rooting

*Verified for the bytes.* The Watering Can's `SetRush(3)` (`4a23f0`) works on
a seed before it roots too: it cuts the rooting timer to 320..399 ticks. But
rooting itself (`4a205f`) sets the rush count back to 0, so the plant has to
be watered again after it sprouts for its first three stages to grow quickly.

### Picking a flower kills it

*Verified for the bytes.* A plant can only be picked up at full bloom
(`SetGrabable(stage == 0)` every update). Picking it calls `SetDead`
(`4a22c0`): the flower becomes a cut flower that no longer grows, roots or
counts as rooted.

### A seed put in the Case comes back as a cut flower

*Verified for the bytes.* Taking a toy out of the Case casts it to
`Sprite_Seed` and, when that works, clears its "still a seed" byte
(`4e1a21`). A seed carried to the Case and remembered there therefore comes
out as a dead, flower-shaped plant, not a seed.

### Watering a dog only startles it

*Verified for the bytes.* `EventWateringCan` (`503b40`) treats a watered cat
like a sprayed one (goal 92). A dog gets the same only if its trait 3 is
below 50 and it passes a further draw; otherwise it is woken if asleep and
plays one of fifteen startled actions (goal 24), unless it is already busy.

## General Options

### The wallpaper chooser is hidden but still runs

*Verified.* Dialog 128 has a "Playpen Wallpaper" group with a scroll bar and a
name label. WM_INITDIALOG still builds the wallpaper list, then hides the
group, the scroll bar and the label (`40b66b..40b6a1`). Only the preview box
stays, and it always shows bitmap 244, the Petz logo. The list search pattern is
`\Resource\Wallpaper\logo.bmp` rather than `*.bmp`, so of the 61 shipped
wallpapers only Logo.bmp is listed, followed by the "Logo" string row.
It is Petz 4's chooser for the wallpaper of its Playpen, which the port shows
again with that room ([The Playpen](../world/playpen.md)).

### The hidden wallpaper scroll bar pages one row too far

*Verified.* The scroll helper `409fd0` falls through from the page cases into
the line cases, so page left/right move by the page size (4) plus one. The
scroll bar is hidden, so this is never seen.
Petz 4 shows the scroll bar, and its helper `40bea0`, called with the same page,
runs on in the same way, so Page Up and Page Down move five rows there. The
port's Playpen Wallpaper group keeps that step.

### The stored wallpaper would get ".bmp" twice

*Verified for the bytes.* OK copies the chosen row into Shell `+3f4` as the
search found it, "Autumn.bmp", while Area::LoadBackground (`4ae1b0`) adds
".bmp" to `+3f4` (`\Resource\Wallpaper\%s.bmp`, `6475f0`). A chosen file would
be looked for as "Autumn.bmp.bmp", and the catch would fall back to the Logo.
Petz 4's LoadBackground takes the name whole (`\Resource\Wallpaper\%s`,
`61a058`). Petz 5 reaches neither part: the chooser is hidden, and every Area
table of Petz 5.exe answers UsesBackground (`+fc`) false. The port stores the
name without its ending, so `4ae1b0` runs
unchanged ([The Playpen](../world/playpen.md#the-wallpaper)).

### Reset skips some warnings

*Verified.* "Reset and Turn All Warnings & Confirmations On" (`40bbb1`) sets the
screen saver showcase byte and DlgGlobals bytes `+166`, `+167` and
`+16b..+170`. The other saved warning flags (`+168..+16a`, `+171..+175`) are
left as they are.

### Startup in Desktop Mode applies to the next start

*Verified.* The check box only stores `+3f3`. The game reads it at startup,
which then goes to the Desktop (Fullscreen) scene instead of the room. Desktop
mode is not available in the browser port, so the port starts in the room; see
[Options: General Options](../interface/options-windows.md#options-general-options).

## Cleanup

### Cleanup puts toys away in four rounds

*Verified.* Options > Cleanup (`4e2f70`) does not put the room's toys away in
one sweep. It makes four passes. In each pass it only stores toys whose
cleanup order (`+3b98`, set through `+1c8`) equals the pass number (0 to 3).
A toy with any other order is never put away, although it can still be
deleted by the rules below. Every sprite starts at order 1 (`4a6700`). The
only code that changes it is the Case's `AddAlpoExtraCode` (`4e3f80`), which
sets order 0 on a sprite with order 1 that enters the Case.

### Cleanup also packs away the furniture

*Verified for the code; observed in the port.* The room's own caseable
furnishings keep the default order 1. In the Family Room these are the Cuckoo
Clock, the Yellow Picture Frame, the two pillows, the Blue Dog Brush and the
Wool Scratching Post. Pass 1 therefore puts them into the Case with the toys.
Each one gets a Case row and leaves the room. Only the scene's own sprites
stay behind.

### Type-16 toys are deleted four times over

*Verified.* In every pass, Cleanup also deletes each toy whose adjective 2 is
16. Because this check sits in the pass loop, it runs four times on the same
toys, and on toys that pass already stored. Deleting twice only sets the same
flag again.

### Toys that cannot be saved are thrown away

*Verified.* The menu calls Cleanup with its argument set (`404a3d`). After the
four passes, every toy that answers `+178` (byte `+366a`) false is deleted,
even if it was never meant to go back into the Case.

### Cleanup lets go of held and holding pets first

*Verified.* Before touching any toy, Cleanup resets (`+918`) every pet that
another sprite is holding or that has something in its mouth (`+330c`). The
toy it was carrying can then be put away.

### "Is this inside the Case?" can crash on an odd holder

*Verified from the bytes.* `GetIsInside` (`4a7bb0`) climbs the chain of
holders. If a holder is neither a scene nor a sprite, the dynamic cast
returns null and the code calls `+1bc` through that null pointer (`4a7c4a`).
The scenes in the game never set up such a holder.

## Help menu

### The credits end at the first missing round number

*Verified.* About (`40bf70`) lists strings from 1400 on. A missing string is
skipped, unless its id is a multiple of ten, which ends the list. Petz 5 has 143
rows; a gap in the credits that happened to fall on a round number would have
cut the list short.

### Ctrl+Shift shows the real build number

*Verified.* About normally shows "Version:  5.00.00", built from the fixed
value `0x5000000`. With Ctrl and Shift both held while it opens, it shows the
version text the game built at startup from its own version field (Shell
`+555`) instead.

### "Transition" replaces the last three letters, whatever they are

*Verified.* For a scene with LoadInfo flag `0x20`, About Area (`40c140`) cuts
`strlen("Trn")` characters off the scene name without checking that it ends in
"Trn", then appends " Transition". No shipped scene has the flag.

### About Area does not check the text it gets

*Verified.* The dialog shows its text buffer whatever the scene's About
function returned. The base Area function (`4aee40`) returns null and writes
nothing, so in Windows the dialog would show uninitialized stack bytes; no
scene the game ships uses it. `DownloadArea::LoadAreaAboutText` (`4b09b0`)
stops at the first string id it cannot load and leaves the text so far. An
About file with no lines would make it write two bytes before its buffer;
every shipped scene has at least one line.

### Help has nothing to do with F1

*Verified.* The game never handles F1 or `WM_HELP`, and its accelerator table
(125) has only Ctrl+letter shortcuts, none for Help. Only the Help menu and
the Help buttons of General Options, the Intro pages and the import
confirmation open the help. All three install types (dogs, cats, both) use
the same `\petz5.hlp`, although the code picks one of three strings for it.

### Startup Screens ends on How To Order

*Verified (observed in the port).* Help > Startup Screens walks the Intro
module's pages for both species: Welcome, the gift page, then How To Order.

## The Salon and the clothes closet

### Pets can only be dressed in the Salon

*Verified from the bytes.* The clothes closet (`Sprite_CClo`) is built only by
the Salon's RealInitArea (`10004580`); no other module imports its
constructor. A garment dropped on a pet is put on only when the current Area
is the Salon (`Clot::DropOnPet` `496960` compares `GetArea("Salon")`), and a
click on a pet takes clothing off only there (`4d2860`).

### The closet never runs out

*Verified from the bytes.* Taking a garment (`4e5bf0`) loads a new copy of the
row's module and leaves the row in the list, so the same garment can be taken
again and again. Putting one back (`4e6510`) just deletes it; the list of
returned IDs it keeps (`+3d18`) is never read.

### New garments appear in the middle of the closet

*Verified from the bytes.* `LoadClotData` (`4e6670`) lists the first half of
the garments it has seen before, then the ones it has not, then the rest. The
saved name list is compared case-sensitively and never pruned of removed
files.

### A worn garment is a copy; the garment you dropped is deleted

*Verified from the bytes.* When a garment dropped on a pet is put on
(`RunClicksDropped` `496ef0`), the pet's clothing gets a copy of the garment's
`ClothingInfo` (`Clothing::AddTo` `429330`) and the garment sprite deletes
itself (`+6c(1)`). Clicking the worn garment (`4d2860`) loads a new garment
from the module file named in the worn slot and puts that on the cursor.

### Dressing picks the nearest garment ball in 3D, with sticky exclusions

*Verified from the bytes.* `Clothing::PutOnNearestEmptySlot` (`42a1c0`) skips
any garment whose category the pet already wears. It also skips one when type
17 is involved (the garment is type 17, or the pet wears type 17) and either a
type 2 has been seen (worn, or earlier in the garment's own list) or a type-17
garment meets a worn type 5 or 6. The two "seen" flags for types 2 and 5/6 are
cleared once, before the loop, so a garment seen earlier in the list still
counts for the later ones. Among the rest it takes the garment whose first
ball is nearest the drop point by `XBallz::HitTestDistance` (`457fd0`), which
includes the ball's depth and rounds half up.

### Cleanup throws garments away before the closet sees them

*Verified from the bytes.* Options > Cleanup runs the Case's `CleanUpPlaypen`
(`4e2f70`) before `Sprite_CClo::NukeClot` (`4e6c20`). A garment is a toy
(`+20`) that is neither caseable (`+365d`) nor saveable (`+366a`, both cleared
by `496bb0`), so `CleanUpPlaypen`'s last pass marks it for deletion, and
`NukeClot`'s ClotMatch skips sprites marked for deletion. The garments vanish
either way; the closet's list of returned IDs (`+3d18`) is not touched.

### The host garments are held by a different point

*Verified from the bytes.* The Jones shirt and pants and the Sphinx pants
modules have their own `GetHoldMagic` (`100013d0`, 50,50); the other Flat
garments use `Sprite_Clot_Flat`'s (`496cc0`, 128,112).

### Only the Pink Bow rests tilted

*Verified from the bytes.* Of the bundle's five More modules, only the Pink
Bow overrides the ToySprite3D rotation getters: its `+31c` (`100013d0`)
answers 24 and its `+328` (`100013e0`) returns its `+31c`, so the bow starts
and rests rotated by 24, where the hats, beard and knife start at 0. The
survey of all 85 More modules in [toys](../world/toys.md#garments-clothing-modules)
names four more with their own resting rotation (Black Cap, Blue Baseball
Cap, White Fedora, Wedding Veil); those are not in the bundle.

### A breed's bow comes off as the closet's Pink Bow

*Verified from the bytes.* A Chinchilla Persian's bow comes from its breed
LnZ's `[Add Clothing]` row, which names `\Resource\Clothes\Pink Bow.clo`.
Clicking it off in the Salon (`42a80a`) copies that file name into the spec,
and the pet input phase loads the module as a new garment, the same one the
closet hands out; it can be thrown away on the shelves or put on any pet.

### The garment's dog and cat vectors

*Verified from the bytes.* Clot `+8` holds the species 2 ClothingInfos and
`+14` the species 1 ones (`InitClot` `4968d0`); `DropOnPet` (`496960`) picks
`+8` when the pet's LnZ species (`+4b64 +142c`) is 2. The `.clz` texts mark
species 2 as the dog and 1 as the cat.

### The Salon sets the shell flag every other scene clears

*Verified from the bytes.* Every scene's RunUpdate writes Shell `+1` before
the Area update. The other scenes clear it; the Salon (`10004e30`) sets it to
1.

### The shower answers a press anywhere in the corner

*Verified from the bytes; not observed.* The shower update (`100039e0`) turns
the water on or off for any press inside the fixed screen box
`[0,300)×[0,300)`, not only on the handle. Whether that box covers the handle
on screen has not been checked.

### The tub front moves the suitcase for whoever is last

*Verified from the bytes; not observed.* Every update the tub front
(`10002240`) walks every registered sprite and sets both its own layer and the
Case's from each one in turn: 150 and 250 when that sprite stands on the tub
ledge, otherwise 50 and 0 (10000 while the Case holds a sprite). Only the last
sprite in the list decides, and the Case's own layer is overwritten every
update while the Salon is shown.

### The Salon throws away a carried Sponge or Towel

*Verified from the bytes.* KillTempAlpo (`10004b70`) deletes the Sponge and the
Towel wherever they are, even in a pet's mouth or on the cursor, when the
player leaves the Salon.

### The Salon's weather is named after AsianTemple's

*Verified from the bytes.* The Salon's weather sprites initialize with the
LoadInfo name `ATWeather`, the AsianTemple's, copied with the class.

### A Clothes folder change writes through a missing closet

*Verified from the bytes; not observed.* When the `\Resource\Clothes` watcher
fires, `41c010` sets the closet's refresh byte (`g_CClo+3cc8`) without checking
that a closet exists. The Salon builds it at startup, so this only matters
without the Salon module.

## Adopted files and runaway pets

### Removing a file can cause the game to recreate it

*Verified from the original bytes and component tests.* The foreign Adopted
Petz rescan (`41c510..41d482`) enumerates files and reconciles identities but
has no loop that removes registered pets when their files are absent. If its
file-count comparison requests SaveAdoptedPets, the still-registered pet can
be written back. Deleting a `.pet` outside the running game therefore does not
reliably remove it from the live roster.

### Copying a save under a different name creates a separate identity

*Verified from the original bytes and an original-save integration test.*
The rescan treats a matching session WORD **or** GUID as an identity match.
When that file has a different name, it assigns a fresh GUID and session
identity before saving. The saved test male cat copied under another file name passes
this path, retaining genome, attitudes and relationships in the committed file.
See [rescan validation](../testing/adoption-and-pet-files.md#foreign-adopted-pet-rescan-and-file-moves).

### Runaway filename numbering begins at 2

*Verified from the original bytes and component tests.* `ThisPetIsStillHere`
(`415900`) first tries `RunAway Petz\Name.pet`. On an existing-file error it
probes `Name2.pet`, `Name3.pet` and later names. It removes the roster entry only
after the file move succeeds. Other filesystem errors leave the entry present
and show the original system-error message.

## Photos

### A deleted photo's number is used again

*Verified from the port's reading of the original bytes and a browser check (`tests/petz/check_browser_picture_gallery.py`).* Petz Photo's Save
(`417b30`) looks for a free name by opening `PetzPix\petz0.<format>`, then `petz1`, and so on, and takes the
first that does not open. It counts from 0 every time, so a photo file deleted from the folder gives its number
to the next photo of that format, even when higher numbers exist. In the port a photo deleted in
[File > Picture Gallery](../../interface/picture-gallery.md) leaves the folder, with the same result.

## Voice commands (Petz 4)

*Verified from the Petz 4 and Petz 5 bytes; pinned in `tests/petz/test_native_voice_evidence.py`.*

### Petz 5 ships the voice words but no voice code

Petz 5 keeps Petz 4's vocabulary (`VOICEREC_GLOBAL`, byte-identical, and
`VOICEREC_MILK_X1`) but has no voice code. Petz 5 also reuses event `0x34` for
something else, so the port never sends native voice events.

### Voice focus never expires

Its timestamp (`638a2c`) is written twice and never read. Only another name or
the pet's removal changes the focus.

### Some words are heard but do nothing

"mama", "dada" and "fetch" are recognized but have no reaction.

### A command right after a name is ignored

While the pet reacts to its name, `+139` is clear during `reactToSound`, so a
command said in the same breath is dropped. *Port:* a labelled extension
(`holdCommandsAfterName`) keeps it, held only by the named pet for up to 15
seconds while it cannot be interrupted.

### Pets outside hear nothing

One delivery gate (`+3e10`, Petz 5 `+3e0c`) requires the pet to be inside the
pet door.

## Mini-games

### Scarab Crunch vases 1 and 2 swap their pop groups

*Verified for the bytes and the art.* `vase1.spr` holds only
`scarabpop02anim` and `vase2.spr` only `scarabpop01anim`. The pop
(`589110`) compensates (vase 0 plays group 2, vase 1 group 1), but the
vase's Init (`588fa0`) pushes `scarabpop0<n+1>anim`, which vases 1 and 2 do
not have; nothing is seen because a vase is hidden until it pops.

### A visiting host ends Scarab Crunch

*Verified for the bytes.* The vase press needs exactly one pet in the Area,
and every turn after the first checks again (`592c60`): a host already there
blocks the start with the "too many pets" notice, and a second pet arriving
during play turns the round into a loss.

*Changed in the port:* the port starts the game with a host or a second pet in
the scene and plays on when one arrives; only an empty scene still loses
([several pets](../world/mini-games.md#mini-games-with-several-pets)).

### Periodic toy perception can interrupt scratching

The original social-awareness scan (`576cd0..57771f`) periodically reports
event 19 with a toy as target and the cursor as sender. That sender does not
mean the player moved the mouse. Sharpening's filter gives this event priority
25, but goal insertion (`51b81a..51b851`) removes an existing duplicate goal
ID/first-target before comparing priorities. It can therefore replace even an
active priority-100 sharpening goal. Event 20, from the five-update hover/scene-candidate scan, receives priority
75.

Both repaired Scratching Posts reproduce this interruption after entering the
original scratching animation in selected native tests. The source behavior
is preserved; animation execution does not establish terminal completion or
measured need changes. See [post checks](../testing/toy-families.md#scratching-post-selection-and-restoration).

### Mr Bonez lights his tiles by the wall clock

*Verified for the bytes.* Each colour stays lit until the local clock's second
(`GetLocalTime`) reaches the lighting second plus two (`58df00`), so a tile
shows for between one and two seconds whatever the game speed.

### Mr Bonez judges a round only at its end

*Verified for the bytes.* Entered colours are only compared once as many are
entered as were shown (`58e390`); a wrong first step is not noticed until the
round is complete.

### A wandering pet plays Mr Bonez's game

*Verified for the bytes and observed.* Entry reads wherever the one pet's
centre is on every update (`58e000`), whether it was carried there or walked;
a pet left on the floor can enter a colour by itself.

In the port, with several pets, any of them standing on a tile enters its
colour.

### A visiting pet ends Mr Bonez quietly

*Verified for the bytes.* While colours are entered, a second pet in the room
makes Mr Bonez fall asleep and the game end with no game counted (`58e000`);
while he shows the colours nothing is checked.

*Changed in the port:* a second pet changes nothing; only a room with no pet
still sends him to sleep with nothing counted
([several pets](../world/mini-games.md#mini-games-with-several-pets)).

### Mr Bonez's music note starts visible

*Verified for the bytes.* `Sprite_MusicNote` is made visible with index 6 and
no group pushed (`4e9250`, `4e93a0`); its draw (`4e95c0`) skips the draw point
for index 6 until the first note plays.

### A visiting pet makes Mr Knight win

*Verified for the bytes and in Node.* While the knight waits for a choice, a
room that no longer holds exactly one pet ends the game as the knight's win
(`58f310` goes to state 6) without the losing sound, and the first listed pet
is counted a game played. If the pet left, nothing is counted. Mr Bonez ends
quietly instead.

*Changed in the port:* another pet coming in changes nothing, and every pet in
the room is counted; only the room holding no pet still ends the game as the
knight's win with nothing counted
([several pets](../world/mini-games.md#mini-games-with-several-pets)).

### The obstacle course counts a game before it starts

*Verified for the bytes and in Node.* Games played rises when the game starts
(`590290`), before the monkey wakes, so quitting or losing still counts a game.
A win needs more than three passes, so all four obstacles; a finished button is
hidden while the selector shows (`5853e0`), so each obstacle can be passed only
once.

### Only one obstacle at a time

*Verified for the bytes.* A button press is ignored while an obstacle runs
(`590240`), so the only way out of an obstacle is to pass it, lose or quit.

### Any frame of a press in the selector corner quits

*Verified for the bytes.* Any frame with the button down in `[8,75)x[10,100)`
loses (`585650`). It does not test for a fresh press or visibility, so it
works even before the monkey is awake.

### Obstacle presses and the Pause Table go by the wall clock

*Verified for the bytes.* Until the first accepted press of the session
(`66b938`), a press waits for the local clock to move past the button's Init
second; after that, at most one press per local-clock second is taken. The
Pause Table counts at least 15 seconds in minutes and seconds only, so getting
off as the hour changes gives a negative time and does not pass; leaving early
only starts it again.

### Any hoop jump passes the hoop

*Verified for the bytes.* The hoop passes after any action `0x20e` followed by
any other action, through any hoop: the flag is global (`66b978`). The bridge
and slalom keep the first pet listed at their Init, and any other pet fails
them; a slalom outer gate marked together with an inner one clears every gate.

In the port, with several pets, any pet's hoop jump counts, and the bridge and
slalom pass for whichever pet finishes them; another pet no longer fails them.

### The jump obstacles have no button

*Verified for the bytes.* `Sprite_Jump` (three hurdles) and `Sprite_LongJump`
are made only for choices 4 and 5, which no selector button offers; the art
for `OC_Check_Button`, `OC_LongJump_Button` and `OC_TripleJump_Button` is never
used.

## Unused Skull and Coconut animation

The Petz 5 Pirate Skull Toy's `BALL_S3` artwork includes `RollA` (25 frames),
`RollB` (21) and `SpinA` (11), besides its grabbed, dropped and resting groups.
Coconut has the same pattern, with 21, 21 and 10 frames respectively.

In both Petz 4 and 5 the Skull constructs `Sprite_Shel` and inherits the
generic `ToySprite::RunUpdate`: Petz 5 `58bd00` calls the Alpo update and
`+1f8`; Petz 4 `4e63e0` calls its Alpo update and `+1fc`. These paths do not
select the rolling groups. Neither executable contains the names `RollA`,
`RollB` or `SpinA`; their occurrences in the inspected toy are artwork data.
Ordinary Ball update `492e80` instead selects `UsedA` through `UsedH`, which
the Skull lacks, so substituting that class would not activate its artwork
correctly. The intended speed, direction and transition rules for these
groups remain unknown.

The port intentionally activates the Skull's existing `RollA` and `RollB`
artwork while it moves loose in its room. The gate is the one
`Sprite_Ball::RunUpdate` (`492e80`) uses for its eight `Used` groups: no
holder (`+21c`), the room as host and speed above 0. Like the Ball it has no
floor test, so the Skull turns on the floor, on a support, in flight and on
the pseudo-depth hop of a throw up the floor (`+3c10` 0 to 3). An earlier
version of the port rolled only in states 1 and 2, so a throw with any upward
part did not turn. The Ball's four heading sectors pair into the two
directions the Skull has art for: `UsedC`..`UsedF` (heading within a quarter
turn of right) turn clockwise, `UsedA`, `UsedB`, `UsedG` and `UsedH`
anticlockwise; a heading of exactly -pi/2 stays clockwise so that a vertical
bounce does not alternate. The Ball's two speed classes (above 5 a group of
half the frames) are not reproduced.

`RollA` is one clockwise turn, but an uneven one. Measured in the artwork as
the direction from the blue eye to the teeth, relative to `RestingA`, its 25
frames stand at 77, 84, 109, 109, 131, 156, 182, 207, 234, 234, 259, 282,
(about 315), 346, (about 348), 350, 350, 356, 4, 13, 22, 33, 33, 42 and 52
degrees: frames 0 to 13 turn 270 degrees, frames 13 to 24 only 66, and the
wrap 25. `RollB` is the same pictures backwards without the four repeats
and the 131-degree frame, plus one frame at 60 degrees, so it begins with the 66 slow degrees (its
first ten frames). The Skull's friction (adjective 10 = 28..32, a factor of
0.68..0.72 per update) ends a floor slide in about 7 to 11 updates. An earlier
version of the port showed one authored frame per update, `RollA` to the
right and `RollB` to the left, restarting a group at frame 0 on a change of
direction: a first throw to the left, and a second throw to the right from
where the first stopped, spent the whole slide in the slow part and looked
unturned, and a change of direction jumped to another pose. Since then the
port shows eight sides instead: the `RollA` frames nearest each eighth of a
turn (17, 23, 1, 4, 6, 8, 10 and 12, at 356, 42, 84, 131, 182, 234, 259 and
about 315 degrees), one side per native update, forwards for a clockwise
heading and backwards for the other, continuing from the side shown (a
standing Skull counts as side 0). Either direction therefore shows every
side in eight updates, about one floor slide, and a change of direction
turns back through the same pictures. `RollB`'s extra frame and the other
`RollA` frames are not shown. The choice of eight sides and of one side per
update is the port's, made for a Skull
that turns through all its sides both ways on the floor; the original gives
no rate. A release
queues `DroppedA` and `RestingA` (`ToySprite::RunClicksDropped`, `4ebb50`):
two frames for a Ball, seven for the Skull, longer than the slide of a throw
under the Skull's friction. The Ball's `Reset(false)` above speed 3 (`5abc50`)
is therefore applied to the Skull without the Ball's `GetBounced` condition:
a loose Skull faster than 3 drops the pending strip and rolls at once, while
a put-down at 3 or less plays its drop strip and stands. A Skull that
stops keeps the side it stopped on and lies that way until something
moves it: a push either way turns on from that side, and the native grabbed,
dropped and scene-change
strips replace the pose as they do for any toy, so a Skull that is picked up
and put down stands again. This is a port animation policy, not recovered
original speed logic. Native physics and RNG are unchanged, and held and
scripted Skulls and a drop animation pending at speed 3 or less retain their
original paths. Frame
changes preserve the physical bottom-center because the rolling groups use
source origins about 30 pixels below the resting image; for the same reason a
pickup from a roll frame enters `GrabbedA` on the same centre instead of by
the native origin difference. Saved toy rows hold bounds and no animation
frame, so a Skull saved lying is restored standing on the same bottom-center
after a reload or a return to its room. `SpinA` and Coconut rolling remain
unused; no trigger is invented for `SpinA`.
