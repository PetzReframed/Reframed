# Soaks and long sessions

[Documentation](../../README.md) | [Testing](README.md)

Long unattended runs of the game and what they establish: the scene soak and the long-play soak on the real page,
the toy soak in Node, the memory checks, and shutdown after sustained play. A soak establishes that nothing stops
the game and that memory stays bounded over the run; it does not establish that what the pets did matches the
original. The stops the soaks found, with their causes, are in [soak findings](../engine/soak-findings.md).

Three of the runs below were driven by scripts that are not tracked (the long-play soak, the page measurement
harness and the cat-pair memory observation). Their method and results are recorded here as dated observations;
they cannot be repeated from a checkout as they stand.

## Scene soak

```powershell
python -m tests.petz.check_browser_native_scene_soak --species cats|dogs|mixed|both|all --runtime worker|main [--scenes ...] [--updates N] [--report out.json]
```

`tests/petz/check_browser_native_scene_soak.py` plays a pair of pets in every built scene on the production page:
Go To through the Case, stroking, a ball from the Case, carrying a lying toy, props, and the Salon garments and
brush, with idle time in between (`--updates`, default 2,000). Every native fault is recorded with its stack;
`--report` is rewritten after every scene.

- **Pets.** The check imports test pets built for the run (`tests/petz/built_pets.py`; see
  [built test pets](../../testing/environment.md#built-test-pets)): a male and a female cat, a male and a female dog;
  `mixed` pairs the male cat with the female dog. The result below was found with saved pets' files, before the check
  built its pets.
- **Server.** The soak's server is built when it starts. A browser module added while a soak runs has no route
  there, so its next fresh session fails; restart the soak after adding modules.
- **Result.** It found 13 stops, all fixed since; see
  [game stops found by the scene soak](../engine/soak-findings.md#game-stops-found-by-the-scene-soak).

## Long-play soak

A longer soak was run with an untracked driver on the production page with real page input. It imported the saved
male and female cats and the male and female dogs into a fresh profile and unlocked the supported toys through Cheat
Options. In each Go To scene it ran a chosen number of updates while, at fixed points, it stroked each pet, called
with a double-click, threw a ball from the Case, took a toy out through the Case search, carried toys and put them
back, sprayed with the Water Spray Bottle, dropped food and held a treat to a pet, carried a pet by the scruff (and
to the Case door), pressed the props and scrolled the Case with the wheel. Between scenes it opened and closed
General, Sound, Debug and Cheat Options, maximised, restored, minimised and restored from the taskbar stand-in, or
saved the pets and reloaded the page. Further phases played Scarab Crunch with two pets, took photos (Take Other,
Take Both, Include Background) and a postcard in the Circus, entered and left the Editor, and made the female cat
pregnant, finished the pregnancy, named the litter in the Nursery, retook the pictures and grew the kittens up.

It recorded every Application error with its stack, page and worker errors, a timer that stopped while no modal was
open, the dialogs the game raised, and every 30 seconds the native heap diagnostics, the actor count and the
JavaScript heap of the page and of the Application worker (CDP `Runtime.getHeapUsage`).

Result: the main runtime completed the Family Room, Kitchen, Arabia, Fantasy Castle, Beach, Haunted
Mansion, Salon, Circus, South Seas and Wild West, then the Scarab Crunch phase, photos and a postcard, and the
Editor, with no game error. The pregnancy phase (Make pregnant, Finish, the birth, Retake pictures, Grow up) was
covered in the worker runtime only: in the main runtime the driver could not put a pet back in the Case to bring
the cat pair out. A page reload that fails with "Failed to fetch dynamically imported module" during such a run
means a served module changed under a running server, not a game error.

## Reported game stops

Regression tests for stops that were reported from play and from the soaks. Each stop is described in
[soak findings](../engine/soak-findings.md) or in the page of its system.

- `tests/petz/native-goal-insertion.test.mjs` ("displaced running Enchanted Box goal reads its registered
  definition's byte +16"): AddGoal displacing a running Enchanted Box goal reads byte `+16` of its registered
  definition. `tests/petz/native-enchanted-box-behavior-registration.test.mjs` checks that a registered goal read
  back from the registry keeps its byte names `+14` to `+1b`.
- `tests/petz/native-stack-playback.test.js`: PopScript case `0x4000003e` with slot -1, or a secondary slot whose
  `+2d68` is negative, does nothing, as `4098f0` (RET) does; an out-of-range slot still fails explicitly.
- **A thrown Mouse.** `python -m tests.petz.check_browser_native_mouse_throw --runtime worker|main`: in the Family
  Room the real pointer picks up a Mouse that is out of its hole and throws it; the Mouse must fall (state 7) and
  land with the page running. `tests/petz/native-mouse-throw-original.test.mjs` does the same twice with a male cat
  the test builds and the Family Room Mice; `tests/petz/native-alpo-physics-slots.test.mjs` and
  `tests/petz/test_native_alpo_physics_slots.py` cover the slots (see
  [a thrown Mouse's physics slots](../world/mouse.md#a-thrown-mouses-physics-slots)). The Node test first closes the
  open Case (its button 5): the open Case covers the floor where the flung Mouse lands, the test presses only on a
  part of the Mouse that no other sprite covers, and a Mouse that runs back into its hole (`+3d04` 1) ignores
  presses (Mouse input `4cb680`). The corrected `GetAllToys` filter (`4b6530`: adjective 0 == 6) changed what the
  cat does before a Mouse comes out, and with it the Mouse's path home along the Case.
- **A pet takes a Mouse out of the player's hand** (`tests/petz/native-pet-takes-held-mouse.test.mjs`, Back Yard). A
  constructed Mouse is moved into a real Area, held by the cursor through the real holder setter and the RunClicks
  copy, and taken by a carrier through the ported AttachSprite `+394`. The Mouse moves into the carrier's Host, its
  Area slot empties, no event is posted outside the Case, and event 0 is posted when the host left is the Case's.
  The stop was "Native scene membership requires notifyNativeActorSceneMembership", until MouseSprite `5b7124` was
  routed to the recovered Added and Removed bodies; `tests/petz/test_native_toy_scene_membership.py` lists the
  table. The carrier in the test is a constructed MouseSprite, not a pet, and no pet snagging a held Mouse has been
  observed in the browser.
- **A Mouse as the target of a pet's state** (`tests/petz/native-pet-mouse-target-states.test.mjs`,
  `tests/petz/test_native_pet_mouse_target_states.py`). The stop, seen in the Family Room, was "Native Pet action
  state requires invokeUnknownNativePetActionStateVirtual (slot0x2a8, EXE:0x5b7124)"; see
  [a Mouse as the target of a pet's state](../world/mouse.md#a-mouse-as-the-target-of-a-pets-state). A Mouse built
  with the port's own construction is the target of the action state's events 8 and 9 (RET 8 `+2a8`, then SetUsed
  leaves the pet pending), adjective 7 = 12 (no SetUsed), speed 30 (SetUsed's second `+2a8`), event 6 (SetSpeed 12
  and SetAngle 98 stored as doubles, then SetUsed) and State 12's event 6. States 18, 24 (both branches: adjective
  8 with `+138` set, and GetIsChrz clearing the ingest flag) and 81 run their bodies with the pet's own slots
  answered by a hook while every call on the Mouse reaches the state's real dispatch; States 20, 26 and 29 are
  checked at their dispatch. The tug path runs the same way: State 57 steals a Mouse from another pet (SetUsed,
  event 42, State 58), Plan 20's TugOfWarWithSprite1 reads its adjective 5 and enters State 59, and State 59 with
  the cursor as target (the player holding the button, the tug broken by distance) hands the Mouse to the cursor
  through AttachedToGrabbing and reads its adjective 5. A constructed Banner runs the action state's events 8 and 9
  through the utility-sprite branch. The Python test also pins why eating a Mouse is unreachable. The pet is a bare
  pet record, not an adopted pet, and neither the stop nor a tug over a Mouse has been reproduced in a natural run.
- `tests/petz/native-drop-test-item-slots.test.mjs` (a real Sled dropped on a real Coal Bag, and all eight drop-test
  bytes on every Family toy table and the Mouse) and `tests/petz/test_native_drop_test_item_slots.py`; see
  [the bytes a drop test asks](../world/toy-interactions.md#the-bytes-a-drop-test-asks-of-the-dropped-sprite).
- `tests/petz/native-case-null-watch.test.mjs`: a reference unlink or a null assign that takes g_Case to null while
  the Case keeps its table records the update, the scene and the clearing stack; Case destruction and other Case
  references do not; without the watch nothing is read.

## Page measurement harness

Per-update timings of the real page (wall time of each native update `402f30`, timer intervals, publication time,
presented frames, the presenter's new-frame rate, page animation frames and renderer CPU) were taken with an
untracked harness that serves a tree on a free port in headless Edge, imports the two saved test cats, brings them
out of the Case into the Family Room and alternates two trees in both runtimes while logging machine load. What it
taught about measuring this page holds for any harness:

- Modal dialogs stay open until they are answered. The world keeps updating behind them, as in the original, but a
  harness must still answer them: the start-up dialogs and the Happy Pet Certificate (dialog 235, earned by a saved
  cat in every fresh profile). A harness should fail, not hang, when no update arrives for a minute.
- A snapshot of an older tree needs its own copy of the asset tree and the font data: a bundle of a newer version
  is rejected by an older tree's decoder ("Invalid application UI bundle header").
- On a loaded machine compare only interleaved runs and report the load; one run varies by about 7 ms.

The results of those measurements are in [performance checks](performance.md).

## Memory growth checks

`tests/petz/native-memory-growth-bounded.test.mjs` runs the built test male cat in the Family Room with no input for
750 updates of warm-up, then measures 750 more (`PETZ_MEMORY_WARM` and `PETZ_MEMORY_UPDATES` set the two windows).
Over the measured window it requires:

| Quantity | Limit | Measured |
| --- | --- | --- |
| Automatic stack frames | unchanged | unchanged |
| Live JavaScript heap after full collections | under 32 KB per update | 19 KB |
| Native heap plus global allocations | under 0.5 per update | |
| New pointer tokens | under 4,000 per update | 161 |

A port that never releases retired reference-link temporaries grows 50 KB per update and fails. The token limit
matters because tokens are never reused: the rate sets how long a session can run before the 2^31 token range is
exhausted. Use the live heap after collection, not the resident set size: in the Node fixture the resident size
swings by up to 600 MB at the same live heap.

## Bounded public cat-pair memory observation

A male and a female cat were imported through the page, admitted through the Case and played with in the Family
Room by an untracked driver that reused the scene soak's helpers: 750 warm-up updates, then about 3,000 measured
updates, sampled passively 14 times (CDP `Runtime.getHeapUsage`, no forced collection, no clock or random-number
change). Both cats were in the room at every sample, which establishes sampled, not uninterrupted, residency.

| | Worker runtime (earlier source) | Main runtime (after the start-up payload release) |
| --- | --- | --- |
| Measured updates | 3,006 | 3,019 |
| Native allocated bytes | 53,530,962 to 56,917,548 (+3.39 MB; 213,112 bytes of it after update 1,811) | 52,342,664 to 57,168,302 (+4.83 MB) |
| Heap allocations, global allocations | +352, +48 | +373, +60 |
| Global locks, automatic stacks | 39 throughout, empty at every sample | 39 throughout, empty at every sample |
| JavaScript used size | worker 241.06 to 516.85 MB with large drops; page 9.26 to 10.83 MB | 207.99 to 600.13 MB; backing storage 809.06 to 1,131.36 MB |
| Native Close | released every tracked heap, global, stack, audio, mixer, watcher, window, display, graphics and message owner | the same |

Limits: one bounded Family Room scenario in each runtime. The finite native growth is not attributed to caches or
leaks; the uncollected JavaScript samples neither measure retained growth nor establish a leak; the two runs differ
in source version and in what the pets did, so they give no ratio between the runtimes. Collection of the released
start-up payload is measured separately in [start-up memory](../performance/memory.md#startup-memory).

## Shutdown after sustained gameplay

```powershell
$env:PETZ_NATIVE_CLOSE_POPULATED='1'
$env:PETZ_NATIVE_CLOSE_WORLD_TICKS='1000'
python -m tests.petz.check_browser_native_application_close
```

With `PETZ_NATIVE_CLOSE_POPULATED=1`, `tests/petz/check_browser_native_application_close.py` imports the test male
cat built for the run (`tests/petz/built_pets.py`), runs `PETZ_NATIVE_CLOSE_WORLD_TICKS` ordinary native updates (default and
minimum 10) and readmits the cat through the Case after a natural departure, checking the saved revision with fresh
native owners. Elapsed world updates and completed pet updates are reported separately. The runner stops atomically
with one live writable cat and requires a positive pet-update count before it tests File > Exit: Escape and No must
preserve the committed save; Yes must save a compatible pet file and leave every audited native resource at zero.
Original files stay read-only.

Result (with a saved cat's file, before the check built its pet): with a target of 1,000 the run made 1,001 world updates and 996 pet updates with one departure and
readmission, wrote a 59,264-byte shutdown save and ended with no audited resource. The atomic stop and the
positive-count assertion were added after that run and pass at the ten-update default; the 1,000-update run has not
been repeated with them.

## Long-session memory

`tests/petz/native-runtime-memory.test.mjs` covers the release of reference-link temporary tokens: double holds,
holder frees, 1,000 link cycles, pinned explicit tokens, and raw-copied slots that keep their hold.

`tests/petz/native-raw-frame-groups.test.mjs` checks that a group frame pointer stops at its own size-change
trailer, covers the two group-end fallbacks (negative and oversized counts) and checks that an explicit end is
unchanged.

The natural two-pet observation retains JavaScript memory that the native diagnostics do not show: balanced native
allocations alone do not prove that nothing is retained. Check with forced garbage collection (`node --expose-gc`)
and heap profiles. Measured with forced collection on one 3,000-update natural run, with identical native
allocation figures at every sample:

| Updates | JS heap before collection | JS heap after |
|---:|---:|---:|
| 1,000 | 1,495 MB | 868 MB |
| 2,000 | 2,247 MB | 1,020 MB |
| 2,750 | 2,580 MB | 1,082 MB |

The remaining slope is about 0.08 MB per update.

## Toy soak

```powershell
$env:PETZ_TOY_SOAK = '1'; $env:PETZ_TOY_SOAK_BATCH = 'balls,chews'; $env:PETZ_TOY_SOAK_SPECIES = 'cats'; $env:PETZ_TOY_SOAK_UPDATES = '2000'
node --max-old-space-size=8192 --test --test-name-pattern "toy soak" tests/petz/native-toy-soak-original.test.mjs
```

`tests/petz/native-toy-soak-original.test.mjs` is an opt-in robustness observation (`PETZ_TOY_SOAK=1`). It defines
one test per pair and batch: the built test cat pair (male and female) and the built test dog pair, each with every
batch of `NATIVE_TOY_SOAK_BATCHES`. The first eight batches were balls, chews, discs, dolls, the 3D toys (Bone, Fish
Bone, Stick, Driftwood, Tug Toy), the Auto-Rolling Ball, food and spray bottles; a batch has been added with each
toy family since, and the pages of those toys describe them. `PETZ_TOY_SOAK_BATCH` (comma-separated batch names)
and `PETZ_TOY_SOAK_SPECIES` (`cats` or `dogs`) select runs; `PETZ_TOY_SOAK_UPDATES` sets the window (default
3,000). The name pattern is needed because the imported saved-pet module defines tests of its own. A world update
takes about half a second in this fixture.

Each toy is constructed beside the Case, put on the cursor, dropped into the Case, taken out of its row (dragging
the slider knob when the row is on another page) and dropped on the floor clear of the Case; after that only
platform time advances. Natural Door saves are mounted back into the fixture's file system; the original saves are
never written. The test fails on the first thrown native error and reports the pets' top goal and plan with their
targets, the toys each pet carried and a goal trace. See
[the toy soak](../world/toys.md#toy-soak-pets-playing-with-the-built-toys) for the boundaries it found and the
interactions observed.

Results for the first eight batches: all 16 pair and batch runs finish 2,000 updates without a boundary error and
retire both pets cleanly. Longer runs: the cat ball batch at 4,000 updates found two more boundaries, State 18's
`+274` on a picked-up ball and the script transition command (both fixed, see the link above), then finished 4,000
updates; the dog spray batch also finishes 4,000 updates.

### Regression tests added with the soak

- `tests/petz/test_native_toy_shared_bodies.py` (needs `PETZ_GAME_DIR`) pins, for the 27 constructed starter, ball,
  chew, disc, doll, Plush and 3D toy modules, the slots the pet-side routers share: the 22 single EXE bodies, `+274`
  by class, `+2b0` by class with the four ToySprite3D `GetFreeBallToAttachTo` bodies and their outputs, `+2f0`
  AlignToPet and its RunUpdate call, State 1's `+2a8` and `+274` calls with each module's `+2a8` (including the
  Circus balls' forwarders), the `+1a0` of Cheese, its crumbs, the Wool Scratching Post and the Cuckoo Clock, and
  Pet `+7e4`'s second-target `+10` call. `tests/petz/native-toy-shared-bodies.test.mjs` checks the chase filter
  `+240` and the pick-up attachment `+214` and `+2b0` for the ball, chew, disc, doll and 3D kinds without any
  unknown-slot host.
- The ball direction scale's static initializer (`test_native_adoption_ball_update.py`,
  `native-adoption-ball-update.test.mjs`), the Case scroll frame (`native-case-phases.test.mjs`), the Auto-Rolling
  Ball's scalar destructor (`test_native_adoption_toy_destruction.py`, `native-adoption-toy-destruction.test.mjs`),
  the eat filter's `+4dc` (`test_native_goal_eat_filter.py`, `native-goal-eat-filter.test.mjs`) and a toy in a goal
  row (`native-pet-goal-social-gate.test.mjs`).
- State 1's event 6 (`test_native_pet_state_action.py`, `native-pet-state-action.test.mjs`). Batting an object is
  one branch. The peer branch is the other: a newborn peer is reset and pushes user action `0x20`, and events
  continue. A peer the pet is a child to gets no goal, and any other peer gets goal 65; each of these two ends the
  action through `+5c(3)`, skipping events 8 onward. The goal-65 test checks the token (65, 100, Empty, the batting
  pet, −1, −1, −1) and that every link is released. The same file runs events 8 and 9 on a real Rubber Star Ball,
  Yarn Ball, Chewy Sneaker, Green Flying Disk, Unicorn, Bone and Auto-Rolling Ball: each toy's own module `+2a8`
  body runs (identified by its automatic frame size and the shared foley `4a8ce0` sound id), and so does its class
  `+274`. SetUsed `4a88f0` leaves the pet pending as holder; Sprite_Chew `495aa0` waits for the running sequence.
- `native-shared-world-routing.test.mjs` casts a Host left in the AlpoSprite destructor state (root `5b5510`, Host
  `5b54dc`) to its dying sprite; a Host left with Host's own table `5b6930` casts to nothing.
  `test_native_pet_area_exit.py` pins the `+358` cast (`4b5b60`), the destructor's table stores before event 11
  (`4a6c24`, `4a6c95`), `~Host`'s store of `5b6930` (`4c0649`) and both COLs.
- `native-primary-action-last-script.test.mjs` runs primary `2e` on a world-heap pet with no host override:
  `PushStackList`, then PushTransitionToAction `480440`, which stores a negative start as the position
  (`test_sprite_inventory.py` pins calls `483342` and `48334b`).
- `test_native_pet_state_pickup.py` pins State 18's call of the picked-up toy's `+274(pet)` (`4fba02`).
- `native-pet-update.test.mjs` carries a real Auto-Rolling Ball and checks that RunUpdate's `+2f0` (`4d326e`) reaches
  AlignToPet `4ecc30`, which sets the mode-row aim targets, with no host override.
- `tests/petz/native-toy-module-event-sound.test.mjs` covers
  [`native-toy-module-event-sound.js`](../../../web/petz/native-toy-module-event-sound.js):
  for each module, the frame size, the frame offset of the `+2a4` output, the sound id from the rolls, the `+2ac`
  surface call before the roll, and the events that go to the shared foley. For Stick, a sound on events 1 and 4
  needs area type 3 or a speed above 10 (10 itself and NaN stay silent).
- `tests/petz/native-adoption-starter-toy-initialization.test.mjs` adds the Stick and Tug Toy constructors, their
  property rows and their rotation getters; `tests/petz/native-adoption-ball-initialization.test.mjs` the property
  rows of the six added balls.
- `tests/petz/test_native_stick_toy.py` and `tests/petz/test_native_standard_ball_toys.py` (both need
  `PETZ_GAME_DIR`) pin the Stick (`4a3c90`) and Tug (`4a5a00`) constructors and table operands, Stick's getters
  (`4a3d70`, `4a3d80`), every added module's `+2e4` and `+2a8` body, the Milk, Bone, Rubber Star and Hair Ball
  `+2a8` bodies and jump tables, Driftwood's identical `.text`, and each ball root table's differences from Rubber
  Star's.
