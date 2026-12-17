# Pig and bunny checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the adoptable pigs and bunnies: natural rooting, the pig's environment emotions, the
bunny's sounds, portraits and their draw order, palette and appearance variants, and the bunny coats. The animals
are described in [Pigs and bunnies](../pets/pigs-and-bunnies.md).

Browser checks run the published page in headless Edge with their own storage and real input, end with the game's
Close and need a new folder for `--out` or `--evidence-prefix`. They build the pigs and bunnies they need by role
(`tests/petz/test-pets.js`) with the port's adoption code; no saved pet file and no pinned hash is read.

The [filmstrip test](../../../tests/petz/native-filmstrip-loading.test.mjs) loads all eight case and adoption
icons through the cache and checks them on the constructed animals. The `petz` job in the
[browser tests](../../../.github/workflows/browser-tests.yml) reads the breed modules and cat header from the
tracked assets through [game-files.mjs](../../../tests/petz/game-files.mjs). Set `PETZ_GAME_DIR` to compare
an original installation instead.

## Pig rooting-point viewport

`native-special-breed-behavior.js` reads `Shell.field2ac.left` when testing a
rooting destination against the canonical viewport. Previously it compared the
point with the RECT object, rejecting valid forward points, taking the backward
fallback unnecessarily and rejecting that point too. The original helper
`Pig.dog` `10004780..100048a2` reads numeric left DWORDs at `10004803` and
`10004864`; left/top are inclusive and right/bottom exclusive.

With `PETZ_GAME_DIR` set, all four
`tests/petz/native-special-breed-initialization.test.mjs` cases pass without skips.
The Pig case uses actual module registration, the canonical Pig actor and plan
storage, canonical Shell storage and 21 combinations of viewport origin and
forward/backward destination. It verifies one original rand2 draw for a valid
forward point, the second draw only for fallback, exact destination, boundary
rejection and owner/RNG/Shell/manager call order. The baseline failed on an
inside forward point consuming two draws instead of one. All ten
`tests/petz/test_native_special_breed_behavior.py` source checks pass, including the
complete 290-byte helper hash and exact numeric edge instructions.

This is a port projection
correction with component/source evidence; it does not establish new autonomous
rooting acceptance or any Pig performance improvement.

## Natural Pig Rooting phase 0 and movement

`python -m tests.petz.check_browser_native_pig_rooting --runtime worker|main --out <new folder>` builds the test sow
for its run (`tests/petz/built_pets.py`) and checks the file's SHA-256 against the build before importing it. The
results below were recorded with a saved pig's file, which the check took before; no result with the built sow is
recorded here yet.

Run `node --test tests/petz/native-pig-rooting-natural-source.test.mjs` to check the eight helper modules.
The test builds them in a temporary directory and removes it afterwards. Set `PIG_ROOTING_SERVED` to inspect
an existing set instead.

Both MAIN and WORKER verify natural Rooting phase 0 followed by movement in the
same tracked goal generation, using the unchanged original pig file and public
admission at the ordinary 20 Hz clock. No filter, goal insertion, actor state,
clock or RNG is forced. Completed native update ancestry and source-defined queue
copies/deletions distinguish retained episodes from replacements.

Both runtimes reached generation 4 (after 792 updates on the worker and 486 on main). Each then used
Debug Pause and File > Save Petz, verified the committed file's content hash, and
closed through File > Exit with no native owner left.

The observation is bounded by 6,000 updates or 300 seconds, with explicit capacity
limits of 32 generations and 2,048 retained plan rows or lineage events per
generation. Capacity exhaustion is incomplete, never success; native and observer
faults fail the check, including after an earlier proof. This coverage does not establish phase-8 completion, native fresh
readback of the saved pet, or a Pig performance improvement. Those remain open.

## Pig environment emotion references

`tests/petz/native-pig-update-environment.test.mjs` reproduces that game stop from
the Back Yard report. Eight focused checks cover emotion kinds 4 and 6,
target/cursor subjects, actual manager copies and reference retirement,
failed chance, native-exception cleanup and retained host-error diagnostics.
The environment and emotion tests cover these, with original-source checks in
`test_native_pet_update_environment.py` and
`test_native_special_breed_behavior.py`. The latter pins the complete Pig
module; the original stack layout and unwind handlers are valid.

`python -m tests.petz.check_browser_native_pig_environment --runtime main|worker
--evidence-prefix <new folder>` exercises the production module
with an imported, adopted Pig in Back Yard. Each isolated browser run checks
all four emotion-kind/subject combinations, two retained manager references,
exact temporary-reference retirement and a released temporary stack. It
then resumes ordinary updates and requires a zero-owner native Close.

