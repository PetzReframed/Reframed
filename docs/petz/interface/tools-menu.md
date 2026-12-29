# The Tools menu and the Breed window

[Documentation](../../README.md) | [Interface](README.md)

The port adds a Tools menu to the game's menu bar. **Tools > Breed...** opens two tabs. **Breed** makes kids
of two pets at once without a pregnancy. **Pregnancy** manages a litter already on the way.
This page describes the menu, the
window, which original routines make a kid, how a parent that is put away takes part without coming out, what the
tool writes that the original never does, and the deployment keys. What is verified is in [Breeding and family checks](../testing/breeding-and-family.md#the-breed-tool).

## The menu

Tools is a port addition: it has no menu behind it in the game's resources and its row sends the game's window
procedure nothing. It is on the main window's menu bar after Options (File, Options, Tools, Web, Help); when a
deployment hides Options it follows File, and without later menus it is last. Other windows' menu bars (the Editor,
the Intro) do not have it, and Oddballz has no Tools menu: the bar shows it only when at least one tool is available.

| Row | Command | Opens |
| --- | --- | --- |
| Breed... | 61208 | The Breed window |
| Pet Manager... | 61230 | Needs, growth, personality, relationships, health, pictures and records |
| Toy Case... | 61202 | Lock or unlock toys in the Carrying Case |
| Basic Petz Editor... | 61209 | The chooser of [the pet editor](pet-editor.md) |

The menu is made in `web/shared/browser-application-menu-platform.js` (`BROWSER_BREED_COMMAND`,
`BROWSER_PET_MANAGER_COMMAND`, `BROWSER_TOY_CASE_COMMAND`, `BROWSER_PET_EDITOR_COMMAND`). The page opens each window through the same request the Options windows use.

## Pet Manager

