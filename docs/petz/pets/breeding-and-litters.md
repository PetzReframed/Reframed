# Breeding, birth and litters

[Documentation](../../README.md) | [Pets](README.md)

Mating, pregnancy, birth and the family: sleep and nesting, the child copy, how offspring appearance and traits are mixed, the Hart, the birth announcement and the Nursery.

## Sleep, nesting and child-copy integration

Goal62 nesting (`544400..5445b9`, 441 bytes, table5be6b4) selects the existing
swat-sprite plan, Plan80 sleep-on-sprite, then Plan81 with nesting mode1. The
filter requires mode3, a live dependent child resolved from the mother's WORD4900,
and a sufficiently soft/warm first target. That ID is published by child delivery;
it is not a mate ID. An adult-pair fixture cannot establish this path.

Plan80 (`567cb0..5680b6`, 1,030 bytes, table5bef48) uses four automatic bytes
through `getNativeSleepOnSpritePlanStackBytes(4)`. Its phase-12 Pet `+26c` call
(`567eba`) routes to the goal target-type body. Goal86 ordinary sleep
(`54b2f0..54b933`, 1,603 bytes, table5be894) uses 380 automatic bytes through
`getNativeSleepGoalStackBytes(380)`, selects Plans34/53/80 and conditionally inserts
Goal88 sleepwalk. Its eight native exception scopes preserve temporary references,
argument pointer aliases, captured RNG and typed goal cleanup. Goal88 sleepwalk (`54bb50..54bf1b`, 971 bytes, table5be8bc) and Plan22
drop-zone (`558a10..558b9f`, 399 bytes, table5beac8) are also connected. Each uses
four automatic bytes. Sleepwalk retains its bounded target search, four live Shell
rectangle reads and shared RNG; drop-zone retains native held-target checks.

Goal12 CatNap (`538cf0..539d93`, 4,260 bytes, table `5be358`; filter `5389a0`)
is connected in `web/petz/native-goal-catnap.js`. It uses 456 automatic bytes
through `getNativeCatNapGoalStackBytes(456)`.
- **Status:** status 4 sets the manager's current goal to 5. Status 3 maps
  phases 1..8 through `539d94` to 3, 1, 6, 3, 6, end, 6 and 1; other phases
  advance by one. Each mapping then re-enters through manager `+c` and `+14`.
- **Status 0, setup:** allocates one borrowed candidate vector. Every scene
  query (`41b990`) and Case query (`4e0950` temporary, then `4c0c90` on Case
  `+3430`) appends to that vector. Only phase 2 resets its count. Searches are
  one-row adjective predicates on adjective 2 with value 2, 7 or 18, or the
  nest predicate `0==6`, `23>=75`, `8>=75`. Each result is chosen by Pet `+8e0`.
- **Phase 1:** when Biorhythm row 8 (`+160`) is at most `4db2b0`'s constant 30,
  the 2:2 scene search can pick phase 7. That needs a 90 percent roll, no
  dependent child and Pet `+4b0` accepting the target. Otherwise, with a shelf
  (Pet `+350`), the 2:2 Case search can pick phase 8 on a 45 percent roll. Still in
  phase 1, it searches the scene for 2:7, and for 2:18 when empty or on a 10
  percent roll. A target accepted by Pet `+33c` becomes plan 64.
- **Phase 2:** searches the Case: 2:7 when a shelf exists, then 2:18 when empty
  or on a 10 percent roll. A result becomes plan 96.
- **Phase 3:** searches the scene with the nest predicate (plan 13).
- **Phase 4:** searches only the Case with it (plan 96).
- **Phases 7 and 8:** plans 40 and 96.
- **Final switch (`539db4`):** writes the action and parameters. Phase 0 is
  plan 13 with action 36 and parameter 443, after pause `+3a0(-1, 666)`. Phase 5
  is plan 8, which retargets the plan to the goal target. Phase 6 is plan 53
  with action 455. The vector is then freed.
- **References:** sites calling `4032e0` unlink out of line, and `481e80`
  unlinks inline. Case temporaries retire through `4acbf0`.

Plan8 bounceOffShelf (`5543d0..554a52`, table `5beba8`, name `6510ac`) is connected in
`web/petz/native-plan-bounce-off-shelf.js`. Its jump table at `554a54` covers phases
56..64. Each Case temporary (`4e0950`) retires as a base link (`5a76ac`, unlinked
only while linked).
- **Entry:** sets `+6c` to Pet `+2e8(6) > 50`, then jumps to 56.
- **Phase 56:** fails off the shelf (Pet `+350`). Otherwise it resets locomotion
  and stores `+3d71=0`, `+3d78=-1`, `+3d72=1` and `+3d80` (46 when `+18c(1)` is
  1, else 57). It approaches the Case (`+6b8`) while the temporary is linked,
  then calls `+3bc`.
- **Phase 57:** tests ball 10 (`+e8`/`+f8`) against the Case rectangle inset by
  20, inclusive on the left/top. When inside with a heading magnitude above 75,
  it jumps to 60. Otherwise more than five attempts (`+40`) fail.
- **Phase 60:**
  - **Case:** moves the Case by the heading point at distance 25 (`490880`,
    Case `+298`) and plays Case sound `(rand>>2)%7+5` (`+2a4(out, id, 0, 100, 0, 0)`).
    The Case's `+2a4` is `AlpoSprite::PlaySoundIndex` (`4a8c90`). It hands
    `out` to `XSoundPlay` (`48c040`) as the result buffer and returns it: the
    20-byte sound handle is the last 20 bytes of the plan's own frame
    (`5546c5` `lea edx,[esp+0xc8]` under five pushed arguments; `0xb8` bytes of
    locals below four saved registers). The port registers 20 bytes of frame
    storage for the call and releases them after it.
  - **Goal 46 when Pet `+34c` is false:** scans `+384(1, 0, vector, 1, 0)`. The
    first non-null entry that wins a 90% roll and whose host casts to the Case is
    moved to the current Oberon area (`4cdec0`, index -1). It then gets `+298`
    with x and y each chosen by `490a00` from `490bc0(35,50)` and
    `490bc0(-50,-35)`, followed by `+274(pet)`. Every vector entry is destroyed
    through its slot 8 and the storage is freed. Canonical Enchanted and
    Haunted Boxes are eligible for this query and now receive their inherited
    `SetVelocity` (`4a89e0`) and no-op `SetUsed` callbacks. The port previously
    omitted both from this plan's two-slot gate. Real construction/property/
    query regressions cover the boundary; natural bounce selection and full
    browser scene transfer are not established by those tests. The bounded
    WORKER application follow-up passed the native condition with public Case
    size 1, but its actual recursive query contained no Case-hosted Box, so it
    stopped before goal insertion or phase execution. Catalog thumbnails are
    not live Case children: retrieval moves the actor through Case ownership
    into the current Area, while putting it away retires the actor. A public
    setup retaining an actual live Box in the Case Host remains unverified;
    see the Plan8 application follow-up in `testing.md`.
  - **Then:** `+84(2, 5)` and `+bc`. A heading in (0, 75) sets the `+1e0` fudger
    immediately to `490bc0(90,100)`; a heading in (-75, 0) uses
    `490bc0(-100,-90)`. Finally it calls `+6e0(62, 0, plan+14, plan+24, 1)`.
