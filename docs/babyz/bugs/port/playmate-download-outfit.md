# File Manager downloaded a playmate's previous outfit

A baby imported in a bubble suit changes into a diaper on entering the house. The original save still has the suit. When that baby joined as a playmate, File Manager read the saved outfit, so the download could show clothes the baby had already taken off.

[File Manager](../../../../web/babyz/storage-page.mjs) now asks the [playmate in the room](../../../../web/babyz/house-playmates.mjs) for a copy. The saved file stays intact and the current baby stays selected. A baby that has yet to join still downloads with its saved outfit.

Stock adoptions can also start with different clothes after arrival. Both **Download adoption** and **Export .baby** read the outfit on the baby in play. The native portrait and garment record use the same snapshot. An outfit the house cannot load stops the download before it writes a file.

The [storage check](../../../../tests/babyz/babyz-storage.test.mjs) creates an import with all three parts of the bubble suit. It checks the unchanged download before the visit, the diaper during play and a new change of clothes. The [playmate check](../../../../tests/babyz/house-playmates.test.mjs) checks that each request reaches the right baby.
