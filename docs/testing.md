# Testing and fidelity validation

[Documentation](README.md) | [Project](../README.md) | [Completion plan](completion-plan.md)

## Validation

No installation step is needed:

```powershell
python -m unittest discover -s tests -v
```

Include every installed breed and scene, all original species animation frames,
and all species/breed SCP resources:

```powershell
$env:PETZ_GAME_DIR = 'D:\Others\Petz 5'
python -m unittest discover -s tests -v
```

To validate the imported bundle, including all 938 animations and 34 script
resources, while explicitly denying filesystem reads outside its asset folder:

```powershell
$env:PETZ_ASSETS_DIR = Join-Path $PWD 'assets'
python -m unittest discover -s tests -p test_import_assets.py -v
```

The integration tests require locally supplied game files. No original binary
fixtures or extracted payloads are committed to Git.

With the server running, open **http://127.0.0.1:8000/tests/renderer** to run the
dependency-free browser renderer tests. They use synthetic geometry and do not
read or write browser saves. Tests cover taper widths, zero-width/coincident
endpoints, interpolation, rotation, yaw wrap and turn direction, independent
camera/script angles, omissions, rasterized line colors, projected glue joins,
fixed-reference anchor pixels, unchanged no-glue output, and
source-model immutability. This is not a visual-parity test against Petz 5.

Open **http://127.0.0.1:8000/tests/original-pet** for generated original-copy
schema, snapshot mapping, resource matching and shared-loader regressions,
including cancellation, bitmap cleanup and texture limits. These tests access
neither real `.pet` files nor browser storage. Renderer tests also verify
scene-preserving placement and display zoom without changing native sampling.

For opt-in end-to-end checks, keep the local server running on port 8000 with
the private Chip/Jester copies described above, install Microsoft Edge and
the optional Python Playwright test dependency, then run:

```powershell
python -m pip install playwright
python tests\check_original_browser.py
python tests\check_original_audio_browser.py
python tests\check_idle_browser.py
python tests\check_head_orientation_browser.py
python tests\check_eyelids_browser.py
```

The idle-probe check needs imported assets but no private demo pets. It
verifies newborn/context/target gates, all six species action mappings,
CatMoment selection, stale-result invalidation, explicit load failures and
retry, no automatic playback/audio, isolated storage and mobile layout.
It also verifies explicit rejection of nested world-look commands and
recovery to the existing native DOG 133 motion trace.
The head-orientation check needs imported assets but no private pets. It runs
the renderer suite, checks every installed breed's per-frame head geometry with
attachments on/off, verifies projection/rotation/scale order and unchanged radii,
and exercises real swatch and body controls. It covers invalid input rejection,
stale-trace invalidation, neutral opt-out recovery, empty browser storage and
mobile layout, plus exact head angles while aiming and scrubbing.
No visual-parity claim is made for unreconstructed eye dynamics.

This is not part of standard-library unittest discovery or an application
runtime dependency. The original-copy checks verify the specific demo snapshots by SHA256, then
uses fresh, headless Edge contexts (not your browser profile) to exercise
imports, interactions, scenes, animation selection, reload, replacement
confirmation, invalid-file/render rollback, failed-restore recovery,
optional-demo-list failure, storage-quota reporting and mobile layout.
Native cat/dog actions also verify changed canvas pixels, completion,
interruption and failed-action rollback without changing original snapshots.
State-aware checks verify CAT 525's exact inserted frame order on the imported
body, native CAT/DOG default-state bypass, invalid-state and connecting-action
failure rollback, and the absence of script state in browser saves.
The audio checks use native Chip/DOG 133 requests through real Web Audio with
a muted output gain. They verify default-off behavior, gesture-before-fetch
ordering, non-silent decoded PCM, Stop/feed/opt-out cleanup, explicit
resume/resource/start failures and cancellation across visibility/pagehide
events. A synthetic completion command reuses original PCM, slowing only that
test voice to measure its survival past the motion boundary reliably.
It also checks original-mode prototype-key isolation and default prototype
startup in a separate disposable context. It never writes the `.pet` files.

Open **http://127.0.0.1:8000/tests/scripts** for synthetic script-runner tests.
Add **?installed=1** to also test imported original assets (the historical flag
name does not require an installation when using the project-local server): the
original action traces above, their
frame-geometry responses, automatic transitions, cue positions, both paths
of an original chance/else action, CAT 1244's yaw timeline, CAT 1's enable/cue
behavior, and changed rendered pixels for drift and synthetic-caller aiming.
Synthetic aiming tests cover acceleration/braking, damping, signed rounding,
wrapping, enable/mode separation, reset, rate/default handling and work budgets.
Timed-alignment tests cover delayed initialization, lexical frame counting,
lookahead random draws, fractional truncation, call boundaries, no-request
go/stop semantics, original DOG 291 turning and synthetic-caller CAT 398 alignment.
Glue tests cover exact heading thresholds, raw wrap differences, physical versus
controller yaw, hidden/default anchors, completion and call/loop boundaries,
metadata failures, and unchanged original DOG 205/98/204 joins.
These tests do not access browser pet saves. The API
accepts bounded JSON frame lists at `POST /api/frames/{breedId}`; it only reads
geometry and does not persist or execute a submitted script.

