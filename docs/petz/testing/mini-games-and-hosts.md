# Mini-game and host checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the shared mini-game components, each mini-game (with the guided Obstacle Course win),
host characters and the Hosts Options window. The games are described in [Mini-games](../world/mini-games.md) and
the hosts in [Hosts](../world/hosts.md).

Browser checks run the published page in headless Edge with their own storage and real input, end with the game's
Close and need a new folder for `--out` or `--evidence-prefix`.

## Mini-game resource inventories

The authored source gate compares the browser and server inventories for the
shared MiniGame packet, Mr Bonez, Mr Knight and Scarab Crunch. It verifies that
the packets identify the same Rez module and request disjoint resources. The
shared packet keeps the Scarab smoke and shared sound table, while the sleeping
props belong to the Haunted Mansion and Fantasy Castle packets. Run
`python -m unittest tests.petz.test_native_mini_game_resources.MiniGameInventoryTests`
from a source checkout. The local resource suites compare actual packet bytes,
module hashes and resource offsets with the original game.

## The Haunted Mansion's Haunted Box

`tests/petz/check_browser_native_haunted_mansion_box.py` starts on the production
page with fresh browser storage, the test male cat (built through the port's adoption,
`tests/petz/built_pets.py`) imported and the original Intro. It travels to the Haunted Mansion with the Case's Go To.
RealFillOnce `100039c0` puts an ordinary Haunted Box on the floor (Host `+20`
InitFillToyz `4c0a80`). The check uses real page input three times:

1. It presses the box below its lid band and drags it 120 pixels.
2. It presses the box at its centre and drags it the same way.
3. It presses the box in the lid band and drags it the same way.

The first two presses must lift the box (`+3c38` is the CursorSprite). The
third must not lift it and must toggle the lid.

FixRects `10002690` (shared with the Enchanted Box) sets the grab rect `+3bb0`
to the draw rect less a top band of 30 pixels (40 while open). That band is the
lid button `+3c94..+3ca0`, which the Host RunClicks `100021f0` checks.

    $env:PYTHONPATH='.'; python -m tests.petz.check_browser_native_haunted_mansion_box --runtime worker
    python -m tests.petz.check_browser_native_haunted_mansion_box --runtime main

Results: PASS in both runtimes. In both, the box lifted from below
the lid and from its centre. A press 10 pixels below its top opened the lid
without lifting it (the box rect grew from 74 to 114 pixels high).

## Shared mini-game sound component

`native-mini-game-sound.js` recovers the original static XSound construction,
guarded exit, lazy sound-list loading and common playback method. Six component
cases cover aliased global storage, untouched adjacent constants, retry/cached
load bytes, exact FX/output bytes, actual XSound conversion and memory-owner
cleanup. Source and category checks pin
complete original methods and the dedicated 43-sound namespace.

The original `SOUNDS_MINIGAME` list also passes native startup and all 43 name
lookups, lazy-load reuse and cleanup within the startup suite. These
checks use an explicit audio platform; they do not establish mini-game playback
in the application. Its WAV assets are present in the common sound packet. The optional `miniGames`
packet supplies `SOUNDS_MINIGAME`, `SCARBSMOKE` and all thirteen Prairie Dog
sprites: the board, tiles, nine mounds, gopher and fade effect. Its fifteen exact
resources contain 24,120,470 data bytes under the canonical Rez module; the
largest resource is 9,414,554 bytes. It is accepted by the application loader
without changing older bundles. Loader, provider and original-data cases cover it, including shared module
identity and rejection of missing, duplicate, corrupt or executable payloads.

The Wild West populated worker acceptance imports the test male cat (built through the
port's adoption; this run used a saved cat's file, before the check built its pet) through the page, admits it through the native Case and enters the room at
native tick 154. It reaches tick 3781, for 3,627 ordinary updates. An Alley Cat
host arrives naturally at tick 313 with all five active original garments and
their textures. Returning to the Family Room retires the host; native Close
releases all tracked owners. The original EXE, room module and imported pet hashes
remain unchanged. This run does not observe a gift or a Chihuahua host.
The initial
UI entry counter in that log precedes the native tick snapshot; the interval
above uses the native snapshots.