These are selected-branch integration checks, not an observed natural
behavioral trigger. While publicly paused, the fixture temporarily selects
state 9, personality values, a positive emotion seed, the timer/base gates,
the subject and one successful chance draw. It suppresses the native
diagnostic-print pointer during that call. Fields, references and the RNG
function are restored; the selected draw does not advance the shared RNG.
Production modules are served unchanged, and the saved Pig fixture is
verified unchanged. No user browser profile is used.

Both runtimes pass. This check
does not establish every Pig behavior or a long-running Back Yard soak.

## Bunny port recordings

A review independently passes all four tests in
`tests/petz/native-pig-bunny-sounds.test.mjs` with `PETZ_GAME_DIR` pointing to the
read-only installation, and all four in `tests/petz/test_native_pig_bunny_sounds.py`.
These check the original sound-list mappings, enabled/disabled sound dispatch,
young frequency adjustment, all 25 file hashes and PCM formats, and Bunny-only
startup packet inclusion. No original executable runs.

`tests/petz/check_browser_native_bunny_sounds.py` passes on both runtimes. A Bunny selected through
Pick A Pet in the Adoption Center receives selected native sound calls: row 203
finds and caches `BN_OINK01`, row 146 `BN_OINK03`, and grooming row 234 retains
`ct_lickgroom01`. The check requires no playback error and verifies resource/cache
selection. It was reviewed, not rerun, for this documentation update; it does not
establish audible output or natural selection of every mapped sound.

The [asset licence](../../../resources/petz/sounds/bunnyz/LICENSE.md) records
six CC0 sources by kessir, lucyve and BeeProductive: one original WAV and five
lossy HQ MP3 previews. Conversion windows were selected using signal measurements,
not listening. Subjective clip quality and in-game audibility remain unverified.

## Portrait depth-sort reset

Portrait capture sets the actual Ballz `+78e8` byte before both the primary
and newborn render.

The picture suite's regression
uses actual Ballz storage, verifies primary and newborn flags before repeated
renders, simulates the renderer consuming each flag, checks neighboring bytes
and checks temporary ownership. The original byte stores are at `4d37c7`
and `4d3a54`; no original game executable is run.

Existing saved portraits need normal recapture
or Options → Cheat Options → Retake all pictures; reloading alone does not
regenerate them.

MAIN and WORKER pass public **Retake all pictures** for representative Boar
and Buck fixtures. 

Five supplied saves also pass individually in WORKER: three pigs (a sow among them)
and two bunnies (one a mother). All 13 draws observe the actual reset byte
changing from one to zero, including the sow's and the bunny mother's linked newborns rendered
at 72×53. Each parent's live DIB exactly matches its persisted pet-file DIB;
The sow's three embedded piglet pictures and the bunny mother's three embedded bunny pictures
also match their live DIBs. The selected Case-row canvas matches the saved
picture's native conversion. Public Retake uses the real options UI; the
check opens the Case popup through the existing native inspection API and
selects its exact descriptor command by mouse. Each run finishes strict
native Close with zero tracked owners and unchanged source/input hashes.
Exact-save coverage on the main runtime is not
claimed.

`tests/petz/check_browser_native_pet_portrait_order.py` takes `--roles` (default `boar buck`) and builds those pets
for the run. For example:

```powershell
python -m tests.petz.check_browser_native_pet_portrait_order --runtime worker --out <new folder>
```

This verifies capture, direct persisted-storage readback and Case display,
not page-reload readback, dropping behavior or settled gameplay admission.
The evidence records actor state and host; the pig, for example, is in State 15
outside the current Area when captured. Before-retake PNGs are taken after
startup/travel and may already reflect a normal recapture. The saved pets used for this are a player's files and
are not part of the repository or of the documentation.

## Pig/Bunny adoption appearance

Seven fresh WORKER browser profiles pass actual public Pick A Pet generation
with a controlled positive LnZ seed. Only the normal initializer's seed input
is controlled; native selection and appearance construction still run. Adult
and young texture lists and base-ball colours match each other in every case;
the generated adult profiles match the expected appearance group. Portrait
captures show the resulting looks.

