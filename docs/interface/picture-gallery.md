# File > Picture Gallery

[Documentation](../README.md) | [Interface](README.md)

File > Picture Gallery holds the pictures a player keeps in this browser. Petz, Oddballz and Babyz share the gallery controls. Petz 5's camera, postcards and pet pictures are described in [Petz Photo, postcards and pictures](../petz/interface/petz-photo.md).

Right-click a thumbnail or an open picture for actions on that picture alone. Other checked pictures stay selected. With the grid or viewer focused, Shift+F10 opens the menu, the arrow keys move between actions and Escape dismisses it.

Choose **Copy Picture** from the menu or the details panel, or press Ctrl+C (Command+C on Mac). The clipboard gets the full-size PNG with transparency, regardless of the zoom level or download format. If the browser blocks clipboard access, use **Download** instead.

Search and sort reuse the current catalog’s room choices and thumbnail cache. When the catalog changes, the gallery recounts rooms and matches cached thumbnails by picture key and stored revision. Replacing a photo under the same filename clears its old selection and prevents a late thumbnail from displaying the previous image.

A multiword search reads each eligible picture’s title once. Sorting by name reuses the same normalized titles for that listing, preserves numerical order for names such as `Rover 2` and `Rover 10`, and orders equal titles newest first. A four-photo test reduced title reads from twelve to four across search and sort.

