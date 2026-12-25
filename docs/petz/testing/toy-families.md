# Toy family checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about families of toys: picture frames, the Cat Dancer, scratching posts and pillows, flower
seeds, paint colours and the Paint Can's menu, seasonal toys, sending a Vase to another room, balloons and the
Pirate Skull. The toys are described in [Toy families](../world/toy-families.md) and [Toys](../world/toys.md).

Three kinds of check recur, as in [earlier-game toy checks](earlier-game-toys.md): component and source tests
(`PETZ_GAME_DIR` for the latter), Case sessions on the imported assets with pets the fixture builds, and browser
checks on the published page in headless Edge with their own storage, real input, an empty roster unless stated,
an abrupt refresh and a final Close that must leave no native or platform owner.

## Picture frame interaction and color variants

All five original frame modules share their construction and movement imports;
their property methods differ only in the color value. Blue, Brown, Green and
Red are now included in the published resource inventory and asset bundle,
with the original module identities and factory behavior.

Source-backed fixes connect picture frames to inherited hold-point movement,
suitcase acceptance, storage sounds, inventory recreation, scene notifications,
cell geometry and deferred retirement. Frame release preserves the original
seven-pixel lower margin, nearby-object exclusion, speed threshold, summed
hanging-region coverage and mounted/falling animation selection. Clicking a
frame queues the original picture-selection notice with its live actor pointer.
The Wanted Poster property path uses its inherited settings method, without a
Yellow-frame color/random-property override.

The frame, suitcase, scene, geometry, retirement and factory tests cover those routes. The four further colours
also pass Case sessions in cats and dogs: storage in and retrieval from the suitcase, dragging and dropping with
the cursor, pickup from the floor, hanging in clear original wall regions, pickup from the wall and release to
the floor, one hundred updates and queued native retirement, without missing sounds. The sessions use real
pointer input and keep the room's own Yellow Picture Frame; positions outside the hanging region or overlapping
that frame are correctly refused. They do not establish play by a pet.

`tests/petz/check_browser_native_picture_frames.py` passes on both runtimes.
Each color is acquired from the actual Case, mounted, released to the floor,
and used again after refresh. Blue and Green are hanging while Brown and Red
are physical floor objects at refresh; all four retain their IDs, Physical
bytes, depth, filenames and rectangles.
Blue's native right-click action opens the real picture picker: Cancel leaves
its filename unchanged, then a generated 32×24 24-bit BMP is imported and its
decoded pixel SHA-256 matches before and after refresh. The other colors do not
have separate imported-photo browser runs. Both sessions finish with zero
tracked native owners, and neither forces native state, RNG or actors.