| Breed | Profile | LnZ seed | Public adoption, save and Case reopen |
| --- | --- | --- | --- |
| Bunny | white (`BN`) | 5 | Pass |
| Bunny | albino | 4 | Preview checked |
| Bunny | brown | 3 | Preview checked |
| Bunny | pink | 1 | Preview checked |
| Pig | large | 1 | Pass |
| Pig | normal | 2 | Preview checked |
| Pig | palette 15 (`dark` CLI group) | 18 | Preview checked |

The Pig `dark` identifier is a harness group name: its palette 15 body renders
pale grey with black spots, not a dark coat.

White Bunny and large Pig also complete public adoption, save and an actual
Case selection that reloads the saved pet. Their adult and young appearance
signatures retain every checked field exactly except the three Paint Ball
direction components, which use an absolute tolerance of 1e-6. This exception
matches the native format: paint writer `474150`–`474230` writes doubles through
a fresh stream's six-significant-digit `%.6g` format, then the paint loader
normalizes the parsed vector again. It does not relax colours, texture indices,
ball sizes, spot counts or other discrete appearance fields.

All seven final evidence records are `passed`, source pins are unchanged, and
native Close leaves zero tracked owners. Evidence, signatures, portraits and
pins are under `local/pig-bunny-appearance/worker/{breed}-{profile}/`.
The runs establish selection of all four Bunny profiles and all three Pig colour/size
groups, including both tail choices and differing spots. They do not establish
that the extra Bunny profiles' literal colours match their authored palette, or claim
every theoretical combination was individually generated in a browser.

