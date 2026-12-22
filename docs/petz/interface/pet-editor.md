# The pet editor (Tools > Basic Petz Editor)

[Documentation](../../README.md) | [Interface](README.md)

Tools > Basic Petz Editor... opens a pet in an editor that fills the browser window: one of the player's pets, or a new pet the
game makes from a template. The game is saved and paused while the editor is open and goes on where it stopped when
the player goes back. This page describes the chooser, the pause and the swap, where the pet's bytes come from, what
the editor does with them, how the edited pet is put back into the game, the code, the deployment keys and the
editor's limits.

## The chooser

Choose **Basic Petz Editor...** (command 61209) from the [Tools menu](tools-menu.md).
The chooser opens in the centre of the game area. You can move it while the game continues to run.

| Control | What it does |
| --- | --- |
| Open | A new pet from a template, or One of your petz. |
| Kind, Breed | The breeds the Adoption Center's Pick A Pet offers: every installed breed, the Pig and the Bunny while their switch is on, none the player switched off in File > File Manager. |
| Sex, Age | Male or female; an age from 12 (the age Adopt Now gives) to 100, as in the Breed window. |
| Pet | The player's pets as File > File Manager' Petz folder lists them: a file of the Adopted Petz folder that the roster holds, out in the room or put away. A newborn that lives in its mother's file is not a row. |
| Open in the editor | Pauses and saves the game, gets the pet's bytes and swaps to the editor. The line under it says why the editor did not open. |
| Help | At the right end of the Refresh row: opens the chooser's Help page, The Pet Editor ([Help buttons of the port's windows](help-and-profile.md#help-buttons-of-the-ports-windows)). |

The chooser keeps one line ("Opens a copy of a pet in the editor, which pauses the game."); the pause and save, Back to
the game, the copy, the template pet and Put back into the game are explained in its Help page
(`web/content/help/pet-editor.md`).
It has no Close button: the title-bar X and Escape close it. The editor's own **Back to the game** is not a Close: it
leaves the full-window editor and resumes the game.

## Pause, save and the swap

The port's menus and windows never pause the game. The editor is the deliberate exception, a choice of the project:
it works on the pet's saved file, so the game is saved first and must not move on while the file is open. The page
(`web/petz/browser-pet-editor-session.js`) does, in order:

1. Pause with the Debug pause, the same pause as choosing Pause under Gameplay in General Options. A game the player had paused already
   stays as it is, and the editor never resumes a pause it did not make.
2. Save as File > Save Petz does, with its messages. A save that is refused, or one that could not save every pet,
   stops here and the editor does not open.
3. Get the pet's bytes (next section).
4. Show the editor. It is a layer over the whole browser window, above the page; the game's page stays in memory,
   is made inert and does not scroll under it. Nothing is reloaded.

Back to the game closes the editor, gives the page back and resumes the pause the editor made. When the copy has
edits it asks first: Back to the game does not put them into the game, and they are lost when the editor closes. A
failure in steps 1 to 4 resumes a pause the editor made and leaves the game as it was.

While the game is paused, the pet autosave does not run: it waits for a running game.

## Where the pet comes from

### One of the player's pets

After the save, the page reads the pet's file from the Adopted Petz folder through Local Files' read
(`browser-local-files-pets.js`): the game's last save of the pet, which the save in step 2 has just written.

### A template pet

The game makes the pet with its own routines (`web/petz/browser-pet-editor-tool.js`), at the application's exclusive
boundary, as Tools > Breed works:

1. The Adoption Center's insertion `4ddfe0` without the Adoption Center: the breed's catalog row (`66a598`) cloned into
   a LoadInfo, a free pet ID from 3000 (GetUniqueID), a new GUID (`46cfa0`), the breed loaded (DownloadInfo::Load
   `463600`) and initialised (Init `+468`) without the entrance through the Door, as the screen saver's load `4f2f93`
   initialises a pet. The pet carries the mark `+39a8 0x200`, which keeps the game from picturing, synchronising or
   saving it (`57f840`, `57f770`, `4d0220`).
2. Sex and age written as the Breed window writes them: the sex byte `+5bbb0` with the ancestry's `+31`, and the age
   trait through its setter (Trait `+10`) with the geometry reload.
3. The picture Adopt Now takes (`+474` with `0xf3`) and the bytes the save coordinator `4d9d20` frames for the pet,
   with the mark cleared as Adopt Now clears it. The coordinator's write is answered without writing a file.
4. The mark set again, the pet leaves as an Adoption Center pet that was not adopted does (Pet `+6c(1)` and the scene
   changes `4ce070`).

The template pet is not adopted as it is made: it gets no roster row, no Case slot and no file. It joins the player's
pets only edited, when it is put back into the game (below); a template that joined at once would leave an unedited pet
behind every time. The pet's name is the
breed's own, as Pick A Pet's pets have before they are named. Init draws the new pet's sex, personality and look from
the game's random stream, as for any pet that is loaded, so the stream moves on by those draws; the tool draws
nothing of its own.

## What the editor does

The editor works on a copy of the pet's file with exact undo history (`web/petz/pet-document.js`). The game's files are
written only by Put back into the game (below).

- **The file.** The adult and juvenile LNZ definitions, the whole file and the picture are listed as resources; the
  inspection checks the header and payload checksums (`web/petz/pet-save.js`).
- **LNZ text.** A definition is shown as Windows-1252 text and written back as the same bytes. A character the code
  page cannot hold is refused rather than replaced (`web/petz/editor/lnz-text.js`, unlike the game's best-fit
  conversion of typed text in `native-ansi-text.js`); line endings are kept or chosen explicitly. Applying a draft
  makes one undo step; a definition that changes length is rewritten with both checksums.
- **History.** Undo, redo and reset to the original bytes, with the history limits of `pet-document.js`. The keyboard shortcuts work across the preview, toolbar and inspector. Text fields keep their own undo history while typing.
- **Bytes.** A read-only hex view of the current or the original bytes, with an offset field and a byte search; a
  selection in the text and in the hex view follow each other.
- **Download.** A copy of the edited file, named `<pet>.edited.pet`, after the player ticks that other games may not
  read it as this one does.
- **Visual editor** (`web/petz/editor/visual-editor.js`, with `ball-editor.js` and `lnz-fields.js`). A preview of the
  chosen definition, turned, pitched and rolled as the game turns a pet, with selection by click, box and group,
  view-only hiding and locks, coat colours and textures, part sizes and whole-definition proportions, added balls,
  omissions, Linez connections, group movement, rotation, scaling and mirroring, a context menu and keyboard shortcuts.
  Every edit changes numbers in the LNZ text and keeps every other byte, and is drawn from its own model before it is
  committed, so a failed check changes nothing.

### The preview

The preview is drawn in the browser from the game's own resources, so the visual editor works the same on every
server; nothing of the pet is sent. It is the repository's individual preview (`individualRenderer` of
`web/petz/individual-model.js` over `texture-body.js` and `web/shared/renderer.js`), fed on the page by
`web/petz/editor/preview-model.js`:

