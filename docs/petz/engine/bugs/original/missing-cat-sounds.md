# Missing adult cat sounds

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

Fifteen rows in four original breed lists refer to fourteen names absent from
the cat sound library and breed files. The numbers below are zero-based sound
IDs, excluding the list header.

| Breed | Rows | Original reference | Recording used |
| --- | --- | --- | --- |
| Desert Lynx | 448–451 | DL_PICK01, 02, 03, 02 | DL_PICK1, 2, 3, 2 |
| Egyptian Mau | 408 | EM_ANGGRY07 | EM_ANGRY07 |
| Honey Bear | 465–466 | HB_TBGRUNT0, 1 | HB_TBGRUNT2, 3 |
| Scottish Fold | 416 | SF_MEOW10 | SF_MEOWL0 |
| Scottish Fold | 432–438 | SF_MEOWP0, 1, 2, 5, 6, 8, 9 | SF_MEOWL0, 2, 3, 4, 5, 0, 2 |

Desert Lynx and Egyptian Mau have matching unused recordings. For Honey Bear
and Scottish Fold the port substitutes the same breed's grunts and meows.
Those choices cannot establish which recordings the original authors intended.

[Sound lookup](../../../../../web/petz/native-sound-names.js) corrects the
names only in the matching breed sound folders. The recorded lists, silent
slots, young voices and age selection stay unchanged. For example, Alley Cat
has its own kitten greetings and also uses shared kitten cries.

## Recordings in another breed

The original Desert Lynx list names 39 Russian Blue calls. The Japanese
Bobtail list names four B+W Shorthair calls. Those recordings exist.
The original resource search at 442300 checks the pet's libraries and
shared resources. A purebred pet's libraries omit the other breed.
This follows from the resource tables and lookup code. It does not
establish how often each call is triggered during play.

After a normal WAV lookup misses, the [resource search](../../../../../web/petz/native-memory-loading.js)
checks the named stock breed for these two pairs only. The path must point
to the corresponding `rb\sounds` or `bw\sounds` folder. An existing recording
keeps priority and local breed replacements stay outside this fallback.

The [regression check](../../../../../tests/petz/native-sound-name-correction.test.mjs)
covers each replacement and examples that must keep their original names.
