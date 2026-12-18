# Oddballz: several creatures checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about several Oddballz creatures out of their eggs together, a port addition described in
[several creatures out](../several-creatures-out.md): the units that give each creature its own state,
the rules between creatures, long play with many out, the page, noticing each other, egg copies, the eyes, voices
and the setting for the number of creatures.

Two requirements run through every section:

- **One creature out is the original game.** The code for several creatures runs only once a second unit exists.
  This is checked by comparison with a copy of the tree from before the addition: the thirteen fingerprints of
  `tests/oddballz/oddballz-soak.test.mjs` and the output of `tests/oddballz/oddballz-natural-play.test.mjs` are
  equal, line for line, and `tests/oddballz/oddballz-response-sweep.test.mjs` passes unchanged. The comparison held
  after every step for which a run is recorded; it is a manual comparison, not a tracked
  test.
- **No creature is another's target.** The original's sprite lookups have one creature. Every update of every long
  run checks that no creature has another as its target type (33), attachment, attach request, holder or script
  target.

All tests are Node tests. Those marked "assets" need `resources/oddballz` and skip without it; the others make
everything themselves. The [required suites](../../../tests/shared/required-component-suites.txt) include the
unit tests. The [component suites](../../../tests/shared/component-suites.txt) include the rules, play and page
files, where the asset cases skip in the asset-free build.

```powershell
node --test tests/oddballz/oddballz-units.test.mjs tests/oddballz/oddballz-units-rules.test.mjs
node --test tests/oddballz/oddballz-units-page.test.mjs tests/oddballz/oddballz-egg-copies.test.mjs tests/oddballz/oddballz-egg-copies-stage.test.mjs
node --test tests/oddballz/oddballz-sound-options.test.mjs tests/oddballz/oddballz-shelf-contents.test.mjs tests/oddballz/oddballz-frame-buffer.test.mjs
node --test tests/oddballz/oddballz-checkpoint-one-transaction.test.mjs tests/oddballz/oddballz-units-shared-parts.test.mjs tests/oddballz/oddballz-units-shared-parts-stage.test.mjs
node --test tests/oddballz/oddballz-units-play.test.mjs
python -m unittest tests.shared.test_game_chooser tests.petz.test_runtime_config
```

`oddballz-units-play.test.mjs` is slow; its cases with forty and eighty creatures run only with
`ODDBALLZ_UNITS_MANY=1` (minutes).

## Units

`tests/oddballz/oddballz-units.test.mjs` (no assets) covers `web/oddballz/units.js`:

- **Views.** A creature's routines receive the world through its unit's view. A view reads the world, passes on
  `held`, `grabWait` and `lightsOn`, holds its own unit's parts and, in the tests, throws on any other write: a
  `TypeError` "object is not extensible" in any Oddballz test names a world field that a creature routine writes
  and the view must forward. While one creature is alone the first unit is the world itself; its view is made with
  the second unit.
- **Telling creatures.** `tellOddballzCreatures`, `recordOddballzCreatures` and `oddballzCreatureFor` with a
  hand-made world, with two views and with a replaced `world.event`; the creature a toy concerns (in its mouth,
  carried, its eye, nearest shown) and a creature's own routine meaning itself; the scan over sprite types.
- **The frame.** `tickOddballzCat` alone or first in the frame (cue drawn, hand reset, event 15, grab wait counted,
  hand rested) and after the first (event 15 from the first one's answer and nothing of the shell's). A shelf-only
  playpen lists one unit, not enumerable, whose parts are the world's.
- **Eggs.** Whose egg is out, by the entry on the crate's list; a unit that is being made is not answered with the
  first unit's egg; the funnel stays open while a second thing falls.
- **Lookups.** A unit's lookup of its own eyes, meeting point and destination point; the eyes of another creature
  away; a creature in its egg found at its egg; an eye's creature found while its unit is out of play.