1. **The game's resources.** The game holds, for every breed it can load, the resource packet its pets are made from
   (the bundle's breed startup packet, made into a provider by `native-texture-resources.js`): the breed module, the
   species library's skeleton (BHD), animations (BDT) and master definition, and the coat textures the breed's list
   names in the breed module, the species library and `Petz 5 Rez.dll`. The editor asks the game's side of the tool
   (`application.petEditor.preview`, `browser-pet-editor-options.js` and `browser-pet-editor-tool.js`
   `createBrowserPetEditorPreview`) for the breeds it holds (shipped breeds, the pig and the bunny, the player's
   breed files) and for copies of the resources one preview needs. The game copies them through LoadResource and
   frees each load; it runs no native code and changes nothing, so the request does not wait for the exclusive
   boundary. From the game's worker the copies cross as transferred bytes (command `petEditorPreview`).
2. **The model.** The page assembles the model the server's individual preview made for the development page
   (`server/petz/assets.py` `individual_model`, `server/petz/textures.py` `TextureLibrary.individual`) from the same
   rows by the same rules, with the client's existing readers: sections by `custom-breed-file.js` `lnzSections`, the
   skeleton and frames by `raw-frame-directory.js` and `raw-frame-data.js`, the body areas of head and feet by the
   native tables (`native-lnz-ball-groups.js`, `native-base-ball-sizes.js`), colour aliases by `color-state.js`. Raw
   frames, rotations, frame flags and size changes come through the native raw-frame cache
   (`native-individual-resources.js` `materializeNativeIndividualFrames`). The palette is the breed module's first
   8-bit bitmap. The species' master definition gives a definition without `[Eyes]` or `[256 Eyelid Color]` those
   rows; a saved pet's definition has both, since the game's LnZ writer always writes them. A breed whose definitions
   name no master (the Bunny's) has none in its packet, so its preview goes without one, and a definition without
   `[Eyes]` is refused by the eyes' own check.
3. **The coat.** Each texture is found by name in the breed's three modules (absent or ambiguous is an error, as on the
   server). Its pixels are read through the texture's own colour table, as the game's bitmap decode reads them
   (`native-texture-codec.js`, `4376e0`): a pixel keeps its index where the table has the palette's colour, and pixel
   0, pixel 255 and a pixel of another colour take the palette's nearest colour. The server's assembly takes the
   indices as they are. The two agree on a coat drawn in the palette's own colours, as the coats of the pets the
   original-resource test compares are. Petz 5's COTTONWHITE, the white bunny's coat, is not: the game reads its
   specks as pale grey 11, and taken as they are they would be brown. Those indices and the remap tables of the
   original's two shade tables (`native-texture-images.js`) give the coloured tiles through `remapIndividualTexture`.

The client assembles only what the editor's renderer reads: the script-motion fields (default glue ball, frame
headings) and the native passes the editor does not turn on (head rotation, frame composition, shading, actor tilt,
depth order) are left out, and so are the checks of their rows ([Key Balls], [Default Glue Ball], the body areas of
added balls). `/api/catalog` and `/api/individual-preview` stay for the development pages and the research tests; the
editor does not call them.

