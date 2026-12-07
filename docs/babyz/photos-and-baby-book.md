# Photos and the Baby Book

The camera button of the button bar takes a picture of a baby, which the player can save as a bitmap, hang in a new picture frame or put in a Baby Book, a small album that each baby keeps beside its photos. This page traces both in `Babyz.exe` and the files they write, then says what the prepared pages do instead and what an on-screen version would need. Neither needs a device beyond the screen and the disk.

## The camera button

A press on the bar's camera button only asks for a photo. `Sprite_BBar_X1::on_pic_button_pressed` (VA `0x652c2b–0x652c4c`) pushes shell request 9 and plays no sound. `PetzApp::HandleShlRequest_Photo` (VA `0x50e390`) marks the photo as wanted. When the photo dialog is already open and the game's window is in front, it brings the dialog forward instead and presses the dialog's default button, which is the take button the player used last (`DM_GETDEFID`). `PetzApp::DoWM_TIMER` (VA `0x50ba3f`) takes a wanted photo at the next timer tick, before it draws the frame, and calls `BabyPhotos::DoPhotoDialog` (VA `0x505342`) with the kind of photo that the dialog's take buttons kept last. The kind starts as a photo of one baby.

`DoPhotoDialog` takes the photo:

- A copy of the game that has not been bought shows string 7075, "You cannot take photos until you purchase Babyz.", and takes none.
- It lists the babies that are out and not hidden. With none, warning 0x20 says that no baby is out to photograph, or warning 0x47 that they are all behind the door or hidden inside something.
- It photographs the baby it photographed last while that baby is still listed, and the first listed baby otherwise. Take Other Babyz Photos moves on to the next listed baby in the order of adoption, and Take All Babyz Photos takes the rectangle around every listed baby.
- The hand plays foley sound 15. For a sprite whose flavor has no sounds of its own, `AlpoSprite::PlayFoleySound` (VA `0x643791`) plays that as sound 62 of the global sound list, `camera.wav`.
- It draws the picture into memory (`XDrawPort::OpenScreenDrawPort`, `XStage::DrawPicture`, `CloseScreenDrawPort`) and pushes event 38 to every character (VA `0x505c54–0x505ca7`). Without memory for the picture, warning 0x1e asks the player to quit other applications.

## What the photo shows

`BabyPhotos::GetPhotoRectAndList` (VA `0x504e17`) starts from the baby's rectangle, or the rectangle around every listed baby, and widens it by the baby's control sprite (`ScriptSprite::GetControlSprite`, slot `+0x174`). Every sprite that can be photographed (`AlpoSprite::GetPhotable`, slot `+0x1f4`) and whose rectangle overlaps the baby's joins the photo, and the photo widens to hold it whole. A sprite of toy type 19, which `Sprite_Crib::InitCrib` (VA `0x670c08`) gives the crib, joins only while the background is included (VA `0x50500f–0x50505b`). The right edge is then rounded up to a multiple of 4 pixels (VA `0x5052ab–0x5052db`).

`XStage::DrawPicture` (VA `0x4f66fb–0x4f6802`) copies that rectangle of the screen while the background is included. Without the background, it fills the rectangle with palette index 245 and draws only the joined sprites on it.

## The photo dialog

Unless Auto Save is on, the photo opens dialog 135, `Babyz Photo Shoot`, which shows the picture and its size in kilobytes ("Do you want to save this photo? It will take %dK of disk space.", string 7006). `BabyPhotos::PhotoDlgProc` (VA `0x504189`) handles its buttons. The dialog is modeless (`CreateDialogParamA`, VA `0x505f72`), and a camera press while it is open takes the next photo into it. Take Another Photo needs a listed baby when the dialog opens, and the other two take buttons more than one.

