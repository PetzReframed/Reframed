# Petz 5 quirks and hidden interactions

[Documentation](../../README.md) | [Original game](README.md)

This page collects surprising behaviours of the original Petz 5 that you would
only find by reading its code. Most of them are faithful game rules, odd
dead ends or leftovers from earlier Petz versions, not defects. Defects of
the original, corrected or kept, have pages of their own, listed in the
[index of original-game bugs](README.md#bugs-of-the-original-game).

Addresses refer to the original `Petz 5.exe` (SHA-256 `908052f1…72ab`) unless a
module is named. Each entry is marked:

- **Verified:** read from the original bytes and covered by a port test or
  evidence check.
- **Inferred:** follows from the code or from game text, but has not been
  confirmed by observing the original game.

## Hidden breeds

### Pigs and bunnies are in Petz 5, just hidden

*Verified.* Petz 5 ships `Resource\Dogz\Pig.dog` and `Resource\Catz\Bunny.cat`,
and both construct like any other breed. The Adoption Center hides them:

- Breed sorting (`4bbdc0`, called through `qsort` at `4bbe71`) puts every breed
  whose load-info flags include `0x8` at the end of the list.
- Pig and Bunny both carry flags `0x19` (RCDATA 1003, offset `0x48`).
- Pick-a-Pet (`4dde41..4dde5a`) then shows only
  `count − (mode == both species ? 2 : 1)` rows, which drops exactly those
  last entries.
- Strays (`4f2ade`) use `count − 2` the same way.

Petz 4 lists every sorted breed, so its pig and bunny are adoptable with no
date or unlock gate. Reframed's pigs and bunnies setting enables their adoption
by default; disabling it restores the Petz 5 exclusion. The deployment default
is controlled by `PETZ_PIGS_BUNNIES`, with a per-browser choice in File > Local
Files (Breeds: Pigz and Bunnyz) that takes effect on reload; see [deployment settings](../../setup/deployment-settings.md).

### Wilbur and Cotton

*Verified from the original room dispatch.* An in-game hint mentions Wilbur
the Pig and Cotton the Bunny in the Fantasy Castle, and its resources include
`pg-FantCasthost.lnz` and `bn-FantCasthost.lnz`. However, the Castle's
`MakeHostCharacter` (`100027e0`) and `KillHostCharacter` (`100028e0`) are not
connected to its dispatch table, so those resources do not produce Castle
visitors. The Back Yard uses the Pig and Bunny definitions; Reframed's pigs
and bunnies setting makes those visitors visible. Fantasy Castle retains host
support without assigned visitors. See [room contents](../world/room-contents.md).

### Pigs and bunnies can never breed

*Verified.* The Bunny and Pig breed modules answer false to both IsCat and IsDog
(Pet `+14`/`+18`). The Mate candidate check (`543020`) requires one of them to be
true, and so do Plan 52 and the pregnancy coordinator (`57f1b0`). The Petz 4 help
says the same thing in player terms: pigs and bunnies arrive already neutered.

The port's pig and bunny switches (both on by default) deliberately change this: a
pig may breed with a pig while pigs are on, and a bunny with a bunny while bunnies are on
([deviation](../pets/pigs-and-bunnies.md#adoptable-pigs-and-bunnies-port-addition-deliberate-deviation)).
Adopt Now (`4de7a0`, Petz 4 `4d9680`) is also where they "arrive already
neutered": it sets `+5bbb1` for load-info flag `0x8` breeds. With the switch
off both stay as described.

### A texture that went missing

*Verified for Petz 5; the Petz 4 comparison is a resource-level reading.* Bunny
declares a texture named `COTTONGREY` that Petz 5's `Bunny.cat` does not contain.
Petz 4's `Bunny.cat` still has `COTTONGREY` and `COTTONWHITE`. The texture was
dropped between versions while its declaration stayed. See
[rendering](../engine/rendering.md).

The port restores Petz 4's COTTONGREY beside the unchanged module, together
with the life-stage names and icon Petz 5 also dropped (deviation, always on).

### Baby pigs and bunnies would be puppies and kittens

*Verified from the code and resources.* Petz 5 removed Pig's and Bunny's string
1100 ("Newborn Infant Piglet Adult", "Newborn Infant Baby-Bunny Adult") and
bitmap 1050 that Petz 4 shipped, so its special-breed cache falls back to the
species defaults: a young pig is a "Puppy", a young bunny a "Kitten". The
conception banner (`529c90`) would say "kitten" for both, since neither is a
dog. Their sound lists give baby bunnies kitten mews and piglets puppy cries.
Twenty-two Pig sound rows were never shipped in either game (ids 100–105
`aphrodisiac01-06` and 182–197 `coo01-16` are bare names; `pgfleei1-3`,
`pgyelps1-2`, `pg_barkfun01-02`, `pg_breed12`, `bd_curious03`,
`pg_moan01-03`, `pg_surprised01-02` are missing files), and Bunny's two
`bw_grunts` rows name another breed's sounds: the original plays nothing
there, and so does the port.

*In the port* (with that animal's switch on), young pigs play Pig recordings
pitched up. Bunnies use 25 added CC0 rabbit clips for selected voice and eating
rows, with young sounds pitched up; burps, hiccups and unchanged body sounds
retain cat recordings. Bunny.cat itself has no WAV recordings. Both breeds
have port-drawn icons in the cat and dog style (deliberate deviations; see
[Adoptable pigs and bunnies](../pets/pigs-and-bunnies.md#adoptable-pigs-and-bunnies-port-addition-deliberate-deviation)).

### Bunnies are always white

*Verified from the original resources.* Bunny.cat
has no LnZ variation sections, and only one adult LnZ is in use, so there is
no colour-variation data. `BN.lnz` draws a white texture that ignores ball
colours: its fur textures are flagged multi-colour, so ball colours and colour
genes never show. The colours underneath are Persian leftovers: head 25, a
dark grey, and ears 33, near-black.

Petz 5's own COTTONWHITE uses a foreign colour table: 217 of its 255 entries
differ from the game palette. Its raw speck index 64 is not the final game
colour. The original bitmap decode (`4376e0`) maps it through its own colour
table to palette index 11, pale grey; the background becomes index 245.
`tests/petz/native-bunny-cottonwhite-original.test.mjs` verifies all 80 speck pixels
and 944 background pixels through the existing port codec. No separate texture
recolouring is needed.

Bunny.cat also holds three LnZ profiles that nothing references: BUNNYALBINO,
BUNNYBROWN and BUNNYPINK. Their textures are in `Petz 5 Rez.dll`. They are
old profiles, with no sound list and no baby LnZ. COTTONGREY and COTTONWHITE,
by contrast, are both used by `BN.lnz`.

The port retains those three profiles alongside BN for saved-pet compatibility
with pigs and bunnies enabled, but new adoption excludes pink. A coordinated
stored-seed choice selects each complete look; BN supplies the sounds and
juvenile structure. Saved LnZ text keeps precedence, with a narrow tail-texture
repair for recognized ordinary brown/pink materialized profiles; customized
appearance rows remain untouched.

The port also gives new bunnies coats of its own: ten more
colours and four patterns (Dutch, Himalayan, Broken, Harlequin) on a fur that
takes a colour, and litters that mix their parents' coats by body area
([Bunny coats](../pets/pigs-and-bunnies.md#bunny-coats-port-addition)). This is
a port addition, not a correction: the original bunny stays one of the
choices, and with the bunny's switch off nothing of it exists.
See the [appearance inventory](../pets/pigs-and-bunnies.md#pig-and-bunny-appearance-variants)
for textures and supported combinations.

### The pig's eyes are small and grey, and its spots are random

*Verified from the resources and from pictures the original engine saved.* `PG.lnz`
draws the iris (balls 14 and 38) as colour 244, black, with a thick outline of
colour 115, a slate grey, on a white eye (colour 245), under a heavy eyelid
(`[Head Shot]` eyelid height 46, colour 79). There is no eye colour as cats and dogs
have. The dark marks are `[Paint Ballz]` spots (colour 35) under `#3` variations, so
each pig gets its own, and the hooves are colour 25. A pig saved by Petz 4 carries a
picture with the same eyes, spots and hooves. One in ten pigs is white: `#10.B` to
`#1.A` in `PG.lnz` turns the body balls to colour 15.

A pig's Case row can look worse than that. A pet that is out has a disabled row, and
`WinMenu::DoWMDrawItem` `406db0` ANDs the whole selected disabled row, picture
included, with the checker mask of `407b80`, so every other pixel is black. This
applies to every breed.

With the pigs and bunnies switch on, a piglet takes its coat, size, tail and
spots from its parents
([Adoptable pigs and bunnies](../pets/pigs-and-bunnies.md#adoptable-pigs-and-bunnies-port-addition-deliberate-deviation)).

## Adoption

### Every adopted pet starts at age 12

*Verified.* Adopt Now (`4de7a0`) sets the Age trait to the value returned by
`4db210`, which is the constant 12, whatever the breed.

### Declining a second pet sends it away

*Verified.* Adopt Now offers the naming dialog for each pet in the two slots. If
at least one is adopted, every slot pet that was declined is told to leave
(Pet `+6c(1)`) and the game goes straight to the Family Room.

### A failed save does not stop the adoption

*Verified.* Adopt Now ignores the result of the save (`4d9d20`). The pet is
adopted and leaves for the Family Room even if its file could not be written.

### Names are compared without case

*Verified.* `40e940` rejects a new name that matches any adopted pet's name
ignoring case, with message `0x1d`; an empty name gets message `0x1c`.

### The pledge is centred with spaces

*Verified.* The pledge dialog measures its five lines, then prefixes each with
the number of spaces that fits half the spare width, measured as the width of
`"   M"` minus `"  M"`. The lines are left-aligned text with a space margin.

### The fanfare plays once

*Verified.* The adoption sound (cursor event 16) plays only for the first pet
named during one Adopt Now, even when both slot pets are adopted.

### Only some pets of the dressed breeds wear clothes

*Verified for the code.* Bulldog, Chihuahua, Poodle and Scottie have a
`[Flat Clothing]` sweater row and Chinchilla Persian an `[Add Clothing]` pink
bow, but each row sits under a variation directive that the LnZ parser
(`433450`) resolves per pet: `#N.L` takes the pet's value for letter L, `#N.d`
the pet's d-th section random, and the row applies only in its branch. Only one
Chihuahua branch in seven has the sweater, one Poodle branch in twelve, one
Scottie branch in five (its sweater line belongs to the last branch). Two of the
three Chinchilla Persian branches have the bow; the breed file's comment says
"pink bow <=> female". Every Bulldog branch of `#8.0` has a sweater, but a later
`#12.A` block can add a `Shirt "none"` row, and the port has adopted an
undressed Bulldog. So the same breed can come out of the Adoption Center dressed
or not.

These are not the scene hosts' outfits. The garments tagged `SouthHost`,
`SnowHost`, `CircHost`, `WestHost` and `ArabHost` are named only by the Area
files (`South Seas.env`, `Snow Scene.env`, `Circus.env`, `Wild West.env`,
`Arabia.env`, `AsianTemple.env`), whose host LnZs (for example
`sd-snowhost.lnz`) dress the hosts. The plain sweaters and the bow are in the
breeds' own LnZ resources (`BD`, `CH`, `PD`, `SC`, `RD`), which every pet of the
breed loads. `Linez::ReallyLoadLinezFile` (`470570`) builds a `Clothing` from
every loaded LnZ (`4720e2..472110`, skipped only when the allocation fails),
and `PetSprite::LoadLinezFileStuff` (`57d920`) replaces those rows with the
saved ones only for an adopted pet whose save version is above `0x4d3`
(`57d993..57d9c2`). Evidence: `tests/petz/test_native_breed_clothing_scope.py`.

### A saved pet's clothes are not in its LnZ text

*Verified.* `Linez::StreamOut` (`46f580`) writes `[Flat Clothing]` and
`[Add Clothing]` only when `TakeOffAll` (`428e40`) on that LnZ's own clothing
returns a bound Ballz. The adult and juvenile LnZ copies stored in a `.pet` are
never bound, so their texts have no clothing sections even for a dressed pet.
The garments are saved instead as category and file name in the seventeen
descriptor slots after the juvenile LnZ (captured by `4577a0`, rebuilt by
`4c7870` on load).

### The Petz Care Alert starts with the fourth pet

*Verified.* The naming coordinator (`40fef0`) shows the alert when more than two
pets are already adopted (`cmp [66aa04],2; jle`), so the first three adoptions
never see it. It appears before each slot pet's naming dialog, so a single
Adopt Now with two strays can show it twice.

### The Care Alert closes only whole empty rows

*Verified.* `40f060` removes `(9 − shown) / 3` rows with integer division. With
seven or eight portraits nothing moves and the empty cells keep their (blank)
name labels; with one to six the dialog loses one or two whole rows.

### Slot messages wait for the next command pass

*Verified.* The "Name Tag In Use" message for an occupied Adoption slot
(`401b40`) and the empty-slot message on Adopt Now (`401220`) are raised during
a game tick. While `DoWM_TIMER` runs (`6587d0`), both only store their text and
queue a shell request (7 or 6), and the dialog opens on the command pass that
follows. Ticking "Don't Show this Message Again" clears a byte in the dialog
globals (`+0x167`), after which the name-tag message returns at once.

## Love and family

### Too young to have kittens

*Verified.* Conception requires both parents to be mature, which Pet `+48c`
(`4cfe40` → `4db340`) defines as age trait row 8 being at least 30. The bundled
saved test male cat is age 27. In a natural run, he and the test female cat select Mate and reach
the mating state, but the pregnancy coordinator refuses every time.

### Coming back tomorrow helps

*Verified.* In practice, age advances through launch-day aging (see
[Kittens grow up one launch at a time](#kittens-grow-up-one-launch-at-a-time)). Starting the game on a
later day than the last session raised the male cat from 27 to 33 in one step. So a
player who returns the next day can see a pair become able to breed. The natural
mating observation launches one day later for exactly this reason. The cats
conceived at update 10,699 before a later fidelity correction changed their
trajectory. On the corrected trajectory they have not yet conceived within
30,000 updates (see testing).

### Kittens grow up one launch at a time

*Verified.*
Each launch on a new calendar day ages every registered pet, including
newborns carried in their mother's file (`4d982f..4d9ae2`). The step is 3
while the age is 12 or less and 6 above that, capped at 100. A newborn starts
at 0, so it is 3, 6 and 9 after the first three new-day launches. When the
mother restores her children (`4d1590`), any child aged 12 or more becomes
independent and the game posts notice 0x864. That needs a fourth new-day
launch: how many days pass between launches does not matter, only that the
calendar day changed. The check compares only the day of the year
(`tm_yday`), so a launch on the same date one year later does not count. The
port's Behavior Options switch Petz grow up while game is closed (off by
default) repeats the step for each day away; see
[game-runtime](../pets/neglect-and-growing-up.md#growing-up-while-the-game-is-closed-port-addition-deliberate-deviation-off-by-default). A pet's biorhythm update also adds 6 after
1,209,600 of its own updates (`51e410..51e910`), which is far longer than
any ordinary session.

### When a litter comes of age the family leaves the Nursery

*Verified.* The branch of `4d1590` that makes a child of the Juvenile age
independent clears the child's dependent flag (`+5bbb2`, `4d18e5`) and gives
the mother Pet `+6c(1)` (`4d191a..4d1923`): she goes back into the Case. The
Nursery's entry (`Nursery.env` `100023ff..1000241c`) puts away every restored
pet that has neither a first child (`+5bc10`) nor the dependent flag. Natural
growth ages a litter together, so when the family next comes out after the
fourth new-day launch nobody stays: the mother and the grown kittens go into
the Case, each saved, and the player is left in an empty Nursery with the
Growing Up message ("…have grown up enough to come out all alone! Now you can
select them with the Pick a Pet buttons."). A litter of one comes of age with
its only kitten. The port keeps the family's retirement into the Case and
individual saves without sending the player to the Nursery from another room
([original bug](../pets/bugs/original/grown-litter-called-in-another-room-goes-to-an-empty-nursery.md)). Pet Manager's Grow up grows a litter
together and runs the same round trip at once when it takes the litter to 12
([game interface](../interface/menus.md#native-page-menus-go-to-and-options)). Evidence:
`tests/petz/test_browser_cheat_grow_up.py` (the bytes above) and
`tests/petz/check_browser_native_pigs_bunnies.py --litter 1` (a one-piglet litter
grown up leaves neither the piglet nor the sow out, with the Growing Up
message).

### Litter size is a 1-in-4 draw

*Verified.* After a successful mating, the litter size is
`((rand >> 2) % 4) + 1`, so one to four offspring with equal odds.

### Pregnancy lasts two days

*Verified.* Birth follows a native two-day rule (`57eb30`) measured in real
platform time. A pregnant pet does not give birth during a short session.

### A due mother taken out in the Nursery waits

*Verified.* A mother whose litter is due does not give birth if she is taken
out of the Case while the Nursery is the current room. The lifecycle step
(`4d1270`, `4d12e6..4d1333`) starts a delivery only when the Nursery is not the
current area, and with no children yet it does nothing else. She gives birth
once she is taken out, or travels, into any other room: the game then brings
her back to the Nursery to deliver. This is kept as the original behaviour.

### Newborns travel inside their mother's file

*Verified.* Newborns write no `.pet` file of their own. The mother's save embeds
each child's PetzInfo. Retiring a newborn also retires and saves its mother:
the child carries the mother's ID at `+4902`, and the destruction prelude deletes
that pet first.

### Siblings briefly share an identity

*Verified.* The ancestry clone copies the conception GUID into every newborn, so
a fresh litter starts with identical GUIDs. Registry loading's duplicate-GUID
repair regenerates them, and the readback test checks that the registered
offspring end up distinct.

### The cursor gate on mating

*Verified for the threshold; meaning not established.* The Mate candidate check
also refuses once the cursor sprite's `+3cbc` counter exceeds 12,000. In natural
runs that counter grows by one per world update. It is not yet established
whether it measures player inactivity.

### Suckling is for the milk bottle

*Verified from the bytes and in a live run.* Plan 94 `suckleSprite` and
State 67 (`suckle`, `578240`) look like nursing from a mother, but the suckle
goal's filter (`54ebc0`) accepts only a target whose adjective 2 is 18. Only
the Milk Bottle sets that value, and the filter also wants the cursor as the
second target: the player holds the bottle to the pet's mouth. State 67 then
asks the bottle how far the mouse is from the pet's mouth ball (`+308`,
`4ed620`), and Plan 94 how far the bottle's ball 3 is (`+304`, `4ed570`). Had a
pet been the target, its own `+308` and `+304` are `sprintf("%d")` bodies that
return a static buffer's **address**, so every comparison would pass at once;
an earlier reading of this page assumed that. See
[the Milk Bottle and suckling](../world/toys-in-the-port.md#the-milk-bottle-and-suckling).

Nothing restricts it to infants: the goal's descriptor allows infants,
children and adults alike. In a live run the saved test male cat, an adult,
walked to the hand-held bottle and suckled from it for over a hundred updates.
The offer itself is the pet's ordinary social awareness (`576cd0`): every
fifth update it reports whatever the cursor holds as event 20.

### A cat keeps the bottle, a dog lets go

*Verified from the bytes and in a live run.* If the player lets go of the Milk
Bottle while a pet suckles, State 67 checks the species. A cat takes the bottle
in her mouth (`+394`) and goes on drinking by herself in State 68 (`5787b0`),
with its own action 0x11a and the same weaning rules, until the player takes
the bottle back. A dog, an infant or a pet in a closed Shell simply stops. In
the live run the cat drank six more scripts alone in 100 updates.

### Mothers remember a stray register

*Verified.* In Plan 62 `nurse`, every handler that stores the plan's `+4c` field
writes 48. That is the value left in a register by the phase bounds check, not a
deliberate constant.

## Everyday behaviour

### Cockroaches never leave their holes outside the Kitchen

*Verified for the bytes.* Every world builds three Cockroaches beside its two
Mice, but a Cockroach's idle state (`52ad70`) does nothing unless the current
Area's `+e4` is true, and only the Kitchen's is. Even there `+4a0` (`52de50`)
waits for Shell tick 24,000 and 7 days since Shell `+24`. In the Family Room,
the Back Yard and every other scene they stay hidden. The port keeps this.

### A toy that stops below the screen is tossed back up

*Verified.* When a toy comes to rest (speed exactly 0) with its grab rectangle
beyond the screen, Alpo physics throws it back in (`4ac387..4ac58b`). It aims at
a random point at least 150 pixels inside the screen, at speed
(1 − friction)·70 + 2, and a toy below the bottom jumps up so that its top is on
the bottom edge. With On-screen Tips on, that edge is 35 pixels higher. So a
toy dropped low on the snow pops up and slides back. A Sled that a cat rides off
the bottom of the screen jumps back up and slides on by itself once it stops.
See [Sled goal, plan and riding state](../world/toy-interactions.md#sled-goal-plan-and-riding-state).

### A heavy meal makes pets noisy when blinking

*Verified.* When a pet reopens its eyes after a blink and its fullness is at
least 98 or its fatness at least 90, a 10% roll plays sound type 4 through Pet
`+820`. A separate flag at `+3e35` lets the reopening play sound type 10 instead,
then a 50% roll doubles the next blink delay and a 5% roll clears the flag.

### Goals that do nothing

*Verified.* `exploreOceanWaves` (`5be240`) and `postMating` (`5be768`) are
registered goals whose execute body (`559cd0`) is a bare `RET 8`. They can be
selected and then simply do nothing.

### A check that always passes

*Verified.* Pet `+39c` resolves to `4fa790`, a body that is just `mov al, 1`.
When the chew-on-sprite goal chooses between snagging and picking up, that
condition is therefore always true.

### A dice roll for nothing

*Verified.* In the fetch catch state (State 20, `4fc7c0`), an eager pet draws
`rand2(1, 3)` and passes it to Pet `+418`, which is a bare `RET 12`. The roll
does nothing except advance the shared random sequence, which then shifts every
later random choice.

### The plate of leftovers is a red cat bowl

*Verified.* The Plate of Leftovers module's adjective setup (`+2e4`,
`10001110`) is byte-identical to the Red Cat Food Bowl's: same type, same food
values and the same five portions. Only its art and its drop sound
(`PLATEDROP`) differ. See [Sprite_Bowl in the port](../world/toys-in-the-port.md#sprite_bowl-in-the-port).

### Driftwood is a stick, and the Rubber Duo Ball is a star ball

*Verified.* Driftwood's code is Stick's, byte for byte; only its art, sounds and
the static name `Stic_D1` differ. The Rubber Duo Ball publishes exactly the
Rubber Star Ball's vtable entries. Its adjective setup differs from the star's
in three constants: adjective 6 is 6 instead of 4, and adjectives 8 and 9 start
at 35 instead of 40. See [Toy modules](../world/toys.md#runtime-toy-spawning).

### Plush toys notice mice, bowls, bones and brushes

*Verified and observed.* The Catz Plush
watches what lies on top of it. After 14 consecutive scans with the mouse, a
food bowl or the brush overlapping it, it plays a mouse, bowl or brush sound
and tells every pet (event 13). When the overlap ends it plays a second,
parting sound. The Dogz Plush does the same for a bone instead of the mouse.
Its sound list starts with two bone sounds. In a session a Catz Plush
dropped on a cat food bowl plays the bowl sound and calls the pets every few
seconds for as long as it stays there. See
[the plush toys](../world/toys-in-the-port.md#the-plush-toys).

### Pets ignore a toy they have never met

*Verified and observed.* An event about a toy a pet does not know (no row for
it in the pet's relationships) never reaches the pet's goal request. The event
dispatcher sends it to the target reaction instead, which may queue an
investigation. Only after an investigation finishes (Plan 42 learns the toy)
do later events about that toy offer goals. A new plush therefore calls a pet
in vain until the pet has investigated it. In a 3,000-update session the test
male cat investigated other things but never the new plush, so its calls went
unanswered.

### Plush toys teach pets new moves

*Verified; loading and removal observed.* A pet that takes a
plush toy's goal loads extra actions into itself from the toy's module. The
goal picks `_dog_chew_xx.scp` for a dog and the cat script for any other
species, and the toy's `+1ec` loads it. The extra actions get numbers from 100000 upward, and the plush
plan plays 100000 or 100001 (the Parrot Plush 100002 instead of 100000). A pet
already holding downloaded actions skips the plush goal. Each plush remembers
when it last patched each of the first eight pets in the room and waits about
three seconds (180 ticks of 17 ms) before patching the same slot again. The
stamps start at zero and the clock is `timeGetTime`, the time since Windows
started, so in the original the wait only matters between two patches.

The moves are only lent. As soon as the pet's current goal is no longer the
plush goal, the goal manager asks for them back, and when the pet next
finishes an action that is not in use and not drawn from the downloaded
frames, it unloads them (a two-pass check in `PopScript`). In a session the
test male cat loaded the Catz Plush's two actions, walked towards the plush,
was called away by another goal and lost the actions again.

### The Catz Plush drops silently

*Verified for the code.* The Catz Plush brings its own copy of the pet's
drop-a-toy state. It matches the game's own state except that it never plays
the drop sound. The Dogz and Parrot Plush use the game's own state, sound
included.

### The Auto-Rolling Ball sprays the pets it bumps

*Verified; observed in the port.* When the Auto-Rolling Ball rolls into a pet,
its collision check (`10002070`) gives a sleeping pet, or on a 20% chance an
awake pet facing away from it, goal 92. That is `sprayed`, the reaction to the
water bottle: the pet takes the ball for a spray (`GoalToken(92, 100, ball,
Empty, 510, 0, −1)`) and drops whatever it carries. Only above speed 8 does an
awake pet get goal 65 instead. In the toy soak the test male cat ran the
sprayed goal and plan with the ball as its target. The same ball is a 3D toy
like the Bone, so a pet can also pick it up and carry it in its mouth. See
[the Auto-Rolling Ball in the port](../world/toys-in-the-port.md#the-auto-rolling-ball-in-the-port).

### The Enchanted Box carries the Music Box's brain

*Verified for the code.* The Enchanted Box module contains a full copy of the
Music Box's behaviour: the goal `MusicBox_behavior`, the plan `MusicBox_plan`
and its state, byte for byte at shifted addresses, and its `+2e4` registers
them. The goal only accepts a toy whose adjective 2 is 17, which only the
Music Box sets; the Enchanted Box itself is 78. Its registration can therefore
only ever send a pet to a Music Box, never to the Enchanted Box. Its goal
even names the Music Box's scripts (`_cat_mbox_h1.scp`), which only the Music
Box module carries. See
[the Music Box in the port](../world/toys-in-the-port.md#the-music-box-in-the-port).

### The Haunted Box carries the Music Box's brain too

*Verified for the code.* The Haunted Box is the Enchanted Box's class with its
own art. It registers the same copy of the Music Box's goal, plan and state
and sets adjective 2 to 78, so, like the Enchanted Box, its registration only
ever sends pets to a Music Box. See
[The Haunted Box](../world/mini-games.md#the-haunted-box).

### The Haunted Box lands on its drop animation

*Verified for the code.* When it is let go, the Haunted Box passes its two
groups to `ToySprite::RunClicksDropped` in the other order from the Music
Box: its still first, then its drop animation, so the drop animation is the
last group queued.

### The Enchanted and Haunted Boxes lift only below the lid

*Verified from the bytes.* FixRects `10002690` (both box modules) sets the
box's grab rect `+3bb0` to its draw rect less a top band of 30 pixels (40 while
open). That band is the lid button `+3c94..+3ca0`. A press in the band (the
Host RunClicks: `100021f0` for the Haunted Box, `10001d40` for the Enchanted
Box after its first 15 calls) toggles the lid. AlpoSprite's input phase lifts a
sprite only inside its `+228` grab rect, so the box is not lifted. A short drag
that starts on the lid opens the box and leaves it where it is. This applies
equally to the box the Haunted Mansion places and to one taken out of the Case.
The port keeps it.

### The Music Box plays the other boxes' tunes

*Verified; the folder listing observed.* The Music Box does not ship its
songs. When it is set up it lists every `*.wav` in `Resource\Songz` and picks
one at random, and the button steps through the list. That folder also holds
the Enchanted Box's jingle and the Haunted Box's tune, so the Music Box plays
those too, along with any WAV a player drops into the folder.

### Love songs

*Verified for the code.* A song whose file name starts with `love`
(`LoveAccordian`, `LovePiano`, `LoveStrings`) marks the box as playing a love
song (`+268`). When a pet handles event 17, the "a song starts" event, from
such a box, it uses a reaction strength of 50 instead of the toy's own
adjective 17.

### A pet can switch the music box on and off

*Verified for the code.* A pet's use of the Music Box (`+274`) does not count
uses like other toys. It asks the box to open or shut its lid and picks a new
random song. The Music Box's own state passes on the pet's toss (cue 6) to
the box's `+274`, so a pet playing with the box can open it or shut it in
the middle of a song.

### The mouse can shut the music box

*Verified for the code; reached in the port.* No pet is needed to open or shut
the Music Box. The room's Mouse bumps toys as it runs: `MouseSprite::BumpAnyToys`
(`52e200`) pushes any unheld toy it overlaps by `rand2(2,10)` at its heading
plus `rand2(-40,40)`, then with a 25% chance (`+2b8(25)`) calls the toy's `+274`.
For most toys that is a use. For the Music Box (`10002300`) it requests a lid
toggle and picks a new random song, so a passing Mouse can shut a playing box.
A room with no adopted pets can still have a live Mouse, so this can look like
the box closing on its own. See
[the Mouse bump check](../testing/music-box-and-mods.md#music-box-closed-by-the-mouse).

### The music stops when you leave the room

*Verified for the code.* Leaving an area calls `+1b0` on every sprite in it,
a slot that does nothing for every other toy. The Music Box uses it to stop
its song. Turning sound off in the options also stops the song, and turning
sound back on starts the same song again from the beginning, with a fresh
"a song starts" event for the pets.

### Flying disks are boomerangs

*Verified.* A thrown disk (`Sprite_Toss`, released at speed 30 or more)
leaves the screen and comes back in from the side it left. It does this up to
eight times, depending on how far the mouse moved in the last step of the
throw. Only the last pass lands it. The throw and every return are announced
to pets as event 5.

### Food bowls never refill themselves

*Verified for the bowl modules.* `Sprite_Bowl` can regain food over time, one
frame each time a timer expires, but only when its self-refill byte (`3c74`) is
set. None of the seven bowl modules sets it, so a bowl is refilled only when it
is put into a host whose adjective 0 is 4 or 5. The Catnip Plant and Flowers
modules, which reuse the class, do reference that byte.

### A dog sound that was never shipped

*Verified.* A dog animation script asks for `\ptzfiles\dog\sounds\xtra01.WAV`,
but no module in the game contains an `XTRA01` sound. The original's sound loader
reports the failure and skips playback, so the dog simply stays silent at that
point. The port's production handler records the miss as a diagnostic and
carries on in the same way. A natural run with the test male and female dogs
first hit it at update 4,673.

### The Nursery hums an ocean it does not have

*Verified for the module contents; the silence in the original game is
inferred.* The Nursery's update (`Nursery.env` RunUpdate `2c90..2d20`) plays
ambient sound 240 on a 2-in-100 then 10-in-100 roll, about once every 500
updates. In the Nursery's sound list that ID names
`Art\Sprites\Area\Beach\Sounds\env_ocean01_9sec.wav`, one of 26 Beach
sounds left in the module. `Nursery.env` ships 20 WAV resources (bird chirps,
the mobile and the window) and none of the Beach ones, so the load fails and
XSoundPlay's caught error leaves the Nursery silent. The family-session
observation records this as a sound diagnostic rather than a stop.

### A treat box never runs out

*Verified.* When a treat leaves its box, the box's Host removal hook
(`4a4d20`) finds the box empty and dispenses a new treat at once. Dropping a
treat back onto a box does not refill it: `MoveAlpoInside` (`4a4c90`) deletes
any sprite with adjective 2 = 33 that arrives from elsewhere. See
[Sprite_TBox in the port](../world/toys-in-the-port.md#sprite_tbox-in-the-port).

### The bacon bag is picked up twice

*Verified.* Bacon Treat Box and Spider Snacks Box were built with a newer SDK
whose click handlers repeat the base class's work with their own animation
names. Bacon's box `+198` (module `10001950`) first calls ToySprite's full
pickup (`4ebad0`), which already resets the filmstrip, plays `GrabbedA` and
copies the event banner. It then resets the filmstrip again, plays
`BaconTreatsBagGrabbedstill` and copies the banner a second time. Its treat and
both Spider Snacks classes call the plain Alpo pickup (`4a76f0`) instead. The
newer drop handlers also never call `+208`, which ToySprite's drop (`4ebb50`)
uses to clip a toy that has no animation. See
[Sprite_TBox in the port](../world/toys-in-the-port.md#sprite_tbox-in-the-port).

### Candy hearts have messages

*Verified.* A Candy Hearts treat picks one of three heart sprites and a random
line from its banner list. While it is held, it copies that line into the shared
event banner (module `10001390`).

### The Healthy Treat Box disagrees with its treats

*Verified; meaning of the value not established.* Every other treat box gives
the box and its treats the same food kind (adjective 7). The Healthy Treat Box
gives the box 28 and its treats 0. Its treats also draw adjective 11 from 70
instead of 90. Popcorn and Cotton Candy treats draw their food amount
(adjective 13, which `Pet +4d8` divides into fullness) from 10 instead of 90.

### One sip empties a mug

*Verified; seen in the port.* A mug's `DoDrink` (`49c900`) shows `DrinkA` and
marks the mug drunk the first time; after that it does nothing.
`IsMoreToDrink` (`49c930`) is then false, so State 37 stops after one sip. The
empty mug still rates as food (adjective 12 is 75–85, adjective 7 is 4), so a
hungry pet keeps returning to "drink" from it: in a 1,000-update run the
saved test male cat entered State 37 six times on one Hearts Mug. Drinking feeds
nothing: State 37's drink branch never calls Pet `+4d8`, for mugs and water
bowls alike. A mug refills only when it enters a host whose adjective 0 is 4
or 5, the food bowls' rule. See
[Sprite_HotC in the port](../world/toys-in-the-port.md#sprite_hotc-in-the-port).

### A hungry pet does not look for water

*Verified for the bytes; seen in the port.* The eat goal's own food search
(`FindSomethingToEat`, `4fef80`) leaves water bowls out: each of its four
searches asks for adjective 7 other than 14 (`AdjMatch::Test` `4ca4b0`, test
3), and a water bowl's adjective 7 is 14. GoalEat therefore takes a water bowl
only when a goal search carries the bowl as its target, as the perception
scan's event 19 does for a toy inside the pet's perception box (`576cd0`). A
search for a sprite the pet does not know yet is dropped (`51c260`).
`GoalEat::Filter` (`53c040`) also keeps
water out of its two urgent tiers, priority 99 for Fullness below 10 with
Energy above 10 and 98 for food in the player's hand (`53c493`, `53c4cd`):
water gets priority 75,
and only while Fullness is below 20 (`53c582`). A pet left with nothing but a
water bowl wanders, plays and carries the bowl about before it drinks, and
since drinking feeds nothing (above) it stays hungry.

In the drinking observation the test's male cat, at Fullness 0, is never
offered the bowl as food before update 1,767: he first investigates it (goal
47, updates 1,137 to 1,766), and he carries it in his mouth for 130 updates
of the run. The
eat goal is queued at update 1,767 with weight 77 and priority 75, behind
goals of priority 98 and 99, and is offered again about every 120 updates.
It runs from update 2,490, and he first drinks at 2,547; over 5,000
updates he drinks four times. The timing was not compared with a running
original. Evidence: `tests/petz/test_native_pet_food_selection.py` and
`tests/petz/native-pet-bowl-eating-original.test.mjs` with `PETZ_BOWL_DRINK=1`
([testing](../testing/toys.md#sprite_bowl-food-and-water-bowls)).

### Mugs are bowls to the medicine check

*Verified.* Mugs share the food bowls' adjective 2 (5). State 37's bite step
treats any type-5 target as a possible medicated bowl and tries a
`Sprite_Bowl` cast; for a mug that cast is null, so the check is skipped.

### The milk bottle always turns to the nearest pet

*Verified from the bytes.* While the player carries the Milk Bottle, its held
update (`4ec930`) asks for the closest pet (`+2f4`, `4ed080`). That search has
no distance limit: any pet in the room counts. The bottle is posed so its
teat points at that pet's mouth ball (`+310`, `4ed740`), and only then moved
so its base sits under the mouse (`+2fc`). It turns to face a pet across the
room. See [EdibleSprite pickup and release](../world/toys-in-the-port.md#ediblesprite-pickup-and-release).

### A thrown bone spins, a dropped stick lands crooked

*Verified.* EdibleSprite's release (`4ec7a0`) treats a fast throw (speed above
30) and a gentle drop differently. A throw sets adjective 10 to 3 and gives
the toy a random spin of 16 to 31 either way. A gentle drop sets adjective 10
to 40 and lays the toy down with `+110`. The roll (`+330`) is random for the
Bone, Stick and Tug Toy, but always 64 for the Milk Bottle. Tilt and turn
(`+328`/`+32c`) are random only for the Stick and Driftwood; the others
return 0.

### The Auto-Rolling Ball never runs out

*Verified.* Once landed, the ball ignores ordinary physics. Each update its
speed is damped by its adjective 10, then pushed back up to a ramp that grows
by 0.1 per update to 8 (`10001ae0`). It keeps rolling until someone picks it
up. Each bounce off the playpen edge or the horizon adds a random kink of up
to half a radian, plays foley event 4 and, above speed 10, tells every pet.

### The Auto-Rolling Ball startles sleeping pets

*Verified.* Every 10 to 19 updates the ball checks what it touches
(`10002070`). A sleeping pet it touches always gets goal 92, the goal a
spray uses to make a pet flinch, and drops what it holds (`DetachSprites`). An
awake pet only reacts when it faces away from the ball, on a 20% chance:
goal 65 when the ball is fast, 92 otherwise. Toys it hits are kicked along at
its full or half speed.

### A pet list nobody reads

*Verified.* The same collision check builds a second list of the room's pets
(`10002e90`, `PetzMatch`) and frees it again without reading it.

### Cheese crumbs are only for the mouse

*Verified.* The Cheese module carries a second class, a crumb, and the cheese
can hand one out (`GetNewCrum`, `49b330`). Nothing in the executable casts to
the cheese class, and the only call that reaches `GetNewCrum` is in the Mouse's
state 4 (`52c6ec`): when the mouse targets food (adjective 2 = 14) whose
adjective 8 is above 10, it takes a crumb centred on the cheese and goes after
that instead. No pet code asks for crumbs. Each crumb
draws one of two looks (`Grabbed`/`Dropped`/`Resting` A or B). See
[Sprite_Food in the port](../world/toys-in-the-port.md#sprite_food-in-the-port).

## Petting

### Petting rewards whatever the pet was doing

*Verified.* Petting has no trait bonus of its own. Every start of petting calls
the reward virtual (`+8a8`, `57a750`), and that reinforces two things:

- the pet's current goal and its targets;
- a separate association with the hand cursor (`Sprite_Cursor`, identifier
  100).

Both go into the pet's saved relationship table. So petting a pet while it is
greeting you, or doing anything else, also teaches it to like doing that.
StatePetting does ask to raise trait 3 on every completed cue
(`IncrementTraitValue`, Pet `+41c`), but that slot is `4b8d20`, a bare
`RET 0xC`, so nothing changes. See
[Petting through the shared world](../pets/petting-and-cursor.md#petting-through-the-shared-world).

### Petting again counts again

*Verified in the port; not compared with the running original.* The reward
belongs to the start of petting, not to each stroke. Goals below priority 100
keep running while a pet is petted, so a pet can be called away mid-stroke
without the petting cleanup. If the button is still held over it on the next
update, petting starts again and the reward repeats. In one 60-update stroke of
the saved test male cat, petting started three times and the cursor
association rose from 72 to 81.

### Hovering over things the pet notices counts as play

*Verified.* `HandleSocialAwareness` (`576cd0`) pushes its awareness events
with the cursor as the second target, at most once per 100 ticks for the sprite
under the cursor. `HandleEvents` records play (`GotPlayedWith`, `520630`) for
any cursor-sourced event except 0x13 and 8, so resting the cursor over the pet
or a nearby toy keeps refreshing the last-interaction time.

### Brushing is petting with a brush in hand

*Verified in the port; not compared with the running original.* There is no
separate grooming routine and no coat or cleanliness value. Brushing is the
ordinary petting path while the cursor holds a type-6 sprite such as the Blue
Dog Brush. Three things change:

- The pet learns to like the brush, not the empty hand: the held sprite
  replaces the Empty sprite as the reward's first target. The cursor
  association still rises.
- The pet never gets more intimate than mode 2 while brushed, because
  StatePetting resets the mode to 2 on every cue while a brush is held.
- Holding the brush still over the pet does not count as stopping, so a
  brushed pet does not drift into `StateMayEndPetting` while the button stays
  down.

See [Petting through the shared world](../pets/petting-and-cursor.md#petting-through-the-shared-world).

### Pulling the tail

*Verified.* Touching some balls never starts petting. The contact-region tables
(`4d5bfc` cats, `4d5c60` dogs) send three regions straight to a reaction:

- **Region 3:** one fixed cue (cat action 584).
- **Region 4:** another fixed cue (cat action 308).
- **Region 5, the cat's tail chain:** `GetBadPetReaction` rolls 50%. The
  result is either cat action 108 or the plain cue 210.

The pet then waits in `StateUpsetPetting` and leaves through the normal
petting cleanup. While ordinary petting is still at mode 2, moving onto those
regions has a 30% chance per completed cue to interrupt it the same way.

## Spraying

### Spraying punishes whatever the pet was doing

*Verified in the port; not compared with the running original.* The spray's
punishment (Pet `+8ac`, `57aa70`) mirrors the petting reward. It weakens the
pet's current goal and its targets, and the bottle and cursor associations.
So spraying a pet that was simply sitting or exploring also teaches it to
dislike doing that. In the recorded run the built test male cat lost 6 points
on the goal it was running, 3 on the cursor and 3 on the bottle. See
[Spraying](../pets/petting-and-cursor.md#petting-through-the-shared-world).

### The bottle can punish the goal before last

*Verified.* When the pet's current goal targets the spray bottle itself and the
goal manager switched goals at most five seconds earlier, the punishment goes
to the goal it switched away from (`+24`). A pet that just turned towards the
bottle is punished for what it was doing before.

### A freshly loaded pet ignores the first spray

*Verified.* The sprayed goal is skipped while `HandleOnLedge` (`+79c`,
`5009e0`) says so, and it does for five seconds after the time in `+3ecc`.
The pet constructor stores the current time there. A pet sprayed within five
seconds of being loaded is still punished, but does not flinch through goal 92.
The Watering Can's reaction (Pet `+7dc`, `503b40`) asks the same: a bold dog
watered in those five seconds does nothing at all, as the Back Yard run showed
until the test waited six seconds.

### The mist sprays to the left, on one frame

*Verified.* The mist always appears to the upper left of the bottle (offsets
−53, −23, then its `UsedA` rectangle), whichever way the bottle faces. Its
contact rectangle is cut by 30 pixels on the right only, and it hits only
while frame 2 is showing. Each release therefore hits each pet at most once;
the pets it misses still get event 13.

### Spraying a food bowl speeds up its refill

*Verified.* The mist's update also touches toys. Any toy it covers gets
adjective 14 set to 1 when it was 0. A bowl (adjective 2 = 5, adjective 7 not
4) gets `SetRush(3)`, so its next three refills come sooner. Only a mist with
adjective 7 = 23 adds 20 to adjective 17 instead; the Water Spray Bottle's mist
has 14.

### Spraying near the Case

*Verified.* A pet that is behind the Case can still be hit while at least 50
pixels of its width or height are uncovered. A release over the open Case
stores the bottle instead of spraying.

### The flea spray makes a pet sicker

*Verified.* Pet `+7c4` (`502430`) clears fleas but adds 20 to sickness on every
hit. A pet sprayed until its sickness passes 80 also gets the sprayed goal
(92), as if it had been punished, though nothing is punished. See
[Spraying with the other bottles](../pets/petting-and-cursor.md#spraying-with-the-other-bottles).

### A messy pet gets its fleas back

*Verified.* About every 200 updates, a pet whose Messiness (personality trait 11)
maps to 100 has fleas and sickness set to 100 and may pass some to an
overlapping pet (`51e8a8..51e8f8`, then Pet `+610`). The Family Room's Alley
Cat is such a pet. When that step comes in the update of a flea spray, it
undoes the spray: her fleas are back at 100 in the same update that the spray
cleared them. In the recorded flea-spray run it did not, and the spray left her
without fleas and with sickness 20.

### Perfume and Love Potion only work on adults

*Verified.* Pet `+7a0` (`500a50`) raises breeding drive only for a mature pet
(`+48c`) whose `+4900` is −1. A younger pet just pauses and runs goal 24. The
raise never lowers the drive: it becomes the larger of the current value and
the bottle's adjective 17 (50 for the perfume, 65–99 for the potion).

### The Love Potion matches the sprayed pet with only one other pet

*Verified.* The romance step after a Love Potion hit uses Pet `+420`'s byte
result as its loop count. That result is 1 whenever any other pet is in the
room, so only the first listed pet can be learned or run through the mating
update, however many pets there are. Each step needs a 40% roll and then a
35% roll, so most sprays do not reach the mating update.

## Carrying, calling and treats

### A busy pet ignores you

*Verified.* Before reacting to anything the player does, the pet's event
dispatch checks the current goal's descriptor (Pet `+908`); when its byte
`+17` is set, every player reaction is skipped (`50040c..500429`). A pet that
is greeting you (goal 36, greetUser) therefore ignores a call and a treat held
in front of it, and answers only once it moves on to another goal. See
[Carrying, calling and hand-feeding](../pets/carrying-calling-feeding.md#carrying-calling-and-hand-feeding-1).

### A click blocks the next call

*Verified.* Clicking a Case button, the Door or a Family Room prop sets a
ten-update countdown (Shell `+514`). A double-click made before it runs out
(`4ba770`) is not a call, so the pet does not come.

### Carrying teaches nothing

*Verified.* Picking a pet up, carrying it and dropping it neither rewards nor
punishes it: State 9 and StateDropped record no reinforcement or interaction,
and the saved relationship table does not change.

### A cat flung at the wall clings to it

*Verified.* When a cat is dropped while the mouse moves at a speed of 41–149
toward a view edge, close enough that three more steps would reach it,
StateDropped (`508f30`) does not let it fall: the cat runs to the wall and
plays its clinging actions (`0x20c`, `0x130`). Dogs and newborns just fall.
Released more than half its height above the floor, the cat also takes the
fall action first, so it clings, then falls and lands. Observed in the port
with the saved test male cat thrown at the left edge (see
[Player interaction branches](../testing/pet-interaction.md#player-interaction-branches)).

### Dropped into a basket

*Verified.* A pet dropped over a basket (`Sprite_Bask`, the only
class whose `+240` answers true) that accepts it goes straight into the basket
state (State 17) instead of falling. A pet dropped over a ledge lands on it
(State 49). Both were observed in the port with the saved test male cat: a
Wicker Basket took him in (State 17, then goal 45 and State 40) and the Family
Room's upper ledge kept him (State 49, then goal 5 and State 48).

## Trick training

See [Trick training](../pets/trick-training.md#trick-training-1) for the whole sequence.

### Picking up a treat starts a lesson

*Verified in the port; not compared with the running original.* No menu or
goal search starts training. Taking a treat into the hand sends Event 2, and
the pet's EventTreat (`5035a0`) adds the TrainTricks goal at once, at
priority 99. The gate is Dogginess (trait 16) of exactly 100, which the saved
test cats have as well as the saved test dog, so cats are trained the same
way. A pet that is already going for a treat to eat skips the lesson.

### The goal hides behind its registry number

*Verified.* Every goal has a descriptor ID (TrainTricks: `0x4e88`), but goal
tokens carry the registration index instead (TrainTricks: 102). A search of
the executable for `0x4e88` finds only the constructor; the inserter pushes
`0x66`.

### The first tricks are refreshers

*Verified in the port; not compared with the running original.* A new pet gets
one to three refreshers (PetzInfo `+8`, `rand2(1, 3)` in `57e7d0`). While any
are left, nine tricks in ten end with a Metascript action (`0x1ff`) and banner
record 11, which spends one refresher and forgets which trick was done. Such
a trick cannot be rewarded. The saved test male dog had two: his first trick
escaped (the one-in-ten case) and the next two spent both.

### Dropping the treat is the reward

*Verified in the port; not compared with the running original.* LearnTrick
runs with "rewarded" when the treat is dropped or thrown (Events 3 and 5)
within twice the pet's width, while the TrainTricks goal for that treat
runs. Nothing checks that the trick has finished: a treat dropped mid-trick
counts. Petting and spraying never touch the trick table; they change the goal
and sprite associations instead.

### Shaking again is the punishment

*Verified in the port; not compared with the running original.* There is no
explicit "no". When a trick goes unrewarded and the player shakes the cursor
again at the next attempt, the last trick loses 20. New tricks start at 10,
so one unrewarded repeat empties the row, and the pet forgets that trick for a
new random one at 10. In the observation the dog's first trick (Plan 101,
action 552) was replaced this way by action 558 with a turn of −64.

### A second shake restarts the lesson

*Verified in the port; not compared with the running original.* While a
session is open, another shake sends Event 4 to the held treat. EventTreat
adds TrainTricks again, which restarts it at attempt 0 and clears the recorded
trick. A trick followed by a jittery hand can therefore no longer be rewarded.

### A treat held too high stops the lesson

*Verified in the port; not compared with the running original.* The pet walks
to the cursor, not to a spot on the floor. When the cursor is above the
room's floor line, the walk turns into `StateWaitBelowHorizon` (State 8,
`527af0`). The pet waits under it looking up, and after three cues a 25% roll
per cue ends the plan, so the lesson starts over. A treat held at the pet's
head height can be above the line when the pet stands near the back of the
floor. Hold it lower and the pet comes to beg.

### Well-learned tricks get fancier

*Verified.* A row whose weight reaches 75 can use its alternate action instead
(`57a1a0`, a `+2b8(75)` roll). Only a few rows have one, such as the advanced
dog tricks 541/542 and 543/544 and the toy balance 562/563.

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

## Contributing

Add an entry when a code reading shows something surprising, and give the
address range and the test or document that backs it. Mark whether it is
verified or inferred. A genuine defect gets a page of its own in
the `bugs/original/` folder of its area, listed in the
[index](README.md#bugs-of-the-original-game).