Choose **Tools > Pet Manager...** and select a pet. [Pet actions](menus.md#native-page-menus-go-to-and-options)
take effect immediately. The game keeps running. Use **File > Save Petz** to keep the changes.
Pets in the Carrying Case can have their neglect reset without coming out. Use [File Manager](../../interface/local-files.md#file--file-manager)
for **Neglect...** and **Move to Petz**.

### Affinity and relationships

Bring two pets out of the Case. Choose **Pet** and **Other Pet** to see how the first pet feels about the second.
**Both Directions** applies the next change to both pets. The list omits pets with a shared litter identity
until the game assigns each sibling its own identifier.

- **Set Affinity** sets the 0 to 100 score the personality system reads. The neutral score is 50.
  The game averages learned values for the other pet's identity and sprite type. Pet Manager shifts
  those values together within their bounds, using the ordinary learning category for a new entry.
- **Set Relationship** writes Enemy, Neutral or Buddy through the [social pair writer](../../../web/petz/native-personality-pair-writing.js).
  It clears the active temporary stage for the selected direction. It leaves the numeric score alone.
  See [Affinity Goals](../pets/affinity.md) for how these relationships affect social behaviour.

The ordinary pet save includes both records. The game can still change them through play.

## Toy Case

Choose **Tools > Toy Case...** to manage which toys the Carrying Case offers.

**Always unlock all Toyz** starts checked, including in saves without a stored
preference. While checked, the [Case loader](../../../web/petz/native-case-options.js)
adds every eligible supported toy to the live Case shelves without writing those
extra toys into `Case NameInfo` or clearing saved `Case Toy Locks`. Because every
enabled toy is already unlocked, the individual **Toy** selector, **Unlock** / **Lock**,
**Unlock All**, **Lock All** and **Always keep default Toyz unlocked** controls are
greyed out, and direct calls to those actions are refused. Clear the box to reload
the Case with your saved toy list and locks (starter toys on a fresh save, or your
previously unlocked toys and locks on an existing save). File Manager can still turn
any toy off.

When **Always unlock all Toyz** is cleared, select a toy from the list. It shows the
toy's name and whether it is locked, unlocked or off in File Manager. **Lock** removes
it from the Case shelves and search results. It leaves copies already in a room alone.
**Unlock** offers it again. **Unlock All** adds missing toys and clears locks.
**Lock All** hides every toy that can be locked. Both buttons leave toys turned off
in File Manager alone. **Refresh** keeps the selection if the toy is still present.

**Always keep default Toyz unlocked** starts checked, including in saves without
a stored preference. The game uses the [starter list](../../../web/petz/native-case-options.js)
for Catz, Dogz or both. While checked (and **Always unlock all Toyz** is cleared),
**Lock** is unavailable for starter toys and **Lock All** skips them. Clear the box
to lock starter toys too. Checking it again unlocks them immediately. File Manager
can still turn them off.

[The inventory](../../../web/petz/browser-cheat-inventory.js) saves the two
checkboxes in **Always Unlock All Toyz** and **Keep Default Toyz Unlocked**, and one
bit per toy ID in **Case Toy Locks**. Toy IDs above 32767 use **Case Toy Locks 32768**
and **Case Toy Locks 49152** so each bitmap fits in a 2048-byte option. All share the
Case list's checkpoint. The [Case search](../../../web/petz/browser-case-search.js)
filters the same rows for drawing, scrolling and pickup, even when the search button
is hidden. The original Case list retains its ordering, thumbnail references and live
toy IDs.

## The Breed window

The window is a port panel like the Options windows ([how they look and behave](../../interface/page-and-windows.md)): centred in
the game area, movable by its title bar, drawn as a classic dialog, usable on a phone. It does not pause the game.
Only while Breed works does the game wait: the tool runs at the application's exclusive boundary, as a save and a
cheat do, because it calls native routines and writes pet files.

### Breed

| Control | What it does |
| --- | --- |
| First parent, Second parent | Two lists of the player's pets, out in the room or put away (a put-away pet is marked). The second list holds every other pet, the first one's kind first and then the other kinds (cats, dogs, pigs, bunnies). A pet that may not be the first one's partner ([Parents](#parents)) is greyed but can still be chosen. |
| Multiple male parents, Male parents | Ticked: **First parent** lists female pets and **Male parents** replaces **Second parent** with a checkbox list of male pets (the mother's kind first). Tick two or more fathers (up to 10) to split the requested kids evenly across them in order, with at least one kid per father. Unticked: one pair as above. |
| Mother line | Names the mother of the chosen pair (and the ticked fathers when **Multiple male parents** is on), and for two kinds the kind of the kids (hers) and whose looks they have: her family's, or both parents' while Mixed looks is in effect (the snapshot's `mixedLooks`), with parts from both for a dog and a pig while the Dogz with Pigz litter rule is in effect too (`partMixing`). For a pair that may not be parents it says instead which Behavior Options boxes to tick, or that the two can't have kids together; Breed then stays off. |
| Amount of kids | 1 to 10. |
| Set age to | Ticked: every kid gets this age (12 to 100). Unticked: 12. |
| Sex of all kids | Ticked: Male, Female, or Half and half. Unticked: the game draws each kid's sex. |
| Trim family tree | Ticked: Keep generations (0 to 20) or Keep none. Unticked: the whole tree. |
| Where the kids go | Put away (waiting in Pick A Pet), or Out in the room. |
| Breed | Makes the kids. The line below says what was made and where it went, or why nothing was. |

### Pregnancy

Bring the expectant pet out to play and select it in **Pet**. This list shows pets in the room and works
independently of the parent lists on the Breed tab. No partner is required.

The game checks whether a litter is due two days after conception (`57eb30`, PetzInfo `+5bb98`).
The controls use the existing pregnancy data in [browser-cheat-pets.js](../../../web/petz/browser-cheat-pets.js).

- **Speed Up Pregnancy** moves the conception time back by the interval in **Advance By**. Choose 1 hour,
  6 hours, 12 hours or 1 day. The game refuses a step that would make the litter due.
- **Finish Current Pregnancy** makes a complete unborn litter due, preserving its genomes and ownership.
  Normal play outside the Nursery starts delivery.
- **Stop Pregnancy** cancels a complete unborn litter before delivery. It releases the unborn LnZ aggregates,
  conception genome and ancestry, then clears the litter count, conception time and sex seed.

Use **File > Save Petz** to keep changes. [Swap Sex](menus.md#native-page-menus-go-to-and-options) in Pet Manager
also ends an existing pregnancy. See [deployment keys](#deployment-keys) for availability.

### Window controls

**Refresh** checks the pets and available space again on the Breed tab or updates the pregnancy details on the
Pregnancy tab. **Close**, the title-bar X and Escape close the window.
**Help** opens [The Breed Tool](../../../web/content/help/breed-tool.md) beside it.
The window reads `breed.*` and pregnancy labels under `cheats.*` from `web/content/ui-en.json`.
A refusal from the worker reaches the window as a code and the window shows the reason in the player's language.

## Parents

The parents are chosen from all of the player's pets: the ones out in the room and the ones put away in the Case.
A put-away parent stays put away and is not changed ([below](#a-parent-that-is-put-away)).

Which pairs can be parents follows the litter boxes of Behavior Options > Affinity Goals
([Affinity Goals](../pets/affinity.md#a-litter-of-two-kinds)), the rules in effect when the window reads the pets
(`world.nativeAffinityRules`). The tool decides by the pets' kinds and sexes
(`nativeAffinityLitterNeeds` in `web/petz/native-affinity-rules.js`, called by `pairing` in
`web/petz/browser-breed-tool.js`):

| The pair | Parents when |
| --- | --- |
| A female and a male of one kind | Always: two cats or two dogs, and two pigs or two bunnies while their animal is switched on ([Pigs and bunnies](../pets/pigs-and-bunnies.md)). |
| Two females, or two males, of one kind | That sex's litter rule is in effect for the kind: Female + female litter (or Male + male litter) on its tab, with the courtship and mating rules it needs. |
| A dog and a pig, a cat and a bunny | Their pair's litter rule is in effect (Dogz with Pigz litter, Catz with Bunnyz litter, with the mating rule it needs), and the pig's or the bunny's animal is on. |
| A dog and a cat, a dog and a bunny, a cat and a pig, a pig and a bunny | Their pair's litter rule is in effect with the two rules it needs (for a dog and a cat: Dogz with Catz courtship, Dogz with Catz mating and Dogz with Catz litter), and each pig or bunny of the pair has its animal on. |
| Two females, or two males, of two kinds | Both: that sex's litter rule on both kinds' tabs and the pair's litter rule. |
| A pig or a bunny while its animal is off | Never: it is no kind that breeds here, so it is not offered. |

Age and spaying are not looked at: a twelve-year-old and a neutered pet are accepted. The window's list greys a pet
the tool would refuse for the chosen first parent, and the line under the lists names the boxes not yet in effect, by
their labels and tabs (a box ticked while the box it needs is not counts as not in effect). The tool asks again when
Breed is pressed and refuses such a pair with a code the window says in its words: `needs` (the boxes to tick) or
`never`. The window takes the rules from each snapshot (opening, Refresh and every Breed), so a change in Behavior
Options shows the next time the window reads the pets: the two are windows of the same host, and opening one closes
the other.

For two kinds the mother carries the litter by the rule below, so the kids are of the mother's kind: Mate makes them
as a litter of two kinds in play ([A litter of two kinds](../pets/affinity.md#a-litter-of-two-kinds)), with the
mother's LnZ genes on both sides of the genome, the looks of the mother's family and some of the father's
personality. With Mixed looks in effect the kids take after both parents in their looks, as in play
([Mixed looks](../pets/affinity.md#mixed-looks)), and a dog's and a pig's kids take parts from both
([Dogz with Pigz: parts of both](../pets/affinity.md#dogz-with-pigz-parts-of-both)). After the stand-ins are made the tool compares the species values (+18c) of two pets of one kind, as
Mate does, and refuses them with `never` when they differ. For two kinds it leaves
that test to Mate, whose species test and gate for a pig or a bunny give way for the pair as they do in play.

Three kinds of roster pet are not offered or are refused. A dependent newborn that is put away is in its mother's
file, not in the Case. A pet still marked for its Petz II sex (the question the Case asks when it first comes out)
is not listed. A put-away pet that is pregnant or keeps a newborn litter in its file is refused: the game's own
load for a pet that stays in the Case leaves those in the Case too; taken out, it can be a parent.

**The mother** is the female when exactly one of the two is female; otherwise it is the first parent chosen. The
mother matters because the game keeps a pending litter in the mother's record and builds each child through her.
Two states of the would-be mother are refused, because the game keeps her litter in the very places the tool
needs: she is pregnant, or she is caring for a newborn litter.

## How a kid is made

A kid is made by the routines a natural litter passes through over two days and a growing up, called one after the
other (`web/petz/browser-breed-tool.js`):

| Step | Original routine | What it gives |
| --- | --- | --- |
| Conception | `PetSprite::Mate` 57f1b0 | The two gametes and the litter's genome, one `DoLnzMate` look for each child, the litter's ancestry record with both parents' trees. Kept as a pending litter in the mother's record. |
| Child | The child factory 57eb70, once for each child, as the delivery 4d1390 calls it | A new pet of the child's breed with a copy of the genome, its look, a free ID, a name, its row in the roster, its picture. |
| Independence | Two writes of 4d1590's branch for a child of the Juvenile age | The mother's child slot is cleared; the child's dependent byte (+5bbb2) is 0. |
| Put away | Pet +6c(1), the scene changes 4ce070, the pet's retirement 4d0220 | The picture is taken again and the kid is saved as its own pet file. |
| Out in the room | The Case's pet command through 4ce4b0, the runaway check 415900 and Case +2dc | The kid is taken out of the Case as the player takes a pet out. |

The mating routine is called with the tool's mother named (an option of `web/petz/native-pet-mating.js`). With it
the routine skips what belongs to a courtship and a lasting pregnancy: the tests of the pair's sexes, spaying and
maturity, the MATE entries in the two pets' interaction histories, the save of the pregnant mother and the count of
conceptions. Everything that makes the litter is unchanged.

One effect of the skipped save is needed and is kept. A newly mixed LnZ has no text. The save of the pregnant
mother gives each unborn child's two LnZ (adult and young) their text: the PetzInfo writer (4db450) writes every
unborn child through the LnZ aggregate writer 4c7580, whose LnZ writer 46f4d0 writes an LnZ without text with
46f580 into a stream the LnZ keeps (+8b4). The child factory's LnZ assignment 4c7450 copies that text into the
child. So the tool runs the aggregate writer for each unborn child, into an output that is thrown away; nothing of
the mother is written.

**Litters.** A litter of the original is 1 to 4. More kids are more litters of the same pair in one press: fours,
then the rest (10 is 4, 4 and 2). With **Multiple male parents** ticked, the requested count is divided evenly in
order across the checked fathers (`browserBreedFatherShares` in `web/petz/browser-breed-options.js`), and each
father's share is made in litters of up to 4 with the chosen female mother, so every kid gets that father's genome,
looks and family tree. As in the original, the kids of one litter share one copy of the litter's genome
and differ in looks and sex; kids of different litters come from different gametes.

**Names.** The factory names each child as it names a newborn: the breed's name and a number from 2, the first one
free among the pet files and the roster's names. The tool then gives the kid a name of its own list in its place
(port addition), by the two writes with which the birth notice names a newborn: DoBirthDialog 4129f0 writes the name
its dialog gives into the child's ancestry record (+8) and its roster row (LoadInfo +2), which the kid's file, its
Petz Profile and its name tag read. The naming dialog itself is not shown.

The list is `web/content/pet-names/kids-en.json`: 5,000 names for pets of every kind, none of them in the breeds'
lists of the adoption dice. A kid's name is drawn at random among the names of the list that none of the player's
pets has and that no other kid of the press got. The player's pets are the roster's names (66aa00, LoadInfo +2),
compared as the naming dialog's OK check 40e940 compares them, as the dice does
([Adoption name suggestions](../pets/adoption.md#adoption-name-suggestions)). The list is fetched once a session,
by the first press that passes the tool's checks, in the thread the game runs in, where the dice fetches its lists
(`createBrowserKidNames` in `web/petz/browser-pet-names.js`). If it cannot be loaded, or every name of it is taken,
the kid keeps the factory's name. A list that is not a JSON array of 1 to 65,536 names, each one word of 1 to 64
letters A to Z and in it once in any letter case, is not used: such a name is a valid pet file name, passes the
naming dialog's filter and fits the longest name a pet given to another player may have
([Rehoming](rehoming-and-sharing.md)). Every name of the supplied list is a word of 2 to 12 letters with a capital
first letter that the name check of shared pets lets pass.

**Random numbers.** The tool draws none of the game's numbers. Every draw of a litter is made by the game's
routines from the game's shared random stream, as in a natural mating and birth. The kids' names are drawn with the
browser's own randomness (`Math.random`), as the adoption dice's are, so they take nothing from that stream. A
put-away parent adds the draws of a pet's initialization, described with its stand-in below.

### What the tool writes itself

None of this is produced by the original in this order; a pet made here is a port tool's result.

- **The pair.** A female and a male of one kind; two of one sex, and two kinds, under Behavior Options' litter rules
  ([Parents](#parents)); a mother that need not be female.
- **Age.** The age trait is written through its own setter with the geometry reload, as Pet Manager's Set age
  does. Unticked, the age is 12: the Juvenile age (`GetJuvenileAge` 4db210) at which 4d1590 makes a child
  independent and which Adopt Now gives a new pet. The original has no pet of its own younger than that; a younger
  one is a newborn kept in its mother's file.
- **Sex.** The sex byte (+5bbb0), mirrored in the pet's ancestry record (+31) as 4d1590 does for every restored
  child. Half and half writes female and male in turn; with an odd number the last kid keeps the game's draw.
- **The name.** A name of the tool's list in place of the factory's ([How a kid is made](#how-a-kid-is-made), Names).
- **A GUID for each kid.** Children of one litter share the litter's GUID until the next launch, where the
  duplicate repair (4d9190) gives each later sibling a new one. The tool gives it at once, by the same writes,
  because its kids are saved as separate pets immediately.
- **The trimmed family tree**, described below.

The delivery 4d1390 is not run: it writes two values of the mother's brain, ties her to the newborn and posts the
birth notice, after the lifecycle has taken the family to the Nursery. Nor is the rest of 4d1590, in which the
mother leaves and the Growing Up window opens.

### The mother afterwards

The pending litter is retired from the mother as after a delivery (4d12a3), and her litter count, conception time
and LnZ seed are put back. She is not pregnant, keeps no child, and her own traits, history and relationships are
untouched; her file is not written. One exception follows the port's pig and bunny rule: a pig or a bunny saved
without LnZ genes gets them when it mates, here as in a natural mating.

## A parent that is put away

The mating routine, `DoLnzMate` and the child factory run on pet sprites: they call the breed's own virtual
functions, mix the looks from the mother's ball data and look up the child's breed through the mother's sprite.
The roster keeps a put-away pet's record in memory, but the pet has no sprite. So a put-away parent takes part
through a **stand-in**: a sprite the game's own routines make and remove inside the one press, before the game
updates or draws again. Nothing of it is shown or heard, no other pet meets it, and it needs no Case slot, so a
full room does not stop it.

| Step | Routine | What it does |
| --- | --- | --- |
| A copy of the pet | The save framing 4d8aa0 writes the roster's record to bytes; the loader 4d8150 reads them into a new record | The stand-in gets a record of its own, equal to what Save Petz would write for the pet now. The copy takes the record's place in the pet's roster row while the stand-in lives. |
| The sprite | The screen saver's load of 4f2f93: the breed's sprite (463600), the roster row's record bound to it, Init (+468), the mark +39a8 0x200 | The load the game uses for a pet that is shown without leaving the Case. A pet with that mark is never pictured, synchronized or saved (57f840, 57f770, 4d0220). |
| Leaving | Pet +6c(1) and the scene changes 4ce070 | As an Adoption Center pet that was not adopted leaves. Its retirement 4d0220 saves nothing because of the mark. |
| Putting back | | The roster row gets the pet's own record back and the copy is destroyed. |

The pet's own record is not read again after the copy is made and is never written, and its file is not written.
Everything Init writes into a pet that comes out lands in the copy: the needs `LoadBiorhythms` 57db10 refreshes
for a pet that was away for more than half an hour, the courtship timers (+5bbd0, +5bbd4), the matchmaker ID, the
sprites the pet learns, and the day's history sample that the save preparation 4d9f00 takes for every pet of the
scene when the child factory runs it.

Of what taking a pet out of the Case does, the stand-in skips this, and each for a reason:

| Skipped | Why it is safe |
| --- | --- |
| The Case command and the runaway check 415900 | The check decides whether a pet that comes out has run away. The pet is not coming out, so its neglect decides nothing and no Runaway Petz window can open. |
| The Case slot, its roster index and the Case's redraw (4e37b0) | The pet does not take a place in the room. The Case shows nothing new. |
| The draw and the tick stamp of Shell +370 / +36c in 4e37b0 | They belong to a pet arriving through the Case. |
| The Petz II sex question (dialog 167) | A pet that still needs it is not offered. |
| The entrance through the Door and its sound | They are played by updates. The stand-in is removed before the next update. |
| The put-away picture, synchronization and save of 4d0220 | The mark 0x200 turns them off, as for every screen-saver and Adoption Center pet. |

**Random numbers of a stand-in.** The tool still draws none of the game's, but Init draws for a stand-in as for any
pet that comes out: one draw in InitInternals, the draws of `LoadBiorhythms` (for a pet away for more than half an hour:
its sickness and flea chances and, when one hits, their amounts), and the Door choice of State 14. The Case's own
draw for Shell +370 is not made. The game's random stream therefore moves on by a few draws for each put-away
parent, as if that pet had been taken out; nothing in the pets reads those values afterwards, since they went
into the copy.

## The family tree

A pet's ancestry record (52 bytes) holds its name, breed, adopter, dates, GUID, a generation count and two pointers:
to its mother's record and its father's, each with the whole tree above it. A birth clones both parents' trees into
the litter's record and again into each child, so a file grows with every generation.

The game reads the tree in three places:

- The Petz Profile says Adopted when the mother's record is missing (`IsAdopted` 4da2c0) and Born otherwise.
- The Family Tree window (413dc0) draws the records.
- Courtship. Virtual +590 (52a110) is true when one of two pets is the other's father or mother: +5a4 and +5a8
  compare a pet's GUID with the GUID in the father's or mother's record of the other pet. It closes two of the three
  ways into a courtship stage. Its sibling test (+5ac) compares the two pets' parent records themselves, and each pet
  has its own copies, so it never holds. Nothing in play reads a record above the parents. (The byte that
  `ModifyCourtshipStage` 52a630 tests beside it, virtual +594, is not kinship: it is true while either pet is
  pregnant or caring for a litter.)

Trimming therefore changes this:

| Choice | The kid's file keeps | In play |
| --- | --- | --- |
| Unticked | The whole tree, as the original. | |
| Keep generations: N | Its two parents and N generations above them (0: the parents only). Older records are destroyed and every kept record's generation count is set again by the rule of `AdoptMother` and `AdoptFather` (4ef0b0, 4ef140). | Nothing changes: the kid is still its parents' child. The Family Tree is shorter and the file smaller. |
| Keep none | No parent record. The birth time (+14) becomes the adoption time (+18) and the generation count is 1. | The Profile says Adopted. The kid and its parents are no longer family to the game: +590 no longer holds between them. |

A shorter tree also keeps a file inside the limits of the strict reader for pets given to other players (1024
records, 64 deep: [Rehoming](rehoming-and-sharing.md)).

## Where the kids go

Every kid is first put away and saved. **Put away** leaves it there: it waits in Pick A Pet like any pet in the
Case. **Out in the room** then takes kids out through the Case, one for each empty Case slot, and the rest stay put
away; the status line says how many went where. The Case has two slots, or more with `PETZ_MAX_PETS` and the
player's own limit ([More pets out](../pets/more-pets-out.md)); with both parents out and two slots no kid can come
out, and with a parent put away its slot is free for one. No kid comes out in the Adoption Center, where the Case's
pet command adopts instead.

## What the status line says

| Case | Sentence |
| --- | --- |
| Kids were made | How many, of which mother and father, their names, and where they went. |
| Fewer than asked | Why the tool stopped: the game would not start another litter, could not make another kid (the child's breed file is not installed), a kid could not be put away, or a kid could not be saved. A kid that could not be saved stays in the roster for the session; File > Save Petz tries again. |
| Nothing was made | A parent is no longer where it was (taken out, put away or gone since the lists were read), the same pet twice, a pair that Behavior Options does not let be parents (with the boxes to tick), the mother is pregnant or caring for a litter, a put-away parent is pregnant or keeps a litter or could not be read, the game refused the pair, the game is not running or busy, or pet storage is not available. |

A failed write first shows the game's own save-failed question, as any pet save does.

## Deployment keys

| Key | Restricts |
| --- | --- |
| `menu.tools` | The Tools menu. |
| `menu.tools.breed`, `command.61208` | Breed... |
| `menu.tools.pet_manager`, `command.61230` | Pet Manager... also respects `menu.options.cheat_options`, `command.61202` and each existing pet action key. |
| `menu.tools.toy_case`, `command.61202` | Toy Case... also respects `menu.options.cheat_options` and its `unlock_toys` key. |
| `menu.tools.editor`, `command.61209` | Basic Petz Editor... ([its other keys](pet-editor.md#deployment-keys)). |
| `menu.options.cheat_options.love`, `menu.options.cheat_options.make_pregnant` | Breed... as well. The window took the place of these two Cheat Options buttons, so a deployment that named either key keeps the same restriction. Only the two exact keys count. |

The Pregnancy tab requires access to Breed and the shared actions under `menu.options.cheat_options`. Its three actions keep the keys
`finish_pregnancy`, `speed_up_pregnancy` and `stop_pregnancy` under `menu.options.cheat_options`.
Hiding all three actions also hides the tab.

To restrict the whole Tools menu, use `menu.tools`. For other menu keys, see [Deployment settings](../../setup/deployment-menus-and-routes.md#native-game-menus).

## Cheat Options

The [Pregnancy tab](#pregnancy) manages an existing pregnancy. The cheat service still accepts Love and
Make pregnant without exposing either as a button. The checks of pregnancy, birth and newborns use Make
pregnant to get a real pregnancy. Love sets a pair's last courtship stage.

## Limits

- A put-away pet that is pregnant or keeps a newborn litter must be taken out to be a parent.
- A kid is never a newborn or an infant: the tool's youngest kid is 12.
- The tool has no undo. A kid is a saved pet; File > File Manager' Petz folder deletes one.
- Each kid is a pet the game loads, pictures and saves, and each put-away parent is loaded once more for its
  stand-in, so ten kids take a noticeable moment.
- A stand-in's copy is the pet as the game holds it now. A change made to a put-away pet that is not saved yet is in
  the copy too; the pet's file is not written by the tool either way.
- A kid's name of the list is free by the roster's names, as a name typed into Adopt Now's naming dialog is. Unlike
  the factory's own name it is not also tested against the files of Adopted Petz; the roster holds a row for every
  `.pet` file there (`LoadAdoptedPets` 4d93d0 at start-up, the directory update 41c510 afterwards).
- The list is fetched while the game waits for the tool, so the first press of a session that passes the tool's
  checks takes as much longer as the fetch takes.
