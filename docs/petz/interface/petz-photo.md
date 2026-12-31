# Petz Photo, postcards and pictures

[Documentation](../../README.md) | [Interface](README.md)

The Case camera with its Petz Photo dialog and postcards, each with what the player sees and
how the original routines are ported, and how pet pictures (portraits, the mother-and-newborn picture) are rendered
and stored. The Picture Gallery, which the games share, has [a page of its own](../../interface/picture-gallery.md).
The pictures the rehoming bot posts of a waiting pet, posed as its portrait, are drawn outside the game by
[the pet picture renderer](pet-picture-renderer.md).

## Petz Photo (the Case camera)

Photos and postcards are always saved in this browser as lossless JPEG XL. The
Petz Photo dialog has no Format selector. A stored `petz-port.photo-format`
preference is ignored; BMP, PNG and GIF photos already kept are left unchanged,
with no migration. The Picture Gallery still offers JPEG XL, PNG, BMP and GIF
for downloads. Transparent photos keep their alpha channel. Toyz and Transparent
remain immediate, per-browser choices cleared by Reset rooms/settings.
New captures use the next free `petz<n>.jxl` name; older photos with another
extension keep their own names. Capture framing and pet files are unchanged.

The [Picture Gallery](../../interface/picture-gallery.md) adds the names of pictured pets
before the photo number in titles and downloads. The camera reads names at capture
even with Name tags off. A background photo includes pets whose drawing rectangles
overlap the crop. Without a background, only pets drawn for the photo count.
Pets without a roster name are skipped. The names stay with the gallery record
when a pet is renamed. Older photos and restored backups without these names
still use the original file stem.

