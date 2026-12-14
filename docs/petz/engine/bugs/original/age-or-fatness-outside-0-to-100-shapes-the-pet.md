# A saved age or fatness outside 0 to 100 shapes the pet without a limit

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

A pet file holding an age or a fatness outside 0 to 100 makes the original shape the pet with no limit. This page gives the evidence in the original program, the port's correction and the checks that verify it.

A pet's nine saved traits are energy, fullness, fatness, sickness, catnip effect, fleas, breeding drive, neglect and
age (`XBrain`, nine 44-byte records at `PetzInfo +9b0`). Each is written as four bytes and read back the same way
(`XBrain::StreamIn`, `45b930`), with no check. The game itself never stores a value outside 0 to 100: every change
goes through the trait's setter (`XBrain::SetVal`, `45b590`), which limits it. A value outside that range comes only
from a file changed with a hex editor, and the original loads it.

Most readers of a trait cope with any 32-bit value. They compare it with a threshold (adult from 30, newborn below
6, running away at the neglect limit), use it or a fraction of it as the odds of a percent roll, or change it through
the setter, which brings it into range. No reader found uses it as a table index, a divisor or a loop count. The game
also brings such a value into range by itself: saving a pet that is out passes all nine through the setter
(`PetSprite +910`), loading a pet that was last out more than half an hour ago sets energy, fullness, sickness, catnip
effect, fleas and breeding drive afresh (`LoadPetBiorhythms`, `57db10`), and the first launch of a day sets the age
through the setter.

Two uses turn the value into the pet's shape with no limit:

- `PetSprite::UpdateLinezFileStuff` (`57da00`) blends the adult and the juvenile appearance by the age. From 12 up
  the juvenile's weight is `100 - (age - 12) * 100 / 88`; below 12 the pet is also made smaller by `(12 - age) * 2`.
  An age of 120 gives the weight -22: every size, position and scale is carried 22% of the way past the adult's.
  An age of 100000 gives -113522: every difference between the two appearances is multiplied by more than a
  thousand, and with larger ages the 32-bit results wrap.
- `PetSprite::HandleBiorhythms` (`51e410`) maps the fatness to the body's fat setting (0 to 100, 50 in the middle),
  and `XBallz::SetFatness` (`456f30`) adds each ball's fat or thin difference in that proportion. A fatness of 255
  gives a setting of several hundred, several times the fat difference on every ball; larger values grow further.

The port takes the age in the first and the fatness in the second within 0 to 200: below 0 as 0, above 200 as 200
(`web/petz/native-pet-lnz-geometry.js`, `web/petz/native-pet-biorhythm-update.js`). From 0 to 100 nothing changes,
and from 101 to 200 the pet is drawn as the original draws it: an age of 120 blends past the adult shape (weight
-22) and a fatness of 120 gives more than the fullest body, until that pet is next saved and the setter brings the
value back to 100. The stored value is not touched: the trait keeps what the file held until one of the game's own
routines changes it, and the pet's file is written with it. The difference from the original shows only above 200
and below 0, where the port draws the nearest end. Why a limit there and not the original's arithmetic: neither how
the original's drawing behaves with sizes thousands of times too large or negative, nor whether the port's geometry
and drawing code (which stops the game when a number leaves the range its recovered routine handles) copes with
them, was established by reading. Not run: a pet with a value from 101 to 200 drawn in a browser.

File > File Manager accepts a pet with any 32-bit value in the nine traits, for the Petz 5 layout and for the Petz 3
and Petz 4 layout (whose reader never checked them), and so do the readers of the player's own stored pets
(`web/petz/browser-rehoming-pet-file.js`, the `ownPet` option). The file is kept as it is. The copy of a pet that is
given to other players is stored with each trait brought into 0 to 100
([Rehoming a pet](../../../interface/rehoming-and-sharing.md#rehoming-a-pet)).

Covered by `tests/petz/native-pet-lnz-geometry.test.mjs` (ages -2147483648, -1, 101, 120, 255, 100000 and
2147483647 blend as 0 or 100 and stay stored), `tests/petz/native-pet-biorhythm-update.test.mjs` (the same kinds of
fatness give the fat setting 0 or 100 and stay stored) and `tests/petz/browser-local-pet-files.test.mjs` (both layouts
read with such traits and unchanged; the reader as called for another player's pet refuses each of the nine).
Verification limits: the readers were classified by reading the port's code, which reproduces the original routines;
the original was not run with such a file, and no such pet was played in a browser.