`tests/petz/native-pig-appearance-original.test.mjs` adds bounded native-parser
coverage of 256 seeds. It reaches all three Pig groups, both tail choices and
every outcome of all 54 original spot blocks: 57 distinct authored spot rows,
including each row's absent state, and 256 distinct patterns. The Bunny look
suite checks coordinated sections and original profiles; the COTTONWHITE
original-resource test separately confirms pale-grey speck decoding. These
checks total 13 passing unit tests (11 existing look/selection checks, the
256-seed Pig regression and the COTTONWHITE test). They verify selection and
texture decoding; the literal-colour correction has separate evidence below.
See the [resource inventory](../pets/pigs-and-bunnies.md#pig-and-bunny-appearance-variants).

### Bunny authored palette

The three extra Bunny profiles translate literal colours from the palette
shared by their original BMP textures into the initialized game palette.
Six focused tests include original-resource Ballz Info materialization, lazy
palette initialization, malformed palette rejection and preservation of
geometry, texture IDs, special colour tokens and the white BN profile. The
pink head regression failed at game index 221 before the correction and
passes at 181 after it.

Controlled original-seed adoption previews and native portraits pass for
white (seed 5), pink (1), brown (3) and albino (4) in WORKER, and pink (1) in
MAIN. Each verifies all 67 adult and young primary and outline colours against
the original profile and live palette. White also matches its retained full
appearance signature, using the existing Paint Ball direction tolerance.
Portraits were visually inspected. Each of the five runs retains 3,225
unchanged source/input pins and closes with zero tracked native owners.

This palette acceptance does not cover adoption/save/reload of the
corrected variants or recolouring existing saved LnZ text.

The later pink-adoption exclusion and matching brown/pink tails have 26
focused passing tests: 15 Bunny/adoption tests, 10 existing LnZ-section tests
and one original-resource saved-profile test covering four historical
brown/pink generation combinations. The last test uses actual native Ballz,
Add/Paint consumers, the materialized writer, and supplied-text reload/parser;
it covers BN and BNKIT, juvenile overrides, edited-profile rejection,
scientific numeric tokens and trailing-buffer preservation. Pink remains
loadable for existing pets. These are component checks, not new browser
appearance or saved-pet visual acceptance; the five browser runs above predate
these tail/adoption changes.

### Appearance matrix command

Run the currently adoptable browser matrix from the code checkout. Pink seed 1
is historical evidence above, not a current pink-adoption command:

```powershell
$cases = @(
  @('Bunny', 5, 'white'), @('Bunny', 4, 'albino'),
  @('Bunny', 3, 'brown'),
  @('Pig', 1, 'large'), @('Pig', 2, 'normal'), @('Pig', 18, 'dark')
)
foreach ($case in $cases) {
  $persist = @()
  if ($case[2] -in @('white', 'large')) { $persist = @('--persist') }
  python -m tests.petz.check_browser_native_pig_bunny_appearance --runtime worker --breed $case[0] --seed $case[1] --group $case[2] @persist --out <new folder>
  if ($LASTEXITCODE -ne 0) { throw "Appearance check failed: $($case[0]) $($case[2])" }
}
```

## Pig portrait equal-depth eye ordering

The earlier `+78e8` byte correction establishes full sorting, but does not
resolve equal-depth ties. Captures of two saved pigs reproduced a missing
left pupil in the raw 24-bit render, before saved-picture conversion or Case
display. Both bad images placed eye 32 before muzzle ball 56; both good images
placed the muzzle first. Their actual portrait depths are both -35, with
intersecting radii 5 and 9. The tie remains at original scale 170 (-58 each).
Invalidating Cartesian caches did not change the geometry or cure the tie.

The portrait-only correction uses the model's eye indices and exact-depth,
projected-overlap tests, restores the live order in `finally`, and leaves
saved poses and normal room rendering unchanged. The browser regression
is `tests/petz/check_browser_native_pig_portrait_ordering.py`.

On the worker it passes for two pigs together and then for a sow as a pair with her newborn. It replays a
captured bad incoming permutation and exchanges only eye 32/muzzle 56 for the
control. After warming the same input, actual render poses and final orders
match, and the entire 108×80 DIBs are byte-identical. Saved poses and incoming
live orders remain unchanged. Public **Retake all pictures** then persists
both singles and sow's mother/newborn composite; all three embedded piglet
DIBs match their live pictures, including the linked newborn's 72×53 render.
The selected Case-row canvas matches the persisted image. Final single-Pig
images show both pupils. Both sessions finish strict native Close with zero
tracked owners; portrait-module and read-only input hashes remain unchanged.
The Case popup is opened through the existing native inspection API; this is
not page-reload persistence or autonomous admission coverage. MAIN was not
repeated for this correction.

Whole-image equality is conditioned on equal actual render poses. The original
Cartesian cache warm-hit block `456733..456778` publishes only rectangle
bounds; a cold calculation also writes tilt/depth outputs. Repeated captures
can therefore differ without changing the saved pose. The first seeded sample
is retained separately, and the regression asserts render-pose equality before
pixel equality rather than treating cold/warm differences as a repaired bug.
No global cache or pose-generation change was made. Existing stored portraits
still require normal recapture or **Options → Cheat Options → Retake all
pictures** with the affected pets out; loading the updated code alone does not
replace them.

## Fresh Bunny material colours

With PETZ_GAME_DIR pointing at the original installation, the Bunny profile
suite passes eight tests. Its original-resource matrix covers all 442 Ballz
Info, Add Ball and Paint Ballz rows across white, albino, brown and pink,
including all 268 originally active texture controls. It checks ears, faces,
eyes, markings, texture indices, geometry and the unchanged white profile.
Synthetic cases cover both texture-range boundaries, untextured rows, outline
conversion and comments. Brown/pink chest colour 75 retains native shade 5;
the historical palette conversion to 119 selected shade 9.

The native-writer saved-tail suite passes its four-generation Brown/Pink
scenario: literal, fully palette-corrected, ear-corrected and current profiles.
BN/BNKIT reloads retain their existing ear and paint colours, including
historical 185/119. Only the established tail byte changes. Custom appearance,
unrelated bytes, padding and juvenile overrides remain intact. Albino native-
written saves and supplied white profiles retain their identity through reload.
No saved-ear or saved-marking migration is performed.

Direct native material checks cover ball pens (four tests), connecting lines
(five tests) and paint (six tests). Fixed-colour ear texture stays attached at
33 throughout its shade band; 185 disables it. Paint retains texture at both
75 and 119 but selects different shades, establishing the chest discrepancy
independently of the profile conversion. The palette oracle has four tests.

The saved-world portrait fixture supplies only original white BN, without
production's extra-look packet/service. Its retained portrait is a white
baseline and does not establish coloured-variant visual correctness.

Production-page WORKER checks also pass for newly generated brown (seed 3),
albino (seed 4) and white (seed 5), one isolated browser at a time with GPU
acceleration disabled. Each uses the real public adoption preview, checks the
adult and young palette values, captures the native portrait and closes the
application cleanly. The three captured portraits were inspected. White also
matches its retained full appearance signature, with the established paint-
direction float tolerance. Source hashes stayed unchanged during each run.
Pink remains excluded from new adoption and has original-profile/save checks,
not a newly adopted browser preview. These checks do not assert a hosted build
or sustained gameplay acceptance.

## Bunny coats

The [bunny coats](../pets/pigs-and-bunnies.md#bunny-coats-port-addition) were
built and their tests
were run with them, one group at a time: `native-bunny-coats`, `native-bunny-looks` with
`native-pig-offspring`, the server route test and the changelog check,
`native-bunny-litter-original` (each of its three tests) and `native-pig-litter-original` passed. These are
local runs, not a hosted build. After those runs the pattern white, the Dutch blaze, a
memory assertion in the litter test and the browser check were changed (below);
**the changed tests and the changed check have no recorded run yet**.

Node, no game files needed (in `tests/shared/component-suites.txt`):

```powershell
node --test tests/petz/native-bunny-coats.test.mjs
```

- the coat code: every pattern, colour and variant there and back; no seed
  from 0 to 40,000 is a code; malformed codes are not coats;
- adoption counted over all 32,767 seeds: one colour 48–52%, each of the
  thirteen 3.3–4.4%, the classic three together 9–14%, each pattern 11.5–13.5%,
  every pattern colour and pair present, no pink; a classic look is an
  old-style seed at most eight on whose letter picks it; five seeds are pinned
  by name;
- birth: a whole coat for 48–52% of the 8,192 kit seeds;
- the parts and the areas name every furred ball once;
- the generated text through the real LnZ parser, on a stand-in for `BN.lnz`
  and (when the tree has it) on the real one: 67 balls, 27 added balls, the
  fur three times, only colours changed, the paw pads first, at most 16
  patches, and each coat's own facts (Himalayan points and ruby eyes, the
  Dutch white and blaze, a Broken coat's 4 to 8 patches by variant, Tricolour
  in two colours, Harlequin crosswise and swapped by bit 0);
- the looks service: a coat for a coat code, the merged text for every other
  seed; the adoption rule only inside an adoption and only for `bn.lnz`;
- a read of `bn.lnz`, also as `bnkit.lnz`'s include, parsed as the coat of its
  seed; saved text first; a given seed kept;
- source pins: the rule is asked where the seed is drawn, and the coats module
  uses no world.

Updated with it: `tests/petz/native-bunny-looks.test.mjs` (a given seed keeps
its look in an adoption too; the rule never gives pink) and
`tests/petz/native-pig-offspring.test.mjs` (a bunny pair gets the bunny's
finish, a pig pair the pig's, every other pair of one kind none, and a litter of
two kinds its carrier's, so none for a dog or a cat; needs `PETZ_GAME_DIR`).

Node, with the imported originals and the project Python (pets are adopted
through port code with chosen LnZ seeds; `tests/petz/native-built-pet-fixture.js`
has a `bunnyCoats` option that installs the looks service as production does):

```powershell
node --test --test-name-pattern="blue Dutch" tests/petz/native-bunny-litter-original.test.mjs
node --test --test-name-pattern="two black" tests/petz/native-bunny-litter-original.test.mjs
node --test --test-name-pattern="classic white" tests/petz/native-bunny-litter-original.test.mjs
```

- a black doe and a blue Dutch buck, mated through `57f1b0`, four kits and
  eight more appearance draws: every body area of every kit, adult and young,
  is the dam's or the sire's; a kit whose seed says "whole" has one parent's
  coat; kits with both parents' areas and kits with one whole coat both occur;
  the four saved kits read back from the doe's file with the looks they were
  given; and (added after the runs above) the native memory in use is the same
  before and after the last of the extra kits is made and destroyed. Before
  that addition these tests compared memory only around the reading back of
  the saved litter, so they could not have shown memory left by the making of
  a kit;
- two black bunnies: every kit black, with the paw pads as its only paint;
- a classic white buck (LnZ seed 5) and the black doe: cotton and fur on one
  kit.

Browser, one part for each run, each in a fresh profile with pets it makes:

```powershell
python -m tests.petz.check_browser_bunny_coats --part pure|patterns|litter|save --out <new folder>
```

- `pure`: Pick A Pet > Bunny with a coat code as the picked bunny's LnZ seed,
  for five plain colours, and once with seed 5 (the classic white): each keeps
  its seed and has the fur; pictures young and adult of each;
- `patterns`: the same for eight patterned coats, with two more pictures of
  each adult, from the side and from behind;
- `litter`: a blue Dutch and an orange bunny in the two slots, six kits made by
  the game's own gamete, genome and appearance routines (nothing saved): every
  area of every kit is one parent's; pictures of the parents and of each kit,
  shown on a bunny picked with the kit's own LnZ text; one more kit is made and
  given up at once with the native memory compared before and after, and the
  kits are given up before the game closes;
- `save`: a chocolate Dutch bunny adopted through Adopt Now, saved, the game
  closed and started again, the bunny taken out of the Case: the same look.

The side and rear pictures are the game's own pet picture (Pet `+474`,
`4d3620`) with the rotation word of the pet's portrait pose (PetzInfo `+44f0`,
`+40`: what a breed's `[Head Shot]` rotation fills) moved by 64 or 104 of 256
for that one picture and put back.

**Recorded runs** (Edge, headless, with the
coats then in three parts): all parts passed; putting a pet back at the Door worked. In
the pictures the plain colours were clean and clearly different; Himalayan,
Broken, Tricolour and Harlequin read as themselves from the front; the Dutch
coat had no white above the eyes, and the fur's white looked light grey beside
the classic white. The litter part wrote all its pictures (a whole blue Dutch
kit, a whole orange kit, an orange kit with white feet, a kit with orange ears
on a blue Dutch head and body) and then failed at the game's close (59 s): the
close counted 9,623 heap allocations, 5 global blocks and 1 lock still in use.
The check's page code had made the six kits (and the gametes and the genome
they came from) and never destroyed them; a kit is three LnZ of 512 ball rows
each, 9,216 row allocations for six. That reading is not yet confirmed by a
run. The check now gives up the gametes, the genome and the kits the way
`57f1b0` gives them up, and records the memory around one kit made and
destroyed (`kitMemoryProbe`), which separates the check's own leftovers from
anything the making of a kit would leave.