The source clothing dependency scan intentionally includes nine referenced
modules, including Cowboy Boots in commented LnZ rows. Active outfit assertions
strip those comments: the Alley Cat wears five garments and the Chihuahua
three. Resource presence does not establish that commented garments are worn.

## Shared mini-game controller and base ownership

The recovered controller retains original construction, start, stop and
destruction behavior, including its five exact allocation sizes, constructor
failure cleanup, live child publication, unsupported-type behavior and captured
child deletion. Its constructor/destructor replace the equivalent inline Area
paths. Controller and base cases run together, with complete controller source and
neighbouring source and import checks.

The common MiniGame base preserves its displaced reference head, exact 255-byte
text buffers, empty prize vector, borrowed Area/controller and owned smoke child.
Its constructor, destructor and deleting wrapper have complete-body source
checks, and common initialization
and smoke ownership have Node and original-source cases.
The original smoke resource advances through its twenty-one frames; the base
owns its smoke actor and prize vector while retaining borrowed prize-name bytes.
Concrete game integration remains a separate requirement. The controller has
no substitute factory or simulated-success path.

The matching populated main-thread Wild West run reaches native tick 3831 from
entry tick 185: 3,646 ordinary updates. Its Alley Cat host appears at tick 206
and is observed on screen at 207 with all five active original garments.
Family Room return retires the host; both tested closes release all tracked
owners. Original executable, room module and test cat hashes remain unchanged.
Neither
populated run observes a gift. The host attempts gifts only on a newly created
arrival, so a longer stay with the same host is not additional gift coverage.

`tests/petz/check_browser_native_wild_west_interactions.py` passes in both runtimes
with actual pointer input. It presses the pump handle 20 rows below the
handle's top, above the Case. The Case stands behind the pump on arrival, and
a press on the lower part of the handle also presses the Case button behind it
([quirk](../world/bugs/original/pump-handle-press-also-presses-the-case.md)):
three presses at the handle's centre fold the Case, unfold it and press its
camera besides stroking the pump. Three handle strokes advance the pump counter
`1 → 2 → 0`, refill the trough `1 → 1 → 2`, queue the native animation groups
and produce successful native audio play calls. The worker samples Door
`SwingOut`; main samples `SwingIn`. Both finish the original 85-frame sequence
(the worker observation includes the initial frame as an additional state),
play opening and closing sounds, and preserve the absent closing-group lookup.
Native Close releases every tracked owner and original hashes remain unchanged.

The start-up check of the published bundle (`python -m tests.petz.check_native_application_bundle_browser --updates
20`) passes with the shared mini-game controller and sound integration: it registers 18 scenes including the
Circus and performs no network request while offline. It exercises start-up and
bounded updates, not mini-game play or shutdown.

## Silver Hoop color

`tests/petz/native-hoops.test.mjs` checks Silver's corrected first-fill color 10,
unchanged Gold color 4, all other property values and native RNG order/count.
It also preserves all 37 restored descriptors for legacy and custom colors
without random draws. The original module/SPR evidence includes Gold/Silver
Hoops, Gray Dog Food Bowl and White Water Bowl, in addition to the existing
red/blue comparisons. Fourteen Node cases and four source cases pass; the
wrong Silver value is recorded before correction. See
[the original defect](../world/bugs/original/silver-hoop-described-as-yellow.md) for
source addresses and evidence. No color-preference learning claim is made.

## Yellow Flying Disk delivery

The filename regression has component cases and original-source cases.
`tests/petz/native-haunted-mansion-hourly-original.test.mjs` passes all 164 list
entries through the original toy factories, placement and minute-1 cleanup.
The fixture supplies the clock minute and each swept draw, preserves original
tables, and treats the separately omitted Haunted Box packet as a first-fill
baseline rather than an hourly failure. This is native factory/lifecycle
coverage, not a naturally timed browser gift observation. 

