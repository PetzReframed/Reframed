# Oddballz: several creatures out

[Documentation](../README.md) | [Oddballz](README.md)

A port addition that lets several creatures be out together: the units, the page, how creatures notice each other, OddLove and egg copies; and copies of the Shelf's toys, with several Pop Boxes.

## Several creatures out

A port addition: several creatures can be out at once (ten unless the server's `ODDBALLZ_MAX_CREATURES` says
otherwise, from 1 to 80: [Oddballz: creatures out at once](../setup/deployment-settings.md#oddballz-creatures-out-at-once)),
creatures that are out together notice each other, and a
type can be out more than once from copies of its egg. It was built in three steps, which the sections below
follow. The first put the one creature behind a unit and a view, with no change in behaviour. The second lets
several units exist, behind the world option `creatures` (1 by default, at most 5). The third is the page's part
(the page asks for five), noticing each other, OddLove side by side and egg copies. **A playpen with one creature
out runs exactly as it did before any of this**: the same object, the same random draws, the same saved rows.

**What the original has.** A count of creatures (shell `+40c`), set to 1 in one place (`11a0:026a`) and never
changed; a table of five creature types (`DS:476a`: 8, 33, 34, 35, 36); loops over the count in the stage's set-up
(`11a0:1bbb`), the start-up and the frame; a five-entry list of eggs out in the crate. Around that, one of everything:
one egg sprite, one Brain, one table of shape percentages, one selected tray and slot, and the global Cat
(`DAT_11d8_82d8`) that every toy, Food owner and the shelf speak to (365 uses in 52 routines). The pointer phase has
no case for types 33 to 36. A second egg is refused with tip 9047, "To play with other Oddballz, first drop this one
in the funnel." So the shipped program never has two creatures out, and any rule for two is this port's.

**Units and views (`web/oddballz/units.js`).** A unit is a creature with what is its own: its egg sprite, its Brain
tables, its shape percentages, its body and script sprite, its model, coat and saved rows. The creature's routines
all take the world, so each unit calls them with a *view*: an object whose prototype is the world. What the unit
owns is found on the view; everything else is read through to the world. The first unit's parts stay on the world
under their names (`world.cat`, `world.egg`, `world.brain`, `world.catSprite`, `world.shapePercentages`,
`world.event`, `world.loadCreature` and the rest). While it is the only unit, the first unit is the world itself:
the creature's routines are given the world, as before there were units, so one creature out costs an update
nothing more (the first step gave it a view from the start; one unalternated run measured about 4 to 5% slower, and the
view was moved to the making of the second unit). `world.units` lists the units; it is not an enumerable field of
the world.

The update and the page both check which units have an egg out. While eggs stay in opening order, the recorded egg entry is usually at its unit number in the crate's list. Each check first compares the entry there by identity. If it differs, the check searches the current list, so a return that shifts the other entries takes effect immediately. Reopening the same tray and slot creates a fresh entry. With all eggs out in unit order, filtering the roster once for the update and once for the page takes 19 entry comparisons for ten units or 199 for 100. Searching from the start each time takes 109 or 10,099 respectively.

- **Who is meant.** The frame, the shelf and the toys hold the world: the room. A creature's routines hold its view,
  and `w.cat`, `w.egg`, `w.event(n)` there are that creature's.
- **Writes.** An assignment through a view would make a field on the view and leave the world's unchanged. The
  creature's routines assign three world fields (`held`, `grabWait`, `lightsOn`; counted by a search of every
  assignment through the world and its aliases), and a view passes those three on to the world. Where
  the module is loaded from a file (the Node tests; a browser never does), a view takes no new field, so any other
  such assignment throws a `TypeError` at its line. The first step ran every test's frame through such a view and none
  threw; since the first unit is the world while alone, the guard now works in the tests that have several out.
- **The room's three questions.** `tellOddballzCreatures(w, n)` gives a fact about the room (a toy taken, dropped or
  thrown, the shelf's buttons, the window, an egg) to every unit's `event`. `oddballzCreatureFor(w, toy)` answers the
  unit a toy means where the original reads the global Cat (its place, state, favourite flavor, a contact): asked by
  a creature's own routine, that creature; asked by the room, the creature the toy concerns (below). `recordOddballzCreatures`
  writes the Brain's record of the last event beside a telling. A world put together without a unit list (the tests'
  small worlds) is its own one unit, so its `cat`, `event` and `brain` are what the toys use.
- **The frame.** `updateOddballzWorld` handles each unit's egg and creature through its view, at the places the one
  egg and the one creature had. The original's Cat update (`10c0:28a9`) also does four things that are the shell's:
  the double click's call with the hand's reset, the grab wait, the crate's tray voices, the resting hand. They stay
  where they are in the first creature's update, because moving them would change the order of the random draws; a
  creature after the first skips them and is handed the first one's answer for the double click.
- **Set-up.** `createCreatureBody`, `bindCreature` and `prepareCreature` in `world.js` are the creature's part of
  the stage's set-up (`10c0:07fa`, `0fcf`) and of the world's bound functions, taken out so that another unit can
  run the same statements on its own view. For the first unit they run at the same places and in the same order.

**Verified.** Every Oddballz test file passed; against a copy of the tree without the change the
thirteen soak fingerprints were identical and the natural play output was the same line for line apart from its
real-time figures (one run: about 4% slower a creature, order not alternated).

### Several units

Every rule below is the port's: the original has none. With one unit made, each of these statements does what the
one-creature code did, which is what keeps a playpen with the option off, or on with one creature out, as it was.

