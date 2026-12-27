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

This page covers breeds, adoption, family, everyday behaviour, petting, spraying, carrying and trick training. Quirks of rooms, travel, the garden, General Options, Cleanup, the Help menu, the Salon, adopted files, photos, voice commands and mini-games are on [Petz 5 quirks: rooms, interface and mini-games](quirks-world-and-interface.md).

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

## Contributing

Add an entry when a code reading shows something surprising, and give the
address range and the test or document that backs it. Mark whether it is
verified or inferred. A genuine defect gets a page of its own in
the `bugs/original/` folder of its area, listed in the
[index](README.md#bugs-of-the-original-game).
