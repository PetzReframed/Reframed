# Beach, South Seas and Arabia checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified in the three travel rooms with temporary theme items: the Beach (waves, deliveries, the crab and its
shells), the South Seas (the Ship, themes, the host's gems and doubloons) and Arabia (vase lids, themes, the host's
gems and scarabs). The rooms' behaviour is described in [Beach and South Seas](../world/beach-and-south-seas.md), [Arabia](../world/arabia.md) and
[Hosts](../world/hosts.md); the original's own oddities are in [quirks](../original-game/quirks.md).

Unless a section says otherwise, the browser checks here run the published page in headless Edge with their own
empty storage, enter rooms with the real Go To menu, reload the page for an abrupt refresh, and end with the game's
Close, which must leave no native or platform owner. They force no random number, clock or actor state. A check
that selects a branch says so; a selected branch is evidence for that branch, never for how often it occurs. Checks
that take `--evidence-prefix` or `--out` write their record to a new folder and refuse an existing one.

## Beach ambience at widescreen edges

[native-beach-wide-ambience.test.mjs](../../../tests/petz/native-beach-wide-ambience.test.mjs)
uses authored filmstrips and actual native prop storage to exercise cloud and
plane entry from both sides, movement across the old frame and retirement at
the expanded edges. It covers stock and restored Beach, Classic placement,
random draw consumption and the unchanged authored sky region. Restored wave
placement checks both ends of the expanded horizontal range. These are
component checks for the [ambient entry defect](../world/bugs/port/beach-ambience-starts-at-old-frame.md),
not browser gameplay acceptance.

[Wave pixel checks](../../../tests/petz/native-wide-beach-wave-drawing.test.mjs)
exercise horizontal stretching, all native sprite encodings, transparent and
partial-coverage pixels, live palettes, frame changes and viewport clipping.
[Wave geometry checks](../../../tests/petz/native-wide-beach-wave-geometry.test.mjs)
exercise current and previous footprints, motion capture and clearing after
a surge leaves the room. Classic and stock Beach retain their native drawing.
These focused checks do not establish browser gameplay acceptance.

## Restored South Seas shore wash

