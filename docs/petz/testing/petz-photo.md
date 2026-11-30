# Petz Photo and picture checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the Petz Photo dialog and Postcards, the Case's camera button and toolbar, the picture
formats, pet pictures and the Picture Gallery, and the list of host services that no host provides. The features
are described in [Petz Photo](../interface/petz-photo.md).

Browser checks run the published page in headless Edge with the GPU off, their own server and storage and real
input; they end with the game's Close and need a new folder for `--out` or `--evidence-prefix`.

## Camera photo replacement after encoding

The camera persistence test starts a JPEG XL save and repeats it with the original name still present, rewritten to different bytes of the same size, and deleted. Only the first accepts the encoded replacement. The runtime filesystem previously returned two full PNG copies for the two existing paths. The same checks now complete without requesting a copy. The gallery round trip separately uses the real encoder, decodes the resulting image, and checks its alpha, backup and restoration. A download test calls the same close handler the application registers. Both the successful JPEG XL result and a failed save skip the former synchronous copy of the raw PNG. A raw download still snapshots the bytes at close, before the caller can change them.

## Petz Photo

`tests/petz/check_browser_native_photo.py` runs the Case camera on the production
page with real input, in the default worker runtime or the main thread with
`--runtime main`.

```powershell
$env:PYTHONPATH='.'; python tests/petz/check_browser_native_photo.py
python tests/petz/check_browser_native_photo.py --runtime main
```

The profile starts in the Adoption Center and makes two pets of its own (Pick
A Pet's breed row 15, command 3015, in each free slot, the other slot perhaps
already holding a stray, which is adopted with it; Adopt Now; both named),
which arrive in the Family Room. With the Case folded it presses the camera button: dialog 135
must open with the photo (a 24-bit DIB), kept at once as `petz0.jxl` in the
JPEG XL format of a profile that chose none (a JPEG XL file of the photo's
exact pixels, in the browser's photo store and, once stored, the game's own
file), the line saying the photo is in the Picture Gallery, no Auto Save box
and no Save or Cancel button, Background, Toyz (ticked), Transparent (not
ticked) and Gallery, and Take Another Photo, Take Other Petz Photo, Take Both
Petz Photo and Postcards enabled. Take Other Petz Photo, Take Both Petz Photo
and, with Background ticked (stored at once), Take Another Photo must each
keep a new photo (`petz1.jxl` to `petz3.jxl`, the last a screen copy of many
colours). The close box closes the dialog; the photos stay and nothing is
handed to the computer. In the Circus the camera opens the dialog again
(`petz4.jxl`) and Postcards opens dialog 225 over the hidden photo dialog: the three
owner-drawn choices must show the postcard pictures, the middle choice puts
bitmap 229 under the photo (the postcard's first pixels are the picture's),
**>** scrolls the strip, Right moves the photo 4 pixels (fewer when the photo is
nearly as wide as the postcard, which keeps it inside), Browse For Picture takes a
432 by 306 BMP through the page's file picker as the background (without
changing the current directory) and Save stores the postcard as `petz5.jxl`, a
JPEG XL file of its exact 432 by 306 pixels, hands that same file to the
computer and shows the photo dialog again. After a reload the six files are
back in `C:\Petz\PetzPix` with their exact bytes and the next free name is
`petz6.jxl`. The game must keep running throughout. Its first
run with the current dialog (worker) found the postcard handed to the computer
as the PNG the game writes for the moment under the `.jxl` name (bytes
`89 50 4E 47`, while the stored `petz5.jxl` was right); with the download made
from the stored file it passed twice in each runtime (headless Edge, GPU off:
worker 104 s and 81 s, main 81 s and 83 s, machine load 19 to 91 %). A pet over a Case button takes the press, as it takes a
player's ([presses the Case ignores](../world/case-and-door.md#presses-the-case-ignores)):
every Case press of the check (the slot for Pick A Pet, fold, camera, unfold)
waits until no pet's bounds cover the button and is repeated when a pet covered
it (`press_until`).
After this change the check passed six times in six on the main
thread against a copy of the code that had failed, while other
browser checks ran, and in the working tree twice on the main thread and twice
on the worker. A pet counts as out only once it is in the room: the pet the
game brings to the Case's Door by itself at the start waits behind the closed
Door, holding a Case slot, and is waited for (and taken out through Pick A Pet
if it goes back into the Case); and since the Case does not fold while a pet of
its slots is at its Door, each fold waits until none is and is repeated if the
Case refused it for one.

### Go To with the photo dialog open

`tests/petz/check_browser_native_photo_travel.py` keeps the Petz Photo dialog open
across scene changes on the production page, in the default worker runtime or
the main thread with `--runtime main`. It needs no pet.

```powershell
$env:PYTHONPATH='.'; python tests/petz/check_browser_native_photo_travel.py
python tests/petz/check_browser_native_photo_travel.py --runtime main
python tests/petz/check_browser_native_photo_travel.py --from Nursery --to "first travel row"
python tests/petz/check_browser_native_photo_travel.py --with-pet
```

The page starts in the Adoption Center with no pets. The check sets DlgGlobals
`+29`, as the Case's camera button and the Space bar do, and the next timer
opens dialog 135 (with no pet out, the port's dialog without a photo). It then
queues every scene of the loaded catalog (the Editor and the Nursery among
them) and the Adoption Center through SetArea (`4ceb10`), posts the Go To
menu's first travel row from the Nursery as the menu does (WM_COMMAND
`0x2cec`+3, Arabia), and returns to the Family Room: 17 moves. After each move
the game must still run, DlgGlobals must say the dialog is open (`+28`), not
hidden by a transition (`+30` zero) and a live window (`+24`), and the page
must show it. In the Family Room it presses the Case's inventory arrow twice
with the pointer; each press must change the Case's size and its Host value
`+353c` with the dialog still open. The dialog's close box (it has no Cancel)
must then clear `+24`, and one more move must pass. `--from` and `--to` run one move instead of the tour.

