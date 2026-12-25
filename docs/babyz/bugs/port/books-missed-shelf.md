# A book released beside the Nursery shelf opened on the floor

A gentle release with the centre of the held book just beside, above or below the [Nursery shelf](../../nursery.md#nursery-inventory) left the book in the room. The page used the rectangle that clips the covers to decide where a book could go back.

`SpriteCloset::GetDropTest` (VA `0x6618b3`) asks slot `+0x3f0` for the return rectangle. The [Nursery bookshelf](../../rooms.md#closets) overrides that slot at VA `0x67fdcc`. The [closet preparer](../../../../tools/babyz/closet.py) now extends the return rectangle 30 pixels on each side and 50 above and below. A press to take a book still uses its own slot.

The [stock comparison](../../../../tests/babyz/test_installed_closets.py) checks the override, the ordinary closet routine and four rooms' return rectangles. The [generated pages](../../../../tests/babyz/test_picture_books.py) use a shelf at a different location and check the clip, pickup slots and return area separately. The [hand tests](../../../../tests/babyz/picture-books.test.mjs) cover all four edges and the change from a gentle release to a throw at 30 pixels per update. With the open red [Toy Chest](../../rooms.md#the-travelling-toy-chest) against the left wall, it gets first choice at column 147. At column 148 the shelf takes the book.
