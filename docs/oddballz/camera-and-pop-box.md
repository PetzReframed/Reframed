# Oddballz: the camera and the Pop Box

[Documentation](../README.md) | [Oddballz](README.md)

What the camera and gallery share with Petz 5, the Photo window, postcards, and the Pop Box panel.

### What the camera and the gallery share with Petz 5

The Oddballz camera and gallery are the Petz Reframed ones. The code is one, kept apart per game by name:

| Part | Module (both games) | Oddballz's own |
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

Not verified when written: the asset tools and the tests were run afterwards, separately from the writing. The look of the Postcards window, the choices' pictures inside their buttons and the camera tile's enlargement
(42 pixels shown in a 77 by 80 frame) had not been looked at when this was written.

Prepared: the layout, `tests/oddballz/oddballz-classic-dialogs.test.mjs` (the case for
dialog 614 rewritten), `tests/oddballz/oddballz-photo-shared-options.test.mjs` (two cases added: one definition for both
games; the definition against Petz 5's resource), `tests/oddballz/oddballz-photo-page.test.mjs` (two cases added: the
buttons, the camera picture) and the photo part of `tests/oddballz/check_browser_oddballz_playpen.py`. The paragraphs
below describe the controls' meaning, which did not change; where they place a control in the row of Auto Save Photos,
at Cancel's or at Help's, or name Reshoot, this section replaces them.

`photoAlbum` now only leaves out what has no meaning without picture frames: the frame pictures row of Show, Put in a frame..., Add pictures... and the room line of Details. Download as offers the same four formats as Petz 5 (JPEG XL first, PNG, BMP, GIF); an earlier build left BMP out.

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

`tests/oddballz/oddballz-photo-shared-options.test.mjs` (4 cases) and one case in `tests/oddballz/oddballz-photo-library.test.mjs` cover the shared settings module, the shared builder of the two controls and their places, the Oddballz storage key, the photo without its toy and the Gallery button's focus. `tests/oddballz/oddballz-photo-page.test.mjs` was rewritten for the kept-photo flow (13 cases), `tests/oddballz/oddballz-classic-dialogs.test.mjs` gained the case for dialog 614's dressing, and the stock camera fixture and the Dynaroo browser check follow the same flow. These rewrites were prepared without being run.

Before the change to kept photos, the 22 camera and preview checks passed, including capture order, palette staging, retries and overlapping saves. Both album checks passed, covering real JPEG XL storage, thumbnails, guarded edits and legacy import. Two stock Walret checks passed: one uses the Shelf camera and the other the Space key. Both decode the saved JPEG XL and compare every pixel with the preview using the Petz codec’s channel checks. Green, blue and alpha match exactly; the decoded red value may be one level lower. The prepared-browser Dynaroo check follows Shelf capture, the kept photo, Reshoot, the Gallery button and gallery retrieval. Its hosted browser run and physical touchscreen behavior remain unverified. Earlier bundles without the camera recording retain the empty-Incubator message.

After a shelf photograph is taken the creature receives event 9. A stock stage test hatches Quadrapus, presses the camera button, captures the preview, then advances play. With seed 1, Quadrapus selects response 290 from QP.RDB and plays action 992 in global 26, local 79. The saved image captures the creature before that reaction. A separate dispatcher test covers response 289 and action 991. If the selected response leaves the global state unchanged, the original 10e0:36ad checks for an awake, onstage retail creature and compares a random draw with slider 1 before queueing action 983 and entering idle.

