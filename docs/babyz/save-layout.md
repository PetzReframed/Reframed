# Inside a Babyz save

[Documentation](../README.md) | [Babyz](README.md)

For an original `.baby` file, [Import baby](storage.md#import-a-baby-into-the-house) uses the [browser layout reader](../../web/babyz/save-layout.mjs) to locate editable records. It bounds every counted array by the checked body length, walks ancestry without recursion and requires the dependent flag to agree with the portrait count. The [generated file checks](../../tests/babyz/nursery-save-copy.test.mjs) include different appearance caches, dependent records and damaged counts.

Use the [read-only layout tool](../../tools/babyz/save_layout.py) to locate a record in a local `.baby` file of version `0x0acb0002`.

```sh
python -m tools.babyz.save_layout "path/to/adopted.baby"
```

The command prints a JSON object with a file offset and byte size for each section. It leaves out names, codes, identifiers and record contents. In Python, `save_layout(save)` returns the same sections as slices of the supplied bytes. For example, `save[layout["brains"]]` gives the nine brain values in their original encoding. The slices cover the complete file in order, including fields whose meaning is unknown.

The tool checks the header, both checksums and the portrait framing with the [existing readers](../../tools/babyz/nursery_browser.py). It then follows the counts and markers inside the body and requires the final record to end exactly at the portrait boundary. This extra check is separate from loading a [saved baby into the house](poses-and-saves.md#open-the-nursery-with-a-saved-babys-identity). It checks the structure of the file. It does not check that the values make sense to a particular baby or that its appearance and portraits can be drawn.

## The house and Grandma's House

The original game keeps the current room in a setting called `Oberon's Area`. `InitOberon` reads that setting with `CDataFile::GetInstCString` (`0x5f2140`). `KillOberon` saves it with `SetInstCString` (`0x5f288f`). In the browser the room belongs to [house storage](storage.md#returning-to-a-room). Downloading a baby does not change its original bytes to record a room.

Sending a baby to Grandma's House moves its `.baby` file from `Adopted Babyz` into `Grandma's House`. The return dialog looks for `*.baby` files there and moves the selected file back. The two calls to `MoveFileA` are at `0x5178a1` and `0x517f9d`. Each direction has a numbered name for a collision. This is separate from the Baby Book and BabyPix.

The send dialog checks for a dependent and refuses to send the only adopted baby (`0x517275–0x5172ac`). The return dialog checks the count against three and counts babies in the Nursery crib (`0x517e14–0x517e51`). [The stock house](storage.md#grandmas-house) keeps a list of visitors. Bringing a baby home selects the returning baby and keeps the current group with them. A full group must free a place first. [Play Together](storage.md#play-together) lets up to three babies, including imported saves, share the Playroom. A dependent's second portrait stays in the save and does not add a playmate. A separately prepared single-baby page has no transfer controls. The [installation checks](../../tests/babyz/test_installed_save_layout.py) read the program without moving any files.

## Header and fixed positions

The [portrait reader](../../web/babyz/save-copy.mjs) checks both images after the body. The original calls `XDib::Load` for each one (`0x5fd5f6`, `0x5fd778`). Import recognizes uncompressed, bottom-up 8-bit images with a 40-byte header, a complete 256-entry palette and enough space for each row padded to a multiple of four bytes. The original can include extra allocation bytes at the end (`0x499d1e`). Unfamiliar formats trigger a warning. [New headshots](../../tests/babyz/adoption-header.test.mjs) must be exactly 200 by 150 with the full pixel count in the header. These structural checks do not test rendering in the original Windows game.

`LoadInfo::StreamOut` (`0x5ebc8e`) starts with the first `0x320` bytes of the object. It writes four more fields in version `0x0acb0002`, skipping the in-memory string at `+0x330`. A file can therefore contain the original adoption code even when the page built from it does not display the code. Treat the file as private.

| File offset | What the original writes |
| --- | --- |
| `0x000` | A two-byte session ID. `CreateBaby` starts at 3000 and `GetNewSessionID` searches past IDs in use (`0x610006`, `0x649a63–0x649b19`). |
| `0x002` | The chosen name as a terminated Windows-1252 string in a 256-byte field. |
| `0x102` | `CreateBaby` copies the personality string `Baby` into this 256-byte field. The following path field starts empty. |
| `0x308` | Four integers. The constructor sets the first three to −1 and the last to zero. `CreateBaby` sets the third to 5 (`0x610064`). |
| `0x318` | The version, followed by the two-byte header and body sums at `0x31c` and `0x31e`. Each is an unsigned sum of bytes modulo 65536. `SaveAPet` computes the body sum first and clears only the header sum for the second pass (`0x5fda18–0x5fdb7c`). |
| `0x320` | The 16-byte identifier. `CreateBaby` calls `UuidCreate` (`0x61001a–0x610021`). |
| `0x330` | The 256-byte code field, from `LoadInfo+0x430` (`0x61006e–0x610080`, `0x5ebccb–0x5ebcdc`). |
| `0x430` | The adopted flag from `LoadInfo+0x530`. Zero asks the player to complete adoption. The original passes 1 to `CreateBaby` for the first baby and again for a twin (`0x60fc86–0x60fcd1`, `0x610088`). |
| `0x431` | Four bytes from `LoadInfo+0x534`, the [child script selection](poses-and-saves.md#what-the-adoption-code-determines). |
| `0x435` | Start of `PetzInfo`. `PetzInfoPOD::StreamOut` (`0x603b72`) writes `pfmagic1` and a NUL, 74 scalar bytes and a block of `0x960` bytes. |
| `0x43f`, `0x443` | Minutes out today and days out for at least five minutes. Both counters belong to [development](locomotion.md#the-development-stages). |
| `0x480`, `0x484` | Last save time and the unsigned [appearance seed](poses-and-saves.md#what-the-adoption-code-determines). `PetzInfoPOD` writes fields `+0x50` and `+0x54` together (`0x603ccf`) and reads them in the same order (`0x603ece`). The house leaves the seed unchanged in downloads. |
| `0xde8` | Nine four-byte [brain values](../../tools/babyz/care_fields.py), followed by four bytes from `+0x9c4`. `CreateBaby` puts the low 32 bits of the performance counter there (`0x6101a3–0x6101c5`). The last save time is a separate field at `+0x50`. |
| `0xe10` | `PetSavedColorInfo` (`0x489db9`) writes six scalar bytes and three counted arrays of 645 bytes, 15 integers and 645 integers. Four bytes follow for the thumbnail pointer that `SaveAPet` clears before writing (`0x5fd90e`, `0x603f83`). |
| `0x1afb` | A second `pfmagic1` and NUL. The first appearance cache starts at `0x1b04`. |

### Fixed fields for a new adoption

[The fixed record writer](../../web/babyz/adoption-body.mjs) builds bytes `0x435` through `0x1b03`, ending with the second marker. It uses the house's care values, age, minutes and days. The caller supplies the resolved appearance seed, the time for the three initial timestamps and the low 32 bits of a performance counter. These inputs let a generated check repeat the same draws. The stock game obtains the three timestamps from separate calls to `time()` during the same initialization.

- `PetzInfoPOD` starts both counters at zero, sets brain values 0 through 2 to 50 and values 3 through 7 to zero, calls `GetNewbornAge` for value 8 and clears the `0x960` bytes at `+0x58` (`0x5fb5a8–0x5fb905`, `0x601001`). `CreateBaby` sets age to zero and takes the starting fatness from the adoption code (`0x610209–0x610296`).
- `InitNewBabySprite` clears the bytes at `+4` and `+0x34`. The eight serialized integers from `+0x10` through `+0x30` are a draw from 1 to 3, 10, 10, 1, 10, a draw from 30 to 50, 101 and a draw from 80 to 100 (`0x58efed–0x58f0fd`, `0x58f21f`). Each draw uses `rand2` with both limits included (`0x4f9165`). The field at `+0x28` stays in memory (`0x603c1b–0x603c51`).
- The timestamps at `+0x38`, `+0x3c` and `+0x44` start at the current time. The last meal at `+0x40` and the fields at `+0x48`, `+0x4c` and `+0x50` start at zero (`0x58f101–0x58f204`). `LoadPetzInfo` records the seed returned by Linez at `+0x54` (`0x590ca2–0x590caa`). `SaveAnAdoptedPet` stamps the last save time at `+0x50` (`0x5ff678–0x5ff692`).
- A new baby's two colour flags are clear (`0x58f23b–0x58f256`). `LoadChangedColors` restores the Linez colours and skips the overrides when the first flag is clear or the second is set (`0x489a30–0x489a4e`). The writer zeroes the unused entries and keeps all three counts. This is a choice for bytes the game ignores. A later call to `SaveChangedColors` can set the flags to 1 and 0 and fill the arrays (`0x5911c7`, `0x48987a–0x4899af`).

[Generated checks](../../tests/babyz/adoption-body.test.mjs) check the offsets and fit the fixed block into a complete generated save. [The installation checks](../../tests/babyz/test_installed_save_layout.py) compare the initialization and stream instructions in `Babyz.exe`.

## Saved colors

`PetSavedColorInfo::StreamOut` (`0x489db9`) writes two flags and a signed eyelid index before counted arrays of 645 marker bytes, 15 paint colors and 645 ball colors. The [reader](../../web/babyz/save-layout.mjs) checks those counts while reading both babies. The second flag identifies older color data that `LoadChangedColors` ignores.

`BabySprite::UpdateLinezFileStuff` averages the two forms (`0x58beb4`) before applying the separate color record (`0x58bf48`). The house applies the first baby's marked fills and upper eyelid to its identified form even when the two caches differ. A different pair provides no shared set of paints, so the house leaves paint groups alone.

The original `_loadColorInfo` (`0x4896ed`) takes a nonnegative upper lid and replaces the fill of each marked ball. The lower and side lids follow the head. A paint can use the index of its group. The house accepts only indices from 0 through 255. It translates the four reserved colors in the Linez text before applying these binary palette indices directly.

A line joining a changed ball uses the start color for a fill of −1 and the end color otherwise (`0x4906fb`). Changed balls lose their ordinary stock texture. Remapped rows in the appearance cache can use any known stock tile or a custom bitmap kept in [Babyz Textures](photos-and-baby-book.md#local-files) at its declared tile size up to 1,024 by 1,024 pixels.

## Variable records

`PetzInfo::StreamOut` (`0x60135c`) and `StreamIn` (`0x601c0a`) give the following order. Each count occupies four bytes. Markers include their terminating NUL.

1. `LnzInfo` writes two separate [Linez caches](poses-and-saves.md#the-saved-appearance). Each ends with a NUL and `0x03bbccaa`. The layout tool permits different caches. When the two caches differ, the house reads the first cache once the saved age at `0xe08` reaches `100`, matching `UpdateLinezFileStuff` (`0x58beb4`) where the second form's weight `100 - age` is zero ([hexed saves](bugs/port/hexed-baby-saves-and-custom-textures.md)). Below age `100`, the house reads [painted markings](bugs/port/saved-paint.md) and other Linez sections only from a matching pair. They are followed by the four-byte [appearance seed](poses-and-saves.md#the-saved-appearance) from the first form (`0x5e90a2–0x5e90b3`, `0x5e8a20`), 21 [garment records](clothing.md#what-the-game-saves) of 196 bytes and a list of two-byte IDs with counted strings.
2. `BabyTalkWordMemory` (`0x5997dc`) writes a counted list of [word indices, strengths and phonemes](#word-memory). Four development stages follow. Next come nine diaper bytes, two counted lists of integers, 33 scalar bytes, four more lists of integers, two lists of 24-byte entries and two 128-byte garment names. These are the [last diaper and socks](clothing.md#what-the-game-saves) at `PetzInfo +0x954e8` and `+0x95568` (`0x601794–0x6017fe`). Each name ends at the first NUL. This region includes the [food preferences](feeding.md#the-spoon-in-the-browser).
3. A third `pfmagic1` precedes four flags. `VeterinaryHistory` (`0x60bd13`) writes a list of records with two integers and two integer lists each, then a list of 40-byte records. `Genome` (`0x5e0d15`) writes two sets of three chromosomes of 43, 10 and 25 alleles. Each allele occupies 15 bytes (`0x5e1ebb`). If the fourth flag is set, a second genome, another `LnzInfo`, a tree of ancestry records and five bytes follow (`0x60189f–0x60190b`). Each tree node has a 16-byte identifier, three counted strings, 13 bytes and two branches, each with a presence flag (`0x60ca73`).
4. A fourth `pfmagic1` precedes the sprite and goal descriptors of 43 and 10 entries. Each 23-byte `DataValue` is an allele and two integers (`0x5e2346`). The house reads [behavioral attitudes](#behavioral-attitudes) from the second descriptor, `PetzInfo +0x953bc` (`0x5b4ea2`, `0x60194c`). It can save the [remaining adjustment](bugs/port/returning-attributes.md) of a recognized numeric entry in either table. `AssociationMatrix` (`0x5ba5f1`) writes lists of sprite and goal keys. Each key begins with an integer list and ends with 18 or two bytes respectively. Two integer lists and a list of 33-byte records follow.
5. `pfmagic3` precedes an integer, a counted text field, a comment and a list of comments. A comment has counted text and one integer (`0x5dc56a`, `0x5dc717`). A presence byte introduces an optional dependent's complete `PetzInfo`. The reader labels those sections with `dependent.`. Each body ends with 13 bytes and three lists of 24-byte entries (`0x601aa3–0x601bfc`).
6. `SaveAPet` writes `pfmagic2` outside the body checksum and a size-prefixed DIB for the baby. A dependent adds a second DIB (`0x5fdc7b–0x5fdd0b`, `0x499d37–0x499d57`). The reader accepts one dependent, matching those two portrait slots. Adopting twins runs the creation procedure twice.

The [browser reader](../../web/babyz/save-layout.mjs) checks the dependent flag against the portrait count and walks both bodies to the exact end before returning the primary baby's offsets. When the primary baby learns a toy or develops spots, the [copy writer](../../web/babyz/care-fields.mjs) moves the dependent, both tails and both portraits together without changing their bytes. It checks the new portrait boundary after updating both checksums.

## Genome

[The newborn generator](../../web/babyz/adoption-traits.mjs) uses the house baby's [preference draws](poses-and-saves.md#a-new-babys-toy-preferences) for both the live baby and the export. Start each with the same per-adoption random sequence. The genome and both attitude descriptors occupy 3,600 bytes from the first chromosome count to the start of the association matrix.

Each of the two chromosome sets holds three counted tables in order, with 43 sprite alleles, 10 goal alleles and 25 looks alleles (`0x5e0d15–0x5e0d75`). Each allele stores the value and range as two signed integers, a byte indicating a state mask, a four-byte weight, a weight mode byte and a combine type byte (`0x5e1ebb`). The default is an unknown value of −1 with range zero, no mask, weight 100, mode 1 and combine type zero (`0x5e17c2`).

- The two looks tables keep those defaults. `ConstructGenome` tests two virtual methods at `0x5422ce` and `0x5422e8` before reading appearance traits. The baby's vtable at `0x6ce744` points slots `+0x28` and `+0x24` to `0x419810`, which returns false. Execution skips those reads and continues at `0x542b65`.
- Sprite rows 0 through 7 and 39 through 41 use state masks. The first six, along with numeric rows 29 and 38, keep the unknown value. Rows 8, 9, 10, 12, 14, 21 and 22 have target 50 and weight zero. Row 18 uses weight mode zero. The two chromosomes can have different targets on rows 18 and 19. The descriptor combines these targets and averages the two ranges, rounding down.
- A toy supplies only the first 39 adjectives. The file also keeps row 39, which picks state 0 in 85 percent of cases, otherwise drawing from 1 to 7 or 8 to 24 with equal probability. Row 40 picks state 0 half the time and otherwise draws from 1 to 6. A baby maps 6 back to 0. Row 41 always picks 0. Row 42 has target 100 and two independent ranges from 25 through 75 (`0x541bde–0x541e9d`).
- All ten goals use weight 100 and mode zero. Both chromosomes share each [goal target](poses-and-saves.md#a-new-babys-goal-attitudes) and keep their own ranges.
- After the fourth marker, the sprite and goal tables hold 43 and 10 combined values. Each `DataValue` appends an adjustment and centring rate to the allele. The initial values are zero and 60 (`0x5e207b`, `0x5e2085`, `0x5e2346`). The house reader reports a rate of zero while the adjustment is zero.

[Generated checks](../../tests/babyz/adoption-traits.test.mjs) inspect both chromosomes, distinct inherited targets and the combined values read back from a generated save. [The executable comparison](../../tests/babyz/test_installed_adoption_traits.py) checks the looks branch, final four sprite rows and stream fields. The original game's global random state at adoption cannot be recovered from an adoption code.

## AssociationMatrix

[The solo newborn writer](../../web/babyz/adoption-tail.mjs) appends 157 bytes after the two attitude tables for a baby with no familiar toys. The first 102 bytes describe the two sprites a newly adopted baby knows. `InitBabySprite` learns about itself first and the cursor second (`0x584d09`, `0x584eb4`). A third call at `0x585080` depends on `IsShelfHere0` (`0x5d62d5`), which tests whether a shelf belongs to the current area. A standalone adoption has no active area.

| Key | Indices | Identifier and class |
| --- | --- | --- |
| Baby | 0 | The 16 header bytes at `0x320` in their original order, followed by the signed class −1. The constructor sets the class at `+0x3e0c` (`0x63f197`). The session ID goes to `+0x3e10` (`0x63ffa3`). |
| Cursor | 1 | Sixteen zero bytes followed by class 100 (`0x41ae37`). |
| Goal | 0, 1 | Goal 20000 (`0x5b56bd`), stored as a two-byte integer. |

`LearnAboutSprite` calls `ReinforceAssociation` with strength zero (`0x5b56bb–0x5b56fd`). Each new connection appends the current strength count to both keys, then adds a strength and a timestamp (`0x5b7046–0x5b7453`). The fifth list, for 33-byte `One2OneDescriptor` records, starts empty. The [reader](../../web/babyz/save-layout.mjs) sees a neutral class 100 association and excludes the baby's UUID from toy preferences.

The last 55 bytes begin with `pfmagic3` and its terminating zero. `+0x95424` starts at zero. The original copies text from the shell at `0x6101da–0x6101f5`. The house has no equivalent field and writes an empty string, accepted at `0x5dc5c7`. An empty comment still carries a four-byte time (`0x5dc634`, `0x5dc725`). The additional comment count and dependent flag are zero. The writer uses the adoption time for both associations, the comment and the two final times.

`StreamOut` ends the body with three integers, a flag and three counted lists (`0x601aa3–0x601bfc`). The first integer comes from `rand2(100000, 999999)` at `0x58f46f`. The 15-bit draw shifts right by two before division (`0x4f9187`), so the highest result is 108191. `InitBabySprite` sets the two times at `0x5850f3` and `0x585128`. The flag and all three counts start at zero.

[Generated checks](../../tests/babyz/adoption-tail.test.mjs) inspect the keys, indices, times and final byte boundary and reopen the result through the house reader. The [optional stock comparison](../../tests/babyz/test_installed_adoption_tail.py) reads the original instructions for the initial associations and the final fields.

A baby who has already played in the house carries up to 512 additional familiar toy classes. Each adds 38 bytes for a sprite key, a goal index, a neutral strength and a timestamp. The cursor already has its own entry. The house records no introduction times. A new adoption's introductions use the same time as the cursor.

For the primary baby in an import, [the reader](../../web/babyz/save-layout.mjs) checks self and cursor, the identities of other babies, and each sprite's list of links. A link belongs to one sprite and one goal and must have both a score and a time. Two links between the same sprite and goal are ambiguous. The [copy writer](../../web/babyz/care-fields.mjs) appends only missing classes. Each gets a connection to goal 20000, strength zero and the copy's save time. The other connections and their scores stay intact. Up to 512 keys can follow self and cursor, including known playmates.

Restore checks that the downloaded table extends the original with just these neutral entries. It removes that extension from a temporary copy before checking any [new words](#word-memory) and comparing the protected records. The house updates the browser's list of introductions along with care and keeps the original save layout. The [transfer tests](../../tests/babyz/adoption-tail.test.mjs) cover signed class numbers, changed scores, timestamps and portrait damage.

## Behavioral attitudes

Each of the ten goals has a base value at byte 0, a range at byte 4, a mask flag at byte 8 and a signed adjustment and rate at bytes 15 and 19 (`0x5e1ebb`, `0x5e238b`). The [reader](../../web/babyz/save-layout.mjs) checks each row separately. Normal values and ranges run from 0 to 100. A mask uses the full 32 bits, and −1 is the unknown value. The adjustment can be up to 100 in either direction. A changing adjustment needs a positive rate whose product with 60 fits in four bytes.

Each baby has its own copy. [Feeding](feeding.md) reads the adjusted first value to decide when a baby is full. The sixth affects whether a baby accepts an offer from the hand. [Toy play](toys.md) uses the first three base values and ranges. Copying a value to compare it clears the adjustment (`0x5e207b`). The house uses a middle value where a row is unavailable.

## Toy preferences

The first descriptor holds 43 rows with the same layout as the behavioral attitudes. A weight at byte 9 and a mode at byte 13 affect how a toy matches those preferences. A zero weight or unknown value contributes nothing. The house keeps a separate copy for each baby, including any temporary adjustment.

The first key list in the association matrix connects a sprite to a list of indices. For ordinary toys the key has a zero identifier followed by a two-byte class number. The house uses the first valid key for that class. It checks every index against both integer lists and averages the signed values, rounding toward zero (`0x5b7b16–0x5b7b67`). The second list supplies timestamps, which do not enter the average. Empty keys, values outside −100 through 100, and keys with missing entries contribute nothing. [Generated imports](../../tests/babyz/babyz-storage.test.mjs) exercise separate classes, a dependent baby, negative scores and damaged keys. The house reads these preferences without rewriting the native file.

## Relationships with other babies

When an imported baby [meets a playmate](autonomous-play.md#greeting-a-playmate), the house checks the saved list for that playmate's identifier. Another import uses its original header. A stock adoption eligible for [export](storage.md#download-an-adoption) uses the same identifier the export writes at `0x320`. The first of the two 24-byte lists just before the garment names records these relationships. `PetzInfo::StreamOut` writes the count at `+0x954d4` then the entries at `+0x954d0` (`0x6016e0–0x601738`). `StreamIn` reads each entry whole (`0x602787–0x6028b5`).

| Entry offset | Meaning |
| --- | --- |
| 0 | The other baby's 16-byte identifier, in the same byte order as its header at `0x320`. `AlpoSprite::SetLoadInfo` copies all four words to `+0x4130` (`0x63ffad–0x63ffcf`). |
| 16 | The last interaction in seconds, a signed little-endian 32-bit integer. A new entry starts at zero (`0x57e17b–0x57e185`). |
| 20 | The relationship value, also a signed little-endian 32-bit integer. A first meeting assigns 100 or 0. |

`GetRelationshipValueToOtherBaby` and `GetWhenLastInteractedWithOtherBaby` match the identifier with `UuidEqual` (`0x57e010`, `0x57e48b`). [The reader](../../web/babyz/save-layout.mjs) checks the whole file, including a dependent, then searches only the first baby's list for the partner. It ignores zero identifiers, self matches, repeated identifiers, negative times and values outside 0 through 100. The original getters stop at the first match. A stock adoption can match a partner by its [export identifier](#new-adoption-transfers). The lookup leaves every byte intact.

The second list at `+0x954dc` (count `+0x954e0`) records [throws at playmates](autonomous-play.md#throwing-a-toy-at-a-playmate). `StreamOut` and `StreamIn` use 24 bytes per entry (`0x60173d–0x601780`, `0x6028db–0x6029fd`). For a recognized partner, the reader uses bytes 0–15 for the same identifier and reads the signed time at 16. Each hit can add a record. The last matching row wins, including a time of zero. A negative time in that row leaves the throw history unknown without losing the first list's impression. The [goal comparisons](../../tests/babyz/test_installed_goal_manager.py) cover the two searches and the append.

The [copy writer](../../web/babyz/care-fields.mjs) matches each changed meeting against the [house roster](../../web/babyz/storage.mjs), including visitors at Grandma’s House. Only an unambiguous identifier can carry a change. A new entry takes the impression and time from play (`0x57e054`). On an existing entry, only the time can change (`0x57e4e6`). A new hit appends a zero-time row with a zero final word (`0x578c8e–0x578dfe`). The browser remembers the latest hit, so repeated hits with time zero share that row. Existing throws, unfamiliar entries and a dependent’s records keep their bytes. The download warns when the identifier, records or 1 MiB limit prevent a transfer.

[Restore](storage.md#restore) reconstructs both lists from the original and the proposed changes. The two counts and every byte must match. It then puts the original lists back into a temporary copy so the ordinary file check still covers every other record. Only the changed meetings enter browser storage. The [house tests](../../tests/babyz/babyz-storage.test.mjs) check a fresh import, stock export, inactive download and restore with an unknown partner.

[Generated cases](../../tests/babyz/nursery-save-copy.test.mjs) check byte order, duplicate entries, throw times, damaged counts and a match in a dependent's list alone. The [installation comparisons](../../tests/babyz/test_installed_glance.py) check the instructions that read and copy the identifiers and records.

## Word memory

`PetzInfo` writes and reads `BabyTalkWordMemory` at `+0x9543c` (`0x60139a`, `0x601d1a`). The four-byte count precedes that many records. Each holds the baby-talk word index, strength, phoneme count and that many phoneme indices, all four-byte integers. The index and strength are token fields `+4` and `+0x14` in memory (`0x59982e–0x5998b3`, `0x5999b8–0x599af1`). The four stages at `+0x95448` follow the final word. Speech is stage field 1, 21 bytes before the first spot list.

On load, `InitBabyTalkWordMemory` compares the length and every phoneme and assigns the matching dictionary index to the saved token (`0x44db2d–0x44dc05`). The last matching dictionary entry supplies the index. `GetStrength` and `SetStrength` use the first saved token with that index. The setter clamps the score to 0 through 100 (`0x5996fe–0x5997c9`).

The [page](../../web/babyz/storage-page.mjs) maps the saved phonemes to the current dictionary in memory. The [writer](../../web/babyz/care-fields.mjs) changes only the strength in each matched slot and updates both checksums. It requires a complete save, the exact word-list boundary, nonnegative indices, valid strengths and nonempty phoneme lists with entries from 0 through 21. It preserves the existing entries, including their indices, phonemes and unmatched tokens, and leaves any dependent alone. A zero count keeps the [learned scores in browser storage](storage.md#download-the-current-baby).

A baby with a partial list can [learn the names of objects](voice-recognition.md#learning-an-objects-name). A download appends the missing pronunciations and updates the count. The original entries keep their order. `PossibleNewObjectWord` checks each dictionary entry for the object's concept and calls `AddWord` only for tokens absent from the baby's memory. Each starts with strength zero (`0x435396–0x435507`, [original comparison](../../tests/babyz/test_installed_save_layout.py)).

When a baby with an empty list learns a word, the download includes the complete dictionary in play order. This applies to house imports and [prepared pages](bugs/port/prepared-word-download.md). Untouched words keep their starting strengths. This matters because a nonempty list suppresses the original game's dictionary initialization. Repeated indices or phoneme sequences make the conversion ambiguous, so the original list stays empty in that case.

Restore checks each added index, strength and phoneme sequence against the dictionary. It removes the new list from a temporary copy before checking the rest of the file at its original offsets. The [generated tests](../../tests/babyz/babyz-storage.test.mjs) check both download paths, a second house, a dependent, restoring earlier scores and refusing changes elsewhere in the file.

## Clothing in a downloaded copy

The [transfer](clothing.md#taking-an-outfit-with-a-saved-baby) can change slots 1 through 20 of the first baby's garment records. Slots 18 through 20 represent a [complete bubble suit](clothing.md#the-bath-and-the-bubble-suit). A partial suit or an occupied slot 0 leaves the wardrobe untouched. The kind occupies the first four bytes, the module path the next 64 and the description path the last 128. An emptied slot becomes zero. A changed garment starts with a cleared slot. Unchanged slots keep their exact bytes. The two remembered names are separate, at the end of `careAndPreferences`. A new name overwrites only its bytes and terminating NUL. Both checksums follow the changed bytes.

[Restore](storage.md#restore) reconstructs the same records and names from the prepared catalog and compares every byte of the downloaded copy. It keeps the outfit in the browser's clothing setting and the original clothing bytes in the browser's care record. This keeps ZIP backups usable across rooms with different clothing selections.

## Illness in an existing file

After a complete read, [page preparation](../../tools/babyz/nursery_browser.py) passes the offset of the first counted list in `careAndPreferences` to [the care writer](../../web/babyz/care-fields.mjs). It uses the first baby's record even when a dependent follows.

The nine bytes before the lists hold a four-byte countdown, a one-byte [dirty diaper flag](clothing.md#the-diaper) and a four-byte time (`PetzInfo::StreamOut`, `0x6013d8–0x601410`). The matching reader loads these fields in order (`0x601d79–0x601dba`). The page writes the flag as 0 or 1. It can also update the countdown and time together when the original flag is valid, the count lies between 0 and 75,600 updates and the time fits a nonnegative signed integer. The upper bound comes from 90 × 60 × [14 updates per game second](autonomous-play.md#update-timing). In ordinary play the original skips the new countdown on a short return (`0x58c48f`) and resets both timers whenever the diaper is dirty (`0x58cbb2–0x58cbd5`, `0x590bb5–0x590c03`).

The two counts locate the start of the 33 scalar bytes. The first four hold the [visit count](storage.md#the-baby-on-a-page), a nonnegative signed integer. The next byte holds the [illness flag](illness.md#on-the-pages), either 0 or 1.

The page changes signs only for seventeen nonzero signed sizes with corresponding paint numbers in ascending order. The smallest signed 32-bit integer cannot change sign in that width. If it occurs, the page leaves the whole list alone. Both checksums follow the new bytes. [Restore](storage.md#restore) checks the reconstructed copy byte for byte, including the unedited list lengths, paint numbers, dependent records and portraits.

When a house import has two empty lists and a valid illness flag, the download can add the missing records. The [layout reader](../../web/babyz/save-layout.mjs) requires a complete save. The primary baby's two Linez caches must match each other byte for byte. The seed after them and the variation seed at `0x484` must agree with the [stock form](../../web/babyz/adoption-cache.mjs) rebuilt for the saved variation. A different preview choice has no effect.

The comparison with stock allows a different palette index from 0 through 255 for the fill and edges in `[Ballz Info]`, `[Add Ball]` and `[Linez]`, the upper eyelid in `[256 Eyelid Color]` and the fourth row of `[Eyelash Info]`. Negative values keep their special meaning and must match. All other fields, section names and separators must match exactly, including every byte of `[Paint Ballz]`. The download keeps both saved caches intact. Restore still compares the appearance with the baby's own file.

`SetChickenPoxLevel` walks the paints until a zero diameter and records the negative sizes and their paint indices in order (`0x597e0d–0x597e6e`). A positive size shows a spot (`0x598061`). The download requires exactly seventeen stock spots. It replaces the two zero counts with two lists of seventeen signed integers, adding 136 bytes within the 1 MiB limit. Existing lists, partial lists and the stored copy keep their original lengths.

[Restore](storage.md#restore) locates the added lists in the download, where [new words](#word-memory) can have moved them. It uses the downloaded signs to reproduce both lists from the original stock appearance. Every byte must match. It removes the lists from a temporary copy before checking the rest of the file, then saves the restored signs in the browser's illness record.

## Current favorites

The same 33 bytes hold the [favorite toy](locomotion.md#what-the-baby-wants), its choice time, the [favorite food](feeding.md#hunger-and-fatness-over-time) and the food choice time at offsets 9, 13, 17 and 21 from the load count. `PetzInfo::StreamOut` writes these as four four-byte integers (`0x601509`, `0x60151d`, `0x601532`, `0x601547`). Both times count seconds. The toy time matters even when the choice is empty. It governs a food preference draw on the next load.

The page accepts toy concepts 88 through 107, food concepts 108 through 116 and −1 to clear either choice. A toy and its time transfer together when the time fits a nonnegative signed 32-bit integer. An unrecognized original value stays untouched. The page leaves the initial fatness, the following fields and the counted lists unchanged.

The house reads the starting fatness at offset 5 when it is between 0 and 100. The four counted lists after these 33 bytes contain favorite toys, favorite foods, disliked toys and disliked foods, in that order. A repeated favorite gets another chance in the draw. For dislikes only membership matters. Import skips individual entries outside the matching concept range.

## New adoption transfers

The [header writer](../../web/babyz/save-copy.mjs) frames one body and one portrait. It takes the UUID from the random half of the adoption identity, outside the bytes that seed traits. The identifier stays the same after a rename. Every house uses the same roster key for the first baby. The first explicit **Save** keeps a separate identity with the same trait seed and fresh random bytes. Older starters without one get it on their first confirmed export. A restored ZIP keeps that identity. It builds a solo code from the resolved form, seed and starting weight. Clothing belongs to the current outfit records. The house never has to retain the entered code. A starter without one of the sixteen stock forms has no equivalent code.

Each baby leaves the house in a separate file marked as adopted. This includes either member of a pair of twins. A download of an imported file keeps its existing flag, including zero for a baby awaiting adoption.

The [solo writer](../../web/babyz/adoption-save.mjs) assembles the current growth, care, illness spots, clothing, learned words and favorite food and toy with two copies of the resolved appearance cache. The original creates the genome and derives both attitude descriptors from it (`0x58441b–0x58449c`). The writer uses the same random draws as the house for both [chromosomes and attitudes](#genome). A missing diaper countdown gets the initial draw. A recorded zero stays zero.

The original takes the name from the filename when loading (`0x5fe591–0x5fe5a7`). New transfers use a Windows filename stem within the original dialog’s twelve-byte limit (`0x519409`). The writer derives a session number in the range 3000 through 3999 accepted by `SavePetzInfo` (`0x591168`). The destination may need to reassign an occupied number. Keep a separate backup and avoid overwriting an existing baby.

When a baby gets attention, `GotPlayedWith` updates two times at `+0x38` and `+0x4c` together (`0x560d33`, `0x560d56`). [The original interaction checks](../../tests/babyz/test_installed_sickness.py) cover both writes. The [house writer](../../web/babyz/adoption-body.mjs) uses the last contact with that baby. Before the first contact the fields hold the adoption time and zero respectively.

The house offers explicit Boy and Girl choices. The new transfer uses that choice for the saved sex flag. The original initializer takes a 50 percent draw (`0x58434d`, `0x58f37b`) and then checks the Linez overrides. The writer leaves imported babies’ flags alone.

The house derives a performance counter from the baby's identity. It keeps [the adoption time](bugs/port/adoption-clock.md) for initial dates and uses the download time for the new file's last save. This keeps a quiet visit from counting as time away in the receiving house. The browser record and last meal time stay intact. It initializes speech preferences, associations and history that the house does not record. It carries one baby, without a twin, family history, books or photos. The [existing download](storage.md#download-the-current-baby) keeps the body of an imported baby and updates selected fields.

The [transfer checks](../../tests/babyz/test_adoption_transfer.py) generate a baby in JavaScript and open the result with independent Python readers. They compare fields with the inputs and check that the portrait’s first and last pixels occupy the correct corners.

To compare the same transfers with the original reader and writer, set `BABYZ_GAME_DIR` to a stock installation and use an environment with `unicorn==2.1.4` and Node.js.

```text
python -m tests.babyz.check_original_transfer
```

The [comparison](../../tests/babyz/check_original_transfer.py) generates two adoptions with different appearances. Add `--all-forms` to exercise all sixteen stock adoption forms. The generated babies alternate between an empty dictionary and a two-word dictionary. After importing each baby into a fresh in-memory house, the check updates a copy using the meal and toy memory routines. Babies with an empty dictionary also learn a word. The other babies have a negative toy score before learning a new class. The check runs the original `LoadAPet` routine (`0x5fcf9b`) in an isolated CPU, with the clock fixed at the save time. It verifies that the reader reaches six independently calculated record boundaries and accepts both checksums. The original writes the header and body into separate checksum streams. Every byte must match the generated records, with the header sum cleared for its own calculation.

The first picture exercises orientation and palette changes with distinct corner pixels. The second transfer retakes the portrait using [the house renderer](live-drawing.md#drawing-a-save-portrait) with the saved colors, current weight, chicken pox and clothes. The [test](../../tests/babyz/test_adoption_transfer.py) separates the retake as Restore does and checks that putting the old portrait back recovers the exact bytes after play.

The loader calls `XDib::Load` and must consume the entire file. The check calls `XDib::Write` on the resulting portrait. For display, the original maps pixels with index 253 to 243. It takes entry 243 from the game palette and keeps all other entries from the picture (`0x4773e4–0x47744d`). The check uses two distinct palettes so it can verify both sources. The saved picture must retain its original indices and allocation length.

The [rebuilt resource test](../../tests/babyz/test_installed_adoption.py) also joins two generated saves before import. The first baby eats, practises a word from the house dictionary and gets a new portrait. Adding all 53 pronunciations moves the second baby's record. Every byte from that record through the end of the body must survive unchanged, along with the second portrait. The isolated reader also checks the resulting pair.

Finally the default check pairs the two generated babies after play. With `--all-forms`, eight pairs combine a retake with an earlier save of a second baby, and four pairs combine two retakes. The original reader follows the dependent flag, reads the second record, links it at `PetzInfo+0x95434` and loads both pictures. The comparison checks all six boundaries for each baby, the combined checksum stream and the order and bytes of both portraits. This exercises files with a dependent. Twins adopted in the house still have separate saves.

The comparison supplies initial object storage, an empty download catalogue, memory streams and runtime calls. It sums full 512-byte stream buffers in Python. The original sums the last buffer and compares each result with the header. It checks the pixels and arguments passed to `CreateDIBitmap` and substitutes a successful bitmap handle. It does not start the Windows application or test adoption and play there.

The [authored checks](../../tests/babyz/test_save_layout.py) exercise different caches, nonempty lists, branching ancestry, a dependent, malformed counts, truncation and a misleading portrait marker inside text. With `BABYZ_GAME_DIR` set, the [instruction checks](../../tests/babyz/test_installed_save_layout.py) read only `Babyz.exe` to compare the calls in both directions, the markers, counts and record widths. These checks do not establish that the original game accepts a newly written file.

## Bugs

- [Hexed Babyz saves dropped edited appearances and lacked custom texture loading](bugs/port/hexed-baby-saves-and-custom-textures.md)

- [Temporary changes to an imported baby's traits came back after reload](bugs/port/returning-attributes.md)

- [Imported textures could lose their colors or hide paint](bugs/port/remapped-baby-textures.md)

- [A house transfer marked its baby as unadopted](bugs/port/adoption-transfer-flag.md)
