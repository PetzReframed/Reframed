# Localization checks

[Documentation](../README.md) | [Testing](README.md)

What is verified about the English UI catalog, the labels substituted into native dialogs, the picker and Help
chrome, message boxes and other port text, voice feedback and the Language preference. The catalog is described in
[Localization](../formats/localization.md). Only the English catalog ships: none of these checks establishes a
deployment in another language, translated Alt mnemonics, or the geometry of long labels.

## English-first browser-shell localization

The preload File-menu contract is covered by `tests/petz/browser-shell-i18n.test.mjs`:
Save Petz and Local Files have no menu rows before Run, while Picture Gallery,
Back Up and Restore remain available. Injected backup/restore labels keep their
command IDs, and opening the menu leaves the page idle and stored settings
unchanged. The menu-adapter tests separately cover active-game Save Petz callbacks,
Local Files routing and deployment restrictions. All 26 tests in
`browser-shell-i18n`, `browser-application-menu-platform` and
`browser-local-files-menu` passed sequentially under Node. The former shell
assertion expected a disabled Save Petz row and was incompatible with the preload
policy; its TypeError was reproduced before updating the expectation. This check
changes test coverage only and is not a hosted build or real-game smoke result.

Browser catalog materialization has three focused tests in
`tests.petz.test_browser_i18n_materialization`: real HTTP source/release-root MIME
and `nosniff`, edited JSON on the next request, exact import-guard failure, and
actual Node execution preserving JSON own-property and Unicode semantics.
The clean CI environment passes all three with no skips; the existing route
suite also passes with the materialized-response expectation. The corrected start-up check was completed in
Firefox 155 and in Edge: the game playing, File > Exit, a Close with no owners and no page or network errors,
with the manifest requested.

The 56-message English catalog and lookup API are described in
[localization](../formats/localization.md). The Node tests cover the catalog and shell,
availability, Help and Intro; two Python tests cover explicit module/JSON
routes and startup dependency MIME/parsing. Catalog injection checks literal
markup-looking text, preserved command/policy keys and unchanged settings and
user-authored content.

In Edge, a smoke run passes JSON
module loading and the restrictions on an injected catalog while idle, followed by
Pause, Resume, Pause and Close in English on both runtimes, with no tracked native owner left, no input window
and no capture. It was made with helper scripts that are not tracked checks.

This is a bounded English-shell result in the tested Edge environment. Native
menus/dialogs, settings panels and voice UI remain outside that initial
slice; no language chooser, locale environment setting or complete native
localization is claimed. Existing Help/About/Intro editable files and original
translationkit scene/name behavior remain unchanged.

## Native General resource labels

The original title/footer pilot of
`tests/petz/check_browser_native_resource_labels.py` exercised actual MAIN and
WORKER runtimes with four served catalog labels replaced. A passive
`getDlgItem` observer forwards the exact original receiver/arguments once,
retains the actual General handle during public initialization, and is restored
before native Close. No native source, resource payload or saved field is
rewritten by the fixture. Native GetDlgItemText returns original terminated
OK/Cancel/Help bytes while the display shows Options pilot, Apply pilot,
Discard pilot and Guide pilot.

