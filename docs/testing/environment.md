# Test environment

[Documentation](../README.md) | [Testing](README.md)

How the tests are run: the Python and Node set-up, the lists the GitHub build reads, the browser launch guard, the
WebAssembly build check, the cat-pair gate with its reference values, and known pitfalls of the harness. The kinds
of test and what each establishes are in the [testing overview](README.md); the names of the environment variables
are in [environment names](../setup/environment.md).

## Running the tests

Run from the repository root with a Python environment that has `capstone` and `pefile` installed (the evidence test
modules import them during discovery); the repository's `.venv` is the default for the Node tests that spawn Python.

```powershell
python -m unittest discover -s tests -v
```

With `PETZ_GAME_DIR` set, the same command also reads every installed breed and scene, all original species
animation frames and all species and breed SCP resources:

```powershell
$env:PETZ_GAME_DIR = '<the original Petz 5 installation>'
python -m unittest discover -s tests -v
```

To validate the project's own asset directory, including all 938 animations and 34 script resources, set
`PETZ_ASSETS_DIR`. `tests/petz/test_import_assets.py` then denies every file read outside the asset directory, the
asset tree, `tools/petz/assets` (the packets' recipes) and the temporary folder (the picture decoder's exchange
files); without the variable the test skips.

```powershell
$env:PETZ_ASSETS_DIR = Join-Path $PWD 'build/resources/petz'
python -m unittest discover -s tests -p test_import_assets.py -v
```

The integration tests need locally supplied game files. No original binary fixture or extracted payload is committed.

## GitHub component checks

See the [install-free fixture migration plan](fixture-migration.md) for PR coverage and local retail comparisons.

The asset-free build runs every test in the [required component suites](../../tests/shared/required-component-suites.txt).
The [component suites](../../tests/shared/component-suites.txt) can include optional asset comparisons. The build
records skipped cases for inspection.

The [browser tests](../../.github/workflows/browser-tests.yml) share one checkout and Chromium installation for
generated fixtures across all three games. Separate `petz` and `oddballz` jobs use the tracked assets. The latter
runs [the playpen checks](../../tests/oddballz/oddballz-playpen-ci.sh). See [CI](../setup/ci.md) for job selection.

The Oddballz component tests are split by what they need:

- The synthetic start-up fixture needs no assets. It fixes the local clock to day two, when a fresh profile skips the
  start-up hunger roll; a day-three case verifies the two extra draws with a supplied random value. The
  hidden-creature timer test checks the first blink and both egg polls separately. The start-up, idle-leave and
  lifecycle components pass with the original asset directory absent.
- The retail Magnet, dark crate tab and Pop Box stop-cue tests need the original resources: each case skips when
  they are hidden and passes when they are present. Stock creature scenarios need the prepared assets; the stock
  training checks observe one creature's reward rising from 10 to 15 and from 30 to 70 across visits, and another's
  from 30 to 60 after it returns through the funnel and is taken out again.

These are component checks. The Docker image and the hosted browser runs are separate gates.

## The browser launch guard

Every browser a test launches is kept off the machine's GPU by `tests/shared/browser_launch_guard.py`, which wraps
Playwright's `launch` and `launch_persistent_context`:

- every Chromium launch gets `--disable-gpu` unless the test already passes it; headless or headed stays as the test
  asked;
- a WebKit or Firefox launch is refused with a message that says why: `--disable-gpu` is Chromium's flag, and
  Playwright's Windows WebKit has no option that keeps it off the GPU.

Two environment switches are read at each launch:

| Switch | Effect |
| --- | --- |
| `PETZ_CHECK_GPU=1` | The machine may use its GPU: every launch is left exactly as the test wrote it. |
| `PETZ_CHECK_WEBKIT=1` | A WebKit or Firefox launch is allowed as written; Chromium launches still get the flag. |

The full mobile checks (`check_browser_mobile_webkit.py` and `check_browser_mobile_input.py --engine webkit`) skip
with the reason unless they are given `--launch-webkit`, which sets `PETZ_CHECK_WEBKIT=1` for their own launch, or
one of the two switches is already set.

