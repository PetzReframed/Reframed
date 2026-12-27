# A downloaded baby could forget a playmate

[Documentation](../../../README.md) · [Babyz](../../README.md)

Two babies could recognize each other after a room change or a ZIP restore, then act like strangers after their individual `.baby` files moved to a new house. The house kept meetings by browser identifier. The downloaded files still had the original lists, which could be empty.

[Native downloads and exports](../../storage.md#play-together) now match each known playmate to its unique file identifier. The [writer](../../../../web/babyz/care-fields.mjs) updates the last interaction, adds new meetings and records hits. When two imports share an identifier or a partner has no export identity, **Back Up** keeps the browser records.

A basic-care import may have a valid identifier in its header even when its meeting list cannot be read. If another baby uses the same identifier, the house used to match that second baby by mistake. The [house](../../../../web/babyz/storage.mjs) reserves both babies' identifiers even while one is at Grandma's. It checks again after a Restore prompt in case another tab changed the household. Other babies with unique identifiers still match.

The same rule applies when a stock baby switches back to **Default** after an export. A copy imported from that export shares the original identifier. Changing appearance used to hide the original from the check and give the copy its friend's recognition. Both now keep their own browser records.

[Generated cases](../../../../tests/babyz/babyz-storage.test.mjs) take the pair to another house and check that an unchanged inactive file keeps every byte. They also check that restoring a changed list leaves the other baby's memories alone and that an older, unchanged list preserves newer meetings.

The [stock transfer comparison](../../../../tests/babyz/check_original_transfer.py) runs the original loader and writer on all sixteen forms with both lists empty and again with a greeting and a hit. It checks the saved bytes, including the garment names after the two lists. It does not run the Windows game.
