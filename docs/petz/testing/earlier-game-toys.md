# Earlier-game toy checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the toys restored from earlier games and the other toys published with them (clocks,
baskets, carpets, the Christmas family, the Marble Vase, the fish pair and others): conversion of their resources,
their factories, play through the Case and the mouse, and restoration after a refresh. The toys are described in
[Toy families](../world/toy-families.md) and [Toys](../world/toys.md).

Three kinds of check recur:

- **Component and source tests.** `tests/petz/native-<toy>*.test.mjs` (run with `node --test`) and
  `tests/petz/test_native_<toy>.py` (run with `python -m unittest`). The source tests compare the port with the
  bytes of the original modules and need `PETZ_GAME_DIR`; those for toys of an earlier game need `PETZ4_GAME_DIR` or
  `PETZ3_GAME_DIR` ([environment names](../../setup/environment.md)). No original program is run.
- **Case session.** `python -m tests.petz.check_native_<toy>_original --species cats|dogs|both` runs one batch of
  `tests/petz/native-toy-soak-original.test.mjs` on the imported assets: a world with a pair of cats or of dogs
  built by the port's adoption code, the toy stored in and taken from the Case, picked up and dropped with the
  cursor, one hundred ordinary updates and native retirement. It replaces no random draw and assigns no trait. It
  does not establish that a pet uses the toy.
- **Browser check.** `python -m tests.petz.check_browser_native_<toy> --runtime main|worker` runs the published page
  in headless Edge with its own storage and an empty roster unless a section says otherwise: the toys are unlocked
  through Cheat Options, taken from the Case and moved with real mouse input, the page is refreshed abruptly (no
  Close, no Save), the restored toy is used again, and the game's Close must leave every tracked native and
  platform owner at zero. Where a `prepare_native_<toy>_candidate` command is listed, it builds the served resource
  overlay for the check and is run first. An empty roster means these checks say nothing about pets using the toy.

All results below hold for both runtimes unless stated.

## Legacy toy conversion and source preservation

The import inventory covers twelve older toys. Roach Motel is kept apart from Bug Barn after a comparison of
artwork and update bodies; both keep their source hashes and identities. The original containers are under
`resources/petz/source/Resource/Toyz`.

- `tests/petz/test_additional_assets.py`: reviewed internal-name conflicts, hashes of existing sources, separate
  effective IDs, preserved original bytes, rejection of duplicates and rollback on failure. Importing a toy does
  not mark it playable.
- `tests/petz/test_legacy_filmstrip.py` validates all 1,834 imported toy and clothing frames and compares reused
  artwork with the stock SPR. `tests/petz/test_legacy_filmstrip_conversion.py` checks all 1,658 toy frames through an
  independent SPR decoder: exact pixels, transparency, signed drawing origins, named groups and duplicate terminal
  frames; synthetic cases cover the 128-pixel run boundary and reject overlapping, unnamed or unterminated groups.
- `tests/petz/test_legacy_filmstrip_source.py` (`PETZ4_GAME_DIR`) pins the original instructions for inclusive
  terminal-frame counting, both PushGroup forms and the separate signed drawing and placement rectangles.
- `tests/petz/native-legacy-filmstrip.test.mjs` loads every converted toy film through the native cache, plays every
  named frame, checks its bounds and releases all heap and automatic-stack owners.
- `tests/petz/test_native_legacy_toy_resources.py` and `tests/petz/native-legacy-toy-resources.test.mjs`: mixed
  packets of original and converted resources, lookup of either, budgets, rejection of corrupt input, and
  publication only after complete validation.

A converted row carries `conversion: flh101-flm-to-spr-v1`; its offset identifies the source FLH, while size and
SHA-256 identify the derived SPR. Both original rows (FLH and FLM) stay in the verified inventory, and module
identity remains the hash of the original container. The Menorah, for example, keeps nine original resources and
adds two derived SPR resources: eleven rows, 302,920 transported bytes. Placement rectangles and raw flags remain
in the kept data; converting the drawing does not implement the old actor interface.

**Versioned LoadInfo adapter.** `tests/petz/native-legacy-toy-load-info.test.mjs` and
`tests/petz/test_native_legacy_toy_load_info.py` test all twelve modules against the stock IDs they conflict with:
both catalog orders, every secondary selector, native descriptor serialisation and fresh reading, and restoration
of the real Case file name. Only five IDs move, into 14000 to 14004; source bytes and stock IDs are unchanged. An
eligibility check varies the species mode independently of Shell `+30`: original flag value 2 passes in all three
species modes when `+30` is 1. The original gate and the species assignments are pinned with `PETZ4_GAME_DIR`.

**Menorah.** The compatibility factory is covered by `tests/petz/native-legacy-menorah*.test.mjs` and
`tests/petz/test_native_legacy_menorah.py`, and by Case sessions in cats and dogs with the original descriptor and
converted films; no sound is missing and the original flags are unchanged.
`tests/petz/check_browser_native_legacy_menorah.py`: acquisition, held and resting animation, refresh and another
pickup and drop. Native identity 130 and the module path survive the refresh with a fresh owner; restored playback
covers `RestingA` frames 17 to 25 and `GrabbedA` frames 0 to 9. The start-up check of the published bundle
(`python -m tests.petz.check_native_application_bundle_browser --updates 20`) verifies that the Menorah descriptor
keeps original ID 11002.

The port's holiday lighting has separate component coverage in
[native-menorah-calendar.test.mjs](../../../tests/petz/native-menorah-calendar.test.mjs).
It checks short and long Kislev years, the local evening boundary, the shamash,
unchanged candle-body pixels, cached frame invalidation and the toy drawing hook.
These focused checks do not establish browser gameplay acceptance of the holiday overlay.

### Legacy mini-game prizes

```powershell
node --test tests/petz/native-mini-game-legacy-prizes.test.mjs tests/petz/native-mini-game-initialization.test.mjs tests/petz/native-mini-game-prize.test.mjs
python -m tests.petz.check_browser_native_legacy_prizes --runtime main
python -m tests.petz.check_browser_native_legacy_prizes --runtime worker
```

The Node tests check that the addition is the imported legacy toys without the Easter Egg, each with its own
`.toy` and resource inventory row; that all three tables keep their original rows, then the legacy rows, then the
original terminator, with one shared string owner per legacy name; and, over all 32,768 raw rand values, that
every row (original or legacy) gets exactly the `(rand >> 2) % n` share. For each of the five mini-games, the real
game and the real common Init in Dogz, Catz and Petz modes give each legacy name through GivePrize, with a
NativeRandom seed chosen to select it: 33 prizes per game.

