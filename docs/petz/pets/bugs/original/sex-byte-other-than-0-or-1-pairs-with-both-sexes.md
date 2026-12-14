# A sex byte other than 0 or 1 pairs with both sexes

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A pet file whose sex byte is neither 0 nor 1 makes the original's courtship and mating tests pair the pet with both sexes. This page gives the evidence in the original program, the port's correction and the checks that verify it.

A pet's sex is one byte of its saved state (`PetzInfo +5bbb0`): the game writes 0 for a male and 1 for a female, and
reads the byte back as it is. Nearly every routine asks only whether the byte is zero, so any other value is a
female: the Case's button, the Petz Profile, the birth of a litter. Two routines compare the two bytes of a pair
instead:

- the courtship test of the peer relationship update (`52a630`) takes a pair as "of the other sex" when the two bytes
  differ;
- `PetSprite::Mate` (`57f1b0`) refuses a pair only when the two bytes are equal, then makes the pet whose byte is not
  zero the mother.

A pet whose file holds, say, 7 therefore courts and mates with females (7 differs from 1) as well as with males, and
with a female partner whichever of the two the routine was called for carries the litter. Such files exist: the byte
can be changed in a pet file with a hex editor, and the original accepts it.

The port asks the same question in both places as everywhere else: one of the pair is a female (byte not zero) and
the other is not (`web/petz/native-pet-mating.js`, `web/petz/native-pet-peer-relationship-update.js`). A pet with
such a byte is a female in every respect, and two of them, or one and an ordinary female, neither court nor mate.
With bytes of 0 and 1 the results are the original's. The byte itself is kept: the pet's file is written with the
value it was read with.

File > File Manager accepts such a file for both the Petz 5 and the Petz 3 and Petz 4 layouts, and the readers of the
player's own stored pets do too (`web/petz/browser-local-pet-files.js`, `web/petz/browser-rehoming-pet-file.js`).
The same holds for the spayed byte beside it (`+5bbb1`): every routine that reads it asks whether it is zero
(`PetSprite::Mate`, the matchmaker, the Petz Profile), so any other value is a spayed or neutered pet, in the
original as here, and the file is taken with its value. The copy of a pet that is given to other players (rehoming)
is stored with 1 in place of any other value that is not 0, and a pet met from another player must hold 0 or 1 in
both bytes. The dependent, pregnancy and offspring bytes of any file stay 0 or 1: they say which blocks follow in
the file.

Covered by `tests/petz/native-pet-mating.test.mjs` (pairs of bytes 7 and 1, 7 and 7, 255 and 2 refused; a male with
a 7 mates and the 7 is the mother, its byte kept), `tests/petz/native-pet-peer-relationship-update.test.mjs` (the same
pairs do not court; a male with a 7 does) and `tests/petz/browser-local-pet-files.test.mjs` (both layouts read with
sex bytes 0, 2, 7 and 255 and spayed bytes 2 and 255; the reader as called for another player's pet refuses them). Not run: a pet with such a byte played in a browser.
