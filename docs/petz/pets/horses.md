# Horses

[Documentation](../../README.md) | [Pets](README.md)

The port adds **Horsez** (`.horse`) as an adoptable species built on Petz 5's 67-ball cat engine, with dedicated equine animations, scripts, sounds, herbivore diet rules, dynamic hair-chain physics and a **Horsez** tab in Behavior Options. **Mustang** (`Mustang.horse`, breed ID `1033`) is the first shipped horse breed.

## Species plumbing and toggle

- The species table defines `horsez` (`{key: 'horsez', folder: 'Horsez', extension: '.horse', animal: 'horse', engine: 'cat', port: true}`) in [`web/petz/species.js`](../../../web/petz/species.js) (`PETZ_PORT_SPECIES`) and [`server/petz/species.py`](../../../server/petz/species.py) (`PORT_SPECIES`).
- Horsez support is enabled by default in the live browser game (`PETZ_HORSES=true` and `petz-port.horses` in [`web/petz/browser-general-options-extension.js`](../../../web/petz/browser-general-options-extension.js)). Isolated unit tests opt in explicitly via `world.nativeHorses = true` so retail catalog-order checks stay unchanged.
- `.horse` breeds use the `Horsez/` resource folder and are Reframed-only. Exporting a `.horse` pet for retail Petz 4 or Petz 5 is refused with `horsez-reframed-only` ([`web/petz/browser-export-target.js`](../../../web/petz/browser-export-target.js)).
- Life-stage labels read **Newborn**, **Foal** and **Horse**. The Case displays horse icons from `NATIVE_HORSE_ICONS` ([`web/petz/native-pig-bunny-icons.js`](../../../web/petz/native-pig-bunny-icons.js)) and `HORSE16`/`HORSE19` button masks.

## Anatomy and hair-chain physics

- Horses use `[Species] 3` on the 67-ball cat skeleton with the tail dock (`43..48`) un-omitted and bent backward off the croup (`3`).
- Model-space axes follow the original cat skeleton (`+Y` down, `-Z` forward, `+X` left).
- Declarative `[Horse Mane]`, `[Horse Forelock]` and `[Horse Tail]` LNZ sections drive deterministic 20 Hz Q8 fixed-point Verlet chains in [`web/petz/native-horse-hair-physics.js`](../../../web/petz/native-horse-hair-physics.js) with zero shared RNG draws.
- When all strand balls exist in the authored rest frame, the solver preserves the multi-strand fan and silhouette, pins each strand's root ball (`i = 0`) to its head, crest or croup anchor, enforces exact per-link authored distances, applies shape-restoring stiffness, streams backward with locomotion velocity, drapes forward when grazing, oscillates laterally during tail swish and clamps tip balls above the floor plane.
- `invalidateHorseHairPoseCache` clears `node.field10cc[*].field130` only when hair balls actually moved.

## Animations, scripts and sounds

- [`tools/petz/build_horse_species_assets.py`](../../../tools/petz/build_horse_species_assets.py) generates:
  - [`HORSE.bhd`](../../../resources/petz/species/horsez/animations/HORSE.bhd) (version 15, fixed `0xc66` header for `Ballz::LoadHeader`, 67 `CAT.bhd` ball sizes, 27 groups, 240 frames).
  - `HORSE0.bdt` through `HORSE26.bdt` with native `PFM_[V4.015]` 84-byte headers, 2-byte zero size-change frame trailers, cat-skeleton-aligned limb joints (`LF` `+X`, `RF` `-X`, `LH` `+X`, `RH` `-X`), and rigid-body pivot rotation for rearing and galloping.
  - [`HORSEMASTER.lnz`](../../../resources/petz/species/horsez/lnz/HORSEMASTER.lnz) (`[Species] 3`).
  - [`HORSE.json`](../../../resources/petz/species/horsez/scripts/HORSE.json) (`reframed-scp-v1`) and binary [`HORSE.scp`](../../../resources/petz/species/horsez/scripts/HORSE.scp) (1,336 bytes, 27 32-byte action records for `LoadScripts`).
- Six procedurally synthesized CC0 1.0 16-bit mono 22,050 Hz PCM WAV clips live in [`resources/petz/sounds/horsez/`](../../../resources/petz/sounds/horsez/LICENSE.md) (`HS_WHINNY01`, `HS_NICKER01`, `HS_SNORT01`, `HS_HOOF01`, `HS_CHEW01`, `HS_DRINK01`) listed by `HORSESND.txt`.
- [`web/petz/native-pet-action-mapping.js`](../../../web/petz/native-pet-action-mapping.js) provides the 728-entry `HORSE_UACTION_TABLE` (`tables[2]`). [`web/petz/native-pet-locomotion-choice.js`](../../../web/petz/native-pet-locomotion-choice.js) adds `HORSE_GAIT_THRESHOLDS` and `horseGaitForDistance` (walk, trot, canter, gallop). Young horse sounds scale pitch by `NATIVE_HORSE_YOUNG_PITCH` (`1.28`).

