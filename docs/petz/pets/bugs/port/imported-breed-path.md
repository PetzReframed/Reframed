# Imported bunnies and pigs could fail to come out of the Case

A pet could appear in the Case but give a missing breed message when selected.
The [Case](../../../../../web/petz/native-case-pet-admission.js) looks up the path
and selector from the saved header. A bunny imported with `\Resource\Catz\Bunny.cat`
could be loaded in a game where only `\Resource\Bunnyz\Bunny.bunny` was
mounted. The same mismatch applied to `Pig.dog` and `Pig.pig`.

The [save reader](../../../../../web/petz/native-pet-save-deserialization.js) checks
the original header checksum first. It then resolves the two built-in breeds to
their [mounted paths](../../../../../web/petz/native-pigs-bunnies.js) in memory,
both when listing pets and when loading them. Existing imports get the correction
when the roster is read again. Changing the adoption switch during play does
not move the mounted files.

[Generated save tests](../../../../../tests/petz/native-pet-save-deserialization.test.mjs)
cover both path directions, the Case catalog lookup, damaged headers and a custom breed.
