# A closed book missed the chest beside the Nursery shelf

Letting go of a closed Alphabet Book over the open red toy chest at the left edge of the Nursery could put it back on the bookshelf. This happened when the page moved the book inward to leave space for the open spread before deciding where the player dropped it.

`AlpoSprite::RunClicks` asks each sprite's drop test at VA `0x640a78` before the toy's own release at `0x640c83`. The [toy module](../../../../web/babyz/intercom.mjs) uses the frame still in the hand for these tests. A book left in the room opens within reach. Keeping the loose book fully visible is a browser choice. The original room's boundary extends beyond the visible edges (`Area::GetWorldBoundary`, VA `0x68722e`).

The [stock comparison](../../../../tests/babyz/test_installed_picture_books.py) checks the (300, 300) hold point, the final grabbed frame and the first spread. At hand position (34, 250) the closed book's centre is (78, 320). The chest spans columns 0 through 147. Fitting the open spread first moved that centre to (159, 320), inside the [Nursery shelf](../../rooms.md#the-closets).

The [book tests](../../../../tests/babyz/picture-books.test.mjs) check that drop and the last chest column, where the chest still takes the book. The next column belongs to the shelf's [return area](books-missed-shelf.md). Below both containers the book opens in the room.

The same issue could send a dirty diaper into the [pail](../../clothing.md#the-diaper-genie-on-the-pages) when the player let it go below the opening. The [pail tests](../../../../tests/babyz/diaper-genie.test.mjs) check the last accepted row and the first row below it, where the loose diaper stays in the room.
