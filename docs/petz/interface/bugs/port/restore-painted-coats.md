# Restore Original Colors left painted fur looking different

After painting a Bunny or another pet with textured fur, **Restore Original Colors**
could leave the coat looking flat or the wrong shade. The [Petz Profile](../../help-and-profile.md)
picture could still show the paint. Taking the pet out of the Case again restored
the coat.

[Painting](../../../../../web/petz/native-ballz-color.js) can remove a texture or
replace it with one that accepts a new color. Restoring the palette values alone
left the replacement in the live drawing data.

[Color restoration](../../../../../web/petz/native-pet-color-restore.js) now uses
the same [texture loader](../../../../../web/petz/native-ballz-textures.js) as
the Case for each painted part before clearing the paint flags. Unpainted parts
keep their textures. The [profile dialog](../../../../../web/petz/native-petz-profile.js)
repaints after the new portrait is captured.

The [coat tests](../../../../../tests/petz/native-ballz-color.test.mjs) cover
removed and replaced textures, including repeated painting and restoration.
The [profile test](../../../../../tests/petz/native-pet-color-restore.test.mjs)
checks that the portrait is ready before the dialog repaints.