- **Sound.** Five creatures' sound owners on one device, the three channels taken in turn, each sounding its own
  egg's recording. On a recording mixer: of two creatures sounding, one stops, its sample ends and the other's plays
  on, and the shared word that tells every owner its sounds are over is not written; a stop with nothing of its own
  sounding ends nothing; with one creature out the stop ends every sample and writes the word, as the original's.
- **Numbers.** The default number of creatures (10), the page's bound (80), and the title for five, six and eight
  out.

## Rules between creatures

`tests/oddballz/oddballz-units-rules.test.mjs` (assets) runs on `tests/oddballz/oddballz-units-stage-fixture.mjs`:
the response sweep's scene with more eggs in the crate, eggs taken out and dropped by the pointer. The fixture's
`takeOutEgg` refuses a drop point near the funnel or on the shelf (an egg dropped there falls into the funnel and
goes home; on the fixture's stage the shelf stands at (922, 440) and the funnel's reach is x 922 to 1073, y 240 to
450), its hatch wait fails at once when the egg goes home, and a fixture failure prints the units made and in
play, each creature's states, each egg's holder and place, the crate's list, the funnel and the hand.

- **One or many.** One creature out plays 1,500 scheduled updates to the same fingerprint whether one or five are
  allowed. A second egg is refused when one is allowed, and comes out when five are, with each unit's own Cat, egg,
  Brain, shape words, shell pair and lookup. Playpens made for two and for seven let that many eggs out (six
  installed eggs and two copies on one tray), show every one of their slots empty on the Shelf, and refuse the next
  egg with tip 9047 and the refusal sound.
- **Toys and events.** Attach is refused for a toy the other creature has; the Atomic Ball taken off the shelf is
  told to both (event 99) and a fast metal ball over one creature is told to that one (event 74).
- **The hand.** A right press on two creatures standing on one spot lifts the one later in the stage's list.
- **Home.** Each creature sent home (request 1 of the egg state) reaches its own slot and leaves play, and its egg
  comes out again without a third unit being made.
- **A destination point for each creature.** In the original every walk to a place goes to the one Utility sprite
  of type 6, so with two creatures one walk moved the place the other was walking to. The two creatures' points are
  different sprites (the first's is the stage's, the second's is hidden and off the stage's list): the first
  creature is sent home by request while the second is put into the window event's walk every 60 updates, and must
  be in its egg within 6,000 updates with the second still out.
- **The eyes.** Two creatures have four different eye sprites on the stage's list and two meeting points. Both lose
  the left eye in one update, the eyes are put beside the other creature and are exchanged at the next update;
  every eye is back in a socket within 8,000 updates; one creature's eye laid on a creature that has both its own
  stays the loser's for 40 updates. `oddballz-units.test.mjs` covers the exchange of two loose eyes of one side and
  each case in which none is made (one creature's eye alone, less gain than the margin, another side, an eye in a
  mouth).
- **OddLove.** A Honker and a Quadrapus aged 30 by a kept row: when the Quadrapus hatches beside the Honker each has
  event 171 once and a Walret out with them none; with only Walret and Honker out nobody has it; the
  installed-partner word is as the original computes it.

## Noticing each other

The rules are in [noticing each other](../several-creatures-out.md#noticing-each-other)
(`web/oddballz/notice.js`, `idle.js`). Nothing of it runs with one creature out.

`oddballz-units-rules.test.mjs` keeps two creatures within range and makes one due for a look or for a walk by that
kind's own countdown, re-armed every 250 updates so that a walk never becomes a look by patience, then waits with a
bound of 3,000 and 4,000 updates for the rule to take it:

- a look is taken in a calm global state; the creature's look sprite is the other creature and its state is
  unchanged;
- backing away and coming nearer end their update in global 20 on the walk, with the far corner or the other's side
  as the point, and the creature's own destination point stands at that point (Energy is set so that global 20
  always walks);