## Scarab Crunch

`tests/petz/test_native_scarab_crunch.py` pins 74 complete original bodies (game,
seven child classes, the inherited draws, `percentChance` and
`MiniGame::Update`/`Stop`), every used vtable slot and vbtable, the state and
sound jump tables, the art names and group strings, the scarab start points,
the vase group mapping and the catch, miss and outcome rules.
`tests/petz/native-mini-game-scarab-crunch-original.test.mjs` runs the real
controller, game and children over the original Rez and Arabia art: start-up
children and films; a cursor that never reaches a scarab loses on the first
escape (played 1, no prize); a cursor that follows each scarab wins after six
catches with one prize call (wins 1, played 1); the pet's rectangle catches
six as well. A second pet during play no longer ends the round (a port
addition, see [Mini-games with several pets](#mini-games-with-several-pets)). Heap and
stack owners return to zero, with catch smokes released as the Area's exit
would. `tests/petz/native-scarab-crunch-resources.test.mjs` and
`tests/petz/test_native_scarab_crunch_resources.py` check the exact packet and its
merge into the canonical Rez module.

`tests/petz/check_browser_native_scarab_crunch.py` (candidate from
`tests.petz.prepare_native_scarab_crunch_candidate`) imports the test male cat, admits
it, travels to Arabia, drags the Case off the vases, presses the vases and
plays only by moving the real mouse into each scarab's path. Both runtimes
win the round with six cursor catches and no miss (worker: catches at ticks
244..344, prize Goldfish Bowl; main: ticks 284..387, prize Catz Plush), each
prize admitted to Arabia with its original film; the pet's Scarab Crunch
statistics become 1 win in 1 game; all 23 game-owned allocations retire and
the Area's own lids return. Save pets writes the statistics to the durable
pet file; strict Close releases every tracked owner; relaunch resumes in
Arabia with the same prize (ID 132) from the committed Host rows and the
saved statistics, and closes clean again. An earlier main-thread win drew
"Yellow Flying Disc" and loaded no toy, reproducing the original filename bug
before [the filename correction](../world/bugs/original/yellow-flying-disk-lost-to-a-misspelled-name.md).
Earlier worker runs also observed a cursor that fell behind an escaping
scarab losing the round (played 1, no prize). 

The Arabia StaticVaseLid `PlayAnim` port body had its reset and group lookup
inside a line comment, so the lids never took their pop poses (in a browser the
stray `name` read `window.name`; in Node it threw). The body now runs as
`58b500` does; the Scarab Crunch original-art test exercises it on all four
lids.

## The obstacle course

`tests/petz/test_native_obstacle_course.py` pins 75 complete original bodies (the
game with its jump table, eight children, the Host thunks and
`MiniGame::Update`). It also pins the slots and vbtables, the four-button
limit, the sound, state, choice, pass and fail rules, the bridge, table, hoop
and slalom tests, the leaks and the strings.
`tests/petz/native-mini-game-obstacle-course-original.test.mjs` runs the real
controller, game and children over the original Rez art. Presses go through
the selector's and buttons' own Host RunClicks; the pet's rectangle, ledge and
action stand for what it does; the local clock advances one second per 20
updates. It covers startup and layout; a full win (sounds `1f, 21×4, 20`, one
prize, wins 1, played 1); the pet leaving and the quit corner; the press
rules; and the table, slalom and bridge rules and the explicit jump choices.
A second pet no longer loses the table (a port addition, see
[Mini-games with several pets](#mini-games-with-several-pets)).
`tests/petz/native-obstacle-course-resources.test.mjs`
and `tests/petz/test_native_obstacle_course_resources.py` check the packet.

`tests/petz/check_browser_native_obstacle_course.py` (candidate from
`tests.petz.prepare_native_obstacle_course_candidate`) admits the test male cat and
travels to AsianTemple. It presses the monkey and presses the buttons with the
real mouse, one obstacle at a time. Carrying the pet with the right button on
its scruff, it takes the pet through the two inner slalom gates, onto each
quarter of the bridge and off, and onto the table for 16 seconds and off. The
hoop is left to the pet. In both runtimes the slalom, bridge and table passed
natively. The pet did not jump through the Gold Hoop within 3,600 ticks, and
the player quit through the corner (states ending in 7). Statistics were 0
wins and 1 game, saved, and the same after a reload. Every game owner retired,
the sleeping monkey returned and strict close released everything. 

A later guided WORKER run of
`tests/petz/check_browser_native_obstacle_held_hoop.py` passed the complete course
with the original male cat fixture. Public input guides the first three
obstacles as above, then picks up the exact course Gold Hoop once and holds
it stationary at a visible height derived from the pet and native floor.
Passive observations retain the pet's actual action `526` (`0x20e`) targeting
that exact toy, the native `66b978` latch and the native Hoop pass. No action,
RNG, trait or native clock is forced. The hold has a predeclared 3,600-update /
600-second bound; the final transition has a 600-update / 60-second bound.

`python -m tests.petz.check_browser_native_obstacle_held_hoop --runtime worker|main --evidence-prefix <new folder>`
imports the test male cat, built through the port's adoption (`tests/petz/built_pets.py`). Input guides the slalom, the bridge and the table,
then holds the Gold Hoop once at a stationary position. A built cat has never been praised at a hoop: without
teaching, the built cat investigated the held hoop (goal 47) and then took it out of the hand (goal 70), and the
check stopped on the loss of cursor ownership. So the check teaches it once the hoop is held, through the game's own
learning routine (`Personality::ReinforceAssociation` `530560`: 25 rewards of goal 55, jump through the hoop, with
the held hoop as its object), and its record names the goal queue and the cat's learned scores in goal 55's
category before and after the teaching. When the game takes the hoop back, the check holds it out again once it
lies where it rested, three holds in all, and reports each. In its first run with the teaching the scores rose
from none to 25 (the hoop's relationship identifier 10100) and the worker run won; the main run lost the hoop
when the cat chose goal 32, before the re-hold was added. In the next main run the cat jumped through the held hoop
(action 526, the `66b978` latch) and the course was won, but the check reported a lost hoop: it read the game, then
the hoop, and the pass (`590170` ends the hoop obstacle and counts the pass in one call) fell between the two reads.
The hold now reads the hoop first and checks for a pass before it treats a missing hoop as a loss. In that run's
worker leg the first slalom press made no obstacle within 60 updates. A button takes a press only once a local-clock
second has passed since the buttons' Init, and `585080` compares the seconds within the minute, so a press just after
the minute turns is refused until that second comes round again; that is the refusal the record fits, but the local
time of the press was not recorded. Both course checks now press again, every 25 updates, until the obstacle comes. In the runs with a saved
cat's file, before the check built its pet, the pet's original action 526 and the `66b978` latch
produced the fourth pass without loss of cursor ownership. The original game reaches win state 6 (the final
states are `5 → 3 → 4 → 6`) and retires 15 course owners. Save Petz and a fresh runtime both read wins 1 and
played 1 from the saved pet. Both runtimes pass. A win's prize is a random toy of the species' list
(`MiniGame::GivePrize` `593b70`); when it is a stool, its two ledges stay in the Area, and the check requires
that no other ledge remains (with the built cat the prize was a stool).

This establishes a guided full course in both runtimes. It does not establish an unassisted win, success of an
arbitrary pet, or a resolution of
[the pet missing after Case admission and Temple travel](../world/bugs/port/pet-missing-after-case-admission-and-temple-travel.md).
`tests/petz/test_obstacle_held_hoop_observer.py` covers the observer, including rejection of a Close that leaves a
mixer.

Two faults were found on the way:

- **A held Hoop at quit.** The cursor-held Hoop became parentless when the game was quit and survived Close (94
  heap allocations, one global, one mixer). The original Hoop destructor removes its toy unconditionally; the
  port's earlier clean-up for an unheld toy had not covered the held case. A held toy now keeps its scene
  ownership: its Area parent survives quit and release, and Close frees the toy. See
  [the original leak correction](../world/bugs/original/obstacle-course-leaks-ledges-and-gold-hoop.md).
- **A pet waiting at the Door.** The pet gate can fail when the game has brought the pet to the Case Door on
  its own before the check's admission: that pet holds a slot but is only waiting behind the closed Door, and
  travel puts it back into the Case ([Scene travel](../world/scene-travel.md#scene-travel-go-to-1)). The shared
  helper `tests/petz/native_case_admission_browser.py` took it as admitted. It now follows such a pet until it has
  come out into the scene, and admits it through the Case menu if it went back instead.
  `tests/petz/test_salon_sponge_observer.py`
  (`test_pet_waiting_at_the_door_is_followed_until_it_is_out_or_readmitted`) covers both endings with a stand-in
  page.

## Mr Bonez

`tests/petz/test_native_mr_bonez.py` pins 50 complete original bodies (the game with
its jump tables, the three child classes, the folded stop, the vector helpers
and the inherited bodies), every used slot and vbtable, the state, sound and
note tables, the tile rectangles, note points, layers and the entry and
outcome rules. `tests/petz/native-mini-game-mr-bonez-original.test.mjs` runs the
real controller, game and children over the original Rez art with a local
clock of one second per 20 updates: start-up children; a player copying every
shown sequence wins after four rounds (one prize, wins 1, played 1); a colour
that was not shown loses (played 1, no prize). A second pet arriving during
entry no longer ends the game (a port addition, see
[Mini-games with several pets](#mini-games-with-several-pets)).
`tests/petz/native-mr-bonez-resources.test.mjs`
and `tests/petz/test_native_mr_bonez_resources.py` check the packet.

`tests/petz/check_browser_native_mr_bonez.py` (candidate from
`tests.petz.prepare_native_mr_bonez_candidate`) admits the test male cat, travels to the
Haunted Mansion, presses Mr Bonez, lifts the pet with the real mouse while the
tiles are shown and carries it so its centre lands on each shown colour. Both
runtimes won all four rounds (10 entries; prizes Stars Mug in the worker and
Silver Hoop in the main thread, each admitted with its film); statistics became
1 win in 1 game; all 10 game owners retired and the sleeping Mr Bonez returned.
Save pets wrote the statistics; strict Close released every owner; relaunch
resumed in the mansion with the prize (ID 131) from the committed Host rows and
the saved statistics. An earlier main-thread run lost because the pet, left on
the floor, walked onto a tile during entry. 

## Mr Knight

`tests/petz/test_native_mr_knight.py` pins 71 complete original bodies (the game
with its two jump tables, the nine child classes, the stop and
`MiniGameController::Stop`), every used slot and vbtable, the state and sound
tables, the Init order, art names, layers, group tables and the press, choice
and outcome rules. `tests/petz/native-mini-game-mr-knight-original.test.mjs` runs
the real controller, game and children over the original Rez art; the only
input is a press on a button sprite through its own Host RunClicks. It covers
start-up children; the press guards; a player choosing Rock every round who
wins after a tie (one prize, wins 1, played 1) and one who loses two rounds to
one (red, blue, red marks; played 1, no prize); a press during the reveal
replacing the judged choice; and the pet leaving (nothing counted). A second
pet no longer makes the knight win (a port addition, see
[Mini-games with several pets](#mini-games-with-several-pets)).
`tests/petz/native-mr-knight-resources.test.mjs` and
`tests/petz/test_native_mr_knight_resources.py` check the packet.

`tests/petz/check_browser_native_mr_knight.py` (candidate from
`tests.petz.prepare_native_mr_knight_candidate`) admits the test male cat, travels to
the Fantasy Castle, presses the knight and, whenever the hand loops, presses
Rock, Paper and Scissors in turn with the real mouse without reading the
knight's choice, pressing the knight again after a loss. Both runtimes won 2-1
after a tie (prizes Brown Picture Frame in the worker and Rose Seeds in the
main thread, each admitted with its film); statistics became 1 win in 1 game;
all 15 game owners retired and the sleeping knight returned. Save pets wrote
the statistics; strict Close released every owner; relaunch resumed in the
castle with the prize (ID 132) from the committed Host rows and the saved
statistics. An earlier main-thread game was lost two rounds to none (played 1).

## Mini-games with several pets

`tests/petz/native-mini-game-multi-pet.test.mjs` plays every mini-game with the real
game modules and original art (the original-art fixtures) and room pets
carrying starting mini-game results stated in the test's own helper
(`tests/petz/native-mini-game-fixture-pet-results.mjs`; no saved pet is read): a
male cat, a female cat and a male dog that have never played, and a female
calico cat that starts with results that are not zero. It covers two and three pets starting and finishing
each game, a pet arriving or the Init pet leaving during play, a different pet
catching, entering, passing or placing, wins and losses crediting every pet in
the room, and an empty room keeping the original ending. The first test pins
twelve one-pet sessions to digests taken before the change.
`tests/petz/native-mini-game-launch.test.mjs` covers the start with two and three
pets and the no-pet notice.
It also covers a press inside the Case: neither a start nor the notice while
the Case is in the current scene, and the original answers outside the Case
or with the Case in another scene. `tests/petz/check_browser_native_mini_game_case_press.py`
(default worker runtime; `main` for the main thread) adopts a pet, puts it
away, drags the Case so its Pick A Pet button lies over Arabia's vases and
presses it: the pet list opens with no message, and a press on the uncovered
vases shows the no-pet message once. See the [bug fix](../world/bugs/original/press-on-the-case-starts-the-mini-game.md).
`tests/petz/check_browser_native_mini_game_two_pets.py --game scarab|bonez
--runtime worker|main [--out <folder>]` imports the test cat pair (a male and a
female cat the port's adoption code builds for the run, under `--out`), admits both, presses the
vases or Mr Bonez with both in the scene and plays the game with the real
mouse; both pets' results rise by one game and, on a win, one win. See
[Mini-games with several pets](../world/mini-games.md#mini-games-with-several-pets).

## Per-room Hosts Options and About Host

`python -m tests.petz.check_browser_native_host_options --runtime main|worker --out <new folder>` exercises the actual
Options menu, the original fifteen-selector presentation, disabled Modded
hosts only choice and removal of the old General checkbox. The final panel
shows ten selectors while retaining fifteen internal policies; Adoption
Center, Family Room, Nursery, Kitchen and Salon are omitted. The four visible
rooms without hosts permit only No hosts. Each change is
read back from the native application's cached policy as it is made; the
window has no OK and no Cancel, Close and Escape keep the policy, and a fresh
page in the same profile restores it. Actual travel verifies About Host in Wild
West, including its Chihuahua/Alley Cat content while hosts are disabled, and
its absence in Fantasy Castle, AsianTemple and Haunted Mansion.
This does not sample spontaneous host arrival or every room's retirement.
The same check covers Most hosts at once and Hosts visit even with many pets
out (moved here from Cheat Options): a line each right below Disable all
hosts, each label beside its control; 1 and off at first, as the game has them
(`world.nativeHostLimit`, `world.nativeHostsWithManyPets`); 2 and on reach the
game at once, and so do 1 and off set back; Escape keeps a change, and Close
keeps 2 (with Wild West's No hosts) through the fresh page, which shows 2
again. No run of the check with the window applying each change at once is
recorded yet.

The final row scrollbar styling is covered separately by
`python -m tests.petz.check_browser_host_options_layout`: real browser panels at
1200×900 and 640×480 use a 16-pixel classic scrollbar when needed; nine Tabs
reach visible Haunted Mansion and scroll the list when it overflows. Its
three nonempty host choices remain disabled and Close preserves No hosts.
Three more Tabs reach Disable all hosts, Most hosts at once and Hosts visit
even with many pets out, a line each in that order with each label beside its
control and the last one visible (at 640×480 the panel's
body scrolls to it; passes). This lightweight fixture starts no native game. It disables
Playwright's headless hide-scrollbars flag for meaningful scrollbar screenshots.

Settings and panel regressions cover one-time legacy migration, unavailable
startup storage, default and reserved modes, no per-tick storage reads, queued
worker writes (one at a time, a later change taking the place of the one that
waits, the last one kept), Close waiting for a write and a reopened window
reading after it, failed reads and writes, and disposal during a pending write.
A UI write error stays visible until a later write succeeds; only first-start
migration can retain its legacy policy in
memory when storage is unavailable. The roster import regression limits the
page settings dependency closure to the two lightweight metadata modules.
The runtime host tests additionally exercise real Arabia KillHost, attachment
update, removal marking and smart-link detachment without retirement hooks;
that proves deferred retirement rather than immediate heap destruction.

## Entry coin and jewel visibility

`tests/petz/check_browser_native_treasure_visibility.py` passed
MAIN and WORKER with Sapphire. The existing themed-toy hook chooses each of
DoubloonA, DoubloonB and DoubloonC on entry to the South Seas; the test does
not write their frames or rectangles. All three gain positive bounds before
any adopted pet is present. Room items requests Sapphire through the room's
normal host-gift path; it has positive bounds while held and after offering,
and twenty more updates run without page/runtime errors. Some hosts leave
with their gift, so the check permits bounded requests for another host.

These observations
establish frame selection and geometry in the browser; a snapshot may still
have the Case or a host in front of a jewel. They do not by themselves prove
pixel hit-testing or every gift's browser behavior. The component tests cover
all four jewels, every sparkle frame, Sapphire's pending-drop path and all
three coin strips; ten JavaScript and ten original executable evidence tests
passed without skips. See the [original-game correction](../world/bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md).

The required South Seas PR source check passed for DoubloonA, DoubloonB and
DoubloonC. The production filmstrip loader reads a separate authored SPR for
each coin. The native themed-toy placement moves each coin from the Crib into
South Seas. The fixture uses the canonical family-toy `FixRects` dispatch at
`+1ac`, and the first filmstrip update through `+1f8` publishes the last drop
frame. The check verifies 12 × 8, 16 × 10 and 20 × 12 bounds centered on
the two-draw placement points. The following update keeps the same bounds and
uses no further chance draws. The installed comparisons still check the
shipped frame tables, explicit drop and replacement resting sequences, and
the held-coin drop behavior.
[Doubloon frame tests](../../../tests/petz/native-doubloon-frames.test.mjs)

The required PR source check also passed with an authored Sapphire SPR. The
production decoder reads the generated resting, drop and sparkle groups. The
fixture omits `GrabbedA` and runs the host's `SetUsed` and pending-release input
with the Sapphire's native dispatch. The first drop update publishes 14 × 11
bounds, the second publishes 12 × 13, and the resting frame publishes 8 × 10.
Both sparkle frames appear with two chance draws total. This check uses
generated frame geometry. The separate four-jewel comparison still verifies
the installed SPR digests and frame geometry.
[Jewel visibility tests](../../../tests/petz/native-jewel-visibility-original.test.mjs)

The strengthened check also passed on both runtimes with a Ruby against the
default updated asset build. It
moves the Case by its handle using real mouse input, requests the host gift,
waits for the host to leave, and requires the jewel to be on-screen and clear
of the Case. A real mouse press picks up the same Ruby, carries it to the
middle of the room, and releases it; cursor ownership and changed bounds are
checked throughout. Both runs continue without errors. The offered and
carried Ruby screenshots were visually inspected. This adds actual pickup
coverage for Ruby; Sapphire's browser check covers the host and offered
bounds, while Diamond and Emerald retain component coverage. All contexts
and their temporary server were closed.
