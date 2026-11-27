# Reported bugs to fix

[Documentation](../README.md) | [Project](README.md)

Reports of wrong behaviour whose cause is not known yet: failures of the port and reports about the original game
that still need reproduction or verification against the original code. Once its cause is known, a report becomes
a bug page in the `bugs/port/` or `bugs/original/` folder of its area (the original-game ones are also in the
[index of original-game bugs](../petz/original-game/README.md#bugs-of-the-original-game)) and is removed from here.
Each fix needs a test that fails before it. Measurements are kept
in the pages that own them and linked from here.

## Wrong behaviour

### The brown grooming brush follows a cat at a distance

**Deferred pending another sighting.**

During play in the Kitchen, the cat appeared to carry the brown grooming brush in its mouth. The brush followed the cat but stayed visibly below its head, even at 20 FPS. The colour matches the **Wood Cat Brush**.

The Family Room pickup test uses the Blue Dog Brush (`Brus_D1`). It uses the mouth ball to set up pickup, then compares the brush and pet hold coordinates after movement. It does not sample the painted brush. The outstanding check is a Kitchen pickup with the Wood Cat Brush (`Brus_C1`), comparing the visible brush pixels with the projected mouth in the pickup frame and on subsequent walking frames.

The constructor fixture builds both brushes and verifies their shared layout and separate module-owned dispatch tables. The install-free registration check also covers the Wood Cat Brush selector and its species-specific adjective. The installed BRUS_C1 sprite's single GrabbedA frame has a descriptor origin of (86, 81) and 696 opaque pixels in a 52 × 21 rectangle. RestingA starts at (86, 117) and has 627 opaque pixels in 50 × 21. Both frames have ink at the centre and reach every edge, so a transparent border cannot account for the displacement. The 36-pixel change in descriptor top is an animation difference. Establishing its effect requires the frame selected during pickup and its destination.

The Family Room fixture now accepts --wood-brush. It measures the nearest changed BGR pixel to the pet's projected mouth around each native brush blit during pickup and three held updates after a controlled displacement. It prints the frame index, clipped ink bounds and signed pixel displacement. Identical-colour writes and later occlusion are outside this measurement. The probe has not been run in this investigation. A Kitchen walk and a final visible-frame comparison remain open.

### Severe slowdown reported with pigs present

**Report.** The game slows down severely as soon as a pig enters, in any room; a sow with her litter was named.
The slowdown has not been reproduced at that severity, and the report is open. It is not classified as a defect of
the original game.

**What the measurements show** (all on one desktop PC; figures and limits are in
[Pig performance diagnostics](../petz/testing/performance-drawing.md#pig-performance-diagnostics)):

- A sow with three piglets in the Nursery ran near the target of 20 updates a second on the uninstrumented
  production page, at a selected 20 and 60 FPS. Earlier cold sessions were slower (down to about 15 updates a
  second), also at a selected 20 FPS, so in-between presentation alone does not explain the report
  ([measured update rate](../petz/testing/performance-drawing.md#measured-update-rate)).
- Native pet drawing is where a pig family's update time goes: about 93% of frame publication is final actor
  drawing, and the four pigs take about 82% of the actor callbacks
  ([where the time goes](../petz/testing/performance-drawing.md#where-the-time-goes)).
- Against a bunny mother with three young in the same room, the pig family's update is longer by about the
  difference in drawing time. No pig-specific defect was found: the pig model has more primitives, and each costs
  what it costs for any pet
  ([pig and bunny comparison](../petz/performance/update-cost-case.md#pigs-and-bunnies-compared)).
- At a selected 60 FPS a pig family is mostly shown at the native 20 poses a second. In-between poses are rendered
  only when an update leaves idle time, and a pig family's update leaves little
  ([the budget rule and the sessions that counted it](../petz/performance/ballz-drawing.md#why-a-pig-family-gets-no-in-between-poses)).

**What was changed.** The 40 and 60 FPS presentation no longer keeps unused static layers and transfers
frame-owned motion buffers instead of cloning them; several services are built once instead of per draw
([changes](../petz/testing/performance-drawing.md#changes-that-came-out-of-these-measurements)); and where the page sees
four logical processors or more, a [pose drawing worker](../petz/engine/worker-runtime.md#pose-drawing-worker) draws the
in-between poses, so that capture no longer needs room for two draws of every pet. None of these shortens the
update itself, and none was measured with the pig family of this report. The depth sort of a pose reads each
depth once where it can ([checks](../petz/testing/performance.md#fourth-update-pass-checks)): over eight transitions of
the pig's stock walking animation that is 14.2% fewer depth reads, and eight other consecutive poses needed one
pass and showed no saving; these are counts of reads, not frame time. The candidates that were tried and rejected
are listed with the diagnostics.

**To close it:** a measurement of the reported case (a sow with her litter out, on the reporting device or a
comparable one, over a long session) that either shows the slowdown gone or identifies its cause. Not measured so
far: long sessions, a held pig, a phone, and the pose drawing worker with four pets out.

### The game does not load on an iPhone

Reported for an iPhone 18 Pro Max on iOS 27.2.1, in Safari and
in Firefox Klar (every browser on iOS uses the system's WebKit): "It's just
stuck loading for me and then resets when full". The loading line runs to its
last file and the page then loads again by itself, with no error popup.

Not reproduced: no iPhone and no WebKit run were available (Playwright's Windows WebKit has no Web Audio and is not
started on the development machine; see
[Mobile WebKit check](../petz/testing/startup-and-loading.md#mobile-webkit-check)). What was established instead:

- The page has no code that reloads itself on a failure (the only
  `location.reload` calls answer a button or a confirmed Restore, Reset or
  Mods restart), no service worker, and a failed start opens the error popup.
  A page that starts again without a message was ended by the browser.
- In Chromium the start held 2.08 GB at "Preparing game resources", the step
  after the last file, against 1.07 GB once the game runs. An iPhone ends a
  page's process above about 1.5 GB when it is short of memory and loads the
  tab again ([the measurements and the source](../setup/browser-dependencies.md#start-up-memory)).
  This is the likely cause; it fits the moment and the missing message.
- The start was changed to hold no more than the running game does (1.3 to
  1.4 GB at most, in the same measurement). Whether that is enough on the phone is
  not known: the running game still needs 1.0 to 1.3 GB in Chromium's
  accounting, and WebKit accounts differently.
- A start the browser ended is now said on the next load, with its last step,
  and `/petz/diagnostics.html` reports what the browser offers and, on request,
  how much memory the tab may use
  ([what the player sees](../interface/page-and-windows.md#the-page-around-the-game)). The memory test
  keeps its progress when other diagnostics finish. A regression simulates a
  memory limit and checks that only one test runs at a time.

A subsequent startup change removes duplicate saved-pet buffers. A component check follows the same buffer from the verified browser-library read into the mounted runtime filesystem. This affects starts with an existing pet roster. Its effect on the reported last-file restart has not been measured on the phone.

Startup now also limits simultaneous saved-pet reads and verifications to two. A six-pet fixture reached six overlapping reads before this change and two afterward. This lowers concurrent work for an existing roster. Physical iPhone startup is still unverified.

Breed preparation now scans CRLF definitions one line at a time. A bounded startup test eliminated one full normalized text copy and one array of all lines for the tested definition. The effect on peak memory and startup on a physical iPhone remains unverified.

Keep this report open until the game has been started on the phone. Wanted
from the phone: the text of `/petz/diagnostics.html` (Copy report), the result of
its memory test, and, if the game still restarts, the step named in the note
the page shows afterwards. Also unverified there: the worker runtime in
WebKit, the file pickers, and that pets survive (Safari deletes a site's data
after seven days without a visit; Klar keeps nothing after the session).

### Original-game toy bugs to check and fix

Each requires original-code verification before a
correction is recorded on a [bug page](../petz/original-game/README.md#bugs-of-the-original-game):
- the Yellow Cat Dancer's blue pom-pom can detach and then cannot go into the
  Toy Case or be cleaned up. This is a report about the original game with
  no known trigger, rather than a reproduced port failure. The
  original-resource regression
  preserves the wire after direct Pom-Pom dragging, retires both objects on
  Case return and reacquires a fresh hosted Pom-Pom. A pet's ordinary pickup
  correctly refuses the hosted Pom-Pom. Separate native Cleanup and direct
  parent-destruction checks retire both actors and Hosts; direct deletion moves
  the queued child to Crib before its next-update retirement. No valid detachment trigger has yet
  been reproduced; see [the toy coverage](../petz/world/toy-families.md#yellow-cat-dancer);
- the remaining reported adjective issues on Red Round Pillow, Tall Stool
  and Short Stool need a verified intended value. Red Round Pillow already
  has red value 2; no other mismatch is established for it. Both Stools use
  class 40, also used by Hoops, but no intended replacement class has been
  established. Adjective 7 affects material sounds and chewing behavior, not
  a verified Tall/Short size distinction. These reports still need a specific
  incorrect descriptor and independent evidence of its intended value.

### Area questions found by reading, not played

Found while the stops of
[playing in a custom playscene](../petz/world/playscene-editor.md#playing-in-a-custom-playscene)
and of [the slots every room shares](../petz/world/rooms.md#what-every-room-answers)
were fixed. None is reproduced:
- the pet's Host services in `web/petz/native-breed-construction.js` (the Area
  cast and Host +1c) do not name the Editor's room. No call with an Area as
  the Host was found there;
- whether a cat ever lures a mouse out by itself was not seen: with every
  condition of the goal's filter true, the goal did not start in 2,350 updates.
