# Interface control checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about controls of the game window: Escape on popups, the Case's name search and its movement at
higher presentation rates, the closet's filter and wheel, the trackbar wheel, Game Speed, dismissal of the main
menu, Select Skinz, window sizes and keyboard shortcuts. The controls are described in
[Menus](../interface/menus.md) and [Page and windows](../../interface/page-and-windows.md).

Browser checks run the published page in headless Edge with their own storage and real input, end with the game's
Close and need a new folder for `--out` or `--evidence-prefix`.

## Popup Escape

`tests/petz/check_browser_native_popup_escape.py` imports the test male cat built for the run,
starts through the Intro and presses Escape once on each native popup: the
Adoption Center's Go To and Pick A Pet, the Case's Pick A Pet and Go To in the
Family Room, and the Petz Profile's Family Tree popup. Each popup is tried
twice. The first time, Escape is pressed as soon as the panel is attached,
while the worker may still be laying it out hidden. The second time, Escape is
pressed after the panel is shown. Every try must close the popup with that one
press. No `WM_KEYDOWN` `VK_ESCAPE` may reach a game window: the check wraps the
message platform's `postMessageA`, and a positive control first confirms that
Escape on the focused game client is posted. Go To must release Shell `+554`,
and the Petz Profile must still be open. When the popup is already shown, the
keydown must also not propagate past the document. When the worker is still
building the popup, the keydown can outlast the page's bounded event wait
(250 ms) and propagate after the popup has handled it. By then focus has left
the popup, so no game window receives it. It runs in the default worker
runtime; `--runtime main` pins the main thread.

The check then drives the popups' keyboard, with the pointer moved off the menu
first. Every key pressed on a shown popup must stay in the page: none may
propagate past the document, and no `WM_KEYDOWN` may be posted to a game window.

- **Case Go To (Family Room).** It opens with no row highlighted and the panel
  focused. Down, Up, Down, End and Home highlight the first, last, first, last and
  first row. Q and Tab change nothing. Down to the first grayed row, then Enter,
  ends the menu with the scene unchanged.
- **Case Pick A Pet.** It opens with nothing selected. Up selects the last row,
  Down wraps to the first, and further Downs reach the test male cat's row. Shift,
  Home, Q and Right change nothing. Enter takes him out of the Case, which replaces
  the earlier mouse click.
- **Family Tree popup.** Its only row is the grayed "No Family History". X, 2 and
  Tab change nothing. Down highlights the row, and so does a second Down. Enter
  ends the menu with the Petz Profile still open and no new window.

`tests/petz/browser-native-popup-keys.test.mjs` covers the same rules in Node:
submenus with Right, Left and Escape; shared and unique access keys; Alt and F10;
the pointer hold; and the `407cc0` wrap and grayed-row beep.
`tests/petz/test_browser_native_popup_keys.py` pins `408510`, the keyboard hook
`4066a0`/`408bb0` and the `407cc0` hook installation. The last runs passed in both
runtimes.

```powershell
$env:PYTHONPATH='.;tests'; python tests/petz/check_browser_native_popup_escape.py
python tests/petz/check_browser_native_popup_escape.py --runtime main
```

## Case name search

The worker bridge regression `moving the Case search sends position-only overlays through both worker bridges` opens the search and moves the Case horizontally twice. Before the change all three packets carried a style list. The passing check sees that field only on the first packet, which sets the field width to 199 px. The next two placements move the control 10 px each and retain that width. It also checks an older packet with an explicit empty list. Each position-only update avoids two empty array allocations from mapping styles and one empty array in the structured clone. The check exercises both connectors and the presenter with a DOM fixture. Device frame time and total heap use were outside the measurement.

The full `tests/petz/browser-frame-producer-local-plan.test.mjs` suite passed. Its unmatched-display regression exercises the local and worker pose planners. For each planner, three publications compare two drawn pets against a different destination bitmap. The six comparisons still run. Before the change the local planner returned three distinct empty arrays. Both planners now return the same frozen empty array on all three publications. When the two pets match, the next two publications produce independent plans and two-pet headers. This counts allocations in the planner; it supplies no frame-time or device measurement.

The full `tests/petz/browser-frame-motion.test.mjs` suite passed. In `horizontally clipped pet rectangles skip row setup while crossing poses keep their visible pixels`, one pet enters at the left edge and another leaves at the right. The fixture compares every RGBA byte and counts reads of the frame width during CPU composition. Two 48-row rectangles that only touch the screen edge now require 97 width reads across the frame, down from 193. The 96 saved reads correspond to row-offset calculations for empty horizontal intersections. Device frame time was not measured.

When two moving sprites cross, the software compositor now tracks their two depths directly. The two-layer overlap test produced the same four RGBA pixels and reduced temporary Sets from one per composition to zero. A third moving depth supplied by a custom iterator still creates one Set.

The software sprite foreground test compares every RGBA byte across two 16-by-4 frames with moving and stationary foreground owners exchanging depths. Reusing the result for consecutive checks of the same foreground depth reduced moving-owner lookups from 64 to 16. This check measures lookups only. A separate 128-by-36 capture places moving sprites at opposite edges and a stationary foreground post between the old and new rows. The downward sweep copied 2,431 of 4,608 depth words and the upward sweep copied 2,179. Both owner maps and every intermediate RGBA byte matched the expected picture. The output still spans all 4,608 words.

Three worker pose-header checks passed in `tests/petz/browser-worker-frame-retirement.test.mjs`. For a 16-by-64 pet with three complete rows visible at the top or bottom of the frame, the two erase planes previously cloned 6,144 bytes. A single 288-byte buffer now carries both visible strips. The check compares every intermediate RGBA byte after a late pose, verifies that the original planes stay attached, and exercises failed-clone retry. This measures erase-plane payload only.

The Petz Photo dialog test captures a 14 by 10 region in a 64 by 48 window. A native canvas returns 560 RGBA bytes for the crop, down from 12,288 for the whole window. The expected 24-bit DIB still matches byte for byte. A worker test takes a 2 by 2 crop through the game’s OffscreenCanvas wrapper and checks row padding. A separate composite tests overlapping child windows, a disjoint window and a custom readback adapter. These are component measurements. Camera timing on target devices is still open.

