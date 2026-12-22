# A Baby Book lost the names of missing photos

Import a book before gathering all of its bitmaps. The pages with missing photos kept their captions, but each lost its photo's filename. After editing captions or moving pages it was hard to tell which file belonged to each page. Importing the book again could replace those edits.

The original `BabyBook::update_photograph` (VA `0x4fdc09`) checks the file when it redraws the page and shows bitmap 205 if the file is absent. [File Manager](../../../../web/babyz/local-files.mjs) now keeps an unresolved bitmap's filename without the original folder. The [book](../../../../web/babyz/book.mjs) offers **Find** below bitmap 205. A later upload with the same name can be a different picture, so the player chooses the photo for each page. Changes to the gallery item or book during the choice stop the replacement.

When an import has to compare or add bitmaps, it checks the selected photos again before saving the book. A damaged gallery entry or a photo replaced during the import leaves the affected page waiting for the player to choose a picture. A page without a photo can show bitmap 205 even if the gallery is unavailable.

The [file tests](../../../../tests/babyz/babyz-local-files.test.mjs) cover separate folders, gallery changes during an upload and numbered original-game exports. The [book tests](../../../../tests/babyz/babyz-book.test.mjs) move an edited page through a house backup. The [window tests](../../../../tests/babyz/babyz-book-window.test.mjs) cover an unavailable gallery, a renamed gallery label, cancellation, an intervening replacement and two pages awaiting the same filename.