The [widescreen shore wash](../world/beach-and-south-seas.md#restored-widescreen-shore-wash)
has focused component checks using constructed native Beach filmstrips and
native room surfaces:

- [Water pixel checks](../../../tests/petz/native-wide-south-seas-water.test.mjs)
  exercise fixed frame placement, entry, retreat, exact dry-ground restoration,
  native fractional coverage, premultiplied blending and lighting. They check
  coverage-based contact including transparent holes and reject malformed runs
  before drawing. Fractional presentation samples do not change integer contact
  queries or the original Beach's one-frame-per-tick timing.
- [Wave clock checks](../../../tests/petz/native-wide-south-seas-wave-clock.test.mjs)
  cover Beach's initial and repeated randomized delays, strict twentieth-tick
  polling, deadlines measured from wave starts, duplicate updates and long gaps.
  Fractional presentation reads cannot advance the clock or consume random draws.
- [Loader checks](../../../tests/petz/browser-wide-south-seas-water.test.mjs)
  exercise backdrop-only requests, missing pictures and obsolete asynchronous decodes.
- [Room delivery checks](../../../tests/petz/native-asset-store-south-seas-beach.test.mjs)
  verify that the South Seas gate loads and registers its Beach dependency.
- [Room integration checks](../../../tests/petz/native-wide-south-seas-water-integration.test.mjs)
  exercise native resource and module validation before background changes,
  resource lease release, immediate drawing for photos, lighting replacement,
  repeated cycles, dry pauses across lighting changes, simulation-only scheduling,
  stale-room guards and teardown. Consecutive presentation
  snapshots own their pixels and skip duplicate ticks, discontinuities and fades.
- [Background composition checks](../../../tests/petz/browser-frame-background.test.mjs)
  exercise background-only publications, stationary and moving foreground
  occlusion, pet underlays, viewport offsets and worker transfers.
  [Display checks](../../../tests/petz/browser-frame-background-display.test.mjs)
  cover 40/60 FPS phases, delayed pose headers and retirement of old wave frames.
- [Contact checks](../../../tests/petz/native-wide-south-seas-wave-contact.test.mjs)
  exercise native twentieth-tick cadence, eligible pets, exact water coverage,
  sender retention, reference cleanup and event processing into the wet byte
  and GoalPainted. [Debug checks](../../../tests/petz/browser-debug-south-seas-wave.test.mjs)
  follow the shared water bounds and crest through advance and retreat.
- [Frame publication checks](../../../tests/petz/native-world-frame-publication.test.mjs)
  exercise animated background publication without dirty actors and one animation
  update per publication. [Runtime export checks](../../../tests/petz/test_runtime_assets.py)
  exclude obsolete water atlases in
  `RuntimeAssetsTests.test_widescreen_export_requires_complete_room_set_and_checks_copied_bytes`.

The focused water, clock, room integration, contact and restored ship group passed
31 checks. These cover the 31-tick animation, randomized pauses and native resource
contract. Their execution does not establish the appearance of decoded artwork
or browser gameplay acceptance.
A separate bounded diagnostic decoded the installed day, night and rain backdrops
and rendered the actual Beach wave and Beach Ball sprites through the native
blitter and presentation compositor. Full scenes and crest crops at the midpoint
between frames 13 and 14 were visually reviewed. The stationary sprite's pixels
and final native endpoint remained exact. This is selected-frame evidence, not
an observation of a complete live wave cycle.
Browser gameplay acceptance has not been run for this effect and is not
established by the Beach wave checks below.

## Restored South Seas pirate ship

The [restored room ship](../world/beach-and-south-seas.md#restored-room-pirate-ship)
has separate resource and movement coverage. The
[resource regression](../../../tests/petz/restored-south-seas-native-ship.test.mjs)
passed with the actual converted restored room set and an authored canonical
resource payload. It checks rejection of a corrupt archived ship before
installation, deferred loading, retained backdrop and frame metadata, profile
switches, source-byte ownership and released resource leases. That fixture does
not establish rendering of the actual Petz 5 ship.

A separate bounded diagnostic inspected the actual 101-frame Petz 5 ship and
rendered it through the native pixel blitter. Frames 16 through 93 contain visible
pixels. The [movement regression](../../../tests/petz/native-restored-south-seas-ship.test.mjs)
covers restored-room scheduling and native Classic cadence. In widescreen it
covers the native cadence of the cropped edge frames, the dock and the turn
beyond it, the whole frame nearest the edge at its native distance from it,
crossing steps held longer in proportion to the added distance, movement on
every update with no stall or step back inside a crossing, unchanged waiting
turns, repeated voyages and viewport changes without advancing the frame. Its
strips are authored, the finest with nine arrival and nine departure frames.
Existing [area checks](../../../tests/petz/native-south-seas-area.test.mjs) and
[waiting-loop checks](../../../tests/petz/native-south-seas-ship-wait.test.mjs)
cover the Petz 5 behavior, and the
[Disable Ship check](../../../tests/petz/native-south-seas-ship-disable.test.mjs)
covers the Scene switch. The focused movement, area, waiting-loop and Disable
Ship group passed 20 checks with `PETZ_GAME_DIR` set, including the waiting-strip
case that reads the original ship. A separate diagnostic ran the 101 frame
rectangles of the Petz 5 ship through the placement update by update. In
widescreen each cropped frame showed for two updates as in Classic. In a
crossing the whole ship moved 2 to 5 pixels on every update while arriving,
slowing towards the dock as the original does, and 4 to 10 while leaving. It
stopped only on reaching the dock or the frame nearest the edge. A voyage whose
first three departure draws failed took 444 updates against 262 in Classic.
The separate actual-sprite
diagnostic establishes the source frame and pixel-blitter evidence described
above.
The [backdrop loader](../../../tests/petz/browser-wide-south-seas-water.test.mjs),
[palette checks](../../../tests/petz/native-wide-beach-lighting.test.mjs) and
[native integration](../../../tests/petz/native-wide-south-seas-water-integration.test.mjs)
passed 11 focused checks for lighting installation and native ship masks. Fresh
composites of the actual ship in night and rain were visually inspected for
muted colors and intact edges. Browser gameplay acceptance has not been run for
the restored ship.

## Beach temporary-owner refresh

```powershell
python -m tests.petz.check_browser_native_travel_temporary_refresh --runtime main --scene Beach
python -m tests.petz.check_browser_native_travel_temporary_refresh --runtime worker --scene Beach --species 0
```

`--scene` is `Beach`, `Arabia` or `South Seas`; `--species 0` or `1` installs only the Catz or only the Dogz
resources (see [single-species start-up](startup-and-loading.md#single-species-production-startup)); without it both
are installed. Both runtimes passed for the Beach with both species and with each single species.

What the Beach run verifies:

- **Temporary owners are not saved.** The live checkpoint follows Beach KillTemp `0x100035c0`: the crab at `+ca4`
  always; the theme at `+c6c` only with the original Area and non-Alpo Host casts; and, without recursion, the
  Host's Match(0) candidates whose adjective 2 equals 26, skipping unavailable actors through `+68`. This keeps the
  original [shell clean-up](../original-game/quirks-world-and-interface.md#leaving-the-beach-clears-away-its-shells), which also removes
  a Diamond the player brought. Shells and themes that are carried or were taken to another room survive; the
  room's own crab does not. Resource names and classes do not select what is excluded, and live flags and ownership
  are not changed. This is a rule of the port's checkpoint, not a change to the original game.
- **The saved toy survives.** The committed Host keeps the Green Flying Disk (ID 114). Its row is decoded
  independently from the inline registry bytes and the indirect LKV options (`tests/petz/native_checkpoint_options.py`):
  ID, module, selector, all 37 properties and rectangle are equal live, saved and restored. With Catz only,
  RealFillOnce `0x10002d60` creates no Disk (mode 0) and with Dogz one (mode 1); the runs observe no stock row and
  one row respectively, before and after the refresh.
- **Exact inventory.** Four registered props with canonical root and Host tables: two clouds at `+c94` and `+c98`,
  the plane at `+c9c` and the Ocean Wave at `+ca0`, each with its allocation size and its own loaded film (groups
  Cloud1A, Cloud2A, planeright, planeleft, PropA present). The wave keeps its one-variant configuration without hold
  or day and night, three empty dependency vectors and the canonical carried-toy reference. There are no Lairs or
  ledges. Leaving frees the four actors and films, removes them from the registry and clears the Area pointers;
  re-entry creates new owners, and an abrupt refresh rebuilds the same inventory. Tokens are compared only within
  one native world.
- **After the refresh** the inventory is exactly the newly linked theme, the optional entry owners and the saved
  toys. In the recorded runs the theme was a Fish Bone before and after; the worker run had a Hermit Crab and a
  Green Shell before its checkpoint, the main run neither, and a main Catz run had a crab, which the rule excluded.

Component coverage: the checkpoint and Beach component tests cover direct and actor Host lists, unrelated toys of
the same class, cleared and wrong-Area references, other adjective values, protection of unavailable actors, and
clean-up of the temporary vector when the query fails. Carried and exported items and injected failures are covered
only there, not by a pet's behaviour in the browser.

Original evidence for the adjective read: `tests/petz/test_native_alpo_sprite_tables.py` (needs `PETZ_GAME_DIR`)
audits 612 original AlpoSprite classes. All use `+18c = 0x4206c0`, whose bytes read `+3ac4 + index*4`; adjective 2
is therefore `+3acc` with no override in that inventory. Toys restored from earlier games use the port's shared
`+18c` dispatch with the same property storage and are not part of the 612.

Not covered: whole wave cycles and timers, natural wash-up, carrying by a pet, every optional combination, sound,
and a room with pets in it.

## Beach player-toy wave observation

```powershell
python -m tests.petz.check_browser_native_beach_wash_away --runtime worker --toy green-shell --evidence-prefix <new folder>
```

The check unlocks toys through Cheat Options, takes one from the Case and places it with the pointer in the crest
strip, then watches the wave for at most 3,000 updates or 240 seconds. It assigns no geometry, wave phase, random
number or native time.

This is an observation, **not an accepted wash-away**. Worker runtime, one run:

- The default Bone cannot be used: held, its rectangle is 77 by 40 pixels, taller than the original crest strip of
  at most 30 pixels, and the check stops before placing it. A Green Shell fits. Its frame origin and bounds change
  from GrabbedA to DroppedA and RestingA; the check compensates once by a measured pick-up and drop of the same
  actor.
- The wave took the Green Shell at tick 936 on crest 2, the first crest after placement. The shell stayed directly
  Area-owned and unheld while sinking until tick 952. Its last stored top was 715 - 8 = 707, short of the 718 the
  deletion test needs, and no `+6c(1)` call occurred. At tick 3085 the actor was still live, registered and hosted
  by the Area.
- The original bytes explain this: when the wave's Prop ends it resets and moves into the Crib, which stops its
  Area updates, and the next Wave Start clears the carried reference without deleting the toy
  ([quirk](../original-game/quirks-world-and-interface.md#a-beach-wave-can-stop-sinking-a-toy-before-deletion)). The observation shows
  no fault of the port, and does not show that no capture ever ends in deletion.

The checkpoint taken before the capture excluded the free shell under the shell clean-up rule. That exclusion is not
evidence of a deletion. A refresh check must accept a newly created entry Green Shell whose numeric session ID is
reused; identity is established by the old actor's native lifetime and the saved rows.

Not covered: a deletion by the wave, the refresh after one, the Close of that run, and the main runtime.

## Beach natural wave delivery observation

```powershell
python -m tests.petz.check_browser_native_beach_delivery --runtime worker --evidence-prefix <new folder>
```

One visit, bounded by 12 crests, 6,000 updates or 360 seconds, with nothing forced. One visit per runtime was made
and **no natural delivery was seen**: the worker run had 12 crests in 5,778 updates with all 24 chance decisions
false, the main run nine crests with all 18 false. Both closed without owners. The runs exercise the natural crest
and chance path and its clean-up; ownership, velocity, SetUsed and checkpoint eligibility of a naturally delivered
toy need a delivery and remain unverified. The absence of a delivery in two visits is not a fault.

## Beach selected wave delivery and basket retention

```powershell
python -m tests.petz.check_browser_native_beach_selected_delivery --runtime worker --evidence-prefix <new folder>
python -m tests.petz.check_browser_native_beach_selected_delivery --runtime main --target-delivery Driftwood --evidence-prefix <new folder>
python -m unittest tests.petz.test_browser_beach_projection_oracle -v
```

The check lets the original chance draw happen once and replaces only its result, so that the first crest delivers.
Toy selection, placement, initialisation, ownership and velocity stay the original's. `--target-delivery Driftwood`
also runs the whole original toy selection, consumes its draws, and then substitutes Driftwood once before the
unchanged factory and physics. The visit has one crest and 6,000 updates or 360 seconds; a selected toy that cannot
be grabbed, saved or put in a basket ends the run as incomplete, without another draw.

Then the player unlocks toys, takes a Wicker Basket from the Case and drops the delivered toy into it; leaves for
the Family Room and returns; pauses, and reloads the page.

- **Worker, Red Shell** (the original's own selection): at tick 355, crest frame 15, the consumed chance returned 0
  and the selected branch chose Red Shell with velocity (-5, -30).
- **Main, Driftwood**: at tick 175 the original selection returned Hermit Crab before the substitution.
- In both, the Basket (ID 133) and the toy in it (ID 132) are the same after leaving and returning. The paused
  checkpoint equals the owner rows captured in the same task and the browser storage. After the reload both are
  restored; an observer maps each saved ID to the allocated ID instead of assuming that loading keeps IDs. Module,
  selector and all 37 properties match the saved rows.
- **Rectangles.** Toys are compared with their exact saved rectangle, except Driftwood, which shares the Stick's 3D
  initialisation: HostLoad applies the saved rectangle, then InitToy chooses new unsaved rotations and projects the
  frame. Saved `[278,572,370,604]`, native bounds `[-45,-17,46,15]`, result `[278,572,369,604]`: left and top must be
  exact, right and bottom must equal the natively projected size. There is no general tolerance.
  `tests/petz/test_browser_beach_projection_oracle.py` covers this rule, the rejection of wrong anchors, bounds,
  identities, ownership and properties, and that the original selection runs once while only the first selected
  name changes.

This establishes retention of a contained toy in the Beach for these two toys. It does not cover carrying to
another room in the hand, other delivered toys, natural selection frequency, use by a pet, or disappearance by the
wave. The Red Shell selection is verified on the worker only, the Driftwood substitution on main only.

## Beach pet-held item survival and departure drop

`tests/petz/check_browser_native_beach_held_exit.py` with its fixture `tests/petz/native-beach-held-exit-fixture.mjs`
verifies what happens to a themed item a pet holds when the player leaves the Beach.

```powershell
python tests/petz/check_browser_native_beach_held_exit.py --runtime main --out <new folder>
```

The check builds a sow for its run (`tests/petz/built_pets.py`; its fixture selects the instruction for a pig). The
results below are the built sow's (`Dogz/Pig.dog`), on both runtimes.

The pet is admitted and the Beach entered through the game's own commands. One original BringSpriteToSprite
instruction names the room's stock themed item and the cursor; goal construction, references, insertion, approach
and pick-up are the game's. The fixture writes no pose, action, event, plan phase or random result. The check
requires the reciprocal ScriptSprite attachment, the original holder query and an item Host equal to the pet's
Host; passive observers pass Beach KillTemp and the pet's Drop through exactly once and record their order.

- **Worker** (Stick, ID 133, root RVA `24e4`) and **main** (Stick, ID 131, root RVA `24e4`), the unforced stock
  choice of each run: the instruction is selected at tick 122 (worker) and 113 (main), the sow holds the Stick in
  State 24 (goal 7, plan 64) by tick 188 and 232, and the item is still attached before and after KillTemp (ticks
  194 and 237). The original Drop of the same tick then clears the attachment and puts the item into the Beach being
  left, before the scene changes to the Family Room; the Drop observer saw a second call in that tick, with nothing
  attached any more.
- On return (ticks 244 and 287) the same object, token, ID and table is directly owned by the Beach, beside a newly
  created stock item with another token. The item is not taken to the Family Room.

Both runs stayed inside the bound of 1,200 updates or 60 seconds (122 updates and 7.4 seconds on the worker, 174
updates and 10.2 seconds on main) and closed without owners. The earlier runs with a saved pig's file held a Fish
Bone on the worker and a Stick on main. Not covered: other themed toys and shells, travel with an item in the
player's hand, a page refresh, natural choice of the goal, and a completed Bring.

## Beach Crab in a retired container

`tests/petz/native-beach-container-retirement.test.mjs` (in the hosted component list) covers a crab that is deleted
while inside a container. A Basket accepts the crab although the Case refuses it. When the Case takes the Basket,
the Basket's Host destructor queues the contained crab and the crab's deleting destructor runs. The Beach's crab
slot would then hold a freed pointer; the port's destructor clears the slot only when it holds exactly that crab in
a canonical Beach. A second case keeps a newer crab and an unrelated room sprite: other rooms use the same offset
for other fields, hence the table guard. The Case's refusal of the crab and the Basket's retirement of its children
are unchanged. The deletion is driven by the test; drawing, the checkpoint and save and reload are outside it.

## Scene behaviours in the Beach and South Seas

`tests/petz/native-scene-behaviours-original.test.mjs` runs three behaviours on the travel fixture
(`tests/petz/native-scene-travel-fixture.js`, which lists the Beach, South Seas, Salon and Circus). They are long
tests: several minutes for the crab and the boomerang, about 25 for the Chest.

Every LnZ load of a 3D toy (a Fish Bone, a Stick) reseeds the C runtime's random numbers from `GetTickCount / 17`
(`native-lnz-sections.js`). A fixture with a constant tick count replays the same draws on every visit, and the
Beach then never draws its crab; these tests make the tick count follow the simulated clock, as the page does.

- **Hermit Crab.** A male cat goes to the Beach and back until a visit draws the crab. The crab must walk out when
  its wait runs out (1,000 to 1,199 ticks), move, and go into its shell (300 to 2,299 ticks) when a pet's rectangle
  overlaps its own. The overlap is read as the crab reads it, in its own update: the pets' rectangles and the
  crab's just before that update runs. After it a hiding crab shows its HideA frame and the pet may have walked on,
  so a pet that touched only the crab's edge no longer overlaps it. Nothing is synthetic beyond the travel fixture.
  In the recorded run the fourth visit drew the crab. It walked out at tick 1,472 for a walk of 1,147 ticks; 41
  ticks later one pet's rectangle overlapped its own in its update, and it went into its shell for 1,021 ticks.
  After that update no pet overlapped its HideA rectangle.
- **Red Boomerang.** The boomerang is placed on the sand by name, as a Case row would place it (synthetic). The
  player presses it, carries it six steps and releases it with a 153-pixel step (m = 5: four crossings, speed 25,
  turn 0.07 a tick). Each crossing of the thrown heading must lower the count and come within 120 pixels of the
  throw point; off-screen jumps are allowed only from beyond a screen edge. The boomerang must land at the last
  crossing, slide to rest, and draw the cat (goal 47 with the boomerang as target).
- **Treasure Chest.** The General Options box "No Host Characters in Scene" is ticked (synthetic). The test builds
  its own cat, a male B+W Shorthair of age 33. The South Seas sound list names `env_ocean08.wav`, which the module
  does not ship ([quirk](../original-game/quirks-world-and-interface.md#half-of-the-south-seas-surf-is-silent)); the test records the
  missing sound as a diagnostic, as the page does. Visits repeat until one draws the Chest. The player closes the
  Case and drops the Chest beside the cat, and again every 200 updates while the cat has no goal on it, up to eight
  times. A pet must investigate the Chest (goal 47), then choose to play with it (goal 70, PlaySprite) and swat at
  it in State 62 under Plan 96, the only plan goal 70 takes for a toy with adjective 8 = 100. One swat must
  connect: the Chest, at rest and not held, leaves the swatting pet's update with a speed within 1 of 50 (100 minus
  half its adjective 8), headed within 50 angle units of the pet's rotation, and is more than 40 pixels away within
  five updates. See [a swat needs the paw within 50](../world/toy-interactions.md#a-swat-needs-the-paw-within-50).

Tests of the faults these behaviours exposed in the port: `tests/petz/native-toy-boomerang-crab.test.mjs` (a walking
crab's Area listing answers its Match by address), `tests/petz/native-pet-state-locomotion.test.mjs` (State 4's
action 20 is `PickFrom3(0x17, 0x18, 0x18)`) and `tests/petz/native-alpo-drop-targets.test.mjs` (the South Seas ship
and the Beach clouds, plane and wave keep Alpo's drop slots). `tests/petz/test_native_pet_state4_alternate_action.py`
and `tests/petz/test_native_scene_prop_drop_slots.py` pin the original bytes.

Seen in play on the worker runtime and in the Node fixture, with no test:

- **Circus host.** With a male cat in the Circus a Dachshund host (`dh-circhost`) arrived about 530 updates after
  entry and again later in the visit. Neither visit took the 30% goal branch; a gift needs that branch and then a
  20% draw, so 6% of hosts bring one. In the Node fixture the first host attempt passes its gates at update 137 and
  stops, because the fixture installs no Dachshund breed.
- **Short Stool.** Dragged from the WagonShelves to the floor, it is investigated by both cats (goal 47) and
  registers its two ledges. In 3,000 updates no pet stood on it.
- **Closet garment on the floor.** A Pink Bow dropped beside a cat eleven times sends events 2, 3 and 4 with the bow
  to the cat's queue. In 5,800 updates no goal took the bow.

## South Seas host-gift attachment adapter

The South Seas host brings one of seven gifts: Ruby, Diamond, Emerald, Sapphire, DoubloonA, DoubloonB, DoubloonC.

**Components.**

- `tests/petz/native-south-seas-gift-attachment.test.mjs` runs the unchanged private gift-entry body with the real
  pick-up `invoke` and `attach`: model-ball lookup arguments `[3]`, then the ScriptSprite attachment with direction
  0, mode 0, action -1 and the order of initialisation, Area, attachment, parent and SetUsed.
  `tests/petz/test_native_south_seas_area.py` pins the original sequence of thirteen push and call instructions and
  the `RET 4` of the model-ball lookup. Together they give the pick-up arguments `(toy, ball, 0, -1, 0, 1, 0)`,
  including the third argument, which is unused.
- `tests/petz/native-south-seas-host-goal-ownership.test.mjs` builds the real heap attachment, GoalToken and manager
  insertion and checks the gift ring and the cursor ring. The constructor's two by-value references are retired by
  GoalToken `0x51a460` alone; a caller that retires them again corrupts the intrusive ring, and the test has a
  negative case for that.
- A Wool or Burlap Scratching Post in the room: the canonical RVA `2448` is a 12-byte reference head whose original
  slot 0 imports `XDLink::Detach` at `0x4032e0`, a plain detach without a `+c` payload or release. The port routes
  it by authenticated identity during owner retirement and ring transfer; copied module and RVA identities are
  rejected. Without this the Close failed on unlinking such a head.

**Browser, every gift.**

```powershell
python -m tests.petz.check_browser_native_south_seas_gift_completion --runtime worker --gift DoubloonB --out <new folder>
```

All seven gifts passed on both runtimes. Each run records the original 50% goal draw, 10% gift draw and seven-way
draw before the declared selection, removes its hook, and verifies: the reciprocal held attachment; the whole
public exit with retirement of the host; that the gift allocation stays; that the native 692-byte row, all 37
properties and the rectangle before Init equal the committed storage and a fresh HostLoad, including namespace and
signed ID resolution. The game is paused before the reload so that the checkpoint is settled. Later animation may
change the rectangle.

**Browser, with the seven-way draw kept.**

```powershell
python -m tests.petz.check_browser_native_south_seas_host_gift --runtime main --evidence-prefix <new folder>
```

This check fails, with a saved male dog and with the built male dog it now imports alike; the
cause is not established.

Without `--gift-index` the gift is the game's own choice; `--gift-index 0..6` consumes the real draw and then
selects the index, recording both. The host's arrival and the 50% and 10% branches are selected once. Recorded
runs: worker Sapphire and main Diamond (ID 132, attached at ball 7, goal 42 requested, 100 ordinary updates, public
exit, the gift then Area-owned and unheld, one row in each checkpoint generation, path, name, ID, selector and 37
properties kept across the reload); and worker DoubloonA by index 4, where at tick 131 the host's own tug-goal path
dropped the coin into the Area and it was saveable and kept after the host left.

**The offer to the player (Goal 42)** has been seen only in part, for a selected DoubloonB:

- On the worker and in one main run, the original phase-0 decision took its direct-departure branch into phase 3
  and Plan 34 (ticks 109 and 101); the host kept the gift.
- In another main run, Plan 22 with action 78 and State 25's event-3 drop detached the gift into the Area at tick
  113. The single pick-up click then missed: the coin was still in the air (rectangle `[514,348,539,373]`, then
  `[513,399,538,409]`). The check now waits for five stable rectangle samples, at most 10 seconds or 100 updates,
  before its one click; no run has reached the click since.

Not established: a completed hand-over to the player, natural frequency of the host and its gifts, and behaviour
with more pets in the room. In one early worker run the host and its coin were already gone at tick 295, before the
exit; the cause was not found and later runs did not repeat it.

## A cat catching a South Seas doubloon

`tests/petz/check_browser_native_doubloon_catch.py --runtime worker|main --out <new folder>` pins
[the fix](../world/bugs/original/held-doubloon-drawn-lying-flat.md) for a held
doubloon that was drawn as a dark flat oval below its holder
([the original's steps](../world/bugs/original/held-doubloon-drawn-lying-flat.md#a-pet-holding-a-doubloon-shows-it-lying-on-the-ground-below-it)).

The check adopts an Orange Shorthair through Pick A Pet, goes to the South Seas, sends back a host that came by
itself and requests DoubloonA with a host through **Scene > Room Items...**. A host that leaves with its gift is answered by
asking again, at most `--gifts` (10) times. World hooks record every named group a toy's filmstrip selects.

- The host's take must select "GrabbedA", with at most the strip's own "RestingA" before it. The doubloon strips
  have none: for their missing resting group the port queues the last frame of "DroppedA" straight on the
  filmstrip ([entry coins](../world/bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md)), which the
  hooks do not record.
- While the host holds the coin it must show "GrabbedA" (frame 0, a rectangle with an area) and select no dropped
  group; when the host lets go, a dropped group must play.
- The host is sent back and the cat is given goal 47 (investigate) toward the coin at priority 99, at most
  `--attempts` (20) times. The goal is synthetic; a cat has also been seen to take it by itself toward the room's
  own invisible doubloon and catch it.
- While the cat holds the coin it must show "GrabbedA" with no dropped group, inside the cat's rectangle.
- The run ends with Go To the Family Room and `--after` (300) updates there.

Edge, both runtimes: passed, before the entry-coin correction. The host's coin selected "RestingA" (its move into
the room; the strip has no such group), "GrabbedA", "RestingA" when let go, then "DroppedC" and "RestingA", and lay
flat on frame 50; with the correction a worker run recorded "GrabbedA", "DroppedC" and "RestingA". The
catch selected "GrabbedA" only; on frame 0 the coin's rectangle was (652, 544, 677, 567) inside the cat's (608, 457,
692, 565) on the worker and (139, 462, 164, 485) inside (125, 411, 237, 498) on main. Before the fix the catch
selected "GrabbedA" and then a dropped group, and the coin lay on frame 50 under the cat, for example (525, 633,
549, 642) against (489, 474, 578, 573).

## South Seas basket-contained theme retention

```powershell
python -m tests.petz.check_browser_native_south_seas_contained_theme --runtime worker --evidence-prefix <new folder>
```

South Seas KillTemp (`0x100020d0`) deletes its Ship, and deletes the linked theme only while the Area owns it
directly. The check unlocks toys, takes a Wicker Basket from the Case and puts the room's theme into it with the
mouse; it requires the Basket's Host admission (`0x493530`) before travel, because the cursor holder alone leaves a
toy Area-owned. Nothing else is forced.

Passed on both runtimes, with the theme each run drew (Coconut on the worker, Green Message Bottle on main):

- Across exit and re-entry the Basket stays parented to the South Seas and the theme stays its child, with the same
  token, ID, module, selector and 37 properties. The Ship is freed and replaced.
- Re-entry creates a new theme (a butterfly in both runs), which does not replace the kept one and, being directly
  Area-owned, is excluded from the checkpoint.
- The committed Host row holds the Basket (ID 132) and its nested row the theme (ID 131); both equal the settled
  live state and the restoration after reload, ID and rectangle included.

Not covered: a theme carried by a pet to another room, all eighteen themes, natural gifts, a pet using the Chest.

## Bounded South Seas pet-held theme attempt

`tests/petz/check_browser_native_south_seas_held_exit.py` is the South Seas counterpart of the Beach held-exit
check, with the same options and the same built sow.

South Seas has visiting hosts, the original Bulldog admiral and Tabby pirate (`native-room-hosts.js`). A host is a
second pet in the room, which the sow's logical group (she alone) does not allow: in the first runs with the built
sow a host was already in the room when she came in, and both runtimes stopped before the instruction. The Beach has
no hosts, which is why its check met none. The check therefore chooses No hosts for South Seas in Hosts Options
before it enters, as a player can (the setting the room's host policy reads, `native-room-host-policy.js`). The
results below are the built sow's, with no host; her group was ready on both runtimes with her as its one direct
resident.

- **Selected Coconut (worker and main): passed.** The hook `forceNativeSouthSeasThemedToy` asks for Coconut on the
  first entry only; InitTemp still consumes its selection draw, and the hook is removed right after InitTemp, also
  on failure. One original Bring instruction is inserted (tick 124 on the worker, 115 on main). The sow holds
  Coconut (ID 131, canonical `shel` class, `0x249c`) in State 24 on the worker and State 18 on main (goal 7, plan
  64; ticks 167 and 130), and it stays attached before and after the temporary clean-up (ticks 172 and 134). The
  original Drop of the same tick then clears the reciprocal links and puts it into the South Seas being left; a
  second Drop call in that tick, and later ones around the return, found nothing attached. On return (ticks 219 and
  186) the same object, token, table and ID is directly owned by the South Seas, beside newly selected stock; the
  return entry is not forced.

Both runs stayed inside the bound of 1,200 updates or 60 seconds (97 updates and 6.2 seconds on the worker, 71
updates and 4.8 seconds on main) and closed without owners. The earlier runs with a saved pig's file passed the
same selected Coconut on both runtimes; one more worker run with that file left the theme unforced:

- **Unforced theme (worker, saved pig's file): incomplete.** The eighteen-way selection gave a Red Butterfly (ID
  131, canonical `fbug` class, `0x248c`). The native pick-up gate refused it although it was available, not snagged
  and unheld. The fixture does not bypass the gate or draw again, so nothing after that point was verified.

Component tests cover the delegation of the original calls and all eighteen canonical theme classes. Not covered:
natural theme and goal frequency, the other themes, a refresh, a completed Bring, and export to another room.

## South Seas Treasure Chest

```powershell
python -m tests.petz.check_browser_native_treasure_chest --runtime main|worker
python -m tests.petz.check_browser_native_filled_chest_room_exit --runtime worker|main --out <new folder>
python -m tests.petz.check_browser_native_filled_chest_refresh --runtime worker|main --out <new folder>
node --test tests/petz/native-filled-chest-checkpoint.test.mjs tests/petz/native-filled-chest-persistence-original.test.mjs
$env:PETZ_TOY_SOAK='1'; $env:PETZ_TOY_SOAK_BATCH='chest'; $env:PETZ_TOY_SOAK_SPECIES='cats'; $env:PETZ_TOY_SOAK_UPDATES='100'
node --test --test-name-pattern='toy soak: .* with chest' tests/petz/native-toy-soak-original.test.mjs
```

The Chest is one of the South Seas' themed objects. In every browser check below its theme is selected by the
check's documented hook, which consumes the original draw: none of them establishes that the room chooses a Chest
by itself, and none observes a pet using it.

- **Latch and re-entry** (`check_browser_native_treasure_chest`, both runtimes). Real input on the latch opens and
  closes the Chest; re-entry checks its retirement and one fresh closed owner. Containment is not part of it.
- **Authored latch and containment.** `node --test tests/petz/native-south-seas-chest-input.test.mjs` passed
  with generated filmstrips. It starts with the Chest selected as the room theme and checks its translated latch,
  the held-press gate, the opening and closing frame timing, and the matching admission and grab rules. It also checks
  that the admitted ball keeps its Chest owner through closing and retires the Chest after removing the ball.
  Pointer delivery, natural theme selection, travel with a filled Chest and persistence are covered separately.
- **Authored checkpoint and restore.** `node --test tests/petz/native-filled-chest-checkpoint.test.mjs` passed all
  three cases. The suite checks the saved rows and loads a committed checkpoint in a fresh native heap. A
  temporary Chest leaves its Ball row in storage and `HostLoad` creates no actors. An ordinary Chest restores
  exactly one Chest and one contained Ball
  through the native download registry and toy factories, with both IDs, selectors, names, module identities,
  bounds and all 37 properties intact. The loaded actors receive authored filmstrips and the Ball points back
  to the new Chest Host. The installed probes cover original resources, Case use and browser refresh.
- **Containment with built pets** (the `chest` batch of the toy soak, cats and dogs, needs `PETZ_GAME_DIR`). The
  Chest and a Jingle Ball are placed by the native host beside an ordinary pair of pets built by the fixture. Real
  mouse input opens the latch, admits the ball, closes and carries the loaded Chest, verifies the child's matching
  movement of `(130, -80)`, checks the original refusal by the Case, and repositions and reopens the Chest. Both
  species pass 100 further world updates. Clean-up invokes the native `+6c` removal and ordinary updates; both
  owners are freed and the automatic-frame baseline is restored. Goals, random numbers, biology, holders and scene
  membership are not assigned.
- **Leaving the room with a filled Chest** (`check_browser_native_filled_chest_room_exit`, both runtimes). The Chest
  receives a Jingle Ball, acquired through the page, through its open latch. Real input closes, carries and
  releases the loaded Chest before Go To leaves the room. The original stored hold point of the parent and the
  native draw point of the child move by exactly the same displacement (recorded: `(-253, -71)` on the worker,
  `(-135, -54)` on the main runtime), compared without tolerance because resting and held artwork change the
  bounds. The observer requires the original room clean-up, the removal of the parent, the non-persistent
  HostSave(0), the callbacks that remove the saved keys, the removal of the contained child and the completed
  deletion of both owners in their native order; it does not assume that the removed option keys existed. Both runs
  then complete 40 updates and a Close with no tracked native owner.
- **Persistence, component** (the two Node files, on original resources). They select the save gate and shutdown
  context of the initialised Application; they do not run a whole Application Close. A temporarily linked Chest is
  left out of the saved Area although the nested Host row of its Ball remains, and the actual GetSprite and
  HostLoad in a fresh heap restore no reachable subtree. The positive control, an ordinary unlinked Chest, saves
  both 692-byte parent and child rows and reconstructs the same Chest and Ball IDs, modules, names and containment
  with new owners, followed by the original retirement. Unreachable nested option rows alone are therefore no
  evidence of a live orphan.
- **Abrupt refresh with a filled Chest** (`check_browser_native_filled_chest_refresh`, both runtimes). The Chest is
  selected, opened and filled with one Jingle Ball through the page; the theme override is removed before a
  committed idle checkpoint is observed passively. Pause holds the committed generation, and a full page reload
  discards the old runtime without a native Close. Both captures leave Chest 131 and Ball 132 out of the saved
  South Seas Area while Ball 132 stays in the nested row of `Host Treasure Chest 131`. In the fresh runtime, after
  the Adoption Center start and Go To South Seas, the completed original HostLoad restores no Area child, and the
  original InitTemp chooses a new theme by itself (a Blue Butterfly on the worker, a Green Message Bottle on the
  main runtime in the recorded runs), each legitimately reusing ID 131. No load of the old child Host occurs. Forty
  updates, reciprocal parent membership of the live toy and a Close of the new runtime pass with no tracked owner.
  This establishes that the tracked subtree is excluded and where the fresh theme comes from. It is not an audit of
  registry ancestry, proof of the old runtime's teardown, or continued old Chest contents, and a fresh Chest theme
  was not sampled.

**Routes by which a filled Chest could persist, by reading the original.** Grabbing with the cursor changes the
Chest's holder but leaves its South Seas parent unchanged, so the original KillTemp still deletes it on exit. The
Chest's catalog flags are `0x1`, while admission to the Case requires bit `0x2`. A pet's attachment refuses its
adjective 8 value `100` before the shelf gate or any attachment change. Containment in the Wicker Basket requires
Baskable (`+365c`); the Chest's constructor clears that byte, so an overlapping drop returns `1`, not the `2` needed
for admission to the Host. These are verified limits of those routes, not a claim that no Chest can persist; no
flag, ownership or native rule was changed, and no browser check with a bypassed predicate was run.

Not established: an original Application Close with the filled old Chest; a Chest the room chose by itself; pet
use. The condition for placing a fresh unheld Doubloon is in
[South Seas contents](../world/room-contents.md#south-seas-themed-table-and-later-objects).
## Arabia and South Seas temporary-theme refresh

```powershell
python -m tests.petz.check_browser_native_travel_temporary_refresh --runtime main
python -m tests.petz.check_browser_native_travel_temporary_refresh --runtime worker --scene Arabia
python -m tests.petz.check_browser_native_travel_temporary_refresh --runtime worker --scene "South Seas"
```

Without `--scene` the check visits Arabia and the South Seas once each and again after an abrupt refresh through
the Adoption Center. It passed on both runtimes (exact inventories).

- **Themes are not saved while the room owns them.** The conditions are the original's: Arabia KillTemp
  `0x10001c30` (link `+c98`, direct parent equals the Area) and South Seas KillTemp `0x100020d0` (link `+c90`, Host
  casts to this Area and not to AlpoSprite). The live checkpoint excludes exactly those owners and changes no save
  flag, link or parent; themes carried or taken elsewhere, unsaveable toys and toys the player added keep their
  original eligibility. After the refresh the committed Host has no theme row and exactly one theme is hosted and
  linked. Sampled themes: Genie Lamp, Olive Treat Dish, Snake Basket, DoubloonB, Pirate Skull, Treasure Chest,
  Parrot Plush, two Message Bottles and Coconut. A reused numeric session ID is valid: these are new temporary
  owners. This is a rule of the port's checkpoint, not a change to original play.
- **Arabia inventory.** GoTo `0x100012e0` creates four canonical StaticVaseLid actors at Area `+c88`, `+c8c`, `+c90`
  and `+c94` (indices 0 to 3), each registered once, Area-hosted, visible, at depth -50000, with its loaded SPR.
  Their bounds equal the original film rectangles `[518,244,553,255]`, `[651,222,674,247]`, `[805,302,845,317]` and
  `[911,265,952,283]`; the two ledges are `[177,352,242,358]` and `[330,170,445,175]`. Leaving runs `0x10001a60`:
  the four lids are freed, leave the registry and their Area slots are cleared, while the ledges stay. Re-entry and
  an abrupt refresh give four new lids and the same two ledges, with no saved Host row.
- **South Seas inventory.** Before and after the reload Area `+c8c` names one registered canonical Ship (`0x3c74`
  bytes) with its original root, Host and head tables, not saveable, owned by the South Seas or the Crib. Its
  `0x150`-byte film has the module tables `495c` and `4938`, loaded SPR mode 1, and one each of OnscreenA (first 0,
  count 51), WaitA (51, 10) and OffscreenA (61, 40). There are no ledges or Lairs. Original routines: InitTemp
  `0x10001b00`, the Ship constructor `0x10001110`, Init `0x10001250` (loads `PirateShip.spr`), KillTemp `0x100020d0`
  through the destructor `0x10001210`. The Ship's moving geometry is recorded, not constrained.

`tests/petz/test_native_checkpoint_options.py` covers the option decoder, including that an orphan LKV file cannot
stand in for a deleted registry value. Not covered: all five Arabia and eighteen South Seas themes, gifts, carrying
with pets present, and playback of the film groups.

## Arabia controlled Basket containment and refresh

```powershell
python tests/petz/check_browser_native_arabia_contained.py --runtime worker --theme "Genie Lamp" --out <new folder>
python tests/petz/check_browser_native_arabia_contained.py --runtime main --theme "Olive Treat Dish" --out <new folder>
```

`--theme` is required. Both themes passed on both runtimes. The selection hook chooses the theme on the first entry
only, after the original random calls have run; re-entry and the reload are not forced. The player moves the Case,
picks the theme (by the Genie Lamp's original film HandleLoc, or by the Olive Treat Dish's exposed parent body) and
drops it into a Wicker Basket.

- The original KillTemp keeps a contained theme across the exit; it is there on return beside the newly selected
  room theme.
- At a paused checkpoint the 692-byte rows of the Basket and of the toy in it equal the live identity, rectangle
  and 37 properties.
- After the reload, HostLoad is checked for the saved namespace, the ID collision and allocation branch, the fields
  restored before Init, completion of the enclosing load calls, and the original Basket attachment and clamping.
  Later animation rectangles are not compared with saved ones, and the Olive Treat Dish's unsaveable loose treat is
  left out of the comparison of descendants.

Not covered: natural selection of the five themes (an earlier unforced Nest Bed sample could not be put in the
Basket and was not drawn again), carrying by a pet, host gifts.

## Arabia host gift attachment and retained references

The Arabia host brings one of six gifts: Ruby, Diamond, Emerald, Sapphire, ScarabA, ScarabB.

**Components.**

- `tests/petz/native-host-gift-attachment.test.mjs` runs the real gift wrapper and the inherited attachment with
  constructed receivers and checks reciprocal ownership: all seven original attachment arguments are passed,
  including the zero after the selected ball, and GetBall receives only selector 3.
- `tests/petz/native-arabia-host-goal-ownership.test.mjs` checks goal insertion, reciprocal links and clearing of
  the attachment; as in the South Seas, the caller leaves the retirement of its two by-value references to the
  callee.
- Four adapters keep canonical heap-backed references (ScriptSprite attachment, BallState assignment, Cartesian
  pose copying, ScriptSprite clone and restore). `tests/petz/native-retained-canonical-lifetime.test.mjs`,
  `tests/petz/native-frame-reference-heap.test.mjs` and `tests/petz/native-script-sprite-clone.test.mjs` cover
  raw-first publication, vectors with spare capacity and growing vectors, stale spare slots, identity of copied
  resources and unlinking on destruction.

**Browser, every gift.**

```powershell
python -m tests.petz.check_browser_native_arabia_host_gift --runtime worker --gift ScarabA --out <new folder>
```

`--gift` is required. All six gifts passed on both runtimes: retirement of the host and drop of the gift, then
checkpoint and abrupt refresh, with the native 692-byte row, 37 properties and rectangle restored by a fresh
HostLoad. The two gate draws actually reached are recorded with the verdicts of the port's gates (the goal below 5,
the gift below 100, so always; see
[the fix](../world/bugs/original/arabia-host-almost-never-brings-a-gift.md)) before the declared
selection, and the hook is removed after the first attempt. With those gates a ScarabA pair recorded goal draw 28
refused and gift draw 41 accepted (worker), 55 refused and 85 accepted (main).

### Arabia selected gift offer and public pickup

```powershell
python -m tests.petz.check_browser_native_arabia_gift_delivery --runtime worker --gift ScarabA --out <new folder>
```

The check follows the original Goal 42 delivery after one selected first-host ScarabA. On the worker the goal
continued from phase 0 at tick 91, Plan 22 requested action 78, and State 25's event 3 after the frame detached the
gift into the Area at tick 113; with the callback ancestry complete and the same allocation, the player picked the
gift up with the mouse and released it. On main the original 50% direct-departure branch was taken at tick 91
(phase 3, Plan 34); the run is incomplete for delivery and was not repeated, and a completed departure was not
seen.

Production breed callbacks receive a scoped proxy of the world; the observer resolves its symbols on the base
world while still checking the exact actor and allocation. Component tests cover the action and event observations,
callback completion, rejection of a replacement with the same ID and the scoped-world identity.

Not established: natural gift frequency, delivery of the other gifts, delivery on the main runtime, and the
phase-3 departure.
