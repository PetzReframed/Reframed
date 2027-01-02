# The Kitchen and the Family Room

[Documentation](../../README.md) | [World](README.md)

The Kitchen's cabinets and saved contents, containers and their child slots, and Family Room details.

## The Kitchen

`Kitchen.env` is the first scene module added to the application bundle after
the Family Room, Adoption Center, Editor and Nursery. Go To lists it as a home
scene and travels there and back with real input in both runtimes, with the
Family Room's pets coming along.

[Scene > Disable Leaking Faucet](../interface/scene-menu.md#disable-leaking-faucet)
disables idle drip animation and sound in both room sets when checked. It starts
unchecked, allowing leaks, and keeps the player's choice between visits. Manually
opening the taps still runs the water.
[Scene > Disable Refrigerator Hum](../interface/scene-menu.md#disable-refrigerator-hum)
stops an active compressor hum loop immediately and prevents periodic refrigerator
hum cycles in both room sets while checked. In the Petz 4 room set, where open
Kitchen windows play outdoor ambience, [Scene > Disable Outdoor Noises](../interface/scene-menu.md#disable-outdoor-noises)
is also offered and silences those window sounds per room.

**Bundle and catalog.** The bundle carries `Area/Kitchen.env` in its files
and its data resources in packet `kitchen` (`native_kitchen_resource_packet`,
63 resources, no executable bytes). The startup catalog scan loads it through
`createNativeAreaModulePlatform`: `GetLoadInfo` (`10003230`) forwards to
`463880` and `GetSprite` (`10003260`) builds the Area. The loader accepts a
bundle prepared before the Kitchen packet existed; that bundle simply has no
Kitchen row.

**Construction (`10002310`).** `GetSprite` selector 0 allocates `0xcc0`
bytes and runs the constructor with a virtual base: vbtable `5e80`
(`-4`, `0xcb0`), reference head at `+cb4`, `DownloadArea::DownloadArea`
(`4afae0`), an inline DxSHandle at `+ca0` (the refrigerator hum), tables
`5d48` (root), `5d3c` (`+ae8`), `5d2c` (`+c18`) and `5d1c` (virtual base),
`+694 = 1`, and cleared sprite slots `+c6c..+c90` and hum state
`+c94/+c98/+c9c`. Selectors 1 to 4 return the secondary XDownload (`64a4`).

**Area slots.** The root table overrides only `+8` RunUpdate (`10002490`),
`+1c` RealFillOnce (`10002b00`), `+30` RealInitArea (`10002660`), `+8c`
InitTempAlpo (`10002dd0`), `+90` KillTempAlpo (`10003190`), `+e4`
(`10002430`, true) and `+f4` SetAdjRegion (`10002d20`). Everything else imports
the DownloadArea/Area/Host body the Family Room also inherits; notably `+e8`
is false, `+cc` and `+3c/+40` true, and `+134` is `CreateHostCharacter`
(never called: the Kitchen has no `+138`).

- **RealInitArea:** the DownloadArea body (`4b0060`, which calls `+f4`), four
  ledges (`[755,85,858,89]`, `[641,175,923,178]`, `[274,175,426,178]`,
  `[937,71,1024,76]`, all with flags 1,1) and, unless the shell is Dogz-only
  (`+278 == 1`), three Sprite_Lair with no art, initialized with
  `GetNewSessionID(1000)`, the Area library, a null path and 1-pixel
  rectangles at (237,352), (1007,352) and (1100,450), each moved into the
  Area through `+14`. Last it clears `+c98`, sets `+c9c = -9000` and rolls
  `+c94` true with `(rand>>2)%100 < 5`.
- **SetAdjRegion:** regions `+9c` `[224,173,984,188]`, `+d0`
  `[0,356,1024,768]` and `+2a4` `[769,97,814,155]`.
- **RealFillOnce (first visit):** mode 0 or 2 adds the Green Cat Food Bowl and
  Brown Water Bowl, mode 1 or 2 the Gray Dog Food Bowl and White Water Bowl,
  through Host `+20`. Each lands at a random point of the shell rectangle
  below `max(bottom - 250, horizon at its centre)` (`+bc`), deflated by 50;
  the x draw comes first. The second argument is unused.
- **InitTempAlpo (every entry):** five `Sprite_Cabn` cabinets (EXE class
  `4df240`, Kitchen tables `61c0/61b0/61a0`) with InitCabn ids 5000..5004,
  names "Kitchen_Cabinet A".."E", columns `[3,2,2,2,2]` and rows
  `[3,1,1,2,2]`; cabinet A (the refrigerator) uses the fridge sounds and gets
  `+2dc(1)`. Then two windows and two handles (Kitchen class `10001110`;
  handles also `+2e0(1)`) and the sink (`10001a10`, given both handles), each
  moved into the scene through `Oberon::MoveAlpoToHere`. KillTempAlpo deletes
  them through slot 0 on exit. The cabinet, window and sink bodies are ported
  in `native-kitchen-cabinet.js` and `native-kitchen-props.js`.
- **RunUpdate:** it sets Shell `+1`, runs `Area::RunUpdate`, and on every
  twentieth Shell tick (`+368 % 20`) drives the refrigerator hum. While
  `+c94` is set, a draw below 95, or a tick before `+c9c + 200`, keeps it on;
  the first time `+c98` has passed it plays sound `0xf1` looping (kept in
  `+ca0`); when it turns off it plays `0xf2` and stops `+ca0` if valid
  (`42eb80`, `48c810`). While off it starts with a draw below 25 (cabinet A's
  `+353c == 2`) or 2, after `+c9c + 500` or `+c9c + 3600` ticks, playing
  `0xf0` and setting `+c98 = tick + 50`, `+c9c = tick`. Sounds use
  `PlaySoundIndexMaybe` (`+130`) at volume 100 and pan -40.

**Shared routing.** `native-scene-area-tables.js` registers each added scene's
tables, and the DownloadArea paths that already accepted the Nursery accept
these tables too. `native-scene-area-virtuals.js` routes the scene's own
slots. Two production gaps showed up on the way and were closed:

- Host-to-Area casts on a pet's Host answer null for the cabinet and the
  window/sink Hosts (they are sprites, not Areas).
- A cabinet's fill or a bottle's mist loads a toy module and casts it from
  XDownload to ToySprite (`__RTDynamicCast`). Without a cast service, a toy
  class the port already knows casts to itself, as `Host::InitFillToyz`
  already did (Spray, Food and Treat Box dispensers).

Evidence: `tests/petz/test_native_kitchen_area.py` pins the module identity, the
Area bodies, the root table's own and inherited slots, the vbtable, the
rectangles, bowl names, hum constants and the InitTempAlpo order.
`tests/petz/native-kitchen-area.test.mjs` covers construction, GetSprite, the
ledges and lair gate, the overridden slots, FillOnce placement and the hum
timers. `tests/petz/native-kitchen-cabinet.test.mjs`,
`tests/petz/native-kitchen-props.test.mjs` and their Python evidence cover the
sprites. `tests/petz/check_browser_native_scene_travel.py` drives the production
page (see [testing](../testing/rooms-general.md#scene-module-travel)).

Opening a cabinet, turning a tap and opening a window work with real input
in both runtimes (see [testing](../testing/rooms-kitchen-and-family-room.md#kitchen-interaction)).

### Restoring saved Host contents

`native-host-saved-objects.js` implements complete Host::Load
`4c15d0..4c18ce`, including its 288-byte automatic frame, the 394-byte
row-reserve body `4c2530..4c26b9` and 50-byte row initialization
`4c27d0..4c2801`. It reads `Host <name>'s ListSize` and `AlpoInfo` through
native option storage. Each 0x2b4-byte row contains the module path, name,
selector, transient ID, rectangle and 37 adjectives. The loader creates the
actual toy, restores those fields in native order, initializes it, recursively
loads its own Host contents, then asks the parent Host to accept it. Saved
`Hole` rows instead follow the repeated Host-to-Area cast and Area hole factory.

Dispatch retains each live canonical table. Treat boxes and seed boxes use
their centering/clipping insertion bodies; Nest Bed uses its containment
geometry; cabinets choose an available cell; other verified toy/Area Hosts
use inherited insertion. An independent original-table census covers all
106 mapped toy modules: all inherit Host::Load, while their parent insertion
bodies have these class-specific differences. Unknown replacement tables
remain explicit boundaries.

A saved row contains no cabinet cell index. After initialization, the cabinet
uses the child's current center to choose the nearest empty cell, so a restored
Milk Bottle can move from its first-fill cell. The loader also checks each
saved transient toy ID against the live registry and allocates another ID on
collision. Preserving a particular cell or transient ID would change the
original behavior; pet saved identities are a separate system. Cabinet
insertion captures the child's center before enumerating its existing contents,
matching the original callback order.

When uniqueness changes a saved toy ID, initialization and recursive child
loading temporarily read options using that actor's saved name and signed ID.
The scope is specific to the actor and its embedded Host, ends before normal
parent admission, and unwinds on errors. OnceOnly reads the saved Host name
but writes the current one. Clock Physical, Carpet rolled, Picture
Physical/PictFile, Paint Color, Red Car Beep and Xmas decoration keys follow
this rule; destruction and later checkpoint writes retain live identities.
Room-prop construction and independent Tree/Coal/Carrot indexed namespaces
are unaffected. Both selected runtime regressions preserve nested rows and
keyed state with unique live IDs. Selected MAIN and WORKER extensions also
preserve current-key options, complete room/child rows and identities through
an actual checkpoint and page refresh. The separate public Kitchen Paint
stack also passes both runtimes through travel and refresh
([nested retirement](../testing/rooms-kitchen-and-family-room.md#kitchen-nested-inventory-retirement)). See [the correction](bugs/original/saved-toy-id-collision-loses-keyed-state.md)
and [bounded evidence](../testing/toys.md#saved-toy-id-collision-restoration).

The row vector owns only saved bytes. Native exceptions retire its allocation
and automatic frames without deleting already created children. A failed
payload read follows the original no-op diagnostic and normal cleanup. Final
free ownership is retired before that call, preventing duplicate cleanup if
it raises. Unsupported host contracts retain their reached failure state.

Tests: `tests/petz/native-host-saved-objects.test.mjs` covers
actual treat-box/seed-box/Nest Bed geometry and reference membership, nested
table replacement, live attribute reads, ID collision repair and failure
ownership. `tests/petz/test_native_host_saved_objects.py` pins the
complete bodies, single-state unwind table and child-call order.

The public [Kitchen inventory check](room-contents.md#kitchen-cabinet-stock-is-live-nested-content)
verifies all seven cabinet stock actors and saved cabinet/window/tap state
through exit and re-entry in both runtimes, including source-derived cell
selection and valid unique live IDs. Its `--relaunch` workflow also passes
normal zero-owner shutdown, exact stored bytes before fresh startup and the
same room inventory after reopening in both runtimes. Native startup resaves
cabinet positions with the original horizontal jitter. Tap options remain
keyed by transient actor ID: a different fresh Sink ID defaults off while the
old saved key remains intact. See the inventory for the exact byte/option
assertions. A separate empty-roster, Both-mode Kitchen check passes a public
Paint Can/Brush stack through cabinet retirement, re-entry and refresh in
both runtimes. The persistent-retirement marker preserves eligible nested toy
Hosts and the corrected Paint, Clock, Picture Frame, Carpet, Red Toy Car and
Xmas decoration current-ID options without changing deferred deletion order.
Other player-added/nested toy combinations remain unverified. `SpurtFromShelf` (`4a9950`) for a full cabinet remains an explicit
boundary.

### Snow decoration checkpoint metadata

A browser refresh has no native destructor phase. The live checkpoint saves
Coal Physical/Size and Carrot Physical/Orientation/Location alongside the
original Host rows, using the exact native option names and byte formats.
Coal metadata follows native Host-save order, recursively including each saved
child Host; it does not use actor-registry order. Durable counters are
`Current=0`, `Total=N`. Carrot cannot use a -1 total sentinel because its original
reader searches locations only while `i<Total`.

Confirmed Close normalizes the decoration counters only at the existing
controller-deleting call after native cleanup sets Shell `+2d=1`. Original
save gates and destructor writers then rebuild the generation. The option
transaction spans normalization, cleanup, joins and CRT callbacks and commits
last; failure restores the last durable options, not already-destroyed actors.
Cancel does not install this wrapper. Unvisited namespaces remain untouched;
partial initialized/uninitialized graphs and separately restored non-Area roots
are explicit unsupported boundaries rather than guessed metadata order.
Ordinary Snow exit deletes ground, lights, optional Smoke and the host, while
leaving decorated toys in the inactive Area, so that normal Go To path does not
create the rejected partial graph.

## A container's parent FixRects

When a toy enters or leaves a container, the container's Host `+28`/`+2c`
(AlpoSprite::AddAlpoExtraCode/RemAlpoExtraCode `4a7e00`, also the tail of the
Basket, Present, Paint Can, Case, Cabinet, Treat Box and Wagon overrides) casts
the container's own `+3b64` from Host to AlpoSprite. When the container stands
in a sprite, it calls that sprite's `+1ac` FixRects(1), then the container's own
`+4c`(1). Of the 612 AlpoSprite classes in Petz 5.exe and the Resource modules,
540 keep AlpoSprite::FixRects `4ad580` (a bare `RET 4`): ToySprite, the pets,
the Mouse, the cursor, the Circus Cannon and others. 72 have their own body:
Bask `493730`, Cloc `4961d0`, Hole `49be40`, Lair `49ce20`, PCan `49f010`,
Pict `49fa70`, Pres `4a14b0`, SBox `4a2a40`, TBox `4a4d50`, Adpt `4ddbb0`,
Cabn `4e0140`, Case `4e26c0`, CClo `4e61e0`, Door `4e7a10`, Hart `4e8b20`, the
Circus Wagon, Fire, Sink and Wanted Poster scene bodies, and the Treasure
Chest, Coal Bag, treat-box variants, Enchanted and Haunted Box, Goldfish Bowl,
Marble Vase, Music Box, Xmas boxes and tree, Blue Balloon, night lights and
Bird Feeder module bodies. The Petz 4 legacy modules (Vacuum and others) are
not installed and were not audited. Scene membership sends the parent call
through the same per-class route as `4a7f70`'s parent call (ToySceneMembership
`invokeGeometry`), which includes the Lair and the Heart.

## A Kitchen cabinet's child slots

Sprite_Cabn calls these virtual slots on the toys it holds and on a toy
dropped on it: MoveAlpoInside `4dfc00`, the GetHostList predicates (ToyzMatch
`+20`, Match `+68`), FixRects `4e0140`, Draw `4e05b0` and GetDropTest `4dfa90`.
The audit covers all 612 AlpoSprite classes in Petz 5.exe and the Resource
modules (RTTI vtables, module import thunks resolved;
`tests/petz/test_native_kitchen_cabinet_children.py`).

- **Slots with one body in every class:** `+68` `420c90` (byte `+1c8`),
  `+144` `4205b0` (byte `+365d`, can go in the Case), `+18c` `4206c0`
  (adjective `+3ac4+4n`), `+150` `4205e0` (byte `+365f`, which a Paint Can's
  drop test asks), `+28` `420c10` (draw rect `+140`), `+34` `48d490`
  (centre), `+210` `4a8620`, `+1f0` `4a9950` (SpurtFromShelf).
- **`+20` IsToy:** `4cfdb0` (true) for the 426 ToySprite classes, `4b2670`
  (false) for the other 186.
- **`+1a8` GetMoreRoom:** `4b2670` (false) for 579 classes. True
  (`4cfdb0`, or a module `mov al,1; ret`) for Sprite_Bask (Wicker Basket,
  Nest Bed), every Treat Box and Seed box (Sprite_TBox, Sprite_SBox), both Xmas
  boxes (Light Box `10002340`, Ornament Box `10001e10`), the Coal Bag
  (`10001c10`) and the Marble Vase (`10001200`). Sprite_PCan `49e300`: the can
  holds nothing. Sprite_Pres `4a0bd0`: the present is open (Host type 3).
  Sprite_Hole `49b9b0`.
- **`+1cc` PutStuffInShelf:** `4098f0` (RET), except Sprite_Bask `493560`,
  Sprite_Pres `4a10e0`, Sprite_Hole `49bfc0`, the Marble Vase `10001630` and
  the Xmas Tree `10002ce0`.
- **`+2cc` MoveAwayFrameTo:** ToySprite `4ebbe0` (AwayA plus the row depth),
  except Sprite_PCan `49eee0` (AwayA with a brush, AwayB without), Sprite_Pres
  `4a1980` (AwayA closed, AwayB open), Catnip Plant `10001370`, Flowers
  `10002cf0`, Enchanted Box `10001860` and Haunted Box `10001d60`. The Bacon
  Treat Box (`100014a0`, `10001a70`), Scarecrow Ragdoll (`10001530`) and Unicorn
  (`10001580`) copies are `4ebbe0` instruction for instruction. `+2d0`
  MoreAwayFrameTo is ToySprite `4ebc20` in every toy class.
- **`+2d4` DrawAwayFrameTo:** ToySprite `4ebd50`, except Sprite_Pict `4a0080`.
  That body draws the frame's away frame, fills a 33x25 rect centred on the
  frame with palette index 40 (port `+18`), then draws the picture (`+3d7c`)
  scaled into that rect (DrawBitmapScaled `436820`, no colour key, no flip).
- **Classes that are not toys:** the Bird Feeder's bird and the Haunted Box
  ghost have `420bb0` (`RET 0xc`) at `+2cc`/`+2d0` and `4ad580` at `+2d4`. They
  and Sprite_Hole cannot go into the Case, so they never reach a cabinet.
  The birds stay in the Family Room while the hung feeder does: when the
  player leaves, Area exit (`4af3c0`) asks them `+1b0` (AlpoSprite::FixSound
  `4098f0`) and `+10`/`+1c`/`+20` (XSprite `4b2670`, false), answered in
  `native-area-activation.js`.
- **Stacking:** the Host `+14` that MoveAlpoInside calls belongs either to a
  stored toy that takes the dropped one, or to the dropped toy taking a stored
  one. It is reached only for a class whose `+1a8` can answer true:
  Sprite_PCan `49e950`, Sprite_Pres `4a1050`, Sprite_TBox `4a4c90`, Sprite_SBox
  `4a29b0`, Sprite_Bask `493530`, the Xmas boxes (`10002520`, `10001ff0`), the
  Coal Bag (`10001e00`) and the Marble Vase (`10001550`).

The port routes the shared slots inline. For the class slots,
`nativeKitchenCabinetChildBody` gives each class's body, and the shared toy
route (`native-toy-update-virtuals.js`, which also answers `+2d0` with
`4ebc20` and `+150` with `4205e0`) reaches each class's own port. Each
stacking Host `+14` goes to its own MoveAlpoInside port. An earlier port's
cabinet answered `+1a8` only for a fixed list of kinds (see below). Picture
frames were drawn without their picture. A Surprise present, Paint Can, Catnip
Plant, Flowers or Enchanted/Haunted Box showed the generic AwayA row instead of
its own frame.

**The Circus Wagon shelves and the Case ask the same slots.**
Sprite_WagonShelves (Circus.env) makes the same vtable calls on its toys.
MoveAlpoInside `100018f0` asks `+34`, `+18c`, `+1a8` and a stacking Host `+14`
(twice), then the placed toy's `+2cc` and `+1cc`. FixRects `10001e30` asks
`+2cc`, and Draw asks `+2d4` (`10002122`). The Case FixRects `4e26c0` asks
`+2cc` of each toy in its Host. The audit above gives the bodies
(`tests/petz/test_native_kitchen_cabinet_children.py` also pins these call sites).
Both route the class slots through the cabinet's `classSlot`,
and the Wagon routes a stacking Host `+14` through the cabinet's `stackInside`.
In an earlier port:

- The Wagon answered `+1a8` true only for the treat and seed boxes, Sprite_Bask
  and the Coal Bag. It ran `+1cc` only for Sprite_Bask. It sent every `+2cc` to
  ToySprite `4ebbe0` and every `+2d4` to `4ebd50`. Its stacking Host `+14`
  reached only the Coal Bag, the treat and seed boxes and Sprite_Bask.
- The Case sent every toy's `+2cc` except the Flowers and the two boxes to
  `4ebbe0`.

So an empty Paint Can on a shelf showed AwayA instead of AwayB. A Paint Brush
released on the shelves took a free cell instead of going into an empty can
stored there. An Xmas Tree put on a shelf kept its ornaments out, and a Picture
Frame on a shelf was drawn without its picture.

The Case change has no visible effect in normal play. A toy put in the Case
becomes a catalog ID (MoveAlpoInside `4e2560` runs the toy's `+6c(1)`). A toy
taken out sits in the Case Host only while the Case hands it to the cursor
(`native-case-phases.js`: moveToArea into the Case Host, then into the Area).
Also, a new Paint Can holds its brush (AwayA) and a new Surprise is closed
(AwayA).

## Family Room WatchFire Execute

The Family Room's goal `familyRoom_watchFire` (class `0x4e92`, table RVA `6d04`) had its registration, clone, destructor and Filter (`1f80`) but no Execute, so the pet goal dispatcher threw `Native goal dispatch requires executeNativeGoalVirtual (id107, table0xNaN)` the first time the goal ran. `id107` is the goal registry index: 0..106 are the executable's goals and 107 is the first goal a room or toy module registers, which is this one when the Family Room is the first such module. The table printed as `NaN` because a module table is `{module, rva}` and has no executable address; the dispatcher's two "requires executeNative…Virtual" messages print such a table as `container:rva`. The goal is asked for when the player clicks the fireplace: the Fire lights (event 17) or goes out (event 18) and that event is pushed to every pet.

`native-family-room-behavior-registration.js` has the original Execute (`Family Room.env` table `+4`, `100027d0..10002941`), reached from one branch of `native-pet-goal-dispatch.js`. Status 0 sets token `+138`; a set `+28` (the fire went out) selects phase 2. Phase 0 publishes Plan 34 toward the goal's sprite with `-4`, the pet's `+3e04` and 1; phase 1 publishes Plan 53 with action 456, or 457 when two draws give below 1 and below 20; phase 2 calls `ResetStack(1, 5)` and publishes Plan 53 with action 489. Status 3 moves phase 0 to phase 1, clears the first goal token's status and runs the manager's `UpdateGoals`; any other phase finishes the goal. Status 4 finishes it. Execute never writes `+139`.

`tests/petz/native-family-room-watch-fire-execute.test.mjs` drives the dispatcher at index 107 through each branch; `tests/petz/test_native_family_room_watch_fire_filter.py` pins the Execute bytes, table slot, imports and the plan and action constants. The decompiled cache labels this module's functions 0x1000 too high, so the body was read from the file's bytes. Not checked in a browser: the pet's walk to the fire and actions 456, 457 and 489 on screen.

## Bugs

- [Saved toy ID collisions lose keyed state and nested contents](bugs/original/saved-toy-id-collision-loses-keyed-state.md) (original game): A restored toy whose ID is taken reads its saved options and nested contents under its new ID.
- [Leaving the Kitchen can discard a stored toy's nested contents](bugs/original/leaving-the-kitchen-discards-nested-contents.md) (original game): A toy stored in a cabinet loses its nested contents, such as a Paint Can's Brush, when the Kitchen is left.
- [An item in a Kitchen cabinet is drawn over the open door](bugs/original/cabinet-item-drawn-over-the-open-door.md) (original game): An item stored beside a cabinet's open door is drawn over the door's edge.
- [Kitchen windows leak their auxiliary handle filmstrips](bugs/original/kitchen-windows-leak-handle-filmstrips.md) (original game): Kitchen windows and tap handles leak two handle filmstrips at every visit.
- [Kitchen cabinet and window sounds used wrong output records](bugs/port/kitchen-sound-calls-used-wrong-records.md) (port): Two Kitchen sound calls got output records of the wrong place or size.
- [Detached pixels beside the restored Kitchen's open tap handles](bugs/port/restored-kitchen-tap-handle-specks.md) (port): The open-window handle variants included isolated gold pixels.
- [A toy entering a container inside another container stopped the game](bugs/port/toy-in-a-nested-container-stopped-the-game.md) (port): The parent FixRects call was routed only for a few classes.
- [Leaving the room while the Bird Feeder hangs stopped the game](bugs/port/leaving-the-room-while-the-feeder-hangs-stopped-the-game.md) (port): Area exit did not answer the slots it asks of the feeder's birds.
- [Snow decorations lost their metadata on a refresh](bugs/port/snow-decorations-lost-their-metadata.md) (port): Decoration metadata was not kept across a refresh.
- [Putting an item into a Kitchen cabinet stopped the game](bugs/port/putting-an-item-into-a-kitchen-cabinet-stopped-the-game.md) (port): The cabinet had no route for the GetMoreRoom of a present or a Paint Can.
- [A toy put into the fridge by hand stopped the game](bugs/port/fridge-drop-sound-stopped-the-game.md) (port): The fridge's drop sound got a stand-in for its sound handle.
- [A Paint Brush released over a Paint Can stopped the game](bugs/port/paint-brush-over-a-paint-can-stopped-the-game.md) (port): The shared toy route lacked the +150 slot.
- [A Coal Bag taken back out of a cabinet stopped the game](bugs/port/coal-bag-out-of-a-cabinet-stopped-the-game.md) (port): The shared toy route lacked the cabinet's FixRects.
- [A Paint Brush put into a Wicker Basket stopped the game](bugs/port/paint-brush-into-a-wicker-basket-stopped-the-game.md) (port): The Basket's inherited +68 had no dispatch.
- [A Paint Brush dropped on an empty cabinet cell stopped the game](bugs/port/paint-brush-on-an-empty-cabinet-cell-stopped-the-game.md) (port): The toy update dispatcher lacked the Hosts' +68.
- [A pet walking toward the Family Room scenery stopped the game](bugs/port/pet-walking-toward-family-room-scenery-stopped-the-game.md) (port): The locomotion dispatcher lacked the scenery's speed query.
