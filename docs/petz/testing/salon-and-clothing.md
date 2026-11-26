# Salon and clothing checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified in the Salon: its installation upgrades, the Towel and the Sponge on a painted pet, weather in
its window, the shower, what a checkpoint keeps of the room, dressing and undressing, every closet garment, and
the closet and Case controls. The room is described in [Salon and Clothes Closet](../world/salon-and-clothes-closet.md)
and [Room contents](../world/room-contents.md).

The browser checks run the published page in headless Edge with their own storage and real input (Go To, the
Case, the mouse). They write no native position, goal, colour, timer or random value unless a section says so,
and end with the game's Close, which must leave no native or platform owner. A check with `--evidence-prefix`,
`--evidence` or `--out` needs a new folder. Results hold for both runtimes unless stated.

## Salon exact inventory and refresh

```powershell
python -m tests.petz.check_browser_native_room_inventory --runtime main|worker [--species 0|1]
```

The inventory is described in [Salon: exact inventory](../world/room-contents.md#salon-exact-inventory). The check
verifies all 14 room-specific actors, the native placement of the Sponge and the Towel, twelve temporary
replacements, the persistent closet and one brush, and a real shower on and off cycle, with no state or random
value overridden. It also checks an abrupt refresh, the persistent Wood Cat Brush's exact ID, selector, 37
properties and rectangle, and a Close that leaves no owner after the original Yes confirmation is answered with a
real click.

`--species 0` and `--species 1` use a fresh single-species installation, one entry and a refresh in the same
installation, without the shower and re-entry of the combined mode. Catz has the Sponge, the Towel and one Wood Cat
Brush, whose ID, selector, 37 properties and rectangle match its committed row and the restored actor. Dogz has
only the Sponge and the Towel, OnceOnly=1, and no ListSize or AlpoInfo keys after the native empty HostSave. Both
modes reconstruct exactly one temporary pair. These are fresh-installation checks; the upgrades between
installations are in the next section.

**The duplicate the checkpoint used to make.** The port's checkpoint once saved Sponge 131 and Towel 132 and then
restored them beside the newly created Sponge 133 and Towel 134 (a checkpoint from that state is the input of the
[duplicate-tool Cleanup check](#salon-duplicate-tool-cleanup)). The checkpoint omits exactly the temporary
references the Salon owns, also when they are carried or exported, as the original KillTemp `10004b70` requires.
The regression with the real Sponge and Towel module constructors covers those two saved rows together with the
preservation of an unrelated brush, cleared and mismatched Area cases and unchanged live bytes.

Not covered: pet contact, weather transitions, installation upgrades and inventory added by the player; the check
runs with an empty roster.
## Salon installation upgrades

`tests/petz/check_browser_native_room_inventory.py --upgrade-from 0` and `--upgrade-from 1`, each with
`--runtime worker` or `--runtime main`, start a profile with only the Catz or only the Dogz resources, give it both
and refresh once more with both ([the installation fixture](startup-and-loading.md#single-species-production-startup);
no mode field or random value is assigned). All four combinations pass.

Original Host OnceOnly (`4c08e0`) requests the missing species on upgrade.
Salon RealFillOnce (`10004d40`) creates Wood Cat Brush for mode 0/2 and ignores
the explicit-fill argument. Catz therefore retains one brush; Dogz gains its
first brush. Both later retain exactly one. The committed OnceOnly markers
are 0/1, then 2, then 2. Exact inventory, closet, ledge and off shower state
are checked each time. Only the brush is in saved Salon Host rows; all twelve
temporary owners, including Sponge/Towel and shower parts, remain excluded.

Every brush selector, all 37 properties and rectangle match live and committed
rows. Passive HostLoad observation also checks exact before/after InitToy data
and the original EnsureUniqueID registry/reserved-ID search. In both Catz
runs, saved brush 117 collides with live Haunted Box 117 and is assigned 126;
its subsequent Both refresh retains 126. Dogz's new brush is 126 and retains
that ID. This is the original's collision handling, checked against the allocator, not a general allowance for
changed IDs.

Not established: downgrades and repeated upgrades, contents the player added, contact with a pet. What the scene
travel check requires of the Salon is under [Scene module travel](rooms-general.md#scene-module-travel).

## Salon Towel color restoration

```powershell
python -m tests.petz.check_browser_native_salon_towel --runtime worker|main --out <new folder>
python -m tests.petz.check_browser_native_salon_towel --runtime worker|main --pet <saved dog> --out <new folder>
python -m unittest tests.petz.test_salon_towel_observer tests.petz.test_salon_sponge_observer
```

The check imports a test pet built for the run (`tests/petz/built_pets.py`): the male cat by default, or the male
dog (a Scottie) with `--pet maleDog` (the option takes the pet's role). It resolves the pet's adopted ID and verifies its breed
module. The toys are unlocked through Cheat Options, the admitted pet is painted with the real Paint Can and
Brush (at most 40 contacts), Go To travels to the Salon, and the room's own Towel is picked up and held over the
moving pet (seven pickup points; at most 40 contact attempts, 600 updates or 90 seconds). If the Case covers the
Towel, the Case is dragged aside by its handle first.

A test-only observer forwards the Towel's colour-restore branch unchanged and records entry, return, target and
Towel. The live result must equal what original `4576b0` produces: all 512 current colours equal the live
baseline, all 512 paint bytes are zero, all 15 colour indices are -1 and the coat equals its baseline; the
baseline colour array is unchanged across painting and Towel contact. Save pets, an abrupt reload and readmission
from the Case keep the whole restoration state exactly. The fixture's bytes are unchanged.

Passed for the male cat and the male dog (saved pets' files, before the check built its pets). The main-runtime dog run exercised the Case drag; the others began with
clear rectangles. The observer tests cover the shared identity helpers, both import orders, observer syntax,
restoration, activation and clean-up.

This establishes restoration of a painted cat and dog and its persistence. Towel contact has no wet-needs gate
and changes no drying need in this route; grooming by a pet, washing in general and audible output are not
established.

## Salon Sponge contact and paint preservation

```powershell
python -m tests.petz.check_browser_native_salon_sponge --runtime worker|main --evidence-prefix <new folder>
```

Same set-up as the Towel check (saved male cat by default, the male dog with `--pet`; painting first), then the
room's own Sponge is picked up and brought into contact. If the pet stands over the Sponge, one bounded scruff
pickup, drag and release moves it away first; no accepted run needed this.

A guarded test-only observer surrounds the unchanged inherited Brush contact branch (`4952d0`), restricted to the
Salon's Sponge. It records exhausted film, cursor ownership, the target that is not the holder and strict
rectangle overlap, then the return from the original `UsedA` selection and from foley event 5. This proves contact
of the Sponge module, not generic petting with the cursor. Foley forwarding is established; playback handles and
audible output are not asserted.

Contact begins with four painted balls. All 512 current colours, 512 baseline colours, 512 paint bytes, 15 colour
indices and both coat fields stay exact through contact, Save pets, refresh and readmission. Painting had changed
colours and set paint flags beforehand, so the unchanged paint is a real observation: the Sponge preserves paint;
it does not wash or restore colour.

The Salon checkpoint contains only the persistent Wood Cat Brush, with ID, selector, 37 properties and rectangle
exact; the temporary Sponge and Towel are excluded and the refresh rebuilds the room's inventory. Passed for the
male cat and the male dog. The dog's adopted ID differs from the cat's, so the check derives the live descriptor
by name and matches its actor token; the shared Case-admission helper takes an optional ID.

## Salon visible precipitation

```powershell
python -m tests.petz.check_browser_native_salon_precipitation --runtime worker|main --out <new folder>
python -m tests.petz.check_browser_native_salon_weather_refresh --runtime worker|main --out <new folder>
python -m unittest tests.petz.test_salon_precipitation_observer
```

**Precipitation.** With an empty roster, the fixture starts the wall clock at minute 59, advances it once to the
minute the original controller scheduled and then holds it. The native random stream and monotonic time are
unchanged; weather is neither injected nor selected again. General Options is set to daylight off (mode 0),
Always Night (mode 3), daylight again and Weather Off.

Both runtimes selected Rain. The canonical Salon weather rendering shows advancing `RainD`, `RainN` and `RainD`
frames (3, 6 and 6 distinct frames), with the original settled cloud and media state and unchanged Snow, Rain,
cloud and backdrop owners; Weather Off is followed by 20 updates without weather drawing. Screenshots of the
worker run show precipitation inside the window view, a darker room at night and a clear exterior after Off. The
observer test covers the Salon factory and render path, the observer's return, fault and hidden behaviour, the
owner, group and clip oracle and the stage budgets (group names are case-sensitive: `SnowD`).

**Weather across a refresh.** A passive hook observes a completed checkpoint transaction with Weather Enabled=1
and Always Night=3 while precipitation is on screen, and no Snow, Rain or cloud actor ID in the saved Host rows;
Pause holds the update while the same committed generation is verified before an abrupt reload. Passed with
active `RainN` on the worker and `SnowN` on main. The fresh runtime starts in the Adoption Center, as the original
start-up requests, and Go To returns to the Salon. Fresh runtime epochs and original controllers with one
canonical set of Snow, Rain and cloud are verified. The constructor uses minute 59 and its own randomised
schedule; both observations after the reload were dry, with the saved preferences kept. No weather kind, deadline
or film state is forced to continue across the reload.

Not verified: a complete Snow sequence of day, night, day and off; newly selected weather sustained after a
refresh; the natural duration of weather; exact dusk and dawn; audible output.

## Salon shower sound and active refresh

```powershell
python -m tests.petz.check_browser_native_salon_shower --runtime worker|main --evidence <new folder>
```

With an empty roster, real input at native (150, 150) starts the shower. A guarded test-only observer forwards
the original head sound call unchanged and validates a copy of the native playback handle it returns. Requests
for sound index 2 with loop 0, volume 100, pan 0 and frequency 0 are observed, and at least one valid handle is
required. This proves native audio routing, not audible output.

The shower reaches on=1 and stage 4 through ordinary animation, and the page is refreshed without switching it
off. The rebuilt coordinator must be off at stage 0, with its canonical five parts and the full original Salon
inventory. The checkpoint contains only the Wood Cat Brush (ID, selector, 37 properties and rectangle exact); the
Sponge, the Towel and the shower parts are excluded. Original shower entry initialises this transient state; it is
not a saved cleanliness effect.

## Salon mixed basket checkpoint

```powershell
python -m tests.petz.check_browser_native_salon_mixed_basket --runtime worker|main --evidence-prefix <new folder>
```

With an empty roster and both species installed, a Wicker Basket from the Case is placed in the Salon and both a
Blue Dog Brush and the room's own Sponge are put into it with the pointer. Both children are live, registered and
saveable before capture.

A later live checkpoint must contain exactly the Wood Cat Brush and the Wicker Basket in the Salon, with only the
Blue Dog Brush in the basket's saved Host. The room's Sponge is excluded although it is in the basket, matching
the original's unconditional clean-up of temporary owners. A refresh restores all three persistent objects with
exact IDs, selectors, 37 properties and rectangles, and one new canonical Sponge belongs to the Salon. Leaving and
re-entering keeps the basket and brush owners and fields, retires the old temporary Sponge and makes it once
more.

Not covered: other containers, garments, contents a pet holds, other installation modes.

## Dressing in the Salon

```powershell
python -m tests.petz.check_browser_native_dressing
python -m tests.petz.check_browser_native_dressing --runtime main --screenshot <file>
python -m tests.petz.check_browser_native_dressing --bow
```

`tests/petz/check_browser_native_dressing.py` dresses and undresses a pet in the Salon with real input and fresh
browser storage. It imports the test male cat built for the run (`tests/petz/built_pets.py`; `--pet PATH` takes another
pet file), starts through the Intro, admits it from the Case and travels to the Salon through the Case's Go To button.
Then:

1. It presses a sweater's cell in the closet and carries the new garment to the cat. DropOnPet tests the
   garment's centre, which the hold point keeps away from the cursor, and refuses a point inside the Case's
   rectangle unless the cat is in front of the Case, while the cat keeps moving (it follows a carried toy). The
   check therefore follows the cat and releases as soon as the held garment's centre is inside the part of the
   cat's rectangle outside the Case's. The cat must wear it: one flat row bound to its Ballz, every part ball
   masked, at least one textured from the garment, and the garment sprite marked for deletion. Then it takes a
   visible `Sprite_Clot_More` garment (the Sphinx hat first, else the Pink Bow, the beard or the knife) and drops
   it on the cat the same way: the cat must wear one added row bound to its Ballz, with its added balls, and keep
   the sweater.
2. It saves the pets (Save pets), refreshes the page abruptly in the same context, starts again, admits the cat
   and travels back: both rows must be there with the same files.
3. It takes the More garment off first, then the sweater. For each it presses a worn ball (read again before each
   press and retried until a garment is on the cursor; for the hat, one of its six topmost balls). The press takes
   the frontmost ball, which can be a sweater ball in front of the hat; then the sweater comes off first. Each
   press must take off exactly the garment the cursor then holds. The row must be gone; the garment is carried to
   the closet's shelves and released. In the end the cat wears nothing and both garments are deleted.
4. It takes the sweater again, releases it away from the cat and chooses Options > Cleanup: no garment may be
   left undeleted.
5. It closes the game: no native heap, stack or audio owner may remain.

Options: `--flat NAME` and `--more NAME` choose the garments (the closet scrolls to them with real button
presses), and `--candidate` serves the every-garment bundle built by `tests/petz/prepare_native_garment_candidate.py`.
When a dog walks out through the Door, the check follows it to that room.

With `--bow` the check starts in the Adoption Center and adopts Chinchilla Persians by Pick A Pet (through
`check_browser_native_adoption_flow.adopt`) until one wears the breed's Pink Bow, an `[Add Clothing]` row of her
LnZ; males and one female branch come out undressed. The adopted pet waits in a Case slot, so the check carries
her out of the slot. In the Salon it presses one of the bow's topmost balls until a garment is on the cursor,
requires the added row gone and the held garment to be a Pink Bow, and throws it on the shelves, where it is
deleted.

Recorded results, both runtimes (with a saved cat's file, before the check built its pet):

- Red Sweater: worn as one flat row with all seven part balls masked and textured from the garment, still worn
  after save and reload, taken off by the first press.
- Sphinx Hat: worn as one added row with 65 added balls (LnZ colour 20) over the sweater, both kept after save and
  reload; the first press on a top ball took the hat off and the sweater came off after it. Garments thrown on the
  shelves were deleted and Cleanup removed the one left on the floor.
- `--bow`: a female Chinchilla Persian in the Pink Bow (one added row, seven added balls, the saved slot naming
  `\Resource\Clothes\Pink Bow.clo`); the first press on a top ball of the bow took it off.

Component tests: `tests/petz/native-garment-sprite.test.mjs` (construction of both classes, the interior actor, the
slots, InitToyExtraCode) and the byte evidence `tests/petz/test_native_garment_sprite.py`.

Faults of the port that these runs found, all fixed:

- record views built from the allocation at actor offsets (the banner vector `+3650`, the `+28` rectangle,
  physics) landed 0x20 low for a garment, and the Host cast expected its Host at `+3430`;
- the closet called two world services the page does not provide;
- the frame-point helper for `+34`/`+28` returns `x`/`y` and `left..bottom`, not the output record;
- PetzInfo has no `field142c` (the species is the embedded LnZ's `+18`);
- the closet's Host (`4a7e00`) and FixRects were not routed from scene membership, nor the Salon window's `+1e4`
  (asked by a pet on the tub ledge), nor pet `+7ac` (EventClothed);
- the new garment's InitToy ran in the pet phase's scoped world;
- the download cast of the closet and of the undress path knew only Family Room toy kinds (a More garment is a
  starter-toy kind);
- a pet's action state played foley on a `Sprite_Util` (`+2a8`, `4a8ce0`), which was not routed.

One worker run stopped once with "Native stack command step requires secondary slot index in 0..4" just after a
hat was taken. It did not recur and was not traced.

## Every closet garment

`python -m tests.petz.check_browser_native_garment_catalog` (`--runtime`, `--published` to serve the published
bundle) takes every garment the closet lists with real input, drops it and lets it settle. It then chooses
Cleanup, which must delete all of them, and closes the game with zero heap, stack and audio owners. Both runtimes
pass with all 189 listed garments: 107 Flat with their strip and 82 More with the `Clothes` model.

## Published garment acceptance

All 187 stock garments and the nine garments of earlier games are published:

- **Garment packet:** 196 modules plus the `Clothes` model, 1,648 resources and 7,692,742 bytes; the largest
  resource is 94,747 bytes.
- **Loose textures:** the five `Downloaded_Textures` bitmaps.
- **Legacy flags:** `runtimeSupported: true` for the nine legacy `.clo` entries.

Against the published bundle, both runtimes pass the start-up check
(`python -m tests.petz.check_native_application_bundle_browser --updates 20`), the catalog check, and the dressing
check with its default pair, with `--bow` and with `--flat "Elf Sweater" --more "Elf Hat"`. Before publication,
dressing runs covered stock pairs on the cat and legacy pairs on the male cat and the male dog. Elf Pants, Winter
Pants and the Jungle Camouflage Sweater were only taken and laid in the room, not worn.

Publication exposed two faults of the port, fixed:

- **A pet holding a garment** reached events 8 and 9 of the pet action state with no garment route, for stock and
  legacy garments alike. The action state now routes a garment's own `+2a8` to the garment module and `+274` to
  AlpoSprite::SetUsed (`4a88f0`). Every stock module imports it as Petz 5 export 6290; the Petz 4 modules have
  ordinal 6290 at `+278` and the Petz 3 modules `?SetUsed@AlpoSprite` at `+270`. Tests:
  `tests/petz/native-pet-state-action.test.mjs` (a held Flat, More and Elf Hat) and
  `tests/petz/test_native_legacy_garments.py` (`test_set_used_slot`).
- **Worker handle release:** a late handle release in the worker bridge could free a page object the worker had
  just received again; see the [worker runtime](../engine/worker-runtime.md).

## Salon clothing and Case controls

`python -m tests.petz.check_browser_native_salon_controls --runtime main|worker --evidence-prefix <new folder>` imports
the test male dog built for the run and travels to the Salon. Before any arrow scrolling it presses the rendered thumbnail
centres of all six outer-column cells (0, 1, 2, 12, 13, 14), requires the exact garment module on the cursor and
drops each normally. It then drags the Case over the closet and waits until its rectangle is unchanged for at
least 20 ordinary updates. Immediately before the press, the pointer must lie in both the Case handle and the
closet rectangle, and the Case itself must be picked up and moved. A native Close, a refresh and Run precede a
repeat of all of it. A stale coordinate while the Case is falling is rejected as a set-up failure.

Both runtimes pass: 12 exact garment pickups and two settled Case pickups over the first visit and the reload.
The closet's input flag measures 0 and the Case's 1, as constructed. The Case is size 1; other skins, sizes and
saved positions are not covered.

The thumbnail correction keeps ordinary inventory hits and adds the visible clipped parts of the outer cells. The
Case correction leaves sorting, physics and Alpo input alone: the closet's custom input yields to the real grab
rectangle of an eligible Case in the same Area. `tests/petz/native-clothes-closet-input.test.mjs` and
`tests/petz/native-clothes-closet-case-priority.test.mjs` cover both; the latter checks both input orders with real
Case holder and reference links, uncovered clothing and arrows, and ineligible Cases. The entry helper of the
check reads only the Area name, so that a reload that is already in the Salon is not sent there again.

## Salon duplicate-tool Cleanup

`python -m tests.petz.check_browser_native_salon_duplicate_cleanup --runtime main|worker --evidence-prefix <new
folder>` starts from a copied, hash-pinned Salon checkpoint written before the fix (`--legacy-checkpoint`; its
default file is under the git-ignored `local/` and is not part of the repository). The checkpoint holds Towel
132, Sponge 131 and Wood Cat Brush 126; no native actor or random state is edited. Run and Go To produce two
Sponges and two Towels. Options > Cleanup followed by 30 ordinary updates must retire the two restored extras
from the live registry and keep the Salon's current pair. Travel and re-entry, and a native Close and reload,
each leave one pair. The committed Salon rows are empty after exit and after both Closes, so the removed copies
cannot be made again from that checkpoint.

Both runtimes pass. This is a regression on an isolated profile; it does not show how older copies came about.

Cleanup requires a verified Salon identity and a non-null, correctly typed canonical reference for each tool. It
keeps that exact pair, nested tools and tools held by the cursor or a pet; with an absent or mismatched reference
it leaves copies untouched. Ordinary internal clean-up and start-up restoration are unchanged. The component tests
cover these guards, the normal deferred-removal path and the omission from the native checkpoint. No fix of the
original game and no automatic migration of a profile is claimed.

## Salon tools in a retired container

`tests/petz/native-salon-container-retirement.test.mjs` uses canonical construction of the Salon, Crib, Case, Wicker
Basket, Sponge and Towel. Each nested tool goes through real Case admission and removal, the parent's Host
destructor and the child's deleting destructor. Before the fix, reading the Salon's tool slot afterwards raised a
strict freed-pointer error. The destructor now clears only the retiring owner's raw slot, before its base table
changes; two further cases keep a replacement and the other tool. The runtime code is `native-salon-toys.js` and
`native-family-room-toy-destruction.js`.

Initial nesting and the Salon's borrowed slot are fixture set-up, and the deletion steps are driven explicitly;
graphics and option persistence are fixture boundaries. The test does not run checkpoint capture, the room's
KillTemp, world-update scheduling or a browser save and reload.
