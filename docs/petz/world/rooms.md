# Rooms in general

[Documentation](../../README.md) | [World](README.md)

What every room answers to the engine, footprints, and small room-wide matters that do not belong to one room.

## Wild West pump base

Loose items collide with the stones and trough at the pump's base. Their
normal physics determine whether they rebound, slide or settle: balls retain
their bounce, while softer items lose more momentum. Pets and toys can still
pass behind the pump, and items being held can be moved freely. See
[pump base contact tests](../testing/rooms-circus-and-wild-west.md#wild-west-pump-base-toy-contact) for the
verified scope.

## Room-item owner retirement

Wild West's Tumbleweed room slot is cleared when its exact owning actor is
retired. The room's native cleanup deliberately leaves this temporary slot
alone, but the browser's Room items > Bring action reads it before replacing a
live tumbleweed. After offscreen retirement the old pointer could therefore
reach a freed allocation. Destruction clears only the matching raw token
before freeing the actor, without changing a newer replacement or another room
slot. Strict freed-pointer validation stays enabled.

The focused room-items and Tumbleweed components pass 25 tests. The regression
constructs and destroys the canonical toy, proves the old allocation is freed,
then invokes Bring. It also preserves a newer owner and an unrelated slot. The
pre-fix regression reaches the freed-pointer failure in Bring. This establishes
the owner lifecycle and browser command component, not a new public-gameplay run.
The correction concerns Reframed's room-item command and is not classified as an
original-game bug.

Salon Sponge and Towel references also clear on exact-owner destruction. A
Wicker Basket sent back to the Case retires its nested contents through Crib,
even when a contained tool cannot enter the Case directly. The Salon's borrowed
raw tool slots must therefore stop naming the retired child. A newer replacement
and the other tool slot are preserved; ordinary tool properties and Case refusal
are unchanged. See [nested container checks](../testing/salon-and-clothing.md#salon-tools-in-a-retired-container).

The Beach's Hermit Crab has the same nested-container retirement boundary.
Returning the Crab directly to the Case is still refused, but returning a basket
containing it follows the basket's native child destruction. The Beach clears
only its exact retired Crab pointer; newer owners and unrelated room fields stay
intact. See [Crab container checks](../testing/rooms-beach-south-seas-and-arabia.md#beach-crab-in-a-retired-container).

## What every room answers

The game has nineteen Area tables: the exe's Area, Crib and DownloadArea, and
one in each of the sixteen Area modules (the Adoption Center, the Family Room,
the Nursery, the Editor and twelve scenes). Each module's table holds, slot by
slot, either an import thunk to the exe's body or a body of the module's own.
`tests/petz/test_native_area_slot_matrix.py` reads the slots that toys, pets and the
Mouse ask of the current room:

| Slot | In the sixteen modules |
| --- | --- |
| +14 Host::MoveAlpoInside `4c1c60`, +20 Host::InitFillToyz `4c0a80` | the exe body in all |
| +a8 `4afe80`, +b0 `4ad510`, +b4 `4afc60`, +b8 `4b04e0`, +bc `4afd20`, +d0 Area::GetLairList `4ad550`, +e0 `4ad570`, +100 `4b0740`, +104 `4b0810`, +12c `4b0d70`, +130 `4b0dc0` | the exe body in all |
| +cc, is the room indoors | the exe's `4cfdb0` (true) in the Family Room and the Kitchen; an own constant elsewhere: true in the Nursery, Salon, Fantasy Castle and Haunted Mansion, false in the Adoption Center, the Editor's room, Arabia, AsianTemple, Back Yard, Beach, Circus, Snow Scene, South Seas and Wild West |
| +e4, cockroaches | the exe's `4b2670` (false) everywhere but the Kitchen (`10002430`, true) |
| +e8, mice | true in the Family Room, Back Yard, Arabia, AsianTemple and South Seas; the Editor's room answers whether it has a mouse hole (`1000b420`); false elsewhere |
| +f0 GetWorldBoundary | the exe's `4aeab0` in the Family Room, Fantasy Castle, Haunted Mansion, Kitchen, Nursery and Salon; a body that calls it and raises the top by 1,000 in the Adoption Center, the Editor's room, Arabia, AsianTemple, Back Yard, Beach, Circus, Snow Scene and South Seas; the Wild West's `100055f0` calls it, raises the top by 1,000 and moves each side another 200 out |
| +f8 SetHostCharacterInfo | an own body in Arabia, AsianTemple, Back Yard, Circus, Fantasy Castle, Snow Scene, South Seas and Wild West; Host's `4ad580` (`ret 4`) elsewhere |

A dispatcher in the port that answers one of the shared slots must therefore
know every Area.

Lairs, which +934 draws from: the Family Room has two, its mouse holes; the Kitchen three, of
which two are in view at 1,020 x 718; the Back Yard two and the Snow Scene two,
all off the screen; the Editor's room one, off the screen; the other rooms
none. +934 refuses a Lair whose floor point is outside the view, so outside the
Family Room the bait is only ever placed in the Kitchen; in the Back Yard the
plan fails at its first phase and the goal ends.

**The world boundary (+f0).** Area::GetWorldBoundary (`4aeab0`) copies the
window's client rectangle from the shell globals (+2ac) and moves every edge
200 further out. Six Area modules keep it, nine call it and raise the top by
another 1,000, and the Wild West's body calls it, raises the top by 1,000 and
moves each side another 200 out. For a client rectangle of 1,020 x 718 the
answers are (-200, -200, 1220, 918), (-200, -1200, 1220, 918) and, in the Wild
West, (-400, -1200, 1420, 918). `tests/petz/test_native_area_slot_matrix.py` runs
each body from its bytes.

Three callers ask the current room:

- AlpoSprite::ClipToPlaypen (`4a83a0`), which ends every SetDrawPt and
  SetDrawRect of a sprite. A sprite that clips (+160) and is hosted by an Area
  has its rectangle moved back inside the boundary, right and bottom edges
  first, then left and top. The Case, and any sprite while no room is current,
  is held to the client rectangle itself. This is what keeps toys and pets in
  the world, and it is the only limit above the window: a Tennis Ball thrown
  straight up as hard as a 1,020 x 718 window allows rises 741 above its top
  out of doors, and in a room with the base rectangle it is held 200 above
  the top until it falls.
- The Red Toy Car's update (Red Toy Car.toy `10001750`) moves the driving car
  back inside the boundary's sides and bottom.
- A toy's physics update (Alpo::DoPhysics `4a9ac0`) asks too. In the decompiled
  function the answer's stack slot is written again (the friction value, then
  the client rectangle 100 further out) and the answer is not read; a flying
  toy turns 100 beyond the window's sides in every room. The port keeps the
  call and the unused answer.

In the port `web/petz/native-area-world-boundary.js` is the one place that answers
+f0: `base()` is `4aeab0`, and `invoke()` gives each Area the answer of its own
body. The toy dispatcher (`native-alpo-physics-area.js`), the playpen clip
(`native-alpo-draw-point.js`) and the scenes' own virtual dispatcher
(`native-scene-area-virtuals.js`, with the Circus and Snow Scene lifecycles)
ask it. The Wild West's body is `boundary()` in
`native-wild-west-area-lifecycle.js`, with its 4-byte frame; it calls `base()`
directly, as the original calls its import of `4aeab0`, so no dispatcher is
entered twice. Before this the toy dispatcher and the clip each computed the
rectangle themselves and gave the Wild West the base one: a Tennis Ball thrown
straight up there stopped 200 above the window and stayed at that line for 16
updates, and no sprite could be further than 200 beyond a side.
Checks: [rooms: the world boundary](../testing/rooms-general.md#rooms-the-world-boundary).

The same pass over the Area dispatchers routed, with no stop reproduced: the
Mouse's Lair list and its +e4/+e8 for the Adoption Center
(`native-mouse-target.js`, `native-mouse-activity.js`), the legacy Snow Globe's
+cc for the Adoption Center and the Editor's room (it answered true),
+14 and +20 for the Editor's room (`native-host-toy-initialization.js`,
`native-mini-game-prize.js`), +12c/+130 for the Editor's room
(`native-download-area-sound.js`) and +f8 for every room without a body of
its own (`native-plan-go-to-sprite.js`). The pass covers the dispatchers
that name Areas by the port's table predicates; what it left is in
[reported bugs](https://github.com/PetzReframed/Reframed/issues/24).
Checks: [rooms: the lure-mouse goal and the Flowers toy](../testing/rooms-general.md#rooms-the-lure-mouse-goal-and-the-flowers-toy).

## Footprints in the native world

`native-footprint.js` implements FootSprite construction `4e8140`, initialization
`4e8220`, Host update `4e8360`, and inherited deleting destructor `4eadc0`.
DownloadArea footsteps create real shared actors with unique IDs, load the
original `FootA` Filmstrip, register them, and move them into the owning Area.
They retain the original depth offset, disabled interaction flags, stack-end
removal condition, reference ownership, and deferred world destruction.
The prepared common-resource packet includes the five original `FOOT_C1`,
`FOOT_D1`, `FOOT_G1`, `FOOT_S1`, and `FOOT_W1` SPR resources with exact hashes.

Six focused tests cover construction, callback capture, native exception
ownership, completion, and actual destructor/reference cleanup. Source checks
pin the complete bodies, inherited virtuals, strings, and virtual-base offsets.
The writable test male cat browser integration completes 500 world updates, including
footprint creation, with networking disabled. It saves 59,148 bytes, reloads
fresh native owners, disposes the actor, and checks allocation-failure recovery
and retry. The run publishes 1,083 frames and plays 357 audio buffers; those counts
are fixture observations, not gameplay timing guarantees. The original save
remains unchanged. Sustained gameplay and main-page save integration remain
separate completion requirements.

## The tips Banner

The Banner (`66a240`) is a sprite of the current Area: it joins the Area and runs its history, cycle selection,
text fitting and drawing with the converted Windows GDI profiles. Its routines are history `4b4310`, eligibility
`4b47f0`, bitmap loading `4b4ae0`, update `4b4660`, text fitting `4b48f0` and drawing `4b4c50`; the port keeps the
bottom 35-pixel strip, the exact-case Fullscreen offset, the original sizing thresholds and the depth. A petting
message is a 144-DWORD copy into the Banner at state-52 entry; a later Brush pickup may replace that pending
message with its grooming tip. The original-resource test that takes a carried Brush from a pet checks that copy
on the real Banner. The option that shows or hides the Banner is described in
[General Options](../interface/options-windows.md#options-general-options).

## Bugs

- [Circus machine background patches](bugs/port/circus-machine-background-patches.md): Pump and dial frames carried old tent and floor pixels over the wider room painting.

- [Area backdrop allocations survive scene reload and destruction](bugs/original/area-backdrops-are-never-released.md) (original game): A room's day, night and dusk backdrops are never released.
- [Removing an absent ledge corrupts the room list](bugs/original/removing-an-absent-ledge-corrupts-the-list.md) (original game): Removing a ledge that is not in the room damages the ledge list.
- [Wild West pump pushes passing pets down to its base](bugs/original/wild-west-pump-pushes-pets-down.md) (original game): The floor map under the pump pulls a passing pet down by up to 174 pixels.
- [A press on the Wild West pump handle also presses the Case behind it](bugs/original/pump-handle-press-also-presses-the-case.md) (original game): The pump handle does not claim the pointer, so a press also reaches the Case.
- [A Flowers toy outside the Family Room stopped the game](bugs/port/flowers-toy-outside-the-family-room-stopped-the-game.md) (port): The flower's room query and butterfly cast were answered for a few rooms only.
- [A cat's lureMouse goal outside the Family Room stopped the game](../pets/bugs/port/lure-mouse-goal-outside-the-family-room-stopped-the-game.md) (port): The lure-mouse helpers knew only a few rooms.