For packed 24-bit adoption bitmap import and postcard readback, the browser surface component suite passed. Its 16-pixel-wide fixture imports five 48-byte rows with one 240-byte copy and reads three matching rows with one 144-byte copy. It checks top-down partial reads, reverse-order output and untouched bytes after the requested rows. Padded pictures retain row-wise copying so input padding stays out of the image and readback padding is zeroed. The Windows GDI readback oracle passed all 60 comparisons, including the packed four-pixel width. These checks cover bytes and copy counts; device timing was outside their scope.

A software pose test renders two intermediate phases of an 8 × 8 pet capture and compares every RGBA byte. The restore and paint passes wrote 512 channels before the change and 24 afterward. An opaque matching background pixel needs no restore. The test includes a transparent pixel that must become opaque and a foreground pixel that must stay visible. A separate delegated underlay checks channel conversion order. These counts measure output stores in the fixture.

The two-pet WebGL pose-header check counted 12 unused texture coordinate pairs before the change and zero afterward across three native frames waiting for worker poses. Each frame still uploaded its base image once and drew one quad. Only a fixed buffer received as a private worker message can defer its upload. The main-thread recorder and other callers can retain and edit their arrays, so the GPU takes their pixels on first presentation. Mutation checks cover both the intermediate frame and the native endpoint before a late pose arrives. Neighboring tests covered shared erase bytes and atlas growth. The check measured JavaScript allocations with a recording WebGL context.

The GPU upload check `GPU moving-depth storage starts with one row and grows for deeper native sprites` passed. A recording WebGL context saw the 8-bit moving-sprite depth texture start at 256 × 1 texels instead of 256 × 256. It checked the lookup contents for depths 17, 255, 256, 511, 65535 and 1. The texture grew to two rows at 256, to 256 rows at 65535, and retained that capacity on returning to 1. This is a reduction of 65,280 bytes in the texture storage requested at startup. The check does not measure a GPU driver's physical allocation or frame time. The companion steady-motion check counted four new six-byte comparison arrays over four publications before the change and zero after warm-up. All four frames still uploaded their new sprite colours. Moving a different sprite at the same maximum depth updated the lookup and left the earlier upload bytes intact. These are JavaScript allocations measured with a recording WebGL context.

`tests/petz/native-case-search-original.test.mjs` uses the saved Family Room world
(with a male cat the test adopts in code)
with every supported toy unlocked through the cheat path. It checks that an
empty search draws, presses and scrolls (slider and wheel) exactly as no
search, that a search shows and presses only the matching rows (case
ignored) and scrolls through them without changing the Case's own scroll row,
range or knob, that no match shows nothing, that closing clears the search,
and that rows appended while filtered go to the real list and join the view
only when they match. `tests/petz/native-case-phases.test.mjs` steps the wheel and
the slider through a filtered view, and checks that the wheel marks a kept
partial notch; `tests/petz/native-world-update.test.mjs` checks that an unkept wheel
delta is dropped at the end of the update. `tests/petz/test_runtime_config.py`
checks the `case.search` key syntax.

`tests/petz/check_browser_case_search_shrink.py --runtime main|worker` covers the
search button when the Case's size button makes the Case smaller (the icon stayed in the air for a few frames). With 60 FPS selected it
samples every presented frame, the search's hidden flag together with one
canvas pixel of the Case's margin beside the button, across three presses of
the size button, and requires no frame that shows the button without the open
Case under it. Both runtimes pass with 0 such frames; a WORKER run of the same
sampler before the fix counted 7, 9 and 8. `tests/petz/browser-case-search.test.mjs`
has the unit case: a Case drawn at size 0 or 2 after the search's input saw it
open closes the search with that drawing and never places it. 

`tests/petz/check_browser_case_search.py` drives the production page with real
input with 60 FPS selected (`--fps`): it unlocks the toys and
checks the magnifier button in the open Case (in line with the Go To row,
one pixel inside the drawn Go To button at its top and at its bottom,
inside the Case, over none of its controls, door picture or shelves, and with
the drawn Go To button's fill and edge colours read back from a screenshot)
with the field hidden. It clicks the button (the field shows just above the
Case, over none of it, with the keyboard), types a name and checks that only
matching rows show and the stored rows and Case ListSize are unchanged,
presses a shown cell and checks that exactly that toy is on the cursor and
goes back in (the field keeps its text), scrolls the filtered rows with the
wheel, clears with Escape and with the × (field hidden, focus back to the
game), toggles the field with the magnifier button (a click with the field
open, with text or empty, hides and empties it and gives the focus back to the
game; the next click opens it), empties the field and clicks the wallpaper
(field hidden), and closes and reopens the Case (button hidden, then shown
with no field, unfiltered). It drags the Case with text in the field and
samples every presented frame (after each animation frame it finds the drawn
Case in the visible canvas by its Go To pixels): the button keeps its place on
the drawn Case within 1 pixel in every frame. It holds the Case at the top of
the game area (the field shows just below the Case; a released Case falls back
to the floor), then goes to the Adoption Center with the field open and text
typed (no button, no field, no filter) and back to the Family Room (no stale
filter; the inventory is still open there, so the button shows with no
field). `--config hidden` and
`--config disabled` check that `PETZ_UI_HIDDEN` and `PETZ_UI_DISABLED` with
`case.search` both leave no button and no search.
The main-thread run with the shared frame producer passes this complete
workflow at the selected 60 FPS setting. Its visible-canvas drag sample records
259 frames and 22 Case positions, with zero frames outside the one-pixel
alignment tolerance. It also checks actual Rubber Star Ball pickup/return,
filtered scrolling, field clearing, top-edge placement and travel. This empty-roster input check
establishes overlay integration, not a sustained 60 FPS or populated-session
performance result.

`tests/petz/browser-case-search.test.mjs` also checks that a world update
without Case input and a scene change close the search, that it is placed once
per drawn change, and the field's placement above and below the Case.
`tests/petz/browser-frame-presenter.test.mjs` and
`tests/petz/browser-frame-motion.test.mjs` check overlay records (placed in the
animation frame of their frame, moved with the in-between phases, older
records skipped, carried over a replaced unshown frame) and the slide offset
of an actor's layer.

`tests/petz/check_browser_native_case_motion.py` compares all 7,560 pixels of the
108 × 70 Case control panel (from the top of the toolbar, whose cells take in
the body's blue row above the native buttons, to the bottom of the second slot
row; `PANEL` in `tests/petz/native_case_motion_observer.py`) with its settled
native-frame template during
public handle dragging in both directions at 20, 40 and 60 FPS, each rate
chosen in General Options and kept with the window's X (it has no OK button;
Cancel would restore the rate the dialog opened with). The search
button must follow the same presented position. Each interpolated rate needs
at least three distinct moving publications per direction and every expected
intermediate phase. At 20 FPS the complete visible canvas must also match the
published native pixels exactly. The observer handles both direct main-thread
publication and worker snapshots, and asserts the actual runtime selected.

