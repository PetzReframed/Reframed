# File Manager refused custom clothing with a different shape

[File Manager](../../local-files.md) | [Interface bugs](../../README.md#bugs)

A garment built from an existing hat can use the Shirt slot and attach
to a different part of the pet. File Manager compared the new garment
row by row with the original hat. Even a valid model with its own
closet ID failed that comparison.

The [item reader](../../../../web/petz/browser-item-file.js) checks a
self-contained Add Clothing model against the
[clothing slots](../../../../web/petz/native-clothing-categories.js).
The first ball attaches to the pet. A cat and a dog can use separate
anchors. Each following ball refers to an earlier ball in the garment,
and lines must join two distinct balls in that model. The game uses
the checked rows while File Manager keeps the original upload for download.

Some custom bows also failed with “Invalid item geometry row.” The
reader expected three size values and rejected the thin right outline
used on one side of the bow. The
[clothing parser](../../../../web/petz/native-lnz-clothing-added.js)
accepts a trailing `-1 -1` after the sizes to use all the balls and lines
in the model. The [renderer](../../../../web/petz/native-thin-circle.js)
uses outline type `-2` for a one-pixel right edge. File Manager accepts
both conventions for custom garments and rejects an incomplete pair
or an explicit count that could resize the model during attachment.

A second check rejected resized Petz 4 closet pictures because it
expected the original unpacked pixel offsets. The
[filmstrip converter](../../../../web/petz/browser-item-sprites.js)
checks each offset against the total area of the preceding frames
in its sequence. Frame counts, sequence names and encodings still
have to match the stock animation.

The [import tests](../../../../tests/petz/browser-item-file.test.mjs)
decode both species, check the stock replacement restriction and
reject broken attachments, texture references and frame offsets.