## Behavior, diet and Affinity Goals

- [`web/petz/native-horse-behavior.js`](../../../web/petz/native-horse-behavior.js) defines four equine goals (`GoalGraze` `20130`, `GoalCanterAndBuck` `20131`, `GoalPawGround` `20132`, `GoalEquineRoll` `20133`), excludes incompatible cat and dog goals (climbing walls, chasing mice, hairballs, burying, digging, claw sharpening, small baskets), supplies herbivore food preferences (hay, grass, carrot, apple, greens, sugar cubes and water preferred; meat, bone, fish, mice and cheese rejected), and maps grooming, petting, spray and treat reactions.
- Behavior Options adds a **Horsez** tab and the buddy goal **Groom Withers With Buddy** (`0x7105`, [`affinity.md`](affinity.md)), registered after the other four buddy goals and executed through Groom Other's paired actions (`341`/`342`).
- `isNativeHorseBreedTable` in [`web/petz/native-behavior-options.js`](../../../web/petz/native-behavior-options.js) reads only `actor.execution.field0` so synthesized `.horse` children (which carry `Tabby.cat` parent evidence) identify as `horsez` without touching other execution fields.

## Mustang breed, coats and foal genetics

- `Mustang.horse` (breed ID `1033`, parent `Tabby.cat`) stores its text sources (`breed.json`, `adult.lnz`, `juvenile.lnz`) and lossless `.jxl` textures/palettes in [`resources/petz/breeds/horsez/Mustang/`](../../../resources/petz/breeds/horsez/Mustang/breed.json). [`server/petz/horsez_assets.py`](../../../server/petz/horsez_assets.py) packs them into the `/api/petz/horsez/breeds.json` packet loaded by [`web/petz/native-horse-breeds.js`](../../../web/petz/native-horse-breeds.js) when Horsez support is active.
- [`tools/petz/import_mustang_horse.py`](../../../tools/petz/import_mustang_horse.py) reads external export archives from `--input-dir` or `PETZ_MUSTANG_EXPORT_DIR`, computes exact rest positions on `CAT0.bdt` (all zero rotations on frame 0), bakes sculpted rest offsets into `[Add Ball]` for hair balls `228..343`, re-parents tail hair (`228..261`) to tail dock root `43`, un-omits `43..48`, removes legacy cat-tail projection workarounds, emits 7 tail, 18 mane and 7 forelock chains, sets adult scale `365/365` and foal scale `251/251`, and packs lossless `.jxl` textures and palettes into `resources/petz/breeds/horsez/Mustang/` when `PETZ_JXL_TOOLS` is set.
- [`web/petz/native-horse-coats.js`](../../../web/petz/native-horse-coats.js) provides deterministic coat codes and adoption selection (zero shared RNG) for **Sun Bay**, **Oak Bay**, **Classic Bay**, **Chestnut**, **Buckskin**, **Grullo** and **Black**, plus optional star, blaze and sock markings. Authored bay presets keep original ball colors and swap only `[Palette]`. Other presets shift body band `50..59` and hair balls while keeping blazes and dark points intact.
- [`web/petz/native-lnz-appearance-descriptor.js`](../../../web/petz/native-lnz-appearance-descriptor.js) widens the scale gene ceiling to `365` for horses, and [`web/petz/native-lnz-offspring-appearance.js`](../../../web/petz/native-lnz-offspring-appearance.js) adds a deterministic `horseCoat` finish so bred foals inherit coat colors, textures, line edges, eyelids and paint markings intact.

## Verification and limits

- Covered by focused Node and Python tests:
  - [`tests/petz/native-horse-hair-physics.test.mjs`](../../../tests/petz/native-horse-hair-physics.test.mjs)
  - [`tests/petz/native-horse-animations.test.mjs`](../../../tests/petz/native-horse-animations.test.mjs)
  - [`tests/petz/native-horse-behavior.test.mjs`](../../../tests/petz/native-horse-behavior.test.mjs)
  - [`tests/petz/native-mustang-breed.test.mjs`](../../../tests/petz/native-mustang-breed.test.mjs) (verifies `createNativeBallzHeader`, `createNativePetScriptLoading`, `inspectCustomBreedFile`, adult/foal `prepareBodyModel` across clips `0, 2, 4, 10, 15`, 40-tick Verlet step and coat round-trips in an asset-free checkout)
- Software-rendered PNG sheets of standing views, foal scale, six coat variants and trot, gallop, graze and rear poses were inspected visually against the source Mustang previews.
- Full browser gameplay acceptance (live Adoption Center adoption, walking and playing in rooms, saving and reloading `.horse` pets, and Docker image verification) has not been run yet.