Both runtimes pass with no panel/search mismatch, no runtime errors, unchanged
source/assets and zero native owners after Close (taken while the check closed
General Options by an OK button, which the window does not have; the check as
it is, closing it by its X, has not been run). These empty-roster, default-skin
checks establish alignment on the exercised trajectory, not sustained
populated-session performance or coverage of every custom skin.

With the connected-grid snapshot, the same full-panel, search
and native-20 pixel checks pass in both runtimes at the
presentation rates 20, 40 and 60. These are alignment and pixel checks,
not measurements of achieved FPS or a whole-game speedup.

The Menorah presentation regression uses original RestingA frames 17–25:
263 opaque body pixels remain identical at absolute sprite coordinates while
the bounds midpoint alternates between 128 and 129. Without the correction the native origin was fixed but
the body moved by one pixel either way and its pixels shifted at the one-third phase at
60 FPS, while all body samples at 20 FPS matched.

The correction is covered in
`browser-frame-motion-sprite.test.mjs` (origin selection, real motion,
exact actor/destination matching, fallback and mixed custom-paint invalidation) and
in `browser-frame-motion-menorah.test.mjs`, which uses the repository codec and the
SHA-pinned original Menorah resource to check stationary native pixels, exact
three-pixel movement across a crop change, and custom-drawing fallback.

The browser checks pass on both runtimes on the floor at the
presentation rates 20, 40 and 60 and on a shelf at 40 and 60. Pickup, dragging
and shelf placement preserve real movement; stationary body bytes match the
native template throughout all RestingA frames 17–25, with no mismatches.
These are exact-pixel and movement checks, not achieved-FPS measurements or
coverage of arbitrary custom skins.

`browser-frame-motion-origin.test.mjs` checks nonzero signed surface origins,
both bitmap row orientations, the complete panel, clipping, foreground
ownership, changing origins and pose exclusions. `native-wasm-kernels.test.mjs`
checks identical capture masks through JavaScript, scalar WASM and SIMD WASM.
`browser-worker-frame-order.test.mjs` forces bitmap completion out of order;
older images cannot overwrite newer frames or lose pending overlay styles.

The prepared Case probe now also compares the visible camera hit zone with
native button 2 (+0x3c94) as the panel moves at 20, 40 and 60 FPS. Its unit
checks reject missing, hidden and drifting zones. Earlier Edge runs verified
panel pixels and search movement. The added hit-zone comparison awaits a
prepared browser run. The launcher uses Windows Edge and Windows process
cleanup and has no hosted Chromium run recorded.

```powershell
python -m tests.petz.check_browser_native_case_motion --runtime worker|main --evidence-prefix <new folder>
```

```powershell
$env:PYTHONPATH='.;tests'; python tests/petz/check_browser_case_search.py
python tests/petz/check_browser_case_search.py --runtime main
python tests/petz/check_browser_case_search.py --config hidden
python tests/petz/check_browser_case_search.py --config disabled
```

`tests/petz/check_browser_case_search_modal.py` checks that the search sits in the
game picture's layer, in the Family Room with the Case open and an empty
roster. It opens General Options, the "Close game" message box, Help Topics
and the Options menu. A test backdrop (`#0008`) is given to each window's own
layer (the shipped layers are transparent, as the original dialogs do not dim
the game), and the button's pixels must darken by the same factor as the
game's own pixels; the Options menu's panel is moved over the button, and the
button's centre must hit the panel. While a modal window is up a click on the
button does nothing, and after each window closes the button is as bright as
before and a click opens the field.

