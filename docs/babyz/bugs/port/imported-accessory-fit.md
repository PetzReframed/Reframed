# An imported baby's accessories lost their fit

The house used the same fit for a hat even when an imported baby carried a
custom position and size for hats. The picture and the area where the hand
could take the hat off both missed the adjustment.

## How the original uses the fit

`Linez::StreamInCache` (`0x4b9fb3`) keeps the saved appearance text at
`+0xad4`. For both appearances, `LnzInfo::Load` (`0x5e8ccf`) calls
`LoadLinezFile`. Its reader, `ReallyLoadLinezFile` (`0x4bc096`), passes
that text to `SetupCache` (`0x4603b6`) and looks for `[Adjust Clothing]`.

`ClothingAdjustment` (`0x442a70`) reads a garment kind, three whole
offsets and a scale. The kind must match the spelling and case in the
[kind table](../../clothing.md#the-clothing-modules) (`0x43bce0`).
`StreamOut` (`0x442dce`) writes one row per adjusted kind.
`Linez::Average` (`0x4c234e`) also averages these adjustments.

`AddClothingInfo::Parse` (`0x43ecae`) stores the kind with the garment's
scales. A bow tie uses `NoseThing`. Both wings and tails use `Tail`.
When the garment goes on, `Linez::FixupAddBalls` (`0x4c063b`) looks up
the adjustment by kind. It multiplies the fit by the saved scale before
working out the separate factors for points and diameters
(`0x4c0766–0x4c0781`).

The three shifts move each point after rounding (`0x4c0971–0x4c09c0`).
They follow the parent ball's axes. At `0x487af3` the game turns this
adjusted offset by the parent ball's frame angles before adding it to
the parent position. A hat's shift turns with the baby's head.

The order of the multiplications matters even for an ordinary hat.
For a ball scale of 0.7 and a fit of 1.25, the combined factor is 0.875.
A diameter of 12 becomes 10.5 and rounds to 11. Multiplying the diameter
by 0.7 first could leave the result just below 10.5 and round it to 10.
The [preparer](../../../../tools/babyz/clothing.py) and live model now
combine the factors first.

## What the house accepts

The [reader](../../../../web/babyz/save-layout.mjs) requires two identical
appearance records. The [live model](../../../../web/babyz/live-models.mjs)
also checks the saved model name. An unknown or repeated kind, a duplicate
section or a malformed row leaves the entire table unused. The house bounds
each offset to −96 through 96 and the scale to 0.5 through 1.5 to limit
the resulting frame size.

[Dressing](../../../../web/babyz/clothing.mjs) applies the fit only to
garments that add balls. Clothes in the hand and other babies retain their
own shapes. The reader leaves the original bytes alone.

The [generated saves](../../../../tests/babyz/house-appearance.test.mjs)
cover a replacement hat, a bow tie, wings, unadjusted glasses, the pickup
area before and after a turn and a new portrait. The
[clothing comparison](../../../../tests/babyz/test_installed_clothing.py)
checks the original calls and the scaling and translation instructions.
The [layer comparison](../../../../tests/babyz/test_installed_face_layers.py)
checks the parent rotation. The stock appearance resources inspected had
no such adjustments. The running original game remains unverified.