- **When a unit is made.** `world.allUnits` holds every unit made, by its number; `world.units` those in play. A
  second (third ...) unit is made at the update in which the left button goes down on an egg at home in the crate
  while every unit made so far has its egg out and the crate's count (`crate.most`, the option) allows another
  (`wantCreatureUnit`, `addCreatureUnit`). The first unit then gets its own view (`world.splitFirstUnit`: its sprite
  lookup, and its bound routines and its body's two callbacks reading through it), so that "the room" and "the first
  creature" are two objects from then on. The new unit is the first unit's set-up run again on a view of its own: a Cat, an
  egg sprite lying in the crate, a Brain, shape words, a script sprite (its 150 random numbers), then the egg state.
  Made only then, a playpen with one creature out never draws those numbers. A unit is never unmade; an egg taken
  later comes out in a unit that is free.
- **Whose egg is out.** The original's selected egg is one pair in the shell (`+210/+212`, `eggTray`, `eggSlot`).
  The first unit keeps the shell's pair; another unit has its own on a view of the shell
  (`createOddballzShellView`), which passes the three shell words a creature or its egg writes (`field4`,
  `field20c`, `field20e`) on to the shell. A unit "has an egg out" while the entry it put on the crate's list
  (`1150:3033`) is still there (`world.unitEntries`, `oddballzUnitBusy`); tray and slot alone would not say so,
  because another unit may take the same egg later. The Cat in its egg asks "is an egg out" (`1150:2fe3`) about its
  own egg once a second unit exists (`oddballzOwnEggOut`).
- **In play.** The first unit is always updated, as the one creature always is, and does the shell's duties of the
  Cat's update. Another unit is in play, updated, told and met by the toys, from the press that takes its egg until
  its egg is back in the crate. Every unit's egg sprite is handled each update.
- **The crate.** An egg sprite at home in the crate takes a press only while its unit has no egg out. With the most
  out already, no egg sprite takes it and the shelf answers as it always did: sound 85 and tip 9047.
  A second press before the next Shelf draw still uses the displayed slot rectangles (`1150:2a1b`).
  The live list of eggs out prevents it from issuing the first egg again while other slots remain available.
- **Sprite lookups.** A unit's own lookup (`createOddballzUnitLookup`) answers its creature at type 8 and its egg at
  14. Alone, the first unit is the world and uses the world's lookup. The room's lookup answers the first unit's creature
  and egg once there are several, as the original's global Cat; the toys' scans over sprite types meet every
  creature (and every egg) at types 8 and 14 (`oddballzOfType`: Atomic Ball, Magnet, Seismo-Ball drop, Dropper;
  Snow and the ray take the first creature out that they overlap).
- **The creature a toy means** (`oddballzCreatureFor`): the one that has it in its mouth or carries it, or whose eye
  it is; else the nearest creature shown; else the first. Robo Pogo follows that one, the Pop Box opens for it, a
  Grub fears and approaches it.
- **Told to all, or to one.** Facts about the room go to every unit in play. Contacts go to the creature touched:
  ray hit, Snow hit, metal ball hit, Dropper paint, Magnet shrink and contact, Robo Pogo contact, Atomic Ball burst
  (the nearest eligible creature), Slime Food dropped beside it (the others are told it was dropped elsewhere), a Locopop offered.
  The Atomic Ball’s orbit scan (`1158:4abd..4f5d`) skips a creature with a holder, one in local state 68, and one exactly at the ball’s centre. When another creature qualifies, its distance controls the burst counter and it receives event 107 if the ball releases its Quark.
  The held Locopop aims at the closest creature that can accept event 98. Its offer area extends 50 pixels above and left of the creature and 100 pixels to its right, stopping at its bottom edge (`1158:b626..b632`). A creature already eating can stand in front of another eligible creature. Once a creature is licking this particular Locopop, it keeps the toy’s attention.
  For a gentle Liqui-Food drop, each creature’s feeding area extends 100 pixels above and to its left and 200 to its right, stopping at its bottom edge (`1158:ac4e..ac5e`). The closest creature whose area overlaps the tube receives event 49 and the feeding reward. A closer creature just above the tube can fall outside that area and receives event 48.
  Releasing a Grub from the Jar uses the same asymmetric area. The Grub’s release routine (`1108:1b55`) excludes creatures in local states `0x54` and `0x63`. If a closer creature is excluded, a hatchling within feeding reach can still receive the reinforcement.
  What happens to an egg (events `0x25` taken out of the crate, `0x26` back in it, `0x27` grabbed, `0x28` let go,
  `0x29` thrown) is told to that egg's own creature alone (`updateOddballzEgg`). In the original the Cat is always
  the creature of the one egg, and the Brain's common row for `0x28` answers with response 101, the hatch: that is
  why an egg opens when it is let go. The first unit is in play also while its creature is home, so told of
  another unit's egg it hatched inside the crate, a creature with no egg out. Response 101 itself
  (`applyOddballzBaseResponse`) also hatches only a creature whose own egg is out once there are several units.
  Each creature answers for itself where the original asks its one Cat a question: the flavor chosen against its
  favourite and poison, the Locopop dropped unless it is the one eating, the Light Switch (its periodic counter, its
  Transformer form ended by a quick press).
- **Attaching.** A toy another creature has in its mouth or carries cannot be attached (`10c0:38da` gains that
  test); the request is spent as for a shelved toy.
- **The hand.** Unchanged: the pointer phase goes front to back and the first creature to take the press holds the
  hand. The double click calls every creature; its sound and the hand's reset happen once. A creature in the hand
  is not "this creature shaken" to the others.
- **The funnel.** It opens for any creature dangling near it and any egg held or let go near it. Each creature and
  egg goes back to its own tray and slot, since each unit returns with its own pair. While one unit keeps the
  funnel open, a creature released elsewhere goes onto the floor. [Shared funnel release](bugs/port/shared-funnel-took-a-creature-from-the-floor.md)
- **The eyes.** The original has one pair of eye sprites (types 12 and 13: the left and the right eye, each a Food
  owner with its own model, sliders and state machine) and one meeting point for them (Utility 7), for its one
  Cat. Every creature has a pair and a meeting point of its own, so each can lose its eyes whatever the others
  do. The first creature's are the stage's; a further unit's are made with it (`world.makeEyes` in
  `stage-contents.js`, called by `addCreatureUnit`), registered on the stage's list and updated after the stage's
  five Food owners. `cat.eyes` is a creature's pair and `eye.eyeCat` the creature an eye belongs to; a unit's
  lookup answers 12, 13 and 7 with its own, and an eye's own routines look sprites up as its creature does
  (`rebindOddballzFoodLookup` in `food.js`).
  - *A loose eye belongs to the nearest creature that misses an eye of its side.* Before the eyes' updates
    (`exchangeOddballzLooseEyes` in `units.js`), when two creatures each have their eye of one side out on the
    stage and each eye is nearer the other creature (by more than `ODDBALLZ_EYE_EXCHANGE_MARGIN`, 30 pixels, in
    all, so that two eyes about midway do not change hands back and forth), the two creatures exchange those two
    sprites. From then on everything the original does with "the Cat's eye" happens with the new owner: the eye
    walks to that creature's socket, the creature goes after it, the hand can drop it on that creature.
  - A creature in its egg is found at its egg, where its eye goes (as in the original).
  - An eye in a creature's mouth stays that creature's. The attach routine at `10c0:38da` sets the sprite's attachment flag while its physical holder can still be empty. The eye can change owners again after the creature releases it through `10c0:3a7f`.
  - A left eye never stands in for a right one: the two are
    different sprites with different sockets.
  - What follows: a creature has exactly one sprite for each side at every moment, so none can hold more than
    two eyes and none can take a third; no eye is ever without a creature; a creature that alone has lost an eye
    gets that eye back, however near another creature it lies.
  - *An eye is an eye.* When an eye goes back into a socket the creature's own eye is restored
    (`returnOddballzEye`: the creature's own shape effect), whichever sprite it was. While it is loose, an eye
    keeps the size it was given when it left its first creature.
  - Nothing of the eyes is saved, as before: every creature has both eyes when it next hatches. Cleanup leaves
    loose eyes where they are, as with one creature.
  - The Big Metal Ball's contacts meet every creature's eyes (`oddballzOfType`). The Snow and the ray, which the
    original lets meet one sprite of each type, meet the first eye of a side they overlap, whichever creature's
    (`oddballzEyesOf` in `units.js`; `hitEyes` in `snow-collision.js` and `raygun.js`), as they meet the first
    creature and the first loose egg: an eye held in a mouth or a socket is passed over, and for the ray an eye in
    its socket state or already hit, as the original's one eye is. That eye is the one counted and thrown. Before
    this the type's lookup found one eye sprite of the stage's list, and every other creature's loose eye let the
    Snow and the ray through. With one unit made the lookup is the original's.
- **A press on the crate.** The original's one egg sprite takes every press on the crate and is refused by the
  count of eggs out (`1150:2a1b`), which is full as soon as one egg is out. Where more may be out, an egg sprite
  that lies in the crate takes a press only while its unit has no egg out, from the first egg on, with one unit
  made as with several. Without that, a press on the crate beside the eggs (the empty slot of the egg that is
  out), made while one creature was out and no second unit existed yet, was taken by that creature's own egg
  sprite and not refused: finding no egg under the pointer it cleared the creature's selected tray and slot. The
  creature then had no name tag, was not saved, and when sent home its egg stayed on the list of eggs out, so it
  hatched again by itself.
- **Whose egg is out.** A unit's creature in its egg asks whether "an egg is out" of its own unit, by the unit's
  number. The second unit's creature enters its egg state while the unit is being made, before it is listed; asked
  by the length of the list, it took the first unit's egg for its own and made its own egg sprite wobble, which
  has no filmstrip before an egg is taken (a stop of the game one time in fifty at a second egg).
- **The destination point.** A creature that walks to a place (an exploration, the window event's corner, a fear
  point, the point above the funnel on its way home) puts the place on the Utility sprite of type 6 and then walks
  to that sprite's stored point, read again each update (`locomotion.js`). The original's one Cat has the one
  sprite. Each unit after the first has a hidden point of its own, answered by its lookup for type 6
  (`createOddballzUnitLookup`); the first keeps the stage's. With one point for all, any creature's next walk moved
  the place another was walking to: a creature sent home while others walked about did not arrive.
- **Voices.** Each creature has its own sound owner on the one device of three channels, so creatures cut each other
  off as a toy and the creature already do. The shelf's selected egg voice is kept for each unit
  (`selectEgg(code, unit)`); where two eggs name a recording alike, the lower unit's is found. The egg sprites
  share one sound owner.
- **The mixer's cache of samples.** The device keeps 40 loaded samples and finds one by the sound's number alone
  (`1018:1580`); whenever an owner takes another sound table every row loses its number (`1018:07b1`), so with the
  original's one Cat a number names one file among the creature's sounds. Several creatures have a table each, and
  one number names another file in each: 176 is `HK_EGGG2` for a Honker and `WA_EGGG1` for a Walret, so a Walret
  could sound the Honker's recording while that one lay in the cache. A row a creature's owner loaded now serves a
  creature's owner only when it holds the file asked for (`rowFiles` in `sound-admission.js`, `rowsByFile` set in
  `cat-sound.js`); a file two tables name alike is still one row for both. For one creature the rule changes
  nothing: a row's number is from its table as it is now, so its file is always the one asked for. The rows of the
  shelf's, the toys' and the Food owners' tables are found by number alone, as in the original, also where such a
  table and a creature's give one number to two files.
