# Petting and the cursor

[Documentation](../../README.md) | [Pets](README.md)

The original petting system: the contact input boundary, cursor commands and their cleanup, the pulled pointer, petting through the shared world and spraying with the bottles.

## Reconstructing the native petting system

`web/petz/native-petting.js` reconstructs the original contact-ball-to-region
classifier, 40-entry petting-mode history, `GetBadPetReaction`, `AmIPetting`
and `PetRegionSwitch`. It shares the actor's actual state-machine record rather
than keeping a second current-state variable.

The recovered producer selects native states and queued actions:

| Native contact branch | Recovered result |
| --- | --- |
| Ordinary region, shell mode 2 or 3 | Enter state `0x34` |
| Region 3 reaction | Unified action 190: CAT 584 / DOG 99 |
| Region 4 reaction | Unified action 193: CAT 308 / DOG 32 |
| Region 5 reaction | Native percentage predicate selects CAT 108 / DOG 219, or unified action 1: CAT 210 / DOG 305 |

Reaction branches call `ResetStack(1,5)`, push the selected stored action with
arguments `(-1,0)`, then enter state `0x37`. These are recovered action IDs, not
invented animation names. Original mode history, species reads and shared RNG
ordering are preserved; reached missing host operations fail explicitly.

`web/petz/native-petting-states.js` reconstructs four original state executors:

| State | Native handler | Entry |
| --- | --- | --- |
| `0x34` | `StatePetting::Execute` | `0x4d4320` |
| `0x35` | `StateMayEndPetting::Execute` | `0x4d5300` |
| `0x36` | `StateAfterPetting::Execute` | `0x4d5600` |
| `0x37` | `StateUpsetPetting::Execute` | `0x4d5750` |

These preserve entry/exit, mode progression/decay, contact resumption, native cue
selection, sound/gaze decisions and completion transitions. State `0x36` uses
unified action 189, mapped to CAT 211 / DOG 1245. The executors consume the
shared mutable actor and require real consumers for reached sound, gaze,
trait, peer and GoalManager operations. They do not substitute stat increments
or no-op callbacks for those effects.