- no sprite type answers with the other creature (idle's scan over every type, `1180:17f2`, reads the holder of
  what a lookup answers); a creature no longer shown is let
  go of; with one unit nothing is drawn from the random numbers.

`oddballz-units-play.test.mjs` prints, for each long run, the notices taken, the walks among them, how many went to
global 20 and stayed, and for the updates a creature spent due without taking its notice, how many had nobody in
range and how many were in a state that does not take it.

Recorded counts, each under the rule of its time; every change of the rule changes the fingerprints of
the several-out runs:

| Rule | Two out, 20,000 updates | Five out, 5,000 updates |
| --- | --- | --- |
| Notice at the end of an update, in the idle global state | none: a creature is almost never in that state then | |
| Look in three calm states, countdown 400 to 800, range 420 | 9 looks, no walk | 12 looks, no walk |
| Look in thirteen calm states, countdown 450 to 900 | 35 looks, no walk (10,138 due updates with nobody within 420, 4,917 in a state that does not take it) | 30 looks, 2 nearer, 2 away |
| Range 900 for a look, 700 for a walk | 42 looks, 4 walks tried, 1 walked (1,262 due updates out of range, 9,598 in a state that does not take it) | 25 looks, 3 walks |
| A walk's own countdown (2,400 to 4,800) and ten states it may leave | 45 looks, 3 walks, 8 more kept where they were by global 20's roll | |

The current rule lets a walk go without that roll. No run of it is recorded, so how often creatures now walk
towards or away from each other is not measured.

## Long play with several out

`tests/oddballz/oddballz-units-play.test.mjs` (assets, slow):