`--with-pet` makes its own pet first (Pick A Pet and Adopt Now, which moves the
game to the Family Room with the pet out) and opens the dialog with the Space
bar, so the dialog holds a photo of the pet. It takes the first travel row
(Arabia), goes to the Kitchen and returns to the Family Room, the pet coming
along, with the same requirements after each move; Take Another Photo must
then take a new photo (a mark set in the old photo's header is gone), and
the close box and one more move follow. It leaves the Nursery out: leaving the Nursery
puts every pet back into the Case
([getting back to the Nursery](../world/scene-travel.md#scene-travel-go-to-1)).

Both runtimes pass, also with the dialog's close box in place of Cancel (`--to Kitchen`) and, on the
worker, with `--with-pet`. Before the fixes the check stopped at the
first move with "Native Area activation requires nativeAreaIsWindow" in every
one of six from-to pairs in both runtimes (Nursery to Arabia, Adoption Center
to Family Room, Family Room to Kitchen, Kitchen to Adoption Center, Arabia to
Nursery, Salon to Back Yard), and, with the scene entry fixed, at the first
Case press with "Native Case size requires postMessage" (worker runtime). See
[scene changes with the dialog open](../interface/petz-photo.md#petz-photo-in-the-port). Not covered:
a mother and her litter in the Nursery (the reported case: the tour leaves the
Nursery without pets), the Postcards dialog open during the move, and a scene
change the game makes by itself (a birth, an adoption); they enter the scene
through the same `4aefd0` body.

### Host services no host provides

A ported module asks its host for a service by name on the shared `world`
object: `world.name(...)`, or a helper such as `call('name', ...)` that stops
with "Native ... requires name." when the world has no function of that name.
A module's unit test supplies its own function, so a name that no host
defines passes its tests and stops the game the first time a player reaches
that line. Four such stops were found (a room change, a Case
size change, turning tips off, a second mother coming out).

`tools/petz/world_services.py` lists them and compares the list with a reviewed
baseline, `tools/petz/world_services_baseline.json`. `tests.petz.test_world_services_baseline`
runs it in the CI Python list ([What the two lists hold](../../setup/ci.md#what-the-two-lists-hold)):
Python only, no assets, about 20 s.

```powershell
python tools/petz/world_services.py            # compare with the baseline, exit 1 on any difference
python tools/petz/world_services.py --list     # the unprovided names and the modules that require them
python tools/petz/world_services.py --update   # rewrite the baseline: reviews kept, new entries 'unreviewed'
```

- It tokenizes every `web/*.js` except the generated inventories and records
  each request on the identifier `world`: *required* (a call not behind a test
  of the same name; a string passed to a helper that throws when
  `world[parameter]` is missing; a name a loop over a string list checks; a
  value captured from `world.name` that the module never tests) or *optional*
  (behind `if(world.name)`, `world.name?.()`, or through a helper that falls
  back to the module's own body, such as `use('name', body, ...)`). Only
  modules reachable from `app.js` count.
- A name counts as provided when a game module reachable from `app.js` defines
  it in any form: on the world (`world.name = ...`, `Object.assign(world,
  ...)`, a computed `world[...]` pattern) or on another object (an object key,
  a generator method, `host.name = ...`). Hosts reach the world through
  platform objects, routing tables and the objects an importer passes as
  `world`, which a reading of the text cannot follow; `tug-execution-probe.js`
  and `toy-probe.js`, the diagnostic page's probes, do not count. The blind
  spot: a name defined only on an object that never reaches the requester.
- Each baseline entry is one line: the name, its status, a one-line reason
  with the evidence (the original address, the guard, the class test) and the
  modules that require it. Statuses: `unreachable` (no player path reaches
  it), `guarded` (a test before the request keeps the shipped game off it),
  `served` (served without the shared world: by the module itself or by the
  host object its importer passes), `boundary` (a deliberate stop for a class,
  slot or case the port does not route), `open` (a player can reach it, not
  fixed: the reason says how) and `not-established` (reviewed, reachability
  not settled: the reason says what remains).
- The test fails on a required name that nothing defines and the baseline
  lacks (`new: ...`), on a module that newly requires a reviewed name (`new
  requester: ...`), on an entry whose name is provided now or no longer
  required (`gone: ...`), on a listed module that no longer requires it (`gone
  requester: ...`), on an entry without a status and a reason, and on a
  baseline not in the written form (one sorted line per name).

To update the baseline after a change: if the change asks the world for a new
name, provide it on the shared world (the usual answer); if the request is a
deliberate stop or cannot run, run `--update` and replace the new entry's
`unreviewed` status and empty reason with the review. If the change provides a
listed name or removes a request, run `--update`: the entry or the requester is
dropped. A module that newly requires a reviewed name comes back `unreviewed`
with the old review kept in its reason, to be confirmed for the new module.
Review the result as a diff: each entry is one line.

The running game is the authority on what the hosts provide. The comparison with it was made once with two
scripts that are not part of the repository: one starts the production page and asks the running world for the
type of every requested name, the other joins that with the scan. Both runtimes had the same 1,149
functions;
707 required names were on no running host. Every one of the 654 names the
check listed then was among them; the other 53 are defined on the host objects that
importers pass as `world` (the Ballz frame allocators, the light-frame host,
the stack and frame-data hosts) and were reviewed one by one.

Result: 4,681 requested names in 1,607 modules, the 707 by group:
357 explicit boundaries (Unknown, Unrecovered or Unsupported in the name: the
deliberate stop for a class or slot the port does not serve), 145
class-directed calls (`invoke...Virtual`, `cast...`), 98 arms of another class
in a constructor or destructor, 23 failure or diagnostic paths and 84 plain
services. After the fixes that followed (the Bird Feeder's birds at a room change;
the LnZ readers, which asked `reportNativeLnzSectionsDiagnostic` for the trace
`4098f0` that the world serves as `reportRawMemoryDiagnostic`) the baseline holds
653 entries: boundary 358, unreachable 238, not-established 25, guarded 19,
served 12 and open 1 (the Editor's name dialogs, in
[reported bugs](https://github.com/PetzReframed/Reframed/issues)). The class-directed calls
and other-class arms were reviewed by domain: most dispatch over objects the
port builds with one class only (the Trait rows 5a95bc, the GoalManager
5bf1ec, the reference-link tables, the genome rows, the XDrawPort surface
5aa34c), so the other arm cannot run. The explicit boundaries were sampled by
kind: an arm for a class that a class module's own test rejects, or a slot of
a shipped class the port does not route; which shipped classes reach each was
not established.

Limits. The scan follows names, not conditions: a required call inside an
`else` after a table test, or behind a guard on another name (`'global66a338'
in world`), is listed although it cannot run; its review says so. Reviews by
group are only as good as the reading behind them; `not-established` entries
name what was not traced.

### The two-Mothers warning

`tests/petz/native-pet-state-enter-door.test.mjs` has two tests in which a mother
with a newborn comes out while another pet with a dependant is in the room, on
a world with no service named `nativeApplicationMessage401b40` (the running
game has none). With the warning on, the ported WarnErr queues shell request
7 with type 0x3a and the texts of strings 5543, 5544 and 5657; shut off, or
with no second mother, nothing is queued and the entrance goes on. On the
code before the fix both stop with "Native enter-door state requires
nativeApplicationMessage401b40." It has not been played in a browser: that
needs two litters.

### The pulled pointer

The tug-of-war with the hand ([the pulled pointer](../pets/petting-and-cursor.md#the-pulled-pointer-setcursorpos-and-clipcursor)):
- `tests/petz/browser-cursor-pull.test.mjs` (7 tests, no assets): SetCursorPos pulls
  the input platform's view and a held mouse moves it on; released, the view
  stays until the mouse moves, then each move takes half its length off the
  pull, never backwards and never faster than the mouse plus rounding, until
  the view is on the real pointer; a touch or pen contact and a lost focus end
  the pull; a finger and the magnified view pull the game only; ClipCursor
  confines the view, NULL frees it and an empty rectangle stops; with the real
  `45f250` body, input step (`402f30`) and window platform, the update after
  the warp reads the point TuggeeDraw gave and a later move moves it on; a
  release during a pull posts the pulled client point and MSG point; the
  cursor host shows no cursor on the client, draws the current image less its
  hotspot and gives the CSS cursor back afterwards (a system cursor stays on
  the client); the page follower places the image at every pointer event and
  every change of its offset, and not while it is hidden. On the input
  platform before the change the read-back test stops with "Native cursor move
  requires clipCursor."
- `tests/petz/native-ballz-held-toy-drawing.test.mjs`, "every toy a pet carries
  answers the tug-of-war virtuals" (original modules): State 59's `+38`,
  `+18c` and `+224` for every carried toy class the port builds. On State 59
  before the change every ball, chew, disc, doll, Plush, Bone, Stick, Tug Toy,
  Milk Bottle and Auto-Rolling Ball stopped with "Native state59 requires
  invokeUnknownNativeState59Virtual."
- `tests/petz/native-pet-tug-pointer-original.test.mjs` (original assets, about 35
  s): in the production world update, a test dog adopted by the port's code
  holds the Tennis Ball the player took out of the Case (the dog's mouth
  pickup is called directly), and the player presses on the ball and holds
  still. Result: State 59 at the first press and 15 pulls onto the ball
  while the real pointer stayed put, each read back by the next update; the
  release ended the tug and the view rejoined the real pointer as the mouse
  moved. The same scene before the change stopped at the tug's first update
  with the State 59 message above and, with the ball's slots routed, with
  "Native cursor move requires clipCursor."
- `tests/petz/check_browser_native_tug_pull.py [--runtime main] [--out DIR]` (Edge,
  headless): adopts a Scottie through Pick A Pet and Adopt Now, drags the Case
  by its handle to the right, away from the Door at the room's left edge where
  pets come in, lets the dog out of the Case, waits until it has walked in so
  that a spot beside it is in the room and off the Case, takes the Tennis Ball
  out of the Case inventory with a real press, releases it there and has the
  dog take it in its mouth (the pickup called directly), then
  presses on the ball with the real mouse while the ball is neither behind the
  Case nor outside the view, and holds still. Required: State 59; the game's GetCursorPos on the
  ball and off the real pointer; no cursor over the client and the drawn
  hand's corner at the game's view less the hotspot of the cursor frame the
  game applied (XCursor's `+120`; the hand's frame can change during
  a tug), at every sample with no update between the reads; the drawn hand
  moving with a 6 by 4 pixel move of the mouse before the game's next update
  (when no update lands between the two reads);
  after the release, the tug over and the hand still drawn where it was put;
  after moves of 8 pixels, no drawn hand, the CSS cursor back and the game's
  view on the real pointer. `--out` keeps six screenshots (before the press,
  three during the pull, after the release, after the moves) with a ring that
  marks the real pointer; headless screenshots never show the CSS cursor
  itself. Both runtimes pass (final runs, before the Case was moved first): worker, 10 pulls, the
  hand back under the pointer after 12 moves; main, 32 pulls, 4 moves. Earlier
  runs (13 to 33 pulls) passed the same requirements, and one
  failed only an earlier form of the check that took the hotspot to be fixed:
  the hand's frame changed during that tug. In every run the pulls paused while
  the dog was in its tug action, as in the original.

### Control and Shift held at start-up

`tests/petz/native-application-initialization.test.mjs`, "Control and Shift held at
start-up start the game without the registry question or ZapKeys": with both
keys reported held and no message box service, initialization succeeds, loads
strings `0x1591` and `0x1592` and does not run ZapKeys `477aa0`. On the code
before the change it stops with "Native application initialization requires
messageBoxA." `tests/petz/check_browser_native_start_keys_held.py [--runtime main]`
presses both keys before the page's script loads and repeats them while it
loads, then requires the game to play in the Adoption Center with both keys
still read as held, no message box service and no page error
([the decision](../engine/shell-and-actor-updates.md#native-shell-and-actor-update-ownership)). Both
runtimes pass (worker at update 44, main at update 42); before the
change both stopped with that message.

### Camera picture formats

`tests/petz/check_browser_native_photo_formats.py` runs its own server with
`PETZ_SKIP_PREGAME`; each browser profile adopts its own pet in the Adoption
Center (Pick A Pet, Adopt Now, the naming dialogs) and takes photos with the
original Space shortcut in the Family Room.

- Fresh profile (1200 by 900): nothing is stored, and the game's format is
  JPEG XL; the Format list reads JPEG XL, BMP (Original), GIF, PNG. The first
  photo is in the photo store as `petz0.jxl` as soon as it is taken, before any
  press in the dialog: a JPEG XL file (no package) that the page's codec
  decodes to the photo DIB's exact pixels, all opaque (any colour one level of
  red darker is counted apart, as the vendored decoder's deviation), and the
  game's own `PetzPix\petz0.jxl` becomes that same file once it is stored.
  Nothing is handed to the computer, then or at any later point of the
  profile. The dialog shows no Auto Save box
  and no Save or Cancel button, its background box reads Background, Toyz is
  ticked, Transparent is not, Gallery is a button, and its first line is "This
  photo is in your Picture Gallery. Open the gallery to download or delete
  it.". Marking the Background box changes the game's option (Shell `+3e5`) at
  once, and back. The close box closes the dialog and `petz0.jxl` stays
  stored; so does `petz1.jxl` after a second photo. With Background unticked
  and Transparent ticked, Take Another Photo keeps `petz3.jxl`, whose clear
  pixels are as many as the game's mask, every other one opaque, and every
  colour, under a clear pixel too, the photo DIB's; the game's folder gets the
  same file. Then PNG is chosen (stored at once) and the next photo is
  `petz0.png` (a PNG signature, an IHDR size equal to the photo DIB's, browser
  decoding to the DIB's exact pixels), then `petz1.png`.
- Known intermittent failure (2 of 7 worker runs, on a busy machine): a press was lost with no
  error and the game running. One press of Browse For Picture showed no picker for 60 seconds; in another run
  the Petz Photo window's close box, pressed right after the Picture Gallery was closed over it, left the window
  open; in a third the Space bar on the focused client took no photo. The request path itself (the dialog's
  command, `416d20`'s `open-file` intent, `browser-native-pet-persistence.js`, the worker's `openFileRequest`, the
  page's picker) has no step that discards a request, and the picker needs no user activation. The cause found by
  reading, not yet confirmed by a failing run's record: a save boundary, here the pet autosave (every 60 seconds;
  held back while a dialog command waits for the picker, so it starts right after the picker's answer), keeps the
  container inert for the write; a click on a dialog control then goes to an ancestor of the container and the
  client loses the keyboard focus, and both were dropped without a trace.
  `browser-application-client-input.js` now keeps them (see [Input during a save](mobile-layout.md#input-during-a-save));
  `tests/petz/browser-client-input-save-boundary.test.mjs` covers it. The check retries nothing. A press that has
  no effect fails with a named message ("Browse For Picture: no picker", "Petz Photo close box: the window
  stayed") and records the mouse, pointer, key and focus events the page received, what is at the button, the
  page's open dialogs and inert elements, the focused element, the game's native stack frames (above 0: a command
  is waiting for an answer that was lost), two update counts 1.5 seconds apart and the autosave status around the
  failure. If the failure returns with no autosave near it, this cause is not the one.
- Postcards from the next photo: Browse For Picture offers BMP, PNG and JPEG XL and
  refuses, with the picker's own message and the background unchanged, a text
  file named `.png`, the PNG named `.bmp`, the PNG cut in half, an interlaced
  PNG whose image data is too short, an animated PNG (`acTL`) and a
  5000-pixel-wide PNG; a text file named `.jxl`, the PNG named `.jxl`, the
  photo's `.jxl` named `.png`, that `.jxl` cut in half, an animated JPEG XL
  header and a 5000-pixel-wide one. Then `petz0.png`
  and the same photo as the BMP the game writes (its file header plus the
  DIB) give byte-identical background blocks (`659768`) and postcards
  (`659760`, after the same Up and Down redraw), and the converted BMP is the
  one kept as `C:\Uploads\petz0.bmp`. The same photo as a lossless `.jxl`
  (the page's codec) is answered as `shot.bmp`, the BMP the page converts it
  to, kept as `C:\Uploads\shot.bmp`; the background block is that BMP's DIB,
  and when the decoder gives every colour back (both recorded runs) the
  blocks and the postcard are the PNG's. The profile then leaves three browsed
  pictures at Close (the original's leak, one per Browse).
- Choosing BMP in the dialog stores it at once and the next photo is kept as
  `petz0.bmp` (the original header plus the DIB, byte for byte); GIF likewise
  (`petz0.gif`, decoding to the DIB within the palette's error).
- Transparent is greyed with the tooltip "Transparent needs Background
  unticked and the JPEG XL or PNG format." while the Format is GIF and while Background
  is ticked, and usable otherwise. Ticked, Take Another Photo keeps
  `petz4.png` as an RGBA PNG: its clear pixels are exactly the game's mask
  (the count and every position, more than none and fewer than all), every
  colour, under a clear pixel too, is the photo DIB's, and the browser's own
  decoder agrees on which pixels are clear. With the Format BMP at the moment
  of the photo there is no mask.
- Toyz unticked is stored at once and reaches the game. Gallery opens the
  Picture Gallery over the dialog, which stays; the gallery lists every stored
  photo and marks the Transparent one. Then, over the whole game window
  in the Family Room (its Cuckoo Clock, picture frame, pillows, scratching
  post and brush are toys), the room drawn without toys is compared with the
  screen copy of the same moment: 21,000 to 24,000 pixels differ, every one of
  them within 48 pixels of a sprite's rectangle and none on the still room,
  every toy in view differs somewhere, and the pixels on toys outnumber those
  on other sprites (a pet, an animated thing of the room: the screen shows
  them as last presented) by more than twenty to one. Without background the
  camera's gathering over the whole window has toys with the box ticked and,
  unticked, the same list without them, and that list's photo has a mask. A
  real photo with Background ticked and Toyz unticked is kept and decodes to
  its DIB.
- The camera button has no tab and no menu: over it the page has one zone with
  nothing painted. The secondary mouse button on the camera, and Alt with the
  primary button, each open the Picture Gallery; ten ticks later no dialog is
  open and the stored photos are unchanged. The Options menu has no Photo
  Options row. The primary button takes a photo and opens the dialog.
- General Options shows no Camera Options group and neither camera box, and
  no Format control; OK and Cancel leave the background option as it is. After
  a reload the stored choices are back (PNG, Toyz ticked, Transparent not) and
  every photo, the `.jxl` ones included, is mounted with its bytes.
- Stored-BMP profile (390 by 844, touch): a stored BMP choice, Toyz stored
  unticked and `petz0.bmp` written to the photo store before the game starts.
  The file is mounted unchanged, the game starts with Toyz off, and the dialog
  shows BMP, Toyz unticked and Transparent greyed. The phone layout makes the
  Format select (16-pixel text), Take Another Photo, Background, Toyz,
  Transparent and Gallery 44-pixel targets inside the screen, and the Auto
  Save box, Save and Cancel are not shown. The photo taken is stored as
  `petz1.bmp`. A finger held on the camera button for 0.8 seconds opens the
  Picture Gallery; ten ticks later no dialog is open and the stored photos are
  unchanged, though the press had reached the game. A tap on the camera takes
  and keeps `petz2.bmp` and opens the dialog, whose Gallery, tapped, opens the
  gallery over it. General Options at phone size has no camera boxes. The
  player backup ZIP holds every stored photo with its exact bytes.

Each page ends with a native Close. The fresh profile allows only what the
original Postcards dialog never frees (bitmap 233, `659420`, and each browsed
picture, `659768`, which a second Browse overwrites, two locks each); every
other owner must be released. Screenshots of the dialog, the camera, the postcard
and General Options at both sizes are written to the output folder.

```powershell
python -m tests.petz.check_browser_native_photo_formats --runtime worker|main --out <new folder>
```

Both runtimes passed, also after JPEG XL became the photos' format: the first
photo `petz0.jxl` decodes to the photo's exact pixels, the Transparent photo has exactly the mask's count of clear
pixels, and no colour is one level of red darker. The room without toys differed from the screen copy in 23,831
pixels (23,774 on toys) on the worker and 21,957 (21,937) on the main thread. In the phone profile the camera
button, and with it the zone that takes the held finger, measured 9.1 by 9.1 pixels on screen. The Background
box's text has no leading space (the original's set it 4 pixels right of Transparent's). A pet reacting to the
camera can reach an unported pet action (`invokeUnknownNativePetActionStateVirtual`, slot `0x2a8`) and stop a
run; that is not a camera failure.

The saved PNG also decodes with Windows' own image decoder
(`tests/petz/decode_browser_photo.ps1`). Encoder tests decode independently with
Windows System.Drawing, covering orientation, padding, all 256 palette entries,
truecolour GIF quantization, malformed/oversized images and checksums. Storage
tests cover exact mixed BMP/PNG/GIF ZIP export/restore.
`tests/petz/browser-photo-format-settings.test.mjs` covers the PNG default, kept
stored choices (BMP included), that only a choice is written, the dialog
select (placement, immediate change, no rollback, visibility and disabled
policy), the Toyz and Transparent boxes and the Gallery button where Cancel was (defaults,
placement, a change kept at once and read back at the next start, Transparent
greyed with its reason while the dialog's Background box is ticked or the
Format is not PNG, `store` and `snapshot` by key, each deployment key and the
gallery's own keys), General Options without the Format control, the camera boxes and
their group (and the closed gap), the dialog template with the Auto Save box,
Save and Cancel not visible and Background renamed, the camera
button's zone (placed while a Case runs input, on the
camera button, moved with it, hidden otherwise) and Reset rooms clearing the
three camera keys. `tests/petz/browser-photo-format-transport.test.mjs` (2) runs
the host's and the worker's own source: the format, and the two boxes by
their keys, start from the page's stored values and a change in the worker is
stored by the page. `tests/petz/browser-photo-encoding.test.mjs` (6) has the RGBA
PNG: alpha 0 exactly where the mask says, the colours of the opaque PNG, a
mask of another size refused, and storage validation taking colour type 6 and
still refusing another type or a cut file. `tests/petz/browser-picture-jxl.test.mjs`
(18) packs such a PNG and rebuilds it byte for byte, with the alpha in the
JPEG XL picture and in the thumbnail (whose edge pixels mix only the drawn
colours). `tests/petz/native-general-options.test.mjs` checks that OK
does not read a hidden box: a camera option changed while the dialog is open
keeps its new value, visible boxes are stored as before and Cancel stores
nothing. `tests/petz/browser-picture-png.test.mjs` converts known PNGs to exact BMP
bytes (every colour type, bit depth and filter, 16-bit high bytes, palette and
colour-key transparency, alpha on white), round-trips the game's own PNG photo
encoder to the BMP pixels it would have saved, and refuses broken, truncated,
mis-checksummed, oversized and animated files with their reason
and the pickers' messages; its interlaced cases are under
[Interlaced PNG pictures](../../testing/pictures-and-converted-formats.md#interlaced-png-pictures). Not covered: mobile WebKit, and a PNG with gamma or
colour-profile chunks in a real browser (the converter ignores them).

### Camera: every photo kept, alternate press and no pet out

What it is: [the camera's dialog, its alternate press and the camera with nothing to
photograph](../interface/petz-photo.md#petz-photo-the-case-camera).

Node (`node --test`, Node 26):

- `tests/petz/browser-application-client-input-page-press.test.mjs` (5 cases, in the CI's Node list), three of them
  on an element bound with `alternatePress` inside a game window: the primary button on it is the game's press,
  posted at once with the press's client coordinates; the secondary button, and the primary one with Alt, post
  nothing to the game for the press or its release, do not show the button held to the game, and run the
  element's handler on a release over the element (not on the press, and not when released elsewhere); beside the
  element the same buttons are the game's, and so is a press on it while a game window holds the capture. Alt held
  for such a press is released as `WM_KEYUP`, not `WM_SYSKEYUP`. A finger held still on the element reaches the
  game as a press at once; after 500 ms the handler runs and the press is cancelled as abandoned (no button-up
  message); a tap, a finger that moved more than the tap's 10 pixels and a touch the browser cancelled run nothing.
- `tests/petz/browser-picture-gallery.test.mjs`, the camera case: the page part is one zone exactly over the camera
  rectangle with no child, text or listener of its own, bound for the alternate press, whose handler asks for
  the gallery and for no photo; with the gallery's key hidden or disabled (`menu.file.picture_gallery`,
  `command.61404`, `menu.file`) there is no zone and no Case tracking.
- `tests/petz/browser-application-menu-platform.test.mjs`: the Options menu's port rows are Sound, Debug, Cheat and
  Hosts Options; a callback named `photo` adds no row (Photo Options is gone).
- `tests/petz/native-photo-dialog.test.mjs` (15 cases; not in the CI's Node list): the camera's request with no pets,
  with a stored Auto Save value of off and of on, creates dialog 135 with parameter 0 and gives no message
  box, shutter or capture; its first line is string `0x15ff`, the three Take buttons and Postcards are disabled,
  nothing is painted, marking the Background box stores it at once (the Auto Save byte is left as it was), the
  close box destroys the dialog, and a Take button of an open dialog with no pets still gets the original's
  message `0x20`. Transparent: the two-pass capture's mask is clear exactly outside the sprites, a sprite drawn in
  the fill's own colour stays, the photo's bytes are unchanged, and the next photo without the box has no mask. A
  photo kept quietly raises the quiet flag only while its file is written and closed (a postcard's Save does not);
  the Background box is stored at each mark, ticked and unticked; the close box and the unseen Save only destroy
  the dialog and write nothing. The mask goes only into the photo's own PNG (not a postcard's bitmap, a GIF or a
  BMP), the first line is the port's for a kept photo and the original's otherwise, and WM_DESTROY forgets the mask
  and the name.

Browser (headless Edge, GPU off, own server): `tests/petz/check_browser_native_photo_formats.py` (above) covers the
dialog and the alternate presses with a pet out on a desktop page and a phone-sized one, and
`tests/petz/check_browser_picture_gallery.py` ([Picture Gallery](#picture-gallery)) the zone, the secondary button and,
after its reload, the state with no pet out. Runs, all passing, while other work ran on
the machine: photo formats WORKER 165 s and MAIN 122 s (each with its phone profile); picture gallery WORKER
59 s, MAIN 101 s and `--idle` 28 s (with its phone sizes); Node (`browser-photo-format-settings` 7,
`native-photo-dialog` 15, `browser-application-menu-platform` 14, `browser-photo-encoding` 6,
`browser-picture-jxl` 18, `browser-picture-gallery` 10, `browser-picture-gallery-two-tabs` 7,
`browser-photo-format-transport` 2, `browser-native-photo-storage` 6, `browser-picture-keep` 13,
`browser-game-reset` 10, `browser-picture-backup` 8, `browser-application-client-input-page-press` 5). Two other
checks closed the dialog with its Cancel and now use its close box: `check_browser_native_photo_travel.py` (run
again, [Go To with the photo dialog open](#go-to-with-the-photo-dialog-open)) and `check_browser_more_hosts.py`
(not run again).

Not covered: a real mouse, touch screen or phone (Playwright's mouse and Chromium's emulated touch); Firefox,
Safari and mobile WebKit, whose own long-press behaviour (callout, selection) was not seen; a worker so busy
that it answers the press late (the rule lives in the client input, which then still sees the events in order;
read from the code, not provoked); a pet coming out while the dialog without a photo is open, then Take Another
Photo filling it (read from the code; in a trial the pet did not come out); the Adoption Center; the gallery's
no-pet stage depends on the pet waiting behind the Case's Door after the reload, and fails when the pet comes out
by itself first: that happened in the first of two MAIN runs (the camera then took and kept a photo, as it
should with a pet out) and not in the second. Also not covered: a photo taken
with Toyz unticked while a pet holds or rides a toy (the rule is read from the code: the toy is a `.toy` sprite
and is left out); a room that is fading while such a photo is taken; a Transparent photo's look in other programs.

### Case camera toolbar

The occupied-selector regression in
`tests/petz/native-case-bottom-border.test.mjs` renders the original Default skin
through real Case geometry and drawing. Both normal and open Case tests failed
when the connected-grid pass treated the icon and name as one cell: the vertical
divider was missing. The corrected pass preserves separate adjoining cells.
Tests require every divider pixel and the full shared top border in both rows,
then require a narrow dirty redraw to reproduce the complete occupied image.
Empty-row and surrounding-body assertions remain in place.

Run:

```powershell
node --test tests/petz/native-case-bottom-border.test.mjs tests/petz/native-case-connected-grid.test.mjs tests/petz/native-case-drawing.test.mjs tests/petz/native-case-grid-snapshots.test.mjs tests/petz/native-case-toolbar.test.mjs
```

This corrects the port's connected-grid composition; original skin assets,
click rectangles, pet appearance and the shared sprite decoder are unchanged.
Combined Pig/Bunny artwork and presentation-rate browser checks are separate
from these raster assertions.

`python -m tests.petz.check_browser_native_case_species_grid --runtime worker --group <group> --out <new folder>`
verifies occupied Case rows at the presentation rates 20, 40 and 60. A male pig and a male bunny, and a male dog
and a male cat, cover the four species' icons; the check builds both groups' pets by role, each pet alone, under
`--out/<group>`. Screenshot pixels show continuous dividers between icon and name
and joined top edges. The stock group uses Door Locked to keep the pets in and Debug Pause for an atomic pair of
geometry and screenshot after each change of rate, resuming between captures. This is a check of the static grid
and artwork, not of a moving Case.

`tests/petz/native-case-bottom-border.test.mjs` loads the original Default skin
through the native skin loader and renders both normal and open Case bodies.
The two regressions fail before the final pet row includes the retained
one-pixel body strip, and pass with a continuous border and four clean
background rows beneath it. Narrow dirty repaint produces identical pixels.

Both browser runtimes verify the bottom edge after inventory toggling,
folding/unfolding and dragging, with five captures each. The 108-pixel border
is continuous, the four rows below it contain only the Case background, and
all 3,456 checked pixels in the adjacent Door artwork match the pre-fix
captures.
Both finish with no runtime errors, unchanged source hashes and zero tracked
native owners on Close. This covers the default skin in sizes 0 and 1;
imported skin artwork is not exhaustively checked.

`tests/petz/native-case-connected-grid.test.mjs` has pixel checks for continuous single-pixel borders, intact cell
interiors, clipping and origin handling and colours decoded from a controlled SPR frame; geometry checks cover
the offset of the occupied second row, uniform toolbar height and gapless paging cells. In the browser, on both
runtimes, with a viewport of 2552 by 1274 and ten pet slots: the normal, open, folded and moved Case, and four
repeated camera clicks that keep the existing Photo resources. Screenshots show connected borders without spill
into the shelves. Imported skins are not covered.

`tests/petz/native-case-toolbar.test.mjs` covers the normal/open four-button
layout, aligned empty/occupied pet rows, movement, stable pressed rectangles,
camera underpainting, folded geometry and input dispatch for photos and both
size arrows. Actual compressed-SPR pixel checks reproduce the row spill and
verify both source widths, normal/pressed frames, transparency, origin,
partial clipping and offscreen positioning. The slot tests cover paging and the blue
arrow pixels, including their bevel, pressed and disabled states.

The repeated-camera component tests cover request 5 against an existing shared modeless window, stable handle
ownership, the native message handshake, and invalid, destroyed, hidden and minimised handles. The
partial-redraw regressions require that compressed SPR drawing with the real ten-slot paging renderer leaves the
whole pixel buffer unchanged when a full draw is followed by a small dirty redraw.

In the browser, on both runtimes, four repeated camera presses, covering all three Case sizes and the moved Case,
keep the same Photo HWND, DIB and icon handles and focus the existing dialog. Handle retention and the final
clean-up are the resource evidence; live graphics counts are not claimed. The check verifies that a pet is
admitted before it clicks, because a click on an already admitted pet opens Name Tag In Use.

`python -m tests.petz.check_browser_native_case_camera_bar --runtime main|worker
--evidence-prefix <new folder>` imports a built male cat (`tests/petz/built_pets.py`), uses only pointer input
and read-only observers in an isolated profile. It fails, with a saved cat and with the built cat
alike; the cause is not established. It opens Go To, takes a
valid 24-bit photo in all three Case sizes, uses both arrows and takes
another photo after dragging the Case. The normal/open controls have
distinct, contiguous hit rectangles. Pressed-camera and pressed-fold crops
check that their original icons fit; default-skin screenshots were reviewed
for intact icons and old button edges. When a pet stands in front of a button
and takes the press, the check drags the Case clear of the pets by its handle
and presses again.

Both runtimes pass. A run that passed its functional checks was once rejected by eye for row seams and pixels
spilling into the shelves, which is why the pixel checks above exist; the two icon bitmaps of the camera are
covered by the [photo leak fix](../interface/bugs/original/petz-photo-leaks-its-camera-icon.md).
The check uses the default skin; it does not validate every imported skin or the Case's movement at high
presentation rates.

Component coverage:

- `tests/petz/native-photo-dialog.test.mjs`: Shell request 5 (the Case camera)
  through the real command list and WM_TIMER reaches DoPhotoDialog (on the
  earlier code the timer stopped with "requires applyNativeTimerOption418900")
  and, with no pets, suspends on message 0x20; the photo without background
  equals the rule (palette 0xf5, the sprites in list order, bottom-up 24-bit
  rows, `height * stride + 0x13c8` bytes) for a known frame; the photo with
  background equals the display's pixels in the client-clamped rectangle;
  Auto Save numbering and the BMP file; a failed write's error 0x1f text;
  dialog 135's WM_INITDIALOG (Postcards enabled), Cancel and WM_DESTROY.
- `tests/petz/native-postcard-dialog.test.mjs`: the postcard build (`416eb0`) against
  an independent reference (black, the background and the photo centred,
  bottom-up rows, padded export); a chosen picture through DibFromBitmap at 24
  bits; a placement partly outside the postcard drawing only its inside pixels
  (bug fix; a 430-pixel photo at x = -3 builds a postcard); the move limits;
  the strip and the choices;
  WM_DRAWITEM's StretchBlt; Cancel, Close and Save (417b30, 417920); Browse For
  Picture's GetOpenFileNameA intent, the 432 by 306 limit and message 0x20a3;
  OpenDIB with a file header and bfOffBits, a headerless core header with
  RGBTRIPLE colours, and its NULL cases; WM_INITDIALOG (the four LoadBitmapA
  ids, SetWindowPos, the 0xf8 starting postcard from the renderer buffer) and
  WM_PAINT; after a picture is chosen, WM_DESTROY clears `659764` and the next
  WM_INITDIALOG points it at the newly loaded picture of the same slot, which
  the rebuild converts (bug fix), while a browsed file stays the background.
- `tests/petz/browser-native-photo-storage.test.mjs`: stored photos are mounted in
  `C:\Petz\PetzPix` before startup so the free-name search continues after
  them; a closed "wb" PetzPix file commits its exact bytes in close order with
  the prior content as the expected one; a failed commit is reported once.
  `closed()` answers the file as stored, which is what a postcard's Save hands
  to the computer: for a `.jxl` the game wrote as PNG the JPEG XL file the
  store made (also the game's file then), for another photo its bytes, and
  `null` for a path outside PetzPix or a failed commit (this case fails on the
  earlier `closed()`, which answered nothing).
- `tests/petz/test_native_photo_dialog.py`: whole-body pins of `418900`, `417d50`,
  `417920`, `417b30`, `418670`, `48eb40`, `440750`, `43cd10`, `405ac0`, the
  `404310` photo step and the Case's button-2 arm, and their reached
  instructions and strings.
- `tests/petz/test_native_postcard_dialog.py`: whole-body pins of `417010` and its
  tables, `416d20`, `416eb0`, `4396d0`, `4396f0`, `43a330`, `43a460`, `43a4a0`,
  `43a5c0`, `43c990`, `4600d0` and `460070`; the message and command dispatch,
  the picture table `63b478` (230, 229, 227, 228), the strip and move limits,
  the size limit and message, SetWindowPos and the 0xf8 fill, WM_DRAWITEM,
  `43a4a0`'s unchecked unsigned column, and that Petz 5.exe imports no print or
  MAPI function.
- `tests/petz/test_native_application_ui_resources.py`: bundle v18 (dialogs 135,
  225, bitmaps 227 to 230, 233 and 234; v17 bundles still decode).

See [Petz Photo](../interface/petz-photo.md#petz-photo-in-the-port).

## Pet pictures

- `tests/petz/check_browser_native_pet_portrait.py [--runtime worker|main|both]`
  (default both): imports the test female and male cats, built through the
  port's adoption (`tests/petz/built_pets.py`), and delivers a
  litter with Cheat Options. It checks that every live picture has the palette
  index-4 background. It then goes from the Nursery to the Family Room and
  checks:
  - the saved mother-and-newborn picture;
  - the newborn pictures embedded in her file;
  - that the Case popup and the Petz Profile's Pick A Pet draw exactly the
    saved picture as `43d290` converts it, also on a fresh page.

  The last runs passed in both runtimes.
- `tests/petz/native-pet-picture-pair-original.test.mjs`: two live original cats,
  with `662cb0` laid out as on the page (`global662cd8` is `662cb0 +0x28`; the
  test checks that they are one memory). Every pixel of the combined picture is
  checked against the single picture and the composition rule. A last step
  gives `662cb0` a separate colour table that is all zero, the browser's
  earlier layout, and retakes the single picture. Its background
  must still be palette index 4, so it fails with the earlier fill,
  which read `662cb0 +0x28`.
- `tests/petz/test_native_pet_picture.py`: pins `43f230`'s reads of
  `662cd8..662cda` and `theirIdealBitmap +0x28 = 662cd8`.
- `tests/petz/check_browser_ideal_bitmap.py` (production page, `--runtime worker`,
  the default, or `main`): `global662cd8` must be `global662cb0 +0x28` as one
  memory. The header must be the one `43df30` writes. The palette must follow
  the original truecolor rule (entry 243 is `COLOR_HIGHLIGHT`). An 8-bit
  DrawPort made through the live `43d970` must get a DIB section whose colour
  table is the palette. Before the change the check failed: the
  table at `662cb0 +0x28` and the 8-bit DIB colour table were all zero. It
  passes in both runtimes.
- `tests/petz/browser-cheat-retake-pictures-original.test.mjs`: two worlds of the
  built test cats in the Family Room. In the second, both live pictures get
  the black background of the earlier port, then Retake picture on
  the male gives palette index 4 corners, saves him (the file holds the new
  picture) and equals byte for byte the picture the first world's game takes
  when it puts him away (`4d0220`); Retake all pictures then saves both.
- `tests/petz/test_native_ideal_bitmap.py` pins these instructions:
  - the export `?theirIdealBitmap@XAbstractDraw@@2UtagBIGBITMAPHEADER@@A` at
    `662cb0`, and the palette walk `662cd8..6630d8` in `43df30`;
  - the header stores in `43df30`;
  - the width, height and bit count stores in `43d970`, and both of its
    `CreateDIBSection` calls with `push 0x662cb0`;
  - the `palette.bmp +0x36` copy to `662cd8` in `450320`;
  - the 20 system-colour indices;
  - the unconditional stores of `GetSysColor(13)` into entry 243
    (`6630a4..6630a6`) and of `GetSysColor(4)` into entry 231.

See [Pet pictures](../interface/petz-photo.md#pet-pictures-and-the-mother-and-newborn-picture).

## Picture Gallery

What it is: [File > Picture Gallery](../../interface/picture-gallery.md), the stored photos and frame pictures in one
window (`web/shared/browser-picture-gallery.js`, `-panel.js`, `-runtime.js`).

`tests/petz/browser-picture-gallery.test.mjs` (13 cases, `node --test`, in the CI's Node list; asset-free: it passes in a copy
of `web/` and the test alone) runs the real frame picture and photo stores on a small in-memory IndexedDB with a keeper
that packs on the calling thread; every picture is made in the test:

- download names: a BMP photo its own, a PNG or GIF photo `petz3-png.bmp` / `petz4-gif.bmp`, a frame picture
  `picture-<the first 12 hex digits of its SHA-256>.bmp`, with more digits, then a number, when two would meet;
- the frame pictures the stored settings name: each `<toy> <id>'s PictFile` value of the game's registry key, the
  world checkpoint's entry first (also one it deleted), any case, and no other file;
- the window's data: every stored picture newest first with its thumbnail decoded to its size, each as its BMP (a PNG
  photo as the BMP the game writes for a photo, a GIF one through the page's decoder), all of them as one ZIP read back
  member by member; a damaged package left out of the ZIP and named; a picture deleted meanwhile said to be gone;
- the stores: a catalog without packages (with its exact fields), a package read as stored, a deletion only of the
  content shown; a photo the running game forgets leaves its folder, and the next save under that name is no conflict;
  a package stored before thumbnails gets one in the moment and keeps none;
- the File menu: Picture Gallery... right under Local Files..., in the game's File menu and the page's own, following
  its keys, and keeping its place when Local Files is hidden;
- the camera button: one zone over it with nothing drawn, whose alternate press asks for the window and for no
  photo; with the gallery's key hidden or disabled (`menu.file.picture_gallery`, `command.61404`, `menu.file`) no
  zone ([camera checks](#camera-every-photo-kept-alternate-press-and-no-pet-out));
- a Transparent photo: listed with `alpha` and a see-through thumbnail, shown with its own alpha and its fill's
  colour under the clear pixels, its BMP the photo without the box, its JPEG XL and PNG files with the transparency
  and its BMP and GIF flagged as flat;
- names: a typed name is one line of at most 80 characters without control characters (or none); a picture is shown
  under it, else its file name, else "Frame picture"; a download takes it with the extension of the format asked for,
  with characters a file name cannot have replaced, and a photo without one keeps its format in the name
  (`petz3-png.jxl`);
- what a window shows: Show by kind, favorites or room, a search whose words must all be in the shown name, the five
  orders with their ties, the rooms and the counts, and the list given left as it was;
- a name, a star and a room kept with the picture: listed again, the picture itself untouched, one field written at a
  time, a mount and a backup read unchanged, gone with a photo written anew under the same name, a room only a
  string of at most 64 characters, passed by the photo persistence from the game. The four download formats: JPEG XL
  is the stored codestream (decoding to the photo), for a GIF photo too; PNG, BMP and GIF are a photo's own file or
  the photo writers' file of the BMP; a ZIP's members carry the gallery names and the extension each was made in; a
  picture kept as bands is given as PNG for JPEG XL, counted in the ZIP;
- a JPEG XL photo's file (`browserPictureJxlPhotoTurns`, and the keeper's `photo` job): from the photo writer's RGBA PNG
  a JPEG XL file whose header says its size and whose pixels decode exactly to the PNG's, alpha and the colour under
  clear pixels included, with `alpha` and a thumbnail; an opaque PNG without; a `.jxl` file answered as it is; a cut
  PNG, a PNG of more than 1,048,576 pixels and a cut `.jxl` refused;
- a photo taken as JPEG XL through the photo persistence (the game's `petz0.jxl` closed as the PNG writer's file):
  stored as the `.jxl` file itself (no package; its content ID the file's SHA-256; thumbnail; `alpha` for the
  Transparent one; its room), the game's file replaced by it, listed as `jxl` with its size and alpha, its thumbnail
  and pixels, downloaded as itself, as the writer's RGBA PNG byte for byte, as BMP and GIF on its fill, named
  `petz0.jxl` / `petz0-jxl.png`, zipped; a start mounts it as bytes; a backup's entries take it and a restore into
  another store keeps its thumbnail and alpha; a PNG named `.jxl` in a backup is refused; the name written twice
  before the first was stored ends as the second photo's file in the store and the folder;
- Add pictures... with a `.jxl` (a lossless file of the project's encoder, 32 × 20): its BMP is the BMP of the same
  picture as PNG, so committing both stores one frame picture; the row is a package with its thumbnail and keeps no
  file beside it; the gallery lists it at its size, its BMP download is that BMP and its JPEG XL download decodes to
  the picture ([JPEG XL files chosen for pictures](../../testing/pictures-and-converted-formats.md#jpeg-xl-files-chosen-for-pictures)).

`tests/petz/browser-picture-gallery-two-tabs.test.mjs` (7 cases, `node --test`, in the CI's Node list; asset-free in the same way) covers
[two tabs on the same stored pictures](../../interface/picture-gallery.md). It opens the real stores twice, one set per
tab with its own keeper and gallery data, over one in-memory IndexedDB that both share; that database runs its
transactions one at a time in the order they were made and can keep one tab's transaction back until the other tab's
delete has landed. A running game is its photo persistence over its own filesystem and the files its start mounted.

- a frame picture deleted in one tab: the other tab's entry of it reads as gone (its BMP, its file), the thumbnail that
  tab holds still draws, Download all leaves it out and names it, its Delete answers that nothing was there, and the
  other picture stays whole;
- both tabs deleting the same frame picture, or the same photo, at once: one is answered yes and one no, and one row is
  gone; a download made just before a delete gets the whole picture, and one started with a delete gets the whole
  picture or is told it is gone;
- a photo deleted in one tab while its game runs (the game forgets the file) and that game's next photo saved under the
  freed number: the other tab's entry of the old photo is gone for its BMP, its file, the ZIP and a thumbnail made in
  the moment, its Delete is refused (another content) and the new photo is whole in both tabs; the other tab's game
  keeps its own copy, and its next photo under a number free in its folder is no conflict;
- work in flight in the other tab: the packing of a frame picture and of a photo stored in the old form, a thumbnail
  for a package without one and the chosen file kept beside its picture each find no row after the other tab's delete
  and write nothing;
- a picture given to a frame as the other tab deletes the row it found: stored again and read back exactly; a picture a
  game mounted at its start still opens after the other tab's delete, and the next start's list no longer has it;
- a window is told (`watch`) when one of its actions finds a picture changed or deleted in the other tab (its BMP, its
  file, each picture Download all leaves out as gone), not for healthy actions or a thumbnail it holds; its list read
  again no longer has the picture and has the new photo under the freed name; stopped, it is told no more;
- a name or a star given in one tab is listed by the other after reading again, each field written alone so that
  neither tab loses the other's, both at once on one row both land, and on a picture the other tab deleted (also one
  whose number a new photo took) it is refused as gone, told, and writes nothing.

The photo case failed before `browser-picture-gallery.js` compared a photo's content ID with the one listed: the old
entry gave the new photo's bytes. Not covered here: the running game's side of a delete (`removePicture`,
`removePhoto`, this room's frames given the game's own picture) with two tabs is read from the code, and the database
is a model of IndexedDB's ordering, not IndexedDB. The window's own behaviour for an entry that is gone is in the
browser check's `--idle` part (a second connection to the store plays the other tab). The file is in the CI's Node
list.

`tests/petz/check_browser_picture_gallery.py` (headless Edge, GPU off, real IndexedDB, own server):

- `--runtime main|worker`: a pet is adopted; a generated picture goes into the Family Room's first picture frame through
  its Select a Picture; a photo taken with the Space bar is kept as `petz0.jxl` (JPEG XL, the default: the store holds
  a JPEG XL file and the game's own `PetzPix\petz0.jxl` becomes that file) and a BMP photo is stored. From File
  the window shows the three as drawn thumbnails with JPEG XL as the chosen download format; a double click opens the
  frame picture, whose details name the frame of this room that shows it. With BMP chosen, Download gives the frame
  picture's BMP and the JPEG XL photo, whose details say JPEG XL, as `petz0-jxl.bmp` holding exactly the photo
  DIB's rows; Download all one ZIP of the three. Put in a frame... gives the
  BMP photo to the frame. Deleting that picture asks, naming this room's frame, and the frame shows the game's own
  picture; deleting `petz0.jxl` takes it out of the store, and the next photo taken takes `petz0.jxl` again with no
  conflict; that photo's `.jxl` file chosen from the computer in the frame's Select a Picture gives the frame the
  picture normalized from it, which is stored. The camera button has no tab and no menu; the secondary mouse button on it opens the window and takes no
  photo. Select a Picture's Picture Gallery... gives the BMP photo to the frame, then the JPEG XL photo, which is the
  same frame picture as its file chosen before. After a reload the frame keeps it,
  the deleted pictures stay deleted and the game's `petz0.jxl` is the stored file. Then, with no pet out (the pet waits behind the Case's Door), the secondary
  button still opens the window, and the camera button opens the Petz Photo dialog without a photo and without a
  message: its line says no Petz are out, the Take and Postcards buttons are disabled, the Background box is stored
  as it is marked, there is no Save or Cancel, and the stored photos are unchanged.
- `--idle`: before Run, from the page's own File menu, with no engine started. Two photos deleted behind the open
  window through a second connection to the store: Download on one and Delete on the other each say the picture was
  changed or deleted in another tab, and the window reads its list again by itself (the viewer goes back to the grid,
  or on to the next picture after a delete). The grid is one tab stop with no focusable cell: Ctrl+Home, the arrows,
  Space, Ctrl+A, Shift with an arrow, Enter (the viewer says "2 of 2"), Right in the viewer, Escape in each state. F2
  names a photo (the file keeps its name), the search finds it by two words and shows the empty text for none, F marks
  a favorite, Show lists favorites, photos and frame pictures, Sort by name orders the captions and is kept. Add
  pictures... stores a BMP and a PNG as frame pictures named after their files and names a text file with the
  picker's reason (and at the end a `.jxl`, stored as the frame picture its PNG is and named after its file, with a
  cut-off `.jxl` and a 5000-pixel-wide one named with their reasons). A click selects a picture alone and opens nothing; Ctrl+click adds one; Download as shows JPEG XL,
  PNG, BMP and GIF with JPEG XL chosen and nothing stored; the JPEG XL file starts with the codestream's signature
  and decodes to the photo's pixels, PNG is the photo's own file, the arrows move the choice, BMP and GIF follow, and
  four pictures selected come as one ZIP of GIF files under their gallery names. In the viewer the zoom grows and
  shrinks the picture, 0 and Fit restore it, the details read Photo, PNG, 20 x 16 pixels, the file name and "not
  recorded"; the slideshow moves on by itself with its place silent to a screen reader, and a key stops it. Two
  pictures picked by their corner boxes are deleted with one question whose first and focused button is Cancel. Then a
  download, Put in a frame... refused with its reason, a deletion. At 390 × 844 and 844 × 390 with touch: three and
  four columns, the window inside the screen, every shown button and format choice 44 pixels tall, a tap selects and
  two taps open, and Select a Picture with its Picture Gallery... button fits. The count reads "1 of 2 pictures"
  while the search leaves one out, and Clear selection, greyed with nothing selected, is pressed only when it is not.
  The viewer's canvas is measured as it is at that moment (the decoded picture's canvas replaces the thumbnail's, so a
  handle held on the first one read 0 pixels: a race of the check, not of the window).

Both parts of `check_browser_picture_gallery` (the game on either runtime, and `--idle`) passed, also after JPEG XL
became the photos' default format and the top area was reworked. Screenshots of
the gallery with pictures made through the stores (photos as BMP, PNG and GIF in eight sizes, some Transparent,
and frame pictures up to 1024 × 768) at desktop and phone sizes, upright and sideways, were looked at, not
compared by a check. The phone layout was corrected from them: the questions' buttons had stayed 23 pixels high,
the viewer's last row lay under the window's bottom line, the details panel opened out of sight, "JPEG XL" was
cut, and held sideways the window opened with no picture in view.

**With 300 pictures and the game running** (a one-off measurement, not a tracked check: 300 small
pictures made through the stores, 200 photos, 17 of them Transparent, and 100 frame pictures; the game in the
Adoption Center behind the window; the machine under other load). The game's rate is its ticks per second over 6
to 8 seconds; the window opens from the File menu; the grid is then scrolled end to end in steps of 0.8 of its
height every 120 ms:

| Profile | Ticks/s before | while opening | while scrolling | Window open | First screen drawn | Last screen drawn after the scroll began | In the document at the end; frames |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop 1280 × 900, worker runtime | 19.95 | 19.95 | 20.12 | 0.2 s | 0.75 s | 2.08 s (17 steps) | 35 of 300 cells, 273 elements; longest gap between frames 17 ms scrolling, 17 ms opening |
| Desktop 1280 × 900, main-thread runtime | 20.07 | 20.11 | 20.0 | 1.56 s | 2.5 s | 2.45 s (17 steps) | 35 of 300 cells, 273 elements; longest gap between frames 33 ms scrolling, 33 ms opening |
| Phone 390 × 844 with touch, worker runtime | 20.0 | 19.95 | 19.96 | 0.27 s | 0.64 s | 4.61 s (36 steps) | 18 of 300 cells, 166 elements; longest gap between frames 33 ms scrolling, 17 ms opening |
| Phone 390 × 844 with touch, main-thread runtime | 19.95 | 20.06 | 20.0 | 0.64 s | 1.98 s | 5.8 s (36 steps) | 18 of 300 cells, 166 elements; longest gap between frames 67 ms scrolling, 67 ms opening |

The grid keeps a few dozen cells in the document whatever the count, and the game keeps its 20 ticks a second while
the window opens and scrolls. On the main-thread runtime at phone size one gap in twenty between the page's frames
was 50 ms or longer while the grid scrolled (the game's rate did not change); in the worker runtime, the default,
one gap of the scroll was 33 ms and the others one refresh. Limits: the table holds one run each on a loaded
machine (the main-thread times to the window vary with the load), small pictures (a thumbnail is at most 160
pixels a side whatever the picture), Chromium only, an emulated phone (a desktop processor), and the game idle in
the Adoption Center rather than with pets out.

The other checks the gallery's wiring touches were last run against the code before the rebuild, and
passed then: `check_browser_native_picture_selection` (both),
`check_browser_mobile_native_pickers`, `check_browser_idle_file_transfer_menu`, `check_browser_mobile_file_transfer`,
`check_browser_quick_backup` (worker; the page's File menu before Run lists Picture Gallery...),
`check_browser_phone_panel_scroll` and `check_browser_application_startup` (both). They were not rerun after it.

Not covered: a screen reader (roles and names are set as the ARIA grid and dialog patterns ask and were read back in
the check, not listened to); real touch (pinch and swipe in the viewer are read from the code; the emulated taps are
checked); Firefox and Safari; several hundred large pictures; a picture over 1,048,576 pixels asked for as JPEG XL in
a browser (the PNG given instead is checked in Node).

## Picture favorites, fixed camera format and keybind controls

```text
node --test --test-concurrency=1 tests/petz/browser-photo-format-settings.test.mjs tests/petz/browser-photo-format-transport.test.mjs tests/petz/browser-picture-gallery.test.mjs tests/petz/browser-picture-gallery-two-tabs.test.mjs tests/petz/browser-native-photo-storage.test.mjs tests/petz/browser-application-client-input.test.mjs tests/petz/browser-application-input-platform.test.mjs tests/petz/browser-options-panels.test.mjs tests/petz/browser-application-menu-platform.test.mjs
```

Coverage includes fixed JPEG XL camera settings despite older preferences,
main/worker preference transport, lossless photo persistence, extension-free
labels and correctly suffixed exports, favorite deletion refusal in both stores,
stale requests from another tab, and mixed selection filtering. Two native frame
actors exercise a favorite set during frame clearing: deletion refuses and their
original picture and option assignments are restored. A failed restoration is
reported explicitly rather than presented as successful protection of the frame
placement; the stored favorite remains protected by its transaction.

Keybind coverage includes conflicts and malformed preferences, native Space/arrow
message and held-key mapping, focus/blur releases, independent touch controls,
immediate persistence, defaults, and Cancel/Escape rollback while a worker write
is pending.

A headless Edge check of the real gallery and Keybind Options panels, with synthetic pictures and no game assets,
passed refusal of deleting a favorite (single and by keyboard), mixed bulk deletion, deletion after the favorite
mark is removed, captions without extension, and shortcut preview, Cancel, Close and reset. It is a check of the
UI component, not of gameplay.

`check_browser_native_photo_formats.py` and `check_browser_picture_gallery.py` expect JPEG XL for every new camera
capture, existing older pictures preserved, no camera format selector, clean export names and protected
favorites. Listed as not established: no run of their full game scenarios is recorded after the favorites and
keybind change.

## Photo resource-label validation

The catalog and dialog tests cover the Photo title and four native buttons, the English fallback, exact resource,
procedure and control guards, literal text, hidden controls, native text readback and the precedence of a later
WM_SETTEXT; the camera and resource-label regressions include the Space shortcut and the fixed JPEG XL storage.
These labels do not alter capture or storage.

A real Edge DOM check used the reconstructed original dialog 135 resource and the real browser
dialog adapter with a stub native procedure that records commands. It verified four command IDs by pointer click,
Space, Tab and Shift-Tab, Escape, hidden controls, the original native text and resource bytes, caption
precedence, and no retained dialog owner or page error. No native Photo initialisation, capture, game world or
worker gameplay is exercised.

The catalog-materialisation, start-up route and release-builder tests pass against this source: the release tests
compile a temporary source copy, verify the semantics of its transformed accessors and serve its selected root.
That is local build validation, not a hosted image build or publication.
