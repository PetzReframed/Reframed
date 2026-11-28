# Touch input checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about touch input: the adapter and long press, phone mode with its dialogs and panels inside the
game frame, scrolling boxes of the port's windows, the emulated coarse pointer of the test browser, and the
arrow pad for driving. The behaviour is described in [Touch and phone](../interface/touch-and-phone.md).

All checks use desktop Edge (Chromium) with touch emulation; none ran on a physical phone or in Safari. Findings
marked as one-off were made with scripts that are not tracked checks.

## Touch input adapter and audio activation

`tests/petz/check_browser_mobile_input.py --engine chromium` uses trusted CDP touch
events against the production client input adapter in a scaled, isolated page.
It verifies left-button interaction, the real Lift toolbar button, continuous
right-button movement/release, logical coordinates and cancellation without
compatibility-mouse duplicates. `--engine webkit` verifies trusted Interact and
Lift taps and scaled coordinates. Its public touch API does not exercise a
continuous drag; that path is covered by Chromium and focused input tests.
These checks do not boot the game and are not physical iPhone Safari or Android
Chrome acceptance. Playwright WebKit is a separate engine build, not Safari.

`tests/petz/check_browser_touch_bar.py --runtime main|worker` covers when the touch
bar shows and where it lies. On the production page it is hidden on a
mouse-only desktop and on a simulated desktop touchscreen (fine primary
pointer, `navigator.maxTouchPoints` 10, where it used to show), stays hidden
after a mouse press, and shows after one trusted touch. For a wide page, two
tablet sizes and three phone sizes it is shown, lies outside the game without
overlapping it and inside the screen without page scrolling, has 44-pixel
buttons, one released Lift button with no Interact button, and unselectable
labels: below the game
everywhere except a phone held sideways, where it is a column beside a game
that is more than 15% taller than with the row below. During play a mouse
press on the game's bottom-left corner, where the bar's buttons used to lie,
is delivered to the game canvas; with no Red Toy Car in the room the bar offers
no Arrow keys, and on a wide page no Zoom; and Lift, pressed by touch, is
still pressed after that tap, is used by one touch gesture on the game and is
then released. The Debug Options check box "Show phone controls" is checked on
that touched page; unchecking it hides the bar, which a further touch does not
bring back, and checking it shows the bar again. On a mouse-only desktop
(`maxTouchPoints` 0, fine pointer) the box starts unchecked, and checking it
shows the bar below the full-size game, where a mouse click selects Lift.
Chromium's emulated
`(pointer: coarse)` does not hold by itself
([the emulated coarse pointer](#the-emulated-coarse-pointer)), so an emulated
check touches the page before expecting the bar, or runs in a browser
launched as a touch-primary device. A desktop touchscreen is simulated; no
physical device was used.

The Node suites cover the same rules without a browser:
`tests/petz/browser-mobile-controls.test.mjs` (visibility, the one Lift button and
its filled pressed state, the arrow cross and its withdrawal, one-gesture Lift
including cancelled, unfinished and disarmed gestures and touches that do not
use it up, the Zoom button's offer and pressed state, and Full screen only
where the document allows it), `tests/petz/browser-mobile-layout.test.mjs`
(the below-or-beside rule and the magnified view's geometry) and
`tests/petz/browser-application-client-input.test.mjs`
(tap wander of 10 and double-tap distance of 24 CSS pixels at a scaled
client, a scrolled client reporting the content point under the pointer, and a
touch outside the game's windows ending a double tap).
`tests/petz/browser-application-input-platform.test.mjs` covers the cursor mapping
inside and outside a published magnified window.
`tests/petz/check_browser_mobile_input.py` still passes with the new
tolerances.

#### Touch long press on a pet

The rule is in [Touch gameplay input](../interface/touch-and-phone.md#touch-gameplay-input).
`tests/petz/check_browser_native_touch_long_press.py --runtime main|worker --out DIR`
plays on an emulated upright phone (390 by 844, touch, launched as a
touch-primary device) with CDP touch events. It adopts its own Scottie (Pick A
Pet, Adopt Now), drags the Case by its handle to the right, away from the Door
at the room's left edge where pets come in, and lets the dog out of the Case: a
dog that stays by the Door would be behind the Case where it first stands, where
every point is the Case's. Where the game runs it records the
button messages the touch adapter posts and reads the dog's state. Scruff points
are taken over the dog's model ball 2 and away from the Case. Required and seen
in both runtimes (before the Case was moved first):
- a quick tap on the scruff posts WM_LBUTTONDOWN and WM_LBUTTONUP and lifts
  nothing (the dog went on into its petting states, 52 or 53, or another state);
- a finger held still on the scruff: 250 ms in, the game has the left button
  down, the dog is being petted (State 52) and is not held; it is lifted (State
  9, the hand its holder) 0.547 s (main) and 0.578 s (worker) after the touch
  began, after WM_LBUTTONDOWN, WM_RBUTTONDOWN, WM_LBUTTONUP; it follows the
  finger, and the finger lifting is WM_RBUTTONUP and drops it (State 10);
- the Tennis Ball taken out of the Case with a touch (the inventory opened by a
  tap on the Case's button) and held still over the scruff for a second stays in
  the hand, the dog is not lifted and no button message is posted;
- Lift / right-click, then a touch on the scruff: WM_RBUTTONDOWN from the start
  lifts the dog, WM_RBUTTONUP drops it, and Lift is released afterwards.
Runs take about a minute; screenshots (before the tap, held, carried, dropped,
the ball held still, Lift held) and `evidence.json` are in `DIR`.

`tests/petz/browser-touch-long-press.test.mjs` covers the touch adapter with a stand-in
answer: the question comes once, at 500 ms, for the window under the finger; a
yes posts the right press (MK_LBUTTON and MK_RBUTTON) and then the left release
at the finger, keeps the pointer capture, moves with MK_RBUTTON and ends with
WM_RBUTTONUP, and the next tap is a single click; a no changes nothing; a tap, a
finger that moved more than 10 CSS pixels (but not one within 10), a cancelled
touch, the two-finger view, a disposed adapter, a touch with Lift pressed, the
camera zone's held finger and a mouse are never asked about.
`tests/petz/browser-touch-long-press-original.test.mjs` (the original game installed,
`PETZ_GAME_DIR`) answers the game's side in the production shared world with
built pets, changing only the Shell's mouse fields. With a cat's scruff held
still for ten updates the cat is in StatePetting on every one, the answer is
yes, a point on the Case gets no for the same press, and the switch lifts the
cat, which follows and drops. At six points over the cat's body the answer
equals what a right press there really does (two lifted, four not). The empty
floor, a Tennis Ball held still over the scruff, and a claim from an earlier
update get no. A dog in a tug-of-war over the ball in its mouth (State 59
against the hand) gets no on all ten updates.

Not covered: physical devices, mobile Safari or WebKit, a scene host pet, a pet
behind the Case (no by rule, not played), a pet the Case's hiding plan put
behind it (`+3b6c` -30000, answered no), the Editor, and a long press while the
picture is magnified.

#### Phone mode

`tests/petz/check_browser_phone_zoom.py --runtime main|worker` plays on an emulated
upright phone (390 by 844, touch) with CDP touch events. The bar holds Lift
and Zoom (and Full screen in Chromium), with no Interact and, without a Red
Toy Car, no Arrow keys; it lies in the bottom 70 pixels of the screen, below
the game, the page does not scroll, and the page's overscroll behaviour is
`none`. The stage (the viewport, background `rgb(22, 24, 26)`) is more than
700 pixels tall and ends within 24 pixels of the bar, and the Go To list,
opened by a tap on the Adoption Center's Go To button, lies wholly inside it
(screenshot `phone-popup.png`). Lift arms and disarms the right button with one button. A press with
one finger puts the native left button down; when the second finger lands the
button is no longer down (cancelled, not released). With the first finger on
Adopt Now until the game has that button down, a second finger landing beside it
puts the button back at rest while both fingers are still down (the view took the
press); after they lift the game has opened nothing (no adoption and no "No Petz
to Adopt!"), where a release on the button would have adopted, and the view is
still the whole room with the browser's own zoom at 1. Spreading the fingers
magnifies the picture past 2: the window is more than 100 pixels taller than
the fitted game and still inside the stage, whose rectangle has not changed,
the bar is still below it and on screen, the page still does
not scroll, the menu bar has not moved, and Zoom is shown pressed. Taps at
several points of the magnified view put the game's cursor on the native point
shown under the finger, within 1.5 native pixels; that point is computed in
the check from the unmagnified client rectangle, the fit, and the picture's
scale and scroll offset, against a reference taken from two taps in the
unmagnified view. Two fingers moved together drag the picture without changing
its size. A finger held 10 pixels inside the window's right edge for a second
and a half moves the view by more than 20 native pixels, and the game's cursor
is then on the point shown under that still finger. The Zoom button returns to
the whole room (the viewport is exactly the fitted one again) and magnifies to
exactly 2. An armed Lift is still armed after a pinch. The File menu opens
from the menu bar in the magnified view. Turned sideways (844 by 390), Zoom
widens the window by more than 50 pixels and the bar's column stays on screen.
On a 1200 by 900 page with a touchscreen there is no Zoom button, a two-finger
spread leaves the client and viewport rectangles unchanged, and overscroll is
not altered. No page errors occur. 

**A press the second finger takes.** The check used to fail on the worker at
the tap after its two-finger drag, with the game's cursor not moving at all:
the drag's first finger lands on Adopt Now, the game had seen that press, and
the layout's cancellation then ended it where the finger was, which the
Adoption Center's buttons (`Sprite_Adpt`, as the original) take as a release
on the button. With a walk-in stray holding a slot that adopted it, and Name
Your Pet (dialog 163) opened over the picture, so the next tap fell on that
dialog's Cancel button. The same release happened on both runtimes whenever an
update had seen the press first (a one-off probe, one finger on Adopt Now and a
second 150 ms later: "No Petz to Adopt!" three times in three on each;
sliding the finger off the button before lifting, the original's own way to
abandon a press, did nothing). Only the timing differed: on the worker an
update falls between the drag's two fingers. Now a press the layout takes for
its view comes up off the window for one update, or where it hangs when the
hand carries something ([what the game does](../interface/touch-and-phone.md#phone-mode)).
One-off probes with that change, on both runtimes:
Adopt Now, Go To and Pick A Pet in the Adoption Center and the Case's fold and
Go To buttons in the Family Room were each pressed at rest and nothing opened,
with exactly one update using the point off the window and the cursor shown
unchanged; an idle pet in the room did not change state or place across that
update. The Adoption Center's ball, carried and taken by the second finger, was
let go where it hung (speed 0, no movement after), where the same carry lifted
with one finger threw it (speed 22 to 40, 100 to 400 native pixels). A pet was
picked up and thrown the same way with one finger, but the probes could not
pick it up again for the two-finger case; a held pet is let go through the
same unmoved cursor point. A Pick A Pet row or a message box's OK button under
the first finger is a page element, not the picture: the second finger leaves
it alone and the browser gives the two-finger touch no click. The Node tests
`tests/petz/browser-application-input-platform.test.mjs` (the abandoned release
only after a seen press, Lift's right button, a later press waiting behind it,
and lost capture, blur and inactive sampling staying plain),
`tests/petz/browser-application-client-input.test.mjs` (only the view's cancel asks
for it) and `tests/petz/native-application-update.test.mjs` (the point the release
uses, with and without a held sprite) cover the change.

Not covered: a popup opened from the magnified view (only from the whole-room
view), a dialog opened while magnified, and dragging a toy while the view
moves, were not asserted. In `tests/petz/check_browser_mobile_input.py` the first
drag now rests 150 ms before the finger lifts, and the tap on the bar button
is held 60 ms. The drag used to end at speed, which Chromium takes as a
fling, and it gives no click to a tap that follows a fling: the button got
its pointer and touch events and no mouse or click event (a click in 0 of 6
and 1 of 6 alternating runs, with the committed modules as well; 0 of 5 with
only the tap held longer or delayed by 800 ms; 6 of 6 with the drag at rest).
All of
it is Chromium emulation; no physical phone or tablet was used, and Safari
was not run.

The engine-level phone checks were rerun with the bar outside the game and
one-gesture Lift: `check_browser_mobile_game.py`, `check_browser_mobile_pet.py`
(it now selects Lift before each lifting attempt), `check_browser_mobile_arrows.py
--runtime worker`, `check_browser_mobile_general_options.py`, the naming,
certificate, Profile, popup, confirmation and picker layout checks,
`check_browser_mobile_petz_profile.py --runtime worker` and
`check_browser_mobile_running_file_transfer.py` (its status selector now reads
`[data-game-status]`) pass. `check_browser_debug_crash_report.py --runtime
worker` now asserts that the bar lies outside the game and inside the screen at
all three sizes, and its saved-data ZIP carries `Settings/storage.json`. It
is not fully steady: on a loaded machine the page twice showed "The game
could not load" after Reload game and the wait timed out. The cause was not
captured; the check now keeps console errors and failed requests in its
evidence for the next occurrence.

Not passing, and failing the same way on the previous commit:
`check_browser_application_client_input.py` (its fixture
ends with one native stack frame and a faulted queue)
and the first test of `tests/petz/native-case-search-original.test.mjs`
(`getNativeTextureOrigin` missing from its fixture).
`check_browser_case_search.py` stopped at its Go To row assertion and now
passes on both runtimes.

#### Port windows' scroll boxes in phone mode

`tests/petz/check_browser_phone_panel_scroll.py --runtime main|worker` plays on the
production page with touch (`has_touch`, CDP touch events) and with scroll bars
drawn as a desktop browser draws them, taking room, at 844 by 390 (the bar's
column beside the game) and 390 by 844. Three windows are opened in turn: the
Licence window (its white box), Local Files (the window's body, which the phone
layout makes its scroll surface, and the file list on the Catz folder) and a
Rehome a Pet list made by `browser-rehoming.js` in the game area for twelve
made-up pets (sideways the panel's body scrolls the list, upright the list box
itself). Each box is first shown inside its window. A finger swiped 120 pixels
up from a point whose nearest scroll box it is scrolls the box (105 pixels in
every case), and so does a 200-pixel wheel turn over it (200); the browser takes
each swipe as its own scroll (`pointercancel`) and the wheel is not cancelled.
Sideways every one of those points lies over the game picture. The page never
scrolls (the window's, the scrolling element's and the visual viewport's offsets
stay 0), and with a window open the page's and the stage's styles do not change
for a second, so the layout is not fitted again. On the game picture a finger
puts the game's left button down at once, its moves move the game's cursor (95
and 132 native pixels), lifting it releases the button and the browser does not
take that touch; two fingers spread the picture to about 3 and Zoom returns it
to 1; a wheel notch over the picture adds the WM_MOUSEWHEEL delta −120 to the
game and is cancelled for the page. Both runtimes pass.

Served the phone layout as it was before the change (request routing in a
one-off run), the same check fails sideways at all four boxes, where the swipe
scrolls nothing, with 900 to 1,525 changes a second to the page's styles, and
passes upright. A Chromium trace of one wheel turn showed why: the box is a scroller drawn into the page, so the
compositor asks the page what lies under the pointer; the page answered with
the box, under an identity that the compositor's own tree did not hold yet, and
the compositor dropped the scroll. The page was being fitted again on every
frame (a resize of the visual viewport caused by the fit itself, whose
measurement shows the page's scroll bar for a moment), and each fit turned the
page into a block and back, which rebuilds the layout of the whole page and
renews every scroll box's identity. A swipe already moving a box stopped at
such a rebuild (at 60 of 135 pixels, in a one-off run that forced one in the
middle of a sideways swipe); a fit happens in either orientation whenever the
game area's contents change, and a fit in the middle of a swipe now leaves the
swipe running (135 of 135).

`tests/petz/browser-mobile-layout-arrange.test.mjs` covers both rules on a made-up
page: a resize to the size the layout was fitted for does not fit it again,
while a new size or a shorter visual viewport does, browser pinch zoom does
not, and once disposed it no longer listens; in phone mode the page is a flex
box at every layout read (measured as a column, then a row sideways or a column
upright), a narrow page without a touch bar stays a block, and a wide page
returns to the desktop styles. Against the previous module the first two tests
fail.

Limits: Chromium emulation only, no physical device. With the scroll bars a
phone draws (`is_mobile` emulation, overlay scroll bars that take no room) the
Licence box scrolled sideways before the change as well, so a phone's browser
is not expected to have shown the failure; a touch device whose browser draws
scroll bars that take room, narrower than 1,056 pixels, would have. Upright
screens shorter than about 841 pixels (the height of the page while it is
measured at 390 wide) are inferred, not run, to have been fitted on every frame
too. Where scroll bars take room, the fit is measured while the page shows its
scroll bar, so the game and the stage are 15 pixels narrower sideways than the
screen allows; this is unchanged.

#### The emulated coarse pointer

A phone reports `(pointer: coarse)` steadily, and the page shows its touch bar
by that (`web/petz/browser-mobile-controls.js`: a coarse primary pointer, or a
touch seen on the page). A Playwright touch context (`has_touch`) answers the
same at load, from an override that Chromium's touch emulation keeps in the
page's renderer. Whenever the browser sends its preferences to the page
again, that override is replaced by the machine's own pointer, a mouse: fine,
with hover. The page then reports one touch point and a fine pointer, which is
a desktop that merely has a touchscreen, so the bar stays hidden until the
first touch while the layout keeps its room. The browser sends its preferences
again at every system-wide setting change (a `WM_SETTINGCHANGE` broadcast).
This is a fault of the emulation, not of the page's rule.

Measured in headless Edge 157.0.4341.46 with Playwright 1.63
(one-off probes):

- A plain page of a touch context, with and without cross-origin isolation
  headers, reported a coarse pointer at load and lost it 0.3 to 3.4 seconds
  later, after every load, and again 0.6 seconds after touch emulation was
  sent once more through CDP. The game page lost it about 1.3 seconds after
  its load, with no call of the page next to the change.
- On one page watched for 40 seconds, with the emulation put back after each
  loss, all 31 losses came 0 to 50 milliseconds after a `WM_SETTINGCHANGE`
  broadcast with `wParam` `0x1043` (`SPI_SETCLIENTAREAANIMATION`) that a
  hidden window of the probe received. Some program on the test machine sent
  that broadcast about once a second during the probes, with the setting's value
  unchanged. Which program was not identified.
- CDP's `Emulation.setEmulatedMedia` has no pointer feature: a `pointer` entry
  is accepted and ignored.

In earlier runs the same check, browser and Playwright kept the coarse pointer
through whole runs (the touch bar was 96 pixels high before any touch), so
the broadcasts began after those runs. This is inferred from those runs' evidence,
not measured.

`tests/petz/browser_touch_device.py` holds launch arguments (`TOUCH_DEVICE_ARGS`:
Blink settings for the primary and available pointer and hover types) that
make the coarse pointer without hover the browser's own answer. Blink applies
them again after every preference update, so they hold: no change in 13
seconds of the same broadcasts. They cover every page of that browser, so a
check that also opens a desktop page launches a second browser without them.
`check_browser_phone_dialog_frame.py` runs this way. The other phone and
mobile checks do not need them: each touches the page, or waits for the coarse
pointer and touches otherwise, before it needs the bar. The arguments were
measured in this Edge version only, and no physical phone was used.

#### Dialogs and panels inside the game frame in phone mode

`tests/petz/check_browser_phone_dialog_frame.py --runtime main|worker` plays on the
production page (its own server, the game started in the Adoption Center, Mods
enabled; no pet is needed) in a touch context (`is_mobile`, `has_touch`) of a
browser launched as a touch-primary device
([the emulated coarse pointer](#the-emulated-coarse-pointer)), where the page
reports a coarse pointer and shows the touch bar before any touch, at 412
by 915, 390 by 844 and 360 by 640, where the touch bar is two rows below the
game (Full screen under Lift, Zoom and the two icons), and at 844 by 390 and
640 by 360, where it is the column beside the game. The game frame is the
stage (`[data-game-view]`) below the game's menu bar. At each size it opens,
from the menu bar, General Options, How To Order, Startup Screens, About Area
and About (original dialogs), and Sound, Cheat, Hosts and Debug Options, Voice
Commands, Mods, Local Files and the Licence window (port panels). For each,
from `getBoundingClientRect`: the dialog lies inside the frame; its title bar
and close button, where it has them, are inside the frame and on top there
(`elementFromPoint`); its scroll box, when the content is taller than the
frame, is inside the frame and scrolled to its top shows the first content
uncut; its last button is scrolled into view, is inside the frame and on top,
and a touch on it closes the dialog (General Options: Help and Cancel are brought
into view and Cancel is touched, as the window has no OK; Startup Screens: Done; How To Order: OK).
General Options, scrolled to its buttons, must keep that place when the page is
fitted again (a node added to the game area and removed); its Cancel is the
page's first touch, at which the page asks the touch bar's rule again and so
is fitted again as well. The
File, Options and Help menus lie inside the stage below the bar with their
last row reachable. The page's own modal dialogs (Back Up, Report a Bug and the
error box of Web > Web Fun Pack, whose command `0x4e4f` the check posts to the
game's main window because the page's Web menu shows links of its own) are held
to the screen, which is their design.
The Go To popup is then opened once at each phone size, by the Adoption
Center's own Go To button in that room and by the Case's in the others: every
row is at least 44 pixels high on the screen and the popup lies inside the
frame; where its list is taller, a finger moved 150 pixels up over it scrolls
it, and the list still has that place 0.7 seconds later; every row, brought
into view, lies inside the frame and on top; the Custom Scenes submenu's rows
are as high and it lies inside the frame; and a touch on a room's row travels
there (Family Room, Adoption Center, Family Room, Wild West, whose row is below
the fold sideways, and Adoption Center again).
The game is then closed with its own Exit, and at 412 by 915 and 844 by 390
Local Files, opened from the page's own File menu, lies below that menu's bar
on the screen and its Close is touched. Last, a second browser, launched
without the touch-device arguments, opens in a 1200 by 900 context without
touch the same thirteen dialogs and panels, and Go To: none carries a
style of the phone layout, Go To's rows are 29 pixels high, and its picture
(`1200x900/go-to-popup.png`) is kept for comparison between runs. The check
collects every finding and fails at the end if there is one.

Both runtimes pass with no finding. That result was taken while the check
opened Options > Screen Saver Options for its message box, a row the browser
page no longer offers (`web/shared/ui-availability.js`); the check with the Web
Fun Pack box has not been run. Served the two changed modules as they
were before (`--before-source`, request routing), the same check reports 213 findings:

| Size | Before | After |
| --- | --- | --- |
| 412 by 915, 390 by 844 | General, Sound, Cheat and Hosts Options and Local Files 14 pixels over the menu bar and 44 below the stage, over the touch bar's first row (Debug Options 17.5 below at 390 by 844); How To Order and Startup Screens 14 over the menu bar | all inside |
| 360 by 640 | the same, and Debug Options and Voice Commands too; Mods 12.5 and How To Order 30 below the stage | all inside |
| 844 by 390 | General Options, every panel, both Intro pages, About and the Licence window 14 over the menu bar | all inside |
| 640 by 360 | the same, and every panel and both Intro pages 84 pixels past the stage's right edge, over the touch bar's column | all inside |
| game closed | Local Files' title bar under the page's File menu bar (its top 14 pixels above the bar's bottom edge) | below the bar |

About Area was inside the frame at every size before as well, and the three
menus and the page's modal dialogs were inside their bounds. At 1200 by 900
the thirteen rectangles are the same, to the pixel, before and after.

The Go To part and General Options' place came with two later changes to the
same module: Go To shown larger on a small screen
([How the popup menus look](../interface/menus.md#how-the-popup-menus-look)) and General
Options keeping its scrolled place when the page is fitted again
([Small-screen game layout](../interface/touch-and-phone.md#small-screen-game-layout)). The whole
check passes on both runtimes with no finding. Served the module as it was before
the Go To change (worker), it
reports 12 findings, all about Go To:

| Size | Before | After |
| --- | --- | --- |
| 412 by 915, 390 by 844 | rows 29 pixels high; the popup (631 pixels) fits in the frame | rows 44 pixels high; the popup fills the frame's height (769 and 698 pixels) |
| 360 by 640 | rows 29 pixels high; the popup 6 pixels below the frame (500 pixels in 494); the last four rows (Desktop to Exit), brought into view, end 3 to 5 pixels below the frame; the Custom Scenes submenu opened and was gone 0.6 seconds later | rows 44 pixels high, all inside the frame |
| 844 by 390 | rows 29; 6 below the frame (358 in 352); the last nine rows (Snow Scene to Exit) end 5 below it | rows 44, all inside |
| 640 by 360 | rows 29; 6 below the frame (328 in 322); the last ten rows (Haunted Mansion to Exit) end 5 below it | rows 44, all inside |

After the change the list is taller than the frame at every size (629 of its
own pixels, 954 on the screen); the finger's 150 pixels move it by 89 of its
pixels (135 on the screen); the submenu's one row, "There are no Custom
Scenes" (no playscene in the fresh profile), is an ordinary 44-pixel text row;
and each touch on a room's row travels there. At 1200 by 900 Go To is the same
before and after on both runtimes: the same rectangle (145 by 631 pixels),
29-pixel rows, no transform and the same picture (SHA-256 beginning
`ee1d898e402b9c98`). A one-off probe
at 360 by 640 set the list to
100 pixels and then fitted the page again twice, by a node added to the game
area and removed and by a screen 600 pixels high: the list kept 100 after each
on both runtimes, and with the module from before the Go To change it went
back to 0. The Pick A Pet breed window, measured by another one-off probe at
412 by 915 and 844 by 390 after the change, keeps its 18- and 19-pixel rows
and 11-pixel text.

Served the module as it was before both changes (worker), the check reports at 412 by 915,
its first case, that General Options' list did not keep its place when the
page was fitted again and that the touch on Cancel did not close the dialog;
the dialog stays open, the Options menu is disabled, and the run stops at the
next case. A one-off probe on the main thread at 412 by 915 (Cancel as the page's first
touch) shows the order of events with the earlier module: `pointerdown` and
`pointerup` reached Cancel, the touch fitted the page again, which put the list
back from 909 pixels to 0, and the `click`, 4 milliseconds after `pointerup`,
reached the top part of the list in place of Cancel, so the dialog stayed
open. With the change the page is fitted again at the same touch, the list
keeps 909, the `click` reaches Cancel and the dialog closes in 0.03 seconds. A
second probe (`probe_general_keep.py`, main) scrolled the list to 400 pixels:
with the earlier module a node added to the game area, and a shorter screen,
each put it back to 0, and with the change it stays at 400; touching seven of
the port's check boxes twice each fitted nothing again and kept the place with
either module. In the check the list keeps 961, 1,032, 1,236, 1,378 and 1,408
pixels (OK brought into view) at the five sizes, on both runtimes.

`tests/petz/browser-mobile-layout.test.mjs` and
`tests/petz/browser-mobile-layout-arrange.test.mjs` and
`tests/petz/browser-licence-dialog.test.mjs` with `tests/petz/browser-help-content.test.mjs`
(13 tests) pass. The earlier checks of the same layout pass with the change:
`check_browser_mobile_layout.py`, `check_browser_mobile_general_layout.py`,
`check_browser_mobile_options_layout.py`, `check_browser_mobile_naming_layout.py`,
`check_browser_mobile_profile_layout.py`, `check_browser_mobile_native_popup.py`,
`check_browser_mobile_paint_popup.py`, `check_browser_adoption_keyboard.py`, and on
the worker runtime `check_browser_mobile_general_options.py`,
`check_browser_native_licence.py`, `check_browser_phone_zoom.py`,
`check_browser_intro_next.py`,
`check_browser_mobile_game.py` and `check_browser_phone_panel_scroll.py`. The last
one looks for a point of Local Files' body whose nearest scroll box is the body
itself; at 390 by 844 the shorter window leaves such points only at its edges
(its two lists fill the middle), so the points it tries now include the rows
near the body's top and bottom. `check_browser_mobile_pledge_layout.py` stops
before its first assertion, three runs of three: its own file server refuses
connections while the fixture's modules load (`net::ERR_CONNECTION_REFUSED`
for modules unrelated to the layout). Run with a listen backlog of 128 in a
wrapper, the same check passes.

With the Go To and General Options changes the two layout test files pass
again (5 and 3 tests), and these pass, one at a time:
`check_browser_phone_zoom.py`, `check_browser_mobile_general_options.py` and
`check_browser_phone_panel_scroll.py` on both runtimes, and
`check_browser_mobile_native_popup.py`, `check_browser_mobile_paint_popup.py`
and `check_browser_mobile_general_layout.py`.

At a real start (no `skipPregame`, a one-off run) the Welcome page was measured
on an emulated phone before the game's window exists: the page shows no touch
bar and no menu bar then; sideways the Welcome page lies inside the fitted
game's width (26 to 506 of the game's 8 to 524 at 844 by 390, where it reached
182 to 662 before, past the game and over the column kept for the bar), and
upright it reaches below the fitted game as before (16 to 536 at 412 by 915,
the fitted game ending at 295).

Local Files at 390 by 844 (one-off probes, worker runtime): its body is
627 pixels high and holds 1,079, so its lower part (the drop area, the list of
added files and the usage line, the last) lies under the footer until the body
is scrolled. A finger moved 300 pixels up scrolls it by 285; scrolled to its
end (452), or with the usage line brought into view, the line lies wholly
above the footer and on top.

Limits: Chromium emulation on a desktop machine, headless and without a GPU; no
physical phone, no browser tool bar that hides and returns, and nothing here
was run against a deployed site. Dialogs that need a pet or a toy (Petz
Profile, adoption naming and Rename, the adoption certificate, Petz Photo) are
placed by the same code and were not opened on the production page by this
check; nor were the rehoming and vase windows, which are panels of the same
kind. General Options' Help button is brought into view but not pressed. The
Custom Scenes submenu was opened with no playscene only: a submenu listing
playscenes, whose rows are drawn like Go To's, is shown larger by the same code
but was not measured.

What the closed game holds after this check: nothing. Before the About Area
correction it held five bitmaps (9,500 bytes) and five heap allocations, on
both runtimes and with the earlier modules as well: five copies of the
Adoption Center's menu icon (25 by 25 pixels at 24 bits, 76-byte rows, 1,900
bytes each), one for each time the check opens About Area. Dialog 190 loads
the icon on every paint and the original never deletes it; the port deletes
it once `41a0a0` has drawn it (see
[bug fixes](../interface/bugs/original/about-area-leaks-its-icon.md)).
A one-off probe (the check's own helpers at
412 by 915) opened one dialog in a fresh session and then closed the game,
for each of the thirteen dialogs and panels, the three page dialogs and for
none, on each runtime, before the correction:

| Opened before the game's Close | Owned bitmaps (bytes), main | worker |
| --- | --- | --- |
| About Area, once | 1 (1,900) | 1 (1,900) |
| About Area, three times | 3 (5,700) | 3 (5,700) |
| each of the other fifteen, or nothing | 0 | 0 |

The heap allocations and bytes of the closed game equalled the bitmap counts
in every row. Served a copy of `browser-surface-platform.js` that records each
bitmap's creator (request routing; read on the main thread, where the closed
game's runtime can still be read), the leftover was the bitmap made by
`createDIBitmap` for `native-adoption-thumbnail-bitmap.js`, called through
`native-oberon-menu-bitmap.js` (`lookup`, `icon`) from the About Area paint in
`native-about-dialogs.js`. The check's `check_held` requires every owner of
the closed game to be zero (graphics, heap, stack, audio, watchers, windows,
display, messages, mixers and input) and reports anything else as a finding.

With the correction the check at first stopped at its first
step on both runtimes, before any dialog opened: at 412 by 915 the touch bar
was not shown. The emulated coarse pointer had been lost
([above](#the-emulated-coarse-pointer)): the page reported `maxTouchPoints` 1
but neither `(pointer: coarse)` nor `(any-pointer: coarse)`, so the bar had no
height while the page kept its room (the stage ended at 851 of 915). Launched
as a touch-primary device, the check passes with no finding on both runtimes
(on the JPEG XL asset tree; At each
phone size the page reports a coarse pointer and the bar is there before any
touch, 96 pixels high below the game or 148 wide beside it, as in the earlier runs.
General Options keeps its place (961, 1,032, 1,236, 1,378 and 1,408) and its
Cancel, the page's first touch, closes it. About Area is opened and closed at
all five sizes, and the closed game holds no bitmap, heap allocation, stack
frame or other owner.

`tests/petz/native-about-dialogs.test.mjs` drives the paint on a real surface
platform: each paint deletes its 1,900-byte icon right after drawing it, no
bitmap is owned after any paint, and a null icon is neither drawn nor
deleted; this test and the paint-order test fail on the code before the
correction. `tests/petz/test_native_help_menu.py` pins that neither the procedure
(`40c140..40c350`) nor its drawing helper (`41a0a0..41a38b`) refers to the
`DeleteObject` import. Limit: the icon's size is the Adoption Center's;
About Area was not opened in another scene by a check that then closes the
game.

### Game top edge

`tests/petz/check_browser_game_top.py --runtime main|worker` plays on a 1200 by 900
desktop page with a mouse, an upright phone (390 by 844) and a phone held
sideways (844 by 390), both with CDP touch events. In each, the page's game
view (`data-game-view`) starts at the menu bar's top edge, the workspace sits
26 native rows above it (scaled on the phones), and the shown game is 742
native rows tall; the workspace is still 1024 by 768, the main window's
rectangle is still 0, 0, 1024, 768, its caption strip holds no text and the
only buttons in the window are the menu bar's. A press at three client points
reaches the game at the client point under the pointer, and the cursor the
game reads is that point plus (2, 48), within one pixel of truncation. The
File menu, General Options and the Go To list open below the view's top edge.
On the desktop, General Options dragged by its caption 900 pixels upward
stops with its frame at the view's top edge and its caption below it.

`tests/petz/browser-window-platform.test.mjs` "a window bound with shownTop…"
checks that a window the game puts at row 0 is drawn at row 26 while
GetWindowRect still returns row 0, and that a window bound without it is
drawn where its rectangle says. `tests/petz/browser-caption-drag.test.mjs` "inside
the page's game view…" checks the drag limit at the view's top, at full and
half scale. `tests/petz/browser-mobile-layout.test.mjs` fits a 1024 by 742 box
(a phone held sideways at 844 by 390 is 374/742 of native size).

Measured once with an ad hoc probe (main runtime, 1200 by 900, not a
committed check): the port panels open with their tops below the view's top
edge (Cheat Options, the tallest at 718 pixels, 12 pixels below it), and the
Go To list, the tallest popup at 20 rows, is 631 pixels tall. The Postcards
dialog, whose template puts it at the game area's top left corner, was not
opened; the shownTop unit test covers that placement.

With the caption strip hidden, these pass on both runtimes:
`check_browser_phone_zoom.py`, `check_browser_touch_bar.py`,
`check_browser_mobile_game.py`, `check_browser_case_search_shrink.py`,
`check_browser_mobile_general_options.py` and `check_browser_intro_next.py`;
`check_browser_mobile_pet.py`, `check_browser_mobile_arrows.py` and
`check_browser_debug_crash_report.py` reach `"status": "passed"` on both, then
stopped on their source pins because other files in the tree changed during
the run. The fixture layout checks (`check_browser_mobile_layout.py`, the
general, options, naming, pledge, Profile, native popup, paint popup,
confirmation, picker and file transfer checks) and
`check_browser_native_application_page.py` pass. The crash report's game
screenshot starts at the view's top edge, so the debug crash check reads its
sample pixel relative to that edge. The Arrow keys pad, when opened or closed,
now refits the phone layout; before, an opened pad pushed the bar's lower
arrow below an upright phone's screen and `check_browser_mobile_arrows.py`
failed on its bounds.

## Touch arrow keys and native car driving

`tests/petz/check_browser_mobile_arrows.py` passes with an empty roster in MAIN and
WORKER. It unlocks toys through the current public Cheat Options Toys tab,
travels to the Family Room and locates the Red Toy Car by its exact Case asset
path and filtered row mapping. Menu setup uses ordinary public mouse actions;
car acquisition/drop and pad presses use trusted Chromium CDP touch events.
No car state, goal, physics, clock or RNG value is written by the fixture.
The check also covers when the Arrow keys button is offered: the game's
snapshot reports no Red Toy Car in the room while the car is only listed in
the Case, and reports one once it has been dropped in the room, after which
the button is tapped. While the player carries the car out of the Case the
snapshot already reports it and the button is already shown (observed in both
runtimes; the check only requires the two to agree there). The pad's keys are
asserted to form a cross. 

Both runs observe native forward goal 1 with the keyboard hold counter at 20,
positive speed and changed position. A held Right arrow reaches native turn
goal 4, changes heading from 1 to 2 and uses `TurningSWNW`. Touch release and
cancellation clear the touch key owner while a separately held physical Right
key remains held. A real pause rejects pad presses. General Options also
rejects them while its native frame remains pending (one frame, 88 bytes),
without taking foreground focus away from the dialog. Both runtimes finish
with a strict zero-owner native Close.

`portrait-pad.png` and
`landscape-pad.png` show the real game and pad at 390×844 and 844×390. All arrow
targets are 44–49.3 pixels wide and 52 pixels high and are reachable within the
viewport after scrolling. The landscape Close button can require further page
scrolling; this does not claim that every control fits simultaneously. The
original keyboard hint remains unchanged.

The 79 unique focused Node cases cover the input/platform and page contracts,
all four original car keyboard branches, native key priority and the original
20-decision release delay, separate physical/touch ownership, multi-contact
release, collapse/blur/disposal, actual MAIN and host/worker command routing,
and rejection while stopped, busy or a native task is pending. The existing
input and UI suites remain green. A separate Python regression checks exact
source reversal of the served-only snapshot accessor and executes that module
to prove snapshot reads neither mutate keys nor consume `GetAsyncKeyState`'s
low bit. This accessor only returns a copy of the touch-key Set.

```powershell
node --test tests/petz/browser-mobile-arrows.test.mjs tests/petz/browser-mobile-controls.test.mjs tests/petz/browser-application-input-platform.test.mjs tests/petz/browser-application-client-input.test.mjs tests/petz/browser-shell-i18n.test.mjs tests/petz/ui-availability.test.mjs tests/petz/browser-i18n.test.mjs tests/petz/browser-app-bootstrap.test.mjs tests/petz/native-red-toy-car-goals.test.mjs
python -m unittest tests.petz.test_browser_mobile_arrows -v
python tests/petz/check_browser_mobile_arrows.py --runtime worker --out <new folder>
python tests/petz/check_browser_mobile_arrows.py --runtime main --out <new folder>
```

These are Chromium mobile
emulation results, not physical iPhone Safari or Android Chrome acceptance,
soft-keyboard proof, pet-bump coverage, or actual browser testing of all four
arrow directions. Native assets and the original car behavior remain unchanged.