What the repository renderer decides about the preview:

- The view turns the pet as the game turns an actor. Turn, Pitch and Roll (degrees on the sliders, each rounded to
  1/256 of a turn) are the actor rotation the renderer is built with (`individualRenderer` `actorRotation`, passed to
  `prepareBodyModel` as one `actorRotations` entry per frame, tilt 0): the scaled frames are turned before their
  signed-short store (`web/shared/texture-orientation.js` `rotateNativeActorPoint`, the native stages XZ, XY, YZ), coats, eye
  bases and paintballs turn with them, and the eyes are drawn in every view. Turn is about the vertical axis; Pitch,
  the native XY stage after it, turns the pet in the picture's plane; Roll, the YZ stage, tips it toward or away from
  the viewer. The presets are turns without pitch or roll, and the game's automatic tilt is not added.
- The frames carry the view, so the editor draws, frames and hit tests them at camera angle 0 of `projectModel`, and
  a view change builds a renderer, as each step of a drag does. A group move and the layout tools work in the turned
  frames: `view-basis.js` `actorBasis` is the view as a matrix (`rotateNativeActorPoint`'s own turn of scaled unit
  vectors), with which `ball-editor.js` `groupMovement` and `groupLayout` turn a drag back into the model's
  coordinates and the axis guide is drawn; a single ball's drag measures its basis from the drawn renderer. A check of
  where a drag put a ball allows two units of the drawn frames for each turned stage (`viewRounding`: the stages'
  arithmetic shifts round before and after the drag), none at the front view.
- Every renderer the editor makes is built from a copy of the loaded model, without the native added-pose metadata
  and live geometry cache, so the drawing, the hit test and the gesture measurements use one geometry path. Added
  balls then follow their parents with fixed offsets.
- The renderer centres each frame on its own bounds; the editor moves the draw origin to keep one framing for the
  whole clip, and draws a ball hidden in the view from a copy of the model in which it is not visible.
- Animations are listed by clip number.

