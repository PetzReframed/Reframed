# Mobile layout checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the phone layout of the game's dialogs and of the port's windows, about naming and saving
(typing under load, accented names, input during a save), and about audio activation. The behaviour is described
in [Touch and phone](../interface/touch-and-phone.md), [Page and windows](../../interface/page-and-windows.md) and
[Menus](../interface/menus.md).

Three things hold for every check on this page:

- "Phone" means desktop Edge (Chromium) with touch emulation at 390 by 844 (portrait) and 844 by 390 (landscape),
  headless. No check ran on a physical iPhone or Android phone, in Safari, or with an operating-system keyboard or
  file picker: text is typed by injected keys and files are assigned to the input directly.
- A **fixture check** mounts the production adapter or layout helper in a real page with original resources but
  starts no native engine; it establishes layout and command transport only. A **game check** runs the published
  page with the game running and ends with the game's Close, which must leave no native or platform owner.
- Checks with `--out` need a new folder for their evidence and screenshots.

The target sizes are the same throughout: on a phone, text of 16 CSS pixels and controls at least 44 pixels high;
on a wide viewport the original layout (11-pixel text, 75 by 23 buttons).

## Mobile Petz Profile

The original Profile dialog 183 keeps its native control identities, commands and portrait backing while
reflowing on small screens. Action buttons are 52 pixels high, the client scrolls within the viewport and the
caption close button is 44 pixels high. The focused comment editor stays visible through viewport changes
without the input being replaced or its selection changing.

```text
python -m tests.petz.check_browser_mobile_profile_layout --out <new folder>
python -m tests.petz.check_browser_native_async_menu --out <new folder>
python -m tests.petz.check_browser_mobile_petz_profile --runtime worker|main --out <new folder>
```

- **Fixture** (`check_browser_mobile_profile_layout`): the original template and the real dialog adapter with a
  simulated procedure. Portrait, landscape, a shortened keyboard-sized viewport, back to portrait and desktop
  pass with the same controls and canvas backing; a screenshot pixel check verifies the portrait crop; touch
  scrolls the panel; the original button command IDs are intact; Cancel leaves no owner.
- **Game** (`check_browser_mobile_petz_profile`, both runtimes): imports the test male cat built for the run
  (`tests/petz/built_pets.py`) and opens the real Profile with application command 28000. Five touch presses
  exercise Pick A Pet, selection of the same cat, the comment field, Cancel and the caption's Close. A temporary
  comment survives landscape, keyboard-sized and portrait resizing with focus and selection kept and the field
  visible. Cancel keeps the original comment, and reopening shows it unchanged. Both exits resume updates with no
  modal or stack frame left.
- **Popup callback** (`check_browser_native_async_menu`): `sendFinalMessageA` restored a variable it had not
  captured and threw before releasing its modal hold. The adapter now captures the active command before
  dispatch and restores it in `finally`; the check verifies successful and rejected callbacks, balanced modal
  holds and clean-up of dialog, stack and heap.

Not covered: switching to another pet's portrait, persistence of a saved comment.

## Mobile adoption naming and Rename

The original naming templates 163 and 160 keep their input nodes, native IDs, subclassed filtering and command
handlers. On a phone the name fields, the action buttons and the adoption dice button are 44 pixels high; the
same fields survive rotation, a shortened viewport and desktop resizing.

```text
python -m tests.petz.check_browser_mobile_naming_layout --out <new folder>
python -m tests.petz.check_browser_mobile_petz_profile --runtime worker|main --rename --out <new folder>
```

- **Fixture:** both dialogs fit the portrait, landscape and keyboard-sized viewports without horizontal overflow.
  It verifies the kept name and owner inputs, focus and caret, desktop restoration, a touch on the dice with a
  deterministic suggestion, Cancel and Enter, and no owner left. Its simulated procedure does not test native
  name validation.
- **Game, Profile to Rename** (`tests/petz/check_browser_mobile_petz_profile.py --rename`, both runtimes, the saved
  male cat it still imports): the Profile opens Rename 160; typed
  `Phone/Name` becomes `PhoneName` through the original character filter. Temporary pet and owner names survive
  portrait, landscape and keyboard-sized viewports with the focused name visible and its selection kept. Cancel
  and reopening restore the original name and owner.

Dialog 160 shares the naming and edit-filter procedures with adoption dialog 163. This establishes cancellation
and filtering in Rename. It does not establish a complete adoption and pledge on a phone, a successful rename and
save, or the message box for an invalid name; the naming unit tests cover duplicate and invalid names.

## Accented and non-ASCII names

