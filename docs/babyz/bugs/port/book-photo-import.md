# A Baby Book import could give two photos the same filename

A book can refer to both `Garden.bmp` and `Garden (2).bmp`. If the Picture Gallery already held another picture called `Garden.bmp`, File Manager chose `Garden (2).bmp` for the first incoming picture. The second write failed because that name was now taken. The first picture remained in the gallery without the new book. Importing a book again could also keep adding numbered copies of the same photo.

[File Manager](../../../../web/babyz/local-files.mjs) reserves filenames from the upload and all its pages before adding any book photos. When it finds a different picture under a name, it checks numbered names in order. A matching gallery content ID lets it reuse an earlier copy. Otherwise it takes a free name. The [gallery](../../../../web/shared/browser-game-photo-gallery.js) still checks that each new name is free at the time of the write.

Two different bitmaps with the same filename in one upload give a page no way to choose between them. File Manager refuses the conflicting bitmaps and the books that refer to them. The player can upload each book separately with the photo it needs.

The [File Manager checks](../../../../tests/babyz/babyz-local-files.test.mjs) use generated books and bitmaps. They check which picture each page shows, the bytes kept for each picture, the result of importing the same book again and the refusal of an ambiguous pair.
