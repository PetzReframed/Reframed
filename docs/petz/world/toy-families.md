# Toy families

[Documentation](../../README.md) | [World](README.md)

Toys that share one class, family by family, and the earlier-game toys the port restores, with what each family needs from the port.

## Families shared by two or more toys

| Family | Toys | EXE root vtable | Overridden bodies | Approx. bytes | Constructed in port |
| --- | ---: | --- | ---: | ---: | --- |
| `Sprite_Shel` | 15 | `0x5b31c8` | 1 | 41 | All 15: four shells, Coconut, Pirate Skull, three doubloons, four gems and two scarabs |
| `Sprite_TBox` | 11 | `0x5b46a4` | 7 | 885 | All 11: Bacon, Beef, Bone, Chicken, Cotton Candy, Fish, Healthy and Popcorn Treat Boxes, Spider Snacks Box, Olive Treat Dish, Candy Hearts |
| `Sprite_Ball` | 10 | `0x5ab600` | 1 | 41 | Rubber Star Ball, Yarn Ball, Hair Ball, Tennis Ball, Jingle Ball, Soccer Ball, Rubber Duo Ball, Red And Yellow Circus Ball, Striped Circus Ball, Beach Ball |
| `Sprite_Bowl` | 10 | `0x5ac7a8` | 15 | 1,132 | All 10: Blue and Gray Dog Food Bowls, Green and Red Cat Food Bowls, Plate of Leftovers, Brown and White Water Bowls, Flowers, Catnip Plant, Medicine Bottle |
| `Sprite_Chew` | 8 | `0x5ad220` | 2 | 102 | All 8: Chewy Sneaker, Leprechaun, Wool Chew Doll, Scarecrow Ragdoll, Unicorn, Catz Plush, Dogz Plush, Parrot Plush |
| `Sprite_Cloc` | 6 | `0x5ad5ac` | 7 | 1,999 | All 6: Cuckoo Clock, Cat Night Light, Paw Night Light, Art Deco Clock, School Clock, Bird Feeder |
| `Sprite_Pill` | 6 | `0x5b1d20` | 3 | 391 | All 6: Blue, White, Blue Tasselled, Red, Red Round, Satin |
| `Sprite_SBox` | 6 | `0x5b2e4c` | 7 | 885 | All 6: Daisy, Tulip, Carnation, Rose, Violet and Carrot Seeds |
| `Sprite_Pict` | 5 | `0x5b1998` | 12 | 2,531 | All 5: Yellow, Blue, Brown, Green and Red |
| `Sprite_Brus` | 4 | `0x5acb30` | 2 | 59 | All 4: Blue Dog Brush, Wood Cat Brush, Sponge, Towel |
| `Sprite_FBug` | 4 | `0x5af280` | 4 | 507 | All 4: Mosquito, Beetle, Blue Butterfly, Red Butterfly |
| `Sprite_Mist` | 4 | `0x5b3548` | 1 | 41 | All 4 (with their `Sprite_Spra` bottles): Water Spray, Flea Spray, Perfume Spray, Love Potion |
| `Sprite_Balloon` | 3 | `0x5ac060` | 6 | 577 | Red, Green and Blue Balloon |
| `Sprite_Bttl` | 3 | `0x5acea8` | 4 | 183 | All 3: Brown, Clear and Green Message Bottles |
| `Sprite_Fthr` | 3 | `0x5afcc8` | 2 | 94 | All 3: Purple, Red and Blue Feathers |
| `Sprite_HotC` | 3 | `0x5b073c` | 7 | 407 | Hearts Mug, Stars Mug, Striped Mug |
| `Sprite_Bask` | 2 | `0x5abcd0` | 12 | 2,258 | Nest Bed and Wicker Basket |
| `Sprite_Bone` | 2 | `0x5ac3e8` | 3 | 93 | Bone, Fish Bone |
| `Sprite_Crpt` | 2 | `0x5ae428` | 6 | 366 | Both: Blue Carpet, Green Carpet |
| `Sprite_FishInterface` | 2 | module only | - | - | Both: Fish Food, Goldfish Bowl |
| `Sprite_Hoop` | 2 | `0x5b03b8` | 3 | 111 | Both: Gold Hoop, Silver Hoop |
| `Sprite_Post` | 2 | `0x5b2098` | 2 | 208 | Both: Wool and Burlap Scratching Posts |
| `Sprite_Stic` | 2 | `0x5b3c18` | 5 | 165 | Stick, Driftwood |
| `Sprite_Stol` | 2 | `0x5b3fd8` | 4 | 580 | Both: Short Stool, Tall Stool |
| `Sprite_Toss` | 2 | `0x5b4a30` | 3 | 212 | Green Flying Disk, Yellow Flying Disk |

How the columns were measured:

- **Overridden bodies:** distinct functions in the family's root vtable that
  differ from `ToySprite` (`0x5ab954`), or from `ToySprite3D` (`0x5bc1c8`) for
  Bone, Stick, Milk and Tug.
- **Approx. bytes:** each body measured up to its first `ret`, so bodies with
  early returns are undercounted. Use these as a relative cost, not exact
  sizes.

38 further toys have families of their own: Enchanted Box, Haunted Box, Music
Box, Sled, Snowballz, Propeller Plane, Red Toy Car, Auto-Rolling Ball, the
Christmas toys, Circus Cannon and others. The largest of them, the Enchanted
Box, Haunted Box and Music Box at 17 to 19 KB and the Sled at 13.5 KB, carry
their own goals, plans and states, such as `GoalMusicBox`, `GoalRideOnSled`
and `GoalCatPlushToy`. Several also contain `Area`, `PetSprite` or
`CharacterSprite` subclasses.

The published resource inventories contain all 157 original toy modules,
plus the legacy Menorah, Easter Basket, Easter Egg, Dogbed, Roach Motel, Feeder, Snow Globe, Skateboard, Exotic Seeds I, Exotic Seeds II, Sunflower Seeds and Vacuum.
This count is the unique `.toy` containers in the starter, Family Room,
Enchanted Box and Case inventories; Case-only thumbnails add no extra modules.
The last seven, Arrowhead, Bird Feeder, Desert Tortoise, Fossil, Longhorn
Skull, Rattlesnake Tail and Tumbleweedz, were published with Wild West.
Factory and resource
coverage are distinct from complete pet interaction coverage. The live observations
and remaining class-specific paths are documented below and in [testing](../../testing/README.md).

### Earlier-game toys

Completion includes the twelve distinct imported Petz 4-and-earlier toys below,
in addition to the 157 original Petz 5 modules. All twelve source files are in
`resources/petz/source/Resource/Toyz`; their hashes match the retained import inventory.
All 1,658 toy animation frames pass conversion, native loading, named playback
and cleanup checks. All twelve are published with `runtimeSupported: true`
after both-runtime gameplay acceptance (the last was the Vacuum).
Art conversion alone does not make a toy playable; each passed its own
factory, inventory and gameplay checks.

| Toy file | Original numeric ID | Collision with Petz 5 |
| --- | --- | --- |
| `Dogbed.toy` | 10183 | Scarecrow Ragdoll |
| `Easter Basket.toy` | 10193 | None recorded |
| `Easter Egg.toy` | 10192 | None recorded |
| `Exotic Seeds I.toy` | 10185 | Nest Bed |
| `Exotic Seeds II.toy` | 10187 | None recorded |
| `Feeder.toy` | 10189 | None recorded |
| `Menorah.toy` | 11002 | Offline Hanukkah candle lighting |
| `Roach Motel.toy` | 11000 | Shared internal class with Bug Barn; distinct variant |
| `Skateboard.toy` | 10178 | Surprise |
| `Snow Globe.toy` | 10177 | Surprise |
| `Sunflower Seeds.toy` | 11013 | None recorded |
| `Vacuum.toy` | 10184 | Unicorn |