The [pet picture renderer](pet-picture-renderer.md) draws this model outside the browser with options the editor leaves
at their defaults: `individualRenderer`'s `furSeed` (the fur drawn from its own seeded stream of the game's `rand`, so
the same pet draws the same pixels; the editor's fur is the page's shared one) and `headRotation` (the head turned
about the neck by the native head rotation, as a head shot turns it; the editor turns no head), and
`createPreviewModels`' `missingTextures`: `"refuse"`, the editor's, refuses a texture none of the breed's modules holds,
and `"undrawn"`, the renderer's, draws its balls in their colours, as the game draws a ball whose texture did not load.

## Putting the pet back into the game

The editor's **Put back into the game** panel writes the edited copy into the game: a template pet is adopted, one of
the player's pets has its file replaced. Its button is available when the copy differs from the file opened and no text
draft is waiting.

### The trial load

Before anything is written, the game loads the copy once, as it loads a pet file (`browser-pet-editor-tool.js`
`trial`, at the exclusive boundary), and refuses a copy it cannot load:

1. The strict reader (`inspectPetAppearance`), then the game's pet-file reader `4d8150` into a new LoadInfo and
   PetzInfo, `+4` cleared as `4d8eb0` leaves it after a read.
2. A pet expecting or keeping a newborn litter in its file is refused: the load used next leaves those in the Case, and
   Tools > Breed refuses them for the same reason.
3. The copy gets a roster row of its own for the time of the load, under a free pet ID (GetUniqueID from 3000), so
   that its pet never meets the pet it copies; the file keeps its own ID. Init takes a saved PetzInfo only from the
   roster: PetSprite `90c` (`57ea30`) looks the pet's ID up among the roster's LoadInfo rows (`57e3b0`, virtual `8fc`)
   and binds that row's PetzInfo, and a pet whose ID no row has is a new pet, which `90c` gives a new PetzInfo (virtual
   `44c`, `57e7d0`). The row is appended as the folder import publishes one (`41c510`) and Adopt Now appends one
   (`4de7a0`).
4. The pet is loaded as the screen saver's load `4f2f93` loads a pet that stays in the Case
   (`native-world-admission-realization.js` `loadUnsaved`, as Tools > Breed loads its stand-ins): DownloadInfo::Load
   `463600`, the row's PetzInfo bound, Init `+468`, whose LnZ loading reads the edited definitions, and the mark
   `+39a8 0x200`. A breed that does not load, or a native error of Init, refuses the copy.
5. The picture Adopt Now takes (`+474` with `0xf3`), written as the save writes a picture (`45f830`). The bytes to write
   are the copy up to its picture marker, then this picture: the picture lies outside both checksums, so the rest is
   the player's copy byte for byte, and the pet's picture shows the edited pet.
6. The pet leaves as an Adoption Center pet that was not adopted (Pet `+6c(1)`, the scene changes `4ce070`); its
   deletion clears the copy's LnZ, since the row still refers to the copy. The row is then erased as the Petz Profile's
   Return erases a row (`40def0`, `native-petz-profile.js` `erase`), and the copy destroyed.

Init draws the loaded pet's own random numbers and the LnZ loading reseeds the C runtime stream, as for any pet that is
loaded, so the game's random stream moves on as after a pet came out.

### A template pet: adopted

The player gives the pet a name, the template's own to start with. It is checked as the Adoption Center's naming dialog
checks a name: trailing spaces trimmed, an empty name refused, a name the roster has refused, compared without case
(`40e940`); the characters the dialog's edit filter `40ea10` never lets in (`\ / : * ? < > | "` and `&`) and control
characters are refused. The port also refuses a character the game's ANSI code page cannot hold, a name over 234
Windows-1252 bytes, a device name, or a file of that name already in Adopted Petz. The length limit leaves room for the
directory, extension and terminating NUL in the native save path. Then, after the trial load:

1. ImportAnyPetz's steps after it writes a pet into Adopted Petz (`native-import-any-petz.js`): the pet-folder monitor
   `6597e4` held, the file written as `<game>\Adopted Petz\<name>.pet`, DirSpyTask::UpdateAdoptedPets `41c510` on
   `\Adopted Petz`, the monitor released and the `0x862` notice it posted removed. The folder import names the pet after
   its file, publishes its roster row and saves the roster into the pet storage. ImportAnyPetz's wait dialog and cursor
   jump are left out.
2. What Adopt Now writes into a pet it adopts, on the new row: the owner the game remembers (Shell `+240`) as the pet's
   adopter, the adoption time (ancestry `+18`) and `+9bc` from QueryPerformanceCounter; then the pet's save `4d9d20`
   with the monitor held. An Adoption Center pet's birth and adoption times are both 0 until then, and the Petz Profile
   would show that date. Adopt Now's age 12 is not written: the pet keeps the age chosen for the template.

A template's ID and GUID were made for it (GetUniqueID, `46cfa0`) and belong to no roster pet, so the first adoption
keeps them, as Adopt Now keeps the GUID the Adoption Center made. Put back a second time, the same copy matches the
first adoption's ID and GUID under another name, and the folder import gives it a fresh GUID and ID, as for any copied
pet file. The new pet waits in the Case; the editor closes and the game resumes as after Back to the game.

### One of the player's pets: replaced

1. The trial load answers the bytes to write; the game writes nothing.
2. When **Download <pet>'s previous file first** is ticked, the page downloads the pet's file as the editor opened it:
   the game's save made as the editor opened, with the game paused since. The box is ticked by default: the
   replacement cannot be undone in the game (the pet storage keeps only a pet's current file, and the copy is gone when
   the editor closes), and the trial load proves that the copy loads, not that the player wants it.
3. The game's own quit question, save and close, as Local Files' Reload game. A close the player declines brings the
   editor back with the copy.
4. The file in the pet storage with the copy's name, pet ID and saved GUID is replaced, on the storage's check that it
   is still the file the page read. A replacement that fails downloads the edited copy (`<pet>.edited.pet`) and says
   why; the pet keeps its previous file.
5. The page starts again, as after Reload game, and says that the file was replaced. The next start loads the pet from
   its new file, with its name, ID, GUID and roster row.

To put a kept file back: open the pet in the editor, choose **Open a saved copy...** and the downloaded file, then Put
back into the game. Open a saved copy... takes only a file of the same pet (the same name, pet ID and saved GUID) that
the strict reader accepts; it becomes the copy as one undo step.

While the game adopts a pet or closes, the editor steps aside (hidden, the page no longer inert), so that a message of
the game, a save's retry question or the quit question can be answered in the game area; it comes back when the game
refuses.

## The code

