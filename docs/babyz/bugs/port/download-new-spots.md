# A download could lose new chicken pox spots

A baby can arrive with empty spot lists and develop chicken pox later. The house kept the spots in the browser, but a downloaded `.baby` could carry the illness level into another house without the pattern of visible spots.

The [copy writer](../../../../web/babyz/care-fields.mjs) used to change only the signs of existing sizes. It can now add the [two spot lists](../../save-layout.md#illness-in-an-existing-file) to a copy. The comparison uses the variation saved with the baby. The adoption code can request a random draw or carry a different starting value. Restore checks each new size and paint number before applying the pattern to the browser record. The original lists stay empty in storage.

A change in eyelash color could also block the download from carrying the spots. The [layout reader](../../../../web/babyz/save-layout.mjs) allows palette changes in the balls, lines, upper eyelid and lashes because `SetChickenPoxLevel` (`0x597e0d`) finds the spots by paint diameter. Both appearance caches must still agree, and every paint row must match the stock variation. A color change made after downloading the baby still prevents Restore.

The [storage regression](../../../../tests/babyz/babyz-storage.test.mjs) imports a generated solo baby, gives it spots and sends the pattern to a second house with learned words and new toy memories. It compares a recolored baby's whole download with a copy changed only at the two lists and checksums. It checks that different paint data leaves the lists empty, that Restore refuses changed magnitudes and paint numbers even with valid checksums, and that a refused write leaves the earlier pattern intact.
