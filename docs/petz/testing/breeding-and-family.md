# Breeding and family checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about mating, pregnancy, birth, the Nursery, offspring appearance and family storage, and what the
long observations of natural mating found. The behaviour itself is described in
[Breeding and litters](../pets/breeding-and-litters.md); the Nursery's contents are in
[Room contents](../world/room-contents.md).

Three terms are used throughout. A **selected** conception calls the game's own mating routine on a chosen pair; it
verifies what mating produces, not that pets choose to mate. A **natural** conception is reached by pets left to
themselves, with no goal, plan, relationship, trait or random value assigned. A **calendar launch** starts a fresh
world with the platform clock moved to a later day; nothing else is changed.

The Node tests named `*-original.test.mjs` need the imported assets and the project's Python; they build their pets
with the port's adoption code and skip otherwise.

## Offspring appearance components

The appearance of an offspring is composed by the port's copy of the original mating code: the outer appearance
routine, DoLnzMate, XSexMixTraits and the mix helpers for geometry, textures, fur, paint, spots, whiskers, tongue
colour, base and extra offsets and clothing adjustment, then the writer that turns the result into LnZ text.

- `tests/petz/native-lnz-mate.test.mjs`, `tests/petz/native-lnz-offspring-appearance.test.mjs`,
  `tests/petz/native-lnz-appearance-*.test.mjs` and `tests/petz/native-phenotype-*.test.mjs` cover the routines one
  by one and connected: Quick construction and destruction with real LnZ references on the normal and the exception
  path, bounded mix helpers, reset, reference-head clean-up, real texture and geometry helper cascades, the trait
  coordinator, publication of raw base and interior LnZ addresses, and spot composition through the mapping,
  colour-area, paint and texture defaults. The matching `tests/petz/test_native_*.py` tests pin the original bodies,
  jump tables, virtual bindings, exception unwinds and x87 arithmetic.
- `tests/petz/native-lnz-mate-original.test.mjs` composes the adult and the young appearance from one built male
  cat as the only ancestor. Both results have 67 base and 25 added balls, valid texture indices and their own
  texture and library owners; retirement returns heap and stack to their baselines, and save, readback and teardown
  pass. The test supplies real automatic storage, the shared C runtime reseeding and a monotonic timer; the
  appearance virtuals are the production defaults.
- `tests/petz/native-lnz-materialized-writing.test.mjs`, `-sections` and `-clothing` cover the writer with its
  clothing, fur, group and paint children, the C runtime number formatting, the framing of saved text and readback.
  With clothing attached, the unmodified base geometry is written and the attached geometry restored afterwards.
  Output failures restore the version, keep ownership of the partial stream and leave the original detached
  clothing prefix. The formatting oracle compares 5,015 binary64 inputs with the output of the Windows C runtime.

These are component tests and bounded compositions. They do not establish a whole offspring from two different
parents; that is the selected conception below.

## Mating and lifecycle continuation

Mating saves the female's file in the middle of a plan, so every caller above the save must be able to suspend and
resume once.

- `tests/petz/native-pet-mating.test.mjs`, `tests/petz/native-goal-mating-continuation.test.mjs`,
  `tests/petz/native-goal-request-mating-continuation.test.mjs` and `tests/petz/native-hart-mating.test.mjs`, with
  the shared `tests/petz/native-mating-continuation-fixture.js`, reach a controlled save boundary through the real
  goal-manager plan update, the Plan 52 descriptor, the state transition, State 72 and the mating routine. They
  verify retained automatic frames, a single continuation, phase advancement, rollback when the save reports
  failure, and clean-up after a native failure. Queued-mating cases use real goal-manager tokens and queue copying
  and deletion: completing an earlier plan keeps its caller across the save.
- The plan, state and pet-update component suites cover the same suspension in the callers: an action callback
  entering the mating plan, state transitions waiting for an old state's exit that saves, wrestling and cat-fight
  endings, pause insertion and temporary-goal replacement, both event passes, and Emotion 5 request and insertion,
  which suspends its manager until the nested save completes. A pending biorhythm task postpones the second event
  pass and the goal processing after it; pending goal generation postpones reading the replacement active token.
  Effects completed before a failure are kept. World and area tests defer later actors, notices, media, random
  draws and publication while a child task is pending. Phase 12 of the mating plan uses the existing Malto action.