If saving a Toy Options preference fails, the next OK retries the pending preference even if its visible value is unchanged. A Robo Pogo regression changes Follow from Cat to Nobody, fails the first write, previews a different value and cancels it, then retries OK. A fresh visit reads Nobody from the saved preference. If two OK submissions overlap and the second fails, the profile reflects the first successful save. The toy keeps the newer mode in play, and the next OK retries that mode. The hosted Chromium phone scenario also changes Follow from Cursor to Nobody, checks the saved value in a separate database connection, then reloads and checks the reopened panel. This browser check awaits a hosted run.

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
both games share, in Oddballz's own database `oddballz.local-files.v1`
([file-storage.md, Oddballz's Local Files](page-and-storage.md#oddballzs-local-files); `web/oddballz/local-files-types.js`,
`local-files-runtime.js`). Not run when written. What a player can notice:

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
- A stored song can be renamed, downloaded and deleted in [File → Local Files](page-and-storage.md#file--local-files), which also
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
`oddballz-shell.test.mjs`. The first version (a button in Toy Options, no Repeat) and the
click-to-open version passed their runs; the ticks, Add Song... and the closing in the Shelf
were written without being run. The removed Select Tunes tests covered the dialog's
own keys, its draft kept until OK and its Help button; Help's failed load and retry stay covered in
`oddballz-egg-info-page.test.mjs`. Not checked in a browser: the click with a real mouse and finger, the window over
the playpen, the tick boxes' size in the list's rows (13 pixels, 40 on a phone), the file chooser, Toy Options' new
layout, and the sound through speakers.

Stock Quadrapus can pursue the Seismo-Ball while the player holds it. With the original Brain and seed 1, taking the ball from the shelf sends event 67 and selects response 196. After a gentle drop beside the creature, event 70 selects response 189. The ball stays loose while Quadrapus plays its reaction. The stage test checks consecutive poses from the authored 463–478 frame range. Separate component tests exercise holding a caught Seismo-Ball, its two physical contact sounds (slots 2 and 3 at `1158:34a5`), wrestling and mouth carrying. The stock drop does not demonstrate that capture.

When a loose Seismo-Ball hits the edge of the playpen, it plays sound slot 5 (`BB_THUD2`) before its rolling sound. Even a slow impact sounds, and hitting both edges at a corner produces one wall thud. Dropping the ball makes its own thud. A stock playpen test takes it from the shelf, throws it toward the right wall and compares both sounds with the retail WAV. It hears one on release, silence in transit, and one on the tick when the ball changes direction. Original routine `1130:28e8` gates the effect on playpen mode. The original could also shift its desktop window on impact. The browser keeps its window in place.

In Reframed, a rolling Seismo-Ball can strike another loose Seismo-Ball or an Atomic Ball. A head-on hit against a stationary ball sends it rolling in the same direction. A glancing hit deflects both balls. Balls in the hand or on the shelf stay put.

A loose eye has its own voice table. While the player holds it, action 21 can choose one of nine entries. The retail files contain eight of those recordings, including `EY_IDLE3`, which the Grub Jar also uses under another path. The ninth entry, `EY_FEAR2`, is absent from both sound libraries and stays silent. Component tests compare all eight available recordings with their original WAV bytes. A stock playpen test drops the Seismo-Ball on Walret, picks up an ejected eye, holds it until its voice plays, then returns it to Walret’s face.

When a creature stops walking toward a toy, it releases its gaze immediately. Its movement still follows the toy through any queued walking frames until the script reaches its target-clear command. A right-button pickup explicitly cancels movement before switching the cursor to the carrying hand. In the stock Quadrapus visit, touching its coat while it approaches the loose Fire toy reaches the target-clear command in that same update.

A player can stroke a sprayed creature while its coat is still fluffed. In the stock Dynaroo visit, a Snow shot from the Fire toy hits Dynaroo and its retail Brain selects response 214. Pressing exposed coat takes it from sprayed local 61 through petting entry 47 to active petting 48 in the same update. All 67 coat fuzz values clear, the single Snow contact stays recorded, and releasing the button frees the hand.

In attack global state 1, local state 5 attaches a captured physical toy to paw ball 66. A free left-hand stroke on exposed coat can interrupt that first grip. Leaving the state releases the saved target with the original directional impulse. Directed Transformer and Flavorizer checks cover the occupied hand, the free stroke and the released toy. In the stock Lips visit, the Flavorizer passes through local 5 into wrestling in the same update, so that visit verifies the later interruption.

Dropping the Seismo-Ball directly onto stock Walret triggers event 74 and response 92. The original reaction rolls separately for each eye. In the stock playpen test the hand picks up an ejected eye and releases it over Walret, restoring the corresponding eye and requesting sound 67. A component test covers both eyes, both pointer buttons, the 50-pixel margin above the creature and the change to blind or idle behavior depending on whether the other eye is still out. Touch input can take a stock egg from the tray, hatch Walret, pick it up with two fingers and return it through the funnel. Restoring a cached page releases old touch captures. The prepared Chromium check for a portrait phone now follows Walret through a one-finger hatch and a two-finger pickup, carry and release at the funnel. The check cancels the first-return naming prompt, reloads the saved egg on the following day and hatches Walret again with one finger. It checks for visible pixels in the creature’s bounds and reads the stored age independently before and after the second hatch (1 and 7). Local stage, coordinate and profile checks pass. The hosted browser run and physical-device playtest remain pending.

A second stock Walret test leaves the ejected eye on the floor after the Seismo-Ball hit. The eye now walks back to its own socket without mouse input. Focused tests cover both socket positions, the other eye already returning, the 280-update timer boundary and the separate behavior when the creature is in its egg.

Returning Robo Pogo to its shelf can trigger Quadrapus response 207. The stage test returns the toy using the hand, checks the two slider values and observes action 933 advancing through visible frames 1877 and 1878.

Two pointer-driven tests cover Lips and Modvark. When the player lifts Fire from the shelf, Lips turns toward it and plays its fear reaction (event 140, response 184, action 705). Shaking the empty hand in front of Modvark can produce response 188 and action 862 in its retail script. Both tests advance through successive animation frames. Photographing Honker from the shelf can select response 284. After the camera capture, Honker runs its retail action 986 and resumes the normal visible state. A stage regression covers that transition alongside the Walret and Quadrapus camera paths. In a stock Dynaroo session, releasing a Grub from the Jar after a trick raises the selected response weight from 10 to 35. Dynaroo subsequently eats that Grub and registers its actual flavour (Brain event 29, response 239). In a separate untouched playpen, Honker finishes begging for Slime Food and turns its attention to the hand. Leaving the hand stationary for 2,520 samples reaches event 21 and Honker starts its collection activity (response 222).

When frightened Lips starts forming a loose egg, the selected creature still owns its profile until the egg script finishes. Hiding or closing the page during that interval now preserves its hatched age and learned events. The stock regression reopens the saved record through a separate connection. A never-hatched egg held in the hand still receives no creature save.

A stock stage test hatches Skorch and lifts the Gravitron twice with the normal pointer. The first lift selects response 209. The second selects response 297 from Skorch’s event table and plays `PF.scp` action 999, variant 0. The stage shows frames 2406, 1877 and 1878 before Skorch resumes navigation. Releasing the toy returns it to the shelf and emits event 78.

While a creature owns the Gravitron, its normal update pulls nearby loose toys toward the chest and plays the original field sound. The effect starts with physical ownership and continues with the toy hidden after swallowing. The body's field uses a fixed range and strength. [Original routine and regression](bugs/port/swallowed-gravitron-did-not-pull-toys.md)

A free hand on exposed coat can interrupt swallowed Gravitron play and start petting. The swallowed toy remains inside the creature. [Original coat receiver and regression](bugs/port/swallowed-gravitron-blocked-coat-strokes.md)

One Gravitron path remains unresolved after a creature swallows the toy. If its walk exceeds 20 attempts in global state 33, the original jumps via a stack word that the timeout branch at `10f0:0d50` leaves unwritten. The port stops there. The selector at `10f0:0f52` aliases the word 0x18 bytes below SP immediately before the caller’s far call at `10c0:40a4`, or `BP-0x28` in the Cat local-state dispatcher at `10c0:3c0b`. The ordinary walk wrote a selector at `10f0:0e3c`. The last writer to that word between attempts is unknown. The site-87 timeout sets a force-contact flag, but the chosen movement arm runs first and can clear the flag or leave before contact processing.

Painting Lips with its favorite Flavorizer swatch, number 4, can select response 190. A stock test hatches Lips, selects the swatch with four clicks on the color arrows and strokes its coat. The original reaction plays action 709, sets slider 11 to 70 and reduces fear by 25.

Relighting the playpen after more than 28 dark updates can trigger a resting reaction in Lips. A stock test uses the Shelf light switch, waits 32 updates, and turns it on again. It observes event 161, response 212 and a fresh entry into Resting with its corresponding animation. The directed script check verifies that the interrupted action retains the original mode-0 completion behavior.

When Zott’s Gravitron returns to its shelf slot, retail event 78 can select response 206. A stock playpen test picks up and returns the Gravitron, then observes Zott enter the emotional state and play action 932. The response sets sliders 11 and 1 to 20. Zott’s authored energy cycle subsequently moves slider 1 to 100 in that test.

A player can throw the Transformer across the floor for a freshly hatched Zott to chase and catch. In the stock playpen replay, one fast pointer release produces event 60. With seed 60, the retail AN.RDB table selects response 197. Zott walks toward the sliding toy, catches it at paw ball 66, releases it and returns to search (global 7, local 23). The Transformer remains visible and moving on the floor.

A stock Zott can hear a Transformer shot and return to idle. A playpen test hatches Zott and releases the gun once using pointer input. With seed 3, event 63 selects response 204 from the original `AN.RDB`. The reaction clears the previous script and enters global state 5. Zott retains the learned response after its first wall action consumes the active response. Other selections are possible for the same shot.

Dynaroo’s original learning table gives the stationary-hand event three possible reactions. Response 242 sets mood to 90, reduces fear by 25 and plays action 941 without turning to look at the hand. A directed test exercises that choice. The stock playpen replay with seed 1 reaches the stationary-hand timer naturally and selects the alternative response 243.

Lips can pounce on the Flavorizer and hold it during a stroke with the starting swatch. The toy tracks body ball 66 while held. If the Oddball declines to eat and starts wrestling, it reacquires the Flavorizer at the same ball and plays the wrestling animation. In the carrying branch, the Flavorizer moves to mouth ball 7 and stays attached as the Oddball reaches its waypoint. Both later branches have directed tests that start with the Flavorizer already held. When the contact cue fires, the Flavorizer chooses from three original sound slots. A second test directs the neutral swatch to one of the responses in Lips’s own table, response 210, and checks that Lips plays action 346. The pounce test uses the ordinary hatch and pointer sequence.

While Honker lines up to swallow the Atomic Ball, stroking its coat interrupts the approach. The ball stays loose and visible. Once the swallow cue has transferred the ball to Honker, a stroke still interrupts feeding and the ball stays with Honker. An uninterrupted stock test checks the swallow separately. Walret can also be stroked while eating from a dropped Slime Tube. After the first bite, the tube remains on the floor with exactly five units consumed and Walret returns to normal drawing depth. These interactions use the same coat-contact check as the original feeding activity.

A frightened Jester can accept a coat stroke while fleeing after the player puts it down. The stock Jester regression checks that the stroke interrupts fear and that lifting the finger lets petting finish while Jester stays onstage. A continuous stroke on Walret is checked alongside it.

When the periodic hunger check emits event 165, a creature whose learning table selects response 202 interrupts its current action and seeks the Slime Tube. The Cat remains the source in the learning record even though the feeding target is the tube. A stock Quadrapus test hatches the egg normally, sets fullness to five, then advances the calendar until the creature enters the feeding activity. The test does not measure how long a newly hatched animal takes to get hungry.

An explicitly hungry Walret can eat from the Slime Tube and return to the tray through the open funnel. The bite consumes five units of food. On departure, the creature’s current fullness is saved in profile row 10 of its own tray slot. The next same-day hatch resets live fullness to 50 and keeps the saved age. The stock playpen regression checks the bite, the saved profile in a fresh storage connection, an unrelated slot and the visible return.

The stock Quadrapus grip test checks that a finger stroke releases Fire from body ball 66 and gives the toy positive throw speed. Current runs reach the approach but are interrupted before the grip, leaving these post-grip assertions unverified. A separate stock check passes for a stroke while Quadrapus is still walking toward Fire. With the common Brain tables, stock Lips walks to the Transformer, knocks it off the Shelf and fires it. Separate regressions enter the chase after the shot and verify the catch, wrestling, contact sound 103 and release with throw speed. A coat stroke during wrestling releases the toy and starts petting. The player’s hand remains empty.

After a floor release, stock Quadrapus can approach Fire while a Snow projectile launches and strikes elsewhere. Reproducing the subsequent pounce and attachment at body ball 66 remains open. In the seeded playpen, Snow launch event 147 interrupted a distant walk. Bringing Fire closer allowed stalking, but its next launch again selected an intervening response. The original hold animation requests `FE_SPRA1.WAV` on Fire at cue 7 when its roll is below 75. Directed checks cover that boundary and the common two-contact approach for the nine toys from Transformer through Slime Food. Natural pickup and arrival have not been verified for all nine toys.

A stock stage test picks up the Gravitron from the Shelf and measures the loose Seismo-Ball moving toward it. The field checks cover polarity reversal, critical mass, distance and intensity. The Gravitron changes the Cat’s body and ball scales, and plays a cue at each new multiple of 25. After hatching, Walret can repel the Gravitron and return to idle once it moves out of range. A separate stage test starts with the Gravitron already captured. The original mouth animation hides the toy, then cue 4 queues event 83. On the next tick the retail Brain selects response 219, stores the learned response and enters global state 33.

The sustained-push reaction has a separate path through global 34, local 91, into global 19, local 62. When the item animation finishes, the original handler at 1180:10a1 reads slider 8 again. A value of 50 or higher starts fear (global 17). Below 50, a roll under 50 starts grooming (global 12). Both transitions retain the current target. The fear and grooming stock Walret regressions enter global 19 directly with the Gravitron as target, set the slider and roll, and advance the authored animation on the playpen clock. The earlier sustained-push regression supplies the force and event 84, exercises local 91, and reaches the separate hand-navigation exit. Two further stock Walret tests exercise a roll of 100 on the remaining branch. The handler evaluates the old target, then sets the target to the hand. Slider 5 at 49 starts snubbing (global 10), and at 50 it starts stalking a nearby hand (global 1). Both tests previously stopped at the missing global transition.

A double-click during navigation search (local 23) can also direct a creature toward the hand. At 10f0:4205 the original handler checks whether the search has completed its first action, then chooses flight, pursuit, walking toward the hand or affection. Five threshold cases check the order of the random draws and the selected destination. A separate stock test hatches Walret, explicitly starts the search and sets that action-complete flag, then double-clicks using the playpen pointer. Walret records event 15 and starts stalking the hand (global 1, local 2). The setup isolates the click from the time needed to enter that state through ordinary play.

Stock playpen tests cover a ray opening the Pop Box, a ray starting a song on its exposed head, and Snow retracting the head before impact. On a desktop browser that exposes changes in window position, moving the window gives the spring a push determined by the change in stage-relative pointer coordinates.

A stock Robo Pogo test charges the toy by dropping the Seismo-Ball, picks it up and holds it against Walret. Contact registers twice, ten updates apart. Throwing the toy fast then starts the hopping animation with speed 20 and charge 40. A separate stock-stage check drops Robo Pogo on the floor, aims the Transformer from its right and releases the gun. The beam launches (event 63), hits Robo Pogo first (type 21), records impact event 66 and returns to storage. The hit raises the toy from charge 40 or less into its angry range of 42 or more. The prepared-assets workflow requires this pointer-driven stage check. Physical-browser play remains unverified.

Robo Pogo hops toward the cursor or the active Oddball, or wanders when Follow is set to Nobody. A retail stage regression takes it from the shelf and exercises all three settings after Walret hatches. The original filmstrip marks the start and stop of each hop. Right-double-clicking a loose Robo Pogo opens Toy Options and preserves an existing dialog’s draft. From a saved walking observation, a hatched Walret mounts the loose toy, follows its original landing cue and balances. A separate stock test uses pointer input to drop the Seismo-Ball and charge a loose Robo Pogo. When the Pogo hits Walret, the retail Brain selects response 214 and Walret cowers.

A newly hatched Modvark walks up to the shelved Pop Box and strikes the shelf. On contact, a roll below 90 moves the spring head at speed 50 in the swat direction. The remaining rolls push the box. A second independent roll decides whether to continue swatting a loose box. A stock playpen test follows a pointer drop, a successful hit and Modvark continuing the swat. Focused chase tests cover attaching the box and spring head at paw ball 66 and releasing both. Reaching that catch through normal play with the corrected random sequence remains unverified. The bite cue and swallowed-toy event 115 have separate component coverage.

The retail Lollipop uses its original articulated model when carried or dropped. Its ordinary pointer test checks the shelf slot and stage pixels through pickup, floor release, regrab and return, including the PULL1 and PUT2 recordings. Starting from the feeding decision, a stock Walret follows the held toy, licks it, and records its flavour. It continues feeding on the floor after release, switches back when the player picks it up and detaches when the toy returns to the shelf. A separate stock test starts with an untrained Walret. The player leaves the Lollipop on the floor during the hatch. Walret notices it and chooses to eat before the player offers it by hand. Another newly hatched creature, Modvark, walks to its favourite shelved Lollipop and knocks it free. The player can catch it at its new position. Component tests check reach, aiming, coat restoration and tongue visibility.

A creature that snags a held Locopop can hang from it and take it into its paw when the player releases it. In a stock playpen, a grown Lips selects pursuit response 196 after the player picks up the Locopop (event 88). Offering it within licking distance raises event 98, and the higher-priority response 201 interrupts pursuit while the hand still holds the toy. A playpen state test follows the completed snag through contact sound 95 and transfer to paw ball 66. A naturally selected catch by stock Lips still needs a gameplay replay.

The Flavorizer paints the contacted body area while preserving the ball’s shade. The paint scan at `1158:a048` handles the creature, three Grubs, Liqui-Food and Locopop. In a partially populated stage, a missing owner can resolve to the left eye. The Flavorizer skips that lookup result, so touching the loose eye leaves its colour intact and the tool ready for the next drop. In a retail playpen check, holding the eighth Flavorizer swatch against a hatched Walret sets the paint flag and sends event 158 from the Dropper. The response selected by WA.RDB enters global state 26 and local state 79. Two independent pointer-driven runs with the periodic Cat animation timer active cover both responses in the original Walret table. Seed 1 selected response 234 and played animation 570. Seed 2 selected response 249 and played animation 1039. The older retail bundle with hatchable eggs also offers **Options → Restore Original Colors → Oddballz**. A stock test hatches Walret with a saved coat and resets its paint through the menu. Other restore commands appear with their required food tools. The retail Restore Original Colors menu can independently restore Liqui-Food and Locopop after both have been colored with the Dropper. A stock playpen regression checks both Shelf markers, the physical toys and the Locopop ball color; neither command advances gameplay or changes the selected Dropper flavor. The Oddballz command restores a painted Walret to its model colors. Grubz restores the three original Grub flavors (7, 5 and 11). Everything runs Oddballz, Liqui-Food, Grubz, then Locopop twice, as the native menu does. The stock room and shell tests cover this order, first startup and dismissal without painting. The shelf arrows select the Dropper’s flavour. A stock test selects Walret’s disliked flavour and applies it to the Lollipop, then selects its favourite and applies it to the Slime tube. Each toy keeps its own flavour and each matching selection records one preference event. A held-tip test paints Walret after hatching, verifies the 14-tick contact cooldown and checks the saved paint rows. The retail installation includes 24 paint textures. The shelf and the pet share the decoded 128 by 64 pixel data for each texture. The browser lists texture filenames alphabetically after the 16 solid colours. Players can use the shelf arrows or press the current swatch to open the original six-row palette. Releasing over a row selects that paint. On the web, a wheel turn over the open palette scrolls its rows in place using the same row order as the original arrow handler at `1150:7291`. The hit test accounts for canvas scaling. Wheel input outside the palette and browser zoom gestures remain available to the page. A stock playpen regression applies ANT4 to Walret through the shelf arrows, reopens the saved pet and compares the resulting pixels with the same pose without the pattern. Crossing Walret’s disliked flavour also runs the original reaction and returns the pet to navigation. Physical-device observation remains outstanding. A sound test follows four original recordings through all seven supported egg tables, including the queued repeat after direct sound 296. Four local-state checks cover pursuit of Slime Food, sweeping the saved toy positions, grooming a nearby toy, and ejecting the swallowed Gravitron on the original cue. If a global-state-33 walk completes more than 20 times without arrival, the original timeout reads an unwritten stack word. The value used by the retail game on this path has not been established.

On a happy return visit, Modvark can begin flying after the Dropper is released. A single finger touching its exposed coat during flight now starts petting. A stock stage check waits for Modvark to move before touching its coat. After the finger lifts, the same stage test waits for Modvark to leave petting, display two different onstage poses, and accept another pickup. A separate check follows the flight without petting.

When Modvark begins grooming after a neutral Flavorizer stroke, the player can release the Dropper, touch an exposed coat ball, stroke the creature and lift the finger. A stock playpen test verifies the transition from grooming to petting. While Options is open, Up and Down move focus through available commands. Right opens the Restore submenu and Left returns to Options. Arrow navigation alone does not run a command.

Skorch’s stock behavior table can select response 187 when the player picks up Fire again. It interrupts the current script, retains Fire as its target and begins its snubbing animation (action 457). The stage regression hatches Skorch and reaches this branch through ordinary pointer input. After putting Fire down, touching an exposed coat ball interrupts snubbing and starts petting. When the first-return naming dialog is open above Toy Options, Escape dismisses Name and preserves the live toy preview. A subsequent Escape in Toy Options rolls the preview back.

Honker’s original response 198 can begin play with any of the three held Grubs. The retail play handler can choose a chase on a roll below one third of slider 1. Directed checks cover entering that chase, walking and the first contact for each Grub. In two stock replays the player takes two Grubs from the Jar. Honker selects response 198 on the second offer, and that tick’s held-food check redirects it to global state 41 and walking local 25 while the hand still holds the Grub. One replay enters the chase from playing before the held-food check. The other sets the play slider to zero when the second response is selected and verifies the direct transition from playing. Six directed carry checks cover the next sequence for all three regular Grubs. A creature transfers the Grub from paw attachment 66 to mouth attachment 7, plays action 541 and walks to a waypoint. Exiting the carry clears the Grub’s carry flag if it still has value 8. An uninterrupted player-driven capture and carry remains unverified.

Honker can react when a loose Jar Grub disappears. In a stock playpen test, the player crushes the Grub with the Seismo-Ball. The original brain selects response 184 for the missing Grub, while the higher-priority ball drop keeps response 215 active. Two separate tests drive retail brain rows 26 and 36 to response 208. That response sets sliders 11 and 1 to 20 and plays action 930 with the original age-dependent variant. The pointer test establishes the priority decision. The two row tests establish response 208 itself.

A stock Zott playpen test hatches the creature and drops its favorite Gravitron with Only On When Held enabled. In that run Zott surveys the room and approaches the Atomic Ball on the Shelf. The test reaches that decision through pointer input and game ticks. The separate swallowing test begins after capture.
Focused tests cover both branches, incomplete pairs and corrupt frames. The bundle used for those extraction tests predated the exports. The stage tests above exercise Shelf interaction with the later owners, holder migration, rectangle publication and input handling.

Egg pickup in the public pointer handler follows the two original hit tests.
A left press uses the optional absolute rectangle when any edge is nonzero.
A right press always uses the ordinary sprite rectangle. Releasing either
button computes movement as signed 16-bit deltas before calculating throw
speed and direction. The rectangle and throw fixtures exercise both buttons,
including a one-pixel move across the signed coordinate boundary.

Native Filmstrip construction and setup leave current-frame and stepped words
unwritten. The separate native owner preserves this distinction from the
existing egg convenience player. Real clear/queue/step operations initialize
the words they write; premature reads fail explicitly as a port boundary.
Reset removes the resource/path association but retains the old queue, loaded
flag, frame count and history. Setup publishes the new count before replacing
the queue and writes loaded last, retaining completed changes on failure.
Decoded frame bytes are borrowed; each owner has its own mutable queue. These
constructors do not yet register playable toys or activate their input handlers.

The original Shelf uses thirteen actual toy owners in slot order
16/17/18/19/20/21/22/24/25/15/26/23/32, plus ShelfLimbo (3) and Egg (14).
Its 1150:4b86 routine migrates holders before publishing their home rectangles. The shelf publication
component reads the active filmstrip frame, button offsets, tray state and holder identities to update
all thirteen toys and the Egg. Tests cover open and closed shelves, moved items and partial failure.
The public painter still needs all thirteen constructed owners before it can use that routine. GrubJar's 1150:772a routine is manual input,
separate from Food's periodic twenty-update target path. In retail mode the type-24 Slime Food owner opens the
`Food.flm` filmstrip with option 1 before entering the shelf. In non-retail mode it enters Limbo. New bundles
carry the retail FOOD frame table and packaged image. The browser checks complete pairs before requesting
any filmstrip. Bundles from before the Ball and Food strips were added can still load their available shelf art.

Target/action setup (10f0:4e6e) clears scripts before publishing target/action,
then draws its repeat count. The optional branch uses the resolved type-8
owner's stored middle, captured dimensions and inclusive signed-WORD bounds.
Fear and the other three live sliders can independently select actions 150
and 151; the second branch may replace the first. Failure leaves the completed
prefix intact. The post-dangling caller uses the helper and can enter global state 7. The
ordinary Walret floor-release fixture passes through local state 23 and
returns to global state 5. At pickup the Cat’s sound owner stops its active
sample before the dangling emotion plays. On a floor release, Fear above 49
and a native random roll below 80 can select the hand as target and start
global state 17. A fresh playpen with Jester’s saved Fear at 86 exercises
this branch through a right-button pickup, carry and floor release. During approach search, the Cat keeps looking at the same hand as it moves.
A two-update test moves the hand across both axes while the search timer runs
and checks that the eyes follow without consuming another random draw. Further
moving-target interactions and the double-click branches still require coverage. In a playpen with the event processor and food owners, global state 5 uses the retail idle selector. Small fixtures without those services use the idle stand-in. The retail idle chooser can select Curious (global state 36) with the hand as its target. The original handler at `1128:2479` chooses circling, staring or poking (local states 75–77). Reframed runs the three local behaviors and their walking and target callbacks. In a seeded pickup-and-release sequence, Walret chooses the hand and begins walking toward it to poke. Directed state-entry tests with the full retail tray and a hatched Walret verify all three authored alternatives. Walret approaches the first circle waypoint, completes the poke sequence, or stares using actions 404, 146, 216 and 148 before returning to navigation. Handler tests cover circling in either direction and a moving target. The hidden Cat and each egg reload now initialize the native hand approach (target 5, action 152, two repeats, mode 1). Previously a poke could finish before any other behavior established an approach, stopping the playpen when the Cat returned to navigation. These tests use authored animation data and advance the room without drawing it.

Gathering keeps its limit, meeting point and toy history on the playpen creature across egg reloads. Make a Mess and Eat Everything initially share a limit of zero. With a Lollipop removed from the shelf through the pointer, each activity reaches its original decision and returns Walret to navigation, leaving the Lollipop on the floor. The stock room regressions select these two activities directly after hatching. A lively Modvark with low fear chooses Eat Objects on its own after hatching with the stock Brain tables. A separate test controls the random stream only at idle entry to exercise Make a Mess. The live missing-partner response interrupts that activity before any toy is taken. The second test does not establish how frequently Modvark chooses Make a Mess in ordinary play. A separate playpen regression drops the Dropper through the pointer, then selects Gathering. Walret chooses the object, holds it at mouth ball 7, walks it toward the randomly chosen meeting point and records its actual coordinates after release. Running Make a Mess in the same room then produces the authored fling impulse and leaves the moving Dropper on the floor. Pixel tests cover the carried Seismo-Ball, Fire, Dropper and Slime Tube against the creature’s foreground balls.

Playing can target the Shelf itself. The walking controller uses a target rectangle 1.5 times the creature base width and height. At the Shelf it accepts a facing angle of at least 64 or at most −64 in the original 256-unit turn. Two qualifying contacts lead to the swat state. A direct hit on the closed Shelf plays sound 136 and pushes it. A hit on the open Shelf applies the full impulse without a knock-off roll. The stock Lips scenario reaches this contact and continues through the stationary-hand timer.

The retail response table for Lips gives equal weight to three responses for event 21. Response 221 starts Make a Mess, 222 starts Eat Everything, and 223 starts Gathering. A motionless hand queues the event after 2,520 unchanged cursor samples. Every twenty-first update evaluates the preceding samples without taking a new one. The stock tests distinguish waiting for the timer after a floor hatch from admitting event 21 directly to the same playpen queue. Component tests exercise all three destinations independently.

A fast pointer release of the Atomic Ball can start Fetch. In the stock Walret scenario the release emits event 103, the selected retail Brain chooses response 195, and Walret begins walking toward the loose ball. Two stock throws exercise different outcomes. On an inward throw with the hand left within reach, Walret catches the moving ball at mouth ball 7, carries it back and releases it on cue 2. Local 72 records the ball’s actual release position. On the other throw, event 169 selects response 213 and interrupts Fetch. Walret turns toward the hand in the Affectionate state. An ordinary one-finger stroke on its exposed coat then starts petting and clears the old approach gaze. The stock playpen test follows the throw, the approach and the stroke. Component checks also cover the alternative of holding the toy while waiting for the hand.

Stroking Walret while it carries the Atomic Ball interrupts Fetch. The original hand handler at `10e0:0000` accepts a stroke when the player's hand is empty, even if Walret has a toy in its mouth. The Fetch exit at `1128:1ab0` releases the toy before petting begins. A stock playpen test hatches Walret, throws the ball, waits for the catch and strokes the exposed coat. It checks both the released ball and the change to petting. This interaction has been verified at the playpen level. Packaged-browser verification is pending.

The Flavorizer’s snag uses the same held-target state. A directed check follows the completed snag, contact sound 26 and release to the paw through the next holding tick. A separate grown Quadrapus check directs the initial pickup reaction to 196. In that stock encounter three paint events (158) interrupt the pounce with response 249 while the player still holds the Flavorizer.

A grown Quadrapus can snag a Seismo-Ball held still by the player. The regression restores its age from the previous visit and directs the initial pickup response to 196. The original movement then reaches the snag without further steering. Releasing the ball produces hit event 74 and response 92, leaves the ball loose and clears the hand. This verifies what happens after the attack choice; its frequency in play has not been measured.

Honker’s retail sleeping schedule takes effect while the playpen stays open. In the stock playpen check, the same hatched Honker has energy at minute 29, reaches zero on its next calendar check at minute 30 and then enters a resting animation through its own Brain choice. A right-button pickup interrupts its tired pose. Releasing it over the floor leaves it visible and free of the hand.

A stock Quadrapus playpen check throws the Slime Tube fast enough to send event 50. The tube moves on successive updates, comes to rest and retains all 100 food units.

A creature that catches the Slime Tube can wrestle with it or carry it in its mouth. The held-toy handler accepts the Tube through the next walking waypoint. Directed checks cover a fasting creature releasing from the hanging state, the contents of the held Tube and both wrestling and carrying. When a hanging creature releases into the feeding animation (local 12), the tube stays on paw ball 66 until feeding begins. The component regression covers that handoff. In the stock Quadrapus test the pickup is directed to its authored attack response 196. On release the Brain chooses feeding response 194, sending Quadrapus straight from hanging to approach the loose tube. That stock path bypasses the local 12 animation.

Stock Lips can attack a loose Lollipop after a gentle drop (event 91) or a throw (event 92). Both entries in the original Lips Brain assign weight 50 to response 196. A stage test hatches Lips, takes the Lollipop off the shelf and throws it using the pointer. It directs the authored response and checks that Lips targets the loose toy and moves toward it on a subsequent ordinary stage tick. The check measures both distances against the same toy position so a rolling toy cannot satisfy it alone. The walking test follows the original two contacts into stalking. After capture, the original Lollipop contact handler (`1158:bcc3`) requests its own sound slot 95. Directed tests cover the sound request at cue seven, wrestling, mouth attachment and reaching a waypoint with the toy. A recording-device test checks that the physical Lollipop’s sound slot plays the original `POP.WAV` bytes when a creature catches the held toy. In a stock stage, the fast throw reaches the pounce state and returns Lips to idle with the toy still loose. With the same egg and seed, the player can hold the toy away through the pickup cooldown and gently release it near Lips. Lips then catches the actual Lollipop while the player's hand stays empty. With the pointer left alone, Lips lets it go again. The Cat's tracking and attachment both clear and the loose Lollipop has no holder. Only the original pickup and release responses are directed. Contact and attachment run on the normal stage clock.

In a separate stock replay with seed 1 and the original LP.RDB, both Brain choices run without direction. The player takes the Lollipop, holds it away until the pickup response loses priority, and moves it beside Lips before releasing it. Drop event 91 selects response 196. Lips catches the loose Lollipop on paw ball 66 and enters its throw (local state 8), clearing the attachment and leaving the toy loose. In three stock probes, adding two, four or six updates while the hand still held the toy away selected response 201 and started the self-feeding animation (global 4, local 44).

In the original attack handler, carrying requires a later completion of the paw hold. The first completion sets the flag that allows the next to roll against one third of Liveliness (`10c8:0f66`). A successful roll prepares the transfer to mouth ball 7 and action 541. The carry handler then chooses a destination and keeps the toy attached during the walk (`1198:06f8`, `10f0:2c6a`). The directed tests cover that carry to a waypoint. The stock release schedules above reach a throw or self-feeding, and an undirected carry to a waypoint remains unverified.

A free hand can interrupt Lips during a displayed pounce. In the stock stage the player gently drops the Lollipop, then presses exposed coat during local state 3. The Cat enters petting (local 47), and the Lollipop stays loose with no holder. This case directs the original pickup and release choices, including release response 196. The pointer hit and transition into petting use the ordinary stage update. The stock checks cover the stroke, the uninterrupted gentle catch and the fast throw that misses and enters Pass the Time (local 21).

A stock Walret can choose the loose Lollipop from its ordinary object scan (local 14), approach it and lick it on the floor (global 4, local 44). In a recorded stage replay, the player takes the toy after the third lick and Walret licks it again from the hand (local 43). Taking it on the first lick in the same visit selects pickup event 90, response 192. Walret switches to global 26 and releases its mouth attachment. In a second visit, Walret walks to gather the floor toy (global 24, local 70) and licks it when offered. Each replay starts with the seven retail tray slots and their original sound tables. The browser’s audio device is simulated as inactive.

A held Lollipop takes a separate feeding path. In one stock playpen run, Walret became curious on pickup (event 88, response 209) and began feeding when offered the toy at its mouth (event 98, response 201). In another, pickup selected feeding immediately. Both runs verified the held feeding state, mouth contact and lick event 95 with the toy’s flavor. Component tests cover response 192 changing the two sliders and looking at the toy during action 711, and response 196 interrupting the current script and attacking the source.

A creature attacking a loose Grub Jar uses its own width and height and the retail divisor of three for its last walking contacts. The second contact reaches local 13. At `10b0:1ae8` the creature either watches the jar with action 586 or runs an aligned sequence ending with action 605. Moving the jar can interrupt that sequence. A stage test hatches Lips, sets the shelf knock-off flag and places Lips at the last approach contact. Ordinary playpen ticks then enter the original jar interaction. The player can pick a Grub from the loose jar with the mouse. Spontaneous entry from a shelf swat remains unverified. In a separate normal-input test using Lips’s original response table and the full roster, darkening the room with a loose Pop Box wakes Lips and it chooses a Grub.

The Grub Jar uses three Food owners. A stock playpen test takes all three, clicks the empty jar, then feeds one loose Grub through the open funnel. The next click takes that same Grub and leaves the other two in the room. This follows the circular scan in 1150:772a and the funnel return in 1108:1ef6 without setting a Food state in the test.

A stock Grinnz hatched from its original installation tray follows the held Lollipop with its mouth. After the first lick, moving the pointer away releases the toy from its mouth while the player still holds it. With seed 1 the original event 97 chooses response 299, selects goal 26 and plays action 1001. The alternative response 203 is present in the original table. This stage test covers response 299.

When the player crushes a loose Grub with the Seismo-Ball, stock Quadrapus sees the Grub disappear. Its retail Brain selects response 294, but the higher-priority Seismo-Ball reaction 189 is still active, so action 996 does not play. A separate stock test hatches 102 and whistles once by double-clicking the playpen. With seed 57005 its retail event 15 selects response 294, enters goal 26 and local state 79, and plays action 996. The player can interrupt that reaction by stroking an exposed coat ball. In the stock stage test, 102 enters begin-petting (local 47) on contact and advances to active petting (48) while the hand follows the moving coat. A separate component check confirms that the five protected emotional responses (214, 91, 95, 92 and 93) keep playing.

After the player drops a Jar Grub beside a newly hatched stock Modvark, Modvark swallows the regular Grub and records its flavor. The retail table assigns response 239 to each of the three Grub bite events (24, 29 and 34). In the tested first-Grub route, Modvark enters goal 26 and local state 79, looks toward the event source and plays action 1005. The original response sets mood to 90 and subtracts 25 from fear.

A Grub rarely leaves the Jar by itself once a creature is out. A hidden Grub presents itself only through `1100:002f`, which checks every 20 updates. When any egg is out of the crate (`1150:2fe3`, any out slot, hatched or not), that routine stops on `rand() % 101 < 99` before its four other gates (the Cat and the hand not near, a roll against the Grub's slider 0, no other Grub presented, slider 1 under 50 and its roll). So at most 1% of those checks lets a Grub out; `food.js` matches the routine line for line. Read from the decompilation and the port only, not measured in a run. Two stage tests that waited for a Grub to come out with no hand on it were therefore pins of a rare visit. They now have the hand take the Grub from the Jar and let it go on the floor: Modvark is directed to pounce on it and throw it from its grip (`10c8:0963`), and Lips in a dark room is directed to the play arm of the Cat's Grub reaction (`10e0:2669`).

Taking a Jar Grub in front of stock Lips selects retail response 224. If the Transformer is shelved, Lips goes through goal 42 to idle. If the player put the Transformer on the floor before hatching Lips, goal 42 selects it and begins walking. In both stock tests, the player still holds the Grub, so goal 41 takes over and Lips approaches the food empty-handed. Directed script and movement tests cover the uninterrupted continuation: Lips picks the Transformer up on ball 7, prioritizes available Grubs over loose toys, and releases the Transformer on the return cue. An uninterrupted carry has yet to be observed through ordinary playpen input.

Two Eat Everything runs use the selected egg’s original Walret Brain tables. Taking the Lollipop off the shelf can make Walret curious about it (event 88, response 209). Once the activity is selected, Walret walks to the loose toy, aligns and swallows it. The Lollipop’s swallow event 94 can start Singing before Walret marks it visited. The Seismo-Ball’s swallow event 73 has no authored response for Walret, so the activity finishes and records the ball as visited. Both outcomes are verified through room updates with the original scripts.

Swallowing the Transformer queues event 62. A stock playpen test selects the Eat Everything activity and lets Walret pick up, carry and swallow the toy. Its retail Brain selects response 236. The creature starts the drift action 882 through transition 881, displaying the original frames. In the stock regression, touching the exposed coat during drift invokes the push response. The stage publishes Walret’s movement after the player releases the hand. The activity selection in the stock test is directed, so this does not establish how often Walret chooses to eat the Transformer on its own.

After Walret swallows the Seismo-Ball, the player can shake it loose. The stock regression selects Eat Everything directly, then uses the right button to pick up Walret and moves the hand back and forth. Recognizing the shake queues event 18. The ball stays hidden through counter 19. At 20 it reappears with a throw from mouth ball 7 while the player still holds Walret. In a separate stock check, the player instead drops Walret into the open funnel. The swallowed ball reappears at the funnel and is thrown straight up at speed 40 as Walret returns to its egg. This follows the contents-release handler at 10d8:0fb7. A directed return with both the Seismo-Ball and Lollipop checks the closed Incubator frame. Both toys launch from x=1072 on the fixture stage. Using the full-size Shelf put the launch 71 pixels to the right.

When a creature folds back into its egg, cue zero centers the first 8-by-8 shell on the creature’s published position. The working animation rectangle can already have moved. An egg-formation test separates the two points and checks the shell against the original cue handler at `10d8:01a8`. During a funnel drop, handler `10e0:6ecd` also steers from the published position and centers the current pose there. A changed-pose test checks the distinction. Stock playpen tests cover Walret’s right-button funnel return and frightened Lips folding back into its egg.

Right pickup also displays the original instruction "Drop Oddballz in the funnel to put them away." A stock Walret test follows that instruction through the funnel return. Double-clicking the playpen normally plays the selected creature's whistle and records event 15 in its Brain. On the Fetch leg to the hand, the original requests the whistle before testing the working target and skips the creature event and Brain record (`10c0:2ab4–2b8f`). A stock replay throws the Atomic Ball and double-clicks while Walret is carrying it back. The whistle is requested once, event 15 stays absent, and Walret keeps the ball in its mouth. Both Walret sound slots use WHISTLE1. The other twelve original egg tables select between WHISTLE1 and WHISTLE2.

The creature checks a Grub’s primary state when deciding whether to wait or swat. A newly presented Grub has primary state 2 while its secondary state is still 1. Reading the secondary state made a visible Grub appear hidden to the swatting creature. The original waiting routine at `1170:14cd` reads the state at offset `+7f73` for each of the three Grubs. Component tests cover the Grub emerging from the jar and the creature choosing to wait or swat.

Holding a favorite Grub can lead to wrestling. The three Grubs use the food-specific action 581 and reset their second slider to 100. Fire can enter the same wrestling state through the creature’s normal update and uses the toy action in that test. The stock Quadrapus release test expects a Snow launch during a paw grip to select response 182, raise fear to 100 and throw Fire. The seven-egg stock encounter now reaches the grip when the player throws Fire toward Quadrapus on the third offer. The exposed-coat stroke also passes. At capture the priority-99 throw had 76 ticks remaining. Eight ticks later the launch selected 185 while the throw still held priority, and event 167 later selected 290 and interrupted the grip. A direct player pickup takes Fire out of the paw before a new launch. In a separate shot, Fire extended 11 pixels below the Cat just before the Transformer release. At impact the beam hit the Cat (type 8, event 64), so the shot did not trigger Fire. The strict player-driven launch-to-182 release remains open. The Fire wrestling transition has separate component coverage. Fire checks its current DroppedA1 frame before advancing the strip (1158:9344). Snow launches only when its flight latch is clear (1140:279e), and its update precedes the Cat update. With all seven retail eggs installed, Honker satisfies the partner named in QP.lnz. The second slow Fire drop selected attack 196 and Snow launch response 182 interrupted the walk. On the third drop Quadrapus stalked loose Fire for nine script updates. Its animation still had 24 queued words when launch response 204 interrupted it. On the fifth pickup it stalked held Fire at about 190 pixels, then releasing the toy selected fear response 183. The authored Brain assigns priority 25 to a slow drop (143), 50 to launch (147), and 99 to a fast throw (144). The last recorded complete grip and launch interruption was the earlier stock run 1196. The current seven-egg slow-drop sequence proves the interruptions before contact.

A newly hatched stock Modvark can catch a Grub, throw it and look at it as it is released. This previously stopped the playpen when the creature entered local state 8. The original throw routine (`10c8:1822`) uses the object held at entry. At animation cue 5 it releases that object in the creature’s facing direction. Component tests cover all three Grubs, Fire and Gravitron, including a change of attention between pickup and release. The stock Modvark regression follows the first Grub from the live playpen into and out of the throw. By the end of this particular animation the Grub is hidden. The player can then take a visible Grub from the jar, move it by its hand attachment and release it. The test checks that both grab flags clear.

With the original Modvark Brain, picking up the Dropper can start a watch animation targeting the toy (event 151, response 216). A later event 169 selects flight (response 237). The stock-room test loads a happy Modvark and advances the 30 ms stage clock. If Modvark first chooses a different response, the player puts the Dropper back on its Shelf slot and offers it again after the reaction cools. The test observes the unaided watch decision, takeoff and movement. The player catches Modvark in flight, carries it clear of the Shelf and releases it onto the floor. The original post-dangling routine can select navigation or return directly to idle. Autonomous landing time depends on a roll at a completed flight leg. A component test verifies that the first waypoint contact preserves the flying pose and the second resumes the flight decision. Visual and audio acceptance on physical devices remains open. The 16-bit unprefixed 99
instruction is CWD even though the retained decoder prints CDQ; signed halves
truncate toward zero, including negative odd values and -32768.

The existing global-state setter now includes 10c0:0000's changed-state prefix:
clear Cat word 917f, capture published width and then height in the same size
owner, and clear words 9737/9739/973b/973d before the existing state-machine
transition. Requested states 17/18 skip only those last four stores. Reentering
the same state skips the prefix but still performs the transition. A later
read/store failure retains the completed prefix; a height-read failure no
longer loses the new width. The exitEgg leave path shares the ordered capture
before restoring egg pickup. Body-absent capture retains the existing port
compatibility behavior, not a claim about missing native bodies. This does not
replace the documented brain-state stand-in or activate navigation.

The shared Sprite now retains its rectangle and middle objects in place,
clears the optional +7e4b rectangle before publication, and implements
0739's alternate clamp geometry. Each edge operation uses signed WORD
stores; an alternate rectangle moves the actual sprite by its wrapped,
truncated midpoint change. Unchanged rectangles do not republish. The
optional rectangle clears after movement-history capture, matching
1130:1a13..1a31. The common 1429 update now handles the flag-transition
clamp, one-shot and decaying pushes, jump integration/bounce, ordinary
slide, and held filmstrip offsets before history publication. Cat
construction retains takeable 0, friction 0.85, spread 0 and parameter
+7f45 of 0.5; the base Sprite's parameter is 1. Native dirty-region
invalidation remains separate. These components do not enable the full
Cat pre-state update sequence.

XSlider modes 3 and 4 now preserve the recovered oscillator arithmetic,
clock-read order, stored phase, signed/unsigned narrowing and threshold
behavior. Mode 3 retains explicit double-store boundaries and the native
two-pi constant; JavaScript transcendental functions are not established
as bit-identical to every Borland/x87 result. Unsupported zero update
divisors and unrepresentable conversions remain explicit. The two
[Locomote Types] model words are parsed independently and copied before
the Sounds RNG draw during reconstruction. The Cat bank now owns 15 real
sliders and implements the recovered initialization/reload order with
explicit clock, date and profile callbacks. Hidden startup retains
constructor age before the date increment; selected hatch slots read
profile age. Caller tests for slots unequal to -1 remain distinct from
profile helpers requiring nonnegative slots. Exactly 15 owners update
in order, including when an injected clock appends an array entry.
Hidden-body startup and selected-egg reload initialize the same 15 sliders.
Each world keeps integer profile values per tray and egg slot. A funnel return writes those values and the last-visit date together with the selected creature’s learning tables and any changed paint.
The egg wobble subtracts one from fear (slider 7) before checking for a fall.
For a resting egg, the hatch decision reads fear again after the random draw. The original in-egg handler (`10d8:0386`) consults the debug word at `DS:210a` for the wobble and high-fear bypasses. Screen-saver mode has no effect on these two checks.
Each creature tick now updates push history, physics and the fifteen sliders
before checking for an age change. The age timer refreshes body geometry
before input and state handlers. A three-visit stage test reopens the browser storage model on the same date and the next day. Walret retains a supplied learned response and paint, and advances from age one to seven on the changed date. In the earlier adult-only Walret bundle,
the twelve startup slider draws gave fear 37. Before the blink routine joined the regular update, the recorded egg reached its hatch decision on update 45. The replay with blinking begins the hatch at update 38. The stage composition
check covers the playpen, shelf, eggs and actor; the actor rasterizer is shared with the implementation. A rebuilt
bundle with both parent models and an independent browser picture comparison still need acceptance.
The separate Starter Kit forced write targets bank 6.

The post-slider age component implements 10c0:299b..2ab1 with explicit
ageTicks and lastAge storage. Its signed LONG increment advances age
by six at 50,400 updates for age 1, or 1,209,600 for other ages. It
zeros the counter before the slider setter, reads age again for the
comparison and store, and stores lastAge before the required model
refresh. That refresh preserves the running script and its library.

Stock Quadrapus was returned through the funnel on November 30 and hatched in
a new stage on December 4. The original date check grants six age points once
on a changed date, so it returned at age seven. Its authored body and ball
scales changed from 105/97 to 109/98. After a second funnel save, a third
stage that evening reopened the same IndexedDB profile at age seven with the
same scales. The test uses player input, original QP models and a controlled
local calendar.

The browser tab carries the original playpen caption. Taking an unnamed Walret out of its slot shows `"Walret" Breed Oddballz`. After Egg Info saves the name Wally it shows `"Wally" the Walret`. A failed name edit leaves the previous title in place. Returning the last egg restores `Oddballz Playpen`. A stock playpen test checks the captions against the original string resources 7800–7802. The prepared browser check also checks the caption when a named egg is recalled.

The hosted playpen checker also reloads with a named Walret still out on a later visit. It checks the name in the live title and age 7 in storage before departure, then requires the new playpen to reopen with the egg put away and age 13, the coat and learned rewards saved. A browser-free regression rejects stale records. Running this scenario on the prepared browser build is pending.

The hosted playpen checker also opens Walret’s Egg Info from the shelf, edits a multiline note, presses OK and reloads the page. It reopens the book and checks the saved name and exact note on Walret’s page. The checker passes Python syntax validation. This visible-dialog sequence still needs a Chromium run.

The playpen remembers where the player leaves the Shelf. The original saves its current rectangle in profile row 1. On startup, 1150:07a1 uses the saved corner and fits the full open Shelf to the available stage. Two stock playpen tests drag the Shelf handle 70 pixels left and 50 up, release it at rest, then reopen through a separate storage connection. One verifies that hiding the tab saves the new position and leaving the page skips a duplicate write. The other injects a storage failure on hiding, confirms the previous position still opens, and verifies that leaving the page retries the save. A resize test also covers reopening on a smaller stage.

A loaded Brain owns one learned filename. At return or shutdown, 1120:0d4a
writes its three tables through 0ea1 and clears the filename. A second
checkpoint can still save paint and sliders without overwriting that learned
record. Selecting another egg (1120:02ab) saves any still-open predecessor
before loading the new banks into the same Brain object. A stock transformed
Walret retained the saved Walret banks when the player returned it and hatched
Dynaroo. Two successive checkpoints during a returning Quadrapus hatch
submitted the Quadrapus learned banks once.

At selected-egg setup, 10c0:1a22 writes the visit date through 1118:2812
before the creature emerges. A returning Quadrapus saved at age one on
November 30 still has durable age one immediately after the December 4 date
write, while its live slider reads seven. Orderly page departure in local 83
checkpoints that loaded slot, matching the Cat destructor's call to
10c0:1913. A fresh database connection then reads age seven and the December 4
date. A held egg whose creature has yet to load cannot checkpoint the previous
occupant. Abrupt termination can leave the old age and new date when only the
setup transaction committed.

Native profile addressing uses section `ODDBALLZ`, key string resource
`1000 + id`, and installation directory + selected egg directory +
egg stem + `.INI` (1118:270c/2812). IDs 6 through 20 save slider indices
0 through 14; key 13 is Fear, 20 is Age, and 55/56/57 are Last Day,
Last Month and Last Year. Resource blocks 63, 64, 66 and 67 confirm
the labels. The separate 257d save helper captures slot, tray and
current value in that order for each of exactly 15 writes. Negative
slots diagnose each attempted write. The surrounding 1913 routine
has a different selection guard and saves learning/body data first;
the helper does not represent that complete save. Missing/noninteger
JavaScript selection fails before reading a value or writing slot 0.
The bundle now retains exact original egg installation paths from the
asset module index, including directory/stem case, as optional sourceModule
metadata. Old bundles remain readable without inventing that identity.
A failed funnel save stays pending while the page remains open. On the next hide or departure checkpoint, the browser retries the fields that have not been superseded by more recent saves. The stock Walret regression interrupts the transaction at the funnel, then reopens the playpen on the same day and the following day. It checks learning, painted colours and age in both visits. When the browser restores the playpen from its back/forward cache, it retries an interrupted checkpoint once. Two storage tests abort the write on either side of `pageshow` and read the saved age, coat and learning through a separate connection. An ordinary hide followed immediately by `pagehide` shares the pending write. Physical-device tab suspension still needs testing. If an egg import overlaps a second resume, the retry saves the remaining coat and visit date after the import settles. Independent storage reads confirm the imported age and name and the more recently learned response survive. A permanently closed page can no longer retry.

The live world owns per-egg integer profile values. The browser saves supported profile records in the Oddballz IndexedDB database. File → Local Files' Egg Profiles folder ([above](page-and-storage.md#file--local-files)) reads an original Windows-1252 INI up to 64 KiB. Return any egg or creature to the tray, choose the egg in the folder, add the file, read the values in the question, then press Replace. The import writes the supplied values and optional name in one IndexedDB transaction. Omitted fields, egg notes, learned responses and paint retain their previous values.

The reader recognizes the original `[ODDBALLZ]` labels for fifteen integer sliders, the last visit date, `First Time`, `Brand New Egg` and `Oddball Name`. The last year is the year offset from 1900. A malformed recognized field or a repeated recognized key rejects the file before any write. The import also rejects impossible visit dates. When a file edits only part of the date, the importer checks it against the selected slot’s latest committed date words before saving the name or any sliders. An empty destination can still accept a partial date, including February 29 without a known year. A conflict with an existing slot is said as the file's refusal; the player can choose another egg and add the file again. After a successful date import, the active playpen uses the date committed for that slot, including any date words saved by another tab and omitted from the file. This validation belongs to the importer. Hatching continues to use the native date-word comparisons. The stock Walret regression imports André at age 94. A second storage connection saves day 18, then the active playpen imports November from a month-only INI. On November 18 a pointer pickup and floor release hatch André at age 94. The player picks him up again and releases him into the shelf funnel. A fresh playpen on November 19 reads the same slot and name, and the next pointer hatch reaches age 100 with the adult model and ball scales. The test builds its input from the recovered format. Files saved by an original installation and alternative ANSI code pages still need independent verification.

The world now constructs the hidden body from constructor defaults and common
animation resources, installs all 76 controllers, and runs the actual inEgg
entry and interpreter before any egg hatches. Resource-only shelf bundles keep
their no-body boundary. The current public hatch reload is partial: it
reconstructs into the existing model, invalidates geometry, loads scripts, resets
emotion records and reapplies head limits. Body/drawn words, published geometry,
controller identities, shade/depth history and the pose replacement cursor
survive. SCP byte validation intentionally precedes live mutation in the browser.
The public input/state chain still needs its remaining owner dependencies.

Same-parent model reconstruction consumes one live RNG draw for the Sounds
name even though both parents are identical. It independently copies every
supported parsed field and canonicalizes move lists. The original 1058:5319
unconditionally clears the Move Up count on each list call; subsequent Forward
and Sideways calls leave that count zero. This source behavior is retained,
not presented as a correction.

The separate age reconstruction implements both-valid 1058:4ac3 inputs.
It blends numeric fields with signed WORD/LONG arithmetic using
s16(100 - age), preserves primary materials/topology, and retains the
Sounds RNG draw at its original position. Project lists use their
recovered matching/empty-list rules. Quadrapus has one adult Project row
and six young rows: native 5485 diagnoses the unequal counts and blends
the adult percentages toward 100. Diagnostics are disabled by default;
an explicitly enabled callback runs before Project writes. Invalid-parent
copy/reset and equal-count mismatched raw Project storage remain outside
this API. Cross-parent breeding remains unsupported.

The six admitted stock creatures each name a separate [Little one] LNZ.
The exporter retains the exact filename token, both resource identities,
unpadded hashes and padding; the loader parses each independently over
MASTER and loads their combined texture catalog. Older bundles retain
their primary-only behavior. Arbitrary path-bearing model references
are not inferred from these six bare-filename resources.

The source hatch sequence first builds a saved model from raw adult/young
parents, then builds the active model from that saved result, consuming
two Sounds draws. Both precede the selected profile age reload. ExitEgg
sets lastAge to -1 so the next pre-state update rebuilds from the raw
parents at the reloaded age. Constructor age is 50 and the startup date
increment can make it 56; substituting age zero would change this order.
The public hatch path now follows this sequence for paired LNZ resources.
Bundles containing only the primary model still use that model. A synthetic
world test follows the egg through the first age refresh with its hatch
script running. Separate checks exercise all six stock adult/young LNZ pairs.
The public 28a9 prefix updates counter 9635 from physical flag 7f4d,
clears it before the threshold RNG/event 84 branch, snapshots that flag
into 972d, and calls inherited 1130:1429 before updating the fifteen sliders. Event insertion is
+234 (10e0:2a94), clear is +238 (2a2b), and processing is +21c (2e37).
The processor snapshots and clears the queue, then uses 1120 response
selection, history and dispatch; clearing alone is not equivalent. It
runs before the active-only +220 periodic animation handler. That handler
checks the third overlay layer before the two state machines and rearms its
own countdown through the shared random stream. The
documented brain stand-in remained until that processing was connected. It is connected now: a world whose bundle
carries the Brain defaults binds the processor (`web/oddballz/world.js`, `processCatEvents`), and the stand-in is
left only for worlds built without it. [Periodic overlay notes](bugs/port/periodic-cat-animation-layer-missing.md)

The brain component owns independent default and working tables, 302
selector entries, four history packets and five recent event/detail pairs.
It implements 1098:03db weighting and 1120:1138 response selection with
signed arithmetic, two ordered RNG draws, attenuation/recovery, special
response lists and history captured before final metadata. Unknown packet
padding remains unknown. In the seven-WORD response packet, word 3 is
the response strength and word 4 is a secondary response ID; 0345 forwards
the former to base shape application and recursively dispatches the latter.
The 1e33/1faa operations recognize supplied
event/detail patterns and replace or consume one pending request; a
nonmatch preserves that request. The fifth-pair read preserves the native
next-row/history alias; an unwritten history word is an explicit unsupported
boundary. These operations do not learn patterns or consume RNG. All 25
original default groups are inactive templates for ordinary events.

The importer recognizes the original WAD by its complete SHA-256 and
extracts only the 5,276 data bytes in segment 60 at 2d56: 198 event rows,
179 response rows and 25 group rows. It records their source and ranges
in program/module.json and indexes native/brain-defaults.bin. Build and
bundle validation require matching metadata, index records, size and hash;
an indexed packet cannot silently become an old tree when its metadata
disappears. Unknown WAD versions and older trees retain explicit absence.
The browser loader returns three independently owned byte arrays and
checks the declared packet again. The prepared asset tree has not been
reimported for this packet. (Written before the packet was wired in: the page now loads it when the bundle's
manifest names it, `web/oddballz/app.js` `loadOddballzBrainDefaults`, and the world builds its Brain from it.)

Component checks cover 31 selector/pattern cases, nine synthetic importer/
build/export cases and five loader cases. An independent static-data check
uses original event 84: response 220, priority 99 and two RNG draws, with
history captured before the priority assignment. No original code or SCP
actions execute in that check. Learned-file loading, reinforcement and
the Cat event consumer remained necessary before replacing the public
brain stand-in. All three are in the code now (`brain.js`, `cat-reinforcement.js`, `cat-events.js`); see the
milestone table for what has and has not been checked.

The sound-stop component implements 1018:1f02: stop the backend when a
name table exists, then always draw RNG and write the shared epoch. Queue
clear and local epoch synchronization remain separate operations. The
0460 shared owner retains 40 cache rows, three channel references and the
shared epoch. Each 00b0 sound owner uses the actual queue and its own
name table. Setup 07b1 invalidates shared cache IDs, retires the old table
and fills its replacement in source order. A parse failure retains the
completed prefix, including allocated but unwritten slots; the pure table
reader uses the same parser. Setup preserves queued requests, deadlines
and local epoch +223e; +24e is the distinct name count. Forty component
tests cover these owners, parser, queue and stop behavior. Admission 1018:1580
also implements ordered enable/mode gates, conditional HMI reopening, voice
classification, cache retirement, unsigned LRU selection and sample limits.
It preserves the three-slot Wave ring, owner IDs and independent deadline
clocks on success and failure. OS/HMI operations remain explicit synchronous
services; missing device data is not replaced by simulated playback.
The 1110:2640 response builder copies defaults to the persistent Cat request,
uses the original sound groups and RNG choices for all 87 base selectors,
then reads the live shell and sound owner before admission. Constructor 07fa
initializes only the six known request-header fields. The unknown filename
tail is neither fabricated nor needed for indexed admission. These components
do not initialize a browser device or connect script requests to public playback.
Food entry also calls Ballz +88
(1030:7756), which restores color/eyelid backups and paint flags before
speckle remapping and the 1dd2 material rebuild. These material operations
are implemented: each Ballz owns 350 texture slots, captured flag words
and paint flags. Rebuilding retires old wrappers, realizes base and all
added rows including hidden groups, then clamps base-ball areas. Distinct
wrappers share immutable decoded image bytes. Constructor/reload and
drawing use those owners; standalone geometry drawing retains its
previous unrealized fallback.

Models retain 350 independent color backups, an eyelid backup captured
at its parser checkpoint, and the original 30-word speckle map. The
legacy and late Ballz Info checkpoints copy colors even when the
corresponding section is absent; reconstruction copies the primary
backups before Sounds RNG. Paint reset restores base and group-zero
added colors, clears paint state, restores eyelids, remaps speckles and
rebuilds materials without resetting geometry or active added groups.
The browser uses predecoded bundle inputs; native deferred disk/cache
timing and its typed XTexture* catch are not emulated. A JavaScript
resolver failure releases the current wrapper and propagates unchanged,
preserving completed earlier and untouched later slots.
Standalone wall release now performs its original extra interpreter step,
rotation-controller setup and ball-49 spatial prediction. Real-body synthetic
tests cover both edges and RNG/fallthrough ordering. Carried-tool shaking and
brain successors remain explicit unsupported boundaries.
These component passes do not enable browser pickup or complete M6; real-resource
eyelid appearance and arbitrary-angle transcendental equivalence remain unverified.

The exporter includes all seven hatchable retail creatures: Honker, Quadrapus,
Zott, Walret, Dynaroo, Modvark and Lips. Dynaroo's added balls use the original material fixups
and draw path; its four texture resources join the exported catalog. An actual
DI model/frame fixture checks added-ball geometry with synthetic texture pixels.
Separate export checks verify resource hashes and deduplication, including Honker’s original models, script, materials and COW cue. A stage regression drags Dynaroo's actual egg from slot 8, verifies hatch actions 152 and 1020, checks animation frame 2406 and retains both additional model balls. Its complete textured appearance and further player interactions remain open. Honker hatches from the first tray slot, can be picked up, returns through the funnel and can be selected again. Its original adult and young models each define six whisker rows and omit both anchors. The native drawing loop therefore skips the strokes and preserves its random sequence. Tests cover visible whisker rows separately, including occlusion and strokes crossing work tiles. Older bundles containing only Honker’s egg art still allow egg handling. Existing prepared files
were not rebuilt; no production image or browser gameplay run was performed. See [bounded checks](testing/components.md#oddballz-input-return-and-presentation-components).

## Bugs

- [A returning Honker's calendar response stopped the game](bugs/port/returning-honkers-calendar-response-stopped-the-game.md) (port): Response 238 to calendar event 169 stopped the game.