- two creatures for 20,000 updates of the soak's schedule, with the soak's validity check on each;
- two runs of 3,000 updates give one fingerprint;
- five out for 5,000 updates, then a sixth egg pressed: no unit takes it, tip 9047 and the refusal sound;
- ten and twenty eggs (the fixture's six installed ones and copies of them, on as many trays as they need) taken
  out one after the other, hatched and played for 600 updates: nobody is lost and every creature has one eye of
  each side;
- after every update of every run, `unitsProblem` of the fixture: a creature that is shown has its egg out and is
  not in its egg; a unit with an egg out has that egg selected; no two units have one egg; every egg on the crate's
  list is some unit's; a unit that is not in play has no egg out and no creature shown; no more creatures are shown
  than eggs are out.

The same runs also ask `toysProblem` of the fixture after every update, for
[copies of the Shelf's toys](../several-creatures-out.md#copies-of-the-shelfs-toys): each toy type that
leaves the Shelf lists its sprites and each is on the stage once; a playpen that hands out no copies has one sprite
a type, and one that does stays at its ceiling; a toy's holder is nothing, the Shelf, a Limbo or a creature; a toy a
creature holds is that creature's `attachedSprite`, is marked as held and is no other creature's; a toy that has
copies stops only its own sounds, and each of several Pop Boxes has a head on its own filmstrip. The tests of the
copies (asset cases skip without `resources/oddballz`):

- `oddballz-toy-copies.test.mjs`: the helpers of `web/oddballz/toy-copies.js`. With one sprite a type each answers
  what the sprite's type answered; the rule for a creature's toy among copies, on hand-made sprites; on the stock
  stage one sprite for each type, the handles, and, without the option, a press on the slot of a toy that is out
  making nothing.
- `oddballz-toy-copies-stage.test.mjs`: the slot's offer; the Snow among copies; with the option, the wait, the
  copy made at a press and given to the hand, the first creature's view, the kept row with two of a type, a copy
  put back and taken again, Cleanup; a start from such a row with and without the option; two creatures taking a
  Seismo-Ball each.
- `oddballz-units-view-identity.test.mjs` (slow): one seed and one schedule of pointer actions played three times
  for 6,000 updates, as the world itself, behind a view from the start and behind a view from update 1,500; the
  random state, the creature's state and every toy's place are equal at every update.
- `oddballz-pop-box-copies.test.mjs`: whom a box of several tells that a tune stopped; two boxes each starting and
  stopping their own tune, a command as its box's turn, Repeat for both; one box alone unchanged; a start with two
  kept Pop Boxes (own heads, own stops). One case of `oddballz-toy-options-page.test.mjs`: the window is for the
  box clicked and moves to another box.

Three stock checks in `oddballz-toy-copies-stage.test.mjs` passed. Two Transformers fire in one update and each ray
pushes the Seismo-Ball in its path. Two Sno-Blasters keep both snowballs in flight, and two Atomic Balls flash at
their own positions. A single Transformer uses the stage's single ray. Simultaneous rays are verified in the
stage test because the browser exposes no in-flight ray count.

A stock startup with two saved Locopops restores a separate model and script for each. The Pop Box panel follows
the box the player clicks. In the mixer, two boxes can play the same tune, and picking up one lets the other
box and a third sound owner continue playing. All three checks passed.

An install-free check in `oddballz-lollipop-geometry.test.mjs` takes a second Locopop from the floor and moves it
with the pointer while the Cat carries the first. It verifies that the held toy's aim changes and the carried
toy keeps its angles. The single-toy suckling-angle and alignment checks passed. A stock Walret replay also
passed through shelf pickup, held aim and approach, feeding event 98 and the first lick with the toy attached.

Install-free Locopop checks start the original approach and lick handlers with two Cats. They verify one licker per physical copy, the held-to-floor and floor-to-hand handoffs, a second creature abandoning its approach without changing the first creature's pop, and later use of the released copy. A separate test steps the native Cat dispatcher from a saved hanging contact and checks that the hand release leaves the occupied pop with its licker. Three stock Walret replays cover held feeding from events 88 and 98 and the held and floor lick sequence with the original flavour. These checks passed.

Install-free Liqui-Food checks start at bowl entry and run the real recurring bite cue. They verify five-unit decrements, the copy's flavour in the Brain record, and a second creature taking a bite once the first releases the tube. Two feeders can keep biting their separate copies when their preferred targets change. A separate check enters both whole-tube swallow handlers and verifies that even a queued swallow cue leaves the occupied tube's amount and appearance intact. With hunger set as a precondition, stock Walret takes a five-unit bite from a tube the player drops nearby. One stock replay ends feeding with a coat stroke and checks the claim clears. The other follows the same bite through a funnel save and same-day re-hatch. These checks passed.

Two stock Robo Pogo checks in `oddballz-toy-copies-stage.test.mjs` hatch Walret and Honker through the Shelf and take and release the toys through the pointer. The contention setup starts at saved walking contacts with discharged Pogos, so the checks exercise contact, jumping and landing after the creatures have chosen their activity. With one copy, the other creature can still follow it. The player's pickup ends the ride, release lets the waiting creature mount, and Cleanup shelves the same copy and frees it for a later mount. With two copies, both creatures land and follow their own copies even if their preferred target changes. The stock pickup check in `oddballz-world-native-startup.test.mjs` also verifies same-update dismount without petting. These checks passed.

The Seismo-Ball variants use the same stock playpen, public Shelf pickup and release, and saved walking contacts with stationary balls. They verify that a second creature cannot take a ridden ball in its paw, the player can end the ride immediately by picking up the ball, and release and Cleanup make that same copy available for a later mount. The two-copy case verifies both creatures land and follow their own ball after their preferred targets change. Install-free checks verify a walking creature can follow a ridden or held ball and that the native Fetch pickup cue retries before taking a ridden copy. Both stock variants, the one-creature stock ride, and the install-free checks passed.

Install-free Atomic Ball checks start at the pickup, swallow, fling and return handlers with two physical copies. They verify that the Fetch pickup cue retries an occupied ball, another creature can carry a free copy, and swallow cues preserve a ball held in another creature's mouth or stomach. The fling and swallow checks track which copy receives the effect after detachment. The return check changes the preferred copy after the release cue and verifies that Fetch records the released ball's coordinates and rolls only when that ball moves.

Stock Honker swallows a ball the player offers on the floor after response 173. Stock Walret takes a thrown ball in its mouth and returns it to the cursor at the hand contact checked during walking. The Walret replay sets Seriousness to 100 after pickup to select the hand return, then checks the release cue and saved ball position. Starting the same schedule with Seriousness already at 100 changed the preceding Grub response and left Walret without a mouth pickup. The stock pickup and hand-return replay and the stock Honker replay passed.

The original eight-toy and Pop Box runs matched all thirteen recorded soak fingerprints. The seeded comparison
in `oddballz-units-view-identity.test.mjs` checks that enabling copies leaves the update sequence unchanged when the
player takes no second toy. That comparison and the browser check below still need a current run.

**Browser.** `python -m tests.oddballz.check_browser_oddballz_playpen --include-food` has the scope "Toy copies",
on the page as it starts (the option on): a Seismo-Ball taken, its slot empty at once and offering again after the
wait (`data-toy-slots`); a second ball from the offering slot (`data-toys`); one put back and taken again; two Pop
Boxes, the window opened by a click on one and moved by a click on the other (`data-pop-box`); after 61 seconds
row `toy/201` holding two balls and two boxes, and a reload standing all four again. Not run when written.

It also prints the time of an update in Node, without drawing, as a diagnostic: 0.428 ms with one creature out,
0.603 ms with two and 1.177 ms with five on the development machine; the game has 30 ms for an update.
Drawing, memory and phones were not measured.

## The page

`tests/oddballz/oddballz-units-page.test.mjs` (assets):

- Cleanup with two out puts both in global 5, shelves a loose toy and leaves both out. (Entering the idle state can
  choose the next state at once, so the test reads the state machine's history for 5.)
- The checkpoint with two out writes a row for each with its own tray and slot, age (row 20), learned tables and
  coat stem; the leaving checkpoint writes both again; a second playpen made from those rows hatches each with its
  kept age and reads back its own learned tables and, when one was kept, its coat (the coat the creature wears is
  compared with the kept row).
- The title with two out, name tags for both, the camera subject (the first out, then the one lifted) and the touch
  hold.

`tests/oddballz/oddballz-checkpoint-one-transaction.test.mjs` (no assets) covers the checkpoint as one transaction
("One checkpoint, one transaction" under
[what Oddballz keeps between visits](../page-and-storage.md#what-oddballz-keeps-between-visits)). The
playpen is bound by the page's own `bindOddballzCreatureProfiles` to the real `storage.js` on a model of IndexedDB
made for it in the file: a transaction's puts are staged and reach the rows only when it commits, a store's
transactions run one after another in the order they were made, a put can be refused (which aborts the
transaction), and every transaction is noted with the rows it put and how it ended. A page that is torn down runs
no handler: it keeps a transaction only if that one asked for its commit and no earlier transaction of the store
is still open; one that did not ask never ends there, and it is lost with every transaction made after it.

- The page's order on a second visit with an unmoved Shelf: the date written at the hatch, then the page left while
  shown (or hidden) and torn down, its checkpoint being the creature, the Shelf's guarded row (the real
  `checkpointShelfPosition`) and an option row. The shared transaction is made first and committed, the age is
  stored with the date and the other rows, and the guarded row's own transaction is lost. On a version that made
  the shared transaction at its first write the whole checkpoint was lost here, as in the browser check's second
  phone visit (`tests/oddballz/check_browser_oddballz_playpen.py`, "Retail hatching and return").

- Five creatures out with the tray and the kept toys: one write transaction holding the fifteen creature rows and
  the two option rows on a shown page (merged through reads), one on a hidden page, and one on a page that is
  closed and torn down before any handler runs.
- The fourth creature's row refused: the transaction is aborted, every stored row is as it was, the failure is said
  once, and the next checkpoint writes all five; on a shown page and on a hidden one (where the retry needs the
  slot rows of the aborted transaction to be put again).
- The saves of a failed checkpoint tried again without a new checkpoint, as one transaction: when the page is shown
  again, and when a hidden page is frozen.
- Two unfinished saves of one slot (an older one that still owns the date, a newer one that took over the age)
  tried again together: both are in the stored row, when a shown page merges them through reads and when a hidden
  page puts them itself.
- One creature out through three checkpoints (a hatch, a change of age, coat, learning, tray and Shelf, then
  nothing changed), beside the same writes made a transaction each on a second origin: the same rows are put at
  each step and the stored rows are equal, on a shown and on a hidden page.
- Two tabs: another tab saved a newer coat, learned row, visit date and Shelf place; this tab's checkpoint of two
  creatures, in one transaction with its reads, keeps all four, stores its own changes, and put again puts nothing.
- A creature whose slot row cannot be read fails alone; the others of the checkpoint are stored.

The files that covered the checkpoint before are unchanged and must pass as they did:
`oddballz-creature-storage.test.mjs`, `oddballz-leave-checkpoint-storage.test.mjs`, `oddballz-shell.test.mjs`,
`oddballz-page-input.test.mjs`, `oddballz-kept-settings.test.mjs`, `oddballz-kept-playpen.test.mjs`,
`oddballz-grubz-kept.test.mjs`, `oddballz-load-hardening.test.mjs`, `oddballz-backup.test.mjs`,
`oddballz-egg-copies.test.mjs` and the storage cases of `oddballz-world-native-startup.test.mjs`. Not run when
written; a close with many creatures out was not tried in a browser.

`tests/oddballz/oddballz-photo-page.test.mjs`: with one out the page keeps the Take Next and Take All buttons
disabled; with two out, Take Next goes round the creatures, Take All takes all, Take Another repeats what is shown,
the camera button takes the creature the hand took, and both buttons are disabled again when one goes home.

`tests/oddballz/oddballz-shelf-contents.test.mjs`: of the list of eggs out, the Shelf's layout reads the original's
five entries while no more than five may be out, and every entry where more may.
`tests/oddballz/oddballz-frame-buffer.test.mjs`: the request for the creature limit is made at the press of the
start button and not waited for, so the bundle is opened in the press itself. The start reading the number
(`oddballzMostCreatures` in `app.js`, one call of the shared settings loader with a default) has no test of its own.

**Browser.** `python -m tests.oddballz.check_browser_oddballz_playpen --include-food` has the scope "Several
creatures out". Its server allows five creatures, which the sixth-egg step needs.

- Two creatures of different types out and hatched: both in `data-creatures`, inside the stage, the title naming
  both; the camera button, Take Next and Take All enabled, Take All's photo at least as large as the two rectangles
  together and Take Next's smaller.
- A reload with nothing out and the empty title; five eggs taken one after the other (`data-out` lists five), a
  press on a sixth leaves five, and the first two hatch again.
- The egg-copy steps of the next section.

The `oddballz` browser job runs the check with `--include-food`. No local run of this scope is recorded here.

## Egg copies

Described in [egg copies](../several-creatures-out.md#egg-copies) (`web/oddballz/egg-copies.js`).

- `tests/oddballz/oddballz-egg-copies.test.mjs` (no assets): the copy list and its rows. The browser is modelled by
  `tests/oddballz/oddballz-origin-storage-model.mjs` and bound by the page's own `bindOddballzCreatureProfiles`, so
  the list is written by the transaction the page uses. It makes thirteen copies of one type (the rest of tray 2,
  then tray 3) and meets the refusal of a saved list that holds its 400 copies, with nothing written; there is no
  limit per type.
- `tests/oddballz/oddballz-egg-copies-stage.test.mjs` (assets): an installed egg and copies of it on the stage (the
  scene's writers only record; the storage is the other file's). The fixture's `takeOutEgg` takes the crate row to
  press, for a type with several eggs. Its send-home asks again every 1,500 updates when the creature has gone on
  to something else, since a creature can give the way home up for a Grub or for affection.
- `tests/oddballz/oddballz-shell.test.mjs`: the Copy Egg button is the shared push button, so the list of imports
  from `web/shared` includes the shared dialog style.
- Browser, the same scope as above: Copy Egg in Local Files > Egg Profiles on an installed egg (Delete disabled for
  the game's own egg, the copy listed and chosen, its row in the database); after a reload both eggs of the type
  are taken out, the copy from the first free slot after the installed eggs (the tray turned with the crate's
  button), and both hatch; each is named on its own Egg Info page and the title has both names; General Options'
  Draw name tags on Oddballz box shows two tags (`data-tags` on the canvas) and none when unticked; after another reload the
  copy's slot rows are in the database, and Delete with its question removes the copy from the list and every row
  of it, the installed egg keeping its name.

### A creature must not come out of its egg by itself

Two faults gave a second creature of one type with no name tag and an egg missing from its tray. Both are covered
by `oddballz-egg-copies-stage.test.mjs`, which asks `unitsProblem` after every update, those inside its helpers
included.

- **A press beside the eggs.** One copy out with the other eggs in the crate, presses on the slot it left and on a
  slot no egg has, 2,000 updates of play, the way home, a second time out and the installed egg beside it.
- **A creature that hatched inside the crate.** Every unit in play was told of every egg, the first unit is in play
  also while its creature is home, and response 101 hatches a creature in its egg without asking whether that egg
  is out. Of the Brain's 198 common event rows only `0x28`, an egg let go, answers with response 101, at priority
  100, and no species table replaces that row. Two tests (the installed egg taken first; a copy taken first): three
  creatures of one type out, the first sent home, 3,000 updates, response 101 handed to the creature at home (it
  stays in its egg), a second one sent home and its egg taken out again (the creature at home hears of no egg), a
  different egg taken while one unit is free, with 2,000 updates after each.
- **The hand.** The same file carries a creature as the browser check does: right button down where the pointer
  reaches the pick-up square (local state 35), the pointer 40 right of the Shelf's corner and 80 above its top
  until the funnel is open, the button let go (local state 37), a press on the egg's empty slot during the fall;
  for a copy, the installed egg and the copy again. Letting go 5 pixels below the Shelf's top does not work for
  this: the hanging creature's stored point is then outside the funnel's reach, and the creature is dropped, not
  drawn in.

No run of these three is recorded; by reading, they fail on the code before the corrections.

## Voices with several out

"Mute Oddballz in their eggs" (`createOddballzNoCreatureMute` in `web/oddballz/app.js`) used to ask the first
creature alone: with the box ticked and the first creature back in its egg while others were out, every creature's
voice was silent until the first was out again.

- `tests/oddballz/oddballz-sound-options.test.mjs` (no assets): three creatures on the recording audio stand-in
  with the box ticked. Everyone in an egg is silenced; the first out, the others out, the first back in its egg, its
  egg out again and hatched, another home, one left and nobody left are each checked on the mixer's gain and, at
  the end, on the single Wave slot. It fails on the earlier code at "the first one back in its egg".
- `tests/oddballz/oddballz-egg-copies-stage.test.mjs` (assets): an installed egg and two copies of it, taken out by
  the pointer. At each step (original wobbling, hatched, both copies out, original sent home, taken out again,
  hatched, a copy sent home, Cleanup) it checks the box's answer for the playpen and, for every creature out, that
  its sound table is its type's and that the two take-out voices of that table open among the files the shelf
  serves. This second part passes with or without the correction: the game's own sound state was never wrong. The
  fixture has the eight tray-voice files of each egg and no shelf or toy recordings, so "the shelf and the toys
  still sound" is checked only as their sound tables being untouched.

## The sample cache, the photo of all, the eyes

Four faults of several creatures out, described in
[several creatures out](../several-creatures-out.md) (the mixer's cache of samples, the count of rows in
use, the Take All photo, the Snow and the ray among the eyes).

`tests/oddballz/oddballz-units-shared-parts.test.mjs` (no assets):

- **The sample cache.** A Honker and a Walret on the playpen's own sound (`createOddballzShelfSound`) with a
  recording mixer, each with its table, where number 13 is the egg's own recording and number 14 a shared one. The
  Honker sounds 13 and its sample lies in the cache; the Walret's 13 loads and sounds the Walret's file (on the
  earlier code it sounded the Honker's); each finds its own row again without a second load; the shared file is
  one row for both. One creature alone finds its sample by the number and loses it at a new table, as before. A
  toy's owner still finds a row by the number alone, whoever loaded it, and a creature finds a row the toy loaded.
- **The photo of all.** Two eggs out on a stage of 640 by 480 (an egg's photo is its filmstrip frame, so no
  creature drawing is needed): past two corners the photo is the stage's size and holds what lies inside; inside
  the stage it is the common rectangle as before; with nothing inside the stage it is not cut.
- **The Snow.** Two creatures with a pair of eyes each on a hand-made stage: the Snow meets the second creature's
  eye when that one lies under it, counts and throws that eye and tells every creature (150); of two eyes under it
  the first creature's is met, and an eye that has a holder is passed over; with one unit the lookup is the old one.

`tests/oddballz/oddballz-units-shared-parts-stage.test.mjs` (assets), stock playpens with two eggs out:

- **The count of rows in use.** With the count set to five, the second egg is pressed and its unit made: the count
  is still five and the unit has a sound owner of its own. (The fixture's output is silent, so no sound moves the
  count.)
- **The Snow and the ray.** Both creatures' left eyes are ejected (`ejectOddballzEye`); for each eye in turn the
  Snow laid over it meets, counts and throws it, and the ray fired along the top of the stage meets and throws it,
  the other creature's eye lying untouched. The earlier code met one of the two eyes only.

Not run when written. Not established: the sound of two kinds of creature through speakers, the look of a Take All
photo with a creature past an edge, and the Snow or the ray on a loose eye in a browser. A copy of a toy made
during play still clears the count of rows in use (not corrected, no test).

## The number of creatures

The setting is described in
[deployment settings](../../setup/deployment-settings.md#oddballz-creatures-out-at-once).

- `tests/shared/test_game_chooser.py`: `ODDBALLZ_MAX_CREATURES` read from a file and from the environment, its
  default, its bounds and each refused value; `/api/runtime-config` names the number with the chooser on and not
  with it off, and a bad value stops the start either way. `tests/petz/test_runtime_config.py` takes the key out
  before its comparison of configurations, as it does the chooser's.
- The Node cases for two, seven, ten and twenty creatures are in the sections above.

## Recorded runs and limits

Runs on Windows, after the steps up to the walk's own countdown, the eyes, the setting and copies
without a limit per type: the Python settings tests and the route test passed; the play tests passed, ten and
twenty out among them; the one-creature comparison held. Two unit tests failed on one error of the game (the second
unit's egg sprite made to wobble before it had a filmstrip), corrected since.

Not established:

- any run after the last corrections (the press beside the eggs, a unit's own egg, walks without the roll, a
  creature's own stop, the creature that hatched inside the crate);
- whether those two faults are the whole of what was seen in play;
- name tags, voices and noticing with several out on a real display, a phone, or over a long session in a browser;
- drawing cost and memory with many creatures out.

## Bugs

- [Idle's scan stopped the game when sprite type 33 answered nothing](../bugs/port/idle-scan-stopped-when-type-33-answered-nothing.md) (port): The scan read the holder of an empty answer.