`tests/petz/check_browser_case_search_shade.py` checks that the search darkens
with the game picture. With both test cats imported (built through the port's
adoption, `tests/petz/built_pets.py`), Love and Make
pregnant (asked of the cheat service through `pair_cheat` in
`tests/petz/native_application_context.py`, since the Cheat Options window has
no button for them) and **Finish Current Pregnancy** in
[Tools > Breed... > Pregnancy](../interface/tools-menu.md#pregnancy) make the game
take the mother to the Nursery and show the Certificate of Birth (dialog 188) while the
picture is dark. With the certificate up (hidden for the samples only), the
level the game last applied (global `6443bc`) must be below full brightness,
each button pixel must be its full-brightness colour (sampled in the Family
Room before the birth) through that level's byte transform, and a patch of the
Case beside the button must be its colour after the fade through the same
transform, each within 1 per channel. After the names are given and the fade
ends, the level is full and the button is bright again.
`tests/petz/browser-case-search.test.mjs`,
`tests/petz/native-world-frame-publication.test.mjs` and
`tests/petz/native-surface-brightness.test.mjs` check that the shade follows the
level `43e770` applied, reporting only changes, that a frame passes its
brightness to the search right after `43e770`, and the level index the search
uses.

Both run in the default worker runtime; `--runtime main` runs the same input
on the main thread. The last runs of both passed in both runtimes.

```powershell
$env:PYTHONPATH='.;tests'; python tests/petz/check_browser_case_search_modal.py
python tests/petz/check_browser_case_search_shade.py
python tests/petz/check_browser_case_search_shade.py --runtime main
```

### Case buttons and sprites in front of the Case

The magnifier and the gear are drawn in the Case's picture, and the page buttons over them and the camera zone take
the pointer only where the frame shows the Case's own pixels
([the port's Case buttons were drawn over toys and pets](../interface/bugs/port/case-buttons-drawn-over-toys-and-pets.md)).
`tests/petz/browser-case-controls.test.mjs` draws one control into a screen surface between sprites drawn before and
after the Case, and checks the surface and the clip-path that each frame gives the control. A sprite drawn after the
Case covers the control's pixels and leaves them out of the clip-path. One drawn before the Case stays behind it, and
no clip-path is set. With nothing over the control nothing changes, and a covered part comes back when the Case is
drawn again where the sprite was. Pixels outside a drawing's clip keep their part, and a Case drawing outside a frame
publication (a photo's redrawn room) changes no part. The camera zone, which has no picture, follows the Case's own
pixels, and a zone covered whole gets an empty clip. The last test runs the gear through the frame producer, its
motion capture and the page presenter at 60 FPS while the Case moves 6 pixels and a toy drawn after it moves 3. In
the phase 1/3 the drawn gear has moved with the Case, the toy is in front of it, and the gear's button is at the drawn
gear's place with that frame's clip-path; the frame itself follows.
`tests/petz/browser-worker-frame-retirement.test.mjs` sends the gear's clip-path through both worker bridges to the
page. `tests/petz/native-world-frame-publication.test.mjs` checks that the publication names its screen surface to
the controls before its first sprite and again after its last, before `43e770`, and
`tests/petz/native-case-drawing.test.mjs` that the Case drawing hands its destination and clip to the controls after
its door.

`tests/petz/check_browser_case_controls_cover.py` drives the production page with an empty roster. In the Family Room
with the toys unlocked and the Case open, neither page button draws anything and each takes the pointer at every
pixel. A toy taken from the Case is then held over part of the gear, and then of the magnifier: where it changed the
button's pixels in the presented canvas, `document.elementFromPoint` gives no button, and at the other pixels it gives
the button. With the toy back in the Case, both buttons take every pixel again. No run of it is recorded yet.

```powershell
$env:PYTHONPATH='.;tests'; python tests/petz/check_browser_case_controls_cover.py
python tests/petz/check_browser_case_controls_cover.py --runtime main
python tests/petz/check_browser_case_controls_cover.py --fps 20
```

## Clothes closet wheel, search and kinds

`tests/petz/native-clothes-closet-filter.test.mjs` (12 required Node tests) covers the
Salon closet's port additions
([interface](../world/salon-and-clothes-closet.md#closet-wheel-search-and-kinds-port-additions)):

- **Kinds.** The clothing rows a text gives (the `[Add Clothing]` section when
  both exist, a section's end, comments, an unknown first word, case, and each
  added row's base ball for the dog and the cat, with and without species
  branches), and the kind of every slot on the head, nose, chin and other
  balls and with no ball. The local comparison in `tests/petz/native-clothes-closet-stock-original.test.mjs` reads all
  196 bundled clothing modules as the port does (the module's string `0x3ea`
  names its `CLZ` resource) and requires each garment, by name, in the kind
  the test lists for it. That table is complete, so a change that moves any
  stock garment fails: 65 hats and headwear, 9 glasses, 6 noses and beards, 51
  shirts, 39 pants, 19 socks and mittens, 7 accessories, none in Other.
  Every added row must name a base ball for both species and no flat row one;
  the first slot line of each text, which is the game's own category of the
  garment's first clothing row, must be the first row's slot; the 189 modules
  the closet lists (bit 2 of LoadInfo `+314`, ID 15000 or more) count 64, 9,
  6, 50, 39, 17 and 4. A module that cannot be loaded, or has no clothing
  text, is Other. The test is skipped without the originals.
- **Unused, nothing changes.** A closet with the filter object and no query
  draws the same rows, asks for the same modules on the same presses and
  scrolls to the same columns as a closet without it; each module is read
  once, for the list of kinds.
- **Wheel.** One notch moves the column exactly as one press of an arrow
  does (toward the user the right arrow) and stops where the arrows stop. No
  wheel step calls the closet's sound, while every arrow step that moves
  still plays sound 0. Several notches in one update are that many steps;
  partial notches add up and are marked kept; `SizeA`'s edges; a delta
  outside the shelves, or under a same-room Case, is left untouched; it works
  while something is held.
- **Scroll ends** ([bug-fixes](../world/bugs/original/clothes-closet-scrolls-into-empty-shelves.md)).
  With `world.nativeClothesClosetOriginalScroll` a 189-row closet reproduces
  the original: the arrows and the wheel stop at column -3, which draws rows 0
  to 5 behind three bare columns, and at column 62, which draws rows 186 to
  188 before four bare columns, with both arrows drawn. Corrected (the
  default) the column runs 0 to 58, every view on the way draws 15 garments,
  and the arrow that can move nothing is not drawn; a 40-row closet ends with
  its 13 last garments; closets of 1, 14 and 15 rows do not scroll, draw no
  arrow and make no sound; a filtered closet ends at its own last column and a
  narrower query starts at its first.
- **Search and kind.** A name narrows the rows ignoring case, a kind narrows
  them by kind, both apply, a new query starts at its first column and clears
  the cooldowns; drawing and the press use the filtered rows; the arrows and
  the wheel move the view's own column from 0 to its last and never the
  closet's `+3ccc`; an empty result draws nothing, takes no press and reports
  count 0; clearing restores the exact drawing, column and rows; every module
  and resource handle is released.
- **Life cycle.** An update without closet input, or a scene change, closes
  and clears the filter; a rebuilt closet list is read again; a closet that
  has no rows yet (before its first `LoadClotData`) is asked for its kinds
  without its row storage being read.
- **The strip.** A synthetic 24-bit background surface behind the renderer
  gives the post's wood, the rail's wood, the shadow and the outline at their
  offsets from `SizeA`, the opening from the left post's inner edge to the
  right post's on the shadow's row (690 to 952 for a rectangle of 655 to 968)
  and the cabinet's own ends on the rail's row (640 and 989); the backdrop
  itself serves when there is no composed background; another picture gives
  other colours and the same edges; wood too dark for the shadow to stand out
  keeps the rectangle's ends for the opening; a wall no brighter than half
  again the wood, or farther than 48 pixels, keeps them for the cabinet; no
  renderer, no surface or an 8-bit one gives no artwork and plain greys. With
  a page stub: the first closet input shows the strip with no press, at the
  opening's left edge and the closet's top, as wide as the opening and 23
  pixels high, with the cabinet's ends in its dataset for the phone layout,
  and nothing but the field's clear button is a button; the bar has the
  rail's colour, its top and left edges the outline colour and its bottom and
  right edges the post's wood, and the controls the shadow colour with the
  same edges and a readable text colour; the list holds the kinds present and
  is as wide as its content; the controls only record the query; the "no
  clothes match" line shows and hides with a frame's record; Escape empties
  the field and the list and focuses the game; the clear button empties the
  field alone; a changed backdrop repaints the strip; leaving hides it and
  empties the query. With `closet.search` or `closet.category` hidden or
  disabled that control is not built (and no module is read for kinds without
  the list), and with both, or `closet`, there is no filter object.

`tests/petz/native-case-phases.test.mjs` expects the Case's wheel to leave a delta
it does not take (the pointer elsewhere, the Case not open) for the closet,
and `tests/petz/native-world-update.test.mjs` still requires such a delta to be
dropped at the end of the update. `tests/petz/test_runtime_config.py` checks the
`closet`, `closet.search` and `closet.category` key syntax.

`tests/petz/check_browser_clothes_cabinet_filter.py --runtime main|worker --out
<new folder>` drives the production page with real input on its own server
(pre-game skipped, fresh storage). `--only desktop|phone|keys` runs one part.

- **Desktop (1200 by 900).** It adopts a pet in the Adoption Center (Pick A
  Pet, Adopt Now; a stray may come too) and travels with it to the Salon by
  the Case's Go To. The closet lists 189 garments in the kind counts above,
  and thirteen named garments are in the kind a player expects (the Jones
  Knife, the Sheriff Badge and a spur are accessories; the beards, the noses
  and the mustache are noses and beards; the Eye Patch is glasses; the Lion
  Mane and the Pink Bow are headwear; mittens are with the socks).
  The strip is shown with no click and has no button that opens it. The check
  finds the posts' inner edges itself in the game canvas, which holds the
  game picture alone: on the row of the shadow under the top rail, outward
  from the middle, the last shadow-dark pixels (689 and 953). The strip's
  left and right edges are those to the pixel, its top is the first row under
  the crown (the row above it is the crown's dark underside), it is 23 pixels
  high on whole pixels, and no canvas pixel under it is wallpaper. Its fill
  equals the canvas pixel of the top rail, its top and left edges the outline
  pixel, its bottom and right edges the pixel of the left post's lit wood; the
  field and the list equal the canvas pixel of the shadow under the rail with
  the same edges, and the text is none of these. The field and the list are 3
  pixels in from the strip on all four sides and 3 apart, and the list's
  inner width holds its longest kind name with less than 12 pixels to spare.
  A 1:1 picture of the cabinet's top is saved at every size
  (`fit-*.png`).
  One wheel notch over the shelves moves one column down, one back up; over
  the floor nothing moves. Wheeled to either end, and again with the closet's
  own arrow held there, the closet stops at column 0 and at column 58 with
  every cell filled (the original's ends were -3 and 62), and the canvas
  pixel in the middle of the arrow that can move nothing is no longer yellow
  while the other arrow's is.
  A typed name shows exactly
  the garments whose name contains it; the wheel scrolls them to their last
  column, where the right arrow is gone; a click in the room takes the keyboard and keeps the query; a name
  and a kind together show their intersection; a name nothing matches shows
  empty shelves and the line in their middle, and presses there take nothing;
  the clear button empties the field alone. Throughout, the closet's names,
  paths, its own column and the saved `Clothes Closet's ListSize` are
  unchanged. For each kind it pictures every page of the kind (the wardrobe
  alone, to be looked through), takes out the garment in the second
  column's top cell and reads that garment's own parsed clothing rows (`Clot`
  `+8` and `+14`, `ClothingInfo` `+4`): every slot is one the kind may hold;
  each is dropped back on the shelves and deleted. The Jones Knife is listed
  under Accessories and not under Hats. It then searches "pink sweater",
  takes the one garment shown, puts it on a pet (one flat row with that file,
  slot `Shirt`), clicks it off and drops it on the shelves. Escape in the
  field and in the list empties both, gives the focus back to the game and
  leaves the shown cells, column, rows and rectangles identical to those
  before the first query, with the strip still shown. Selecting **Scene > Day-Night Effects >
  Always Night** fades the strip through every brightness level from 8 to 0 and back.
  After the fade the strip has no shade
  filter, keeps the opening's edges, and its colours again equal the canvas
  pixels, which are other than the day's (the post's wood is `rgb(138, 73,
  47)` by day and `rgb(123, 64, 51)` at night); Always day brings the day
  colours back. In a 900 by 700 window the picture is scaled to 0.85 and the
  strip with it, still at the posts' edges and under the crown. Go To the Family Room
  with a query hides the strip and clears the filter; back in the Salon the
  strip shows with the same kinds and nothing is filtered.
- **Phone (390 by 844, then 844 by 390, touch, no pet).** With no tap the
  bar stands on the cabinet's top edge: its foot is the first row under the
  crown, its ends are the cabinet's own ends (found in the canvas: the first
  wallpaper pixel left and right of the cabinet on the top rail's row) within
  a pixel and never beyond, it is 52 pixels high, inside the screen and in
  the canvas's colours. The field and the list are at least 44 pixels each
  way inside it, the field's text is 16 pixels and it has no clear button;
  typing and choosing a kind filter the closet, the "No clothes match" line
  is 16-pixel text inside the screen, and Escape empties the query. At 390 by
  844 the Zoom button doubles the bar's width and height with the picture and
  a second tap returns it.
- **Keys (three more servers).** `closet.search` hidden: the strip holds the
  kind list alone, 3 pixels in on every side, and it filters.
  `closet.category` disabled: the field alone. `closet` hidden: no strip and
  no filter object, and the wheel still scrolls. There the closet's scroll
  sound is watched in the game's sound cache (`casebutt01.wav`): a press of
  the closet's right arrow plays it, and eight wheel notches, which each move
  the column, sampled twelve times each right after the notch, never do.

```powershell
python -m tests.petz.check_browser_clothes_cabinet_filter --runtime worker|main --out <new folder>
node --test tests/petz/native-clothes-closet-filter.test.mjs tests/petz/native-clothes-closet-stock-original.test.mjs
```

Both runtimes pass the whole check, with a picture of every
page of every kind, of both scroll ends, of the night closet and of the phone
sizes, and 1:1 pictures of the cabinet's top. Under machine load a typed query or a wheel event can arrive
late: the
check waits for a typed query and sends a wheel move again when the
column has not followed (counted as `wheelEventsResent`; 0 in the passing
run), so a lost wheel event in the worker runtime would be reported, not
hidden; its cause was not found. The phone part is Chromium emulation only.
Limits: the check sends one wheel event a notch (several notches in one update
are covered in Node); the strip's shade is watched only as the brightness
levels it passed through during the fade, and its place under an open dialog
uses the Case search's own stacking and was not driven here; the phone zoom
was checked at 390 by 844 and not after a rotation; only the stock bundle's
garments and the Salon's day and night backdrops exist here, so "Other", an
added clothing module, a weather backdrop and a differently drawn wardrobe are
covered in Node only.

## Trackbar mouse wheel

The earlier Apply-based revision was checked on both runtimes (Sound Options and the Editor) with a one-off
script that is not a tracked check. Master volume moves 100 → 95 → 98; three
constructed 40-unit wheel events then produce one additional step. The Pets
slider moves independently to 99, labels follow, off-slider input changes no
level, and page scroll offsets remain unchanged. Apply stores master 97 and
Pets 99. Whole-notch input uses browser mouse events; partial deltas use
constructed `WheelEvent`s because CDP reports whole notches.

Editor Bounciness moves 50 → 80 → 78, with its numeric and descriptive labels
following. The vertical Background Sounds period moves 15 → 40 → 39, with
its native value and time label following. These runs establish wheel input
and Apply behavior, not reload persistence or strict native Close cleanup.
Both logs also contain an unidentified resource 404, so they do not establish
an error-free network run. `tests/petz/browser-options-panels.test.mjs` covers
wheel steps, accumulation, bounds and panel behavior; its wheel regression
failed before the implementation.

General Options port settings use `python -m
tests.petz.check_browser_general_options_port_settings --runtime worker` and
`--runtime main` (two isolated servers; the first serves `PETZ_FPS=40`). With
real input it requires the game area above the page buttons and no page-level
horizontal scroll at 390 px; Go To lists www.petz.com and Petz Publisher by
default; the Options menu reads exactly General Options..., Screen Saver
Options..., a separator, Cleanup, then the port's Sound Options..., Debug
Options..., Cheat Options... and Voice Commands..., a separator and Game
Speed, with no Frame Rate submenu; Debug Options has no Presentation FPS;
dialog 128 has the browser settings panel flush below its frame and the
original window is pixel-identical with the panel shown or hidden;
Presentation FPS shows 40 (`PETZ_FPS`) before any choice, and 60 is stored
at once; the overlay is absent while off, appears when switched on, changes
text, and its mean TPS matches the tick rate measured from the snapshot over
the same seconds (within 3 or 25%); the voice command feedback switch starts
on and is stored as `false` when switched off. After a reload the panel shows
60, the overlay on and the feedback switch off; switching the overlay off
removes it, and the settings are put back. A second server with
`PETZ_UI_HIDDEN=goto.www_petz_com,goto.petz_publisher` must show the default
rows without those two and the separator before them. Unit coverage:
`browser-rate-overlay.test.mjs`, `browser-general-options-extension.test.mjs`
(including the voice command feedback switch and setting),
`browser-frame-rate-setting.test.mjs`, the menu case in
`browser-application-menu-platform.test.mjs` (Options has no Frame Rate
rows), the Go To cases in `browser-native-popup-platform.test.mjs` and the
`frames()` case in `browser-frame-presenter.test.mjs`.
`check_browser_options_panels` also checks that Presentation FPS 40 chosen in
General Options and cancelled is restored to the opening value (the control
and `petz-port.frame-rate`), and that 40 kept with the window's X is shown when the
dialog is opened again and survives a reload.

The classic look of the port's settings panels and the General Options port
layout use `python -m tests.petz.check_browser_classic_panels --runtime worker` and
`--runtime main`. With real input it opens General Options and requires:
the Playpen Wallpaper group shown with its preview, scroll bar and name; Weather
Effects level with Supply Case; Day-Night Effects after the original 5-unit
gap and above OK; Enabled and the four Day-Night radio buttons inside their
groups; no overlap in the right column; everything inside the client area;
and the classic geometry check for every control that was not moved. At 700
by 600 the page is in phone mode (narrower than 1056 pixels) and General Options
is one scrollable column: the window inside the page; every group box as wide as
the column and stacked with the same gap, none overlapping; every shown control,
the browser ones too, inside a group box; OK, Cancel and Help below the groups,
each 44 pixels high, and inside the window once the column is scrolled to its
end. Then
Sound Options, Debug Options, Cheat Options and Voice Commands must match the
dialog's computed look: window colour, frame shadow, dialog font and letter
spacing, caption gradient, font and place (3 pixels in, 18 tall), close button
(16 by 14, 5 pixels from the corner), push buttons, check boxes and group
boxes (the browser settings group too). Each window must be inside the page,
with no horizontal overflow and no clipped button or label. The caption close
button must close a panel. A panel's centre must be within 2 pixels of the
shown game's centre (the game view, from the menu bar down) with the panel
inside it. General Options, a native dialog, is centred on the 1024 by 768
workspace instead: the dialog and its browser settings group together within
2 pixels of its centre, and the dialog's untransformed window box still
centred by `DS_CENTER` (within 1 pixel). Every window with a Help button
(Keybind, Behavior and Cheat Options, Tools > Breed... and Tools > Basic Petz Editor...)
must have it on a row the window already has: last in the footer after Cancel
(and OK) with the footer's 6-pixel gaps, or at the right end of the Refresh row
with Refresh at its left; every button of that row 23 pixels high, at least 75
wide and on one line; hiding Help must not change the window text's scroll
height, and the text must not scroll. Cheat Options, whose sections are taller
than the window with or without Help, is measured on each tab for the added
height only. Sound Options must stay centred after
the browser window shrinks to 1200 by 600 and the page is scrolled down 150
pixels (below 1056 pixels the page is in phone mode and fits the game, so it
has no scrolled game area). Unit coverage: the
classic-dialog case in `browser-options-panels.test.mjs` and the layout case
in `browser-general-options-extension.test.mjs` (360 by 317 units, the footer at
294). Results: both runtimes pass with `PETZ_GAME_DIR` set: eleven group
boxes in the phone column, 12 pixels apart, the column scrolling 1160 pixels to
its footer; Sound, Debug, Cheat and Voice centred at (0, 0), Sound again after
the shorter, scrolled window.

`tests/petz/check_browser_window_resize.py` (headless Edge, worker runtime by
default, `--runtime main` pins the main thread) drags the size grip of
windows with the mouse at 1200 by 900 pixels ([resizing a
window](../../interface/page-and-windows.md#resizing-a-window-by-its-grip)):
Keybind, Behavior and Debug Options, Tools > Breed..., File > File Manager...,
the Help viewer's topic window and Help > Report a Bug.... Dragged 120 pixels
right and 90 down, a window must grow by that much (as far as its area lets
it) with its top-left corner in place, its shown growing lists taller by what
it gained (Report a Bug's What happened?) and its footer at the bottom of its
scroll area and in view; dragged far up and left, it must be back at its
opening size (the Help viewer at 320 by 240), its lists and footer as they
opened; dragged far right and down, it must stay inside its area. Options >
General Options and Help > About..., original dialogs, are dragged by 120 and
90 too: General Options' Cancel and Help (it has no OK) keep their distance from the
bottom edge and their places across, its Play Scenes group, Reset and the
port's groups stay; About's credits list and its "Petz 5 Original" frame take
the added height, its Version line and OK keep their distance from the bottom
edge and the port's box stays. A move by the caption then keeps the larger
size, and the grip takes the window back to its opening size with every
control at its template place. The grip must not be shown below 1056 pixels.
Screenshots go to `local/window-resize`. Unit coverage:
`tests/shared/browser-window-resize.test.mjs` (the grip, the size and its
limits, the corner, the growing list, the pushed footer, a bottom-row
addition, a given minimum, `resize` and `allowed`, the pointer rules, the
offset, a panel's grip and a caption move after a resize),
`tests/petz/browser-native-dialog-grip.test.mjs` (a dialog laid out as About
Area on the actual dialog and window platforms: the window rectangle and
GetClientRect, OK, the line and the hidden icon Static at the same distance
from the bottom edge, the Edit taller, the paint surface and one WM_PAINT, a
later move keeping the size, the way back; no grip without `resizable`, no
resize by another button or after the dialog ended; Petz Photo's Gallery
button keeping its distance from the bottom edge while its buttons, boxes and
photo stay; Postcards' column of buttons moving while its choices, their
arrows and the postcard stay; the game's list of the dialogs with the grip) and
`tests/oddballz/oddballz-classic-dialogs.test.mjs` (the rule on Oddballz's
dialogs and on small synthetic templates).

`tests/petz/check_browser_caption_drag.py` (worker runtime by default,
`--runtime main` pins the main thread) drags captioned windows by their
captions with real pointer input: General Options with its attached settings
group, Sound Options, About, Help Topics, the Petz Profile, the Return dialog
opened from it and the message box that refuses the return. Each window must
follow the pointer exactly (a native dialog's GetWindowRect and ClientToScreen
report the new place, and its window box is that rectangle); a drag far past
each corner must leave it wholly inside the 1024 by 768 game area, touching
that corner. Keyboard focus must stay where it was, no mouse event may reach
the page below, a press on the caption's close button must move nothing, and
OK, Cancel or Close must still work afterwards. Without `PETZ_SKIP_PREGAME`
the first Intro page (dialog 2006, a caption without a close button) moves
the same way. Name Your Pet (dialog 163) has no caption: a press at its top
edge and a drag move nothing. See
[How the game's dialogs look](../../interface/page-and-windows.md#how-the-games-dialogs-look).

Game Speed uses `python -m tests.petz.check_browser_game_speed --runtime worker` and
`--runtime main` (its own server on a free port). With real input it requires
the Game Speed slider in General Options to open at 1× (Normal) and range from Pause to 3× in half steps. It saves a screenshot and measures native updates per second where
the Application runs over five seconds at each speed. Normal must not exceed
22, and 2x and 3x must not be slower than Normal. When the host holds 20 at
Normal (its updates fit in 50 ms), 2x must reach 1.5 times Normal and 3x must
not fall below 2x; an update-bound host cannot go faster, and the check records
that as `headroom: false`. In one run, with other work loading the host,
Adoption Center updates took 150 to 300 ms: the main runtime measured 6.1, 6.1
and 6.0 updates a second at Normal, 2x and 3x, and the worker 3.4, 4.3 and 4.8,
so neither had headroom. The check selects Pause in General Options and closes the window, then checks that ticks stop and Debug Options reports Paused. Resume there restores 3×. Pausing from Debug Options shows Pause on the slider. Selecting 1× (Normal) and closing resumes play (at least 18 updates a second with headroom, never above 22). A reload starts at Normal.

`python -m tests.petz.check_browser_game_speed_determinism --updates 60` (add
`--worker` for the worker runtime) runs the virtual-time startup case of
`check_browser_application_startup.py` at speeds 1, 2 and 3 (its new `--speed`
option) and requires the same final display hash, native RNG draw count and
digest, Shell ticks and frame publications. At 60 updates all three give
display 4100639181 with 60,574 draws and digest 1424101048, the virtual-time
gate values. In that case the calendar clock is an input: virtual time gives it
the value it has after the same updates at Normal.

Unit coverage: `browser-game-speed.test.mjs` (the clock is the host clock until
a change; continuity across changes; N updates at 2x and 3x read the same tick
values as at Normal in a half or a third of the real time; a slow host gets
fewer updates, never a backlog; with real timers and a cheap update, 2x and 3x
deliver more than Normal and never more than 40 and 60 a second (19.8, 31.2 and
49.8 on the loaded host); a speed change re-arms the wake; in-between phases
per speed; Debug pause state and
`PETZ_UI_HIDDEN`/`PETZ_UI_DISABLED`).

`python -m tests.petz.check_browser_sound_options` separately renders real PCM through
main and remote audio facades, covering master gain, mute and native pan/volume.

`python -m tests.petz.check_browser_game_reset --runtime main` and `--runtime worker`
exercise the two reset confirmations, normal close while paused and fresh-page
startup. The pet-preserving scope retains the exact imported bytes of the built test male cat
and a native RunAway archive head; it does not claim a live admitted pet reset
workflow. The separate all-pets scope removes those browser records. Unrelated
storage survives. `python -m tests.petz.check_browser_game_reset_storage` checks real
IndexedDB ownership, preservation of imported breeds, missing-library handling
and cancellation independently of full game startup. These tests use disposable
browser contexts and do not reset the user's profile or original installation.

Controller and panel regression coverage is in
`tests/browser-{debug-options,sound-options,options-panels,game-reset}.test.mjs`.
It includes a synthesized timer held across an asynchronous native write,
exclusive pause ownership around saves and close, native error dispatch,
clipboard fallback, stale asynchronous UI results, deployment restrictions and
close cancellation before storage changes.

Main-menu dismissal uses `python -m tests.petz.check_browser_native_menu_dismissal
--runtime main` and `--runtime worker`. Each run checks nine outside clicks
across File, Options and Help, including
canvas, page background and empty menu-bar space. Menu switching, Escape,
About dialog selection and continued game updates must also pass. Component
tests cover native menu-loop exit messages and listener cleanup. 

## Select Skinz

`tests/petz/check_browser_native_import_skin.py` chooses the Case's skin where the game
now offers it, in File > File Manager... (Skinz), with public pointer input in an
isolated profile, and then repeats the former steps through File > Select Skinz...
on a second server whose deployment hides Local Files (the one case in which that
row remains). Worker and main-thread runs pass. First pass: the File
menu has Local Files... and no Select Skinz...; opening the window and leaving it
preserves the Case; a valid but undersized bitmap and a malformed file are refused
by the window with their codes, show no warning box and store nothing; a modified
original-layout bitmap is added, its row is ticked, and the decoded frame pixels
change while Case size and integer centre are preserved; the Case's path is the
file in `C:\Petz\Skinz`. Second pass: Cancel preserves the Case, the two invalid
files show the exact original warning, and the chosen picture is applied from
`C:\Uploads`. In the first pass The public size button remains
usable. Native Close followed by a fresh page restores the selected path and
all 47 frame payloads. Both shutdowns release all tracked native owners.
This verifies normal Close persistence, not abrupt-refresh persistence.

```powershell
python -m tests.petz.check_browser_native_import_skin --runtime worker|main --evidence-prefix <new folder>
node --test tests/petz/native-import-skin.test.mjs tests/petz/native-case-skin-loading.test.mjs
python -m unittest tests.petz.test_native_import_skin
```

Six native import tests cover actual Case construction, bitmap decoding,
replacement at all three sizes, exact changed BGR pixels, old-film retirement,
invalid files, cancellation, warning-reference cleanup and exception unwinding.
Three existing loader tests preserve every original frame crop and pixel.
Six executable checks establish command 20114's jump-table entry, complete
import/replacement body hashes, automatic-frame offsets, picker settings and
warning resource. The startup dependency test includes the new module route.
Imported skins require a 40-byte BITMAPINFOHEADER, one plane, uncompressed
24-bit pixels at byte 54, width 800 and absolute height 600. Unsupported or
incomplete input returns the normal rejection result before native DIB access.

## Main-window size messages

- `tests/petz/native-application-size-message.test.mjs`: WM_SIZE (maximized,
  restored, minimized) through the real message handler: the Shell
  rectangle, the XSoundPauseAll byte and FixSpritesOffscreen's `+208` on each
  scene actor. It failed before the route.
- `tests/petz/browser-application-window-platform.test.mjs` "show-state changes
  send WM_WINDOWPOSCHANGED…": WINDOWPOS values and flags before each WM_SIZE
  for Maximize, Minimize and Restore, and for SetWindowPos.
- `tests/petz/native-area-activation.test.mjs` "RealCheckForWindowChanges…" and
  `tests/petz/test_native_area_activation.py`
  `test_window_change_record_and_size_message_routes` (bytes and table slots).
- `tests/petz/native-sound-pause.test.mjs` "resume compares the +150 owning mixer
  as a DWORD…": failed before the fix with the production error.
- `tests/petz/browser-application-window-platform.test.mjs` "taskbar stand-in…":
  - the button appears only while the window is minimized, with the window
    title;
  - a click restores the window to maximized and sends WM_WINDOWPOSCHANGED,
    then WM_SIZE;
  - `window.restore_minimized` hidden: no button, and a click is refused;
  - the button is removed with its window.
- A one-off production-page check, not a tracked test (both runtimes, with the saved test male cat):
  - Minimize box: the button is visible and no updates run;
  - clicking the button restores the window, both from restored and from
    maximized, and updates resume;
  - Go To still works;
  - with `--hidden`, the button stays hidden.
  It presses the game window's Minimize box, which the page no longer shows
  (see [Game top edge](touch-input.md#game-top-edge)), so it does not run as written.

## Local-server keybind startup route

The source server explicitly serves `browser-keybind-settings.js` through its
static allowlist. The startup dependency traversal reproduced a missing route
before this entry was added. The traversal and an HTTP check of the module's
status, JavaScript MIME type and exact bytes both pass; both run in the source
CI gate. New browser modules must be checked through this server, not only
through filesystem imports or a generic static file server.

After restarting the local server, a fresh headless Edge session
loaded the actual app and reached the idle Run screen with zero failed HTTP
responses and zero page errors. Only automatic game launch was disabled in the
test's runtime-config response; all page scripts came through the actual server.
No additional game simulation was started, and no hosted build result is asserted.

## Camera shortcut focus and Cat Dancer swatting

The camera dialog regression `python -m tests.petz.check_browser_photo_shortcut`
passes in headless Edge with synthetic resources, using the actual native
dialog adapter and photo extension. It takes 32 consecutive capture commands
across native Background, Toyz, Transparent and Take-button focus; none changes
the boxes. It verifies the current default capture mode, `DM_GETDEFID`, held-key
and busy-command consumption, remapping and text entry outside the camera.
This exercises dialog routing, not image encoding or a full game simulation.

Photo-settings, input and photo-transport Node tests pass. The photo
extension test also covers hidden extension controls and listener/subscription
retirement. Remote-object tests pass, including synchronous page-side
cancellation of scoped camera keys when the worker response times out. Other
controls, text entry, composition and modified keys remain outside that scope.
The two source-server route tests and dated changelog validation also pass.

The two native locomotion/State62 suites pass. The Cat Dancer case
reproduces the reported State62 -> State13 -> locomotion slot `+0x28` crash
when the early dispatch is disabled, then passes with the handler restored.
It checks four rectangle edges, live member updates, rejection of a forged
module hash and balanced scratch storage. The native getter was checked against
the local original module and executable; no full-game or hosted build result
is asserted for these fixes.

## Bugs

- [A window resize after a sound's mixer was deleted stopped the game](../engine/bugs/port/resize-after-a-mixer-was-deleted-stopped-the-game.md) (port): XSoundPauseAll dereferenced a stale mixer word.
- [Part of the Case panel was drawn outside its sliding layer](../performance/bugs/port/case-panel-drawn-outside-its-sliding-layer.md) (port): Motion capture clipped without the native surface origin.
- [The port's Case buttons were drawn over toys and pets in front of the Case](../interface/bugs/port/case-buttons-drawn-over-toys-and-pets.md) (port): The magnifier and the gear were page elements over the whole game picture.
