# Cheat Options checks

[Documentation](../../README.md) | [Testing](README.md)

These checks cover [Cheat Options](../interface/options-windows.md), [Pet Manager](../interface/tools-menu.md#pet-manager), the General Options pet limit,
needs, growth, sex and neglect. They also cover the [Pregnancy tab](../interface/tools-menu.md#pregnancy)
in Breed, the service's litter size controls, visitors in Hosts Options and the
[Scene menu](../interface/scene-menu.md) controls for room items, weather and lighting.

Node tests named `*-original.test.mjs` run on the imported assets with pets the fixture builds. Browser checks run
the published page in headless Edge with their own storage and real input, end with the game's Close (no native
or platform owner may remain), fail when a source file changes while they run, and need a new folder for `--out`.

## Cheat Options

The pet limit and litter size are covered by `browser-general-options-extension`, `browser-cheat-panel`, `browser-pet-limit-setting`,
`browser-shell-i18n`, `browser-game-reset`, `ui-availability`, `browser-options-panels` and
`browser-i18n` (all `tests/petz/*.test.mjs`): validation of the limit's range, the deployment default
against a stored preference, the captured current and next limits, no native cheat call
when the limit is saved, failure of the durable write, denied storage getters, the scope of a reset
and the hidden and disabled policy.

The window has no Love or Make pregnant button, no Partner list and no Litter
size selector (`browser-cheat-panel` requires their absence): kids of two pets
are made in [Tools > Breed](../interface/tools-menu.md). The cheat service keeps
the two actions, `love` and `make-pregnant`. `browser-cheat-options` checks
their request shapes: Make pregnant takes no litter size or one from 1 to 4
and refuses any other value, Love refuses a litter size, and a queued request
keeps the count it was made with. The backend tests include explicit counts 1
to 4 and native save and readback, keeping the original count draw. The
browser checks reach the two actions through `pair_cheat` in
`tests/petz/native_application_context.py`, with the window open, and press
Refresh so that the window shows the result (see
[the Breed tool](breeding-and-family.md#the-breed-tool)).

In the browser, on both runtimes (`check_browser_native_selected_litter`): General Options
saves the next capacity 4 while the current game stays at 2; after save, Close
and reload, three adopted pets occupy the four-slot Case. Make pregnant,
called through the cheat service
with an explicit litter size 4, produces four unborn offspring, retained by
native save/readback and fresh reload. A later reduction to capacity 2 retains
all three adopted files and roster entries. The fixture includes a one-time edit of the imported parents'
iris-outline pairs for a separate inheritance check; it forces no offspring,
random value or position. This is not a birth or delivery test, and not a test of all capacity
combinations.

The menu, panel, controller, inventory, pet and native Case append tests cover deployment
restrictions, explicit/stale selection, queued-request argument copying,
concurrent-action rejection, retained-frame failure ownership, accessible
controls and error handling.

Inventory tests use constructed native Case/catalog owners and actual
registry/LKV writes with fresh native readback. They reject unsupported,
secondary and Case-ineligible entries and forbid RNG during unlock. The original
append path retains its callback-sensitive actor reads. Fresh Case loading
follows native catalog order; tests require exact filename multiplicities and
that order, rather than preserving the order of live append operations.

`tests/petz/browser-cheat-pets-original.test.mjs` has two original-resource cases.
A male cat's case applies needs, health and growth through native setters and
geometry reload, then writes and independently reads a fresh native pet owner;
all nine trait values survive. The pregnancy
case uses a native-generated, saved and reloaded two-child pregnancy. The cheat
changes only its timestamp DWORD, preserves every other PetzInfo byte and
unborn owner, and the real lifecycle requests Nursery delivery at phase 1.
This establishes the due-time transition,
not a complete browser birth or natural mating outcome.

`python -m tests.petz.check_browser_cheat_options --runtime main` and `--runtime worker`
both passed on the actual page with isolated browser profiles and the pre-Circus
catalog. In that catalog, the native Case expands from 8 to 82 entries; a repeated unlock adds none, and two fresh startups
retain every path, selector and ID with original catalog ordering.
The current check expects only **Pets** and **Toys** tabs and verifies that Hosts,
Room Items, Room Access and Pregnancy are absent.
Pet controls remain disabled until an explicit selection.

Each run imports a copy of the test male cat, built through the port's adoption
(`tests/petz/built_pets.py`), travels through Go To to the Family
Room, admits the pet through the Case and pauses through Debug Options. Real
Pet Manager buttons restore needs, clear illness and change growth to 42
without advancing the paused tick. Native Save
pets writes the pet; a fresh native deserializer reads the exact changed
traits, and a fresh page admits the saved pet at growth 42. Three native Close
cycles per runtime release all tracked heap/global, stack and audio owners.
No browser or CSP faults occur, and the imported pet file's hash remains unchanged.
The recorded run (growth 27 to 42, paused at tick 149 on the main thread and
108 on the worker, a 59,148-byte save) used a saved male cat's file, before the
check built its pet.

The browser checks now use **Tools > Breed... > Pregnancy** for Finish Current Pregnancy,
Speed Up Pregnancy and Stop Pregnancy. They select the live pet by ID independently of
the breeding pair. The recorded browser results below predate the move. The initial
eligibility check uses a pet that is not expecting. The native fixture above verifies
the due-time action separately.

### Added cheats

- `tests/petz/browser-cheat-pets-more.test.mjs`: each new pet cheat on
  native PetzInfo storage: needs, personality (categorical traits refused),
  spay refusals and reverse, certificate, mini-game results, Speed up (only the
  conception time changes; never due), and the pair refusals (same pet, same
  sex, youngster, other species, spayed, pregnant, raising a litter, no
  storage) before any native call.
- `tests/petz/browser-cheat-pets.test.mjs`: Heal pet sets sickness (biorhythm 3) to
  0 and leaves fleas (biorhythm 5) unchanged. Earlier versions of the port
  cleared fleas instead; the run above that "clears illness" predates this
  fix.
- `tests/petz/browser-cheat-options.test.mjs`: every action has a distinct control
  key and exact arguments; a disabled key is refused inside the boundary.
- `tests/petz/browser-cheat-panel.test.mjs` checks the groups, values, requests and
  deployment keys in Cheat Options and Pet Manager. It also checks the selected pet on the Pregnancy tab
  in Breed and the limit that prevents Speed Up Pregnancy from making a litter due.
- `tests/petz/browser-breed-panel.test.mjs` covers switching tabs, refreshing and the
  deployment restrictions on the Pregnancy tab.
- `tests/petz/browser-cheat-pairs-original.test.mjs`: the test male and female
  cats, built through the port's adoption, launched one day after their session. One world conceives through
  `PetSprite::Mate` as the mating state calls it; an identical world uses Make
  pregnant. Both use the same random draws and litter and write
  byte-identical pregnancy saves (184 draws, a litter of 3 and 112,122 bytes in
  a run with saved pets' files, before the test built its pets). Then Love gives both cats type 2
  level 4 toward each other (and energy and fullness 80), a native save and
  readback keeps it, Speed up by a day leaves the litter not due, and Finish
  makes the real lifecycle start delivery.
- Stop pregnancy and Swap sex are covered by
  `tests/petz/browser-cheat-pets.test.mjs`, `tests/petz/native-pet-lifecycle.test.mjs` and
  `tests/petz/native-pet-lifecycle-services.test.mjs`. Refusals cover dependent or
  retained born children, raising a litter, delivery, all ten queued Goal56 or
  embedded Plan52 tokens, current/requested State72 and a peer-only Plan52
  targeting the selected pet. Nonpregnant settled phase -1 remains eligible.
  Reciprocal live/loaded Case tests preserve base pairs and temporary social
  levels 0–2 while disabling only enabled type 2 courtship levels 3/4.
- The options and panel tests cover exact selected-pet
  requests, live eligibility and independent hidden/disabled keys for both
  actions; the needs, personality, pair and growth actions are in
  `tests/petz/browser-cheat-pets-more.test.mjs` and
  `tests/petz/browser-cheat-grow-up-instant.test.mjs`.
- The `Stop pregnancy and Swap sex` case in
  `tests/petz/browser-cheat-pairs-original.test.mjs` runs a real conception between two cats,
  cancellation, native save/readback, reconception and a pregnant sex swap.
  Each cancellation retires the five
  observed conception owners; the cheat itself draws no RNG. Both current sex
  and own ancestry sex survive native readback; the main genome, spay status
  and historical ancestry bytes are preserved. Normal Save pets persists
  these edits, including loaded Case relationship rows; the actions do not
  commit files themselves. Copied ancestry is not rewritten, so the original
  parent-event query may respond to a parent's changed current sex. This is
  native backend acceptance, not natural courtship or new birth evidence.
  Run with `node --test --test-name-pattern="Stop pregnancy and Swap sex" tests/petz/browser-cheat-pairs-original.test.mjs`.
- Earlier `--part reproductive` runs passed in worker and main with a male and female cat pair.
  They used Cheat Options for Stop Pregnancy and Swap Sex and the cheat service for Make pregnant.
  `python -m tests.petz.check_browser_cheat_options --runtime worker --part reproductive --evidence-tag observer-fixed`
  and `--runtime main --part reproductive --evidence-tag acceptance`.
  Make pregnant supplies the required unborn litter; Stop pregnancy retires
  every captured owner and clears the six owner slots, count, time, seed and
  delivery flag. A second real conception exercises pregnant Swap sex's same
  cleanup; the father is then swapped from male to female. Current and own
  ancestry sex agree throughout. GUID, spay status and personality stay intact.
  Worker observes four and three retired allocations for Stop and Swap;
  main observes six for each, according to the unforced litter sizes.
  Before Save pets, fresh native deserialization still sees the previous
  pregnancy/sex, proving neither action autosaves. Ordinary Save pets commits
  the edits; a fresh page, real Case admission and another native readback
  preserve them with no unborn or born children. Full public Close leaves
  heap, stack, audio, graphics, watchers, messages, windows and display owners
  zero and input disposed. Original pet files remain byte-identical. The check compares the selected pet by
  its native actor ID, not by the window's composite key.
  The corrected observer requires one inspected native ID and verifies the
  selected UI actor/info token key. No production fix or relaxed gate was
  needed. Unsafe-state refusal, genome and historical-ancestry invariance remain
  covered by the native cases above; these browser runs do not deliver a litter.
- `python -m tests.petz.check_browser_cheat_options --runtime main|worker`: now also
  runs a pair part (`--part pair`) with the built test cat pair imported and
  admitted. Pet Manager handles Set need, Set trait, Set results, Award
  certificate and Spay. The Pregnancy tab handles Speed Up Pregnancy and Finish Current
  Pregnancy. The cheat service supplies Love and Make pregnant. Save pets and a fresh
  page keep each value (read back by a fresh native deserializer; the
  pregnant female's file was about 126–127 KB with four unborn kittens and
  about 77 KB with one in the recorded runs); then Reverse spay. Both cats
  then play in the Family Room for 100 ticks, Finish makes the litter due and
  play resumes: the mother enters the Nursery, gives birth there and the
  birth certificate dialog follows. The original game enters an empty Nursery
  instead (see the
  [bug fix](../pets/bugs/original/litter-due-in-a-room-goes-to-an-empty-nursery.md)).
  Both runtimes passed with the earlier controls.

**Grow up.** `tests/petz/browser-cheat-pets.test.mjs` and
`tests/petz/browser-cheat-pets-more.test.mjs` check the stages and targets on native
PetzInfo storage: a dependent stops at 12 (and is offered 12 again when it is
already that old), an adult is refused, without the game's pet storage growth is
the only write (no geometry, cached growth or dependency change), and the stage
names follow the species (Kitten for a cat, Puppy for a dog).
`tests/petz/browser-cheat-grow-up-instant.test.mjs` checks the round trip on native
storage: Grow up of one kitten takes the rest of its litter to the same growth
(to 12 with the round trip, to 12 without it, with the littermates named, and
to 6 for the younger ones only), also when the mother is in the Case and her
litter is found through her registry row, and a litter left at 6, 12 and 12 by
an earlier version is grown from 6 and comes out whole
([the bug](../interface/bugs/port/growing-up-part-of-a-litter-stopped-the-game.md)).
The round trip repairs
the later sibling's GUID as `4d9190` does (new GUID in row and ancestry,
`+9bc` from the counter, the first sibling unchanged), marks the family with
Pet `+6c(1)`, deletes it through `4ce070` with only the mother saved, then
passes WM_COMMAND with her ID and the pressed empty Case slot to `4ce4b0`,
runs the new mother sprite's lifecycle step and puts the independent kittens
away, each saved (`4ce4b0` and `4d1270` are stood in for in this test); with
no storage or no empty slot it only writes growth; a family that cannot be put
away is reported and the Case is not used.
`tests/petz/test_browser_cheat_grow_up.py` pins the stage constants, the
`4d93d0` age step and its setter, the `51e410` size rebuild, the `4d1590`
Juvenile-age branch, `4d1270` as the only caller of `4d1590`, `4e3420`'s
store of the slot in `+3dc0`, `4ce4b0`'s WM_COMMAND pet-ID range and Case
`+2dc` call, `4d2d90`'s call of `4d1270` right after `AlpoSprite::RunUpdate`,
and `4d9190`'s counter, `jge` and `46cfa0` repair of the copy
being registered.
`tests/petz/browser-cheat-grow-up-instant-original.test.mjs` uses the generated
pregnancy of the built test cats: Finish current pregnancy, then ordinary
updates deliver three kittens in the Nursery, all with one GUID. The born
family is saved as Save pets saves it. Grow up of the first kitten takes all
three to 12 and brings the family out at once: the later two siblings get new
GUIDs (row and ancestry agree). The writes come in the game's order: the mother put
away with her litter, then, after `4ce4b0` takes her out of the Case and her
lifecycle step restores the litter, the mother and each kitten put away; her
child slots are clear, `0x864` is posted and the Case command is not left
queued. Each kitten's own file reads back through a fresh native reader. The same born family grown naturally (four next-day launches,
`evolveNaturalFamily`) gives the same name, sex, growth 12, dependency, genome,
ancestry apart from the GUID, and character IDs (3000, 3001, 3003 in the
recorded run); the instant kittens' GUIDs are unique.
`tests/petz/browser-cheat-grow-up-original.test.mjs` keeps the reload path: with no
pet storage the cheat only writes growth (Grow up of the first kitten, the rest
of the litter with it), and the next same-day world restores
the mother: notice `0x864`, every kitten independent with its own file, with
the records of natural growth. Its second test gives a born litter the ages an
earlier version could leave (the first kitten at 6, the others at 12) and lets
the game restore it: the first kitten stays, `0x864` is posted with `+17c` at
-1, the Growing Up dialog's paint draws the grown kittens, the mother's file
(one child record for a count of three) reads back, and the next start with it
brings her back with that kitten and saves a file the reader without the
recovery also reads
([the dialog](../interface/bugs/port/growing-up-part-of-a-litter-stopped-the-game.md),
[the file](../pets/bugs/port/a-family-file-with-an-empty-child-slot-stopped-the-start.md)).
`python -m tests.petz.check_browser_cheat_options --part grow` continues the pair
part after the birth. Retake all pictures retakes the mother and every newborn
(the mother's picture is the combined one, palette index 4 background, and
her saved file holds it and the newborn pictures). Grow up on the first kitten
through the panel (Set age is disabled for them) takes the whole litter to 12,
brings the family out again and puts it in the Case, each kitten's own file
committed with growth 12, no children and its own GUID. Resume, clicked in Debug
Options, brings dialog 186 at once. It is modal (`411770` opens it with
`DialogBoxParamA`), so Debug Options lies under it, inert, until it is answered
([port windows under the game's dialogs](../../interface/page-and-windows.md#port-windows-under-the-games-dialogs)):
the check answers the dialog, then closes Debug Options. Then a kitten taken
out of the Case keeps independence, growth 12 and no mother after another
Save pets and fresh page. The birth certificate (188) names are no longer
doubled: the check answers each dialog once (a native edit control keeps its
own text, so filling it again before the dialog closed appended a second copy).
Its earlier version, which grew every kitten in turn, passed in both runtimes
(the worker litter had four kittens, whose four files have four GUIDs; the main
litter had one); the version that grows one kitten has not been run. The dialog read
"<mother>'s offspring have grown up enough to come out all alone! Now you can
select them with the Pick a Pet buttons.", with the test female cat's name.

## Neglect and removal cheats

The panel suite (`tests/petz/browser-cheat-neglect-panel.test.mjs`, with the DOM
double of the Cheat Options suite) checks that Neglect, Reset neglect and
Restore are disabled without a selected pet or a running game and that the panel
has no Delete pet... (deleting a pet is in File > File Manager, [the Petz
folder](../../testing/local-files.md#local-files-the-petz-folder)); that the first press of Neglect only
opens the confirmation, which
names the pet, says it cannot be undone and focuses No, while the panel is busy;
that No, Escape (whose key never reaches the panel), the close button and Enter
on No send nothing and leave the panel open; that Yes sends exactly one request
for that pet and the pet list refreshes; that the panel is hidden while Neglect
runs and shown again after; that pets in the Case are listed for these three
actions only; that pets that ran away and pets returned with the Profile's
Return are listed by name and kind and Restore sends the chosen one; and that each of
the three control keys hides or disables its control on its own.

```powershell
node --test tests/petz/browser-cheat-neglect-panel.test.mjs tests/petz/browser-cheat-panel.test.mjs
```

`tests/petz/check_browser_cheat_neglect.py` runs the production page in both
runtimes (its own server, `skipPregame`). It adopts three cats through the
public Adoption Center (Pick A Pet, Adopt Now, naming and pledge), so the third
is out and the first two are in the Case. The first is given back with the
Petz Profile's Return (opened from the third cat's Case icon, Pick A Pet,
Return, both questions Yes): its file is in Returned Petz. The second is
returned with Rehome a Pet: its file is deleted. Escape, No and the close button
on Neglect's confirmation change neither the roster nor the saved files. File >
Local Files' Petz folder deletes the third cat, which is out (its row, Delete,
the question's Delete): it is gone from the scene, the Case's slots, the roster
and the browser's saved files. Pets that left then lists only the
first cat, "(returned)": neither the deleted nor the rehomed cat. Restore
brings it back with neglect 0, all four care times at the current time and no
runaway date; the list is empty again and the cat comes out through the Case's
pet list and stays. Neglect on it then shows the original Runaway Petz dialog
with the panel hidden, and after I understand the roster is empty, the only
saved file is `RunAway Petz\<name>.pet` and the list shows it "(ran away)".
Restore brings it back the same way and it comes out and stays. Set need takes its neglect to one below its
limit and Reset neglect brings it to 0 without a confirmation. At 390×844 the
three buttons and the confirmation's Yes and No are 44 pixels high and inside
the screen. After a page reload the roster and the saved files are that one
cat, with no page error.

```powershell
python -m tests.petz.check_browser_cheat_neglect --runtime both
```

Both runtimes pass. A failure names the runtime it happened on: the check
prints a `{"runtime": ..., "status": "failed"}` line and adds a note that the
traceback prints under the failure's own message ("check_browser_cheat_neglect
failed on the worker runtime"), since the failing assertion's text (a roster, a
file list) does not say which of the two runs it was.
`python -m unittest tests.petz.test_browser_cheat_neglect_runtime` covers this with
the browser run replaced by one that fails, for an assertion, a timeout and an
interrupt on either runtime. Limits: the phone measurement resizes the desktop
context's viewport (no touch input); the cheats on a pet that is already in the
Case, the refusals (a newborn, a mother of one, a pet taken back twice), the
id change on restore, the restore name numbering and leaving out a file whose
pet is in the roster again are covered by reading the code only. No Node test drives these actions in a native world yet; the built-pet
fixture (`tests/petz/native-built-pet-fixture.js`) can make the pets such a test
needs.

## Room weather and lighting

```powershell
python -m tests.petz.check_browser_room_cheats --runtime main|worker --out <new folder>
```

The browser check starts with the Petz 5 room set on both launches. It reads
the native lighting controller, which restored rooms can omit when switching
between day and night artwork. It opens Cheat Options to check that the old selectors
are absent. It then uses Scene > Weather Effects and Scene > Day-Night Effects
in an empty profile. It checks Back Yard rain, snow and Clear against the native
makers and backdrop. Natural Weather restores the scheduler and can leave
existing particles falling. Family Room snow should appear outside the window.

The check revisits both rooms after travel and after reopening the game. Back Yard
should retain night and rain, Family Room should retain day and snow, and the
global lighting setting should stay unchanged. Finally it selects Use Global and
Natural Weather. Run each runtime separately to verify the menu in the browser.

The weather service/controller suite passes fourteen tests covering supported
makers, real start/stop flags, indoor suppression, independent persisted room
policies, failed storage, global Weather Effects gating and unchanged natural
scheduling. The aggregate and lighting tests cover stale room actions, reset
keys and lighting selection without changing the native global mode.

## Host cheats (Call and Send back)

```powershell
python -m tests.petz.check_browser_cheat_hosts --runtime worker|main --out <new folder>
```

Each run starts its own server (skip-pregame, a fresh profile in the Adoption
Center, no pets) and drives **Hosts Options** through the page. The runtime results
below were recorded when Call and Send Back were still in Cheat Options.

- The Adoption Center has no hosts: "No hosts visit this room." stands beside
  Call and Send back, both off, and the drop-down offers nothing.
- Most Hosts At Once and Hosts Visit Even With Many Pets Out share the window with Call and Send Back.
- Arabia (its first-visit help notice is answered): Pharoah (Siamese) is chosen
  and called. At once the line says he is arriving, Call says one host visits at
  a time (Most hosts at once is 1 in Hosts Options) and Send back that he is
  still arriving. In the game he is in Arabia's
  host link (`+c6c`), a scene host (`+3e14`) of the Siamese module hosted by
  Arabia, with the visit flag (`+c84`) set, his entry countdown (`+4928`) at 20
  and his rectangle beyond the left edge. Without Refresh the line follows him
  in to "is here" with him on screen (27 updates after the call in the worker
  run); the game's own arrival banner then reads "It's your new friend
  Pharoah!".
- Send back: the line says he is leaving; in the game `+4b8a` is set and goal 34
  at 99 aims at his utility sprite, which stands past a side edge (x 1220 for
  the 1020-pixel view). He walks off and is removed: the link is empty and the
  visit flag stays set.
- With the scene travel check's hook (`world.acceptNativeHostCharacterRolls`;
  the draws are still made) Arabia's own RunUpdate and MakeHostCharacter bring a
  host again after the called one; it is sent back too, unless it leaves by
  itself first.
- At 390x844 and 844x390 the Host drop-down, Call and Send back are 44 pixels
  high and inside the screen.
- A second server, whose keys come from a `.env` read through
  `server.shared.runtime_config`, hides `host_call` and disables `host_send`. In Hosts Options,
  Call and its drop-down are absent. Send Back is off with "Disabled for this
  game.", and the game refuses both requests ("This cheat is disabled for this
  game."). The same `.env` names the two host settings by their earlier Cheat
  Options keys (`max_hosts` hidden, `hosts_many_pets` disabled): Hosts Options
  leaves Most hosts at once out and shows Hosts visit even with many pets out
  disabled.

Every game is closed with zero owners, and the check fails if a source file
changed while it ran. Both runtimes pass (in both runs the first Send
back of the called host stopped short and a second press sent him off. The
check therefore presses again when the line says the host is here again (at most
three presses in all) and records what the host did after each press.
A later worker run once found the room's own host gone from view by itself
between the line's read and the press (given its leaving steps, then
investigating something with goal 47 wholly past the left edge), and the game
refused Send back ("is still arriving"). The check now records such a refused
press and presses again once the line says the host is here. The panel does not
read the line again at a refusal, and skips a read while it is busy, so on the
main thread the check pressed five times on the same old line within one read
interval and gave up. After a refusal it now waits until the line
has caught up with the game, or the game itself says the host is here. The
line can also say the host is here while the check's own read of the game,
a moment later, has him wholly outside again: his rectangle changes with every
step, and at the left edge its right side was exactly 0 in the failing run and
2 in two passing ones. Line, reasons and game must now agree within ten
seconds. Both runtimes pass with Most hosts at once and with the two host settings moved to Hosts
Options; with a policy server, Hosts Options shows no Most hosts at once and shows Hosts visit even
with many pets out disabled.

**Why a departure can stop short.** A one-off diagnostic (not a tracked check) called hosts through the game's
own API and sent them
back twelve times while recording every host update. Ten departures reached an
edge and were removed 1.5 to 3 seconds after the press. Twice a host walking
right stopped with part of it still on screen (x 896 to 1092): goal 34 ended
(GoalGoToSprite `53e730` finishes when its Plan 34 ends) and the pause goal 68 at
99 (Pet `+2dc`, `551fd0`) took over, leaving `+4b8a` set. The host then stays
until sent again. The same departure is the original's (it is what EmotionFear
and GenerateNewGoal give a leaving host), and the door check's unexplained "goal
34 ended with the host still on screen" looks like the same outcome; why the
walk stops short was not established. In one main-thread run
three presses in a row stopped short: the host stood on the right edge (x 869
to 1021 of the 1020-pixel view), did not move between the presses, and goal 34
gave way to goal 68 and then goal 51 within 18 to 27 updates each time. The check allows three
presses and failed there. Whether a host standing on an edge can be sent back
at all was not tested.

Node tests: `tests/petz/browser-cheat-hosts.test.mjs` (7) covers the reasons and
their order, the room state (the species a Dogz, Catz or Petz game can make,
breeds not installed, arriving by countdown or beyond an edge, here, carried,
leaving by goal 34 toward the utility sprite or goal 42 in its walk-off phase,
marked for deletion, Hosts Options No hosts and Disable all hosts, a running
mini-game, another current Area, the Editor), Call reaching Arabia's real
MakeHostCharacter and CreateHostCharacter (both arrival draws made and accepted,
the called breed's file loaded, the visit flag put back when no host comes, no
automatic frames left, and the unchanged original rejection without the
cheat), Send back's call sequence (`+984`, utility `+38`, GoalManager `+34(-1,
0)`, `+3a0(5, 0x29a)`, `+4b8a`, goal 34 at 99 with the utility, Empty and
`+3e04`), the routing by room and the control keys and arguments.
`tests/petz/browser-cheat-hosts-panel.test.mjs` covers host names, status and reasons,
requests, refusals and hidden or disabled controls. It checks that Hosts Options
follows visitors through `hostStatus` while open and stops polling on close.

The earlier Cheat Options checks passed with the Hosts section in that window
in both runtimes.
`check_browser_cheat_options --part pet` (main and worker),
`check_browser_cheat_neglect --runtime both` and `check_browser_room_cheats`
(main and worker). `check_browser_classic_panels` also passes in both runtimes
since its small-viewport General Options step was brought up to date with the
phone layout (see its description above).

## Room items cheat

```powershell
python tests/petz/check_browser_cheat_room_items.py --runtime worker
python tests/petz/check_browser_cheat_room_items.py --runtime main
```

The check launches its browser headless with `--disable-gpu`. Each run starts
three servers of its own (skip-pregame, a fresh profile in the Adoption Center,
no pets; two of them with the policy key from a `.env` read through
`server.shared.runtime_config`) and drives [Scene > Room Items...](../interface/scene-menu.md#room-items)
through the page:

- The Adoption Center brings no items of its own: the drop-down holds "This
  room brings no items of its own" and is off, Bring is off, and the same
  sentence stands beside it.
- The game's own Go To enters each of the eight rooms that have items (South
  Seas, Wild West, Arabia, Beach, Fantasy Castle, Snow Scene, Circus, Back
  Yard; a first-visit help notice is answered). In each the drop-down holds
  exactly the room's list, in order, and equals what the game side reports.
  The Haunted Mansion is entered last: the game lists nothing, the panel shows
  what it shows in the Adoption Center, and a request for a mansion toy made
  to the game directly is refused.
- Every one of these is chosen and brought: DoubloonA with a host and the
  fifteen entry toys of the South Seas; the six Wild West toys; ScarabA with a
  host and the five entry toys of Arabia; the eight Beach toys; both Fantasy
  Castle toys; the Snow Scene's Carrot; the Striped Circus Ball with a host;
  butterflies in the Back Yard. After each press the panel shows no refusal and the
  line "... is in the room." (or "A host is on the way with ..."), and the
  game holds one new live toy of that toy file and selector that is not marked
  for deletion: hosted by the Area, with a rectangle that has an area four
  updates later, or, for a gift, hosted by the host that has just come into
  the room's host link.
- Bring replaces: per entry step of a room (the themed toys of the South
  Seas, Arabia, the Beach and the Fantasy Castle; the Wild West's four finds;
  the Beach's four shells; the Tumbleweedz and the Carrot, each brought
  twice), the toy that step made before must be gone or marked for deletion
  after the press when it lay in the room just before it. For the themed toys
  and the finds that includes the toy the room itself made on entering. A toy
  of the step that did not lie in the room (a host had taken it) must still
  be there. Each press records how many toys it replaced and how many it left
  with their holder.
- Refusals, each worded beside Bring and in the panel's error line, with no
  toy made: a second Desert Tortoise and a second Hermit Crab while one is
  there (the one just brought, or one the room made by its own draw on that
  visit, which the run records and then does not bring); a second gift in
  Arabia while its host is here; a butterfly once two are in the Back Yard. A
  host that came by itself before the gift was asked for is first
  sent back with Hosts Options > Send Back, and that is recorded too.
- A touch context (Chromium emulation with `is_mobile` and `has_touch`; no
  physical phone) at 390x844 and 844x390, in the Wild West with the touch bar
  showing: the drop-down and Bring are 44 pixels high and lie inside the game
  frame (the stage below the game's menu bar), and a touch on Bring brings the
  chosen toy.
- Disabling `menu.options.cheat_options.room_item` greys out **Room Items...** in
  **Scene**. Hiding it removes the row. The game refuses a direct **Bring**
  request in both cases.

The game of the rooms part is closed with zero owners, and the check fails if a
source file changed while it ran.

Earlier runs in both runtimes used the controls inside Cheat Options. They covered
the refusals, the 44-pixel drop-down and Bring button at both phone sizes and the
empty Haunted Mansion list. Those results predate the Scene dialog and its menu
restrictions. The main run brought 44 toys. The worker run brought
42: there the Wild West and the Beach had made their own Desert Tortoise and
Hermit Crab on entering, so those two were refused rather than brought, and a
Circus host that had come by itself was sent back (one press) before the gift
was asked for. Bring replaced a toy lying in the room 33 times in each run,
with the same counts in both runtimes: 15 in the South Seas (the room's own
themed toy of the visit, then each brought one), 5 in Arabia, 2 in the Fantasy
Castle and 3 of the Beach's themed toys (each including the room's own), 3 Wild
West finds and 3 Beach shells (no find or shell had been made on entering), and
the Tumbleweedz and the Carrot once each on their second Bring. No toy was with
a host when its step was asked again, so "left with its holder" is covered by
the Node test only.

Limits: the refusals for a running mini-game and a changing room, and the
lists of a Catz-only or Dogz-only game, are covered by the Node tests only. A
gift is followed until its host is in the room holding it; the hand-over is
the room's own goal and is not followed here. Nothing here was compared with
the original game.

The Node tests are `tests/petz/browser-cheat-room-items.test.mjs` (each room's list
against the room modules' own tables; the installed toys under the game's own
names; every refusal; the request's routing by room, its arguments and its
control key; Arabia's and the Fantasy Castle's leaving step and then entry
step with their selection hook; the gift draws, through the real
MakeHostCharacter of the Circus and the cut-out one of Arabia and the South
Seas; the Wild West's three branches with their placement draws; Bring
replaces in the Wild West fixture: a find by KillTemp's own found-toy step, a
Tumbleweedz while the Area hosts it, a toy taken out of the room left, the
other branches untouched, the tortoise still one at a time) and
`tests/petz/browser-cheat-room-items-panel.test.mjs` (the drop-down, Bring, the
worded refusals, the rooms without items, the control key).
`tests/petz/native-arabia-host-gift-chance.test.mjs` covers Arabia's gift gates
(see [bug fixes](../world/bugs/original/arabia-host-almost-never-brings-a-gift.md)).

## Most hosts at once

Port addition: two hosts in one room (see
[Scene host characters](../world/hosts.md#scene-host-characters-1) and Hosts Options in
[Menus](../interface/menus.md#native-page-menus-go-to-and-options)).

```
python tests/petz/check_browser_more_hosts.py --runtime worker
python tests/petz/check_browser_more_hosts.py --runtime main
```

Each run starts two servers of its own (skip-pregame, fresh profiles in the
Adoption Center, no pets). It changes the settings and calls hosts through **Hosts Options**.
The recorded runs below predate the move of Call and Send Back into that window.

- On a server configured with Most hosts at once 2 and Hosts visit even with
  many pets out on (`PETZ_MAX_HOSTS=2`, `PETZ_HOSTS_WITH_MANY_PETS=true`), a
  fresh profile starts with both, in Hosts Options and in the game
  (`world.nativeHostLimit`, `world.nativeHostsWithManyPets`). Visiting Host is visible.
  Closing Hosts Options stores no choice
  (`mostAtOnce` and `withManyPets` stay `null` in `petz-port.host-options`).
- A profile holding the choice Cheat Options stored before the settings moved
  (`petz-port.host-visits`, 2 and on) starts with it, in the game and in Hosts
  Options, and Hosts Options keeps it in its own record.
- Defaults: Most hosts at once 1 (of 1 and 2), the many-pets option off, no
  Visiting Host selector. Changing both in
  Hosts Options reaches the game at once; set back to 1 and off in the window
  they store no choice; set to 2 and on, Close keeps them in
  `petz-port.host-options` beside the room choices, and after a reload they are
  as chosen.
- Arabia at 2: Pharoah (Siamese) is called through the panel; Host then offers
  only Jones (Mutt), who is called too. With both here Call says as many hosts as
  Most hosts at once in Hosts Options allows are here, Host says every host of
  the room is here and Visiting host lists both. In the game both are live host characters of
  the pet roster (`66a85c`), each with its kind and breed, in Arabia; Arabia's
  pointer (`+c6c`) holds Jones, the newer, and the room has let Pharoah go from
  it. A sampler where the game runs sees the Banner show both arrival banners
  ("It's your new friend Pharoah!" and "Jones is back from his desert
  adventures!"; each of Arabia's hosts has one banner event).
- At 390x844 and 844x390 (each window opened at the desktop size, then the page
  resized) Visiting host and Hosts Options' Most hosts at once and many-pets
  row are 44 pixels high and inside the screen once scrolled to; the Hosts
  Options window stays within the screen and its body scrolls
  (`phone-hosts-options-*.png`).
- The Case camera opens Petz Photo on one host; Take Other Petz Photo
  photographs the other host and then the first again, Take Both Petz Photo
  stores type 2 and Cancel closes the dialog.
- Travel to the Family Room: both hosts are freed (every read of them fails), no
  pet marked as a host is anywhere, Arabia's pointer is empty, the room no
  longer counts a host it let go and no arrival banner waits.
- Back in Arabia both are called between two updates by the cheat's own Call:
  the first arrival banner goes to the mailbox, the second waits in the queue,
  and the Banner shows both. With Jones chosen in Visiting host, Send back gives
  him `+4b8a` and goal 34 at 99 and leaves Pharoah as he was; Hosts Options' No
  hosts for Arabia then removes both (one leaving, one here): both are freed,
  the line says no host is here and Call names Hosts Options. Original hosts
  only again.
- Most hosts at once 1 (set in Hosts Options): Pharoah is called, Call says one
  host visits at a time (Most hosts at once is 1 in Hosts Options), Visiting
  host is hidden, and with `world.acceptNativeHostCharacterRolls` set
  for 200 updates no second host comes (Arabia's pointer holds him and the room
  has not let a host go).

Every game is closed with zero owners, and the check fails if a source file
changed while it ran. Both runtimes pass with the settings in Hosts Options.
Right after the first Call the check accepts
Pharoah either in Arabia's pointer or already let go from it: at 2 the room's
twentieth-update host test lets the pointer's host go while fewer than two are
here, and one worker run read the state just after that test (update 140). In one earlier
main run Jones left by himself about 35 seconds after arriving, before the
photo (the dialog then offered no other pet); what started his walk out was not
recorded. A host that leaves soon after arriving was captured later with a
one-off probe (each room's host called through
Cheat Options one at a time, 24 arrivals in the six host rooms on the worker
runtime, each watched for 900 updates with its goals, `+4b8a`, biorhythm 7 and
position read at the end of each of its updates): four hosts (Circus cat and
dog, South Seas dog, Wild West dog) were gone 53 to 60 updates after appearing,
each with the room's walk-through goal 42 from its arrival
([quirks](../original-game/quirks.md#some-hosts-only-walk-through)); the other twenty stayed the
900 updates, and no host left by any other path. The check now calls a host that has gone again wherever both are
needed and keeps the departure, with the hosts' goals as they changed (a
sampler where the game runs), in the evidence; no departure happened in the
passing runs. The Case slides for a moment after its size changes, so the
check presses a Case button only once it stands still with no pet over it.

Node tests: `tests/petz/native-room-host-list.test.mjs` (7) holds a table of what
`CreateHostCharacter` drew and made for every species mode and draw sequence,
recorded from the code before Most hosts at once, and requires exactly that at
1 and with no setting at all; above 1 the second host is the other kind (the
draws still made, none for a kind here or missing); the room test (at 1 exactly
"no host in the pointer", above 1 fewer hosts than the most, the pointer letting
its host go); room exit through Arabia's own `KillHostCharacter` removing both
hosts, each with its `0x85d`, and nothing left; Hosts Options' No hosts removing
a host the pointer let go; the arrival banner queue (it waits while the mailbox
holds a banner not yet shown, is handed on when that is taken or after 100
updates, and is never used at 1); and the photo order (every host after the
adopted pets, one host as before). `tests/petz/browser-host-options.test.mjs` (14)
covers the two settings in Hosts Options' store: the deployment defaults until
the player changes them, a change kept beside the room choices (and not a room
change), refused values and defaults, the opening snapshot putting back
exactly what was stored including "not chosen", the choice Cheat Options stored
before (`petz-port.host-visits`) carried over until Hosts Options keeps its own,
and the most at once equal to the game's. `tests/petz/browser-options-panels.test.mjs`
covers their two lines (right below Disable all hosts, each label beside its
control; applied at once, set back to the opening values and not chosen, Escape and
another panel keeping, reopening; hidden and disabled keys).
`tests/petz/browser-cheat-hosts.test.mjs` (7) checks that the cheat reads the two as
the game does and publishes nothing, that `set-host-limit` and
`set-host-many-pets` are no cheat actions any more, and the full reason;
`tests/petz/browser-cheat-hosts-panel.test.mjs` checks Visiting Host at 2, the Host
placeholder when every host is here and the reasons shown beside each action.
`tests/petz/test_runtime_config.py` the two deployment keys (1 or 2, default 1; on
or off, default off) and the two settings' control keys with their earlier
Cheat Options names.