`python -m tests.petz.check_native_cursor_browser --iphone edge` exercises the cursor loader and the native frame
changes in an isolated iPhone 13 input profile: all 98 frames must apply with no cursor image request.
`--iphone webkit` runs the same check where a WebKit launch is enabled. Neither mode starts the game server.

`tests` is a package whose `__init__.py` installs the guard, so it holds for `python -m tests.<name>`, for
`python -m unittest ...` and for any file that imports something from `tests`. A file that launches a browser and
imports nothing from the package carries one line for the case that it is started as a script
(`if not __package__: import browser_launch_guard`). `tests/shared/test_browser_launch_guard.py` covers the options,
both switches, the wrapped Playwright methods (with a recorder in place of the browser) and that every file in
`tests/` that launches a browser has one of the two imports, so a new check cannot be added without the guard. It
starts no browser. A Python without Playwright has nothing to guard and imports the package unchanged.

The guard wraps the class behind `playwright.chromium`, which Playwright keeps in a private module. It looks under
both names that module has had (`playwright._impl.browser_type` and the earlier `_browser_type`). The guard once
looked under the earlier name only, and with the pinned Playwright it installed nothing: launches ran as the tests
wrote them and its Playwright test skipped as if Playwright were absent. An installed Playwright with neither module
is now an error when `tests` is imported, and the test skips only when Playwright is not installed.

The guard does not replace care on a machine that must not use its GPU: a browser started by other means (a
subprocess, another tool) is outside it. A `sitecustomize.py` on `PYTHONPATH` that adds the flag to every launch can
stay as a second layer; the guard then finds the flag's wrapper beneath it and both apply.

## WebAssembly build and fallbacks

```sh
npm run verify:wasm
node --test tests/petz/native-wasm-kernels.test.mjs tests/petz/native-wasm-loader.test.mjs
python -m unittest tests.petz.test_native_wasm_kernels_routes
```

- **Build verifier** (`tools/petz/verify-native-wasm.cjs`). Compiles the SIMD and the scalar kernels into temporary
  output with the locked toolchain and requires exact equality with both committed binaries. It does not replace
  the files the game serves.
- **Kernel tests.** Compare the actual SIMD and scalar results with the JavaScript routines, including clipped
  display conversion, motion masks, SIMD tails and growth of the scratch memory.
- **Loader tests.** Evaluate the unchanged production source in isolated module realms with real WebAssembly
  compilation. A wrong MIME type makes streaming fall back to bytes; a rejected SIMD module falls back to scalar;
  absent WebAssembly, refused compilation and a failed HTTP load each leave the JavaScript routines available.
- **Route test.** The source server serves both binaries.

Twelve Node tests and two route checks passed, and both compiled binaries reproduced exactly.

### Four-condition WASM functional comparison

`tests/petz/check_browser_native_wasm_modes.py` runs four fixed conditions: the main-thread and the worker runtime,
each with WebAssembly enabled and disabled. It needs `--evidence-prefix <new folder>` and uses the start-up harness
of `tests/petz/check_browser_application_startup.py`: the two binary modules are served as `application/wasm`, the
page waits for loader readiness before it goes offline, and the disabled condition is produced by failing the module
loads, so the JavaScript fallback is the one real players would get. The roster is empty; a test pet store is
supplied only so that the game's Close can run, and any pet write fails the run.

Each condition runs 20 updates on virtual time, records 21 observations (the initial state and every update
boundary) and ends with a native Close that must leave no owned resource. The check then compares the declared
state, frame and random-number fields between all six pairs of conditions, requires ready SIMD kernels in the enabled
conditions and unready kernels in the disabled ones (in both realms where a worker exists), and requires that no
source or asset file changed while it ran.

Result (Edge on Windows): all four conditions complete and all six comparisons match.

Limits: 20 start-up updates with no pet out; no pet save, no populated play, no presentation rate and no speed-up
is established. Actor bytes and displayed pixels are compared through 32-bit fingerprints, not byte for byte. Focus
state of the disposed windows is not compared between runtimes. Timings in its output are diagnostic. The start-up
harness it imports has to be brought up to the per-game folder layout before the check can run again; see
[pets together](../petz/testing/pets-together.md).

### WASM-ready timing-noise investigation