| Module | Part |
| --- | --- |
| `web/shared/browser-application-menu-platform.js` | The Tools row (`BROWSER_PET_EDITOR_COMMAND`, `browserPetEditorState`). |
| `web/petz/browser-pet-editor-panel.js` | The chooser window. |
| `web/petz/browser-pet-editor-options.js` | The game's side of the chooser: snapshot and template requests at the exclusive boundary, refusals as data; the preview's resource requests, checked and answered at once; Put back's requests (`adopt`, `replace`). |
| `web/petz/browser-pet-editor-tool.js` | The template pet (native), the copies of a breed's resources for the preview (`createBrowserPetEditorPreview`), and Put back into the game: the trial load, the adoption, the bytes of a replacement. |
| `web/petz/native-petz-profile.js` | `erase`: the Return's erase of a roster row (`40def0`), which the trial load uses for the row it appended. |
| `web/petz/browser-pet-editor-session.js` | Pause, save, swap, Put back into the game (with the page's close, pet storage and restart) and the way back. |
| `web/petz/editor/pet-editor.js` | The editor window and its document tools. |
| `web/petz/editor/pet-editor-markup.js`, `pet-editor-style.js` | The window's elements (labels from the catalog, `petEditor.*`) and its style sheet, scoped to the window. |
| `web/petz/editor/visual-editor.js`, `ball-editor.js`, `lnz-fields.js`, `view-basis.js` | The visual editor, its edits of ball and line tables, the numbers of a definition with their byte positions, and the view's actor rotation as a matrix, with the allowance a drag's checks make for its rounding. |
| `web/petz/editor/preview-model.js` | The preview's model, raw frames and coat tiles, assembled from the game's resources. Its checks of a definition are catalog entries (`petEditor.refusal.model.*`). |
| `web/petz/editor/lnz-text.js` | The exact Windows-1252 codec. |
| `web/petz/editor/pet-editor-refusal.js` | A refusal of an edit or of the preview model: its catalog entry (`petEditor.refusal.*`), English as its message, shown in the page's words by the two error lines, as a check of the pet file (`petFile.*`, `web/shared/browser-refusal.js`) is. |

The game's worker carries the chooser's requests as the commands `petEditorSnapshot` and `petEditorTemplate`, the
preview's as `petEditorPreview`, and Put back's as `petEditorAdopt` and `petEditorReplace`; a template pet's bytes,
the preview's resources and a replacement's bytes cross as transferred bytes.

## Deployment keys

| Key | Restricts |
| --- | --- |
| `menu.tools` | The Tools menu and all its commands. |
| `menu.tools.editor`, `command.61209` | Basic Petz Editor... |
| `menu.file`, `menu.file.save_petz`, `toolbar.save_pets`, `command.61402` | Basic Petz Editor... requires File > Save Petz. Hiding or disabling any of these controls disables the editor. |

## Checks

The tool's checks are Node unit tests and two browser checks:

- `tests/petz/browser-pet-editor-session.test.mjs`: the order pause, save, bytes, window; a pause the player made is
  kept; every refusal resumes the editor's own pause; Back to the game asks when the copy has edits and resumes. Put
  back: a template adopted with the window aside, then closed as Back closes it; a refusal brings the window back; a
  pet's previous file downloaded, the game closed, the file of the same ID, name and GUID replaced and the page
  started again; a declined close changes nothing; a failed replacement downloads the edited copy.
- `tests/petz/browser-pet-editor-options.test.mjs` and `browser-pet-editor-menu.test.mjs`: the chooser's requests and
  refusals, the preview's resource requests (checked, copied, answered without the exclusive boundary), and the Tools
  row and its keys. `browser-options-panels.test.mjs`: the chooser's one line, no Close button and its Help button,
  at the right end of the Refresh row, asking for the `pet-editor` page.
- `tests/petz/pet-editor-preview-model.test.mjs` (no original files): the preview assembled from a skeleton, clips, a
  master definition, a breed module and a texture written in the test, field by field on values worked out by hand;
  the refusals of a definition and of a texture row; bitmap reading; a texture read through its own colour table into
  the indices the game's own decode (`native-texture-codec.js`) gives for the same bytes; the 512-line limit; the
  remap tables; the raw frames through the native cache; the game side's copies of a synthetic provider; the renderer
  drawing the result;
  and the result turned as the game turns an actor: every frame is the unturned one turned by `rotateNativeActorPoint`,
  the radii are the same, and the eye pass takes the turn.
- `tests/petz/pet-editor-preview-original.test.mjs` (original files and the project Python): for pets built by role
  (the male cat and the male dog, saved appearance and a definition alone; the male pig of a home with adoptable pigs
  and bunnies on, saved appearance), the model, raw frames and coat sources equal the server's assembly. The bunny is
  not compared: its look textures come in their own packet, which the server's assembly does not read, so the server
  cannot build its preview; and
  the visual editor's drags on the male cat's real model (a ball moved and resized, a group moved, rotated and scaled)
  land where they were dragged, and the edited definition assembled again draws the ball where the drag drew it; the
  same drags under a pitched view (24/256 of a turn), whose frames are the front view's turned by
  `rotateNativeActorPoint`.
- `tests/petz/pet-editor-document.test.mjs`, `pet-editor-lnz-fields.test.mjs` and `pet-editor-ball-editor.test.mjs`:
  a pet built by role opened as the editor opens it (its two definitions, an exact text edit with valid checksums),
  the guided number edits, the ball and line table edits, and the view's matrix: within the stages' rounding of
  `rotateNativeActorPoint` for turns, pitches, rolls and tilts, a rotation up to the game's whole-number sines, and for
  a turn alone the yaw camera the editor drew with before. A pet file written field by field with saved needs
  outside 0 to 100: refused by the strict inspection, opened and kept through an edit by the editor's.
- `tests/petz/browser-pet-editor-template-original.test.mjs`: a template pet made in a saved-pet world, with the bytes
  of a valid pet file and no roster row or file left behind. The world's home has adoptable pigs and bunnies on, the
  deployment default: its catalog holds only its own pets' breeds, and with the switch off the game leaves out the
  catalog's last two rows (Petz 5's hidden Pig and Bunny), which that catalog does not have.