The browser check imports the test male cat built for the run (`tests/petz/built_pets.py`; the results below used
a saved cat's file, before the check built its pet), admits it, and starts Scarab Crunch with a real press on the vase. During the round the live game's own GivePrize is called once per chosen
legacy prize, forcing only its one raw rand value to `index * 4`. Each prize must load from its own `.toy`, appear
at the prize point with its film and the smoke, stay after the round ends without play, go into the Case by hand,
come out of its own Case row, and return with the same ID after an abrupt reload. The default names are Menorah,
Feeder and Exotic Seeds I; `--names` takes others.

Because the room is populated, the check waits for ordinary behaviour instead of assigning state: while a host
visits, the original refuses the vase ("You can only have one pet out to play a game, including hosts") and the
check presses again later; the prizes lie on one another, so what a press takes from the one on top (that prize, or a
seed out of a seed box, which stays where it is) is set aside by hand and the press moves on to the next point of the
prize it wants; after the round and before the reload the check waits until every prize lies in the room, since the
cat may carry one (in one main run it carried the seed box as the round ended). With the built cat the Exotic Seeds I
box lay over the Menorah's middle, and a press that started again at the first point after each seed took a new seed
every time. The seeds a box hands out are toys of its module that are not saved (+366a clear), so once a prize is in
the Case the check requires that no saveable toy of its module is left in the room; the seeds stay where they were
set aside.

Results (Petz table, 68 rows): Snow Globe, Easter Basket, Vacuum, Sunflower Seeds, Exotic Seeds II and
Roach Motel on the main runtime; Menorah, Feeder and Exotic Seeds I on the worker. Each was given at its own row
(57 to 67), loaded from its own `.toy` (the seed boxes also load their first seed), showed the smoke, went into the
Case and out again, and kept its ID across the reload.

Open:

- Dogbed and Skateboard have not completed the reload step through the prize path. They were given, stored and
  retrieved on the main runtime and given on the worker; in the worker run the Dogbed dropped on the Case was not
  put away, which is not explained. Their own acceptance checks cover restoration after a refresh.
- In one worker run an Exotic Seeds I box that was not in the room at the reload (apparently carried by the cat)
  was not restored. Whether the original saves a toy a pet is holding was not checked.

A populated run of this check found the missing `+0c` answer of the ssBringProp plan, since fixed; see
[a sprite a pet holds](../world/toy-interactions.md#a-sprite-a-pet-holds-drawing-carrying-and-tugging).

## Propeller Plane, ordinary clocks and Wicker Basket acceptance

**Propeller Plane.** `tests/petz/native-propeller-plane*.test.mjs` and `tests/petz/test_native_propeller_plane.py`
include the Shell rectangle storage used for off-screen placement and slowing on screen. The Case session
(`check_native_propeller_plane_original`) adds one hundred flight updates, pickup, a gentle drop and queued
removal; the flights show both directional films and off-screen pauses, and none lands naturally within one hundred
updates. `tests/petz/check_browser_native_propeller_plane.py`: launch with the mouse, both direction films, natural
slowing and landing, pickup, placement and refresh. ID 130, all 37 adjective values and the settled rectangle
`[516,578,594,624]` are kept. No random value, speed or actor state is injected. A flick delivered across two
native timer updates can correctly become a gentle drop, so the check repeats the real mouse input up to five
times. Not covered: restoration of a flight in progress.

`node --test tests/petz/native-propeller-plane-input.test.mjs` exercises two same-frame flicks through native
pointer input in the Family Room. The direction selects its own generated film and changes the plane's position
and draw bounds during flight. The first flight slows on screen through `LandA` and `RestingA`. The player
catches the second flight and gently drops the same actor, restoring its physical state. This fixture keeps the
loose plane in place after landing. The browser probe covers full ground physics, Case acquisition, original
artwork and refresh.

**Art Deco and School clocks.** `tests/petz/test_native_simple_clock.py` and the clock component tests cover the
smaller owner layout, the hold and physical callbacks, the clock hands and sound selection; the Case session is
`check_native_simple_clocks_original`. `tests/petz/check_browser_native_simple_clocks.py`: wall mounting, both
raster lines of the clock hands, natural minute-change callbacks, refresh with the same IDs 130 and 131 and exact
wall rectangles, and restored pickup and mounting. The checkpoint also saves the exact original Physical byte; its
regression covers replacement of a stale option, the original save gates and removal mode, unchanged live owner
bytes, and a fresh native clock reading the committed floor-state byte.

<a id="cuckoo-clock-public-remount-and-refresh"></a>

**Cuckoo Clock remount and refresh.**
`python -m tests.petz.check_browser_native_cuckoo_clock_remount --runtime worker|main --out <new folder>` takes the
stock Family Room clock through pickup and remount, a committed checkpoint, an abrupt reload, Go To back to the
Family Room (a fresh start opens in the Adoption Center) and a second remount. No actor, clock, random value or
placement flag is injected. Original `+19c` completes its shared drop callback and leaves WORD `+3c7c` at zero
before later updates; a non-zero starting overlay is not required. Both runtimes reload signed ID 100, rectangle
`[405,9,468,80]`, all 37 properties and the separate Physical byte 0, with depth -50000, into a fresh runtime; the
second remount and 40 further updates pass. `tests/petz/native-cuckoo-clock-remount-observer.test.mjs`,
`tests/petz/test_native_cuckoo_clock_remount_acceptance.py` and `tests/petz/test_native_cuckoo_clock_remount_transform.py`
cover the passive observer, the saved-state oracle and the served callback branch (the last on a controlled
delegated body, not a world of original resources). Not covered: the hourly cuckoo sounds, use by a pet, and
native Close of the runtime discarded by the reload.

**Wicker Basket.** `tests/petz/native-wicker-basket.test.mjs` and `tests/petz/test_native_wicker_basket.py` cover the
factory, resources, holding and sound, including the shared sound-index callback that acquisition reaches and a
Host cast found missing in play (canonical-table regression with the complete original RTTI hierarchy). The Case
session is `check_native_wicker_basket_original`. `tests/petz/check_browser_native_wicker_basket.py`: Case
retrieval, a Tennis Ball put inside, carrying both, a refresh that keeps IDs 130 and 131 and the containment, and
another carry. Input follows the 60-pixel capture margin of the original Case scrollbar with incremental mouse
movement.

## Tall Stool and Easter pair acceptance

**Tall Stool.** Its complete original module text equals the Short Stool's, with its own art and module identity.
`tests/petz/native-tall-stool.test.mjs` covers native construction, auxiliary selectors, nested automatic frames,
pointer identity, clean-up after an exception and the captured Host continuation;
`tests/petz/test_native_tall_stool.py` is the source test. The Case session (`check_native_tall_stool_original`) and
`tests/petz/check_browser_native_tall_stool.py` pass: carrying and placement, the registered ledges, and a refresh
that keeps the native identity. Natural riding by a pet is not established.

**Easter Basket and Egg.** `tests/petz/native-legacy-easter-basket.test.mjs`, `-egg`, `-construction` and `-original`
and `tests/petz/test_native_legacy_easter.py` pin the complete original bodies, the exception maps, the named
translations of virtuals from the earlier game to Petz 5, distinct history and film offsets, the non-Area Host
RTTI, original saveability and every preserved and converted resource. The original-resource film test covers
all ten Egg variants and 130 Trans and Smash playback steps.

- **Refill origin.** `tests/petz/native-legacy-easter-refill-position.test.mjs` uses the converted Basket frames and
  native Filmstrip playback: ordinary release behaves as before, three self-refill sequences return to the same
  resting rectangle, and only the Basket's self-source route preserves the origin. The source check pins the
  original Reset, Toy release and Filmstrip Update, the absent `UsedA` group and the nine-pixel difference of the
  source centre. This is the fix of
  [the Basket descending when its Egg is taken](../world/bugs/original/easter-basket-descends-when-its-egg-is-taken.md).
- **Soak.** The Easter batch of `tests/petz/native-toy-soak-original.test.mjs` (cats and dogs): extraction and
  replenishment with the mouse twice, gentle placement, a high release, arming, the original breaking frames 13
  to 25, retirement and one hundred ordinary updates. No sound is missing.
- **Browser.** `tests/petz/check_browser_native_legacy_easter.py`: Egg extraction, replenishment and breaking,
  refresh, another extraction. The Basket's ID survives with a fresh owner. A loose Egg is deliberately absent
  after the refresh because its original GetSaveable flag is zero; the restored Basket supplies a fresh Egg inside.
  A broken Egg retires when its film ends. Ten extractions (three each at the presentation settings 20, 40 and
  60, one after reload) keep the `DroppedA` to `RestingA` playback and a steady native drawing origin; the
  settings are not measured frame rates.

#### Easter Basket restored position

Original HostLoad restores the rectangle before resource initialisation sets frame 0, so the first resting
transition shifts the Basket by (1, 10); the uncorrected port reproduced the shift on two successive reloads. The
correction, applied only to a loaded Basket, establishes the real `RestingA` frame basis after InitToy and before
nested loading, without changing queues, random draws or saved bounds
([record](../world/bugs/original/easter-basket-shifts-when-restored.md)).
`tests/petz/native-legacy-easter-restoration.test.mjs` fails with the original ordering and passes two loads with
the correction; the real Basket HostStuff, Egg creation and deferred self-release run, while asset initialisation
and Egg parenting are selected boundaries.

In the browser, two refreshes keep the resting rectangle `[565,430,744,555]`, drawing origin `[351,120]` and
Basket ID 131. Each restored Basket has one replacement Egg; extraction stays stable and dragging still moves the
Basket. These are checks of the resting pose, not replay of an arbitrary saved animation.

## Red Toy Car first held frame

A car freshly taken from the Case must be visible before its first placement on the floor. The port's
scene-removal dispatcher skipped the car's own +200 override (`10002d40`) and chose the generic `GrabbedA` and
`RestingA` names, which its original SPR lacks: the first held rectangle had zero area and an empty group at frame
0. The route now uses the car's directional removal body with its `GrabbedSE`/`SW`/`NW`/`NE` selection.

`tests/petz/native-red-toy-car*.test.mjs` and `tests/petz/test_native_red_toy_car.py` cover all four headings through
real scene membership on the original SPR and keep the custom notification overrides.
`tests/petz/check_browser_native_red_toy_car.py`: the first observation after acquisition shows `GrabbedSW` frame 18
with bounds 77 by 75 and 2,625 changed pixels in the target crop, the same as after a floor drop and pickup. The
check uses the default presentation setting only.

## Blue and Green Carpet acceptance

The two original carpet modules have identical code and separate artwork and IDs (10146, 10147).
Green Carpet's [original blue descriptor](../world/bugs/original/green-carpet-described-as-blue.md) is
corrected only at first initialisation.

- **Components.** `tests/petz/native-carpet-construction.test.mjs`, `tests/petz/native-sprite-carpet.test.mjs`,
  `tests/petz/native-carpet-review.test.mjs`, `tests/petz/native-carpet-scene-query.test.mjs` and
  `tests/petz/test_native_sprite_carpet.py` pin the shared code, the executable base methods, all root, Host and
  interface slots, constructor frames, the rolled-state options, the obstruction rules and every original
  resource. The factory tests require green 3 and blue 5, the original descriptor order and exactly two random
  draws; restoration keeps all 37 saved values and the rolled option without a draw.
- **Carpet over a Hole.** `tests/petz/native-carpet-hole-interaction.test.mjs` and
  `tests/petz/native-sprite-hole.test.mjs` cover a dispatch the port had omitted: an overlapping canonical Hole
  receives its inherited SetUsed (`4a88f0`) when a carpet unrolls. The real-heap check uses constructed Carpet and
  Hole actors, a real Host vector, default scene enumeration and virtual dispatch; a Hole that does not overlap is
  unchanged, and copied, unknown and Host tables are rejected. `python -m unittest tests.petz.test_native_sprite_hole
  tests.petz.test_native_sprite_carpet` pins the Hole entries `+20`, `+28`, `+274`, `+278` and the Carpet's original
  order of type query, overlap and SetUsed.
- **Carpet over a Hole, in the browser.**
  `python -m tests.petz.check_browser_native_carpet_ground_hole --runtime worker|main --out <new folder>`. After Pause
  in the Back Yard, one original `MakeHoleHere` call at a validated ground point makes the Hole (a controlled
  set-up, not natural digging). A Blue Carpet found by Case search and dropped on it reaches one completed
  original overlap and exactly one canonical Hole `+274(0)` callback; the same Hole stays live, the Carpet is
  unrolled and 40 further updates pass. `tests/petz/native-carpet-ground-hole-observer.test.mjs` and
  `tests/petz/test_native_carpet_ground_hole_generated.py` cover the observer. Not covered: filling or sealing the
  Hole, Mouse Hole and Lair behaviour, natural digging, persistence.
- **Case session.** `check_native_carpet_original --species both`.
- **Browser.** `tests/petz/check_browser_native_carpet.py`: roll and unroll input, pickup, a refresh that restores
  both identities and their distinct rolled states, and another interaction. With `--lamp` the Blue Carpet's
  natural Float animation under the Genie Lamp is observed; overlapping objects keep their original obstruction
  effect, so the worker lamp run puts the carpets on clear floor. Green Carpet floating is not established.
- **Checkpoint.** The live checkpoint uses the original option names, signed actor IDs and four-byte rolled
  values. It does not consult Shell +2d, which the original clean-up sets only immediately before destruction.
  `tests/petz/browser-carpet-checkpoint.test.mjs` covers live carpet, clock and picture persistence, the
  disabled-world and saveability gates, unchanged actor bytes and atomic failure of publication.

### Legacy Skateboard viewport bounds

The imported Skateboard's movement reads the canonical Shell rectangle's numeric `left`, `top`, `right` and
`bottom`. Reading anonymous `field0/4/8/c` properties from that rectangle gave undefined values: a visible board
could turn round early, a return on the right used the wrong edge, and a board beyond the left edge could miss its
return. This is a correction of the port; original assets and save layouts are unchanged.

- `tests/petz/native-legacy-skateboard.test.mjs` uses real Shell storage: visible boards, exact edge contact,
  boards fully outside, both directions, and viewports starting at 0, -100 and 150, with the original
  deceleration, floor query, number of random draws, placement, heading, countdown and scratch lifetime.
  `tests/petz/test_native_legacy_skateboard.py` pins the original `Move` body at RVA `1890`, which reads four Shell
  DWORDs at `2ac`, and its strict outside comparisons.
- `tests/petz/native-legacy-skateboard-behavior-original.test.mjs` selects the goal, the plan and the riding cue
  for the built test male cat and male dog; later world updates are the original's. The kick's speed is the game's
  draw, 10 to 19 (20 to 29 when the rider faces the board's way), and Move takes 2 off before its viewport test and
  stops the board below 10, so a kick of 10 or 11 stops the board at its first Move, before that test. The pet then
  rides again through the same selection, at most five rides, and a ride without a viewport test must have had such
  a kick. The test observes real Move calls through the canonical Shell rectangle: every Move completes, the strict
  outside return comes only for a board wholly outside the viewport, and at least one Move is inside it. Both boards
  retire through the original actor path. In the recorded run the cat's first kick was 19: the Moves at speeds 17,
  15 and 13 found the board inside the viewport (the last two across its left edge), and the Move at 11 found it
  wholly outside and took the outside return. The dog's first kick was 11 and stopped the board at its first Move;
  his second, 17, gave Moves at 15, 13 and 11 inside the viewport, the last across its right edge.

```powershell
$env:PETZ_GAME_DIR='<Petz 5 installation>'
$env:PYTHONPATH='tests/petz/fixtures/legacy-skateboard-candidate;.'
node --test --test-name-pattern='selected original Skateboard behavior' tests/petz/native-legacy-skateboard-behavior-original.test.mjs
```

This is selected coverage on original resources. It does not establish that a pet chooses to ride, riding in the
browser, or a boundary return in the browser.

### Legacy Dogbed publication

The Dogbed uses the source-hash compatibility mappings: native toy ID 14000 and registered state key 0x7000, which
leaves the stock Scarecrow Ragdoll and Sled IDs alone; both registry orders execute their distinct original state
bodies. Tests: `tests/petz/native-legacy-dogbed*.test.mjs`, `tests/petz/test_native_legacy_dogbed.py`,
`tests/petz/test_native_legacy_dogbed_behavior.py`.

`tests/petz/native-legacy-dogbed-behavior-original.test.mjs` takes a male cat and a male dog through the selected
custom goal, the registered plan, state entry with script 83, state exit and retirement of the toy; saved bytes
and final native owners are unchanged. That is selected behaviour, not evidence that a pet chooses the bed.
`tests/petz/check_browser_native_legacy_dogbed.py`: acquisition, pickup and drop, a refresh that keeps the toy's ID,
file name and rectangle, and a restored pickup. The start-up check of the published bundle verifies the
compatible ID 14000 beside the existing descriptors.

### Medicine Bottle publication

The Medicine Bottle is the original direct `ToySprite` subclass `Sprite_Botl_M1`. Its construction, property,
target-query, drop and update bodies are covered by `tests/petz/native-medicine-bottle.test.mjs`,
`tests/petz/native-medicine-bottle-construction.test.mjs` and `tests/petz/test_native_medicine_bottle.py`, and it has a
Case session in cats and dogs.

`python -m tests.petz.check_browser_native_medicine_bottle --runtime main|worker` takes the Bottle and a Blue Dog Food
Bowl from the Case, doses with the mouse held through `TurnOverA` and `SquirtA` (Bowl `SetMedicated(1)` and
`SetUsed(0)`), refreshes, finds both IDs and positions kept, and doses again. The Bowl's medication flag resets on
refresh, as its original constructor and save format specify; the objects persist. Not covered: a pet eating the
medicated food or being cured.

### Catnip Plant acceptance

`tests/petz/native-catnip-plant.test.mjs`, `tests/petz/native-catnip-construction.test.mjs` and
`tests/petz/test_native_catnip_plant.py` cover the original module identity and resources, all overridden root
slots, the four-byte factory and eight-byte base constructor scopes, reloads of the live virtual base after
callbacks, the order of properties and random draws, signed feeding geometry, storage of the sound output and
unlinking of the Case reference before playback.

`python -m tests.petz.check_native_catnip_original --species both --growth` adds, to the Case session, a separately
labelled component phase: ten native bites, then the unchanged regrowth timers through stages 4, 3, 2, 1 and 0,
which return the amount to 100. No pet goal is forced and no random value changed.
`python -m tests.petz.check_browser_native_catnip --runtime main|worker`: carrying and drop, a refresh that keeps ID
130 and the exact rectangle, another pickup. Eating by a pet is not established.

### Bug Barn and Roach Motel acceptance

```powershell
python -m tests.petz.prepare_native_bug_barn_candidate
python -m tests.petz.check_browser_native_bug_barn --runtime main
python -m tests.petz.check_browser_native_bug_barn --runtime worker
```

`tests/petz/native-bug-barn.test.mjs` and `tests/petz/native-bug-barn-construction.test.mjs` cover the factory owners,
the two distinct module identities, typed clean-up of construction, round trips of the raw pointer head, the
captured Host continuation and the original five MouseSprite slots with live callback replacement.
`tests/petz/test_native_bug_barn.py` pins complete body hashes, the named imports of both game versions, the
distinct cadence of 15 and 21 updates and all four extra edge pixels of the older artwork. Case sessions pass for
both toys in cats and dogs.

The browser check takes both toys from the Case together: distinct IDs 130 and 131, held frame 0 and resting frame
15, ordinary counter cycles, a refresh that keeps module, ID and rectangle exactly, and a restored pickup. Natural
cockroach activity and selection by a pet are not established.

## Xmas family and refresh acceptance

### Christmas toy SetUsed dispatch

- `tests/petz/test_native_xmas_decorations.py` includes all five original `+274`/`+220` targets, the original SPR
  groups and SetUsed's real branch.
- `tests/petz/native-xmas-toy-use.test.mjs` exercises the real pet-bump caller, the canonical factories, pending
  pet references and the sound boundary between speeds 29 and 30, and reaches a real Ornament Box through the
  Ball's collision body and the shared toy dispatcher. Its fixture uses a null film for the branch without a
  resource; that the published films have no `UsedA` is established by the source test.
- Browser, with an admitted male dog: Case acquisition and dispensing create the Tree, both boxes and both
  decorations. A selected call through the real pet locomotion dispatcher invokes each actor's `+274` with the dog
  as source; every call records that pet as the pending source, a null holder and zero stack frames before and
  after, and 50 ordinary updates follow. Two natural observations of 200 updates caught no bump, so this
  establishes the dispatch, not the natural trigger.
- Browser, Tree returned to the Case: the Tree actor retires while the same Ornament Box and Ball remain; during
  ordinary updates the Ball moves and the Box's pending source reference names that Ball, which is a natural
  observation of the collision.

The published Xmas Tree, Ornament Box and Light Box use 44 original resources (924,636 bytes).

```powershell
$env:PETZ_GAME_DIR='<Petz 5 installation>'
python -m tests.petz.check_native_xmas_original --species both --batch all
$env:PETZ_XMAS_DISPENSE='1'
python -m tests.petz.check_native_xmas_original --species both --batch xmasornaments
python -m tests.petz.check_native_xmas_original --species both --batch xmaslights
```

The all-colour runs cover real box clicks, held children, release, one hundred ordinary updates and retirement.
`PETZ_XMAS_DISPENSE='return'` selects the bounded workflow that returns a matching decoration; both species pass
return and deletion of a loaded Light. The tests keep the native random stream and pet interaction, so a colour
that a populated run did not sample is not an observed branch.

```powershell
python -m tests.petz.prepare_native_xmas_candidate
python -m tests.petz.check_browser_native_xmas --runtime main
python -m tests.petz.check_browser_native_xmas --runtime worker
```

The browser check: Case acquisition, two decorations, carrying the Tree, an independent wall Light of colour 3,
refresh, a third ornament, native Close, readback in a fresh page and another Close. A passive wall planner uses
the real hanging regions and obstacle rectangles and changes no state. Tree ID 132 with its newest three rows and
wall Light ID 135 of colour 3 survive. This establishes one decorated Tree and a standalone Light. It does not
resolve the identity ambiguity of the original's sequential list for a mix of empty and decorated Trees.

`tests/petz/native-xmas-tree.test.mjs`, `-box`, `-decoration`, `-construction` and `tests/petz/test_native_xmas_tree.py`
cover construction, resources, container input, animation, teardown and source ordering sensitive to callbacks.
`tests/petz/browser-xmas-tree-checkpoint.test.mjs` uses the real native loaders: a 100-row LKV list, deferral while
input is held, rollback on quota, suppression of unchanged writes, native Close overwriting the newest list, and
standalone Light options.

### Tree storage across cabinet retirement

A Tree put away in a Cabinet lost decorations: under the original writer, which runs only at shutdown, a change
from two to three rows restored two; and a later checkpoint of the port could erase even unchanged state of a
room the player is not in by rebuilding global ordinals from the live registry. The PR fixtures load generated
Tree and Away filmstrips into the production loader. Cabinet placement selects the sixth Away frame and updates
the Tree's bounds before native PutAway packs its decorations. For a local comparison using the original
`Xmas Tree.toy` in the prepared asset tree, set `PETZ_VERIFY_RETAIL=1` when running the same Node suites.

Tree state is published with the rows of its parent Host. Versioned sidecars bind each decoration list and
257-byte state to its exact 692-byte saved row, the row index and the Host's row count; an explicit zero is
authoritative. The parent-row writes are verified before sidecars and migration claims are published, and the
checkpoint journal commits the generation together. Original saved rows and pet formats are unchanged. A fresh
Tree from the Case does not consume old Tree state. Legacy ordinal data stays available for migration of a saved
Host, with claims recorded only when the matching Host payloads are published; identity that an already ambiguous
original ordinal save never stored cannot be recovered. See also the
[bug-fix record](../original-game/README.md#bugs-of-the-original-game) and [Toys](../world/toys.md).

- `tests/petz/native-tree-host-payload.test.mjs`, `-options`, `-persistence`, `tests/petz/native-tree-host-migration.test.mjs`
  and `tests/petz/browser-xmas-tree-checkpoint.test.mjs`: real HostSave and HostLoad scopes, equal and remapped IDs,
  invalidation of a metadata-only checkpoint, real `Tree.loadState`, preservation of an empty registry, distinct
  Tree rows after the registry is reordered, explicit zero, large LKV data, native write failures and journal
  rollback; one composed migration test proves durable rollback, a keyed restart and consumption of the next
  existing legacy record.
- Moving the Case in this workflow exposed its missing `+20` type query; the canonical Case query and the
  inherited rejection routes `+280`, `+288` and `+2c0` are covered by `tests/petz/native-case-phases.test.mjs`,
  `tests/petz/native-case-tree-drop.test.mjs` and `tests/petz/test_native_case_phases.py`. The selected rejection
  test of a drop inside the Tree reaches the real setters and physics entry, then stops on a controlled native
  exception; it does not establish complete physics.
- Browser, both runtimes: over eight durable boundaries, Kitchen Tree A (ID 141) goes from two decorations to
  three and into the Cabinet, while a fresh Family Room Tree B (ID 131) starts with an explicit zero and receives
  one. Both states are in the same committed generation. A refresh restores B's one decoration while A's three
  stay with the room the player is not in. Re-entering the Kitchen and taking A out rebuilds its three children
  and publishes its three-row state under the Kitchen parent.

This is a bounded workflow with two Trees. It does not establish decoration by a pet, other containers, or
recovery of ambiguous legacy ordinal identities. Returning a Tree to the Toy Case retires it; taking the catalog
entry again constructs a fresh Tree.

### Legacy Feeder acceptance

```powershell
node --test tests/petz/native-legacy-feeder.test.mjs tests/petz/native-legacy-feeder-construction.test.mjs
python -m unittest tests.petz.test_native_legacy_feeder
python -m tests.petz.check_browser_native_legacy_feeder --runtime main
python -m tests.petz.check_browser_native_legacy_feeder --runtime worker
```

The published `Feeder.toy` keeps its original SHA-256 and native ID 10189. Its adapter from the earlier game keeps
the two constructor random draws, compatible Bowl ownership, bites of twenty units, the one-portion Full and Empty
groups, the refill and use chances, foley and guarded drawing. The original artwork has no front-overlay groups
and none is invented. The source test pins complete bodies, the earlier Bowl constructor semantics, canonical
slots, exception metadata and all eight original film groups.

The Case session passes in cats and dogs. With `PETZ_FEEDER_USE=1` its selected consumption component takes five
bites (80, 60, 40, 20, 0), refills with one observed native use and plays all 26 `NudgeEF` frames without replacing
random values or timers; this is not a pet feeding by itself. The browser check: `GrabbedFull` frame 35 and
`RestingFull` frame 37, a refresh that keeps ID 130, module and rectangle, and a restored pickup.

### Legacy Snow Globe acceptance

```powershell
node --test tests/petz/native-legacy-snow-globe.test.mjs tests/petz/native-legacy-snow-globe-construction.test.mjs tests/petz/native-legacy-snowflake.test.mjs
python -m unittest tests.petz.test_native_legacy_snowflake
python -m tests.petz.check_browser_native_legacy_snow_globe --runtime main
python -m tests.petz.check_browser_native_legacy_snow_globe --runtime worker
```

The published `Snow Globe.toy` keeps its original SHA-256. Its exact-hash LoadInfo adapter gives it ID 14003, so it
does not collide with Surprise (10177).

The construction suite has a regression for leaving a room: a Globe with active weather and a live flake leave
together, the Globe resets its weather and the flake removes itself. Browser: the Globe is taken from
the Case and shaken with real mouse input until weather is active, with falling and melting flakes parented to
it; after a refresh the same Globe is at the same position with no weather and no flakes, and a pickup works. The
worker check shakes with direct pointer moves about 60 ms apart, because polling state between moves is too slow
for the Globe's window of 20 samples. Snowfall indoors limited by date was not exercised in the browser.

#### Populated Snow Globe sorting and recovery

With a cat in the Back Yard, shaking the Globe slowed the worker from 20.01 to 1.423 updates per second;
sorting took 83.15% of sampled CPU time. Two faults of the port were behind it:

- **Sorter guard.** A real Snowflake's raw allocation exposes its canonical execution record but failed the
  sorter's wrapper-identity guard, so every flake took the slow comparison. The guard now accepts exactly a live
  base allocation with an own data property identical to its canonical execution record; foreign wrappers,
  interior views, getters, backing overrides and changed records stay on the live comparison path. Regressions
  compare raw, canonical and live-fallback sorting of real Snowflakes (final order, indices and dirty flags).
- **Particle drift after the parent retires.** The particle's Host +4 route reaches its original drift and wind
  routine after inherited history. A retired parent no longer causes a read through a null or freed pointer:
  local drift, falling and melting continue, and parent wind applies only while the captured reference is live.
  The original routine lacks this guard, but the corresponding Case-retirement lifecycle of the original was not
  proved, so this is recorded as a compatibility correction and not as a fix of the original.

After the correction, the instrumented worker run measured:

| Phase | Updates per second | Median output and publication | Median total update |
| --- | ---: | ---: | ---: |
| Before shaking | 19.94 | 10.98 ms | 22.68 ms |
| Active snowfall, 24 to 43 flakes | 18.68 | 18.32 ms | 38.97 ms |
| After the Globe's return to the Case | 19.90 | 10.73 ms | 21.72 ms |

Returning the Globe frees its owner and clears the parent reference on all remaining flakes, which then drain by
themselves. Sorting takes 3.71% of the corrected active profile. Before and after are not a matched ratio: the
restored wind routine changes the use of random draws and the trajectories.

`tests/petz/check_browser_native_snow_globe_performance.py` repeats the scenario without instrumentation or a
profiler. It imports the test male cat built for the run (`tests/petz/built_pets.py`; the table below was measured
with a saved cat's file, before the check built its pet), disables pet autosave through General Options and rejects a measurement during which autosave was enabled, attempted or pending. Every baseline sample
precedes acquisition of the Globe and asserts no Globe and no flakes. It requires at least 4 updates per second
and 25% of the same run's baseline during snowfall and after clean-up, 125 active updates, a real return to the
Case, exact retirement of the Globe's owner, null parent references, a bounded natural drain and a Close with no owners.
The gates are broad so that they catch the collapse without depending on exact timing of the machine.

```powershell
python -m tests.petz.check_browser_native_snow_globe_performance --runtime worker --evidence-prefix <new folder>
python -m tests.petz.check_browser_native_snow_globe_performance --runtime main --evidence-prefix <new folder>
```

| Runtime | Baseline | Active snowfall | After drain | Flakes at Case return | Updates to drain |
| --- | ---: | ---: | ---: | ---: | ---: |
| Worker | 20.04 | 19.98 | 20.00 | 28 | 169 |
| Main | 20.02 | 19.90 | 20.00 | 40 | 297 |

(Updates per second. These results predate the autosave guard of the check.)

### Marble Vase acceptance

```powershell
python -m tests.petz.check_native_marble_vase_original --species both
python -m tests.petz.check_native_marble_vase_original --species both --contents
python -m tests.petz.check_native_marble_vase_original --species both --flowers
python -m tests.petz.prepare_native_marble_vase_candidate
python -m tests.petz.check_browser_native_marble_vase --runtime main|worker
python -m tests.petz.check_browser_native_marble_vase_flower --runtime main|worker
python -m tests.petz.check_browser_native_marble_vase_flowers --runtime worker --phase plant
python -m tests.petz.check_browser_native_marble_vase_flowers --runtime main|worker --phase vase
python -m tests.petz.check_browser_native_filled_vase_case_return --runtime main|worker --out <new folder>
```

`tests/petz/test_native_marble_vase.py` covers the exact module, every root and Host override, eight complete
container bodies, all five exception maps and the inherited Seed placement slots; the Node tests cover the Vase's
geometry, ownership, admission of a canonical saved Host and shared hold points.

- **Empty Vase.** Case sessions in cats and dogs; with `--contents` the session selects original flower growth and
  admission and then carries with the mouse (naturally timed growth is not claimed). The browser check retrieves
  the Vase, carries it, refreshes, restores ID 130 and rectangle `[752,411,791,458]` and picks it up again.
- **One Daisy** (`check_browser_native_marble_vase_flower`): ordinary input, watering, unchanged timers and random
  draws. A Daisy is grown, put in the Vase and carried with it; after a refresh Vase ID 130 and flower ID 132 are
  kept and the pair is carried again. The flower stays unrooted after restoration. Original Seed initialisation
  resets the growth stage and chooses the variety, so those transient values are not required to be equal. The
  loader correction this found has a Vase and Daisy construction regression.
- **Filled Vase returned to the Case** (`check_browser_native_filled_vase_case_return`), with the potted Flowers
  toy: mouth insertion and return of the filled Vase reach original Case admission. The Vase's original
  `removeAlpo(1)` changes its deletion flag from zero to one; its original deletion calls Host save with
  `persist=0`, removes exactly the keys `Host Marble Vase 131's ListSize` and `AlpoInfo`, and marks the contained
  Flowers owner for removal (these are observed removal callbacks, not proof that the keys held saved rows).
  Taking the catalog entry again gives a different, empty Vase owner that legitimately reuses numeric ID 131;
  both old owners stay retired and unregistered through forty further updates.
  `tests/petz/test_native_filled_vase_case_return_acceptance.py` and `tests/petz/test_native_filled_vase_case_return_generated.py`
  cover delegation, negative cases of failure and order, and real canonical deletion of Vase and Flowers. This
  exercises Case retirement, not the Vase spilling from a shelf, and not a return with a Daisy or all nine
  flowers.
- **Authored Case return and retrieval.** `node --test tests/petz/native-filled-vase-case-inventory.test.mjs`
  passed one round trip. The native Vase admits potted Flowers and saves their Host row. Returning the Vase
  through the Case removes both actors and deletes the existing `ListSize` and `AlpoInfo` options. A native
  Case inventory press creates a new, empty Vase that reuses the old ID and leaves the catalog intact. The
  installed browser probe covers the pointer-delivered return, original artwork and subsequent room updates.
- **Every flower, Case session** (`--flowers`): each of the nine flower kinds is grown to full bloom (growth
  selected by the component), picked with the native grab and released over the mouth with the cursor. All nine
  go in; a Catnip Plant released the same way stays in the room, and a picked Carrot (60 pixels held) is refused
  by the original width rule. The Vase Host is then saved through Host::Save (the AlpoInfo rows exceed 2,048 bytes
  and go to a `.lkv` file) and loaded into a fresh Vase of the same Host name: every flower returns inside through
  the Vase's own admission, unrooted, and a carry of the restored Vase moves them all.
- **Every flower, browser** (`check_browser_native_marble_vase_flowers`), in two phases. The plant phase takes each
  seed kind from its box, drops it in the Back Yard bed, waters it until it roots, and saves the browser profile.
  The vase phase reopens that profile: the original restore brings each rooted plant back at stage 1; each is
  watered to full bloom, picked and released over the mouth, and the potted Flowers follow. Held widths at release
  were Daisy 34, Tulip 28, Carnation 27, Rose 32, Violet 19, Exotic Seeds I 51, Exotic Seeds II 47, Sunflower 40
  and Flowers 39 to 40 against a 39-pixel Vase; all nine went in, and a Catnip Plant fell onto the lawn. The
  filled Vase was carried, the page refreshed, and the same Vase ID held the same nine flower IDs, unrooted; a
  second carry moved them all. The plant phase ran on the worker; the vase phase passed on both runtimes from
  that profile, every flower going in at its first release.

The flowers check depends on growth timers, on where the seeds settle and on what walks about in the Back Yard.
It therefore fixes five things:

- **No host pet and no mice.** Both phases set Hosts Options to "No hosts" for the Back Yard and, in the Back Yard,
  turn on Scene > Mouse Holes Closed (the original's own option, Shell `+3ef`; the recorded runs ticked it in General
  Options, where it was then, and the check has not been run since it uses the menu); both are saved with the profile, and the vase
  phase requires that no pet or Mouse is in the Back Yard. Presses and drops go to the sprite on top: drop
  candidates are asked from the top, and the shared drop test (`4a7890`) answers 1 for a sprite whose rectangle
  holds the dropped toy's centre or the mouse point, which ends the search before the Vase is asked. With a host
  pig about, a press on the Case's Marble Vase row made no Vase, the Violet could not be picked (the plant beside
  it was picked instead), and a flower released while the pig's rectangle held its centre landed on the lawn. A
  Mouse (`5b7124`) that runs into the standing Vase pushes it: in a traced run the Vase, held by nothing, took
  speeds between 1 and 7 and moved 83 pixels in about 150 updates. Whether a plant in the bed refuses a drop over
  the Vase in the same way was not isolated.
- **A plant already at full bloom is not required to rush.** `Sprite_Seed::SetRush` (`4a23f0`) stores the lesser of
  its argument and the stages left, so at stage 0 the can's `SetRush(3)` gives 0 and only a shorter growth timer
  is taken; the port does the same (`tests/petz/native-garden-toys.test.mjs`). Every restored plant blooms on its
  own timer (1,280 to 1,439 updates; 896 to 1,007 for the Exotic seeds), and plants that settled close together
  are watered together. A watering passes when the rush rose or the plant is at stage 0.
- **A press reads the toy again.** Each try reads the toy's rectangle, takes first the points no other toy covers
  and waits while a pet covers the point. The Vase has twelve grip points, because the flowers standing in it
  cover its middle.
- **A release waits for the game's cursor to rest**, unchanged across two updates, since a toy released while the
  cursor moves is thrown; the Vase is put down again if it does not stand within 45 pixels of its place.
- **A flower that lands on the lawn is released again**, up to three more times, each release waiting until no
  pet's rectangle covers the mouth point or the flower's centre. The Catnip Plant, which must be refused, is
  released once.

### Fish Food and Goldfish Bowl acceptance

```powershell
python -m tests.petz.prepare_native_fish_pair_candidate
python -m tests.petz.check_browser_native_fish_pair --runtime main
python -m tests.petz.check_browser_native_fish_pair --runtime worker
```

The component and source tests of the pair pin the original module identities, complete methods and exception
clean-up, canonical interfaces and film owners, resource groups, and the order in which callbacks capture and
read. The original Food plays all 53 frames; the Bowl mask test covers 44 frames. The Fish component advances
1,100 updates through both films and the native feeding and swimming groups; its parent and held-food boundaries
are selected, and a separate drift test on the real factory uses the canonical virtual dispatcher with no point
override. Case sessions pass in cats and dogs.

Browser, with no actor, trait, timer or random value written: Bowl 130 creates Fish 131 by itself; Food 132 is
retrieved separately. Carrying the Bowl keeps its nested child. Holding Food over it sets the real FishInterface
and reaches the feeding animation; dropping the Food elsewhere clears the signal. A refresh keeps all three
identities, the exact Bowl and Food rectangles and exactly one nested Fish, and feeding works again.

### Flea Circus acceptance

```powershell
python -m unittest tests.petz.test_native_flea_circus
node --test tests/petz/native-flea-circus.test.mjs tests/petz/native-flea-circus-construction.test.mjs tests/petz/native-flea-circus-original.test.mjs
python -m tests.petz.check_native_flea_circus_original --species both
python -m tests.petz.prepare_native_flea_circus_candidate
python -m tests.petz.check_browser_native_flea_circus --runtime main
python -m tests.petz.check_browser_native_flea_circus --runtime worker
```

The source test pins the original module hash, all six complete actor and factory bodies, the exception handling
of constructor and destructor, every root and Host slot against the original ToySprite table, the exact clock and
random gates and the original animation groups. The component tests cover callbacks in source order, suspension
of the inherited update, canonical construction, auxiliary selectors, a real borrower unwind, and the original
film queue: 83 steps with two complete acts of 41 frames, one sound request and restored grabbing at rest. The
component selects the trigger; it does not claim a natural random event or playback on a sound device.

The browser check uses ordinary input and the unchanged native random stream and waits for an act to happen by
itself (observed at updates 1302 to 1383 on main and 1141 to 1225 on the worker; polling samples some of the
frames, not every one). After a refresh, toy ID 130 and rectangle `[560,371,771,497]` are restored and the toy is
picked up and dropped. The Case session passes in cats and dogs with no sound missing.

### Jack O'Lantern acceptance

```powershell
python -m unittest tests.petz.test_native_jack_o_lantern tests.petz.test_native_jack_o_lantern_pet_slots
node --test tests/petz/native-jack-o-lantern.test.mjs tests/petz/native-jack-o-lantern-construction.test.mjs tests/petz/native-jack-o-lantern-pet-routing.test.mjs
python -m tests.petz.check_native_jack_o_lantern_original --species both
python -m tests.petz.prepare_native_jack_o_lantern_candidate
python -m tests.petz.check_browser_native_jack_o_lantern --runtime main|worker
python -m tests.petz.check_browser_native_jack_o_lantern_pets --runtime main|worker
```

The source test pins the original module and program hashes, twelve complete actor, factory and helper bodies,
all inherited virtual slots, the exception maps and the exact clock, chance, proximity and reaction gates. The
component and factory tests cover constructor and destructor scopes, the captured order of callbacks, all five
goal and emotion outcomes, the 0x6c8 reaction frame and reference lifetimes, suspended insertion into a manager,
typed clean-up and canonical selector and RTTI behaviour. A regression on real Oberon storage runs both the
periodic and the reaction query through default scene traversal: native Oberon +0x10 is the existing embedded
reference `field4.fieldc`, which the port had projected wrongly.

The Case session passes in cats and dogs with no sound missing. The empty-roster browser check observes the
original resting animation, refreshes with ID 130 and rectangle `[615,387,679,459]`, and picks up and drops the
restored toy. The cooldown and scary bytes reset on reload, as the original constructor specifies.

**With pets.** `tests/petz/test_native_jack_o_lantern_pet_slots.py` pins the register-indirect call slots of `1890`
and `1440` and the targets `+10`, `+18`, `+314`, `+3a0`, `+410`, `+414` and `+47c` of every PetSprite class in the
original program and the 32 breed modules. `tests/petz/native-jack-o-lantern-pet-routing.test.mjs` drives the real
Jack factory actor's `+2ec` through the toy update router over a real scene snapshot of eight pets with real module
tables (Russian Blue, Alley Cat, Siamese, Bunny, Chihuahua, Bulldog, Dalmatian, Pig) and real pet bodies; only the
inserts into the Goal and Emotion managers are recorded. Seeded runs reach goals 105, 28, 47, 9 (real dogs only)
and 92 (510 and, scared, 473) and emotions 4 and 6. Two more cases run a pet's ShiftSprite update and the player's
tug while a dog holds the Jack. `check_browser_native_jack_o_lantern_pets` (`--reactions N`, default 3; `--minutes
M`, default 8) imports a built male cat and female dog, admits both, and drops the Jack gently beside them
until the Jack's own reaction stamp `+3c68` has advanced the required number of times with no page, worker or
runtime error. Nothing native is injected.

## Bugs

- [Bumping a Christmas toy stopped the game](../world/bugs/port/bumping-a-christmas-toy-stopped-the-game.md) (port): The Christmas toys' +274 had no handler.
