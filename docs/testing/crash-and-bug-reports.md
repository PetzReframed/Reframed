# Crash and bug report checks

[Documentation](../README.md) | [Testing](README.md)

What is verified about crash-report storage and upload on the server, the crash window in the page (with its
optional screenshot and saved-data attachments), leaving the game while Debug-paused, Help > Report a Bug, the
calm window for errors the game recovers from, sending reports to the server chosen in Online Options, and the same
windows in Oddballz ([Oddballz reports](#oddballz-reports)).
The settings are in [deployment settings](../setup/deployment-settings.md#crash-report-collection).

Browser checks start their own server and a fresh Edge profile and need a new folder for `--out`. A crash does
not run the game's Close, so none of the crash checks claims that the failed runtime was torn down with no
owners left, or that unsaved changes are recovered.

## Identifying the running build

The report's `Build` identifies the game that failed. In packaged web and desktop
builds it is the immutable web-release manifest hash. The separate `Server build`
identifies the server receiving the report and can be newer than the client.
It does not prove that the client has updated.

To trace a packaged report, find its hash in the `release` field printed by the
production workflow's web build. That workflow records its source commit. Desktop
releases are tagged `desktop-<commit>` unless built from a version tag. The desktop
package version for a branch run is derived from the workflow run number by
[package_version](../../tools/shared/desktop_updates.py), not the run database ID:
`0.<run_number // 65535>.<run_number % 65535>`. The release's `petz-update.json`
also records the package version.

The desktop export copies that web release unchanged and uses its identifier in
runtime configuration. An old fingerprint can therefore identify an outdated
desktop package or an already-open browser page. It does not distinguish those
two environments by itself. Historical workflow logs are needed to resolve a
fingerprint that is not available from a retained release manifest.

## Crash-report storage and upload

`tests/petz/test_crash_reports.py` exercises private configuration, generated filenames,
exact schema validation, Unicode byte limits, deduplication, expired rate entries,
bounded peer tracking, persistent file/byte quotas, exclusive-write collisions,
failed-write cleanup and unexpected storage entries. Rejected payloads cannot
choose a filename or create a log. The disabled service creates no directory.
It also covers the server log of a report the directory refused (its name taken
by a file, a write the system refuses, a stray entry in the directory or in an
earlier report's folder): exactly one warning with the directory and the reason,
without the report's text or code; no warning for the refusals that are not the
directory's (400, 404, 507, a stored report); and the start's check
(`warn_crash_report_storage`), which warns once for a missing, non-directory or
unwritable directory, stays silent when reporting is disabled or the directory is
usable, and creates nothing. `deploy.test_report_persistence` sends a report over
HTTP through the production handler to a directory whose name is a file: the
answer is 503 with the unchanged body and the log holds that one warning, without
the report's marker, its code or the client's address. Not tested: a directory
that a real container user may not write (the unwritable case patches `os.access`);
no container was started.

`tests/petz/test_crash_report_security.py` uses real HTTP sockets. The HTTP cases cover
malformed and duplicate lengths, chunked requests, oversized bodies rejected
before reading, absolute deadlines despite continuously trickled headers/body,
two simultaneous upload readers, the server worker cap before header parsing,
rate limits using the actual peer despite forged forwarding headers, concurrent
quota contention, origin/host validation, disabled configuration and oversized
request lines. Reader/worker slots recover and subsequent valid requests succeed.
These tests establish bounded application behavior, not resistance to arbitrary
network-level denial of service.

The crash-only preparse budget rejects arrays, more than two objects/depth two,
or more than five field separators outside correctly escaped strings before
`json.loads` can allocate their containers. UTF-8 (including an optional BOM),
Unicode reports, escaped keys/quotes/backslashes, and report-only or attachment
envelopes pass unchanged; UTF-16/32 browser transport is rejected. Full syntax
and decoded duplicate-key validation remain downstream. In-memory integration
spies on the actual handler prove the decoder is not called for rejected
structures, while the default frame endpoint still accepts its frame-ID arrays.
A measurement of the earlier parser alone (no HTTP, server or game) found that a
49,185-byte invalid envelope allocated 1,242,077 peak bytes before the schema
rejected it. The existing request-byte, concurrency and rate limits are separate bounds.

```powershell
python -m unittest tests.petz.test_crash_report_json_budget tests.petz.test_crash_report_security tests.petz.test_crash_report_attachments tests.petz.test_crash_reports -v
$env:PETZ_GAME_DIR='<Petz 5 installation>'
python -m unittest tests.petz.test_crash_reports tests.petz.test_crash_report_security tests.petz.test_runtime_config tests.petz.test_server
```

`tests.petz.test_server` also verifies that all native start-up imports and JSON catalogs decode as UTF-8 and have
served routes. No stress request against a live server is part of these tests.

Frontend formatter and mounted-page tests in `tests/petz/browser-error-report.test.mjs`
and `tests/petz/browser-shell-i18n.test.mjs` cover report privacy/bounds, failing diagnostic
getters, Copy/Download equality, manual-only sending, disabled deployment, one
request at a time, receipt validation, timeout/retry and service error statuses.
The upload configuration and operational limits are documented in
[Deployment settings](../setup/deployment-settings.md#crash-report-collection).

Browser acceptance uses `tests/petz/check_browser_crash_report_upload.py` with an
isolated real server and fresh profiles. A controlled AudioContext constructor
failure opens the production failure panel before native game loading. With
uploads enabled, a public Send click receives HTTP 201 and a matching receipt,
creates exactly one private `.log`, and leaves Send disabled while Copy/Download
remain usable. The stored text matches the shown report plus the server footer.
The server receives no Cookie or Referer header. With uploads disabled, Send is
hidden, no POST occurs and no report directory is created. Copy text matches
after normalizing Windows clipboard CRLF; downloaded bytes match exactly.

The check runs at an explicit 60 FPS with interpolation configured off. This is
acceptance of the failure panel and of the upload, not a reproduction of a native gameplay crash.

### File Exit while Debug-paused

File > Exit now reaches the existing Close confirmation and persistence boundary
while Debug-paused, without restarting simulation or leaving a native Close notice
waiting for a later tick. Unpaused native command routing is unchanged. The File
menu retains its own deployment policy, independent of the removed page Close
button. This is a port integration fix, not an original-game bug.

`python -m tests.petz.check_browser_native_paused_exit --runtime worker|main --out <new folder>` uses a fresh empty
profile, Debug Pause and File > Exit. Escape leaves the original Yes/No dialog open; No keeps the same runtime,
Area allocation and paused update; a second Exit followed by Yes reaches a native Close with no owners. No
internal start or resume is used. Both runtimes pass. This covers File > Exit, not the title bar's close box or
persistence of pet files.

The regressions cover the real menu policy and native notice routing, duplicate and delayed requests, refusal by
the UI and ownership of a worker failure. A scheduler-only approach that consumed WM_CLOSE but left native
command 18 waiting for an update was not kept.

### Crash modal, optional attachments and intentional Debug failure

The crash report opens as a top-layer dialog centred on the visible game area,
clamped to the viewport. Reload game navigates directly to a fresh page; the
fatal dialog has no caption close button or dismissal action, and Escape leaves
it open. Copy, Download and Send remain available inside the dialog. Screenshot
and saved-data ZIP choices appear only when their deployment features are enabled.
Both start unchecked. Preparing or sending requires an explicit Send click;
attachment failures allow a report-only retry after unchecking the unavailable
attachment. A new crash resets the choices.

The Reload workflow passes for the Debug failure on the worker and for a controlled
native timer failure on the main runtime, with the committed player files unchanged after
the real navigation. Real Lift and Interact taps and containment of the in-game controls pass
at 390×844, 844×390 and 1200×900. Report options start unchecked; an explicit Send
uploads the frozen game PNG and the exact committed synthetic-photo ZIP once.
Reload removes the old document and report without resending.

Component tests:

```powershell
node --test tests/petz/browser-crash-dialog.test.mjs tests/petz/browser-debug-options.test.mjs tests/petz/browser-options-panels.test.mjs
node --test tests/petz/browser-error-report.test.mjs tests/petz/browser-crash-attachments.test.mjs
```

These cover safe pause acknowledgement before intentional failure, busy and failed
pause rejection without forcing a crash, preservation of an existing pause,
configuration gates, selection snapshots, pending controls, modal positioning and
body-root attachment. The upload and attachment tests cover opt-in preparation,
limits, cancellation and retry. The body-root regression failed against the exact
initial implementation: `app.js` replaces `document.body` while mounting, which
had detached the eagerly appended report dialog. Lazy attachment at opening
corrects that port UI defect.

`python -m tests.petz.check_browser_crash_report_upload --out <new folder>` (the start-up check described above)
mounts the production page on `document.body` and keeps the HTTP, clipboard and downloaded-byte assertions with
collection enabled and disabled. It checks the 390×844, 844×390 and 1200×900 layouts, 16 px dialog text, buttons
of at least 44 px and unchecked options. Enabled collection receives one report-only POST and stores one log;
disabled collection receives none.

```powershell
python -m tests.petz.check_browser_debug_crash_report --runtime main|worker --out <new folder>
python -m tests.petz.check_browser_debug_crash_report --runtime main|worker --trigger runtime --out <new folder>
```

**Debug trigger** (the default). Cancelling the confirmation keeps the game running. Confirming uses the safe
Debug pause boundary before showing the intentional error, `0x50545A54`, and the simulation stays stopped at
that update. The run exercises the three viewport sizes, then selects both attachments and receives one HTTP 201
receipt. The uploaded PNG holds the frozen game, not the popup: a sampled pixel equals the canvas underneath,
which is sampled before the responsive checks can resize it. The 541-byte ZIP holds the exact committed synthetic
`Photos/petz0.bmp`; the committed store is unchanged, and the server's PNG and ZIP bytes equal the submitted
payload. The local report controls stay enabled after sending.

On a phone size (portrait and landscape) the classic-styled dialog uses 16 px text and 44 px action and
caption-close targets, hover included; the desktop keeps 11 px text, 23 px action buttons and the original
14 px caption close. Colours and frame match the native dialogs. Attachment choices are visible and unchecked,
and nothing is posted automatically.

Both triggers passed on both runtimes. Limits: the backup validated is a synthetic photo, not a
native pet save or a whole player library; the screenshot comparison covers the observed canvas pixel and the
inspected image, not every overlapping canvas layout; the check ends by closing its browser context and worker.

The runtime mode of `tests/petz/check_browser_debug_crash_report.py` adds one armed
throw at the original shell timer generator entry in the served module only.
It archives original/transformed bytes and hashes, arms after real startup, and
requires the native application to report failed with its loop stopped. MAIN's
one expected injected page error is retained; unrelated page errors fail the
check. Both runtime runs had `running=false`, `scheduled=false` and `faulted=true`;
one timer record remained, so this proves stopped scheduling and stable ticks,
not zero-owner cleanup. The browser context/worker is then terminated. Commands
use `--runtime main|worker --trigger runtime --out <fresh-directory>`; the
existing default `--trigger debug` still tests confirmation cancellation and
safe pause before the same report UI.

Global errors/rejections now enter the existing application failure handler in
MAIN and WORKER. The handler reports once, preserves the primary error if stop,
snapshot or reporting diagnostics fail, and ignores failures after successful
Close while still handling closing failures. Failed snapshots add only safe
JavaScript loop diagnostics; they do not read a potentially damaged native tick.
Failure-entry tests on the real source, the runtime-loop tests and two tests of the exact transform and its
one-shot injection cover this. A fault must be reported with a fresh snapshot of the stopped loop, and the phone
sizing must not be overridden by the classic stylesheet; both were faults of earlier versions.

`python -m tests.petz.check_browser_crash_pet_attachment --out <new folder>` covers a committed pet file as an
attachment. The real capture helper exports a 10,088-byte ZIP holding the exact 9,626-byte synthetic
`Pets/Fixture.pet` with its matching manifest hash, path, size and timestamps; the stored head and bytes are
identical before and after the export. A deliberately too small read budget first rejects at the stored Blob's
size, and a separate connection then completes a write on the same head within three seconds, which proves that
the failed read released its shared storage lock. The real HTTP endpoint accepts the ZIP and a 1,150-byte PNG and
stores their exact bytes in one report bundle. The fixture uses a generated valid pet file, not an admitted
native pet, and its canvas capture is not a further check of the game's screenshot.

## Bug reports (Help > Report a Bug...)

What was built is described in [the Help menu](../petz/interface/help-and-profile.md#help-menu) and
[deployment settings](../setup/deployment-settings.md#bug-reports). The
first line of a crash report is "Petz Reframed error report"; the server still
accepts the former "Petz5Reframed error report". The crash tests and checks now
use the new line, and one store test sends the former one.

**Node tests** (`node --test` with each file):

- `tests/petz/browser-error-report.test.mjs`: a report names each of the
  game's own scenes by its name ("Scene:", a bug report's "Room:", the
  `g_Case cleared` line) and any other scene as `[custom scene]`, without that
  scene's name anywhere in it; the game's scenes are read from the resource
  inventories the port's Area module platform imports
  (`web/petz/native-area-module-platform.js`: each inventory's `Area/<name>.env`),
  so a scene added to the port and not to the report's list fails this test;
  the two kinds with their
  first lines and codes; a bug report's lines (kind, room, local time, the
  indented answers, then the crash report's content, without an error or a
  stack); its code follows the report, not the words; the answers keep paths
  and addresses but lose control characters and direction overrides and are
  cut at 2,000, 1,000 and 2,000 characters; three answers of 9,000 astral
  characters each still give a report within 30,000 UTF-8 bytes; Send accepts a bug report with
  its first line, refuses a code and first line that do not agree (and the
  former crash line, which the page no longer makes), lets a refusing
  `ready()` stop a click, and says the receipt with its own sentence. Crash
  codes were compared with the committed builder for six failures and are
  unchanged.
- `tests/petz/browser-bug-report-dialog.test.mjs` (9): the dialog with uploads off
  (three answers with their limits, Copy and Download, no Send or boxes, the
  sentence on pasting) and on (picture taken and previewed as it opens, the
  ZIP measured and its size shown, both unticked; Send posts both once and
  the measured ZIP is not exported again; the answers lock once sent and
  Cancel becomes Close); What happened? is required for Copy, Download and
  Send; a refused clipboard opens Report details selected; Cancel, the close
  box and Escape do nothing while it sends, a forced close stops measuring;
  every key and pointer event stops at the dialog and a key aimed elsewhere is
  stopped at the window before the document; the dialog is placed inside a
  visual viewport shortened by an on-screen keyboard (a 400-pixel visual
  viewport 300 pixels down an 844-pixel page gives top 312 and height 376)
  and scrolls the focused box into view; the size wording; the size grip
  (What happened? takes the added height, and a press of the grip with the
  primary button, not another, stops the dialog being centred again).
- `tests/petz/browser-help-content.test.mjs` (8): the shipped menu has Report a
  Bug... after Help...; the reserved action takes only key `report_a_bug` and
  command `61312`, without `url`, `page` or `nativeCommand`.
- `tests/petz/browser-application-menu-platform.test.mjs` (14): the row asks the
  page through the Help menu callback, sends no window message, and is
  hidden or disabled by `menu.help.report_a_bug` and `command.61312`.
- `tests/petz/browser-crash-attachments.test.mjs` (including the picture
  preview) and `tests/petz/browser-crash-dialog.test.mjs` cover
  the shared code.

**Python tests** (`python -m unittest`, with `PETZ_CRASH_REPORTS_ENABLED=false
PETZ_REHOMING_ENABLED=false`): `tests.petz.test_bug_reports` (5: stored like a
crash report with `BUG-` in the name and the first line, with attachments as a
folder that the next quota scan accepts; code and first line must agree; the
same size, quota and disabled answers; over HTTP a bug, a former-line crash
and a bug from one peer are stored and the fourth is refused with 429, the
allowance being shared; an oversized bug report gets 413),
`tests.petz.test_crash_reports` (with the former-line test), and the attachment,
security and JSON-budget suites.
`deploy.test_server` has a production-gate test: a bug report through
`deploy/server.py` is stored with a `BUG-` receipt, a former-line crash report
is accepted, and `/api/bug-reports` and `/api/crash-reports/bug` are 404.

**Browser check** `tests/petz/check_browser_bug_report.py --runtime main|worker
--out <new folder>` (Edge headless, `--disable-gpu`, own servers on free
ports, a fresh profile for each start, which begins in the Adoption Center):

1. Reports on (picture and saved data on), 1200 by 900. With the game window
   focused, Q reaches the game's key state (the probe works); Help > Report a
   Bug... opens the modal dialog with the keyboard in What happened?.
2. Typing "Quietly the dog ran", Left, Right, " throughx", Backspace, " the
   wall", Enter, "and the game kept going" (and the other two boxes, with
   Enter and spaces) reaches no keyboard listener on the document, leaves no
   Q in the game's key state, opens no Petz Photo dialog, and the game updates
   on (tick 40 to 74 in the worker run).
3. The report shown begins with its first line, code, time, kind, room
   (Adoption Center) and local time, holds the answers indented, the runtime,
   build, update count, viewport, user agent, capability line,
   `crossOriginIsolated`, and the run and pointer actions, has no error, stack
   or Scene line, and is under 30,000 bytes. Copy report puts exactly it on
   the clipboard; Download report (.log) saves it as `petz-bug-BUG-….log`.
   Nothing is posted before Send.
4. The picture preview is drawn (160 by 116); the ZIP's size shows (61 KB)
   and equals the size of the ZIP sent. Both ticked, Send report: HTTP 201, a
   receipt `<time>-BUG-<code>-<24 hex>` in "Thank you. Your bug report was
   received. Reference: …", Send then disabled, Copy and Close enabled. One
   POST holding exactly the code, the report and both attachments; the stored
   folder holds the `.log` (the report, then the receipt), the posted `.png`
   (1.68 MB) and `.zip` (with `Settings/storage.json` and the seeded photo).
   Close gives the keyboard back to the menu bar and the game updates on.
5. At 390 by 844 and 844 by 390 (touch): the menu row is 44 pixels; the dialog
   lies inside the screen (12 to 378 by 12 to 832, and 12 to 592 by 12 to
   378), its buttons, close box, check-box rows and Report details are at
   least 44 pixels and its answers have 16-pixel text. With What happened?
   and then the steps box focused, the viewport is shortened by an on-screen
   keyboard's height (336 and 200 pixels): the dialog stays inside it and the
   focused box is wholly visible.
6. Reports off: no Send and no boxes, the sentence "This server does not take
   reports. You can copy or download the report instead, and paste it where
   the people who run this site ask for bug reports."; Copy first asks "Please say what
   happened first." and puts the keyboard in the box; then Copy and Download
   match the report; Escape closes; the phone sizes pass as in 5; nothing is
   posted.
7. `menu.help.report_a_bug` hidden: no row. Disabled: the row is greyed, and
   a click on it opens nothing. No page error in any part.

Both runtimes passed. The dialog places itself in the frame after its ResizeObserver callback, not
inside it: a size change made inside the callback can end in a "loop" error event, which the page would take for
a game failure.

With the shared code the crash checks (`check_browser_debug_crash_report.py`, both runtimes;
`check_browser_crash_report_upload.py`, which has no runtime option because its controlled failure comes before
a runtime is chosen) and `check_browser_help_content.py`, which expects Report a Bug... after the Help row, pass
too. One main run of the Debug crash check lost its page after Reload game to a timed-out module request to the
check's own server (`net::ERR_CONNECTION_TIMED_OUT`), which may also explain reload timeouts seen elsewhere (see
[Phone mode](../petz/testing/touch-input.md#phone-mode)).

Not covered: a real on-screen keyboard. Chromium's emulation shortens the
whole viewport, as Android Chrome does with a resizing keyboard; a keyboard
that shrinks only the visual viewport (iPhone Safari, Android Chrome by
default) is covered by the Node test of the placement only. No physical
phone, Safari or Firefox was used. The size limits and the allowance shared
with crash reports were checked by the Python tests, not in the browser.

## Errors the game recovers from (the calm window)

What was built, and which errors open the window, is described in
[the page and its windows](../interface/page-and-windows.md) (Errors the game recovers from).

```text
node --test tests/shared/browser-recovered-errors.test.mjs tests/petz/browser-recovered-error-report.test.mjs tests/petz/browser-error-report.test.mjs tests/petz/browser-recovered-error-sources.test.mjs
python -m unittest tests.petz.test_recovered_error_reports -v
python -m tests.petz.check_browser_recovered_error --runtime main|worker --out <new folder>
```

- `tests/shared/browser-recovered-errors.test.mjs`: the calm form (its caption and close box, Copy, Download and
  Send without Reload game, shown without being modal and without taking the keyboard, the X, Escape and a close
  request closing it once and removing it, Escape that ends a text composition left to the field, keys and presses
  in it stopped there, the keyboard given back), the crash form unchanged, and the rules: one window per kind of
  error, none while another is open, none once the page has failed or a crash window is open, `AbortError` and
  `QuotaExceededError` ignored, a report that never throws, and the kind of an error.
- `tests/petz/browser-recovered-error-report.test.mjs`: Petz 5's window for each report: its `ERR-` text and message,
  the picture taken as it opens, Download, Copy and Send acting on that report (Send hidden where the server takes no
  reports), the X letting the picture go, a fresh window with its own Send for the next kind, nothing after a
  failure, and the page's wiring of its error handlers and catch sites.
- `tests/petz/browser-error-report.test.mjs`: the three kinds with their prefixes and first lines; the recovered
  report's `Kind:` and `Caught:` lines, its code made as a crash's, and Send taking it.
- `tests/petz/browser-recovered-error-sources.test.mjs`: the errors caught in the game itself. the Game Speed slider's
  refused pause and refused resume (the speed still set) kept in diagnostics and reported as caught in General Options > Game Speed, an accepted pause reporting nothing; the pose drawing worker's own report of an exception while drawing, with
  the error's message, name and stack; the pose link ending at that report and passing it on once as an Error, caught
  in the pose drawing worker, but not its other ends (an error event, a message error, a post that fails, `fail()`);
  the game worker's `recovered` message (the error's message, name and stack and where, plain data) and the three
  places that use it; the page side rebuilding the error for the page's reporter, and nothing after the worker ended;
  the page's reporter given to both runtimes and to the main thread's asset loading. With it,
  `tests/petz/native-asset-store.test.mjs` ("a plan that cannot defer a room ...": a room file without its head copy;
  every file loaded, no store, the error reported as caught in the asset deferral plan) and
  `tests/petz/browser-frame-presenter.test.mjs` (the main thread's pose link passing that report to the presenter's
  `onRecoveredError`).
- `tests/petz/test_recovered_error_reports.py`: the store keeps an `ERR-` report under its code with its first line,
  with attachments as a folder that the next report's quota scan accepts; a code and first line that disagree are
  refused; the size and quota limits and the per-peer allowance are the crash reports'.
- `tests/petz/check_browser_recovered_error.py`: headless Edge, either runtime. The served copy of the Local Files
  panel rejects its read of the game's files once, when armed. Opened during play, File > File Manager... then opens
  the calm window (not modal, no focus taken, caption "The game ran into a problem", no Reload game) with an `ERR-`
  report naming the Local Files window; the game's updates go on with no crash window; Send stores the report under
  its code; the X closes it and the game goes on; the same failure again opens no second window. The served copy of
  the game then refuses a Pause from the Game Speed slider once, armed where the game runs (the game worker in the worker
  runtime): applying Pause opens the calm window with a report caught in General Options > Game Speed, and the game keeps
  playing before and after its X closes it.
- The bug tracker bot's own test (`tests/test_bot.py` in its repository) reads and posts an `ERR-` report as a
  "Recovered error report".

These checks are written to the rules above; their results are recorded here once they have run. Not covered: the
pose drawing worker's report and the failed asset deferral plan are covered by the unit tests only (no browser check
makes them happen). Oddballz's calm window has a browser check of its own ([Oddballz reports](#oddballz-reports)).

## Sending to another report server

What was built is described in [Online Options](../petz/interface/options-windows.md#online-options) and
[deployment settings](../setup/deployment-settings.md#crash-report-collection) (reports from a game elsewhere).

```text
node --test tests/petz/browser-report-server.test.mjs tests/petz/browser-rehome-transport.test.mjs tests/petz/browser-options-panels.test.mjs
node --test tests/petz/browser-crash-dialog.test.mjs tests/petz/browser-recovered-error-report.test.mjs tests/petz/browser-bug-report-dialog.test.mjs tests/petz/browser-error-report.test.mjs
node --test tests/petz/browser-shell-i18n.test.mjs tests/petz/browser-game-reset.test.mjs
python -m unittest tests.petz.test_crash_report_origins tests.petz.test_crash_reports tests.petz.test_rehoming deploy.test_server -v
cd desktop && cargo test --locked --features custom-protocol desktop_reports_
cd desktop && cargo test --locked --features custom-protocol desktop_rehoming_
```

- `tests/petz/browser-report-server.test.mjs`: switched off, no server is asked and no Send is offered, on the web and
  on desktop; the page's own server keeps the page's runtime configuration and fetch, answered at once; another server
  is asked through the transport with the asking sentence first, and only its complete, plain settings are kept (the
  switches as booleans, each size a positive whole number); a server that cannot be reached, answers 404, takes no
  reports, gives a size as text, answers what is not JSON or leaves a size out gives no Send and the unavailable
  sentence, and each window asks again; desktop asks the public site by default, and its default transport selects
  the report server before the first request and pins every request to it.
- `tests/petz/browser-rehome-transport.test.mjs`: the report transport's own desktop selection
  (`/__desktop/reports/origin`) and header, Rehome's header absent; the network worker carries only
  `/api/crash-reports` of a report server (GET for the settings, POST for Send, no credentials, no redirects).
- `tests/petz/browser-options-panels.test.mjs`: the Crash and bug reports section (on by default at the default
  server, each change applied at once with no OK and no Cancel, Reset restoring the default at once and forgetting the
  stored server, the refusals of a server with credentials, with a path and in plain HTTP changing nothing, Rehome's
  included), its own keys, the desktop game's plain HTTP, and no section without a report setting (Oddballz).
- The windows: the crash window's `offer()` makes the choices again, unticked, for settings learned later
  (`tests/petz/browser-crash-dialog.test.mjs`); Send bound to settings learned later stays hidden until `refresh()`
  finds settings that take reports and then keeps to their limits (`tests/petz/browser-error-report.test.mjs`); the
  calm window with another server keeps Send, the boxes and the
  picture for its answer, sends through that server's fetch and not the page's, says the unavailable sentence, takes
  nothing once closed, and offers no Send when switched off (`tests/petz/browser-recovered-error-report.test.mjs`);
  Report a Bug... says the asking in its note, makes its attachments owner for that server's settings, sends to it,
  says the unavailable sentence, and says that sending is turned off (`tests/petz/browser-bug-report-dialog.test.mjs`);
  the mounted page with sending turned off fails with Copy working, no Send, no attachment box and no request, and
  the mounted desktop page, failing at its own start, says the asking, selects the public site through the forwarder
  route, offers Send and the screenshot box with that answer and sends the report there with its own `Build:` line,
  every request pinned to the site (`tests/petz/browser-shell-i18n.test.mjs`, with stand-ins for the desktop routes);
  Reset rooms and settings clears the report choices with Rehome's
  (`tests/petz/browser-game-reset.test.mjs`).
- `tests.petz.test_crash_report_origins` (real HTTP sockets, the security tests' server): `GET /api/crash-reports` gives the runtime
  configuration's settings, 400 with a query and 404 while reporting is off; a report sent as the desktop forwarder
  sends it (this server's origin, no `Sec-Fetch-Site`) with another build is stored with its own `Build:` line and the
  server's; with a listed origin the preflight, the settings, the report and a refusal answer that origin, and another
  origin, a request with a cookie, a preflight asking for another header or method, and the runtime configuration get
  no such answer; without listed origins a page of another origin is refused (403) and nothing is stored.
  `tests.petz.test_crash_reports`: the listed origins are exact HTTP(S) origins, written as a browser sends them, and
  none by default; `tests.petz.test_rehoming` keeps Rehome's list, read by the same function. `deploy.test_server`:
  the production gate answers the settings, not cached.
- `desktop/src/reports.rs` (`cargo test desktop_reports_`): the forwarder takes GET and POST only, with the largest
  report a server takes (57,497,944 bytes); it forwards only the local game page's requests to the selected origin
  with that origin as `Origin` and without cookies, authorization or forwarded addresses, refuses a stale selection
  (409), another page (403), a non-JSON report (415), a query or another method (404), keeps the upstream status and
  answer, uncached, and refuses an answer over 64 KiB or a redirect (502); selecting the report server does not move
  Rehome's. The forwarder is mounted for both games (`desktop/src/main.rs`, Rehome's for Petz 5 alone); no Rust test
  checks that mounting.

These checks are written to the rules above; their results are recorded here once they have run. Not covered: no
browser check sends a report from the installed desktop game, or from a page of one origin to a server of another
through the network worker, so a real browser's CORS handling, the desktop WebView's `Origin` on the forwarded
request and a reverse proxy or CDN in front of the report server are not verified.

## Oddballz reports

What was built is described in [Oddballz: reports and Online Options](../oddballz/page-and-storage.md#reports-and-online-options).
The shared modules moved from `web/petz/` to `web/shared/`; Petz 5's tests above import them from there and keep
their assertions.

```text
node --test tests/shared/browser-report-games.test.mjs tests/oddballz/oddballz-reports.test.mjs
node --test tests/oddballz/oddballz-menubar.test.mjs tests/oddballz/oddballz-kept-settings.test.mjs tests/oddballz/oddballz-shell.test.mjs
python -m unittest tests.oddballz.test_oddballz_reports -v
python -m tests.oddballz.check_browser_oddballz_reports --out <new folder>
```

- `tests/shared/browser-report-games.test.mjs`: each game names itself in its reports (Petz 5's as before, without a
  `Game:` line; Oddballz's first lines and its `Game: Oddballz` line after the code, for the three kinds), the same
  code for the same failure in both, an unknown game refused; Send takes a report of either game and refuses a code and
  first line that are not one kind of one game; the page's own server given as a promise of its settings (taken once
  read, none where it cannot be read, nothing awaited while sending is off); the shared attachments taking the game's
  own saved data only when asked, within its limit, and refusing saved data where the game gives none; Oddballz's crash
  popup (modal, Reload game, both boxes unticked, Download named `oddballz-error-<code>.log`, Send for its report),
  calm window (an `ERR-` report naming the game, the game's attachments owner, its file) and bug report dialog (its
  introduction, the report and `oddballz-bug-<code>.log`), with Petz 5's defaults unchanged.
- `tests/oddballz/oddballz-reports.test.mjs`: the page's reports with stand-ins for the document and the server. The
  crash popup's Oddballz report (phase, `Runtime: main`, the build, the update count, the browser, the last press and
  menu command), Send and the boxes once the runtime configuration is read, the saved game data sent only when ticked;
  the calm window once for each kind and closed by a failure; Report a Bug... only while the playpen runs, with its
  introduction, report and file, closed by a failure; Online Options with the reports section and Disable online and
  no Rehome, each choice applied at once and no OK (Close only closes), the choices kept as
  `oddballz.petz-port.reports-*`, carried by the settings backup and removed by
  `resetOddballzStorage`, and a window then offering no Send; the installed game's update settings, its default server
  (the public site) and Send through the forwarder routes; each deployment key hiding or greying its row; the saved
  game data being the backup ZIP (`backup.json` says `oddballz-player-backup`); a start that fails before the page is
  up opening the crash popup with Send.
- `tests/oddballz/oddballz-menubar.test.mjs`: Online Options... after Toy Options... and Report a Bug... after Help...,
  rows of their buttons with Petz 5's control keys, their letters (O, R), greyed when disabled; no Online heading in a
  browser or the installed game. `tests/oddballz/oddballz-kept-settings.test.mjs`: the two keys are Oddballz
  preferences that Back Up carries. `tests/oddballz/oddballz-shell.test.mjs`: the modules `reports-page.js` imports.
- `tests/oddballz/test_oddballz_reports.py`: each kind stored under the receipt the report bot reads, the game on the
  third line and the server's closing lines last; the first line, the code and the game line must agree; the size,
  quota and disabled answers; over HTTP a bug report with its picture and ZIP, a Petz 5 crash and an Oddballz error
  stored, the fourth from the peer refused (429).
- `tests/oddballz/check_browser_oddballz_reports.py` (Chromium or Edge, its own server with reports on and the
  authored playpen bundle): Help > Report a Bug... with both attachments sent and stored, the ZIP being Oddballz's
  backup; a page error opening the calm window while the playpen updates on, sent and closed; Online Options' Disable
  online kept as it is ticked, Close closing the window, and Report a Bug... then without Send; a refused bundle
  opening the crash popup, sent.

These checks are written to the rules above; their results are recorded here once they have run. Not covered: the
installed Oddballz sending through the real forwarder (the routes are stand-ins in the Node test), Firefox and Safari,
and a phone size for Oddballz's windows.