A name typed with accented letters is stored as its Windows-1252 bytes and drawn by the game's own fonts; other
characters become what an ANSI window receives on an English Windows
([text code page](../pets/adoption.md#adoption-workflow), [fonts](../../formats/asset-layout.md#fonts)).

```text
python -m tests.petz.check_browser_accented_names --runtime main|worker
node --test tests/petz/native-ansi-text.test.mjs tests/petz/browser-font-platform.test.mjs
python -m unittest tests.petz.test_native_ansi_text tests.petz.test_native_font_code_page tests.petz.test_assets_fonts
```

The browser check starts its own server with a fresh profile and names the pet it picks through naming dialog
163. In both name fields, typed by keys: accented Latin letters and Windows-1252 symbols stay (`Zoé`, `MüñßÅø`,
`Š€œŽ`, curly quotes, ellipsis and trade mark); letters of other code pages become their best fit (`Čertłő` gives
`Certlo`, full-width `Ａｂ` gives `Ab`); Hebrew, Cyrillic and an emoji are refused as `?` is; the file-name
characters are still refused next to an accented letter. Phone-keyboard events and a finished IME composition
give the same (`Łódź` and a composed Chinese character give `Lódz`); pasted text is not filtered. The pet
`Zoéüñß` of the player `Renée Šœ` is adopted: the roster holds bytes 5A 6F E9 FC F1 DF, the stored file is
`Zoéüñß.pet`, the pledge shows both names (the caron of the capital S included) and the Case label draws the name
in MS Sans Serif bold. The Petz Profile shows name and owner; a comment with accented letters, a dash and a euro
sign comes back unchanged when the profile is opened again; Rename, typed `Čert Åsa`, renames the pet and its
file to `Cert Åsa`. After Save Petz and an abrupt reload the roster holds the renamed pet and the game draws it.
Both runtimes pass. Without the Windows-1252 font packets the same adoption stopped the game at the first Case
label ("Browser font platform requires native bidi/shaping for this ANSI run").

The check was later extended (the name `ZoéüñßŒ`, renamed to `Cert Åsa Š`, and a second save after reopening
the game); no browser run of the extended check is recorded.

Component coverage:

- **Persistence.** A regression saves `Œ€.pet`, opens a fresh filesystem from the durable record, saves changed
  bytes and deletes the file by its native path, checking the earlier content ID and creation time on the second
  save.
- **Local Files.** A mounted pet is listed and downloaded with its original name and bytes and its displayed
  breed, and a file with no matching roster identity cannot remove a pet. The names of Catz and Dogz 1.0 INI
  files and the binary name fields of Petz II to 5 are read as Windows-1252 (printable `Œ`, `€` and smart
  punctuation; damaged files rejected; the original bytes of a file staged for the older game's importer kept).
  The mounted pet list reads at most 816 bytes per file; downloads still return complete independent copies.
  With 24 pets and an extra roster candidate of the same name, the pet is selected by GUID with at most 73
  file-name case conversions.
- **Conversion.** `tests/petz/native-ansi-text.test.mjs` covers it both ways; `tests/petz/test_native_ansi_text.py`
  (Windows) compares every byte with `MultiByteToWideChar(1252)` and every UTF-16 code unit with
  `WideCharToMultiByte(1252, 0)`.
- **Fonts.** `tests/petz/test_native_font_code_page.py` (Windows) converts fonts and requires code page 1252, the
  faces of an English system, accented letters as glyphs of their own, raster glyphs equal to the bitmaps in
  `sserife.fon` and `vgasys.fon`, and no private face left behind. `tests/petz/browser-windows-font-platform.test.mjs`
  measures an accented run and requires the soft hyphen to be the only refused byte.
  `tests/petz/test_assets_fonts.py` covers `python -m tools.petz.assets fonts` and, on Windows, that the tree's
  raster fonts are what the converter makes. The GDI oracles (`tests/petz/test_browser_font_gdi.py`,
  `tests/petz/test_native_default_gui_font.py`) compare the converted fonts with Windows' own drawing of ASCII
  text in MS Sans Serif, Arial, Times New Roman, the dialog font and DEFAULT_GUI_FONT; they pass on a Windows of
  another locale too, because those ASCII glyphs are the same in its files.

With the Windows-1252 packets, the text-heavy checks pass on both runtimes: naming typing, the help content and
Help menu, the adoption flow, the Petz Profile and More Scenes, the mobile naming layout and the font platform
check. `tests/petz/check_browser_intro_pages.py` starts one server per case, because `handler_for` copies its
configuration dictionary when the handler is made.

## Adoption naming typing under load

Each keystroke in the name fields inserts exactly once, through the original WM_CHAR filter, however late the
game's thread handles it. In the worker runtime the page waits at most 250 ms for a worker event listener; the
page itself cancels the browser's insertion of typed text into a subclassed Edit, and the worker's procedure
inserts it (see [the worker runtime's events](../engine/worker-runtime.md#worker-runtime)).

```text
python -m tests.petz.check_browser_naming_typing --runtime main|worker
```

The check starts its own server with a fresh profile in the Adoption Center and opens naming dialog 163 through
Pick A Pet, a breed and Adopt Now. For each case it clears the pet name, keeps the thread that runs the game busy
for 1.5 s (a busy loop injected into the worker, or into the page for the main runtime) and then types. It
asserts the exact value and caret for:

- key-by-key typing, and text inserted in one piece;
- the filter (`Ta/b:c&d` gives `Tabcd`), typing over a selection, Backspace;
- phone-keyboard-style input (keydown `Unidentified` with keyCode 229 and the text only in `beforeinput`
  `insertText` and `input`);
- IME composition (CDP `Input.imeSetComposition` committed with `Input.insertText`), with the name of the role
  `adopted` (`tests/petz/test-pets.js`): the name composed stays the name; `Ta/b:c&d` composed gives `Tabcd` with the
  caret after the d; `x/y` composed after the name's third letter gives `xy` there, with the caret after the y;
  `a?b` then the name composed one after the other while the thread is busy give `ab` before the name;
- four cases with the thread busy for 4 s, longer than the typing, which check that what the browser itself does
  to the field follows the letters typed before it: `ab` in the field, then `c` and Backspace give `ab`; `a` and a
  paste of `XY` give `aXY`; `ab`, ArrowLeft and `c` give `acb`; `ab` in the field, then `c`, Select All and `z`
  give `z`.

It then names the pet by key presses under the 1.5 s load, adopts it and finds exactly that name in the roster.
Both runtimes pass.

`tests/petz/browser-remote-objects.test.mjs` checks that the page cancels `insertText` on a marked Edit even when
the worker answers late and leaves deletion, paste and unmarked edits to the browser; that once such text was not
inserted within the bound, later events on that Edit (Backspace, paste, a key, a press) wait up to the hold bound
and then keep their browser action, while events on other targets do not; that the hold ends when the worker
answers; and that after a hold that ran out no further long wait is made until the worker answers an event.

What the cases guard against, and the limits:

- Without the page's cancellation the worker cases double: key typing gives the name with its first letter doubled,
  one-piece insertion the name twice, the phone-keyboard case the name with its first letter doubled and the filter
  case `aabc` (from `a/b&c`). Only keystrokes
  that wait past the bound double, so a longer stall doubles more letters; a 400 ms stall already doubles
  one-piece insertion. The main runtime does not double under page busy loops, CPU throttling up to 20 times or
  four other game pages loading the machine.
- Composed text cannot be cancelled, so the browser writes it. When a composition ends, each of its characters is
  offered to the installed Edit procedure as WM_CHAR without being inserted (`browser-intro-dialog-platform.js`,
  `composed`); if all pass unchanged the field is left as the browser wrote it, otherwise the composed run is
  replaced by the characters that passed. In the worker runtime the replacement happens when the worker handles
  the composition's end; a composition begun again by then was not tried with a real IME.
- Backspace, paste, caret keys and other non-typing edits stay browser actions. The page holds them for up to 5
  seconds behind typed characters the worker has not yet inserted (without the hold, a 4 s stall gave `ac`,
  `XYa`, `abc` and `cz` in the four ordering cases). In a longer stall the order can still break, and a press with
  the mouse during a stall was not tried.
- The phone-keyboard events are synthetic page events.

## Input during a save

`python -m tests.petz.check_browser_save_input --runtime main|worker --out <new folder>` adopts a cat through the
Adoption Center, rests the pointer on the Case's fold button and starts the operation behind File > Save Petz
(`applicationSession.savePets`). At the moment the game's container turns inert it dispatches a mousedown to the
element the browser's own hit test returns at that point (`document.elementFromPoint`), which is then outside the
container. It asserts that, that the fold button is shown pressed three updates later, that the release folds
the Case and that a real mouse press unfolds it again. The two dispatched events are synthetic; the save, the
inert container and the hit test are the page's own. Both runtimes pass; without the client-input correction the
press is dropped.

`tests/petz/browser-application-client-input.test.mjs` ("a press the browser gives to an ancestor of the inert
container during a save reaches the client under the pointer") covers the lookup with the inertness lifted and
restored, a worker handling the event after the save has ended, a dialog or page control under the pointer
keeping the press, movement not being looked up, and a touch.

The same loss with real mouse input made `tests/petz/check_browser_native_case_camera_bar.py` fail on the worker:
on a start where the game had brought the saved cat to the Case Door and the cat went back into the Case, the
shared helper pressed a slot while that pet was being saved, the press was dropped and no pet list opened. That
check passes on both runtimes with the correction.

## Save Petz after a right-click popup

`tests/petz/browser-application-client-input-page-press.test.mjs` leaves the game window holding the capture after
a left drag, as `403590` does once a right-click popup has eaten WM_RBUTTONUP. It then checks that:

- a fresh press on a page control is not posted to the game;
- the native capture being released and set again while that press is down does not take its pointer;
- later movement still goes to the game, and a press in the game reaches it;
- a press that began in the game keeps the capture over page controls, and another button pressed there also goes
  to the game.

The failure this guards against was reproduced with page input only, on both runtimes: after Unlock supported
toys the Paint Can is taken from the Case, a colour is chosen from the Can's popup and the Brush is dragged out of
the Can; File > Save Petz then showed no notice and File > Close game never closed, because the game took the
page control's pointer. With the correction the capture is still the game's after the drag, Save Petz answers
("No pets are ready to save.", no pet being out) and Close game completes. No tracked browser check repeats this
scenario.

## Mobile adoption certificate

The adoption pledge (original dialog 164) paints its certificate through GDI. Its hidden native controls supply
logical text rectangles, so moving those controls with CSS would not move the painted text. The phone layout
instead enlarges the existing canvas by 1.5, with scrolling on both axes and the original Adopt and Don't Adopt
buttons in a fixed footer. The backing bitmap, the original fonts and the logical control rectangles stay intact.

```text
python -m tests.petz.check_browser_mobile_pledge_layout --out <new folder>
```

The fixture uses the real pledge procedure, the original dialog and bitmap resources, the real browser GDI and
surface and the original command IDs; the pet picture, names, date and the final close boundary are fixture
inputs. Unscaled, portrait text is about 6.9 CSS pixels and the buttons 14.4 pixels high. With the layout,
portrait, landscape and shortened viewports show 16.5-pixel painted text and 44-pixel buttons. Touch swipes reach
both horizontal edges and, where content overflows, both vertical edges; the buttons stay fixed, apart from the
scroll viewport, and pass centre and corner hit tests at those edges. Fresh native WindowRect and ClientRect
queries for the dialog and its twelve controls are unchanged, as are the 561 by 444 canvas backing and its pixel
hash. Don't Adopt returns 0 and Adopt returns 1; Close deletes the owned certificate bitmap once and keeps the
borrowed pet picture.

It does not run adoption or a save, and is not a complete adoption on a phone.

## Mobile native file and picture pickers

`python -m tests.petz.check_browser_mobile_native_pickers --out <new folder>` (fixture). Both original pickers,
which unscaled have 11-pixel text, 23-pixel actions and 21-pixel file inputs, fit both phone viewports with
16-pixel text and 44-pixel inputs and actions, hover included. Long ANSI file names with literal braces wrap in
the status text without horizontal overflow. The same selected File, input and dialog survive rotation, desktop
resizing and the return to a phone size. Also verified: generic file name and bytes, rejection of an invalid
picture, normalisation of a valid aligned 32 by 2 BMP with exact bytes, Cancel, Escape and restored focus.
Unaligned BMP padding and orientation are covered by the picture-storage checks.

## Mobile native confirmation dialogs

`python -m tests.petz.check_browser_mobile_native_confirmation --out <new folder>` (fixture). The scoped phone
stylesheet gives bounded dialogs with 16-pixel text and 44-pixel Yes and No buttons, hover and focus included.
Rotation keeps the same modal; long unbroken text wraps and its response stays reachable by scrolling. Default
No, Escape ignored on a Yes/No box, touch input on No and OK, the other cancellation results and restored focus
pass; at 1200 pixels the original sizes return.

`python -m tests.petz.check_browser_native_error_dialog` then passes all 19 response paths on original resources,
with native counters, stack clean-up, literal pet names and offline behaviour.

## Mobile File transfer readability and touch

`python -m tests.petz.check_browser_mobile_file_transfer --out <new folder>` runs backup and restore by touch on the
idle production page (no native Application or worker starts). Transfer captions and text are at least 16
pixels; buttons and the asynchronously created download link are at least 44 pixels high; restore labels are not
clipped, hover included, and the dialog stays within the viewport; a wide viewport restores the original sizes.
The same input node and selected File survive the viewport changes.

Twenty touch interactions cover the File menus, direct download, cancellation, and restore with reload. An
invalid ZIP reopens the same modal and keeps storage; a restore into a fresh profile and a duplicate restore keep
the generated photo's bytes and metadata exactly. Four component tests cover late cancellation of a backup with
clean-up of its URL, downloading directly from the user gesture, and the life cycle of the restore modal and the
native prompt.

## Mobile File restore while the game is running

`python -m tests.petz.check_browser_mobile_running_file_transfer --out <new folder>` (worker runtime). It imports
the test male cat built for the run into browser storage and stores a fixture photo without admitting a pet; the restore
destination is the running Adoption Center. Fourteen touch events cover the real File menus, download, Restore
and the native Yes/No confirmation. In portrait, No returns to the same input node and selected File with storage
and document unchanged. After rotation, Yes in landscape completes a native Close and reloads a new document with
exactly the archive's pet and photo bytes. The source Close, the restore Close and the final Close each leave no
native owner. The final footer is brought into view by ordinary scrolling before the touch; this is not a swipe
test. The bytes are compared immediately after the first restore, because a later native Close can change saved
pet metadata.

`tests/petz/test_browser_mobile_running_file_transfer.py` covers the bounded handling of the Start game button and
clean-up after a failure.

Not covered: the main runtime, a pet out during the restore, a duplicate restore. The recorded run predates the
phone styling of message boxes, so it establishes the response and restore life cycle, not the 16-pixel
confirmation; that styling is verified by the
[confirmation fixture](#mobile-native-confirmation-dialogs).

## Touch input for window and Editor controls

`tests/petz/browser-control-touch.test.mjs`, `tests/petz/browser-caption-drag.test.mjs`,
`tests/petz/browser-application-window-platform.test.mjs` and `tests/petz/browser-native-dialog-point.test.mjs`: the
handlers isolate pointer IDs (a second contact that moves and ends must not end another contact's caption drag),
remove a slider's release listeners on cancel, blur and teardown, stop scroll-bar repeat timers, and keep logical
coordinates and the existing mouse messages. The Editor's subclassed sound lists use the workspace's Lift setting
for a native right press and suppress the compatibility left-button events of that touch.

`python -m tests.petz.check_browser_control_touch` (fixture) exercises the production gesture helpers: a caption
drag, a real HTML range dragged past its middle and released, a cancelled range followed by an unrelated tap, a
Lift right press on a sound list without duplicate mouse input, and cancellation of a resize. It boots neither
the Editor nor a mini-game.

## Mobile game layout and pet interaction

The layout helper keeps a native workspace of 1024 by 768 and scales its display for small viewports. Menus and
the port's option windows have their own bounds; native dialogs keep their authored control geometry unless a
section of this page gives them a reflow. Pinch zoom does not trigger a compensating shrink. Layout, logical
pointer coordinates and popup width are covered by `tests/petz/browser-mobile-layout.test.mjs`,
`tests/petz/browser-native-dialog-point.test.mjs` and `tests/petz/browser-native-popup-look.test.mjs`.

```text
python -m tests.petz.check_browser_mobile_layout
python -m tests.petz.check_browser_mobile_game --runtime worker --out <new folder>
python -m tests.petz.check_browser_mobile_pet --runtime worker --out <new folder>
python -m tests.petz.check_browser_game_status --runtime worker --out <new folder>
```

- **Game** (`check_browser_mobile_game`, worker): Go To, General Options, Hosts, Sound and Help at both phone
  sizes, then a touch drag of the Water Spray Bottle out of the Case.
- **Pet** (`check_browser_mobile_pet`, worker): imports the test male cat built for the run (`--pet` takes another pet file), enters a
  Case search with keyboard input, clears it, admits the cat and uses the Lift toolbar for a right-button touch
  pickup, movement and release; native state goes from held State 9 to released State 10.
- **Status notice** (`check_browser_game_status`, worker, empty roster): File > Save Petz at 1200 by 900 and both
  phone sizes. Each "No pets are ready to save." notice stays inside the visible game area, uses the classic grey
  palette and the status role, lets input through and expires after six seconds; the native 1020 by 718 canvas
  backing is unchanged. The status unit tests cover the count of a whole roster, failure and retry, persistent
  notices for a partial save, import and Close, stale timers, and clearing an idle instruction only when a
  legitimate launch begins.

Not covered on a device: physical pinch, file pickers and downloads, resuming from the background, recovery from
an audio interruption.

### Mobile General Options reflow

General Options keeps its native controls, IDs and commands while its visible groups reflow into a scrollable
column. Control rows are 44 pixels high, and the caption is in view and on top (the dialog opens below the menu
bar's row; see
[the frame check](touch-input.md#dialogs-and-panels-inside-the-game-frame-in-phone-mode)). Hidden Sound controls
and disabled Startup controls keep those states. The Petz Profile has its
[own reflow](#mobile-petz-profile); the remaining native dialogs use bounded scaling.

```text
python -m tests.petz.check_browser_mobile_general_options --runtime main|worker --out <new folder>
python -m tests.petz.check_browser_mobile_general_layout
```

- **Game** (both runtimes, both phone sizes): scroll the options body, toggle a native option and Presentation
  FPS, verify that Cancel restores the native settings and the FPS and that the caption's close box keeps the native
  change (the window has no OK button: its options apply as they are changed). A desktop viewport restores the
  authored geometry. Caption hit testing confirms that the menu does not cover the title. The column has Cancel and
  Help as its footer rows; the hidden OK takes no row.
- **Fixture** (`check_browser_mobile_general_layout`, with the production layout helper): the menu stays below
  the native modal layers, so the caption of General Options is reachable and a later nested modal stays above
  it. With and without the optional browser controls, the identities and click handlers of the native control
  nodes survive the reflow; scrolling reaches the last Help command; desktop resizing restores the original
  dimensions and hidden overflow, and disposal restores the menu's earlier style.

### Windows WebKit game-boot limitation

`python -m tests.petz.check_browser_mobile_webkit --out <new folder> --launch-webkit` reaches the production page in
Playwright's WebKit build for Windows but fails before the native Application is constructed: `AudioContext` is
unavailable, neither prefixed nor offline, and no substitute is injected. This is consistent with the
[upstream Windows configuration disabling Web Audio](https://github.com/WebKit/WebKit/blob/4d05d732e5a84f32675bef4cc135a2e7a9269a87/Source/cmake/OptionsWin.cmake#L76)
and [Playwright's exclusion of audio tests for WebKit on Windows](https://github.com/microsoft/playwright/blob/v1.63.0/tests/library/capabilities.spec.ts#L397-L413);
Playwright documents that [WebKit features vary by operating system](https://playwright.dev/docs/browsers#webkit).

The limitation says nothing about Safari on an iPhone, which has not been tested. The WebKit input adapter checks
stay valid within their narrower scope. Missing worker prerequisites select the main runtime, but that does not
remove the game's need for Web Audio. The check starts WebKit only when asked and names this limitation itself:
see [Mobile WebKit check](startup-and-loading.md#mobile-webkit-check).

### Audio activation before native startup

With `--autoplay-policy=document-user-activation-required`, a fresh Edge context fails an automatic start in the
native sound mixer: the AudioContext is suspended and the document has never been activated. The page therefore
waits before it constructs the native runtime. Its Start game button enables audio; a failed activation leaves
the button available. Skipping the original Intro screens does not bypass this requirement of the browser.

`python -m tests.petz.check_browser_audio_activation --runtime main|worker`, with fresh profiles and real
AudioContexts: before activation the page stays `awaiting-audio` with no native application and user activation
false; a real click on Start game allows at least 20 native updates, followed by Close. The check evaluates
through CDP `Runtime.evaluate` with `userGesture:false` before the click, because an ordinary Playwright
evaluation can itself activate the document and hide the failure. For the same reason, the other start-up checks
(whose helper imports a module by `page.evaluate`, under the default autoplay policy) do not prove a start
without a gesture under a restricted policy.

The helper tests cover denied activation, disposal and closure of the waiter, recovery from a later
interruption, and an unactivated pending resume superseded by a real release. Touch activation can occur on
release, not on press ([HTML activation events](https://html.spec.whatwg.org/multipage/interaction.html#activation-triggering-input-event)).
This verifies native start-up under the browser's audio restriction in Edge, not audible output.

### Audio suspension after startup

After start-up, an open context that is suspended or interrupted can keep and schedule real audio graphs.
Playback positions use its real `currentTime`; there is no replacement clock and no simulated completion.
Closing the context still makes new playback invalid. The native simulation is not paused, so pending active
sounds can become audible when the browser resumes audio.

`tests/petz/browser-audio-platform.test.mjs` has regressions for the suspended and the interrupted state.
`python -m tests.petz.check_browser_audio_suspension` runs against a real Edge AudioContext: `suspend()` freezes
time and the native cursor, a native Play queues a looping source, a real button press resumes it, and an
analyser observes a non-zero waveform. Stop and clean-up of buffer and device while suspended leave no native
audio interface, COM count or fixture heap byte; Play after the context is closed stays rejected. The suspended
graph uses [Web Audio's suspended clock](https://www.w3.org/TR/webaudio/#dom-audiocontext-suspend).

This is a check of the production audio backend alone, not of a phone call or an interruption on a phone during
a game.

## Mobile native plain command menus

`python -m tests.petz.check_browser_mobile_native_popup --out <new folder>` (fixture) uses the production popup
adapter and phone layout with the 19 labels of the Music Box's song menu. Unscaled, the menu has 11-pixel text
and 18-pixel rows; the phone layout gives 16 and 44 in portrait and landscape, returns to 11 and 18 on a wide
viewport and keeps the same open menu DOM through the resizes. Touch scrolling reaches the last row without
selecting anything; a tap on it posts its command exactly once; a tap outside cancels a reopened menu without a
command. Checked state and disposal are verified.

The popup look, platform and key tests include the eligibility rule that excludes mixed pet, area and paint
menus. Not covered: a native Music Box, playback by touch, horizontal scrolling of unusually long labels.

## Mobile Paint Can colour chooser

The paint-only popup has its own responsive eligibility flag and shares the phone style of the native popup. It
does not enlarge mixed menus, pet pictures or area icons. The original colour table and ten-shade swatch
rendering are retained, with the shared chooser extended to eighteen colours.

```powershell
node --test tests/petz/browser-native-popup-look.test.mjs tests/petz/browser-native-popup-platform.test.mjs tests/petz/browser-native-popup-keys.test.mjs
node --test --test-name-pattern='Paint owner-drawn' tests/petz/native-application-ui-resources.test.mjs
python -m tests.petz.check_browser_mobile_paint_popup --game-dir <Petz 5 installation> --out <new folder>
```

The fixture check uses the production popup platform, phone layout and UI resource owner. It builds the eighteen
owner-drawn `MENUITEMINFO` rows shared by the Paint Can and Coal Bag and reads the original program's `PALETTE` bitmap.
The prepared check compares IDs 100 to 117, colours 0 to 17 and all 180 RGB shades (palette indices 10 to 189,
ten per swatch) against independently decoded source bytes through every resize. These indices are not affected by the runtime's
system-colour substitutions. Swatches stay 100 by 14 pixels plus their one-pixel border. The oracle checks both
end points of every shade, because Chromium serialises a two-position gradient stop as two equal RGB end points;
a tolerance of 0.1 pixel allows for fractional CSS coordinates.

The earlier fourteen-colour browser check established that both phone sizes use 16-pixel text and 44-pixel rows,
1200 by 900 restores 11 and 18, and returning to portrait
keeps the same open menu DOM. Touch scrolling reaches the last row without choosing a colour; a tap on it sends
exactly one command. The expanded fixture expects `WM_COMMAND 117`; a tap outside cancels a reopened menu without a command. Disposal leaves no open
popup, panel or owned menu.

Browser execution of the eighteen-colour fixture is pending. Component tests cover
its expanded row identities, swatches and command dispatch.

Not covered: a native Paint Can, painting by touch, persistence of a pet's appearance.

## Mobile adoption input and viewport changes

`python -m tests.petz.check_browser_adoption_keyboard` (fixture) loads original dialog resource 163 and mounts the
production dialog adapter, the name-suggestion extension and the phone layout. At 390 by 844, then 390 by 360,
then 390 by 844, the name input keeps its DOM identity, focus, text and selection. Replacing selected characters
keeps the resulting caret; the confirmation button routes native command 1 with the edited text. Dialog and
input stay inside the reduced viewport, and no dialog, stack, heap, bitmap or display owner remains after
closing.

It checks viewport resizing and the adapter's transport of input and commands. It runs no native adoption
validation and saves no pet.

## Mobile browser Options panels

`python -m tests.petz.check_browser_mobile_options_layout` (fixture) exercises the real builders of the Sound,
Hosts, Cheat and Debug panels without starting the engine. Unscaled they have 11-pixel text, 21-pixel ranges and
23-pixel buttons; the phone layout gives 16-pixel text, 44-pixel controls, visible titles and bounded, scrollable
bodies at both phone sizes (landscape panels use 480 pixels of the viewport width), and 1200 by 900 restores the
desktop styles. A real touch drag previews the Sound setting through an AudioContext gain service and Cancel
restores it. Hosts Options applies each change at once and has no Cancel: the check sets the room back in the window,
which restores the stored policy, and a tap on Close closes it. Cheat and Debug use representative service
snapshots for layout only.

In the game (`check_browser_mobile_game --runtime worker`), at both orientations: touch changes the Master volume
and the runtime reports the preview, and Cancel restores the opening Sound snapshot. A Hosts selection reaches the
runtime at once, and the check sets the room back in the window and closes it with Close. The worker run of this
check is from before Hosts Options lost its Cancel, when Cancel restored the opening policy. No run of either check's
Hosts steps in this form is recorded. No main-runtime game run was made for this page-owned reflow.

## Help modal stacking

```powershell
python -m tests.petz.check_browser_help_stacking
node --test tests/petz/browser-windows-shell-help.test.mjs
```

The fixture check uses the production Help viewer with real DOM modal overlays and a minimal help topic. Help at
z-index 90 could not receive input above a native-style General Options overlay at 100. Now its caption receives
input, its title Close button gives access back to the still-open General dialog, and asking for Help again above
a nested overlay at 101 promotes it to 102. Closing Help restores the nested command and then the General command
without replacing either handler or closing either dialog.

It verifies stacking, reopening and clean-up of visibility, not the Help workflow of General Options in the
running game.

## Port windows under the game's dialogs

```powershell
python -m tests.petz.check_browser_panel_under_dialog --runtime worker|main --out <new folder>
```

What [Page and windows](../../interface/page-and-windows.md#port-windows-under-the-games-dialogs) describes, on the
production page with the game running. Each run opens four port windows in turn: Debug Options, Cheat Options and
File > File Manager in the game area, and Help > Licence..., which lies in the game view instead. With each one
open the game opens two modal dialogs by itself, one after the other. The window covers the menu bar, so the
check posts the main window the WM_COMMAND of a menu row: Web > Web Fun Pack (`0x4e4f`; the original `4050b0`
ends in its error box because ShellExecuteA finds no program in a browser; the page's Web menu shows links of its own
instead, but the posted command still runs the original arm) and Options > General Options (`0x4e2a`; DialogBox 128,
an original dialog the dialog platform draws in the game area, as it draws the litter's naming dialog 188). For each
dialog:

- the dialog's button (OK, Cancel) is what lies under its own centre, and a real click on it answers the dialog;
- the window is `inert`, marked `data-port-covered` and at z-index 99, or hidden (below); its caption has the
  inactive gradient and its face the veil (computed styles); where the dialog leaves the caption in view, a pixel
  of the screen there is grey (198, 196, 192 at the desktop) where it was blue (147, 181, 223); none of seven
  points of the window hit-tests as the window, and Playwright refuses a trial click on its close box;
- after the dialog has closed the window is back: not inert, z-index 10000, the blue caption on the screen, all
  seven points its own, and the keyboard focus in it.

Then one of its controls acts (Refresh diagnostics, the Toys tab, the Songz folder) and it closes with its title-bar
close box (these windows have no Close button); the Licence window closes with Escape, which reaches it only because its focus was given back. All of it
at 1200 by 900, then at 390 by 844 with touch (phone mode: the game area scaled). There the Licence window is
hidden while General Options is open and stays in view, greyed, under the message box (the browser's top layer).

Both runtimes pass, with the Web Fun Pack message box and General Options. Without the rule (`browser-port-window-stacking.js`
served as a no-op) the message box round fails on the window not being unavailable, and the General Options round
fails because every point of the dialog's Cancel hit-tests as Debug Options, whose window takes the click; that is
how `tests/petz/check_browser_native_pigs_bunnies.py` had failed with the litter's naming dialog 188.

Not covered by this check, and holding by the same rule in code: the Jukebox (outside the game area, as the
Licence window is), the saved-data note (an iPhone or iPad only; already under the dialogs on a desktop), a port
window opened while a dialog is already open (it is covered at once and the dialog gets the focus back) and the
Open and Select a Picture boxes.

With the rule in place the following also pass: `check_browser_native_pigs_bunnies.py` (its `debug()` helper
answers a game dialog before it closes Debug Options, because a dialog the game opens right after Resume, such as
the litter's 188 or the Growing Up dialog 186, now lies over the panel, which takes no input until the dialog is
answered), `check_browser_options_panels.py`, `check_browser_cheat_options.py --part pet`,
`check_browser_local_files.py`, `check_browser_mobile_native_popup.py`, and `check_browser_cheat_neglect.py` (Cheat
Options' own confirmation, which the rule leaves alone, and its Neglect leading to the game's Runaway Petz dialog
180), each on both runtimes where it has two.

## Bugs

- [Font packets made with the Hebrew code page stopped the game on accented names](../../formats/bugs/port/font-packets-made-with-the-hebrew-code-page.md) (port): Font packets carried the Hebrew code page.