- `tests/petz/browser-pet-editor-put-back-original.test.mjs`: in the same world, an edited template adopted under a
  name (the file placed, the folder import, the adoption time, the edited definitions saved), adopted again with a fresh
  GUID and ID, the names the naming dialog refuses; the home's edited pet answered with its own bytes and a new
  picture, nothing written, the trial's roster row erased and the pet's own record kept; a copy the game cannot load
  and a copy of a pet the roster does not hold refused.
- `tests/petz/check_browser_pet_editor.py` (headless Edge): Tools > Basic Petz Editor... with a template pet and with an existing
  pet; the save and the pause before the window, the window filling the browser window with the pet, and Back to the
  game resuming.
- `tests/petz/check_browser_pet_editor_visual.py` (headless Edge, worker or main runtime): the visual editor on the
  male cat with the development server's preview requests refused and counted (none may be made); the preview drawn;
  selection by click, by a Ctrl-drag box and by group; the views (the presets, then Pitch and Roll, each drawn without
  an error, with the eyes in every view); hiding and locking in the view only; the context menu by mouse and by
  Shift+F10; a Move drag committed as one undo step and undone; a palette colour that redraws.
- `tests/shared/browser-backup-reminder.test.mjs`: the page's reminder gate includes the editor (below).

## Limits

- A pet expecting or raising a litter cannot be put back into the game (the trial load refuses it).
- Replacing one of the player's pets closes the game and starts the page again; the player starts the game as after
  Local Files' Reload game.
- The preview draws what the server's individual preview drew, with its approximations (the
  [research inspector rendering](../engine/rendering-size-and-anatomy.md#research-inspector-rendering)). A texture the
  game does not hold for the pet's breed (one the breed's own list does not name in the species library or
  `Petz 5 Rez.dll`) is reported missing.
- A definition holds at most 512 lines (`[Linez]` rows), as many as the game keeps (the LnZ's line records, 40 bytes
  each from `+37d4` to `+87d4`); the preview refuses more ("Linez exceeds the 512-line limit of the game",
  `petEditor.refusal.model.linezCount`).
- The view's angles are rounded to 1/256 of a turn, as the game's are, and the game's automatic tilt is not drawn.
  Every view change builds a new renderer, as each step of a drag does.
- Breed files (`.cat`, `.dog`) are not opened.
- A pet file whose saved needs lie outside 0 to 100 (a file edited by hand, which the game loads) opens: the editor
  reads it with the inspection's report option (`pet-save.js`, `needs: "report"`), the window names those needs and
  their values, and the file keeps them through edits and Put back. The preview bounds age and fatness to 0 through
  100. It uses the saved Metabolism trait to determine when fatness changes the body, as in play.
  The strict inspection's other users keep refusing an out-of-range need.

The backup reminder does not open while the editor covers the page: the page's gate (`canShowBackupReminder` in
`native-application-page.js`) waits while the editor is open, and the reminder comes when it is due after the player
is back.

## Bugs

- [Saved pet pictures could show the wrong body size or coat](bugs/port/saved-coat-preview.md)
- [The editor could not show a bunny](bugs/port/the-editor-could-not-show-a-bunny.md) (port): The preview required a
  master definition, which the Bunny's packet does not hold.
- [The editor drew a white bunny's specks brown](bugs/port/the-editor-drew-a-white-bunnys-specks-brown.md) (port): The
  preview took a coat's pixel indices as they are, not through the texture's own colour table.