**Mini-game prizes (port addition).** Eleven of the twelve legacy
toys are also mini-game prizes: Dogbed, Easter Basket, Exotic Seeds I, Exotic
Seeds II, Feeder, Menorah, Roach Motel, Skateboard, Snow Globe, Sunflower Seeds
and Vacuum. They are added to all three original prize-name tables (Dogz-only,
Catz-only and Petz), whatever the toy's species, with
the same chance as each original prize. The Easter Egg is left out: it is the
part the Easter Basket dispenses, not a toy of its own. The other ten are
standalone `.toy` modules; their seeds, snowflakes and other children are
created by the module itself. See
[Mini-game prizes](mini-games.md#mini-game-prizes).

Import IDs such as `legacy:dogbed` distinguish source records; they do not
resolve native gameplay-ID collisions by themselves. The staged version-one
LoadInfo adapter assigns stable IDs only to five conflicting source records:
Dogbed 14000, Exotic Seeds I 14001, Skateboard 14002, Snow Globe 14003 and
Vacuum 14004. Each mapping is keyed by exact original module hash, selector,
internal name and original ID. Other legacy IDs, including child selectors,
and all stock IDs remain unchanged. The reserved range is absent from the
original toy/clothing census. Native descriptor serialization and Case filename
restoration pass coexistence tests in either catalog order. Full legacy actor
playability remains separate. Changing these IDs would require save migration;
`.pet`, `.dog` and `.cat` layouts remain unchanged.
The published Dogbed adapter also gives its registered state the compatibility
key `0x7000`. Its original Petz 4 key `0x6202` collides with the Petz 5 Sled
state. The mapping requires Dogbed's exact source hash and leaves the original
module bytes and state-code global unchanged. Sled retains `0x6202`; the new
key is absent from the 86 built-in states and the Xmas modules. Both
registration orders preserve distinct native descriptors and execute their respective state bodies. This compatibility
mapping preserves Dogbed and Sled coexistence in the published catalog.

Dogbed passes actual cat and dog Case/pickup/drop sessions and both browser
runtimes' acquisition, refresh, restored pickup and zero-owner Close. Explicitly
selected original-pet tests execute its registered goal, plan and state entry
with the saved test male cat and male dog; they do not establish autonomous
goal selection.

Feeder is published with its original ID 10189 and category 2. Its explicit
Petz 4 adapter uses a compatible `0x3c94` Bowl owner with head `+3c88`, preserving
the two constructor random draws, twenty-unit bites, one portion, original
refill/use chances and Full/Empty animation groups. The original FLH/FLM data
remain alongside converted drawing data. The artwork has no `FrontA` or
`RestingA`; the original guarded front overlay is therefore skipped.
Both browser runtimes pass real Case acquisition, pickup/drop, same-ID and
exact-position abrupt refresh, restored pickup and zero-owner Close. Selected
original cat/dog component checks consume five bites and refill through native
use with unchanged RNG, observing all 26 `NudgeEF` frames. These checks do not
establish autonomous pet feeding. See [Feeder acceptance](../testing/earlier-game-toys.md#legacy-feeder-acceptance).

Snow Globe is published with its compatible ID 14003; Surprise keeps 10177.
Its Petz 4 owners are adapted explicitly. The Globe uses `0x3cfc` (head
`+3cf0`) in place of the original `0x3d04`/`+3cf8`. Each snowflake uses an Alpo
owner of `0x3c94` (head `+3c88`) in place of `0x3c9c`/`+3c90`. Original files
and FLH/FLM data are preserved, and all eight films load as converted artwork.

Shaking the held Globe fast enough produces at least 10 direction changes in
its 20 position samples. That starts weather lasting 840 updates. Snowfall is
allowed outdoors at any date, and indoors only from 21 December to 1 January.
Each update has a 20% chance of adding one to three flakes, while 45 or fewer
exist. A flake falls to the floor, drifts with the Globe's wind, then melts and
retires itself. Only one Globe can snow at a time.

When the player leaves the room, Area exit runs the Globe's own weather reset
(original `0x10001f60`) and each flake's self-removal (`0x100014c0`, which
calls `+6c(1)`).

Original cat and dog sessions pass Case acquisition, carry, 100 updates and
removal. Both browser runtimes pass real shaking with live, melting particles.
An abrupt refresh restores the same Globe at the same position with no weather.
A restored pickup works, and Close ends with zero native owners. The particle
Host update includes inherited history followed by its drift/wind routine.
Returning the Globe to the Case retires it; remaining flakes keep falling and
melting without dereferencing their retired parent. Exact raw-owner aliases
qualify for the scene sorter's optimized path, avoiding the populated-room
fallback slowdown while preserving tested order and callback boundaries. The
populated main and worker regressions retain about 20 TPS during snowfall and
after Case return, with natural particle drain and zero-owner Close. See
[Snow Globe acceptance](../testing/earlier-game-toys.md#legacy-snow-globe-acceptance).

**Hold point.** A held toy's hold point (`GetHoldPoint`, `4a8180`; Petz 4
`4a3ae0`) is its draw point plus its GetHoldMagic (Petz 5 `+204`, Petz 4
`+208`) minus the centre of the current frame. Dogbed, Easter Basket, Easter
Egg, Feeder, Snow Globe and Vacuum override GetHoldMagic with (300,300), which
matches their Petz 4 frame coordinates. Skateboard, Exotic Seeds, Sunflower
Seeds, Menorah and Roach Motel keep the AlpoSprite (128,90). The port used to
give the Snow Globe and the Feeder (128,90), which drew them about 170 by 200
pixels from the hand. Among Petz 5 toys, the Blue
Balloon (64,164), the Red and Green Balloons (128,172, `Sprite_Balloon`
`493fb0`) and the Confetti Ball (154,90) had the same omission. All are
answered from the original values, pinned by `tests/petz/test_native_toy_hold_magic.py`
and `tests/petz/native-toy-hold-magic.test.mjs`.
`tests/petz/check_browser_native_held_toy_position.py` carries each toy with real
input and requires the hand to be on the toy.

Skateboard is published with compatible ID 14002 (Surprise keeps 10178). Its
explicit owner is `0x3c9c` with head `+3c90`, adapting the original
`0x3ca4`/`+3c98`. Named Petz 4 and Petz 5 functions prove each layout change:
- the toy's own fields move by -8;
- speed and angle move by -8;
- the film queue moves from `+14` to `+114`;
- the area floor moves from `+6c` to `+bc`.

The Petz 5 Sled's move function is the same code compiled against Petz 5
headers. Viewport bounds use the canonical Shell rectangle’s numeric edges;
[boundary regressions](../testing/earlier-game-toys.md#legacy-skateboard-viewport-bounds) cover early
turnarounds and return placement. The goal, plan, query and patch bodies equal Dogbed's except for the
board adjective (78). The riding state adds the board's kick:
- speed `rand%10+20`, or `+10` depending on direction and rotation;
- angle pi×0.95 or pi×0.05;
- roll sound 10.

The board then slows by 2 each idle film queue and wraps past the playpen
edge.

Goal key `0x4e9f` (Dogbed's) and state key `0x6202` (Sled's) are remapped to
`0x7001` for this exact source hash. Both engines register goals by tag and key
and drop the duplicate, so the original pair would also have collided in
Petz 4. No other module or built-in descriptor uses `0x7001`.

Selected-pet tests with a saved male cat and a dog use the registered goal,
plan and state to kick the board, and the board's own update then rolls it.
They do not establish autonomous goal selection. The cat and dog soak and
both-runtime acceptance pass: Case acquisition, direction-specific held and
resting artwork, abrupt refresh, restored pickup and zero-owner Close.

Exotic Seeds I and II are published. Their code bytes are identical.
- **Owners:** each Petz 4 seed box runs as a compatible Petz 5 `Sprite_SBox`
  (`0x3c84`, head `+3c78`, in place of `0x3c8c`/`+3c80`). The module-local
  `Sprite_Flower_E1`/`E2` runs as a compatible `Sprite_Seed` (`0x3c9c`/`+3c90`,
  in place of `0x3ca4`/`+3c98`).
- **Equivalence:** pinned Capstone comparisons show the Petz 4 bodies match
  Petz 5 under an explicit field and slot translation.
- **Legacy profile:** what differs is an explicit profile:
  - two growth stages and one variety;
  - Petz 4 timers (896+rand%112; rushed 224+rand%56);
  - no `SetLive` store to byte `3669`;
  - a 36-pixel outdoor inner box height;
  - a parent-pot rooting test for toy types 81/82, which no stock toy assigns.
- **Acceptance:** original cat and dog sessions pass Case retrieval,
  extraction, a floor drop and the native replacement seed. The Family Room
  floor is not plantable, so restoration, watering and ordinary updates carry
  the plant to full bloom there. Both browser runtimes pass Back Yard planting
  by the native timer, real watering, growth, an abrupt refresh with the same
  stage-one plant, maturity, and zero-owner Close.

Sunflower Seeds (Petz 3; ordinals resolved only against `Petz 3.exe`) uses the
Petz 3 `Sprite_Seed`/`Sprite_SBox` classes under an explicit Petz 3
translation, with Petz 3 timers. Its tables repeat the recorded Petz 5
missing-group defect, and the
[same correction](bugs/original/seed-plants-request-missing-animation-groups.md)
applies. It is published after its source, component and original cat and dog
checks, and both browser runtimes pass Back Yard planting, watering, refresh
restoration, maturity and zero-owner Close.

Vacuum is published with compatible ID 14004 (Unicorn keeps 10184). Its
compatible `0x3c8c` owner (head `+3c80`) adapts the original `0x3c94`/`+3c88`
allocation.
- **Suction:** while held, it removes eligible toys whose draw point falls in a
  50-pixel square at its lower-right corner, and switches from `GrabbedA` to
  `Cleaning`. As a port addition, Hair Balls are eligible too. They share the
  ball category with ordinary balls, so only the registered Hair Ball module
  gets this extra eligibility. Other balls remain in the room. Hair Balls use
  the same deferred removal path as other vacuumed toys.
  `tests/petz/native-legacy-vacuum.test.mjs` covers constructed Hair Balls,
  nozzle boundaries, held-only suction, ordinary-ball exclusion and the
  canonical deletion request. Browser Hair Ball suction is not recorded.
- **Mice:** each update it also checks overlapping mice (`+1c`,
  `GetIsMice`). Any mouse not in state 1 drops what it holds
  (`DetachSprites(-1, 666)`), and its second biorhythm is set to 100
  (`XBrain::SetVal`, `+3d54` on a Petz 4 mouse, `+3d4c` on a Petz 5 mouse).
  Bug Barn makes the same biorhythm write. Pets are not affected.
- **Acceptance:** original cat and dog sessions and both browser runtimes pass
  Case acquisition, suction of a real floor treat with `Cleaning` frames,
  same-ID and exact-position refresh, a restored pickup and zero-owner Close.
  Across three main-thread and two worker runs, all pass.
- **Every toy's delete slot:** every Family Room toy, ball,
  starter and picture-frame table holds AlpoSprite::SetShouldIBeDeleted
  `4a85e0` at `+6c` (ordinal 6251; a Petz 3 module at `+68`); only Sprite_Spra
  and Sprite_Danc override it (`499cc0`, which also deletes the mist or pom
  pom). The toy router sends `+6c` for all of them to the removal port. The
  Vacuum's twelve adjective tests (31, 3, 13, 15, 46, 47, 51, 53, 64, 74, 33,
  75) also reach the Flowers butterflies (3) and the Ruby, Emerald and Sapphire
  (74), which had stopped the game. Gems, scarabs, doubloons and the Beach
  shells play their PlayFoleySound through the imported PlaySoundIndex
  `4a8c90` (ordinal 5675) at `+2a4`; picking one up had also stopped the game.
  Evidence: `tests/petz/native-toy-delete-slot.test.mjs`,
  `tests/petz/test_native_toy_delete_slot.py`.

Each added toy needs original artwork and sounds, its child objects and pet
interactions, Case acquisition/storage, placement, save/reload and cleanup
checks in both browser runtimes. Decoder coverage alone does not satisfy these
gates. The [asset reference](../../setup/assets-and-running.md#additional-legacy-clothing-and-toys)
describes the source layout and retained import records.

Roach Motel and Bug Barn share the internal class name `Sprite_Bugs_X1`, but
are distinct variants. Roach Motel's original Host update runs its manager loop
every 15 updates (`12e0..1354`); Petz 5 Bug Barn uses 21 (`13f0..1464`, module
RVAs). Their main films have the same 22 frame positions and named groups,
but four Roach Motel frames each contain one additional visible edge pixel.
The five Away frames match. Their IDs (11000 versus 10104), display names and
categories (2 versus 3) also differ. Both original containers are preserved;
shared internal names are not sufficient grounds for duplicate exclusion.

Both variants are published. Roach uses an explicit compatible P5 owner
(`0x3c7c`, head `+3c70`) rather than running a P5 constructor on its original
P3 `0x3b6c` allocation. Its original ID 11000 and category 2 remain distinct
from Bug Barn's 10104/category 3. The legacy FLH/FLM records and all four
extra edge pixels remain preserved; module-scoped converted artwork is loaded.

The original update loop visits exactly five `g_MouseSprite` smart-pointer
slots, skips null and non-cockroach actors, sets cockroach trait 1 to 100,
then reloads the global slot and trait backing before setting trait 0 to zero.
The implementation retains that callback order and the 15/21-update cadence.
It stimulates existing cockroaches; it does not create insects or change
adopted pets' traits. Actual controller-backed component tests cover all five
slots, null/non-cockroach filtering and replacement during the first callback.
Both browser runtimes pass separate Case acquisition, held/resting artwork,
exact identity/position after abrupt refresh, restored pickup and zero-owner
Close. Natural cockroach activity remains unobserved by those empty-roster
checks; [testing](../testing/earlier-game-toys.md#bug-barn-and-roach-motel-acceptance) states the scope.

Nine of the first eleven imports use Petz 4 ordinal imports. Menorah uses named
Petz 3 imports; Sunflower Seeds uses Petz 3 ordinals. Roach Motel also uses the
Petz 3 layout. These interfaces are not interchangeable with Petz 5. Legacy
allocation sizes, Host/member offsets, virtual slots and film ownership need
explicit compatible runtime representations. Petz 3 ordinals must not be
resolved against a Petz 4 or Petz 5 export table.

The legacy RCDATA value 2 is not proof of cat-only eligibility. Petz 4 and Petz 5
both gate its missing bit 1 on Shell field `+30`; that field is independent of
the species run mode at `+278`. Both constructors initialize `+30` to 1.
Menorah's unchanged flags pass the real LoadInfo parser in all three species
modes under that state. Petz 3's complete parser has not been independently
recovered, so no broader equivalence is implied.

The original Petz 4 film reader uses separate signed drawing and placement
rectangles in each 40-byte FLH record. `GetCommentCount` (`461720`) includes the
first frame with flag bit 4, and both `PushGroup` forms queue that terminal
frame, including duplicated artwork. Frame flags are not durations. Conversion
retains names, drawing bounds, pixel indices and complete frame order; original
FLH/FLM resources retain placement bounds and raw flags for behavior adaptation.
The published Menorah transports these original resources alongside two derived
SPR resources under the unchanged original module identity. See
[legacy conversion tests](../testing/earlier-game-toys.md#legacy-toy-conversion-and-source-preservation).

### Menorah compatibility adapter

Port addition. [Calendar lighting](../../../web/petz/native-menorah-calendar.js)
uses the browser's Hebrew calendar and the device's local date, without network
or location access. The first night lights the rightmost candle and the central
shamash. Each following night adds a candle toward the left, through eight nights.
All flames are hidden outside Hanukkah. The evening changes at 6 p.m. local time,
a fixed game convention rather than an estimate of sunset.

Hanukkah starts on 25 Kislev and lasts eight days
([Hebcal](https://www.hebcal.com/holidays/chanukah)). The calculation accounts for
both lengths of Kislev when the holiday continues into Tevet. It uses the
[ECMA-402 calendar formatter](https://tc39.es/ecma402/#sec-intl-datetimeformat-constructor).
Unlit candles use a still pose in each held or resting loop, with the flame
and halo hidden. Lit candles and the drop motion follow the original frames.
The focused verification is described in [earlier-game toy testing](../testing/earlier-game-toys.md#legacy-toy-conversion-and-source-preservation).

Menorah is available in the published catalog using the preserved Petz 3 module
and converted original artwork. Its 0x3c74-byte runtime owner and head at 0x3c68
explicitly adapt the original 0x3b64-byte owner/head at 0x3b58 to the Petz 5
base layout. The original eight randomized properties, held/resting animation
selection, paired name lookups and film ownership remain source-backed.
Original flags are preserved; availability is not restricted by confusing the
independent Shell state field with species mode.

Original-resource cat and dog runs pass Case storage/retrieval, dragging and
dropping, one hundred ordinary updates, native removal and fixture cleanup.
The factory check covers all four auxiliary selectors. Both browser runtimes
pass real Case acquisition, held/resting animation, abrupt refresh, restoration
of the same native identity, another pickup/drop and full Close with all tracked
resource owners at zero. These browser runs use an empty pet roster; the cat and
dog fixture sessions provide separate populated checks. See the legacy conversion section in
[testing](../testing/earlier-game-toys.md#legacy-toy-conversion-and-source-preservation).

### Easter Basket and Easter Egg compatibility

Both original Petz 4 modules are published with unchanged IDs 10193 and 10192.
The Basket dispenses an Egg and replaces it when the player takes it. A gentle
release leaves the Egg on the floor. A high fall arms its break state; impact
plays the original Trans/Smash animation and retires the Egg. Returning an Egg
to the Basket retires that incoming Egg, as in the original Host method.

Self-refill preserves the Basket's drawing origin while retaining its
original drop animation; ordinary player and pet drops are unchanged.
This corrects the [legacy nine-pixel descent](bugs/original/easter-basket-descends-when-its-egg-is-taken.md).

Their compatible Petz 5 owners use explicit field and virtual-slot mappings;
original FLH/FLM and all other source resources remain preserved. The paired
inventory has 51 resources and 2,696,875 bytes, including twelve converted SPRs.
All ten Egg variants load and animate through native film ownership. Cat and
dog sessions pass real extraction, replenishment, low/high drops, one hundred
ordinary updates and cleanup. Both browser runtimes pass real Case acquisition,
Egg breaking, abrupt refresh and another extraction, then Close with zero owners.

Restoring a resting Basket preserves its saved rectangle and drawing
origin across repeated refreshes. A loaded-only correction selects the
proper resting frame basis before ordinary playback, preserving Egg
creation and the existing save format. See
[the original load-order defect and checks](bugs/original/easter-basket-shifts-when-restored.md).

The Basket retains its saved native identity. Loose Eggs deliberately do not
survive refresh: the original constructor clears the GetSaveable byte. Its
restored Basket creates a new contained Egg. No save permission is widened.
These browser checks use an empty roster; autonomous pet interaction is not
claimed. See [the acceptance checks](../testing/earlier-game-toys.md#tall-stool-and-easter-pair-acceptance).

### Tall Stool

Tall Stool is published. Its complete module code matches Short Stool while
its original artwork and descriptor remain distinct. Both use the actual two
Ledge owners and nested constructor frames. Cat/dog sessions cover Case use,
ordinary updates and native retirement. Both browser runtimes verify real
Case acquisition, carrying and placement, both registered ledges, abrupt
refresh with the same identity and zero-owner Close. Natural pet riding is
not established by these player-input checks.

### Blue and Green Carpet

Both carpets are published with their original artwork and IDs 10146/10147.
Their complete module code is identical. Dropping unrolls a carpet when both
upper corners of its expanded rectangle are on permitted surfaces; a click
rolls it for pickup. Original surface types 13 and 14 reject unrolling. The
original modules both assign blue color 5. Reframed assigns green 3 to a fresh
Green Carpet and preserves every restored descriptor, including legacy blue;
see [the original color correction](bugs/original/green-carpet-described-as-blue.md).

The Genie Lamp can float an unrolled carpet only when no other scene actor
overlaps its rectangle. Edge contact is permitted. Native rolled-state options
store 1 for rolled state 5 and 2 for every other state. Live checkpoints retain
these values across browser refresh without modifying the active actor.

Original-resource cat and dog sessions pass Case use, movement, one hundred
updates and native retirement. Both browser runtimes pass real roll/unroll
input, pickup, abrupt refresh with stable identities and rolled states, another
interaction and zero-owner Close. Natural lamp rubbing produces the Blue
Carpet's Float animation in both runtimes. Green Carpet floating and autonomous
pet interaction have not been observed in these browser runs. See
[carpet acceptance](../testing/earlier-game-toys.md#blue-and-green-carpet-acceptance).

Separate MAIN and WORKER checks use one original `MakeHoleHere` factory call in
Back Yard, followed by public Blue Carpet acquisition and drop. Passive
observation records exactly one original overlap and canonical ground-Hole
callback, then 40 healthy updates and zero-owner Close in each runtime.
This controlled setup verifies the
interaction; it is not natural digging, filling/sealing, Mouse Hole/Lair or
persistence acceptance.

### Propeller Plane and ordinary wall clocks

Propeller Plane is published with its original dual direction films, Away
film, launch-speed threshold, motion tables, slowdown and offscreen pauses.
Original-resource cat and dog sessions use real cursor movement to launch it
at native speed 30. Both pass one hundred flight updates, player pickup,
gentle drop, queued retirement and fixture cleanup. Main and worker browser
checks pass Case acquisition, real mouse launch, both direction films, natural
slowdown and landing, another pickup and abrupt refresh. The settled rectangle,
native identity and all 37 adjective values survive refresh, and Close releases
all tracked owners. These are empty-roster browser checks; autonomous pet use
and saved in-flight motion are not established. Mini-game prize selection remains
unfiltered, and a fresh worker winning round with durable outcome readback is
a separate acceptance requirement.

Art Deco and School clocks use 0x3c8c-byte owners and a head at 0x3c80,
smaller than the Cuckoo Clock. They share the original clock face and hands,
with distinct colors and sounds, and have no Cuckoo overlay. Their original
minute-change sounds and mounting behavior are implemented. Both pass cat and
dog Case retrieval, dragging, one hundred updates and native removal. Both
browser runtimes pass actual wall mounting, hand rendering, natural minute
sounds, abrupt refresh with the same identities and wall rectangles, another
pickup/mount and zero-owner Close. Both clocks are published. Active world
checkpoints retain the original Physical option as well as the room row; a
fresh native clock reads that saved byte without changing live actor state.

The Cuckoo Clock imports `GetHoldPoint` `4a8180`, `SetHoldPoint` `4a82b0`,
`GetPhysical` `420660` and `SetPhysical` `420670`. Its own `+19c`
(`10001550`) runs `Sprite_Cloc::RunClicksDropped` (`495f40`, the same port the
Art Deco and School clocks use) and then clears word `+3c7c`. All six `Sprite_Cloc` modules import `4a8180`; the night lights
(`100011f0`) and the Bird Feeder (`10001890`) keep their own `+40`. A worker
real-input check carries the Family Room's Cuckoo Clock and drops it
(`tests/petz/check_browser_reported_toy_crashes.py`). Public wall remount, exact
Physical/rectangle/property checkpoint and abrupt reload pass in MAIN and
WORKER with `tests/petz/check_browser_native_cuckoo_clock_remount.py`. The original
`+19c` overlay reset is observed before later clock updates, followed by another
public remount, 40 healthy updates and strict new-runtime Close. Hourly cuckoo
sounds and autonomous pet use remain unverified; navigation does not prove
native Close of the discarded runtime. See
[Cuckoo acceptance](../testing/earlier-game-toys.md#cuckoo-clock-public-remount-and-refresh).

### Wicker Basket and Nest Bed

These are distinct original modules, both published, using the same native
Sprite_Bask host behavior.
Wicker Basket uses inherited resource loading and grab positioning. Nest Bed
overrides both with its own fixed film names and centered positioning.
Their eight fixed properties and lifting/drop sounds agree. The sound bodies
retain the root captured before randomness and separate automatic result
buffers for lifting and dropping.

Wicker Basket passes original-resource cat and dog sessions with Case
storage/retrieval, dragging, one hundred updates and native retirement, with
no missing sounds. Fourteen focused Node tests and ten original-source tests
cover this variant and the existing basket family. Both browser runtimes pass
real Case retrieval, putting a Tennis Ball inside, carrying both objects, abrupt
refresh with the same two identities, another carry and zero-owner Close. The
canonical basket Host correctly fails an Area cast during contained-toy input;
the original RTTI contains Host and Sprite_Bask, with no Area base. These
browser runs have an empty pet roster; autonomous pet use remains separate.
Both module roots import EXE `4cfdb0` (true) at `+240`, the basket query that
StateDropped and the basket goal filter use. The port answered false for
module-built baskets until the target-class query learned to recognize them;
a cat released over a Wicker Basket drops into it (State 17, see
[Carrying](../pets/carrying-calling-feeding.md#carrying-calling-and-hand-feeding-1)).

Every original module is published. Flute, Paint Can, Yellow Cat Dancer,
Red Toy Car, Surprise and the seven Wild West modules were the last to be
published. All twelve legacy toys are
published.

Sprite_Bask FixRects (`493730`) carries its children with every move. When the
basket has moved (`+238`) or the caller forced it, it then writes 1 into its
own bool argument (`493842`, after a push), and the SetRects loop reads that
argument back (`4938d4`). So after every move, each toy child is SetRects
`4939c0`(child, 1): it stays inside the sides and the band below the basket's
top, and its grab rectangle ends at the band bottom. Pets lying in a basket are
only carried, because SetRects is gated on GetIsToyz (`+20`, `4b2670` false for
pets). The port passed the caller's argument through unchanged, so a moved
Wicker Basket or Nest Bed did not re-clamp a toy lying in it; fixed
(`tests/petz/native-sprite-bask-fixrects-move.test.mjs`,
`tests/petz/test_native_sprite_bask_fixrects_move.py`;
`tests/petz/check_browser_native_basket_carry.py` is a regression guard).

### Picture frames

Yellow, Blue, Brown, Green and Red use the same original construction and
interaction bodies, with distinct art and color properties. Blue, Brown, Green
and Red are published with their original resources. Each passes original-resource
cat and dog sessions covering suitcase storage/retrieval, cursor dragging/drop,
wall mounting/removal, one hundred updates and native retirement. Both browser
runtimes pass real Case acquisition, mounting and floor placement for all four,
abrupt refresh with the same identities and mixed wall/floor state, restored
interaction and zero-owner Close. Blue additionally passes right-click picture
selection, Cancel, generated BMP import and exact decoded pixel restoration.
The live checkpoint preserves the original signed-ID Physical option alongside
PictFile. These empty-roster checks do not establish autonomous pet use or a
separate imported-photo run for each other color. See [testing](../testing/toy-families.md#picture-frame-interaction-and-color-variants).

The original frame release method (`49f7f0`) extends the collision rectangle
seven pixels below the visible frame. Other grabbable objects block hanging;
the cursor and the frame itself are excluded. A release speed above one also
prevents hanging. The expanded rectangle must fit the room's hanging region
(index 3). Its static region test adds intersection areas, so overlapping region
cells can count the same area twice. A successful mount disables physical
motion, assigns depth -50000 and selects `MountedA`/`HangingA`. A frame dropped
outside the region keeps ordinary falling behavior. The Family Room's existing
Yellow Picture Frame occupies part of the central wall and can block another
frame even when both fit the wall region.

### Pillow and scratching-post variants

Red Pillow, Red Round Pillow, Satin Pillow and Burlap Scratching Post are
published with their original resources and behavior. All four pass
original-resource cat and dog sessions covering Case storage/retrieval,
dragging/drop, one hundred ordinary updates and native retirement. Both
browser runtimes pass real Case acquisition and carry, abrupt refresh with
the same native identities, all 37 adjective values and exact settled
rectangles, restored pickup and zero-owner Close.

The published bundle contains all 157 original toys and all twelve legacy toys.
The seven Wild West modules pass original-resource cat and dog sessions. The
five Case-eligible ones (Arrowhead, Fossil, Longhorn Skull, Rattlesnake Tail and
Bird Feeder) also pass both-runtime Case acquisition, use, refresh restoration
and zero-owner Close. Desert Tortoise and Tumbleweedz are room-spawn toys:
their original load-info flags are `0x1`, so the Case does not take them, and
their browser evidence is natural-spawn observation. Publication does not imply
completed autonomous pet acceptance.

The Desert Tortoise's directional-film switch updates its frame bounds
and damage region, preventing stale pieces of the opposite-facing sprite
after pickup/release. See the [original defect and verification scope](bugs/original/desert-tortoise-leaves-stale-pixels.md).
WORKER rendering checks at 20, 40 and 60 FPS pass; the 40 FPS native output
matches a full repaint in six stationary/animated, held and released samples.

Autonomous pillow use and scratching were not observed in the bounded variant
sessions. See [variant acceptance](../testing/toy-families.md#pillow-and-scratching-post-variants).

The shared `GetAllToys` query (`4b6530`) classifies toys by adjective 0 equal
to 6. Its first predicate term was transposed in the port, which excluded
colored toys and admitted white non-toys. `native-pet-social-objects.js` now
uses the original `[adjective 0, equality, value 6]` term. A regression includes
both brown and white posts and rejects a white non-toy; original instructions
`4b65c5..4b65fa` pin the tuple's ordering. This is a port correction, separate
from the original posts' missing sharpening value and boundary.

Both original post property bodies leave adjective 35 at the constructor's
unset value, -1; the scratching selector requires at least 50 or 90. They
also leave Alpo `+3678` null, which makes Plan 78 abort before approaching.
The port assigns 100 only to unset post values and creates an owned approach
boundary along the sprite's top edge. Other saved values remain unchanged.
The boundary follows the drawn rectangle and retires with the post; it does
not add a walkable surface to the room.

Both posts also pass real Case pickup/drop, exact identity/property/position
restoration after browser refresh and zero-owner Close in main and worker
runtimes. Their approach boundaries track the moving sprite bounds. These
empty-roster tests do not exercise a pet's scratching movement.

Native selection finds both posts. Separate native save/load tests preserve
both toy identities, repair an old unset value, replace boundary ownership
and retire the actors. In the isolated continuation test, both posts reach
actual Plan 78 scratching phase 9 and cue-9 sound-event handling, but neither
completes or naturally re-enters scratching within 2,400 updates after its
single selected goal. Original periodic perception can supersede that goal;
this alone does not establish another defect. In a subsequent controlled setup,
six competing toys are returned through native Case admission. Burlap then
naturally re-enters and completes CAT action 316 and the strict Plan 78 terminal
at update 457. Wool remains in approach without completion by 2,400 updates;
the combined test fails before persistence. A consistent 1,024 × 768 fixture
subsequently gets Wool through approach and docking into scratching, but
neither post completes within that run's bound. A separate original-the male cat
script-only check completes native CAT 316 playback in 704 frames with leaf
253, cue 9 and sound calls; it does not exercise Wool or Goal 83. Wool completion, audible playback,
need effects and autonomous scratching remain unverified.
See the [test limits](../testing/toy-families.md#scratching-post-selection-and-restoration) and
[original defects corrected](bugs/original/scratching-posts-lack-sharpening-properties.md).

Red and Red Round use color value 2 (adjective 6); Satin uses 5. Burlap uses
color 9 and descriptor 12 (adjective 7), compared with Wool's color 0 and descriptor 10.
Adjective 7 selects material sound groups in Alpo event sound handling
(`4a8ce0..4a925b`); the chewing plan also distinguishes value 12. It is not a
verified size descriptor. Their randomized
properties retain the original shared RNG order. Red Round, like Blue Tasselled,
uses the plain ToySprite removal method instead of the other pillows' Case
animation wrapper. Each pillow loads its original static banner path and two
module-specific filmstrip tables without a sound-list load. Both posts use the
original shared hold-position methods, including the film-relative grab point.
See [variant testing](../testing/toy-families.md#pillow-and-scratching-post-variants).

New Blue Tasselled Pillows use blue color value 5. The Red And Yellow Circus
Ball and Striped Circus Ball use red 2 and blue 5 respectively. These correct
three original mismatches with the artwork; existing saved color values are
preserved. See [the source evidence and regression coverage](bugs/original/three-toys-have-red-and-blue-swapped.md).

### Flower seed variants

Carnation Seeds, Rose Seeds and Violet Seeds are included in the published
catalog. Their boxes and dispensed plants use the original Sprite_SBox and
Sprite_Seed layouts, resource names and native growth methods. Carnation and
Violet additionally set adjective 17 to 5; Rose retains the Daisy/Tulip property
body. All five flower modules preserve the same five randomized property draws.

All three added modules pass original-resource cat and dog sessions covering
suitcase retrieval, real seed extraction/drop, replacement seeds, one hundred
updates and native retirement. A separate component phase restores each plant
at stage one and advances its native countdown to full bloom using original
films. Both browser runtimes also pass actual Case acquisition, planting,
watering, first-stage growth, abrupt refresh, same-ID restoration, further
watering to maturity and native Close with zero tracked owners. Production
transport registers each box and seed selector and completes twenty offline
updates with all 32 breeds.
The [animation fixes](bugs/original/seed-plants-request-missing-animation-groups.md)
correct missing group names in the original game without changing plant timing
or save formats. See [test scope](../testing/toy-families.md#flower-seed-variants-and-original-animation-fixes).

### Snowballz

Snowballz constructs its own `Sprite_SnwB_B1` class (`0x3cac` bytes), with
held growth, small/large animation groups, flight, collision, splat retirement
and its module goal. It is not a generic Ball subclass. Collision uses the
original Case, toy and pet predicates and the relative-velocity threshold.
A hit reaction retains its automatic frame while goal insertion suspends and
resumes; refresh runs only after that continuation completes. The downloaded
script patch preserves each pet's cooldown and retained module ownership.

Right-clicking an unheld snowball breaks it (port addition). It plays the
existing small or large splat animation and impact sound, stops moving, and
retires through the normal removal path when the animation finishes. Further
right-clicks during that animation do not restart it.

The starter resource packet includes the verified Snowballz module and assets:
44 modules, 514 resources and 10,301,990 data bytes across that packet.
Original-resource cat and dog runs each cover native construction, Case
refusal, mouse pickup/drag/release, 100 ordinary paired-pet updates and explicit
native actor/film removal. Automatic frames balance and the original pet files
remain unchanged. Neither run observed a natural Snowball hit on a pet.
Component regressions cover that reaction, suspended retry and registry cleanup
separately. Both browser runtimes also pass Snow Scene ground dragging,
Snowball creation, cursor attachment and release, room re-entry and native
Close. Natural Snowball hits on pets remain an acceptance requirement.

Implementation: [actor](../../../web/petz/native-snowball.js)
and [goal](../../../web/petz/native-snowball-goal.js).
Tests:
`tests/petz/native-snowball.test.mjs`, `tests/petz/native-snowball-goal.test.mjs` and
`tests/petz/native-snowball-goal-routing.test.mjs`, with original-binary checks in
`tests/petz/test_native_snowball.py` and `tests/petz/test_native_snowball_goal.py`.
`tests/petz/native-snowball-right-click.test.mjs` covers the input edge, both
snowball sizes, repeated clicks and splat retirement. Browser acceptance of
the right-click action remains pending.

### Salon Sponge and Towel

Both original modules construct their Sprite_Brus subclasses, with their
own property initializers and hold-point bodies. Towel additionally runs its
complete Host update: held/animation gates, strict pet overlap, UsedA, live
adopted-ID lookup, color restoration and foley. The restoration resets original
Ballz/LnZ color fields, refreshes the real portrait and updates the registry;
its original nested-target fallback is preserved. Source/body, ownership and
original-resource readback checks are recorded in the
[Salon inventory](room-contents.md#salon-exact-inventory). Both objects appear
in the exact main/worker room inventory and retire/recreate on re-entry.
Mouse-driven original-resource Towel contact also passes with saved cat and
dog pairs: two default restorations/portrait replacements/registry assignments
per run, then 50 ordinary updates. This remains separate from the empty-roster
public check and does not claim autonomous pet use.

### Gold and Silver Hoops

Both modules construct `Sprite_Hoop` (`49c320`) with the original `0x3c74`
allocation and resources. The original property initializers are byte-identical
and assign yellow color 4 to both. Reframed corrects Silver to gray 10 during
first fill, using the original Gray Dog Food Bowl as an independent reference;
restored descriptors remain unchanged. See the [original color defect](bugs/original/silver-hoop-described-as-yellow.md).
The cursor holds a hoop at
(192,154). Dropping after a pet holder selects `RestingA`; other holders retain
the caller's group. The Host update runs the full ToySprite update before
checking the current group, and disables grabbing exactly during `DroppedA`.

Original-resource observations cover Case placement and 200 cat updates with
both hoops on the floor, 1,000 dog updates with Silver Hoop held, and 2,000 cat
updates with it held. The dogs naturally investigate it. The male cat selects
jump-through-hoop Goal48/Plan43 for 357 updates. This records natural plan
selection and bounded continuation; it does not establish every jump outcome.
Scalar deletion releases both actual filmstrip owners and detaches observers.
Tests: `tests/petz/native-hoops.test.mjs` and `tests/petz/test_native_hoops.py`.

### Feather behavior and inventory restriction

Purple, Red and Blue Feathers share `Sprite_Fthr` (`49b4b0`) with different
color adjectives. `SetUsed` (`49b790`) has a 20-percent chance to queue `Blown`
then `RestingA`. The Host update (`49b680`) first advances the base sprite,
disables grabbing exactly while the group is `Blown`, and gives a resting
feather a `(rand >> 2) % 1000 < 2` chance to queue the same sequence. These
branches use the world's shared random stream.

The feathers spawn from South Seas and can be picked up and dropped. Their
original catalog flags are 1 rather than the ordinary toys' 3; Case acceptance
(`4e2560`) requires the missing bit 2. The Case therefore refuses them even
though their sprite reports caseability. This restriction is preserved. The
200-update cat observation covers that refusal and subsequent floor placement
for all three feathers, but no autonomous pet/feather play occurs in that window.

### South Seas flying bugs

Mosquito, Beetle, Blue Butterfly and Red Butterfly share the EXE `Sprite_FBug`
class (`49a240`). Its ten movement states cover left/right/front flight,
transitions, landing, waiting and takeoff. Animation completion selects the
next group; a resting insect takes off when used or when its native chance
succeeds. Offscreen transitions reverse horizontal flight or queue removal.
Only the Mosquito overrides the sound callback; the other three keep `RET4`.
The native RNG import is captured for each movement call and separately for
the Host's initial drift draws, preserving the original draw order.

All seven player-interaction flags are false, and the original catalog flag
also excludes Case admission. These insects are scene-spawned actors. The
200-update original-resource observation constructs all four with the cat pair;
three remain live and the Red Butterfly leaves the screen and is retired through
its original `+6c` route. No pet chase or carried-insect outcome occurs in that
window. These actors are distinct from the butterflies owned by Flowers.

### Flute

`Flute.toy` (`Sprite_Flte_X1`, `0x3c74` bytes, head `+3c68`) is published.
Its tables differ from ToySprite only in three slots:
- the root's `+198` RunClicksGrabbed (`1370`);
- the root's `+2e4` InitToyExtraCode (`12d0`);
- the Host's `+8` RunUpdate (`1890`).

Picking it up plays one of four tunes, pushes `Playing` and sends event 8 to
every pet. A 15% roll then charms every pet whose draw point is within 200
pixels: it sets the catnip byte `+3ed4` and closes the pet's eyes. On its next
update the pet calls HandleCatnipped (`+510`).

While it is held and its strip has played out, LookForNearbySnakeBasket
(`1570`) casts every overlapping toy to `CSnakeBasket`. It arms a Snake Basket
to pop out after 24–33 updates (50% per call), then plays again and rolls 30%
for the same charm.

Original cat and dog sessions pass Case retrieval, real pickup tunes and 100
updates. A dog session shows a carried Flute arming a Snake Basket, which then
pops out. Both browser runtimes pass Case acquisition, a real pickup with
`Playing` and a tune, then an abrupt refresh keeping identity, rectangle and
adjectives, another tune, and zero-owner Close. These are empty-roster checks.

`node --test tests/petz/native-flute-input.test.mjs` passed one authored case with
four pickups. Native input and held updates drag and release the same Flute in
the Family Room, advance its `Playing` frames, and resolve all four tune names
at the cache playback boundary. The installed probe covers Case acquisition,
browser pointer delivery, original artwork, waveform playback and refresh.

The pet's HandleCatnipped (`51f0d0`, Pet `+510`) is ported. It records the
catnip biorhythm and plays the last eaten catnip's foley. Sprite attitude 38 then
picks a reaction:
- 1: blink;
- 2: clear goals, set energy to 0 and add goal 86;
- 3: clear goals, set sickness to 100 and energy to 25, drop held sprites and
  add goal 24;
- 4: an inert trait call, then goal 61;
- 5: set fleas to 100;
- 6: add goal 46.

States 1, 2 and 5, and any other state, also add goal 24. StatePerformLocomote
(`525eac`), the other caller, is ported too. Original cat and dog sessions with
real pickups beside pets naturally charm saved pets: one blinks, and another
takes reaction 3. Natural Catnip Plant eating was not observed in 600-update
runs. That route, and goals 86, 61 and 46, are covered by component tests.

### Yellow Cat Dancer

The published Yellow Cat Dancer builds two EXE classes:
- the wand, `Sprite_Danc` (`0x3cc4`, head `+3cb8`);
- the Pom-Pom on its wire, `Sprite_PPom` (selector 1, `0x3c7c`, head `+3c70`).

The module itself adds only adjectives, foley and the Pom-Pom's resources.
- **Hosting.** InitToyHostStuff (`499320`) opens a type-3 Host on the wand,
  creates the Pom-Pom through a module slot and moves it inside.
- **The wire.** Each wand update (`499370`) springs the Pom-Pom a third of the
  way toward a point about 90 pixels above the wand, damped 0.9. The wire's
  reach is a 120 by 40 ellipse. A held Pom-Pom pulled past it drags the wand.
- **Drawing.** Drawing adds the wire as a dotted quarter ellipse
  (XDrawCurveHack `469270`), then draws the Pom-Pom. A buffer overrun in that
  routine is corrected; see
  [the bug record](bugs/original/cat-dancer-wire-writes-past-the-buffer.md).
- **Case and pets.** Only the wand can be put in the Case. Pets reach the
  Pom-Pom through play-with-sprite, which unwraps adjective-2 value 11 with
  `+2ec` GetPPom.
- **Saving.** Neither the wire position nor the Pom-Pom is saved, so a restored
  wand gets a fresh Pom-Pom that flies in from the corner.

Original cat and dog sessions pass Case retrieval, real shaking, a direct
Pom-Pom pickup and drag, 100 updates and native removal. Both browser runtimes
pass Case acquisition, real shaking with the `UsedA` strip and the wire drawn
into the stage, an abrupt refresh keeping identity, adjectives and rectangle,
and zero-owner Close. These are empty-roster checks; autonomous pet play is not
yet observed.

An additional original-resource cat check directly pulls the Pom-Pom, returns
the wand to the Case through mouse input and verifies retirement of both old
objects. Taking the wand out again creates a fresh hosted Pom-Pom, and native
removal retires both. The pet pickup primitive also correctly refuses a Pom-Pom
still hosted by the wand. This does not reproduce the reported detached orphan;
that report remains open. 

A separate original-resource check passes the actual Cleanup command and direct
parent destruction: both actors, registry entries and Host allocations retire.
Direct destruction first reparents the queued on-stage Pom-Pom to the live Crib;
the next native update retires it. Stack storage stays balanced. This is lifecycle
coverage, not a fix for the unknown detachment trigger. See
[the check and command](../testing/toy-families.md#cat-dancer-cleanup-and-parent-destruction).

### Red Toy Car

The published `Sprite_Auto_R1` derives directly from ToySprite (`0x3cbc`
bytes, reference head `+3cb0`). Its Host `+8` (`10001750`) is a small goal
machine:
- **Goals:** rest, forward 10, reverse −10, fast 20, turn and horn.
- **Driving:** speed ramps by 0.5 per update, exact Turning films between the
  four diagonal headings, horn frames found by comment index, engine sounds,
  and movement of trunc(speed) pixels on both axes.
- **Reversing:** hitting the playpen bounds (screen ±200) or the horizon, or
  bumping a toy, plans reverse-and-turn.
- **Pets:** every 20 ticks, a pet in its path is honked at (always for a quarter
  of cars, otherwise only while asleep) or, on a 40% chance, sent toward a peer.
- **Keys:** arrow keys drive it through `NonTestingKeyIsPressed` (`441800`),
  which also requires the game window to own the foreground.
- **Speed seen by others:** the car's own GetSpeed (`100012a0`) always answers
  the constant 10.0 (`10005808`), whatever its driving speed. Everything that
  asks the car's `+27c` sees 10.0: pet locomotion and chase tests, the pet's
  target-speed measure (`4b5390`, call at `4b5474`), Alpo physics collision
  (`4aa1cc`), which only treats peers slower than 1.0 as surfaces, so the car
  never blocks a falling toy; a Snowball's collision (`10001c16`), the Easter
  Egg's collision, and a butterfly choosing where to land, which skips it.

The car is visible immediately when first taken from the Case. Scene
removal reaches its own directional animation selector (`10002d40`),
which supplies GrabbedSE/SW/NW/NE for both branches of ToySprite::Removed.
The port previously bypassed that override and requested generic groups
that the original car SPR does not contain; placing it on the floor then
picking it up happened to select a valid directional group. This is a port
routing correction. See [the first-held check](../testing/earlier-game-toys.md#red-toy-car-first-held-frame).

The saved horn choice was always lost on restore. That original key mismatch
is corrected; see
[the bug record](bugs/original/red-toy-car-horn-never-read-back.md).
The car's own GetHoldPoint (`100028c0`) is declared non-const, so it adds an
unused slot `+2ec` instead of overriding `+3c`; the port keeps the original
`+3c`.

Original cat and dog sessions pass Case retrieval, a real drop, 100 driving
updates and native removal. Both browser runtimes pass:
- Case acquisition, a real mouse drop and pickup;
- `Beeping` and `Driving` films with moving geometry;
- an abrupt refresh of a parked car, which keeps the same identity and
  adjectives and restores at the saved rectangle's centre;
- another pickup and drive, and zero-owner Close.

These are empty-roster checks. Pet bumps remain covered only by component
tests. Separate [touch arrow checks](../testing/touch-input.md#touch-arrow-keys-and-native-car-driving)
now pass native forward driving and right turning in both browser runtimes;
all four keyboard branches remain covered by component tests. Physical-phone
acceptance is still pending.

### Surprise

Surprise is published and keeps its original IDs: present 10045, lid 10177,
Bubble Maker 10178, bubble 10179. The legacy Snow Globe and Skateboard use the
compatibility IDs 14003 and 14002.
- **The present** (`Sprite_Pres_W1`, on the EXE `Sprite_Pres`) fills once: the
  Bubble Maker first, then its lid (`Sprite_PLid_W1`). Removing the lid opens
  the present, and replacing it closes it.
- **Contents follow the present:** a closed present does not update its
  contents (Host::RunUpdate `4c0c20` runs children only in state 3), so only
  the present's FixRects (`4a14b0`) moves them. When the present has moved, or
  the caller forces it, FixRects stores 1 in its own force argument (`4a15c6`)
  and the SetRects loop reads it back (`4a1676`). Every child is therefore
  SetRects(child, 1) after a move: the lid takes the present's draw top-left
  and the Bubble Maker is nudged inside the present's band.
- **The Bubble Maker** (`Sprite_Bubl_B1`) pumps continuously while idle. It
  blows up to 40 bubbles (`Sprite_Bubl_B2`) that drift in a shared wind. They
  pop after 100–399 updates or under the cursor, and are never saved.
- **Bubble speed:** the bubble's own GetSpeed (`10001230`) always answers the
  constant 1.0 (`100048a0`), not its stored velocity; the present, lid and
  Bubble Maker inherit `AlpoSprite::GetSpeed`. Pet locomotion, the pet's
  target-speed measure, Snowball and Easter Egg collisions and a butterfly's
  landing choice use that answer. Alpo physics collision (`4aa1cc`) treats only
  peers slower than 1.0 as surfaces, so a bubble is never one.
- **A lid or Bubble Maker left out:** the present owns its lid and Bubble Maker
  only by holding them. A present that goes into the Case is deleted with what
  is still inside it and comes back filled again. In the original, a lid left
  on the floor or a Bubble Maker taken out stayed for good (LoadInfo flags 1;
  see bug fixes for
  [the lid](bugs/original/surprise-lid-can-never-be-put-away.md)
  and [the Bubble Maker](bugs/original/bubble-maker-can-never-be-put-away.md)).
  Cleanup, or dropping either one onto the Case, now puts it away without a
  Case row. One still inside its present is refused as before.

Original cat and dog sessions pass Case use, real lid lifting, taking the
Bubble Maker out, the original bubble and pump animation, 100 updates and
native retirement. Both browser runtimes pass:
- real Case acquisition, lifting the lid, and taking the Bubble Maker out;
- observed bubbles, and closing the present again;
- an abrupt refresh with the same present and Bubble Maker identities and the
  lid back inside the closed present;
- another lid lift, and zero-owner Close.

These are empty-roster checks; pets popping bubbles and autonomous pet use are
not yet observed.

## Bugs

- [Unlit Menorah candles flickered](bugs/port/menorah-flicker.md) (port)
- [Dropping a Christmas decoration stopped the game](bugs/port/christmas-decoration-drop-crash.md) (port): Tree ejection did not reach the inherited ornament and light physics handler.
- [Legacy Easter Basket shifts when restored](bugs/original/easter-basket-shifts-when-restored.md) (original game): Every save and reload moves a resting Easter Basket one pixel right and ten down.
- [Legacy Easter Basket descends when its Egg is taken](bugs/original/easter-basket-descends-when-its-egg-is-taken.md) (original game): Each refill after its Egg is taken moves the Easter Basket nine pixels down.
- [A Surprise lid left out of its present can never be put away](bugs/original/surprise-lid-can-never-be-put-away.md) (original game): A lid lifted out of its present is refused by the Case and stays in the room for good.
- [A Bubble Maker taken out of its present can never be put away](bugs/original/bubble-maker-can-never-be-put-away.md) (original game): A Bubble Maker dragged out of its present stays in the room for good.
- [Seed plants request animation groups missing from the original artwork](bugs/original/seed-plants-request-missing-animation-groups.md) (original game): Seed plants ask for animation groups their artwork lacks, so those transitions are skipped.
- [Bitmap fills use pixel width as bit depth](../engine/bugs/original/bitmap-fills-use-width-as-bit-depth.md) (original game): The surface fill derives the bit depth from the rectangle's width.
- [Scaled bitmap rows disagree with their allocated stride](../engine/bugs/original/scaled-bitmap-rows-use-a-wrong-stride.md) (original game): The scaler and the allocator disagree on the row stride of a scaled bitmap.
- [The cat dancer wire can write past the screen buffer](bugs/original/cat-dancer-wire-writes-past-the-buffer.md) (original game): The Cat Dancer's wire can write up to 4 bytes past the stage bitmap.
- [The Red Toy Car's saved horn is never read back](bugs/original/red-toy-car-horn-never-read-back.md) (original game): The Red Toy Car writes and reads its horn under different keys.
- [Three toys have incorrect red and blue descriptors](bugs/original/three-toys-have-red-and-blue-swapped.md) (original game): Three toys carry the red colour value for blue art or the reverse.
- [Silver Hoop is described as yellow](bugs/original/silver-hoop-described-as-yellow.md) (original game): The Silver Hoop carries the Gold Hoop's yellow colour value.
- [Green Carpet is described as blue](bugs/original/green-carpet-described-as-blue.md) (original game): The Green Carpet carries the Blue Carpet's colour value.
- [Scratching posts lack sharpening properties and approach geometry](bugs/original/scratching-posts-lack-sharpening-properties.md) (original game): The posts lack the sharpening property and an approach boundary.
- [Desert Tortoise leaves stale pixels when changing direction](bugs/original/desert-tortoise-leaves-stale-pixels.md) (original game): A change of direction leaves pieces of the previous film on screen.
- [Close stopped on the first live Snow Globe flake](bugs/port/close-stopped-on-a-snow-globe-flake.md) (port): The flake's self-removal was treated as a bare return.
- [Carrying the Cuckoo Clock stopped the game](bugs/port/carrying-the-cuckoo-clock-stopped-the-game.md) (port): The Cuckoo Clock's hold point and drop had no routes.
- [The browser checkpoint could read a freed Desert Tortoise](bugs/port/checkpoint-could-read-a-freed-tortoise.md) (port): The Wild West's slot kept naming a destroyed Tortoise.
- [The Surprise's lid and Bubble Maker kept stale rectangles](bugs/port/surprise-contents-kept-stale-rectangles.md) (port): The present's SetRects got the caller's 0 after a move.
- [The Vacuum failed on a mouse holding a floor toy](bugs/port/vacuum-failed-on-a-mouse-holding-a-toy.md) (port): Two routes for a mouse's Host and FixRects were missing.
- [The Vacuum stopped the game when it reached a seed](bugs/port/vacuum-stopped-on-a-seed.md) (port): The toy update router had no route for the seeds' +6c.
- [Bumping a Christmas toy stopped the game](bugs/port/bumping-a-christmas-toy-stopped-the-game.md) (port): The Christmas toys' +274 had no handler.
