# Missing adoption dates showed January 1, 1970

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

A pet made in the AI Asset Editor could reach the [Petz Profile](../../help-and-profile.md)
with no adoption date. The profile treated an empty timestamp as the start of the Unix clock.
Depending on the local time zone, it displayed December 31, 1969 or January 1, 1970.

## How the date is recovered

When a pet joins the roster or the game reopens it, the
[pet file loader](../../../../../web/petz/native-pet-save-file-loading.js) checks the pet's own
family record. If it has no parents and neither date is set, the loader uses the time the
[local store](../../../../../web/petz/browser-native-pet-persistence.js) first saved the file
in Adopted Petz. This is the local import date for a pet from another game.
Later saves and renames preserve that time. The next regular save keeps the recovered date
in the pet's adoption field.

Recorded birth and adoption dates take priority. The profile, Family Tree and rehoming
details show the game's word for unknown when there is no date to display. The
[storage and profile tests](../../../../../tests/petz/browser-native-pet-persistence.test.mjs)
cover a live import, an existing undated pet and a later copy.
