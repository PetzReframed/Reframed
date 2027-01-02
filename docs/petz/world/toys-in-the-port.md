# Toy classes in the port

[Documentation](../../README.md) | [World](README.md)

The port's implementation of individual toy classes: bowls, treat boxes, food, mugs, spray bottles, feeding toys, the Auto-Rolling Ball, the Music Box, the garden toys and the plush toys.

## Sprite_Bowl in the port

`web/petz/native-sprite-bowl.js` recovers the EXE class (`4947f0..49505f`) for the
seven bowl modules. The modules travel with the Family Room toy resources and
register their tables as kind `bowl` in `native-family-room-toy-construction.js`.

- **Module layout:** all seven `GetSprite` bodies allocate `0x3c94` bytes, set
  the virtual-base tables `0x27b8`/`0x27b0`, put the reference head at `0x3c88`
  and publish module tables `0x24b4`/`0x2480`/`0x2470`/`0x2460`. Selectors 1 to 4
  build the `XDownload` object at `0x2454`. The filmstrip prefix is
  `Sprite_Bowl_` plus D2, D1, C2, C1, T1, W2 or W1.
- **Module-local slots:** only the destructor (`+0`), foley (`+2a8`) and
  adjectives (`+2e4`) are module code. Every other slot is the EXE body.
- **Constructor:** sets bytes `365c`/`365d`/`365e`/`3660`, `366c = 5`, 100 left
  (`3c6c`), frame 0 (`3c70`), bite size 3 (`3c80`), and a refill timer
  `1280 + rand % 160` (`3c7c`). It takes one `rand`.
- **Adjectives (`+2e4`):** three fixed values, then eight `rand` draws.

  | Module | 6 | 7 | 10 | 11 | 13 or 14 | Portions |
  | --- | ---: | ---: | --- | --- | --- | ---: |
  | Blue Dog Food Bowl | 5 | 1 | 30–34 | 90–100 | 13: 5–15 | 5 |
  | Gray Dog Food Bowl | 10 | 1 | 28–32 | 90–100 | 13: 5–15 | 5 |
  | Green Cat Food Bowl | 3 | 2 | 28–32 | 90–100 | 13: 5–15 | 5 |
  | Red Cat Food Bowl, Plate of Leftovers | 2 | 3 | 26–30 | 90–100 | 13: 5–15 | 5 |
  | Brown Water Bowl | 9 | 14 | 30–34 | 45–55 | 14: 90–100 | 0 |
  | White Water Bowl | 0 | 14 | 28–32 | 45–55 | 14: 90–100 | 0 |

  All of them set adjective 2 to 5, and draw 8 (75–85), 9 (90–100), 12 (75–85),
  26 (15–25) and 32 (15–25). Food bowls store five portions on both branches,
  even when the first-time flag is clear.
- **Eating:** `Eat` (`+254`) removes the bite size from the amount left and
  shows `UsedA`..`UsedF` by portion. It returns true when the bowl is empty,
  and always resets the refill timer. A full bowl empties in 34 bites. Water
  bowls have no portions, so `Eat` never changes them.
