# Pets and toys

[Documentation](../../README.md) | [World](README.md)

What happens between a pet and a toy outside the toy's own class: holes, scratching posts, chew toys, carrying, nosing a toy away, swatting, the sled and toy modules that register behaviours.

## Sprite_Hole and MakeHoleHere

Plan 21 `dig` without a buried target asks the area for a hole through Area
`+100`. On DownloadArea-derived areas (DownloadArea, Family Room, Adoption and
Nursery, the same set that already routes the area `+b4` surface query) this is
`DownloadArea::MakeHoleHere` (`4b0740`, `native-sprite-hole.js`). The base
Area and Crib tables keep `4a5b50`, which returns null.
- **Surface name (`+128`, `4b06d0`):** surface 1, 2 and 11 name `D1`, `G1` and `S1`.
  Any other surface leaves the name buffer untouched, and `MakeHoleHere`
  returns null without allocating.
- **Construction (`49b8d0`):** a `0x3c8c`-byte ToySprite (`4eb7d0`) with tables
  `5b0040`/`5b000c`/`5afffc`/`5affec`, virtual bases `5b0334`/`5b032c` and its
  own reference head at `+3c80`. It clears `+3667`/`+3669` and the rectangle
  `+3c68..+3c74`. The hole registers as an EXE Family Room toy kind `hole`, so
  inherited ToySprite slots use the existing Family Room toy dispatch.
  This includes `SetUsed +274` (`4a88f0`), reached by a carpet's overlap pass
  (`4987f0`). The canonical Hole answers true at `+20` (`4cfdb0`), exposes its
  rectangle at `+28` (`420c10`), and receives the inherited use behavior only
  when overlapping. The port's missing `+274` dispatch is covered by real-heap
  Carpet/Hole tests; see [Carpet acceptance](../testing/earlier-game-toys.md#blue-and-green-carpet-acceptance).
- **Initialization (`49ba90`):**
  - Takes LoadInfo `Hole`, an ID in the 2000 range (`4ac930`), and Filmstrip
    `\Art\Sprites\Hole\Hole_<name>.spr`.
  - Sets `+3c78` to the `HoleA` frame count minus 6. The depth frame is
    `trunc(adjective 8 × +3c78 / 100)`.
  - Sets the drawing rectangle and point, then adjectives `2=16`, `6=1`, `7=-1`,
    `9=0` and `25=60`.
  - Calls `+1cc`, registers the hole (`4cdca0`) and initializes its Host with
    `(1, 0, 0)`.
  - `MakeHoleHere` then moves the hole into the area (`4cdf00`).
- **Overrides:**
  - `+188` returns type `0xcf`.
  - `+1a8` ("full") is adjective 8 ≥ 80.
  - `+74` draws only from depth 3.
  - `+1a4` accepts a drop when the target's centre, or else the cursor at Shell
    `+2f8`, lies inside the hole rectangle. It answers 2 for a droppable (`+14c`)
    sprite in a full hole, 1 when the hole's parent is an Area, and 0 otherwise.
  - `+1ac` captures the live rectangle and enumerates the Host's children with
    the accept-all predicate `5a79b8`. When the hole has moved or is forced, it
    recentres them. It then dirties each child's rectangle (`+48`) and region
    (`+44`).
  - `+1cc` hands a populated hole's movable children (`+144`) to the Case Host's
    `+14`, and places the rest back into the current area (`4cdec0`).
- **Host overrides:**
  - Host `+4` runs the inherited history phase, then posts `0x85d` to the
    application window whenever fullness changes (Host `+10c` holds the last
    value).
  - Host `+14` centres a child and copies the hole rectangle into its `+3bb0`
    clip before the base add.
- **Digging (`49c130`):** each step deepens the hole by 3 up to 100, or fills
  it by 6 down to 0, and pushes the matching frame.
- **Destruction:** publishes the ToySprite tables, runs the base Toy/Alpo
  teardown, then retires the `+3c80` head.
- **Routing:** the shared world routing answers the hole's Host init RTTI cast
  (`49ba90` → `4c1150`, Host → AlpoSprite) with its own EXE Host table
  `5b000c`. Before this, it looked the hole up as a module toy and stopped
  ("Native Family Room toy requires verified original module"). Its `+200` is
  the inherited ToySprite `4ebe10`, which the move into the Area runs (`4cdf00`).
  The South Seas treasure hole and saved holes use the same constructor and
  initialization.
- **Where dogs dig:** Plan 21 picks its point inside Area permission 0, and only
  the Back Yard (the garden plot, `0,0x118..0x15e,0x1a9`) and the Beach (the
  sand, `100,450..900,650`) add permission 0 rectangles. `MakeHoleHere` also
  needs surface 1, 2 or 11 at that point.
- **The open Case:** on the Beach the open Case covers part of the sand. A hole
  dug under it is on the shelf for Pet `+354` (`4b59e0`), while the dog is not,
  so BounceDock (`4fbb20`) picks action 1 and only stands there. This follows
  the original code.
- **Digging a buried toy back up:** a toy dropped into a full hole becomes a
  child of the hole's Host (`+3430`); nothing else records it. GoalDigUpSprite's
  filter (`53bad0`) finds such a hole through GetHoleToDigUp (Pet `+3f4`,
  `4b8110`): the first scene sprite with adjective 2 = 16 whose Host has a
  child. Its execute (`53bfb0`) runs Plan 21 with `+68 = 0`. Without a second
  target, Plan 21 takes GetHoleToBuryInto (Pet `+3f0`, `4b7f00`): the first
  hole deeper than 0. The dog walks to the hole, digs (action 274) while the
  depth is below 100, takes a random child of the hole through
  MyGet1AlpoByAdj (`+380`, `4b61e0`, called with `(0, hole, -1)`), and picks it
  up with PickUpSprite4 (`+6d0`, `4f4c10`, action 277). It then refills the
  hole (action 275) to depth 0, and the goal ends. With no child, phase 16
  skips straight to refilling, so a dog that digs a hole with nothing to bury
  fills it in again; the hole is full (`+1a8`) only from depth 80 until the
  refill has taken it below 80. A toy dropped into it in that time stays in
  the refilled hole. Such a hole, at depth 0, is not one GetHoleToBuryInto
  picks by depth; the dig-up goal reaches it through its second target, which
  its filter (`53bad0`) takes from GetHoleToDigUp. A toy whose adjective 8 is
  100 (the Beach Ball) is taken out of the hole but not into the mouth
  (`+38c`, `4b6b10`, refuses it), and the goal then ends without a refill.
- **A dog burying its own toy:** GoalBurySprite (`538440`) with the toy in the
  dog's mouth runs Plan 21 in role 1 (`+68 = 1`). At phase 16 the plan calls
  DropSprite2 (Pet `+678`, `4f4120`) with action 276 and the hole as the drop
  target (`+4b2c`). When StateDropSprite (`4fcfa0`) sees drop cue 3 it hands
  the held toy to the target's Host `+14`. For a hole that is
  `Sprite_Hole::MoveAlpoInside` (`49bdd0`, the EXE Host table `5b000c`
  entry): it centres the toy on the hole and copies the hole rectangle into the
  toy's `+3bb0` clip, then `Host::MoveAlpoInside` (`4c1c60`) moves the toy into
  the hole's Host through `Oberon::MoveAlpoToHost` (`4cdf00`) and answers true.
  The port routes it in `native-pet-basket-helpers.js` the same way as a
  player's drop on the hole: a scene-membership move, whose add does the
  centring and clipping, answering 1. Among the port's DropSprite2 callers only
  this bury drop passes a target; the others pass none, so StateDropSprite
  calls no Host for them.
  Host `+14` of any other unrecovered table still stops at that boundary.
- **Holes below the view:** the Beach sand reaches y = 650, below a 640×480
  view. When the target's rectangle lies outside Shell `+2ac..+2b8`,
  StatePerformLocomote (`525193..525289`) moves its walk target to the view's
  edge (the `+4adc` utility sprite). IsLocomotionTargetReached (`5285b0`)
  measures distance to that edge point, but it still needs the dog to face the
  hole (`+3dd4`) within `+3d68` = 32. Plan 21 walks in mode 4 (`+3d84`), which
  sets aim rate 100 (`526010`). A dog that starts beside the edge point can
  therefore circle it and never pass the check. In one Node run with a 640×480
  view, the male test dog circled for 900 updates. The same run with a
  1024×768 view dug the toy up in about 230 updates. Each step follows the
  original bytes. This has not been observed in the original game.
  In the original, Oberon::HandleWindozMessage (`4ce4b0`) answers
  WM_GETMINMAXINFO from the current Area. GetMinWindowSize (`4ae660`) uses
  `4ad490`, which gives 560×440 (capped by the work area). GetMaxWindowSize
  (`4ae6e0`) allows 1024 + 2 borders by 768 + borders, menu and caption,
  capped by the work area. SetShlRect (`479140`) copies the client size
  unclamped. With no saved "DownloadArea's AreaRect", the window starts at the
  maximum size. The main window has WS_OVERLAPPEDWINDOW (`0x02cf0000`), so a
  player can shrink it to 560×440. A small window or a small screen (for
  example 800×600) leaves the Beach sand partly or wholly below the view.
  In the port, the logical desktop is fixed at 1024×768 whatever the browser
  size, and the main window has no resize border. In both runtimes, at browser
  viewports of 1366×657 and 800×500, the window is 1024×768 and Shell
  `+2ac..+2b8` is 0,0,1020,718. The Beach sand (y ≤ 650) is in view, so a
  player of the port does not meet the clamped walk target.

The hole art (`HOLE_D1`, `HOLE_G1` and `HOLE_S1` SPR resources from
`Petz 5 Rez.dll`) is transported with the footprint sprites in the Adoption
resource packet.

**Case Host `+14`** (`4e2560`, `native-case-host-add.js`) admits a child into
the suitcase. A populated hole calls it for each movable child, and the basket
helper's Case admission continues into it.
- **Gate:** the child must have `+39a8` bit 1 and a true `+20`; otherwise the
  result is 0 and nothing changes.
- **ID list:** the child's `+3694` WORD ID is added once to the Case ID list at
  `+439c`. That list grows through `4e5300`, whose capacity is
  max(needed, max(2 × capacity, 1)) and which zeroes only the old count.
- **Remembered list:** when no `+3dc8` LoadInfo row has the same path
  (exact byte compare against `+202`) and the ID is below 15000 (`4c9130`),
  `4e2250` remembers the toy. It rereads "Case ListSize" and "Case NameInfo",
  appends the child's 0x430-byte LoadInfo, its 260-byte name row and its
  downloaded Petz 5Filmstrip, and writes both options back. Name lists above
  2048 bytes take the large-option file path. It then recomputes the scrollbar
  as Case `4e49f0` does and sets Shell `+2c4`. Bytes after the copied name come
  from the automatic frame, which is zero in the port.
- **Hand-off:** the child then runs `+6c(1)`, and `+2a8(1, -1)` when a second
  argument is passed. The result is 1.

**Digging in the Action state.** Events 10 and 11 of State 1 (`504698..5048b4`)
apply only when the target's adjective 2 is 16 (a hole).
- **Dirt sprite:** without a dirt sprite at `+4acc`, the pet asks the area's `+104`
  for one at its `+34` centre. When the pet is on the shelf, that sprite is
  attached to the Case through its `+3b7c` reference (`+3b8c` 0, or −1 without
  a Case).
- **Event 10:** digs deeper through `49c130` and throws dirt from ball 0x14 at
  heading + `rand2(-15, 15)` (`49a0c0`).
- **Event 11:** fills through `49c130` and throws from ball 0x1b at heading +
  `rand2(-5, 5)` (`49a110`).
- Both throws are recovered: a `+98` busy check (event 10) or `+84(2, 5)`
  (event 11), then `+38` at the ball point, the `+1e0` angle, and `+ac(0 or 1,
  -1, 0)`.
- A non-hole target no longer reaches an explicit failure.
- State 12 (`527cd0`) runs the same dig block (`52809e`/`52810a`); see State 12
  below.
- **Point shape:** Pet `+34` returns the centre as `{x, y}`. The area's `+104`
  (`4b0810`) and `+b4` read a POINT at `+0`/`+4`, so the Action state passes
  `{field0: x, field4: y}`. Before this, the dirt sprite's `+38` received
  undefined coordinates and stopped ("Native Alpo draw point requires signed
  DWORD").
- **Dirt reference:** Pet `+4ac0` (table `5b9c78`) has the same bodies as
  `5b5fec` (`406470`, `403300`, `4929b0`, `4098f0`), so the reference link
  treats it as a releasing SmartPtr. Before this, the dirt sprite's assignment
  stopped ("Native reference link requires linkBallStateResource").
- **Dirt script:** Sprite_Dirt's `+118` is AlpoSprite `4a5b50` (`xor eax,eax;
  ret 4`). The stack playback's "other pet" query (`47c9e0`) on a thrown dirt
  sprite therefore returns null.

**Sprite_Dirt** (`native-sprite-dirt.js`) is the sprite that pets throw while
digging.
- **Class:** an EdibleSprite (`4ebf50`) with its own tables (`5aeec0`, `5aee8c`,
  `5aee7c`, `5aee6c`; virtual-base offsets `5af200`/`5af1f8`). Against the
  EdibleSprite table it differs only in the destructor (`49d1e0`, shared with
  milk and bone), type `+188` (`499fb0`, 0xcb) and Init `+334` (`499fc0`). Its
  Host table differs only in `+8`. Draw, physics and the inherited `+2b0` RET16
  are the starter-toy bodies, so the port registers it as a fourth starter-toy
  kind, `dirt`.
- **Update (Host `+8`, `49a0a0`):** clears root `+384`, `+214` and `+2cc` (the
  roll, yaw and pitch aim-bypass bytes), then tail-jumps to PopScript
  (`4826c0`). It does not run the edible update `4ec570`.
- **Construction (`499ef0`):** 0x3cb4 bytes; after the edible constructor it
  clears only `+3665`, `+3667` and `+366a`.
- **Init (`499fc0`):** the passed ID is unused. A LoadInfo for `Dirt` in the
  2000 range, then `+1f4(info, 6)`. LoadInfo `4c8f70` is `ret 8`, so the
  earlier `push 6` becomes Init's second argument. It then sets `+3b6c` to
  −40000 and `+3b78` to 1, parks at the point (`+38`) and runs `+318(name,
  0x3cb4, "Dirt")` with the surface name. It writes adjectives 2=13, 6=9, 7=15,
  8=60, 9=60 and 10=100, then registers through `4cdca0`.
- **DownloadArea `+104` (`4b0810`, GetDirtHere):** reads the surface at the
  point through area `+b4`. Surface 2 is `Grass`, 11 is `Sand`, anything else is
  `Dirt`. It allocates and constructs the sprite (a failed allocation returns
  null), takes a 2000-range ID (`4ac930`), runs `+334` and adds the sprite to the
  area (`4cdf00`, index −1). Base Area and Crib (`4a5b50`) return null. Other area
  tables still reach `invokeUnknownNativeActionDirtAreaVirtual`.
- **Art:** the BDT 0/1, BHD, LNZ and SCP rows for `DIRT`, `GRASS` and `SAND`,
  plus the `GRASS` and `SAND` TXT rows, from `Petz 5 Rez.dll` are in the toy
  resource inventory.

When the dig state ends (StateMetascript `5042df`, StateSleepWalk `527d5d`),
the dog's dug Sprite_Dirt (`+4acc`) is deleted through its `+6c` (`4a85e0`);
the port previously stopped there (`tests/petz/native-toy-delete-slot.test.mjs`).

**Hair Balls in the Action state.** Action 411 with event 3 (State 1 `5048fe`,
State 12 `528186`) coughs up a toy:
- **Count:** a scene query (`41b990`) over the current area (`66a820`) with an
  adjective predicate counts sprites whose adjective 7 is 17. That value is
  Hair Ball's own adjective 7.
- **Fish Bone choice (State 1 only):** Pet `+414(pet, 11)` is read before the
  count test. When it is 100, a 50% roll on the `rand` pointer captured before
  the branch picks `Fish Bone.toy` instead of `Hair Ball.toy`. State 12 always
  uses Hair Ball and reads no trait here.
- **Spawn:** with fewer than three matches, the toy spawns through
  `native-toy-spawn.js` (see [Toy modules](toys.md#runtime-toy-spawning)) and
  runs InitToy `+2d8(1, 0)`. State 1 alone adds it to the current area
  (`4cdec0`).
- **Placement and toss:** the toy is placed at mouth ball 3 (`+e8`, `+f8`, toy
  `+38`). It is then given velocity 10 along the pet's heading: `+374` cleans
  one argument, so the pre-pushed 10 becomes `490880`'s distance, followed by
  toy `+298`.
- **Retarget:** the current goal's embedded plan target (goal `+48`, the
  plan's `+8` reference) is reassigned to the toy. With three or more matches,
  or a failed spawn, it is reassigned to the cursor (`4ba5a0`).
- **Flag:** `+3ed5` is set when Pet `+414(pet, 11)` is positive and a live
  `rand` roll is below 50.

**State 12** (descriptor `5bf120`, execute `527cd0`, 2257 bytes) is a variant of
the Action state. `native-pet-state-action.js` runs it through the State 1 body
as `execute12`, and the dispatcher routes descriptor `5bf120` to it. It differs
from State 1 in these ways:
- **Frame:** 0x74 bytes; the `+4a0` result is at 0x10 and the Case temporary at 0.
- **Event 6:** always calls the target's `+274(pet)`; State 1 gates it on
  `+4b8a`.
- **Event 18:** when the `+4b2c` target is a pet (`+10`) and its global state
  machine's current state (`+3d48`, `+28` = `45b580`, which reads `+4`) is 1,
  the target runs `+84(2, 5)`, `+bc` and `+8b8(0x1fe)`.
- **Event 13:** sets `+4b89` without State 1's `+47c` check.
- **Action 411 with event 3:** always spawns `\Resource\Toyz\Hair Ball.toy`
  and does not add it to the area (see Hair Balls in the Action state above).
- No current port code requests State 12.

Remaining dependencies:
- Area `+100` on the Family Room module table is taken to be `MakeHoleHere` by
  the same DownloadArea convention as `+b4`. The module's import ordinals do not
  resolve against this executable's export table, so that binding is inferred.

State 4's target branches place the `+4adc` utility target from the
locomotion target `+3dd4`:
- **`5252b6`, when `+3da8`/`+3dac` are set:** Pet `+374` cleans only its target
  argument. The compiler therefore pre-pushes `+3e0`'s trailing `(+3da8, +3dac,
  1)` before `+318`'s point and the angle. `+3e0` (`4b7800`, `ret 0x1c`) returns
  the offset point.
- **`525354`, when `+3db0` differs from the own model ball:** reads the target's
  model-ball point through its `+f8`, then gazes at the utility target.

- **`5253c0..52569f`, the moving-target lead (`+3d84 == 3`):** it runs only
  while the current action equals `+8b4(5)`, the selected target is not
  rejected by `+330`, and that target's `+27c` speed is at least 5.0. It then
  builds two temporary sprite references (`5b57ec`) to the target and reads its
  last two history points through `+97c(out, target, 1)` and `+97c(out, target,
  0)`. Each `+97c` cleans three arguments, so the first point stays pre-pushed and
  `+3dc` (`ret 0x18`) receives `(out, 10 for cats or 12, x2, y2, x1, y1)`. Both
  references are retired before the angle step. If the projected lead point lies
  in the Shell view, the turn `|490760(+37c(self, lead) − own heading)|`, with
  `0x7fff` read as 0, is under 90, and the rounded distance from the pet is
  under twice `+3e04`, the branch stores the point in `+3cc4`/`+3cc8` and sets
  `+3d8c` to 83.

`tests/petz/test_native_pet_locomotion_target_branches.py` pins the bytes, the 5.0
constant and the callee cleanup sizes.

Plan 72 `rideOnSprite` (table `5beec8`, execute `565880..565a66`, nine-entry
table `565a68`) is the only writer of `+3d84 == 3` (`5658d7`).
- **Status 0:** becomes 1 and clears the attempt counter `+58`.
- **Phase 0:** resets locomotion, sets `+3d84 = 3` and `+3d78 = −1`, and
  approaches the target (`+6b8`).
- **Phase 1:** jumps to phase 4 once a lead point exists (`+3d8c ≠ −1`).
  Otherwise it fails while `+324(target)` is under 5.
- **Phase 2:** fails.
- **Phase 4:** clears `+4c` and rides through Pet `+6f4`. That body (`4f5240`)
  calls `+84(1, 5)` first, then retargets `+4b10` and enters state 28.
- **Phase 7:** jumps back to phase 0. From the second attempt on, a roll below
  50 fails instead.
- **Phase 8:** releases the goal target to Empty and completes.
- **Tail:** remainder 1 fails when the target passes `+358` or has a holder
  (`+33c`). Remainder 2 finishes with status 5, and remainder 3 fails.

Locomotion Case avoidance (`525770..5258dc`) selects the side with more free
space, choosing the right side on equality. Side1 subtracts 60 from the Case
bottom; the destination is then clamped to the Area floor plus25. It moves the
real utility target and selects reaction7 or9 with the captured shared RNG
provider. The automatic Case reference is detached before subsequent geometry
callbacks, and native failures preserve the already-published detour flag.

Coverage includes 55 combined Case/goal/plan tests, 23 locomotion tests, and
original executable body, table, and instruction checks. Tests exercise live
Shell storage, callback mutation, strict boundaries, signed overflow, and
reference cleanup. The successful 500-update run reaches these paths and the
native save/reload lifecycle. Other explicitly unsupported branches remain,
including locomotion Case overlap and unvisited social-plan child virtuals;
this does not establish complete social behavior or sustained play.

The sustained run also reaches target-information event22 through actual
Pet event insertion, preserving its retained target references, and Metascript
phase8 through `4f4290..4f42aa` (stack reset followed by State11). State11's
complete body (`50a6e0..50ad07`) uses the original scene candidate query,
retained script peers, Goal86 construction, playback, and native cleanup.
Its manager-idle flag writes one byte but later passes the full automatic
DWORD; tests preserve the untouched upper bytes. The state and its recovered
suitability/completion helpers have 14 focused tests plus complete original
body and instruction evidence. Target-information/event composition has
13 focused tests. These are source-backed native execution results; they do
not establish unbounded play or substitute for browser interaction coverage.

The 500-update scenario also covers Pet target-action helpers `4f58e0..4f59e5`
and `4f5c60..4f5c6d`. They preserve the cursor gaze choice, both retained target
references, the captured reset table, and the transition into the original
action state. Six focused tests cover callback order, failure prefixes, and
live target state; source checks pin both complete bodies and their slots in
all 32 breed tables.

Plan34 reads viewport edges as signed DWORDs from actual shared Shell storage.
This keeps its saved viewport numeric when a later native goal-token copy
reads the plan. Ten focused plan tests include real Shell storage, goal-token
copying, and a subsequent live viewport change; two original-source checks
pin the body and the left-edge load/store. The 500-update writable
scenario passes with them in Node and in offline Edge.

State 69 (mount; descriptor `5bdebc`, execute `4fa960..4fab2b`) is entered
from Plan 55 `mountSprite` through Pet `+6c8`.
- **Entry:** clears `+4b68`/`+4b6c` and requests action 372.
- **Exit:** clears `+49a0`, pauses with `+3a0(-1, 666)` and calls `+600`.
- **Counter 1:** attaches the target through `+394(target, ball 20, 0, b, 0, 1,
  0)`. `b` is 3 when the target's `+18c(1)` is 0, otherwise 49. `+e8` cleans
  its one argument, so the remaining pushes become `+394`'s tail.
- **Counter 2:** snapshots the target's `+318` point into `+49a4`/`+49a8`.
- **From counter 2:** if `+3d8` reports the target back within 15 of the
  snapshot, the pet stands with `+84(1, 5)` and the goal ends with 4.
- **Every update:** the counter advances and `+4b6c` takes bit 0 of `+3068`
  (`47e620(0)`). A completed script pauses and ends the goal with 3.

## Scratching-post reference-head unlink routing

Wool and Burlap Scratching Post module heads at RVA `2448` are 12-byte
`XDLink` heads. Their original first two slots import `XDLink::Detach`
(`4032e0`) and `AttachTo` (`403300`); they have no `+c` resource payload or
release callback. The port registers only the canonical post-head table
identities for plain detach during owner-head retirement and ring transfer.
It does not treat these heads as 16-byte releasing smart pointers, and copied
module/RVA objects still fail the unknown-table guard. This is routing the
port needs, not a correction of an original-game defect.

JavaScript and original-source checks cover the
actual constructed 12-byte tail heads, ring transfer, forged identities and
original imported targets. A South Seas worker retirement run ends with every
tracked native Close owner at zero; the failure it follows was met while
retiring Crib child 78 on the head of a toy, and the passing run has different
RNG state and no callback instrumentation, so it establishes successful
scenario cleanup rather than proof that the same head callback ran again. See
[the South Seas host-gift checks](../testing/rooms-beach-south-seas-and-arabia.md#south-seas-host-gift-attachment-adapter)
for the surrounding selected-gift and retirement scope.

## Chew toys, flying disks and the Beach Ball

These toys share the ball kind registry, so the generic toy paths treat them
like the standard balls. Their Host update phases route through
`native-adoption-ball-update.js` to `native-toy-class-overrides.js`:

- Phases 0 and 4 are the Alpo input and history phases, with the class bodies
  as the input phase's virtual dispatcher, so a drop reaches the right
  release.
- Phase 8 is `ToySprite` `58bd00` for chew toys and both ragdolls,
  `Sprite_Toss` `4a5240` for the disks and the module RunUpdate `100013f0` for
  the Beach Ball.

The Scarecrow Ragdoll and Unicorn (`ragdoll` kind) add module bodies for the
hold point `+40`, grab `+198`, drop `+19c`, removal `+200` and resources `+2e0`.
The light-frame host and the toy update dispatcher route `+40` to the module,
so the Alpo grab path moves these toys with the module body rather than Alpo's
hold offset. Scene removal reaches `+200` through `removedBall`. The spawn
dispatcher also routes the standard balls' and Yarn Ball's `+19c` to
`ToySprite` release `4ebb50`. See
[Scarecrow Ragdoll and Unicorn](toys.md#scarecrow-ragdoll-and-unicorn).

A thrown disk does not go through `ToySprite`'s release. It clears clipping
and physics, flies a number of screen passes chosen from the last mouse step,
and announces the throw to pets as event 5 through `4cefd0`. It announces
each return to the screen in the same way. How each pet plan responds to
that event has not been traced here. The behaviour is described in
[Toy modules](toys.md#sprite_chew-sprite_toss-and-the-beach-ball).
Canonical module identities and captured dispatch tables are required; copied
numeric tables do not acquire destruction behavior. Native exception cleanup
preserves the original ownership states and does not retry failed children.

Five focused tests exercise actual constructed toys, shared pointer storage,
owned LnZ/Filmstrip allocations, observers, captured table ordering and native
failure paths. Two original-resource tests verify all four wrappers, imported
base bodies and Edible unwind states. These component checks supplement the
application shutdown scenario; they do not establish complete toy interaction.

Adopted-pet registry normalization resumes the live directory watcher after a
save using the shared `4042d0` body: mark its pending change, signal its event,
then clear its pause byte. Regression coverage includes replacement of the
watcher during save and event failure ordering.

## The bytes a drop test asks of the dropped sprite

A released sprite asks each scene candidate's `+1bc` GetIsInside (`4a7bb0` in
all 612 classes), then its `+1a4` GetDropTest with the dropped sprite. 558
classes keep AlpoSprite::GetDropTest `4a7890`. It asks the target's `+34` and
the dropped sprite's `+28`. Eleven EXE bodies and 14 module classes override
it. Besides `+28`, `+34` and `+18c`, these overrides ask the dropped sprite for
one AlpoSprite byte each:

| Slot | Body | Byte | Asked by |
|---|---|---|---|
| `+140` GetBaskable | `4205a0` | `+365c` | Sprite_Bask `493450` |
| `+144` GetCaseable | `4205b0` | `+365d` | Sprite_Case `4e20f0`, Sprite_Cabn `4dfa90`, Sprite_CClo `4e6420`, the Circus Wagon Shelves |
| `+14c` | `4205d0` | `+365e` | Sprite_Hole `49bcf0` |
| `+150` | `4205e0` | `+365f` | Sprite_PCan `49e870` |
| `+154` | `4205f0` | `+3660` | Sprite_Pres `4a0f70` |
| `+158` GetSBoxable | `420600` | `+3661` | Sprite_SBox `4a28d0` |
| `+15c` GetTBoxable | `420610` | `+3662` | Sprite_TBox `4a4bb0`, the Coal Bag module (`10001d20`) |
| `+178` | `420680` | `+366a` | Sprite_CClo `4e6420` |

Every one of these getters is a single body in all 612 classes. The basket,
hole, Surprise box and treat-box ports read the byte directly. The Paint Can
and Coal Bag ports ask the toy dispatcher (`native-toy-update-virtuals.js`).
The
dispatcher answers all eight bytes for every toy class and every drawn
frame actor (pets and the Mouse). The Case, Kitchen cabinet, Salon closet and
Circus Wagon ports use their own child dispatch, which already answered
`+144`, `+178` and `+210`. Cloned tables still stop at the unknown boundary.

Tests: `tests/petz/native-drop-test-item-slots.test.mjs` drops a real Sled on a real
Coal Bag; without the slots the drop test stops the game. The test also checks
all eight bytes on every Family toy table and the Mouse.
`tests/petz/test_native_drop_test_item_slots.py` pins the 612-class getter audit,
the drop-test body census, the slots each EXE drop test calls, and the Coal
Bag module's `+34`, `+15c` and `+1a8`.

## Family toy holder query

A Basket candidate query asks a toy for its virtual slot `+0x240`. The Wool Scratching Post's original module forwards this slot to `4b2670`, which returns false; the same import is verified for the Cuckoo Clock, both Family Room pillows and the Blue Dog Brush. The shared candidate dispatcher admits these canonical module identities; it retains explicit override priority and rejects unknown tables. Candidate tests include all five constructed native owners, unchanged heap and automatic-storage counts, and unknown-identity rejection; original-source tests pin the complete Chase filter and these five slot and import targets. The query is reached in ordinary play (a public session met it at application tick 487).
## SetUsed of clocks, picture frames, dirt and More garments

A swat contact ends with the target's own `+274` SetUsed, passing the pet
(StateSwatting62 `5794a6..5794af`). That call goes through the toy update
dispatcher (`web/petz/native-toy-update-virtuals.js`), as does the `+274` of the other
pet states that touch a toy (pickup, toss, catch, steal, the ledge and Case
walks, bouncing off a shelf) and of toy bodies such as a snowball or Easter egg
hitting a toy and the Genie Lamp's magic. Sprite_Cloc (`5ad5ac`: the Bird
Feeder, the Cuckoo, Art Deco and School Clocks, the Cat and Paw Night Lights),
Sprite_Pict (`5b1998`: the five picture frames), Sprite_Dirt (`5aeec0`: dirt a
digging pet throws) and Sprite_Clot_More (`5adcac`: the 87 More garments) keep
AlpoSprite::SetUsed `4a88f0` there. Sprite_Dirt's `+2a8` is PlayFoleySound
`4a8ce0`, which `4a88f0` asks at speed 30 or more.
The dispatcher runs the `4a88f0` port (`native-toy-use.js`) for these
classes and the `4a8ce0` port for Sprite_Dirt's `+2a8`. Every sprite the Family
Room toy factory publishes and every adoption ball, starter toy and garment
answers `+274` there. The Wool Scratching Post's `+274` (module RVA `0x1850`) is a
single `jmp` through the import for exe export 6290, the same thunk the Family
Room pillows use, and is routed to the same body;
`tests/petz/native-family-room-toy-phases.test.mjs` grabs a Post and a Pillow,
then calls `+274`: both reach SetUsed, release the holder and restore the saved
priority, and the unknown-virtual hook is never called. A dog reached the Post's
`+274` in natural play at update 9,630 of a mating observation. See
[toy SetUsed through the toy update dispatcher](../testing/toys.md#toy-setused-through-the-toy-update-dispatcher).

## A pet carrying the Paint Brush

A pet that picks up the Paint Brush holds it in its Host. The Brush's
AddInHostExtraCode (`49dc10`) then casts that Host to AlpoSprite
(`__RTDynamicCast` Host `63bf30` to AlpoSprite `63bfb0`) and screens it with an
AdjMatch for adjective 2 = 20, the Paint Can: ManyMatch::ScreenAlpo `4ca170`
asks the pet's `+68` and AdjMatch::Test `4ca4b0` its `+18c(2)`. Every breed class
derives from AlpoSprite and keeps XSprite::GetShouldIBeDeleted `420c90` (byte
`+1c8`) and AlpoSprite::GetAdjValue `4206c0` there, as every AlpoSprite class
does ([A Kitchen cabinet's child slots](kitchen.md#a-kitchen-cabinets-child-slots)).
The dispatcher answers both for every breed table by table identity
(`isNativeBreedVtable`, which also admits a player's breed file proven equal to a
shipped one); a copied table still stops. A constructed pet's adjective 2 is
−1, so the screen fails and the Brush keeps its colour. The dispatcher
answers the same two slots, by table identity, for the other Hosts the Brush
can enter, whose classes keep the same bodies: a Kitchen cabinet cell, the
Treasure Chest, an open Surprise present, the Coal Bag and a Mouse that carries
it. An open cabinet takes the loose Brush because the Brush is caseable: its
constructor sets byte `+365d` to 1 (`49d45a`), GetDropTest `4dfa90` asks `+144`
and answers 2, and MoveAlpoInside `4dfc00` moves the Brush into the cabinet's
Host (`4cdf00`). Evidence:
[Paint Brush carried by a pet](../testing/toys.md#paint-brush-carried-by-a-pet).

## A pet nosing a toy away

A pet noses a toy along with Plan69 PlanPushWithNose (`564bf0`), which the
execute of GoalPushWithNose (`5471d0`) starts, as does the Pig module's own
GoalPigPushWithNose (`10003a70`) for a pig. Phase 8 of the plan sets `+4b8a`
and asks `+6e0` for action 86 with the toy and the Empty sprite. At the
action's event 6, State 1 (StateAction `504250`) finds that the second target
is not a pet (`+10`) and bats the toy away: `+280` SetSpeed(rand2(5, 20)) at
`504549`, `+288` SetAngle of the mirrored heading at `5045a3`, then `+274`
with the pet at `5045b4`. Every AlpoSprite class keeps AlpoSprite::SetSpeed
`420b60` and SetAngle `420b80` at `+280` and `+288`; each stores its argument
at `+3bd0` or `+3bd8` and returns it. The Enchanted Box root
(`Toyz/Enchanted Box.toy`, table `65a8`) and the Haunted Box root (`696c`)
reach them through thunks to exports 6259 and 6047. Their own `+274`
(`10002300`, `10002860`) is `RET 4`.
The dispatcher stores the speed and angle for these classes by table
identity, so a copied table still stops. It passes Sprite_Dirt's `+274` and
`+2a8` to the toy update dispatcher
([SetUsed of clocks, picture frames, dirt and More garments](#setused-of-clocks-picture-frames-dirt-and-more-garments)).
For every toy the port constructs, all three slots of the bat-away are now
answered.

Only a toy can be nosed: every nosed target is of kind 6 (adjective 0).
GoalPushWithNose and the pig's goal are weighed only in request modes 2 and 3,
and the one request in those modes, PetSprite::GenerateNewGoal's (`51f860`, at
`520124`), passes the Empty sprite for both targets. Their filters therefore
take the pet's FindSmallDesktopToy (`+85c`, `573100`), which draws through
GenericFindDesktopToyMatch (`+840`, `571c70`) from CharacterSprite::GetAllToys
(`+384`, `4b6530`). The first term of that query is adjective 0 = 6
(`4b65ce`), and FindSmallDesktopToy then wants adjective 8 between 2 and 40,
else between 2 and 80. GoalGiveGiftSolo, which also runs Plan69 (`53e37c`),
refuses a supplied first target and finds its gift through `+83c` (`571a50`).
GoalFierceInfant's Plan28 (`559d20`), which also sets `+4b8a` before action 86
(`55a0be`), takes GetCloseToy (`+958`, `580a90`). Both draw from GetAllToys
too. In the executable and every module, only ToySprite::InitToy (`4eb890`)
and Sprite_Dirt::InitDirt (`499fc0`) give kind 6, and the garments' InitToy
then sets kind 1 (`496e82`, `497202`), so a pet never noses a garment either.
The rooms' scenery and the Case are of other kinds, so no pet noses them and
the dispatcher answers nothing more for them:

- the Kitchen's window and sink, 5 (`Kitchen.env` `1000136f`, `10001cc5`), and
  its cabinet, 5 (Sprite_Cabn::InitCabn `4df51e`);
- the Nursery's window, 5, and its mobile and bowls, 4 (`Nursery.env`
  `10001335`, `100018f3`, `10001e6d`, `10002057`);
- the Back Yard's props, 4 (Sprite_Prop::InitProp `4e9b4f`). Its leaves never
  call InitAlpoSprite and keep the −1 that the AlpoSprite constructor gives
  every adjective (`4a68e6..4a6909`);
- Arabia's vase lid, 4 (Sprite_StaticVaseLid::Init `58b44c`);
- the Wild West's wanted poster, which its InitToy makes 6 and its module then
  sets to 4 (`Wild West.env` `10003723`);
- the Case, 4 (Sprite_Case::InitCase `4e1355`), whose adjective 8 is also 100
  (`4e1399`).

Pets are of kind 0 (PetSprite::InitPetSprite, `4d1a99`), so no goal hands a
pet to Plan69 or Plan28 as the nosed target. State 1 still bats away whatever
`+4b1c` holds at event 6 while `+4b8a` is set, and other states also leave the
flag set (StateNipper `52ebfb`, StateDropped `509068` and others) without
State 1 clearing it. That path is closed by routing, whatever path sets the
flag: the dispatcher also answers `+280` and `+288` for every breed table by
table identity. All 32 shipped breed tables hold thunks to exports 6259
(SetSpeed `420b60`) and 6047 (SetAngle `420b80`) there, with their import
entries in `.rdata`. A player's breed file is admitted only when its `.text`,
`.rdata` and `.data` equal a shipped breed's (`web/petz/custom-breed-file.js`), so it
carries the same thunks. Evidence:
[A pet nosing a toy away](../testing/toys.md#a-pet-nosing-a-toy-away).

## A swat needs the paw within 50

State 62 `StateSwatting` (`578bb0`) moves its target only on a contact. At
cue 7 `PetSprite::GetSwatMissDistance` (`579d10`) must return 50 or less: it
is the distance from the swatting paw's ball to the target's point, 0 when
the paw is inside the target's rectangle (`+328`) and 1000 when the pet is
behind the Case with its paw over it (a target on furniture is tested against
the furniture's rectangle instead). A contact projects a point by 100 minus
half the target's adjective 8 (50 for a toy of weight 100) along the pet's
rotation, turned by `rand % 50` angle units to the swatting paw's side, and
sets the target's velocity to it (`+298`, `5793d4..57946b`) unless the target
is pinned (`+260`). The first miss changes the paw (`+4940`); a second ends
the swatting (State 63).

The Case test is `579e4d..579f15`. When the Case is in the pet's Area (`+350`,
`4b5910`), the pet comes before the Case in the Area's sorted sprite list,
that is, is drawn behind it (`+1b8(Case, 1)`, `AlpoSprite::GetIsBehind`
`4a7a70`), and the paw's point is inside the Case's rectangle, open or
closed, the result is 1000 whatever the target is. A toy that lies beside the open Case can be swatted at without
ever being hit.

`GoalPlayWithSprite::Execute` (`546230`) takes Plan 96 alone for a toy whose
adjective 8 is 100 (`5463cb..546405`), so swatting is all a pet does when it
plays with the Treasure Chest (118 by 67 pixels). `PlanSwatSprite` (`56be60`)
sends the pet to the toy with the stand-off (`+3d5c`) at half of its `+3e04`
(all of it for a toy in the Case within 100 of the Case's top) and the facing
tolerance (`+3d68`) from `+490`. `IsLocomotionTargetReached` (`5285b0`) takes
the distance between the centres of the two rectangles less half the width of
each, so a pet that already stands over or behind a wide toy has arrived
where it stands, and the plan swats from there.

Measured with a male B+W Shorthair of age 33 (`+3e04` 130) and the Chest
clear of the Case. Given the plan away from the Chest, in front of it,
beside it or over it, the cat walks up where it has to and its paw lands
inside the Chest's rectangle: six of seven such swats connected (distance 0;
the miss was 52), and each contact sent the Chest off at 50.
Given the plan while it stands directly behind the Chest, the cat swats at
the floor before its own feet (target height 1): the paw comes down 11 to 34
pixels above the Chest's top edge, the distances are 51 to 70, and after two
misses it stops (State 63); the plan repeats this until it runs out (`+3c`
over `+50`). A Coconut (61 by 45 pixels, adjective 8 = 17) is hit the same
way and leaves at 92. Observed with a one-off probe that gives the plan
directly (its script is not tracked), and covered by
`tests/petz/native-scene-behaviours-original.test.mjs` (a contact in ordinary
play). A moving pet's `BumpAnyToys` (`528c30`) leaves a toy whose adjective 8
is 100 alone.

## A resting toy steps out from behind a sprite

`AlpoSprite::DoDefaultPhysics` (`4a9ac0`) gathers, for the toy it runs on,
one rectangle from the levitate rectangles (`+30`) of the Area's other
sprites that pass its order test (`+1b4`), have a speed (`+27c`) below 1 and
overlap the toy (`4aa17d` onward). At the end of the rolling step
(`4ab363..4ab4d4`) a toy that is not the Case, has speed 0, did not move in
this step and lies below the floor line is released again when that
rectangle overlaps its own and reaches more than 10 pixels below its bottom.
The release (`4aa8c0..4aa908`) puts it in the pseudo-depth state (`+3c10` =
3) with a height of a third of that overhang added, and it drops and settles
lower on the screen. So a pet that stands or runs over a resting toy, with its feet
lower than the toy's bottom, makes the toy hop about 10 pixels down,
whatever the toy weighs. In the South Seas observations the Treasure Chest
(adjective 8 = 100, which `BumpAnyToys` skips) moved 9 to 11 pixels each
time the cat crossed it (the cat was running, State 4, the first time), and a Chest released
over the open Case fell to the bottom of the screen, from where the
off-screen recovery tossed it back (updates 230 to 246). Such a move is not
the pet playing with the toy.

The candidate loop leaves out only the toy itself, the cursor sprite, the
sprite in the user's hand (`66a094`) and scenery (adjective 0 of 4 or 5) other
than the Case, so any pet counts, whatever it is doing.
Which sprite is "behind" is the Area's list order, and `Host::FixZOrder`
(`4c1ce0`) compares a pair by depth (rectangle bottom, `GetAddH` `4a9980` and
`+3b6c`) only when it is forced, when one of the two carries the re-sort mark
(`+3b78`) or when their rectangles do not overlap. A toy that a pet lets go
of comes back at the front: `CharacterSprite::DetachSprites` (`4b6ee0`) moves
it to the Area with `Oberon::MoveAlpoToHere` and index -1, `Host::AddAlpo`
(`4c1fd0`) appends it without the mark, and it is ordered against that pet
alone (`+3b88`; `+3b8c` 3, in front of it, when the pet's heading `+374` is
within 64, else 0). So a food bowl that an eating cat has had in its mouth
(State 37) is released when it returns under a second cat standing over it,
and in the original when the eating cat then walks across it
([the food-bowl observation](../pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md)).
The port marks a pet for re-sorting on every update of Plan 24's walk up to
its bowl, so that pet no longer stays behind the bowl it crosses.

## Toy modules that register behaviors

A toy module can add its own goal, plan and state to the game. The Catz, Dogz
and Parrot Plush do it in their `+2e4`: they build module descriptors on the
stack and pass them to `SBehaviorRegistry::RegisterPlan`/`RegisterState`/
`RegisterGoal` (`50bf60`/`50c030`/`50be90`) with the module's library list.
The registries clone them, so the module stays loaded until the registries are
cleared. The goal then takes part in every candidate search like an EXE goal,
and the stored plan and state indices select the module plan and state.
[`native-plush-behavior.js`](../../../web/petz/native-plush-behavior.js)
implements the descriptors; the goal, plan and action dispatchers and the
candidate filter dispatcher recognise their opaque module tables, and
`clearNativeBehaviorRegistries` destroys them. The plush Filter reuses the
Music Box filter with options for the adjective, the non-cursor priority, the
history window and the module RTTI.

The Music Box registers its own goal, plan and state the same way (`0x4e93`
`MusicBox_behavior`, plan `0x70`, state `0x61fd`), and so does the Enchanted
Box with byte-identical copies. The goal Execute calls the target's `+1ec`
like the plush goals, the plan plays downloaded actions through
`PushCatAction`/`PushDogAction` into the registered state, and that state is a
reduced `StateMetascript`. See [the Music Box in the port](toys-in-the-port.md#the-music-box-in-the-port).

`AlpoSprite::PatchDownloadedScripts` (`+1ec`, `4207a0`) has no EXE caller.
Module goals call it on their target toy: the plush goal Execute calls
`target->+1ec(pet, script, 0)`, and the plush `+1ec` calls
`ScriptSprite::LoadDownloadedScripts` (`47d2f0`,
[`native-downloaded-scripts.js`](../../../web/petz/native-downloaded-scripts.js))
on the pet with the toy's library. The application supplies its 84-byte frame
(`getNativeDownloadedScriptsStackBytes`). The plush plan then plays downloaded
actions 100000 and above. The Back Yard's area `+11c` patch (see
[behavior traits](../pets/behavior-traits.md#goal-dispatch-and-downloaded-scripts)) is
the same mechanism on an Area. Details: [the plush toys](toys-in-the-port.md#the-plush-toys).

The downloaded actions leave again through `PopScript`'s `actionDone`
residency branch (`482a29..482b45`) once `UpdateGoals` has set the removal
request (`+3389`) because the pet's top goal is no longer the one recorded in
`+3ce0`. On shared-heap pets the port runs that branch through
`native-downloaded-scripts.js` (`completeResidency`), which ends in
`UnloadDownloadedScripts` (`47d800`). The plush goal Execute reaches its target
toy's `+1ec` through the toy virtual dispatcher, and Respond's food prop is
Pet `+834` `FindAFoodProp` (`5718d0`, `native-pet-food-prop.js`).

A live Family Room observation (`tests/petz/native-toy-plush-original.test.mjs`)
placed a Catz Plush through the Case with the saved test male cat. It
established the Host `+8` scan and event 13, the goal, the script load, the
walk and the unload. On the way it exposed slots the port had wired only
for Family Room toys although the plush modules import the same EXE bodies.
They are routed for the plush in the chase filter (`+240`), pickup
attachment, script attachment, the bounce dock and pickup-sprite states
(`+274`, `+c`, `+38`), shift-sprite update and the held-toy drawing
(`DrawStacked` `48d230`). The plush plan's EyesMean (`+3c8`, `4b7590`) is
handled for the breed tables.

## A sprite a pet holds: drawing, carrying and tugging

A pet carrying a toy, food or garment, a cat with a caught Mouse and a mother
carrying a baby all retain the held sprite in a ball. Three original paths
then reach the held sprite's virtuals, and in all 612 AlpoSprite classes of
Petz 5.exe and the Resource modules the slots they use hold the same bodies,
except `+40`, `+74` and the pets' `+10`.

- Drawing. The Ballz loop (`459140`) calls `+70`, XSprite::DrawStacked
  `48d230` in every class: `this->+74(this+140, this+140, port, flags)`, so
  the live rectangle is both clip and bounds.
- Carrying. Pet ShiftSprite (`47f4a0`) asks the carrier's `+3c` (`4a8180`),
  then the carried child's `+10c` (ScriptSprite `47f510`, which forwards the
  point through the child's live `+40`), and for the held child `+28`
  (`420c10`), then the carrier's `+48` (`4207b0`) and `+44` (`420840`).
- Tugging a toy out of a pet's mouth (`51e910`). The pet asks IsPet through
  the held sprite's `+10` (`4cfdb0` for the 35 pet classes, `4b2670` for the
  rest); on release the held sprite's `+224` AttachedToGrabbing (`4a88b0`)
  calls SetHolder `+220` (`4a86e0`) with the cursor and then `+40` with the
  mouse point.

The port routes all three for every verified sprite table instead of
per-kind lists. `isNativeFrameActorTable`
(`native-world-frame-actor-drawing.js`) is true for a table the world frame's
`+74` dispatch knows (`nativeFrameActorDrawingFactory`) or a pet's, and is
cached per table, so a held sprite adds no per-update classification. It is
used by the `+70` router in `native-ballz-drawing.js` (then the world frame's
`+74` dispatch), by `native-shift-sprite-update.js`, by
`native-pet-user-tugging.js` (`+224`, and IsPet false for every verified
non-pet) and by AttachedToGrabbing in `native-toy-update-virtuals.js` (one
body for every non-pet class). Other tables keep their explicit stop.

While user tugging is active, `native-pet-user-tugging.js` queries the actual
GoalManager (`+8`, minimum priority 100) through
`createNativeGoalManagerQueries` when no explicit override is installed.
Previously this branch required a missing host callback and stopped the port.
An urgent goal ends tugging through the existing Pet `+620` route; lower
priorities leave it active. This is a port integration fix. The real-manager
regression covers priorities 99, 100 and 101; a live mouse-tug interruption
has not been established by that test.

The same audit covers the paths around them, which also use the predicate:
the hand dragging a toy (`+1a0`, AlpoSprite grabbed update `4a7780`, in
`native-alpo-grabbed.js` and the toy's Removed in
`native-toy-scene-membership.js`), a pet dropping what it carries (`+1c`,
`+26c`, `+270`, `+280`, `+288` in `native-script-sprite-attachment.js`), a toy
released over the Case (`+34` `48d490`, `+144` `4205b0`, `+210` `4a8620` in
`native-case-drop-target.js`), a toy leaving the Case Host (`+18c`, `+190`,
`+1c4`, `+1c8`, `4206c0`..`420700`, in `native-scene-membership.js`) and the
world update releasing a sprite still held when the button is up (`+220`
SetHolder `4a86e0` in every class; `native-world-update.js` had no default for
`releaseWorldHeldSprite`). A pet's PickUpSprite plan clearing its special
target (`562960`, reached from ssBringProp) asks the target's `+0c` GetIsChrz
(`4cfdb0` for the pets, the Mouse and CharacterSprite, `4b2670` for every
other class); `native-plan-ss-bring-prop.js` answers it for every verified
table. An owner virtual that no router of that chain answers stops the game
naming the slot and the receiver's table, for example `slot 0x6c, table
Toyz:Tennis Ball rva0x249c` (the module with `:` for the folder's slash and no
extension, which the error report's cleaning would otherwise cut); the stop
used to name neither.

`+40` SetHoldPoint is AlpoSprite `4a82b0` except thirteen module bodies, all
routed by `native-light-frame-host.js`: the Enchanted Box `100012a0` and the
Cat and Paw Night Lights `100011f0` (the same 150 bytes), the Bird Feeder
`10001890`, the Nest Bed `10001560`, the Bacon and Spider Snacks treat boxes
and treats, the Scarecrow Ragdoll and Unicorn, the Sponge and the Towel. The
Haunted Box keeps `4a82b0`.

The `+74` bodies of the 462 holdable classes (ToySprite, PetSprite and
MouseSprite) are AlpoSprite::Draw `4ac7e0` (287 classes), the ScriptSprite
draw of the Mouse, the EdibleSprites and Sprite_Clot_More `4cbdc0` (100),
PetSprite::Draw `4d3400` (35), Sprite_Bowl `494f60` (10), Sprite_Pict
`49ff60` (7), Sprite_Bask `493ac0` (3), Sprite_Cloc `496660` (3),
Sprite_Danc `499cf0` (2), Sprite_Pres `4a19d0` (2), Sprite_Hole `49c1e0`
(1) and twelve modules' own bodies (Bird Feeder, both Night Lights, Circus
Cannon, Cuckoo Clock, Enchanted Box, Haunted Box, Goldfish Bowl, Marble Vase,
Music Box, Treasure Chest, Yarn Ball).

`tests/petz/test_native_held_sprite_drawing.py` pins these facts.
`tests/petz/native-ballz-held-toy-drawing.test.mjs` draws the real Haunted and
Enchanted Boxes held and moves the Enchanted Box through its `+40`. For every
holdable class the port constructs (431 tables: 417 Petz 5 classes of the
audit and 14 Petz 4 toys) it draws it held, carries it through ShiftSprite
with a constructed Mouse as the carrier, and tugs it out of a pet's mouth.
It also drags each one with the hand and drops each toy on the Case. Before
these changes 140 of those classes stopped when drawn held (the Haunted Box
with the reported message), 140 when carried, 223 when tugged out, 2 when
dragged (both boxes) and 3 when dropped on the Case (both boxes and the
Mouse). The 45 audit classes the port does not construct are EXE and module
base classes no module instantiates, plus the Wild West Wanted Poster, an
Area prop.

## Sled goal, plan and riding state

`native-sled-behavior.js` completes the original Sled module's riding filter,
goal, plan and state. Its descriptors are registered by
`native-sled-behavior-registration.js`; canonical candidate, goal, plan and
state dispatch reach the corresponding module implementation. This is
separate from Snow Scene's own RunAndSlide behavior.

The filter owns a 156-byte automatic frame, three adjective-predicate vectors,
a scene-query result vector, temporary references and scoring values. It
requires the Sled to overlap the named `Snow` ground object and retains the
original target-readiness gates and relationship/trait scoring. Cursor-target
selection halves the score and replaces that reference with the native empty
sprite. Native allocation failures retire the constructed prefix; no scene
candidate is deleted by query cleanup.

The plan keeps its 12-byte frame across resumable locomotion and state entry.
The riding state keeps its 52-byte local frame and the incoming argument area
through continuations, including the status output that aliases the owner
argument. It captures the original RNG callback for the update while rereading
cue callbacks and relevant pointers at their original call sites. Riding
geometry, sound selection, recovery below speed 5, and bounded drift follow
the original state rather than substituting successful movement or ticks.

`tests/petz/native-sled-behavior.test.mjs` passes 17 focused cases, including a real
adjective query over scene rows, seven allocation-failure positions, linked
owner cleanup, live callback replacement and registered-descriptor dispatch.
`tests/petz/test_native_sled_behavior.py` passes five checks of the complete original
bodies, canonical tables, constants and 29-state exception map. Selected
component action callbacks isolate the outer behavior.

**A natural ride, in Node.** The goal is searched in context 0 only with the
Sled as the first target, so a pet sees it when an event names it.
`AlpoSprite::RunClicksDropped` (`4a7720`) pushes event 3 (or 5 when thrown)
with the dropped toy to every pet, and `HandleEvents` (`4ffea0`) searches with
it. `tests/petz/native-scene-behaviours-original.test.mjs` takes the saved test male
cat to the Snow Scene. Synthetic: the General Options box "No Host Characters
in Scene" is ticked (the fixture has no host breed), and the player closes the
Case, which covered the Sled. The player then drops the Sled on the snow near
the cat. After the eighth drop the cat took the Sled goal at priority 98 (goal
108 in this registry, the Sled's plan 110). He circled the Sled for 295 updates
before jumping on (state 86), rode it across the left edge, and got off 106
updates later with the Sled stopped. See
[testing](../testing/rooms-back-yard-and-asian-temple.md#scene-behaviours-in-the-back-yard-and-snow-scene).

The run also found a port defect
([a riding Sled jumped to the opposite screen edge](bugs/port/riding-sled-jumped-to-the-opposite-edge.md)); its other jump is original. The riding angle (π·0.95 going left)
drifts the Sled down, so it stopped below the screen. Once rolling had slowed it
below speed 1 (rolling sets it to 0), Alpo `DoDefaultPhysics` (`4ac387..4ac58b`)
recovered it as it does any still toy whose grab rectangle (`+228`) is beyond the
screen. The bottom is the Shell `+2ac` bottom, 35 pixels higher with On-screen
Tips (`+3f1`). The toy is aimed at a random point in [left+150, right−150] ×
[floor+150, bottom−150] at speed (1 − friction)·70 + 2 (17.4 for this Sled's
property 10 of 22), and a top below the bottom is moved up to it (521 → 445
here). The test's drops also land below that bottom, which is why they come back
at the same 17.4 and nearly the same height. No drop point is stored (see
[quirks](../original-game/quirks.md#a-toy-that-stops-below-the-screen-is-tossed-back-up)).

## Swatting against a Cat Dancer container

State62 checks a swat target's containing furniture rectangle through State13
and the locomotion virtual dispatcher. Verified AlpoSprite tables route slot
`+0x28` to the existing live rectangle getter before the unknown-table guard.
This covers Yellow Cat Dancer table RVA `0x38a8` and prevents that game stop.
Unknown module hashes and table RVAs still require a recovered handler.

The original Yellow Cat Dancer module imports ordinal 4326 through thunk
`0x100020b6`, resolving to executable `0x420c10`: `LEA EAX,[ECX+0x140]; RET`.
The member rectangle is read live rather than copied at dispatch. The shared
Alpo table inventory verifies this body for all 612 recognized AlpoSprite
classes. This repairs port dispatch; the separate original-game report of a
detached blue pom-pom remains unresolved.

## Bugs

- [Plan 24 sorts the pet behind the bowl before it docks](../pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md) (original game): Plan 24 draws the pet behind the bowl before it docks, so the bowl's physics shoves the bowl.
- [A pet carrying the Haunted Box stopped the game](bugs/port/carrying-the-haunted-box-stopped-the-game.md) (port): Held-sprite drawing and tugging accepted only listed kinds.
- [A dog burying a toy on the Beach or in the Back Yard stopped the game](bugs/port/dog-burying-a-toy-outside-the-family-room-stopped-the-game.md) (port): The drop-target Host dispatch did not know the hole.
- [A cat swatting the Bird Feeder stopped the game](bugs/port/swatting-the-bird-feeder-stopped-the-game.md) (port): The toy update dispatcher lacked +274 for four classes.
- [A painted cat picking up the Paint Brush stopped the game](bugs/port/painted-cat-picking-up-the-paint-brush-stopped-the-game.md) (port): The toy update dispatcher lacked +68 and +18c for breed tables.
- [A pig nosing the Enchanted Box stopped the game](../pets/bugs/port/a-pig-nosing-the-enchanted-box-stopped-the-game.md) (port): The action-state dispatcher lacked the boxes' speed and angle.
- [A toy asked whether it is a cat stopped the game](bugs/port/a-toy-asked-whether-it-is-a-cat-stopped-the-game.md) (port): The fight filter's IsCat question had no answer for toys.
- [A Sled dropped on the Coal Bag stopped the game](bugs/port/sled-dropped-on-the-coal-bag-stopped-the-game.md) (port): The toy dispatcher answered only +150 of the drop-test bytes.
- [A riding Sled jumped to the opposite screen edge on every move](bugs/port/riding-sled-jumped-to-the-opposite-edge.md) (port): The Sled read the Shell's screen rectangle by offsets.
