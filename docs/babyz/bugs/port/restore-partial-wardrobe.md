# Restore skipped clothes a partial download could carry

An imported baby wearing unavailable socks could take off a hat and leave
it out of a downloaded `.baby` file. Putting the hat back on and restoring
that download brought back the saved care but left the hat on.

The [writer](../../../../web/babyz/care-fields.mjs) had already checked the
file by reproducing every byte. Restore then skipped the whole outfit if
even one garment was unavailable. The original `Clothing::SaveClothingSpec`
stores garments by kind (`0x441a26`). `IsBeingWorn` checks accessories
8 through 17 independently (`0x440afb`).

The [house](../../../../web/babyz/storage-page.mjs) uses the same
[clothing rules](../../clothing.md#taking-an-outfit-with-a-saved-baby)
for download and restore. It keeps the browser choices the download
could not represent, then checks that the combined outfit produces
the exact file again. If that fails, the whole browser outfit stays.
The imported garment bytes stay intact in either case.

The [wardrobe tests](../../../../tests/babyz/partial-wardrobe.test.mjs)
generate a baby with a dependent and change the linked clothes and
independent accessories. The [house tests](../../../../tests/babyz/babyz-storage.test.mjs)
cover cancellation, a modified unavailable garment, another download
after reopening the house and a browser outfit with an incomplete suit.