Composition tests start with actual contact picking and `HandlePetting`, then
connect the native state machine, unified-action mapping,
stored-action loader, mutable command queue and frame dispatch. In particular,
the pet script dispatch uses the recovered skip-boolean/output-mask contract,
not a trace-frame timer. The composed cycle enters `StateMayEndPetting`, decays
its mode and completes the actual queued action, then runs native cleanup,
clears per-ball fuzz, queues the original cursor transition and resumes the
GoalManager's existing plan phase through its registry dispatch boundary.
It does not invent an idle transition there.
These component tests establish the engine control flow. The production
shared-world path from a held mouse button to the persistent effect is
described in [Petting through the shared world](#petting-through-the-shared-world).
Run the focused control-flow and original-binary evidence tests with:

```powershell
node --test tests\native-petting-input.test.mjs tests\native-petting.test.mjs tests\native-petting-states.test.mjs tests\native-petting-cursor.test.mjs tests\native-petting-cleanup.test.mjs
$env:PETZ_GAME_DIR = '<Petz 5 installation>'
python -m unittest tests.petz.test_native_petting tests.petz.test_native_petting_cursor tests.petz.test_native_petting_cleanup
```

This is engine reconstruction, **not a new click-to-animation shortcut**.

### Native contact input boundary

`WhichRegionBeingPet` (`0x4d5b20`) calls pet virtual slot `+0x5c0`, which
resolves to `WhichBallBeingPet` at `0x4d5930` in both pet vtables.
The contact picker checks cursor/shell eligibility and held-object exclusions
before calling the geometry picker at `0x457d00`, with the live resource object
at actor `+0x3080` and current BallState at `+0x31b8`.

The geometry picker traverses native draw order backward, excludes inactive
added balls and omitted balls, and tests strict interior bounds around projected
ball coordinates. Points exactly on any edge are excluded. It is not a generic
nearest-ball or circular-distance test. The pet wrapper then applies native
ball-mapping exclusions and its mapped-ball-0 fallback. A screen-space
pet rectangle, guessed anatomical region, or unconditional no-hit value cannot
stand in for that producer.

[native-petting-contact.js](../../../web/petz/native-petting-contact.js) implements these
entry points, including scene-reference acquisition/release, signed-short frame
prefixes, signed 32-bit coordinate arithmetic and the original species-specific
31-entry universal-ball tables. Universal ball 0 maps to **-1**, not model ball
0. Contact rectangles exclude all four edges; scene eligibility rectangles use
half-open bounds. The mapper treats nonzero species as dog, whereas the region
classifier only recognizes species 0/1 and returns region 6 for other species.

[native-petting.js](../../../web/petz/native-petting.js) implements `HandlePetting`
(`0x51eb60`), including disabled/GoalManager/state gates, pending attachment
handling, contact-history resets, reward/interaction ordering, trait descriptor
lifetime, the shared shifted-RNG branch, alignment, the newborn's call to its
mother (`ILoveYouMom`, below) and region/state dispatch. The cursor fuzz backup copies exactly 144 DWORDs in forward order,
including the original behavior for overlapping buffers. Byte/float backing
stores are rejected rather than silently truncating native words.

The active interaction also has recovered default consumers:

| Method | Original entry | Behavior |
| --- | --- | --- |
| `updatePettingCursor` | `0x4d6100` | Queue/suppression gates, fresh region, alternating feedback flag, region/mode cursor action and two release commands |
| `updatePettingFuzz` | `0x4d6220` | Three contact/strength pairs, mapped-ball exclusions, signed increment/decay and ordered per-ball writes |
| `clearPettingFuzz` | `0x4d6020` / `0x46dfa0` | Clears the base-plus-added ball range, not allocation padding |
| `setPettingFuzz` | `0x46df60` | Writes parameter `field1da70`, excluding colors 19/20 and marked `field3218.field18` balls |
| `getCursorMovement` | `0x4d5cb0` | Original unset-X sentinel and rounded distance from the saved cursor point, including signed integer overflow |
| `hasUserStoppedPetting` | `0x4d5f40` | Expanded half-open pet bounds, four button-history bytes, fresh cursor reads and stationary-brush exception |
| `isPetGettingMoreIntimate` | `0x4d5830` | Trait-sized stable-mode history followed by the species/mode-specific 5%, 15% or 75% predicate |

Fuzz history is not a new petting-mode calculation: unchanged/excluded contacts
still advance strength; strength above 7 drops by 2 rather than clamping, and
duplicate historical balls retain the last write. Cursor feedback likewise
preserves the original every-second-eligible-update behavior rather than
inventing a browser animation timer. Input, continuation and state/queue
composition tests cover these paths; original-PE tests pin complete bodies,
virtual slots, mapping tables, cursor dispatch and parameter storage.

The state executors use these gesture/history methods by default while retaining
actual virtual overrides. Movement shares the existing native rounded-distance
kernel with sprite kinematics: signed squared-distance overflow can produce an
unordered square root whose native result is zero, not an absolute-distance
fallback. Stop detection rereads the cursor after measuring movement and reads
button-history slots only until the first pressed byte. Intimacy preserves older-
then-newer mode comparison order and consumes no random draw after a mismatch.

### Cursor command ownership and cleanup

[native-petting-cursor.js](../../../web/petz/native-petting-cursor.js) implements the shared
cursor manager's transitions, command insertion and native tick consumer. It
uses the original 23 command rows, fixed physical queue, native compaction and
first matching transition search. Actions 10/11/14 consume the shared RNG and
use cursor-owned native sound before queueing; repeated actions are not silently
deduplicated. The same recovered held-object predicate serves both brush
detection and feedback suppression.

The cursor manager is global, not one queue per pet. Queueing does not advance
frames. The recovered shell update schedules `tickPettingCursor` once, before
actor phases. Frame application defaults to the recovered `0x45f310` operation
in [native-cursor-frame.js](../../../web/petz/native-cursor-frame.js). Its browser host applies
decoded original images and hotspots, not generated cursor shapes or animation.

All 98 supplied cursor groups have verified monochrome masks and hotspots.
Resources preload before synchronous native updates. The host preserves class-
cursor-before-containment ordering and the distinct emitted/applied frame fields
(`field11c` / `field120`). It uses the same live shell as scheduling: `flag28`,
`flag29`, `flag2b`, scalar `field2f8`/`field2fc`, and the `field2ac` rectangle.
The browser host puts the cursor (class cursor and `SetCursor` handle alike) on
the main window's client element (Shell `+540`), the CSS equivalent of
`DefWindowProc` showing the class cursor on each `WM_SETCURSOR` over the client
area; the game canvas inherits it, so the hand shows with no button pressed and
the non-client menu bar keeps the arrow. After Close has destroyed the main
window, a cursor change (`~XCursor`'s arrow, `45eaf0`) has no window to change
and is dropped, as a Win32 call on a destroyed window has no effect. Frames -100
(IDC_ARROW) and -99 (IDC_WAIT) use the browser's system cursors.
Destination-inversion masks, system cursor frames -98 through -95, and the
mode-5 pointer refresh (`45f310` puts the pointer back where it is in screen-saver
mode 5) are explicitly unsupported by this browser host; it does not silently
replace them with approximate CSS shapes. The pointer warps of play are served
by pulling the game's view of the pointer
([the pulled pointer](#the-pulled-pointer-setcursorpos-and-clipcursor)).
`tests/petz/check_browser_native_pointer_hand.py` checks the pointer over the game,
while pressing, dragging and carrying a toy, over a Go To popup row and outside
the game, then closes the game, in both runtimes.

[native-petting-cleanup.js](../../../web/petz/native-petting-cleanup.js) implements
`CleanUpAfterPetting` (`0x4d6040`) and the reached GoalManager deletion, copy,
clear, update and plan-phase logic. Cleanup transitions the cursor to state 0,
clears native per-ball fuzz, restores the appropriate eyes/gaze and either
removes the flagged goal or resumes its plan. It does not clear unrelated
ownership flags or force an idle state.

The live manager's `field14` contains ten fixed-identity GoalTokens with embedded
PlanTokens. Native assignment preserves token addresses and reference-link
ownership, including fields intentionally not copied. Plan phase counters,
history writes, slot compaction and resumed execution are covered separately
and through the full contact/state/SCP/cleanup composition. Goal generation
and goal/plan registry dispatch remain real required services, not empty
successful callbacks.

### The pulled pointer: SetCursorPos and ClipCursor

The original moves the Windows pointer through XCursor::SetCursorPosition
(`45f250`) in TuggeeDraw (`57d030`), at the end of each update of a tug-of-war
with the hand ([State 59](pet-states.md#undispatched-states)), in State
62 and the special-breed behaviour (a swat pushes the hand 50 away), and in
CursorSprite's SetDrawRect and SetDrawPoint (`4ba8c0`, `4ba910`), which no
ported path calls. When Shell `+28` is set, `+550` is 0 and `+29` is clear (the
running game has `+28` 1 from the Shell startup `4795c0` and activation, `+550`
0, `+29` 0), it calls ClipCursor(NULL) and then SetCursorPos at the given point
plus Shell `+2bc`/`+2c0` and the main client's screen origin. That NULL is the
executable's only ClipCursor call: Petz 5 frees the pointer there and never
confines it. A page cannot move the real pointer, so the port pulls the game's
view of it (`browser-application-input-platform.js`, both runtimes, whose host
services include `setCursorPos` and `clipCursor`):
- **What the game reads.** GetCursorPos, the point of every posted message
  (MSG.pt) and the client point of button and move messages are the real
  pointer plus a pull, inside a ClipCursor rectangle. SetCursorPos sets the
  pull so that the view is the given point, and the next input step (`402f30`)
  reads it there: Shell `+2f8`/`+2fc` are the point TuggeeDraw gave.
- **The next mouse move.** Windows moves a mouse pointer on from where it was
  put, so a move of the mouse moves the view by as much and the pull stays.
  While a mouse button is held that is all, so a tug-of-war gets the
  original's input exactly.
- **Rejoining the real pointer.** With no mouse button held, each movement of
  the mouse takes half its length off the pull, along the pull. The view then
  moves the way the mouse moves, at between half and one and a half times its
  speed, and is back on the real pointer once the mouse has travelled about
  twice the pull. A still mouse leaves it where the game put it, as Windows
  does after SetCursorPos: a hand the dog pulled stays on the toy, and a
  swatted hand stays swatted, until the player moves. Losing the page's focus
  ends the pull.
- **ClipCursor.** A rectangle confines the view (right and bottom edges
  excluded) until NULL frees it. It confines the view, the real pointer plus
  the pull, not the path of each move. The original only ever passes NULL.
- **What is drawn.** While a mouse's view is off the real pointer, the cursor
  host (`native-cursor-frame.js`, which sets the client's CSS cursor) shows no
  cursor on the main client and the current original cursor image in an
  `img[data-cursor-pull]` in the game's container, its corner given as
  `data-dx`/`data-dy` from the real pointer. On the page, in both runtimes,
  `browser-cursor-pull.js` keeps that image at the real pointer plus that
  offset at every pointer event, before a game worker hears of the event, and
  at every change of the offset. The hand thus moves with the mouse with no
  added latency and jumps onto the toy at each update, as the Windows pointer
  does. When the pull is over the image is hidden and the CSS cursor comes
  back at the same point, so nothing jumps. A system cursor (arrow, wait) is
  not drawn; it stays on the client.
- **Touch and pen.** There is no pointer to draw: the pull moves the game's
  view only. A new contact is absolute (Windows puts the pointer under it) and
  ends the pull. Over the magnified small-screen view nothing is drawn either.

Limits: during a pull the real pointer over a page element outside the main
client (the menu bar, a dialog) shows that element's cursor beside the drawn
hand; a SetCursorPos before the page has seen any pointer answers FALSE and
changes nothing (the original ignores the answer). Evidence is in
[The pulled pointer](../testing/petz-photo.md#the-pulled-pointer).

### Petting through the shared world

Petting is not a command. Each pet update (`RunUpdate`, `4d2d90`) calls
`HandlePetting` (`51eb60`) between user tugging and biorhythms. The only input
is the Shell's mouse state: cursor position `+2f8`/`+2fc`, previous position
`+300`/`+304` and the left-button byte `+2da`. In the production shared world
a held button over a pet runs this chain:

1. **Contact:** `WhichBallBeingPet` (`4d5930`) finds the topmost projected ball
   under the cursor with the Cartesian picker (`457d00`). It returns the
   fallback ball when the button is up or a non-brush sprite is held.
2. **Start:** with no goal of priority 100 or more (GoalManager `+8` query with
   minimum 100), `HandlePetting` resets the three contact slots
   (`+4a4c..+4a60`). It then rewards the pet (`+8a8`), records the user
   interaction (`+7ec`), reads trait descriptor 37 and copies the cursor's
   144-word fuzz block. `PetRegionSwitch` (`4d5da0`) then picks the reaction
   from the contact's region (table `4d5bfc` for cats, `4d5c60` for dogs).
3. **Petting state:** regions 1, 2, 6 and 7 enter `StatePetting` (0x34).
   Each completed cue chooses the next one by region and cursor movement:
   - region 1: UAction 175, or 176 for fast strokes (movement ≥ 10);
   - region 2: UAction 177, or 178 for fast strokes;
   - region 7: its own cue set.
   For a cat these are actions 268/267 and 207/206. While the button is held,
   cats roll 1% per frame to start purring (`+3e9c`, start/stop actions 614/617).
4. **Feedback:** while petting continues, `+5ec` (`4d6100`) queues hand-cursor
   command 10, 11 or 14, with its transition commands, on every second
   eligible update. It also plays cursor sounds 10–17. The observation emitted
   cursor frames 120–123, 240–243 and 260–263.
   `+5f0` (`4d6220`) raises per-ball fur fuzz from the three contact slots.
5. **Another pet:** on the first StatePetting frame, and then on a 1% roll each
   frame, the petted pet finds another suitable pet (`+424`). That pet's own
   `PushEvent` (`+790`) receives Event 0x2b with the Empty singleton
   (`4eace0`, global `66acf8`) and the petted pet (`4d4abf..4d4adc`).
6. **Release:** with no contact, StatePetting cues UAction 1 (cat 210). If the
   user has stopped (`4d5f40`), a 20% roll per completed cue enters
   `StateMayEndPetting` (0x35). From there the petting mode decays until
   `CleanUpAfterPetting` (`4d6040`) runs.
7. **Location reactions:** regions 3, 4 and 5 never enter StatePetting.
   `PetRegionSwitch` records mode 1, resets the stack and pushes a reaction.
   For the cat:
   - region 3: balls 16–23, 34, 35, 63 and 64, low on the sitting cat;
     UAction 190 = cat 584;
   - region 4: balls 0, 1, 41, 42 and 49–54; UAction 193 = cat 308;
   - region 5: balls 43–48, the tail chain. The tail uses
   `GetBadPetReaction`: a 50% roll picks cat action 108, otherwise UAction 1
   (cat 210). Then it enters `StateUpsetPetting` (0x37), whose completed cue
   runs `CleanUpAfterPetting`. Cleanup returns the cursor manager to state 0
   and clears the fuzz.

Goals below priority 100 keep updating during petting (GoalManager `+14`
runs every pet update). A finished goal can therefore give way to a new goal
whose plan changes state and walks the pet away mid-stroke, without
`CleanUpAfterPetting`. While the button stays down, the next update starts
petting again from step 2.

**Persistent effects.** Each start of petting, not each stroke, has three
lasting effects:

- **Reward:** `+8a8` (`57a750`) calls `LearnByReinforcement` (`57b300`), which
  calls `ReinforceAssociation` (`530560`) twice:
  - for the pet's current goal and its targets;
  - for a temporary token whose second target is the cursor (`Sprite_Cursor`,
    `5b64c8`, identifier 100) under the generic category 20000.

  Each call adds a strength derived from attitude row 10 (PetzInfo `+5bb84`)
  to the RelationshipManager at PetzInfo `+5bb7c`, which is saved with the pet.
  In the observation this was +3 per start.
- **Emotion:** it adds Emotion 5 at strength 100.
- **Interaction record:** `+7ec` (`520630`) records the time in PetzInfo
  `+30`/`+44` and an interaction-history row (`0x504c4159`, weight
  `100 − trait 7`). When at least a day has passed since the last interaction,
  it also lowers trait 7.

StatePetting's per-cue `IncrementTraitValue(3, 1)` is Pet `+41c` = `4b8d20`, a
bare `RET 0xC`, so petting changes no trait directly. See
[quirks](../original-game/quirks.md#petting-rewards-whatever-the-pet-was-doing).

**Dogs.** The same chain runs for the built test male dog with no further
production defaults. Strokes push the dog's region cues (UActions 175/176 =
dog 31/36, 177/178 = dog 54) and release plays UAction 1 = dog 305. The dog's
reward rows are the same as the cat's: the cursor (identifier 100, category
20000) and the Empty target (identifier −1) each rose by 6 over two petting
starts in the observation.

**Brushing.** Brushing is petting while the cursor holds a sprite whose
`+18c(2)` type is 6, such as the Family Room's Blue Dog Brush
(`Sprite_Brus_D1`). A press over the brush makes the cursor its holder
(`+3c38`, global `66a088+c`); with the button still held over the pet the same
`HandlePetting` path runs, because both contact picking (`4d5930`) and the
start test accept a held type-6 sprite. Differences from the bare hand:

- **Reward target:** `HandlePetting` passes the held sprite, not the Empty
  sprite, as the reward's first target. Brushing therefore strengthens the
  pet's association with the brush (Blue Dog Brush identifier 10022, category
  20000) and with the cursor, and leaves the Empty row unchanged.
- **Mode:** StatePetting resets the mode to 2 on every completed cue while
  `isUserHoldingBrush` is true, so a brushed pet never becomes more intimate
  (modes 3 to 5) and always gets the ordinary region 1/2 stroke cues.
- **Cursor feedback:** the same held-object predicate suppresses `+5ec`
  (`4d6100`), so no hand-stroke frames are emitted. The cursor keeps its grab
  frames.
- **Stop test:** `hasUserStoppedPetting` (`4d5f40`) does not count a still
  cursor as stopping while a brush is held.
- **Brush feedback:** the brush's own `RunUpdate` (`4952d0`) replays `UsedA`
  and its foley whenever its queue is exhausted and its rectangle overlaps a
  pet. This is independent of the pet's petting state.

Fur fuzz rises from the contact slots as for the hand. No separate grooming,
cleanliness or coat value is written; the only lasting effects are the
reward rows and the interaction record. Releasing the button drops the brush.

**Spraying.** The Water Spray Bottle is a Case default, and the port builds
its bottle and mist classes (see
[Sprite_Spra and Sprite_Mist in the port](../world/toys-in-the-port.md#sprite_spra-and-sprite_mist-in-the-port)). The chain:

1. **Taking the bottle out:** a press on its Case row loads the module through
   the Family Room toy platform and puts the bottle on the cursor. `InitToy`
   runs `InitToyHostStuff` (`4a3a30`): `Host::InitHost(0, false, 0)`, the
   module factory (`+2ec`, selector 1) for the mist, the mist's
   `InitToy(true, null)`, then the links bottle `+3c68` → mist and mist
   `+3c68` → bottle. The mist joins no Host yet.
2. **Releasing it:** `Sprite_Spra::RunClicksDropped` (`4a3a80`) runs
   ToySprite's release, so the bottle drops. With a mist it plays foley 1
   again when the bottle's speed is at least 30, then restarts the mist:
   `MoveAlpoToHere` into the current area, `Reset`, `UsedA`, the `UsedA`
   bounds as its draw rectangle and its draw point at the bottle's point plus
   the mist offsets (−53, −23, written by the mist's module `+2e4`). The mist
   records the bottle's last holder (`+3c48`) at `+3c6c`: the cursor here, or
   a pet when a pet lets go of the bottle (see
   [the quirk](../world/bugs/original/a-pet-that-lets-go-of-a-spray-bottle-sprays-it.md)). A
   release over the open Case stores the bottle instead, like any toy.
3. **The mist update** (`Sprite_Mist` `Host::RunUpdate`, `4a31f0`): only on
   filmstrip frame 2 does it query the area (plain `Match`) and touch the
   candidates its rectangle overlaps, with 30 pixels cut from the right edge.
   Each pet gets `PushEvent(14, bottle, thrower)` when hit and eligible,
   otherwise event 13; a pet behind the Case is eligible while at least 50
   pixels of its width or height are uncovered. Mice and toys are described in
   [the mist base](../world/sprite-bases-grooming-garden-and-creatures.md#traced-engine-base-sprite_mist-update-and-effects).
   An exhausted queue parks the mist in the Crib area.
4. **The pet's reaction:** the event dispatch sees the bottle's adjective 18 =
   100 and calls Pet `+7b4` (`EventDisciplineToy`, `501de0`). For event 14 it
   detaches with `+3a0(0x32, 0x29a)`, calls `+8ac` (bottle, thrower, 0), and,
   unless `+79c` handles the event, adds goal 92 (`sprayed`, `5be90c`) at
   priority 100 with `+28 = 0x1d9` and `+2c = 1`, then copies banner row 15
   (`+21c0`) into `647d28`. Plan 88 then enters State 64.
5. **`+79c` (`HandleOnLedge`, `5009e0`):** returns true within five seconds of
   `+3ecc`, which the pet constructor and each kept ledge event set. Otherwise,
   a pet in state 48 keeps the event in `+3ea4` for StateOnLedge's fall and
   returns true. In both cases no sprayed goal is added.
6. **The punishment, `+8ac` (`HandleDisciplined`, `57aa70`):** this is what
   spraying weakens.
   - `LearnByReinforcement` (`+8b0`) runs negatively for the pet's current
     goal. When that goal targets the bottle and the goal manager displaced
     another goal at most five seconds earlier, the displaced goal (`+24`) is
     punished instead.
   - It runs negatively again for a temporary token (bottle, thrower), which
     weakens both associations under category 20000.
   - The rest runs only when the third argument is 0. With it set, the call
     is skipped 95% of the time and stops after the two reinforcements, but no
     caller sets it: the only three calls through `+8ac` in the EXE
     (`500c74` in `EventAphrodisiac`, `501e2d` in `EventDisciplineToy`,
     `503e58` in `EventWateringCan`) all push 0, and no breed or toy module
     calls it. This gated branch is dead code.
     - VeterinaryHistory records `DISC` with trait 4 and interval 60.
     - Biorhythm 4 drops by 20 and biorhythm 6 by 50.
     - One emotion goes to the emotion manager. A pet that rolls fearful
       (fails `percentChance(MapTraitToRange(1, 70, 10))` and is not never
       afraid, or has trait 13 above 20) gets emotion 6 toward the bottle and
       thrower at 97, or 95–100 on a 75% roll, plus emotion 6 at 99 toward the
       control sprite or the goal's plan target. Otherwise emotion 4 at 100.
       Goal 61, and a 25% roll for a calm pet with adjective 1 = 1, give
       emotion 10 at 100 toward the plan targets instead; with adjective 1 = 0
       that branch returns before the steps below. Adjective 1 is the
       species (0 cat, 1 dog), so a cat punished in goal 61 gets no emotion.
     - The emotion manager later runs the emotion's body every 20 updates.
       Emotion 6 is `EmotionFear` (Pet `+780`, `535900`): once, above 75, both
       targets lose their goals. Above 75, a pet outside the Nursery whose
       biorhythm 7 reached PetzInfo `+1c`, a day after PetzInfo `+44`, leaves
       (a host pet through the utility sprite with goal 34, any other with
       goal 25). Otherwise a `MapTraitToRange(13, 0, 100)` roll adds goal 46 at
       99, and failing it a pet near the first target (within
       `MapTraitToRange(3, 5, 1)` widths, or with more than 85 left) gets goal
       81 toward it, at 99 on the fresh emotion and 98 after. Emotion 10 is
       `EmotionShame` (Pet `+78c`, `536170`): on the fresh emotion a dog with
       no goal 24 toward the first target gets goal 24 at 98 with the
       emotion's targets and `+28` = `0x1f4`.
     - `PushEventToAllPetz(0x2c, Empty, pet, pet)`.
     - A ten-entry punishment log at `+3e4c` takes Shell `+368` each time.
       Six punishments within 600 of those units set `+4914`. Ten within 3600
       clear the log and count `+3e74`; the third such count stores the time
       in PetzInfo `+40`.
     - When the thrower is the cursor, the pet is not dependent, `+4900` is
       −1 and a day has passed since PetzInfo `+40`, biorhythm 7 rises by
       PetzInfo `+14`; if it then reaches PetzInfo `+1c`, PetzInfo `+44` is
       cleared.

**Spray evidence:** in the recorded run of the observation below, the cat was
running goal 36 when the mist hit, three updates after the release. Goal 92,
Plan 88 and State 64 followed in the same update. The saved relationship table
changed by:

| Row | Before | After |
| --- | ---: | ---: |
| goal 36's category (20038), Empty or self target (−1) | none | −6 |
| cursor (identifier 100, category 20000) | 0 | −3 |
| Water Spray Bottle (identifier 10063, category 20000) | none | −3 |

The goal row fell by 6 because both of its targets resolve to −1. Native save,
framing and a fresh reload keep the change.

**Decay after release.** With the cursor left over the pet and the button up,
`hasUserStoppedPetting` is true. Each completed StatePetting cue then has a
20% chance to enter `StateMayEndPetting` (0x35). In that state each completed
cue lowers mode 2 by one with probability `trunc(threshold / 2)`%, where
threshold is trait 2 mapped to 20..50 (`4d5491..4d54d7`); modes above 2 get a
full-threshold roll first. The state repeats UAction 1 (cat 210) meanwhile.
At mode 1 or below it runs `CleanUpAfterPetting`.

**Production defaults connected for this path:**

- StatePetting's peer notification uses the Empty singleton accessor and the
  peer's Pet `+790` event insertion.
- `CleanUpAfterPetting` reaches the pet's own `+47c` IsNewborn and its
  `+3bc`/`+3b4`/`+3ac` eye and gaze virtuals.
- Petting's percent rolls accept the breed module's `+2b8` (`420b90`), which
  returns its `SETL AL` result as a boolean. Ordinary production bindings
  return booleans, not integers, and the RNG draw is unchanged.

**Evidence:**

- `tests/petz/native-pet-petting-original.test.mjs` drives the built test male cat
  and the built test male dog with real held-button strokes, the cat with
  location touches, the Family Room brush, a release decay and the Water Spray
  Bottle taken from the Case, all through production world updates.
- `tests/petz/test_native_petting.py` pins `4d4abf..4d4ae2`, `4eace0`, `420b90` and
  the `+2b8` slots.
- `tests/petz/test_native_sprite_spray.py` pins the bottle and mist tables, the
  bodies of `4a3a30`, `4a3a80`, `4a31f0`, `501de0`, `57aa70` and `5009e0`, and
  the Water Spray Bottle module's bodies and layout.
- `tests/petz/native-pet-interaction-branches-original.test.mjs` observes the
  sprayed reaction's other branches (see
  [Player interaction branches](../testing/pet-interaction.md#player-interaction-branches)). The built test male
  dog (trait 1 = 100: a 10% calm chance) rolled fearful on his first spray:
  emotion 6 at 97 and 6 at 99, then again 6 at 95 and 6 at 99, and
  `EmotionFear` then gave him goal 81 at 98. For goal 61 the Family Room's
  young cat was first put out through the Door. Between the sprays of the test's
  rounds the dog took goal 61 (Plan 57) on his own, 213 updates into the fourth
  wait with an empty hand. When the player brought the bottle he turned to it
  (goal 69, then goal 15 to chew it once it was let go), and the mist hit him in
  the third update after the release. His current goal, 15, targeted the bottle
  and had begun less than five seconds earlier, so `HandleDisciplined` punished
  the goal it had displaced, goal 61 (see
  [the bottle can punish the goal before last](../original-game/quirks.md#the-bottle-can-punish-the-goal-before-last)):
  emotion 10 at 100 only, the punishment log took the time, and `EmotionShame`
  gave goal 24 at 98. A cat sprayed on a ledge in State 48 got no sprayed goal
  (see `+79c` above): State 48 answered the kept event in the same update and
  the cat leapt up, landed back on the ledge and later came down to the floor.
- `tests/petz/test_native_pet_interaction_branches.py` pins `EmotionFear`,
  `EmotionShame`, their Pet `+780`/`+78c` slots and the three `+8ac` call
  sites with their false third argument.

**Verification limits:**

- The observation uses the port; the running original was not compared frame
  by frame.
- Body-part names for the cat's regions come from ball positions in the
  observed pose, not from an original label table.
- What the other pet does with Event 0x2b was not followed.
- The fearful and goal-61 branches were observed on the built test male dog.
  A cat punished in goal 61 (no emotion) and a calm dog's 25%
  emotion-10 roll were not observed. `EmotionFear`'s leaving branch and goal
  46 were not reached. The punishment log thresholds (`+4914`, `+3e74`) are
  ported from the code but were not asserted. The gated `+8ac` branch is dead
  code.
- By the saved channel order, biorhythms 4, 6 and 7 are catnip effect,
  breeding drive and neglect; the meanings of emotions 4, 6 and 10, goals 46
  and 81, trait 13 and PetzInfo `+40`, `+44` were not established.

**Hosts and the browser page.** Before starting, `HandlePetting` casts the
pet's Host (`+3b64`) with `dynamic_cast<AlpoSprite*>` (`51ed79`) and defers to
an attached sprite only when that cast succeeds (`+8`, `+240`). A room's Area
has no `AlpoSprite` base, so the cast is null for pets standing in it.

HandlePetting (`51ed60..51edbb`) casts the pet's Host `+3b64` to
AlpoSprite (`__RTDynamicCast`); the cast uses the world's `castNativeHost`.
`+8` is `GetIsAlpo` (`4cfdb0`), which is true in every class. `+240` is
`IsBasketLike`: Sprite_Bask (`4cfdb0`) is true for the Wicker Basket and Nest
Bed; Sprite_Pres (`4a0be0`) is true for an open Surprise lying in an Area; every
other class (`4b2670`) is false. A stroke on a cat lying in a Wicker Basket
therefore resets its stack (`+84(0, 5)`), sets `+4a7c` and returns. The basket
state (40) answers it, and StatePetting is not entered. A pet on a ledge keeps
the Area as its Host, and a carried pet never reaches the cast. Evidence:
`tests/petz/test_native_petting.py` (`test_attachment_cast_and_attachment_class_bodies`),
`tests/petz/native-petting-input.test.mjs`,
`tests/petz/native-pet-interaction-branches-original.test.mjs` and
`tests/petz/check_browser_reported_pet_case_crashes.py`.

`ILoveYouMom` (`native-pet-i-love-you-mom.js`) finds the mother: the pet in the
registry `66a85c`/`66a860` whose WORD `+3694` equals the newborn's `+4902`.
It then makes four calls on the mother:

1. GoalManager `+34(-1, 0)`.
2. `+3a0(-1, 666)`, which drops anything she holds.
3. The goal from a jump table (`581ddc`/`581dc8`). Goals 0xa, 0x19, 0x1c and
   0x44 have their own cases, which HandlePetting never reaches (the port fails
   explicitly there). Every other goal, 0x22 included, builds GoalToken
   `51a460(goal, 99, Empty, newborn, -1, -1, -1)` and adds it with GoalManager
   `+10`.
4. `+6c0` LookAtSprite1 (`4f4a30`, `+dc(1, newborn, 0, 2500, 0)`).

Petting a newborn therefore sends its mother towards it (goal 34,
goToSprite, at 99) and turns her gaze to it. If no registry pet matches, the
original reads `[0+3d50]` and faults; the port returns instead so an edited
newborn-aged pet without a mother in the room can be petted
([original bug](bugs/original/petting-a-newborn-without-a-mother-crashes.md)).

Evidence:

- `tests/petz/test_native_pet_i_love_you_mom.py`: byte pins and breed import census.
- `tests/petz/native-newborn-petting-original.test.mjs`: the built test cats'
  generated litter, delivered in the original Nursery. Stroking a newborn
  kitten over all four region classes enters StatePetting, and the mother
  gets goal 34 at 99 toward (Empty, newborn).
- `tests/petz/native-pet-i-love-you-mom.test.mjs`: the missing-mother guard and
  motherless newborn petting entry.
- `tests/petz/check_browser_native_newborn_petting.py`: the production page in
  both runtimes. A litter from the Cheat Options panel is delivered in the
  Nursery, and a newborn kitten and a newborn puppy are each stroked over
  every region class (see [testing](../testing/pet-interaction.md#newborn-petting)).

### Spraying with the other bottles

The Flea Spray, Perfume Spray and Love Potion bottles spray through the same
release and mist update as the Water Spray Bottle (see
[Sprite_Spra and Sprite_Mist in the port](../world/toys-in-the-port.md#sprite_spra-and-sprite_mist-in-the-port)); each hit pushes
event 14 (bottle, thrower). The pet's event dispatch then picks the reaction
from the bottle's adjectives (`5002bc`, `5002d7`): 16 = 100 calls Pet `+7c4`,
and an adjective 17 other than 0 or −1 calls Pet `+7a0`. Neither bottle has
adjective 18 = 100, so neither punishes. Biorhythm numbers follow the saved
channel order in [save-formats.md](../formats/save-formats.md): 3 sickness, 5 fleas,
6 breeding drive.

**Flea Spray, Pet `+7c4` (`502430..5026d0`).** Event 14 only. With the
bottle's adjective 7 = 26 (the Flea Spray Bottle):

1. VeterinaryHistory records `MFLE` with the current fleas value (interval 60).
2. Fleas are set to 0 (`+730(5, 0)`).
3. Sickness rises by 20 (XBrain `+14`).
4. When sickness is then above 80, goal 92 (`sprayed`) is added at priority
   100 with `+28 = 0x1d9`, `+2c = 1`, as the Water Spray Bottle does, but
   without the `+79c` test, the punishment or the banner.
5. The pet pauses (`+3a0(−1, 666)`) and goal 24 (Emotional) is added at
   priority 99 with both targets Empty and `+28 = 0x198`.

With adjective 7 = 25 the body instead records `MSCK` with sickness and clears
sickness; no spray bottle sets that value.

**Perfume Spray and Love Potion, Pet `+7a0` (`500a50..500e8a`).** The bottle's
adjective 17 (50 for the perfume, 65–99 for the potion) is read first.

- Event 14 on a mature pet (`+48c`) whose `+4900` is −1:
  - A positive value raises breeding drive to at least that value (`+730`
    with the larger of the two), then pauses with `+3a0(50, 666)`. Unless
    `+79c` handles the event, it resets the stack (`+84(2, 5)`) and adds goal
    24 at 99 with `+28 = 0x199`.
  - A value below −1 clears breeding drive, punishes through `+8ac` like the
    Water Spray Bottle and, unless `+79c` handles the event, pauses and adds
    goal 92 at 100. No bottle uses such a value.
- Event 14 on any other pet: pause (`+3a0(−1, 666)`) and, unless `+79c`
  handles the event, goal 24 at 99 with `+28 = 0x198`.
- Event 17 on a mature pet raises breeding drive by 20, to at most 50, and
  calls `+820(1)`. For event 17 the dispatch passes 50 instead of a nonzero
  adjective 17 when the sprite's `+268` is true
  ([event 17 from scenery](cursor-goals.md#event-17-from-scenery-and-props)).

**The Love Potion's romance step** (module `10001631..100017f6`, in its own mist
update). After pushing event 14 on a hit pet:

1. Pet `+420` (`4b8d30`) lists the other pets. Its byte result is the loop
   count, and that result is 1 when any pet is listed, so only the first
   listed pet is visited.
2. A 40% roll on the mist (`+2b8`, `420b90`).
3. The sprayed pet learns that pet (`+764`, `575400`) when its Personality
   does not know it (`5300d0`), and again when it has no pair row for it
   (`533170`, `530870`).
4. A 35% roll runs Pet `+59c(peer, 1)` (`52a630`), the mating branch of the
   [periodic peer relationship update](peers.md#periodic-peer-relationships). When
   its gates pass (same species, opposite sex, both mature and fertile, not
   recently mated, not related, attraction, and the minutes since PetzInfo
   `+5bbd0`), it writes the pair's temporary relationship and sets energy and
   fullness (biorhythms 0 and 1) of both pets to 80.

**Evidence:** `tests/petz/native-pet-spraying-original.test.mjs` takes each bottle
out of the Case with real input and sprays the built test male cat (see
[Testing and fidelity validation](../../testing/README.md)). In the recorded runs:

- Flea Spray: the cat's fleas, set to 60 before the spray, went to 0 and
  sickness from 0 to 20; `MFLE` recorded 60; goal 24 was added at 99. The
  Family Room's young female Alley Cat was also covered: she had no fleas, and
  her sickness rose from 0 to 20 too. Her Messiness sets her fleas and
  sickness to 100 about every 200 updates
  ([a messy pet gets its fleas back](../original-game/quirks.md#a-messy-pet-gets-its-fleas-back));
  in this run that did not fall in the update of the spray.
- Perfume Spray: the cat, matured by launch-day aging, went from breeding
  drive 1 to 50, with goal 24 at 99. The young Alley Cat it also covered kept
  breeding drive 1 and took the goal-24 branch for other pets.
- Love Potion, beside the built test female cat: the bottle's adjective 17
  was 78, and both cats' breeding drive went from 1 to 78. Of the romance
  rolls drawn in the recorded run (52, 91, 4, 98, 77, 92, 64, 26, 95 and 98),
  two passed the 40% chance, the first letting a sprayed cat learn the first
  listed pet (`+764`); no 35% roll passed, so `+59c` was not reached.
- Love Potion, kept spraying (`tests/petz/native-pet-interaction-branches-original.test.mjs`):
  the recorded run took nine hits. In an early mist update the test male cat's
  40% roll passed (4) and he learned the first listed pet (`+764`, seen as its
  social-pair frame); the 35% roll that followed missed (98). In a later mist
  update the rolls 30 and 30 passed the 40% and the 35% chance, so Pet
  `+59c(peer, 1)` ran for the test male cat, and the companion learned the
  first listed pet in the same update. `+59c` stopped at one of its gates: no
  cat's energy or fullness changed.
- Love Potion, the pair alone: Pet `+420` lists the Family Room's young female
  Alley Cat first. The test male cat knows her but she does not know him, so
  `+59c` (`ModifyCourtshipStage`, `52a630`) returns at its second `+760` test
  (she is also below breedable age 30). With her put out through the Door
  first, the test male cat's `+59c(female cat, 1)` passed every gate in the
  third romance:
  - both know each other (`+760`, Personality `DoIKnowOfSprite`);
  - same species and opposite sex;
  - both at breedable age (`+48c`);
  - neither loyal to another mate (`+574`);
  - both fertile (`+578`);
  - neither a parent (`+594`);
  - mutual horniness (`+58c`, breeding drives 87 and 87);
  - `GetCourtshipRate` (`+598`): 1 minute, and 117 seconds had passed since
    `+5bbd0`.

  Energy and fullness of both cats became 80. Saved relationships gained a
  zero row toward the other cat's breed class (1004 for the male, 1000 for
  the female).

Native save, framing and a fresh reload keep the cleared fleas, the raised
sickness and the raised breeding drive.

`tests/petz/test_native_sprite_spray.py` pins the three modules' tables, names,
paths and local bodies (including the Love Potion's mist update), the
`+2b8` slot of every mist, the dispatch calls, both reaction bodies and their
constants, and the `+7a0`/`+7c4` slots of the Pet, Cat and Dog tables.

**Verification limits:**

- The observations use the port; the running original was not compared.
- The temporary affinity `+59c` writes is not saved in the relationship
  block; what follows (courtship, mating) was not followed.
- Goal 92 from the Flea Spray (sickness above 80), the event-17 branch and the
  below −1 branch of `+7a0` are ported but not observed.
- The meanings of actions `0x198`/`0x199` and of the `MFLE`/`MSCK` tags
  beyond their letters were not established. `+4900` is `GetDependentID`
  (see [Carrying](carrying-calling-feeding.md#carrying-calling-and-hand-feeding-1)).
- The Pig breed module replaces Pet `+7b4` (Water Spray Bottle) with its own
  body (`10002a30..10002bd9`), now ported: other events go to the imported
  `501de0` (`EventDisciplineToy`, ordinal 3555); event 14 pauses
  (`+3a0(0x32, 0x29a)`) and adds goal 92 at priority 100 (`+28 = 0x1d9`,
  `+2c = 1`) like `501de0` but without `+8ac` (`HandleDisciplined`) or the
  `+79c` ledge check, then shows banner row 14 (`+1f80` of
  `Get_g_BannerSprite` `4b3c80`'s `+3650`) instead of row 15. All 32 breeds
  import the shared `+7a0` and `+7c4`.

## Bugs

- [A pet that lets go of a spray bottle sprays it](../world/bugs/original/a-pet-that-lets-go-of-a-spray-bottle-sprays-it.md) (original game): A bottle that a pet lets go of sprays, and the covered pets are punished.
- [Petting a pet in the Adoption Center stopped the game](bugs/port/petting-in-the-adoption-center-stopped-the-game.md) (port): The petting cast had no answer for the Adoption Center's Area.
- [Petting a pet in a basket stopped the game](bugs/port/petting-a-pet-in-a-basket-stopped-the-game.md) (port): The petting cast had no route for a pet whose Host is a toy's.
- [The first fearful spray stopped the game](bugs/port/first-fearful-spray-stopped-the-game.md) (port): The fear and shame emotions and Pet +370 had no port.
- [Petting a newborn without its mother in the room crashes the game](bugs/original/petting-a-newborn-without-a-mother-crashes.md) (original game): ILoveYouMom dereferences a null mother pointer when no room pet matches +4902.
- [Petting a newborn stopped the game](bugs/port/petting-a-newborn-stopped-the-game.md) (port): Pet +988 was taken for a sound; it is ILoveYouMom.