- **The count of rows in use.** The original clears the device's count of cache rows in use (`DS:6a5c`) in the
  constructor of every sound owner (`1018:00b0`); it constructs them all at its start, when nothing sounds. A unit
  is made during play, with a sound owner for its creature and one for each of its eyes: cleared then, the count
  ran below zero as the rows were retired, and the limit of rows in use (more than 25, `1018:1580`) no longer held.
  Both `addCreatureUnit` and `world.copyToy` preserve the count while constructing new owners. The public
  Sno-Blaster replay takes a second launcher while the first shot is flying and checks the count against the
  occupied mixer rows after the new launcher and its projectile are constructed.

**Verified.** Every test passed; identity with the unchanged copy held (soak fingerprints, natural play
line for line); the one-creature speed gap closed to about 0.5% once the first unit became the world itself while
alone. One update in Node without drawing: 0.428 ms with one out, 0.603 ms with two, 1.177 ms with five.

### In the page

The page makes its playpen with the number its server gives it (`oddballzMostCreatures` in `app.js` reads
`"oddballzMaxCreatures"` from `/api/runtime-config`; ten when the server does not say), so **a player can take a
second egg while a creature is out, up to that number**. With 1 the playpen is the original's: the second egg is
refused and no unit is ever made. A playpen accepts at most eighty (`ODDBALLZ_UNITS_LIMIT` in `units.js`); the
Shelf's list of eggs out, five entries in the original, has as many as that. Tests and every other maker of a
world still get one unless they ask.

With many out:

- **The crate.** Copies of eggs give the crate as many eggs as are wanted; it gains a tray whenever its last one
  fills, and the Shelf's two tray buttons go round every tray, so each egg can be reached.
- **The title** names up to five creatures and, beyond that, the first four and how many more.
- **What grows faster than the number out, and what was done.** The room's lookup of a sprite by type searched the
  stage's list, which has four sprites more for each creature (itself, its egg, two eyes), and every creature asks
  many times an update: with several units the answer for a type is now kept after the first search (every type
  but the creatures', eggs' and eyes' has one sprite). Only a sprite that was found is kept, and everything kept
  is dropped whenever a sprite joins or leaves the stage's lists. Left as they are, each
  small beside a creature's own update: the stage's depth order (a pass over neighbours, more passes when many
  sprites moved), finding the unit of a sprite and whether a unit's egg is out (a scan of the units for each), a
  due notice's search for the nearest creature, and the exchange of loose eyes (pairs of creatures with that eye
  out).
- **Saving.** The page's checkpoint (every 60 seconds, and when the page is hidden or left) writes every creature's
  rows, with the option rows it saves, in one IndexedDB transaction: all of them are stored or none is
  ("One checkpoint, one transaction" under
  [what Oddballz keeps between visits](page-and-storage.md#what-oddballz-keeps-between-visits)). Each creature's save is
  still tracked by itself for the retry of a failed write and for an import that arrives meanwhile (`app.js`,
  `unfinished`); the saves of one checkpoint, and the failed ones tried again, are issued together. Before this
  each creature's rows had a transaction of their own, so a browser that closed part way kept some creatures' new
  rows beside the others' old ones. A close with eighty out was not tried in a browser.
- **Sound.** The original's stop of a sound owner stops every sample of the device (`1018:1f55`) and tells every
  owner's queue that its sounds are over. With one creature that is the creature's own voice and whatever toy
  sounds with it. While two or more creatures are out, a creature's stop (its script's stop verb, the hand's
  lift) ends only the samples that creature's owner started (`ownSamplesOnly` in `sound-queue.js`, set for a
  creature in `cat-sound.js`; the mixer's `stopSample`), and clears only its own queue's playing marks. The
  toys', the shelf's, the Food owners' and the Pop Box's stops stay device-wide, and so does a creature's while
  it is the only one out. The single Wave slot of a machine without mixing has one sound at a time and is not
  changed. The mixer still refuses an eighth sample, as the original does.
- **Not measured:** drawing, memory and phones with more than five out.
- **The Take All photo** is the creatures' common rectangle held to the stage (`renderOddballzGroupPhoto` in
  `camera.js`): with many out it is about the playpen and never larger. A creature or an egg partly past an edge
  is cut at the edge, and one wholly outside is not in the picture; before this it made the photo as much larger
  as it lay outside. The room for name tags is added above the heads afterwards, as in a photo of one. With
  nothing inside the stage the rectangle is left as it is. A photo of one creature is its own rectangle, as the
  original's.

- **The crate's tips.** Tip 9047 ("To play with other Oddballz, first drop this one in the funnel.", the original's
  string) and sound 85 still answer a press on an egg when the most are out: the sixth. Before that, where several
  are allowed, a press on the empty slot of an egg that is out says nothing (the original says 9047 there; it would
  not be true). The port has no text of its own that states the one-creature rule; the original's Help is unchanged.
- **Cleanup Playpen** does to every creature that is out what the original does to its one Cat: its script is
  cleared and it goes to the idle global state (5). It sends nobody home; the toys go back to the shelf as before.
- **The checkpoint.** The page's one call (`world.checkpointActiveCreature`: leaving, hiding, every 60 seconds)
  writes every unit's rows once a second unit exists: the same rows as for one (the sliders and dates of its
  tray/slot, the learned tables of its egg code, its coat). A later page finds every creature in its egg in the
  crate, and each hatches with its own age, coat and learning, as one does.
- **Title.** With one egg out, as before. With several: `oddballz.windowTitle.several`, "Oddballz Playpen: " and
  each one's Egg Info name, or its breed, in the order the eggs came out.
