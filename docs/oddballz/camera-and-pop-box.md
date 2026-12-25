# Oddballz: the camera and the Pop Box

[Documentation](../README.md) | [Oddballz](README.md)

What the camera and gallery share with Petz 5, the Photo window, postcards, and the Pop Box panel.

### What the camera and the gallery share with Petz 5

The Oddballz camera and gallery are the Petz Reframed ones. The code is one, kept apart per game by name:

| Part | Shared module | Oddballz's own |
| --- | --- | --- |
| Picture Gallery window | `web/shared/browser-picture-gallery-panel.js`, opened by `web/oddballz/photo-library.js` through `web/shared/browser-photo-library.js`, which the Babyz pages share, with `photoAlbum` | The `oddballz-photos` dialog that holds it; panel choices under `oddballz.petz-port.gallery-*` |
| Gallery data, download, ZIP, thumbnails | `web/shared/browser-picture-gallery.js`, `browser-picture-keep.js` | none |
| Photo store (JPEG XL, numbered names) | `web/shared/browser-native-photo-storage.js` | Database `oddballz.gallery.v1` and the `oddz<n>.jxl` names; Petz 5 photos are in Petz 5's database and neither game lists the other's |
| Photo writer | `web/shared/browser-photo-encoding.js` | `oddballzPhotoPng` turns the indexed capture into its RGB input |
| Camera choices (Background, Toyz, Transparent; always JPEG XL) | `web/shared/browser-photo-options.js` (moved out of `web/petz/browser-photo-format-settings.js`, which exports it as before). Its `background` choice was added for Oddballz (Petz 5's Background is the original dialog's own box, kept by the game) and is not part of `store()`/`snapshot()`. Its `autoSave` choice is Babyz's Auto Save Photos ([the Babyz camera](../babyz/photos-and-baby-book.md#the-camera-on-the-house-page)), unused by Oddballz and also outside `store()`/`snapshot()` | Keys `oddballz.petz-port.photo-toys`, `oddballz.petz-port.photo-transparent`, `oddballz.petz-port.photo-background` |
| The Photo dialog's port controls (Background, Toyz, Transparent, Gallery) | `createBrowserPhotoDialogControls` in `web/shared/browser-photo-options.js`: the builder of Petz 5's Toyz, Transparent and Gallery, moved out of `web/petz/browser-photo-format-settings.js`, whose `createBrowserPhotoFormatExtension` now calls it with Petz 5's camera key | None: the places are the shared layout's (`BROWSER_PHOTO_DIALOG.places`, see [The Photo window's layout](#the-photo-windows-layout)). The builder makes a Background box only where a place is named for one, so Petz 5's dialog is unchanged |

A fourth box, **Name tags**, is built by the same function (`photo.nameTags`); see
[Draw name tags on Oddballz](playpen-and-creature-drawing.md#draw-name-tags-on-oddballz).

### The Photo window's layout

The two games' Photo windows match. At first
Oddballz's window followed its own original dialog 614 (one note line, one large frame, Reshoot, and the port's boxes in
the row of Auto Save Photos with Name tags beside Gallery). It is now Petz 5's Petz Photo window, from one definition:

- `BROWSER_PHOTO_DIALOG` in `web/shared/browser-photo-options.js` holds the client size (375 by 191 dialog units of
  MS Sans Serif 8) and every control's place: `note`, `camera`, `take`, `next`, `all`, `postcards`, `photo` (Petz 5's
  original dialog 135 controls 1109, 1310, 1052, 1053, 1054, 1267 and 1110), `background` (135's box 1055 at the width
  Petz 5 shows it) and the port's `toys`, `transparent`, `nameTags` and `gallery`.
- Petz 5: the port's four controls are built at those places by default, and `browserPhotoDialogLayout` reads
  Background's width there. The original controls are laid out by Petz 5's dialog platform from the original template
  itself, as before; the definition's numbers for them are a transcription of that template, which
  `tests/oddballz/oddballz-photo-shared-options.test.mjs` compares with `resources/petz/program/dialogs/135 Petz Photo.json`
  (skipped in a checkout without the resources). Nothing in Petz 5's window moved or changed.
- Oddballz: `oddballzPhotoTemplate()` in `web/oddballz/classic-dialogs.js` makes the dialog's template from the
  definition (dialog 614's caption, position, styles and font, which equal dialog 135's), and plan 614 lays the page's
  elements out from it. `ODDBALLZ_PHOTO_PLACES` is gone; Oddballz has no rectangle of its own for this window. The
  transcribed template 614 is unchanged and still equals the extracted resource; it is no longer what the window is
  laid out from.

What each control is in Oddballz:

| Control | What it does |
| --- | --- |
| The line at the top | As before: Petz 5's `photo.kept` line once the photo is in the album, the Starter's purchase line, or nothing for a photo that was not kept |
| **Take Another Photo** (`oddballz.photo.another`; the element is still `#odd-photo-reshoot`, control 10009, the default button) | What Reshoot did (`11b8:628b`): a new photo into the same window, kept at once |
| **Take Next Oddballz Photo** (`oddballz.photo.next`) | Petz 5's Take Other Petz Photo, under the name it gets when several animals can be out. Disabled with fewer than two out, as Petz 5 disables its two buttons with fewer than two pets. With two or more out ([Several creatures out](several-creatures-out.md#several-creatures-out)) it photographs the creature after the one shown, in the order they came out and round again |
| **Take All Oddballz Photo** (`oddballz.photo.all`) | Petz 5's Take Both Petz Photo. Disabled with fewer than two out; otherwise one photo of every creature and loose egg that is out: the union of what each one's own photo would cover, each drawn as its own photo draws it, back to front in the stage's order, with every name tag when Name tags is ticked |
| **Postcards** (`oddballz.photo.postcards`) | Opens the [Postcards window](#postcards-and-the-pictures-both-games-share) for the photo shown. In a bundle without the shared pictures it is disabled, with the tooltip "Postcards are not available in this copy of Oddballz." (`oddballz.photo.postcards.why`) |
| The frame at the left | The camera picture Petz 5's window has there (bitmap 234 of `Petz 5.exe`, a 42 by 42 tile, drawn by `41a0a0` into control 1310; it is not a preview of the subject), read from the bundle when the window first opens (the tile is shared). In a bundle without the shared pictures, or when they cannot be read, Oddballz shows its own camera instead: the camera button as the Shelf's picture has it (frame `ShlfA` inside the rectangle of `Shlf_Button4A`), enlarged to the frame; a bundle without those frames leaves the frame empty |
| The photo at the right | The photo taken, whole inside the frame (Petz 5's frame is 177 by 117 units; dialog 614's was 221 by 139) |
| Background, Toyz (first row), Transparent, Name tags (second row), Gallery | Unchanged in meaning and storage; Transparent is greyed with its reason while Background is ticked |

There is no Help, Save, Cancel or Auto Save Photos, the window does not stop the game, and Escape or the close box
closes it, as before. The keyboard walks the four buttons, then the boxes row by row, then Gallery.

On a phone the window has Petz 5's one-column layout, from one
definition: `browserPhotoPhoneColumn` in `web/shared/browser-mobile-layout.js`, which Petz 5's `photoDialog()` now
calls with its native dialog's controls and Oddballz's dialog calls with its own elements (`photoPhone` in
`web/oddballz/classic-dialogs.js`, through `layoutClassicDialog`'s new `phone` option). In a browser window narrower
than the dialog at its own size (about 585 pixels) the panel is the window's width less 16 (at most 480), under the
menu bar: the line, the photo's frame at its own size, the four buttons two to a row, Background and Toyz side by side,
then Transparent, Name tags and Gallery, a row each, every one a 44-pixel target with 16-pixel text; the camera picture
is left out and the client area scrolls when the column is longer than the window. A window made wide again has the
dialog as the shared layout places it. What differs from Petz 5 is only what each game owns: Petz 5 places its panel
inside its fitted game workspace and crops the native paint surface to the photo; Oddballz places its own dialog in
the page and moves its photo canvas.

### Postcards and the pictures both games share

The postcards' pictures and the camera's are shared assets, and Oddballz's camera has
Postcards.

**The pictures.** Six bitmap resources of `Petz 5.exe`: the camera tile of the Photo window's left box (234, 42 by 42),
the Postcards window's picture (233, 42 by 42) and the four postcards in the window's order (230, 229, 227, 228; each
432 by 306, 24 bits). They are tracked once, in `resources/shared/photo/<number>.jxl` (a shared
folder), with `resources/shared/photo/index.json`, the record the Petz asset tool writes beside them: what
resource of the program each file is, and the recipe that rebuilds its bitmap. For Petz 5 they are still files of its
program module, which its records say are stored there (`module.json` `shared`, `index.json` `storedAt`, the fields
the tree had for a file stored elsewhere), so its asset tool rebuilds the original program from the same files
([Module folders](../formats/asset-layout.md#module-folders)). The first form of this kept them under
`resources/petz/program/bitmaps/` because that redirect was thought to exist only for plain files; it exists for a
module's files too.

Oddballz gets them through its bundle (`tools/oddballz/assets/bundle.py`, `PHOTO_PICTURES`, `_photo_pictures`, which
reads only that folder and its record, nothing of `resources/petz`): six
picture items, each the tracked JPEG XL stream with its recipe, as every picture of the bundle travels, under the names
`photo/camera`, `photo/postcard-window` and `photo/postcards/1` to `4`, each row naming its source
(`{"game": "petz", "module": "program", "type": 2, "name": <number>, "path": "bitmaps/<number>.jxl"}`). They are read on
demand (`ON_DEMAND` has `photo/`), never in a start packet. The served bundle went from 835 items in 134 files to 841
in 140 (still 14 packets).

- `python -m tools.oddballz.assets bundle --include-food` of the project's own tree (what both workflows run) takes the
  pictures from `resources/shared/photo` and is refused without it (`NOT DONE: ... is not the folder the Photo
  window's pictures come from`), so a published bundle cannot lack them silently. Any other bundle (another `--tree`,
  or one without `--include-food`: the unit tests' and the earlier milestones') has none unless `--photo-tree` names
  the folder.
- `deploy/check_oddballz_image.py` requires the six rows in the image's manifest. The rows' `source` still names the
  program resource and its module path (`bitmaps/<number>.jxl`), which did not change with the move.
- `.github/workflows/game-runtime-private.yml` checks `resources/shared` out beside `resources/oddballz` for this and
  nothing of `resources/petz` (its Petz 5 game comes from the approved asset directory). `game-container.yml` and the
  `petz` and `pack-room` jobs of the [browser tests](../../.github/workflows/browser-tests.yml) check out
  `resources/shared` with `resources/petz`. Changes to `resources/shared` in a ready pull request select both
  `petz` and `oddballz`, so the Oddballz browser check builds its bundle with the shared pictures.
- The runtime export (`server/petz/runtime_assets.py`) copies whatever the bundle's manifest lists; it needed no change.

**The Postcards window.** Petz 5's Postcards is the original program's dialog 225 run by its ported procedure `417010`
(`web/petz/native-postcard-dialog.js`) on the game's heap, GDI and dialog platform; Oddballz cannot run it, and Petz 5
keeps it unchanged. Oddballz's is `web/shared/browser-postcards.js`, which does what that procedure does:

- a postcard is 432 by 306 pixels: black, then the background centred, then the photo centred and moved by its offset;
- a photo over 432 by 306 opens nothing: Postcards gives Petz 5's message, "Postcards are limited to 432 by 306 pixels
  or less" (`oddballz.postcards.large`), in the camera notice;
- three of the four postcards are offered at a time; **<** and **>** show the first three or the last three; pressing
  one makes it the background. Until one is chosen the photo is on black, as in Petz 5;
- **Browse For Picture** takes a BMP, PNG or JPEG XL file of at most 432 by 306 as the background, through the readers
  Petz 5's picker uses (`browser-picture-png.js`, the picture keeper's JPEG XL reader), with that picker's refusals in
  its words (`picturePicker.unreadable`, `.sizeLimit`, `.dimensionsLimit`, `.animated`) and the size message above. The
  file comes from a file field of the page, not from a picker window of its own; a BMP must be 24-bit;
- **Up**, **Right**, **Left**, **Down** move the photo 4 pixels, within 212 less half its width across and 149 less
  half its height up and down;
- **Save** keeps the postcard in the Picture Gallery exactly as a photo is kept: the next free `oddz<n>.jxl` of the
  album (JPEG XL, up to the photo limit), where Petz 5 asks for a file name. Then the window closes. The Starter keeps
  nothing and says so; a full album or a failed write is told by the camera notice and the window stays;
- **Cancel**, the close box and Escape close it. The background chosen stays for the next postcard (Petz 5 keeps the
  chosen picture); the offset and the row of choices start again.

Its layout is `BROWSER_POSTCARD_DIALOG`: the places of dialog 225's controls as its resource has them, under its ids
(plan 225 in `web/oddballz/classic-dialogs.js`, `oddballzPostcardTemplate`). Three things differ from the resource, on
purpose: the postcard's frame is where the procedure's `WM_INITDIALOG` puts it (15, 150, 432 by 306 pixels), given in
units that make exactly that rectangle, without an edge, so the postcard is shown pixel for pixel; the window is 287
units high, not 277, so that the postcard is whole; and the three choices are push buttons holding their picture, where
the original's are owner-drawn. The Photo window is hidden while the Postcards window is open, as Petz 5 hides its
photo dialog, and comes back with the photo it had when Postcards closes by Save, Cancel, the close
box or Escape; a photo taken meanwhile with the camera key is the one it comes back with. Neither stops the game, and
there is no Help. Save asks for no file name and hands nothing to the computer (the picture can be taken
from the gallery): Petz Reframed's Save takes the suggested name without a window too, and
does not download the postcard either, so both games do the same. On a phone the Postcards window is
shown smaller, whole: Petz 5 has no phone layout for its Postcards dialog.

Tests covering the Photo and Postcards windows: `tests/oddballz/oddballz-classic-dialogs.test.mjs`, `tests/oddballz/oddballz-photo-shared-options.test.mjs`, `tests/oddballz/oddballz-photo-page.test.mjs` and the photo steps of `tests/oddballz/check_browser_oddballz_playpen.py`.

`photoAlbum` leaves out only what has no meaning without picture frames: the frame pictures row of Show, Put in a frame..., Add pictures... and the room line of Details. Download as offers the same four formats as Petz 5 (JPEG XL first, PNG, BMP, GIF).

The Photo dialog works as Petz 5's does: every photo taken is kept in the gallery straight away, and the original dialog 614's Save, Cancel and Auto Save Photos are gone, here and in General Options (dialog 613). What a photo captures is unchanged. The dialog has Reshoot (the equivalent of Petz 5's Take Another Photo), no Help button (the button, its handler and the texts `oddballz.photo.help` and `oddballz.photo.helpText` are gone, the template's control 10 is left out by the plan) and Petz 5's controls, with the same texts (`photo.background`, `photo.toys`, `photo.transparent`, `photo.gallery`) and built by the same function: **Background** and **Transparent** (below); **Toyz**, ticked by default, which when unticked leaves the overlapping shelf toy (types 16 to 26) out of a creature photo while the thing the creature holds stays; and **Gallery**, which opens the Picture Gallery over the dialog and gives the focus back to the button when it closes. The line under the caption is Petz 5's `photo.kept` text.

How the dressed dialog handles the removed controls: the transcribed templates (`web/oddballz/dialog-templates.js`) are unchanged and still equal the extracted resources. The plans in `web/oddballz/classic-dialogs.js` leave Save (614 control 1) and General Options' Auto Save Photos (613 control 10063) out (`false`), and leave Help out too (614 control 10), name the Gallery button as the control at Cancel's rectangle (614 control 2) and the Toyz box as Auto Save Photos' control (614 control 10063, moved within its row by the plan's `rects`), and place Background and Transparent beside it as port additions (`extras`, given the check box look), so the three boxes stand in one row in Petz 5's order: Background, Toyz, Transparent. `web/oddballz/photo-page.js` makes the controls when the camera is bound, after the page was dressed, so `app.js` then lays dialog 614 out once more (`redressOddballzDialog`). In Petz 5 the same three template controls keep their place in the template and lose their visible style (`browserPhotoDialogLayout`), and Gallery also stands where Cancel was.

Not the same, and why:

- The Petz Photo dialog itself cannot appear in Oddballz. It is the original Petz 5 dialog 135, drawn from that game's resource template and run by its native procedure (`web/petz/native-photo-dialog.js`); Oddballz has its own original dialog.
- **Background** (off by default, which is the original Oddballz photo: the egg or creature on palette colour 245). Petz 5's box decides whether the room is behind the pet or a plain colour; ticked in Oddballz, the playpen's background picture is behind the photo as the stage has it at that place (the tile repeated from the stage's corner, `1060:1287`; black with the lights off), in place of colour 245. What is photographed is unchanged: the creature or egg, what it holds and, with Toyz, the overlapping shelf toy (`fillOddballzPhoto` in `web/oddballz/camera.js`).
- **Transparent** (off by default) needs Background unticked and is greyed with Petz 5's reason while it is ticked, as there. Petz 5 finds the clear pixels by drawing the same sprites a second time over another colour; Oddballz does the same (`captureOddballzPhoto`): the photo is drawn once more on another colour index and every pixel that differs had nothing drawn on it (`surface.clear`, the alpha channel of the kept PNG through `encodePhotoRgbPng`'s mask, as Petz 5's photo mask; the dialog shows the photo clear there too). The second drawing does not change the game: the ball order and shades are a hysteresis that a repeated drawing of the same pose leaves as they are (`orderOddballzBalls`), the eyelid memory likewise, and the whisker clock (`1040:3033`, the stage's phase and random stream) is copied before the first drawing and the copy given to the second, so both draw the same whiskers and the stage's stream moves as for one photo. A Pop Box whose head is drawn only in the second drawing (its one-shot flag) leaves those pixels clear, as they are in the photo. Not compared in a browser when written.
- The step that keeps a photo is each game's own. Petz 5 runs its original's Auto Save step inside the native procedure, synchronously, before the dialog opens. Oddballz writes to its album through the shared photo store, which is asynchronous, so its dialog opens with the photo at once and the line appears when the write has finished.
- The rule for the template's Save, Cancel and Auto Save controls is each game's own: the two games lay their dialogs out by different means (Petz 5's native dialog platform, Oddballz's page elements dressed from a template) and the control ids differ.
- The camera key inside the dialog (Petz 5's rebindable photo key) is Petz 5's; in Oddballz, Space takes no photo while the preview is open, as in the original.
- File > Saved Photos keeps its Oddballz name in the menu.

`tests/oddballz/oddballz-photo-shared-options.test.mjs` and `tests/oddballz/oddballz-photo-library.test.mjs` cover the shared settings module, the shared builder of the two controls and their places, the Oddballz storage key, the photo without its toy and the Gallery button's focus. `tests/oddballz/oddballz-photo-page.test.mjs` covers the kept-photo flow, `tests/oddballz/oddballz-classic-dialogs.test.mjs` covers dialog 614's layout, and the stock camera fixture and Dynaroo browser check follow the same flow.

Before the change to kept photos, the 22 camera and preview checks passed, including capture order, palette staging, retries and overlapping saves. Both album checks passed, covering real JPEG XL storage, thumbnails, guarded edits and legacy import. Two stock Walret checks passed: one uses the Shelf camera and the other the Space key. Both decode the saved JPEG XL and compare every pixel with the preview using the Petz codec’s channel checks. Green, blue and alpha match exactly; the decoded red value may be one level lower. The prepared-browser Dynaroo check follows Shelf capture, the kept photo, Reshoot, the Gallery button and gallery retrieval. Its hosted browser run and physical touchscreen behavior remain unverified. Earlier bundles without the camera recording retain the empty-Incubator message.

After a shelf photograph is taken the creature receives event 9. A stock stage test hatches Quadrapus, presses the camera button, captures the preview, then advances play. With seed 1, Quadrapus selects response 290 from QP.RDB and plays action 992 in global 26, local 79. The saved image captures the creature before that reaction. A separate dispatcher test covers response 289 and action 991. If the selected response leaves the global state unchanged, the original 10e0:36ad checks for an awake, onstage retail creature and compares a random draw with slider 1 before queueing action 983 and entering idle.

If saving a Toy Options preference fails, the next OK retries the pending preference even if its visible value is unchanged. A Robo Pogo regression changes Follow from Cat to Nobody, fails the first write, previews a different value and cancels it, then retries OK. A fresh visit reads Nobody from the saved preference. If two OK submissions overlap and the second fails, the profile reflects the first successful save. The toy keeps the newer mode in play, and the next OK retries that mode. The hosted Chromium phone scenario also changes Follow from Cursor to Nobody, checks the saved value in a separate database connection, then reloads and checks the reopened panel.

Toy Options exposes the Transformer, Seismo-Ball, Gravitron, Atomic Ball and Robo Pogo groups when their owners are available. Its original keyboard shortcuts are Alt+M for Make Permanent and Alt+O for Only On When Held. (The Pop Box group, with Song Length, Choose Tunes and its Alt+C, is not in Toy Options but in [the Pop Box's panel](#the-pop-boxs-panel-petz-5s-music-box-controls); what this paragraph says of the song length and of Choose Tunes holds there.) The checkbox changes take effect immediately and Cancel restores their previous values. General Options also accepts the original dialog’s Alt+letter shortcuts, including Alt+E for sound effects. A pointer release starts one of four installed Pop Box WAV files. The song length setting controls the spring release after 100, 300 or 600 ticks, or selects a duration at random. Choose Tunes previews songs, changes the selection and imports local 8- or 16-bit mono or stereo PCM WAVs. The browser saves imported songs and exclusions between visits. An unchanged Choose Tunes dialog makes no selection write. When a player changes a tune, the browser merges that filename’s new selection with the stored list. A two-tab regression checks that an older dialog preserves a song excluded in the other tab, including when one player chooses Select All or Clear All. While a save is pending, the checkboxes and both selection buttons are disabled. A failed write leaves the draft editable for retry. The original list holds 31 songs including the four stock tunes. Browser imports have a combined limit of 64 MiB. If Web Audio refuses an imported WAV’s sample rate, the Pop Box puts its samples in a buffer at the device rate and scales playback to the original rate. The 4 kHz PCM regression exercises import, immediate preview, repeat preview and disposal of the previous source. Pointer-driven stage tests change a Transformer beam in flight, restore the Gravitron’s attraction to a loose Seismo-Ball and throw an Atomic Ball at Valence 7. Restoring the default changes the ball’s drag; its wall bounce releases the original directional Quark animation. The modeless panel previews edits in play. Cancel restores its opening values, Defaults previews the original values, and OK persists accepted changes across eggs.

## The Pop Box's panel (Petz 5's Music Box controls)

The Pop Box has Petz Reframed's Music Box controls. Toy Options has no Pop Box
group, a click on the box opens the window, the window is named Pop Box, and it has the Repeat button.
The Pop Box has the window of Petz 5's Music Box ([Music Box window](../interface/music-box-jukebox.md#music-box-jukebox)): the same code,
not a copy, titled **Pop Box** (Petz 5's is titled Music Box; the code keeps the name Jukebox).

| Part | Shared code | Oddballz's own |
| --- | --- | --- |
| The window: Tracks list box with its keys, Previous, Play/Pause, Next, Repeat, the Music volume trackbar with the wheel, the state line, the title-bar X (no Close button), Escape and Tab | `web/shared/browser-music-box-jukebox.js` (moved out of `web/petz/browser-music-box-jukebox.js`, which exports it as before). It gained `titleKey` (the window's name), `extras` (a part of the window the game fills) and `isOpen` | `bindOddballzPopBoxJukebox` in `web/oddballz/pop-box-jukebox.js`: title `oddballz.toys.popBox`, the part with Song Length and Add Song..., and a tick box in each row of the list (the window's `rows` option, which Petz 5 does not pass) |
| The session between the window and the game (one command at a time, a closed or replaced session reaches nothing) | `web/shared/browser-music-box-controller.js` (moved the same way) | commands run between two updates of the playpen (the page and the playpen share one thread) |
| What a command does to the toy | Petz 5: `jukebox(actor)` in `web/petz/native-music-box.js` | `createOddballzPopBoxJukeboxControl` in `web/oddballz/pop-box.js` |
| Music volume | Sound Options' Music level, the same kept value. It is Sound Options' own level row, and with both windows open each bar follows the other at once (see [Music Box Jukebox](../interface/README.md)) | the output's `soundOptions` (`shelf-sound.js`) |
| The Repeat mode | kept per browser under `petz-port.jukebox-loop` | the same key through `oddballzPreferenceStorage` (`oddballz.petz-port.jukebox-loop`) |

**Opening it: a click on the box.** Petz 5 opens the window from the Music Box's own change-music button. The Pop Box
has no button, so a click on the box itself opens it. A click is: the left button (or a finger) pressed on a Pop Box
standing in the playpen and let go within 15 updates (about 0.45 s), the hand never more than 4 playpen pixels from
where it pressed (`POP_BOX_CLICK_UPDATES`, `POP_BOX_CLICK_PIXELS`, `watchPress` in `pop-box.js`). It is measured in
the game's own terms, the box's held word and the hand's place at each update, so mouse and touch are the same and
nothing of the page's pointer code changed. The press is only watched: the program grabs and drops the box exactly
as without it. So a click does what a quick grab and drop always did, and then the window opens:

- the grab stops a playing tune and tells the creature (118 if a tune played, then 111);
- the drop starts the box's next ticked tune and tells the creature (116 or 117);
- after that update the window opens, showing that tune playing.

A drag (the hand goes farther than 4 pixels, even if it comes back), a hold longer than 15 updates, the right button,
a box dropped into the Shelf and the press that takes the box out of the Shelf open nothing. A click on the box
while the window is open leaves the window as it is (the box still plays its next tune). There is no
menu row or key for it: Petz 5 has none for its Music Box window either, so a player who cannot use a pointer cannot
open it. Not checked on a touch screen.

**Toy Options has no Pop Box group any more.** Song Length, Choose Tunes and the group box are left out when dialog
606 is dressed (`2007`, `3007`, `10071` are `false` in its plan; the transcribed template is the original's).
`withoutEmptyGroups` drops the emptied group box and Robo Pogo's group moves up 63 units into its place. Two things
were added to that rule for this dialog: a plan can name controls that keep their place (`stay`: OK, Cancel, Defaults
and Help stay at the bottom, where a dialog has them, instead of rising to the middle of the column), and a combo box
counts as high as it stands closed (its template height is the open list's, which made the dialog 7 units lower and
its last controls touch the edge). The dialog keeps its size; the right column has plain face between Robo Pogo and
the buttons. Alt+C no longer does anything in Toy Options, and its Defaults leaves Song Length alone.

**Where the group's functions went: into the window.** Under the volume the window has the game's own part:

- **Song Length** (Jingle, Single, Extended Remix, Random): the same option (107, the same profile row, so a kept
  choice carries over). It is written as it is chosen (`world.writeToyOption` in `toy-settings.js`); it was previewed
  and kept by Toy Options' OK before. A write that fails leaves the choice in play and Toy Options' next OK tries it
  again.
- **Add Song...** takes a WAV of the player's own (see "The tunes: one place" below).

**The tunes: one place.** The window's Choose Tunes... button held the same list a second time. The button is gone, and so is the window it opened: the original's Select Tunes (program dialog 10065) has
no window in the port any more (its markup, its binder `bindOddballzSelectTunes`, its layout plan and transcribed
template, and the texts only it used are removed). What it did is in the window's Tracks list:

- **Every tune the box has is listed, each with a tick box.** A ticked tune is one the box plays by itself (a drop,
  the next tune, Repeat). The ticks are the selection Select Tunes kept, read and written through the same routine
  (`openPopBoxTuneSelection` in `pop-box-tunes.js`, the saved row `pop-box/excluded` through
  `scene.writePopBoxSelection`), so what a player chose in Select Tunes is what is ticked. The list is the box's own
  list in its order, so a row's number is the box's slot.
- **A tick is kept as it is changed.** There is no OK and no Cancel. While the write is under way the tick boxes and
  Add Song... are locked; a write that fails puts the tick back and says why in the window's message line. A tick
  starts and stops nothing: a tune that is playing plays on when it is unticked.
- **The last tick cannot be taken away.** The box stays ticked, nothing is written and the window says "The Pop Box
  needs at least one ticked tune." The original allowed none: on OK it asked "Are you sure you don't want the Pop Box
  to play any tunes?" (the port had put that question in the dialog, a second OK being yes). A list changed one tick
  at a time has no OK to ask at, and a box without a tune only runs its clock in silence, so the port keeps one. This
  is a port decision, not the original's rule. A player who had already saved no tune at all keeps that: the window
  opens with nothing ticked, Play, Previous and Next say "Tick a tune for the Pop Box to play.", and any tune can be
  ticked.
- **Choosing a row plays it.** A ticked row starts on the box, as before. An unticked row is heard without becoming
  one of the box's tunes: the box's playing tune is stopped as Pause stops it (event 118), and the file is played by
  the original's preview, the routine Select Tunes' double-click ran (`11b8:0f60`, `previewPopBoxTune` in
  `shelf-sound.js`: on the creature's sound owner). The box does not start, no creature is told of a tune, the state
  line stays Stopped, and the row stays the selected one until the box starts a tune or is taken by the hand. The
  next start from the window ends the preview. In the hand or in a creature's hold the box is left as it is and the
  preview is still heard.
- **Play, Previous and Next keep to the ticked tunes.** Previous and Next pass an unticked row; Play on an unticked
  row starts the next ticked tune after it. Repeat walks the ticked tunes as before.
- **Space ticks the selected row** when the list has the focus. The tick boxes are not Tab stops (the list is), so
  Tab goes round the window as before.
- **Add Song...** opens the browser's file chooser for a WAV. The checks and their messages are the routine Select
  Tunes used (`addSong` in `pop-box-tunes.js`: the file name the original can read, up to 64 MiB, no second song of the
  same name, at most 31 songs, 8-bit or 16-bit mono or stereo PCM), then those of Local Files, where the song is
  kept (see "The player's own songs" below), shown in the window's message line. The song
  comes ticked and appears in the list at the window's next reading of the box (a quarter of a second). While the
  song is being kept the tick boxes and Add Song... are locked, as Select Tunes locked its controls (the original
  finishes the copy before another command, `11b8:184f`). The difference: Select Tunes could not be closed meanwhile;
  the window can, the song is still kept, and a window opened again before the copy ends is locked until it does.
- **Not carried over:** Select All and Clear All (each row has its tick), the dialog's Help button (the manual is
  under Help in the menu bar), and Home/End moving between tick boxes (the list's own keys do that).

**What each control does.** The original box has one way to play: set down, it starts the next ticked tune after its
current slot (`1158:72e6`), tells the creature (event 116 or 117), and counts updates until Song Length ends the tune:
the lid opens and the head comes out (event 119), or the box arms itself (118), or, with the head already out, it
stops (118). A creature's singing reaction ends on 118. Every command moves the box by those routines and the sound
follows from them; none touches the sound alone, so what a creature is told is what is heard.

| Control | On the Pop Box |
| --- | --- |
| A track choice, Play, Previous, Next | The box's own start (`72e6`) aimed at that tune, the tune's clock at 0, then the drop's event (116 or 117). A tune that was playing is first told stopped (118), as a grab before a drop tells it. Previous and Next wrap round the ticked tunes. |
| Pause | A stop: the playing word and the clock are cleared, the box's sound is stopped, event 118 is sent (what a grab sends); no closing cue, the head stays in, and the list ends. The state line reads Stopped and Play starts the tune again from its start. |
| The end of a tune | Unchanged, always: Song Length, then the lid, the head or the stop, with their events and the brain record. |
| Repeat | Petz 5's three-state button. It decides what follows the end of a tune **the window started**: off, nothing (the original); all, the next ticked tune; one, the same tune. See below. |
| Music volume | Sound Options' Music level. |
| The state line | Playing while the box's playing word is set and it is not in the hand; otherwise Stopped. It follows what the box does by itself. |

**Repeat.** The tune ends by the box's own routine first; nothing of that end is changed or skipped. Then, 30 updates
(0.9 s) later, the window's list starts the next tune by the same start a command uses (`72e6`, clock 0, event 116 or
117). The count starts at the head's release when the lid opens, so the pop, reset or closing cue is heard and the
release (which stops the box's sound) cannot stop the new tune; 30 updates is the port's choice, the original has no
such wait because it has no such list. The new tune plays on the box as its end left it, which is what a drop does
in that state: after the head came out it plays with the head out and ends with the stop (cue 96, event 118); an
armed box plays armed, and a creature coming within 70 pixels opens its lid as ever (the list then goes on from that
end). **The creature is told of every end and every start**: with Repeat on it gets 119 or 118 and then 116 or 117
again for each tune, and can react to each (startle at the head once, sing to each tune).

Repeat applies only to a tune started from the window, as in Petz 5. A tune started by a drop (a click included)
plays once, as in the original, whatever the button shows; so does every tune before a window has been opened in the
visit. A grab, Snow, the Shelf, Pause and Repeat off take the box out of the list. In the 0.9 s between two tunes
the toggle shows Play (the box is silent): Repeat off or picking the box up ends the list there.

Two things differ from Petz 5, each for a reason of the toy:

- **No pause in the middle of a tune.** Petz 5 pauses the Music Box's DirectSound buffer and resumes it. The Pop Box's
  tune is a mixed sample that plays whole, and the tune's length is the box's update count; holding one without the
  other would let the creature hear a tune the game says has ended, or the reverse.
- **The list does not override the play time.** In Petz 5 the window drives the Music Box as a playlist without the
  box's own play time. The Pop Box's play time is the toy: its end opens the lid. Here every tune still ends by Song
  Length.

**The box away from the floor.** In the hand it takes no command (its drop starts its next tune). In a creature's
hold a command is refused and the window says "Put the Pop Box in the playpen to play its tunes."; the window stays
open in both cases. **Back in the Shelf the window closes by itself**: the control answers "not
available" while the Shelf holds the box, whether the hand dropped it there or Cleanup put it away, and the window
closes at its next reading of the box (within a quarter of a second). A box in the Shelf has no window to open
either. A playpen without any tune, or one that does not run the box, has no window. Petz 5's Music Box window is not
changed by this.

**The player's own songs (in Local Files' store).** Added songs are kept by the Local Files store
Petz 5 and Oddballz share, in Oddballz's own database `oddballz.local-files.v1`
([Oddballz's Local Files](storage.md#oddballzs-local-files); `web/oddballz/local-files-types.js`,
`local-files-runtime.js`). What a player can notice:

- A song is kept in its converted form: its sound package (FLAC) where that is smaller than the WAV, else the WAV.
  The box plays the rebuilt WAV, checked against the song's SHA-256.
- A new song is taken as Petz 5's Local Files takes one, after the box's own checks: plain PCM, 8 or 16 bit, mono or
  stereo, **8,000 to 48,000 Hz, at most 10 minutes and 32 MiB**. A song outside that, which the box took before, is
  now refused with Petz 5's sentence in the window's message line. The file is rewritten (its samples under a 44-byte
  header), so a song with chunks before its samples plays exactly as the box's mixer reads it; its name gets the
  ending `.wav` in lower case.
- Songs added before are not touched by the new rule: each is moved to the store as the file it was, in the
  background after a start, verified before the old copy goes, and it stays in the list in its place with its tick
  meanwhile and afterwards. A song that cannot be moved stays where it was and still plays.
- A song that fails its checks at a start (damage in the browser's storage) is left out for that visit with the
  notice "Some imported Pop Box songs could not be opened"; it is not deleted and no other sound is played for it.
- The bounds are the box's own (31 songs with its tunes, 64 MiB of the player's together), now checked inside the
  store's write, as the old row's transaction checked them.
- A stored song can be renamed, downloaded and deleted in [File → Local Files](storage.md#file--local-files), which also
  lists the box's own tunes with their ticks.

The ticks did not move: the row `pop-box/excluded` of `oddballz.game.v1` is a setting, and the names it lists still
match. The controls still read songs from one place, `oddballzPopBoxTracks(songs)` and `oddballzPopBoxList(songs)` in
`pop-box-tunes.js`; the runtime fills `scene.customPopBoxWaves` and `scene.addPopBoxSong`, and `addSong` registers
the file the store answers.

Tests: `oddballz-pop-box.test.mjs` (the two lists: ticked tunes and every tune with its tick; each command's effect
on the tune, clock, playing word and events; Play, Previous and Next past an unticked tune; an unticked row heard by
the preview without starting the box; nothing ticked; a tune started from the window ending by Song Length; hand,
creature's hold, Shelf and no tunes; click against drag, long hold, right button and Shelf; Repeat all, one and off
after the armed end and after the head; a dropped tune left alone), `oddballz-toy-sound-stop.test.mjs` (the commands
and Repeat on the real sound owner and mixing output: what is heard), `oddballz-toy-options-page.test.mjs` (the
window on the page: title, every tune with its tick box, every control, the preview of an unticked row, Repeat kept,
Song Length; staying open while carried and closing when the box is in the Shelf; a tick written, locked while it is
kept, put back on a failed write, Space, the last tick; a saved empty selection; Add Song... with its lock, its
message and the new ticked row; no Select Tunes left on the page; Toy Options without the group),
`oddballz-classic-dialogs.test.mjs` (606 without the group; no plan or template 10065) and the import list of
`oddballz-shell.test.mjs`. The removed Select Tunes tests covered the dialog's
own keys, its draft kept until OK and its Help button; Help's failed load and retry stay covered in
`oddballz-egg-info-page.test.mjs`. Not checked in a browser: the click with a real mouse and finger, the window over
the playpen, the tick boxes' size in the list's rows (13 pixels, 40 on a phone), the file chooser, Toy Options' new
layout, and the sound through speakers.