| Button | What it does |
| --- | --- |
| Take Another Photo | Photographs the same baby again. It is the default button at first. |
| Take Other Babyz Photos | Photographs the next baby. |
| Take All Babyz Photos | Photographs every baby at once, and the camera button keeps doing so until another take button is used. |
| Save | Keeps the two check boxes, asks for a name in a `Select Photo Destination` box for Windows bitmaps, which proposes the next free BabyPix name (`BabyPhotos::MyGetSaveFileName`, VA `0x503da9`), saves the photo there and closes the dialog. |
| Put in Babybook | Puts the photo in a Baby Book ([below](#a-photo-in-the-baby-book)). |
| Put in new picture frame | Keeps the two check boxes, saves the photo under the next free BabyPix name and shows it in a new Red Picture Frame, which it puts in the room at the middle of the game window's width (`BabyPhotos::on_add_photo_to_new_photo_frame`, VA `0x503f44`). With the folder at its limit it does nothing. |
| Cancel | Closes the dialog. |
| Help | Opens the help file. |
| Include background in photo | Chooses the background for the next photo. The dialog keeps it as `Include Background in Photos` when it closes. |
| Auto Save Photos | Kept as `Auto Save Photos` by Save and Put in new picture frame. |

`BabyPhotos::SavePhoto` (VA `0x503bec`) writes the picture as a Windows bitmap. When Windows refuses, warning 0x1f names the Windows error and asks the player to check the free disk space.

**Auto Save.** With Auto Save on, the photo opens no dialog and is saved at once under the next free BabyPix name (VA `0x505de2–0x505f60`). `BabyPhotos::GetUniquePhotoName` (VA `0x503cd3–0x503da6`) creates the `BabyPix` folder in the game's folder and tries `babyz0.bmp`, `babyz1.bmp` and on, and takes the first name that no file has. It stops trying after 50 names past the limit and accepts a name only below the limit, 256 by default (`CDlgGlobals::CDlgGlobals`, VA `0x4cd739`), which `CDlgGlobals::LoadGlobals` (VA `0x4cd90d`) reads from `Max Auto Save Photos` in the game's data file. At the limit, warning 0x21 says that no more photos can be saved automatically, and the dialog opens instead. The warning names one photo more than the folder holds ([the bug](bugs/original/the-photo-limit-warning-names-one-photo-too-many.md)).

## The Baby Book

The Babyz menu's Open Baby Book... (command 20060) opens dialog 203, `Choose Baby Book`, unless a book, this chooser or the chooser of a photo's book is already open (VA `0x50c9d8–0x50ca64`, `ChooseBabyBook::start_choose_baby_book_dialog`, VA `0x501e2f`). The list holds the adopted babies' names, then the other folders of `Baby Book`, found with the pattern `*.` (VA `0x501d9e–0x501e2e`, `add_orphan_baby_books_to_list_box`, VA `0x501c53`). A book whose name is no adopted baby's therefore appears as well. OK opens the chosen book at its last page (`BabyBook::open_baby_book_at_last_page`, VA `0x4fd25d`) in dialog 199, which `BabyBook::start_baby_book` opens as a modal window (VA `0x4fd1fe–0x4fd25c`).

**The file.** A book lives in `Baby Book\<name>\<name>.babybook` in the game's folder (`BabyBook::get_baby_book_file_name`, VA `0x4fcd9e–0x4fce38`). It is a text file of pages, each three lines or more:

1. the photo's file name, up to 255 characters,
2. the caption, up to 4095 characters over any number of lines, ended by `¤` (0xA4) and a line end,
3. `@@@@@@@@`.

A photo name that starts with `§` (0xA7) names a photo saved in the book's own folder, and the rest of the name follows the folder (`strip_snapshot_filename_flag`, VA `0x4fd91c–0x4fd9b7`). Any other name is a path the player chose. `read_in_all_data_from_file` (VA `0x4fcec4–0x4fcfc6`) reads at most 100 pages. It opens the file through `open_baby_book_data_file_for_reading` (VA `0x4fd150–0x4fd1b7`), which opens an existing file with `r+` and creates a missing one with `w+`, so opening a book creates its file. `write_out_all_data_to_file` (VA `0x4fcfc7–0x4fd08e`) writes the whole book again when it closes (`BabyBook::close_baby_book`, VA `0x4fd1e3`).

**The page.** The book's title reads "Baby Book for <name>" (string 7869, `update_title_text`, VA `0x4fe1a6–0x4fe25b`). Below the photo, the caption can be edited, and the book keeps an edited caption when the page changes (`save_current_page_to_memory`, VA `0x4ff664`). The line at the bottom reads "Pg 2/5" (string 7870), "Cover Page" before the first page (string 7872), or "< Empty Book >" in a book without pages (string 7871, `update_page_navigation_info_text`, VA `0x4fe25e`). `BabyBook::update_photograph` (VA `0x4fdc09`) draws the page's photo with tape at its corners (`update_scotch_tape_corners`, VA `0x4fdbfc`), and bitmap 205 of the executable when the file is missing (VA `0x4fdd0d–0x4fdd25`). The book has its own buttons for File, Close, Previous and Next, drawn from the executable's bitmaps.

**The File button** opens menu 200, and `BabyBook::handle_menu_command` (VA `0x5013a2–0x50147d`) runs its items through the table at VA `0x501480`:

| Item | Command | What it does |
| --- | --- | --- |
| Add Page to End | 20061 | Asks for a Windows bitmap with "Please select file to add to end of babybook" (string 7874), starting in the `BabyPix` folder (`get_baby_photo_directory_name`, VA `0x4fccbf–0x4fccef`). It adds the bitmap as the last page with the caption "FILL THIS IN!" (string 7868) and shows that page (`on_add_baby_book_page_to_end`, VA `0x500ee1–0x50100c`). |
| Insert Page | 20051 | Asks for a bitmap the same way and inserts it before the page shown (`on_insert_baby_book_page`, VA `0x500d22`). |
| Delete this Page | 20052 | Asks "Are you sure you want to delete this page from the baby book?" and deletes the page (`on_delete_current_page`, VA `0x5010f5`). For a photo in the book's folder, it also asks whether to delete the file (`delete_page`, VA `0x4fee7b`). |
| Move Page | 20053 | Asks for the new place in dialog 204 (`on_move_baby_book_page`, VA `0x500adc`). |
| Change Photo | 20062 | Asks for another bitmap and puts it on the page, and asks whether to delete a replaced photo of the book's folder (`on_change_photo`, VA `0x501146`). |
| Export Photo to Disk | 20054 | Copies the page's photo to a file the player names (`on_export_photo`, VA `0x50100d`). |
| Navigation | 20056 to 20059 | Goes to the previous, next, first or last page. |
| Close Baby Book | 20055 | Closes the book and writes it. |

A book holds at most 100 pages. Adding or inserting a page into a full book shows warning 100, which says that the book already has the maximum of 100 pages.

## A photo in the Baby Book

The photo dialog's Put in Babybook button passes the photo to `ChooseBabyBookToAddPhotoDialog::start_add_to_baby_book_dialog` (VA `0x502e29`) unless a book or a chooser is open.

- **A photo of one baby** goes into that baby's book (`add_single_baby_photo`, VA `0x502f1c–0x5030a6`). The photo is saved in the book's folder as `<name> - 1.bmp`, `<name> - 2.bmp` and on, under the first free number (`get_unique_photo_filename_for_baby`, VA `0x502d0c–0x502e26`). The photo dialog closes, a page with the caption "FILL THIS IN!" is added at the end of the book (`BabyBook::add_new_page_to_end_of_book`, VA `0x4febdd–0x4fec88`), and while no book and no book chooser is open, the book opens at that page. A full book shows warning 100 and keeps the saved file without a page (`add_new_page_to_end_of_particular_baby_book`, VA `0x4feb66`).
- **A photo of every baby** opens dialog 201, `There are multiple Babyz in the picture...`, with the books of the babies in the room, all of them chosen, and a caption for every copy (`initialize_list_box`, VA `0x502a91`). Add Photo saves a copy in each chosen book's folder and adds a page to each with that caption, then closes both dialogs and opens the last chosen book (`on_multiple_babies_add_photo_button_pressed`, VA `0x503141`).

## In the browser

The prepared pages draw the bar without its camera button and have no Babyz menu and no Baby Book ([what the house page leaves out](travel.md#what-the-house-page-leaves-out)). The Nursery's Red Picture Frame shows a bitmap that the player chooses from the computer ([the picture frame](nursery.md#first-entry-toy-placement)).

Neither the camera nor the book needs a device, so an on-screen version is a matter of building them. A photo needs one picture of the room as the page draws it, of the baby's rectangle and the sprites that overlap it, with or without the backdrop. The book needs a store for its pages in the browser and a window with the book's pages and its File menu. The project keeps pictures as JPEG XL inside the game and reads or writes original formats only at import and export, so a photo would be kept as a picture and a book as a record of its pages, and the BMP files and `.babybook` text would belong to Local Files. File > Picture Gallery, which Petz 5 and Oddballz share, keeps the pictures of both games ([Picture Gallery](../interface/picture-gallery.md)). Whether the Babyz photos and books go there is open.

## Checks

- With `BABYZ_GAME_DIR` set, [`test_installed_media.py`](../../tests/babyz/test_installed_media.py) checks the routines cited on this page through the executable's export table and the baby's vtable, compares the bytes of every range cited here and the strings that the cited instructions name, and follows the File menu's table to each item's routine. It checks the photo dialog and its default button, the book choosers, the Baby Book's dialogs and menu, the Babyz menu's Open Baby Book... item, the strings and warnings quoted here by their numbers, bitmap 205 and `camera.wav` at sound 62 of the global sound list. Run it with `python -m unittest tests.babyz.test_installed_media`.
- Routines cited only by their start address were read in the decompiled reading aid. The comparison checks their addresses but does not decode them.
- No photo was taken and no book was opened in the running original game. The reference installation holds no book and no photo, so the book's format was read from the code only.

## Not established

- What the baby's control sprite is, which sprites can be photographed (`AlpoSprite::GetPhotable` reads byte `0x3dde`, and other classes may answer otherwise), and the colour of palette index 245 in a room.
- What the characters do with event 38.
- The hand's flavor, on which the camera sound depends.
- How the game decides that it has been bought.
- What the help file says about the camera and the book.

## Bugs

### Original

| Bug | Summary |
| --- | --- |
| [The photo limit warning names one photo too many](bugs/original/the-photo-limit-warning-names-one-photo-too-many.md) | Auto Save keeps 256 photos by default, and its warning says that no more than 257 can be saved. |