- **Refilling:** the bowl is refilled to 100 when it is added to a host whose
  adjective 0 is 4 or 5, unless its self-refill byte (`3c74`) is set.
  `RunAlways` regains one frame each time the timer expires, but only with that
  byte set. None of the seven bowl modules sets it; the Flowers module does
  (see [The garden toys in the port](#the-garden-toys-in-the-port)), and Catnip Plant also sets it. Catnip uses ten-unit bites, so its full plant
  empties in ten bites and regrows through five stages using the original timers.
- **Other methods:** `GetEatenSize` (`+250`), `GetFullyEatenSize` (`+25c`),
  `IncrementSize` (`+2ec`, capped at 100), `SetRush` (`+2f0`), `Get`/`SetMedicated`
  (`+2f4`/`+2f8`), `SetUsed` (`+274`), and grab, drop and host-removal handlers
  that pick the `Grabbed`, `Dropped` and `Resting` group of the current frame.
  `+258` is `4a2630` `GetEatOffset`: x is `-(clamp(facing, -50, 50) / 4)` and y
  is −5.
- **Foley (`+2a8`):** events 1 and 4 play sound 0 (BOWLDROP or PLATEDROP), or a
  random one of two water sounds, when the bowl lands on an area cell of type 3
  or moves faster than 10. Other events use the shared Alpo foley.
- **Drawing:** modes 0 and 1 are Alpo drawing. Mode 2 overlays `FrontA` once the
  current frame has reached `RestingA`, using `MoveFrameRect` (`435b30`).
- **Placement:** bowls are spawned from the Carrying Case and placed by rooms or
  custom playscenes through the toy factory.

## Sprite_TBox in the port

`web/petz/native-sprite-treat-box.js` recovers `Sprite_TBox` (`4a28b0..4a4f50`) and
the `Sprite_Trea` it dispenses (`4a4870..4a49fb`) for all eleven modules: the
Bacon, Beef, Bone, Chicken, Fish, Healthy, Popcorn and Cotton Candy Treat Boxes,
the Spider Snacks Box, the Olive Treat Dish and Candy Hearts. They register as
kinds `tbox` and `treat`.

Healthy Treats support trick training while retaining their original food
values. The original eligibility mismatch is corrected in both training
callers; a built dog's lesson, reward and learned-table save/readback pass.
See [the original defect](../pets/bugs/original/healthy-treats-cannot-start-trick-training.md).

- **Two classes per module:** `GetSprite` selector 0 builds the box (`0x3c84`
  bytes, head at `0x3c78`); selector 1 builds the treat (`0x3c74`, head at
  `0x3c68`; Candy Hearts `0x3c7c`, head `0x3c70`). Each module's LoadInfo has
  two rows, `Sprite_TBox_<code>` and `Sprite_Trea_<code>`. The module tables use
  one of three layouts (root `0x3870`; `0x3880` for Popcorn, Cotton Candy,
  Bacon and Spider Snacks; `0x3888` for Olive).
- **Module-local slots:** box `+0`, `+2a8` foley, `+2e4` adjectives and `+2f0`;
  treat `+0`, `+2e0` resources and `+2e4` adjectives. Popcorn, Cotton Candy and
  Olive also override `+1ac` FixRects, only to change the inner height.
- **Dispensing:** `InitToyHostStuff` opens the box's Host (`InitHost(1, 0, 0)`)
  and calls `GetNewTrea`. Module `+2f0` runs `DLLNew(2, own path, 1)`; the
  treat gets `InitToy(1, 0)` and then the box's Host `+14`. When the box's Host
  empties (`+2c`, `4a4d20`), it dispenses again at once, so a box never runs
  out.
- **MoveAlpoInside (`4a4c90`):** a sprite whose adjective 2 is 33 (a treat)
  that arrives from elsewhere is deleted (`SetShouldIBeDeleted(1)`). Anything
  else is centred on the inner rectangle, gets it as its grab rectangle and
  moves in through `Oberon::MoveAlpoToHost(sprite, host, -1)`.
- **GetDropTest (`4a4bb0`):** a sprite over the inner rectangle, or under the
  cursor, returns 2 when `GetTBoxable` (byte `3662`, which only the treat
  constructor sets) is true; `GetMoreRoom` is always true. Otherwise an Area
  host gives 1. The port sends result 2 on a box straight to the box's `+14`.
- **FixRects (`+1ac`):** when moved or forced, it captures the draw rectangle
  as the inner rectangle, makes it 20 high in the Case and 25 elsewhere (5 and
  10 for Popcorn and Cotton Candy, 5 and 5 for Olive) and recentres every child.
  On every call it gives the last child that rectangle as its grab rectangle.
  Outside the Case, Reframed extends the treat's grab rectangle to 34 rows
  (Olive) or 25 rows (Popcorn and Cotton Candy) so that a press on the visible
  treats takes one; see
  [the original defect](bugs/original/treats-taken-only-at-the-top-of-the-box.md).
- **Adjectives:** boxes set 2 = 32; treats set 2 = 33 and 12 = 100.

  | Module | 6 | 7 (box / treat) | Treat 11 | Treat 13 |
  | --- | ---: | --- | --- | --- |
  | Beef | 9 | 1 | 90–100 | 90–100 |
  | Bone | 0 | 1 | 90–100 | 90–100 |
  | Chicken | 9 | 0 | 90–100 | 90–100 |
  | Fish | 4 | 2 | 90–100 | 90–100 |
  | Healthy | 9 | 28 / 0 | 70–80 | 90–100 |
  | Popcorn | 0 | 5 | 90–100 | 10–20 |
  | Cotton Candy | 7 | 5 | 90–100 | 10–20 |
  | Olive Treat Dish | 3 | 2 | 90–100 | 90–100 |
  | Candy Hearts | box 9; treat 7, 0 or 4 by heart | 5 | 90–100 | 90–100 |

  Boxes draw 8 and 9 (55–65), 10 (28–32), 11 (90–100), 19 (15–25) and 26
  (5–15). Treats draw 8 (5–10), 9 (5–15), 10 (28–32), 23 and 26 (15–25). Candy
  Hearts treats also set 17 = 5.
- **Treat resources:** one filmstrip with module-local tables and the banner
  list, from fixed paths. Cotton Candy's treat lives in the Popcorn folder
  (`TBox_P1\Trea_C2.spr`) and Healthy's under `\Art\NewDownloads\`. A Candy
  Hearts treat picks one of three hearts and a random banner line. While it is
  held, its Host `+8` copies that line into the shared event banner.
- **Foley:** pickups play sound 4 or 5; drops and slides play the surface sound
  and then one of four drop sounds. Olive plays one sound, and only on a type 3
  cell or above speed 10.
- **Eating:** a treat is ordinary food to the pet code. `Pet +4d4`/`+4d8` read
  its adjectives through the toy virtuals.
- **Bacon Treat Box and Spider Snacks Box:** these two were compiled against a
  newer SDK. Their adjectives are the Beef values (box and treat 6 = 9, 7 = 1).
  Both classes also override:
  - `+40`: recentre the draw rectangle on the point through `+2c` and `+4c(1)`
    and return the point unchanged, without Alpo's hold-point offset
    (`4a82b0`);
  - `+198`: the base pickup, then `Reset(1)`, a default grabbed group, `+1f8`
    and the event banner copy. Bacon's box calls ToySprite's full pickup
    (`4ebad0`, which already plays `GrabbedA`) and then its own group; the
    other three call Alpo's (`4a76f0`);
  - `+19c`: Alpo's release (`4a7720`), then `Reset(0)` and the dropped and
    resting groups. Unlike ToySprite's (`4ebb50`), it never calls `+208`;
  - `+200`: ToySprite's Host removal (`4ebe10`) with the module's own default
    groups.

  | Module and class | Grabbed | Dropped | Resting |
  | --- | --- | --- | --- |
  | Bacon box | `BaconTreatsBagGrabbedstill` | `BaconTreatsBagDropanim` | `BaconTreatsBagstill` |
  | Bacon treat | `BaconTreatHeldstill` | `BaconTreatDropanim` | `BaconTreatstill` |
  | Spider Snacks box and treat | `GrabbedAstill` | `DroppedAanim` | `RestingAstill` |

  Bacon's treat `+2e0` also loads `Sounds_Trea_B2.txt`, from
  `\Art\Sprites\Toyz\Trea_B2\`. Bacon's box `+2e0` (`100015f0`) is
  `InitToyResources` with the fixed name `TBox_B2` and module filmstrip tables:
  `TBox_B2.spr`, `TBox_B2_Away.spr`, the sound list and the banner list. Spider
  Snacks keeps the exe loader for its box. Bacon's `+2cc` (an `AwayA`
  comment-index offset into `+2d0`) has no caller in the port yet.

## Sprite_Food in the port

`web/petz/native-sprite-food.js` recovers `Sprite_Food` (`49b1a0..49b383`) and the
`Sprite_Crum` it hands out (`49afd0..49b19c`) for the Cheese module. They
register as kinds `food` and `crumb`.

- **Two classes:** `GetSprite` selector 0 builds the cheese (`0x3c74` bytes,
  head at `0x3c68`); selector 1 builds a crumb (`0x3c7c`, head at `0x3c70`).
  LoadInfo names `Sprite_Food_C1` and `Sprite_Crum_C1`.
- **Sprite_Food** is ToySprite plus `GetNewCrum` (`+2ec`, `49b330`) and a pure
  `+2f0`. The module adds `+2e4` adjectives and `+2f0`, which runs
  `DLLNew(2, own path, 1)` like a treat box. `GetNewCrum` gives the crumb
  `InitToy(1, 0)` and centres it on the cheese. The crumb joins no Host.
- **Sprite_Crum** overrides only the grab and drop groups (`+198` `49b160`,
  `+19c` `49b180`). They play `Grabbed`, `Dropped` and `Resting` A or B by the
  variant at `3c68`, which the module's `+2e4` draws (`rand % 2`) on every
  call. The module's `+2e0` loads `Food_C1\Crum_C1.spr` and its banner list.
- **Adjectives:** cheese 2 = 14, crumb 2 = 15; both 6 = 4, 7 = 7 and 12 = 100.
  The cheese's 8 and 9 are 35–45, the crumb's 5–15; 11 is 90–100 for the
  cheese and 85–95 for the crumb.
- **Who asks for crumbs:** only the Mouse's state 4 (`52c6ec`), when its target
  is food (adjective 2 = 14) and that target's adjective 8 is above 10. The
  Mouse then retargets to the crumb. No pet code asks for crumbs.
- **Live:** with the Cheese as the only food, the hungry saved test male cat
  takes the eat goal (23) for it but snubs it (Plan 86, Pet `+4dc` rejects it)
  for 3,000 updates without a native boundary. No run has had a pet eat it.

## Sprite_HotC in the port

`web/petz/native-sprite-hotc.js` recovers `Sprite_HotC` (`49c6a0..49ca46`) for the
Hearts, Stars and Striped Mug modules. They register as kind `hotc`.

- **Two bases:** the class derives from `ToySprite` and from
  `SpriteDrinkable`. The drinkable subobject sits at `3c68`; its table
  (`5b06ec`) is `DoDrink` (`49c900`) and `IsMoreToDrink` (`49c930`). Both
  tables' RTTI locators name `Sprite_HotC`.
- **Module layout:** all three `GetSprite` bodies allocate `0x3c84` bytes, put
  the reference head at `0x3c78` and publish module tables
  `0x24c0`/`0x248c`/`0x247c`/`0x2460`, plus their own copy of the drinkable
  table (`0x2470`) at `3c68`. LoadInfo names `Sprite_HotC_H1`, `_S1` and `_S2`.
- **Constructor tail:** bytes `365c`/`365d`/`365e`/`3660`, `366c = 5`, and the
  drunk flag `3c6c = 0` (full). It draws no `rand`.
- **Groups:** every group comes in pairs indexed by `3c6c`: `A` while full,
  `E` once drunk (`646250..646274`). Grab (`+198`, `49c860`), drop (`+19c`,
  `49c880`) and host removal (`+200`, `49ca00`) pass the pair to ToySprite's
  bodies. `SetUsed` (`+274`, `49c8a0`) plays `Animate` then `Resting` once the
  current sequence has ended, and foley `(1, -1)` every time.
- **Drinking:** `DoDrink` shows `DrinkA` and sets `3c6c` only while it is 0,
  so the first sip empties the mug. `IsMoreToDrink` is `3c6c == 0`.
- **Refilling:** `AddInHostExtraCode` (`+1fc`, `49c9a0`) casts the host to
  `AlpoSprite`, clears `3c6c` when its adjective 0 is 4 or 5 (the food bowls'
  rule), then runs ToySprite's `4ebdb0`.
- **Eat offset (`+258`, `49c940`):** like `Sprite_Bowl`'s `4a2630`, but the
  facing is clamped to ±20 instead of ±50.
- **Adjectives (`+2e4`, module `10001110`):** 2 = 5, 6 = 10 (Hearts), 5
  (Stars) or 3 (Striped), 7 = 4, then 8 (55–65), 9 (70–80), 10 (26–30), 11
  (90–100), 12 (75–85), 13 (5–15) and 26 (15–25).
- **Foley (`+2a8`, module `10001220`):** drops (1) and slides (4) play the
  surface sound, then a mug sound on an area cell of type 3 or above speed 10.
  Hearts draws `rand % 2` (two water sounds); Stars and Striped always play
  sound 0. Other events use the shared Alpo foley.
- **State 37:** the drinkable cast returns the subobject at `3c68`, so a pet
  drinks (action `0x19d`) and State 37 calls its `[0]` and `[4]`. Because the
  mug's adjective 2 is 5, State 37 also tries its `Sprite_Bowl` cast for the
  medicated check; that cast is null. Plan 24 reads the mug's own `+258`.
- **Placement:** no default Suitcase row names a mug and no starter room
  places one. The modules travel with the Family Room toy resources, like the bowls.

## Rays imported through File Manager

Import a supported toy file to use it. Reframed includes no ray files, added
Case defaults or automatic unlocks for these toys. The [importer](../../../web/petz/browser-item-file.js)
checks the program fingerprint and both sprite keys. A matching name or ID
alone cannot give an ordinary bottle a ray effect.

- Release the Despawn Phaser to send a pet back to the Case. A pet dropping
  this version cannot fire it.
- The Pet Despawn Phaser also fires when a pet lets go. It can hit the
  firing pet or another pet.
- The Sleep Ray starts the normal sleep goal. It leaves energy unchanged
  and lets the pet wake naturally.

The [projectile](../../../web/petz/native-sprite-spray.js) uses its whole
moving rectangle and can hit each eligible pet once per shot. The normal
Case cover test applies. Held pets, pets entering the door and parents
linked to dependent young are excluded. Phaser hits follow normal pet
removal and save processing. The [sleep reaction](../../../web/petz/native-pet-discipline.js)
uses goal 86 without water discipline. [Tests](../../../tests/petz/native-garden-toys.test.mjs)
cover both shooters, repeat hits and pets already sleeping.

## Sprite_Spra and Sprite_Mist in the port

`web/petz/native-sprite-spray.js` recovers the bottle base `Sprite_Spra`
(`4a3890..4a3b64`) and the `Sprite_Mist` it sprays (`4a3050..4a37f2`) for the
Water Spray Bottle module. They register as kinds `spra` and `mist`. The
module travels with the Family Room toy resources, so a press on its Case row
builds it. The bottle's base class and the mist are described in
[Traced bottle base: Sprite_Spra and mist activation](sprite-bases-grooming-garden-and-creatures.md#traced-bottle-base-sprite_spra-and-mist-activation).

- **Two classes:** `GetSprite` selector 0 builds the bottle (`0x3c7c` bytes,
  head at `0x3c70`); selector 1 builds the mist (`0x3c84`, head at `0x3c78`).
  LoadInfo names `Sprite_Spra_W1` and `Sprite_Mist_W1`.
- **Sprite_Spra** is ToySprite apart from deletion, `SetShouldIBeDeleted`
  (`+6c`, `499cc0`), `RunClicksDropped` (`+19c`, `4a3a80`),
  `GetDontBringToScreenSaver` (`+2dc`), `InitToyHostStuff` (`+2e8`, `4a3a30`)
  and the pure factory `+2ec`. Its constructor tail sets `365c`/`365d`/`365e`/
  `3660`, `366c = 5` and clears the mist pointer `3c68`.
- **Module bottle bodies:** `+2e4` (`100012d0`) writes 2 = 27, 6 = 5, 7 = 14,
  8 = 50, 9 = 80, 10 = 28–32, 11 = 20, 18 = 100, 19 = 40, 26 = 20, 32 = 40 and
  14 = 20–30. Adjective 18 = 100 is what makes a pet treat the bottle as a
  punisher. `+2a8` (`100013c0`) plays sound 0 after the surface sound on a
  drop and uses the shared Alpo foley otherwise. `+2ec` (`100015e0`) runs
  `DLLNew(2, own path, 1)` and casts the result to `ToySprite`.
- **Sprite_Mist** is ToySprite apart from deletion and its Host
  `RunUpdate` (`4a31f0`). Its constructor clears `Clipable`, `Physical`,
  `Saveable` and `Grabable` (`3665`/`366a`/`3669`/`3667`) and `3c68..3c74`.
  The module's `+2e0` (`10001110`) loads only `Spra_W1\Mist_W1.spr`; the mist
  has no sound list and no banners. Its `+2e4` (`100011d0`) writes 2 = 28,
  4 = 100, 6 = 5, 7 = 14, 8 = 75–85, 9 = 5–15, 11 = 15–25, 32 = 55–65 and
  14 = 90–100, and then, whatever its argument, the offsets `3c70 = −53` and
  `3c74 = −23`.
- **Spraying:** releasing the bottle restarts the mist beside it; the mist's
  frame 2 sends event 14 to the pets it overlaps. See
  [Spraying](../pets/petting-and-cursor.md#petting-through-the-shared-world).
- **Deletion:** the bottle forwards `SetShouldIBeDeleted` to the mist first,
  then to itself; neither destroys the mist directly.
- **The other three bottles** build the same two classes and register as the
  same kinds. Flea Spray and Perfume Spray use the Water Spray Bottle's table
  addresses; the Love Potion's are its own (bottle `38b4`, mist `3560`, the
  selector 2/3 table `3500`, names at `5144`). Their module bodies:

  | Module | Bottle `+2e4` | Mist `+2e4` | Mist offsets | `+2a8` sound |
  | --- | --- | --- | --- | --- |
  | Flea Spray | `100012f0`: 2 = 27, 6 = 0, 7 = 26, 8 = 40, 9 = 40, 10 = 28–32, 16 = 100, 15 = 20, 18 = 40, 26 = 20, 32 = 20, 14 = 10–20 | `100011d0`: 2 = 28, 4 = 100, 6 = 10, 7 = 23, 8 = 75–85, 9 = 5–15, 15 = 15–25, 18 = 35–45, 32 = 55–65, 14 = 90–100 | −25, −25 | sound 0 (the Water Spray Bottle's bytes) |
  | Perfume Spray | `100012e0`: 2 = 27, 6 = 7, 8 = 40, 9 = 40, 10 = 28–32, 15 = 20, 26 = 20, 32 = 20, 14 = 10–20, 17 = 50 | `100011d0`: as Flea's without 18, with 6 = 7 and 17 = 50 | −40, −20 | `rand % 2` of two |
  | Love Potion | `10001ad0`: as Perfume's, but 17 = 65–99 | `100011d0`: as Perfume's, but 15 = 45–55 and 17 = 65–99 | −40, −20 | `rand % 2` of two |

  The mists load `Spra_F1\Mist_F1.spr`, `Spra_P1\Mist_P1.spr` and
  `\Art\NewDownloads\Toyz\Spra_L1\Mist_L1.spr`. The Perfume and Love Potion
  bottles never write adjective 7, so it keeps −1.
- **What each bottle does to a pet** is chosen by the bottle's adjectives in the
  event dispatch (`5002bc`, `5002d7`): 18 = 100 calls Pet `+7b4` (Water), 16 =
  100 calls Pet `+7c4` (Flea), and an adjective 17 other than 0 or −1 calls Pet
  `+7a0` (Perfume, Love Potion). See
  [Spraying with the other bottles](../pets/petting-and-cursor.md#spraying-with-the-other-bottles).
- **The Love Potion's mist update** (`Host::RunUpdate`, module `100012f0`) is the
  engine update (`4a31f0`) with two differences: after a hit it runs a romance
  step on the sprayed pet, and its bowl branch drops the "target adjective 7 is
  not 4" gate. The gate makes no difference there: with the mist's adjective
  7 = 23 only bowls with adjective 7 = 6 are changed. The port selects both
  with the module's `love` flag.
- **Case placement:** none of the three is a Case default. Released over the
  open Case, each is remembered by Case Host `+14` (`4e2560`) like any toy, and
  pressing its new row takes a fresh bottle out.

## Feeding toys

Feeding needs these families. All of their class code is in the executable, and
each is small:

| Purpose | Toys | Class | Notes |
| --- | --- | --- | --- |
| Food and water bowls | Blue Dog Food Bowl, Gray Dog Food Bowl, Green Cat Food Bowl, Red Cat Food Bowl, Plate of Leftovers, Brown Water Bowl, White Water Bowl | `Sprite_Bowl` (15 bodies) | Exports `Eat`, `GetEatOffset`, `GetEatenSize`, `GetFullyEatenSize`, `IncrementSize`, `SetUsed`, `SetRush`, `SetMedicated`, host add/remove and click handlers: the `+2f4`/`+2f8` checks State 37 calls. |
| Same class, other use | Catnip Plant, Flowers | `Sprite_Bowl` | Both are built. Catnip has original self-regrowth, ten-unit bites, feeding geometry and sounds; see below and [the garden toys](#the-garden-toys-in-the-port). |
| Bowl treatment | Medicine Bottle | Direct `ToySprite` subclass `Sprite_Botl_M1` | Held above an eligible overlapping bowl, it turns over and doses the bowl through `SetMedicated(1)` and `SetUsed(0)`. Both browser runtimes pass real Case acquisition, dosing, same-ID refresh restoration, re-dosing and native cleanup. Published with its original art and sounds. Bottle and bowl identities persist across refresh; the original bowl medication flag is transient. Natural pet consumption and curing were not observed. |
| Treat boxes and the treats they create | 11 treat boxes (Bacon, Beef, Bone, Chicken, Cotton Candy, Fish, Healthy, Popcorn, Spider Snacks, Candy Hearts, Olive Treat Dish) | `Sprite_TBox` (`GetNewTrea`, `MoveAlpoInside`, `GetDropTest`), `Sprite_Trea` | The treat is a second class in the same module. All eleven are built; see [Sprite_TBox in the port](#sprite_tbox-in-the-port). |
| Cheese crumbs | Cheese | `Sprite_Food` (`GetNewCrum`), `Sprite_Crum` | Built; see [Sprite_Food in the port](#sprite_food-in-the-port). |
| Drinks | Hearts Mug, Stars Mug, Striped Mug | `Sprite_HotC` (`DoDrink`, `IsMoreToDrink`), `SpriteDrinkable` | Built; see [Sprite_HotC in the port](#sprite_hotc-in-the-port). State 37 casts a mug to its `SpriteDrinkable` subobject. |
| Milk | Milk Bottle | `Sprite_Milk` | Constructed. It is the suckle target: see [The Milk Bottle and suckling](#the-milk-bottle-and-suckling). |
| Fish food | Fish Food, Goldfish Bowl | module classes with `Sprite_FishInterface` | Published: native feeding, nested Fish movement, dual-film swimming and same-identity refresh pass in both browser runtimes. |

### The Milk Bottle and suckling

Pets drink from the Milk Bottle by suckling, not through State 37. Plan 94
`suckleSprite` and State 67 (`suckle`) were first read as nursing from a
mother, but the suckle goal's filter (`54ebc0`) accepts only a first target
whose adjective 2 is 18. Only the Milk Bottle module sets that value (its
`+2e4`, `10001110`). The filter also requires the second target to be the
cursor, so the player holds the bottle.

The bottle's EdibleSprite slots (`5b0e28`) are `+2f0` `AlignToPet` (`4ecc30`),
`+2f4` `FindClosestPet` (`4ed080`), `+2f8` `PutToyInMouth` (`4ed1c0`), `+2fc`
`PutToyInHand` (`4ed290`), `+300` (`4ed340`), `+304`
`GetToyDistFromPetMouth` (`4ed570`), `+308` `GetHandDistFromPetMouth`
(`4ed620`), `+30c` (`4ed6c0`), `+310` `AlignToPoints` (`4ed740`) and `+314`
`GetSnapToUBall` (`4edbc0`). In the port
([`native-edible-toy-clicks.js`](../../../web/petz/native-edible-toy-clicks.js)):
- Plan 94 phases 5 and 21 read the bottle's `+304`: the distance from the
  bottle's ball (`3c68`) to the pet's drink ball (19 for adjective 2 = 18).
- State 67 reads the bottle's `+308` each update: the distance from the mouse
  point to that pet ball. For a pet that is not an infant, over 75 or a
  1-in-201 roll starts the nursing action (`0x119`); over 100 ends with 4.
  The first and every tenth completed suckle run Pet `+4d8` with the bottle.
- State 67's entry stores the pet at the bottle's `3ca0` (mode 3). While the
  cursor holds the bottle, its held update (`4ec930`) then takes the
  drinking-pet branch (`4ec970`): aim targets from `3c84`, `3c90` and `3c78`,
  then, because byte `3c70` is set, `+310` places the bottle on the pet's ball
  under the mouse with the profile's first byte set, and `+208` clips it.
  Without `3c70` (Bone, Stick) the branch calls `+300` and `+2f8` instead (see
  below).
- The cursor pickup of the bottle works (see
  [EdibleSprite pickup and release](#ediblesprite-pickup-and-release)). With
  no drinking pet, the held update (`4eca81..4ecb44`) runs `+2f4`, which
  returns the closest pet by `+304` however far away it is, then `+310` with
  the profile (byte 0 = 0, byte 1 = 1, byte c = 1, byte d = 0; aims and reach
  from the toy) and `+2fc`, which moves the bottle so its ball `3c6c` is under
  the mouse. With no pet in the scene it re-links the cursor at `3358` and
  zeroes aim target `1f58`.
- **The offer is social awareness's event 20.** Pet `576cd0` posts event 20
  every fifth update (`3e1c % 5`, `577173`) and adds the cursor's held sprite
  (`66a094`) to its candidates. Each candidate inside the pet's near or far
  rectangle goes to the pet's queue as `+790(20, sprite, cursor)` (`5774f6`).
  The goal search then passes 20 as the filter's priority, which is the only
  value the suckle filter accepts. No other executable code posts event 20
  (the Auto-Rolling Ball module posts it for itself, which the filter's
  adjective test rejects). The port already had this path, so holding the
  bottle near a pet is the whole trigger.
- **State 68 (`5bf6c4`, `5787b0..578a28`):** State 67 enters it when the
  cursor no longer holds the bottle (`+330`) and the pet is a cat (adjective 1
  = 0) with Shell `+30` set and no infant flag. It first puts the bottle in
  the cat's mouth with `+394(bottle, ball 19, 0, -1, 0, 1, 0)`. Entry zeroes
  the suckle count `4b68`, stores the cat at the bottle's `3ca0` (mode
  `3ca4` = 3), runs `+3ac`, hides the cat's ball 19 and the bottle's ball 3,
  calls the bottle's `+2a8(0, -1)` and requests action 0x11a. Exit drops what
  the cat holds (`+3a0(-1, 666)`), shows both balls again and clears `3ca0`,
  `3ca4` and the bottle's `+2a8(5, -1)`. Each update ends the goal with 4 once
  the cursor holds the bottle again; otherwise it runs State 67's
  completed-script loop (`+4d8` on every tenth, the weaning roll, `+3bc` on a
  20% roll or `+3b8`) with action 0x11a and no infant test. Dogs, infants and a
  closed Shell end State 67 with 4 instead.
- **The bottle in a pet's mouth (`+2f0` AlignToPet, `4ecc30`):** the pet update
  (`4d31fe..4d3273`) calls the carried sprite's `+2f0(pet, enabled, mouth,
  still)` when its adjective 0 is 6 and adjective 5 is 100, as the bottle's
  are. Mode `3ca4` 2 places the toy between pet balls 21 and 20 (`+310`,
  midpoint profile). Mode 3 (suckling) sets aim targets `1f58` = 12 and `1ea0`
  = 64, turns the toy from ball 20 toward the drink ball and calls `+2f8`.
  Other modes copy the pet's angles `31fc`/`31f8`/`3200` (plus `3210`/`320c`/
  `3214` for the mouth ball; the second is 666 when `still` is set) through
  `+110` and take the aim targets from the mode's rows at `3c88`, `3c94` and
  `3c7c`. The pet then marks the toy's rectangle (`+48`) and region (`+44`)
  dirty.
- **`+2f8` PutToyInMouth (`4ed1c0`)** moves the toy so its `3c68` ball lands
  on the pet's drink ball. **`+300` (`4ed340`)** turns it toward the pet:
  `+300` and AlignToPet mode 3 share the turn. It takes the toy's yaw `31f8`
  through the `490590` cosine table (`669474`), divides by 5 and sets aim
  targets `298` = `round(atan2(length, dx) * 256 / 2π) − 64` and `350` =
  `round(atan2(cosine term, dy) * 256 / 2π)`, rounded half away from zero.
  `length` is `trunc(sqrt(term² + dy²))`. It is skipped when either pair is
  all zero. `+300` then moves the toy under the mouse (`+2fc`). All four
  EdibleSprite modules import these three bodies. Their goal-target,
  attachment, shift-sprite and draw slots (`+10`, `+1c`, `+20`, `+26c`,
  `+270`, `+214`, `+220`, `+280`, `+288`, `+fc`, `+104`, `+10c`, `+28`, `+3c`,
  `+40`, `+44`, `+48`, `+70`) are the Brush's bodies, so the port's shared
  dispatchers accept them too.
- **Live:** in `tests/petz/native-pet-milk-suckle-original.test.mjs` the player
  puts a Milk Bottle into the Case, takes it back out with a real press and
  holds it in front of the built test male cat at age 20, clear of the Case.
  Only the mouse moves. The suckle goal (Plan 94, the bottle and the cursor as
  targets) runs during the offer and State 67 follows; let go mid-suckle, he
  takes the bottle in his mouth and keeps drinking in State 68 until the cursor
  takes it back, and fullness rises through Pet `+4d8` (see
  [the test](../testing/toys.md#milk-bottle-suckle-observation)). State 67
  enters State 68 after its `+394` call whatever that call does, so a let-go
  bottle that AttachSprite refuses leaves him in State 68 without it.

## EdibleSprite pickup and release

Bone, Fish Bone, Stick, Driftwood, Milk Bottle and Tug Toy are `ToySprite3D`
(EdibleSprite, root `5bc1c8`) classes. The balls and the Family Room toys
import ToySprite's pickup `4ebad0` and release `4ebb50`; these modules import
EdibleSprite's own bodies instead. Their `+10`, `+240`, `+224`, `+274`,
`+298`, `+1a4` and `+1bc` are the same Alpo bodies as the other toys.
[`native-edible-toy-clicks.js`](../../../web/petz/native-edible-toy-clicks.js)
holds them:

- **RunClicksGrabbed (`+198`, `4ec6b0`):** `4ebad0` instruction for
  instruction, then the holder link at `3358` is set to the cursor when `+21c`
  is the cursor, otherwise cleared.
- **RunClicksDropped (`+19c`, `4ec7a0`):** `4ebb50`, then `3358` is cleared and
  `3ca0` (the drinking pet) zeroed. Above speed 30 (`5bc158`) the toy spins:
  adjective 10 = 3 and a drift target on the `298` fudger of `r%16 + 16`,
  negated when the first draw's `r%2` is 0. Otherwise adjective 10 = 40, then
  `+110(+328(1), +32c(1), +330(1), 0)` (called in the order `+330`, `+32c`,
  `+328`) and zero aim targets on `1f58`, `1de8` and `1ea0`.
- **Held update (`+2ec`, `4ec930`):** only Milk's Host `+8` (`4a5b30`) calls
  it. See [The Milk Bottle and suckling](#the-milk-bottle-and-suckling).

The pickup and release routes go through `native-toy-update-virtuals.js` and
the spawn dispatcher. Related routes reach the shared Alpo bodies: a pet
walking into a lying starter or ball toy (`+298`/`+274`), a toy dropped on a
lying starter, ball or Footprint sprite (`+1bc`/`+1a4`), a pet holding a Tug
Toy or Bone when the player clicks it (user tugging `+10`/`+224`), and the
goal filters' `+240` (`4b2670`).

## The Auto-Rolling Ball in the port

`Sprite_Ball_A1` has no EXE family: the module derives directly from
`ToySprite3D`. It registers as starter kind `autoroll`.
[`native-auto-rolling-ball.js`](../../../web/petz/native-auto-rolling-ball.js)
holds the module bodies and the EXE `XRotation` bodies they call.

- **Construction (`GetSprite` `100028f0`, constructor `10001110`):** `0x3d1c`
  bytes. ToySprite3D's constructor (`4ebf50`), then module tables
  `4530`/`44fc`/`44ec`/`44dc` and virtual bases `{-0x130, 0x3be0}` and
  `{-4, 0x8dc}`, so the reference head is at `3d10`. Bytes `365c`..`3660` and
  `366a` = 1, `366c` = 5, `3c68` = `3c6c` = 0, one `rand` for the heading
  (`3bd8` = `r%6 - 3`), then zero speed ramp (`3ca8`) and drift (`3cb0`), an
  identity orientation at `3cb8` (3×3 doubles) and zero counters
  `3d00`/`3d04`/`3d08` and byte `3d0c`.
- **Resources:** `InitToyResources` `4ec1c0` with LoadString 1002 = `Ball_A1`.
  `+2e4` (`10001360`) passes `Ball_A1` and `0x3d1c` to `+318` (`4ec320`), which
  loads the module's own LnZ, BHD, BDT, script and `JOWL2` texture. The module
  travels in the starter-toy packet.
- **Property rows (`+2e4`):** 2 = 1, 6 = 3, 7 = 9; 8 and 9: r%11+40; 10:
  r%5+28; 19: r%11+50; 23: r%11+20; 25, 26, 27: r%11+90; 32: r%11+30; 35:
  r%11+90; then 36 = 100.
- **Host `+8` (`100014f0`):** the Alpo update. When nothing holds the ball, the
  orientation is turned about the axis `(−sin d, 0, −cos d)` by `speed × 0.05`
  (`AxisRotate` `475cc0`, `AsRotation` `475f30`) and multiplied in (`A = M·A`,
  with the module's own summation order). `ConvertTo` (`475500`, Euler order
  `0x14`) gives three signed bytes for the `350`, `1e0` and `298` fudgers
  (`SetFudgerNow`). Every 50 updates (`3d00`) and with every roll sound the
  matrix is re-orthogonalised (`4751a0`, two series terms). Roll sounds play
  through `+2a4` when nothing holds the ball (`3320`): sound 1 above speed 5
  (next in 10 updates), sound 0 above 2 (12), sound 2 while moving (14). Every
  `r%10 + 10` updates (`3d04`) it runs the collision check `+334` and, above
  speed 2, a 10% chance pushes event 20 to the pets. The tail is the
  ToySprite3D one (flags, `PopScriptOnHoldPoint`, `+1ac`).
- **DoPhysics (`+2bc`, `10001ae0`):** after a drop, or while outside the
  playpen or above the area horizon, the ordinary Alpo physics runs until the
  ball rests on the floor. The horizon is Area `+c4` (`4afe60`, imported by
  the Family Room, Adoption Center and Nursery): the surface map's cached
  average horizon (`4eb560`). Then the ball propels itself. The ramp `3ca8`
  grows by 0.1 to at most 8 and the drift `3cb0` by ±0.025 within ±0.2. The
  speed is damped by adjective 10 and raised back to the ramp, which also
  steers by the drift. `SmoothPolarOffset` (`4ac660`) moves it. Hitting a
  playpen edge or the horizon reflects the heading, moves the ball back
  inside, resets ramp and drift, scales the speed by adjective 26, adds
  `(r%100)/100 − 0.5` to the heading, sets the bounced byte, pushes event 6
  above speed 10 and plays foley 4.
- **Release (`+19c`, `100018f0`):** EdibleSprite release, a new heading
  `r%6 − 3` when the ball is stopped, and zero ramp, drift and `3d08`.
- **Clip (`+208`, `10001960`):** keeps the draw rectangle, inset by 5, inside
  the playpen. `+2b0` (`10001ac0`) returns no free ball.
- **Collisions (`+334`, `10002070`):** for every sprite overlapping the draw
  rectangle inset by 20:
  - a sleeping pet gets goal 92;
  - an awake pet, on a 20% chance while the ball moves and when the pet faces
    more than 75 away from the ball (`PtToPtAngle` `4b60e0`), gets goal 65
    above speed 8, otherwise 92;
  - a toy whose adjective 8 is below 100 and that nothing holds is kicked:
    `+274` (and event 20) on a 50% chance, then `AddVelocity` (`4a8c10`) with
    the full or half speed. The ball turns away, keeps 70% of its speed and
    ramp and plays foley 1.
- **Pet goal (`+338`, `10002580`):** skipped for a pet with byte `3e0c` set, a
  disabled goal manager or a current goal above priority 98. Goal 65 is
  `GoalToken(65, 100, ball, ball, −1, −1, −1)`; goal 92 is
  `GoalToken(92, 100, ball, empty, 510, 0, −1)` followed by the pet's
  `DetachSprites(−1, 666)`.

## The Music Box in the port

The pet dancing plan uses the actual viewport rectangle to decide whether to
continue dancing or return toward the box. At least 30 pixels of overlap on
both axes keeps the current dance; the port's incorrect rectangle property
reads are corrected. Canonical-storage and original-binary regressions cover
this decision; a new live dancing acceptance check remains separate.

The open box's change-music button opens a native track menu. Its rows come
from the live Songz path vector, using filename labels without `.wav`; all 19
original tracks, including the two jingles, are available. A check marks the
current track. Selection uses the existing looping sound, love-song
classification, button animation, countdown, Foley and pet-event paths;
selecting the current track restarts it. Escape/cancellation leaves playback
and RNG unchanged. A muted selection updates the chosen track and love-song
classification, then the normal sound-option path resumes that track when
sound is enabled. Lid clicks and random pet-use choices retain native behavior.

This selector is an intentional port feature. A user-added catalog larger than
the reserved 256 commands retains the original next-track cycling behavior;
no rows are silently hidden, and no pagination or music-import feature is added.
Retired, moved, closed or held targets cannot receive stale selections, and
native destruction clears the pending choice before freeing song storage.
See [track-selection checks](../testing/music-box-and-mods.md#music-box-track-selection).

`Music Box.toy` (`Sprite_MBox_H1`) is a `ToySprite` module with no EXE family.
Against the Blue Dog Brush its tables differ only in the module's own slots,
so the port builds it as the Family Room toy kind `musicbox`. Every routing
site that already knows the Family Room toys reaches the shared bodies, and
[`native-music-box.js`](../../../web/petz/native-music-box.js)
holds the module's own bodies. Its behaviour is in
[`native-music-box-behavior.js`](../../../web/petz/native-music-box-behavior.js).
Addresses are Music Box module addresses (`1000xxxx`, written without the
prefix).

**Layout and construction:**

- `GetSprite` (`4070`) allocates `0x3cf4` bytes. The constructor (`1110`)
  runs ToySprite `4eb7d0` and takes a `PetzNew(0)` song vector at `3cb4`
  (count `3cb8`, capacity `3cbc`). It then publishes the tables
  `6598`/`6564`/`6554`/`6544`, with virtual bases `6894`/`688c` and the
  reference head at `3ce8`. It sets flags `365c` to `3660` and `366a` to 1,
  sets `366c` to 5 and zeroes the tail.
- Fields:

  | Field | Meaning |
  | --- | --- |
  | `3c70` | lid toggle request |
  | `3c71` | open |
  | `3c72` | playing |
  | `3c73` | love song |
  | `3c74` | sound on |
  | `3c78..3c84` | lid rectangle |
  | `3c88..3c94` | button rectangle |
  | `3c98`, `3ca0` | button redraw flag and frame |
  | `3c9c` | the `PushA` frame index |
  | `3ca4` | the `PushA` frame count |
  | `3ca8` | current song |
  | `3cac` | play countdown |
  | `3cb0` | song count |
  | `3cc0` | eight patch stamps |
  | `3ce0`, `3ce4` | patched pet and its slot |

- Against the brush, only these root slots differ: `+74`, `+198`, `+19c`,
  `+1ac`, `+1b0`, `+1ec`, `+1fc`, `+268`, `+274` and `+2e4` are the module's
  own, and `+2a8` is the plain `PlayFoleySound` (`4a8ce0`).
- `+2e0` stays ToySprite `InitToyResources` (`4eb900`), which loads the
  `MBox_H1` art and sounds from the module.
- The class adds two slots: `+2ec` (is playing) and `+2f0` (mark a love
  song). Host `+0` RunClicks (`1a10`) and Host `+8` RunUpdate (`1cf0`) are
  its own.

**Resources and songs:**

- The whole module travels with the Family Room toy resources: 13 rows,
  including the cat and dog SCPs and the dog BHD/BDT.
- That platform is listed before the Case thumbnails, so the Case's default
  row builds a real box.
- Every `*.wav` in `Resource\Songz` is mounted as a loose file beside the
  Enchanted Box jingle: 19 files, in the installed directory's name order.

**Bodies:**

- **`+2e4` (`1410`):**
  - With its first argument set, it writes the property rows: adjective 2 =
    17, 6 = 0 and 7 = 13; 8 and 9 = `r%11+50`; 10 = `r%5+32`; 19 and 26 =
    `r%11+20`; 27 = `r%11+75`. These are the Enchanted Box's rows except
    adjective 2, which is 78 there.
  - Then, always, it reads the `PushA` frame index and count.
  - It calls `FindFiles::Find("\Resource\Songz\", "*.wav", 0)` and appends
    each found name to the vector as `ShlGlobals+38 + "\Resource\Songz\" +
    name` (256-byte rows).
  - It picks a random current song, runs `XSoundInit` on
    `Sounds_MBox_H1.txt` (a second time after `InitToyResources`) and zeroes
    the patch stamps.
  - Finally it calls `RegisterPlan(0x70, "MusicBox_plan")`,
    `RegisterState(0x61fd)` and `RegisterGoal(0x4e93,
    "MusicBox_behavior")`, each built at the same frame offset.
- **Host RunClicks (`1a10`):** it reacts only when nothing holds or stops a
  sprite and the host is an Area. A fresh ordinary or left-double press can
  operate it; accepting the double-click edge corrects the original omission.
  The original open-box button advances the song without an animation cooldown;
  the port defers the following playback work until a track is selected.
  - A click in the lid rectangle sets the toggle request and Shell `+514` =
    10.
  - An explicit track selection (or original cycling for an oversized catalog)
    uses the following native operations:
    - claims the user-stop reference (`66a098`);
    - marks the box playing (if it has songs) and sound on (if the options
      allow sound);
    - restarts the `PushA` animation;
    - stops its sounds, plays the chosen song and pushes event 17;
    - sets the countdown to `r%225+675`;
    - plays `lid1` or `lid2` (`r%2`, through `48c040`) and pushes event 13.
  - Then it calls `AlpoSprite::RunClicks`.
- **Host RunUpdate (`1cf0`):** it starts with `AlpoSprite::RunUpdate`.
  - Turning sound off in the options stops the song. Turning it back on
    replays the current song, with event 17.
  - A toggle request waits until the current animation ends, or for `SpinA`.
    Opening marks the box playing, plays the song with event 17 and sets the
    countdown. Closing stops the song. Either way it pushes `OpenA` or `ShutA`
    and plays a lid sound.
  - While the box plays, the countdown falls by one per update, starting in
    the update that opened it. Event 13 goes out whenever the countdown
    reaches a multiple of 60, and `SpinA` repeats. At zero the film resets
    and the song stops; the lid stays open.
  - Then it calls `+1f8` and, while the button animates, marks a dirty
    rectangle.
- **Songs:** `XSoundPlay` by file name (`48c680`) with `XSoundFX(100, 0, 0,
  loop)` on the box's own sound object. `+2f0` then sets `3c73` when the file
  name after the last `\` starts with `love` in any case. The original passes
  owner word 0; the port passes the box's own mixer, so that a box always
  stops its own song
  ([bug fix](bugs/original/music-box-keeps-playing-when-shut.md)).
  The Enchanted Box's looping jingle is started the same way and has the same
  fix
  ([bug fix](bugs/original/enchanted-box-keeps-playing-when-shut.md)).
- **`+74` (`2440`):** `AlpoSprite::Draw`, then, while the button animates, the
  `PushA` frame `3c9c+3ca0` over the button rectangle. The frame counter
  wraps at the frame count through an `idiv`, so a zero count faults.
- **`+198`/`+19c`:** ToySprite pickup and release. The groups are
  `GrabbedA`/`GrabbedB`, `DroppedA`/`DroppedB` and `RestingA`/`RestingB`, by
  lid state. A drop moves the hold point 5 pixels down.
- **`+1ac` (`2130`):** the button rectangle comes from the `PushA` frame,
  moved with the current frame. In an Area, the clip and lid rectangles are
  the draw rectangle's top 30 pixels when shut, or 40 when open.
- **`+1fc` (`23b0`):** `AddInHostExtraCode`. Inside a sprite host it stops the
  song, shows `ShutA` (when the host's `+10c` is 3) and clears the lid and
  sound flags.
- **`+1b0` (`1290`):** stops the song. Area exit (`4af3c0`) calls it for every
  sprite, so the music ends when the player leaves the room.
- **`+274` (`2300`):** a pet's use asks for the lid and picks a random song.
- **`+268` (`12c0`):** true while a love song plays. `PetSprite::HandleEvents`
  (`4ffea0`) reads it for event 17.
- **`+1ec` (`24c0`):** the Catz Plush `PatchDownloadedScripts` with the Music
  Box's own field offsets.

**Behaviour (goal `68a0`, plan `68cc`, state `68bc`):**

- **Filter (`26e0`) and IsWilling (`2c50`):** the Enchanted Box copies (see
  [game-runtime](../pets/breeding-and-litters.md#family-session-nursery-props-and-enchanted-box)),
  with the Music Box's RTTI. The first target needs adjective 2 = 17. Events
  4, 5, 6, 13, 20 and 21 give priority 98 and other events 25, so event 17
  (a song starts) is a low-priority offer.
- **Execute (`2b10`):** the plush Execute shape with three differences:
  - 30% of the priority-98 runs with a willing pet go to Respond;
  - `+1ec` receives the dog byte as `LoadDownloadedScripts`' second argument,
    with `_dog_mbox_h1.scp` or `_cat_mbox_h1.scp`;
  - the adjective test is 17.
- **Respond (`2d20`):** the existing `native-enchanted-box-music-action.js`
  body, with the module's own reference tables (`68e8`/`68fc`). It inserts
  one follow-up goal: 81, 24 (action 497), 91 or 96 (cats), 9 or 14, or 70.
- **Plan (`35f0`):**
  - Phase 8 walks to the box (`LocomoteToSprite1`). It runs when the pet
    comes back from off screen.
  - Phase 12 plays one downloaded action and enters the registered state,
    through plan `+c` (`3af0`, `PushCatAction`) or `+10` (`3bf0`,
    `PushDogAction`). The action depends on biorhythm 0, traits 0 and 2 and
    emotions 4 and 6. Dogs get 100006, 100009, 100011, 100012 or 100015; cats
    get the same minus 3. A very energetic pet may also set biorhythm 0 to
    89, and a less energetic one to 29.
  - Phase 13 waits while the box plays and the pet stays on screen. Off
    screen, it goes back to phase 8. When the music stops, it goes to phase
    16.
  - Phase 16 queues action 1 in the registered state through `+14` (`3cf0`)
    and looks at the box.
  - Phase 20 releases the goal target.
- **State (`3e30`):** `StateMetascript` (State 1, `504250`) reduced to entry,
  exit, head tracking on cues 5 and 4, and the cue-6 toss of the second
  target. The toss sets speed `rand2(5,20)`, turns its angle from the pet and
  calls its `+274`, which for the Music Box opens or shuts the lid.
- **The Enchanted Box's copies:** the Enchanted Box registers the same goal,
  plan and state from its own tables (`68dc`, `6908`, `68f8`), 0xd0 bytes
  lower. They are byte-identical apart from the plan's jump table encoding,
  so the port runs both modules' descriptors through these bodies.

**Live run** (`tests/petz/native-music-box-original.test.mjs`, about six minutes),
with the built test male cat in the Family
Room and only the Shell's mouse fields changing:

- The player presses the Case's Music Box row. A box comes out on the cursor
  with all 19 songs listed. It is carried beside the pet and dropped.
- A click on its lid opens it in the next update. It plays `Pop.wav` by file
  name: the file is opened and a DirectSound buffer plays it with the looping
  flag (result 0). The countdown is 751.
- The pet is given prior acquaintance with the box through the original
  Personality learn, as the plush observation does, because events from an
  unknown toy go to the target reaction (see
  [quirks](../original-game/quirks.md#pets-ignore-a-toy-they-have-never-met)).
- Event 17 offers the music goal at priority 25 after 93 updates. At 127,
  event 13 offers it at 98 and it runs: `+1ec` loads the 14 downloaded actions
  of `_cat_mbox_h1.scp` into the cat and `MusicBox_plan` starts.
- The cat walks to the box. At 411 it enters the Music Box state and plays a
  downloaded action.
- Respond's follow-up goals 70 and 96 also appear. Native save and reload
  pass.

**Dogs (original bug, fixed).** In the original a dog never dances: the
module's dog dance frames are version 14, which the game refuses, so the goal
ends before the plan (see
[bug fixes](bugs/original/dogs-do-not-dance-to-the-music-box.md)).

- The scripts themselves are sound. The dog SCP's 19 rows override built-in
  action 305 and add 18 new actions (100000..100017). These cover every id the
  plan asks for: 100006, 100009, 100011, 100012 and 100015.
- The dog ids are the cat's plus 3, because the dog script starts with three
  pose-transition actions (pose 74 to the downloaded pose 20000 and back,
  frames 20001..20031).
- The port imports the two frame resources converted to version 15.
- In the live test, the built test male dog takes the goal and loads the 18
  actions and its frames. `MusicBox_plan` runs and the dog enters the Music
  Box state.

Not yet observed live: the plan's phases 13 to 20 to their end, a love song, a
pet opening or shutting the lid, and the box inside the Nursery beside the
Enchanted Box.

## The garden toys in the port

Daisy Seeds, Tulip Seeds, Carrot Seeds, the Watering Can and Flowers travel with the Family
Room toy resources (every data resource of each module, no executable bytes),
so the Case's Daisy and Tulip Seeds default rows build real seed boxes and
the Back Yard's first visit places the Watering Can. Module addresses are
written `1000xxxx`.

### Seed boxes and seeds

`web/petz/native-sprite-seed.js` recovers `Sprite_Seed` (`4a1cd0..4a26f9`); the
box is handled by `native-sprite-treat-box.js`.

- **Two classes:** `GetSprite` (`10001530`) selector 0 builds the box
  (`0x3c84` bytes, head `3c78`, tables `38c0/388c/387c/386c` over
  `Sprite_SBox` `4a2700`); selector 1 builds a seed (`0x3c9c`, head `3c90`,
  tables `355c/3528/3518/3508` over `Sprite_Seed` `4a1cd0`). Tulip Seeds has
  Daisy's code byte for byte; only the names and paths differ.
- **The box is a treat box with three constants changed.** `Sprite_SBox` has
  `Sprite_TBox`'s slot layout and shares its `InitToyHostStuff`,
  `GetNewSeed` (`GetNewTrea`) and `RemAlpoExtraCode`. Its own `GetDropTest`
  (`4a28d0`) takes `GetSBoxable` (`+158`, byte `3661`) instead of
  `GetTBoxable`, `MoveAlpoInside` (`4a29b0`) deletes a returning adjective-31
  seed instead of a 33 treat, and `FixRects` (`4a2a40`) keeps the inner
  rectangle 15 high in the Case and 20 elsewhere. The port registers the box
  as the `tbox` kind and selects these constants by module. Module bodies:
  `+2e4` (`10001350`: 2 = 30, 6 = 9, 7 = 27, 8 and 9 = 55..65, 10 = 28..32,
  11 = 10..20, 19 = 15..25, 26 = 5..15), `+2a8` (`10001450`, the treat boxes'
  foley) and `+2f0` (`100016d0`, `DLLNew(2, own path, 1)`). So the box always
  holds one seed and hands out another when it is taken.
- **The seed's fields:** byte `3c68` still a seed, `3c6c` variety (0..2),
  byte `3c70` live (rooted), `3c74` stage count 5, `3c78` stage (5 a sprout,
  0 full bloom), `3c7c` percent grown, `3c80` rush, `3c84` timer, `3c88` bite
  size 10. The constructor draws the variety (`rand%3`) and a first rooting
  timer (`rand%1280 + 160`).
- **Module bodies:** `+2e0` (`10001110`) loads `SBox_D1\Seed_D1.spr`, its
  away filmstrip and banner list with the module's filmstrip tables
  (`34f0/34cc`). `+2e4` (`10001240`) writes 2 = 31, 6 = 3, 7 = 27, 8 and 9 =
  10..20, 10 = 28..38, 11 = 25..35, 12 = 1, 26 = 15..25 and 28 = 100, then
  calls `InitToyExtraCode` (`4a1f00`), which brings a restored seed back live
  at stage 1.
- **Rooting (`RunAlways`, `4a1f90`):** a seed lying loose in an Area, held by
  nobody, counts its timer down; at 0 it roots if its centre lies in the
  Area's region 2 (`Area +b0`; a custom test for Editor tiles, otherwise the
  bounds and one of the rectangles). Rooting runs `SetLive`, sets stage 5,
  rush 0 and a timer of `1280 + rand%160`, and shows `BloomxA`/`Usedxy` by
  `stage + variety * 6`. Dropping a seed restarts its timer.
- **Growth:** a live plant counts down and, at 0, drops one stage, sets the
  percent to `(5 - stage) * 20` and a new timer (`320 + rand%80` while rushed,
  rush - 1). Only stage 0 can be grabbed (`SetGrabable`); a plant not being
  held sorts at depth -10000.
- **Watering (`SetRush`, `4a23f0`):** rush = min(n, stage), and the timer
  only gets shorter. Eating (`Eat`, `4a2540`) takes 10 percent and sets the
  stage back accordingly; a live plant's `SetUsed` shows its `Used` then
  `Planted` group.
- **Picking and removal:** grabbing a plant kills it (`SetDead`) and shows
  `GrabbedB`; drops and Host removal choose the A or B groups by seed state
  (`4a2300`, `4a26a0`).
- **Pets:** no pet code calls the seed's own slots. A rooted plant counts as
  "in a container" for the goal filters (`GetRooted` `+260`), so it can be a
  target but is never picked up; the six seed packs set adjective 12 = 1, so
  the eat goals never choose them. So `Eat` (`4a2540`) is never called (see
  [the quirk](../original-game/quirks-world-and-interface.md#no-pet-ever-eats-a-plant)).

### Carrot Seeds and Snow decorations

Carrot Seeds has its own module behavior. Selector 0 constructs the original
seed box; selector 1 constructs `Sprite_Seed_C1`, a `0x3ca4`-byte extension of
`Sprite_Seed` with its reference head at `+3c98`. The extra `+3c90` value stores
one of six Snow decoration orientations. Placement checks scene candidates,
movement speed and the original regions 11/12 before choosing a decoration
orientation. Its saved option rows restore the decoration position and state.
The original orientation-zero restoration selects `UsedBE`; that special case
is preserved rather than replaced with the first group in the table.

The module's 16 data resources add 128,777 bytes to the Family Room toy packet.
Focused tests cover real scene queries, half-open region bounds, obstruction,
placement, native option writes/readback, inherited initializer calls and
correct reference-head teardown. Source checks pin the original module bodies
and virtual tables.

Original-resource runs with saved cat and dog pairs both pass seed-box and
selector-1 construction, native Case storage/retrieval, mouse dragging and
dropping, 100 ordinary updates and complete fixture teardown. The original pet
bytes remain unchanged. Tests: `tests/petz/native-carrot-seed.test.mjs`,
`tests/petz/test_native_snow_toys.py` and the Carrot batch in
`tests/petz/native-toy-soak-original.test.mjs`. Natural plant growth and decoration
placement/persistence in a live Snow Scene remain unverified.

### Coal Bag and Coal

Coal Bag constructs its own `Sprite_BagC_X1` (`0x3c84` bytes); selector 1
constructs `Sprite_Coal_X1` (`0x3c7c` bytes). The bag starts with one Coal
child and replenishes it after extraction. Returning eligible Coal through
the original Host insertion path retires the returned actor while preserving
the replacement. Canonical embedded Host casts, heterogeneous scene geometry
queries, Case handling and deferred removal use the recovered native routes.

Coal retains its three size/animation variants and Snow decoration placement
checks. Its native option writer saves the decoration physical state and size;
a component test reloads those values through the real option reader in a
fresh owner. That test supplies the initial decoration state explicitly. It
does not establish player placement or decorated reload in a public Snow Scene.

The module's nine data resources contribute 46,481 bytes. The published
32-breed, 35-packet application bundle is 458,889,013 bytes and includes Coal
Bag; the unfinished Snow Scene packet remains excluded. Source checks pin the
original module SHA-256
`8b81d614413a8c98996be47b45c85e0af4dfc74ba4bcde3658eb4b42428c4199`,
complete recovered bodies, virtual tables and inherited dispatch targets.

Sixteen focused component tests and seven original-source tests pass.
Original-resource runs with saved cat and dog pairs each pass native Case
storage/retrieval, mouse extraction, automatic replenishment, floor drop,
return to the bag, 100 ordinary updates, native bag/child removal and complete
fixture teardown. Original pet files remain unchanged. Evidence:
`tests/petz/native-coal.test.mjs`, `tests/petz/native-coal-bag.test.mjs`,
`tests/petz/test_native_snow_toys.py`, and the Coal batch in
`tests/petz/native-toy-soak-original.test.mjs`. Natural pet use and public Snow
Scene decoration persistence remain unverified.

### The Watering Can

`web/petz/native-sprite-watering-can.js` recovers `Sprite_WCan` (`4a5d30..4a653c`)
for `Watering Can.toy` (`GetSprite` `10001300`: `0x3c8c` bytes, head `3c80`,
tables `249c/2468/2458/2448`).

- **Fields:** byte `3c68` pouring and the 20-byte sound handle `3c6c` of the
  looping pour.
- **Module bodies:** `+2e4` (`10001110`): 2 = 37, 6 = 10, 7 = 13, 8 = 100,
  9 = 90..100, 10 = 28..32, 26 = 15..25. `+2a8` (`100011c0`): pickup plays
  sound 3..5; drops and slides the surface sound then 0..2; event 5 sound
  0..2; event 6 sound 7 (WATERPOUREND); event 7 the looping sound 6
  (WATERPOUR), whose handle it keeps.
- **Pouring (`RunUpdate`, `4a5ed0`):** only while the cursor (or a pet's
  script, `+3320`) holds it. The pour rectangle is the left quarter of the
  can's lower half, or the left half while pouring. Of the Area's sprites that
  are characters or toys, the first overlapping one starts `PourA` and the
  loop. While pouring, `PourB` repeats and every overlapping sprite is
  watered: a pet gets Event 14 (can, holder) unless it is behind the Case with
  less than 50 pixels showing; a mouse not in its hole is frightened and drops
  what it holds; a toy gets adjective 14 = 1, a bowl (2 = 5, 7 != 4)
  `SetRush(3)` and a seed (2 = 31) `SetRush(3)`. When the animation ends
  without an overlap, `PourC` plays and the loop stops (sound 7). Being let
  go, or moved into a Host (`AddInHostExtraCode` `4a64f0`), stops it too.
- **Pets:** the pet's event dispatch sends a source with adjective 2 = 37 to
  `EventWateringCan` (Pet `+7dc`, `503b40`, in `native-pet-discipline.js`).
  For Event 14 a cat, or a dog whose trait 3 is below 50 and who passes
  `MapTraitToRange(3, 20, 0)`, is punished (`+8ac`), has biorhythm 6 cleared,
  drops what it holds and gets goal 92 (sprayed) at priority 100. Any other
  dog is woken if asleep (eyes wide, a vocal sound, goal 0 removed), may bark
  (50%) and, unless its current goal is 24 at 99 or has priority 100, resets
  its stack to goal 24 at 99 with one of fifteen startled actions.

**The pet-behind-Case test keeps the pour rectangle.** Ghidra's decompile of
`4a5ed0` seems to write the Case intersection over the pour rectangle, but its
stack depth there is 8 bytes off after the indirect `+1b8` call, which pops its
own two arguments. In the bytes the pour rectangle is `[esp+2c..38]` and the
intersection `[esp+3c..48]`; nothing in the pet branch (`4a60c5..4a62ac`)
writes the pour rectangle, so the pet's final overlap test (`4a6265..4a6285`)
and every later sprite use it, as the port does
(`tests/petz/test_native_garden_toys.py`).

### Flowers and butterflies

`web/petz/native-sprite-flowers.js` holds the module's bodies.

- **Two classes:** `GetSprite` (`10002d60`) selector 0 builds the flower,
  `Sprite_Bowl_F1` (`0x3c9c` bytes, head `3c90`, tables
  `5980/594c/593c/592c` over `Sprite_Bowl` `4947f0`); selector 1 builds a
  butterfly, `Sprite_BFly_X1` (`0x3cbc`, head `3cb0`, tables
  `5580/554c/553c/552c` over `ToySprite`).
- **The flower** is a `Sprite_Bowl` (the `bowl` kind) with its own
  constructor tail (`10002450`: 5 portions, frame 2, 60 percent, self-refill
  byte set, bite 10, regrow timer `320 + rand%1280`, butterfly timer
  `70 + rand%70`), adjectives (`10002670`: 2 = 5, 6 = 3, 7 = 12, 8 = 75..85,
  9 = 55..65, 10 = 30..34, 12 = 0, 28 = 100), plain Alpo foley, an eat offset
  from the top of the flower (`10002c70`) and its own away frames (`+2cc`,
  `10002cf0`, `AwayB/C/A/D/E/F` by frame). Its `RunAlways` (`10002730`)
  regrows one frame per timer (`160 + rand%80` rushed, `1280 + rand%320`
  otherwise) and shows `GrowA`, `GrowB`, `UsedC`.. by frame. Because the
  self-refill byte is set, the Watering Can and the mist rush it.
- **The flower calls butterflies.** Its `RunUpdate` (`10002940`) shows the
  Grabbed group while held. Otherwise, once full grown (frames 0 and 1) and
  outdoors (Area `+cc` false), it counts its timer down and then, with fewer
  than five butterflies in the Area, loads one off a screen edge and sends it
  to itself (`+2ec`).
- **Butterflies** cannot be grabbed, saved or clipped. Each draws a colour
  (orange or yellow), a lifetime of `1680 + rand%840` and a phase timer. It
  flutters on its own drift plus a drift shared by all butterflies (module
  globals, stepped once per Shell tick). With no target it searches the
  Area's still sprites (speed 0): the cursor, pets and toys, with flowers and
  plants (adjective 2 = 5 or 31 and 7 = 6 or 12) three times as likely. It
  flies to the top quarter of its target, lands within 15 pixels and rests
  140..279 ticks, and lifts off when the target moves, when a spray mist
  (adjective 2 = 28) touches it or when its time is up. At the end of its
  lifetime it flutters off and is deleted once fully off screen. A pet that
  carries one through a script drops it. A butterfly's own GetSpeed
  (`100012b0`) always answers 1.0 (`100058a0`), so it is never an Alpo physics
  collision surface. A butterfly lands only on a sprite whose `+27c` answers 0
  (`10001dcf`); a Surprise bubble (1.0) or a Red Toy Car (10.0) never
  qualifies, even at rest.
- **What a butterfly asks its target.** Its search (`10001860`) takes every
  sprite of the Area (`Host::GetHostList` with the plain `Match`) except
  itself, keeps those whose `+27c` answers 0, and of those the cursor
  (`Get_g_CursorSprite`, compared before any other call) and any sprite
  answering `+10` GetIsPetz or `+20` GetIsToyz. It asks each kept sprite
  `+18c(2)` and `+18c(7)` for the triple weight. A chosen target is asked its
  `+3c` hold point and `+28` draw rect every update; the hold point only decides
  whether the target has moved. The cursor, pets, every Petz 5 toy including a
  dug hole (`Sprite_Hole` `5b0040`) and the Enchanted and Haunted Boxes answer
  these with the shared AlpoSprite bodies (`+27c` `420b50`, `+18c` `4206c0`,
  `+3c` `4a8180`, `+28` `420c10`). With the mouse still, a butterfly can land on
  the cursor and rest there; moving the mouse lifts it off.
- **The Back Yard** loads butterflies itself (see
  [the quirk](../original-game/quirks-world-and-interface.md#the-back-yards-flower-check-brings-butterflies)).

**Evidence and tests:** `tests/petz/test_native_garden_toys.py` pins every module
and EXE body above by digest and the decisive constants;
`tests/petz/native-garden-toys.test.mjs` checks construction, adjectives, seed
growth, the can's foley and the pet's reaction;
`tests/petz/check_browser_native_garden.py` plants and waters a seed with real
input (see [testing](../testing/toys.md#the-garden-toys)).

**Observed in the Back Yard** (`tests/petz/native-scene-behaviours-original.test.mjs`,
see [testing](../testing/rooms-back-yard-and-asian-temple.md#scene-behaviours-in-the-back-yard-and-snow-scene)):
- A Flower placed on the lawn grew to frame 1 after its 1,165-tick timer. Its
  125-tick butterfly timer then loaded a butterfly just off the left edge,
  sent to the flower. The butterfly landed on the flower's top quarter 140
  ticks later, at depth 0, to rest 169 ticks.
- The Watering Can poured on the built test male dog.
  Hits while his current goal had priority 100 changed nothing. The next hit
  gave goal 24 at 99, and he played startled action `0xb6`.

**No pet eats a plant:** neither a rooted seed nor a flower can ever be chosen
as food (see [the quirk](../original-game/quirks-world-and-interface.md#no-pet-ever-eats-a-plant)).

**Not yet observed live:** a flower grown from a Case row, and a mouse
watered (the Node fixture builds no Mouse).

## The plush toys

The Catz, Dogz and Parrot Plush are `Sprite_Chew` modules that bring their own
behaviour: a goal, a plan and (Catz only) a state, plus downloaded pet scripts.
The port constructs all three as the `plush` kind.
[`native-toy-plush.js`](../../../web/petz/native-toy-plush.js)
holds the toy bodies and
[`native-plush-behavior.js`](../../../web/petz/native-plush-behavior.js)
the goal, plan and state classes. Addresses below are Catz/Dogz/Parrot module
addresses (`1000xxxx`, written without the prefix).

**Layout and construction:**

| | Catz Plush | Dogz Plush, Parrot Plush |
| --- | --- | --- |
| `GetSprite` size, head | `0x3cb4`, `3ca8` | `0x3cac`, `3ca0` |
| Root/Host/member/head tables | `5568`/`5534`/`5524`/`5514` | `4548`/`4514`/`4504`/`44f4` |
| Fields after `+3c68` (plan id) | `3c6c` state id, `3c70` match count, `3c74` countdown, `3c78` sound id (−1), `3c7c` eight patch stamps, `3c9c` patched pet, `3ca0` its slot | the same four bytes lower, with no state id |
| Filmstrip prefix | `Sprite_Chew_C1` | `Sprite_Chew_D1`, `Sprite_Chew_P1` |

The modules override the destructor, `+1ec`, `+274`, `+2a8`, `+2e4` and Host
`+8`. `+2e0` is `Sprite_Chew`'s, so the EXE `InitToyResources` loads their art.

**How the behaviour reaches pets (traced):**

- **Registration:** `+2e4` (`12b0`) writes the property rows when its first
  argument is set, then always clears the patch stamps and registers the
  module descriptors with `SBehaviorRegistry`: `RegisterPlan` (`50bf60`) into
  `+3c68`, the Catz `RegisterState` (`50c030`) into `+3c6c`, then
  `RegisterGoal` (`50be90`). Each temporary descriptor is built on the stack
  with the module's library list (`toy+4`), so the registry's clone keeps the
  module loaded until the registries are cleared. A second plush of the same
  module finds the existing descriptors (the goal is keyed by its code and tag,
  the plan by its name pointer). The temporaries sit in `12b0`'s frame: the
  Catz body saves three registers, so the plan (and state) temporary is at
  `ESP+0c` and the goal at `ESP+24` of a `0x50`-byte frame; the Dogz and
  Parrot bodies also save `EBX`, which moves them to `ESP+10` and `ESP+28` of
  `0x54` bytes.
- **Dispatch:** from then on the goal is an ordinary goal registry entry: the
  candidate search calls its Filter, the goal manager its Execute, the plan
  index in `+3c68` selects the plan, and the Catz state index is an ordinary
  `PetSprite::NewState` argument. The port dispatches these opaque module
  tables in the same goal, plan and action dispatchers that handle the EXE
  descriptors.
- **The `+1ec` caller:** `+1ec` is `AlpoSprite::PatchDownloadedScripts`
  (`4207a0`, "return false" in every EXE class). No EXE instruction calls a
  `+1ec` slot. The caller is the module's own goal Execute
  (`20e0`/`1fa0`/`1fc0`), which calls `target->+1ec(pet, script, 0)` on the
  goal's target toy.

| | Catz | Dogz | Parrot |
| --- | --- | --- | --- |
| Adjectives 2, 6 | 38, 8 | 39, 9 | 71, 5 |
| Goal code, name | `0x4e8f` `catPlushToy_behavior` | `0x4e90` `dogPlushToy_behavior` | `0x4e95` `parrotPlushToy_behavior` |
| Plan name id, name | 110 `catPlushToy_plan` | 111 `DogPlushToy_plan` | 114 `parrotPlushToy_plan` |
| State | `0x61fe` `StateCatPlushToyDropSprite` | - | - |
| Countdowns by sound id | 50, 30, 35, 35, 20, 20 | 65, 20, 35, 45, 15, 45 | 50, 50, 55, 25, 25, 50 |
| Sounds by id | CatMouse1/2, CatBowl1–3, CatBrus1 | DogBone1/2, DogBowl1–3, DogBrus1 | parrot01–06 |
| SCP resources | `_CAT_CHEW_C1`, `_DOG_CHEW_C1` | `_CAT_CHEW_D1`, `_DOG_CHEW_D1` | `_CAT_CHEW_P1`, `_DOG_CHEW_P1` |

All three share the remaining property rows: 7 = 10, 8, 9 and 11 =
`rand % 11 + 65`, 10 = `rand % 5 + 28`, 19 = `rand % 11 + 90`, 23 and 24 =
`rand % 11 + 55`, and 26 = `rand % 11 + 25`.

**Goal (`GoalCatPlushToy` and the Dogz and Parrot goals):**

- **Filter (`1c90`/`1b50`/`1b70`):** the Music Box filter (Enchanted Box
  `2610`) with three differences: the target's adjective 2 must be the
  module's own type; the priority output for events 4, 5, 6, 13, 20 and 21 is
  `0x62` only when the second target is the cursor (`0x4b` otherwise); and the
  history refusal window is `ftol(difftime / 60) < 1`, one minute instead of
  30 seconds.
- **IsWilling (`+10`):** byte-identical to the Music Box's `2b80`.
- **Execute (`20e0`/`1fa0`/`1fc0`):** statuses 3 and 4 become 5. At status 0,
  half the cursor-priority (`0x62`) runs with a willing pet become a follow-up
  goal (Respond, `+14`) and end. Otherwise a pet with downloaded actions
  (`+338c > 0`) gives up. The toy's `+1ec` loads `_dog_chew_xx.scp` for a pet
  with adjective 1 = 1 (a dog) or `_cat_chew_xx.scp` otherwise. On success the
  pet's `+3ce0` takes the current goal's `+4`, `+138` is set and, if the target
  still has the module's adjective 2, the plan index `+44` comes from the
  toy's `+3c68`.
- **Respond (`22d0`, identical in all three):** one follow-up GoalToken
  through the manager's `+10`. Trait 3 below 50 with a 90% roll gives goal 81
  (plush, Empty, 0). Otherwise a pet with trait 2 of at least 50 that passed
  its 90% roll gives goal 91 or 96 (cats, 50/50) or goal 9 or 14 (other
  species, 20/80). Otherwise a food prop (`FindAFoodProp`, `+834`) gives goal 7
  half the time (food, plush), else goal 70.

**Plan (`2b10`/`29d0`/`29f0`):** status 0 jumps to phase 4 unless the pet
holds the plush. Phase 0 drops the plush (Catz: its own `+c`, which is
`DropSprite2` `4f4120` entering the toy's registered state, or 25 without a
toy; Dogz and Parrot: `DropSprite2` itself). Phase 4 walks to it
(`LocomoteToSprite1`) and glares (`EyesMean`) when the pet's attitude toward it
is at most `cMidDataValueValue` (50). Phase 6 jumps to 12 on a 90% roll.
Phase 8 plays action 1121 for dogs (`PlayDogAction4`) or 1149
(`PlayCatAction4`) at the plush. Phase 12 plays the downloaded action 100001
when trait 2 is at least 50 and a 90% roll passes, otherwise 100000 (Parrot:
100002). Phase 16 releases the goal target. The `phase % 4` tail is the shared
one: 1 releases the plush when another sprite holds it, 2 completes, 3 fails.

**State (`StateCatPlushToyDropSprite`, `2f00`):** `StateDropSprite`
(`4fcfa0`) without its drop sound; its result lands in the reused argument
slot.

**Toy bodies:**

- **Host `+8` (`1700`/`15f0`/`15f0`):** `ToySprite` `58bd00`, then the
  countdown. At zero the module helper `100034b0` collects the area's sprites
  (`Host::GetHostList` on `g_Oberon+10` with the accept-all `Match`) and
  classifies the last overlapping one. Catz: an adjective-0 = 0 sprite whose
  `+1c` holds (the mouse) is sound 0; with adjective 0 = 6, adjective 2 = 5
  (a bowl) is sound 2 for adjective 7 ≤ 3 and sound 3 for 14, and adjective
  2 = 6 (the brush) is sound 5. Dogz: the same by adjective 2 alone, with 4
  (a bone) as sound 0. After 14 consecutive matching scans the toy plays the
  sound, reloads the countdown and pushes event 13 to all pets with the Empty
  sprite. When the match ends the count resets and the toy plays sound 1 after
  sound 0, or sound 4 after sounds 2 and 3. Parrot: adjective 0 = 0 arms a
  sticky `percentChance(10)` flag; adjective 2 of 5, 6 or 63 (or the flag)
  matches; the sound id is `rand % 6` with a random one of eleven filmstrip
  groups, and the match count is never reset.
- **`+274` (`1970`/`1830`/`1810`):** at the end of the current sequence push a
  random group (`ChewA` to `ChewC`; the Parrot's eleven), then foley 1. The
  Parrot instead plays a random sound 40% of the time.
- **`+2a8` (`19d0`/`1890`/`18b0`):** for events 0, 1 and 5,
  `percentChance(20)` with no countdown running plays `rand % 6`, reloads the
  countdown and pushes event 13. Every event then reaches `PlayFoleySound`
  (`4a8ce0`).
- **`+1ec` (`1a70`/`1930`/`1950`, returns a byte):** the pet's slot among the
  area's pets (`PetzMatch`; the last match, 0 when absent or at slot 8 and
  above). It refuses a pet with downloaded actions, a pending removal request
  (`+134`), byte `+3e0c` set or a clear manager byte `+20`, and a pet patched
  within 180 ticks of `timeGetTime / 17` (unsigned). It stores a fresh tick
  before calling `ScriptSprite::LoadDownloadedScripts` (`47d2f0`) with the
  toy's library; success records the pet and its slot.

**Shared imported bodies.** Toy `+2b8` in all three module tables is the
imported `AlpoSprite::percentChance` (`420b90`: `rand >> 2`, `% 100`, `setl`),
so the Host `+8`, `+274` and `+2a8` rolls draw one `rand` each. Once a pet
catches, carries, tugs or draws a plush, it reaches the same EXE bodies as the
Family Room toys: `GetIsPetz`/`GetIsMice` and `+240` (`4b2670`), `GetIsToyz`
(`4cfdb0`), `IsThisAPet`/`IsThisAMouse`, `GetGrabable`, `GetAdjValue`,
`Get`/`SetControlSprite`, `EndControlSprite`, `GetGrabbing`, `SetGrabbing`,
`SetSpeed`, `SetAngle`, `GetFreeBallToAttachTo`, `GetDrawRect`, both
`SetDirty`, `Get`/`SetHoldPoint`, `Shift` and `DrawStacked` (`48d230`, which
calls the plush's own `+74`). `tests/petz/test_native_plush_toys.py` pins these
slots.

**After the goal (traced and observed).** The goal Execute stores the current
goal's `+4` in the pet's `+3ce0`. When the pet's top goal is no longer that goal
while it still holds downloaded actions, `UpdateGoals` sets the removal request
(`+3389`). At the next `actionDone` with no `+32ec` snapshot, `PopScript`'s
residency branch (`482a29..482b45`) runs: an out-of-range action, one still
marked in use (`+1a`) or a current or reference frame inside the downloaded
frames clears `+3388`; otherwise the first pass only sets `+3388`, and a later
pass with `+2d64` clear and the active stack read to its end calls
`UnloadDownloadedScripts` (`47d800`). The port runs this branch on shared-heap
pets through `native-downloaded-scripts.js`.

**Respond's food prop.** `FindAFoodProp` (Pet `+834`, `5718d0`,
[`native-pet-food-prop.js`](../../../web/petz/native-pet-food-prop.js))
searches the area for adjective 12 equal to 100, then (only when `+350` says
the Case is on this shelf) the Case; a Case prop the pet refuses (`+35c`) falls
through to adjective 12 of at least 50 in the area and then in the Case, where
a refused prop returns null.

**Live observation.** `tests/petz/native-toy-plush-original.test.mjs` (opt-in, see
[testing](../testing/toys.md#plush-toys)) puts a Catz Plush into the Case, takes it out
of its new row and drops it on a Red Cat Food Bowl in the shared Family Room
with the built test male cat:
- Host `+8` counts 6 to 14 matching scans, plays the bowl sound (id 2) and
  pushes event 13 every time its countdown runs out (23 times in 600 updates).
- An unacquainted pet never reaches the plush goal. The event dispatcher
  sends an event about an unknown toy to the target reaction (an
  investigation) instead of the goal request, and in 3,000 updates the cat
  investigated the other pet, the White Pillow and the Wool Scratching Post
  but not the plush. The observation therefore gives the cat prior
  acquaintance through the original learn body (`530170`, what Plan 42 runs
  after an investigation).
- With it, the plush Filter accepts event 13 at priority `0x4b` (result 1030),
  and the cat takes the plush goal. The toy's `+1ec` loads `_cat_chew_c1.scp`
  (two downloaded actions), and the plan walks to the plush (phases 4 and 5).
  A higher-priority goal took the cat away after about 30 updates both times
  it was observed, and the residency branch then removed the downloaded
  actions. Phase 12, and so the playing of actions 100000/100001, has not
  been reached in an observation yet.
- The Dogz Plush with the built test male dog: the Host `+8` scan and event
  13 work the same way (adjective 2 = 5, the bowl). The dog took the plush goal
  at the cursor priority (`0x62`) while the player still held the plush. The
  toy's `+1ec` loaded `_dog_chew_d1.scp` (two actions), and the plan went
  through phases 4 and 5. The phase 5 tail then found the cursor holding the
  plush and released the goal in the same update. The residency branch
  removed the actions again.

Boundaries:
- The Host `+8` scan reads every candidate's `+28` as `XSprite::GetDrawRect`
  (`420c10`, the `+140` rectangle). Every EXE pet table and the plush modules
  publish `420c10` there; other module classes are not checked.
- Phase 12 and the downloaded actions' playback are unobserved (see above).

## Bugs

- [Long toy animations could stop playback](bugs/port/imported-toy-animation-queue.md) (port). A long sequence or a chain of short ones could overfill the playback queue.
- [A pet playing with a plush toy stops the game](bugs/port/plush-pet-action-routing.md) (port): The plush plan lacked pet action and trait routes.
- [Olives, popcorn and cotton candy can be taken only at the top of the box](bugs/original/treats-taken-only-at-the-top-of-the-box.md) (original game): A press on the visible olives, popcorn or cotton candy lifts the box instead of taking a treat.
- [The Music Box ignores the second press of a double-click](bugs/original/music-box-ignores-a-double-click.md) (original game): The second press of a double-click does not operate the Music Box's button.
- [Dogs do not dance to the Music Box](bugs/original/dogs-do-not-dance-to-the-music-box.md) (original game): A dog's Music Box dance frames are in the Petz 3 format and fail to load.
- [A Music Box keeps playing after its lid is shut or it is put away](bugs/original/music-box-keeps-playing-when-shut.md) (original game): A Music Box can replay another box's cached song and never stop it.
- [An Enchanted Box keeps playing its jingle after it is shut or put away](bugs/original/enchanted-box-keeps-playing-when-shut.md) (original game): An Enchanted Box can replay another box's jingle and never stop it.
- [Healthy Treats cannot start trick training](../pets/bugs/original/healthy-treats-cannot-start-trick-training.md) (original game): No Healthy treat passes the training predicate, although the tips promise tricks for them.
- [The Parrot Plush never calms down](bugs/original/parrot-plush-never-calms-down.md) (original game): The Parrot Plush never resets its match count and keeps squawking.
- [Butterflies teach pets about themselves](bugs/original/butterflies-teach-pets-about-themselves.md) (original game): The butterfly's learning loop targets each pet itself.
- [A butterfly choosing the cursor, a hole or the Enchanted Box stopped the game](bugs/port/butterfly-choosing-the-cursor-a-hole-or-the-enchanted-box-stopped-the-game.md) (port): Butterfly targets lacked routes, and the hold point was misread.
- [A failed dance frame load raised an error instead of failing quietly](../pets/bugs/port/failed-dance-frame-load-raised-an-error.md) (port): The half-built frame node's library went to the XMemory destructor.
- [Custom item templates and multi-record dispensers were refused on import](bugs/port/custom-item-templates-and-dispensers.md) (port): Multi-record dispenser clones, adjective-edited retail items and C++ SDK item modules failed template or closet checks.
