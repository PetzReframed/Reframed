# Toy modules

[Documentation](../../README.md) | [World](README.md)

A native analysis of the original `.toy` modules: how a module is built, how toys are spawned at run time, garments, the reconstruction order, Cleanup slots, the toy soak and the limits of what was verified.

This is a native analysis of the 157 `.toy` modules under `Resource\Toyz` in the
supplied installation. It groups them by the sprite class they reuse, so that
toys with shared code can share one port implementation, and it orders that
work for the rest of the game. The PE files were read as bytes only; no toy code
was run. The per-toy table is
[`data/sprites/toy-families.tsv`](../../data/sprites/toy-families.tsv). Class-level
detail (parents, changed slots, exported members) is in the existing
[engine-base table](../../data/sprites/engine-bases.tsv).

## How a toy module is built

- **Exports:** every toy exports the same four functions: `GetDLLVersion` (1),
  `GetFilmstrip` (2), `GetLoadInfo` (3) and `GetSprite` (4).
- **Code:** the module's own `.text` is small. 2,736 to 3,700 bytes is the
  common boilerplate: exports, the inline `GetSprite` constructor and the
  module-local vtables. Larger modules add class code of their own.
- **Imports:** each module imports 214 to 293 functions from `Petz 5.exe` by
  ordinal (pefile shows that import as `*invalid*`, since it has no name table),
  plus `MSVCRT`, `KERNEL32`, and sometimes `USER32`/`WINMM`.
- **Classes:** each module's vtables reuse a **family class whose code lives in
  the executable**. For example, a food bowl's sprite is an EXE `Sprite_Bowl`
  (root vtable `0x5ac7a8`) with a module-specific table copy. The port's existing
  toys follow this pattern: `native-family-room-toy-construction.js` maps
  each module's table RVAs to the EXE family tables, such as Pillow `0x5b1d20`.
- **Resources:** every module has SPR, TXT and types 6 and 10; 117 have WAV
  resources, a few carry SCP/BDT/BHD/LNZ (animated or 3D toys), and one has a
  BMP. Treat boxes carry three SPR/TXT pairs (box plus treat), bowls two.

Reconstructing a family therefore means recovering the EXE class once and
registering each module's tables against it. Only toys with large modules need
module-specific code.

## Runtime toy spawning

Some behaviour creates a toy while the game runs instead of taking one from
the room. The original builds the path `\Resource\Toyz\<name>.toy`, loads it
through DownloadInfo::Load (`463600`, type 2, selector 0), calls the module's
`GetSprite` and casts the result from `XDownload` to `ToySprite`.
[`native-toy-spawn.js`](../../../web/petz/native-toy-spawn.js)
does the same through the existing download loader and starter-toy module
platform. Two callers use it:

- **switchSprite descriptor `+10` (`56c6a0`):** spawns `Bone.toy`, or
  `Stick.toy` when the descriptor's `+18` is 29. The new toy runs InitToy
  `+2d8(1, 0)` and is deleted if its adjective 8 is 100. Otherwise it is added
  to the current area (`4cdec0`), attached to mouth ball 3 through the pet's
  `+394`, and the toy's own `+274(pet)` runs.
- **The Hair Ball branch of States 1 and 12 (action 411, event 3; `5048fe`,
  `528186`):** see [Native gameplay and actor runtime](../engine/README.md).

Both callers run inside a pet's update, so their `world` is the breed module's
scoped world (the `registerStartupProvider` Proxy), not the application world.
The Filmstrip process cache (`662120`) is published on the initialized world as
a non-enumerable property, so a toy spawned there loads its `.spr` and
`_Away.spr` through the same cache. Before this, a Hair Ball coughed up by a
male cat during play stopped the page with "Native filmstrip loading requires
explicit process cache initialization"; a dog's switchSprite Bone or Stick
would have stopped it the same way. `native-toy-spawn.test.mjs` spawns Fish
Bone, Hair Ball and Stick through such a Proxy, and
`native-filmstrip-loading.test.mjs` checks Proxy and `Object.create` wrappers.

Every module in the starter-toy packet can be spawned this way. Most need no
class code beyond an existing layout:

| Module | Reuses | Differences from that module | Port construction |
| --- | --- | --- | --- |
| Fish Bone | Bone's `GetSprite` RVAs and its `Sprite_Bone` tables | the scalar destructor, `+2a8` (Fish Bone keeps the base `4a8ce0`), and the static name `Bone_F1` that its byte-identical `+2e4` passes to Init3D | `bone` layout; Init3D loads the module's own `BONE_F1` LnZ, BHD, BDT and script |
| Hair Ball | Rubber Star Ball's `GetSprite` RVAs and `Sprite_Ball` tables | the scalar destructor, a module `+2a8`, and its own `+2e4` property rows (adjective 7 is 17) | `star` layout with Hair Ball's property rows |
| Tennis, Jingle, Soccer, Rubber Duo and both Circus balls | Rubber Star Ball's `GetSprite` RVAs and `Sprite_Ball` tables | the scalar destructor, `+2a8` and their own `+2e4` rows. Rubber Duo's root table is identical to Rubber Star's; only three row constants differ | `star` layout with each module's property rows |
| Stick, Driftwood | their own EXE class `Sprite_Stic` (`4a3c90`) | Driftwood has Stick's `.text` byte for byte; only its static name `Stic_D1` differs | `stick` layout (see below) |
| Tug Toy | its own EXE class `Sprite_Tugs` (`4a5a00`) | - | `tug` layout (see below) |
| Chewy Sneaker, Leprechaun, Wool Chew Doll | the EXE class `Sprite_Chew` (`495910`) with the same table RVAs | the scalar destructor, `+2a8` and `+2e4` | `chew` layout (see below) |
| Green and Yellow Flying Disk | the EXE class `Sprite_Toss` (`4a5060`) | identical code except adjective 6 (3 for green, 4 for yellow) | `toss` layout (see below) |
| Beach Ball | `Sprite_Ball` (`492c10`) with Yarn Ball's table RVAs but its own size | the destructor, `+19c`, `+2a8`, `+2e4` and Host `+8` RunUpdate | `beach` layout (see below) |
| Scarecrow Ragdoll, Unicorn | the EXE class `Sprite_Chew` (`495910`) with their own table RVAs | the destructor and eight bodies: `+40`, `+198`, `+19c`, `+200`, `+2a8`, `+2cc`, `+2e0` and `+2e4` | `ragdoll` layout (see below) |
| Catz, Dogz and Parrot Plush | the EXE class `Sprite_Chew` (`495910`) with larger layouts of their own | the destructor, `+1ec`, `+274`, `+2a8`, `+2e4` and Host `+8`, plus a module goal, plan and (Catz) state | `plush` layout (see [The plush toys](toys-in-the-port.md#the-plush-toys)) |

All of these modules are transported with all of their data resources in the
starter-toy packet, so the catalog scan lists them as well. The shared
`Petz 5 Rez.dll` rows include the `STIC` and `TUGS` 3D resources and the
`PURP` texture that the Stick LnZ names.

`Sprite_Stic` and `Sprite_Tugs` are `ToySprite3D` classes like Bone:

- **Stick (`4a3c90`):** Bone's constructor with Stick's tables, mouth ball 0
  (`3c68`) and `3c6c = 6`. Overrides: `+324` returns −96 (`4a3d70`); `+328` and
  `+32c` (`4a3d80`) return `rand % 17 − 8` when their flag argument is set, and
  otherwise behave like Bone's. `+2e4` (`10001110`) sets adjectives 2 = 29,
  6 = 9, 7 = 12 and 10 = 40, draws 8, 9, 11, 19, 20, 26 and 34, and finally
  sets 22 = 30.
- **Tug Toy (`4a5a00`):** the Edible constructor, then its own tail: mouth ball
  13, `3c6c = 16`, byte `3c70 = 1`, `3c74 = 100`, `3c78 = −64`, `3c8c = 64`,
  byte `2d38 = 1`, and zero for the other Edible counters. Its rotation getters
  are `ToySprite3D`'s. `+2e4` sets adjectives 2 = 35, 6 = 2 and 7 = 9 and
  draws seven rows, including adjective 10 as `rand % 5 + 28`.

### Sprite_Chew, Sprite_Toss and the Beach Ball

These three families reuse the generic `ToySprite` path of the standard balls,
so they register through the ball kind registry with the kinds `chew`, `toss`
and `beach`.
[`native-adoption-ball-construction.js`](../../../web/petz/native-adoption-ball-construction.js)
builds the layouts.
[`native-toy-class-overrides.js`](../../../web/petz/native-toy-class-overrides.js)
holds the class and module bodies. The spawn dispatcher and the Host update
phases route to them.

| Layout | Size | Reference head | Constructor tail |
| --- | --- | --- | --- |
| `chew` | `0x3c74` | `0x3c68` | `Sprite_Chew` tables, flags `365c`–`3660`, `366c = 5` |
| `toss` | `0x3ccc` | `0x3cc0` | `Sprite_Toss` tables and flags. It leaves `366c` alone, zeroes `3c68`–`3c78` and byte `3c7c`, and copies an empty group name to `3c7d` |
| `beach` | `0x3c84` | `0x3c78` | the `Sprite_Ball` tail (byte `3c68 = 1`), then `GetSprite` zeroes `3c70` and `3c74` |

**Sprite_Chew** differs from `ToySprite` only in `SetUsed` (`+274`,
`495aa0`). Once the current filmstrip sequence has ended, it queues `UsedA` and
plays foley 5. Its Host update is the plain `ToySprite` RunUpdate (`58bd00`):
the Alpo update, then `+1f8`.

**Sprite_Toss** (flying disks) has three bodies of its own:

- **RunClicksDropped** (`+19c`, `4a5720`): below speed 30 the disk is simply
  dropped through `ToySprite` (`4ebb50`). Otherwise it is thrown:
  - Clipping and physics are switched off.
  - The number of screen passes is `min((distance − 30) / 25, 7) + 1`, where
    the distance is the last mouse step (shell `+2f8`/`+300`).
  - Speed becomes `passes × 2 + 20`.
  - The flying group is chosen, and pets receive event 5 through `4cefd0`.
- **SetFlyingLoop** (`+2ec`, `4a5890`): copies `UsedB` to `3c7d`. When the
  argument is false, a 1-in-4 roll copies `UsedA` instead.
- **RunUpdate** (Host `+8`, `4a5240`), which does nothing while the disk is
  physical:
  1. Each update moves the disk along its direction through `SmoothPolarOffset`
     (`4ac660`, also ported), then adds a clamped vertical wobble from
     `rand % 3`.
  2. The first update plays foley 6 and notifies pets with event 5.
  3. When the disk's draw rectangle leaves the screen, it re-enters from the
     side it left, heading back, at a random height in the middle half of the
     screen.
  4. On the last pass it lands. It sets byte `3c7c`, rolls a short distance,
     and moves at least 100 pixels below the area floor (`+bc`) if it would be
     above it.
  5. When the landing roll ends, it plays `DroppedA`/`RestingA` and becomes
     physical again.

**Beach Ball** keeps `Sprite_Ball`'s class but replaces three bodies:

- **Release** (`+19c`, `10001610`): sets adjective 10 to 10, or to 20 at
  speed 20 or above. It then stores the speed level (0 at speed 1 or below,
  1 up to speed 10, 2 above that) in `3c70` and the direction sector in
  `3c74`, and calls `ToySprite` release.
- **RunUpdate** (Host `+8`, `100013f0`): steps the level toward the current
  speed's level and pushes the group `table[level + sector × 2]` from the
  module table at `10004140`. At level 0 it pushes `RestingA` five times.
- **Sector clamp:** the module computes the sector as
  `max(ftol((π + direction) × 2 / π), 3)`. See
  [the Beach Ball quirk](bugs/original/beach-ball-only-rolls-one-way.md).

**Property rows** (`+2e4`, in call order; `r%n` is `rand % n`):

| Module | Constants | Random rows |
| --- | --- | --- |
| Chewy Sneaker | 2 = 7, 6 = 3, 7 = 10 | 8, 9: r%11+35; 10: r%5+50; 11: r%11+65; 19: r%11+90; 23, 24: r%11+35; 26: r%11+20 |
| Leprechaun | 2 = 7, 6 = 3, 7 = 9 | as Chewy Sneaker, except 10: r%5+60; 23: r%11+15; 26: r%11+30 |
| Wool Chew Doll | 2 = 7, 6 = 0, 7 = 10 | as Chewy Sneaker, except 10: r%5+28; 23: r%11+15; 26: r%11+15 |
| Flying Disks | 2 = 34, 6 = 3 (green) or 4 (yellow), 7 = 8 | 8: r%11+40; 9: r%11+75; 10: r%5+18; 19: r%11+55; 25: r%11+90; 26: r%11+35; 34: r%11+90 |
| Scarecrow Ragdoll, Unicorn | as Leprechaun (`100012e0`) | as Leprechaun |
| Beach Ball | 2 = 1, 6 = 0, 7 = 8, 8 = 100, then 10 = 10 after row 9, and 21 = 30 last | 9: r%11+15; 19, 23: r%11+45; 25, 26, 27, 35: r%11+90 |

Module sounds (`+2a8`) are in
[`native-toy-module-event-sound.js`](../../../web/petz/native-toy-module-event-sound.js).
Each one plays from the toy's own sound list through `+2a4(out, id, 0, 100, 0, 0)`
and passes other events to the shared Alpo foley (`4a8ce0`):

| Module | Events and sound |
| --- | --- |
| Milk Bottle | 0: `rand % 3`; 1 and 4: surface sound, then `rand % 3 + 3`; 5: sound 6 |
| Bone | 2: `rand % 13` |
| Rubber Star, Tennis, Rubber Duo | 1 and 4: surface sound, then sound 0 |
| Hair Ball | 0: `rand % 2 + 2`; 1 and 4: surface sound, then `rand % 2` |
| Jingle Ball | 1: surface sound, then `rand % 4 + 2`; 5: `rand % 4 + 2`; 4: `rand % 2` |
| Soccer Ball | 0 and 2: `rand % 2`; 1 and 4: surface sound, then `rand % 2 + 2` |
| Stick, Driftwood | 0: `rand % 4 + 4`; 1 and 4: surface sound, then `rand % 4` only on an area cell of type 3 or above speed 10 |
| Tug Toy | 1: surface sound, then sound 0 |
| Beach Ball | as Soccer Ball (the same instructions at `100016d0`) |
| Chewy Sneaker | 0: `rand % 2 + 2`; 1 and 5: `rand % 2` (no surface sound) |
| Leprechaun | 0 and 5: `rand % 8` |
| Wool Chew Doll | 0 and 5: `rand % 2` |
| Flying Disks | 0: sound 3; 6 (thrown): `rand % 2 + 4`; 1: surface sound, then `rand % 3` only on an area cell of type 3 |
| Scarecrow Ragdoll | 0: sound 0; 1 and 4: surface sound, then sound 1; 2 and 5: sound 2 |
| Unicorn | 0 and 2: `rand % 2 + 1`; 1 and 4: surface sound, then sound 0 |
| Fish Bone, Yarn Ball, both Circus balls | none (the shared foley) |

### Scarecrow Ragdoll and Unicorn

Both modules come from the newer SDK. `GetSprite` (`10001760` and `100017a0`)
allocates `0x3c74` bytes, runs the `Sprite_Chew` constructor (`495910`) and
installs the module tables `0x350c`/`0x34d8`/`0x34c8`/`0x34b8`. The
port registers them as the `ragdoll` kind on the chew layout (reference head
`3c68`). Their Host table is `Sprite_Chew`'s, so phase 8 is `ToySprite`
`58bd00`, and `+274` is `Sprite_Chew` SetUsed (`495aa0`).
[`native-toy-ragdoll.js`](../../../web/petz/native-toy-ragdoll.js)
holds the module bodies. The two modules' code is the same apart from their
strings and the following differences:

| Slot | Scarecrow Ragdoll | Unicorn |
| --- | --- | --- |
| `+40` set hold point | `10001880`, Spider Snacks' bytes: reads `+28`, moves the rectangle through `+2c` (`4a8040`), then `+4c(1)` | `100018c0` writes `+140`..`+14c` itself, then `+4c(1)`; no `+2c`, so no moved flag, grab-rectangle clear or `+208` |
| `+198` grab (`10001410`) | Alpo pickup `4a76f0`, then `ToySprite` `4ebad0`'s tail with `ScarecrowGrabbedStill` | the same with `unicornGrabstill` |
| `+19c` drop | Alpo release `4a7720`, then `Reset(0)`, `ScarecrowDropAnim` and `ScarecrowRestingStill`; `+208` when not animated | the same, but after `Reset(0)` `rand2(0, 1)` picks `unicornDropanim`/`unicornReststill` (non-zero) or `unicornDropBanim`/`unicornRestBstill` |
| `+200` removal | `ToySprite` `4ebe10` with `ScarecrowGrabbedStill`/`ScarecrowRestingStill` as defaults | the held branch uses `unicornGrabstill`; the original unheld branch resets `+3c24` and pushes `AwayA` on Case filmstrip `+3c60`; Reframed also queues `unicornReststill` on the main strip to correct invisible room admission ([fix](bugs/original/unicorn-enters-a-room-without-geometry.md)) |
| `+2e0` resources (`10001110`) | `InitToyResources` with the fixed name `Chew_R1` and module filmstrip tables `100034a0`/`1000347c` | the same with `Chew_U1` |

`+2cc` (`10001530`/`10001580`) is `ToySprite` `4ebbe0` instruction for
instruction, so the Case placement path serves it unchanged. `+2a8` and `+2e4`
are in the tables below. The `+40` body is reached through the light-frame host
(the Alpo grab path), the toy update dispatcher and the class dispatcher. `+200`
is reached through the scene-removal path (`removedBall`).

Boundaries:
- Any toy outside the starter-toy packet, such as the Haunted Box or Music
  Box, calls `spawnUnknownNativeToy`. It is not allowed to fall through to the
  "not in catalog" null that an unmounted module would produce.
- Spawned-toy virtuals other than InitToy, `+18c`, `+34`, `+38`, `+220`,
  `+274`, `+27c`, `+298`, the sound slots `+2a4`/`+2a8`/`+2ac` and the destructor
  reach `invokeUnknownNativeSpawnedToyVirtual`. The class bodies above
  (Chew `+274`, Toss `+19c`/`+2ec`, Beach Ball `+19c` and the ragdoll
  bodies) take precedence for their kinds.
- `+19c` for the standard balls and Yarn Ball is `ToySprite` release `4ebb50`
  in every module, and the spawn dispatcher routes it there. An unanimated
  release reaches `+208` (`4a83a0`), which the dispatcher also routes.
- The module `+2a8` bodies are reached through the spawn dispatcher only. The
  ball update path (`native-toy-update-virtuals.js`) still hands `+2a8` for
  starter toys and balls to `invokeUnknownNativeToyUpdateVirtual`.
- Not ported: the `+2b0` pickup offsets of Bone (`4946b0`), Stick (`4a3e60`) and
  Tug Toy (`4a5bd0`), and Stick's `+334` hold point (`4a3df0`). No recovered
  caller reaches them yet.

## Garments (clothing modules)

The 187 `.clo` modules in `\Resource\Clothes` are toys of two EXE classes,
both behind a `Clot` base (`+0` table `5ad8e4`: `InitClot` `4968d0`,
`DropOnPet` `496960`): `Sprite_Clot_Flat` (102 modules, a ToySprite,
object `0x3c94`) and `Sprite_Clot_More` (85, a ToySprite3D, object `0x3cd4`).
The sprite is at `+0x20`; `GetSprite` returns it. Every module overrides
`InitToyExtraCode` (`+2e4`, adjectives with its own CRT `rand`), 16 Flat
modules also `GetHoldMagic`, and five More modules (Black Cap, Blue Baseball
Cap, White Fedora, Pink Bow, Wedding Veil) their resting rotation. Each
module carries its `CLZ` clothing text, its strip and its `_Away` thumbnail
(for example `CLOT_SWEATERRED` and `CLOT_SWEATERRED_AWAY`); a More garment
lies on the floor as a one-ball "Clothes" model wearing its Dog version. The
player takes them from the Salon's closet; see
[The clothes closet](salon-and-clothes-closet.md#the-clothes-closet).

The closet offers the 180 modules whose catalog row has bit 2 of `+314`. The
other seven (Cowboy Boots WestHost, both SouthHost Epaulets, Jones Hat
ArabHost, Sherrif Star WestHost, Sox Dark CircHost and Sweater Pink SnowHost)
carry no strip or thumbnail and only dress scene hosts. The published bundle
carries all 187 and the nine earlier-game garments (see
[Earlier-game garments](#earlier-game-garments)).
`native-garment-factory.js` describes each module by its exact bytes:
- its class and filmstrip name;
- InitToyExtraCode adjectives 6 (-1 to 10) and 7 (-1, 8, 10 or 13);
- the 16 Flat modules' own GetHoldMagic (50,50);
- the five More modules' own resting rotations: X `+31c` for Pink Bow 24 and
  Wedding Veil -16; Y `+320` for Black Cap and White Fedora 32, Blue Baseball
  Cap -32 and Wedding Veil -16. `+328`/`+32c` return them;
- the Wedding Veil's module tables, which sit 0x10 lower than the other More
  modules'.

### Earlier-game garments

Nine imported garments from earlier games are published, each running as an
explicit compatible Petz 5 owner of its class (`NATIVE_LEGACY_GARMENT_MODULES`).
- **Petz 4 (six modules, ordinals resolved against `Petz 4.exe`):** Elf Pants,
  Elf Sweater, Winter Pants and Winter Sweater are Flat (`0x3c9c`); Elf Hat and
  Winter Earmuffs are More (`0x3cdc`). Their own slots are the destructor,
  GetHoldMagic `+208` returning 300,300 (Petz 5 `+204`), and InitToyExtraCode
  `+2e8` (Petz 5 `+2e4`).
- **Petz 3 (three modules, names resolved against `Petz 3.exe`):** Bunny
  Sweater (`0x3b84`) and the Desert and Jungle Camouflage Sweaters (the module
  allocates `0x3c84`). Their own slots are the destructor and InitToyExtraCode
  `+2dc`.
- **IDs:** 15191 to 15197 and 16049 to 16051. None collide with the stock
  15000 to 15190, so no ID adapter is needed.
- **Class bodies:** Capstone comparisons show the Petz 3 and Petz 4 InitClot,
  InitToy, RunClicksDropped, GetHoldMagic and GetFreeBallToAttachTo equal
  Petz 5's under an explicit field and slot translation. DropOnPet differs:
  Petz 5 adds the in-front-of-the-Case test, and the port uses Petz 5's.
- **Art:** each carries its FLH/FLM strips, also as derived SPR. The Elf and
  Winter garments name four loose `\Resource\Downloaded_Textures` bitmaps, and
  the bundle carries all five there.

So a legacy garment is put on, taken off and saved by Petz 5's own bodies. The
closet lists all nine. Evidence: `tests/petz/test_native_legacy_garments.py`;
acceptance is in [Dressing in the Salon](../testing/salon-and-clothing.md#dressing-in-the-salon).

## Reconstruction order

1. **Feeding:**
   - `Sprite_Bowl`, with the seven food and water bowls.
   - `Sprite_TBox`/`Sprite_Trea` for all eleven treat boxes, and
     `Sprite_Food`/`Sprite_Crum` (Cheese) and `Sprite_HotC`/`SpriteDrinkable`
     (mugs). The Milk Bottle's suckle is connected and observed live; see
     [The Milk Bottle and suckling](toys-in-the-port.md#the-milk-bottle-and-suckling).
   - This unblocks Plan 24 `eatDrinkFromBowl`, State 37 `eat` and State 36. It
     is also a prerequisite for the
     [food-bowl bug fix](../pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md).
2. **Toys already reached by recovered goals and plans:**
   - Done: `Sprite_Stic` (Stick, Driftwood), `Sprite_Tugs` (Tug Toy) and the
     standard `Sprite_Ball` modules.
   - Done: the Beach Ball, `Sprite_Toss` (both flying disks) and the three
     simple `Sprite_Chew` modules (Chewy Sneaker, Leprechaun, Wool Chew Doll).
   - Done: Scarecrow Ragdoll and Unicorn (see above).
   - Done: the Catz, Dogz and Parrot Plush with their goals, plans and the
     Catz state. See [The plush toys](toys-in-the-port.md#the-plush-toys).
   - Done: `Sprite_Shel` (15 shells and gems, a single override) for hoard
     and bury (see
     [Arabia](arabia.md#arabia-1)).
3. **Cheap broad coverage:** Mist, Fthr, Bttl, Brus, Post, Hoop, Crpt, Stol,
   FBug and Balloon each override six bodies or fewer. Done: Mist with
   `Sprite_Spra` for all four spray bottles. All done.
4. **Larger EXE families:** Pict, Bask, Cloc, SBox (seed boxes). Done: SBox
   with `Sprite_Seed` for all six original seed boxes; the flower variants pass planting, watering and browser restoration checks. Pict, Bask and Cloc are done too.
5. **Single-module toys with their own code:**
   - The Sled's goal, plan and riding state are ported; a cat chose and
     completed a ride in the Snow Scene after the player dropped the Sled
     near him (in Node,
     [Sled](toy-interactions.md#sled-goal-plan-and-riding-state)). Snowballz has bounded coverage
     [above](toy-families.md#snowballz). The Music Box is constructed
     (see [The Music Box in the port](toys-in-the-port.md#the-music-box-in-the-port)) and the
     Haunted Box, the Enchanted Box's class with its ghosts (see
     [The Haunted Box](mini-games.md#the-haunted-box)).
   - Then the animated or 3D toys.

## Cleanup slots

Options > Cleanup asks every toy in the room for slots `+20`, `+24`, `+68`,
`+144`, `+178`, `+18c`, `+1bc`, `+1c4` and `+6c`. Every built toy answers
them with the same EXE bodies. That covers 24 EXE root tables (ToySprite, ToySprite3D and 22 families) and
the root tables of all 61 built modules, including the second treat, crumb and
mist classes, each resolved through its EXE import. The four spray bottles
are the one exception: their `+6c` is `Sprite_Spra` `499cc0`, which also
deletes the bottle's mist. `native-case-cleanup.js` routes these slots by
class (see
[Options: Cleanup](../interface/options-windows.md#options-cleanup)). The Yellow Picture Frame
and the Enchanted Box are caseable, so Case Host `+14` routes their `+6c`
(Alpo `4a85e0`) as well.

## Toy soak: pets playing with the built toys

`tests/petz/native-toy-soak-original.test.mjs` (opt-in, see
[testing](../testing/soaks-and-long-sessions.md#toy-soak)) puts one batch of toys into the shared
Family Room through the Case and lets the built test cat pair, or separately
the built test dog pair, run ordinary world updates. Nothing is forced: no
goal, plan or trait is assigned, and only platform time advances. Each toy
goes into the Case on the cursor, comes back out of its row (the slider
scrolls the inventory when the row is off the page) and is dropped on the
floor. The run stops at the first thrown native error. The boundaries below were found in its runs with the
saved test pairs' files, before it built its pets.

**Why toys hit boundaries.** A pet that investigates, pushes, carries, tugs or
draws a toy calls the toy's virtual slots from pet-side code (goal filters,
states, attachment and drawing). Those callers routed only the toy kinds
someone had already checked. The module tables show that almost every such
slot is the same imported EXE body in every built module, so the callers
accept every built kind for these slots (`tests/petz/test_native_toy_shared_bodies.py`
pins them for the 27 starter, ball, chew, disc, doll, Plush and 3D modules):

| Slot | EXE body | Callers |
| --- | --- | --- |
| `+240` | `4b2670` (false) | chase filter |
| `+c`, `+38`, `+18c` | `4b2670`, `4a80a0`, `4206c0` | pickup-sprite state |
| `+10`, `+1c`, `+20`, `+26c`, `+270`, `+214`, `+fc`, `+104`, `+220`, `+280`, `+288` | `4b2670`, `4b2670`, `4cfdb0`, `420b10`, `420b30`, `420940`, `47f200`, `47f3a0`, `4a86e0`, `420b60`, `420b80` | pickup and script attachment |
| `+28`, `+3c`, `+10c`, `+44`, `+48` | `420c10`, `4a8180`, `47f510`, `420840`, `4207b0` | shift-sprite update |
| `+70` | `48d230` (DrawStacked, then the toy's `+74`) | held-toy drawing |
| `+1a0` | `4a7780` | scene removal (also Cheese, its crumbs, the Wool Scratching Post and Cuckoo Clock) |

The class-specific slots are routed by class:
- **`+274` (Used):** `AlpoSprite::SetUsed` `4a88f0` for the balls, discs and
  3D toys; `Sprite_Chew::SetUsed` `495aa0` for the chew toys and dolls; the
  Plush module bodies. State 1's events 8 and 9 (`5045c7..504616`) call the
  held toy's `+2a8` and `+274`, which reach these bodies and each module's
  own `+2a8` (Fish Bone, Yarn Ball and the Auto-Rolling Ball publish
  `PlayFoleySound` `4a8ce0`; both Circus balls forward to it).
- **`+2b0` (GetFreeBallToAttachTo):** the pickup attachment asks the carried
  toy which pet ball to attach to. The port returned without writing for every
  toy, which is right only for the 2D classes (`4cfdc0`, RET 16). The four 3D
  classes have bodies of their own, now ported: for attach kind 1, Bone
  (`4946b0`) gives ball 2 with offset 64 when asked about ball 4 and ball 4
  with offset −64 otherwise (other kinds: ball 3, 0); Milk Bottle (`49d270`)
  1/64 for ball 2, else 2/−64 (other kinds: 0, 0); Stick (`4a3e60`) 0/64 for
  ball 6, else 6/−64 (other kinds: 3, 0); Tug Toy (`4a5bd0`) 4/128 for ball 0,
  else 0/0 (other kinds: 3, 64). The Auto-Rolling Ball's module body
  (`10001ac0`) writes 0, 0.
- **`+2f0` (AlignToPet `4ecc30`):** PetSprite::RunUpdate calls it for a carried
  sprite with adjectives 0 = 6 and 5 = 100 (`4d3269`). The Auto-Rolling Ball is
  such a 3D toy, so a pet can carry it in its mouth like a bone.

Other boundaries the soak found:
- **The ball direction scale.** `Ball` RunUpdate (`492e80`) multiplies the
  heading limits by the double at `669760`. A CRT static initializer
  (`492b30`, table entry `639630`) copies binary64 π into it from `5ab590`;
  production never set it, so the first Rubber Star Ball update failed.
- **The Case slider.** Scrolling the Case inventory (`4e4880`) needs a
  56-byte automatic frame that production did not supply. A drag in 4-pixel
  steps once seemed to stall on the first page. The slider code matches the
  bytes. The knob was released because a pet in front of the Case passed under
  the cursor, as in the original (see
  [the quirk](bugs/original/pet-in-front-of-the-case-stops-the-slider-drag.md)).
  The soak still drags in 40-pixel strokes, which leaves less time for that.
- **The Auto-Rolling Ball in the Case.** Its scalar destructor (`10001320`)
  is EdibleSprite's (`4ec0e0`) followed by its own reference head at `3d10`;
  the port used the 2D Toy path and the Bone's head offset.
- **Food in the eat filter.** The eat filter (`53c529`) asks the pet
  `MeetFoodFinickinessRequirement` (`+4dc`, `4fea20`, already ported) about
  known food; the filter routes it.
- **A toy in a goal row.** Pet `+7e4` (`57e440`) asks each goal row's second
  target whether it is a pet (`+10`); a dog with a ball in its goal reached it.
- **Picking up a ball (State 18).** After attaching a non-pet target, the
  pickup state calls the toy's `+274(pet)` (`4fba0b`). The port routed only
  Family Room toys. It sends balls, chews, discs, dolls, Plush and 3D toys
  to their class bodies, as State 1 does. A cat picking up the Soccer Ball
  reached it after 2,932 updates of a 4,000-update run.
- **A script transition command.** Primary script command `2e` (`48330f`)
  runs `PushStackList` and then `ScriptSprite::PushTransitionToAction`
  (`480440`, call `48334b`). Production supplied the first for a world-heap
  pet but not the second; the recovered body runs. A cat's script reached
  it after 3,062 updates.
- **Deleting a pet while another pet targets something in its Host.** When
  the saved pets are retired at the end of the cat food run, `~AlpoSprite`
  (`4a6bf0`) first stores AlpoSprite's own tables (root `5b5510`, Host
  `5b54dc`). It then sends event 11 to the pets. A pet whose goal targets a
  sprite inside the dying pet's Host runs `+358` (`4b5b60`), which casts that
  Host to AlpoSprite. The COL under `5b54dc` still names AlpoSprite at
  `+3430`, so the original cast returns the dying sprite. The port's Host
  router refused, because `5b54dc` is not a breed Host table. Later in the same
  destructor, `~Host` (`4c0620`) stores Host's own table `5b6930` and removes
  the Host's children. A pet among them asks `+358` about itself, and RTTI
  then sees a bare Host (COL `5cd7d8`), so both casts return null. The router
  follows both cases.
- **Batting a toy (State 1, event 6).** When an action's cue 6 fires while
  the pet interacts with something (`+4b8a`), State 1 (`5043e8..5045b4`) first
  asks whether the target `+4b2c` is a pet. If it is not, the object `+4b1c` is
  batted: `SetSpeed(rand2(5, 20))`, then `SetAngle(NormalizeAngle(a < 0 ? a +
  128 : 128 − a))` with `a` the pet's own direction `+374` (read twice), then
  the toy's `+274(pet)`. A cat batting the Soccer Ball reached it. If the
  target is a pet (`5043fb..504526`):
  - **A newborn peer** (`+47c` GetIsNewborn `4cfdf0`) gets `ResetStack(2, 5)`,
    `SupressNextAutoTransition` and `PushUAction(0x20)`. The batting pet's
    events then continue.
  - **Any other peer** is first checked with `+924` (AmIAChildToYou `57f9f0`).
    If the batting pet is not a child to it, the peer's goal manager gets
    `GoalToken(65 nudged, 100, Empty, batting pet, −1, −1, −1)` (`51a460`,
    built in State 1's frame at `0x78`).
  - **Either way for a non-newborn peer,** the batting pet's own manager runs
    `+5c(3)` (`504d40`), which ends the action and skips events 8 onward.

**Observed interactions** (top goal and plan of each pet per update, with the
goal's first target; goal and plan numbers are registry indexes):

| Pair | Batch, updates | What the pets did with the toys |
| --- | --- | --- |
| Cats | 3D toys, 2,000 | investigateSprite on the Fish Bone (292 updates) and Bone (133) |
| Cats | Auto-Rolling Ball, 2,000 | investigateSprite (693 updates); goal 92 `sprayed` (plan 88) from the ball's collision check (52); in an earlier run a cat carried the ball (AlignToPet) |
| Cats | food, 2,000 | no goal targeted a food toy; the pair greeted each other (greetPet with each other, about 1,000 updates each), and the male cat ran goal 65 `nudged` (plan 61) with the female cat as second target (44): State 1's event 6 peer branch. Retiring the pets afterwards found the two Host casts above |
| Cats | balls, 2,000 | investigateSprite on the Soccer Ball (male 836 updates, female 411), Beach Ball (120) and Hair Ball (113); pushWithNose on the Jingle Ball (67); snubSprite (91/86) on the Hair Ball (6); followSprite (28/29) after the Soccer Ball (2); both cats carried the Soccer Ball (202 and 89) and the female the Hair Ball (32); the room's host pet held the Rubber Star Ball (23). An earlier run stopped at update 1,168 when a cat batted the Soccer Ball (event 6, see above) |
| Cats | balls, 4,000 | the first 2,000 updates as above; then the male cat played gravityGame (32) with the Soccer Ball, with plans beOnLedge (596) and pickUpSprite (346), and carried it for 692 updates in all. This run found the pickup state's `+274` and the script transition command (above) |
| Cats | chews, 2,000 | investigateSprite on the Wool Chew Doll (male 669, female 102); the female played gravityGame (32) with plans pickUpSprite (64) and beOnLedge (5) on it and carried it (84) |
| Cats | discs, 2,000; dolls, 2,000 | no goal targeted a disc or doll |
| Cats | spray bottles, 2,000 | investigateSprite on the Flea Spray Bottle (male 172, female 69); the male cat carried it (89) and then ran goal 92 `sprayed` (plan 88) with the bottle as first target and the female cat (36) or itself (13) as second target: a pet that lets go of a bottle sprays it (see [the quirk](bugs/original/a-pet-that-lets-go-of-a-spray-bottle-sprays-it.md)) |
| Dogs | balls, 2,000 | investigateSprite on the Hair Ball (236), Soccer Ball (115) and Beach Ball (55); playWithSprite with plan swatSprite (70/96) on the Beach Ball (53); the male dog carried the Hair Ball (12) |
| Dogs | chews, 2,000 | no goal targeted a chew toy |
| Dogs | discs, 2,000; dolls, 2,000 | no goal targeted a disc or doll |
| Dogs | food, 2,000 | playFetch with the Cheese and the room's host pet as second target (female 41, male 8); the Cheese was gone by the end of the run; no eat goal targeted a bowl, mug or treat box |
| Dogs | spray bottles, 2,000 | investigateSprite on the Flea Spray Bottle (female 273, male 38); the male dog gave it as a gift (giveGiftSolo with pickUpSprite) to the room's host pet (212); the female played tossSpriteWithPet (101/64) with it and the male dog (35), chewed it (15/64) and carried it (126); goal 92 `sprayed` with the bottle as first target and the carrying male dog (38 and 12) or the host pet (36) as second target |
| Dogs | spray bottles, 4,000 | the male dog carried the Flea Spray Bottle for 802 updates and ran giveGiftSolo (29) towards the room's host pet with plans bringSpriteToSprite (792) and pickUpSprite (571); the female dog played playFetch (69, 223) and tossSpriteWithPet (101, 35) with it and the male dog; sprayed (92) with the bottle and, as sprayer, the male dog itself (51), the female dog herself (38), the other dog (49) or the host pet (61 and 17) |
| Dogs | Auto-Rolling Ball, 2,000 | investigateSprite (male 385, female 196); playFetch (69/65) with the cursor as second target, so the dog brought the ball to the player (female 242, male 19); chewOnSprite (15) with pickUpSprite (5); goal 92 `sprayed` from a collision (20); the female carried the ball for 476 updates and the male for 142 |
| Dogs | 3D toys, 2,000 | investigateSprite on the Bone (male 179, female 91) and Fish Bone (male 172, female 132); the male dog carried the Fish Bone (158) and gave the Bone as a gift (giveGiftSolo 29 with pickUpSprite 64) to the female dog (52) and to the room's host dog (7); the female dog carried the Bone (46) |

Batch `hourlyvariants` (Bone, Candy Hearts, Cotton Candy, Healthy and Popcorn
Treat Boxes, Stars and Striped Mugs, Red Boomerang) passes 200 updates with
the saved cat pair and the saved dog pair. The male cat chose goal 47 / plan
42 on the Bone Treat Box, and both dogs on the Red Boomerang.

Most of each run is the pair's social goals (greetPet 33, mate 56,
lickNoses 49, sniffPet 89). Both dogs started playFetch with the Auto-Rolling Ball on their own; no pet
tugged a toy in these windows.

## Verification limits

- **Classes:** class names come from RTTI type descriptors. Family assignment
  takes the first shared `Sprite_` class in each module.
- **Vtables:** roots were resolved through complete object locators at object
  offset 0.
- **Port status:** "constructed in port" means the port maps that module's tables.
  It does not mean every slot is recovered.
- **Unchecked:** module-specific overrides in the larger modules, and which
  toys a new game's Suitcase actually offers.

### Catnip Plant

Catnip Plant is the original `Sprite_Bowl_N1` subclass, ID 10017. Its ten
original resources include the full and Away sprites, three sounds, event
metadata and descriptor. Five module overrides retain its feeding offset,
Away frame selection, suitcase-removal sound, chewing/drop sounds and property
initialization. Initialization sets five portions, self-regrowth and a bite
size of ten on both creation and restoration. It keeps the shared native RNG.

Both browser runtimes pass actual Case retrieval, carrying and dropping,
abrupt refresh with the same ID and exact position, another pickup, and Close
with all native/platform owners released. Original saved-cat and saved-dog
sessions pass the same Case/drop path, 100 world updates and native retirement.
An explicitly selected eating-component test consumes ten bites and lets all
five regrowth stages finish with unchanged timers and RNG; this does not
establish autonomous pet selection or consumption. Catnip is included in the
published catalog with its original artwork and sounds.

### Xmas Tree, Ornament Box and Light Box

Loose Easter Eggs, ornaments and lights can be dropped onto the Case for
cleanup. This deviation retires the part without adding a
Case inventory row; its Basket or Box can dispense another. Parts still
inside a container remain protected. Both browser runtimes pass removal,
Close/reload and a second strict Close with zero tracked owners; see
[seasonal cleanup checks](../testing/toy-families.md#seasonal-parts-case-cleanup).

All three original modules are published. The boxes dispense their actual
selector-1 decorations with three ornament colors and four light colors;
matching returns retire the child through the original container behavior.
Tree placement records the decoration type, color, delay and relative position.
Moving the Tree establishes the native child-follow references. Lights keep
the original blink behavior and can also hang independently on an eligible
room wall.

The Tree, both boxes and their loose decorations retain inherited SetUsed
behavior when reached by a pet interaction or Auto-Rolling Ball collision.
The corrected port dispatch
clears the holder using the source actor and conditionally plays
the original foley; it does not dispense another decoration. Both runtimes
pass a selected call using an actual admitted pet and publicly acquired toys;
the bounded pet observations did not capture a bump. Separate public
Tree-to-Case checks in both runtimes observe a natural Ball-to-Box source
reference while the Tree retires and the Box and Ball remain. See
[SetUsed verification](../testing/earlier-game-toys.md#christmas-toy-setused-dispatch).

Original-resource cat and dog checks cover primary Case storage/retrieval,
box dispensing, all colors, dragging, ordinary updates and retirement. Main
and worker browser checks use real input to decorate and carry one Tree,
mount a separate nondefault-color wall Light, abruptly refresh, add another
ornament, Close and relaunch. The newest three Tree rows and the standalone
Light identity/color survive; both native shutdowns release all tracked owners.

Tree decoration state is bound to the exact saved parent Host row, including
empty decoration lists. Offroom Trees keep that payload when the live registry
changes; a fresh Case Tree starts fresh. Original ordinal saves migrate when
loaded through a saved Host, without changing original actor or pet formats.
Tree-owned decorations retain their original non-saveable flag. Standalone
Light Hung, Color and Physical options remain separate. See [Tree persistence
checks](../testing/earlier-game-toys.md#tree-storage-across-cabinet-retirement) for the verified
scope and limits of legacy ordinal identity.

### Marble Vase

Marble Vase is published with original ID 10134, its seven resources (41,815
bytes), direct ToySprite base, moved reference head and container behavior.
Its mouth admits any picked flower: the five Petz 5 seed flowers, both Exotic
Seeds, Sunflower Seeds and the Flowers toy's potted flower. The original admits
only a picked `Sprite_Seed` narrower than the Vase plus 10 pixels, so it
refuses the potted Flowers and the 51-pixel Exotic Seeds I flower; the port
admits them (see
[the change](#flowers-the-original-refuses-port-change)).
Seeds, rooted plants, the Catnip Plant (not a flower) and other toys are
still refused, and a Carrot is never admitted. It positions contained flowers, carries
them with the Vase, draws them behind the original front mask, and returns
contents to the Case or current room when emptied.

Both browser runtimes pass empty-Vase Case acquisition, carry/drop, abrupt
refresh with the same identity and exact rectangle, restored pickup and
zero-owner Close. Separate real-input checks grow and water a Daisy, pick it,
place it in the Vase and carry the filled container. Refresh retains both
identities and containment, and the restored flower remains unrooted through
another carry and complete cleanup. The original Seed initialization rebuilds
growth stage and variety during restore; these transient values are not claimed
to persist. Separate MAIN and WORKER public Case-return checks cover one
supported potted Flowers child: original nonpersistent Host save/key-removal
callbacks, exact parent and child retirement, fresh empty Vase reacquisition
(numeric ID reuse is allowed), forty healthy updates and zero-owner Close
(`tests/petz/check_browser_native_filled_vase_case_return.py`). This is not the
shelf-triggered spill path, Daisy/all-nine-flower return or a new
refresh/persistence claim. Autonomous pet use remains unverified; spill routing has component
coverage. See [Marble Vase acceptance](../testing/earlier-game-toys.md#marble-vase-acceptance).
A separate two-phase real-input check plants every seed kind in the Back Yard,
grows each to full bloom with the Watering Can, picks it and releases it over
the mouth with the potted Flowers. It refuses a Catnip Plant, carries the
filled Vase, refreshes abruptly, finds all nine flowers back inside the same
Vase and carries them again.

Design choices: the potted flower keeps the original
hold-point seating (its pot's lower part is behind the Vase's front), and the
Catnip Plant is not a flower.

**Sending a filled Vase to another room (port addition).** A right
press on a Vase with at least one flower opens a room list (see
[Sending a Vase of flowers to another room](../interface/rehoming-and-sharing.md#sending-a-vase-of-flowers-to-another-room)).
`web/petz/native-vase-send.js` holds the game side.

- **The press.** `AlpoSprite::RunClicks` (`4a7070`) calls `RunClicksClicked`
  (`+194`) for a right press inside a sprite's rectangle when nothing is held,
  the sprite has no holder and no other sprite claimed the pointer in that
  update. For the Vase and for flowers `+194` is the empty base body `405ce0`
  (only the Paint Can and the Picture Frame override it). After that call the
  port tells the application which sprite was pressed
  (`world.nativeSpriteRightClicked`, set only while the feature is on). A Vase,
  or a sprite whose Host is a Vase's, qualifies when the Vase's Host (`+3b64`)
  is the current Area, its holder (`+21c`) is null, its own Host has a child
  and no pet's rectangle contains the pointer. The page is asked after the
  update, and not when by then something is held, a scene change is pending or
  a game dialog is open.
- **The rooms.** Read each time from the sources `408db0` builds Go To from:
  the Area catalog (`66a578`, skipping flag `0x20`, the Nursery and hidden
  Areas other than the Family Room) and the custom playscene file list
  (`66a360`, the file name up to its first dot), each found with
  `Oberon::GetArea` (`4ced30`). The current Area and rows the deployment hides
  or disables in Go To are left out.
- **The move.** The original has no cross-room toy action for the player, but
  it puts sprites into Areas that are not the current one itself:
  `Host::InitFillToyz` (`4c0a80`) stocks every room at startup with
  `SetDrawPt` (`+38`) and then `Oberon::MoveAlpoToHost` (`4cdf00`), and
  `Area::RealExitArea` and `AlpoSprite::SetShouldIBeDeleted` use the same
  `4cdf00` with `Oberon::GetArea`. The port runs that sequence on the existing
  Vase: `SetDrawPt` at a point of the destination's first-fill rectangle (the
  Shell client rectangle below max(bottom - 250, the Area's horizon at its
  centre, `GetHorizonAt` `+bc` `4afd20`), all sides in by 50; a horizon too low
  for that gives the rectangle's bottom row), the Vase's own `FixRects`
  (`+1ac`), which moves its flowers with it as after a carry, then `4cdf00`
  with the destination Area and index -1. `Host::RemAlpo` and `Host::AddAlpo`
  run their usual notifications, so the Vase's pixels are invalidated in the
  room it leaves. The Vase stays the same live sprite, hosted by the other
  Area. What a pet that was heading for the Vase does at that moment was not
  observed.
- **The point.** It is drawn with the browser's randomness; the game's `rand`
  sequence is not consumed. The Case (`66ab54`) goes with the player to every
  room, so the point is drawn again, up to 16 times, while the Vase and its
  flowers would overlap the Case's rectangle as it stands at the send; the
  16th point is used whatever it overlaps.
- **Persistence.** Nothing is added. Every Area is a live Host from startup,
  so the Vase is a row of `Host <destination>` and its flowers are rows of
  `Host Marble Vase <id>`, written by the room checkpoint within about a second
  and at Close, and loaded by `Host::Load` at the next start (see
  [room inventory](../interface/file-storage.md#room-inventory-across-browser-refresh)).
  Backups carry it with the room contents.
- **Limits.** Only a Vase standing directly in the room is offered, not one in
  a cabinet, a basket or the Case. The Adoption Center, the Editor and the
  Nursery are not destinations. A Vase sent to a custom playscene is saved
  under that playscene's name; what the original does with a room's toys when
  its playscene is deleted in the Editor applies to it and was not examined.
  The arrival place is random within the fill rectangle: another toy can
  stand in front of it, and so can the Case when it stands elsewhere by the
  time the player arrives (in the checks the Case stood at a different place
  after the game was closed and opened again). A `command.<id>` deployment key
  on a Go To row does not remove that room from the list.

Other flower-like things in the game are not toys the Vase could take: the
Flowers module's butterflies (selector 1) cannot be grabbed, the Flower Hat,
Flower Shirt and Flowered Kerchief are garments, the "flower" thought bubble
(`addBallzFlower1`) is a pet emote, and the Back Yard flower beds, Arabia's
vases and other scene flowers are background art. No scene module loads a
flower toy: the Back Yard and Adoption Center load `Flowers.toy` only for its
butterflies.

Original cat and dog fixtures cover empty and filled Vase use, one hundred
ordinary updates and native retirement. Focused tests cover full dirty-region
forwarding, callback capture, typed exception cleanup, constructor borrower
release and actual Vase/Seed factory placement. The saved-Host loader invokes
the Vase's own admission method, including its plant attachment and unrooting
behavior. See [Vase acceptance](../testing/earlier-game-toys.md#marble-vase-acceptance).

The South Seas Treasure Chest has separate WORKER and MAIN application coverage
for a publicly admitted Jingle Ball: latch close, filled carry with exact native
hold/draw-point displacement, release and public room exit. Original nonpersistent
HostSave(0) and nested removal retire both exact owners, followed by 40 healthy
updates and zero-owner Close. The theme is explicitly selected; this is not
natural pet use, a Case-return path, arbitrary child coverage or saved/refresh
restoration. See [Chest lifecycle acceptance](../testing/rooms-general.md#scene-module-travel).

To a pet the Chest is a toy too heavy for anything but swatting. Its adjective
8 is 100, so `GoalPlayWithSprite::Execute` (`546230`) takes Plan 96
(swatSprite) for it and nothing else, and a moving pet's `BumpAnyToys`
(`528c30`) does not kick it. A swat that connects sends it sliding at 50. One
made from directly behind it, or with the pet behind the Case and its paw
over the Case, does not connect. The Chest's own code does nothing for pets
beyond SetUsed (`+274`), the generic toy use while it is closed, which a
contact calls. See
[a swat needs the paw within 50](toy-interactions.md#a-swat-needs-the-paw-within-50)
and [the Node observation](../testing/rooms-beach-south-seas-and-arabia.md#scene-behaviours-in-the-beach-and-south-seas).

#### Flowers the original refuses (port change)

This is a deliberate change, not a fix of a defect: flowers the original
refuses go in the Marble Vase. The rule:
the grown seed-pack flowers whatever their width, never the
Carrot, and not the Catnip Plant (not a flower); the potted Flowers keep their
admission and seating.

**What the original allows.** The Vase's drop test (`Sprite_Vase_M1`
`GetDropTest`, `+1a4`, `10001390..1000154b`) answers 0 unless the dropped
sprite's centre (`+34`) or the mouse lies in the mouth, a half-open rectangle
that `FixRects` (`10001810`) cuts from the top 20 pixels of the Vase, 10 pixels
in from each side. It then:

- casts the sprite to `VaseBehavior` (RTTI `100055a8`) and, when that works,
  lets the sprite's own slot 0 decide. No module in the game implements
  `VaseBehavior`; only the Vase names it, so this path is never taken;
- otherwise needs all of: adjective 2 (`+18c(2)`) equal to 31; a successful
  cast to `Sprite_Seed` (RTTI `10005570`); `GetLive` (`+2ec`) false and the
  "still a seed" byte `+3c68` clear, which together mean a picked plant; and a
  draw-rectangle width below the Vase's width plus 10 (`add eax, 0xa` /
  `jg` at `1000152a`/`1000152f`). Both rectangles are queried even when the
  type test has already failed;
- admits (answer 2) only when the Vase lies in an Area (its Host `+3b64` casts
  to `Area`, RTTI `10005590`) and its `+1a8` (`10001200`) answers 1; any other
  sprite over the mouth gets 1, which ends the drop search, so it falls into
  the room.

The Vase is 39 pixels wide, so a flower must be narrower than 49 pixels while
it is held. Measured at the moment of release (the held `GrabbedB` picture;
`GrabbedC` for the pot) with real input in both browser runtimes and in the
original cat and dog sessions:

| Flower | Class | Held width | Original answer | Port answer |
|---|---|---|---|---|
| Daisy, Tulip, Carnation, Rose, Violet | `Sprite_Seed` | 34, 28, 27, 32, 19 | admitted | admitted |
| Exotic Seeds I (Petz 4) | `Sprite_Flower_E1` (base named `Sprite_Seed`) | 51 | refused: too wide | admitted |
| Exotic Seeds II (Petz 4) | `Sprite_Flower_E2` | 47 | admitted | admitted |
| Sunflower Seeds (Petz 3) | `Sprite_Seed_S1` | 40 | admitted | admitted |
| Flowers (potted flower) | `Sprite_Bowl_F1` | 39–41 | refused: not a `Sprite_Seed`, adjective 2 is 5 | admitted |
| Catnip Plant | `Sprite_Bowl_N1` | 44–45 | refused | refused: not a flower |
| Carrot (a vegetable) | `Sprite_Seed_C1` | 60 | refused: too wide | refused at any width |

One variety of each seed flower was measured. The Petz 3 and Petz 4 flowers
never met a Vase in their own games; the Petz 5 rule is the one the port
applies to them.

**What changed.**
[The Vase drop test](../../../web/petz/native-marble-vase.js)
still makes every original query in the original order. It then also admits:

- a picked flower of any width: a `Sprite_Seed` with adjective 2 = 31 that is
  neither live nor still a seed, from any module except Carrot Seeds;
- the Flowers toy's potted flower (selector 0, `Sprite_Bowl_F1`).

Everything else is unchanged: the mouth, the Area condition, the refusal of
seeds, rooted plants, the Catnip Plant and every other toy. A Carrot, a
vegetable, is never admitted. The original would admit one narrower than the
Vase plus 10 pixels, but a picked Carrot is 60 pixels wide while held, so in
play it is refused either way. Placement, carrying, drawing,
emptying and saving use the Vase's own original bodies for every flower:
`MoveAlpoInside` (`10001550`), the hold-point clamp (`10001a60`), `FixRects`,
the masked `Draw` (`10001b40`) and Host save/load. The pot's
`+2c`/`+22c`/`+218`/`+17c` and hold point are the same exe bodies a Daisy
uses (`4a8040`, `4209a0`, `420950`, `420690`, `4a8180`), so it is placed by
the same rule; the port's toy dispatcher gained those four routes for the
Flowers table. A potted flower in the Vase keeps its pot picture: the Flowers
toy's pictures show the flowers in their pot. It sits in the mouth by the original hold-point rule,
with the pot's lower part behind the Vase's front.

Regressions: `tests/petz/native-marble-vase.test.mjs` (a Carrot is never
admitted), `tests/petz/native-marble-vase-flowers.test.mjs` (every flower module's
real tables through the real dispatcher: drop answers, placement, Host save
and load into a new Vase), `tests/petz/test_native_marble_vase.py` (the pot's
placement bodies equal a Daisy's; Flowers and Catnip carry no `Sprite_Seed`
RTTI; no module implements `VaseBehavior`),
`tests.petz.check_native_marble_vase_original --species both --flowers` (original
cat and dog sessions: each flower picked, carried and released over the mouth
with the cursor, the Catnip Plant refused, the Carrot judged by the width
rule, the Vase Host saved and loaded into a fresh Vase, the restored Vase
carried with all nine flowers) and
`tests/petz/check_browser_native_marble_vase_flowers.py` (both runtimes, below).
Save formats are unchanged: a flower in the Vase is an ordinary row of the
Vase Host.

Design choices: the potted flower keeps the original
hold-point seating, and the Catnip Plant is not a flower.

### Fish Food and Goldfish Bowl

Both original modules are published unchanged. Bowl initialization creates its
selector-1 Goldfish, owns its containment relationship and moves that same child
when carried. The Fish owns separate left/right films; its original sequence
weights, motion, feeding states and random draws are preserved. Fish Food
signals the actual FishInterface while held over the Bowl and clears the feeding
signal when dropped away.

Port addition: pets can drink from the Goldfish Bowl. Its water stays full,
following the standard water bowls' replenishing supply. New and restored
bowls offer water while retaining their Goldfish Bowl category, FishInterface
and existing fish. Drinking uses Plan 24 and the usual bowl docking offset.

The separate [Cats eat fish from bowls](../pets/cats-eat-fish.md) option lets
eligible hungry cats eat the bowl's fish. The fish stays contained, disappears
after the meal and returns after a delay. The option defaults off.

Both public browser runtimes pass real Case acquisition, carrying the Bowl and
Fish, held-food feeding animation, abrupt refresh with the same Bowl/Fish/Food
identities, another feeding interaction and strict zero-owner Close. The saved
Fish is restored exactly once. Original cat and dog fixtures also pass Case
pickup/drop, one hundred ordinary updates and native retirement. Public checks
use an empty pet roster and do not claim autonomous pet interaction. See
[the Fish acceptance checks](../testing/earlier-game-toys.md#fish-food-and-goldfish-bowl-acceptance).
Those browser checks do not establish acceptance of the added drinking behavior.
The focused [drinking regressions](../../../tests/petz/native-goldfish-bowl-drinking.test.mjs)
verify creation and restored water properties, Plan 24 selection and docking,
and repeated State 37 drinking cues without water depletion or changes to the
contained fish. These checks use controlled pet animation callbacks. Browser
approach and drinking acceptance remain unrun.

### Flea Circus

Flea Circus is published with its original artwork and direct ToySprite
behavior. It creates no separate flea actors. While resting, each native shell
tick divisible by twenty has the original one-percent random chance to play
one of three sounds, queue `AnimatingA` twice and return to `RestingA`.
Only `RestingA` and `GrabbedA` permit grabbing. The act contains 41 frames;
the actual original-film test verifies both complete repetitions.

Main and worker browser runs both acquire it through the Case, carry/drop it,
observe an unforced act, refresh with the same native identity and recorded
rectangle, pick it up again and Close with every tracked owner released.
Original cat and dog fixtures cover Case storage/retrieval, pickup/drop,
one hundred ordinary updates and native retirement. Browser checks use an
empty pet roster; autonomous pet interaction and audible-device fidelity are
not claimed. See [Flea Circus acceptance](../testing/earlier-game-toys.md#flea-circus-acceptance).

### Jack O'Lantern

Jack O'Lantern is published with its original 19 resources (952,070 bytes)
and standalone ToySprite ownership. Resting and held animation use the
original `RestingA` and `GrabbedA` groups. Its inherited update runs around
the module's clock, proximity and sound logic: the periodic query runs every
600 native ticks, while nearby pets must be strictly within 200 units.
The Foley path preserves its strict 100-tick cooldown, original chance/RNG
calls, delayed sounds and scary/non-scary reaction selection.

Selected component tests cover all five native reaction outcomes (goals 9,
28, 47, 92 and 105), exact ranks/parameters, infancy/dependency/manager gates,
emotions, borrowed references, suspended insertion and failure cleanup.
Original cat and dog resource sessions pass Case storage/retrieval, real
pickup/drop, 100 ordinary updates and native retirement. Both browser runtimes
pass actual Case acquisition, ordinary resting animation, abrupt refresh with
the same identity and recorded rectangle, restored pickup and zero-owner Close.
The browser sessions have an empty pet roster; natural pet reactions and
physical audio playback remain unobserved. Cooldown/scary bytes are transient
constructor state and reset on reload. See [Jack acceptance](../testing/earlier-game-toys.md#jack-olantern-acceptance).

The Jack's reaction `1890..210d` calls, through each live snapshot candidate's
own table, `+10` IsPet, `+47c` (infant gate `4cfdf0`/`4db1a0`), `+414`
GetTraitValue `4b8ca0`, `+410` MapTraitToRange `4b8b40`, `+18` IsDog and
`+3a0`; its update `1440` calls each nearby pet's `+314`. The `5a76e0`
predicate admits only PetSprites, and every PetSprite class (Petz 5.exe and
each of the 32 Catz/Dogz breed modules, which keep their own table copies)
holds the shared EXE bodies at these slots, except `+18`: `4b9230` (false) in
cats, `4fa790` (true) in dogs, and module-own `xor al,al` bodies in `Bunny.cat`
(`11f0`) and `Pig.dog` (`1f40`). A report from the pet room showed that
the reaction reached through the toy update router, as a gentle drop's
PlayFoleySound `+2a8` event 1 reaches `+2ec`, sent these pet calls to that
router, which has no route for breed tables. The router builds the Jack
without its own dispatch, so the Jack's virtual routes pet slots by class and
its other calls through a fresh router, as the update path already did.

A dog's reaction goal can leave the Jack in its mouth. `Sprite_Jack_X1`
(`44f0`) keeps the inherited bodies the pet then reaches: ShiftSprite update
`47f4a0` uses `+28 420c10` (and `+10c 47f510`, `+3c 4a8180`, `+40 4a82b0`,
`+44 420840`, `+48 4207b0` when carried), and the player's tug `51e910` uses
`+10 4b2670` (IsPet false) and `+224 4a88b0`. Both pet-side lists include
the Jack; before, the first browser runs with pets stopped there.

### Paint Can and Brush

Paint Can and its selector-1 Brush are published, with recovered construction,
resource, colour, contact and containment components. Public Kitchen checks
cover nested Can/Brush persistence in both runtimes; selected saved-ID collision
checks also cover restoration and a subsequent checkpoint and refresh. The
Can's eighteen choices display ten palette shades for each colour. The original
fourteen choices keep their identities. The additional bands are light blue,
yellow, icy blue-white and salmon. Selection dispatches the command to the live
Can and propagates its colour to contained brushes.

Right-click the Paint Can and choose **Custom Color...** to open the Toy Case
colour picker. Use the wheel, a swatch, or the RGB, HSV or hex fields. **Selected**
shows the chosen colour and **Classic** previews the closest Petz 4 and Petz 5
paint shade. Both update as the selection changes. **Reset** returns to the
starting colour and **Cancel** leaves the toy alone. Use **File > Save Petz**
after painting a pet. A [Reframed backup](../interface/file-storage.md#make-files-for-the-game-a-download-is-made-for)
keeps the exact colours.

The extra bands retain their source shade variation. Like other native colours
above palette index 149, they do not receive the original depth-shading and coat
texture tint applied to the lower bands.

### Coal Bag colours

Right-click the Coal Bag for the same eighteen presets and **Custom Color...**
as the Paint Can. The choice changes the coal inside the bag and newly dispensed
pieces. Coal decorations do not change a pet's saved colours.
Pieces already taken out keep their own colours. Coal starts black, and changing
its colour preserves the original shape, edge pixels and size variants.

The visible coal in the bag follows the selection in its resting, carried,
dropped and put-away animation frames. Only coal pixels are recoloured. The
sack and its folds retain their original colours, even where they share dark
palette entries with the coal. Each bag keeps private sprite pixels so another
bag can retain a different selection.

The bag's selection and each saved coal decoration's colour persist through room
changes and game saves. Old saves without a colour use the original black.
The implementation shares the [toy colour menu](../../../web/petz/native-toy-color-menu.js)
and uses the existing [Coal](../../../web/petz/native-coal.js) and
[Coal Bag](../../../web/petz/native-coal-bag.js) lifecycle and option storage.

### Paint Brush containment and appearance

A Brush placed in a Wicker Basket keeps its paint colour. Its Added callback
uses the Basket's inherited deleted-byte and adjective getters; the restored
port dispatch fixes that game stop without treating the Basket as a Paint Can.
See [Brush containment verification](../testing/toys.md#paint-brush-added-to-a-wicker-basket).

A pet can carry the Brush. Its Added callback then screens the pet the same way
(every breed keeps the same two getters), and the Brush keeps its colour. See
[a pet carrying the Paint Brush](toy-interactions.md#a-pet-carrying-the-paint-brush).

A loose Paint Brush can be put into the Toy Case for removal. Brushes still
inside a Can, Basket or pet Host keep their ownership. The existing Can stays
empty after its Brush is taken out; taking a fresh Can from the Case supplies
its ordinary Brush. The original hidden Brush descriptor stays unchanged.
See the [original Case admission correction](bugs/original/loose-paint-brush-refused-by-the-case.md)
and [verification](../testing/toys.md#loose-paint-brush-case-return).

The shared colour implementation uses actual body-ball geometry and PaintBall
regions, preserves original shade variation, and respects clothing and protected
body categories. Texture replacements retain native ownership rules. A confirmed
original region-search defect is corrected; see
[the original bug record](../engine/bugs/original/paint-selection-retests-the-last-region.md).

Original saved cat and dog fixtures pass actual pose selection, colour mutation,
portrait capture, compatible PET framing/readback and reapplication of the saved
appearance. Saved appearance and portrait bytes are exact; separate portrait
renders are not asserted pixel-identical. These checks call the shared helpers
directly and do not establish natural Can/Brush contact in the browser. See
[Paint colour verification](../testing/toy-families.md#paint-colour-and-menu-components).

Earlier private-candidate painting sessions passed in both browser runtimes.
That workflow takes the Can
from the Case and chooses colours through the original menu; each choice
recolours the Can and the Brush inside it. It then takes the Brush out and
paints an imported original saved male cat by natural contact. After **Save
pets** and an abrupt refresh, the Can and Brush return with the same identity,
rectangle, colour and containment. A colour chosen on the restored Can leaves
the separated Brush unchanged. The cat returns from the Case with exactly the
painted colours and flags, and Close ends with zero native owners. Painting a
dog in the browser and the pet's natural reaction to being painted remain
open. These older painting checks are distinct from the published containment
and restoration checks described above.

## Bugs

- [The Yarn Ball string was compressed or missing](bugs/port/yarn-string.md)

- [Drawing recolored coal stopped the game](bugs/port/colored-coal-drawing-stopped-the-game.md): The private sprite list did not expose the pointer array required by frame selection.
- [Restoring colored coal stopped initialization](bugs/port/colored-coal-save-initialization.md): The initialization dispatcher omitted the redraw callback used by saved-color restoration.

- [Xmas Tree decorations lose recent changes during Cabinet retirement](bugs/original/xmas-tree-decorations-lost-on-cabinet-retirement.md) (original game): A Tree retired by a Kitchen cabinet loses its recent decoration changes.
- [The Unicorn can enter a room without visible or clickable geometry](bugs/original/unicorn-enters-a-room-without-geometry.md) (original game): The Unicorn can enter the Fantasy Castle with a zero-size rectangle, invisible and unclickable.
- [A loose Paint Brush is refused by the Toy Case](bugs/original/loose-paint-brush-refused-by-the-case.md) (original game): A loose Paint Brush is caseable but refused by the Case's last admission test.
- [Paint selection repeatedly tests the last paint region](../engine/bugs/original/paint-selection-retests-the-last-region.md) (original game): The paint-region search tests the last region again instead of the earlier ones.
- [The Beach Ball only rolls one way](bugs/original/beach-ball-only-rolls-one-way.md) (original game): The direction clamp uses max, so the Beach Ball shows one rolling direction.
- [Dropping a Catnip Plant outdoors stopped the game](bugs/port/dropping-a-catnip-plant-outdoors-stopped-the-game.md) (port): The toy dispatcher had no route for the plant's speed.
