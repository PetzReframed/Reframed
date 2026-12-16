# Pigs and bunnies

[Documentation](../../README.md) | [Pets](README.md)

Port additions that make pigs and bunnies adoptable: where their resources come from, their appearance variants and the bunny coats.

### Adoptable pigs and bunnies (port addition, deliberate deviation)

**Why.** Petz 5 still ships Petz 4's pig and bunny (`Resource\Dogz\Pig.dog`,
`Resource\Catz\Bunny.cat`), but hides them from Pick A Pet and, like Petz 4,
never lets them breed ([quirk](../original-game/quirks.md#pigs-and-bunnies-are-in-petz-5-just-hidden)).
A port switch, **on by default**, makes them adoptable
and lets a pig breed with a pig and a bunny with a bunny. Off is the exact
original. Strays stay cats and dogs either way.

**The switch.** `PETZ_PIGS_BUNNIES` (default `true`; see
[deployment settings](../../setup/deployment-settings.md#adoptable-pigs-and-bunnies)), and
a box for each animal in File > File Manager' Breeds: Pigz and Breeds: Bunnyz,
kept per browser under `petz-port.pigs` and `petz-port.bunnies`, UI key
`menu.options.general_options.pigs_bunnies`. Without a stored choice the
deployment default applies to each. They are read when the game loads (the breed
catalog is built once, by `4bbb70`), so a change applies on reload. The world
value is `world.nativePigsBunnies`, `{pig, bunny}`; `web/petz/native-pigs-bunnies.js`
holds the helpers every change point asks (`nativePigsBunniesOn`,
`nativeSpecialBreedOn`, `nativePigsBunniesFilePath`, `nativePigsBunniesSkip`,
`nativePigBunnyBreed`), so each animal follows its own switch: pig only, bunny only,
both or neither.
Every change point below keeps the original condition and adds only a
switch-guarded pig/bunny path, so with the switch off nothing differs.

**What changes with the switch on.**

| Original | Address | Port with the switch on |
|---|---|---|
| Breed files | `DownloadInfo::LoadAll` `4bbb70` scans `\Resource\Dogz\*.dog` (ELoadType 1) when Shell `+278 != 0` and `\Resource\Catz\*.cat` (0) when `+278 != 1` | Also `\Resource\Pigz\*.pig` as dogs after Dogz while the pig is on and `\Resource\Bunnyz\*.bunny` as cats after Catz while the bunny is, under the same mode tests. `Pig.dog` and `Bunny.cat` are mounted there as `Pig.pig` and `Bunny.bunny` (byte copies; the browser file system maps the payload paths) and are no longer in Dogz and Catz, so class ids `0x3fc`/`0x3fd` stay unique. The breed module platform loads the moved paths as the same verified module. Class lookups use ELoadType and class name. The Case uses a file path, so the save reader resolves either spelling to the mounted file after checking the header. The breed sort `4bbdc0` still puts them last, the one that is on before the one that is off. |
| Pick A Pet | `4dddc0`, rows `count − (+278 == 2 ? 2 : 1)` (`4dde41..4dde5a`) | the rows of the animals that are on too, as in Petz 4: only the trailing rows of an animal that is off are left out (`nativePigsBunniesSkip`). |
| Adopt Now | `4de7a0` sets PetzInfo `+5bbb1` (neutered) for load-info flag `0x8` breeds; Petz 4's `4d9680` does the same (the help's "arrive already neutered") | not set: they arrive able to breed. A saved neutered pig or bunny (including a Petz 4 import) stays neutered; the reverse-spay cheat can undo it. |
| Mate goal | `GoalMate::Filter` `543020` requires the pet's IsCat or IsDog (Pet `+14`/`+18`) | a pig or bunny also qualifies. |
| Mate plan | `PlanMate` `55f9f0` phase 0 aborts when neither `+14` nor `+18` | not for a pig with a pig or a bunny with a bunny. |
| Conception | `PetSprite::Mate` `57f1b0`: species adjective `+18c(1)` equal, then IsDog or IsCat for both | the species test still runs first; the IsCat/IsDog test is skipped only when both pets are Pig or both Bunny (by their breed module), so a pig and a dog (same species adjective) still cannot mate. |
| Appearance genes | `PetSprite::ConstructGenome` `4bed10` builds chromosome 2 (the LnZ genes `4c8260` reads) only when IsDog or IsCat (Petz 4 `4bb2e0` the same) | also for a pig or bunny, so a new pig or bunny can be a parent. |
| Offspring LnZ path | `4c8260` builds `\PtzFiles\Dog\` or `\PtzFiles\Cat\` + string 1002 from IsDog | Pig uses `\PtzFiles\Dog\Pg\Pg.lnz` (its own LnZ's folder). |
| Conception banner | State72 `529c90` labels the litter `IsDog ? "puppy" : "kitten"` | "piglet" for pigs and "baby bunny" for bunnies (the port's wording). |

**With Behavior Options > Affinity Goals** (port addition, off to begin with), Plan 52 phase 0 also lets a pig or a
bunny start the Mate scene with a pet of another kind under that pair's mating rule (Dogz with Pigz mating, Catz with
Bunnyz mating, and the mating rules of the pairs that court only through a rule). Its courtship rules let a pig court
a cat or a bunny and a dog court a bunny. Every pair of two kinds has a litter rule. Under it, and only while each pig
or bunny of the pair has its switch on, conception `57f1b0` gives the pair a litter of the carrier's kind: a pig that
carries gets the LnZ genes, the offspring LnZ path, the scale clamp, the coat pass and the "piglet" banner of a pig
litter, and a dog or a cat that carries gets none of them (a bunny that carries likewise gets the bunny's). For a pig
and a cat, a pig and a bunny, or a bunny and a dog, whose species values differ, the rule also lifts conception's
species test for that pair ([A litter of two kinds](affinity.md#a-litter-of-two-kinds)). With Mixed looks too, a dog
and a pig mix real parts, as they share the dog's skeleton: the coat pass then follows the parts that are the Pig's,
whichever parent carries, and the young's own breed stays its carrier's kind's
([Dogz with Pigz: parts of both](affinity.md#dogz-with-pigz-parts-of-both)).

**What a litter uses.** Nothing else is species-keyed. The newborn, infant,
nursing, suckle, crawl and carried behaviours (Goal/Plan NewbornWriggle,
NewbornCrawl, Nurse, SuckleSprite, FierceInfant, StateNewbornCrawl, the
suckling states, GetIsNewborn/GetIsInfant) and the Nursery module make no
IsCat/IsDog call. A breed SCP only replaces or appends species actions
(`47d910`); Pig's overlay changes 163 DOG actions and Bunny's 97 CAT actions
(plus 22 animations of its own) and none removes one, so baby bunnies move
with kitten animations and piglets with puppy animations. Their sound lists
point the newborn and infant rows at the shared kitten (`sharedsnd\kitten`)
and puppy (`sharedsnd\puppy`) recordings (the port plays their own sounds
instead; see below). Growth uses `[Little one]`
(`PGBABY`, `\ptzfiles\cat\bn\bnkit.lnz`) through `57da00` like every breed.
This is all the data either game has; Petz 4 never let them breed.

**The modules' own behaviours (ported).** A picked pig or bunny's
breed initialization (`1a2e..1e57` Pig, `1784..19b2` Bunny) registers the
module's own goals, plans and state. Breed initialization runs on the scoped
world proxy (`native-shared-world-routing.js`); the behavior registry
resolves that proxy to its real world (`Symbol.for('petz.native.scopedWorldTarget')`,
only after the real world misses), so the definitions it registers are the same
full records as the EXE's. The bodies are ported in
`web/petz/native-special-breed-behavior.js` and reached from the goal Filter
(`native-goal-candidate-filters.js`), goal/plan Execute
(`native-pet-goal-dispatch.js`) and state (`native-pet-state-dispatch.js`)
dispatchers; a module descriptor is destroyed by its own slot 0 (base table,
library release):

| Module | Table | Class | Bodies (Execute / Filter) |
|---|---|---|---|
| Pig | goal `8e08` | GoalRooting → plan `8dbc` | `10004080` / `10003d30`: priority 98 and score 90 when biorhythm `+72c(a,1) < 10` and `+72c(a,0) > 20`, else 75 |
| Pig | goal `8df4` | GoalNaughtyMakeAMess → EXE plan 58 | `10002ed0` / `10002c40` |
| Pig | goal `8de0` | GoalPigRollOnGround → plan `8dac` | `10003240` / `10002fa0` (no roll region in the scene → never chosen) |
| Pig | goal `8dcc` | GoalPigPushWithNose → EXE plan 69 | `10003a70` / `10003590` |
| Pig | plans `8dbc`, `8dac` | PlanRooting, PlanPigRollOnGround | `10004260` (jump table `10004764`), `10003300` |
| Pig | state `8d9c` | StatePigSwatting (state code `0x6200`, id in `+4be0`) | `100049c0` |
| Bunny | goal `5554` | | `10001c40` / `10001c30` (`xor eax,eax; ret 0x24`: never chosen) |
| Bunny | plan `5544` | | `10001d30` (unreachable) |

PlanRooting's phase-0 point helper (`10004780..100048a2`) projects ahead by
the pet width with rand2(-15,15) heading jitter. Only an outside forward point
uses a second draw to project behind. Both tests read the canonical Shell
rectangle's numeric `.left`, with inclusive left/top and exclusive right/bottom
edges. The port previously compared against the RECT object and rejected valid
points. Canonical actor/plan/Shell regressions verify exact destinations and
conditional draw/call order; this correction carries no performance claim.

Natural browser observation in both MAIN and WORKER verifies a completed
Rooting phase-0 invocation and subsequent movement in the same goal generation,
without inserting goals or changing native scheduling. Public Save Petz commits
and strict public Close also pass. This is not phase-8 completion, native fresh
readback or a performance result; see
[natural Rooting coverage](../testing/pigs-and-bunnies.md#natural-pig-rooting-phase-0-and-movement).

Pig's own Pet virtuals: `+4d8` PetJustAteSomething (the base, then +1 to
biorhythm row 2 when `+18c(0xd)` is 0), `+4dc` MeetFoodFinickinessRequirement
(any food), `+4e0` FindSomethingToEat (identical to the base), `+4f4`
HandleMiscEnvironment (the base, then the pig's mud/biorhythm timer and
EmotionToken 4/6 `0x37` when `+3d04 == 9`), `+614` GetSwatMissDistance (no
`+350` gate) and `+478` GetAdptIcon. Bunny overrides only `+478`.

**Breeding needs.** Three port changes make a litter possible (the first two switch-guarded):
- *Bunny's ball count.* `BN.lnz` comments out `;[Num Ballz] 67` and has no
  ball data of its own, so building a baby bunny's appearance stopped
  (`[Num Ballz]` −1). With the switch on, an LnZ without a reference whose
  ball count is still −1 and whose `+18` is 1 (as for `BN.lnz`) gets 67, the count the
  file names. Petz 4 never built a bunny offspring, so neither game had this
  path.
- *Appearance genes.* A Petz 4 pig or bunny (and any pig/bunny made before
  the switch) has chromosome 2 unset (every gene −1, as Petz 4 `4bb2e0` leaves
  it). Conception builds chromosome 2 for a same-breed pig or bunny pair
  whose gene 1 is still −1 (`ensureLnzGenes`, the same generator
  `4bed10` uses for a new pet), just before the litter's genome is mixed.
  Doing it at mating rather than at import leaves the imported file and the
  Case unchanged until the pet actually breeds.
- *Deletion.* The appearance builder, child restoration and LnZ library
  release delete a breed-module pet through the breed's own slot 0
  (`native-breed-deletion.js`: Pig's and Bunny's four films and their moved
  reference head; Sheepdog's moved head) instead of the plain PetSprite
  deleting destructor; for every other breed that is the same call.

**Port fixes found on the way** (found by the pig and bunny runs):
- Pet deletion through the appearance builder, child restoration and LnZ
  library release goes through the breed's own slot 0 (above); this also
  covers Sheepdog's moved reference head. Bunny's and Pig's four films are
  destroyed by their own slot 0 (`100016f0` / `100019b0`), which is
  `~Petz 5Filmstrip` `434a70` (ordinal 1097) and `PetzDelete` (5638), so the
  port destroys them as EXE films.
- The Pig port's own virtual calls reach the EXE bodies the module imports:
  `+85c` FindSmallDesktopToy `573100`, `+35c` IsSpriteInStrongContainer1
  `4b5c00`, `+6c0` LookAtSprite1 `4f4a30`, `+820` MapAndPlayPetSound `56e230`,
  `+6d8` PlayDogAction4 `4f4dc0`, and Pig's own `+3b8` (`100048c0`, aims 42,
  42, 0, 0).

**Young sounds and icons (deliberate deviations).**
- *Young sounds* (switch on only). The original newborn, infant, puppy and
  kitten rows use shared dog and cat recordings. `web/petz/native-pig-bunny-sounds.js`
  remaps 176 young Pig rows to Pig recordings at 1.3 times their normal frequency,
  and 65 adult Pig dog-voice rows to Pig recordings at their normal frequency.
  Bunny's young rows use the rabbit recordings below at 1.3 times their normal
  frequency, except burps and hiccups, which retain adult cat recordings pitched
  up. Unshipped names and `bw_grunts` remain silent. The hook runs in
  `native-sound-playback.js`; other breeds and the disabled option retain their
  original mappings.
- *Bunny recordings* (switch on only, deliberate port addition).
  Bunny.cat ships no WAV recordings of its own. The port supplies 25 short
  rabbit clips: honks, squeaks, grunts, tooth purring, a sneeze, thumps, drinking
  and chewing. The files are 16-bit PCM mono at 22,050 Hz, each under a second.
  `server/petz/native_bunny_sounds.py` pins their sizes and SHA-256 digests and adds
  `port` WAV rows beside the unchanged Bunny.cat startup module. The browser
  validates the same pins in `web/petz/native-texture-resources.js`. Sound playback
  keeps GetSoundName and replaces only the selected file stem, so the native
  resource search and cache remain in use. Of 186 mapped Bunny rows, 180
  select rabbit clips and six retain cat burps/hiccups. Adult clips keep their
  normal frequency. Toy rows,
  grooming and other unchanged body sounds remain original cat recordings.
  The six CC0 sources are attributed to kessir, lucyve and BeeProductive in
  [the asset licence and conversion record](../../../resources/petz/sounds/bunnyz/LICENSE.md).
  One source is an original WAV; five are lossy public HQ MP3 previews.
  Clip windows were selected by loudness and zero-crossing measurements,
  without listening. Selected native playback/resource-cache checks pass in
  both browser runtimes; perceived quality and audible output were not
  verified. See [Bunny recording checks](../testing/pigs-and-bunnies.md#bunny-port-recordings).
- *Icons* (always on). `web/petz/native-pig-bunny-icons.js` draws them in code; no
  original image is copied. Bitmap 1050 of both modules (the Pick A Pet and
  Case rows, through `4d70a0`) is a 16x16 black full-body silhouette, a
  standing pig and a sitting bunny, like the cat and dog bitmaps 504/505. In
  Petz 4 it was a star. The modules' own Adoption and Case icon sprites (Pig
  `AdptIcon_pg?`/`CaseIcon_pg?`, Bunny `AdptIcon_NewBreed?`/`CaseIcon_NewBreed?`),
  stars before, are 19x18 F and M silhouettes. The Pig has a compact rounded
  body, snout, curled tail and separated legs; the seated Bunny has long ears
  and a clear head/body profile. Both use the stock icons' binary pixel style.
  Bitmap 1050 remains a bottom-up 16x16, 4-bit DIB with black index 0 and
  white index 15. Each coloured button uses the same glyph at offset (1,1):
  NormA keeps at least two clear pixels around the silhouette, and PushA
  shifts it one pixel right/down while retaining a clear outer perimeter.
  The original F/M palette indices, blue normal ground and dithered pressed
  ground remain unchanged. `native-texture-resources.js` loads these generated
  resources in place of the modules' copies, with or without the Petz 4 bundle;
  original asset files are unchanged.
  `node --test tests/petz/native-pig-bunny-icons.test.mjs` passes 3/3 checks for
  bitmap/sprite formats and palettes, module-only resource replacement, shared
  popup/button glyphs, pressed translation and unclipped margins. The stock
  Cat/Dog bitmap 504/505 dimensions and black/white silhouette style were also
  checked directly against the original executable's resource bytes. Live
  Case layout/rendering acceptance is recorded separately in
  [Case camera toolbar checks](../testing/petz-photo.md#case-camera-toolbar).
- *Case name-tag icon* (always on, deliberate
  deviation). The original `4e3fd0` takes the name tag's icon
  from the Case skin's `ButtIconA`/`ButtIconB` frames: the base frame, plus the
  pressed offset `+3d3c`, plus 4 for a male, plus 2 when the species query
  `+14` is false. That query is false for Pig and Bunny, so they get the dog
  frames, which can look like a cat. `native-case-button-frames.js` has
  `icon`, which returns the pet's own CaseIcon film (Pig `+4bf4`/`+4bf8`, Bunny
  `+4bdc`/`+4be0`, female or male by info `+5bbb0`) with frame NormA plus the
  same pressed offset. Draw `4e40e0` (`native-case-drawing.js`) draws it in the
  same button rectangle, which still comes from the skin frame `4e3fd0` gives.
  Cats, dogs, empty slots and a missing film keep the skin frame, so their
  drawing is unchanged. The 19x18 CaseIcon sprites bring their own blue NormA
  ground, a little lighter than the skin's button. Tests:
  `tests/petz/native-case-button-frames.test.mjs` (the real Bunny, Pig, Alley Cat
  and Bulldog modules) and `tests/petz/check_browser_native_case_slot_message.py`,
  which saves crops of the tag.
- *Kept original*: spraying a pig is not a punishment
  ([Pig's `+7b4`](petting-and-cursor.md#spraying-with-the-other-bottles)), and its `+4dc` accepts
  any food (above).
- *Bunny colours:* the original active profile is white; the port also exposes
  the three shipped optional profiles through the stored LnZ seed
  ([resource inventory](#pig-and-bunny-appearance-variants)), and
  a new bunny can have a coat of the port's own
  ([Bunny coats](#bunny-coats-port-addition)).
- *The Back Yard host* now appears with the switch on, and the visiting pig or
  bunny looks like one on offer in the Adoption Center
  ([Scene host characters](../world/hosts.md#scene-host-characters-1)).
- *Community claims:* the Petz Wiki's Bunny and Pig pages, checked against
  the code ([references](../../research/references.md#petz-wiki-bunny-and-pig-pages)).

**Pig litters (switch on, port addition).** Pigs
cannot breed in the original, and its mating code makes a white puppy of a
piglet. `MixTraits` `4899c0` builds a piglet from its ancestors' `PG.lnz` rows
like any puppy, but a coat reaches an offspring only through
`[Fur Color Areas]` and `[Fur Markings]`, which `PG.lnz` does not have:

- `MixFurColors` `488a60` recolours every grouped ball by coat colour gene 14,
  which is white for a pig: its pink (colours 70 to 79) is none of the ten hues
  a gene holds. Measured on a pig pair with the unchanged routine, ball
  colours 75, 78, 79 and 25 became 15, 18, 19 and 15, and every colour group 0.
- `CopyBall` `486dd0` and `SetBallTextureAndColor` `488470` replace a ball's
  colour group by a fur area, and an added ball's colour and texture by its
  parent ball's.
- `MixFur` `488670` turns line edge colours into 244, and eyelid gene 13
  holds only its eighteen listed colours (79 became 125 or 105).
- Paint balls (nostrils, mouth, spots) arrive only through marking groups and
  `DoMixSpot` `488f50`, which both need the fur record: the piglet had none.
- The scale gene's range (`476a10`) ends at 160; `PG.lnz` authors 140, 170 and
  190.

For a pig with a pig, `4c7a30` (`native-lnz-offspring-appearance.js`) gives
`DoLnzMate` `489f40` a finish, `pigCoat`, which `native-lnz-mate.js` calls on
each `MixTraits` result, the adult LnZ and the young one, before it is copied
out. It takes the missing parts from the ancestors the routine itself drew:

- the colour and colour group of every grouped ball, the colour, group and
  texture of the added balls, the line edge colours and the eyelid colour from
  the Coat ancestor (trait 10), whose textures and base ball colours
  `MixTraits` already takes;
- the paint balls without a colour group (nostrils and mouth) from the Coat
  ancestor;
- the paint balls with one (the spots) from the two Marking ancestors (traits
  21 and 22, once each, as `MixSpot` `488d70` does), shuffled under the litter
  seed and kept by the spot factor (trait 20), as `DoMixSpot` keeps unmarked
  paint. A spot both ancestors carry is added once.

The piglet keeps no fur record, as no pig has one. In a descriptor whose pets
are all pigs the scale gene's range is widened to the gene's own value, at most
190 (`native-lnz-appearance-descriptor.js`). So a piglet takes its coat (pink
or white), its size, its tail and its spots from the sow's and the boar's
lines, litters differ, and its saved LnZ text reads back to the same look.
Every other pair gets no pig finish and no wider range. A bunny pair has a
finish of its own
([Bunny coats](#bunny-coats-port-addition)).

*Verified:* `tests/petz/native-pig-litter-original.test.mjs` adopts a white sow
(scale 140, curled tail) and a large pink boar (scale 190, straight tail)
through port code, mates them through `PetSprite::Mate` `57f1b0` and draws
eight more piglets from the same conception. Of the 12 piglets
7 have the sow's coat and 5 the boar's,
5 the sow's tail and 7 the boar's; their scales
run from 144 to 190 and their spots number
19 to 35 (the sow has 24, the boar
19), each of them a spot of one parent and none twice; the
nostrils and mouth come once; the young LnZ has the adult's coat parent, tail
and spots; and the four saved piglets, read back from the mother's file, load
with the looks they were given. A second test of the file delivers that litter in the
Nursery and raises it in the sow's family through the natural-birth fixture
([birth fixtures](../testing/breeding-and-family.md)). `tests/petz/native-pig-offspring.test.mjs` pins
that only a pig pair with the switch on gets the finish (and, with Affinity
Goals, a litter of two kinds that a pig carries). A cat litter and a
dog litter (the same mating and eight more draws each, built pets) are the
same with the modules as they were and as they are: every recorded row of
both parents' and all twelve looks is identical. The mother's saved file
differs in six places (one field of 20 bytes and five of 16, about 100 bytes),
the same six in which two runs of the same code differ. In the browser,
`check_browser_native_pigs_bunnies.py --breed Pig` passed on the main runtime
(three piglets, two white with the sow's spots and one pink; the save kept
them and one grew to Piglet). On the worker runtime it stopped at its last
step three times. Two of those litters were seen to be of one piglet (the
third was not recorded), and with a litter of one the check stops there
whatever the modules: once the only piglet is grown to its young stage the
Nursery holds no pet (the room's pet list and the Cheat list are empty at
once, with no error), and the check looks the kit up there. The same stop
came with the three modules as committed (`--serve-head`), and a copy
of the check that sets the Cheat Options' Litter size to 3 passed on the
worker runtime with the installed modules (a pink sow and three pink spotted
piglets). The emptied
Nursery is the original's behaviour: when the whole litter is of age the
restoration puts the mother away and the Nursery's entry puts away the grown
kittens ([quirks](../original-game/quirks.md#when-a-litter-comes-of-age-the-family-leaves-the-nursery)).
Grow up of a kit grows the rest of its litter with it and runs that round
trip at once. The check asks the cheat service's Make pregnant for a litter of
three (`--litter`, default 3). Its earlier version, from before Grow up grew a
litter together, expected the grown kit to stay beside younger ones and, with
a litter of one, the empty Nursery and the Growing Up message. That version
passed with three piglets on the worker (173 s) and main (149 s) runtimes,
and with `--litter 1` on the worker (199 s: neither the piglet nor the sow
left out, "Sow's offspring have grown up enough to come out all alone!").
The check now expects the empty Nursery and the Growing Up message for every
litter size, and has not been run in that form.

*Limits.* A paint ball's direction is compared at the precision the LnZ text
carries (six significant digits; the load makes it a unit vector again). No
picture of a litter was compared with the parents' by eye, and a litter of
imported Petz 4 pigs was not made.

**Bunny's ears and Pig's nose.** Their drawing was compared with the pictures
Petz 4 saved for its own pets: the outlines match to within the fuzz noise of
the drawing ([rendering](../engine/rendering.md)).

#### The switch in short

*Port option: adoptable pigs and bunnies (on by default).* Petz 5 still ships
Petz 4's Pig and Bunny but hides them from Pick A Pet, makes them arrive
neutered (Adopt Now `4de7a0`) and never lets them breed (`543020`, `55f9f0`,
`57f1b0`, `4bed10`); see
[quirks](../original-game/quirks.md#pigs-and-bunnies-are-in-petz-5-just-hidden). This is the
original design, not a defect, so the change is a deliberate deviation. The
switch is on by default (`PETZ_PIGS_BUNNIES`,
one box for the pig and one for the bunny, in File > File Manager' Breeds: Pigz and Breeds: Bunnyz, on reload); Pick A Pet
lists both; they arrive able to breed; a pig breeds only with a pig and a bunny
only with a bunny; strays stay cats and dogs; the litter banner says "piglet"
and "baby bunny"; and Petz 4's life-stage names, Case icon and Bunny's
COTTONGREY are restored always. Off is the exact original. Code:
`web/petz/native-pigs-bunnies.js` and the change points listed in
[Adoptable pigs and bunnies](#adoptable-pigs-and-bunnies-port-addition-deliberate-deviation).
Tests: `tests/petz/native-pigs-bunnies.test.mjs`,
`tests/petz/test_native_special_breed_behavior.py`,
`tests/petz/check_browser_native_pigs_bunnies.py` and
`tests/petz/check_browser_native_special_breed_case_icon.py`. Save-file layouts are
unchanged.

Under the same switch new bunnies have coats
of the port's own (more colours, four patterns) and a bunny litter mixes its
parents' coats by body area. The original bunny is white only and its litters
could not mix; this too is a port addition, not a defect fixed. See
[Bunny coats](#bunny-coats-port-addition); tests in
[testing](../testing/pigs-and-bunnies.md#bunny-coats).

## Pig and Bunny appearance variants

With pigs and bunnies enabled, `web/petz/native-bunny-looks.js` retains all four
existing adult Bunny profiles for loading saved pets. A new adoption never
gives pink: the seed an adoption draws becomes one of the three other profiles
(white, albino, brown) or a coat of the port's own
([Bunny coats](#bunny-coats-port-addition)), and that seed is
retained for later loading. A seed that is given (a saved pet's, a gene's, a
test's) is read as it is, pink included. The original game references only
`BN`; the other three are shipped but unused. One stored-seed `#4.A` choice
selects coordinated eyelid, texture, Ballz Info, Paint Ballz and Add Ball
sections. It does not independently shuffle textures between body parts.

| Bunny profile | Texture List entries, in order | Authored eyelid palette index | Paint rows |
| --- | --- | --- | --- |
| `BN` | COTTONWHITE, COTTONWHITE, COTTONGREY | 20 | 16 |
| `BUNNYALBINO` | TERRYPINK, COTTONWHITE, BUNNYGREY | 221 | 16 |
| `BUNNYBROWN` | TERRYPINK, BUNNYBROWN2, BUNNYTAN, BUNNYGREY | 215 | 17 |
| `BUNNYPINK` | TERRYPINK, TERRYPINK, BUNNYGREY | 221 | 17 |

All four have 67 base balls and 27 addballs with the same authored addball
sizes. The merge keeps BN's structure, sounds, juvenile reference and adult
scales 85/85; BNKIT retains its scales 65/75. Existing saved LnZ text takes
precedence, so loading an older bunny does not assign it a new profile.
The prepared bundle contains all five Bunny LNZ resources, Petz 5 COTTONWHITE,
the restored Petz 4 COTTONGREY and all four extra texture resources. The extra
profiles are whole authored looks, not new colour palettes.
The three extra profiles use the foreign palette shared by TERRYPINK,
BUNNYBROWN2, BUNNYTAN and BUNNYGREY. Their literal coat, outline, paint,
addball and eyelid colours are translated into the initialized game palette,
as their textures already are. For example, authored pink 221 becomes game
181; treating 221 as a game index instead produced a brown face. The white
BN profile, geometry, texture indices and special LnZ colour tokens remain
unchanged. Existing saved LnZ text is not automatically recoloured. See the
[palette checks](../testing/pigs-and-bunnies.md#bunny-authored-palette).

For fresh profiles, a primary colour in the native texture range 10-149 stays
unchanged when its Ballz Info, Add Ball or Paint Ballz row assigns a texture. Those values
also control whether the renderer uses fur, so treating them as literal RGB
indices removed the texture: authored ear colour 33 mapped to 185, outside the
texture range. Preserving 33 retains outer-ear texture 1 and its connecting
surfaces; inner texture 2 and untextured detail colours keep their own roles.
Flat colours, outlines and the established body-colour mapping still use the
palette conversion. Brown/pink chest paint also retains control colour 75 and
its original shade 5; mapping it to 119 retained the texture but incorrectly
selected shade 9. White BN and the shared renderer are unchanged.

These material corrections apply to newly generated appearances. Existing saved
ear and paint colours are not migrated. Historical palette-corrected brown/pink
signatures, including profiles with corrected ears and the earlier chest shade,
remain recognized for the established tail-only repair below.

Brown and pink tail ball 44 uses body texture 1 instead of contrasting
texture 2. On supplied saved BN/BNKIT text, a narrow compatibility check
recognizes ordinary materialized profiles from both the earlier literal-colour
and palette-corrected generation. It compares the texture family and all
Ballz/Add/Paint appearance rows, then changes only the tail texture token.
Custom appearance edits, including hand-edited tails, remain untouched when
they do not match that canonical profile. Caller bytes, unrelated juvenile
overrides, existing seeds and trailing buffer bytes are preserved. This is a
port appearance addition, not a correction to original game behavior.

COTTONWHITE needs no separate speck recolouring: the existing native bitmap
codec maps its foreign colour table to game palette indices 11 and 245, with
80 pale-grey speck pixels and 944 background pixels. The original-resource
regression `tests/petz/native-bunny-cottonwhite-original.test.mjs` passes.

Pig's original `PG` resource already supplies these variations:

| Feature | Original choices |
| --- | --- |
| Coordinated colour, size and eyelid group | Normal scales 170/170, eyelid 79; large 190/190, eyelid 79; palette 15 group, scales 140/140, eyelid 19 with 83 colour overrides |
| Tail | Two choices, including the authored curl |
| Spots | 54 separate three-way blocks: 51 choose no spot in two branches or one spot in the third; 3 choose no spot, spot A or spot B |
| Hooves and nostrils | Fixed authored rows: hoof palette 25; nostril paint 30 with outline 25 |

The ten-way letter-B choice coordinates Pig's colour and scales; the tail and
spot blocks use their native seed-driven choices. Their supported combinations
remain available through those choices. This is not a promise to enumerate
every theoretical spot combination: the original seed and RNG determine
which combinations can occur. Pig's textures SWTR7, JOWL2 and PLUSH and its
PG/PGBABY resources are present in the prepared bundle. Hooves, nostrils and
spots reach a litter through the port's pig coat pass (Pig litters, above),
not through an extra adoption palette.
No arbitrary new looks or cross-species mixes are introduced by this inventory.
[Historical adoption appearance checks](../testing/pigs-and-bunnies.md#pigbunny-adoption-appearance)
cover all four Bunny profiles, all three Pig groups and representative saved-pet
reloads. They predate pink's exclusion from new adoption and the tail repair.

**Verification.** `tests/petz/native-pigs-bunnies.test.mjs` (catalog scans in every
Shell mode with the switch on and off, Pick A Pet rows, the path mapping, the
setting, source pins of every change point keeping its original condition,
and `ensureLnzGenes` on the real Bunny and Tabby modules: once, only for a
pig or bunny, only with the switch on).
`tests/petz/test_native_special_breed_behavior.py` pins the module bytes each
ported branch was read from (descriptor tables, goal/plan/state bodies, the
rooting jump table, the Pet virtuals) and the Hart's slots.
`tests/petz/check_browser_native_pigs_bunnies.py` (`--breed Pig|Bunny`,
`--natural`, `--runtime main|worker`) adopts a female and a male through
Pick A Pet and Adopt Now in fresh profiles, imports both into one profile,
takes them out, grows them up, Loves them and lets them court naturally
(GoalMate 543020 / Plan 52 / State 72), then finishes the pregnancy, lets the
mother deliver in the Nursery, names the litter, checks every kit is the same
breed with the stage words Newborn, Infant and Piglet/Baby-Bunny, saves,
restarts and waits for the mother to restore her litter in the Nursery, and
grows one kit to its young stage. Make pregnant asks for a litter of `--litter`
kits (3 by default). The rest of the litter grows with the kit, so the
family comes out of age and empties the Nursery
([quirks](../original-game/quirks.md#when-a-litter-comes-of-age-the-family-leaves-the-nursery)),
which the check then expects. The runs below are of the check's earlier
version, in which the grown kit stayed in the Nursery with the younger ones
and only a litter of one emptied it. In one run (worker runtime) a bunny pair
courted and conceived naturally after 7,017 updates with the banner "baby
bunny", the doe delivered four kits in the Nursery (all `Bunnyz\Bunny.bunny`,
Newborn → Infant → Baby-Bunny), the save kept her four children, and a kit
grew to Baby-Bunny; a pig pair conceived naturally after 838 updates
("piglet"), the sow delivered two piglets (`Pigz\Pig.pig`, Piglet stage
words), the save kept them and a piglet grew to Piglet. In the main runtime
a pig pair conceived naturally after 3,549 updates ("piglet") and the same
birth, save and growth followed; a bunny pair was made pregnant with the cheat
service's Make pregnant (natural courtship there outran the 15-minute
heavy-lock hold) and the doe delivered four kits, saved and grown to
Baby-Bunny. Growing a kit to its young stage can bring the original "Growing Up"
notice, which the check answers. A pet may walk off-screen during courtship (it leaves the room's
actor list for a while); the check reads the roster for the pregnancy.
Resumed with Debug Options, the game can open the litter's naming dialog before the
panel is closed; while a modal dialog is open the page's other windows take no input,
the panel too, so the check answers the dialog first and closes the panel after.
With a box for each animal (both on), a pig pair made pregnant with Cheat
Options delivered three piglets (worker runtime) and four (main) in the Nursery, all
`Pigz\Pig.pig`; the save kept them and a piglet grew to Piglet.

**Limits.** The appearance-gene repair for a Petz 4 pig or bunny is verified
on the real modules in Node (`ensureLnzGenes`) and pinned at its mating call,
but a Petz 4 import was not mated in the browser (the saved Petz 4 test pig is
male and the saved Petz 4 test bunny female, and each needs an adopted partner
of the other sex plus the reverse-spay cheat). The DirSpy folder watchers (`41bbe0`) are not
extended to Pigz/Bunnyz: the watcher globals are fixed slots in the original
and the browser's Resource folders do not change at run time. Only the
installed Pig and Bunny modules are accepted: the breed construction pins
every module by its whole-file SHA-256 (the evidence row's `sha256` is the
hash of the whole `.cat`/`.dog` file, verified against the installation),
so a non-shipped `.pig`/`.bunny` module is rejected like any non-shipped
`.cat`/`.dog`.

### Bunny coats (port addition)

**Why.** The aim is more bunny colours, real rabbit patterns from the
Adoption Center and litters that visibly mix their parents' coats, with about
one bunny in two still one colour. The original cannot do any of it: a bunny's
colour is in its texture, not in its ball colours, `BN.lnz` has one fur area
and no markings, and `MixFur` `488670` takes a kit's whole coat from one
ancestor ([quirk](../original-game/quirks.md#bunnies-are-always-white)). The addition belongs to
the bunny's switch: with it off there are no bunnies, as in the original. It
has no switch of its own.

**The coat code.** A coat is kept in the pet's LnZ seed (PetzInfo `+4c`, and
the (breed, seed) genes `4bed10` builds from it). `web/petz/native-bunny-coats.js`:

| Bits | Holds |
| --- | --- |
| 31 | 0 |
| 30 | 1: the mark of a coat code |
| 27–29 | pattern: 0 solid, 1 broken, 2 dutch, 3 himalayan, 4 harlequin, 5 tricolour |
| 20–26 | colour A, a palette index 10..127 |
| 13–19 | colour B, or 0 |
| 0–12 | variant (which patches a Broken coat shows; bit 0 swaps a Harlequin's colours) |

Every seed the game itself makes is small (an adoption's draw is 1..32767, a
kit's is `(rand >> 2) + 1`), so such a seed is never a coat code and means what
it always meant. A code stores palette colours, not positions in a list, so the
colour list can change without changing saved bunnies; the pattern numbers are
kept in saved bunnies and that list only grows at its end.

**The coat as LnZ.** For a seed that is a coat code, the looks service answers
the read of `bn.lnz` with `BN.lnz` rewritten as that coat (`nativeBunnyCoatText`;
`native-lnz-sections.js` hands the seed to `text(name, seed)`), where every other
seed gets the merged classic looks as before. The young LnZ's include of
`bn.lnz` gets the same text. Rewritten are only:

- `[Texture List]`: the fur three times, so every ball keeps its texture number;
- `[Ballz Info]`: the colour of each part's balls (`NATIVE_BUNNY_COAT_PARTS`),
  and for ruby eyes the albino's iris colours (52 with outline 70);
- `[Add Ball]`: the colour of the fourteen ear balls (outside: the ear's
  colour; inside: its lightest shade, pale pink 72 for a white ear);
- `[Paint Ballz]`: the coat's textured patches after BN's sixteen paw pads;
- `[256 Eyelid Color]`: the head's colour (20, BN's, for a white head).

Shape, sizes, colour groups, the one fur area, lines, sounds and the young
LnZ are BN's. The original loader builds the look, the pet's first save writes
it as the pet's own LnZ text (`46f580`), and every later load reads that text.

**The fur.** A coloured coat needs a texture that takes a ball's colour:
`[Texture List]` mode 1 with every pixel in the palette's fur range 10..149.
`COTTONWHITE` is 92% pure white outside that range, which mode 1 turns into
unrelated colours ([texture rules](../engine/rendering.md#recovered-texture-color-rules)).
The coats use `\art\textures\hair6.bmp 1`, the cats' fur of `Petz 5 Rez.dll`
(`NATIVE_BUNNY_COAT_FUR`). No asset and no packet changed for it: every breed
packet registers its `Petz 5 Rez.dll` rows in one shared module
(`registerNativeResourceModules`), a bunny's library ends with that module, and
the lookup does not consult a packet's declared texture list. Seven cat and
four dog breeds declare HAIR6 and breed packets are in the start set. If a
player's own breed files replaced all eleven, the texture would be missing and
a coat would be drawn in flat colours (`4098f0` reports and goes on). The
bunny's own `BUNNYGREY` in mode 15 is the fallback named in the module; it
shows white flecks in every colour.

**Colours.** White 10, grey 23, black 34, cream 43, chocolate 54, orange 63,
red 84, sable 93, fawn 103, blue 113, agouti-like grey-brown 123
(`NATIVE_BUNNY_COAT_COLORS`). The palette has no true lilac in its fur range.
White is the lightest shade of its family (`NATIVE_BUNNY_COAT_WHITE`): a ball's
shade moves every pixel's shade of the fur (`492600`), and with 15, the classic
bunny's ball colour, the white of the patterned coats was seen as light grey
beside the white cotton bunny. No shade is lighter than 10; the
fur's white stays an off-white (`e7e2dd` at its lightest), which the cotton
texture's pure white is not.

**Patterns** (`NATIVE_BUNNY_COAT_LAYOUTS`: part colours and patch rows as data;
positions were set by reading and are adjusted from pictures; the Dutch blaze
was lengthened to the forehead after the first pictures, in which the four
patches then used did not show above the eyes):

| Pattern | Ball colours | Patches |
| --- | --- | --- |
| Solid | every part colour A | none |
| Himalayan | white; ears, snout, all feet and tail colour A; ruby eyes | one smudge above the nose |
| Dutch | colour A; snout, jowls, chin, neck, chest, front legs and feet, hind feet white | six white patches up the middle of the face, wide above the muzzle and narrowing to the forehead (the blaze), one on the front of the belly |
| Broken | white; ears, snout and tail colour A | a ring by each eye, and 4 to 8 of 13 body patches chosen by the variant bits |
| Tricolour | as Broken; left ear and snout A, right ear and tail B | as Broken, in A and B in turn |
| Harlequin | A and B in turn: each ear against its side of the face, legs crosswise, chest against belly | the other half of the head, a band on the belly, one on the chest |

A coat has at most 10 patches of its own (the limit kept is 16, for the
[slowdown reported with pigs](https://github.com/PetzReframed/Reframed/issues/20)). Dutch comes in black, blue,
chocolate, grey, orange and agouti; Himalayan points in black, blue and
chocolate; Broken in every colour but white and cream; Harlequin and Tricolour
in black with orange, blue with fawn, chocolate with orange, sable with cream.

**Adoption.** The seed is replaced where the original draws it
(`native-lnz-loading.js`, after the one CRT sample of `47060a..470637`), only
while a pet is being adopted (`withAdoption` of `4ddfe0` and the rehoming
path), only for `bn.lnz` and only without saved text. A seed that is given is
never replaced; before this change every seed read during an adoption was.
The Back Yard's visiting bunny is made in the same scope (`4b0e20`), so it
gets the same choice
([Scene host characters](../world/hosts.md#scene-host-characters-1)).
`nativeBunnyAdoptionChoice` decides from the drawn seed with a `NativeRandom` of
its own:

- one bunny in two is one colour: one of thirteen, each as likely as the
  other: grey, black, cream, chocolate, orange, red, sable, fawn, blue, agouti,
  and the three classic looks (white cotton, albino, dark brown). A classic look
  keeps an old-style seed, the first one at or after the drawn seed whose letter
  picks that look (at most five seeds on), so it is exactly the bunny of before;
- the others have one of the four patterns, each as likely as the other, in one
  of its colours; half of the Harlequins are Tricolours.

Counted over the 32,767 seeds an adoption can draw (the Node
test counts it with the module): one colour 50.01%, each of the thirteen 3.78%
to 3.90%, the three classic looks together 11.60%; Dutch 12.60%, Himalayan
12.57%, Broken 12.43%, Harlequin 6.22% and Tricolour 6.18%. Pink is not
offered.

**Birth.** `4c7a30` gives a bunny pair's `DoLnzMate` `489f40` a finish,
`bunnyCoat` (`native-lnz-offspring-appearance.js`), called on the adult and the
young `MixTraits` result as the pig's is. From the kit's own seed (selector
`+74`), with a `NativeRandom` of its own (`nativeBunnyKitWhole`):

- half the kits (4,096 of the 8,192 kit seeds) take the **whole coat** of the
  Coat ancestor (trait 10), pattern included;
- the others take the coat **by body area**, each area from the ancestor
  `MixTraits` `4899c0` already has for that part of the body: ears (trait 3),
  head with the eyes (4), feet (6), legs (7), tail (8), body with the neck (9).
  `recombine` `4c7f30` took each of those genes from the mother's or the
  father's gamete on its own.

An area's coat is its balls' colour, outline colour, colour group and texture
(through the texture lookup `488230`, which adds a texture the kit's list
lacks), the same of its added balls, the paint balls on them in place of what
`MixTraits` left, and with the head the eyelid colour. Areas are ball numbers
of the bunny's fixed 67 + 27 balls (`NATIVE_BUNNY_COAT_AREAS`); a result of
another shape is left as the original made it. The added ear balls are "head"
by the original's body categories and go with the ears here. The eyes go with
the head, so a bunny's eye colour gene (12) no longer shows in a litter.

What follows from the rule:

- An ancestor is the breed file read with a gene's seed, so an old-style
  bunny takes part as what its seed looks like (white cotton, albino, brown,
  pink), and its litters mix by area like any other.
- Two bunnies adopted with the same colour give that colour in every kit: all
  their genes hold coats that look the same. There is no mutation.
- A kit's genome holds both parents' seeds, so in later generations a coat can
  come back that neither parent shows, as with cats.
- A bunny whose LnZ text was edited outside the game passes on what its genes
  say, not the edit, as every breed does in the original.

**Random values.** Neither choice takes a value from the game's stream: each
is derived from a seed the original already drew (the adoption's; the kit's).
The draws on the shared stream are the same in number and order with and
without the addition.

**What does not change.** Saved bunnies (their text is read first, and their
seeds are not coat codes); every other breed (the text hook answers `bn.lnz`
only, the finish is null for every pair that is not two bunnies); the `.pet`
format (a seed is any 32-bit number, the LnZ text has standard sections, the
texture is one the original game has).

**Code.** `web/petz/native-bunny-coats.js` (lists, coat code, layouts, text,
areas), `native-bunny-looks.js` (`nativeBunnyAdoptionSeed`, `text(name, seed)`),
`native-lnz-sections.js` and `native-lnz-loading.js` (the two call points),
`native-lnz-offspring-appearance.js` (`bunnyCoat`).

**Verification and limits.** See [Bunny coats](../testing/pigs-and-bunnies.md#bunny-coats). The
patch positions were written without seeing a picture; the Adoption Center,
the Back Yard's visiting bunny, a Nursery litter and frame rate with patched
bunnies are browser matters.

### Petz 4's Pig and Bunny resources restored (deliberate deviation, always on)

Petz 5's `Pig.dog` and `Bunny.cat` content is byte-identical to Petz 4's
(SCP, BHD, all 22 Bunny BDTs, every LnZ, the sound lists and Pig's 116 WAVs),
except that Petz 5 dropped three resources its own code still reads:

- RT_STRING block 69, string 1100: "Newborn Infant Piglet Adult" and
  "Newborn Infant Baby-Bunny Adult", which the special-breed cache `4d6950`
  loads for `PetzText::GetText` `4d7170` (the profile's age word);
- RT_BITMAP 1050 (`0x41a`, the same 19×18 256-colour bitmap in both), which
  `4d6950` loads with `LoadAnIcon` `4d6bf0` for `PetzIcons::GetIcon` `4d70a0`
  (the Case and Pick A Pet row icon);
- Bunny's BMP COTTONGREY (texture 2, adult balls 81, 84, 87 and 89).

Without them Petz 5 shows the species default icon, calls a young pig a
"Puppy" and a young bunny a "Kitten", and has no COTTONGREY. The port
restores them **always**, with or without the pigs and bunnies
switch. `server/petz/native_restored_breed_rows.py` took exactly these five rows, pinned by SHA-256, from a
read-only Petz 4 installation; the tree keeps them per species in `resources/petz/breeds/pigz/restored-rows.json` and `breeds/bunnyz/restored-rows.json` (port additions). The breed modules stay byte-identical: the rows travel as the
packets' `restored` list beside module 0 and join its resources after its own
(the browser accepts only the pinned rows of the unchanged Petz 5 module).
Petz 4's COTTONWHITE is not copied: `Petz 5 Rez.dll` has its own, with a
different colour table. Without the bundle file nothing changes. Shell
`LoadBitmapA` also reads 8-bit DIBs (the restored bitmap is 8-bit).
Cat and dog packets are unchanged, so cat/dog play is unaffected: with the
rows restored, the 60-update virtual-time startup gives 60,574 draws, RNG
1424101048 and display 4100639181; the cat pair at 300 updates 666 frames,
d5d1a79f, frequencies 17b45424…; the Node scene bench is identical (Back Yard
143 / 8d164397 / 592 / 8964f5de, Snow Scene 242 / 4c410035 / 792 / 488fc880,
Family Room 241 / 7aa2f1aa / 554 / 26e62515).
`tests/petz/check_browser_native_special_breed_case_icon.py` (switch off, and with
`--pigs-bunnies`) imports the saved Petz 4 test bunny and pig through
the Petz 3 importer (uploaded in File > File Manager' Petz folder): both Case rows show the restored icon, and the
cache holds "Newborn Infant Baby-Bunny Adult" and "Newborn Infant Piglet
Adult". It also shows that both saved Petz 4 pets are neutered (`+5bbb1` 1,
from Petz 4's Adopt Now) and that their chromosome 2 is unset (every gene −1,
as `4bb2e0` leaves it), so they could not be parents even after the
reverse-spay cheat without new appearance genes.

## Bugs

- [Imported bunnies and pigs could fail to come out of the Case](bugs/port/imported-breed-path.md)

- [A pig's emotion update stopped the game](bugs/port/pig-emotion-update-stopped-the-game.md) (port): The pig's emotion update had a frame of 0xf4 bytes instead of 0xf8.
- [A due litter with the Hart still in the room stopped the game](bugs/port/hart-at-the-area-exit-stopped-the-game.md) (port): The Area exit did not treat the Hart like the other plain actors.
- [The basket goal's filter stopped the game on a mouse](bugs/port/basket-goal-filter-stopped-on-a-mouse.md) (port): The goal target-class queries had no answer for a MouseSprite.
- [A sleepy pet stopped the game in locomotion state 4](bugs/port/sleepy-pet-stopped-the-locomotion-state.md) (port): Locomotion state 4 lacked its asleep branch.
- [A pig or bunny mother with a saved litter stopped the game after a restart](bugs/port/saved-pig-or-bunny-litter-stopped-the-game.md) (port): A saved kit's descriptor path named a breed file that had moved.