A slot that holds a pet cannot be picked into: Sprite_Adpt input `4dd770`
answers "Name Tag In Use" (`401b40`). The first form of the check picked again
into the same slot and stopped there after its first coat (61 s;
that coat's two pictures were written and showed a black bunny with the hair
fur, so the fur texture reaches a bunny in the running game). The check now
frees a slot the way a player does, as `check_browser_rehoming.py` does with
its visitor: it carries the slot's pet by the scruff (right mouse button) to
the Door and lets go, and the pet goes back in (State 13). It waits for a pet
still coming out of the Door, requires the Door to be unlocked (a locked Door
sends a dropped pet back), and records the seconds each put-back took in
`evidence.json` (`putBack`). The second litter parent takes the slot of the
walk-in stray, which is put back the same way.

The controlled-seed check of the classic looks
(`check_browser_native_pig_bunny_appearance`, seeds 5, 4 and 3) needs no
change: a seed that is given is kept.

**Limits.** Nothing above shows that a coat looks like its name; that is what
the pictures are for. Not covered by any check: the Adoption Center's own
draw giving coats in play, a litter born in the Nursery, export and import of a
coated bunny, a player's breed files replacing every breed that carries the
fur texture, the original game loading a coated bunny's file, and frame rate.

### The Back Yard's visiting bunny

