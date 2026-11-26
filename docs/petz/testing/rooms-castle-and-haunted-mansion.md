# Fantasy Castle and Haunted Mansion checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified in the Fantasy Castle (inventory, its theme toy, a theme kept in a basket) and in the Haunted
Mansion (inventory and restoration, installation upgrades, the hourly gift). The rooms are described in
[Fantasy Castle and Haunted Mansion](../world/fantasy-castle-and-haunted-mansion.md).

The browser checks run the published page in headless Edge with their own storage and an empty roster, enter rooms
with the real Go To menu, reload the page for an abrupt refresh and end with the game's Close, which must leave no
native or platform owner. They force no actor, clock, random value or theme unless a section says so. Checks with
`--evidence-prefix` or `--out` need a new folder.

## Castle Unicorn geometry and basket retention

```powershell
python -m tests.petz.check_browser_native_castle_contained_theme --runtime worker --species 1 --evidence-prefix <new folder>
```

With only the Dogz resources installed, the original start-up selects mode 1 and the Castle's theme is the Unicorn.
The check unlocks toys, finds a Wicker Basket with Case Search, requires that the Unicorn has a nonempty world and
grab geometry, and drops it into the Basket's band with the mouse. Actor tokens and reciprocal Host membership
establish containment.

- Leaving the Castle keeps the Unicorn in the Basket and retires the SpellBook. Re-entry makes a new temporary
  Unicorn and book and does not replace the contained toy.
- The check waits for a stored generation whose parsed parent and child rows equal the live records in module
  base name, ID, selector, all 37 properties and rectangle; a browser refresh must restore those fields and the
  nesting. This compares fields, not every serialised byte or the spelling of paths.
- The Knight notice is answered only when it is the visible, enabled original instruction; unknown alerts are left
  alone (two tests of the helper).

Edge, both runtimes: passed.