Both runtimes pass.
Each run ends with a Close with no owners and
disposed input. Tab/Shift-Tab visits footer IDs 1→2→1; focused Cancel-Space
preserves the original Mouse Holes byte, Escape keeps the change as OK does
(the port's rule for General Options), default Enter commits 0→1, focused
OK-Space restores 1→0, and focused Help-Space opens existing Help
while General remains open. Screenshots retain visible short labels.

Focused tests cover exact module/procedure/resource/control identity, English
fallback, native bytes/readback, duplicate IDs on ineligible statics, authored
caption and later WM_SETTEXT precedence, and resource release before any
window allocation on invalid/throwing labels. Footer lone ampersands fail
clearly; doubled ampersands display literally. Observer transparency tests
preserve return/throw identity and exact delegation. That pilot did not claim broad native translation, translated Alt
mnemonics, long-label/mobile geometry or a non-English catalog.

The later static expansion adds 21 source-bound English catalog mappings:
16 remain visible in the browser layout, while three Sound checkboxes, the
Hosts checkbox and Sound group retain their existing hidden state. Repeated
ID 65535 labels match exact class/style/authored text. Native INIT-rewritten
weather/day-night labels and wallpaper filenames were excluded from that
static expansion. Thirteen
focused label/adapter/observer tests and 23 affected General/catalog/coordinate
tests pass; local original-resource inventory validation covers all 21 tuples.

The extended check passes on both runtimes. Short overrides display Burrows
closed, Clear, Case pilot and Help pilot while native buffers retain the
original checkbox and Reset text. Keyboard Cancel preserves the Mouse Holes
byte, Escape keeps the change as OK does; Enter and OK-Space commit 0→1 then
1→0. Public Reset-Space leaves
all nine original warning flags enabled, and Help remains reachable. The
explicit WM_SETTEXT episode writes a literal checkbox label through the native
adapter, checks native/display readback after a Space toggle, then Cancels;
this is adapter precedence evidence, separate from the public input workflow.
Those static-expansion runs did not claim dynamic-label, translated
Alt-mnemonic, non-English or mobile-layout acceptance.

The six-caption extension passes on both runtimes, with ten episodes each. A screenshot of the worker run shows
short translated captions fitting the existing General layout.

Every opening verifies translated Weather/Day-Night groups and four radio
captions, including accessible group labels, while native GetDlgItemTextA
returns the exact original terminated bytes from resources `20ab`–`20b0`.
Public focused Space selects the radio mode; Cancel retains native mode 1→1,
OK commits 1→2, and a further OK restores 2→1. The checkbox, Reset and Help
checks remain. Later dynamic-label WM_SETTEXT precedence is covered by unit
tests; the browser's explicit later-text injection still targets checkbox 1019.
This does not prove reload persistence, translated Alt mnemonics, long-label
or mobile geometry, physical-device behavior or a shipped non-English catalog.

The label, adapter and observer cases and the original General source and resource
cases cover this. Initialization-only
substitution preserves native buffers, rejects unknown tuple/text identities,
clears its scope on error, and retains the native rejection of asynchronous
initialization. Later identical or custom native text wins; filenames remain
outside the mapping.

```powershell
python -m tests.petz.check_browser_native_resource_labels --runtime main|worker --out <new folder>
```

The runs above used Mouse Holes Closed (control 1019, shown as "Burrows closed") as their sample check box. That box
is now a row of [the Scene menu](../petz/interface/scene-menu.md) and hidden in General Options, so the check uses
Show On-screen Tips (control 1021, Shell `+3f1`, shown as "Hints shown") instead. The check has not been run since
that change.

## English picker and Help chrome

`python -m tests.petz.check_browser_picker_help_i18n` loads only the components and the catalog in Edge, with no
application entry, API request or worker: the Index's shared-keyword Cancel and
selection, Find wording for zero, one and two results, Options Print targeting topic 1,
literal authored and native titles, the fallback Help title and error, `.pet` filtering,
exact selected name and bytes, and Escape. The picker and Help catalog tests and the
catalog-route Python check cover the components.

This verifies browser chrome and transport, not a non-English deployment,
physical file picker, native engine session or device. Print is intercepted to
assert its exact topic identity; the OS print dialog is not exercised.

## English picture picker and unchanged BMP storage

`tests/petz/browser-picture-picker-i18n.test.mjs` passes five tests for the nine
English `picturePicker.*` keys. Two-argument normalization still works; injected
messages leave complete normalized bytes unchanged. Filename braces and unknown
decoder errors remain literal. Cancel/reopen rejects a stale decode, a newer
two-row selection survives a late one-row result, and invalid input clears the
previous usable selection. No non-English catalog is shipped.

`python -m tests.petz.check_browser_picture_storage` separately passes in
Edge. Its original
3-by-2 fixture verifies width alignment to 4, bottom-up BGR ordering and repeated
last-column bytes. Storage owns its bytes, deduplicates equal content, reopens
exact bytes/path, preserves old data on quota failure and rejects checksum
corruption. Cancel, Escape and invalid-then-valid picture selection also pass.
The only fixture-route change permits the exact English catalog JSON URL.

The [separate mobile picker check](../petz/testing/mobile-layout.md#mobile-native-file-and-picture-pickers)
checks portrait/landscape geometry, literal long filenames and aligned 32-by-2
BMP bytes. These isolated component/browser checks do not start a native game
or establish physical-device or operating-system picker behavior.

## Voice feedback label localization

`tests/petz/browser-voice-feedback.test.mjs` covers all 25 recognized-concept
captions and heard, no-command and pet-name formatting through the English
JSON catalog. Three translation cases fail against hardcoded feedback and pass
with catalog lookup; the five existing English and controller cases still pass.
Together with the Voice panel, matcher, Moonshine/Vosk audio fixtures, shell
and catalog suites, 44 tests pass. Literal transcript/name braces and markup
remain text, duplicate labels stay deduplicated, unknown concepts retain their
recognized text, and missing translations fall back to English. Vocabulary,
recognition IDs, controller calls and overlay timing remain unchanged.

These
checks add no live microphone, physical-device or translated browser-layout
acceptance; only the English catalog ships.

## General extension label localization

The browser-added General Options extension uses nine further English catalog
keys for Display/Pets captions, Presentation FPS and its Original choice,
FPS/TPS overlay, voice feedback, fast weather and the two independent neglect
protections. Stable group dataset keys remain
`display`, `pets`, `language` and `pet autosave` regardless of translated labels.
Component cases check each label against the catalog (they fail against a hardcoded label), together with the
extension, language and transport, neglect, autosave, frame-rate, catalog and shell tests.
They retain numeric settings, policy keys, native IDs, separate service writes,
subscriptions and the keep (IDOK: the X, Escape and Enter; the window has no OK button) and Cancel semantics. This
adds no new real-browser translated
layout or native resource coverage. Only English ships; text outside the scoped
native General static-label slice remains separate.

The earlier language preference
browser acceptance below remains English-only.

## General Options Language preference

The General and Hosts check includes the English-only Language
select and passes on both runtimes with fresh profiles:

```powershell
python -m tests.petz.check_browser_native_general_hosts_options --runtime worker|main --out <new folder>
```

The public General dialog exposes exactly one option, English. Selecting it
writes `petz-port.language=en`, including the WORKER-to-page transport when
the cached value is already English. Cancel retains the opening effective
English selection; OK, reopening and a fresh same-profile runtime preserve
English in the control, browser storage and `document.documentElement.lang`.
The existing General autosave and Hosts preview/Cancel/OK/reload checks also
passed in these runs, in the form they had then. Hosts Options now applies each
change at once and has no OK and no Cancel, and the acceptance
(`tests/petz/native_general_hosts_ui_acceptance.py`) sets the room and Disable
all hosts back in the window and closes it with Close. No run of that form is
recorded here. `general-language.png` and `general-after-reload.png`
retain the 1200×900 layout: Language occupies the free lower-left group,
opposite Pet autosave, with no overlapping controls or footer.

English-only acceptance cannot demonstrate switching between two languages,
nor does it claim that Cancel restores an absent storage key. Native resource
text overrides, non-English catalogs and mobile language-select acceptance
remain outside this check. No pets are imported or admitted. Reset is covered
by the focused component regression, not by these browser runs: it waits for
successful Close, removes the language preference and preserves pets and
unrelated browser storage.

```powershell
node --test tests/petz/browser-language-settings.test.mjs tests/petz/browser-language-transport-reset.test.mjs tests/petz/browser-general-options-extension.test.mjs tests/petz/browser-game-reset.test.mjs tests/petz/browser-i18n.test.mjs tests/petz/browser-shell-i18n.test.mjs tests/petz/browser-app-bootstrap.test.mjs
python -m unittest tests.petz.test_browser_i18n_routes -q
```

The tests cover cached reads,
unsupported-locale fallback, rejected unsupported writes, policy visibility,
Cancel/OK cleanup, actual host/worker create-message forwarding, page language
initialization and exact static module serving.

## Options menu label localization

The seven browser-added Options entries (including the existing Keybind entry)
have menu and catalog tests and an Edge DOM check that requests only a blank fixture and five modules and starts
no application or game world. Six newly catalogued labels render injected
markup-looking text literally; exact command/control IDs, callbacks, grouping (the menu's grouped order, not
insertion order), hidden/disabled policy, English fallback and Escape/focus restoration pass.
No gameplay or additional-language acceptance is claimed.

## Message box, Online Options, Help fallback and Editor sound labels

```powershell
node --test tests/petz/browser-native-error-dialog-mobile.test.mjs tests/petz/browser-options-panels.test.mjs tests/petz/browser-help-content.test.mjs tests/petz/browser-picker-help-i18n.test.mjs tests/petz/browser-i18n.test.mjs
```

These Node component tests run the real modules over a small stand-in DOM. They cover the five `messageBox.*`
captions and the frame picture failure title, the two `online.*` Rehome server refusals, the four `helpPage.*` About
and Help fallbacks and the six `editorSounds.*` entries: English text, injected text, English fallback for an entry
an injected catalog leaves out, and titles, reasons, server addresses and file names that stay as given. The Editor
sounds case runs the panel's code as the application module has it, against a stand-in folder and file picker. What
each covers is listed in [localization](../formats/localization.md#validation-boundary).

No browser, native Editor dialog, game session or non-English layout is part of these tests. The
[mobile message box check](../petz/testing/mobile-layout.md#mobile-native-confirmation-dialogs) and the Editor and
Help browser checks expect the same English text; these component tests do not establish their results.

## Backup and restore refusals

```powershell
node --test tests/petz/browser-player-backup.test.mjs tests/petz/browser-local-files.test.mjs tests/petz/browser-local-files-limits.test.mjs tests/petz/browser-export-target.test.mjs tests/shared/browser-backup-core.test.mjs
```

These Node tests run Back Up and Restore over recording stores, and over the local files store on an in-memory
IndexedDB model for a deployment's bounds. They cover the six `backup.reason.*` and `restore.reason.*` entries and
`exportTarget.localFileUnreadable`: English text, injected text and English fallback for an entry an injected catalog
leaves out, with file names and numbers as given. They also cover the checks of the archive (`restore.check.*`,
`backup.check.*` and the stores' `store.*`): a refusal's key and values, the English sentence it had before and the
words of an injected catalog, a pet's reason given by the pet file's reader, the Back Up and Restore window's status
line over a small stand-in DOM, and a scan of the backup modules and the stores for an entry of every check they name
and a module for every such entry. What each covers is listed in
[localization](../formats/localization.md#validation-boundary). The page and a browser are not part of them. The
[Local Files browser check](local-files.md) expects the same English size refusal.

## Pet Editor refusals

```powershell
node --test tests/petz/pet-editor-ball-editor.test.mjs tests/petz/pet-editor-lnz-fields.test.mjs tests/petz/browser-pet-editor-menu.test.mjs tests/petz/pet-editor-document.test.mjs tests/petz/pet-editor-preview-model.test.mjs
```

These Node tests run the editor's ball, field and text modules on definitions written in the tests, the pet file's
reader on a pet file written in the test, and the preview model on resources written in the test, and read the
modules' sources for the rest. They cover the `petEditor.refusal.*` entries, the preview model's
`petEditor.refusal.model.*` and the pet file's `petFile.*`: a refusal's code or key, values and English message (the
sentence it had before), the window's words with English fallback, text of the file kept as given, a catalog entry for
every refusal the modules throw and for every word they name one by, a module for every such entry, and the two error
lines that show them. The editor window, its preview and the visual editor's
[browser check](../petz/interface/pet-editor.md#checks) are not part of them.

## Picture Gallery, Music Box, bug report and overlay text

```powershell
node --test tests/petz/browser-picture-gallery.test.mjs tests/petz/browser-music-box-controller.test.mjs tests/petz/browser-bug-report-dialog.test.mjs tests/petz/browser-rate-overlay.test.mjs
```

These Node tests run the gallery's data module over stand-in stores, the Music Box controller statement of the
application module as written over stand-ins, the bug report dialog over a small stand-in DOM and the overlay over a
stand-in timer. They cover the three `pictureGallery.*` refusals, `jukebox.busySaving`, `bugReport.savedDataMissing`
and the two `overlay.*` readouts: English text, injected text and English fallback for an entry an injected catalog
leaves out. The picture and photo stores' `store.pictures.*` and `store.photos.*` sentences run over the real stores
on an in-memory IndexedDB, with their English sentence as before and an injected catalog's words, and a read of the
window's and the page's sources finds both saying a failure through the same function. No game session, Picture
Gallery window, Jukebox window or browser is part of them.

## Cheat, Breed and Editor tool messages

```powershell
node --test tests/petz/browser-cheat-options.test.mjs tests/petz/browser-cheat-panel.test.mjs tests/petz/browser-cheat-hosts-panel.test.mjs tests/petz/browser-cheat-room-items-panel.test.mjs
node --test tests/petz/browser-cheat-pets.test.mjs tests/petz/browser-cheat-pets-more.test.mjs tests/petz/browser-cheat-room-time.test.mjs tests/petz/browser-cheat-room-weather.test.mjs tests/petz/browser-cheat-rooms.test.mjs tests/petz/browser-cheat-inventory.test.mjs
node --test tests/petz/browser-native-application-host-lifetime.test.mjs tests/petz/browser-breed-panel.test.mjs tests/petz/browser-pet-editor-options.test.mjs tests/petz/browser-options-panels.test.mjs
```

These Node tests run the Cheat Options service over stand-in cheats, the pet, room lighting, weather and Case cheats
on native storage written in the tests, the Cheat Options, Breed and Editor windows over a small stand-in DOM, and the
page's side of the game worker over a stand-in worker with the worker's own error report. They cover the
`cheats.result.*` and `cheats.refusal.*` entries and the codes of the Breed and Editor tools: a record beside the
unchanged English sentence, English text, injected text, English fallback for an entry an injected catalog leaves
out, a pet's name kept as given, a refusal's record across the worker's error report, and a catalog entry for every
sentence and code. What each covers is listed in [localization](../formats/localization.md#validation-boundary). The
game, its worker and the [Cheat Options browser checks](../petz/testing/cheats.md) are not part of them; those checks
expect the same English sentences.