- `tests/petz/native-petz-info-pregnancy-reading.test.mjs` builds a pregnancy payload from a built male cat's
  genome, appearance and ancestry bytes and verifies independent native owners, exact serialisation and readback of
  the whole PetzInfo with its checksum, clean-up after a constructor failure and teardown. A constructed payload
  tests the file format and ownership; it is not a pregnancy produced in play. The teardown leak of the original is
  recorded in the [bug-fix record](../original-game/README.md#bugs-of-the-original-game).
- A mating between immature parents is rejected without a random draw, an allocation or a save.

## Reinforcement diagnostics and social completion

`PETZ_TWO_PET_REINFORCEMENT_TRACE=1` makes `tests/petz/check_browser_native_two_pet_persistence.py` serve
instrumented copies of four runtime modules (`tests/petz/native-peer-reinforcement-trace.js`, rules in
`native-peer-reinforcement-trace-rules.json`, served by `tests/petz/peer_reinforcement_trace.py`). The production
files and world callbacks are unchanged; the source anchors must match exactly or the run stops. The observer
records existing random results and the native notification, reinforcement and matrix events.
`tests/petz/native-peer-reinforcement-trace.test.mjs` and `tests/petz/test_peer_reinforcement_trace.py` check that
random draws, values, timestamps, ownership and native error identity are unchanged by it.

Instrumentation changes wall-clock timing, so a diagnostic run is not gameplay acceptance. The diagnostic
evaluations and the browser close have a 15-second deadline, keep the first failure, do not retry against a
renderer that stopped answering, and write trace checkpoints every 30 seconds. Two 600-second diagnostic runs ended
without a result (observer failures recorded without messages in one, a browser evaluation that stopped returning
in the other); no natural change between peers and no save and reload has been established this way.

## Selected conception and pregnancy reload

- `tests/petz/native-pet-launch-aging-original.test.mjs`: a built male cat ages from 27 to 33 through the real
  launch-day option comparison and registry normalisation, followed by ten ordinary updates, save, readback and
  teardown. The launch block reuses the caller's four-byte automatic cell.
- `tests/petz/native-pet-conception-pair-original.test.mjs`: a built male and female cat keep their biological
  fields and age from 27 and 39 to 33 and 45 through normal launch handling. The real mating routine produces two
  offspring and a pregnancy save of 93,724 bytes, committed to a temporary file and read back exactly. Native
  deserialisation checks independent pregnancy owners and complete consumption. The independent editor parser
  checks each of the four adult and young definitions against the generated appearance: 67 base balls, 23 or 25
  added balls, two textures, and matching colour, outline, size, texture indices and paths. The copied pregnancy
  returns to its heap baseline; parent deletion completes its file writes before resuming. The platform clock of
  the fixture is deterministic; the shared native random numbers are not replaced or steered.
- `tests/petz/native-pet-pregnancy-reload-original.test.mjs`: the same conception, then restoration in a second
  native world. Catalog loading and Case admission keep both unborn appearance objects, the pregnancy genome and
  ancestry and the conception time. The fixture assigns no pregnancy field.

This is selected conception. Natural mating and birth are separate, below.

## Litters of one sex

*No run of these tests is recorded. They were written with the change.*

The litter rules of Behavior Options > Affinity Goals ([Affinity Goals](../pets/affinity.md#the-rules)):

- `tests/petz/native-affinity-litter-original.test.mjs` (imported assets): a selected conception of two built female
  cats, then of two built male cats, in the Family Room. With every rule off the pair does not conceive. With the
  Catz tab's courtship, mating and litter rules of that sex the pet that calls Mate carries the litter, its own
  file is written with it and reads back with the same litter count, its partner carries nothing, and the litter's
  ancestry has the carrier in the mother's place and its partner in the father's. Birth is not run.
- `tests/petz/native-pet-lifecycle.test.mjs`: a male that carries a litter, or keeps one in a child slot, goes
  through the birth's Nursery request and the restoring of his young as a female does, and any other male is passed
  over as in the original (`4d1270`).
- `tests/petz/native-pet-bootstrap.test.mjs`: a male that carries a litter gets the pregnancy's start-up change, and a
  male without one does not.
- The Mate scene, the Filter and the Hart for such pairs are in
  [Affinity rules between two pets](pets-together.md#affinity-rules-between-two-pets).

Not established: any run of these; a birth, nursing or independence of a male's litter in play, and how they look;
the Petz Profile's "Pregnant:" row and the Pregnancy tab for a carrying male, which no test covers; the original
game's handling of such a file beyond reading `4d1270` (it returns for a male, so the litter is never delivered).

## Litters of two kinds

*No run of these tests is recorded. They were written with the change.*

The litter rules of every pair of two kinds
([A litter of two kinds](../pets/affinity.md#a-litter-of-two-kinds)):

- `tests/petz/native-affinity-cross-litter-original.test.mjs` (imported assets): five built pairs, each male with a
  female, mated through PetSprite::Mate `57f1b0` in the Family Room, the male calling: a male dog (in a home with the
  Pigz and Bunnyz switch on) with the sow, the buck with the female cat, the boar with the doe, the buck with the sow
  (Pigz with Bunnyz litter in both directions: a doe and a sow carrying) and a male dog with the female cat (Dogz with
  Catz litter, a cat carrying). With every rule off, and with each part of the pair's chain short of its litter rule,
  the pair does not conceive. With the whole chain the female carries, her file is written with the litter and reads
  back with the same count and the same LnZ rows, the male carries nothing, the ancestry has her in the mother's place
  and him in the father's, every unborn young's LnZ rows name her breed only, and the litter's genome is checked
  against its parents (`tests/petz/native-carrier-genome-fixture.js`: her values on her side but for the LnZ values
  the look may write there, the carrier's genes and LnZ genes hers on his side, the rest his, no value outside 0 to
  100 or -1 in chromosomes 0 and 1, and no bit 6 of sprite gene 38 in a litter of the dog kind). For the first two
  pairs the test after each one restores that pregnancy from the written file and delivers it through
  `tests/petz/native-pet-natural-birth-fixture.js`: the newborns' breed file is in their mother's folder with her
  extension (the piglets' `\Resource\Pigz`, the kittens' `\Resource\Catz`), and the fixture then raises the family to
  independence as for the natural birth of one kind. It is a long run: `PETZ_NATURAL_FAMILY_UPDATES` and
  `PETZ_NATURAL_RESTORED_FAMILY_UPDATES` shorten two of its parts, and `--test-name-pattern conceive` runs the
  conceptions alone. No other test delivers piglets in the Nursery, so a failure there may be the pig's birth itself.
  The births of the other three pairs' litters are not run.
- `tests/petz/native-affinity-mate.test.mjs`: every pair of two kinds, each kind carrying in turn, with each parent's
  genome tagged allele by allele (chromosome 2 the carrier's on both sides, chromosomes 0 and 1 one side from each
  parent but for the genes the carrier gives): no conception with every rule off, without any one rule of the pair's
  chain, under every other pair's chain, or with a pig's or a bunny's switch off, and a dog and a cat whatever the
  switches. Two of one sex and two kinds only under both chains (two females, a dog and a pig, and two males, a cat and
  a dog). A chosen mother of two kinds, a dog and a cat among them. A litter of a dog and a cat whose genomes
  `createBody` started, the cat's sprite gene 38 holding bit 6, checked through the same fixture both ways: the dog's
  litter has no bit 6 there and the cat's keeps it. The Hart's label for six carriers.
- `tests/petz/native-pig-offspring.test.mjs` (needs `PETZ_GAME_DIR`): the coat pass follows the carrier, for a pig or
  a bunny carrying a litter of any other kind and none for a dog or a cat.
- Tools > Breed makes kids of two kinds by the same path, under the same rules: [The Breed tool](#the-breed-tool).

With Mixed looks ([Mixed looks](../pets/affinity.md#mixed-looks)):

- `tests/petz/native-affinity-cross-litter-original.test.mjs` (imported assets) also mates a male dog with the female
  cat and the boar with the doe under their pair's chain and Mixed looks (Mixed looks ticked with each shorter chain:
  no conception). The litter's genome is checked with the fixture's `mixed` option (her breed genes of chromosome 2 on
  both sides, his values and his gene 0 or his look on his side), his look by part is in gene 0 on his side and her
  file keeps it, every young has the 67 balls of her family, an adult size of 75 to 160, his colours and outline
  colours on the coat balls of the parts its seed chose with no paint row of a colour group there, and for the kittens
  his proportions and tail sizes of those parts within the cats' stock ranges. The male dog's litter with the female cat
  is born too, in the same way as above. It also mates the male cat with the female dog under their pair's chain and
  Mixed looks after his coat balls drawn without an outline are given outline colour -1, outside 0 to 255: a young
  carries it on a ball it outlines, and the dog's litter is born
  ([A colour outside the colour table stopped the game](../engine/bugs/port/a-colour-outside-the-colour-table-stopped-the-game.md)).
- `tests/petz/native-affinity-mate.test.mjs`: every pair of two kinds, each kind carrying in turn, with Mixed looks and
  without: unticked the origins of every allele are as before, ticked the breed genes of chromosome 2 are the
  carrier's on both sides and the other parent's values his, with as many draws of the game's random stream either
  way. His look is kept in gene 0 on his side, not without the rule, not without a look of his and not for two of one
  kind. The litter of a dog and a cat whose genomes `createBody` started passes the fixture with Mixed looks too.
- `tests/petz/native-affinity-looks.test.mjs`: the ball map (53 pairs one to one, equal body areas, consistent with the
  original's ball trees, the ear tips, the balls left out), the trees against Petz 5.exe's XSkeleton tables (needs
  `PETZ_GAME_DIR`), the parts, the look kept in gene 0 read back exactly and no other value read as one, the colours by
  part, the choice of parts (the same seed the same choice, even odds), the finish of a litter of two kinds (only the
  colour, outline colour and texture of coat balls of the chosen parts change, with those parts' proportions and tail
  sizes, the young LnZ the same parts, the same seed the same young, no draw of the game's stream), textures only where
  the young's own modules find them and the restored COTTONGREY only on a bunny, a look kept giving colours only, the
  readers of the LnZ genes beginning at gene 2, and through `4c7a30` the looks finish and the father's eye pair with the
  rule and the carrier's without. For the proportions: the stock ranges built again from the tracked breed files and
  equal to the module's table, the skeletons' rest poses (CAT, DOG and BN: no ball turned, the same axes), both of
  which skip in a checkout without `resources/petz` (the source job's), the proportions of every part within the young's kind's range for its age (a dog carrying a cat's litter and a cat a
  dog's), a born father's pairs giving what his breed's would, a piglet and a baby bunny keeping theirs, and the spots
  of a painted ball becoming the father's, out of any colour group, where their texture is found.
- `tests/petz/native-affinity-original.test.mjs` (imported assets) ticks Mixed looks in its rules run as well, and
  for a cat or a bunny in the room the part mixing of a dog and a pig with it.

With Mixed looks for a dog and a pig ([Dogz with Pigz: parts of both](../pets/affinity.md#dogz-with-pigz-parts-of-both)):

- `tests/petz/native-affinity-mate.test.mjs`: the pair's litter has the other parent's whole chromosome 2 on his side
  and keeps no look in gene 0, with as many draws as unticked. A genome with the Pig's breed beside a dog's gives a
  litter of the carrier's kind: a dog carrier's own gamete takes her breed and seed, a dog father's genes take her
  gamete's, a sow's litter with a boar has the Pig's breed only, and with part mixing the boar's breeds stay.
- `tests/petz/native-lnz-appearance-selection.test.mjs`: CalculatePrimaryBreed among the parts allowed only.
- `tests/petz/native-lnz-appearance-descriptor.test.mjs`: BodyDef with a dog's breed and the Pig's gathered: the
  young's own breed is of its carrier's kind whether its parts are all the other kind's (the body then takes the
  mother's side) or only some, for a dog and for the Pig carrying, and without `kid` the nearest of all, as the
  original.
- `tests/petz/native-affinity-looks.test.mjs`: which parts take the Pig's colours, nostrils and spots
  (`nativePigPartSources`).
- `tests/petz/native-pig-offspring.test.mjs` (needs `PETZ_GAME_DIR`): the per-part pig finish and the descriptor's
  `kid` for a dog or the Pig carrying, and the other finishes unchanged.
- `tests/petz/native-affinity-cross-litter-original.test.mjs` (imported assets): a male dog with a sow and a boar with
  a female dog conceive under the pair's chain and Mixed looks. Each litter's genome passes the fixture's `parts`
  check, no look is kept, every young has the dog's 67 balls in both forms, its own breed of her kind and every LnZ row
  hers or his. The sow's litter is born.
- `tests/petz/browser-breed-tool-original.test.mjs` (imported assets): kids of a male dog and the female cat under
  Mixed looks keep his look in their genome, and the two definitions of each kid's file pass the Pet Editor's preview
  checks. Kids of a male dog and the sow under Mixed looks mix parts: the tool's snapshot says so (`partMixing`), the
  genome passes the fixture's `parts` check, no look is kept, and the kids are piglets of her breed whose two
  definitions pass the preview checks and whose files export to the Petz 4 form.

Not established: any run of these, how such a litter looks beside its parents (no test compares them), a birth or
growing up of such young in play, the birth of a litter of any of the four pairs that court only through a rule, a
conception with the imported originals of a dog and a bunny, of a cat and a pig, or of a dog carrying a cat's litter,
and how the original game shows a pet with a parent of another kind. For Mixed looks: how a young with mixed looks
looks on screen, and a later litter that shows a look kept in a genome with the imported originals. For a dog and a
pig: how a young with the other kind's parts looks and moves, the pig finish by part on real rows (only its choice of
sources is tested), and a later litter of such a young with the imported originals.

## Birth from a restored pregnancy

`tests/petz/native-pet-birth-original.test.mjs` restores the pregnancy of a built cat pair in a fresh native world,
installs the original Nursery and advances only platform time past the native two-day rule (`0x57eb30`). World
updates, scene selection, child construction and saves are the game's.

- Two updates deliver the two newborn kittens. They post `0x863` to the owned message window and append registry
  descriptors. The Nursery transfer departs and saves the father and departs the start-up Alley Cat.
- Retiring the first newborn retires and saves the mother through the pairing prelude at `0x4d0220`. Her file of
  172,584 bytes passes the independent checksum and embeds both children. Newborns (`flag5bbb2`) write no file of
  their own.
- The test asserts retirement of the pregnancy owners, balanced automatic frames per update, no outstanding module
  or load, and re-admission of the father after an injected failure.
- A third native world then starts from that family file. Catalog loading reads the embedded children (`0x4dbd3a`)
  and registers both rows by name, with the shared PetzInfo and distinct GUIDs. Case admission leaves the children
  out; two ordinary updates restore both as dependent newborns in the Nursery (`0x4d1590`) with the mother's ID and
  no `0x864` independence notice.

Fixture notes: the window repaint follows native WM_PAINT (`0x403590` case 15 adds the client rectangle through
`0x405340`, without publishing a frame synchronously); registry rows are reacquired after appends; the fixture
supplies the production performance counter, UUID services and the `0x6656b0` GUID storage, which the repair of
duplicate GUIDs reaches. `tests/petz/native-petz-info-offspring-reading.test.mjs` and
`tests/petz/test_native_petz_info_offspring_reading.py` cover the reader itself, including a canonical raw pointer
to unborn LnZ text with unchanged bytes, identity and allocation count.

## Nursery and required Enchanted Box

The four Nursery browser checks import one exported family file, the built female cat with her dependent kittens
of age zero, at the platform time that matches its save; the mother's name and the kittens' come from the file's
`family.json`.

```powershell
node --test tests/petz/prepare_native_family_browser.test.mjs
python -m tests.petz.check_browser_native_family --runtime main --export-family
python -m tests.petz.check_browser_native_nursery_inventory --runtime main --out <new folder>
```

The first two commands prepare that file in the git-ignored `local/browser-family-input/` folder (see
[Public browser birth and family storage](#public-browser-birth-and-family-storage)); the checks read it from
there. They supply no scene, actor, goal, trait or random value, run under a watchdog and refuse an existing output
folder.

`check_browser_native_nursery_inventory` passed on both runtimes:

- Family admission enters the Nursery. Go To exit and re-admission of the mother from the Case retire and replace
  the Window and the Mobile and keep the same first-fill Enchanted Box, both ledges, no Lairs and the exact Host
  membership.
- Save and refresh keep the committed Box (module, selector, ID, rectangle and all 37 descriptors equal live, saved
  and restored), the unchanged family file, and the two children linked to the live mother.
- Close leaves no heap, reference, stack, graphics, audio, window, timer or input owner.

The Box rectangle after entry follows ordinary updates (for example `[841,562,928,644]` in a `[0,0,1020,718]`
viewport); its exact first placement is established by the component tests. There the first-fill read of the
viewport is covered for left edges 0, -120 and 150, all three modes and explicit values 1 and 256: Shell `+2ac` is
a byte-backed RECT whose `.left` the Nursery reads, as the `Nursery.env` instructions at `0x10002baf`, `0x10002bd0`
and `0x10002bf8` show (DWORD read, centre arithmetic, floor query). The Box selector, the low-byte gate of an
explicit fill and the two random draws keep their original order.

This is inventory and persistence of an existing family, not a birth and not use of the room by the pets.

## Nursery Window toggles and saved Open state

```powershell
python -m tests.petz.check_browser_native_nursery_window --runtime worker --out <new folder>
python -m tests.petz.check_browser_native_nursery_window --runtime main --persistence live --out <new folder>
```

Passed on both runtimes in both modes.

- **Toggles.** Three clicks give closed, open, closed, open on the same canonical Window. Each click completes its
  original pair of sound and event (13 and 17 when opening, 14 and 18 when closing), followed by the completed
  `OpenA` or `ClosedA` update. The original holder, empty-hand, input and chance checks stay active.
- **`--persistence teardown`** (default). The original Window writes its Open option when it is destroyed, not when
  it is clicked. Go To exit retires the Window and commits byte `1` under `Window 1019's Open`; re-admission of the
  family creates a new Window that reads the same key of name and signed ID and shows `OpenA`; a page refresh
  restores the option and the group again. This does not promise persistence across an abrupt refresh right after a
  click.
- **`--persistence live`**. The port's safe checkpoint captures the live Window's Open byte in the native option
  format without destroying or changing the actor. After the clicks the check waits for a committed generation
  that holds byte `1`, pauses, reloads abruptly and re-admits the family: key, byte and film group are restored.
  Recovery starts at the commit, not at the click; a refresh before the commit can keep the earlier value. The
  original teardown path is unchanged.
- **The Box in the same run.** A passive callback records the Box row at the committed checkpoint; pausing shows
  that the stored generation is unchanged before the refresh. After the reload the completed HostLoad must
  reproduce every saved field in the new runtime before play can move the Box, and the live Box must be that owner.

`node --test tests/petz/native-nursery-prop-lifecycle.test.mjs` covers the
teardown round trip with authored Window and Mobile filmstrips. A sequence of
three native clicks changes the Window's Open byte, frame bounds and event.
Leaving saves byte `1` under `Window 1000's Open` through the browser option
adapter. Reentry constructs a fresh Window and restores its open frame and
bounds. The installed probes cover browser input, original art and audio,
page refresh and the live checkpoint.

`tests/petz/native-nursery-window-observer.test.mjs` and `tests/petz/native-nursery-window-persistence.test.mjs`
cover the observers and the checkpoint: wrong option keys, late results, stale epochs, changed identities, wrong
saved positions, failed or abandoned calls, exclusion of the Mobile and of forged tables, and rollback with a
successful retry after a failed publication or a malformed key.

### Nursery Mobile playback and running-owner retirement

The authored Nursery lifecycle test also clicks the Mobile through `StartA`, two `TurnA` cycles and `EndA`.
It checks every reached frame and its draw bounds. A second start leaves the Mobile turning when room teardown
frees its actor and filmstrip. Reentry builds a fresh idle Mobile. The installed probe verifies the mixer handles
and original playback samples.

```powershell
python -m tests.petz.check_browser_native_nursery_mobile --runtime worker --out <new folder>
```

Passed on both runtimes. Clicks on the Mobile take it from StartA to TurnA, through another TurnA cycle and through
EndA back to its idle frame. Passive observers require the completed original sound 0 and then the looping sound 1,
the returned handle generation, and that buffer's Stop (`+48`) followed by rewind (`+34`) before sound 3. After a
restart, Go To leaves the Nursery while the Mobile runs: its destructor frees the actor, film and mixer
allocations, and re-entry builds new idle owners (numeric addresses may be reused). Each animation stage is bounded
by 20 seconds and 400 updates.

This verifies native playback, sound callbacks and ownership. It does not verify audible output or the restoration
of a running Mobile after an abrupt refresh.

## Nursery Enchanted Box playback

```powershell
python -m tests.petz.check_browser_native_nursery_box_playback --runtime worker --out <new folder>
```

Passed on both runtimes with the stock Box of the imported family. Clicks on the latch pass the original 15-call
debounce and the free-hand and direct-Area checks. The completed update selects OpenA, plays sound 4 and starts the
first entry of the song vector, `TYenchbx_jingle.wav`; when the original queue ends, SpinA runs. Closing selects
CloseA, stops and rewinds the returned song buffer through its owning mixer and plays sound 1. The check then sees
RestA and 40 further updates with the same Box allocation before File > Exit and a shutdown without owners.

The observers keep generator return, throw and abandonment behaviour; their oracle rejects wrong tracks, changed
sound generations, wrong mixers, incomplete stages and a reversed stop and rewind
(`tests/petz/native-nursery-box-playback-observer.mjs`). When the Case covers the latch the check drags the Case
away by its handle; no recorded run needed this, so that branch is unverified in play. Not covered: speaker output,
use by a pet, restoration of a playing Box.

## Nursery component and birth evidence

- **Nursery.** `tests/petz/native-nursery-*.test.mjs` cover construction, both ledges and regions, pet transfer,
  derived destruction, the Window and Mobile resources, and the input, update and drawing phases. They keep
  automatic-frame aliases and captured virtual calls; a native failure keeps the original completed prefix.
  - `tests/petz/native-nursery-initialization.test.mjs`, "Nursery ledges resolve to their ledge records for
    GetLedgeList with and without includeAll", builds the real Nursery and runs the real `GetLedgeList` both ways
    ([the Nursery ledges](../world/room-contents.md#nursery-initial-stock-and-per-visit-fixtures)).
  - `tests/petz/native-nursery-download.test.mjs` runs the real download initialisation into the Nursery regions
    and two ledges. Its stand-in world provides `getNativeHostLoadStackBytes` (the Host load's `0x120`-byte and
    12-byte automatic frames). Each stored `+658` pointer must resolve to its Ledge record: table, self-links `+4`
    and `+8`, flags `+28` 0 and `+29` 1, and the rectangle at `+c`. A check of the table DWORD alone does not
    detect a wrong ledge record.
  - `tests/petz/native-nursery-resources.test.mjs`: all 35 Nursery resources (9,128,470 bytes) keep their original
    names, identities and hashes; repeated loading shares canonical handles and balances leases; modified bytes,
    incomplete inventories and payloads that carry executable code are rejected before registration.
  - `tests/petz/native-nursery-original.test.mjs` enters the original Nursery and returns to the Family Room with
    the real Enchanted Box, two ledges, Window and Mobile, and runs twenty rendered world updates with exact tick
    advances and balanced frames. Both temporary props are removed on exit and the resource leases reach zero.
- **Enchanted Box.** `tests/petz/native-enchanted-box-*.test.mjs` cover resources, construction, factory,
  initialisation, destruction, properties, descriptors and registration: the 12 original data resources
  (4,237,046 bytes), the unused native file search, both film publications, the fixed song vector, sound stopping
  filtered by owner, live clean-up aliases, allocation failures, shared random numbers, duplicate identity by
  pointer, frame rectangles and unwinding of the temporary descriptor.
- **The Box's file audio.** Named-sound gates and effect conversion, cached-file playback, WaveFile path loading and
  read-only Win32 handles over mounted browser files are tested separately; the original `TYenchbx_jingle.wav`
  goes through the real parser and format conversion without disk writes. The original loader ignores ReadFile's
  status and byte count, checks CloseHandle and keeps its temporary allocation when the close fails. The port
  keeps this behaviour; it is not listed as a fix. The rethrow for an invalid file size remains an explicit
  boundary of the native exception runtime.

Component tests do not establish playback of the Box in play or a birth in the Nursery; the browser checks above
and the birth tests do.

## Clock range across 2038

`tests/petz/native-time-2038.test.mjs` runs the native time services with clocks after 2038-01-19 in UTC. It checks
the modulo-2^32 `time` and nearest-window `localtime` conversions, the launch-day check (`0x479aa5`), daily history
snapshots (`0x4ee789`), a pregnancy conceived on 2038-01-17, age and elapsed-day gates, the saved-pet away shift
(`0x4d8150`, on the lived-in built cat of `tests/petz/native-lived-in-pet-fixture.js`, whose file holds a history; the
lived-in world's clock starts at 1970, so the test sets the save time of its copy, PetzInfo +0x48, to 2037-12-31 and
adjusts the two checksums)
and the save-head and `fstat` times of a pet file. `tests/petz/test_native_time_2038.py` needs
`PETZ_GAME_DIR` and pins the original 32-bit C runtime imports and the unchecked `tm` dereferences. The correction
is in the [bug-fix record](../engine/bugs/original/the-clock-fails-after-2038.md).

## Hart announcement drawing

`tests/petz/native-hart-drawing.test.mjs` constructs a real Hart, runs the mating announcement and draws it with
hooked GDI text, Alpo drawing and filmstrip blits. It covers the stack-end gate for the text, centring on `+28`
with the first line raised by 60, the size-2 fallback for wide lines, the button frame blit at `+3c60` with the
`+3c74` frame offset, delegation to `+70`, and unclaimed tables. `tests/petz/test_native_hart_drawing.py` (needs
`PETZ_GAME_DIR`) pins the `+74` body, its geometry helpers and format strings, the call order, and the Alpo slots
the Hart shares with footprints.

## Hart world update

`tests/petz/native-hart-update.test.mjs` runs Sprite_Hart's Host phases on a real Hart after the mating show:

- RunUpdate's countdown, with cursor event 17 at 85, and the button dirtied once the counter is clear;
- RunClicks taking `0x66a098` with the mouse over the Hart;
- the button's press, drag-out, return and release; a release off the button, and the reset while a sprite is held;
- Enter, with and without the foreground;
- the shared world routing of all three phases;
- BounceDock `+f8` on AlpoSprite tables that are not pets, and its refusal of unlisted and foreign-module tables.

`tests/petz/native-hart-update-original.test.mjs` puts a built cat pair in the Family Room, made a couple with the
Love cheat, shows the Hart as StateMate shows it, and runs the world until Enter has moved the Hart to the Crib and
150 updates beyond. `PETZ_HART_UPDATE=1` adds a long run in which the pair courts and conceives by itself, set up as
the natural mating observation is ([built pairs](#built-pairs-and-the-courtship-mate-needs)): no cheat, 50 ms an update,
the start-up cat deleted and the cursor moved every 600 updates through the application input step. Its window
(`PETZ_HART_UPDATE_LIMIT`, 80,000 updates) holds three courtships, and the run ends 150 updates after Enter. A pet can
leave by the Door on its own meanwhile (StateExitPetDoor 15) and come back out of the Case as a new actor, so the test
reads each pet through its live actor, found by its PetzInfo. The cursor moves because from update 12,000
`GoalMate::Filter` (`0x543020`) rejects Mate for an idle cursor ([the idle cutoff](#why-a-mate-episode-fails-original-behaviour)).
In a run the pair conceived: StateMate showed the Hart at update 22,887 and Enter moved it to the Crib at update 23,017.
Shown during a pet's update, the Hart first counts down in the next one: `Hart::Show` (`0x4e8c00`) appends it to the
room's sprites after `Host::RunUpdate` (`0x4c0c20`) has read their count. Its first counter sample is therefore 100,
where the first test, which shows the Hart between two updates, samples 99. Love is not part of the long run. It
writes what one courtship step of `0x52a630` writes (the last stage, `+5bbd0`, energy and fullness) and not `+5bbd4`,
which only the decay writes, so by the code the first decay check of the fresh pets clears it, as it clears a saved
last stage.
`tests/petz/test_native_hart_update.py` needs `PETZ_GAME_DIR`.

```powershell
python tests/petz/check_browser_native_hart.py --runtime both
```

The browser check admits a cat pair to the Family Room on the production page, makes them a couple with Cheat
Options' Love and runs until they conceive and the Hart is shown. Once the counter is clear it clicks the Hart's
button (main runtime) or presses Enter (worker runtime; `--dismiss` chooses), then runs `--after` updates (300). It
fails on any native fault and when no conception happens within `--updates` (12,000).

Edge, both runtimes: passed. On the worker the pair conceived 5,109 updates after Love and Enter moved
the Hart to the Crib 206 updates later; on main they conceived after 3,304 updates and a click moved the Hart 200
updates later. Both pets were in StateMate while the Hart was shown and out of it afterwards.

## Natural mating observations (cat and dog pairs)

`tests/petz/native-pet-natural-mating-original.test.mjs` observes a cat pair and a dog pair (two Scotties), built
for the run as the male and female of `tests/petz/test-pets.js`. Each
observation launches one day after the pets' save and advances only platform time. Both carry an emitted pregnancy
on through birth, family readback, calendar launches, independence and fresh sessions of the offspring, with the
shared fixtures `tests/petz/native-pet-natural-birth-fixture.js` and
`tests/petz/native-pet-natural-family-evolution-fixture.js`. Two dogs of one breed register that breed module and
catalog row once, as the original game does. The two fixtures take the game folder from the Shell (`+38`): it is
`C:\Petz` in a world with the pig and bunny switch on and `C:\Petz5` otherwise. They used to name `C:\Petz5`, so a
pig's or a bunny's litter, or a litter born in a world with the switch on, stopped at its first save: the file was
mounted in a folder that world does not have. They delete their pets through each pet's own slot 0
(`native-actor-deletion.js`), as the game and the saved-world fixture do. They used to call PetSprite's deleting
destructor `4cfea0` alone, which retires the reference head at `+4bd8`. The Pig, the Bunny and the Sheepdog keep their
head further on (`+4c08`, `+4bf0`, `+4be0`, `native-breed-deletion.js`), and the Pig and the Bunny keep a plan's registry
index at `+4bd8`, so deleting a piglet stopped with "Cannot create property 'field0' on number" and that index. The
game never deletes a pet that way, so no player met it. `tests/petz/native-breed-deletion.test.mjs` pins both fixtures
to the pet's own slot 0 and shows the failure on a real Pig (needs `PETZ_GAME_DIR`).
`tests/petz/native-pig-litter-original.test.mjs` also delivers its sow's litter through them now.

| Setting | Effect |
| --- | --- |
| `PETZ_NATURAL_MATING=1` | Runs the observations; without it they are skipped. They take many minutes. |
| `PETZ_NATURAL_MATING_UPDATES` | Observation window, default 80,000 updates; the run ends at conception. |
| `PETZ_NATURAL_MATING_STEP_MS` | Platform-time step, default 50 ms, the game's own update interval. |
| `PETZ_NATURAL_MATING_PAIR_ONLY=1` | Deletes the start-up fixture's Alley Cat (through PetSprite deletion, with its own save) before the first observed update. |
| `PETZ_NATURAL_MATING_CURSOR_EVERY=N` | Runs the application input step (`0x402f30`: GetCursorPos into Shell `+2f8` and `+2fc`) before every update and moves the cursor 8 pixels every N updates with no button down. Default 600; 0 leaves the cursor idle. |
| `--test-name-pattern` | Selects one pair. |

The observation prints each Mate episode (start, end, last phase and state, next goal) and the final idle counter.

### Built pairs and the courtship Mate needs

With built pairs neither observation conceived in the configurations of the results further below:

- **Cats**, pair only, cursor moved every 600 updates, 14,000 updates at 100 ms: Mate episodes began only at update
  12,530. There were three, the last still running at update 14,000, and no pregnancy.
- **Dogs**, start-up cat present, idle cursor, 12,000 updates at 100 ms: no Mate episode.

The reason is the courtship that Mate asks of both pets. The port skipped that requirement until its fix
([bug](../pets/bugs/port/social-goals-ignored-the-partner-relationship.md)), so the results further below do not
show it:

- **The range.** `GoalMate::Filter` (`0x543020`) asks, through Pet `+814` (`0x551d70`, RelationshipRange words 2,
  3, 6 and 7), for relationship type 2 at level 4 from each pet toward the other: the courtship's last level. Built
  pets have not met and hold no relationship.
- **Courtship steps.** Pet `+59c` (`0x52a630`) in its second mode starts the courtship at level 0 or raises it by
  one. The pet's biorhythm update runs it at every 1,680th update of the pet except each 2,520th
  (`native-pet-biorhythm-update.js`), and only for an adult pair of one species and both sexes that is fertile,
  unrelated and not recently mated. A step also needs at least a minute of platform time since the pair's last
  step (PetzInfo `+5bbd0`; the minutes come from Pet `+598`), so the steps of two pets that came out close together
  (93 updates apart in the browser run) do not add up. Level 4 therefore comes after 11,760 updates at the earliest.
- **Decay.** The same routine in its first mode runs at every 2,520th update, at most once in 20 minutes of platform
  time (PetzInfo `+5bbd4`). It lowers levels 1 to 3 by one and clears levels 0 and 4. By the code, at 100 ms an
  update the 20 minutes are 12,000 updates, so a level 4 reached at update 11,760 or 13,440 ends at 15,120. At the
  game's own 50 ms they are 24,000 updates, and level 4 lasts until update 27,720.
- **The idle cutoff** (below) closes Mate from update 11,999 for an idle cursor, which leaves at most 239 updates
  after the earliest level 4.
- **What the earlier pairs held.** The saved cat pair's files held that last level toward each other (a temporary
  type 2 at level 4, active, in both). The saved dog pair held no relationship at all; its result below came from the
  port before the fix. The pets of `tests/petz/native-lived-in-pet-fixture.js`, saved after 2,000 updates together,
  hold none either. All three were read from the files. By the decay above, a saved level 4 ends at the new session's
  first 2,520th update, because the saved `+5bbd4` is older than 20 minutes; this was not observed.
- The [browser check](#natural-dog-conception-and-saved-pregnancy-in-worker), at 20 Hz with the cursor moved every
  600 updates, conceived when its male had run 12,366 updates, soon after the earliest courtship.

The test therefore runs at 50 ms an update by default, with the cursor moved every 600 updates;
`PETZ_NATURAL_MATING_PAIR_ONLY` stays a choice. The runs with 30,000 updates and pair only:

- **Cats: conceived.** Mate episodes began at update 13,293. The twelfth episode (21,869 to 22,887, both pets at
  phase 45 and State 72) conceived, with one kitten. The kitten was born on the second update of the next world, the
  family file (114,973 bytes) was written, and mother and kitten ran their 200 updates. The world that restores the
  family then stopped when it deleted the kitten
  ([port bug](../pets/bugs/port/deleting-a-carried-newborn-stopped-the-game.md), fixed). The later steps, the
  restored family and the four launches, have not run since.
- **Dogs: no pregnancy.** Fifteen paired Mate episodes ran from update 14,930 to 27,198, with single-update starts
  up to 27,587. None reached State 72. They failed at varied phases: about half were 218-update timeouts with one dog
  at phase 1 and the other at phase 57, and others ended at phases 13, 25, 29 (the turn of State 23), 41, 65 and 73.
  The last start at 27,587 fits the decay of level 4 at 27,720.

Plan 52 mostly fails (one of these 27 episodes conceived; its code matches the original's, below), and one courtship
gives a pair about fifteen episodes. The default window is now 80,000 updates, which holds three courtships: by the
code, level 4 lasts until about updates 27,720, 52,920 and 78,120. The run ends at conception. Not run yet in that
form.

### What the observations established

These results were recorded with saved pairs (the player's files), before the fix above.

- **Dogs conceived within the window of 12,000 updates, the default then.** With the third cat present the pair
  conceived at update 4,549 with four puppies; pair only, at update 3,846 with two, followed by birth, family save
  and readback, four calendar launches, independence at age 12 and a 200-update session of each puppy. The family
  fixture uses the delivered litter size.
- **Cats conceived only with cursor activity and a longer window.** With `PETZ_NATURAL_MATING_PAIR_ONLY=1` and
  `PETZ_NATURAL_MATING_CURSOR_EVERY=600` the pair conceived at update 13,496 with two kittens, one of each sex, in
  its eighth Mate episode (12,681 to 13,495, both reaching phase 45 and State 72); the earlier episodes ran at
  1,973 to 2,596, 3,521 to 3,595, 3,647 to 3,726, 8,015 to 8,763 and 9,878 to 10,670, with single-update starts at
  2,604, 7,501 and 9,815. The run then passed every later step: the saved pregnancy reads back; in a fresh world
  the female gives birth on the second update; mother and kittens run 200 updates and the family save reads back
  with both kittens; four calendar launches age them to 3, 6, 9 and 12; at 12 both become independent with their
  own files; each then runs a fresh 200-update session whose save reads back. The only sound error was
  the Nursery's missing ocean sound
  ([quirk](../original-game/quirks.md#the-nursery-hums-an-ocean-it-does-not-have)).
- Without cursor input the cats do not conceive in 12,000 updates, with either time step (50 or 100 ms: 4,786 and
  5,062 updates spent in goal 56 with Plan 52, no pregnancy). The reasons are the original's and follow.

### Why a Mate episode fails: original behaviour

- **Idle cutoff.** `GoalMate::Filter` (`0x543020`) rejects Mate once the cursor idle counter (`CursorSprite +3cbc`)
  is above 12,000 (`0x5430a6: cmp [eax+3cbc],0x2ee0; jg`), ten minutes at 20 Hz. The counter rises at `0x4bae1f` on
  each cursor update without movement and resets at `0x4bae10` when the cursor moves. An observation that never
  moves the cursor has a counter equal to the update number plus two, so from update 11,999 no pair can choose to
  mate, and a longer window adds nothing. The 12,000 and 12,001 boundary is pinned in
  `tests/petz/native-goal-candidate-filters.test.mjs`.
- **The turn in phase 28.** In every traced episode of the pair alone, one cat's Plan 52 phase-28 turn (Pet `+65c`,
  State 23 `TurningToAngle`, `0x4fca70`) reports 4 and the plan aborts at phase 31. The state succeeds only if the
  facing `+31f8` equals the target `+3ccc` when the turn script ends. A 64-unit turn landed exactly (100 to 36); a
  105-unit turn across the ±128 wrap (-87 to 64) stopped at 53.
  - What turns the cat is the rotation fudger (actor `+1e0`, output `+31f8`) in Aim mode, not frame alignment: the
    frames of the turn script all have heading 64, so every alignment step is 0.
  - State 23 picks entry 69 for adult cats, because Shell `+30` is 1 and `+488` (`0x4cfe30` to `0x4db2c0`) is true
    at age 30 or more. Pet `+8b8` maps it through `0x6527fc` to action 398. In `SCP CAT` of `Catz 5 Rez.dll`, action
    398 plays frames 1282 to 1297 (`BDT CAT31` 0 to 15) and enables the aim only for frames 1285 to 1293, nine
    updates.
  - Aim has rate 20 (2000 × .01, `0x469c90`), acceleration 20/3, damping .9 and braking 0. It (`0x469e40`) compares
    value and target unwrapped, steers by the wrapped difference (`0x490730`), and captures the target only when
    the speed is at most the acceleration.
  - An emulation written from the disassembly reproduces the traced turn from -87 to 53 exactly; the cat passes 64
    at speed -10.2. From rest, 45 of the 215 starting facings that need a turn to ±64 cannot end on the target in
    nine frames, a full reversal among them.
  - Plan angles: case 0 picks ±64 at random (`0x490a00`), case 16 gives the female the negated angle, and case 28
    turns each cat to its own absolute angle when the raw difference from `+32dc` is over 20. Case 4 passes the
    normalised difference (facing minus chosen angle) as an absolute turn target (`0x55fcb2`), an original quirk
    the port reproduces.
  - The port's `0x469e40`, `0x469c10`, `0x469c90`, `0x469be0`, `0x4fca70` and the frame headings match the original.
- **A third pet.** The observation's start-up fixture builds an Alley Cat, which the pet fixture keeps registered;
  it walks into the Family Room at update 14 and stays, mostly greeting. In one traced episode both cats had
  reached the paired Mate script (phase 12, scripts 335 and 336) when the third cat started a paired script (307
  and 308) with the female from its greeting goal (goal 33, Plan 50). The female was already in her Mate script, so
  that pair never synchronised, and its 140-update counter failed the script (`manager(4)`), as in the original. On
  the next update the male's phase-28 turn failed and the female's plan aborted at phase 13. A session with only
  the two pets has no third cat; `PETZ_NATURAL_MATING_PAIR_ONLY=1` removes it. Not traced: why the male's turn
  failed on the update after the third cat's script ended.
- **Code that matches.** `GoalMate::Execute` (`0x5431b0`), `PlanMate::Execute` (`0x55f9f0` to `0x5603d0`, all fifteen
  phase targets, timeouts and aborts), `StateConceive::Execute` (`0x529c90`), `PetSprite::Mate` (`0x57f1b0`),
  `GoalBeOnLedge::Filter` (`0x537230`), `PlanBeOnLedge::Execute` (`0x5537e0`) and `StateMaltoscript::Execute`
  (`0x504e10`) match the port. The female cat's long stays on a ledge (10,458 of 30,000 updates in goal 5 with Plan
  5 in one run) do not come from a difference in those routines.
- **Sensitivity.** Launch hours of 09:00, 12:00 and 20:00 and steps of 50 or 100 ms give identical goal, plan and
  state streams for at least the first 1,179 updates. Loading the pets' LnZ files reseeds the shared `rand`
  (`0x433ac0`) after `InitMath`'s clock-based seed (`0x490590`).

### Faults of the port and of the original that the observations exposed

- **Pet `+bc`.** The slot is `SupressNextAutoTransition` (`0x480a60`, export ordinal 6439; its body sets BYTE
  `+3015` to 1 and returns), not `ResetAllLayeredActions` (`0x480620`, which is `+b0`).
  `tests/petz/test_native_pet_suppress_auto_transition_routes.py` pins `+bc` to `0x480a60` in the three Pet tables
  and in all 32 breed modules, with the call sites of `+84(2,5)` followed by `+bc`. Of the callers only BounceDock's
  aligned branch (`0x57e140`, `0x57e14a`; `web/petz/native-pet-state-bounce-dock.js`) changes the cat observation:
  at update 942 the greeting male (goal 33, Plan 30, State 4) has his utility-sprite target 3 pixels further left,
  `+540` (target reached) is true, and he enters State 8 instead of drawing three more random numbers. With the
  wrong mapping the cats had conceived at update 10,699 without cursor input; that result was an artefact.
- **Pet `+2a8` and `+274` on a pet target** in the action state (event 8): PlayFoleySound `0x519180` (`ret 8`) and
  SetUsed `0x4a88f0`, routed and pinned in `tests/petz/test_native_pet_state_action.py` (the three pet tables of the
  executable and all 32 breed modules). A Wool Scratching Post's `+274` routes to SetUsed as well.
- **A layered script buffer overrun in the original.** The male cat chose the Wool Scratching Post as a solo gift
  (Goal 29, Plan 64). The post's module sets adjective 8 to 100 (`0x10001110`), and IsSafeToAttachSprite
  (`0x4b6b10`) always rejects such a target; neither the gift choice nor the plan checks it, so the plan fails and
  retries on every update. Each BlendDock entry (State 18, `0x4fb880`) pushes layered action 859 (23 words), while
  secondary playback uses about six frames per update, so the layer grows by about 15 words per update. PushScript
  (`0x481020`) has no capacity check and the original writes past its 20,000-byte buffer. The port resets a full
  layer instead ([bug fix](../engine/bugs/original/pickup-retry-overruns-a-layered-script-buffer.md)).
- **Dog observation.** The Oberon banner (`global66a240`) is built by the observation, because the minimal start-up
  fixture leaves it null and the dogs' neglect plan copies it. The dog sound the game never shipped (`xtra01.WAV`)
  is recorded in `missingSounds` instead of thrown. Plan 9's `captureSprite` was routed after a stop at update
  13,199.

<a id="natural-dog-conception-and-saved-pregnancy-in-worker"></a>

## Natural dog conception and saved pregnancy in WORKER and MAIN

```powershell
python -m tests.petz.check_browser_native_natural_dog_conception --out <new folder> --runtime main
```

`tests/petz/check_browser_native_natural_dog_conception.py` (with `native_natural_dog_workflow.py` and
`native_natural_dog_observer_source.py`; default runtime `worker`) observes a natural conception on the production
page with a normal 20 Hz clock. The check builds its two adult dogs, the male and the female Scottie of
`tests/petz/test-pets.js`, through the port's adoption (`tests/petz/built_pets.py`) in its output folder, as a pair
that has lived together: both are saved from one world in which they shared the Family Room for 2,000 updates
(`tests/petz/native-lived-in-pet-fixture.js`). Newly built dogs that had never met ran the whole window, both resident,
without a Mate goal (56) in any sample, so the check took the lived-in pair. The lived-in pair, too, ran the
12,000-update window (stopped by its 600-second bound at about 10,750 updates on the worker) without a Mate goal, so
the window is now 36,000 updates or 2,100 seconds (`WINDOW_UPDATES`, `WINDOW_SECONDS` in
`native_natural_dog_workflow.py`) and the watchdog 300 seconds longer. With that window the worker run passed: the
pair conceived 12,184 updates into the observation, when the male had run 12,366 updates, with one unborn (mother's
file 76,886 bytes, father's 57,908). The 12,000-update window was too short for any pair that has not courted.
Mate asks for the courtship's last level, which comes after 11,760 updates at the earliest
([courtship](#built-pairs-and-the-courtship-mate-needs)). The lived-in pets hold no courtship in their files, so they
court from the start too. Whether a never-met pair conceives in the longer window was not run. When the check stops,
its console line gives the status and the reason. The runs in the table below read saved dogs' files, before the
check built its pets.

The dogs are admitted from the Case. General Options switch periodic autosave off and lock the Petz Door; a trip
to the Adoption Center and back clears the start-up pet. The cursor is moved without a button every 600 updates, as
a player's would be. The check supplies no goal, biological state, relationship, random draw or clock. The limit is
2,100 seconds or 36,000 updates.

| Runtime | Conception after | Unborn | Mother's file | Father's file |
| --- | ---: | ---: | ---: | ---: |
| worker | 6,241 updates | 4 | 124,992 bytes | 57,897 bytes |
| main | 6,917 updates | 1 | 76,808 bytes | 57,897 bytes |

In both runs the dogs are in Goal 56 and State 72 at conception. Debug Pause reaches a stopped runtime with a
stable tick and no active native stack frame; File > Save Petz writes the pregnancy. A fresh native reader consumes
both files completely and finds both GUIDs, the cloned father's and mother's identities, the conception time, the
offspring count and one LnZ owner per unborn; a second fresh runtime and reader find the same. Import, conception
and Close each leave no native owner. `tests/petz/test_browser_native_natural_dog_conception.py` covers pair
admission, disabled commands, the cursor cadence, late outcomes, identity and fault propagation.

The two runs are separate natural samples, not a comparison of litter size or speed. The check does not compare
the bytes of unborn genomes or LnZ text, does not reach a birth in the browser, covers one breed, and says nothing
about a session without cursor activity.

## Natural dog conception through independence

The dog observation of `tests/petz/native-pet-natural-mating-original.test.mjs`, continued from its conception at
update 4,549 with four puppies:

- The emitted pregnancy file of 124,876 bytes is written to a temporary folder and read back before the suspended
  native save is acknowledged. A fresh world mounts those bytes, restores the pregnancy through Case admission and
  advances only platform time to conception plus 172,801 seconds. Two ordinary updates deliver the four puppies
  and post the birth notice `0x863`; all pending pregnancy owners are released.
- Mother and puppies run 200 ordinary updates. The mother selects CarryPet (goal 10, Plan 10), the puppies
  NewbornWriggle (goal 63, Plan 53). Retirement writes the mother's family file of 285,361 bytes; the `0xa1` native
  reader consumes it completely and verifies each child's name, Genome, Ancestry, Biorhythm and relationships.
- A third world restores the family and runs 20 updates per actor. Registry start-up repairs duplicate sibling
  GUIDs: the first child keeps its GUID and later siblings get distinct ones, leaving the other ancestry bytes
  unchanged; child restoration separately synchronises the ancestry sex flag to PetzInfo. This follows the original
  pregnancy ancestry clone (`0x4eee22` to `0x4eee3f`) and the registry identity repair (`0x4d9190` to `0x4d93c7`),
  pinned by `tests/petz/test_native_pet_registry_offspring.py`.
- Four calendar launches feed each newly written mother file into a fresh world; launch normalisation takes the
  puppies through ages 3, 6, 9 and 12. On day four one ordinary update posts the independence notice `0x864`,
  retires the mother and clears the four maternal links and dependent flags. The first puppy's file is 57,756
  bytes, the other three 57,794 each; each is reopened by the native reader and checked for complete consumption,
  identity, Genome, Ancestry, sex and age.
- Each day-four puppy file passes its own fresh Case admission and 200 updates at 100 ms: the puppy stays live at
  age 12 with the dependent flag clear and mother ID -1, with 201 native dispatches including admission. The
  retirement files pass the checksum, disk readback before the save is acknowledged and complete native reading;
  identity, Genome, Ancestry, all nine trait values and relationships are compared.

Automatic frames balance throughout and no sound error occurs. Writes go to a temporary disk folder and the virtual
file system. The independence notice is observed without its dialog; the dialog is covered by the browser check
below.

## Public browser birth and family storage

`tests/petz/check_browser_native_family.py` verifies birth, naming and family storage on the production page. Its
input is a pregnancy from a selected mating of a built cat pair (93,724 bytes), prepared once:

```powershell
node --test tests/petz/prepare_native_family_browser.test.mjs
python -m tests.petz.check_browser_native_family --runtime main
python -m tests.petz.check_browser_native_family --runtime worker --independence
python -m tests.petz.check_browser_native_family --runtime main --export-family
python -m tests.petz.check_browser_native_family --runtime worker --duplicate-independence
```

All modes passed on both runtimes. Only platform time changes between launches.

The mother, the built female cat, is built at age 45; the next calendar day's start-up ageing (+6,
`PetzInfo::LoadAdoptedPets`, `0x4d93d0`) makes her 51, and with her owner text she earns the Happy Pet Certificate on
her first update outside the Adoption Center, as in the original: the check answers dialog 235 with OK, as a player
does. `--export-family` writes `local/browser-family-input/family.json` and `native-family.pet`, which
`--duplicate-independence`, the Family Tree check and the Nursery checks read; a missing input stops a check with one
sentence naming the command that writes it (`family_input` in `check_browser_native_family.py`).

- **Birth (no option).** The pregnancy is imported, saved through the game's Save and a fresh page started on the
  next calendar day. Case admission and ordinary updates deliver two kittens. The birth dialog (188) takes their
  names (`newborn_names()` in `tests/petz/built_pets.py`) and the owner's name from browser input and the Nursery is entered. Save pets commits one mother's file of
  172,634 bytes that holds both dependent kittens and no file for either child. A fresh page reads the same bytes
  and content identity from IndexedDB, restores the mother and both kittens and runs at least 20 more updates. The
  repair of registry GUIDs and the synchronisation of the ancestry sex flag are checked as separate original
  behaviours; the stored bytes stay exact.
- **`--independence`.** Four next-day launches give ages 3, 6, 9 and 12. The original Growing Up dialog (186) gets a
  real OK click. Retirement in the Nursery commits three files: the mother's (57,506 bytes) and the kittens' (58,150
  and 58,798 bytes). The Case then travels to the Family Room and admits both independent kittens, Save pets
  commits their state, and a fresh page verifies file bytes, content identity and timestamps and admits the first
  kitten again for at least 20 updates at age 12, dependent flag 0 and mother ID -1.
- **`--export-family`** writes the unchanged family file for the Nursery checks and the next mode.
- **`--duplicate-independence`.** The family file is imported under the first kitten's file name, so that the
  mother's name, which comes from the file name, collides with that of the embedded kitten; the GUIDs stay distinct
  and no pet data is rewritten. Four calendar launches reach the original duplicate-name dialog (187). An empty and
  a duplicate name raise their original validation messages without retiring or renaming a stored file (the world
  runs on behind the dialog: with the built family it re-saved the family file and wrote the file of the other
  newborn, grown up without a name conflict, so the check compares the files by name and path); the mother's own name
  with trailing spaces is trimmed and accepted. Retirement writes the mother (57,512 bytes) and both kittens; admission,
  Save pets and another reload keep file bytes, content identities, timestamps and identities.

In every mode the automatic frames end at zero. The checks establish birth, naming and family persistence on the
page from a selected pregnancy. They do not establish natural courtship of cats.

## Family-session observation

`tests/petz/native-pet-family-session-original.test.mjs` restores the generated pregnancy, delivers the litter
through ordinary updates as the birth test does, and keeps the mother and both newborn kittens running. Only
platform time advances. The run stops at the end of its window or at the first unrecovered native dependency,
asserts balanced automatic frames after every update, and records each pet's goal, plan and state frequencies.

```powershell
$env:PETZ_FAMILY_UPDATES = '10'
$env:PETZ_FAMILY_LAUNCHES = '4'
$env:PETZ_FAMILY_INDEPENDENT_UPDATES = '200'
node --max-old-space-size=8192 --test --test-name-pattern='family session' tests/petz/native-pet-family-session-original.test.mjs
```

`PETZ_FAMILY_UPDATES` is the window (default 4,000), `PETZ_FAMILY_STEP_MS` the time step (default 100 ms),
`PETZ_FAMILY_LAUNCHES` the number of later calendar launches (default 6).

- **The family at home.** A window of 4,000 updates completes. The mother carries a newborn (goal 10, `carryPet`),
  nurses (goal 66 with Plan 62) and then stays in goal 33 `greetPet` with Plan 30 `getFaceToFace` (State 4) from
  about update 600. The newborns stay in goal 63 `newbornWriggle` (Plan 53, State 1). Teardown retires the newborns
  and the mother's save carries the litter. Sound load errors that XSoundPlay catches are recorded as diagnostics,
  as on the page; the Nursery's ocean sound is expected to fail
  ([quirk](../original-game/quirks.md#the-nursery-hums-an-ocean-it-does-not-have)).
- **Later launches.** Each launch is one calendar day after the previous save and ages the children by 3. On
  launches one to three both children are restored as dependent newborns with no `0x864` notice. On the fourth (age
  12) the mother's first update takes the independence branch of `0x4d1590` for both children: it clears both child
  slots, posts `0x864`, departs and saves the mother, and later retirement writes each child's own file. The
  Nursery is not entered. Pet `+4917` also takes part in the ordinary entrance handshake, so its value alone does
  not identify a dependent newborn; independence is checked through age, mother ownership and the child's own file.
- **Retiring a carried newborn** reaches a ScriptSprite reference (`0x5aa8d0`) in reference-head destruction. Its
  slot 0 is the shared unlink body (`0x406470`) and it is treated like the other releasing references
  (`tests/petz/native-reference-head-destruction.test.mjs`, `tests/petz/test_native_reference_head_destruction.py`).

## Independent kittens after family restoration

After independence the same test admits each child's saved bytes into a fresh native world
(`PETZ_FAMILY_INDEPENDENT_UPDATES`). Generated companions use the supplied bytes and timestamps and need no file of
the same name in the original installation.

- Each child has no mother actor, keeps its litter name, character ID and GUID, and reaches greetUser (Goal 36).
- A session of 200 world updates dispatches 201 native pet updates. The extra one is at tick zero: State 14
  reparents the pet from the Area to the Door, and the native traversal also visits that Door child in the same
  tick. The pet's update counter must equal the observed dispatch count.
- The live-save frames are 58,125 and 58,773 bytes. The checks cover native readback of the live save, checksum,
  identity and age of the retirement write through the independent editor, and complete native deserialisation of
  those bytes into fresh owners, which are destroyed with unchanged heap and stack accounting.

No biological state, goal or random value is assigned. The writes go through the fixture's file system; storage on
the page is covered by the browser check above.

## The Breed tool

Tools > Breed ([The Tools menu and the Breed window](../interface/tools-menu.md)) makes kids of two pets at once
through the mating routine, the child factory and the put-away save. Its tests are listed here with what each one
establishes. No run result is recorded for them yet; a result belongs here with the machine and date it ran on.

Component tests without the game's assets:

- `tests/petz/browser-breed-options.test.mjs`. The litters of one press (1, 4, 5, 8 and 10 kids are 1; 4; 4 and 1;
  4 and 4; 4, 4 and 2), even shares across multiple fathers (`browserBreedFatherShares`), each sex choice with the even split and its odd kid, and the mother rule. The window's
  service: a request (for one pair or for one female with `fatherIds`) is copied and runs at the exclusive boundary, a refusal comes back as a code with its values,
  a busy game and a game that is not running are reported, and a malformed request never reaches the tool. Family
  trees built by the port's ancestry constructor and `AdoptMother` / `AdoptFather` are trimmed to the parents and
  one generation above them, to the parents only and to none: the dropped records are freed, the kept ones are not,
  the generation counts equal the ones the game's own adoption gives the same shape, and the heap is balanced. On
  PetzInfo storage the tool refuses, before any native call and without changing a pet: no pet storage, a parent
  that is no longer there, one pet twice, a cat with a dog without their rules (the three boxes of their pair, and
  for two females the females' chain on both tabs too), and a mother who is pregnant or raising a litter; a
  twelve-year-old, a neutered male and a female with a male of each kind (cats, dogs, pigs and bunnies) are not
  refused and reach `PetSprite::Mate`. The pairs that Behavior Options' litter rules let be parents, with pets of each
  kind named by role (cats and dogs as stand-ins of the two base classes, pigs and bunnies as admitted children of
  their modules): two of one sex only under that sex's chain on their kind's tab (a part of the chain, a chain ticked
  without its courtship, or another kind's tab asks for the rest); a female and a male of every pair of two kinds,
  each kind once the female and either chosen first, only under their pair's litter rule with the rules it needs (the
  courtship too for the four pairs that court only through a rule) and while each pig or bunny of the pair has its
  switch on; a dog and a cat whatever the switches; two of one sex of two kinds only under both chains. Their stand-in
  sprites have different species values, so reaching Mate shows that the tool leaves that test to Mate for two kinds.
  Each refusal's code and values, and the snapshot's greyed pairs as the rules change.
  `tests/petz/native-affinity-options.test.mjs` checks the question by kinds and sexes alone
  (`nativeAffinityLitterNeeds`), and `native-affinity-mate.test.mjs` a chosen mother of two kinds in Mate: she
  carries, the litter's genome tagged allele by allele, and without the pair's rule or with the pig switched off Mate
  refuses.
- `tests/petz/browser-breed-panel.test.mjs`. The window: the two lists, the second with every other pet (the first
  one's kind first, then cats, dogs, pigs and bunnies) and the tool's refused pairs greyed but choosable, the
  **Multiple male parents** checkbox switching to female-only first parent selection and a **Male parents** checkbox
  list (auto-bumping kid count to the number of checked fathers, greying blocked fathers with their Behavior Options
  guidance, remembering multi-father selections across reloads, and reporting each kid's father), the line
  under the lists for such a pair (the boxes to tick, by label and tab, in each of the three sentences, or that the
  two can't have kids together) with Breed off, a new snapshot ungreying them, a put-away pet marked in them and
  chosen as either parent, the mother line (for two kinds the kids' kind, hers, and with Mixed looks in effect looks from both parents), each option off until its box is ticked, the exact request for every combination, Breed disabled for a value outside its range, every
  sentence of the status line and the room line, and a translated catalog; the window's one line, no Close button
  (the title-bar X closes it) and its Help button, at the right end of the Refresh row with both of the classic size,
  asking for the `breed-tool` page, none without the page's Help.
  The menu bar: Tools after Options with
  Breed... as its row, which sends the game no message; where Tools goes when menus are hidden; no Tools menu on
  another window's bar or without the page's window. The deployment keys: `menu.tools`, `menu.tools.breed`,
  `command.61208` and the two earlier pair-cheat keys hide and disable the row, and `menu.options.cheat_options`
  does not. The wiring of page, worker and server routes, and that the Cheat Options window no longer has Love and
  Make pregnant.
- The kids' names ([Names](../interface/tools-menu.md#how-a-kid-is-made)). `tests/petz/browser-pet-names.test.mjs`
  requires the list's 5,000 names in alphabetical order, each one word of 2 to 12 letters with a capital first letter
  and none twice in any letter case, none of them a test pet's name, and each through the naming dialog's edit filter
  (`40ea10`), the save path length and its OK check (`40e940`). Against roster rows made by the port's LoadInfo
  constructor, a draw never gives a name a pet has, as the OK check compares names, nor one another kid of the press
  got, and gives none when every name is taken; every free name can be drawn, each by one draw of the window's
  randomness; the list is fetched once, and a list that cannot be loaded or is not valid gives none and is asked for
  again. `tests/petz/test_name_filter.py` runs the name check of shared pets over the whole list, and
  `tests/petz/test_server.py` requires the source server to serve it with `Cache-Control: no-store`, as the dice's
  lists. `tests/petz/browser-breed-options.test.mjs`: a refused press loads no names, and a press loads them before
  the game's Mate.

In a saved-pet world, with parents adopted through port code (`tests/petz/browser-breed-tool-original.test.mjs`,
which needs the imported assets):

- A male and a female cat. One kid with nothing ticked: the female is the mother though chosen second, the kid is
  12, born today of both parents' records, put away and saved. Five kids with an age, one sex and parents only: two
  litters, every kid female and of that age. Four kids half and half without a tree: female and male in turn, no
  parent record, one generation, adopted today. Every kid has a new name and a GUID of its own, the same in its
  roster row, its ancestry record and its file, and its file passes the strict reader for pets from other players
  (`readRehomingPet`). After each press the mother has no pending litter and no child, and both parents frame to
  the bytes they framed to before. With both Case slots taken, Out in the room puts every kid away. Then the
  mother is put away and two more kids are made with her in the Case.
- A put-away father with the mother out, then both parents put away, then two put-away kids of the first press as
  parents of a kid with parents and one generation above them. For every put-away parent, after the press: its
  roster row holds the same record object as before; the bytes the save framing gives for it are the bytes from
  before; no write of its file was asked for; no sprite with its ID is in the scene; the tool still lists it as
  put away. The roster is the roster from before with the kids after it, the Case's two slots hold what they
  held, and no pet is out when both parents are in the Case. The kids' parent records carry the put-away parents'
  GUIDs, and the kid of two kids has its grandparents' records.
- Two male cats, one of them under the adult age and one neutered through the Spay / neuter cheat: with every rule
  off, and with Male + male litter on the Dogz tab, refused and greyed with the Catz tab's three boxes and nothing
  made; with that chain on the Catz tab, ten kids in three litters, the first chosen recorded as the mother; chosen
  the other way round, the other one. (The kid of two male kids above is made under the same chain.)
- A male dog (in a home with the Pigz and Bunnyz switch on) and the sow, then the buck and the female cat: refused
  and greyed with the pair's two boxes, then with its litter box alone, and with the pig's or the bunny's switch
  turned off refused as two pets that can't have kids together, nothing made; under the pair's chain, kids in two
  presses (the male chosen first, then the female), each of the mother's breed with her breed file in its roster row
  (piglets, then kittens), her record as the mother and his as the father. (The file's species byte is not asked: the
  saved-pet world's catalog rows all have a cat's type, which a kid's header copies.) Each kid's genome against its
  parents, through the fixture the mating test uses (`tests/petz/native-carrier-genome-fixture.js`): on its mother's
  side her values but for the LnZ values the look may write there
  ([the litter's LnZ genes](../pets/breeding-and-litters.md#the-litters-lnz-genes)), on its father's side his for
  chromosomes 0 and 1 but for the genes she gives and hers for chromosome 2, no value outside 0 to 100 or -1 in
  chromosomes 0 and 1, no bit 6 of sprite gene 38 for the piglets, with genes that tell the parents apart in
  chromosome 2 and in chromosomes 0 and 1.
- With five Case slots (`native-case-slots.js`, as `PETZ_MAX_PETS=5`): Out in the room takes kids out through the
  Case command until the slots are full and puts the rest away. The game's own predicate (Pet +590) holds between
  a kid with its tree and each parent, in both directions, and not between a kid without a tree and its parents,
  nor between two litter mates with their trees.
- The kids' names, with the tool's list ([Names](../interface/tools-menu.md#how-a-kid-is-made)): five kids of the cat
  pair in two litters, then one more, each named from the list with a name that no pet had and no other kid got,
  in its roster row, its ancestry record and its file; the list fetched once, by the first press. The game's random
  stream, counted through the world's `nextRandom`, stands at each name's draw where the child factory left it, for
  every kid: the naming makes no draw of the game's. With a list whose every name a pet has, the kid keeps the
  factory's name. This shows no game draw between a kid's making and its name; that a press with the list makes
  exactly the draws of the same press without it is not compared.

On the production page, `tests/petz/check_browser_breed_tool.py --out DIRECTORY` builds a male and a female cat
with `tests/petz/build-test-pets.mjs`, takes one of them out in a game that allows four pets out and leaves the
other in the Case, and works the window with the pet that is out and the put-away one: three kids put away, then
four more with an age, one sex and a trimmed tree out in the room, where three fit. It requires the window's
sentences, every kid named from the tool's list, the kids' files in the browser's pet storage, the put-away kids in
the Case's list, the kids out with
the chosen age and sex, and a game that goes on. For the put-away parent it requires, after each press, that the
pet is still in the Case's list, that the room has no sprite beyond the pets that are out, and that its stored
file is the file from before. Then the window's Help button: it is at the right end of the Refresh row, adds no
height and leaves the window without a scroll bar; it opens the window's Help page, its title in the title band and
its text from the top, above the window, which stays open; the help's close box closes the help only, and the
window's title-bar X closes the window. It writes screenshots of the window and the help.

Seven browser checks used the Cheat Options window's Love and Make pregnant buttons to get a courtship or a real
pregnancy (`check_browser_case_search_shade`, `check_browser_cheat_options`, `check_browser_native_hart`,
`check_browser_native_newborn_petting`, `check_browser_native_pet_portrait`, `check_browser_native_pigs_bunnies`,
`check_browser_native_selected_litter`). They now ask the cheat service for the same actions
(`pair_cheat` in `tests/petz/native_application_context.py`). The checks that manage an existing litter open
[Tools > Breed... > Pregnancy](../interface/tools-menu.md#pregnancy) and select the expectant pet.
Where a check asserted that Make pregnant was disabled for an expectant pet, it now checks that the service
refuses the action.

Not covered: a kid taken out of a Case with more than two slots by the player's own click (the check's kids come
out through the tool, which sends the Case the same command), pigs and bunnies as parents, a put-away parent in a
room other than the Family Room, a failed write, and the window on a phone.
