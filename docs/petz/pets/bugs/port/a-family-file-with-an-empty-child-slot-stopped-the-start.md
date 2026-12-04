# A family file with an empty child slot stopped the start

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A mother saved after only part of her litter grew up has a file whose saved children do not fill her count, and
reading it stopped the game at start-up. The player could no longer start the game. This page gives the failure, its
cause, the recovery the port reads such a file with, and the checks that cover it.

## Failure

A litter that the Cheat Options' Grow up had left with kittens of different ages came out, and the restoration made
only the older kittens independent
([how that happened](../../../interface/bugs/port/growing-up-part-of-a-litter-stopped-the-game.md)). The mother then
left, as a mother does when any child grows up, and was saved. On the next start, loading the adopted pets stopped the
game with "Native runtime memory requires in-bounds byte view." in `readAppearance`, reading one of her saved
children (`readOffspring`, from `loadAdoptedPetsForLaunchTask`).

## Cause

Restoration `4d1590` clears the slot of each child it makes independent and leaves the mother's `+5bb8c`, the size of
her litter, as it was. The PetzInfo writer (`PetzInfo::StreamOut`, `4db450..4db7c5`) writes `+5bb8c` and later a
has-children byte taken from the first slot alone (`+5bc10`). It then writes one record for each child among the first
`+5bb8c` slots, skipping the empty ones. The reader (`4dbd3a..4dbe80`) skips the records when the byte is clear
(`4dbd4b`) or the count is not positive (`4dbd61`), and otherwise reads records until it has read `+5bb8c` of them
(`4dbe70..4dbe80`). `tests/petz/test_native_petz_info_offspring_reading.py` pins those instructions. A litter whose
first child stayed while later ones grew up therefore holds fewer records than its count. The reader then took the mother's own
tail (from `+5bc44`, her mini-game scores) and the pictures after it for the next child. That child's appearance
counts were garbage and the read ran outside the appearance block. A litter whose first child grew up while a later
one stayed has a clear byte with records after it, which the reader takes for the tail.

The bad file was written by the mother's own save as she left after the restoration: Pet `+6c(1)` in `4d1590`, then
her destructor `4d0220`, `57f770` and `SaveAnAdoptedPet` `4d9d20`. Its bytes and checksums are complete. The save of
command `411770` comes after the Growing Up dialog, which had already stopped the game. In the original game a litter
grows up together, and a child's slot empties only when that child grows up, so its slots are all filled or all empty.
Its own reader would misread both layouts in the same way, taking the tail for a child (and writing past the
0xa44-byte appearance block) or a child for the tail. There is therefore no original reading to match.

## Fix

The port reads such a file exactly (`web/petz/native-petz-info-tail-reading.js`):

- Every saved PetzInfo record begins with the marker `p.f.magicpetzIII` that the base writer puts first, and the tail
  after the records never does. The reader takes the record that the has-children byte promises for the first slot.
  It reads a further record only while the next bytes are that marker. It looks at them without reading them, through
  the stream service `peekNativePetSaveStream` (`web/petz/native-pet-save-input.js` and
  `web/petz/browser-runtime-filesystem.js`). With a clear byte, records that follow are read into the slots after the
  first, which stays empty.
- Read so, the PetzInfo writes the same bytes again. The payload checksum (`+0x31e`), which `4d8150` verifies by
  writing the PetzInfo again, confirms that nothing was dropped or misplaced.
- Once the checksum has verified it, the litter moves to the first slots and `+5bb8c` becomes the number of its
  children, as a litter of that size is saved (`compact`, called by `web/petz/native-pet-save-deserialization.js`). The
  mother's next save is then a file that the original reader also reads. A child behind an empty first slot also comes
  out with her again, since `4d1270` restores children only when the first slot holds one.

A well-formed file reads as before. A host without the peek service gets the original reader. The file itself stays
as it is until the mother is next saved. Starting without the unread child was not chosen. The file is not damaged,
only laid out in a way the reader misjudged. Leaving the child out would lose it, and the payload checksum would then
fail, so the mother would not load either. Grow up no longer splits a litter, so new files of this kind are not made.

## Checks

The tests below were written with the fix and had not been run when this page was written.

- `tests/petz/native-petz-info-offspring-reading.test.mjs` uses pets built through the port's adoption and needs the
  imported originals. A mother written with her first child and the later slots empty reads back. So does one with an
  empty slot between two children, and one with an empty first slot and two children after it. Each takes every byte
  and writes the same bytes again. Compaction gives such a litter its first slots and its own count, and the next write
  is the file of a litter of that size. An intact litter, and a mother whose litter all grew up, stay as they are.
  The stand-in cases show that a record which does not follow ends the offspring, and that without a peek service
  every counted record is read.
- `tests/petz/native-pet-save-input.test.mjs` and `tests/petz/browser-runtime-filesystem.test.mjs`. A peek copies the
  next bytes and moves nothing, and a deferred file still yields no byte past its head.
- `tests/petz/browser-cheat-grow-up-original.test.mjs`, which needs the imported originals. A litter born through the
  port, split as the earlier cheat left it, is restored by the game. The mother's file then reads back with one child.
  The next start with that file brings her back with that kitten, and what she saves next is read even without the
  recovery.