A measurement of how much three identical main-thread runs differ, made to decide whether a timing
gate of this length can tell a small improvement from noise. Each run admits the same male and female cat through
the Case, settles for 60 updates and measures 600 updates; the WebAssembly files are served and SIMD readiness is
required before the page goes offline. No profiler and no attribution counter runs.

| Run | Median update | 95th percentile |
| --- | ---: | ---: |
| A1 | 20.7925 ms | 36.350 ms |
| A2 | 22.1100 ms | 37.485 ms |
| A3 | 21.7025 ms | 36.515 ms |

All three runs complete with equal recorded state, pixels, random numbers, input clock and saves, and end with no
native owner. The batch fails its noise limit: A1 and A2 differ by 1.3175 ms (6.336%), A1 and A3 by 4.377%; every
95th-percentile comparison passes. The pair that happens to agree (A2 and A3) is not accepted alone.

Looking at the samples update by update, the shift is broad rather than a few outliers: A2 is slower than A1 on 473
of the 600 updates and A3 on 453, with median paired differences of +0.9775 ms and +0.7500 ms, and each of the five
120-update blocks has a positive paired median in both comparisons. No garbage-collection, compiler or
operating-system trace was recorded, so the cause is not known. The consequence for measurement is in
[instrumented timing drift attribution](../petz/testing/performance.md#instrumented-timing-drift-attribution): identical code can
differ by several percent between consecutive runs, so a single before-and-after pair of this length proves no
speed-up. The measurement script is not tracked.

## Reading the original code

Evidence tests read the original binaries directly with `pefile` and `capstone`. As an optional reading aid, a
Ghidra decompilation cache (decompiled C, functions with callers and callees, cross-references, strings and symbols
for `Petz 5.exe` and the game modules) can be generated in a git-ignored folder. The program exports its C++ methods
and carries RTTI, so most functions and vtables keep their original class and method names.

Decompiler output is not evidence. It can misread calling conventions, callee clean-up and arguments pushed early.
Every behaviour the port relies on stays pinned to the original bytes by the Python tests.

## Known harness pitfalls

- **Working directory.** `native-breed-frame-loading.test.mjs` finds its Python helper from the repository root, so
  it passes from any working directory. About 70 other Node test files spawn `python` by a relative path: run them
  from the repository root. From anywhere else every test that spawns Python fails, and on Node 26 the error reads
  `The "message" argument must be ... Received undefined`.
- **Browser-style `*.test.js` suites.** Tests that read original assets call `fetch('/api/...')` with a
  root-relative URL, so a Node runner without a server fails them with `Failed to parse URL from /api/...`. This
  affects the raw-frame storage and composition, frame pose, live-coordinate, LnZ resource and texture loading
  suites; it is a limit of the harness, not a failure of the port. Start
  `python -m server.shared.server --port <port>` on a free port other than 8000 and run the suites in Edge with
  `python -m tests.petz.check_script_vm_browser --url http://127.0.0.1:<port>` (3,394 of 3,394 passed that
  way), or prefix the runner's `fetch` with the server address.
- **Files that are not `node --test` files.** Two helpers (`native-application-persistence-fixture.js`,
  `native-runaway-save-fixture.mjs`) and six browser-style `*.test.js` files that take `(test, equal, assert)` fail
  when a batch passes them to `node --test`; their 254 tests pass when a runner supplies the three arguments.
  `tests/petz/native-palette-browser.test.js` and `tests/petz/native-pet-state.test.js` are browser-harness modules
  with root-relative imports and report module-not-found in such a batch.
- **Raw storage identity test.** `raw storage composition: base identity skips clearing until native count reads`
  (`tests/petz/native-raw-frame-storage.test.js`) expects a second storage view over the scratch bytes to keep the
  size-change count, like the scratch object itself. GenerateDiffFrame compares pointers
  (`455991: cmp [ebx+7b34], ebp; je 4559e1`), and the port compares the byte view. The comment
  in `web/petz/native-raw-frame-composition.js` ("Object identity represents pointer aliasing") still describes the
  older model.
- **Windows-1252 decoding in Node.** The ANSI file-name check in
  `tests/petz/native-pet-save-deserialization.test.mjs` needs a Node.js whose `TextDecoder('windows-1252')` maps
  byte `0x80` to `€`. Builds without full ICU decode bytes `0x80` to `0x9f` as Latin-1 when not streaming, and so
  did the full-ICU Node 20.20.2 (ICU 78.2) that was tried (the cause is not verified); with such a build the check
  fails. Browsers decode the bytes correctly, so the port's behaviour is not affected.
- **Reviewed garments.** The reviewed-garment check in `tests/petz/clothing-definition.test.mjs` needs the nine
  downloadable garments. Set `PETZ_VERIFY_RETAIL=1` and point `PETZ_GAME_DIR` at the installation.
  The check reads the garments from `PETZ_CLOTHING_PACK_DIR` when set, else from the game's
  `Resource/Clothes` when that holds all nine, else from the game's files as the tracked asset tree `resources/petz/`
  makes them (`game_file('Resource')` in `tools/petz/assets/source.py`; there is no `source` folder in the tree).
  An original installation has none of them.
- **Node 26 output.** `node --test` prints `ℹ` where Node 20 printed `#` (`ℹ pass 1` and the `ℹ` diagnostics). A
  script that greps `^# (pass|fail)` then prints nothing; see the next section for the effect on the gate's hash.
- **Awaiting a pet import on the page.** Playwright's `wait_for_function` does not await an async predicate: its
  Promise is truthy, so the wait returns at once. The page ignores a pet file chosen while the previous import is
  still running (`importPet` returns while `importing`), so a harness that imports two pets behind such a wait can
  start the game with one. A page measurement harness lost its second cat this way: the Case pet popup listed only
  the first. With each Blob read slowed by 1.5 s the failure reproduced every time, with and without the change
  under measurement; polling the storage check with `page.evaluate` stored both cats every time (32 of 32 sessions
  on each of two trees). Which cat the game brings out at tick 20 varies at random (about 60% the male cat).
- **The Happy Pet Certificate in a fresh profile.** A pinned cat earns the certificate on its first updates outside
  the Case in every fresh browser profile, and dialog 235 stays open until it is answered (the world keeps updating
  behind it, as in the original). A harness that answers dialogs only before a fixed tick, or never presses OK,
  hangs there.

## The cat-pair gate and its inputs

The cat-pair gate is the reference observation that the performance passes compare before and after a change: a
male and a female cat saved by the original game are loaded into the Family Room, the world runs 300 or 600
updates, and the run reports the number of frames drawn, a hash of the frames and the md5 of its
`goal/plan frequencies` line. Equal values mean that an optimisation changed nothing the pets did or the screen
showed. It is the observation of `tests/petz/native-saved-pet-world-original.test.mjs`
(`tests/petz/native-saved-pet-world-fixture.js`); the copy the performance passes ran is not tracked. The tracked
test itself now runs a built male cat (see [built test pets](#built-test-pets)), so the reference values below
describe the pinned saves and the untracked copy only.

### Pinned pets

The reference values were measured on saved pets on purpose: they are a property of those files. Playing the
original game re-saves its `Adopted Petz` folder, so the gate read a pinned copy of the five files instead, kept in a
git-ignored folder of the repository: their bytes, and their times as recorded when they were pinned (a saved pet's
file time is an input, `savedStat`). The pin is a date (`2026-11-01`). The tracked tree has no reader for that copy:
every test builds its pets (next section), and values measured with built pets are not comparable with the rows
below.

### Built test pets

Tests build the pets they need through the port's own adoption (`tests/petz/native-built-pet-fixture.js`
`buildNativePet`; for Python checks `tests/petz/built_pets.py`, which runs `tests/petz/build-test-pets.mjs`).
`tests/petz/test-pets.js` is the one place that names the test pets. `TEST_PETS` holds them by role: the male cat (B+W
Shorthair, age 33), the female cat (Siamese, 45), the second female cat (Calico, 51), the male and the female dog
(Scottie, 51), the pig pair and the bunny pair (age 60, each with a fixed look) and the other roles listed there.
`ADOPTION_NAMES` holds the names a test gives a pet itself: a check types one for a pet it adopts through the game's
own Adoption Center or renames in the Rename dialog, and the names of a litter into its birth certificate
(`newborn_names()` in `built_pets.py`); a unit test gives them to pet rows of its own: `adopted`, `secondAdopted`,
`thirdAdopted` and `fourthAdopted`, in name order. `LEGACY_NAMES` holds the names a test writes into a pet file of an
older game it makes itself (a Petz II save, a Catz 1.0 cat, a Dogz 1.0 dog); a Petz 3 or Petz 4 pet is a role built in
Petz 4's form. A
test refers to its pets by role and takes every name, file name and path from the pet it built or from the role.
Python checks ask `build-test-pets.mjs` by role (`build_pets(out, 'maleCat')`, `names()`); its `--names` prints the
names. `tests/petz/test-pet-names.test.mjs`, in the hosted build's component list, fails, naming the file and line,
when a file under `tests/` other than the table holds one of these names (in any letter case, or spelled as character
codes) or a build spec with a typed name.

The development server's `/api/pet-samples` serves `local/pet-samples/Dog.pet` and `Cat.pet` (its `PET_SAMPLES`).
`sample_pets()` in `tests/petz/built_pets.py` writes them: the male dog and the second female cat, built together.
`tests/petz/check_pet_writeback_browser.py` calls it; the in-page tests that read the samples need it to have run.

A built pet has its own personality, look and GUID, no relationships and no event history. Its owner text is the name
Adopt Now's naming dialog offers in a new home: Shell +240 holds string 0x1c02 ("unknown"), which the game's start-up
(`0x4795c0`) loads before any remembered "Last User Name Entered"; the saved-pet world does not run that start-up and
loads the string itself (`tests/petz/native-saved-pet-world-fixture.js`), so a newborn there takes it too. A built pet
aged 50 or more (the second female cat, the dogs, the pigs and the bunnies) carries the Happy Pet Certificate, as a
pet that grew up in a home without neglect has it: the builder writes PetzInfo +5bc80 as `PetSprite::RunUpdate`'s
award branch (`0x4d2eaa`..`0x4d2f12`) writes it, under that branch's conditions, because the pet never leaves the
Adoption Center there. `certificate: false` in a pet's spec leaves it unearned, as for a pet grown while put away,
which then earns the award (dialog 235) on its first update outside the Adoption Center: the certificate check builds
its Calico so. A next-day launch earns it the same way for a pet that its start-up ageing (`PetzInfo::LoadAdoptedPets`,
`0x4d93d0`) takes to 50 or more: the female cat, 45 + 6. The saved-pet world runs the world update without
`PetzApp::DoDrawFrame` (`0x402f30`), which keeps `PetzApp` +10 set around it, so the branch posts 0x865 to the game's
window instead of queueing request 12 (both reach `0x40a750` in the original). A test that ages her there gives the
world that window as production makes it, on the message platform
(`createNativeShellMessageWindow` in `tests/petz/native-saved-pet-world-runner.js`); no message loop runs there, so
the message stays queued and dialog 235 does not open. Pets built in one call are
each adopted into the home of the one before, so the first two get IDs 3000 and 3001; a third repeats the first's ID,
and the game gives it a new one when it loads the file. `build-test-pets.mjs` draws the GUID from a fixed stream, so
the files it writes have the same bytes on every run.

A newly adopted pet has no event history and no learned association table. Two built forms supply them:

- **A pet that has lived** (`tests/petz/native-lived-in-pet-fixture.js`): the built male and female cat share the
  Family Room for 2,000 world updates, and the male cat's live state is then framed as a save. That save holds one
  history record (PLAY) and association counts 4, 1, 4, 4 and 1. The counts follow from what the two cats do in those
  updates, so a change of the game's code on their way moves them. The save's length depends on the pets' names and
  is not pinned. `native-petz-info-reading` reads it. The female cat's save is framed after his from the same world,
  so the two have lived together. The male dog lives the same way with the female dog; a Python check asks for any of
  the four as `{'role': 'maleCat', 'lived': True}` (`check_pet_traits_browser.py` reads both males; the natural dog
  conception check imports the lived-in dog pair).
- **A learned table** (`native-personality-peer-forgetting-original`): the game's own learning routine
  (`Personality::ReinforceAssociation`, `0x530560`) is run for the built male cat on three goals of different
  categories, with the built female cat as first object and none as second. This gives her key and the key
  without an identity one value in each category. The check has not been run in this form. The Music Box
  viewport test teaches its cat the same way (the Music Box goal with the box, 25 rewards).

### Reference values

| Pets | Updates | Frames | Frame hash | md5 of the frequency line |
| --- | ---: | ---: | --- | --- |
| Saves before the pin | 300 | 681 | `b426357b` | `7cb76cd582025936a6f36f19f90931e8` |
| Pin of 2026-11-01 | 300 | 666 | `d5d1a79f` | `17b4542406738d993a0bd3689ba94f2d` |
| Pin of 2026-11-01 | 600 | 1,357 | `aa03effa` | `7f2fd545ea967e5f1aa31b927288e52d` |

The pages under [performance](../petz/performance/README.md) quote whichever row held when their measurement was made.
Changing only the files' times does not move the 300-update values; their contents do.

Under Node 26 the leading `ℹ` changes the md5 of the frequency line: the 300-update pin gives
`1ce60a5d3f21416b37fcb29537e4f641` raw and `17b4542406738d993a0bd3689ba94f2d` once the prefix is mapped back to `#`
(for example `sed 's/^ℹ/#/'`). Map the prefix back before hashing.

The gate never selects Mate (goal 56) for the two cats in its 300- and 600-update windows, so no conception is
possible there; its pregnancy assertion runs only with `OBS_EXPECT_PREGNANCY=1`.
`tests/petz/native-pet-natural-mating-original.test.mjs` asserts a pregnancy in its default window of 80,000 updates
at 50 ms an update, with the cursor moved every 600 updates. Its built pairs must court first, so a 12,000-update
window cannot hold a conception. With 30,000 updates the cats conceived and the dogs did not; the 80,000-update
default has not been run yet (see
[natural mating observations](../petz/testing/breeding-and-family.md#built-pairs-and-the-courtship-mate-needs)).

### What the re-save changed, and the rules the tests now use

The original re-saved all five files on 2026-11-01, and the saved pets aged: one new-day launch adds 6 above age 12
(`PetzInfo::LoadAdoptedPets`, `0x4d93d0`), which took the male cat from 27 to 33 and the female from 39 to 45. Tests
written against counts that held for the older files failed on the pin although no code had changed (the same
per-update traces under every code version tried, on Node 20 and 26). Most original-resource tests have since been
moved to pets built by the port's adoption code; `tests/petz/native-petz-info-reading.test.mjs` read the
pinned male cat before (59,259 bytes, payload end 28,256, association counts 16, 8, 27, 27 and 2; the save
before it was 59,148 bytes with payload end 28,145 and counts 15, 8, 26, 26 and 1, the size other pages quote) and now
reads the [lived-in built cat](#built-test-pets). The expectations were
rewritten from the original's rules, which remain the reference:

- **Launch ageing** (`native-pet-launch-aging-original`): adopts a male cat of age 33 in code and asserts the
  next-day step to 39.
- **Breedable age** (`native-pet-conception-original`): Pet `+48c` (`0x4cfe40`) is
  `PetzInfo::GetIsAtBreedableAge` (`0x4db340`), age above `0x1d`. The test asserts each parent's maturity from its
  age; with an immature female, Mate's `+48c` test rejects the pair on the female alone, with no allocation, draw or
  save.
- **Trick training** (`native-pet-trick-training-original`): the treat box is placed on visible floor outside the
  pet and the Case, and the press uses the native `+228` treat opening after the box's bounds settle, not a fixed
  coordinate. In the hand-reward case a lesson can drop its trick row while the treat is on its way to the mouth;
  the treat then goes back and the lesson starts again, so the treat eaten in State 38 always has a row to reward.
  The treat's `+318` is not read after it has been eaten and freed. See
  [trick training with real input](../petz/testing/pet-interaction.md#trick-training-with-real-input).
- **Flea Spray** (`native-pet-spraying-original`, `tests/petz/native-spray-fixture.js`): a cat that stops over the
  Case's last column takes the row press and is petted (State 52), so the mouse is parked away from the Case until
  the pet's rectangle leaves the row's centre. A first mist can miss (Event 13); up to six rounds are allowed.
- **Interaction branches** (`native-pet-interaction-branches-original`): a release 2 px inside the raised basket
  rectangle does not enter State 17, so the cat is carried 20 px inside it. A cat released from y 300 is not more
  than half its height above the floor and takes neither the fall `0x84` nor the landing `0x85`, so the wall-cling
  case carries it to y 220. State 48's first completed script draws the 20% fall on the wide upper ledge: with 0 to
  5 idle updates before the grab that draw falls, with 6, 8 or 10 it does not, so eight idle updates come first and
  the cat is still on the ledge with `+4b88` clear when sprayed.
- **Petting** (`native-pet-petting-original`): strokes land where the pet actually shows a region 1 or 2 ball
  (`strokePoint`, from the original region tables `4d5bfc` and `4d5c60`), not at the middle of its rectangle, which
  can be the rump (region 7).
- **Owned cat fight and wrestle** (`native-goal-cat-fight-owned-original`, `native-goal-wrestle-owned-original`):
  `Host::RunUpdate` (`4c0c20`) walks its children from the last down, keeping its index while reloading `+110`.
  `PetSprite::RunUpdate` (`4d2d90`) runs `AlpoSprite::RunUpdate` (`4a7670`), and so its own Host's children, before
  its state machine. When the pet above its companion in the area takes it into its Host (`+3430`) with
  CharacterSprite `+394` (`4b6bd0`), the companion misses that one world update. The tests count such updates
  (`peer taken`) and require `[200, 200 - taken]` instead of 200 for both.
- **Family session** (`native-pet-family-session-original`): the litter size is taken from the native pregnancy
  for the ages, the remaining child slots and the independent children.
- **Mother dropped far from the Door** (`native-pet-dropped-mother-original`): ordinary updates continue after the
  40 settle updates (at most 400) until the mother and every newborn are hosted by the Family Room, because the
  mother may still be holding a newborn.
- **Go To arms** (`native-oberon-pick-area`): `0x4e21` is used as an unrecovered command; ids 100 to `0x71` are the
  recovered Paint Can arm (`404733`).

### Milk suckling needs a young or meek cat

`native-pet-milk-suckle-original` builds a cat of its own (the male cat's spec with other choices), because none of
the saved test pets the tests read before could reach the path. In the suckle
filter (`0x54ebc0`) the base of 500 that wins the goal search needs one of:

- age `+72c(8)` at most `GetAdultAge()` (`0x4db2b0`, 30);
- traits `+414` 0 and 2 below `0x1f`, with trait 1 above `0x45`;
- Sprite attitude 7 with state 4 (`Allele::HasState`).

| Saved test pet | Age | Traits 0, 1, 2 | Attitude mask |
| --- | --- | --- | --- |
| Male cat | 33 | 94, 11, 82 | `0x4404` |
| Female Siamese cat | 45 | 11, 11, 94 | 4 |
| Both dogs | 51 | 100, 100, 85 | 2 |

With the saved male cat, no goal runs Plan 94 over 1,500 offers (goals 69, 49 and 47 run instead).

## Which bundle a candidate check serves

A candidate check was written against a private bundle (built by `tests/petz/prepare_native_<name>_candidate.py`
into a git-ignored folder) that adds toy modules or scene packets the published catalog did not have yet.
`tests/petz/native_candidate_bundle.py` decides in one place which bundle such a check serves; each preparer has a
`served()` that passes it the candidate's rows and packet keys, and the checks ask `served()` instead of naming the
private folder:

- the shared bundle (`build/resources/petz/native-application`), with no module overlays, when every candidate row
  is in the published family toy inventory unchanged and its module is named in the shared bundle's packet, and
  every packet key the candidate adds is in the shared manifest;
- otherwise the private bundle with its overlays, which must be complete: a private bundle whose manifest names
  files that are not on disk stops the check before any browser starts, with the number of missing files and the
  command that prepares it again.

An explicit `--bundle <folder>` (Wild West, the mini-games) still serves that folder with the candidate's overlays.
Every candidate is carried by the shared bundle (all 38 preparers answered so), so no check needs its
private folder. `check_browser_native_editor_sounds` is not a candidate check: it builds the application bundle of
the working tree into its own folder so that the shared bundle is left as it is (`--rebuild` builds it again).