The Back Yard's pig and bunny hosts get the Adoption Center's looks
([Scene host characters](../world/hosts.md#scene-host-characters-1)). Node, no
game files needed (in `tests/shared/component-suites.txt`):

```powershell
node --test --test-name-pattern="Back Yard pig and bunny hosts" tests/petz/native-back-yard-area.test.mjs
```

The test makes the hosts through the Back Yard's own MakeHostCharacter
(`10003970`) and CreateHostCharacter (`4b0e20`) with the real looks service.
Its stand-in breed initialization (`+464`) asks the service what a bunny's
drawn LnZ seed of 100 becomes, as the adult LnZ load asks it, and stops there.
It checks that:

- the Back Yard's bunny and pig are made inside the Adoption Center's scope
  (100 becomes the center's look for that seed, a Dutch agouti coat), Arabia's
  Siamese host outside it (100 stays 100), and the scope ends with `+464`, also
  when that fails;
- the draws on the game's stream before `+464` are the same three (the two
  arrival draws and the species draw) with the looks service and without it,
  and so are the breed file, the LnZ argument, the load flag and the mix flag.

It has no recorded run yet. **Limits.** The stand-in initialization loads no
real bunny: what the scope does to a real `bn.lnz` load is covered by the coat
checks above. A visiting bunny with a coat has not been seen in the Back Yard
in either runtime. To see one in the game, go to the Back Yard, open Options >
Cheat Options and, under Rooms > Hosts, choose Cotton (Bunny) and press Call.
Send back and Call again bring another bunny with a look of its own.

## Bugs

- [Portraits were drawn without the native full depth sort](../interface/bugs/port/portraits-drawn-without-the-full-depth-sort.md) (port): The renderer read +78e8 as zero during portrait capture.