The same run checks PNG and JPEG XL pictures in Blue's picker (JPEG XL:
[JPEG XL files chosen for pictures](../../testing/pictures-and-converted-formats.md#jpeg-xl-files-chosen-for-pictures)): a text file named `.png`,
the PNG named `.bmp`, a PNG cut in half, an interlaced PNG without image data and a 5000-pixel-wide
PNG are each refused with the picker's message (Use picture stays disabled)
and the frame keeps its picture. The 32×24 picture as the PNG the game's photo
encoder writes (`encodePhotoPng` of the same DIB) then gives exactly the
native frame state the BMP gave (file, type, size, depth and pixel SHA-256)
and the same single stored picture, and the refresh keeps it. The check uses
**Cheat Options > Unlock Supported Toys** to fill the Case.
Both runtimes passed this. One worker run stopped
after the refresh because the floor Brown frame came back at a different
rectangle; the repeated run passed, so that floor-position check can be
unsteady.

```powershell
python -m tests.petz.prepare_native_picture_frame_candidate
python -m tests.petz.check_browser_native_picture_frames --runtime main|worker
```

The browser live checkpoint writes the exact one-byte, signed-ID Physical
option for eligible canonical frames, alongside PictFile. Without it, a
floor frame could reload the stale default hanging state. A regression in
`tests/petz/browser-world-checkpoint.test.mjs` starts with that stale option and
passes both floor and wall values through the actual fresh native property
reader; it also checks eligibility and unchanged live actor bytes. Wanted
Poster remains excluded from this Physical write. This is a browser persistence
omission, not a correction to the original game.

## Cat Dancer Cleanup and parent destruction

`PETZ_DANCER_LIFECYCLE=1 node --test --test-name-pattern="Cat Dancer: native Cleanup" tests/petz/native-toy-soak-original.test.mjs`
runs the actual Cleanup command and a separate direct parent deleting destructor
on the imported assets with a pair of cats. Both routes retire the wand, Pom-Pom,
their registry entries and both Host allocations. Direct destruction first moves
the on-stage child to the live Crib and queues its next-update deletion, matching
original `4a85e0`; an immediate null Host is not expected. Stack frames remain
exactly balanced. Direct construction supplies unregistered scratch bytes so that the
production initializers own their release. What made a Pom-Pom appear detached in a report is not known; this test
does not establish play by a pet and does not reproduce an orphan.

## Scratching-post selection and restoration

`tests/petz/native-scratching-post.test.mjs` covers both canonical post constructors,
unchanged random draws, repair of only unset adjective 35, persistent custom
values, movement of the same owned boundary, actual film-bound refresh,
weak-reference invalidation and native allocation-failure cleanup.
`tests/petz/test_native_scratching_post_sharpenability.py` pins the original missing
property and geometry, Plan 78's null-boundary abort and the separate port
query-argument correction.

The `scratchposts` batch in `tests/petz/native-toy-soak-original.test.mjs` first
uses native acquaintance learning, then requires FindSharpenableToy to return
both posts. This deliberately selected acquaintance is not an autonomous
investigation claim. With `PETZ_POST_SCRATCH=lifecycle`, actual Host snapshots
and Host::Load preserve both toy identities, repair a legacy -1 value, retire
the old boundaries and construct fresh ones. Final native removal leaves no
tested toys alive and balances stack ownership.

**The scratching action.** `tests/petz/native-scratching-script-original.test.mjs`
(`--test-name-pattern="isolated original CAT scratching"`) gives a male cat native action request 419, which
resolves to CAT action 316, and plays 704 production ScriptSprite frames with the existing native random stream
and the resource, frame, gaze, fudger and sound handlers. It observes leaf 253, cue 9, sound 142 (`foclawg3.WAV`)
and native buffer-play calls. At root completion the depth is zero, cursor and end both equal 65 and `flag3014`
is set; the original alignment tail is appended afterwards. Script states 130 and 114 are not action IDs;
transitions 252 and 254 connect them. Child 253's cue 9 reaches the post's sound event 8 through State 1; cues 19
and 20 concern foot contact. This drives the playback body without world perception updates.

The hosted audio probe supplies cue 9 to native State 1 with a Wool post and an authored sound bank. It checks that
the post selects row 7, then compares the decoded recording's exact samples in both channels of Chromium's offline
audio output. This check covers the post's sound route after a cue has been supplied. The original recording and
playback during an autonomous scratch remain separate acceptance cases.

The install-free Plan 78 fixture supplies a finished action to State 1 with a Wool post as the target. It checks
the native manager's phase 10 and phase 12 dispatches, removal of Goal 83, and event 21 in the pet's own queue.
The fixture takes the original optional reinforcement early return and compares the pet's need records before
and after completion. It exercises the terminal path from a supplied action result.

**Selected scratching in the soak** (the `scratchposts` batch with `PETZ_POST_SINGLE=1`, `PETZ_POST_SCRATCH=1`,
`PETZ_POST_CONTINUE=1`): real mouse placement, one cat after native retirement of the start-up peer, and one
Goal 83 of priority 100 per post, with no personality, pose, plan phase or random result changed and ordinary
reassessment for up to 2,400 updates per post without reinserting the goal. Options of the fixture:

- `PETZ_POST_EFFECTS=1` observes the existing sound scratch allocator, forwards it unchanged and requires a single
  cat. Every sound-event entry has cue 9 active while the cat requests action 419 against that post; that
  establishes neither audible playback nor a change of the scratching need.
- `PETZ_POST_CLEAR_TOYS=1` returns the unheld competing toys (Cuckoo Clock, Yellow Picture Frame, White Pillow,
  the start-up Wool post, Blue Pillow, Blue Dog Brush) through real Case admission; it is not a mouse pickup.
- `PETZ_POST_EXECUTION=1` records script completion, State 1's result and the goal identity writes, including
  replacement by a goal of the same ID, through passive accessor forwarding.
- `PETZ_POST_FULL_VIEWPORT=1` makes the fixture's canvas, window, client, repaint bounds and Shell rectangle
  1,024 by 768 (other fixtures keep 640 by 480). The Wool post's model is 70 high: its centre at y=469 lies below
  the interior limit of 445 of a 480-pixel viewport, where the original viewport-class gate rejects completion
  even when the distance and angle predicate passes.

A successful completion is phase 10 with status 5, manager `+50` reaching phase 12 and manager `+54`
synchronously; exhausted docking also reaches phase 12, and the observer keeps the two apart.

What these runs established:

- Both posts reach Plan 78 phases 1, 5 and 9 and real scratching (action 419 as CAT action 316, child 253).
- With competing toys cleared, the Burlap post re-entered scratching after Goal 70 superseded its first goal and
  completed: CAT action 316 finished, State 1 wrote result 3, and the phase-10 advance reached phase 12 and the
  successful `+54` terminal.
- The Wool post completes approach and docking and reaches phase 9 with the full viewport, but no run recorded
  its terminal. No run completed both posts within the bound, so the fixture's combined assertion fails and its
  persistence stage is not reached; the lifecycle test above is the persistence evidence.
- Goals are replaced by the original's own reassessment. Periodic perception event 19 selects Goal 83 at
  priority 25; original insertion deletes a duplicate ID and first target before it compares priority
  (`51b81a..51b851`), which can replace the selected priority-100 goal and expose another queued goal. The toy
  scan (`576cd0..57771f`) runs on its flag or every 60 updates, and its cursor sender needs no mouse gesture.
  This is the original's behaviour, not a defect.

**In the browser** (worker runtime, an adopted male cat, the stock Wool post placed inside the native client
area, the Case moved aside, nothing forced):

- A supplied-target Goal 83 filter once returned weight 0 and priority 0, so no goal was inserted. Priority 0
  narrows the rejection to a gate before the final priority assignment; which gate was not identified.
- Left alone for 1,000 updates, the cat's original requests chose the stock Blue Pillow for Goal 83, not the
  post. With the Blue Pillow returned to the Case, Wool Goal 83 was selected (score 44, priority 25) and queued,
  then deleted and reinserted by a later request before it became current; Goal 70 at that time played with the
  post through Plan 96 and State 62.
- In a 6,000-update observation one request selected Goal 83 for the Wool post with score 88 and priority 75; it
  became current and requested action 419 through Plan 78 phase 8. No generation of the goal supplied the
  complete action, its effects and the successful terminal.

**Open:** completion of Goal 83 on the Wool post in play, in the soak with both posts and in the browser; its
effect on needs and the persistence of that effect; audible playback. Event 21 queues a native event, and the
optional completion notification `+8a8` has the original's 95% early return, so neither callback would establish a
guaranteed need decrease or a saved relationship change. The browser observers of these runs are not tracked
checks.

## Pillow and scratching-post variants

`tests/petz/test_native_pillow_post_variants.py` verifies the original Red Pillow,
Red Round Pillow, Satin Pillow and Burlap Scratching Post identities, complete
factory/property/resource/destructor bodies, resolved virtual tables, banner
paths, filmstrip tables, removal differences and all 33 variant resources
(1,050,914 bytes). Burlap's color and size differ from Wool; its six random
property draws and scratch-sound method are identical. Both posts' inherited
hold methods are explicitly checked against the original imports.

A dragging failure on the Burlap post exposed a missing canonical post dispatch, which also affected
the Wool post. The regression reproduces both posts' failure without the route and verifies
film-relative pickup geometry, hold relocation and rejection of foreign tables.
The neighboring frame-click test checks the actual picture-selection notice.

`python -m tests.petz.check_native_pillow_post_variants_original` runs two batches
in both cat and dog worlds using the explicitly isolated inventory. All four
variants pass suitcase storage/retrieval, real cursor dragging/drop, one hundred
ordinary updates and native queued retirement, with no missing sounds or live
tested toys remaining. No pillow or scratching goal chosen by a pet was sampled in
these bounded sessions.

`tests/petz/check_browser_native_pillow_posts.py` passes in main and worker runtimes
with the published bundle, three pillows and both posts. Real Cleanup first
returns the Family Room's starting Wool Post to the Case; the test then extracts
each requested toy once and uses real pickup/drop input with an empty roster.
All five actors retain their IDs, every saved adjective and exact settled
rectangles across abrupt refresh, then permit another pickup. Each post's
approach boundary follows its moving film bounds without replacing the owner;
restoration supplies the corresponding owned boundary with no ledge riders.
Native Close releases every tracked heap, stack, audio, mixer, watcher, window,
display, graphics and message owner. 

The check records the settled
rectangles immediately before the refresh and compares all restored objects before
moving any of them, since moving one toy can physically displace another.

```powershell
python -m tests.petz.check_browser_native_pillow_posts --runtime main|worker
```

The published bundle adds only the four original module files and their family
resource rows; all prior decoded entries remain identical. Its manifest is
`7aaf78aba5f3ba01716f3d28a74747b36bd2b79ee495310457d1807031ef28fb`,
with 32 breeds, 37 packets, 530,048,008 bytes and all 39 file hashes verified.
Family resources total 101 modules including the common resource module,
1,099 resources and 32,580,087 bytes. Publication checks pass eleven Node tests,
eight Python/source tests and twenty offline production updates. Autonomous
pet use remains outside this player-input acceptance.

## Flower seed variants and original animation fixes

The Carnation, Rose and Violet candidate inventories contain 48 verified
original resources (503,396 bytes). Factory, both actor layouts, full module
bodies, resolved virtual tables, resource paths and property differences have
complete original-source checks. The seed property setter preserves fixed
virtual calls, one captured random function, the table captured before each
draw, and Carnation/Violet's additional adjective 17. The restored-seed test
also exercises the actual family initializer and its SetLive dispatch.

The factory, construction and destruction, garden, Carrot, initialization
and film playback tests and their source tests cover the family, including the animation corrections
and the decoded original artwork. The
[original-game bug record](../world/bugs/original/seed-plants-request-missing-animation-groups.md)
describes the two planted-stage name corrections and explicit mature still
selection for Carnation, Violet and Carrot.

`python -m tests.petz.check_native_flower_seed_variants_original` passes in cat and
dog worlds: each box enters/leaves the Case, real mouse input extracts its
seed, the box creates a replacement, and the released seed and box complete
one hundred updates and native cleanup. No missing sounds or tested live toys
remain. 

With `--restore`, the same check additionally invokes the original plant
restoration method, verifies stage one/80 percent, preserves saved adjective
values, and advances the original native timer to full bloom. All referenced
growth/interaction groups resolve in the actual original films, including the
corrected names. Both species pass.
This is explicitly selected component restoration and timer progression within
the original-resource fixture. Separate public-browser checks now pass in both
main-thread and worker runtimes with an isolated three-flower candidate bundle:
real Case acquisition, seed extraction, watering, rooting and the first growth
stage; abrupt refresh and actual Go To return; restoration of the same plant
IDs at the original stage-one/80-percent state; further watering and ordinary
updates to full maturity. No timer, RNG or growth-state edits are used. All three
mature plants have positive original-artwork bounds. Carnation uses `PlantedAA`,
Rose retains `BloomBA`, and Violet uses `PlantedBA` in the main run and `PlantedCA`
in the worker run. Both finish through native Close with zero native heap,
global/stack, audio, mixer, watcher, window, display, graphics and message owners.

The runner is `tests/petz/check_browser_native_flower_seeds.py`; its private bundle
came from `tests/petz/prepare_native_flower_seed_candidate.py`, and since the
three variants are published it serves the shared bundle
([which bundle a candidate check serves](../../testing/environment.md#which-bundle-a-candidate-check-serves)).

Three things the check has to respect, all the original's behaviour and all
found on the main thread, where every state read costs many updates:

- **The film group of a mature plant.** `Sprite_Seed::SetRush` (`4a23f0`)
  pushes the plant's Used group (table `646a4c`, row stage + variety × 6)
  whenever water reaches a live plant whose film is ready, at any stage
  including 0. `RunAlways` (`4a1f90`) pushes the Planted or Bloom group only
  when a stage is completed, and `SetUsed` (`4a2360`) pushes Used and then
  Planted when something in the yard uses the plant. So a plant that matures
  while the Watering Can is still over it keeps `Used?A`, and a mature plant
  that is used shows `Used?A` for a moment and `Planted?A` afterwards (a Rose
  too, which grew into `BloomAA`). The check read the group once, 40 updates
  after maturity, and expected `Planted?A` for Carnation and Violet; on the
  main thread its last waterings (eight samples meant to be 40 updates) took
  300 to 400 updates, a rushed plant needs 320 to 399, and the plant matured
  under the can (in one run:
  Carnation `UsedAB` at stage 1, stage 0 at update 578 with the can still
  pouring, `UsedAA` from then on). The last waterings now end as soon as the
  plant is seen rushed, a plant with 200 updates or less on its timer is not
  watered, and the Planted group is waited for (two minutes at most).
- **The Case's scroll knob.** The knob is Case button 7. `Sprite_Case::RunClicks`
  (`4e17a0`) scrolls (`4e4880`) only while that button is held and the cursor
  is within 60 pixels (`0x3c`) of the knob's rectangle. The check jumped from
  the knob to the wanted row in one move, which worked for its three rows (49
  pixels apart) and would not for a farther row: a jump of more than 60 pixels
  loses the drag. The
  check now drags in steps of 30 pixels at most and keeps, for its failure
  message, the knob's state after the press and after the drag of each of its
  three attempts, with what was captured and what was under the cursor.
- **A box that is still moving.** A seed box dropped onto another toy slides
  off it: in two Exotic Seeds runs a box came to rest 100 to 150 pixels from
  where it was released, one dropped onto the Watering Can and one onto the
  first box. The check read the seed's place once and pressed it up to seven
  times, so every press could miss. Each try now reads the place again, after
  two reads that agree.

With these the check passes repeatedly on both runtimes.

The three variants are included in the published catalog after these lifecycle
checks. The flower acceptance bundle contained 32 breeds, 37 packets and 119
unique original toy modules (500,369,029 bytes). Its manifest SHA-256 was
`9de8afbfd2f07efefe480cfd583f7125d5cc2650612aa5d7e84b79ddd2a523a6`.
`tests/petz/check_native_application_bundle_browser.py --updates 20` verifies all
three box and seed descriptors through production HTTP routes, followed by
twenty offline updates with all 32 breeds. There are no offline requests,
automatic frames, display leases or message faults. 

With Menorah, Art Deco Clock, School Clock and Wicker Basket included, the
Family Room packet contains 79 modules including common picture data, 834
resources and 18,630,743 bytes. Its limits derive from the exact trusted
inventory on both sides; per-resource bounds and digest validation remain
unchanged. Other packet types retain their default budgets.

## Paint colour and menu components

`tests/petz/native-ballz-color.test.mjs` covers original colour-group shading,
protected categories/clothing, texture ownership, restoration, live callback
reads, Cartesian hit testing and PaintBall selection. Its seventeen tests use
actual heap-backed Ballz/LnZ records. `tests/petz/test_native_ballz_color.py` pins four
complete original function bodies and the original region-search defect.

`tests/petz/native-ballz-color-original.test.mjs` runs the built test male cat and male dog
saves with their original breed resources. After ordinary room admission, it
selects a colour group through the real Cartesian pose, changes seven cat balls
and nine dog balls in group four, captures a native portrait, and frames and
reads a compatible PET stream. The saved appearance and portrait bytes match
exactly. Native restoration clears the overrides; reapplying the deserialized
appearance restores the exact colours, flags, groups and eye colour, and renders
a usable portrait. Temporary save owners and stream handles retire, and the
surrounding fixtures complete native shutdown with the original files unchanged.
These are
direct shared-helper checks; they do not demonstrate natural brush contact or
browser refresh. Repeated portrait renders are not byte-identity assertions.

Run the original-resource colour checks with:

```powershell
node --test --test-name-pattern='paint color hit' tests/petz/native-ballz-color-original.test.mjs
$env:PETZ_GAME_DIR='<Petz 5 installation>'
python -m unittest tests.petz.test_native_ballz_color tests.petz.test_native_application_menu_command
```

Paint menu regressions cover all eighteen command IDs, the captured Can virtual
call and fresh Shell read, failure cleanup, actual Shell pointer storage,
owner-drawn resource rows and ten-shade BGR swatches. The original command branch
and complete owner-draw body are pinned in the source checks.

The popup checks also open **Custom Color...**, compare the classic preview
with the command destination and exercise cancellation. The Ballz checks
cover per-group RGB paint, shading and eyelids. The pet persistence checks
in `tests/petz/browser-native-pet-persistence.test.mjs` save a painted pet,
export it for both Petz 4 and Petz 5, and read back its classic paint indices.
This checks file contents. Opening those exports in the original games remains
unverified.

`tests/petz/native-paint-extra-colors.test.mjs` covers the additional bands through
actual Can and Brush sprite remapping, contained Brush propagation, native option
save/readback, saved-ID reassignment and contact that writes Ballz colour storage.
`tests/petz/native-coal-colors.test.mjs` covers the shared right-click menu,
Coal Bag command routing, refill colour inheritance and native bag/decoration
option round trips. Saved coal is restored through the initialization dispatcher
with the inherited dirty callback and its actual flag writes. This covers the
[initialization failure](../world/bugs/port/colored-coal-save-initialization.md)
that a stubbed callback did not reproduce. The checkpoint regressions cover nested decoration order and
stale colour key removal. `tests/petz/native-filmstrip-isolated-colors.test.mjs` checks that coal pieces retain
different colours, selects and draws both frame ranges through the native indexed
blitter after repeated choices, and checks that reset, destruction and failed
allocation release their private data. These are component checks. Browser gameplay and the expanded
mobile chooser remain pending.

`tests/petz/native-coal-bag-sprite-colors.test.mjs` loads the converted bag sprites
and checks all sixteen main and away frames, repeated selections, restoration to
black, unchanged cached peers and saved-colour restoration before host setup.
Native indexed-blitter previews of those frames were also inspected with the
original black and four contrasting selections. The coal and airborne pieces
change colour while the sack, rim, ties and embedded away-frame UI retain their
original pixels. This is sprite-render verification, not browser gameplay.

`tests/petz/check_browser_native_paint.py --runtime worker|main` covers browser
acceptance over the candidate from `python -m tests.petz.prepare_native_paint_candidate`,
using only page input. It imports an original saved male cat, takes the Can from
the Case, chooses colours 0, 13 and 5 and cancels once, then paints the cat by
moving the extracted Brush onto it. It saves with **Save pets** and refreshes
abruptly. Afterwards it asserts the Can and Brush identity, rectangle, colour and
containment, a working menu on the restored Can, the cat's exact painted
appearance after readmission, and zero-owner Close with the original file
unchanged. Before the refresh, it asserts that the original right-button flag
is still set after the menu. The room checkpoint must still be taken, because
the browser gate counts that flag only while the button is physically down (see
[file storage](../interface/file-storage.md)). Both runtimes pass; `tests/petz/test_native_paint_module.py` pins
the original release handling, and `tests/petz/browser-world-checkpoint.test.mjs`
covers the gate.

The check asserts the stale right flag and waits for the room checkpoint before File > Save Petz, and waits for
the checkpoint again before it records the state the refresh is compared with: a page menu takes the focus from
the game, and the deactivation cancels the sampled buttons (see
[Save Petz after a right-click popup](mobile-layout.md#save-petz-after-a-right-click-popup)).
A toy the cat carries has the cat's Host (`+3430`) as its parent, so the
carried test compares with the Host's token. Both runtimes pass; the cat
did not hold the Brush at save time in those two runs. Runs on both
runtimes covered a cat that picks up the Brush; see
[Paint Brush carried by a pet](toys.md#paint-brush-carried-by-a-pet).

## Seasonal parts Case cleanup

`tests/petz/check_browser_native_case_seasonal.py` passes MAIN and WORKER with an
empty roster and real mouse input. Each puts away an Egg from the Basket,
an ornament and light from their Boxes, an ornament removed from a decorated
Tree, and an independently hung saveable wall Light. Case rows remain unchanged.
Close/reload restores the Tree's identity and remaining light row, its child
attachment and the Basket; none of the removed decorations returns. Another
Egg can be dispensed and put away after reload. Both the first and final Close
use shared strict native/platform owner checks and finish with all owners
zero and no page errors.

Both runtimes passed. The seasonal, drop-target, host-add, Paint Brush and Surprise tests and four
read-only byte tests of the Case drop and Host bodies cover the components. Without the fix the dropped Egg
remains in the room.
These checks establish the empty-roster Family Room cleanup workflow, not
all colors, all rooms or autonomous pet interaction.

## Sending a Vase to another room

```powershell
node --test tests/petz/native-vase-send.test.mjs
python -m unittest tests.petz.test_native_vase_send
python -m tests.petz.check_browser_vase_send --runtime main|worker
python -m tests.petz.check_browser_vase_send --runtime worker --config hidden
python -m tests.petz.check_browser_vase_send --runtime main --config disabled
```

The [Vase action](../interface/rehoming-and-sharing.md#sending-a-vase-of-flowers-to-another-room) is a port
addition; how the move works is in [Marble Vase](../world/toys.md#marble-vase).

`tests/petz/test_native_vase_send.py` pins what the port relies on in `Petz 5.exe`:
`RunClicksClicked` (`+194`) of ToySprite (whose table the Marble Vase imports),
Sprite_Bowl and Sprite_Seed is `405ce0`, one `RET`, while the Paint Can and the
Picture Frame have their own; `AlpoSprite::RunClicks` calls `+194` at one place;
`Host::InitFillToyz` (`4c0a80`) ends with `+2d8`, `SetDrawPt` (`+38`) and the
Host's `+14`, whose base body (`4c1c60`) is `Oberon::MoveAlpoToHost` with index
-1; and `Area::RealExitArea` uses `Oberon::GetArea` then `MoveAlpoToHost`.

`tests/petz/native-vase-send.test.mjs` builds a real Marble Vase and real
potted flowers from the module tables and runs the real toy dispatcher; the
Areas, the catalog and the Area transfer are stand-ins. It checks:

- the landing point for a Kitchen and a Salon horizon, both ends of the range,
  and a horizon too low for the rectangle;
- the point drawn again while the Vase and its flowers would lie under the
  Case, a point just clear of it, and the 16-draw limit;
- the list order, with the Fantasy Castle and the Haunted Mansion among the
  travel scenes, and the separators between groups;
- that a hidden or disabled `vase.send` (or `vase`) creates nothing;
- which right press asks for the list: an empty Vase, a held Vase, a Vase in
  another Area, a loose flower and a press over a pet do not; a flower inside
  the Vase means its Vase; the Vase and its flower answer one press once;
- that the offer is withdrawn while something is held, a scene change is
  pending or a dialog is open;
- the rooms: hidden Areas other than the Family Room, the Nursery, flag `0x20`
  and the current room are left out; custom file names end at their first dot;
  `goto.<label>`, `goto.custom_scenes.<label>` and `goto.custom_scenes` remove
  rows; with no room left nothing is offered;
- the send: an unknown, hidden or current room is refused; otherwise the real
  `SetDrawPt` centres the Vase on the point, the Vase's own `FixRects` moves
  the flowers to it, the transfer gets the manager, the Vase, the Area and -1,
  the game's `rand` is not drawn, no automatic frame is left, and with the
  Case over the first point the second is used;
- refusals while busy, for a Vase that lost its flowers and for an unknown Vase.

`tests/petz/check_browser_vase_send.py` runs the production page against its own
server with isolated storage and uses nothing saved: Cheat Options' "Unlock
supported toys" gives the Case rows, the Editor saves a custom playscene, and a
Marble Vase and the Flowers toy's potted flower come out of the Case in the
Family Room, the flower released over the Vase mouth. With real input, at
1200 by 900:

1. a right press on the empty Vase opens nothing;
2. the left press picks the filled Vase up, its flower moves with it, and it is
   put down;
3. a right press on the Vase opens the list. Its rooms equal the Go To popup's
   scene rows as presented, without the Family Room, then a line and the custom
   playscene; the Adoption Center, the Editor and the Nursery are absent; Send
   is disabled until a room is chosen; the Vase was not picked up; Cancel
   leaves it unchanged;
4. a right press on the flower opens the list too; Kitchen and Send: the
   notice names the Kitchen, the same Vase is hosted by the Kitchen's Area with
   the same flower in it, and no Vase is left in the Family Room;
5. after Go To the Kitchen the Vase's centre lies in the Kitchen's first-fill
   rectangle with the flower at its mouth, clear of the Case, and the left
   press carries it;
6. File > Exit ends with zero heap, stack and audio owners; the page is opened
   again: one Vase exists, in the Kitchen, with the same id, rectangle and
   flower;
7. from the Kitchen a double-click on the custom playscene's row sends it
   there; Go To > Custom Scenes shows it in the fill rectangle with its flower;
   Enter on the Family Room row sends it back, where it is found again and
   carried.

Then a phone context (390 by 844, touch, the desktop part's stored state):
Go To the Family Room by touch; a plain touch on the Vase opens nothing; Lift
and a touch on the Vase open the list, and that touch, which ends over the
list, chooses no room and leaves Send disabled; at 390 by 844 and at 844 by 390 the
dialog lies inside the screen, its text is 16 pixels, every room and both
buttons are at least 44 pixels, and the list lies inside the dialog; a touch
on Kitchen and on Send moves the Vase. Two seconds later the page is reloaded
without closing the game, and the Vase (same id and rectangle) and its flower
are in the Kitchen: the room checkpoint alone kept the move. `--config hidden` and
`--config disabled` fill the Vase the same way and check that right presses on
the Vase and on its flower open nothing and the left press still carries it.

The page check passed on both runtimes, with `vase.send` hidden on the worker and disabled on the
main thread. A one-off run on the worker (not a tracked check, because it starts from the profile the
every-flower check's plant phase leaves) watered a Daisy and a Tulip to full bloom in the Back Yard, picked them
into a Vase, sent it to the Kitchen and found both flowers in it there, also after an abrupt reload.

Checks run again after the change, on both runtimes unless noted:

- passed: `check_browser_native_goto`, `check_browser_touch_bar`,
  `check_browser_mobile_game`;
- `check_browser_native_garden`: passed on main and on the third worker run.
  Its saved cat decides the last step. In the first worker run the cat was not
  under the can; the second stopped in the game when the cat bounced off the
  Case's shelf (`Native runtime memory requires owned allocation`, raised in
  `native-family-room-background-phases.js` `sound`, called from
  `native-case-phases.js` for `native-plan-bounce-off-shelf.js`). None of
  those files is touched by this change and the check presses no right button;
- For `check_browser_native_marble_vase_flowers`, the plant passed on the
  worker and the vase on main (all
  nine flowers in the Vase, carried, kept through an abrupt refresh, Close with
  zero owners). The worker vase phase stopped twice at its first watering,
  which requires the plant's rush to rise: the Daisy had already reached full
  bloom by then, so watering could not raise it; no Vase is involved at that
  point;
- `check_browser_native_flower_seeds` could not start on either runtime: its
  separately prepared candidate bundle answers 422 for the application
  resources, because the bundle's string table and byte table are no longer
  on disk.
  It now serves the shared bundle and passes on both runtimes
  ([flower seed variants](#flower-seed-variants-and-original-animation-fixes)).

Not covered: a pet near the Vase (the rule that a press over a pet is the
pet's has component coverage with a stand-in pet), a Go To popup with More
rows, a Vase in a playscene that is then deleted in the Editor, the list's
refusal messages on the page (the reasons are covered in the Node file), and
physical touch devices (Chromium emulation only).

## Loose balloons into the Case

The put-away behavior uses the existing loose-part Case gate,
limited to canonical balloon actors directly owned by the current scene with
no borrowed pump pointer. Original balloon resources remain unchanged: no Away
strip or extra Case row is fabricated. Normal Alpo removal handles retirement.
`tests/petz/native-case-balloon-cleanup.test.mjs` covers all three original-colour
factories at drop acceptance, with real removal and no Case-option
writes, and rejects attached and foreign-host balloons.

`python -m tests.petz.check_browser_native_balloon_case --runtime worker --out <new folder>`
passed on the first naturally selected Circus machine layout. Real pointer
input inflated and retrieved a Red Balloon, dragged it into the Case and
removed it from the actor roster. Case row count stayed eight; the Cart's
replacement Blue Balloon remained attached. This browser sample covers Red retrieval and
removal, with all three colors covered by the factory regressions; it does not
claim every color's browser interaction or a main-runtime run.

## Pirate Skull rolling artwork

The Skull intentionally uses its existing `BALL_S3` `RollA`/`RollB` groups for
loose ground motion, preserving the physical bottom-center, and keeps the roll
frame it stops on until something moves it. This is a port activation policy,
not recovered original speed logic; `SpinA` and Coconut rolling remain unused.
See [the source distinction](../original-game/quirks-world-and-interface.md#unused-skull-and-coconut-animation).

`native-pirate-skull-rolling.test.mjs` reads the original SPR as data and checks
both directions, the played-out strip after every update, the
frame and bounds kept over a stop, turning on from that side, reversal,
canonical Host-phase movement, and held/script/foreign-host exclusions and a
drop strip pending at speed 3. Since the eight-sides change it
checks one side per update, forwards to the right and backwards to the left,
on the same bottom-center: sixteen updates each way, a stop, a push on and a
push back through the side it came from; that the eight sides are eight
different `RollA` pictures and that either direction shows all eight within
eight updates from standing and from each side; eight throw headings (every
quarter of pi) in each of the four `+3c10` states; and a release in either
direction at speed 12, where the queued `DroppedA`/`RestingA` is cut, all
eight sides are shown in order and the Skull rests on the side it stops on.
The browser check below was
rewritten for the eight sides (the exact side after every moving
update in both directions, a push on and a push back, lying or standing by
side instead of by group name, which is no longer written), and has not been run since; the results described below
are from the earlier version. It also checks,
with the actual inherited refresh, that a pickup
strip queued on a lying Skull is entered on the same centre, that a strip
queued while it lies loose is entered on the floor anchor, and that
`standRestored` turns the saved bounds of a lying frame into the standing
bounds on the same bottom-center and leaves standing bounds alone. It uses
actual inherited SetDrawRect/FixRects for damage and bounds. The combined
Skull, Sprite_Shel and Filmstrip suite passes **18 tests, no skips** with
`PETZ_GAME_DIR` set:

```text
node --test tests/petz/native-pirate-skull-rolling.test.mjs tests/petz/native-sprite-shel.test.mjs tests/petz/native-filmstrip-playback.test.mjs
```

`check_browser_native_pirate_skull_rolling.py --runtime <main|worker> --out <directory>`
passes in MAIN and WORKER at 40 presentation FPS. It creates the original
Skull through the room factory in the Family Room and supplies explicit native
horizontal velocity (the `+298` entry a pet's swat also uses); physics,
animation, rendering and RNG are otherwise unchanged. In each direction the
Skull rolls until native friction stops it and then, for at least ten further
updates, shows the last roll frame with unchanged bounds; in every sampled
update the bounds have the size of the frame shown, the strip is played out
and bottom Y stays 634. A further push the same way continues with the
following frame. A public pointer pickup of the lying Skull at the centre of
its bounds selects GrabbedA and holds it at the same offset from the pointer
as a pickup of the standing Skull (-12, -6.5 in both runs); each release ends
on RestingA. The check then leaves the Skull lying, waits for a committed
world checkpoint whose saved row holds those lying bounds, reloads the page
and finds the Skull on RestingA with standing bounds, the same bottom Y and
the same centre X.

One-off recordings of the same toy, not asserted by a check, add per-update pictures of a roll and its
stop, a carry that leaves no pixels at the old place, drops in place and from
a carry, and a pointer fling that lands, rolls and stays lying, in the
Family Room on both runtimes and the South Seas on the worker. In one South
Seas recording the Skull left the room when it was released beside the
island's host; that was not examined. A reload clips a toy whose bounds pass
the screen edge back inside, as it does for any toy.

This proves controlled activation, the held pose, pointer interaction and
checkpoint reload, not a recovered rolling-speed policy, play driven by a live
pet (carrying in the mouth, nosing), a Case round trip of a lying Skull or
20/60 FPS acceptance. A Skull enters the Case only from a hand or through
Cleanup, and the native removal strip resets its animation there.

## ToySprite3D removal from the Case and Clothes Closet

Verified: `native-edible-toy-scene-membership.js` compares the
embedded Host (`execution.field3430`) of the Case and Closet, then supplies
`createNativeLightFrameHost(world).hostServices` to the hold-point update.
This reaches the original `4edbe0` branch: grabbed orientation, hold-point
script removal, and geometry refresh. The correction was present in the
working tree when these checks ran.

The two selected cases in `tests/petz/native-case-inventory-original.test.mjs`
passed with the current named assets: Bone, Stick, Milk Bottle and Tug Toy
pickup, carrying, dropping, throwing, Case return and reacquisition; and
Auto-Rolling Ball pickup and self-rolling. Both check the actual grabbed
orientation. Twenty-four focused scene-membership, starter-initialization,
Milk Bottle and Auto-Rolling Ball unit tests also passed, along with two
executable evidence tests in
`tests/petz/test_native_adoption_starter_toy_initialization.py`.
The latter pins the complete 196-byte removal body and Closet publication.
Closet host matching has unit coverage; a live browser Closet interaction was
not repeated. These checks concern the port's routing, not an original-game
bug, and do not establish every ToySprite3D interaction.