**Picture Gallery...** (a port addition, command 61404, control key `menu.file.picture_gallery`) is the File menu's
row under Local Files...; it is the first row in the page's own File menu before Run and after Close. It opens a classic window
inside the game area with the pictures the player keeps in this browser: the photos and postcards the game saved
([Petz Photo](../petz/interface/petz-photo.md#petz-photo-the-case-camera)) and the pictures put into picture frames and the Wild West's Wanted
Poster. Bitmaps in `C:\Uploads` and the skins of [File Manager](local-files.md#file--file-manager) are not in it. Nothing is
uploaded; every picture is kept as before ([storage](../petz/interface/file-storage.md#pictures-kept-as-jpeg-xl)). It also opens from
an alternate press on the Case's camera button, from the Petz Photo dialog's **Gallery** button ([above](../petz/interface/petz-photo.md#petz-photo-the-case-camera)) and from Select a Picture's **Picture Gallery...**.

**The window** is a classic port window that takes most of the game area (about 1000 by 720 pixels), one size
whatever it shows. From the top: a toolbar, a selection bar, the grid with the details panel beside it, and a
bottom row with the status lines. Close and Help share this row. Close, the title-bar X and Escape leave the picker without choosing a picture.

**The top area** (the toolbar and the selection bar) is two rows on one grid, with an etched separator between its
three sections, so each control stands over the one that belongs with it:

| | finding / selecting | | showing / downloading | | the gallery / acting | | |
| --- | --- | --- | --- | --- | --- | --- | --- |
| toolbar | search field (as wide as is left) | ‖ | **Show**, **Sort** | ‖ | **Add pictures...** | **Slideshow** | **Details** |
| selection bar | **Select all**, **Clear**, "32 pictures" | ‖ | **Download as** JPEG XL, PNG, BMP, GIF | ‖ | **Download all** | **Favorite** | **Delete** |

Every control there is 23 pixels high and the texts sit on the middle of the row; each of the last three columns is
as wide as its widest button, so a button and the one under it have one width. The Tab key goes through the row
above, then the row below, left to right. With nothing selected **Clear**, **Favorite** and **Delete** stay in place,
greyed, and the count says how many are shown ("32 pictures", "12 of 32 pictures" when Show or the search leaves some
out); with a selection it says "4 of 32 selected" and the actions read **Download (4)**, **Favorite (4)** and
**Delete (4)**. So nothing moves when pictures are selected. **Clear** is named "Clear selection" for a screen reader
and in its tooltip. Below, the details panel is as wide as the last three columns, so its edges stand under **Add
pictures...** and **Details**, and the grid ends under the second separator.

- **Toolbar.** A search field (the words typed must all be in the name shown; Escape in it clears it), **Show**
  (All, Photos, Frame pictures, Favorites, each with its count, and "Taken in <room>" for every room a photo
  records), **Sort** (Newest first, Oldest first, Name, Largest file first, Most pixels first; kept in this
  browser), and on the right **Add pictures...**, **Slideshow** and **Details**.
- **Grid.** As many columns as fit the window (five beside the details panel, seven without it; three on a phone,
  four sideways), newest first unless sorted otherwise. A cell shows the picture's stored thumbnail at its own size (a small picture up to
  twice, never blown up to the box), its name (the name given in the gallery, else a photo's file stem with
  [pet names](../petz/interface/petz-photo.md) in front when recorded,
  or a frame picture's chosen file's name, else "Frame picture"), a star when it is a favorite, a frame mark when a
  picture frame shows it, and squares behind a photo taken with Transparent. Only the rows near the view are in the
  page: rows are made and dropped as the grid scrolls, and a thumbnail is decoded when its row comes near (two at a
  time at most, in the picture codec's worker) and held while the window is open.
- **Mouse and touch.** A click or tap **selects** a picture (alone) and makes it the one the details panel
  describes; a second click or tap on it within half a second **opens** it in the viewer. The small box in a cell's
  corner, or Ctrl with the click, adds the picture to the selection or takes it out; Shift with the click selects
  the range from the last picture clicked.
- **Keyboard.** The grid is one stop of the Tab key. Inside it the arrows move the active picture (its frame is
  drawn solid while the grid has the focus) without changing the selection; Home and End go to the ends of the row,
  Ctrl+Home and Ctrl+End to the first and last picture, Page Up and Page Down by a screenful; **Enter** opens;
  **Space** selects or unselects; Shift with a move selects the range; Ctrl+A selects all (or none, when all are);
  **Delete** deletes the selection, or the active picture when nothing is selected; **F** marks or unmarks a
  favorite; **F2** renames; **I** shows or hides the details. These letters act only while the grid or the viewer has
  the focus. Escape leaves a question first, then the viewer, then clears a selection, then closes the window. Tab
  stays inside the window. A screen reader is told a grid with its rows and columns, each cell's name, kind and size,
  and what is selected.
- **Selection bar.** **Select all**, **Clear** and how many pictures are shown or selected; then **Download
  as**, a row of four choices all in view, **JPEG XL** (the form the pictures are kept in; chosen until the player
  chooses another, and the choice is kept in this browser), **PNG**, **BMP** and **GIF**; then **Download all** (of
  what is shown) or, with a selection, **Download (n)**, and **Favorite (n)** and **Delete (n)** (greyed with
  nothing selected).
- **Details panel** (beside the grid; under it on a phone, where it is hidden until Details or I shows it and
  brings it into view): the
  active picture's name, kind (and "transparent"), its file name when it has another name, format, size in pixels,
  the stored file's size, the date it was saved or added, a photo's room ("not recorded" for photos from before rooms
  were recorded) and, for a frame picture, the frames that show it (those of this room by name, the others counted),
  with its actions: **Open**, **Rename...**, **Favorite** / **Remove favorite**, **Put in a frame...**,
  **Download** and **Delete**.
- **Viewer** (in the window, in place of the grid): the picture fitted to the box (a large one scaled down, a small
  one enlarged by a whole factor so that its pixels stay sharp), its place and name ("12 of 63: petz3.png"), and
  **Play**, **Previous**, **Next** (both wrap around), **Zoom out**, **Zoom in**, **Fit** and **Back**, with the
  details panel and its actions beside it. Keys: Left and Right for the previous and next picture, + and - to zoom,
  0 to fit, Home and End for the first and last, Delete, F and F2 as in the grid, Space to play or pause, Escape to go
  back. Ctrl with the mouse wheel zooms; a zoomed picture is moved by dragging it or with the wheel. On a touch
  screen two fingers zoom, one finger moves a zoomed picture, and at fit a swipe left or right shows the next or
  previous picture. Deleting the picture shows the next one.
- **Slideshow** (the toolbar's button, or Play in the viewer) shows the pictures of the grid one after the other
  from the active one, four seconds each, around again after the last. **Pause** stops it, and so does any key or a
  press on the picture. A screen reader is not told each change while it plays.
- **Rename...** asks for a name of at most 80 characters; an empty one gives the picture its own name back. The
  name is the gallery's: it is shown, searched and used for downloads, and a photo's file in the game's `PetzPix`
  folder keeps its `petz<n>` name. **Favorite** puts a star on the picture.
- **Add pictures...** takes BMP, PNG and JPEG XL files from the computer, up to a hundred at a time, one after the
  other, each read and checked as a file chosen in Select a Picture is (at most 16 MB, 4096 pixels a side and 4,194,304
  pixels; a PNG's or JPEG XL file's transparency goes on white; a JPEG XL file decoded in the codec worker). They are
  stored as frame pictures named after their files (without the extension), and a file that cannot be used is named
  with the reason. A JPEG XL file is stored as the frame picture made of it, packed anew as any picture is; the file
  itself is not kept beside it, as a PNG is not ([why](../formats/jpeg-xl-pictures.md#jpeg-xl-files-a-player-chooses)). Nothing is
  uploaded.
- **Download** gives the picture in the format chosen in Download as. **JPEG XL** gives the stored lossless
  picture, including a Transparent photo's alpha channel. A picture stored in several pieces (more than
  1,048,576 pixels) is given as PNG instead, and the window says so. **PNG** preserves transparency;
  **BMP** and **GIF** flatten it on white, with a notice. GIF preserves up to 256 colours and otherwise
  quantizes them. Existing files already in the requested format keep their exact bytes; a JPEG XL photo
  needed in another format is decoded in the codec worker at that moment.
  Display names and download stems omit trailing picture extensions, including repeated suffixes such as
  `.png.jxl`. The download appends only its requested extension: `petz3.png`, not `petz3-jxl.png`.
  A gallery name overrides the automatic title for single and ZIP downloads. Clearing the name
  restores the automatic title, including any recorded pet names. An unnamed frame picture uses `picture-<content ID prefix>`.
  Collisions gain numbered suffixes, such as `petz3 (2).png`. Several pictures, or all, come as one ZIP
  (`Photos/` and `Frame Pictures/`) offered with a **Save** button; unreadable pictures are left out with a count.
- **Put in a frame...** asks which picture frame of the room the player is in (or the Wanted Poster) should show
  it, by name and place ("on the wall", "on the floor"), and gives it to that frame through the frame's own Select
  a Picture, as a picture chosen there would be; the window closes so the frame can be seen, and a notice over the
  game names the frame for 9 seconds. A photo goes in as
  the BMP the frame reads (a Transparent one on white). Without a running game the window says to start the game,
  and in a room without a frame it says so.
- **Delete** is disabled for an individual favorite; remove its star before deleting it. Bulk deletion skips
  favorites, including a picture another tab has starred since the list was read. The store checks its current
  favorite flag in the deletion transaction. For eligible pictures, Delete asks first (a question box in the middle of the window, as Rename... and Put in a frame... ask), once
  for the whole selection, with Cancel as the button that has the focus; a picture
  once deleted cannot be brought back except from a backup made before. A frame picture that frames show says so
  ("shown by 1 frame(s) in this room and 0 elsewhere"; for several pictures, how many of them frames show): the
  frames of this room show the game's own picture at once, given to them through their own Select a Picture, and
  the others the next time their room is built, as in the original for a picture file that is gone. A deleted photo
  leaves the game's `PetzPix` folder too, so its number is free again for the next photo of its format, as in the
  original ([quirk](../petz/original-game/quirks-world-and-interface.md#a-deleted-photos-number-is-used-again)).

Before Run and after Close the window works on the stored pictures alone: everything above but Put in a frame...,
which is refused with its reason, and its bottom line says "The game is not running: you can look at, download and
delete your pictures.". The game keeps running behind the open window.

On a phone-sized page (narrower than 1,056 pixels; a narrow desktop window too) the window is one column that
scrolls, with the status lines kept in view at its bottom: the top area's sections stand one under the
other in the same order, each a row of its own (the search; Show and Sort; Add pictures..., Slideshow and Details;
Select all, Clear and the count; Download as with its four choices, which go under the label together when the row
is too narrow; Download, Favorite and Delete), without separators, over a three-column
grid, and the details panel follows under the grid. The viewer's buttons stand in two rows under the picture (Play,
Previous, Next; Zoom out, Zoom in, Fit, Back) and its details and actions follow. A question opens under the window's
caption. Held sideways, search, Show and Sort share one row, the grid has four columns and comes right under the
toolbar, and the selection bar stands under the grid (in the order of the Tab key too: it is moved there in the
page), and the viewer's buttons stand beside the picture. Every button, box and
choice is a 44-pixel target. Names and favorites (kept with the pictures), the sort order, the download format and
whether the details panel shows are kept in this browser; names and favorites are not in a backup.
[Checks](../petz/testing/petz-photo.md#picture-gallery).

**Two tabs.** The stored pictures belong to the browser, so two tabs of the game see the same ones. A window lists
what it read when it opened, after each of its own changes and when its page gets the focus again while the grid
shows, so one tab's window can still list a picture the other tab has deleted. What then happens:

- A picture is deleted once, whichever tab asks first and also when both ask at once: the second is told "That picture
  was changed or deleted in another tab." and nothing else is deleted.
- The tab that still lists it draws the thumbnail it already holds. As soon as one of its actions (opening,
  downloading, putting in a frame, using, renaming, marking, deleting) finds the picture gone, the window says "That
  picture was changed or deleted in another tab." and then **reads its list again by itself**: the picture leaves the
  grid, and a viewer that showed it goes back to the grid (after a delete, on to the next picture). Nothing is given
  to the computer or to a frame; **Download all** leaves such a picture out and counts it. A download that was started
  before the other tab's delete gets the whole picture.
- A photo is the one listed only while its file name still holds that content. Once a photo is deleted its number is
  free and the game's next photo may take it ([quirk](../petz/original-game/quirks-world-and-interface.md#a-deleted-photos-number-is-used-again)); the other
  tab's window then treats its old entry as gone in the same way and does not show, download, frame, rename or delete
  the new photo under the old one's name. After its list is read again it shows the new photo.
- A name or a star is written to the picture's own record in one step that first checks the picture is still the one
  shown, so two tabs naming and marking the same picture both keep their change, and neither brings back a picture
  the other deleted.
- Work a tab still has in hand for a picture (packing one stored in an old form, giving it its thumbnail, keeping the
  chosen file beside it) does not bring the picture back once the other tab has deleted it. A picture that a frame is
  being given at that very moment is stored again, because the frame shows it.
- A game running in the other tab keeps the copies it loaded at its start. A frame there goes on showing a deleted
  picture for that session, and a deleted photo's file stays in that game's `PetzPix` folder, so its number is not
  used again there; at that tab's next start the file is gone and the frame shows the game's own picture, as in the
  original for a picture file that is gone. The question before a delete counts the frames of this tab's game (or,
  with no game, of the stored settings), not the frames a game in another tab changed since it last saved.
- A delete that is refused as gone in a tab whose game runs has already given this room's frames that showed the
  picture the game's own picture.

**As Select a Picture's picker.** Select a Picture (a frame's, right-click; the Wanted Poster's, a click) has a **Picture
Gallery...** button: the window opens with its details panel showing **Use this picture** in place of the other
actions (and without selection, Add pictures... or downloads), and the picture chosen goes to that frame as a file
chosen from the computer would. Closing the window returns to Select a Picture.

## Bugs

- [The notice that a picture is in a frame never went away](bugs/port/frame-notice-never-went-away.md) (port): The notice after Put in a frame... stayed over the game.