The Unicorn needs the [fix of the original](../world/bugs/original/unicorn-enters-a-room-without-geometry.md):
without it the same Unicorn kept a zero-size geometry (its main queue stayed empty and Away gained five frames),
and it could not be picked up. The fix adds an existing world resting frame without another random draw; an
original-resource regression covers it on a canonical base Area. Containment of the Cat Night Light is checked
separately ([Night Light container ownership](toys.md#night-light-container-ownership)).

Not covered: a theme carried by a pet to another room, use by a pet.

## Fantasy Castle inventory and refresh

```powershell
python -m tests.petz.check_browser_native_fantasy_inventory --runtime main
python -m tests.petz.check_browser_native_fantasy_inventory --runtime worker
```

Both runtimes pass with both species installed. Each run sees the Unicorn and the Cat Night Light on successive
visits, as the game chooses.

- **Inventory.** The Armor owner is unregistered and has no film; its arm and head are registered and directly
  Area-hosted, as is the SpellBook. The original resting groups and exactly one linked theme are required. Two
  exits free all five owners.
- **The theme is not saved while the room owns it.** Original InitTemp `0x10002400` creates a theme, and KillTemp
  `0x100026f0` retires that linked toy only while the Castle hosts it directly. The live checkpoint excludes the
  same owner without changing its saveability or ownership; without this rule a refresh restored the old Unicorn
  beside a newly created one. Host::Save `0x4c18d0` deletes its empty ListSize and AlpoInfo keys, so the check
  requires no saved Castle AlpoInfo (inline or LKV) before the refresh and exactly one new linked theme after it.
  A reused numeric session ID is valid. This is a rule of the port's checkpoint, not a fix of the original.
- `tests/petz/browser-world-checkpoint.test.mjs` has the Castle case: carried and exported themes, unlinked ones,
  unrelated toys of the same class and owners of other Area tables are kept, with unchanged live bytes and
  allocation counts.

With one species installed (`--species 0` or `1`; [the installation fixture](startup-and-loading.md#single-species-production-startup)),
all four combinations of runtime and species pass. InitTemp `0x10002400` selects the Cat Night Light
directly in Catz mode 0 and the Unicorn in Dogz mode 1; only with both species does it draw odd or even. All four
observations of a run (two visits, the entry before the refresh and the restored entry) show that toy. These runs
do not switch the installation within a profile.

Not covered: themes carried or exported with pets present, use by a pet, the mini-game
([Mr Knight](mini-games-and-hosts.md#mr-knight) is checked separately).

## Haunted Mansion inventory and restoration

```powershell
python -m tests.petz.check_browser_native_haunted_inventory --runtime worker
python -m tests.petz.check_browser_native_haunted_inventory --runtime main --order-box-after-snacks
```

Both runtimes pass with both species installed. The check enters the Mansion, visits the Family Room
and re-enters. It verifies seven registered props: the minute and hour hands, the pendulum, the drawer, the Eyes,
the Bat and SleepingMrBonez. The Clock owner is unregistered, has no film and is not Area-hosted; its four parts
are direct Area members. The Bat starts registered and can become Area-hosted through its ordinary update. Exit
frees all eight fixture allocations, and re-entry recreates the inventory without duplicating the four first-fill
toys: Haunted Box, Scarecrow Ragdoll, Spider Snacks Box and Paw Night Light.

After an abrupt refresh the game starts in the Adoption Center and the check returns through Go To.

- Without a change of order the four committed Host rows are byte-identical before and after restoration
  (`4 * 0x2b4` bytes): IDs, selectors, all 37 properties and rectangles.
- `--order-box-after-snacks` picks the Haunted Box up below its lid and drags it, so that it follows the Spider
  Snacks Box in the saved row order. The original collision then applies: the newly created Spider Snacks inside
  its box takes ID 116, so the Haunted Box loaded later with saved ID 116 becomes 119. The snack stays owned by
  Spider Snacks Box 118; the other three saved IDs and all modules, selectors, properties and rectangles are
  unchanged, and the registry holds no duplicate ID.

This remap follows the original load path, not a production change.
`InitToyHostStuff` (`4a28b0`, call at `4a28c8`) creates a fresh treat; the treat
constructor clears save eligibility at `4a491f` (`+366a=0`, read by `420680`).
The Host loader copies saved WORD `+20c` to actor `+3694` at `4c177a..4c1782`,
then calls `EnsureUniqueId` (`4a6ff0`) at `4c1789`. The controlled test verifies
this fixture's occupied 116..118 range and resulting 119, not a general model
of reserved-ID allocation.

The checks do not establish the visible hourly events or every interaction of the fixtures. The drawer that the
original places off screen is described under
[the Haunted Mansion](../world/fantasy-castle-and-haunted-mansion.md#the-haunted-mansion).

## Haunted Mansion clock hand input

`node --test tests/petz/native-haunted-clock-input.test.mjs` passed both the minute and hour cases. Authored filmstrips
and a constructed room drive the native Host press and release phases. The held phase moves each hand to the
pointer-relative position before the room update pins it to the clock. Release clears the held owner, restores its depth,
emits the drop event and preserves the expected release velocity. A changed clock time then selects the new bounds.
The hour case also uses the browser runtime's scratch allocator for dirty-region merging. Browser pointer delivery,
full physics and original artwork remain covered by `check_browser_native_scene_prop_clicks.py`.

## Haunted Mansion species upgrades

```powershell
python -m tests.petz.check_browser_native_haunted_inventory --runtime worker --upgrade-from 0
python -m tests.petz.check_browser_native_haunted_inventory --runtime worker --upgrade-from 1
python -m tests.petz.check_browser_native_haunted_inventory --runtime main --upgrade-from 0
python -m tests.petz.check_browser_native_haunted_inventory --runtime main --upgrade-from 1
```

All four sequences pass. A profile is started with only the Catz (`--upgrade-from 0`) or only the Dogz
resources and then given both before a real reload
([the installation fixture](startup-and-loading.md#single-species-production-startup)); native Shell initialisation
derives the mode, and no mode field, OnceOnly marker, actor, random state or clock is assigned. Each sequence keeps
its browser checkpoint across two abrupt refreshes.

Original Mansion FillOnce (`100039c0`) and shared Host initialization produce
**3 → 4 → 4** stock toys for Catz 0 → Both 2 → Both 2 and **2 → 4 → 4** for
Dogz 1 → Both 2 → Both 2. Catz adds only Paw Night Light; Dogz adds only
Scarecrow Ragdoll and Spider Snacks Box. Haunted Box is retained rather than
filled again. The existing seven registered fixtures and unregistered Clock
owner checks also run at each stage. Every committed stock row matches live
module, selector, all 37 properties and rectangle; the current OnceOnly value
matches the derived mode.

Saved IDs must follow actual native allocation, not remain unconditionally
constant. The observer reuses the Family HostLoad trace: original
EnsureUniqueId and InitToy calls each run once, with occupied/reserved IDs,
signed-WORD minimum, assigned ID and restored fields recorded before InitToy.
Each saved row must match the exact original allocator result and its live
actor. Nested Spider Snacks remain visible in the retained registry evidence.
In the main Dogz run, even the unchanged-Both refresh legitimately remaps
Scarecrow ID 116 to 118: a fresh, unsaved Spider Snacks child occupies 116.
All other final-refresh stock IDs remain unchanged. This is source-defined
collision handling, not extra first-fill stock or a generic remapping allowance.
The same-mode stock remains exactly four.

Not established: hourly gifts in these runs, downgrades and repeated upgrades. OnceOnly stores the latest mode, so
the results do not promise that arbitrary cycling of modes adds no stock.

## Haunted Mansion hourly gift retirement

The first hourly gift is referred to by the Mansion (`+c78`) and can be put in the Case and destroyed before the
next minute is processed. An original-resource regression supplies only the local minute and one hourly selection
draw (the toy's property draws stay native), admits the real Red Boomerang through Case Host `+14`, lets ordinary
updates destroy it and then processes minute one; without the lifetime correction this reads freed memory. Both
cases pass, the retired gift and the gift still queued for retirement. The component and destruction tests include
ownership and draw suppression with the real deleting head of the Mansion, the sweep of all 164 hourly entries
and the start-up import closure; the source test scans the whole code section of the module and pins all nine
`+c78` references.

## Haunted Mansion moved hourly gift

`tests/petz/check_browser_native_haunted_hourly_moved.py` verifies the first hourly
gift through public pickup and movement, original minute-one retention,
checkpoint, abrupt page reload and restored pickup. It passes in WORKER with
Striped Circus Ball and in MAIN with Catz Plush. Each run restores all five
committed Host rows in a fresh runtime, completes 40 further healthy updates,
and closes that runtime with no remaining native owners. Reload does not count
as a native Close of the previous runtime.

The isolated runtime clock supplies minutes 59, 0, 1 and 2 while preserving
original clock calls, monotonic timing and native random selection. The exact
first gift must survive after its original hourly reference clears; its source
position query must show that it moved away from (140, 550). No gift substitution
or repeated selection is allowed. Committed bytes and original loader data
before initialization must match the saved module, identity, selector, all 37
properties and rectangle. Later animation may change live drawing bounds.

Setup dismisses only the authored Mr Bonez tip and moves the Case using public
input. It can also relocate obstructing authored stock, with native picking
rules and exact held-owner checks. Neither accepted browser run needed stock
relocation; those helper branches have component/source coverage. Unknown
obstructions and inaccessible first gifts remain failed or incomplete checks.
Nineteen Python cases and five JavaScript observer contracts cover the helpers,
serialization comparisons and observer behavior.

```powershell
python -m tests.petz.check_browser_native_haunted_hourly_moved --runtime worker --out <new folder>
python -m unittest tests.petz.test_native_haunted_hourly_moved_source tests.petz.test_native_haunted_hourly_moved_oracle tests.petz.test_native_haunted_hourly_moved_setup
node --test tests/petz/native-haunted-hourly-moved-observer.test.mjs
```

The workflow is bounded to 180 seconds. Not established: the hourly cadence at its natural time, every gift, use by
a pet.
