# A download could miss new toys after a baby developed preferences

A baby imported from a `.baby` file could learn about a new toy in the house and then investigate it all over again after a download and import. This happened when an earlier association had a nonzero score or the baby already knew another goal.

The [reader](../../../../web/babyz/save-layout.mjs) used to require a byte-for-byte match with a newborn's neutral connections. It now checks the [sprite and goal lists](../../save-layout.md#associationmatrix) against one another. The [download](../../../../web/babyz/care-fields.mjs) appends each introduction at strength zero. The browser keeps its original copy. A malformed list or a file that also holds a dependent keeps the original table on download. Use **Back Up** for these babies.

[Generated transfers](../../../../tests/babyz/adoption-tail.test.mjs) exercise download and restore with scored goals, another baby's identifier, negative classes and broken links. The [original format comparison](../../../../tests/babyz/check_original_transfer.py) includes a generated dislike alongside a new, neutral class. It checks the reader and writer in isolation. Playing the changed baby in the Windows game remains unverified.