- **Name tags** for every named creature that is shown. **Egg Info** shows the live age of every egg that is out.
  **Restore Colors > Oddball** resets every unit's coat.
- **Camera.** The camera button photographs the creature the hand last took (stroked or lifted;
  `world.touchedCat`, kept by the pointer phase), else the first that came out. **Take Next Oddballz Photo** and
  **Take All Oddballz Photo** are live with two or more out (see the Photo window's table). The shutter's event 9
  goes to every creature out, whichever is in the picture: it is a sound and a flash in the room, and the original
  tells its one Cat on either branch (egg or creature).
- **Hand tips and touch.** When two coats overlap, the front creature claims the initial press (`10c0:25eb`).
  Only that creature receives the stroke and its learning reward from the later coat scan (`10e0:0000`).
  Releasing the button frees the hand for a fresh press. The tutorial tips follow the first creature that is out, else the first unit. Hatching another creature preserves the current tip and its timer. A unit still inside its shell yields the tutorial to the creature that has hatched. The touch
  long hold lifts whichever creature took the press.
- **Stage values** for the checks: `data-out` (each egg out as tray/slot:code) and `data-creatures` (each creature
  drawn as code:left,top,right,bottom) beside the first unit's `data-egg`, `data-creature` and `data-states`.
- **Left as it is:** the Pop Box panel's preview plays on the first unit's sound owner (it is only a channel; the
  first unit always exists). The kept playpen rows hold toys, the Switch and colours, no creature.

In a shared playpen, a Grub released on the floor stays there while another egg is returning. Its release handler (`1108:163b`) uses the Grub’s own position and the Shelf’s funnel bounds (`1150:2752`) to decide whether it enters funnel state 8 or normal release state 7.

When moving the Shelf interrupts a creature’s return, the creature remains in local state `0x25` while action 44 plays. Its out flag is already set and its descent has stopped. If another egg lands during this recovery, the egg can close the reopened funnel immediately. A Grub in state 8 likewise marks its interrupted descent at `1108:1ef6`. If the player holds another egg near the funnel to reopen it, finishing the Grub’s or creature’s recovery leaves the funnel open for that egg.

In a shared playpen, a returning egg (`1158:0608`), creature (local 0x25's leave), or Grub
(`1108:1ef6`) closes the Incubator funnel only when the last of them lands. Moving the Shelf can still close
the funnel during a return. For a loose egg still above the landing threshold, the next egg update restores
pickup and ordinary draw depth. The egg remains out in its original slot, so the player can catch it with the
right hand and carry it back to the tray (`1158:024a`, `1158:0608`). Snow and the ray meet the first loose egg they overlap,
whichever unit's (`hitEgg`), as they meet the first creature and the first loose eye of a side (`hitEyes`). The tray voices' state stays on the first unit's Cat,
which is always updated and is the one that does the shell's duties. `predictionSnapshot` in `script.js` is saved
and restored inside one call (`try`/`finally`), so one slot serves any number of creatures.

### Noticing each other

`web/oddballz/notice.js`, a port addition. The original has no creature
that knows of another: no event has a second creature as its source (`10e0:3aa5`), so no Brain row can answer one.
**Every trigger below is this port's; what the creature then does is the original's own.**

- **When.** Only with two or more creatures in play. Each creature that is out of its egg has two countdowns of
  its own. The next look is due after `wait` + 0..`spread`-1 updates (450 to 900: 13.5 to 27 seconds at 30 ms).
  The next walk is due after `walkWait` + 0..`walkSpread`-1 updates (2,400 to 4,800: 72 to 144 seconds), and its
  kind is drawn with it (`approach`: 50 of 100 come nearer, the rest back away). The numbers come from the
  module's own stream (kept on the world, started from the stage's seed without drawing from it). The countdowns
  run after the creatures' updates (`noticeOddballzCreatures`); a look or a walk that is due is taken at the first
  update the creature may take it, and its countdown starts again only then. The aim is a look about every 15 to
  30 seconds for a creature with another one in sight, and a walk now and then, with two creatures as with five.
  - A *look* is taken when the creature is in one of the `calm` global states, takes input, is shown, and is not
    in the hand. They are the states of a creature that is awake and on the floor with its mouth and eyes not at
    work: idling (5), the walk to a place for an action (7, the program's "moment"), lazy (9), snub (10), ignore
    (11), grooming (12), affectionate (13), love (14), the window event (20), singing (29), curious (36), scary
    (37) and training (41). Left out are hunting and eating, petting, rest and sleep, fear, carrying and playing
    with a toy, the egg and the funnel, the forms and the blind creature. A look only turns the head and eyes, and
    nothing of the game reads the look for a decision, so it is safe wherever the head is not at work.
  - A *walk* (come nearer, back away) is taken from the `walk` states when the creature has nothing in its mouth
    and is not in the air or on an edge of an exploration (`climbing`), and also where idle chooses what to do
    next (`10b8:18a8`: `stepOddballzIdle` in `idle.js` calls `takeOddballzNoticeAtIdle` before `chooseIdle`). The
    walk states are the calm states without love (the way to a favourite Grub, which the food poll would take up
    again at once), the window event itself and training. The creature goes to global state 20, as it does for a
    window event. A walk that is due waits for such a moment for as long as it takes; it never turns into a look.
    Global 20's own entry then either walks to a corner it picks at random or stays, by its roll against Energy.
    A creature sent there by this rule walks whatever that roll said: the walk is started again as the entry
    starts it (the point, then local state 24, whose entry puts the creature's destination point there), with the
    point for the creature noticed. The roll stays the entry's own for a creature that goes to global 20 by
    itself. Before this, a walk kept the corner the entry had picked at random, because the destination point
    was already placed when the port set its own, and eight of eleven attempts in a run ended at the roll.
  - In every case another creature that is shown and out of its egg must have its stored point within `range`
    (900 stage pixels, most of a playpen: a look reaches across the room); for a walk within `walkRange` (700).
    It notices the nearest such creature; with none in range it stays due.
  - Earlier rules did too little, and the measurements are why the numbers are what they are. One update in 600
    asking for the idle state at its end: no look in 20,000 updates with two out. Looks only in idle, lazy and the
    window event, walks only at idle's choice: 9 looks and no walk (two out, 20,000 updates), 12 and none (five
    out, 5,000). A creature is seldom in those three states at the end of an update: it is mostly on its way
    somewhere. With the thirteen calm states and a range of 420: 35 looks and no walk with two out, 30 looks and 4
    walks with five. Two creatures spent 10,138 of their due updates farther apart than 420, and the patience of
    a walk then counted from the moment it was due, so it had run out before the two were near again. With a
    range of 900 and one countdown whose notice was a walk 30 times in 100 and became a look after 450 updates of
    waiting: 42 looks, 4 walks tried and 1 walked with two out. A walk seldom found one of its three states in
    time, and global 20's roll against Energy kept three of the four where they were. Hence a countdown of its
    own for the walk, which waits, more states it may leave, and the early retry.
- **What.** A look only looks; a walk also comes nearer or backs away.
  - *Look*: the head tracking every look uses (`lookAtOddballzSprite`, rate 3000 as for a toy): the creature's
    look sprite is the other creature, whose stored point the script engine follows each update until the
    creature's own script looks elsewhere.
  - *Back away*: global state 20 (`10e8:1b00`), which the creature also enters by itself. That state's own entry
    decides (its roll against slider 1, from the stage's stream) whether it walks to a stalking point or stays and
    looks around. When it walks, the point is `selectOddballzStalkingPoint` for the other creature: the corner of
    the stage across from it.
  - *Come nearer*: the same, with that point mirrored to the corner on the other creature's side.
- **Never.** The other creature is never the creature's target: `cat.targetType` is not set and nothing is
  attached or requested. **No sprite type answers with another creature**: the two routines are handed the
  creature itself (`lookAtOddballzSprite`'s resolver, the stalking point's lookup), so none of the scans over the
  sprite types (the idle scan `1180:17f2`, the toys' scans) can meet it and no path that ends in the mouth (attack,
  eat, wrestle, carry) can reach it. An earlier version answered type 33 with the noticed creature from the unit's
  lookup; with nobody noticed it answered nothing and the idle scan failed, so the type was taken out again.
- **Let go.** `cat.noticed` (whom the creature last looked at) and its look sprite are cleared in
  `noticeOddballzCreatures` when either of the two is back in its egg or no longer shown. The creature's own
  script takes the head back whenever it looks elsewhere, as after any look.
- The numbers are `ODDBALLZ_NOTICE` in the module. With one creature out nothing is drawn and nothing runs: the
  frame calls the module only with two or more in play, and idle's hook answers at once for a world that is no
  unit's view. The stage's random stream is drawn only by what global state 20 and the stalking point themselves
  draw, as when the creature goes there by itself, so a playpen with several out does differ from one without
  noticing; a playpen with one creature does not.

### OddLove with several out

**The original.** Each LNZ names a breed as its OddLove (`[OddLove Breed Name]`): Honker and Quadrapus name each
other, Dynaroo and Modvark each other, Grinnz names Modvark, Zott Jester, Lips (breed "Lipsoid") Walret, Walret
"Lips" (which is no breed's name), and 102, Jester, Norvil, Skorch and Snowbo each name their own breed. It is read
in two places. At a creature's load (`1118:217f`): is an egg of that breed installed in any tray; if not, event 172
every 3,360 updates. At a hatch (`10d8:0626`): if that breed is the breed of the creature that was out before this
one, and this one is older than 17, event 171. The meeting is one after the other, never side by side.

**Added** (`oddballzOddLove` in `units.js`, called at the same place of the hatch; a creature of the same type
counts as the love, so that two of one breed are not strangers to each other). When a creature finishes hatching and others are out (shown, out of their eggs):

- it has event 171, on the original's age condition, if one of them is of its OddLove breed **or of its own
  breed**, as well as when the previous creature was;
- each of them whose OddLove breed is the newcomer's breed, or who is of the newcomer's breed, and who is older
  than 17, has event 171 too.

The installed-partner test and event 172 are unchanged. With one creature out nothing changes. Two of one breed
are out together when one of them is a copy of the egg (next section).

### Egg copies

`web/oddballz/egg-copies.js`, a port addition. **The original has one egg of a type**: an egg is
an installed file whose tray and slot are its own TAG's. Here a type may have several eggs: the installed one and
copies of it. A type has no limit of its own, and the crate gains a tray whenever its last one fills. The saved
list holds at most 400 copies in all (`ODDBALLZ_EGG_COPIES_MOST`): a backup carries 4,096 saved rows, and a copy
that has been played keeps about ten.

**What a copy is.** A row of the crate that is its type's egg (the same code, so the same creature, voice, Brain
tables and pictures) with three fields more: its own `tray` and `slot`, its `key` (`HK~1` for the first copy of
`HK`) and its number `copy`. It takes the first free slot after the last installed egg, slot by slot and then tray by
tray (`oddballzEggCopySlot`); with the shipped eggs that is tray 2, slot 2. The Shelf, the tray buttons, the funnel
and the units need nothing new: they go by tray and slot, and the tray count is the highest tray plus one as before.

**What is saved for it, and where.**

| Kept | Row | For a copy |
| --- | --- | --- |
| The slot's values (age, sliders, visit date, First Time) | `slider/<tray>/<slot>` | its own slot, as for every egg |
| The name | `egg-name/<tray>/<slot>` | its own slot |
| What it learned | `brain/<code>` | `brain/<key>` |
| Its coat, and the coat of each form | `paint/<code>`, `paint/<code>/<form>` | `paint/<key>`, `paint/<key>/<form>` |
| Egg Info notes | `egg-notes/eggz/<code>` | `egg-notes/eggz/<key>` |
| The list of copies | none | `toy/203`: one text, `HK~1@2/2,HK~2@2/3` (code, number, tray, slot from 1) |

A copy starts as a fresh egg: making it writes the list and takes out any row under its slot and key in the same
transaction (`writeEggCopies` in `storage.js`), and deleting it does the same, so nothing of an earlier copy in
that slot can come back. It is not announced as a newly installed egg (row 137 is not read for it), and a form's
coat that an older build saved under the form's name alone is not taken for it.

**A player who never copies an egg** has no `toy/203` row, and for that player nothing is read or written
differently. How that was made sure, change by change:

- `world.js bindCreature`: the name the learned file and the coats go by is `the crate row's key ?? the egg's
  code`. An installed egg's row has no `key`, so each of the five places that used the code gets the code:
  `selectBrainEgg(code, key)`, `paintStem` at a load, at an age change (`refreshCatAgeModel` compares the creature's
  code with the loaded code and otherwise keeps the creature's code, as before) and at a form change, and the
  defaults remembered for the save's comparison.
- `storage.js`: the read accepts `toy/203` only as a text of that form; no other row's reading changed. The one new
  write, `writeEggCopies`, is called only by Copy Egg and by a copy's Delete. `writeCreatureProfile`,
  `importEggProfile`, `writeEggInfo` and `writeToyOptions` are untouched.
- `backup.js`: `toy/203` is valid only as that text (a number there is still refused, as
  `oddballz-kept-playpen.test.mjs` asks); every other row's check is as it was. The copies' other rows already
  were valid names.
- `egg-info.js`, `egg-info-page.js`, `egg-profile-page.js`, `cat-sound.js`: each new branch asks for a row's
  `key` and does nothing without one.
- `tests/oddballz/oddballz-egg-copies.test.mjs` holds a player without copies to it: the eggs, the rows written by
  a visit and Egg Info's pages are the same before and after, and a copy made beside an installed egg that has
  rows leaves those rows equal row for row.

**Start.** `addOddballzEggCopies(scene)` runs in `app.js` after the saved rows are read and before the playpen is
made: each listed copy whose type is installed and whose slot and key are free
is added after the installed eggs. A listed copy this game cannot hold stays in the list, is not shown, and keeps
its slot taken for new copies. A stored value that is not such a list is not read (named in the console, left as it
is) and Copy Egg is then refused, so it is never written over.

**Copy and Delete.** File > Local Files > Egg Profiles (the shared window, `local-files-page.js`). **Copy Egg** is
the game's own button at the toolbar's other end (the shared window's `tool` hook, made with the shared
`classicPushButton`): it copies the egg chosen in the list, whether the game's own or a copy, and the new egg lies
in the crate at once while the game runs on. Pressed with no egg chosen it says where to choose one. **Delete** is
enabled for a copy alone and asks first; the game's own eggs cannot be deleted. A copy is listed as
`Honker (copy 1)`, or with its creature's name `"Bo" the Honker (copy 2)`.

| Refusal | When |
| --- | --- |
| `copy-full` | the saved list holds its 400 copies |
| `copy-out` | Delete while the copy or its creature is out of the tray |
| `copy-changed` | the stored list is not the one this page read: another tab changed the eggs |
| `copy-unavailable` | the session cannot save |
| `copy-save` | the write failed |
| `copy-stock` | Delete asked for an installed egg (the button and the Delete key do not offer it) |

A deleted copy leaves the crate before the write is asked for, so it cannot be taken out meanwhile, and is put back
when nothing was written. A save of that copy that had failed and waits for a retry is given up
(`scene.writeEggCopies` in `app.js`). A crate that shows a tray the copies alone made goes back to the last tray.

**Egg Info.** A copy has a page of its own after the eggs' pages: its type's page with the copy's name, age and
notes. Egg Info opens on it when the copy is the first egg out, and the name prompt's Get Info button opens it.
The portrait is the type's.

**Backup.** A backup holds rows by name, so it carries `toy/203` and every row of a copy with no change to its
format; a restore replaces all rows, so a backup made before any copy restores a crate without copies. A backup
with copies is refused by an earlier build, which does not know `toy/203`.

**Not done.** A copy cannot be made of a fan-made egg file (there is no such folder yet). Two tabs are kept apart
by the refusal above, not merged. The number of a deleted copy is given out again.

**Not established.** The photo of several creatures is drawn only in a browser (the Node fixture's scene has no
drawing colours). Whether any existing browser step relied on a second egg being refused was searched for by text
only (none found). Phone speed with several out is unmeasured. The Copy Egg button's place in the toolbar on a
phone-width window is unseen. What was run, and when, is in [Testing and fidelity validation](../testing/README.md).

### Copies of the Shelf's toys

`web/oddballz/toy-copies.js`, a port addition: the Shelf hands a toy out again while that toy is out, as Petz 5's
Case does. It works in a playpen made with the world option `toyCopies`, which the page asks for when it starts
its playpen (`toyCopies: true` at the page's own start in `app.js`; `mountOddballzPlaypen` and every other maker of
a world have it off unless they ask). Without the option, and until a copy is made, a playpen's toys are one of
each and run as they did.

**The original and Petz 5.** In Oddballz each toy of the Shelf is one sprite, made with the stage (`11a0:1bbb`) and
found by its type (`1080:17dc`); taken out, it leaves its slot empty until it is put back. Petz 5's Case hands out
a new toy at every press on a row (`Sprite_Case::RunClicks` `4e17a0`, inventory part `4e1952..4e1ae7`: the cell's
own timer is the only condition, no number of toys is compared), and that cell gives nothing for 14 updates
(0.7 s), its icon not drawn meanwhile. A toy put back in the Case is deleted (`4e2560`). Petz 5 has no limit per
toy, per room or in all: its only bound is the 65,536 sprite numbers of `GetUniqueID` (`4ac930`).

**The rule here.**

- A slot whose toy is out shows the toy again and a press on it makes another sprite of the type, a copy. There is
  no number a player is told. A copy is never unmade: put back in the Shelf it lies in the slot and is the next one
  taken, and Cleanup Playpen puts every one away.
- After a toy leaves its slot the slot gives nothing and is drawn empty for `ODDBALLZ_TOY_WAIT` updates (23 of
  30 ms: Petz 5's 0.7 s), also when that toy was put back meanwhile.
- One ceiling stands in for Petz 5's sprite numbers: a playpen has at most `ODDBALLZ_TOYS_MOST` (80) toy sprites,
  the stage's ten among them. It is held against sprites made, not toys out, because a spare lying in its slot is
  taken without a check. At the ceiling a slot whose toy is out shows nothing, without a sound or a tip.
- Copies are handed out of the ten toys that leave the Shelf (`ODDBALLZ_COPY_SLOTS`): Transformer, Seismo-Ball,
  Gravitron, Atomic Ball, Pop Box, Robo Pogo, Sno-Blaster, Liqui-Food, Locopop and Flavorizer. The Grub Jar (with
  its three Grubz), the Light Switch, the colour picker and the camera are the Shelf's and stay one.
- **Each copy fires its own shot.** The original has one ray, one Snow and one Quark (types 27, 29 and 28) for
  its one Transformer, Sno-Blaster and Atomic Ball, and their routines allow one in flight: a shot while a ray
  flies is the empty click (`1140:1118`), a launch while the Snow flies does nothing (`1140:279e`), a burst while
  the Quark shows has none (`1140:15cf`). That rule stays for each toy by itself, and each copy of the three toys
  has a ray, Snow or Quark of its own, made with the copy as the stage makes the first (`world.makeToy`,
  `world.companions`); the stage's own is the first toy's. So two Transformers fire at once, two Sno-Blasters each
  throw a snowball and two Atomic Balls each flash at their own place. Each ray and Snow meets what it overlaps
  by its own record (creature, loose egg, loose eye, toy copy). Hits from all launchers count toward the struck
  creature's repeated-spray reaction. Each creature's periodic update (`10e0:0fb9`) ages only its own hits, and
  leaving Sprayed (`1180:0e40`) sends event 149 only after two hits on that creature. The first creature keeps
  the original stage Snow counter (`+7fc5`). These sprites are not toys: they are not counted in
  the ceiling (a toy has at most one), not kept between visits (a start finds every one at rest, also the one of
  a toy left out), and one in flight at Cleanup Playpen or when its toy is put away ends its flight as the one
  always did. A page left with a shot in flight loses that shot.
- Every copy of the Flavorizer drips the one colour the Shelf's colour list chose, every Liqui-Food has the Shelf's
  one flavor and every Locopop the Shelf's one Locopop colour; a copy takes it when it is made. The list itself is
  the Shelf's and one, so the wheel that turns it is not concerned.
- A copy of the Locopop is a ball model with a script sprite of its own, whose set-up draws 150 random numbers
  (`1068:10d0`) when the copy is made, and so does the Snow made with a copy of the Sno-Blaster; a Pop Box's draws
  two or three (`1158:5a42`); the other toys' draw none. A
  seeded playpen therefore runs on a different stream from the making of such a copy on, and never before it.
- A Locopop held by the player turns toward the Cat using its own rotation and tilt controllers, as the receiver at
  `1158:b925` and `1158:b942` does. A second Locopop carried by the Cat keeps its own orientation while the player
  moves the toy in their hand.
- Toys left out are kept as before in row `toy/201`, which lists every sprite out; a start makes a copy for a
  second entry of a type. A build without copies stands the first of each type, as it always read the row.

**How it is built.**

- `world.toys` lists the sprites of each toy type that leaves the Shelf (types 16 to 25: `ODDBALLZ_TOY_TYPES`),
  the first made first, and `world.makeToy(type)` makes one: the type's own constructor, then the stage's list
  (`stage-contents.js`). The stage's set-up makes the first sprite of each type through it, at the place and in the
  order it always had, so the random numbers drawn are the same. A sprite made after the first is a copy and
  carries its number (`toy.copy`); the first carries none. The Grub Jar, the Light Switch and the colour picker are
  not listed.
- The world option `toyCopies` (off unless a world is made with it), `world.copiedToys` (the copies made),
  `world.toyWaits` (each slot's wait) and `world.copyToy(type, rect)`, which makes a copy lying in its slot.
- The frame (`world.js`). The waits run down once an update. After the pointer's handling, which goes front to
  back, a left press that no sprite took on the slot of a toy with no sprite lying there, its wait over, makes a
  copy and gives it to the hand in the same update (`offerToyCopy`); a creature standing before the Shelf keeps
  its press. A toy's pointer handling, update and drawing ask "the handle's
  sprite or a copy of it" (`oddballzToyOf`) and run for every sprite of the type (`eachToy`).
- **Three meanings of "the toy of type n".** A toy's own routine is given its sprite. The room (the Shelf, the
  scans of the Gravitron, the Atomic Ball, the Seismo-Ball's drop and the Flavorizer, what the ray or the Snow
  hits) means every sprite of the type, and its plain lookup answers the first made. A creature means one of them,
  through its own lookup (below); none of the creature's routines was changed for it.
- The first copy gives the first creature its own view (`world.splitFirstUnit`), as a second creature does, so
  that the room's lookup and the creature's are two. One creature behind a view plays as one that is the world
  itself, update for update (`tests/oddballz/oddballz-units-view-identity.test.mjs`).
- A creature holds a sprite, not only a type: `cat.attachedSprite` is set and cleared with `cat.attachedType`
  (`cat-attachment.js`). Who holds a toy (`oddballzHolds`) goes by that sprite where the attach's sprite is known,
  and by the type word otherwise; what a creature holds is drawn through that creature's own lookup.
- The scans over sprite types (`oddballzOfType`) answer every sprite of a toy type that has copies.
- A creature's lookup (`createOddballzUnitLookup`) answers a toy type that has copies with that creature's toy
  (`oddballzToyFor`): the one it holds or has swallowed; else the one it has in mind while that one is out and no
  other creature's; else the nearest one that is out and no other creature's, which it then has in mind; else one
  at home in the Shelf; else the first made. A type of one sprite is the world's answer, as before.
- **Which copy a creature has in mind.** The creature's events name a toy by its type. An event that reaches a
  creature while a copy's update runs (`world.toyTurn`) comes from that copy, which is then the one in mind
  (`oddballzMindToy`, the event bound in `world.js`): a creature goes to the ball that was thrown, not to a nearer
  one at rest. A creature that holds a copy, or has swallowed the one in mind, keeps it in mind, because its
  routines look the toy up again by type after letting go.
- A toy that has copies stops only the samples it started itself (`ownSamplesOnly` in `sound-queue.js`, set for
  every sprite of the type when its first copy is made). The original's stop silences the whole device, which the
  one sprite of a type keeps.
- The Shelf's layout has `offer` beside `home`: which toy slots the picture shows a toy in (`oddballzToyOffer`).
  It is apart because `home` also drives the Food's cover.

**Several Pop Boxes, as several Music Boxes of Petz 5.** In Petz 5 each Music Box plays and stops its own song,
the one window is for the box whose button opened it and goes to another box when that one's button is pressed,
the box it leaves plays on, and Repeat is one setting for all
([Music Box Jukebox](../interface/music-box-jukebox.md#music-box-jukebox)). The Pop Box does the same:

- Each box has its own Head. The original has one Head sprite (type 37, `1140:16e5`), which borrows the one box's
  filmstrip; a copy's is made with it on the copy's filmstrip, and the box's routines and the creature's attach
  find it through the box (`oddballzLinkedOf`).
- Each box plays its own tune on its own sound owner and stops only that (above), so two tunes sound together and
  a box's start or stop cuts neither another box nor a creature's voice.
- The window is for the box that was clicked (`world.openPopBoxPanel(box)`, one control a box in
  `pop-box-jukebox.js`). A click on another box opens it for that box; a row of the box it leaves that was being
  heard is heard no longer; that box plays on. A click on the window's own box leaves it as it is.
- Repeat is the playpen's: a mode chosen in the window is every box's, and that of a box clicked later.
- The compact playpen replay takes a box from the Shelf, clicks it on the floor and chooses a different tune
  in the window. It checks the recording sent to the mixer, event 118 on Pause and the window closing when the
  player returns the box to the Shelf.
- The tune list, its ticks and Song Length were the playpen's already. Local Files refuses to rename or delete a
  song that any box is playing.
- The box's tune events carry no box (116 to 120), and a creature's singing ends on 118, "a tune stopped". Among
  several boxes, local 79 remembers the physical box the creature looks at when response 250 starts. Handling
  a different box can change the creature's next toy target while it sings. Only the singing box's stop reaches
  the creature while that box still plays. Outside that reaction, the same rule uses the current toy target.
  Once the relevant box is silent, any box's stop can reach the creature (`oddballzPopBoxTells`). A command from
  the window is its box's turn, like the box's update.

One Pop Box alone takes none of these paths: no head is linked, no turn is written, its stop is the original's and
Repeat is its record's.

**How "no change" is kept.** Each helper tests whether the type has more than one sprite and otherwise takes the
path the code had: the lookup by type, the comparison with the handle, the type word. The first sprites are the
objects they were. A world made without stage contents lists no toys and the helpers go by the sprite they are
given. With the option and no second sprite the playpen differs in two things only: a slot shows its toy again
while that toy is out (a picture), and a slot gives nothing for the 23 updates after a toy left it, also to a toy
that was put back meanwhile. A seeded run with the option in which no slot of a toy that is out is pressed equals
the run without it, update for update (`oddballz-units-view-identity.test.mjs`).

**Stage values for the checks** (`app.js`): `data-toys` (each toy standing in the playpen or in the hand as
type:x,y of its middle, a type's first sprite first), `data-toy-slots` (the Shelf's thirteen toy slots, 1 where the
picture shows a toy) and `data-pop-box` (the number of the Pop Box its window is for: 0 the stage's own, from 1 its
copies; nothing while the window is shut).

**Two faults of several creatures out, found and corrected with this.** A creature was refused its own eye while
another carried its own eye of that side (the attach compared types; `oddballzHolds` compares the sprite). An eye
in a later creature's mouth was drawn, in the playpen and in a photo, as the first creature's eye (what a creature
holds was looked up through the room; it is looked up as that creature does).

**Known limits.**

- *A creature acting on one copy without holding it turns to another copy that tells it something.* The creature's
  event queue holds event numbers only, and its target is a type word that stays set after it has done with a toy,
  so "is still busy with that copy" cannot be read from one place; a rule for it would be a guess that only play
  could settle. A creature that holds a copy, or has swallowed one, keeps to it.
- *Grubz, loose eyes and a Locopop's own script look toys up through the room* and meet the first sprite made of a
  type, not the nearest.
- *Two Gravitrons do not add their pulls*: each writes a target's one push, and the one updated later moves it.
- *The tune events carry no box*: beyond the rule for 118, a creature told of a tune by one box and of a head by
  another reacts to whichever told it last.
- *A slot is drawn empty and gives nothing during its wait even when its toy lies there again*, as Petz 5's cell.

**Not established.** The look of an offered slot (the Liqui-Food's behind its bars), many toys drawn at once and
their cost on a phone, and two tunes through speakers have not been seen or heard. The ray's hit on a copy, the
Gravitron's field over copies and the Seismo-Ball's drop on several Transformers, Robo Pogos and Sno-Blasters have
no test of their own. The checks are listed under
[long play with several out](testing/several-creatures.md#long-play-with-several-out).

### Robo Pogo riders

A hopping or held Robo Pogo checks which creature’s rectangle it actually touches. A small creature can stand closer to the toy’s centre while a larger creature touches it from farther away. In that case the larger creature receives the contact. A hopping Pogo tests the original 50-pixel near-miss area only after ruling out direct contact. A held, charged Pogo retains its contact cooldown. These tests follow Wind’s update at `1158:7d92`.

Each Robo Pogo accepts one rider. A creature claims that copy when it begins the jump and follows it through the ride. Other creatures can still approach it. Separate copies can carry riders at the same time. Picking up a Pogo ends its ride. A coat stroke, putting the toy away or returning the rider to its egg also frees that copy. Cleanup Playpen shelves it and clears the ride, so the same copy can be taken out and ridden again.

### Seismo-Ball riders and holders

Each Seismo-Ball supports one rider or one creature holding it. Other creatures can still chase it and react to its quake. A rider follows and rolls the same physical ball through the ride. The player can pick it up to end the ride, and after release it is available again. Two creatures can ride separate copies at the same time.

### Locopop feeding

Several creatures can approach a Locopop. One can start licking it, and that creature keeps the same copy when the player releases it onto the floor or picks it up again. A second creature can lick its own copy or wait for the first creature to finish. A snag releases its swing if the hand lets go of a pop the other creature is licking. When an approaching creature gives up, the active licker keeps the pop's depth and concealed balls until its own feeding ends.

### Liqui-Food feeding

Several creatures can approach one tube. The first to begin eating takes five units per bite from that copy until its feeding ends. Another creature can feed from its own tube or use the shared tube after the first creature stops. A creature cannot swallow a tube while another is feeding from it. The player can still move, drop and return the tube.

### Atomic Ball carrying and swallowing

Several creatures can chase the same Atomic Ball and react to its burst. One creature at a time can carry or swallow that copy, and two creatures can carry their own copies. A creature approaching an occupied ball can keep following it until release. In Fetch, the creature flings or returns the ball it picked up. After returning it to the hand, it watches that same copy for movement even if another copy became its preferred target.

### Gravitron carrying and swallowing

The field at `1158:3925` reaches both creatures and each loose toy copy in range during the same update. Fetch can approach a Gravitron another creature carries, then retry the pickup. The two swallowing paths (`10d0:0dcd` and `10c8:1abe`) check who holds that physical magnet when their script cue arrives. Each creature can swallow its own copy and record event 83. Detaching the paw preserves the identity of the magnet being swallowed, even when another magnet is closer.

### TODO — Toy use with several creatures

The compact Shelf uses the same per-toy constructors and slot wait as the full stage when toy copies are enabled.
It offers only toys installed in its bundle. A pointer replay takes two Seismo-Balls, leaves both on the floor,
then returns one and takes it from the Shelf again.

A second pointer replay takes two Sno-Blasters and fires them from different heights while the first shot is
still flying. Each Snow moves across its own part of the playpen, plays a launch recording and returns to Limbo.
The Brain maps ray events 64–66 to the Transformer and Snow events 148–150 to the Sno-Blaster (`10e0:3aa5`). When two copies fire, a creature now identifies the launcher of each impact even if it handled the other launcher more recently. The replay follows the hatchling’s target through both landings; a prepared browser run with overlapping launchers remains open.

Holding, wrestling and throwing remember the physical sprite taken in the grip. When another creature has claimed
that sprite before the throw cue (`10c8:1822`) or the interrupted release (`10c8:24b8`), both it and any free copy
stay where they are. A successful throw directs the creature's gaze to the sprite it launched.

Apply limits to each physical copy. Two creatures can use separate copies of the same toy at once.

A creature looking for a toy now passes over a Seismo-Ball or Robo Pogo being ridden, a tube being used for feeding,
and a Locopop being licked when a free copy is out. The attachment and Fetch pickup checks also honor those uses
when there is only one toy. Approaching the toy leaves it available until the ride, feeding or licking actually begins.

| Toy | Simultaneous use to support |
| --- | --- |
| Pop Box | Several can listen and dance to the same box. |
| Transformer | Keep the beam's contact and reaction rules. A creature reacting to the device does not reserve it. |
| Sno-Blaster | Keep the snowball's contact and reaction rules. Firing does not reserve the launcher for the target. |
| Flavorizer | Apply each contact to the creature touched. Being painted does not reserve the dropper. |

The fixed Shelf controls keep their own behavior. The Grub Jar can supply different Grubz, with one eater per
individual Grub. The Light Switch changes the whole room. The colour picker and camera are player controls.

When two boxes start songs in one update, each listener scores both events. The original Brain keeps the earlier event on equal priority (`10e0:2e6c..3063`), and singing looks toward its source (`1110:2b10`, response 250). Each queued toy event now keeps its physical copy through scoring. The two-box replay passed. The listener kept singing when the player paused the other box and stopped when the winning song ended. Simultaneous listeners in a prepared browser playpen remain unverified.

The eating action (`10c8:1abe`) checks the Grub when it starts, when the paw brings it to the mouth, and when
the swallow cue arrives. A creature whose target is already held by another creature or back in the Jar returns
to idle before hiding it or recording a bite. Releasing the Grub makes it available for the next mouth transfer.

Picking up a creature clears its Grub carry selector (`10e0:5f91`) while preserving the Grub attached to
another creature's mouth. The same ownership check applies when a previous carrier leaves its carrying
activity (`1198:0596`). This lets the other creature keep holding its Grub through either transition.

Test with two creatures competing for one copy and then using two copies. Check that dropping a toy, interrupting
an interaction, returning a creature to its egg, shelving the toy and using Cleanup Playpen all release it for the
next creature. A creature approaching a toy should never prevent another that reaches it first from using it.

## Bugs

- [Idle's scan stopped the game when sprite type 33 answered nothing](bugs/port/idle-scan-stopped-when-type-33-answered-nothing.md) (port): The scan read the holder of an empty answer.

Three focused funnel regressions passed for the voluntary jump, the Shelf redraw on return, and the sucked creature crossing the return threshold. The interrupted-return regression also followed the recovering creature through idle and confirmed that the other egg returned only its own slot.

A creature held away from another returning egg now continues its ordinary held animation. At the funnel approach boundary it can begin the original funnel struggle while the player is still holding it. The single-creature handler at 10e0:5e5d reads the shared funnel flag. In a multi-creature playpen the held response also uses that creature’s published point and the Shelf approach rectangle from 1150:2752, as its release already does. The authored fixture checks both sides of the inclusive right edge and the animation’s random draws.

The three held-creature funnel checks passed with authored actions. A Grub held across the room from a returning egg now also keeps its ordinary held action (4) and optional layer (21). Carrying the Grub back into the approach area restores action 40 and its chance of a funnel sound (147–150). The choices come from primary state 6 at 1108:163b. Checking the Grub’s position against 1150:2752 extends those choices to a shared playpen. The regression uses generated Food resources and observes sound requests. Browser animation and audible playback have not been compared with the installed game.

Restore Colors > Oddball applies Ballz +88 (1030:7756) to each body: it copies the backed-up model colours, clears the per-ball paint flags and marks the coat dirty (+df8 = 0). Returning to the egg invokes +8 (1030:63d7), which saves eligible paint rows and marks the saved coat prepared (+dfa = 1). The authored single-egg test passed for a new stroke made after an earlier coat save. Slider rows belong to the tray and slot, while coats and learned tables belong to the egg key. With browser storage unavailable, these three maps now last for the whole playpen session: another unit can recall an egg with its own age and paint after the former unit takes out a different egg. An authored two-creature regression uses three slots to force this handoff. This fallback lasts until the page closes.

On first visiting an egg without a coat file, the rebuilt model supplies the original colours. The Ballz owner is reused. Its per-ball paint words at +1224 survive that visit: 1030:6772 clears +dfa before checking for a file and reads the colour/flag rows only if a file exists. The explicit Restore Colors operation at 1030:7756 clears all 700 bytes at +1224. The three-slot fixture distinguishes the fresh sibling's visible colour from that retained word. Browser visual comparison remains outstanding.

The coordinator verified the two-hatchling handoff and both coat-save retry scenarios, with the creature shown and hidden. These were authored runtime checks.
