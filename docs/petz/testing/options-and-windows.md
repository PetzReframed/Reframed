# Options and window checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the Options menu (Cleanup, General Options, Screen Saver Options, Behavior Options, the
Sound and Hosts panels), the Scene menu, Compressed Time, the Help menu and the Licence window, the Intro pages, the classic
dialog layout and the Petz Profile. The features are described in [Options windows](../interface/options-windows.md),
[Menus](../interface/menus.md) and [Help and profile](../interface/help-and-profile.md).

Browser checks run the published page in headless Edge with their own storage and real input, and need a new
folder for `--out` or `--evidence-prefix`.

## Options: Cleanup

Focused Node checks verify that both room sets expose one localized Cleanup
row, preserve hidden and disabled policies, and dispatch one confirmation.
The combined restored cleanup check uses native Toy and Clothes Closets and
both garment classes. Cancel preserves the items and inventories. OK returns
loose toys and clothing to their closets, performs room cleanup and leaves
no duplicate closet IDs after another cleanup. These checks pass in
`tests/petz/browser-application-menu-platform.test.mjs`,
`tests/petz/native-case-cleanup.test.mjs` and
`tests/petz/native-application-menu-command.test.mjs`. The combined restored
command has not been checked in browser gameplay.

`tests/petz/check_browser_native_cleanup.py` runs Options > Cleanup on the
production page with real input, in the default worker runtime or with
`--runtime main`.

```powershell
$env:PYTHONPATH='.'; python tests/petz/check_browser_native_cleanup.py
python tests/petz/check_browser_native_cleanup.py --runtime main
```

With `PETZ_SKIP_PREGAME` it starts in the Adoption Center and travels to the
Family Room through Go To. It opens the Case inventory (Case button 5) if it is
closed. It then presses up to four visible Case toy rows from a preference
list (Water Spray Bottle, Tennis Ball, Jingle Ball, Auto-Rolling Ball, Music
Box, Rubber Star Ball, Yarn Ball, Chewy Sneaker). Each toy is carried into the room with the mouse
and released there. The check requires at least two placed toys, live and not
deleted. It then clicks Options in the original menu bar and the Cleanup row.
The Cleanup confirmation must appear with Cancel initially focused. Waiting
across page frames, clicking Cancel, pressing Escape, and pressing Enter on
the default Cancel each preserve the tracked toys and exact Case rows. Only
OK may run cleanup. It requires every placed toy to leave the scene, the
original Case rows to remain in order, and added rows to correspond to toys
that were in the room. The Family Room stays current and at least 20 further
timer ticks complete without a page or native error.

The final MAIN and WORKER runs both pass. Each placed the Water Spray Bottle
(including its mist sprite), Tennis Ball, Jingle Ball and Auto-Rolling Ball;
OK retired all five tracked actors. Cleanup also stored the room's Cuckoo
Clock, Yellow Picture Frame, both pillows, Blue Dog Brush and Wool Scratching
Post, growing the Case from 8 to 14 rows. Each run ends with strict native
Close and zero reported heap, stack, audio, watcher, window, display,
graphics and message owners, with input disposed and no capture.
The command, Case clean-up, native and browser Close regressions cover the same paths as components.

The eight other Python browser workflows that actually choose Cleanup now
explicitly confirm that exact popup through `confirm_cleanup(page)`. They
were syntax-checked after this update, not rerun as part of this bounded
confirmation check. The enhancement is a port confirmation step; no
original-game defect or additional persistence coverage is claimed.

