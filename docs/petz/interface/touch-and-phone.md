# Touch input and phone layout

[Documentation](../../README.md) | [Interface](README.md)

How touch input is turned into the game's mouse input, and the layout used on a phone.

## Bugs

- [Phone layout refresh blocked page startup](bugs/port/phone-layout-refresh-blocked-startup.md)

## Touch gameplay input

Devices whose primary pointer is touch (`(pointer: coarse)`: phones and
tablets) show the touch bar. A desktop or laptop
that only has a touchscreen (mouse as primary pointer) shows it from the
first actual touch press, not merely because the screen can be touched.
Debug Options can show or hide it on any device until the page is reloaded.
The bar lies outside the game and never covers it: below the game on a wide page,
a tablet and an upright phone, and in a 148-pixel column beside the game on a
phone held sideways (see [Small-screen game layout](#small-screen-game-layout)).
Its labels cannot be selected, and a pressed button is shown filled. There is
one mode button, Lift / right-click. Released, a touch is the native left
button; pressed, the next touch on the game is the native right button, for
pet lifting and right-button toy actions. Lift lasts for one gesture: the
touch that starts in the game while it is pressed keeps the right button until
it is released or cancelled, and the button is then released. Pressing the
button again releases it without a gesture. Touches on the bar, on menus and
on dialog buttons do not use it up, and neither does a touch the two-finger
zoom takes over (see [Phone mode](#phone-mode)). The native button chosen at
the start of a gesture stays fixed through it, except that a finger held still
on a pet becomes the right button (below). One primary contact controls gameplay; other contacts
cannot move a held object's cursor. Releasing ends the native button press, and
cancellation, lost capture or window blur clears held input. Two taps within
500 ms and 24 CSS pixels of each other produce the native double-click action,
unless a touch outside the game comes between them (on a panel of the page over
the game, such as a dialog's Cancel, or on the bar): as a click in another window
does on Windows, it makes the next tap a new single tap. A touch that moves more
than 10 CSS pixels, or is held longer than 500 ms, does not count as a tap. Both distances are measured on the screen, not in game
pixels, so they are the same fingertip size at every game scale.

**A finger held still on a pet lifts it** (port addition). A touch that stays
within 10 CSS pixels of where it landed for half a second becomes the right
button where the original's right button lifts a pet: the pet is picked up by
the scruff and follows the finger until it lifts, as with Lift. The left press
reaches the game the moment the finger lands, as for every touch, so for that
half second the pet is petted, as a held left button pets in the original; a
quick tap starts petting too, with the same reward and interaction record.
Then the game sees the right button pressed at the same place and the left one
let go, as a mouse player does it. The switch happens only when the game
answers, at that moment, that a right press there lifts a pet and that the left
press started nothing else: the pet that has the pointer (the one in front) is
in the room the player is in and its own pick-up test passes there (inside the
square around its scruff that the original tests), the hand holds nothing, no
tug-of-war is under way, and the point is not on the Case, whose buttons act
when the finger is lifted. Everywhere else the touch stays the left button:
holding a toy still in front of a pet keeps it in the hand, and a drag stays a
drag. The original's other right-button actions (a picture frame's Select a
Picture, the Paint Can's colours, and the Editor's outline, path and
sound-list menus) and the port's Vase room list start with a left press that
has already picked the toy up, begun a drag or toggled a row, so they keep the
Lift / right-click button, as does a pet behind the Case; Lift also lifts a pet
without petting it first.
A touch with Lift pressed, the held finger on the camera button (Picture
Gallery) and the mouse are unchanged, and the switch gives no vibration. See
[the long-press checks](../testing/touch-input.md#touch-long-press-on-a-pet).

The optional Arrow keys pad provides four holdable buttons for the Red Toy Car's
original keyboard driving, laid out as a cross (up over down, left and right
beside the empty middle); a held arrow is shown filled. Nothing else in the
game reads the arrow keys, so the bar offers the Arrow keys button only while
a Red Toy Car is in the current room: taken out of the Case, including while
the player is carrying it. The page reads this from the game's state twice a
second, so the button follows the car within about half a second. When the car
leaves (put back in the Case, or the player goes to another room) the button
and pad go away and held arrows are released; a pad that was open is open again
when a car returns. Opening or closing the pad refits the page, so in phone
mode the bar, pad included, stays on the screen. Expand it while the game has focus; presses do not
steal focus from a native dialog or reactivate a paused game. Touch arrows and
physical keyboard arrows have independent ownership. Release, cancellation,
lost capture, blur, hiding the page, collapse and shutdown clear touch holds. Switching apps releases an armed Lift. If a touch lift or a mouse drag is already in progress, hiding the page cancels the game’s pointer capture even when no blur or button release arrives. The next press can start a fresh drag. Targets are at
least 44 pixels; expanded controls can use page scrolling in landscape. The
original in-game keyboard hint remains unchanged. See
[touch arrow verification](../testing/touch-input.md#touch-arrow-keys-and-native-car-driving)
for MAIN/WORKER Chromium emulation and its physical-device limits.

Coordinates retain the native logical scale when the displayed game is resized.
Gameplay clients suppress single-finger browser panning while permitting pinch
zoom. A browser-owned zoom gesture cancels held game input; ordinary DOM menus,
buttons and file inputs retain normal taps. The touch toolbar is hidden
on desktops until the screen is touched. See [touch verification and device limits](../testing/touch-input.md#touch-input-adapter-and-audio-activation).

Window captions, resize grips and scrollbar drags keep the contact that started
them; a second finger cannot move or finish that gesture. Sliders discard a
cancelled release rather than consuming the next tap. In the Editor's sound
list, Lift / right-click opens the native right-button action; with Lift
released a touch keeps ordinary list selection. See [control touch verification](../testing/mobile-layout.md#touch-input-for-window-and-editor-controls)
for the tested scope.

### Phone mode

Phone mode is the fitted small-screen layout (a page narrower than 1056
pixels) on a device that can show the touch bar. A wide page, and a narrow
desktop window without touch, are not affected by anything in this section.

**Room view.** The touch bar switches between **Scale to Screen** and
**Native Room**. Scale to Screen fits the complete selected room without
cropping, including a widescreen room when enabled. Native Room uses the
original small-room layout and adjusts its visible sides and lower boundary
to the available space. Very small screens scale that view to retain a usable
play area. Rotating the phone updates these boundaries. The choice is saved
on the device separately from the desktop Widescreen Playrooms preference.
The room switch is hidden in the Playpen, which already adapts its stage.

**Bar placement.** On an upright phone the bar is held at the bottom of the
screen, under the thumb, with the fitted game at the top; sideways it is the
column beside the game. The page does not answer an overscroll (a downward
swipe that would reload it).

**The stage.** While the game's window exists, the game's area is all the
room the page has for it: from the top of the screen down to the bar on an
upright phone, and across to the bar's column sideways. Where the fitted game
does not reach, the stage is dark (`#16181a`). A tall menu, a popup the game
opens (the Go To list, a right-click menu), a dialog or a panel therefore
always lies inside the game's own area instead of over the page beside or
below the fitted game. Before the game's window exists (the Intro pages) the
page is as it was.

**The frame for dialogs and panels.** The frame is the stage below the menu
bar's 22-pixel row. A dialog the game opens, a port panel (Sound, Cheat, Hosts
and Debug Options, Voice Commands, Mods, Local Files, the rehoming and vase
windows, the Licence window) and a popup never cover the menu bar and never
reach past the stage's edges, so the touch bar stays uncovered: both of its
wrapped rows on a narrow upright phone, and its column on a phone held sideways. One
that is taller than the frame is as tall as the frame less 8-pixel margins,
and its content scrolls inside it; its title bar, its close button and its
last buttons (OK, Cancel, Close) stay inside the frame. A menu of the bar is
at most as tall as the stage below the bar and scrolls. Without the game's
window (the Intro pages of a start, and the page before Run and after Close)
there is no stage and the page shows no touch bar: an Intro page and Local
Files, which the page's own File menu opens then, are placed in the same room,
Local Files below that menu's bar; upright they reach below the fitted game,
and sideways they are no wider than it, clear of the column kept for the bar. The
page's own modal dialogs (Backup and Restore, Report a Bug, a message box
of the game) are not part of the game area: they cover the page and are held
to the screen. See
[the frame check](../testing/touch-input.md#dialogs-and-panels-inside-the-game-frame-in-phone-mode).

**The magnified view.** The minus and plus buttons select 100%, 125%, 150%,
200%, 300% and 400% of the current room view. Tapping the percentage resets
to 100%. Two fingers on the picture pinch it larger or smaller about the
point between them and drag it. Zoom changes the camera, not gameplay
boundaries or object positions. Switching room modes resets zoom. The
window onto the picture starts as the fitted game and grows with the picture
into the stage: downward on an upright phone, sideways next to
the bar's column on a phone held sideways, so a magnified game fills the
screen. The picture always covers its window. While a finger holds something
within 28 pixels of the window's edge the view moves that way, 8 pixels a
frame, and the game is told the finger's new place in the room, so a toy can
be carried across a magnified room. The view is not remembered across a
reload. Desktop presentation uses its usual room layout.

The [phone layout component tests](../../../tests/petz/browser-mobile-layout-arrange.test.mjs)
cover mode changes, rotation, toolbar space and stable gameplay boundaries
during zoom. [Artwork loading tests](../../../tests/petz/browser-wide-room.test.mjs)
cover cancellation when Native Room replaces a pending widescreen load.
The updated [gameplay check](../../../tests/petz/check_browser_phone_zoom.py)
requires separate browser acceptance. Component checks do not establish
physical-phone or gameplay acceptance for the new controls.

Hiding the tab or leaving the page ends the active pinch or edge drag and cancels its queued movement. Returning to the same page preserves the zoom and scroll position. A fresh finger can drag immediately. The phone layout DOM tests cover both a hidden tab and a cached page return at twice the normal size.

Only the picture is magnified. The menu bar stays at the top of the window
(as wide as the window) with its menus, native dialogs and the port's panels
keep their own small-screen layout, and the touch bar stays where it is. A
popup the game opens at a point of its picture (a right-click menu, the Go To
list) opens at that point of the magnified view.

**Typing in a port dialog.** The Report a Bug dialog
([Help menu](help-and-profile.md#help-menu)) lies over the whole page, like the crash popup,
and keeps inside the part of the screen the browser shows: when the
on-screen keyboard opens it shrinks to the space above the keyboard and
scrolls the box being typed in into view.

**The game is not told.** Its window and client area keep their native size
and position. Magnified, the client element's box becomes the shown part of
the picture, drawn larger and scrolled to that part, so its on-screen
rectangle is exactly the window. A touch is mapped as always through that
rectangle, with the client's scroll offset added, to the native point shown
under the finger; the cursor position the game reads is mapped the same way
(the page publishes the view as `data-view-zoom` on the game area). When the
second finger lands, the first finger's native press is taken from the game
without acting on whatever lies under it. Once the game has seen the button
down, the press comes up as one the player slides off the window before
letting go: for that one update the game's cursor point is outside the
window (the cursor the browser shows does not change), so no button under the
finger acts (Adopt Now, Go To, Pick A Pet, the Case's buttons). A toy or pet
the finger was carrying is let go where it hangs instead: the cursor point
stays the last one for that update, so the release does not throw it. Other
cancellations (the browser taking a touch away, a lost capture, the page
losing focus) end the press where the pointer is, as before. An armed Lift is
not used up by any of this.

**Scrolling a port window.** A port window over the game (the Licence window,
Local Files, the rehoming lists and side panel, the Jukebox, Mods, Cheat
Options and the other option panels) scrolls its lists and text with a finger
and with the wheel, upright and sideways, also where it lies over the game's
picture. On the picture itself both stay the game's: the browser does not pan
for a finger there (two fingers belong to the magnified view), and the wheel
over the picture is the game's WM_MOUSEWHEEL and does not scroll the page. The
page itself never scrolls. The layout is fitted again only when something has
changed: the game area's contents, the stage's size, or the size of the part of
the screen the browser shows. To measure, the fit puts the page's desktop
styles back for a moment; where scroll bars take room (a desktop browser's, not
a phone's) the page's own scroll bar then comes and goes, which the browser
reports as a resize of that part, and a resize to the size the layout was
fitted for is not a change. In phone mode the page also stays a flex box from
one fit to the next (it is measured as a column, which places the game as the
desktop's block does). Both rules keep scrolling working: when the page turns
into a block, even for a moment, the browser rebuilds the layout of the whole
page, which gives every scroll box a new identity in its compositor, and a
scroll the compositor has asked the page about meanwhile is dropped, or stops
where it is if a finger is already moving it. A port window's list where
scroll bars take room is such a box; fitted again on every frame, it could not
be scrolled at all.

**Full screen.** Where the browser lets a page go full screen
(`document.fullscreenEnabled`; not an iPhone's browsers) the bar has a Full
screen button that hides the browser's bars, pressed while full screen.

**Download and save icons.** The menu bar's two icons are the touch bar's two
buttons after Zoom here, 44-pixel targets with the same pictures 12 pixels apart
(see [Download and save icons](menus.md#download-and-save-icons)).

See [phone mode checks](../testing/touch-input.md#phone-mode) for what was verified, in
Chromium emulation only.

### Small-screen game layout

Navigating away cancels a held touch or mouse drag, releases the directional pad and keyboard controls, and clears the simulated cursor pull. This also works when the browser sends `pagehide` before blur or a visibility change. The next press can start a new gesture after Back. Component tests cover this event order. In worker mode these callbacks are delivered through the window bridge and can run when the worker resumes. Physical phone navigation remains to be checked. While the exit confirmation is open, the touch car controls and backup reminder wait. Cancelling the confirmation resumes both checks even if the dialog was open longer than their polling intervals. Confirming the exit ends the checks. To decide whether to show the touch driving pad, the main runtime checks the room for a Red Toy Car. The worker uses its last published result. This half-second check avoids collecting a full diagnostics snapshot.

The game keeps its native 1024 by 768 coordinate space while fitting the
visible play area, the 1024 by 742 the page shows without the caption strip
(see [The page around the game](../../interface/page-and-windows.md#the-page-around-the-game)), to the
viewport. Below the fitted game the page keeps 64
pixels for the touch bar's row (on a touch device the row is held at the
bottom of the screen). On a device that can show the touch
bar, the page instead puts the bar in a column beside the game when that
leaves the game larger: on a phone held sideways the game then uses the full
height (516 by 374 pixels at 844 by 390, where it would be 439 by 318).
In the Playpen the stage follows the same space
([the Playpen page](../../interface/page-and-windows.md#the-playpen-page)): it is that space at one game pixel per
CSS pixel, never smaller than Petz 4's smallest Playpen window (560 by 440), and fitted the same way, with the touch
bar where it is for a room. At 390 by 844 the stage is 560 by 798, shown at 374/560. At 844 by 390 the column beside
it shows the stage larger, 672 by 440 shown at 374/414. The
fitted game is scaled as a whole and raised by its unshown rows, which the
game view clips at its top edge only, so menus, popups and dialogs can still
reach past the fitted game; dialogs, panels and popups the layout places are
placed below that edge. The page's
own overlays (Run, loading and status lines, the idle File menu) cover the
shown game, not the empty space next to it. Menus and browser settings remain separately
bounded, and a browser panel's scrolled lists keep their place each time the page is fitted
again (a game notice appearing, for example). The rows of the File, Options, Web and Help menus are
44-pixel touch targets on a small screen; the menu bar keeps its height. A menu that would reach past the bar's right
end (Help, the last heading, on a narrow phone) opens moved left so that it ends there. General Options reflows its existing native controls into a scrollable
column with 16-pixel text and 44-pixel rows; Cancel and OK keep their normal
behavior, and the scrolled column keeps its place each time the page is fitted
again. It opens below the menu bar's row, which stays in view, and later native modal dialogs
retain their higher layer. Reflow also works when optional browser controls
are hidden; native click handlers and scroll access remain intact. Desktop
sizing restores the original layout. Sound, Hosts, Cheat and Debug Options also
use 16-pixel text and at least 44-pixel controls on small screens. Sound labels
sit above their sliders; Hosts uses one scrollable body, and footer actions
remain reachable. Panels use the width of the room the page has for the game
(on a phone held sideways, what the touch bar's column leaves), up to 480 pixels,
rather than the narrower scaled game width, and its height below the menu bar's row
(on a phone, see [Phone mode](#phone-mode), "The frame for dialogs and panels"). Existing live
previews and Cancel behavior are unchanged. Browser-rendered native message
boxes use 16-pixel text and at least 44-pixel response buttons on small screens,
with wrapping and scrolling for long messages. Original response IDs, default
focus, Enter and Escape behavior remain intact; desktop sizing stays classic.
See [confirmation checks](../testing/mobile-layout.md#mobile-native-confirmation-dialogs).
Petz Profile reflows its existing controls into a scrollable panel with
16-pixel text and 52-pixel action buttons. The original portrait bitmap and
native drawing coordinates are preserved. Rotation keeps the comment, text
selection and focus; the focused editor remains visible when the viewport
shrinks. Desktop sizing restores the authored layout. See
[Profile checks](../testing/mobile-layout.md#mobile-petz-profile).
Adoption naming and Rename also reflow their original text and controls.
Both name fields, OK/Cancel and the adoption random-name button use 44-pixel
targets with readable text. Input identity, focus and selection survive
rotation; the original filtering, validation and commands remain responsible
for names. See [naming checks](../testing/mobile-layout.md#mobile-adoption-naming-and-rename).
The adoption certificate keeps its original painted page at a readable size
inside a view that scrolls horizontally and vertically. Its original Adopt
and Don't Adopt buttons remain visible below the page with 44-pixel targets.
Desktop sizing restores the original certificate layout. See
[certificate checks](../testing/mobile-layout.md#mobile-adoption-certificate).
The Intro pages (Welcome, the gift page and How To Order) become one column:
the page's picture shrunk to the panel width, its texts at 16 pixels, the
Welcome page's Discord link and the page's own buttons as 44-pixel targets,
two to a row. While an original dialog waits for the player during startup,
the page's "Starting…" line is hidden so it does not lie over the dialog.
Other native dialogs retain their
authored control geometry and bounded scaling. See
[browser Options touch checks](../testing/mobile-layout.md#mobile-browser-options-panels).
The native open-file and picture pickers also use bounded, scrollable mobile
layouts with 16-pixel text and 44-pixel file/action controls. Selected files
survive rotation and desktop resizing; native filters, generic file bytes and
picture normalization keep their existing behavior. Desktop controls retain
their classic size. See [picker checks](../testing/mobile-layout.md#mobile-native-file-and-picture-pickers).
File backup and restore dialogs also use 16-pixel text and at least 44-pixel
controls on small screens. Long labels wrap, content can scroll, and wide
viewports retain the classic desktop styling. Rotation preserves the selected
file and existing dialog; downloads retain their direct user-gesture link.
See [idle mobile File checks](../testing/mobile-layout.md#mobile-file-transfer-readability-and-touch)
and [running-game mobile restore](../testing/mobile-layout.md#mobile-file-restore-while-the-game-is-running)
for the accepted Chromium emulation scopes. In the running WORKER check, native
No preserves the selected restore file; Yes closes and reloads with exact saved
pet/photo bytes. The destination is the running Adoption Center with no adopted
pet admitted. This lifecycle check predates the confirmation CSS change; the
separate confirmation checks establish the later styling. It is not an
active-pet interaction test. Final footer access uses document scrolling before touch;
physical devices, operating-system pickers and touch swiping remain unverified.
Pinch zoom is permitted
and does not cause the fitting helper to shrink the game again. See
[General Options touch verification](../testing/mobile-layout.md#mobile-general-options-reflow)
and [device limits](../testing/mobile-layout.md#mobile-game-layout-and-pet-interaction) for the
MAIN/WORKER checks and Windows WebKit audio limitation. Physical-phone acceptance
remains pending.

If the browser requires activation before playing sound, startup shows a
Start game button. Tap it or activate it with the keyboard to enable sound and
continue. Failed activation keeps the button available for another attempt;
the native game does not run before audio is ready. This applies even when the
original Intro screens are skipped. Later audio interruptions can retry on a
new pointer or keyboard gesture.

## Further touch behaviour

Single behaviours of touch input and of start-up on touch-only devices, each with its check. None of them has been
tried on a physical iPhone.

- **Steering arrows.** Each steering arrow stays pressed until its last contact ends. A Red Toy Car test transfers
  steering between two fingers, exercises lost capture and checks the native release. Hands-on steering on a device
  has not been tried.
- **Interact and Lift** check movement through finger release. The client input tests reproduce a release-only
  drag followed by a tap and verify that the second tap reaches the pet as an ordinary press.
- **Coordinate projection.** Touch input reads the game container's width and height once per coordinate
  projection: the primary-finger move regression measures four dimension reads across the two listeners (eight
  before), with the same native message and cursor position.
- **A drag interrupted by the camera gallery.** Opening the camera gallery during a touch drag releases capture on
  the room, and the layout cancels the queued edge pan when that capture ends. DOM pointer tests cover an
  interrupted drag, a fresh drag afterwards and an unrelated control losing capture.
- **A finger lifted during a room pinch.** During a three-finger room pinch, lifting or cancelling one of the
  original fingers keeps the current zoom and pan; further movement is measured from the two remaining contact
  positions. The last finger cannot start edge panning until a fresh gesture begins. DOM pointer tests cover
  release and cancellation.
- **Cursors on touch-only devices.** Start-up validates the cursor manifest and keeps all 98 native cursor handles
  without creating cursor images. With a mouse or trackpad, a failed cursor image uses the system arrow; other
  frames keep their original hotspots. The release workflow exercises the public game on touch-only WebKit, opens
  the Licence panel by touch and checks that the game continues ticking without allocating an original cursor
  PNG. The desktop-pointer WebKit check starts the packaged game on the main runtime and selects each of the three
  original cursor frames on the game client; it compares the decoded pixels and CSS hotspot with the original
  resource. Local tests cover the inline and packed resource packets. No hosted run of these two checks is recorded
  here.
- **An iPad that presents a desktop user agent.** The page recognises the touch-capable Mac profile and passes its
  one-slot picture codec limit to the game worker before asset start-up. A host and worker check reproduces the
  two-slot selection such a device would otherwise get and verifies the one-slot result. Ordinary desktop Macs
  keep two slots. Memory use in physical Safari has not been measured.