- **Phase 62:** returns to 56 on an 80% roll.
- **Phase 64:** calls `+8a8(goal target, null sprite, 1, 0)`, then manager
  `+54`.
- **Tail:** only plan ID 8 reaches it. A signed phase%4 of 2 sets status 5 and
  calls manager `+50`; 3 calls `+58`.

Only Goal 46 (`GoalInsanity`, `5415b0`) publishes Plan 8. Its first execution
takes plan 26 on a 5% roll (unless Pet `+930`). Otherwise, where Shell `+274`
is not 0, a dog always takes Plan 8 and a cat does on a 20% roll; the rest take
plan 68 (35%) or plan 41. Goal 46 is added at 99 by `EmotionFear` (a trait-13
roll), by `HandleCatnipped` reaction 6 and by one arm of the pet event
dispatch (a trait-13 roll with its independence test).

The port used to pass a JS stand-in as phase 60's sound handle. The Case's
sound body addresses that argument as memory, so the game stopped with "Native
runtime memory requires owned allocation" (raised in
`native-family-room-background-phases.js` `sound`, called from
`native-case-phases.js`) for every pet that reached phase 60, on both
runtimes; nothing after the sound call had run in the game before. With the
frame handle the phase completes: a cat with Goal 46 in the Family Room knocks
the Case, the Case plays one of its sounds 5..11, and the cat bounces again on
phase 62's 80% roll (see
[testing](../testing/goals-plans-and-states.md#bounce-off-shelf-plan)). Every other call of a `+2a4`
sound slot (about 125 in 77 modules) and every direct user of the shared sound
body already passes frame storage; this was the only stand-in.

Plan86 snubSprite (`569520..5698ab`, table `5befa8`) is connected in
`web/petz/native-plan-snub-sprite.js`. Goal 91 (GoalSnubSprite, `54ca50`) selects it
with the goal target in both plan references. A byte map at `5698d4` sends phases
0..20 to ten targets at `5698ac`; larger and negative phases use the tail. The
owner dispatch extends Plan29 followSprite with Pet `+3c8` (`4b7590`), `+4dc`
(`4fea20`, food preference) and `+548` (`528960`, opposite corner).
- **Status 0:** becomes 1, with no entry jump.
- **Phase 0:** `+3c8`, `+740`, `+3d68=32`, `+3d5c=+3e04/2` (signed), then
  `+6b8(target)`.
- **Phases 4 and 8:** `+6e0(304 or 306, 0, plan+14, plan+24, 1)`, then
  `+dc(1, target, 1, 2500, 0)`.
- **Phases 6, 10 and 14:** when the current goal is 23 and `+4dc` accepts the
  target, jump to 20. Phase 10 otherwise jumps to 16 when `(rand>>2)%100 < 50`.
  Phase 14 otherwise reads `+548` again and jumps to 12 if the corner changed.
- **Phase 12:** `+740`, then stores the `+548` corner in `plan+70/+74`, sets
  `+3d72=1` and `+3d80=7`, retargets the `+3dd8` reference, and calls
  `+6b4(corner)`.
- **Phase 20:** posts `+790(21, target, null sprite)`, then continues into phase
  16: `+8a8(goal target, null sprite, 1, 0)` and manager `+54`.
- **Tail:** only the saved plan ID reaches it. A signed phase%4 of 1 fails
  (`+58`) when `+358` accepts the target and the target's own `+260` is false.
  2 sets status 5 and calls `+50`; 3 calls `+58`.

Plan13 catNap (`555c40..556127`, table `5beb58`) is connected in
`web/petz/native-plan-cat-nap.js`. Its index map at `556160` sends phases 0..38 to 14
targets at `556128`. It uses 20 automatic bytes through
`getNativeCatNapPlanStackBytes(20)`: 16 for the tail's temporary sprite reference,
and 4 for the reused owner-argument slot that holds the saved plan ID.
- **Entry:** status 0 publishes 1 and jumps to `+28` unless it is -1.
- **Phase 0:** resets locomotion (`+740`), sets `+3d70` on a 10 percent roll, and
  approaches the target (`+6b8`).
- **Phases 1 and 5:** after `+40` reaches 8, retarget `plan+8` to the Empty
  sprite and jump to 8.
- **Phase 4:** attaches `+3b7c` to the target (`+3b8c` is 3, or -1 without one)
  and calls `+744`. It then sets the `+20c8` aim to 100 immediately, records ball
  27 in `+3cb0` and facing (`+374`) in `+3c80`, and turns (`+654(target, -1)`).
- **Actions:** phases 8, 12 and 36 request actions 441, 454 and `plan+2c`
  through `+6e0(action, 0, target, +24, 1)`. Phases 8 and 12 clear `+4c` first.
- **Phases 9 and 13:** jump to 20 when Pet `+33c` reports the target as held
  and Pet `+340` (`4b5f40`) returns someone other than the target.
- **Phases 16 and 38:** drop the goal target to Empty (`+8a8`), then complete
  through manager `+54`.
- **Phase 20:** detaches `+3b7c`, resets posture (`+84(2, 5)`, `+bc`) and
  requests action 510.
- **Other jumps:** phase 22 fails through manager `+58`, and phase 7 restarts
  at 0.
- **Tail** (only while the saved ID still matches):
  - At phase%4==1, it compares the target with a temporary Empty reference
    (`5b57ec`, retired as `5a76ac`). A non-Empty target for which Pet `+358`
    succeeds completes through `+58`.
  - Otherwise, below phase 8 with `+3c` at least 20, it releases the target and
    jumps to 8.
  - Remainders 2 and 3 finish (status 5, `+50`) or fail (`+58`).
- **Owner virtuals:** dispatch shares Plan80's chain and adds Pet `+340` through
  the sprite-holder query.

`native-genome-copy.js` reconstructs the 448-byte copy constructor and three
300-byte chromosome-clone bodies. Six independent chromosome owners retain the
original allele-copy rules; native constructor failures release vector storage
without claiming ownership of already-published clones. `native-ancestry-copy.js`
reconstructs the 281-byte shallow constructor and 261-byte recursive clone,
including independent strings, unsigned generation comparison and original
failure ownership. Child-factory composition and complete birth persistence
remain unverified.

Goal16 circleTogether (`53ad80..53ae0c`, 140 bytes) and Plan17
(`556f00..55728b`, 907 bytes, 332 automatic bytes) preserve reciprocal goal
ownership, inclusive duration selection, both original random draws before the
final movement-speed overwrite, repetition limits and partner synchronization.
Regressions and complete source and unwind checks cover the
path, including the reloaded reference detach and the distinct
normal/EH cleanup table stores. The original manager-owned scenario passes 200
updates per pet, creates the reciprocal Goal16/Plan17, and verifies both owners
move through phase1 before phase5/action471. It then completes compatible
save/readback and teardown. Only the initial request is
selected; the test does not establish natural relationship changes.

The child factory (`57eb70..57f186`, 1,558 bytes) supplies the shared lifecycle
default through `native-pet-child-factory.js`, using 1,620 automatic bytes. It
composes the actual genome, ancestry and LnZ copiers, download construction,
identity, registry and reference services. Explicit lifecycle callbacks retain
precedence. LnZ assignment has original test male cat text/descriptor coverage and
owned-library/vector failure tests; its stream copy uses one captured native
write call. The discarded ancestry allocation is corrected as recorded in
[original bugs](bugs/original/child-creation-leaks-an-ancestry-copy.md).

A read-only inventory of the five installed adopted saves finds no pregnancy
flag or offspring records. Genuine birth/nesting acceptance therefore still
requires the native pregnancy-creation path and pregnancy deserialization.
Component factory tests do not establish a complete birth session.

Saved-child restoration (`4d1590..4d1a42`, 1,202 bytes) is connected through
`native-pet-child-restoration.js` and the shared lifecycle default. Its 84-byte
automatic frame retains roster GUID searches, duplicate-index tracking, loaded
PetInfo replacement, dependent IDs, the age12 cutoff, scene placement, save and
notification behavior. When a child reaches age 12, restoration also retires the
temporary child sprite with Pet `+6c(1)` alongside the parent, and `4d1270`
requests the Nursery only when dependent young remain with the parent (a
[fix](bugs/original/grown-litter-called-in-another-room-goes-to-an-empty-nursery.md)
of the original). Six exception states preserve the original cleanup
receiver, including its reuse after a preceding dependent child. Seven component
tests and two complete source/unwind checks cover these ownership paths. A
complete original mother/child restoration session remains unverified.

Birth (`4d1270` phase 1 → `4d1390` → `57eb70`) is verified from an original
restored pregnancy. Saved unborn LnZ slots read by `4db94c` keep their raw
allocation identity, so the factory and cleanup project them through the LnZ
object view before `4c7450` copies them. Newborns keep `PetzInfo.flag5bbb2`.
PetSprite destruction (`4d0220`) and save-all (`4da0f0`) therefore skip their
own files, and the mother's writer embeds them through `5bc10+i*16`.
Delivery sets each child's `field4902` to the mother's ID. With `flag3b68`
set, the destruction prelude deletes the pet with that ID first, so
retiring a newborn retires and saves its mother. Nursery transfer restore
departs (virtual `0x6c`) pets without children and without `flag5bbb2`; the
port also keeps a mother whose delivery is pending (`+4bd0` 1, a
[fix](bugs/original/litter-due-in-a-room-goes-to-an-empty-nursery.md) of the original). Registry
appends can reallocate descriptor rows; holders must reacquire them by index.
The recursive offspring branch at `4dbd3a..4dbe80` reads such a family file.
`native-petz-info-tail-reading.js` constructs each child PetzInfo and reads it
through the full `4db7d0` composition, now exported from
`native-petz-info-reading.js`. It then links the child into slot
`5bc04+i*16` through a local `5a79ec` reference. The count is re-read on
each pass, and exception states `0xc/0xd/0xe` keep the original cleanup. The ancestry
clone copies the conception GUID into each newborn. Registry loading's duplicate
repair is expected to regenerate a shared GUID, and the readback test asserts
that the registered offspring GUIDs are distinct.

Genome reproduction (`4bd3e0..4bd692`, 690 bytes; `4bca20..4bcbf9`, 473 bytes)
is supplied by `native-genome-reproduction.js`. Gamete construction uses a
20-byte automatic frame and the native random sequence. Seven regressions and
two complete source checks include actual saved female-cat and male-cat genomes,
12 original random draws, a deep combined genotype, unchanged source saves and
cleanup returning to the starting allocation count. This does not create
pregnancy records or establish offspring appearance or delivery.

The original saved male dog (Scottie) sleepwalk scenario completes 200 ordinary updates per
pet through actions451/450/452, compatible save/readback and teardown.
Its failed re-admission/retry check also
uses the verified Scottie deletion thunk; eleven admission regressions and two
source checks cover that cleanup. This scenario does not reach Plans64/22.

## Offspring appearance components

`native-lnz-appearance-inheritance.js` reconstructs parent gathering4c7ca0,
recombination4c7f30 and mutation4c80f0 with their native vector ownership, captured
random draws, temporary arguments and failure cleanup. The original gatherer
skips only a duplicate at index0; duplicates at later indices remain preserved.
The selector/loading modules supply original ranges, value combination, clamping,
nearest body-size selection, deep LnZ-vector growth and raw_ filename fallback.
The palette partition cache starts at the original -1 and resolves to43.
These components have original-source checks; they do not
establish a complete offspring appearance or birth workflow.

`native-phenotype-ancestors.js` supplies the 28-byte XPhenotype AncestorList and
its intrusive owning references, distinct from saved genealogical ancestry.
The constructor, list destructor, reference assignment and reference destructor
preserve zero-length vector ownership, live reference counts, old-owner disposal,
captured row traversal and native exception scopes. Ten Node regressions and
two complete source/unwind checks cover balanced sharing, replacement, cleanup
failures, live release-table changes and exception-state publication. The enclosing
DoLnzMate489f40 is connected to the recovered outer appearance routine.
The recovered XSex::MixTraits4899c0 coordinator and its spot-generation
children are connected. Selected original-resource composition is verified below.

The pregnancy coordinator `native-pet-mating.js` reconstructs the complete
`57f1b0..57f76f` body with native exception cleanup, asynchronous save continuation
and rollback on a false save result. It uses actual gamete/genome, standalone
three-LnZ construction, ancestry parent adoption and history services. Its
72-byte automatic frame retains incoming argument aliases across the save.
Fourteen focused tests include the actual save generator's watcher continuation
and nested failure cleanup. They do not establish a normal gameplay mating event.

Its default reaches `native-lnz-offspring-appearance.js` (`4c7a30..4c7c9a`, 618
bytes, 140 automatic/argument bytes). Descriptor construction (`4c8260..4c8729`,
1,225 bytes) retains parent gathering, original breed classification, generated
paths, owned strings and twelve exception states. Its 604-byte frame includes
live context storage; filename extraction uses 264 bytes. The outer routine
uses the recovered DoLnzMate and XSex trait coordinators with all appearance
children connected by default.

XPhenotype construction (`48a2c0..48a3b5`, 245 bytes) leaves its first 25 scalar
words untouched and owns an AncestorList through its embedded reference. The
411-byte adult-to-kitten conversion and 174-byte filename helper use a 276-byte
frame and retain native integer overflow before size division. BallzQuick
composes the original 343-byte quick and 224-byte base constructors with existing
header, library, LnZ and base-ball-size services. An original test male cat check reads
all 67 BHD balls into an independent quick owner in shared interior storage,
then returns to its exact allocation/stack baseline.

## The litter's LnZ genes

**Options > Mutation Options** ([its window](../interface/options-windows.md#mutation-options)) sets the chance of
each mutation below in whole percent, from 0 to 100: genes 12 to 17, 19 and 20 (10 each, the original's), the eye
shade (20, the original's) and odd eyes (1, the port's own). The chances apply to natural litters and to Tools > Breed,
whenever offspring appearance is generated, and the game reads them through `mutationRate`
([native-mutation-rates.js](../../../web/petz/native-mutation-rates.js)). A mutation that happens can still pick the
value a parent has. The eye shade is the colour selection's own mutation (`4768c0`,
[native-lnz-appearance-selection.js](../../../web/petz/native-lnz-appearance-selection.js)): with its chance, the chosen
eye colour (gene 12) moves by a draw from -5 to 5 places in the eye colour list, kept within 0 to 92. A draw of 0, or a
sum of exactly 0, leaves it as it is.

With the default settings, Reframed adds a rare heterochromia mutation to normal offspring appearance.
When the selected parent's juvenile and adult eyes are both matching pairs,
and normal mixing produces matching eyes, each offspring has a 1% chance (Odd Eyes
in Mutation Options) to receive a different colour in one eye. The side and new colour stay the same
in both age phases. The other eye keeps its normal inherited or mutated colour.
The new colour comes from the game's eye-colour palette and differs from the
unchanged eye in both phases.

Existing odd-eyed pairs remain inherited from the parent chosen by the eye
trait. Custom breed appearance overrides are unchanged. The mutation uses
ordinary saved iris-outline colours, so it survives save/reload and can be
inherited in later generations without changing the pet file format. It does
not recolour iris fill, paint or textures. The implementation is in
[native-eye-pair-inheritance.js](../../../web/petz/native-eye-pair-inheritance.js).
Focused [inheritance tests](../../../tests/petz/native-eye-pair-inheritance.test.mjs)
cover cats and dogs, both eye sides, unchanged parents and native save/parser
round trips into a descendant. Browser breeding acceptance for the random
mutation remains unrun.

The offspring look `4c7a30` reads the litter's chromosome 2 (the LnZ genes) from both sides of the genome the pregnant
pet keeps (PetzInfo `+5bb90`). For each child its mutation `4c80f0`
([native-lnz-appearance-inheritance.js](../../../web/petz/native-lnz-appearance-inheritance.js) `mutate`) takes each
of genes 12 to 17, 19 and 20 with 10 in 100 (the original's chance, which Mutation Options can change for each gene)
and writes a value of that gene's range
([native-lnz-appearance-selection.js](../../../web/petz/native-lnz-appearance-selection.js)) into the maternal
chromosome 2 of that genome itself. Gene 12 is the eye colour (0 to 92) and 13 the eyelid colour (a palette choice, 0
to 17). Genes 14 to 17 run from 0 to 9, and 19 and 20 from 0 to 100. So the litter's genome, and the genome of each
young born of it, may hold on the mother's side an LnZ value that neither of her two copies has. The paternal side is
not written. This is the original's way for every litter, and the tests that compare a litter with its parents allow
those values on the mother's side
([native-carrier-genome-fixture.js](../../../tests/petz/native-carrier-genome-fixture.js)). Gene 0 is read by none of
these routines: gather, recombine, the mutation and BodyDef begin at gene 2, which is why the port's Mixed looks keeps a
look there ([Mixed looks](affinity.md#mixed-looks)).

**Change eyelid genes** adapts PetzA's Petz 4 setting. Gene 13 stores a palette
slot. With the setting on, slots 5 and 11 represent colours 115 and 45.
With it off, they represent 30 and 91. Both [assigning a gene from a colour](../../../web/petz/native-genome-phenotypes.js)
and [reading the inherited colour](../../../web/petz/native-phenotype-mix-helpers.js)
use the current table. This includes genes already carried by a parent.
Changing the setting leaves saved genes, existing eyelid artwork and iris colours alone.

## Offspring mixing coordinator and cleanup

DoLnzMate489f40..48a2b1 preserves the complete 881-byte coordinator and its
22 exception states. The 0x1ed18-byte automatic frame contains 0x1ed08 local
bytes and four live incoming arguments. Actual phenotype, ancestor, kitten,
BallzQuick and LnZ services construct and retire both adult and kitten passes.
The 241-byte XSex destructor and distinct 434-byte Quick exception destructor
retain their original cleanup captures. Verified LnZ reference table5aa4ac
routes shared intrusive links through normal and exceptional retirement.
Seven coordinator and ten Quick tests include actual LnZ-to-Quick references.
The XSex::MixTraits default composes the reviewed appearance children.
Selected original-resource composition is verified below; natural offspring
generation remains unverified.

The bounded phenotype helpers preserve base-row copies, scalar palette lookup,
tongue-size lookup, byte-sized texture flags, eye/eyelid stores and SetValid.
The captured XSex+c route calls the complete 887-byte reset, including its
225-byte triple-vector resize and existing section, clothing and fur owners.
Reset automatic storage uses eight or sixteen bytes. Sixteen combined tests
cover retained capacities, allocation failures, live captures and override
precedence; five source checks cover helpers and reset. Geometry, texture, fur and paint children are connected below; complete
offspring generation still requires natural workflow validation.

## Appearance geometry and clothing inheritance

The connected XSex helpers include CheckBaseOffset487930 (388 bytes),
CheckExtraOffset4873c0 (1,167 bytes), CleanGeometry4899a0 and its eye-size,
body-category and index-mapping children. Base and extra-offset routines use
40-byte and 68-byte automatic frames, including live argument aliases. Added
geometry retains signed WORD differences, wrapping integer products, truncating
division, native append order and current-frame acquisition/release. Independent
review and tests cover callback mutation of saved offsets and partial failure.

MixTongueColor488b90 preserves its complete 398-byte body and 12-byte frame.
It selects the last matching source tongue color and first matching texture
index, copies texture flags as one byte, and applies the original source-counted
loop over destination lines. MixClothingAdjustment487d50 and its trait matcher
preserve 214 and 82 bytes plus the complete 37-byte jump table. Its 20-byte frame
retains argument aliases; actual 432-byte adjustment storage initializes only
the original byte and DWORD fields, preserving padding. Forward six-DWORD copies
retain overlap behavior. Ball/line, texture, fur and paint children are connected through the captured
XSex virtual table. Complete offspring generation remains unverified.

## Ball, line, texture, fur and paint inheritance

CopyBall486dd0 preserves the complete 836-byte body, its 40-byte automatic frame
and TextureInfo exception ownership. CopyLinez487180 preserves all 568 bytes,
including the out-of-line tail, with a 32-byte frame and owned source/index pair
storage. Ball-size and outline helpers preserve 172 and 190 bytes; fur-area
lookup preserves the complete 57-byte body. Texture lookup488080/488230 uses
24/20-byte frames, original path/field comparisons, counted texture owners and
native error publication. Default calls compose these actual children.

MixGeometry487e30 and MixWhiskers487fd0 preserve 413 and 173 bytes with 12/8-byte
frames. Geometry includes clothing adjustment and line/ball copying. Whiskers
retain the original source-to-destination displacement and live pointer reloads.

MixFur488670, SetBallTextureAndColor488470 and MixFurColors488a60 preserve
473/498/295 bytes with 8/16/12-byte frames. They retain source-row mappings,
fur-mark gates, palette shades, special color244 handling, signed line-width
averaging and ordered validity/paint calls. Paint-group mixing488850 and
AddPaintBall488e30 preserve 325/280 bytes; the two 94-byte group selectors call
the same recovered helpers. Paint storage uses original 144-byte records and
361/124/179-byte reserve/construct/assign bodies. Publication order, padding,
overlap and partial allocation failure are covered. Paint automatic frames are
12/24/16 bytes. These are component and composition guarantees, not evidence of
a naturally generated offspring.

## Trait coordination and spot selection

MixTraits4899c0 preserves its complete 1,330-byte body, twelve-handler table and
22-byte dispatch map. Its 64-byte frame retains 60 local bytes and the live
incoming selector. Actual ancestor assignment, LnZ copy, range and palette
selection compose geometry, fur, paint, tongue, eye and eyelid children.
DoLnzMate uses this default for both passes while retaining explicit overrides.
Native failures release the coordinator frame and unwind constructed owners;
missing host dependencies retain diagnostic state. The coordinator draws no RNG.

Startup selects x87 53-bit significand precision. An isolated x87 probe matches
440 signed-DWORD numerical cases against the translated ratio/subtract/multiply
sequence; dedicated tests cover half-away rounding, adjacent boundaries and
clamping. This is bounded numerical evidence, not an exhaustive FPU-state audit.

MixSpot488d70 preserves the 103-byte ancestor selector, skips null fur and avoids
reprocessing the same ancestor address. The complete 2,163-byte DoMixSpot child is connected with its 224-byte frame,
three temporary vectors, four unwind states and original shared-RNG reseeding.
Color-area preservation, scalar palette helpers and vector operations have
complete-source coverage. Null allocation publishes native error1 and unwinds
completed owners; zero-sized requests retain the original one-byte allocation.
Real default composition tests cover nonempty individual and grouped colors
and paint without virtual overrides.

## Original-resource adult and kitten appearance composition

The selected test male cat fixture runs DoLnzMate against a deep copy of one actual
original adult LnZ ancestor and the live original Quick source. Both adult and
kitten outputs contain 67 base and 25 added balls. All 92 ball texture indices
are valid; texture vectors and resource libraries have independent ownership.
The source's bytes remain unchanged and retirement restores exact heap and
stack baselines. The enclosing fixture also completes compatible save/readback
and teardown.

Raw ancestor addresses are projected into typed LnZ views only at semantic LnZ
consumers. Base and interior addresses retain the same native pointer identity;
provenance comparisons use that identity rather than JavaScript view identity.
Geometry source predicates accept the verified original LnZ table's slot4;
other virtuals still require their verified table. Raw-publication regressions
cover texture, fur, offsets, clothing, tongue, whiskers and spot paths.

This fixture selects one ancestor directly. It does not establish crossbreeding,
a natural mating event, pregnancy persistence or birth. The mating entry path
and its pending-save continuation are described below; application-level
conception and lifecycle acceptance remain separate checks.

## Mating entry and save continuation

Goal56's candidate wrapper (`543020`) rejects pregnant pets through the
PetzInfo pregnancy Genome pointer `+5bb90`. Restored PetzInfo represents that
absent pointer as `null`. The port previously compared it only against `0`,
which rejected every non-pregnant pet, so natural runs never evaluated Mate.
Both spellings of the null pointer pass, which matches native behavior.
The wrapper's cursor gate rejects once cursor `+3cbc` exceeds 12,000. That
counter rose by one per update in the natural run.

Goal56 (`5431b0..54321b`, 107 bytes) selects Plan52 and assigns complementary
roles when its peer already owns the same goal. Plan52 (`55f9f0..5603d0`,
2,528 bytes, 32 handlers and 76 phase entries) coordinates the pair and enters
State72 through Pet+670 (`4f3fe0..4f4057`, 119 bytes). Its reciprocal temporary
goal retains native reference ownership and exception cleanup. Pet+8f4
(`57e050..57e0f0`, 160 bytes) computes a position through the existing animation
snapshot, update and restore calls; it is not the conception call.

State72 (`529c90..52a000`, 880 bytes) calls the mating consumer at `57f1b0`.
Its 812-byte automatic/argument view preserves the 796 local bytes, incoming
actor, live enter/exit arguments and overlapping sound/point storage. On
successful conception it subtracts the original trait values, plays the cursor
sound, captures names and positions, and displays the Hart announcement. The
Hart body (`4e8c00..4e8ded`, 493 bytes) uses the existing singleton and `HartA`
filmstrip. It retains forward string-copy order, the signed 16-bit frame gate
and the original combined-name shortening rule.

Once shown, the Hart stays in the scene, so scene candidate queries also visit
it. Its `+68` and `+18c` are the shared Alpo bodies (`420c90` and `4206c0`), and
the pet social-object query answers them like footprints. Before that routing, the
first query after a natural conception stopped on the Hart.

The Hart announcement draws through Sprite_Hart `+74` (`4e8e20..4e913e`), in
`web/petz/native-hart-drawing.js`. Actor drawing selects it by the Hart root table
(`5bb3d8`). Every other drawing slot (`+28`, `+2c`, `+38`, `+50`, `+70`, `+120`,
`+1f4`, `+1f8`) is the shared Alpo body that footprints also use.
- **Base draw:** first the inherited Alpo draw (`4ac7e0`).
- **Names:** once the `HartA` filmstrip stack has played to its end (`+114`:
  `+90 ≤ +98`), it prints `"%s and %s"` from the parent names at `+3c80` and
  `+3d80`, then `"%s"` from the offspring label at `+3e80`. For each line it:
  - measures the text at size 3 through `4405d0`;
  - remeasures at size 2 when the line is wider than the live `+28` rectangle;
  - centres the text on that rectangle (`439320` centre, `42ae80` point
    subtraction, `42c510` rectangle offset) and takes the rectangle's right edge;
  - draws it through `440040` in colour 0xf5 with no background.

  The first line is raised by 60.
- **Button frame:** when the counter at `+3c7c` is clear, it blits the named
  button frame (`global64ad1c`, `ButtA` by default) plus the WORD at `+3c74` into
  `+3c60` through `435540` with mode 0xfd.
- **Raw fields:** `+3c74` and `+3c7c` lie past the Alpo projection, so both the
  mating show (`4e8c95`) and the draw access them in the raw allocation.
- **Lifetime:** the Hart is the global singleton (`66ac48`). The mating show
  (`4e8c00`) sets its counter `+3c7c` to 100, and RunUpdate (`4e8a80`) counts it
  down by one each update. Once it is clear the button frame shows, and a click
  on the button or Enter moves the Hart to the Crib (see
  [The Hart's world update](#the-harts-world-update)).

The runtime exposes generator task counterparts through state transitions,
Plan52, goal updates, pet updates, canonical breed dispatch, scene traversal and
Area/Family Room/Adoption updates. A pending durable save retains the original
caller stack: no caller is replayed, no later actor is advanced and no collision
or frame publication occurs until that save resumes. Ordinary synchronous
entry points remain available; reaching a pending platform intent there exposes
an owned continuation through the existing diagnostic contract. Legacy
synchronous action and input leaves are not thereby made generally resumable.

Composed tests run the actual goal-manager plan update, Plan52 registry entry,
state transition, State72 and mating consumer. They hold three native automatic
frames while the controlled save is pending, advance the plan from phase44 to45
only after success, and unwind all three frames on a native failure. Separate
world and area tests verify deferred later actors, media, notices, RNG and frame
publication. Appearance generation, sound, Hart display and durable storage are
controlled boundaries in the composed test; this does not establish an
original-resource pregnancy or natural mating outcome.

Behavior Options > Affinity Goals (port addition, off to begin with) can let two pets of one sex choose Mate and have a
litter (the pet that started the scene carries it), two pets of two kinds court, choose Mate and have a litter, and a
pregnant female with fewer than four unborn young mate with other males so one litter has young from different fathers. A
male that carries a litter goes through the birth and the family as a female does in the port only: the original game
never delivers his pregnancy ([Affinity Goals](affinity.md#the-rules)). Every pair of two kinds has a litter rule,
which gives a litter of the carrier's kind: the carrier gives the LnZ genes (chromosome 2) of both sides and the genes
started by kind, the other parent the rest of one side's chromosomes 0 and 1
([A litter of two kinds](affinity.md#a-litter-of-two-kinds)). With the Mixed looks rule too the carrier gives only the
LnZ genes that choose a breed, so the other parent keeps his size, colours, spots and lengths on his side, and
DoLnzMate's finish lays his colours, outline colours, textures and spots on the young's coat part by part, with his
proportions and tail sizes of those parts within the ranges the young's kind's stock breeds have. His colours by part
are kept in chromosome 2's gene 0, which nothing else reads, and later litters show them while the rule is in effect
([Mixed looks](affinity.md#mixed-looks)). A dog and a pig, who share the dog's skeleton, keep both parents' breeds in
chromosome 2 instead, so MixTraits takes each part from either kind's file, while CalculatePrimaryBreed keeps the
young's own breed of its carrier's kind. Every other litter of a carrier of the dog kind keeps its breed genes to the
carrier's kind ([Dogz with Pigz: parts of both](affinity.md#dogz-with-pigz-parts-of-both)).

## The Hart's world update

Once shown, the Hart stands in the current Area, and every world update visits
its Host (`5bb3a4`) like any sprite's. `web/petz/native-hart-update.js` ports the
three phases, and the shared world routing sends the Hart Host to it.

| Host slot | Body |
| --- | --- |
| `+0` | Sprite_Hart::RunClicks `4e8740` |
| `+4` | AlpoSprite::RunAlways `4a7500`, the shared history phase |
| `+8` | Sprite_Hart::RunUpdate `4e8a80` |

The Hart's fields are the button rectangle `+3c60`, the press state `+3c70`,
the button frame offset `+3c74`, the "left while pressed" byte `+3c78` and the
counter `+3c7c`.

- **RunUpdate:** first the base AlpoSprite update (`4a7670`). While the counter
  is set, it counts down by one, and on reaching 85 the cursor (`4ba5a0`) plays
  event sound 17 through its `+2a8` (PlayFoleySound `4a8ce0`). Once the counter
  is clear, it dirties the button rectangle through `+48` (`4207b0`) every
  update. Each update ends with `+1f8` (`4a7f70`): the HartA filmstrip steps,
  and the Hart's FixRects (`4e8b20`) moves the button with the frame.
- **RunClicks:** first the base Alpo input (`4a7070`).
  - While the user holds a sprite (`66a088`), or another sprite is under the
    user (`66a098`), a pressed button is released.
  - With the mouse over the Hart, the Hart takes `66a098`.
  - The button answers only once the counter is clear. A press on it sets the
    cursor shape 10 and pushes the frame down. Leaving the button while the
    mouse is down raises the frame again, and coming back pushes it down.
  - A release on the button, or Enter (`NonTestingKeyIsPressed(VK_RETURN)`
    `441800`, only while the game window has the foreground), moves the Hart to
    the Crib (`4ced30`, `4cdf00`).
- **The pets:** while the Hart stays in the current Area, both parents stay in
  StateMate. Once it has left, StateMate ends their mate goal (manager `+5c`
  with 3).

The production Application also answers GetWindowThreadProcessId: every
window belongs to the Application thread, as GetCurrentThreadId reports. This
makes `441800` work for Enter here, and also for the Red Toy Car's arrow keys,
which use the same body.

Tests (see [Hart world update](../testing/breeding-and-family.md#hart-world-update)):

- `tests/petz/native-hart-update.test.mjs` runs the phases on a real Hart: the
  countdown and its sound, the button press, drag-out and release, Enter, and
  the reset while the user holds a sprite.
- `tests/petz/native-hart-update-original.test.mjs` uses the built test cat pair in
  the Family Room. The pets are made a couple with Love, the Hart is shown as
  StateMate shows it, and the world runs for 400 updates. With
  `PETZ_HART_UPDATE=1` the pair conceives on its own instead.
- `tests/petz/test_native_hart_update.py` (needs `PETZ_GAME_DIR`) pins the Host and
  root slots, the bodies and their calls.
- `tests/petz/check_browser_native_hart.py` is the browser check.

## Birth lifecycle host bindings

The shared-actor lifecycle uses recovered defaults for scene-reference
assignment, adopted-pet and child indices, trait subtraction and child
positioning. Scene traversal reads Oberon's real 16-byte reference rows and
native ANSI name/translation storage. Raw-first base and interior Area pointers
retain their native address while a narrow view exposes the Area reference ABI;
assignment uses the Area virtual-base adjustment, not a sprite reference offset.

These bindings compose the existing child factory and restoration bodies.
Component tests cover pending Nursery assignment, current/pending address
identity, trait receivers, child placement and explicit host overrides. Complete
pregnancy persistence, birth admission and saved-family restoration still need
original-resource and application acceptance coverage.

## Birth announcement and public family storage

The Application dispatches the original birth notice through `4129f0` and
procedure `411a30`. The command retains its 32-byte frame and fonts across
modal input; the procedure retains its 0x984-byte frame and original background,
portraits, four name buffers and owner validation. Native naming updates the
registry descriptor, Ancestry and adoption text before fonts and temporary
query owners are released.

The game darkens its whole picture through the renderer's brightness (`+b8`),
which only the Area day/night backdrop fade (`4ad7c0..4ad9d7`,
`native-area-media-transition.js`) changes: it steps the Area's level (`+9cc`)
down to 0, switches the backdrop, and steps it back up to 1. Each frame
publication (`48e350`, `native-world-frame-publication.js`) applies the level
to the finished picture through `43e770` (`native-surface-brightness.js`): the
nearest of nine levels (0, 0.12, 0.25, 0.37, 0.5, 0.62, 0.75, 0.87, 1) as a
byte shift transform (for example 0.37 is `v>>3 + v>>2`). The Case, the tips
and every sprite darken with it. The Certificate of Birth is often shown during
such a fade, when the mother is taken to the Nursery. It opens over a dark
Nursery, and the fade keeps going behind it, as in the original: `4129f0` runs
from HandleShlRequests, outside `402f30`. The port's suitcase search (a port
addition, see [Suitcase toys](../interface/rehoming-and-sharing.md#suitcase-toys)) receives the applied
level with the same frame, right after `43e770`, and shows it with an SVG table
filter carrying the same byte transform, so its pixels match the game's
exactly.

Public Save pets follows the original dependent-child exclusion: newborns stay
embedded in their mother's file. Main and worker browser checks deliver two
kittens, enter their names through dialog 188, travel to the Nursery, save one
172,634-byte family file and restore all three pets from exact durable bytes
on a fresh page. At least 20 further world updates complete. Identity checks
allow only the original sibling-GUID repair and ancestry-sex synchronization.
Original parent files remain unchanged.

Independence notice `0x864` uses command `411770` and procedure `4112f0`.
Dialog 186 announces growing up; dialog 187 requests a replacement when a
case-insensitive name collision exists. The command retains its automatic
frame across modal input and native save acknowledgement. The browser
adapter preserves the original unconditional Static-control procedure reset
on the ordinary dialog's OK path, verified separately against Windows.

Main and worker browser runs continue the selected family through four daily
launches to age 12, acknowledge dialog 186, admit the independent kittens
through the Case and commit separate files. A fresh page verifies exact
bytes, content identity and timestamps, then re-admits one kitten for at least
20 ordinary updates with no mother link. Dialog 187 remains covered by
component and source tests. Mixed-breed Case labels use the original lazily
loaded 50-byte static cache. See
[public family tests](../testing/breeding-and-family.md#public-browser-birth-and-family-storage) for
fixture scope and commands.

## Pregnancy save owners and teardown

The saved-PetzInfo reader restores the unborn-data branch at
`4db94c..4dba8e` (322 bytes): the saved offspring count, unborn genome, each
LnZ aggregate, ancestry, conception time and pregnancy byte. Constructor-failure
cleanup retains the original three exception stages. Once an owner is
published, a later read failure leaves it attached to PetzInfo for teardown.
The aggregate writer accepts canonical raw base/interior addresses through a
narrow typed view, without changing the serialized layout.

A selected original-data payload round-trips through the full PetzInfo reader
and writer with identical bytes and checksum. Deletion returns the native heap
and stack to their baseline. This required correcting the original destructor's
unreachable, incorrectly addressed unborn-appearance cleanup; the source,
correction and regressions are recorded in
[its bug page](bugs/original/pregnant-pet-teardown-leaks-unborn-appearances.md).
Natural conception, application pregnancy persistence and born-child restoration
remain separate acceptance requirements.

## Family-session Nursery props and Enchanted Box

The Nursery's window and mobile props (`Area/Nursery.env`, tables `0x4650` and
`0x49c4`) and the Enchanted Box (`Toyz/Enchanted Box.toy`, root `0x65a8`)
import most of their virtual slots from the same executable exports as the
Family Room toys. Against the Blue Dog Brush, the Box differs in 15 of 187
slots and the Nursery props in 19, so the shared Alpo bodies are routed for
these tables in the existing dispatchers:

- Social target adjectives (`+18c`, `AlpoSprite::GetAdjValue` `4206c0`),
  holder queries (`+21c`, `GetGrabbing` `420960`), frame centres (`+34`) and
  goal target types. The Nursery props answer `+188` locally with `0xd1`
  and `+20` with 0; the Box answers `ToySprite::GetClassID` and
  `GetIsToyz`.
- Case avoidance (`run` in the locomotion case): `+298` is the shared Alpo
  velocity body for both. `+274` is `AlpoSprite::SetUsed` (`4a88f0`, export
  6290) for the Nursery props, while the Box's own `+274` (`10002300`) is a
  bare `RET 4`.
- Pet update's target-adjective read uses the social-object dispatcher
  for every sprite, not only the brush.
- Ballz drawing forwards Pet `+70` to the pet drawing body for breed tables.

The Box's own goal descriptor `+c` (`MusicBox_behavior`, `2610..2a39`) is the
candidate filter in `web/petz/native-enchanted-box-goal-filter.js`. It applies the
marker, infant and child gates, mode 0, the shell `+30` gate and Pet
readiness. The first target must not be a type 4 or 5 sprite, must have
adjective 2 equal to 17 and must pass Pet `+35c`, `+7f0` and `!+7f4`. The second
target must be Empty, which is reassigned, or the cursor. The priority output
is `0x62` for priorities 4, 5, 6, 13, 20 and 21, otherwise `0x19`. A goal found
in the history (`GoalManager::GetGoalFromHistory`) within the last 30 seconds is
refused on a 95% roll. Otherwise the result is
`1000 + MatchAttitude(DataValue(100,100)) / 3`. Evidence:
`tests/petz/native-enchanted-box-goal-filter.test.mjs` and
`tests/petz/test_native_enchanted_box_goal_filter.py`.

These descriptors are the Music Box's behaviour. Only the Music Box sets
adjective 2 = 17, so the Enchanted Box's own registrations can only ever send
a pet to a Music Box. Its goal execute, plan and state bodies (`2a40`, `2c50`,
`3520`, `3a20`, `3b20`, `3d60`) are byte-identical to the Music Box's,
0xd0 bytes higher there, apart from the plan's jump table encoding. Both
modules' descriptors therefore run
[`native-music-box-behavior.js`](../../../web/petz/native-music-box-behavior.js).
See [the Music Box in the port](../world/toys-in-the-port.md#the-music-box-in-the-port).

## Bugs

- [Phone certificates and the heart announcement could be cut off](bugs/port/phone-certificates.md)

- [Manually edited odd eyes lose their pair during inheritance](bugs/original/odd-eyes-lose-their-pair-in-inheritance.md) (original game): Inheritance copies one iris colour to both eyes, so edited odd eyes are not inherited as a pair.
- [A litter that becomes due in the room goes to an empty Nursery](bugs/original/litter-due-in-a-room-goes-to-an-empty-nursery.md) (original game): A litter that falls due while the mother is out leads to an empty Nursery.
- [A grown litter called in another room goes to an empty Nursery](bugs/original/grown-litter-called-in-another-room-goes-to-an-empty-nursery.md) (original game): Calling a parent out in another room when its young have grown up still switches to an empty Nursery.
- [Automatic nesting and put-to-bed searches use an empty candidate list](bugs/original/nesting-and-put-to-bed-search-an-empty-list.md) (original game): The nesting and put-to-bed filters pass an empty candidate list, so automatic searches fail.
- [Child creation discards an allocated ancestry copy](bugs/original/child-creation-leaks-an-ancestry-copy.md) (original game): Every new child leaks a discarded 52-byte ancestry copy.
- [Pregnant PetzInfo teardown leaks unborn appearance owners](bugs/original/pregnant-pet-teardown-leaks-unborn-appearances.md) (original game): Destroying a pregnant pet's record leaks the unborn offspring appearances.
- [Birth abandons the copied pregnancy owners](bugs/original/birth-abandons-the-pregnancy-owners.md) (original game): After a birth the pregnancy's genome, ancestry and appearances stay allocated.
- [A sex byte other than 0 or 1 pairs with both sexes](bugs/original/sex-byte-other-than-0-or-1-pairs-with-both-sexes.md) (original game): A sex byte other than 0 or 1 courts and mates with both sexes.
- [The announcement button disappears for good](bugs/original/announcement-button-disappears-for-good.md) (original game): The Hart's announcement button stays hidden after the first announcement.
- [A newborn's two sex flags can differ until reload](bugs/original/newborn-sex-flags-differ-until-reload.md) (original game): A second sex draw changes PetzInfo but not the ancestry.
- [The first world update after a conception stopped the game](bugs/port/first-update-after-a-conception-stopped-the-game.md) (port): The Hart Host had no world-update route, so a conception stopped the game.
- [Deleting a newborn its mother carried stopped the game](bugs/port/deleting-a-carried-newborn-stopped-the-game.md) (port): Deleting the newborn deletes its mother, whose destructor gives the half-destroyed newborn Pet `+6c`; its calls went to its breed module instead of the base classes' bodies.
- [A family file with an empty child slot stopped the start](bugs/port/a-family-file-with-an-empty-child-slot-stopped-the-start.md) (port): A litter restored in part left fewer saved children than its count, and the reader took the mother's tail for a child.
- [Growing up part of a litter stopped the game at the Growing Up message](../interface/bugs/port/growing-up-part-of-a-litter-stopped-the-game.md) (port): A litter restored with its first child still young posted the Growing Up notice with that child's index at -1.