Component coverage: `tests/petz/native-case-cleanup.test.mjs` and the byte evidence
in `tests/petz/test_native_case_cleanup.py` (see
[Options: Cleanup](../interface/options-windows.md#options-cleanup)).
Focused Node tests in `tests/petz/browser-native-error-dialog-mobile.test.mjs`,
`tests/petz/native-application-menu-command.test.mjs`,
`tests/petz/native-case-cleanup.test.mjs` and
`tests/petz/browser-game-reset.test.mjs` also verify the **Keep Items Hung On
Walls** and **Keep Items On Ledges** confirmation checkboxes: default Cancel
focus and dismissal paths, OK persistence and Reset clearing of
`petz-port.cleanup-options`, wall decorations versus floor/held/tree/Playpen
and outlet-less room items, room ledges versus floor stools and pet-carried
toys, nested ledge containers and pets inside kept baskets, and both Petz 5
and restored closet passes. Live browser gameplay with the boxes ticked is not
recorded.

## Options: Cleanup with many toys

`tests/petz/check_browser_native_cleanup_many_toys.py` (worker by default,
`--runtime main`) unlocks the Case through Cheat Options, then presses,
carries and releases each available toy from a list covering every toy family
that once lacked a `+6c` route, in Case order. It requires at least 15 placed
toys, then Options > Cleanup, and no placed toy left in the room and no error.
If a 74-gem is a Case row it is placed again and the held Vacuum is passed over
it. The last worker run placed 24 toys and passed; the Towel, Sled, Treasure
Chest, Snake Basket, Coconut, Pirate Skull and the gems are not Case rows after
unlocking.

The toys stand in the open room, where a Family Room Mouse can reach one (the
Cheese is among them). One run met Options > Cleanup while a
Mouse held a toy, and the game stopped; see
[a toy a Mouse holds](../interface/options-windows.md#options-cleanup) for the cause, the fix
and the Node test that reproduces it
(`tests/petz/native-cleanup-mouse-held-toy-original.test.mjs`). The check does not
make a Mouse hold a toy, so a pass does not show that case. After the fix it
passed once on each runtime (24 toys), and once more on each runtime with a
Mouse made to pick up the placed Cheese through its own `+394` right before
the Cleanup was confirmed (a local script around the unchanged check): the
Cheese was deleted, no Mouse held anything some 85 updates later, and the
rest of the check passed.

## The Happy Pet Certificate

`tests/petz/check_browser_native_happy_pet_certificate.py [--runtime main|worker]`
imports the male cat and both female cats, built through the port's adoption
(`tests/petz/built_pets.py`), into an isolated
profile, reloads, and waits for the Calico female cat to be in the room or for
her certificate. A pet the game brings to the Case's Door by itself holds a
Case slot while it waits behind the closed Door, then comes out or goes back
into the Case, so the check takes her out through Pick A Pet if she is in the
Case or went back (the photo check's `admit`).
Her first update outside the Adoption Center earns the
certificate through the original's own branch: her growth (biorhythm 8, her
age 51 in `tests/petz/test-pets.js`) is at least 50 and her neglect
(biorhythm 7, a new pet's) at most 10, which the check requires first; the
male cat (33) and the Siamese female cat (45) are younger than 50. The branch
also needs an owner text: a built pet has the one Adopt Now's naming dialog
offers in a new home (string 0x1c02). Built without one, as the pets first
were, she stayed in the room with the certificate unearned. A built pet of 50
or more carries the certificate already (`tests/petz/native-built-pet-fixture.js`),
so the check builds her with `certificate: False`. No cheat
stands in for the award: Cheat Options' Award certificate only sets +5bc80,
without the branch, its message or dialog 235. The check requires dialog 235 with her formatted text (native
`65898c`), adopted index 2 and the loaded bitmap, presses OK, and requires
+5bc80 set for her alone with the game still running. Before the fix
it stopped with "Native pet update requires getMyAdoptedPetIndex."
`tests/petz/native-happy-pet-certificate.test.mjs` covers `40a750` and `40a480`,
`tests/petz/test_native_happy_pet_certificate.py` pins the original bytes, and
`tests/petz/native-pet-update.test.mjs` checks the index default (1, 0 and -1).

**Don't show the Happy Pet Certificate (port addition, General Options' Gameplay group).**
`tests/petz/native-happy-pet-certificate.test.mjs` runs `40a750` and the 0x865 arm with the box ticked: no AdoptFonts,
no cursor event 0x12, Shell +550 and DlgGlobals +34 untouched and no task queued. Unticked again, the certificate is
as before. `tests/petz/native-happy-pet-certificate-original.test.mjs` builds the same Calico female cat with
`certificate: false` and makes the saved-pet world twice, the box unticked and ticked before her first update, then
hands her posted notice to the 0x865 arm. Both runs set +5bc80, post the same notice and have the same live actors
(pointer tokens masked) when it arrives, and `40a750` draws no random number. Unticked, dialog 235 opens for her index
after `birthmusic.wav` is asked for. Ticked, no dialog opens, no sound name is looked up and no sound buffer is
touched. `tests/petz/browser-gameplay-options.test.mjs` covers the box itself. No run of these tests is recorded yet,
and the browser check above sets `hideHappyPetCertificate` to `False` so the box is unticked.

## Modal loops and the world timer

`tests/petz/browser-native-modal-timer.test.mjs` uses the real message platform,
save boundary, task driver, `404310`, `402fb0` and `40a750`. It checks that:

- the world updates every 50 ms behind dialog 235 after the countdown tick;
- request 12 is not run again;
- no tick arrives during a durable write;
- a nested MessageBox from a reentrant tick is finished before 40a750 returns.

`tests/petz/test_native_modal_timer_reentry.py` pins the WM_TIMER case `403a00`,
`404310`, `402f30`'s +10 guard, `402fb0`'s copy and clear, and `4f3550`'s
+368 count. `check_browser_native_options.py` and
`check_browser_native_help_menu.py` now require the world to keep updating
behind General Options, How To Order, About and About Area.

With the modal-loop change the save-pets check (both pet orders, both runtimes), the Case search shade
check and the gates passed.

## Options: General Options and Screen Saver Options

`tests/petz/check_browser_native_options.py` runs General Options on the production page
with real input and checks that the page offers no Screen Saver Options. It uses the
default worker runtime, or the main thread with `--runtime main`.

```powershell
$env:PYTHONPATH='.'; python tests/petz/check_browser_native_options.py
python tests/petz/check_browser_native_options.py --runtime main
```

The check runs these steps:

1. **Start.** With `PETZ_SKIP_PREGAME` it starts in the Adoption Center and
   travels to the Family Room through Go To.
2. **Open the dialog.** It clicks Options and General Options... in the
   original menu bar and requires dialog 128. Every check box must match its
   ShlGlobals byte, and the Playpen Wallpaper group must be shown with its
   preview (0x405), scroll bar and name, its 61 rows and "Plain" chosen (port
   addition, with the port's wallpaper for nothing stored: [Playpen checks](rooms-playpen.md)). Startup in Desktop Mode must
   be disabled (Desktop mode is not available in the browser port). Show OK, Cancel and Help and start the keyboard on OK. The world must keep updating while the dialog is open.
3. **Change the options.** The Sound Effects check boxes must be hidden (port
   layout) and still mirror their bytes. With real clicks it toggles Show
   On-screen Tips and Weather Effects and chooses Always Night: with the dialog
   still open the bytes, the mode and the Family Room's day/night controller
   (state 5, Always Night) must follow, and no other byte may move. Cancel must
   put them all back.
4. **Keep the effects.** The same clicks, then Escape (IDOK for this dialog):
   the bytes, the mode and the controller must keep the change; the sound bytes
   must not change.
5. **No Screen Saver Options.** It opens Options and requires that the menu has
   no Screen Saver Options... row: the page shows it only in Petz for Windows,
   whose host has the screen saver (see
   [Screen Saver Options](../interface/options-windows.md#options-screen-saver-options)).
   It closes the menu with Escape and requires the game to keep ticking.
6. **Second page.** It stores "Start in Fullscreen" as 1, then opens a second
   page in the same browser context. That page must still start in the normal
   scene (the Adoption Center) with `+3f3` set. It must have the saved
   options, including Weather Effects (see the
   [startup correction](../interface/bugs/original/weather-effects-resets-at-startup.md)), and show
   them in the dialog, with Startup in Desktop Mode checked and disabled.
7. **Help, Reset and Close.** It presses Help, Reset and a check box, then the
   title-bar Close button. The options must stay unchanged and the warnings
   must be on.

The results below were taken while the window had an OK button, which the
check pressed, and while Mouse Holes Closed was a box of the window, which the
check clicked where it now clicks Show On-screen Tips; the check as it is now
(Escape keeps, the X in step 7) has not been run. The earlier runs, before the Weather preference correction, passed in both
runtimes. Before OK, the options were sound on,
environment sounds on, tips on, weather on and Compressed Time; the dialog
showed them, and the preview held 139 colours. After OK, sound was off, mouse
holes closed, weather off and Always Night (mode 3), and the controller moved
from state 2 to 5. The stored values were Play Sound Effects 0, Cover Mouse
Hole 1, Weather Enabled 0, Day-Night Mode 3 and Playpen Wallpaper "Logo", the
original's start value. A game with nothing stored now starts with "Plain"
([the wallpaper](../world/playpen.md#the-wallpaper)).
The second page started with the saved bytes and Weather Effects back on. In
the current check, in both runtimes, the Options menu has no Screen Saver
Options row and no command 20012, and the game goes on updating after the menu
closes.

The Weather preference passes on both runtimes: the check stores `WEATHER ENABLED=[0]`,
opens a fresh page with native `+4f8=0`, verifies the reopened General Options
checkbox and keeps 0 after Cancel. These options checks do not exercise native Close; the Temple
precipitation checks ([Asian Temple](rooms-back-yard-and-asian-temple.md)) verify Weather Off after a refresh
with a native Close.

The startup regression uses native option writing/reading and browser storage
to cover missing values, valid 0/1, invalid 2/255, inactive startup and no
stored-value rewrite; without the correction a saved 0 was restored as 1.

After the dialog platform began sending IDCANCEL for an unhandled WM_CLOSE,
these checks were rerun:

- the adoption flow, in both runtimes;
- the slot message (dialog 176), in both runtimes;
- the Petz Care Alert, in both runtimes;
- the Intro dialogs;
- Go To, in both runtimes.

None of them failed through a dialog. The Care Alert check sometimes stopped
when it returned to the Adoption Center, before any dialog opened: the
on-screen tips Banner, which Area::RunUpdate moves into the current scene, had
no `+208` route in the scene-entry finalize (`4ce3a0`). It now uses Alpo
`Clip` (`4a83a0`), its original body (see
`tests/petz/native-area-activation.test.mjs` and
`tests/petz/test_native_banner_sprite_construction.py`).

Component coverage: `tests/petz/native-general-options.test.mjs` and the byte
evidence in `tests/petz/test_native_general_options.py` (see
[Options: General Options](../interface/options-windows.md#options-general-options)), and the layout and window
tests of [General Options actions](#general-options-actions).
`tests/petz/native-application-ui-resources.test.mjs` and
`tests/petz/test_native_application_ui_resources.py` cover UI bundle v5 (dialog 128
and bitmap 244). `tests/petz/browser-runtime-filesystem.test.mjs` covers absolute
`FindFirstFileA` patterns.

`tests/petz/browser-skip-intro-setting.test.mjs` covers the Skip the intro box (port addition): the setting and its
key, the box's place in the Intro group and Cancel, the control key, Reset Game and Back Up, the way between the page
and the game's worker, and the start's decision, evaluated from `native-application-initialization.js` for every
combination of First Time Run, `PETZ_INTRO_ALWAYS`, a changed species and the box. No browser run with the box ticked
is recorded.

## Compressed Time mode switch across the hour

`tests/petz/check_browser_native_compressed_time.py` passes in worker and main
runtimes using public General Options and Go To AsianTemple. At controlled
12:50 it selects Always Night, then Compressed Time. The native deadline is
10, night remains at 13:09, day begins at 13:10 with the next deadline 30,
and night returns at 13:30 with deadline 50. Each transition reaches its
settled Area media/backdrop/fade state; both runs finish native Close with
zero owners. The [original minute-wrap defect](../interface/bugs/original/compressed-time-stops-when-switched-late-in-the-hour.md)
is corrected only at mode entry.

```powershell
python -m tests.petz.check_browser_native_compressed_time --runtime worker|main --evidence-prefix <new folder>
```

The test supplies the same platform
wall clock to the page and worker, with real scheduling and monotonic timers.
It does not write native time/controller fields, choose RNG outcomes or wait
for twenty natural elapsed minutes. Weather is disabled through General
Options. This proves the hour-boundary mode switch and two subsequent
transitions, not every room's weather/animation or recovery after a missed
scheduled minute; the original minute-equality behavior is unchanged. The deadline has Node regressions and
source tests of the original instructions.

## Help menu

The editable menu, Help topic and About box have a separate production-page
check:

```powershell
$env:PYTHONPATH='.;tests'; $env:PETZ_GAME_DIR='<Petz 5 installation>'
python tests/petz/check_browser_help_content.py --runtime main
python tests/petz/check_browser_help_content.py --runtime worker
```

The server serves an edited `help-menu.json` (a renamed Help row and three
link rows: one hidden, two disabled by key or command), and the Help window's
pages (`web/content/help`) and `about.md` from a temporary folder, read at each
request; this deployment's hidden How To Order and Startup Screens are hidden
too. Native state, resource loading, commands and RNG are the production ones.
It checks that the menu shows the original rows minus the hidden ones; that
Help... opens the original help window with the port's pages as the first book
in Contents (the steps of the Help check below); that an edited first page
shows on the next opening, with bold, italic and code text, bullet pictures,
HTML and unsafe links as text, a page link as text and an http link as a
`JumpHtml` link; that an edited `contents.json` orders the book on the next
opening and a page it names that does not exist is a row whose topic says it
could not be loaded; that
About... shows the shipped `about.md` box under "About Petz Reframed", then
the edited one on the next opening (its front-matter caption, a heading as a
bold line, front matter not shown, a link that opens a new tab, a script tag as
text), the default caption for a blank `title:`, then an error in the box when
the file is missing, while the dialog
still shows the original version and closes; and that About Area still works
and the world ticks afterwards. Both runtimes pass.

`tests/petz/browser-help-content.test.mjs` checks the shipped menu against the
original MENU 120 rows, the migration of the former version 1 menu,
validation (reserved command IDs, a single page per window, url rows), the
page loaders and the list of the Help window's pages, the conversion of a page
into a topic in the help file's own styles (title band, empty paragraphs,
headings, steps, bullets, notes, fonts, links, failures), the shipped pages
and the About box (caption, links, text-only HTML, failures).
`tests/petz/browser-application-menu-platform.test.mjs` checks that page rows run
their native action and url rows go to the page. The server regression
`tests.petz.test_server.ServerTests.test_editable_help_content_routes` checks live
file edits, no-store responses, the Help window's pages and their list, additional basename pages and rejected paths:

```powershell
node --test tests/petz/browser-help-content.test.mjs tests/petz/browser-application-menu-platform.test.mjs
python -m unittest tests.petz.test_server.ServerTests.test_editable_help_content_routes
```

These browser additions do not replace the original-byte Help/About checks.

`tests/petz/check_browser_native_help_menu.py` runs every original Help action on the
production page with real input. It uses the default worker runtime, or the
main thread with `--runtime main`. `PETZ_GAME_DIR` names the installation
whose string table and help files give the expected texts, and the help packet must
be built (`python -m tools.petz.assets build`).

```powershell
$env:PYTHONPATH='.'; $env:PETZ_GAME_DIR='<Petz 5 installation>'; python tests/petz/check_browser_native_help_menu.py
python tests/petz/check_browser_native_help_menu.py --runtime main
```

The check runs these steps:

0. **Menu.** The Help menu's rows must be those of `web/content/help-menu.json`
   as the page shows them (a separator only between two shown rows, About
   Host... only in a room with host animals, Licence... with the catalog's
   label), and without the port's own rows (those with no native command) they
   must equal the Help popup of the original MENU 120, read from the
   executable: Help..., a separator, How To Order..., Startup Screens..., a
   separator, About Area... and About.... A port row added to
   `help-menu.json` needs no change in the check.
1. **About.** With `PETZ_SKIP_PREGAME` it starts in the Adoption Center and
   chooses Help > About.... Dialog 129 must list exactly the strings the
   original loop takes from 1400 on, show "Version:  5.00.00" and hold the
   world still (Shell `+550` is 1). The caption must be "About Petz 5
   Reframed". The port's box must sit right below the caption with the client
   area starting where it ends, in the dialog's font, with the group titles
   "Petz Reframed" and "Petz 5 Original". The page must be in a 108-pixel
   white `nd-list nd-sunken nd-scroll` box that scrolls, with the credits list
   box's font and edge, lined up with it; the "Petz 5 Original" frame must
   enclose the credits list and no other control. Its two links (hand
   pointer, in the Tab order) must open their address in a new tab without an
   opener, one by a click and one by Enter, with the dialog still open. The
   layout check allows for the box's height. It clicks a row
   (`LBN_SELCHANGE`, which the procedure ignores) and OK, and the world must
   tick again. With Ctrl and Shift held, About must show "Version:  " and
   Shell `+555` (the build's own version text, "4.00.00g4" in the shipped
   game), still with the box.
2. **About Area in the Adoption Center.** Dialog 190 must show string 703 in
   the read-only text, "Information about the Adoption Center Area." and the
   painted area icon (more than 4 colours in static `0x4be`), with the world
   still. OK closes it.
3. **About Area in the Family Room.** After Go To, the text must be strings
   733 to 735 and the label must name the Family Room.
4. **Help.** Help > Help... must open the Help Topics dialog by itself (no
   topic window) on its Contents tab, while the world keeps ticking and no
   modal is raised. The Contents rows shown must be "Petz Reframed", the
   titles of the port's pages in the order of `web/content/help/contents.json`,
   "Petz 5 Original" and the seven original books. Both windows must be
   classic windows with classic close buttons. The dialog must be captioned
   "Help Topics: Petz 5 Help System", with the Contents, Index and Find tabs,
   Display, a disabled Print... and Cancel, and loaded 16-pixel tree icons.
   The first port page must use the heading and text fonts of the default
   topic (opened from Getting Started), show loaded bullet pictures and a
   note, disable `<<`, go to the second page with `>>` and back with `<<`, and
   the Index must find it under its title. Its title band (shown, background,
   title font) and its note (font, magenta colour, paragraph indent and
   spacing) must equal those of the original Petz Door topic. The check then
   runs these steps:
   - It opens the Menu Bar topic from its book, follows the Web Menu jump
     into the middle of Options Menu (the body must scroll), goes Back,
     presses `>>` (the browse sequence's next topic), finds "About" on the
     Index tab and presses Display.
   - **Find.** Help Topics must come back on the Index tab, the one used
     last. On the Find tab the status line must read "N Topics Found", where
     N is every titled topic plus the port's pages, and "All words, Begin,
     Auto, Pause". Typing "catnip" must list only words beginning with
     "catnip", all highlighted, and exactly the topics whose text has such a
     word (worked out from the converted help in Python). "reframed" must find
     the first port page. A found topic must open with Display.
   - **Print.** `window.print` is replaced by a recorder. The Options menu
     must list Annotate..., Copy, Print Topic..., Font, Keep Help on Top and
     Use System Colors, with only Print Topic... enabled. Print Topic...
     must call print once with the shown topic. Under the print medium
     (`emulate_media('print')`), the print area must be displayed with that
     topic in the topic window's heading font, and every other child of
     `body` must be hidden. After `afterprint` the flag must be cleared and
     the page must print normally again, and on screen the print area must
     stay hidden. Selecting the Getting Started book and pressing Print...
     must print its topics in contents order, each after the first starting
     a new page (`break-before: page`).
   - The help must close. Help... again must show the Help Topics dialog
     alone on the Find tab (the tab used last), and Cancel must end the help.
5. **How To Order.** Page 2000 must open with the world still; OK closes it.
6. **Startup Screens.** It presses each page's Next (else Play, else OK) until
   no page is left; there must be at least two pages and no modal afterwards.
   The Welcome page (2006) must show the paragraphs of
   `web/content/intro-page-1.md` and the changelog's version line in its text
   area, and its own text Statics blank, never the original text.

Every dialog it opens (129, 190, 2000 and 2006) must also pass the
classic layout check (see [Classic dialog layout](#classic-dialog-layout)).

The recorded run of the full native-action check passed in both runtimes with
the editable menu, including How To Order, Startup Screens and Family Room
About. About listed 143 rows, from "We thank all real pets everywhere and the
team members of previous Petz" to "This is dedicated, once again, to all you
Petz fans!". About Area painted 25 colours in the Adoption Center and 26 in the
Family Room. The help viewer's jump scrolled the Options Menu body by 2,402
pixels, `>>` from Menu Bar led to File Menu, and the Index's "About" opened
Help Menu. Startup Screens showed 2006 "Welcome to Petz 5", 2007 "Dogz 5 and
Catz 5 are Great Gifts!" and 2000 "How To Order": that run was made while the
port still showed the gift page. The world held still in every dialog and
ticked while the help window was open.

The port now leaves the gift page out of Startup Screens
([Help > Startup Screens](../interface/help-and-profile.md#how-to-order-and-startup-screens)).
The check serves no hidden or disabled keys, so How To Order stays in the list:
step 6 walks 2006 and 2000, and it requires at least two pages and no modal
afterwards. No run of the check with this list is recorded.

Component coverage: `tests/petz/native-about-dialogs.test.mjs`,
`tests/petz/native-application-menu-command.test.mjs` (the five arms),
`tests/petz/browser-windows-shell-help.test.mjs` (the `WinHelpA` hand-off) and the
byte evidence in `tests/petz/test_native_help_menu.py`.

`tests/petz/browser-help-find.test.mjs` checks the Find word list and search (see
[Help menu](../interface/help-and-profile.md#help-menu)):

```powershell
node --test tests/petz/browser-help-find.test.mjs
```

## Intro pages

`tests/petz/check_browser_intro_pages.py` (`--runtime main` or the default worker)
serves the production page from its own server on a free port. It loads the
page four times and presses Run. The Welcome page (2006) is the only opening
page, as the port leaves out the gift page (2007): its Next must be disabled,
Play must close it, and no gift page may follow, even with an edited
`intro-page-2.md`. Page 3 (2000) is opened from 2006's How to Order where it is
available. Test files and images are given to the page through a browser route,
and the files in `web/content` are not changed. The original texts come from the
templates in `PETZ_GAME_DIR`.

1. **Edited.** All three page files hold test text: a caption with `&`, a
   paragraph wrapped over two lines and a fourth paragraph on page 1, a quoted
   title on page 2 and a `\` line break on page 3. Page 1 has a 120 × 60 red
   image and page 2 a 1000 × 200 blue one. Pages 1 and 3 must show their edited
   captions (title bar and accessible name). Page 3 shows its paragraphs in its
   text Statics, top to bottom, and the Welcome page all four of its paragraphs
   in its text area, above the version line, with its own Statics blank. The red
   picture must keep its size in the middle of the picture control. The edited
   gift page is not shown.
2. **Blank and missing.** Pages 1 and 3 answer 404, and page 2 has a blank
   title, no paragraphs and an image that answers 404, with
   `PETZ_UI_DISABLED=intro.how_to_order`. The Welcome page must show its
   original caption and picture, its texts blank, with its version line and no
   paragraphs. How to Order must be visible but disabled, and a click must open
   nothing. The check collects the console's warnings about the page files but
   requires none.
3. **Shipped.** With the files as they are and no keys, the Welcome page and
   page 3 must show their files' captions and paragraphs, else the original.
   Page 3 must equal the original order page.
4. **Hidden.** The shipped files with `PETZ_UI_HIDDEN=intro.how_to_order`: How
   to Order must be hidden on the Welcome page, and a script click must open
   nothing.

Every page shown must also pass the classic layout check and show no Help
button, and the Welcome page must have Play for Done. The unit tests are in
`tests/petz/browser-intro-pages.test.mjs` and `tests/petz/test_runtime_config.py`.

**Welcome page.** `tests/petz/browser-intro-pages.test.mjs` (15 tests;
not in the CI's Node list): Help (control 9) created hidden and disabled on a
Welcome-like and an order-like template without any key, and nothing changed
without it; Play for control 10002 of the Intro dialogs before and during
`WM_INITDIALOG` and every other label left to the other labels; `intro.play` and
`action.discord` ("Discord") in the catalog; `changelog.json` parsed to its
newest entry (trimmed, empty change lines dropped), thirteen malformed files
refused, the shipped file's oldest entry, 1.0, and a 404, a 500, a
network failure, text that is not JSON and a malformed entry each giving no
version line and one console warning, all fetched `no-store`; the Welcome
page's texts blank with a file of a title only and with no file; the Welcome
extension: the Discord link (`nd-push`, new tab, no opener) at Help's rectangle
and in the Tab order, the text area from below the picture to above the
buttons with the paragraphs, `VERSION 1.1 - ...` and the change lines in a
scrolling list, no version line without a changelog, nothing without Help's
place. `tests.petz.test_server` fetches `/content/changelog.json` (JSON, `no-store`);
`tests.shared.test_game_build_artifact` refuses a tree without it.

In headless Edge (a one-off look with screenshots, not a tracked check):
with the live deployment's keys (`PETZ_UI_HIDDEN=intro.next,intro.how_to_order`) on
the main thread and in the worker, Previous (disabled), Play (default) and
Discord (75 × 23 like them, in Help's place) in the bottom row, the version line
and two change lines, Discord opening the invitation in a new tab without an
opener, the console silent; on a 390 × 844 phone in both runtimes one column
with the lines at 16 pixels and Previous, Play and then Discord as 44-pixel
targets; with the default keys Next, Previous, Play, Discord and How to Order
side by side. `tests/petz/check_browser_intro_next.py`, `check_browser_intro_pages.py`
and `check_browser_native_help_menu.py` follow the page: Play for Done, no Help,
the Discord button in the button row, and the Welcome page's text area.
`check_browser_intro_next.py` passes on the worker (274 s) and the main thread
(146 s): the default keys, the phone (the text area at 16 pixels, Discord after
Play, opened by touch), `intro.next` disabled and hidden, and Play starting the
game; 

**Welcome page, second batch.** A Files button, the logo two
thirds as large, the whole history in a box with the dialog's classic scroll bar,
MAJOR.MINOR.PATCH versions, then Play, Files, Discord in that order and the Local Files
window above the dialog. `tests/petz/browser-intro-pages.test.mjs`: nine bad
versions and five malformed entries each left out with one warning and the rest kept,
ordered by version whatever the file's order (1.10.2, 1.2.0, 0.10.0, 0.9.12), headings
with the date or "(Unreleased)"; the shipped file by its rules, not its lines (it parses
with nothing left out, versions fall by number and dates fall in its order, only the top
entry may be unreleased, the 1.0.0 entry has the first release's date), so it passes as the history grows;
the Welcome logo's control two thirds as large with its top and centre kept, only on the
Welcome page with an image line; the extension with those keys (Files in Help's
place, Discord in How to Order's), with the default keys (six buttons sharing the row,
apart and inside it), Files greyed or left out by the keys of File > File Manager...,
Files opening Local Files through the page, the box (`nd-scroll`, `overflow-y: scroll`,
focusable, `touch-action: pan-y`) holding all 40 entries of a fixture at its own size.

`tests/petz/check_browser_intro_next.py` now also launches Edge without hiding scroll bars
(headless Chromium hides them by default) and checks: every button of the row inside the
dialog and in its order (Next, Previous, Play, Files, Discord, How to Order); the logo's
control 85 dialog units high (138 pixels) with the box starting 8 pixels below it; the
box's scroll bar taking 16 pixels; Files opening Local Files over the Welcome page on the
desktop, on the phone by touch and with those keys, where what lies at the
window's centre (over the dialog) is the window's, a folder of it can be chosen, its
close box works and the Welcome page is on top again, then Play starts the game; and, with a
40-entry changelog given through a browser route, the box holding every entry newest
first, keeping its place above the buttons and scrolling by the wheel, the bar's down
arrow (held a moment), dragging its thumb and the keyboard (PageDown in the focused box)
on the desktop, and by a finger drawn up it (touch events through `Input.dispatchTouchEvent`) on
the phone, the dialog inside the screen. The window lay under the dialog at first (the port
rule that puts port windows under the game's modal dialogs, z-index 99): a window the
dialog itself opens is now marked `data-port-owned` and stays above it
(`web/petz/browser-port-window-stacking.js`). Both runtimes pass (worker 186 s, main thread
173 s). With the history merged into the real file (24 entries) the page's box
holds every entry and scrolls: 2,589 pixels of content in 194 on the desktop, 7,664 in 450
on a 390 × 844 phone, the dialog unchanged.
Also passing on the worker: `check_browser_intro_pages.py` (its classic layout check now
allows the Welcome page's port layout, `WELCOME_LAYOUT`: the smaller logo control and the
row the buttons share; the 120 × 60 test picture keeps its size in the middle of the
275 × 138 logo area) and `check_browser_panel_under_dialog.py` (a window opened from the
menu still lies under the game's dialogs).

**Welcome page, third batch.** Local Files opened from the Welcome page listed
nothing ("This folder is empty.", "Yours: 0 files" and "The game could not be asked what it is
using."): while the Intro pages were up the page told the window a game was running but gave it
no game side (`game()` answered only in the `playing` phase), so it had no pets or playscenes and
said the game was out of reach. The game is already there while the Intro pages are up, so the
window now has its side in the `initializing` phase too (`web/petz/native-application-page.js`); the
game's own Local Files handlers refuse what would change it while a dialog is up (`busy`). A
larger page: the Welcome page about 200 pixels wider and 180 taller than its template
(`INTRO_WELCOME_EXTRA_WIDTH` and `INTRO_WELCOME_EXTRA_HEIGHT`, 134 by 111 dialog units), the box
16 pixels in from the client's sides, from just below the logo to 8 pixels above the row, and
the row centred, evenly apart. `tests/petz/browser-intro-pages.test.mjs`: the grown
template (its size, every control right by half the extra width, the buttons down by the extra
height, the logo centred, the template itself unchanged, the other pages not grown), the box
over a 708-pixel client (16, 172, 676 by 194) and the row centred with the template's 15-pixel
gap (four buttons from 182, six from 92, three without Files from 227), the gap smaller in the
template's own 507 pixels. `tests/petz/check_browser_intro_next.py` now stores a pet (made by
`tests/test_rehoming.build_pet`, named by the role `adopted` of `tests/petz/test-pets.js`) and a song
in Local Files before Run, on the desktop and on the phone, and checks that Files on the Welcome page
lists them (Petz: "<the pet's name> the Mixed Breed Cat 44 KB In the Case"; Music: "Tune.wav Song 1 KB Yours"; the usage line "Yours: 1 file, ..."
without the out-of-reach sentence); on the desktop the page 714 by 617, inside the game area and
centred on the game's client, the box 16 pixels in from the client's sides and 8 above the row,
the six buttons centred and evenly apart; on the phone the box 8 pixels above the first row of
buttons. Both runtimes pass (worker 187 s, main thread 160 s); The classic layout checks of `check_browser_intro_pages.py`
and `check_browser_native_help_menu.py` take the Welcome page as resized (`WELCOME_LAYOUT = True`:
its outer size and control rectangles are the port's).

**Discord delivery receipts.** The final production-build job uses
confirmed Discord message IDs instead of inferring delivery from workflow success.
Receipt artifacts carry the exact delivered entries forward, including partial
successes. Initial publication sends the full existing history. Focused fake-network
tests cover backfill, reruns, same-day additions, partial-failure recovery, missing
secrets, expired/deleted/corrupt receipts, PR and other-workflow rejection, archive
bounds, token handling on redirects, and the final-job conditions. Thirty focused Python tests passed across the publisher, dated changelog and
asset-free CI import checks. No Discord message or hosted workflow was triggered
during local verification. Current behavior
and retention limits are in [CI](../../setup/ci.md#changelog-on-discord).

**Partial-clone changelog gate.**
`tests.shared.test_changelog.ChangelogTests.test_gate_reads_commit_message_with_blobs_missing_and_remote_unavailable`
creates two tiny fixture commits, with a modified browser file and a deleted/added
history file pair. A `blob:none`, no-checkout clone retains commit/tree metadata
while omitting file content. Its remote is then pointed at an unavailable local
path. The former `git show -s --format=%B` call fails trying to fetch a promised
blob during rename detection. Reading the raw commit with `git cat-file commit`
passes both push and PR events, including the internal-only trailer, with no fetch
in the Git trace and no change to the missing-object inventory. All 10 tests in
`tests.shared.test_changelog` passed under Git 2.56.0.windows.4. No game assets, project
copy, external network or browser workload is involved; hosted confirmation is
still required.

**Dated player changelog.** `web/content/changelog/YYYY-MM-DD-pr-<number>.json`
files (alongside existing `YYYY-MM-DD.json` history) replace the earlier pending
and versioned aggregate files. The live HTTP endpoint combines dated entries
without writing files. Focused tests passed across `tests.shared.test_changelog`,
`tests.shared.test_publish_changelog_discord`, `tests.shared.test_game_build_artifact`,
`deploy.test_browser` and `tests/petz/browser-intro-pages.test.mjs`.
The checks cover invalid dates and JSON, duplicates, missing notes in push/PR diffs,
live endpoint edits without a restart, fail-closed malformed history, required
artifact inputs, same-day Discord additions, legacy announcement receipts, retries,
and date headings and scrolling in the Welcome component. GitHub and Discord are
mocked; the HTTP test uses tiny temporary files and the production handler, without
original assets or a browser. No hosted Docker or actual browser acceptance result
is established by these checks. Authoring and workflow behavior are described in
[CI](../../setup/ci.md#dated-player-changelog).

**Typed changelog lines and the Discord announcement.** Each change
line is `{"type", "message"}` (`add`, `fix`, `tweak`, `remove`), and what a published image shows is posted to Discord
([CI](../../setup/ci.md#changelog-on-discord)).
`tests/shared/test_publish_changelog_discord.py` (14 tests, with a fake of GitHub's REST API and of
the webhook; nothing leaves the machine): the marks and types are the Welcome page's (read
from `web/petz/browser-intro-pages.js`); a version's card (title, link only with
`GAME_PUBLIC_URL`, summary, marked lines, no description when there is nothing to say,
mentions off, no text or flags of its own); 40 lines of 1,000 characters, a third of them
astral, split into cards of at most 4,096 UTF-16 units with every line once and in order,
and 25 versions packed ten cards to a message, every message within 6,000; the versions
chosen (newer than the last post by number, oldest first; one that main lacks, or holds with
other lines, not posted); the last run that posted (runs by number; jobs of every attempt;
only the post step of the announce job counts, a skipped one does not, an earlier attempt of
the same run does); a run posting what its image shows; two quick pushes not posting from
the first run; nothing new and no webhook letting the post step succeed with no request;
with no earlier post, only the run's own release; a dry run printing the messages, asking
the webhook with one GET (its name and channel, never its token), saying that a version still
pending on the commit is posted by its push run, and naming a 404; an address in its GitHub
or Slack form, another host, a bad game address, a refusing API and a missing token, each
named; posting one POST per message with `?wait=true`, a 429 sent again after its
`retry_after` (2.5 s from the body; 400 s from the header, cut to 30 s), five 429s failing
after four waits, a 404 with its hint, a 400 with Discord's field errors, a network failure
named by its kind only; in no case does the webhook's address or token appear in the output.
`tests/petz/browser-intro-pages.test.mjs` (17 tests, one new): typed lines read and trimmed, plain
strings as tweaks, an entry with an unknown type, a line without a message, a message that is
not text, a null or an array line left out with one warning; every shipped line typed; each
line on the page a mark span in a 1.5 em column (inline-block, its own text indent 0) and a
words span, the row hanging by 1.5 em, its type in `data-intro-change-type`.
`tests/petz/check_browser_intro_next.py` now reads every change line of the box (type, mark,
words, where the words start): the shipped changelog's lines with their own types and marks,
the words starting at the mark column's edge within a pixel, and the 40-entry fixture's
plain-string lines as tweaks on the desktop and the phone. Both runtimes pass (Edge, headless,
no GPU): 144 shipped lines shown (90 add, 27 fix, 26 tweak, 1 remove), the fixture's 120
lines as tweaks, everything else the check asserts as before; A look at the box at twice the size, on the
desktop and the phone: the marks drawn in colour by the system's emoji font (Segoe UI Emoji
on Windows 11), the 13-pixel rows of the desktop unchanged, a wrapped line going on under
the words; emoji were kept rather than drawn icons. Other systems' emoji fonts were not
looked at. The proof of the CI lists that took `tests.shared.test_publish_changelog_discord` is in
[CI](../../setup/ci.md#what-the-two-lists-hold).

## Classic dialog layout

`tests/petz/native_dialog_geometry.py` checks a shown dialog against its original
template, read from the installation in `PETZ_GAME_DIR` (Intro Retail.dll for
2000 to 2009, else Petz 5.exe). Without `PETZ_GAME_DIR` it reports itself
skipped. It requires:

- the window size: the template converted with the 6×13 base units, plus the
  3-pixel frame, the 19-pixel caption for `WS_CAPTION` and 2 pixels per side
  for `WS_EX_CLIENTEDGE`;
- the client area at those insets and the classic face colour;
- a close button (16×14, 2 pixels inside the caption's corner) exactly when
  the template has `WS_SYSMENU`, and a caption exactly with `WS_CAPTION`;
- every control at its converted template rectangle (a ListBox without
  `LBS_NOINTEGRALHEIGHT` may be shorter by whole rows), and every shown
  control inside the client area;
- push-button labels and check-box labels fully visible, and push buttons
  with square 3D edges.

Dialogs whose `WM_INITDIALOG` resizes them and moves their controls (176 and
177) pass `placed_by_procedure=True`. They keep the client, containment and
label checks but not the template size and positions.
`check_dialog_geometry` takes `banner`, the height of a port box between the
caption and the client area (the About box); the window must be that much
taller and the client that much lower.

The checks call it as follows:

- Help menu: 129, 190, 2000 and 2006;
- adoption flow: 163 and 164;
- slot message: 176;
- Care Alert: 177;
- Options: 128.

The last runs, after the classic presentation, passed in both runtimes:

- Help menu, adoption flow, slot message, Care Alert and Options, each in the
  worker and main runtimes;
- `check_browser_intro_dialog.py` and `check_browser_native_error_dialog.py`.

`check_browser_native_error_dialog.py` expects two automatic frames while the
Retry/Cancel MessageBox is up: ErrorMessage `401380` (`sub esp,0x14`, its 20-byte
notice) and its callee `401000` (`sub esp,0xb00`), 0xb14 bytes in all. The
20-byte frame had been added to `native-error-message.js`, and
`native-error-message.test.mjs` already expected two frames. The browser check
still expected one frame of 0xb00 bytes, so its expectation was stale; it was not
a regression. It passes again.

The pledge (164) measured 571×454, the size its own procedure sets. The Care
Alert with three pets measured 566×343 after its procedure closed up the
rows.
`tests/petz/test_native_help_resources.py` converts the original Petz5.hlp and
Petz5.cnt and checks the result, with synthetic checks of the compressed
integers and the context hash. `tests/petz/native-application-ui-resources.test.mjs`
and `tests/petz/test_native_application_ui_resources.py` cover UI bundle v10
(including About dialogs 129/190, runaway dialog 180, birth dialog 188 with
background bitmap 510, Growing Up dialogs 186/187, Editor pages 252–272 and
menu 206) and v1–v9 compatibility. The 40 original resource records total
1,091,458 payload bytes; dialog 273 is absent in the original executable. See
[Help menu](../interface/help-and-profile.md#help-menu).

The adoption menu browser check opens Pick a Pet through actual native input
and verifies all 30 eligible breeds. At a 2540×1253 browser viewport, the
popup stays inside the 1024×768 game frame, rows remain full-height, and real
wheel scrolling exposes every entry. The test clicks the final entry, Tabby
(command 3029), through hit-tested screen coordinates and continues for at
least 20 updates with no error or retained automatic frame. Main and worker
runtimes pass:

```powershell
python -m tests.petz.check_browser_native_adoption_menu --runtime main
python -m tests.petz.check_browser_native_adoption_menu --runtime worker
```

Popup and neighboring menu tests
retain native command/cancellation ordering.

## Petz Profile

- `tests/petz/native-application-profile-command.test.mjs` exercises the actual
  profile task through application WM_COMMAND IDs 28000–28999: roster indices
  0, 1 and 999; suspended caller frame and modal ownership; completion; empty
  roster, out-of-range index and already-modal no-ops; and adjacent unhandled
  commands. `tests/petz/test_native_oberon_pick_area.py` pins the original command
  range, subtraction, call and handled return at `4046cd`.
- `tests/petz/check_browser_application_profile_command.py --runtime worker|main
  --out <new-directory>` imports the original saved male cat into an isolated
  profile and posts application-owned WM_COMMAND 28000 through the real message
  queue. Both runtimes show male cat's dialog 183 with one retained 0x58-byte
  caller frame; Cancel releases it and permits 20 more updates. Command 28001
  is a no-op for the one-row roster. Import-session and final Close release
  all tracked owners. Passed on both runtimes. This is
  a controlled message-boundary test, not evidence of a public menu producer
  or spontaneous gameplay.
- `tests/petz/test_native_petz_profile.py` pins `415650`, `4140d0`, `413f70`,
  `4e5050`, the PetzInfo age and breed helpers, `40dbf0`/`40d7d0`/`40da10`,
  the button bodies `40fc30`, `40ce00`, `40def0`, `40dda0`, `4e4ff0`,
  `4c5980`, `412e50`, `413000`, `4db3b0`, `4d70a0`, `40d370`, `413dc0`,
  `4137b0`, `4135b0`, `413260`, `413430`, `413240` and `407aa0` (with the Family
  Tree class, styles, jump tables, constants, string 1b5b and bitmap 509), their
  call sites in `4140d0`, dialog templates 160, 161, 162, 167
  and 183 and the Petz Info, Return, Copy, Family Tree and import strings.
- `tests/petz/native-petz-profile-original.test.mjs` reads the five test pets, built through the port's adoption
  (a male and two female cats, a male and a female dog; each pet's roster row gets its own ID, as the loader
  re-IDs a taken one; a known match ID and a female cat's mini-game results are written into PetzInfo, as Cheat
  Options' Set results writes them) through the native
  PetzInfo reader and checks every Petz Info value, the comment flow,
  Spay/Neuter, Rename of the female dog (Cancel, then OK: the old file deleted
  and the new save read back), Restore Original Colors, Return (No on either
  dialog, error 0x49 for a pet in the room, then the male dog through two
  taken numbered names, the roster erase and the Case re-index), Pick A Pet's
  rows, the import confirmation (texts, every radio choice and the rand()
  boundary), the Family Tree menu for 1, 3 and 12 generations, Copy (Cancel,
  a copy elsewhere, the same file, a copy into Adopted Petz refused at the
  warning) and a generations row opening the Family Tree window and
  WM_DESTROY ending its loop. Run it with
  `--test-name-pattern="Petz Profile"`.
- `tests/petz/browser-native-pet-persistence.test.mjs` covers the `save-file` and
  `file-copy` intents and `fileBytes`. Its authored Petz Profile Return check
  opens a loaded profile and confirms both native dialogs. Cancelling the
  second keeps the adopted row and file. With both existing Returned Petz
  names occupied, the browser persistence driver requests the third filename.
  Until the move commits, the old file, roster and companion's Case slot stay
  intact. Commit moves the original bytes, erases the row and reindexes the
  slot. A fresh native roster scan sees only the companion and the Returned
  Petz files retain their exact bytes. The focused test passed with authored
  saves, a virtual filesystem and a controllable storage commit.
  The authored comment check selects two Pick A Pet rows in one dialog and
  verifies that each draft redisplays for its own pet. Cancel discards both.
  OK keeps two distinct multiline comments in memory, and Save Petz writes
  each comment through the native save coordinator and browser persistence
  driver. A fresh roster and profile display both comments for their original
  pets. The fixture supplies dialog controls and a virtual filesystem. The
  installed browser check below still exercises the rendered controls.
  The authored Rename check drives Cancel and OK in the native naming dialog.
  It opens a legacy 240-byte filename through the browser's saved-pet reader.
  The dialog rejects a newly entered 235-byte name before changing the roster
  or starting a write. Cancelling there keeps the existing file byte-for-byte.
  An injected quota error followed by cancelling the retry restores the profile's old identity
  fields and releases the directory monitor. A fresh roster still reads the
  original file. A successful replacement trims the entered name and updates
  the owner. The new save keeps its ID, ancestry GUID and multiline comment,
  and the companion's file stays intact. The fixture uses authored saves and an
  in-memory store.
  The authored long-label check passed through both native menu entry points
  and the browser menu's copied data. Two distinct labels share their first
  255 bytes while preserving the rest of each label and their original item
  IDs, icons and flags. Selecting each Profile row by ID displays that pet's
  own title, complete breed and comment.
  `tests/petz/browser-native-popup-platform.test.mjs` requires Escape to stop
  at the popup.
- `tests/petz/check_browser_petz_profile.py [--runtime main]` imports the male
  cat, the female cat and the female dog, built through the port's adoption
  (`tests/petz/built_pets.py`; two of them share an ID, which the game
  replaces when it loads them, so the check reads each ID from the page by
  name), presses the male cat's Case species
  icon, checks the dialog, types a two-line comment, presses OK, saves,
  reloads, reopens and requires the comment; Spay/Neuter's No leaves him
  unchanged; Restore Original Colors runs; Pick A Pet lists the pets and
  re-shows him; Family Tree shows only the grayed "No Family History" and
  Escape closes just the menu; Rename by keyboard replaces his stored file;
  Copy downloads the exact stored bytes and shows the success message; Return
  refuses him with error 0x49 because he waits at the Petz door, then returns a
  female chosen through Pick A Pet that stays in the Case: her file moves to
  Returned Petz, she leaves the roster, and a reload keeps her returned. Both
  runtimes.
- `tests/petz/check_browser_petz_ii_confirmation.py [--runtime main]` imports copies
  of the built male cat and female cat (`tests/petz/built_pets.py`) whose LoadInfo +314 carries the Petz II
  sex mark 0xc00 (the page imports only current-format files). Choosing the male
  cat in the Case menu opens dialog 167 while his admission waits; Female and
  OK admit him as female. His profile's Pick A Pet row for the female cat opens
  dialog 167 over the profile, which still shows him; Male and OK re-show the
  profile for her as male. Each answer reverses the saved sex so the PetzInfo
  and AncestryInfo stores show. Both runtimes.
- `tests/petz/native-case-pet-admission.test.mjs` requires the admission to suspend
  at dialog 167 with nothing after it run, and the synchronous admission to fail
  there; `tests/petz/browser-native-popup-platform.test.mjs` requires EndMenu's final
  messages to reach `sendFinalMessage` after cleanup;
  `tests/petz/test_native_application_popup.py` pins EndMenu's tail and
  `tests/petz/test_native_case_pet_admission.py` the `4e397d` call.
- Case initialization failure now dispatches the captured canonical breed's
  deleting virtual instead of recognizing only B+W Shorthair and Scottie.
  `tests/petz/native-case-pet-admission.test.mjs` and
  `tests/petz/native-breed-deletion.test.mjs` cover Pig, Bunny and Sheepdog's
  displaced reference heads, owned films, and ordinary Cat/Dog cleanup.
  A suspended save completes before the original admission error is rethrown;
  a distinct native cleanup error propagates instead, with the outer automatic
  frame released. Unknown base tables still require their explicit dispatch.
  The saved-world fixture uses the same concrete deleting task and preserves
  its write/commit loop. Original PE assertions pin the `4e3b97` catch, including captured
  slot 0 with flags 1 before classification of errors 6/70, and the concrete
  breed deleting wrappers. This is component failure/ownership coverage,
  not accepted Pig rooting gameplay or a new browser shutdown claim.
  The saved-world fixture also verifies exact retained descriptor ownership
  until final world teardown. Its failed-admission heap check permits only the
  original deferred-unload queue's first capacity growth: the old zero-byte
  backing is freed, the new backing is exactly four bytes with capacity one
  and count zero, and every other heap counter remains equal. Further
  tests reject unrelated allocations, retained old backing, pending entries
  and unsupported capacity changes. A run of this fixture with an original Pig completed retirement,
  clean-up after an injected failure, retry and final descriptor and module clean-up, but did not reach
  Rooting: its observer saw a queue-operation entry before any Rooting plan row or movement. That provides
  no acceptance of Pig rooting in play.
- `tests/petz/native-petz-family-tree.test.mjs` checks the Family Tree window against
  `413dc0`/`4137b0`/`4135b0`/`413260`/`413430`: WM_CREATE measurements, WM_SIZE
  scroll bars, the full WM_PAINT GDI order and coordinates for a pet, its
  roster mother and a father outside the roster, culling, scrolling and
  clamping, the class and window, the loop's end after WM_CLOSE, WM_DESTROY or
  the catch, and the surface line footprints measured with Windows GDI.
- `tests/petz/check_browser_petz_family_tree.py [--runtime main]` imports the male
  cat, built through the port's adoption (`tests/petz/built_pets.py`), and the native family save (the built
  female cat with his kittens, the first named by `newborn_names()`),
  opens the profile from the Case, picks the first kitten, chooses "2
  Generations" and checks the window (title, extents, pictures of both parents),
  a 3-pixel scroll, Family Tree bringing it forward, × hiding it and ending its
  loop, and the profile's Cancel destroying a second one. Both runtimes;
  the scroll arrow is pressed with the real pointer (up when the tree opens
  scrolled 3 or more: the first WM_SIZE scrolls a taller tree to half its hidden
  height, 5 for the built family). An arrow press dispatched as an event is not
  the primary pointer and the bar ignores it, so with the built family, whose
  tree is taller than the window, the scroll step failed until the check used a
  real click;
- The Rename stage of `check_browser_petz_profile.py` polls the store until the
  new file is committed and the old one is gone.

## Sound category levels

`tests/petz/browser-sound-options.test.mjs` checks independent category gains,
master/mute interaction, live changes, version-1 preference migration,
version-2 reload, failed storage writes and disposal in main and remote audio
contexts. `tests/petz/browser-sound-routing.test.mjs` checks path classification,
mini-game mixer precedence, cached replay with a mutated shared name,
active buffer rerouting and seeking without changing native pan or pitch.
The native mixer suite checks that cold-buffer routing receives the current
owner before the original cache metadata is updated.

`python -m tests.petz.check_browser_sound_options` renders 40 real
OfflineAudioContext cases: six categories in main/remote contexts at a partial
level, zero level and master mute, plus the four master-only reference cases.
The expected PCM includes native centibel volume and stereo pan multiplied by
the selected category and master levels. Other category levels do not change
the selected signal; all native audio interfaces retire. 

`tests/petz/test_native_minigame_sound_category.py` verifies the original dedicated
XSound receiver, playback virtual and all 43 mini-game WAV paths.
`tests/petz/test_browser_sound_routing.py` verifies the other original category
paths and named music selection. These establish output classification, not
completion of the mini-game runtime.

`python -m tests.petz.check_browser_options_panels --runtime main` and
`--runtime worker` verify all seven sliders through real menu and keyboard
input, percentage readouts, Cancel, actual gain values, General Options
synchronization and saved settings after native Close and a fresh page.
Each category is assigned a distinct level; reopened controls retain those
values. Both runtimes also pass the neighboring Debug pause/step/resume checks
and close with zero tracked native owners.

### Room boundary and hitbox overlay

The component checks in
[browser-debug-geometry.test.mjs](../../../tests/petz/browser-debug-geometry.test.mjs)
exercise live region, ledge, shelf-cell and interaction bounds, Kitchen cabinet
doors and shelf cells, enabled Toy Case toolbar buttons and scroll knob,
clickable windows, fireplace switches, sinks, doors, and draw bounds for mice,
the widescreen coordinate offset, the floor horizon, and the toggle's read-only
lifecycle.
They also cover capturing the displayed surface origin across immediate
toggles and ignoring unrelated bitmap writes.
[browser-debug-geometry-surface.test.mjs](../../../tests/petz/browser-debug-geometry-surface.test.mjs)
compares overlay bounds with pixels written through the actual surface fill,
screen blit and display hook, including Classic, widescreen and partial copies.
This covers the [offscreen-margin defect](../interface/bugs/port/debug-room-geometry-offset.md).
[browser-debug-geometry-frames.test.mjs](../../../tests/petz/browser-debug-geometry-frames.test.mjs)
checks the separate canvas, frame snapshots, scaling, stale clearing records,
visible-viewport label anchoring for partially off-screen regions, spherical
hit-ball circles and worker serialization. Its [label-overlap regressions](../interface/bugs/port/debug-room-labels-overlap.md)
check that nearby rectangle and polygon labels remain separated, avoid the
legend and viewport edges, and retain connector lines to unchanged geometry.
They also cover stable placement, scaled text, long-label ellipses and hidden
label counts in crowded views. An isolated Chromium component inspection uses
the served overlay renderer with actual canvas text measurement. Shared-corner,
reduced-size and crowded-view captures show separated labels and a clear legend.
It loads no game simulation. The existing Debug controller and options-panel checks
cover toggling while paused, busy-state gating and recovery from a rejected
change. Browser gameplay acceptance for this overlay has not been run.

### Sound Options and Debug Options panels

`python -m tests.petz.check_browser_options_panels --runtime main` and `--runtime worker` drive both panels with
real menu and control input.

- **Sound Options.** The panel shows the volumes and Mute, not the original Sound Effects options: live changes
  send only the volumes and Mute, and the native bytes `+3ec`, `+3ed` and `+3ee` keep their stored values, also
  after a General Options OK (whose hidden boxes write them back). There is no Apply and no Close button: an edit
  changes the live output at once, Escape and the title-bar X keep it, and Cancel restores the settings the panel
  opened with. The check changes the master level with a real wheel step from 100 to 99, changes a category gain,
  Mute and the background mute, and requires exact restoration by Cancel and that Escape keeps the edits (the
  title-bar X shares Escape's handler). Preference and gain predicates wait for the asynchronous preview writes; the controls stay responsive
  while those settle.
- **Mute when the game is in the background** starts off: a window blur changes nothing. Switched on, it is stored
  at once as `true`; then a blur sets the page's output stage to 0 and focus restores 1, a hidden
  `visibilityState` sets 0 and visible restores 1, while the master gain, category gains, settings and native
  flags are unchanged. The choice survives closing and reloading the game.
- **Debug Options.** Pause holds the tick, one step advances the game tick by exactly one and the game stays
  paused, resume continues; this is checked in a scene without a dialog and is not a promise to pass native dialog
  or pause gates. The diagnostics copy has its fallback, and the panel has no Presentation FPS setting. The
  disabled Windows-startup checkbox is checked as well.
- The levels kept survive the native Close and a relaunch in the same profile (volume, mute and the native sound
  flags as stored), and the Close leaves no heap, stack, audio, watcher, window, display, graphics or message
  owner.

Unit coverage: `tests/petz/browser-sound-options.test.mjs` (the background mute stage),
`tests/petz/browser-options-panels.test.mjs` (immediate changes, queued writes, rollback and reopen order, preview
failures, disabled and hidden keys) and `tests/petz/browser-game-reset.test.mjs` (the key is cleared).

## Cleanup confirmation message-box input

`python -m tests.petz.check_browser_native_error_dialog` covers 19 offline Edge
input cases. The OK/Cancel message box returns 1 for OK and 2 for Cancel,
Escape or the caption close button. With the second-button default flag, Cancel
receives initial focus and Enter returns 2; moving focus to OK makes Enter
return 1. Default-button styling follows focus. Existing OK, Yes/No and
Retry/Cancel outcomes remain covered, including ignored Escape on Yes/No.
Every response restores prior focus, with zero native heap allocations and
stack frames and no post-load network requests.

This lightweight fixture validates modal input and response codes; it does
not itself establish room cleanup or persistence on the full game page.

## General autosave controls and global host override

`python -m tests.petz.check_browser_native_general_hosts_options --runtime worker|main --out <new folder>` opens the
real General and Hosts Options from the application menu, with no imported or admitted pets.

- General previews turning automatic saving off and selecting two minutes; Cancel restores the opening settings
  (enabled, 60 seconds), while OK keeps the new interval.
- Hosts applies Disable all hosts below the room list at once, keeping the Wild West's "All hosts" selection while
  its effective policy becomes None. Unticking restores the effective room choice; both set back in the window and
  Close give back the complete opening policy (the window has no OK and no Cancel); Close and reopening keep the
  override and the room choice. Most hosts at once and Hosts visit even with many pets out, on their lines below
  Disable all hosts, stay not chosen throughout. No run of this form of the check is recorded yet.
- A native Close followed by a fresh runtime in the same browser profile keeps the 120-second autosave and the
  global override with the Wild West still at "All hosts", and both reopened panels show them. The check then
  restores the opening settings through the controls.

Passed on both runtimes. The check waits for a control to become enabled before it reads its value,
because the panel is filled asynchronously after a reload; it does not wait for a wanted value. This is evidence
for the windows at a desktop viewport, not for the phone layout, autosave timing, persistence of pet files or the
spawning of hosts.
## Licence dialog and editable credits

`tests/petz/check_browser_native_licence.py` exercises public Help → Licence in
MAIN and WORKER. The actual server must return the exact Markdown bytes; the
page renders the component credits and external links in a classic viewport-owned
window at 1200×900, 390×844 and 844×390 (the last two without touch: the
small-screen layout, not phone mode). Scroll bars are drawn, as in a browser
window. At each size the check first opens About in the same run: About's port
box must end where the original client area begins (within a pixel; on a small
screen the fitted window is scaled as a whole) and the window must lie on the
screen. At 1200×900 the Licence window is then compared with About by computed
style and by place relative to its own window, with no difference allowed:
window size (438×429), frame and face colour, caption (place, font, gradient),
close button, group box and label (place, font; the label's four corners hit-test
as the label, above the white box), the white box (place, width, class, font,
line height, letter spacing, colours, sunken edge, padding, wrapping), a later
heading, a list entry and a link, and OK (78×28 at About's place, with its
default-button edge and font). The white box is the window's only element that
can scroll. At 390×844 and 844×390 the window lies inside the game area and
keeps About's frame, caption, close button, label, box and link styles and OK's
edges, with 14-pixel text and an OK of at least 44 by 44 pixels. At every size
the checks also cover the link count, scrolling the white box to its end with
the wheel while OK stays hit-testable, repeated content fetches, escaped HTML and
a separately identified long-content layout fixture. About retains all 143
original credits. The test also checks File → Exit: Escape leaves the
confirmation open, No resumes the game, and Yes completes native shutdown with
zero owners.

Both runtimes pass, with four content requests and no browser errors. The focused Node tests
(`tests/petz/browser-licence-dialog.test.mjs`, `tests/petz/browser-help-content.test.mjs`,
`tests/petz/browser-application-menu-platform.test.mjs`, `tests/petz/browser-i18n.test.mjs`
and `tests/petz/browser-shell-i18n.test.mjs`) cover routing, safe Markdown,
the About box, the Licence window's size, single scrolling box, OK button and
small-screen rules, focus, delayed fetch cancellation and the editable content
contract. Repository LICENSE and bundled third-party notices remain separate
from the displayed page.

In phone mode (with touch) the white box scrolls by finger and by wheel at
844×390 and 390×844: see
[port windows' scroll boxes in phone mode](touch-input.md#port-windows-scroll-boxes-in-phone-mode).

```powershell
python -m tests.petz.check_browser_native_licence --runtime worker|main --out <new folder>
```

## Behavior Options and General Options applying at once

*Written with the change; **none of these had been run when this was written** (the change was made
under a rule that allowed only `node --check` and `python -m py_compile`, which every changed file passes). Record
results here once they have run.*

The change moved four switches out of General Options (the two Prevent neglect switches, Cats hunt and eat mice,
Petz grow up while game is closed) into the new Options > Behavior Options window, and made General Options apply
five original options on the click. Earlier entries in this file that describe a Pets group in General Options, its
row positions, or Escape and the title-bar X restoring General Options describe the layout and behaviour before this
change.

New:

- `tests/petz/native-behavior-options.test.mjs`: the catalog, 76 EXE goals and the Pig module's four, the toy and
  room goals and five game-started ones. Each row is a goal's check box: Dogz 84, Catz 83, Pigz 87 and Bunnyz 75,
  with eight locked on each, which in the three groups are 67, 67, 70 and 59 goals a pet chooses, 12, 11, 12 and 11
  toy and room goals and 5 game-started ones. Also the species rules, readable names and no plans in the catalog, a
  stored choice made valid, and the veto in `51c450` on stand-in pets of the two base classes: the property absent, `null`,
  empty, and holding only other kinds' goals give the same Filter calls, rows and random state, with one read per
  descriptor; a cleared goal's Filter is not called, draws nothing and gets no GoalToken; a locked goal cannot be
  cleared; a choice for one kind does not reach another, nor a goal of another library; the settings record's round
  trip, bad records and the opening snapshot applied again.
  Later additions (written, not run when this was added): the toy and room rows by id, module name,
  label and tabs; a room's goal listed and clearable with no registry, changing nothing while its descriptor is
  absent and passed over once registered; a first-version stored record read unchanged.
- `tests/petz/native-behavior-options-started.test.mjs` (written, not run): the second test, in
  `GoalManager::AddGoal` `51b7c0`, on the real manager, slots and tokens with stand-in pets of the two base classes:
  the five game-started goals offered and the ones that cannot be cleared; the property absent, `null`, empty and
  holding only other kinds' goals give the same slots and calls, with one read an accepted AddGoal and no registry
  read; a cleared goal leaves the manager untouched and the pet uninterrupted, and the next goal goes in as before;
  the original's priority-0 return comes first; a dog beside a cat keeps its reaction; AddGoal never refuses a goal
  a search can choose (a partner's half, In Basket and Be On Ledge from the dropped states), a room's goal, a
  game-started goal that is not offered, or a goal number outside the registry.
- `tests/petz/native-behavior-options-original.test.mjs` (needs the imported originals and the project Python, as
  the other `-original` world tests do): a cat, a dog, a pig and a bunny adopted through the port's own adoption
  path, each run for 240 recorded updates with the veto absent, `null`, and holding every clearable goal of the three
  other kinds; frames, frame hashes, random draws and every live actor's bytes must be equal.
- `tests/petz/browser-behavior-panel.test.mjs`: the window on a stand-in page: the four tabs and their keys through
  the shared tab row, one Goals list a tab, locked rows ticked and greyed, a change applied at once, one write at a
  time (quick changes while one is under way end in the last state with one write more), Cancel restoring the opening settings, retry after a failed restore,
  X, Escape and another window keeping, each line's "?" (its name, its box shown and hidden without touching the
  line's box, its kinds of pet and established facts, no Plans line anywhere, every text of the catalog used), the
  switches' places (Cats hunt and eat mice in the Catz Goals list, the others in Extra Options), the "(Reframed)" mark
  on every line only the port has and on no goal of the game's own, Enable all and Disable all leaving the switch line
  and saying so in their description,
  and each moved switch working from its new place with its
  old storage key, the deployment keys hiding and disabling them with no empty group box, a failed read, Reset Game
  and Back Up, and the wiring (menu row 61207, page, worker commands, route entries, one tab control for both
  windows).

Changed: `tests/petz/native-general-options.test.mjs` (five live-apply tests of procedure `40b0b0`: a click writes
the byte or the mode and its stored option, Cancel puts back only what was clicked, IDOK keeps and saves, the demo
stop still comes first; and the dialog platform's `closeCommand` default and its one user, read from source),
`browser-cats-eat-mice-setting.test.mjs`, `browser-grow-while-away.test.mjs`,
`browser-general-options-extension.test.mjs` (General Options has none of the four boxes and no Pets group; Pet
autosave is at 189; the dialog is 317 or 379 units high), `browser-application-menu-platform.test.mjs` (the new
row), `tests/petz/test_runtime_config.py` (the four earlier control names map to the new ones). The positions and
heights given here are those of that layout. The current layout is in
[Options: General Options](../interface/options-windows.md#options-general-options), and its tests in
[General Options actions](#general-options-actions).

Browser checks changed, to run on GitHub or an approved machine: `check_browser_native_options` (the three clicks
apply with the dialog open, the controller follows, Cancel puts back, the title-bar X keeps),
`check_browser_general_options_port_settings` (Escape and X keep; the neglect switches in Behavior Options),
`check_browser_cats_eat_mice` (the box on the Catz tab; the hunt ticks it there),
`check_browser_native_neglect_timing` (turns off closed-game protection in Behavior Options).

Not established: any run of the above; the window in a real browser, on a phone, or with a worker runtime; the
Day-Night change of picture and the Mouse going back to its hole as seen by a player; that no other browser check
relies on Escape or X cancelling General Options (the checks that open it were searched for both and none was
found). `check_browser_general_options_port_settings` also asserts a list of Options menu rows that was already out
of step with the menu before this change (it has no Keybind Options row) and was left as it is.

## General Options actions

General Options applies every option as it is changed in both games
([Petz 5](../interface/options-windows.md#options-general-options),
[Oddballz](../../oddballz/page-and-dialogs.md#general-options)): Cancel puts back what the window opened with, and the
OK button, caption X, Escape and Enter keep everything. In Petz 5 an original option's click makes the writes the original OK
makes for that control, and the window is laid out on one grid. None of the following has been run yet.

Component tests (Node):

- `tests/petz/native-general-options.test.mjs`: each shown box writes its ShlGlobals byte and then its stored option
  (Cover Mouse Hole, Want Banner Help, Want Door Locked, Start in Fullscreen, Weather Enabled) at once, and back on the
  next click; a box the layout hides writes nothing, and neither does any box before the game runs (Shell `+2c`
  clear); Cancel puts back every changed byte with its stored option, in Shell order, then the mode, and stores the
  opening value again for a clicked box the game turned back.
- `tests/petz/native-application-settings-save.test.mjs`: the one write for a byte is the write the Shell save makes
  for it, under the same condition.
- `tests/petz/browser-general-options-extension.test.mjs`: on the rows of dialog 128, OK shown as the default
  button, every other ID kept; every group and row on the grid, groups 4 apart, Display across the top, the columns'
  groups in their order and both ending at 262; a deployment's hidden voice commands closing Help's gap; no Display
  rows; Room downloads under the columns; and the window on the actual dialog platform: the keyboard starting on
  OK, Tab moving to Cancel and Help, Escape, Enter and the X sending IDOK and Cancel IDCANCEL.
- The positions of the port's rows in `browser-name-tags-option`, `browser-skip-intro-setting`,
  `browser-cats-eat-mice-setting`, `browser-grow-while-away`, `browser-frame-gpu` and `browser-photo-format-settings`.
- `tests/oddballz/oddballz-general-options.test.mjs`: every box applying at once, Cancel putting back only what still
  differs in one save, the X, Escape and Enter keeping, a failed save made again with the next change or at a close
  that keeps, and Draw name tags on Oddballz and Backup reminders as boxes with their settings and keys and no rows of
  the Options menu; the template with the two groups.
- Oddballz binder tests that used OK now change a box and close: `oddballz-creature-storage`, `oddballz-frame-buffer`
  (the Playpen Background shown and saved when its picture has loaded, Cancel putting the opening one back),
  `oddballz-authored-hatching`, `oddballz-shelf-frame-drawing`, `oddballz-stage-contents`, `oddballz-photo-page`,
  `oddballz-toy-options-page`; `oddballz-classic-dialogs` (OK, Cancel and Help beside the four groups, the window 214 units
  high), `oddballz-menubar`, `oddballz-name-tags`, `oddballz-backup-page` and `oddballz-kept-settings` (the Options
  menu without rows for the two options).

Browser checks changed to close General Options by its X (or Escape, or Cancel) instead of OK:
`check_browser_native_options`, `check_browser_native_resource_labels` (the X as a fourth closing way; Tab from
Cancel), `check_browser_classic_panels`, `check_browser_mobile_general_options`, `check_browser_mobile_general_layout`,
`check_browser_phone_dialog_frame`, `check_browser_window_resize`, `check_browser_caption_drag`,
`check_browser_general_options_port_settings`, `check_browser_gpu_drawing`, `check_browser_voice_feedback`,
`check_browser_backup_reminder`, `check_browser_game_reset`, `check_browser_options_panels`,
`check_browser_native_photo_formats`, and the checks that only use General Options on their way (room day/night,
compressed time, temple and salon precipitation, the salon weather refresh, the night light, tortoise, the case and
pig checks, the marble vase, the music box, the jukebox, the enchanted box, the snow checks, the autosave and save
checks, the natural dog conception and the general hosts acceptance); for Oddballz,
`tests/oddballz/check_browser_oddballz_playpen.py` (the two options through General Options, the grip and the three buttons).

Not established: any run of these; a real browser in either runtime or on a phone; the Oddballz background picture
applied while its window is open as a player sees it.

## Behavior Options: Affinity Goals

*No run of these tests is recorded. They were written with the change.*

What the group does is on [Affinity Goals](../pets/affinity.md). Node tests with stand-in pets, no original file:

- `tests/petz/native-affinity-options.test.mjs`: the 29 rules' catalog and which tab lists which (21 a tab, each
  pair's courtship, mating and litter in that order, every pair of kinds with a litter, Mixed looks on all four tabs,
  Multi-father litters under Parents needing Courtship while pregnant, every rule the port's own), the
  four goals'
  rows (Play Chase With Buddy on Dogz, Groom Buddy on Catz, Root Together on Pigz, Nap With Buddy on Bunnyz) cleared
  like any goal of their own tab, a
  stored choice made valid, a rule in effect only with what it needs (a pair's rules too), `null` with none in effect,
  the questions the change points ask (each pair's mating rule lifting its own pair alone, a dog and a cat's litter
  only under its whole chain), Mixed looks in effect only with some pair's litter rule, the chromosome 2 genes it takes
  from the carrier (those 476b30 gives a breed range), the Breed tool's question for every pair of kinds in either order (allowed with every
  rule ticked, the pair's whole chain asked for with every rule off, both chains for two of one sex), the genes a
  litter of two kinds takes from its carrier, and the settings record: kept only while a rule is ticked, read back,
  validated, and a record written before the rules read as none ticked.
- `tests/petz/browser-behavior-affinity-panel.test.mjs`: the window on a stand-in page: the group's place on each tab
  (right after Goals, in the order Goals, Affinity Goals, then Extra Options below the tabs) and its own scrolling list,
  no Enable all or Disable all of its own, every line of it marked "(Reframed)" just before its "?", the four goal
  lines and their "?", a goal unticked as that tab's cleared goal and the game's veto, the Goals pair leaving it and the
  Catz switch line alone, the 21 rule lines under their headings, a rule between two kinds ticked on both tabs in one
  write (a pair's mating or litter once the rules it needs are ticked in their order), Mixed looks ticked on all four
  tabs in one write and greyed with its tick kept until some pair's litter rule is in effect, a rule that needs another
  greyed with its tick kept (the tab's pairs' mating and litter lines among them), the "?" texts in the words of each
  tab (two male dogs and puppies on the Dogz tab, baby bunnies on the Bunnyz tab), a pair's mating or litter saying
  what it needs, the four mating lines of the pairs that court through a rule saying they only have babies with the
  pair's litter box, every pair's litter text, no text left with a name to fill, no word of the program in a "?"
  text, every catalog text used, no group without the game's value, and the wiring (the two routes, the world
  property, the window's value, the registration step). The window opens at 690 pixels or the available height, whichever is smaller.
  Each tab lays out the two boxes in equal rows after a click or a key press. Both lists can scroll, each with a
  minimum height of four lines. Opening a "?" box keeps it inside its list and the footer stays in view.
- `tests/petz/browser-behavior-panel.test.mjs` (the Behavior Options window's own tests): a locked goal is one line,
  the next thing in its list being its own "?" box, whose last line says why it can't be turned off, and the lists hold
  only goal lines, headings and "?" boxes. The goals' "?" lines are pinned in their new words, the baby-care text with
  each tab's young. Cats hunt and eat mice is a line of the Catz Goals list where its label falls in the goals'
  alphabetical order, with its "?" box after it, and no other tab has a switch line. The "(Reframed)" mark is on each
  switch line and on no goal of the game's own (the rows' `port` flag), a grey span of 10 pixels just before the "?",
  with no role and no listener, the line's box naming it as its description, its text the catalog's `dialog.reframed`.
  Enable all and Disable all leave the switch line both ways and their description says so.
- `tests/petz/check_browser_cats_eat_mice.py` (a browser check): the box is a line of the Catz Goals list with its
  "(Reframed)" mark, Extra Options is the only group of the port's rules, and a deployment that hides the switch leaves
  no switch line in that list.
- `tests/petz/check_browser_classic_panels.py` (a browser check): its Behavior Options row asserts that the Help
  button adds no height and that the window's text does not scroll at a 1200 by 900 page.
  `tests/petz/check_browser_window_resize.py` measures both frames on the Dogz tab at opening, after growing, after
  shrinking and at the largest size. Each gets half the height the grip adds.
- `tests/petz/native-affinity-goals.test.mjs`: the four descriptors (default library, class ids `0x7101` to `0x7104`,
  their bytes, equal to Groom Other's, Run Away Flirt's and Sleep Together's in the game's descriptor data, and each
  model's adult rule), found again rather than added, freed by the registry's teardown, entries 107 to 110 after the
  game's own goals, with Run Away Flirt, Chase Flirt and Sleep Together at 80, 13 and 87; Plan 14's question about a
  registry index; a search with a goal cleared (Groom Buddy, Play Chase With Buddy, Nap With Buddy) giving the same
  Filter calls, draws and rows as one without it but for a later goal's index; the four Filters through the social
  wrapper (Bond With Buddy's range with adult rule 1, or 0 for Play Chase With Buddy, half the weight, the priorities,
  IsDog for the dogs and the Bunny module for the bunnies, the refusals before Pet+810 without a draw); Root Together's
  Execute; and every goal's Execute through the goal dispatcher (Play Chase With Buddy as Run Away Flirt's with its own
  index for the two roles, Nap With Buddy as Sleep Together's).
- `tests/petz/native-chase-flirt.test.mjs` and `native-goal-runaway-flirt.test.mjs`: Plan 14 chasing a runner of Play
  Chase With Buddy as a runner of Run Away Flirt at phases 9, 17 and 18, and not one of Nap With Buddy; Run Away
  Flirt's Execute with another registry index in place of 80.

With the imported originals and project Python (the tests skip without them):

- `tests/petz/native-affinity-original.test.mjs`: a cat, a dog, a pig and a bunny adopted through the port's own
  adoption path, 240 recorded updates in the Family Room each three ways: without the goals, with all four registered
  and each unticked on its tab (every rule unticked, the pairs' courtship, mating and litter rules among them), and
  with every rule of the kinds that have no pet in the room ticked as well, with every rule between two of those kinds,
  which must all be in effect. Frames, frame hashes, random
  draws and their hash, the pet's state and its goals by class id and plan must be equal. The two runs with the goals
  registered must also have equal live actor bytes (pointer tokens masked). `PETZ_AFFINITY_UPDATES` and
  `PETZ_AFFINITY_KINDS` shorten it.

The rules' own tests are on [Affinity rules between two pets](pets-together.md#affinity-rules-between-two-pets),
[Litters of one sex](breeding-and-family.md#litters-of-one-sex) and
[Litters of two kinds](breeding-and-family.md#litters-of-two-kinds).

Not established: any run of these; the group in a real browser in either runtime, the window's measured height at a
1024 by 768 game view and the lists on a phone included; how often the four goals are chosen in play; a whole chase or
nap of two buddies in play.

## The Scene menu

See [The Scene menu](../interface/scene-menu.md) for its controls and
[Room Items checks](cheats.md#room-items-cheat) for the item list and **Bring**.

Component tests (Node) cover the following behavior.

- `tests/petz/browser-scene-menu.test.mjs`: the rows with their commands and keys, the menu's place after Tools
  and only where the game gives rows, the greyed-out menu in a room without settings and its change from room to
  room, a row's check box state and tick, a click that changes the setting and closes the menu, a row of a room the
  game has left, and the deployment keys that hide or disable the menu or one row.
- `tests/petz/native-scene-options.test.mjs`: which room has which row, built from the rooms' own Area tables (the
  Family Room, the Back Yard, the Kitchen, South Seas, the Salon, the base Area, the Editor's room with and without a mouse
  hole), no Mouse Holes Closed row in a dogs-only installation, the Shell byte and the stored "Cover Mouse Hole"
  option behind that row, the browser settings, the faucet row in both Kitchen room sets, and a listener that hears
  only a change of the rows.
- `tests/petz/native-backyard-ants.test.mjs`: with Disable Ants no group comes, a group that is out drops its food
  where it is and runs out, and the ants come again after the switch is turned off.
- `tests/petz/native-mouse-activity.test.mjs` and `tests/petz/native-mouse-state-activation.test.mjs`: with Disable
  Cockroaches a Cockroach is refused and a roaming one turns home, and a Mouse is not affected.
- `tests/petz/native-kitchen-faucet-setting.test.mjs`: disabling the idle leak in both Kitchens clears queued drip
  frames, hides an in-progress drip and stops its sound handle. Re-enabling resumes dripping. Manual pouring,
  its sound loop and the restored tap knobs remain functional.
- `tests/petz/native-south-seas-area.test.mjs`: with Disable Mosquito an entry whose draw is the Mosquito loads no
  themed toy and makes the same draws, every other toy comes as before, and the room's Mosquito that is out is
  deleted at the next update while a Beetle is not. The toys are stand-ins, so no Mosquito was built.
- `tests/petz/native-south-seas-ship-disable.test.mjs`: with Disable Ship, in a South Seas room built with a real Crib
  and a ship on an authored three-group strip, the ship's Start leaves it where it is and makes no draw, a ship in
  the room goes to the Crib at its next update, and with the switch off again Start brings it into the room on its
  first frame. The strip is authored, so the Petz 5 ship's own frames were not used.
- `tests/petz/browser-gameplay-options.test.mjs` and `tests/petz/browser-general-options-extension.test.mjs`: the Scene
  switches are stored, reset, backed up and handed to the game's worker like the Gameplay toggles, General Options
  has no row for them, and its layout hides Mouse Holes Closed without a gap in the Gameplay group, on a phone too.
  The faucet defaults to on, restores a saved off choice, retains its default when worker input omits it, and
  returns to on after Reset rooms and settings.

Not established: any browser run. The menu's look (the tick, the greyed-out heading, the rows on a phone) has not
been seen on the page, no Mouse or Cockroach was watched turning back in play, no ant group was watched leaving and
no Mosquito was watched going.
The browser checks that closed the mouse holes through General Options
(`check_browser_jukebox_layout.py`, `check_browser_music_box_two_boxes.py`, `check_browser_enchanted_box_jingle.py`,
`check_browser_native_marble_vase_flowers.py`) now use the menu in a room with mouse holes, and the checks that
used the box as their sample (`check_browser_native_options.py`, `check_browser_mobile_general_options.py`,
`check_browser_native_resource_labels.py`, `check_browser_window_resize.py`) use Show On-screen Tips. None of them
has been run since. `check_browser_quick_backup.py` expects Scene in the bar and in the Tab order.