The kept choices (always JPEG XL, Toyz, Transparent) are
`web/shared/browser-photo-options.js`, which Oddballz's camera
uses too under its own names in the browser;
`web/petz/browser-photo-format-settings.js` exports them as before. The builder
of the dialog's port controls (Toyz, Transparent, Gallery) is in that shared
module too (`createBrowserPhotoDialogControls`), because the Oddballz Photo
dialog has Toyz and Gallery from the same code; Petz 5's
`createBrowserPhotoFormatExtension` calls it with the same places and its
camera key, and the Gallery button passes itself to the opener, which
Petz 5 ignores. The Picture Gallery window, its data, the photo store
and the photo writer are shared modules across the games, each game with its own
database: [what Oddballz shares](../../oddballz/camera-and-pop-box.md#what-the-camera-and-the-gallery-share-with-petz-5)
and [Babyz photos and the Baby Book](../../babyz/photos-and-baby-book.md).
Nothing a Petz 5 player sees changed.

A JPEG XL photo is the file `petz<n>.jxl`, a plain lossless JPEG XL picture that any JPEG XL
viewer opens, with no recipe of an older format ([Photos](file-storage.md#photos),
[JPEG XL photos](../../formats/jpeg-xl-pictures.md#jpeg-xl-photos)). The game's step that writes it takes no
codec time: it writes the photo writer's PNG of the photo for the moment, and the photo store
makes the JPEG XL file of it in the codec worker, keeps that, and puts it in the PNG's place in
the game's folder, usually within a fraction of a second. Where the game needs a photo in an
older form it is converted in memory at that moment and kept nowhere: the dialog and Postcards
use the photo the game holds in memory (never the file), and the Picture Gallery's downloads,
Put in a frame... and Select a Picture's Picture Gallery... decode the `.jxl` in the codec worker.

The game reads pictures back in two places, the Postcards dialog's **Browse
For Picture** and the Family Room picture frame's **Select a Picture** (also the
Wanted Poster's). Both take a `.bmp` (as in the original), a `.png` or a `.jxl`
(port additions) from the player's device, so a photo saved as PNG, or a photo or
picture the Picture Gallery downloads as JPEG XL, can be used there; so does the
gallery's **Add pictures...** ([below](../../interface/picture-gallery.md)). A PNG or JPEG XL file is turned
into the BMP the game itself writes for a photo (24 bits, bottom-up rows
padded to four bytes, no palette) before the game sees it, so it behaves
exactly as the same picture chosen as a BMP: same size, placement, colours
and cropping. Transparent pixels are mixed with white, as the picture frame
already fills its pictures white; the original has no transparency. A JPEG XL
file is decoded in the picture codec's worker by the project's JPEG XL decoder,
which takes any still JPEG XL picture: lossless or lossy, a bare codestream or the
container format, with a colour profile (converted to sRGB) or at another depth, its
orientation applied ([JPEG XL files a player chooses](../../formats/jpeg-xl-pictures.md#jpeg-xl-files-a-player-chooses)). The
picker refuses, with its own message and the game unchanged, a file that is
not a BMP, PNG or JPEG XL picture, a damaged or cut-off PNG or JPEG XL file, a file
whose name says another kind (a PNG named `.bmp` or `.jxl`, a BMP named `.png` or
`.jxl`, a JPEG XL file named `.png` or `.bmp`), a file larger than 16 MB, a
picture over 4096 pixels on a side or over 4,194,304 pixels, an animated PNG
or JPEG XL (its first frame is not taken either), and a JPEG XL file with more than
one extra channel. An interlaced (Adam7) PNG is read
like any other and gives the same picture as the same file saved without
interlacing; so does an 800 × 600 interlaced PNG added as a Case skin in
[File > File Manager](../../interface/local-files.md#file--file-manager). GIF is not offered.
A picture put into a frame is kept in this browser and is part of
[File > Backup...](../../interface/backup-and-restore.md#frame-pictures-in-a-backup): File > Restore...
in another browser puts it back, and with the backup's settings the frame shows
it again.

The Case camera button takes a photo, as does the configured camera key (Space by default). It is available
with the inventory open or closed, and with the Case folded into its small
bar. In the normal and open Case, the camera follows Go To and both size
arrows remain available. The toolbar and both pet selector rows form one
connected grid with shared borders. An occupied pet row has adjoining icon
and name cells, with a continuous divider between them; empty rows keep the
full-width Pick a Pet cell. The small blue paging arrows touch the pet
selector bodies and keep separate click targets. The control column
leaves a gap before the toy shelves. The photo is taken on the next
game tick. It shows the pet last photographed (or the first pet in the room),
together with every prop or toy that touches it and whatever is carrying it (a
pet in the Circus Cannon brings the Cannon into the picture). The shutter
sounds, and every pet in the room is told of the photo; some react to it.

Every photo taken is kept: it is saved at once as the first free
`petz<n>.jxl` in the game's `PetzPix` folder, so it is in this browser
([Photos](file-storage.md#photos)) and in the
[Picture Gallery](../../interface/picture-gallery.md), and the Petz Photo dialog then opens
with it (a port change: the original kept a photo only on Save, or with its
Auto Save Photos option, which then opened no dialog; the port saves every
photo by that option's own step and always opens the dialog, and the option
itself is not shown, read or written). The dialog hands nothing to the
computer: a photo is downloaded from the Picture Gallery. The JPEG XL capture sequence holds 256 photos: past them the game says "You cannot
Auto Save more than 257 Petz 5 photos. Please delete some to make more room."
(the original's wording and off-by-one number), the photo is not kept, and the
dialog still opens with it; deleting photos in the Picture Gallery frees their
numbers.

- **Background** (the original's Include Background In Photo box, renamed) off:
  the photo is the pets and props alone on the game palette's colour 245, a
  white. On: the photo is that part of the game window as it is on screen, cut
  at the window's edges.
- **Toyz** (port addition, ticked unless the player unticks it) off: the photo
  leaves toys out. A toy is a sprite whose class comes from a `.toy` file: the
  Case's toys wherever they are (on the floor, on a wall as the picture frames
  and clocks are, in a pet's mouth, carrying a pet as the Circus Cannon does)
  and what such a toy makes. Pets, the clothes they wear, the room's own
  things, the Case with the toys on its shelves, the pointer and host
  characters are not toys. Without Background the toys are not gathered, and a
  toy that carries the pet does not widen the picture. With Background the
  photo is not the screen copy: that part of the room is drawn again as a frame
  draws it (the wallpaper, then every sprite of the room in its order) without
  the toys. A room that is fading in or out is then drawn at full brightness.
- **Transparent** (port addition, off unless ticked): a photo without
  background is see-through where nothing is drawn, instead of white there.
  The game draws the same sprites a second time on another colour, and a pixel
  that took both fills had nothing drawn on it (so a pet's white eye, which is
  colour 245 too, stays). It needs Background unticked; the alpha channel
  keeps white under a clear pixel. The box is greyed, with the reason as its
  tooltip, while Background is ticked. The dialog's own preview and a postcard
  show such a photo on white.
- **Name tags** (port addition; off unless ticked;
  beside Transparent): a photo has the name tags of the named pets in it,
  drawn by the module that draws them over the game
  (Options > General Options > Gameplay > Draw name tags on petz), whether or
  not that option is on. Unticked, a photo is exactly what it was before the
  box existed. Ticked:
  - the photo's rectangle is moved up at its top, by at most 19 pixels, until
    each pet in it has a tag's room above its head (with Background the
    rectangle is still cut to the game window, and a tag then stays inside the
    photo);
  - the tags are laid over the photo's own pixels after the capture, so the
    dialog, the kept file, a download and a postcard all show them. A pixel is
    either the photo's or a tag's (no blended edge), and a tag's pixel is not a
    clear pixel of a Transparent photo;
  - a pet's head point is the one its last drawing into the room gave, or the
    capture's own drawing of it (without Background, or with Toyz unticked).
    With Background and Toyz both ticked the photo is the screen copy and
    draws no pet, so a pet that has not been drawn since the box was ticked
    (and with Draw name tags on petz off) has no tag in that one photo.
  The choice is kept under `petz-port.photo-name-tags` (the page stores it for
  the game's worker, as it does Toyz and Transparent) and is cleared by Reset
  rooms and settings. Not verified in a browser: node tests
  cover the box, its storage, the head points, the room rule and the stamp on
  a 24-bit DIB, not a photo taken by the running game.
- **Nothing to photograph** (no pets in the room, or all of them inside the
  Case or behind the door): the camera button and the configured camera key open the Petz
  Photo dialog without a photo (a port change: the
  original only says "There are no Petz out to photograph..." or "There are
  Petz out to photograph but they are all behind the door or hidden inside
  something..." and opens nothing). No shutter sounds, nothing is captured and
  no pet is told of a photo. The dialog's first line reads "There are no Petz
  out to photograph. Please bring one out before you start taking pictures.",
  its photo box is empty, the three Take buttons and Postcards are disabled,
  and the option boxes and Gallery work; the close box closes it. When the
  pets in the room change while that dialog is open, the game enables Take
  Another Photo, as it does for every open Petz Photo dialog; a photo taken
  then fills the dialog (Postcards included) and it is the ordinary dialog
  from there, and with still no pet out that button gives the original's
  message. The Adoption Center refuses photos ("You cannot take photographs
  here...").
- **An alternate press on the camera button opens the Picture Gallery**
  ([File > Picture Gallery](../../interface/picture-gallery.md), port addition) and takes
  no photo, with or without a pet out, because the game does not hear that
  press:
  - with a mouse, the secondary (right) button, or the primary button while
    Alt is held, pressed and released on the camera button;
  - on a touch screen, a finger held still on the camera button for half a
    second. The game had heard that press begin, so it is given up: the
    button comes up without acting, and lifting the finger takes no photo. A
    tap, or a finger that moves, stays the camera's.

  The camera button looks and works as in the original: nothing is drawn on
  it, and an ordinary press on it is the game's, at once. The place that
  takes the alternate press is the camera button itself, as small as the game
  is shown on a phone-sized page (the two-finger zoom enlarges it), where the
  frame shows it: on a part that a toy or pet in front of the suitcase covers,
  an alternate press is the game's (`web/petz/browser-case-controls.js`). Where the
  deployment leaves the gallery out, every press on the camera is the game's.
- The **Petz Photo** dialog (original dialog 135, beside the
  game, which keeps running):
  - "This photo is in your Picture Gallery. Open the gallery to download or
    delete it." for a photo that was kept. One that was not (past the 256 of
    the JPEG XL sequence) has the original's line, "Do you want to save this photo? It
    will take <n>K of disk space." (the native photo memory block in thousands
    of bytes: the BMP file size less 14);
  - the photo, scaled down to fit the white box when it is larger;
  - **Take Another Photo** photographs the same pet again;
  - **Take Next Petz Photo** (two or more pets; the original's Take Other
    Petz Photo, renamed because more than two
    pets can be out here) photographs the next pet: the pets out in adopted
    order, then each scene host pet, then the first again. With two pets it
    swaps between them, as the original does. Take Another Photo afterwards
    photographs the pet it stepped to;
  - **Take Both Petz Photo** (two or more pets) frames every pet in the room
    in one photo; while more than two pets are out it reads **Take All Petz
    Photo**. It does not change which pet Take Another Photo photographs.
    The two buttons are greyed with fewer than two pets out, and all three
    Take buttons with none. Pets behind the door or inside something are not
    counted. The buttons and the caption are brought up to date when the
    window opens and when the game tells it the pets changed (the original's
    own notice), so they can lag a change the game does not announce.
    Each Take button takes, and keeps, a new photo;
  - **Background** is the original's option; **Toyz** and **Transparent** are
    the port's. Each is stored as soon as it is marked (the original stored
    Background at Save or a Take button) and applies to the next photo. The
    original's Auto Save Photos box is not shown. None of them is in General
    Options;
  - **Gallery** (port addition, at the bottom right, where Cancel was) opens
    the [Picture Gallery](../../interface/picture-gallery.md) over the dialog, which stays
    open under it;
  - there is no **Save** or **Cancel** button (a port change: both are the
    original's, and are left out because the photo is kept already and every
    box is stored as it is marked). The title-bar Close button and Escape
    close the dialog; the photo stays in the gallery, where it is downloaded
    (in any of its formats) or deleted;
  - **Postcards** (a photo of at most 432 by 306 pixels; a larger one gives
    "Postcards are limited to 432 by 306 pixels or less") hides the photo
    dialog and opens the **Postcards** dialog (original dialog 225). See
    [Postcards](#postcards).
  - The dialog's position is remembered ("Photo Dialog Position").
  - A deployment can hide or disable each port control (`photo.toys`, `photo.transparent`, `photo.gallery`, or all with `photo`;
    Gallery also follows the gallery's own keys; see
    [Deployment settings](../../setup/deployment-settings.md)).
  - On a phone-sized page the dialog is one readable column: the first line,
    the photo at full size (the camera icon is left out), the buttons two to a
    row, Background and Toyz side by side, Transparent and Gallery,
    every one a 44-pixel target with 16-pixel text.
  - The Camera Movie Mode option (Shell `+3e6`, not in any dialog) keeps the
    camera request on, so a photo is taken, and kept, every tick.

### Petz Photo in the port

`native-photo-dialog.js` ports the camera, which a WM_TIMER step of the shell runs (reached from the Case
camera and from the camera key).

**Trigger.** Sprite_Case::RunClicks `4e17a0` button 2 (jump table `4e1fec`, arm
`4e1d96`) pushes Shell request 5. Its arm (HandleShlRequests `402fb0`,
`native-application-commands.js`) does nothing while DlgGlobals `+30` is set;
it brings an open photo dialog (`+24`, `+28`) to the front when the game window
is the foreground window, and otherwise sets `+29`. DoWndProc `403590` does the
same on WM_KEYDOWN Space and clears `+29` on WM_KEYUP. The application WM_TIMER
`404310` then runs `418900(+38)` when no photo dialog is open (`+28`) and
clears `+29` unless Camera Movie Mode (Shell `+3e6`) is on. The timer runs it
as a task. While its dialog or message boxes are open, the world keeps updating
behind them, as in the original (see the modal-loop paragraph above).

An existing Photo dialog uses the shared live-window placement service for
foreground activation. This replaces the Family Tree-only browser adapter
handle check, which stopped repeated camera clicks. The
native request retains the existing dialog handle and its message handshake;
it does not create another Photo dialog. Unknown or destroyed placement
handles return false, and activation does not show hidden or minimized windows.

**Scene changes with the dialog open.** Area::RealGoToArea (`4aefd0`,
`native-area-activation.js`) reads DlgGlobals `+24` on every scene entry. When
it is not NULL it calls IsWindow on it and, only with `+28` and `+30` also set,
ShowWindow(5), SetForegroundWindow and PostMessageA(`0x85d`, `0x84a50000`, 0);
it then clears `+30` (`4af283..4af2ee`). The one other writer of `+30` is
TransitionArea::RealGoToArea (`4b1660`, `+78` of the TransitionArea Host table
`5b5bec`), which sets it and hides the dialog (ShowWindow 0) while a
`<name>Trn` scene shows. No installed scene has a transition scene and the port
has no TransitionArea, so `+30` stays 0: the photo dialog stays open, in place
and with the same photo, through Go To and every other scene change, and gets
no message. Area_Fullscreen::RealGoToArea (`4b2250`, Desktop mode, not in the
port) destroys the dialog instead, as Area_Transitory::CloseNonModalDialogs
(`4b21f0`) does. The four calls use the application's general window services
(`isWindow`, `showWindow`, `setForegroundWindow`, `postMessageA`), as the other
users of `+24` do.

Sprite_Case::SetSize (`4e2b90`, `native-case-size.js`) posts the same `0x85d`
to the open dialog (PostMessageA at `4e2cf2`) whenever the Case's Host value
`+353c` changes (0 for size 0, otherwise 2): the inventory arrow, and folding
from or unfolding to size 0.

Evidence: `tests/petz/test_native_area_activation.py` pins the `4aefd0` block, the
`4b1660` body, hash and table slot, the `4b21f0` DestroyWindow, and that
`4af2ee` and `4b16b7` are the only byte stores to `+30` that follow a
`Get_DlgGlobals` (`478410`) call in the executable.
`tests/petz/native-area-activation.test.mjs` runs the entry with the dialog open,
with and without `+28`/`+30` and with a dead window;
`tests/petz/native-case-size.test.mjs` requires the PostMessageA service.
`tests/petz/check_browser_native_photo_travel.py` drives the production page (see
[testing](../testing/petz-photo.md#go-to-with-the-photo-dialog-open)).

Case row composition also follows the actual native body repaint extent.
When the built-in SPR decoder repaints the whole Case for a small dirty
rectangle, the widened pet rows and paging arrows are repainted over the
same bounds. If the body is rejected at the surface edge, or a drawing
service overrides that decoder, the incoming clip remains in force.
This Case-only correction leaves the shared SPR renderer unchanged.

The original Case.SetSize `4e2b90` enables the camera only in size 2,
with buttons 2, 4 and 6 (camera, compact Go To and unfold). Reframed also
enables camera button 2 in sizes 0 and 1. Their toolbar fits Go To (3),
camera (2), the fold arrow (6) and inventory arrow (5) in a continuous
108-pixel row at Case-relative x=10..118. Its four cells share a 24-pixel
height, followed immediately by a 22-pixel first pet row and a 23-pixel
second row. The final extra pixel covers the old button strip baked into
the Case body with the shared bottom border. With extra pet slots,
each row has a 95-pixel body and a 13-pixel paging arrow with no gap.
Empty and occupied rows share the same vertical bounds; an occupied selector
retains its 22-pixel icon. The final connected-grid pass treats that icon and
the adjoining name rectangle as separate cells, preserving their divider and
its junctions with the row borders. An empty selector remains one full-width
cell. Borders are shared single-pixel lines, colored from the normal Go To
skin frame; labels reserve two pixels inside their borders.

Geometry derives stable toolbar slots from the skin's normal and pressed
frame extents; drawing and input share those rectangles. The camera retains
its 25-pixel width, with its normal frame beneath the narrower pressed
frame, and the fold arrow retains its 24-pixel pressed height. Pet-row
backgrounds use a private padded scratch surface and bounded pixel copies
to compose row interiors within the surface bounds. The original SPR routine
draws whole frames despite narrow clip rectangles, so it cannot implement
those row slices directly. Its shared behavior is unchanged. Native icons,
size-2 layout and command routing are preserved. See
[toolbar checks](../testing/petz-photo.md#case-camera-toolbar).

Connected-grid painting snapshots stable clip, origin and cell bounds once
per call after texture lock, avoiding repeated native accessor reads in pixel
loops. Only authenticated direct heap fields or finite plain data fields qualify;
foreign getters, changed heap behavior and pixel-backed aliases retain the
original scalar path. Pixel loops, clipping and unlock behavior are preserved.
Five Case suites pass 25 tests, including seeded actual-heap/plain rectangles,
aliases, callback-sensitive fallbacks and errors. The separate browser component
measurement supports lower paint cost, while whole-update performance remains
unproven; see [measurement scope](../testing/performance.md#observer-cost-and-endpoint-timing).

**DoPhotoDialog `418900` (type 0 this pet, 1 the next pet, 2 every pet).**

1. Demo build (Shell `+30` zero): dialog 172 with string `0x1ba3`; the retail
   port never reaches it (it fails explicitly).
2. The scene's pets: `41b6b0` with PetzMatch `5a76e0`, flags 8. DlgGlobals
   `+34` is raised.
3. The photographed pet is Shell `+2c8`; when it is not in the scene, the first
   pet. No pets: message `0x20`, or `0x47` when Host::GetHostSize(PetzMatch, 2)
   finds pets inside hosts. The Adoption Center: message `0x26`. Messages are
   `401220` (`0x158c`/`0x1589`, MB_ICONINFORMATION; `0x1e` below is
   MB_ICONHAND) and are shown only when Shell `+550` is zero.
4. DlgGlobals `+34` = -1. Type 1 with two or more pets: the pets in LoadInfo
   row order (row `+0` id against pet `+3694`), then the first host character
   (`+930` AmIHostChar, `+3e14`); the pet after the current one becomes `+2c8`.
   A pet that is neither (a second host) would make the original read an
   uninitialized stack slot; the port fails explicitly there.
5. The cursor's event sound 0xf (`4ba5a0`, `+2a8`, the shutter).
6. The rectangle is the pet's draw rectangle (`+140`); type 2 joins every pet's.
7. `418670` joins the control sprite's (`+100` GetControlSprite, `+32fc`)
   rectangle, then every sprite of the scene (`41b990`, Match(0)) that is
   photable (`+168` GetPhotable, `+3668`) and whose draw rectangle, joined with
   its dirty rectangle `+17c`, overlaps the starting rectangle; each joins the
   list and widens the rectangle. The right edge is rounded up to a multiple
   of 4.
8. The previous photo (`65975c`) is freed; OpenScreenDrawPort; `48eb40` on the
   renderer `668e30`; CloseScreenDrawPort; DlgGlobals `+34` = 0;
   PushEventToAllPetz(0x30, Empty, cursor, 0).
   - Without background (Shell `+3e5` zero): the renderer buffer (`+c`) takes
     origin (-left, -top), is filled with palette colour 0xf5, every listed
     sprite draws through `+74(+140, +140, buffer, 0)`, MakePictureFromBuffer
     `440a60` cuts the rectangle, and the origin returns to `668e20`. The
     buffer's top-left pixels keep the photo until they are redrawn, as in the
     original.
   - With background: the rectangle in screen coordinates (ClientToScreen),
     clamped to the client, and `440750` copies it from the screen port
     `663500` (sized for the moment to Shell `+288..+294`) through XCopyBits
     into a 24-bit port. Both make a bottom-up 24-bit DIB in a GlobalAlloc(0x42)
     block of `height * stride + 0x13c8` bytes (stride `((width + 1) * 3) & ~3`),
     so the file carries 0x13c8 - 40 unused zero bytes after the pixels, as in
     the original.
   - Each pet's EventCamera (`501040`, event 48, `native-pet-discipline.js`):
     a pet that passes chance `+410(2, 75, 5)`, or whose trait 9 is above 50
     and passes 80%, and whose current goal is below priority 99, adds goal 24
     (Emotional) at 98 with `0x202`.
9. No photo: message `0x1e`.
10. Auto Save (Shell `+3e4`, retail): `<root>\PetzPix\.` is created, `rb`
    probes find the first missing `petz<n>.bmp` (the probe after index
    DlgGlobals `+2c` + 50 stops), and below `+2c` (256) `417920` saves it and
    the photo is freed. Otherwise message `0x21` with `+2c` + 1 (`4012c0`,
    DlgGlobals `+28` held at 1 around it; the original's "257") and the dialog.
    Port change: this step runs for every photo, whatever `+3e4` holds, with
    the free name in the chosen photo format (`petz<n>.<format>`); the file is
    kept in this browser and not handed to the computer, the photo is not
    freed, and step 11 follows as it did with Auto Save off
    ([Petz Photo](#petz-photo-the-case-camera)).
11. The dialog: an open one is brought to the front and its picture box
    (0x456, inset by one pixel) invalidated; otherwise CreateDialogParamA(135,
    `417d50`, the pet count) into DlgGlobals `+24`.

**Dialog 135 procedure `417d50`.**

- WM_INITDIALOG: DlgGlobals `+28` = 1; the saved "Photo Dialog Position"
  (`+3c`) moves the window when it is non-empty and its corner lies within
  Shell `+2a4`/`+2a8` less 40; check boxes 0x41b (`+3e4`) and 0x41f (`+3e5`);
  0x455 takes string `0x1b5e` with GlobalSize(photo)/1000; 0x41c is enabled
  for one pet or more, 0x41d and 0x41e for two or more; bitmap 234 (`43d350`
  with the game palette) into `658fcc`.
- WM_PAINT: the photo into 0x456 (PaintDIBToDlgItemHANDLE `41a390`, no fill,
  stretch mode 2 when the photo is larger than the box, else mode 0) and the
  camera bitmap into 0x51e (`41a0a0` mode 1). WM_ACTIVATEAPP invalidates.
- WM_DESTROY: the window rectangle into `+3c` and "Photo Dialog Position";
  `+28` and `+24` cleared; the photo freed. Bitmap `658fcc` is never freed, as
  in the original.
- Save (1): both check boxes into `+3e4`/`+3e5` and their options; `417b30`
  (GetSaveFileNameA "Select Photo Destination", filter "Windows Bitmap",
  extension "bmp", Flags 0xe, the first free `petz<n>.bmp` in `PetzPix`);
  then `417920`; DestroyWindow. Cancel (2): DestroyWindow.
- Port change: Save, Cancel and the Auto Save box 0x41b are not shown, and
  WM_INITDIALOG checks 0x41f alone. The close box and Escape arrive as Cancel;
  1 and 2 only destroy the window (the photo is kept already, nothing is
  written). The Background box 0x41f is stored into `+3e5` and "Photo Has
  Background" at its own WM_COMMAND, as it is marked.
- Take Another (0x41c), Take Other Petz (0x41d), Take Both Petz (0x41e):
  `+3e5` from 0x41f and "Photo Has Background"; DlgGlobals `+38` = 0, 0 and 2;
  SendMessage(0x401) to itself (unhandled); `418900`(0, 1, 2); the size line.
  Port change: 0x41d is shown as Take Next Petz Photo (the
  catalog's caption; type 1 already steps through every pet and wraps), and
  WM_INITDIALOG (for more than two pets) and 0x85d set 0x41e's text to "Take
  A&ll Petz Photo" while more than two pets are in the scene and back to
  "Take &Both Petz Photo" otherwise. Type 2 joins every pet's rectangle
  whatever their number; no photo routine changed.
  `tests/petz/native-photo-next.test.mjs` covers the captions, the enabling
  and the step order for one to four pets and hosts.
- Postcards (0x4f3): a photo of at most 432 by 306 hides the dialog and opens
  the modeless dialog 225 (`417010`, `native-postcard-dialog.js`, see
  [Postcards dialog 225](#postcards-dialog-225)); a larger one is
  MessageBoxA(string `0x20a3`, NULL caption, `0x30`).
- 0x85d (wParam 0x84a50000, posted when a scene host leaves or the scene
  changes): the scene's pets again, Shell `+2c8` kept or the first pet; 0x41c
  enabled, 0x41d and 0x41e for two or more pets.

**Saving (`417920`, WriteDIB `43cd10`).** GetDriveTypeA of the path's root; an
unknown, fixed or remote drive (0, 3 or 4) with fewer than 0x200 free clusters
and under 512 KB free is error `0x4a` (its string 0x1629 does not exist, so the
message is the prefix alone, as in the original). WriteDIB writes "BM",
GlobalSize + 14, 0, 54 (palette bytes + 14 + biSize) and the whole block; on a
short write it returns 0 with the block still locked, as the original does. A
failure is error `0x1f` with "<last error> = <FormatMessageA text>" (`401380`).

**Browser boundary.** CRT `fopen(..., "wb")`, `fwrite` and `fclose` write a
file into the session's file namespace (`browser-runtime-filesystem.js`),
which drops "." path components as Win32 does; GetDriveTypeA("C:\") is a fixed
drive and GetDiskFreeSpaceA("C:\") reports 65536 free clusters of 8 512-byte
sectors (browser storage space cannot be read synchronously). Save's
GetSaveFileNameA takes the suggested name (no folder chooser). A closed
`C:\Petz\PetzPix\<name>` is offered to the page as a download of its exact
bytes (`browser-native-application.js`; the worker posts it to the page),
unless it was written quietly (`world.browserPhotoKeeping`, set by `417920`'s
port argument `quiet`), which every write of the game is: a photo kept as
it is taken and a postcard
at Postcards' Save (`native-postcard-dialog.js`). The file is always committed to the photo
store (`browser-native-photo-storage.js`): commits run
in close order, the next message box waits for them, and a failed or
conflicting commit stops the game. Stored photos are mounted in
`C:\Petz\PetzPix` before native startup, so the `rb` probes of the free-name
search (`417b30`, `418900`) find them after a reload. A
display DC as a StretchBlt source (the screen copy, GetDC(NULL)) reads the
workspace canvas back with the game window's client laid over it at its screen
position (`browser-surface-platform.js` `screenWindow`); other windows (a
dialog over the game) are not in the copy. A shrinking or stretching
StretchBlt into a 24-bit or display target (the preview, `41a390` mode 2)
samples the nearest source pixel; the DC's default BLACKONWHITE combining of
dropped pixels is not modeled (preview only; the saved photo is unscaled).
InvalidateRect with bErase on a dialog clears the dialog canvas there
(DefDlgProc's COLOR_3DFACE erase), and ClientToScreen of a dialog control
gives the dialog client origin plus the control's position
(`browser-intro-dialog-platform.js`). FillRect `43f230`
(`native-surface-fill.js`) takes its colour from the game palette `662cd8`.
A surface fill that does not read that palette draws black (see
[the fill-colour fix](bugs/port/pet-pictures-had-a-black-background.md)); the
photo's background is palette colour 245.
Application UI bundle v17 adds dialogs 135 and 225 and bitmap 234 (66
resources); v18 adds the postcard pictures 227 to 230 and bitmap 233 (71
resources).

The dialog has the size grip of the windows a menu opens ([resizing a
window](../../interface/page-and-windows.md#resizing-a-window-by-its-grip)): Gallery keeps its distance from the
bottom edge; the photo, the buttons and the boxes stay.

## Postcards

The Postcards dialog makes a 432 by 306 postcard: the photo laid over a
picture. The large box shows the postcard.

- The three picture buttons show three of the game's four postcard pictures;
  **<** and **>** scroll the row by one. Pressing a picture puts it under the
  photo.
- **Browse For Picture** opens the browser's file picker ("Select Photo", BMP,
  PNG or JPEG XL pictures); a .bmp, .png or .jxl from your computer of at most 432 by 306
  pixels becomes the picture under the photo (a PNG or JPEG XL file as described in
  [Petz Photo](#petz-photo-the-case-camera), answered to the game as `<name>.bmp`) (a larger one gives "Postcards are
  limited to 432 by 306 pixels or less"). As in the original, the box shows
  the new picture at its next redraw (for example after a move button).
- **Up**, **Down**, **Left** and **Right** move the photo 4 pixels at a time,
  up to 4 pixels from the postcard's edge.
- **Save** saves the postcard as the next free `PetzPix\petz<n>.jxl`, kept in
  this browser like a photo (the JPEG XL file the photo store makes of it), and
  returns to the Petz Photo dialog, which still holds the photo. It asks for no
  file name (the original's Save As window is answered with the suggested
  name) and it does not also hand the file to the computer: the
  postcard is downloaded from the [Picture Gallery](../../interface/picture-gallery.md),
  as a photo is. Oddballz's Postcards does the same. **Cancel** and the Close box
  return to it without saving.
- The original has no printing or e-mail: a postcard is only a saved bitmap.
- The chosen picture (or browsed file) is remembered for the next Postcards
  dialog. In the original a picture chosen from the row was lost when the
  dialog closed, and the next dialog showed the photo on black; the port keeps
  it (see [bug fixes](bugs/original/postcards-dialog-uses-a-deleted-picture.md)).
- A photo 425 or more pixels wide, or 299 or more high, can be moved partly
  past the postcard's edge; the part outside is not drawn. The original wrote
  outside the postcard's memory there (see
  [bug fixes](bugs/original/wide-photo-drawn-outside-the-postcard.md)).

### Postcards dialog 225

`native-postcard-dialog.js` ports the procedure `417010` (jump table `4178f8`,
index bytes `417910`), Browse For Picture `416d20`, the postcard build
`416eb0` and its DIB object (`4396d0`/`4396f0`, load `43a330`, clear `43a460`,
place `43a4a0`, export `43a5c0`); `native-open-dib.js` ports OpenDIB `43c990`
(with DibNumColors `4600d0`). Petz 5.exe has no print or MAPI import: a
postcard is only a bitmap saved in PetzPix.

Globals (zero at load except `63b474`, which is 1): the four pictures
`658acc..658adb`, the strip index `6590c0`, the postcard `659760`, the chosen
picture `659764`, the browsed file `659768`, the background-is-file flag
`65976c`, the photo offset `659770`/`659774`, the rebuild flag `63b474` and
bitmap 233 in `659420`.

- **WM_INITDIALOG.** Index 1, offset 0; LoadBitmapA of the word table `63b478`
  (230, 229, 227, 228; 432 by 306 BI_RGB 24-bit); SetWindowPos of the box
  0x51c to (15, 150, 432, 306, SWP_FRAMECHANGED); the box's window rectangle
  (screen coordinates) is filled with palette colour 0xf8 in the renderer
  buffer (`668e30` +c, +18) and cut from it (MakePictureFromBuffer `440a60`)
  as the starting postcard, the old one freed; LoadBitmapWithPalette(0xe9)
  into `659420` (never freed, like bitmap 234); DlgGlobals `+28` = 1; `63b474`
  = 1. The four pictures, `659764`, `659768` and `65976c` are not reset.
- **WM_PAINT.** With a postcard, a set `63b474` rebuilds it (`416eb0`) and
  clears the flag; then PaintDIBToDlgItemHANDLE `41a390` into 0x51c (stretch
  mode 2 only when the postcard is larger than the box) and `41a0a0`(bitmap
  233, 0x51f, mode 1).
- **WM_DRAWITEM.** The owner-drawn buttons 0x519, 0x51a and 0x51b show
  pictures index-1, index and index+1: CreateCompatibleDC, GetObjectA,
  SelectObject, StretchBlt(SRCCOPY) of the whole bitmap over rcItem, DeleteDC.
- **WM_COMMAND.** 2 and 3: ShowWindow(DlgGlobals `+24`, 1) and DestroyWindow.
  4 (Save): `417b30` then, when it succeeds, `417920`(postcard), then the same
  as Cancel. 0x4f4 (>) and 0x517 (<): InvalidateRect, index + 1 or - 1 kept at
  1..2. 0x519/0x51a/0x51b: `659764` = that picture, `65976c` = 0, `63b474` = 1,
  InvalidateRect. 0x518 (Browse For Picture): `416d20` GetOpenFileNameA
  ("Select Photo", "Windows Bitmap" `*.bmp;`, `<root>\PetzPix\.`, extension
  "bmp", Flags 0xe), OpenDIB into `659768` (the previous one is not freed); at
  most 432 by 306: `63b474` = `65976c` = 1 (no InvalidateRect); larger:
  MessageBoxA(string `0x20a3`, NULL caption, `0x30`) and the file freed.
  0x522 Up, 0x523 Right, 0x524 Left, 0x525 Down: the offset moves by 4 first;
  with a photo it is kept within x = +-(0xd4 - width/2) and y = +-(0x95 -
  height/2) (signed halves), `63b474` = 1 and InvalidateRect; without a photo
  nothing else happens.
- **WM_CLOSE** runs the Cancel body and then the WM_DESTROY body again;
  **WM_DESTROY** DeleteObjects the four pictures (when the first is loaded)
  and frees the postcard; **WM_ACTIVATEAPP** invalidates.
- **`416eb0`.** Three DIB objects: the photo (`65975c`), the old postcard
  (`659760`, cleared to black, so the postcard keeps the box's size) and the
  background: `659768` when `65976c` is set, else DibFromBitmap(`659764`, 0, 24,
  NULL) (freed afterwards). `43a4a0` places the background centred, then the
  photo centred and moved by the offset (rows bottom-up, so Up raises y);
  `43a5c0` packs the result (GlobalAlloc 0x42, rows padded to 4 bytes, header
  `biSizeImage` set) into `659760`. `43a330` keeps the GlobalLock of each source,
  as the original does.
- **OpenDIB `43c990`.** fopen "rb"; the file header is optional (without "BM"
  the read restarts at the ftell position and bfOffBits is 0); a 12-byte
  BITMAPCOREHEADER becomes a 40-byte header (the read steps back 28 bytes) and
  its RGBTRIPLE colours RGBQUADs; zero biSizeImage or biClrUsed is computed; a
  nonzero bfOffBits seeks to the pixels; the block grows (GlobalReAlloc 0x42)
  for the pixels. The colour and pixel fread counts are not checked (a short
  file leaves zeros). A failed open, ftell or header read, or another header
  size, is NULL.

**Original bugs (fixed).**

- The chosen picture `659764` outlives its DeleteObject at WM_DESTROY, so the
  original's next Postcards dialog converts a deleted HBITMAP in its first
  rebuild (Windows NT GDI: DibFromBitmap returns NULL, the photo on black).
  The port's WM_DESTROY remembers the chosen picture's slot and clears
  `659764`; WM_INITDIALOG, after loading the pictures, points `659764` at the
  newly loaded picture of that slot. See
  [bug fixes](bugs/original/postcards-dialog-uses-a-deleted-picture.md).
- `43a4a0` does not check bounds, and the move clamp lets a photo 425 or more
  pixels wide (299 or more high) reach an offset outside the postcard (for a
  430-pixel photo, Right gives x = -3); the column, shifted unsigned, then
  points far outside the pixels and the original writes there. The port
  draws only the pixels inside the postcard; a placement inside it copies the
  original's rows unchanged. See
  [bug fixes](bugs/original/wide-photo-drawn-outside-the-postcard.md).

**Browser boundary.** Browse For Picture is the page's file picker
(`browser-open-file-picker.js`): the chosen file becomes `C:\Uploads\<name>`,
kept in this browser; with OFN_NOCHANGEDIR (Flags 0xe) the current directory is
unchanged (Import From, without it, still moves to `C:\Uploads`). The
original's dialog opens in PetzPix; the browser picker shows the computer's
files (photos and postcards are downloaded when saved). SetWindowPos of the box
at HWND_TOP with SWP_FRAMECHANGED puts the control above its siblings; the
frame change has nothing to recalculate for a control there
(`browser-intro-dialog-platform.js`). LoadBitmapA of the
24-bit pictures 227 to 230 makes a display-compatible bitmap of the same pixels
(`browser-application-ui-bitmap-platform.js`). The dialog platform gives a
BS_OWNERDRAW button its own canvas and DC and sends WM_DRAWITEM (ODT_BUTTON,
ODA_DRAWENTIRE, ODS_DISABLED/ODS_FOCUS) after each WM_PAINT of a dialog
without WS_CLIPCHILDREN, as InvalidateRect of such a dialog invalidates its
children (`browser-intro-dialog-platform.js`); press and focus changes do not
send ODA_SELECT/ODA_FOCUS (the procedure draws the same picture for every
action).

It has the size grip: Browse, Save, Cancel and the four arrows keep their distance from the bottom edge; the choices,
their arrows and the postcard stay.

## Saved-picture rendering and suspended world updates

The recovered XBallz bitmap renderer (`45a960..45ac37`, with typed catch
`45ac37..45ac78`) copies the caller's live BallState and retained references,
computes the original source/destination rectangles, creates the 24-bit surface
with its 32-pixel margin, fills it, draws Ballz, and exports the cropped DIB
through `440a60`. Its normal and native-error paths retire the temporary surface
and copied retained owner at their original lifetime boundaries. Optional
under/over actor drawing still requires its explicit virtual dispatcher; the
saved-picture caller passes null for both. Six component tests cover real
surface pixels and DIB output, populated intrusive references, rectangle modes,
construction failure, native versus host failure prefixes, and table capture
around mutable coordinates. Full original bodies, constructor, typed handler
and unwind map are pinned. The original-resource test male cat portrait regression
also completes geometry, rasterization and fixture disposal; this is separate
from an extended public-browser persistence result.

The world update, application update and timer expose resumable task entry
points while retaining synchronous wrappers for callers that do not suspend.
A durable lifecycle save can pause the existing deletion and update call chain;
resumption continues from that instruction boundary without replaying input,
scene traversal, rendering or earlier deletion. The application retains its
busy flag and acquired display context until the resumed update reaches its
normal release. Native errors clear the original busy flag without inventing a
display release; host errors preserve the reached prefix. Timer listeners and
its final queue check run only after the application task finishes. A deferred
Exit command hands its remaining command batch to the existing close owner.
Forty-five world/application/timer tests include multiple save suspensions,
scene-reference publication, held-sprite release and cursor reset after resume,
exactly one tick/admission decrement, and rejected or failed continuations.
These component checks do not establish recovery across a browser crash or
completion of the ongoing 1,000-update public run.

Public Save pets and Close game wait for a queued or active native task before validating owners, reading the roster, or starting cleanup. The task publishes its completion when queued, while its native continuation still starts only after WndProc returns. The idle callback begins synchronously, avoiding a second gap before it acquires the save boundary. A resumed task can queue native Exit; a waiting public Close claims that same continuation after the durable task releases ownership. Focused tests verify post-commit roster snapshots, one Exit confirmation, retained input ordering, duplicate queue handling, and rejection without public cleanup on task failure. These are platform sequencing fixes, not changes to original-game save decisions.

A fresh offline Edge File > Exit run after this task-driver and public-action integration passes Escape/No preservation and Yes shutdown from initialized phase 2 at tick 2. Its final counters are zero for heap/global allocations and bytes, locks, automatic frames, watchers, windows/classes, display bindings/leases, bitmap owners, queued messages and timers; input is disposed and gameplay requests remain zero. This is the bounded early-session close regression, separate from sustained gameplay and populated-roster shutdown.

## Portrait refresh after saved clothing reconstruction

The two-pet public startup test reached the existing LnZ loader's legacy `reportPetLnzError` boundary. Original `57d9d8..57d9e1` actually invokes Pet virtual `+474` with argument 243 after rebuilding geometry. The Pet, Dog and Cat tables and all 32 original breed imports resolve that slot to portrait capture `4d3620`; its caller argument is unused. The canonical default composes the recovered native portrait renderer, while explicit legacy overrides retain their priority. This is a port integration correction, not an original error dialog or a workaround for clothing reconstruction. Twenty-six loading tests and five portrait source-evidence checks pass, including geometry-before-capture order and native failure-prefix preservation. The bounded two-pet public regression passes: the test male cat and a saved female cat each complete 31 native updates, save through the public button, and reload exact committed bytes after a fresh page startup without reimport. Saved lengths are 59,148 and 62,124 bytes respectively. Independent Editor checks and native fresh-owner retirement pass; automatic storage, display leases, timers and queues balance, gameplay requests remain zero, and the originals remain unchanged. Naturally completed peer interactions and persistent relationship changes remain a separate validation step.

## Pet pictures and the mother-and-newborn picture

Before rendering either the primary pet or its newborn, capture sets the actual
Ballz byte at `+78e8` to request a full depth sort, matching original stores
`4d37c7` and `4d3a54`. Without that byte, the room's draw order
carries into the smaller portrait, which showed as overlapping body patches and
eye defects in Pig and Bunny captures. Pictures saved before the byte was set
remain cached until recaptured.

A separate portrait-only correction resolves overlapping body/eye balls at
exactly equal depth. The native stable sort otherwise preserves room-animation
history: in the supplied Pig saves, eye 32 and muzzle ball 56 both have depth
-35 at portrait scale, allowing the muzzle to cover the pupil. Capture places
an overlapping equal-depth body ball before the eye, using the model's eye
indices, then restores the live draw order even on failure. It does not change
the saved pose, anatomy, unequal-depth ordering or room rendering. Both the
primary and linked-newborn captures use this rule. See
[the exact-save acceptance and cache limits](../testing/pigs-and-bunnies.md#pig-portrait-equal-depth-eye-ordering).

`PetSprite::CreateHeadShot` (`4d3620`, Pet virtual `+474`, argument 243 unused)
makes the picture kept in `PetzInfo +1404` (an `XDib`) and saved after the
`PFMAGICPETZIII` marker of the pet file as a 108×80 24-bit bottom-up DIB. It
copies the pet's saved BallState (`PetzInfo +44f0`), fits it into a 108×80 box
(two `GetCartesianCoordinates` passes, `4564b0`, scaling the radii
`+12d10`/`+12d14` by the smaller of the width and height ratios), centres the
box on the pose and renders it alone with `XBallz::Snapshot` (`45a960`) on a
surface filled with palette index 4. `XFillRect` (`43f230`) reads that colour
from `662cd8..662cda`, the colour table of `XAbstractDraw::theirIdealBitmap`
(`662cb0`, a 40-byte header followed by the game palette): navy (RGB
`00 00 80`; the table stores blue first, `80 00 00`). `XDib::Init` (`45f6c0`)
then keeps the DIB and builds its bitmap.

A pet whose `+4900` names another live pet gets a combined picture. The birth
code (`4d1390`) sets a mother's `+4900` to her last newborn's id, the family
restoration (`4d1590`) does the same, and it is cleared when the newborns grow
up. The newborn is fitted into 72×53 and rendered the same way; the mother's
picture is shifted left so that her first column with a pixel other than the
index-4 colour starts at column 1, and the newborn's pixels other than the
index-4 colour are copied to the bottom-right corner (columns 36..107, DIB
rows 1..53). The index-4 colour is the transparency of both steps.

The bitmap shown in the Case popup, Pick A Pet and the Petz Profile is built by
`BitmapFromDibWithRemap` (`43d290`, from `45f6c0` with 253 and 243) from a copy
of the DIB. That routine is written for 8-bit DIBs. On this 24-bit picture it
stores palette entry 243 at header + 243×4, which is pixel bytes 1012..1015
(the first two pixels of DIB row 3). It also turns every image byte 253 into
243. The saved DIB keeps the unconverted bytes. The port does the same.

When it runs: when a pet that is not a dependent newborn leaves the world
(`~PetSprite`, `4d0220`, while Shell `+2c` is set and `+30` is nonzero) before
its file is saved. Leaving the Nursery puts the family away, so the mother is
retired with her combined picture and saved. Closing the game clears `+2c`
first (`405240`), so it retakes no picture. It also runs for each newborn as it
is made (`4d1390`) and each time a family is restored (`4d1590`, which also
retakes the mother's picture when a newborn grows up); after adoption and
naming, Restore Original Colors (`40ce00`), dropping or removing clothes, the
paint tools, the version-II fix-up and clothing reconstruction during loading
(`57d9e1`). Save Pets (`4da0f0`) saves the picture it has without retaking it.

**One memory for `662cb0` and `662cd8` (port fix).** The browser
keeps the original layout: `global662cd8` is `global662cb0 +0x28`
(see [Native application palette](../engine/rendering.md#native-application-palette)).
So `662cb0`'s colour table is the game palette, and the 8-bit DIB sections
that `InitPlatformPort` (`43d970`) makes get the palette instead of 256 black
entries. Nothing visible changes by this. The only DrawPorts made through
`43d970` are the renderer's two surfaces, and on a truecolor display they are
24-bit, so `CreateDIBSection` reads no colour table. `XFillRect` reads
`global662cd8` (the fill fix above). With two separate memories an 8-bit
DrawPort made on the production page would get an all-zero colour table; with
one, its table equals the palette. The node fixture worlds use the same layout
(`native-family-room-startup-fixture.js`, `native-adoption-world-fixture.js`,
`native-world-frame-fixture.js`, `native-adoption-area-entry.test.mjs`): they
allocate `global662cb0` before the palette is loaded and alias `global662cd8`
to its bytes `+0x28..+0x428`.

Evidence: `tests/petz/native-pet-picture-pair-original.test.mjs` (two live original
cats with the page's `662cb0` layout; every pixel of the combined picture
checked against the single picture and the composition rule; a separate
all-zero `662cb0` colour table still gives the index-4 background, which fails
with the previous fill), `tests/petz/test_native_pet_picture.py` (pins `43f230`'s
reads of `662cd8..662cda` and `theirIdealBitmap +0x28 = 662cd8`) and
`tests/petz/check_browser_native_pet_portrait.py`; for the shared memory,
`tests/petz/check_browser_ideal_bitmap.py` and `tests/petz/test_native_ideal_bitmap.py`
(see [testing](../testing/petz-photo.md#pet-pictures)).

## Bugs

- [Closing Petz Photo leaks its camera icon bitmap](bugs/original/petz-photo-leaks-its-camera-icon.md) (original game): Every Petz Photo dialog leaks its camera icon bitmap.
- [Paired pet portraits skip the first image column and leave stale pixels](bugs/original/paired-portraits-skip-a-column-and-leave-stale-pixels.md) (original game): Combining two portraits skips the first image column and leaves stale pixels.
- [The next Postcards dialog uses a deleted picture](bugs/original/postcards-dialog-uses-a-deleted-picture.md) (original game): The next Postcards dialog converts the deleted picture of the last one.
- [A wide photo is drawn outside the postcard](bugs/original/wide-photo-drawn-outside-the-postcard.md) (original game): A wide photo can be moved outside the postcard, and the original writes outside the bitmap.
- [A scene change with the Petz Photo dialog open stopped the game](bugs/port/scene-change-with-the-photo-dialog-open-stopped-the-game.md) (port): IsWindow was asked for under a name no host provides.
- [Resizing the Case with the Petz Photo dialog open stopped the game](bugs/port/resizing-the-case-with-the-photo-dialog-open-stopped-the-game.md) (port): The Case's message to the dialog used a name no host provides.
- [The port's Case buttons were drawn over toys and pets in front of the Case](bugs/port/case-buttons-drawn-over-toys-and-pets.md) (port): The camera zone also took an alternate press on a toy over the camera button.
- [Pet pictures and photos had a black background](bugs/port/pet-pictures-had-a-black-background.md) (port): XFillRect read a palette copy that stayed zero.
- [Portraits were drawn without the native full depth sort](bugs/port/portraits-drawn-without-the-full-depth-sort.md) (port): The renderer read +78e8 as zero during portrait capture.
